# PinGlass: Color Screw Puzzle

**Folder:** `C:\PlayStore_Game_1`  
**Package ID:** `com.gurjeetgill.pinglass` (`versionCode 1`, `versionName 1.0.0`)  
**Repository:** `https://github.com/gurjeetsinghgill8-web/pinglass-puzzle`  
**Website & Privacy Policy:** `https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/`  
**Physics preview release:** `https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-physics`  
**Status date:** 16 December 2026 (offline physics + occlusion upgrade)

---

## 1. Run it now

From `C:\PlayStore_Game_1`:

```powershell
npm ci
npm run check
npm run serve
```

Open <http://127.0.0.1:4173/game/> in Chrome or Edge, or double-click `START_GAME.bat`.

- `npm run check` runs the 15 logic/physics tests and solver-validates all **120** levels.
- `npm run qa:browser` (with the server running) runs all **12** automated Chrome E2E flows.
- The browser build uses clearly labelled **DEMO** ad placeholders. The Android APK/AAB includes the compiled native AdMob test bridge (`@capacitor-community/admob` 9.0.1) and native share sheet (`@capacitor/share` 9.0.2).

## 2. Features

- **120 solver-checked levels** across 2 to 6 colours with tuned endgame difficulty (every level 71–120 has non-zero random playability and a verified no-ad solution). Every pair of bolt heads is at least 52px apart, and plates cover a bolt's full 23px head plus 3px clearance.
- **Offline 2D plate physics (Matter.js 0.20.0, bundled locally):** removing a plate's second-last bolt makes it swing/hang from the last bolt; the last bolt drops it under gravity with plate/wall collisions and glass clink SFX. If physics ever fails to load, the old CSS fallback still runs.
- **Two open toolboxes**, upcoming queue preview, 5-hole dock + locked 6th ad slot, automatic dock-to-toolbox chain.
- **Boosters & economy:** Undo, Shuffle (solver-verified), Extra Hole, Revive, +25 coins per win, 2× coins (rewarded), daily streak (10–50 coins), Web Audio SFX, haptics, confetti, Level 1 tutorial hand.
- **Challenge a Friend / Share:** Native Android share sheet (`@capacitor/share`) and browser share/clipboard fallback on both the Home screen and Win modal.

## 3. Ready-to-use local builds

- **Direct debug APK (install on phone):** <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/download/preview-v1.0.0-physics/pinglass-debug-v1.0.0.apk>
- **Signed release AAB (Play Console Internal/Closed Testing):** <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/download/preview-v1.0.0-physics/pinglass-release-v1.0.0-signed.aab>
- Local copies: `builds/pinglass-debug-v1.0.0.apk` and `builds/pinglass-release-v1.0.0-signed.aab`
- Production keystore (outside repo — back up safely!): `C:\Users\pc\AndroidKeys\pinglass-release.jks`

**Build note (16 Dec 2026):** both binaries in `builds/` were rebuilt from the final tested web build with the offline physics, circle-occlusion, and regenerated levels. The APK is debug-signed; the AAB is signed with your production release key. Both archives were checked to contain `physics.js`, `vendor/matter.min.js`, the new `levels.js`, and the updated `app.js`.

**Important before Production launch:** Both builds currently use Google's **test** AdMob IDs (`ca-app-pub-3940256099942544~3347511713`). Before promoting to Play Store Production for live ad revenue, replace the test App ID in `android/app/src/main/res/values/strings.xml`, the test ad unit IDs in `src/native-admob.js`, and `pub-0000000000000000` in `store/site/app-ads.txt` with your real AdMob IDs, then re-run `npm run android:sync` and trigger a release build.
