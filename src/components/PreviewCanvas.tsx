import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { ProjectFile } from '../types';
import {
  ActiveSnippetArtifact,
  ArtifactConsoleEntry,
  ArtifactInspectElement,
  ConsoleLogLevel,
  appendConsoleLog,
  buildIsolatedArtifactHtml,
  countConsoleLogs,
} from '../utils/artifactPreview';
import {
  IsolatedArtifactFrame,
  IsolatedArtifactFrameHandle,
  ArtifactViewportMode,
  VisualAccentPreset,
  VisualPaddingPreset,
} from './IsolatedArtifactFrame';
import { ArtifactConsoleDrawer } from './ArtifactConsoleDrawer';
import {
  Monitor,
  Tablet,
  Smartphone,
  RotateCcw,
  Download,
  Terminal,
  Eye,
  Code,
  Columns2,
  Cpu,
  Sliders,
  X,
  Search,
  Edit3,
  HardDrive,
  Activity,
  Globe,
  Archive,
  Sparkles,
  ShieldCheck,
  BookOpen,
  FlaskConical,
  Database,
  Play,
  FolderPlus,
  Gauge,
  Presentation,
} from 'lucide-react';
import { runCapturePipeline } from '../workers/captureWorker';
import { hydrateVectorVault, getVectorVaultStats } from '../services/vectorStore';
import { MercuryEdgeRipple } from './MercuryEdgeRipple';
import { MercuryTooltip } from './MercuryTooltip';
import { MercuryFrameGlow } from './MercuryFrameGlow';
import { useMercuryFrameGlow } from '../hooks/useMercuryFrameGlow';

export type WorkspaceTabType =
  | 'preview'
  | 'split'
  | 'files'
  | 'contract'
  | 'code'
  | 'testing'
  | 'training'
  | 'benchmarks'
  | 'jarvis'
  | 'duality'
  | 'immune'
  | 'terminal'
  | 'metrics'
  | 'commits'
  | 'publish'
  | 'play_audit'
  | 'backups'
  | 'architecture'
  | 'origin_nexus'
  | 'settings'
  | 'tutorial';

type PrimaryDomainId =
  | 'canvas'
  | 'files'
  | 'terminal'
  | 'test_train'
  | 'system'
  | 'publish';

function getDomainForTab(tab: WorkspaceTabType): PrimaryDomainId {
  switch (tab) {
    case 'split':
    case 'code':
    case 'preview':
      return 'canvas';
    case 'files':
    case 'commits':
    case 'backups':
      return 'files';
    case 'terminal':
    case 'metrics':
      return 'terminal';
    case 'training':
    case 'testing':
    case 'benchmarks':
    case 'jarvis':
    case 'duality':
    case 'immune':
      return 'test_train';
    case 'architecture':
    case 'origin_nexus':
    case 'contract':
    case 'settings':
      return 'system';
    case 'publish':
    case 'play_audit':
    case 'tutorial':
      return 'publish';
    default:
      return 'canvas';
  }
}

interface PreviewCanvasProps {
  files: ProjectFile[];
  activeFilePath?: string;
  activeTab: WorkspaceTabType;
  onChangeTab: (tab: WorkspaceTabType) => void;
  activeSnippet?: ActiveSnippetArtifact | null;
  onClearActiveSnippet?: () => void;
  onApplySnippetToWorkspace?: (snippet: ActiveSnippetArtifact) => void;
  onReturnToStudioFoyer?: () => void;
  renderFileExplorer?: React.ReactNode;
  renderContract?: React.ReactNode;
  renderCodeEditor?: React.ReactNode;
  renderTesting?: React.ReactNode;
  renderTrainingSuite?: React.ReactNode;
  renderBenchmarks?: React.ReactNode;
  renderJarvis?: React.ReactNode;
  renderDuality?: React.ReactNode;
  renderImmune?: React.ReactNode;
  renderTerminal?: React.ReactNode;
  renderMetrics?: React.ReactNode;
  renderCommits?: React.ReactNode;
  renderPublish?: React.ReactNode;
  renderPlayAudit?: React.ReactNode;
  renderBackups?: React.ReactNode;
  renderArchitecture?: React.ReactNode;
  renderOriginNexus?: React.ReactNode;
  renderSettings?: React.ReactNode;
  renderTutorial?: React.ReactNode;
  onSendInspectToChat?: (prompt: string) => void;
  watchMode?: boolean;
  watchTestStatus?: {
    isRunning: boolean;
    passed: number;
    failed: number;
    total: number;
  } | null;
  onDeviceMode?: 'disconnected' | 'native' | 'opfs' | 'imported';
}

