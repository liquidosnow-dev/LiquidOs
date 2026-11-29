export type LintSeverity = 'error' | 'warning';
export type LintRuleLevel = 'error' | 'warning' | 'off';

export type LintRuleId =
  | 'syntax/unbalanced-delimiters'
  | 'no-var'
  | 'no-debugger'
  | 'no-eval'
  | 'eqeqeq'
  | 'no-console'
  | 'no-empty'
  | 'no-duplicate-imports'
  | 'no-unused-vars'
  | 'prefer-const'
  | '@typescript-eslint/no-explicit-any'
  | '@typescript-eslint/ban-ts-comment';

export interface LintFix {
  title: string;
  startOffset: number;
  endOffset: number;
  replacement: string;
}

export interface LintDiagnostic {
  id: string;
  ruleId: LintRuleId;
  severity: LintSeverity;
  message: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  startOffset: number;
  endOffset: number;
  fix?: LintFix;
}

export interface LintRuleMeta {
  id: LintRuleId;
  defaultLevel: LintRuleLevel;
  category: 'syntax' | 'best-practices' | 'variables' | 'typescript';
  description: string;
}

export interface LintResult {
  diagnostics: LintDiagnostic[];
  errorCount: number;
  warningCount: number;
  skipped: boolean;
  languageLabel: string;
  durationMs: number;
}

export const LINT_RULE_CATALOG: LintRuleMeta[] = [
  {
    id: 'syntax/unbalanced-delimiters',
    defaultLevel: 'error',
    category: 'syntax',
    description: 'Disallow unclosed or mismatched brackets, strings, or comments.',
  },
  {
    id: 'no-var',
    defaultLevel: 'error',
    category: 'best-practices',
    description: 'Require let or const instead of var.',
  },
  {
    id: 'no-debugger',
    defaultLevel: 'error',
    category: 'syntax',
    description: 'Disallow the use of debugger statements.',
  },
  {
    id: 'no-eval',
    defaultLevel: 'error',
    category: 'best-practices',
    description: 'Disallow the use of eval().',
  },
  {
    id: 'eqeqeq',
    defaultLevel: 'warning',
    category: 'best-practices',
    description: 'Require the use of === and !== instead of == and !=.',
  },
  {
    id: 'no-console',
    defaultLevel: 'warning',
    category: 'best-practices',
    description: 'Warn on console.log / console.debug / console.info statements.',
  },
  {
    id: 'no-empty',
    defaultLevel: 'warning',
    category: 'best-practices',
    description: 'Disallow empty block statements.',
  },
  {
    id: 'no-duplicate-imports',
    defaultLevel: 'warning',
    category: 'variables',
    description: 'Disallow duplicate module imports.',
  },
  {
    id: 'no-unused-vars',
    defaultLevel: 'warning',
    category: 'variables',
    description: 'Disallow unused variables and imports (ignores _-prefixed identifiers).',
  },
  {
    id: 'prefer-const',
    defaultLevel: 'warning',
    category: 'variables',
    description: 'Require const declarations for initialized variables never reassigned.',
  },
  {
    id: '@typescript-eslint/no-explicit-any',
    defaultLevel: 'warning',
    category: 'typescript',
    description: 'Disallow the explicit any type annotation in TypeScript files.',
  },
  {
    id: '@typescript-eslint/ban-ts-comment',
    defaultLevel: 'warning',
    category: 'typescript',
    description: 'Disallow @ts-ignore / @ts-nocheck comments without description.',
  },
];

export const DEFAULT_LINT_RULES: Record<LintRuleId, LintRuleLevel> = LINT_RULE_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item.defaultLevel;
    return acc;
  },
  {} as Record<LintRuleId, LintRuleLevel>
);

type TokenKind =
  | 'identifier'
  | 'keyword'
  | 'number'
  | 'string'
  | 'template'
  | 'regex'
  | 'punctuator'
  | 'comment';

