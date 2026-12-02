/**
 * Semantic Keyword Chained Routing Engine & Tri-Branch Brainstorm Pack (src/utils/inspireSearchRouter.ts)
 *
 * Scores incoming context (prompt draft, active persona, @file paths, search filter)
 * against semantic keyword chains, resolves acyclic multi-step routings, models the
 * User's Brain Tri-Branch (Adversarial / MAIN 5x Recursion / Defensive Atomic) deep-dive
 * architecture, and supports JSON pack export/import.
 */

export interface QuickCommandItem {
  id: string;
  label: string;
  category: 'Edge & API' | 'Security & Crypto' | 'Data & Search' | 'Workflows' | 'Custom';
  prompt: string;
  personaId?: string;
  keywords: string[];
  chainedRouteIds: string[];
  isCustom?: boolean;
}

export interface InspireLibraryLink {
  id: string;
  title: string;
  domainTag: string;
  summary: string;
  url: string;
  keywords: string[];
  chainedPrompt: string;
  targetPersonaName?: string;
}

export interface TriBrainBranchSpec {
  id: 'adversarial' | 'main-5x' | 'defensive-atomic';
  title: string;
  subtitle: string;
  stages: string[];
  commandId: string;
}

export interface RoutedInspirationResult {
  matchedKeywords: string[];
  chainedCommands: QuickCommandItem[];
  recommendedLibraries: InspireLibraryLink[];
  composedChainPrompt: string;
  suggestedPersonaName?: string;
}

export interface QuickCommandPackManifest {
  schemaVersion: '1.0';
  platform: 'LiquidOS ONE · CodexFlow';
  exportedAt: string;
  commands: QuickCommandItem[];
}

const CUSTOM_COMMANDS_STORAGE_KEY = 'liquidos_quick_commands_v1';

export const TRI_BRAIN_BRANCHES: TriBrainBranchSpec[] = [
  {
    id: 'adversarial',
    title: 'Adversarial Branching',
    subtitle: 'Red-team edge assumptions & failure probes',
    stages: ['Brain Storm', '[Spec]', '[Code Create]', 'Test -> Audits -> Test -> Audits', 'Web Deep Dive'],
    commandId: 'tri-brain-adversarial',
  },
  {
    id: 'main-5x',
    title: 'MAIN · User Intent Aligned',
    subtitle: '5x Recursive synthesis with parallel Test-Audit gates',
    stages: ['Brain Storm', '[SP] / [SP] / [Spec]', '5x RECURSION', '[Code Creation]', '[Test / Test-Audit / Audit]', 'Web Deep Dive'],
    commandId: 'tri-brain-main-5x',
  },
  {
    id: 'defensive-atomic',
    title: 'Defensive Atomic Brainstorm',
    subtitle: 'Scoped atomic invariants & repeated regression audits',
    stages: ['Brain Storm', '[SP]', '[Code Create]', 'Test -> Audits -> Tests -> Audits', 'Web Deep Dive'],
    commandId: 'tri-brain-defensive-atomic',
  },
];

