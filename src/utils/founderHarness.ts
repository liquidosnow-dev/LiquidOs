/**
 * Founder's Choice · DeepSeek Harness Plug-and-Play Engine (src/utils/founderHarness.ts)
 *
 * Pure browser- and Node-safe architecture reconstructing open-source subsystems from:
 *   - deepseek-ai/deepseek-harness (Cordis "everything is a plugin", dsh-tools, Creator Mode, cua-mcp)
 *   - DeepSeek-V4.1-Flash-1214 (open-weight computer-use action loop, MIT)
 *   - modelcontextprotocol/servers (MCP reference connectors)
 *   - pony-maggie/computer-use-for-deepseek & zavora-ai/computer-use-mcp (sandboxed CUA drivers)
 *   - Agent-S (GUI/OS agent task decomposition)
 *
 * Non-destructive directive:
 *   Existing working LiquidOS ONE subsystems are explicitly RETAINED or UPGRADED.
 *   Nothing is removed unless a verified replacement supersedes it with rollback support.
 */

export type GapChangeType = 'ADDED' | 'MODIFIED' | 'UPGRADED' | 'RETAINED';

export type PromotionStage = 'EXPLORE' | 'CANDIDATE' | 'VERIFIED' | 'PROMOTED';

export type BlendLayoutMode = 'overlay' | 'split' | 'focus';

export type ApprovalPolicy = 'strict' | 'balanced' | 'creator';

export interface HarnessGapEntry {
  id: string;
  area: string;
  changeType: GapChangeType;
  upstreamRepo: string;
  upstreamSubsystem: string;
  previousState: string;
  currentState: string;
  preservationRule: 'Non-destructive (preserved)' | 'Superseded with rollback path';
  pluginId?: string;
}

export interface ToolParameterSpec {
  name: string;
  type: 'string' | 'number' | 'boolean';
  required: boolean;
  description: string;
}

export interface HarnessPlugin {
  id: string;
  name: string;
  category: 'core' | 'tools' | 'computer_use' | 'mcp' | 'creator' | 'rendering';
  description: string;
  sourceRepo: string;
  enabled: boolean;
  requiresApproval: boolean;
  sandboxed: boolean;
  destructiveRisk: 'none' | 'guarded';
  latencyBudgetMs: number;
  parameters: ToolParameterSpec[];
  isCustom?: boolean;
  testHandler?: 'local_preview' | 'sandbox_js' | 'jarvis_status' | 'schema_echo';
}

export interface PathCandidateMetrics {
  activePluginCount: number;
  approvalGateCount: number;
  schemaBytes: number;
  estimatedLatencyMs: number;
  nonDestructivePct: number;
  compositeReadiness: number;
}

export interface RandomizedPathCandidate {
  id: string;
  seed: number;
  index: number;
  label: string;
  layoutMode: BlendLayoutMode;
  approvalPolicy: ApprovalPolicy;
  enabledPluginIds: string[];
  blendOpacity: number;
  stage: PromotionStage;
  gateIssues: string[];
  metrics: PathCandidateMetrics;
}

export interface PromotedConfigSnapshot {
  candidateId: string;
  label: string;
  seed: number;
  layoutMode: BlendLayoutMode;
  approvalPolicy: ApprovalPolicy;
  enabledPluginIds: string[];
  blendOpacity: number;
  promotedAt: number;
}

export interface IntuitiveNextAction {
  id: string;
  label: string;
  reason: string;
  actionType: 'verify' | 'promote' | 'rollback' | 'reroll' | 'enable_consent' | 'open_creator';
  targetId?: string;
}

export interface FounderHarnessState {
  version: 1;
  seed: number;
  layoutMode: BlendLayoutMode;
  approvalPolicy: ApprovalPolicy;
  blendOpacity: number;
  renderCode: string;
  plugins: HarnessPlugin[];
  candidates: RandomizedPathCandidate[];
  selectedCandidateId: string | null;
  promoted: PromotedConfigSnapshot | null;
  rollbackStack: PromotedConfigSnapshot[];
}

export const FOUNDER_HARNESS_STORAGE_KEY = 'liquidos_founder_harness_v1';

