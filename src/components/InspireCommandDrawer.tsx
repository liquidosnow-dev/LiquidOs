import React, { useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  RotateCcw,
  ExternalLink,
  GitBranch,
  X,
  Check,
  Search,
  Play,
  Download,
  Upload,
  Brain,
} from 'lucide-react';
import {
  DEFAULT_QUICK_COMMANDS,
  INSPIRE_LIBRARY_LINKS,
  TRI_BRAIN_BRANCHES,
  exportCommandPackJson,
  importCommandPackJson,
  resolveSemanticKeywordRouting,
  type QuickCommandItem,
  type InspireLibraryLink,
} from '../utils/inspireSearchRouter';

export interface InspireCommandDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentPrompt: string;
  activePersonaName: string;
  filePaths: string[];
  commands: QuickCommandItem[];
  onSaveCommands: (nextCommands: QuickCommandItem[]) => void;
  onInsertPrompt: (text: string, mode?: 'append' | 'replace') => void;
  onSelectPersona?: (personaName: string) => void;
  onRunChainedSequence?: (steps: QuickCommandItem[], suggestedPersonaName?: string) => Promise<void>;
  isExecuting?: boolean;
}

export const InspireCommandDrawer: React.FC<InspireCommandDrawerProps> = ({
  isOpen,
  onClose,
  currentPrompt,
  activePersonaName,
  filePaths,
  commands,
  onSaveCommands,
  onInsertPrompt,
  onSelectPersona,
  onRunChainedSequence,
  isExecuting = false,
}) => {
  const [activeTab, setActiveTab] = useState<'inspire' | 'customize'>('inspire');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChainId, setSelectedChainId] = useState<string | undefined>(undefined);
  const [packStatus, setPackStatus] = useState<string | null>(null);

  // New custom quick command form state
  const [newLabel, setNewLabel] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newKeywords, setNewKeywords] = useState('');
  const [newChainedId, setNewChainedId] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const combinedContext = useMemo(() => {
    const sampleFiles = filePaths.slice(0, 12).join(' ');
    return [currentPrompt, activePersonaName, searchQuery, sampleFiles].filter(Boolean).join(' ');
  }, [currentPrompt, activePersonaName, searchQuery, filePaths]);

  const routing = useMemo(
    () =>
      resolveSemanticKeywordRouting({
        contextText: combinedContext,
        commands,
        libraries: INSPIRE_LIBRARY_LINKS,
        seedCommandId: selectedChainId,
      }),
    [combinedContext, commands, selectedChainId]
  );

  if (!isOpen) return null;

  const handleCreateCustomCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = newLabel.trim();
    const cleanPrompt = newPrompt.trim();
    if (!cleanLabel || !cleanPrompt) return;

    const parsedKeywords = newKeywords
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);

    const created: QuickCommandItem = {
      id: `custom-${Date.now()}`,
      label: cleanLabel.startsWith('+') ? cleanLabel : `+ ${cleanLabel}`,
      category: 'Custom',
      prompt: cleanPrompt,
      keywords: parsedKeywords.length > 0 ? parsedKeywords : cleanLabel.toLowerCase().split(/\s+/),
      chainedRouteIds: newChainedId ? [newChainedId] : [],
      isCustom: true,
    };

    onSaveCommands([created, ...commands]);
    setNewLabel('');
    setNewPrompt('');
    setNewKeywords('');
    setNewChainedId('');
    setSelectedChainId(created.id);
    setPackStatus(`Saved "${created.label}" to Quick Command Library.`);
    setActiveTab('inspire');
  };

  const handleDeleteCommand = (id: string) => {
    onSaveCommands(commands.filter((c) => c.id !== id));
    if (selectedChainId === id) setSelectedChainId(undefined);
  };

  const handleResetDefaults = () => {
    onSaveCommands(DEFAULT_QUICK_COMMANDS);
    setSelectedChainId(undefined);
    setPackStatus('Reset Quick Commands to LiquidOS ONE defaults.');
  };

  const handleExportPackJson = () => {
    const json = exportCommandPackJson(commands);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'liquidos-quick-commands-pack.json';
    anchor.click();
    URL.revokeObjectURL(url);
    setPackStatus(`Exported ${commands.length} commands as JSON pack.`);
  };

  const handleImportPackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = importCommandPackJson(text, commands);
      if (!result.ok) {
        setPackStatus(`Import failed: ${result.error}`);
      } else {
        onSaveCommands(result.commands);
        setPackStatus(`Imported pack (${result.addedCount} new commands merged).`);
      }
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyLibraryInspiration = (lib: InspireLibraryLink) => {
    if (lib.targetPersonaName && onSelectPersona) {
      onSelectPersona(lib.targetPersonaName);
    }
    onInsertPrompt(`${lib.chainedPrompt} (Reference: ${lib.title})`, 'append');
    onClose();
  };

  const handleApplyChainedRoute = () => {
    if (!routing.composedChainPrompt) return;
    if (routing.suggestedPersonaName && onSelectPersona) {
      onSelectPersona(routing.suggestedPersonaName);
    }
    onInsertPrompt(routing.composedChainPrompt, 'replace');
    onClose();
  };

  const handleRunChainedSequence = async () => {
    if (!onRunChainedSequence || routing.chainedCommands.length === 0 || isExecuting) return;
    onClose();
    await onRunChainedSequence(routing.chainedCommands, routing.suggestedPersonaName);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Inspire AI Search and Quick Command Library"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-5"
    >
      <div className="mercury-crest-panel w-full max-w-3xl glass-surface-2 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-white/[0.03]">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
            <h3 className="text-sm font-semibold tracking-tight text-white truncate">
              Inspire AI Search &amp; Quick Command Library
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inspire AI Search modal"
            className="mercury-press p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pop-up Tabs */}
        <div className="flex items-center gap-2 px-4 pt-3 border-b border-white/10 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('inspire')}
            className={`px-3 py-1.5 rounded-t-xl text-xs font-medium border-b-2 transition whitespace-nowrap cursor-pointer ${
              activeTab === 'inspire'
                ? 'border-cyan-400 text-cyan-200 bg-cyan-500/10'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Inspire AI Search (Semantic Chain)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('customize')}
            className={`px-3 py-1.5 rounded-t-xl text-xs font-medium border-b-2 transition whitespace-nowrap cursor-pointer ${
              activeTab === 'customize'
                ? 'border-cyan-400 text-cyan-200 bg-cyan-500/10'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Customize Quick Commands ({commands.length})
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto overscroll-contain space-y-4 flex-1">
          {packStatus && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-cyan-400/30 bg-cyan-950/30 px-3 py-1.5 text-xs text-cyan-100">
              <span>{packStatus}</span>
              <button
                type="button"
                onClick={() => setPackStatus(null)}
                className="text-[11px] font-mono underline hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'inspire' ? (
            <>
              {/* Semantic Keyword Filter */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by semantic keywords (e.g. hono, d1, speech, recursion, sql, vitest, jcs)..."
                  className="w-full rounded-xl border border-white/15 bg-white/5 pl-8 pr-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-cyan-400/60"
                />
              </div>

              {/* Matched Keywords & Context Signal */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-400 font-mono">Context keywords:</span>
                {routing.matchedKeywords.length > 0 ? (
                  routing.matchedKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 font-mono"
                    >
                      {kw}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-400 italic">
                    Default chain active (type in composer or filter above to shift semantic matches)
                  </span>
                )}
              </div>

              {/* Context-Driven Chained Routing Sequence */}
              <div className="rounded-xl border border-cyan-400/25 bg-cyan-950/20 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
                    <GitBranch className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Context-Driven Semantic Chained Routing</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleApplyChainedRoute}
                      className="mercury-press inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/85 hover:bg-cyan-400 text-slate-950 font-semibold text-xs cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Use Chained Prompt</span>
                    </button>
                    {onRunChainedSequence && (
                      <button
                        type="button"
                        disabled={isExecuting || routing.chainedCommands.length === 0}
                        onClick={handleRunChainedSequence}
                        className="mercury-press inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/85 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold text-xs cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Run Chained Sequence</span>
                      </button>
                    )}
                  </div>
                </div>

                <ol className="space-y-1.5 text-xs text-slate-200 list-decimal list-inside">
                  {routing.chainedCommands.map((step) => (
                    <li key={step.id} className="leading-relaxed">
                      <span className="font-mono text-cyan-300 font-medium">{step.label}:</span>{' '}
                      <span>{step.prompt}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* User's Brain Tri-Branch 5x Recursion Map */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Brain className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Tri-Branch Brainstorm · 5x Recursion · Test &amp; Audit Deep Dive</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {TRI_BRAIN_BRANCHES.map((branch) => {
                    const isSelected = selectedChainId === branch.commandId;
                    return (
                      <button
                        key={branch.id}
                        type="button"
                        onClick={() => setSelectedChainId(branch.commandId)}
                        className={`mercury-press text-left rounded-xl border p-2.5 space-y-1.5 cursor-pointer ${
                          isSelected
                            ? 'border-cyan-400/60 bg-cyan-950/35'
                            : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-semibold text-white">{branch.title}</div>
                        <div className="text-[11px] text-slate-400 leading-snug">
                          {branch.subtitle}
                        </div>
                        <div className="text-[10px] font-mono text-cyan-300/90 leading-relaxed pt-1 border-t border-white/10">
                          {branch.stages.join(' → ')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Curated Reference Libraries */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Inspire AI Search — Linked Documentation &amp; Libraries
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {routing.recommendedLibraries.map((lib) => (
                    <div
                      key={lib.id}
                      className="rounded-xl border border-white/10 bg-white/[0.03] p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase text-cyan-300">
                            {lib.domainTag}
                          </span>
                          <a
                            href={lib.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-200"
                          >
                            <span>Docs</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <div className="text-xs font-semibold text-white">{lib.title}</div>
                        <p className="text-[11px] text-slate-300/90 leading-relaxed">
                          {lib.summary}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleApplyLibraryInspiration(lib)}
                        className="mercury-press w-full py-1.5 px-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-cyan-200 text-center cursor-pointer"
                      >
                        + Route Library Prompt
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Add Custom Quick Command */}
              <form
                onSubmit={handleCreateCustomCommand}
                className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2.5"
              >
                <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Add Custom Quick Command &amp; Semantic Chain</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="Button label (e.g. + Auth Guard)"
                    className="rounded-lg border border-white/15 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500"
                  />
                  <input
                    type="text"
                    value={newKeywords}
                    onChange={(e) => setNewKeywords(e.target.value)}
                    placeholder="Semantic keywords (comma-separated)"
                    className="rounded-lg border border-white/15 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500"
                  />
                </div>

                <textarea
                  rows={2}
                  value={newPrompt}
                  onChange={(e) => setNewPrompt(e.target.value)}
                  placeholder="Prompt to insert into ChatStream..."
                  className="w-full rounded-lg border border-white/15 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <span>Chain next step:</span>
                    <select
                      value={newChainedId}
                      onChange={(e) => setNewChainedId(e.target.value)}
                      className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 text-xs text-slate-100"
                    >
                      <option value="">None</option>
                      {commands.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="submit"
                    disabled={!newLabel.trim() || !newPrompt.trim()}
                    className="mercury-press px-3 py-1.5 rounded-lg bg-cyan-500/85 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    Save Command
                  </button>
                </div>
              </form>

              {/* JSON Pack Export / Import & Existing Commands List */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Configured Quick Commands
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportPackFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-100 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Import JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportPackJson}
                      className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-100 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>Export JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetDefaults}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Defaults</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {commands.map((cmd) => (
                    <div
                      key={cmd.id}
                      className="rounded-xl border border-white/10 bg-white/[0.02] p-2.5 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-cyan-200">{cmd.label}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                            {cmd.category}
                          </span>
                          {cmd.chainedRouteIds.length > 0 && (
                            <span className="text-[10px] font-mono text-emerald-300">
                              → chains {cmd.chainedRouteIds.length}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-300 line-clamp-2">{cmd.prompt}</p>
                        <div className="text-[10px] font-mono text-slate-400">
                          keywords: {cmd.keywords.join(', ')}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedChainId(cmd.id);
                            setActiveTab('inspire');
                          }}
                          className="px-2 py-1 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] text-cyan-200 cursor-pointer"
                        >
                          Chain
                        </button>
                        {cmd.isCustom && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCommand(cmd.id)}
                            aria-label={`Delete ${cmd.label}`}
                            className="p-1 rounded-lg text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
