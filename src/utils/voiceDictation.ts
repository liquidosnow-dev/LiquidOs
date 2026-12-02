/**
 * Unfiltered Web Speech API & Peripheral Input Engine (src/utils/voiceDictation.ts)
 *
 * Provides deterministic, zero-censoring, zero-mock speech dictation primitives:
 * - Preserves raw user speech verbatim (no profanity masking or synthetic rewrites).
 * - Cursor- and selection-aware transcript insertion around punctuation and @mentions.
 * - Bounded recognizer lifecycle with explicit error surfacing and leak-free teardown.
 */

export interface SpeechAlternative {
  transcript?: string;
}

export interface SpeechResultItem {
  isFinal?: boolean;
  0?: SpeechAlternative;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechResultItem>;
}

export interface SpeechErrorEventLike {
  error?: string;
}

export interface SpeechRecognitionController {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionController;

export interface TranscriptInsertionResult {
  nextValue: string;
  nextCursor: number;
}

export interface CollectedSpeechChunks {
  finalText: string;
  interimText: string;
}

export interface AtMentionMatch {
  query: string;
  atIndex: number;
}

export interface VoiceDictationCallbacks {
  onRecordingChange: (isRecording: boolean) => void;
  onInterimTranscript: (interimText: string) => void;
  onFinalTranscript: (finalText: string) => void;
  onError: (message: string | null) => void;
  onSupportChange?: (supported: boolean) => void;
}

export interface VoiceDictationOptions {
  maxAutoRestarts?: number;
  lang?: string;
  getConstructor?: () => SpeechRecognitionConstructor | null;
  isSecureContext?: () => boolean;
}

export function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSecureSpeechContext(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    Boolean(window.isSecureContext) ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
  );
}

/**
 * Inserts raw, unfiltered speech text at the active cursor or selection range.
 * Only collapses outer whitespace and inserts natural boundary spaces so user
 * phrasing passes through verbatim.
 */
export function insertTranscriptAtCursor(
  currentValue: string,
  spokenSegment: string,
  selectionStart?: number | null,
  selectionEnd?: number | null
): TranscriptInsertionResult {
  const cleaned = spokenSegment.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    const cursor =
      typeof selectionStart === 'number'
        ? Math.max(0, Math.min(selectionStart, currentValue.length))
        : currentValue.length;
    return { nextValue: currentValue, nextCursor: cursor };
  }

  const safeStart =
    typeof selectionStart === 'number'
      ? Math.max(0, Math.min(selectionStart, currentValue.length))
      : currentValue.length;
  const safeEnd =
    typeof selectionEnd === 'number'
      ? Math.max(safeStart, Math.min(selectionEnd, currentValue.length))
      : safeStart;

  const before = currentValue.slice(0, safeStart);
  const after = currentValue.slice(safeEnd);

  const needsLeadingSpace =
    before.length > 0 && !/\s$/.test(before) && !/^[,.;:!?)]/.test(cleaned);
  const needsTrailingSpace =
    after.length > 0 && !/^\s/.test(after) && !/[,.;:!?-]$/.test(cleaned);

  const leading = needsLeadingSpace ? ' ' : '';
  const trailing = needsTrailingSpace ? ' ' : '';
  const nextValue = `${before}${leading}${cleaned}${trailing}${after}`;
  const nextCursor = before.length + leading.length + cleaned.length + trailing.length;

  return { nextValue, nextCursor };
}

/**
 * Extracts raw final and interim transcript streams from Web Speech API results
 * without censorship or rewriting.
 */
export function collectSpeechResults(event: SpeechRecognitionEventLike): CollectedSpeechChunks {
  let finalChunk = '';
  let interimChunk = '';
  const startIndex = Math.max(0, event.resultIndex || 0);

  for (let i = startIndex; i < event.results.length; i++) {
    const item = event.results[i];
    const raw = item?.[0]?.transcript ?? '';
    if (!raw) continue;
    if (item.isFinal) {
      finalChunk += raw;
    } else {
      interimChunk += raw;
    }
  }

  return {
    finalText: finalChunk.trim(),
    interimText: interimChunk.trim(),
  };
}

/**
 * Detects an active @file token immediately preceding the caret.
 */
export function detectAtMentionQuery(
  value: string,
  cursorPosition?: number | null
): AtMentionMatch | null {
  const cursor =
    typeof cursorPosition === 'number'
      ? Math.max(0, Math.min(cursorPosition, value.length))
      : value.length;
  const textBeforeCursor = value.slice(0, cursor);
  const atIndex = textBeforeCursor.lastIndexOf('@');

  if (atIndex === -1) return null;
  if (atIndex > 0 && !/\s/.test(textBeforeCursor[atIndex - 1])) return null;

  const query = textBeforeCursor.slice(atIndex + 1);
  if (/\s/.test(query)) return null;

  return {
    query: query.toLowerCase(),
    atIndex,
  };
}

/**
 * Splices a selected workspace file path into an @mention token cleanly.
 */
