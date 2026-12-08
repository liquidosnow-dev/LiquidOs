# Security Summary

## Reviewed Scope

- **Backend runtime & routes**: `server.ts`, `src/server/toolHandlers.ts`, `src/server/connectorVault.ts`, `src/server/llamaProviders.ts`, `src/server/toolFunctions.ts`, `src/utils/serverControlPlane.ts`, `src/utils/industryBenchmarkSuite.ts`
- **Client templates, preview bridge & database client**: `src/utils/toolExecutor.ts`, `src/utils/contractRegistry.ts`, `src/utils/sandboxEngine.ts`, `src/services/templates.ts`, `src/contexts/FirebaseContext.tsx`, `index.html`, `firebase-blueprint.json`, `firestore.rules`
- **Python runtime modules**: `an_nexus/vdbe_authorizer.py`, `an_nexus/db_migration.py`, `an_nexus/fts5_search.py`, `tests/test_an_nexus.py`
- **CI, build & dependencies**: `.github/workflows/deploy-pages.yml`, `package.json`, `scripts/chaos-benchmark.ts`, `src/server/securityHardening.test.ts`

## Issues Resolved

| Severity | Area | Finding | Resolution |
| :--- | :--- | :--- | :--- |
| High | Server Route Protection (`server.ts`, `src/utils/serverControlPlane.ts`) | Mutating API endpoints lacked same-origin checks when running behind a reverse proxy or direct localhost hostnames, and workspace-modifying routes (`/api/tests/vitest/save`, `/api/tests/vitest/run-stream`, `/api/audit/playstore/assetlinks`) remained callable even when `NODE_ENV=production`. | Extracted top-level `checkSameOriginRequest` (supporting `Origin`, `Referer`, `Host`, and `X-Forwarded-Host`), enforced `assertSameOriginMutation` on mutating endpoints, and added `assertDevWorkspaceWritable` to reject disk-writing endpoints with HTTP `403` in production. |
| High | Hardcoded Token Fallback (`server.ts`) | `/api/substrate/sql-guard` fell back to a hardcoded bearer secret literal (`los_127_0_0_1_17373_bearer`) whenever an `Authorization: Bearer` header arrived without an explicit `expectedToken` body parameter. | Replaced the fallback with `process.env.SUBSTRATE_LOCAL_TOKEN` and made bearer-authenticated requests fail closed (`401`) when no verification secret is configured. |
| High | Archive Path Traversal (`server.ts`) | `buildTarGzBuffer` and `/api/workspace/export-tar` stripped only `../` via string replacement (bypassable with patterns like `....//` or backslashes), and `/api/workspace/coalition-module/:moduleId` resolved paths without checking directory containment. | Added `sanitizeArchiveRelativePath` using POSIX path normalization while rejecting NUL bytes, backslashes, leading slashes, and `.` / `..` segments; added root-prefix boundary validation (`abs.startsWith(rootDir + path.sep)`) for coalition module reads. |
| High | Native Production Startup & Framework Compatibility (`server.ts`, `src/server/toolFunctions.ts`, `src/utils/industryBenchmarkSuite.ts`) | `node server.ts` (`npm start`) failed with module-resolution and syntax errors (`ERR_MODULE_NOT_FOUND` on extensionless imports and a helper nested inside `createAuthoritativeControlPlaneEngine`); upgrading `@tanstack/react-start` to `1.170.1` broke `.inputValidator(...)` at runtime. | Restored module top-level helper placement, added explicit `.ts` / `type` imports across server-imported files, switched `createServerFn` builders to `.validator(...)`, and verified direct `NODE_ENV=production node server.ts` startup. |
| High | Outbound Fetch, Redirect & Credential Isolation (`src/server/toolHandlers.ts`, `src/server/llamaProviders.ts`, `src/server/connectorVault.ts`) | Provider fetches could follow redirects carrying `Authorization` headers; secret scrubbing omitted GitHub (`ghp_`), Basic auth headers, Hugging Face (`hf_`), Perplexity (`pplx-`), OpenRouter (`sk-or-v1-`), Google OAuth prefixes (`ya29.`), and query parameters (`key`, `token`, `access_token`); concurrent vault/state atomic temp files risked collisions and permissive file modes. | Added `redirect: 'error'`, per-provider circuit-breaker cooldown and recovery (`open` -> `half_open` -> `closed`), capped retries (`429` never retried), request cancellation propagation, expanded SSRF blocking (octal/decimal IPs, IPv6 multicast/NAT64, control characters), expanded token masking across errors and subprocess tails, and unique atomic temp files (`0o600` permissions). |
| Medium | Client Sandbox Templates & Window Messaging (`src/utils/contractRegistry.ts`, `src/utils/sandboxEngine.ts`, `src/services/templates.ts`, `src/utils/toolExecutor.ts`) | Starter HTML templates interpolated dynamic values into `innerHTML`, and the iframe console bridge processed `message` events without checking `event.source === window.parent`. | Replaced `innerHTML` string interpolation in starter templates with `document.createElement` and `textContent`, removed `alert(...)` from the fault template, and verified `event.source === window.parent` in the console bridge listener. |
| Medium | Input Validation & Unbounded Firestore Query (`server.ts`, `src/contexts/FirebaseContext.tsx`, `firebase-blueprint.json`) | Missing/non-array `req.body.messages` caused `/api/ai/chat` to throw an unhandled `TypeError` (`500`); Firestore project subscription lacked a `limit(...)`; `firebase-blueprint.json` omitted numeric/length constraints enforced by `firestore.rules`. | Validated `messages` as a non-empty array (`400`), added `limit(50)` to the Firestore `projects` query, synced schema bounds in `firebase-blueprint.json`, and validated `ownerUid` format on connector endpoints. |
| Medium | Python SQLite FTS5 Read-Only Authorizer (`an_nexus/vdbe_authorizer.py`) | Opening a read-only SQLite connection with the fail-closed VDBE authorizer caused FTS5 virtual table queries to fail (`vtable constructor failed: vault_fts`) because FTS5 internally queries `PRAGMA data_version` and schema metadata. | Allowed strictly read-only `PRAGMA data_version` inside the Python authorizer and pre-warmed `vault_fts` metadata prior to installing the authorizer while keeping `DROP`, `INSERT`, `UPDATE`, `DELETE`, and other pragmas denied. |
| Medium | Dependencies & Broken CI Gate (`package.json`, `.github/workflows/deploy-pages.yml`) | Direct dependencies (`@tanstack/react-start`, `@tanstack/react-router`, `vite`) had known security advisories, and the GitHub Actions workflow invoked `npm ci` despite the repository using `bun.lock`. | Upgraded `@tanstack/react-start` to `1.170.1`, `@tanstack/react-router` to `1.171.0`, and `vite` to `8.4.1`; switched CI to `bun install --frozen-lockfile`, and added Firestore rules linting, seeded chaos verification, and live `NODE_ENV=production node server.ts` boot verification. |

