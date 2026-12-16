# Product Requirements Document (PRD) — Game #1

**Working title:** BoltJam: Color Screw Puzzle (placeholder — final ASO title TBD)  
**Version:** 1.1 (15 December 2026 implementation update)  
**Platform:** Android (Google Play Store, `.aab`)  
**Target audience:** Global casual players, 13+, English-first UI with icon-driven controls

> **Historical status note (16 Dec 2026):** This is the original v1.1 PRD, retained for history. The shipped game is now **v2.0**: the 4+1 dock, persistent Undo/Drill/Shuffle/Extra Hole boosters, ice/mystery/key-lock/bomb obstacles, HARD/SUPER HARD levels, Coin Shop, win streak and the demo IAP bridge supersede the v1 rules below (5-hole dock, per-level free boosters, 3 boosters, Remove Ads placeholder). The v2 specification is [`DIFFICULTY_AND_ECONOMY_PRD.md`](DIFFICULTY_AND_ECONOMY_PRD.md); current verified state, releases and pending work are in [`MEMORY.md`](../MEMORY.md) and [`README.md`](../README.md). Where this file conflicts with those, the v2 docs win. The native AdMob bridge uses Google test units; real-device ad/consent behaviour is still unverified.

## 1. Product overview

A casual 2D screw/colour sorting puzzle with natural "stuck" moments that make rewarded video ads useful and with universal, wordless gameplay for Tier-1 markets (US, UK, Canada, Europe).

**Primary goal:** ship a bug-free, addictive v1.0 puzzle game optimised for high Day-1 retention and rewarded-video revenue.

## 2. Tech stack and constraints

- Frontend: HTML5 + vanilla JavaScript (ES6+) + CSS3, painted as a DOM/CSS stage. Mobile-first portrait layout, 9:16 responsive.
- Audio/haptics: procedural Web Audio API sound effects + `navigator.vibrate()` for tactile feedback. No audio files are required.
- Persistence: `localStorage` (`boltjam.progress.v2`) for unlocked level, cleared levels, coin balance, daily streak, sound and vibration settings and tutorial state. No backend/server cost.
- Android packaging: Capacitor 9.2.0 (`@capacitor/core`, `@capacitor/android`) + `@capacitor-community/admob` 9.0.1.
- Native ad bridge: `src/native-admob.js` is bundled with esbuild into `game/js/native-admob.bundle.js`. In a plain browser it does nothing and the labelled demo placeholders remain active.
- Local build: Node 24 + JDK 21 + Android SDK; `C:\AndroidDev` on the build PC holds a portable JDK 21 and Android SDK. Debug APK and signed release AAB were built successfully with a **test-only** keystore.
- Cloud build: GitHub Actions builds the debug APK and signed release `.aab`. The workflow has not yet run on GitHub.
- Privacy policy: free static hosting (planned GitHub Pages).

## 3. Core gameplay loop (implemented)

1. **Board:** layered coloured glass plates pinned by coloured bolts. A bolt is tappable only when no active higher plate covers it. A plate falls when its last bolt is removed.
2. **Open toolboxes:** each level has an ordered queue of 3-bolt colour toolboxes. **Two toolboxes are open at once.** Upcoming colours are previewed under the open boxes.
3. **Removing a bolt:** if an open toolbox of that colour is waiting, the bolt goes there. If no matching toolbox is open, it goes into the first free holding hole (dock).
4. **Completing a box:** the third matching bolt completes the toolbox. It leaves and the next toolbox in the queue opens. Bolts of that colour waiting in the dock automatically jump into the open toolbox; this can trigger a chain that opens more boxes.
5. **Win:** clear all bolts/plates from the board → award **+25 coins** → advance to the next level. The win check is evaluated before the dock-full check, so the last bolt clearing the board still wins even if it filled the final hole.
6. **Lose:** the dock reaches its capacity (5 holding holes by default) → show the "Dock Full!" popup. A rewarded ad can revive once (clears 3 docked bolts) or unlock a 6th holding hole once.

### Implemented booster / reward rules

