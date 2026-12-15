# QA build copies (not production uploads)

These convenience copies were built on 15 December 2026 with the portable JDK 21 + Android SDK in `C:\AndroidDev`.

| File | Source | Size | SHA-256 |
|---|---|---|---|
| `boltjam-debug-v0.2.0-qa.apk` | `android/app/build/outputs/apk/debug/app-debug.apk` | 27,040,527 bytes | `E5F93BCCF23B01B847ACA8C201A5CED6DDBD236C817F303D6B23F67EC6F15DE5` |
| `boltjam-release-v0.2.0-TEST-KEY-QA-ONLY.aab` | `android/app/build/outputs/bundle/release/app-release.aab` | 16,722,251 bytes | `DBF3FF0208C20343F9BDEA400C9AAC3DB1B24097CDC15615F208F252A266F86C` |

## Important warnings

- Both use the placeholder package **`com.yourstudio.boltjam`** (versionCode 1, versionName 0.2.0). The final package ID is not chosen yet.
- The AAB is signed with the **test-only** key `C:\AndroidDev\boltjam-test-release.jks` (`CN=BoltJam Test`), not a production keystore. **Do not upload it to Google Play.**
- The debug APK is for installing/testing on a phone. It is debuggable and also contains the test AdMob bridge.
- Both contain Google **test** ad App ID/ad units only. Native ad/UMP/banner behaviour has not yet been verified on a real device.
- These binaries are intentionally git-ignored. Do not commit them or a production keystore.

## Apply to a phone

The debug APK can be installed with `adb install -r builds\boltjam-debug-v0.2.0-qa.apk` (or side-loaded manually on the phone). A real production AAB must be built later with the owner's own keystore, final package ID and final AdMob IDs after device testing.