export const HARNESS_SOURCE_REPOS = [
  {
    name: 'deepseek-ai/deepseek-harness',
    url: 'https://github.com/deepseek-ai/deepseek-harness',
    focus: 'Cordis plugin runtime, dsh-tools defineTool/projectToolSchema, Creator Mode, cua-mcp',
  },
  {
    name: 'modelcontextprotocol/servers',
    url: 'https://github.com/modelcontextprotocol/servers',
    focus: 'Reference MCP tool/resource servers with standardized stdio/HTTP contracts',
  },
  {
    name: 'pony-maggie/computer-use-for-deepseek',
    url: 'https://github.com/pony-maggie/computer-use-for-deepseek',
    focus: 'Sandboxed Docker/desktop wrapper for DeepSeek computer-use action loops',
  },
  {
    name: 'zavora-ai/computer-use-mcp',
    url: 'https://github.com/zavora-ai/computer-use-mcp',
    focus: 'MCP server mapping explicit UI/screen actions behind OS permission gates',
  },
  {
    name: 'Agent-S (GUI/OS Agent Pattern)',
    url: 'https://github.com/simular-ai/Agent-S',
    focus: 'Hierarchical GUI task planning and step-by-step action grounding',
  },
] as const;

export const HARNESS_GAP_LEDGER: HarnessGapEntry[] = [
  {
    id: 'gap_cordis_bus',
    area: 'Plug-and-Play Plugin Registry',
    changeType: 'ADDED',
    upstreamRepo: 'deepseek-ai/deepseek-harness',
    upstreamSubsystem: 'Cordis plugin model (dsh-base)',
    previousState: 'Features lived inside fixed workspace tabs with static imports.',
    currentState: 'Hot-toggleable plugin registry where tool adapters, renderers, and approval gates mount cleanly at runtime.',
    preservationRule: 'Non-destructive (preserved)',
    pluginId: 'dsh_cordis_bus',
  },
  {
    id: 'gap_define_tool',
    area: 'Typed Tool Registry & Schema Projection',
    changeType: 'UPGRADED',
    upstreamRepo: 'deepseek-ai/deepseek-harness',
    upstreamSubsystem: '@deepseek-ai/dsh-tools (defineTool / projectToolSchema)',
    previousState: 'Backend tools existed in a static 22-tool catalog without live dynamic declaration.',
    currentState: 'Dynamic JSON Schema projection generates live OpenAI/DeepSeek/MCP declarations for built-in and Creator Mode plugins.',
    preservationRule: 'Non-destructive (preserved)',
    pluginId: 'dsh_tool_registry',
  },
  {
    id: 'gap_creator_mode',
    area: 'Creator Mode Live Plugin Authoring',
    changeType: 'ADDED',
    upstreamRepo: 'deepseek-ai/deepseek-harness',
    upstreamSubsystem: 'dsh-tool-cordis Creator Mode',
    previousState: 'Adding a new tool required editing TypeScript source files and rebuilding.',
    currentState: 'Create, mount, inspect schema, and test new plug-and-play tools directly inside the floating studio.',
    preservationRule: 'Non-destructive (preserved)',
    pluginId: 'dsh_creator_mode',
  },
  {
    id: 'gap_cua_mcp',
    area: 'Computer-Use Action Loop (cua-mcp)',
    changeType: 'ADDED',
    upstreamRepo: 'deepseek-ai/deepseek-harness',
    upstreamSubsystem: 'packages/computer-use & cua-mcp profile',
    previousState: 'No structured observe → decide → approve → act computer-use contract in the UI.',
    currentState: 'Explicit observe/click/type/scroll action contract with mandatory per-action consent gate and sandbox preview.',
    preservationRule: 'Non-destructive (preserved)',
    pluginId: 'dsh_cua_mcp',
  },
  {
    id: 'gap_cua_sandbox',
    area: 'Sandboxed Computer-Use Driver',
    changeType: 'ADDED',
    upstreamRepo: 'pony-maggie/computer-use-for-deepseek',
    upstreamSubsystem: 'Isolated driver + zavora-ai/computer-use-mcp',
    previousState: 'Host desktop execution was unmodeled in browser preview.',
    currentState: 'Strict default-off consent policy plus isolated iframe preview (sandbox="") separating untrusted markup from app origin.',
    preservationRule: 'Non-destructive (preserved)',
    pluginId: 'dsh_sandbox_policy',
  },
  {
    id: 'gap_float_blend',
    area: 'Floatable Live-Render Blend Studio',
    changeType: 'ADDED',
    upstreamRepo: 'deepseek-ai/deepseek-harness',
    upstreamSubsystem: 'Local Web UI / Floating Overlay Workflow',
    previousState: 'Editing and previewing required switching to the full-screen Split Workbench tab.',
    currentState: 'Draggable, resizable-width floating HUD with live HTML blend preview, opacity slider, and push-to-canvas action.',
    preservationRule: 'Non-destructive (preserved)',
    pluginId: 'dsh_live_blend',
  },
  {
    id: 'gap_mcp_bridge',
    area: 'MCP Client Connector Standard',
    changeType: 'UPGRADED',
    upstreamRepo: 'modelcontextprotocol/servers',
    upstreamSubsystem: 'dsh-mcp-client (mcp__<server>__<tool>)',
    previousState: 'Static /api/connectors catalog returned mock handoff tokens.',
    currentState: 'Unified MCP naming convention (mcp__<server>__<tool>) surfaced alongside live schema export and existing connector routes.',
    preservationRule: 'Non-destructive (preserved)',
    pluginId: 'mcp_connector_bridge',
  },
  {
    id: 'gap_rand_promotion',
    area: 'Seeded Randomization & Path Promotion',
    changeType: 'ADDED',
    upstreamRepo: 'LiquidOS ONE (Progressive Continuity)',
    upstreamSubsystem: 'Deterministic Mulberry32 + Gate-Checked Rollback',
    previousState: 'Single manual layout configuration without candidate exploration or rollback.',
    currentState: 'Seeded explorer generates 4 reproducible candidates progressing Explore → Candidate → Verified → Promoted with instant rollback.',
    preservationRule: 'Non-destructive (preserved)',
  },
  {
    id: 'gap_agent_planner',
    area: 'Intuitive Next-Action Planner',
    changeType: 'MODIFIED',
    upstreamRepo: 'simular-ai/Agent-S',
    upstreamSubsystem: 'Hierarchical GUI task decomposition',
    previousState: 'Operators manually chose which verification or setup step to run next.',
    currentState: 'Context-aware action strip recommends the top concrete next step (verify, consent gate, promote, or rollback) with one click.',
    preservationRule: 'Non-destructive (preserved)',
    pluginId: 'agent_s_planner',
  },
  {
    id: 'gap_jarvis_ollama',
    area: 'Local Loopback Ollama / Jarvis Brain',
    changeType: 'RETAINED',
    upstreamRepo: 'LiquidOS ONE',
    upstreamSubsystem: '/api/jarvis/status & /api/jarvis/critique',
    previousState: 'Loopback-only Ollama + Brutal Truth Engine + Mode B browser voice already verified.',
    currentState: 'Preserved untouched and wired directly as a plug-and-play diagnostic probe inside the floating studio.',
    preservationRule: 'Non-destructive (preserved)',
    pluginId: 'liquid_jarvis_local',
  },
  {
    id: 'gap_sandbox_exec',
    area: 'Isolated JS / Python / Math Sandboxes',
    changeType: 'RETAINED',
    upstreamRepo: 'LiquidOS ONE',
    upstreamSubsystem: '/api/tools/execute (node:vm & python3 -I)',
    previousState: 'Hardened server-side sandbox routes verified 22/22 E2E.',
    currentState: 'Preserved intact and connected as the live dry-run backend for the tool registry plugin.',
    preservationRule: 'Non-destructive (preserved)',
    pluginId: 'liquid_exec_sandbox',
  },
  {
    id: 'gap_control_plane',
    area: 'Control Plane, Substrate Ledger & Security Gates',
    changeType: 'RETAINED',
    upstreamRepo: 'LiquidOS ONE',
    upstreamSubsystem: 'Ed25519 receipts, 7-step edge boundary, SSRF guards',
    previousState: 'All 24 A2A tests, 7-step SQL guard, and SSRF protections live and verified.',
    currentState: 'Fully retained; zero destructive edits to security middleware, auth boundaries, or existing tabs.',
    preservationRule: 'Non-destructive (preserved)',
  },
];

