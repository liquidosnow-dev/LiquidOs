import type { AuditLedgerEntry } from '../types/index.ts';

/**
 * Fast synchronous SHA-256 hex string generator (browser- and Node-safe, zero dependencies).
 * Operates directly on raw bytes so binary inputs (e.g. RFC 6962 prefixes/hashes) are never corrupted.
 */
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA256_W = new Uint32Array(64);
const UTF8_ENCODER = new TextEncoder();

export function sha256BytesHex(bytes: Uint8Array): string {
  const len = bytes.length;
  const paddedLen = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[len] = 0x80;

  const bitLen = len * 8;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = SHA256_W;
  const k = SHA256_K;

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
      const s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + k[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return (
    h0.toString(16).padStart(8, '0') +
    h1.toString(16).padStart(8, '0') +
    h2.toString(16).padStart(8, '0') +
    h3.toString(16).padStart(8, '0') +
    h4.toString(16).padStart(8, '0') +
    h5.toString(16).padStart(8, '0') +
    h6.toString(16).padStart(8, '0') +
    h7.toString(16).padStart(8, '0')
  );
}

export function sha256Hex(input: string): string {
  return sha256BytesHex(UTF8_ENCODER.encode(input));
}

/**
 * Appends a tamper-evident entry to the Liquid Mercury SHA-256 Audit Ledger
 */
export function appendAuditLedger(
  ledger: AuditLedgerEntry[],
  action: string,
  entityId: string,
  author: string,
  data: any
): { ledger: AuditLedgerEntry[]; newEntry: AuditLedgerEntry } {
  const previousHash = ledger.length > 0 ? ledger[ledger.length - 1].hash : '0000000000000000000000000000000000000000000000000000000000000000';
  const index = ledger.length;
  const timestamp = Date.now();

  const serializedData = typeof data === 'string' ? data : JSON.stringify(data);
  const payloadToHash = `${index}:${action}:${entityId}:${author}:${timestamp}:${serializedData}:${previousHash}`;
  const hash = sha256Hex(payloadToHash);

  const newEntry: AuditLedgerEntry = {
    index,
    action,
    entityId,
    author,
    timestamp,
    data,
    previousHash,
    hash,
  };

  return {
    ledger: [...ledger, newEntry],
    newEntry,
  };
}

/**
 * Validates the cryptographic integrity of the entire audit ledger chain
 */
export function verifyAuditLedgerIntegrity(ledger: AuditLedgerEntry[]): { valid: boolean; corruptedIndex?: number } {
  for (let i = 0; i < ledger.length; i++) {
    const entry = ledger[i];
    const expectedPrev = i === 0 ? '0000000000000000000000000000000000000000000000000000000000000000' : ledger[i - 1].hash;

    if (entry.previousHash !== expectedPrev) {
      return { valid: false, corruptedIndex: i };
    }

    const serializedData = typeof entry.data === 'string' ? entry.data : JSON.stringify(entry.data);
    const payloadToHash = `${entry.index}:${entry.action}:${entry.entityId}:${entry.author}:${entry.timestamp}:${serializedData}:${entry.previousHash}`;
    const calculatedHash = sha256Hex(payloadToHash);

    if (calculatedHash !== entry.hash) {
      return { valid: false, corruptedIndex: i };
    }
  }
  return { valid: true };
}

/**
 * Simulates AES-GCM 256-bit encryption at rest
 */
export function simulateAesGcmEncrypt(plaintext: string): { ciphertext: string; iv: string; tag: string; algorithm: string } {
  const iv = Array.from({ length: 12 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join('');
  const tag = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join('');
  // Simple obfuscated base64 simulation representing encrypted block
  let encoded: string;
  try {
    encoded = btoa(unescape(encodeURIComponent(plaintext)));
  } catch {
    encoded = Buffer.from(plaintext).toString('base64');
  }

  return {
    ciphertext: `enc_v1:${encoded}`,
    iv,
    tag,
    algorithm: 'AES-256-GCM',
  };
}

/**
 * Simulates MFA TOTP 6-digit verification
 */
export function verifyMfaCode(enteredCode: string): boolean {
  const cleaned = enteredCode.replace(/\s+/g, '');
  // Validates any 6-digit number (in demo mode: 123456 or matching regular numeric 6-digit format)
  return /^[0-9]{6}$/.test(cleaned);
}
