/**
 * Professional-Grade Task Delegation & Parallel Execution Engine (src/engine/taskDelegator.ts)
 *
 * Provides:
 * 1. Specialist Role Routing (architect, builder, tester, auditor, security, integrator).
 * 2. Fail-closed DAG validation (cycle & missing-dependency rejection) + disjoint-write-set wave scheduling.
 * 3. Bounded concurrency worker pool with per-task timeouts, bounded retries, and AbortSignal propagation.
 * 4. Deterministic topological merge ordering and fail-closed parallel write-conflict detection.
 */

export type SpecialistRole =
  | 'architect'
  | 'builder'
  | 'tester'
  | 'auditor'
  | 'security'
  | 'integrator';

export interface SpecialistProfile {
  role: SpecialistRole;
  label: string;
  capabilityScope: 'design' | 'read_write' | 'verify_only';
  priorityWeight: number;
  directive: string;
}

export const SPECIALIST_PROFILES: Record<SpecialistRole, SpecialistProfile> = {
  architect: {
    role: 'architect',
    label: 'System Architect',
    capabilityScope: 'design',
    priorityWeight: 90,
    directive:
      'Define contracts, interfaces, boundaries, and architectural specifications before downstream implementation.',
  },
  builder: {
    role: 'builder',
    label: 'Feature Builder',
    capabilityScope: 'read_write',
    priorityWeight: 70,
    directive:
      'Implement production TypeScript/HTML/Rust changes cleanly inside assigned target paths without breaking invariants.',
  },
  integrator: {
    role: 'integrator',
    label: 'Control Plane Integrator',
    capabilityScope: 'read_write',
    priorityWeight: 65,
    directive:
      'Wire adapters, routes, IPC/bridge bindings, and cross-module interfaces cleanly.',
  },
  tester: {
    role: 'tester',
    label: 'Verification & Test Engineer',
    capabilityScope: 'read_write',
    priorityWeight: 50,
    directive:
      'Author and execute deterministic unit/integration tests covering edge cases, regressions, and failure paths.',
  },
  security: {
    role: 'security',
    label: 'Security Hardening Specialist',
    capabilityScope: 'verify_only',
    priorityWeight: 85,
    directive:
      'Audit trust boundaries, fail-closed guards, input validation, path traversal checks, and cryptographic verification.',
  },
  auditor: {
    role: 'auditor',
    label: 'Invariant & Read-Back Auditor',
    capabilityScope: 'verify_only',
    priorityWeight: 40,
    directive:
      'Independently audit synthesized outputs against specification, safety gates, and workspace parity.',
  },
};

export interface DelegatableTask {
  id: string;
  title: string;
  description: string;
  role?: SpecialistRole;
  targetPaths?: string[];
  dependsOn?: string[];
  priority?: number;
}

export interface DelegatedFilePatch {
  path: string;
  action: 'create' | 'modify' | 'delete';
  content: string;
  rationale?: string;
}

export interface DelegatedTaskOutput {
  summary: string;
  modifications: DelegatedFilePatch[];
  followUpTasks?: DelegatableTask[];
}

export interface ScheduledTaskNode {
  task: DelegatableTask;
  role: SpecialistRole;
  profile: SpecialistProfile;
  effectivePaths: string[];
  dependsOn: string[];
  waveIndex: number;
  orderIndex: number;
  priority: number;
}

export interface ExecutionWavePlan {
  waveIndex: number;
  tasks: ScheduledTaskNode[];
  reservedPaths: string[];
}

export interface DelegationSchedulePlan {
  waves: ExecutionWavePlan[];
  nodesById: Map<string, ScheduledTaskNode>;
  totalTasks: number;
  maxWaveWidth: number;
}

export type FailurePolicy = 'fail_fast' | 'continue_independent';
export type ConflictPolicy = 'fail_closed' | 'last_writer_wins';

export interface ParallelDelegationOptions {
  enabled?: boolean;
  maxConcurrency?: number;
  failurePolicy?: FailurePolicy;
  conflictPolicy?: ConflictPolicy;
  taskTimeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  isRetryable?: (error: unknown) => boolean;
}

