# Product Upgrade Plan — PlayStore Game #1

> **Historical document (v1 plan, 15 Dec 2026).** Several statuses below are superseded by the v2.0 difficulty/economy build (16 Dec 2026): the dock is now 4+1, boosters are persistent (Undo/Drill/Shuffle/Extra Hole), obstacles and HARD/SUPER HARD levels exist, the Coin Shop/demo IAP bridge and win streak are implemented, and the package ID is `com.gurjeetgill.pinglass`. See [`docs/DIFFICULTY_AND_ECONOMY_PRD.md`](docs/DIFFICULTY_AND_ECONOMY_PRD.md), [`README.md`](README.md) and [`MEMORY.md`](MEMORY.md) for the current verified state.

**Date:** 15 December 2026  
**New project folder:** `C:\PlayStore_Game_1`  
**Working title:** **BoltJam: Color Screw Puzzle** (placeholder until the Play Store name and package ID are finalised)  
**Status:** Upgrade largely implemented. Old project retired. The 120-level web game now follows the new PRD (toolbox queue, dock, boosters, coins, daily reward, revive, extra hole). Capacitor + AdMob test bridge are compiled; local debug APK and signed release AAB builds succeeded with a test-only keystore. Real-device testing, final identity, GitHub Actions execution and store release are still pending.

This file is the bridge between the retired **Nutsprout** prototype and the new product direction. The new direction is the 15 December 2026 blueprint supplied by the owner: **Bolt & Screw Jam** as Game #1, built with a lightweight web stack, wrapped with Capacitor, built in the cloud, and monetised with AdMob.

Read this file first, then [`docs/PRD.md`](docs/PRD.md), then [`MEMORY.md`](MEMORY.md).

---

## 1. Decision

1. The Nutsprout project is **retired as a product**. No new Nutsprout work should be done.
2. Only the parts that are still useful have been moved into this fresh project. Everything else from the old project was removed.
3. **BoltJam: Color Screw Puzzle** is the new working product. It is built in a clean project folder and follows the new blueprint.
4. The working game in this repository now implements the new PRD (120 solver-checked levels, new rules, boosters, coins, daily reward). The old salvaged prototype has been replaced, not just rebranded.
5. A debug APK and signed release AAB were built locally on this PC with a **test-only** keystore and the placeholder package ID. This proves the Android toolchain; it does not prove a real phone, the cloud workflow or a production signing key. Do not upload the current AAB to Play.

---

## 2. What was kept, deleted, and added

### Kept from the old project (only because it is still useful)

| Kept item | Why it is still useful | New-project action |
|---|---|---|
| Game rules engine and DFS solver (`game/js/logic.js`) | Proves every level is solvable; shared by game, tests and level generator | Renamed `BoltJamLogic`; rewritten for toolbox queue + dock rules |
| 24 generated levels and level generator (`game/js/levels.js`, `tools/generate-levels.mjs`) | Working, solver-validated content and a reusable generator | Replaced by a new generator and **120** solver-checked levels |
| Browser game shell, menus, modals, UI controller, CSS | Saves days of work on a testable mobile UI | Rebranded and upgraded to the new PRD toolbox/dock/booster UI |
| Test suite and level validator (`tools/logic.test.cjs`, `tools/validate-levels.mjs`) | Zero-cost safety net for rule and level changes | Kept and re-run after every change |
| Local static server and launcher (`tools/serve.mjs`, `START_GAME.bat`) | Instant browser testing on this PC | Kept, rebranded |
| Demo ad bridge (`game/js/ads.js`) | A safe placeholder that never requests a real ad | Kept for web/demo; native AdMob test bridge added alongside it |
| Privacy-policy site and data-safety worksheet drafts (`store/site/`, `store/data-safety-worksheet.md`) | Still-required store compliance material | Rebranded to BoltJam; placeholders must be completed before launch |
| `.gitignore` | Blocks signing files and build output from being committed | Kept |

### Deleted with the old project (not carried forward)