interface Token {
  kind: TokenKind;
  value: string;
  start: number;
  end: number;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
  unterminated?: boolean;
}

const JS_KEYWORDS = new Set([
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'default',
  'delete',
  'do',
  'else',
  'enum',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'function',
  'if',
  'import',
  'in',
  'instanceof',
  'let',
  'new',
  'null',
  'return',
  'static',
  'super',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  'yield',
]);

const REGEX_PRECEDING_KEYWORDS = new Set([
  'return',
  'case',
  'throw',
  'in',
  'of',
  'typeof',
  'void',
  'delete',
  'await',
  'yield',
  'new',
  'else',
  'do',
]);

const REGEX_PRECEDING_PUNCTUATORS = new Set([
  '(',
  '[',
  '{',
  ',',
  ';',
  ':',
  '?',
  '=',
  '!',
  '&',
  '|',
  '^',
  '~',
  '+',
  '-',
  '*',
  '/',
  '%',
  '<',
  '>',
  '===',
  '!==',
  '==',
  '!=',
  '<=',
  '>=',
  '&&',
  '||',
  '??',
  '=>',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '...',
]);

const MULTI_PUNCTUATORS = [
  '===',
  '!==',
  '>>>',
  '??=',
  '&&=',
  '||=',
  '...',
  '==',
  '!=',
  '<=',
  '>=',
  '=>',
  '&&',
  '||',
  '??',
  '?.',
  '++',
  '--',
  '+=',
  '-=',
  '*=',
  '/=',
  '%=',
  '**',
  '<<',
  '>>',
];

export function isLintableScriptFile(filePath: string, language?: string): boolean {
  const normalized = (filePath || '').toLowerCase();
  if (/\.(tsx?|jsx?|mjs|cjs|mts|cts)$/.test(normalized)) {
    return true;
  }
  return language === 'typescript' || language === 'javascript';
}

export function isTypeScriptFile(filePath: string, language?: string): boolean {
  const normalized = (filePath || '').toLowerCase();
  if (/\.(tsx?|mts|cts)$/.test(normalized)) {
    return true;
  }
  if (/\.(jsx?|mjs|cjs)$/.test(normalized)) {
    return false;
  }
  return language === 'typescript';
}

