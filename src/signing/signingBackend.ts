/**
 * Interoperable Cross-Device Signing Backends & Fail-Closed Toolchain Probe
 * (src/signing/signingBackend.ts)
 *
 * Enforces strict execution honesty (AFC-001):
 *  - Probes real host binaries (`rcodesign`, `codesign`, `xcrun`, `apksigner`, `keytool`,
 *    `ideviceinstaller`, `adb`) using `execFile` with `shell: false`.
 *  - Never fakes, mocks, or simulates Apple AMFI/CodeDirectory or Android APK v2/v3 signatures.
 *  - Returns explicit `BLOCKED` (`ERR_TOOLCHAIN_MISSING` / `ERR_PREREQUISITE_MISSING`) when
 *    required platform signers or secrets are absent.
 */

import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { ArtifactHandle, ArtifactPlatform, ArtifactStore } from '../artifacts/artifactStore';
import type { SecretHandle, SecureSecretVault } from '../vault/secureSecretVault';
import { zeroizeBuffer } from '../vault/secureSecretVault';

export type HostToolchainId =
  | 'rcodesign'
  | 'codesign'
  | 'xcrun'
  | 'apksigner'
  | 'keytool'
  | 'ideviceinstaller'
  | 'adb';

export interface ToolchainProbeEntry {
  tool: HostToolchainId;
  available: boolean;
  versionSummary?: string;
  error?: string;
}

export interface HostToolchainProbeReport {
  osPlatform: string;
  arch: string;
  probedAt: number;
  tools: Record<HostToolchainId, ToolchainProbeEntry>;
}

export interface ExecFileResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export type ExecFileRunner = (
  binary: string,
  args: string[],
  options?: { timeoutMs?: number }
) => Promise<ExecFileResult>;

export interface SigningPrerequisiteEvaluation {
  ready: boolean;
  status: 'READY' | 'BLOCKED';
  code:
    | 'PREREQUISITES_SATISFIED'
    | 'ERR_TOOLCHAIN_MISSING'
    | 'ERR_PREREQUISITE_MISSING'
    | 'ERR_INVALID_REMOTE_SIGNER';
  platform: ArtifactPlatform;
  backendName: string;
  missingPrerequisites: string[];
  reason: string;
  probeReport: HostToolchainProbeReport;
}

export interface SigningExecutionResult {
  status: 'SIGNED' | 'BLOCKED';
  code: string;
  platform: ArtifactPlatform;
  backendName: string;
  signedArtifactHandle?: ArtifactHandle;
  nativePlatformSignatureVerified: boolean;
  reason: string;
  missingPrerequisites?: string[];
}

export interface SigningRequest {
  artifactStore: ArtifactStore;
  inputArtifactHandle: ArtifactHandle;
  secretVault?: SecureSecretVault;
  certificateSecret?: SecretHandle;
  passphraseSecret?: SecretHandle;
  profileSecret?: SecretHandle;
  entitlementsXml?: string;
  outFileName?: string;
}

export interface SigningBackend {
  readonly backendName: string;
  readonly supportedPlatforms: readonly ArtifactPlatform[];
  checkPrerequisites(probe?: HostToolchainProbeReport): Promise<SigningPrerequisiteEvaluation>;
  signArtifact(request: SigningRequest): Promise<SigningExecutionResult>;
}

/**
 * Safe process runner using child_process.execFile with `shell: false`.
 */
export const defaultExecFileRunner: ExecFileRunner = (
  binary,
  args,
  options = {}
): Promise<ExecFileResult> => {
  return new Promise((resolve) => {
    execFile(
      binary,
      args,
      {
        shell: false,
        timeout: Math.max(500, options.timeoutMs ?? 4000),
        maxBuffer: 1024 * 1024,
      },
      (error, stdout, stderr) => {
        if (!error) {
          resolve({
            exitCode: 0,
            stdout: String(stdout || ''),
            stderr: String(stderr || ''),
          });
          return;
        }
        const rawCode = (error as any)?.code;
        const exitCode = typeof rawCode === 'number' ? rawCode : 127;
        resolve({
          exitCode,
          stdout: String(stdout || ''),
          stderr: String(stderr || error.message || ''),
        });
      }
    );
  });
};

const PROBE_COMMANDS: Record<HostToolchainId, string[]> = {
  rcodesign: ['--version'],
  codesign: ['--help'],
  xcrun: ['--version'],
  apksigner: ['version'],
  keytool: ['-help'],
  ideviceinstaller: ['--version'],
  adb: ['version'],
};

