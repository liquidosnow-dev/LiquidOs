import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Maximize2,
  Minimize2,
  Send,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  ArtifactConsoleEntry,
  ConsoleFilterLevel,
  countConsoleLogs,
  filterConsoleLogs,
  formatConsoleLogsForCopy,
} from '../utils/artifactPreview';

interface ArtifactConsoleDrawerProps {
  logs: ArtifactConsoleEntry[];
  isOpen: boolean;
  isLivePreviewVisible: boolean;
  onClearLogs: () => void;
  onClose: () => void;
  onEvaluateExpression: (expression: string) => void;
}

const LEVEL_BADGE_CLASS: Record<ArtifactConsoleEntry['level'], string> = {
  error: 'bg-rose-950 text-rose-300 border border-rose-500/35',
  warn: 'bg-amber-950 text-amber-300 border border-amber-500/35',
  info: 'bg-sky-950 text-sky-300 border border-sky-500/35',
  debug: 'bg-violet-950 text-violet-300 border border-violet-500/35',
  log: 'bg-slate-800 text-cyan-300 border border-slate-700',
};

const LEVEL_TEXT_CLASS: Record<ArtifactConsoleEntry['level'], string> = {
  error: 'text-rose-200',
  warn: 'text-amber-200',
  info: 'text-sky-200',
  debug: 'text-violet-200',
  log: 'text-slate-200',
};

