# Product Development & Engineering Spec — PinGlass Realism & 2D Physics Upgrade (`v1.1`)

**Role of this document:** Complete product, physics, and engineering specification for upgrading **PinGlass: Color Screw Puzzle** (`com.gurjeetgill.pinglass`) from static CSS animations to realistic, tactile 2D screw-and-plate physics and airtight bolt occlusion.  
**Owner:** Gurjeet Singh Gill (`gurjeetsinghgill8@gmail.com`)  
**Codebase root:** `C:\PlayStore_Game_1`  
**Companion prompt guide:** [`docs/ORCHESTRATOR_PROMPT_PACK.md`](ORCHESTRATOR_PROMPT_PACK.md)

---

## 1. Real-Device Bug Audit (Root Causes Found in Current `v1.0.0` Code)

Testing `pinglass-debug-v1.0.0.apk` on a real Android phone revealed why gameplay currently feels artificial ("unrealistic"):

### Bug 1 — Bolts covered by an upper plate can still be unscrewed
- **Where:** `game/js/logic.js` (`buildLevel`, lines 136–143 & `pointInPlate`, lines 182–191) and `tools/generate-levels.mjs` (`placeUpper`, lines 219–252).
- **Root cause:** Occlusion checks only whether the **exact 1-pixel center** `(screw.wx, screw.wy)` of a bolt lies inside an upper plate (`pointInPlate`). Visually, each bolt is a **46 px diameter circle** (`radius = 23 px` in `game/css/style.css:2280-2285`). When an upper plate overlaps 30%–90% of a bolt's head without touching its exact center pixel, `isExposed()` still returns `true`, letting the player tap and remove a bolt straight through a solid overlapping glass plate.
- **Secondary cause:** All `.plate` elements have `pointer-events: none` (`style.css:860`), and `.screw.covered` has `pointer-events: none` (`style.css:940`), so there is no visual/audio explanation when a player taps a blocked bolt, and edges of higher plates don't block taps on lower bolts.

### Bug 2 — Plates vanish/teleport downwards instead of obeying gravity, hinges, and collisions
- **Where:** `game/css/style.css` (`.plate.dropping`, lines 903–908) and `game/js/app.js` (`dropPlateDom`, lines 945–953).
- **Root cause:** There is **no 2D physics engine**. Plates stay completely frozen until the final bolt is removed, then `.plate.dropping` plays a fake 600 ms CSS `translateY(560px) rotate(+17deg); opacity: 0;` and deletes the DOM element.
- **Unrealistic symptoms:**
  1. **No single-bolt hinge/pivot:** Removing 1 of 2 bolts leaves the plate frozen horizontally in mid-air instead of swinging/hanging under gravity around the remaining bolt.
  2. **Ghost pass-through ("plate ke niche plate/bolt par atakti nahi"):** Freed plates ignore every plate, bolt, and board wall underneath them and simply fade out.
  3. **No collision clatter or physical interaction:** Plates never bump, tilt, slide, or rest against lower obstacles.

### Bug 3 — Weak visual depth & blocked-bolt readability
- **Where:** `game/css/style.css:854-896` and `game/js/logic.js:47-53`.
- **Root cause:** Plates use low opacity (`0.14–0.16` alpha) with uniform borders, making it difficult to tell at a glance which plate sits on top of which, and covered bolts (`opacity: 0.32`) have no lock/frost cue or tap-rejection feedback.

### Bug 4 — Small mobile touch targets on bolts
- **Where:** `game/css/style.css:2280-2285`.
- **Root cause:** On a `720×1280` stage scaled down to a `360 px` phone width (`0.5×`), a `46×46 px` `.screw` becomes `23×23` CSS pixels — well below the 48 dp mobile usability guideline.

---

## 2. Deep Research: How Top Screw-Puzzle Games Solve Realism Without Unsolvable Deadlocks

Top-grossing Android puzzle games in this genre (*Screw Jam*, *Wood Nuts & Bolts*, *Unscrew Puzzle*) rely on **three strict engineering rules**:

1. **Circle-vs-Rounded-Rectangle Occlusion (Never Point-Only):**
   - A bolt is only exposed if **zero active upper plates** intersect the bolt's circular body `(wx, wy, R_block)` (where `R_block = boltVisualRadius + clearance`, e.g., `23 + 3 = 26 px` in stage coordinates).
   - Both `logic.js` (runtime + solver) and `tools/generate-levels.mjs` must use the **exact same circle-vs-rounded-rect function**.

