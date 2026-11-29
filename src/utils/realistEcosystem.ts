export type EcosystemPillarId = 'realist_ai' | 'realiste' | 'realistic_ai';

export type RealistTier = 'Pre-Seed to Series A' | 'Growing SMB' | 'Enterprise';

export type RealistOffering =
  | 'Free Tech Checkups'
  | 'AI Spend Guardrails'
  | 'GCP Cost Optimization'
  | 'Scoped Integrations'
  | 'Data Pipelines'
  | 'Legacy Migrations'
  | 'SOC 2 Private AI';

export interface RealistCheckupInput {
  tier: RealistTier;
  monthlyGcpSpendUsd: number;
  monthlyAiSpendUsd: number;
  selectedOfferings: RealistOffering[];
  requireSoc2PrivateAi: boolean;
}

export interface RealistCheckupResult {
  tier: RealistTier;
  projectedGcpSavingsUsd: number;
  projectedAiSavingsUsd: number;
  totalMonthlySavingsUsd: number;
  annualizedSavingsUsd: number;
  recommendedCtoHoursPerWeek: number;
  guardrailSoftCapUsd: number;
  guardrailHardCapUsd: number;
  complianceStatus: string;
  actionPlan: string[];
  deliverableHtml: string;
}

export const REALIST_TIERS: RealistTier[] = [
  'Pre-Seed to Series A',
  'Growing SMB',
  'Enterprise',
];

export const REALIST_OFFERINGS: RealistOffering[] = [
  'Free Tech Checkups',
  'AI Spend Guardrails',
  'GCP Cost Optimization',
  'Scoped Integrations',
  'Data Pipelines',
  'Legacy Migrations',
  'SOC 2 Private AI',
];

