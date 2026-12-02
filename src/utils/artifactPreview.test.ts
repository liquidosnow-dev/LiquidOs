import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  MAX_CONSOLE_LOGS,
  appendConsoleLog,
  buildIsolatedArtifactHtml,
  countConsoleLogs,
  createSnippetArtifact,
  filterConsoleLogs,
  formatConsoleLogsForCopy,
  parseSandboxBridgeMessage,
} from './artifactPreview';

test('createSnippetArtifact classifies HTML, React, SVG, JS, TS, CSS, and JSON snippets', () => {
  const jsSnippet = createSnippetArtifact('console.log("hello canvas");', 'javascript');
  assert.equal(jsSnippet.runtimeKind, 'javascript');
  assert.equal(jsSnippet.filepath, 'app.js');

  const reactSnippet = createSnippetArtifact(
    'export default function Counter() { return <button>Tap</button>; }',
    'tsx'
  );
  assert.equal(reactSnippet.runtimeKind, 'react');
  assert.equal(reactSnippet.filepath, 'App.tsx');

  const cssSnippet = createSnippetArtifact('.btn { color: #22d3ee; }', 'css', 'theme.css');
  assert.equal(cssSnippet.runtimeKind, 'css');
  assert.equal(cssSnippet.filepath, 'theme.css');

  const jsonSnippet = createSnippetArtifact('{"status": "ok"}', 'json', 'payload.json');
  assert.equal(jsonSnippet.runtimeKind, 'json');
  assert.equal(jsonSnippet.filepath, 'payload.json');

  const svgSnippet = createSnippetArtifact('<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" /></svg>');
  assert.equal(svgSnippet.runtimeKind, 'svg');
  assert.equal(svgSnippet.filepath, 'artifact.svg');
});

test('buildIsolatedArtifactHtml wraps standalone JS, CSS, JSON, and markdown snippets safely with console bridge', () => {
  const jsSnippet = createSnippetArtifact('const x = 42; console.log(x);', 'javascript', 'calc.js');
  const jsBundle = buildIsolatedArtifactHtml([], { activeSnippet: jsSnippet });
  assert.equal(jsBundle.isSnippetMode, true);
  assert.equal(jsBundle.runtimeLabel, 'javascript');
  assert.equal(jsBundle.entryPath, 'calc.js');
  assert.equal(jsBundle.html.includes('SANDBOX_CONSOLE'), true);
  assert.equal(jsBundle.html.includes('const x = 42; console.log(x);'), true);

  const cssSnippet = createSnippetArtifact('.btn { border-radius: 12px; }</style><script>alert(1)</script>', 'css');
  const cssBundle = buildIsolatedArtifactHtml([], { activeSnippet: cssSnippet });
  assert.equal(cssBundle.runtimeLabel, 'css');
  assert.equal(cssBundle.html.includes('<\\/style>'), true);
  assert.equal(cssBundle.html.includes('artifact-snippet-css'), true);

  const mdSnippet = createSnippetArtifact('# Title\n<img src=x onerror=alert(1)>', 'markdown', 'notes.md');
  const mdBundle = buildIsolatedArtifactHtml([], { activeSnippet: mdSnippet });
  assert.equal(mdBundle.runtimeLabel, 'markdown');
  assert.equal(mdBundle.html.includes('&lt;img src=x onerror=alert(1)&gt;'), true);
});

test('buildIsolatedArtifactHtml falls back cleanly to workspace files when activeSnippet is null', () => {
  const workspaceFiles = [
    {
      name: 'index.html',
      path: 'index.html',
      language: 'html' as const,
      content: '<main>Workspace App</main>',
      lastModified: 1000,
    },
  ];
  const bundle = buildIsolatedArtifactHtml(workspaceFiles, { activeSnippet: null });
  assert.equal(bundle.isSnippetMode, false);
  assert.equal(bundle.runtimeLabel, 'html');
  assert.equal(bundle.entryPath, 'index.html');
  assert.equal(bundle.html.includes('Workspace App'), true);
});

test('parseSandboxBridgeMessage validates bridge payloads and rejects unknown shapes', () => {
  assert.equal(parseSandboxBridgeMessage(null), null);
  assert.equal(parseSandboxBridgeMessage({ type: 'UNKNOWN' }), null);

  const consoleMsg = parseSandboxBridgeMessage({
    type: 'SANDBOX_CONSOLE',
    level: 'info',
    message: 'Mounted',
    timestamp: 12345,
  });
  assert.deepEqual(consoleMsg, {
    kind: 'console',
    level: 'info',
    message: 'Mounted',
    timestamp: 12345,
  });

  const inspectMsg = parseSandboxBridgeMessage({
    type: 'SANDBOX_INSPECT_SELECT',
    element: {
      tag: 'button#run',
      classes: 'btn primary',
      text: 'Run',
      dimensions: '96px × 32px',
    },
  });
  assert.deepEqual(inspectMsg, {
    kind: 'inspect_select',
    element: {
      tag: 'button#run',
      classes: 'btn primary',
      text: 'Run',
      dimensions: '96px × 32px',
    },
  });

  const readyMsg = parseSandboxBridgeMessage({
    type: 'SANDBOX_RUNTIME_READY',
    title: 'Sandbox App',
    timestamp: 9999,
  });
  assert.deepEqual(readyMsg, {
    kind: 'runtime_ready',
    title: 'Sandbox App',
    timestamp: 9999,
  });
});

test('appendConsoleLog, countConsoleLogs, filterConsoleLogs, and formatConsoleLogsForCopy manage ring buffer accurately', () => {
  let logs = [] as ReturnType<typeof appendConsoleLog>;
  for (let i = 0; i < MAX_CONSOLE_LOGS + 15; i += 1) {
    logs = appendConsoleLog(logs, {
      level: i % 10 === 0 ? 'error' : i % 5 === 0 ? 'warn' : i % 3 === 0 ? 'info' : 'log',
      message: `event-${i}`,
      timestamp: 1000 + i,
      source: 'sandbox',
    });
  }

  assert.equal(logs.length, MAX_CONSOLE_LOGS);
  assert.equal(logs[0].message, 'event-15');

  const counts = countConsoleLogs(logs);
  assert.equal(counts.all, MAX_CONSOLE_LOGS);
  assert.equal(counts.log + counts.warn + counts.error, MAX_CONSOLE_LOGS);

  const errorsOnly = filterConsoleLogs(logs, 'error', 'event-20');
  assert.equal(errorsOnly.every((entry) => entry.level === 'error' && entry.message.includes('event-20')), true);

  const logsBucket = filterConsoleLogs(
    [
      { id: '1', level: 'info', message: 'info msg', timestamp: 1000 },
      { id: '2', level: 'warn', message: 'warn msg', timestamp: 1001 },
    ],
    'log',
    ''
  );
  assert.equal(logsBucket.length, 1);
  assert.equal(logsBucket[0].level, 'info');

  const copied = formatConsoleLogsForCopy([
    { id: '1', level: 'warn', message: 'Slow frame', timestamp: 0, source: 'sandbox' },
  ]);
  assert.equal(copied.includes('[WARN] [SANDBOX] Slow frame'), true);
});
