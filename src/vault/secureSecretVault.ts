/**
 * Authenticated Secret Custody Vault (src/vault/secureSecretVault.ts)
 *
 * Replaces simulated Math.random()/base64 obfuscation with real WebCrypto AES-256-GCM
 * authenticated encryption, cryptographically random 96-bit IVs, AAD binding,
 * ephemeral `SecretHandle` references for the Text Plane, TTL/lease enforcement,
 * and deterministic `Uint8Array` zeroization on seal & lease exit.
 */

import type { ArtifactPlatform } from '../artifacts/artifactStore';

export type SecretKind =
  | 'apple_p12'
  | 'apple_p12_passphrase'
  | 'apple_mobileprovision'
  | 'android_keystore'
  | 'android_keystore_passphrase'
  | 'ed25519_private_key'
  | 'generic_secret';

export interface SecretHandle {
  secretId: string;
  kind: SecretKind;
  platform: ArtifactPlatform;
  label: string;
  fingerprintSha256: string;
  byteLength: number;
  createdAt: number;
  expiresAt: number | null;
  maxLeases: number | null;
  leasesUsed: number;
}

export class SecretVaultError extends Error {
  readonly code:
    | 'ERR_WEBCRYPTO_UNAVAILABLE'
    | 'ERR_EMPTY_SECRET'
    | 'ERR_SECRET_NOT_FOUND'
    | 'ERR_SECRET_EXPIRED'
    | 'ERR_SECRET_LEASE_EXHAUSTED'
    | 'ERR_SECRET_TAMPERED';

  constructor(code: SecretVaultError['code'], message: string) {
    super(message);
    this.name = 'SecretVaultError';
    this.code = code;
  }
}

interface SealedEnvelopeRecord {
  handle: SecretHandle;
  iv: Uint8Array;
  ciphertext: Uint8Array;
  aad: Uint8Array;
}

function getSubtle(): SubtleCrypto {
  const g: any = globalThis as any;
  const subtle: SubtleCrypto | undefined = g?.crypto?.subtle;
  if (!subtle) {
    throw new SecretVaultError(
      'ERR_WEBCRYPTO_UNAVAILABLE',
      'WebCrypto crypto.subtle is required for AES-256-GCM secret custody.'
    );
  }
  return subtle;
}

function getRandomBytes(length: number): Uint8Array {
  const g: any = globalThis as any;
  if (!g?.crypto?.getRandomValues) {
    throw new SecretVaultError(
      'ERR_WEBCRYPTO_UNAVAILABLE',
      'crypto.getRandomValues is required for CSPRNG IV generation.'
    );
  }
  const out = new Uint8Array(length);
  g.crypto.getRandomValues(out);
  return out;
}

