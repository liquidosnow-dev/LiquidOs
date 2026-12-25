import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Dices,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  AUTONOMOUS_WORKFLOW_STEPS,
  CONCURRENT_FEEDBACK_PATHS,
  CORE_FOUNDATION_CORPORA,
  MIT_DISPOSITION_PRINCIPLES,
  appendDualityLedgerRecord,
  buildRecursiveMetaPromptRefinement,
  decideDualityRoute,
  generateMvscProposal,
  runDigitalTwinShadowSimulation,
  searchCorporaProgressive,
  synthesizeCrossDomainConcept,
  verifyDualityLedgerChain,
  type CorpusDomainId,
  type DisclosureTier,
  type DualityLedgerRecord,
  type MvscProposal,
} from '../utils/ultraDualityEngine';
import type { OperatingCostMode } from '../utils/focusShellState';

type DualityTab = 'routing' | 'corpora' | 'ceiling' | 'ledger';

interface LiveProbeOutcome {
  name: string;
  ok: boolean;
  status: number;
  ms: number;
  detail: string;
}

const INITIAL_LEDGER: DualityLedgerRecord[] = appendDualityLedgerRecord(
  [],
  {
    changeType: 'ADDED',
    title: 'Ultra-Duality Core Corpora & Router',
    detail: 'Indexed 6 local-first foundation domains with progressive disclosure Tiers 0-3.',
    seed: 2026,
  },
  Date.now()
);

export interface UltraDualityViewProps {
  operatingMode?: OperatingCostMode;
}

