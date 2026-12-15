# BoltJam — PlayStore Game #1

**Folder:** `C:\PlayStore_Game_1`  
**Working title:** BoltJam: Color Screw Puzzle  
**Status date:** 15 December 2026  
**Current phase:** new PRD gameplay implemented in the browser; Android debug/release builds verified locally; AdMob test bridge compiled. Real-device and Play Console work remain.

> The old Nutsprout project is retired. Only reusable code, tests, tooling and privacy drafts were carried over. Read [`PRODUCT_UPGRADE.md`](PRODUCT_UPGRADE.md) for the keep/delete history and [`MEMORY.md`](MEMORY.md) for the latest status.

---

## 1. Run it now

From this folder:

```powershell
npm ci
npm run check
npm run serve
```

Open <http://127.0.0.1:4173/game/> in Chrome or Edge. Or double-click `START_GAME.bat`.

`npm run check` runs the rule tests and solver-validates all **120** levels. The browser build uses clearly labelled **DEMO** ad placeholders; it does not call any real ad network.

For automated browser QA, keep the server running in another terminal and run `npm run qa:browser`. It launches the installed Chrome (set `CHROME_PATH` if Chrome is elsewhere) and checks daily rewards, undo/refill, extra hole, shuffle, 2× coins, the interstitial, the tutorial, Dock Full/revive and the level select.

Current game features:

- 120 solver-checked levels, from 2 colours/one layer to 6 colours with deep plate stacks.
- Two open toolboxes, upcoming queue preview, 5-hole dock + locked 6th ad slot, automatic dock-to-toolbox chain.
- Win/Fail rules, revive, extra hole, undo, shuffle, coins (+25/level), 2× coins, daily streak, settings, sound and haptics.
- Tutorial hand on Level 1, confetti + coin win modal, browser progress saving.
- Native ad bridge (test units only) in the Android build.

---

## 2. What is in this folder

| Path | What it is |
|---|---|
| `game/` | Playable HTML5/CSS/JS game (current new-PRD version) |
| `game/js/logic.js` | Rules, toolbox queue, dock, solver, level validation |
| `game/js/levels.js` | 120 generated levels (do not hand-edit) |
| `game/js/app.js` | UI controller: screens, modals, coins, daily, boosters, ads hooks |
| `game/js/ads.js` | Demo/native ad bridge |
| `game/js/native-admob.bundle.js` | Built native AdMob bridge (esbuild) |
| `src/native-admob.js` | Source for the native bridge (test App/ad unit IDs only) |
| `tools/` | Server, tests, level generator/validator, Chrome QA (`browser-qa.mjs`), asset source HTML |
| `android/` | Capacitor 9 Android project, placeholder package ID |
| `.github/workflows/android-build.yml` | Tests + debug APK + signed release AAB workflow |
| `assets/` | Icon, feature graphic, adaptive icon, splash and six new 1080×1920 store screenshots |
| `builds/` | Git-ignored convenience copies of the QA debug APK and test-key AAB; see `builds/README.md` |
| `store/listing.md` | Draft Play Store listing copy and asset checklist |
| `store/site/` | Privacy-policy/developer-site draft with the new screenshots and app-ads.txt template |
| `store/data-safety-worksheet.md` | Draft Data Safety answers |
| `PRODUCT_UPGRADE.md` | Upgrade plan/history from Nutsprout to BoltJam |
| `docs/PRD.md` | Current product requirements and implementation decisions |
| `docs/BUILD_AND_RELEASE.md` | Android build, signing, CI and release instructions |
| `docs/QA_CHECKLIST.md` | Manual QA checklist to run on a real phone |
| `MEMORY.md` | Current status, decisions, pending owner inputs and limitations |
| `CLAUDE.md` | Instructions for future AI sessions |

---

## 3. Android build status

**Verified locally on 15 December 2026** with a portable JDK 21 and Android SDK in `C:\AndroidDev` (outside the repo):

- `assembleDebug` — **success**. Debug APK at `android/app/build/outputs/apk/debug/app-debug.apk`.
- `bundleRelease` — **success**. Release AAB at `android/app/build/outputs/bundle/release/app-release.aab`.

The release AAB was signed with a **test-only keystore** (`C:\AndroidDev\boltjam-test-release.jks`) and still uses the placeholder package ID `com.yourstudio.boltjam`. **It is a QA artifact — do not upload it to Google Play.** The owner must create the real production keystore and choose the final package ID first.

Convenience copies (git-ignored) are in `builds/`: `boltjam-debug-v0.2.0-qa.apk` and `boltjam-release-v0.2.0-TEST-KEY-QA-ONLY.aab`, with checksums and warnings in `builds/README.md`.

The GitHub Actions workflow has still **not** run on GitHub. The local build and the workflow use the same Gradle/AGP/SDK stack, but the cloud run still needs to be confirmed.

### Native ads

- `@capacitor-community/admob` **9.0.1** synced.
- AdMob test App ID and test banner/rewarded/interstitial IDs only.
- UMP consent, test banner, rewarded, interstitial and privacy-options handlers are in `src/native-admob.js`.
- Real-device ad/UMP/banner behaviour is **not yet tested**. The browser build stays in demo mode.

---

## 4. Verified vs still pending

### Verified

- Logic tests **11/11**, solver validation **120/120**.
- Browser QA in Chrome: daily reward, undo + rewarded refill, extra hole, shuffle, 2× coins, third-win interstitial, first-run tutorial, dock-full revive, level select/all tiles.
- Local debug APK build and signed release AAB build (test key); final rebuild after adding AdMob succeeded.
- Native AdMob bridge compiled and included in both builds; the AAB contains the updated game assets and bridge.
- New 1080×1920 store screenshots generated from the new gameplay; store listing and developer-site copy updated.

### Still pending (owner-side or unverified)

- Real phone test of the APK/webapp, frame rate, touch feel and readability.
- Native test ads, UMP form and privacy options on a real device.
- Final game name/package ID, version bump, owner production keystore.
- GitHub push + actual Actions run.
- Share Score / Challenge a Friend feature.
- Final art/listing review; the new screenshots and listing copy are drafts.
- Privacy policy hosting, final app-ads.txt, Data Safety, content rating.
- Closed testing, production access and upload.

---

## 5. Next steps

1. Play the web prototype and the debug APK on a real phone; capture confusing levels and touch issues.
2. Choose the final name and package ID.
3. Push the repo to a private GitHub repository and run the debug workflow.
4. Create the owner's production keystore, back it up safely, add the four signing secrets, and run the release workflow.
5. On a real device, confirm the UMP consent flow and the Google test banner/rewarded/interstitial ads.
6. Review the generated 1080×1920 store screenshots and finalise art/listing/minimum level count.
7. Host the privacy policy, set app-ads.txt, complete Play Console declarations, run the closed test, and apply for production.

---

## 6. Safety notes

- Never commit the production keystore or passwords. The local build's test keystore is for QA only and is not for Play.
- Do not switch to live ad unit IDs without owner approval, real-device testing and completed privacy/data-safety declarations.
- Rewards in the native bridge are granted only when AdMob confirms they were earned.
- Do not click your own live ads, ask testers to click ads, buy installs or reviews, or use fake traffic.
- All names, art, audio, levels and code must remain original. "BoltJam" is provisional; check availability and trademark before launch.