export const DEFAULT_QUICK_COMMANDS: QuickCommandItem[] = [
  {
    id: 'hono-d1-api',
    label: '+ Hono D1 API',
    category: 'Edge & API',
    prompt: 'Add a Hono API endpoint /api/users with D1 database query and KV caching.',
    personaId: 'fullstack',
    keywords: ['hono', 'd1', 'kv', 'api', 'endpoint', 'route', 'cloudflare', 'worker'],
    chainedRouteIds: ['r2-upload', 'edge-deploy'],
  },
  {
    id: 'r2-upload',
    label: '+ R2 Upload',
    category: 'Edge & API',
    prompt:
      'Configure Cloudflare R2 object storage upload endpoint in /home/user/webapp/src/index.ts with signed metadata.',
    personaId: 'fullstack',
    keywords: ['r2', 'bucket', 'upload', 'storage', 'object', 'stream', 'asset'],
    chainedRouteIds: ['edge-deploy'],
  },
  {
    id: 'edge-deploy',
    label: '+ LiquidOS Edge',
    category: 'Edge & API',
    prompt:
      'Deploy application to edge hosting with automatic TLS, epoch/fencing checks, and D1 provisioning.',
    personaId: 'architect',
    keywords: ['deploy', 'edge', 'ssl', 'tls', 'epoch', 'release', 'production'],
    chainedRouteIds: [],
  },
  {
    id: 'tri-brain-main-5x',
    label: '+ 5x Recursion Main',
    category: 'Workflows',
    prompt:
      'Execute MAIN user-intent-aligned Brain Storm -> [SP]/[Spec] -> 5x Recursion -> Code Creation -> parallel Test & Test-Audit -> Web Deep Dive.',
    personaId: 'architect',
    keywords: ['recursion', '5x', 'brainstorm', 'spec', 'audit', 'test', 'main', 'intent', 'deep'],
    chainedRouteIds: ['tri-brain-adversarial', 'tri-brain-defensive-atomic'],
  },
  {
    id: 'tri-brain-adversarial',
    label: '+ Adversarial Probe',
    category: 'Workflows',
    prompt:
      'Run adversarial branching brainstorm -> [Spec] -> scoped [Code Create] -> alternating Test & Audits loop to expose edge-case bypasses.',
    personaId: 'bug_hunter',
    keywords: ['adversarial', 'branch', 'redteam', 'bypass', 'fuzz', 'audit', 'test'],
    chainedRouteIds: ['jcs-ed25519-attest'],
  },
  {
    id: 'tri-brain-defensive-atomic',
    label: '+ Defensive Atomic',
    category: 'Workflows',
    prompt:
      'Run defensive atomic brainstorm -> [SP] -> minimal [Code Create] -> multi-pass Test & Audits verification with strict invariant preservation.',
    personaId: 'architect',
    keywords: ['defensive', 'atomic', 'invariant', 'hardening', 'audit', 'tests'],
    chainedRouteIds: ['rule-s4-ast'],
  },
  {
    id: 'rule-s4-ast',
    label: '+ Rule S4 SQL Guard',
    category: 'Security & Crypto',
    prompt:
      'Enforce Rule S4 read-only SQL AST validation and VDBE authorizer opcode checks before query execution.',
    personaId: 'bug_hunter',
    keywords: ['sql', 'ast', 'vdbe', 'sqlite', 'query', 'read-only', 'injection', 's4'],
    chainedRouteIds: ['jcs-ed25519-attest'],
  },
  {
    id: 'jcs-ed25519-attest',
    label: '+ JCS & Ed25519 Audit',
    category: 'Security & Crypto',
    prompt:
      'Canonicalize payload with RFC 8785 JCS, compute SHA-256 digest frame, verify Ed25519 signature, and append to audit log.',
    personaId: 'architect',
    keywords: ['jcs', 'rfc 8785', 'ed25519', 'sha-256', 'audit', 'signature', 'attest', 'crypto'],
    chainedRouteIds: [],
  },
  {
    id: 'fts5-vector-search',
    label: '+ FTS5 & Vector Recall',
    category: 'Data & Search',
    prompt:
      'Wire FTS5 BM25 lexical ranking with cosine vector similarity search and bounded top-k context assembly.',
    personaId: 'data_analyst',
    keywords: ['search', 'fts5', 'bm25', 'vector', 'semantic', 'index', 'recall', 'embedding'],
    chainedRouteIds: [],
  },
];

