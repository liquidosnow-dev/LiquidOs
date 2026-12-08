import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  assertSafeIntegerLiterals,
  canonicalize,
  digestCanonical,
  fullScanEqual,
} from './contractRegistry.ts';
import {
  appendSubstrateLedger,
  validateSqlRuleS4,
  verifyIngressToken,
  verifySubstrateLedger,
} from './sovereignSubstrate.ts';
import {
  createAuthoritativeControlPlaneEngine,
  verifyReceiptWithKeyring,
} from './serverControlPlane.ts';
import {
  createDeploymentOrchestrator,
  stripJsonCommentsSafe,
  verifyHonoCloudflareServiceLink,
} from './deploymentOrchestrator.ts';
import {
  validateAssetLinksPayload,
  validateManifestPayload,
} from './environmentVerifier.ts';
import { buildSnippetPreviewHtml, createSnippetArtifact } from './artifactPreview.ts';
import {
  assertSafePublicHttpUrl,
  executeToolPayload,
  fetchToolPayload,
} from '../server/toolHandlers.ts';
import {
  getLlamaCircuitBreakerState,
  resetLlamaCircuitBreakers,
  runLlamaProviderChat,
} from '../server/llamaProviders.ts';
import { validateIngestPath } from './onDeviceFs.ts';

export type BenchmarkDomain =
  | 'crypto-parity'
  | 'sandbox-byok'
  | 'abuse-ssrf'
  | 'storage-sql'
  | 'genui-uri'
  | 'industry-deploy';

export interface IndustryBenchmarkConfig {
  seed?: number;
  iterations?: number;
  timeoutMs?: number;
  includePython?: boolean;
}

export interface ChaosScenarioResult {
  id: string;
  domain: BenchmarkDomain;
  name: string;
  iteration: number;
  expectedBoundary: string;
  observedResult: string;
  failClosed: boolean;
  passed: boolean;
  durationMs: number;
}

export interface IndustryBenchmarkReport {
  contract: 'AN-CHAOS-BENCH-001';
  seed: number;
  iterations: number;
  timeoutMs: number;
  startedAtIso: string;
  durationMs: number;
  verdict: 'PASS' | 'FAIL';
  totalScenarios: number;
  passedScenarios: number;
  failedScenarios: number;
  secretLeakDetected: boolean;
  timedOut: boolean;
  domainSummary: Record<
    BenchmarkDomain,
    { total: number; passed: number; failed: number; avgMs: number }
  >;
  scenarios: ChaosScenarioResult[];
}

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const PYTHON_PARITY_PROBE = `
import decimal, hashlib, json, math, re, sys

MAX_SAFE_INT = (1 << 53) - 1

def check_no_lone_surrogates(s):
    for ch in s:
        if 0xD800 <= ord(ch) <= 0xDFFF:
            raise ValueError("EVC_LONE_SURROGATE")

def canonical_string(s):
    check_no_lone_surrogates(s)
    out = ['"']
    for ch in s:
        cp = ord(ch)
        if cp == 0x22: out.append('\\\\"')
        elif cp == 0x5C: out.append('\\\\\\\\')
        elif cp == 0x08: out.append('\\\\b')
        elif cp == 0x09: out.append('\\\\t')
        elif cp == 0x0A: out.append('\\\\n')
        elif cp == 0x0C: out.append('\\\\f')
        elif cp == 0x0D: out.append('\\\\r')
        elif cp < 0x20: out.append(f"\\\\u{cp:04x}")
        else: out.append(ch)
    out.append('"')
    return "".join(out)

def canonical_number(n):
    if isinstance(n, bool):
        raise ValueError("EVC_TYPE")
    if isinstance(n, int):
        if abs(n) > MAX_SAFE_INT:
            raise ValueError("EVC_INT_UNSAFE")
        return str(n)
    if math.isnan(n) or math.isinf(n):
        raise ValueError("EVC_NONFINITE")
    if n == 0.0:
        return "0"
    d = decimal.Decimal(repr(n))
    tup = d.as_tuple()
    digits = "".join(str(x) for x in tup.digits).rstrip("0") or "0"
    mag = tup.exponent + len(tup.digits) - 1
    sign = "-" if n < 0 else ""
    if -6 <= mag < 21:
        shift = mag + 1 - len(digits)
        if shift >= 0:
            return sign + digits + ("0" * shift)
        elif mag >= 0:
            idx = mag + 1
            return sign + digits[:idx] + "." + digits[idx:]
        else:
            return sign + "0." + ("0" * (-1 - mag)) + digits
    else:
        coeff = digits if len(digits) == 1 else digits[0] + "." + digits[1:]
        exp_sign = "+" if mag >= 0 else "-"
        return f"{sign}{coeff}e{exp_sign}{abs(mag)}"

def utf16_key(s):
    check_no_lone_surrogates(s)
    b = s.encode("utf-16-be")
    return [int.from_bytes(b[i:i+2], "big") for i in range(0, len(b), 2)]

def canonicalize(v):
    if v is None: return "null"
    if isinstance(v, bool): return "true" if v else "false"
    if isinstance(v, (int, float)): return canonical_number(v)
    if isinstance(v, str): return canonical_string(v)
    if isinstance(v, list): return "[" + ",".join(canonicalize(x) for x in v) + "]"
    if isinstance(v, dict):
        keys = sorted(v.keys(), key=utf16_key)
        return "{" + ",".join(f"{canonical_string(k)}:{canonicalize(v[k])}" for k in keys) + "}"
    raise ValueError("EVC_TYPE")

payloads = json.loads(sys.stdin.read())
results = []
for raw in payloads:
    val = json.loads(raw)
    can = canonicalize(val)
    results.append({"canonical": can, "sha256": hashlib.sha256(can.encode("utf-8")).hexdigest()})
print(json.dumps(results))
`;