export const ArtifactConsoleDrawer: React.FC<ArtifactConsoleDrawerProps> = ({
  logs,
  isOpen,
  isLivePreviewVisible,
  onClearLogs,
  onClose,
  onEvaluateExpression,
}) => {
  const [logFilter, setLogFilter] = useState<ConsoleFilterLevel>('all');
  const [logSearch, setLogSearch] = useState('');
  const [consoleCommand, setConsoleCommand] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  const consoleScrollRef = useRef<HTMLDivElement>(null);

  const logCounts = useMemo(() => countConsoleLogs(logs), [logs]);
  const filteredLogs = useMemo(
    () => filterConsoleLogs(logs, logFilter, logSearch),
    [logs, logFilter, logSearch]
  );

  useEffect(() => {
    if (isOpen && consoleScrollRef.current) {
      consoleScrollRef.current.scrollTop = consoleScrollRef.current.scrollHeight;
    }
  }, [logs.length, isOpen]);

  if (!isOpen) return null;

  const handleCopyLogs = async () => {
    const target = filteredLogs.length > 0 ? filteredLogs : logs;
    if (target.length === 0) return;
    try {
      await navigator.clipboard.writeText(formatConsoleLogsForCopy(target));
      setCopiedLogs(true);
      window.setTimeout(() => setCopiedLogs(false), 1600);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  const handleSubmitEval = (e: React.FormEvent) => {
    e.preventDefault();
    const expr = consoleCommand.trim();
    if (!expr || !isLivePreviewVisible) return;
    onEvaluateExpression(expr);
    setCommandHistory((prev) => [expr, ...prev.slice(0, 29)]);
    setHistoryIndex(-1);
    setConsoleCommand('');
  };

  const handleReplKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (commandHistory.length === 0) return;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const nextIdx = Math.min(historyIndex + 1, commandHistory.length - 1);
      setHistoryIndex(nextIdx);
      setConsoleCommand(commandHistory[nextIdx] ?? '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setConsoleCommand('');
      } else {
        const nextIdx = historyIndex - 1;
        setHistoryIndex(nextIdx);
        setConsoleCommand(commandHistory[nextIdx] ?? '');
      }
    }
  };

  return (
    <div
      data-testid="sandbox-console-drawer"
      className={`relative z-10 border-t border-white/15 glass-surface-1 flex flex-col font-mono text-xs shrink-0 shadow-2xl ${
        isExpanded ? 'h-72' : 'h-48'
      }`}
    >
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between px-3 py-1.5 bg-black/40 border-b border-white/10 text-slate-400 gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="font-semibold text-slate-200 whitespace-nowrap">Sandbox Console</span>
          <span className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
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
            className="w-28 sm:w-40 px-2 py-0.5 rounded-md bg-slate-950/90 border border-white/10 text-[11px] text-slate-200 placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
          />

          <div
            role="tablist"
            aria-label="Console level filter"
            className="flex items-center gap-0.5 bg-slate-950/70 p-0.5 rounded-md border border-white/10"
          >
            {(['all', 'log', 'warn', 'error'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                role="tab"
                aria-selected={logFilter === lvl}
                onClick={() => setLogFilter(lvl)}
                className={`mercury-press px-1.5 py-0.5 rounded text-[10px] uppercase tabular-nums cursor-pointer whitespace-nowrap shrink-0 ${
                  logFilter === lvl
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/45'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {lvl} ({logCounts[lvl]})
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopyLogs}
            disabled={logs.length === 0}
            className="mercury-press px-2 py-0.5 rounded text-[11px] hover:text-slate-100 disabled:opacity-40 cursor-pointer whitespace-nowrap inline-flex items-center gap-1 shrink-0"
            title="Copy visible console logs"
          >
            {copiedLogs ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClearLogs}
            disabled={logs.length === 0}
            className="mercury-press px-2 py-0.5 rounded text-[11px] hover:text-slate-100 disabled:opacity-40 cursor-pointer whitespace-nowrap inline-flex items-center gap-1 shrink-0"
            title="Clear console logs"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-label={isExpanded ? 'Compact console height' : 'Expand console height'}
            className="mercury-press p-1 rounded hover:text-slate-100 cursor-pointer shrink-0"
            title={isExpanded ? 'Compact console height' : 'Expand console height'}
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Console Drawer"
            className="mercury-press p-1 rounded hover:text-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Log Stream */}
      <div
        ref={consoleScrollRef}
        className="flex-1 overflow-y-auto px-3 py-1.5 space-y-1 font-mono min-h-0"
      >
        {filteredLogs.length === 0 ? (
          <div className="text-slate-500 italic py-2">
            {logs.length === 0
              ? 'No console logs recorded yet. Run code in Canvas or evaluate an expression below.'
              : 'No console logs match the active filter.'}
          </div>
        ) : (
          filteredLogs.map((log) => (
            <div
              key={log.id}
              className="flex items-start gap-2 py-0.5 border-b border-white/[0.04] last:border-b-0"
            >
              <span className="text-slate-500 shrink-0 tabular-nums">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>
              <span
                className={`shrink-0 uppercase text-[10px] font-bold px-1.5 py-0.2 rounded ${LEVEL_BADGE_CLASS[log.level]}`}
              >
                {log.level}
              </span>
              {log.source === 'repl' && (
                <span className="shrink-0 uppercase text-[10px] text-cyan-400">repl</span>
              )}
              <span className={`whitespace-pre-wrap break-all ${LEVEL_TEXT_CLASS[log.level]}`}>
                {log.message}
              </span>
            </div>
          ))
        )}
      </div>

      {/* REPL Evaluator */}
      <form
        onSubmit={handleSubmitEval}
        className="flex items-center gap-2 px-3 py-1.5 bg-black/45 border-t border-white/10 shrink-0"
      >
        <span className="text-cyan-400 font-bold" aria-hidden="true">
          &gt;
        </span>
        <input
          type="text"
          aria-label="Sandbox JS evaluator"
          value={consoleCommand}
          onChange={(e) => setConsoleCommand(e.target.value)}
          onKeyDown={handleReplKeyDown}
          placeholder={
            isLivePreviewVisible
              ? 'Evaluate JS inside isolated iframe (Up/Down for history)...'
              : 'Switch to Split or Preview mode to run sandbox JS expressions'
          }
          disabled={!isLivePreviewVisible}
          className="flex-1 bg-transparent text-slate-200 placeholder:text-slate-500 focus:outline-none text-xs font-mono"
        />
        <button
          type="submit"
          disabled={!isLivePreviewVisible || !consoleCommand.trim()}
          className="mercury-press px-2.5 py-0.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Send className="w-3 h-3" />
          <span>Run</span>
        </button>
      </form>
    </div>
  );
};
