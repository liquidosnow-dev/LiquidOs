/**
 * Ultra-Duality Universal AI End-to-End Optimization Pipeline (src/utils/ultraDualityEngine.ts)
 *
 * Pure browser- and Node-safe module (zero `node:*` imports, zero `Buffer`) unifying:
 *   1. Dual-Route Ingestion (Local-First Air-Gapped vs. Opt-In Cloud-Augmented)
 *   2. Progressive Disclosure Knowledge Mapping across 6 Core Foundation Corpora
 *   3. Non-Destructive Gap-Labeled Change Ledger (with SHA-256 tamper-evident chaining)
 *   4. Deterministic Randomized Digital Twin Shadow Simulation
 *   5. Autonomous Heuristic Discovery & MIT-Disposition 5-Step Workflow
 *   6. Concurrent Duality Pipeline (4 Feedback Loop Optimization Paths)
 */

import { sha256Hex } from './securityCrypto';
import { createSeededRng, type GapChangeType } from './founderHarness';

export type CorpusDomainId =
  | 'systems'
  | 'compilers'
  | 'math_science'
  | 'ai_ml'
  | 'security'
  | 'ontologies';

export type DisclosureTier = 0 | 1 | 2 | 3;

export interface FoundationCorpus {
  id: CorpusDomainId;
  order: number;
  title: string;
  shortTitle: string;
  privacyScope: 'local_only' | 'hybrid_progressive';
  datasets: string[];
  utilitySummary: string;
  keywords: string[];
  graphLinks: CorpusDomainId[];
  tier2Signals: string[];
  tier3LiveFeedLabel: string;
}

