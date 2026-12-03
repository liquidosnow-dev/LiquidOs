/**
 * Cross-Device Interoperable Release Manifest & Provenance Verifier
 * (src/signing/interopManifest.ts)
 *
 * Unifies multi-device release targets (iOS, Android, Web/PWA/Wasm, Desktop) under a single
 * RFC 8785 (JCS) contract and Ed25519 provenance layer:
 *  - Maps third-party distribution/reseller labels (`PPQ`, `PPQLess`, `JIT`, etc.) strictly
 *    at the edge into standardized capability contracts so core logic stays vendor-neutral.
 *  - Reuses `environmentVerifier.ts` (`validateManifestPayload`, `validateAssetLinksPayload`)
 *    for Web/PWA & Android TWA interoperability checks alongside iOS entitlement checks.
 *  - Verifies outer artifact SHA-256 + Ed25519 Control Plane receipts using real WebCrypto
 *    (`clientEd25519Verifier.validateControlPlaneDeploymentReceipt`).
 *  - Strictly distinguishes `outerEd25519Provenance` from `nativePlatformSignature` so outer
 *    attestation is never confused with Apple AMFI or Google Play v2/v3 validation.
 */

import type { ArtifactHandle, ArtifactPlatform } from '../artifacts/artifactStore';
import type { ArchiveInspection } from '../artifacts/ipaUnpack';
import { canonicalize, digestCanonical } from '../utils/contractRegistry';
import {
  validateManifestPayload,
  validateAssetLinksPayload,
} from '../utils/environmentVerifier';
import {
  validateControlPlaneDeploymentReceipt,
  type BinaryArtifactInput,
  type ClientReceiptVerificationResult,
  type ClientSignedReceipt,
  type ControlPlanePublicKeyring,
} from '../utils/clientEd25519Verifier';
import type { ProjectFile } from '../types';

export type CanonicalCapabilityTier =
  | 'ios_app_store'
  | 'ios_adhoc_profile'
  | 'ios_dev_jit'
  | 'android_play_v3'
  | 'web_pwa_twa'
  | 'desktop_notarized';

export interface EdgeCapabilityProfile {
  rawChannelLabel: string;
  canonicalTier: CanonicalCapabilityTier;
  targetPlatform: ArtifactPlatform;
  allowedEntitlements: string[];
  requiresProvisioningProfile: boolean;
  requiresHardwareKeystoreOrP12: boolean;
  supportsDynamicCodegenJit: boolean;
}

