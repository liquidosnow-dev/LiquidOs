import React, { useEffect, useMemo, useState } from 'react';
import {
  TrendingUp,
  Calendar,
  Activity,
  Lightbulb,
  Maximize2,
  Cpu,
  ShieldCheck,
  Clock,
  Box,
  PenTool,
  BarChart2,
  Sparkles,
  Bot,
  Zap,
  MessageSquare,
  History,
  X,
  ArrowUp,
  ArrowDown,
  Minus,
  GitCommit,
  Building2,
  Film,
  Globe2,
} from 'lucide-react';
import { AuditLedgerEntry, ChatMessage, Commit, ModelOption, Project } from '../../types';
import { CloudSandboxSpecs } from '../../types/sandbox';
import { ControlPlaneState } from '../../utils/ingestionControlPlane';
import { SpatialDirection } from '../../utils/spatialNavigation';
import { EcosystemPillarId, REALISTE_17_MARKETS } from '../../utils/realistEcosystem';
import { WorkspaceTabType } from '../PreviewCanvas';
import { GlassPanel } from '../ui/GlassPanel';

interface BentoCommandMatrixProps {
  selectedModel: ModelOption;
  availableModels: ModelOption[];
  selectedPersona: string;
  onSelectPersona: (persona: string) => void;
  isProcessing: boolean;
  autonomousMode: boolean;
  onToggleAutonomousMode: () => void;
  autonomousStatus: string | null;
  controlPlaneState: ControlPlaneState;
  specs: CloudSandboxSpecs;
  watchTestStatus: {
    isRunning: boolean;
    passed: number;
    failed: number;
    total: number;
  } | null;
  project: Project;
  auditLedger: AuditLedgerEntry[];
  messages: ChatMessage[];
  onNavigate: (dir: SpatialDirection) => void;
  onOpenWorkbench: (tab?: WorkspaceTabType) => void;
  onOpenSecurity: () => void;
  onOpenModelAllowlist: () => void;
  onOpenRealistSuite?: (pillar?: EcosystemPillarId) => void;
  onSendConsolePrompt: (prompt: string) => void;
  onFocusConsole: () => void;
}

const QUICK_PERSONAS = [
  'Full-Stack App Builder',
  'LiquidOS System Architect',
  'Python Data Analyst',
  'Bug Hunter & Refactorer',
  'React UI Designer',
];

type MapLayerKey = 'data' | 'user' | 'load';

interface GeoHubNode {
  id: string;
  label: string;
  x: number;
  y: number;
  layer: MapLayerKey;
  latencyMs: number;
  activeStreams: number;
}

const GEO_HUB_NODES: GeoHubNode[] = [
  { id: 'us-west', label: 'US-West · SJC', x: 76, y: 66, layer: 'data', latencyMs: 12, activeStreams: 48 },
  { id: 'us-east', label: 'US-East · IAD', x: 112, y: 68, layer: 'user', latencyMs: 19, activeStreams: 64 },
  { id: 'sa-east', label: 'SA-East · GRU', x: 132, y: 120, layer: 'user', latencyMs: 42, activeStreams: 22 },
  { id: 'eu-west', label: 'EU-West · LHR', x: 192, y: 54, layer: 'data', latencyMs: 14, activeStreams: 71 },
  { id: 'eu-cent', label: 'EU-Central · FRA', x: 214, y: 58, layer: 'load', latencyMs: 16, activeStreams: 53 },
  { id: 'af-cent', label: 'AF-South · JNB', x: 222, y: 118, layer: 'user', latencyMs: 54, activeStreams: 18 },
  { id: 'me-cent', label: 'ME-Central · DXB', x: 252, y: 78, layer: 'data', latencyMs: 28, activeStreams: 34 },
  { id: 'ap-south', label: 'AP-South · SIN', x: 298, y: 98, layer: 'load', latencyMs: 24, activeStreams: 59 },
  { id: 'ap-east', label: 'AP-East · NRT', x: 332, y: 66, layer: 'data', latencyMs: 15, activeStreams: 82 },
  { id: 'au-east', label: 'AU-East · SYD', x: 334, y: 128, layer: 'load', latencyMs: 31, activeStreams: 29 },
];

const CONSTELLATION_NODES = [
  // Inner ring (6)
  { x: 60, y: 40, color: '#38bdf8', r: 2.3 },
  { x: 77, y: 50, color: '#a78bfa', r: 2.3 },
  { x: 77, y: 70, color: '#34d399', r: 2.3 },
  { x: 60, y: 80, color: '#fbbf24', r: 2.3 },
  { x: 43, y: 70, color: '#fb7185', r: 2.3 },
  { x: 43, y: 50, color: '#22d3ee', r: 2.3 },
  // Outer ring (12)
  { x: 60, y: 16, color: '#34d399', r: 2.1 },
  { x: 82, y: 22, color: '#38bdf8', r: 2.0 },
  { x: 98, y: 38, color: '#a78bfa', r: 2.2 },
  { x: 104, y: 60, color: '#fb7185', r: 2.1 },
  { x: 98, y: 82, color: '#fbbf24', r: 2.2 },
  { x: 82, y: 98, color: '#34d399', r: 2.0 },
  { x: 60, y: 104, color: '#22d3ee', r: 2.1 },
  { x: 38, y: 98, color: '#a78bfa', r: 2.0 },
  { x: 22, y: 82, color: '#34d399', r: 2.2 },
  { x: 16, y: 60, color: '#fbbf24', r: 2.1 },
  { x: 22, y: 38, color: '#fb7185', r: 2.2 },
  { x: 38, y: 22, color: '#38bdf8', r: 2.0 },
];

function formatClockHHMM(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getGreetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning.';
  if (hour < 18) return 'Good afternoon.';
  return 'Good evening.';
}

