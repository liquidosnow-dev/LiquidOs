#!/usr/bin/env tsx
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { runIndustryBenchmarkSuite } from '../src/utils/industryBenchmarkSuite.ts';
import { FLUTTER_INGRESS_BRIDGE_DART } from '../src/utils/sovereignSubstrate.ts';

function parseArg(flag: string, fallback: string): string {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  const eq = process.argv.find((a) => a.startsWith(`${flag}=`));
  if (eq) return eq.slice(flag.length + 1);
  return fallback;
}

async function main() {
  const seed = Number.parseInt(parseArg('--seed', '1337'), 10);
  const iterations = Number.parseInt(parseArg('--iterations', '1'), 10);
  const timeoutMs = Number.parseInt(parseArg('--timeout', '25000'), 10);
  const outPath = path.resolve(
    process.cwd(),
    parseArg('--out', 'artifacts/chaos_benchmark_receipt.json')
  );

  console.log('=== LiquidOS Seeded Chaos & Industry Deployment Benchmark Gate ===');
  console.log(`seed=${seed} iterations=${iterations} timeoutMs=${timeoutMs}`);

  const report = await runIndustryBenchmarkSuite({
    seed,
    iterations,
    timeoutMs,
    includePython: true,
  });

  // Cross-runtime verification: Python unittest + Flutter Ingress Bridge contract check
  const pyTests = spawnSync('python3', ['-m', 'unittest', 'discover', '-s', 'tests'], {
    encoding: 'utf8',
    timeout: 15000,
  });
  const pythonUnitPassed = pyTests.status === 0;
  const flutterBridgePresent =
    FLUTTER_INGRESS_BRIDGE_DART.includes('class FlutterIngressBridge') &&
    FLUTTER_INGRESS_BRIDGE_DART.includes("protocols: ['Bearer', authToken]");

  for (const s of report.scenarios) {
    const tag = s.passed ? 'PASS' : 'FAIL';
    console.log(
      `[${tag}] [iter=${s.iteration}] [${s.domain}] ${s.name} (${s.durationMs}ms)`
    );
    console.log(`       expected: ${s.expectedBoundary}`);
    console.log(`       observed: ${s.observedResult}`);
  }

  console.log(
    `[EXTRA] Python unittest suite: ${pythonUnitPassed ? 'PASS' : 'FAIL'} (rc=${pyTests.status})`
  );
  console.log(
    `[EXTRA] Flutter ingress bridge contract: ${flutterBridgePresent ? 'PASS' : 'FAIL'}`
  );

  const combinedVerdict =
    report.verdict === 'PASS' && pythonUnitPassed && flutterBridgePresent ? 'PASS' : 'FAIL';

  const artifact = {
    ...report,
    verdict: combinedVerdict,
    crossRuntimeExtras: {
      pythonUnittestPassed: pythonUnitPassed,
      pythonExitCode: pyTests.status ?? 1,
      flutterIngressBridgeContractValid: flutterBridgePresent,
    },
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(artifact, null, 2) + '\n', 'utf8');
  console.log(`artifact: ${outPath}`);
  console.log(
    `verdict=${combinedVerdict} passed=${report.passedScenarios}/${report.totalScenarios} secretLeak=${report.secretLeakDetected} durationMs=${report.durationMs}`
  );

  process.exit(combinedVerdict === 'PASS' ? 0 : 1);
}

main().catch((err) => {
  console.error('Chaos benchmark runner crashed:', err);
  process.exit(1);
});
