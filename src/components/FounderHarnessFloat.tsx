import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clipboard,
  ClipboardCheck,
  Dices,
  ExternalLink,
  GripHorizontal,
  Layers,
  Minimize2,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_BLEND_SNIPPET,
  HARNESS_GAP_LEDGER,
  HARNESS_SOURCE_REPOS,
  buildBlendedRenderPreviewHtml,
  computeIntuitiveNextActions,
  createInitialFounderHarnessState,
  generateRandomizedPathCandidates,
  loadFounderHarnessState,
  projectAllEnabledSchemas,
  promotePathCandidate,
  rollbackPromotedPath,
  saveFounderHarnessState,
  verifyPathCandidate,
  type FounderHarnessState,
  type GapChangeType,
  type HarnessPlugin,
  type IntuitiveNextAction,
} from '../utils/founderHarness';

import type { HarnessSnapZone } from '../utils/focusShellState';

interface FounderHarnessFloatProps {
  onPushToWorkspaceCanvas?: (html: string, filename: string) => void;
  externalOpenRequestSeq?: number;
  snapZone?: HarnessSnapZone;
  onChangeSnapZone?: (zone: HarnessSnapZone) => void;
  windowOpacity?: number;
  onChangeWindowOpacity?: (opacity: number) => void;
}

type StudioTab = 'blend' | 'gaps' | 'promoter' | 'plugins';
type FloatSize = 'compact' | 'split' | 'wide';

const WIDTH_CLASS: Record<FloatSize, string> = {
  compact: 'w-[min(94vw,460px)]',
  split: 'w-[min(95vw,760px)]',
  wide: 'w-[min(96vw,1040px)]',
};

const GAP_FILTERS: Array<'ALL' | GapChangeType> = [
  'ALL',
  'ADDED',
  'UPGRADED',
  'MODIFIED',
  'RETAINED',
];

const CHANGE_TEXT_COLOR: Record<GapChangeType, string> = {
  ADDED: 'text-cyan-300',
  UPGRADED: 'text-emerald-300',
  MODIFIED: 'text-amber-300',
  RETAINED: 'text-slate-300',
};

const SNAP_ANCHOR_CLASS: Record<HarnessSnapZone, string> = {
  'bottom-left': 'fixed bottom-16 left-3 sm:left-5 max-h-[82vh]',
  'bottom-right': 'fixed bottom-16 right-3 sm:right-5 max-h-[82vh]',
  'top-right': 'fixed top-16 right-3 sm:right-5 max-h-[82vh]',
  'right-rail': 'fixed top-14 bottom-12 right-0 max-h-none rounded-r-none',
};

const SNAP_TRIGGER_CLASS: Record<HarnessSnapZone, string> = {
  'bottom-left': 'fixed bottom-16 left-3 sm:left-5',
  'bottom-right': 'fixed bottom-16 right-3 sm:right-5',
  'top-right': 'fixed top-16 right-3 sm:right-5',
  'right-rail': 'fixed bottom-16 right-3 sm:right-5',
};

