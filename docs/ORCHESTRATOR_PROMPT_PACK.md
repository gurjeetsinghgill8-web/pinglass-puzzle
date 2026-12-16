# Orchestrator Prompt Pack — PinGlass `v1.1` Realism & Physics Upgrade

> **Historical (physics preview, 16 Dec 2026).** Prompts 1–5 were completed for the physics preview. The current build supersedes it with the v2.0 difficulty/economy upgrade (see [`DIFFICULTY_PROMPT_PACK.md`](DIFFICULTY_PROMPT_PACK.md)): 24 tests, 26 browser flows, 8 screenshots, pre-release [`preview-v1.0.0-economy`](https://github.com/gurjeetsinghgill8-web/pinglass-puzzle/releases/tag/preview-v1.0.0-economy), and updated `main`/`gh-pages`. Real-device testing, billing and live ads are still pending.

Use these **5 small, sequential prompts** in your free coding AI tool. Run them **one by one in order** against `C:\PlayStore_Game_1`, and after each prompt verify the listed check before moving to the next. Once all 5 are done, come back here so I can run the full QA audit, rebuild the APK/AAB, and push to GitHub.

---

## Prompt 1 — Fix Bolt Occlusion & Blocked-Bolt Feedback (Core Bug Fix)

Paste this into your coding tool:

> Read `C:\PlayStore_Game_1\docs\REALISM_AND_PHYSICS_PRD.md` (Sections 1, 3.1, 3.3, and 4).  
> Task 1 only — fix bolt occlusion and blocked-bolt UX without changing package ID, AdMob, or Share code:
> 1. In `game/js/logic.js`, add `BOLT_RADIUS = 23`, `OCCLUSION_CLEARANCE = 3`, `BOLT_OCCLUSION_RADIUS = 26`, and `circleIntersectsPlate(plate, wx, wy, radius)` using exact circle-to-rounded-rectangle distance. Update `buildLevel()` so `covers[screw.index]` uses `circleIntersectsPlate(plates[p], screw.wx, screw.wy, BOLT_OCCLUSION_RADIUS)` instead of `pointInPlate()`. Export `BOLT_OCCLUSION_RADIUS` and `circleIntersectsPlate`.
> 2. In `game/js/app.js` and `game/css/style.css`, separate `.screw` elements from `.plate` elements inside `#board` (`plate` z-index `10 + plateIndex * 2`, `screw` z-index `10 + plateIndex * 2 + 1`, `#board` `overflow: hidden`) so upper plates visually sit above lower bolts.
> 3. Do NOT set `pointer-events: none` on `.screw.covered`. Instead, when a player clicks a covered bolt (`!L.isExposed(...)`), trigger a `blocked-shake` animation on the bolt, a brief `blocking-flash` border glow on the covering upper plate(s), a short clink sound in Web Audio, and a toast `"Blocked by an upper glass plate!"`.
> 4. Add a `.screw::before` invisible touch target (`inset: -12px`) so bolts are easy to tap on phones, and strengthen upper-plate shadows/frosting so depth order is obvious.
> 5. Add a unit test in `tools/logic.test.cjs` proving a bolt whose edge (not center) overlaps an upper plate is marked covered (`isExposed === false`), then run `npm run check`.

**Check before continuing:** `npm run check` must pass all tests + 120 levels (note: if any existing level fails because circle occlusion uncovered/covered differently, regenerate or adjust in Prompt 4 — note which level IDs if any!).

---

## Prompt 2 — Add Offline `Matter.js` 2D Rigid-Body Physics Engine

Paste this into your coding tool:

> Read `C:\PlayStore_Game_1\docs\REALISM_AND_PHYSICS_PRD.md` (Section 3.2 and Section 4).  
> Task 2 only — add offline 2D physics for plates and single-bolt hinges:
> 1. Install `matter-js` (`npm install matter-js --save-exact`) and copy `node_modules/matter-js/build/matter.min.js` to `game/js/vendor/matter.min.js` (zero CDN links; must work offline). Load `<script src="js/vendor/matter.min.js"></script>` and `<script src="js/physics.js"></script>` in `game/index.html` right before `js/app.js`.
> 2. Create `game/js/physics.js` exposing `window.PinGlassPhysics` with:
>    - `initBoard(ctx, state, callbacks)` creating a `Matter.Engine` (`gravity.y = 1.55`, `constraintIterations: 10`, `positionIterations: 10`, `velocityIterations: 10`), static side walls at `x = -10` and `x = 730`, dynamic chamfered rectangle bodies for every non-cleared plate, and `Matter.Constraint` hinge pins (`stiffness: 1.0`, `length: 0`) for every unremoved bolt.
>    - Safe collision categories so overlapping stacked plates do NOT explode apart at spawn, while non-overlapping plates in the same plane collide and block/deflect naturally.
>    - `removeBolt(screwIndex)` removing that bolt's constraint, waking bodies (`Body.setSleeping(b, false)`), applying a tiny torque impulse when dropping to 1 bolt so the plate hinges and swings realistically under gravity, and letting 0-bolt plates fall smoothly below `y = 1060` before firing `onPlateExited(plateIndex)`.
>    - `collisionStart` listener throttled (~90 ms) firing `onCollision(impact)` for glass clink SFX.
>    - `step()` / `requestAnimationFrame` loop and `destroy()` / `rebuildFromState(ctx, state)` for clean restarts and Undo.

---

## Prompt 3 — Wire `PinGlassPhysics` into `app.js` & Tactile Audio

Paste this into your coding tool:

> Read `C:\PlayStore_Game_1\docs\REALISM_AND_PHYSICS_PRD.md` (Sections 3.2 & 3.3).  
> Task 3 only — connect `PinGlassPhysics` to `game/js/app.js`:
> 1. Replace CSS `.plate.dropping` teleportation with `PinGlassPhysics` transforms on each `.plate` element (`left/top/transform: translate3d(...) rotate(...)`). Keep `.plate` visually crisp (no `opacity: 0` fade inside the board; let `#board { overflow: hidden }` clip plates cleanly as they fall out the bottom).
> 2. When `makeMove(index)` removes a bolt, immediately call `PinGlassPhysics.removeBolt(index)` so 1-bolt plates swing/hinge around their remaining anchored bolt while the `.screw` stays pinned at `(wx, wy)` on `#board`.
> 3. When `performUndo(s)` restores a snapshot, call `PinGlassPhysics.rebuildFromState(s.ctx, s.state)`. When `applyShufflePlan` re-colours bolts, update existing `#board .screw` elements cleanly without resetting plate physics.
> 4. Add a crisp `'clink'` sound in `playSound()` for plate-to-plate collisions and blocked-bolt taps.
> 5. Ensure graceful fallback if `PinGlassPhysics` or `Matter` is ever unavailable.
> 6. Run `npm run check`, start `npm run serve`, and run `npm run qa:browser` to confirm all automated Chrome E2E flows pass.

---

## Prompt 4 — Upgrade Level Generator & Tests for Circle Occlusion + Screw Spacing

Paste this into your coding tool:

> Read `C:\PlayStore_Game_1\docs\REALISM_AND_PHYSICS_PRD.md` (Sections 3.4 & 4).  
> Task 4 only — upgrade `tools/generate-levels.mjs`, `tools/logic.test.cjs`, and `tools/browser-qa.mjs`:
> 1. In `tools/generate-levels.mjs`:
>    - Update `placeUpper()` to measure coverage using `L.circleIntersectsPlate(plate, screw.wx, screw.wy, L.BOLT_OCCLUSION_RADIUS)`.
>    - Enforce a minimum bolt-to-bolt spacing (`>= 52 px`) across all plates in a level so two bolts never overlap visually or cause ambiguous taps.
>    - Regenerate all 120 levels (`npm run levels:generate`) keeping levels 71–120 in the tuned `> 0` random-win range and 100% solver-verified.
> 2. In `tools/browser-qa.mjs`, add a test verifying that clicking a covered bolt does NOT remove it (and shows blocked feedback / leaves bolt count unchanged).
> 3. Run `npm run check` and `npm run qa:browser` (with `npm run serve` running) and fix any failures.
> 4. Run `npm run android:sync` so `android/` has the latest web bundle, `matter.min.js`, and `physics.js`.

---

## Prompt 5 — Bring Back to Orchestrator for Final Verification & APK/AAB Build

Once Prompts 1–4 are complete, come back to this chat and say:

> **"Prompts 1–4 complete ho gaye, ab full QA check karo, screenshots/APK/AAB rebuild karo, aur GitHub + Release update kar do."**

I will then:
1. Audit the git diff line-by-line for physics bugs, solver holes, offline safety, and AdMob/Share regressions.
2. Run `npm run check` and `npm run qa:browser` independently.
3. Regenerate store screenshots if UI changed, rebuild the production-signed `.aab` + debug `.apk`, update GitHub `main` + `gh-pages` + GitHub Release APK link so you can test the upgraded build on your phone right away!