- The old `Nutsprout` folder itself, after the useful items above were copied.
- The old nine-document plan set (game options, old product spec, old build blueprint, old monetisation deep-dive, old launch checklist, old prompt pack, old growth plan, old privacy deep-dive, old QA plan). The new PRD and this file replace them.
- Old Nutsprout branding and namespaces (`NutsproutLogic`, `NutsproutLevels`, `NutsproutAds`, `nutsprout.progress.v1`).
- Old branded icon, feature graphic, screenshots, store listing drafts, sprout artwork and old menu logo name.
- Old copy and level-selection text that contradicted the new blueprint's economy or screen list.

### New in this upgrade

- Fresh project folder and clean structure.
- New [`docs/PRD.md`](docs/PRD.md) based on the new blueprint.
- New [`MEMORY.md`](MEMORY.md) and this upgrade file.
- Capacitor 9 Android project (`android/`), portrait configuration and app identity placeholders.
- GitHub Actions workflow for a signed Android App Bundle (`.aab`) and debug APK build.
- Build/signing instructions.
- A clear Module 0 → Module 6 roadmap for turning the salvaged prototype into the new product.

### Added in the second implementation pass

- New rules, solver state, tests and the 120-level generator.
- New gameplay UI: toolbox queue, dock, boosters, coins, daily reward, modals.
- Portable JDK 21 + Android SDK tooling and verified local debug/release builds (test key).
- Native AdMob bridge + esbuild source, test IDs, UMP consent and native privacy options.
- Browser QA flows and new PRD/build documentation.

---

## 3. Target stack — latest stable checked on 15 December 2026

| Layer | Target |
|---|---|
| Game | HTML5 + vanilla JavaScript + CSS (DOM/CSS stage retained and upgraded; no Canvas rewrite) |
| Node | 24+ (this PC: Node 24.14.0, npm 11.9.0) |
| Capacitor | `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` **9.2.0** |
| AdMob plugin | `@capacitor-community/admob` **9.0.1** — integrated with **test** IDs, UMP consent flow, banner/rewarded/interstitial/privacy options; native device test still pending |
| Android build | JDK 21, Android Gradle Plugin 9.4.1 / Gradle 9.8.2, compile/target SDK 37, min SDK 26, Android Studio 2026.1.4+ for local work; portable JDK/SDK placed in `C:\AndroidDev` |
| CI | GitHub Actions on a Linux runner; Node 24 + JDK 21 + Android SDK; builds AdMob bridge, tests, `.aab`/APK artifacts; unexecuted on GitHub |
| Ads | Google AdMob **test IDs only** until the live phase; UMP consent required for EEA/UK/Swiss users |
| Packaging | Android App Bundle (`.aab`) for Play; debug `.apk` for device testing |
| Persistence | `localStorage`; no accounts, no backend |
| Icon/splash generation | `@capawesome/capacitor-assets` 5.0.1 (maintained Capacitor assets generator) |

Latest versions were checked with npm and the official Capacitor docs on this date. Re-check before submission: Play policies, AdMob policies and Capacitor toolchain requirements change.

### AdMob test IDs (for development only)

| Placement | Test ID |
|---|---|
| App ID | `ca-app-pub-3940256099942544~3347511713` |
| Rewarded | `ca-app-pub-3940256099942544/5224354917` |
| Interstitial | `ca-app-pub-3940256099942544/1033173712` |
| Banner | `ca-app-pub-3940256099942544/6300978111` |

Never use real ad unit IDs in development builds. Never click your own live ads.

---

## 4. New product target (from the new blueprint)

- **Genre:** casual 2D screw / colour sorting puzzle.
- **Core loop:** plates pinned by coloured bolts; remove exposed bolts; matching toolboxes collect three bolts and complete; a five-hole dock buffers overflow; clear the board for +25 coins and the next level; fill the five holes with no legal move is the lose state.
- **Level progression:** Levels 1–3 easy onboarding (2 colours, 1 layer); 4–10 (3–4 colours, 2 layers); 11+ procedural, up to 6 colours, hidden/locked screws, every level solver-checked. Target 100+ levels.
- **Monetisation:** rewarded video for extra hole, revive (clear 3 dock bolts), booster refill and 2× level coins; interstitial every 3 completed levels (never level 1–2, never mid-level); bottom banner with reserved 60 px safe zone; "Remove Ads" placeholder for a later IAP.
- **Retention:** daily reward, coin counter, Undo / Extra Slot / Shuffle boosters, streak rescue, later a second game mode in v1.1.
- **Growth:** Share Score / Challenge a Friend using plain text + Play Store link.
- **Audience:** 13+; English-first but icon-driven; no accounts, no timers.

