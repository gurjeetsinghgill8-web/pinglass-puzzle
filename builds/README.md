# Build copies — PinGlass v1.0.0

Built on 15 December 2026 with JDK 21 + Android SDK (`C:\AndroidDev`) and the production release keystore (`C:\Users\pc\AndroidKeys\pinglass-release.jks`, alias `pinglass`).

| File | Source | Size | SHA-256 |
|---|---|---|---|
| `pinglass-debug-v1.0.0.apk` | `android/app/build/outputs/apk/debug/app-debug.apk` | 26,852,497 bytes | `A352569E2004E44F58432B9005457F61A3C8F2BEA26B4FF819CA2D6DC9E0DB52` |
| `pinglass-release-v1.0.0-signed.aab` | `android/app/build/outputs/bundle/release/app-release.aab` | 16,727,206 bytes | `BC45A7EB36A27DD8836DE22861D37D6698B3D2F0E07246FF241EFBFE7A01CDA4` |

## Notes

- Package ID: **`com.gurjeetgill.pinglass`** (`versionCode 1`, `versionName 1.0.0`).
- `pinglass-release-v1.0.0-signed.aab` is signed with your production release key (`CN=Gurjeet Singh Gill`) and verified with `jarsigner`.
- **AdMob:** Both builds still use Google's **test** App ID (`ca-app-pub-3940256099942544~3347511713`) and test ad unit IDs. You can install the debug APK on your phone and upload the signed AAB to Google Play **Internal / Closed Testing** immediately; before **Production**, replace the test IDs in `android/app/src/main/res/values/strings.xml` and `src/native-admob.js` with your real AdMob IDs and rebuild.
- These binaries are git-ignored. Back up `C:\Users\pc\AndroidKeys\pinglass-release.jks` and `C:\Users\pc\AndroidKeys\KEYSTORE_BACKUP_INFO.txt` safely.
