# Gate 10 — Google Play Console Manual Sign-Off Checklist (`com.liquidos.one`)

Target AAB: `android/app/build/outputs/bundle/release/app-release.aab`  
Target Package: `com.liquidos.one` (`minSdk=26`, `targetSdk=35`, `versionCode=14`, `versionName=1.4.0`)

- [ ] **Developer Identity & D-U-N-S**: Account identity verified in Play Console; organization D-U-N-S validated (if business entity).
- [ ] **IARC Content Rating & Data Safety Form**: Questionnaire submitted and aligned with `android/app/src/main/AndroidManifest.xml` (`INTERNET` only, `allowBackup="false"`, `usesCleartextTraffic="false"`) and SDK data flows.
- [ ] **Dual Account Deletion Verification**: In-app `DELETE /api/v1/account/delete` endpoint and public web deletion URL verified working end-to-end.
- [ ] **Digital Asset Links**: `public/.well-known/assetlinks.json` SHA-256 certificate fingerprint matches Play App Signing key in Play Console.
- [ ] **14-Day / 12-Tester Closed Track**: Minimum 12 testers opted in continuously for 14 full days prior to applying for Production access.
- [ ] **Pre-Launch Report Matrix**: Zero unresolved native `SIGBUS`/JNI crashes, ANRs, or accessibility/security warnings across Play Console test devices.
- [ ] **Provenance Archive**: `android/app/build/outputs/bundle/release/app-release.aab.sha256` archived from CI artifact `aab-provenance-sha256`.
