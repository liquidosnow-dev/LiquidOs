import { describe, expect, it } from 'vitest';
import {
  AUTONOMOUS_WORKFLOW_STEPS,
  CONCURRENT_FEEDBACK_PATHS,
  CORE_FOUNDATION_CORPORA,
  MIT_DISPOSITION_PRINCIPLES,
  appendDualityLedgerRecord,
  buildRecursiveMetaPromptRefinement,
  decideDualityRoute,
  generateMvscProposal,
  runDigitalTwinShadowSimulation,
  searchCorporaProgressive,
  synthesizeCrossDomainConcept,
  verifyDualityLedgerChain,
} from './ultraDualityEngine';

describe('ultraDualityEngine', () => {
  it('defines all 6 core foundation corpora, 5 MIT workflow steps, and 4 feedback paths', () => {
    expect(CORE_FOUNDATION_CORPORA).toHaveLength(6);
    expect(MIT_DISPOSITION_PRINCIPLES).toHaveLength(5);
    expect(AUTONOMOUS_WORKFLOW_STEPS).toHaveLength(5);
    expect(CONCURRENT_FEEDBACK_PATHS).toHaveLength(4);
  });

  it('discloses corpus details progressively by tier and gates Tier 3 cloud feeds behind opt-in', () => {
    const t0 = searchCorporaProgressive('kernel', 0, false);
    expect(t0[0].corpus.id).toBe('systems');
    expect(t0[0].disclosedDatasets).toHaveLength(0);
    expect(t0[0].disclosedSignals).toHaveLength(0);
    expect(t0[0].liveFeedNote).toBeNull();

    const t2 = searchCorporaProgressive('kernel', 2, false);
    expect(t2[0].disclosedDatasets.length).toBeGreaterThan(0);
    expect(t2[0].disclosedSignals.length).toBeGreaterThan(0);
    expect(t2[0].liveFeedNote).toBeNull();

    const t3 = searchCorporaProgressive('kernel', 3, true);
    expect(t3[0].liveFeedNote).toContain('Linux kernel');
  });

  it('enforces air-gap privacy and zero-cost opt-in rules in the Dual-Route Ingestion router', () => {
    const privateOffline = decideDualityRoute({
      prompt: 'Audit private keys layout',
      privacySensitive: true,
      estimatedTokens: 32000,
      ollamaReachable: false,
      cloudOptIn: true,
      estimatedCloudCostUsd: 0.05,
    });
    expect(privateOffline.selectedPath).toBe('QUEUED_LOCAL_OFFLINE');
    expect(privateOffline.privacyState).toBe('air_gapped');

    const cloudNoOptIn = decideDualityRoute({
      prompt: 'Huge graph scan',
      privacySensitive: false,
      estimatedTokens: 40000,
      ollamaReachable: true,
      cloudOptIn: false,
      estimatedCloudCostUsd: 0.02,
    });
    expect(cloudNoOptIn.selectedPath).toBe('LOCAL_AIR_GAPPED');

    const cloudOptIn = decideDualityRoute({
      prompt: 'Huge graph scan',
      privacySensitive: false,
      estimatedTokens: 40000,
      ollamaReachable: true,
      cloudOptIn: true,
      estimatedCloudCostUsd: 0.02,
    });
    expect(cloudOptIn.selectedPath).toBe('CLOUD_AUGMENTED');

    const blockedCost = decideDualityRoute({
      prompt: '   ',
      privacySensitive: false,
      estimatedTokens: 40000,
      ollamaReachable: false,
      cloudOptIn: true,
      estimatedCloudCostUsd: 0.02,
    });
    expect(blockedCost.selectedPath).toBe('BLOCKED_COST_GUARD');
  });

  it('runs deterministic Digital Twin shadow simulation catching unsafe flags', () => {
    const safe = runDigitalTwinShadowSimulation(2026, {
      airGapped: true,
      consentGateEnabled: true,
      sandboxIframeIsolated: true,
      maxPayloadBytes: 262_144,
      loopbackOnly: true,
    });
    expect(safe.allPassed).toBe(true);
    expect(safe.passedCount).toBe(5);

    const unsafe = runDigitalTwinShadowSimulation(2026, {
      airGapped: false,
      consentGateEnabled: false,
      sandboxIframeIsolated: false,
      maxPayloadBytes: 1_000_000,
      loopbackOnly: false,
    });
    expect(unsafe.allPassed).toBe(false);
    expect(unsafe.passedCount).toBe(0);
  });

  it('synthesizes cross-domain heuristics, MVSC proposals, and meta-prompt refinements', () => {
    const synth = synthesizeCrossDomainConcept('systems', 'security');
    expect(synth.analogy).toContain('kernel');

    const p1 = generateMvscProposal(777, 1000);
    const p2 = generateMvscProposal(777, 1000);
    expect(p1).toEqual(p2);

    const meta = buildRecursiveMetaPromptRefinement('website_roast');
    expect(meta.refinedInstruction).toContain('H1');
  });

  it('maintains a tamper-evident SHA-256 synthesis ledger chain', () => {
    let ledger = appendDualityLedgerRecord(
      [],
      { changeType: 'ADDED', title: 'Initial corpora', detail: 'Indexed 6 domains', seed: 100 },
      1000
    );
    ledger = appendDualityLedgerRecord(
      ledger,
      { changeType: 'UPGRADED', title: 'Parity check', detail: 'Wired interop probe', seed: 101 },
      2000
    );
    expect(verifyDualityLedgerChain(ledger)).toBe(true);

    const tampered = [...ledger];
    tampered[0] = { ...tampered[0], detail: 'TAMPERED' };
    expect(verifyDualityLedgerChain(tampered)).toBe(false);
  });
});
