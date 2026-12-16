# Project memory — PinGlass

> First file to read in any new session. Then read `PRODUCT_UPGRADE.md`, `docs/PRD.md`, and the relevant doc.

**Last updated:** 16 December 2026 (offline plate physics, full-circle bolt occlusion, regenerated 120-level set)<br>
**Project folder:** `C:\PlayStore_Game_1`  
**Owner context:** Gurjeet Singh Gill (`gurjeetsinghgill8@gmail.com`, GitHub `gurjeetsinghgill8-web`) with an active Google Play Console personal account.

---

## 1. Current snapshot

| Item | Status |
|---|---|
| Product title | **PinGlass: Color Screw Puzzle** (Play Store unique name checked 15 Dec 2026) |
| Package ID | `com.gurjeetgill.pinglass` (`versionCode 1`, `versionName 1.0.0`) |
| Browser game | 120 regenerated solver-checked levels (71–120 difficulty tuned; 52px minimum bolt spacing), two open toolboxes, queue preview, 5-hole dock, revive, extra hole, undo, shuffle, coins, daily reward, 2× coins, **Challenge a Friend / Share**, demo ads |
| Physics | Offline Matter.js 0.20.0 in `game/js/vendor/matter.min.js` + `game/js/physics.js`: one-pin hinge swing, zero-pin gravity drop, plate/wall collisions, glass clink SFX; circle-vs-rounded-rect occlusion (`BOLT_OCCLUSION_RADIUS = 26`) |
| Tests / solver | Logic + physics tests **15/15 pass**; all **120/120** levels solver-validated; spacing test passes |
| Browser QA | **12/12** automated Chrome flows passed (including covered-bolt blocked feedback and the live hinge-swing check) |
| Android project | Capacitor 9.2.0, portrait, `com.gurjeetgill.pinglass`, `@capacitor-community/admob` 9.0.1 + `@capacitor/share` 9.0.2 synced |
| Android build | **Rebuilt 16 Dec 2026 (physics update)**: `pinglass-debug-v1.0.0.apk` (26,895,941 bytes) and production-signed `pinglass-release-v1.0.0-signed.aab` (16,761,517 bytes, `jarsigner` verified with `CN=Gurjeet Singh Gill`). Both archives contain the new physics/levels assets; AAB still uses Google **test** AdMob IDs |
| Production keystore | `C:\Users\pc\AndroidKeys\pinglass-release.jks` (alias `pinglass`; credentials in `C:\Users\pc\AndroidKeys\KEYSTORE_BACKUP_INFO.txt`; outside repo) |
| GitHub release | **Physics preview (pre-release):** `preview-v1.0.0-physics` — debug APK + production-signed AAB, tag commit `24b159b`. URL: `https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-physics` |
| Build toolchain | Portable JDK 21 and Android SDK in `C:\AndroidDev` (not committed) |
| AdMob | **Test units only** integrated: native bridge, test App ID, UMP consent flow, banner, rewarded, interstitial, privacy options. Switch to live IDs once AdMob app/units are created |
| GitHub & CI | Public repo `gurjeetsinghgill8-web/pinglass-puzzle` + 4 signing secrets + GitHub Pages (`store/site/` + play demo on `gh-pages`, updated 16 Dec 2026) |
| Store assets | PinGlass icon (`512×512`), feature graphic (`1024×500`), adaptive icon, splash, and 6 regenerated `1080×1920` screenshots (16 Dec 2026) |
| Privacy site | `store/site/` updated with developer name, email, live URL; deployed to GitHub Pages; `app-ads.txt` needs real AdMob publisher ID |

Local tools on 15 Dec 2026: Node `v24.14.0`, npm `11.9.0`, git `2.53.0`, Chrome and Edge installed. Portable JDK 21.0.13.1 at `C:\AndroidDev\jdk21\jdk-21.0.13.1+2`; Android SDK at `C:\AndroidDev\android-sdk` with platform tools 37.0.3, API platform `android-37.0` and build-tools 37.0.0 (AGP also pulled build-tools 36.0.0 automatically). Local environment helper: `C:\AndroidDev\env.ps1`.

---

## 2. Locked decisions / implementation choices

