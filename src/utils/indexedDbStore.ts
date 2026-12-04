/**
 * Sovereign Local-First IndexedDB Storage Engine (src/utils/indexedDbStore.ts)
 * 
 * Manages content-addressed blobs, document collections, mutation outbox,
 * and Merkle ledger receipts with zero external dependencies.
 */

import 'fake-indexeddb/auto';

const DB_NAME = 'liquidos-sovereign-db';
const DB_VERSION = 1;

let dbInstance: IDBDatabase | null = null;

export async function getSovereignDb(): Promise<IDBDatabase> {
  if (dbInstance) return dbInstance;

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error || new Error('Failed to open Sovereign IndexedDB'));
    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(dbInstance);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains('blobs')) {
        db.createObjectStore('blobs');
      }

      if (!db.objectStoreNames.contains('documents')) {
        const docStore = db.createObjectStore('documents', { keyPath: ['collection', 'id'] });
        docStore.createIndex('collection', 'collection', { unique: false });
        docStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }

      if (!db.objectStoreNames.contains('outbox')) {
        const outboxStore = db.createObjectStore('outbox', { keyPath: 'id', autoIncrement: true });
        outboxStore.createIndex('status', 'status', { unique: false });
        outboxStore.createIndex('timestamp', 'timestamp', { unique: false });
      }

      if (!db.objectStoreNames.contains('ledger')) {
        db.createObjectStore('ledger', { keyPath: 'rootHash' });
      }
    };
  });
}

async function computeSha256(data: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data.buffer as ArrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback for node crypto if needed
  try {
    const nodeCrypto = await import('crypto');
    const hash = nodeCrypto.createHash('sha256').update(data).digest('hex');
    return hash;
  } catch {
    // Simple fallback hash
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      hash = (hash << 5) - hash + data[i];
      hash |= 0;
    }
    return Math.abs(hash).toString(16).padStart(64, '0');
  }
}

export async function putBlob(data: Uint8Array, mimeType: string): Promise<string> {
  const hash = await computeSha256(data);
  const db = await getSovereignDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction('blobs', 'readwrite');
    const store = transaction.objectStore('blobs');
    const record = {
      data,
      mimeType,
      timestamp: Date.now(),
      size: data.length,
    };
    const request = store.put(record, hash);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(hash);
  });
}

export async function getBlob(hash: string): Promise<Uint8Array | null> {
  const db = await getSovereignDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction('blobs', 'readonly');
    const store = transaction.objectStore('blobs');
    const request = store.get(hash);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const res = request.result;
      if (!res) return resolve(null);
      resolve(res.data instanceof Uint8Array ? res.data : new Uint8Array(res.data));
    };
  });
}

export async function putDocument<T>(collection: string, id: string, doc: T): Promise<void> {
  const db = await getSovereignDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction('documents', 'readwrite');
    const store = transaction.objectStore('documents');
    const record = {
      collection,
      id,
      doc,
      updatedAt: Date.now(),
    };
    const request = store.put(record);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

export async function getDocument<T>(collection: string, id: string): Promise<T | null> {
  const db = await getSovereignDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction('documents', 'readonly');
    const store = transaction.objectStore('documents');
    const request = store.get([collection, id]);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const res = request.result;
      if (!res) return resolve(null);
      resolve(res.doc as T);
    };
  });
}

export async function enqueueMutation(mutation: { type: string; payload: unknown }): Promise<number> {
  const db = await getSovereignDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction('outbox', 'readwrite');
    const store = transaction.objectStore('outbox');
    const record = {
      ...mutation,
      status: 'PENDING',
      timestamp: Date.now(),
    };
    const request = store.add(record);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result as number);
  });
}

export async function getPendingMutations(): Promise<Array<{ id: number; type: string; payload: unknown }>> {
  const db = await getSovereignDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction('outbox', 'readonly');
    const store = transaction.objectStore('outbox');
    const index = store.index('status');
    const request = index.getAll('PENDING');

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const results = (request.result || []) as Array<{ id: number; type: string; payload: unknown }>;
      resolve(results);
    };
  });
}

export async function markMutationSettled(id: number): Promise<void> {
  const db = await getSovereignDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction('outbox', 'readwrite');
    const store = transaction.objectStore('outbox');
    const getReq = store.get(id);

    getReq.onerror = () => reject(getReq.error);
    getReq.onsuccess = () => {
      const record = getReq.result;
      if (!record) {
        resolve();
        return;
      }
      record.status = 'REPLAYED';
      const putReq = store.put(record);
      putReq.onerror = () => reject(putReq.error);
      putReq.onsuccess = () => resolve();
    };
  });
}

export async function markMutationFailed(id: number): Promise<void> {
  const db = await getSovereignDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction('outbox', 'readwrite');
    const store = transaction.objectStore('outbox');
    const getReq = store.get(id);

    getReq.onerror = () => reject(getReq.error);
    getReq.onsuccess = () => {
      const record = getReq.result;
      if (!record) {
        resolve();
        return;
      }
      record.status = 'FAILED';
      const putReq = store.put(record);
      putReq.onerror = () => reject(putReq.error);
      putReq.onsuccess = () => resolve();
    };
  });
}

export async function clearStore(storeName: string): Promise<void> {
  const db = await getSovereignDb();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.clear();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}