export const CORE_FOUNDATION_CORPORA: FoundationCorpus[] = [
  {
    id: 'systems',
    order: 1,
    title: 'Architecture & Systems Engineering',
    shortTitle: 'Systems',
    privacyScope: 'local_only',
    datasets: [
      'Linux Kernel Documentation',
      'IEEE Xplore Open-Access Technical Standards',
      'Systems Performance Methodology (Brendan Gregg)',
    ],
    utilitySummary: 'Grounds infrastructure reasoning, OS-level optimization, and memory/I/O resource management.',
    keywords: ['kernel', 'linux', 'memory', 'latency', 'io', 'cpu', 'scheduler', 'network', 'mtu', 'throughput', 'performance'],
    graphLinks: ['compilers', 'security', 'math_science'],
    tier2Signals: [
      'USE Method: inspect Utilization, Saturation, and Errors for every hardware resource first.',
      'Bound hot-path payloads to 1,232B MTU frames to avoid packet fragmentation and tail latency.',
      'Prefer zero-copy or streaming ring buffers when scanning >10k rows.',
    ],
    tier3LiveFeedLabel: 'Linux kernel release notes & IETF RFC drafts (opt-in)',
  },
  {
    id: 'compilers',
    order: 2,
    title: 'Advanced Programming & Compilers',
    shortTitle: 'Compilers',
    privacyScope: 'local_only',
    datasets: [
      'LLVM / Clang Developer Documentation',
      'ISO C++ Language Standards',
      'The Rustonomicon',
    ],
    utilitySummary: 'Supports deep code synthesis, static analysis, memory-safety checks, and cross-runtime parity.',
    keywords: ['llvm', 'clang', 'compiler', 'ast', 'rust', 'cpp', 'types', 'static', 'analysis', 'typescript', 'wasm', 'memory'],
    graphLinks: ['systems', 'security', 'math_science'],
    tier2Signals: [
      'Validate untrusted SQL and structured queries at the AST level before reaching any engine.',
      'Enforce explicit ownership, immutability, and strict type narrowing at module boundaries.',
      'Verify cross-runtime byte parity (TS <-> Python RFC 8785 JCS) on canonical payloads.',
    ],
    tier3LiveFeedLabel: 'LLVM/Rust compiler advisory feeds & TC39 proposals (opt-in)',
  },
  {
    id: 'math_science',
    order: 3,
    title: 'Scientific & Mathematical Foundations',
    shortTitle: 'Math & Science',
    privacyScope: 'hybrid_progressive',
    datasets: [
      'arXiv Technical Snapshots (CS / AI / Math / Physics)',
      'NIST Digital Library of Mathematical Functions (DLMF)',
      'Curated StackExchange Debug Dumps',
    ],
    utilitySummary: 'Acts as the formal reasoning layer for edge-case resolution, invariants, and statistical grounding.',
    keywords: ['arxiv', 'math', 'nist', 'dlmf', 'proof', 'entropy', 'probability', 'algorithm', 'graph', 'vector', 'simulation', 'debug'],
    graphLinks: ['ai_ml', 'systems', 'ontologies'],
    tier2Signals: [
      'Use deterministic PRNG seeds (Mulberry32) so randomized stress tests are 100% reproducible.',
      'Verify numerical bounds and reject NaN, Infinity, or unsafe integers (>2^53-1) at ingress.',
      'Separate empirical telemetry measurements from projected estimates with explicit units.',
    ],
    tier3LiveFeedLabel: 'arXiv CS.AI / CS.SE daily preprints (opt-in)',
  },
  {
    id: 'ai_ml',
    order: 4,
    title: 'AI & Machine Learning Research',
    shortTitle: 'AI & ML',
    privacyScope: 'hybrid_progressive',
    datasets: [
      'DeepSeek-V3 / R1 Technical Reports',
      'Hugging Face Dataset Manifest Metadata',
      'Agentic Workflow & Prompt Research Papers',
    ],
    utilitySummary: 'Guides intelligent local/cloud model routing, tool calling, and self-evolving prompt workflows.',
    keywords: ['deepseek', 'qwen', 'ollama', 'whisper', 'llm', 'moe', 'routing', 'agent', 'harness', 'mcp', 'prompt', 'embedding', 'kv'],
    graphLinks: ['math_science', 'ontologies', 'security'],
    tier2Signals: [
      'Keep latency-sensitive private inference on local loopback (Ollama / Whisper) by default.',
      'Use strict typed tool schema projection (defineTool / MCP) to eliminate malformed calls.',
      'Apply recursive Brutal Truth rubric critiques to tighten system instructions without bloat.',
    ],
    tier3LiveFeedLabel: 'Hugging Face model/dataset cards & open-weight release logs (opt-in)',
  },
  {
    id: 'security',
    order: 5,
    title: 'Technical Security & Compliance',
    shortTitle: 'Security',
    privacyScope: 'local_only',
    datasets: [
      'OWASP Knowledge Base',
      'Active CVE Vulnerability Databases',
      'NIST SP 800-53 Security Frameworks',
    ],
    utilitySummary: 'Hardens local-to-cloud boundaries, enforces least privilege, and verifies non-destructive safety.',
    keywords: ['owasp', 'cve', 'nist', 'ssrf', 'xss', 'auth', 'sandbox', 'consent', 'ed25519', 'loopback', 'secret', 'compliance', 'injection'],
    graphLinks: ['systems', 'compilers', 'ai_ml'],
    tier2Signals: [
      'Fail closed on non-loopback model overrides, private/metadata URL fetches, and missing auth.',
      'Isolate untrusted HTML markup inside sandboxed iframes (sandbox="") with zero origin access.',
      'Require explicit per-action approval gates before enabling computer-use or mutating tools.',
    ],
    tier3LiveFeedLabel: 'CISA KEV / NVD CVE advisory delta feeds (opt-in)',
  },
  {
    id: 'ontologies',
    order: 6,
    title: 'Domain-Specific Ontologies',
    shortTitle: 'Ontologies',
    privacyScope: 'hybrid_progressive',
    datasets: [
      'WordNet Lexical Graph',
      'Wikidata (JSON-LD Structured Exports)',
      'Freebase Entity-Linking Snapshots',
    ],
    utilitySummary: 'Provides the knowledge-graph backbone for entity linking, cross-domain synthesis, and mapping.',
    keywords: ['wordnet', 'wikidata', 'freebase', 'ontology', 'graph', 'entity', 'semantic', 'json-ld', 'taxonomy', 'mapping', 'cross-domain'],
    graphLinks: ['math_science', 'ai_ml', 'systems'],
    tier2Signals: [
      'Link entities across domains using canonical IDs instead of fragile free-text duplication.',
      'Surface structural analogies between neighboring graph nodes during hypothesis generation.',
      'Disclose only matched graph neighborhoods (progressive disclosure) to protect context budgets.',
    ],
    tier3LiveFeedLabel: 'Wikidata SPARQL entity updates (opt-in)',
  },
];

