# Mobile & Android AGP 9.x Release Gate

- Root catalog `android/gradle/libs.versions.toml` pins `agp = "9.5.3"` and `kotlin = "2.2.10"`.
- `:app` uses `com.android.application`, `targetSdk = 35`, `minSdk = 26`, `applicationId = "com.liquidos.one"`, `isMinifyEnabled = true`, `bundle {}` splits, `abiFilters` containing `arm64-v8a`, and `packaging.jniLibs.useLegacyPackaging = false`.
- `:liquidos-substrate` uses `com.android.library` (or `com.android.kotlin.multiplatform.library` for KMP) with AGP 9 built-in Kotlin: NO `org.jetbrains.kotlin.android`, NO `applicationId`, bundled `consumerProguardFiles("consumer-rules.pro")`, and `-Wl,-z,max-page-size=16384`.
- `AndroidManifest.xml` enforces `android:usesCleartextTraffic="false"` and `@xml/network_security_config` permitting cleartext strictly on `127.0.0.1` loopback IPC if required.
- `twa-manifest.json` and `public/.well-known/assetlinks.json` match `com.liquidos.one` and the 32-byte Play App Signing SHA-256 fingerprint.
