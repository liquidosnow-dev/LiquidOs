---
name: mobile-security-gate
description: Verify mobile (AGP 9.x AAB/AAR, TWA AssetLinks, cleartext traffic, 16 KB alignment) and web/API security boundaries (data access, secrets isolation, rate limiting, auth continuity) before release delivery.
---

# mobile-security-gate

Pre-delivery security and mobile verification skill derived for LiquidOS ONE across Android Gradle (`android/`), Express (`server.ts`), and cross-runtime cryptographic boundaries.

## Verification Domains

- `references/data-access.md`: Rule S4 SQL AST validation, parameterized queries, and fail-closed parser checks.
- `references/mobile.md`: AGP 9.5.3 `:app` (`.aab`) + `:liquidos-substrate` (`com.android.library` `.aar` without `applicationId` or `org.jetbrains.kotlin.android`), `consumer-rules.pro`, `useLegacyPackaging = false`, 16 KB ELF flags, `usesCleartextTraffic="false"`, and `twa-manifest.json` / `assetlinks.json` parity.
- `references/secrets-and-env.md`: Zero secret leakage in logs, URLs, crash receipts, or Firestore connector metadata.
- `references/rate-limiting.md`: Same-origin mutation checks, bounded queues, circuit-breaker recovery, and chaos boundary testing.

## Required Pre-Delivery Gates

1. `npx eslint firestore.rules`
2. `npm run lint` (`tsc --noEmit`)
3. `npm test` (including `src/utils/playStoreAudit.test.ts` and `src/utils/predeliveryMatrix.test.ts`)
4. `npm run chaos` (bounded seeded cross-runtime fault-injection suite)
5. `npm run test:predelivery` (smoke, integration, system, regression, use-case, usability/a11y, and external manual-device UAT gate report)
