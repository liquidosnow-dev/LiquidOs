/**
 * Streaming Binary Artifact Plane (src/artifacts/artifactStore.ts)
 *
 * Isolates binary payloads (.ipa, .apk, .aab, .app, .zip, .wasm) out of UTF-8 React/ProjectFile state.
 * The Text Plane (recursiveEngine / taskDelegator / contractRegistry) only exchanges compact
 * `ArtifactHandle` references + SHA-256 digests, never raw binary buffers.
 */

import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Readable } from 'stream';

export type ArtifactPlatform = 'ios' | 'android' | 'web_wasm' | 'desktop' | 'generic';

export type ArtifactFormat = 'ipa' | 'apk' | 'aab' | 'app' | 'zip' | 'wasm' | 'bin';

export type ArtifactStorageKind = 'server_temp_file' | 'memory_bytes';

export interface ArtifactHandle {
  handleId: string;
  sha256: string;
  byteLength: number;
  platform: ArtifactPlatform;
  format: ArtifactFormat;
  fileName: string;
  mimeType: string;
  storageKind: ArtifactStorageKind;
  createdAt: number;
  metadata?: Record<string, string | number | boolean>;
}

export interface ArtifactStoreOptions {
  rootDir?: string;
  maxArtifactBytes?: number;
  maxTotalBytes?: number;
  preferDiskBacking?: boolean;
}

export class ArtifactStoreError extends Error {
  readonly code:
    | 'ERR_EMPTY_ARTIFACT'
    | 'ERR_ARTIFACT_TOO_LARGE'
    | 'ERR_STORE_QUOTA_EXCEEDED'
    | 'ERR_ARTIFACT_NOT_FOUND'
    | 'ERR_ARTIFACT_TAMPERED'
    | 'ERR_INVALID_HANDLE';

  constructor(
    code: ArtifactStoreError['code'],
    message: string
  ) {
    super(message);
    this.name = 'ArtifactStoreError';
    this.code = code;
  }
}

const MIME_BY_FORMAT: Record<ArtifactFormat, string> = {
  ipa: 'application/octet-stream',
  apk: 'application/vnd.android.package-archive',
  aab: 'application/octet-stream',
  app: 'application/octet-stream',
  zip: 'application/zip',
  wasm: 'application/wasm',
  bin: 'application/octet-stream',
};

function sanitizeFileName(raw: string): string {
  const base = path.basename(String(raw || 'artifact.bin')).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base || 'artifact.bin';
}

function assertSafeHandleId(handleId: string): string {
  if (!/^art_[a-zA-Z0-9_-]{8,64}$/.test(handleId)) {
    throw new ArtifactStoreError('ERR_INVALID_HANDLE', `Invalid artifact handle id: ${handleId}`);
  }
  return handleId;
}

interface StoredEntry {
  handle: ArtifactHandle;
  diskPath?: string;
  bytes?: Uint8Array;
}

export class ArtifactStore {
  private readonly rootDir: string;
  private readonly maxArtifactBytes: number;
  private readonly maxTotalBytes: number;
  private readonly preferDiskBacking: boolean;
  private readonly entries = new Map<string, StoredEntry>();
  private totalBytes = 0;

  constructor(options: ArtifactStoreOptions = {}) {
    this.rootDir = path.resolve(
      options.rootDir || path.join(os.tmpdir(), 'liquidos-binary-artifacts')
    );
    this.maxArtifactBytes = Math.max(1024, options.maxArtifactBytes ?? 512 * 1024 * 1024);
    this.maxTotalBytes = Math.max(this.maxArtifactBytes, options.maxTotalBytes ?? 2 * 1024 * 1024 * 1024);
    this.preferDiskBacking = options.preferDiskBacking ?? true;
  }

  private resolveContainedPath(handleId: string): string {
    const safeId = assertSafeHandleId(handleId);
    const resolved = path.resolve(this.rootDir, `${safeId}.bin`);
    if (!resolved.startsWith(this.rootDir + path.sep)) {
      throw new ArtifactStoreError('ERR_INVALID_HANDLE', 'Artifact path escaped store root.');
    }
    return resolved;
  }

  private nextHandleId(): string {
    return `art_${crypto.randomBytes(12).toString('hex')}`;
  }