export const INSPIRE_LIBRARY_LINKS: InspireLibraryLink[] = [
  {
    id: 'lib-mdn-web-speech',
    title: 'MDN Web Speech API Reference',
    domainTag: 'Voice & Peripherals',
    summary:
      'Browser speech recognition, interim/final result indices, continuous sessions, and permission error handling.',
    url: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API',
    keywords: ['voice', 'speech', 'mic', 'audio', 'dictation', 'interim', 'transcript', 'hotkey'],
    chainedPrompt:
      'Harden Web Speech API dictation with cursor-safe insertion, interim previews, and bounded restart guards.',
    targetPersonaName: 'React UI Designer',
  },
  {
    id: 'lib-hono-docs',
    title: 'Hono Ultrafast Web Framework',
    domainTag: 'Edge Runtime',
    summary: 'Middleware chaining, typed RPC/routes, and Cloudflare Workers / D1 / KV / R2 bindings.',
    url: 'https://hono.dev/',
    keywords: ['hono', 'router', 'middleware', 'api', 'edge', 'd1', 'kv', 'r2'],
    chainedPrompt:
      'Design modular Hono route handlers with input validation, error boundaries, and storage bindings.',
    targetPersonaName: 'Full-Stack App Builder',
  },
  {
    id: 'lib-sqlite-fts5',
    title: 'SQLite FTS5 Full-Text Extension',
    domainTag: 'Embedded Data & Search',
    summary: 'Virtual tables, tokenizers, BM25 auxiliary functions, and phrase/prefix query syntax.',
    url: 'https://www.sqlite.org/fts5.html',
    keywords: ['sqlite', 'fts5', 'bm25', 'sql', 'search', 'index', 'database', 'wal'],
    chainedPrompt:
      'Add SQLite FTS5 virtual table indexing and ranked snippet retrieval with safe parameterized queries.',
    targetPersonaName: 'Python Data Analyst',
  },
  {
    id: 'lib-vitest-docs',
    title: 'Vitest Testing Framework',
    domainTag: 'Verification & Quality',
    summary: 'Fast unit/integration test runners, fake timers, DOM/API mocks, and coverage reporting.',
    url: 'https://vitest.dev/',
    keywords: ['test', 'vitest', 'unit', 'mock', 'assert', 'verify', 'regression', 'audit', 'recursion'],
    chainedPrompt:
      'Write deterministic Vitest unit and integration tests covering happy paths, error states, and cleanup.',
    targetPersonaName: 'Bug Hunter & Refactorer',
  },
  {
    id: 'lib-rfc-8785',
    title: 'RFC 8785 JSON Canonicalization Scheme (JCS)',
    domainTag: 'Crypto & Attestation',
    summary: 'Deterministic JSON serialization for cryptographic signing, digests, and cross-language parity.',
    url: 'https://www.rfc-editor.org/rfc/rfc8785.html',
    keywords: ['jcs', 'rfc 8785', 'canonical', 'json', 'sign', 'ed25519', 'hash', 'digest'],
    chainedPrompt:
      'Verify RFC 8785 canonical JSON ordering, safe integer bounds, and SHA-256 / Ed25519 digest checks.',
    targetPersonaName: 'LiquidOS System Architect',
  },
];

export function loadQuickCommands(storage?: Pick<Storage, 'getItem'> | null): QuickCommandItem[] {
  const resolved = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!resolved) return DEFAULT_QUICK_COMMANDS;
  try {
    const raw = resolved.getItem(CUSTOM_COMMANDS_STORAGE_KEY);
    if (!raw) return DEFAULT_QUICK_COMMANDS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_QUICK_COMMANDS;
    return parsed;
  } catch {
    return DEFAULT_QUICK_COMMANDS;
  }
}

