/**
 * Nested Bundle Discovery & Inside-Out Signing DAG Builder (src/signing/insideOut.ts)
 *
 * Translates unpacked archive trees (.ipa, .apk, .aab, .zip/.wasm, desktop bundles)
 * into a dependency-verified `DelegatableTask[]` DAG scheduled by `taskDelegator.ts`.
 *
 * Security & correctness invariants:
 *  - Parallel Wave 0 handles disjoint prep tasks (`node.entitlements`, `node.plist`, `node.assets`).
 *  - Nested Mach-O / extension / framework / dylib components are signed strictly inside-out
 *    (deepest nested path first, enclosing parent bundles depend on all enclosed children).
 *  - Outer `.app` signing (`node.codesign`) runs only after all nested code items and provisioning
 *    embedding (`node.embed`) finish, followed by deterministic archive repack & outer attestation.
 */

import type { DelegatableTask, DelegationExecutionReport, DelegationSchedulePlan } from '../engine/taskDelegator';
import type { ArtifactPlatform } from '../artifacts/artifactStore';
import type { ArchiveInspection } from '../artifacts/ipaUnpack';

export type SignableComponentKind =
  | 'dylib'
  | 'shared_lib'
  | 'framework'
  | 'appex'
  | 'xpc'
  | 'app_bundle'
  | 'dex'
  | 'wasm_module'
  | 'manifest_asset';

export interface DiscoveredSignableUnit {
  id: string;
  bundlePath: string;
  kind: SignableComponentKind;
  depth: number;
  parentId: string | null;
  childIds: string[];
}

export interface InsideOutDagBuildResult {
  platform: ArtifactPlatform;
  rootBundlePath: string | null;
  units: DiscoveredSignableUnit[];
  tasks: DelegatableTask[];
  /** Maps enclosing unit task id -> enclosed child unit task ids for topological assertion */
  enclosureEdges: Array<{ parentTaskId: string; childTaskId: string }>;
}

