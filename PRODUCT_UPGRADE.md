# Product Upgrade Plan — PlayStore Game #1

**Date:** 15 December 2026  
**New project folder:** `C:\PlayStore_Game_1`  
**Working title:** **BoltJam: Color Screw Puzzle** (placeholder until the Play Store name and package ID are finalised)  
**Status:** Upgrade foundation complete. Old project retired. Capacitor Android project, new working icon/splash assets and the cloud build workflow are added. A real APK/AAB build has **not** been executed yet.

This file is the bridge between the retired **Nutsprout** prototype and the new product direction. The new direction is the 15 December 2026 blueprint supplied by the owner: **Bolt & Screw Jam** as Game #1, built with a lightweight web stack, wrapped with Capacitor, built in the cloud, and monetised with AdMob.

Read this file first, then [`docs/PRD.md`](docs/PRD.md), then [`MEMORY.md`](MEMORY.md).

---

## 1. Decision

1. The Nutsprout project is **retired as a product**. No new Nutsprout work should be done.
2. Only the parts that are still useful have been moved into this fresh project. Everything else from the old project was removed.
3. **BoltJam: Color Screw Puzzle** is the new working product. It is built in a clean project folder and follows the new blueprint.
4. The working game in this repository is still the salvaged browser prototype at this moment. It is the starting point for the Module 1 rewrite to the new PRD, not a finished new game.
5. No APK/AAB has been built and verified on this PC yet. The Android project and cloud build workflow are being prepared; a real build must be run in GitHub Actions or Android Studio before the claim "Android build works" is made.

---

## 2. What was kept, deleted, and added

### Kept from the old project (only because it is still useful)

| Kept item | Why it is still useful | New-project action |
|---|---|---|
| Game rules engine and DFS solver (`game/js/logic.js`) | Proves every level is solvable; shared by game, tests and level generator | Renamed `BoltJamLogic`; will be adapted to the new PRD rules |
| 24 generated levels and level generator (`game/js/levels.js`, `tools/generate-levels.mjs`) | Working, solver-validated content and a reusable generator | Kept as interim content; regenerate for the new level curve |
| Browser game shell, menus, modals, UI controller, CSS | Saves days of work on a testable mobile UI | Rebranded to BoltJam; scheduled for the Module 1 rule/UI rewrite |
| Test suite and level validator (`tools/logic.test.cjs`, `tools/validate-levels.mjs`) | Zero-cost safety net for rule and level changes | Kept and re-run after every change |
| Local static server and launcher (`tools/serve.mjs`, `START_GAME.bat`) | Instant browser testing on this PC | Kept, rebranded |
| Demo ad bridge (`game/js/ads.js`) | A safe placeholder that never requests a real ad | Kept, clearly labelled demo; replaced by AdMob test ads in Module 4 |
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

---

## 3. Target stack — latest stable checked on 15 December 2026

| Layer | Target |
|---|---|
| Game | HTML5 + vanilla JavaScript (existing DOM/CSS prototype retained for now; Canvas rendering can replace it in Module 1 if needed) |
| Node | 24+ (this PC: Node 24.14.0, npm 11.9.0) |
| Capacitor | `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` **9.2.0** |
| AdMob plugin | `@capacitor-community/admob` **9.0.1** (to be wired in Module 4, test ads first) |
| Android build | JDK 21, Android Gradle Plugin 9.4.1 / Gradle 9, compile/target SDK 37, min SDK 26, Android Studio 2026.1.4+ for local work |
| CI | GitHub Actions on a Linux runner; Node 24 + JDK 21 + Android SDK; uploads an `.aab`/APK artifact |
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

### Current prototype vs new target (honest gap list)

