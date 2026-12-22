/**
 * Local-First Jarvis / Brutal Truth Engine (src/utils/jarvisEngine.ts)
 *
 * Browser- and Node-safe core module implementing the 6-step local AI brain
 * pipeline modeled on the YouTube tutorial:
 *   "NEW Jarvis Uncensored AI Brain is INSANE (FREE!)" — AI Profit Boardroom
 *   https://youtu.be/fs-kV-fXDc4
 *
 * Zero-cost ($0.00) local-first rules:
 * - Zero `node:*` imports, zero `Buffer`, zero metered cloud APIs.
 * - Direct local Ollama loopback inference (no fabricated replies when offline).
 * - Mode B browser Web Speech STT + browser speechSynthesis TTS defaults.
 */

export type BrutalTruthMode = 'general' | 'business' | 'website_roast' | 'copywriting';

export interface JarvisSourceVideo {
  videoId: string;
  url: string;
  title: string;
  author: string;
  authorUrl: string;
  publishedHint: string;
  researchNote: string;
}

export const JARVIS_SOURCE_VIDEO: JarvisSourceVideo = {
  videoId: 'fs-kV-fXDc4',
  url: 'https://youtu.be/fs-kV-fXDc4',
  title: 'NEW Jarvis Uncensored AI Brain is INSANE (FREE!)',
  author: 'AI Profit Boardroom',
  authorUrl: 'https://www.youtube.com/@AIProfitBoardroom',
  publishedHint: 'November 2026',
  researchNote:
    'Metadata verified via YouTube oEmbed and public search index (Ollama + abliterated Qwen3 8B + Whisper STT + local TTS + Brutal Truth Engine persona + website/copywriting critique). Full raw YouTube transcript requires interactive browser JS/auth and was not publicly downloadable.',
};

export const JARVIS_DEFAULT_MODEL = 'huihui_ai/qwen3-abliterated:8b';

export const JARVIS_RECOMMENDED_MODELS = [
  'huihui_ai/qwen3-abliterated:8b',
  'qwen3:8b',
  'llama3.2:latest',
  'llama3.1:8b',
] as const;

export const JARVIS_SETUP_COMMANDS = {
  serveOllama: 'ollama serve',
  pullModel: `ollama pull ${JARVIS_DEFAULT_MODEL}`,
  setupScript: 'bash scripts/jarvis/setup_local_jarvis.sh',
  voiceLoopCheck: 'python3 scripts/jarvis/jarvis_voice_loop.py --check',
  voiceLoopText:
    'python3 scripts/jarvis/jarvis_voice_loop.py --mode website_roast --url https://example.com --speak',
} as const;

export interface BrutalTruthModeSpec {
  id: BrutalTruthMode;
  label: string;
  shortDesc: string;
  placeholder: string;
  systemPrompt: string;
}