export function calculateRealistTechCheckup(input: RealistCheckupInput): RealistCheckupResult {
  const gcpSpend = Math.max(0, Number.isFinite(input.monthlyGcpSpendUsd) ? input.monthlyGcpSpendUsd : 0);
  const aiSpend = Math.max(0, Number.isFinite(input.monthlyAiSpendUsd) ? input.monthlyAiSpendUsd : 0);

  const gcpEfficiencyRate =
    input.tier === 'Enterprise' ? 0.31 : input.tier === 'Growing SMB' ? 0.27 : 0.22;
  const aiGuardrailRate =
    input.tier === 'Enterprise' ? 0.34 : input.tier === 'Growing SMB' ? 0.29 : 0.25;

  const projectedGcpSavingsUsd = Math.round(gcpSpend * gcpEfficiencyRate);
  const projectedAiSavingsUsd = Math.round(aiSpend * aiGuardrailRate);
  const totalMonthlySavingsUsd = projectedGcpSavingsUsd + projectedAiSavingsUsd;
  const annualizedSavingsUsd = totalMonthlySavingsUsd * 12;

  const recommendedCtoHoursPerWeek =
    input.tier === 'Enterprise' ? 24 : input.tier === 'Growing SMB' ? 14 : 8;

  const netAi = Math.max(500, aiSpend - projectedAiSavingsUsd);
  const guardrailSoftCapUsd = Math.round(netAi * 1.08);
  const guardrailHardCapUsd = Math.round(netAi * 1.2);

  const complianceStatus = input.requireSoc2PrivateAi
    ? 'SOC 2 Type II VPC Isolation · Zero-Retention Model Gateway'
    : 'Standard Managed Cloud Operations · Quota & Cost Alerts Active';

  const actionPlan = [
    `Deploy automated AI token budgets (soft $${guardrailSoftCapUsd.toLocaleString()}/mo, hard $${guardrailHardCapUsd.toLocaleString()}/mo).`,
    `Right-size GKE / Cloud Run commitments and BigQuery slots to recover ~$${projectedGcpSavingsUsd.toLocaleString()}/mo.`,
    ...(input.selectedOfferings.includes('Data Pipelines')
      ? ['Harden incremental ETL/ELT data pipelines with schema-validated dead-letter queues.']
      : []),
    ...(input.selectedOfferings.includes('Legacy Migrations')
      ? ['Stage zero-downtime strangler-fig migration away from legacy monolith dependencies.']
      : []),
    ...(input.requireSoc2PrivateAi
      ? ['Provision private AI inference endpoints inside SOC 2 compliant VPC Service Controls.']
      : []),
  ];

  const deliverableHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Realist AI · Tech Checkup & Guardrail Report</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 p-6 font-sans antialiased">
  <div class="max-w-3xl mx-auto rounded-2xl border border-emerald-400/30 bg-slate-900/80 p-6 space-y-5">
    <div class="flex items-center justify-between border-b border-slate-800 pb-4">
      <div>
        <div class="text-xs uppercase tracking-widest text-emerald-300 font-semibold">realist.ai · Managed Cloud & Fractional CTO</div>
        <h1 class="text-2xl font-bold mt-1">Infrastructure & AI Spend Tech Checkup</h1>
      </div>
      <div class="text-right font-mono text-xs text-slate-300">
        <div>Tier: ${input.tier}</div>
        <div>Bandwidth: ${recommendedCtoHoursPerWeek} hrs/wk</div>
      </div>
    </div>
    <div class="grid grid-cols-3 gap-3 text-center">
      <div class="rounded-xl bg-slate-950 border border-slate-800 p-3">
        <div class="text-xs text-slate-400">GCP Monthly Savings</div>
        <div class="text-xl font-bold font-mono text-emerald-300">$${projectedGcpSavingsUsd.toLocaleString()}</div>
      </div>
      <div class="rounded-xl bg-slate-950 border border-slate-800 p-3">
        <div class="text-xs text-slate-400">AI Guardrail Savings</div>
        <div class="text-xl font-bold font-mono text-cyan-300">$${projectedAiSavingsUsd.toLocaleString()}</div>
      </div>
      <div class="rounded-xl bg-slate-950 border border-slate-800 p-3">
        <div class="text-xs text-slate-400">Annualized Impact</div>
        <div class="text-xl font-bold font-mono text-white">$${annualizedSavingsUsd.toLocaleString()}</div>
      </div>
    </div>
    <div class="rounded-xl bg-slate-950/70 border border-slate-800 p-4">
      <div class="text-xs font-semibold text-slate-300 mb-2">Security & Compliance Posture</div>
      <div class="text-sm text-emerald-200">${complianceStatus}</div>
    </div>
    <div>
      <div class="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Prioritized Engineering Execution Plan</div>
      <ul class="space-y-2 text-sm text-slate-200">
        ${actionPlan.map((step) => `<li class="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2">${step}</li>`).join('')}
      </ul>
    </div>
  </div>
</body>
</html>`;

  return {
    tier: input.tier,
    projectedGcpSavingsUsd,
    projectedAiSavingsUsd,
    totalMonthlySavingsUsd,
    annualizedSavingsUsd,
    recommendedCtoHoursPerWeek,
    guardrailSoftCapUsd,
    guardrailHardCapUsd,
    complianceStatus,
    actionPlan,
    deliverableHtml,
  };
}

// ============================================================================
// REALISTE (realiste.ai) — 17-Country Real Estate Operating System
// ============================================================================

export type RealisteRegion = 'Middle East' | 'Asia' | 'Africa';

export type RealisteCurrency =
  | 'AED'
  | 'SAR'
  | 'QAR'
  | 'BHD'
  | 'OMR'
  | 'KWD'
  | 'SGD'
  | 'HKD'
  | 'JPY'
  | 'KRW'
  | 'TWD'
  | 'IDR'
  | 'MYR'
  | 'THB'
  | 'EGP'
  | 'MAD'
  | 'KES';

export interface RealisteMarket {
  country: string;
  city: string;
  region: RealisteRegion;
  currency: RealisteCurrency;
  usdRate: number; // local currency units per 1 USD
  benchmarkCapRatePct: number;
  targetIrrPct: number;
  mapX: number;
  mapY: number;
}

export const REALISTE_17_MARKETS: RealisteMarket[] = [
  // Middle East (6)
  { country: 'UAE', city: 'Dubai', region: 'Middle East', currency: 'AED', usdRate: 3.67, benchmarkCapRatePct: 7.4, targetIrrPct: 18.6, mapX: 254, mapY: 78 },
  { country: 'Saudi Arabia', city: 'Riyadh', region: 'Middle East', currency: 'SAR', usdRate: 3.75, benchmarkCapRatePct: 7.8, targetIrrPct: 19.2, mapX: 244, mapY: 80 },
  { country: 'Qatar', city: 'Doha', region: 'Middle East', currency: 'QAR', usdRate: 3.64, benchmarkCapRatePct: 6.9, targetIrrPct: 16.4, mapX: 250, mapY: 76 },
  { country: 'Bahrain', city: 'Manama', region: 'Middle East', currency: 'BHD', usdRate: 0.377, benchmarkCapRatePct: 7.1, targetIrrPct: 15.8, mapX: 247, mapY: 74 },
  { country: 'Oman', city: 'Muscat', region: 'Middle East', currency: 'OMR', usdRate: 0.385, benchmarkCapRatePct: 7.2, targetIrrPct: 16.1, mapX: 258, mapY: 83 },
  { country: 'Kuwait', city: 'Kuwait City', region: 'Middle East', currency: 'KWD', usdRate: 0.307, benchmarkCapRatePct: 6.7, targetIrrPct: 15.2, mapX: 243, mapY: 71 },
  // Asia (8)
  { country: 'Singapore', city: 'Singapore', region: 'Asia', currency: 'SGD', usdRate: 1.34, benchmarkCapRatePct: 4.8, targetIrrPct: 13.4, mapX: 299, mapY: 102 },
  { country: 'Hong Kong', city: 'Hong Kong', region: 'Asia', currency: 'HKD', usdRate: 7.78, benchmarkCapRatePct: 4.5, targetIrrPct: 12.9, mapX: 314, mapY: 82 },
  { country: 'Japan', city: 'Tokyo', region: 'Asia', currency: 'JPY', usdRate: 152.0, benchmarkCapRatePct: 4.4, targetIrrPct: 12.6, mapX: 334, mapY: 66 },
  { country: 'South Korea', city: 'Seoul', region: 'Asia', currency: 'KRW', usdRate: 1385.0, benchmarkCapRatePct: 5.1, targetIrrPct: 14.1, mapX: 325, mapY: 65 },
  { country: 'Taiwan', city: 'Taipei', region: 'Asia', currency: 'TWD', usdRate: 32.3, benchmarkCapRatePct: 4.7, targetIrrPct: 13.2, mapX: 320, mapY: 78 },
  { country: 'Indonesia', city: 'Jakarta', region: 'Asia', currency: 'IDR', usdRate: 15850.0, benchmarkCapRatePct: 7.6, targetIrrPct: 17.8, mapX: 304, mapY: 110 },
  { country: 'Malaysia', city: 'Kuala Lumpur', region: 'Asia', currency: 'MYR', usdRate: 4.46, benchmarkCapRatePct: 6.1, targetIrrPct: 15.0, mapX: 296, mapY: 98 },
  { country: 'Thailand', city: 'Bangkok', region: 'Asia', currency: 'THB', usdRate: 34.5, benchmarkCapRatePct: 6.4, targetIrrPct: 15.6, mapX: 295, mapY: 89 },
  // Africa (3)
  { country: 'Egypt', city: 'Cairo', region: 'Africa', currency: 'EGP', usdRate: 49.5, benchmarkCapRatePct: 9.2, targetIrrPct: 21.4, mapX: 226, mapY: 74 },
  { country: 'Morocco', city: 'Casablanca', region: 'Africa', currency: 'MAD', usdRate: 9.9, benchmarkCapRatePct: 7.5, targetIrrPct: 16.9, mapX: 184, mapY: 72 },
  { country: 'Kenya', city: 'Nairobi', region: 'Africa', currency: 'KES', usdRate: 129.0, benchmarkCapRatePct: 8.8, targetIrrPct: 19.8, mapX: 230, mapY: 105 },
];

export type RealisteUserRole =
  | 'Developers'
  | 'Investors'
  | 'Family Offices'
  | 'Banks'
  | 'Lenders'
  | 'Brokers'
  | 'Government-Related Entities';

export type RealisteDeliverableType =
  | 'Feasibility Study'
  | 'Financial Model'
  | 'Credit Memo'
  | 'Investment Deck';

export const REALISTE_USER_ROLES: RealisteUserRole[] = [
  'Developers',
  'Investors',
  'Family Offices',
  'Banks',
  'Lenders',
  'Brokers',
  'Government-Related Entities',
];

export const REALISTE_DELIVERABLE_TYPES: RealisteDeliverableType[] = [
  'Feasibility Study',
  'Financial Model',
  'Credit Memo',
  'Investment Deck',
];

export interface RealisteOutputRequest {
  country: string;
  userRole: RealisteUserRole;
  deliverableType: RealisteDeliverableType;
  gfaSqm: number;
  leveragePct: number;
}

export interface RealisteOutputPackage {
  market: RealisteMarket;
  userRole: RealisteUserRole;
  deliverableType: RealisteDeliverableType;
  totalCapexLocal: number;
  projectedGdvLocal: number;
  annualNoiLocal: number;
  dscr: number;
  irrPct: number;
  formattedCapex: string;
  formattedGdv: string;
  formattedNoi: string;
  summary: string;
  deliverableHtml: string;
}

export function formatLocalCurrency(amount: number, currency: RealisteCurrency): string {
  const rounded = amount >= 1000 ? Math.round(amount) : Number(amount.toFixed(2));
  return `${currency} ${rounded.toLocaleString('en-US')}`;
}

export function generateRealisteOutput(req: RealisteOutputRequest): RealisteOutputPackage {
  const market =
    REALISTE_17_MARKETS.find((m) => m.country.toLowerCase() === req.country.toLowerCase()) ||
    REALISTE_17_MARKETS[0];

  const gfa = Math.max(1000, Number.isFinite(req.gfaSqm) ? req.gfaSqm : 18500);
  const leverage = Math.max(20, Math.min(80, Number.isFinite(req.leveragePct) ? req.leveragePct : 60));

  const baseCostUsdPerSqm =
    market.region === 'Asia' && (market.currency === 'SGD' || market.currency === 'HKD' || market.currency === 'JPY')
      ? 3100
      : market.region === 'Middle East'
      ? 2150
      : 1450;

  const totalCapexUsd = gfa * baseCostUsdPerSqm;
  const totalCapexLocal = Math.round(totalCapexUsd * market.usdRate);
  const devMargin = 1.24 + (market.benchmarkCapRatePct / 100);
  const projectedGdvLocal = Math.round(totalCapexLocal * devMargin);
  const annualNoiLocal = Math.round(projectedGdvLocal * (market.benchmarkCapRatePct / 100));

  const annualDebtService = Math.max(1, totalCapexLocal * (leverage / 100) * 0.082);
  const dscr = Number((annualNoiLocal / annualDebtService).toFixed(2));
  const irrPct = Number((market.targetIrrPct + (leverage - 55) * 0.06).toFixed(1));

  const formattedCapex = formatLocalCurrency(totalCapexLocal, market.currency);
  const formattedGdv = formatLocalCurrency(projectedGdvLocal, market.currency);
  const formattedNoi = formatLocalCurrency(annualNoiLocal, market.currency);

  const summary = `${req.deliverableType} prepared for ${req.userRole} in ${market.city}, ${market.country} (${market.currency}) across ${gfa.toLocaleString('en-US')} sqm GFA · DSCR ${dscr}x · Target IRR ${irrPct}%.`;

  const deliverableHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Realiste · ${req.deliverableType} (${market.country} · ${market.currency})</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 p-6 font-sans antialiased">
  <div class="max-w-3xl mx-auto rounded-2xl border border-cyan-400/30 bg-slate-900/85 p-6 space-y-5">
    <div class="flex items-center justify-between border-b border-slate-800 pb-4">
      <div>
        <div class="text-xs uppercase tracking-widest text-cyan-300 font-semibold">realiste.ai · 17-Country Real Estate OS</div>
        <h1 class="text-2xl font-bold mt-1">${req.deliverableType}: ${market.city}, ${market.country}</h1>
        <p class="text-xs text-slate-400 mt-1">Prepared for ${req.userRole} · Local Currency: ${market.currency}</p>
      </div>
      <div class="text-right font-mono text-xs text-emerald-300">
        <div>Cap Rate: ${market.benchmarkCapRatePct}%</div>
        <div>IRR: ${irrPct}% · DSCR: ${dscr}x</div>
      </div>
    </div>
    <div class="grid grid-cols-3 gap-3">
      <div class="rounded-xl bg-slate-950 border border-slate-800 p-3">
        <div class="text-xs text-slate-400">Total CAPEX (${market.currency})</div>
        <div class="text-lg font-bold font-mono text-white mt-0.5">${formattedCapex}</div>
      </div>
      <div class="rounded-xl bg-slate-950 border border-slate-800 p-3">
        <div class="text-xs text-slate-400">Projected GDV (${market.currency})</div>
        <div class="text-lg font-bold font-mono text-emerald-300 mt-0.5">${formattedGdv}</div>
      </div>
      <div class="rounded-xl bg-slate-950 border border-slate-800 p-3">
        <div class="text-xs text-slate-400">Stabilized NOI / Yr</div>
        <div class="text-lg font-bold font-mono text-cyan-300 mt-0.5">${formattedNoi}</div>
      </div>
    </div>
    <div class="rounded-xl bg-slate-950/75 border border-slate-800 p-4 text-sm text-slate-200 leading-relaxed">
      ${summary} Underwriting incorporates ${leverage}% senior debt sizing, local absorption comps across ${market.region}, and automated sensitivity shocks.
    </div>
  </div>
</body>
</html>`;

  return {
    market,
    userRole: req.userRole,
    deliverableType: req.deliverableType,
    totalCapexLocal,
    projectedGdvLocal,
    annualNoiLocal,
    dscr,
    irrPct,
    formattedCapex,
    formattedGdv,
    formattedNoi,
    summary,
    deliverableHtml,
  };
}