- Single polished screw/colour puzzle; no mini-hub in v1.0.
- Portrait puzzle, fixed 720 × 1280 stage, scaled to fit; HTML/CSS DOM rendering, not a canvas rewrite.
- Fresh project folder `C:\PlayStore_Game_1`; old Nutsprout identity retired.
- **Toolbox queue + dock rule (implemented; owner should still review):**
  - Each level has an ordered queue of colour toolboxes.
  - 2 toolboxes open at a time; upcoming colours are previewed.
  - Matching open toolbox gets the bolt; otherwise the bolt goes to the 5-hole dock.
  - 3 matching bolts complete a toolbox; the next queue box opens.
  - Docked bolts of that colour jump automatically into an open matching toolbox; this can chain.
  - Dock full (5/5, or 6/6 after extra hole) = fail. Board clear = win; win wins ties if the last bolt fills the last hole.
  - Extra Hole (rewarded) gives a 6th hole once per level.
  - Revive (rewarded) clears 3 docked bolts once per level and clears undo history.
  - Undo and Shuffle each start with 1 free token per level; at 0 a rewarded ad grants +1 and it is used immediately.
  - Shuffle re-colours remaining board bolts with the same colour multiset; only a solver-proven solvable arrangement is accepted.
  - The blueprint's "Magnet/Clear" wording maps to the implemented **Shuffle** booster.
- Coins: +25 per win; daily streak rewards 10/15/20/25/30/40/50 (day 7+ stays 50); 2× coins once per win via rewarded ad.
- Interstitial: after every 3 wins, never on Levels 1–2, 90-second cooldown; skipped if the 2× rewarded ad was just used. Never mid-level.
- Level curve: 1–3 two colours/flat layer; 4–10 3–4 colours; 11–120 up to 6 colours; 120 levels. Hidden bolts come from plate overlap. No separate "locked screw" mechanic.
- Physics uses layered collision masks computed at board start: plates that overlap in the initial layout are treated as different depth planes and do not collide; non-overlapping plates and the board side walls do collide. Bolt heads are intentionally not physical obstacles, so the deterministic solver remains the single source of truth.
- Target audience 13+; no accounts, cloud save, analytics SDK, push notifications, timers or lives in v1.0.
- AdMob uses **Google test App ID and test ad unit IDs only**. Native bridge source: `src/native-admob.js`; bundle: `game/js/native-admob.bundle.js`; build via `npm run build:admob`.
- Remove Ads is only a "SOON" row in Settings. Share Score / Challenge a Friend is implemented (native Android share sheet + browser share/clipboard fallback).
- Android builds use local portable JDK/SDK for verification and GitHub Actions for the owner; no Play Console upload by the AI.
- Original art/names/sounds only. "BoltJam" is provisional; check Play Store and trademark before launch.

---

## 3. Current app facts

- Entry page: `game/index.html`.
- Rules + solver: `game/js/logic.js` (global `BoltJamLogic`).
  - `buildLevel`, `freshState`, `activeBoxes`, `nextBoxIndices`, `resolveState`, `statusFor`, `applyMove`, `solve`, `validateLevelData`, `circleIntersectsPlate`.
  - State: removed bit array, per-box counts, dock array, capacity. State key includes all of those.
  - Occlusion uses `BOLT_OCCLUSION_RADIUS = 26` (23px bolt + 3px clearance), never the old centre-point test.
