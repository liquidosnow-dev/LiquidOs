import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  FlaskConical,
  GripHorizontal,
  Minimize2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  BuildVerificationTracker,
  computeTestingDayStats,
} from '../utils/trainingSuite';

interface BuildCounterWidgetProps {
  tracker: BuildVerificationTracker;
  watchTestStatus?: {
    isRunning: boolean;
    passed: number;
    failed: number;
    total: number;
  } | null;
  isExternalPublished: boolean;
  publishedUrl?: string | null;
  onRunLiveVerification: () => Promise<void>;
  onOpenTrainingSuite: () => void;
  onOpenPublishTab: () => void;
  onExportBundle: () => void;
  onResetBaseline: () => void;
}

export const BuildCounterWidget: React.FC<BuildCounterWidgetProps> = ({
  tracker,
  watchTestStatus,
  isExternalPublished,
  publishedUrl,
  onRunLiveVerification,
  onOpenTrainingSuite,
  onOpenPublishTab,
  onExportBundle,
  onResetBaseline,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ dragging: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  const dayStats = computeTestingDayStats(tracker);
  const latestScore =
    watchTestStatus && watchTestStatus.total > 0
      ? watchTestStatus
      : tracker.lastVitestScore;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.dragging) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const clampedX = Math.max(-window.innerWidth + 380, Math.min(24, dragRef.current.originX + dx));
      const clampedY = Math.max(-window.innerHeight + 360, Math.min(24, dragRef.current.originY + dy));
      setOffset({ x: clampedX, y: clampedY });
    };
    const onPointerUp = () => {
      dragRef.current.dragging = false;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleRunVerification = async () => {
    setIsVerifying(true);
    try {
      await onRunLiveVerification();
    } finally {
      setIsVerifying(false);
    }
  };

  if (!isOpen) {
    return (
      <div className="fixed bottom-16 right-3 sm:right-5 z-35">
        <button
          type="button"
          data-testid="build-counter-pill"
          onClick={() => setIsOpen(true)}
          title="Open Build Verification & Testing-Day Counter"
          className="mercury-press flex items-center gap-2.5 px-3 py-1.5 rounded-xl obsidian-panel shadow-[0_12px_28px_-10px_rgba(2,6,23,0.92)] hover:border-cyan-400/45 text-xs text-slate-200 cursor-pointer whitespace-nowrap"
        >
          <CalendarClock className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span className="font-display font-semibold text-slate-100">
            Day {dayStats.activeTestingDaysCount}
          </span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="font-mono text-[11px] tabular-nums text-slate-300">
            {isExternalPublished ? 'Published' : 'Hosted Preview'}
          </span>
          {latestScore && (
            <>
              <span className="text-slate-500 hidden sm:inline" aria-hidden="true">·</span>
              <span
                className={`hidden sm:inline font-mono text-[11px] tabular-nums ${
                  latestScore.failed > 0 ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {latestScore.passed}/{latestScore.total}
              </span>
            </>
          )}
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Build Verification and Testing-Day Counter"
      data-testid="build-counter-window"
      style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
      className="fixed bottom-16 right-3 sm:right-5 z-45 w-[360px] max-w-[calc(100vw-24px)] rounded-2xl obsidian-panel bg-[#080d1a]/95 backdrop-blur-2xl shadow-[0_24px_60px_-16px_rgba(2,6,23,0.95)] text-slate-200 overflow-hidden"
    >
      {/* Draggable Title Bar */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          dragRef.current = {
            dragging: true,
            startX: e.clientX,
            startY: e.clientY,
            originX: offset.x,
            originY: offset.y,
          };
        }}
        className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200/10 bg-slate-950/60 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <h3 className="text-xs font-display font-semibold text-slate-100 truncate">
            Build Verification &amp; Day Counter
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleRunVerification}
            disabled={isVerifying}
            title="Run live server, sandbox, and parity diagnostics"
            className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-200 hover:bg-white/[0.06] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Minimize counter window"
            title="Collapse to corner pill (Esc)"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/[0.06] cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3.5 text-xs">
        {/* Posture Row */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/10">
          <div>
            <div className="text-[11px] text-slate-400">Build Posture</div>
            <div className="mt-0.5 flex items-center gap-1.5 font-medium text-slate-100">
              {isExternalPublished ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              )}
              <span>
                {isExternalPublished ? 'Externally Published' : 'Hosted Preview · Not Published'}
              </span>
            </div>
            {publishedUrl && isExternalPublished && (
              <div className="text-[11px] font-mono text-cyan-300 truncate max-w-[210px] mt-0.5">
                {publishedUrl}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onOpenPublishTab();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200/15 hover:border-cyan-400/45 text-[11px] font-medium text-cyan-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Publish</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>

        {/* Tabular Counter Strip */}
        <div className="grid grid-cols-3 gap-3 pb-3 border-b border-slate-200/10">
          <div>
            <div className="text-[11px] text-slate-400">Testing Days</div>
            <div className="mt-0.5 text-lg font-display font-semibold text-slate-100 tabular-nums">
              {dayStats.activeTestingDaysCount}
            </div>
            <div className="text-[10px] font-mono text-slate-500 tabular-nums">
              Span {dayStats.calendarDaysElapsed}d
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Streak</div>
            <div className="mt-0.5 text-lg font-display font-semibold text-cyan-300 tabular-nums">
              {dayStats.currentStreakDays}d
            </div>
            <div className="text-[10px] font-mono text-slate-500 tabular-nums">
              {dayStats.isActiveToday ? 'Active today' : 'Pending run'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Verified Runs</div>
            <div className="mt-0.5 text-lg font-display font-semibold text-emerald-300 tabular-nums">
              {tracker.totalVerifiedRuns}
            </div>
            <div className="text-[10px] font-mono text-slate-500 tabular-nums">
              Since {new Date(tracker.baselineStartedAt).toLocaleDateString()}
            </div>
          </div>
        </div>

        {/* Live Verification Scores */}
        <div className="space-y-2 pb-3 border-b border-slate-200/10">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Unit Suite Score</span>
            <span className="font-mono tabular-nums text-slate-200">
              {latestScore
                ? `${latestScore.passed}/${latestScore.total} passed${
                    latestScore.failed > 0 ? ` · ${latestScore.failed} failed` : ''
                  }`
                : 'Awaiting test run'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Server &amp; Sandbox</span>
            <span className="font-mono tabular-nums text-slate-200">
              {tracker.lastLiveChecks
                ? `${tracker.lastLiveChecks.healthOk ? 'Health OK' : 'Offline'} · ${
                    tracker.lastLiveChecks.jsSandboxMs !== null
                      ? `VM ${tracker.lastLiveChecks.jsSandboxMs}ms`
                      : 'VM —'
                  } · ${tracker.lastLiveChecks.jcsParityOk ? 'JCS Parity' : 'JCS —'}`
                : 'Click Verify Live below'}
            </span>
          </div>
          <div className="text-[10px] text-slate-500">
            Last verified:{' '}
            <span className="font-mono tabular-nums text-slate-400">
              {tracker.lastVerifiedAt
                ? new Date(tracker.lastVerifiedAt).toLocaleTimeString()
                : 'Never'}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleRunVerification}
            disabled={isVerifying}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-100 font-medium cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{isVerifying ? 'Verifying...' : 'Verify Live'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onOpenTrainingSuite();
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/15 hover:border-cyan-400/45 text-slate-200 font-medium cursor-pointer whitespace-nowrap"
          >
            <FlaskConical className="w-3.5 h-3.5 text-cyan-300" />
            <span>Training Suite</span>
          </button>
        </div>

        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
          <button
            type="button"
            onClick={onExportBundle}
            className="inline-flex items-center gap-1 hover:text-slate-100 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={onResetBaseline}
            className="inline-flex items-center gap-1 hover:text-rose-300 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Baseline</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
