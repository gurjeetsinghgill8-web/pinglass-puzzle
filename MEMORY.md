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
| Build toolchain | Portable JDK 21 and Android SDK in `C:\AndroidDev` (not committed) |
| AdMob | **Test units only** integrated: native bridge, test App ID, UMP consent flow, banner, rewarded, interstitial, privacy options. Switch to live IDs once AdMob app/units are created |
| GitHub & CI | Public repo `gurjeetsinghgill8-web/pinglass-puzzle` + 4 signing secrets + GitHub Pages (`store/site/` on `gh-pages`) |
| Store assets | PinGlass icon (`512×512`), feature graphic (`1024×500`), adaptive icon, splash, and 6 new `1080×1920` screenshots |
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
- Remove Ads is only a "SOON" row in Settings. Share Score / Challenge a Friend is **not implemented yet**.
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
  - Capacitor 9.2.0, `android/` generated, portrait, placeholder package ID.
  - min/compile/target SDK 26/37/37; AGP 9.4.1, Gradle 9.8.2, JDK 21.
  - Version code 1, versionName 0.2.0 (needs a deliberate bump before Play upload).
  - Launcher icon, adaptive icon, splash generated from `assets/` via @capawesome/capacitor-assets 5.0.1.
  - AdMob test App ID in `strings.xml` as `admob_app_id` and manifest meta-data; VIBRATE and INTERNET permissions.
  - Plugin `@capacitor-community/admob` 9.0.1 synced; `admob` test units are in `src/native-admob.js` only.
  - Signing: env vars `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` or `android/keystore.properties`; git-ignored.
  - Local build artifacts: `android/app/build/outputs/apk/debug/app-debug.apk` (26,895,941 bytes) and `android/app/build/outputs/bundle/release/app-release.aab` (16,761,517 bytes). Both rebuilt 16 Dec 2026; release used the production keystore `C:\Users\pc\AndroidKeys\pinglass-release.jks` (alias `pinglass`). Convenience copies and SHA-256 values are in `builds/` (`builds/README.md` tracked; binaries git-ignored).
- CI: `.github/workflows/android-build.yml` now has a `Build native AdMob bridge` step before tests/cap sync. Workflow still unexecuted on GitHub.

---

## 4. Implemented vs still missing (against the blueprint)

Done:

1. Two open toolboxes + queue + 5-hole dock + auto-fill + fail/win rules.
2. 120 solver-checked levels following the colour/level-curve plan; 1-layer onboarding levels 1–3.
3. Coins, daily streak, 2× coins, revive, extra hole, undo, shuffle, haptics, sounds, confetti, tutorial hand, level select.
4. Android packaging, launcher/splash, local signed debug/release builds (test key), GitHub Actions workflow.
5. AdMob test plugin/bridge with UMP consent flow, banner, interstitial, rewarded, privacy options; test IDs only.
6. Logic tests + solver validation + automated browser QA (9 flows); README/PRD/memory updated.
7. Six new 1080×1920 store screenshots with captions; store listing draft; developer-site gallery.
8. Committed browser QA script and updated CI workflow steps.
9. **16 Dec 2026 physics/occlusion upgrade:** Matter.js offline physics, one-pin hinge swing, zero-pin fall/collisions, blocked-bolt shake/flash/clink/toast, 70px touch target, 52px minimum bolt spacing, all 120 levels regenerated, 15 unit tests + 12 browser QA flows passing, Android web assets synced.

Still missing:

1. Final game name and package ID.
2. Owner's production keystore + GitHub push + actual GitHub Actions run + Play Console setup/closed test.
3. Real-device test of the Android app, native test ads, UMP privacy form, banner safe-area/edge-to-edge behaviour, and performance.
4. Share Score / Challenge a Friend (Module 5 growth hook).
5. Final review of the generated gameplay/store screenshots and listing copy (drafts are in place).
6. Hosting privacy policy/site and finalizing app-ads.txt with a real AdMob publisher ID.
7. Higher-level difficulty tuning / human playtest; random-win rate drops sharply from level 71 (6 colours).
8. Real AdMob account/IDs and switching from test units only **after** owner approval, device testing, privacy/data-safety completion.
9. Final production `.aab` uploaded to Play. Current AAB is a test-key/placeholder-ID QA build and must not be uploaded.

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