2. **Real 2D Rigid-Body Physics (`Matter.js`) with Layered Collision Filtering:**
   - Use **Matter.js** (`matter.min.js`, MIT license, ~85 KB minified, bundled locally in `game/js/vendor/matter.min.js` — **zero CDN/network dependency**, 100% offline!).
   - Each plate is a dynamic `Matter.Bodies.rectangle(x, y, w, h, { chamfer: { radius }, restitution: 0.22, friction: 0.12, frictionAir: 0.015, density: 0.002 })`.
   - Each unremoved bolt belonging to a plate creates a `Matter.Constraint` pinning that plate at local offset `(screw.x - w/2, screw.y - h/2)` to world point `(wx, wy)` (`stiffness: 1.0`, `length: 0`).
   - **What happens as bolts are removed:**
     - **2+ bolts left:** Plate is rigidly fixed (micro-vibration/jiggle on bolt removal).
     - **1 bolt left:** Plate automatically **swings/pendulums under gravity** around that single bolt!
       - *Crucial rule:* Configure `Matter.Engine` with `constraintIterations: 10, positionIterations: 10, velocityIterations: 10` so constraints do not stretch or sag like rubber bands.
       - *Wake sleeping bodies:* Whenever a bolt is removed, wake nearby/connected bodies (`Matter.Body.setSleeping(body, false)`).
     - **0 bolts left:** All constraints on the plate are gone -> gravity drops the plate smoothly!

3. **Handling Plate-on-Plate / Plate-on-Bolt Collisions Safely ("Atakna" vs Solver Solvability):**
   - **Why naive full-collision breaks puzzles:** If every lower plate and bolt is a hard static wall for falling upper plates, a falling upper plate can get **permanently wedged** on a lower bolt or plate even though the mathematical DFS solver (`logic.js`) assumed the plate fell away. That creates **impossible/deadlocked levels**!
   - **The Production Solution (Two-Tier Collision Design):**
     1. **Same-Plane & Board Collisions (Always Realistic):**
        - Give the board left/right angled side walls (invisible in `#board` bounds `x = 12..708`) and **no bottom floor** (open chute at `y > 965` so cleared plates fall down past the board edge and fade out cleanly once below the board!).
        - Plates in the **same depth group** (or adjacent layers within the same collision group) **physically collide, bounce, tilt, and slide off each other** using Matter.js `collisionFilter`!
     2. **Pin-Bump / Deflection vs Catching ("Atakna"):**
        - **Option A (Recommended — *Screw Jam* Standard, 100% Solver-Safe):**
          - Upper plates sit in higher Z-planes (`category` per layer band) so they do **not** permanently jam on lower-layer bolts, **while** plates in the same layer band + board walls physically collide and deflect!
          - When a plate has **1 bolt left**, it swings down under gravity; if another plate in the same layer band is underneath it, it **stops/rests against that plate** (`"wahan jakar atak jaati hai"`) until the blocking plate falls or swings out of the way!
          - **Bonus realism:** Because a swinging 1-bolt plate physically rotates out of its original `rect`, any lower bolt that is **no longer covered** by the rotated/moved plate geometry (`isExposedDynamic()`) visually unlocks — *or* keep `logic.js` deterministic by checking overlap in `logic.js` only against non-cleared plates at their canonical pose if using the DFS solver, OR keep plates in **2+ bolt / 1-bolt static-safe** poses until cleared! (Wait — **recommend deterministic rule for v1.1:** `isExposed()` unlocks a lower bolt when all overlapping upper plates are **cleared (0 bolts left)** OR **swung clear by > threshold if physics-verified**, with **"all overlapping upper plates cleared" as the primary rule** so `logic.js`, `solve()`, `Shuffle`, and all 120 levels remain 100% mathematically guaranteed solvable!)
        - **Option B (Hardcore *Wood Nuts & Bolts* — Physical Pin Jamming):**
          - Unremoved bolts have small circular physics pins that plates **can** collide with and rest on.
          - **Requirement if Option B is chosen:** Only use Option B for **hand-tested or physics-simulated levels** (or add a "Shake / Nudge" booster and allow re-testing with a physics-in-the-loop solver), otherwise random procedural levels will deadlock.
        - **Verdict for PinGlass v1.1:** Implement **Option A (1-bolt hinge swing + gravity + same-layer plate collision/resting + board wall bounce + glass collision SFX)** first so **every single one of the 120 levels stays 100% solvable** while looking and feeling genuinely physical!

---

## 3. Exact Technical Specifications per Module