function isIdentStart(ch: string): boolean {
  return (
    (ch >= 'a' && ch <= 'z') ||
    (ch >= 'A' && ch <= 'Z') ||
    ch === '_' ||
    ch === '$'
  );
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || (ch >= '0' && ch <= '9');
}

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function tokenizeScript(code: string): Token[] {
  const tokens: Token[] = [];
  const len = code.length;
  let i = 0;
  let line = 1;
  let column = 1;

  // Stack for template literal interpolation brace depth:
  // each entry tracks how many nested `{` remain before returning to template scanning.
  const templateBraceStack: number[] = [];

  const advance = (count = 1) => {
    for (let k = 0; k < count && i < len; k++) {
      if (code[i] === '\n') {
        line++;
        column = 1;
      } else {
        column++;
      }
      i++;
    }
  };

  const scanTemplateSegment = (startOffset: number, startLine: number, startCol: number) => {
    while (i < len) {
      const ch = code[i];
      if (ch === '\\') {
        advance(Math.min(2, len - i));
        continue;
      }
      if (ch === '`') {
        advance(1);
        tokens.push({
          kind: 'template',
          value: code.slice(startOffset, i),
          start: startOffset,
          end: i,
          line: startLine,
          column: startCol,
          endLine: line,
          endColumn: column,
        });
        return;
      }
      if (ch === '$' && code[i + 1] === '{') {
        tokens.push({
          kind: 'template',
          value: code.slice(startOffset, i),
          start: startOffset,
          end: i,
          line: startLine,
          column: startCol,
          endLine: line,
          endColumn: column,
        });
        const exprStart = i;
        const exprLine = line;
        const exprCol = column;
        advance(2); // consume '${'
        tokens.push({
          kind: 'punctuator',
          value: '${',
          start: exprStart,
          end: i,
          line: exprLine,
          column: exprCol,
          endLine: line,
          endColumn: column,
        });
        templateBraceStack.push(1);
        return;
      }
      advance(1);
    }

    tokens.push({
      kind: 'template',
      value: code.slice(startOffset, i),
      start: startOffset,
      end: i,
      line: startLine,
      column: startCol,
      endLine: line,
      endColumn: column,
      unterminated: true,
    });
  };

  const lastNonCommentToken = (): Token | undefined => {
    for (let idx = tokens.length - 1; idx >= 0; idx--) {
      if (tokens[idx].kind !== 'comment') return tokens[idx];
    }
    return undefined;
  };

  const canStartRegex = (): boolean => {
    const prev = lastNonCommentToken();
    if (!prev) return true;
    if (prev.kind === 'keyword') return REGEX_PRECEDING_KEYWORDS.has(prev.value);
    if (prev.kind === 'punctuator') return REGEX_PRECEDING_PUNCTUATORS.has(prev.value);
    return false;
  };

  while (i < len) {
    const ch = code[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      advance(1);
      continue;
    }

    const startOffset = i;
    const startLine = line;
    const startCol = column;

    // Comments
    if (ch === '/' && code[i + 1] === '/') {
      advance(2);
      while (i < len && code[i] !== '\n') {
        advance(1);
      }
      tokens.push({
        kind: 'comment',
        value: code.slice(startOffset, i),
        start: startOffset,
        end: i,
        line: startLine,
        column: startCol,
        endLine: line,
        endColumn: column,
      });
      continue;
    }

    if (ch === '/' && code[i + 1] === '*') {
      advance(2);
      let closed = false;
      while (i < len) {
        if (code[i] === '*' && code[i + 1] === '/') {
          advance(2);
          closed = true;
          break;
        }
        advance(1);
      }
      tokens.push({
        kind: 'comment',
        value: code.slice(startOffset, i),
        start: startOffset,
        end: i,
        line: startLine,
        column: startCol,
        endLine: line,
        endColumn: column,
        unterminated: !closed,
      });
      continue;
    }

    // String literals
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      advance(1);
      let closed = false;
      while (i < len) {
        const cur = code[i];
        if (cur === '\\') {
          advance(Math.min(2, len - i));
          continue;
        }
        if (cur === '\n') {
          break;
        }
        if (cur === quote) {
          advance(1);
          closed = true;
          break;
        }
        advance(1);
      }
      tokens.push({
        kind: 'string',
        value: code.slice(startOffset, i),
        start: startOffset,
        end: i,
        line: startLine,
        column: startCol,
        endLine: line,
        endColumn: column,
        unterminated: !closed,
      });
      continue;
    }

    // Template literal start
    if (ch === '`') {
      advance(1);
      scanTemplateSegment(startOffset, startLine, startCol);
      continue;
    }

    // Regex literal vs '/' operator
    if (ch === '/' && canStartRegex()) {
      advance(1);
      let inCharClass = false;
      let closed = false;
      while (i < len) {
        const cur = code[i];
        if (cur === '\\') {
          advance(Math.min(2, len - i));
          continue;
        }
        if (cur === '\n') {
          break;
        }
        if (cur === '[') {
          inCharClass = true;
        } else if (cur === ']' && inCharClass) {
          inCharClass = false;
        } else if (cur === '/' && !inCharClass) {
          advance(1);
          closed = true;
          break;
        }
        advance(1);
      }
      if (closed) {
        while (i < len && /[a-z]/i.test(code[i])) {
          advance(1);
        }
        tokens.push({
          kind: 'regex',
          value: code.slice(startOffset, i),
          start: startOffset,
          end: i,
          line: startLine,
          column: startCol,
          endLine: line,
          endColumn: column,
        });
        continue;
      }
      // Backtrack if not a valid regex literal
      i = startOffset;
      line = startLine;
      column = startCol;
    }

    // Numbers
    if (isDigit(ch) || (ch === '.' && i + 1 < len && isDigit(code[i + 1]))) {
      while (i < len && /[0-9a-fA-FxXoObBn._]/.test(code[i])) {
        advance(1);
      }
      tokens.push({
        kind: 'number',
        value: code.slice(startOffset, i),
        start: startOffset,
        end: i,
        line: startLine,
        column: startCol,
        endLine: line,
        endColumn: column,
      });
      continue;
    }

    // Identifiers / Keywords
    if (isIdentStart(ch)) {
      advance(1);
      while (i < len && isIdentPart(code[i])) {
        advance(1);
      }
      const word = code.slice(startOffset, i);
      tokens.push({
        kind: JS_KEYWORDS.has(word) ? 'keyword' : 'identifier',
        value: word,
        start: startOffset,
        end: i,
        line: startLine,
        column: startCol,
        endLine: line,
        endColumn: column,
      });
      continue;
    }

    // Braces inside template literal interpolations
    if (ch === '{' && templateBraceStack.length > 0) {
      templateBraceStack[templateBraceStack.length - 1]++;
      advance(1);
      tokens.push({
        kind: 'punctuator',
        value: '{',
        start: startOffset,
        end: i,
        line: startLine,
        column: startCol,
        endLine: line,
        endColumn: column,
      });
      continue;
    }

    if (ch === '}' && templateBraceStack.length > 0) {
      const top = templateBraceStack[templateBraceStack.length - 1] - 1;
      templateBraceStack[templateBraceStack.length - 1] = top;
      advance(1);
      tokens.push({
        kind: 'punctuator',
        value: '}',
        start: startOffset,
        end: i,
        line: startLine,
        column: startCol,
        endLine: line,
        endColumn: column,
      });
      if (top === 0) {
        templateBraceStack.pop();
        scanTemplateSegment(i, line, column);
      }
      continue;
    }

    // Multi-character punctuators
    let matchedPunct = '';
    for (const p of MULTI_PUNCTUATORS) {
      if (code.startsWith(p, i)) {
        matchedPunct = p;
        break;
      }
    }
    if (matchedPunct) {
      advance(matchedPunct.length);
      tokens.push({
        kind: 'punctuator',
        value: matchedPunct,
        start: startOffset,
        end: i,
        line: startLine,
        column: startCol,
        endLine: line,
        endColumn: column,
      });
      continue;
    }

    // Single-character punctuator
    advance(1);
    tokens.push({
      kind: 'punctuator',
      value: ch,
      start: startOffset,
      end: i,
      line: startLine,
      column: startCol,
      endLine: line,
      endColumn: column,
    });
  }

  return tokens;
}