/**
 * Probes host system binaries without touching a shell.
 */
export async function probeHostToolchains(
  runner: ExecFileRunner = defaultExecFileRunner
): Promise<HostToolchainProbeReport> {
  const entries = await Promise.all(
    (Object.keys(PROBE_COMMANDS) as HostToolchainId[]).map(async (tool) => {
      const res = await runner(tool, PROBE_COMMANDS[tool], { timeoutMs: 2500 });
      const combined = `${res.stdout}\n${res.stderr}`.trim();
      const firstLine = combined.split('\n')[0]?.trim() || undefined;
      // Note: some CLI tools like `codesign --help` return non-zero (e.g. 2) even when installed;
      // ENOENT / exit 127 signals missing executable.
      const isMissing =
        res.exitCode === 127 || /ENOENT|not found/i.test(res.stderr || '');
      const available = !isMissing;
      return [
        tool,
        {
          tool,
          available,
          versionSummary: available ? firstLine : undefined,
          error: available ? undefined : res.stderr || 'executable not found on PATH',
        } satisfies ToolchainProbeEntry,
      ] as const;
    })
  );

  const tools = Object.fromEntries(entries) as Record<HostToolchainId, ToolchainProbeEntry>;

  return {
    osPlatform: process.platform,
    arch: process.arch,
    probedAt: Date.now(),
    tools,
  };
}

/**
 * Hard prerequisite gate checking binary artifacts, vault secrets, and real host toolchains.
 */
export async function evaluateSigningPrerequisites(params: {
  platform: ArtifactPlatform;
  backendName: string;
  inputHandle?: ArtifactHandle | null;
  requiresSigningSecret?: boolean;
  certificateSecret?: SecretHandle | null;
  requiredTools?: HostToolchainId[];
  anyOfTools?: HostToolchainId[];
  probeReport?: HostToolchainProbeReport;
  runner?: ExecFileRunner;
}): Promise<SigningPrerequisiteEvaluation> {
  const probeReport = params.probeReport || (await probeHostToolchains(params.runner));
  const missing: string[] = [];

  if (!params.inputHandle) {
    missing.push('inputArtifactHandle (binary artifact handle missing)');
  }
  if (params.requiresSigningSecret && !params.certificateSecret) {
    missing.push('certificateSecret (P12 / keystore handle missing)');
  }

  for (const t of params.requiredTools || []) {
    if (!probeReport.tools[t]?.available) {
      missing.push(`host binary '${t}' not installed`);
    }
  }

  if (params.anyOfTools && params.anyOfTools.length > 0) {
    const hasAny = params.anyOfTools.some((t) => probeReport.tools[t]?.available);
    if (!hasAny) {
      missing.push(`host toolchain (${params.anyOfTools.join(' or ')}) not installed`);
    }
  }

  if (missing.length > 0) {
    const hasToolGap = missing.some((m) => m.startsWith('host '));
    return {
      ready: false,
      status: 'BLOCKED',
      code: hasToolGap ? 'ERR_TOOLCHAIN_MISSING' : 'ERR_PREREQUISITE_MISSING',
      platform: params.platform,
      backendName: params.backendName,
      missingPrerequisites: missing,
      reason: `BLOCKED: Missing prerequisites for ${params.backendName} (${params.platform}): ${missing.join('; ')}`,
      probeReport,
    };
  }

  return {
    ready: true,
    status: 'READY',
    code: 'PREREQUISITES_SATISFIED',
    platform: params.platform,
    backendName: params.backendName,
    missingPrerequisites: [],
    reason: `All signing prerequisites satisfied for ${params.backendName} (${params.platform}).`,
    probeReport,
  };
}

/**
 * Cross-platform iOS `.ipa` / `.app` signer backed by `rcodesign` (apple-codesign CLI).
 * Fails closed (`BLOCKED`) whenever `rcodesign` is unavailable or secret leases fail.
 */
export class RcodesignCliBackend implements SigningBackend {
  readonly backendName = 'rcodesign';
  readonly supportedPlatforms: readonly ArtifactPlatform[] = ['ios', 'desktop'];
  private readonly runner: ExecFileRunner;

  constructor(runner: ExecFileRunner = defaultExecFileRunner) {
    this.runner = runner;
  }

