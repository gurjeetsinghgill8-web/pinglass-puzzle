# Build and Release — Android packaging + GitHub Actions

**Date:** 16 December 2026  
**Project:** `C:\PlayStore_Game_1`  
**Current status (16 Dec 2026):** The v2.0 difficulty/economy build is complete and released as pre-release **`preview-v1.0.0-economy`**. `npm run check` passes **24/24 tests + 120/120 levels**; `npm run qa:browser` passes **26/26 flows** (exit 0); the debug APK and production-signed AAB were rebuilt from this tree and verified (signatures, embedded v2 assets, sizes/hashes). `main`, the `gh-pages` site + `/play/` demo, and the GitHub pre-release were updated. Real-device testing, live AdMob IDs, Play Billing and Play Console upload are still pending.

---

## 1. What is set up

| Item | Value |
|---|---|
| Capacitor | 9.2.0 (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`) |
| Android project | `android/` (generated with `npx cap add android`) |
| App name | `PinGlass` |
| Package ID | `com.gurjeetgill.pinglass` (`versionCode 1`, `versionName 1.0.0`) |
| Web directory | `game/` |
| min / target / compile SDK | 26 / 37 / 37 |
| Android Gradle Plugin | 9.4.1 |
| Gradle wrapper | 9.8.2 |
| Build JDK | 21 |
| Orientation | portrait |
| AdMob plugin | `@capacitor-community/admob` 9.0.1 (test IDs only) |
| Native ad bridge | `src/native-admob.js` → `game/js/native-admob.bundle.js` (esbuild) |
| Build workflow | `.github/workflows/android-build.yml` |
| Local portable toolchain | `C:\AndroidDev` (JDK 21.0.13.1 + Android SDK; not in repo) |

The app is synced with `npx cap sync android`. Copied web files are generated output and are git-ignored by the Android template.

The current binaries use Google **test** AdMob IDs and are pre-release QA builds. Do not switch to live AdMob IDs or promote to production without owner approval, a deliberate version bump, and real-device testing.

---

## 2. Test the browser build

From `C:\PlayStore_Game_1`:

```powershell
npm ci
npm run check
npm run serve
```

Open <http://127.0.0.1:4173/game/> in Chrome or Edge. The root URL also redirects there. `START_GAME.bat` opens the same server.

- `npm run check` runs **24 tests** (21 logic/physics + 3 IAP-bridge tests) and solver-validates all 120 shipped levels (about 20s on an idle machine; the per-level solver cap is 30s because L65/L96/L107 need up to ~140k nodes).
- `npm run build:admob` rebuilds `game/js/native-admob.bundle.js` from `src/native-admob.js`.
- The browser build keeps the clearly-labelled **DEMO** ad placeholders. The native bundle detects a non-native platform and does nothing.
- Level generation: `npm run levels:generate` (about 25+ minutes for all 120 levels after the 52px spacing + circle-coverage rules; runtime varies with machine load).

### Automatically verified browser flows (Chrome, 16 Dec 2026 v2)

With `npm run serve` running, `npm run qa:browser` runs the committed test script `tools/browser-qa.mjs`. It passed **26/26 flows** (exit 0) on the v2 release tree: daily reward + day-7 bonus; persistent undo + ad refill; Extra Hole 4+1; Coin Shop purchase; demo IAP confirmation/cancel; Remove Forced Ads hides banners; Drill; ice/locked/mystery/bomb interactions + mystery reveal; bomb-fail revive +5; covered bolt; hinge swing; shuffle; 2× win coins; interstitial after third win; tutorial; new-player default save; v1→v2 migration; 4/4 dock fail + ad revive + Extra Hole → 1/5; coin-paid revive and streak restore; difficulty ribbons; Share. Set `CHROME_PATH` when Chrome is not in the default Windows path.

The Drill flow now waits for the 290ms bolt-exit animation to detach the DOM node (a fixed 450ms sleep was flaky under load). The unit suite also covers the Revive colour-accounting regression (L3 and a custom fixture) and the IAP bridge's fail-closed verification contract. The same 26 flows were also run against the deployed Pages demo (`/play/`) and passed **26/26**.

---

## 3. Local Android build

### 3.1 Portable toolchain already downloaded on this PC

- JDK: `C:\AndroidDev\jdk21\jdk-21.0.13.1+2`
- Android SDK: `C:\AndroidDev\android-sdk`
  - platform-tools 37.0.3
  - platform `android-37.0`
  - build-tools 37.0.0 (AGP also auto-installed build-tools 36.0.0)
- Environment helper: `C:\AndroidDev\env.ps1`
- Production signing key: `C:\Users\pc\AndroidKeys\pinglass-release.jks` (alias `pinglass`; credentials in `C:\Users\pc\AndroidKeys\KEYSTORE_BACKUP_INFO.txt`, outside the repo).
- Historical test-only key: `C:\AndroidDev\boltjam-test-release.jks` (alias `boltjam-test`) — not used for the 16 Dec 2026 artifacts and **never for Play**.

These tools are outside the repo and are not required for normal web changes.

### 3.2 Build commands

```powershell
. 'C:\AndroidDev\env.ps1'
cd C:\PlayStore_Game_1
npm ci
npm run android:sync          # builds ad bridge + npx cap sync android

# Load the four ANDROID_KEYSTORE_* variables from the owner's backup info.
# Never commit the file or print the passwords.
$info = Get-Content "$env:USERPROFILE\AndroidKeys\KEYSTORE_BACKUP_INFO.txt"
$env:ANDROID_KEYSTORE_PATH = (($info | Where-Object { $_ -match '^Keystore Path:' }) -replace '^Keystore Path:\s*','').Trim()
$env:ANDROID_KEY_ALIAS = (($info | Where-Object { $_ -match '^Alias:' }) -replace '^Alias:\s*','').Trim()
$env:ANDROID_KEYSTORE_PASSWORD = (($info | Where-Object { $_ -match '^Store Password:' }) -replace '^Store Password:\s*','').Trim()
$env:ANDROID_KEY_PASSWORD = (($info | Where-Object { $_ -match '^Key Password:' }) -replace '^Key Password:\s*','').Trim()

cd android
.\gradlew.bat assembleDebug bundleRelease
```

Artifacts:

- Debug APK: `android\app\build\outputs\apk\debug\app-debug.apk`
- Release AAB: `android\app\build\outputs\bundle\release\app-release.aab`

Both tasks succeeded on 16 Dec 2026 for the v2.0 build (`BUILD SUCCESSFUL`; the final incremental rebuild took 20s after the first 3m 25s build). Final v2 artifacts:

- **Debug APK:** 26,986,919 bytes; SHA-256 `8E39BD660DBD40B53BD4B6FA450A0EE7CED279EDBBC80FE90C072623413B37D6`; package `com.gurjeetgill.pinglass`, versionCode 1, versionName 1.0.0, target SDK 37, label PinGlass; AdMob/VIBRATE/Ad Services permissions present; debug signature verified with `apksigner` v2.
- **Release AAB:** 16,783,831 bytes; SHA-256 `1BC03C8C5FA9230114686B36BC03F8B2F99536B4E90B2823EF7A48EE5500EBA6`; signed with the production key `CN=Gurjeet Singh Gill`. `jarsigner -verify` reports **jar verified** (self-signed certificate warning is expected for an Android signing key). The archive contains the v2 assets (`logic.js`, `app.js` with the Revive fix, `levels.js`, `store-iap.js`, `native-admob.bundle.js`, 120-level set); embedded hashes match the tested web sources.

The AAB still uses Google **test** AdMob IDs, so it is for Internal/Closed Testing only — not a Play production upload.

Current copies are in `builds/` (`pinglass-debug-v1.0.0.apk`, `pinglass-release-v1.0.0-signed.aab`) with sizes, SHA-256 hashes and warnings in `builds/README.md`. The binaries are git-ignored; their README is tracked. Release assets: <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-economy>.

### 3.3 Android Studio option

Android Studio includes its own JDK and SDK and is the easiest GUI route. Capacitor 9 needs **Android Studio 2026.1.4 or newer**.

```powershell
cd C:\PlayStore_Game_1
npm ci
npm run android:sync
npx cap open android
```

In Android Studio: Run for a debug build on a device/emulator; **Build → Generate Signed App Bundle / APK** for a production-signed build. Do not reuse the test key above.

---

## 4. Native AdMob bridge (test units only)

`@capacitor-community/admob` 9.0.1 is synced into Android. The bridge source is `src/native-admob.js`; it is bundled by esbuild into `game/js/native-admob.bundle.js`.

What it does in a native shell:

1. requests UMP consent info; shows the consent form when required;
2. initializes Google Mobile Ads SDK when consent allows ad requests;
3. shows a Google **test** adaptive banner at bottom-center and listens for size changes;
4. exposes rewarded/interstitial methods that catch cancellation/failure and never grant a reward on dismissal;
5. opens the UMP privacy-options form from Settings when available.

Test IDs currently in the repo:

| Placement | Test ID |
|---|---|
| App ID | `ca-app-pub-3940256099942544~3347511713` |
| Rewarded | `ca-app-pub-3940256099942544/5224354917` |
| Interstitial | `ca-app-pub-3940256099942544/1033173712` |
| Banner | `ca-app-pub-3940256099942544/6300978111` |

These are Google demo units. The native bridge add `.boltjam-native-ads` to `<html>`, which hides the HTML DEMO banners; banner height is reflected into the viewport so the stage re-fits above it.

**Not yet verified:** real-device UMP form, actual test ad rendering, banner safe-area fit, native privacy-options screen, and offline behaviour. Do not switch to production IDs until those are tested and the owner's AdMob account/privacy setup is ready.

---

## 5. GitHub Actions cloud build

Workflow: `.github/workflows/android-build.yml`

### Triggers

| Event | What happens |
|---|---|
| Push to `main` or `master` | Installs, builds the AdMob bridge, runs tests + level validation, builds a **debug APK** artifact |
| Pull request | Same checks and debug APK |
| Tag starting with `v` (e.g. `v1.0.0`) | Same checks, then builds and uploads a **signed release AAB** |
| Manual run → **Run workflow** | Choose `debug` or `release` |

Artifacts appear on the workflow run page: `pinglass-debug-apk` or `pinglass-release-aab`. The workflow **does not upload to Google Play**; the owner downloads the `.aab` and uploads it in Play Console.

Release signing secrets are required only for release builds:

| Secret name | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | base64 text of the production release keystore |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

### Current GitHub state (16 Dec 2026)

- Public repo: <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle>; remote `origin` is configured; `main` tracks `origin/main`.
- Four GitHub Actions signing secrets are configured (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`).
- `gh-pages` hosts the website + playable demo (`store/site/` at root, `game/` under `play/`) via GitHub Pages: <https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/> and <https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/play/>. Updated for v2 on 16 Dec 2026 in commit `5a07ef8`; Pages run `49756886500` succeeded. The deployed `/play/` demo passed all 26 Chrome flows, and deployed `app.js`, `levels.js`, `logic.js`, `store-iap.js` hashes match the local tested tree.
- Pre-release `preview-v1.0.0-economy` carries the v2 debug APK and signed AAB: <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-economy>. Tag points at `28c2ec2`. Release assets were downloaded from GitHub and SHA-256 matched. The earlier `preview-v1.0.0-physics` release remains available for history.
- Push of `main` (`28c2ec2`) triggered Android build run **`49756793757`**: web tests and the debug APK job passed; the signed-release job was skipped as expected for a non-`v*` tag. A tag starting with `v` would trigger the signed-AAB workflow; use this deliberately so versioning stays consistent. The `preview-*` tags used for pre-releases do not trigger it.

