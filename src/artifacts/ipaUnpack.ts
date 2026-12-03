/**
 * Cross-Device Bounded Archive & IPA/APK/Bundle Unpacker (src/artifacts/ipaUnpack.ts)
 *
 * Parses ZIP-based application packages (.ipa, .apk, .aab, .zip) directly via ZIP Central
 * Directory records + Node `zlib` without invoking shell `unzip`.
 *
 * Enforces fail-closed security invariants:
 *  - Zip Slip rejection (traversal segments, leading '/', drive prefixes, backslashes, NUL bytes)
 *  - Symlink / Unix special-file rejection (externalAttributes S_IFLNK)
 *  - Bounded entry count, per-entry uncompressed cap, total uncompressed cap, & live ratio bomb guard
 *  - Multi-platform bundle inspection (iOS Payload/*.app + nested .appex/.framework/.dylib,
 *    Android AndroidManifest.xml + classes.dex + META-INF, Web/PWA manifest.webmanifest + .wasm)
 */

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import type { ArtifactPlatform } from './artifactStore';

export type ZipCompressionMethod = 0 | 8;

export interface ZipEntryRecord {
  entryName: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
  externalFileAttributes: number;
  isDirectory: boolean;
  isSymlink: boolean;
}

export interface UnpackBounds {
  maxEntries?: number;
  maxEntryBytes?: number;
  maxTotalUncompressedBytes?: number;
  maxCompressionRatio?: number;
  allowSymlinks?: boolean;
}

export interface UnpackedEntrySummary {
  entryName: string;
  compressedSize: number;
  actualUncompressedSize: number;
  compressionMethod: number;
}

export interface ArchiveInspection {
  detectedPlatform: ArtifactPlatform;
  entryCount: number;
  totalCompressedBytes: number;
  totalUncompressedBytes: number;
  entries: UnpackedEntrySummary[];
  iosDetails?: {
    appBundleDir: string | null;
    hasInfoPlist: boolean;
    hasEmbeddedMobileProvision: boolean;
    hasCodeSignature: boolean;
    nestedExecutables: string[];
  };
  androidDetails?: {
    hasAndroidManifest: boolean;
    dexFiles: string[];
    signatureBlocks: string[];
    isAppBundleAab: boolean;
  };
  webDetails?: {
    hasWebManifest: boolean;
    hasServiceWorker: boolean;
    wasmModules: string[];
  };
}

export class ArchiveSecurityError extends Error {
  readonly code:
    | 'ERR_MALFORMED_ZIP'
    | 'ERR_ZIP_SLIP'
    | 'ERR_SYMLINK_REJECTED'
    | 'ERR_TOO_MANY_ENTRIES'
    | 'ERR_ENTRY_TOO_LARGE'
    | 'ERR_TOTAL_SIZE_EXCEEDED'
    | 'ERR_COMPRESSION_BOMB'
    | 'ERR_UNSUPPORTED_COMPRESSION'
    | 'ERR_PATH_ESCAPE';

  constructor(code: ArchiveSecurityError['code'], message: string) {
    super(message);
    this.name = 'ArchiveSecurityError';
    this.code = code;
  }
}

const DEFAULT_MAX_ENTRIES = 10_000;
const DEFAULT_MAX_ENTRY_BYTES = 128 * 1024 * 1024;
const DEFAULT_MAX_TOTAL_BYTES = 512 * 1024 * 1024;
const DEFAULT_MAX_RATIO = 100;
const MIN_RATIO_CHECK_BYTES = 64 * 1024;

const SIG_EOCD = 0x06054b50;
const SIG_CD_HEADER = 0x02014b50;
const SIG_LOCAL_HEADER = 0x04034b50;

/**
 * Validates and normalizes an archive entry name, failing closed on traversal or unsafe chars.
 */
