import { describe, expect, it } from 'vitest';
import { createSeededRng, runIndustryBenchmarkSuite } from './industryBenchmarkSuite';

describe('Industry deployment, cross-runtime parity & seeded chaos benchmark suite', () => {
  it('produces deterministic seeded PRNG sequences for reproducible chaos ordering', () => {
    const a = createSeededRng(4242);
    const b = createSeededRng(4242);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('passes all 15 fail-closed & cross-runtime scenarios without secret leakage', async () => {
    const report = await runIndustryBenchmarkSuite({
      seed: 1337,
      iterations: 1,
      timeoutMs: 25000,
      includePython: true,
    });

    expect(report.contract).toBe('AN-CHAOS-BENCH-001');
    expect(report.secretLeakDetected).toBe(false);
    expect(report.timedOut).toBe(false);
    expect(report.failedScenarios).toBe(0);
    expect(report.totalScenarios).toBe(15);
    expect(report.verdict).toBe('PASS');
    expect(report.domainSummary['crypto-parity'].passed).toBe(4);
    expect(report.domainSummary['sandbox-byok'].passed).toBe(3);
    expect(report.domainSummary['abuse-ssrf'].passed).toBe(3);
    expect(report.domainSummary['storage-sql'].passed).toBe(3);
    expect(report.domainSummary['genui-uri'].passed).toBe(1);
    expect(report.domainSummary['industry-deploy'].passed).toBe(1);
  });

  it('respects tight timeout bounds and marks remaining scenarios failed when exceeded', async () => {
    const report = await runIndustryBenchmarkSuite({
      seed: 99,
      iterations: 2,
      timeoutMs: 500,
      includePython: false,
    });
    expect(report.scenarios.length).toBe(30);
    expect(report.timedOut).toBe(true);
    expect(report.verdict).toBe('FAIL');
    expect(report.scenarios.some((s) => s.observedResult.startsWith('TIMEOUT:'))).toBe(true);
  });
});
