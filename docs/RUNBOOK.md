# LiquidOS ONE — Production & Operations Runbook

**Last Updated**: 2026-12-08  
**Runtime Baseline**: Node `22+` (`server.ts`, port `3000`), Python `3.11+` (`an_nexus/`), React 19 + Vite PWA (`dist/`), Android AGP `9.5.3` (`android/`), Firebase Auth + Firestore.

---

## 1. Startup Configuration & Fail-Closed Boot

`server.ts` validates environment variables via `validateServerEnv()` (`src/server/envSchema.ts`) **before** binding port `3000`:

| Variable | Default / Rule | Behavior on Invalid Value |
|---|---|---|
| `NODE_ENV` | `development \| production \| test` (`development`) | Exits `1` before listen |
| `PORT` | Integer `1..65535` (`3000`) | Exits `1` before listen |
| `CONTROL_PLANE_ADMIN_SECRET` | Optional in dev; `>= 16` chars in `production` | Exits `1` in `production`; logs redacted warning in dev |
| `OLLAMA_BASE_URL` / `LM_STUDIO_BASE_URL` | Loopback `http/https` (`127.0.0.1`, `localhost`, `::1`), no embedded credentials | Exits `1` |
| `JIRA_BASE_URL` | `https://` URL | Exits `1` |
| `LIQUIDOS_RATE_LIMIT_MAX` | Integer `10..100000` (`300` req/min per IP on `/api/*`) | Exits `1` |
| `LIQUIDOS_REQUEST_TIMEOUT_MS` | Integer `1000..300000` (`30000` ms) | Exits `1` |

Verify live server health & operational counters:
```bash
curl -sf http://127.0.0.1:3000/api/health
curl -sf http://127.0.0.1:3000/api/metrics
```

---

## 2. SQLite WAL Backup & Restore Procedure

1. Apply/verify migrations idempotently via `an_nexus.db_migration.apply_default_vault_migrations`.
2. Create an online atomic backup while WAL mode is active:
   ```python
   import sqlite3
   with sqlite3.connect("mercury_vault.db") as src, sqlite3.connect("mercury_vault.backup.db") as dst:
       src.backup(dst)
   ```
3. Verify backup and restore integrity (`PRAGMA integrity_check;`, FTS5 queryability, and Annex A JSON verification):
   ```bash
   python3 -m unittest tests/test_backup_restore.py -v
   ```
4. Never copy raw `-wal`/`-shm` files by hand while SQLite has active writers; always use SQLite's online `.backup()` API.

---

## 3. Data Retention, Export & Tenant Deletion

- **Sealed Connector Vault** (`.control-plane-state/connector-vault.json`): strictly partitioned by normalized `ownerUid`.
  - Revoke a single connector: `POST /api/connectors/disconnect` (same-origin checked).
  - Purge **all** sealed sessions for a tenant (`ownerUid`): `DELETE /api/connectors/purge` (same-origin checked).
- **Workspace Export**: `GET /api/workspace/export-tar` produces a downloadable archive of workspace state.
- **Transient Training Snapshots** (`data/training-state.json`): bounded to `2 MB` per snapshot and atomically written (`0o600` temp + rename).
- **Retention**: Ephemeral rate-limit counters stay in memory (`60s` sliding window). `.control-plane-state/` keys/audits and `data/` snapshots persist only in local/mounted workspace storage and must never be committed to Git.

---

## 4. Security Headers, Rate Limits & Budget Controls

- Applied automatically on every HTTP response (`src/server/securityMiddleware.ts`):
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: SAMEORIGIN`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Cross-Origin-Opener-Policy: same-origin-allow-popups` (preserves Firebase popup sign-in)
- Rate limit: `LIQUIDOS_RATE_LIMIT_MAX` requests per `60s` per client IP (`/api/health` is exempt). Exceeding returns `429 ERR_RATE_LIMITED` + `Retry-After`.
- Upstream LLM & connector outbound fetch resilience: `src/server/llamaProviders.ts` enforces 3-failure circuit breakers + `15s` cooldown; `src/server/resilience.ts` bounds retries + exponential backoff + `AbortSignal`.

---

## 5. Alerting Thresholds & Triage

Monitor `/api/metrics` (`requestsTotal`, `status4xx`, `status5xx`, `rateLimited429`, `aiRequestsTotal`, `trackedErrors`, `circuitBreakers`):

| Signal | Threshold | Immediate Action |
|---|---|---|
| `status5xx / requestsTotal` | `> 1%` over 5 min OR `trackedErrors` jumps | Inspect JSON `api_unhandled_error` / `http_api_request` logs; verify env config and upstream AI keys. |
| `rateLimited429` | `> 25` in 1 min | Inspect offending client IP patterns; temporarily lower `LIQUIDOS_RATE_LIMIT_MAX` or block at edge WAF. |
| `circuitBreakers.*.state` | `open` for `> 2` cooldown cycles | Check local Ollama/LM Studio (`127.0.0.1`) reachability or OpenRouter/HF API quota/status. |
| `aiRequestsTotal` | Spike above workspace budget | Inspect runaway loops calling `/api/ai/chat`, `/api/llama/chat`, or `/api/inference/dual`. |

---

## 6. Dependency & Upstream Transitive Tracking

Run automated check:
```bash
npm run security:audit
```
`npm run security:audit` wraps `bun audit --json` and fails the build immediately if any **untracked** `critical` or `high` advisory appears. Current upstream transitive advisories requiring major breaking upgrades in third-party subtrees (`cross-spawn`, `tar`, `@grpc/grpc-js`, `websocket-driver`, `glob`, `minimatch`, `postcss-selector-parser`, `terser`) are explicitly tracked and periodically re-evaluated with `--strict`.

---

## 7. Key Rotation, Revocation & Rollback Procedure

1. **Key Rotation**: Call authenticated `POST /api/control-plane/keys/rotate` (`role: admin`) to generate a new Ed25519 keypair, emit a dual-signed key transition record, and keep historical public keys in `publicKeysById` for prior receipt verification (`POST /api/control-plane/verify-receipt`).
2. **Compromised Key Revocation**:
   - Rotate keys immediately and switch control-plane mode to `LOCKDOWN` (`POST /api/control-plane/mode`).
   - Rotate `CONTROL_PLANE_ADMIN_SECRET`, `SUBSTRATE_LOCAL_TOKEN`, `CONNECTOR_ENCRYPTION_KEY`, and upstream API keys in your secret manager.
3. **Deployment / Substrate Rollback**:
   - **Substrate staging rollback**: `POST /api/handoff/rollback` (same-origin protected) restores staging claims to primary tables cleanly.
   - **Code / Container release rollback**: Redeploy prior verified container image tag or revert commit on `main` and re-run `.github/workflows/deploy-pages.yml`.

---

## 8. External Toolchain & Infrastructure Boundaries

Checks requiring tools absent from this Linux web container are **never** marked green autonomously:
- **Android Play Console Release**: Requires Android SDK / JDK 21 + Gradle build (`./gradlew :app:bundleRelease :liquidos-substrate:assembleRelease`), upload-key signing, and physical device install/QA.
- **Rust (`cargo`) & Flutter (`flutter`) parity checks**: Run externally on workstation/runner with those toolchains installed.
- **Apple / iPad A16 Hardware Gates**: Xcode builds, entitlements, Instruments memory profiling, and hardware YubiKey/HSM anchoring remain Human Founder gates.
- **Infrastructure Provisioning**: Domain DNS, SSL certs, Cloudflare Workers/Pages bindings, and Firebase Console project IAM/billing live outside the app repo (`N/A` in container).