- Level data: `game/js/levels.js` (version 2; **120 levels**; generated by `tools/generate-levels.mjs`; do not hand-edit).
- UI: `game/js/app.js`; ads bridge: `game/js/ads.js`; physics: `game/js/physics.js` + `game/js/vendor/matter.min.js` (offline, no CDN).
- Plates and `.screw` buttons are siblings inside `#board`; plate z-index is `10 + 2*plateIndex`, bolt z-index is `10 + 2*plateIndex + 1`, so bolts stay fixed while their plate hinges.
- Progress key: **`pinglass.progress.v1`** (legacy read fallback `boltjam.progress.v2`); fields: unlocked, cleared, coins, dailyStreak, lastDailyClaim, sound, vibration, tutorialSeen, totalWins.
- Dev server: `npm run serve` → `http://127.0.0.1:4173/game/`.
- Tests: `npm test`, `npm run validate`, `npm run check` (15 tests + 120-level validation, ~1–2s). `npm run qa:browser` runs the committed Chrome QA script (`tools/browser-qa.mjs`) while the local server is running.
- Level generation: `npm run levels:generate` (120 levels; after the 52px spacing + circle-coverage rules it took about 42 minutes on this PC). Generator plan: early levels easy, 6 colours from level 71; every level 71–120 has a non-zero random-play win rate and a solver-found solution.
- Native ad bridge: `src/native-admob.js` → `game/js/native-admob.bundle.js` with esbuild; package script `npm run build:admob`; index loads the bundle after ads.js and before app.js.
- CSS/UI: game screen has toolbox row, NEXT row, board, 5+1 dock, three boosters and reserved bottom banner area. Native banner height is applied through `--native-banner-height` and the viewport bottom; DOM demo banners are hidden in native builds via `.boltjam-native-ads`.
- Android:
  - Capacitor 9.2.0, `android/` generated, portrait, package ID `com.gurjeetgill.pinglass`.
  - min/compile/target SDK 26/37/37; AGP 9.4.1, Gradle 9.8.2, JDK 21.
  - Version code 1, versionName 1.0.0 (needs a deliberate bump before any Play upload).
  - Launcher icon, adaptive icon, splash generated from `assets/` via @capawesome/capacitor-assets 5.0.1.
  - AdMob test App ID in `strings.xml` as `admob_app_id` and manifest meta-data; VIBRATE and INTERNET permissions.
  - Plugin `@capacitor-community/admob` 9.0.1 synced; `admob` test units are in `src/native-admob.js` only.
  - Signing: env vars `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` or `android/keystore.properties`; git-ignored.
  - Local build artifacts: `android/app/build/outputs/apk/debug/app-debug.apk` (26,895,941 bytes) and `android/app/build/outputs/bundle/release/app-release.aab` (16,761,517 bytes). Both rebuilt 16 Dec 2026; release used the production keystore `C:\Users\pc\AndroidKeys\pinglass-release.jks` (alias `pinglass`). Convenience copies and SHA-256 values are in `builds/` (`builds/README.md` tracked; binaries git-ignored).
- CI: `.github/workflows/android-build.yml` now has a `Build native AdMob bridge` step before tests/cap sync. Run `49734481975` (main push, 16 Dec 2026) passed web tests and the debug APK job; the tag-triggered signed-AAB workflow has not been exercised.

---

## 4. Implemented vs still missing (against the blueprint)

Done:

1. Two open toolboxes + queue + 5-hole dock + auto-fill + fail/win rules.
2. 120 solver-checked levels following the colour/level-curve plan; 1-layer onboarding levels 1–3.
3. Coins, daily streak, 2× coins, revive, extra hole, undo, shuffle, haptics, sounds, confetti, tutorial hand, level select.
4. Android packaging, launcher/splash, local signed debug/release builds (production key), GitHub Actions workflow (main debug run passed).
5. AdMob test plugin/bridge with UMP consent flow, banner, interstitial, rewarded, privacy options; test IDs only.
6. Logic tests + solver validation + automated browser QA (12 flows); README/PRD/memory updated.
7. Six regenerated 1080×1920 store screenshots (16 Dec 2026); store listing draft; developer-site gallery.
8. Committed browser QA script and updated CI workflow steps.
9. **16 Dec 2026 physics/occlusion upgrade:** Matter.js offline physics, one-pin hinge swing, zero-pin fall/collisions, blocked-bolt shake/flash/clink/toast, 70px touch target, 52px minimum bolt spacing, all 120 levels regenerated, 15 unit tests + 12 browser QA flows passing, Android web assets synced, screenshots refreshed, debug APK + production-signed AAB rebuilt and attached to the `preview-v1.0.0-physics` GitHub pre-release, and `main` + `gh-pages` pushed.

Still missing:

