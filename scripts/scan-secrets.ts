import fs from 'node:fs';
import path from 'node:path';

interface SecretFinding {
  file: string;
  line: number;
  rule: string;
}

const ROOT = process.cwd();
const SCAN_DIRS = ['src', 'scripts', 'an_nexus', 'android', 'Skills', 'docs'];
const SCAN_ROOT_FILES = ['server.ts', 'package.json', 'index.html', 'vite.config.ts', 'tsconfig.json'];

const EXCLUDED_PATH_PARTS = [
  `${path.sep}node_modules${path.sep}`,
  `${path.sep}dist${path.sep}`,
  `${path.sep}.vitest-coverage${path.sep}`,
  `${path.sep}.control-plane-state${path.sep}`,
  `${path.sep}public${path.sep}assets${path.sep}`,
];

const RULES: Array<{ name: string; regex: RegExp }> = [
  { name: 'Google API key', regex: /\bAIza[0-9A-Za-z\-_]{24,}\b/g },
  { name: 'OpenAI/OpenRouter secret', regex: /\bsk-(?:or-v1-)?[0-9A-Za-z\-_]{20,}\b/g },
  { name: 'Perplexity API key', regex: /\bpplx-[0-9A-Za-z]{20,}\b/g },
  { name: 'GitHub PAT', regex: /\bgh[pousr]_[0-9A-Za-z]{24,}\b/g },
  { name: 'Slack token', regex: /\bxox[baprs]-[0-9A-Za-z\-]{16,}\b/g },
  { name: 'Private key PEM header', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
];

const ALLOWED_SAFE_MARKERS = /CANARY|DUMMY|PLACEHOLDER|REDACTED|fixture|test_vector|example/i;

function isTestFile(relPath: string): boolean {
  return (
    relPath.endsWith('.test.ts') ||
    relPath.endsWith('.test.tsx') ||
    relPath.includes('chaos-benchmark') ||
    relPath.startsWith('tests/')
  );
}

function collectFiles(dir: string, out: string[]): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (EXCLUDED_PATH_PARTS.some((p) => full.includes(p))) continue;
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else if (/\.(ts|tsx|js|mjs|py|json|kt|kts|xml|md|yml|yaml|toml|html)$/i.test(entry.name)) {
      out.push(full);
    }
  }
}

function main(): void {
  const files: string[] = [];
  for (const rel of SCAN_ROOT_FILES) {
    const full = path.join(ROOT, rel);
    if (fs.existsSync(full)) files.push(full);
  }
  for (const dir of SCAN_DIRS) {
    collectFiles(path.join(ROOT, dir), files);
  }

  const findings: SecretFinding[] = [];
  for (const file of files) {
    const rel = path.relative(ROOT, file);
    if (isTestFile(rel)) continue;
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      if (ALLOWED_SAFE_MARKERS.test(line)) return;
      for (const rule of RULES) {
        rule.regex.lastIndex = 0;
        if (rule.regex.test(line)) {
          findings.push({ file: rel, line: idx + 1, rule: rule.name });
        }
      }
    });
  }

  console.log(`\n[Secret Scanner] Scanned ${files.length} source/config files.`);
  if (findings.length > 0) {
    for (const f of findings) {
      console.error(`  [FAIL] ${f.file}:${f.line} matched ${f.rule}`);
    }
    process.exit(1);
  }
  console.log('  [PASS] 0 hardcoded secret literals detected.\n');
}

main();
