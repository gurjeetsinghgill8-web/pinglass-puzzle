# Build and Release — Android packaging + GitHub Actions

**Date:** 15 December 2026  
**Project:** `C:\PlayStore_Game_1`  
**Current status:** Capacitor 9 Android project synced with the AdMob 9.0.1 plugin. Browser tests + browser QA pass. **Local `assembleDebug` and `bundleRelease` succeeded** using the portable JDK 21 + Android SDK in `C:\AndroidDev` and a **test-only** keystore. GitHub Actions is ready but has not been run. No real-device test yet.

---

## 1. What is set up

| Item | Value |
|---|---|
| Capacitor | 9.2.0 (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`) |
| Android project | `android/` (generated with `npx cap add android`) |
| App name | `BoltJam` |
| Placeholder package ID | `com.yourstudio.boltjam` — **not final** |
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

**Do not upload the app with `com.yourstudio.boltjam`.** Choose final identity first. A package ID cannot be changed after a Play upload.

---

## 2. Test the browser build

From `C:\PlayStore_Game_1`:

```powershell
npm ci
npm run check
npm run serve
```

Open <http://127.0.0.1:4173/game/> in Chrome or Edge. The root URL also redirects there. `START_GAME.bat` opens the same server.

- `npm run check` runs the 11 logic tests and solver-validates all 120 shipped levels.
- `npm run build:admob` rebuilds `game/js/native-admob.bundle.js` from `src/native-admob.js`.
- The browser build keeps the clearly-labelled **DEMO** ad placeholders. The native bundle detects a non-native platform and does nothing.
- Level generation: `npm run levels:generate` (about 5 minutes for all 120 levels).

### Automatically verified browser flows (Chrome, 15 Dec 2026)

With `npm run serve` running, `npm run qa:browser` runs the committed test script `tools/browser-qa.mjs`. It passed: daily reward claim and save; undo then rewarded undo refill; rewarded extra hole; shuffle; 2× coins via rewarded demo ad; interstitial only after the third win; first-run tutorial + Level 1 hand; dock-full revive then extra hole; 120-level select. Set `CHROME_PATH` when Chrome is not in the default Windows path.

---

## 3. Local Android build

### 3.1 Portable toolchain already downloaded on this PC

- JDK: `C:\AndroidDev\jdk21\jdk-21.0.13.1+2`
- Android SDK: `C:\AndroidDev\android-sdk`
  - platform-tools 37.0.3
  - platform `android-37.0`
  - build-tools 37.0.0 (AGP also auto-installed build-tools 36.0.0)
- Environment helper: `C:\AndroidDev\env.ps1`
- Test-only signing key: `C:\AndroidDev\boltjam-test-release.jks` (alias `boltjam-test`; its password is not stored in this repo) — **never use for Play**.

These tools are outside the repo and are not required for normal web changes.

### 3.2 Build commands

```powershell
. 'C:\AndroidDev\env.ps1'
cd C:\PlayStore_Game_1
npm ci
npm run android:sync          # builds ad bridge + npx cap sync android
cd android
.\gradlew.bat assembleDebug
```

Debug APK: `android\app\build\outputs\apk\debug\app-debug.apk`.

Signed release AAB with the **test** keystore (QA only):

```powershell
. 'C:\AndroidDev\env.ps1'
$env:ANDROID_KEYSTORE_PATH = 'C:\AndroidDev\boltjam-test-release.jks'
$env:ANDROID_KEYSTORE_PASSWORD = '<your-test-key-password>'
$env:ANDROID_KEY_ALIAS = 'boltjam-test'
$env:ANDROID_KEY_PASSWORD = '<your-test-key-password>'
cd C:\PlayStore_Game_1\android
.\gradlew.bat bundleRelease
```

Release AAB: `android\app\build\outputs\bundle\release\app-release.aab`.

Both tasks were confirmed successful on 15 Dec 2026. The first debug build took about 16 minutes because it downloaded Gradle/dependencies; a later release build took about 7 minutes. The final combined rebuild after adding the AdMob plugin and the new game build also succeeded (`BUILD SUCCESSFUL`, 211 tasks, 16m53s). Final artifacts at the time of writing:

- Debug APK: ~27.0 MB, package `com.yourstudio.boltjam`, versionCode 1, versionName 0.2.0, target SDK 37, label BoltJam, AdMob/VIBRATE/Ad Services permissions present.
- Release AAB: ~16.7 MB. `jarsigner -verify` reports **jar verified**; the certificate owner is `CN=BoltJam Test` — a test key. The AAB contains the updated `app.js` and `native-admob.bundle.js` assets.

The AAB is signed with a test key and uses the placeholder package ID — it is a QA artifact, **not** a Play upload.

Convenience QA copies are in `builds/` (`boltjam-debug-v0.2.0-qa.apk`, `boltjam-release-v0.2.0-TEST-KEY-QA-ONLY.aab`) with sizes, SHA-256 hashes and warnings in `builds/README.md`. The binaries are git-ignored; their README is tracked.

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

Artifacts appear on the workflow run page: `boltjam-debug-apk` or `boltjam-release-aab`. The workflow **does not upload to Google Play**; the owner downloads the `.aab` and uploads it in Play Console.

Release signing secrets are required only for release builds:

| Secret name | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | base64 text of the production release keystore |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

### One-time GitHub setup

1. Create a new **private** GitHub repository.
2. This folder has a local Git repo on `main`. Commit all latest work, then:
   ```powershell
   git remote add origin https://github.com/<your-account>/<repo>.git
   git push -u origin main
   ```
3. Add the four signing secrets (release only).
4. Run the workflow manually with `debug`, then `release` after secrets are added.

### Create the production signing keystore (owner must do this)

Use JDK 21's `keytool`:

```powershell
keytool -genkeypair -v -keystore "$env:USERPROFILE\AndroidKeys\boltjam-release.jks" -alias boltjam -keyalg RSA -keysize 2048 -validity 10000
```

- Use a strong password and store it in a password manager.
- Back up the `.jks` and passwords immediately to an encrypted drive. If lost, the Play app can never be updated.
- Never commit the keystore; never paste it or passwords into chat.

Base64-encode it for GitHub on your PC:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\AndroidKeys\boltjam-release.jks")) > "$env:USERPROFILE\boltjam-keystore.b64"
```

Paste the content of `boltjam-keystore.b64` into `ANDROID_KEYSTORE_BASE64`, then delete the temporary `.b64` file.

### Local signing file (optional; never commit)

`android/app/build.gradle` reads env vars first, then `android/keystore.properties`:

```properties
storeFile=../path/to/boltjam-release.jks
storePassword=...
keyAlias=boltjam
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

The workflow includes a fallback SDK package name (`platforms;android-37`) and was locally validated only through the equivalent Gradle tasks, not through GitHub itself.

---

## 7. Before the first Play upload

- [ ] Replace the placeholder name/package ID. Update `capacitor.config.json`, Android namespace/applicationId/Java package path, strings, and re-run `npm run android:sync`.
- [ ] Set a deliberate unique `versionCode` and release `versionName` in `android/app/build.gradle` (currently 1 / 0.2.0).
- [ ] Run the web QA, then install the debug APK on a real phone and check touch, readability, late-level difficulty, safe areas and performance.
- [ ] Test UMP consent, test banner, test rewarded/interstitial and the native privacy-options form on a real device.
- [ ] Review the six new 1080×1920 store screenshots in `assets/screenshots/`; regenerate them if the UI changes.
- [ ] Complete icon/feature graphic final art and store listing copy with the final name.
- [ ] Host the privacy policy and app-ads.txt, complete Play Data Safety and content rating.
- [ ] Create and back up the owner's production keystore; add GitHub secrets.
- [ ] Run GitHub Actions debug and release; verify the release AAB is signed with the owner's key.
- [ ] Verify the closed-testing requirement (commonly 12 testers opted in for 14 consecutive days for personal accounts created after 13 Nov 2023).
- [ ] Closed test → production access → staged rollout.

---

## 8. Honest limits of what was verified

- Web: 11/11 logic tests, 120/120 solver validation, automated Chrome QA flows.
- Android: local `assembleDebug` and `bundleRelease` succeeded with the portable JDK/SDK and a test keystore; the final rebuild after adding AdMob also succeeded. AAB signature verification reports a valid signature from the test-only certificate.
- **Not verified:** GitHub Actions run, real phone install/launch, native test ads/UMP/privacy form, banner overlap on real screens, production signing, Play Console upload/closed test.
- The AAB currently on disk is a QA build with a test-only key and placeholder package ID.
- No earnings exist; no real ads are live.
