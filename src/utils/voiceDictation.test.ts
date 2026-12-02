import { describe, expect, test } from 'vitest';
import {
  applyFileMentionAtCursor,
  collectSpeechResults,
  createVoiceDictationController,
  detectAtMentionQuery,
  insertTranscriptAtCursor,
  type SpeechRecognitionController,
  type SpeechRecognitionEventLike,
} from './voiceDictation';

class MockSpeechRecognition implements SpeechRecognitionController {
  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error?: string }) => void) | null = null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null = null;

  started = false;
  stopped = false;
  aborted = false;

  start() {
    this.started = true;
    this.onstart?.();
  }

  stop() {
    this.stopped = true;
    this.onend?.();
  }

  abort() {
    this.aborted = true;
    this.onerror?.({ error: 'aborted' });
    this.onend?.();
  }
}

describe('voiceDictation (unfiltered peripherals & bounded Web Speech lifecycle)', () => {
  test('insertTranscriptAtCursor splices raw unfiltered phrasing at arbitrary caret & selection', () => {
    const first = insertTranscriptAtCursor('', 'ship the damn telemetry fix now');
    expect(first.nextValue).toBe('ship the damn telemetry fix now');
    expect(first.nextCursor).toBe('ship the damn telemetry fix now'.length);

    // Mid-sentence insertion preserves surrounding words and adds natural spaces
    const mid = insertTranscriptAtCursor('Refactor @src/App.tsx immediately', 'with zero lag', 21, 21);
    expect(mid.nextValue).toBe('Refactor @src/App.tsx with zero lag immediately');

    // Selection replacement + punctuation attachment without extra space before comma
    const punct = insertTranscriptAtCursor('Build UI fast', ', no bullshit.', 13, 13);
    expect(punct.nextValue).toBe('Build UI fast, no bullshit.');
  });

  test('collectSpeechResults separates final and live interim chunks verbatim', () => {
    const event: SpeechRecognitionEventLike = {
      resultIndex: 1,
      results: {
        length: 3,
        0: { isFinal: true, 0: { transcript: 'already processed' } },
        1: { isFinal: true, 0: { transcript: 'wire @src/App.tsx' } },
        2: { isFinal: false, 0: { transcript: 'with raw audio' } },
      },
    };

    const chunks = collectSpeechResults(event);
    expect(chunks.finalText).toBe('wire @src/App.tsx');
    expect(chunks.interimText).toBe('with raw audio');
  });

  test('detectAtMentionQuery and applyFileMentionAtCursor preserve surrounding text cleanly', () => {
    const prompt = 'Update @src/comp and check tests';
    const match = detectAtMentionQuery(prompt, 'Update @src/comp'.length);
    expect(match).toEqual({ query: 'src/comp', atIndex: 7 });

    const applied = applyFileMentionAtCursor(prompt, 'src/components/ChatStream.tsx', 16);
    expect(applied.nextValue).toBe('Update @src/components/ChatStream.tsx and check tests');
    expect(applied.nextCursor).toBe('Update @src/components/ChatStream.tsx '.length);

    // Non-whitespace prefix like email should not trigger @ file picker
    expect(detectAtMentionQuery('test@liquidos', 13)).toBeNull();
  });

  test('createVoiceDictationController handles bounded auto-restarts up to maxAutoRestarts=3', () => {
    const instances: MockSpeechRecognition[] = [];
    const states: boolean[] = [];
    const finals: string[] = [];
    const interims: string[] = [];
    const errors: Array<string | null> = [];

    class HarnessRec extends MockSpeechRecognition {
      constructor() {
        super();
        instances.push(this);
      }
    }

    const controller = createVoiceDictationController(
      {
        onRecordingChange: (v) => states.push(v),
        onInterimTranscript: (t) => interims.push(t),
        onFinalTranscript: (t) => finals.push(t),
        onError: (e) => errors.push(e),
      },
      {
        getConstructor: () => HarnessRec,
        isSecureContext: () => true,
        maxAutoRestarts: 3,
      }
    );

    controller.start();
    expect(controller.isListening()).toBe(true);
    expect(instances).toHaveLength(1);
    expect(instances[0].continuous).toBe(true);
    expect(instances[0].interimResults).toBe(true);

    // Emit interim + final speech
    instances[0].onresult?.({
      resultIndex: 0,
      results: {
        length: 2,
        0: { isFinal: true, 0: { transcript: 'raw intent chunk' } },
        1: { isFinal: false, 0: { transcript: 'listening live' } },
      },
    });
    expect(finals).toEqual(['raw intent chunk']);
    expect(interims.at(-1)).toBe('listening live');

    // Simulate consecutive immediate drops (no onstart fired) hitting maxAutoRestarts=3 cap
    class DroppingRec extends MockSpeechRecognition {
      override start() {
        this.started = true;
        // Deliberately omit onstart to simulate instant drop-before-ready loop
      }
    }
    const dropInstances: DroppingRec[] = [];
    class TrackedDroppingRec extends DroppingRec {
      constructor() {
        super();
        dropInstances.push(this);
      }
    }
    const capped = createVoiceDictationController(
      {
        onRecordingChange: (v) => states.push(v),
        onInterimTranscript: () => {},
        onFinalTranscript: () => {},
        onError: () => {},
      },
      {
        getConstructor: () => TrackedDroppingRec,
        isSecureContext: () => true,
        maxAutoRestarts: 3,
      }
    );
    capped.start();
    dropInstances[0].onend?.(); // restart #1
    dropInstances[1].onend?.(); // restart #2
    dropInstances[2].onend?.(); // restart #3
    dropInstances[3].onend?.(); // exceeds cap of 3 -> stops cleanly
    expect(dropInstances).toHaveLength(4);
    expect(capped.getRestartCount()).toBe(3);
    expect(capped.isListening()).toBe(false);

    controller.destroy();
    expect(controller.isListening()).toBe(false);
    expect(states.at(-1)).toBe(false);
  });

  test('createVoiceDictationController fails closed without mock fallback when unsupported, insecure, or denied', () => {
    const errors: Array<string | null> = [];
    const finals: string[] = [];
    let supportedFlag = true;

    const unsupported = createVoiceDictationController(
      {
        onRecordingChange: () => {},
        onInterimTranscript: () => {},
        onFinalTranscript: (t) => finals.push(t),
        onError: (e) => errors.push(e),
        onSupportChange: (s) => {
          supportedFlag = s;
        },
      },
      {
        getConstructor: () => null,
        isSecureContext: () => true,
      }
    );

    unsupported.start();
    expect(supportedFlag).toBe(false);
    expect(finals).toEqual([]);
    expect(errors.at(-1)).toMatch(/Web Speech API is not available/i);

    // Permission denied handling
    const deniedInstances: MockSpeechRecognition[] = [];
    class DeniedRec extends MockSpeechRecognition {
      constructor() {
        super();
        deniedInstances.push(this);
      }
    }

    const denied = createVoiceDictationController(
      {
        onRecordingChange: () => {},
        onInterimTranscript: () => {},
        onFinalTranscript: () => {},
        onError: (e) => errors.push(e),
      },
      {
        getConstructor: () => DeniedRec,
        isSecureContext: () => true,
      }
    );

    denied.start();
    deniedInstances[0].onerror?.({ error: 'not-allowed' });
    expect(denied.isListening()).toBe(false);
    expect(errors.at(-1)).toMatch(/permission denied/i);

    // Insecure origin rejection
    const insecure = createVoiceDictationController(
      {
        onRecordingChange: () => {},
        onInterimTranscript: () => {},
        onFinalTranscript: () => {},
        onError: (e) => errors.push(e),
      },
      {
        getConstructor: () => DeniedRec,
        isSecureContext: () => false,
      }
    );
    insecure.start();
    expect(errors.at(-1)).toMatch(/HTTPS or localhost/i);
  });
});
