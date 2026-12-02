/**
 * Structured 10-Step Intent-to-Attestation Execution Pipeline (src/utils/intentPipeline.ts)
 *
 * Implements deterministic intent contracts, scoped context engineering,
 * autonomy routing, boundary governance, bounded self-repair, human diff review,
 * and attested checkpoint capture for CodexFlow on LiquidOS ONE.
 */

import { ProjectFile, ToolCall } from '../types';
import { FileModification, FileModificationEvaluation } from '../engine/recursiveEngine';
import { validateIngestPath } from './onDeviceFs';
import { sha256Hex } from './securityCrypto';
import { canonicalize } from './contractRegistry';

export type TaskHorizon = 'single-shot' | 'auto-loop';

export interface IntentAcceptanceContract {
  contractId: string;
  rawIntent: string;
  inputChannel: 'voice' | 'text' | 'mixed';
  persona: string;
  modelName: string;
  targetPaths: string[];
  runtimeConstraints: string[];
  securityBoundaries: string[];
  verificationChecks: string[];
  horizon: TaskHorizon;
  maxIterations: number;
  maxRepairAttempts: number;
  createdAt: number;
}

export interface ScopedContextFile {
  path: string;
  language: string;
  bytes: number;
  sha256: string;
  excerpt: string;
}

export interface DeterministicContextBundle {
  contractId: string;
  persona: string;
  referencedPaths: string[];
  missingPaths: string[];
  files: ScopedContextFile[];
  totalBytes: number;
  truncatedFiles: string[];
  contextDigest: string;
}

export interface AutonomyRoutingDecision {
  horizon: TaskHorizon;
  modelName: string;
  maxIterations: number;
  maxRepairAttempts: number;
  requiresHumanCheckpoint: boolean;
  reason: string;
}

export interface BoundaryGovernanceResult {
  allowed: boolean;
  violations: string[];
  checkedToolCalls: number;
  checkedPaths: string[];
}

export interface BoundedRepairStepResult {
  resolved: boolean;
  attemptsUsed: number;
  maxRepairAttempts: number;
  circuitBreakerTripped: boolean;
  finalEvaluation: FileModificationEvaluation;
  diagnosticTrail: string[];
  escalateToHuman: boolean;
}

export interface DiffReviewItem {
  path: string;
  action: FileModification['action'];
  bytesBefore: number;
  bytesAfter: number;
  deltaBytes: number;
  approvedByGovernance: boolean;
}

export interface HumanDiffReviewSummary {
  contractId: string;
  readyToApply: boolean;
  items: DiffReviewItem[];
  totalAddedBytes: number;
  totalRemovedBytes: number;
  blockingDiagnostics: string[];
}

export interface AttestedCheckpointRecord {
  checkpointId: string;
  contractId: string;
  intentDigest: string;
  contextDigest: string;
  treeDigest: string;
  horizon: TaskHorizon;
  modelName: string;
  appliedPaths: string[];
  reusableTemplateSlug: string;
  attestedAt: number;
}

const DEFAULT_MAX_CONTEXT_BYTES = 24_000;
const SENSITIVE_PATH_PATTERNS = [
  /(^|\/)\.env($|\.)/i,
  /(^|\/)\.git(\/|$)/i,
  /id_rsa|id_ed25519|\.pem$/i,
  /^\/?(etc|proc|sys|dev|var\/run)\//i,
];

/**
 * Step 1: Parse raw voice/text intent into a deterministic Intent + Acceptance Contract.
 */
export async function buildIntentAcceptanceContract(input: {
  prompt: string;
  inputChannel?: 'voice' | 'text' | 'mixed';
  persona: string;
  modelName: string;
  autonomousMode: boolean;
  workspaceFiles?: ProjectFile[];
  maxIterations?: number;
  maxRepairAttempts?: number;
}): Promise<IntentAcceptanceContract> {
  const rawIntent = input.prompt.trim();
  const mentionMatches = Array.from(rawIntent.matchAll(/@([a-zA-Z0-9_./-]+)/g)).map(
    (m) => m[1]
  );

  // Also detect bare relative paths mentioned directly in speech/text (e.g. src/App.tsx)
  const barePathMatches = Array.from(
    rawIntent.matchAll(/\b((?:src|an_nexus|tests|scripts|public|docs)\/[a-zA-Z0-9_./-]+\.[a-zA-Z0-9]+)\b/g)
  ).map((m) => m[1]);

  const workspaceSet = new Set((input.workspaceFiles ?? []).map((f) => f.path));
  const combinedPaths = Array.from(new Set([...mentionMatches, ...barePathMatches]));
  const targetPaths =
    combinedPaths.length > 0
      ? combinedPaths
      : Array.from(workspaceSet).slice(0, 3);

  const horizon: TaskHorizon = input.autonomousMode ? 'auto-loop' : 'single-shot';
  const maxIterations = horizon === 'auto-loop' ? Math.max(1, Math.min(8, input.maxIterations ?? 4)) : 1;
  const maxRepairAttempts = Math.max(1, Math.min(4, input.maxRepairAttempts ?? 2));

  const digest = await sha256Hex(
    canonicalize({
      rawIntent,
      persona: input.persona,
      modelName: input.modelName,
      targetPaths,
      horizon,
    })
  );

  return {
    contractId: `intent_${digest.slice(0, 12)}`,
    rawIntent,
    inputChannel: input.inputChannel ?? 'text',
    persona: input.persona,
    modelName: input.modelName,
    targetPaths,
    runtimeConstraints: [
      'TypeScript strict compliance (tsc --noEmit)',
      'Preserve existing public interfaces unless explicitly refactored',
      'Tailwind CSS utilities only (no inline <style> or raw HTML injection)',
    ],
    securityBoundaries: [
      'No hardcoded secrets or unvalidated path traversal',
      'All workspace mutations gated via validateIngestPath & Ed25519 control plane',
    ],
    verificationChecks: ['typecheck', 'unit_tests', 'build_compile'],
    horizon,
    maxIterations,
    maxRepairAttempts,
    createdAt: Date.now(),
  };
}

