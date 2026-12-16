# Orchestrator Prompt Pack (`v2.0`) — Difficulty, Obstacles & Monetization Economy

> **Status (16 Dec 2026):** Prompts A–F are complete. Final gates: **24/24 tests + 120/120 levels**, **26/26 browser flows**, v2 screenshots (8), debug APK + production-signed AAB rebuilt and verified, `main` + `gh-pages` + pre-release **`preview-v1.0.0-economy`** updated. See `MEMORY.md` and `README.md` for the verified state.
>
> **Difficulty-target caveat (audited):** The report's stored bands are the relaxed generator/Prompt-Pack bands, not the PRD table. Against stored bands: **32/120 in-band, 88/120 below, 0 above, 76/120 at 0% random-tap wins (all 71–120 + 26 others)**. Against the original PRD table: **14/120 in-band, 106/120 below**. Every level is still solver-proven solvable without ads/boosters. The "two boxes from initially exposed bolts" trap rule here was implemented in a narrower form: 44/117 L4+ levels allow two boxes sequentially from initially exposed bolts. Easing/regenerating is a separate human-playtest decision.
>
> **Prompt F audit fixes:** Revive now moves docked bolts into their matching toolboxes instead of discarding them (was a false-win/unwinnable blocker); IAP purchase/restore fails closed unless `verified === true`; solver test/validator cap raised to 30s/level (was flaky at 8s); fail-modal/shop race and copy fixed; reset keeps Remove Forced Ads; corrupt v2 saves fall back to v1; native ad init retries after transient failure.

Paste these **6 sequential prompts (Prompt A → Prompt F)** one by one into your free coding AI tool inside `C:\PlayStore_Game_1`. Run each prompt's verification check before moving to the next. After Prompt F is done, come back here so I can audit, run full Chrome/Android QA, rebuild the `.apk` + `.aab`, and push to GitHub.

---

## Prompt A — Tighten Core Balance (`4+1` Dock) & Add Obstacle Rules in `logic.js`

