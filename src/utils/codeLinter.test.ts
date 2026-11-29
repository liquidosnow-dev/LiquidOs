import { describe, expect, it } from 'vitest';
import {
  applyAllAutoFixes,
  applyLintFix,
  isLintableScriptFile,
  lintScriptCode,
} from './codeLinter';

describe('ESLint-compatible Real-Time Code Linter', () => {
  it('passes clean TypeScript code without false positives', () => {
    const cleanCode = `
import { useState } from 'react';

export function Counter({ initial = 0 }: { initial?: number }) {
  const [count, setCount] = useState(initial);
  let nextValue = count + 1;
  nextValue += 1;
  return count === 0 ? nextValue : count;
}
`;
    const res = lintScriptCode(cleanCode, 'src/Counter.tsx', 'typescript');
    expect(res.skipped).toBe(false);
    expect(res.errorCount).toBe(0);
    expect(res.warningCount).toBe(0);
    expect(res.diagnostics).toHaveLength(0);
  });

  it('ignores rule patterns inside comments, strings, and template literals', () => {
    const code = `
// var legacy == 1; debugger; eval("bad");
const msg = "console.log(1); if (a == b) {}";
const tpl = \`var x = 1; x == 2;\`;
export const out = msg + tpl;
`;
    const res = lintScriptCode(code, 'src/safeStrings.ts', 'typescript');
    expect(res.errorCount).toBe(0);
    expect(res.warningCount).toBe(0);
  });

  it('detects core ESLint errors (no-var, no-debugger, no-eval, unbalanced delimiters)', () => {
    const buggy = [
      'var legacy = 1;',
      'debugger;',
      'const total = eval("legacy + 1");',
      'if (total > 0) {',
    ].join('\n');

    const res = lintScriptCode(buggy, 'src/buggy.ts', 'typescript');
    const ruleIds = res.diagnostics.map((d) => d.ruleId);

    expect(ruleIds).toContain('no-var');
    expect(ruleIds).toContain('no-debugger');
    expect(ruleIds).toContain('no-eval');
    expect(ruleIds).toContain('syntax/unbalanced-delimiters');
    expect(res.errorCount).toBeGreaterThanOrEqual(4);
  });

  it('detects warnings (eqeqeq, no-console, prefer-const, no-unused-vars, no-duplicate-imports, TS rules)', () => {
    const code = [
      "import { readFile } from 'node:fs';",
      "import { writeFile } from 'node:fs';",
      '// @ts-ignore suppress type error',
      'export function run(input: any) {',
      '  let constantVal = 42;',
      '  const unusedLocal = 99;',
      '  if (input == constantVal) {',
      '    console.log(readFile);',
      '  }',
      '  if (false) {}',
      '  return writeFile;',
      '}',
    ].join('\n');

    const res = lintScriptCode(code, 'src/sample.ts', 'typescript');
    const rules = res.diagnostics.map((d) => d.ruleId);

    expect(rules).toContain('no-duplicate-imports');
    expect(rules).toContain('@typescript-eslint/ban-ts-comment');
    expect(rules).toContain('@typescript-eslint/no-explicit-any');
    expect(rules).toContain('prefer-const');
    expect(rules).toContain('no-unused-vars');
    expect(rules).toContain('eqeqeq');
    expect(rules).toContain('no-console');
    expect(rules).toContain('no-empty');
    expect(res.warningCount).toBeGreaterThanOrEqual(7);
  });

  it('supports single and batch deterministic auto-fixes', () => {
    const code = 'var a = 1;\nlet b = 2;\nexport const ok = a == b;\n';
    const initial = lintScriptCode(code, 'src/fixme.ts', 'typescript');
    const varDiag = initial.diagnostics.find((d) => d.ruleId === 'no-var');
    expect(varDiag?.fix).toBeDefined();

    const once = applyLintFix(code, varDiag!.fix!);
    expect(once.startsWith('let a = 1;')).toBe(true);

    const batch = applyAllAutoFixes(code, initial.diagnostics);
    expect(batch.appliedCount).toBe(3);
    expect(batch.code).toContain('const b = 2;');
    expect(batch.code).toContain('a === b');
  });

  it('skips non-JS/TS files cleanly', () => {
    expect(isLintableScriptFile('index.html', 'html')).toBe(false);
    expect(isLintableScriptFile('styles.css', 'css')).toBe(false);
    expect(isLintableScriptFile('worker.mts')).toBe(true);

    const htmlRes = lintScriptCode('<div>var x == 1</div>', 'index.html', 'html');
    expect(htmlRes.skipped).toBe(true);
    expect(htmlRes.diagnostics).toHaveLength(0);
  });
});