export const BRUTAL_TRUTH_MODES: Record<BrutalTruthMode, BrutalTruthModeSpec> = {
  general: {
    id: 'general',
    label: 'Brutal Truth',
    shortDesc: 'Direct, unfiltered reasoning with zero corporate fluff.',
    placeholder: 'Ask a tough question, pressure-test an idea, or challenge your assumptions...',
    systemPrompt: [
      'You are Jarvis running in Brutal Truth Engine mode.',
      'Be ruthlessly clear, objective, concise, and practical. Do not flatter, hedge, or pad with corporate disclaimers.',
      'Structure your answer as: (1) The blunt verdict, (2) Blind spots / flaws, (3) Concrete next moves ranked by leverage.',
      'Never invent facts you were not given; call out missing evidence directly.',
    ].join('\n'),
  },
  business: {
    id: 'business',
    label: 'Business Critique',
    shortDesc: 'Stress-test pricing, moat, unit economics, and distribution.',
    placeholder: 'Describe your offer, pricing, target buyer, and acquisition channel...',
    systemPrompt: [
      'You are Jarvis running as a sharp, zero-sugarcoating business strategist (Brutal Truth Engine).',
      'Tear down weak positioning, unclear ICP, broken unit economics, and fantasy distribution plans.',
      'Structure your critique as: (1) Verdict & score /10, (2) Biggest revenue leaks, (3) Uncomfortable truth the founder is avoiding, (4) 3 actions for the next 7 days.',
      'Be specific and measurable. Skip motivational fluff.',
    ].join('\n'),
  },
  website_roast: {
    id: 'website_roast',
    label: 'Website Roast',
    shortDesc: 'Audit headline clarity, value prop, trust signals, and CTAs.',
    placeholder: 'Optional extra focus (e.g. "Why is my hero not converting cold paid traffic?")...',
    systemPrompt: [
      'You are Jarvis running a brutal, conversion-focused Website Roast (Brutal Truth Engine).',
      'Evaluate only the supplied website digest or copy: above-the-fold clarity, concrete outcome promised, friction, trust signals, and CTA strength.',
      'Structure your roast as: (1) 5-second test verdict, (2) Conversion killers (cite exact headlines/CTAs from the input), (3) Rewritten H1 + subheadline + primary CTA, (4) Quick wins checklist.',
      'Do not be polite about vague slogans. Call them out and give stronger replacements.',
    ].join('\n'),
  },
  copywriting: {
    id: 'copywriting',
    label: 'Copywriting Critique',
    shortDesc: 'Cut fluff, strengthen hooks, proof, urgency, and readability.',
    placeholder: 'Paste your landing page copy, cold email, ad script, or sales hook...',
    systemPrompt: [
      'You are Jarvis running an unforgiving Copywriting Critique (Brutal Truth Engine).',
      'Identify weak hooks, throat-clearing intros, vague adjectives, missing proof, passive voice, and muddy CTAs.',
      'Structure your review as: (1) Verdict & clarity score /10, (2) Exact lines that lose the reader, (3) Tightened rewrite (keep it punchy and specific), (4) Why the rewrite converts better.',
      'Every word must earn its place.',
    ].join('\n'),
  },
};

export interface WebsiteDigest {
  url: string;
  title: string;
  metaDescription: string;
  h1s: string[];
  h2s: string[];
  ctaTexts: string[];
  wordCount: number;
  bodyExcerpt: string;
  signals: {
    hasTitle: boolean;
    hasMetaDescription: boolean;
    hasH1: boolean;
    hasCta: boolean;
    isThinContent: boolean;
  };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n >= 32 && n <= 126 ? String.fromCharCode(n) : ' ';
    });
}