export function saveQuickCommands(
  commands: QuickCommandItem[],
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const resolved = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!resolved) return;
  try {
    resolved.setItem(CUSTOM_COMMANDS_STORAGE_KEY, JSON.stringify(commands));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function exportCommandPackJson(commands: QuickCommandItem[]): string {
  const manifest: QuickCommandPackManifest = {
    schemaVersion: '1.0',
    platform: 'LiquidOS ONE · CodexFlow',
    exportedAt: new Date().toISOString(),
    commands,
  };
  return JSON.stringify(manifest, null, 2);
}

export function importCommandPackJson(
  rawJson: string,
  existingCommands: QuickCommandItem[] = []
): { ok: true; commands: QuickCommandItem[]; addedCount: number } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as
      | Partial<QuickCommandPackManifest>
      | QuickCommandItem[];
    const list = Array.isArray(parsed) ? parsed : parsed?.commands;
    if (!Array.isArray(list)) {
      return { ok: false, error: 'Pack JSON must contain a commands array.' };
    }

    const validItems: QuickCommandItem[] = list.filter(
      (item): item is QuickCommandItem =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.label === 'string' &&
        typeof item.prompt === 'string' &&
        Array.isArray(item.keywords) &&
        Array.isArray(item.chainedRouteIds)
    );

    if (validItems.length === 0) {
      return { ok: false, error: 'No valid quick commands found in JSON pack.' };
    }

    const mergedMap = new Map<string, QuickCommandItem>();
    for (const cmd of existingCommands) {
      mergedMap.set(cmd.id, cmd);
    }
    let addedCount = 0;
    for (const cmd of validItems) {
      if (!mergedMap.has(cmd.id)) addedCount += 1;
      mergedMap.set(cmd.id, cmd);
    }

    return {
      ok: true,
      commands: Array.from(mergedMap.values()),
      addedCount,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid JSON syntax.',
    };
  }
}

function tokenizeContext(contextText: string): string[] {
  return contextText
    .toLowerCase()
    .replace(/[^a-z0-9_./-]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

/**
 * Resolves context-driven semantic keyword matches and expands ordered chained routings.
 */
export function resolveSemanticKeywordRouting(params: {
  contextText: string;
  commands: QuickCommandItem[];
  libraries?: InspireLibraryLink[];
  seedCommandId?: string;
}): RoutedInspirationResult {
  const {
    contextText,
    commands,
    libraries = INSPIRE_LIBRARY_LINKS,
    seedCommandId,
  } = params;

  const tokens = tokenizeContext(contextText);
  const tokenSet = new Set(tokens);
  const matchedKeywords = new Set<string>();

  const scoreByKeywordList = (kwList: string[]) => {
    let score = 0;
    for (const kw of kwList) {
      const lowerKw = kw.toLowerCase();
      if (tokenSet.has(lowerKw) || tokens.some((t) => t.includes(lowerKw) || lowerKw.includes(t))) {
        score += lowerKw.includes(' ') ? 2 : 1;
        matchedKeywords.add(kw);
      }
    }
    return score;
  };

  const scoredCommands = commands
    .map((cmd) => ({
      cmd,
      score: scoreByKeywordList(cmd.keywords) + (cmd.id === seedCommandId ? 10 : 0),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const primaryCommands =
    scoredCommands.length > 0
      ? scoredCommands.slice(0, 2).map((s) => s.cmd)
      : commands.slice(0, 1);

  // Expand chainedRouteIds in breadth-first order without cycles
  const byId = new Map(commands.map((c) => [c.id, c]));
  const orderedChain: QuickCommandItem[] = [];
  const visited = new Set<string>();
  const queue: string[] = primaryCommands.map((c) => c.id);

  while (queue.length > 0 && orderedChain.length < 4) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    const item = byId.get(currentId);
    if (!item) continue;
    orderedChain.push(item);

    for (const nextId of item.chainedRouteIds) {
      if (!visited.has(nextId)) {
        queue.push(nextId);
      }
    }
  }

  const scoredLibraries = libraries
    .map((lib) => ({
      lib,
      score: scoreByKeywordList(lib.keywords),
    }))
    .sort((a, b) => b.score - a.score);

  const recommendedLibraries =
    scoredLibraries.some((s) => s.score > 0)
      ? scoredLibraries.filter((s) => s.score > 0).map((s) => s.lib)
      : libraries.slice(0, 3);

  const composedChainPrompt = orderedChain
    .map((step, idx) => `${idx + 1}. ${step.prompt}`)
    .join('\n');

  const suggestedPersonaName = recommendedLibraries[0]?.targetPersonaName;

  return {
    matchedKeywords: Array.from(matchedKeywords),
    chainedCommands: orderedChain,
    recommendedLibraries,
    composedChainPrompt,
    suggestedPersonaName,
  };
}
