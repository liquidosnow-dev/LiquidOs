import type { ProjectFile } from '../types/index.ts';
import {
  CONSOLE_BRIDGE_SCRIPT,
  type PreviewRuntimeKind,
  bundlePreviewHtml,
  detectPreviewRuntime,
  resolveSnippetTargetPath,
} from './toolExecutor.ts';

export type ConsoleLogLevel = 'log' | 'info' | 'warn' | 'error' | 'debug';
export type ConsoleFilterLevel = 'all' | 'log' | 'warn' | 'error';

export interface ArtifactConsoleEntry {
  id: string;
  level: ConsoleLogLevel;
  message: string;
  timestamp: number;
  source?: 'sandbox' | 'repl' | 'host';
}

export interface ArtifactInspectElement {
  tag: string;
  classes: string;
  text: string;
  dimensions: string;
}

export type SnippetRuntimeKind =
  | PreviewRuntimeKind
  | 'javascript'
  | 'css'
  | 'json'
  | 'markdown';

export interface ActiveSnippetArtifact {
  id: string;
  code: string;
  language: ProjectFile['language'];
  rawLanguage?: string;
  filepath: string;
  runtimeKind: SnippetRuntimeKind;
  executedAt: number;
}

export type ParsedSandboxMessage =
  | {
      kind: 'console';
      level: ConsoleLogLevel;
      message: string;
      timestamp: number;
    }
  | {
      kind: 'console_clear';
      timestamp: number;
    }
  | {
      kind: 'inspect_select';
      element: ArtifactInspectElement;
    }
  | {
      kind: 'runtime_ready';
      timestamp: number;
      title: string;
    };

export const MAX_CONSOLE_LOGS = 200;

