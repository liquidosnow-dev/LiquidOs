import { describe, expect, it } from 'vitest';
import {
  assertSafePublicHttpUrl,
  executeToolPayload,
  fetchToolPayload,
  isBlockedPrivateOrLoopbackIp,
  redactSensitiveText,
} from './toolHandlers';
import {
  ExecuteToolSchema,
  FetchToolSchema,
  TANSTACK_TOOL_ROUTES,
  executeToolServerFn,
  fetchToolServerFn,
} from './toolFunctions';

describe('TanStack Start tool functions & hardened sandbox handlers', () => {
  it('exports TanStack Start POST server functions for execute and fetch routes', () => {
    expect(TANSTACK_TOOL_ROUTES.execute).toBe('/api/tools/execute');
    expect(TANSTACK_TOOL_ROUTES.fetch).toBe('/api/tools/fetch');
    expect(executeToolServerFn).toBeDefined();
    expect(fetchToolServerFn).toBeDefined();
    expect(ExecuteToolSchema.parse({ code: 'return 1 + 1;' })).toEqual({
      code: 'return 1 + 1;',
      language: 'javascript',
    });
    expect(FetchToolSchema.parse({ url: 'https://example.com' })).toEqual({
      url: 'https://example.com',
    });
  });

  it('executes JavaScript inside isolated node:vm and captures logs without process/env leakage', async () => {
    const res = await executeToolPayload({
      language: 'javascript',
      code: 'console.log("hello sandbox"); return 21 * 2;',
    });
    expect(res.success).toBe(true);
    expect(res.runtime).toBe('node:vm');
    expect(res.result).toBe('42');
    expect(res.logs).toEqual(['hello sandbox']);

    const escapeAttempt = await executeToolPayload({
      language: 'javascript',
      code: 'return typeof process;',
    });
    expect(escapeAttempt.success).toBe(true);
    expect(escapeAttempt.result).toBe('undefined');
  });

  it('terminates runaway infinite loops inside node:vm and rejects >64KB payloads fail-closed', async () => {
    const loopRes = await executeToolPayload({
      language: 'javascript',
      code: 'while (true) {}',
    });
    expect(loopRes.success).toBe(false);
    expect(loopRes.error?.toLowerCase()).toMatch(/timed out|script execution/i);

    const huge = await executeToolPayload({
      language: 'javascript',
      code: 'a'.repeat(64 * 1024 + 5),
    });
    expect(huge.success).toBe(false);
    expect(huge.error).toContain('sandbox limit');
  });

  it('evaluates math expressions safely and blocks arbitrary JS injection in math mode', async () => {
    const ok = await executeToolPayload({ language: 'math', code: '(2 ^ 5) + 10 / 2' });
    expect(ok.success).toBe(true);
    expect(ok.runtime).toBe('math-vm');
    expect(ok.result).toBe(37);

    const injected = await executeToolPayload({
      language: 'math',
      code: 'process.exit(1)',
    });
    expect(injected.success).toBe(false);
    expect(injected.error).toContain('disallowed characters');
  });

  it('executes isolated Python 3 (-I) subprocesses and scrubs sensitive credentials from output', async () => {
    const pyRes = await executeToolPayload({
      language: 'python',
      code: 'print(sum(range(1, 6)))',
    });
    expect(pyRes.success).toBe(true);
    expect(pyRes.runtime).toBe('python3');
    expect(pyRes.result).toBe('15');

    const redacted = redactSensitiveText(
      'Authorization: Bearer secret_token_abc123 AIzaSyFakeLeakKey1234567890 sk-proj-supersecret123456'
    );
    expect(redacted).not.toContain('secret_token_abc123');
    expect(redacted).not.toContain('AIzaSyFakeLeakKey1234567890');
    expect(redacted).not.toContain('sk-proj-supersecret123456');
    expect(redacted).toContain('[REDACTED_SECRET]');

    const scrubbedSandbox = await executeToolPayload({
      language: 'javascript',
      code: 'console.log("Bearer abcdefghijklmnop"); return "AIzaSyFakeLeakKey1234567890";',
    });
    expect(scrubbedSandbox.result).toBe('[REDACTED_SECRET]');
    expect(scrubbedSandbox.logs[0]).toBe('[REDACTED_SECRET]');
  });

  it('blocks private/loopback IPs, metadata endpoints, embedded credentials, non-HTTP schemes, and SSRF DNS/redirect hops fail-closed', async () => {
    expect(isBlockedPrivateOrLoopbackIp('127.0.0.1')).toBe(true);
    expect(isBlockedPrivateOrLoopbackIp('169.254.169.254')).toBe(true);
    expect(isBlockedPrivateOrLoopbackIp('10.0.0.1')).toBe(true);
    expect(isBlockedPrivateOrLoopbackIp('172.16.5.4')).toBe(true);
    expect(isBlockedPrivateOrLoopbackIp('192.168.1.1')).toBe(true);
    expect(isBlockedPrivateOrLoopbackIp('::1')).toBe(true);
    expect(isBlockedPrivateOrLoopbackIp('::ffff:127.0.0.1')).toBe(true);
    expect(isBlockedPrivateOrLoopbackIp('::ffff:7f00:1')).toBe(true);
    expect(isBlockedPrivateOrLoopbackIp('93.184.216.34')).toBe(false);

    const blockedUrls = [
      'http://127.0.0.1:3000/api/health',
      'http://169.254.169.254/latest/meta-data/',
      'http://[::1]:3000/api/health',
      'http://[::ffff:127.0.0.1]:3000/api/health',
      'http://[::ffff:a9fe:a9fe]/latest/meta-data/',
      'http://localhost:8080/admin',
      'http://metadata.google.internal/computeMetadata/v1/',
      'file:///etc/passwd',
      'https://user:pass@example.com/',
    ];

    for (const url of blockedUrls) {
      const outcome = await fetchToolPayload({ url });
      expect(outcome.statusCode).toBe(400);
      expect(outcome.body.success).toBe(false);
    }

    await expect(
      assertSafePublicHttpUrl('https://rebind.example.com', (async () => [
        { address: '127.0.0.1', family: 4 },
      ]) as any)
    ).rejects.toThrow(/private\/loopback/);

    // Verify redirect-hop SSRF re-validation rejects 302 -> http://127.0.0.1
    const redirectOutcome = await fetchToolPayload(
      { url: 'https://93.184.216.34/start' },
      {
        lookupFn: (async () => [{ address: '93.184.216.34', family: 4 }]) as any,
        fetchImpl: async () =>
          new Response(null, {
            status: 302,
            headers: { location: 'http://127.0.0.1:17373/secret' },
          }),
      }
    );
    expect(redirectOutcome.statusCode).toBe(400);
    expect(redirectOutcome.body.success).toBe(false);
    expect(redirectOutcome.body.error).toContain('Blocked');

    // Verify safe public JSON fetch succeeds cleanly
    const publicOutcome = await fetchToolPayload(
      { url: 'https://93.184.216.34/status.json' },
      {
        lookupFn: (async () => [{ address: '93.184.216.34', family: 4 }]) as any,
        fetchImpl: async () =>
          new Response(JSON.stringify({ ok: true, region: 'us-west1' }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      }
    );
    expect(publicOutcome.statusCode).toBe(200);
    expect(publicOutcome.body.success).toBe(true);
    expect(publicOutcome.body.data).toEqual({ ok: true, region: 'us-west1' });
  });
});