### Production signing keystore (already created; back up)

- Keystore: `C:\Users\pc\AndroidKeys\pinglass-release.jks` (alias `pinglass`).
- Backup info + passwords: `C:\Users\pc\AndroidKeys\KEYSTORE_BACKUP_INFO.txt` (outside the repo; never commit or paste into chat).
- The production keystore is already configured in GitHub Actions secrets.

### Local signing file (optional; never commit)

`android/app/build.gradle` reads env vars first, then `android/keystore.properties`:

```properties
storeFile=../path/to/pinglass-release.jks
storePassword=...
keyAlias=pinglass
keyPassword=...
```

Use a path relative to `android/` or an absolute path. `.gitignore` blocks `keystore.properties`, `*.jks` and `*.keystore`.

---

## 6. CI file summary

1. Node 24, `npm ci`, `npm run build:admob`, `npm run check`.
2. JDK 21, Android SDK platform `android-37.0`, build-tools 37.0.0, `npx cap sync android`.
3. `./gradlew assembleDebug` for debug APKs.
4. Release: decode `ANDROID_KEYSTORE_BASE64` into the runner temp dir, expose signing env vars, `./gradlew bundleRelease`, upload `app-release.aab`.

If a release run fails at **Check signing secrets**, add the four secrets. That error is deliberate and prevents an unsigned AAB from being published.