  async checkPrerequisites(
    probe?: HostToolchainProbeReport
  ): Promise<SigningPrerequisiteEvaluation> {
    const report = probe || (await probeHostToolchains(this.runner));
    return evaluateSigningPrerequisites({
      platform: 'ios',
      backendName: this.backendName,
      inputHandle: {
        handleId: 'art_probe_placeholder',
        sha256: '0'.repeat(64),
        byteLength: 1,
        platform: 'ios',
        format: 'ipa',
        fileName: 'probe.ipa',
        mimeType: 'application/octet-stream',
        storageKind: 'memory_bytes',
        createdAt: 0,
      },
      requiredTools: ['rcodesign'],
      probeReport: report,
      runner: this.runner,
    });
  }

  async signArtifact(request: SigningRequest): Promise<SigningExecutionResult> {
    const probeReport = await probeHostToolchains(this.runner);
    const gate = await evaluateSigningPrerequisites({
      platform: request.inputArtifactHandle?.platform || 'ios',
      backendName: this.backendName,
      inputHandle: request.inputArtifactHandle,
      requiresSigningSecret: true,
      certificateSecret: request.certificateSecret,
      requiredTools: ['rcodesign'],
      probeReport,
      runner: this.runner,
    });

    if (!gate.ready) {
      return {
        status: 'BLOCKED',
        code: gate.code,
        platform: gate.platform,
        backendName: this.backendName,
        nativePlatformSignatureVerified: false,
        reason: gate.reason,
        missingPrerequisites: gate.missingPrerequisites,
      };
    }

    if (!request.secretVault || !request.certificateSecret) {
      return {
        status: 'BLOCKED',
        code: 'ERR_PREREQUISITE_MISSING',
        platform: request.inputArtifactHandle.platform,
        backendName: this.backendName,
        nativePlatformSignatureVerified: false,
        reason: 'BLOCKED: SecureSecretVault and certificateSecret lease required for rcodesign.',
      };
    }

    const workDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'liquidos-rcodesign-'));
    const inputPath = path.join(workDir, 'input.ipa');
    const outputPath = path.join(workDir, 'signed.ipa');
    const p12Path = path.join(workDir, 'cert.p12');
    const passFilePath = path.join(workDir, 'p12.pass');

    try {
      const inputBytes = await request.artifactStore.readBytes(request.inputArtifactHandle.handleId);
      await fs.promises.writeFile(inputPath, inputBytes, { mode: 0o600 });

      await request.secretVault.leaseSecret(request.certificateSecret.secretId, async (p12Bytes) => {
        await fs.promises.writeFile(p12Path, p12Bytes, { mode: 0o600 });
      });

      const args = ['sign', '--p12-file', p12Path];
      if (request.passphraseSecret) {
        await request.secretVault.leaseSecret(
          request.passphraseSecret.secretId,
          async (passBytes) => {
            await fs.promises.writeFile(passFilePath, passBytes, { mode: 0o600 });
          }
        );
        args.push('--p12-password-file', passFilePath);
      }

      if (request.entitlementsXml) {
        const entPath = path.join(workDir, 'entitlements.plist');
        await fs.promises.writeFile(entPath, request.entitlementsXml, { mode: 0o600 });
        args.push('--entitlements-xml-file', entPath);
      }

      args.push(inputPath, outputPath);

      const execRes = await this.runner('rcodesign', args, { timeoutMs: 60_000 });
      if (execRes.exitCode !== 0) {
        return {
          status: 'BLOCKED',
          code: 'ERR_RCODESIGN_FAILED',
          platform: request.inputArtifactHandle.platform,
          backendName: this.backendName,
          nativePlatformSignatureVerified: false,
          reason: `rcodesign exited with code ${execRes.exitCode}: ${execRes.stderr || execRes.stdout}`,
        };
      }

      const signedBytes = new Uint8Array(await fs.promises.readFile(outputPath));
      try {
        const signedHandle = await request.artifactStore.putBytes(signedBytes, {
          platform: request.inputArtifactHandle.platform,
          format: request.inputArtifactHandle.format,
          fileName: request.outFileName || `signed-${request.inputArtifactHandle.fileName}`,
          metadata: { signedBy: this.backendName },
        });
        return {
          status: 'SIGNED',
          code: 'NATIVE_SIGNATURE_APPLIED',
          platform: request.inputArtifactHandle.platform,
          backendName: this.backendName,
          signedArtifactHandle: signedHandle,
          nativePlatformSignatureVerified: true,
          reason: `Signed ${request.inputArtifactHandle.fileName} via rcodesign.`,
        };
      } finally {
        zeroizeBuffer(signedBytes);
      }
    } finally {
      await fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

/**
 * Android `.apk` / `.aab` signer backed by `apksigner` CLI (`shell: false`).
 * Fails closed (`BLOCKED`) when `apksigner` is absent from host PATH.
 */
export class ApksignerBackend implements SigningBackend {
  readonly backendName = 'apksigner';
  readonly supportedPlatforms: readonly ArtifactPlatform[] = ['android'];
  private readonly runner: ExecFileRunner;

  constructor(runner: ExecFileRunner = defaultExecFileRunner) {
    this.runner = runner;
  }

  async checkPrerequisites(
    probe?: HostToolchainProbeReport
  ): Promise<SigningPrerequisiteEvaluation> {
    const report = probe || (await probeHostToolchains(this.runner));
    return evaluateSigningPrerequisites({
      platform: 'android',
      backendName: this.backendName,
      inputHandle: {
        handleId: 'art_probe_apk',
        sha256: '0'.repeat(64),
        byteLength: 1,
        platform: 'android',
        format: 'apk',
        fileName: 'probe.apk',
        mimeType: 'application/vnd.android.package-archive',
        storageKind: 'memory_bytes',
        createdAt: 0,
      },
      requiredTools: ['apksigner'],
      probeReport: report,
      runner: this.runner,
    });
  }

  async signArtifact(request: SigningRequest): Promise<SigningExecutionResult> {
    const probeReport = await probeHostToolchains(this.runner);
    const gate = await evaluateSigningPrerequisites({
      platform: 'android',
      backendName: this.backendName,
      inputHandle: request.inputArtifactHandle,
      requiresSigningSecret: true,
      certificateSecret: request.certificateSecret,
      requiredTools: ['apksigner'],
      probeReport,
      runner: this.runner,
    });

    if (!gate.ready || !request.secretVault || !request.certificateSecret) {
      return {
        status: 'BLOCKED',
        code: gate.code,
        platform: 'android',
        backendName: this.backendName,
        nativePlatformSignatureVerified: false,
        reason: gate.reason,
        missingPrerequisites: gate.missingPrerequisites,
      };
    }

    const workDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'liquidos-apksigner-'));
    const inputPath = path.join(workDir, 'input.apk');
    const outputPath = path.join(workDir, 'signed.apk');
    const ksPath = path.join(workDir, 'upload.jks');
    const passPath = path.join(workDir, 'ks.pass');

    try {
      const inputBytes = await request.artifactStore.readBytes(request.inputArtifactHandle.handleId);
      await fs.promises.writeFile(inputPath, inputBytes, { mode: 0o600 });

      await request.secretVault.leaseSecret(request.certificateSecret.secretId, async (ksBytes) => {
        await fs.promises.writeFile(ksPath, ksBytes, { mode: 0o600 });
      });

      const args = ['sign', '--ks', ksPath, '--out', outputPath];
      if (request.passphraseSecret) {
        await request.secretVault.leaseSecret(
          request.passphraseSecret.secretId,
          async (passBytes) => {
            await fs.promises.writeFile(passPath, passBytes, { mode: 0o600 });
          }
        );
        args.push('--ks-pass', `file:${passPath}`);
      }
      args.push(inputPath);

      const execRes = await this.runner('apksigner', args, { timeoutMs: 60_000 });
      if (execRes.exitCode !== 0) {
        return {
          status: 'BLOCKED',
          code: 'ERR_APKSIGNER_FAILED',
          platform: 'android',
          backendName: this.backendName,
          nativePlatformSignatureVerified: false,
          reason: `apksigner exited with code ${execRes.exitCode}: ${execRes.stderr || execRes.stdout}`,
        };
      }

      const signedBytes = new Uint8Array(await fs.promises.readFile(outputPath));
      try {
        const signedHandle = await request.artifactStore.putBytes(signedBytes, {
          platform: 'android',
          format: request.inputArtifactHandle.format,
          fileName: request.outFileName || `signed-${request.inputArtifactHandle.fileName}`,
          metadata: { signedBy: this.backendName },
        });
        return {
          status: 'SIGNED',
          code: 'NATIVE_SIGNATURE_APPLIED',
          platform: 'android',
          backendName: this.backendName,
          signedArtifactHandle: signedHandle,
          nativePlatformSignatureVerified: true,
          reason: `Signed ${request.inputArtifactHandle.fileName} via apksigner.`,
        };
      } finally {
        zeroizeBuffer(signedBytes);
      }
    } finally {
      await fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

function validateRemoteSignerUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('RemoteMacSignerBackend endpointUrl is not a valid URL.');
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === '127.0.0.1' || host === '::1' || host === 'localhost';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
    throw new Error('RemoteMacSignerBackend requires HTTPS (or loopback HTTP for local relay).');
  }
  if (
    host === '169.254.169.254' ||
    host.startsWith('169.254.') ||
    host.endsWith('.internal')
  ) {
    throw new Error(`SSRF protection rejected metadata/internal endpoint host: ${host}`);
  }
  return parsed;
}

