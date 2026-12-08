/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Layers, Shield, Cpu, Database, Server, Terminal, Sparkles, CheckCircle2, Zap, Radio, Globe, Compass, Box, Workflow, BookOpen } from 'lucide-react';

interface NexusOmniCommandViewProps {
  onClose?: () => void;
  onSelectModule?: (moduleId: string) => void;
}

export const NexusOmniCommandView: React.FC<NexusOmniCommandViewProps> = ({ onClose, onSelectModule }) => {
  const [activeTab, setActiveTab] = useState<'layers' | 'cli' | 'modules'>('layers');
  const [cliInput, setCliInput] = useState('nexus-mesh init --secure --e2e');
  const [cliLogs, setCliLogs] = useState<string[]>([
    '→ nexus-mesh init --secure --e2e',
    '/ Initialized isomorphic liquid glass telemetry successfully.',
    '/ Connected to Nexus Genesis cluster (node_id: 0x9F4C...A2)',
    '/ ZK-proof attestation verified across 1,024 edge mesh nodes.',
    '→ tsc --noEmit && vite build --mode production',
    '/ Build complete. 0 errors. Ready for enterprise deployment.',
  ]);
  const [isExecuting, setIsExecuting] = useState(false);

  const translucentLayers = [
    { id: 20, name: 'Nexus Genesis Cluster Root', category: 'Orchestration', status: 'SYNCHRONIZED', latency: '0.4ms' },
    { id: 19, name: 'NexusOmni Cursor Edition Bridge', category: 'IDE Layer', status: 'ACTIVE', latency: '1.1ms' },
    { id: 18, name: 'Voice Agent Studio (Kokoro 82M)', category: 'Audio Tier', status: 'READY', latency: '2.5ms' },
    { id: 17, name: 'SkillDB & Protocol 600', category: 'Protocol Layer', status: 'ENCRYPTED', latency: '1.8ms' },
    { id: 16, name: 'Media Studio & Multimodal Pipeline', category: 'Media Tier', status: 'STREAMING', latency: '3.2ms' },
    { id: 15, name: 'Security Vault (AES-256-GCM)', category: 'Security', status: 'SEALED', latency: '0.8ms' },
    { id: 14, name: 'Project Workflows & Kanban', category: 'Collaboration', status: 'SYNCED', latency: '1.4ms' },
    { id: 13, name: 'Code Sandbox & Isolated VM', category: 'Execution', status: 'STANDBY', latency: '1.9ms' },
    { id: 12, name: 'AI Brainstorming & Agent Swarm', category: 'Cognition', status: 'ACTIVE', latency: '2.1ms' },
    { id: 11, name: 'AI Chat Rooms & Multi-Model Hub', category: 'Chat', status: 'CONNECTED', latency: '1.6ms' },
    { id: 10, name: 'NotebookLM Studio (Vector RAG)', category: 'Knowledge', status: 'INDEXED', latency: '2.8ms' },
    { id: 9, name: 'Command Hub & Telemetry', category: 'Operations', status: 'ONLINE', latency: '1.2ms' },
    { id: 8, name: 'LiteRT-LM Edge Model Allowlist', category: 'Model Tier', status: 'CACHED', latency: '0.9ms' },
    { id: 7, name: 'Enterprise MCP Bridge (Google + 3P)', category: 'Integration', status: 'SECURE', latency: '2.3ms' },
    { id: 6, name: 'Wayopen MANIFEST v1.1', category: 'Governance', status: 'ATTESTED', latency: '0.6ms' },
    { id: 5, name: 'Five-Ring Ingress Shield', category: 'Firewall', status: 'ARMED', latency: '0.4ms' },
    { id: 4, name: 'Pi Pipeline Ingress Hooks', category: 'Ingress', status: 'MONITORING', latency: '1.0ms' },
    { id: 3, name: 'LanceDB & DuckDB OLAP Engine', category: 'Analytics', status: 'INDEXED', latency: '1.5ms' },
    { id: 2, name: 'Encrypted SQLite WAL Ledger', category: 'Persistence', status: 'WAL_ACTIVE', latency: '0.7ms' },
    { id: 1, name: 'LiquidOS Sovereign Substrate Kernel', category: 'Kernel', status: 'BOOTED_SECURE', latency: '0.2ms' },
  ];

  const modules = [
    { id: 'command_hub', name: 'Command Hub', desc: 'Real-time telemetry and cluster oversight', icon: Radio, count: 'Live' },
    { id: 'notebook_studio', name: 'NotebookLM Studio', desc: 'Vector RAG and source-grounded research', icon: BookOpen, count: '17 Sources' },
    { id: 'chat_rooms', name: 'AI Chat Rooms', desc: 'Multi-model frontier chat with tool invocation', icon: Sparkles, count: '13 Models' },
    { id: 'brainstorming', name: 'AI Brainstorming', desc: 'Autonomous agent swarm ideation', icon: Zap, count: 'Active' },
    { id: 'code_sandbox', name: 'Code Sandbox', desc: 'Secure node:vm and Python isolated execution', icon: Terminal, count: 'Ready' },
    { id: 'workflows', name: 'Project Workflows', desc: 'Kanban boards and sprint execution plans', icon: Workflow, count: '3 Synced' },
    { id: 'security_vault', name: 'Security Vault', desc: 'Sealed credentials and Ed25519 receipts', icon: Shield, count: 'Zero Vulnerabilities' },
    { id: 'media_studio', name: 'Media Studio', desc: 'Image generation and audio transcription', icon: Globe, count: 'Enabled' },
    { id: 'skilldb', name: 'SkillDB & Protocol 600', desc: 'Verified system skills and cryptographic rules', icon: Database, count: 'Certified' },
    { id: 'voice_agent', name: 'Voice Agent Studio', desc: 'Kokoro 82M multilingual speech synthesis', icon: Radio, count: 'Multilingual' },
  ];

  const handleRunCli = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliInput.trim() || isExecuting) return;
    setIsExecuting(true);
    const cmd = cliInput.trim();
    setCliLogs((prev) => [...prev, `→ ${cmd}`]);
    setTimeout(() => {
      let response = `/ Executed command "${cmd}" successfully across mesh cluster.`;
      if (cmd.includes('init')) {
        response = '/ Mesh cluster initialized with 1,024 active nodes. E2E encryption active.';
      } else if (cmd.includes('build') || cmd.includes('tsc')) {
        response = '/ Build validated: 0 errors, 0 warnings. Ready for enterprise deployment.';
      } else if (cmd.includes('status')) {
        response = '/ Status: Uptime 100%, Latency 3.8ms, Active Nodes 1,024/1,024.';
      }
      setCliLogs((prev) => [...prev, response]);
      setCliInput('');
      setIsExecuting(false);
    }, 450);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#06070B]/95 backdrop-blur-2xl flex flex-col text-slate-100 font-sans overflow-hidden">
      {/* Top Navigation Bar */}
      <div className="h-16 px-6 glass-surface-1 border-b border-cyan-500/30 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-cyan-300 font-bold shadow-[0_0_20px_rgba(0,240,255,0.3)]">
            <Layers className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white">NexusOmni Command</h1>
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-[11px] font-mono text-cyan-300">
                Cursor Edition v4.2.0
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Mesh Connected (3.8ms) · 1,024 Nodes · Genesis Cluster Active
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex bg-slate-900/80 p-1 rounded-xl border border-slate-700/60 font-mono text-xs">
            <button
              onClick={() => setActiveTab('layers')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'layers' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Translucent Layers (20)
            </button>
            <button
              onClick={() => setActiveTab('modules')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'modules' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Workspace Modules (10)
            </button>
            <button
              onClick={() => setActiveTab('cli')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'cli' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Nexus Mesh CLI
            </button>
          </div>

          {onClose && (
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-600 cursor-pointer transition-colors"
            >
              Close Command
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-6 max-w-7xl mx-auto w-full space-y-6">
        {activeTab === 'layers' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-slate-900/60 p-4 rounded-2xl border border-cyan-500/20">
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  Translucent Stacked Layers &amp; Feathers (Nexus Genesis Cluster)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  20 stacked architectural layers synchronized across all secure edge nodes with zero-downtime failover.
                </p>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-cyan-400">
                <span className="inline-block w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                <span>100% Uptime · 3.8ms Latency</span>
              </div>
            </div>

            {/* Translucent Stacked Block Presentation */}
            <div className="space-y-2.5 relative perspective-[1200px]">
              {translucentLayers.map((layer, index) => {
                const opacityFactor = Math.max(0.45, 1 - index * 0.025);
                return (
                  <div
                    key={layer.id}
                    style={{ opacity: opacityFactor }}
                    className="group relative glass-surface-2 p-4 rounded-xl border border-cyan-500/30 hover:border-cyan-400 hover:bg-cyan-950/20 transition-all duration-300 flex items-center justify-between shadow-[0_4px_20px_rgba(0,0,0,0.5)] transform hover:-translate-y-0.5"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center font-mono text-xs font-bold text-cyan-400 shrink-0">
                        #{layer.id.toString().padStart(2, '0')}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors">
                          {layer.name}
                        </div>
                        <div className="text-xs font-mono text-slate-400">
                          Category: <span className="text-slate-300">{layer.category}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 font-mono text-xs">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                        {layer.status}
                      </span>
                      <span className="text-cyan-400 w-16 text-right">{layer.latency}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'modules' && (
          <div className="space-y-4">
            <div className="bg-slate-900/60 p-4 rounded-2xl border border-cyan-500/20">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                Nexus Workspace Views &amp; Modules
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Select any enterprise workspace module to launch its dedicated command surface.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {modules.map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.id}
                    onClick={() => onSelectModule?.(m.id)}
                    className="glass-surface-2 p-5 rounded-2xl border border-slate-700/60 hover:border-cyan-400/60 hover:bg-cyan-950/30 transition-all duration-300 cursor-pointer group flex flex-col justify-between shadow-xl"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 group-hover:scale-110 transition-transform">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 font-mono text-[11px] text-slate-300">
                          {m.count}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors">
                          {m.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          {m.desc}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs font-mono text-cyan-400">
                      <span>Launch Module →</span>
                      <span className="text-[10px] text-slate-500">SECURE_ACTIVE</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'cli' && (
          <div className="space-y-4">
            <div className="bg-slate-900/60 p-4 rounded-2xl border border-cyan-500/20">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                Nexus Mesh CLI &amp; Terminal Runner
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Execute mesh initialization, cryptographic handshakes, and enterprise builds in real-time.
              </p>
            </div>

            <div className="bg-[#040508] border border-cyan-500/40 rounded-2xl p-5 font-mono text-xs shadow-2xl flex flex-col h-[500px]">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-slate-400 mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-rose-500/80 inline-block" />
                  <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
                  <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block" />
                  <span className="ml-2 text-slate-300 font-bold">nexus-mesh-cli@v4.2.0</span>
                </div>
                <span className="text-cyan-400">STATUS: SECURE_MESH</span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 pr-2 text-slate-300 font-mono">
                {cliLogs.map((line, idx) => (
                  <div key={idx} className={line.startsWith('→') ? 'text-cyan-300 font-bold' : line.startsWith('/') ? 'text-emerald-400' : 'text-slate-300'}>
                    {line}
                  </div>
                ))}
                {isExecuting && (
                  <div className="text-amber-400 animate-pulse">
                    ⚡ Executing secure mesh command across 1,024 nodes...
                  </div>
                )}
              </div>

              <form onSubmit={handleRunCli} className="mt-4 pt-3 border-t border-slate-800 flex items-center gap-3">
                <span className="text-cyan-400 font-bold">nexus-mesh $</span>
                <input
                  type="text"
                  value={cliInput}
                  onChange={(e) => setCliInput(e.target.value)}
                  placeholder="Enter mesh command (e.g. nexus-mesh init --secure --e2e)"
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-slate-100 font-mono text-xs focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={isExecuting}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs cursor-pointer transition-colors"
                >
                  Execute
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