## Remaining Operational Items

- **Firebase Provisioning Credentials**: `firebase-applet-config.json` still contains the placeholder API key (`AIzaSyDummyKeyForApplet123456`) because the linked Cloud project (`gen-lang-client-0589924676`) lacked provisioning permissions during automated setup. Generating real Firebase web credentials in Firebase Console is still required before cloud Firestore authentication and persistence work in deployment.
- **Python `cryptography` Package**: In environments where the `cryptography` Python package is not installed, 19 signing/continuity Python tests report explicit skips (`OK (skipped=19)`) and fail closed when signing is invoked.

## Safeguards Verified

- **Same-origin protection & reverse-proxy awareness**: Mutating API routes reject mismatched `Origin`/`Referer` headers with HTTP `403` while allowing matching `Host` and `X-Forwarded-Host` values.
- **Production read-only guard**: Disk-mutating developer routes (`/api/tests/vitest/save`, `/api/tests/vitest/run-stream`, `/api/audit/playstore/assetlinks`) fail closed with HTTP `403` when `NODE_ENV=production`.
- **Fail-closed secret masking & zero-canary guarantee**: `redactSecrets` / `redactSensitiveText` scrub bearer/basic headers, provider API keys, and sensitive URL query parameters across server logs, tool results, and test subprocess output; seeded chaos runs assert `secretLeakDetected === false`.
- **Cross-runtime cryptographic & SQL parity**: RFC 8785 JCS canonicalization, Unicode NFC/NFD preservation, unsafe integer (`> 2^53 - 1`) rejection, lone-surrogate rejection, and Python SQLite WAL/VDBE/FTS5 boundaries pass deterministic cross-runtime tests.

---

## PoC Verification