export function validateArchiveEntryPath(rawName: string): string {
  if (!rawName || rawName.includes('\0')) {
    throw new ArchiveSecurityError('ERR_ZIP_SLIP', 'Archive entry has empty name or NUL byte.');
  }
  if (/[\x00-\x1f]/.test(rawName)) {
    throw new ArchiveSecurityError('ERR_ZIP_SLIP', `Archive entry contains control chars: ${rawName}`);
  }
  if (rawName.includes('\\')) {
    throw new ArchiveSecurityError('ERR_ZIP_SLIP', `Backslash disallowed in ZIP entry: ${rawName}`);
  }
  if (rawName.startsWith('/') || /^[A-Za-z]:/.test(rawName)) {
    throw new ArchiveSecurityError('ERR_ZIP_SLIP', `Absolute path disallowed in ZIP entry: ${rawName}`);
  }

  const trimmed = rawName.replace(/\/+$/, '');
  if (!trimmed) {
    return '';
  }

  const segments = trimmed.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') {
      throw new ArchiveSecurityError(
        'ERR_ZIP_SLIP',
        `Unsafe traversal segment "${seg}" in ZIP entry "${rawName}".`
      );
    }
  }

  return rawName.endsWith('/') ? `${segments.join('/')}/` : segments.join('/');
}

function findEocdOffset(buf: Uint8Array): number {
  const minOffset = Math.max(0, buf.byteLength - 22 - 65_535);
  for (let i = buf.byteLength - 22; i >= minOffset; i -= 1) {
    const view = new DataView(buf.buffer, buf.byteOffset + i, 22);
    if (view.getUint32(0, true) === SIG_EOCD) {
      const commentLen = view.getUint16(20, true);
      if (i + 22 + commentLen <= buf.byteLength) {
        return i;
      }
    }
  }
  return -1;
}

/**
 * Reads ZIP Central Directory headers safely without decompressing entry payloads yet.
 */
export function parseZipCentralDirectory(
  zipBytes: Uint8Array,
  bounds: UnpackBounds = {}
): ZipEntryRecord[] {
  if (zipBytes.byteLength < 22) {
    throw new ArchiveSecurityError('ERR_MALFORMED_ZIP', 'Archive is smaller than minimum ZIP header.');
  }

  const eocdOffset = findEocdOffset(zipBytes);
  if (eocdOffset < 0) {
    throw new ArchiveSecurityError('ERR_MALFORMED_ZIP', 'ZIP End of Central Directory not found.');
  }

  const eocd = new DataView(zipBytes.buffer, zipBytes.byteOffset + eocdOffset, 22);
  const totalEntries = eocd.getUint16(10, true);
  const cdSize = eocd.getUint32(12, true);
  const cdOffset = eocd.getUint32(16, true);

  const maxEntries = Math.max(1, bounds.maxEntries ?? DEFAULT_MAX_ENTRIES);
  if (totalEntries > maxEntries) {
    throw new ArchiveSecurityError(
      'ERR_TOO_MANY_ENTRIES',
      `Archive contains ${totalEntries} entries (max ${maxEntries}).`
    );
  }
  if (cdOffset + cdSize > eocdOffset) {
    throw new ArchiveSecurityError('ERR_MALFORMED_ZIP', 'ZIP Central Directory out of bounds.');
  }

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const records: ZipEntryRecord[] = [];
  let ptr = cdOffset;

  for (let idx = 0; idx < totalEntries; idx += 1) {
    if (ptr + 46 > cdOffset + cdSize) {
      throw new ArchiveSecurityError('ERR_MALFORMED_ZIP', 'Truncated ZIP Central Directory entry.');
    }

    const view = new DataView(zipBytes.buffer, zipBytes.byteOffset + ptr, 46);
    if (view.getUint32(0, true) !== SIG_CD_HEADER) {
      throw new ArchiveSecurityError('ERR_MALFORMED_ZIP', 'Invalid ZIP Central Directory signature.');
    }

    const compressionMethod = view.getUint16(10, true);
    const compressedSize = view.getUint32(20, true);
    const uncompressedSize = view.getUint32(24, true);
    const nameLen = view.getUint16(28, true);
    const extraLen = view.getUint16(30, true);
    const commentLen = view.getUint16(32, true);
    const externalFileAttributes = view.getUint32(38, true);
    const localHeaderOffset = view.getUint32(42, true);

    const nameStart = ptr + 46;
    const nameEnd = nameStart + nameLen;
    if (nameEnd + extraLen + commentLen > cdOffset + cdSize) {
      throw new ArchiveSecurityError('ERR_MALFORMED_ZIP', 'ZIP entry filename exceeds directory bounds.');
    }

    const rawName = decoder.decode(zipBytes.subarray(nameStart, nameEnd));
    const entryName = validateArchiveEntryPath(rawName);
    const unixMode = (externalFileAttributes >>> 16) & 0o170000;
    const isSymlink = unixMode === 0o120000;
    const isDirectory = entryName.endsWith('/') || unixMode === 0o040000;

    if (isSymlink && !bounds.allowSymlinks) {
      throw new ArchiveSecurityError(
        'ERR_SYMLINK_REJECTED',
        `Symlink entry rejected in archive: ${entryName}`
      );
    }

    if (entryName) {
      records.push({
        entryName,
        compressionMethod,
        compressedSize,
        uncompressedSize,
        localHeaderOffset,
        externalFileAttributes,
        isDirectory,
        isSymlink,
      });
    }

    ptr = nameEnd + extraLen + commentLen;
  }

  return records;
}

