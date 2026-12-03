/**
 * Live Presentation Studio domain model, AI revision parser, diff calculator,
 * and sandbox artifact extractor.
 */

export type SlideLayout =
  | 'title-hero'
  | 'two-column'
  | 'metrics-grid'
  | 'visual-focus'
  | 'closing';

export type SlideTransition = 'fade' | 'slide' | 'zoom' | 'none';

export type DeckThemeId =
  | 'obsidian-slate'
  | 'warm-alabaster'
  | 'cobalt-ledger'
  | 'forest-mineral';

export type DeckFontId = 'jakarta' | 'editorial-serif' | 'technical-mono';

export type SlideFocusSection = 'content' | 'style' | 'motion';

export interface SlideMetricItem {
  label: string;
  value: string;
  delta?: string;
}

export interface ApprovedSlideVisual {
  id: string;
  title: string;
  kind: 'svg' | 'chart-data';
  content: string;
  source: 'sandbox';
  approvedAt: number;
}

export interface PresentationSlide {
  id: string;
  title: string;
  kicker: string;
  narrative: string;
  bullets: string[];
  layout: SlideLayout;
  transition: SlideTransition;
  accentHex?: string;
  speakerNotes?: string;
  metrics?: SlideMetricItem[];
  visualArtifact?: ApprovedSlideVisual;
}

export interface PresentationDeck {
  id: string;
  title: string;
  topic: string;
  audience: string;
  purpose: string;
  tone: string;
  targetLength: number;
  theme: DeckThemeId;
  font: DeckFontId;
  slides: PresentationSlide[];
}

export interface DeckVersionSnapshot {
  id: string;
  versionNumber: number;
  label: string;
  summary: string;
  timestamp: number;
  deck: PresentationDeck;
}

export interface DeckDiffSummary {
  addedSlideIds: string[];
  removedSlideIds: string[];
  modifiedSlideIds: string[];
  unchangedCount: number;
  changes: string[];
}

export interface SuggestedDeckRevision {
  id: string;
  summary: string;
  explanation: string;
  followUpQuestions: string[];
  proposedDeck: PresentationDeck;
  diff: DeckDiffSummary;
  createdAt: number;
}

export interface SandboxArtifact {
  id: string;
  virtualPath: string;
  name: string;
  kind: 'svg' | 'chart-data' | 'text';
  content: string;
  runtime: string;
  executionTimeMs: number;
  createdAt: number;
}

export interface DeckThemeTokens {
  id: DeckThemeId;
  name: string;
  description: string;
  canvasBg: string;
  surfaceBg: string;
  borderHex: string;
  headingColor: string;
  bodyColor: string;
  mutedColor: string;
  accentHex: string;
  accentTextHex: string;
}

export const DECK_THEMES: Record<DeckThemeId, DeckThemeTokens> = {
  'obsidian-slate': {
    id: 'obsidian-slate',
    name: 'Obsidian Slate',
    description: 'Deep charcoal canvas with crisp bone typography and cyan accent.',
    canvasBg: '#0B1120',
    surfaceBg: '#131C31',
    borderHex: '#25324D',
    headingColor: '#F8FAFC',
    bodyColor: '#CBD5E1',
    mutedColor: '#94A3B8',
    accentHex: '#22D3EE',
    accentTextHex: '#082F49',
  },
  'warm-alabaster': {
    id: 'warm-alabaster',
    name: 'Warm Alabaster',
    description: 'Editorial daylight paper surface with ink black type and amber highlight.',
    canvasBg: '#F8F6F1',
    surfaceBg: '#EFECE4',
    borderHex: '#DDD7C8',
    headingColor: '#18181B',
    bodyColor: '#3F3F46',
    mutedColor: '#71717A',
    accentHex: '#B45309',
    accentTextHex: '#FFFFFF',
  },
  'cobalt-ledger': {
    id: 'cobalt-ledger',
    name: 'Cobalt Ledger',
    description: 'Executive navy backdrop tuned for quarterly metrics and technical briefings.',
    canvasBg: '#09152B',
    surfaceBg: '#102140',
    borderHex: '#1F3968',
    headingColor: '#F1F5F9',
    bodyColor: '#CBD5E1',
    mutedColor: '#93C5FD',
    accentHex: '#38BDF8',
    accentTextHex: '#082F49',
  },
  'forest-mineral': {
    id: 'forest-mineral',
    name: 'Forest Mineral',
    description: 'Muted evergreen slate paired with soft sage surfaces and emerald accent.',
    canvasBg: '#0B1915',
    surfaceBg: '#122620',
    borderHex: '#21443A',
    headingColor: '#ECFDF5',
    bodyColor: '#D1FAE5',
    mutedColor: '#6EE7B7',
    accentHex: '#34D399',
    accentTextHex: '#022C22',
  },
};

