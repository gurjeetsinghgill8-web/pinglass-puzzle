# PinGlass: Color Screw Puzzle

**Folder:** `C:\PlayStore_Game_1`  
**Package ID:** `com.gurjeetgill.pinglass` (`versionCode 1`, `versionName 1.0.0`)  
**Repository:** `https://github.com/gurjeetsinghgill8-web/pinglass-puzzle`  
**Website & Privacy Policy:** `https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/`  
**Playable web demo:** `https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/play/`  
**v2.0 difficulty/economy preview release:** `https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-economy`  
**Status date:** 16 December 2026 (v2.0 difficulty, obstacles, persistent boosters, Coin Shop, 4+1 dock — built, tested, released as a pre-release; real-device test and Play Billing still pending)

---

## 1. Run it now

From `C:\PlayStore_Game_1`:

```powershell
npm ci
npm run check
npm run serve
```

Open <http://127.0.0.1:4173/game/> in Chrome or Edge, or double-click `START_GAME.bat`.

- `npm run check` runs **24 tests** (21 logic/physics + 3 IAP-bridge tests) and solver-validates all **120** levels. The solver test has a 30-second per-level budget because L65/L96/L107 need up to ~140k solver nodes; the earlier 8-second cap was flaky under load.
- `npm run qa:browser` (with the server running) runs **26** automated Chrome E2E flows.
- The browser build uses clearly labelled **DEMO** ad placeholders and a clearly labelled demo IAP store. The native bridge uses Google **test** AdMob IDs; Play Billing is not connected in this build, so native packs never grant items without a verified purchase.
- To try the v2 build on a phone, install the rebuilt debug APK linked below. The earlier `preview-v1.0.0-physics` pre-release does **not** include the 4+1 dock, obstacles, persistent boosters, or Shop.

## 2. Features

- **120 solver-checked levels with a 4+1 dock and a trap-first colour bias.** Levels 1–2 are gentle onboarding; 3–4 bring dock risk; every 5th level is HARD and every 10th is SUPER HARD. Ice bolts arrive at 6, mystery bolts at 12, key/lock pairs at 20, bomb bolts at 30, six-colour sets at 46, and all four obstacles combine from 71. Every pair of bolt heads is at least 52px apart, occlusion uses the full 26px radius, and every level has a solver-checked no-ad path.
- **Offline 2D plate physics (Matter.js 0.20.0, bundled locally):** removing a plate's second-last bolt makes it swing/hang from the last bolt; the last bolt drops it under gravity with plate/wall collisions and glass clink SFX. If physics ever fails to load, the old CSS fallback still runs.
- **Four persistent boosters + Coin Shop:** new players get 3 Undo, 2 Drill, 2 Shuffle, 1 Extra Hole and 100 coins. Boosters do not reset each level; at 0 you can spend coins or watch an optional ad, and the Coin Shop sells coin bundles. Drill sends any exposed bolt straight to its matching toolbox and skips the dock. Win streak, daily rewards (day 7 adds +1 Drill and +1 Undo), Hard/Boss coin payouts, replay reward and 2× coins all work. Demo IAP packs (Remove Forced Ads, Starter Pack, coin packs) sit behind a clearly labelled demo confirmation; native billing is not connected yet.
- **Obstacle feedback:** ice countdown rings thaw one step per move, mystery bolts show `?` until uncovered, padlocked bolts highlight their key, and bomb bolts tick down and fail the level at zero. Revive **moves up to three docked bolts into their matching toolboxes** (it must not discard them — that would make some boxes impossible to fill) and adds +5 moves to every active bomb.
- **Two open toolboxes**, upcoming queue preview, 4 active holding holes + one unlockable 5th, automatic dock-to-toolbox chain.
- **Challenge a Friend / Share:** Native Android share sheet (`@capacitor/share`) and browser share/clipboard fallback on both the Home screen and Win modal.

**Difficulty tuning note (audited 16 Dec 2026):** The target bands are not fully met.
- Against the **generator / Prompt Pack bands stored in `tools/levels-report.json`**: **32/120 in-band, 88/120 below, 0 above; 76/120 measure 0% random-tap wins** (all of 71–120 plus 26 others).
- Against the **PRD table** (stricter in most rows, including L6–9 0.12–0.25, L30–70 0.03–0.12 and L20/L25 spikes): **14/120 in-band, 106/120 below**; all 1–29 are in-band only under the relaxed generator bands, not the PRD (16 of L1–29 miss the PRD table).
- Every level is still solver-proven solvable without ads or boosters. The implemented trap rule only rejects layouts where **both initially open boxes** can be filled from initially exposed bolts (0/117 L4+ fail this); it does not implement the stricter Prompt Pack wording, and **44/117** levels let a player complete two boxes sequentially from initially exposed bolts. Trap bias is soft, not "decoys always on top".
- Human playtesting is still required, especially for the 0% late-game plateau, the mystery-bolt information gap and the 70px touch target overlapping 52px-spaced bolts. Easing boxes/obstacles is a separate owner decision.

