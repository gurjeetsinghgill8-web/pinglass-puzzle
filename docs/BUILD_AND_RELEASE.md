# Build and Release — Android packaging + GitHub Actions

**Date:** 16 December 2026  
**Project:** `C:\PlayStore_Game_1`  
**Current status:** Capacitor 9 Android project synced with the AdMob 9.0.1 plugin. `npm run check` passes 15/15 tests + 120/120 levels; `npm run qa:browser` passes 12/12 flows. **Local `assembleDebug` and `bundleRelease` succeeded on 16 Dec 2026** using the portable JDK 21 + Android SDK in `C:\AndroidDev` and the production release keystore. The AAB passes `jarsigner` verification. The debug APK + AAB are attached to the GitHub pre-release `preview-v1.0.0-physics`; `main` and `gh-pages` are pushed. No real-device test yet.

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

- `npm run check` runs the 15 logic/physics tests and solver-validates all 120 shipped levels.
- `npm run build:admob` rebuilds `game/js/native-admob.bundle.js` from `src/native-admob.js`.
- The browser build keeps the clearly-labelled **DEMO** ad placeholders. The native bundle detects a non-native platform and does nothing.
- Level generation: `npm run levels:generate` (about 42 minutes for all 120 levels after the 52px spacing + circle-coverage rules).

### Automatically verified browser flows (Chrome, 15 Dec 2026)

With `npm run serve` running, `npm run qa:browser` runs the committed test script `tools/browser-qa.mjs`. It passed 12/12 flows on 16 Dec 2026: daily reward claim and save; undo then rewarded undo refill; rewarded extra hole; covered-bolt blocked feedback; two-bolt plate hinge swing with the remaining bolt head staying fixed; shuffle; 2× coins via rewarded demo ad; interstitial only after the third win; first-run tutorial + Level 1 hand; dock-full revive then extra hole; 120-level select; Share. Set `CHROME_PATH` when Chrome is not in the default Windows path.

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

Both tasks succeeded on 16 Dec 2026 (`BUILD SUCCESSFUL in 3m 31s`; 272 tasks, most up-to-date). Final artifacts:
 
- **Debug APK:** 26,895,941 bytes; package `com.gurjeetgill.pinglass`, versionCode 1, versionName 1.0.0, target SDK 37, label PinGlass; AdMob/VIBRATE/Ad Services permissions present; v2 debug signature verified with `apksigner`.
- **Release AAB:** 16,761,517 bytes; signed with the production key `CN=Gurjeet Singh Gill`. `jarsigner -verify` reports **jar verified** (self-signed certificate warning is expected for an Android signing key). The archive contains the new `physics.js`, `vendor/matter.min.js`, regenerated `levels.js`, and updated `app.js`; hashes match the tested web sources.

The AAB still uses Google **test** AdMob IDs, so it is for Internal/Closed Testing only — not a Play production upload.

Current copies are in `builds/` (`pinglass-debug-v1.0.0.apk`, `pinglass-release-v1.0.0-signed.aab`) with sizes, SHA-256 hashes and warnings in `builds/README.md`. The binaries are git-ignored; their README is tracked. Release assets: <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-physics>.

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
- `gh-pages` hosts the website + playable demo (`store/site/` at root, `game/` under `play/`) via GitHub Pages: <https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/> and <https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/play/>.
- Pre-release `preview-v1.0.0-physics` carries the 16 Dec debug APK and signed AAB: <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-physics>.
- Pushing `main` triggers the debug-APK workflow. A tag starting with `v` would trigger the signed-AAB workflow; use this deliberately so versioning stays consistent.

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

The workflow includes a fallback SDK package name (`platforms;android-37`). GitHub Actions run `49734481975` (push of `24b159b` on 16 Dec 2026) completed successfully: the web-tests job passed, the debug APK job passed, and the signed-release job was skipped as expected for a non-tag push. The tag-triggered signed-release workflow was not exercised.

---

## 7. Before the first Play upload

- [x] App identity is PinGlass / `com.gurjeetgill.pinglass`; package path, strings, and Capacitor config are aligned. Confirm final name approval separately.
- [ ] Set a deliberate unique `versionCode` and release `versionName` in `android/app/build.gradle` (currently 1 / 1.0.0) before any Play upload.
- [x] Web gates pass: 15/15 logic/physics tests, 120/120 solver validation, 12/12 local Chrome flows, and 12/12 flows against the deployed Pages demo.
- [ ] Install the 16 Dec debug APK on a real phone and check physics feel/performance, touch, readability, late-level difficulty, and safe areas.
- [ ] Test UMP consent, test banner, test rewarded/interstitial and the native privacy-options form on a real device.
- [x] Regenerate the six 1080×1920 store screenshots after the physics/UI update (16 Dec 2026).
- [ ] Complete icon/feature graphic final art and review store listing copy with the final name.
- [x] Privacy policy and site are hosted on GitHub Pages; complete Play Data Safety and keep `app-ads.txt` until a real AdMob publisher ID is available.
- [x] Production keystore created and backed up outside the repo; four GitHub signing secrets configured.
- [x] GitHub Actions debug workflow verified; `preview-v1.0.0-physics` pre-release built locally and uploaded with the production-signed AAB.
- [ ] Exercise the tag-triggered signed-AAB GitHub Actions workflow before relying on CI for a production build.
- [ ] Verify the closed-testing requirement (commonly 12 testers opted in for 14 consecutive days for personal accounts created after 13 Nov 2023).
- [ ] Closed test → production access → staged rollout.

---

## 8. Honest limits of what was verified

- Web: 15/15 logic/physics tests, 120/120 solver validation, 12/12 local Chrome QA flows, and 12/12 Chrome flows against the deployed Pages demo (16 Dec 2026).
- Android: local `assembleDebug` + `bundleRelease` succeeded with the portable JDK/SDK on 16 Dec 2026. The AAB passes `jarsigner` verification with production certificate `CN=Gurjeet Singh Gill`; the debug APK passes `apksigner` v2 verification. Both archives contain the same new web assets as the tested sources. GitHub Actions debug workflow run `49734481975` succeeded.
- Pre-release `preview-v1.0.0-physics` has the debug APK and signed AAB; direct links were checked (HTTP 200, correct byte sizes). The `gh-pages` site and `/play/` demo were redeployed and passed the 12-flow browser QA.
- **Not verified:** real phone install/launch, native test ads/UMP/privacy form, banner overlap on real screens, physics performance on a physical device, the tag-triggered signed-AAB CI workflow, Play Console upload/closed test, and production ad IDs.
- The current AAB is signed with the production release key but still uses Google **test** AdMob IDs; it is for Internal/Closed Testing only.
- No earnings exist; no real ads are live.