function toArrayBuffer(u8: Uint8Array): ArrayBuffer {
  const ab = new ArrayBuffer(u8.byteLength);
  new Uint8Array(ab).set(u8);
  return ab;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function zeroizeBuffer(buf: Uint8Array | null | undefined): void {
  if (buf && buf.byteLength > 0) {
    buf.fill(0);
  }
}

export class SecureSecretVault {
  private masterKeyPromise: Promise<CryptoKey> | null = null;
  private readonly records = new Map<string, SealedEnvelopeRecord>();

  private getMasterKey(): Promise<CryptoKey> {
    if (!this.masterKeyPromise) {
      const subtle = getSubtle();
      // Ephemeral non-extractable 256-bit AES-GCM key held only inside WebCrypto engine.
      this.masterKeyPromise = subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    }
    return this.masterKeyPromise;
  }

  /**
   * Seals sensitive key material into an authenticated AES-256-GCM envelope.
   * Immediately scrubs `secretBytes` with zeros before returning a safe `SecretHandle`.
   */
  async sealSecret(params: {
    secretBytes: Uint8Array;
    kind: SecretKind;
    platform: ArtifactPlatform;
    label: string;
    ttlMs?: number;
    maxLeases?: number;
  }): Promise<SecretHandle> {
    if (!params.secretBytes || params.secretBytes.byteLength === 0) {
      throw new SecretVaultError('ERR_EMPTY_SECRET', 'Secret payload cannot be empty.');
    }

    const subtle = getSubtle();
    const secretId = `sec_${bytesToHex(getRandomBytes(12))}`;
    const now = Date.now();
    const expiresAt =
      typeof params.ttlMs === 'number' && params.ttlMs > 0 ? now + params.ttlMs : null;
    const maxLeases =
      typeof params.maxLeases === 'number' && params.maxLeases > 0 ? params.maxLeases : null;

    const cleanLabel = String(params.label || 'ephemeral-secret').slice(0, 128);
    const aadStr = `LIQUIDOS_VAULT_V1|${secretId}|${params.kind}|${params.platform}|${cleanLabel}`;
    const aad = new TextEncoder().encode(aadStr);
    const iv = getRandomBytes(12);

    const plaintextCopy = toArrayBuffer(params.secretBytes);
    try {
      const digestAb = await subtle.digest('SHA-256', plaintextCopy);
      const fingerprintSha256 = bytesToHex(new Uint8Array(digestAb));
      const key = await this.getMasterKey();

      const cipherAb = await subtle.encrypt(
        { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(aad) },
        key,
        plaintextCopy
      );

      const handle: SecretHandle = {
        secretId,
        kind: params.kind,
        platform: params.platform,
        label: cleanLabel,
        fingerprintSha256,
        byteLength: params.secretBytes.byteLength,
        createdAt: now,
        expiresAt,
        maxLeases,
        leasesUsed: 0,
      };

      this.records.set(secretId, {
        handle,
        iv,
        ciphertext: new Uint8Array(cipherAb),
        aad,
      });

      return { ...handle };
    } finally {
      new Uint8Array(plaintextCopy).fill(0);
      zeroizeBuffer(params.secretBytes);
    }
  }

  getHandle(secretId: string): SecretHandle | null {
    const rec = this.records.get(secretId);
    return rec ? { ...rec.handle } : null;
  }

  /**
   * Unseals a secret for the duration of `consumer(plaintext)` and guarantees deterministic
   * zeroization of decrypted bytes immediately upon completion or error.
   */
  async leaseSecret<T>(
    secretId: string,
    consumer: (plaintext: Uint8Array, handle: SecretHandle) => Promise<T> | T
  ): Promise<T> {
    const rec = this.records.get(secretId);
    if (!rec) {
      throw new SecretVaultError('ERR_SECRET_NOT_FOUND', `Unknown secret handle: ${secretId}`);
    }
    if (rec.handle.expiresAt !== null && Date.now() > rec.handle.expiresAt) {
      this.revokeSecret(secretId);
      throw new SecretVaultError('ERR_SECRET_EXPIRED', `Secret ${secretId} has expired.`);
    }
    if (rec.handle.maxLeases !== null && rec.handle.leasesUsed >= rec.handle.maxLeases) {
      this.revokeSecret(secretId);
      throw new SecretVaultError(
        'ERR_SECRET_LEASE_EXHAUSTED',
        `Secret ${secretId} exceeded maxLeases=${rec.handle.maxLeases}.`
      );
    }

    const subtle = getSubtle();
    const key = await this.getMasterKey();
    let plainBuf: Uint8Array | null = null;

    try {
      const decryptedAb = await subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: toArrayBuffer(rec.iv),
          additionalData: toArrayBuffer(rec.aad),
        },
        key,
        toArrayBuffer(rec.ciphertext)
      );
      plainBuf = new Uint8Array(decryptedAb);
    } catch {
      throw new SecretVaultError(
        'ERR_SECRET_TAMPERED',
        `AES-GCM authentication failed for secret ${secretId}.`
      );
    }

    rec.handle.leasesUsed += 1;

    try {
      return await consumer(plainBuf, { ...rec.handle });
    } finally {
      zeroizeBuffer(plainBuf);
      if (rec.handle.maxLeases !== null && rec.handle.leasesUsed >= rec.handle.maxLeases) {
        this.revokeSecret(secretId);
      }
    }
  }

  revokeSecret(secretId: string): boolean {
    const rec = this.records.get(secretId);
    if (!rec) return false;
    this.records.delete(secretId);
    zeroizeBuffer(rec.iv);
    zeroizeBuffer(rec.ciphertext);
    zeroizeBuffer(rec.aad);
    return true;
  }

  destroyAll(): void {
    for (const id of Array.from(this.records.keys())) {
      this.revokeSecret(id);
    }
    this.masterKeyPromise = null;
  }
}