### 3.1 `game/js/logic.js` — Airtight Circle-vs-RoundedRect Occlusion
1. Add constant `BOLT_RADIUS = 23` and `OCCLUSION_CLEARANCE = 3` (total `BOLT_OCCLUSION_RADIUS = 26`).
2. Add `circleIntersectsPlate(plate, wx, wy, radius)`:
   - Transform `(wx, wy)` into `plate` local coordinates `(p.x, p.y)` using `inversePointInPlate(plate, wx, wy)`.
   - Compute distance from `(p.x, p.y)` to the **rounded rectangle** `[0..plate.w] × [0..plate.h]` with corner radius `r = clamp(plate.radius, 0, Math.min(plate.w, plate.h) / 2)`:
     - Clamp `(p.x, p.y)` to inner core rectangle `[r .. plate.w - r] × [r .. plate.h - r]` -> `(cx, cy)`.
     - Distance from `(p.x, p.y)` to inner core boundary point: let `dx = p.x - cx`, `dy = p.y - cy`, `dist = Math.hypot(dx, dy)`.
     - Signed distance to rounded-rect surface = `dist - r`.
     - Circle intersects rounded-rect iff `dist <= r + radius`!
3. Update `buildLevel(level)` lines 137–143 to use `circleIntersectsPlate(plates[p], screw.wx, screw.wy, BOLT_OCCLUSION_RADIUS)` instead of `pointInPlate(...)`.
4. **Hard rule:** Keep `isExposed(ctx, screwIndex, removed)` as the **single source of truth** for both UI click handling and the DFS solver (`solve()`). Never allow a tap on a bolt when `isExposed(...) === false`.
5. Export `BOLT_OCCLUSION_RADIUS` and `circleIntersectsPlate` on `BoltJamLogic`.

### 3.2 `game/js/physics.js` (NEW) + `game/js/vendor/matter.min.js` (NEW)
1. Install `matter-js` (`npm install matter-js --save-exact` or copy `node_modules/matter-js/build/matter.min.js` to `game/js/vendor/matter.min.js`). **Never load from a CDN.**
2. Create `window.PinGlassPhysics` in `game/js/physics.js`:
   - `initBoard(boardEl, levelCtx, onPlateExited, onCollision)`:
     - Creates `Matter.Engine.create({ gravity: { x: 0, y: 1.55 }, constraintIterations: 10, positionIterations: 10, velocityIterations: 10 })`.
     - Adds static left/right wall segments at `x = -10` and `x = 730` (stage width is `720px`) so swinging/falling plates stay inside the screen horizontally and bounce off the frame instead of clipping off-side.
     - For each plate `plateIndex` in `levelCtx.plates`:
       - Create `Matter.Body` (`Bodies.rectangle(plate.x, plate.y, plate.w, plate.h, { angle: plate.rad, chamfer: { radius: Math.min(plate.radius, plate.w/2, plate.h/2) }, restitution: 0.22, friction: 0.14, frictionAir: 0.015, density: 0.002 })`).
       - **Collision filtering:** Group plates into 2–3 depth bands or give same-tier plates colliding masks (`collisionFilter: { category: bit, mask: WALL_BIT | bit }`) so co-planar / nearby plates **collide and block each other realistically**, while deep stacked plates don't explode out of overlap at frame 0!
       - **Initial overlap safety check:** If two plates in the same collision band overlap at spawn (`Matter.Query.collides`), put them in different collision categories at `buildLevel` / `initBoard`! *(Critical! Otherwise overlapping glass plates would violently push each other apart on level start!)*
       - For each unremoved screw on that plate, attach a `Matter.Constraint` (`bodyA: plateBody, pointA: rotatedOffset, pointB: { x: screw.wx, y: screw.wy }, stiffness: 1.0, length: 0`).
   - `removeBolt(screwIndex)`:
     - Removes the `Constraint` for `screwIndex`.
     - Wakes up all bodies (`Body.setSleeping(b, false)`).
     - Applies a tiny realistic torque impulse (`0.0008` angular nudge) when dropping to 1 bolt so the plate immediately swings naturally even if perfectly vertical/horizontal!
     - When `0` constraints remain on a plate, marks it as `falling = true` so it falls under gravity and triggers `onPlateExited(plateIndex)` once `body.position.y > 1060` (below the board/dock visual clip zone!).
   - `step(dt)`:
     - Runs fixed-timestep `Matter.Engine.update(engine, Math.min(dt, 16.67))` (or 2 substeps for stability at 60 FPS).
     - Returns array of `{ plateIndex, x, y, angleDeg }` so `app.js` updates DOM `.plate` transforms (`translate3d(...) rotate(...)`) smoothly every `requestAnimationFrame`.
     - **Important DOM coordinate rule:** Because `.screw` elements are currently *children* of `.plate` in `app.js`, when a `.plate` rotates/hinges on 1 remaining bolt, its remaining `.screw` child would rotate visually unless either:
       - Bolt head stays pinned at `(screw.wx, screw.wy)` in `#board` (or counter-rotated), OR bolts are direct children of `#board` at `(wx, wy)` with `zIndex` above their own plate and below higher covering plates!
       - **Recommended clean DOM structure:** Place `.screw` elements directly inside `#board` (at `left: wx`, `top: wy`, `zIndex: 10 + plateIndex * 2 + 1`), and `.plate` elements at `zIndex: 10 + plateIndex * 2`! That way:
         1) When a plate **hinges/swings** around its last bolt, the bolt stays **100% anchored in the board hole** while the glass plate rotates smoothly underneath the bolt head — **just like real life**!
         2) Higher plates (`zIndex: 10 + higherIndex * 2`) physically render **on top of** lower bolts (`10 + lowerIndex * 2 + 1`)!
   - `destroy()` / `resetToState(state)`:
     - Cleanly tears down `requestAnimationFrame` and `Matter.World.clear` on level restart, Undo, or Quit so zero memory leaks or phantom bodies remain.
   - `Matter.Events.on(engine, 'collisionStart', ...)`:
     - Fires `onCollision(impactSpeed)` (throttled to min 90 ms) to play a crisp glass-tap sound (`playSound('clink')`) and subtle `haptic(5)`.