export const DECK_FONTS: Record<
  DeckFontId,
  { id: DeckFontId; label: string; description: string; headingFamily: string; bodyFamily: string }
> = {
  jakarta: {
    id: 'jakarta',
    label: 'Plus Jakarta Sans',
    description: 'Geometric modern grotesk suited for product & strategy decks.',
    headingFamily: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
    bodyFamily: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
  },
  'editorial-serif': {
    id: 'editorial-serif',
    label: 'Editorial Serif',
    description: 'High-contrast serif headings paired with clean sans body points.',
    headingFamily: "Georgia, 'Times New Roman', serif",
    bodyFamily: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
  },
  'technical-mono': {
    id: 'technical-mono',
    label: 'Technical Mono',
    description: 'Monospace technical headings with tabular metric precision.',
    headingFamily: "'JetBrains Mono', ui-monospace, monospace",
    bodyFamily: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
  },
};

export function cloneDeck(deck: PresentationDeck): PresentationDeck {
  return JSON.parse(JSON.stringify(deck)) as PresentationDeck;
}

export function createDefaultPresentationDeck(): PresentationDeck {
  return {
    id: 'deck_live_studio_default',
    title: 'Quarterly Architecture & Edge Rollout',
    topic: 'Local-first architecture, verification gates, and edge rollout',
    audience: 'Engineering & Product Leadership',
    purpose: 'Align on Q2 release milestones and deterministic verification coverage',
    tone: 'Direct & Executive',
    targetLength: 4,
    theme: 'obsidian-slate',
    font: 'jakarta',
    slides: [
      {
        id: 'slide_1',
        kicker: 'Executive Brief',
        title: 'Quarterly Architecture & Edge Rollout',
        narrative:
          'A unified release strategy combining deterministic local verification with low-latency edge deployment.',
        bullets: [
          'Deterministic runtime checks run before every deployment gate',
          'Isolated execution sandboxes keep generated visuals verified',
          'Single-workflow iteration across narrative, metrics, and code',
        ],
        layout: 'title-hero',
        transition: 'fade',
        speakerNotes: 'Open with the shift from fragmented deck tools to real-time verifiable authoring.',
      },
      {
        id: 'slide_2',
        kicker: 'Core Problem',
        title: 'Closing the Gap Between Discussion & Artifacts',
        narrative:
          'Teams lose context when strategy, live data transforms, and slide formatting live in disconnected tools.',
        bullets: [
          'Strategy notes drift away from the numbers shown on screen',
          'Manual chart exports go stale minutes after data updates',
          'Silent AI rewrites overwrite carefully tuned slide structure',
        ],
        layout: 'two-column',
        transition: 'slide',
        speakerNotes: 'Highlight why preview-before-apply and isolated artifact attachment matter.',
      },
      {
        id: 'slide_3',
        kicker: 'Measured Baseline',
        title: 'Verification & Runtime Performance',
        narrative:
          'All critical suites pass deterministic checks prior to release candidate promotion.',
        bullets: [
          'Core unit and contract tests complete in under two seconds',
          'Frontend entry bundle trimmed by 77% via route code splitting',
        ],
        layout: 'metrics-grid',
        transition: 'fade',
        metrics: [
          { label: 'Unit & Contract Suites', value: '174 / 174', delta: '100% pass' },
          { label: 'Entry Bundle Size', value: '318 kB', delta: '-77.1% vs baseline' },
          { label: 'Sandbox Timeout Cap', value: '2,000 ms', delta: 'Strict fail-closed' },
        ],
        speakerNotes: 'Use the Sandbox Host panel to generate updated SVG charts directly from live data.',
      },
      {
        id: 'slide_4',
        kicker: 'Next Actions',
        title: 'Decisions Needed This Week',
        narrative:
          'Lock the presentation outline, attach live benchmark visuals, and approve the rollout sequence.',
        bullets: [
          'Confirm target audience and slide count in the brief above',
          'Preview and apply AI outline refinements on demand',
          'Run custom chart scripts in the isolated sandbox and attach approved output',
        ],
        layout: 'closing',
        transition: 'zoom',
        speakerNotes: 'Ask leadership for sign-off on milestones 1 through 3.',
      },
    ],
  };
}

