# CLAUDE.md — how to continue the BoltJam project

Read this file, then **`MEMORY.md`**, **`PRODUCT_UPGRADE.md`**, and `docs/PRD.md` before changing anything.

## Working folder

`C:\PlayStore_Game_1` (Windows). The web app root is `game/`; the Capacitor project is `android/`; the AdMob bridge source is `src/native-admob.js`.

## What this project is

A first Android screw/colour puzzle game for a beginner owner with an active Google Play Console personal account. The old Nutsprout project was retired on 15 Dec 2026. The current direction is **BoltJam: Color Screw Puzzle** (working title), following the new PRD in `docs/PRD.md`.

Current state: new gameplay implemented in the browser (120 levels, two open toolboxes, queue, 5-hole dock, revive, extra hole, undo/shuffle, coins/daily), local Android debug + release builds verified with a test-only keystore, AdMob test bridge compiled. It is not yet device-tested or published.

`MEMORY.md` is the source of truth for status, decisions, pending owner inputs and next steps.

## How to run and verify

```powershell
npm run serve          # http://127.0.0.1:4173/game/
npm run check          # 11 logic tests + solver validation of all 120 levels
npm run qa:browser     # Chrome E2E flows; run `npm run serve` in another terminal first
npm test
npm run validate
npm run levels:generate
npm run build:admob    # src/native-admob.js -> game/js/native-admob.bundle.js
npm run android:sync   # builds ad bridge + cap sync android
```

Local Android toolchain (outside the repo): load `C:\AndroidDev\env.ps1`, which sets JDK 21 / Android SDK. Then from `android/`: `.\gradlew.bat assembleDebug` and `.\gradlew.bat bundleRelease`.

Chrome browser QA was run from temporary scripts in the ignored `qa-output/` folder. The important verified flows are listed in `MEMORY.md` and `docs/PRD.md`. If you change the UI, re-run a real browser flow; do not rely only on logic tests.

- After changing web assets, run `npm run android:sync`.
- After changing the native ad bridge, run `npm run build:admob` and sync.
- Never hand-edit `game/js/levels.js`; edit `tools/generate-levels.mjs` and regenerate.
- Run `npm run check` before claiming a rule/level change works.
- Real-device tests and GitHub Actions have not been done; say so clearly.

## Architecture

- `game/js/logic.js` — DOM-free rules, toolbox queue, dock, exposure, solver and level validation. Global `BoltJamLogic`.
- `game/js/levels.js` — generated version-2 levels (120); global `BoltJamLevels`.
- `game/js/app.js` — UI, screens, modals, progress, coins, daily reward, boosters, demo/native ad use.
- `game/js/ads.js` — demo/native ad bridge; demo is active on web, native handlers come from the bundled bridge.
- `game/js/native-admob.bundle.js` — built by esbuild from `src/native-admob.js`. Native builds get test ads; web builds ignore it.
- `game/css/style.css` — fixed 720×1280 stage plus the new toolbox/dock/booster UI.
- `game/index.html` — screens and modal root.
- `tools/` — server, tests, generator, validator, asset source HTML.
- `android/` — Capacitor 9 project. App name BoltJam; placeholder `applicationId` `com.yourstudio.boltjam`.
- `.github/workflows/android-build.yml` — CI for debug APK and signed release AAB; includes the ad-bridge build step.
- `assets/` — BoltJam brand assets and six new 1080×1920 store screenshots; store listing draft is in `store/listing.md`.

## Rules that must not break