function extractEntryBytes(
  zipBytes: Uint8Array,
  rec: ZipEntryRecord,
  maxEntryBytes: number,
  maxRatio: number
): Uint8Array {
  if (rec.localHeaderOffset + 30 > zipBytes.byteLength) {
    throw new ArchiveSecurityError('ERR_MALFORMED_ZIP', `Local header out of bounds: ${rec.entryName}`);
  }
  const lfh = new DataView(zipBytes.buffer, zipBytes.byteOffset + rec.localHeaderOffset, 30);
  if (lfh.getUint32(0, true) !== SIG_LOCAL_HEADER) {
    throw new ArchiveSecurityError('ERR_MALFORMED_ZIP', `Bad local header signature: ${rec.entryName}`);
  }

  const nameLen = lfh.getUint16(26, true);
  const extraLen = lfh.getUint16(28, true);
  const dataStart = rec.localHeaderOffset + 30 + nameLen + extraLen;
  const dataEnd = dataStart + rec.compressedSize;

  if (dataEnd > zipBytes.byteLength) {
    throw new ArchiveSecurityError('ERR_MALFORMED_ZIP', `Compressed payload truncated: ${rec.entryName}`);
  }
  if (rec.uncompressedSize > maxEntryBytes) {
    throw new ArchiveSecurityError(
      'ERR_ENTRY_TOO_LARGE',
      `Entry "${rec.entryName}" header exceeds maxEntryBytes=${maxEntryBytes}.`
    );
  }

  const compressedSlice = zipBytes.subarray(dataStart, dataEnd);
  let inflated: Buffer;

  if (rec.compressionMethod === 0) {
    if (compressedSlice.byteLength > maxEntryBytes) {
      throw new ArchiveSecurityError(
        'ERR_ENTRY_TOO_LARGE',
        `Stored entry "${rec.entryName}" exceeds maxEntryBytes=${maxEntryBytes}.`
      );
    }
    return new Uint8Array(compressedSlice);
  } else if (rec.compressionMethod === 8) {
    try {
      inflated = zlib.inflateRawSync(compressedSlice, {
        maxOutputLength: maxEntryBytes + 1,
      });
    } catch (err: any) {
      if (err?.code === 'ERR_BUFFER_TOO_LARGE' || /maxOutputLength/i.test(String(err?.message))) {
        throw new ArchiveSecurityError(
          'ERR_ENTRY_TOO_LARGE',
          `Deflated entry "${rec.entryName}" exceeded live maxEntryBytes=${maxEntryBytes}.`
        );
      }
      throw new ArchiveSecurityError(
        'ERR_MALFORMED_ZIP',
        `Deflate error on "${rec.entryName}": ${err?.message || 'corrupt stream'}`
      );
    }
  } else {
    throw new ArchiveSecurityError(
      'ERR_UNSUPPORTED_COMPRESSION',
      `Unsupported ZIP compression method ${rec.compressionMethod} on "${rec.entryName}".`
    );
  }

  if (inflated.byteLength > maxEntryBytes) {
    throw new ArchiveSecurityError(
      'ERR_ENTRY_TOO_LARGE',
      `Inflated entry "${rec.entryName}" (${inflated.byteLength}B) exceeds cap.`
    );
  }

  if (inflated.byteLength >= MIN_RATIO_CHECK_BYTES) {
    const ratio = inflated.byteLength / Math.max(1, rec.compressedSize);
    if (ratio > maxRatio) {
      throw new ArchiveSecurityError(
        'ERR_COMPRESSION_BOMB',
        `Compression ratio ${ratio.toFixed(1)}x on "${rec.entryName}" exceeds safe limit ${maxRatio}x.`
      );
    }
  }

  return new Uint8Array(inflated.buffer, inflated.byteOffset, inflated.byteLength);
}

