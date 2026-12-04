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
  getPendingMutations,
  markMutationSettled,
  clearStore,
} from './indexedDbStore';

describe('Sovereign Local-First IndexedDB Substrate', () => {
  beforeEach(async () => {
    await clearStore('blobs');
    await clearStore('documents');
    await clearStore('outbox');
    await clearStore('ledger');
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

  it('stores and retrieves structured documents', async () => {
    const doc = { title: 'Mercury Spec v1', version: 4.2 };
    await putDocument('specs', 'mercury-1', doc);

    const fetched = await getDocument<{ title: string; version: number }>('specs', 'mercury-1');
    expect(fetched).toEqual(doc);

    const missing = await getDocument('specs', 'nonexistent');
    expect(missing).toBeNull();
  });

  it('manages mutation outbox lifecycle (enqueue, fetch pending, settle)', async () => {
    const mutationId = await enqueueMutation({ type: 'CREATE_RECORD', payload: { id: 99 } });
    expect(typeof mutationId).toBe('number');

    const pending = await getPendingMutations();
    expect(pending.length).toBe(1);
    expect(pending[0].type).toBe('CREATE_RECORD');

    await markMutationSettled(pending[0].id);

    const pendingAfter = await getPendingMutations();
    expect(pendingAfter.length).toBe(0);
  });
});