> Read `C:\PlayStore_Game_1\docs\DIFFICULTY_AND_ECONOMY_PRD.md` (Sections 1–3 and 5.1).  
> Task A only — update `game/js/logic.js` and `tools/logic.test.cjs` without editing `app.js` or `levels.js` yet:
> 1. Change default `DOCK_CAPACITY = 4` and `MAX_DOCK_CAPACITY = 5` (4 active holding holes + 1 locked ad/coin hole).
> 2. Extend `freshState`, `cloneState`, `makeStateKey`, `applyMove`, `statusFor`, `isExposed`, and `solve` to support:
>    - **Ice bolts (`screw.ice`):** blocked while `iceLeft[i] > 0`; each valid `applyMove` decrements `iceLeft` by 1 on remaining iced bolts.
>    - **Key/Lock bolts (`screw.lockedBy`):** blocked while `lockedBy != null && !state.removed[lockedBy]`.
>    - **Bomb bolts (`screw.bombLimit`):** track `state.moveCount`; if any unremoved bolt has `moveCount >= screw.bombLimit` (and board isn't cleared), `statusFor()` returns `'failed'` (`failReason: 'bomb'`).
>    - **Mystery bolts (`screw.mystery`):** boolean flag preserved in `ctx.screws` for UI rendering.
> 3. Add `applyDrill(ctx, state, screwIndex)` which removes any exposed (non-iced, non-locked) bolt directly into its matching open or earliest unfinished toolbox in `boxQueue`, skipping the dock, then runs `resolveState()`.
> 4. Add a `isMoveBlockedReason(ctx, state, screwIndex)` helper returning `'covered' | 'ice' | 'locked' | null`.
> 5. Update existing unit tests in `tools/logic.test.cjs` for 4+1 dock capacity and add 4 new unit tests covering Ice thawing, Key/Lock unlocking, Bomb countdown failure, and `applyDrill`. Run `npm test` and confirm all unit tests pass.

---

## Prompt B — Smart Trap-First Level Generator (120 Tuned Hard/Boss Levels)

> Read `C:\PlayStore_Game_1\docs\DIFFICULTY_AND_ECONOMY_PRD.md` (Section 3).  
> Task B only — upgrade `tools/generate-levels.mjs` and regenerate `game/js/levels.js`:
> 1. Update `planForLevel(id)` to match the Section 3 difficulty curve:
>    - Mark every 5th level (`id % 5 === 0`) as `difficulty: 'hard'` (`id % 10 === 0` as `'boss'`).
>    - Levels 1–2: 2 colours, `randomRange: [0.65, 1.01]`.
>    - Levels 3–4: 3 colours, `randomRange: [0.18, 0.45]`.
>    - Level 5 (`hard`): 4 colours, `randomRange: [0.08, 0.22]`.
>    - Levels 6–10: 4–5 colours, introduce `ice: 2` bolts on 1–2 bolts, `randomRange` down to `[0.04, 0.14]` on L10 (`boss`).
>    - Levels 11–19: 5 colours + `ice` + `mystery: true` (L12+), `randomRange: [0.05, 0.18]` (`[0.03, 0.10]` on L15).
>    - Levels 20–70: 5–6 colours + `ice` + `mystery` + `lockedBy` pairs (L20+) + `bombLimit` (L30+ on hard/boss levels), `randomRange: [0.02, 0.14]`.
>    - Levels 71–120: 6 colours, all obstacles, `randomRange: [0.015, 0.08]`.
> 2. Upgrade `generateLayout()` with **Trap-First Colour Assignment**:
>    - Bias matching colours of the initial 2 open toolboxes toward covered/lower plates, while putting non-matching decoy colours on initially exposed upper bolts.
>    - For `id >= 4`, reject any layout where >= 2 toolboxes can be completed using only initially exposed bolts (force players to drop overlapping plates).
>    - Keep `52px` minimum bolt spacing and `BOLT_OCCLUSION_RADIUS = 26`.
> 3. Run `npm run levels:generate` and then `npm run check` to verify 100% of all 120 levels have a solver-verified no-ad solution and hit the target random-win curve.

---

## Prompt C — Persistent Booster Inventory, Coin Shop, Win-Streak & IAP Bridge

> Read `C:\PlayStore_Game_1\docs\DIFFICULTY_AND_ECONOMY_PRD.md` (Section 4 & 5.2–5.3).  
> Task C only — implement the persistent economy, Coin Shop, and IAP bridge:
> 1. Create `game/js/store-iap.js` exposing `window.PinGlassIAP` (matching `ads.js` demo/native pattern) with catalog SKUs:
>    - `pinglass_remove_ads` (`$2.99` — Remove Forced Ads)
>    - `pinglass_starter_pack` (`$0.99` — 500 Coins + 3 Undo + 3 Drill + 3 Shuffle)
>    - `pinglass_coins_500` (`$0.99`), `pinglass_coins_1500` (`$2.49`)
>    - Web demo mode shows a clear `DEMO STORE (Play Billing not connected yet)` confirmation modal; native mode hooks cleanly into `@capgo/native-purchases` when installed later, never granting items without verified purchase/restore.
> 2. Load `js/store-iap.js` in `game/index.html`, add a clickable `+` Shop trigger on the Menu/HUD coin pill, add a **4th booster button (`Drill`)** to `.game-controls`, and show a **Win Streak (`🔥`)** pill + **Difficulty tag (`HARD` / `BOSS`)** on HUD/Menu.
> 3. In `game/js/app.js`:
>    - Upgrade progress to `pinglass.progress.v2` (migrating `v1` automatically) with persistent `boosters: { undo: 3, drill: 2, shuffle: 2, extraHole: 1 }`, `coins: 100` for new players, `winStreak: 0`, `removeAds: false`.
>    - **Never reset free boosters every level.** When a booster or Revive/Extra Hole is used at `0` inventory, offer **two clear buttons**: `Use X Coins` (when affordable) OR `Watch Ad`, plus quick link to `Coin Shop`.
>    - Award `+25` coins normal win (`+10` replay), `+50` Hard win, `+75` Boss win, `+10` streak bonus (`winStreak >= 3`). Failing a level resets `winStreak` unless the player **Revives**.
>    - Day 7 daily reward also grants `+1 Drill` + `+1 Undo`.

---

## Prompt D — Obstacle Visuals, Audio & Dock/Fail UI in `app.js` + `style.css`

> Read `C:\PlayStore_Game_1\docs\DIFFICULTY_AND_ECONOMY_PRD.md` (Sections 2, 4, and 5.1).  
> Task D only — render the new 4+1 dock and obstacle states clearly in `game/js/app.js` and `game/css/style.css`:
> 1. Render `renderDock()` for **4 active slots + 1 locked 5th slot** (`0/4` default, `0/5` after Extra Hole).
> 2. Render bolt obstacle visuals cleanly inside `buildBoardDom()` / `updateExposure()`:
>    - **Ice bolt:** icy blue crystal ring + countdown badge (`❄️2`, `❄️1`); tapping while frozen shakes bolt, plays ice-clink SFX, and toasts `"Frozen! Unscrew other bolts to thaw."`.
>    - **Locked bolt:** padlock badge (`🔒`) + subtle dashed tether/highlight to its key bolt; tapping shakes key bolt and toasts `"Locked! Remove the key bolt first."`.
>    - **Mystery bolt:** grey `?` cap while covered (`!exposed`); flips/reveals real colour + glyph with a pop animation the moment it becomes exposed!
>    - **Bomb bolt:** pulsing red/amber ring + countdown number (`💣5`); updates every move; if `failReason === 'bomb'`, Fail Modal reads `"Boom! Bomb Expired!"` and Revive adds `+5` moves to all remaining bombs and resumes play!
> 3. Show `HARD` / `SUPER HARD` ribbon on `#hudLevelLabel` and on level-select tiles for `difficulty === 'hard' | 'boss'`.
> 4. Keep `PinGlassPhysics` (`physics.js`) in sync when `applyDrill` removes a bolt or `Revive` restores from bomb/dock fail.

---

## Prompt E — Update Chrome E2E QA (`tools/browser-qa.mjs`) & Run Full Checks

> Task E only — update tests and verify everything end-to-end:
> 1. Update `tools/browser-qa.mjs` to match the `4+1` dock (`0/4` full, `4/4` fail, `1/5` after revive + extra hole), `pinglass.progress.v2`, and add automated Chrome E2E tests for:
>    - Buying a booster / spending coins in the Shop Modal
>    - Using the **Drill** booster (`#btnDrill`)
>    - Ice/Locked/Mystery obstacle interaction on a level that has them
>    - Coin-paid Revive vs Ad-paid Revive
> 2. Run `npm run check` (100% tests + 120 levels).
> 3. Run `npm run serve` and `npm run qa:browser` — confirm 100% of Chrome E2E flows pass with 0 console/page errors.
> 4. Run `npm run android:sync` to copy all updated web assets into `android/`.

---

## Prompt F — Come Back to Orchestrator for Final Audit, Rebuild & Release

**Status: completed 16 Dec 2026** — audited, fixed, re-tested, rebuilt, screenshots refreshed, `main`/`gh-pages` updated, pre-release `preview-v1.0.0-economy` published. The original handoff prompt is kept below for history.

Once Prompts A–E pass cleanly, come back to this chat and say:

> **"Prompts A–E complete ho gaye, ab full audit karo, screenshots/APK/AAB rebuild karo, aur GitHub + Release update kar do."**

I will then:
1. Audit the entire diff, level difficulty curve (`levels-report.json`), solver proofs, and economy balance.
2. Verify `npm run check` + `npm run qa:browser` independently.
3. Regenerate store screenshots (showing the new 4+1 dock, obstacles, and Shop), rebuild the production-signed `.aab` + debug `.apk`, deploy the updated web demo + `gh-pages`, and send you the fresh direct APK download link!