/**
 * Bounded unpack into memory map OR contained filesystem directory (`destDir`).
 * Verifies every entry path, symlink bit, actual inflated byte count, and compression ratio.
 */
export async function unpackArchiveBounded(
  zipBytes: Uint8Array,
  options: UnpackBounds & { destDir?: string } = {}
): Promise<{
  inspection: ArchiveInspection;
  files: Map<string, Uint8Array>;
}> {
  const maxEntryBytes = Math.max(1024, options.maxEntryBytes ?? DEFAULT_MAX_ENTRY_BYTES);
  const maxTotalBytes = Math.max(maxEntryBytes, options.maxTotalUncompressedBytes ?? DEFAULT_MAX_TOTAL_BYTES);
  const maxRatio = Math.max(10, options.maxCompressionRatio ?? DEFAULT_MAX_RATIO);

  const records = parseZipCentralDirectory(zipBytes, options);
  const files = new Map<string, Uint8Array>();
  const summaries: UnpackedEntrySummary[] = [];

  let totalCompressed = 0;
  let totalUncompressed = 0;

  const resolvedRoot = options.destDir ? path.resolve(options.destDir) : null;
  if (resolvedRoot) {
    await fs.promises.mkdir(resolvedRoot, { recursive: true, mode: 0o700 });
  }

  for (const rec of records) {
    if (rec.isDirectory) {
      if (resolvedRoot) {
        const dirTarget = path.resolve(resolvedRoot, rec.entryName);
        if (!dirTarget.startsWith(resolvedRoot + path.sep) && dirTarget !== resolvedRoot) {
          throw new ArchiveSecurityError('ERR_PATH_ESCAPE', `Directory escaped root: ${rec.entryName}`);
        }
        await fs.promises.mkdir(dirTarget, { recursive: true, mode: 0o755 });
      }
      continue;
    }

    const payload = extractEntryBytes(zipBytes, rec, maxEntryBytes, maxRatio);
    totalCompressed += rec.compressedSize;
    totalUncompressed += payload.byteLength;

    if (totalUncompressed > maxTotalBytes) {
      throw new ArchiveSecurityError(
        'ERR_TOTAL_SIZE_EXCEEDED',
        `Total unpacked archive bytes (${totalUncompressed}) exceeded cap (${maxTotalBytes}).`
      );
    }

    summaries.push({
      entryName: rec.entryName,
      compressedSize: rec.compressedSize,
      actualUncompressedSize: payload.byteLength,
      compressionMethod: rec.compressionMethod,
    });

    if (resolvedRoot) {
      const targetPath = path.resolve(resolvedRoot, rec.entryName);
      if (!targetPath.startsWith(resolvedRoot + path.sep)) {
        throw new ArchiveSecurityError('ERR_PATH_ESCAPE', `File escaped root: ${rec.entryName}`);
      }
      await fs.promises.mkdir(path.dirname(targetPath), { recursive: true, mode: 0o755 });
      await fs.promises.writeFile(targetPath, payload);
    } else {
      files.set(rec.entryName, payload);
    }
  }

  const inspection = inspectUnpackedSummaries(summaries, totalCompressed, totalUncompressed);
  return { inspection, files };
}

