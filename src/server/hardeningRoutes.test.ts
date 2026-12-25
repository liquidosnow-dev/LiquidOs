import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  appendHardeningLedgerSchema,
  appendServerLedgerEntry,
  verifyServerLedgerFile,
} from './hardeningRoutes.ts';
import { getTelemetryAnchorsSnapshot, resetTelemetryAnchors } from './securityMiddleware.ts';

const tmpDirs: string[] = [];

afterEach(() => {
  resetTelemetryAnchors();
  while (tmpDirs.length > 0) {
    const d = tmpDirs.pop();
    if (d && fs.existsSync(d)) fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('hardeningRoutes & telemetry anchors', () => {
  it('appends and verifies SHA-256 hash-chained JSONL ledger entries and catches tampering', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'immune-ledger-'));
    tmpDirs.push(dir);
    const jsonl = path.join(dir, 'hardening-ledger.jsonl');
    const md = path.join(dir, 'HARDENING_LEDGER.md');

    const e1 = appendServerLedgerEntry(
      {
        cycleId: 'IMM-2026-001',
        status: 'PROMOTED',
        criticalityScore: 22,
        selectedPatchStrategy: 'MINIMAL_GUARD',
        codebaseFingerprint: 'abcdef0123456789',
        summary: 'Clean baseline verification.',
        passStatuses: { '1': 'PASS', '2': 'PASS', '3': 'PASS', '4': 'PASS', '5': 'PASS' },
      },
      jsonl,
      md
    );

    const e2 = appendServerLedgerEntry(
      {
        cycleId: 'IMM-2026-002',
        status: 'ROLLED_BACK',
        criticalityScore: 78,
        selectedPatchStrategy: 'FULL_ISOLATION',
        codebaseFingerprint: 'fedcba9876543210',
        summary: 'Rollback triggered by shadow latency spike.',
        passStatuses: { '1': 'PASS', '2': 'PASS', '3': 'AWAITING_HITL', '4': 'FAIL', '5': 'ROLLED_BACK' },
      },
      jsonl,
      md
    );

    expect(e2.previousHash).toBe(e1.hash);
    const verified = verifyServerLedgerFile(jsonl);
    expect(verified.valid).toBe(true);
    expect(verified.entries).toHaveLength(2);
    expect(fs.readFileSync(md, 'utf-8')).toContain('VERIFIED');

    const corrupted = fs.readFileSync(jsonl, 'utf-8').replace('Clean baseline verification.', 'Tampered');
    fs.writeFileSync(jsonl, corrupted, 'utf-8');
    const tampered = verifyServerLedgerFile(jsonl);
    expect(tampered.valid).toBe(false);
    expect(tampered.corruptedIndex).toBe(0);
  });

  it('rejects invalid cycleId or out-of-range criticalityScore in Zod schema', () => {
    const bad = appendHardeningLedgerSchema.safeParse({
      cycleId: '../escape',
      status: 'PROMOTED',
      criticalityScore: 150,
      selectedPatchStrategy: 'MINIMAL_GUARD',
      codebaseFingerprint: 'not-hex!!!',
      summary: 'bad',
      passStatuses: {},
    });
    expect(bad.success).toBe(false);
  });

  it('returns clean initial telemetry anchor snapshot', () => {
    const snap = getTelemetryAnchorsSnapshot();
    expect(snap.totalBuffered).toBe(0);
    expect(snap.rollbackRecommended).toBe(false);
    expect(snap.recent5xxCount).toBe(0);
  });
});
