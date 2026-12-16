# Build copies — PinGlass v1.0.0 (16 Dec 2026 v2.0 difficulty/economy preview)

Built on 16 December 2026 with JDK 21 + Android SDK (`C:\AndroidDev`) and the production release keystore (`C:\Users\pc\AndroidKeys\pinglass-release.jks`, alias `pinglass`). This is the **v2.0 difficulty, obstacles, persistent boosters, Coin Shop and 4+1 dock** build (still versionCode 1 / versionName 1.0.0 and Google **test** AdMob units).

**Release page:** <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-economy>  
**Direct debug APK:** <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/download/preview-v1.0.0-economy/pinglass-debug-v1.0.0.apk>  
**Signed AAB:** <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/download/preview-v1.0.0-economy/pinglass-release-v1.0.0-signed.aab>

| File | Source | Size | SHA-256 |
|---|---|---|---|
| `pinglass-debug-v1.0.0.apk` | `android/app/build/outputs/apk/debug/app-debug.apk` | 26,986,919 bytes | `8E39BD660DBD40B53BD4B6FA450A0EE7CED279EDBBC80FE90C072623413B37D6` |
| `pinglass-release-v1.0.0-signed.aab` | `android/app/build/outputs/bundle/release/app-release.aab` | 16,783,831 bytes | `1BC03C8C5FA9230114686B36BC03F8B2F99536B4E90B2823EF7A48EE5500EBA6` |

## Notes

- Package ID: **`com.gurjeetgill.pinglass`** (`versionCode 1`, `versionName 1.0.0`). Bump both deliberately before any Play upload.
- `pinglass-release-v1.0.0-signed.aab` is signed with the production release key (`CN=Gurjeet Singh Gill`) and passes `jarsigner -verify` (`jar verified`). The debug APK passes `apksigner` v2 verification with the Android debug certificate.
- Both archives were checked against the tested web sources: `js/logic.js`, `js/app.js` (includes the Revive accounting fix), `js/levels.js`, `js/store-iap.js` and `js/native-admob.bundle.js` hashes match `game/js/`. The AAB includes the 4+1 dock, obstacles, persistent boosters, Coin Shop demo and the v2 120-level set.
- **Gates at build time:** 24/24 unit tests (21 logic/physics + 3 IAP bridge), 120/120 solver-validated levels, 26/26 Chrome QA flows. The revive regression (L3/L30) and post-revive full-box win invariant were verified after the audit fix.
- **AdMob:** Both builds use Google's **test** App ID (`ca-app-pub-3940256099942544~3347511713`) and test ad unit IDs. Do not upload to Production. Replace test IDs after owner approval and device testing.
- **Billing:** Play Billing is **not connected**. The Coin Shop's real-money packs are demo-only in the web build and return "billing-not-connected" on native; the native bridge now rejects any purchase/restore that is not explicitly `verified: true`.
- **Not verified:** real-device install/play, native test ads/UMP/privacy form, banner safe areas, physics performance on a physical phone, and the tag-triggered CI signed-AAB workflow.
- These binaries are git-ignored. Back up `C:\Users\pc\AndroidKeys\pinglass-release.jks` and `C:\Users\pc\AndroidKeys\KEYSTORE_BACKUP_INFO.txt` safely.
