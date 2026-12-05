import React, { useEffect, useRef, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  Cpu,
  Wrench,
  Sparkles,
  Check,
  Rocket,
  GitBranch,
  Columns2,
  Home,
  Activity,
  Wifi,
  Presentation,
  LogIn,
  LogOut,
  CloudUpload,
} from 'lucide-react';
import { ModelOption } from '../../types';
import { ControlPlaneState } from '../../utils/ingestionControlPlane';
import { SpatialDirection } from '../../utils/spatialNavigation';
import type { CloudProjectSummary } from '../../contexts/FirebaseContext';

interface SystemStatusProps {
  selectedModel: ModelOption;
  availableModels: ModelOption[];
  onSelectModel: (model: ModelOption) => void;
  controlPlaneState: ControlPlaneState;
  activeDirection: SpatialDirection;
  activeFilesCount?: number;
  onGoHome: () => void;
  onNavigateDirection?: (dir: SpatialDirection) => void;
  onOpenSecurity: () => void;
  onOpenDeploy: () => void;
  onOpenVersionControl: () => void;
  onOpenModelAllowlist: () => void;
  onOpenSplitCanvas?: () => void;
  isFoyerOpen?: boolean;
  onOpenStudioFoyer?: () => void;
  firebaseUser?: {
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null;
  isAuthSigningIn?: boolean;
  cloudProjects?: CloudProjectSummary[];
  isCloudSyncing?: boolean;
  onGoogleSignIn?: () => void;
  onGoogleSignOut?: () => void;
  onSaveProjectToCloud?: () => Promise<{ ok: boolean; detail: string }>;
  onLoadCloudProject?: (proj: CloudProjectSummary) => void;
}

export const SystemStatus: React.FC<SystemStatusProps> = ({
  selectedModel,
  availableModels,
  onSelectModel,
  controlPlaneState,
  activeDirection,
  activeFilesCount = 15,
  onGoHome,
  onNavigateDirection,
  onOpenSecurity,
  onOpenDeploy,
  onOpenVersionControl,
  onOpenModelAllowlist,
  onOpenSplitCanvas,
  isFoyerOpen = false,
  onOpenStudioFoyer,
  firebaseUser = null,
  isAuthSigningIn = false,
  cloudProjects = [],
  isCloudSyncing = false,
  onGoogleSignIn,
  onGoogleSignOut,
  onSaveProjectToCloud,
  onLoadCloudProject,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [cloudActionMsg, setCloudActionMsg] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsModelMenuOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setIsAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const timeFormatted = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const isModeActive = controlPlaneState.mode === 'ACTIVE';
  const isModeRestricted = controlPlaneState.mode === 'RESTRICTED';

  return (
    <header className="relative z-40 shrink-0 px-3 sm:px-5 pt-2.5 pb-1">
      {/* Suspended Sculpted Liquid-Glass Top Ribbon */}
      <div
        className="max-w-[1480px] mx-auto h-11 px-2.5 sm:px-4 rounded-full flex items-center justify-between gap-4 border border-slate-200/20 bg-[#060a14]/75 backdrop-blur-2xl"
        style={{
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -1px 0 rgba(52,211,153,0.18), 0 10px 30px -12px rgba(2,6,23,0.92), 0 0 24px -12px rgba(244,63,94,0.25)',
        }}
      >
        {/* Left: Liquid Orb Brand + Quick Spatial Glyphs */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 text-left group cursor-pointer whitespace-nowrap shrink-0"
            title={
              isFoyerOpen
                ? 'Enter Liquid OS Workspace Home'
                : activeDirection === 'HOME'
                ? 'Liquid OS Core'
                : 'Return to Orbital Home'
            }
          >
            <span
              className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center border border-slate-200/40 bg-slate-950 shrink-0 relative"
              style={{
                background:
                  'radial-gradient(circle at 32% 28%, #f8fafc 0%, #67e8f9 25%, #0f172a 70%, #020617 100%)',
                boxShadow: '0 0 14px -2px rgba(52,211,153,0.5)',
              }}
            >
              <img
                src="/pipeline-operator-mark.jpg"
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            </span>
            <span className="text-xs sm:text-sm font-semibold tracking-[0.14em] text-slate-100 hidden sm:inline whitespace-nowrap">
              LIQUID <span className="text-cyan-300">OS</span>
            </span>
          </button>

          <div className="hidden md:flex items-center gap-1 pl-2 border-l border-slate-200/15">
            <button
              type="button"
              onClick={onGoHome}
              aria-label="Home Matrix"
              title="Workspace Home Matrix"
              className={`mercury-press p-1.5 rounded-full cursor-pointer transition-colors ${
                !isFoyerOpen && activeDirection === 'HOME'
                  ? 'text-cyan-200 bg-cyan-500/15'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateDirection?.('WEST')}
              title={`${activeFilesCount} Workspace Files`}
              className="mercury-press px-2 py-1 rounded-full text-xs font-mono font-semibold text-slate-200 hover:text-cyan-200 tabular-nums cursor-pointer whitespace-nowrap"
            >
              {activeFilesCount}
            </button>
            <button
              type="button"
              onClick={() => onNavigateDirection?.('NORTH')}
              aria-label="System Telemetry Waveform"
              title="System Telemetry"
              className={`mercury-press p-1.5 rounded-full cursor-pointer transition-colors ${
                !isFoyerOpen && activeDirection === 'NORTH'
                  ? 'text-emerald-300 bg-emerald-500/15'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Controls: Model Switcher + Security + Split Canvas + Utility + Tabular Clock */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Multi-Model Switcher */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setIsModelMenuOpen((prev) => !prev)}
              className="mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-slate-300/20 bg-slate-900/70 hover:border-cyan-400/45 text-xs text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
              title="Switch Active AI Model"
            >
              <Cpu className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="font-medium truncate max-w-[96px] sm:max-w-[140px]">
                {selectedModel.name}
              </span>
              {selectedModel.supportsTools && (
                <span className="hidden xl:inline text-[10px] text-emerald-300 font-medium">
                  · Tools
                </span>
              )}
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </button>

            {isModelMenuOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-24px)] rounded-2xl los-glass-elevated p-2 z-50 animate-fade-in">
                <div className="px-2.5 py-1.5 border-b border-slate-200/10 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-200 uppercase tracking-wider">
                    Codex &amp; Edge Models
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsModelMenuOpen(false);
                      onOpenModelAllowlist();
                    }}
                    className="text-[10px] text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
                  >
                    Allowlist →
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto py-1 space-y-1">
                  {availableModels.map((model) => {
                    const active = model.id === selectedModel.id;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => {
                          onSelectModel(model);
                          setIsModelMenuOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                          active
                            ? 'bg-cyan-500/15 border-cyan-400/40'
                            : 'bg-transparent border-transparent hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-semibold text-slate-100">
                              {model.name}
                            </span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              {model.provider}
                            </span>
                            {model.supportsPuter && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950/70 text-cyan-300 border border-cyan-500/30">
                                Puter
                              </span>
                            )}
                            {model.supportsTools && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-500/30">
                                <Wrench className="w-2.5 h-2.5" />
                                Tools
                              </span>
                            )}
                            {model.supportsReasoning && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-indigo-950/70 text-indigo-300 border border-indigo-500/30">
                                <Sparkles className="w-2.5 h-2.5" />
                                Reasoning
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                            {model.description}
                          </p>
                        </div>
                        {active && <Check className="w-3.5 h-3.5 text-cyan-300 shrink-0 mt-0.5" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Control Plane Security Trigger */}
          <button
            type="button"
            onClick={onOpenSecurity}
            className={`mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs cursor-pointer whitespace-nowrap shrink-0 ${
              isModeActive
                ? 'border-emerald-500/35 bg-emerald-950/35 hover:border-emerald-400/55 text-emerald-200'
                : isModeRestricted
                ? 'border-amber-500/40 bg-amber-950/35 text-amber-200'
                : 'border-rose-500/50 bg-rose-950/45 text-rose-200'
            }`}
            title="Open Security, Keys & Control Plane Diagnostics"
          >
            {isModeActive ? (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert
                className={`w-3.5 h-3.5 shrink-0 ${
                  isModeRestricted ? 'text-amber-400' : 'text-rose-400'
                }`}
              />
            )}
            <span className="hidden sm:inline font-medium">
              {isModeActive ? 'Secure' : controlPlaneState.mode}
            </span>
            <span className="hidden xl:inline font-mono text-[10px] text-slate-400 tabular-nums">
              · Epoch #{controlPlaneState.epoch}
            </span>
          </button>

          {/* Studio Foyer, Split Canvas, Git & Deploy */}
          <div className="hidden md:flex items-center gap-1 shrink-0">
            {onOpenStudioFoyer && (
              <button
                type="button"
                data-testid="topbar-studio-foyer-btn"
                onClick={onOpenStudioFoyer}
                title={isFoyerOpen ? 'Return to Workspace Home' : 'Open Live Presentation Studio'}
                className={`mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  isFoyerOpen
                    ? 'border-cyan-300/60 bg-cyan-500/25 text-cyan-100 shadow-[0_0_16px_-6px_rgba(34,211,238,0.65)]'
                    : 'border-slate-300/20 bg-slate-900/65 hover:border-cyan-400/45 text-slate-200'
                }`}
              >
                <Presentation className="w-3.5 h-3.5 text-cyan-300" />
                <span className="hidden lg:inline">Studio</span>
              </button>
            )}
            {onOpenSplitCanvas && (
              <button
                type="button"
                data-testid="topbar-split-canvas-btn"
                onClick={onOpenSplitCanvas}
                title="Open Split-Screen Live Preview Canvas"
                className="mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-medium text-cyan-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Columns2 className="w-3.5 h-3.5 text-cyan-300" />
                <span className="hidden lg:inline">Split Canvas</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenVersionControl}
              title="Version Control & Commit History"
              className="mercury-press p-1.5 rounded-full border border-slate-300/15 bg-slate-900/60 hover:border-cyan-400/40 text-slate-300 hover:text-cyan-200 cursor-pointer"
            >
              <GitBranch className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenDeploy}
              title="Ed25519 Verified Deployment Pipeline"
              className="mercury-press p-1.5 rounded-full border border-slate-300/15 bg-slate-900/60 hover:border-cyan-400/40 text-slate-300 hover:text-cyan-200 cursor-pointer"
            >
              <Rocket className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Google Account / Cloud Workspace Control */}
          <div className="relative shrink-0" ref={accountRef}>
            {firebaseUser ? (
              <>
                <button
                  type="button"
                  data-testid="topbar-account-btn"
                  onClick={() => setIsAccountMenuOpen((prev) => !prev)}
                  className="mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-cyan-400/35 bg-slate-900/75 hover:border-cyan-300/60 text-xs text-slate-100 cursor-pointer whitespace-nowrap"
                  title={firebaseUser.email || 'Cloud Account'}
                >
                  {firebaseUser.photoURL ? (
                    <img
                      src={firebaseUser.photoURL}
                      alt=""
                      className="w-4 h-4 rounded-full object-cover border border-cyan-400/40"
                    />
                  ) : (
                    <span className="w-4 h-4 rounded-full bg-cyan-500/25 border border-cyan-400/40 text-[10px] font-semibold text-cyan-200 flex items-center justify-center">
                      {(firebaseUser.displayName || firebaseUser.email || 'U')[0].toUpperCase()}
                    </span>
                  )}
                  <span className="hidden lg:inline max-w-[96px] truncate font-medium">
                    {(firebaseUser.displayName || firebaseUser.email || 'Account').split(' ')[0]}
                  </span>
                  <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>

                {isAccountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-24px)] rounded-2xl los-glass-elevated p-3 z-50 space-y-2.5 animate-fade-in">
                    <div className="pb-2 border-b border-slate-200/10">
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {firebaseUser.displayName || 'LiquidOS Operator'}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        {firebaseUser.email}
                      </div>
                    </div>

                    {onSaveProjectToCloud && (
                      <button
                        type="button"
                        disabled={isCloudSyncing}
                        onClick={async () => {
                          const res = await onSaveProjectToCloud();
                          setCloudActionMsg(res.detail);
                        }}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-xs font-medium text-cyan-100 cursor-pointer disabled:opacity-50"
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        <span>{isCloudSyncing ? 'Syncing Project...' : 'Save Active Project to Cloud'}</span>
                      </button>
                    )}

                    {cloudProjects.length > 0 && onLoadCloudProject && (
                      <div className="space-y-1 pt-1">
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                          Saved Cloud Projects ({cloudProjects.length})
                        </div>
                        <div className="max-h-32 overflow-y-auto space-y-1">
                          {cloudProjects.map((cp) => (
                            <button
                              key={cp.projectId}
                              type="button"
                              onClick={() => {
                                onLoadCloudProject(cp);
                                setCloudActionMsg(`Loaded "${cp.name}" from Firestore.`);
                                setIsAccountMenuOpen(false);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-white/[0.06] border border-slate-200/10 text-[11px] text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="truncate font-medium">{cp.name}</span>
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                                {cp.filesCount}f
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {cloudActionMsg && (
                      <div className="text-[11px] text-cyan-200 bg-cyan-950/40 border border-cyan-500/25 rounded-lg px-2.5 py-1.5 break-words">
                        {cloudActionMsg}
                      </div>
                    )}

                    {onGoogleSignOut && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          onGoogleSignOut();
                        }}
                        className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/15 hover:border-rose-400/45 text-xs text-slate-300 hover:text-rose-200 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              onGoogleSignIn && (
                <button
                  type="button"
                  data-testid="topbar-signin-btn"
                  disabled={isAuthSigningIn}
                  onClick={onGoogleSignIn}
                  className="mercury-press flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-slate-300/20 bg-slate-900/75 hover:border-cyan-400/45 text-xs font-medium text-slate-100 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  title="Sign in with Google for Cloud Firestore Sync"
                >
                  <LogIn className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="hidden sm:inline">
                    {isAuthSigningIn ? 'Signing In...' : 'Sign In'}
                  </span>
                </button>
              )
            )}
          </div>

          {/* Live Link & Tabular Clock */}
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200/15 shrink-0 tabular-nums">
            <Wifi className="w-3.5 h-3.5 text-emerald-300 hidden sm:block" aria-hidden="true" />
            <span className="text-xs font-semibold text-slate-100 font-mono whitespace-nowrap">
              {timeFormatted}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};

