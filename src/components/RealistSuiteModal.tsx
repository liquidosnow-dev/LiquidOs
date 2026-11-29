import React, { useMemo, useState } from 'react';
import {
  X,
  Cpu,
  Building2,
  Film,
  ShieldCheck,
  Sparkles,
  PanelLeft,
  Send,
  Check,
  Globe2,
  Layers,
} from 'lucide-react';
import {
  EcosystemPillarId,
  REALISTE_17_MARKETS,
  REALISTE_DELIVERABLE_TYPES,
  REALISTE_USER_ROLES,
  REALISTIC_MEDIA_MODELS,
  REALISTIC_TOOL_MODES,
  REALIST_OFFERINGS,
  REALIST_TIERS,
  RealistOffering,
  RealistTier,
  RealisteDeliverableType,
  RealisteRegion,
  RealisteUserRole,
  RealisticModelId,
  RealisticToolMode,
  buildRealisticMediaSpec,
  calculateRealistTechCheckup,
  generateRealisteOutput,
} from '../utils/realistEcosystem';

interface RealistSuiteModalProps {
  isOpen: boolean;
  initialPillar?: EcosystemPillarId;
  onClose: () => void;
  onRunInCanvas: (code: string, language?: string, filepath?: string) => void;
  onSendToConsole: (prompt: string) => void;
}

const PILLAR_TABS: Array<{
  id: EcosystemPillarId;
  label: string;
  domain: string;
  accent: string;
}> = [
  {
    id: 'realist_ai',
    label: 'Realist AI',
    domain: 'realist.ai',
    accent: 'text-emerald-300 border-emerald-400/50 bg-emerald-500/15',
  },
  {
    id: 'realiste',
    label: 'Realiste',
    domain: 'realiste.ai',
    accent: 'text-cyan-300 border-cyan-400/50 bg-cyan-500/15',
  },
  {
    id: 'realistic_ai',
    label: 'Realistic AI',
    domain: 'realisticai.io',
    accent: 'text-rose-300 border-rose-400/50 bg-rose-500/15',
  },
];

const ASPECT_RATIOS = ['16:9', '4:3', '1:1', '3:4', '9:16'] as const;

