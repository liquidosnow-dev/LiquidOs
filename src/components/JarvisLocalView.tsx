import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clipboard,
  ClipboardCheck,
  ExternalLink,
  Globe,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Square,
  Terminal,
  Volume2,
  AlertTriangle,
} from 'lucide-react';
import { useSovereignSpeech } from '../hooks/useSovereignSpeech';
import {
  BRUTAL_TRUTH_MODES,
  JARVIS_DEFAULT_MODEL,
  JARVIS_RECOMMENDED_MODELS,
  JARVIS_SETUP_COMMANDS,
  JARVIS_SOURCE_VIDEO,
  evaluateLocalJarvisSteps,
  isBrowserTtsSupported,
  speakWithBrowserTts,
  stopBrowserTts,
  type BrutalTruthMode,
  type JarvisStatusSnapshot,
  type WebsiteDigest,
} from '../utils/jarvisEngine';

interface CritiqueResponse {
  ok: boolean;
  code?: string;
  error?: string;
  model?: string;
  ollamaEndpoint?: string;
  text?: string;
  websiteDigest?: WebsiteDigest | null;
  systemPrompt?: string;
  setupCommands?: typeof JARVIS_SETUP_COMMANDS;
}

const MODE_ORDER: BrutalTruthMode[] = ['general', 'business', 'website_roast', 'copywriting'];

