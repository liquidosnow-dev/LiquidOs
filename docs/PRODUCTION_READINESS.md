# Production Readiness — Verified Posture Matrix

**Version**: 2026-12-08  
**Status**: Reconciled against observed `/app/applet` code & automated verification suites

This matrix reconciles earlier optimistic claims with live evidence in `/app/applet`, strictly separating **container-verified automated gates** from **external toolchain and human founder gates**.

---

## 1. Reconciled Historical Discrepancies (Task Zero)

- **Removed unverified claims**: Earlier drafts referenced `an_nexus/wipe.py` and `Rule S4 56/56 scenarios`; `an_nexus/wipe.py` and `tests/test_rule_s4.py` / `tests/test_fts5_hybrid_search.py` / `tests/test_dual_layer_security.py` do not exist in this repository.
- **Security gate runner repaired**: `scripts/run_security_gates.py` now runs the real Python suites (`tests/test_an_nexus.py`, `tests/test_auth_continuity.py`, `tests/test_backup_restore.py`) with proper `PYTHONPATH` and produces `verdict: PASS`.
- **Signing key custody clarified**: `.control-plane-state/` is listed in `.gitignore`. When `server.ts` runs locally, it generates `.control-plane-state/signing-key.json` (`mode 0600`) for local dev custody; that runtime file must never be committed.

---

## 2. Container-Verified Automated Capabilities

| Subsystem | Status | Proving Gate / Evidence |
|---|---|---|
| TypeScript Unit, Parity & Security Suites | Verified | `npm test` (52 files, all green including `envSchema`, `errorMiddleware`, `tenantIsolation`, `e2eHttp`, `resilience`, `playStoreAudit`, `predeliveryMatrix`) |
| Cross-Runtime JCS Parity (TS ↔ Python) + Chaos | Verified | `npm run chaos` (15/15 adversarial scenarios, `secretLeak=false`, RFC 8785 NFC/NFD parity) |
| Python Substrate & SQLite WAL Backup/Restore | Verified (non-`cryptography` cases) | `python3 scripts/run_security_gates.py` + `tests/test_backup_restore.py` (`cryptography` Ed25519 signing cases skip cleanly when pip package absent locally; installed in CI) |
| Static Code, Firestore Rules & Secret Scanning | Verified | `npm run security:secrets`, `npx eslint firestore.rules`, `npm run lint:code` (`--max-warnings=0`), `npm run lint` (`tsc --noEmit`) |
| Express Security Hardening & Observability | Verified | Zod `validateServerEnv()` startup gate, Zod route schemas, security headers middleware, rate limiting (`429`), central redacted 404/error handler, `/api/health`, `/api/metrics`, `DELETE /api/connectors/purge` |
| Play Store TWA + AGP 9.5.3 Static Readiness | Verified | `npm run test:predelivery` + live `/api/playstore/audit` (19/19 checks across `twa-manifest.json`, `android/` AGP `9.5.3`, 16 KB ELF flags, `assetlinks.json`) |
| Production Bundle & Bounded Load Smoke | Verified | `npm run build` (`dist/`), `NODE_ENV=production node server.ts`, `npm run test:load` (`0` errors) |

---

## 3. External Toolchain & Human Founder Gates (Remaining Non-Automatable)

| Gate | Description | Owner |
|---|---|---|
| 1 | Signed Android `.aab` / `.aar` build via JDK 21 + Gradle (`./gradlew :app:bundleRelease`) & Play Console track upload | Human Founder / External Android CI |
| 2 | Rust (`cargo test`) & Flutter parity runners outside this web container | External Workstation / Runner |
| 3 | Python `cryptography` Ed25519 test execution inside environments with pip package installed (enabled in CI workflow) | CI / Workstation |
| 4 | Physical iPad A16 Xcode build, `increased-memory-limit` entitlement, Instruments RAM profiling, YubiKey/HSM anchoring | Human Founder |
| 5 | Secret rotation (`CONTROL_PLANE_ADMIN_SECRET`, API keys), live `https://liquidos.one` DNS/privacy/deletion pages & SHA-256 keystore fingerprint updates | Human Founder |
| 6 | Live production Firebase deployment / Git history cleanup (if keys were ever pushed to remote history before gitignoring) | Human Founder |

---

*See `/docs/AUDIT_MATRIX_50.md` for full task-by-task baseline vs. post-remediation status and `/docs/RUNBOOK.md` for operational procedures.*