| New blueprint item | Current salvage state | Work needed |
|---|---|---|
| Five-hole dock + matching toolboxes | Current game uses 3–4 colour boxes with capacity 3 and an extra-box ad | Redesign rules/UI in Module 1; regenerate levels; update solver/tests |
| Level curve (2 colours/1 layer for 1–3, etc.) | 24 levels with 3–5 colours and mixed layouts | Module 2 generator update |
| Coins (+25/level), daily reward, shop | None | Module 3 |
| Rewarded: extra hole, revive, booster refill, 2× coins | Demo rewarded hint + extra box only | Module 3 triggers, Module 4 native test ads |
| Interstitial every 3 levels | Demo interstitial after 3 wins with cooldown | Keep and re-tune to new rules |
| Banner 60 px safe zone | Demo banner labels only | Real banner in Module 4 + layout check |
| 100+ procedural levels | 24 generated levels | Module 2 |
| Share Score / Challenge a Friend | None | Module 5 |
| Remove Ads IAP placeholder | None | Module 5 (placeholder only) |
| New BoltJam visual identity and store assets | Text rebranded; sprout motif removed; working icon, feature graphic, adaptive icon and splash generated; old screenshots removed | Regenerate gameplay screenshots after Module 1; final ASO art in Module 6 |
| Android packaging and cloud build | Not present in old project | **In progress now (Module 0)** |

---

## 5. Build order from here

**Module 0 — Upgrade foundation and Android packaging (setup done; build unverified)**
- [x] Write this upgrade plan.
- [x] Create clean BoltJam project, write PRD and MEMORY.
- [x] Add Capacitor 9 Android project, portrait config, placeholder app identity.
- [x] Add GitHub Actions `.aab`/APK workflow and signing instructions.
- [x] Generate working launcher icon, adaptive icon, splash and feature graphic.
- [x] Run browser tests; run local `cap sync`.
- [ ] Run the GitHub Actions debug build, then the signed release build, and test on a real device.
- [ ] Finalise name and package ID.

**Module 1 — Playable core to the new PRD**
- Redesign rules for toolboxes + five-hole dock.
- Two-colour, one-layer Levels 1–3; tutorial.
- Win/loss, coins, revive and extra-hole hooks; new solver + tests.
- Mobile browser playthrough of the first levels.

**Module 2 — Procedural level engine**
- Seed-based generator, solver-checked, levels 1–100+ with the new difficulty curve.
- Validate every generated level; update tests.

**Module 3 — Juice, boosters and economy**
- Web Audio sound effects, haptics, confetti, coin counter, daily reward.
- Undo / Extra Slot / Shuffle; booster refill reward.
- Star/score removal or replacement per new PRD (new PRD has no stars).

**Module 4 — Monetisation**
- Add `@capacitor-community/admob` 9.0.1, test IDs, UMP consent, privacy options row.
- Rewarded only on plugin-confirmed reward; interstitial cooldown; banner safe zone.
- Test on a real device before switching to live IDs (not done by AI without the owner's IDs and approval).

**Module 5 — Growth hook**
- Share Score / Challenge a Friend; Remove Ads placeholder.
- Play Store link placeholder.

**Module 6 — Store and release**
- New BoltJam icon, feature graphic, 4–6 screenshots.
- Finalise privacy URL, app-ads.txt, data safety, content rating, closed testing (12+ testers for 14 days if required for this account).
- Build signed `.aab`, upload, closed test, production access, staged rollout.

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
2. The exact meaning of the **five holding holes vs. matching toolboxes** in the new PRD. The current code has colour boxes only; Module 1 needs a unambiguous rule before it is rebuilt. Recommended interpretation to confirm: keep the 3-bolt colour boxes AND add a 5-slot overflow dock; a docked bolt returns to its matching box when one opens.
3. Play Console account type and creation date (to confirm the 12-tester/14-day rule).
4. Google Play developer display name and support email.
5. AdMob account, App ID and three live ad unit IDs (only when ready; never share passwords).
6. Public privacy-policy URL and developer website URL.
7. Signing keystore ownership and backup (owner creates it; never send it in chat).
8. Whether to keep the DOM/CSS UI or move the game rendering to Canvas in Module 1.

---

## 8. Change log

- **15 Dec 2026** — Wrote upgrade plan. Old Nutsprout source audited; useful browser prototype, solver, tests, generator, server, privacy drafts and ad bridge carried into `C:\PlayStore_Game_1`; old product retired and old folder deleted. Rebranded to BoltJam. Added Capacitor 9.2.0 Android project, portrait config, placeholder app identity, signing hooks, GitHub Actions debug/release workflow, new icon/feature/adaptive-icon/splash assets, updated privacy/data-safety drafts and local git repo. Tests and solver validation pass (24/24). A real Gradle build and the CI workflow are still unexecuted.