The workflow includes a fallback SDK package name (`platforms;android-37`). GitHub Actions runs `49734481975` (pre-v2) and **`49756793757`** (v2 push `28c2ec2`, 16 Dec 2026) completed successfully: web tests and debug APK jobs passed, and the signed-release job was skipped as expected for non-`v*` pushes. The tag-triggered signed-release workflow was not exercised. A follow-up docs push after the v2 run may create one more docs-only debug run.

---

## 7. Before the first Play upload

- [x] App identity is PinGlass / `com.gurjeetgill.pinglass`; package path, strings, and Capacitor config are aligned. Confirm final name approval separately.
- [ ] Set a deliberate unique `versionCode` and release `versionName` in `android/app/build.gradle` (currently 1 / 1.0.0) before any Play upload.
- [x] Local v2 gates pass: **24/24 tests**, 120/120 solver validation, **26/26** local Chrome flows (exit 0); deployed Pages demo and v2 APK/AAB updated on 16 Dec 2026.
- [ ] Install the v2 debug APK on a real phone and check physics feel/performance, touch, readability, late-level difficulty, and safe areas.
- [ ] Test UMP consent, test banner, test rewarded/interstitial and the native privacy-options form on a real device.
- [x] Regenerate the **eight** 1080×1920 v2 store screenshots (4+1 dock, obstacles, Shop, HARD/SUPER HARD, win/fail) on 16 Dec 2026.
- [ ] Complete icon/feature graphic final art and review store listing copy with the final name.
- [x] Privacy policy and site are hosted on GitHub Pages; complete Play Data Safety and keep `app-ads.txt` until a real AdMob publisher ID is available.
- [x] Production keystore created and backed up outside the repo; four GitHub signing secrets configured.
- [x] GitHub Actions debug workflow verified historically (run `49734481975` on the pre-v2 commit); v2 was built and released locally. The tag-triggered signed-AAB workflow is still unexercised.
- [x] v2 pre-release `preview-v1.0.0-economy` built locally and uploaded with the production-signed AAB + debug APK.
- [ ] Exercise the tag-triggered signed-AAB GitHub Actions workflow before relying on CI for a production build.
- [ ] Verify the closed-testing requirement (commonly 12 testers opted in for 14 consecutive days for personal accounts created after 13 Nov 2023).
- [ ] Closed test → production access → staged rollout.

