import React, { useRef, useState } from 'react';
import {
  Play,
  Square,
  Terminal,
  ShieldCheck,
  HardDrive,
  FileOutput,
  Check,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import {
  ApprovedSlideVisual,
  parseSandboxArtifacts,
  SandboxArtifact,
  sanitizeSvgForDataUri,
} from '../../utils/presentationStudio';

interface SandboxLogEntry {
  id: string;
  runtime: string;
  status: 'running' | 'completed' | 'error' | 'stopped';
  exitCode?: number;
  durationMs?: number;
  stdout: string[];
  stderr: string[];
}

interface PresentationSandboxHostProps {
  activeSlideTitle: string;
  onAttachArtifactToSlide: (visual: ApprovedSlideVisual) => void;
}

const SCRIPT_PRESETS: {
  id: string;
  label: string;
  language: 'javascript' | 'python';
  code: string;
}[] = [
  {
    id: 'svg-bar',
    label: 'Generate Revenue SVG Chart',
    language: 'javascript',
    code: `// Isolated Sandbox JS: outputs sanitized SVG bar chart (no network or device access)
const bars = [
  { label: 'Q1', value: 42 },
  { label: 'Q2', value: 68 },
  { label: 'Q3', value: 84 },
  { label: 'Q4', value: 112 },
];
const max = Math.max(...bars.map(b => b.value));
const rects = bars.map((b, i) => {
  const h = Math.round((b.value / max) * 120);
  const x = 44 + i * 90;
  const y = 155 - h;
  return \`<rect x="\${x}" y="\${y}" width="48" height="\${h}" rx="6" fill="#22d3ee"/>
    <text x="\${x + 24}" y="176" text-anchor="middle" fill="#94a3b8" font-size="12" font-family="sans-serif">\${b.label}</text>
    <text x="\${x + 24}" y="\${y - 6}" text-anchor="middle" fill="#f8fafc" font-size="12" font-family="monospace">\${b.value}</text>\`;
}).join('');
const svg = \`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 195" width="420" height="195">
  <rect width="420" height="195" rx="12" fill="#0f172a"/>
  <text x="24" y="26" fill="#e2e8f0" font-size="13" font-weight="600" font-family="sans-serif">Quarterly Throughput Index</text>
  \${rects}
</svg>\`;
console.log(svg);`,
  },
  {
    id: 'json-series',
    label: 'Compute Chart Dataset (JS)',
    language: 'javascript',
    code: `// Structured chart payload that attaches natively to the active slide
const baseline = [38, 54, 71, 96];
const labels = ['Phase 1', 'Phase 2', 'Phase 3', 'Phase 4'];
const payload = {
  type: 'chart-data',
  title: 'Rollout Adoption (%)',
  series: labels.map((label, idx) => ({ label, value: baseline[idx] })),
};
console.log('Computed series rows:', payload.series.length);
return payload;`,
  },
  {
    id: 'py-transform',
    label: 'Python Metrics Transform (-I)',
    language: 'python',
    code: `import json, statistics
samples = [1.82, 2.04, 1.91, 1.76, 1.88]
summary = {
    "type": "chart-data",
    "title": "Latency Samples (ms)",
    "series": [{"label": f"Run {i+1}", "value": round(v * 100)} for i, v in enumerate(samples)],
}
print(f"mean_ms={statistics.mean(samples):.3f}")
print(json.dumps(summary))`,
  },
];

export const PresentationSandboxHost: React.FC<PresentationSandboxHostProps> = ({
  activeSlideTitle,
  onAttachArtifactToSlide,
}) => {
  const [language, setLanguage] = useState<'javascript' | 'python'>('javascript');
  const [code, setCode] = useState<string>(SCRIPT_PRESETS[0].code);
  const [isRunning, setIsRunning] = useState(false);
  const [activeOutputTab, setActiveOutputTab] = useState<'terminal' | 'artifacts'>('terminal');
  const [runs, setRuns] = useState<SandboxLogEntry[]>([]);
  const [artifacts, setArtifacts] = useState<SandboxArtifact[]>([]);
  const [attachedId, setAttachedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleStopProcess = () => {
    if (!abortRef.current) return;
    abortRef.current.abort('stopped_by_user');
    abortRef.current = null;
    setIsRunning(false);
    setRuns((prev) =>
      prev.map((r, idx) =>
        idx === 0 && r.status === 'running'
          ? {
              ...r,
              status: 'stopped',
              exitCode: 130,
              stderr: [...r.stderr, 'Process stopped by user before completion.'],
            }
          : r
      )
    );
  };

  const handleRunScript = async () => {
    if (!code.trim() || isRunning) return;
    const runId = `run_${Date.now().toString(36)}`;
    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);
    setActiveOutputTab('terminal');

    setRuns((prev) => [
      {
        id: runId,
        runtime: language === 'python' ? 'python3 -I' : 'node:vm',
        status: 'running',
        stdout: [`Starting isolated ${language} execution (timeout capped)...`],
        stderr: [],
      },
      ...prev.slice(0, 5),
    ]);

    try {
      const response = await fetch('/api/tools/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ code, language }),
      });

      const data = await response.json();
      const logs: string[] = Array.isArray(data?.logs) ? data.logs : [];
      const stdout = logs.filter((l) => !l.startsWith('[STDERR]') && !l.startsWith('[ERROR]'));
      const stderr = logs.filter((l) => l.startsWith('[STDERR]') || l.startsWith('[ERROR]'));
      if (data?.error) stderr.push(String(data.error));

      const resultStr = typeof data?.result === 'string' ? data.result : JSON.stringify(data?.result ?? '');
      if (resultStr && !stdout.includes(resultStr) && data?.success) {
        stdout.push(resultStr);
      }

      const execMs = typeof data?.executionTimeMs === 'number' ? data.executionTimeMs : 0;
      const runtime = String(data?.runtime || language);

      setRuns((prev) =>
        prev.map((r) =>
          r.id === runId
            ? {
                ...r,
                runtime,
                status: data?.success ? 'completed' : 'error',
                exitCode: typeof data?.exitCode === 'number' ? data.exitCode : data?.success ? 0 : 1,
                durationMs: execMs,
                stdout,
                stderr,
              }
            : r
        )
      );

      if (data?.success) {
        const extracted = parseSandboxArtifacts(resultStr, logs, runtime, execMs);
        if (extracted.length > 0) {
          setArtifacts((prev) => [...extracted, ...prev].slice(0, 8));
          setActiveOutputTab('artifacts');
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setRuns((prev) =>
        prev.map((r) =>
          r.id === runId
            ? {
                ...r,
                status: 'error',
                exitCode: 1,
                stderr: [...r.stderr, err?.message || 'Sandbox execution request failed'],
              }
            : r
        )
      );
    } finally {
      abortRef.current = null;
      setIsRunning(false);
    }
  };

  const handleApproveAndAttach = (artifact: SandboxArtifact) => {
    if (artifact.kind === 'text') return;
    onAttachArtifactToSlide({
      id: artifact.id,
      title: artifact.name,
      kind: artifact.kind,
      content: artifact.content,
      source: 'sandbox',
      approvedAt: Date.now(),
    });
    setAttachedId(artifact.id);
    window.setTimeout(() => setAttachedId(null), 1800);
  };

  const latestRun = runs[0];

  return (
    <section
      aria-label="Isolated Code-Execution Host and Terminal"
      className="h-full flex flex-col bg-[#080d1a] border-l border-slate-200/15 overflow-hidden"
    >
      {/* Boundary Header */}
      <div className="shrink-0 px-3 py-2 border-b border-slate-200/15 bg-slate-950/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">
            Sandbox Host
          </span>
          <span className="text-[11px] text-slate-400 truncate">
            {language === 'python' ? 'python3 -I · 4s cap' : 'node:vm · 2s cap'} · No network · No creds
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            title="Sandbox files live under /sandbox/out and never touch your local device unless you explicitly approve attaching an artifact."
            className="inline-flex items-center gap-1 text-[11px] text-emerald-300 whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Isolated</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span
            title="Your local device filesystem is separate and unmounted from sandbox execution."
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 whitespace-nowrap"
          >
            <HardDrive className="w-3 h-3" />
            <span>Device Separate</span>
          </span>
        </div>
      </div>

      {/* Presets + Controls */}
      <div className="shrink-0 px-3 py-2 border-b border-slate-200/10 flex flex-wrap items-center justify-between gap-2 bg-slate-900/50">
        <div className="flex items-center gap-1.5 flex-wrap">
          <select
            aria-label="Sandbox preset script"
            value=""
            onChange={(e) => {
              const preset = SCRIPT_PRESETS.find((p) => p.id === e.target.value);
              if (preset) {
                setLanguage(preset.language);
                setCode(preset.code);
              }
            }}
            className="bg-slate-950 border border-slate-300/20 rounded-md px-2 py-1 text-xs text-slate-200 cursor-pointer"
          >
            <option value="" disabled>
              Load script preset...
            </option>
            {SCRIPT_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-md border border-slate-300/15 bg-slate-950 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setLanguage('javascript')}
              className={`px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
                language === 'javascript' ? 'bg-cyan-500/20 text-cyan-200 font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              JS
            </button>
            <button
              type="button"
              onClick={() => setLanguage('python')}
              className={`px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
                language === 'python' ? 'bg-cyan-500/20 text-cyan-200 font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Python
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {isRunning ? (
            <button
              type="button"
              onClick={handleStopProcess}
              title="Terminate active sandbox execution immediately"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600/90 hover:bg-rose-500 text-xs font-medium text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <Square className="w-3 h-3" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRunScript}
              title="Run script inside isolated sandbox (never modifies deck automatically)"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-500 hover:bg-cyan-400 text-xs font-semibold text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-3 h-3" />
              <span>Run Script</span>
            </button>
          )}
        </div>
      </div>

      {/* Script Editor */}
      <div className="h-36 shrink-0 border-b border-slate-200/15 bg-slate-950">
        <textarea
          aria-label="Sandbox script editor"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          spellCheck={false}
          className="w-full h-full bg-transparent p-2.5 text-xs font-mono text-slate-200 resize-none focus:outline-none leading-relaxed"
        />
      </div>

      {/* Output Tabs */}
      <div className="shrink-0 px-3 py-1.5 border-b border-slate-200/10 flex items-center justify-between bg-slate-900/40 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveOutputTab('terminal')}
            className={`px-2 py-1 rounded text-xs cursor-pointer whitespace-nowrap ${
              activeOutputTab === 'terminal'
                ? 'bg-white/10 text-white font-medium'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Terminal Output
          </button>
          <button
            type="button"
            onClick={() => setActiveOutputTab('artifacts')}
            className={`px-2 py-1 rounded text-xs cursor-pointer whitespace-nowrap tabular-nums ${
              activeOutputTab === 'artifacts'
                ? 'bg-white/10 text-white font-medium'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sandbox Artifacts ({artifacts.length})
          </button>
        </div>

        {runs.length > 0 && activeOutputTab === 'terminal' && (
          <button
            type="button"
            onClick={() => setRuns([])}
            title="Clear terminal history"
            className="text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Terminal / Artifacts Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 text-xs space-y-2.5">
        {activeOutputTab === 'terminal' ? (
          latestRun ? (
            <div className="space-y-2 font-mono">
              <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1.5 border-b border-slate-200/10 tabular-nums">
                <span>
                  {latestRun.runtime} ·{' '}
                  <span
                    className={
                      latestRun.status === 'completed'
                        ? 'text-emerald-300'
                        : latestRun.status === 'running'
                        ? 'text-cyan-300'
                        : 'text-rose-300'
                    }
                  >
                    {latestRun.status}
                  </span>
                </span>
                {latestRun.durationMs !== undefined && (
                  <span>
                    exit {latestRun.exitCode ?? 0} · {latestRun.durationMs} ms
                  </span>
                )}
              </div>

              {latestRun.stdout.map((line, i) => (
                <pre key={`out-${i}`} className="text-[11px] text-slate-200 whitespace-pre-wrap break-words">
                  {line}
                </pre>
              ))}
              {latestRun.stderr.map((line, i) => (
                <div key={`err-${i}`} className="flex items-start gap-1.5 text-[11px] text-rose-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <pre className="whitespace-pre-wrap break-words">{line}</pre>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-slate-400 text-xs leading-relaxed">
              Run a script to compute metrics or generate SVG visuals in the isolated sandbox. Outputs stay isolated until you explicitly attach an artifact to a slide.
            </div>
          )
        ) : artifacts.length === 0 ? (
          <div className="text-slate-400 text-xs leading-relaxed">
            No generated SVG or chart-data artifacts yet. Run a preset or emit an SVG / <code className="text-cyan-300">{`{"type":"chart-data",...}`}</code> payload.
          </div>
        ) : (
          artifacts.map((art) => {
            const safeSvg = art.kind === 'svg' ? sanitizeSvgForDataUri(art.content) : null;
            return (
              <div
                key={art.id}
                className="rounded-lg border border-slate-200/15 bg-slate-900/70 p-2.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {art.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 truncate tabular-nums">
                      {art.virtualPath} · {art.runtime} · {art.executionTimeMs} ms
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleApproveAndAttach(art)}
                    title={`Approve and attach artifact to "${activeSlideTitle}"`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/40 hover:bg-emerald-500/30 text-[11px] font-medium text-emerald-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {attachedId === art.id ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Attached</span>
                      </>
                    ) : (
                      <>
                        <FileOutput className="w-3 h-3" />
                        <span>Attach to Slide</span>
                      </>
                    )}
                  </button>
                </div>

                {safeSvg && (
                  <div className="rounded bg-slate-950 p-2 border border-slate-200/10 flex justify-center">
                    <img
                      src={`data:image/svg+xml;utf8,${encodeURIComponent(safeSvg)}`}
                      alt={art.name}
                      className="max-h-32 w-auto"
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