  /**
   * Stores an in-memory binary buffer (or streams it to temp disk when disk-backed).
   */
  async putBytes(
    bytes: Uint8Array,
    opts: {
      platform: ArtifactPlatform;
      format: ArtifactFormat;
      fileName: string;
      metadata?: Record<string, string | number | boolean>;
    }
  ): Promise<ArtifactHandle> {
    if (!bytes || bytes.byteLength === 0) {
      throw new ArtifactStoreError('ERR_EMPTY_ARTIFACT', 'Cannot store empty binary artifact.');
    }
    if (bytes.byteLength > this.maxArtifactBytes) {
      throw new ArtifactStoreError(
        'ERR_ARTIFACT_TOO_LARGE',
        `Artifact size ${bytes.byteLength} exceeds maxArtifactBytes=${this.maxArtifactBytes}.`
      );
    }
    if (this.totalBytes + bytes.byteLength > this.maxTotalBytes) {
      throw new ArtifactStoreError(
        'ERR_STORE_QUOTA_EXCEEDED',
        `Store quota exceeded (${this.totalBytes + bytes.byteLength} > ${this.maxTotalBytes}).`
      );
    }

    const handleId = this.nextHandleId();
    const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    const safeName = sanitizeFileName(opts.fileName);

    const handle: ArtifactHandle = {
      handleId,
      sha256,
      byteLength: bytes.byteLength,
      platform: opts.platform,
      format: opts.format,
      fileName: safeName,
      mimeType: MIME_BY_FORMAT[opts.format],
      storageKind: this.preferDiskBacking ? 'server_temp_file' : 'memory_bytes',
      createdAt: Date.now(),
      metadata: opts.metadata ? { ...opts.metadata } : undefined,
    };

    if (this.preferDiskBacking) {
      await fs.promises.mkdir(this.rootDir, { recursive: true, mode: 0o700 });
      const diskPath = this.resolveContainedPath(handleId);
      await fs.promises.writeFile(diskPath, bytes, { mode: 0o600 });
      this.entries.set(handleId, { handle, diskPath });
    } else {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      this.entries.set(handleId, { handle, bytes: copy });
    }

    this.totalBytes += bytes.byteLength;
    return { ...handle };
  }

  /**
   * Streams an arbitrary Node Readable stream directly to temp storage while hashing SHA-256
   * without buffering the entire payload in heap memory.
   */
  async putStream(
    stream: Readable,
    opts: {
      platform: ArtifactPlatform;
      format: ArtifactFormat;
      fileName: string;
      metadata?: Record<string, string | number | boolean>;
    }
  ): Promise<ArtifactHandle> {
    await fs.promises.mkdir(this.rootDir, { recursive: true, mode: 0o700 });
    const handleId = this.nextHandleId();
    const diskPath = this.resolveContainedPath(handleId);
    const hasher = crypto.createHash('sha256');
    const writer = fs.createWriteStream(diskPath, { mode: 0o600 });

    let byteLength = 0;

    try {
      for await (const chunk of stream) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        byteLength += buf.byteLength;
        if (byteLength > this.maxArtifactBytes) {
          throw new ArtifactStoreError(
            'ERR_ARTIFACT_TOO_LARGE',
            `Streamed artifact exceeded maxArtifactBytes=${this.maxArtifactBytes}.`
          );
        }
        if (this.totalBytes + byteLength > this.maxTotalBytes) {
          throw new ArtifactStoreError(
            'ERR_STORE_QUOTA_EXCEEDED',
            `Store quota exceeded while streaming artifact.`
          );
        }
        hasher.update(buf);
        if (!writer.write(buf)) {
          await new Promise<void>((resolve, reject) => {
            writer.once('drain', resolve);
            writer.once('error', reject);
          });
        }
      }

      if (byteLength === 0) {
        throw new ArtifactStoreError('ERR_EMPTY_ARTIFACT', 'Stream produced 0 bytes.');
      }

      await new Promise<void>((resolve, reject) => {
        writer.once('error', reject);
        writer.end(() => resolve());
      });
    } catch (err) {
      writer.destroy();
      await fs.promises.rm(diskPath, { force: true }).catch(() => undefined);
      throw err;
    }

