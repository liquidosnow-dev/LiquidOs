import { describe, expect, it } from 'vitest';
import {
  BRUTAL_TRUTH_MODES,
  JARVIS_DEFAULT_MODEL,
  JARVIS_SOURCE_VIDEO,
  buildBrutalTruthSystemPrompt,
  buildJarvisUserPrompt,
  evaluateLocalJarvisSteps,
  extractWebsiteDigest,
  type JarvisStatusSnapshot,
} from './jarvisEngine';

describe('jarvisEngine', () => {
  it('captures verified YouTube metadata and zero-cost defaults', () => {
    expect(JARVIS_SOURCE_VIDEO.videoId).toBe('fs-kV-fXDc4');
    expect(JARVIS_SOURCE_VIDEO.author).toBe('AI Profit Boardroom');
    expect(JARVIS_DEFAULT_MODEL).toBe('huihui_ai/qwen3-abliterated:8b');
  });

  it('builds distinct Brutal Truth system prompts for every mode', () => {
    for (const mode of Object.keys(BRUTAL_TRUTH_MODES) as Array<keyof typeof BRUTAL_TRUTH_MODES>) {
      const prompt = buildBrutalTruthSystemPrompt(mode);
      expect(prompt.length).toBeGreaterThan(80);
      expect(prompt).toContain('Brutal Truth Engine');
    }
  });

  it('extracts structured website signals while stripping scripts, styles, and comments', () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Acme &amp; Co</title>
          <meta name="description" content="Ship faster without guesswork." />
          <style>.hidden{display:none}</style>
          <script>window.evil = "SECRET_SCRIPT_TOKEN";</script>
        </head>
        <body>
          <!-- internal comment -->
          <h1>Build Better Offers</h1>
          <h2>Stop Wasting Ad Spend</h2>
          <p>This landing page explains how our product saves teams hours every week.</p>
          <button>Start Free Trial</button>
          <a href="/demo">Book Demo</a>
        </body>
      </html>
    `;

    const digest = extractWebsiteDigest(html, 'https://acme.example');
    expect(digest.title).toBe('Acme & Co');
    expect(digest.metaDescription).toBe('Ship faster without guesswork.');
    expect(digest.h1s).toEqual(['Build Better Offers']);
    expect(digest.h2s).toEqual(['Stop Wasting Ad Spend']);
    expect(digest.ctaTexts).toContain('Start Free Trial');
    expect(digest.ctaTexts).toContain('Book Demo');
    expect(digest.bodyExcerpt).not.toContain('SECRET_SCRIPT_TOKEN');
    expect(digest.bodyExcerpt).not.toContain('internal comment');
    expect(digest.bodyExcerpt).not.toContain('.hidden');
    expect(digest.signals.hasTitle).toBe(true);
    expect(digest.signals.hasH1).toBe(true);
    expect(digest.signals.hasCta).toBe(true);
    expect(digest.signals.isThinContent).toBe(true);
  });

  it('handles plain text input without losing words', () => {
    const digest = extractWebsiteDigest('Simple plain text offer copy.', 'https://plain.example');
    expect(digest.title).toBe('');
    expect(digest.h1s).toEqual([]);
    expect(digest.wordCount).toBe(5);
    expect(digest.bodyExcerpt).toBe('Simple plain text offer copy.');
  });

  it('formats website digest into the user prompt cleanly', () => {
    const digest = extractWebsiteDigest('<h1>Headline</h1><button>Buy Now</button>', 'https://shop.example');
    const prompt = buildJarvisUserPrompt({
      mode: 'website_roast',
      prompt: 'Focus on mobile buyers.',
      websiteDigest: digest,
    });
    expect(prompt).toContain('Target URL: https://shop.example');
    expect(prompt).toContain('H1 headings: Headline');
    expect(prompt).toContain('Detected CTAs: Buy Now');
    expect(prompt).toContain('Focus on mobile buyers.');
  });

  it('evaluates 6-step pipeline readiness accurately for offline and online Ollama states', () => {
    const offlineStatus: JarvisStatusSnapshot = {
      zeroCostMode: true,
      ollamaEndpoint: 'http://127.0.0.1:11434',
      ollamaReachable: false,
      pulledModels: [],
      recommendedModel: JARVIS_DEFAULT_MODEL,
      modelInstalled: false,
      binaries: {
        ollama: false,
        ffmpeg: true,
        python3: true,
        whisper: false,
        fasterWhisper: false,
        piper: false,
        espeakNg: false,
      },
      note: 'Offline',
      setupCommands: {
        serveOllama: 'ollama serve',
        pullModel: `ollama pull ${JARVIS_DEFAULT_MODEL}`,
        setupScript: 'bash scripts/jarvis/setup_local_jarvis.sh',
        voiceLoopCheck: 'python3 scripts/jarvis/jarvis_voice_loop.py --check',
        voiceLoopText: 'python3 scripts/jarvis/jarvis_voice_loop.py --mode website_roast --url https://example.com --speak',
      },
    };

    const offlineSteps = evaluateLocalJarvisSteps(offlineStatus, {
      speechRecognitionSupported: true,
      speechSynthesisSupported: true,
    });
    expect(offlineSteps).toHaveLength(6);
    expect(offlineSteps[0].state).toBe('action_needed');
    expect(offlineSteps[1].state).toBe('action_needed');
    expect(offlineSteps[2].state).toBe('browser_local');
    expect(offlineSteps[5].state).toBe('browser_local');

    const onlineStatus: JarvisStatusSnapshot = {
      ...offlineStatus,
      ollamaReachable: true,
      pulledModels: [JARVIS_DEFAULT_MODEL],
      modelInstalled: true,
    };
    const onlineSteps = evaluateLocalJarvisSteps(onlineStatus, {
      speechRecognitionSupported: true,
      speechSynthesisSupported: true,
    });
    expect(onlineSteps[0].state).toBe('ready');
    expect(onlineSteps[1].state).toBe('ready');
  });
});
