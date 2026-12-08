# LiquidOS ONE — System Inventory & End-to-End Data Flows

## 1. Runtime Entrypoints
- **Web SPA**: `index.html` -> `src/main.tsx` -> `src/App.tsx` (React 19, Vite 8, `vite-plugin-pwa`).
- **Node/Express Backend & Vite Middleware**: `server.ts` (Port `3000`, mounts Vite dev middlewares in dev or serves `dist/` in production; graceful `SIGTERM`/`SIGINT` shutdown).
- **Python Sovereign Substrate CLI**: `an_nexus/cli.py` + `an_nexus/{rule_s4,vdbe_authorizer,jcs,fts5_search,signing,continuity}.py`.
- **Android TWA + Native Library**: `android/app/build.gradle.kts` (`com.liquidos.one`, `.aab`) -> `android/liquidos-substrate/build.gradle.kts` (`com.android.library`, `.aar`, `LiquidSubstrateBridge.kt`).
- **Rust Reference Crates (toolchain external to container)**: `03-ALPHA-DETERMINISTIC-KERNEL/`, `04-BETA-LIQUID-MERCURY-VAULT/`, `an_nexus/native/an_nexus_sqlite/`.

## 2. End-to-End Data Flows
1. **Browser -> Express Control Plane**:
   - Browser (`src/App.tsx` / `PlayStoreAuditView` / `PublishTab`) -> HTTP `/api/*` (`server.ts`).
   - `POST` mutations pass `securityHeadersMiddleware`, `rateLimitMiddleware`, `assertSameOriginMutation`, optional Zod body validation (`src/server/requestSchemas.ts`), and privileged control-plane routes pass `enforceControlPlaneHttpAuth` (`serverControlPlane.ts`: origin + Bearer/HttpOnly cookie HMAC session + workspace RBAC + replay nonce).
   - Audited state mutates `.control-plane-state/` (`control-plane-state.json`, `os-database.json`, `signing-key.json`, `0600`, gitignored) and appends SHA-256 hash-chained ledger entries.
2. **Browser -> Firebase Auth & Firestore**:
   - `src/firebase.ts` loads public Web config from `firebase-applet-config.json`, initializes Firebase App + Auth (`signInWithPopup` Google / email auth) + named Firestore DB (`ai-studio-codexflow-...`).
   - All `/users/{uid}/...` reads/writes are enforced server-side by `firestore.rules` (validated by `firebase-blueprint.json` + `npx eslint firestore.rules`).
3. **Browser -> Connector Vault -> External SaaS**:
   - Browser sends OAuth Bearer token via same-origin `POST /api/connectors/connect` -> `src/server/connectorVault.ts` seals token using AES-256-GCM -> outbound requests route server-side to Drive / Search Console / Perplexity; non-secret status metadata syncs to Firestore.
4. **Sandbox / SQL / Canonicalization Flow**:
   - Untrusted JS/Math/Python code runs in `node:vm` or `python3` subprocess (`src/server/toolHandlers.ts`) with SSRF DNS/IP blocking & output secret scrubbing.
   - SQL queries pass `validateSqlRuleS4()` (`src/utils/sovereignSubstrate.ts` / `an_nexus/rule_s4.py`) before execution.
