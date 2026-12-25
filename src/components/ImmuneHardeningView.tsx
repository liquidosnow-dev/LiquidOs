import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardCopy,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_SOURCE_SAMPLES,
  appendImmuneLedgerEntry,
  exportImmuneLedgerMarkdown,
  rollbackToLastCleanEntry,
  runFull5PassHardeningCycle,
  verifyImmuneLedgerChain,
  type FullHardeningCycleReport,
  type HardeningPassId,
  type HardeningPassStatus,
  type ImmuneLedgerEntry,
  type SourceSample,
} from '../utils/immuneHardeningEngine';
import { rankPipCandidatesByPriority } from '../utils/focusShellState';

type ImmuneSubTab = 'orchestrator' | 'redteam' | 'telemetry' | 'ledger';

interface TelemetryAnchorEvent {
  id: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  is5xx: boolean;
  timestamp: string;
}

interface LiveTelemetryState {
  p50LatencyMs: number;
  p95LatencyMs: number;
  recent5xxCount: number;
  errorRate5xxPct: number;
  rollbackRecommended: boolean;
  rollbackThreshold5xx: number;
  totalBuffered: number;
  recent: TelemetryAnchorEvent[];
}

interface SandboxProbe {
  name: string;
  ok: boolean;
  detail: string;
  ms: number;
}

interface ServerLedgerResponse {
  ok: boolean;
  valid: boolean;
  corruptedIndex: number | null;
  headHash: string;
  entries: Array<{
    index: number;
    timestamp: string;
    cycleId: string;
    status: string;
    criticalityScore: number;
    selectedPatchStrategy: string;
    codebaseFingerprint: string;
    summary?: string;
    hash: string;
  }>;
}

const RISKY_SAMPLE_INJECTION: SourceSample[] = [
  ...DEFAULT_SOURCE_SAMPLES,
  {
    path: 'src/utils/untrustedProbe.ts',
    content: [
      'export function runUntrusted(input: string) {',
      '  return eval(input);',
      '}',
    ].join('\n'),
  },
];

function statusColorClass(status: HardeningPassStatus | string): string {
  if (status === 'PASS' || status === 'PROMOTED') return 'text-emerald-300';
  if (status === 'AWAITING_HITL' || status === 'WARN') return 'text-amber-300';
  return 'text-rose-300';
}

function statusBorderClass(status: HardeningPassStatus | string, selected: boolean): string {
  if (selected) return 'border-cyan-400/70 bg-cyan-500/10';
  if (status === 'FAIL' || status === 'ROLLED_BACK') return 'border-rose-500/40 bg-rose-950/15';
  if (status === 'AWAITING_HITL' || status === 'WARN') return 'border-amber-500/40 bg-amber-950/15';
  return 'border-slate-800/80 bg-slate-950/60 hover:border-slate-600/80';
}

function createInitialLedger(cycle: FullHardeningCycleReport): ImmuneLedgerEntry[] {
  return appendImmuneLedgerEntry([], {
    seed: cycle.seed,
    cycleId: cycle.cycleId,
    status: 'PROMOTED',
    criticalityScore: cycle.pass3.criticalityScore,
    selectedPatchStrategy: cycle.pass3.patchCandidates[0].strategy,
    codebaseFingerprint: cycle.codebaseFingerprint,
    summary: 'Initial baseline verified across all 5 hardening passes.',
    passStatuses: {
      1: cycle.pass1.status,
      2: cycle.pass2.status,
      3: cycle.pass3.status,
      4: cycle.pass4?.status ?? 'PASS',
      5: 'PASS',
    },
    negativeTrainingSamples: [],
    timestamp: cycle.completedAt,
  });
}

