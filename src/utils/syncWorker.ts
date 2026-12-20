/**
 * Sovereign Outbox Sync Worker (src/utils/syncWorker.ts)
 * 
 * App-lifetime FIFO replay daemon processing offline mutations from IndexedDB's outbox.
 * Supports multi-tab atomic claiming, per-owner validation, exponential backoff for transient errors,
 * zero-tollbooth cost preflights, and fail-closed queue freezing on non-retryable 4xx/5xx errors.
 */

import {
  claimOutboxBatch,
  getPendingMutations,
  markMutationSettled,
  markMutationBlocked,
  isQueueBlocked,
  unblockQueue,
  type OutboxMutation,
} from './indexedDbStore';
import { dispatchSubstrateToolLocal } from './sovereignSubstrate';

export interface SyncWorkerConfig {
  httpEndpoint?: string;
  wsEndpoint?: string;
  ownerId?: string;
  workerId?: string;
  batchSize?: number;
  leaseDurationMs?: number;
  maxRetries?: number;
  initialBackoffMs?: number;
  maxBackoffMs?: number;
  executor?: (mutation: OutboxMutation) => Promise<VaultToolResult>;
}

export interface SyncReport {
  success: boolean;
  syncedCount: number;
  failedCount: number;
  pendingCount: number;
  isBlocked?: boolean;
  blockedReason?: string;
  errors: Array<{ id: number; error: string }>;
}

export interface VaultToolInvocation {
  action?: string;
  tool?: string;
  type?: string;
  params?: Record<string, unknown>;
  payload?: unknown;
  expectedOwnerId?: string;
  ownerId?: string;
  clientToken?: string;
  authToken?: string;
  httpEndpoint?: string;
}

export interface VaultToolResult {
  ok: boolean;
  status: number;
  data?: unknown;
  error?: string;
  nonRetryable?: boolean;
}

let active = false;
let currentConfig: Required<SyncWorkerConfig> = {
  httpEndpoint: '/api/sync/outbox',
  wsEndpoint: '',
  ownerId: 'default-owner',
  workerId: `worker-${Math.random().toString(36).slice(2, 9)}`,
  batchSize: 10,
  leaseDurationMs: 15000,
  maxRetries: 3,
  initialBackoffMs: 1000,
  maxBackoffMs: 30000,
  executor: defaultVaultToolExecutor,
};

let onlineListener: (() => void) | null = null;
let offlineListener: (() => void) | null = null;
let syncInProgress = false;

export function isSyncWorkerActive(): boolean {
  return active;
}

function broadcastStatus(
  state: 'IDLE' | 'SYNCING' | 'OFFLINE' | 'BLOCKED',
  pendingCount: number,
  blockedReason?: string
) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('liquidos:sync_status', {
        detail: {
          state,
          pendingCount,
          blockedReason,
          ownerId: currentConfig.ownerId,
        },
      })
    );
  }
}

/**
 * Universal Vault Tool invocation with Zero-Tollbooth preflight cost guard,
 * per-owner namespace validation, and non-retryable 4xx categorization.
 */
export async function callVaultTool(options: VaultToolInvocation): Promise<VaultToolResult> {
  const toolName = options.tool || options.action || options.type || 'unknown';
  const rawPayload = options.payload ?? options.params;

  // 1. Zero-Tollbooth Native Cost-Free Navigation Router guard:
  // Halt any dispatch with estimated_credit_cost > 0.00 without verified BYOK
  const estimatedCost =
    rawPayload && typeof rawPayload === 'object' && 'estimated_credit_cost' in (rawPayload as any)
      ? Number((rawPayload as any).estimated_credit_cost)
      : 0;
  const hasByok = Boolean(options.authToken || options.clientToken);

  if (estimatedCost > 0.00 && !hasByok) {
    return {
      ok: false,
      status: 402,
      error: 'BLOCKED_COST_GUARD: Operation carries estimated credit cost without verified BYOK credentials.',
      nonRetryable: true,
    };
  }

  // 2. Owner validation (Contract A parity)
  if (
    options.expectedOwnerId &&
    options.ownerId &&
    options.expectedOwnerId !== options.ownerId
  ) {
    return {
      ok: false,
      status: 403,
      error: `OWNER_MISMATCH: Expected owner '${options.expectedOwnerId}' but mutation belongs to '${options.ownerId}'.`,
      nonRetryable: true,
    };
  }

  // 3. Remote HTTP endpoint fallback if available and network online
  if (
    options.httpEndpoint &&
    typeof fetch !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    navigator.onLine !== false
  ) {
    try {
      const response = await fetch(options.httpEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(options.authToken ? { Authorization: `Bearer ${options.authToken}` } : {}),
        },
        body: JSON.stringify({
          action: toolName,
          tool: toolName,
          type: toolName,
          payload: rawPayload,
          params: rawPayload,
          ownerId: options.ownerId,
        }),
      });

      const isJson = (response.headers?.get('content-type') || '').includes('json');
      const body = isJson ? await response.json().catch(() => null) : await response.text().catch(() => '');

      if (response.ok) {
        return {
          ok: true,
          status: response.status,
          data: body,
        };
      }

      const nonRetryable = response.status >= 400 && response.status < 500;
      return {
        ok: false,
        status: response.status,
        error: (body && typeof body === 'object' && body.error) || `HTTP error ${response.status}`,
        nonRetryable,
      };
    } catch (netErr: any) {
      return {
        ok: false,
        status: 503,
        error: netErr?.message || 'Network transport failure',
        nonRetryable: false,
      };
    }
  }

  // 4. Local sovereign substrate tool dispatch fallback
  const params = rawPayload && typeof rawPayload === 'object' ? (rawPayload as Record<string, unknown>) : {};
  const localRes = dispatchSubstrateToolLocal(toolName, params, {
    clientToken: options.clientToken,
  });

  if (localRes.isError) {
    return {
      ok: false,
      status: 400,
      error: localRes.error || 'Substrate tool execution rejected',
      nonRetryable: true,
    };
  }

  return {
    ok: true,
    status: 200,
    data: localRes.content,
  };
}

