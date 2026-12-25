/**
 * Focus Shell State & Command Palette Engine.
 *
 * Pure browser- and Node-safe module (zero `node:*` imports, zero `Buffer`).
 * Manages persistent operator preferences for:
 *  - Global Air-Gap ($0.00) vs. Cloud Opt-In operating mode
 *  - Layout Presets ('build' | 'audit' | 'briefing')
 *  - Live Telemetry Dock visibility
 *  - Magnetic edge snap zones & opacity for FounderHarnessFloat
 *  - Fuzzy Command Palette search across tabs, quick actions, and 6 foundation corpora
 */
import type { WorkspaceTabType } from '../components/PreviewCanvas';
import { CORE_FOUNDATION_CORPORA } from './ultraDualityEngine.ts';

export type OperatingCostMode = 'air_gapped' | 'cloud_opt_in';
export type LayoutPresetId = 'build' | 'audit' | 'briefing';
export type HarnessSnapZone = 'bottom-left' | 'bottom-right' | 'top-right' | 'right-rail';

export interface FocusShellPreferences {
  operatingMode: OperatingCostMode;
  layoutPreset: LayoutPresetId;
  telemetryDockOpen: boolean;
  harnessSnapZone: HarnessSnapZone;
  harnessOpacity: number;
}

export const FOCUS_SHELL_STORAGE_KEY = 'liquidos_focus_shell_v1';

export const DEFAULT_FOCUS_SHELL_PREFS: FocusShellPreferences = {
  operatingMode: 'air_gapped',
  layoutPreset: 'build',
  telemetryDockOpen: false,
  harnessSnapZone: 'bottom-left',
  harnessOpacity: 0.96,
};

export const LAYOUT_PRESET_CONFIG: Record<
  LayoutPresetId,
  {
    id: LayoutPresetId;
    label: string;
    description: string;
    targetTab: WorkspaceTabType;
    telemetryDockOpen: boolean;
    openHarness: boolean;
  }
> = {
  build: {
    id: 'build',
    label: 'Build',
    description: 'Split code and live sandbox preview with minimal chrome.',
    targetTab: 'split',
    telemetryDockOpen: false,
    openHarness: false,
  },
  audit: {
    id: 'audit',
    label: 'Audit',
    description: '5-pass Immune Loop with live Telemetry Dock anchored below.',
    targetTab: 'immune',
    telemetryDockOpen: true,
    openHarness: false,
  },
  briefing: {
    id: 'briefing',
    label: 'Briefing',
    description: 'Full-bleed live preview paired with floating Founder Studio.',
    targetTab: 'preview',
    telemetryDockOpen: false,
    openHarness: true,
  },
};

export function clampHarnessOpacity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_FOCUS_SHELL_PREFS.harnessOpacity;
  return Math.min(1, Math.max(0.72, Math.round(value * 100) / 100));
}

export function loadFocusShellPreferences(): FocusShellPreferences {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_FOCUS_SHELL_PREFS };
  }
  try {
    const raw = window.localStorage.getItem(FOCUS_SHELL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FOCUS_SHELL_PREFS };
    const parsed = JSON.parse(raw) as Partial<FocusShellPreferences>;
    const operatingMode: OperatingCostMode =
      parsed.operatingMode === 'cloud_opt_in' ? 'cloud_opt_in' : 'air_gapped';
    const layoutPreset: LayoutPresetId =
      parsed.layoutPreset === 'audit' || parsed.layoutPreset === 'briefing'
        ? parsed.layoutPreset
        : 'build';
    const harnessSnapZone: HarnessSnapZone =
      parsed.harnessSnapZone === 'bottom-right' ||
      parsed.harnessSnapZone === 'top-right' ||
      parsed.harnessSnapZone === 'right-rail'
        ? parsed.harnessSnapZone
        : 'bottom-left';
    return {
      operatingMode,
      layoutPreset,
      telemetryDockOpen: Boolean(parsed.telemetryDockOpen),
      harnessSnapZone,
      harnessOpacity: clampHarnessOpacity(Number(parsed.harnessOpacity)),
    };
  } catch {
    return { ...DEFAULT_FOCUS_SHELL_PREFS };
  }
}

export function saveFocusShellPreferences(prefs: FocusShellPreferences): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(FOCUS_SHELL_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors in restricted iframe sandboxes.
  }
}

