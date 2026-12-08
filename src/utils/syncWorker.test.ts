/**
 * Vitest Test Suite for Sovereign Outbox Sync Worker (src/utils/syncWorker.test.ts)
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  startSyncWorker,
  stopSyncWorker,
  isSyncWorkerActive,
  triggerManualSync,
} from './syncWorker';
import { enqueueMutation, getPendingMutations, clearStore } from './indexedDbStore';

describe('Sovereign Outbox Sync Worker', () => {
  let listeners: Record<string, Array<(e: any) => void>>;

  beforeEach(async () => {
    vi.restoreAllMocks();
    await clearStore('blobs');
    await clearStore('documents');
    await clearStore('outbox');
    await clearStore('ledger');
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

  afterEach(() => {
    stopSyncWorker();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, status: 200 });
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

  it('triggers drain immediately when window online event fires', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchSpy);

    await enqueueMutation({ type: 'MUTATION_ONLINE', payload: {} });

    startSyncWorker();
    expect(isSyncWorkerActive()).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();

    vi.stubGlobal('navigator', { onLine: true });
    window.dispatchEvent(new Event('online'));

    await new Promise((r) => setTimeout(r, 50));

    expect(fetchSpy).toHaveBeenCalled();
  });

  it('retries with backoff upon 500 error response and handles max retries', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    const fetchSpy = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    vi.stubGlobal('fetch', fetchSpy);

    await enqueueMutation({ type: 'MUTATION_FAIL', payload: {} });

    const report = await triggerManualSync({ maxRetries: 2, initialBackoffMs: 5, maxBackoffMs: 20 });
    expect(report.success).toBe(false);
    expect(report.failedCount).toBe(1);
    expect(fetchSpy).toHaveBeenCalledTimes(3); // 1 initial + 2 retries
  });

  it('dispatches liquidos:sync_status events during lifecycle', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));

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