const EDGE_TIER_ALIASES: Record<string, Omit<EdgeCapabilityProfile, 'rawChannelLabel'>> = {
  ppq: {
    canonicalTier: 'ios_adhoc_profile',
    targetPlatform: 'ios',
    allowedEntitlements: ['aps-environment', 'com.apple.developer.associated-domains'],
    requiresProvisioningProfile: true,
    requiresHardwareKeystoreOrP12: true,
    supportsDynamicCodegenJit: false,
  },
  ppqless: {
    canonicalTier: 'ios_app_store',
    targetPlatform: 'ios',
    allowedEntitlements: [
      'aps-environment',
      'com.apple.developer.associated-domains',
      'com.apple.security.application-groups',
    ],
    requiresProvisioningProfile: true,
    requiresHardwareKeystoreOrP12: true,
    supportsDynamicCodegenJit: false,
  },
  jit: {
    canonicalTier: 'ios_dev_jit',
    targetPlatform: 'ios',
    allowedEntitlements: ['get-task-allow', 'com.apple.developer.kernel.extended-virtual-addressing'],
    requiresProvisioningProfile: true,
    requiresHardwareKeystoreOrP12: true,
    supportsDynamicCodegenJit: true,
  },
  appstore: {
    canonicalTier: 'ios_app_store',
    targetPlatform: 'ios',
    allowedEntitlements: ['aps-environment', 'com.apple.developer.associated-domains'],
    requiresProvisioningProfile: true,
    requiresHardwareKeystoreOrP12: true,
    supportsDynamicCodegenJit: false,
  },
  playstore: {
    canonicalTier: 'android_play_v3',
    targetPlatform: 'android',
    allowedEntitlements: ['INTERNET', 'POST_NOTIFICATIONS', 'DIGITAL_ASSET_LINKS'],
    requiresProvisioningProfile: false,
    requiresHardwareKeystoreOrP12: true,
    supportsDynamicCodegenJit: false,
  },
  android: {
    canonicalTier: 'android_play_v3',
    targetPlatform: 'android',
    allowedEntitlements: ['INTERNET', 'DIGITAL_ASSET_LINKS'],
    requiresProvisioningProfile: false,
    requiresHardwareKeystoreOrP12: true,
    supportsDynamicCodegenJit: false,
  },
  pwa: {
    canonicalTier: 'web_pwa_twa',
    targetPlatform: 'web_wasm',
    allowedEntitlements: ['webcrypto', 'service_worker', 'wasm_instantiate'],
    requiresProvisioningProfile: false,
    requiresHardwareKeystoreOrP12: false,
    supportsDynamicCodegenJit: false,
  },
  wasm: {
    canonicalTier: 'web_pwa_twa',
    targetPlatform: 'web_wasm',
    allowedEntitlements: ['webcrypto', 'wasm_instantiate'],
    requiresProvisioningProfile: false,
    requiresHardwareKeystoreOrP12: false,
    supportsDynamicCodegenJit: false,
  },
  desktop: {
    canonicalTier: 'desktop_notarized',
    targetPlatform: 'desktop',
    allowedEntitlements: ['com.apple.security.cs.allow-jit', 'hardened-runtime'],
    requiresProvisioningProfile: false,
    requiresHardwareKeystoreOrP12: true,
    supportsDynamicCodegenJit: true,
  },
};

/**
 * Normalizes informal distribution/reseller labels (`PPQ`, `PPQLess`, `JIT`, etc.) at the
 * edge into deterministic cross-device capability profiles.
 */
