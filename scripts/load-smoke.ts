const TARGET_URL = process.env.LOAD_SMOKE_URL || 'http://127.0.0.1:3000/api/health';
const CONCURRENCY = Math.min(32, Math.max(4, Number(process.env.LOAD_SMOKE_CONCURRENCY || 12)));
const REQUESTS = Math.min(100, Math.max(CONCURRENCY, Number(process.env.LOAD_SMOKE_TOTAL || 24)));

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

async function main(): Promise<void> {
  const latencies: number[] = [];
  let failures = 0;
  let nextIdx = 0;

  async function worker(): Promise<void> {
    while (true) {
      const i = nextIdx;
      nextIdx += 1;
      if (i >= REQUESTS) return;
      const t0 = performance.now();
      try {
        const res = await fetch(TARGET_URL, { signal: AbortSignal.timeout(5000) });
        await res.text();
        latencies.push(performance.now() - t0);
        if (!res.ok) failures += 1;
      } catch {
        failures += 1;
      }
    }
  }

  const startedAt = performance.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const totalMs = Math.round(performance.now() - startedAt);
  latencies.sort((a, b) => a - b);

  const summary = {
    targetUrl: TARGET_URL,
    totalRequests: REQUESTS,
    concurrency: CONCURRENCY,
    failures,
    totalDurationMs: totalMs,
    p50Ms: Number(percentile(latencies, 50).toFixed(1)),
    p95Ms: Number(percentile(latencies, 95).toFixed(1)),
  };

  console.log('\n=== LiquidOS ONE Bounded Load Smoke Probe ===');
  console.log(JSON.stringify(summary));

  if (failures > 0) {
    console.error(`[FAIL] ${failures} request(s) failed during load smoke.`);
    process.exit(1);
  }
  console.log('[PASS] 0 failed responses under bounded concurrent load.\n');
}

main();