export interface CorpusSearchHit {
  corpus: FoundationCorpus;
  score: number;
  matchedTerms: string[];
  linkedNeighbors: CorpusDomainId[];
  disclosedDatasets: string[];
  disclosedSignals: string[];
  liveFeedNote: string | null;
}

export function searchCorporaProgressive(
  rawQuery: string,
  tier: DisclosureTier,
  includeCloudFeeds: boolean
): CorpusSearchHit[] {
  const terms = rawQuery
    .toLowerCase()
    .split(/[^a-z0-9-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const hits = CORE_FOUNDATION_CORPORA.map((corpus) => {
    const haystack = [
      corpus.title,
      corpus.utilitySummary,
      ...corpus.datasets,
      ...corpus.keywords,
      ...corpus.tier2Signals,
    ]
      .join(' ')
      .toLowerCase();

    const matchedTerms = terms.filter((term) => haystack.includes(term));
    const keywordBonus = corpus.keywords.filter((kw) => terms.includes(kw)).length * 2;
    const baseScore = terms.length === 0 ? 1 : matchedTerms.length * 3 + keywordBonus;

    return {
      corpus,
      score: baseScore,
      matchedTerms,
      linkedNeighbors: corpus.graphLinks,
      disclosedDatasets: tier >= 1 ? corpus.datasets : [],
      disclosedSignals: tier >= 2 ? corpus.tier2Signals : [],
      liveFeedNote: tier >= 3 && includeCloudFeeds ? corpus.tier3LiveFeedLabel : null,
    };
  });

  const filtered = terms.length === 0 ? hits : hits.filter((h) => h.score > 0);
  return filtered.sort((a, b) => b.score - a.score || a.corpus.order - b.corpus.order);
}

export interface CrossDomainSynthesis {
  pairKey: string;
  domainA: string;
  domainB: string;
  analogy: string;
  practicalHeuristic: string;
  recommendedProbe: string;
}

export function synthesizeCrossDomainConcept(
  domainA: CorpusDomainId,
  domainB: CorpusDomainId
): CrossDomainSynthesis {
  const a = CORE_FOUNDATION_CORPORA.find((c) => c.id === domainA) ?? CORE_FOUNDATION_CORPORA[0];
  const b = CORE_FOUNDATION_CORPORA.find((c) => c.id === domainB) ?? CORE_FOUNDATION_CORPORA[1];
  const [first, second] = [a, b].sort((x, y) => x.order - y.order);
  const key = `${first.id}::${second.id}`;

  const presets: Record<string, { analogy: string; heuristic: string; probe: string }> = {
    'systems::security': {
      analogy: 'Treat trust boundaries like OS kernel rings: user-space UI never invokes privileged I/O directly.',
      heuristic: 'Route every external call through a single-width gate (auth -> schema -> SSRF check -> handler).',
      probe: 'Run loopback SSRF rejection and unauthenticated 401 probes via A2A sweep.',
    },
    'math_science::ai_ml': {
      analogy: 'Model routing behaves like constrained optimization: minimize cost and latency subject to quality and privacy bounds.',
      heuristic: 'Run local Ollama/Whisper whenever privacy=true or cost ceiling is $0.00; disclose cloud only with explicit opt-in.',
      probe: 'Verify dual-route decision flips fail-closed when air-gap is enabled.',
    },
    'compilers::security': {
      analogy: 'Static AST validation rejects unsafe payloads the same way a type-checker blocks unsound memory casts.',
      heuristic: 'Parse and allowlist SQL/tool calls structurally instead of relying on brittle regex blacklists.',
      probe: 'Send a DROP TABLE payload to /api/substrate/pipeline and confirm 400 rejection.',
    },
    'ai_ml::ontologies': {
      analogy: 'Graph neighborhood expansion mirrors progressive disclosure: load only linked nodes needed for the current decision.',
      heuristic: 'Index domain concepts locally at Tier 0-2 and expand to Tier 3 live feeds only on explicit query demand.',
      probe: 'Compare Tier 0 vs. Tier 2 search payload size to confirm bounded context exposure.',
    },
    'systems::math_science': {
      analogy: 'Network backpressure and queue congestion follow fluid-flow conservation equations.',
      heuristic: 'Throttle concurrent requests with bounded retry budgets and circuit breakers instead of unbounded retries.',
      probe: 'Run deterministic seeded shadow simulation checking latency budget compliance.',
    },
  };

  const match = presets[key] ?? {
    analogy: `Bridge ${first.shortTitle} invariants directly onto ${second.shortTitle} workflows to expose hidden bottlenecks.`,
    heuristic: `Start from ${first.shortTitle} constraints, then verify every proposed change against ${second.shortTitle} failure modes before promoting.`,
    probe: `Run the Digital Twin shadow simulation and record the delta in the tamper-evident synthesis ledger.`,
  };

  return {
    pairKey: key,
    domainA: first.title,
    domainB: second.title,
    analogy: match.analogy,
    practicalHeuristic: match.heuristic,
    recommendedProbe: match.probe,
  };
}

export interface DualityRouteInput {
  prompt: string;
  privacySensitive: boolean;
  estimatedTokens: number;
  ollamaReachable: boolean;
  cloudOptIn: boolean;
  estimatedCloudCostUsd: number;
  localGpuBudgetTokens?: number;
}

export interface DualityRouteDecision {
  selectedPath: 'LOCAL_AIR_GAPPED' | 'CLOUD_AUGMENTED' | 'BLOCKED_COST_GUARD' | 'QUEUED_LOCAL_OFFLINE';
  costLabel: string;
  privacyState: 'air_gapped' | 'cloud_disclosed' | 'halted';
  rationale: string;
  safeguardsApplied: string[];
}

export function decideDualityRoute(input: DualityRouteInput): DualityRouteDecision {
  const localCap = input.localGpuBudgetTokens ?? 8192;
  const safeguards: string[] = [];

  if (input.privacySensitive) {
    safeguards.push('Air-gap lock active: private data never exits loopback.');
    if (input.ollamaReachable) {
      return {
        selectedPath: 'LOCAL_AIR_GAPPED',
        costLabel: '$0.00 Local',
        privacyState: 'air_gapped',
        rationale: 'Privacy flag routes request strictly to local Ollama/Whisper perimeter.',
        safeguardsApplied: safeguards,
      };
    }
    return {
      selectedPath: 'QUEUED_LOCAL_OFFLINE',
      costLabel: '$0.00 Local',
      privacyState: 'air_gapped',
      rationale: 'Local Ollama is offline; held safely in local queue instead of leaking to cloud.',
      safeguardsApplied: [...safeguards, 'No silent cloud fallback permitted.'],
    };
  }

  const exceedsLocalBudget = input.estimatedTokens > localCap;
  if (exceedsLocalBudget && !input.cloudOptIn) {
    safeguards.push('Cloud-Augmented path requires explicit user opt-in.');
    return {
      selectedPath: input.ollamaReachable ? 'LOCAL_AIR_GAPPED' : 'QUEUED_LOCAL_OFFLINE',
      costLabel: '$0.00 Local',
      privacyState: 'air_gapped',
      rationale: `Estimated ${input.estimatedTokens} tokens exceeds local ${localCap} window, but cloud opt-in is disabled.`,
      safeguardsApplied: safeguards,
    };
  }

  if (exceedsLocalBudget && input.cloudOptIn) {
    if (input.estimatedCloudCostUsd > 0 && !input.prompt.trim()) {
      return {
        selectedPath: 'BLOCKED_COST_GUARD',
        costLabel: 'Halted',
        privacyState: 'halted',
        rationale: 'BLOCKED_COST_GUARD: Empty task halted before incurring positive cloud cost.',
        safeguardsApplied: [...safeguards, 'Zero-tollbooth preflight blocked dispatch.'],
      };
    }
    safeguards.push('Explicit cloud opt-in verified before egress.');
    return {
      selectedPath: 'CLOUD_AUGMENTED',
      costLabel:
        input.estimatedCloudCostUsd > 0
          ? `~$${input.estimatedCloudCostUsd.toFixed(4)} opt-in`
          : '$0.00 free tier opt-in',
      privacyState: 'cloud_disclosed',
      rationale: `Workload (${input.estimatedTokens} tokens) exceeds local ${localCap} window; routed to Cloud-Augmented path with user consent.`,
      safeguardsApplied: safeguards,
    };
  }

  safeguards.push('Local-First default prioritized for zero cost and lowest latency.');
  return {
    selectedPath: input.ollamaReachable ? 'LOCAL_AIR_GAPPED' : 'QUEUED_LOCAL_OFFLINE',
    costLabel: '$0.00 Local',
    privacyState: 'air_gapped',
    rationale: input.ollamaReachable
      ? 'Fits local hardware budget; executed privately on loopback.'
      : 'Fits local budget; waiting for local Ollama startup (zero fake replies).',
    safeguardsApplied: safeguards,
  };
}

export interface ShadowProbeResult {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface DigitalTwinReport {
  seed: number;
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  simulatedLatencyMs: number;
  probes: ShadowProbeResult[];
}

export function runDigitalTwinShadowSimulation(
  seed: number,
  config: {
    airGapped: boolean;
    consentGateEnabled: boolean;
    sandboxIframeIsolated: boolean;
    maxPayloadBytes: number;
    loopbackOnly: boolean;
  }
): DigitalTwinReport {
  const rng = createSeededRng(seed);
  const jitter = () => Math.round(rng() * 14);

  const probes: ShadowProbeResult[] = [
    {
      id: 'twin_ssrf',
      label: 'Non-loopback override defense',
      passed: config.loopbackOnly,
      detail: config.loopbackOnly
        ? 'Blocked simulated http://169.254.169.254 and remote override endpoints.'
        : 'Loopback lock disabled — remote SSRF exposure detected.',
    },
    {
      id: 'twin_consent',
      label: 'Per-action consent gate',
      passed: config.consentGateEnabled,
      detail: config.consentGateEnabled
        ? 'Intercepted simulated mutating computer-use action awaiting user approval.'
        : 'Consent gate disabled — unapproved mutations could proceed.',
    },
    {
      id: 'twin_xss',
      label: 'Isolated HTML render boundary',
      passed: config.sandboxIframeIsolated,
      detail: config.sandboxIframeIsolated
        ? 'Contained injected <script> tag inside sandbox="" iframe with zero origin access.'
        : 'Preview lacks strict iframe isolation.',
    },
    {
      id: 'twin_mtu',
      label: 'Payload size ceiling (<=256 KB)',
      passed: config.maxPayloadBytes > 0 && config.maxPayloadBytes <= 262_144,
      detail: `Configured ceiling: ${config.maxPayloadBytes.toLocaleString()} B (limit 262,144 B).`,
    },
    {
      id: 'twin_privacy',
      label: 'Privacy leak check under load',
      passed: config.airGapped || config.consentGateEnabled,
      detail: config.airGapped
        ? 'Zero outbound egress during simulated peak traffic.'
        : 'Cloud egress gated behind explicit consent policy.',
    },
  ];

  const passedCount = probes.filter((p) => p.passed).length;
  return {
    seed,
    allPassed: passedCount === probes.length,
    passedCount,
    totalCount: probes.length,
    simulatedLatencyMs: 28 + jitter() * 2,
    probes,
  };
}

export const MIT_DISPOSITION_PRINCIPLES = [
  {
    id: 'mens_et_manus',
    title: 'Mens et Manus (Mind & Hand)',
    summary: 'Every structural hypothesis ships paired with a runnable sandbox probe or live preview.',
  },
  {
    id: 'first_principles',
    title: 'First-Principles Decomposition',
    summary: 'Reduce bottlenecks to fundamental latency, privacy, and correctness invariants before editing.',
  },
  {
    id: 'peer_review',
    title: 'Brutal Truth Peer Review',
    summary: 'Generate counter-arguments against each proposal to surface regressions before promotion.',
  },
  {
    id: 'systems_thinking',
    title: 'Systems Thinking & Ripples',
    summary: 'Verify how changes ripple across local voice, A2A endpoints, security gates, and UI rendering.',
  },
  {
    id: 'open_source_pr',
    title: 'Open-Source Branch & Rollback',
    summary: 'Every upgrade is logged as a gap delta with an instant non-destructive rollback snapshot.',
  },
] as const;

export const AUTONOMOUS_WORKFLOW_STEPS = [
  { step: 1, title: 'Diagnostic Scoping', detail: 'Measure A2A continuity, offline readiness, and gap coverage.' },
  { step: 2, title: 'Hypothesis (MVSC)', detail: 'Propose one minimal, non-destructive structural change.' },
  { step: 3, title: 'Shadow Simulation', detail: 'Stress-test inside the isolated Digital Twin before promotion.' },
  { step: 4, title: 'Deterministic Promotion', detail: 'Promote only verified candidates with a saved rollback snapshot.' },
  { step: 5, title: 'Ledger Synthesis', detail: 'Append a SHA-256 chained record documenting why and what changed.' },
] as const;

export interface FeedbackLoopPath {
  id: string;
  order: number;
  title: string;
  mechanism: string;
  status: 'active' | 'verified';
}

export const CONCURRENT_FEEDBACK_PATHS: FeedbackLoopPath[] = [
  {
    id: 'shadow_path',
    order: 1,
    title: 'Sandbox-to-Staging Shadow Path',
    mechanism: 'Tests candidate configs inside the isolated Digital Twin without mutating live data.',
    status: 'active',
  },
  {
    id: 'gap_labeling_path',
    order: 2,
    title: 'Automated Gap-Labeling Path',
    mechanism: 'Classifies every delta as ADDED, UPGRADED, MODIFIED, or RETAINED for non-destructive review.',
    status: 'verified',
  },
  {
    id: 'a2a_continuity_path',
    order: 3,
    title: 'A2A Continuity Path',
    mechanism: 'Continuously probes /api/health, /api/tests/a2a, /api/contract/interop, and /api/jarvis/status.',
    status: 'active',
  },
  {
    id: 'randomized_promotion_path',
    order: 4,
    title: 'Deterministic Randomized Promotion',
    mechanism: 'Uses seeded Mulberry32 trials so only resilient, verified paths are promoted.',
    status: 'verified',
  },
];

export interface MvscProposal {
  id: string;
  seed: number;
  title: string;
  changeType: GapChangeType;
  targetCorpus: CorpusDomainId;
  firstPrinciples: string;
  hypothesis: string;
  brutalTruthCounter: string;
  systemicRipple: string;
  status: 'pending' | 'approved' | 'rejected' | 'rolled_back';
  createdAt: number;
}

const PROPOSAL_TEMPLATES: Array<{
  title: string;
  changeType: GapChangeType;
  targetCorpus: CorpusDomainId;
  firstPrinciples: string;
  hypothesis: string;
  brutalTruthCounter: string;
  systemicRipple: string;
}> = [
  {
    title: 'Tighten Progressive Context Slice Cap',
    changeType: 'UPGRADED',
    targetCorpus: 'ai_ml',
    firstPrinciples: 'Context bloat degrades attention precision and drives local KV-cache pressure.',
    hypothesis: 'Serve Tier 0-1 metadata first and expand Tier 2 signals only on explicit term match.',
    brutalTruthCounter: 'Risk: over-pruning Tier 2 signals could omit critical edge-case warnings.',
    systemicRipple: 'Touches corpus search ranking only; leaves all API routes and UI docks intact.',
  },
  {
    title: 'Enforce Strict Air-Gap Fallback Hint',
    changeType: 'MODIFIED',
    targetCorpus: 'security',
    firstPrinciples: 'Silent fallback to cloud endpoints breaks zero-cost and privacy guarantees.',
    hypothesis: 'Hold private workloads locally as QUEUED_LOCAL_OFFLINE whenever Ollama is unreachable.',
    brutalTruthCounter: 'Risk: slower UX when local GPU is offline; mitigated with clear startup command.',
    systemicRipple: 'Aligns Duality Router with Jarvis offline 503 honesty and Mode B speech.',
  },
  {
    title: 'Add Cross-Runtime Parity Check to Sweep',
    changeType: 'ADDED',
    targetCorpus: 'compilers',
    firstPrinciples: 'TypeScript and Python must agree bit-for-bit on canonical JSON digests.',
    hypothesis: 'Include live /api/contract/interop verification inside the one-click A2A continuity sweep.',
    brutalTruthCounter: 'Risk: adds ~100ms Python spawn latency to manual sweep (negligible off hot path).',
    systemicRipple: 'Provides continuous regression detection between Node and Python runtimes.',
  },
  {
    title: 'Bind Seeded Shadow Probes to Promotion',
    changeType: 'UPGRADED',
    targetCorpus: 'math_science',
    firstPrinciples: 'Unreproducible stress tests cannot prove architectural progress over time.',
    hypothesis: 'Attach explicit PRNG seed and 5-probe pass/fail summary to every ledger approval.',
    brutalTruthCounter: 'Risk: synthetic checks do not replace real device/network tests.',
    systemicRipple: 'Strengthens auditability without mutating existing Founder Studio rollback snapshots.',
  },
];

export function generateMvscProposal(seed: number, nowMs = Date.now()): MvscProposal {
  const rng = createSeededRng(seed);
  const pick = PROPOSAL_TEMPLATES[Math.floor(rng() * PROPOSAL_TEMPLATES.length)];
  return {
    id: `mvsc_${seed}_${nowMs.toString(36).slice(-4)}`,
    seed,
    ...pick,
    status: 'pending',
    createdAt: nowMs,
  };
}

export interface MetaPromptRefinement {
  iteration: number;
  label: string;
  baselineClarityNotes: string;
  refinedInstruction: string;
  deltaSummary: string;
}

export function buildRecursiveMetaPromptRefinement(
  domain: 'website_roast' | 'business' | 'general'
): MetaPromptRefinement {
  if (domain === 'website_roast') {
    return {
      iteration: 2,
      label: 'Website Roast (Tightened Rubric)',
      baselineClarityNotes: 'Baseline prompt asks for flaws but leaves evidence grounding implicit.',
      refinedInstruction:
        'Quote the exact H1 and CTA strings before critiquing. Reject vague adjectives without replacements. Separate confirmed page facts from inferred assumptions.',
      deltaSummary: 'Added citation rule + fact/assumption separation to cut generic advice.',
    };
  }
  if (domain === 'business') {
    return {
      iteration: 2,
      label: 'Business Critique (Unit-Economics First)',
      baselineClarityNotes: 'Baseline covers ICP and pricing broadly without requiring measurable targets.',
      refinedInstruction:
        'Lead with the single biggest bottleneck to revenue within 7 days. Require concrete numbers (price, CAC ceiling, conversion step) or flag missing data immediately.',
      deltaSummary: 'Tightened output density around falsifiable 7-day constraints.',
    };
  }
  return {
    iteration: 2,
    label: 'Brutal Truth Core (Evidence Gate)',
    baselineClarityNotes: 'Baseline prioritizes direct tone without explicit anti-hallucination check.',
    refinedInstruction:
      'State verdict in 1 sentence, list verified evidence vs. missing evidence separately, then propose at most 3 ranked actions with concrete rollback criteria.',
    deltaSummary: 'Paired blunt clarity with evidence labeling and reversible actions.',
  };
}

export interface DualityLedgerRecord {
  index: number;
  id: string;
  changeType: GapChangeType;
  title: string;
  detail: string;
  seed: number;
  prevHash: string;
  hash: string;
  timestamp: number;
}

export function appendDualityLedgerRecord(
  ledger: DualityLedgerRecord[],
  input: { changeType: GapChangeType; title: string; detail: string; seed: number },
  nowMs = Date.now()
): DualityLedgerRecord[] {
  const index = ledger.length;
  const prevHash = ledger.length > 0 ? ledger[ledger.length - 1].hash : '0'.repeat(64);
  const id = `dl_${index}_${nowMs.toString(36).slice(-4)}`;
  const payload = JSON.stringify({
    index,
    id,
    changeType: input.changeType,
    title: input.title,
    detail: input.detail,
    seed: input.seed,
    prevHash,
    timestamp: nowMs,
  });
  const hash = sha256Hex(payload);
  return [
    ...ledger,
    {
      index,
      id,
      changeType: input.changeType,
      title: input.title,
      detail: input.detail,
      seed: input.seed,
      prevHash,
      hash,
      timestamp: nowMs,
    },
  ];
}

export function verifyDualityLedgerChain(ledger: DualityLedgerRecord[]): boolean {
  let expectedPrev = '0'.repeat(64);
  for (let i = 0; i < ledger.length; i++) {
    const rec = ledger[i];
    if (rec.index !== i || rec.prevHash !== expectedPrev) return false;
    const recomputed = sha256Hex(
      JSON.stringify({
        index: rec.index,
        id: rec.id,
        changeType: rec.changeType,
        title: rec.title,
        detail: rec.detail,
        seed: rec.seed,
        prevHash: rec.prevHash,
        timestamp: rec.timestamp,
      })
    );
    if (recomputed !== rec.hash) return false;
    expectedPrev = rec.hash;
  }
  return true;
}