export function normalizeSigningCapabilityTier(
  rawTierLabel: string,
  fallbackPlatform: ArtifactPlatform = 'generic'
): EdgeCapabilityProfile {
  const key = String(rawTierLabel || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  const matched = EDGE_TIER_ALIASES[key];
  if (matched) {
    return {
      rawChannelLabel: rawTierLabel,
      ...matched,
    };
  }

  if (fallbackPlatform === 'android') {
    return { rawChannelLabel: rawTierLabel, ...EDGE_TIER_ALIASES.android };
  }
  if (fallbackPlatform === 'web_wasm') {
    return { rawChannelLabel: rawTierLabel, ...EDGE_TIER_ALIASES.pwa };
  }
  if (fallbackPlatform === 'desktop') {
    return { rawChannelLabel: rawTierLabel, ...EDGE_TIER_ALIASES.desktop };
  }
  return { rawChannelLabel: rawTierLabel, ...EDGE_TIER_ALIASES.appstore };
}

export interface InteropReleaseManifest {
  schemaVersion: '1.0.0';
  bundleId: string;
  version: string;
  platforms: ArtifactPlatform[];
  capabilityProfiles: EdgeCapabilityProfile[];
  artifacts: Array<{
    handleId: string;
    platform: ArtifactPlatform;
    format: string;
    fileName: string;
    sha256: string;
    byteLength: number;
    entryCount?: number;
  }>;
  canonicalJson: string;
  manifestSha256: string;
}

/**
 * Produces an RFC 8785 JCS canonical multi-device manifest linking ArtifactHandles without
 * pulling raw binary payloads into JSON/Text state.
 */
export function buildInteropReleaseManifest(params: {
  bundleId: string;
  version: string;
  tierLabels?: string[];
  artifacts: Array<{
    handle: ArtifactHandle;
    inspection?: ArchiveInspection;
  }>;
}): InteropReleaseManifest {
  const cleanBundleId = String(params.bundleId || '').trim();
  if (!/^[a-zA-Z0-9.-]+$/.test(cleanBundleId)) {
    throw new Error(`Invalid bundleId for interop manifest: "${params.bundleId}"`);
  }

  const cleanVersion = String(params.version || '1.0.0').trim();
  const platforms = Array.from(new Set(params.artifacts.map((a) => a.handle.platform))).sort();

  const capabilityProfiles = (params.tierLabels && params.tierLabels.length > 0
    ? params.tierLabels.map((lbl, idx) =>
        normalizeSigningCapabilityTier(
          lbl,
          params.artifacts[idx]?.handle.platform || platforms[0] || 'generic'
        )
      )
    : platforms.map((p) => normalizeSigningCapabilityTier(p, p))
  ).sort((a, b) => a.canonicalTier.localeCompare(b.canonicalTier));

  const artifactRecords = params.artifacts
    .map((a) => ({
      handleId: a.handle.handleId,
      platform: a.handle.platform,
      format: a.handle.format,
      fileName: a.handle.fileName,
      sha256: a.handle.sha256,
      byteLength: a.handle.byteLength,
      ...(typeof a.inspection?.entryCount === 'number'
        ? { entryCount: a.inspection.entryCount }
        : {}),
    }))
    .sort((a, b) => a.fileName.localeCompare(b.fileName));

  const payload = {
    schemaVersion: '1.0.0' as const,
    bundleId: cleanBundleId,
    version: cleanVersion,
    platforms,
    capabilityProfiles: capabilityProfiles.map((p) => ({
      canonicalTier: p.canonicalTier,
      targetPlatform: p.targetPlatform,
      allowedEntitlements: p.allowedEntitlements,
      requiresProvisioningProfile: p.requiresProvisioningProfile,
      requiresHardwareKeystoreOrP12: p.requiresHardwareKeystoreOrP12,
      supportsDynamicCodegenJit: p.supportsDynamicCodegenJit,
    })),
    artifacts: artifactRecords,
  };

  const canonicalJson = canonicalize(payload);
  const manifestSha256 = digestCanonical(payload);

  return {
    ...payload,
    capabilityProfiles,
    canonicalJson,
    manifestSha256,
  };
}

export interface CrossDeviceParityResult {
  platform: ArtifactPlatform;
  valid: boolean;
  checks: Array<{ name: string; passed: boolean; detail: string }>;
}

/**
 * Validates cross-device structural readiness across iOS, Android, and Web/PWA targets.
 */
export function verifyCrossDeviceParity(params: {
  inspections: ArchiveInspection[];
  webManifest?: unknown;
  androidAssetLinks?: unknown;
}): { allPassed: boolean; results: CrossDeviceParityResult[] } {
  const results: CrossDeviceParityResult[] = [];

  for (const insp of params.inspections) {
    const checks: Array<{ name: string; passed: boolean; detail: string }> = [];

    if (insp.detectedPlatform === 'ios') {
      checks.push({
        name: 'ios_app_bundle',
        passed: Boolean(insp.iosDetails?.appBundleDir),
        detail: insp.iosDetails?.appBundleDir || 'Missing Payload/*.app directory',
      });
      checks.push({
        name: 'ios_info_plist',
        passed: Boolean(insp.iosDetails?.hasInfoPlist),
        detail: insp.iosDetails?.hasInfoPlist ? 'Info.plist present' : 'Missing Info.plist',
      });
    } else if (insp.detectedPlatform === 'android') {
      checks.push({
        name: 'android_manifest',
        passed: Boolean(insp.androidDetails?.hasAndroidManifest),
        detail: insp.androidDetails?.hasAndroidManifest
          ? 'AndroidManifest.xml present'
          : 'Missing AndroidManifest.xml',
      });
      if (params.androidAssetLinks !== undefined) {
        const dal = validateAssetLinksPayload(params.androidAssetLinks);
        checks.push({
          name: 'android_asset_links',
          passed: dal.valid,
          detail: dal.reason,
        });
      }
    } else if (insp.detectedPlatform === 'web_wasm') {
      checks.push({
        name: 'web_bundle_entrypoint',
        passed: Boolean(
          insp.webDetails?.hasWebManifest || (insp.webDetails?.wasmModules.length || 0) > 0
        ),
        detail: `webManifest=${Boolean(insp.webDetails?.hasWebManifest)}, wasmCount=${insp.webDetails?.wasmModules.length || 0}`,
      });
      if (params.webManifest !== undefined) {
        const wm = validateManifestPayload(params.webManifest);
        checks.push({
          name: 'web_manifest_schema',
          passed: wm.valid,
          detail: wm.reason,
        });
      }
    }

    results.push({
      platform: insp.detectedPlatform,
      valid: checks.length > 0 && checks.every((c) => c.passed),
      checks,
    });
  }

  return {
    allPassed: results.length > 0 && results.every((r) => r.valid),
    results,
  };
}

export interface OuterProvenanceAttestationResult {
  /** Whether LiquidOS outer Ed25519 signature & SHA-256 artifact digests passed */
  outerEd25519Provenance: 'VERIFIED' | 'FAILED';
  /** Strictly separated native OS acceptance state — never conflated with Ed25519 receipt */
  nativePlatformSignature: 'VERIFIED_NATIVE' | 'UNVERIFIED_BLOCKED' | 'NOT_APPLICABLE';
  receiptVerification: ClientReceiptVerificationResult;
  authorityNotice: string;
}

/**
 * Verifies the outer Ed25519 provenance receipt over workspace manifests + binary artifacts
 * (`.ipa`, `.apk`, `.wasm`) while keeping native OS TrustCache/Play signature state strictly separate.
 */
export async function verifyOuterBinaryProvenance(params: {
  receipt: Partial<ClientSignedReceipt> | null | undefined;
  keyring: ControlPlanePublicKeyring;
  manifestFiles: ProjectFile[];
  binaryArtifacts: BinaryArtifactInput[];
  targetPlatform: ArtifactPlatform;
  nativeSignatureAppliedAndVerified?: boolean;
  expectedProjectName?: string;
  expectedChannel?: 'edge' | 'genspark' | 'cloudflare';
}): Promise<OuterProvenanceAttestationResult> {
  const receiptVerification = await validateControlPlaneDeploymentReceipt({
    receipt: params.receipt,
    keyring: params.keyring,
    files: params.manifestFiles,
    binaryArtifacts: params.binaryArtifacts,
    expectedProjectName: params.expectedProjectName,
    expectedChannel: params.expectedChannel,
  });

  const nativePlatformSignature: OuterProvenanceAttestationResult['nativePlatformSignature'] =
    params.targetPlatform === 'web_wasm'
      ? 'NOT_APPLICABLE'
      : params.nativeSignatureAppliedAndVerified
      ? 'VERIFIED_NATIVE'
      : 'UNVERIFIED_BLOCKED';

  return {
    outerEd25519Provenance: receiptVerification.verified ? 'VERIFIED' : 'FAILED',
    nativePlatformSignature,
    receiptVerification,
    authorityNotice:
      nativePlatformSignature === 'UNVERIFIED_BLOCKED'
        ? `Outer Ed25519 envelope verified only (${receiptVerification.verified}); native ${params.targetPlatform} OS signature remains UNVERIFIED_BLOCKED without host platform toolchain verification.`
        : `Outer Ed25519 provenance=${receiptVerification.verified ? 'VERIFIED' : 'FAILED'}; nativePlatformSignature=${nativePlatformSignature}.`,
  };
}
