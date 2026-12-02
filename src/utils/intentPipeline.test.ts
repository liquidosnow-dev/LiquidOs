import { describe, expect, test } from 'vitest';
import {
  assembleDeterministicContext,
  buildHumanDiffReview,
  buildIntentAcceptanceContract,
  finalizeAttestedCheckpoint,
  routeTaskExecution,
  runBoundedRepairCycle,
  verifyToolBoundaryGovernance,
} from './intentPipeline';
import { ProjectFile } from '../types';
import { FileModification, FileModificationEvaluation } from '../engine/recursiveEngine';

const NOW = 1_795_968_000_000;

const SAMPLE_FILES: ProjectFile[] = [
  {
    name: 'App.tsx',
    path: 'src/App.tsx',
    content: 'export const App = () => null;',
    language: 'typescript',
    lastModified: NOW,
  },
  {
    name: 'ChatStream.tsx',
    path: 'src/components/ChatStream.tsx',
    content: 'export const ChatStream = () => null;',
    language: 'typescript',
    lastModified: NOW,
  },
  {
    name: 'README.md',
    path: 'README.md',
    content: '# LiquidOS ONE',
    language: 'markdown',
    lastModified: NOW,
  },
];

describe('intentPipeline (10-step Intent-to-Attestation workflow)', () => {
  test('Steps 1-4: builds acceptance contract, deduplicates scoped context, and routes horizon', async () => {
    const contract = await buildIntentAcceptanceContract({
      prompt: 'Refactor @src/components/ChatStream.tsx and @src/components/ChatStream.tsx for voice',
      inputChannel: 'voice',
      persona: 'LiquidOS System Architect',
      modelName: 'Gemini 4 Argon',
      autonomousMode: true,
      workspaceFiles: SAMPLE_FILES,
      maxIterations: 4,
      maxRepairAttempts: 2,
    });

    expect(contract.contractId).toMatch(/^intent_/);
    expect(contract.targetPaths).toEqual(['src/components/ChatStream.tsx']);
    expect(contract.horizon).toBe('auto-loop');
    expect(contract.verificationChecks).toContain('typecheck');

    const context = await assembleDeterministicContext(contract, SAMPLE_FILES, 10_000);
    expect(context.referencedPaths).toEqual(['src/components/ChatStream.tsx']);
    expect(context.missingPaths).toEqual([]);
    expect(context.files).toHaveLength(1);
    expect(context.contextDigest.length).toBeGreaterThan(16);

    const route = routeTaskExecution(contract);
    expect(route.horizon).toBe('auto-loop');
    expect(route.maxIterations).toBe(4);
    expect(route.requiresHumanCheckpoint).toBe(true);
  });

  test('Step 5: governance-by-design blocks traversal and sensitive files equally for voice/text', () => {
    const badMods: FileModification[] = [
      { path: '../secret/.env', action: 'modify', content: 'LEAK=1' },
      { path: 'src/safe.ts', action: 'create', content: 'export const ok = true;' },
    ];

    const gov = verifyToolBoundaryGovernance(badMods, [], ['src/']);
    expect(gov.allowed).toBe(false);
    expect(gov.violations.length).toBeGreaterThan(0);

    const goodMods: FileModification[] = [
      { path: 'src/utils/newHelper.ts', action: 'create', content: 'export const x = 1;' },
    ];
    const cleanGov = verifyToolBoundaryGovernance(goodMods, [], ['src/']);
    expect(cleanGov.allowed).toBe(true);
    expect(cleanGov.violations).toEqual([]);
  });

  test('Steps 7-10: executes bounded self-repair circuit breaker, diff review, and attested checkpoint', async () => {
    const contract = await buildIntentAcceptanceContract({
      prompt: 'Update @src/App.tsx cleanly',
      persona: 'Full-Stack App Builder',
      modelName: 'Gemini 3.8 Flash',
      autonomousMode: true,
      workspaceFiles: SAMPLE_FILES,
      maxRepairAttempts: 2,
    });
    const context = await assembleDeterministicContext(contract, SAMPLE_FILES);

    let evalCount = 0;
    const repairResult = await runBoundedRepairCycle({
      initialModifications: [
        { path: 'src/App.tsx', action: 'modify', content: 'broken syntax {{' },
      ],
      maxRepairAttempts: 2,
      evaluate: async (mods): Promise<FileModificationEvaluation> => {
        evalCount += 1;
        const ok = !mods[0].content.includes('broken');
        return {
          passed: ok,
          changedPaths: mods.map((m) => m.path),
          modifiedFiles: mods.map((m) => ({
            name: m.path.split('/').pop() || m.path,
            path: m.path,
            content: m.content,
            language: 'typescript',
            lastModified: NOW,
          })),
          deletedPaths: [],
          fileHashes: { 'src/App.tsx': 'abc123' },
          treeDigest: 'tree_digest_verified',
          diagnostics: ok ? [] : ['SyntaxError: unexpected brace'],
          claimLevel: ok ? 'tests_passed' : 'syntax_checked',
        };
      },
      attemptRepair: async (mods) => [
        { ...mods[0], content: 'export const App = () => "clean";' },
      ],
    });

    expect(repairResult.resolved).toBe(true);
    expect(repairResult.attemptsUsed).toBe(1);
    expect(repairResult.circuitBreakerTripped).toBe(false);
    expect(evalCount).toBe(2);

    const mods: FileModification[] = [
      { path: 'src/App.tsx', action: 'modify', content: 'export const App = () => "clean";' },
    ];
    const gov = verifyToolBoundaryGovernance(mods, [], ['src/']);
    const diffReview = buildHumanDiffReview(
      contract,
      mods,
      SAMPLE_FILES,
      repairResult.finalEvaluation,
      gov
    );
    expect(diffReview.readyToApply).toBe(true);
    expect(diffReview.items[0].path).toBe('src/App.tsx');

    const checkpoint = await finalizeAttestedCheckpoint({
      contract,
      context,
      evaluation: repairResult.finalEvaluation,
    });
    expect(checkpoint.checkpointId).toMatch(/^chk_/);
    expect(checkpoint.appliedPaths).toEqual(['src/App.tsx']);

    const tripped = await runBoundedRepairCycle({
      initialModifications: mods,
      maxRepairAttempts: 2,
      evaluate: async () => ({
        passed: false,
        changedPaths: ['src/App.tsx'],
        modifiedFiles: [],
        deletedPaths: [],
        fileHashes: {},
        treeDigest: 'bad',
        diagnostics: ['Persistent failure'],
        claimLevel: 'syntax_checked',
      }),
      attemptRepair: async (m) => m,
    });
    expect(tripped.resolved).toBe(false);
    expect(tripped.circuitBreakerTripped).toBe(true);
    expect(tripped.escalateToHuman).toBe(true);
    expect(tripped.attemptsUsed).toBe(2);
  });
});
