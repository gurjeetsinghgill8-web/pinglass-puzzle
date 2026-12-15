# Product Requirements Document (PRD) — Game #1

**Working title:** BoltJam: Color Screw Puzzle (placeholder — final ASO title TBD)  
**Version:** 1.0 (new blueprint, 15 December 2026)  
**Platform:** Android (Google Play Store, `.aab`)  
**Target audience:** Global casual players, 13+, English-first UI with icon-driven controls

> This PRD replaces the old Nutsprout product spec. The implementation in `game/` is still the salvaged prototype and does not yet meet every rule below. The gap list is tracked in [`PRODUCT_UPGRADE.md`](../PRODUCT_UPGRADE.md).

## 1. Product overview

A casual 2D screw/colour sorting puzzle with natural "stuck" moments that make rewarded video ads useful and with universal, wordless gameplay for Tier-1 markets (US, UK, Canada, Europe).

**Primary goal:** ship a bug-free, addictive v1.0 puzzle game optimised for high Day-1 retention and rewarded-video revenue.

## 2. Tech stack and constraints

- Frontend: HTML5 + vanilla JavaScript (ES6+) + CSS3. Mobile-first portrait layout, 9:16 responsive.
- Audio/haptics: procedural Web Audio API sound effects + `navigator.vibrate()` for tactile feedback. No audio files are required.
- Persistence: `localStorage` for current level, coin balance, sound setting and daily streak. No backend/server cost.
- Android packaging: Capacitor (`@capacitor/core`, `@capacitor/android`, `@capacitor-community/admob`).
- Cloud build: GitHub Actions builds the `.aab` so no heavy local engine or Android Studio is required for every build.
- Privacy policy: free static hosting (planned GitHub Pages).

## 3. Core gameplay loop

1. **Board:** layered coloured plates pinned by coloured screws/bolts.
2. **Action:** tap an exposed screw to remove it. It flies into a matching coloured toolbox at the top (3 screws complete a box).
3. **Buffer (tension mechanic):** when no matching toolbox is open, the screw goes into one of 5 holding holes (the dock).
4. **Win:** clear all screws/plates → earn +25 coins → advance to the next level.
5. **Lose:** all 5 holding holes fill up with no valid moves → show the "Out of Space!" popup.

**Design detail to confirm before Module 1:** the exact relationship between toolboxes and the five holding holes. The recommended interpretation is: keep the 3-bolt colour boxes, and add a 5-slot overflow dock. A docked screw returns to its matching box when one opens. Do not hide this rule from players; show it in the tutorial.

## 4. Level progression and difficulty curve

- **Levels 1–3:** easy onboarding — 2 colours, 1 layer, visual hand-pointer tutorial on Level 1.
- **Levels 4–10:** introduce 3–4 colours and 2 overlapping layers.
- **Levels 11+:** seeded procedural generator scaling screw count, colours (up to 6) and locked/hidden screws. Every generated level must pass a solvability check.
- Target content: 100+ generated levels. No manually coded per-level layouts after onboarding.

## 5. Monetisation architecture (Google AdMob)

### Rewarded video (primary revenue)

- **Extra Hole:** unlock a 6th holding hole for the current level (once per level).
- **Revive on Fail:** clear 3 screws from the holding dock and continue playing.
- **Booster Refill:** watch one ad to get +1 Undo or +1 Magnet/Clear booster.
- **Level Complete 2×:** optional button to double the level reward coins.
- Rewards must be granted **only** after the plugin confirms the reward was earned. Never on dismiss/cancel.

### Interstitial

- Show once every 3 completed levels.
- Never on Levels 1–2, never mid-level.
- Keep a cooldown so ads never feel spammy.

### Banner

- Anchored at the bottom of the screen.
- Reserve a 60 px safe zone so gameplay never overlaps or triggers accidental taps.
- Hide gracefully when offline.

### Purchase

- "Remove Ads" placeholder button for v1.1 / later IAP. No real payment integration in v1.0.

## 6. Retention and economy

- Coin counter; +25 coins for a level win.
- Daily reward button and daily streak.
- Three boosters: Undo, Extra Slot and Shuffle.
- Optional v1.1: add a second mini-game mode; do not start with a mini-hub.
- No energy system, no timers.

## 7. UI screens (minimal and clean)

1. **Home Screen:** game logo, big "PLAY Level X" button, coin counter, sound/vibration toggle, daily reward button.
2. **Game Screen:** top bar (level #, settings, coins), toolbox slots, 5 holding holes (+1 locked ad slot), puzzle board, bottom boosters (Undo, Extra Slot, Shuffle), banner-ad safe zone.
3. **Win Modal:** confetti, coins earned, "Next Level" button, "2× Coins (Ad)" button.
4. **Fail Modal:** "Dock Full!" heading, prominent "Revive (Watch Ad)" button, subtle "Restart" text link.

## 8. Non-functional requirements

- Loads in under 2 seconds on mid-range Android devices.
- 60 FPS smooth animations.
- Works 100% offline for gameplay; ads hide gracefully if offline; the game never freezes or throws unhandled errors if AdMob fails.
- Portrait mobile layout works from 360×800 to 430×932 without scrolling or overlapping the bottom 60 px banner zone.
- No account, no cloud save, no analytics SDK, no push notifications in v1.0.
- No copied third-party art, names, sounds or levels. System fonts; generated audio.
- Every level must remain solvable without ads from its starting resources.

## 9. Build pipeline

- Local: `npm run serve` for the browser prototype; `npm run check` for tests + level solver validation.
- Android: Capacitor project in `android/`; debug APK for device testing.
- Cloud: GitHub Actions builds debug APK and signed release `.aab`; keystore and passwords come from GitHub Actions secrets only.

## 10. Store and compliance

- **App identity:** default language English (United States); 13+ target audience.
- **Store listing assets:** icon 512×512 PNG, feature graphic 1024×500 PNG/JPEG, 4–6 vertical screenshots 1080×1920 with short bold captions.
- **Declarations:** IARC content rating; target audience; Data Safety declaring AdMob device IDs/analytics; free privacy-policy URL.
- **Closed testing:** if required for this account, 12+ testers opted in for 14 continuous days before applying for production.
- **AdMob safety:** Google test ad IDs during development and closed testing; never click your own live ads.

## 11. Definition of done for v1.0

- All levels in the release set pass the solver checker; 100+ procedural levels generated.
- Core loop, tutorial, win/fail, revive, extra hole and 2× coins work on a real device.
- Test ads integrated with UMP consent; no real ad IDs in the repo.
- Privacy policy live at a public URL; Play Console app content complete.
- Signed `.aab` built in CI and uploaded to closed testing.
- Store assets and listing use the final name and package ID.