export type DelegatedTaskOutcomeStatus = 'completed' | 'failed' | 'blocked' | 'aborted';

export interface DelegatedTaskExecutionRecord {
  taskId: string;
  title: string;
  role: SpecialistRole;
  waveIndex: number;
  orderIndex: number;
  workerSlot: number;
  attemptCount: number;
  status: DelegatedTaskOutcomeStatus;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  summary?: string;
  error?: string;
  modifications: DelegatedFilePatch[];
  followUpTasks: DelegatableTask[];
}

export interface ParallelWriteConflict {
  waveIndex: number;
  path: string;
  taskIds: string[];
}

export interface DelegationExecutionMetrics {
  totalTasks: number;
  completedCount: number;
  failedCount: number;
  blockedCount: number;
  abortedCount: number;
  waveCount: number;
  maxConcurrencyConfigured: number;
  maxParallelismObserved: number;
  totalDurationMs: number;
  sumTaskDurationMs: number;
  criticalPathMs: number;
  parallelSpeedupRatio: number;
}

export type DelegationEvent =
  | {
      type: 'wave_started';
      waveIndex: number;
      taskIds: string[];
      parallelCount: number;
    }
  | {
      type: 'task_started';
      waveIndex: number;
      workerSlot: number;
      attempt: number;
      node: ScheduledTaskNode;
    }
  | {
      type: 'task_retrying';
      waveIndex: number;
      workerSlot: number;
      attempt: number;
      maxAttempts: number;
      node: ScheduledTaskNode;
      error: string;
    }
  | {
      type: 'task_finished';
      record: DelegatedTaskExecutionRecord;
    }
  | {
      type: 'wave_completed';
      waveIndex: number;
      completedIds: string[];
      failedIds: string[];
    };

export interface DelegationExecutionReport {
  ok: boolean;
  aborted: boolean;
  failureCode?:
    | 'ERR_ABORTED'
    | 'ERR_TASK_FAILED'
    | 'ERR_TASK_TIMEOUT'
    | 'ERR_PARALLEL_WRITE_CONFLICT'
    | 'ERR_INVALID_DAG';
  reason?: string;
  plan: DelegationSchedulePlan;
  records: DelegatedTaskExecutionRecord[];
  mergedModifications: DelegatedFilePatch[];
  followUpTasks: DelegatableTask[];
  conflicts: ParallelWriteConflict[];
  metrics: DelegationExecutionMetrics;
}

export class DelegationScheduleError extends Error {
  readonly code: 'ERR_DUPLICATE_TASK_ID' | 'ERR_UNKNOWN_DEPENDENCY' | 'ERR_DEPENDENCY_CYCLE';

  constructor(
    code: 'ERR_DUPLICATE_TASK_ID' | 'ERR_UNKNOWN_DEPENDENCY' | 'ERR_DEPENDENCY_CYCLE',
    message: string
  ) {
    super(message);
    this.name = 'DelegationScheduleError';
    this.code = code;
  }
}

const FILE_TARGET_EXTRACT_RE =
  /(?:@[a-zA-Z0-9_./-]+|\b[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)+\b|\b[a-zA-Z0-9_-]+\.(?:ts|tsx|js|jsx|mjs|py|rs|toml|html|css|json|sql|md)\b)/g;

export function normalizeTargetPath(raw: string): string {
  return raw
    .trim()
    .replace(/^@/, '')
    .replace(/^\.\//, '')
    .replace(/\/{2,}/g, '/');
}

export function inferTargetPaths(task: {
  title: string;
  description: string;
  targetPaths?: string[];
}): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  for (const p of task.targetPaths || []) {
    const norm = normalizeTargetPath(p);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      ordered.push(norm);
    }
  }

  const combined = `${task.title} ${task.description}`;
  const matches = combined.match(FILE_TARGET_EXTRACT_RE) || [];
  for (const m of matches) {
    const norm = normalizeTargetPath(m);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      ordered.push(norm);
    }
  }

  return ordered;
}