async function defaultVaultToolExecutor(mutation: OutboxMutation): Promise<VaultToolResult> {
  return callVaultTool({
    tool: mutation.type,
    type: mutation.type,
    payload: mutation.payload,
    ownerId: mutation.ownerId,
    expectedOwnerId: currentConfig.ownerId,
    httpEndpoint: currentConfig.httpEndpoint,
  });
}

/**
 * Triggers manual replay loop for the outbox.
 * Claims batches atomically in FIFO order and fails closed upon permanent errors.
 */
export async function triggerManualSync(config?: SyncWorkerConfig): Promise<SyncReport> {
  const cfg = config ? { ...currentConfig, ...config } : currentConfig;
  const ownerId = cfg.ownerId || 'default-owner';

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    broadcastStatus('OFFLINE', 0);
    return {
      success: false,
      syncedCount: 0,
      failedCount: 0,
      pendingCount: 0,
      errors: [{ id: 0, error: 'Offline' }],
    };
  }

  // Pre-check if queue is currently frozen/blocked
  const queueCheck = await isQueueBlocked(ownerId);
  if (queueCheck.blocked) {
    const reason = queueCheck.blockedReason || 'Queue frozen due to unconfirmed mutation';
    broadcastStatus('BLOCKED', 0, reason);
    return {
      success: false,
      syncedCount: 0,
      failedCount: 0,
      pendingCount: 0,
      isBlocked: true,
      blockedReason: reason,
      errors: [{ id: queueCheck.blockedMutationId || 0, error: reason }],
    };
  }

  broadcastStatus('SYNCING', 0);
  let syncedCount = 0;
  let failedCount = 0;
  const errors: Array<{ id: number; error: string }> = [];

  try {
    const pendingList = await getPendingMutations(ownerId);
    const pendingCount = pendingList.length;
    broadcastStatus('SYNCING', pendingCount);

    if (pendingCount === 0) {
      broadcastStatus('IDLE', 0);
      return { success: true, syncedCount: 0, failedCount: 0, pendingCount: 0, errors: [] };
    }

    const claimedBatch = await claimOutboxBatch({
      ownerId,
      limit: cfg.batchSize,
      leaseDurationMs: cfg.leaseDurationMs,
      workerId: cfg.workerId,
    });

    if (claimedBatch.length === 0) {
      // Either queue is blocked or head mutation is actively leased by another tab
      const statusCheck = await isQueueBlocked(ownerId);
      if (statusCheck.blocked) {
        broadcastStatus('BLOCKED', pendingCount, statusCheck.blockedReason);
        return {
          success: false,
          syncedCount: 0,
          failedCount: 0,
          pendingCount,
          isBlocked: true,
          blockedReason: statusCheck.blockedReason,
          errors: [{ id: statusCheck.blockedMutationId || 0, error: statusCheck.blockedReason || 'Blocked queue' }],
        };
      }
      broadcastStatus('IDLE', pendingCount);
      return { success: true, syncedCount: 0, failedCount: 0, pendingCount, errors: [] };
    }

    const retryMap = new Map<number, number>();

    for (const mutation of claimedBatch) {
      const mutationId = mutation.id;
      let success = false;
      let lastError = '';

      while (!success) {
        const attempts = retryMap.get(mutationId) || 0;

        if (attempts > cfg.maxRetries) {
          failedCount++;
          errors.push({ id: mutationId, error: lastError });
          // Fail-closed: freeze queue until operator intervention
          await markMutationBlocked(mutationId, `Max retries (${cfg.maxRetries}) exceeded: ${lastError}`);
          broadcastStatus('BLOCKED', pendingCount - syncedCount, lastError);
          return {
            success: false,
            syncedCount,
            failedCount,
            pendingCount: pendingCount - syncedCount,
            isBlocked: true,
            blockedReason: lastError,
            errors,
          };
        }

        try {
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            broadcastStatus('OFFLINE', pendingCount - syncedCount);
            return {
              success: false,
              syncedCount,
              failedCount,
              pendingCount: pendingCount - syncedCount,
              errors: [...errors, { id: mutationId, error: 'Network went offline during sync' }],
            };
          }

          const executorFn = cfg.executor || defaultVaultToolExecutor;
          const result = await executorFn(mutation);

          if (result.ok) {
            await markMutationSettled(mutationId);
            success = true;
            syncedCount++;
          } else {
            lastError = result.error || `Failure status ${result.status}`;

            // Check non-retryable 4xx rejection (Contract A)
            if (result.nonRetryable || (result.status >= 400 && result.status < 500)) {
              failedCount++;
              errors.push({ id: mutationId, error: lastError });
              await markMutationBlocked(mutationId, `NON_RETRYABLE_ERROR: ${lastError}`);
              broadcastStatus('BLOCKED', pendingCount - syncedCount, lastError);
              return {
                success: false,
                syncedCount,
                failedCount,
                pendingCount: pendingCount - syncedCount,
                isBlocked: true,
                blockedReason: lastError,
                errors,
              };
            }

            throw new Error(lastError);
          }
        } catch (err: any) {
          lastError = err?.message || 'Unknown network error';
          const newAttempts = attempts + 1;
          retryMap.set(mutationId, newAttempts);

          if (newAttempts <= cfg.maxRetries) {
            const backoff = Math.min(
              cfg.maxBackoffMs,
              cfg.initialBackoffMs * Math.pow(2, newAttempts - 1)
            );
            const jitteredBackoff = backoff + Math.random() * 5;
            await new Promise((r) => setTimeout(r, jitteredBackoff));
          }
        }
      }
    }

    const remainingPending = await getPendingMutations(ownerId);
    broadcastStatus('IDLE', remainingPending.length);

    return {
      success: failedCount === 0,
      syncedCount,
      failedCount,
      pendingCount: remainingPending.length,
      errors,
    };
  } catch (err: any) {
    broadcastStatus('IDLE', 0);
    return {
      success: false,
      syncedCount,
      failedCount: failedCount + 1,
      pendingCount: 0,
      errors: [...errors, { id: 0, error: err?.message || 'Sync worker error' }],
    };
  }
}

