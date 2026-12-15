# CLAUDE.md — how to continue the BoltJam project

Read this file, then **`MEMORY.md`**, **`PRODUCT_UPGRADE.md`**, and the relevant doc in `docs/` before changing anything.

## Working folder

`C:\PlayStore_Game_1` (Windows). The web app root is `game/`; the native project is `android/`.

## What this project is

A first Android puzzle game for a beginner owner with an active Google Play Console account. The old Nutsprout project was retired on 15 Dec 2026. The new direction is **BoltJam: Color Screw Puzzle** (working title), following the new PRD in `docs/PRD.md`.

Current state: salvaged browser prototype (old rules: colour boxes, stars, 24 levels, demo ads) + fresh Capacitor 9 Android wrapper and CI. The new PRD mechanics are not implemented yet.

`MEMORY.md` is the source of truth for status, decisions, pending owner inputs and next steps.

## How to run and verify

```powershell
npm run serve      # http://127.0.0.1:4173/game/ (root redirects)
npm run check      # logic tests + solver validation of every shipped level
npm test
npm run validate
npm run levels:generate
npm run assets:android   # regenerate Android icons/splash from assets/ sources
```

- `npm run check` must pass before claiming gameplay/level changes work.
- Changes to levels go in `tools/generate-levels.mjs`; regenerate `game/js/levels.js`; never hand-edit generated levels.
- After changing web assets, run `npx cap sync android`.
- No local Android build is possible on this PC at present (no Java/Android SDK). Verify Android changes in GitHub Actions or Android Studio and say clearly when something is unverified.
- Before claiming a build works, actually run it. Do not call an AAB/APK "working" from a `cap sync` alone.

## Architecture

- `game/js/logic.js` — DOM-free rules, exposure checks, box allocation, DFS solver. Shared by game, tests and generator. Global `BoltJamLogic`.
- `game/js/levels.js` — generated levels (UMD). Global `BoltJamLevels`. Do not hand-edit.
- `game/js/app.js` — browser UI/controller, progress persistence, modals, sound, level flow. Global `BoltJamAds`.
- `game/js/ads.js` — demo/native ad bridge. Demo is the only active mode.
- `game/css/style.css` — fixed 720×1280 stage, scaled by JS.
- `game/index.html` — screens and modal root.
- `tools/` — server, tests, level validator/generator, asset source HTML.
- `android/` — Capacitor 9 project. App name BoltJam; placeholder applicationId `com.yourstudio.boltjam`.
- `.github/workflows/android-build.yml` — CI for debug APK and signed release AAB.

Keep the vanilla-JS approach unless the owner asks for a framework. Do not add a framework/build tool without a clear need.

## Rules that must not break

- Every level must remain solvable without ads from its starting resources; the solver must find a solution.
- A bolt is only tappable when no active higher plate covers it.
- A plate drops when its last bolt is removed.
- Boxes/toolboxes fill with three matching bolts, then clear and free their slot.
- The current prototype uses stars = 3/2/1 based on helpers; the new PRD replaces stars with coins/revive/etc. Do not mix old and new economy without updating the PRD and tests.
- Progress is local-only (`boltjam.progress.v1`); no accounts or network requirement for gameplay.
- Target audience 13+; do not add Families-only features without discussing.
- All visuals/sounds/names must be original.

## New PRD target (the direction, not yet implemented)

- Toolboxes (3 matching bolts complete) + five holding holes (dock) as the tension mechanism.
- Levels 1–3: two colours, one layer; 4–10: 3–4 colours, two layers; 11+: procedural, up to 6 colours, 100+ levels.
- +25 coins per level; daily reward; Undo / Extra Slot / Shuffle; revive clears 3 dock bolts; extra hole unlocks a 6th hole; 2× level coins; Remove Ads IAP placeholder later.
- Rewarded: extra hole, revive, booster refill, 2× coins; interstitial every 3 completed levels; bottom banner with 60 px safe zone.

The exact toolbox + five-hole rule still needs owner confirmation; see `PRODUCT_UPGRADE.md` section 7.

## Ads and publishing guardrails

- Current ads are **demo placeholders**. Never describe them as real monetization or real AdMob.
- Do not add live ad unit IDs or remove demo labels without explicit owner instruction.
- Real AdMob integration starts with test ads and UMP consent. The plugin is not installed yet; add `@capacitor-community/admob` 9.0.1 in Module 4.
- Grant rewarded credit only when the plugin confirms the reward was earned, not on dismiss/cancel.
- Do not sign in to Play Console/AdMob/Google accounts for the owner. Never request passwords, private keys or keystore files in chat.
- Do not click live ads or ask testers to do so. No fake installs, reviews or traffic.
- The applicationId is a placeholder. Confirm final name/package ID before any upload; package ID cannot change after first upload.
- Never commit the signing keystore or passwords. GitHub release secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
- Re-check official policy pages before submission; dated facts in `MEMORY.md` were checked 15 Dec 2026.

## Toolchain (checked 15 Dec 2026)

- Node 24+; this PC has 24.14.0.
- Capacitor 9.2.0; JDK 21; AGP 9.4.1; Gradle 9.8.2.
- Android compile/target SDK 37; minSdk 26.
- Android Studio 2026.1.4+ for local work.
- AdMob community plugin 9.0.1 matches Capacitor 9.

## Next work (default order)

1. Owner playtests; confirm final name/package ID and five-hole rule.
2. Push to GitHub, verify CI debug build, add signing secrets, verify release AAB.
3. Module 1: implement new PRD core rules/UI/solver/tests (browser mobile view first).
4. Module 2: procedural 100+ level generator with solver checks.
5. Module 3: coins/daily/boosters/revive/sound/haptics.
6. Module 4: AdMob test ads + UMP consent + privacy options; real device tests.
7. Module 5: share feature + Remove Ads placeholder.
8. Module 6: final store assets/listing, privacy hosting, data safety, closed testing, production.

## Updating memory

After a meaningful change, update the status/decisions/limits in `MEMORY.md` and any affected doc (PRD, upgrade plan, build doc). Tell the owner what is verified vs still draft.

## Communication style

The owner is learning and prefers clear, direct language (Hinglish or English). Explain jargon in one line. Give exact commands and next steps. Be honest about risk and earnings; never promise income. Do not bury the most important action at the end.