---

## 8. Honest limits of what was verified

- Web (v2 release tree, 16 Dec 2026): **24/24 tests**, 120/120 solver validation, **26/26** local Chrome QA flows (exit 0). The deployed Pages demo and the v2 APK/AAB correspond to this tree.
- Android: local `assembleDebug` + `bundleRelease` succeeded with the portable JDK/SDK on 16 Dec 2026. The AAB passes `jarsigner` verification with production certificate `CN=Gurjeet Singh Gill`; the debug APK passes `apksigner` v2 verification. Both archives contain the same v2 web assets as the tested sources (`logic.js`, `app.js`, `levels.js`, `store-iap.js`, native bundle). GitHub Actions debug workflow run `49734481975` passed on the earlier pre-v2 commit; v2 was verified locally.
- Pre-release `preview-v1.0.0-economy` has the v2 debug APK and signed AAB; both were downloaded from GitHub and SHA-256 matched (`8E39BD…` / `1BC03C…`). The `gh-pages` site and `/play/` demo were redeployed for v2 (commit `5a07ef8`, Pages run `49756886500`); deployed JS hashes match local and the live `/play/` demo passed **26/26** Chrome QA flows.
- CI run `49756793757` (v2 main push) passed web tests + debug APK; signed-release job skipped (non-`v*`). The tag-triggered signed-AAB workflow remains unexercised.
- **Audit fixes included in this build:** Revive no longer discards docked bolts (it credits them to matching boxes; L3/L30 repros now finish with every box at 3 and dock empty); IAP bridge grants/restores only on explicit `verified: true`; solver test/validator time limit raised to 30s per level (L65/L96/L107 need up to ~140k nodes and the 8s cap was flaky); HUD shop is disabled during the fail transition and closing the shop restores the fail modal; fail-modal copy adapts to a 5-hole dock; reset preserves Remove Forced Ads; corrupt v2 saves fall back to v1; native ad init retries after a transient failure.
- **Not verified:** real phone install/launch, native test ads/UMP/privacy form, banner overlap on real screens, physics performance on a physical device, the tag-triggered signed-AAB CI workflow, Play Console upload/closed test, and production ad IDs.
- The current AAB is signed with the production release key but still uses Google **test** AdMob IDs and `versionCode 1`; it is for Internal/Closed Testing only.
- **Billing:** Play Billing is not connected; real-money packs are demo-only in the browser and unavailable natively. `07-shop` screenshot shows the demo store.
- **Difficulty:** audited numbers are below the PRD target (14–32/120 in-band depending on band definition; 76/120 at 0% random-tap wins); human playtesting and a tuning decision are still required.
- No earnings exist; no real ads are live.