export const DEFAULT_BLEND_SNIPPET = `<div style="font-family:system-ui,sans-serif;padding:20px;color:#e2e8f0;background:radial-gradient(circle at top right,#083344,#020617);min-height:100vh;box-sizing:border-box;">
  <div style="font-size:11px;letter-spacing:.08em;color:#67e8f9;text-transform:uppercase;margin-bottom:6px;">Founder's Choice Live Blend</div>
  <h1 style="margin:0 0 8px;font-size:22px;line-height:1.2;color:#f8fafc;">Plug-and-Play Harness Surface</h1>
  <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#cbd5e1;">Edit markup live on the left to blend visual changes side-by-side before pushing to the main workspace canvas.</p>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;">
    <div style="padding:12px;border:1px solid rgba(103,232,249,.25);border-radius:10px;background:rgba(15,23,42,.65);">
      <div style="font-size:11px;color:#94a3b8;">Plugin Bus</div>
      <div style="font-size:16px;font-weight:600;color:#f8fafc;margin-top:4px;">Cordis Pattern</div>
    </div>
    <div style="padding:12px;border:1px solid rgba(52,211,153,.25);border-radius:10px;background:rgba(15,23,42,.65);">
      <div style="font-size:11px;color:#94a3b8;">Safety Gate</div>
      <div style="font-size:16px;font-weight:600;color:#6ee7b7;margin-top:4px;">Consent First</div>
    </div>
  </div>
</div>`;