export function computeDeckDiffSummary(
  prevDeck: PresentationDeck,
  nextDeck: PresentationDeck
): DeckDiffSummary {
  const prevById = new Map(prevDeck.slides.map((s) => [s.id, s]));
  const nextById = new Map(nextDeck.slides.map((s) => [s.id, s]));

  const addedSlideIds: string[] = [];
  const removedSlideIds: string[] = [];
  const modifiedSlideIds: string[] = [];
  let unchangedCount = 0;
  const changes: string[] = [];

  if (prevDeck.title !== nextDeck.title) {
    changes.push(`Deck title updated to "${nextDeck.title}"`);
  }
  if (prevDeck.theme !== nextDeck.theme) {
    changes.push(`Theme changed from ${prevDeck.theme} to ${nextDeck.theme}`);
  }
  if (prevDeck.font !== nextDeck.font) {
    changes.push(`Typography changed to ${nextDeck.font}`);
  }

  for (const slide of nextDeck.slides) {
    const oldSlide = prevById.get(slide.id);
    if (!oldSlide) {
      addedSlideIds.push(slide.id);
      changes.push(`+ Added slide "${slide.title}"`);
    } else if (JSON.stringify(oldSlide) !== JSON.stringify(slide)) {
      modifiedSlideIds.push(slide.id);
      changes.push(`~ Revised slide "${slide.title}"`);
    } else {
      unchangedCount += 1;
    }
  }

  for (const oldSlide of prevDeck.slides) {
    if (!nextById.has(oldSlide.id)) {
      removedSlideIds.push(oldSlide.id);
      changes.push(`- Removed slide "${oldSlide.title}"`);
    }
  }

  if (changes.length === 0) {
    changes.push('Deck structure confirmed with no structural edits.');
  }

  return {
    addedSlideIds,
    removedSlideIds,
    modifiedSlideIds,
    unchangedCount,
    changes,
  };
}

export function buildPresentationSystemPrompt(deck: PresentationDeck): string {
  return [
    'You are the Live Presentation Studio assistant.',
    'Collaborate conversationally with the user to shape a clear, coherent slide deck.',
    'Explain key structural choices concisely and ask 1–3 focused follow-up questions whenever audience, tone, desired length, or data evidence is missing.',
    'Whenever you propose concrete updates or new slides for the deck, include ONE fenced JSON block tagged ```presentation-revision with the shape:',
    '{"summary":"short summary","followUpQuestions":["..."],"title":"...","slides":[{"id":"slide_1","kicker":"...","title":"...","narrative":"...","bullets":["..."],"layout":"title-hero|two-column|metrics-grid|visual-focus|closing","transition":"fade|slide|zoom|none","metrics":[{"label":"...","value":"...","delta":"..."}]}]}',
    `Current Deck Brief -> Topic: "${deck.topic}" | Audience: "${deck.audience}" | Purpose: "${deck.purpose}" | Tone: "${deck.tone}" | Target Slides: ${deck.targetLength} | Current Slides (${deck.slides.length}): ${deck.slides.map((s, i) => `${i + 1}. ${s.title}`).join('; ')}`,
  ].join('\n');
}

function normalizeSlideLayout(raw: unknown): SlideLayout {
  if (
    raw === 'title-hero' ||
    raw === 'two-column' ||
    raw === 'metrics-grid' ||
    raw === 'visual-focus' ||
    raw === 'closing'
  ) {
    return raw;
  }
  return 'two-column';
}

function normalizeSlideTransition(raw: unknown): SlideTransition {
  if (raw === 'fade' || raw === 'slide' || raw === 'zoom' || raw === 'none') {
    return raw;
  }
  return 'fade';
}

