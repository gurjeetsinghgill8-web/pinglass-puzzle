# Build and Release — Android packaging + GitHub Actions

**Date:** 15 December 2026  
**Project:** `C:\PlayStore_Game_1`  
**Current status:** Capacitor 9 Android project generated and synced. Browser tests pass. A Gradle build has **not** been run on this PC because Java and the Android SDK are not installed here. The GitHub Actions workflow is ready but has not been executed yet.

---

## 1. What is already set up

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
| Build workflow | `.github/workflows/android-build.yml` |

The app is synced with `npx cap sync android`. The copied web files are generated output and are git-ignored by the Android template.

**Do not upload the app with `com.yourstudio.boltjam`.** Choose the final name and package ID first. Changing the package ID after a Play upload is not possible.

---

## 2. Test the browser prototype

From `C:\PlayStore_Game_1`:

```powershell
npm ci
npm run check
npm run serve
```

Open <http://127.0.0.1:4173/game/> in Chrome or Edge. The root URL also redirects there. `START_GAME.bat` opens the same server for you.

`npm run check` runs the game-rule tests and validates every shipped level with the solver.

---

## 3. Local Android build (optional, needs Android Studio)

Android Studio includes the correct JDK and Android SDK and is the easiest local route. Capacitor 9 needs **Android Studio 2026.1.4 or newer**.

1. Install Android Studio and accept the SDK licences.
2. Open this folder and run:
   ```powershell
   npm ci
   npx cap sync android
   npx cap open android
   ```
3. In Android Studio, wait for Gradle sync, then:
   - **Run** to install a debug build on a connected phone/emulator.
   - **Build → Generate Signed App Bundle / APK** for a local release build (not needed if you use GitHub Actions).

Command-line-only alternative (with JDK 21 and Android SDK already installed):

```powershell
cd C:\PlayStore_Game_1
npm ci
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```

Debug APK output: `android\app\build\outputs\apk\debug\app-debug.apk`.

The placeholder package ID will block no local test, but finalise it before the first Play Console upload.

---

## 4. GitHub Actions cloud build

Workflow: `.github/workflows/android-build.yml`

### Triggers

| Event | What happens |
|---|---|
| Push to `main` or `master` | Runs web tests + level validation, then builds a **debug APK** artifact |
| Pull request | Runs the same checks and debug APK build |
| Push a tag starting with `v` (example: `v1.0.0`) | Runs tests, then builds and uploads a **signed release AAB** |
| Manual run → **Run workflow** | Choose `debug` or `release` |

Artifacts appear on the workflow run page: `boltjam-debug-apk` or `boltjam-release-aab`. The workflow **does not upload to Google Play**; the owner downloads the `.aab` and uploads it in Play Console.

### One-time GitHub setup

1. Create a new **private** GitHub repository.
2. From `C:\PlayStore_Game_1`, push the project:
   ```powershell
   git init -b main
   git add .
   git commit -m "BoltJam: fresh project with Android packaging and CI"
   git remote add origin https://github.com/<your-account>/<repo>.git
   git push -u origin main
   ```
   If Git asks for an identity first:
   ```powershell
   git config user.name "<your name>"
   git config user.email "<your GitHub email>"
   ```
3. Add the release signing secrets (only needed for release AAB builds) under **Repository → Settings → Secrets and variables → Actions → New repository secret**:

   | Secret name | Value |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | base64 text of your release keystore file |
   | `ANDROID_KEYSTORE_PASSWORD` | keystore password |
   | `ANDROID_KEY_ALIAS` | key alias |
   | `ANDROID_KEY_PASSWORD` | key password |

4. Run the workflow manually once with `debug` to check the toolchain, then with `release` to produce the signed AAB.

### Create the signing keystore (owner must do this)

Use JDK 21's `keytool` (installed with Android Studio). Example:

```powershell
keytool -genkeypair -v -keystore "$env:USERPROFILE\AndroidKeys\boltjam-release.jks" -alias boltjam -keyalg RSA -keysize 2048 -validity 10000
```

- Use a strong password and store it in a password manager.
- Immediately back up the `.jks` file and passwords to a secure location (for example, an encrypted cloud drive). If it is lost, the Play Store app can never be updated.
- Never commit the keystore, never put it in the repo, and never paste it or its passwords into chat.

Base64-encode it for GitHub on Windows PowerShell **on your own PC**:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\AndroidKeys\boltjam-release.jks")) > "$env:USERPROFILE\boltjam-keystore.b64"
```

Paste the content of `boltjam-keystore.b64` into the `ANDROID_KEYSTORE_BASE64` secret, then delete the temporary `.b64` file.

### Local signing file (optional; never commit)

`android/app/build.gradle` also reads `android/keystore.properties` if present:

```properties
storeFile=../path/to/boltjam-release.jks
storePassword=...
keyAlias=boltjam
keyPassword=...
```

Use the path relative to the `android/` folder or an absolute path. `.gitignore` blocks `keystore.properties`, `*.jks` and `*.keystore`.

---

## 5. CI file summary

The workflow:

1. Installs Node 24 and runs `npm ci` + `npm run check`.
2. Installs JDK 21, Android SDK (platform `android-37.0`, build-tools `37.0.0`) and runs `npx cap sync android`.
3. Runs `./gradlew assembleDebug` for debug APKs.
4. For release builds, decodes `ANDROID_KEYSTORE_BASE64` into the runner's temporary folder, sees the signing environment variables, runs `./gradlew bundleRelease`, and uploads `app-release.aab`.

If a release run fails at **Check signing secrets**, add the four secrets above. That error is deliberate; it prevents an unsigned AAB from being published by mistake.

---

## 6. Before the first Play upload

- [ ] Replace the placeholder name/package ID (`com.yourstudio.boltjam`). Re-run `npm run android:sync`; update the Android namespace/applicationId/Java package if the ID changes.
- [ ] Read `docs/PRD.md` and update the prototype to the new rules (five-hole dock, coins, revive, etc.).
- [ ] Set a unique `versionCode` (current: `1`) and a release `versionName` (current: `0.2.0`) in `android/app/build.gradle`.
- [ ] Test the AAB on at least one real device (debug and release).
- [ ] Complete the new icon, feature graphic and screenshots with the final name.
- [ ] Integrate AdMob **test ads** and UMP consent; never ship the demo ad labels as real ads.
- [ ] Host the privacy policy and set up app-ads.txt with the live AdMob publisher ID.
- [ ] Verify the closed-testing requirement for this Play Console account (commonly 12 testers opted in for 14 continuous days for personal accounts created after 13 Nov 2023).
- [ ] Apply for production access, then do a staged rollout.

---

## 7. Honest limits of what was verified

- `npm run check` passed for the web game.
- `npx cap add android` and `npx cap sync android` completed.
- **No local Gradle build was executed** because `java` and `ANDROID_HOME` are absent on this PC. The first real validation of the workflow happens when the owner pushes it to GitHub and runs it.
- The first CI run may need a small adjustment to the Android SDK package names. The workflow includes a fallback for the API 37 platform package name.
- A device test, Play Console upload and AdMob check are still required and are not done.
