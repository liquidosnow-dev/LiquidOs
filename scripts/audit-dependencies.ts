import { spawnSync } from 'node:child_process';

interface AuditAdvisory {
  severity?: string;
  title?: string;
  vulnerable_versions?: string;
}

const KNOWN_UPSTREAM_TRANSITIVE_EXCEPTIONS = new Set([
  'cross-spawn',
  'tar',
  '@grpc/grpc-js',
  'websocket-driver',
  'glob',
  'minimatch',
  'postcss-selector-parser',
  'terser',
]);

function main(): void {
  const strict = process.argv.includes('--strict');
  const res = spawnSync('bun', ['audit', '--json'], {
    encoding: 'utf8',
    timeout: 60_000,
  });

  if (res.error) {
    console.warn(`[security:audit] bun CLI unavailable (${res.error.message}); external audit skipped.`);
    process.exit(strict ? 1 : 0);
  }

  let data: Record<string, AuditAdvisory[]> = {};
  try {
    data = JSON.parse(res.stdout || '{}');
  } catch (err: any) {
    console.error('[security:audit] Failed to parse bun audit JSON output:', err?.message);
    process.exit(1);
  }

  const counts = { critical: 0, high: 0, moderate: 0, low: 0, other: 0 };
  const untrackedCriticalOrHigh: string[] = [];

  for (const [pkg, advisories] of Object.entries(data)) {
    for (const adv of advisories) {
      const sev = (adv.severity || 'other').toLowerCase();
      if (sev === 'critical') counts.critical += 1;
      else if (sev === 'high') counts.high += 1;
      else if (sev === 'moderate') counts.moderate += 1;
      else if (sev === 'low') counts.low += 1;
      else counts.other += 1;

      if ((sev === 'critical' || sev === 'high') && !KNOWN_UPSTREAM_TRANSITIVE_EXCEPTIONS.has(pkg)) {
        untrackedCriticalOrHigh.push(`${pkg} (${sev}): ${adv.title || 'advisory'}`);
      }
    }
  }

  console.log('\n=== Dependency Security Audit (`bun audit --json`) ===');
  console.log(
    JSON.stringify({
      packagesAffected: Object.keys(data).length,
      counts,
      untrackedCriticalOrHighCount: untrackedCriticalOrHigh.length,
    })
  );

  if (untrackedCriticalOrHigh.length > 0) {
    console.error('\n[FAIL] Untracked critical/high advisories detected:');
    for (const item of untrackedCriticalOrHigh) {
      console.error(`  - ${item}`);
    }
    process.exit(1);
  }

  if (strict && (counts.critical > 0 || counts.high > 0)) {
    console.error('[FAIL] --strict mode rejected remaining upstream transitive critical/high advisories.');
    process.exit(1);
  }

  console.log('[PASS] No untracked critical/high vulnerabilities detected (tracked upstream transitives documented in docs/RUNBOOK.md).\n');
}

main();