function coerceProposedSlides(
  rawSlides: unknown,
  fallbackSlides: PresentationSlide[]
): PresentationSlide[] {
  if (!Array.isArray(rawSlides) || rawSlides.length === 0) {
    return fallbackSlides;
  }
  return rawSlides.slice(0, 14).map((item: any, idx) => {
    const existing = fallbackSlides[idx];
    const id =
      typeof item?.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : existing?.id || `slide_${idx + 1}`;
    const bullets = Array.isArray(item?.bullets)
      ? item.bullets.map((b: unknown) => String(b)).filter(Boolean).slice(0, 6)
      : existing?.bullets || [];
    const metrics = Array.isArray(item?.metrics)
      ? item.metrics
          .slice(0, 4)
          .map((m: any) => ({
            label: String(m?.label || 'Metric'),
            value: String(m?.value || '—'),
            delta: m?.delta ? String(m.delta) : undefined,
          }))
      : existing?.metrics;

    return {
      id,
      kicker: typeof item?.kicker === 'string' && item.kicker.trim() ? item.kicker.trim() : existing?.kicker || `Section ${idx + 1}`,
      title: typeof item?.title === 'string' && item.title.trim() ? item.title.trim() : existing?.title || `Slide ${idx + 1}`,
      narrative:
        typeof item?.narrative === 'string' && item.narrative.trim()
          ? item.narrative.trim()
          : existing?.narrative || '',
      bullets,
      layout: normalizeSlideLayout(item?.layout || existing?.layout),
      transition: normalizeSlideTransition(item?.transition || existing?.transition),
      accentHex: typeof item?.accentHex === 'string' ? item.accentHex : existing?.accentHex,
      speakerNotes:
        typeof item?.speakerNotes === 'string' ? item.speakerNotes : existing?.speakerNotes,
      metrics,
      visualArtifact: existing?.visualArtifact,
    };
  });
}