- **Undo:** starts with 1 token per level. Undo the last move or boost (including a shuffle). At 0 tokens, the player may watch a rewarded ad for +1 Undo and it is used immediately.
- **Shuffle:** starts with 1 token per level. Re-colours the remaining board bolts using the same colour multiset. A shuffle is accepted only if the solver finds a complete solution from the current state. At 0 tokens, the player may watch a rewarded ad for +1 Shuffle.
- **Extra Hole:** starts locked. A rewarded ad unlocks the 6th holding hole for the current attempt. Once per level. Available from the dock's locked slot, the bottom Extra Hole button, or the Dock Full modal.
- **Revive:** once per level, from the Dock Full modal. A rewarded ad clears 3 docked bolts and resumes play. This is a one-way rescue and clears the undo history so pre-revive states cannot resurrect those bolts.
- **2× Level Coins:** once per win, from the Win modal. A rewarded ad adds another 25 coins.
- Ad rewards are granted **only after the native plugin confirms the reward was earned**. The browser prototype uses labelled demo placeholders, not real ads.

## 4. Level progression and difficulty curve

- **Levels 1–3:** easy onboarding — 2 colours, one flat plate layer, no hidden bolts; visual hand-pointer hint on Level 1.
- **Levels 4–10:** introduce 3–4 colours and overlapping plate layers.
- **Levels 11+:** seeded procedural generator scaling bolt count, colours (up to 6) and hidden/covered bolts. Every generated level must pass a solvability check.
- **Release set:** 120 generated levels (version 2 data). Each has a per-level toolbox queue, 6–11 boxes, 2–6 colours and 0–15 initially hidden bolts; difficulty rises by colour count, box count and hidden depth.
- No per-level layout is hand-edited. The generator also enforces one box per colour, box counts matching bolt counts, a flat 1-layer start for the first three levels and no level requiring an ad.

## 5. Monetisation architecture (Google AdMob)

### Rewarded video (primary revenue)

