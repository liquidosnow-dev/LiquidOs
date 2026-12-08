import { describe, it, expect } from 'vitest';
import { fetchWithRetry } from './resilience';

describe('Bounded Fetch Retry & Backoff Resilience (T28)', () => {
  it('retries transient 503 responses and succeeds within retry budget', async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls += 1;
      if (calls < 3) {
        return new Response('unavailable', { status: 503 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };

    const { response, attempts } = await fetchWithRetry({
      url: 'https://example.invalid/probe',
      maxRetries: 3,
      baseDelayMs: 10,
      fetchFn: mockFetch,
    });
    expect(response.status).toBe(200);
    expect(attempts).toBe(3);
  });

  it('does not retry non-retryable 400 client errors (fail-fast)', async () => {
    let calls = 0;
    const mockFetch: typeof fetch = async () => {
      calls += 1;
      return new Response('bad request', { status: 400 });
    };

    const { response, attempts } = await fetchWithRetry({
      url: 'https://example.invalid/bad',
      maxRetries: 3,
      baseDelayMs: 10,
      fetchFn: mockFetch,
    });
    expect(response.status).toBe(400);
    expect(attempts).toBe(1);
    expect(calls).toBe(1);
  });

  it('aborts immediately without extra retries when AbortSignal cancels request', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      fetchWithRetry({
        url: 'https://example.invalid/cancelled',
        signal: controller.signal,
        fetchFn: async () => new Response('ok', { status: 200 }),
      })
    ).rejects.toThrow(/aborted/i);
  });
});
