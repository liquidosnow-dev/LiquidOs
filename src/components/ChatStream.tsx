import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { ChatMessage, ProjectFile } from '../types';
import { ToolCallCard } from './ToolCallCard';
import { CodeBlock } from './CodeBlock';
import { extractFilesFromResponse } from '../utils/toolExecutor';
import {
  applyFileMentionAtCursor,
  createVoiceDictationController,
  detectAtMentionQuery,
  getSpeechRecognitionCtor,
  insertTranscriptAtCursor,
  type VoiceDictationSessionManager,
} from '../utils/voiceDictation';
import {
  Mic,
  Check,
  Loader2,
  ArrowUp,
  Zap,
  AtSign,
  FileCode,
  Sparkles,
} from 'lucide-react';
import {
  loadQuickCommands,
  saveQuickCommands,
  type QuickCommandItem,
} from '../utils/inspireSearchRouter';
import { InspireCommandDrawer } from './InspireCommandDrawer';
import { MercurySphere, type MercuryVoiceState } from './MercurySphere';
import { MercuryEdgeRipple } from './MercuryEdgeRipple';
import { MercuryTooltip } from './MercuryTooltip';
import { MercuryFrameGlow } from './MercuryFrameGlow';
import { useMercuryFrameGlow } from '../hooks/useMercuryFrameGlow';

interface ChatStreamProps {
  messages: ChatMessage[];
  onSendMessage: (prompt: string, persona?: string) => Promise<void>;
  isLoading: boolean;
  selectedPersona: string;
  onSelectPersona: (persona: string) => void;
  onRunInCanvas: (code: string, language?: string, filepath?: string) => void;
  onApplyToFile: (filepath: string, code: string) => void;
  onApplyAllFiles: (files: { path: string; content: string }[]) => void;
  activeModelName: string;
  files?: ProjectFile[];
  externalPrompt?: string;
  onClearExternalPrompt?: () => void;
  autonomousMode?: boolean;
  onToggleAutonomousMode?: () => void;
  autonomousStatus?: string | null;
  onStopAutonomousLoop?: () => void;
}

const PERSONA_PRESETS = [
  { id: 'fullstack', name: 'Full-Stack App Builder', icon: '⚡' },
  { id: 'architect', name: 'LiquidOS System Architect', icon: '💧' },
  { id: 'data_analyst', name: 'Python Data Analyst', icon: '📊' },
  { id: 'bug_hunter', name: 'Bug Hunter & Refactorer', icon: '🔍' },
  { id: 'ui_designer', name: 'React UI Designer', icon: '🎨' },
];