/**
 * Step 2-3: Assemble deduplicated, byte-bounded deterministic context from target files.
 */
export async function assembleDeterministicContext(
  contract: IntentAcceptanceContract,
  workspaceFiles: ProjectFile[],
  maxBytes: number = DEFAULT_MAX_CONTEXT_BYTES
): Promise<DeterministicContextBundle> {
  const byPath = new Map<string, ProjectFile>();
  for (const file of workspaceFiles) {
    if (!byPath.has(file.path)) {
      byPath.set(file.path, file);
    }
  }

  const dedupedTargets = Array.from(new Set(contract.targetPaths));
  const files: ScopedContextFile[] = [];
  const missingPaths: string[] = [];
  const truncatedFiles: string[] = [];
  let totalBytes = 0;

  for (const targetPath of dedupedTargets) {
    const file = byPath.get(targetPath);
    if (!file) {
      missingPaths.push(targetPath);
      continue;
    }

    const remaining = Math.max(0, maxBytes - totalBytes);
    if (remaining <= 0) {
      truncatedFiles.push(targetPath);
      continue;
    }

    const rawBytes = new TextEncoder().encode(file.content).byteLength;
    let excerpt = file.content;
    if (rawBytes > remaining) {
      const approxChars = Math.max(256, Math.floor(remaining * 0.9));
      excerpt = `${file.content.slice(0, approxChars)}\n/* ...truncated cleanly... */`;
      truncatedFiles.push(targetPath);
    }

    const excerptBytes = new TextEncoder().encode(excerpt).byteLength;
    totalBytes += excerptBytes;

    files.push({
      path: file.path,
      language: file.language,
      bytes: rawBytes,
      sha256: await sha256Hex(file.content),
      excerpt,
    });
  }

  const contextDigest = await sha256Hex(
    canonicalize({
      contractId: contract.contractId,
      persona: contract.persona,
      fileDigests: files.map((f) => ({ path: f.path, sha256: f.sha256 })),
      missingPaths,
    })
  );

  return {
    contractId: contract.contractId,
    persona: contract.persona,
    referencedPaths: files.map((f) => f.path),
    missingPaths,
    files,
    totalBytes,
    truncatedFiles,
    contextDigest,
  };
}

/**
 * Step 4: Route task horizon & autonomy guardrails.
 */
export function routeTaskExecution(contract: IntentAcceptanceContract): AutonomyRoutingDecision {
  if (contract.horizon === 'single-shot') {
    return {
      horizon: 'single-shot',
      modelName: contract.modelName,
      maxIterations: 1,
      maxRepairAttempts: 1,
      requiresHumanCheckpoint: true,
      reason: 'Fast single-turn execution selected for scoped edit.',
    };
  }

  return {
    horizon: 'auto-loop',
    modelName: contract.modelName,
    maxIterations: contract.maxIterations,
    maxRepairAttempts: contract.maxRepairAttempts,
    requiresHumanCheckpoint: true,
    reason: 'Bounded RecursiveEngine multi-step synthesis & verification loop enabled.',
  };
}

/**
 * Step 5: Enforce least-privilege path and tool boundary governance across voice & text inputs.
 */
export function verifyToolBoundaryGovernance(
  modifications: FileModification[],
  toolCalls: ToolCall[] = [],
  allowedPrefixes?: string[]
): BoundaryGovernanceResult {
  const violations: string[] = [];
  const checkedPaths: string[] = [];

  for (const mod of modifications) {
    checkedPaths.push(mod.path);
    const pathCheck = validateIngestPath(mod.path);
    if (!pathCheck.ok) {
      violations.push(`Invalid path "${mod.path}": ${pathCheck.reason}`);
      continue;
    }

    if (SENSITIVE_PATH_PATTERNS.some((pattern) => pattern.test(mod.path))) {
      violations.push(`Blocked sensitive path "${mod.path}" under governance-by-design policy.`);
    }

    if (
      allowedPrefixes &&
      allowedPrefixes.length > 0 &&
      !allowedPrefixes.some((prefix) => mod.path.startsWith(prefix))
    ) {
      violations.push(`Path "${mod.path}" falls outside declared scope prefixes (${allowedPrefixes.join(', ')}).`);
    }
  }

  for (const tc of toolCalls) {
    if (tc.status === 'failed' && /unauthorized|forbidden|escalation/i.test(tc.error || '')) {
      violations.push(`Tool "${tc.toolName}" reported boundary error: ${tc.error}`);
    }
  }

  return {
    allowed: violations.length === 0,
    violations,
    checkedToolCalls: toolCalls.length,
    checkedPaths,
  };
}

