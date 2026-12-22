import { z } from 'zod';
import type { NextFunction, Request, Response } from 'express';

export const dualInferenceSchema = z.object({
  prompt: z.string().trim().min(1).max(16_000).optional(),
});

export const benchmarkModelSchema = z.object({
  modelName: z.string().trim().min(1).max(120).optional(),
  deviceRamGb: z.coerce.number().min(1).max(512).optional(),
  peakBudgetMb: z.coerce.number().min(256).max(262_144).optional(),
  enableMtp: z.boolean().optional(),
});

export const canonicalizeRequestSchema = z.object({
  rawText: z.string().trim().min(1, 'rawText JSON payload is required').max(1_000_000),
});

export const verifyReceiptSchema = z.object({
  keyId: z.string().trim().min(1).max(128).optional(),
  canonicalPayload: z.string().min(1, 'canonicalPayload is required').max(1_000_000),
  signature: z.string().min(1, 'signature is required').max(4096),
  publicKeyPem: z.string().max(16_384).optional(),
});

export const toolExecuteRequestSchema = z.object({
  code: z.string().min(1, 'Code is required').max(100_000),
  language: z.enum(['javascript', 'python', 'math']).optional(),
});

export const toolFetchRequestSchema = z.object({
  url: z.string().trim().min(1, 'URL is required').max(4096),
});

export const osDbQueryRequestSchema = z.object({
  sql: z.string().trim().min(1, 'SQL query string is required.').max(16_384),
});

export const trainingStateSchema = z.object({
  bundle: z.record(z.string(), z.unknown()),
});

export const connectorPurgeSchema = z.object({
  ownerUid: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{1,128}$/)
    .optional(),
});

export const v1InferSchema = z.object({
  prompt: z.string().trim().min(1, 'prompt is required').max(16_000),
});

export const v1ModerationReportSchema = z.object({
  item_id: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_.:-]{1,128}$/, 'item_id contains invalid characters'),
  reason: z.string().trim().min(1, 'reason is required').max(128),
  details: z.string().trim().max(2000).optional(),
});

export const jarvisCritiqueSchema = z
  .object({
    mode: z.enum(['general', 'business', 'website_roast', 'copywriting']).default('general'),
    prompt: z.string().trim().max(12_000).default(''),
    url: z.string().trim().max(4096).optional(),
    model: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9._:/-]{1,128}$/, 'Invalid model identifier')
      .optional(),
    localBaseUrl: z.string().trim().max(256).optional(),
    temperature: z.coerce.number().min(0).max(2).optional(),
    maxTokens: z.coerce.number().int().min(64).max(4096).optional(),
  })
  .refine((data) => Boolean(data.prompt.trim() || (data.url && data.url.trim())), {
    message: 'Provide a prompt, a website URL to roast, or both.',
    path: ['prompt'],
  });

export function validateJsonBody<T extends z.ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        success: false,
        code: 'ERR_INVALID_REQUEST_BODY',
        error: parsed.error.issues[0]?.message || 'Request body failed validation.',
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
      return;
    }
    req.body = parsed.data;
    next();
  };
}
