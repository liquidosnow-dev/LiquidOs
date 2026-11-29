import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { ProjectFile } from '../types';
import { bundlePreviewHtml, detectPreviewRuntime } from '../utils/toolExecutor';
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
  Send,
  Maximize2,
  Minimize2,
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
  | 'terminal'
  | 'metrics'
  | 'commits'
  | 'publish'
  | 'play_audit'
  | 'backups'
  | 'architecture'
  | 'settings'
  | 'tutorial';

interface ConsoleLog {
  id: string;
  level: 'log' | 'warn' | 'error';
  message: string;
  timestamp: number;
}

interface PreviewCanvasProps {
  files: ProjectFile[];
  activeFilePath?: string;
  activeTab: WorkspaceTabType;
  onChangeTab: (tab: WorkspaceTabType) => void;
  renderFileExplorer?: React.ReactNode;
  renderContract?: React.ReactNode;
  renderCodeEditor?: React.ReactNode;
  renderTesting?: React.ReactNode;
  renderTerminal?: React.ReactNode;
  renderMetrics?: React.ReactNode;
  renderCommits?: React.ReactNode;
  renderPublish?: React.ReactNode;
  renderPlayAudit?: React.ReactNode;
  renderBackups?: React.ReactNode;
  renderArchitecture?: React.ReactNode;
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
  renderFileExplorer,
  renderContract,
  renderCodeEditor,
  renderTesting,
  renderTerminal,
  renderMetrics,
  renderCommits,
  renderPublish,
  renderPlayAudit,
  renderBackups,
  renderArchitecture,
  renderSettings,
  renderTutorial,
  onSendInspectToChat,
  watchMode = false,
  watchTestStatus = null,
  onDeviceMode = 'disconnected',
}) => {
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [currentRoute, setCurrentRoute] = useState('/');
  const [logs, setLogs] = useState<ConsoleLog[]>([]);
  const [logFilter, setLogFilter] = useState<'all' | 'log' | 'warn' | 'error'>('all');
  const [logSearch, setLogSearch] = useState('');
  const [consoleCommand, setConsoleCommand] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [isConsoleDrawerOpen, setIsConsoleDrawerOpen] = useState(true);
  const [isConsoleExpanded, setIsConsoleExpanded] = useState(false);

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
  const [selectedElement, setSelectedElement] = useState<{
    tag: string;
    classes: string;
    text: string;
    dimensions: string;
  } | null>(null);

  // Visual Edit state controls
  const [visualAccent, setVisualAccent] = useState<'cyan' | 'amber' | 'emerald' | 'purple'>('cyan');
  const [visualPadding, setVisualPadding] = useState<'compact' | 'normal' | 'spacious'>('normal');

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const consoleScrollRef = useRef<HTMLDivElement>(null);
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

  const runtimeInfo = useMemo(
    () => detectPreviewRuntime(debouncedFiles, activeFilePath),
    [debouncedFiles, activeFilePath]
  );
  const bundledHtml = useMemo(
    () => bundlePreviewHtml(debouncedFiles, activeFilePath),
    [debouncedFiles, activeFilePath]
  );
  const isLivePreviewVisible = activeTab === 'preview' || activeTab === 'split';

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

  const syncIframeBridgeModes = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'SANDBOX_SET_INSPECT', enabled: isInspectMode }, '*');
    if (isVisualEditMode) {
      win.postMessage(
        {
          type: 'SANDBOX_SET_VISUAL_TWEAKS',
          accent: visualAccent,
          padding: visualPadding,
        },
        '*'
      );
    }
  }, [isInspectMode, isVisualEditMode, visualAccent, visualPadding]);

  useEffect(() => {
    syncIframeBridgeModes();
  }, [syncIframeBridgeModes]);

  // Listen for console logs, clears, and inspect selections from the isolated iframe
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (!e.data || typeof e.data !== 'object') return;
      if (e.data.type === 'SANDBOX_CONSOLE') {
        const level: ConsoleLog['level'] =
          e.data.level === 'error' || e.data.level === 'warn' ? e.data.level : 'log';
        setLogs((prev) => [
          ...prev.slice(-199),
          {
            id: `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
            level,
            message: String(e.data.message ?? ''),
            timestamp: e.data.timestamp || Date.now(),
          },
        ]);
      } else if (e.data.type === 'SANDBOX_CONSOLE_CLEAR') {
        setLogs([]);
      } else if (e.data.type === 'SANDBOX_INSPECT_SELECT' && e.data.element) {
        setSelectedElement({
          tag: String(e.data.element.tag || 'element'),
          classes: String(e.data.element.classes || ''),
          text: String(e.data.element.text || ''),
          dimensions: String(e.data.element.dimensions || ''),
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Auto-scroll console log viewer to newest entry when open
  useEffect(() => {
    if (isConsoleDrawerOpen && consoleScrollRef.current) {
      consoleScrollRef.current.scrollTop = consoleScrollRef.current.scrollHeight;
    }
  }, [logs.length, isConsoleDrawerOpen]);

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
  };

  const handleDownloadStandaloneHtml = () => {
    const bundled = bundlePreviewHtml(files, activeFilePath);
    const blob = new Blob([bundled], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${runtimeInfo.entryPath.replace(/[/\\]/g, '_') || 'sandbox'}.preview.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunConsoleEval = (e: React.FormEvent) => {
    e.preventDefault();
    const expr = consoleCommand.trim();
    if (!expr) return;
    setLogs((prev) => [
      ...prev.slice(-199),
      {
        id: `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        level: 'log',
        message: `> ${expr}`,
        timestamp: Date.now(),
      },
    ]);
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: 'SANDBOX_EVAL',
        code: expr,
      },
      '*'
    );
    setConsoleCommand('');
  };

  const getViewportWidthClass = () => {
    switch (viewport) {
      case 'desktop':
        return 'w-full h-full';
      case 'tablet':
        return 'w-[768px] max-w-full h-full shadow-2xl border-x border-slate-700/60 my-auto rounded-lg';
      case 'mobile':
        return 'w-[375px] max-w-full h-full shadow-2xl border-x border-slate-700/60 my-auto rounded-2xl overflow-hidden';
    }
  };

  const logCounts = useMemo(() => {
    let log = 0;
    let warn = 0;
    let error = 0;
    for (const item of logs) {
      if (item.level === 'error') error += 1;
      else if (item.level === 'warn') warn += 1;
      else log += 1;
    }
    return { all: logs.length, log, warn, error };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((l) => {
      if (logFilter !== 'all' && l.level !== logFilter) return false;
      if (q && !l.message.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [logs, logFilter, logSearch]);

  const renderSandboxFrame = (title: string) => (
    <div className="relative flex-1 flex items-center justify-center p-2 min-h-0 w-full overflow-hidden">
      <div
        className={`mercury-crest-panel glass-surface-2 p-1.5 rounded-2xl transition-all duration-200 flex justify-center ${getViewportWidthClass()}`}
      >
        <iframe
          key={reloadKey}
          ref={iframeRef}
          title={title}
          data-testid="live-preview-iframe"
          srcDoc={bundledHtml}
          sandbox="allow-scripts allow-forms allow-modals"
          onLoad={syncIframeBridgeModes}
          className={`w-full h-full border-none rounded-xl bg-slate-950 shadow-xl ${
            isDraggingSplit ? 'pointer-events-none' : ''
          }`}
        />
      </div>
    </div>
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

      {/* Top Navigation & Workspace Tabs Bar */}
      <div className="relative z-10 flex items-center justify-between px-3 py-2 glass-surface-1 border-x-0 border-t-0 gap-2 shrink-0 overflow-x-auto scrollbar-none">
        {/* Primary Canvas Mode Segmented Tabs (Code | Split | Preview) + Secondary Workspace Tabs */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="Live Canvas View Modes"
            className="flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-cyan-400/25 shrink-0 whitespace-nowrap shadow-inner"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'code'}
              data-testid="tab-code"
              onClick={() => onChangeTab('code')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'code'
                  ? 'bg-cyan-500/20 text-cyan-100 shadow-sm font-semibold border border-cyan-400/45'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>Code</span>
            </button>

            <MercuryTooltip content="Split-screen live code editor and isolated artifact sandbox" placement="bottom">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'split'}
                data-testid="tab-split"
                onClick={() => onChangeTab('split')}
                className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                  activeTab === 'split'
                    ? 'bg-cyan-500/20 text-cyan-100 shadow-sm font-semibold border border-cyan-400/45'
                    : 'text-slate-300 hover:text-white border border-transparent'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Split</span>
              </button>
            </MercuryTooltip>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'preview'}
              data-testid="tab-preview"
              onClick={() => onChangeTab('preview')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'preview'
                  ? 'bg-cyan-500/20 text-cyan-100 shadow-sm font-semibold border border-cyan-400/45'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
          </div>

          <div className="flex items-center gap-1 bg-black/35 p-1 rounded-xl border border-white/15 shrink-0 whitespace-nowrap">
            <button
              type="button"
              onClick={() => onChangeTab('files')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'files'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="Master File Tree Showcase (/home/user/webapp) & On-Device FS"
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Files</span>
              {(onDeviceMode === 'native' || onDeviceMode === 'opfs') && (
                <span
                  className={`text-[10px] font-mono ${
                    activeTab === 'files' ? 'text-emerald-100' : 'text-emerald-400'
                  }`}
                >
                  · {onDeviceMode === 'native' ? 'Host' : 'OPFS'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('contract')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'contract'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="AN-EVC-001 Cross-Runtime Canonicalization & Authority Boundary"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Contract</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('testing')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'testing'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="Live Vitest Unit Runner & V8 Coverage Analysis"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Testing</span>
              {watchTestStatus?.isRunning ? (
                <span className="text-[11px] font-mono tabular-nums text-cyan-200">
                  · Running
                </span>
              ) : watchTestStatus && watchTestStatus.total > 0 && watchMode ? (
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    watchTestStatus.failed > 0
                      ? 'text-rose-200'
                      : activeTab === 'testing'
                      ? 'text-emerald-100'
                      : 'text-emerald-400'
                  }`}
                >
                  · {watchTestStatus.passed}/{watchTestStatus.total}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('terminal')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'terminal'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="Interactive Linux Shell"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Terminal</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('metrics')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'metrics'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="Real-Time CPU/GPU & RAM Telemetry"
            >
              <Activity className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Metrics</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('settings')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'settings'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="Apollo Model Hyperparameters & LiteRT Edge"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Settings</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('publish')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'publish'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="Genspark Hosting, Cloudflare, GitHub & Play Store"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Publish</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('play_audit')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'play_audit'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="Google Play Store Readiness & Full-Scale Audit"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Play Audit</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('backups')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'backups'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="Scripts & Downloadable Archives"
            >
              <Archive className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Backups</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('tutorial')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'tutorial'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="Handoff Walkthrough Guide"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Tutorial</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('architecture')}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
                activeTab === 'architecture'
                  ? 'glass-surface-2 text-white shadow-sm font-semibold border-slate-200/35'
                  : 'text-slate-300 hover:text-white border border-transparent'
              }`}
              title="LiquidOS Pi Pipeline & Vault Architecture"
            >
              <Cpu className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Architecture</span>
            </button>
          </div>
        </div>

        {/* Route / Address Bar (Shown in preview / split mode on wide screens) */}
        {isLivePreviewVisible && (
          <div className="flex-1 max-w-xs hidden 2xl:flex items-center gap-1.5 bg-black/35 border border-white/15 rounded-xl px-2.5 py-1 text-xs font-mono text-slate-300">
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 uppercase shrink-0">
              {runtimeInfo.kind}
            </span>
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

        {/* Viewport, Inspect, Export & Console Controls */}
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
                  className={`mercury-press flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium cursor-pointer border whitespace-nowrap ${
                    isInspectMode
                      ? 'glass-surface-2 border-cyan-400/50 text-cyan-200 font-bold shadow-sm'
                      : 'bg-black/35 border-white/15 text-slate-300 hover:text-white'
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
                  className={`mercury-press flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium cursor-pointer border whitespace-nowrap ${
                    isVisualEditMode
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 font-bold shadow-sm'
                      : 'bg-black/35 border-white/15 text-slate-300 hover:text-white'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Visual Edit</span>
                </button>
              </MercuryTooltip>

              {/* Viewport switcher */}
              <div className="flex items-center gap-1 bg-black/35 p-1 rounded-xl border border-white/15">
                <MercuryTooltip content="Desktop viewport (full width)" placement="bottom">
                  <button
                    type="button"
                    onClick={() => setViewport('desktop')}
                    aria-label="Desktop 1440px viewport"
                    className={`mercury-press p-1.5 rounded-lg cursor-pointer ${
                      viewport === 'desktop' ? 'bg-white/15 text-cyan-300' : 'text-slate-300 hover:text-white'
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
                    className={`mercury-press p-1.5 rounded-lg cursor-pointer ${
                      viewport === 'tablet' ? 'bg-white/15 text-cyan-300' : 'text-slate-300 hover:text-white'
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
                    className={`mercury-press p-1.5 rounded-lg cursor-pointer ${
                      viewport === 'mobile' ? 'bg-white/15 text-cyan-300' : 'text-slate-300 hover:text-white'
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
                  className="mercury-press hidden sm:flex items-center gap-1 px-2 py-1 rounded-xl bg-black/35 hover:bg-white/10 text-cyan-300 border border-white/15 text-xs font-mono tabular-nums cursor-pointer whitespace-nowrap"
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
              className="mercury-press p-1.5 rounded-xl bg-black/35 hover:bg-white/10 text-slate-300 hover:text-white border border-white/15 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </MercuryTooltip>

          <MercuryTooltip content="Download standalone HTML bundle" placement="bottom">
            <button
              type="button"
              onClick={handleDownloadStandaloneHtml}
              aria-label="Download standalone sandbox HTML"
              className="mercury-press p-1.5 rounded-xl bg-black/35 hover:bg-white/10 text-slate-300 hover:text-white border border-white/15 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </MercuryTooltip>

          <MercuryTooltip content="Toggle sandbox console log viewer and JS REPL" placement="bottom">
            <button
              type="button"
              data-testid="console-drawer-toggle"
              onClick={() => setIsConsoleDrawerOpen((prev) => !prev)}
              className={`mercury-press flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono tabular-nums border cursor-pointer whitespace-nowrap ${
                logCounts.error > 0
                  ? 'bg-rose-950/60 border-rose-500/45 text-rose-200'
                  : isConsoleDrawerOpen
                  ? 'glass-surface-2 border-cyan-400/40 text-cyan-200'
                  : 'bg-black/35 border-white/15 text-slate-300 hover:text-white'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Logs ({logs.length})</span>
            </button>
          </MercuryTooltip>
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
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 uppercase text-[10px] whitespace-nowrap">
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

        {activeTab === 'terminal' && renderTerminal}

        {activeTab === 'metrics' && renderMetrics}

        {activeTab === 'commits' && renderCommits}

        {activeTab === 'publish' && renderPublish}

        {activeTab === 'play_audit' && renderPlayAudit}

        {activeTab === 'backups' && renderBackups}

        {activeTab === 'architecture' && renderArchitecture}

        {activeTab === 'settings' && renderSettings}

        {activeTab === 'tutorial' && renderTutorial}
      </div>

      {/* Bottom Interactive Console Log Viewer Drawer */}
      {isConsoleDrawerOpen && (
        <div
          data-testid="sandbox-console-drawer"
          className={`relative z-10 border-t border-white/15 glass-surface-1 flex flex-col font-mono text-xs shrink-0 shadow-2xl transition-all ${
            isConsoleExpanded ? 'h-72' : 'h-44'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between px-3 py-1.5 bg-black/40 border-b border-white/10 text-slate-400 gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <Terminal className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-semibold text-slate-200">Sandbox Console</span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                · {filteredLogs.length}/{logs.length} events
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Filter logs..."
                aria-label="Filter console logs"
                className="w-28 sm:w-36 px-2 py-0.5 rounded-md bg-slate-950/90 border border-white/10 text-[11px] text-slate-200 placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
              />

              {(['all', 'log', 'warn', 'error'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLogFilter(lvl)}
                  className={`mercury-press px-1.5 py-0.5 rounded text-[10px] uppercase tabular-nums cursor-pointer whitespace-nowrap ${
                    logFilter === lvl
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/45'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {lvl} ({logCounts[lvl]})
                </button>
              ))}

              <button
                type="button"
                onClick={() => setLogs([])}
                className="mercury-press ml-1 px-1.5 py-0.5 rounded text-[11px] hover:text-slate-100 cursor-pointer whitespace-nowrap"
                title="Clear console logs"
              >
                Clear
              </button>

              <button
                type="button"
                onClick={() => setIsConsoleExpanded((prev) => !prev)}
                aria-label={isConsoleExpanded ? 'Compact console height' : 'Expand console height'}
                className="mercury-press p-1 rounded hover:text-slate-100 cursor-pointer"
                title={isConsoleExpanded ? 'Compact console height' : 'Expand console height'}
              >
                {isConsoleExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setIsConsoleDrawerOpen(false)}
                aria-label="Close Console Drawer"
                className="mercury-press p-1 rounded hover:text-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            ref={consoleScrollRef}
            className="flex-1 overflow-y-auto px-3 py-1.5 space-y-1 font-mono min-h-0"
          >
            {filteredLogs.length === 0 ? (
              <div className="text-slate-500 italic py-1">
                {logs.length === 0
                  ? 'No console logs recorded yet. Run code or type an expression below.'
                  : 'No console logs match the active filter.'}
              </div>
            ) : (
              filteredLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-2 py-0.5 border-b border-white/[0.03] last:border-b-0">
                  <span className="text-slate-500 shrink-0 tabular-nums">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  <span
                    className={`shrink-0 uppercase text-[10px] font-bold px-1.5 py-0.2 rounded ${
                      log.level === 'error'
                        ? 'bg-rose-950 text-rose-300 border border-rose-500/30'
                        : log.level === 'warn'
                        ? 'bg-amber-950 text-amber-300 border border-amber-500/30'
                        : 'bg-slate-800 text-cyan-300 border border-slate-700'
                    }`}
                  >
                    {log.level}
                  </span>
                  <span
                    className={`whitespace-pre-wrap break-all ${
                      log.level === 'error'
                        ? 'text-rose-200'
                        : log.level === 'warn'
                        ? 'text-amber-200'
                        : 'text-slate-200'
                    }`}
                  >
                    {log.message}
                  </span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleRunConsoleEval}
            className="flex items-center gap-2 px-3 py-1.5 bg-black/45 border-t border-white/10 shrink-0"
          >
            <span className="text-cyan-400 font-bold">&gt;</span>
            <input
              type="text"
              aria-label="Sandbox JS evaluator"
              value={consoleCommand}
              onChange={(e) => setConsoleCommand(e.target.value)}
              placeholder={
                isLivePreviewVisible
                  ? 'Evaluate JS inside isolated preview iframe (e.g. document.title)...'
                  : 'Switch to Split or Preview mode to run sandbox JS expressions'
              }
              disabled={!isLivePreviewVisible}
              className="flex-1 bg-transparent text-slate-200 placeholder:text-slate-500 focus:outline-none text-xs font-mono"
            />
            <button
              type="submit"
              disabled={!isLivePreviewVisible || !consoleCommand.trim()}
              className="mercury-press px-2.5 py-0.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3 h-3" />
              <span>Run</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
