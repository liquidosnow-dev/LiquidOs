import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  DoorOpen,
  GitBranch,
  Key,
  Network,
  RefreshCw,
  Server,
  ShieldCheck,
  Unplug,
  X,
} from 'lucide-react';
import { ENTERPRISE_CONNECTORS_CATALOG, createMcpHandoff } from '../utils/liquidArchitectureEngine';
import { EnterpriseConnector, McpHandoffSession } from '../types/architecture';
import { DEFAULT_WORKER_AGENTS, dispatchWorkerAgentTask } from '../utils/workerAgents';
import { useFirebase } from '../contexts/FirebaseContext';
import { syncConnectorMetadataToFirestore } from '../firebase';
import { Button } from './ui/Button';

interface LiveConnectorStatus {
  connectorId: 'google_drive' | 'search_console' | 'perplexity';
  name: string;
  category: 'google' | 'third_party';
  authType: string;
  status: 'connected' | 'disconnected' | 'error';
  connected: boolean;
  envConfigured: boolean;
  keyLast4: string | null;
  itemCount: number;
  lastCheckedAt: number | null;
  reconnectRequired?: boolean;
  lastError?: string;
}

interface LiveLlamaStatus {
  provider: 'openrouter' | 'huggingface' | 'ollama';
  label: string;
  configured: boolean;
  reachable: boolean;
  defaultModel: string;
  note: string;
}

