# LiquidOS ONE — Tier 02 Threat Model

**Epoch:** 8 (Tier 02 Architecture)  
**Scope:** Fusion Boundary between AI Studio App Plane (`server.ts`, `src/`) and Freebuff Substrate Plane (`an_nexus/`, `scripts/`)

---

## 1. Resolved Threats (Verified in Epoch 7)

### T-01 (P0): Unauthenticated Control-Plane Session Minting Bypass
- **Original Risk:** `POST /api/control-plane/session` in `server.ts` previously permitted session JWT issuance when `CONTROL_PLANE_ADMIN_SECRET` was unset as long as `Origin` or `Sec-Fetch-Site: same-origin` headers were present. Any local script or same-origin scriptable context could mint an `admin`-scoped control-plane token without presenting a server secret.
- **Implemented Mitigation (`server.ts`):**
  - Added a strict fail-closed guard: when `process.env.CONTROL_PLANE_ADMIN_SECRET?.trim()` is missing or empty, the endpoint immediately returns **`403 Forbidden`** (`code: 'ERR_CONTROL_PLANE_SECRET_MISSING'`) and never mints a JWT.
  - Replaced plain equality checks on `X-Control-Plane-Secret` with constant-time length-checked `crypto.timingSafeEqual(suppliedBuf, expectedBuf)`, returning `401 ERR_UNAUTHENTICATED` on mismatch.
  - Added `CONTROL_PLANE_ADMIN_SECRET=` placeholder to `.env.example`.
- **Status:** **RESOLVED** (verified by `tsc --noEmit`, `vitest`, and `vite build` in Epoch 7).

### T-02 (P1): Runtime State & Firebase Configuration Secret Leakage
- **Original Risk:** `.control-plane-state/` runtime snapshots and `firebase-applet-config.json` (containing `apiKey` and `oAuthClientId`) alongside `firebase-blueprint.json` and `firestore.rules` risked accidental inclusion in repository exports or future version control commits. Additionally, `.env.example` contained duplicated Jira lines.
- **Implemented Mitigation:**
  - Updated `.gitignore` to ignore `.control-plane-state/`, `firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`, and `*.local`.
  - Migrated Firebase client keys into gitignored `.env.local` (`VITE_FIREBASE_*`) and cleared literal `apiKey` / `oAuthClientId` values from `firebase-applet-config.json`.
  - Updated `vite.config.ts` to use `loadEnv(mode, process.cwd(), '')` and inject only `VITE_FIREBASE_*` keys cleanly via `define`.
  - Cleaned duplicate entries in `.env.example` and documented `VITE_FIREBASE_*` placeholders.
  - *Environmental Note:* No `.git` repository exists in this AI Studio container (`git rm -r --cached` exited `128`), so `.gitignore` enforces isolation for any subsequent Git initialization while `.env.local` holds the runtime config out of tracked files.
- **Status:** **RESOLVED**.

### T-03 (P2): Monolithic Client Bundle DoS / Blocking Initial Paint
- **Original Risk:** `src/App.tsx` (108 KB) and `src/components/core/SpatialNavigation.tsx` statically imported heavy workbench modules (`ArchitectureView`, `BentoCommandMatrix`, `TestingTab`, `FileExplorerTab`, `TutorialTab`), producing a single large blocking main chunk that delayed initial hydration and degraded responsiveness under constrained memory budgets.
- **Implemented Mitigation (`src/App.tsx`, `src/components/core/SpatialNavigation.tsx`):**
  - Converted `FileExplorerTab`, `ArchitectureView`, `TestingTab`, `TutorialTab`, `SpatialNavigation`, and `BentoCommandMatrix` to `React.lazy()` dynamic imports wrapped in `<Suspense>` boundaries.
  - Verified chunk splitting in `vite build`: `FileExplorerTab` (60.78 kB), `ArchitectureView` (64.10 kB), `BentoCommandMatrix` (68.79 kB), `SpatialNavigation` (100.56 kB), `TestingTab` (548.26 kB), and `TutorialTab` (10.24 kB) now emit as separate on-demand chunks.