1. Final game name and final package ID. Current `com.yourstudio.boltjam` is a placeholder and must not be uploaded.
2. Play Console account type and creation date.
3. Google Play developer display name and support email.
4. AdMob account/App ID and three live ad unit IDs (only when ready; never share passwords).
5. Public privacy-policy URL and developer website URL.
6. Production signing keystore creation + secure backup (owner must do it; never commit/send it in chat).
7. Owner review of the implemented toolbox/dock rule and whether the 6-colour late-game difficulty should be eased.
8. Human playtest feedback and final visual direction.

---

## 7. Next actions, in order

1. Owner: install the rebuilt debug APK on a real phone and review the physics/occlusion upgrade, rules, and difficulty. (APK/AAB in `builds/` are the 16 Dec 2026 physics build.)
2. Choose final name + package ID; regenerate/relock Android identity, versionCode/versionName.
3. Create a private GitHub repo; push; run debug workflow; add release signing secrets; run release workflow; confirm CI matches local build.
4. Real-device check of test ads, UMP consent/privacy options, banner safe area and offline behaviour.
5. Add Share Score / Challenge a Friend (if desired).
6. Review the generated store screenshots/listing drafts, update the privacy site, host it, and complete Data Safety/app-ads.txt.
7. Closed testing (12 testers × 14 days if required); production access; staged rollout.
8. After owner approval and testing only: replace test App ID/ad unit IDs with owner live IDs and do the final production build.

---

## 8. Guardrails

- Do not claim an APK/AAB, device test, Play upload, live AdMob or earnings unless actually verified.
- The release AAB on disk uses a test-only key and placeholder package ID. Do not upload it to Play.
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
- No final package ID/name; placeholder app ID.
- iOS not set up (Android only).
- Share Score/challenge not implemented.
- Store screenshots and a store listing draft exist, but are not final-approved art/copy.
- Difficulty is not human-playtested; level 71+ random-play win rates remain low (0.03–0.05 in the late set). Solver guarantees a no-ad solution but not fun/readability.
- Plate physics is visual/tactile only: overlapping plates at spawn never collide, bolt heads are not obstacles, and the deterministic solver (not the physics engine) still guarantees solvability.
- GitHub Actions workflow not yet executed on GitHub.
- The local builds verified on this PC used a test keystore. The production keystore does not exist yet.
- Edge-to-edge/safe area/native banner height handling needs a real-device check.
- Progress is local to the browser/app install; uninstalling/clearing storage erases it.
- Privacy/data-safety templates contain placeholders and are not legal advice.

---

## 10. Changelog

- **15 Dec 2026 (first pass)** — Audited and retired old Nutsprout. Created `C:\PlayStore_Game_1`, ported reusable code/tools/privacy drafts, deleted old product docs/branding and old folder. Wrote upgrade plan/PRD/build docs. Added Capacitor 9 Android project, icon/splash, signing hooks, CI workflow, initial git commit. Tests passed on the old 24-level prototype.
- **15 Dec 2026 (continued autonomous implementation)** — Implemented new PRD rules and UI: 2 open toolboxes, queue preview, 5-hole dock + locked 6th slot, auto-fill, win/fail, 120 generated levels, coins, daily streak, undo/shuffle boosters, revive, extra hole, 2× coins, confetti, haptics, tutorial hand and level select. Replaced tests (11 passing) and solver validation (120/120). Downloaded portable JDK 21 + Android SDK to `C:\AndroidDev`, generated a test keystore and verified `assembleDebug` + `bundleRelease` successfully. Added AdMob 9.0.1, test App ID/ad units, UMP consent, banner/rewarded/interstitial/privacy bridge, esbuild script and CI build step. Browser QA flows passed. Local git commits updated for the later work; no remote yet.
- **16 Dec 2026 (realism and physics upgrade)** — Replaced centre-point occlusion with exact circle-vs-rounded-rect occlusion (`BOLT_OCCLUSION_RADIUS = 26`) in runtime/solver/generator. Added pinned offline Matter.js 0.20.0 (`game/js/vendor/matter.min.js`), `game/js/physics.js`, 1-pin hinge/0-pin gravity plates, collision filtering, wall collisions and collision SFX. Board DOM now places bolts as siblings of plates with correct z-order; covered bolts stay tappable and give shake + blocking plate flash + clink + toast; 70px touch targets. Regenerated 120 levels with 52px minimum bolt spacing and solver verification (all 71–120 have non-zero random-play rates). `npm run check` 15/15; `npm run qa:browser` 12/12; `npm run android:sync` completed; debug APK and production-signed AAB rebuilt on 16 Dec 2026 and archives verified to contain the new assets.
