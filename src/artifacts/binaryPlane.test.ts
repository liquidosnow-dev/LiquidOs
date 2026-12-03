import fs from 'fs';
import os from 'os';
import path from 'path';
import { Readable } from 'stream';
import zlib from 'zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { ArtifactStore, ArtifactStoreError } from './artifactStore';
import { ArchiveSecurityError, inspectIpaBundle, unpackArchiveBounded } from './ipaUnpack';
import { SecureSecretVault, SecretVaultError } from '../vault/secureSecretVault';

interface ZipBuildEntry {
  name: string;
  content: Buffer | Uint8Array;
  deflate?: boolean;
  externalAttributes?: number;
}

function crc32(buf: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries: ZipBuildEntry[]): Uint8Array {
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawBuf = Buffer.from(entry.content);
    const method = entry.deflate ? 8 : 0;
    const compBuf = entry.deflate ? zlib.deflateRawSync(rawBuf) : rawBuf;
    const crc = crc32(rawBuf);

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(0, 6);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(0, 10);
    lfh.writeUInt16LE(0, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(compBuf.length, 18);
    lfh.writeUInt32LE(rawBuf.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localParts.push(lfh, nameBuf, compBuf);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(0x031e, 4); // Unix creator
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt16LE(0, 12);
    cd.writeUInt16LE(0, 14);
    cd.writeUInt32LE(crc, 16);
    cd.writeUInt32LE(compBuf.length, 20);
    cd.writeUInt32LE(rawBuf.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt16LE(0, 30);
    cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34);
    cd.writeUInt16LE(0, 36);
    cd.writeUInt32LE((entry.externalAttributes ?? (0o100644 << 16)) >>> 0, 38);
    cd.writeUInt32LE(offset, 42);

    cdParts.push(cd, nameBuf);
    offset += 30 + nameBuf.length + compBuf.length;
  }

  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return new Uint8Array(Buffer.concat([...localParts, cdBuf, eocd]));
}

describe('Binary ArtifactStore, Bounded Archive/IPA Unpacker & SecureSecretVault', () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const d of tempDirs.splice(0, tempDirs.length)) {
      await fs.promises.rm(d, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  it('stores, streams, verifies SHA-256 handles, rejects tampering, and cleans up temp storage', async () => {
    const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'artifact-store-test-'));
    tempDirs.push(dir);

    const store = new ArtifactStore({
      rootDir: dir,
      maxArtifactBytes: 64 * 1024,
      maxTotalBytes: 96 * 1024,
    });

    const bytesHandle = await store.putBytes(new Uint8Array([1, 2, 3, 4, 5]), {
      platform: 'ios',
      format: 'ipa',
      fileName: '../evil/path/TestApp.ipa',
    });

    expect(bytesHandle.handleId).toMatch(/^art_/);
    expect(bytesHandle.fileName).toBe('TestApp.ipa');
    expect(bytesHandle.sha256).toHaveLength(64);
    expect(bytesHandle.storageKind).toBe('server_temp_file');

    const stream = Readable.from([Buffer.alloc(20_000, 0xaa), Buffer.alloc(20_000, 0xbb)]);
    const streamHandle = await store.putStream(stream, {
      platform: 'android',
      format: 'apk',
      fileName: 'app-release.apk',
    });
    expect(streamHandle.byteLength).toBe(40_000);
    await expect(store.verifyDigest(streamHandle.handleId)).resolves.toMatchObject({
      sha256: streamHandle.sha256,
    });

    // Enforce total quota across stored handles
    await expect(
      store.putBytes(new Uint8Array(60_000), {
        platform: 'web_wasm',
        format: 'wasm',
        fileName: 'too-big-for-quota.wasm',
      })
    ).rejects.toMatchObject({ code: 'ERR_STORE_QUOTA_EXCEEDED' });

    // Tamper with backing disk file and confirm fail-closed verification
    const diskPath = store.getDiskPath(bytesHandle.handleId)!;
    await fs.promises.writeFile(diskPath, new Uint8Array([9, 2, 3, 4, 5]));
    await expect(store.verifyDigest(bytesHandle.handleId)).rejects.toBeInstanceOf(ArtifactStoreError);
    await expect(store.verifyDigest(bytesHandle.handleId)).rejects.toMatchObject({
      code: 'ERR_ARTIFACT_TAMPERED',
    });

    await store.disposeAll();
    expect(store.listHandles()).toHaveLength(0);
    expect(fs.existsSync(diskPath)).toBe(false);
  });

  it('inspects multi-platform .ipa, .apk, and web/wasm bundles safely', async () => {
    const ipaBytes = buildZipBuffer([
      { name: 'Payload/Demo.app/Info.plist', content: Buffer.from('<plist/>'), deflate: true },
      { name: 'Payload/Demo.app/embedded.mobileprovision', content: Buffer.from('prov') },
      { name: 'Payload/Demo.app/_CodeSignature/CodeResources', content: Buffer.from('<dict/>') },
      {
        name: 'Payload/Demo.app/Frameworks/CoreKit.framework/CoreKit',
        content: Buffer.from('mach-o-framework'),
        deflate: true,
      },
      {
        name: 'Payload/Demo.app/PlugIns/ShareExt.appex/ShareExt',
        content: Buffer.from('mach-o-appex'),
      },
    ]);

    const ipaResult = await inspectIpaBundle(ipaBytes);
    expect(ipaResult.inspection.detectedPlatform).toBe('ios');
    expect(ipaResult.inspection.iosDetails?.appBundleDir).toBe('Payload/Demo.app');
    expect(ipaResult.inspection.iosDetails?.hasInfoPlist).toBe(true);
    expect(ipaResult.inspection.iosDetails?.hasEmbeddedMobileProvision).toBe(true);
    expect(ipaResult.inspection.iosDetails?.nestedExecutables.length).toBeGreaterThanOrEqual(2);

    const apkBytes = buildZipBuffer([
      { name: 'AndroidManifest.xml', content: Buffer.from('<manifest/>') },
      { name: 'classes.dex', content: Buffer.from('dex\n035'), deflate: true },
      { name: 'lib/arm64-v8a/libcrypto.so', content: Buffer.from('elf') },
      { name: 'META-INF/CERT.RSA', content: Buffer.from('pkcs7') },
    ]);

    const apkResult = await unpackArchiveBounded(apkBytes);
    expect(apkResult.inspection.detectedPlatform).toBe('android');
    expect(apkResult.inspection.androidDetails?.hasAndroidManifest).toBe(true);
    expect(apkResult.inspection.androidDetails?.dexFiles).toEqual(['classes.dex']);

    const wasmBundleBytes = buildZipBuffer([
      { name: 'manifest.webmanifest', content: Buffer.from('{"name":"App"}') },
      { name: 'sw.js', content: Buffer.from('self.addEventListener("fetch",()=>{})') },
      { name: 'pkg/worker.wasm', content: Buffer.from([0x00, 0x61, 0x73, 0x6d]) },
    ]);
    const webResult = await unpackArchiveBounded(wasmBundleBytes);
    expect(webResult.inspection.detectedPlatform).toBe('web_wasm');
    expect(webResult.inspection.webDetails?.hasWebManifest).toBe(true);
    expect(webResult.inspection.webDetails?.wasmModules).toEqual(['pkg/worker.wasm']);
  });

  it('blocks Zip Slip traversal, backslashes, symlinks, entry caps, and compression bombs', async () => {
    const zipSlip = buildZipBuffer([{ name: '../../etc/passwd', content: Buffer.from('root:x') }]);
    await expect(unpackArchiveBounded(zipSlip)).rejects.toMatchObject({ code: 'ERR_ZIP_SLIP' });

    const backslashSlip = buildZipBuffer([
      { name: 'Payload\\Demo.app\\Info.plist', content: Buffer.from('x') },
    ]);
    await expect(unpackArchiveBounded(backslashSlip)).rejects.toMatchObject({
      code: 'ERR_ZIP_SLIP',
    });

    const symlinkZip = buildZipBuffer([
      {
        name: 'Payload/Demo.app/link',
        content: Buffer.from('/etc/shadow'),
        externalAttributes: 0o120777 << 16,
      },
    ]);
    await expect(unpackArchiveBounded(symlinkZip)).rejects.toBeInstanceOf(ArchiveSecurityError);
    await expect(unpackArchiveBounded(symlinkZip)).rejects.toMatchObject({
      code: 'ERR_SYMLINK_REJECTED',
    });

    const tooMany = buildZipBuffer([
      { name: 'a.txt', content: Buffer.from('1') },
      { name: 'b.txt', content: Buffer.from('2') },
      { name: 'c.txt', content: Buffer.from('3') },
    ]);
    await expect(unpackArchiveBounded(tooMany, { maxEntries: 2 })).rejects.toMatchObject({
      code: 'ERR_TOO_MANY_ENTRIES',
    });

    // 256 KiB of zeros deflates to ~270 bytes (~950x ratio), triggering ERR_COMPRESSION_BOMB
    const bomb = buildZipBuffer([
      { name: 'bomb.bin', content: Buffer.alloc(256 * 1024, 0), deflate: true },
    ]);
    await expect(
      unpackArchiveBounded(bomb, {
        maxEntryBytes: 1024 * 1024,
        maxCompressionRatio: 50,
      })
    ).rejects.toMatchObject({ code: 'ERR_COMPRESSION_BOMB' });

    // Live maxOutputLength cap prevents memory exhaustion regardless of header claims
    await expect(
      unpackArchiveBounded(bomb, {
        maxEntryBytes: 4096,
      })
    ).rejects.toMatchObject({ code: 'ERR_ENTRY_TOO_LARGE' });
  });

  it('seals secrets via AES-256-GCM, enforces TTL/maxLeases, rejects tampering, and zeroizes plaintext', async () => {
    const vault = new SecureSecretVault();
    const rawSecret = new TextEncoder().encode('super-sensitive-p12-passphrase');
    const copyBeforeSeal = new Uint8Array(rawSecret);

    const handle = await vault.sealSecret({
      secretBytes: rawSecret,
      kind: 'apple_p12_passphrase',
      platform: 'ios',
      label: 'dist-cert-pass',
      maxLeases: 1,
    });

    // sealSecret must immediately zero caller input buffer
    expect(Array.from(rawSecret).every((b) => b === 0)).toBe(true);
    expect(handle.secretId).toMatch(/^sec_/);
    expect(handle.fingerprintSha256).toHaveLength(64);

    let capturedRef: Uint8Array | null = null;
    const leasedText = await vault.leaseSecret(handle.secretId, (plaintext) => {
      capturedRef = plaintext;
      expect(plaintext).toEqual(copyBeforeSeal);
      return new TextDecoder().decode(plaintext);
    });

    expect(leasedText).toBe('super-sensitive-p12-passphrase');
    // Decrypted buffer must be zeroed immediately after lease exits
    expect(capturedRef).not.toBeNull();
    expect(Array.from(capturedRef!).every((b) => b === 0)).toBe(true);

    // maxLeases: 1 revokes the record after first lease
    await expect(
      vault.leaseSecret(handle.secretId, () => 'should-fail')
    ).rejects.toBeInstanceOf(SecretVaultError);

    // TTL expiration fails closed
    const expiringHandle = await vault.sealSecret({
      secretBytes: new Uint8Array([7, 8, 9]),
      kind: 'generic_secret',
      platform: 'android',
      label: 'short-ttl',
      ttlMs: 10,
    });
    await new Promise((r) => setTimeout(r, 25));
    await expect(
      vault.leaseSecret(expiringHandle.secretId, () => 'expired')
    ).rejects.toMatchObject({ code: 'ERR_SECRET_EXPIRED' });

    // Tampered AES-GCM ciphertext fails authentication with ERR_SECRET_TAMPERED
    const tamperHandle = await vault.sealSecret({
      secretBytes: new Uint8Array([11, 22, 33, 44]),
      kind: 'apple_p12',
      platform: 'ios',
      label: 'tamper-test',
    });
    const internalRecord = (vault as any).records.get(tamperHandle.secretId);
    internalRecord.ciphertext[0] ^= 0xff;
    await expect(
      vault.leaseSecret(tamperHandle.secretId, () => 'bad')
    ).rejects.toMatchObject({ code: 'ERR_SECRET_TAMPERED' });

    vault.destroyAll();
  });
});