function escapeHtmlText(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeInlineScript(script: string): string {
  return String(script).replace(/<\/script>/gi, '<\\/script>');
}

export function createSnippetArtifact(
  code: string,
  language?: string,
  filepath?: string
): ActiveSnippetArtifact {
  const normalizedCode = String(code ?? '');
  const resolved = resolveSnippetTargetPath(normalizedCode, language, filepath);
  const rawLang = (language || '').trim().toLowerCase();
  const lowerPath = resolved.path.toLowerCase();

  let runtimeKind: SnippetRuntimeKind = 'html';
  if (lowerPath.endsWith('.svg') || resolved.language === 'svg') {
    runtimeKind = 'svg';
  } else if (
    lowerPath.endsWith('.tsx') ||
    lowerPath.endsWith('.jsx') ||
    rawLang === 'tsx' ||
    rawLang === 'jsx'
  ) {
    runtimeKind = 'react';
  } else if (resolved.language === 'css' || lowerPath.endsWith('.css') || lowerPath.endsWith('.scss')) {
    runtimeKind = 'css';
  } else if (resolved.language === 'json' || lowerPath.endsWith('.json')) {
    runtimeKind = 'json';
  } else if (resolved.language === 'markdown' || lowerPath.endsWith('.md')) {
    runtimeKind = 'markdown';
  } else if (
    resolved.language === 'javascript' ||
    lowerPath.endsWith('.js') ||
    lowerPath.endsWith('.mjs') ||
    resolved.language === 'typescript' ||
    lowerPath.endsWith('.ts')
  ) {
    // React-like TSX snippets were already caught via resolveSnippetTargetPath -> App.tsx
    runtimeKind = lowerPath.endsWith('.tsx') || lowerPath.endsWith('.jsx') ? 'react' : 'javascript';
  }

  return {
    id: `snippet_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    code: normalizedCode,
    language: resolved.language,
    rawLanguage: rawLang || undefined,
    filepath: resolved.path,
    runtimeKind,
    executedAt: Date.now(),
  };
}

export function buildSnippetPreviewHtml(
  snippet: ActiveSnippetArtifact,
  workspaceFiles: ProjectFile[] = []
): string {
  const safePathLabel = escapeHtmlText(snippet.filepath);
  const cssFiles = workspaceFiles.filter(
    (f) => f.path.endsWith('.css') || f.name.endsWith('.css')
  );

  if (snippet.runtimeKind === 'html' || snippet.runtimeKind === 'react' || snippet.runtimeKind === 'svg') {
    const snippetFile: ProjectFile = {
      name: snippet.filepath.split('/').pop() || snippet.filepath,
      path: snippet.filepath,
      language: snippet.language,
      content: snippet.code,
      lastModified: snippet.executedAt,
    };
    const mergedFiles: ProjectFile[] = [
      snippetFile,
      ...cssFiles.filter((f) => f.path !== snippetFile.path),
    ];
    return bundlePreviewHtml(mergedFiles, snippet.filepath);
  }

  if (snippet.runtimeKind === 'css') {
    const safeCss = snippet.code.replace(/<\/style>/gi, '<\\/style>');
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CSS Artifact · ${safePathLabel}</title>
  ${CONSOLE_BRIDGE_SCRIPT}
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { margin: 0; padding: 24px; background: #020617; color: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; }
  </style>
  <style id="artifact-snippet-css">
${safeCss}
  </style>
</head>
<body>
  <main class="max-w-3xl mx-auto space-y-6">
    <header class="flex items-center justify-between border-b border-slate-800 pb-3">
      <div>
        <div class="text-xs font-mono text-cyan-400">CSS Artifact Stage</div>
        <h1 class="text-lg font-semibold text-white mt-0.5">${safePathLabel}</h1>
      </div>
      <span class="text-xs font-mono text-slate-400" id="rule-count">Inspecting styles...</span>
    </header>
    <section class="card panel box rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
      <h2 class="text-base font-semibold">Interactive Specimen Elements</h2>
      <p class="text-sm text-slate-300">Elements below respond directly to rules defined in ${safePathLabel}.</p>
      <div class="flex flex-wrap items-center gap-3">
        <button type="button" class="btn primary px-4 py-2 rounded-lg bg-cyan-600 text-white text-sm font-medium">Primary Action</button>
        <button type="button" class="btn secondary px-4 py-2 rounded-lg border border-slate-700 text-slate-200 text-sm">Secondary</button>
        <input type="text" value="Sample input" class="input px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-slate-100" />
      </div>
    </section>
  </main>
  <script>
    (function() {
      var styleEl = document.getElementById('artifact-snippet-css');
      var sheet = styleEl && styleEl.sheet;
      var count = sheet && sheet.cssRules ? sheet.cssRules.length : 0;
      var badge = document.getElementById('rule-count');
      if (badge) badge.textContent = count + ' CSS rules active';
      console.log('Mounted CSS artifact (${safePathLabel}) with ' + count + ' rules');
    })();
  </script>
</body>
</html>`;
  }

  if (snippet.runtimeKind === 'json') {
    const safeRawJson = escapeHtmlText(snippet.code);
    const jsonForScript = escapeInlineScript(JSON.stringify(snippet.code));
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>JSON Artifact · ${safePathLabel}</title>
  ${CONSOLE_BRIDGE_SCRIPT}
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen p-5 font-mono text-xs">
  <div class="max-w-4xl mx-auto rounded-xl border border-slate-800 bg-slate-900/80 overflow-hidden">
    <div class="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-slate-900">
      <span class="text-cyan-300 font-semibold">${safePathLabel}</span>
      <span id="json-status" class="text-slate-400">Validating...</span>
    </div>
    <pre id="json-output" class="p-4 overflow-auto text-emerald-300 leading-relaxed whitespace-pre-wrap">${safeRawJson}</pre>
  </div>
  <script>
    (function() {
      var raw = ${jsonForScript};
      var statusEl = document.getElementById('json-status');
      var outputEl = document.getElementById('json-output');
      try {
        var parsed = JSON.parse(raw);
        var pretty = JSON.stringify(parsed, null, 2);
        if (outputEl) outputEl.textContent = pretty;
        var summary = Array.isArray(parsed)
          ? parsed.length + ' array items'
          : (parsed && typeof parsed === 'object' ? Object.keys(parsed).length + ' root keys' : typeof parsed);
        if (statusEl) statusEl.textContent = 'Valid JSON · ' + summary;
        console.log('Parsed JSON artifact (${safePathLabel}): ' + summary);
      } catch (err) {
        if (statusEl) {
          statusEl.textContent = 'Invalid JSON';
          statusEl.className = 'text-rose-400';
        }
        console.error('JSON parse error in ${safePathLabel}:', err && err.message ? err.message : String(err));
      }
    })();
  </script>
</body>
</html>`;
  }

  if (snippet.runtimeKind === 'markdown') {
    const safeMarkdown = escapeHtmlText(snippet.code);
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Markdown · ${safePathLabel}</title>
  ${CONSOLE_BRIDGE_SCRIPT}
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-200 min-h-screen p-6 font-sans">
  <article class="max-w-3xl mx-auto rounded-xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
    <div class="text-xs font-mono text-cyan-400 border-b border-slate-800 pb-2">${safePathLabel}</div>
    <pre class="whitespace-pre-wrap text-sm leading-relaxed text-slate-200 font-sans">${safeMarkdown}</pre>
  </article>
  <script>
    console.log('Rendered markdown artifact: ${safePathLabel}');
  </script>
</body>
</html>`;
  }

  // JavaScript / TypeScript standalone execution stage
  const isTs =
    snippet.language === 'typescript' ||
    snippet.filepath.toLowerCase().endsWith('.ts') ||
    snippet.rawLanguage === 'ts' ||
    snippet.rawLanguage === 'typescript';

  const safeScript = escapeInlineScript(snippet.code);
  const hasEsmSyntax = /^\s*(import|export)\s/m.test(snippet.code);

  const executionBlock = isTs
    ? `<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  <script type="text/babel" data-presets="typescript">
${safeScript}
  </script>`
    : hasEsmSyntax
    ? `<script type="module">
${safeScript}
  </script>`
    : `<script>
${safeScript}
  </script>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>JS Sandbox · ${safePathLabel}</title>
  ${CONSOLE_BRIDGE_SCRIPT}
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { margin: 0; padding: 20px; background: #020617; color: #e2e8f0; font-family: system-ui, -apple-system, sans-serif; }
  </style>
</head>
<body>
  <div class="max-w-3xl mx-auto space-y-4">
    <div class="flex items-center justify-between px-3.5 py-2 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-mono">
      <span class="text-cyan-300 font-semibold">${safePathLabel}</span>
      <span class="text-slate-400">${isTs ? 'TypeScript Sandbox' : 'JavaScript Sandbox'}</span>
    </div>
    <div id="app" class="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 min-h-[140px] text-sm text-slate-300">
      <div class="text-xs font-mono text-slate-500">DOM mount target (#app) ready. Inspect Console drawer for stdout/errors.</div>
    </div>
  </div>
  <script>
    console.info('Executing snippet in isolated sandbox:', ${JSON.stringify(snippet.filepath)});
  </script>
  ${executionBlock}
</body>
</html>`;
}

export function buildIsolatedArtifactHtml(
  files: ProjectFile[],
  options: {
    preferredFilePath?: string;
    activeSnippet?: ActiveSnippetArtifact | null;
  } = {}
): {
  html: string;
  runtimeLabel: string;
  entryPath: string;
  isSnippetMode: boolean;
} {
  const { preferredFilePath, activeSnippet } = options;

  if (activeSnippet) {
    return {
      html: buildSnippetPreviewHtml(activeSnippet, files),
      runtimeLabel: activeSnippet.runtimeKind,
      entryPath: activeSnippet.filepath,
      isSnippetMode: true,
    };
  }

  const runtime = detectPreviewRuntime(files, preferredFilePath);
  return {
    html: bundlePreviewHtml(files, preferredFilePath),
    runtimeLabel: runtime.kind,
    entryPath: runtime.entryPath,
    isSnippetMode: false,
  };
}

export function parseSandboxBridgeMessage(data: unknown): ParsedSandboxMessage | null {
  if (!data || typeof data !== 'object') return null;
  const payload = data as Record<string, unknown>;
  const type = payload.type;

  if (type === 'SANDBOX_CONSOLE') {
    const rawLevel = payload.level;
    const level: ConsoleLogLevel =
      rawLevel === 'error' ||
      rawLevel === 'warn' ||
      rawLevel === 'info' ||
      rawLevel === 'debug'
        ? rawLevel
        : 'log';
    const timestamp =
      typeof payload.timestamp === 'number' && Number.isFinite(payload.timestamp)
        ? payload.timestamp
        : Date.now();
    return {
      kind: 'console',
      level,
      message: String(payload.message ?? ''),
      timestamp,
    };
  }

  if (type === 'SANDBOX_CONSOLE_CLEAR') {
    const timestamp =
      typeof payload.timestamp === 'number' && Number.isFinite(payload.timestamp)
        ? payload.timestamp
        : Date.now();
    return {
      kind: 'console_clear',
      timestamp,
    };
  }

  if (type === 'SANDBOX_INSPECT_SELECT' && payload.element && typeof payload.element === 'object') {
    const el = payload.element as Record<string, unknown>;
    return {
      kind: 'inspect_select',
      element: {
        tag: String(el.tag || 'element'),
        classes: String(el.classes || ''),
        text: String(el.text || ''),
        dimensions: String(el.dimensions || ''),
      },
    };
  }

  if (type === 'SANDBOX_RUNTIME_READY') {
    const timestamp =
      typeof payload.timestamp === 'number' && Number.isFinite(payload.timestamp)
        ? payload.timestamp
        : Date.now();
    return {
      kind: 'runtime_ready',
      timestamp,
      title: String(payload.title || ''),
    };
  }

  return null;
}

export function appendConsoleLog(
  logs: ArtifactConsoleEntry[],
  entry: Omit<ArtifactConsoleEntry, 'id'> & { id?: string },
  maxEntries = MAX_CONSOLE_LOGS
): ArtifactConsoleEntry[] {
  const safeMax = Math.max(1, maxEntries);
  const nextEntry: ArtifactConsoleEntry = {
    id: entry.id || `${entry.timestamp}_${Math.random().toString(36).slice(2, 8)}`,
    level: entry.level,
    message: entry.message,
    timestamp: entry.timestamp,
    source: entry.source,
  };
  const next = [...logs, nextEntry];
  if (next.length <= safeMax) return next;
  return next.slice(next.length - safeMax);
}

export function countConsoleLogs(logs: ArtifactConsoleEntry[]): {
  all: number;
  log: number;
  warn: number;
  error: number;
} {
  let log = 0;
  let warn = 0;
  let error = 0;
  for (const item of logs) {
    if (item.level === 'error') error += 1;
    else if (item.level === 'warn') warn += 1;
    else log += 1;
  }
  return { all: logs.length, log, warn, error };
}

export function filterConsoleLogs(
  logs: ArtifactConsoleEntry[],
  filter: ConsoleFilterLevel,
  searchQuery: string
): ArtifactConsoleEntry[] {
  const q = searchQuery.trim().toLowerCase();
  return logs.filter((entry) => {
    if (filter === 'warn' && entry.level !== 'warn') return false;
    if (filter === 'error' && entry.level !== 'error') return false;
    if (
      filter === 'log' &&
      entry.level !== 'log' &&
      entry.level !== 'info' &&
      entry.level !== 'debug'
    ) {
      return false;
    }
    if (q && !entry.message.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function formatConsoleLogsForCopy(logs: ArtifactConsoleEntry[]): string {
  return logs
    .map((entry) => {
      const ts = new Date(entry.timestamp).toISOString();
      const src = entry.source ? `[${entry.source.toUpperCase()}] ` : '';
      return `${ts} [${entry.level.toUpperCase()}] ${src}${entry.message}`;
    })
    .join('\n');
}
