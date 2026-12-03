import crypto from 'crypto';
import fs from 'fs';
import { describe, expect, it } from 'vitest';
import { executeDelegatedWaves, planDelegationWaves } from '../engine/taskDelegator';
import { ArtifactStore } from '../artifacts/artifactStore';
import { inspectUnpackedSummaries } from '../artifacts/ipaUnpack';
import { SecureSecretVault } from '../vault/secureSecretVault';
import { buildInsideOutSigningDag, verifyTopologicalInsideOutOrder } from './insideOut';
import {
  ApksignerBackend,
  evaluateSigningPrerequisites,
  probeHostToolchains,
  RcodesignCliBackend,
  RemoteMacSignerBackend,
  type ExecFileRunner,
} from './signingBackend';
import {
  buildInteropReleaseManifest,
  normalizeSigningCapabilityTier,
  verifyCrossDeviceParity,
  verifyOuterBinaryProvenance,
} from './interopManifest';
import type { ClientSignedReceipt, ControlPlanePublicKeyring } from '../utils/clientEd25519Verifier';
import type { ProjectFile } from '../types';

describe('Interoperable Inside-Out Signing DAG, Toolchain Probes & Outer Ed25519 Provenance', () => {
  it('plans & executes nested iOS bundles inside-out with parallel Wave 0 prep', async () => {
    const inspection = inspectUnpackedSummaries(
      [
        {
          entryName: 'Payload/MyApp.app/Info.plist',
          compressedSize: 100,
          actualUncompressedSize: 200,
          compressionMethod: 8,
        },
        {
          entryName: 'Payload/MyApp.app/Frameworks/Shared.framework/Shared',
          compressedSize: 100,
          actualUncompressedSize: 200,
          compressionMethod: 8,
        },
        {
          entryName: 'Payload/MyApp.app/Frameworks/Shared.framework/SubLib.dylib',
          compressedSize: 100,
          actualUncompressedSize: 200,
          compressionMethod: 8,
        },
        {
          entryName: 'Payload/MyApp.app/PlugIns/Widget.appex/Widget',
          compressedSize: 100,
          actualUncompressedSize: 200,
          compressionMethod: 8,
        },
        {
          entryName: 'Payload/MyApp.app/PlugIns/Widget.appex/Frameworks/ExtCore.framework/ExtCore',
          compressedSize: 100,
          actualUncompressedSize: 200,
          compressionMethod: 8,
        },
      ],
      500,
      1000
    );

    const dag = buildInsideOutSigningDag({ inspection });
    const plan = planDelegationWaves(dag.tasks);

    // Wave 0 must run all three disjoint prep tasks in parallel
    const wave0Ids = plan.waves[0].tasks.map((t) => t.task.id).sort();
    expect(wave0Ids).toEqual(['node.assets', 'node.entitlements', 'node.plist']);

    const executedOrder: Array<{ id: string; wave: number }> = [];
    const report = await executeDelegatedWaves({
      tasks: dag.tasks,
      options: { maxConcurrency: 4 },
      worker: async ({ node }) => {
        executedOrder.push({ id: node.task.id, wave: node.waveIndex });
        return {
          summary: `Completed ${node.task.id}`,
          modifications: [],
        };
      },
    });

    expect(report.ok).toBe(true);
    expect(report.metrics.completedCount).toBe(dag.tasks.length);

    const topo = verifyTopologicalInsideOutOrder(dag, report.plan, report);
    expect(topo.valid).toBe(true);
    expect(topo.violations).toEqual([]);

    // Specifically confirm deeper nested ExtCore.framework ran before enclosing Widget.appex,
    // and Widget.appex ran before node.codesign -> node.repack -> node.attest
    const byId = new Map(report.records.map((r) => [r.taskId, r]));
    const extFw = Array.from(byId.values()).find((r) => r.title.endsWith('ExtCore.framework'))!;
    const widgetAppex = Array.from(byId.values()).find((r) => r.title.endsWith('Widget.appex'))!;
    const subDylib = Array.from(byId.values()).find((r) => r.title.endsWith('SubLib.dylib'))!;
    const sharedFw = Array.from(byId.values()).find((r) => r.title.endsWith('Shared.framework'))!;

    expect(extFw.waveIndex).toBeLessThan(widgetAppex.waveIndex);
    expect(subDylib.waveIndex).toBeLessThan(sharedFw.waveIndex);
    expect(widgetAppex.waveIndex).toBeLessThan(byId.get('node.codesign')!.waveIndex);
    expect(byId.get('node.codesign')!.waveIndex).toBeLessThan(byId.get('node.repack')!.waveIndex);
    expect(byId.get('node.repack')!.waveIndex).toBeLessThan(byId.get('node.attest')!.waveIndex);
  });

  it('probes host toolchains via execFile(shell:false) and fails closed when native signers are missing', async () => {
    const realProbe = await probeHostToolchains();
    expect(realProbe.osPlatform).toBe(process.platform);

    // Explicitly simulate container where rcodesign / codesign / apksigner are missing
    const missingRunner: ExecFileRunner = async () => ({
      exitCode: 127,
      stdout: '',
      stderr: 'ENOENT: binary not found',
    });

    const iosBackend = new RcodesignCliBackend(missingRunner);
    const iosCheck = await iosBackend.checkPrerequisites();
    expect(iosCheck.ready).toBe(false);
    expect(iosCheck.status).toBe('BLOCKED');
    expect(iosCheck.code).toBe('ERR_TOOLCHAIN_MISSING');

    const androidBackend = new ApksignerBackend(missingRunner);
    const androidCheck = await androidBackend.checkPrerequisites();
    expect(androidCheck.ready).toBe(false);
    expect(androidCheck.status).toBe('BLOCKED');
    expect(androidCheck.code).toBe('ERR_TOOLCHAIN_MISSING');

    // Remote signer rejects SSRF / non-HTTPS endpoints and unconfigured state
    const unconfiguredMac = new RemoteMacSignerBackend();
    expect((await unconfiguredMac.checkPrerequisites()).status).toBe('BLOCKED');

    const ssrfMac = new RemoteMacSignerBackend({ endpointUrl: 'http://169.254.169.254/latest' });
    const ssrfCheck = await ssrfMac.checkPrerequisites();
    expect(ssrfCheck.status).toBe('BLOCKED');
    expect(ssrfCheck.code).toBe('ERR_INVALID_REMOTE_SIGNER');

    // Non-native Web/Wasm target does not demand OS codesign binaries
    const webPrereq = await evaluateSigningPrerequisites({
      platform: 'web_wasm',
      backendName: 'ed25519-outer',
      inputHandle: {
        handleId: 'art_12345678',
        sha256: 'a'.repeat(64),
        byteLength: 512,
        platform: 'web_wasm',
        format: 'zip',
        fileName: 'pwa.zip',
        mimeType: 'application/zip',
        storageKind: 'memory_bytes',
        createdAt: Date.now(),
      },
      runner: missingRunner,
    });
    expect(webPrereq.ready).toBe(true);
    expect(webPrereq.status).toBe('READY');
  });

  it('leases vault secrets to an available injected rcodesign binary cleanly without leaking secrets', async () => {
    const store = new ArtifactStore({ preferDiskBacking: false });
    const vault = new SecureSecretVault();

    const inputHandle = await store.putBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), {
      platform: 'ios',
      format: 'ipa',
      fileName: 'unsigned.ipa',
    });
    const p12Handle = await vault.sealSecret({
      secretBytes: new Uint8Array([0x30, 0x82, 0x01, 0x02]),
      kind: 'apple_p12',
      platform: 'ios',
      label: 'apple-dist',
    });
    const passHandle = await vault.sealSecret({
      secretBytes: new TextEncoder().encode('cert-pass-123'),
      kind: 'apple_p12_passphrase',
      platform: 'ios',
      label: 'apple-dist-pass',
    });

    let observedArgs: string[] = [];
    let observedP12Length = 0;

    const okRunner: ExecFileRunner = async (binary, args) => {
      if (args[0] === '--version') {
        return { exitCode: 0, stdout: 'rcodesign 0.28.0', stderr: '' };
      }
      if (binary === 'rcodesign' && args[0] === 'sign') {
        observedArgs = args.slice();
        const p12Idx = args.indexOf('--p12-file') + 1;
        const p12Path = args[p12Idx];
        observedP12Length = (await fs.promises.readFile(p12Path)).byteLength;
        const outPath = args[args.length - 1];
        await fs.promises.writeFile(outPath, new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x99]));
        return { exitCode: 0, stdout: 'signed', stderr: '' };
      }
      return { exitCode: 127, stdout: '', stderr: 'ENOENT' };
    };

    const backend = new RcodesignCliBackend(okRunner);
    const result = await backend.signArtifact({
      artifactStore: store,
      inputArtifactHandle: inputHandle,
      secretVault: vault,
      certificateSecret: p12Handle,
      passphraseSecret: passHandle,
    });

    expect(result.status).toBe('SIGNED');
    expect(result.nativePlatformSignatureVerified).toBe(true);
    expect(result.signedArtifactHandle?.byteLength).toBe(5);
    expect(observedP12Length).toBe(4);
    expect(observedArgs).toContain('--p12-password-file');

    vault.destroyAll();
    await store.disposeAll();
  });

  it('maps edge reseller tiers, validates cross-device parity, and verifies outer Ed25519 provenance separately from OS signatures', async () => {
    expect(normalizeSigningCapabilityTier('PPQ', 'ios').canonicalTier).toBe('ios_adhoc_profile');
    expect(normalizeSigningCapabilityTier('PPQLess', 'ios').canonicalTier).toBe('ios_app_store');
    expect(normalizeSigningCapabilityTier('JIT', 'ios').supportsDynamicCodegenJit).toBe(true);
    expect(normalizeSigningCapabilityTier('PlayStore', 'android').canonicalTier).toBe(
      'android_play_v3'
    );

    const iosInsp = inspectUnpackedSummaries(
      [
        {
          entryName: 'Payload/Omni.app/Info.plist',
          compressedSize: 10,
          actualUncompressedSize: 20,
          compressionMethod: 8,
        },
      ],
      10,
      20
    );
    const androidInsp = inspectUnpackedSummaries(
      [
        {
          entryName: 'AndroidManifest.xml',
          compressedSize: 10,
          actualUncompressedSize: 20,
          compressionMethod: 8,
        },
        {
          entryName: 'classes.dex',
          compressedSize: 10,
          actualUncompressedSize: 20,
          compressionMethod: 8,
        },
      ],
      20,
      40
    );
    const webInsp = inspectUnpackedSummaries(
      [
        {
          entryName: 'manifest.webmanifest',
          compressedSize: 10,
          actualUncompressedSize: 20,
          compressionMethod: 8,
        },
        {
          entryName: 'app.wasm',
          compressedSize: 10,
          actualUncompressedSize: 20,
          compressionMethod: 8,
        },
      ],
      20,
      40
    );

    const parity = verifyCrossDeviceParity({
      inspections: [iosInsp, androidInsp, webInsp],
      webManifest: {
        name: 'LiquidOS Omni',
        short_name: 'Omni',
        icons: [
          { src: '/192.png', sizes: '192x192', type: 'image/png' },
          { src: '/512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      androidAssetLinks: [
        {
          relation: ['delegate_permission/common.handle_all_urls'],
          target: {
            namespace: 'android_app',
            package_name: 'io.liquidos.omni',
            sha256_cert_fingerprints: ['AA:BB:CC:DD'],
          },
        },
      ],
    });
    expect(parity.allPassed).toBe(true);

    const store = new ArtifactStore({ preferDiskBacking: false });
    const ipaBytes = new Uint8Array([0x50, 0x4b, 0x05, 0x06, 0x01, 0x02]);
    const ipaHandle = await store.putBytes(ipaBytes, {
      platform: 'ios',
      format: 'ipa',
      fileName: 'Omni.ipa',
    });

    const releaseManifest = buildInteropReleaseManifest({
      bundleId: 'io.liquidos.omni',
      version: '2.1.0',
      tierLabels: ['PPQLess'],
      artifacts: [{ handle: ipaHandle, inspection: iosInsp }],
    });
    expect(releaseManifest.manifestSha256).toHaveLength(64);

    // Sign outer Ed25519 receipt via real Ed25519 keypair + verify via WebCrypto
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const pubPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const manifestFiles: ProjectFile[] = [
      {
        name: 'release-manifest.json',
        path: 'release-manifest.json',
        language: 'json',
        lastModified: Date.now(),
        content: releaseManifest.canonicalJson,
      },
    ];

    const { computeArtifactBundleDigest, computeClientBindingsDigest } = await import(
      '../utils/clientEd25519Verifier'
    );
    const digests = await computeArtifactBundleDigest(manifestFiles, [
      { path: 'dist/Omni.ipa', bytes: ipaBytes },
    ]);
    const bindingsDigest = computeClientBindingsDigest({
      channel: 'edge',
      projectName: 'omni-interop',
      files: manifestFiles,
    });

    const canonicalPayload = JSON.stringify({
      projectName: 'omni-interop',
      channel: 'edge',
      treeDigest: digests.treeDigest,
      bindingsDigest,
      binaryDigests: digests.binaryDigests,
    });

    const signature = crypto
      .sign(null, Buffer.from(canonicalPayload, 'utf8'), privateKey)
      .toString('base64');

    const keyring: ControlPlanePublicKeyring = {
      activeKeyId: 'k_interop_01',
      publicKeyPem: pubPem,
      publicKeysById: { k_interop_01: pubPem },
    };

    const receipt: ClientSignedReceipt = {
      receiptId: 'rcpt_omni_1',
      keyId: 'k_interop_01',
      action: 'release.attest',
      canonicalPayload,
      signature,
      algorithm: 'Ed25519',
      linearizationSeq: 1,
    };

    const verifiedAttestation = await verifyOuterBinaryProvenance({
      receipt,
      keyring,
      manifestFiles,
      binaryArtifacts: [{ path: 'dist/Omni.ipa', bytes: ipaBytes }],
      targetPlatform: 'ios',
      nativeSignatureAppliedAndVerified: false,
      expectedProjectName: 'omni-interop',
      expectedChannel: 'edge',
    });

    expect(verifiedAttestation.outerEd25519Provenance).toBe('VERIFIED');
    // Must explicitly keep native iOS signature state UNVERIFIED_BLOCKED!
    expect(verifiedAttestation.nativePlatformSignature).toBe('UNVERIFIED_BLOCKED');

    // Mutating even 1 byte of the binary .ipa fails Ed25519 binary attestation closed
    const tamperedIpa = new Uint8Array(ipaBytes);
    tamperedIpa[0] ^= 0x01;
    const tamperedAttestation = await verifyOuterBinaryProvenance({
      receipt,
      keyring,
      manifestFiles,
      binaryArtifacts: [{ path: 'dist/Omni.ipa', bytes: tamperedIpa }],
      targetPlatform: 'ios',
      expectedProjectName: 'omni-interop',
      expectedChannel: 'edge',
    });
    expect(tamperedAttestation.outerEd25519Provenance).toBe('FAILED');
    expect(tamperedAttestation.receiptVerification.code).toBe('ERR_ARTIFACT_DIGEST_MISMATCH');

    await store.disposeAll();
  });
});
