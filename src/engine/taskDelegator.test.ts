import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { Project } from '../types';
import { createCommit } from '../utils/versionControl';
import {
  createAuthoritativeControlPlaneEngine,
  verifyEd25519Receipt,
} from '../utils/serverControlPlane';
import { clearVectorVault } from '../services/vectorStore';
import {
  DelegationScheduleError,
  classifyAndPlanRequest,
  executeDelegatedWaves,
  inferSpecialistRole,
  planDelegationWaves,
  runRecursiveLoop,
} from './recursiveEngine';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeProject(): Project {
  const base: Project = {
    id: 'proj_parallel_delegation',
    name: 'Parallel Delegation Workspace',
    description: 'DAG parallel worker test project',
    currentBranch: 'main',
    branches: { main: { name: 'main', currentCommitId: '' } },
    commits: [],
    files: [
      {
        name: 'index.html',
        path: 'index.html',
        language: 'html',
        content: '<!doctype html><html><body><h1>Base</h1></body></html>',
        lastModified: 1000,
      },
      {
        name: 'config.json',
        path: 'config.json',
        language: 'json',
        content: '{"version": 1}\n',
        lastModified: 1000,
      },
    ],
    createdAt: 1000,
    updatedAt: 1000,
  };
  return createCommit(base, 'Baseline commit', 'test').project;
}

