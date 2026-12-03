# LiquidOS ONE — Tier 02 System Architecture Overview

**Epoch:** 8 (Tier 02 Architecture)  
**Audit Baseline:** Epoch 7 Fusion Hardening Sealed  
**Topology:** Dual-Plane Architecture — AI Studio Application Plane + Freebuff Sovereign Substrate Plane

---

## 1. Architectural Thesis

LiquidOS ONE unifies two distinct architectural planes into a single verifiable engineering system:

1. **AI Studio Application Plane (`server.ts`, `src/`)**: Interactive React 19 / Vite workspace, spatial command UI, isolated live artifact preview sandbox, autonomous recursive loop (`src/engine/recursiveEngine.ts`), Puter/sandbox tool execution, and HTTP Policy Enforcement Point (`server.ts`).
2. **Freebuff Sovereign Substrate Plane (`an_nexus/`, `scripts/`)**: Cryptographic root of trust, RFC 8785 JSON Canonicalization Scheme (`an_nexus/jcs.py`), Rule S4 SQL AST + SQLite VDBE authorizer (`an_nexus/rule_s4.py`, `an_nexus/vdbe_authorizer.py`), native Rust SQLite binding (`an_nexus/native/an_nexus_sqlite/`), Ed25519 key custody & audit log chaining (`an_nexus/keystore.py`, `an_nexus/signing.py`, `an_nexus/audit_log.py`), and JSON Schema contract definitions (`an_nexus/contracts/`).

The guiding invariant is strict subordination: **the Substrate constrains the Application Plane.** No browser UI action or agent synthesis step may bypass the Policy Enforcement Point (`server.ts`) or forge cryptographic provenance outside the Immutable Core (`an_nexus/`).

---

## 2. Authoritative Trust Boundary

```text
+-------------------------------------------------------------------------+
| UNTRUSTED / INTERACTIVE BROWSER CLIENT (src/components/, React SPA)     |
|  - Code-split heavy views (React.lazy + Suspense)                       |
|  - IsolatedArtifactFrame (sandbox="allow-scripts allow-forms            |
|    allow-modals", strict event.source verification)                     |
|  - Client-side Ed25519 verifier (src/utils/clientEd25519Verifier.ts)    |
+------------------------------------+------------------------------------+
                                     | HTTPS / Same-Origin JSON + Bearer/Cookie
                                     | + X-Workspace-Id + X-Request-Nonce
                                     v
+-------------------------------------------------------------------------+
| POLICY ENFORCEMENT POINT (PEP) — server.ts (Node.js v22 Express)        |
|  - Fail-closed session guard: POST /api/control-plane/session requires  |
|    CONTROL_PLANE_ADMIN_SECRET + crypto.timingSafeEqual (403 if unset)   |
|  - RBAC + Workspace Scope + Anti-Replay Nonce + Origin/CSRF check       |
|  - Authoritative Control Plane engine (src/utils/serverControlPlane.ts) |
|  - SSRF-safe outbound HTTP validator (assertSafePublicHttpUrl)          |
|  - Sandboxed JS/Python tool executor & Origin Nexus Jira REST proxy     |
|  - Subprocess bridge: src/services/nexusBridge.ts (execFile, stdin JSON)|
+------------------------------------+------------------------------------+
                                     | Fail-closed CLI / Cross-Runtime
                                     | Canonical Contracts (JCS / AN-EVC-001)
                                     v
+-------------------------------------------------------------------------+
| IMMUTABLE CORE — an_nexus/ & scripts/ (Freebuff Sovereign Substrate)    |
|  - an_nexus/jcs.py            : RFC 8785 bit-exact canonicalization       |
|  - an_nexus/signing.py        : Ed25519 attestation & keystore custody  |
|  - an_nexus/audit_log.py      : Hash-chained ledger + continuity proof  |
|  - an_nexus/rule_s4.py        : Lexical SQL AST single-SELECT guard     |
|  - an_nexus/vdbe_authorizer.py: SQLite VDBE read-only authorizer        |
|  - an_nexus/contracts/*.json  : AN-EVC-001, PVA-001, GLOBAL-MODE-001,   |
|                                 AIT-PIP-001, LIQ-LEDGER-v1 schemas      |
|  - scripts/run_security_gates.py & verify_*.py: CI blocking gates       |
+-------------------------------------------------------------------------+
```

### Layer Responsibilities

