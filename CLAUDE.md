# CLAUDE.md — how to continue the PinGlass project

Read this file, then **`MEMORY.md`** (source of truth), **`README.md`**, and the relevant doc (`docs/DIFFICULTY_AND_ECONOMY_PRD.md` for v2 rules, `docs/BUILD_AND_RELEASE.md` for builds).

## Working folder

`C:\PlayStore_Game_1` (Windows). The web app root is `game/`; the Capacitor project is `android/`; the AdMob bridge source is `src/native-admob.js`.

## What this project is

**PinGlass: Color Screw Puzzle** (`com.gurjeetgill.pinglass`), a casual glass-plate screw/colour puzzle for Android. A first game for a beginner owner with an active Google Play Console personal account. The old Nutsprout project was retired on 15 Dec 2026.

Current state (16 Dec 2026): **v2.0** is implemented, audited and released as pre-release **`preview-v1.0.0-economy`** — 4+1 dock, 120 solver-checked levels, ice/mystery/key-lock/bomb obstacles, HARD/SUPER HARD levels, persistent Undo/Drill/Shuffle/Extra Hole, Coin Shop/demo IAP, win streak, offline Matter.js physics, AdMob test bridge. Version is still `versionCode 1` / `versionName 1.0.0`; ads are Google **test** units; Play Billing is **not connected**; no real-device test yet.

## How to run and verify

```powershell
npm run serve          # http://127.0.0.1:4173/game/
npm run check          # 24 tests + solver validation of all 120 levels (solver cap 30s/level)
npm test               # 21 logic/physics + 3 IAP bridge tests
npm run validate       # 120 levels only
npm run qa:browser     # 26 Chrome E2E flows; run `npm run serve` in another terminal first
npm run levels:generate
npm run build:admob    # src/native-admob.js -> game/js/native-admob.bundle.js
npm run android:sync   # builds ad bridge + cap sync android
npm run assets:screenshots # 8 v2 screenshots; server must be running
```

- The Drill QA flow waits for the 290ms removal animation; do not replace it with a tight fixed sleep.
- The solver test/validator allows 30s per level because L65/L96/L107 need up to ~140k nodes; an 8s cap was flaky under load.
- Chrome QA uses the committed `tools/browser-qa.mjs` (puppeteer-core + local Chrome). Do not rely only on logic tests after UI changes.

Local Android toolchain (outside the repo): load `C:\AndroidDev\env.ps1` (JDK 21 + SDK). Signing env vars come from `C:\Users\pc\AndroidKeys\KEYSTORE_BACKUP_INFO.txt`; never print or commit them.

- After changing web assets, run `npm run android:sync`; after changing `src/native-admob.js`, run `npm run build:admob` and sync.
- Never hand-edit `game/js/levels.js`; edit `tools/generate-levels.mjs` and regenerate.
- Run `npm run check` and `npm run qa:browser` before claiming a rule/UI change works.
- Real-device tests, Play Billing, live ads and the tag-triggered CI path are still not done; say so clearly.

## Architecture

- `game/js/logic.js` — DOM-free rules, toolbox queue, 4+1 dock, obstacles, exposure, solver/validator, Revive, Drill. Global `BoltJamLogic`.
- `game/js/levels.js` — generated version-2 levels (120); global `BoltJamLevels`.
- `game/js/app.js` — screens, modals, progress v2, coins, daily, boosters, Shop/IAP, revive, ads, physics-UI sync.
- `game/js/ads.js` — demo/native ad bridge; demo placeholders on web, native handlers from the bundled bridge.
- `game/js/store-iap.js` — `PinGlassIAP` catalog and fail-closed purchase/restore bridge.
- `game/js/native-admob.bundle.js` — built by esbuild from `src/native-admob.js`; test ads in native only.
- `game/js/physics.js` + `game/js/vendor/matter.min.js` — offline Matter.js plate physics (visual/tactile).
- `game/css/style.css`, `game/index.html` — fixed 720×1280 stage and v2 UI.
- `tools/` — server, tests, generator, validator, screenshots, browser QA.
- `android/` — Capacitor 9 project; app name PinGlass; package `com.gurjeetgill.pinglass`.
- `.github/workflows/android-build.yml` — CI for debug APK and signed release AAB (tag `v*` triggers release).
- `assets/` — brand assets and 8 v2 1080×1920 screenshots; `store/` — listing draft and GitHub Pages site; `builds/` — local binary copies + hashes.

## Rules that must not break

