import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APPEARANCE_PREFS,
  parseAppearanceCommand,
  sanitizeAppearancePreferences,
} from './appearanceEngine';

describe('appearanceEngine', () => {
  it('sanitizes malformed or out-of-range appearance preferences safely', () => {
    const clean = sanitizeAppearancePreferences({
      accentTheme: 'neon-pink' as any,
      surfaceContrast: 'ultra-bright' as any,
      density: 'huge' as any,
      motionMode: 'warp-speed' as any,
      shimmerEnabled: 'yes' as any,
      updatedAt: -999,
    });
    expect(clean.accentTheme).toBe('cyan');
    expect(clean.surfaceContrast).toBe('obsidian');
    expect(clean.density).toBe('comfortable');
    expect(clean.motionMode).toBe('auto');
    expect(clean.shimmerEnabled).toBe(true);
    expect(clean.updatedAt).toBeGreaterThan(0);
  });

  it('parses natural-language theme, contrast, density, and reduced-motion instructions', () => {
    const res1 = parseAppearanceCommand(
      'Switch accent theme to amber, enable high contrast, compact density, and enable reduced motion',
      DEFAULT_APPEARANCE_PREFS
    );
    expect(res1.matched).toBe(true);
    expect(res1.updated.accentTheme).toBe('amber');
    expect(res1.updated.surfaceContrast).toBe('high-contrast');
    expect(res1.updated.density).toBe('compact');
    expect(res1.updated.motionMode).toBe('reduced');
    expect(res1.updated.shimmerEnabled).toBe(false);

    const res2 = parseAppearanceCommand('magenta accent and turn shimmer on', res1.updated);
    expect(res2.matched).toBe(true);
    expect(res2.updated.accentTheme).toBe('magenta');
    expect(res2.updated.shimmerEnabled).toBe(true);
  });

  it('resets theme cleanly on reset instruction and returns unmatched on unrelated prose', () => {
    const modified = {
      ...DEFAULT_APPEARANCE_PREFS,
      accentTheme: 'amber' as const,
      motionMode: 'reduced' as const,
    };
    const reset = parseAppearanceCommand('reset appearance to default', modified);
    expect(reset.matched).toBe(true);
    expect(reset.updated.accentTheme).toBe('cyan');
    expect(reset.updated.motionMode).toBe('auto');

    const ignored = parseAppearanceCommand('deploy kubernetes cluster', DEFAULT_APPEARANCE_PREFS);
    expect(ignored.matched).toBe(false);
  });
});