interface EnterpriseMcpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EnterpriseMcpModal: React.FC<EnterpriseMcpModalProps> = ({ isOpen, onClose }) => {
  const { user, isPlaceholderConfig } = useFirebase();
  const [connectors, setConnectors] = useState<EnterpriseConnector[]>(ENTERPRISE_CONNECTORS_CATALOG);
  const [liveConnectors, setLiveConnectors] = useState<LiveConnectorStatus[]>([]);
  const [llamaStatuses, setLlamaStatuses] = useState<LiveLlamaStatus[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'google' | 'third_party' | 'agents'>('all');
  const [isSyncing, setIsSyncing] = useState(false);
  const [probeOutput, setProbeOutput] = useState<string | null>(null);
  const [mcpSession, setMcpSession] = useState<McpHandoffSession>(() =>
    createMcpHandoff('mcp.liquid.internal/room/vault-alpha', 'chk_mcp_9942')
  );

  const refreshLiveStatus = async () => {
    setIsSyncing(true);
    try {
      const uid = user?.uid || 'anonymous_local';
      const [connRes, llamaRes] = await Promise.all([
        fetch(`/api/connectors/status?ownerUid=${encodeURIComponent(uid)}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/providers/llama/status')
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      if (connRes?.ok && Array.isArray(connRes.connectors)) {
        setLiveConnectors(connRes.connectors);
        if (user && user.emailVerified && !isPlaceholderConfig) {
          for (const lc of connRes.connectors as LiveConnectorStatus[]) {
            void syncConnectorMetadataToFirestore(user, {
              connectorId: lc.connectorId,
              status: lc.status,
              label: lc.name,
              keyLast4: lc.keyLast4,
              itemCount: lc.itemCount,
              lastCheckedAt: lc.lastCheckedAt || Date.now(),
            }).catch(() => {});
          }
        }
      }
      if (llamaRes?.ok && Array.isArray(llamaRes.providers)) {
        setLlamaStatuses(llamaRes.providers);
      }
      setConnectors((prev) =>
        prev.map((c) => ({
          ...c,
          lastSyncTime: Date.now(),
        }))
      );
      setMcpSession(
        createMcpHandoff(
          'mcp.liquid.internal/room/vault-alpha',
          'chk_mcp_' + Math.random().toString(36).slice(2, 6)
        )
      );
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void refreshLiveStatus();
  }, [isOpen, user?.uid]);

  if (!isOpen) return null;

  const filteredConnectors =
    activeTab === 'all' || activeTab === 'agents'
      ? connectors
      : connectors.filter((c) => c.category === activeTab);

  const handleRunLiveWorkerProbe = async (
    connectorId: 'google_drive' | 'search_console' | 'perplexity'
  ) => {
    setProbeOutput(`Testing ${connectorId} worker...`);
    const result = await dispatchWorkerAgentTask({
      capability: connectorId,
      query: connectorId === 'perplexity' ? 'RFC 8785 JSON canonicalization verify' : '',
      ownerUid: user?.uid,
    });
    setProbeOutput(result.summary);
    await refreshLiveStatus();
  };

  const handleDisconnectConnector = async (
    connectorId: 'google_drive' | 'search_console' | 'perplexity'
  ) => {
    const resp = await fetch('/api/connectors/disconnect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ownerUid: user?.uid || 'anonymous_local', connectorId }),
    });
    if (resp.ok) {
      setProbeOutput(`Disconnected ${connectorId} vaulted token cleanly.`);
      await refreshLiveStatus();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="w-full max-w-5xl bg-slate-900 border border-cyan-500/40 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-500 flex items-center justify-center text-cyan-400 shrink-0">
              <Network className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-white tracking-tight">
                  Enterprise Connectors &amp; Worker Agents
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                  AES-256-GCM Vault · MCP v1.2
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                Fail-Closed Per-User App Connectors, Worker Agents &amp; Open Model Providers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close connectors modal"
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Live Per-User Connectors (Google Drive, Search Console, Perplexity) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Encrypted Per-User App Connectors (Google OAuth Bearer &amp; Server Vault)</span>
              </div>
              <Button
                size="xs"
                variant="secondary"
                loading={isSyncing}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => void refreshLiveStatus()}
              >
                Refresh Status
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {liveConnectors.map((lc) => (
                <div
                  key={lc.connectorId}
                  className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">{lc.name}</span>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border whitespace-nowrap ${
                          lc.connected
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-700/70'
                            : lc.status === 'error'
                            ? 'bg-rose-950 text-rose-300 border-rose-700/70'
                            : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        {lc.connected ? 'CONNECTED' : lc.status === 'error' ? 'RECONNECT' : 'DISCONNECTED'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">{lc.authType}</div>
                    {lc.keyLast4 && (
                      <div className="text-[10px] font-mono text-cyan-300">
                        Sealed Token ••••{lc.keyLast4}
                      </div>
                    )}
                    {lc.lastError && (
                      <div className="text-[11px] text-amber-300 break-words">{lc.lastError}</div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-900">
                    <Button
                      size="xs"
                      variant="primary"
                      onClick={() => void handleRunLiveWorkerProbe(lc.connectorId)}
                    >
                      Run Worker Probe
                    </Button>
                    {lc.connected && (
                      <Button
                        size="xs"
                        variant="ghost"
                        leftIcon={<Unplug className="w-3 h-3" />}
                        onClick={() => void handleDisconnectConnector(lc.connectorId)}
                      >
                        Disconnect
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {probeOutput && (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/30 p-3 text-xs font-mono text-cyan-100 whitespace-pre-wrap break-words">
                {probeOutput}
              </div>
            )}
          </div>

          {/* OpenRouter, Hugging Face & Local Loopback Model Providers */}
          {llamaStatuses.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Bot className="w-4 h-4 text-amber-300" />
                <span>Open-Weight &amp; Local Llama Providers</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {llamaStatuses.map((lp) => (
                  <div
                    key={lp.provider}
                    className="p-3.5 rounded-xl bg-slate-950/65 border border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{lp.label}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                          lp.reachable
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-700/60'
                            : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        {lp.reachable ? 'READY' : 'STANDBY'}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-cyan-300 truncate">{lp.defaultModel}</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{lp.note}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MCP Architectural Metaphor Card */}
          <div className="p-4 rounded-xl bg-slate-950/70 border border-cyan-800/50 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <DoorOpen className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-bold text-white tracking-wide">
                  Model Context Protocol (MCP) Architectural Metaphor
                </span>
              </div>
              <span className="text-[10px] font-mono text-cyan-300 bg-cyan-950 px-2 py-0.5 rounded border border-cyan-800">
                SOVEREIGN TRINITY: MOVE THE CHECKPOINT, NOT THE CREDENTIALS
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] font-mono text-cyan-400 mb-1 flex items-center gap-1.5">
                  <DoorOpen className="w-3.5 h-3.5" />
                  1. THE DOORWAY
                </div>
                <div className="font-bold text-white">Model Context Protocol</div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Standardized interface connecting AI runtime to tools &amp; workloads.
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] font-mono text-amber-400 mb-1 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5" />
                  2. THE ROOM
                </div>
                <div className="font-bold text-white">Server Substrate</div>
                <p className="text-[11px] text-slate-400 mt-0.5 font-mono truncate">
                  {mcpSession.roomServer}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] font-mono text-purple-400 mb-1 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5" />
                  3. THE KEY
                </div>
                <div className="font-bold text-white">Cryptographic Permissions</div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  vault:read, pipeline:route, audit:commit
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] font-mono text-emerald-400 mb-1 flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5" />
                  4. THE CHECKPOINT
                </div>
                <div className="font-bold text-white">Progress State</div>
                <p className="text-[11px] text-slate-400 mt-0.5 font-mono truncate">
                  {mcpSession.checkpointId}
                </p>
              </div>
            </div>
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: `All Connectors (${connectors.length})` },
                  {
                    id: 'google',
                    label: `Google Enterprise (${connectors.filter((c) => c.category === 'google').length})`,
                  },
                  {
                    id: 'third_party',
                    label: `Third-Party (${connectors.filter((c) => c.category === 'third_party').length})`,
                  },
                  { id: 'agents', label: `Worker Agents (${DEFAULT_WORKER_AGENTS.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === t.id
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {activeTab === 'agents' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {DEFAULT_WORKER_AGENTS.map((agent) => (
                <div
                  key={agent.id}
                  className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-white">{agent.name}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                      {agent.capability}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-amber-300">{agent.role}</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{agent.description}</p>
                  <div className="pt-2 border-t border-slate-900 flex items-center justify-between text-[10px] font-mono text-slate-500">
                    <span>Max concurrency: {agent.maxConcurrency}</span>
                    <span className="text-emerald-400">
                      {agent.failClosed ? 'FAIL-CLOSED' : 'ADVISORY'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredConnectors.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-bold text-xs text-white">{c.name}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800/60 flex items-center gap-1">
                        <Activity className="w-2.5 h-2.5" />
                        {c.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center justify-between">
                      <span>{c.authType}</span>
                      <span className="font-mono text-cyan-400">
                        {c.itemCount.toLocaleString()} items
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-900 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                    <span>Synced {Math.round((Date.now() - c.lastSyncTime) / 1000)}s ago</span>
                    <span className="text-slate-400">TLS 1.3 Active</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/70 flex items-center justify-between text-xs text-slate-500">
          <span>Enterprise Connectors Gateway · OAuth 2.0 Bearer &amp; Sealed Server Vault</span>
          <Button size="xs" variant="secondary" onClick={onClose}>
            Close Connectors
          </Button>
        </div>
      </div>
    </div>
  );
};
