/**
 * Vitest Test Suite for Sovereign Speech Preflight & Hook Contract (src/hooks/useSovereignSpeech.test.ts)
 */

import { describe, it, expect } from 'vitest';
import { evaluateSovereignSpeechPreflight, useSovereignSpeech } from './useSovereignSpeech';

describe('Sovereign Speech Zero-Cost Engine & Preflight Guards', () => {
  it('defaults to zero-cost Mode B (Browser Web Speech API) at $0.00 cost', () => {
    const preflight = evaluateSovereignSpeechPreflight({});
    expect(preflight.allowed).toBe(true);
    expect(preflight.activeMode).toBe('MODE_B_BROWSER');
    expect(preflight.cost).toBe('$0.00');
    expect(preflight.error).toBeNull();
  });

  it('halts remote dispatch with BLOCKED_COST_GUARD when positive credit cost is estimated without BYOK', () => {
    const preflight = evaluateSovereignSpeechPreflight({
      mode: 'mercury',
      estimatedCreditCost: 0.05,
    });
    expect(preflight.allowed).toBe(false);
    expect(preflight.activeMode).toBe('MODE_B_BROWSER'); // Falls back closed to zero-cost Mode B
    expect(preflight.cost).toBe('$0.00');
    expect(preflight.error).toContain('BLOCKED_COST_GUARD');
  });

  it('requires verified BYOK credentials for Mode A and fails closed to Mode B if missing', () => {
    const preflight = evaluateSovereignSpeechPreflight({
      mode: 'mercury',
      // No byokApiKey or sessionToken
    });
    expect(preflight.allowed).toBe(false);
    expect(preflight.activeMode).toBe('MODE_B_BROWSER');
    expect(preflight.error).toContain('BYOK_REQUIRED');
  });

  it('permits Mode A when verified BYOK credentials and endpoint are supplied', () => {
    const preflight = evaluateSovereignSpeechPreflight({
      mode: 'mercury',
      mercuryEndpoint: 'https://mercury.internal/voice',
      byokApiKey: 'byok_sec_9918237',
    });
    expect(preflight.allowed).toBe(true);
    expect(preflight.activeMode).toBe('MODE_A_REMOTE');
    expect(preflight.cost).toBe('BYOK Metered');
    expect(preflight.error).toBeNull();
  });

  it('exports hook function useSovereignSpeech', () => {
    expect(typeof useSovereignSpeech).toBe('function');
  });
});