/**
 * Steps 7-8: Run objective verification paired with bounded self-repair circuit breaking.
 */
export async function runBoundedRepairCycle(options: {
  initialModifications: FileModification[];
  evaluate: (mods: FileModification[]) => Promise<FileModificationEvaluation>;
  attemptRepair: (
    mods: FileModification[],
    diagnostics: string[],
    attempt: number
  ) => Promise<FileModification[]>;
  maxRepairAttempts: number;
}): Promise<BoundedRepairStepResult> {
  const cap = Math.max(0, Math.min(4, options.maxRepairAttempts));
  let currentMods = options.initialModifications;
  let evaluation = await options.evaluate(currentMods);
  const diagnosticTrail: string[] = [...evaluation.diagnostics];
  let attemptsUsed = 0;

  while (!evaluation.passed && attemptsUsed < cap) {
    attemptsUsed += 1;
    currentMods = await options.attemptRepair(currentMods, evaluation.diagnostics, attemptsUsed);
    evaluation = await options.evaluate(currentMods);
    if (evaluation.diagnostics.length > 0) {
      diagnosticTrail.push(`Repair #${attemptsUsed}: ${evaluation.diagnostics.join(' | ')}`);
    }
  }

  const circuitBreakerTripped = !evaluation.passed && attemptsUsed >= cap;

  return {
    resolved: evaluation.passed,
    attemptsUsed,
    maxRepairAttempts: cap,
    circuitBreakerTripped,
    finalEvaluation: evaluation,
    diagnosticTrail,
    escalateToHuman: !evaluation.passed,
  };
}

/**
 * Step 9: Build structured human diff review summary prior to workspace commit.
 */
export function buildHumanDiffReview(
  contract: IntentAcceptanceContract,
  modifications: FileModification[],
  existingFiles: ProjectFile[],
  evaluation: FileModificationEvaluation,
  governance: BoundaryGovernanceResult
): HumanDiffReviewSummary {
  const existingMap = new Map(existingFiles.map((f) => [f.path, f.content]));
  const items: DiffReviewItem[] = [];
  let totalAddedBytes = 0;
  let totalRemovedBytes = 0;

  for (const mod of modifications) {
    const prev = existingMap.get(mod.path) ?? '';
    const bytesBefore = new TextEncoder().encode(prev).byteLength;
    const bytesAfter =
      mod.action === 'delete' ? 0 : new TextEncoder().encode(mod.content).byteLength;
    const deltaBytes = bytesAfter - bytesBefore;

    if (deltaBytes >= 0) totalAddedBytes += deltaBytes;
    else totalRemovedBytes += Math.abs(deltaBytes);

    items.push({
      path: mod.path,
      action: mod.action,
      bytesBefore,
      bytesAfter,
      deltaBytes,
      approvedByGovernance: governance.allowed,
    });
  }

  const blockingDiagnostics = [...governance.violations, ...(evaluation.passed ? [] : evaluation.diagnostics)];

  return {
    contractId: contract.contractId,
    readyToApply: governance.allowed && evaluation.passed,
    items,
    totalAddedBytes,
    totalRemovedBytes,
    blockingDiagnostics,
  };
}

/**
 * Step 10: Capture attested workspace checkpoint & reusable pattern slug.
 */
export async function finalizeAttestedCheckpoint(options: {
  contract: IntentAcceptanceContract;
  context: DeterministicContextBundle;
  evaluation: FileModificationEvaluation;
}): Promise<AttestedCheckpointRecord> {
  const intentDigest = await sha256Hex(canonicalize(options.contract));
  const checkpointDigest = await sha256Hex(
    canonicalize({
      contractId: options.contract.contractId,
      intentDigest,
      contextDigest: options.context.contextDigest,
      treeDigest: options.evaluation.treeDigest,
    })
  );

  const slugBase = options.contract.rawIntent
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);

  return {
    checkpointId: `chk_${checkpointDigest.slice(0, 12)}`,
    contractId: options.contract.contractId,
    intentDigest,
    contextDigest: options.context.contextDigest,
    treeDigest: options.evaluation.treeDigest,
    horizon: options.contract.horizon,
    modelName: options.contract.modelName,
    appliedPaths: options.evaluation.changedPaths,
    reusableTemplateSlug: slugBase || 'codexflow-workflow',
    attestedAt: Date.now(),
  };
}
