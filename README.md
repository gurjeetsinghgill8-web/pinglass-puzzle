# BoltJam — PlayStore Game #1

**Folder:** `C:\PlayStore_Game_1`  
**Working title:** BoltJam: Color Screw Puzzle  
**Status date:** 15 December 2026  
**Current phase:** fresh project foundation + Android packaging + GitHub Actions workflow done. The playable game is still the salvaged browser prototype; the new PRD rules (five-hole dock, coins, revive, etc.) are not implemented yet.

> The old Nutsprout project is retired. Only its reusable game code, solver, tests, level generator, local server, ad bridge and privacy/site drafts were carried over and rebranded. The old plan documents, branding, assets and folder were removed. Read [`PRODUCT_UPGRADE.md`](PRODUCT_UPGRADE.md) for the full keep/delete/new record.

---

## 1. Run the web prototype (60 seconds)

From this folder:

```powershell
npm ci
npm run check
npm run serve
```

Open <http://127.0.0.1:4173/game/> in Chrome or Edge. Or double-click `START_GAME.bat`.

The browser game still follows the old salvaged rules (colour boxes, stars, hint/undo). It will be upgraded to the new PRD in Module 1. Ads are **demo placeholders only** — no real ad network is called.

---

## 2. What is in this folder

| Path | What it is |
|---|---|
| `PRODUCT_UPGRADE.md` | Master upgrade plan: what was kept/deleted from the old project, latest stack, gap list, module roadmap |
| `docs/PRD.md` | New product requirements for BoltJam (new blueprint) |
| `docs/BUILD_AND_RELEASE.md` | Capacitor Android setup, GitHub Actions, signing keystore, Play release checklist |
| `game/` | Playable HTML5 browser prototype (24 solver-checked levels, demo ads) |
| `game/js/logic.js` | Game rules + DFS solver, shared by game, tests and generator |
| `game/js/levels.js` | Generated levels (do not hand-edit) |
| `game/js/app.js` | UI controller, menus, modals, saving, sound |
| `game/js/ads.js` | Demo/native ad bridge (currently demo mode only) |
| `tools/` | Local server, level generator, validator, tests, asset-rendering HTML |
| `android/` | Capacitor 9 Android project (generated; app identity is a placeholder) |
| `.github/workflows/android-build.yml` | Cloud CI: tests + debug APK + signed release AAB |
| `assets/` | New working icon, feature graphic, adaptive icon/splash sources, `assets/README.md` |
| `store/site/` | Privacy-policy / developer-site draft and app-ads.txt template (links still need final hosting) |
| `store/data-safety-worksheet.md` | Draft Data Safety answers for Play Console |
| `assets/README.md` | Asset sources and regeneration commands |
| `MEMORY.md` | Current decisions, facts, pending inputs, next steps |
| `CLAUDE.md` | Instructions for future AI sessions |
| `START_GAME.bat` | Opens the local browser prototype |

---

## 3. Android / cloud build

Already generated and configured:

- Capacitor **9.2.0** Android project in `android/`.
- App name `BoltJam`, placeholder package ID **`com.yourstudio.boltjam`**.
- min SDK 26, compile/target SDK 37, AGP 9.4.1, Gradle 9.8.2, JDK 21.
- Portrait orientation.
- New BoltJam launcher icon, adaptive icon and splash screen resources generated.
- GitHub Actions workflow for a debug APK and a signed release AAB.

Read [`docs/BUILD_AND_RELEASE.md`](docs/BUILD_AND_RELEASE.md) before building. You must set up signing secrets in GitHub and use your own keystore. Never commit the keystore or passwords.

**Not verified yet:** no Gradle build was run on this PC (no Java/Android SDK installed), and the GitHub workflow has not been executed yet. Do not call an AAB/APK "working" until it has actually built.

---

## 4. Honest status

### Done in this folder

- Old project audited, useful pieces carried into a fresh BoltJam project and rebranded; old folder removed.
- New upgrade plan and new PRD written.
- All 24 old levels still pass the solver validator; logic tests pass after the rebrand.
- Capacitor 9 Android project added and synced.
- Portrait config, placeholder package ID, signing hooks and new launcher/splash assets added.
- CI workflow and signing instructions written.
- BoltJam draft icon, adaptive icon, splash and feature graphic generated; old branded screenshots removed.
- Privacy-policy and data-safety drafts rebranded.
- Local Git repository initialised with an initial commit (not yet pushed to GitHub).

### Not done yet

- New gameplay rules from the new PRD: five-hole dock, toolboxes, +25 coins, daily streak, revive, 2× coins, extra hole, booster refill, shuffle, 100+ procedural levels.
- Real AdMob integration with test ads and UMP consent.
- Matching share feature and Remove Ads placeholder.
- Final name and package ID; the current one is a placeholder and must not be uploaded.
- Hosting the privacy site and app-ads.txt with real details.
- Final store screenshots and listing copy (the old screenshots were removed and must be regenerated after Module 1).
- Real device QA.
- A verified APK/AAB build, Play Console upload, closed testing and production.
- Any earnings (none yet).

---

## 5. Next steps in order

1. **Play the prototype** in Chrome/Edge and note anything confusing.
2. **Decide the final name and package ID.** Tell the AI or update `android/` yourself; do not upload with `com.yourstudio.boltjam`.
3. **Confirm the five-hole rule** in `PRODUCT_UPGRADE.md` section 7 (toolboxes + 5-slot overflow dock).
4. **Push to a private GitHub repo and run the workflow** with `debug`, then `release` after adding the four signing secrets.
5. **Module 1:** rebuild the gameplay loop to the new PRD; update solver/tests; browser playtest.
6. Then Module 2 (procedural levels), Module 3 (economy/juice), Module 4 (AdMob test ads + UMP), Module 5 (share/IAP placeholder), Module 6 (store/release).

---

## 6. Safety notes

- The ads in the browser prototype are **placeholders**. Do not describe them as real monetization.
- Do not add live AdMob IDs or remove the demo labels without the owner's explicit instruction. Start with Google test IDs.
- Do not commit signing keys, Play Console passwords or API secrets.
- Never click your own live ads, never ask testers to click ads, and never buy installs/reviews.
- All art, names, audio and code here must remain original; check the "BoltJam" name and trademark before launch.
- Policies and tool versions checked on 15 December 2026 can change; re-check official pages before submission.