function buildDeterministicDraftFromPrompt(
  prompt: string,
  currentDeck: PresentationDeck
): {
  explanation: string;
  followUpQuestions: string[];
  proposedDeck: PresentationDeck;
  summary: string;
} {
  const trimmed = prompt.trim();
  const nextDeck = cloneDeck(currentDeck);

  // Detect requested slide count (e.g. "5 slides" or "6-slide")
  const countMatch = trimmed.match(/(\d{1,2})\s*[- ]?slides?/i);
  const requestedCount = countMatch
    ? Math.max(2, Math.min(10, parseInt(countMatch[1], 10)))
    : Math.max(3, Math.min(8, currentDeck.targetLength || currentDeck.slides.length));

  const lower = trimmed.toLowerCase();
  if (lower.includes('executive') || lower.includes('concise') || lower.includes('formal')) {
    nextDeck.tone = 'Executive & Concise';
  } else if (lower.includes('technical') || lower.includes('deep')) {
    nextDeck.tone = 'Technical & Analytical';
  } else if (lower.includes('story') || lower.includes('persuasive')) {
    nextDeck.tone = 'Narrative & Persuasive';
  }

  // Extract topic phrase if prompt starts with an explicit topic/create directive
  const cleanTopic = trimmed
    .replace(/^(create|build|draft|make|turn this into|prepare)\s+(a|an)?\s*(presentation|deck|slides?)\s*(about|on|for)?\s*/i, '')
    .trim();

  if (cleanTopic.length > 4 && cleanTopic.length <= 110 && !lower.startsWith('add a slide')) {
    const titleCandidate = cleanTopic.charAt(0).toUpperCase() + cleanTopic.slice(1);
    nextDeck.topic = titleCandidate;
    if (lower.includes('for ')) {
      const parts = cleanTopic.split(/\s+for\s+/i);
      if (parts[0]) nextDeck.title = parts[0].trim();
      if (parts[1]) nextDeck.audience = parts[1].trim();
    } else if (!lower.includes('revise') && !lower.includes('shorten') && !lower.includes('update')) {
      nextDeck.title = titleCandidate.length > 64 ? `${titleCandidate.slice(0, 61)}...` : titleCandidate;
    }
  }

  // Handle "add slide" vs full outline restructuring
  if (lower.includes('add') && lower.includes('slide')) {
    const newId = `slide_${Date.now().toString(36).slice(-5)}`;
    const newSlide: PresentationSlide = {
      id: newId,
      kicker: 'Added Section',
      title: cleanTopic || 'Deep-Dive Supporting Evidence',
      narrative: `Prepared for ${nextDeck.audience} in a ${nextDeck.tone.toLowerCase()} voice.`,
      bullets: [
        'Key takeaway derived directly from discussion context',
        'Supporting data point or sandbox visualization slot',
        'Clear implication for decision makers',
      ],
      layout: lower.includes('metric') || lower.includes('chart') ? 'metrics-grid' : 'two-column',
      transition: 'slide',
    };
    const insertAt = Math.max(1, nextDeck.slides.length - 1);
    nextDeck.slides.splice(insertAt, 0, newSlide);
    nextDeck.targetLength = nextDeck.slides.length;
  } else {
    const baseSlides: PresentationSlide[] = [
      {
        id: 'slide_1',
        kicker: `${nextDeck.tone} · Opening`,
        title: nextDeck.title,
        narrative: `${nextDeck.purpose} — tailored for ${nextDeck.audience}.`,
        bullets: [
          `Topic focus: ${nextDeck.topic}`,
          `Audience alignment: ${nextDeck.audience}`,
          `Target arc: ${requestedCount} structured slides`,
        ],
        layout: 'title-hero',
        transition: 'fade',
      },
      {
        id: 'slide_2',
        kicker: 'Context & Stakes',
        title: 'Why This Matters Now',
        narrative: `Framing the core challenge around ${nextDeck.topic} before evaluating solutions.`,
        bullets: [
          'Current friction points and measurable opportunity cost',
          'Constraints required by stakeholders and operating environment',
          'Success criteria agreed at the start of the engagement',
        ],
        layout: 'two-column',
        transition: 'slide',
      },
      {
        id: 'slide_3',
        kicker: 'Quantitative Proof',
        title: 'Key Metrics & Milestones',
        narrative: 'Concrete benchmarks anchoring the proposal — attach sandbox charts for deeper proof.',
        bullets: [
          'Baseline readiness tracked across core operational metrics',
          'Sandbox code host ready to generate custom SVG charts on demand',
        ],
        layout: 'metrics-grid',
        transition: 'fade',
        metrics: [
          { label: 'Target Slide Count', value: `${requestedCount}`, delta: nextDeck.tone },
          { label: 'Approval Gate', value: 'Explicit', delta: 'No silent edits' },
          { label: 'Sandbox Isolation', value: 'Strict', delta: '2s runtime limit' },
        ],
      },
    ];

    const extraCount = Math.max(0, requestedCount - 4);
    for (let i = 0; i < extraCount; i += 1) {
      baseSlides.push({
        id: `slide_ext_${i + 1}`,
        kicker: `Workstream ${i + 1}`,
        title: `Execution Pillar ${i + 1}: ${nextDeck.topic.slice(0, 36)}`,
        narrative: `Actionable breakdown step ${i + 1} aligned to ${nextDeck.audience}.`,
        bullets: [
          'Owner, deliverable scope, and target checkpoint',
          'Dependency constraints and risk mitigation',
        ],
        layout: i % 2 === 0 ? 'visual-focus' : 'two-column',
        transition: 'slide',
      });
    }

    baseSlides.push({
      id: `slide_${requestedCount}`,
      kicker: 'Decision & Next Steps',
      title: 'Recommended Path Forward',
      narrative: `Closing recommendation for ${nextDeck.audience}.`,
      bullets: [
        'Approve outline and attach sandbox-generated charts where needed',
        'Review individual slides in the contextual editor below',
      ],
      layout: 'closing',
      transition: 'zoom',
    });

    nextDeck.targetLength = baseSlides.length;
    nextDeck.slides = baseSlides;
  }

  const followUpQuestions: string[] = [];
  if (!currentDeck.audience || currentDeck.audience === 'Engineering & Product Leadership') {
    followUpQuestions.push('Who is the primary decision-maker in the room for this presentation?');
  }
  followUpQuestions.push('Would you like a custom chart generated in the Sandbox Host for Slide 3?');
  followUpQuestions.push(`Should we tighten or expand beyond ${nextDeck.slides.length} slides?`);

  const explanation = [
    `I drafted an updated **${nextDeck.slides.length}-slide revision** for **"${nextDeck.title}"** (${nextDeck.tone}).`,
    `• **Opening & Stakes** establish the problem and purpose for **${nextDeck.audience}**.`,
    `• **Quantitative Proof** structures metrics and reserves a slot for any verified sandbox visual.`,
    `• **Decision & Next Steps** closes with clear approvals—nothing changes until you click **Apply to Deck**.`,
  ].join('\n');

  return {
    explanation,
    followUpQuestions: followUpQuestions.slice(0, 3),
    proposedDeck: nextDeck,
    summary: `Proposed ${nextDeck.slides.length}-slide structure for "${nextDeck.title}"`,
  };
}

