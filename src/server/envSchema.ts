import { z } from 'zod';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

const optionalLoopbackUrlSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return (
          (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
          LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase()) &&
          !parsed.username &&
          !parsed.password
        );
      } catch {
        return false;
      }
    },
    { message: 'Must be an http/https loopback URL (127.0.0.1, localhost, or ::1) without credentials' }
  );

const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' && Boolean(parsed.hostname);
      } catch {
        return false;
      }
    },
    { message: 'Must be a valid https:// URL' }
  );

export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  GEMINI_API_KEY: z.string().trim().optional(),
  CONTROL_PLANE_ADMIN_SECRET: z.string().trim().optional(),
  SUBSTRATE_LOCAL_TOKEN: z.string().trim().optional(),
  CONNECTOR_ENCRYPTION_KEY: z.string().trim().optional(),
  JIRA_BASE_URL: optionalHttpsUrlSchema,
  JIRA_USER_EMAIL: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v === '' ? undefined : v))
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'JIRA_USER_EMAIL must be a valid email address',
    }),
  JIRA_API_TOKEN: z.string().trim().optional(),
  OLLAMA_BASE_URL: optionalLoopbackUrlSchema,
  LM_STUDIO_BASE_URL: optionalLoopbackUrlSchema,
  LIQUIDOS_RATE_LIMIT_MAX: z.coerce.number().int().min(10).max(100000).default(300),
  LIQUIDOS_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300000).default(30000),
});

export type ValidatedServerEnv = z.infer<typeof serverEnvSchema>;

export interface EnvValidationSummary {
  ok: boolean;
  nodeEnv: 'development' | 'production' | 'test';
  port: number;
  rateLimitMax: number;
  requestTimeoutMs: number;
  configuredFlags: {
    gemini: boolean;
    controlPlaneAdminSecret: boolean;
    substrateLocalToken: boolean;
    connectorEncryptionKey: boolean;
    jiraPartialOrFull: boolean;
  };
  warnings: string[];
  errors: string[];
}

export function validateServerEnv(
  rawEnv: Record<string, string | undefined> = process.env
): EnvValidationSummary {
  const parsed = serverEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const errors = parsed.error.issues.map(
      (issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`
    );
    return {
      ok: false,
      nodeEnv: rawEnv.NODE_ENV === 'production' ? 'production' : 'development',
      port: 3000,
      rateLimitMax: 300,
      requestTimeoutMs: 30000,
      configuredFlags: {
        gemini: Boolean(rawEnv.GEMINI_API_KEY?.trim()),
        controlPlaneAdminSecret: Boolean(rawEnv.CONTROL_PLANE_ADMIN_SECRET?.trim()),
        substrateLocalToken: Boolean(rawEnv.SUBSTRATE_LOCAL_TOKEN?.trim()),
        connectorEncryptionKey: Boolean(rawEnv.CONNECTOR_ENCRYPTION_KEY?.trim()),
        jiraPartialOrFull: Boolean(rawEnv.JIRA_BASE_URL?.trim()),
      },
      warnings: [],
      errors,
    };
  }

  const d = parsed.data;
  const warnings: string[] = [];
  const errors: string[] = [];

  if (d.CONTROL_PLANE_ADMIN_SECRET && d.CONTROL_PLANE_ADMIN_SECRET.length < 16) {
    const msg = 'CONTROL_PLANE_ADMIN_SECRET must be at least 16 characters when configured';
    if (d.NODE_ENV === 'production') {
      errors.push(msg);
    } else {
      warnings.push(msg);
    }
  }

  const jiraFields = [Boolean(d.JIRA_BASE_URL), Boolean(d.JIRA_USER_EMAIL), Boolean(d.JIRA_API_TOKEN)];
  const jiraSetCount = jiraFields.filter(Boolean).length;
  if (jiraSetCount > 0 && jiraSetCount < 3) {
    warnings.push('Partial Jira credentials configured; set JIRA_BASE_URL, JIRA_USER_EMAIL, and JIRA_API_TOKEN together.');
  }

  return {
    ok: errors.length === 0,
    nodeEnv: d.NODE_ENV,
    port: d.PORT,
    rateLimitMax: d.LIQUIDOS_RATE_LIMIT_MAX,
    requestTimeoutMs: d.LIQUIDOS_REQUEST_TIMEOUT_MS,
    configuredFlags: {
      gemini: Boolean(d.GEMINI_API_KEY),
      controlPlaneAdminSecret: Boolean(d.CONTROL_PLANE_ADMIN_SECRET),
      substrateLocalToken: Boolean(d.SUBSTRATE_LOCAL_TOKEN),
      connectorEncryptionKey: Boolean(d.CONNECTOR_ENCRYPTION_KEY),
      jiraPartialOrFull: jiraSetCount > 0,
    },
    warnings,
    errors,
  };
}