    const sha256 = hasher.digest('hex');
    const handle: ArtifactHandle = {
      handleId,
      sha256,
      byteLength,
      platform: opts.platform,
      format: opts.format,
      fileName: sanitizeFileName(opts.fileName),
      mimeType: MIME_BY_FORMAT[opts.format],
      storageKind: 'server_temp_file',
      createdAt: Date.now(),
      metadata: opts.metadata ? { ...opts.metadata } : undefined,
    };

    this.entries.set(handleId, { handle, diskPath });
    this.totalBytes += byteLength;
    return { ...handle };
  }

  getHandle(handleId: string): ArtifactHandle | null {
    const entry = this.entries.get(handleId);
    return entry ? { ...entry.handle } : null;
  }

  listHandles(): ArtifactHandle[] {
    return Array.from(this.entries.values()).map((e) => ({ ...e.handle }));
  }

  getDiskPath(handleId: string): string | null {
    const entry = this.entries.get(handleId);
    return entry?.diskPath || null;
  }

  /**
   * Streams and recomputes SHA-256 against the immutable handle digest.
   * Fails closed with ERR_ARTIFACT_TAMPERED if bytes changed on disk or in memory.
   */
  async verifyDigest(handleId: string): Promise<ArtifactHandle> {
    const entry = this.entries.get(handleId);
    if (!entry) {
      throw new ArtifactStoreError('ERR_ARTIFACT_NOT_FOUND', `Unknown artifact handle: ${handleId}`);
    }

    const hasher = crypto.createHash('sha256');
    let observedBytes = 0;

    if (entry.diskPath) {
      let stream: fs.ReadStream;
      try {
        await fs.promises.access(entry.diskPath, fs.constants.R_OK);
        stream = fs.createReadStream(entry.diskPath);
      } catch {
        throw new ArtifactStoreError(
          'ERR_ARTIFACT_NOT_FOUND',
          `Backing file missing for artifact ${handleId}.`
        );
      }
      for await (const chunk of stream) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        observedBytes += buf.byteLength;
        hasher.update(buf);
      }
    } else if (entry.bytes) {
      observedBytes = entry.bytes.byteLength;
      hasher.update(entry.bytes);
    } else {
      throw new ArtifactStoreError('ERR_ARTIFACT_NOT_FOUND', `No backing payload for ${handleId}.`);
    }

    const actualSha = hasher.digest('hex');
    if (observedBytes !== entry.handle.byteLength || actualSha !== entry.handle.sha256) {
      throw new ArtifactStoreError(
        'ERR_ARTIFACT_TAMPERED',
        `Artifact ${handleId} integrity mismatch (expected sha256=${entry.handle.sha256}, observed=${actualSha}).`
      );
    }

    return { ...entry.handle };
  }

  async readBytes(handleId: string, opts?: { verify?: boolean }): Promise<Uint8Array> {
    const entry = this.entries.get(handleId);
    if (!entry) {
      throw new ArtifactStoreError('ERR_ARTIFACT_NOT_FOUND', `Unknown artifact handle: ${handleId}`);
    }
    if (opts?.verify !== false) {
      await this.verifyDigest(handleId);
    }
    if (entry.diskPath) {
      const buf = await fs.promises.readFile(entry.diskPath);
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    if (entry.bytes) {
      const copy = new Uint8Array(entry.bytes.byteLength);
      copy.set(entry.bytes);
      return copy;
    }
    throw new ArtifactStoreError('ERR_ARTIFACT_NOT_FOUND', `No backing payload for ${handleId}.`);
  }

  openReadStream(handleId: string): Readable {
    const entry = this.entries.get(handleId);
    if (!entry || !entry.diskPath) {
      throw new ArtifactStoreError(
        'ERR_ARTIFACT_NOT_FOUND',
        `No streamable disk backing for artifact ${handleId}.`
      );
    }
    return fs.createReadStream(entry.diskPath);
  }

  async dispose(handleId: string): Promise<boolean> {
    const entry = this.entries.get(handleId);
    if (!entry) return false;
    this.entries.delete(handleId);
    this.totalBytes = Math.max(0, this.totalBytes - entry.handle.byteLength);
    if (entry.bytes) {
      entry.bytes.fill(0);
    }
    if (entry.diskPath) {
      await fs.promises.rm(entry.diskPath, { force: true }).catch(() => undefined);
    }
    return true;
  }

  async disposeAll(): Promise<void> {
    const ids = Array.from(this.entries.keys());
    for (const id of ids) {
      await this.dispose(id);
    }
  }
}
