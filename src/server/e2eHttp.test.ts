import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  securityHeadersMiddleware,
  createRateLimitMiddleware,
  requestTelemetryAndLoggingMiddleware,
  getOperationalMetrics,
  resetServerMetrics,
} from './securityMiddleware';
import {
  validateJsonBody,
  osDbQueryRequestSchema,
  verifyReceiptSchema,
} from './requestSchemas';
import {
  apiNotFoundHandler,
  apiErrorHandler,
  resetTrackedErrorCount,
} from './errorMiddleware';
import {
  checkSameOriginRequest,
  createAuthoritativeControlPlaneEngine,
  verifyReceiptWithKeyring,
} from '../utils/serverControlPlane';

describe('Express End-to-End Security, Validation & Auth HTTP Tests (T15, T16, T18, T19, T20)', () => {
  const tmpDirs: string[] = [];

  beforeEach(() => {
    resetServerMetrics();
    resetTrackedErrorCount();
  });

  afterEach(() => {
    for (const dir of tmpDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  async function withApp(
    opts: { maxRequests?: number },
    fn: (baseUrl: string, engine: ReturnType<typeof createAuthoritativeControlPlaneEngine>) => Promise<void>
  ): Promise<void> {
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'liquidos-e2e-'));
    tmpDirs.push(stateDir);
    const engine = createAuthoritativeControlPlaneEngine({
      initialActive: true,
      stateDir,
      workspaceId: 'ws-e2e',
    });

    const app = express();
    app.use(securityHeadersMiddleware);
    app.use(express.json({ limit: '1mb' }));
    app.use('/api', createRateLimitMiddleware({ maxRequests: opts.maxRequests ?? 20, windowMs: 60_000 }));
    app.use('/api', requestTelemetryAndLoggingMiddleware);

    app.get('/api/health', (_req, res) => {
      res.json({ status: 'ok' });
    });

    app.get('/api/metrics', (_req, res) => {
      res.json({ ok: true, metrics: getOperationalMetrics() });
    });

    app.post('/api/os/db/query', validateJsonBody(osDbQueryRequestSchema), (req, res) => {
      const originCheck = checkSameOriginRequest({
        origin: typeof req.headers.origin === 'string' ? req.headers.origin : null,
        referer: typeof req.headers.referer === 'string' ? req.headers.referer : null,
        host: typeof req.headers.host === 'string' ? req.headers.host : null,
        forwardedHost: null,
      });
      if (!originCheck.allowed) {
        return res.status(403).json({ ok: false, code: 'ERR_ORIGIN_MISMATCH' });
      }
      return res.json({ ok: true, sql: req.body.sql });
    });

    // Public verification endpoint must remain accessible without bearer token
    app.post('/api/control-plane/verify-receipt', validateJsonBody(verifyReceiptSchema), (req, res) => {
      const keys = engine.getPublicKeysSnapshot();
      const result = verifyReceiptWithKeyring(req.body, keys.publicKeysById);
      return res.json(result);
    });

    // Protected control-plane endpoint fails closed with 401/403 when unauthenticated
    app.get('/api/control-plane/audit', (req, res) => {
      const bearer =
        typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
          ? req.headers.authorization.slice(7).trim()
          : null;
      const auth = engine.authorizeHttpRequest({
        bearerToken: bearer,
        origin: typeof req.headers.origin === 'string' ? req.headers.origin : null,
        referer: typeof req.headers.referer === 'string' ? req.headers.referer : null,
        host: typeof req.headers.host === 'string' ? req.headers.host : null,
        forwardedHost: null,
        method: 'GET',
        path: '/api/control-plane/audit',
      });
      if (!auth.allowed) {
        return res.status(auth.status).json({ ok: false, code: auth.code });
      }
      return res.json({ ok: true, snapshot: engine.getAuditSnapshot() });
    });

    app.use('/api', apiNotFoundHandler);
    app.use(apiErrorHandler);

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as { port: number };
    try {
      await fn(`http://127.0.0.1:${addr.port}`, engine);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }

  it('applies security headers, validates Zod request schemas, and blocks cross-origin mutations', async () => {
    await withApp({}, async (baseUrl) => {
      const health = await fetch(`${baseUrl}/api/health`);
      expect(health.status).toBe(200);
      expect(health.headers.get('x-content-type-options')).toBe('nosniff');
      expect(health.headers.get('x-frame-options')).toBe('SAMEORIGIN');
      expect(health.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
      expect(health.headers.get('cross-origin-opener-policy')).toBe('same-origin-allow-popups');

      const badBody = await fetch(`${baseUrl}/api/os/db/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: '' }),
      });
      expect(badBody.status).toBe(400);
      expect(((await badBody.json()) as { code: string }).code).toBe('ERR_INVALID_REQUEST_BODY');

      const crossOrigin = await fetch(`${baseUrl}/api/os/db/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil.example',
        },
        body: JSON.stringify({ sql: 'SELECT 1' }),
      });
      expect(crossOrigin.status).toBe(403);
      expect(((await crossOrigin.json()) as { code: string }).code).toBe('ERR_ORIGIN_MISMATCH');
    });
  });

  it('enforces auth fail-closed on protected control-plane routes while keeping verify-receipt public', async () => {
    await withApp({}, async (baseUrl, engine) => {
      const auditUnauth = await fetch(`${baseUrl}/api/control-plane/audit`);
      expect(auditUnauth.status).toBe(401);

      const session = engine.issueSessionToken({ role: 'admin', workspaceId: 'ws-e2e', actor: 'operator' });

      const auditAuth = await fetch(`${baseUrl}/api/control-plane/audit`, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      expect(auditAuth.status).toBe(200);

      // Public verify-receipt requires no Authorization header
      const verifyPublic = await fetch(`${baseUrl}/api/control-plane/verify-receipt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ canonicalPayload: '{"test":1}', signature: 'bad-sig' }),
      });
      expect(verifyPublic.status).toBe(200);
      expect(((await verifyPublic.json()) as { valid: boolean }).valid).toBe(false);
    });
  });

  it('rate limits bursts with HTTP 429 and tracks counts in /api/metrics', async () => {
    await withApp({ maxRequests: 2 }, async (baseUrl) => {
      const r1 = await fetch(`${baseUrl}/api/control-plane/audit`);
      const r2 = await fetch(`${baseUrl}/api/control-plane/audit`);
      const r3 = await fetch(`${baseUrl}/api/control-plane/audit`);

      expect(r1.status).toBe(401);
      expect(r2.status).toBe(401);
      expect(r3.status).toBe(429);
      expect(Number(r3.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);

      // Exempt /api/health remains accessible even when API bucket is rate-limited
      const health = await fetch(`${baseUrl}/api/health`);
      expect(health.status).toBe(200);
    });
  });
});