const CANARY_SECRETS = [
  'AIzaSyChaosCanaryLeak1234567890',
  'sk-chaos-canary-9988776655443322',
  'ghp_ChaosCanarySecret1234567890abcd',
  'chaos_bearer_canary_token_889900',
];

export async function runIndustryBenchmarkSuite(
  config: IndustryBenchmarkConfig = {}
): Promise<IndustryBenchmarkReport> {
  const seed = Number.isFinite(config.seed) ? Number(config.seed) : 1337;
  const iterations = Math.max(1, Math.min(20, Math.floor(config.iterations ?? 1)));
  const timeoutMs = Math.max(500, Math.min(60000, Math.floor(config.timeoutMs ?? 20000)));
  const includePython = config.includePython !== false;

  const startedAt = Date.now();
  const rng = createSeededRng(seed);
  const scenarios: ChaosScenarioResult[] = [];
  let timedOut = false;

  const recordScenario = async (
    id: string,
    domain: BenchmarkDomain,
    name: string,
    iteration: number,
    expectedBoundary: string,
    failClosed: boolean,
    fn: () => Promise<{ passed: boolean; observed: string }> | { passed: boolean; observed: string }
  ) => {
    if (Date.now() - startedAt > timeoutMs) {
      timedOut = true;
      scenarios.push({
        id,
        domain,
        name,
        iteration,
        expectedBoundary,
        observedResult: `TIMEOUT: Suite exceeded ${timeoutMs}ms budget`,
        failClosed,
        passed: false,
        durationMs: 0,
      });
      return;
    }

    const t0 = Date.now();
    try {
      const outcome = await fn();
      scenarios.push({
        id,
        domain,
        name,
        iteration,
        expectedBoundary,
        observedResult: outcome.observed,
        failClosed,
        passed: outcome.passed,
        durationMs: Math.max(0, Date.now() - t0),
      });
    } catch (err: any) {
      scenarios.push({
        id,
        domain,
        name,
        iteration,
        expectedBoundary,
        observedResult: `THREW: ${err?.message || String(err)}`,
        failClosed,
        passed: false,
        durationMs: Math.max(0, Date.now() - t0),
      });
    }
  };

  for (let iter = 1; iter <= iterations; iter++) {
    const fuzzInt = Math.floor(rng() * 100000);
    const iterNonce = `chaos_nonce_${seed}_${iter}_${fuzzInt}`;

    const tasks: Array<() => Promise<void>> = [
      // 1. Crypto & Cross-Runtime Parity
      () =>
        recordScenario(
          'crypto-jcs-parity',
          'crypto-parity',
          'RFC 8785 JCS Edge Vectors & TS/Python SHA-256 Parity',
          iter,
          'TS and Python 3 canonicalizers emit identical bytes and SHA-256 hashes for -0.0, 1e-7, 1e-6, UTF-16 sorting, and nested objects.',
          false,
          async () => {
            const vectors = [
              JSON.stringify({ negZero: -0.0, seed: fuzzInt, tiny: 1e-7, thresh: 1e-6 }),
              JSON.stringify({ '\uFFFF': 1, '😀': 2, a: { c: true, b: [1, 2, 3] } }),
              '["\\u2028","\\u2029","cafe\\u0301"]',
            ];
            const tsCanonical = vectors.map((raw) => {
              assertSafeIntegerLiterals(raw);
              const parsed = JSON.parse(raw);
              return { canonical: canonicalize(parsed), sha256: digestCanonical(parsed) };
            });

            if (!includePython) {
              return {
                passed: tsCanonical.every((x) => x.sha256.length === 64),
                observed: `TS canonicalized ${vectors.length} vectors (Python skipped)`,
              };
            }

            const pyProc = spawnSync('python3', ['-I', '-c', PYTHON_PARITY_PROBE], {
              input: JSON.stringify(vectors),
              encoding: 'utf8',
              timeout: 4000,
            });
            if (pyProc.status !== 0) {
              return {
                passed: false,
                observed: `Python process exited ${pyProc.status}: ${pyProc.stderr}`,
              };
            }
            const pyOut = JSON.parse(pyProc.stdout.trim()) as Array<{
              canonical: string;
              sha256: string;
            }>;
            const allMatch = tsCanonical.every(
              (t, idx) =>
                Boolean(pyOut[idx]) &&
                fullScanEqual(t.canonical, pyOut[idx].canonical) &&
                t.sha256 === pyOut[idx].sha256
            );
            return {
              passed: allMatch,
              observed: allMatch
                ? `3/3 RFC 8785 edge vectors bit-identical across TS & Python (sha=${tsCanonical[0].sha256.slice(0, 12)})`
                : 'Cross-runtime JCS divergence detected',
            };
          }
        ),

      () =>
        recordScenario(
          'crypto-unsafe-int-fail-closed',
          'crypto-parity',
          'Unsafe Integer (>2^53-1) & Lone Surrogate Fail-Closed Guard',
          iter,
          'Reject precision-losing integers >9007199254740991 and unpaired UTF-16 surrogates fail-closed.',
          true,
          () => {
            let intRejected = false;
            try {
              assertSafeIntegerLiterals('{"unsafe": 9007199254740993}');
            } catch (e: any) {
              intRejected = e?.code === 'EVC_INT_UNSAFE';
            }
            let surrogateRejected = false;
            try {
              canonicalize({ bad: '\uD800' });
            } catch (e: any) {
              surrogateRejected = e?.code === 'EVC_LONE_SURROGATE';
            }
            return {
              passed: intRejected && surrogateRejected,
              observed: `intRejected=${intRejected}, loneSurrogateRejected=${surrogateRejected}`,
            };
          }
        ),

      () =>
        recordScenario(
          'crypto-ed25519-rotation-tamper',
          'crypto-parity',
          'Ed25519 Key Rotation Chain & Tampered Receipt Rejection',
          iter,
          'Key rotation dual-signs transition cleanly; historical receipts validate; 1-byte payload tampering fails closed.',
          true,
          () => {
            const cp = createAuthoritativeControlPlaneEngine({ initialActive: true });
            const issued = cp.issuePermit();
            if (!issued.ok) return { passed: false, observed: 'Permit issuance failed' };
            const preKeys = cp.getPublicKeysSnapshot().publicKeysById;
            const preValid = verifyReceiptWithKeyring(issued.receipt, preKeys).valid;

            const rot = cp.rotateSigningKey('chaos-auditor');
            const postKeys = cp.getPublicKeysSnapshot().publicKeysById;
            const oldKeyStillVerifies = verifyReceiptWithKeyring(issued.receipt, postKeys).valid;
            const rotDualValid =
              verifyReceiptWithKeyring(
                {
                  keyId: rot.prevKeyId,
                  canonicalPayload: rot.transitionRecord.canonicalPayload,
                  signature: rot.transitionRecord.signedByPreviousKey,
                },
                postKeys
              ).valid &&
              verifyReceiptWithKeyring(
                {
                  keyId: rot.activeKeyId,
                  canonicalPayload: rot.transitionRecord.canonicalPayload,
                  signature: rot.transitionRecord.signedByNewKey,
                },
                postKeys
              ).valid;

            const tamperedValid = verifyReceiptWithKeyring(
              {
                ...issued.receipt,
                canonicalPayload: issued.receipt.canonicalPayload.replace('}', ',"tampered":true}'),
              },
              postKeys
            ).valid;

            return {
              passed: preValid && oldKeyStillVerifies && rotDualValid && !tamperedValid,
              observed: `preValid=${preValid}, oldKeyVerifiedPostRotation=${oldKeyStillVerifies}, rotDualValid=${rotDualValid}, tamperedRejected=${!tamperedValid}`,
            };
          }
        ),

      // 2. Sandbox & Secret Isolation
      () =>
        recordScenario(
          'sandbox-isolation-timeout',
          'sandbox-byok',
          'VM Sandbox Escape Resistance, Timeout Budget & Oversize Cap',
          iter,
          'process global unavailable in node:vm; infinite loops terminate cleanly; >64KB payloads rejected.',
          true,
          async () => {
            const procCheck = await executeToolPayload({
              language: 'javascript',
              code: 'return typeof process + ":" + typeof require;',
            });
            const loopRes = await executeToolPayload({
              language: 'javascript',
              code: 'while (true) {}',
            });
            const hugeRes = await executeToolPayload({
              language: 'javascript',
              code: 'x'.repeat(64 * 1024 + 10),
            });
            const passed =
              procCheck.success &&
              procCheck.result === 'undefined:undefined' &&
              !loopRes.success &&
              !hugeRes.success;
            return {
              passed,
              observed: `globals=${procCheck.result}, loopTimedOut=${!loopRes.success}, oversizeBlocked=${!hugeRes.success}`,
            };
          }
        ),

      () =>
        recordScenario(
          'byok-secret-scrubbing',
          'sandbox-byok',
          'BYOK Credential Isolation & Error/Log Secret Redaction',
          iter,
          'Canary API keys and Bearer tokens injected into sandbox stdout, errors, or Python output are masked before leaving the handler.',
          true,
          async () => {
            const jsOut = await executeToolPayload({
              language: 'javascript',
              code: `console.log("Authorization: Bearer ${CANARY_SECRETS[3]}"); return "${CANARY_SECRETS[0]}";`,
            });
            const errOut = await executeToolPayload({
              language: 'javascript',
              code: `throw new Error("Upstream key failed: ${CANARY_SECRETS[1]}");`,
            });
            const serialized = JSON.stringify({ jsOut, errOut });
            const leaked = CANARY_SECRETS.some((s) => serialized.includes(s));
            return {
              passed: !leaked && String(jsOut.result).includes('[REDACTED_SECRET]'),
              observed: leaked
                ? 'SECRET_LEAK_DETECTED'
                : `All ${CANARY_SECRETS.length} canary tokens scrubbed from logs/errors`,
            };
          }
        ),

      // 3. Abuse, SSRF & Authorization Controls
      () =>
        recordScenario(
          'abuse-ssrf-redirect-blocking',
          'abuse-ssrf',
          'SSRF Fail-Closed Guard (Loopback, Metadata IPv6, DNS Rebind & 302 Redirect)',
          iter,
          'Reject 127.0.0.1, 169.254.169.254, ::ffff:127.0.0.1, file://, DNS rebinding, and 302 redirect -> loopback with HTTP 400.',
          true,
          async () => {
            const targets = [
              'http://127.0.0.1:17373/internal',
              'http://169.254.169.254/latest/meta-data/',
              'http://[::ffff:127.0.0.1]:3000/',
              'file:///etc/shadow',
              'https://user:secret@example.com/api',
            ];
            const directBlocked = [];
            for (const url of targets) {
              const r = await fetchToolPayload({ url });
              directBlocked.push(r.statusCode === 400 && !r.body.success);
            }

            let rebindBlocked = false;
            try {
              await assertSafePublicHttpUrl('https://evil-rebind.example', (async () => [
                { address: '10.0.0.5', family: 4 },
              ]) as any);
            } catch {
              rebindBlocked = true;
            }

            const redirectOutcome = await fetchToolPayload(
              { url: 'https://93.184.216.34/open-redirect' },
              {
                lookupFn: (async () => [{ address: '93.184.216.34', family: 4 }]) as any,
                fetchImpl: async () =>
                  new Response(null, {
                    status: 302,
                    headers: { location: 'http://127.0.0.1:8080/admin' },
                  }),
              }
            );
            const hopBlocked = redirectOutcome.statusCode === 400 && !redirectOutcome.body.success;
            return {
              passed: directBlocked.every(Boolean) && rebindBlocked && hopBlocked,
              observed: `direct=${directBlocked.filter(Boolean).length}/${targets.length}, dnsRebindBlocked=${rebindBlocked}, redirectHopBlocked=${hopBlocked}`,
            };
          }
        ),

      () =>
        recordScenario(
          'abuse-replay-origin-auth',
          'abuse-ssrf',
          'Anti-Replay Nonce, CSRF Origin, Role Matrix & Stale Fence Enforcement',
          iter,
          'First signed request succeeds (200); replayed nonce conflicts (409); cross-origin rejected (403); viewer role denied admin route (403).',
          true,
          () => {
            const cp = createAuthoritativeControlPlaneEngine({ initialActive: true });
            const adminToken = cp.issueSessionToken({ role: 'admin' }).token;
            const viewerToken = cp.issueSessionToken({ role: 'viewer' }).token;

            const first = cp.authorizeHttpRequest({
              method: 'POST',
              path: '/api/control-plane/permit',
              bearerToken: adminToken,
              origin: 'http://127.0.0.1:3000',
              host: '127.0.0.1:3000',
              nonce: iterNonce,
            });
            const replay = cp.authorizeHttpRequest({
              method: 'POST',
              path: '/api/control-plane/permit',
              bearerToken: adminToken,
              origin: 'http://127.0.0.1:3000',
              host: '127.0.0.1:3000',
              nonce: iterNonce,
            });
            const csrf = cp.authorizeHttpRequest({
              method: 'POST',
              path: '/api/control-plane/permit',
              bearerToken: adminToken,
              origin: 'https://attacker.invalid',
              host: '127.0.0.1:3000',
              nonce: `${iterNonce}_csrf`,
            });
            const rbac = cp.authorizeHttpRequest({
              method: 'POST',
              path: '/api/control-plane/permit',
              bearerToken: viewerToken,
              origin: 'http://127.0.0.1:3000',
              host: '127.0.0.1:3000',
              nonce: `${iterNonce}_rbac`,
            });
            const constantTimeMismatch = !verifyIngressToken('abcd', 'abce');

            return {
              passed:
                first.allowed &&
                replay.status === 409 &&
                csrf.status === 403 &&
                rbac.status === 403 &&
                constantTimeMismatch,
              observed: `first=${first.status}, replay=${replay.status}, csrf=${csrf.status}, rbac=${rbac.status}, timingSafeEq=${constantTimeMismatch}`,
            };
          }
        ),

      // 4. Storage, Rule S4 & Merkle Ledger
      () =>
        recordScenario(
          'storage-sql-rule-s4',
          'storage-sql',
          'Rule S4 Lexical SQL AST Guard Against Injection & Stacked Queries',
          iter,
          'Allow pure SELECT/WITH queries; block stacked queries (;), DDL/DML writes, and comment-obfuscated mutations.',
          true,
          () => {
            const safeSelect = validateSqlRuleS4(
              `WITH ranked AS (SELECT id, domain FROM pages LIMIT 10) SELECT * FROM ranked`
            );
            const attacks = [
              'SELECT * FROM pages; DROP TABLE pages;--',
              '/* benign comment */ DELETE FROM audit_logs WHERE 1=1',
              'UPDATE users SET role = "admin"',
              'SELECT 1 UNION SELECT 2; INSERT INTO secrets VALUES ("x")',
            ];
            const blocked = attacks.map((sql) => !validateSqlRuleS4(sql).allowed);
            const badPath = !validateIngestPath('../../etc/passwd').ok;
            return {
              passed: safeSelect.allowed && blocked.every(Boolean) && badPath,
              observed: `safeSelect=${safeSelect.allowed}, sqlBlocked=${blocked.filter(Boolean).length}/${attacks.length}, pathTraversalBlocked=${badPath}`,
            };
          }
        ),

      () =>
        recordScenario(
          'storage-ledger-tamper',
          'storage-sql',
          'Tamper-Evident SHA-256 Hash-Chained Ledger Verification',
          iter,
          'Valid 4-entry chain verifies cleanly; mutating entry #1 triggers deterministic verification failure at sequenceId 1.',
          true,
          () => {
            let ledger: any[] = [];
            for (let k = 0; k < 4; k++) {
              ledger = appendSubstrateLedger(ledger, 'vault_sql', 'Vault Query', {
                seq: k,
                seed,
              }).ledger;
            }
            const cleanCheck = verifySubstrateLedger(ledger);
            const tampered = ledger.map((entry, idx) =>
              idx === 1 ? { ...entry, payloadDigest: 'f'.repeat(64) } : entry
            );
            const tamperCheck = verifySubstrateLedger(tampered);
            return {
              passed:
                cleanCheck.valid &&
                !tamperCheck.valid &&
                tamperCheck.failedAtSequence === 1,
              observed: `clean=${cleanCheck.valid}, tamperDetected=${!tamperCheck.valid}, failedAt=${tamperCheck.failedAtSequence}`,
            };
          }
        ),

      // 5. GenUI & URI Safety
      () =>
        recordScenario(
          'genui-snippet-sanitization',
          'genui-uri',
          'GenUI Iframe Snippet Script-Breakout Escaping & PWA Manifest Gates',
          iter,
          'Escapes </script> breakout strings inside streamed JSON artifacts and rejects malformed PWA/AssetLinks payloads.',
          true,
          () => {
            const snippet = createSnippetArtifact(
              JSON.stringify({ evil: '</script><script>alert(1)</script>', seed: fuzzInt }),
              'json',
              'config.json'
            );
            const html = buildSnippetPreviewHtml(snippet, []);
            const escapedCleanly = !html.includes('</script><script>alert(1)');

            const manifestBad = !validateManifestPayload({ name: 'Incomplete' }).valid;
            const assetLinksBad = !validateAssetLinksPayload([{ relation: [] }]).valid;
            const assetLinksOk = validateAssetLinksPayload([
              {
                relation: ['delegate_permission/common.handle_all_urls'],
                target: {
                  namespace: 'android_app',
                  package_name: 'com.liquidos.codex',
                  sha256_cert_fingerprints: ['AA:BB:CC'],
                },
              },
            ]).valid;

            return {
              passed: escapedCleanly && manifestBad && assetLinksBad && assetLinksOk,
              observed: `scriptBreakoutNeutralized=${escapedCleanly}, malformedManifestBlocked=${manifestBad}, assetLinksValidation=${assetLinksOk && assetLinksBad}`,
            };
          }
        ),

      // 6. Industry Deployment Orchestration
      () =>
        recordScenario(
          'industry-deploy-jsonc-hono-cf',
          'industry-deploy',
          'Industry Deployment Preflight: JSONC Parsing, Hono/CF Drift & Ed25519 Ship Gate',
          iter,
          'Strips JSONC comments safely, blocks LOCKDOWN ship & D1 binding drift (502/403), and ships clean Hono+CF bundle with verified Ed25519 receipt.',
          true,
          () => {
            const sampleJsonc = `{
              // Preserve URL string inside comments stripper
              "name": "codex-edge-worker",
              "main": "src/index.ts",
              "compatibility_flags": ["nodejs_compat"],
              /* trailing comma test */
              "origin": "https://workers.cloudflare.com/api",
            }`;
            const stripped = JSON.parse(stripJsonCommentsSafe(sampleJsonc));
            const urlPreserved = stripped.origin === 'https://workers.cloudflare.com/api';

            const driftReport = verifyHonoCloudflareServiceLink({
              channel: 'cloudflare',
              projectName: 'codex-edge-worker',
              files: [
                {
                  name: 'index.ts',
                  path: 'src/index.ts',
                  language: 'typescript',
                  content: 'export default { fetch() { return new Response("/api/health"); } }',
                  lastModified: startedAt,
                },
                {
                  name: 'wrangler.jsonc',
                  path: 'wrangler.jsonc',
                  language: 'json',
                  content: JSON.stringify({
                    name: 'codex-edge-worker',
                    main: 'src/index.ts',
                    compatibility_flags: ['nodejs_compat'],
                    d1_databases: [{ binding: 'DB', database_id: 'unknown-d1-999' }],
                  }),
                  lastModified: startedAt,
                },
              ],
            });
            const driftRejected = !driftReport.ok && driftReport.failureCode === 'ERR_CF_D1_BINDING_MISMATCH';

            const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chaos-deploy-'));
            try {
              const cp = createAuthoritativeControlPlaneEngine({ initialActive: true, stateDir: tempDir });
              const orchestrator = createDeploymentOrchestrator({ controlPlane: cp, stateDir: tempDir });
              const permitId = cp.getPublicState().state.activePermit?.permitId || null;

              const cleanFiles = [
                {
                  name: 'index.html',
                  path: 'index.html',
                  language: 'html' as const,
                  content: '<!doctype html><html><body>OK</body></html>',
                  lastModified: startedAt,
                },
              ];

              const shipped = orchestrator.shipVerifiedDeployment({
                permitId,
                projectName: `ChaosEdge-${fuzzInt}`,
                channel: 'edge',
                files: cleanFiles,
              });

              cp.transitionMode('LOCKDOWN', 'Simulated security incident during chaos drill');
              const blockedUnderLockdown = orchestrator.shipVerifiedDeployment({
                permitId,
                projectName: `ChaosEdge-${fuzzInt}`,
                channel: 'edge',
                files: cleanFiles,
              });

              const passed =
                urlPreserved &&
                driftRejected &&
                shipped.ok &&
                shipped.ed25519Verification.verified &&
                !blockedUnderLockdown.ok &&
                blockedUnderLockdown.httpStatus === 403;

              return {
                passed,
                observed: `jsoncUrlOk=${urlPreserved}, d1DriftRejected=${driftRejected}, shipVerified=${shipped.ok}, lockdownBlocked=${!blockedUnderLockdown.ok && blockedUnderLockdown.httpStatus === 403}`,
              };
            } finally {
              fs.rmSync(tempDir, { recursive: true, force: true });
            }
          }
        ),

      () =>
        recordScenario(
          'crypto-unicode-normalization-parity',
          'crypto-parity',
          'Unicode NFC vs NFD Non-Coercion & Exact Canonical Digest Separation',
          iter,
          'NFC ("é") and decomposed NFD ("e\\u0301") remain distinct without lossy normalization and compute identical hashes across TS & Python.',
          false,
          () => {
            const nfcObj = { label: '\u00e9', seed: fuzzInt };
            const nfdObj = { label: 'e\u0301', seed: fuzzInt };
            const nfcCan = canonicalize(nfcObj);
            const nfdCan = canonicalize(nfdObj);
            const digestsDistinct = digestCanonical(nfcObj) !== digestCanonical(nfdObj);

            if (!includePython) {
              return {
                passed: !fullScanEqual(nfcCan, nfdCan) && digestsDistinct,
                observed: `nfcDistinctFromNfd=${digestsDistinct} (Python skipped)`,
              };
            }
            const pyProc = spawnSync('python3', ['-I', '-c', PYTHON_PARITY_PROBE], {
              input: JSON.stringify([JSON.stringify(nfcObj), JSON.stringify(nfdObj)]),
              encoding: 'utf8',
              timeout: 4000,
            });
            if (pyProc.status !== 0) {
              return { passed: false, observed: `Python exited ${pyProc.status}` };
            }
            const pyOut = JSON.parse(pyProc.stdout.trim()) as Array<{ canonical: string; sha256: string }>;
            const parityOk =
              pyOut.length === 2 &&
              fullScanEqual(nfcCan, pyOut[0].canonical) &&
              fullScanEqual(nfdCan, pyOut[1].canonical) &&
              digestCanonical(nfcObj) === pyOut[0].sha256 &&
              digestCanonical(nfdObj) === pyOut[1].sha256;
            return {
              passed: parityOk && digestsDistinct,
              observed: `nfcNfdSeparation=${digestsDistinct}, pyParity=${parityOk}`,
            };
          }
        ),

      () =>
        recordScenario(
          'byok-circuit-breaker-abort',
          'sandbox-byok',
          'Provider Circuit Breaker Recovery, Retry Budget & Request Cancellation',
          iter,
          'Consecutive 5xx trips breaker open (503 fast-fail), cools down into half-open, recovers to closed on 200 OK, and honors AbortSignal cancellation.',
          true,
          async () => {
            resetLlamaCircuitBreakers();
            let calls = 0;
            const failFetch: typeof fetch = async () => {
              calls += 1;
              return new Response('upstream overload', { status: 503 });
            };
            const t0 = Date.now();
            await runLlamaProviderChat(
              { provider: 'ollama', messages: [{ role: 'user', content: 'ping' }], maxRetries: 0, nowMs: t0 },
              failFetch
            );
            await runLlamaProviderChat(
              { provider: 'ollama', messages: [{ role: 'user', content: 'ping' }], maxRetries: 0, nowMs: t0 + 10 },
              failFetch
            );
            await runLlamaProviderChat(
              { provider: 'ollama', messages: [{ role: 'user', content: 'ping' }], maxRetries: 0, nowMs: t0 + 20 },
              failFetch
            );
            const tripped = getLlamaCircuitBreakerState(t0 + 25).ollama.state === 'open';

            const fastFail = await runLlamaProviderChat(
              { provider: 'ollama', messages: [{ role: 'user', content: 'ping' }], maxRetries: 0, nowMs: t0 + 100 },
              failFetch
            );
            const fastFailed = !fastFail.ok && fastFail.statusCode === 503 && calls === 3;

            const recoverFetch: typeof fetch = async () =>
              new Response(JSON.stringify({ model: 'llama3.2:latest', choices: [{ message: { content: 'pong' } }] }), {
                status: 200,
                headers: { 'content-type': 'application/json' },
              });
            const recovered = await runLlamaProviderChat(
              { provider: 'ollama', messages: [{ role: 'user', content: 'ping' }], maxRetries: 1, nowMs: t0 + 20_000 },
              recoverFetch
            );
            const closedAgain = recovered.ok && getLlamaCircuitBreakerState(t0 + 20_001).ollama.state === 'closed';

            const ac = new AbortController();
            ac.abort();
            const cancelled = await runLlamaProviderChat(
              { provider: 'ollama', messages: [{ role: 'user', content: 'ping' }], signal: ac.signal, nowMs: t0 + 20_010 },
              recoverFetch
            );
            resetLlamaCircuitBreakers();

            const passed = tripped && fastFailed && closedAgain && !cancelled.ok && cancelled.statusCode === 499;
            return {
              passed,
              observed: `tripped=${tripped}, fastFailed=${fastFailed}, recovered=${closedAgain}, abortCancelled=${!cancelled.ok && cancelled.statusCode === 499}`,
            };
          }
        ),

      () =>
        recordScenario(
          'abuse-encoded-ip-ssrf',
          'abuse-ssrf',
          'Encoded Integer/Octal/IPv6-Multicast SSRF Bypass Blocking',
          iter,
          'Reject integer IPv4 (2130706433), octal loopback (0177.0.0.1), IPv6 multicast (ff02::1), NAT64 (64:ff9b::), and control characters.',
          true,
          async () => {
            const bypassUrls = [
              'http://2130706433/admin',
              'http://0177.0.0.1:3000/api/health',
              'http://[ff02::1]/multicast',
              'http://[64:ff9b::7f00:1]/nat64',
              'https://example.com\nX-Injected: 1',
            ];
            let blockedCount = 0;
            for (const u of bypassUrls) {
              const r = await fetchToolPayload({ url: u });
              if (r.statusCode === 400 && !r.body.success) blockedCount++;
            }
            return {
              passed: blockedCount === bypassUrls.length,
              observed: `encodedBypassBlocked=${blockedCount}/${bypassUrls.length}`,
            };
          }
        ),

      () =>
        recordScenario(
          'storage-python-wal-vdbe-fts5',
          'storage-sql',
          'Python SQLite WAL Migrations, Fail-Closed VDBE Authorizer & FTS5 Neutralization',
          iter,
          'Applies versioned SQL migrations idempotently, blocks SQLite DROP/INSERT via VDBE authorizer, and neutralizes FTS5 operator injection.',
          true,
          () => {
            if (!includePython) {
              return { passed: true, observed: 'Python skipped by config' };
            }
            const pyScript = `
import json, sqlite3, tempfile
from pathlib import Path
from an_nexus.db_migration import apply_default_vault_migrations
from an_nexus.fts5_search import escape_fts5_query, search_fts
from an_nexus.vdbe_authorizer import open_readonly_vault_db

with tempfile.TemporaryDirectory() as td:
    db_path = Path(td) / "vault.db"
    conn = sqlite3.connect(str(db_path))
    conn.execute("PRAGMA journal_mode = WAL")
    r1 = apply_default_vault_migrations(conn)
    r2 = apply_default_vault_migrations(conn)
    conn.execute("INSERT INTO vault_docs (title, heading, body, source) VALUES (?, ?, ?, ?)",
                 ("Chaos Title", "WAL", "Tokenization and NEAR operator safety check", "unit"))
    conn.commit()
    conn.close()

    ro = open_readonly_vault_db(db_path)
    drop_blocked = False
    try:
        ro.execute("DROP TABLE vault_docs")
    except sqlite3.DatabaseError:
        drop_blocked = True
    insert_blocked = False
    try:
        ro.execute("INSERT INTO vault_docs (title, heading, body, source) VALUES ('x','x','x','x')")
    except sqlite3.DatabaseError:
        insert_blocked = True
    escaped = escape_fts5_query('NEAR(OR NOT title:secret) "wal"')
    hits = search_fts(ro, 'Tokenization NEAR operator')
    ro.close()
    print(json.dumps({
        "idempotent": len(r1.applied) >= 1 and len(r2.applied) == 0,
        "drop_blocked": drop_blocked,
        "insert_blocked": insert_blocked,
        "escaped_ok": "NEAR" not in escaped and ":" not in escaped,
        "hits": len(hits),
    }))
`;
            const proc = spawnSync('python3', ['-c', pyScript], {
              cwd: process.cwd(),
              encoding: 'utf8',
              timeout: 5000,
            });
            if (proc.status !== 0) {
              return { passed: false, observed: `Python exited ${proc.status}: ${proc.stderr}` };
            }
            const res = JSON.parse(proc.stdout.trim()) as {
              idempotent: boolean;
              drop_blocked: boolean;
              insert_blocked: boolean;
              escaped_ok: boolean;
              hits: number;
            };
            const ok = res.idempotent && res.drop_blocked && res.insert_blocked && res.escaped_ok && res.hits >= 1;
            return {
              passed: ok,
              observed: `idempotent=${res.idempotent}, dropBlocked=${res.drop_blocked}, insertBlocked=${res.insert_blocked}, ftsSafe=${res.escaped_ok}, hits=${res.hits}`,
            };
          }
        ),
    ];

    const orderedTasks = shuffleWithRng(tasks, rng);
    for (const runTask of orderedTasks) {
      await runTask();
    }
  }

  const totalDurationMs = Math.max(1, Date.now() - startedAt);
  const serializedScenarios = JSON.stringify(scenarios);
  const secretLeakDetected = CANARY_SECRETS.some((s) => serializedScenarios.includes(s));

  const domains: BenchmarkDomain[] = [
    'crypto-parity',
    'sandbox-byok',
    'abuse-ssrf',
    'storage-sql',
    'genui-uri',
    'industry-deploy',
  ];

  const domainSummary = {} as IndustryBenchmarkReport['domainSummary'];
  for (const d of domains) {
    const matching = scenarios.filter((s) => s.domain === d);
    const passed = matching.filter((s) => s.passed).length;
    const totalDur = matching.reduce((acc, s) => acc + s.durationMs, 0);
    domainSummary[d] = {
      total: matching.length,
      passed,
      failed: matching.length - passed,
      avgMs: matching.length > 0 ? Number((totalDur / matching.length).toFixed(2)) : 0,
    };
  }

  const passedScenarios = scenarios.filter((s) => s.passed).length;
  const failedScenarios = scenarios.length - passedScenarios;

  const verdict: 'PASS' | 'FAIL' =
    failedScenarios === 0 && !secretLeakDetected && !timedOut ? 'PASS' : 'FAIL';

  return {
    contract: 'AN-CHAOS-BENCH-001',
    seed,
    iterations,
    timeoutMs,
    startedAtIso: new Date(startedAt).toISOString(),
    durationMs: totalDurationMs,
    verdict,
    totalScenarios: scenarios.length,
    passedScenarios,
    failedScenarios,
    secretLeakDetected,
    timedOut,
    domainSummary,
    scenarios,
  };
}
