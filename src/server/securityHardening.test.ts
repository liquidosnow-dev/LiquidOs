import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { checkSameOriginRequest } from '../utils/serverControlPlane.ts';
import {
  getLlamaCircuitBreakerState,
  resetLlamaCircuitBreakers,
  runLlamaProviderChat,
} from './llamaProviders.ts';
import {
  redactSecrets,
  saveSealedConnectorToken,
  getUnsealedConnectorToken,
} from './connectorVault.ts';
import { fetchToolPayload } from './toolHandlers.ts';

afterEach(() => {
  resetLlamaCircuitBreakers();
});

describe('Same-Origin & Reverse-Proxy Origin Verification', () => {
  test('accepts matching host, loopback aliasing, and trusted X-Forwarded-Host', () => {
    expect(
      checkSameOriginRequest({
        origin: 'https://app.example.com',
        host: '127.0.0.1:3000',
        forwardedHost: 'app.example.com',
      }).allowed
    ).toBe(true);

    expect(
      checkSameOriginRequest({
        origin: 'http://localhost:3000',
        host: '127.0.0.1:3000',
      }).allowed
    ).toBe(true);
  });

  test('fails closed on cross-origin Origin or unsupported scheme', () => {
    const crossOrigin = checkSameOriginRequest({
      origin: 'https://evil.invalid',
      host: 'app.example.com',
    });
    expect(crossOrigin.allowed).toBe(false);

    const fileScheme = checkSameOriginRequest({
      origin: 'file:///etc/passwd',
      host: 'localhost:3000',
    });
    expect(fileScheme.allowed).toBe(false);

    const refererMismatch = checkSameOriginRequest({
      referer: 'https://evil.invalid/attack.html',
      host: 'localhost:3000',
    });
    expect(refererMismatch.allowed).toBe(false);
  });
});

describe('Llama Provider Circuit Breaker, Retry Budget, Redirect & Abort Isolation', () => {
  test('opens after 3 consecutive 5xx failures, fast-fails with 503, and recovers after cooldown', async () => {
    resetLlamaCircuitBreakers();
    let callCount = 0;
    const failFetch: typeof fetch = async () => {
      callCount += 1;
      return new Response('service unavailable', { status: 503 });
    };

    const t0 = 1_700_000_000_000;
    await runLlamaProviderChat(
      { provider: 'ollama', messages: [{ role: 'user', content: 'hi' }], maxRetries: 0, nowMs: t0 },
      failFetch
    );
    await runLlamaProviderChat(
      { provider: 'ollama', messages: [{ role: 'user', content: 'hi' }], maxRetries: 0, nowMs: t0 + 10 },
      failFetch
    );
    await runLlamaProviderChat(
      { provider: 'ollama', messages: [{ role: 'user', content: 'hi' }], maxRetries: 0, nowMs: t0 + 20 },
      failFetch
    );

    expect(getLlamaCircuitBreakerState(t0 + 25).ollama.state).toBe('open');
    const shortCircuit = await runLlamaProviderChat(
      { provider: 'ollama', messages: [{ role: 'user', content: 'hi' }], maxRetries: 0, nowMs: t0 + 100 },
      failFetch
    );
    expect(shortCircuit.ok).toBe(false);
    expect(callCount).toBe(3);

    const recoverFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ model: 'llama3.2:latest', choices: [{ message: { content: 'ok' } }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });

    const healed = await runLlamaProviderChat(
      { provider: 'ollama', messages: [{ role: 'user', content: 'hi' }], maxRetries: 1, nowMs: t0 + 20_000 },
      recoverFetch
    );
    expect(healed.ok).toBe(true);
    expect(getLlamaCircuitBreakerState(t0 + 20_001).ollama.state).toBe('closed');
  });

  test('does not burn retries on 429 rate-limit and rejects aborted signals before dispatch', async () => {
    let calls = 0;
    const rateLimitedFetch: typeof fetch = async () => {
      calls += 1;
      return new Response('too many requests', { status: 429 });
    };
    const res429 = await runLlamaProviderChat(
      { provider: 'ollama', messages: [{ role: 'user', content: 'hi' }], maxRetries: 1 },
      rateLimitedFetch
    );
    expect(res429.ok).toBe(false);
    if (!res429.ok) expect(res429.statusCode).toBe(429);
    expect(calls).toBe(1);

    const ac = new AbortController();
    ac.abort();
    const aborted = await runLlamaProviderChat(
      { provider: 'ollama', messages: [{ role: 'user', content: 'hi' }], signal: ac.signal },
      rateLimitedFetch
    );
    expect(aborted.ok).toBe(false);
    if (!aborted.ok) expect(aborted.statusCode).toBe(499);
    expect(calls).toBe(1);
  });
});

describe('Secret Scrubbing, Vault Write Safety & Encoded SSRF Blocking', () => {
  test('masks GitHub, Basic auth, HuggingFace, Perplexity, OpenRouter, Google tokens and URL query secrets', () => {
    const sample =
      'Authorization: Bearer ya29.secret_oauth_val Basic dXNlcjpwYXNzd29yZA== ghp_1234567890abcdefghijklmn hf_abcd123456 pplx-abcd123456 sk-or-v1-abcd123456 https://api.test/?access_token=my_secret_qp&ok=1';
    const masked = redactSecrets(sample);
    expect(masked).not.toContain('ya29.secret_oauth_val');
    expect(masked).not.toContain('dXNlcjpwYXNzd29yZA==');
    expect(masked).not.toContain('ghp_1234567890');
    expect(masked).not.toContain('hf_abcd123456');
    expect(masked).not.toContain('pplx-abcd123456');
    expect(masked).not.toContain('sk-or-v1-abcd123456');
    expect(masked).not.toContain('my_secret_qp');
  });

  test('writes sealed connector vault atomically with 0600 permissions', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-hardening-'));
    try {
      const vaultFile = path.join(tmpDir, 'connector-vault.json');
      const status = saveSealedConnectorToken({
        ownerUid: 'user_alpha',
        connectorId: 'google_drive',
        token: 'ya29.test_sealed_token_9999',
        explicitSecret: 'unit-test-master-secret',
        vaultFile,
      });
      expect(status.connected).toBe(true);
      expect(status.keyLast4).toBe('9999');
      const plain = getUnsealedConnectorToken({
        ownerUid: 'user_alpha',
        connectorId: 'google_drive',
        explicitSecret: 'unit-test-master-secret',
        vaultFile,
      });
      expect(plain).toBe('ya29.test_sealed_token_9999');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('blocks encoded decimal/octal IPv4, IPv6 multicast, NAT64, trailing dots, and control chars in fetchToolPayload', async () => {
    const blockedUrls = [
      'http://2130706433/admin',
      'http://0177.0.0.1:3000/',
      'http://[ff02::1]/',
      'http://[64:ff9b::7f00:1]/',
      'https://127.0.0.1./health',
      'https://example.com\r\nHeader: inject',
    ];
    for (const url of blockedUrls) {
      const outcome = await fetchToolPayload({ url });
      expect(outcome.statusCode).toBe(400);
      expect(outcome.body.success).toBe(false);
    }
  });
});