Each scenario below was executed against the updated runtime modules, Vitest suite, Python unit test suite, and live production HTTP server (`NODE_ENV=production PORT=3919 node server.ts`).

### 1. Archive Path Traversal Normalization (`server.ts`)
- **Path Traced**: `POST /api/workspace/export-tar` -> `sanitizeArchiveRelativePath(f.path)` -> `buildTarGzBuffer(entries)`.
- **Attack Vector**: Submitting `....//....//etc/passwd`, `\windows\win.ini`, or `/abs/path` inside `files[].path`.
- **Expected & Observed Result**: Backslashes and NUL characters are rejected (`""`); leading slashes are stripped and POSIX normalization collapses dot segments, rejecting any path whose normalized segments include `.` or `..` before writing USTAR headers.

### 2. Hardcoded Substrate Bearer Fallback Removal (`server.ts`)
- **Command Executed**:
  ```bash
  curl -s -w "\nHTTP:%{http_code}\n" -X POST http://127.0.0.1:3919/api/substrate/sql-guard \
    -H "Content-Type: application/json" -H "Authorization: Bearer invalid-probe" \
    -d '{"sql":"SELECT 1"}'
  ```
- **Observed Result**:
  - HTTP `401` with `{"allowed":false,"tokenVerified":false,"reason":"AUTH_FAULT: Bearer token supplied but SUBSTRATE_LOCAL_TOKEN is not configured."}`.

### 3. Production Filesystem Mutation Gate & Input Validation (`server.ts`)
- **Commands Executed**:
  ```bash
  curl -s -w "\nHTTP:%{http_code}\n" -X POST http://127.0.0.1:3919/api/tests/vitest/save \
    -H "Content-Type: application/json" -d '{"path":"src/utils/contractRegistry.test.ts","content":"x"}'
  curl -s -w "\nHTTP:%{http_code}\n" -X POST http://127.0.0.1:3919/api/ai/chat \
    -H "Content-Type: application/json" -d '{}'
  ```
- **Observed Results**:
  - `/api/tests/vitest/save`: HTTP `403` (`ERR_PRODUCTION_READONLY`).
  - `/api/ai/chat`: HTTP `400` (`messages array with at least one message is required.`).

### 4. Cross-Origin Guard & Encoded SSRF Rejection (`server.ts`, `src/server/toolHandlers.ts`)
- **Commands Executed**:
  ```bash
  curl -s -w "\nHTTP:%{http_code}\n" -X POST http://127.0.0.1:3919/api/tools/fetch \
    -H "Content-Type: application/json" -H "Origin: https://evil.invalid" \
    -d '{"url":"https://example.com"}'
  curl -s -w "\nHTTP:%{http_code}\n" -X POST http://127.0.0.1:3919/api/tools/fetch \
    -H "Content-Type: application/json" -d '{"url":"http://2130706433/admin"}'
  ```
- **Observed Results**:
  - Cross-origin request: HTTP `403` (`ERR_ORIGIN_MISMATCH`).
  - Integer-encoded loopback (`2130706433` -> `127.0.0.1`): HTTP `400` (`Blocked private or loopback IP address: 127.0.0.1`).

### 5. Automated Cross-Runtime Parity, Chaos & Security Rule Gates
- **Firestore Security Rules (`npx eslint firestore.rules`)**: Exited `0` with zero rule lint warnings or errors.
- **Vitest Suite (`npm test`)**: `48` test files passed (`230/230` tests passed), covering control-plane Ed25519 key rotation/tamper rejection, TanStack Start server functions, circuit-breaker cooldown/recovery, cancellation, encoded SSRF blocking, secret masking, and Firestore rule simulations.
- **Seeded Cross-Runtime Chaos Benchmark (`npm run chaos`)**: `15/15` scenarios passed (`verdict=PASS`, `secretLeak=false`), including TypeScript/Python RFC 8785 parity, Unicode NFC/NFD preservation, SQLite WAL migrations + read-only VDBE fail-closed enforcement + FTS5 operator sanitization, and Flutter ingress bridge contract verification.
- **Python Unit Suite (`python3 -m unittest discover -s tests`)**: `50` tests discovered and executed (`OK (skipped=19)` where optional `cryptography` wheel is absent), verifying JCS canonicalization, SQLite WAL migrations, FTS5 operator neutralization, and VDBE write blocking.