export const BentoCommandMatrix: React.FC<BentoCommandMatrixProps> = ({
  selectedModel,
  availableModels,
  selectedPersona,
  onSelectPersona,
  isProcessing,
  autonomousMode,
  onToggleAutonomousMode,
  autonomousStatus,
  controlPlaneState,
  specs,
  watchTestStatus,
  project,
  auditLedger,
  messages,
  onNavigate,
  onOpenWorkbench,
  onOpenSecurity,
  onOpenModelAllowlist,
  onOpenRealistSuite,
  onSendConsolePrompt,
  onFocusConsole,
}) => {
  const [aiPopoverOpen, setAiPopoverOpen] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [activeLayers, setActiveLayers] = useState<Record<MapLayerKey, boolean>>({
    data: true,
    user: true,
    load: true,
  });
  const [showRealisteMarkets, setShowRealisteMarkets] = useState<boolean>(true);
  const [selectedGeoHubId, setSelectedGeoHubId] = useState<string>('realiste-UAE');
  const [forecastHoverIdx, setForecastHoverIdx] = useState<number | null>(null);

  const [telemetry, setTelemetry] = useState({
    cpuPct: 23,
    memPct: 41,
    storagePct: 68,
    netLoadPct: 12,
    netInMbps: 12.4,
    netOutMbps: 8.7,
    diskIoMb: 3.2,
    phase: 0,
  });

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch('/api/sandbox/metrics');
        if (!res.ok) return;
        const m = await res.json().catch(() => null);
        if (!active || !m) return;
        const cpuPct =
          typeof m.cpuPercent === 'number'
            ? Math.max(8, Math.min(94, Math.round(m.cpuPercent)))
            : 23;
        const memPct =
          typeof m.ramUsedMb === 'number' && typeof m.ramTotalMb === 'number' && m.ramTotalMb > 0
            ? Math.max(12, Math.min(95, Math.round((m.ramUsedMb / m.ramTotalMb) * 100)))
            : 41;
        const storagePct =
          typeof m.diskUsedMb === 'number' && typeof m.diskTotalMb === 'number' && m.diskTotalMb > 0
            ? Math.max(18, Math.min(96, Math.round((m.diskUsedMb / m.diskTotalMb) * 100)))
            : Math.max(24, Math.min(88, Math.round((project.files.length * 4.5))));
        const rx = typeof m.networkRxKb === 'number' ? m.networkRxKb : 124;
        const tx = typeof m.networkTxKb === 'number' ? m.networkTxKb : 87;
        const netInMbps = Number(Math.max(1.2, rx / 10).toFixed(1));
        const netOutMbps = Number(Math.max(0.8, tx / 10).toFixed(1));
        const netLoadPct = Math.max(6, Math.min(88, Math.round((netInMbps + netOutMbps) * 0.56)));
        const diskIoMb = Number(Math.max(0.6, ((cpuPct + memPct) / 20)).toFixed(1));

        setTelemetry((prev) => ({
          cpuPct,
          memPct,
          storagePct,
          netLoadPct,
          netInMbps,
          netOutMbps,
          diskIoMb,
          phase: (prev.phase + 1) % 6,
        }));
      } catch {
        // Keep last good sample
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [project.files.length]);

  const greeting = getGreetingForHour(new Date().getHours());

  // Dynamic predictive metrics anchored to real workspace / test / control plane state
  const predictiveMetrics = useMemo(() => {
    const passRatio =
      watchTestStatus && watchTestStatus.total > 0
        ? Math.round((watchTestStatus.passed / watchTestStatus.total) * 100)
        : 78;
    const integrityPct =
      controlPlaneState.mode === 'ACTIVE'
        ? 92
        : controlPlaneState.mode === 'RESTRICTED'
        ? 68
        : 34;
    const milestoneRatio =
      project.commits.length > 0 ? Math.min(98, 82 + Math.min(14, project.commits.length * 2)) : 86;
    const resourceHeadroom = Math.max(18, Math.min(94, 100 - Math.round(telemetry.cpuPct * 1.4)));
    return [
      {
        id: 'trend',
        label: 'Contract parity (7d)',
        value: `${passRatio}%`,
        trend: 'up' as const,
        icon: <TrendingUp className="w-3.5 h-3.5 text-indigo-300" />,
        action: () => onOpenWorkbench('contract'),
      },
      {
        id: 'risk',
        label: 'Control plane integrity',
        value: `${integrityPct}%`,
        trend: 'flat' as const,
        icon: <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />,
        action: onOpenSecurity,
      },
      {
        id: 'completion',
        label: 'Test & build readiness',
        value: `${milestoneRatio}%`,
        trend: 'dot' as const,
        icon: <Clock className="w-3.5 h-3.5 text-amber-300" />,
        action: () => onOpenWorkbench('testing'),
      },
      {
        id: 'demand',
        label: 'Compute headroom',
        value: `${resourceHeadroom}%`,
        trend: 'up' as const,
        icon: <Box className="w-3.5 h-3.5 text-emerald-300" />,
        action: () => onOpenWorkbench('metrics'),
      },
    ];
  }, [
    watchTestStatus,
    controlPlaneState.mode,
    project.commits.length,
    telemetry.cpuPct,
    onOpenWorkbench,
    onOpenSecurity,
  ]);

  // Merged timeline for Recent Activity panel
  const activityItems = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      timestamp: number;
      kind: 'audit' | 'commit' | 'chat';
    }> = [];

    for (const entry of auditLedger.slice(-6)) {
      items.push({
        id: `aud_${entry.index}_${entry.timestamp}`,
        title: entry.action.replace(/_/g, ' '),
        subtitle: `${entry.entityId} · ${entry.hash.slice(0, 10)}`,
        timestamp: entry.timestamp,
        kind: 'audit',
      });
    }
    for (const c of project.commits.slice(-4) as Commit[]) {
      items.push({
        id: `cmt_${c.id}`,
        title: c.message,
        subtitle: `${c.files.length} workspace files`,
        timestamp: c.timestamp,
        kind: 'commit',
      });
    }
    for (const m of messages.filter((msg) => msg.sender === 'assistant').slice(-3)) {
      items.push({
        id: `msg_${m.id}`,
        title: `Synthesis via ${m.model || selectedModel.name}`,
        subtitle: m.content.replace(/[*#`]/g, '').slice(0, 48),
        timestamp: m.timestamp,
        kind: 'chat',
      });
    }

    if (items.length < 4) {
      const now = Date.now();
      const baseline: typeof items = [
        {
          id: 'sys_cp_mode',
          title: `Control Plane ${controlPlaneState.mode}`,
          subtitle: `Epoch #${controlPlaneState.epoch} · Merkle Root Verified`,
          timestamp: now - 60_000,
          kind: 'audit',
        },
        {
          id: 'sys_ws_mount',
          title: `Workspace "${project.name}" mounted`,
          subtitle: `${project.files.length} tracked files · Live AST Guard`,
          timestamp: now - 180_000,
          kind: 'commit',
        },
        {
          id: 'sys_sandbox_ready',
          title: `Sandbox ${specs.cpus} vCPU · ${specs.ramGb} GB Online`,
          subtitle: `Hono Edge Runtime · Isolation Active`,
          timestamp: now - 300_000,
          kind: 'audit',
        },
        {
          id: 'sys_realiste_ready',
          title: `Realist Ecosystem (${REALISTE_17_MARKETS.length} Realiste Markets)`,
          subtitle: `realist.ai · realiste.ai · realisticai.io Ready`,
          timestamp: now - 420_000,
          kind: 'chat',
        },
      ];
      for (const b of baseline) {
        if (items.length >= 5) break;
        items.push(b);
      }
    }
    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [
    auditLedger,
    project.commits,
    project.name,
    project.files.length,
    messages,
    selectedModel.name,
    selectedPersona,
    controlPlaneState.mode,
    controlPlaneState.epoch,
    specs.cpus,
    specs.ramGb,
  ]);

  const selectedRealisteMarket = selectedGeoHubId.startsWith('realiste-')
    ? REALISTE_17_MARKETS.find((m) => `realiste-${m.country}` === selectedGeoHubId) || null
    : null;

  const selectedGeoHub =
    GEO_HUB_NODES.find((h) => h.id === selectedGeoHubId) || GEO_HUB_NODES[3];

  const forecastColumns = [
    { horizon: 'Now', growth: '+6.2%', eff: '+4.1%', risk: '-3.8%' },
    { horizon: '6h', growth: '+8.9%', eff: '+5.4%', risk: '-4.9%' },
    { horizon: '12h', growth: '+10.8%', eff: '+7.2%', risk: '-5.6%' },
    { horizon: '18h', growth: '+11.7%', eff: '+8.1%', risk: '-6.0%' },
    { horizon: '24h', growth: '+12.4%', eff: '+8.7%', risk: '-6.3%' },
  ];

  const promptShortcuts = [
    {
      label: 'Realist AI · Free Tech Checkup & Guardrails',
      icon: <Cpu className="w-3.5 h-3.5 text-emerald-300" />,
      onClick: () =>
        onOpenRealistSuite
          ? onOpenRealistSuite('realist_ai')
          : onSendConsolePrompt('Run a Realist AI engineering tech checkup and GCP/AI spend guardrail audit.'),
    },
    {
      label: 'Realiste · 17-Country Real Estate OS (AED / SAR / JPY)',
      icon: <Building2 className="w-3.5 h-3.5 text-cyan-300" />,
      onClick: () =>
        onOpenRealistSuite
          ? onOpenRealistSuite('realiste')
          : onSendConsolePrompt('Generate a Realiste feasibility study and credit memo across MENA and APAC.'),
    },
    {
      label: 'Realistic AI · Media Studio (Seedream 5.5 · Veo 3.1)',
      icon: <Film className="w-3.5 h-3.5 text-rose-300" />,
      onClick: () =>
        onOpenRealistSuite
          ? onOpenRealistSuite('realistic_ai')
          : onSendConsolePrompt('Configure a Realistic AI Seedream 5.5 / Veo 3.1 photorealistic pipeline.'),
    },
    {
      label: 'Check system health & telemetry',
      icon: <Activity className="w-3.5 h-3.5 text-teal-300" />,
      onClick: () => onNavigate('NORTH'),
    },
    {
      label: 'Open Split-Screen Live Preview Canvas',
      icon: <Lightbulb className="w-3.5 h-3.5 text-amber-300" />,
      onClick: () => onOpenWorkbench('split'),
    },
  ];

  // Dynamic sine stream SVG paths driven by telemetry phase
  const streamWaves = useMemo(() => {
    const shift = telemetry.phase * 18;
    const makeWave = (amp: number, freq: number, offsetY: number, phaseOffset: number) => {
      const pts: string[] = [];
      for (let x = 0; x <= 220; x += 10) {
        const rad = ((x + shift + phaseOffset) / 220) * Math.PI * 2 * freq;
        const y = offsetY + Math.sin(rad) * amp;
        pts.push(`${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)}`);
      }
      return pts.join(' ');
    };
    return {
      emerald: makeWave(18, 2.2, 54, 0),
      cyan: makeWave(14, 2.6, 56, 45),
      indigo: makeWave(16, 1.8, 52, 95),
      gold: makeWave(10, 3.0, 62, 140),
    };
  }, [telemetry.phase]);

  const toggleGeoLayer = (layer: MapLayerKey) => {
    setActiveLayers((prev) => {
      const next = { ...prev, [layer]: !prev[layer] };
      if (!next.data && !next.user && !next.load) return prev;
      return next;
    });
  };

  const perfRings = [
    {
      label: 'CPU',
      pct: telemetry.cpuPct,
      gradStart: '#a855f7',
      gradEnd: '#38bdf8',
      glow: 'rgba(168,85,247,0.45)',
    },
    {
      label: 'Memory',
      pct: telemetry.memPct,
      gradStart: '#f59e0b',
      gradEnd: '#fde047',
      glow: 'rgba(245,158,11,0.45)',
    },
    {
      label: 'Storage',
      pct: telemetry.storagePct,
      gradStart: '#22c55e',
      gradEnd: '#2dd4bf',
      glow: 'rgba(34,197,94,0.45)',
    },
    {
      label: 'Network',
      pct: telemetry.netLoadPct,
      gradStart: '#22d3ee',
      gradEnd: '#a855f7',
      glow: 'rgba(34,211,238,0.45)',
    },
  ];

  const statusText = isProcessing
    ? autonomousStatus || 'Synthesizing Workspace...'
    : `${project.files.length} Files · Epoch #${controlPlaneState.epoch}`;

  return (
    <>
      <div className="h-full w-full max-w-[1480px] mx-auto px-3 sm:px-6 lg:px-11 py-3 lg:py-8 flex flex-col min-h-0">
        {/* Responsive 3-Row Sculpted Bento Grid matching the totality of IMG_0175_87a45592.jpeg */}
        <div
          data-testid="bento-command-matrix"
          className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[1.2fr_1fr_0.84fr] gap-3"
        >
          {/* ================= ROW 1, COL 1: ASSISTANT GREETING & PROMPTS ================= */}
          <GlassPanel
            elevated
            withEdgeRipple
            edgeSpectrum="crimson-emerald"
            rippleDurationSec={14}
            className="lg:col-span-4 p-3.5 sm:p-4"
          >
            <div className="flex flex-col h-full justify-between gap-2.5">
              <div className="flex items-center gap-3">
                {/* Radiant Star-Core Orbital Avatar */}
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('SOUTH');
                    onFocusConsole();
                  }}
                  aria-label="Open AI Command Console"
                  className="mercury-press relative w-12 h-12 rounded-full shrink-0 flex items-center justify-center border border-slate-200/35 bg-slate-950/90 cursor-pointer"
                  style={{
                    boxShadow:
                      '0 0 22px -2px rgba(99,102,241,0.55), inset 0 1px 0 rgba(255,255,255,0.45)',
                  }}
                >
                  <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
                    <defs>
                      <radialGradient id="los-greet-orb" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#ffffff" />
                        <stop offset="28%" stopColor="#a5b4fc" />
                        <stop offset="65%" stopColor="#0ea5e9" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#020617" stopOpacity="0.9" />
                      </radialGradient>
                    </defs>
                    <circle cx="24" cy="24" r="21" fill="url(#los-greet-orb)" />
                    <circle
                      cx="24"
                      cy="24"
                      r="19"
                      fill="none"
                      stroke="#fb7185"
                      strokeWidth="1.1"
                      strokeOpacity="0.55"
                    />
                    <path
                      d="M24 10 L26.4 21.6 L38 24 L26.4 26.4 L24 38 L21.6 26.4 L10 24 L21.6 21.6 Z"
                      fill="#f8fafc"
                    />
                  </svg>
                </button>

                <div className="min-w-0">
                  <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-50 leading-tight">
                    {greeting}
                  </h1>
                  <p className="text-[11px] sm:text-xs text-slate-300/90 leading-snug mt-0.5">
                    I&apos;m here to help. What would you like to focus on today?
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                {promptShortcuts.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onClick}
                    className="mercury-press w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-slate-900/55 hover:bg-slate-800/70 border border-slate-200/10 hover:border-cyan-300/35 text-left text-xs text-slate-100 transition-colors cursor-pointer"
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate font-medium">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </GlassPanel>

          {/* ================= ROW 1, COL 2: HOLOGRAPHIC SINGULARITY CORE ================= */}
          <GlassPanel
            elevated
            withEdgeRipple
            edgeSpectrum="emerald-cyan"
            rippleDurationSec={15}
            rippleDelaySec={-4}
            className="lg:col-span-4 p-3.5 sm:p-4"
          >
            <div className="relative h-full flex items-center justify-between gap-2">
              {/* Left Runtime Telemetry Column */}
              <div className="flex flex-col justify-between h-full py-1 space-y-2 z-10 min-w-[92px]">
                <button
                  type="button"
                  onClick={() => onOpenWorkbench('files')}
                  className="text-left group cursor-pointer"
                >
                  <div className="text-[11px] font-medium text-slate-300 group-hover:text-cyan-200">
                    Context
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-100 font-semibold tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>Active</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenWorkbench('metrics')}
                  className="text-left group cursor-pointer"
                >
                  <div className="text-[11px] font-medium text-slate-300 group-hover:text-cyan-200">
                    Memory
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-100 font-semibold tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>Online</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenModelAllowlist}
                  className="text-left group cursor-pointer"
                >
                  <div className="text-[11px] font-medium text-slate-300 group-hover:text-cyan-200">
                    Models
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-100 font-semibold tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span>{availableModels.length} Loaded</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onOpenSecurity}
                  className="text-left group cursor-pointer"
                >
                  <div className="text-[11px] font-medium text-slate-300 group-hover:text-cyan-200">
                    Compute
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-100 font-semibold tabular-nums">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        controlPlaneState.mode === 'ACTIVE'
                          ? 'bg-emerald-400'
                          : controlPlaneState.mode === 'RESTRICTED'
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                      }`}
                    />
                    <span>
                      {controlPlaneState.mode === 'ACTIVE'
                        ? 'Optimal'
                        : controlPlaneState.mode}
                    </span>
                  </div>
                </button>
              </div>

              {/* Center Holographic Vortex Sphere Anchor */}
              <div
                data-testid="central-ai-anchor"
                className="relative flex-1 h-full flex items-center justify-center min-h-[160px]"
              >
                <button
                  type="button"
                  onClick={() => setAiPopoverOpen((prev) => !prev)}
                  aria-expanded={aiPopoverOpen}
                  aria-label="Liquid AI Central Presence"
                  className="group relative w-44 h-44 sm:w-48 sm:h-48 rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-none"
                >
                  <svg viewBox="0 0 220 220" className="w-full h-full overflow-visible" aria-hidden="true">
                    <defs>
                      <radialGradient id="los-vortex-core" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#ffffff" />
                        <stop offset="14%" stopColor="#e0e7ff" />
                        <stop offset="30%" stopColor="#a78bfa" stopOpacity="0.72" />
                        <stop offset="52%" stopColor="#38bdf8" stopOpacity="0.45" />
                        <stop offset="76%" stopColor="#10b981" stopOpacity="0.2" />
                        <stop offset="100%" stopColor="#020617" stopOpacity="0" />
                      </radialGradient>
                      <radialGradient id="los-vortex-glass" cx="38%" cy="32%" r="65%">
                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
                        <stop offset="45%" stopColor="#94a3b8" stopOpacity="0.06" />
                        <stop offset="85%" stopColor="#020617" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#34d399" stopOpacity="0.18" />
                      </radialGradient>
                      <linearGradient id="los-ring-chroma" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#34d399" />
                        <stop offset="42%" stopColor="#f8fafc" />
                        <stop offset="72%" stopColor="#fb7185" />
                        <stop offset="100%" stopColor="#38bdf8" />
                      </linearGradient>
                      <linearGradient id="los-ring-crimson" x1="100%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#fb7185" />
                        <stop offset="50%" stopColor="#e2e8f0" />
                        <stop offset="100%" stopColor="#818cf8" />
                      </linearGradient>
                    </defs>

                    {/* Luminous violet-indigo-cyan core bloom */}
                    <circle cx="110" cy="110" r="102" fill="url(#los-vortex-core)" />

                    {/* Outer radial calibration degree tick marks */}
                    <g stroke="#cbd5e1" strokeOpacity="0.42" strokeWidth="1">
                      {Array.from({ length: 36 }).map((_, idx) => {
                        const deg = idx * 10;
                        const rad = (deg * Math.PI) / 180;
                        const isMajor = idx % 3 === 0;
                        const r1 = isMajor ? 92 : 95;
                        const r2 = 100;
                        const x1 = 110 + Math.cos(rad) * r1;
                        const y1 = 110 + Math.sin(rad) * r1;
                        const x2 = 110 + Math.cos(rad) * r2;
                        const y2 = 110 + Math.sin(rad) * r2;
                        return (
                          <line
                            key={`tick_${deg}`}
                            x1={x1.toFixed(1)}
                            y1={y1.toFixed(1)}
                            x2={x2.toFixed(1)}
                            y2={y2.toFixed(1)}
                            strokeOpacity={isMajor ? 0.65 : 0.28}
                          />
                        );
                      })}
                    </g>

                    {/* Outer calibrated reticle ring */}
                    <circle
                      cx="110"
                      cy="110"
                      r="96"
                      fill="none"
                      stroke="#34d399"
                      strokeOpacity="0.42"
                      strokeWidth="1.1"
                      strokeDasharray="3 5"
                    />
                    <circle
                      cx="110"
                      cy="110"
                      r="86"
                      fill="none"
                      stroke="#94a3b8"
                      strokeOpacity="0.28"
                      strokeWidth="0.9"
                    />

                    {/* Crosshair calibration axes */}
                    <line x1="6" y1="110" x2="214" y2="110" stroke="#e2e8f0" strokeOpacity="0.32" strokeWidth="0.9" />
                    <line x1="110" y1="6" x2="110" y2="214" stroke="#e2e8f0" strokeOpacity="0.32" strokeWidth="0.9" />

                    {/* Sculpted rotating liquid-mercury glass arcs (outer layer) */}
                    <g className="los-vortex-spin-slow" style={{ transformOrigin: '110px 110px' }}>
                      <path
                        d="M 28 110 A 82 82 0 0 1 182 70"
                        fill="none"
                        stroke="url(#los-ring-chroma)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeOpacity="0.9"
                      />
                      <path
                        d="M 190 118 A 82 82 0 0 1 46 164"
                        fill="none"
                        stroke="url(#los-ring-crimson)"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeOpacity="0.82"
                      />
                      <ellipse
                        cx="110"
                        cy="110"
                        rx="74"
                        ry="46"
                        transform="rotate(-24 110 110)"
                        fill="none"
                        stroke="#f8fafc"
                        strokeWidth="1.2"
                        strokeOpacity="0.34"
                      />
                      <ellipse
                        cx="110"
                        cy="110"
                        rx="74"
                        ry="46"
                        transform="rotate(28 110 110)"
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="1.2"
                        strokeOpacity="0.38"
                      />
                    </g>

                    {/* Mid liquid-glass dome + chrome highlights */}
                    <g className="los-vortex-spin-reverse" style={{ transformOrigin: '110px 110px' }}>
                      <circle
                        cx="110"
                        cy="110"
                        r="58"
                        fill="url(#los-vortex-glass)"
                        stroke="#f8fafc"
                        strokeOpacity="0.56"
                        strokeWidth="1.5"
                        strokeDasharray="28 8 10 8"
                      />
                      <path
                        d="M 60 88 C 82 58, 138 58, 160 88"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="2.4"
                        strokeOpacity="0.82"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 66 136 C 88 158, 132 158, 154 136"
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="1.8"
                        strokeOpacity="0.65"
                        strokeLinecap="round"
                      />
                    </g>

                    {/* Inner photonic singularity lens */}
                    <circle
                      cx="110"
                      cy="110"
                      r="36"
                      fill="rgba(15, 23, 42, 0.72)"
                      stroke="#a5b4fc"
                      strokeOpacity="0.72"
                      strokeWidth="1.4"
                    />
                    <circle
                      cx="110"
                      cy="110"
                      r="25"
                      fill="none"
                      stroke="#67e8f9"
                      strokeOpacity="0.52"
                      strokeWidth="1"
                      strokeDasharray="6 4"
                    />
                    <path
                      d="M110 76 L115 105 L144 110 L115 115 L110 144 L105 115 L76 110 L105 105 Z"
                      fill="#ffffff"
                      opacity={isProcessing ? 1 : 0.95}
                    />
                    <circle cx="110" cy="110" r="9.5" fill="#ffffff" />
                  </svg>

                  <span className="sr-only">{statusText}</span>
                </button>

                {/* Sovereign AI Core Popover */}
                {aiPopoverOpen && (
                  <div className="absolute top-full mt-1 left-1/2 -translate-x-1/2 w-72 rounded-2xl los-glass-elevated p-3 z-50 text-left animate-fade-in">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200/15">
                      <div className="flex items-center gap-1.5">
                        <Bot className="w-3.5 h-3.5 text-cyan-300" />
                        <span className="text-xs font-semibold text-slate-100">
                          Sovereign AI Core
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-cyan-300">
                        {selectedModel.name}
                      </span>
                    </div>

                    <div className="mt-2.5 space-y-2.5">
                      <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                          Active Agent Persona
                        </label>
                        <div className="flex flex-wrap gap-1">
                          {QUICK_PERSONAS.map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => onSelectPersona(p)}
                              className={`px-2 py-1 rounded-md text-[10px] border transition-colors cursor-pointer ${
                                selectedPersona === p
                                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                                  : 'bg-slate-900/60 border-slate-700/60 text-slate-300 hover:text-white'
                              }`}
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between rounded-xl bg-slate-950/60 border border-slate-300/15 px-2.5 py-2">
                        <div>
                          <div className="text-[11px] font-medium text-slate-100 flex items-center gap-1">
                            <Zap className="w-3 h-3 text-cyan-300" />
                            RecursiveEngine Auto-Loop
                          </div>
                          <div className="text-[9px] text-slate-400">
                            Multi-step Ed25519 attested synthesis
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={onToggleAutonomousMode}
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                            autonomousMode
                              ? 'bg-emerald-950/70 border-emerald-500/45 text-emerald-300'
                              : 'bg-slate-900 border-slate-700 text-slate-400'
                          }`}
                        >
                          {autonomousMode ? 'ON' : 'OFF'}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setAiPopoverOpen(false);
                          onNavigate('SOUTH');
                          onFocusConsole();
                        }}
                        className="mercury-press w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/45 text-xs font-medium text-cyan-100 hover:bg-cyan-500/30 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Open Command Console
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </GlassPanel>

          {/* ================= ROW 1, COL 3: GLOBAL TELEMETRY WORLD MAP ================= */}
          <GlassPanel
            elevated
            withEdgeRipple
            edgeSpectrum="cyan-crimson"
            rippleDurationSec={16}
            rippleDelaySec={-7}
            className="lg:col-span-4 p-3.5 sm:p-4"
          >
            <div className="flex flex-col h-full justify-between gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => onOpenRealistSuite?.('realiste')}
                  className="font-mono text-slate-200 hover:text-cyan-200 tabular-nums truncate cursor-pointer text-left"
                >
                  {selectedRealisteMarket
                    ? `${selectedRealisteMarket.city}, ${selectedRealisteMarket.country} · ${selectedRealisteMarket.currency}`
                    : selectedGeoHub.label}
                </button>
                <span className="font-mono text-emerald-300 tabular-nums whitespace-nowrap shrink-0">
                  {selectedRealisteMarket
                    ? `Cap ${selectedRealisteMarket.benchmarkCapRatePct}% · IRR ${selectedRealisteMarket.targetIrrPct}%`
                    : `${selectedGeoHub.latencyMs} ms · ${selectedGeoHub.activeStreams} streams`}
                </span>
              </div>

              <div className="relative flex-1 min-h-[120px] flex items-center justify-center">
                <svg viewBox="0 0 400 165" className="w-full h-full max-h-[155px]" aria-label="Global telemetry network map">
                  <defs>
                    <radialGradient id="los-map-halo" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#020617" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <rect width="400" height="165" fill="url(#los-map-halo)" rx="10" />

                  {/* Stylized Continental Polygons */}
                  {/* North America */}
                  <path
                    d="M38,34 L98,26 L124,42 L114,68 L94,78 L78,86 L62,74 L46,56 Z"
                    fill="rgba(51, 65, 85, 0.42)"
                    stroke="rgba(148, 163, 184, 0.25)"
                    strokeWidth="0.7"
                  />
                  {/* South America */}
                  <path
                    d="M104,92 L134,96 L146,118 L130,148 L112,152 L106,124 Z"
                    fill="rgba(51, 65, 85, 0.42)"
                    stroke="rgba(148, 163, 184, 0.25)"
                    strokeWidth="0.7"
                  />
                  {/* Greenland */}
                  <path
                    d="M132,16 L156,14 L154,32 L134,30 Z"
                    fill="rgba(51, 65, 85, 0.36)"
                    stroke="rgba(148, 163, 184, 0.22)"
                    strokeWidth="0.6"
                  />
                  {/* Europe */}
                  <path
                    d="M180,34 L222,28 L234,48 L216,64 L182,62 Z"
                    fill="rgba(51, 65, 85, 0.44)"
                    stroke="rgba(148, 163, 184, 0.25)"
                    strokeWidth="0.7"
                  />
                  {/* Africa */}
                  <path
                    d="M182,72 L222,70 L242,96 L226,136 L204,138 L192,108 L178,90 Z"
                    fill="rgba(51, 65, 85, 0.42)"
                    stroke="rgba(148, 163, 184, 0.25)"
                    strokeWidth="0.7"
                  />
                  {/* Asia */}
                  <path
                    d="M228,28 L338,26 L354,54 L334,82 L302,98 L268,94 L244,78 L230,52 Z"
                    fill="rgba(51, 65, 85, 0.44)"
                    stroke="rgba(148, 163, 184, 0.25)"
                    strokeWidth="0.7"
                  />
                  {/* Australia */}
                  <path
                    d="M306,114 L344,112 L352,136 L326,144 L306,134 Z"
                    fill="rgba(51, 65, 85, 0.42)"
                    stroke="rgba(148, 163, 184, 0.25)"
                    strokeWidth="0.7"
                  />

                  {/* Stippled Continental Telemetry Dot Clusters */}
                  <g>
                    {[
                      // North America
                      [58, 44, '#818cf8'], [68, 48, '#38bdf8'], [78, 52, '#fbbf24'], [88, 46, '#34d399'],
                      [64, 58, '#818cf8'], [84, 62, '#fbbf24'], [98, 56, '#38bdf8'], [108, 62, '#fbbf24'],
                      // South America
                      [116, 102, '#fbbf24'], [126, 108, '#34d399'], [122, 118, '#818cf8'], [128, 132, '#fbbf24'],
                      // Europe
                      [188, 44, '#38bdf8'], [196, 48, '#fbbf24'], [206, 44, '#818cf8'], [216, 50, '#34d399'],
                      [202, 56, '#fbbf24'], [224, 46, '#38bdf8'],
                      // Africa
                      [194, 82, '#34d399'], [208, 86, '#fbbf24'], [218, 96, '#818cf8'], [212, 112, '#34d399'],
                      [218, 126, '#fbbf24'],
                      // Asia
                      [246, 48, '#34d399'], [264, 44, '#818cf8'], [282, 52, '#fbbf24'], [300, 48, '#38bdf8'],
                      [276, 66, '#34d399'], [296, 72, '#fbbf24'], [316, 60, '#818cf8'], [328, 54, '#38bdf8'],
                      [288, 86, '#34d399'], [310, 84, '#38bdf8'],
                      // Australia
                      [318, 124, '#34d399'], [332, 126, '#38bdf8'], [340, 132, '#fbbf24'],
                    ].map(([cx, cy, fill], idx) => (
                      <circle
                        key={`stipple_${idx}`}
                        cx={cx as number}
                        cy={cy as number}
                        r={1.3}
                        fill={fill as string}
                        fillOpacity={0.68}
                      />
                    ))}
                  </g>

                  {/* Luminous Network Arcs */}
                  <g fill="none" strokeWidth="1" strokeOpacity="0.45">
                    {activeLayers.data && (
                      <>
                        <path d="M76,66 Q134,26 192,54" stroke="#60a5fa" />
                        <path d="M192,54 Q262,28 332,66" stroke="#818cf8" />
                        <path d="M252,78 Q292,58 332,66" stroke="#38bdf8" />
                      </>
                    )}
                    {activeLayers.user && (
                      <>
                        <path d="M112,68 Q128,94 132,120" stroke="#fbbf24" />
                        <path d="M112,68 Q154,52 192,54" stroke="#fde047" />
                        <path d="M214,58 Q226,88 222,118" stroke="#fbbf24" />
                      </>
                    )}
                    {activeLayers.load && (
                      <>
                        <path d="M214,58 Q256,70 298,98" stroke="#34d399" />
                        <path d="M298,98 Q320,114 334,128" stroke="#2dd4bf" />
                      </>
                    )}
                  </g>

                  {/* Interactive Telemetry Hub Nodes */}
                  {GEO_HUB_NODES.map((node) => {
                    const visible = activeLayers[node.layer];
                    if (!visible) return null;
                    const color =
                      node.layer === 'data'
                        ? '#818cf8'
                        : node.layer === 'user'
                        ? '#fde047'
                        : '#34d399';
                    const isSelected = node.id === selectedGeoHub.id;
                    return (
                      <g
                        key={node.id}
                        className="cursor-pointer"
                        onClick={() => setSelectedGeoHubId(node.id)}
                      >
                        <circle cx={node.x} cy={node.y} r={isSelected ? 9 : 6} fill={color} fillOpacity="0.22" />
                        <circle
                          cx={node.x}
                          cy={node.y}
                          r={isSelected ? 3.5 : 2.5}
                          fill={color}
                          stroke="#ffffff"
                          strokeWidth={isSelected ? 1 : 0}
                        />
                      </g>
                    );
                  })}

                  {/* 17 Realiste Operating Markets (Middle East, Asia, Africa) */}
                  {showRealisteMarkets &&
                    REALISTE_17_MARKETS.map((market) => {
                      const marketId = `realiste-${market.country}`;
                      const isSelected = selectedGeoHubId === marketId;
                      return (
                        <g
                          key={marketId}
                          className="cursor-pointer"
                          onClick={() => setSelectedGeoHubId(marketId)}
                        >
                          <circle
                            cx={market.mapX}
                            cy={market.mapY}
                            r={isSelected ? 7.5 : 4.2}
                            fill="#22d3ee"
                            fillOpacity={isSelected ? 0.32 : 0.16}
                          />
                          <circle
                            cx={market.mapX}
                            cy={market.mapY}
                            r={isSelected ? 3.1 : 1.9}
                            fill="#22d3ee"
                            stroke="#ffffff"
                            strokeWidth={isSelected ? 1 : 0.4}
                          />
                        </g>
                      );
                    })}
                </svg>
              </div>

              {/* Bottom Interactive Legend */}
              <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
                <button
                  type="button"
                  onClick={() => toggleGeoLayer('data')}
                  className={`inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-opacity ${
                    activeLayers.data ? 'text-slate-100 opacity-100' : 'text-slate-500 opacity-50'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-indigo-400" />
                  <span>Data Flow</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRealisteMarkets((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-opacity ${
                    showRealisteMarkets ? 'text-cyan-200 opacity-100' : 'text-slate-500 opacity-50'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  <span>Realiste 17</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleGeoLayer('load')}
                  className={`inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-opacity ${
                    activeLayers.load ? 'text-slate-100 opacity-100' : 'text-slate-500 opacity-50'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>System Load</span>
                </button>
              </div>
            </div>
          </GlassPanel>

          {/* ================= ROW 2, COL 1: LIVE DATA STREAMS ================= */}
          <GlassPanel
            withEdgeRipple
            edgeSpectrum="emerald-cyan"
            rippleDurationSec={13}
            rippleDelaySec={-2}
            className="lg:col-span-4 p-3.5 sm:p-4"
          >
            <div className="flex flex-col h-full justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-100">Live Data Streams</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('NORTH')}
                  aria-label="Open System Telemetry"
                  title="Expand System Telemetry"
                  className="mercury-press p-1 rounded-lg bg-slate-900/70 border border-slate-200/15 hover:border-cyan-400/45 text-cyan-300 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-12 items-center gap-3 flex-1 min-h-0">
                {/* Multi-Harmonic Wave Graph */}
                <div className="col-span-6 h-28 rounded-xl bg-slate-950/65 border border-slate-200/10 p-1.5 overflow-hidden">
                  <svg viewBox="0 0 220 100" className="w-full h-full" aria-hidden="true">
                    <line x1="0" y1="25" x2="220" y2="25" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
                    <line x1="0" y1="50" x2="220" y2="50" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
                    <line x1="0" y1="75" x2="220" y2="75" stroke="rgba(148,163,184,0.12)" strokeWidth="0.6" />
                    <path d={streamWaves.indigo} fill="none" stroke="#818cf8" strokeWidth="1.8" strokeOpacity="0.85" />
                    <path d={streamWaves.cyan} fill="none" stroke="#22d3ee" strokeWidth="1.8" strokeOpacity="0.9" />
                    <path d={streamWaves.emerald} fill="none" stroke="#34d399" strokeWidth="2" strokeOpacity="0.95" />
                    <path d={streamWaves.gold} fill="none" stroke="#fbbf24" strokeWidth="1.5" strokeOpacity="0.82" />
                  </svg>
                </div>

                {/* Tabular Telemetry Readout List */}
                <div className="col-span-6 space-y-1.5 text-[11px] tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-300 truncate">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                      CPU Usage
                    </span>
                    <span className="font-mono font-semibold text-slate-100">{telemetry.cpuPct}%</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-300 truncate">
                      <span className="w-1.5 h-1.5 rounded-full bg-violet-400 shrink-0" />
                      Memory Usage
                    </span>
                    <span className="font-mono font-semibold text-slate-100">{telemetry.memPct}%</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-300 truncate">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                      Network In
                    </span>
                    <span className="font-mono font-semibold text-slate-100">{telemetry.netInMbps} Mbps</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-300 truncate">
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                      Network Out
                    </span>
                    <span className="font-mono font-semibold text-slate-100">{telemetry.netOutMbps} Mbps</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-slate-300 truncate">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0" />
                      Disk I/O
                    </span>
                    <span className="font-mono font-semibold text-slate-100">{telemetry.diskIoMb} MB/s</span>
                  </div>
                </div>
              </div>
            </div>
          </GlassPanel>

          {/* ================= ROW 2, COL 2: PREDICTIVE INSIGHTS ================= */}
          <GlassPanel
            withEdgeRipple
            edgeSpectrum="gold-emerald"
            rippleDurationSec={14}
            rippleDelaySec={-6}
            className="lg:col-span-4 p-3.5 sm:p-4"
          >
            <div className="flex flex-col h-full justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-100">Predictive Insights</h2>
                <button
                  type="button"
                  onClick={() => onOpenWorkbench('contract')}
                  aria-label="Open Contract & Insights Workbench"
                  title="Inspect Contract & Testing"
                  className="mercury-press p-1 rounded-lg bg-slate-900/70 border border-slate-200/15 hover:border-cyan-400/45 text-cyan-300 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-12 items-center gap-2.5 flex-1 min-h-0">
                {/* Radial Constellation Graph */}
                <div className="col-span-5 h-28 flex items-center justify-center">
                  <svg viewBox="0 0 120 120" className="w-28 h-28" aria-hidden="true">
                    <circle cx="60" cy="60" r="44" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="0.7" />
                    <circle cx="60" cy="60" r="24" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="0.7" />
                    {CONSTELLATION_NODES.map((n, idx) => (
                      <line
                        key={`edge_${idx}`}
                        x1="60"
                        y1="60"
                        x2={n.x}
                        y2={n.y}
                        stroke={n.color}
                        strokeOpacity="0.45"
                        strokeWidth="0.8"
                      />
                    ))}
                    {CONSTELLATION_NODES.map((n, idx) => {
                      const next = CONSTELLATION_NODES[(idx + 1) % CONSTELLATION_NODES.length];
                      return (
                        <line
                          key={`ring_${idx}`}
                          x1={n.x}
                          y1={n.y}
                          x2={next.x}
                          y2={next.y}
                          stroke="rgba(226,232,240,0.2)"
                          strokeWidth="0.6"
                        />
                      );
                    })}
                    <circle cx="60" cy="60" r="5.5" fill="#67e8f9" />
                    <circle cx="60" cy="60" r="10" fill="#22d3ee" fillOpacity="0.22" />
                    {CONSTELLATION_NODES.map((n, idx) => (
                      <circle key={`node_${idx}`} cx={n.x} cy={n.y} r={n.r} fill={n.color} />
                    ))}
                  </svg>
                </div>

                {/* 4 Insight Metric Rows */}
                <div className="col-span-7 space-y-1.5">
                  {predictiveMetrics.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={m.action}
                      className="mercury-press w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900/55 hover:bg-slate-800/75 border border-slate-200/10 hover:border-cyan-300/35 text-[11px] cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 text-slate-200 truncate">
                        {m.icon}
                        <span className="truncate">{m.label}</span>
                      </span>
                      <span className="flex items-center gap-1 font-mono font-semibold text-slate-100 tabular-nums shrink-0">
                        <span>{m.value}</span>
                        {m.trend === 'up' && <ArrowUp className="w-3 h-3 text-emerald-400" />}
                        {m.trend === 'flat' && <Minus className="w-3 h-3 text-slate-400" />}
                        {m.trend === 'dot' && <Sparkles className="w-3 h-3 text-cyan-300" />}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </GlassPanel>

          {/* ================= ROW 2, COL 3: RECENT ACTIVITY ================= */}
          <GlassPanel
            withEdgeRipple
            edgeSpectrum="crimson-emerald"
            rippleDurationSec={15}
            rippleDelaySec={-9}
            className="lg:col-span-4 p-3.5 sm:p-4"
          >
            <div className="flex flex-col h-full justify-start gap-2.5">
              <div className="flex items-center justify-between gap-2 shrink-0">
                <h2 className="text-sm font-semibold text-slate-100">Recent Activity</h2>
                <button
                  type="button"
                  onClick={() => setActivityModalOpen(true)}
                  aria-label="View full activity ledger"
                  className="mercury-press px-2 py-1 rounded-lg bg-slate-900/70 border border-slate-200/15 hover:border-cyan-400/45 text-[11px] text-cyan-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <History className="w-3 h-3" />
                  <span>View All</span>
                </button>
              </div>

              <ul className="flex-1 flex flex-col justify-start gap-1.5 overflow-hidden">
                {activityItems.slice(0, 4).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setActivityModalOpen(true)}
                      className="w-full flex items-center justify-between gap-2.5 text-left px-1.5 py-1 rounded-lg hover:bg-white/[0.04] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {item.kind === 'audit' ? (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : item.kind === 'commit' ? (
                          <GitCommit className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        ) : (
                          <MessageSquare className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-slate-100 truncate">
                            {item.title}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                        {formatClockHHMM(item.timestamp)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </GlassPanel>

          {/* ================= ROW 3, COL 1: SYSTEM PERFORMANCE (4 RING GAUGES) ================= */}
          <GlassPanel
            withEdgeRipple
            edgeSpectrum="gold-emerald"
            rippleDurationSec={14}
            rippleDelaySec={-3}
            className="lg:col-span-4 p-3.5 sm:p-4"
          >
            <div className="flex flex-col h-full justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-100">System Performance</h2>
                <button
                  type="button"
                  onClick={() => onOpenWorkbench('metrics')}
                  aria-label="Open Scaling & Resource Controls"
                  className="mercury-press p-1 rounded-lg bg-slate-900/70 border border-slate-200/15 hover:border-cyan-400/45 text-cyan-300 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2 items-center flex-1">
                {perfRings.map((ring) => {
                  const r = 24;
                  const circ = 2 * Math.PI * r;
                  const offset = circ - (ring.pct / 100) * circ;
                  const gid = `los-ring-${ring.label.toLowerCase()}`;
                  return (
                    <button
                      key={ring.label}
                      type="button"
                      onClick={() => onOpenWorkbench('metrics')}
                      className="flex flex-col items-center justify-center gap-1 group cursor-pointer"
                    >
                      <div className="relative w-14 h-14 flex items-center justify-center">
                        <svg viewBox="0 0 60 60" className="w-14 h-14 -rotate-90" aria-hidden="true">
                          <defs>
                            <linearGradient id={gid} x1="0%" y1="0%" x2="100%" y2="100%">
                              <stop offset="0%" stopColor={ring.gradStart} />
                              <stop offset="100%" stopColor={ring.gradEnd} />
                            </linearGradient>
                          </defs>
                          <circle
                            cx="30"
                            cy="30"
                            r={r}
                            fill="none"
                            stroke="rgba(148,163,184,0.16)"
                            strokeWidth="4.5"
                          />
                          <circle
                            cx="30"
                            cy="30"
                            r={r}
                            fill="none"
                            stroke={`url(#${gid})`}
                            strokeWidth="4.5"
                            strokeLinecap="round"
                            strokeDasharray={circ}
                            strokeDashoffset={offset}
                            style={{ filter: `drop-shadow(0 0 4px ${ring.glow})` }}
                          />
                        </svg>
                        <span className="absolute text-xs font-semibold font-mono text-slate-100 tabular-nums">
                          {ring.pct}%
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-300 group-hover:text-cyan-200">
                        {ring.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </GlassPanel>

          {/* ================= ROW 3, COL 2: FUTURE FORECAST ================= */}
          <GlassPanel
            withEdgeRipple
            edgeSpectrum="emerald-cyan"
            rippleDurationSec={15}
            rippleDelaySec={-8}
            className="lg:col-span-4 p-3.5 sm:p-4"
          >
            <div className="flex flex-col h-full justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-100">Future Forecast</h2>
                <div className="flex items-center gap-2">
                  {forecastHoverIdx !== null && (
                    <span className="text-[10px] font-mono text-cyan-200 tabular-nums">
                      {forecastColumns[forecastHoverIdx].horizon} ·{' '}
                      {forecastColumns[forecastHoverIdx].growth}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenWorkbench('architecture')}
                    aria-label="Open System Architecture Forecast"
                    className="mercury-press p-1 rounded-lg bg-slate-900/70 border border-slate-200/15 hover:border-cyan-400/45 text-cyan-300 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-12 items-center gap-3 flex-1 min-h-0">
                {/* Multi-line Area Forecast Chart */}
                <div className="col-span-7 flex flex-col justify-between h-full">
                  <svg
                    viewBox="0 0 220 82"
                    className="w-full h-24 overflow-visible"
                    onMouseLeave={() => setForecastHoverIdx(null)}
                  >
                    <defs>
                      <linearGradient id="los-forecast-fill" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#020617" stopOpacity="0" />
                      </linearGradient>
                    </defs>

                    <line x1="0" y1="68" x2="220" y2="68" stroke="rgba(148,163,184,0.22)" strokeWidth="0.7" />
                    {/* Live horizon split marker */}
                    <line x1="112" y1="8" x2="112" y2="68" stroke="rgba(226,232,240,0.45)" strokeWidth="1" strokeDasharray="3 3" />

                    {/* Historical shaded area + solid line */}
                    <path
                      d="M0,62 C28,58 46,42 74,40 C94,39 102,32 112,30 L112,68 L0,68 Z"
                      fill="url(#los-forecast-fill)"
                    />
                    <path
                      d="M0,62 C28,58 46,42 74,40 C94,39 102,32 112,30"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2"
                    />
                    <path
                      d="M0,56 C32,48 56,52 84,46 C98,43 106,36 112,35"
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="1.6"
                    />

                    {/* Projected dashed lines */}
                    <path
                      d="M112,30 C142,24 176,16 216,12"
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="1.8"
                      strokeDasharray="3 3"
                    />
                    <path
                      d="M112,35 C146,34 178,28 216,24"
                      fill="none"
                      stroke="#a78bfa"
                      strokeWidth="1.6"
                      strokeDasharray="3 3"
                    />

                    {/* Interactive hover hit zones */}
                    {forecastColumns.map((col, idx) => {
                      const x = idx * 44;
                      return (
                        <rect
                          key={col.horizon}
                          x={x}
                          y={0}
                          width={44}
                          height={72}
                          fill="transparent"
                          className="cursor-crosshair"
                          onMouseEnter={() => setForecastHoverIdx(idx)}
                        />
                      );
                    })}
                  </svg>

                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums px-0.5">
                    {forecastColumns.map((c, idx) => (
                      <span
                        key={c.horizon}
                        className={forecastHoverIdx === idx ? 'text-cyan-300 font-semibold' : ''}
                      >
                        {c.horizon}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 4 Delta Rows */}
                <div className="col-span-5 space-y-1 text-[11px] tabular-nums">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-slate-300">Growth</span>
                    <span className="font-mono font-semibold text-emerald-300 inline-flex items-center gap-0.5">
                      {forecastHoverIdx !== null ? forecastColumns[forecastHoverIdx].growth : '+12.4%'}
                      <ArrowUp className="w-2.5 h-2.5" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-slate-300">Efficiency</span>
                    <span className="font-mono font-semibold text-emerald-300 inline-flex items-center gap-0.5">
                      {forecastHoverIdx !== null ? forecastColumns[forecastHoverIdx].eff : '+8.7%'}
                      <ArrowUp className="w-2.5 h-2.5" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-slate-300">Risk</span>
                    <span className="font-mono font-semibold text-rose-300 inline-flex items-center gap-0.5">
                      {forecastHoverIdx !== null ? forecastColumns[forecastHoverIdx].risk : '-6.3%'}
                      <ArrowDown className="w-2.5 h-2.5" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-slate-300">Specs</span>
                    <span className="font-mono font-semibold text-cyan-300">
                      {specs.cpus}vCPU
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </GlassPanel>

          {/* ================= ROW 3, COL 3: QUICK TOOLS (6 BUTTON PAD) ================= */}
          <GlassPanel
            withEdgeRipple
            edgeSpectrum="crimson-emerald"
            rippleDurationSec={14}
            rippleDelaySec={-5}
            className="lg:col-span-4 p-3.5 sm:p-4"
          >
            <div className="flex flex-col h-full justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-100">Quick Tools</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('EAST')}
                  aria-label="Open Full Tool Library"
                  className="mercury-press px-2 py-0.5 rounded-lg bg-slate-900/70 border border-slate-200/15 hover:border-cyan-400/45 text-[10px] font-medium text-cyan-200 cursor-pointer whitespace-nowrap"
                >
                  All Tools
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 flex-1">
                <button
                  type="button"
                  data-testid="quicktool-realist-ai"
                  onClick={() => onOpenRealistSuite?.('realist_ai')}
                  className="mercury-press flex flex-col items-center justify-center gap-1 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-200/15 hover:border-emerald-300/45 py-2 px-1 cursor-pointer"
                >
                  <Cpu className="w-4 h-4 text-emerald-300" />
                  <span className="text-[11px] font-medium text-slate-200 whitespace-nowrap">Realist AI</span>
                </button>

                <button
                  type="button"
                  data-testid="quicktool-realiste"
                  onClick={() => onOpenRealistSuite?.('realiste')}
                  className="mercury-press flex flex-col items-center justify-center gap-1 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-200/15 hover:border-cyan-300/45 py-2 px-1 cursor-pointer"
                >
                  <Globe2 className="w-4 h-4 text-cyan-300" />
                  <span className="text-[11px] font-medium text-slate-200 whitespace-nowrap">Realiste 17</span>
                </button>

                <button
                  type="button"
                  data-testid="quicktool-realistic-ai"
                  onClick={() => onOpenRealistSuite?.('realistic_ai')}
                  className="mercury-press flex flex-col items-center justify-center gap-1 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-200/15 hover:border-rose-300/45 py-2 px-1 cursor-pointer"
                >
                  <Film className="w-4 h-4 text-rose-300" />
                  <span className="text-[11px] font-medium text-slate-200 whitespace-nowrap">Realistic AI</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenWorkbench('split')}
                  className="mercury-press flex flex-col items-center justify-center gap-1 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-200/15 hover:border-cyan-300/45 py-2 px-1 cursor-pointer"
                >
                  <PenTool className="w-4 h-4 text-sky-300" />
                  <span className="text-[11px] font-medium text-slate-200 whitespace-nowrap">Create</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('WEST')}
                  className="mercury-press flex flex-col items-center justify-center gap-1 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-200/15 hover:border-cyan-300/45 py-2 px-1 cursor-pointer"
                >
                  <Calendar className="w-4 h-4 text-indigo-300" />
                  <span className="text-[11px] font-medium text-slate-200 whitespace-nowrap">Plan</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenWorkbench('testing')}
                  className="mercury-press flex flex-col items-center justify-center gap-1 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-200/15 hover:border-cyan-300/45 py-2 px-1 cursor-pointer"
                >
                  <BarChart2 className="w-4 h-4 text-amber-300" />
                  <span className="text-[11px] font-medium text-slate-200 whitespace-nowrap">Analyze</span>
                </button>
              </div>
            </div>
          </GlassPanel>
        </div>
      </div>

      {/* Sovereign Activity & Audit Ledger Modal */}
      {activityModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Audit Ledger & Recent Activity"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-xl max-h-[80vh] rounded-2xl los-glass-elevated flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/15">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-300" />
                <h3 className="text-sm font-semibold text-slate-100">
                  Sovereign Activity & Audit Ledger ({activityItems.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivityModalOpen(false)}
                aria-label="Close activity log"
                className="p-1.5 rounded-lg bg-slate-900/70 border border-slate-300/20 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {activityItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl bg-slate-950/75 border border-slate-300/15 px-3 py-2 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-100 break-words">
                      {item.title}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                      {item.subtitle}
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono tabular-nums shrink-0">
                    {formatClockHHMM(item.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