export function createInitialHarnessPlugins(): HarnessPlugin[] {
  return [
    {
      id: 'dsh_cordis_bus',
      name: 'Cordis Plugin Bus',
      category: 'core',
      description: 'Runtime mount/unmount registry mirroring DeepSeek Harness plugin composability.',
      sourceRepo: 'deepseek-ai/deepseek-harness',
      enabled: true,
      requiresApproval: false,
      sandboxed: true,
      destructiveRisk: 'none',
      latencyBudgetMs: 12,
      parameters: [
        { name: 'pluginId', type: 'string', required: true, description: 'Identifier of plugin to mount or unmount.' },
        { name: 'enabled', type: 'boolean', required: true, description: 'Target runtime state.' },
      ],
      testHandler: 'schema_echo',
    },
    {
      id: 'dsh_tool_registry',
      name: 'Typed Tool Registry',
      category: 'tools',
      description: 'Projects active plugins into validated JSON Schema tool declarations (defineTool pattern).',
      sourceRepo: 'deepseek-ai/deepseek-harness',
      enabled: true,
      requiresApproval: false,
      sandboxed: true,
      destructiveRisk: 'none',
      latencyBudgetMs: 18,
      parameters: [
        { name: 'toolName', type: 'string', required: true, description: 'Registered tool name to project.' },
      ],
      testHandler: 'schema_echo',
    },
    {
      id: 'dsh_live_blend',
      name: 'Live Render Blend',
      category: 'rendering',
      description: 'Isolated iframe live preview blending founder edits before pushing to main canvas.',
      sourceRepo: 'deepseek-ai/deepseek-harness',
      enabled: true,
      requiresApproval: false,
      sandboxed: true,
      destructiveRisk: 'none',
      latencyBudgetMs: 25,
      parameters: [
        { name: 'opacity', type: 'number', required: false, description: 'Floating surface blend opacity (0.7 to 1.0).' },
      ],
      testHandler: 'local_preview',
    },
    {
      id: 'dsh_sandbox_policy',
      name: 'Consent & Sandbox Policy',
      category: 'core',
      description: 'Blocks unapproved destructive or desktop actions before execution (fail-closed).',
      sourceRepo: 'pony-maggie/computer-use-for-deepseek',
      enabled: true,
      requiresApproval: true,
      sandboxed: true,
      destructiveRisk: 'none',
      latencyBudgetMs: 8,
      parameters: [
        { name: 'policy', type: 'string', required: true, description: 'strict, balanced, or creator.' },
      ],
      testHandler: 'schema_echo',
    },
    {
      id: 'dsh_cua_mcp',
      name: 'Computer-Use Action Loop',
      category: 'computer_use',
      description: 'Structured observe → click/type/scroll → verify loop modeled on cua-mcp (consent-gated).',
      sourceRepo: 'deepseek-ai/deepseek-harness',
      enabled: false,
      requiresApproval: true,
      sandboxed: true,
      destructiveRisk: 'guarded',
      latencyBudgetMs: 140,
      parameters: [
        { name: 'action', type: 'string', required: true, description: 'observe, click, type, or scroll.' },
        { name: 'approvedByUser', type: 'boolean', required: true, description: 'Explicit per-action consent flag.' },
      ],
      testHandler: 'schema_echo',
    },
    {
      id: 'dsh_creator_mode',
      name: 'Creator Mode Authoring',
      category: 'creator',
      description: 'Create and hot-mount custom tool plugins live without modifying source code.',
      sourceRepo: 'deepseek-ai/deepseek-harness',
      enabled: true,
      requiresApproval: true,
      sandboxed: true,
      destructiveRisk: 'none',
      latencyBudgetMs: 22,
      parameters: [
        { name: 'name', type: 'string', required: true, description: 'Display name for the new plugin.' },
        { name: 'description', type: 'string', required: true, description: 'Purpose shown in tool schema.' },
      ],
      testHandler: 'schema_echo',
    },
    {
      id: 'mcp_connector_bridge',
      name: 'MCP Tool Bridge',
      category: 'mcp',
      description: 'Standardized mcp__<server>__<tool> namespace projection for external MCP servers.',
      sourceRepo: 'modelcontextprotocol/servers',
      enabled: true,
      requiresApproval: true,
      sandboxed: true,
      destructiveRisk: 'none',
      latencyBudgetMs: 45,
      parameters: [
        { name: 'server', type: 'string', required: true, description: 'Target MCP server namespace.' },
        { name: 'tool', type: 'string', required: true, description: 'Tool name within server.' },
      ],
      testHandler: 'schema_echo',
    },
    {
      id: 'agent_s_planner',
      name: 'Intuitive Next-Step Planner',
      category: 'core',
      description: 'Deterministic next-action guidance decomposing harness promotion into safe steps.',
      sourceRepo: 'simular-ai/Agent-S',
      enabled: true,
      requiresApproval: false,
      sandboxed: true,
      destructiveRisk: 'none',
      latencyBudgetMs: 15,
      parameters: [
        { name: 'goal', type: 'string', required: false, description: 'Optional focus objective.' },
      ],
      testHandler: 'schema_echo',
    },
    {
      id: 'liquid_jarvis_local',
      name: 'Jarvis Local Readiness Probe',
      category: 'mcp',
      description: 'Queries existing loopback /api/jarvis/status without calling any paid cloud API.',
      sourceRepo: 'LiquidOS ONE',
      enabled: true,
      requiresApproval: false,
      sandboxed: true,
      destructiveRisk: 'none',
      latencyBudgetMs: 90,
      parameters: [],
      testHandler: 'jarvis_status',
    },
    {
      id: 'liquid_exec_sandbox',
      name: 'Isolated JS Sandbox Check',
      category: 'tools',
      description: 'Runs a read-only expression through the existing /api/tools/execute node:vm sandbox.',
      sourceRepo: 'LiquidOS ONE',
      enabled: true,
      requiresApproval: false,
      sandboxed: true,
      destructiveRisk: 'none',
      latencyBudgetMs: 65,
      parameters: [
        { name: 'code', type: 'string', required: true, description: 'Pure JS expression to evaluate.' },
      ],
      testHandler: 'sandbox_js',
    },
  ];
}