function sanitizeIdPart(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

function computeDepth(p: string): number {
  return p.split('/').filter(Boolean).length;
}

/**
 * Extracts unique signable bundle directories/binaries from normalized ZIP entry paths.
 */
export function discoverSignableUnits(
  entryPaths: string[],
  platform: ArtifactPlatform
): { rootBundlePath: string | null; units: DiscoveredSignableUnit[] } {
  const normalized = entryPaths
    .map((p) => p.replace(/\/+$/, ''))
    .filter(Boolean);

  if (platform === 'ios' || normalized.some((p) => /^Payload\/[^/]+\.app(\/|$)/.test(p))) {
    return discoverIosSignableUnits(normalized);
  }

  if (platform === 'android' || normalized.some((p) => p === 'AndroidManifest.xml' || /(?:^|\/)classes\d*\.dex$/.test(p))) {
    return discoverAndroidSignableUnits(normalized);
  }

  if (platform === 'web_wasm' || normalized.some((p) => p.endsWith('.wasm') || /(?:^|\/)manifest\.webmanifest$/i.test(p))) {
    return discoverWebWasmSignableUnits(normalized);
  }

  return discoverGenericSignableUnits(normalized);
}

function discoverIosSignableUnits(paths: string[]): {
  rootBundlePath: string | null;
  units: DiscoveredSignableUnit[];
} {
  const appRoot =
    paths
      .map((p) => /^Payload\/[^/]+\.app/.exec(p)?.[0] || null)
      .find(Boolean) || null;

  const candidateBundles = new Set<string>();
  const kindByPath = new Map<string, SignableComponentKind>();

  if (appRoot) {
    candidateBundles.add(appRoot);
    kindByPath.set(appRoot, 'app_bundle');
  }

  // Scan every nested .appex, .framework, .xpc directory along the path and .dylib binaries
  for (const p of paths) {
    const segments = p.split('/');
    let accum = '';
    for (const seg of segments) {
      accum = accum ? `${accum}/${seg}` : seg;
      if (appRoot && !accum.startsWith(`${appRoot}/`)) continue;
      if (/\.(appex|framework|xpc)$/i.test(seg) && accum !== appRoot) {
        candidateBundles.add(accum);
        if (/\.appex$/i.test(seg)) kindByPath.set(accum, 'appex');
        else if (/\.framework$/i.test(seg)) kindByPath.set(accum, 'framework');
        else kindByPath.set(accum, 'xpc');
      }
    }

    if (/\.dylib$/i.test(p)) {
      candidateBundles.add(p);
      kindByPath.set(p, 'dylib');
    }
  }

  const orderedPaths = Array.from(candidateBundles).sort((a, b) => {
    const depthDiff = computeDepth(b) - computeDepth(a); // deepest first
    return depthDiff !== 0 ? depthDiff : a.localeCompare(b);
  });

  const unitsByPath = new Map<string, DiscoveredSignableUnit>();
  for (const bp of orderedPaths) {
    const kind = kindByPath.get(bp) || 'dylib';
    const prefix = kind === 'app_bundle' ? 'sign_root' : `sign_${kind}`;
    unitsByPath.set(bp, {
      id: `${prefix}_${sanitizeIdPart(bp)}`,
      bundlePath: bp,
      kind,
      depth: computeDepth(bp),
      parentId: null,
      childIds: [],
    });
  }

  // Link each unit to its nearest enclosing parent bundle
  for (const bp of orderedPaths) {
    const unit = unitsByPath.get(bp)!;
    let bestParent: DiscoveredSignableUnit | null = null;
    for (const candidatePath of orderedPaths) {
      if (candidatePath === bp) continue;
      if (bp.startsWith(`${candidatePath}/`)) {
        if (!bestParent || candidatePath.length > bestParent.bundlePath.length) {
          bestParent = unitsByPath.get(candidatePath)!;
        }
      }
    }
    if (bestParent) {
      unit.parentId = bestParent.id;
      bestParent.childIds.push(unit.id);
    }
  }

  return {
    rootBundlePath: appRoot,
    units: Array.from(unitsByPath.values()),
  };
}

function discoverAndroidSignableUnits(paths: string[]): {
  rootBundlePath: string | null;
  units: DiscoveredSignableUnit[];
} {
  const units: DiscoveredSignableUnit[] = [];
  for (const p of paths) {
    if (/\.so$/i.test(p)) {
      units.push({
        id: `sign_so_${sanitizeIdPart(p)}`,
        bundlePath: p,
        kind: 'shared_lib',
        depth: computeDepth(p),
        parentId: 'node.codesign',
        childIds: [],
      });
    } else if (/(?:^|\/)classes\d*\.dex$/i.test(p)) {
      units.push({
        id: `verify_dex_${sanitizeIdPart(p)}`,
        bundlePath: p,
        kind: 'dex',
        depth: computeDepth(p),
        parentId: 'node.codesign',
        childIds: [],
      });
    }
  }
  units.sort((a, b) => b.depth - a.depth || a.bundlePath.localeCompare(b.bundlePath));
  return { rootBundlePath: 'AndroidManifest.xml', units };
}

function discoverWebWasmSignableUnits(paths: string[]): {
  rootBundlePath: string | null;
  units: DiscoveredSignableUnit[];
} {
  const units: DiscoveredSignableUnit[] = [];
  for (const p of paths) {
    if (/\.wasm$/i.test(p)) {
      units.push({
        id: `hash_wasm_${sanitizeIdPart(p)}`,
        bundlePath: p,
        kind: 'wasm_module',
        depth: computeDepth(p),
        parentId: 'node.codesign',
        childIds: [],
      });
    }
  }
  units.sort((a, b) => b.depth - a.depth || a.bundlePath.localeCompare(b.bundlePath));
  return { rootBundlePath: 'manifest.webmanifest', units };
}

function discoverGenericSignableUnits(paths: string[]): {
  rootBundlePath: string | null;
  units: DiscoveredSignableUnit[];
} {
  const units: DiscoveredSignableUnit[] = [];
  for (const p of paths) {
    if (/\.(dylib|so|dll|exe|wasm|node)$/i.test(p)) {
      units.push({
        id: `sign_bin_${sanitizeIdPart(p)}`,
        bundlePath: p,
        kind: p.endsWith('.wasm') ? 'wasm_module' : 'shared_lib',
        depth: computeDepth(p),
        parentId: 'node.codesign',
        childIds: [],
      });
    }
  }
  units.sort((a, b) => b.depth - a.depth || a.bundlePath.localeCompare(b.bundlePath));
  return { rootBundlePath: null, units };
}

/**
 * Builds an inside-out topological `DelegatableTask[]` DAG ready for `planDelegationWaves()`
 * and `executeDelegatedWaves()` from `src/engine/taskDelegator.ts`.
 */
export function buildInsideOutSigningDag(params: {
  inspection: ArchiveInspection;
  platformOverride?: ArtifactPlatform;
}): InsideOutDagBuildResult {
  const platform = params.platformOverride || params.inspection.detectedPlatform;
  const entryPaths = params.inspection.entries.map((e) => e.entryName);
  const { rootBundlePath, units } = discoverSignableUnits(entryPaths, platform);

  const tasks: DelegatableTask[] = [];
  const enclosureEdges: Array<{ parentTaskId: string; childTaskId: string }> = [];

  // Wave 0: Parallel non-overlapping prep nodes
  tasks.push(
    {
      id: 'node.entitlements',
      title: 'Synthesize & validate platform entitlements',
      description: `Validate capability entitlements for target platform ${platform}.`,
      role: 'security',
      targetPaths: ['__stage__/prep/entitlements.json'],
      dependsOn: [],
      priority: 100,
    },
    {
      id: 'node.plist',
      title: 'Normalize bundle manifest & version metadata',
      description: `Prepare bundle identifier and platform metadata for ${platform}.`,
      role: 'builder',
      targetPaths: ['__stage__/prep/bundle-manifest.json'],
      dependsOn: [],
      priority: 95,
    },
    {
      id: 'node.assets',
      title: 'Verify icons, assets & non-code resources',
      description: `Inspect asset integrity and resource catalog for ${platform}.`,
      role: 'builder',
      targetPaths: ['__stage__/prep/assets-manifest.json'],
      dependsOn: [],
      priority: 90,
    }
  );

  // Node embed prepares provisioning/manifest bindings once all Wave 0 prep tasks succeed
  tasks.push({
    id: 'node.embed',
    title: 'Bind provisioning profile / store metadata',
    description: 'Bind verified entitlements and manifest metadata prior to outer signing.',
    role: 'integrator',
    targetPaths: ['__stage__/embed/provisioning-binding'],
    dependsOn: ['node.entitlements', 'node.plist', 'node.assets'],
    priority: 85,
  });

  const rootAppUnit = units.find((u) => u.kind === 'app_bundle') || null;
  const nestedUnits = units.filter((u) => u.kind !== 'app_bundle');

  // Schedule each nested unit strictly depending on its enclosed child units
  for (const unit of nestedUnits) {
    const childDeps = unit.childIds.slice();
    // Leaf nested items depend on Wave 0 entitlements validation so disallowed caps fail early
    const deps = childDeps.length > 0 ? childDeps : ['node.entitlements'];

    for (const childId of childDeps) {
      enclosureEdges.push({ parentTaskId: unit.id, childTaskId: childId });
    }

    tasks.push({
      id: unit.id,
      title: `Sign nested ${unit.kind}: ${unit.bundlePath}`,
      description: `Inside-out step (depth ${unit.depth}) for ${unit.bundlePath}`,
      role: 'builder',
      targetPaths: [`__stage__/sign/${unit.bundlePath}`],
      dependsOn: deps,
      priority: 50 + Math.min(30, unit.depth * 3),
    });
  }

  // Outer signing gate waits on `node.embed` AND all direct children of root bundle (or all nested units)
  const directRootChildren = rootAppUnit
    ? nestedUnits.filter((u) => u.parentId === rootAppUnit.id).map((u) => u.id)
    : nestedUnits.filter((u) => u.parentId === 'node.codesign' || !u.parentId).map((u) => u.id);

  // Include all leaf/unparented nested items so nothing is left out of outer seal
  const outerSignDeps = Array.from(
    new Set<string>([
      'node.embed',
      ...directRootChildren,
      ...nestedUnits.map((u) => u.id),
    ])
  );

  for (const childId of nestedUnits.map((u) => u.id)) {
    enclosureEdges.push({ parentTaskId: 'node.codesign', childTaskId: childId });
  }

  tasks.push({
    id: 'node.codesign',
    title: `Seal outer ${platform} bundle`,
    description: `Execute platform signer (fail-closed) on ${rootBundlePath || platform} after nested units.`,
    role: 'security',
    targetPaths: [`__stage__/codesign/${rootBundlePath || platform}`],
    dependsOn: outerSignDeps,
    priority: 40,
  });

  tasks.push({
    id: 'node.repack',
    title: `Repackage deterministic ${platform} artifact`,
    description: 'Reassemble deterministic ZIP/bundle artifact and record SHA-256 handle.',
    role: 'integrator',
    targetPaths: [`__stage__/repack/artifact.${platform}`],
    dependsOn: ['node.codesign'],
    priority: 30,
  });

  tasks.push({
    id: 'node.attest',
    title: 'Generate outer Ed25519 provenance envelope',
    description: 'Compute RFC 8785 JCS manifest and verify outer Ed25519 provenance attestation.',
    role: 'auditor',
    targetPaths: ['__stage__/attest/provenance-receipt.json'],
    dependsOn: ['node.repack'],
    priority: 20,
  });

  return {
    platform,
    rootBundlePath,
    units,
    tasks,
    enclosureEdges,
  };
}

/**
 * Verifies against a schedule plan or execution report that every enclosing parent ran in a
 * strictly later wave (or orderIndex) than every enclosed child component.
 */
export function verifyTopologicalInsideOutOrder(
  dag: InsideOutDagBuildResult,
  plan: DelegationSchedulePlan,
  report?: DelegationExecutionReport
): { valid: boolean; violations: string[] } {
  const violations: string[] = [];

  for (const edge of dag.enclosureEdges) {
    const parentNode = plan.nodesById.get(edge.parentTaskId);
    const childNode = plan.nodesById.get(edge.childTaskId);
    if (!parentNode || !childNode) {
      violations.push(`Missing DAG node for edge ${edge.childTaskId} -> ${edge.parentTaskId}`);
      continue;
    }
    if (childNode.waveIndex >= parentNode.waveIndex) {
      violations.push(
        `Inside-out wave violation: child "${edge.childTaskId}" (wave ${childNode.waveIndex}) must precede parent "${edge.parentTaskId}" (wave ${parentNode.waveIndex}).`
      );
    }
  }

  if (report) {
    const byId = new Map(report.records.map((r) => [r.taskId, r]));
    for (const edge of dag.enclosureEdges) {
      const pRec = byId.get(edge.parentTaskId);
      const cRec = byId.get(edge.childTaskId);
      if (pRec && cRec && pRec.status === 'completed' && cRec.status === 'completed') {
        if (cRec.waveIndex >= pRec.waveIndex) {
          violations.push(
            `Execution wave violation: child "${edge.childTaskId}" (wave ${cRec.waveIndex}) did not complete strictly before "${edge.parentTaskId}" (wave ${pRec.waveIndex}).`
          );
        }
      }
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}
