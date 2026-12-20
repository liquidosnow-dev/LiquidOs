/**
 * Vitest Test Suite for Sovereign Local-First IndexedDB Store (src/utils/indexedDbStore.test.ts)
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  putBlob,
  getBlob,
  putDocument,
  getDocument,
  enqueueMutation,
  claimOutboxBatch,
  getPendingMutations,
  markMutationSettled,
  markMutationBlocked,
  unblockQueue,
  isQueueBlocked,
  getOutboxStatus,
  clearStore,
} from './indexedDbStore';

describe('Sovereign Local-First IndexedDB Substrate', () => {
  beforeEach(async () => {
    await clearStore('blobs');
    await clearStore('documents');
    await clearStore('outbox');
    await clearStore('ledger');
    await unblockQueue();
  });

  it('stores and retrieves content-addressed blobs by SHA-256 hash', async () => {
    const bytes = new TextEncoder().encode('Hello Sovereign Substrate');
    const hash = await putBlob(bytes, 'text/plain');

    expect(typeof hash).toBe('string');
    expect(hash.length).toBe(64); // SHA-256 hex length

    const retrieved = await getBlob(hash);
    expect(retrieved).not.toBeNull();
    expect(new TextDecoder().decode(retrieved!)).toBe('Hello Sovereign Substrate');

    const missing = await getBlob('nonexistenthash');
    expect(missing).toBeNull();
  });

  it('enforces Plane IV content-hash parity before persistence', async () => {
    const bytes = new TextEncoder().encode('Plane IV Data');
    const validHash = await putBlob(bytes, 'text/plain');

    // Mismatched expected hash must be rejected
    await expect(putBlob(bytes, 'text/plain', '0'.repeat(64))).rejects.toThrow(
      /PLANE_IV_INTEGRITY_VIOLATION/
    );

    // Matching expected hash succeeds
    const okHash = await putBlob(bytes, 'text/plain', validHash);
    expect(okHash).toBe(validHash);
  });

  it('stores and retrieves structured documents', async () => {
    const doc = { title: 'Mercury Spec v1', version: 4.2 };
    await putDocument('specs', 'mercury-1', doc);

    const fetched = await getDocument<{ title: string; version: number }>('specs', 'mercury-1');
    expect(fetched).toEqual(doc);

    const missing = await getDocument('specs', 'nonexistent');
    expect(missing).toBeNull();
  });

  it('manages mutation outbox lifecycle with monotonic order and atomic claims', async () => {
    const m1Id = await enqueueMutation({
      ownerId: 'owner-alice',
      type: 'FIRST_ACTION',
      payload: { step: 1 },
    });
    const m2Id = await enqueueMutation({
      ownerId: 'owner-alice',
      type: 'SECOND_ACTION',
      payload: { step: 2 },
    });

    const pending = await getPendingMutations('owner-alice');
    expect(pending.length).toBe(2);
    expect(pending[0].id).toBe(m1Id);
    expect(pending[0].order).toBe(1);
    expect(pending[1].id).toBe(m2Id);
    expect(pending[1].order).toBe(2);

    // Atomic claim by Worker A
    const claimedByA = await claimOutboxBatch({
      ownerId: 'owner-alice',
      limit: 1,
      leaseDurationMs: 5000,
      workerId: 'worker-A',
    });
    expect(claimedByA.length).toBe(1);
    expect(claimedByA[0].id).toBe(m1Id);
    expect(claimedByA[0].status).toBe('CLAIMED');

    // Worker B attempts to claim: since m1Id is currently leased, FIFO ensures Worker B does not skip ahead to m2Id
    const claimedByB = await claimOutboxBatch({
      ownerId: 'owner-alice',
      limit: 1,
      leaseDurationMs: 5000,
      workerId: 'worker-B',
    });
    expect(claimedByB.length).toBe(0);

    // Worker A finishes m1Id
    await markMutationSettled(m1Id);

    // Now Worker B can claim m2Id
    const claimedM2 = await claimOutboxBatch({
      ownerId: 'owner-alice',
      limit: 1,
      leaseDurationMs: 5000,
      workerId: 'worker-B',
    });
    expect(claimedM2.length).toBe(1);
    expect(claimedM2[0].id).toBe(m2Id);

    await markMutationSettled(m2Id);

    const status = await getOutboxStatus('owner-alice');
    expect(status.pending).toBe(0);
    expect(status.replayed).toBe(2);
  });

  it('freezes outbox queue upon non-retryable error and unblocks upon operator intervention', async () => {
    const id = await enqueueMutation({
      ownerId: 'owner-bob',
      type: 'RISKY_MUTATION',
      payload: {},
    });

    await markMutationBlocked(id, 'NON_RETRYABLE_403: Forbidden capability');

    const blockedCheck = await isQueueBlocked('owner-bob');
    expect(blockedCheck.blocked).toBe(true);
    expect(blockedCheck.blockedReason).toContain('NON_RETRYABLE_403');

    // Attempting to claim from a blocked queue returns empty
    const claimed = await claimOutboxBatch({ ownerId: 'owner-bob' });
    expect(claimed.length).toBe(0);

    // Operator unblocks the queue
    const unblockedCount = await unblockQueue('owner-bob');
    expect(unblockedCount).toBe(1);

    const recheck = await isQueueBlocked('owner-bob');
    expect(recheck.blocked).toBe(false);

    // Can claim again after unblocking
    const reClaimed = await claimOutboxBatch({ ownerId: 'owner-bob' });
    expect(reClaimed.length).toBe(1);
  });
});
