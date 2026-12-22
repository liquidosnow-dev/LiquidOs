import type { NextFunction, Request, Response } from 'express';
import { redactSecrets } from './connectorVault.ts';
import { getTrackedErrorCount } from './errorMiddleware.ts';

export interface RateLimitOptions {
  maxRequests: number;
  windowMs?: number;
  exemptPaths?: string[];
}

export interface ServerMetricsSnapshot {
  requestsTotal: number;
  status2xx: number;
  status4xx: number;
  status5xx: number;
  rateLimited429: number;
  aiRequestsTotal: number;
  trackedErrors: number;
  uptimeSec: number;
  timestamp: string;
}

const counters = {
  requestsTotal: 0,
  status2xx: 0,
  status4xx: 0,
  status5xx: 0,
  rateLimited429: 0,
  aiRequestsTotal: 0,
};

export function resetServerMetrics(): void {
  counters.requestsTotal = 0;
  counters.status2xx = 0;
  counters.status4xx = 0;
  counters.status5xx = 0;
  counters.rateLimited429 = 0;
  counters.aiRequestsTotal = 0;
}

export function getOperationalMetrics(): ServerMetricsSnapshot {
  return {
    ...counters,
    trackedErrors: getTrackedErrorCount(),
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  next();
}

export function createRateLimitMiddleware(options: RateLimitOptions) {
  const windowMs = Math.max(1000, options.windowMs ?? 60_000);
  const maxRequests = Math.max(1, options.maxRequests);
  const exempt = new Set(options.exemptPaths ?? ['/api/health']);
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const cleanPath = req.originalUrl.split('?')[0];
    if (exempt.has(cleanPath)) {
      next();
      return;
    }

    const now = Date.now();
    if (hits.size > 4096) {
      for (const [key, entry] of hits.entries()) {
        if (entry.resetAt <= now) hits.delete(key);
      }
    }

    const clientIp = req.ip || req.socket?.remoteAddress || '127.0.0.1';
    const current = hits.get(clientIp);
    if (!current || current.resetAt <= now) {
      hits.set(clientIp, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, maxRequests - 1)));
      next();
      return;
    }

    current.count += 1;
    const remaining = Math.max(0, maxRequests - current.count);
    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (current.count > maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      counters.rateLimited429 += 1;
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        ok: false,
        success: false,
        code: 'ERR_RATE_LIMITED',
        error: `Rate limit exceeded (${maxRequests} req/${Math.round(windowMs / 1000)}s). Retry after ${retryAfterSec}s.`,
        retryAfterSec,
      });
      return;
    }

    next();
  };
}

export function requestTelemetryAndLoggingMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const startedAt = Date.now();
  const cleanPath = req.originalUrl.split('?')[0];
  counters.requestsTotal += 1;
  if (
    cleanPath.startsWith('/api/ai/') ||
    cleanPath.startsWith('/api/inference/') ||
    cleanPath.startsWith('/api/llama/')
  ) {
    counters.aiRequestsTotal += 1;
  }

  res.on('finish', () => {
    const status = res.statusCode;
    if (status >= 200 && status < 400) counters.status2xx += 1;
    else if (status >= 400 && status < 500) counters.status4xx += 1;
    else if (status >= 500) counters.status5xx += 1;

    if (process.env.LIQUIDOS_ACCESS_LOG === '1' || status >= 500) {
      console.log(
        JSON.stringify({
          level: status >= 500 ? 'error' : 'info',
          event: 'http_api_request',
          method: req.method,
          path: redactSecrets(cleanPath),
          status,
          durationMs: Date.now() - startedAt,
          timestamp: new Date().toISOString(),
        })
      );
    }
  });

  next();
}
