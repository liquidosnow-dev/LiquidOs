import type { NextFunction, Request, Response } from 'express';
import { redactSecrets } from './connectorVault.ts';

let trackedServerErrors = 0;

export function getTrackedErrorCount(): number {
  return trackedServerErrors;
}

export function resetTrackedErrorCount(): void {
  trackedServerErrors = 0;
}

export function apiNotFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    ok: false,
    success: false,
    code: 'ERR_ROUTE_NOT_FOUND',
    error: `Unknown API endpoint: ${req.method} ${req.originalUrl.split('?')[0]}`,
  });
}

export function apiErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  trackedServerErrors += 1;
  const anyErr = err as { status?: number; statusCode?: number; type?: string; message?: string } | null;
  const rawStatus =
    typeof anyErr?.statusCode === 'number'
      ? anyErr.statusCode
      : typeof anyErr?.status === 'number'
      ? anyErr.status
      : 500;
  const status = rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 500;
  const rawMessage =
    anyErr?.type === 'entity.parse.failed'
      ? 'Malformed JSON request body.'
      : anyErr?.message || 'Internal server error.';
  const safeMessage = redactSecrets(rawMessage);

  console.error(
    JSON.stringify({
      level: 'error',
      event: 'api_unhandled_error',
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status,
      error: safeMessage,
      timestamp: new Date().toISOString(),
    })
  );

  res.status(status).json({
    ok: false,
    success: false,
    code: status >= 500 ? 'ERR_INTERNAL' : 'ERR_BAD_REQUEST',
    error: status >= 500 ? 'Internal server error.' : safeMessage,
  });
}