describe('TaskDelegator + Parallel Wave Execution', () => {
  const tempDirs: string[] = [];

  function makeControlPlane() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-del-'));
    tempDirs.push(dir);
    return createAuthoritativeControlPlaneEngine({
      initialActive: true,
      stateDir: dir,
      workspaceId: 'ws_parallel_delegation',
    });
  }

  afterEach(() => {
    clearVectorVault();
    for (const d of tempDirs.splice(0)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });

  it('infers specialist roles and schedules DAG + parallel waves while serializing path conflicts', () => {
    expect(inferSpecialistRole({ title: 'Audit Ed25519 receipts', description: 'Verify signing' })).toBe(
      'security'
    );
    expect(inferSpecialistRole({ title: 'Add Vitest checks', description: 'Assert edge cases' })).toBe(
      'tester'
    );

    const plan = planDelegationWaves([
      { id: 'arch', title: 'Design schema contract', description: 'Architect module boundaries' },
      {
        id: 'api',
        title: 'Build API handler',
        description: 'Implement src/api.ts',
        dependsOn: ['arch'],
      },
      {
        id: 'ui',
        title: 'Build dashboard panel',
        description: 'Implement src/ui.ts',
        dependsOn: ['arch'],
      },
      {
        id: 'cfg1',
        title: 'Update config base',
        description: 'Modify config.json',
        dependsOn: ['arch'],
      },
      {
        id: 'cfg2',
        title: 'Finalize config flags',
        description: 'Update config.json flags',
        dependsOn: ['arch'],
      },
      {
        id: 'test',
        title: 'Run vitest integration checks',
        description: 'Verify api and ui',
        dependsOn: ['api', 'ui', 'cfg2'],
      },
    ]);

    // Wave 0: arch
    // Wave 1: api, ui, cfg1 (all share dep ['arch'] and have disjoint paths!)
    // Wave 2: cfg2 (conflicts with cfg1 on config.json, so deferred to Wave 2!)
    // Wave 3: test (waits on api, ui, cfg2)
    expect(plan.waves).toHaveLength(4);
    expect(plan.waves[0].tasks.map((n) => n.task.id)).toEqual(['arch']);
    expect(plan.waves[1].tasks.map((n) => n.task.id).sort()).toEqual(['api', 'cfg1', 'ui']);
    expect(plan.waves[2].tasks.map((n) => n.task.id)).toEqual(['cfg2']);
    expect(plan.waves[3].tasks.map((n) => n.task.id)).toEqual(['test']);
  });

  it('rejects dependency cycles and unknown dependencies fail-closed', () => {
    expect(() =>
      planDelegationWaves([
        { id: 'a', title: 'A', description: 'Task A', dependsOn: ['b'] },
        { id: 'b', title: 'B', description: 'Task B', dependsOn: ['a'] },
      ])
    ).toThrow(DelegationScheduleError);

    expect(() =>
      planDelegationWaves([
        { id: 'a', title: 'A', description: 'Task A', dependsOn: ['missing'] },
      ])
    ).toThrow(/unknown task/i);
  });

  it('enforces bounded maxConcurrency, parallel execution, and deterministic merge order', async () => {
    let activeWorkers = 0;
    let maxObserved = 0;

    const report = await executeDelegatedWaves({
      tasks: [
        { id: 't1', title: 'Slow module A', description: 'Create src/a.ts' },
        { id: 't2', title: 'Fast module B', description: 'Create src/b.ts' },
        { id: 't3', title: 'Module C', description: 'Create src/c.ts' },
        { id: 't4', title: 'Module D', description: 'Create src/d.ts' },
        {
          id: 't5',
          title: 'Verify modules',
          description: 'Create tests/all.test.ts',
          dependsOn: ['t1', 't2', 't3', 't4'],
        },
      ],
      options: {
        maxConcurrency: 2,
      },
      worker: async ({ node, upstreamResults }) => {
        activeWorkers += 1;
        maxObserved = Math.max(maxObserved, activeWorkers);
        try {
          if (node.task.id === 't1') await delay(40);
          else if (node.task.id === 't2') await delay(5);
          else await delay(20);

          if (node.task.id === 't5') {
            expect(upstreamResults.get('t1')?.status).toBe('completed');
            expect(upstreamResults.get('t2')?.status).toBe('completed');
          }

          const target = node.effectivePaths[0] || `src/${node.task.id}.ts`;
          return {
            summary: `Built ${target}`,
            modifications: [
              {
                path: target,
                action: 'create',
                content: `export const id = "${node.task.id}";\n`,
              },
            ],
          };
        } finally {
          activeWorkers -= 1;
        }
      },
    });

    expect(report.ok).toBe(true);
    expect(maxObserved).toBe(2);
    expect(report.metrics.maxConcurrencyConfigured).toBe(2);
    expect(report.metrics.maxParallelismObserved).toBe(2);
    expect(report.metrics.waveCount).toBe(2);
    // Deterministic topological order preserved regardless of completion latency
    expect(report.records.map((r) => r.taskId)).toEqual(['t1', 't2', 't3', 't4', 't5']);
    expect(report.mergedModifications.map((m) => m.path)).toEqual([
      'src/a.ts',
      'src/b.ts',
      'src/c.ts',
      'src/d.ts',
      'tests/all.test.ts',
    ]);
  });

  it('recovers transient errors with retries, enforces task timeout, and isolates failed branches under continue_independent', async () => {
    let flakyAttempts = 0;
    const retryReport = await executeDelegatedWaves({
      tasks: [{ id: 'flaky', title: 'Flaky synthesis', description: 'Build src/flaky.ts' }],
      options: { maxRetries: 1, retryDelayMs: 5 },
      worker: async () => {
        flakyAttempts += 1;
        if (flakyAttempts === 1) {
          throw new Error('Transient RPC jitter');
        }
        return {
          summary: 'Recovered on attempt 2',
          modifications: [{ path: 'src/flaky.ts', action: 'create', content: 'export const ok = true;\n' }],
        };
      },
    });
    expect(retryReport.ok).toBe(true);
    expect(retryReport.records[0].attemptCount).toBe(2);

    const timeoutReport = await executeDelegatedWaves({
      tasks: [{ id: 'slow', title: 'Stalled worker', description: 'Build src/slow.ts' }],
      options: { taskTimeoutMs: 25 },
      worker: async ({ signal }) => {
        await new Promise((resolve, reject) => {
          const t = setTimeout(resolve, 250);
          signal.addEventListener(
            'abort',
            () => {
              clearTimeout(t);
              reject(new Error('Task aborted by timeout'));
            },
            { once: true }
          );
        });
        return { summary: 'unreachable', modifications: [] };
      },
    });
    expect(timeoutReport.ok).toBe(false);
    expect(timeoutReport.failureCode).toBe('ERR_TASK_TIMEOUT');

    const isolatedReport = await executeDelegatedWaves({
      tasks: [
        { id: 'branch_a', title: 'Branch A (fails)', description: 'Build src/a.ts' },
        { id: 'branch_b', title: 'Branch B (succeeds)', description: 'Build src/b.ts' },
        {
          id: 'downstream_a',
          title: 'Depends on A',
          description: 'Test src/a.ts',
          dependsOn: ['branch_a'],
        },
      ],
      options: { failurePolicy: 'continue_independent', maxConcurrency: 2 },
      worker: async ({ node }) => {
        if (node.task.id === 'branch_a') {
          throw new Error('Branch A failed');
        }
        return {
          summary: `Done ${node.task.id}`,
          modifications: [{ path: 'src/b.ts', action: 'create', content: 'export const b = 1;\n' }],
        };
      },
    });

    expect(isolatedReport.ok).toBe(true);
    expect(isolatedReport.records.find((r) => r.taskId === 'branch_a')?.status).toBe('failed');
    expect(isolatedReport.records.find((r) => r.taskId === 'branch_b')?.status).toBe('completed');
    expect(isolatedReport.records.find((r) => r.taskId === 'downstream_a')?.status).toBe('blocked');
  });

  it('fails closed and rolls back in RecursiveEngine when undeclared parallel workers write the same path', async () => {
    const project = makeProject();
    const cp = makeControlPlane();

    const result = await runRecursiveLoop({
      goal: 'Detect concurrent write race cleanly',
      project,
      maxIterations: 1,
      delegation: {
        maxConcurrency: 2,
        conflictPolicy: 'fail_closed',
      },
      getControlPlaneState: () => cp.getPublicState().state,
      initialTasks: [
        { id: 'w1', title: 'Worker 1', description: 'Synthesize first output' },
        { id: 'w2', title: 'Worker 2', description: 'Synthesize second output' },
      ],
      executeTask: async ({ task }) => ({
        summary: `Wrote shared.ts from ${task.id}`,
        modifications: [
          {
            path: 'src/shared.ts',
            action: 'create',
            content: `export const writer = "${task.id}";\n`,
          },
        ],
      }),
    });

    expect(result.success).toBe(false);
    expect(result.reason).toMatch(/Parallel write conflict/i);
    expect(result.project.files.some((f) => f.path === 'src/shared.ts')).toBe(false);
    expect(
      result.auditLedger.some((entry) => entry.action === 'parallel_write_conflict_halted')
    ).toBe(true);
  });

  it('executes decomposed multi-step prompts through parallel builder wave + dependent tester wave with Ed25519 attestation', async () => {
    const project = makeProject();
    const cp = makeControlPlane();

    const routing = classifyAndPlanRequest(
      '1. Build src/math.ts\n2. Build src/format.ts\n3. Add vitest unit tests for both'
    );
    expect(routing.route).toBe('recursive_loop');
    expect(routing.tasks).toHaveLength(3);
    expect(routing.tasks[2].role).toBe('tester');
    expect(routing.tasks[2].dependsOn).toEqual(['step_1', 'step_2']);

    const observedWaves = new Map<string, number>();
    const result = await runRecursiveLoop({
      goal: 'Build math & format modules then test',
      project,
      initialTasks: routing.tasks,
      delegation: { maxConcurrency: 3 },
      getControlPlaneState: () => cp.getPublicState().state,
      executeTask: async ({ task, waveIndex, upstreamSummaries }) => {
        observedWaves.set(task.id, waveIndex ?? -1);
        if (task.id === 'step_1') {
          await delay(20);
          return {
            summary: 'Created src/math.ts',
            modifications: [
              { path: 'src/math.ts', action: 'create', content: 'export const add = (a: number, b: number) => a + b;\n' },
            ],
          };
        }
        if (task.id === 'step_2') {
          await delay(20);
          return {
            summary: 'Created src/format.ts',
            modifications: [
              { path: 'src/format.ts', action: 'create', content: 'export const fmt = (n: number) => `#${n}`;\n' },
            ],
          };
        }
        expect(upstreamSummaries?.map((s) => s.taskId).sort()).toEqual(['step_1', 'step_2']);
        return {
          summary: 'Created src/all.test.ts',
          modifications: [
            { path: 'src/all.test.ts', action: 'create', content: 'export const tested = true;\n' },
          ],
        };
      },
      requestAttestation: async (req) => {
        const res = cp.issueExecutionAttestation({
          permitId: req.permitId,
          cycleId: req.cycleId,
          stepName: req.stepName,
          iteration: req.iteration,
          taskIds: req.taskIds,
          modifiedFiles: req.modifiedFiles,
          vaultDigest: req.vaultDigest,
          evaluationPassed: req.evaluationPassed,
          evaluationDiagnostics: req.evaluationDiagnostics,
          expectedEpoch: req.expectedEpoch,
          expectedFencingVersion: req.expectedFencingVersion,
        });
        if (!res.ok) return { ok: false, error: res.error };
        return {
          ...res,
          verified: verifyEd25519Receipt(
            res.publicKeyPem,
            res.receipt.canonicalPayload,
            res.receipt.signature
          ),
        };
      },
    });

    expect(result.success).toBe(true);
    expect(observedWaves.get('step_1')).toBe(0);
    expect(observedWaves.get('step_2')).toBe(0);
    expect(observedWaves.get('step_3')).toBe(1);
    expect(result.delegationMetrics?.waveCount).toBe(2);
    expect(result.delegationMetrics?.maxParallelismObserved).toBe(2);
    expect(result.attestations[0].verified).toBe(true);
  });
});