- Exposed-only tapping: a bolt is tappable only when no active higher plate covers it; a plate falls when its last bolt is removed.
- Toolbox queue: 2 open boxes at a time; each needs 3 matching bolts; completed boxes leave and the next queue box opens.
- A bolt goes to a matching open box if possible, otherwise to the dock.
- Docked bolts of an open box's colour automatically move into it; this can chain through multiple boxes.
- Dock full = fail; board clear = win (win wins ties if the last move fills the dock). Default dock capacity 5; rewarded Extra Hole raises it to 6 once per level. Revive clears 3 docked bolts once per level and clears undo history.
- Undo and Shuffle each start at 1 token per level; ad refills are granted and used immediately. Shuffle re-colours remaining board bolts with the same colour multiset and is only accepted if the solver finds a solution.
- Coins: +25 per win; daily streak 10/15/20/25/30/40/50; 2× coins via one rewarded ad per win.
- Progress is local-only (`boltjam.progress.v2`); no accounts or network requirement for gameplay.
- All levels must remain solvable without ads from the starting state. The solver is the proof; generator accepts only found solutions.
- Target audience 13+; do not add Families-only features without discussing.
- All visuals/sounds/names must be original.

## Level data/generator

- Current generator: `tools/generate-levels.mjs`. It targets 120 levels (`LEVEL_COUNT` env can limit a test run).
- Level curve: 1–3 two colours/flat no hidden; 4–10 3–4 colours; 11+ up to 6 colours; 6 colours start at 71.
- Every colour's bolt count must be a multiple of 3 and its box count in `boxQueue` must equal count/3. `validateLevelData` checks this.
- The generator's random-play difficulty filter was relaxed for level 71+, so random-play win rates are near zero in the late set; this is a known human-playtest tuning item, not a solver failure.

## Ads and publishing guardrails

- Current ads are Google **test** units in the native bridge and labelled DEMO placeholders on the web.
- Do not add live ad unit IDs, production App ID or remove demo labels from the web build without explicit owner instruction. The native test bridge uses test IDs only.
- Rewarded credit only on the plugin-confirmed earned result; never on dismiss/cancel. The native bridge uses plugin 9's `showRewardVideoAd()` promise for this reason.
- Native bridge includes UMP consent flow, privacy-options form handling and a test banner size listener. Real-device verification is still pending.
- The browser must keep working offline and never crash if Ads/AdMob fail.
- Do not sign in to Play Console/AdMob/Google accounts for the owner. Never request passwords, private keys or keystore files in chat.
- The release AAB on disk is signed with `C:\AndroidDev\boltjam-test-release.jks` (test-only) and the package ID is a placeholder. Do not upload it.
- Never commit signing keys or passwords. GitHub release secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
- Re-check official policy pages before submission; dated facts in `MEMORY.md` were checked 15 Dec 2026.

## Toolchain (checked 15 Dec 2026)

- Node 24+; this PC has 24.14.0.
- Capacitor 9.2.0; AdMob plugin 9.0.1; JDK 21; AGP 9.4.1; Gradle 9.8.2.
- Android compile/target SDK 37; minSdk 26.
- Android Studio 2026.1.4+ for local GUI work.
- Local portable JDK/SDK exists in `C:\AndroidDev`; load `C:\AndroidDev\env.ps1`.
- Verified local Gradle tasks: `assembleDebug`, `bundleRelease` (test keystore) succeeded on 15 Dec 2026. GitHub Actions not run.

## Next work (default order)

1. Owner/real device: install and play the debug APK; confirm touch feel, readability, level curve, fail/revive, extra hole, undo/shuffle, daily reward, banner safe area.
2. Real-device test of UMP consent, Google test banner/rewarded/interstitial and privacy-options form.
3. Decide final name/package ID; update Android namespace/application ID, versionCode/versionName deliberately.
4. Owner creates production keystore and GitHub repo/secrets; run CI debug then release.
5. Add Share Score / Challenge a Friend if desired.
6. Review/finalise the generated 1080×1920 store screenshots and listing draft; host privacy policy and app-ads.txt.
7. Complete Play Console content, closed test (12 testers × 14 days if required), production access, staged rollout.
8. Add more levels/tune difficulty (late 6-colour set) based on human playtest.

## Updating memory

After a meaningful change, update `MEMORY.md` and affected docs (PRD, upgrade plan, build doc). Tell the owner what is verified vs still draft/unverified.

## Communication style

The owner is learning and prefers clear, direct language (Hinglish or English). Explain jargon in one line. Give exact commands and next steps. Be honest about risk and earnings; never promise income. Do not bury the most important action at the end.
