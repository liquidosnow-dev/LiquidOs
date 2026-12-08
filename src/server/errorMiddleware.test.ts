import { describe, it, expect, beforeEach } from 'vitest';
import express from 'express';
import http from 'node:http';
import {
  apiNotFoundHandler,
  apiErrorHandler,
  getTrackedErrorCount,
  resetTrackedErrorCount,
} from './errorMiddleware';

async function withServer(
  setup: (app: express.Express) => void,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const app = express();
  app.use(express.json());
  setup(app);
  app.use('/api', apiNotFoundHandler);
  app.use(apiErrorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('Central Express API 404 & Redacted Error Middleware (T10, T43)', () => {
  beforeEach(() => {
    resetTrackedErrorCount();
  });

  it('returns structured 404 JSON on unknown /api routes', async () => {
    await withServer(
      () => {},
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/nonexistent/probe`);
        expect(res.status).toBe(404);
        const json = (await res.json()) as { ok: boolean; code: string; error: string };
        expect(json.ok).toBe(false);
        expect(json.code).toBe('ERR_ROUTE_NOT_FOUND');
        expect(json.error).toContain('/api/nonexistent/probe');
      }
    );
  });

  it('catches route throws, tracks error count, and redacts raw secret values from 500/400 responses', async () => {
    const fakeSecret = 'sk-or-v1-abc1234567890secretcanary';
    await withServer(
      (app) => {
        app.get('/api/boom', () => {
          throw new Error(`Upstream crash Bearer ${fakeSecret}`);
        });
      },
      async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/boom`);
        expect(res.status).toBe(500);
        const text = await res.text();
        expect(text).not.toContain(fakeSecret);
        expect(JSON.parse(text)).toMatchObject({
          ok: false,
          code: 'ERR_INTERNAL',
        });
        expect(getTrackedErrorCount()).toBe(1);
      }
    );
  });
});