export const ChatStream: React.FC<ChatStreamProps> = ({
  messages,
  onSendMessage,
  isLoading,
  selectedPersona,
  onSelectPersona,
  onRunInCanvas,
  onApplyToFile,
  onApplyAllFiles,
  activeModelName,
  files = [],
  externalPrompt,
  onClearExternalPrompt,
  autonomousMode = true,
  onToggleAutonomousMode,
  autonomousStatus,
  onStopAutonomousLoop,
}) => {
  const [inputPrompt, setInputPrompt] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [showFilePicker, setShowFilePicker] = useState(false);
  const [atFilter, setAtFilter] = useState('');
  const [highlightedFileIndex, setHighlightedFileIndex] = useState(0);
  const [quickCommands, setQuickCommands] = useState<QuickCommandItem[]>(() => loadQuickCommands());
  const [inspireOpen, setInspireOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const filePickerItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const voiceControllerRef = useRef<VoiceDictationSessionManager | null>(null);
  const prevMessageCountRef = useRef<number>(messages.length);

  const { frameRef: streamFrameRef, glowHandlers: streamGlowHandlers } = useMercuryFrameGlow<HTMLDivElement>();
  const { frameRef: crestFrameRef, glowHandlers: crestGlowHandlers } = useMercuryFrameGlow<HTMLDivElement>();
  const { frameRef: composerFrameRef, glowHandlers: composerGlowHandlers } = useMercuryFrameGlow<HTMLFormElement>();

  const matchingFiles = useMemo(
    () => files.filter((f) => f.path.toLowerCase().includes(atFilter)),
    [files, atFilter]
  );

  const scopedMentions = useMemo(() => {
    const matches = Array.from(inputPrompt.matchAll(/@([a-zA-Z0-9_./-]+)/g)).map((m) => m[1]);
    return Array.from(new Set(matches));
  }, [inputPrompt]);

  const appendFinalSegmentAtCursor = useCallback((spokenSegment: string) => {
    const el = textareaRef.current;
    const start = el?.selectionStart;
    const end = el?.selectionEnd;

    setInputPrompt((prev) => {
      const { nextValue, nextCursor } = insertTranscriptAtCursor(prev, spokenSegment, start, end);
      if (el) {
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(nextCursor, nextCursor);
        });
      }
      return nextValue;
    });
  }, []);

  useEffect(() => {
    setSpeechSupported(Boolean(getSpeechRecognitionCtor()));

    const controller = createVoiceDictationController({
      onRecordingChange: setIsRecording,
      onInterimTranscript: setInterimTranscript,
      onFinalTranscript: appendFinalSegmentAtCursor,
      onError: setVoiceError,
      onSupportChange: setSpeechSupported,
    });
    voiceControllerRef.current = controller;

    return () => {
      controller.destroy();
      voiceControllerRef.current = null;
    };
  }, [appendFinalSegmentAtCursor]);

  // Sync external prompt when passed (e.g. from Inspect mode or File Explorer)
  useEffect(() => {
    if (externalPrompt) {
      setInputPrompt((prev) => (prev ? `${prev} ${externalPrompt}` : externalPrompt));
      onClearExternalPrompt?.();
      textareaRef.current?.focus();
    }
  }, [externalPrompt, onClearExternalPrompt]);

  // Auto-scroll to bottom only when new messages arrive or loading starts after mount
  useEffect(() => {
    if (messages.length > prevMessageCountRef.current || isLoading) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    prevMessageCountRef.current = messages.length;
  }, [messages.length, isLoading]);

  // Keep highlighted @file option visible during smooth keyboard navigation
  useEffect(() => {
    if (!showFilePicker || matchingFiles.length === 0) return;
    const clampedIndex = Math.max(0, Math.min(highlightedFileIndex, matchingFiles.length - 1));
    if (clampedIndex !== highlightedFileIndex) {
      setHighlightedFileIndex(clampedIndex);
      return;
    }
    filePickerItemRefs.current[clampedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [showFilePicker, highlightedFileIndex, matchingFiles.length]);

  const handleToggleVoice = useCallback(() => {
    voiceControllerRef.current?.toggle();
  }, []);

  const handleSaveQuickCommands = useCallback((next: QuickCommandItem[]) => {
    setQuickCommands(next);
    saveQuickCommands(next);
  }, []);

  const handleInsertFromInspire = useCallback(
    (text: string, mode: 'append' | 'replace' = 'append') => {
      setInputPrompt((prev) => {
        if (mode === 'replace' || !prev.trim()) return text;
        return `${prev.trim()}\n${text}`;
      });
      requestAnimationFrame(() => textareaRef.current?.focus());
    },
    []
  );

  const handleRunChainedSequence = useCallback(
    async (steps: QuickCommandItem[], suggestedPersonaName?: string) => {
      const targetPersona = suggestedPersonaName || selectedPersona;
      if (suggestedPersonaName) {
        onSelectPersona(suggestedPersonaName);
      }
      for (const step of steps) {
        await onSendMessage(step.prompt, targetPersona);
      }
    },
    [onSelectPersona, onSendMessage, selectedPersona]
  );

  const handleSelectMentionFile = useCallback(
    (filePath: string) => {
      const el = textareaRef.current;
      const cursorPos = el?.selectionStart ?? inputPrompt.length;
      const { nextValue, nextCursor } = applyFileMentionAtCursor(inputPrompt, filePath, cursorPos);
      setInputPrompt(nextValue);
      setShowFilePicker(false);
      setHighlightedFileIndex(0);
      if (el) {
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(nextCursor, nextCursor);
        });
      }
    },
    [inputPrompt]
  );

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputPrompt.trim() || isLoading) return;

    if (voiceControllerRef.current?.isListening()) {
      voiceControllerRef.current.stop();
    }

    const text = inputPrompt.trim();
    setInputPrompt('');
    setInterimTranscript('');
    setShowFilePicker(false);
    setHighlightedFileIndex(0);
    await onSendMessage(text, selectedPersona);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Zero-latency hands-free dictation shortcut: Alt+V or Cmd/Ctrl+Shift+M
    if (
      (e.altKey && e.key.toLowerCase() === 'v') ||
      ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'm')
    ) {
      if (speechSupported && !isLoading) {
        e.preventDefault();
        handleToggleVoice();
      }
      return;
    }

    // Ultra-smooth keyboard navigation when @file picker is open
    if (showFilePicker && matchingFiles.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedFileIndex((prev) => (prev + 1) % matchingFiles.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedFileIndex((prev) => (prev - 1 + matchingFiles.length) % matchingFiles.length);
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault();
        const picked = matchingFiles[highlightedFileIndex] ?? matchingFiles[0];
        if (picked) handleSelectMentionFile(picked.path);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowFilePicker(false);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInputPrompt(val);

    const mention = detectAtMentionQuery(val, e.target.selectionStart);
    if (mention) {
      setShowFilePicker(true);
      setAtFilter(mention.query);
      setHighlightedFileIndex(0);
      return;
    }
    setShowFilePicker(false);
  };

  const renderMessageContent = (msg: ChatMessage) => {
    if (msg.sender === 'user') {
      return <div className="text-sm text-slate-100 whitespace-pre-wrap">{msg.content}</div>;
    }

    const { files: parsedFiles } = extractFilesFromResponse(msg.content);
    const codeBlockRegex =
      /```([a-zA-Z0-9_-]+)?(?:\s+(?:<!--|\/\/|\/\*)\s*filepath:\s*([^\s*>-]+)\s*(?:-->|\*\/)?)?\n([\s\S]*?)```/g;
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = codeBlockRegex.exec(msg.content)) !== null) {
      const textBefore = msg.content.substring(lastIndex, match.index).trim();
      if (textBefore) {
        parts.push(
          <div
            key={`text-${lastIndex}`}
            className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap my-2"
          >
            {textBefore}
          </div>
        );
      }

      const lang = match[1] || 'html';
      const filepath = match[2];
      const code = match[3];

      parts.push(
        <CodeBlock
          key={`code-${match.index}`}
          code={code}
          language={lang}
          filepath={filepath}
          onRunInCanvas={onRunInCanvas}
          onApplyToFile={onApplyToFile}
        />
      );

      lastIndex = match.index + match[0].length;
    }

    const trailingText = msg.content.substring(lastIndex).trim();
    if (trailingText) {
      parts.push(
        <div key="text-end" className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap my-2">
          {trailingText}
        </div>
      );
    }

    return (
      <div className="space-y-2">
        {msg.toolCalls && msg.toolCalls.length > 0 && (
          <div className="space-y-1 mb-3">
            <div className="text-[11px] font-mono text-slate-400 font-semibold uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span>Model Tool Executions ({msg.toolCalls.length})</span>
            </div>
            {msg.toolCalls.map((tc) => (
              <ToolCallCard key={tc.id} toolCall={tc} onRunInCanvas={onRunInCanvas} />
            ))}
          </div>
        )}

        {parts.length > 0 ? parts : <div className="text-sm text-slate-200">{msg.content}</div>}

        {parsedFiles.length > 0 && (
          <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs gap-2">
            <span className="text-slate-300 font-mono">
              Generated {parsedFiles.length} project {parsedFiles.length === 1 ? 'file' : 'files'}
            </span>
            <button
              type="button"
              onClick={() => onApplyAllFiles(parsedFiles)}
              className="mercury-press flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 border border-emerald-300/30 text-white font-medium cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply All to Workspace</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  const focalVoiceState: MercuryVoiceState = isRecording
    ? 'listening'
    : isLoading
      ? 'speaking'
      : 'standby';

  return (
    <div
      ref={streamFrameRef}
      {...streamGlowHandlers}
      data-mercury-panel="chat-stream"
      className="relative flex flex-col h-full bg-transparent text-slate-100 overflow-hidden"
    >
      <MercuryFrameGlow />

      {/* Persona Presets Bar (Tier 1 Glass) */}
      <div className="relative z-10 flex items-center gap-1.5 p-2 glass-surface-1 border-x-0 border-t-0 overflow-x-auto scrollbar-none overscroll-x-contain shrink-0">
        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider pl-1.5 mr-1 shrink-0">
          Codex Persona:
        </span>
        {PERSONA_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectPersona(p.name)}
            className={`mercury-press flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
              selectedPersona === p.name
                ? 'glass-surface-2 text-white font-semibold border-slate-200/30'
                : 'bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300'
            }`}
          >
            <span>{p.icon}</span>
            <span>{p.name}</span>
          </button>
        ))}
      </div>

      {/* Central MercurySi Focal Crest Sphere Card */}
      <div className="relative z-10 px-4 pt-3 shrink-0">
        <div
          ref={crestFrameRef}
          {...crestGlowHandlers}
          data-mercury-panel="command-crest"
          className="mercury-crest-panel relative glass-surface-2 px-4 py-3 flex items-center gap-4"
        >
          <MercuryFrameGlow />
          <MercuryEdgeRipple variant="dual" delaySeconds={6.0} durationSeconds={14} rx={20} />
          <MercurySphere
            size="focal"
            isActive={isLoading || isRecording}
            voiceState={focalVoiceState}
            label="MercurySi Core Sphere"
          />
          <div className="relative z-10 min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-white truncate">
                MercurySi Command Surface
              </h2>
              <span className="text-[11px] font-mono text-slate-300 shrink-0">
                {activeModelName}
              </span>
            </div>
            <p className="text-xs text-slate-300/90 mt-0.5 leading-relaxed truncate">
              {selectedPersona} · {files.length} workspace files indexed ·{' '}
              <span className={autonomousMode ? 'text-emerald-300 font-mono' : 'text-slate-300 font-mono'}>
                {autonomousMode ? 'Auto-Loop Ready' : 'Single-Shot'}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Message Stream */}
      <div className="relative z-10 flex-1 overflow-y-auto overscroll-contain p-4 space-y-5">
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <MercurySphere size="sm" label="Codex Assistant Sphere" className="mt-0.5" />
              )}

              <div
                className={`mercury-crest-panel max-w-2xl rounded-2xl p-4 transition-all ${
                  isUser ? 'glass-bubble-user text-slate-100' : 'glass-surface-2 text-slate-100'
                }`}
              >
                {!isUser && (
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 mb-2 border-b border-white/10 gap-3">
                    <div className="flex items-center gap-1.5 font-mono text-cyan-300 font-semibold min-w-0 truncate">
                      <span>{msg.model || activeModelName}</span>
                      {msg.persona && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span className="text-slate-300 font-sans truncate">{msg.persona}</span>
                        </>
                      )}
                    </div>
                    <span className="shrink-0">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                  </div>
                )}

                {renderMessageContent(msg)}
              </div>

              {isUser && (
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500/80 to-slate-800 border border-slate-200/35 flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-md mt-0.5">
                  M
                </div>
              )}
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-start gap-3">
            <MercurySphere
              size="sm"
              isActive
              voiceState="speaking"
              label="Codex Synthesizing"
              className="mt-0.5"
            />
            <div className="mercury-crest-panel relative p-4 rounded-2xl glass-surface-2 text-slate-100 text-sm flex items-center justify-between gap-4 flex-1 max-w-2xl">
              <MercuryEdgeRipple variant="green" delaySeconds={0.2} durationSeconds={8} rx={18} />
              <div className="relative z-10 flex items-center gap-3 min-w-0">
                <Loader2 className="w-4 h-4 text-cyan-300 animate-spin shrink-0" />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="truncate">
                    {autonomousStatus || 'Codex is synthesizing edge application & running sandbox...'}
                  </span>
                  <span className="text-[11px] text-cyan-300 font-mono">
                    {autonomousMode
                      ? '[RecursiveEngine: Vault Read → Execute → Evaluate → Ed25519 Attest]'
                      : '[Reasoning Active]'}
                  </span>
                </div>
              </div>
              {autonomousMode && onStopAutonomousLoop && (
                <button
                  type="button"
                  onClick={onStopAutonomousLoop}
                  className="mercury-press relative z-10 px-2.5 py-1 rounded-xl bg-rose-600/85 hover:bg-rose-500 border border-rose-300/30 text-white text-xs font-mono shrink-0 cursor-pointer"
                >
                  Stop
                </button>
              )}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Floating Tier 3 Wish Composer Pinned at Bottom */}
      <div className="p-3.5 pt-2 bg-gradient-to-t from-[#060810]/90 via-[#060810]/40 to-transparent relative shrink-0">
        {showFilePicker && matchingFiles.length > 0 && (
          <div
            role="listbox"
            aria-label="Workspace file mentions"
            className="mercury-crest-panel absolute bottom-full left-4 right-4 mb-2 glass-surface-2 rounded-2xl p-2 z-30 max-h-48 overflow-y-auto overscroll-contain animate-fadeIn"
          >
            <div className="text-[10px] font-bold text-slate-300 uppercase tracking-wider px-2 py-1 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1">
                <AtSign className="w-3 h-3 text-cyan-400" />
                <span>Reference Sandbox File (/home/user/webapp)</span>
              </span>
              <span className="font-mono text-[9px] text-slate-400 normal-case">
                ↑↓ navigate · Tab/Enter select
              </span>
            </div>
            <div className="space-y-0.5 mt-1">
              {matchingFiles.map((f, index) => {
                const isHighlighted = index === highlightedFileIndex;
                return (
                  <button
                    key={f.path}
                    ref={(el) => {
                      filePickerItemRefs.current[index] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isHighlighted}
                    onMouseEnter={() => setHighlightedFileIndex(index)}
                    onClick={() => handleSelectMentionFile(f.path)}
                    className={`mercury-press w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs font-mono cursor-pointer ${
                      isHighlighted
                        ? 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-100'
                        : 'text-slate-200 hover:bg-white/10 hover:text-cyan-200 border border-transparent'
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="truncate">{f.path}</span>
                    <span className="text-[10px] text-slate-400 ml-auto shrink-0 font-sans">
                      {(f.content.length / 1024).toFixed(1)} KB
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {interimTranscript && (
          <div
            aria-live="polite"
            className="mb-2 rounded-xl border border-cyan-400/25 bg-slate-950/85 px-3 py-1.5 text-xs italic text-cyan-100/90"
          >
            {interimTranscript}
          </div>
        )}

        {voiceError && (
          <div
            role="alert"
            className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-950/60 px-3 py-1.5 text-xs text-amber-200"
          >
            <span>{voiceError}</span>
            <button
              type="button"
              onClick={() => setVoiceError(null)}
              className="text-[11px] font-mono underline hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <form
          ref={composerFrameRef}
          {...composerGlowHandlers}
          data-mercury-panel="composer"
          onSubmit={handleSubmit}
          className="mercury-crest-panel relative rounded-2xl glass-surface-3 focus-within:ring-2 focus-within:ring-slate-300/35 transition-all p-2.5"
        >
          <MercuryFrameGlow />
          <MercuryEdgeRipple variant="dual" delaySeconds={8.5} durationSeconds={15} rx={18} />

          {(scopedMentions.length > 0 || isRecording) && (
            <div className="relative z-10 flex items-center justify-between gap-2 px-1.5 pb-1.5 mb-1 border-b border-white/10 text-[10px] font-mono text-slate-400">
              <span className="truncate">
                {scopedMentions.length > 0
                  ? `Contract Scope: ${scopedMentions.join(', ')}`
                  : 'Unfiltered Voice Capture Active (Alt+V to stop)'}
              </span>
              <span className={isRecording ? 'text-cyan-300 shrink-0' : 'text-slate-500 shrink-0'}>
                {isRecording ? 'MIC LIVE' : 'SCOPED'}
              </span>
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={inputPrompt}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Ask Codex... (e.g. 'Build an interactive dashboard with Hono and Cloudflare D1' · @ for files · Alt+V voice)"
            rows={2}
            className="relative z-10 w-full bg-transparent text-sm text-slate-100 placeholder-slate-400 resize-none focus:outline-none p-1.5 font-sans leading-relaxed"
          />

          <div className="relative z-10 flex items-center justify-between pt-2 border-t border-white/10 mt-1 gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none overscroll-x-contain">
              {quickCommands.slice(0, 3).map((cmd) => (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => handleInsertFromInspire(cmd.prompt, 'replace')}
                  className="mercury-press hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 text-xs cursor-pointer whitespace-nowrap"
                >
                  {cmd.label}
                </button>
              ))}
              <MercuryTooltip
                content="Open Inspire AI Search, Tri-Branch 5x Recursion & Quick Command Library"
                placement="top"
              >
                <button
                  type="button"
                  onClick={() => setInspireOpen(true)}
                  className="mercury-press inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Inspire AI Search</span>
                </button>
              </MercuryTooltip>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onToggleAutonomousMode && (
                <MercuryTooltip
                  content="Toggle autonomous RecursiveEngine loop vs. single-turn synthesis"
                  placement="top"
                >
                  <button
                    type="button"
                    onClick={onToggleAutonomousMode}
                    className={`mercury-press flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono cursor-pointer border ${
                      autonomousMode
                        ? 'glass-surface-2 border-cyan-400/45 text-cyan-200'
                        : 'bg-white/5 border-white/15 text-slate-300 hover:text-white'
                    }`}
                    aria-pressed={autonomousMode}
                  >
                    <Zap
                      className={`w-3.5 h-3.5 ${autonomousMode ? 'text-cyan-300' : 'text-slate-400'}`}
                    />
                    <span>{autonomousMode ? 'Auto-Loop ON' : 'Single-Shot'}</span>
                  </button>
                </MercuryTooltip>
              )}

              <MercuryTooltip
                content={
                  !speechSupported
                    ? 'Web Speech API unavailable in this browser'
                    : isRecording
                      ? 'Listening — tap, click, or press Alt+V to stop'
                      : 'Speak an unfiltered voice prompt (Alt+V)'
                }
                placement="top"
              >
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  disabled={!speechSupported || isLoading}
                  aria-pressed={isRecording}
                  aria-label={isRecording ? 'Stop voice recording' : 'Transcribe voice prompt'}
                  className={`mercury-press p-2 rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isRecording
                      ? 'bg-rose-600/90 border border-rose-300/40 text-white'
                      : 'glass-surface-2 text-slate-200'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
              </MercuryTooltip>

              <MercuryTooltip
                content={
                  autonomousMode
                    ? 'Run autonomous RecursiveEngine loop'
                    : 'Synthesize and build prompt'
                }
                placement="top"
              >
                <button
                  type="submit"
                  disabled={!inputPrompt.trim() || isLoading}
                  className="mercury-press flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500/90 to-slate-700 hover:from-cyan-400 hover:to-slate-600 border border-slate-200/30 disabled:opacity-40 text-white text-xs font-semibold shadow-md cursor-pointer"
                >
                  <span>{autonomousMode ? 'Run Loop' : 'Build'}</span>
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
              </MercuryTooltip>
            </div>
          </div>
        </form>
      </div>

      <InspireCommandDrawer
        isOpen={inspireOpen}
        onClose={() => setInspireOpen(false)}
        currentPrompt={inputPrompt}
        activePersonaName={selectedPersona}
        filePaths={files.map((f) => f.path)}
        commands={quickCommands}
        onSaveCommands={handleSaveQuickCommands}
        onInsertPrompt={handleInsertFromInspire}
        onSelectPersona={onSelectPersona}
        onRunChainedSequence={handleRunChainedSequence}
        isExecuting={isLoading}
      />
    </div>
  );
};
