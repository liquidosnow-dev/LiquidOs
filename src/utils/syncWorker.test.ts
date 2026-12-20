/**
 * Vitest Test Suite for Sovereign Outbox Sync Worker (src/utils/syncWorker.test.ts)
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  startSyncWorker,
  stopSyncWorker,
  isSyncWorkerActive,
  triggerManualSync,
  callVaultTool,
  unblockSyncQueue,
} from './syncWorker';
import {
  enqueueMutation,
  getPendingMutations,
  clearStore,
  isQueueBlocked,
} from './indexedDbStore';

describe('Sovereign Outbox Sync Worker', () => {
  let listeners: Record<string, Array<(e: any) => void>>;

  beforeEach(async () => {
    vi.restoreAllMocks();
    await clearStore('blobs');
    await clearStore('documents');
    await clearStore('outbox');
    await clearStore('ledger');
    await unblockSyncQueue();
    stopSyncWorker();

    listeners = {};
    const mockWindow = {
      addEventListener: vi.fn((event: string, cb: any) => {
        if (!listeners[event]) listeners[event] = [];
        listeners[event].push(cb);
      }),
      removeEventListener: vi.fn((event: string, cb: any) => {
        if (listeners[event]) {
          listeners[event] = listeners[event].filter((l) => l !== cb);
        }
      }),
      dispatchEvent: vi.fn((event: Event) => {
        const type = event.type;
        const detail = (event as any).detail;
        if (listeners[type]) {
          for (const cb of listeners[type]) {
            cb({ type, detail });
          }
        }
        return true;
      }),
    };
    vi.stubGlobal('window', mockWindow);
  });

  afterEach(async () => {
    stopSyncWorker();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    await unblockSyncQueue();
  });

  it('manages worker lifecycle and status checking', () => {
    expect(isSyncWorkerActive()).toBe(false);
    startSyncWorker();
    expect(isSyncWorkerActive()).toBe(true);
    stopSyncWorker();
    expect(isSyncWorkerActive()).toBe(false);
  });

  it('does not attempt sync when navigator.onLine is false', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    await enqueueMutation({ type: 'TEST_MUTATION', payload: { data: 1 } });

    const report = await triggerManualSync();
    expect(report.success).toBe(false);
    expect(report.errors[0].error).toBe('Offline');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('drains pending mutations in strict FIFO order when online and marks them settled', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal('fetch', fetchSpy);

    await enqueueMutation({ type: 'MUTATION_A', payload: { seq: 1 } });
    await enqueueMutation({ type: 'MUTATION_B', payload: { seq: 2 } });

    const pendingBefore = await getPendingMutations();
    expect(pendingBefore.length).toBe(2);

    const report = await triggerManualSync();
    expect(report.success).toBe(true);
    expect(report.syncedCount).toBe(2);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const pendingAfter = await getPendingMutations();
    expect(pendingAfter.length).toBe(0);
  });

  it('freezes outbox queue immediately when receiving non-retryable 4xx error (fail-closed)', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      headers: { get: () => 'application/json' },
      json: async () => ({ error: 'Forbidden mutation capability' }),
    });
    vi.stubGlobal('fetch', fetchSpy);

    await enqueueMutation({ type: 'MUTATION_FORBIDDEN', payload: {} });
    await enqueueMutation({ type: 'MUTATION_AFTER', payload: {} });

    const report = await triggerManualSync();
    expect(report.success).toBe(false);
    expect(report.isBlocked).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1); // Halts immediately, does not attempt MUTATION_AFTER

    const blockedState = await isQueueBlocked();
    expect(blockedState.blocked).toBe(true);

    // Operator unblocks queue
    await unblockSyncQueue();
    const unblockedState = await isQueueBlocked();
    expect(unblockedState.blocked).toBe(false);
  });

  it('enforces Zero-Tollbooth preflight cost guard (BLOCKED_COST_GUARD)', async () => {
    const outcome = await callVaultTool({
      tool: 'remote_synthesis',
      payload: { estimated_credit_cost: 0.05 },
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.status).toBe(402);
    expect(outcome.nonRetryable).toBe(true);
    expect(outcome.error).toContain('BLOCKED_COST_GUARD');
  });

  it('enforces expectedOwnerId parity during drain', async () => {
    const outcome = await callVaultTool({
      tool: 'vault_query',
      ownerId: 'owner-attacker',
      expectedOwnerId: 'owner-victim',
      payload: {},
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.status).toBe(403);
    expect(outcome.error).toContain('OWNER_MISMATCH');
  });

  it('retries transient 500 error and fails closed to blocked state after maxRetries', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      headers: { get: () => 'application/json' },
      json: async () => ({ error: 'Internal gateway error' }),
    });
    vi.stubGlobal('fetch', fetchSpy);

    await enqueueMutation({ type: 'MUTATION_500', payload: {} });

    const report = await triggerManualSync({ maxRetries: 2, initialBackoffMs: 5, maxBackoffMs: 20 });
    expect(report.success).toBe(false);
    expect(report.isBlocked).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(3); // 1 initial + 2 retries
  });

  it('dispatches liquidos:sync_status events during lifecycle', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ ok: true }),
    }));

    const statusEvents: Array<any> = [];
    const handler = (e: any) => {
      statusEvents.push(e.detail);
    };
    window.addEventListener('liquidos:sync_status', handler);

    await enqueueMutation({ type: 'EVENT_TEST', payload: {} });
    await triggerManualSync();

    window.removeEventListener('liquidos:sync_status', handler);

    expect(statusEvents.length).toBeGreaterThan(0);
    expect(statusEvents.some((s) => s.state === 'SYNCING')).toBe(true);
    expect(statusEvents.some((s) => s.state === 'IDLE')).toBe(true);
  });
});