export function inferSpecialistRole(task: {
  title: string;
  description: string;
  role?: SpecialistRole;
}): SpecialistRole {
  if (task.role && SPECIALIST_PROFILES[task.role]) {
    return task.role;
  }

  const text = `${task.title} ${task.description}`.toLowerCase();

  if (
    /\b(security|auth|ed25519|vdbe|hmac|rbac|ssrf|csrf|secret|sandbox|lockdown|hardening|exploit|vuln|credential)\b/.test(
      text
    )
  ) {
    return 'security';
  }
  if (/\b(test|vitest|unittest|pytest|cargo test|spec|assert|regression|coverage)\b/.test(text)) {
    return 'tester';
  }
  if (/\b(audit|verify|inspect|review|invariant|read[- ]?back|validate|check)\b/.test(text)) {
    return 'auditor';
  }
  if (/\b(architect|design|schema|contract|topology|threat model|spec|blueprint|plan)\b/.test(text)) {
    return 'architect';
  }
  if (/\b(wire|integrate|connect|bridge|route|mount|binding|webhook|proxy|adapter)\b/.test(text)) {
    return 'integrator';
  }
  return 'builder';
}

/**
 * Builds a deterministic, cycle-free, conflict-partitioned wave execution plan.
 *
 * Rules:
 * 1. Explicit `dependsOn` edges are validated against known task IDs and sorted topologically.
 * 2. Cycles or missing dependencies fail closed with `DelegationScheduleError`.
 * 3. Ready tasks at the same dependency frontier share a parallel wave ONLY when their
 *    explicit/inferred `effectivePaths` write-sets are disjoint; colliding write targets
 *    are serialized into consecutive waves to prevent concurrent overwrite races.
 */