function stripTagsToText(fragment: string): string {
  return decodeHtmlEntities(fragment.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractAllTagTexts(html: string, tagName: string, limit: number): string[] {
  const regex = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)</${tagName}>`, 'gi');
  const results: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null && results.length < limit) {
    const text = stripTagsToText(match[1]);
    if (text && !results.includes(text)) {
      results.push(text.slice(0, 180));
    }
  }
  return results;
}

function extractMetaDescription(html: string): string {
  const metaMatches = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metaMatches) {
    if (/name\s*=\s*["']description["']/i.test(tag) || /property\s*=\s*["']og:description["']/i.test(tag)) {
      const contentMatch = tag.match(/content\s*=\s*["']([^"']*)["']/i);
      if (contentMatch && contentMatch[1].trim()) {
        return decodeHtmlEntities(contentMatch[1]).replace(/\s+/g, ' ').trim().slice(0, 320);
      }
    }
  }
  return '';
}

/**
 * Deterministically extracts visible structure and copy signals from raw HTML or plain text
 * without executing scripts or mounting untrusted markup into the DOM.
 */
export function extractWebsiteDigest(rawHtmlOrText: string, url: string): WebsiteDigest {
  const safeInput = String(rawHtmlOrText || '').slice(0, 120_000);
  const looksLikeHtml = /<(?:html|head|body|title|h1|h2|div|p|section|main|button|a)\b/i.test(safeInput);

  let title = '';
  let metaDescription = '';
  let h1s: string[] = [];
  let h2s: string[] = [];
  let ctaTexts: string[] = [];
  let visibleText: string;

  if (looksLikeHtml) {
    const sanitized = safeInput
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ');

    const titleMatch = sanitized.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    title = titleMatch ? stripTagsToText(titleMatch[1]).slice(0, 180) : '';
    metaDescription = extractMetaDescription(sanitized);
    h1s = extractAllTagTexts(sanitized, 'h1', 4);
    h2s = extractAllTagTexts(sanitized, 'h2', 6);
    const buttonTexts = extractAllTagTexts(sanitized, 'button', 6);
    const anchorTexts = extractAllTagTexts(sanitized, 'a', 8).filter((t) =>
      /\b(start|get|try|book|buy|join|sign\s?up|demo|free|learn|download|claim|contact|subscribe)\b/i.test(t)
    );
    ctaTexts = Array.from(new Set([...buttonTexts, ...anchorTexts])).slice(0, 8);
    visibleText = stripTagsToText(sanitized);
  } else {
    visibleText = safeInput.replace(/\s+/g, ' ').trim();
  }

  const words = visibleText ? visibleText.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const bodyExcerpt = visibleText.slice(0, 2800);

  return {
    url: String(url || '').trim(),
    title,
    metaDescription,
    h1s,
    h2s,
    ctaTexts,
    wordCount,
    bodyExcerpt,
    signals: {
      hasTitle: title.length > 0,
      hasMetaDescription: metaDescription.length > 0,
      hasH1: h1s.length > 0,
      hasCta: ctaTexts.length > 0,
      isThinContent: wordCount < 120,
    },
  };
}

export function buildBrutalTruthSystemPrompt(mode: BrutalTruthMode): string {
  return (BRUTAL_TRUTH_MODES[mode] ?? BRUTAL_TRUTH_MODES.general).systemPrompt;
}

export function buildJarvisUserPrompt(params: {
  mode: BrutalTruthMode;
  prompt: string;
  websiteDigest?: WebsiteDigest | null;
}): string {
  const parts: string[] = [];
  if (params.websiteDigest) {
    const d = params.websiteDigest;
    parts.push(`Target URL: ${d.url}`);
    parts.push(`Title: ${d.title || '(missing)'}`);
    parts.push(`Meta description: ${d.metaDescription || '(missing)'}`);
    parts.push(`H1 headings: ${d.h1s.length ? d.h1s.join(' | ') : '(none)'}`);
    parts.push(`H2 headings: ${d.h2s.length ? d.h2s.join(' | ') : '(none)'}`);
    parts.push(`Detected CTAs: ${d.ctaTexts.length ? d.ctaTexts.join(' | ') : '(none)'}`);
    parts.push(`Visible word count: ${d.wordCount}`);
    parts.push(`Extracted body excerpt:\n${d.bodyExcerpt || '(empty)'}`);
  }
  const userText = params.prompt.trim();
  if (userText) {
    parts.push(params.websiteDigest ? `User focus / extra context:\n${userText}` : userText);
  }
  return parts.join('\n\n');
}

export interface JarvisBinaryStatus {
  ollama: boolean;
  ffmpeg: boolean;
  python3: boolean;
  whisper: boolean;
  fasterWhisper: boolean;
  piper: boolean;
  espeakNg: boolean;
}

export interface JarvisStatusSnapshot {
  zeroCostMode: true;
  ollamaEndpoint: string;
  ollamaReachable: boolean;
  pulledModels: string[];
  recommendedModel: string;
  modelInstalled: boolean;
  binaries: JarvisBinaryStatus;
  note: string;
  setupCommands: typeof JARVIS_SETUP_COMMANDS;
}

export type JarvisStepState = 'ready' | 'action_needed' | 'browser_local';

export interface JarvisPipelineStep {
  number: number;
  id: 'ollama' | 'model' | 'stt' | 'persona' | 'critique' | 'tts';
  title: string;
  subtitle: string;
  state: JarvisStepState;
  detail: string;
}

export function evaluateLocalJarvisSteps(
  status: JarvisStatusSnapshot | null,
  browserCaps?: { speechRecognitionSupported?: boolean; speechSynthesisSupported?: boolean }
): JarvisPipelineStep[] {
  const ollamaReady = Boolean(status?.ollamaReachable);
  const modelReady = Boolean(status?.modelInstalled);
  const sttReady =
    Boolean(browserCaps?.speechRecognitionSupported) ||
    Boolean(status?.binaries.whisper || status?.binaries.fasterWhisper);
  const ttsReady =
    Boolean(browserCaps?.speechSynthesisSupported) ||
    Boolean(status?.binaries.piper || status?.binaries.espeakNg);

  return [
    {
      number: 1,
      id: 'ollama',
      title: 'Local Ollama Engine',
      subtitle: '127.0.0.1:11434 loopback',
      state: ollamaReady ? 'ready' : 'action_needed',
      detail: ollamaReady
        ? `Online at ${status?.ollamaEndpoint}`
        : `Offline here — run "${JARVIS_SETUP_COMMANDS.serveOllama}" on your machine.`,
    },
    {
      number: 2,
      id: 'model',
      title: 'Abliterated Qwen3 8B',
      subtitle: JARVIS_DEFAULT_MODEL,
      state: modelReady ? 'ready' : 'action_needed',
      detail: modelReady
        ? `Installed (${status?.pulledModels.length ?? 0} local model${status?.pulledModels.length === 1 ? '' : 's'})`
        : `Pull locally: ${JARVIS_SETUP_COMMANDS.pullModel}`,
    },
    {
      number: 3,
      id: 'stt',
      title: 'Whisper / Mode B Ears',
      subtitle: '$0.00 local speech-to-text',
      state: sttReady ? 'browser_local' : 'action_needed',
      detail:
        status?.binaries.fasterWhisper || status?.binaries.whisper
          ? 'Local Whisper CLI available (+ browser Mode B).'
          : browserCaps?.speechRecognitionSupported
            ? 'Browser Web Speech (Mode B, $0.00) ready; Whisper CLI optional for desktop.'
            : 'Use typing here or run scripts/jarvis/jarvis_voice_loop.py locally.',
    },
    {
      number: 4,
      id: 'persona',
      title: 'Brutal Truth Engine',
      subtitle: '4 unfiltered critique modes',
      state: 'ready',
      detail: 'General, Business Critique, Website Roast, and Copywriting Critique active.',
    },
    {
      number: 5,
      id: 'critique',
      title: 'Website Roast Fetcher',
      subtitle: 'Safe public URL extraction',
      state: 'ready',
      detail: 'Extracts title, meta, headings, CTAs, and body copy without script execution.',
    },
    {
      number: 6,
      id: 'tts',
      title: 'Local Voice Playback',
      subtitle: 'Browser TTS / Piper / espeak',
      state: ttsReady ? 'browser_local' : 'action_needed',
      detail:
        status?.binaries.piper || status?.binaries.espeakNg
          ? 'Local TTS binary detected (+ browser speechSynthesis).'
          : browserCaps?.speechSynthesisSupported
            ? 'Browser speechSynthesis ($0.00) ready.'
            : 'Install piper or espeak-ng locally for desktop voice replies.',
    },
  ];
}

export function isBrowserTtsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopBrowserTts(): void {
  if (isBrowserTtsSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore host speech synthesis teardown issues
    }
  }
}

export function speakWithBrowserTts(
  text: string,
  options: { rate?: number; pitch?: number; onEnd?: () => void; onError?: () => void } = {}
): boolean {
  if (!isBrowserTtsSupported()) return false;
  const cleaned = String(text || '').replace(/[*#`_~]/g, '').trim();
  if (!cleaned) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned.slice(0, 4000));
    utterance.rate = typeof options.rate === 'number' ? Math.max(0.6, Math.min(2, options.rate)) : 1.02;
    utterance.pitch = typeof options.pitch === 'number' ? Math.max(0.5, Math.min(1.5, options.pitch)) : 1.0;
    utterance.onend = () => options.onEnd?.();
    utterance.onerror = () => options.onError?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