1. Confirm final game name and version strategy. Package ID `com.gurjeetgill.pinglass` is set; versionCode 1 / versionName 1.0.0 must be deliberately bumped before any Play upload.
2. Play Console setup/closed test, plus exercising the tag-triggered signed-AAB GitHub Actions workflow.
3. Real-device test of the Android app, physics performance, native test ads, UMP privacy form, banner safe-area/edge-to-edge behaviour, and offline behaviour.
4. Final review/approval of the regenerated screenshots, listing copy, icon and feature graphic.
5. Finalize `app-ads.txt` with a real AdMob publisher ID; complete Data Safety and content rating.
6. Higher-level difficulty tuning / human playtest; random-win rates remain low in the 6-colour set.
7. Real AdMob account/IDs and switching from test units only **after** owner approval, device testing, privacy/data-safety completion.
8. Final production `.aab` uploaded to Play. Current AAB is production-signed but uses test ads and is a pre-release QA build.

---

## 5. Platform/policy facts checked 15 Dec 2026 (re-check before submission)

- Play registration: US$25 once.
- Personal accounts created after 13 Nov 2023 normally need 12 testers opted in for 14 continuous days before production access. Confirm account type/date.
- New apps/updates must target Android 16 / API 36+ from 31 Aug 2026; Capacitor 9 targets API 37.
- Capacitor 9 needs Node 24+; Android build needs JDK 21; local Android Studio 2026.1.4+.
- Capacitor 9 defaults: AGP 9.4.1, Gradle 9.8.2, minSdk 26, compile/target 37.
- AdMob plugin 9.0.1 uses Google Mobile Ads Next-Gen SDK and requires API 26+.
- Play listing assets: 512×512 icon, 1024×500 feature graphic, 2–8 phone screenshots; 4–6 recommended.
- AdMob payment threshold typically US$100 (local currency varies); complete payee/tax verification.
- Privacy policy, Data Safety, UMP consent (EEA/UK/Swiss) and app-ads.txt with a developer website are required before launch.
- Google test ad units:
  - App: `ca-app-pub-3940256099942544~3347511713`
  - Rewarded: `ca-app-pub-3940256099942544/5224354917`
  - Interstitial: `ca-app-pub-3940256099942544/1033173712`
  - Banner: `ca-app-pub-3940256099942544/6300978111`
- Sources checked: Google Play Help (closed testing, target API, policies), Capacitor 9 update guide, AdMob test-ads docs, Capacitor AdMob plugin docs.

---

## 6. Pending owner inputs

1. Confirm the final game name. Package ID `com.gurjeetgill.pinglass` is already configured and must not be changed after a Play upload.
2. Play Console account type and creation date.
3. Google Play developer display name and support email.
4. AdMob account/App ID and three live ad unit IDs (only when ready; never share passwords).
5. Confirm the GitHub Pages privacy-policy and developer website URLs for the Play listing; publish a real AdMob publisher ID in `app-ads.txt`.
6. Decide the version bump for the next Play upload (currently `versionCode 1`, `versionName 1.0.0`).
7. Owner review of the implemented toolbox/dock rule and whether the 6-colour late-game difficulty should be eased.
8. Human playtest feedback and final visual direction.

---

## 7. Next actions, in order

1. Owner: install the direct preview debug APK (<https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/download/preview-v1.0.0-physics/pinglass-debug-v1.0.0.apk>) on a real phone and review physics feel/performance, occlusion, rules, and difficulty.
2. Confirm final name and bump `versionCode`/`versionName` deliberately; then relock the Android build and regenerate release artifacts.
3. Real-device check of test ads, UMP consent/privacy options, banner safe area, and offline behaviour.
4. Review the regenerated store screenshots/listing copy and finalize icon/feature art; complete Data Safety and `app-ads.txt`.
5. Exercise the tag-triggered signed-AAB GitHub Actions workflow after the version bump; confirm CI matches the local release AAB.
6. Closed testing (12 testers × 14 days if required); production access; staged rollout.
7. After owner approval and device testing only: replace test App ID/ad unit IDs with owner live IDs and do the final production build.

---

## 8. Guardrails

- Do not claim an APK/AAB, device test, Play upload, live AdMob or earnings unless actually verified.
- The current pre-release AAB is production-signed but uses Google **test** AdMob IDs and versionCode 1; do not upload it as a production release.
- Do not sign in to the owner's Google/GitHub/payment accounts or handle passwords/keystore contents in chat.
- Do not add live ad IDs or remove demo labels from the web/demo build without explicit owner instruction; start with test IDs.
- Rewarded reward only after plugin-confirmed reward, never on dismiss/cancel.
- No clicking own ads, no tester ad clicks, no fake installs/reviews/traffic.
- No copied competitor art/names/levels/trade dress.
- Preserve offline play and no-account simplicity unless the owner approves a scope change.
- After rule/level changes run `npm test` and `npm run validate`; levels without a solver-found solution must not ship.
- Update this file and relevant docs when a decision or status changes.
- Clearly tell the owner what is verified vs. draft/placeholder.

