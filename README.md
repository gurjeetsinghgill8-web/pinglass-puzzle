# PinGlass: Color Screw Puzzle

**Folder:** `C:\PlayStore_Game_1`  
**Package ID:** `com.gurjeetgill.pinglass` (`versionCode 1`, `versionName 1.0.0`)  
**Repository:** `https://github.com/gurjeetsinghgill8-web/pinglass-puzzle`  
**Website & Privacy Policy:** `https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/`  
**Status date:** 15 December 2026

---

## 1. Run it now

From `C:\PlayStore_Game_1`:

```powershell
npm ci
npm run check
npm run serve
```

Open <http://127.0.0.1:4173/game/> in Chrome or Edge, or double-click `START_GAME.bat`.

- `npm run check` runs the 11 logic tests and solver-validates all **120** levels.
- `npm run qa:browser` (with the server running) runs all **10** automated Chrome E2E flows.
- The browser build uses clearly labelled **DEMO** ad placeholders. The Android APK/AAB includes the compiled native AdMob test bridge (`@capacitor-community/admob` 9.0.1) and native share sheet (`@capacitor/share` 9.0.2).

## 2. Features

- **120 solver-checked levels** across 2 to 6 colours with tuned endgame difficulty (every level 71–120 has non-zero random playability and a verified no-ad solution).
- **Two open toolboxes**, upcoming queue preview, 5-hole dock + locked 6th ad slot, automatic dock-to-toolbox chain.
- **Boosters & economy:** Undo, Shuffle (solver-verified), Extra Hole, Revive, +25 coins per win, 2× coins (rewarded), daily streak (10–50 coins), Web Audio SFX, haptics, confetti, Level 1 tutorial hand.
- **Challenge a Friend / Share:** Native Android share sheet (`@capacitor/share`) and browser share/clipboard fallback on both the Home screen and Win modal.

## 3. Ready-to-use local builds

- Debug APK (install on phone): `builds/pinglass-debug-v1.0.0.apk`
- Production-signed Release AAB (Play Console Internal/Closed Testing): `builds/pinglass-release-v1.0.0-signed.aab`
- Production keystore (outside repo — back up safely!): `C:\Users\pc\AndroidKeys\pinglass-release.jks`

**Important before Production launch:** Both builds currently use Google's **test** AdMob IDs (`ca-app-pub-3940256099942544~3347511713`). Before promoting to Play Store Production for live ad revenue, replace the test App ID in `android/app/src/main/res/values/strings.xml`, the test ad unit IDs in `src/native-admob.js`, and `pub-0000000000000000` in `store/site/app-ads.txt` with your real AdMob IDs, then re-run `npm run android:sync` and trigger a release build.