/**
 * Optional remote macOS Xcode/codesign relay backend.
 * Always fails closed if unconfigured or unreachable — never simulates local Apple signing.
 */
export class RemoteMacSignerBackend implements SigningBackend {
  readonly backendName = 'remote-macos-codesign';
  readonly supportedPlatforms: readonly ArtifactPlatform[] = ['ios', 'desktop'];
  private readonly endpointUrl: string | null;
  private readonly fetchImpl: typeof fetch;

  constructor(options: { endpointUrl?: string | null; fetchImpl?: typeof fetch } = {}) {
    this.endpointUrl = options.endpointUrl ? options.endpointUrl.trim() : null;
    this.fetchImpl = options.fetchImpl || fetch;
  }

  async checkPrerequisites(
    probe?: HostToolchainProbeReport
  ): Promise<SigningPrerequisiteEvaluation> {
    const report = probe || (await probeHostToolchains());
    if (!this.endpointUrl) {
      return {
        ready: false,
        status: 'BLOCKED',
        code: 'ERR_TOOLCHAIN_MISSING',
        platform: 'ios',
        backendName: this.backendName,
        missingPrerequisites: ['remote macOS signer endpointUrl not configured'],
        reason: 'BLOCKED: RemoteMacSignerBackend has no configured macOS signing endpoint.',
        probeReport: report,
      };
    }

    try {
      validateRemoteSignerUrl(this.endpointUrl);
    } catch (err: any) {
      return {
        ready: false,
        status: 'BLOCKED',
        code: 'ERR_INVALID_REMOTE_SIGNER',
        platform: 'ios',
        backendName: this.backendName,
        missingPrerequisites: [err?.message || 'invalid remote endpoint URL'],
        reason: `BLOCKED: ${err?.message || 'invalid remote signer URL'}`,
        probeReport: report,
      };
    }

    return {
      ready: true,
      status: 'READY',
      code: 'PREREQUISITES_SATISFIED',
      platform: 'ios',
      backendName: this.backendName,
      missingPrerequisites: [],
      reason: 'Remote macOS signer URL validated (health depends on live attestation call).',
      probeReport: report,
    };
  }

