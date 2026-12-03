import { describe, expect, it } from 'vitest';
import {
  computeDeckDiffSummary,
  createDefaultPresentationDeck,
  parseAssistantPresentationResponse,
  parseSandboxArtifacts,
  sanitizeSvgForDataUri,
} from './presentationStudio';

describe('presentationStudio', () => {
  it('creates a valid 4-slide default presentation deck', () => {
    const deck = createDefaultPresentationDeck();
    expect(deck.slides).toHaveLength(4);
    expect(deck.slides[0].layout).toBe('title-hero');
    expect(deck.theme).toBe('obsidian-slate');
  });

  it('parses fenced presentation-revision blocks without mutating current deck', () => {
    const base = createDefaultPresentationDeck();
    const raw = [
      'Here is a sharper executive narrative with focused follow-ups.',
      '```presentation-revision',
      JSON.stringify({
        summary: 'Tightened to 2 executive slides',
        followUpQuestions: ['Include Q3 budget breakdown?'],
        title: 'AI Governance Brief',
        slides: [
          {
            id: 'slide_1',
            kicker: 'Brief',
            title: 'AI Governance Brief',
            narrative: 'Deterministic controls for rollout.',
            bullets: ['Gate 1', 'Gate 2'],
            layout: 'title-hero',
            transition: 'fade',
          },
          {
            id: 'slide_2',
            kicker: 'Proof',
            title: 'Benchmark Results',
            narrative: 'Verified latency targets.',
            bullets: ['p99 < 2.33ms'],
            layout: 'metrics-grid',
            transition: 'slide',
          },
        ],
      }),
      '```',
    ].join('\n');

    const { replyMarkdown, suggestedRevision } = parseAssistantPresentationResponse(
      raw,
      base,
      'Create a 2-slide AI Governance Brief'
    );

    expect(replyMarkdown).toContain('sharper executive narrative');
    expect(suggestedRevision).not.toBeNull();
    expect(suggestedRevision!.proposedDeck.title).toBe('AI Governance Brief');
    expect(suggestedRevision!.proposedDeck.slides).toHaveLength(2);
    expect(suggestedRevision!.diff.removedSlideIds).toEqual(['slide_3', 'slide_4']);
    // Original deck stays untouched until user clicks Apply
    expect(base.slides).toHaveLength(4);
  });

  it('synthesizes structured revision with follow-up questions in fallback mode', () => {
    const base = createDefaultPresentationDeck();
    const { suggestedRevision } = parseAssistantPresentationResponse(
      'Codex synthesized your request',
      base,
      'Create a 5-slide executive presentation on Edge Caching for CTOs'
    );

    expect(suggestedRevision).not.toBeNull();
    expect(suggestedRevision!.proposedDeck.slides).toHaveLength(5);
    expect(suggestedRevision!.proposedDeck.tone).toBe('Executive & Concise');
    expect(suggestedRevision!.followUpQuestions.length).toBeGreaterThan(0);
  });

  it('computes slide diffs accurately for modified and added slides', () => {
    const prev = createDefaultPresentationDeck();
    const next = createDefaultPresentationDeck();
    next.slides[1].title = 'Updated Problem Statement';
    next.slides.push({
      id: 'slide_5',
      kicker: 'Appendix',
      title: 'Technical Appendix',
      narrative: 'Extra detail.',
      bullets: ['Traceability'],
      layout: 'two-column',
      transition: 'none',
    });

    const diff = computeDeckDiffSummary(prev, next);
    expect(diff.modifiedSlideIds).toEqual(['slide_2']);
    expect(diff.addedSlideIds).toEqual(['slide_5']);
    expect(diff.unchangedCount).toBe(3);
  });

  it('sanitizes SVG artifacts and extracts structured chart-data artifacts', () => {
    const dirtySvg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60" onload="alert(1)"><script>evil()</script><rect width="80" height="30" fill="#22d3ee"/></svg>';
    const clean = sanitizeSvgForDataUri(dirtySvg);
    expect(clean).not.toBeNull();
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onload=');

    const chartJson = JSON.stringify({
      type: 'chart-data',
      title: 'Quarterly Throughput',
      series: [
        { label: 'Q1', value: 42 },
        { label: 'Q2', value: 78 },
      ],
    });
    const artifacts = parseSandboxArtifacts(chartJson, [dirtySvg], 'node:vm', 18);
    expect(artifacts.map((a) => a.kind)).toEqual(['svg', 'chart-data']);
    expect(artifacts[0].virtualPath.startsWith('/sandbox/out/')).toBe(true);
  });
});