export type CommandCategory = 'Presets' | 'Actions' | 'Views' | 'Corpora';

export interface CommandPaletteItem {
  id: string;
  title: string;
  subtitle: string;
  category: CommandCategory;
  keywords: string[];
  shortcut?: string;
  action:
    | { kind: 'preset'; preset: LayoutPresetId }
    | { kind: 'tab'; tab: WorkspaceTabType }
    | { kind: 'toggle_telemetry' }
    | { kind: 'toggle_mode' }
    | { kind: 'open_harness' }
    | { kind: 'run_sweep' };
}

export function buildCommandPaletteCatalog(): CommandPaletteItem[] {
  const presets: CommandPaletteItem[] = (Object.keys(LAYOUT_PRESET_CONFIG) as LayoutPresetId[]).map(
    (presetId) => {
      const cfg = LAYOUT_PRESET_CONFIG[presetId];
      return {
        id: `preset:${presetId}`,
        title: `${cfg.label} layout`,
        subtitle: cfg.description,
        category: 'Presets',
        keywords: ['layout', 'preset', 'mode', cfg.label.toLowerCase()],
        action: { kind: 'preset', preset: presetId },
      };
    }
  );

  const actions: CommandPaletteItem[] = [
    {
      id: 'action:telemetry',
      title: 'Toggle Telemetry Dock',
      subtitle: 'Show or hide live endpoint latency sparkline and 5xx rollback monitor.',
      category: 'Actions',
      keywords: ['telemetry', 'latency', 'dock', 'logs', 'metrics', '5xx'],
      shortcut: 'Ctrl+J',
      action: { kind: 'toggle_telemetry' },
    },
    {
      id: 'action:mode',
      title: 'Switch Air-Gapped / Cloud Opt-In',
      subtitle: 'Toggle global zero-cost local lock across Duality and tooling.',
      category: 'Actions',
      keywords: ['air-gap', 'offline', 'local', 'cloud', 'cost', 'privacy'],
      action: { kind: 'toggle_mode' },
    },
    {
      id: 'action:sweep',
      title: 'Run Air-Gapped A2A Sweep',
      subtitle: 'Open Telemetry Dock and verify sandbox guards and ledger integrity.',
      category: 'Actions',
      keywords: ['a2a', 'sweep', 'sandbox', 'verify', 'health', 'audit'],
      action: { kind: 'run_sweep' },
    },
    {
      id: 'action:harness',
      title: "Open Founder's Studio Float",
      subtitle: 'Launch magnetic plug-and-play harness overlay with live render blend.',
      category: 'Actions',
      keywords: ['founder', 'harness', 'float', 'studio', 'blend'],
      action: { kind: 'open_harness' },
    },
  ];

  const views: CommandPaletteItem[] = [
    { id: 'view:split', title: 'Split Code & Preview', subtitle: 'Canvas', category: 'Views', keywords: ['code', 'split', 'editor'], action: { kind: 'tab', tab: 'split' } },
    { id: 'view:preview', title: 'Live Preview', subtitle: 'Canvas', category: 'Views', keywords: ['preview', 'sandbox'], action: { kind: 'tab', tab: 'preview' } },
    { id: 'view:immune', title: 'Immune Loop (5-Pass Hardening)', subtitle: 'Test & Train', category: 'Views', keywords: ['immune', 'hardening', 'pip', 'hitl', 'ledger'], action: { kind: 'tab', tab: 'immune' } },
    { id: 'view:duality', title: 'Ultra-Duality Pipeline', subtitle: 'Test & Train', category: 'Views', keywords: ['duality', 'corpora', 'synthesis', 'router'], action: { kind: 'tab', tab: 'duality' } },
    { id: 'view:jarvis', title: 'Jarvis Local Brain', subtitle: 'Test & Train', category: 'Views', keywords: ['jarvis', 'voice', 'ollama', 'whisper'], action: { kind: 'tab', tab: 'jarvis' } },
    { id: 'view:testing', title: 'Test Runner', subtitle: 'Test & Train', category: 'Views', keywords: ['test', 'vitest', 'unit'], action: { kind: 'tab', tab: 'testing' } },
    { id: 'view:training', title: 'Concept Training Suite', subtitle: 'Test & Train', category: 'Views', keywords: ['training', 'waves', 'alignment'], action: { kind: 'tab', tab: 'training' } },
    { id: 'view:benchmarks', title: 'Benchmarks', subtitle: 'Test & Train', category: 'Views', keywords: ['benchmark', 'perf', 'latency'], action: { kind: 'tab', tab: 'benchmarks' } },
    { id: 'view:terminal', title: 'Terminal', subtitle: 'Terminal', category: 'Views', keywords: ['terminal', 'shell', 'cli'], action: { kind: 'tab', tab: 'terminal' } },
    { id: 'view:metrics', title: 'Metrics', subtitle: 'Terminal', category: 'Views', keywords: ['metrics', 'stats'], action: { kind: 'tab', tab: 'metrics' } },
    { id: 'view:files', title: 'Files', subtitle: 'Files', category: 'Views', keywords: ['files', 'tree', 'explorer'], action: { kind: 'tab', tab: 'files' } },
    { id: 'view:architecture', title: 'Architecture', subtitle: 'System', category: 'Views', keywords: ['architecture', 'diagram', 'map'], action: { kind: 'tab', tab: 'architecture' } },
    { id: 'view:settings', title: 'Settings', subtitle: 'System', category: 'Views', keywords: ['settings', 'config', 'env'], action: { kind: 'tab', tab: 'settings' } },
    { id: 'view:publish', title: 'Publish', subtitle: 'Publish', category: 'Views', keywords: ['publish', 'deploy', 'release'], action: { kind: 'tab', tab: 'publish' } },
  ];

  const corpora: CommandPaletteItem[] = CORE_FOUNDATION_CORPORA.map((c) => ({
    id: `corpus:${c.id}`,
    title: c.title,
    subtitle: `Foundation Corpus · ${c.utilitySummary}`,
    category: 'Corpora',
    keywords: [
      c.id,
      c.shortTitle.toLowerCase(),
      ...c.datasets.map((d) => d.toLowerCase()),
      ...c.keywords.map((k) => k.toLowerCase()),
    ],
    action: { kind: 'tab', tab: 'duality' },
  }));

  return [...presets, ...actions, ...views, ...corpora];
}