- **Status:** **RESOLVED**.

---

## 2. Active & Next-Tier Threats

### T-04 (HIGH — Active Mitigation Target): Unmediated Browser LLM Routing via `src/services/freeLlmClient.ts`
- **Attack Surface (`src/services/freeLlmClient.ts`):**
  - `freeLlmClient.ts` instantiates the OpenAI browser SDK (`new OpenAI({ ..., dangerouslyAllowBrowser: true })`) with `baseURL` resolved from `import.meta.env.VITE_FREE_LLM_API_BASE` (defaulting to `http://localhost:3001/v1`) and accepts runtime `overrides?: { baseURL?: string; apiKey?: string }`.
- **Threat Scenarios:**
  1. **Code & Prompt Exfiltration:** If `VITE_FREE_LLM_API_BASE` or `overrides.baseURL` points to a non-loopback or malicious host, workspace files, system prompts, and architectural context leave the browser directly without passing through `server.ts` (PEP) or `an_nexus` (`AIT-PIP-001` / audit ledger).
  2. **Credential Exposure in Client Bundle:** Supplying real provider API keys via `VITE_FREE_LLM_API_KEY` or `dangerouslyAllowBrowser: true` exposes bearer credentials inside client browser memory and DevTools network traces.
  3. **SSRF / Internal Network Pivot:** Unvalidated `baseURL` overrides in browser-triggered requests or forwarded gateway configs can target unintended LAN/metadata endpoints if not strictly constrained.
- **Required Containment Architecture — `:4910` Loopback Egress Proxy:**
  - **Loopback-Only Client Binding:** Constrain `freeLlmClient.ts` (`resolveFreeLlmGatewayConfig` and `createFreeLlmClient`) to route **exclusively** through the local loopback egress proxy at **`http://127.0.0.1:4910/v1`**, rejecting non-loopback `baseURL` overrides (`fail-closed` unless hostname is `127.0.0.1` / `localhost` on the approved proxy port).
  - **PEP Credential Isolation:** Remove real upstream API keys from browser `VITE_*` variables and deprecate `dangerouslyAllowBrowser: true` direct external calls; inject upstream provider credentials solely inside the Trusted Control Plane / `:4910` proxy process.
  - **L7 Outbound Inspection & Audit Chaining:** All traffic traversing `127.0.0.1:4910` must pass through domain allowlisting, private-IP/SSRF filtering, `AIT-PIP-001` prompt-injection telemetry checks, and emit tamper-evident ledger entries linked to the `an_nexus` hash chain.
  - **Cross-Plane Alignment:** Pair `:4910` egress mediation with the `127.0.0.1:17373` control-plane loopback channel (`crypto.timingSafeEqual` Bearer verification) so compromised browser code can neither exfiltrate workspace state nor spoof model routing.

### T-05 (LOW — Mitigated by Design): Untrusted Artifact Execution in Live Preview
- **Control (`src/components/IsolatedArtifactFrame.tsx`, `src/utils/artifactPreview.ts`):**
  - Renders user/AI snippets inside an isolated `<iframe sandbox="allow-scripts allow-forms allow-modals">` **without** `allow-same-origin` and validates console `postMessage` frames via strict `event.source === iframeRef.current.contentWindow` identity checks.
- **Residual Requirement:** Never add `allow-same-origin` or `allow-top-navigation` to the artifact preview iframe.

### T-06 (LOW — Mitigated by Design): SSRF on Server Fetch & Jira Integration
- **Control (`server.ts`):**
  - `/api/tools/fetch` and `getValidatedJiraConfig()` validate URLs via `assertSafePublicHttpUrl()` (DNS resolution check blocking loopback, link-local `169.254.0.0/16`, RFC1918 private CIDRs, and `redirect: 'manual'`), plus Jira endpoints enforce HTTPS and `*.atlassian.net` hostname pinning.
