# Project memory — PinGlass

> First file to read in any new session. Then read `PRODUCT_UPGRADE.md`, `docs/PRD.md`, and the relevant doc.

**Last updated:** 16 December 2026 (v2.0 difficulty/obstacles, persistent boosters, Coin Shop & win-streak; Prompts A–F complete; pre-release `preview-v1.0.0-economy` published)<br>
**Project folder:** `C:\PlayStore_Game_1`  
**Owner context:** Gurjeet Singh Gill (`gurjeetsinghgill8@gmail.com`, GitHub `gurjeetsinghgill8-web`) with an active Google Play Console personal account.

---

## 1. Current snapshot

| Item | Status |
|---|---|
| Product title | **PinGlass: Color Screw Puzzle** (Play Store unique name checked 15 Dec 2026) |
| Package ID | `com.gurjeetgill.pinglass` (`versionCode 1`, `versionName 1.0.0`) |
| Browser game | 120 regenerated solver-checked levels with 4+1 dock, trap-first colour bias, ice/mystery/key-lock/bomb obstacles, HARD every 5th + SUPER HARD every 10th, persistent Undo/Drill/Shuffle/Extra Hole boosters, Coin Shop, win streak, difficulty payouts, daily day-7 bonus, revive, 2× coins, demo ads + demo IAP store, **Challenge a Friend / Share**. Live demo: `https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/play/` |
| Physics | Offline Matter.js 0.20.0 in `game/js/vendor/matter.min.js` + `game/js/physics.js`: one-pin hinge swing, zero-pin gravity drop, plate/wall collisions, glass clink SFX; circle-vs-rounded-rect occlusion (`BOLT_OCCLUSION_RADIUS = 26`) |
| Economy / progress | `pinglass.progress.v2` (auto-migrates v1, with legacy `boltjam.progress.v2` fallback): persistent boosters `{undo:3, drill:2, shuffle:2, extraHole:1}`, 100 starter coins, `winStreak`, `removeAds`, daily ad-coin counter, starter kit on migration. IAP bridge: `game/js/store-iap.js` (demo store; native Play Billing hook not connected) |
| Difficulty / balance | 4-hole dock + 1 unlockable hole. **Audit correction:** against the generator/Prompt-Pack bands stored in `levels-report.json`: **32/120 in-band, 88/120 below, 0 above, 76/120 at 0% random-tap wins** (all 71–120 + 26 others). Against the **original PRD table** (stricter in most rows): **14/120 in-band, 106/120 below**; all L1–29 are in-band only under the relaxed generator bands, not the PRD. Every level remains solver-verified. Trap rule implemented only rejects both *initially open* boxes fillable from initially exposed bolts (0/117 L4+); 44/117 can complete two boxes sequentially from initially exposed bolts (Prompt Pack's stricter rule not met). |
| Tests / solver | **24/24 tests pass** (21 logic/physics + 3 IAP bridge); all **120/120** levels solver-validated and replayed; spacing test passes. Solver per-level cap raised to **30s** (L65/L96/L107 need up to ~140k nodes; old 8s cap was load-flaky). |
| Browser QA | **26/26** automated Chrome flows passed, exit 0 (shop/IAP, Drill, all obstacle types, bomb revive, coin/ad revive, progress migration, 4+1 dock). Drill flow now waits for the 290ms removal animation. |
| Android project | Capacitor 9.2.0, portrait, `com.gurjeetgill.pinglass`, `@capacitor-community/admob` 9.0.1 + `@capacitor/share` 9.0.2 synced |
| Android build | **Rebuilt 16 Dec 2026 for v2.0**: `pinglass-debug-v1.0.0.apk` (26,986,919 bytes, SHA-256 `8E39BD...B37D6`) and production-signed `pinglass-release-v1.0.0-signed.aab` (16,783,831 bytes, SHA-256 `1BC03C...0EBA6`, `jarsigner` verified with `CN=Gurjeet Singh Gill`). Embedded `logic.js`, `app.js` (Revive fix), `levels.js`, `store-iap.js`, native bundle hashes match the tested tree. Still versionCode 1 / versionName 1.0.0 and test AdMob IDs |
| Production keystore | `C:\Users\pc\AndroidKeys\pinglass-release.jks` (alias `pinglass`; credentials in `C:\Users\pc\AndroidKeys\KEYSTORE_BACKUP_INFO.txt`; outside repo) |
| GitHub release | **v2.0 preview (pre-release, 16 Dec 2026):** `preview-v1.0.0-economy` — debug APK + production-signed AAB. URL: `https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-economy`. The earlier `preview-v1.0.0-physics` remains for history and does not include v2 |
| Build toolchain | Portable JDK 21 and Android SDK in `C:\AndroidDev` (not committed) |
| AdMob | **Test units only** integrated: native bridge, test App ID, UMP consent flow, banner, rewarded, interstitial, privacy options. Switch to live IDs once AdMob app/units are created |
| GitHub & CI | Public repo `gurjeetsinghgill8-web/pinglass-puzzle` + 4 signing secrets + GitHub Pages (`store/site/` + play demo on `gh-pages`, updated for v2 on 16 Dec 2026, commit `5a07ef8`). **v2 committed/pushed to `main` (`28c2ec2`); v2 pre-release `preview-v1.0.0-economy` published.** GitHub Actions run **`49756793757`** (v2 main push) passed web tests + debug APK; signed-release job skipped as expected. Pages run `49756886500` succeeded. Deployed `/play/` passed **26/26** Chrome flows; deployed `app.js`, `levels.js`, `logic.js`, `store-iap.js` hashes match local. Tag-triggered signed-AAB workflow still unexercised. |
| Store assets | PinGlass icon (`512×512`), feature graphic (`1024×500`), adaptive icon, splash, and **8 v2 `1080×1920` screenshots** (home, HARD gameplay, obstacles, mid-game, win, dock-full, Shop, level select). Listing copy updated with difficulty/billing caveats. **`07-shop` shows the demo store** — regenerate after Play Billing is connected. |
| Privacy site | `store/site/` updated with developer name, email, live URL; deployed to GitHub Pages; `app-ads.txt` needs real AdMob publisher ID |

Local tools on 15 Dec 2026: Node `v24.14.0`, npm `11.9.0`, git `2.53.0`, Chrome and Edge installed. Portable JDK 21.0.13.1 at `C:\AndroidDev\jdk21\jdk-21.0.13.1+2`; Android SDK at `C:\AndroidDev\android-sdk` with platform tools 37.0.3, API platform `android-37.0` and build-tools 37.0.0 (AGP also pulled build-tools 36.0.0 automatically). Local environment helper: `C:\AndroidDev\env.ps1`.

---

## 2. Locked decisions / implementation choices

- Single polished screw/colour puzzle; no mini-hub in v1.0.
- Portrait puzzle, fixed 720 × 1280 stage, scaled to fit; HTML/CSS DOM rendering, not a canvas rewrite.
- Fresh project folder `C:\PlayStore_Game_1`; old Nutsprout identity retired.
- **Toolbox queue + 4+1 dock (v2.0; implemented, owner should review):**
  - Each level has an ordered queue of colour toolboxes; 2 open at a time; upcoming colours previewed.
  - Matching open toolbox gets the bolt; otherwise the bolt waits in the **4 active holding holes** (plus one locked 5th hole).
  - 3 matching bolts complete a toolbox; the next queue box opens; docked bolts auto-pull into a matching open box and can chain.
  - Dock full (**4/4**, or **5/5** after Extra Hole) = fail. Board clear = win; win wins ties if the last bolt fills the last hole.
  - **Extra Hole** unlocks the 5th hole once per attempt (inventory token, 120 coins or an optional ad).
  - **Revive** moves up to 3 docked bolts into their earliest unfinished matching toolboxes (same accounting as Drill; never discards them), then adds +5 moves to every active bomb; once per level; restores the pre-fail win streak and clears undo history. Audit fix: discarding these bolts previously made boxes impossible and allowed false wins; L3/L30 regressions now finish with all boxes at 3 and dock empty.
  - **Persistent boosters:** new players get Undo 3, Drill 2, Shuffle 2, Extra Hole 1 and 100 coins. Boosters NEVER reset per level; at 0 the player can spend coins or watch an ad (plus a Coin Shop link).
  - **Drill** removes any exposed bolt and sends it to the matching open/earliest unfinished toolbox, skipping the dock.
  - **Shuffle** re-colours remaining board bolts with the same multiset; only a solver-proven solvable arrangement is accepted.
  - Obstacles: Ice from L6, Mystery from L12, Key/Lock from L20, Bombs from L30 on hard/boss only (all 71+). Locked bolts need their key removed; bomb expiry fails the level; Revive adds +5 moves.
- **Coins / rewards:** normal win +25, HARD +50, SUPER HARD/boss +75, replay +10; +10 win-streak bonus at 3+ consecutive wins; 2× coins once per win via rewarded ad; failing or restarting resets the streak unless Revive is used. Daily rewards 10/15/20/25/30/40/50; day 7+ also grants +1 Drill and +1 Undo. Coin Shop bundles: +3 Undo 150, +2 Drill 180, +2 Shuffle 140, Starter Bundle (+2 each) 350. Free coin ad: +50, max 3/day.
- **IAP bridge:** `game/js/store-iap.js` exposes `PinGlassIAP` with `pinglass_remove_ads`, `pinglass_starter_pack`, `pinglass_coins_500`, `pinglass_coins_1500`. Web/demo mode shows a clear `DEMO STORE (Play Billing not connected yet)` confirmation; native mode **fails closed**: purchase/restore only succeed on explicit `verified: true` from the billing adapter (audit fix; `{ok:true}` alone is rejected and covered by tests). No billing plugin is installed yet, so native packs are unavailable. Reset progress preserves the Remove Forced Ads entitlement.
- **Fail / shop transition (audit fix):** the HUD shop trigger is disabled while not playing, and closing the Shop restores the fail modal if a failed attempt was waiting for it; fail-modal copy adapts to a 5-hole dock and a used Extra Hole.
- **Robustness (audit fixes):** corrupt `pinglass.progress.v2` falls back to a legacy save before defaulting; native AdMob init retries after a transient failure instead of poisoning the session; solver test/validator cap is 30s/level (was 8s and load-flaky); the Browser QA Drill flow waits for the bolt-exit animation.
- Interstitial: after every 3 wins, never on Levels 1–2, 90-second cooldown; skipped if the 2× rewarded ad was just used or Remove Forced Ads is owned. Never mid-level.
- Level curve (v2): 1–2 two colours/flat; 3–4 three colours; 5–8 four; 9–45 five; 46–120 six. Ice L6+, Mystery L12+, Locks L20+, Bombs L30+ (hard/boss only from 30–70, all from 71). 4+1 dock. Every 5th = HARD, every 10th = SUPER HARD. 120 levels. Trap-first colours; for id≥4 both open boxes cannot be filled from initially exposed bolts alone.
- Physics uses layered collision masks computed at board start: plates that overlap in the initial layout are treated as different depth planes and do not collide; non-overlapping plates and the board side walls do collide. Bolt heads are intentionally not physical obstacles, so the deterministic solver remains the single source of truth.
- Target audience 13+; no accounts, cloud save, analytics SDK, push notifications, timers or lives in v1.0.
- AdMob uses **Google test App ID and test ad unit IDs only**. Native bridge source: `src/native-admob.js`; bundle: `game/js/native-admob.bundle.js`; build via `npm run build:admob`. Init retries after a transient failure (audit fix), but real-device consent/banner/rewarded behaviour remains unverified.
- "Remove forced ads" is an IAP SKU in the Coin Shop (demo confirmation in web; native Play Billing not connected yet) and hides web banners / skips interstitials when owned. Rewarded ads stay optional. Share Score / Challenge a Friend is implemented (native Android share sheet + browser share/clipboard fallback).
- Android builds use local portable JDK/SDK for verification and GitHub Actions for the owner; no Play Console upload by the AI.
- Original art/names/sounds only. "BoltJam" is provisional; check Play Store and trademark before launch.

---

## 3. Current app facts

- Entry page: `game/index.html`.
- Rules + solver: `game/js/logic.js` (global `BoltJamLogic`).
  - `buildLevel`, `freshState`, `activeBoxes`, `nextBoxIndices`, `resolveState`, `failReasonFor`, `statusFor`, `applyMove`, `applyDrill`, `reviveState`, `solve`, `validateLevelData`, `circleIntersectsPlate`, `isMoveBlockedReason`, `getIceLeft`, `bombLimitFor`.
  - State: removed bit array, per-box counts, dock array, capacity, `iceLeft`, `moveCount`, `bombBonus`. State key includes all of those.
  - Occlusion uses `BOLT_OCCLUSION_RADIUS = 26` (23px bolt + 3px clearance), never the old centre-point test. Solver prioritises urgent bomb bolts.
- Level data: `game/js/levels.js` (version 2; **120 levels**; generated by `tools/generate-levels.mjs`; do not hand-edit). Each level has `difficulty` and obstacle fields (`ice`, `mystery`, `lockedBy`, `bombLimit`).
- UI: `game/js/app.js`; ads bridge: `game/js/ads.js`; IAP bridge: `game/js/store-iap.js`; physics: `game/js/physics.js` + `game/js/vendor/matter.min.js` (offline, no CDN).
- Plates and `.screw` buttons are siblings inside `#board`; plate z-index is `10 + 2*plateIndex`, bolt z-index is `10 + 2*plateIndex + 1`, so bolts stay fixed while their plate hinges.
- Progress key: **`pinglass.progress.v2`** (migrates `pinglass.progress.v1` / legacy `boltjam.progress.v2`); fields: unlocked, cleared, coins, dailyStreak, lastDailyClaim, sound, vibration, tutorialSeen, totalWins, winStreak, removeAds, boosters {undo, drill, shuffle, extraHole}, adCoinsDate, adCoinsCount.
- Dev server: `npm run serve` → `http://127.0.0.1:4173/game/`.
- Tests: `npm test`, `npm run validate`, `npm run check` (**24 tests + 120-level validation; ~20s in the final idle run**). `npm test`/`check` run `tools/logic.test.cjs` + `tools/store-iap.test.cjs`. `npm run qa:browser` runs the committed Chrome QA script (`tools/browser-qa.mjs`) while the local server is running (**26 flows**; captured exit 0).
- Level generation: `npm run levels:generate` (120 levels; the final v2 run took about **25 minutes** on this PC). 6 colours start at L46; all obstacles combine from L71. **Target-band deviation:** against generator/Prompt-Pack bands stored in the report: 32/120 in-band, 88/120 harder, 0 above, 76/120 zero random-tap wins (all 71–120 plus 26 others). Against the original PRD table: 14/120 in-band, 106/120 below. Every level is solver-verified. A zero-rate reservoir fallback is used only after in-band and positive-rate candidates fail.
- Native ad bridge: `src/native-admob.js` → `game/js/native-admob.bundle.js` with esbuild; package script `npm run build:admob`; index loads the bundle after ads.js and before app.js. Bridge supports `setAdsRemoved()` (hide banner/skip interstitials) for Remove Forced Ads and retries init after a transient failure.
- CSS/UI: game screen has toolbox row, NEXT row, board, **4+1 dock**, four boosters (Undo/Drill/Shuffle/Extra Hole), difficulty ribbon, streak pill, coin-pill Shop triggers, and reserved bottom banner area. Native banner height is applied through `--native-banner-height` and the viewport bottom; DOM demo banners are hidden in native builds via `.boltjam-native-ads` or `.ads-removed`.
- Android:
  - Capacitor 9.2.0, `android/` generated, portrait, package ID `com.gurjeetgill.pinglass`.
  - min/compile/target SDK 26/37/37; AGP 9.4.1, Gradle 9.8.2, JDK 21.
  - Version code 1, versionName 1.0.0 (needs a deliberate bump before any Play upload).
  - Launcher icon, adaptive icon, splash generated from `assets/` via @capawesome/capacitor-assets 5.0.1.
  - AdMob test App ID in `strings.xml` as `admob_app_id` and manifest meta-data; VIBRATE and INTERNET permissions.
  - Plugin `@capacitor-community/admob` 9.0.1 synced; `admob` test units are in `src/native-admob.js` only.
  - Signing: env vars `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` or `android/keystore.properties`; git-ignored.
  - Local build artifacts (v2, 16 Dec 2026): `android/app/build/outputs/apk/debug/app-debug.apk` (26,986,919 bytes; SHA-256 `8E39BD660DBD40B53BD4B6FA450A0EE7CED279EDBBC80FE90C072623413B37D6`) and `android/app/build/outputs/bundle/release/app-release.aab` (16,783,831 bytes; SHA-256 `1BC03C8C5FA9230114686B36BC03F8B2F99536B4E90B2823EF7A48EE5500EBA6`). Both embed the v2 web assets (hashes matched); debug APK is debug-signed, AAB is production-signed (`jarsigner` verified). Copies and hashes are in `builds/`.
- CI: `.github/workflows/android-build.yml` has a `Build native AdMob bridge` step before tests/cap sync. Run `49734481975` (pre-v2) and run **`49756793757`** (v2 main push, 16 Dec 2026) both passed web tests + the debug APK job; the v2 signed-release job was skipped as expected for a non-`v*` tag. The tag-triggered signed-AAB workflow has not been exercised.
- IAP: `game/js/store-iap.js` is loaded before `app.js`; the Shop modal reads its catalog. Native Play Billing is **not connected** — attach an adapter via `PinGlassIAP.setNativeHandlers({initialize, purchase, restore})` later; native purchases/restores only succeed on explicit `verified: true` (fail-closed, tested in `tools/store-iap.test.cjs`).

---

## 4. Implemented vs still missing (against the blueprint)

Done:

1. Two open toolboxes + queue + 4+1 dock + auto-fill + fail/win rules; trap-first colours; HARD/SUPER HARD levels.
2. 120 solver-checked levels with ice/mystery/key-lock/bomb obstacles, 6 colours from L46, 52px bolt spacing and 26px occlusion.
3. Persistent Undo/Drill/Shuffle/Extra Hole, Coin Shop bundles, free-coin ad, win streak, difficulty payouts, revive, daily day-7 bonus, 2× coins, haptics, sounds, confetti, tutorial hand, level select.
4. Android packaging, launcher/splash, local signed debug/release builds (production key), GitHub Actions workflow (main debug run passed on the pre-v2 commit).
5. AdMob test plugin/bridge with UMP consent flow, banner, interstitial, rewarded, privacy options; test IDs only; ads-removed bridge support.
6. Logic tests + solver validation + automated browser QA (**24 tests, 26 Chrome E2E flows**); README/PRD/memory updated.
7. Eight v2 1080×1920 store screenshots (home, HARD gameplay, obstacles, mid-game, win, dock-full, Shop, level select); listing copy and developer-site gallery updated.
8. Committed browser QA script and updated CI workflow steps.
9. **16 Dec 2026 physics/occlusion upgrade:** Matter.js offline physics, one-pin hinge swing, zero-pin fall/collisions, blocked-bolt shake/flash/clink/toast, 70px touch target, 52px minimum bolt spacing, all 120 levels regenerated, 15 unit tests + 12 browser QA flows passing, Android web assets synced, screenshots refreshed, debug APK + production-signed AAB rebuilt and attached to the `preview-v1.0.0-physics` GitHub pre-release, and `main` + `gh-pages` pushed.
10. **16 Dec 2026 v2.0 difficulty/economy build (Prompt F complete):** 4+1 dock; obstacle rules (`ice`, `mystery`, `lockedBy`, `bombLimit`) in logic/solver/generator; 120 regenerated levels; persistent starter kit and progress v2 migration; Coin Shop + demo IAP bridge (`store-iap.js`); Drill; win streak; day-7 bonus; fail/revive modals; HUD/level ribbons. Audit fixes: Revive credits docked bolts to toolboxes; IAP fails closed unless `verified: true`; fail-modal race/copy; reset keeps Remove Ads; corrupt-save fallback; native ad-init retry; solver gate 30s. Final gates: 24/24 tests, 120/120 levels, 26/26 Chrome flows (exit 0); 8 screenshots regenerated; debug APK + production-signed AAB rebuilt and verified; `main`, `gh-pages` and pre-release `preview-v1.0.0-economy` updated (Prompt F).

Still missing:

1. Confirm final game name and version strategy. Package ID `com.gurjeetgill.pinglass` is set; versionCode 1 / versionName 1.0.0 must be deliberately bumped before any Play upload.
2. Play Console setup/closed test, plus exercising the tag-triggered signed-AAB GitHub Actions workflow.
3. Real-device test of the Android app, physics performance, native test ads, UMP privacy form, banner safe-area/edge-to-edge behaviour, and offline behaviour.
4. Review the v2 screenshots/listing copy and finalize the icon/feature graphic; regenerate `07-shop` after billing is connected.
5. Finalize `app-ads.txt` with a real AdMob publisher ID; complete Data Safety and content rating.
6. Higher-level difficulty tuning / human playtest. Against generator/Prompt-Pack bands: 88/120 below, 76/120 at 0% random-tap wins (all L71–120 + 26 others); against the PRD table: 106/120 below. The implemented trap rule is narrower than the Prompt Pack wording (44/117 can complete two boxes sequentially from initially exposed bolts). Decide whether to ease boxes/obstacles or regenerate against the PRD bands.
7. Connect real native Play Billing (e.g. `@capgo/native-purchases`) via `PinGlassIAP.setNativeHandlers` and test purchase/restore; current native packs are unavailable and the bridge is fail-closed.
8. Real AdMob account/IDs and switching from test units only **after** owner approval, device testing, privacy/data-safety completion.
9. Final production `.aab` uploaded to Play. Current AAB is production-signed but uses test ads and `versionCode 1`; it is a pre-release QA build.
10. Known economy/UX risks to decide on: replay wins currently increment the win streak and can earn the +10 streak bonus (L1 replay gives 20, or 40 with 2×); Pause→Quit does not reset the win streak; local calendar dates allow device-clock manipulation of daily/ad-coin limits; touch hit areas (70px) overlap 52px bolt spacing.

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
7. Owner review of the 4+1 dock rule and the difficulty target: decide whether to ease boxes/obstacles, regenerate against the PRD bands (currently 14–32/120 in-band depending on band definition; 76/120 at 0% random-tap wins), or accept the harder curve after human playtest.
8. Human playtest feedback and final visual direction.
9. Decide whether to connect real Play Billing and confirm SKU/pricing setup for Remove Forced Ads, Starter Rescue Pack, 500 Coins and 1,500 Coins (currently demo only).
10. Decide whether to keep the current replay/streak and quit behaviour or tighten them (see Limitations).

---

## 7. Next actions, in order

1. Owner: install the rebuilt v2 debug APK from `preview-v1.0.0-economy` on a real phone and review difficulty, obstacles, boosters, Coin Shop, 4+1 dock, and the Revive flow.
2. Confirm final name and bump `versionCode`/`versionName` deliberately; regenerate release artifacts.
3. Real-device check of test ads, UMP consent/privacy options, banner safe area, offline behaviour, and `setAdsRemoved`.
4. Review v2 screenshots/listing copy and finalize icon/feature art; complete Data Safety and real `app-ads.txt`.
5. Decide difficulty: accept, ease boxes/obstacles, or regenerate against the PRD bands; human-playtest the 0% late-game plateau and mystery/4-dock information gap.
6. Exercise the tag-triggered signed-AAB GitHub Actions workflow after the version bump; confirm CI matches the local release AAB.
7. Closed testing (12 testers × 14 days if required); production access; staged rollout.
8. After owner approval and device testing only: connect native Play Billing, replace test App ID/ad unit IDs with owner live IDs, regenerate the Shop screenshot, and do the final production build.

---

## 8. Guardrails

- Do not claim an APK/AAB, device test, Play upload, live AdMob or earnings unless actually verified.
- The current pre-release AAB is production-signed but uses Google **test** AdMob IDs and versionCode 1; do not upload it as a production release.
- Do not sign in to the owner's Google/GitHub/payment accounts or handle passwords/keystore contents in chat.
- Do not add live ad IDs or remove demo labels from the web/demo build without explicit owner instruction; start with test IDs.
- Rewarded reward only after plugin-confirmed reward, never on dismiss/cancel.
- Never grant IAP coins/boosters/remove-ads without an explicit `verified: true` purchase/restore result; the bridge fails closed. Web demo purchases must stay clearly labelled as demo.
- Revive must never discard docked bolts: every removed bolt stays accounted for in a box or the dock. A win must not be awarded with an unfinished toolbox; new rule/revive changes need the colour-accounting regression checks.
- Keep the 30s solver budget and the QA animation wait; do not reintroduce tight wall-clock checks that make release gates flaky.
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
- Store screenshots/listing are v2 now, but `07-shop` visibly shows the demo store; regenerate it after billing is connected. Screenshots are raw app captures, not final ASO art.
- Difficulty is not human-playtested. Against generator bands 88/120 are below and 76/120 at 0% random-tap wins (all L71–120 + 26 others); against the PRD table 106/120 are below. Trap bias is soft and the Prompt Pack's two-box trap rule is not met (44/117 sequential). Solver guarantees a no-ad solution but not fun/readability. Mystery bolts are visible to the solver but not to the player, and 70px touch targets overlap 52px-spaced bolts — test first on a phone.
- Native Play Billing is not connected: the Shop's real-money packs are demo-only on web and unavailable on native; `PinGlassIAP.setNativeHandlers` must be wired to a verified billing plugin before shipping IAP. The native bridge now requires explicit `verified: true`.
- Replay wins increment the win streak and earn the +10 streak bonus (L1 replay yields 20, or 40 with 2×); Pause→Quit does not reset the streak; daily/ad-coin limits use local calendar dates. Decide whether to tighten these before monetisation.
- Plate physics is visual/tactile only: overlapping plates at spawn never collide, bolt heads are not obstacles, and the deterministic solver (not the physics engine) still guarantees solvability. Real-device performance/feel is not yet verified.
- GitHub Actions debug workflow passed on the pre-v2 commit; the v2 tag-triggered signed-release workflow and GitHub-hosted browser QA are not exercised by CI. The v2 build and pre-release were produced locally.
- The 16 Dec builds use the production keystore and the placeholders for live ads remain: Google test AdMob IDs only; versionCode 1.
- Edge-to-edge/safe area/native banner height handling needs a real-device check.
- Progress is local to the browser/app install; uninstalling/clearing storage erases it (v2 save corruption now falls back to a legacy save, not a cloud backup).
- Privacy/data-safety templates are drafts and not legal advice; `app-ads.txt` still uses a placeholder publisher ID.

---

## 10. Changelog

- **15 Dec 2026 (first pass)** — Audited and retired old Nutsprout. Created `C:\PlayStore_Game_1`, ported reusable code/tools/privacy drafts, deleted old product docs/branding and old folder. Wrote upgrade plan/PRD/build docs. Added Capacitor 9 Android project, icon/splash, signing hooks, CI workflow, initial git commit. Tests passed on the old 24-level prototype.
- **15 Dec 2026 (continued autonomous implementation)** — Implemented new PRD rules and UI: 2 open toolboxes, queue preview, 5-hole dock + locked 6th slot, auto-fill, win/fail, 120 generated levels, coins, daily streak, undo/shuffle boosters, revive, extra hole, 2× coins, confetti, haptics, tutorial hand and level select. Replaced tests (11 passing) and solver validation (120/120). Downloaded portable JDK 21 + Android SDK to `C:\AndroidDev`, generated a test keystore and verified `assembleDebug` + `bundleRelease` successfully. Added AdMob 9.0.1, test App ID/ad units, UMP consent, banner/rewarded/interstitial/privacy bridge, esbuild script and CI build step. Browser QA flows passed. Local git commits updated for the later work; no remote yet.
- **16 Dec 2026 (realism and physics upgrade)** — Replaced centre-point occlusion with exact circle-vs-rounded-rect occlusion (`BOLT_OCCLUSION_RADIUS = 26`) in runtime/solver/generator. Added pinned offline Matter.js 0.20.0 (`game/js/vendor/matter.min.js`), `game/js/physics.js`, 1-pin hinge/0-pin gravity plates, collision filtering, wall collisions and collision SFX. Board DOM now places bolts as siblings of plates with correct z-order; covered bolts stay tappable and give shake + blocking plate flash + clink + toast; 70px touch targets. Regenerated 120 levels with 52px minimum bolt spacing and solver verification (all 71–120 have non-zero random-play rates). `npm run check` 15/15; `npm run qa:browser` 12/12; `npm run android:sync` completed; debug APK and production-signed AAB rebuilt on 16 Dec 2026 and archives verified to contain the new assets.
- **16 Dec 2026 (release finish)** — Added a live hinge browser test (12th flow), regenerated screenshots, pushed `24b159b` to `main`, updated and pushed `gh-pages` (`7f310db`) with the physics demo, and published the `preview-v1.0.0-physics` pre-release with the debug APK + signed AAB and verified direct download links. GitHub Actions run `49734481975` passed web tests and the debug APK job; the GitHub Pages deployment succeeded and the deployed play demo passed all 12 browser flows. Docs, store listing drafts, and build hashes updated.
- **16 Dec 2026 (v2.0 difficulty, obstacles, boosters & Coin Shop — Prompts A–E)** — Implemented 4+1 dock balance (`DOCK_CAPACITY 4`, `MAX_DOCK_CAPACITY 5`), ice/mystery/key-lock/bomb rules in logic/solver, `applyDrill`, `reviveState`, `isMoveBlockedReason`, `failReasonFor`; added 4 obstacle unit tests and solver bomb prioritisation. Rebuilt the trap-first generator with 8–12 boxes, HARD/SUPER HARD tags, obstacle counts, 52px spacing and a pre-solver random-band filter + reservoir fallback; regenerated all 120 levels in ~25 min. 19/19 logic tests and 120/120 solver validation pass. Added persistent booster inventory, progress v2 migration, Coin Shop, win streak, difficulty payouts, Drill, day-7 bonus, practice of coin/ad refill choices, IAP demo bridge (`store-iap.js`), 4+1 dock/obstacle UI, mystery reveal, bomb fail/revive, ads-removed support in the native bridge. Added comprehensive Chrome QA: **26/26 flows pass** (shop/IAP, Drill, all obstacle interactions, bomb revive, coin-paid vs ad-paid revive, progress migration, 4+1 dock). `npm run android:sync` completed. **Random-win target deviation:** 32/120 in-band, 88/120 below target, 76/120 zero random-tap wins (all 71–120) — still 100% solver-solvable.
- **16 Dec 2026 (Prompt F — audit, fix, rebuild & release)** — Independent runtime and level audits found and fixed: (1) **Blocker** — Revive discarded up to 3 docked bolts, making boxes impossible and allowing false wins; `reviveState` now credits them to their earliest unfinished matching toolboxes and calls `resolveState`; L3/L30 repros end with all boxes at 3 and dock empty; two new unit tests. (2) **High** — `store-iap.js` treated missing `verified` as success; purchase/restore now fail closed unless `verified === true`, with 3 new bridge tests. (3) **High** — 8s solver cap flaked under load (L65/L96/L107); cap raised to 30s and node limit to 1M; test/validator now require exactly 120 levels. (4) **Medium** — HUD shop could swallow the fail modal during the 480ms transition; HUD shop disabled outside play and closing the shop restores the fail modal; fail copy adapts to 5-hole/used Extra Hole. (5) **Low** — reset keeps Remove Ads; corrupt v2 save falls back to v1; native AdMob init retries after transient failure. **Audit corrections recorded:** the report's bands are the relaxed generator/Prompt-Pack bands (32/88/76), not the PRD table (14/106); the two-box trap rule and "decoys on top" are not literally implemented (44/117 sequential). QA Drill test now waits for the removal animation; `npm run qa:browser` 26/26 exit 0. Final gates: **24/24 tests**, 120/120 solver validation, 8 v2 screenshots, final debug APK 26,986,919 bytes + production-signed AAB 16,783,831 bytes rebuilt and verified (assets matched, `jarsigner` verified), pushed `main` (`28c2ec2`), deployed `gh-pages` site + `/play/` (`5a07ef8`), published pre-release **`preview-v1.0.0-economy`** with both binaries. Remote verification: release assets downloaded and SHA-256 checked; deployed `/play/` passed 26/26 Chrome flows; deployed JS hashes match local; CI run `49756793757` passed web tests + debug APK; Pages run `49756886500` succeeded.