export const FounderHarnessFloat: React.FC<FounderHarnessFloatProps> = ({
  onPushToWorkspaceCanvas,
  externalOpenRequestSeq = 0,
  snapZone: controlledSnapZone,
  onChangeSnapZone,
  windowOpacity,
  onChangeWindowOpacity,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [localSnapZone, setLocalSnapZone] = useState<HarnessSnapZone>('bottom-left');
  const [localOpacity, setLocalOpacity] = useState<number>(0.96);
  const [tab, setTab] = useState<StudioTab>('blend');
  const [floatSize, setFloatSize] = useState<FloatSize>('split');
  const [gapFilter, setGapFilter] = useState<'ALL' | GapChangeType>('ALL');
  const [state, setState] = useState<FounderHarnessState>(() => loadFounderHarnessState());

  const activeSnap = controlledSnapZone ?? localSnapZone;
  const activeOpacity = windowOpacity ?? localOpacity;

  const setSnap = (zone: HarnessSnapZone) => {
    setOffset({ x: 0, y: 0 });
    setLocalSnapZone(zone);
    onChangeSnapZone?.(zone);
  };

  const setOpacity = (val: number) => {
    setLocalOpacity(val);
    onChangeWindowOpacity?.(val);
  };

  useEffect(() => {
    if (externalOpenRequestSeq > 0) setIsOpen(true);
  }, [externalOpenRequestSeq]);
  const [seedInput, setSeedInput] = useState<string>(String(state.seed));
  const [notice, setNotice] = useState<string | null>(null);
  const [dryRunOutput, setDryRunOutput] = useState<Record<string, string>>({});
  const [runningPluginId, setRunningPluginId] = useState<string | null>(null);
  const [copiedSchema, setCopiedSchema] = useState(false);

  // Creator Mode inline plugin builder
  const [newPluginName, setNewPluginName] = useState('');
  const [newPluginDesc, setNewPluginDesc] = useState('');
  const [newPluginParam, setNewPluginParam] = useState('input');
  const [newPluginApproval, setNewPluginApproval] = useState(true);

  // Draggable offset from bottom-left anchor
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef({
    dragging: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
  });

  useEffect(() => {
    saveFounderHarnessState(state);
  }, [state]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.dragging) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const maxX = Math.max(0, window.innerWidth - 360);
      const minY = -Math.max(0, window.innerHeight - 240);
      setOffset({
        x: Math.max(-12, Math.min(maxX, dragRef.current.originX + dx)),
        y: Math.max(minY, Math.min(16, dragRef.current.originY + dy)),
      });
    };
    const onUp = () => {
      dragRef.current.dragging = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const enabledPluginCount = useMemo(
    () => state.plugins.filter((p) => p.enabled).length,
    [state.plugins]
  );

  const filteredGaps = useMemo(
    () =>
      gapFilter === 'ALL'
        ? HARNESS_GAP_LEDGER
        : HARNESS_GAP_LEDGER.filter((g) => g.changeType === gapFilter),
    [gapFilter]
  );

  const projectedSchemaJson = useMemo(
    () => JSON.stringify(projectAllEnabledSchemas(state.plugins), null, 2),
    [state.plugins]
  );

  const blendedHtml = useMemo(
    () => buildBlendedRenderPreviewHtml(state.renderCode, state),
    [state]
  );

  const nextActions = useMemo(() => computeIntuitiveNextActions(state), [state]);

  const handleRerollSeed = (customSeed?: number) => {
    const nextSeed =
      typeof customSeed === 'number' && Number.isFinite(customSeed)
        ? Math.abs(Math.floor(customSeed))
        : (state.seed * 1664525 + 1013904223) % 99999;
    const candidates = generateRandomizedPathCandidates(nextSeed, state.plugins);
    setSeedInput(String(nextSeed));
    setState((prev) => ({
      ...prev,
      seed: nextSeed,
      candidates,
      selectedCandidateId: candidates[0]?.id ?? null,
    }));
    flashNotice(`Generated 4 candidates for seed ${nextSeed}.`);
  };

  const handleTogglePlugin = (pluginId: string) => {
    setState((prev) => ({
      ...prev,
      plugins: prev.plugins.map((p) => (p.id === pluginId ? { ...p, enabled: !p.enabled } : p)),
    }));
  };

  const handleDeleteCustomPlugin = (pluginId: string) => {
    setState((prev) => ({
      ...prev,
      plugins: prev.plugins.filter((p) => p.id !== pluginId),
    }));
    flashNotice('Removed custom plugin.');
  };

  const handleAddCustomPlugin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newPluginName.trim();
    const cleanDesc = newPluginDesc.trim();
    if (!cleanName || !cleanDesc) {
      flashNotice('Provide both a plugin name and description.');
      return;
    }
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 32);
    const id = `custom_${slug || 'tool'}_${Date.now().toString(36).slice(-4)}`;
    const paramName = newPluginParam.trim().replace(/[^a-zA-Z0-9_]/g, '') || 'input';

    const created: HarnessPlugin = {
      id,
      name: cleanName,
      category: 'creator',
      description: cleanDesc,
      sourceRepo: 'Creator Mode (Local)',
      enabled: true,
      requiresApproval: newPluginApproval,
      sandboxed: true,
      destructiveRisk: 'none',
      latencyBudgetMs: 30,
      parameters: [
        {
          name: paramName,
          type: 'string',
          required: true,
          description: `Primary input passed to ${cleanName}.`,
        },
      ],
      isCustom: true,
      testHandler: 'schema_echo',
    };

    setState((prev) => ({
      ...prev,
      plugins: [created, ...prev.plugins],
    }));
    setNewPluginName('');
    setNewPluginDesc('');
    setNewPluginParam('input');
    flashNotice(`Mounted "${cleanName}" into live tool schema.`);
  };

  const handleRunIntuitiveAction = (action: IntuitiveNextAction) => {
    if (action.actionType === 'enable_consent') {
      setState((prev) => ({
        ...prev,
        plugins: prev.plugins.map((p) =>
          p.id === 'dsh_sandbox_policy' ? { ...p, enabled: true } : p
        ),
      }));
      flashNotice('Consent & Sandbox Policy restored.');
      return;
    }
    if (action.actionType === 'verify' && action.targetId) {
      setState((prev) => verifyPathCandidate(prev, action.targetId!));
      setTab('promoter');
      flashNotice('Verified candidate safety gates.');
      return;
    }
    if (action.actionType === 'promote' && action.targetId) {
      const res = promotePathCandidate(state, action.targetId);
      if (res.ok) {
        setState(res.state);
        flashNotice('Promoted verified path with rollback saved.');
      } else {
        flashNotice(res.reason || 'Unable to promote candidate.');
      }
      return;
    }
    if (action.actionType === 'rollback') {
      setState((prev) => rollbackPromotedPath(prev));
      flashNotice('Rolled back to previous promoted path.');
      return;
    }
    if (action.actionType === 'reroll') {
      handleRerollSeed();
      setTab('promoter');
      return;
    }
    if (action.actionType === 'open_creator') {
      setTab('blend');
    }
  };

  const handleDryRunPlugin = async (plugin: HarnessPlugin) => {
    setRunningPluginId(plugin.id);
    try {
      if (plugin.testHandler === 'jarvis_status') {
        const resp = await fetch('/api/jarvis/status');
        const json = (await resp.json().catch(() => null)) as any;
        setDryRunOutput((prev) => ({
          ...prev,
          [plugin.id]: json?.ok
            ? `Ollama reachable: ${json.status?.ollamaReachable ? 'yes' : 'no'} · ${json.status?.ollamaEndpoint}`
            : `HTTP ${resp.status}: unable to read status`,
        }));
      } else if (plugin.testHandler === 'sandbox_js') {
        const resp = await fetch('/api/tools/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            language: 'javascript',
            code: `return "harness_ok:" + (21 * 2);`,
          }),
        });
        const json = (await resp.json().catch(() => null)) as any;
        setDryRunOutput((prev) => ({
          ...prev,
          [plugin.id]: json?.success ? `Sandbox result: ${json.result}` : `Sandbox error: ${json?.error || resp.status}`,
        }));
      } else {
        const name = plugin.category === 'mcp' ? `mcp__liquidos__${plugin.id}` : plugin.id;
        setDryRunOutput((prev) => ({
          ...prev,
          [plugin.id]: `Schema projected cleanly as ${name} (${plugin.parameters.length} param${plugin.parameters.length === 1 ? '' : 's'}).`,
        }));
      }
    } catch (err: any) {
      setDryRunOutput((prev) => ({
        ...prev,
        [plugin.id]: `Check failed: ${err?.message || 'network error'}`,
      }));
    } finally {
      setRunningPluginId(null);
    }
  };

  const handleCopySchema = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(projectedSchemaJson).then(() => {
        setCopiedSchema(true);
        window.setTimeout(() => setCopiedSchema(false), 1600);
      });
    }
  };

  const handleResetDefaults = () => {
    const fresh = createInitialFounderHarnessState(2026);
    setState(fresh);
    setSeedInput('2026');
    flashNotice('Restored default plug-and-play harness state.');
  };

  if (!isOpen) {
    return (
      <div className={`${SNAP_TRIGGER_CLASS[activeSnap]} z-35`}>
        <button
          type="button"
          data-testid="founder-harness-trigger"
          onClick={() => setIsOpen(true)}
          title="Open Founder's Choice Floatable Harness Studio"
          className="mercury-press flex items-center gap-2 px-3 py-1.5 rounded-xl obsidian-panel shadow-[0_12px_28px_-10px_rgba(2,6,23,0.92)] hover:border-cyan-400/45 text-xs text-slate-200 cursor-pointer whitespace-nowrap"
        >
          <Layers className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span className="font-semibold text-slate-100">Founder&apos;s Studio</span>
          <span className="text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11px] tabular-nums text-slate-300">
            {enabledPluginCount}/{state.plugins.length} plugins
          </span>
        </button>
      </div>
    );
  }

  return (
    <section
      data-testid="founder-harness-float"
      aria-label="Founder's Choice Floatable Harness Studio"
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        opacity: activeOpacity,
      }}
      className={`${SNAP_ANCHOR_CLASS[activeSnap]} z-50 ${activeSnap === 'right-rail' ? 'w-[min(94vw,460px)]' : WIDTH_CLASS[floatSize]} flex flex-col rounded-xl bg-slate-950/95 backdrop-blur-md border border-slate-200/15 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.9)] text-slate-100 overflow-hidden transition-[width,opacity] duration-150`}
    >
      {/* Drag Header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button,input,select')) return;
          dragRef.current = {
            dragging: true,
            startX: e.clientX,
            startY: e.clientY,
            originX: offset.x,
            originY: offset.y,
          };
        }}
        className="px-4 py-2.5 border-b border-slate-200/10 flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing bg-slate-900/70 select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white truncate">
              Founder&apos;s Choice Harness Studio
            </h2>
            <p className="text-[11px] text-slate-400 truncate font-mono tabular-nums">
              {enabledPluginCount} active · Seed {state.seed} · {state.approvalPolicy} policy
              {state.promoted ? ` · Promoted: ${state.promoted.label}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="hidden md:flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-950 border border-slate-200/10"
            role="group"
            aria-label="Magnetic edge snap zone"
          >
            {(
              [
                ['bottom-left', 'BL'],
                ['bottom-right', 'BR'],
                ['top-right', 'TR'],
                ['right-rail', 'Rail'],
              ] as Array<[HarnessSnapZone, string]>
            ).map(([zone, label]) => (
              <button
                key={zone}
                type="button"
                onClick={() => setSnap(zone)}
                title={`Snap to ${zone}`}
                className={`px-1.5 py-0.5 rounded text-[11px] cursor-pointer whitespace-nowrap ${
                  activeSnap === zone
                    ? 'bg-cyan-500/20 text-cyan-100 font-medium'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="hidden lg:inline-flex items-center gap-1 text-[10px] text-slate-400 px-1" title="Window opacity">
            <input
              type="range"
              min={72}
              max={100}
              step={2}
              value={Math.round(activeOpacity * 100)}
              onChange={(e) => setOpacity(Number(e.target.value) / 100)}
              className="w-12 accent-cyan-400 cursor-pointer"
            />
          </label>
          <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-950 border border-slate-200/10">
            {(['compact', 'split', 'wide'] as FloatSize[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFloatSize(sz)}
                className={`px-2 py-0.5 rounded text-[11px] capitalize cursor-pointer whitespace-nowrap ${
                  floatSize === sz
                    ? 'bg-cyan-500/20 text-cyan-100 font-medium'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setOffset({ x: 0, y: 0 })}
            title="Reset floating position"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            title="Minimize studio (Esc)"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Tabs & Blend Opacity */}
      <div className="px-4 py-2 border-b border-slate-200/10 flex flex-wrap items-center justify-between gap-2 bg-slate-950/80">
        <div className="flex items-center gap-1">
          {(
            [
              ['blend', 'Live Blend'],
              ['gaps', `Gap Ledger (${HARNESS_GAP_LEDGER.length})`],
              ['promoter', 'Path Promoter'],
              ['plugins', `Plugins (${enabledPluginCount})`],
            ] as Array<[StudioTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`founder-tab-${id}`}
              onClick={() => setTab(id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                tab === id
                  ? 'bg-cyan-500/20 text-cyan-100'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="hidden md:flex items-center gap-2 text-[11px] text-slate-400 shrink-0">
          <SlidersHorizontal className="w-3 h-3" />
          <span>Opacity</span>
          <input
            type="range"
            min={0.74}
            max={1}
            step={0.02}
            value={state.blendOpacity}
            onChange={(e) =>
              setState((prev) => ({ ...prev, blendOpacity: Number(e.target.value) }))
            }
            className="w-20 accent-cyan-400 cursor-pointer"
          />
          <span className="font-mono tabular-nums w-8 text-right">
            {Math.round(state.blendOpacity * 100)}%
          </span>
        </label>
      </div>

      {/* Intuitive Next-Action Strip */}
      <div className="px-4 py-2 border-b border-slate-200/10 bg-slate-900/40 flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-slate-400 shrink-0">Next steps:</span>
        {nextActions.map((act) => (
          <button
            key={act.id}
            type="button"
            onClick={() => handleRunIntuitiveAction(act)}
            title={act.reason}
            className="px-2.5 py-1 rounded-md border border-slate-200/15 bg-slate-900 hover:border-cyan-400/45 text-[11px] text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            {act.label}
          </button>
        ))}
        {notice && (
          <span className="ml-auto text-[11px] text-emerald-300 truncate">{notice}</span>
        )}
      </div>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-[260px]">
        {tab === 'blend' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
              <div className="flex flex-col gap-2 min-h-[220px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-200">
                    Editable Live Markup
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({ ...prev, renderCode: DEFAULT_BLEND_SNIPPET }))
                      }
                      className="text-[11px] text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      Reset snippet
                    </button>
                    {onPushToWorkspaceCanvas && (
                      <button
                        type="button"
                        onClick={() => {
                          onPushToWorkspaceCanvas(state.renderCode, 'founders-choice-blend.html');
                          flashNotice('Pushed blended markup to main canvas.');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-3 h-3" />
                        <span>Push to Canvas</span>
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  value={state.renderCode}
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, renderCode: e.target.value }))
                  }
                  spellCheck={false}
                  aria-label="Live render blend HTML markup"
                  className="flex-1 min-h-[210px] w-full rounded-lg bg-slate-900 border border-slate-200/15 p-3 font-mono text-[11px] leading-relaxed text-slate-100 focus:border-cyan-400/50 resize-y"
                />
              </div>

              <div className="flex flex-col gap-2 min-h-[220px]">
                <div className="flex items-center justify-between text-xs text-slate-200">
                  <span className="font-medium">Isolated Live Preview</span>
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                    sandbox=&quot;&quot; · {state.layoutMode}
                  </span>
                </div>
                <iframe
                  title="Founder live blend preview"
                  sandbox=""
                  srcDoc={blendedHtml}
                  className="flex-1 min-h-[210px] w-full rounded-lg border border-slate-200/15 bg-[#020617]"
                />
              </div>
            </div>

            {/* Creator Mode Quick Add */}
            <form
              onSubmit={handleAddCustomPlugin}
              className="pt-3 border-t border-slate-200/10 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  Creator Mode: Add Plug-and-Play Tool
                </span>
                <span className="text-[11px] text-slate-400">
                  Mounts live into projected JSON tool schema
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newPluginName}
                  onChange={(e) => setNewPluginName(e.target.value)}
                  placeholder="Tool name (e.g. SEO Audit)"
                  className="rounded-lg bg-slate-900 border border-slate-200/15 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                />
                <input
                  type="text"
                  value={newPluginDesc}
                  onChange={(e) => setNewPluginDesc(e.target.value)}
                  placeholder="Short description for tool callers"
                  className="rounded-lg bg-slate-900 border border-slate-200/15 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                />
                <input
                  type="text"
                  value={newPluginParam}
                  onChange={(e) => setNewPluginParam(e.target.value)}
                  placeholder="Primary param (e.g. url)"
                  className="rounded-lg bg-slate-900 border border-slate-200/15 px-3 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-500"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newPluginApproval}
                    onChange={(e) => setNewPluginApproval(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <span>Require explicit approval before execution</span>
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-200/15 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Mount Plugin</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {tab === 'gaps' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {GAP_FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setGapFilter(f)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer whitespace-nowrap ${
                      gapFilter === f
                        ? 'bg-cyan-500/20 text-cyan-100'
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {f === 'ALL' ? 'All' : f.charAt(0) + f.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                {filteredGaps.length} of {HARNESS_GAP_LEDGER.length} items · 0 destructive removals
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200/10 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-900/90 text-slate-400 text-[11px]">
                  <tr className="border-b border-slate-200/10">
                    <th className="py-2 px-3 font-medium">Area</th>
                    <th className="py-2 px-3 font-medium">Change</th>
                    <th className="py-2 px-3 font-medium">Upstream Source</th>
                    <th className="py-2 px-3 font-medium">Previous → Reconstructed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/10">
                  {filteredGaps.map((entry) => (
                    <tr key={entry.id} className="hover:bg-white/[0.02] align-top">
                      <td className="py-2.5 px-3 font-medium text-slate-100 whitespace-nowrap">
                        {entry.area}
                      </td>
                      <td className={`py-2.5 px-3 font-mono text-[11px] whitespace-nowrap ${CHANGE_TEXT_COLOR[entry.changeType]}`}>
                        {entry.changeType}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-300">
                        <div>{entry.upstreamRepo}</div>
                        <div className="text-slate-500">{entry.upstreamSubsystem}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] leading-relaxed text-slate-300">
                        <span className="text-slate-500">Before: </span>
                        {entry.previousState}{' '}
                        <span className="text-slate-100">Now: {entry.currentState}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-2 border-t border-slate-200/10 space-y-2">
              <div className="text-xs font-semibold text-white">
                Referenced Open-Source GitHub Repositories
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {HARNESS_SOURCE_REPOS.map((repo) => (
                  <a
                    key={repo.name}
                    href={repo.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-start justify-between gap-2 py-2 px-3 rounded-lg border border-slate-200/10 hover:border-cyan-400/35 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-cyan-200 truncate">{repo.name}</div>
                      <div className="text-[11px] text-slate-400 leading-snug">{repo.focus}</div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'promoter' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-400" htmlFor="harness-seed-input">
                  Seed
                </label>
                <input
                  id="harness-seed-input"
                  type="number"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  className="w-24 rounded-md bg-slate-900 border border-slate-200/15 px-2.5 py-1 text-xs font-mono tabular-nums text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => handleRerollSeed(Number(seedInput))}
                  className="px-2.5 py-1 rounded-md border border-slate-200/15 bg-slate-900 hover:bg-slate-800 text-xs text-slate-100 cursor-pointer whitespace-nowrap"
                >
                  Apply Seed
                </button>
                <button
                  type="button"
                  onClick={() => handleRerollSeed()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>Shuffle</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {state.rollbackStack.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setState((prev) => rollbackPromotedPath(prev));
                      flashNotice('Rolled back to previous promoted configuration.');
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-amber-400/35 text-amber-200 hover:bg-amber-500/10 text-xs cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Rollback ({state.rollbackStack.length})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Reset defaults
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {state.candidates.map((cand) => {
                const canVerify = cand.gateIssues.length === 0 && cand.stage !== 'VERIFIED' && cand.stage !== 'PROMOTED';
                const canPromote = cand.stage === 'VERIFIED';
                return (
                  <div
                    key={cand.id}
                    className={`rounded-lg border p-3.5 space-y-2.5 ${
                      cand.stage === 'PROMOTED'
                        ? 'border-emerald-400/45 bg-emerald-500/5'
                        : 'border-slate-200/10 bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-white">{cand.label}</div>
                        <div className="text-[11px] text-slate-400">
                          {cand.layoutMode} layout · {cand.approvalPolicy} policy ·{' '}
                          {Math.round(cand.blendOpacity * 100)}% opacity
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono ${
                          cand.stage === 'PROMOTED'
                            ? 'text-emerald-300'
                            : cand.stage === 'VERIFIED'
                              ? 'text-cyan-300'
                              : cand.stage === 'CANDIDATE'
                                ? 'text-slate-200'
                                : 'text-amber-300'
                        }`}
                      >
                        {cand.stage}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-[11px] font-mono tabular-nums text-slate-300 border-y border-slate-200/10 py-2">
                      <div>
                        <div className="text-slate-500 font-sans">Plugins</div>
                        <div>{cand.metrics.activePluginCount}</div>
                      </div>
                      <div>
                        <div className="text-slate-500 font-sans">Gates</div>
                        <div>{cand.metrics.approvalGateCount}</div>
                      </div>
                      <div>
                        <div className="text-slate-500 font-sans">Safe</div>
                        <div>{cand.metrics.nonDestructivePct}%</div>
                      </div>
                      <div>
                        <div className="text-slate-500 font-sans">Latency</div>
                        <div>{cand.metrics.estimatedLatencyMs}ms</div>
                      </div>
                    </div>

                    {cand.gateIssues.length > 0 && (
                      <p className="text-[11px] text-amber-300 leading-snug">
                        Gate blocked: {cand.gateIssues[0]}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        Schema {cand.metrics.schemaBytes} B
                      </span>
                      <div className="flex items-center gap-1.5">
                        {canVerify && (
                          <button
                            type="button"
                            onClick={() => {
                              setState((prev) => verifyPathCandidate(prev, cand.id));
                              flashNotice(`Verified "${cand.label}".`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/15 text-[11px] cursor-pointer whitespace-nowrap"
                          >
                            <ShieldCheck className="w-3 h-3" />
                            <span>Verify</span>
                          </button>
                        )}
                        {canPromote && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = promotePathCandidate(state, cand.id);
                              if (res.ok) {
                                setState(res.state);
                                flashNotice(`Promoted "${cand.label}" live.`);
                              } else {
                                flashNotice(res.reason || 'Unable to promote.');
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Check className="w-3 h-3" />
                            <span>Promote</span>
                          </button>
                        )}
                        {cand.stage === 'PROMOTED' && (
                          <span className="text-[11px] text-emerald-300 font-medium">
                            Active Path
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'plugins' && (
          <div className="space-y-4">
            <div className="space-y-2 divide-y divide-slate-200/10 border border-slate-200/10 rounded-lg">
              {state.plugins.map((plugin) => (
                <div
                  key={plugin.id}
                  className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-white">{plugin.name}</span>
                      <span className="text-[11px] text-slate-400">
                        {plugin.category} · {plugin.sourceRepo}
                        {plugin.requiresApproval ? ' · approval required' : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">{plugin.description}</p>
                    {dryRunOutput[plugin.id] && (
                      <p className="text-[11px] font-mono text-cyan-200">
                        {dryRunOutput[plugin.id]}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleDryRunPlugin(plugin)}
                      disabled={runningPluginId === plugin.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200/15 bg-slate-900 hover:border-cyan-400/40 text-[11px] text-slate-200 cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <Play className="w-3 h-3 text-cyan-300" />
                      <span>{runningPluginId === plugin.id ? 'Testing...' : 'Test'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePlugin(plugin.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer whitespace-nowrap ${
                        plugin.enabled
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                          : 'bg-slate-900 border-slate-200/15 text-slate-400 hover:text-white'
                      }`}
                    >
                      {plugin.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                    {plugin.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomPlugin(plugin.id)}
                        title={`Remove custom plugin ${plugin.name}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-white/5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  Projected Tool Schema JSON (dsh-tools / MCP format)
                </span>
                <button
                  type="button"
                  onClick={handleCopySchema}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200/15 bg-slate-900 hover:bg-slate-800 text-[11px] text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  {copiedSchema ? (
                    <>
                      <ClipboardCheck className="w-3.5 h-3.5 text-emerald-300" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Clipboard className="w-3.5 h-3.5" />
                      <span>Copy Schema</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-56 overflow-auto rounded-lg bg-slate-900 border border-slate-200/10 p-3 font-mono text-[11px] leading-relaxed text-cyan-100">
                {projectedSchemaJson}
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
