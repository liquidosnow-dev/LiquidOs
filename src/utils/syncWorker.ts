/**
 * Sovereign Outbox Sync Worker (src/utils/syncWorker.ts)
 * 
 * Automatically synchronizes pending offline mutations from IndexedDB's outbox
 * when network connectivity transitions to online, with exponential backoff retry.
 */

import { getPendingMutations, markMutationSettled, markMutationFailed } from './indexedDbStore';

export interface SyncWorkerConfig {
  httpEndpoint?: string;
  wsEndpoint?: string;
  maxRetries?: number;
  initialBackoffMs?: number;
  maxBackoffMs?: number;
}

export interface SyncReport {
  success: boolean;
  syncedCount: number;
  failedCount: number;
  pendingCount: number;
  errors: Array<{ id: number; error: string }>;
}

let active = false;
let currentConfig: Required<SyncWorkerConfig> = {
  httpEndpoint: '/api/sync/outbox',
  wsEndpoint: '',
  maxRetries: 3,
  initialBackoffMs: 1000,
  maxBackoffMs: 30000,
};

let onlineListener: (() => void) | null = null;
let offlineListener: (() => void) | null = null;
let syncInProgress = false;

export function isSyncWorkerActive(): boolean {
  return active;
}

function broadcastStatus(state: 'IDLE' | 'SYNCING' | 'OFFLINE', pendingCount: number) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('liquidos:sync_status', {
        detail: { state, pendingCount },
      })
    );
  }
}

export async function triggerManualSync(config?: SyncWorkerConfig): Promise<SyncReport> {
  const cfg = config ? { ...currentConfig, ...config } : currentConfig;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    broadcastStatus('OFFLINE', 0);
    return { success: false, syncedCount: 0, failedCount: 0, pendingCount: 0, errors: [{ id: 0, error: 'Offline' }] };
  }

  broadcastStatus('SYNCING', 0);
  let syncedCount = 0;
  let failedCount = 0;
  const errors: Array<{ id: number; error: string }> = [];

  try {
    const pending = await getPendingMutations();
    const pendingCount = pending.length;
    broadcastStatus('SYNCING', pendingCount);

    if (pendingCount === 0) {
      broadcastStatus('IDLE', 0);
      return { success: true, syncedCount: 0, failedCount: 0, pendingCount: 0, errors: [] };
    }

    const retryMap = new Map<number, number>();

    for (const mutation of pending) {
      const mutationId = mutation.id;
      let success = false;
      let lastError = '';

      while (!success) {
        const attempts = retryMap.get(mutationId) || 0;
        if (attempts > cfg.maxRetries) {
          failedCount++;
          errors.push({ id: mutationId, error: lastError });
          try {
            await markMutationFailed(mutationId);
          } catch {}
          break;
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

          const response = await fetch(cfg.httpEndpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              id: mutationId,
              type: mutation.type,
              payload: mutation.payload,
            }),
          });

          if (response.ok) {
            await markMutationSettled(mutationId);
            success = true;
            syncedCount++;
          } else {
            throw new Error(`HTTP Error status ${response.status}`);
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

    const remainingPending = await getPendingMutations();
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
      maxRetries: config.maxRetries ?? currentConfig.maxRetries,
      initialBackoffMs: config.initialBackoffMs ?? currentConfig.initialBackoffMs,
      maxBackoffMs: config.maxBackoffMs ?? currentConfig.maxBackoffMs,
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