export function inspectUnpackedSummaries(
  summaries: UnpackedEntrySummary[],
  totalCompressedBytes: number,
  totalUncompressedBytes: number
): ArchiveInspection {
  const names = summaries.map((s) => s.entryName);

  // Detect iOS .ipa structure
  const appMatch = names.find((n) => /^Payload\/[^/]+\.app\//.test(n));
  const appBundleDir = appMatch ? appMatch.split('/').slice(0, 2).join('/') : null;
  const hasInfoPlist = Boolean(appBundleDir && names.includes(`${appBundleDir}/Info.plist`));
  const hasEmbeddedMobileProvision = Boolean(
    appBundleDir && names.includes(`${appBundleDir}/embedded.mobileprovision`)
  );
  const hasCodeSignature = Boolean(
    appBundleDir && names.some((n) => n.startsWith(`${appBundleDir}/_CodeSignature/`))
  );
  const nestedExecutables = names.filter((n) =>
    /\.(dylib|framework\/[^/]+|appex\/[^/]+|xpc\/[^/]+)$/i.test(n) ||
    /\/(PlugIns|Frameworks|Extensions)\/[^/]+\.(appex|framework|dylib)$/i.test(n)
  );

  // Detect Android .apk / .aab structure
  const hasAndroidManifest = names.includes('AndroidManifest.xml') || names.includes('base/manifest/AndroidManifest.xml');
  const isAppBundleAab = names.includes('BundleConfig.pb');
  const dexFiles = names.filter((n) => /(?:^|\/)classes\d*\.dex$/.test(n));
  const signatureBlocks = names.filter((n) => /^META-INF\/.+\.(RSA|DSA|EC|SF)$/i.test(n));

  // Detect Web / PWA / Wasm bundle
  const hasWebManifest = names.some((n) => /(?:^|\/)manifest\.webmanifest$/i.test(n));
  const hasServiceWorker = names.some((n) => /(?:^|\/)(sw|service-worker)\.js$/i.test(n));
  const wasmModules = names.filter((n) => n.toLowerCase().endsWith('.wasm'));

  let detectedPlatform: ArtifactPlatform = 'generic';
  if (appBundleDir) {
    detectedPlatform = 'ios';
  } else if (hasAndroidManifest || isAppBundleAab || dexFiles.length > 0) {
    detectedPlatform = 'android';
  } else if (hasWebManifest || wasmModules.length > 0) {
    detectedPlatform = 'web_wasm';
  }

  return {
    detectedPlatform,
    entryCount: summaries.length,
    totalCompressedBytes,
    totalUncompressedBytes,
    entries: summaries,
    iosDetails: appBundleDir
      ? {
          appBundleDir,
          hasInfoPlist,
          hasEmbeddedMobileProvision,
          hasCodeSignature,
          nestedExecutables,
        }
      : undefined,
    androidDetails:
      hasAndroidManifest || isAppBundleAab || dexFiles.length > 0
        ? {
            hasAndroidManifest,
            dexFiles,
            signatureBlocks,
            isAppBundleAab,
          }
        : undefined,
    webDetails:
      hasWebManifest || hasServiceWorker || wasmModules.length > 0
        ? {
            hasWebManifest,
            hasServiceWorker,
            wasmModules,
          }
        : undefined,
  };
}

/**
 * Convenience alias matching the iOS-focused prerequisite name while staying cross-device safe.
 */
export async function inspectIpaBundle(
  zipBytes: Uint8Array,
  bounds?: UnpackBounds
): Promise<{ inspection: ArchiveInspection; files: Map<string, Uint8Array> }> {
  return unpackArchiveBounded(zipBytes, bounds);
}
