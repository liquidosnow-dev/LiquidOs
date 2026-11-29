import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  FileCode2,
  FileJson,
  FileText,
  FlaskConical,
  FolderGit2,
  Layers,
  Play,
  Search,
  ShieldCheck,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import {
  A2A_BOUNDARY_TEST_RESULTS,
  CONSOLIDATED_REPOSITORY_TREE,
} from '../utils/liquidArchitectureEngine';
import type { ConsolidatedRepoNode } from '../types/architecture';
import {
  DomainInvariantAuditReport,
  MASTER_42_SOURCES,
  MasterSourceEntry,
  MasterSourceFormat,
  TECHNICAL_DOMAINS,
  TechnicalDomainId,
  buildMasterDirectoryHtmlReport,
  buildSourcesCatalogJson,
  filterMasterSources,
  runDomainInvariantAudit,
} from '../utils/masterSourcesCatalog';

export interface SourceInventoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyFileToWorkspace?: (file: { path: string; content: string }) => void;
  onPreviewInCanvas?: (html: string, title?: string) => void;
  onSendToConsole?: (prompt: string) => void;
}

type ModalTab = 'directory42' | 'domains8' | 'crossmap' | 'repository' | 'a2a_tests';

export const SourceInventoryModal: React.FC<SourceInventoryModalProps> = ({
  isOpen,
  onClose,
  onApplyFileToWorkspace,
  onPreviewInCanvas,
  onSendToConsole,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('directory42');
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<TechnicalDomainId | 'ALL'>('ALL');
  const [formatFilter, setFormatFilter] = useState<MasterSourceFormat | 'ALL'>('ALL');
  const [selectedSourceId, setSelectedSourceId] = useState<string>('SRC-01');
  const [auditReport, setAuditReport] = useState<DomainInvariantAuditReport | null>(null);
  const [workspaceActionNotice, setWorkspaceActionNotice] = useState<string | null>(null);

  const [selectedDir, setSelectedDir] = useState<ConsolidatedRepoNode>(
    CONSOLIDATED_REPOSITORY_TREE[0]
  );
  const [selectedFileIdx, setSelectedFileIdx] = useState<number>(0);

  const filteredSources = useMemo(
    () =>
      filterMasterSources({
        query: searchQuery,
        domainId: domainFilter,
        format: formatFilter,
      }),
    [searchQuery, domainFilter, formatFilter]
  );

  const selectedSource: MasterSourceEntry = useMemo(
    () =>
      filteredSources.find((s) => s.id === selectedSourceId) ||
      filteredSources[0] ||
      MASTER_42_SOURCES[0],
    [filteredSources, selectedSourceId]
  );

  const catalogJson = useMemo(() => buildSourcesCatalogJson(), []);

  if (!isOpen) return null;

  const selectedFile = selectedDir.files[selectedFileIdx] || selectedDir.files[0];

  const handleRunAudit = () => {
    const report = runDomainInvariantAudit();
    setAuditReport(report);
  };

  const handleDownloadCatalogJson = () => {
    const blob = new Blob([catalogJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sources_catalog.json';
    a.click();
    URL.revokeObjectURL(url);
    setWorkspaceActionNotice('Downloaded sources_catalog.json (42 sources / 8 domains).');
  };

  const handleApplyCatalogToWorkspace = () => {
    if (!onApplyFileToWorkspace) return;
    onApplyFileToWorkspace({
      path: 'sources_catalog.json',
      content: catalogJson,
    });
    setWorkspaceActionNotice('Applied sources_catalog.json into active workspace tree.');
  };

  const handlePreviewInSplitCanvas = () => {
    if (!onPreviewInCanvas) return;
    onPreviewInCanvas(
      buildMasterDirectoryHtmlReport(),
      '42-Source Master Architectural Directory'
    );
    onClose();
  };

  return (
    <div
      data-testid="source-inventory-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md"
    >
      <div className="los-glass-elevated border border-slate-300/20 rounded-2xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-300/15 flex items-start justify-between gap-4 bg-slate-950/55">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-cyan-400/35 bg-cyan-950/40 flex items-center justify-center text-cyan-300 shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <h2 className="text-base sm:text-lg font-semibold text-white tracking-tight">
                  LiquidOS Sovereign Substrate · Master Source Directory
                </h2>
                <span className="text-[11px] font-mono text-cyan-300 tabular-nums">
                  42 Sources · 8 Technical Domains · 24/24 A2A Boundaries
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Equated architecture catalog linking SRC-01 through SRC-42 to live workspace modules, invariant checks, and machine-readable JSON export.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onPreviewInCanvas && (
              <button
                type="button"
                onClick={handlePreviewInSplitCanvas}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-medium text-cyan-100 whitespace-nowrap cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview in Split Canvas</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadCatalogJson}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300/20 bg-slate-900/80 hover:border-cyan-400/40 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-cyan-300" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Source Directory"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800/80 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-300/15 bg-slate-950/35 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-0.5 sm:pb-0">
            <button
              type="button"
              onClick={() => setActiveTab('directory42')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'directory42'
                  ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-100'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span className="tabular-nums">42-Source Directory</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('domains8')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'domains8'
                  ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-100'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="tabular-nums">8-Domain Audit</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('crossmap')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'crossmap'
                  ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-100'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>File Mapping & JSON</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('repository')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'repository'
                  ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-100'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <FolderGit2 className="w-3.5 h-3.5" />
              <span>Repo Tree (10)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('a2a_tests')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'a2a_tests'
                  ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-100'
                  : 'border border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>A2A Suite (24)</span>
            </button>
          </div>

          {activeTab === 'directory42' && (
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                aria-label="Filter source format"
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value as MasterSourceFormat | 'ALL')}
                className="px-2.5 py-1.5 bg-slate-950/90 border border-slate-300/20 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-cyan-400"
              >
                <option value="ALL">All Formats</option>
                <option value="Markdown">Markdown</option>
                <option value="PDF">PDF</option>
                <option value="URL">URL</option>
              </select>

              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search SRC-01..42 or file..."
                  className="w-full pl-8 pr-2.5 py-1.5 bg-slate-950/90 border border-slate-300/20 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {workspaceActionNotice && (
            <div className="mb-4 px-3.5 py-2 rounded-lg border border-emerald-400/35 bg-emerald-950/35 text-xs text-emerald-200 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                {workspaceActionNotice}
              </span>
              <button
                type="button"
                onClick={() => setWorkspaceActionNotice(null)}
                className="text-slate-400 hover:text-white text-[11px] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* TAB 1: 42-Source Directory */}
          {activeTab === 'directory42' && (
            <div className="space-y-4">
              {/* Domain Segmented Filter */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-300/10">
                <button
                  type="button"
                  onClick={() => setDomainFilter('ALL')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono whitespace-nowrap cursor-pointer ${
                    domainFilter === 'ALL'
                      ? 'bg-slate-800 text-cyan-200 border border-cyan-400/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  ALL ({MASTER_42_SOURCES.length})
                </button>
                {TECHNICAL_DOMAINS.map((domain) => (
                  <button
                    key={domain.id}
                    type="button"
                    onClick={() => setDomainFilter(domain.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono whitespace-nowrap cursor-pointer ${
                      domainFilter === domain.id
                        ? 'bg-slate-800 text-cyan-200 border border-cyan-400/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {domain.id} · {domain.shortName} ({domain.sourceIds.length})
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Source List */}
                <div className="lg:col-span-7 border border-slate-300/15 rounded-xl divide-y divide-slate-300/10 bg-slate-950/45 max-h-[540px] overflow-y-auto">
                  {filteredSources.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      No sources matched your current filter.
                    </div>
                  ) : (
                    filteredSources.map((src) => {
                      const active = selectedSource.id === src.id;
                      return (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => setSelectedSourceId(src.id)}
                          className={`w-full text-left px-4 py-3 transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                            active
                              ? 'bg-cyan-500/12 border-l-2 border-l-cyan-400'
                              : 'hover:bg-slate-900/60'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2 text-[11px] font-mono">
                              <span className="text-cyan-300 font-semibold tabular-nums">
                                {src.id}
                              </span>
                              <span className="text-slate-500">·</span>
                              <span className="text-slate-300">{src.format}</span>
                              <span className="text-slate-500">·</span>
                              <span className="text-slate-400">
                                {src.domainId} / {src.domainLabel}
                              </span>
                            </div>
                            <div className="text-sm font-medium text-white mt-0.5 truncate">
                              {src.title}
                            </div>
                            <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                              {src.architecturalContribution}
                            </p>
                          </div>
                          <span className="text-[11px] font-mono text-emerald-300/90 shrink-0 tabular-nums">
                            {src.mappedRepoFiles.length} files
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Selected Source Detail Pane */}
                <div className="lg:col-span-5 border border-slate-300/15 rounded-xl bg-slate-950/60 p-4 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div className="pb-3 border-b border-slate-300/15">
                      <div className="text-[11px] font-mono text-cyan-300 tabular-nums">
                        {selectedSource.id} · {selectedSource.format} · {selectedSource.domainId} (
                        {selectedSource.domainLabel})
                      </div>
                      <h3 className="text-base font-semibold text-white mt-1">
                        {selectedSource.title}
                      </h3>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                        {selectedSource.architecturalContribution}
                      </p>
                    </div>

                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                        Implementing Workspace Modules
                      </div>
                      <ul className="space-y-1">
                        {selectedSource.mappedRepoFiles.map((filePath) => (
                          <li
                            key={filePath}
                            className="text-xs font-mono text-emerald-300 flex items-center gap-2"
                          >
                            <FileCode2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="truncate">{filePath}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                        Verification Test Suites
                      </div>
                      <ul className="space-y-1">
                        {selectedSource.relatedTestFiles.map((testPath) => (
                          <li
                            key={testPath}
                            className="text-xs font-mono text-cyan-200 flex items-center gap-2"
                          >
                            <FlaskConical className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                            <span className="truncate">{testPath}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                        Enforced Architectural Invariants
                      </div>
                      <ul className="space-y-1.5">
                        {selectedSource.enforcedInvariants.map((inv) => (
                          <li
                            key={inv}
                            className="text-xs text-slate-200 flex items-start gap-2"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                            <span>{inv}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {onSendToConsole && (
                    <div className="pt-3 border-t border-slate-300/15 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          onSendToConsole(
                            `Audit ${selectedSource.id} (${selectedSource.title}) across ${selectedSource.mappedRepoFiles.join(', ')} and summarize its architectural invariants.`
                          );
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-medium text-cyan-100 whitespace-nowrap cursor-pointer"
                      >
                        <Terminal className="w-3.5 h-3.5" />
                        <span>Audit {selectedSource.id} in Console</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 8-Domain Technical Equivalence & Live Invariant Audit */}
          {activeTab === 'domains8' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-300/15 bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    8-Domain Technical Equivalence &amp; Live Substrate Invariant Audit
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Executes deterministic local checks against Play Store Audit, Ingress Shield, Rule S4 AST Guard, MCP 22-Tool Dispatch, RFC 8785 JCS, and Hash-Chained Ledgers.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="run-domain-audit-btn"
                  onClick={handleRunAudit}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-xs font-semibold text-cyan-100 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{auditReport ? 'Re-Run Invariant Audit' : 'Run Invariant Audit'}</span>
                </button>
              </div>

              {auditReport && (
                <div
                  data-testid="domain-audit-results"
                  className="rounded-xl border border-emerald-400/30 bg-emerald-950/20 divide-y divide-slate-300/10"
                >
                  <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-emerald-200 tabular-nums">
                      Audit Passed: {auditReport.passedChecks} / {auditReport.totalChecks} Domains Verified
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {auditReport.totalSourcesMapped} Sources · {auditReport.auditedAt}
                    </span>
                  </div>
                  {auditReport.checks.map((chk) => (
                    <div
                      key={chk.domainId}
                      className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {chk.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="text-white font-medium">
                            <span className="font-mono text-cyan-300 mr-2">{chk.domainId}</span>
                            {chk.checkTitle}
                          </div>
                          <div className="text-slate-400 text-[11px] mt-0.5">{chk.detail}</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                        <div>{chk.verifiedBy}</div>
                        <div className="text-emerald-300">{chk.durationMs} ms</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {TECHNICAL_DOMAINS.map((domain) => (
                  <div
                    key={domain.id}
                    className="p-4 rounded-xl border border-slate-300/15 bg-slate-950/50 space-y-2.5"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[11px] font-mono text-cyan-300">
                        {domain.code} · {domain.sourceIds.join(', ')}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                        {domain.sourceIds.length} sources
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-white">{domain.name}</h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {domain.equivalenceSummary}
                    </p>
                    <div className="pt-2 border-t border-slate-300/10 space-y-1">
                      {domain.keyInvariants.map((inv) => (
                        <div key={inv} className="text-[11px] text-slate-400 flex items-start gap-1.5">
                          <span className="text-cyan-400 font-mono">-</span>
                          <span>{inv}</span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-1 text-[11px] font-mono text-emerald-300/90 truncate">
                      Impl: {domain.primaryRepoFiles.join(' · ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: Cross-Domain File Mapping Table & Machine-Readable sources_catalog.json */}
          {activeTab === 'crossmap' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-300/15 bg-slate-950/60 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Cross-Domain File Mapping &amp; Machine-Readable sources_catalog.json
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Every source mapped directly to repository implementation files and Vitest specs.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onApplyFileToWorkspace && (
                    <button
                      type="button"
                      data-testid="apply-catalog-json-btn"
                      onClick={handleApplyCatalogToWorkspace}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-xs font-medium text-emerald-100 whitespace-nowrap cursor-pointer"
                    >
                      <FileJson className="w-3.5 h-3.5" />
                      <span>Apply sources_catalog.json</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadCatalogJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-300/20 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Download JSON</span>
                  </button>
                </div>
              </div>

              <div className="border border-slate-300/15 rounded-xl overflow-hidden bg-slate-950/50">
                <div className="overflow-x-auto max-h-[420px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-950/90 text-[11px] font-mono uppercase text-slate-400 sticky top-0">
                      <tr className="border-b border-slate-300/15">
                        <th className="px-3 py-2.5">Source</th>
                        <th className="px-3 py-2.5">Title</th>
                        <th className="px-3 py-2.5">Format</th>
                        <th className="px-3 py-2.5">Domain</th>
                        <th className="px-3 py-2.5">Workspace Files</th>
                        <th className="px-3 py-2.5">Test Suites</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300/10">
                      {MASTER_42_SOURCES.map((src) => (
                        <tr key={src.id} className="hover:bg-slate-900/50">
                          <td className="px-3 py-2 font-mono text-cyan-300 whitespace-nowrap tabular-nums">
                            {src.id}
                          </td>
                          <td className="px-3 py-2 text-white font-medium">{src.title}</td>
                          <td className="px-3 py-2 font-mono text-slate-300 whitespace-nowrap">
                            {src.format}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-400 whitespace-nowrap">
                            {src.domainId} · {src.domainLabel}
                          </td>
                          <td className="px-3 py-2 font-mono text-emerald-300 text-[11px]">
                            {src.mappedRepoFiles.join(', ')}
                          </td>
                          <td className="px-3 py-2 font-mono text-cyan-200/80 text-[11px]">
                            {src.relatedTestFiles.join(', ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Legacy 10-Module Consolidated Repository Tree */}
          {activeTab === 'repository' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4 space-y-2 overflow-y-auto max-h-[540px] pr-1">
                <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-1">
                  Consolidated Modules ({CONSOLIDATED_REPOSITORY_TREE.length})
                </div>
                {CONSOLIDATED_REPOSITORY_TREE.map((dir) => (
                  <button
                    key={dir.directory}
                    type="button"
                    onClick={() => {
                      setSelectedDir(dir);
                      setSelectedFileIdx(0);
                    }}
                    className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      selectedDir.directory === dir.directory
                        ? 'bg-cyan-500/12 border-cyan-400/50'
                        : 'bg-slate-950/50 border-slate-300/15 hover:bg-slate-900/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-white truncate">
                        {dir.directory}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                        {dir.files.length} files
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                      {dir.description}
                    </p>
                    <span className="text-[10px] text-cyan-300/85 font-mono mt-1 block">
                      {dir.citation}
                    </span>
                  </button>
                ))}
              </div>

              <div className="lg:col-span-8 flex flex-col rounded-xl bg-slate-950/75 border border-slate-300/15 overflow-hidden">
                <div className="p-2.5 border-b border-slate-300/15 bg-slate-950/60 flex items-center gap-1.5 overflow-x-auto">
                  {selectedDir.files.map((file, idx) => (
                    <button
                      key={file.name}
                      type="button"
                      onClick={() => setSelectedFileIdx(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-mono whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                        selectedFileIdx === idx
                          ? 'bg-cyan-500/20 border border-cyan-400/45 text-cyan-100'
                          : 'text-slate-400 hover:text-white border border-transparent'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {file.name}
                    </button>
                  ))}
                </div>

                {selectedFile && (
                  <div className="p-4 space-y-3 flex-1 overflow-y-auto">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <h4 className="font-mono text-sm font-semibold text-white">
                            {selectedFile.path}
                          </h4>
                          <span className="text-[11px] font-mono text-cyan-300 uppercase">
                            · {selectedFile.language}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1">{selectedFile.purpose}</p>
                      </div>
                      <div className="text-right shrink-0 font-mono text-[11px]">
                        <div className="text-cyan-300 tabular-nums">{selectedFile.size}</div>
                        <div className="text-slate-500">{selectedFile.citation}</div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-900/80 border border-slate-300/15 p-3.5 font-mono text-xs text-slate-200">
                      <pre className="overflow-x-auto text-cyan-200 leading-relaxed">
                        {selectedFile.previewSnippet}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: A2A 24-Test Suite */}
          {activeTab === 'a2a_tests' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-950/25 border border-emerald-400/30 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-emerald-200 text-sm font-mono">
                    tests/unit/pipeline/test_a2a_engine.py
                  </h3>
                  <p className="text-xs text-emerald-300/80 mt-0.5">
                    Co-validates all 8 operational boundaries of the a2a_transfer_engine.py pipeline.
                  </p>
                </div>
                <span className="text-xs font-mono text-emerald-300 flex items-center gap-1.5 tabular-nums">
                  <CheckCircle2 className="w-4 h-4" />
                  24 / 24 Boundary Specs
                </span>
              </div>

              <div className="space-y-3">
                {A2A_BOUNDARY_TEST_RESULTS.map((boundary) => (
                  <div
                    key={boundary.boundaryId}
                    className="p-4 rounded-xl bg-slate-950/60 border border-slate-300/15 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                          B{boundary.boundaryId}
                        </span>
                        <h4 className="font-semibold text-white text-sm">
                          {boundary.boundaryName}
                        </h4>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
                        <span className="text-slate-400">{boundary.executionTimeMs} ms</span>
                        <span className="text-emerald-300">{boundary.testCount} tests ok</span>
                        <span className="text-slate-500">{boundary.sourceCitation}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {boundary.testNames.map((testName) => (
                        <div
                          key={testName}
                          className="px-3 py-1.5 rounded-lg bg-slate-900/70 border border-slate-300/10 text-[11px] font-mono text-slate-300 flex items-center gap-2"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="truncate">{testName}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-300/15 bg-slate-950/55 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
            <span>LiquidOs Sovereign Substrate</span>
            <span>·</span>
            <span className="text-cyan-300">42 Sources Cataloged</span>
            <span>·</span>
            <span>8 Domains Mapped</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-300/20 text-white rounded-lg font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