| Layer | Directory / File | Role in Trust Boundary |
| :--- | :--- | :--- |
| **Immutable Core** | `an_nexus/`, `an_nexus/contracts/` | Canonical truth: JCS byte-equality, Ed25519 signing/key custody, hash-chained audit ledger, Rule S4 & VDBE SQL confinement, and formal contract schemas (`AN-EVC-001`, `PVA-001`, `GLOBAL-MODE-001`, `AIT-PIP-001`, `LIQ-LEDGER-v1`). |
| **Substrate Verification Gates** | `scripts/`, `tests/` | Standalone Python/TS gate runners (`run_security_gates.py`, `audit_verify.py`, `verify_annex_a.py`, `verify_continuity.py`, `preflight.py`) enforcing preflight and CI checks. |
| **Policy Enforcement Point (PEP)** | `server.ts`, `src/utils/serverControlPlane.ts`, `src/services/nexusBridge.ts` | Mediates every privileged action: enforces fail-closed `CONTROL_PLANE_ADMIN_SECRET` session minting, RBAC (`viewer` / `operator` / `admin`), anti-replay nonces, `GLOBAL-MODE-001` fencing, SSRF protection, and fail-closed delegation to `an_nexus/cli.py`. |
| **Verification & Utility Layer** | `src/utils/` | TypeScript runtime mirrors and cryptographic verifiers (`contractRegistry.ts`, `securityCrypto.ts`, `clientEd25519Verifier.ts`, `sovereignSubstrate.ts`, `ingestionControlPlane.ts`, `deploymentOrchestrator.ts`) that enforce parity with `an_nexus/` schemas. |
| **Application & UI Plane** | `src/App.tsx`, `src/components/`, `src/engine/`, `src/services/` | User-facing workbench, spatial command stage, live sandbox iframe (`IsolatedArtifactFrame.tsx`), chat & recursive synthesis loop, and read-back verification panels. Treated as untrusted for authorization decisions. |

---

## 3. Cross-Runtime Parity & Bridge Contracts

1. **Canonical Serialization (`JCS / RFC 8785`)**:
   - Python substrate: `an_nexus/jcs.py`
   - TypeScript verifier: `src/utils/contractRegistry.ts` (`canonicalize`, `assertSafeIntegerLiterals`, `validateEnvelope`, `digestCanonical`)
   - Contract schemas: `an_nexus/contracts/an_evc_001.schema.json`, `an_nexus/contracts/pva_001.schema.json`, `an_nexus/contracts/liq_ledger_v1.schema.json`
2. **Cryptographic Custody & Receipts (`Ed25519`)**:
   - Python substrate: `an_nexus/keystore.py`, `an_nexus/signing.py`, `an_nexus/audit_log.py`
   - Server PEP custody: `src/utils/serverControlPlane.ts` (persisted mode `0600` key custody under gitignored `.control-plane-state/signing-key.json`)
   - Browser independent verification: `src/utils/securityCrypto.ts`, `src/utils/clientEd25519Verifier.ts` (WebCrypto Ed25519 signature verification)
3. **Rule S4 SQL AST & VDBE Isolation**:
   - Python/Rust substrate: `an_nexus/rule_s4.py`, `an_nexus/vdbe_authorizer.py`, `an_nexus/native/an_nexus_sqlite/`
   - TypeScript PEP & verifier: `src/utils/sovereignSubstrate.ts` (`validateSqlRuleS4`, `verifyIngressToken`, `appendSubstrateLedger`, `verifySubstrateLedger`) enforced by `server.ts`
4. **Fail-Closed Subprocess Bridge**:
   - `src/services/nexusBridge.ts` invokes `an_nexus/cli.py` via `execFile` (no shell interpolation, JSON passed over `stdin`), throwing immediately on non-zero exit or malformed JSON so callers cannot fall back to optimistic authorization.
5. **Global Fencing (`GLOBAL-MODE-001`)**:
   - Schema: `an_nexus/contracts/global_mode_001.schema.json`
   - State enforcement: `src/utils/ingestionControlPlane.ts` & `src/utils/serverControlPlane.ts` (`ACTIVE`, `RESTRICTED`, `LOCKDOWN`), invalidating tokens/permits upon lockdown transition.

---

## 4. Physical Runtime Topology (Ports & Isolation)

| Endpoint / Surface | Purpose | Security Boundary |
| :--- | :--- | :--- |
| `0.0.0.0:3000` (`server.ts`) | Primary Express PEP + Vite SPA / static `dist/` server | Enforces session JWTs, RBAC, origin/CSRF checks, and SSRF validation. |
| `127.0.0.1:17373` (Kernel / Loopback IPC spec) | Local Rust/Substrate daemon IPC target | Loopback-only, constant-time Bearer token check via `crypto.timingSafeEqual`. |
| `127.0.0.1:4910` (Target Egress Proxy) | Planned loopback sandbox proxy for `freeLlmClient.ts` | Required L7 egress chokepoint to prevent unmediated external LLM routing from browser code (see `THREAT-MODEL.md`). |
| Sandboxed `<iframe>` (`IsolatedArtifactFrame.tsx`) | Live preview execution for generated React/HTML artifacts | `sandbox="allow-scripts allow-forms allow-modals"` without `allow-same-origin`; `postMessage` validates `event.source === iframe.contentWindow`. |