export const ImmuneHardeningView: React.FC = () => {
  const [subTab, setSubTab] = useState<ImmuneSubTab>('orchestrator');
  const [selectedPass, setSelectedPass] = useState<HardeningPassId>(3);
  const [safetyPriority, setSafetyPriority] = useState<number>(35);

  // Orchestrator settings
  const [seed, setSeed] = useState(2026);
  const [criticalityThreshold, setCriticalityThreshold] = useState(70);
  const [strictMode, setStrictMode] = useState(true);
  const [injectRiskySample, setInjectRiskySample] = useState(false);
  const [simulateRegression, setSimulateRegression] = useState(false);

  const [cycle, setCycle] = useState<FullHardeningCycleReport>(() =>
    runFull5PassHardeningCycle({ seed: 2026, criticalityThreshold: 70, strictMode: true })
  );
  const [localLedger, setLocalLedger] = useState<ImmuneLedgerEntry[]>(() =>
    createInitialLedger(
      runFull5PassHardeningCycle({ seed: 2026, criticalityThreshold: 70, strictMode: true })
    )
  );
  const [selectedLedgerIdx, setSelectedLedgerIdx] = useState(0);
  const [tamperSimulated, setTamperSimulated] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // Live telemetry & server ledger state
  const [telemetry, setTelemetry] = useState<LiveTelemetryState | null>(null);
  const [sandboxProbes, setSandboxProbes] = useState<SandboxProbe[]>([]);
  const [sandboxOk, setSandboxOk] = useState<boolean | null>(null);
  const [isLoadingTelemetry, setIsLoadingTelemetry] = useState(false);
  const [isSweeping, setIsSweeping] = useState(false);
  const [serverLedger, setServerLedger] = useState<ServerLedgerResponse | null>(null);
  const [isSyncingLedger, setIsSyncingLedger] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const displayedLedger = useMemo(() => {
    if (!tamperSimulated || localLedger.length === 0) return localLedger;
    return localLedger.map((entry, idx) =>
      idx === 0 ? { ...entry, summary: `${entry.summary} [modified]` } : entry
    );
  }, [localLedger, tamperSimulated]);

  const chainCheck = useMemo(() => verifyImmuneLedgerChain(displayedLedger), [displayedLedger]);

  const rankedCandidates = useMemo(
    () => rankPipCandidatesByPriority(cycle.pass3.patchCandidates, safetyPriority),
    [cycle.pass3.patchCandidates, safetyPriority]
  );

  // J/K keyboard stepping through the ledger timeline
  useEffect(() => {
    if (subTab !== 'ledger') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key.toLowerCase() === 'j') {
        setSelectedLedgerIdx((i) => Math.min(displayedLedger.length - 1, i + 1));
      } else if (e.key.toLowerCase() === 'k') {
        setSelectedLedgerIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [displayedLedger.length, subTab]);

  const commitCycleToLocalLedger = useCallback((report: FullHardeningCycleReport) => {
    const strategy =
      report.pass3.patchCandidates.find((c) => c.id === report.pass3.selectedPatchId)?.strategy ??
      'MINIMAL_GUARD';
    setLocalLedger((prev) => {
      const next = appendImmuneLedgerEntry(prev, {
        seed: report.seed,
        cycleId: report.cycleId,
        status: report.overallStatus,
        criticalityScore: report.pass3.criticalityScore,
        selectedPatchStrategy: strategy,
        codebaseFingerprint: report.codebaseFingerprint,
        summary:
          report.overallStatus === 'PROMOTED'
            ? `Promoted ${strategy} (${report.pass2.blockedCount}/${report.pass2.probesRun} adversarial probes blocked).`
            : report.overallStatus === 'AWAITING_HITL'
              ? `Paused at Pass 3 HITL gate (criticality ${report.pass3.criticalityScore}/${report.pass3.criticalityThreshold}).`
              : report.rollbackReason ?? 'Atomic rollback triggered.',
        passStatuses: {
          1: report.pass1.status,
          2: report.pass2.status,
          3: report.pass3.status,
          4: report.pass4?.status ?? 'AWAITING_HITL',
          5: report.rollbackTriggered ? 'ROLLED_BACK' : 'PASS',
        },
        negativeTrainingSamples: report.negativeTrainingSamples,
      });
      setSelectedLedgerIdx(next.length - 1);
      return next;
    });
    setTamperSimulated(false);
  }, []);

  const handleRunCycle = useCallback(
    (hitlApproved = false) => {
      const nextSeed = hitlApproved ? seed : seed + 1;
      if (!hitlApproved) setSeed(nextSeed);

      const report = runFull5PassHardeningCycle({
        seed: nextSeed,
        samples: injectRiskySample ? RISKY_SAMPLE_INJECTION : DEFAULT_SOURCE_SAMPLES,
        strictMode,
        criticalityThreshold,
        hitlApproved,
        simulateLatencyRegression: simulateRegression,
      });
      setCycle(report);
      if (report.overallStatus === 'AWAITING_HITL') setSelectedPass(3);
      else if (report.rollbackTriggered) setSelectedPass(4);
      commitCycleToLocalLedger(report);
    },
    [commitCycleToLocalLedger, criticalityThreshold, injectRiskySample, seed, simulateRegression, strictMode]
  );

  const handleRejectHitl = useCallback(() => {
    const rejected: FullHardeningCycleReport = {
      ...cycle,
      overallStatus: 'ROLLED_BACK',
      rollbackTriggered: true,
      rollbackReason: 'Operator rejected high-criticality patch at Pass 3 HITL gate.',
      negativeTrainingSamples: [
        ...cycle.negativeTrainingSamples,
        {
          id: `NEG-HITL-${cycle.cycleId}`,
          timestamp: new Date().toISOString(),
          failedPass: 3,
          reason: 'Rejected by operator review at criticality threshold.',
          fingerprint: cycle.codebaseFingerprint.slice(0, 16),
          avoidPattern: 'HIGH_CRITICALITY_UNAPPROVED',
        },
      ],
    };
    setCycle(rejected);
    commitCycleToLocalLedger(rejected);
  }, [commitCycleToLocalLedger, cycle]);

  const handleRollbackLedger = useCallback(() => {
    const result = rollbackToLastCleanEntry(localLedger);
    if (!result.cleanEntry) return;
    setSelectedLedgerIdx(result.cleanEntry.index);
    setSyncMessage(
      `Restored reference to clean head ${result.cleanEntry.cycleId} (${result.cleanEntry.hash.slice(0, 12)}). Dropped ${result.droppedCount} unpromoted state(s).`
    );
    setTamperSimulated(false);
  }, [localLedger]);

  const fetchTelemetry = useCallback(async () => {
    setIsLoadingTelemetry(true);
    try {
      const res = await fetch('/api/hardening/telemetry');
      if (!res.ok) return;
      const data = await res.json();
      if (data?.anchors) setTelemetry(data.anchors as LiveTelemetryState);
    } finally {
      setIsLoadingTelemetry(false);
    }
  }, []);

  const runSandboxSweep = useCallback(async () => {
    setIsSweeping(true);
    try {
      const res = await fetch('/api/hardening/sandbox-sweep', { method: 'POST' });
      const data = await res.json();
      setSandboxOk(Boolean(data?.ok));
      setSandboxProbes(Array.isArray(data?.probes) ? (data.probes as SandboxProbe[]) : []);
      await fetchTelemetry();
    } catch {
      setSandboxOk(false);
    } finally {
      setIsSweeping(false);
    }
  }, [fetchTelemetry]);

  const fetchServerLedger = useCallback(async () => {
    setIsSyncingLedger(true);
    try {
      const res = await fetch('/api/hardening/ledger');
      if (!res.ok) return;
      const data = (await res.json()) as ServerLedgerResponse;
      setServerLedger(data);
    } finally {
      setIsSyncingLedger(false);
    }
  }, []);

  const persistCycleToServer = useCallback(async () => {
    setIsSyncingLedger(true);
    setSyncMessage(null);
    try {
      const strategy =
        rankedCandidates.find((c) => c.isRecommended)?.strategy ??
        cycle.pass3.patchCandidates[0].strategy;
      const res = await fetch('/api/hardening/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cycleId: cycle.cycleId,
          status: cycle.overallStatus,
          criticalityScore: cycle.pass3.criticalityScore,
          selectedPatchStrategy: strategy,
          codebaseFingerprint: cycle.codebaseFingerprint,
          summary:
            cycle.rollbackReason ??
            `Verified ${cycle.pass2.blockedCount}/${cycle.pass2.probesRun} adversarial probes (${cycle.overallStatus}).`,
          passStatuses: {
            '1': cycle.pass1.status,
            '2': cycle.pass2.status,
            '3': cycle.pass3.status,
            '4': cycle.pass4?.status ?? 'AWAITING_HITL',
            '5': cycle.rollbackTriggered ? 'ROLLED_BACK' : 'PASS',
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setSyncMessage(`Persisted ${data.entry.cycleId} to logs/hardening-ledger.jsonl & HARDENING_LEDGER.md.`);
        await fetchServerLedger();
      } else {
        setSyncMessage(data?.error || 'Could not append cycle to server ledger.');
      }
    } finally {
      setIsSyncingLedger(false);
    }
  }, [cycle, fetchServerLedger, rankedCandidates]);

  const handleCopyMarkdown = useCallback(async () => {
    const md = exportImmuneLedgerMarkdown(localLedger);
    try {
      await navigator.clipboard.writeText(md);
      setCopyFeedback('Copied');
      window.setTimeout(() => setCopyFeedback(null), 1800);
    } catch {
      setCopyFeedback('Unavailable');
      window.setTimeout(() => setCopyFeedback(null), 1800);
    }
  }, [localLedger]);

  const passNodes: Array<{
    id: HardeningPassId;
    short: string;
    title: string;
    status: HardeningPassStatus | string;
    metric: string;
    timing: string;
  }> = [
    {
      id: 1,
      short: 'P1',
      title: 'Semantic Mutation',
      status: cycle.pass1.status,
      metric: `${cycle.pass1.findings.length} finding(s)`,
      timing: `${cycle.pass1.durationMs}ms`,
    },
    {
      id: 2,
      short: 'P2',
      title: 'Edge-Case Inject',
      status: cycle.pass2.status,
      metric: `${cycle.pass2.blockedCount}/${cycle.pass2.probesRun} blocked`,
      timing: `${cycle.pass2.durationMs}ms`,
    },
    {
      id: 3,
      short: 'P3',
      title: 'State & PIP Gate',
      status: cycle.pass3.status,
      metric: `Crit ${cycle.pass3.criticalityScore}/100`,
      timing: `${cycle.pass3.durationMs}ms`,
    },
    {
      id: 4,
      short: 'P4',
      title: 'Shadow & Audit',
      status: cycle.pass4?.status ?? 'AWAITING_HITL',
      metric: cycle.pass4
        ? `${cycle.pass4.avgLatencyDeltaMs >= 0 ? '+' : ''}${cycle.pass4.avgLatencyDeltaMs}ms`
        : 'Paused',
      timing: cycle.pass4 ? `${cycle.pass4.durationMs}ms` : '—',
    },
    {
      id: 5,
      short: 'P5',
      title: 'Ledger & Revert',
      status: cycle.rollbackTriggered
        ? 'ROLLED_BACK'
        : cycle.overallStatus === 'AWAITING_HITL'
          ? 'AWAITING_HITL'
          : 'PASS',
      metric: `${localLedger.length} entries`,
      timing: 'SHA-256',
    },
  ];

  const selectedEntry =
    displayedLedger[Math.min(displayedLedger.length - 1, Math.max(0, selectedLedgerIdx))] ?? null;
  const lastCleanEntry = useMemo(
    () => [...displayedLedger].reverse().find((e) => e.status === 'PROMOTED') ?? null,
    [displayedLedger]
  );

  return (
    <div className="h-full overflow-y-auto bg-[#070b14] text-slate-100 p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-white">
            Recursive Immune System
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            5-pass adversarial hardening pipeline with interactive flow inspection, PIP priority tuning, live telemetry, and scrubbable hash-chained ledger.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
            {cycle.cycleId} ·{' '}
            <span className={`font-medium ${statusColorClass(cycle.overallStatus)}`}>
              {cycle.overallStatus}
            </span>
          </span>
          <button
            type="button"
            onClick={() => handleRunCycle(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-medium text-cyan-100 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            Run 5-Pass Cycle
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-800/80">
        {(
          [
            { id: 'orchestrator', label: 'Pipeline Flow', icon: ShieldCheck },
            { id: 'redteam', label: 'PIP & Red-Team', icon: ShieldAlert },
            { id: 'telemetry', label: 'Telemetry & Sandbox', icon: Activity },
            { id: 'ledger', label: 'Audit Timeline', icon: Terminal },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setSubTab(id);
              if (id === 'telemetry' && !telemetry) void fetchTelemetry();
              if (id === 'ledger' && !serverLedger) void fetchServerLedger();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === id
                ? 'border-cyan-400 text-cyan-100'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Sub-tab 1: Interactive 5-Pass Pipeline Flow Graph */}
      {subTab === 'orchestrator' && (
        <div className="space-y-4">
          {/* Simulation controls */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 border border-slate-800/80 rounded-lg p-3.5 bg-slate-950/60">
            <label className="flex flex-col gap-1 text-xs text-slate-300">
              <span className="flex justify-between">
                <span>HITL Criticality Gate</span>
                <span className="tabular-nums text-cyan-300">{criticalityThreshold}</span>
              </span>
              <input
                type="range"
                min={20}
                max={95}
                step={5}
                value={criticalityThreshold}
                onChange={(e) => setCriticalityThreshold(Number(e.target.value))}
                className="accent-cyan-400 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={strictMode}
                onChange={(e) => setStrictMode(e.target.checked)}
                className="accent-cyan-400"
              />
              Strict ingress guards (P2)
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={injectRiskySample}
                onChange={(e) => setInjectRiskySample(e.target.checked)}
                className="accent-amber-400"
              />
              Inject unsafe eval() probe
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateRegression}
                onChange={(e) => setSimulateRegression(e.target.checked)}
                className="accent-rose-400"
              />
              Simulate latency spike (P4)
            </label>
          </div>

          {/* Connected Horizontal 5-Pass Flow Graph */}
          <div
            className="flex flex-col lg:flex-row items-stretch gap-2"
            role="tablist"
            aria-label="5-pass hardening pipeline nodes"
          >
            {passNodes.map((node, idx) => (
              <React.Fragment key={node.id}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedPass === node.id}
                  data-testid={`pipeline-node-${node.id}`}
                  onClick={() => setSelectedPass(node.id)}
                  className={`flex-1 min-w-0 border rounded-lg p-3.5 text-left transition-colors cursor-pointer ${statusBorderClass(node.status, selectedPass === node.id)}`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-slate-400">{node.short}</span>
                    <span className={statusColorClass(node.status)}>{node.status}</span>
                  </div>
                  <div className="text-sm font-medium text-slate-100 mt-1.5 truncate">
                    {node.title}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2 text-[11px] text-slate-400 tabular-nums">
                    <span className="truncate">{node.metric}</span>
                    <span className="text-slate-500 shrink-0">{node.timing}</span>
                  </div>
                </button>
                {idx < passNodes.length - 1 && (
                  <div className="hidden lg:flex items-center justify-center text-slate-600 shrink-0">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>

          {/* HITL Pause Gate Banner */}
          {cycle.overallStatus === 'AWAITING_HITL' && (
            <div className="border border-amber-500/40 bg-amber-500/10 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-amber-200">
                  Human-in-the-Loop Gate Active (Pass 3)
                </p>
                <p className="text-xs text-amber-100/80 mt-0.5">
                  Criticality score {cycle.pass3.criticalityScore}/100 reached threshold ({cycle.pass3.criticalityThreshold}). Review the selected PIP strategy before running the Pass 4 shadow sandbox.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRunCycle(true)}
                  className="px-3 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-medium text-emerald-100 cursor-pointer whitespace-nowrap"
                >
                  Approve &amp; Run Pass 4
                </button>
                <button
                  type="button"
                  onClick={handleRejectHitl}
                  className="px-3 py-1.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-medium text-rose-100 cursor-pointer whitespace-nowrap"
                >
                  Reject &amp; Log Sample
                </button>
              </div>
            </div>
          )}

          {/* Contextual Inline Inspector for Selected Pass Node */}
          <div className="border border-slate-800/80 rounded-lg p-4 bg-slate-950/60 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800/70 pb-2">
              <h3 className="text-sm font-medium text-white">
                Pass {selectedPass} Inspector · {passNodes[selectedPass - 1].title}
              </h3>
              <span className={`text-xs font-medium ${statusColorClass(passNodes[selectedPass - 1].status)}`}>
                {passNodes[selectedPass - 1].status}
              </span>
            </div>

            {selectedPass === 1 && (
              <div className="space-y-2 text-xs">
                <p className="text-slate-400">
                  Golden fingerprint <span className="font-mono text-slate-200">{cycle.pass1.goldenFingerprint.slice(0, 20)}</span> · {cycle.pass1.filesScanned} modules checked · AST topology invariance{' '}
                  <span className="text-emerald-300">
                    {cycle.pass1.mutationChecks.every((m) => m.invariancePreserved) ? 'preserved' : 'drift detected'}
                  </span>
                </p>
                {cycle.pass1.findings.length > 0 ? (
                  <ul className="divide-y divide-slate-800/60">
                    {cycle.pass1.findings.map((f) => (
                      <li key={f.id} className="py-2 flex flex-wrap justify-between gap-2">
                        <span className="font-mono text-rose-300">{f.path}:{f.line} · {f.rule}</span>
                        <span className="text-slate-300">{f.remediation}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-emerald-300">No static vulnerabilities or structural drift detected.</p>
                )}
              </div>
            )}

            {selectedPass === 2 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                {cycle.pass2.probes.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 border-b border-slate-800/50 py-1.5">
                    <span className="text-slate-200 truncate">{p.id} · {p.label}</span>
                    <span className={p.blocked ? 'text-emerald-300 shrink-0' : 'text-rose-300 shrink-0'}>
                      {p.blocked ? 'Blocked' : 'Exposed'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {selectedPass === 3 && (
              <div className="space-y-2 text-xs">
                <p className="text-slate-400">
                  Tested {cycle.pass3.permutationsTested} seeded async execution orders · {cycle.pass3.anomaliesFound} anomalies · Criticality{' '}
                  <span className="tabular-nums text-slate-100">{cycle.pass3.criticalityScore}/100</span>.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  {rankedCandidates.map((cand) => (
                    <div
                      key={cand.id}
                      className={`border rounded-md p-3 ${
                        cand.isRecommended ? 'border-cyan-400/50 bg-cyan-500/8' : 'border-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-100">{cand.title}</span>
                        {cand.isRecommended && <span className="text-cyan-300">Top pick</span>}
                      </div>
                      <p className="text-slate-400 mt-1">
                        Weighted score <span className="tabular-nums text-slate-100">{cand.weightedScore}</span> · {cand.estimatedDiffLines} diff lines
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedPass === 4 && (
              <div className="text-xs space-y-2">
                {cycle.pass4 ? (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <span className="text-slate-500 block">Highest-risk path</span>
                        <span className="font-mono text-slate-100">{cycle.pass4.metaAudit.highestRiskPath}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Recommended action</span>
                        <span className="text-slate-200">{cycle.pass4.metaAudit.recommendedAction}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Blind spot</span>
                        <span className="text-slate-300">{cycle.pass4.metaAudit.biasBlindSpot}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Exploit scenario</span>
                        <span className="text-slate-300">{cycle.pass4.metaAudit.exploitScenario}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-amber-300">
                    Shadow sandbox execution is paused pending operator approval at Pass 3.
                  </p>
                )}
              </div>
            )}

            {selectedPass === 5 && (
              <div className="text-xs space-y-1.5">
                <p className="text-slate-300">
                  Chain integrity:{' '}
                  <span className={chainCheck.valid ? 'text-emerald-300 font-medium' : 'text-rose-300 font-medium'}>
                    {chainCheck.valid ? `VERIFIED (${displayedLedger.length} entries)` : `Broken at #${chainCheck.corruptedIndex}`}
                  </span>
                </p>
                <p className="text-slate-400">
                  Negative training samples captured this cycle:{' '}
                  <span className="tabular-nums text-slate-100">{cycle.negativeTrainingSamples.length}</span>
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-tab 2: Interactive PIP Trade-off Matrix & Red-Team */}
      {subTab === 'redteam' && (
        <div className="space-y-4">
          {/* Speed vs Safety Interactive Slider */}
          <div className="border border-slate-800/80 rounded-lg p-4 bg-slate-950/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-medium text-white">PIP Patch Priority Tuning</h3>
                <p className="text-xs text-slate-400">
                  Slide between minimal diff speed and maximum isolation to re-rank the three candidate patches in real time.
                </p>
              </div>
              <span className="text-xs tabular-nums text-cyan-200 font-mono">
                {safetyPriority <= 33 ? 'Speed-first' : safetyPriority >= 67 ? 'Safety-first' : 'Balanced'} ({safetyPriority}%)
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span>Speed / minimal diff</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={safetyPriority}
                onChange={(e) => setSafetyPriority(Number(e.target.value))}
                data-testid="pip-priority-slider"
                className="flex-1 accent-cyan-400 cursor-pointer"
              />
              <span>Maximum isolation</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              {rankedCandidates.map((cand) => (
                <div
                  key={cand.id}
                  className={`border rounded-lg p-3.5 bg-slate-950/80 space-y-2.5 transition-colors ${
                    cand.isRecommended ? 'border-cyan-400/60' : 'border-slate-800/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">{cand.title}</span>
                    {cand.isRecommended && (
                      <span className="text-[11px] font-medium text-cyan-300">Recommended</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{cand.summary}</p>
                  {/* Visual trade-off bars */}
                  <div className="space-y-1.5 text-[11px] tabular-nums pt-1">
                    <div>
                      <div className="flex justify-between text-slate-400">
                        <span>Compute cost</span>
                        <span>{cand.computeCostScore}</span>
                      </div>
                      <div className="h-1 rounded bg-slate-800 overflow-hidden mt-0.5">
                        <div className="h-full bg-amber-400/80" style={{ width: `${cand.computeCostScore}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-400">
                        <span>Ripple effect</span>
                        <span>{cand.rippleEffectScore}</span>
                      </div>
                      <div className="h-1 rounded bg-slate-800 overflow-hidden mt-0.5">
                        <div className="h-full bg-rose-400/80" style={{ width: `${cand.rippleEffectScore}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-400">
                        <span>System cohesion</span>
                        <span>{cand.cohesionScore}</span>
                      </div>
                      <div className="h-1 rounded bg-slate-800 overflow-hidden mt-0.5">
                        <div className="h-full bg-emerald-400/85" style={{ width: `${cand.cohesionScore}%` }} />
                      </div>
                    </div>
                  </div>
                  <div className="pt-1 border-t border-slate-800/70 flex justify-between text-xs tabular-nums">
                    <span className="text-slate-500">Weighted fit</span>
                    <span className="text-cyan-200 font-semibold">{cand.weightedScore}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pass 2 Adversarial Probe Matrix */}
          <div className="border border-slate-800/80 rounded-lg overflow-hidden bg-slate-950/60">
            <div className="px-3.5 py-2.5 border-b border-slate-800/80 flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-200">
                Pass 2 Adversarial Edge-Case Surface
              </h3>
              <span className="text-xs tabular-nums text-slate-400">
                {cycle.pass2.blockedCount}/{cycle.pass2.probesRun} blocked
              </span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800/70 text-slate-400">
                <tr>
                  <th className="py-2 px-3 font-medium">ID</th>
                  <th className="py-2 px-3 font-medium">Probe</th>
                  <th className="py-2 px-3 font-medium">Error surface</th>
                  <th className="py-2 px-3 font-medium text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {cycle.pass2.probes.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 px-3 font-mono text-slate-400">{p.id}</td>
                    <td className="py-2 px-3 text-slate-200">{p.label}</td>
                    <td className="py-2 px-3 text-slate-400">{p.errorSurface}</td>
                    <td className="py-2 px-3 text-right">
                      {p.blocked ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Blocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-300">
                          <XCircle className="w-3.5 h-3.5" /> Exposed
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-tab 3: Live Telemetry & Shadow Sandbox */}
      {subTab === 'telemetry' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-400">
              High-resolution endpoint anchors buffered server-side with automatic 5xx rollback threshold monitoring.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchTelemetry()}
                disabled={isLoadingTelemetry}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 hover:border-slate-500 text-xs text-slate-200 cursor-pointer disabled:opacity-60"
              >
                {isLoadingTelemetry ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Refresh
              </button>
              <button
                type="button"
                onClick={() => void runSandboxSweep()}
                disabled={isSweeping}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-medium text-cyan-100 cursor-pointer disabled:opacity-60"
              >
                {isSweeping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                Run Air-Gapped Sweep
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="border border-slate-800/80 rounded-lg p-3 bg-slate-950/60">
              <span className="text-[11px] text-slate-500 block">p50 Latency</span>
              <span className="text-base font-semibold tabular-nums text-white">
                {telemetry ? `${telemetry.p50LatencyMs} ms` : '—'}
              </span>
            </div>
            <div className="border border-slate-800/80 rounded-lg p-3 bg-slate-950/60">
              <span className="text-[11px] text-slate-500 block">p95 Latency</span>
              <span className="text-base font-semibold tabular-nums text-white">
                {telemetry ? `${telemetry.p95LatencyMs} ms` : '—'}
              </span>
            </div>
            <div className="border border-slate-800/80 rounded-lg p-3 bg-slate-950/60">
              <span className="text-[11px] text-slate-500 block">Recent 5xx (last 20)</span>
              <span className={`text-base font-semibold tabular-nums ${telemetry?.rollbackRecommended ? 'text-rose-300' : 'text-emerald-300'}`}>
                {telemetry ? `${telemetry.recent5xxCount}/${telemetry.rollbackThreshold5xx}` : '—'}
              </span>
            </div>
            <div className="border border-slate-800/80 rounded-lg p-3 bg-slate-950/60">
              <span className="text-[11px] text-slate-500 block">Rollback Hook</span>
              <span className={`text-base font-semibold ${telemetry?.rollbackRecommended ? 'text-rose-300' : 'text-emerald-300'}`}>
                {telemetry ? (telemetry.rollbackRecommended ? 'Triggered' : 'Armed') : '—'}
              </span>
            </div>
          </div>

          {sandboxProbes.length > 0 && (
            <div className="border border-slate-800/80 rounded-lg p-3.5 bg-slate-950/60 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-200">Air-Gapped Sandbox Sweep</h3>
                <span className={`text-xs font-medium ${sandboxOk ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {sandboxOk ? 'All checks passed' : 'Attention required'}
                </span>
              </div>
              <div className="divide-y divide-slate-800/60 text-xs">
                {sandboxProbes.map((probe) => (
                  <div key={probe.name} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-slate-100 font-medium">{probe.name}</span>
                      <span className="text-slate-400 ml-2">{probe.detail}</span>
                    </div>
                    <span className={`tabular-nums ${probe.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {probe.ok ? 'PASS' : 'FAIL'} · {probe.ms}ms
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {telemetry && telemetry.recent.length > 0 && (
            <div className="border border-slate-800/80 rounded-lg overflow-hidden bg-slate-950/60">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800/80 text-slate-400">
                  <tr>
                    <th className="py-2 px-3 font-medium">ID</th>
                    <th className="py-2 px-3 font-medium">Method</th>
                    <th className="py-2 px-3 font-medium">Path</th>
                    <th className="py-2 px-3 font-medium text-right">Status</th>
                    <th className="py-2 px-3 font-medium text-right">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50 font-mono text-[11px]">
                  {telemetry.recent.slice(0, 12).map((a) => (
                    <tr key={a.id}>
                      <td className="py-1.5 px-3 text-slate-500">{a.id}</td>
                      <td className="py-1.5 px-3 text-slate-300">{a.method}</td>
                      <td className="py-1.5 px-3 text-slate-200 truncate max-w-[240px]">{a.path}</td>
                      <td className={`py-1.5 px-3 text-right tabular-nums ${a.is5xx ? 'text-rose-300' : a.status >= 400 ? 'text-amber-300' : 'text-emerald-300'}`}>
                        {a.status}
                      </td>
                      <td className="py-1.5 px-3 text-right tabular-nums text-slate-400">{a.durationMs}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 4: Scrubbable Hash-Chained Audit Timeline */}
      {subTab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={`text-xs font-medium ${chainCheck.valid ? 'text-emerald-300' : 'text-rose-300'}`}>
              Chain integrity: {chainCheck.valid ? `Verified (${displayedLedger.length} entries)` : `Broken at #${chainCheck.corruptedIndex}`} · Press J/K to step
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void persistCycleToServer()}
                disabled={isSyncingLedger}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-medium text-cyan-100 cursor-pointer disabled:opacity-60"
              >
                {isSyncingLedger ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                Save to Disk Ledger
              </button>
              <button
                type="button"
                onClick={() => setTamperSimulated((v) => !v)}
                className="px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-amber-400/40 text-xs text-slate-200 cursor-pointer"
              >
                {tamperSimulated ? 'Restore Integrity' : 'Simulate Tamper'}
              </button>
              <button
                type="button"
                onClick={handleRollbackLedger}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-rose-400/40 text-xs text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Rollback Reference
              </button>
              <button
                type="button"
                onClick={() => void handleCopyMarkdown()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-700 hover:border-cyan-400/40 text-xs text-slate-200 cursor-pointer"
              >
                <ClipboardCopy className="w-3 h-3" /> {copyFeedback ?? 'Copy Markdown'}
              </button>
            </div>
          </div>

          {syncMessage && (
            <p className="text-xs text-cyan-200 border border-cyan-500/30 bg-cyan-500/10 rounded-md px-3 py-2">
              {syncMessage}
            </p>
          )}

          {/* Split scrubbable timeline + diff inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 border border-slate-800/80 rounded-lg p-3 bg-slate-950/60 space-y-1.5">
              {displayedLedger.map((entry, idx) => {
                const isSelected = idx === selectedLedgerIdx;
                const isCorrupted = !chainCheck.valid && chainCheck.corruptedIndex !== null && idx >= chainCheck.corruptedIndex;
                return (
                  <button
                    key={entry.hash + entry.index}
                    type="button"
                    onClick={() => setSelectedLedgerIdx(idx)}
                    className={`w-full text-left flex items-start gap-3 px-3 py-2.5 rounded-md border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-cyan-400/50 bg-cyan-500/10'
                        : isCorrupted
                          ? 'border-rose-500/40 bg-rose-950/20'
                          : 'border-transparent hover:border-slate-700 hover:bg-slate-900/50'
                    }`}
                  >
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5 shrink-0">
                      #{entry.index}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-slate-100">{entry.cycleId}</span>
                        <span className={`font-medium ${statusColorClass(entry.status)}`}>
                          {entry.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">{entry.summary}</p>
                    </div>
                    <span className={`font-mono text-[11px] shrink-0 ${isCorrupted ? 'text-rose-300' : 'text-cyan-300'}`}>
                      {entry.hash.slice(0, 8)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Entry Detail & Comparison vs Last Clean Head */}
            <div className="lg:col-span-5 border border-slate-800/80 rounded-lg p-4 bg-slate-950/60 space-y-3 text-xs">
              <h3 className="font-semibold text-slate-100 border-b border-slate-800/70 pb-2">
                Entry Snapshot &amp; Clean Head Comparison
              </h3>
              {selectedEntry ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-500 block">Selected Cycle</span>
                      <span className="font-mono text-slate-100">{selectedEntry.cycleId}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Last Clean Head</span>
                      <span className="font-mono text-emerald-300">
                        {lastCleanEntry?.cycleId ?? 'None'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Patch Strategy</span>
                      <span className="text-slate-200">{selectedEntry.selectedPatchStrategy}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Criticality</span>
                      <span className="tabular-nums text-slate-200">{selectedEntry.criticalityScore}/100</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Summary</span>
                    <span className="text-slate-300">{selectedEntry.summary}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Previous Hash Link</span>
                    <span className="font-mono text-[11px] text-slate-400 break-all">
                      {selectedEntry.previousHash.slice(0, 28)}…
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Entry Hash</span>
                    <span className="font-mono text-[11px] text-cyan-300 break-all">
                      {selectedEntry.hash.slice(0, 28)}…
                    </span>
                  </div>
                  {selectedEntry.negativeTrainingSamples.length > 0 && (
                    <div className="pt-2 border-t border-slate-800/70">
                      <span className="text-amber-300 font-medium block mb-1">
                        Negative training samples ({selectedEntry.negativeTrainingSamples.length})
                      </span>
                      {selectedEntry.negativeTrainingSamples.map((ns) => (
                        <div key={ns.id} className="text-[11px] text-slate-400">
                          P{ns.failedPass} · {ns.avoidPattern}: {ns.reason}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-slate-500">Select an entry from the timeline.</p>
              )}
            </div>
          </div>

          <div className="border border-slate-800/80 rounded-lg p-3.5 bg-slate-950/60 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">
                Append-Only Disk Ledger (logs/hardening-ledger.jsonl)
              </span>
              <span className={serverLedger?.valid ? 'text-emerald-300' : 'text-slate-400'}>
                {serverLedger
                  ? `${serverLedger.valid ? 'VERIFIED' : 'CORRUPTED'} · ${serverLedger.entries.length} entries`
                  : 'Not fetched yet'}
              </span>
            </div>
            <div className="font-mono text-[11px] bg-slate-900/90 border border-slate-800 rounded p-2.5 text-slate-300 space-y-1">
              <div>python3 scripts/hardening/loop_controller.py --self-test</div>
              <div>python3 scripts/hardening/loop_controller.py --once --health-url http://127.0.0.1:3000/api/health</div>
              <div>python3 scripts/hardening/loop_controller.py --watch --interval 5 --criticality-threshold 70</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