export const PreviewCanvas: React.FC<PreviewCanvasProps> = ({
  files,
  activeFilePath,
  activeTab,
  onChangeTab,
  activeSnippet = null,
  onClearActiveSnippet,
  onApplySnippetToWorkspace,
  onReturnToStudioFoyer,
  renderFileExplorer,
  renderContract,
  renderCodeEditor,
  renderTesting,
  renderTrainingSuite,
  renderBenchmarks,
  renderJarvis,
  renderDuality,
  renderImmune,
  renderTerminal,
  renderMetrics,
  renderCommits,
  renderPublish,
  renderPlayAudit,
  renderBackups,
  renderArchitecture,
  renderOriginNexus,
  renderSettings,
  renderTutorial,
  onSendInspectToChat,
  watchMode = false,
  watchTestStatus = null,
  onDeviceMode = 'disconnected',
}) => {
  const [viewport, setViewport] = useState<ArtifactViewportMode>('desktop');
  const [currentRoute, setCurrentRoute] = useState('/');
  const [logs, setLogs] = useState<ArtifactConsoleEntry[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const [isConsoleDrawerOpen, setIsConsoleDrawerOpen] = useState(true);

  const activeDomain = useMemo(() => getDomainForTab(activeTab), [activeTab]);
  const [lastSubTabByDomain, setLastSubTabByDomain] = useState<
    Record<PrimaryDomainId, WorkspaceTabType>
  >({
    canvas: 'split',
    files: 'files',
    terminal: 'terminal',
    test_train: 'training',
    system: 'architecture',
    publish: 'publish',
  });

  useEffect(() => {
    setLastSubTabByDomain((prev) =>
      prev[activeDomain] === activeTab ? prev : { ...prev, [activeDomain]: activeTab }
    );
  }, [activeDomain, activeTab]);

  // Resizable split-screen state (% width for Code pane on desktop)
  const [splitRatio, setSplitRatio] = useState(50);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isDesktopLayout, setIsDesktopLayout] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const splitContainerRef = useRef<HTMLDivElement>(null);

  // Inspect mode & Visual Edit mode
  const [isInspectMode, setIsInspectMode] = useState(false);
  const [isVisualEditMode, setIsVisualEditMode] = useState(false);
  const [selectedElement, setSelectedElement] = useState<ArtifactInspectElement | null>(null);

  // Visual Edit state controls
  const [visualAccent, setVisualAccent] = useState<VisualAccentPreset>('cyan');
  const [visualPadding, setVisualPadding] = useState<VisualPaddingPreset>('normal');

  const artifactFrameRef = useRef<IsolatedArtifactFrameHandle>(null);
  const { frameRef: canvasFrameRef, glowHandlers: canvasGlowHandlers } = useMercuryFrameGlow<HTMLDivElement>();
  const [vectorChunkCount, setVectorChunkCount] = useState<number>(0);
  const [isVectorizing, setIsVectorizing] = useState<boolean>(false);

  // Debounce live file changes (~160ms) so typing in Code/Split renders smoothly
  const [debouncedFiles, setDebouncedFiles] = useState<ProjectFile[]>(files);
  const [isSyncPending, setIsSyncPending] = useState(false);

  useEffect(() => {
    setIsSyncPending(true);
    const timer = window.setTimeout(() => {
      setDebouncedFiles(files);
      setIsSyncPending(false);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [files]);

  useEffect(() => {
    const onResize = () => setIsDesktopLayout(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const artifactBundle = useMemo(
    () =>
      buildIsolatedArtifactHtml(debouncedFiles, {
        preferredFilePath: activeFilePath,
        activeSnippet,
      }),
    [debouncedFiles, activeFilePath, activeSnippet]
  );
  const runtimeInfo = useMemo(
    () => ({
      kind: artifactBundle.runtimeLabel,
      entryPath: artifactBundle.entryPath,
    }),
    [artifactBundle]
  );
  const bundledHtml = artifactBundle.html;
  const isLivePreviewVisible = activeTab === 'preview' || activeTab === 'split';

  // Ensure console drawer is visible whenever a new 'Run in Canvas' snippet executes
  useEffect(() => {
    if (activeSnippet?.id) {
      setIsConsoleDrawerOpen(true);
      setReloadKey((prev) => prev + 1);
    }
  }, [activeSnippet?.id]);

  const captureCurrentPreviewSnapshot = async () => {
    setIsVectorizing(true);
    try {
      await hydrateVectorVault();
      const targetUrl = `https://app.preview${currentRoute || '/'}`;
      await runCapturePipeline(targetUrl, bundledHtml);
      setVectorChunkCount(getVectorVaultStats().totalChunks);
    } finally {
      setIsVectorizing(false);
    }
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      await hydrateVectorVault();
      const targetUrl = `https://app.preview${currentRoute || '/'}`;
      await runCapturePipeline(targetUrl, bundledHtml);
      if (active) {
        setVectorChunkCount(getVectorVaultStats().totalChunks);
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [bundledHtml, currentRoute, reloadKey]);

  // Split-screen horizontal drag resize handlers
  useEffect(() => {
    if (!isDraggingSplit) return;

    const handlePointerMove = (e: MouseEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.max(25, Math.min(75, Math.round(pct)));
      setSplitRatio(clamped);
    };

    const handlePointerUp = () => {
      setIsDraggingSplit(false);
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);
    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
    };
  }, [isDraggingSplit]);

  const handleReload = () => {
    setDebouncedFiles(files);
    setIsSyncPending(false);
    setReloadKey((prev) => prev + 1);
    artifactFrameRef.current?.reloadFrame();
  };

  const handleDownloadStandaloneHtml = () => {
    const bundle = buildIsolatedArtifactHtml(files, {
      preferredFilePath: activeFilePath,
      activeSnippet,
    });
    const blob = new Blob([bundle.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bundle.entryPath.replace(/[/\\]/g, '_') || 'sandbox'}.preview.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConsoleMessage = useCallback(
    (entry: {
      level: ConsoleLogLevel;
      message: string;
      timestamp: number;
      source: 'sandbox';
    }) => {
      setLogs((prev) => appendConsoleLog(prev, entry));
    },
    []
  );

  const handleConsoleClear = useCallback(() => {
    setLogs([]);
  }, []);

  const handleInspectSelect = useCallback((element: ArtifactInspectElement) => {
    setSelectedElement(element);
  }, []);

  const handleEvaluateExpression = useCallback((expr: string) => {
    setLogs((prev) =>
      appendConsoleLog(prev, {
        level: 'log',
        message: `> ${expr}`,
        timestamp: Date.now(),
        source: 'repl',
      })
    );
    const dispatched = artifactFrameRef.current?.evaluateExpression(expr);
    if (!dispatched) {
      setLogs((prev) =>
        appendConsoleLog(prev, {
          level: 'warn',
          message: 'Isolated preview frame is not mounted yet. Switch to Preview or Split mode.',
          timestamp: Date.now(),
          source: 'host',
        })
      );
    }
  }, []);

  const logCounts = useMemo(() => countConsoleLogs(logs), [logs]);

  const renderActiveSnippetBanner = () => {
    if (!activeSnippet) return null;
    return (
      <div
        data-testid="active-snippet-banner"
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 mb-2 rounded-xl bg-cyan-950/50 border border-cyan-400/35 text-xs shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0 font-mono">
          <Play className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span className="text-cyan-100 font-semibold truncate">
            Isolated Snippet: {activeSnippet.filepath}
          </span>
          <span className="text-slate-400" aria-hidden="true">·</span>
          <span className="text-cyan-300 uppercase text-[11px] shrink-0">
            {activeSnippet.runtimeKind}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onApplySnippetToWorkspace && (
            <button
              type="button"
              onClick={() => onApplySnippetToWorkspace(activeSnippet)}
              className="mercury-press inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/85 hover:bg-emerald-500 text-white text-[11px] font-medium cursor-pointer whitespace-nowrap"
            >
              <FolderPlus className="w-3 h-3" />
              <span>Save to Workspace</span>
            </button>
          )}
          {onClearActiveSnippet && (
            <button
              type="button"
              onClick={onClearActiveSnippet}
              className="mercury-press inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-white/15 text-slate-200 text-[11px] font-medium cursor-pointer whitespace-nowrap"
            >
              <X className="w-3 h-3" />
              <span>Return to Workspace</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderSandboxFrame = (title: string) => (
    <IsolatedArtifactFrame
      ref={artifactFrameRef}
      title={title}
      srcDoc={bundledHtml}
      reloadKey={reloadKey}
      viewport={viewport}
      isInspectMode={isInspectMode}
      isVisualEditMode={isVisualEditMode}
      visualAccent={visualAccent}
      visualPadding={visualPadding}
      isSyncPending={isSyncPending}
      disablePointerEvents={isDraggingSplit}
      entryPath={runtimeInfo.entryPath}
      runtimeLabel={runtimeInfo.kind}
      onConsoleMessage={handleConsoleMessage}
      onConsoleClear={handleConsoleClear}
      onInspectSelect={handleInspectSelect}
    />
  );

  return (
    <div
      ref={canvasFrameRef}
      {...canvasGlowHandlers}
      data-mercury-panel="preview-canvas"
      className="relative flex flex-col h-full bg-transparent border-l border-white/10 lg:rounded-tl-2xl text-slate-200 overflow-hidden"
    >
      <MercuryFrameGlow className="z-20" />
      <MercuryEdgeRipple variant="red" delaySeconds={4.8} durationSeconds={14} rx={18} className="z-20" />

      {/* Primary 6-Domain Navigation Bar + Contextual Stacked Sub-Tabs */}
      <div className="relative z-10 flex flex-col shrink-0 border-b border-slate-200/10 bg-[#070b15]/90 backdrop-blur-xl">
        {/* Row 1: 6 Primary Developer Domains + Right Sandbox Controls */}
        <div className="flex items-center justify-between px-3 py-2 gap-3 border-b border-slate-200/10 overflow-x-auto scrollbar-none">
          <nav
            aria-label="Primary Workbench Domains"
            className="flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            {(
              [
                {
                  id: 'canvas' as const,
                  label: 'Canvas',
                  icon: Columns2,
                  title: 'Live Split Editor, Code Editor & Isolated Preview',
                },
                {
                  id: 'files' as const,
                  label: 'Files',
                  icon: HardDrive,
                  title: 'Master File Tree, On-Device FS & Archive Backups',
                },
                {
                  id: 'terminal' as const,
                  label: 'Terminal',
                  icon: Terminal,
                  title: 'Interactive Linux Shell & Live Hardware Metrics',
                },
                {
                  id: 'test_train' as const,
                  label: 'Test & Train',
                  icon: FlaskConical,
                  title: 'Concept Training Suite, Vitest Runner & Live Benchmarks',
                },
                {
                  id: 'system' as const,
                  label: 'System',
                  icon: Cpu,
                  title: 'Architecture, Origin Nexus, JCS Contract & Model Settings',
                },
                {
                  id: 'publish' as const,
                  label: 'Publish',
                  icon: Globe,
                  title: 'Cloudflare/Genspark Shipping, Play Audit & Walkthrough',
                },
              ] as const
            ).map((domain) => {
              const Icon = domain.icon;
              const isSelected = activeDomain === domain.id;
              return (
                <button
                  key={domain.id}
                  type="button"
                  onClick={() => onChangeTab(lastSubTabByDomain[domain.id])}
                  title={domain.title}
                  aria-current={isSelected ? 'page' : undefined}
                  className={`mercury-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-display font-medium cursor-pointer whitespace-nowrap border transition-colors ${
                    isSelected
                      ? 'bg-white/[0.08] border-cyan-400/45 text-white shadow-[inset_0_-2px_0_rgba(34,211,238,0.8)]'
                      : 'bg-transparent border-transparent text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-cyan-300' : 'text-slate-400'
                    }`}
                  />
                  <span>{domain.label}</span>
                  {domain.id === 'files' &&
                    (onDeviceMode === 'native' || onDeviceMode === 'opfs') && (
                      <span className="text-[10px] font-mono text-emerald-300">
                        · {onDeviceMode === 'native' ? 'Host' : 'OPFS'}
                      </span>
                    )}
                  {domain.id === 'test_train' &&
                    (watchTestStatus?.isRunning ? (
                      <span className="text-[11px] font-mono tabular-nums text-cyan-200">
                        · Run
                      </span>
                    ) : watchTestStatus && watchTestStatus.total > 0 && watchMode ? (
                      <span
                        className={`text-[11px] font-mono tabular-nums ${
                          watchTestStatus.failed > 0 ? 'text-rose-300' : 'text-emerald-300'
                        }`}
                      >
                        · {watchTestStatus.passed}/{watchTestStatus.total}
                      </span>
                    ) : null)}
                </button>
              );
            })}
          </nav>

          {/* Route Bar on Wide Screens when Preview/Split Active */}
          {isLivePreviewVisible && (
            <div className="flex-1 max-w-xs hidden 2xl:flex items-center gap-1.5 bg-black/40 border border-slate-200/10 rounded-lg px-2.5 py-1 text-xs font-mono text-slate-300">
              <span className="text-[10px] text-cyan-300 uppercase shrink-0">
                {runtimeInfo.kind}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <input
                type="text"
                aria-label="Preview sandbox route"
                value={currentRoute}
                onChange={(e) => setCurrentRoute(e.target.value)}
                className="bg-transparent text-cyan-300 focus:outline-none w-full"
                title={`Active entry: ${runtimeInfo.entryPath}`}
              />
            </div>
          )}

          {/* Utility Controls (Right Cluster) */}
          <div className="flex items-center gap-1.5 shrink-0">
            {isLivePreviewVisible && (
              <>
                <MercuryTooltip content="Inspect preview elements inside the isolated iframe" placement="bottom">
                  <button
                    type="button"
                    onClick={() => {
                      setIsInspectMode((prev) => !prev);
                      if (isVisualEditMode) setIsVisualEditMode(false);
                    }}
                    className={`mercury-press flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer border whitespace-nowrap ${
                      isInspectMode
                        ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200 font-semibold'
                        : 'bg-black/30 border-slate-200/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Inspect</span>
                  </button>
                </MercuryTooltip>

                <MercuryTooltip content="Open live visual accent and spacing controls" placement="bottom">
                  <button
                    type="button"
                    onClick={() => {
                      setIsVisualEditMode((prev) => !prev);
                      if (isInspectMode) setIsInspectMode(false);
                    }}
                    className={`mercury-press flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium cursor-pointer border whitespace-nowrap ${
                      isVisualEditMode
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 font-semibold'
                        : 'bg-black/30 border-slate-200/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Visual Edit</span>
                  </button>
                </MercuryTooltip>

                <div className="flex items-center gap-0.5 bg-black/35 p-0.5 rounded-lg border border-slate-200/10">
                  <MercuryTooltip content="Desktop viewport (full width)" placement="bottom">
                    <button
                      type="button"
                      onClick={() => setViewport('desktop')}
                      aria-label="Desktop 1440px viewport"
                      className={`mercury-press p-1.5 rounded-md cursor-pointer ${
                        viewport === 'desktop' ? 'bg-white/15 text-cyan-300' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Monitor className="w-3.5 h-3.5" />
                    </button>
                  </MercuryTooltip>
                  <MercuryTooltip content="Tablet viewport (768px)" placement="bottom">
                    <button
                      type="button"
                      onClick={() => setViewport('tablet')}
                      aria-label="Tablet 768px viewport"
                      className={`mercury-press p-1.5 rounded-md cursor-pointer ${
                        viewport === 'tablet' ? 'bg-white/15 text-cyan-300' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Tablet className="w-3.5 h-3.5" />
                    </button>
                  </MercuryTooltip>
                  <MercuryTooltip content="Mobile viewport (375px)" placement="bottom">
                    <button
                      type="button"
                      onClick={() => setViewport('mobile')}
                      aria-label="Mobile 375px viewport"
                      className={`mercury-press p-1.5 rounded-md cursor-pointer ${
                        viewport === 'mobile' ? 'bg-white/15 text-cyan-300' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                  </MercuryTooltip>
                </div>

                <MercuryTooltip content="Capture & index live preview snapshot into local Vector Vault" placement="bottom">
                  <button
                    type="button"
                    data-testid="vectorize-snapshot-btn"
                    onClick={captureCurrentPreviewSnapshot}
                    disabled={isVectorizing}
                    className="mercury-press hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-black/30 hover:bg-white/10 text-cyan-300 border border-slate-200/10 text-xs font-mono tabular-nums cursor-pointer whitespace-nowrap"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>{isVectorizing ? 'Indexing...' : `Vec · ${vectorChunkCount}`}</span>
                  </button>
                </MercuryTooltip>
              </>
            )}

            <MercuryTooltip content="Reload isolated preview sandbox" placement="bottom">
              <button
                type="button"
                onClick={handleReload}
                aria-label="Reload preview frame"
                className="mercury-press p-1.5 rounded-lg bg-black/30 hover:bg-white/10 text-slate-300 hover:text-white border border-slate-200/10 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </MercuryTooltip>

            <MercuryTooltip content="Download standalone HTML bundle" placement="bottom">
              <button
                type="button"
                onClick={handleDownloadStandaloneHtml}
                aria-label="Download standalone sandbox HTML"
                className="mercury-press p-1.5 rounded-lg bg-black/30 hover:bg-white/10 text-slate-300 hover:text-white border border-slate-200/10 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </MercuryTooltip>

            <MercuryTooltip content="Toggle sandbox console log viewer and JS REPL" placement="bottom">
              <button
                type="button"
                data-testid="console-drawer-toggle"
                onClick={() => setIsConsoleDrawerOpen((prev) => !prev)}
                className={`mercury-press flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums border cursor-pointer whitespace-nowrap ${
                  logCounts.error > 0
                    ? 'bg-rose-950/60 border-rose-500/45 text-rose-200'
                    : isConsoleDrawerOpen
                    ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
                    : 'bg-black/30 border-slate-200/10 text-slate-300 hover:text-white'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Logs ({logs.length})</span>
              </button>
            </MercuryTooltip>

            <MercuryTooltip content="Open Model Hyperparameters & LiteRT Edge Settings" placement="bottom">
              <button
                type="button"
                onClick={() => onChangeTab('settings')}
                aria-label="Open Settings"
                className={`mercury-press p-1.5 rounded-lg border cursor-pointer ${
                  activeTab === 'settings'
                    ? 'bg-cyan-500/20 border-cyan-400/45 text-cyan-200'
                    : 'bg-black/30 border-slate-200/10 text-slate-400 hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
              </button>
            </MercuryTooltip>
          </div>
        </div>

        {/* Row 2: Stacked Contextual Domain Sub-Tabs */}
        <div
          role="tablist"
          aria-label="Domain Sub-Views"
          className="flex items-center justify-between px-3 py-1.5 bg-[#050811]/80 gap-2 overflow-x-auto scrollbar-none"
        >
          <div className="flex items-center gap-1 shrink-0 whitespace-nowrap">
            {activeDomain === 'canvas' && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'split'}
                  data-testid="tab-split"
                  onClick={() => onChangeTab('split')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'split'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>Split</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'code'}
                  data-testid="tab-code"
                  onClick={() => onChangeTab('code')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'code'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Code className="w-3.5 h-3.5" />
                  <span>Code</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'preview'}
                  data-testid="tab-preview"
                  onClick={() => onChangeTab('preview')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'preview'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>
                {onReturnToStudioFoyer && (
                  <button
                    type="button"
                    onClick={onReturnToStudioFoyer}
                    className="mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border border-transparent text-slate-400 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
                  >
                    <Presentation className="w-3.5 h-3.5" />
                    <span>Studio Foyer</span>
                  </button>
                )}
              </>
            )}

            {activeDomain === 'files' && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'files'}
                  onClick={() => onChangeTab('files')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'files'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>Workspace &amp; On-Device FS</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'backups'}
                  onClick={() => onChangeTab('backups')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'backups'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Scripts &amp; Backups</span>
                </button>
                {renderCommits && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'commits'}
                    onClick={() => onChangeTab('commits')}
                    className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                      activeTab === 'commits'
                        ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                        : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>Commits</span>
                  </button>
                )}
              </>
            )}

            {activeDomain === 'terminal' && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'terminal'}
                  onClick={() => onChangeTab('terminal')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'terminal'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Linux Shell</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'metrics'}
                  onClick={() => onChangeTab('metrics')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'metrics'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Hardware Metrics</span>
                </button>
              </>
            )}

            {activeDomain === 'test_train' && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'training'}
                  data-testid="tab-training"
                  onClick={() => onChangeTab('training')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'training'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Training Suite</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'testing'}
                  data-testid="tab-testing"
                  onClick={() => onChangeTab('testing')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'testing'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>Vitest Runner</span>
                  {watchTestStatus?.isRunning ? (
                    <span className="text-[11px] font-mono tabular-nums text-cyan-200">
                      · Running
                    </span>
                  ) : watchTestStatus && watchTestStatus.total > 0 && watchMode ? (
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        watchTestStatus.failed > 0 ? 'text-rose-200' : 'text-emerald-300'
                      }`}
                    >
                      · {watchTestStatus.passed}/{watchTestStatus.total}
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'benchmarks'}
                  data-testid="tab-benchmarks"
                  onClick={() => onChangeTab('benchmarks')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'benchmarks'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Gauge className="w-3.5 h-3.5" />
                  <span>Live Benchmarks</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'jarvis'}
                  data-testid="tab-jarvis"
                  onClick={() => onChangeTab('jarvis')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'jarvis'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Jarvis Local</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'duality'}
                  data-testid="tab-duality"
                  onClick={() => onChangeTab('duality')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'duality'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Ultra-Duality</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'immune'}
                  data-testid="tab-immune"
                  onClick={() => onChangeTab('immune')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'immune'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Immune Loop</span>
                </button>
              </>
            )}

            {activeDomain === 'system' && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'architecture'}
                  onClick={() => onChangeTab('architecture')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'architecture'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Architecture</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'origin_nexus'}
                  onClick={() => onChangeTab('origin_nexus')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'origin_nexus'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Origin Nexus</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'contract'}
                  onClick={() => onChangeTab('contract')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'contract'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Contract</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'settings'}
                  onClick={() => onChangeTab('settings')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'settings'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Model Settings</span>
                </button>
              </>
            )}

            {activeDomain === 'publish' && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'publish'}
                  onClick={() => onChangeTab('publish')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'publish'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Cloud &amp; Hosting</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'play_audit'}
                  onClick={() => onChangeTab('play_audit')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'play_audit'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Play Audit</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'tutorial'}
                  onClick={() => onChangeTab('tutorial')}
                  className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap border ${
                    activeTab === 'tutorial'
                      ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-100 font-semibold'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Tutorial</span>
                </button>
              </>
            )}
          </div>

          <span className="hidden md:inline font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
            {files.length} files · {activeFilePath || runtimeInfo.entryPath}
          </span>
        </div>
      </div>

      {/* Inspect Mode Banner Overlay */}
      {isLivePreviewVisible && isInspectMode && (
        <div className="relative z-10 bg-cyan-950/90 border-b border-cyan-800/80 px-4 py-2 text-xs flex items-center justify-between gap-3 text-cyan-200 shrink-0 animate-fadeIn">
          <div className="flex items-center gap-2 min-w-0">
            <Search className="w-4 h-4 text-cyan-400 animate-pulse shrink-0" />
            <span className="truncate">
              <strong>Inspect Mode Active:</strong> Click any rendered element inside the isolated sandbox iframe to inspect its tag, classes, and dimensions.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsInspectMode(false)}
            aria-label="Close Inspect Mode"
            className="mercury-press p-1 rounded text-cyan-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Visual Edit Mode Styling Bar */}
      {isLivePreviewVisible && isVisualEditMode && (
        <div className="relative z-10 bg-amber-950/90 border-b border-amber-800/80 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-3 text-amber-200 shrink-0 animate-fadeIn">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 font-bold text-white">
              <Edit3 className="w-4 h-4 text-amber-400" />
              <span>Visual Tweaker:</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-amber-300">Accent:</span>
              {(['cyan', 'amber', 'emerald', 'purple'] as const).map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setVisualAccent(color)}
                  aria-label={`Select ${color} accent`}
                  className={`mercury-press w-5 h-5 rounded-full border cursor-pointer ${
                    visualAccent === color ? 'ring-2 ring-white scale-110' : 'opacity-70'
                  } ${
                    color === 'cyan'
                      ? 'bg-cyan-500 border-cyan-300'
                      : color === 'amber'
                      ? 'bg-amber-500 border-amber-300'
                      : color === 'emerald'
                      ? 'bg-emerald-500 border-emerald-300'
                      : 'bg-purple-500 border-purple-300'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-amber-300">Density:</span>
              {(['compact', 'normal', 'spacious'] as const).map((pad) => (
                <button
                  key={pad}
                  type="button"
                  onClick={() => setVisualPadding(pad)}
                  className={`px-2 py-0.5 rounded text-[11px] capitalize cursor-pointer border ${
                    visualPadding === pad
                      ? 'bg-amber-500/30 border-amber-300/60 text-white'
                      : 'bg-black/25 border-white/10 text-amber-200/80'
                  }`}
                >
                  {pad}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (onSendInspectToChat) {
                  onSendInspectToChat(
                    `Update the UI styling with ${visualAccent} accent and ${visualPadding} layout spacing.`
                  );
                }
              }}
              className="mercury-press px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg cursor-pointer whitespace-nowrap"
            >
              Apply Tweaks via Codex AI
            </button>
            <button
              type="button"
              onClick={() => setIsVisualEditMode(false)}
              aria-label="Close Visual Edit Mode"
              className="mercury-press p-1 rounded text-amber-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Selected Element Inspect Card Overlay */}
      {selectedElement && isLivePreviewVisible && isInspectMode && (
        <div className="relative z-10 mercury-crest-panel mx-3 mt-2 p-3 glass-surface-2 rounded-2xl flex items-center justify-between gap-3 text-xs animate-fadeIn shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-cyan-950/80 text-cyan-400 font-mono text-[11px] font-bold border border-cyan-500/30">
                &lt;{selectedElement.tag}&gt;
              </span>
              {selectedElement.dimensions && (
                <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                  {selectedElement.dimensions}
                </span>
              )}
              <span className="text-white font-medium truncate">{selectedElement.text}</span>
            </div>
            <div className="text-[11px] font-mono text-slate-400 truncate mt-1">
              Classes: <span className="text-cyan-300">{selectedElement.classes}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (onSendInspectToChat) {
                  onSendInspectToChat(
                    `Refactor element <${selectedElement.tag}> (classes: "${selectedElement.classes}", size: ${selectedElement.dimensions}): `
                  );
                }
              }}
              className="mercury-press px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask AI to Tweak</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedElement(null)}
              aria-label="Dismiss Inspect Card"
              className="mercury-press p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-h-0 overflow-hidden bg-transparent flex justify-center items-center">
        {activeTab === 'preview' && (
          <div className="relative flex flex-col p-2.5 h-full w-full min-h-0 bg-transparent">
            {renderActiveSnippetBanner()}
            <div className="flex items-center justify-between px-3 py-1.5 mb-2 rounded-xl bg-black/35 border border-white/10 text-[11px] font-mono text-slate-400 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="text-slate-200 font-semibold truncate">{runtimeInfo.entryPath}</span>
                <span className="text-slate-500">·</span>
                <span className="text-emerald-300 tabular-nums">
                  {isSyncPending ? 'Bundling...' : 'Isolated Sandbox Ready'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onChangeTab('split')}
                className="mercury-press inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 hover:bg-cyan-500/25 cursor-pointer whitespace-nowrap"
              >
                <Columns2 className="w-3 h-3" />
                <span>Open Split View</span>
              </button>
            </div>
            {renderSandboxFrame('Codex Live App Preview')}
          </div>
        )}

        {activeTab === 'split' && (
          <div
            ref={splitContainerRef}
            data-testid="split-screen-runner"
            className="w-full h-full flex flex-col lg:flex-row min-h-0 overflow-hidden"
          >
            {/* Left Pane: Code Editor */}
            <div
              style={isDesktopLayout ? { width: `${splitRatio}%` } : undefined}
              className="h-1/2 lg:h-full w-full lg:w-auto min-h-0 min-w-0 overflow-hidden border-b lg:border-b-0 border-white/10 flex flex-col shrink-0"
            >
              {renderCodeEditor}
            </div>

            {/* Interactive Resizable Divider (Desktop) */}
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="vertical"
              aria-label="Resize code and preview split panes"
              aria-valuemin={25}
              aria-valuemax={75}
              aria-valuenow={splitRatio}
              data-testid="split-resizer"
              onMouseDown={() => setIsDraggingSplit(true)}
              onDoubleClick={() => setSplitRatio(50)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  setSplitRatio((r) => Math.max(25, r - 4));
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  setSplitRatio((r) => Math.min(75, r + 4));
                }
              }}
              title="Drag to resize panes · Double-click to reset 50/50"
              className={`hidden lg:flex w-2 shrink-0 items-center justify-center cursor-col-resize select-none transition-colors border-x border-white/10 ${
                isDraggingSplit ? 'bg-cyan-500/30' : 'bg-slate-900/75 hover:bg-cyan-500/20'
              }`}
            >
              <span className="w-0.5 h-10 rounded-full bg-slate-400/60" />
            </div>

            {/* Right Pane: Isolated Live Preview Sandbox */}
            <div className="flex-1 h-1/2 lg:h-full min-h-0 min-w-0 flex flex-col bg-slate-950/60 overflow-hidden">
              {activeSnippet && (
                <div className="px-2.5 pt-2 shrink-0">
                  {renderActiveSnippetBanner()}
                </div>
              )}
              <div className="flex items-center justify-between px-3 py-1.5 bg-black/35 border-b border-white/10 text-[11px] font-mono text-slate-400 shrink-0 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Eye className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="text-slate-200 font-semibold truncate">{runtimeInfo.entryPath}</span>
                  <span className="hidden sm:inline text-emerald-300 tabular-nums">
                    {isSyncPending ? '· Updating' : '· Live'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSplitRatio((r) => (r === 50 ? 35 : 50))}
                    className="hidden lg:inline-flex px-1.5 py-0.5 rounded bg-slate-900 border border-white/10 text-[10px] text-slate-300 hover:border-cyan-400/40 tabular-nums cursor-pointer whitespace-nowrap"
                    title="Toggle 50/50 or 35/65 pane ratio"
                  >
                    {splitRatio}/{100 - splitRatio}
                  </button>
                  <span className="text-cyan-300 uppercase text-[10px] whitespace-nowrap font-mono">
                    {runtimeInfo.kind} sandbox
                  </span>
                </div>
              </div>
              {renderSandboxFrame('Codex Split-Screen Live Preview')}
            </div>
          </div>
        )}

        {activeTab === 'files' && renderFileExplorer}

        {activeTab === 'contract' && renderContract}

        {activeTab === 'code' && renderCodeEditor}

        <div
          className={
            activeTab === 'testing'
              ? 'flex-1 w-full h-full flex flex-col min-h-0 overflow-hidden'
              : 'hidden'
          }
        >
          {renderTesting}
        </div>

        {activeTab === 'training' && renderTrainingSuite}

        {activeTab === 'benchmarks' && renderBenchmarks}

        {activeTab === 'jarvis' && renderJarvis}

        {activeTab === 'duality' && renderDuality}
        {activeTab === 'immune' && renderImmune}

        {activeTab === 'terminal' && renderTerminal}

        {activeTab === 'metrics' && renderMetrics}

        {activeTab === 'commits' && renderCommits}

        {activeTab === 'publish' && renderPublish}

        {activeTab === 'play_audit' && renderPlayAudit}

        {activeTab === 'backups' && renderBackups}

        {activeTab === 'architecture' && renderArchitecture}

        {activeTab === 'origin_nexus' && renderOriginNexus}

        {activeTab === 'settings' && renderSettings}

        {activeTab === 'tutorial' && renderTutorial}
      </div>

      {/* Bottom Interactive Console Log Viewer Drawer */}
      <ArtifactConsoleDrawer
        logs={logs}
        isOpen={isConsoleDrawerOpen}
        isLivePreviewVisible={isLivePreviewVisible}
        onClearLogs={handleConsoleClear}
        onClose={() => setIsConsoleDrawerOpen(false)}
        onEvaluateExpression={handleEvaluateExpression}
      />
    </div>
  );
};