export const RealistSuiteModal: React.FC<RealistSuiteModalProps> = ({
  isOpen,
  initialPillar = 'realist_ai',
  onClose,
  onRunInCanvas,
  onSendToConsole,
}) => {
  const [activePillar, setActivePillar] = useState<EcosystemPillarId>(initialPillar);

  // Sync tab when caller opens a specific pillar
  React.useEffect(() => {
    if (isOpen) {
      setActivePillar(initialPillar);
    }
  }, [isOpen, initialPillar]);

  // 1. Realist AI state
  const [tier, setTier] = useState<RealistTier>('Growing SMB');
  const [monthlyGcpSpendUsd, setMonthlyGcpSpendUsd] = useState<number>(18000);
  const [monthlyAiSpendUsd, setMonthlyAiSpendUsd] = useState<number>(6500);
  const [selectedOfferings, setSelectedOfferings] = useState<RealistOffering[]>([
    'Free Tech Checkups',
    'AI Spend Guardrails',
    'GCP Cost Optimization',
    'Data Pipelines',
  ]);
  const [requireSoc2PrivateAi, setRequireSoc2PrivateAi] = useState<boolean>(true);

  // 2. Realiste (17-Country OS) state
  const [regionFilter, setRegionFilter] = useState<'All' | RealisteRegion>('All');
  const [country, setCountry] = useState<string>('UAE');
  const [userRole, setUserRole] = useState<RealisteUserRole>('Developers');
  const [deliverableType, setDeliverableType] =
    useState<RealisteDeliverableType>('Feasibility Study');
  const [gfaSqm, setGfaSqm] = useState<number>(22000);
  const [leveragePct, setLeveragePct] = useState<number>(60);

  // 3. Realistic AI (Image & Video Media Studio) state
  const [mediaModelId, setMediaModelId] = useState<RealisticModelId>('veo-3.1');
  const [toolMode, setToolMode] = useState<RealisticToolMode>('Generate');
  const [aspectRatio, setAspectRatio] = useState<string>('16:9');
  const [mediaPrompt, setMediaPrompt] = useState<string>(
    'Architectural dusk waterfront tower in Dubai Marina with wet travertine reflections, 35mm anamorphic cinema lens'
  );

  const checkupResult = useMemo(
    () =>
      calculateRealistTechCheckup({
        tier,
        monthlyGcpSpendUsd,
        monthlyAiSpendUsd,
        selectedOfferings,
        requireSoc2PrivateAi,
      }),
    [tier, monthlyGcpSpendUsd, monthlyAiSpendUsd, selectedOfferings, requireSoc2PrivateAi]
  );

  const filteredMarkets = useMemo(
    () =>
      regionFilter === 'All'
        ? REALISTE_17_MARKETS
        : REALISTE_17_MARKETS.filter((m) => m.region === regionFilter),
    [regionFilter]
  );

  const realisteResult = useMemo(
    () =>
      generateRealisteOutput({
        country,
        userRole,
        deliverableType,
        gfaSqm,
        leveragePct,
      }),
    [country, userRole, deliverableType, gfaSqm, leveragePct]
  );

  const realisticSpec = useMemo(
    () =>
      buildRealisticMediaSpec({
        modelId: mediaModelId,
        mode: toolMode,
        aspectRatio,
        prompt: mediaPrompt,
      }),
    [mediaModelId, toolMode, aspectRatio, mediaPrompt]
  );

  if (!isOpen) return null;

  const toggleOffering = (off: RealistOffering) => {
    setSelectedOfferings((prev) =>
      prev.includes(off)
        ? prev.length > 1
          ? prev.filter((item) => item !== off)
          : prev
        : [...prev, off]
    );
  };

  const handlePreviewInCanvas = () => {
    if (activePillar === 'realist_ai') {
      onRunInCanvas(checkupResult.deliverableHtml, 'html', 'realist-ai-checkup.html');
    } else if (activePillar === 'realiste') {
      onRunInCanvas(
        realisteResult.deliverableHtml,
        'html',
        `realiste-${realisteResult.market.currency.toLowerCase()}-model.html`
      );
    } else {
      onRunInCanvas(
        realisticSpec.deliverableHtml,
        'html',
        `realistic-${realisticSpec.model.id}-spec.html`
      );
    }
    onClose();
  };

  const handleDispatchPrompt = () => {
    if (activePillar === 'realist_ai') {
      onSendToConsole(
        `Draft an engineering bandwidth & GCP/AI guardrail architecture proposal for a ${tier} client spending $${monthlyGcpSpendUsd.toLocaleString()}/mo on GCP and $${monthlyAiSpendUsd.toLocaleString()}/mo on AI (${selectedOfferings.join(', ')}${requireSoc2PrivateAi ? ', SOC 2 Private AI VPC' : ''}).`
      );
    } else if (activePillar === 'realiste') {
      onSendToConsole(
        `Generate a ${deliverableType} outline for ${userRole} in ${realisteResult.market.city}, ${realisteResult.market.country} (${realisteResult.market.currency}) for a ${gfaSqm.toLocaleString()} sqm development at ${leveragePct}% senior debt (Projected GDV ${realisteResult.formattedGdv}, DSCR ${realisteResult.dscr}x).`
      );
    } else {
      onSendToConsole(
        `Refine this ${realisticSpec.model.name} (${toolMode}, ${aspectRatio}) photorealistic production brief and camera-lighting prompt: ${realisticSpec.prompt}`
      );
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Realist Suite Operations Studio"
      data-testid="realist-suite-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-6"
    >
      <div className="w-full max-w-5xl max-h-[90vh] rounded-2xl los-glass-elevated border border-slate-200/20 flex flex-col overflow-hidden animate-fade-in">
        {/* Header Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200/15 bg-slate-950/80">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-cyan-300 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-slate-50 leading-tight">
                Realist Ecosystem Studio
              </h2>
              <p className="text-[11px] text-slate-400">
                realist.ai · realiste.ai · realisticai.io
              </p>
            </div>
          </div>

          {/* 3-Pillar Segmented Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/80 border border-slate-300/15">
            {PILLAR_TABS.map((tab) => {
              const active = activePillar === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`realist-tab-${tab.id}`}
                  onClick={() => setActivePillar(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? tab.accent
                      : 'border-transparent text-slate-300 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Realist Suite"
            className="p-1.5 rounded-lg bg-slate-900/75 border border-slate-300/20 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* ===================== TAB 1: REALIST AI ===================== */}
          {activePillar === 'realist_ai' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-6 space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300 mb-2">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>Target Organization Tier</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {REALIST_TIERS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTier(t)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-medium border text-center transition-colors cursor-pointer ${
                          tier === t
                            ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-100'
                            : 'bg-slate-900/70 border-slate-300/15 text-slate-300 hover:text-white'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block rounded-xl bg-slate-950/70 border border-slate-300/15 p-3">
                    <span className="block text-[11px] font-medium text-slate-300">
                      Monthly GCP Spend (USD)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={monthlyGcpSpendUsd}
                      onChange={(e) => setMonthlyGcpSpendUsd(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1.5 w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm font-mono tabular-nums text-white"
                    />
                  </label>
                  <label className="block rounded-xl bg-slate-950/70 border border-slate-300/15 p-3">
                    <span className="block text-[11px] font-medium text-slate-300">
                      Monthly AI Model Spend (USD)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={250}
                      value={monthlyAiSpendUsd}
                      onChange={(e) => setMonthlyAiSpendUsd(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1.5 w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm font-mono tabular-nums text-white"
                    />
                  </label>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-slate-200">
                      Key Offerings & Scope
                    </span>
                    <button
                      type="button"
                      onClick={() => setRequireSoc2PrivateAi((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
                        requireSoc2PrivateAi
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>SOC 2 Private AI: {requireSoc2PrivateAi ? 'Enabled' : 'Off'}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {REALIST_OFFERINGS.map((off) => {
                      const active = selectedOfferings.includes(off);
                      return (
                        <button
                          key={off}
                          type="button"
                          onClick={() => toggleOffering(off)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                            active
                              ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100'
                              : 'bg-slate-900/70 border-slate-300/15 text-slate-300 hover:text-white'
                          }`}
                        >
                          {active && <Check className="w-3 h-3 text-emerald-300" />}
                          <span>{off}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-2xl bg-slate-950/75 border border-emerald-400/25 p-4 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200/10 pb-2.5">
                    <div>
                      <div className="text-xs font-medium text-emerald-300">
                        realist.ai · Fractional CTO & Managed Cloud Checkup
                      </div>
                      <h3 className="text-base font-semibold text-white mt-0.5">
                        {checkupResult.tier} Optimization Brief
                      </h3>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-cyan-200 whitespace-nowrap">
                      {checkupResult.recommendedCtoHoursPerWeek} hrs/wk CTO
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                    <div className="rounded-xl bg-slate-900/80 border border-slate-200/10 p-2.5">
                      <div className="text-[11px] text-slate-400">GCP Savings / Mo</div>
                      <div className="text-base font-bold font-mono text-emerald-300 mt-0.5">
                        ${checkupResult.projectedGcpSavingsUsd.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900/80 border border-slate-200/10 p-2.5">
                      <div className="text-[11px] text-slate-400">AI Guardrail / Mo</div>
                      <div className="text-base font-bold font-mono text-cyan-300 mt-0.5">
                        ${checkupResult.projectedAiSavingsUsd.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900/80 border border-slate-200/10 p-2.5">
                      <div className="text-[11px] text-slate-400">Annualized ROI</div>
                      <div className="text-base font-bold font-mono text-white mt-0.5">
                        ${checkupResult.annualizedSavingsUsd.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-300 bg-slate-900/60 border border-slate-200/10 rounded-xl px-3 py-2">
                    <span className="font-semibold text-slate-100">Posture:</span>{' '}
                    {checkupResult.complianceStatus}
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-200 mb-1.5">
                      Execution Roadmap ({checkupResult.actionPlan.length} actions)
                    </div>
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {checkupResult.actionPlan.map((step, i) => (
                        <li
                          key={i}
                          className="rounded-lg bg-slate-900/60 border border-slate-200/10 px-2.5 py-1.5 leading-snug"
                        >
                          {step}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================== TAB 2: REALISTE (17 COUNTRIES) ===================== */}
          {activePillar === 'realiste' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-6 space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                      <Globe2 className="w-3.5 h-3.5" />
                      <span>17 Realiste Operating Markets</span>
                    </span>
                    <div className="flex items-center gap-1 bg-slate-900/80 p-0.5 rounded-lg border border-slate-300/15">
                      {(['All', 'Middle East', 'Asia', 'Africa'] as const).map((reg) => (
                        <button
                          key={reg}
                          type="button"
                          onClick={() => setRegionFilter(reg)}
                          className={`px-2 py-1 rounded text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                            regionFilter === reg
                              ? 'bg-cyan-500/25 text-cyan-100'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {reg}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                    {filteredMarkets.map((m) => {
                      const active = country === m.country;
                      return (
                        <button
                          key={m.country}
                          type="button"
                          onClick={() => setCountry(m.country)}
                          className={`flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                            active
                              ? 'bg-cyan-500/20 border-cyan-400/55 text-cyan-100'
                              : 'bg-slate-900/70 border-slate-300/15 text-slate-300 hover:text-white'
                          }`}
                        >
                          <span className="truncate">{m.country}</span>
                          <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                            {m.currency}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block rounded-xl bg-slate-950/70 border border-slate-300/15 p-3">
                    <span className="block text-[11px] font-medium text-slate-300">
                      Target Institution / User Role
                    </span>
                    <select
                      aria-label="Realiste User Role"
                      value={userRole}
                      onChange={(e) => setUserRole(e.target.value as RealisteUserRole)}
                      className="mt-1.5 w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                    >
                      {REALISTE_USER_ROLES.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block rounded-xl bg-slate-950/70 border border-slate-300/15 p-3">
                    <span className="block text-[11px] font-medium text-slate-300">
                      Real Estate Deliverable Output
                    </span>
                    <select
                      aria-label="Realiste Deliverable Type"
                      value={deliverableType}
                      onChange={(e) =>
                        setDeliverableType(e.target.value as RealisteDeliverableType)
                      }
                      className="mt-1.5 w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                    >
                      {REALISTE_DELIVERABLE_TYPES.map((dt) => (
                        <option key={dt} value={dt}>
                          {dt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block rounded-xl bg-slate-950/70 border border-slate-300/15 p-3">
                    <span className="block text-[11px] font-medium text-slate-300">
                      Gross Floor Area (sqm)
                    </span>
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={gfaSqm}
                      onChange={(e) => setGfaSqm(Math.max(1000, Number(e.target.value) || 1000))}
                      className="mt-1.5 w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm font-mono tabular-nums text-white"
                    />
                  </label>
                  <label className="block rounded-xl bg-slate-950/70 border border-slate-300/15 p-3">
                    <span className="block text-[11px] font-medium text-slate-300">
                      Senior Debt Leverage (%)
                    </span>
                    <input
                      type="number"
                      min={20}
                      max={80}
                      step={5}
                      value={leveragePct}
                      onChange={(e) =>
                        setLeveragePct(Math.max(20, Math.min(80, Number(e.target.value) || 60)))
                      }
                      className="mt-1.5 w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm font-mono tabular-nums text-white"
                    />
                  </label>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-2xl bg-slate-950/75 border border-cyan-400/25 p-4 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200/10 pb-2.5">
                    <div>
                      <div className="text-xs font-medium text-cyan-300 inline-flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>realiste.ai · {realisteResult.market.region} Operating System</span>
                      </div>
                      <h3 className="text-base font-semibold text-white mt-0.5">
                        {realisteResult.deliverableType} — {realisteResult.market.city},{' '}
                        {realisteResult.market.country}
                      </h3>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-emerald-300 whitespace-nowrap">
                      {realisteResult.market.currency} · IRR {realisteResult.irrPct}%
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
                    <div className="rounded-xl bg-slate-900/80 border border-slate-200/10 p-2.5">
                      <div className="text-[11px] text-slate-400">Total CAPEX</div>
                      <div className="text-xs font-bold font-mono text-white mt-1 break-words">
                        {realisteResult.formattedCapex}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900/80 border border-slate-200/10 p-2.5">
                      <div className="text-[11px] text-slate-400">Projected GDV</div>
                      <div className="text-xs font-bold font-mono text-emerald-300 mt-1 break-words">
                        {realisteResult.formattedGdv}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900/80 border border-slate-200/10 p-2.5">
                      <div className="text-[11px] text-slate-400">Stabilized NOI / Yr</div>
                      <div className="text-xs font-bold font-mono text-cyan-300 mt-1 break-words">
                        {realisteResult.formattedNoi}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                    <div className="rounded-xl bg-slate-900/60 border border-slate-200/10 px-3 py-2 flex items-center justify-between">
                      <span className="text-slate-400">Benchmark Cap Rate</span>
                      <span className="font-mono font-semibold text-slate-100">
                        {realisteResult.market.benchmarkCapRatePct}%
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-900/60 border border-slate-200/10 px-3 py-2 flex items-center justify-between">
                      <span className="text-slate-400">Underwritten DSCR</span>
                      <span className="font-mono font-semibold text-emerald-300">
                        {realisteResult.dscr}x
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-900/60 border border-slate-200/10 p-3 text-xs text-slate-200 leading-relaxed">
                    {realisteResult.summary} Outputs formatted natively in{' '}
                    {realisteResult.market.currency} for {realisteResult.userRole}.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================== TAB 3: REALISTIC AI MEDIA TOOLS ===================== */}
          {activePillar === 'realistic_ai' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              <div className="lg:col-span-6 space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-rose-300 mb-2">
                    <Film className="w-3.5 h-3.5" />
                    <span>Photorealistic Image & Video Models</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {REALISTIC_MEDIA_MODELS.map((m) => {
                      const active = mediaModelId === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMediaModelId(m.id)}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left border transition-colors cursor-pointer ${
                            active
                              ? 'bg-rose-500/20 border-rose-400/55 text-rose-100'
                              : 'bg-slate-900/70 border-slate-300/15 text-slate-300 hover:text-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{m.name}</div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {m.modality} · {m.maxResolution}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-300 mb-1.5">
                      Realistic Media Tool Mode
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {REALISTIC_TOOL_MODES.map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setToolMode(mode)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap ${
                            toolMode === mode
                              ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100'
                              : 'bg-slate-900/70 border-slate-300/15 text-slate-300 hover:text-white'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-medium text-slate-300 mb-1.5">
                      Output Frame Ratio
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ASPECT_RATIOS.map((ar) => (
                        <button
                          key={ar}
                          type="button"
                          onClick={() => setAspectRatio(ar)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border cursor-pointer whitespace-nowrap ${
                            aspectRatio === ar
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                              : 'bg-slate-900/70 border-slate-300/15 text-slate-300 hover:text-white'
                          }`}
                        >
                          {ar}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <label className="block">
                  <span className="block text-[11px] font-medium text-slate-300 mb-1.5">
                    Scene & Optics Prompt
                  </span>
                  <textarea
                    rows={3}
                    value={mediaPrompt}
                    onChange={(e) => setMediaPrompt(e.target.value)}
                    className="w-full rounded-xl bg-slate-950/80 border border-slate-300/20 px-3 py-2 text-xs text-slate-100 focus:border-cyan-400/60 focus:outline-none"
                  />
                </label>
              </div>

              <div className="lg:col-span-6 rounded-2xl bg-slate-950/75 border border-rose-400/25 p-4 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200/10 pb-2.5">
                    <div>
                      <div className="text-xs font-medium text-rose-300 inline-flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        <span>realisticai.io · Realistic Media Tools</span>
                      </div>
                      <h3 className="text-base font-semibold text-white mt-0.5">
                        {realisticSpec.model.name} · {realisticSpec.mode}
                      </h3>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-cyan-200 whitespace-nowrap">
                      ~{realisticSpec.estimatedRenderSec}s · {realisticSpec.aspectRatio}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl bg-slate-900/80 border border-slate-200/10 p-2.5">
                      <div className="text-slate-400">Model Class</div>
                      <div className="font-semibold text-slate-100 mt-0.5">
                        {realisticSpec.model.modality} · {realisticSpec.model.maxResolution}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-900/80 border border-slate-200/10 p-2.5">
                      <div className="text-slate-400">Strength</div>
                      <div className="font-semibold text-emerald-300 mt-0.5 truncate">
                        {realisticSpec.model.specialty}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-900/70 border border-slate-200/10 p-3 space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-400">
                      Pipeline Command Specification
                    </div>
                    <div className="text-xs font-mono text-cyan-200 break-all">
                      {realisticSpec.pipelineCommand}
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-900/60 border border-slate-200/10 p-3 text-xs text-slate-200 leading-relaxed">
                    {realisticSpec.prompt}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-t border-slate-200/15 bg-slate-950/85">
          <div className="text-xs text-slate-400">
            Ready to compile live artifact into Split Canvas or dispatch brief to Liquid AI.
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDispatchPrompt}
              className="mercury-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 border border-slate-300/20 hover:border-cyan-300/50 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-cyan-300" />
              <span>Send Brief to Command Console</span>
            </button>
            <button
              type="button"
              data-testid="realist-preview-canvas-btn"
              onClick={handlePreviewInCanvas}
              className="mercury-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-300/55 hover:bg-cyan-500/30 text-xs font-semibold text-cyan-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PanelLeft className="w-3.5 h-3.5 text-cyan-200" />
              <span>Preview Deliverable in Split Canvas</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
