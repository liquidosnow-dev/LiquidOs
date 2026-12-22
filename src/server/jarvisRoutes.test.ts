import express from 'express';
import http from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { JARVIS_DEFAULT_MODEL } from '../utils/jarvisEngine.ts';
import { resetLlamaCircuitBreakers } from './llamaProviders.ts';
import { registerJarvisRoutes } from './jarvisRoutes.ts';

async function withServer(
  app: express.Express,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('jarvisRoutes', () => {
  afterEach(() => {
    resetLlamaCircuitBreakers();
  });

  it('reports local Ollama online status and pulled models via GET /api/jarvis/status', async () => {
    const app = express();
    app.use(express.json());
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith('/api/tags')) {
        return new Response(
          JSON.stringify({ models: [{ name: JARVIS_DEFAULT_MODEL }] }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('', { status: 404 });
    };

    registerJarvisRoutes(app, {
      fetchFn: mockFetch,
      probeBinaries: () => ({
        ollama: true,
        ffmpeg: true,
        python3: true,
        whisper: false,
        fasterWhisper: true,
        piper: false,
        espeakNg: true,
      }),
    });

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/jarvis/status`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.ok).toBe(true);
      expect(body.sourceVideo.videoId).toBe('fs-kV-fXDc4');
      expect(body.status.ollamaReachable).toBe(true);
      expect(body.status.modelInstalled).toBe(true);
      expect(body.status.binaries.fasterWhisper).toBe(true);
    });
  });

  it('returns 400 when rejecting a non-loopback Ollama endpoint', async () => {
    const app = express();
    app.use(express.json());
    registerJarvisRoutes(app, {
      fetchFn: async () => new Response('', { status: 500 }),
    });

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/jarvis/critique`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode: 'general',
          prompt: 'Critique my plan',
          localBaseUrl: 'https://evil.example.com',
        }),
      });
      expect(res.status).toBe(400);
      const body = (await res.json()) as any;
      expect(body.code).toBe('ERR_NON_LOOPBACK_ENDPOINT');
    });
  });

  it('blocks internal/loopback website roast URLs with 400', async () => {
    const app = express();
    app.use(express.json());
    registerJarvisRoutes(app, {
      fetchFn: async () => new Response('', { status: 500 }),
    });

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/jarvis/critique`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode: 'website_roast',
          url: 'http://127.0.0.1:11434/api/tags',
        }),
      });
      expect(res.status).toBe(400);
      const body = (await res.json()) as any;
      expect(body.code).toBe('ERR_URL_BLOCKED');
    });
  });

  it('returns honest 503 OLLAMA_OFFLINE with extracted website digest when Ollama is unreachable', async () => {
    const app = express();
    app.use(express.json());
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url === 'https://acme.example/') {
        return new Response(
          '<html><head><title>Acme</title></head><body><h1>Fast App</h1><button>Get Started</button></body></html>',
          { status: 200, headers: { 'content-type': 'text/html' } }
        );
      }
      throw new Error('ECONNREFUSED 127.0.0.1:11434');
    };

    registerJarvisRoutes(app, {
      fetchFn: mockFetch,
      lookupFn: (async () => [{ address: '93.184.216.34', family: 4 }]) as any,
    });

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/jarvis/critique`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode: 'website_roast',
          url: 'https://acme.example/',
          prompt: 'Check the hero clarity.',
        }),
      });
      expect(res.status).toBe(503);
      const body = (await res.json()) as any;
      expect(body.ok).toBe(false);
      expect(body.code).toBe('OLLAMA_OFFLINE');
      expect(body.websiteDigest?.title).toBe('Acme');
      expect(body.websiteDigest?.h1s).toEqual(['Fast App']);
      expect(body.websiteDigest?.ctaTexts).toEqual(['Get Started']);
      expect(body.setupCommands?.pullModel).toContain(JARVIS_DEFAULT_MODEL);
    });
  });

  it('executes full website roast critique against reachable local Ollama', async () => {
    const app = express();
    app.use(express.json());
    let capturedBody: any = null;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url === 'https://acme.example/') {
        return new Response(
          '<html><head><title>Acme</title></head><body><h1>Build Anything</h1><button>Join Free</button></body></html>',
          { status: 200, headers: { 'content-type': 'text/html' } }
        );
      }
      if (url.endsWith('/v1/chat/completions')) {
        capturedBody = JSON.parse(String(init?.body || '{}'));
        return new Response(
          JSON.stringify({
            model: JARVIS_DEFAULT_MODEL,
            choices: [
              {
                message: {
                  content: 'Verdict: "Build Anything" is vague. Name the buyer and the outcome.',
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response('', { status: 404 });
    };

    registerJarvisRoutes(app, {
      fetchFn: mockFetch,
      lookupFn: (async () => [{ address: '93.184.216.34', family: 4 }]) as any,
    });

    await withServer(app, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/jarvis/critique`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode: 'website_roast',
          url: 'https://acme.example/',
        }),
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as any;
      expect(body.ok).toBe(true);
      expect(body.zeroCostMode).toBe(true);
      expect(body.model).toBe(JARVIS_DEFAULT_MODEL);
      expect(body.text).toContain('vague');
      expect(capturedBody?.model).toBe(JARVIS_DEFAULT_MODEL);
      expect(capturedBody?.messages?.[0]?.role).toBe('system');
      expect(capturedBody?.messages?.[1]?.content).toContain('Build Anything');
    });
  });
});
