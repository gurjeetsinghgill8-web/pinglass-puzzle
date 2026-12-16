# Build copies — PinGlass v1.0.0 (16 Dec 2026 physics update)

Built on 16 December 2026 with JDK 21 + Android SDK (`C:\AndroidDev`) and the production release keystore (`C:\Users\pc\AndroidKeys\pinglass-release.jks`, alias `pinglass`). This is the offline physics, circle-occlusion, and regenerated-level build.

**Release page:** <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-physics>  
**Direct debug APK:** <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/download/preview-v1.0.0-physics/pinglass-debug-v1.0.0.apk>  
**Signed AAB:** <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/download/preview-v1.0.0-physics/pinglass-release-v1.0.0-signed.aab>

| File | Source | Size | SHA-256 |
|---|---|---|---|
| `pinglass-debug-v1.0.0.apk` | `android/app/build/outputs/apk/debug/app-debug.apk` | 26,895,941 bytes | `75846138EB75C5CCE616D5CD6E5DF582F923EA0324A237EFD6C9E0C025647C53` |
| `pinglass-release-v1.0.0-signed.aab` | `android/app/build/outputs/bundle/release/app-release.aab` | 16,761,517 bytes | `7584A8E8546F3DDFE4CCA58DDDB97932969E09C101DBCC6363CC4C5AE7FFB402` |

## Notes

- Package ID: **`com.gurjeetgill.pinglass`** (`versionCode 1`, `versionName 1.0.0`).
- `pinglass-release-v1.0.0-signed.aab` is signed with your production release key (`CN=Gurjeet Singh Gill`) and verified with `jarsigner`.
- Both archives were checked to contain the new `js/physics.js`, `js/vendor/matter.min.js`, regenerated `levels.js`, and updated `app.js` (hashes match the tested web sources).
- **AdMob:** Both builds still use Google's **test** App ID (`ca-app-pub-3940256099942544~3347511713`) and test ad unit IDs. You can install the debug APK on your phone and upload the signed AAB to Google Play **Internal / Closed Testing** immediately; before **Production**, replace the test IDs in `android/app/src/main/res/values/strings.xml` and `src/native-admob.js` with your real AdMob IDs and rebuild.
- These binaries are git-ignored. Back up `C:\Users\pc\AndroidKeys\pinglass-release.jks` and `C:\Users\pc\AndroidKeys\KEYSTORE_BACKUP_INFO.txt` safely.
