import { describe, expect, it } from 'vitest';
import {
  buildCommandPaletteCatalog,
  clampHarnessOpacity,
  rankPipCandidatesByPriority,
  searchCommandPalette,
} from './focusShellState.ts';

describe('focusShellState', () => {
  it('clamps floating harness opacity safely between 0.72 and 1.0', () => {
    expect(clampHarnessOpacity(0.2)).toBe(0.72);
    expect(clampHarnessOpacity(1.8)).toBe(1);
    expect(clampHarnessOpacity(0.86)).toBe(0.86);
    expect(clampHarnessOpacity(Number.NaN)).toBe(0.96);
  });

  it('builds and fuzzy-searches command palette items across presets, actions, views, and corpora', () => {
    const catalog = buildCommandPaletteCatalog();
    expect(catalog.some((i) => i.category === 'Presets')).toBe(true);
    expect(catalog.some((i) => i.category === 'Corpora')).toBe(true);

    const immuneHits = searchCommandPalette(catalog, 'immune');
    expect(immuneHits[0]?.id).toBe('view:immune');

    const sweepHits = searchCommandPalette(catalog, 'a2a sweep');
    expect(sweepHits[0]?.id).toBe('action:sweep');

    const emptyQuery = searchCommandPalette(catalog, '   ');
    expect(emptyQuery.length).toBe(catalog.length);
  });

  it('re-ranks PIP candidates dynamically from Speed (0) to Safety Isolation (100)', () => {
    const candidates = [
      { id: 'PIP-MINIMAL', computeCostScore: 14, rippleEffectScore: 12, cohesionScore: 91 },
      { id: 'PIP-ADAPTER', computeCostScore: 26, rippleEffectScore: 22, cohesionScore: 86 },
      { id: 'PIP-ISOLATION', computeCostScore: 48, rippleEffectScore: 41, cohesionScore: 82 },
    ];

    const speedRanked = rankPipCandidatesByPriority(candidates, 5);
    expect(speedRanked[0].id).toBe('PIP-MINIMAL');
    expect(speedRanked[0].isRecommended).toBe(true);

    const safetyRanked = rankPipCandidatesByPriority(candidates, 95);
    expect(safetyRanked[0].id).toBe('PIP-ISOLATION');
    expect(safetyRanked[0].isRecommended).toBe(true);
  });
});