interface DeclaredVar {
  name: string;
  keyword: 'const' | 'let' | 'var' | 'function' | 'import';
  keywordToken: Token;
  nameToken: Token;
  exported: boolean;
  hasInitializer: boolean;
  declaredAtIndex: number;
}

const ASSIGNMENT_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '??=', '&&=', '||=']);
const BLOCK_EMPTY_PREDECESSORS = new Set(['else', 'try', 'finally', 'do']);

export function lintScriptCode(
  code: string,
  filePath: string,
  language?: string,
  rulesOverride?: Partial<Record<LintRuleId, LintRuleLevel>>
): LintResult {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  if (!isLintableScriptFile(filePath, language)) {
    return {
      diagnostics: [],
      errorCount: 0,
      warningCount: 0,
      skipped: true,
      languageLabel: (language || 'text').toUpperCase(),
      durationMs: 0,
    };
  }

  const tsMode = isTypeScriptFile(filePath, language);
  const rules: Record<LintRuleId, LintRuleLevel> = {
    ...DEFAULT_LINT_RULES,
    ...(rulesOverride || {}),
  };

  const diagnostics: LintDiagnostic[] = [];
  const pushDiagnostic = (
    ruleId: LintRuleId,
    token: Pick<Token, 'line' | 'column' | 'endLine' | 'endColumn' | 'start' | 'end'>,
    message: string,
    fix?: LintFix
  ) => {
    const level = rules[ruleId];
    if (!level || level === 'off') return;
    diagnostics.push({
      id: `${ruleId}:${token.line}:${token.column}:${diagnostics.length}`,
      ruleId,
      severity: level,
      message,
      line: token.line,
      column: token.column,
      endLine: token.endLine,
      endColumn: token.endColumn,
      startOffset: token.start,
      endOffset: token.end,
      fix,
    });
  };

  const allTokens = tokenizeScript(code);
  const codeTokens = allTokens.filter((t) => t.kind !== 'comment');

  // Pass 1: Comment checks & unterminated literals
  for (const tok of allTokens) {
    if (tok.unterminated) {
      const label =
        tok.kind === 'comment'
          ? 'Unterminated block comment.'
          : tok.kind === 'template'
          ? 'Unterminated template literal.'
          : 'Unterminated string literal.';
      pushDiagnostic('syntax/unbalanced-delimiters', tok, label);
    }

    if (tsMode && tok.kind === 'comment') {
      const match = /(@ts-ignore|@ts-nocheck)\b/.exec(tok.value);
      if (match) {
        const tag = match[1];
        const tagStart = tok.start + match.index;
        pushDiagnostic(
          '@typescript-eslint/ban-ts-comment',
          tok,
          `Do not use "${tag}" because it alters or suppresses TypeScript compiler errors.`,
          tag === '@ts-ignore'
            ? {
                title: 'Replace @ts-ignore with @ts-expect-error',
                startOffset: tagStart,
                endOffset: tagStart + tag.length,
                replacement: '@ts-expect-error',
              }
            : undefined
        );
      }
    }
  }

  // Pass 2: Bracket matching + direct token rules + scope collection
  const delimiterStack: { open: '{' | '(' | '[' | '${'; expected: '}' | ')' | ']'; token: Token }[] =
    [];
  const declaredVars: DeclaredVar[] = [];
  const seenImportSources = new Set<string>();
  const usedIdentTokens = new Map<string, number>(); // name -> usage count outside decl/property
  const reassignedVarNames = new Set<string>();

  for (let idx = 0; idx < codeTokens.length; idx++) {
    const tok = codeTokens[idx];
    const prev = idx > 0 ? codeTokens[idx - 1] : undefined;
    const next = idx + 1 < codeTokens.length ? codeTokens[idx + 1] : undefined;

    // Bracket balancing
    if (tok.kind === 'punctuator') {
      if (tok.value === '{' || tok.value === '${') {
        delimiterStack.push({ open: tok.value, expected: '}', token: tok });
      } else if (tok.value === '(') {
        delimiterStack.push({ open: '(', expected: ')', token: tok });
      } else if (tok.value === '[') {
        delimiterStack.push({ open: '[', expected: ']', token: tok });
      } else if (tok.value === '}' || tok.value === ')' || tok.value === ']') {
        const top = delimiterStack[delimiterStack.length - 1];
        if (!top) {
          pushDiagnostic(
            'syntax/unbalanced-delimiters',
            tok,
            `Unexpected closing '${tok.value}' with no matching opener.`
          );
        } else if (top.expected !== tok.value) {
          pushDiagnostic(
            'syntax/unbalanced-delimiters',
            tok,
            `Mismatched delimiter: expected '${top.expected}' to close '${top.open}' from line ${top.token.line}, but found '${tok.value}'.`
          );
          delimiterStack.pop();
        } else {
          delimiterStack.pop();
        }
      }
    }

    // no-empty (empty blocks directly after `)` or else/try/finally/do, with no comments inside)
    if (
      tok.kind === 'punctuator' &&
      tok.value === '{' &&
      next &&
      next.kind === 'punctuator' &&
      next.value === '}' &&
      prev &&
      ((prev.kind === 'punctuator' && prev.value === ')') ||
        (prev.kind === 'keyword' && BLOCK_EMPTY_PREDECESSORS.has(prev.value)))
    ) {
      const hasInnerComment = allTokens.some(
        (t) => t.kind === 'comment' && t.start > tok.end && t.end < next.start
      );
      if (!hasInnerComment) {
        pushDiagnostic('no-empty', tok, 'Empty block statement.');
      }
    }

    // no-var
    if (tok.kind === 'keyword' && tok.value === 'var') {
      pushDiagnostic('no-var', tok, "Unexpected 'var', use 'let' or 'const' instead.", {
        title: "Replace 'var' with 'let'",
        startOffset: tok.start,
        endOffset: tok.end,
        replacement: 'let',
      });
    }

    // no-debugger
    if (tok.kind === 'keyword' && tok.value === 'debugger') {
      const semi = next && next.value === ';' ? next : undefined;
      pushDiagnostic('no-debugger', tok, "Unexpected 'debugger' statement.", {
        title: "Remove 'debugger' statement",
        startOffset: tok.start,
        endOffset: semi ? semi.end : tok.end,
        replacement: '',
      });
    }

    // no-eval
    if (
      tok.kind === 'identifier' &&
      tok.value === 'eval' &&
      next &&
      next.value === '(' &&
      !(prev && (prev.value === '.' || prev.value === '?.'))
    ) {
      pushDiagnostic('no-eval', tok, 'eval can be harmful.');
    }

    // eqeqeq
    if (tok.kind === 'punctuator' && (tok.value === '==' || tok.value === '!=')) {
      const replacement = tok.value === '==' ? '===' : '!==';
      pushDiagnostic(
        'eqeqeq',
        tok,
        `Expected '${replacement}' and instead saw '${tok.value}'.`,
        {
          title: `Replace '${tok.value}' with '${replacement}'`,
          startOffset: tok.start,
          endOffset: tok.end,
          replacement,
        }
      );
    }

    // no-console
    if (
      tok.kind === 'identifier' &&
      tok.value === 'console' &&
      next &&
      next.value === '.' &&
      idx + 2 < codeTokens.length &&
      codeTokens[idx + 2].kind === 'identifier' &&
      !(prev && (prev.value === '.' || prev.value === '?.'))
    ) {
      const methodTok = codeTokens[idx + 2];
      pushDiagnostic(
        'no-console',
        {
          line: tok.line,
          column: tok.column,
          endLine: methodTok.endLine,
          endColumn: methodTok.endColumn,
          start: tok.start,
          end: methodTok.end,
        },
        `Unexpected console statement (console.${methodTok.value}).`
      );
    }

    // @typescript-eslint/no-explicit-any
    if (
      tsMode &&
      tok.kind === 'identifier' &&
      tok.value === 'any' &&
      prev &&
      ((prev.kind === 'punctuator' &&
        (prev.value === ':' ||
          prev.value === '<' ||
          prev.value === '|' ||
          prev.value === '&' ||
          prev.value === ',' ||
          prev.value === '(')) ||
        (prev.kind === 'identifier' && prev.value === 'as'))
    ) {
      pushDiagnostic(
        '@typescript-eslint/no-explicit-any',
        tok,
        'Unexpected any. Specify a more precise type.'
      );
    }

    // no-duplicate-imports + import identifier declarations
    if (tok.kind === 'keyword' && tok.value === 'import') {
      const isTypeOnlyImport = next?.kind === 'identifier' && next.value === 'type';
      let cursor = idx + 1;
      const importedNames: Token[] = [];
      let sourceTok: Token | undefined;

      while (cursor < codeTokens.length) {
        const cur = codeTokens[cursor];
        if (cur.value === ';' || cur.line > tok.line + 6) break;
        if (cur.value === 'from') {
          const src = codeTokens[cursor + 1];
          if (src && src.kind === 'string') {
            sourceTok = src;
          }
          break;
        }
        if (cur.kind === 'string' && cursor === idx + 1) {
          sourceTok = cur;
          break;
        }
        if (
          !isTypeOnlyImport &&
          cur.kind === 'identifier' &&
          cur.value !== 'type' &&
          cur.value !== 'as' &&
          codeTokens[cursor + 1]?.value !== 'as'
        ) {
          // Ignore namespace/alias source identifiers, track actual bound identifier
          importedNames.push(cur);
        }
        cursor++;
      }

      if (sourceTok) {
        const normalizedMod = sourceTok.value.slice(1, -1);
        if (seenImportSources.has(normalizedMod)) {
          pushDiagnostic(
            'no-duplicate-imports',
            sourceTok,
            `'${normalizedMod}' import is duplicated.`
          );
        } else {
          seenImportSources.add(normalizedMod);
        }
      }

      if (!isTypeOnlyImport) {
        for (const impTok of importedNames) {
          declaredVars.push({
            name: impTok.value,
            keyword: 'import',
            keywordToken: tok,
            nameToken: impTok,
            exported: false,
            hasInitializer: true,
            declaredAtIndex: codeTokens.indexOf(impTok),
          });
        }
      }
    }

    // Variable & function declarations (const / let / var / function)
    const isExported = prev?.kind === 'keyword' && prev.value === 'export';
    if (
      tok.kind === 'keyword' &&
      (tok.value === 'const' || tok.value === 'let' || tok.value === 'var') &&
      next &&
      next.kind === 'identifier'
    ) {
      // Skip `for (let x of ...)` / `for (let x in ...)` for prefer-const vs reassignment clarity
      const inForHeader =
        prev?.value === '(' && idx >= 2 && codeTokens[idx - 2].value === 'for';

      // Look ahead for `=` before `;`, newline, or next statement
      let hasInitializer = false;
      for (let k = idx + 2; k < Math.min(idx + 12, codeTokens.length); k++) {
        const ahead = codeTokens[k];
        if (ahead.line !== next.line) {
          break;
        }
        if (ahead.value === '=') {
          hasInitializer = true;
          break;
        }
        if (
          ahead.value === ';' ||
          ahead.value === 'in' ||
          ahead.value === 'of' ||
          ahead.value === 'const' ||
          ahead.value === 'let' ||
          ahead.value === 'var'
        ) {
          break;
        }
      }

      declaredVars.push({
        name: next.value,
        keyword: tok.value,
        keywordToken: tok,
        nameToken: next,
        exported: isExported,
        hasInitializer: hasInitializer && !inForHeader,
        declaredAtIndex: idx + 1,
      });
    } else if (
      tok.kind === 'keyword' &&
      tok.value === 'function' &&
      next &&
      next.kind === 'identifier'
    ) {
      declaredVars.push({
        name: next.value,
        keyword: 'function',
        keywordToken: tok,
        nameToken: next,
        exported: isExported,
        hasInitializer: true,
        declaredAtIndex: idx + 1,
      });
    }

    // Track identifier usages & reassignments
    if (tok.kind === 'identifier') {
      const isPropertyAccess = prev?.value === '.' || prev?.value === '?.';
      const isObjectPropertyKey =
        next?.value === ':' &&
        (prev?.value === '{' || prev?.value === ',');

      if (!isPropertyAccess && !isObjectPropertyKey) {
        usedIdentTokens.set(tok.value, (usedIdentTokens.get(tok.value) || 0) + 1);
      }

      if (!isPropertyAccess) {
        // Reassignment detection: `x = ...`, `x += ...`, `x++`, `++x`, `for (x of ...)`
        const isAssignTarget =
          next &&
          ASSIGNMENT_OPS.has(next.value) &&
          !(prev && (prev.value === 'const' || prev.value === 'let' || prev.value === 'var'));
        const isUpdateOp =
          next?.value === '++' ||
          next?.value === '--' ||
          prev?.value === '++' ||
          prev?.value === '--';
        const isForTarget =
          (prev?.value === '(' && idx >= 2 && codeTokens[idx - 2].value === 'for') &&
          (next?.value === 'in' || next?.value === 'of');

        if (isAssignTarget || isUpdateOp || isForTarget) {
          reassignedVarNames.add(tok.value);
        }
      }
    }
  }

  // Remaining unclosed delimiters at EOF
  for (const unclosed of delimiterStack) {
    pushDiagnostic(
      'syntax/unbalanced-delimiters',
      unclosed.token,
      `Unclosed '${unclosed.open}' opened at line ${unclosed.token.line}, column ${unclosed.token.column}.`
    );
  }

  // Count how many declarations exist per identifier name so multiple shadowing usages work sensibly
  const declCounts = new Map<string, number>();
  for (const d of declaredVars) {
    declCounts.set(d.name, (declCounts.get(d.name) || 0) + 1);
  }

  // Pass 3: no-unused-vars & prefer-const
  for (const decl of declaredVars) {
    const totalIdentOccurrences = usedIdentTokens.get(decl.name) || 0;
    const totalDeclsForName = declCounts.get(decl.name) || 1;
    const referenceCount = totalIdentOccurrences - totalDeclsForName;

    if (!decl.exported && !decl.name.startsWith('_') && referenceCount <= 0) {
      pushDiagnostic(
        'no-unused-vars',
        decl.nameToken,
        `'${decl.name}' is defined but never used.`
      );
    }

    if (
      decl.keyword === 'let' &&
      decl.hasInitializer &&
      !reassignedVarNames.has(decl.name)
    ) {
      pushDiagnostic(
        'prefer-const',
        decl.nameToken,
        `'${decl.name}' is never reassigned. Use 'const' instead.`,
        {
          title: `Convert 'let ${decl.name}' to 'const'`,
          startOffset: decl.keywordToken.start,
          endOffset: decl.keywordToken.end,
          replacement: 'const',
        }
      );
    }
  }

  diagnostics.sort((a, b) => a.line - b.line || a.column - b.column);

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;
  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    diagnostics,
    errorCount,
    warningCount,
    skipped: false,
    languageLabel: tsMode ? 'TypeScript / ESLint' : 'JavaScript / ESLint',
    durationMs: Math.max(0.1, Number((endMs - startMs).toFixed(1))),
  };
}

export function applyLintFix(code: string, fix: LintFix): string {
  if (fix.startOffset < 0 || fix.endOffset > code.length || fix.startOffset > fix.endOffset) {
    return code;
  }
  return code.slice(0, fix.startOffset) + fix.replacement + code.slice(fix.endOffset);
}

export function applyAllAutoFixes(
  code: string,
  diagnostics: LintDiagnostic[]
): { code: string; appliedCount: number } {
  const fixes = diagnostics
    .map((d) => d.fix)
    .filter((f): f is LintFix => Boolean(f))
    .sort((a, b) => b.startOffset - a.startOffset);

  if (fixes.length === 0) {
    return { code, appliedCount: 0 };
  }

  let updated = code;
  let lastAppliedStart = Number.POSITIVE_INFINITY;
  let appliedCount = 0;

  for (const fix of fixes) {
    if (fix.endOffset > lastAppliedStart) continue;
    updated = applyLintFix(updated, fix);
    lastAppliedStart = fix.startOffset;
    appliedCount++;
  }

  return { code: updated, appliedCount };
}