export function parseAssistantPresentationResponse(
  rawText: string,
  currentDeck: PresentationDeck,
  userPrompt: string
): {
  replyMarkdown: string;
  suggestedRevision: SuggestedDeckRevision | null;
} {
  const fenceRegex = /```presentation-revision\s*([\s\S]*?)```/i;
  const match = rawText.match(fenceRegex);

  if (match && match[1]) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const nextDeck = cloneDeck(currentDeck);
      if (typeof parsed.title === 'string' && parsed.title.trim()) {
        nextDeck.title = parsed.title.trim();
      }
      if (typeof parsed.tone === 'string' && parsed.tone.trim()) {
        nextDeck.tone = parsed.tone.trim();
      }
      if (typeof parsed.audience === 'string' && parsed.audience.trim()) {
        nextDeck.audience = parsed.audience.trim();
      }
      nextDeck.slides = coerceProposedSlides(parsed.slides, nextDeck.slides);
      nextDeck.targetLength = nextDeck.slides.length;

      const diff = computeDeckDiffSummary(currentDeck, nextDeck);
      const followUpQuestions = Array.isArray(parsed.followUpQuestions)
        ? parsed.followUpQuestions.map((q: unknown) => String(q)).filter(Boolean).slice(0, 3)
        : [];
      const cleanProse = rawText.replace(fenceRegex, '').trim();

      return {
        replyMarkdown: cleanProse || String(parsed.summary || 'Prepared a deck revision for your review.'),
        suggestedRevision: {
          id: `rev_${Date.now().toString(36)}`,
          summary: String(parsed.summary || `Updated ${nextDeck.slides.length} slides`),
          explanation: cleanProse || String(parsed.summary || ''),
          followUpQuestions,
          proposedDeck: nextDeck,
          diff,
          createdAt: Date.now(),
        },
      };
    } catch {
      // Fall through to structured local synthesis when model JSON is malformed
    }
  }

  // Fallback synthesis when server is in local fallback mode or omits presentation-revision JSON
  const looksLikeQuestionOnly =
    userPrompt.trim().endsWith('?') &&
    !/deck|slide|outline|present|title|add|revise|tone|length/i.test(userPrompt);

  if (looksLikeQuestionOnly && rawText.trim().length > 0 && !rawText.includes('Codex synthesized')) {
    return {
      replyMarkdown: rawText.trim(),
      suggestedRevision: null,
    };
  }

  const draft = buildDeterministicDraftFromPrompt(userPrompt, currentDeck);
  const diff = computeDeckDiffSummary(currentDeck, draft.proposedDeck);

  return {
    replyMarkdown: draft.explanation,
    suggestedRevision: {
      id: `rev_${Date.now().toString(36)}`,
      summary: draft.summary,
      explanation: draft.explanation,
      followUpQuestions: draft.followUpQuestions,
      proposedDeck: draft.proposedDeck,
      diff,
      createdAt: Date.now(),
    },
  };
}

export function sanitizeSvgForDataUri(rawSvg: string): string | null {
  const trimmed = rawSvg.trim();
  const svgMatch = trimmed.match(/<svg[\s\S]*?<\/svg>/i);
  if (!svgMatch) return null;
  let cleaned = svgMatch[0];
  // Strip any script tags or inline event handlers before encoding
  cleaned = cleaned.replace(/<script[\s\S]*?<\/script>/gi, '');
  cleaned = cleaned.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  cleaned = cleaned.replace(/javascript:/gi, '');
  return cleaned;
}

export function parseSandboxArtifacts(
  resultText: string,
  logs: string[],
  runtime: string,
  executionTimeMs: number
): SandboxArtifact[] {
  const combined = [resultText, ...logs].filter(Boolean).join('\n');
  const artifacts: SandboxArtifact[] = [];
  const now = Date.now();

  const svgSanitized = sanitizeSvgForDataUri(combined);
  if (svgSanitized) {
    artifacts.push({
      id: `art_svg_${now.toString(36)}`,
      virtualPath: `/sandbox/out/chart_${now.toString(36).slice(-4)}.svg`,
      name: 'Generated Vector Chart (SVG)',
      kind: 'svg',
      content: svgSanitized,
      runtime,
      executionTimeMs,
      createdAt: now,
    });
  }

  // Try extracting structured JSON chart-data payload
  const candidateLines = [resultText, ...logs].map((l) => l.trim()).filter(Boolean);
  for (const line of candidateLines) {
    if (!line.startsWith('{')) continue;
    try {
      const obj = JSON.parse(line);
      if (obj && obj.type === 'chart-data' && Array.isArray(obj.series)) {
        artifacts.push({
          id: `art_chart_${now.toString(36)}`,
          virtualPath: `/sandbox/out/dataset_${now.toString(36).slice(-4)}.json`,
          name: String(obj.title || 'Structured Chart Dataset'),
          kind: 'chart-data',
          content: JSON.stringify(obj),
          runtime,
          executionTimeMs,
          createdAt: now,
        });
        break;
      }
    } catch {
      // Ignore non-JSON lines
    }
  }

  return artifacts;
}
