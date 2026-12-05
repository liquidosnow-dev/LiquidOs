import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ChevronRight,
  Database,
  Globe,
  HardDrive,
  MessageSquare,
  Palette,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { ModelOption } from '../types';
import { useAppearance } from '../contexts/AppearanceProvider';
import { useFirebase } from '../contexts/FirebaseContext';
import { syncOperatorMessageToFirestore } from '../firebase';
import { DEFAULT_WORKER_AGENTS, dispatchWorkerAgentTask } from '../utils/workerAgents';
import {
  OperatorChatEntry,
  classifyOperatorInput,
  loadOperatorMessages,
  saveOperatorMessages,
} from '../utils/operatorChat';
import { CodeBlock } from './CodeBlock';
import { Button } from './ui/Button';

interface LlamaProviderOption {
  provider: 'openrouter' | 'huggingface' | 'ollama';
  label: string;
  configured: boolean;
  reachable: boolean;
  defaultModel: string;
}

interface OperatorChatDockProps {
  selectedModel: ModelOption;
  isOpen: boolean;
  onToggleOpen: () => void;
}

function splitMessageCodeBlocks(content: string): Array<{ type: 'text' | 'code'; lang?: string; body: string }> {
  const parts: Array<{ type: 'text' | 'code'; lang?: string; body: string }> = [];
  const regex = /```([a-zA-Z0-9_-]+)?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', body: content.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'code', lang: match[1] || 'text', body: match[2].trimEnd() });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < content.length) {
    parts.push({ type: 'text', body: content.slice(lastIndex) });
  }
  return parts.length > 0 ? parts : [{ type: 'text', body: content }];
}

export const OperatorChatDock: React.FC<OperatorChatDockProps> = ({
  selectedModel,
  isOpen,
  onToggleOpen,
}) => {
  const { user, isPlaceholderConfig } = useFirebase();
  const { preferences, effectiveReducedMotion, updatePreferences, applyAppearanceInstruction } =
    useAppearance();

  const [messages, setMessages] = useState<OperatorChatEntry[]>(() => {
    const stored = loadOperatorMessages(user?.uid);
    if (stored.length > 0) return stored;
    return [
      {
        id: 'op_welcome',
        sender: 'assistant',
        content:
          'Operator Console active. Dispatch worker agents via `@drive`, `@gsc`, or `@perplexity`, change UI themes in plain English (e.g. "switch to amber high contrast"), or query OpenRouter / Hugging Face / Local Ollama models.',
        timestamp: Date.now(),
      },
    ];
  });

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [routeTarget, setRouteTarget] = useState<string>('workspace-default');
  const [llamaStatuses, setLlamaStatuses] = useState<LlamaProviderOption[]>([]);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const next = loadOperatorMessages(user?.uid);
    if (next.length > 0) {
      setMessages(next);
    }
  }, [user?.uid]);

  useEffect(() => {
    saveOperatorMessages(messages, user?.uid);
  }, [messages, user?.uid]);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/providers/llama/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.ok && Array.isArray(json.providers)) {
          setLlamaStatuses(json.providers);
        }
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: effectiveReducedMotion ? 'auto' : 'smooth' });
  }, [messages.length, effectiveReducedMotion]);

  const appendEntry = (entry: OperatorChatEntry) => {
    setMessages((prev) => [...prev.slice(-49), entry]);
    if (user && user.emailVerified && !isPlaceholderConfig) {
      void syncOperatorMessageToFirestore(user, 'operator_primary', 'Pipeline Operator Chat', entry).catch(
        () => {}
      );
    }
  };

  const activeRouteLabel = useMemo(() => {
    if (routeTarget === 'openrouter') return 'OpenRouter Llama 3.3 70B';
    if (routeTarget === 'huggingface') return 'Hugging Face Router';
    if (routeTarget === 'ollama') return 'Local Ollama / LM Studio';
    return `${selectedModel.name} (${selectedModel.provider})`;
  }, [routeTarget, selectedModel]);

  const handleSubmit = async (e?: React.FormEvent, overridePrompt?: string) => {
    if (e) e.preventDefault();
    const raw = (overridePrompt ?? input).trim();
    if (!raw || isSending) return;
    if (!overridePrompt) setInput('');

    const userEntry: OperatorChatEntry = {
      id: `op_u_${Date.now().toString(36)}`,
      sender: 'user',
      content: raw,
      model: activeRouteLabel,
      timestamp: Date.now(),
    };
    appendEntry(userEntry);

    const intent = classifyOperatorInput(raw, preferences);

    if (intent.kind === 'appearance') {
      const outcome = applyAppearanceInstruction(raw);
      appendEntry({
        id: `op_a_${Date.now().toString(36)}`,
        sender: 'assistant',
        content: `Appearance updated: ${outcome.summary}`,
        capabilityUsed: 'appearance_control',
        timestamp: Date.now(),
      });
      return;
    }

    setIsSending(true);
    try {
      if (intent.kind === 'agent') {
        const res = await dispatchWorkerAgentTask({
          capability: intent.capability,
          query: intent.query,
          siteUrl: intent.kind === 'agent' && 'siteUrl' in intent ? intent.siteUrl : undefined,
          ownerUid: user?.uid,
        });
        appendEntry({
          id: `op_a_${Date.now().toString(36)}`,
          sender: 'assistant',
          content: res.ok
            ? res.summary
            : `${res.summary}${res.reconnectRequired ? ' Open Enterprise Connectors to link credentials.' : ''}`,
          capabilityUsed: intent.capability,
          timestamp: Date.now(),
        });
        return;
      }

      // LLM Inference route
      if (routeTarget === 'openrouter' || routeTarget === 'huggingface' || routeTarget === 'ollama') {
        const matched = llamaStatuses.find((p) => p.provider === routeTarget);
        const resp = await fetch('/api/providers/llama/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: routeTarget,
            model: matched?.defaultModel,
            messages: [
              {
                role: 'system',
                content: 'You are the LiquidOS Pipeline Operator overseeing Canary, Sanitizer, and Allocator stages.',
              },
              ...messages.slice(-6).map((m) => ({
                role: m.sender === 'user' ? 'user' : 'assistant',
                content: m.content,
              })),
              { role: 'user', content: intent.prompt },
            ],
          }),
        });
        const data = await resp.json().catch(() => ({}));
        appendEntry({
          id: `op_a_${Date.now().toString(36)}`,
          sender: 'assistant',
          content: data?.ok
            ? String(data.text || '')
            : `Fail-closed notice (${routeTarget}): ${data?.error || `HTTP ${resp.status}`}`,
          model: matched?.label || routeTarget,
          timestamp: Date.now(),
        });
        return;
      }

      const aiResp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel.id,
          systemInstruction:
            'You are the LiquidOS Pipeline Operator overseeing Canary, Sanitizer, and Allocator execution waves.',
          messages: [
            ...messages.slice(-6).map((m) => ({
              id: m.id,
              sender: m.sender,
              content: m.content,
              timestamp: m.timestamp,
            })),
            { id: userEntry.id, sender: 'user', content: intent.prompt, timestamp: userEntry.timestamp },
          ],
        }),
      });
      const aiData = await aiResp.json().catch(() => ({}));
      appendEntry({
        id: `op_a_${Date.now().toString(36)}`,
        sender: 'assistant',
        content: String(aiData?.text || aiData?.error || 'No response returned from model.'),
        model: selectedModel.name,
        timestamp: Date.now(),
      });
    } catch (err: any) {
      appendEntry({
        id: `op_a_${Date.now().toString(36)}`,
        sender: 'assistant',
        content: `Operator transport error: ${err?.message || 'Unable to reach server.'}`,
        timestamp: Date.now(),
      });
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <aside
      data-testid="operator-chat-dock"
      className="w-full lg:w-[360px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200/10 bg-[#080d1a]/95 flex flex-col min-h-0"
    >
      {/* Operator Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-200/10 flex items-center justify-between gap-2 bg-slate-950/80">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/pipeline-operator-mark.jpg"
            alt="Operator"
            referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-md object-cover border border-amber-400/40 shrink-0"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
              <span>Operator Chat</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            </div>
            <div className="text-[10px] font-mono text-slate-400 truncate">
              {DEFAULT_WORKER_AGENTS.length} agents · {activeRouteLabel}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          title="Collapse Operator Chat"
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Model Router & Quick Appearance Strip */}
      <div className="px-3 py-2 border-b border-slate-200/10 space-y-2 bg-slate-950/40">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[10px] font-mono text-slate-400 shrink-0 flex items-center gap-1">
            <Bot className="w-3 h-3 text-cyan-300" />
            <span>Route</span>
          </label>
          <select
            value={routeTarget}
            onChange={(e) => setRouteTarget(e.target.value)}
            className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-200/15 px-2 py-1 text-[11px] text-slate-100"
          >
            <option value="workspace-default">Workspace ({selectedModel.name})</option>
            <option value="openrouter">OpenRouter · Llama 3.3 70B</option>
            <option value="huggingface">Hugging Face · Llama 3.1 8B</option>
            <option value="ollama">Local · Ollama / LM Studio</option>
          </select>
        </div>

        {/* Appearance Theme Controls */}
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-[10px] text-slate-400 flex items-center gap-1 shrink-0">
            <Palette className="w-3 h-3" />
            <span>Accent</span>
          </span>
          <div className="flex items-center gap-1">
            {(['cyan', 'amber', 'emerald', 'magenta'] as const).map((accent) => (
              <button
                key={accent}
                type="button"
                onClick={() => updatePreferences({ accentTheme: accent })}
                title={`Switch accent theme to ${accent}`}
                className={`px-1.5 py-0.5 rounded text-[10px] capitalize cursor-pointer border ${
                  preferences.accentTheme === accent
                    ? 'border-cyan-300/60 bg-cyan-500/20 text-white font-semibold'
                    : 'border-slate-200/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {accent}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              updatePreferences({
                motionMode: effectiveReducedMotion ? 'full' : 'reduced',
                shimmerEnabled: effectiveReducedMotion,
              })
            }
            className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer whitespace-nowrap ${
              effectiveReducedMotion
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                : 'border-slate-200/10 text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle reduced motion & shimmer"
          >
            {effectiveReducedMotion ? 'Motion Off' : 'Motion On'}
          </button>
        </div>

        {/* Quick Worker Agents */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          <Button
            size="xs"
            variant="secondary"
            leftIcon={<HardDrive className="w-3 h-3 text-cyan-300" />}
            onClick={() => void handleSubmit(undefined, '@drive')}
          >
            @drive
          </Button>
          <Button
            size="xs"
            variant="secondary"
            leftIcon={<Database className="w-3 h-3 text-amber-300" />}
            onClick={() => void handleSubmit(undefined, '@gsc')}
          >
            @gsc
          </Button>
          <Button
            size="xs"
            variant="secondary"
            leftIcon={<Globe className="w-3 h-3 text-fuchsia-300" />}
            onClick={() =>
              void handleSubmit(undefined, '@perplexity RFC 8785 JSON canonicalization rules')
            }
          >
            @perplexity
          </Button>
        </div>
      </div>

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 min-h-[220px]">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-xl px-3 py-2 text-xs leading-relaxed border ${
              msg.sender === 'user'
                ? 'ml-5 bg-cyan-500/10 border-cyan-400/30 text-slate-100'
                : 'mr-2 bg-slate-900/75 border-slate-200/10 text-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 mb-1">
              <span className="font-medium flex items-center gap-1">
                {msg.sender === 'user' ? (
                  'Operator'
                ) : (
                  <>
                    <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                    <span>{msg.capabilityUsed ? `Agent · ${msg.capabilityUsed}` : msg.model || 'Core'}</span>
                  </>
                )}
              </span>
              <span className="font-mono tabular-nums">
                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>

            <div className="space-y-2">
              {splitMessageCodeBlocks(msg.content).map((part, idx) =>
                part.type === 'code' ? (
                  <CodeBlock key={idx} code={part.body} language={part.lang} />
                ) : (
                  <p key={idx} className="whitespace-pre-wrap break-words">
                    {part.body}
                  </p>
                )
              )}
            </div>
          </div>
        ))}
        <div ref={listEndRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="p-2.5 border-t border-slate-200/10 bg-slate-950/75 flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message @drive, @gsc, @perplexity, or theme..."
          className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-200/15 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50"
        />
        <Button
          type="submit"
          size="xs"
          variant="primary"
          loading={isSending}
          disabled={!input.trim()}
          rightIcon={<Send className="w-3 h-3" />}
        >
          Send
        </Button>
      </form>
    </aside>
  );
};
