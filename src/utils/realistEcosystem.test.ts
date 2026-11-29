import { describe, it, expect } from 'vitest';
import {
  REALIST_OFFERINGS,
  REALIST_TIERS,
  REALISTE_17_MARKETS,
  REALISTE_DELIVERABLE_TYPES,
  REALISTE_USER_ROLES,
  REALISTIC_MEDIA_MODELS,
  REALISTIC_TOOL_MODES,
  buildRealisticMediaSpec,
  calculateRealistTechCheckup,
  generateRealisteOutput,
} from './realistEcosystem';

describe('realistEcosystem suite logic', () => {
  it('computes Realist AI GCP savings, AI spend guardrails, and SOC 2 plans deterministically', () => {
    const res = calculateRealistTechCheckup({
      tier: 'Growing SMB',
      monthlyGcpSpendUsd: 20000,
      monthlyAiSpendUsd: 10000,
      selectedOfferings: ['Free Tech Checkups', 'AI Spend Guardrails', 'GCP Cost Optimization', 'Data Pipelines'],
      requireSoc2PrivateAi: true,
    });
    expect(REALIST_TIERS).toContain('Pre-Seed to Series A');
    expect(REALIST_OFFERINGS).toContain('SOC 2 Private AI');
    expect(res.projectedGcpSavingsUsd).toBe(5400);
    expect(res.projectedAiSavingsUsd).toBe(2900);
    expect(res.annualizedSavingsUsd).toBe((5400 + 2900) * 12);
    expect(res.guardrailHardCapUsd).toBeGreaterThan(res.guardrailSoftCapUsd);
    expect(res.complianceStatus).toContain('SOC 2 Type II');
    expect(res.deliverableHtml).toContain('realist.ai');
  });

  it('models all 17 Realiste countries across Middle East, Asia, and Africa with local currencies', () => {
    expect(REALISTE_17_MARKETS).toHaveLength(17);
    const currencies = new Set(REALISTE_17_MARKETS.map((m) => m.currency));
    for (const reqCurr of ['AED', 'SAR', 'SGD', 'HKD', 'JPY', 'KRW', 'TWD'] as const) {
      expect(currencies.has(reqCurr)).toBe(true);
    }

    const uaeMemo = generateRealisteOutput({
      country: 'UAE',
      userRole: 'Family Offices',
      deliverableType: 'Credit Memo',
      gfaSqm: 24000,
      leveragePct: 60,
    });
    expect(uaeMemo.market.currency).toBe('AED');
    expect(uaeMemo.formattedCapex).toContain('AED');
    expect(uaeMemo.dscr).toBeGreaterThan(1);
    expect(uaeMemo.deliverableHtml).toContain('Credit Memo');
    expect(REALISTE_USER_ROLES).toContain('Government-Related Entities');
    expect(REALISTE_DELIVERABLE_TYPES).toContain('Feasibility Study');
  });

  it('configures all 7 Realistic AI models and 4 media tool modes cleanly', () => {
    const names = REALISTIC_MEDIA_MODELS.map((m) => m.name);
    expect(names).toEqual([
      'Seedream 5.5',
      'Flux 3',
      'GPT Image 2.6',
      'MiniMax H3',
      'Seedance 2.5',
      'Kling V3',
      'Veo 3.1',
    ]);
    expect(REALISTIC_TOOL_MODES).toEqual(['Generate', 'Edit', 'Upscale', 'Restore']);

    const veoSpec = buildRealisticMediaSpec({
      modelId: 'veo-3.1',
      mode: 'Generate',
      aspectRatio: '16:9',
      prompt: 'Solar atrium in Singapore with misty rain',
    });
    expect(veoSpec.model.modality).toBe('Video');
    expect(veoSpec.pipelineCommand).toContain('Veo 3.1');
    expect(veoSpec.deliverableHtml).toContain('realisticai.io');
  });
});
