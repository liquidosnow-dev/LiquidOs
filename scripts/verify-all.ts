import { spawnSync } from 'node:child_process';

interface GateStep {
  name: string;
  command: string;
  args: string[];
  required: boolean;
}

const STEPS: GateStep[] = [
  { name: 'Secret Scan', command: 'npx', args: ['tsx', 'scripts/scan-secrets.ts'], required: true },
  { name: 'Firestore Rules Lint', command: 'npx', args: ['eslint', 'firestore.rules'], required: true },
  { name: 'TypeScript Typecheck', command: 'npm', args: ['run', 'lint'], required: true },
  { name: 'ESLint Code & Rules', command: 'npx', args: ['eslint', 'firestore.rules', 'server.ts', 'src/server', 'src/utils', '--max-warnings=0'], required: true },
  { name: 'Vitest Suite', command: 'npm', args: ['test'], required: true },
  { name: 'Chaos Parity & Security', command: 'npm', args: ['run', 'chaos'], required: true },
  { name: 'Predelivery Matrix', command: 'npm', args: ['run', 'test:predelivery'], required: true },
  { name: 'Python Unittest Suite', command: 'python3', args: ['-m', 'unittest', 'discover', '-s', 'tests'], required: true },
  { name: 'Python Security Gates Runner', command: 'python3', args: ['scripts/run_security_gates.py', '--receipt', '/tmp/liquidos_pva_verify.json'], required: true },
  { name: 'Dependency Audit Report', command: 'npx', args: ['tsx', 'scripts/audit-dependencies.ts'], required: true },
  { name: 'Vite Production Build', command: 'npm', args: ['run', 'build'], required: true },
];

function checkExternalBinary(bin: string, versionArg = '--version'): { installed: boolean; detail: string } {
  const res = spawnSync(bin, [versionArg], { encoding: 'utf8', timeout: 3000 });
  if (res.error || res.status !== 0) {
    return { installed: false, detail: 'NOT INSTALLED (external toolchain gate)' };
  }
  const firstLine = (res.stdout || res.stderr || '').trim().split('\n')[0] || 'installed';
  return { installed: true, detail: firstLine };
}

function main(): void {
  console.log('\n=== LiquidOS ONE Unified Verification Runner ===\n');
  let failures = 0;

  for (const step of STEPS) {
    process.stdout.write(`▶ ${step.name}... `);
    const start = Date.now();
    const res = spawnSync(step.command, step.args, {
      encoding: 'utf8',
      timeout: 180_000,
    });
    const ms = Date.now() - start;
    if (res.status === 0) {
      console.log(`PASS (${ms}ms)`);
    } else {
      console.log(`FAIL (rc=${res.status ?? 'err'}, ${ms}ms)`);
      const output = `${res.stdout || ''}\n${res.stderr || ''}`.trim();
      console.error(output.slice(-2000));
      if (step.required) failures += 1;
    }
  }

  console.log('\n=== External Toolchain Visibility (Explicitly Non-Promoted) ===');
  for (const [label, bin] of [
    ['Rust (cargo)', 'cargo'],
    ['Gradle CLI', 'gradle'],
    ['Java JDK', 'java'],
    ['Android ADB', 'adb'],
    ['Flutter CLI', 'flutter'],
  ] as const) {
    const status = checkExternalBinary(bin);
    console.log(`  - ${label}: ${status.detail}`);
  }

  console.log('');
  if (failures > 0) {
    console.error(`[verify:all] FAILED (${failures} required gate(s) failed).`);
    process.exit(1);
  }
  console.log('[verify:all] ALL LOCAL VERIFICATION GATES PASSED.');
}

main();
