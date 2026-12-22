import { describe, expect, it } from 'vitest';
import {
  assertLocalLoopbackUrl,
  getLlamaProvidersStatus,
  resolveLocalEndpoint,
  runLlamaProviderChat,
} from './llamaProviders';

describe('llamaProviders SSRF guard & fail-closed inference', () => {
  it('allows only loopback URLs for Ollama / LM Studio and blocks SSRF targets', () => {
    expect(assertLocalLoopbackUrl('http://127.0.0.1:11434/')).toBe('http://127.0.0.1:11434');
    expect(assertLocalLoopbackUrl('http://localhost:1234')).toBe('http://localhost:1234');

    expect(() => assertLocalLoopbackUrl('http://169.254.169.254/latest/meta-data/')).toThrow();
    expect(() => assertLocalLoopbackUrl('http://10.0.0.5:11434')).toThrow();
    expect(() => assertLocalLoopbackUrl('file:///etc/passwd')).toThrow();
    expect(() => assertLocalLoopbackUrl('http://user:pass@127.0.0.1:11434')).toThrow();
  });

  it('fails closed when OpenRouter or Hugging Face API keys are missing', async () => {
    const prevOr = process.env.OPENROUTER_API_KEY;
    const prevHf = process.env.HUGGINGFACE_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.HUGGINGFACE_API_KEY;

    try {
      const orRes = await runLlamaProviderChat({
        provider: 'openrouter',
        messages: [{ role: 'user', content: 'hi' }],
      });
      expect(orRes.ok).toBe(false);
      if (!orRes.ok) expect(orRes.statusCode).toBe(401);

      const hfRes = await runLlamaProviderChat({
        provider: 'huggingface',
        messages: [{ role: 'user', content: 'hi' }],
      });
      expect(hfRes.ok).toBe(false);
      if (!hfRes.ok) expect(hfRes.statusCode).toBe(401);
    } finally {
      if (prevOr !== undefined) process.env.OPENROUTER_API_KEY = prevOr;
      if (prevHf !== undefined) process.env.HUGGINGFACE_API_KEY = prevHf;
    }
  });

  it('blocks non-loopback localBaseUrl overrides in ollama chat and completes cleanly against mocked loopback', async () => {
    const ssrfRes = await runLlamaProviderChat({
      provider: 'ollama',
      localBaseUrl: 'http://192.168.1.50:11434',
      messages: [{ role: 'user', content: 'test' }],
    });
    expect(ssrfRes.ok).toBe(false);
    if (!ssrfRes.ok) expect(ssrfRes.statusCode).toBe(400);

    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          model: 'llama3.2:latest',
          choices: [{ message: { content: 'Loopback OK' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    const okRes = await runLlamaProviderChat(
      {
        provider: 'ollama',
        messages: [{ role: 'user', content: 'ping' }],
      },
      mockFetch
    );
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.text).toBe('Loopback OK');
    }

    const statuses = await getLlamaProvidersStatus(async () => new Response('', { status: 404 }));
    expect(statuses.map((s) => s.provider)).toEqual(['openrouter', 'huggingface', 'ollama']);
  });

  it('ignores unparseable placeholder strings in OLLAMA_BASE_URL while still rejecting explicit bad overrides', () => {
    const prevOllama = process.env.OLLAMA_BASE_URL;
    const prevLm = process.env.LM_STUDIO_BASE_URL;
    process.env.OLLAMA_BASE_URL = 'NOT_A_URL_PLACEHOLDER';
    process.env.LM_STUDIO_BASE_URL = 'ALSO_NOT_A_URL';
    try {
      expect(resolveLocalEndpoint()).toBe('http://127.0.0.1:11434');
      expect(() => resolveLocalEndpoint('NOT_A_URL_OVERRIDE')).toThrow();
      process.env.OLLAMA_BASE_URL = 'https://evil.example.com';
      expect(() => resolveLocalEndpoint()).toThrow();
    } finally {
      if (prevOllama === undefined) delete process.env.OLLAMA_BASE_URL;
      else process.env.OLLAMA_BASE_URL = prevOllama;
      if (prevLm === undefined) delete process.env.LM_STUDIO_BASE_URL;
      else process.env.LM_STUDIO_BASE_URL = prevLm;
    }
  });
});