export const UltraDualityView: React.FC<UltraDualityViewProps> = ({
  operatingMode = 'air_gapped',
}) => {
  const isAirGappedLock = operatingMode === 'air_gapped';
  const [tab, setTab] = useState<DualityTab>('routing');

  // Dual-Route Ingestion simulator state
  const [routePrompt, setRoutePrompt] = useState('Analyze architecture bottlenecks and propose a safe patch.');
  const [privacySensitive, setPrivacySensitive] = useState(true);
  const [estimatedTokens, setEstimatedTokens] = useState(4096);
  const [ollamaReachable, setOllamaReachable] = useState(false);
  const [cloudOptIn, setCloudOptIn] = useState(false);
  const [estimatedCost, setEstimatedCost] = useState(0);
  const effectiveCloudOptIn = isAirGappedLock ? false : cloudOptIn;

  // Live A2A Continuity Sweep state
  const [isSweeping, setIsSweeping] = useState(false);
  const [sweepResults, setSweepResults] = useState<LiveProbeOutcome[]>([]);

  // 6 Core Corpora & Cross-Domain Synthesis state
  const [corpusQuery, setCorpusQuery] = useState('');
  const [disclosureTier, setDisclosureTier] = useState<DisclosureTier>(2);
  const [includeCloudFeeds, setIncludeCloudFeeds] = useState(false);
  const [synthA, setSynthA] = useState<CorpusDomainId>('systems');
  const [synthB, setSynthB] = useState<CorpusDomainId>('security');

  // Ceiling: Digital Twin, Meta-Prompt & MVSC Proposal Queue
  const [twinSeed, setTwinSeed] = useState(2026);
  const [twinAirGapped, setTwinAirGapped] = useState(true);
  const [twinConsent, setTwinConsent] = useState(true);
  const [twinSandbox, setTwinSandbox] = useState(true);
  const [twinLoopback, setTwinLoopback] = useState(true);
  const [twinMaxBytes, setTwinMaxBytes] = useState(262_144);
  const [metaDomain, setMetaDomain] = useState<'website_roast' | 'business' | 'general'>('website_roast');
  const [proposals, setProposals] = useState<MvscProposal[]>(() => [
    generateMvscProposal(2026),
  ]);

  // Tamper-evident Synthesis Ledger
  const [ledger, setLedger] = useState<DualityLedgerRecord[]>(INITIAL_LEDGER);

  const effectiveIncludeCloudFeeds = isAirGappedLock ? false : includeCloudFeeds;

  const routeDecision = useMemo(
    () =>
      decideDualityRoute({
        prompt: routePrompt,
        privacySensitive,
        estimatedTokens,
        ollamaReachable,
        cloudOptIn: effectiveCloudOptIn,
        estimatedCloudCostUsd: estimatedCost,
      }),
    [routePrompt, privacySensitive, estimatedTokens, ollamaReachable, effectiveCloudOptIn, estimatedCost]
  );

  const corpusHits = useMemo(
    () => searchCorporaProgressive(corpusQuery, disclosureTier, effectiveIncludeCloudFeeds),
    [corpusQuery, disclosureTier, effectiveIncludeCloudFeeds]
  );

  const synthesis = useMemo(
    () => synthesizeCrossDomainConcept(synthA, synthB),
    [synthA, synthB]
  );

  const twinReport = useMemo(
    () =>
      runDigitalTwinShadowSimulation(twinSeed, {
        airGapped: twinAirGapped,
        consentGateEnabled: twinConsent,
        sandboxIframeIsolated: twinSandbox,
        maxPayloadBytes: twinMaxBytes,
        loopbackOnly: twinLoopback,
      }),
    [twinSeed, twinAirGapped, twinConsent, twinSandbox, twinMaxBytes, twinLoopback]
  );

  const metaRefinement = useMemo(
    () => buildRecursiveMetaPromptRefinement(metaDomain),
    [metaDomain]
  );

  const ledgerIntact = useMemo(() => verifyDualityLedgerChain(ledger), [ledger]);

  const runLiveA2aSweep = async () => {
    setIsSweeping(true);
    const checks: Array<{
      name: string;
      url: string;
      init?: RequestInit;
      inspect: (res: Response, json: any) => { ok: boolean; detail: string };
    }> = [
      {
        name: 'Health',
        url: '/api/health',
        inspect: (r, j) => ({
          ok: r.ok && j?.status === 'ok',
          detail: r.ok ? `uptime ${j?.uptimeSec ?? 0}s` : `HTTP ${r.status}`,
        }),
      },
      {
        name: 'A2A Boundary Suite',
        url: '/api/tests/a2a',
        inspect: (r, j) => ({
          ok: r.ok && j?.failedCount === 0,
          detail: `${j?.passedCount ?? 0}/${j?.totalTests ?? 0} passed`,
        }),
      },
      {
        name: 'TS/Python JCS Parity',
        url: '/api/contract/interop',
        inspect: (r, j) => ({
          ok: r.ok && j?.liveProbesPassed === j?.liveProbesTotal && j?.liveProbesTotal > 0,
          detail: `${j?.liveProbesPassed ?? 0}/${j?.liveProbesTotal ?? 0} probes matched`,
        }),
      },
      {
        name: 'Jarvis Local Loopback',
        url: '/api/jarvis/status',
        inspect: (r, j) => {
          const online = Boolean(j?.status?.ollamaReachable);
          setOllamaReachable(online);
          return {
            ok: r.ok && j?.ok === true,
            detail: online ? 'Ollama online' : 'Ollama offline (honest local state)',
          };
        },
      },
      {
        name: 'JS Sandbox Probe',
        url: '/api/tools/execute',
        init: {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language: 'javascript', code: 'return 6 * 7;' }),
        },
        inspect: (r, j) => ({
          ok: r.ok && j?.success === true && String(j?.result) === '42',
          detail: j?.success ? `result=${j.result}` : j?.error || `HTTP ${r.status}`,
        }),
      },
    ];

    const outcomes: LiveProbeOutcome[] = [];
    for (const c of checks) {
      const t0 = performance.now();
      try {
        const res = await fetch(c.url, c.init);
        const ms = Math.round(performance.now() - t0);
        const json = await res.json().catch(() => null);
        const verdict = c.inspect(res, json);
        outcomes.push({ name: c.name, ok: verdict.ok, status: res.status, ms, detail: verdict.detail });
      } catch (err: any) {
        outcomes.push({
          name: c.name,
          ok: false,
          status: 0,
          ms: Math.round(performance.now() - t0),
          detail: err?.message || 'network error',
        });
      }
    }
    setSweepResults(outcomes);
    const passed = outcomes.filter((o) => o.ok).length;
    setLedger((prev) =>
      appendDualityLedgerRecord(prev, {
        changeType: 'RETAINED',
        title: `A2A Continuity Sweep (${passed}/${outcomes.length})`,
        detail: outcomes.map((o) => `${o.name}: ${o.ok ? 'OK' : 'WARN'}`).join(' · '),
        seed: twinSeed,
      })
    );
    setIsSweeping(false);
  };

  const handleGenerateProposal = () => {
    const nextSeed = (twinSeed * 1664525 + 1013904223) % 99999;
    setTwinSeed(nextSeed);
    setProposals((prev) => [generateMvscProposal(nextSeed), ...prev].slice(0, 8));
  };

  const handleApproveProposal = (prop: MvscProposal) => {
    if (!twinReport.allPassed) return;
    setProposals((prev) =>
      prev.map((p) => (p.id === prop.id ? { ...p, status: 'approved' } : p))
    );
    setLedger((prev) =>
      appendDualityLedgerRecord(prev, {
        changeType: prop.changeType,
        title: prop.title,
        detail: `${prop.hypothesis} (Digital Twin ${twinReport.passedCount}/${twinReport.totalCount})`,
        seed: prop.seed,
      })
    );
  };

  const handleRejectProposal = (propId: string) => {
    setProposals((prev) =>
      prev.map((p) => (p.id === propId ? { ...p, status: 'rejected' } : p))
    );
  };

  const handleRollbackProposal = (prop: MvscProposal) => {
    setProposals((prev) =>
      prev.map((p) => (p.id === prop.id ? { ...p, status: 'rolled_back' } : p))
    );
    setLedger((prev) =>
      appendDualityLedgerRecord(prev, {
        changeType: 'RETAINED',
        title: `Rollback: ${prop.title}`,
        detail: 'Restored prior baseline non-destructively.',
        seed: prop.seed,
      })
    );
  };

  return (
    <div
      data-testid="ultra-duality-view"
      className="flex-1 w-full h-full overflow-y-auto bg-[#050814] text-slate-100 p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200/10 pb-4">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
            Ultra-Duality Pipeline
          </h2>
          <p className="text-xs text-slate-400">
            Internal autonomy · Progressive disclosure across 6 foundation corpora · Digital Twin simulation · SHA-256 synthesis ledger
          </p>
        </div>

        <button
          type="button"
          onClick={() => void runLiveA2aSweep()}
          disabled={isSweeping}
          className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
        >
          {isSweeping ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          <span>Run A2A Sweep</span>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-1 border-b border-slate-200/10 pb-2">
        {(
          [
            ['routing', 'Dual-Route & A2A'],
            ['corpora', '6 Core Corpora'],
            ['ceiling', 'Ceiling & MIT Loop'],
            ['ledger', `Synthesis Ledger (${ledger.length})`],
          ] as Array<[DualityTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              tab === id
                ? 'bg-cyan-500/20 text-cyan-100'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Dual-Route Ingestion & Concurrent Feedback Paths */}
      {tab === 'routing' && (
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-3 rounded-lg border border-slate-200/10 bg-slate-950/75 p-4">
              <div className="text-sm font-semibold text-white">
                Dual-Route Ingestion Decision
              </div>
              <textarea
                value={routePrompt}
                onChange={(e) => setRoutePrompt(e.target.value)}
                rows={2}
                placeholder="Describe task or query..."
                className="w-full rounded-lg bg-slate-900 border border-slate-200/15 px-3 py-2 text-xs text-slate-100"
              />
              <div className="grid grid-cols-2 gap-3 text-xs text-slate-300">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Estimated tokens</span>
                  <input
                    type="number"
                    min={128}
                    max={200000}
                    value={estimatedTokens}
                    onChange={(e) => setEstimatedTokens(Number(e.target.value) || 0)}
                    className="rounded-md bg-slate-900 border border-slate-200/15 px-2.5 py-1 font-mono tabular-nums text-xs text-slate-100"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] text-slate-400">Est. cloud cost (USD)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={estimatedCost}
                    onChange={(e) => setEstimatedCost(Number(e.target.value) || 0)}
                    className="rounded-md bg-slate-900 border border-slate-200/15 px-2.5 py-1 font-mono tabular-nums text-xs text-slate-100"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacySensitive}
                    onChange={(e) => setPrivacySensitive(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <span>Privacy-sensitive (air-gap)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ollamaReachable}
                    onChange={(e) => setOllamaReachable(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <span>Ollama online</span>
                </label>
                <label className={`inline-flex items-center gap-1.5 ${isAirGappedLock ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={effectiveCloudOptIn}
                    disabled={isAirGappedLock}
                    onChange={(e) => setCloudOptIn(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <span>
                    {isAirGappedLock ? 'Cloud locked (global Air-Gap)' : 'Explicit cloud opt-in'}
                  </span>
                </label>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200/10 bg-slate-950/75 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="text-[11px] text-slate-400">Selected route</div>
                <div className="text-base font-semibold font-mono text-cyan-200">
                  {routeDecision.selectedPath}
                </div>
                <div className="text-xs text-slate-300">
                  {routeDecision.costLabel} · {routeDecision.privacyState}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed pt-1">
                  {routeDecision.rationale}
                </p>
              </div>
              <ul className="space-y-1 border-t border-slate-200/10 pt-2.5 text-[11px] text-slate-400">
                {routeDecision.safeguardsApplied.map((s) => (
                  <li key={s}>· {s}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Live A2A Continuity Results */}
          {sweepResults.length > 0 && (
            <div className="border border-slate-200/10 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-900/80 text-slate-400 text-[11px]">
                  <tr className="border-b border-slate-200/10">
                    <th className="py-2 px-3 font-medium">A2A Probe</th>
                    <th className="py-2 px-3 font-medium">Result</th>
                    <th className="py-2 px-3 font-medium">Detail</th>
                    <th className="py-2 px-3 font-medium text-right">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/10">
                  {sweepResults.map((r) => (
                    <tr key={r.name}>
                      <td className="py-2 px-3 font-medium text-slate-100">{r.name}</td>
                      <td className={`py-2 px-3 font-mono ${r.ok ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {r.ok ? 'PASS' : 'WARN'} · {r.status}
                      </td>
                      <td className="py-2 px-3 text-slate-300">{r.detail}</td>
                      <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-400">
                        {r.ms}ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 4 Concurrent Duality Feedback Paths */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-white">
              Concurrent Duality Feedback Loop Paths
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CONCURRENT_FEEDBACK_PATHS.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-slate-200/10 bg-slate-950/70 p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      {p.order}. {p.title}
                    </span>
                    <span className="text-[11px] font-mono text-emerald-300">{p.status}</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{p.mechanism}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 6 Core Foundation Corpora & Progressive Disclosure */}
      {tab === 'corpora' && (
        <div className="max-w-5xl mx-auto space-y-5">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={corpusQuery}
                onChange={(e) => setCorpusQuery(e.target.value)}
                placeholder="Search corpora (e.g. kernel, llvm, deepseek, owasp, wikidata)..."
                className="w-full rounded-lg bg-slate-900 border border-slate-200/15 pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-slate-200/10">
              {([0, 1, 2, 3] as DisclosureTier[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDisclosureTier(t)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer whitespace-nowrap ${
                    disclosureTier === t
                      ? 'bg-cyan-500/20 text-cyan-100 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Tier {t}
                </button>
              ))}
            </div>

            <label className={`inline-flex items-center gap-1.5 text-xs text-slate-300 whitespace-nowrap ${isAirGappedLock ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
              <input
                type="checkbox"
                checked={effectiveIncludeCloudFeeds}
                disabled={isAirGappedLock}
                onChange={(e) => setIncludeCloudFeeds(e.target.checked)}
                className="accent-cyan-400"
              />
              <span>{isAirGappedLock ? 'Tier 3 live feeds locked' : 'Tier 3 live feeds'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {corpusHits.map(({ corpus, linkedNeighbors, disclosedDatasets, disclosedSignals, liveFeedNote }) => (
              <div
                key={corpus.id}
                className="rounded-lg border border-slate-200/10 bg-slate-950/75 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-white">
                      {corpus.order}. {corpus.title}
                    </h3>
                    <div className="text-[11px] text-slate-400">
                      {corpus.privacyScope === 'local_only' ? 'Local-only' : 'Hybrid progressive'} · links:{' '}
                      {linkedNeighbors.join(', ')}
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">{corpus.utilitySummary}</p>

                {disclosedDatasets.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/10 text-[11px] text-slate-300 space-y-0.5">
                    <div className="text-slate-500">Tier 1 Datasets</div>
                    {disclosedDatasets.map((d) => (
                      <div key={d}>· {d}</div>
                    ))}
                  </div>
                )}

                {disclosedSignals.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/10 text-[11px] text-cyan-100/90 space-y-0.5">
                    <div className="text-slate-500">Tier 2 High-Signal Heuristics</div>
                    {disclosedSignals.map((s) => (
                      <div key={s}>· {s}</div>
                    ))}
                  </div>
                )}

                {liveFeedNote && (
                  <div className="pt-2 border-t border-slate-200/10 text-[11px] text-emerald-300">
                    Tier 3 Feed: {liveFeedNote}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Cross-Domain Conceptual Synthesis */}
          <div className="rounded-lg border border-slate-200/10 bg-slate-950/75 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Cross-Domain Conceptual Synthesis</h3>
              <div className="flex items-center gap-2 text-xs">
                <select
                  value={synthA}
                  onChange={(e) => setSynthA(e.target.value as CorpusDomainId)}
                  className="rounded-md bg-slate-900 border border-slate-200/15 px-2 py-1 text-xs text-slate-100"
                >
                  {CORE_FOUNDATION_CORPORA.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortTitle}
                    </option>
                  ))}
                </select>
                <span className="text-slate-500">×</span>
                <select
                  value={synthB}
                  onChange={(e) => setSynthB(e.target.value as CorpusDomainId)}
                  className="rounded-md bg-slate-900 border border-slate-200/15 px-2 py-1 text-xs text-slate-100"
                >
                  {CORE_FOUNDATION_CORPORA.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortTitle}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="text-xs text-slate-200 leading-relaxed">
              <span className="text-slate-400">Analogy: </span>
              {synthesis.analogy}
            </div>
            <div className="text-xs text-cyan-200 leading-relaxed">
              <span className="text-slate-400">Heuristic: </span>
              {synthesis.practicalHeuristic}
            </div>
            <div className="text-[11px] text-slate-400">
              Recommended check: {synthesis.recommendedProbe}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Ceiling (Digital Twin, MIT Workflow, Meta-Prompting, HITL Proposals) */}
      {tab === 'ceiling' && (
        <div className="max-w-5xl mx-auto space-y-6">
          {/* 5-Step Workflow */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {AUTONOMOUS_WORKFLOW_STEPS.map((s) => (
              <div
                key={s.step}
                className="rounded-lg border border-slate-200/10 bg-slate-950/70 p-3 space-y-1"
              >
                <div className="text-[11px] font-mono text-cyan-300">0{s.step}</div>
                <div className="text-xs font-semibold text-white">{s.title}</div>
                <p className="text-[11px] text-slate-400 leading-snug">{s.detail}</p>
              </div>
            ))}
          </div>

          {/* Digital Twin Shadow Simulation */}
          <div className="rounded-lg border border-slate-200/10 bg-slate-950/75 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Digital Twin Shadow Simulation
                </h3>
                <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                  Seed {twinReport.seed} · {twinReport.passedCount}/{twinReport.totalCount} probes passed ·{' '}
                  {twinReport.simulatedLatencyMs}ms simulated
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateProposal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                <Dices className="w-3.5 h-3.5" />
                <span>Generate MVSC Proposal</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={twinAirGapped}
                  onChange={(e) => setTwinAirGapped(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span>Air-gap</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={twinConsent}
                  onChange={(e) => setTwinConsent(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span>Consent gate</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={twinSandbox}
                  onChange={(e) => setTwinSandbox(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span>Isolated iframe</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={twinLoopback}
                  onChange={(e) => setTwinLoopback(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span>Loopback lock</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <span className="text-[11px] text-slate-400">Max bytes</span>
                <input
                  type="number"
                  value={twinMaxBytes}
                  onChange={(e) => setTwinMaxBytes(Number(e.target.value) || 0)}
                  className="w-24 rounded bg-slate-900 border border-slate-200/15 px-2 py-0.5 font-mono tabular-nums text-[11px]"
                />
              </label>
            </div>

            <div className="divide-y divide-slate-200/10 border border-slate-200/10 rounded-lg">
              {twinReport.probes.map((probe) => (
                <div key={probe.id} className="px-3 py-2 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="text-slate-100 font-medium">{probe.label}</div>
                    <div className="text-[11px] text-slate-400">{probe.detail}</div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[11px] shrink-0 ${
                      probe.passed ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {probe.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    <span>{probe.passed ? 'PASS' : 'FAIL'}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Human-in-the-Loop MVSC Proposal Queue */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Human-in-the-Loop Proposal Queue
            </h3>
            <div className="space-y-2.5">
              {proposals.map((prop) => (
                <div
                  key={prop.id}
                  className="rounded-lg border border-slate-200/10 bg-slate-950/75 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-white">{prop.title}</div>
                    <span className="text-[11px] font-mono text-slate-300">
                      {prop.changeType} · {prop.status} · seed {prop.seed}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-slate-300">
                    <div>
                      <span className="text-slate-500">First principles: </span>
                      {prop.firstPrinciples}
                    </div>
                    <div>
                      <span className="text-slate-500">Hypothesis: </span>
                      {prop.hypothesis}
                    </div>
                    <div>
                      <span className="text-slate-500">Brutal Truth review: </span>
                      {prop.brutalTruthCounter}
                    </div>
                    <div>
                      <span className="text-slate-500">Systemic ripple: </span>
                      {prop.systemicRipple}
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    {prop.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRejectProposal(prop.id)}
                          className="px-2.5 py-1 rounded-md border border-slate-200/15 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproveProposal(prop)}
                          disabled={!twinReport.allPassed}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold cursor-pointer disabled:opacity-45"
                        >
                          <ShieldCheck className="w-3 h-3" />
                          <span>Approve &amp; Log</span>
                        </button>
                      </>
                    )}
                    {prop.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleRollbackProposal(prop)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-400/35 text-amber-200 text-[11px] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Rollback</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recursive Meta-Prompting + MIT Principles */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-200/10 bg-slate-950/75 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">Recursive Meta-Prompting</h3>
                <select
                  value={metaDomain}
                  onChange={(e) =>
                    setMetaDomain(e.target.value as 'website_roast' | 'business' | 'general')
                  }
                  className="rounded-md bg-slate-900 border border-slate-200/15 px-2 py-1 text-xs text-slate-100"
                >
                  <option value="website_roast">Website Roast</option>
                  <option value="business">Business Critique</option>
                  <option value="general">Brutal Truth Core</option>
                </select>
              </div>
              <div className="text-xs font-medium text-cyan-200">{metaRefinement.label}</div>
              <p className="text-[11px] text-slate-400">
                Before: {metaRefinement.baselineClarityNotes}
              </p>
              <p className="text-xs text-slate-100 leading-relaxed">
                Refined: {metaRefinement.refinedInstruction}
              </p>
              <p className="text-[11px] text-emerald-300">Delta: {metaRefinement.deltaSummary}</p>
            </div>

            <div className="rounded-lg border border-slate-200/10 bg-slate-950/75 p-4 space-y-2">
              <h3 className="text-sm font-semibold text-white">MIT-Disposition Principles</h3>
              <ul className="space-y-1.5 text-[11px] text-slate-300">
                {MIT_DISPOSITION_PRINCIPLES.map((p) => (
                  <li key={p.id}>
                    <span className="font-semibold text-slate-100">{p.title}: </span>
                    {p.summary}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Tamper-Evident Synthesis Ledger */}
      {tab === 'ledger' && (
        <div className="max-w-5xl mx-auto space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-400 font-mono tabular-nums">
              {ledger.length} record{ledger.length === 1 ? '' : 's'}
            </span>
            <span
              className={`inline-flex items-center gap-1 font-mono ${
                ledgerIntact ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {ledgerIntact ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5" />
              )}
              <span>{ledgerIntact ? 'SHA-256 chain verified' : 'Chain mismatch'}</span>
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-200/10 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-900/80 text-slate-400 text-[11px]">
                <tr className="border-b border-slate-200/10">
                  <th className="py-2 px-3 font-medium">#</th>
                  <th className="py-2 px-3 font-medium">Change</th>
                  <th className="py-2 px-3 font-medium">Title &amp; Detail</th>
                  <th className="py-2 px-3 font-medium">Seed</th>
                  <th className="py-2 px-3 font-medium">SHA-256</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/10">
                {[...ledger].reverse().map((rec) => (
                  <tr key={rec.id} className="align-top">
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-400">{rec.index}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-cyan-300 whitespace-nowrap">
                      {rec.changeType}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-100">{rec.title}</div>
                      <div className="text-[11px] text-slate-400">{rec.detail}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-400">{rec.seed}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                      {rec.hash.slice(0, 12)}…
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