## 3. Ready-to-use local builds

- **Direct debug APK (install on phone):** <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/download/preview-v1.0.0-economy/pinglass-debug-v1.0.0.apk> — 26,986,919 bytes; SHA-256 `8E39BD660DBD40B53BD4B6FA450A0EE7CED279EDBBC80FE90C072623413B37D6`.
- **Signed release AAB (Play Console Internal/Closed Testing):** <https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/download/preview-v1.0.0-economy/pinglass-release-v1.0.0-signed.aab> — 16,783,831 bytes; SHA-256 `1BC03C8C5FA9230114686B36BC03F8B2F99536B4E90B2823EF7A48EE5500EBA6`.
- Local copies: `builds/pinglass-debug-v1.0.0.apk` and `builds/pinglass-release-v1.0.0-signed.aab`; details in `builds/README.md`.
- Production keystore (outside repo — back up safely!): `C:\Users\pc\AndroidKeys\pinglass-release.jks`.

**Build note (16 Dec 2026):** these binaries are the **v2.0 difficulty/economy build**. Both embed the tested `app.js` (with the Revive accounting fix), `logic.js`, `levels.js`, `store-iap.js` and native bridge; asset hashes match the working tree. The debug APK is debug-signed; the AAB is signed with the production release key and passes `jarsigner -verify`. Both still use Google **test** AdMob IDs and `versionCode 1`; do **not** upload to Play Production.

**Important before Production launch:** replace the test App ID in `android/app/src/main/res/values/strings.xml`, the test ad unit IDs in `src/native-admob.js`, and `pub-0000000000000000` in `store/site/app-ads.txt` with real AdMob IDs, connect and test Play Billing, bump the version, and re-run `npm run android:sync` + the release build.

## 4. Verified vs. pending (16 Dec 2026)

Verified locally:
- 24/24 unit tests; 120/120 solver validations with replay; 26/26 automated Chrome flows (exit 0); all 8 screenshots regenerated from the v2 UI.
- Revive regression fixed and verified: Level 3 and Level 30 dock-fail → Revive → completion ends with every toolbox at 3 and dock empty; no bolt is discarded.
- Debug APK + production-signed AAB rebuilt; signatures verified; embedded v2 assets hashed to match the tested sources.
- `main` committed/pushed; `gh-pages` site + `/play/` demo redeployed; GitHub pre-release `preview-v1.0.0-economy` published with both binaries.
- Remote checks: release APK/AAB downloaded and SHA-256 matched (`8E39BD…`, `1BC03C…`); the live `/play/` demo passed **26/26** Chrome flows; deployed `app.js`, `levels.js`, `logic.js` and `store-iap.js` hashes match local.
- CI run `49756793757` (v2 push) passed web tests + debug APK; the signed-release job was skipped as expected; Pages run `49756886500` succeeded. The tag-triggered signed-AAB CI path is still unexercised.

Not verified / still pending:
- Real-phone install, touch feel, physics performance, level fairness/difficulty playtest, safe areas.
- Native test ads, UMP consent/privacy options form and banner sizing on a device.
- Play Billing (not connected; packs are demo-only in the browser and unavailable natively).
- Tag-triggered CI signed-AAB workflow (local build verified instead); Play Console upload/closed testing; live AdMob IDs; final name/version bump.
- Store screenshots show the demo Coin Shop; regenerate that one screenshot after billing is connected.

## 5. Documentation

- `MEMORY.md` — current source of truth, decisions, pending owner inputs, next steps.
- `docs/BUILD_AND_RELEASE.md` — build, signing, CI and release details.
- `docs/DIFFICULTY_AND_ECONOMY_PRD.md` — v2 diagnosis, targets and economy blueprint (with audit corrections).
- `store/listing.md` — Play Store listing draft and asset checklist.
- `assets/README.md` — asset inventory and screenshot notes.
- `builds/README.md` — binary sizes, SHA-256 hashes and warnings.