// ============================================================================
// REALISTIC AI (realisticai.io) — Photorealistic Image & Video Media Studio
// ============================================================================

export type RealisticModelId =
  | 'seedream-5.5'
  | 'flux-3'
  | 'gpt-image-2.6'
  | 'minimax-h3'
  | 'seedance-2.5'
  | 'kling-v3'
  | 'veo-3.1';

export type RealisticToolMode = 'Generate' | 'Edit' | 'Upscale' | 'Restore';

export interface RealisticModelSpec {
  id: RealisticModelId;
  name: string;
  modality: 'Image' | 'Video';
  specialty: string;
  maxResolution: string;
}

export const REALISTIC_MEDIA_MODELS: RealisticModelSpec[] = [
  { id: 'seedream-5.5', name: 'Seedream 5.5', modality: 'Image', specialty: 'Editorial photorealism & lighting physics', maxResolution: '4K RAW' },
  { id: 'flux-3', name: 'Flux 3', modality: 'Image', specialty: 'Architectural typography & crisp micro-detail', maxResolution: '4K HDR' },
  { id: 'gpt-image-2.6', name: 'GPT Image 2.6', modality: 'Image', specialty: 'Instruction-accurate editing & compositing', maxResolution: '4096×4096' },
  { id: 'minimax-h3', name: 'MiniMax H3', modality: 'Video', specialty: 'High-coherence human & cinematic motion', maxResolution: '1080p · 60fps' },
  { id: 'seedance-2.5', name: 'Seedance 2.5', modality: 'Video', specialty: 'Fluid choreography & camera-path control', maxResolution: '2K · 48fps' },
  { id: 'kling-v3', name: 'Kling V3', modality: 'Video', specialty: 'Long-take physics & dynamic reflections', maxResolution: '4K · 30fps' },
  { id: 'veo-3.1', name: 'Veo 3.1', modality: 'Video', specialty: 'Cinema-grade photorealism & audio-sync motion', maxResolution: '4K Cinema' },
];

