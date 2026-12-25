import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, ShieldCheck, X } from 'lucide-react';

interface TelemetryAnchorEvent {
  id: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  is5xx: boolean;
  timestamp: string;
}

interface TelemetryPayload {
  anchors?: {
    totalBuffered: number;
    p50LatencyMs: number;
    p95LatencyMs: number;
    recent5xxCount: number;
    rollbackRecommended: boolean;
    rollbackThreshold5xx: number;
    recent: TelemetryAnchorEvent[];
  };
}

interface SweepProbe {
  name: string;
  ok: boolean;
  detail: string;
  ms: number;
}

export interface TelemetryDockProps {
  isOpen: boolean;
  onClose: () => void;
  sweepTriggerSeq?: number;
  onOpenImmuneLoop?: () => void;
}

function LatencySparkline({ samples }: { samples: number[] }) {
  if (samples.length < 2) {
    return (
      <div className="h-9 flex items-center text-[11px] text-slate-500">
        Waiting for endpoint samples
      </div>
    );
  }
  const width = 180;
  const height = 34;
  const max = Math.max(10, ...samples);
  const points = samples
    .map((v, i) => {
      const x = (i / (samples.length - 1)) * width;
      const y = height - 3 - (v / max) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      aria-label="Endpoint latency sparkline"
    >
      <polyline
        fill="none"
        stroke="rgba(56, 189, 248, 0.85)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export const TelemetryDock: React.FC<TelemetryDockProps> = ({
  isOpen,
  onClose,
  sweepTriggerSeq = 0,
  onOpenImmuneLoop,
}) => {
  const [data, setData] = useState<TelemetryPayload['anchors'] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSweeping, setIsSweeping] = useState(false);
  const [sweepProbes, setSweepProbes] = useState<SweepProbe[]>([]);
  const [sweepOk, setSweepOk] = useState<boolean | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const fetchTelemetry = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/hardening/telemetry');
      if (!res.ok) return;
      const json = (await res.json()) as TelemetryPayload;
      if (json.anchors) {
        setData(json.anchors);
        setLastUpdated(new Date().toLocaleTimeString([], { hour12: false }));
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const runSweep = useCallback(async () => {
    setIsSweeping(true);
    try {
      const res = await fetch('/api/hardening/sandbox-sweep', { method: 'POST' });
      const json = await res.json();
      setSweepOk(Boolean(json?.ok));
      setSweepProbes(Array.isArray(json?.probes) ? (json.probes as SweepProbe[]) : []);
      await fetchTelemetry();
    } catch {
      setSweepOk(false);
    } finally {
      setIsSweeping(false);
    }
  }, [fetchTelemetry]);

  useEffect(() => {
    if (!isOpen) return;
    void fetchTelemetry();
    const timer = window.setInterval(() => void fetchTelemetry(), 6000);
    return () => window.clearInterval(timer);
  }, [isOpen, fetchTelemetry]);

  useEffect(() => {
    if (isOpen && sweepTriggerSeq > 0) {
      void runSweep();
    }
  }, [isOpen, sweepTriggerSeq, runSweep]);

  if (!isOpen) return null;

  const sparkSamples = data ? data.recent.slice(0, 24).reverse().map((r) => r.durationMs) : [];

  return (
    <section
      aria-label="Live Telemetry Dock"
      data-testid="telemetry-dock"
      className="fixed bottom-0 inset-x-0 z-40 h-44 bg-[#070b14]/96 backdrop-blur-md border-t border-slate-800/90 text-slate-200 flex flex-col shadow-[0_-16px_40px_-16px_rgba(0,0,0,0.85)]"
    >
      {/* Dock header bar */}
      <div className="flex items-center justify-between gap-4 px-4 py-1.5 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-3 text-xs min-w-0">
          <span className="font-semibold text-slate-100 whitespace-nowrap">Telemetry Dock</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-400 tabular-nums whitespace-nowrap">
            p50 <span className="text-slate-100">{data ? `${data.p50LatencyMs}ms` : '—'}</span>
          </span>
          <span className="text-slate-400 tabular-nums whitespace-nowrap">
            p95 <span className="text-slate-100">{data ? `${data.p95LatencyMs}ms` : '—'}</span>
          </span>
          <span className="text-slate-400 tabular-nums whitespace-nowrap">
            5xx{' '}
            <span className={data?.rollbackRecommended ? 'text-rose-300 font-medium' : 'text-emerald-300'}>
              {data ? `${data.recent5xxCount}/${data.rollbackThreshold5xx}` : '—'}
            </span>
          </span>
          {lastUpdated && (
            <span className="hidden sm:inline text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
              Updated {lastUpdated}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void runSweep()}
            disabled={isSweeping}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-cyan-400/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-medium text-cyan-100 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {isSweeping ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3 h-3" />}
            Run A2A Sweep
          </button>
          <button
            type="button"
            onClick={() => void fetchTelemetry()}
            disabled={isLoading}
            aria-label="Refresh telemetry"
            className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          {onOpenImmuneLoop && (
            <button
              type="button"
              onClick={onOpenImmuneLoop}
              className="hidden sm:inline px-2 py-1 text-[11px] text-slate-400 hover:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              Open Immune Loop
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close telemetry dock"
            className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Dock body: sparkline + request anchors + optional sweep outcome */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-800/70 overflow-hidden">
        <div className="md:col-span-3 px-4 py-2.5 flex flex-col justify-between">
          <div>
            <div className="text-[11px] text-slate-500">Latency trend (last 24 calls)</div>
            <div className="mt-1.5">
              <LatencySparkline samples={sparkSamples} />
            </div>
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">
            Rollback hook:{' '}
            <span className={data?.rollbackRecommended ? 'text-rose-300 font-medium' : 'text-emerald-300'}>
              {data?.rollbackRecommended ? 'Threshold reached' : 'Armed'}
            </span>
          </div>
        </div>

        <div className="md:col-span-6 overflow-y-auto px-4 py-2">
          <div className="text-[11px] text-slate-500 mb-1">Recent endpoint anchors</div>
          {data && data.recent.length > 0 ? (
            <div className="space-y-0.5 font-mono text-[11px]">
              {data.recent.slice(0, 8).map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-2 py-0.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-500 w-10 shrink-0">{entry.method}</span>
                    <span className="text-slate-200 truncate">{entry.path}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className={entry.is5xx ? 'text-rose-300' : entry.status >= 400 ? 'text-amber-300' : 'text-emerald-300'}>
                      {entry.status}
                    </span>
                    <span className="text-slate-500 w-12 text-right">{entry.durationMs}ms</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 py-2">No buffered API events yet.</p>
          )}
        </div>

        <div className="md:col-span-3 overflow-y-auto px-4 py-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] text-slate-500">Air-gapped sweep</span>
            {sweepOk !== null && (
              <span className={`text-[11px] font-medium ${sweepOk ? 'text-emerald-300' : 'text-rose-300'}`}>
                {sweepOk ? 'Passed' : 'Check failed'}
              </span>
            )}
          </div>
          {sweepProbes.length > 0 ? (
            <ul className="space-y-1 text-[11px]">
              {sweepProbes.map((probe) => (
                <li key={probe.name} className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 truncate">{probe.name}</span>
                  <span className={`shrink-0 tabular-nums ${probe.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {probe.ok ? 'PASS' : 'FAIL'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-slate-500 py-2">
              Run a local sweep to check redaction, SQL guard, 5xx rate, and ledger integrity.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