/** Deterministic Mulberry32 PRNG for reproducible candidate exploration. */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function projectToolSchema(plugin: HarnessPlugin) {
  const properties: Record<string, { type: string; description: string }> = {};
  const required: string[] = [];

  for (const param of plugin.parameters) {
    properties[param.name] = {
      type: param.type,
      description: param.description,
    };
    if (param.required) required.push(param.name);
  }

  return {
    type: 'function',
    function: {
      name:
        plugin.category === 'mcp'
          ? `mcp__liquidos__${plugin.id}`
          : plugin.id.replace(/[^a-zA-Z0-9_]/g, '_'),
      description: plugin.description,
      parameters: {
        type: 'object',
        properties,
        required,
        additionalProperties: false,
      },
    },
    metadata: {
      sourceRepo: plugin.sourceRepo,
      sandboxed: plugin.sandboxed,
      requiresApproval: plugin.requiresApproval,
      category: plugin.category,
    },
  };
}

export function projectAllEnabledSchemas(plugins: HarnessPlugin[]) {
  return plugins.filter((p) => p.enabled).map(projectToolSchema);
}

export function computeCandidateMetrics(
  plugins: HarnessPlugin[],
  enabledIds: string[],
  approvalPolicy: ApprovalPolicy
): PathCandidateMetrics {
  const enabledSet = new Set(enabledIds);
  const active = plugins.filter((p) => enabledSet.has(p.id));
  const activePluginCount = active.length;
  const approvalGateCount = active.filter((p) => p.requiresApproval).length;
  const schemaJson = JSON.stringify(projectAllEnabledSchemas(active));
  const schemaBytes = new TextEncoder().encode(schemaJson).length;
  const estimatedLatencyMs = active.reduce((sum, p) => sum + p.latencyBudgetMs, 0);
  const nonDestructiveCount = active.filter((p) => p.destructiveRisk === 'none' || p.requiresApproval).length;
  const nonDestructivePct =
    activePluginCount === 0 ? 100 : Math.round((nonDestructiveCount / activePluginCount) * 100);

  const policyBonus = approvalPolicy === 'strict' ? 8 : approvalPolicy === 'balanced' ? 5 : 2;
  const coverage = plugins.length > 0 ? (activePluginCount / plugins.length) * 60 : 0;
  const safety = (nonDestructivePct / 100) * 32;
  const compositeReadiness = Math.max(0, Math.min(100, Math.round(coverage + safety + policyBonus)));

  return {
    activePluginCount,
    approvalGateCount,
    schemaBytes,
    estimatedLatencyMs,
    nonDestructivePct,
    compositeReadiness,
  };
}

