import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Check,
  ExternalLink,
  GitBranch,
  Layers,
  Lock,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Workflow,
  XCircle,
} from 'lucide-react';
import {
  AcceptanceCriterionStatus,
  CapabilityRouteEntry,
  EvidenceState,
  INITIAL_ONX_WORK_ITEMS,
  JiraReadbackSnapshot,
  KanbanColumnId,
  LeadershipStageRecord,
  ONX_AUDIT_DOCUMENT_ID,
  ONX_AUDIT_FINDINGS,
  ONX_KANBAN_COLUMNS,
  ONX_PRIORITIZATION_RULES,
  ONX_PROJECT_SPEC,
  ONX_WORKSTREAMS,
  OnxWorkItem,
  WorkItemPriority,
  WorkItemType,
  WorkstreamId,
  buildCapabilityDiscoveryMatrix,
  buildOriginNexusSpecMarkdown,
  evaluateLeadershipStages,
  evaluateOnxAcceptanceCriteria,
  validateNewWorkItemInput,
} from '../utils/originNexusGovernance';

interface OriginNexusTabProps {
  onRunInCanvas?: (code: string, language?: string, filepath?: string) => void;
  onSendToChat?: (prompt: string) => void;
}

type NexusSubView = 'audit' | 'kanban' | 'operating_standard' | 'traceability';

const EVIDENCE_TEXT_COLOR: Record<EvidenceState, string> = {
  DECLARED: 'text-slate-400',
  PROPOSED: 'text-amber-300',
  IMPLEMENTED: 'text-cyan-300',
  EXECUTED: 'text-sky-300',
  VERIFIED: 'text-emerald-300',
  CERTIFIED: 'text-emerald-200',
  PRODUCTION: 'text-white',
};

const PRIORITY_TEXT_COLOR: Record<WorkItemPriority, string> = {
  P0: 'text-rose-300',
  P1: 'text-amber-300',
  P2: 'text-cyan-300',
  P3: 'text-slate-400',
};