export function planDelegationWaves(tasks: DelegatableTask[]): DelegationSchedulePlan {
  if (tasks.length === 0) {
    return {
      waves: [],
      nodesById: new Map(),
      totalTasks: 0,
      maxWaveWidth: 0,
    };
  }

  const indexById = new Map<string, number>();
  const taskById = new Map<string, DelegatableTask>();
  for (let i = 0; i < tasks.length; i += 1) {
    const t = tasks[i];
    if (!t.id || indexById.has(t.id)) {
      throw new DelegationScheduleError(
        'ERR_DUPLICATE_TASK_ID',
        `Duplicate or empty task id "${t.id}" in delegation queue.`
      );
    }
    indexById.set(t.id, i);
    taskById.set(t.id, t);
  }

  // Validate dependency references & build adjacency
  const inDegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  const depsMap = new Map<string, string[]>();

  for (const t of tasks) {
    inDegree.set(t.id, 0);
    dependents.set(t.id, []);
  }

  for (const t of tasks) {
    const uniqDeps = Array.from(new Set((t.dependsOn || []).filter((d) => d.trim().length > 0)));
    for (const depId of uniqDeps) {
      if (!taskById.has(depId)) {
        throw new DelegationScheduleError(
          'ERR_UNKNOWN_DEPENDENCY',
          `Task "${t.id}" depends on unknown task "${depId}".`
        );
      }
      if (depId === t.id) {
        throw new DelegationScheduleError(
          'ERR_DEPENDENCY_CYCLE',
          `Task "${t.id}" cannot depend on itself.`
        );
      }
      inDegree.set(t.id, (inDegree.get(t.id) || 0) + 1);
      dependents.get(depId)!.push(t.id);
    }
    depsMap.set(t.id, uniqDeps);
  }

  // Kahn's topological sort to validate DAG acyclicity
  const kahnQueue: string[] = [];
  const tempInDegree = new Map(inDegree);
  for (const t of tasks) {
    if ((tempInDegree.get(t.id) || 0) === 0) {
      kahnQueue.push(t.id);
    }
  }
  let visited = 0;
  while (kahnQueue.length > 0) {
    const curr = kahnQueue.shift()!;
    visited += 1;
    for (const nextId of dependents.get(curr) || []) {
      const rem = (tempInDegree.get(nextId) || 0) - 1;
      tempInDegree.set(nextId, rem);
      if (rem === 0) {
        kahnQueue.push(nextId);
      }
    }
  }
  if (visited !== tasks.length) {
    const stuckIds = tasks
      .filter((t) => (tempInDegree.get(t.id) || 0) > 0)
      .map((t) => t.id)
      .join(', ');
    throw new DelegationScheduleError(
      'ERR_DEPENDENCY_CYCLE',
      `Dependency cycle detected among task(s): ${stuckIds}.`
    );
  }

  // Greedy conflict-aware wave packing over ready frontier
  const remainingInDegree = new Map(inDegree);
  const effectivePathsMap = new Map<string, string[]>();
  const roleMap = new Map<string, SpecialistRole>();
  const priorityMap = new Map<string, number>();

  for (const t of tasks) {
    const role = inferSpecialistRole(t);
    const profile = SPECIALIST_PROFILES[role];
    roleMap.set(t.id, role);
    effectivePathsMap.set(t.id, inferTargetPaths(t));
    priorityMap.set(t.id, typeof t.priority === 'number' ? t.priority : profile.priorityWeight);
  }

  const readyPool = new Set<string>();
  for (const t of tasks) {
    if ((remainingInDegree.get(t.id) || 0) === 0) {
      readyPool.add(t.id);
    }
  }

  const waves: ExecutionWavePlan[] = [];
  const nodesById = new Map<string, ScheduledTaskNode>();
  let orderCounter = 0;

  while (readyPool.size > 0) {
    const waveIndex = waves.length;
    const candidates = Array.from(readyPool).sort((a, b) => {
      const pDiff = (priorityMap.get(b) || 0) - (priorityMap.get(a) || 0);
      if (pDiff !== 0) return pDiff;
      return (indexById.get(a) || 0) - (indexById.get(b) || 0);
    });

    const waveReservedPaths = new Set<string>();
    const waveNodes: ScheduledTaskNode[] = [];

    for (const taskId of candidates) {
      const paths = effectivePathsMap.get(taskId) || [];
      const hasConflict = paths.some((p) => waveReservedPaths.has(p));
      if (hasConflict) {
        continue;
      }

      for (const p of paths) {
        waveReservedPaths.add(p);
      }

      const task = taskById.get(taskId)!;
      const role = roleMap.get(taskId)!;
      const node: ScheduledTaskNode = {
        task,
        role,
        profile: SPECIALIST_PROFILES[role],
        effectivePaths: paths,
        dependsOn: depsMap.get(taskId) || [],
        waveIndex,
        orderIndex: orderCounter++,
        priority: priorityMap.get(taskId) || 0,
      };
      waveNodes.push(node);
      nodesById.set(taskId, node);
    }

    // Defensive guarantee: at least one candidate must schedule per wave
    if (waveNodes.length === 0 && candidates.length > 0) {
      const fallbackId = candidates[0];
      const task = taskById.get(fallbackId)!;
      const role = roleMap.get(fallbackId)!;
      const node: ScheduledTaskNode = {
        task,
        role,
        profile: SPECIALIST_PROFILES[role],
        effectivePaths: effectivePathsMap.get(fallbackId) || [],
        dependsOn: depsMap.get(fallbackId) || [],
        waveIndex,
        orderIndex: orderCounter++,
        priority: priorityMap.get(fallbackId) || 0,
      };
      waveNodes.push(node);
      nodesById.set(fallbackId, node);
    }

    for (const scheduled of waveNodes) {
      readyPool.delete(scheduled.task.id);
      for (const depTarget of dependents.get(scheduled.task.id) || []) {
        const nextDeg = (remainingInDegree.get(depTarget) || 0) - 1;
        remainingInDegree.set(depTarget, nextDeg);
        if (nextDeg === 0) {
          readyPool.add(depTarget);
        }
      }
    }

    waves.push({
      waveIndex,
      tasks: waveNodes,
      reservedPaths: Array.from(waveReservedPaths),
    });
  }

  return {
    waves,
    nodesById,
    totalTasks: tasks.length,
    maxWaveWidth: waves.reduce((max, w) => Math.max(max, w.tasks.length), 0),
  };
}