export function evaluateCandidateGates(
  candidate: Pick<RandomizedPathCandidate, 'enabledPluginIds' | 'approvalPolicy'>,
  plugins: HarnessPlugin[]
): string[] {
  const issues: string[] = [];
  const enabledSet = new Set(candidate.enabledPluginIds);
  const active = plugins.filter((p) => enabledSet.has(p.id));

  if (active.length === 0) {
    issues.push('Enable at least one plug-and-play module before verifying.');
  }
  if (!enabledSet.has('dsh_sandbox_policy')) {
    issues.push('Consent & Sandbox Policy must remain enabled for non-destructive execution.');
  }
  const hasCua = enabledSet.has('dsh_cua_mcp');
  if (hasCua && candidate.approvalPolicy === 'creator') {
    issues.push('Computer-Use Action Loop requires strict or balanced approval policy.');
  }
  return issues;
}

const CANDIDATE_LABELS = [
  'Balanced Harness Blend',
  'Strict Consent Shell',
  'Fast Live-Edit Loop',
  'Extended MCP + CUA Sandbox',
] as const;

export function generateRandomizedPathCandidates(
  seed: number,
  plugins: HarnessPlugin[]
): RandomizedPathCandidate[] {
  const rng = createSeededRng(seed);
  const layouts: BlendLayoutMode[] = ['overlay', 'split', 'focus'];
  const policies: ApprovalPolicy[] = ['strict', 'balanced', 'creator'];

  return CANDIDATE_LABELS.map((label, index) => {
    const layoutMode = layouts[Math.floor(rng() * layouts.length)];
    const approvalPolicy = index === 1 ? 'strict' : policies[Math.floor(rng() * policies.length)];
    const blendOpacity = Number((0.86 + rng() * 0.12).toFixed(2));

    const enabledPluginIds = plugins
      .filter((plugin) => {
        if (plugin.id === 'dsh_cordis_bus' || plugin.id === 'dsh_live_blend') return true;
        if (plugin.id === 'dsh_sandbox_policy') return index !== 2 || rng() > 0.25;
        if (plugin.id === 'dsh_cua_mcp') return index === 3 || rng() > 0.55;
        return rng() > 0.28;
      })
      .map((p) => p.id);

    const uniqueIds = Array.from(new Set(enabledPluginIds));
    const gateIssues = evaluateCandidateGates({ enabledPluginIds: uniqueIds, approvalPolicy }, plugins);
    const metrics = computeCandidateMetrics(plugins, uniqueIds, approvalPolicy);

    return {
      id: `cand_${seed}_${index}`,
      seed,
      index,
      label,
      layoutMode,
      approvalPolicy,
      enabledPluginIds: uniqueIds,
      blendOpacity,
      stage: gateIssues.length === 0 ? 'CANDIDATE' : 'EXPLORE',
      gateIssues,
      metrics,
    };
  });
}