export const OriginNexusTab: React.FC<OriginNexusTabProps> = ({
  onRunInCanvas,
  onSendToChat,
}) => {
  const [subView, setSubView] = useState<NexusSubView>('audit');
  const [readback, setReadback] = useState<JiraReadbackSnapshot>(() => ({
    checkedAt: Date.now(),
    configured: false,
    onxExists: false,
    kanIntact: true,
    error: 'Checking server Jira Cloud connection status...',
  }));
  const [capabilities, setCapabilities] = useState<CapabilityRouteEntry[]>(() =>
    buildCapabilityDiscoveryMatrix(false)
  );
  const [workItems, setWorkItems] = useState<OnxWorkItem[]>(INITIAL_ONX_WORK_ITEMS);
  const [founderAuthorized, setFounderAuthorized] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [actionBanner, setActionBanner] = useState<{
    kind: 'info' | 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  // Kanban filters & creation form
  const [workstreamFilter, setWorkstreamFilter] = useState<'all' | WorkstreamId>('all');
  const [showNewItemForm, setShowNewItemForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newWorkstream, setNewWorkstream] = useState<WorkstreamId>('liquid_os');
  const [newType, setNewType] = useState<WorkItemType>('Task');
  const [newPriority, setNewPriority] = useState<WorkItemPriority>('P1');
  const [newCommitRef, setNewCommitRef] = useState('');
  const [newSecurityGate, setNewSecurityGate] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedSpec, setCopiedSpec] = useState(false);

  const loadState = useCallback(async () => {
    try {
      const res = await fetch('/api/origin-nexus/state');
      if (!res.ok) return;
      const data = await res.json();
      if (data.readback) setReadback(data.readback);
      if (Array.isArray(data.capabilities)) setCapabilities(data.capabilities);
      if (Array.isArray(data.workItems)) setWorkItems(data.workItems);
    } catch {
      // Retain local governance state when backend is unreachable
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const acceptance = useMemo(
    () => evaluateOnxAcceptanceCriteria(readback, workItems),
    [readback, workItems]
  );
  const stages: LeadershipStageRecord[] = useMemo(
    () => evaluateLeadershipStages(readback),
    [readback]
  );

  const filteredWorkItems = useMemo(
    () =>
      workstreamFilter === 'all'
        ? workItems
        : workItems.filter((item) => item.workstream === workstreamFilter),
    [workItems, workstreamFilter]
  );

  const handleRunDiscovery = async () => {
    setIsBusy(true);
    setActionBanner(null);
    try {
      const res = await fetch('/api/origin-nexus/discover', { method: 'POST' });
      const data = await res.json();
      if (data.readback) setReadback(data.readback);
      if (Array.isArray(data.capabilities)) setCapabilities(data.capabilities);
      if (data.configured) {
        setActionBanner({
          kind: data.myselfCheck?.ok ? 'success' : 'warning',
          message: data.myselfCheck?.ok
            ? `Jira Cloud authenticated as ${data.myselfCheck.displayName || 'service account'} on ${data.maskedHost}.`
            : `Jira credentials detected (${data.maskedHost}), but /rest/api/3/myself check failed.`,
        });
      } else {
        setActionBanner({
          kind: 'warning',
          message:
            'Capability discovery verified: Jira REST v3 route requires JIRA_BASE_URL, JIRA_USER_EMAIL, and JIRA_API_TOKEN in server Secrets.',
        });
      }
    } catch {
      setActionBanner({
        kind: 'error',
        message: 'Failed to reach /api/origin-nexus/discover.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleEstablishOnxProject = async () => {
    setIsBusy(true);
    setActionBanner(null);
    try {
      const res = await fetch('/api/origin-nexus/jira/establish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ founderAuthorized }),
      });
      const data = await res.json();
      if (data.readback) setReadback(data.readback);
      if (Array.isArray(data.capabilities)) setCapabilities(data.capabilities);
      if (res.ok && data.success) {
        setActionBanner({
          kind: 'success',
          message: data.alreadyExisted
            ? 'Read-back verified: ORIGIN NEXUS (ONX) already exists and KAN — Liquids is intact.'
            : 'Created ORIGIN NEXUS (ONX) in Jira Cloud and verified configuration via read-back audit.',
        });
      } else {
        setActionBanner({
          kind: 'warning',
          message: data.error || 'Jira project creation halted before external write.',
        });
      }
    } catch {
      setActionBanner({
        kind: 'error',
        message: 'Network error calling /api/origin-nexus/jira/establish.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleReadbackAudit = async () => {
    setIsBusy(true);
    setActionBanner(null);
    try {
      const res = await fetch('/api/origin-nexus/jira/readback');
      const data = await res.json();
      if (data.readback) setReadback(data.readback);
      if (res.ok && data.success) {
        setActionBanner({
          kind: 'success',
          message: 'Independent Jira read-back audit confirmed ONX exists and KAN — Liquids is intact.',
        });
      } else {
        setActionBanner({
          kind: 'warning',
          message:
            data.readback?.error ||
            'Live Jira read-back did not verify ONX. Criteria #1 and #10 remain unpromoted.',
        });
      }
    } catch {
      setActionBanner({
        kind: 'error',
        message: 'Failed to execute live Jira read-back audit.',
      });
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateWorkItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateNewWorkItemInput({
      title: newTitle,
      workstream: newWorkstream,
      type: newType,
      priority: newPriority,
      commitOrPrRef: newCommitRef,
    });
    if (!validation.ok) {
      setFormError(validation.error || 'Invalid work item details.');
      return;
    }
    setFormError(null);
    setIsBusy(true);
    try {
      const res = await fetch('/api/origin-nexus/work-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          workstream: newWorkstream,
          type: newType,
          priority: newPriority,
          commitOrPrRef: newCommitRef.trim() || undefined,
          securityGateRequired: newSecurityGate,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.workItems)) {
        setWorkItems(data.workItems);
        setNewTitle('');
        setNewCommitRef('');
        setShowNewItemForm(false);
        setActionBanner({
          kind: 'success',
          message: `Logged traced work item ${data.workItem?.key || ''} in ORIGIN NEXUS board.`,
        });
      } else {
        setFormError(data.error || 'Failed to add work item.');
      }
    } catch {
      setFormError('Could not connect to server work-item endpoint.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleMoveWorkItem = async (id: string, column: KanbanColumnId) => {
    try {
      const res = await fetch(`/api/origin-nexus/work-items/${encodeURIComponent(id)}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ column }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.workItems)) {
        setWorkItems(data.workItems);
      }
    } catch {
      // Ignore transient network errors
    }
  };

  const handleCopySpec = async () => {
    const md = buildOriginNexusSpecMarkdown(readback, workItems);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedSpec(true);
      window.setTimeout(() => setCopiedSpec(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handlePreviewSpecInCanvas = () => {
    if (!onRunInCanvas) return;
    const md = buildOriginNexusSpecMarkdown(readback, workItems);
    onRunInCanvas(md, 'markdown', 'origin-nexus-audit.md');
  };

  return (
    <div className="flex-1 h-full w-full overflow-y-auto bg-slate-950/75 text-slate-200 p-4 sm:p-6 space-y-5 font-sans">
      {/* Top Program Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono">
            <span>{ONX_AUDIT_DOCUMENT_ID}</span>
            <span aria-hidden="true">·</span>
            <span>{ONX_PROJECT_SPEC.projectKey} Program Governance</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-300">KAN — Liquids Isolated</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
            ORIGIN NEXUS Leadership & Remediation Console
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Coordinates Liquid OS, BadGirls, and Flowstate under strict evidence-state governance without modifying KAN.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRunDiscovery}
            disabled={isBusy}
            className="mercury-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
            <span>Discover Jira Routes</span>
          </button>

          <button
            type="button"
            onClick={handleReadbackAudit}
            disabled={isBusy}
            className="mercury-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/15 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ClipboardCheck className="w-3.5 h-3.5 text-cyan-400" />
            <span>Run Read-Back Audit</span>
          </button>

          <button
            type="button"
            onClick={handleEstablishOnxProject}
            disabled={isBusy || !founderAuthorized}
            className="mercury-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-45 text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Establish ONX in Jira</span>
          </button>
        </div>
      </div>

      {/* Action Status Feedback */}
      {actionBanner && (
        <div
          role="status"
          className={`flex items-start gap-2.5 p-3 rounded-lg border text-xs ${
            actionBanner.kind === 'success'
              ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
              : actionBanner.kind === 'warning'
              ? 'bg-amber-950/50 border-amber-500/35 text-amber-200'
              : actionBanner.kind === 'error'
              ? 'bg-rose-950/50 border-rose-500/35 text-rose-200'
              : 'bg-slate-900 border-white/15 text-slate-200'
          }`}
        >
          {actionBanner.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{actionBanner.message}</span>
        </div>
      )}

      {/* Key Metrics Strip (Single-Elevation Hairline Grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-lg bg-slate-900/70 border border-white/10 space-y-1">
          <div className="text-xs text-slate-400">Audit Disposition</div>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
            {acceptance.projectEstablished ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span className="truncate">
              {acceptance.projectEstablished ? 'Established & Verified' : 'External Jira Open'}
            </span>
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            {acceptance.passedCount}/{acceptance.totalCount} criteria satisfied
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-900/70 border border-white/10 space-y-1">
          <div className="text-xs text-slate-400">Jira Cloud Tenant (ONX)</div>
          <div className="text-sm font-semibold text-white">
            {readback.onxExists
              ? `Live (${readback.onxProjectType || 'software'})`
              : readback.configured
              ? 'Configured · Not Created'
              : 'Credentials Required'}
          </div>
          <div className="text-xs text-slate-400 font-mono truncate">
            {readback.jiraBaseUrlMasked || 'JIRA_BASE_URL unset on server'}
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-900/70 border border-white/10 space-y-1">
          <div className="text-xs text-slate-400">KAN — Liquids Guard</div>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-300">
            <Lock className="w-4 h-4 shrink-0" />
            <span>{readback.kanIntact ? 'Intact · Zero Writes' : 'Verification Pending'}</span>
          </div>
          <div className="text-xs text-slate-400">Strict cross-project write lock active</div>
        </div>

        <div className="p-3.5 rounded-lg bg-slate-900/70 border border-white/10 space-y-1">
          <div className="text-xs text-slate-400">Traced Workstreams & Security</div>
          <div className="text-sm font-semibold text-white tabular-nums">
            3 Repos · {workItems.length} ONX Items
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            {workItems.filter((w) => w.column === 'security_verification').length} in Security & Verification
          </div>
        </div>
      </div>

      {/* Sub-view Navigation Tabs */}
      <div
        role="tablist"
        aria-label="ORIGIN NEXUS governance sections"
        className="flex items-center gap-1 p-1 bg-slate-900/80 border border-white/10 rounded-lg overflow-x-auto scrollbar-none"
      >
        {(
          [
            { id: 'audit', label: 'Acceptance Criteria (10)', icon: ShieldCheck },
            { id: 'kanban', label: 'Workstreams & Kanban', icon: Workflow },
            { id: 'operating_standard', label: '8-Stage & Capability', icon: Layers },
            { id: 'traceability', label: 'Traceability & Rules', icon: GitBranch },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubView(tab.id)}
              className={`mercury-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-400/40'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. Acceptance Criteria & Read-Back Audit */}
      {subView === 'audit' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-slate-900/60 border border-white/10 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200">
              <input
                type="checkbox"
                checked={founderAuthorized}
                onChange={(e) => setFounderAuthorized(e.target.checked)}
                className="rounded border-white/25 bg-slate-950 text-cyan-500"
              />
              <span>Founder authorization confirmed for ONX creation (KAN untouched)</span>
            </label>
            <div className="text-slate-400 font-mono tabular-nums">
              Last read-back: {new Date(readback.checkedAt).toLocaleTimeString()}
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-white/10 bg-slate-900/50">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400 bg-black/30">
                  <th className="py-2.5 px-3 font-medium w-10">#</th>
                  <th className="py-2.5 px-3 font-medium">Acceptance Condition</th>
                  <th className="py-2.5 px-3 font-medium">Owner</th>
                  <th className="py-2.5 px-3 font-medium">Verification Source</th>
                  <th className="py-2.5 px-3 font-medium">Evidence State</th>
                  <th className="py-2.5 px-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {acceptance.criteria.map((item: AcceptanceCriterionStatus) => (
                  <tr key={item.number} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 font-mono text-slate-400 tabular-nums">
                      {item.number}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-white">{item.title}</div>
                      <div className="text-slate-400 mt-0.5">{item.description}</div>
                      {item.blocker && (
                        <div className="text-amber-300 mt-1 font-mono text-[11px]">
                          Blocker: {item.blocker}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">{item.owner}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-400 text-[11px]">
                      {item.verificationSource}
                    </td>
                    <td
                      className={`py-2.5 px-3 font-mono font-semibold whitespace-nowrap ${EVIDENCE_TEXT_COLOR[item.evidenceState]}`}
                    >
                      {item.evidenceState}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          item.passed ? 'text-emerald-300' : 'text-amber-300'
                        }`}
                      >
                        {item.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        <span>{item.passed ? 'Pass' : 'Open'}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. Workstreams & Interactive Kanban Board */}
      {subView === 'kanban' && (
        <div className="space-y-4">
          {/* Independent Workstream Registry */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {ONX_WORKSTREAMS.map((ws) => (
              <div
                key={ws.id}
                className="p-3.5 rounded-lg bg-slate-900/60 border border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-white">{ws.name}</span>
                  <span
                    className={`text-xs font-medium ${
                      ws.status === 'Nominal'
                        ? 'text-emerald-300'
                        : ws.status === 'At Risk'
                        ? 'text-amber-300'
                        : 'text-rose-300'
                    }`}
                  >
                    {ws.status}
                  </span>
                </div>
                <div className="text-xs font-mono text-cyan-300">
                  {ws.repository} · {ws.jiraComponent}
                </div>
                <div className="text-xs text-slate-400">{ws.governanceBoundary}</div>
                <div className="text-[11px] text-slate-500 pt-1 border-t border-white/[0.06]">
                  Milestone: {ws.activeMilestone}
                </div>
              </div>
            ))}
          </div>

          {/* Filter & Add Work Item Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-900/70 border border-white/10 rounded-lg">
              {(
                [
                  { id: 'all', label: 'All Workstreams' },
                  { id: 'liquid_os', label: 'Liquid OS' },
                  { id: 'badgirls', label: 'BadGirls' },
                  { id: 'flowstate', label: 'Flowstate' },
                ] as const
              ).map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => setWorkstreamFilter(ws.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                    workstreamFilter === ws.id
                      ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-400/35'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {ws.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowNewItemForm((prev) => !prev)}
              className="mercury-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Traced Item</span>
            </button>
          </div>

          {showNewItemForm && (
            <form
              onSubmit={handleCreateWorkItem}
              className="p-4 rounded-lg bg-slate-900/80 border border-cyan-500/30 space-y-3 text-xs"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Work item title (min 4 chars)..."
                  className="lg:col-span-2 px-3 py-1.5 rounded-md bg-slate-950 border border-white/15 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
                />
                <select
                  value={newWorkstream}
                  onChange={(e) => setNewWorkstream(e.target.value as WorkstreamId)}
                  aria-label="Workstream"
                  className="px-2.5 py-1.5 rounded-md bg-slate-950 border border-white/15 text-slate-200"
                >
                  <option value="liquid_os">Liquid OS</option>
                  <option value="badgirls">BadGirls</option>
                  <option value="flowstate">Flowstate</option>
                </select>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as WorkItemType)}
                  aria-label="Work Type"
                  className="px-2.5 py-1.5 rounded-md bg-slate-950 border border-white/15 text-slate-200"
                >
                  <option value="Task">Task</option>
                  <option value="Story">Story</option>
                  <option value="Epic">Epic</option>
                  <option value="Bug">Bug</option>
                  <option value="Security">Security</option>
                  <option value="Verification">Verification</option>
                </select>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as WorkItemPriority)}
                  aria-label="Priority"
                  className="px-2.5 py-1.5 rounded-md bg-slate-950 border border-white/15 text-slate-200"
                >
                  <option value="P0">P0 · Critical</option>
                  <option value="P1">P1 · High</option>
                  <option value="P2">P2 · Standard</option>
                  <option value="P3">P3 · Low</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                  <input
                    type="text"
                    value={newCommitRef}
                    onChange={(e) => setNewCommitRef(e.target.value)}
                    placeholder="Commit / branch trace (e.g. ONX-6/fix-auth)"
                    className="w-64 px-3 py-1.5 rounded-md bg-slate-950 border border-white/15 text-slate-100 font-mono placeholder:text-slate-500"
                  />
                  <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newSecurityGate}
                      onChange={(e) => setNewSecurityGate(e.target.checked)}
                    />
                    <span>Security / verification visibility required</span>
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewItemForm(false)}
                    className="px-3 py-1.5 rounded-md bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="px-3.5 py-1.5 rounded-md bg-cyan-600 hover:bg-cyan-500 text-white font-semibold cursor-pointer"
                  >
                    Save Work Item
                  </button>
                </div>
              </div>
              {formError && <div className="text-rose-300 font-mono">{formError}</div>}
            </form>
          )}

          {/* 5-Column Kanban Board */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
            {ONX_KANBAN_COLUMNS.map((col) => {
              const items = filteredWorkItems.filter((item) => item.column === col.id);
              const nextIdx = ONX_KANBAN_COLUMNS.findIndex((c) => c.id === col.id) + 1;
              const nextColumn = ONX_KANBAN_COLUMNS[nextIdx]?.id;

              return (
                <div
                  key={col.id}
                  className="flex flex-col rounded-lg bg-slate-900/55 border border-white/10 p-2.5 min-h-[260px]"
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
                    <span className="text-xs font-semibold text-white truncate">{col.label}</span>
                    <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                      {items.length}
                      {col.wipLimit ? `/${col.wipLimit}` : ''}
                    </span>
                  </div>

                  <div className="space-y-2 flex-1">
                    {items.length === 0 ? (
                      <div className="text-[11px] text-slate-500 py-4 text-center">
                        No items in {col.label}
                      </div>
                    ) : (
                      items.map((item) => (
                        <div
                          key={item.id}
                          className="p-2.5 rounded-md bg-slate-950/80 border border-white/10 space-y-1.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-1 font-mono text-[11px]">
                            <span className="text-cyan-300 font-semibold">{item.key}</span>
                            <span className={PRIORITY_TEXT_COLOR[item.priority]}>
                              {item.priority} · {item.type}
                            </span>
                          </div>
                          <div className="text-slate-100 font-medium leading-snug">
                            {item.title}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 truncate">
                            {item.repository}
                            {item.commitOrPrRef ? ` · ${item.commitOrPrRef}` : ''}
                          </div>
                          <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.06] text-[11px]">
                            <span className={`font-mono ${EVIDENCE_TEXT_COLOR[item.evidenceState]}`}>
                              {item.evidenceState}
                            </span>
                            {nextColumn && (
                              <button
                                type="button"
                                onClick={() => handleMoveWorkItem(item.id, nextColumn)}
                                className="text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
                              >
                                Advance →
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. 8-Stage Operating Standard & Capability Escalation */}
      {subView === 'operating_standard' && (
        <div className="space-y-5">
          {/* Capability Discovery Matrix */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">
              Atlassian & Jira Provisioning Capability Matrix
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {capabilities.map((cap) => (
                <div
                  key={cap.id}
                  className="p-3.5 rounded-lg bg-slate-900/60 border border-white/10 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{cap.routeName}</span>
                    <span
                      className={`font-mono text-[11px] shrink-0 ${
                        cap.supportedForOnxJira
                          ? cap.status === 'Available'
                            ? 'text-emerald-300'
                            : 'text-amber-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {cap.status}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-cyan-300">
                    Target: {cap.objectTypeCreated}
                  </div>
                  <p className="text-slate-400 leading-relaxed">{cap.detail}</p>
                  <div className="pt-2 border-t border-white/[0.06] text-slate-300">
                    Route: {cap.escalationStep}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 8-Stage Leadership Standard Table */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">
              8-Stage Mandatory Operating Loop
            </h3>
            <div className="overflow-x-auto rounded-lg border border-white/10 bg-slate-900/50">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 bg-black/30">
                    <th className="py-2 px-3 font-medium">Stage</th>
                    <th className="py-2 px-3 font-medium">Required Behavior</th>
                    <th className="py-2 px-3 font-medium">Completion Evidence</th>
                    <th className="py-2 px-3 font-medium">Evidence State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {stages.map((st) => (
                    <tr key={st.stage}>
                      <td className="py-2 px-3 font-medium text-white whitespace-nowrap tabular-nums">
                        0{st.stage}. {st.name}
                      </td>
                      <td className="py-2 px-3 text-slate-300">{st.requiredBehavior}</td>
                      <td className="py-2 px-3 text-slate-400">{st.completionEvidence}</td>
                      <td
                        className={`py-2 px-3 font-mono font-semibold whitespace-nowrap ${EVIDENCE_TEXT_COLOR[st.evidenceState]}`}
                      >
                        {st.evidenceState}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Corrective Findings F-01 to F-04 */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">
              ONX-LEAD-AUDIT-001 Remediation Tracker
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ONX_AUDIT_FINDINGS.map((finding) => (
                <div
                  key={finding.id}
                  className="p-3.5 rounded-lg bg-slate-900/60 border border-white/10 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {finding.id} · {finding.title}
                    </span>
                    <span
                      className={`font-mono ${
                        finding.severity === 'Major' ? 'text-rose-300' : 'text-amber-300'
                      }`}
                    >
                      {finding.severity} · {finding.evidenceState}
                    </span>
                  </div>
                  <p className="text-slate-400 leading-relaxed">{finding.remediationSummary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. Traceability, Prioritization & Export */}
      {subView === 'traceability' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-lg bg-slate-900/60 border border-white/10 text-xs">
            <div className="space-y-0.5">
              <div className="font-semibold text-white">
                Export Governance Spec & Dispatch to Preview or Codex
              </div>
              <div className="text-slate-400">
                Includes ONX project payload, KAN isolation rules, and all 10 live audit statuses.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopySpec}
                className="mercury-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer whitespace-nowrap"
              >
                {copiedSpec ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedSpec ? 'Copied Spec' : 'Copy Markdown'}</span>
              </button>
              {onRunInCanvas && (
                <button
                  type="button"
                  onClick={handlePreviewSpecInCanvas}
                  className="mercury-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Open Spec in Canvas</span>
                </button>
              )}
              {onSendToChat && (
                <button
                  type="button"
                  onClick={() =>
                    onSendToChat(
                      'Generate the Jira webhook + GitHub smart-commit traceability action linking ONX-### items across Liquid OS, BadGirls, and Flowstate while preserving KAN untouched.'
                    )
                  }
                  className="mercury-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-cyan-200 cursor-pointer whitespace-nowrap"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Ask Codex to Scaffold Hooks</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-white">
              Prioritization Rules & SLA Tiers
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ONX_PRIORITIZATION_RULES.map((rule) => (
                <div
                  key={rule.priority}
                  className="p-3.5 rounded-lg bg-slate-900/60 border border-white/10 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className={`font-mono font-semibold ${PRIORITY_TEXT_COLOR[rule.priority]}`}>
                      {rule.priority} · {rule.label}
                    </span>
                    <span className="font-mono text-slate-400">{rule.sla}</span>
                  </div>
                  <p className="text-slate-400 leading-relaxed">{rule.criteria}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