export function applyFileMentionAtCursor(
  value: string,
  filePath: string,
  cursorPosition?: number | null
): TranscriptInsertionResult {
  const cursor =
    typeof cursorPosition === 'number'
      ? Math.max(0, Math.min(cursorPosition, value.length))
      : value.length;
  const textBeforeCursor = value.slice(0, cursor);
  const textAfterCursor = value.slice(cursor);
  const atIndex = textBeforeCursor.lastIndexOf('@');

  if (atIndex !== -1) {
    const prefix = textBeforeCursor.slice(0, atIndex);
    const token = `@${filePath} `;
    const trimmedAfter = textAfterCursor.replace(/^\s+/, '');
    const nextValue = `${prefix}${token}${trimmedAfter}`;
    return {
      nextValue,
      nextCursor: prefix.length + token.length,
    };
  }

  const separator = value.length > 0 && !/\s$/.test(value) ? ' ' : '';
  const inserted = `${separator}@${filePath} `;
  return {
    nextValue: `${value}${inserted}`,
    nextCursor: value.length + inserted.length,
  };
}

export interface VoiceDictationSessionManager {
  isListening: () => boolean;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  destroy: () => void;
  getRestartCount: () => number;
}

export function createVoiceDictationController(
  callbacks: VoiceDictationCallbacks,
  options: VoiceDictationOptions = {}
): VoiceDictationSessionManager {
  const maxRestarts = Math.max(0, options.maxAutoRestarts ?? 3);
  const resolveCtor = options.getConstructor ?? getSpeechRecognitionCtor;
  const resolveSecure = options.isSecureContext ?? isSecureSpeechContext;

  let activeRec: SpeechRecognitionController | null = null;
  let shouldKeepListening = false;
  let restartCount = 0;
  let destroyed = false;
  let recording = false;

  const setRecordingState = (next: boolean) => {
    recording = next;
    callbacks.onRecordingChange(next);
  };

  const teardown = (mode: 'abort' | 'stop' = 'abort') => {
    const rec = activeRec;
    activeRec = null;
    if (!rec) return;

    rec.onstart = null;
    rec.onend = null;
    rec.onerror = null;
    rec.onresult = null;

    try {
      if (mode === 'abort') {
        rec.abort();
      } else {
        rec.stop();
      }
    } catch {
      // Ignore already-stopped SpeechRecognition state exceptions
    }
  };

  const attachAndStart = (Ctor: SpeechRecognitionConstructor) => {
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.lang =
      options.lang ??
      (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US');

    rec.onstart = () => {
      if (destroyed) return;
      restartCount = 0;
      callbacks.onError(null);
      setRecordingState(true);
    };

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      if (destroyed) return;
      const { finalText, interimText } = collectSpeechResults(event);
      callbacks.onInterimTranscript(interimText);
      if (finalText) {
        callbacks.onFinalTranscript(finalText);
      }
    };

    rec.onerror = (event: SpeechErrorEventLike) => {
      if (destroyed) return;
      const code = event?.error || 'unknown';

      if (code === 'aborted') {
        callbacks.onInterimTranscript('');
        if (!shouldKeepListening) {
          setRecordingState(false);
        }
        return;
      }

      if (code === 'no-speech' && shouldKeepListening) {
        callbacks.onInterimTranscript('');
        return;
      }

      shouldKeepListening = false;
      teardown('abort');
      callbacks.onInterimTranscript('');
      setRecordingState(false);

      if (code === 'not-allowed' || code === 'service-not-allowed') {
        callbacks.onError('Microphone permission denied. Allow mic access in browser settings.');
        return;
      }

      if (code === 'audio-capture') {
        callbacks.onError('No audio input device detected. Check your microphone.');
        return;
      }

      callbacks.onError(`Voice recognition error (${code}).`);
    };

    rec.onend = () => {
      if (destroyed) return;
      callbacks.onInterimTranscript('');

      if (shouldKeepListening && restartCount < maxRestarts) {
        restartCount += 1;
        try {
          attachAndStart(Ctor);
          return;
        } catch {
          // Fall through cleanly
        }
      }

      shouldKeepListening = false;
      activeRec = null;
      setRecordingState(false);
    };

    activeRec = rec;
    rec.start();
  };

  const start = () => {
    if (destroyed) return;
    callbacks.onError(null);

    const Ctor = resolveCtor();
    if (!Ctor) {
      callbacks.onSupportChange?.(false);
      setRecordingState(false);
      callbacks.onError('Web Speech API is not available in this browser.');
      return;
    }

    if (!resolveSecure()) {
      setRecordingState(false);
      callbacks.onError('Microphone speech capture requires HTTPS or localhost.');
      return;
    }

    teardown('abort');
    shouldKeepListening = true;
    restartCount = 0;

    try {
      attachAndStart(Ctor);
    } catch {
      shouldKeepListening = false;
      teardown('abort');
      callbacks.onInterimTranscript('');
      setRecordingState(false);
      callbacks.onError('Could not initialize speech recognition.');
    }
  };

  const stop = () => {
    shouldKeepListening = false;
    callbacks.onInterimTranscript('');
    setRecordingState(false);
    teardown('stop');
  };

  const toggle = () => {
    if (recording || shouldKeepListening) {
      stop();
    } else {
      start();
    }
  };

  const destroy = () => {
    destroyed = true;
    shouldKeepListening = false;
    recording = false;
    teardown('abort');
  };

  return {
    isListening: () => recording,
    start,
    stop,
    toggle,
    destroy,
    getRestartCount: () => restartCount,
  };
}
