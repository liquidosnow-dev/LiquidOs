import { describe, expect, it } from 'vitest';
import {
  appendImmuneLedgerEntry,
  computeSemanticTopologyHash,
  exportImmuneLedgerMarkdown,
  rollbackToLastCleanEntry,
  runFull5PassHardeningCycle,
  runPass1StaticSemantic,
  runPass2AdversarialEdgeCases,
  verifyImmuneLedgerChain,
} from './immuneHardeningEngine.ts';

describe('immuneHardeningEngine', () => {
  it('preserves semantic topology hash invariance across cosmetic identifier renames', () => {
    const a = 'export function check(trimmed: string) { return trimmed.length > 0; }';
    const b = 'export function verify(normalizedInput: string) { return normalizedInput.length > 0; }';
    expect(computeSemanticTopologyHash(a)).toBe(computeSemanticTopologyHash(b));
  });

  it('flags critical static vulnerabilities in Pass 1 (eval / node:crypto in client util)', () => {
    const result = runPass1StaticSemantic([
      {
        path: 'src/utils/badModule.ts',
        content: 'import crypto from "node:crypto";\nexport const run = (s: string) => eval(s);',
      },
    ]);
    expect(result.status).toBe('FAIL');
    expect(result.findings.some((f) => f.rule === 'NO_DYNAMIC_EVAL')).toBe(true);
    expect(result.findings.some((f) => f.rule === 'NO_NODE_CORE_IN_CLIENT_UTIL')).toBe(true);
  });

  it('blocks all 10 adversarial edge-case probes in Pass 2 strict mode and flags relaxed mode', () => {
    const strict = runPass2AdversarialEdgeCases(true);
    expect(strict.status).toBe('PASS');
    expect(strict.blockedCount).toBe(10);
    expect(strict.fragilityScore).toBe(0);

    const relaxed = runPass2AdversarialEdgeCases(false);
    expect(relaxed.status).toBe('FAIL');
    expect(relaxed.fragilityCount).toBeGreaterThan(0);
  });

  it('pauses at the Pass 3 HITL gate when criticality exceeds threshold and proceeds once approved', () => {
    const riskySamples = [
      {
        path: 'src/components/Unsafe.tsx',
        content: 'export const x = (el: HTMLElement, h: string) => { el.innerHTML = h; eval(h); };',
      },
    ];
    const paused = runFull5PassHardeningCycle({
      seed: 1337,
      samples: riskySamples,
      criticalityThreshold: 40,
      hitlApproved: false,
      nowIso: '2026-12-24T18:00:00.000Z',
    });
    expect(paused.overallStatus).toBe('AWAITING_HITL');
    expect(paused.pass3.hitlApprovalRequired).toBe(true);
    expect(paused.pass4).toBeNull();

    const approved = runFull5PassHardeningCycle({
      seed: 1337,
      samples: riskySamples,
      criticalityThreshold: 40,
      hitlApproved: true,
      nowIso: '2026-12-24T18:00:00.000Z',
    });
    expect(approved.pass4).not.toBeNull();
    expect(approved.overallStatus).toBe('ROLLED_BACK');
    expect(approved.negativeTrainingSamples.length).toBeGreaterThan(0);
  });

  it('triggers atomic rollback & negative training sample on Pass 4 shadow latency regression', () => {
    const regressed = runFull5PassHardeningCycle({
      seed: 2026,
      simulateLatencyRegression: true,
      nowIso: '2026-12-24T18:05:00.000Z',
    });
    expect(regressed.overallStatus).toBe('ROLLED_BACK');
    expect(regressed.pass4?.regressionDetected).toBe(true);
    expect(regressed.negativeTrainingSamples.some((s) => s.failedPass === 4)).toBe(true);
  });

  it('hash-chains the Hardening Ledger, detects tampering, rolls back cleanly, and exports Markdown', () => {
    const cleanCycle = runFull5PassHardeningCycle({
      seed: 2026,
      nowIso: '2026-12-24T18:10:00.000Z',
    });
    expect(cleanCycle.overallStatus).toBe('PROMOTED');

    let ledger = appendImmuneLedgerEntry([], {
      seed: cleanCycle.seed,
      cycleId: cleanCycle.cycleId,
      status: 'PROMOTED',
      criticalityScore: cleanCycle.pass3.criticalityScore,
      selectedPatchStrategy: cleanCycle.pass3.patchCandidates[0].strategy,
      codebaseFingerprint: cleanCycle.codebaseFingerprint,
      summary: 'Baseline promoted cleanly.',
      passStatuses: { 1: 'PASS', 2: 'PASS', 3: 'PASS', 4: 'PASS', 5: 'PASS' },
      negativeTrainingSamples: [],
      timestamp: cleanCycle.completedAt,
    });

    ledger = appendImmuneLedgerEntry(ledger, {
      seed: 2027,
      cycleId: 'IMM-2027-BAD',
      status: 'ROLLED_BACK',
      criticalityScore: 84,
      selectedPatchStrategy: 'FULL_ISOLATION',
      codebaseFingerprint: cleanCycle.codebaseFingerprint,
      summary: 'Latency regression rollback.',
      passStatuses: { 1: 'PASS', 2: 'PASS', 3: 'AWAITING_HITL', 4: 'FAIL', 5: 'ROLLED_BACK' },
      negativeTrainingSamples: [],
      timestamp: '2026-12-24T18:12:00.000Z',
    });

    expect(verifyImmuneLedgerChain(ledger)).toEqual({ valid: true, corruptedIndex: null });
    const rollback = rollbackToLastCleanEntry(ledger);
    expect(rollback.cleanEntry?.cycleId).toBe(cleanCycle.cycleId);
    expect(rollback.droppedCount).toBe(1);

    const md = exportImmuneLedgerMarkdown(ledger);
    expect(md).toContain('# Hardening Ledger — Recursive Immune System');
    expect(md).toContain('VERIFIED');

    const tampered = ledger.map((e, i) => (i === 0 ? { ...e, summary: 'tampered' } : e));
    expect(verifyImmuneLedgerChain(tampered)).toEqual({ valid: false, corruptedIndex: 0 });
  });
});