export const JarvisLocalView: React.FC = () => {
  const [status, setStatus] = useState<JarvisStatusSnapshot | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [mode, setMode] = useState<BrutalTruthMode>('website_roast');
  const [model, setModel] = useState<string>(JARVIS_DEFAULT_MODEL);
  const [url, setUrl] = useState<string>('');
  const [prompt, setPrompt] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<CritiqueResponse | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);

  const ttsSupported = useMemo(() => isBrowserTtsSupported(), []);

  const handleFinalTranscript = useCallback((transcript: string) => {
    const clean = transcript.trim();
    if (!clean) return;
    setPrompt((prev) => (prev.trim() ? `${prev.trim()} ${clean}` : clean));
  }, []);

  const speech = useSovereignSpeech(handleFinalTranscript, {
    mode: 'browser',
    estimatedCreditCost: 0,
    lang: 'en-US',
  });

  useEffect(() => {
    setSpeechSupported(speech.supported);
  }, [speech.supported]);

  useEffect(() => {
    return () => {
      stopBrowserTts();
    };
  }, []);

  const refreshStatus = useCallback(async () => {
    setIsLoadingStatus(true);
    try {
      const resp = await fetch('/api/jarvis/status');
      const data = await resp.json().catch(() => null);
      if (resp.ok && data?.ok && data.status) {
        setStatus(data.status as JarvisStatusSnapshot);
        if (Array.isArray(data.status.pulledModels) && data.status.pulledModels.length > 0) {
          const preferred = data.status.pulledModels.find((m: string) =>
            m.startsWith('huihui_ai/qwen3-abliterated')
          );
          if (preferred) setModel(preferred);
        }
      }
    } catch {
      // Status panel shows offline state honestly
    } finally {
      setIsLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const steps = useMemo(
    () =>
      evaluateLocalJarvisSteps(status, {
        speechRecognitionSupported: speechSupported,
        speechSynthesisSupported: ttsSupported,
      }),
    [status, speechSupported, ttsSupported]
  );

  const modelSuggestions = useMemo(() => {
    const pulled = status?.pulledModels ?? [];
    return Array.from(new Set([...pulled, ...JARVIS_RECOMMENDED_MODELS]));
  }, [status?.pulledModels]);

  const copyCommand = (cmd: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(cmd).then(() => {
        setCopiedCmd(cmd);
        window.setTimeout(() => setCopiedCmd((prev) => (prev === cmd ? null : prev)), 1500);
      });
    }
  };

  const handleSpeak = (text: string) => {
    const started = speakWithBrowserTts(text, {
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
    setIsSpeaking(started);
  };

  const handleStopSpeak = () => {
    stopBrowserTts();
    setIsSpeaking(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!prompt.trim() && !url.trim()) {
      setResult({
        ok: false,
        error: 'Enter a prompt, a website URL to roast, or both.',
      });
      return;
    }

    handleStopSpeak();
    setIsSubmitting(true);
    try {
      const resp = await fetch('/api/jarvis/critique', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          prompt: prompt.trim(),
          url: url.trim() || undefined,
          model: model.trim() || JARVIS_DEFAULT_MODEL,
        }),
      });
      const data = (await resp.json().catch(() => null)) as CritiqueResponse | null;
      if (!data) {
        setResult({ ok: false, error: `Unexpected server response (HTTP ${resp.status}).` });
        return;
      }
      setResult(data);
      if (data.ok && data.text && autoSpeak && ttsSupported) {
        handleSpeak(data.text);
      }
    } catch (err: any) {
      setResult({
        ok: false,
        error: err?.message || 'Unable to reach /api/jarvis/critique.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeModeSpec = BRUTAL_TRUTH_MODES[mode];

  return (
    <div
      data-testid="jarvis-local-view"
      className="flex-1 w-full h-full overflow-y-auto bg-[#050814] text-slate-100 p-4 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200/10 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
              Jarvis Local Brain · Brutal Truth Engine
            </h2>
            <span className="text-[11px] font-mono text-emerald-300 border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 rounded">
              $0.00 Local-First
            </span>
          </div>
          <p className="text-xs text-slate-400">
            End-to-end pipeline from{' '}
            <a
              href={JARVIS_SOURCE_VIDEO.url}
              target="_blank"
              rel="noreferrer"
              className="text-cyan-300 hover:underline inline-flex items-center gap-1"
            >
              <span>{JARVIS_SOURCE_VIDEO.title}</span>
              <ExternalLink className="w-3 h-3" />
            </a>{' '}
            ({JARVIS_SOURCE_VIDEO.author})
          </p>
          <p className="text-[11px] text-slate-500">{JARVIS_SOURCE_VIDEO.researchNote}</p>
        </div>

        <button
          type="button"
          onClick={() => void refreshStatus()}
          disabled={isLoadingStatus}
          className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200/15 bg-slate-900 hover:bg-slate-800 text-slate-200 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingStatus ? 'animate-spin' : ''}`} />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* 6-Step Pipeline Strip */}
      <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {steps.map((step) => {
          const badgeCls =
            step.state === 'ready'
              ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
              : step.state === 'browser_local'
                ? 'border-cyan-400/35 bg-cyan-500/10 text-cyan-200'
                : 'border-amber-400/35 bg-amber-500/10 text-amber-200';
          const badgeText =
            step.state === 'ready'
              ? 'Live'
              : step.state === 'browser_local'
                ? 'Browser Ready'
                : 'Run Locally';

          return (
            <div
              key={step.id}
              className="rounded-xl border border-slate-200/10 bg-slate-950/80 p-3 flex flex-col gap-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  {step.number}. {step.title}
                </span>
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${badgeCls}`}>
                  {badgeText}
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-400 truncate">{step.subtitle}</div>
              <div className="text-[11px] text-slate-300/90 leading-snug">{step.detail}</div>
            </div>
          );
        })}
      </div>

      {/* Interactive Critique Console */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="max-w-5xl mx-auto rounded-2xl border border-slate-200/12 bg-slate-950/75 p-4 sm:p-5 space-y-4"
      >
        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {MODE_ORDER.map((m) => {
            const spec = BRUTAL_TRUTH_MODES[m];
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100'
                    : 'bg-slate-900/70 border-slate-200/10 text-slate-400 hover:text-white'
                }`}
              >
                {spec.label}
              </button>
            );
          })}
          <span className="text-[11px] text-slate-400 ml-auto">{activeModeSpec.shortDesc}</span>
        </div>

        {/* Model + URL Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-[11px] text-slate-400">
            <span>Local Ollama Model (loopback only)</span>
            <input
              type="text"
              list="jarvis-model-options"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={JARVIS_DEFAULT_MODEL}
              className="rounded-lg bg-slate-900 border border-slate-200/15 px-3 py-2 text-xs font-mono text-slate-100 focus:border-cyan-400/50"
            />
            <datalist id="jarvis-model-options">
              {modelSuggestions.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>

          <label className="flex flex-col gap-1 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Globe className="w-3 h-3 text-cyan-300" />
              <span>Website URL to Roast (optional public http/https)</span>
            </span>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="rounded-lg bg-slate-900 border border-slate-200/15 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50"
            />
          </label>
        </div>

        {/* Prompt + Voice Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              Prompt or Transcript ({speech.activeMode === 'MODE_B_BROWSER' ? 'Mode B $0.00 STT' : 'BYOK'})
            </span>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSpeak}
                  onChange={(e) => setAutoSpeak(e.target.checked)}
                  disabled={!ttsSupported}
                  className="accent-cyan-400"
                />
                <span>Auto-speak reply</span>
              </label>
              <button
                type="button"
                onClick={() => speech.toggleListening()}
                disabled={!speech.supported}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer disabled:opacity-50 ${
                  speech.isListening
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                    : 'bg-slate-900 border-slate-200/15 text-slate-200 hover:border-cyan-400/40'
                }`}
              >
                {speech.isListening ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" />
                    <span>Stop Listening</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Speak ($0.00)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            placeholder={activeModeSpec.placeholder}
            className="w-full rounded-xl bg-slate-900 border border-slate-200/15 px-3 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50 resize-y"
          />

          {speech.interimText && (
            <div className="text-[11px] font-mono text-cyan-300">Listening: {speech.interimText}</div>
          )}
          {speech.error && <div className="text-[11px] text-amber-300">{speech.error}</div>}
        </div>

        {/* Submit Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-slate-400">
            Routes exclusively to <span className="font-mono text-slate-300">{status?.ollamaEndpoint || 'http://127.0.0.1:11434'}</span>. Never fakes responses when offline.
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Run Brutal Truth Critique</span>
          </button>
        </div>
      </form>

      {/* Critique Output or Honest Offline Setup Card */}
      {result && (
        <div className="max-w-5xl mx-auto space-y-3">
          {result.ok && result.text ? (
            <div className="rounded-2xl border border-emerald-400/30 bg-slate-950/90 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Local Ollama Response · {result.model}</span>
                </div>
                {ttsSupported && (
                  <div className="flex items-center gap-2">
                    {isSpeaking ? (
                      <button
                        type="button"
                        onClick={handleStopSpeak}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-rose-400/40 bg-rose-500/15 text-rose-200 cursor-pointer"
                      >
                        <Square className="w-3 h-3" />
                        <span>Stop Voice</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSpeak(result.text || '')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border border-cyan-400/40 bg-cyan-500/15 text-cyan-100 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Speak Output</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
              <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-slate-100">
                {result.text}
              </pre>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-950/20 p-4 space-y-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                <AlertTriangle className="w-4 h-4" />
                <span>
                  {result.code === 'OLLAMA_OFFLINE'
                    ? 'Ollama is offline in this environment (zero fake output)'
                    : 'Request could not complete'}
                </span>
              </div>
              <p className="text-xs text-slate-200">{result.error}</p>
              {result.code === 'OLLAMA_OFFLINE' && (
                <div className="text-[11px] text-slate-300 space-y-1">
                  <div>Run these commands on your machine to execute the exact video stack locally:</div>
                  <div className="font-mono text-cyan-200">1. {JARVIS_SETUP_COMMANDS.serveOllama}</div>
                  <div className="font-mono text-cyan-200">2. {JARVIS_SETUP_COMMANDS.pullModel}</div>
                  <div className="font-mono text-cyan-200">3. {JARVIS_SETUP_COMMANDS.setupScript}</div>
                </div>
              )}
            </div>
          )}

          {result.websiteDigest && (
            <div className="rounded-2xl border border-slate-200/12 bg-slate-950/80 p-4 space-y-2">
              <div className="text-xs font-semibold text-white">
                Extracted Website Digest · {result.websiteDigest.url}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400">Title: </span>
                  <span className="text-slate-100">{result.websiteDigest.title || '(missing)'}</span>
                </div>
                <div>
                  <span className="text-slate-400">Word count: </span>
                  <span className="font-mono text-slate-100">{result.websiteDigest.wordCount}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400">Meta: </span>
                  <span className="text-slate-200">{result.websiteDigest.metaDescription || '(missing)'}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400">H1s: </span>
                  <span className="text-slate-200">
                    {result.websiteDigest.h1s.length ? result.websiteDigest.h1s.join(' | ') : '(none)'}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400">CTAs: </span>
                  <span className="text-cyan-200">
                    {result.websiteDigest.ctaTexts.length ? result.websiteDigest.ctaTexts.join(' | ') : '(none detected)'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Companion Local Setup Commands */}
      <div className="max-w-5xl mx-auto rounded-2xl border border-slate-200/10 bg-slate-950/75 p-4 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
          <Terminal className="w-3.5 h-3.5 text-cyan-300" />
          <span>Local Machine Execution Commands (Zero API Cost)</span>
        </div>
        <div className="space-y-1.5">
          {[
            ['Start Ollama daemon', JARVIS_SETUP_COMMANDS.serveOllama],
            ['Pull abliterated Qwen3 8B', JARVIS_SETUP_COMMANDS.pullModel],
            ['Run full local setup script', JARVIS_SETUP_COMMANDS.setupScript],
            ['Check local voice stack', JARVIS_SETUP_COMMANDS.voiceLoopCheck],
            ['Run end-to-end website roast + TTS', JARVIS_SETUP_COMMANDS.voiceLoopText],
          ].map(([label, cmd]) => (
            <div
              key={cmd}
              className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/90 border border-slate-200/10 px-3 py-1.5"
            >
              <div className="min-w-0">
                <div className="text-[10px] text-slate-400">{label}</div>
                <div className="text-[11px] font-mono text-cyan-200 truncate">{cmd}</div>
              </div>
              <button
                type="button"
                onClick={() => copyCommand(cmd)}
                className="shrink-0 p-1.5 rounded-md border border-slate-200/10 text-slate-300 hover:text-white hover:bg-white/5 cursor-pointer"
                title={`Copy command: ${label}`}
              >
                {copiedCmd === cmd ? (
                  <ClipboardCheck className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Clipboard className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