### Current product vs new blueprint (honest status)

| Blueprint item | Status |
|---|---|
| Two open toolboxes + queue + 5-hole dock + auto-fill | **Implemented** in `logic.js`, UI and tests |
| Level curve (2 colours/1 layer for 1–3, etc.) | **Implemented**; 120 solver-checked levels |
| Coins (+25/level), daily reward, streak | **Implemented**; daily rewards 10/15/20/25/30/40/50 |
| Rewarded: extra hole, revive, booster refill, 2× coins | **Implemented** in web UI; native test bridge compiled; real-device test pending |
| Interstitial every 3 levels | **Implemented** (skip Levels 1–2, 90s cooldown, skipped after 2× ad) |
| Banner 60 px safe zone | Web: DEMO labels. Native: test banner + height listener; device layout check pending |
| 100+ procedural levels | **120 levels** generated and solver-checked |
| Share Score / Challenge a Friend | **Not implemented** |
| Remove Ads IAP placeholder | **Implemented** as Settings "SOON" row (no payment) |
| New BoltJam visual identity and store assets | Icon/feature/adaptive/splash generated; six new 1080×1920 screenshots and a listing draft exist (final art/ASO review pending) |
| Android packaging and cloud build | Local debug APK + signed release AAB verified with **test** keystore; GitHub Actions unexecuted; production keystore/name/ID still pending |
| Android real-device QA + native ad/UMP test | **Pending owner device test** |

---

## 5. Build order from here

**Module 0 — Upgrade foundation and Android packaging (done except owner/CI name/ID steps)**
- [x] Write this upgrade plan.
- [x] Create clean BoltJam project, write PRD and MEMORY.
- [x] Add Capacitor 9 Android project, portrait config, placeholder app identity.
- [x] Add GitHub Actions `.aab`/APK workflow and signing instructions.
- [x] Generate working launcher icon, adaptive icon, splash and feature graphic.
- [x] Run browser tests; run local `cap sync`.
- [x] Local `assembleDebug` and `bundleRelease` succeeded using a test-only keystore.
- [ ] Run the GitHub Actions debug build and release build.
- [ ] Test on a real device.
- [ ] Finalise name/package ID and owner production keystore.

**Module 1 — Playable core to the new PRD (done)**
- [x] Redesign rules for toolboxes + five-hole dock (2 open boxes, queue, auto-fill).
- [x] Two-colour, one-layer Levels 1–3; tutorial hand.
- [x] Win/loss, coins, revive and extra-hole hooks; new solver + tests.
- [x] Browser playthroughs and QA flows of the first levels.

**Module 2 — Procedural level engine (done for v1)**
- [x] Seed-based generator, solver-checked, 120 levels with the new difficulty curve.
- [x] Validate every generated level; update tests.
- [ ] Human difficulty tuning of the late 6-colour set.

**Module 3 — Juice, boosters and economy (done for v1)**
- [x] Web Audio sound effects, haptics, confetti, coin counter, daily reward.
- [x] Undo / Extra Hole / Shuffle; booster refill rewards.
- [x] Stars removed; coins/daily/2× flow implemented.

**Module 4 — Monetisation (test integration compiled; device test pending)**
- [x] Add `@capacitor-community/admob` 9.0.1, test IDs, UMP consent flow, privacy options entry.
- [x] Rewarded only on plugin-confirmed reward; interstitial cooldown; banner height listener.
- [x] Local Android build with plugin and test App ID.
- [ ] Test ads/UMP on a real device.
- [ ] Switch to live IDs only after owner approval/testing (not done by AI).

**Module 5 — Growth hook (partial)**
- [ ] Share Score / Challenge a Friend; Play Store link placeholder.
- [x] Remove Ads placeholder row.