function linkAbortSignals(
  parentSignal: AbortSignal | undefined,
  waveSignal: AbortSignal,
  timeoutMs: number
): { signal: AbortSignal; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;

  const onParentAbort = () => controller.abort(parentSignal?.reason || new Error('Parent aborted'));
  const onWaveAbort = () => controller.abort(waveSignal.reason || new Error('Wave aborted'));

  if (parentSignal?.aborted) {
    controller.abort(parentSignal.reason || new Error('Parent aborted'));
  } else if (parentSignal) {
    parentSignal.addEventListener('abort', onParentAbort, { once: true });
  }

  if (waveSignal.aborted) {
    controller.abort(waveSignal.reason || new Error('Wave aborted'));
  } else {
    waveSignal.addEventListener('abort', onWaveAbort, { once: true });
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  if (timeoutMs > 0) {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort(new Error(`Task exceeded timeout of ${timeoutMs}ms`));
    }, timeoutMs);
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      if (timer) clearTimeout(timer);
      if (parentSignal) parentSignal.removeEventListener('abort', onParentAbort);
      waveSignal.removeEventListener('abort', onWaveAbort);
    },
  };
}

function sleepWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('Aborted during retry backoff'));
      return;
    }
    const t = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new Error('Aborted during retry backoff'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Executes a DAG of delegatable tasks across bounded parallel waves.
 */
export async function executeDelegatedWaves(params: {
  tasks: DelegatableTask[];
  worker: (ctx: {
    node: ScheduledTaskNode;
    workerSlot: number;
    attempt: number;
    upstreamResults: ReadonlyMap<string, DelegatedTaskExecutionRecord>;
    signal: AbortSignal;
  }) => Promise<DelegatedTaskOutput>;
  options?: ParallelDelegationOptions;
  signal?: AbortSignal;
  onEvent?: (event: DelegationEvent) => void;
}): Promise<DelegationExecutionReport> {
  const runStart = Date.now();
  const opts = params.options || {};
  const enabled = opts.enabled !== false;
  const maxConcurrency = enabled ? Math.min(8, Math.max(1, opts.maxConcurrency ?? 3)) : 1;
  const failurePolicy: FailurePolicy = opts.failurePolicy ?? 'fail_fast';
  const conflictPolicy: ConflictPolicy = opts.conflictPolicy ?? 'fail_closed';
  const taskTimeoutMs = Math.max(0, opts.taskTimeoutMs ?? 60_000);
  const maxRetries = Math.min(3, Math.max(0, opts.maxRetries ?? 0));
  const retryDelayMs = Math.max(0, opts.retryDelayMs ?? 25);

  let plan: DelegationSchedulePlan;
  try {
    plan = planDelegationWaves(params.tasks);
  } catch (err: any) {
    return {
      ok: false,
      aborted: false,
      failureCode: 'ERR_INVALID_DAG',
      reason: err?.message || 'Invalid task delegation DAG',
      plan: { waves: [], nodesById: new Map(), totalTasks: params.tasks.length, maxWaveWidth: 0 },
      records: [],
      mergedModifications: [],
      followUpTasks: [],
      conflicts: [],
      metrics: {
        totalTasks: params.tasks.length,
        completedCount: 0,
        failedCount: 0,
        blockedCount: params.tasks.length,
        abortedCount: 0,
        waveCount: 0,
        maxConcurrencyConfigured: maxConcurrency,
        maxParallelismObserved: 0,
        totalDurationMs: Math.max(0, Date.now() - runStart),
        sumTaskDurationMs: 0,
        criticalPathMs: 0,
        parallelSpeedupRatio: 1,
      },
    };
  }

  const recordsById = new Map<string, DelegatedTaskExecutionRecord>();
  const failedOrBlockedIds = new Set<string>();
  const allConflicts: ParallelWriteConflict[] = [];
  let maxParallelismObserved = 0;
  let criticalPathMs = 0;
  let aborted = Boolean(params.signal?.aborted);
  const failureState: {
    current: {
      code: DelegationExecutionReport['failureCode'];
      reason: string;
    } | null;
  } = {
    current: aborted
      ? { code: 'ERR_ABORTED', reason: 'Execution aborted by caller signal.' }
      : null,
  };

  const getFatalFailure = () => failureState.current;

  for (const wave of plan.waves) {
    const preWaveFailure = getFatalFailure();
    if (preWaveFailure) {
      for (const node of wave.tasks) {
        recordsById.set(node.task.id, {
          taskId: node.task.id,
          title: node.task.title,
          role: node.role,
          waveIndex: wave.waveIndex,
          orderIndex: node.orderIndex,
          workerSlot: -1,
          attemptCount: 0,
          status: aborted ? 'aborted' : 'blocked',
          startedAt: Date.now(),
          endedAt: Date.now(),
          durationMs: 0,
          error: preWaveFailure.reason,
          modifications: [],
          followUpTasks: [],
        });
      }
      continue;
    }

    const runnableNodes: ScheduledTaskNode[] = [];
    for (const node of wave.tasks) {
      const brokenDeps = node.dependsOn.filter((d) => failedOrBlockedIds.has(d));
      if (brokenDeps.length > 0) {
        failedOrBlockedIds.add(node.task.id);
        const blockedRecord: DelegatedTaskExecutionRecord = {
          taskId: node.task.id,
          title: node.task.title,
          role: node.role,
          waveIndex: wave.waveIndex,
          orderIndex: node.orderIndex,
          workerSlot: -1,
          attemptCount: 0,
          status: 'blocked',
          startedAt: Date.now(),
          endedAt: Date.now(),
          durationMs: 0,
          error: `ERR_UPSTREAM_DEPENDENCY_FAILED: blocked by ${brokenDeps.join(', ')}`,
          modifications: [],
          followUpTasks: [],
        };
        recordsById.set(node.task.id, blockedRecord);
        params.onEvent?.({ type: 'task_finished', record: blockedRecord });
      } else {
        runnableNodes.push(node);
      }
    }

    if (runnableNodes.length === 0) {
      continue;
    }

    const waveController = new AbortController();
    const effectiveSlots = Math.min(maxConcurrency, runnableNodes.length);
    maxParallelismObserved = Math.max(maxParallelismObserved, effectiveSlots);

    params.onEvent?.({
      type: 'wave_started',
      waveIndex: wave.waveIndex,
      taskIds: runnableNodes.map((n) => n.task.id),
      parallelCount: effectiveSlots,
    });

    const waveStart = Date.now();
    let cursor = 0;
    let activeInWave = 0;
    const waveRecords: DelegatedTaskExecutionRecord[] = [];

    const runSlot = async (workerSlot: number) => {
      while (true) {
        if (params.signal?.aborted) {
          aborted = true;
          return;
        }
        if (waveController.signal.aborted) {
          return;
        }
        const idx = cursor++;
        if (idx >= runnableNodes.length) {
          return;
        }

        const node = runnableNodes[idx];
        const taskStart = Date.now();
        let attempt = 0;
        let lastErrorMsg = '';
        let timedOutFlag = false;
        let succeededOutput: DelegatedTaskOutput | null = null;

        activeInWave += 1;
        maxParallelismObserved = Math.max(maxParallelismObserved, activeInWave);

        try {
          const maxAttempts = 1 + maxRetries;
          while (attempt < maxAttempts) {
            attempt += 1;
            params.onEvent?.({
              type: 'task_started',
              waveIndex: wave.waveIndex,
              workerSlot,
              attempt,
              node,
            });

            const linked = linkAbortSignals(params.signal, waveController.signal, taskTimeoutMs);
            try {
              succeededOutput = await params.worker({
                node,
                workerSlot,
                attempt,
                upstreamResults: recordsById,
                signal: linked.signal,
              });
              linked.cleanup();
              break;
            } catch (err: any) {
              timedOutFlag = linked.didTimeout();
              linked.cleanup();
              lastErrorMsg = err?.message || 'Delegated task execution failed';

              if (params.signal?.aborted) {
                aborted = true;
                break;
              }
              if (waveController.signal.aborted && !timedOutFlag) {
                break;
              }
              const canRetry =
                attempt < maxAttempts &&
                !timedOutFlag &&
                (opts.isRetryable ? opts.isRetryable(err) : true);

              if (!canRetry) {
                break;
              }

              params.onEvent?.({
                type: 'task_retrying',
                waveIndex: wave.waveIndex,
                workerSlot,
                attempt,
                maxAttempts,
                node,
                error: lastErrorMsg,
              });

              const delay = retryDelayMs * Math.pow(2, attempt - 1);
              try {
                await sleepWithAbort(delay, waveController.signal);
              } catch {
                break;
              }
            }
          }
        } finally {
          activeInWave -= 1;
        }

        const endedAt = Date.now();
        if (succeededOutput) {
          const rec: DelegatedTaskExecutionRecord = {
            taskId: node.task.id,
            title: node.task.title,
            role: node.role,
            waveIndex: wave.waveIndex,
            orderIndex: node.orderIndex,
            workerSlot,
            attemptCount: attempt,
            status: 'completed',
            startedAt: taskStart,
            endedAt,
            durationMs: Math.max(1, endedAt - taskStart),
            summary: succeededOutput.summary,
            modifications: succeededOutput.modifications || [],
            followUpTasks: succeededOutput.followUpTasks || [],
          };
          waveRecords.push(rec);
          recordsById.set(node.task.id, rec);
          params.onEvent?.({ type: 'task_finished', record: rec });
        } else {
          const isAbortedTask = aborted || (waveController.signal.aborted && !timedOutFlag);
          const rec: DelegatedTaskExecutionRecord = {
            taskId: node.task.id,
            title: node.task.title,
            role: node.role,
            waveIndex: wave.waveIndex,
            orderIndex: node.orderIndex,
            workerSlot,
            attemptCount: attempt,
            status: isAbortedTask ? 'aborted' : 'failed',
            startedAt: taskStart,
            endedAt,
            durationMs: Math.max(1, endedAt - taskStart),
            error: timedOutFlag
              ? `ERR_TASK_TIMEOUT: ${lastErrorMsg || `exceeded ${taskTimeoutMs}ms`}`
              : lastErrorMsg || (isAbortedTask ? 'Task aborted' : 'Task failed'),
            modifications: [],
            followUpTasks: [],
          };
          waveRecords.push(rec);
          recordsById.set(node.task.id, rec);
          failedOrBlockedIds.add(node.task.id);
          params.onEvent?.({ type: 'task_finished', record: rec });

          if (failurePolicy === 'fail_fast' && !failureState.current) {
            failureState.current = {
              code: aborted ? 'ERR_ABORTED' : timedOutFlag ? 'ERR_TASK_TIMEOUT' : 'ERR_TASK_FAILED',
              reason: `Task "${node.task.title}" failed: ${rec.error}`,
            };
            waveController.abort(new Error(failureState.current.reason));
          }
        }
      }
    };

    const workers = Array.from({ length: effectiveSlots }, (_, slot) => runSlot(slot));
    await Promise.allSettled(workers);

    const waveDuration = Math.max(1, Date.now() - waveStart);
    criticalPathMs += waveDuration;

    // Ensure any unstarted runnable nodes (if aborted mid-wave) have records
    for (const node of runnableNodes) {
      if (!recordsById.has(node.task.id)) {
        const rec: DelegatedTaskExecutionRecord = {
          taskId: node.task.id,
          title: node.task.title,
          role: node.role,
          waveIndex: wave.waveIndex,
          orderIndex: node.orderIndex,
          workerSlot: -1,
          attemptCount: 0,
          status: aborted ? 'aborted' : 'blocked',
          startedAt: Date.now(),
          endedAt: Date.now(),
          durationMs: 0,
          error: getFatalFailure()?.reason || 'Skipped after wave halt',
          modifications: [],
          followUpTasks: [],
        };
        recordsById.set(node.task.id, rec);
      }
    }

    // Check same-wave runtime write-set conflicts deterministically
    const sortedWaveRecords = waveRecords.sort((a, b) => a.orderIndex - b.orderIndex);
    const writersByPath = new Map<string, string[]>();
    for (const rec of sortedWaveRecords) {
      if (rec.status !== 'completed') continue;
      for (const mod of rec.modifications) {
        const normPath = normalizeTargetPath(mod.path);
        const list = writersByPath.get(normPath) || [];
        if (!list.includes(rec.taskId)) {
          list.push(rec.taskId);
        }
        writersByPath.set(normPath, list);
      }
    }

    for (const [conflictPath, writers] of writersByPath.entries()) {
      if (writers.length > 1) {
        allConflicts.push({
          waveIndex: wave.waveIndex,
          path: conflictPath,
          taskIds: writers,
        });
        if (conflictPolicy === 'fail_closed' && !failureState.current) {
          failureState.current = {
            code: 'ERR_PARALLEL_WRITE_CONFLICT',
            reason: `Parallel write conflict in wave ${wave.waveIndex} on "${conflictPath}" between tasks: ${writers.join(', ')}`,
          };
        }
      }
    }

    params.onEvent?.({
      type: 'wave_completed',
      waveIndex: wave.waveIndex,
      completedIds: sortedWaveRecords.filter((r) => r.status === 'completed').map((r) => r.taskId),
      failedIds: sortedWaveRecords.filter((r) => r.status !== 'completed').map((r) => r.taskId),
    });
  }

  // Deterministic topological order merge across all waves
  const orderedRecords = Array.from(recordsById.values()).sort((a, b) => a.orderIndex - b.orderIndex);
  const mergedMap = new Map<string, DelegatedFilePatch>();
  const followUpTasks: DelegatableTask[] = [];
  let sumTaskDurationMs = 0;

  for (const rec of orderedRecords) {
    sumTaskDurationMs += rec.durationMs;
    if (rec.status !== 'completed') continue;
    for (const mod of rec.modifications) {
      mergedMap.set(normalizeTargetPath(mod.path), {
        ...mod,
        path: normalizeTargetPath(mod.path),
      });
    }
    if (rec.followUpTasks.length > 0) {
      followUpTasks.push(...rec.followUpTasks);
    }
  }

  const completedCount = orderedRecords.filter((r) => r.status === 'completed').length;
  const failedCount = orderedRecords.filter((r) => r.status === 'failed').length;
  const blockedCount = orderedRecords.filter((r) => r.status === 'blocked').length;
  const abortedCount = orderedRecords.filter((r) => r.status === 'aborted').length;
  const totalDurationMs = Math.max(1, Date.now() - runStart);
  const parallelSpeedupRatio =
    criticalPathMs > 0 ? Number((sumTaskDurationMs / criticalPathMs).toFixed(2)) : 1;

  if (!failureState.current && failurePolicy === 'continue_independent' && completedCount === 0 && failedCount > 0) {
    failureState.current = {
      code: 'ERR_TASK_FAILED',
      reason: orderedRecords.find((r) => r.status === 'failed')?.error || 'All tasks failed',
    };
  }

  return {
    ok: !failureState.current,
    aborted,
    failureCode: failureState.current?.code,
    reason: failureState.current?.reason,
    plan,
    records: orderedRecords,
    mergedModifications: Array.from(mergedMap.values()),
    followUpTasks,
    conflicts: allConflicts,
    metrics: {
      totalTasks: plan.totalTasks,
      completedCount,
      failedCount,
      blockedCount,
      abortedCount,
      waveCount: plan.waves.length,
      maxConcurrencyConfigured: maxConcurrency,
      maxParallelismObserved,
      totalDurationMs,
      sumTaskDurationMs,
      criticalPathMs,
      parallelSpeedupRatio,
    },
  };
}
