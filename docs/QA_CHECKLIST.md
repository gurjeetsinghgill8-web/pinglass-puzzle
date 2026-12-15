# QA checklist — BoltJam (new PRD build)

**Status:** automated logic validation and Chrome QA have passed. The items below are for the **real-phone pass** and the native ad/consent pass, which are still pending.

**Build under test:** debug APK `android/app/build/outputs/apk/debug/app-debug.apk` (test keystore/build is irrelevant for a debug APK), or a fresh debug build from `npm run android:sync` + `assembleDebug`. The current release AAB is a test-key QA artifact; do not upload it.

---

## 1. Install and boot

- [ ] Install the debug APK on a real Android phone.
- [ ] App launches with the BoltJam icon/splash and portrait-only layout.
- [ ] Home screen loads in under ~2 seconds; no white flash, no scrollbars.
- [ ] No crash if there is no internet connection.
- [ ] Android back button/Escape behaviour is sensible (does not unexpectedly quit mid-level).

## 2. New gameplay rules

- [ ] Level 1: only visible bolts can be tapped; covered bolts are dimmed and disabled.
- [ ] Two open toolboxes appear and upcoming colours are shown under them.
- [ ] A matching bolt goes directly to the matching open toolbox.
- [ ] A non-matching bolt goes to the holding dock.
- [ ] Completing a toolbox opens the next queue box and docked matching bolts jump in.
- [ ] A plate falls only after its last bolt is removed.
- [ ] Filling the fifth holding hole shows the "Dock Full!" modal.
- [ ] Clearing the board wins; +25 coins are shown and saved after reload.
- [ ] Levels 1–3 really feel like 2-colour, flat-layer onboarding.
- [ ] Later levels with 3–4, 5 and 6 colours are readable and not brutally hard (record level numbers that feel unfair).

## 3. Boosters / economy

- [ ] Undo restores the last move and the undo badge becomes AD at 0; watching the rewarded ad refills and performs the undo.
- [ ] Shuffle changes only the remaining bolts; the accepted result is solvable; the badge/refill flow works. Measure whether it takes too long on a phone.
- [ ] Extra Hole (bottom button and locked dock slot) unlocks 6 holes once; the dock count reads `/6`.
- [ ] Revive from Dock Full clears 3 docked bolts and resumes once; a second fail does not offer Revive again.
- [ ] 2× Coins plays a rewarded ad and gives +50 total for that win, once.
- [ ] Daily reward: claim on day 1, reload, button still says claimed; changing date is not required for basic QA.
- [ ] Coins survive reload and match Home/HUD.

## 4. Native ads / UMP (test units only)

- [ ] First launch shows the UMP consent form when required by region; denying consent still lets the game run.
- [ ] Google test banner appears at the bottom and does **not** cover the boosters, dock or board.
- [ ] After ad success/failure, the game is still responsive.
- [ ] Reward is granted only when the ad reports a reward; cancelling a rewarded ad grants nothing.
- [ ] Settings → Privacy options opens the UMP privacy-options form where required; otherwise it shows the explanatory fallback.
- [ ] Test interstitial appears only after the third win and never mid-level or on Levels 1–2.
- [ ] Turn off Wi-Fi/mobile data: ads fail gracefully, no unhandled error; gameplay continues.

## 5. Layout / accessibility

- [ ] Test 360×800, 393×852 and 430×932 (or nearest real devices) in portrait.
- [ ] Bottom controls and dock stay above the banner/navigation gesture area.
- [ ] No content under the status bar/notch; safe-area padding works.
- [ ] Buttons are large enough for fingers; the tutorial hand points to a tappable bolt on Level 1.
- [ ] Sound and vibration toggles take effect immediately and persist after reload.
- [ ] Screen reader labels are present for bolts, boxes, dock slots and buttons (spot-check TalkBack).

## 6. Progress / reset

- [ ] Reloading keeps cleared levels, coins and daily state.
- [ ] Level select has 120 tiles, shows cleared checkmarks, locks future levels and scrolls smoothly.
- [ ] Settings → Reset progress clears cleared levels, coins, streak, settings and tutorial state after confirmation.
- [ ] No account/network is required.

## 7. Known issues to watch

- Level 71+ uses 6 colours and random-play win rate is near zero. Solver guarantee exists, but human difficulty may be harsh.
- Native ads/UMP have only been compile-tested; expect first-build issues on a device.
- The release keystore/package ID are not final.

**Log any failure with:** phone model, Android version, level number, exact steps, screenshot, and whether it also happens in the browser build.