export function searchCommandPalette(
  items: CommandPaletteItem[],
  query: string
): CommandPaletteItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  const tokens = q.split(/\s+/).filter(Boolean);

  const scored: Array<{ item: CommandPaletteItem; score: number }> = [];
  for (const item of items) {
    const titleLower = item.title.toLowerCase();
    const subLower = item.subtitle.toLowerCase();
    const haystack = `${titleLower} ${subLower} ${item.category.toLowerCase()} ${item.keywords.join(' ')}`;

    if (!tokens.every((t) => haystack.includes(t))) continue;

    let score = 0;
    for (const t of tokens) {
      if (titleLower.startsWith(t)) score += 30;
      else if (titleLower.includes(t)) score += 18;
      else if (item.keywords.some((k) => k.includes(t))) score += 10;
      else score += 4;
    }
    scored.push({ item, score });
  }

  return scored.sort((a, b) => b.score - a.score).map((entry) => entry.item);
}

/**
 * Re-scores the 3 PIP patch candidates interactively based on an operator
 * priority weight between Speed/Minimal Diff (0) and Maximum Safety Isolation (100).
 */
export function rankPipCandidatesByPriority<
  T extends { computeCostScore: number; rippleEffectScore: number; cohesionScore: number; id: string },
>(candidates: T[], safetyPriority: number): Array<T & { weightedScore: number; isRecommended: boolean }> {
  const safe = Math.min(100, Math.max(0, safetyPriority)) / 100;
  const speed = 1 - safe;

  const scored = candidates.map((c) => {
    const efficiency = 100 - (c.computeCostScore * 0.55 + c.rippleEffectScore * 0.45);
    const isolationStrength = c.computeCostScore * 0.65 + c.cohesionScore * 0.35;
    const weightedScore = Math.round(efficiency * speed + isolationStrength * safe);
    return { ...c, weightedScore, isRecommended: false };
  });

  scored.sort((a, b) => b.weightedScore - a.weightedScore);
  if (scored.length > 0) scored[0].isRecommended = true;
  return scored;
}