export const REALISTIC_TOOL_MODES: RealisticToolMode[] = [
  'Generate',
  'Edit',
  'Upscale',
  'Restore',
];

export interface RealisticPipelineSpec {
  model: RealisticModelSpec;
  mode: RealisticToolMode;
  aspectRatio: string;
  prompt: string;
  estimatedRenderSec: number;
  pipelineCommand: string;
  deliverableHtml: string;
}

export function buildRealisticMediaSpec(input: {
  modelId: RealisticModelId;
  mode: RealisticToolMode;
  aspectRatio: string;
  prompt: string;
}): RealisticPipelineSpec {
  const model =
    REALISTIC_MEDIA_MODELS.find((m) => m.id === input.modelId) || REALISTIC_MEDIA_MODELS[0];
  const promptText =
    input.prompt.trim() ||
    'Architectural dusk waterfront tower in Dubai Marina with wet travertine reflections, 35mm anamorphic lens';
  const estimatedRenderSec = model.modality === 'Video' ? (input.mode === 'Upscale' ? 28 : 42) : 6;
  const pipelineCommand = `[realisticai.io] model="${model.name}" mode="${input.mode}" aspect="${input.aspectRatio}" maxRes="${model.maxResolution}"`;

  const deliverableHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Realistic AI · ${model.name} (${input.mode})</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 p-6 font-sans antialiased">
  <div class="max-w-3xl mx-auto rounded-2xl border border-rose-400/30 bg-slate-900/85 p-6 space-y-5">
    <div class="flex items-center justify-between border-b border-slate-800 pb-4">
      <div>
        <div class="text-xs uppercase tracking-widest text-rose-300 font-semibold">realisticai.io · Realistic Media Tools</div>
        <h1 class="text-2xl font-bold mt-1">${model.name} · ${input.mode} Pipeline</h1>
      </div>
      <div class="text-right font-mono text-xs text-cyan-300">
        <div>${model.modality} · ${model.maxResolution}</div>
        <div>Est. Render: ${estimatedRenderSec}s · ${input.aspectRatio}</div>
      </div>
    </div>
    <div class="rounded-xl bg-slate-950 border border-slate-800 p-4">
      <div class="text-xs text-slate-400 mb-1">Active Creative Direction Prompt</div>
      <div class="text-sm text-slate-100 font-medium">${promptText.replace(/</g, '&lt;')}</div>
    </div>
    <div class="grid grid-cols-2 gap-3 text-xs">
      <div class="rounded-xl bg-slate-950 border border-slate-800 p-3">
        <div class="text-slate-400">Model Specialty</div>
        <div class="text-slate-100 font-medium mt-1">${model.specialty}</div>
      </div>
      <div class="rounded-xl bg-slate-950 border border-slate-800 p-3">
        <div class="text-slate-400">Pipeline Dispatch</div>
        <div class="text-emerald-300 font-mono mt-1 truncate">${pipelineCommand}</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  return {
    model,
    mode: input.mode,
    aspectRatio: input.aspectRatio,
    prompt: promptText,
    estimatedRenderSec,
    pipelineCommand,
    deliverableHtml,
  };
}