---

## 9. Known limitations

- Native ad/UMP/banner behaviour is compiled but not tested on a real device.
- Final game name approval pending; package ID is set to `com.gurjeetgill.pinglass`.
- iOS not set up (Android only).
- Store screenshots were regenerated on 16 Dec 2026, but store listing copy/art are not final-approved.
- Difficulty is not human-playtested; level 71+ random-play win rates remain low (0.025–0.05 in the late set). Solver guarantees a no-ad solution but not fun/readability.
- Plate physics is visual/tactile only: overlapping plates at spawn never collide, bolt heads are not obstacles, and the deterministic solver (not the physics engine) still guarantees solvability. Real-device performance/feel is not yet verified.
- GitHub Actions debug workflow passed on 16 Dec 2026; the tag-triggered signed-release workflow and GitHub-hosted browser QA are not exercised by CI.
- The 16 Dec builds use the production keystore and the placeholders for live ads remain: Google test AdMob IDs only.
- Edge-to-edge/safe area/native banner height handling needs a real-device check.
- Progress is local to the browser/app install; uninstalling/clearing storage erases it.
- Privacy/data-safety templates contain placeholders and are not legal advice.

---

## 10. Changelog

- **15 Dec 2026 (first pass)** — Audited and retired old Nutsprout. Created `C:\PlayStore_Game_1`, ported reusable code/tools/privacy drafts, deleted old product docs/branding and old folder. Wrote upgrade plan/PRD/build docs. Added Capacitor 9 Android project, icon/splash, signing hooks, CI workflow, initial git commit. Tests passed on the old 24-level prototype.
- **15 Dec 2026 (continued autonomous implementation)** — Implemented new PRD rules and UI: 2 open toolboxes, queue preview, 5-hole dock + locked 6th slot, auto-fill, win/fail, 120 generated levels, coins, daily streak, undo/shuffle boosters, revive, extra hole, 2× coins, confetti, haptics, tutorial hand and level select. Replaced tests (11 passing) and solver validation (120/120). Downloaded portable JDK 21 + Android SDK to `C:\AndroidDev`, generated a test keystore and verified `assembleDebug` + `bundleRelease` successfully. Added AdMob 9.0.1, test App ID/ad units, UMP consent, banner/rewarded/interstitial/privacy bridge, esbuild script and CI build step. Browser QA flows passed. Local git commits updated for the later work; no remote yet.
- **16 Dec 2026 (realism and physics upgrade)** — Replaced centre-point occlusion with exact circle-vs-rounded-rect occlusion (`BOLT_OCCLUSION_RADIUS = 26`) in runtime/solver/generator. Added pinned offline Matter.js 0.20.0 (`game/js/vendor/matter.min.js`), `game/js/physics.js`, 1-pin hinge/0-pin gravity plates, collision filtering, wall collisions and collision SFX. Board DOM now places bolts as siblings of plates with correct z-order; covered bolts stay tappable and give shake + blocking plate flash + clink + toast; 70px touch targets. Regenerated 120 levels with 52px minimum bolt spacing and solver verification (all 71–120 have non-zero random-play rates). `npm run check` 15/15; `npm run qa:browser` 12/12; `npm run android:sync` completed; debug APK and production-signed AAB rebuilt on 16 Dec 2026 and archives verified to contain the new assets.
- **16 Dec 2026 (release finish)** — Added a live hinge browser test (12th flow), regenerated screenshots, pushed `24b159b` to `main`, updated and pushed `gh-pages` (`7f310db`) with the physics demo, and published the `preview-v1.0.0-physics` pre-release with the debug APK + signed AAB and verified direct download links. GitHub Actions run `49734481975` passed web tests and the debug APK job; the GitHub Pages deployment succeeded and the deployed play demo passed all 12 browser flows. Docs, store listing drafts, and build hashes updated.