- **Extra Hole:** unlock a 6th holding hole for the current level (once per level).
- **Revive on Fail:** clear 3 screws from the holding dock and continue playing (once per level).
- **Booster Refill:** watch one ad to get +1 Undo or +1 Shuffle. (The original blueprint called the second booster "Magnet/Clear"; the implemented UI uses Shuffle, as in the blueprint's booster list.)
- **Level Complete 2×:** optional button to double the 25-coin level reward.
- Rewards are granted only on the successful rewarded result. The native bridge uses plugin 9's `showRewardVideoAd()` promise, which resolves only when the reward is earned and rejects on cancellation.

### Interstitial

- Shown once every 3 completed levels, never on Levels 1–2, never mid-level, with a 90-second cooldown.
- Skipped for a win where the player just watched the optional 2× rewarded ad, so ads do not appear back-to-back.

### Banner

- Native build: Google **test** adaptive banner at bottom-center (`BannerAdPosition.BOTTOM_CENTER`), with a SizeChanged listener that reserves the banner height by shrinking the WebView `#viewport` and re-fitting the stage.
- Browser/demo build: clearly-labelled DEMO placeholders in the reserved zone. Native test builds hide the HTML placeholders and use the AdMob banner.
- Offline/failure: ad methods catch errors and the game continues; the game never depends on ad availability for a no-ad path.

### Purchase

- "Remove Ads" placeholder row exists in Settings ("SOON"). No real payment integration in v1.0.

## 6. Retention and economy

- Coin counter on Home and game HUD. +25 coins for every level win (including replays).
- Daily reward button and daily streak. Consecutive-day rewards escalate: 10, 15, 20, 25, 30, 40, 50 coins (day 7+ stays at 50). Missing a day resets the streak to day 1. Claimed state persists per local date.
- Three boosters: **Undo, Extra Hole, Shuffle**. One free Undo and one free Shuffle token per level; ad refills after that. Extra Hole is ad-only.
- Optional v1.1: add a second mini-game mode; do not start with a mini-hub.
- No energy system, no timers, no lives.

## 7. UI screens

1. **Home Screen:** BoltJam logo, coin pill, big Play button (shows the next level), Daily Reward button, Choose a level, How to play, Settings, Sound and Vibration toggles, DEMO banner placeholder (web build only).
2. **Level select:** scrollable grid for all 120 levels with cleared checkmarks and locked states.
3. **Game Screen:** top bar (pause/settings, level label, help, coins), two open toolbox cards, NEXT colour preview, puzzle board, "HOLDING HOLES" dock with 5 slots + 1 locked ad slot, bottom boosters (Undo, Extra Hole, Shuffle), banner safe zone, Level 1 tutorial hand.
4. **Win Modal:** confetti, +25 coins (or +50 after 2×), Next Level, 2× Coins (Ad), Levels, Replay.
5. **Fail Modal:** "Dock Full!", prominent Revive (Watch Ad), Extra Hole (Watch Ad) when available, Undo when a token and history exist, Restart.
6. **Settings Modal:** sound, vibration, privacy options (UMP form in native build; explanatory placeholder on web), Remove Ads "SOON" row, reset progress.
7. **How to Play Modal:** 5-step explanation of toolboxes, queue, dock, revive/extra hole and coin rewards.

## 8. Non-functional requirements

- Loads quickly on mid-range Android devices; browser prototype has no network dependency for gameplay.
- 60 FPS smooth animations target; real-device frame performance is not yet measured.
- Works 100% offline for gameplay; ads fail gracefully; game never freezes or throws unhandled errors if AdMob fails.
- Portrait mobile layout for 360×800 to 430×932; 720×1280 fixed stage scaled to fit. Bottom banner/safe-zone layout uses a 60px reserved stage band plus native banner height handling.
- No account, no cloud save, no analytics SDK, no push notifications in v1.0.
- No copied third-party art, names, sounds or levels. System fonts; generated audio.
- Every level must remain solvable without ads from its starting resources.
- No production AdMob IDs. Only Google test ad units are in the native bridge.

## 9. Build pipeline

- Local browser: `npm run serve` → `http://127.0.0.1:4173/game/`.
- Tests: `npm test`; solver validation: `npm run validate`; both: `npm run check`.
- Level generation: `npm run levels:generate` (currently 120 levels; takes roughly 5 minutes).
- Native ad bridge: `npm run build:admob` (esbuild; source `src/native-admob.js`).
- Android: `npm run android:sync` (builds the ad bridge and runs `cap sync android`); then `assembleDebug` or `bundleRelease` from `android/`.
- Cloud: GitHub Actions `.github/workflows/android-build.yml` — web tests + debug APK on pushes/PRs, signed release AAB on `v*` tags or manual `release`. Signing secrets are required only for release.
- Verified locally on 15 Dec 2026: `assembleDebug` and `bundleRelease` completed successfully with the portable JDK 21 + Android SDK in `C:\AndroidDev`. The release AAB used a **test-only** keystore and the placeholder package ID.

## 10. Store and compliance

- **App identity:** default language English (United States); 13+ target audience. Final name/package ID are still pending.
- **Store listing assets:** icon 512×512 PNG, feature graphic 1024×500 PNG, 2–8 vertical screenshots 1080×1920 with short bold captions. **Eight v2 screenshots** (home, HARD gameplay, obstacles, mid-game, win, dock-full, Coin Shop, level select) are in `assets/screenshots/` (raw captures; not device frames). See `assets/README.md` and `store/listing.md`.
- **Declarations:** IARC content rating; target audience; Data Safety declaring AdMob device IDs/analytics; free privacy-policy URL.
- **Closed testing:** if required for this account, 12+ testers opted in for 14 continuous days before applying for production.
- **AdMob safety:** Google test ad IDs during development and closed testing; never click your own live ads. The current test App ID is `ca-app-pub-3940256099942544~3347511713`.

## 11. Definition of done for v1.0

- [x] All levels in the release set pass the solver checker; 120 procedural levels generated.
- [x] Core loop, two open toolboxes, queue, dock, win/fail, revive, extra hole, 2× coins, undo, shuffle, coins and daily reward implemented in the web prototype.
- [x] Browser QA: daily claim, undo + ad refill, extra hole, shuffle, 2× coins, third-win interstitial, dock-full revive, level select and all 120 tiles passed in automated Chrome runs.
- [x] Test AdMob bridge compiled into the Android project with official test App ID and ad unit IDs; no production IDs in the repo.
- [ ] Native ad/consent flow verified on a real Android device.
- [ ] Final name and package ID chosen.
- [ ] Privacy policy live at a public URL; Play Console app content complete.
- [ ] Signed production `.aab` (owner keystore) built in CI and uploaded to closed testing.
- [ ] Store screenshots and listing use the final name and package ID.
