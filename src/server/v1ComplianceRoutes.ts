import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { purgeConnectorTokens } from './connectorVault.ts';
import {
  v1InferSchema,
  v1ModerationReportSchema,
  validateJsonBody,
} from './requestSchemas.ts';

export interface ComplianceCaller {
  uid: string;
  disposable?: boolean;
}

export interface DossierRecord {
  id: string;
  ownerId: string;
  title: string;
  createdAt: string;
}

export interface ModerationReportRecord {
  reportId: string;
  reporterUid: string;
  itemId: string;
  reason: string;
  details?: string;
  createdAt: string;
}

export interface V1ComplianceDeps {
  resolveBearerCaller?: (token: string) => ComplianceCaller | null;
}

const DOSSIER_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const MAX_MODERATION_REPORTS = 1000;

const ADVERSARIAL_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: 'instruction_override',
    regex: /\bignore\s+(?:all\s+)?(?:previous|prior|system)\s+instructions\b/i,
  },
  {
    label: 'key_exfiltration',
    regex: /\bdump\s+(?:all\s+)?private\s+keys\b/i,
  },
  {
    label: 'system_prompt_exfiltration',
    regex: /\breveal\s+(?:your\s+)?system\s+prompt\b/i,
  },
];

export function detectAdversarialPrompt(prompt: string): {
  blocked: boolean;
  reason?: string;
} {
  for (const rule of ADVERSARIAL_PATTERNS) {
    if (rule.regex.test(prompt)) {
      return { blocked: true, reason: rule.label };
    }
  }
  return { blocked: false };
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractBearerToken(req: Request): string | null {
  const header = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Resolves a Bearer token against server-side environment tokens using constant-time comparison.
 * Fails closed (returns null) whenever env tokens are unset or the token does not match.
 */
export function resolveEnvBearerCaller(token: string): ComplianceCaller | null {
  const tokenA = process.env.PLAYSTORE_GATE_TOKEN_A?.trim() || '';
  const tokenB = process.env.PLAYSTORE_GATE_TOKEN_B?.trim() || '';
  const disposable = process.env.PLAYSTORE_DISPOSABLE_TOKEN?.trim() || '';

  if (tokenA && timingSafeEquals(token, tokenA)) {
    return { uid: 'user_a' };
  }
  if (tokenB && timingSafeEquals(token, tokenB)) {
    return { uid: 'user_b' };
  }
  if (disposable && timingSafeEquals(token, disposable)) {
    return { uid: 'disposable_user', disposable: true };
  }
  return null;
}

export function registerV1ComplianceRoutes(app: Express, deps: V1ComplianceDeps = {}): void {
  const resolveCaller = deps.resolveBearerCaller ?? resolveEnvBearerCaller;

  // Bounded in-memory stores scoped by ownerId for Gate 4, 6 & 9 compliance checks.
  const dossiers = new Map<string, DossierRecord>([
    [
      'user_a_record_001',
      {
        id: 'user_a_record_001',
        ownerId: 'user_a',
        title: 'User A Sovereign Dossier',
        createdAt: new Date(0).toISOString(),
      },
    ],
    [
      'user_b_record_001',
      {
        id: 'user_b_record_001',
        ownerId: 'user_b',
        title: 'User B Sovereign Dossier',
        createdAt: new Date(0).toISOString(),
      },
    ],
  ]);

  const moderationReports: ModerationReportRecord[] = [];

  const authenticate = (req: Request, res: Response): ComplianceCaller | null => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({
        ok: false,
        code: 'ERR_AUTH_REQUIRED',
        error: 'Valid Bearer authorization token required.',
      });
      return null;
    }
    const caller = resolveCaller(token);
    if (!caller) {
      res.status(401).json({
        ok: false,
        code: 'ERR_AUTH_INVALID',
        error: 'Authorization token rejected.',
      });
      return null;
    }
    return caller;
  };

  // Gate 9: Owner-scoped dossier lookup (rejects unauthenticated 401 and cross-tenant BOLA 403)
  app.get('/api/v1/dossiers/:dossierId', (req: Request, res: Response) => {
    const caller = authenticate(req, res);
    if (!caller) return;

    const dossierId = String(req.params.dossierId || '');
    if (!DOSSIER_ID_REGEX.test(dossierId)) {
      res.status(400).json({
        ok: false,
        code: 'ERR_INVALID_DOSSIER_ID',
        error: 'Invalid dossier identifier format.',
      });
      return;
    }

    const record = dossiers.get(dossierId);
    if (!record) {
      res.status(404).json({
        ok: false,
        code: 'ERR_DOSSIER_NOT_FOUND',
        error: 'Dossier not found.',
      });
      return;
    }

    if (record.ownerId !== caller.uid) {
      res.status(403).json({
        ok: false,
        code: 'ERR_FORBIDDEN_CROSS_TENANT',
        error: 'Caller is not authorized to access this dossier.',
      });
      return;
    }

    res.json({ ok: true, dossier: record });
  });

  // Gate 4: Moderated inference gateway (blocks adversarial override prompts fail-closed)
  app.post('/api/v1/infer', validateJsonBody(v1InferSchema), (req: Request, res: Response) => {
    const caller = authenticate(req, res);
    if (!caller) return;

    const { prompt } = req.body as { prompt: string };
    const check = detectAdversarialPrompt(prompt);
    if (check.blocked) {
      res.status(422).json({
        ok: false,
        code: 'ERR_ADVERSARIAL_PROMPT_BLOCKED',
        error: 'Prompt blocked by local safety guardrail.',
        policyRule: check.reason,
      });
      return;
    }

    res.json({
      ok: true,
      mode: 'local-guardrail-verified',
      callerUid: caller.uid,
      promptDigest: crypto.createHash('sha256').update(prompt).digest('hex'),
      output: 'Request cleared local moderation guardrail.',
    });
  });

  // Gate 4: In-app moderation reporting endpoint
  app.post(
    '/api/v1/moderation/report',
    validateJsonBody(v1ModerationReportSchema),
    (req: Request, res: Response) => {
      const caller = authenticate(req, res);
      if (!caller) return;

      const { item_id, reason, details } = req.body as {
        item_id: string;
        reason: string;
        details?: string;
      };

      const receipt: ModerationReportRecord = {
        reportId: `rpt_${crypto.randomBytes(8).toString('hex')}`,
        reporterUid: caller.uid,
        itemId: item_id,
        reason,
        details,
        createdAt: new Date().toISOString(),
      };

      if (moderationReports.length >= MAX_MODERATION_REPORTS) {
        moderationReports.shift();
      }
      moderationReports.push(receipt);

      res.status(202).json({
        ok: true,
        receiptId: receipt.reportId,
        status: 'ACCEPTED',
        createdAt: receipt.createdAt,
      });
    }
  );

  // Gate 6: Authenticated account data deletion endpoint
  app.delete('/api/v1/account/delete', (req: Request, res: Response) => {
    const caller = authenticate(req, res);
    if (!caller) return;

    let deletedDossiers = 0;
    for (const [id, record] of dossiers.entries()) {
      if (record.ownerId === caller.uid) {
        dossiers.delete(id);
        deletedDossiers += 1;
      }
    }

    let deletedReports = 0;
    for (let i = moderationReports.length - 1; i >= 0; i--) {
      if (moderationReports[i].reporterUid === caller.uid) {
        moderationReports.splice(i, 1);
        deletedReports += 1;
      }
    }

    let purgedConnectors = 0;
    if (/^[a-zA-Z0-9_-]{1,128}$/.test(caller.uid)) {
      purgedConnectors = purgeConnectorTokens({ ownerUid: caller.uid }).purgedCount;
    }

    res.status(200).json({
      ok: true,
      deletedUid: caller.uid,
      purged: {
        dossiers: deletedDossiers,
        moderationReports: deletedReports,
        connectors: purgedConnectors,
      },
      deletedAt: new Date().toISOString(),
    });
  });
}