export function verifyPathCandidate(
  state: FounderHarnessState,
  candidateId: string
): FounderHarnessState {
  const nextCandidates = state.candidates.map((cand) => {
    if (cand.id !== candidateId) return cand;
    const gateIssues = evaluateCandidateGates(cand, state.plugins);
    const metrics = computeCandidateMetrics(state.plugins, cand.enabledPluginIds, cand.approvalPolicy);
    return {
      ...cand,
      gateIssues,
      metrics,
      stage: gateIssues.length === 0 ? ('VERIFIED' as PromotionStage) : ('EXPLORE' as PromotionStage),
    };
  });

  return {
    ...state,
    candidates: nextCandidates,
    selectedCandidateId: candidateId,
  };
}

export function promotePathCandidate(
  state: FounderHarnessState,
  candidateId: string,
  nowMs = Date.now()
): { ok: boolean; state: FounderHarnessState; reason?: string } {
  const target = state.candidates.find((c) => c.id === candidateId);
  if (!target) {
    return { ok: false, state, reason: 'Candidate not found.' };
  }
  const gateIssues = evaluateCandidateGates(target, state.plugins);
  if (gateIssues.length > 0) {
    return { ok: false, state, reason: gateIssues[0] };
  }
  if (target.stage !== 'VERIFIED' && target.stage !== 'PROMOTED') {
    return { ok: false, state, reason: 'Verify the candidate gates before promoting.' };
  }

  const nextRollback = state.promoted
    ? [state.promoted, ...state.rollbackStack].slice(0, 8)
    : state.rollbackStack;

  const promotedSnapshot: PromotedConfigSnapshot = {
    candidateId: target.id,
    label: target.label,
    seed: target.seed,
    layoutMode: target.layoutMode,
    approvalPolicy: target.approvalPolicy,
    enabledPluginIds: [...target.enabledPluginIds],
    blendOpacity: target.blendOpacity,
    promotedAt: nowMs,
  };

  const enabledSet = new Set(target.enabledPluginIds);
  const nextPlugins = state.plugins.map((p) => ({
    ...p,
    enabled: enabledSet.has(p.id),
  }));
  const nextCandidates = state.candidates.map((c) =>
    c.id === target.id
      ? { ...c, stage: 'PROMOTED' as PromotionStage }
      : c.stage === 'PROMOTED'
        ? { ...c, stage: 'VERIFIED' as PromotionStage }
        : c
  );

  return {
    ok: true,
    state: {
      ...state,
      layoutMode: target.layoutMode,
      approvalPolicy: target.approvalPolicy,
      blendOpacity: target.blendOpacity,
      plugins: nextPlugins,
      candidates: nextCandidates,
      selectedCandidateId: target.id,
      promoted: promotedSnapshot,
      rollbackStack: nextRollback,
    },
  };
}

export function rollbackPromotedPath(state: FounderHarnessState): FounderHarnessState {
  if (state.rollbackStack.length === 0) return state;
  const [previous, ...rest] = state.rollbackStack;
  const enabledSet = new Set(previous.enabledPluginIds);
  return {
    ...state,
    layoutMode: previous.layoutMode,
    approvalPolicy: previous.approvalPolicy,
    blendOpacity: previous.blendOpacity,
    plugins: state.plugins.map((p) => ({
      ...p,
      enabled: enabledSet.has(p.id),
    })),
    promoted: previous,
    rollbackStack: rest,
  };
}