- Exposed-only tapping: a bolt is tappable only when uncovered by higher plates, thawed (ice) and unlocked (key removed). A plate falls when its last bolt is removed.
- Toolbox queue: 2 open boxes; 3 matching bolts complete a box; completed boxes stay in the queue and the next box opens; docked matching bolts auto-fill and can chain. Drill may pre-fill an earliest unfinished box out of order.
- Default dock is **4 active holes + 1 locked fifth**; Extra Hole raises capacity to 5 once per attempt. Dock full = fail; board clear = win (win wins ties). With valid level counts, a cleared board always has every box at 3 and the dock empty — keep that invariant.
- **Revive moves up to 3 docked bolts into their earliest unfinished matching toolboxes (never discards them) and adds +5 moves to every active bomb; once per level; restores the pre-fail streak and clears undo history.** Discarding docked bolts previously caused false wins/unwinnable attempts; regression tests cover L3 and a custom fixture.
- Boosters are **persistent** (not reset per level): starter kit `{undo:3, drill:2, shuffle:2, extraHole:1}` and 100 coins. At 0, offer coins, an ad, or the Shop. Undo restores the extra-hole capacity and ice/bomb state.
- Obstacles: ice must be thawed (ice:2/3), mystery shows `?` until uncovered, locked bolts need their key, bombs fail at their move limit (Revive adds +5). All level counts/obstacles are validated.
- **IAP MUST fail closed:** only an explicit `verified: true` purchase/restore from the native billing adapter may grant items. Demo purchases are clearly labelled and require confirmation. Play Billing is not connected yet.
- Rewarded credit only on the plugin-confirmed earned result, never on dismiss/cancel. Ads must never block a no-ad solution.
- Progress key is `pinglass.progress.v2` (migrates v1/legacy); local only. Reset preserves the Remove Forced Ads entitlement; corrupt v2 falls back to legacy.
- The HUD shop trigger is disabled while not playing, and closing the Shop restores a waiting fail modal.
- Target audience 13+; all art/names/sounds original; no accounts, no analytics SDK.

## Level data/generator

- `tools/generate-levels.mjs` targets 120 levels (`LEVEL_COUNT` can limit a test run). Every colour's bolt count is a multiple of 3 and matches `boxQueue`; `validateLevelData` checks it.
- Current curve: L1–2 2 colours; L3–4 3; L5–8 4; L9–45 5; L46–120 6. Ice L6+, mystery L12+, locks L20+, bombs L30+ (hard/boss only 30–70, all 71+), all four from L71. HARD every 5th, SUPER HARD (boss) every 10th. 52px bolt spacing, 26px occlusion.
- **Difficulty caveat:** against the generator/Prompt-Pack bands stored in the report, 32/120 are in-band, 88/120 below, 76/120 at 0% random-tap wins; against the original PRD table, 14/120 in-band, 106/120 below. The trap rejection only covers both initially open boxes (44/117 can complete two boxes sequentially from initially exposed bolts). Every level has a solver-proven no-ad path, but human playtesting is needed before treating difficulty as final.

## Ads and publishing guardrails

- Current ads are Google **test** units in the native bridge and labelled DEMO placeholders on web. Do not add live IDs or remove demo labels without explicit owner instruction.
- Native bridge retries init after transient failure; UMP consent/banner/privacy-options behaviour is compiled but not device-tested.
- Do not sign in to Play Console/AdMob/Google accounts for the owner. Never request or print passwords/private keys.
- Never commit signing keys/passwords. The release AAB uses the production keystore outside the repo; it still uses test ads and `versionCode 1` — **do not upload to Play Production**.
- Bump `versionCode`/`versionName` deliberately before any Play upload.
- `app-ads.txt` still has a placeholder publisher ID. Ads must remain optional; no earnings exist.

## Toolchain (checked 15–16 Dec 2026)

- Node 24+ (this PC 24.14.0); Capacitor 9.2.0; AdMob plugin 9.0.1; JDK 21; AGP 9.4.1; Gradle 9.8.2.
- Android compile/target SDK 37; minSdk 26.
- GitHub Actions debug workflow passed on the pre-v2 commit; tag-triggered release workflow and GitHub-hosted QA are unexercised.
- Local releases built with `assembleDebug bundleRelease` using `C:\AndroidDev` and the production keystore.

## Next work (default order)

1. Owner installs the v2 debug APK and reviews difficulty, obstacles, boosters, Coin Shop, 4+1 dock and Revive on a real phone.
2. Real-device test of test ads, UMP consent/privacy options, banner safe area, offline behaviour and `setAdsRemoved`.
3. Decide difficulty: accept, ease/regenerate, or rebalance after playtest; fix replay/streak and quit-abandon edge cases if desired.
4. Confirm final name and bump version; exercise the tag-triggered signed-AAB CI workflow.
5. Connect Play Billing (verified adapter), test purchase/restore, then regenerate the Shop screenshot and enable real-money packs.
6. Replace test AdMob IDs with live IDs only after approval/device testing; update `app-ads.txt`, Data Safety, content rating.
7. Closed testing (12 testers × 14 days if required) → production access → staged rollout.

## Updating memory

After a meaningful change, update `MEMORY.md` and affected docs. Tell the owner what is verified vs still draft/unverified.

## Communication style

The owner is learning and prefers clear, direct language (Hinglish or English). Explain jargon in one line. Give exact commands and next steps. Be honest about risk and earnings; never promise income. Do not bury the most important action at the end.