### 3.3 `game/js/app.js` + `game/css/style.css` — Visual Depth, Blocked Feedback, & Touch Fixes
1. **Separate `.plate` and `.screw` in `#board`:**
   - `.plate` z-index: `10 + plateIndex * 2`
   - `.screw` z-index: `10 + plateIndex * 2 + 1`
   - Set `#board { overflow: hidden; }` (or clip-path around board area) so falling plates glide smoothly off the bottom edge of the puzzle board without overlapping the dock/toolboxes!
2. **Visual Layer Hierarchy & Blocked-Bolt Feedback:**
   - Higher plates get stronger frosted glass & cast shadow (`rgba(0, 0, 0, 0.52)` shadow + subtle blur/gradient) so stack order is obvious at a glance.
   - **Tap on a covered bolt (`!isExposed`):**
     - Do **not** set `pointer-events: none` on `.screw.covered`! Instead keep `pointer-events: auto`, detect `!L.isExposed(s.ctx, index, s.state.removed)` on click, and:
       1. Play a metallic locked *clink* sound + `haptic([10, 15, 10])`.
       2. Shake the bolt (`classList.add('blocked-shake')`).
       3. Flash the **blocking upper plate(s)** (`ctx.covers[index]` that are not yet cleared) with a brief border highlight (`classList.add('blocking-flash')`) + toast `"Blocked by an upper glass plate!"` so the player immediately sees *why* it won't open!
3. **48 dp Touch Target Fix:**
   - Keep visual `.screw` at `46×46 px`, and add `.screw::before { content: ""; position: absolute; inset: -12px; border-radius: 50%; }` so the effective touch hit-box is `70×70 px` (stage) = `35 px+` even on narrow `360 px` screens!
4. **Undo / Shuffle Compatibility:**
   - When `performUndo(s)` runs, call `PinGlassPhysics.rebuildFromState(s.ctx, s.state)` so plates snap cleanly back to their pinned poses for the restored `removed` bitmask.
   - When `applyShufflePlan(s, plan)` runs, re-color the remaining `#board .screw` elements in place without resetting plate physics!

### 3.4 `tools/generate-levels.mjs` — Enforce Realistic Overlap & Non-Overlapping Co-Planar Bounds
1. Use `L.circleIntersectsPlate(plate, screw.wx, screw.wy, L.BOLT_OCCLUSION_RADIUS)` inside `placeUpper()` when counting covered screws, so the generator intentionally builds clean occlusion rather than near-miss 1-px edge overlaps.
2. Add a **minimum plate separation or clearance check** on screws so two screws from different plates don't visually collide at the exact same pixel (`dist(s1, s2) >= 52 px`)! *(Right now, nothing prevents an upper plate's bolt from spawning right on top of a lower plate's bolt!)*
3. Keep `npm run check` (all logic tests + 120-level solver validation) and `tools/browser-qa.mjs` passing 100%.

---

## 4. Non-Negotiable Constraints (Do Not Break)

The external coding agent **MUST NOT** alter or break any of these existing verified parts:
1. **Identity & Signing:** Keep `appId: "com.gurjeetgill.pinglass"`, `appName: "PinGlass"`, `versionCode 1`, `versionName "1.0.0"`, `MainActivity.java` package, and `android/app/build.gradle`.
2. **Monetisation & Share:** Keep `src/native-admob.js` (`@capacitor-community/admob` 9.0.1 test IDs + UMP consent + `@capacitor/share` 9.0.2) and `game/js/ads.js` intact. Never insert unapproved production IDs.
3. **Offline First:** `matter.min.js` must be stored locally inside `game/js/vendor/`. Zero external CDN URLs.
4. **100% Solvability:** Every level `1–120` must still pass `node tools/validate-levels.mjs` (`120/120` solver-verified with zero ads required).
5. **Automated Gates:** Both `npm run check` and `npm run qa:browser` must pass with 0 errors after changes, followed by `npm run android:sync`.