**Module 6 — Store and release (not done)**
- [x] Working BoltJam icon, feature graphic, adaptive icon, splash.
- [ ] New gameplay screenshots (1080×1920) and final listing copy.
- [ ] Finalise privacy URL, app-ads.txt, data safety, content rating, closed testing (12+ testers for 14 days if required for this account).
- [ ] Build the production signed `.aab`, upload, closed test, production access, staged rollout.

---

## 6. Platform facts to keep in view (checked 15 December 2026)

- Google Play registration is a **US$25 once-only fee**.
- Personal accounts created after **13 November 2023** normally need **12 testers opted in for 14 consecutive days** in closed testing before production access. Verify this for the owner's account type and creation date.
- New apps/updates must target **Android 16 / API 36 or higher** from 31 August 2026; Capacitor 9 targets API 37.
- Capacitor 9 requires **Node 24+**; the Android build needs **JDK 21** and Android Studio **2026.1.4+** for local work.
- Google Play needs a privacy policy; AdMob needs accurate Data Safety answers and, where applicable, UMP consent.
- AdMob typically pays out only after **US$100** (local equivalents vary) and after payee/tax verification.
- The app name and package ID must be unique. **`com.yourstudio.boltjam` is only a placeholder.** The package ID cannot be changed after the first Play upload.

Key sources:
- <https://support.google.com/googleplay/android-developer/answer/14151465>
- <https://developer.android.com/google/play/requirements/target-sdk>
- <https://capacitorjs.com/docs/updating/9-0>
- <https://developers.google.com/admob/android/test-ads>
- <https://support.google.com/admob/answer/9363762>
- <https://support.google.com/googleplay/android-developer/answer/9866151>

---

## 7. Decisions the owner still needs to make

1. **Final game name** and a **final Android package ID** (example: `com.<yourname>.boltjam`). The current ID is a placeholder.
2. Review the **implemented toolbox/dock rule** (2 open boxes, 5-hole dock, auto-fill, full dock = fail) and whether the 6-colour late-game difficulty gap is acceptable. The rule is implemented, not left open; changes now require level regeneration and tests.
3. Play Console account type and creation date (to confirm the 12-tester/14-day rule).
4. Google Play developer display name and support email.
5. AdMob account, App ID and three live ad unit IDs (only when ready; never share passwords).
6. Public privacy-policy URL and developer website URL.
7. Production signing keystore ownership and backup (owner creates it; never send it in chat).
8. Real-device feedback on touch feel, performance and banner safe area; DOM/CSS rendering is retained unless the owner wants a Canvas port.

---

## 8. Change log

- **15 Dec 2026 (first pass)** — Wrote upgrade plan. Old Nutsprout source audited; useful browser prototype, solver, tests, generator, server, privacy drafts and ad bridge carried into `C:\PlayStore_Game_1`; old product retired and old folder deleted. Rebranded to BoltJam. Added Capacitor 9.2.0 Android project, portrait config, placeholder app identity, signing hooks, GitHub Actions debug/release workflow, new icon/feature/adaptive-icon/splash assets, updated privacy/data-safety drafts and local git repo. Tests and solver validation pass (24/24). No Gradle build or CI run at that point.
- **15 Dec 2026 (second pass)** — Rebuilt the game to the new PRD: 2 open toolboxes + queue, 5-hole dock, auto-fill, win/fail, 120 generated solver-checked levels, coins, daily streak, undo/shuffle, revive, extra hole, 2× coins, confetti, haptics, tutorial hand, new HUD/toolbox/dock/booster UI, level select. New tests (11/11) and browser QA passed. Downloaded portable JDK 21 + Android SDK to `C:\AndroidDev`; local `assembleDebug` and `bundleRelease` succeeded with a test-only keystore. Added AdMob 9.0.1, official test App ID/ad units, UMP consent flow, test banner, rewarded/interstitial handlers, privacy options and an esbuild bridge. Six new 1080×1920 store screenshots, a listing draft and site gallery were then generated/completed. Real-device QA, GitHub Actions, final identity and production signing are still pending.
