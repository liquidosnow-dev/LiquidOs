import { describe, it, expect } from 'vitest';
import { validateServerEnv } from './envSchema';

describe('Startup Environment Schema Validation (T4)', () => {
  it('accepts clean default development environment without leaking values', () => {
    const res = validateServerEnv({});
    expect(res.ok).toBe(true);
    expect(res.port).toBe(3000);
    expect(res.nodeEnv).toBe('development');
    expect(res.rateLimitMax).toBe(300);
    expect(res.errors).toHaveLength(0);
  });

  it('rejects non-numeric or out-of-range PORT and non-loopback OLLAMA_BASE_URL', () => {
    const res = validateServerEnv({
      PORT: '99999',
      OLLAMA_BASE_URL: 'http://evil.example:11434',
      JIRA_BASE_URL: 'http://insecure.jira.local',
    });
    expect(res.ok).toBe(false);
    expect(res.errors.some((e) => e.includes('PORT'))).toBe(true);
    expect(res.errors.some((e) => e.includes('OLLAMA_BASE_URL'))).toBe(true);
    expect(res.errors.some((e) => e.includes('JIRA_BASE_URL'))).toBe(true);
  });

  it('fails closed in production if CONTROL_PLANE_ADMIN_SECRET is too short without echoing secret', () => {
    const secret = 'too-short-12';
    const res = validateServerEnv({
      NODE_ENV: 'production',
      CONTROL_PLANE_ADMIN_SECRET: secret,
    });
    expect(res.ok).toBe(false);
    expect(res.errors.join(' ')).not.toContain(secret);
  });
});