async function runAutoSyncLoop() {
  if (syncInProgress) return;
  syncInProgress = true;
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      broadcastStatus('OFFLINE', 0);
      return;
    }
    await triggerManualSync();
  } finally {
    syncInProgress = false;
  }
}

export function startSyncWorker(config?: SyncWorkerConfig): void {
  if (config) {
    currentConfig = {
      httpEndpoint: config.httpEndpoint ?? currentConfig.httpEndpoint,
      wsEndpoint: config.wsEndpoint ?? currentConfig.wsEndpoint,
      ownerId: config.ownerId ?? currentConfig.ownerId,
      workerId: config.workerId ?? currentConfig.workerId,
      batchSize: config.batchSize ?? currentConfig.batchSize,
      leaseDurationMs: config.leaseDurationMs ?? currentConfig.leaseDurationMs,
      maxRetries: config.maxRetries ?? currentConfig.maxRetries,
      initialBackoffMs: config.initialBackoffMs ?? currentConfig.initialBackoffMs,
      maxBackoffMs: config.maxBackoffMs ?? currentConfig.maxBackoffMs,
      executor: config.executor ?? currentConfig.executor,
    };
  }

  if (active) return;
  active = true;

  if (typeof window !== 'undefined') {
    onlineListener = () => {
      broadcastStatus('IDLE', 0);
      runAutoSyncLoop();
    };

    offlineListener = () => {
      broadcastStatus('OFFLINE', 0);
    };

    window.addEventListener('online', onlineListener);
    window.addEventListener('offline', offlineListener);
  }

  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    runAutoSyncLoop();
  } else {
    broadcastStatus('OFFLINE', 0);
  }
}

export function stopSyncWorker(): void {
  if (!active) return;
  active = false;

  if (typeof window !== 'undefined') {
    if (onlineListener) {
      window.removeEventListener('online', onlineListener);
      onlineListener = null;
    }
    if (offlineListener) {
      window.removeEventListener('offline', offlineListener);
      offlineListener = null;
    }
  }

  broadcastStatus('IDLE', 0);
}

export async function unblockSyncQueue(ownerId?: string): Promise<number> {
  const count = await unblockQueue(ownerId || currentConfig.ownerId);
  broadcastStatus('IDLE', 0);
  return count;
}