export function computeIntuitiveNextActions(state: FounderHarnessState): IntuitiveNextAction[] {
  const actions: IntuitiveNextAction[] = [];
  const sandboxOn = state.plugins.some((p) => p.id === 'dsh_sandbox_policy' && p.enabled);
  if (!sandboxOn) {
    actions.push({
      id: 'act_restore_sandbox',
      label: 'Enable Consent Gate',
      reason: 'Safety policy is off; re-enable it before running computer-use tools.',
      actionType: 'enable_consent',
    });
  }

  const verified = state.candidates.find((c) => c.stage === 'VERIFIED');
  const candidate = state.candidates.find((c) => c.stage === 'CANDIDATE');

  if (verified) {
    actions.push({
      id: `act_promote_${verified.id}`,
      label: `Promote "${verified.label}"`,
      reason: `Passed all gates (${verified.metrics.activePluginCount} plugins, ${verified.metrics.nonDestructivePct}% safe).`,
      actionType: 'promote',
      targetId: verified.id,
    });
  } else if (candidate) {
    actions.push({
      id: `act_verify_${candidate.id}`,
      label: `Verify "${candidate.label}"`,
      reason: 'Run gate checks on the top seeded candidate to unlock promotion.',
      actionType: 'verify',
      targetId: candidate.id,
    });
  }

  if (state.rollbackStack.length > 0) {
    actions.push({
      id: 'act_rollback',
      label: 'Rollback Previous Path',
      reason: `Restore "${state.rollbackStack[0].label}" non-destructively.`,
      actionType: 'rollback',
    });
  } else {
    actions.push({
      id: 'act_reroll',
      label: 'Explore New Seed',
      reason: 'Generate a fresh deterministic set of plug-and-play blend layouts.',
      actionType: 'reroll',
    });
  }

  if (actions.length < 3) {
    actions.push({
      id: 'act_creator',
      label: 'Add Custom Plugin',
      reason: 'Mount a Creator Mode tool live into the projected JSON schema.',
      actionType: 'open_creator',
    });
  }

  return actions.slice(0, 3);
}

export function buildBlendedRenderPreviewHtml(rawHtml: string, state: FounderHarnessState): string {
  const safeBase = String(rawHtml || '').trim() || DEFAULT_BLEND_SNIPPET;
  const activeCount = state.plugins.filter((p) => p.enabled).length;
  const footer = `<div style="position:fixed;right:10px;bottom:10px;padding:4px 8px;border-radius:6px;background:rgba(2,6,23,.82);border:1px solid rgba(148,163,184,.25);color:#cbd5e1;font:500 10px/1.3 ui-monospace,monospace;">${activeCount} plugins · ${state.layoutMode} · ${state.approvalPolicy}</div>`;
  if (/<\/body>/i.test(safeBase)) {
    return safeBase.replace(/<\/body>/i, `${footer}</body>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8" /></head><body style="margin:0;background:#020617;">${safeBase}${footer}</body></html>`;
}

export function createInitialFounderHarnessState(seed = 2026): FounderHarnessState {
  const plugins = createInitialHarnessPlugins();
  const candidates = generateRandomizedPathCandidates(seed, plugins);
  return {
    version: 1,
    seed,
    layoutMode: 'split',
    approvalPolicy: 'strict',
    blendOpacity: 0.96,
    renderCode: DEFAULT_BLEND_SNIPPET,
    plugins,
    candidates,
    selectedCandidateId: candidates[0]?.id ?? null,
    promoted: null,
    rollbackStack: [],
  };
}

export function loadFounderHarnessState(): FounderHarnessState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialFounderHarnessState();
  }
  try {
    const raw = window.localStorage.getItem(FOUNDER_HARNESS_STORAGE_KEY);
    if (!raw) return createInitialFounderHarnessState();
    const parsed = JSON.parse(raw) as FounderHarnessState;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.plugins) || !Array.isArray(parsed.candidates)) {
      return createInitialFounderHarnessState();
    }
    return parsed;
  } catch {
    return createInitialFounderHarnessState();
  }
}

export function saveFounderHarnessState(state: FounderHarnessState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(FOUNDER_HARNESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota failures
  }
}