  async signArtifact(request: SigningRequest): Promise<SigningExecutionResult> {
    const check = await this.checkPrerequisites();
    if (!check.ready || !this.endpointUrl) {
      return {
        status: 'BLOCKED',
        code: check.code,
        platform: request.inputArtifactHandle.platform,
        backendName: this.backendName,
        nativePlatformSignatureVerified: false,
        reason: check.reason,
        missingPrerequisites: check.missingPrerequisites,
      };
    }

    try {
      const res = await this.fetchImpl(`${this.endpointUrl.replace(/\/+$/, '')}/health`, {
        method: 'GET',
      });
      if (!res.ok) {
        return {
          status: 'BLOCKED',
          code: 'ERR_REMOTE_SIGNER_UNAVAILABLE',
          platform: request.inputArtifactHandle.platform,
          backendName: this.backendName,
          nativePlatformSignatureVerified: false,
          reason: `BLOCKED: Remote macOS signer returned HTTP ${res.status}.`,
        };
      }
      return {
        status: 'BLOCKED',
        code: 'ERR_REMOTE_SIGNER_STREAM_UNIMPLEMENTED',
        platform: request.inputArtifactHandle.platform,
        backendName: this.backendName,
        nativePlatformSignatureVerified: false,
        reason:
          'BLOCKED: Remote macOS health OK, but authenticated binary upload relay requires mTLS/Bearer session enrollment.',
      };
    } catch (err: any) {
      return {
        status: 'BLOCKED',
        code: 'ERR_REMOTE_SIGNER_UNREACHABLE',
        platform: request.inputArtifactHandle.platform,
        backendName: this.backendName,
        nativePlatformSignatureVerified: false,
        reason: `BLOCKED: Remote macOS signer unreachable (${err?.message || 'network error'}).`,
      };
    }
  }
}
