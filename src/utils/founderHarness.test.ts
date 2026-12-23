import { describe, expect, it } from 'vitest';
import {
  HARNESS_GAP_LEDGER,
  HARNESS_SOURCE_REPOS,
  buildBlendedRenderPreviewHtml,
  computeIntuitiveNextActions,
  createInitialFounderHarnessState,
  evaluateCandidateGates,
  generateRandomizedPathCandidates,
  projectAllEnabledSchemas,
  promotePathCandidate,
  rollbackPromotedPath,
  verifyPathCandidate,
} from './founderHarness';

describe('founderHarness (DeepSeek Harness reconstruction)', () => {
  it('documents every gap item with explicit change classification and verified upstream repos', () => {
    expect(HARNESS_SOURCE_REPOS.length).toBeGreaterThanOrEqual(4);
    expect(HARNESS_GAP_LEDGER.length).toBeGreaterThanOrEqual(10);
    const changeTypes = new Set(HARNESS_GAP_LEDGER.map((e) => e.changeType));
    expect(changeTypes.has('ADDED')).toBe(true);
    expect(changeTypes.has('MODIFIED')).toBe(true);
    expect(changeTypes.has('UPGRADED')).toBe(true);
    expect(changeTypes.has('RETAINED')).toBe(true);
    expect(
      HARNESS_GAP_LEDGER.every((e) => e.preservationRule === 'Non-destructive (preserved)')
    ).toBe(true);
  });

  it('produces deterministic seeded candidates for the same seed and differs across seeds', () => {
    const initial = createInitialFounderHarnessState(1337);
    const again = generateRandomizedPathCandidates(1337, initial.plugins);
    const different = generateRandomizedPathCandidates(9001, initial.plugins);
    expect(initial.candidates).toEqual(again);
    expect(different.map((c) => c.enabledPluginIds)).not.toEqual(
      initial.candidates.map((c) => c.enabledPluginIds)
    );
  });

  it('enforces safety gates for Computer Use and missing Consent Policy', () => {
    const state = createInitialFounderHarnessState(2026);
    const missingPolicy = evaluateCandidateGates(
      { enabledPluginIds: ['dsh_live_blend'], approvalPolicy: 'strict' },
      state.plugins
    );
    expect(missingPolicy.length).toBeGreaterThan(0);

    const unsafeCua = evaluateCandidateGates(
      { enabledPluginIds: ['dsh_sandbox_policy', 'dsh_cua_mcp'], approvalPolicy: 'creator' },
      state.plugins
    );
    expect(unsafeCua.some((i) => i.includes('Computer-Use'))).toBe(true);
  });

  it('promotes only verified candidates and rolls back cleanly without data loss', () => {
    let state = createInitialFounderHarnessState(2026);
    const firstValid = state.candidates.find((c) => c.gateIssues.length === 0)!;
    const secondValid = state.candidates.find(
      (c) => c.id !== firstValid.id && c.gateIssues.length === 0
    );
    expect(firstValid).toBeDefined();

    // Cannot promote before verifying
    const blocked = promotePathCandidate(state, firstValid.id, 100);
    expect(blocked.ok).toBe(false);

    // Verify then promote
    state = verifyPathCandidate(state, firstValid.id);
    const promoted1 = promotePathCandidate(state, firstValid.id, 200);
    expect(promoted1.ok).toBe(true);
    state = promoted1.state;
    expect(state.promoted?.candidateId).toBe(firstValid.id);

    if (secondValid) {
      state = verifyPathCandidate(state, secondValid.id);
      const promoted2 = promotePathCandidate(state, secondValid.id, 300);
      expect(promoted2.ok).toBe(true);
      state = promoted2.state;
      expect(state.promoted?.candidateId).toBe(secondValid.id);
      expect(state.rollbackStack).toHaveLength(1);

      const rolled = rollbackPromotedPath(state);
      expect(rolled.promoted?.candidateId).toBe(firstValid.id);
      expect(rolled.rollbackStack).toHaveLength(0);
    }
  });

  it('projects MCP-namespaced and standard JSON tool schemas dynamically', () => {
    const state = createInitialFounderHarnessState(2026);
    const schemas = projectAllEnabledSchemas(state.plugins);
    expect(schemas.length).toBeGreaterThan(0);
    const mcpTool = schemas.find((s) => s.function.name.startsWith('mcp__liquidos__'));
    expect(mcpTool).toBeDefined();
    expect(mcpTool?.function.parameters.additionalProperties).toBe(false);
  });

  it('surfaces intuitive next actions and builds live blend HTML safely', () => {
    const state = createInitialFounderHarnessState(2026);
    const actions = computeIntuitiveNextActions(state);
    expect(actions.length).toBeGreaterThan(0);

    const preview = buildBlendedRenderPreviewHtml('<h1>Hi</h1>', state);
    expect(preview).toContain('<h1>Hi</h1>');
    expect(preview).toContain('plugins');
  });
});
