# Product Development Blueprint (`v2.0`) — PinGlass Difficulty, Obstacles & Monetization Economy

**Purpose:** Transform **PinGlass: Color Screw Puzzle** from an effortlessly beatable casual board into a genuine, addictive, high-retention puzzle game modeled on top-grossing Android *Screw Jam* / *Wood Nuts & Bolts* titles — with real strategic "stuck" moments, persistent boosters, a meaningful coin shop, rewarded-ad loops, and optional micro-purchases (IAP).  
**Companion copy-paste prompts:** [`docs/DIFFICULTY_PROMPT_PACK.md`](DIFFICULTY_PROMPT_PACK.md)  
**Target codebase:** `C:\PlayStore_Game_1`

> **Implementation + audit note (16 Dec 2026):** Prompts A–F are complete and the v2 build is released as pre-release `preview-v1.0.0-economy` (24/24 tests, 120/120 solver-validated, 26/26 browser flows). **Important correction to the numbers below:** the report's stored bands are the **relaxed generator / Prompt-Pack bands**, not the PRD table in Section 3. Against those stored bands, **32/120 levels are in-band, 88/120 below, 0 above, and 76/120 measure 0% random-tap wins**. Against the **PRD table** the generator misses more often: **14/120 in-band, 106/120 below** (e.g. L1–2 uses 0.65–1.01 vs 0.70–1.00; L6–9 uses graded 0.12→0.06 bands and L9 has 5 colours; L20–29 uses 0.02–0.14 with no L20/L25 spikes; L30–70 uses 0.02–0.14 vs 0.03–0.12). All levels remain solver-proven no-ad solvable.
>
> **Trap rule correction:** the implementation rejects a layout only when **both initially open boxes** can be filled from initially exposed bolts (0/117 L4+ levels fail). It does **not** implement the stricter Prompt Pack wording ("reject any layout where ≥2 toolboxes can be completed using only initially exposed bolts"): **44/117** L4+ levels allow two boxes to be completed sequentially from initially exposed bolts. The colour bias is soft (27.5% active-colour share on initially exposed bolts vs 40.4% on hidden bolts), not "decoys always on top". Easing/rebalancing is a separate human-playtest decision.

---

## 1. Deep Diagnosis: Why the Current `v1.0.0` Build Feels "Too Easy" (Zero Monetization Pressure)

Inspection of `tools/levels-report.json`, `tools/generate-levels.mjs`, `game/js/logic.js`, and `game/js/app.js` revealed **5 exact mathematical flaws** causing players to breeze through levels without ever getting stuck:

| # | Current Flaw in `v1.0.0` | Exact Evidence from Code / Report | Why Players Never Get Stuck or Watch Ads |
|---|---|---|---|
| **1** | **5 holding holes + 2 open toolboxes is far too spacious** | `DOCK_CAPACITY = 5` (`logic.js:33`) + `OPEN_BOXES = 2`. | With 2–4 colours and 2 boxes open, almost every tapped bolt matches an open box or fits in 5 free slots. |
| **2** | **Levels 1–15 have absurd random-tap win rates** | `tools/levels-report.json`: **Levels 1–5 all have `1.00` (100%) random win rate!** L6 = `88.7%`, L7 = `77.5%`, L9 = `73.8%`, L12 = `70.0%`, L14 = `78.7%`. | A player can literally tap blindly at random on Levels 1–15 and win almost every level without thinking. |
| **3** | **Uniform random bolt placement (no "dig & trap" design)** | `generateLayout()` shuffles colours uniformly (`generate-levels.mjs`) and allows `randomRange: [0.15, 0.98]`. | Matching colours sit right on top plates instead of being buried beneath decoy bolts on upper plates. |
| **4** | **Free boosters reset to `1` on every single level** | `UNDO_START = 1`, `SHUFFLE_START = 1` (`app.js:19-20`). | Players get infinite free Undo + Shuffle by starting/restarting levels, so booster refill ads are rarely triggered. |
| **5** | **Coins have ZERO spending utility & 0 obstacle variety** | Coins (`+25/win`, daily `10–50`) are only displayed; no Ice/Chain/Bomb/Mystery bolts exist. | Players accumulate coins with nothing to buy, no booster shop, no win-streak pressure, and no mechanical variety after Level 10. |

---

## 2. Industry Benchmark: How Hit Screw-Jam Games Create Fun Tension & Revenue

Deep research across top-grossing Android puzzle games (*Screw Jam* by Rollic, *Screw Out*, *Wood Nuts & Bolts*) shows 5 universal pillars:

1. **The `4 + 1` Bottleneck (Tight Dock):**
   - Standard holding holes should be **4 active holes** (`DOCK_CAPACITY = 4`) plus **1 locked 5th hole** (`MAX_DOCK_CAPACITY = 5`) — or 5th slot unlocked per attempt via Coins / Rewarded Ad.
   - Why 4 instead of 5? With 4 holes, 3–4 careless off-colour picks fill the dock. Players **must** look at the `NEXT` queue and drop upper plates strategically, creating dramatic *"1 bolt away from winning!"* near-misses by **Level 3–4**.

2. **Controlled Difficulty Curve with "Skill Walls" (Hard / Super Hard Spikes):**
   - Players should never win blindly after Level 2.
   - **Every 5th level (`5, 10, 15, 20...`) is a `HARD` level** (red/amber badge), and **every 10th level (`10, 20, 30...`) is a `SUPER HARD` boss level** (purple badge) with higher coin payouts (`+50` / `+75` coins) and tighter solver margins.

3. **Layer-Trap Colour Placement (Smart Generator):**
   - Instead of uniform random colour shuffling, the generator must **bias needed active-toolbox colours onto lower/covered plates** while placing **future-queue decoy colours onto upper plates**.
   - At level start, at least 1–2 legal paths must exist, **but** tapping exposed non-matching bolts blindly must fail `70%–92%` of the time from Level 4 onward!

4. **Progressive Obstacle Mechanics (Keep Gameplay Fresh Across 120+ Levels):**
   - **Levels 1–2:** Clean onboarding (2 colours, 2 layers, teach tap + hinge + dock).
   - **Level 3+:** **3 colours, 4-hole dock** — first genuine failure risk if player taps carelessly!
   - **Level 6+ — Ice Bolts (❄️):** Bolt is encased in ice (`ice: 2`). Every time you remove *any* other bolt, all iced bolts thaw by `1`. Once `ice === 0`, the bolt can be unscrewed. Forces move-order planning!
   - **Level 12+ — Mystery Bolts (`?`):** Bolt colour is hidden under a grey `?` cap until **all higher overlapping plates drop** (or until thawed). Removes 100% lookahead certainty!
   - **Level 20+ — Linked / Chained Pairs (⛓️):** Two bolts on different plates are linked (`pairId`); removing either one requires **two** free destinations (matching open box or dock space), or the second bolt unlocks only after the first is removed. *(Simpler solver-safe version: **Lock/Key Pair** — removing Key Bolt `A` unlocks Locked Bolt `B`!)*
   - **Level 30+ — Bomb Bolts (💣 on Boss/Hard levels):** A bolt carries a countdown (`bomb: 7` moves). Every bolt you unscrew ticks the bomb down by `1`. Unscrew the bomb bolt before its counter reaches `0` or the level fails (Revive resets/adds `+5` moves to the bomb!).

5. **Persistent Booster Economy + Coins + Rewarded Ads + Micro-IAP:**
   - **Do NOT reset free boosters every level!** Give new players a **Starter Kit** saved in progress (`undo: 3, drill: 2, shuffle: 2, extraHole: 1`) plus **100 starter coins**.
   - When a booster count hits **`0`**:
     - **Option 1: Buy with Coins** (e.g., Undo `60` coins, Shuffle `80` coins, Drill/Pocket `100` coins, Extra Hole `120` coins, Revive `150` coins).
     - **Option 2: Watch a Rewarded Ad** (free refill / revive / extra hole!).
     - **Option 3: Coin & Booster Shop (Micro-Purchases / IAP)** — small real-money packs for players who don't want to watch ads or run out of coins!

---

## 3. Exact Target Difficulty Curve (`tools/generate-levels.mjs`)

Update `DOCK_CAPACITY = 4`, `MAX_DOCK_CAPACITY = 5` (4 holes default + 1 locked 5th hole) and enforce **strict `[minRandomWin, maxRandomWin]`** bands during level generation:

| Level Range | Colours | Boxes | Default Dock | Obstacles Unlocked | Target `randomWinRate` | Experience Goal |
|---|---|---|---|---|---|---|
| **1–2** | 2 | 3 | 4 | None (1–2 layers) | `0.70 – 1.00` | Instant gratification; learn tap, hinge, and plate drop. |
| **3–4** | 3 | 4–5 | 4 | None (2–3 layers) | **`0.22 – 0.45`** | **First real risk!** Tapping blindly fills all 4 holes. |
| **5** *(HARD)* | 4 | 6 | 4 | Deep overlap | **`0.10 – 0.22`** | First "Skill Wall" — teaches Undo / Extra Hole. |
| **6–9** | 4 | 6–7 | 4 | **Ice Bolts** (from L6) | `0.12 – 0.25` | Ice forces thinking 2–3 moves ahead. |
| **10** *(SUPER HARD)* | 4–5 | 8 | 4 | Ice + Trap Queue | **`0.04 – 0.12`** | First true Boss Wall; +75 coin reward. |
| **11–19** | 5 | 7–9 | 4 | Ice + **Mystery `?`** (L12+) | `0.06 – 0.18` | Every 5th level (`15`) spikes to `0.03 – 0.09`. |
| **20–29** | 5 | 8–10 | 4 | Ice + Mystery + **Key/Lock** (L20+) | `0.04 – 0.14` | L20 & L25 Boss spikes at `0.02 – 0.07`. |
| **30–70** | 5–6 | 9–11 | 4 | All + **Bomb Bolts** (on Hard/Boss) | `0.03 – 0.12` | High tactical depth; strong rewarded-ad demand. |
| **71–120** | 6 | 10–12 | 4 | All obstacles combined | **`0.015 – 0.08`** | Challenging endgame, 100% solver-verified no-ad win path. |

> **Important Solvability Guarantee:** Every single level `1–120` MUST still pass `BoltJamLogic.solve(...)` with **zero ads, zero boosters, and 4 default holes**. "Hard" means *tight decision tree & trap decoys*, NEVER an unsolvable RNG lock!

### How to Make Levels Naturally "Tricky" in `generateLayout()`
1. **Trap-First Colour Assignment:** Instead of uniform shuffle across all screws:
   - Identify screws on **upper/exposed plates** vs **deep/covered plates**.
   - Assign **35%–50% fewer immediate-open-box colours** to initially exposed bolts, and place the completing bolts for active toolboxes onto **covered lower plates**!
   - Also reject any level `>= 4` where the first `2` open boxes can be filled purely from initially exposed bolts without dropping at least 1 overlapping plate!
2. **Minimum Solver Depth Check:** Reject trivial layouts where a greedy random walk wins > `maxWin` in 80 Monte Carlo trials.

---

## 4. Boosters, Economy, Win-Streak & Shop Spec

### 4.1 Four Tactical Boosters (Shared Persistent Inventory)
Start new players with: **`undo: 3`, `drill: 2`, `shuffle: 2`, `extraHole: 1`**, plus **`100` coins**. (Do **NOT** reset to `1` per level!)

| Booster | What It Does | Coin Price | Rewarded Ad Option |
|---|---|---|---|
| **Undo (`↶`)** | Reverts last move (or last booster) & restores physics/timers. | `60` coins | Watch Ad → `+1` Undo & use |
| **Drill / Pocket (`⚡`)** | **NEW!** Extracts **any 1 exposed bolt** directly into its matching toolbox (even if not currently open — holds it in a special bonus magnet slot / completes matching colour!). Clears a tight jam immediately. | `100` coins | Watch Ad → `+1` Drill & use |
| **Shuffle (`⇄`)** | Solver-verified re-colouring of remaining board bolts (same multiset). | `80` coins | Watch Ad → `+1` Shuffle & use |
| **Extra Hole (`+`)** | Unlocks the **5th holding hole** for the current level attempt (once per level). | `120` coins | Watch Ad → Unlock 5th hole |
| **Revive (on Fail)** | Clears up to **3 docked bolts by moving them into their earliest unfinished matching toolboxes** (never discards them; same accounting as Drill), and adds `+5` moves to any active Bomb bolt; once per level. | `150` coins | Watch Ad → Revive |

### 4.2 Coin Rewards & Win-Streak Loop
- **Normal Level Win:** `+25` coins (Replay of already cleared level: `+10` coins so farming doesn't break the economy).
- **Hard Level (`% 5 === 0`) Win:** `+50` coins.
- **Super Hard Boss (`% 10 === 0`) Win:** `+75` coins.
- **Win Streak Multiplier (`winStreak`):** Track consecutive wins without failing/restarting (`0..5+`). Show a flame badge (`🔥 3 Streak`) on Home & Win Modal. At `3+` streak, award `+10` bonus coins per win! Failing a level threatens to reset the streak — giving huge motivation to **Revive (Ad or 150 Coins)**!
- **2× Coins (Rewarded Ad on Win):** Doubles level win coins once per win.
- **Daily Streak:** `10 / 15 / 20 / 25 / 30 / 40 / 50` coins + **Day 7 Bonus: `+1` Free Drill & `+1` Free Undo**!

### 4.3 Booster Shop & Monetization Screen (`Shop` Modal + Micro-IAP Readiness)
Add a **Shop button** (tapping the Coin Pill `+` on Menu/HUD opens the Shop Modal!):
1. **Coin Booster Shop (Works 100% offline right now!):**
   - Buy `+3 Undo` (`150` coins), `+2 Drill` (`180` coins), `+2 Shuffle` (`140` coins), or **Starter Bundle (`350` coins → +2 of each booster)**.
   - **"Free +50 Coins (Watch Ad)"** button inside Shop (max 3/day or cooldown) for players who want coins via ads!
2. **Real-Money Purchase (IAP) Architecture (`game/js/store-iap.js` + Capacitor Billing Path):**
   - In `v2.0` web/test builds, show clearly labelled **IAP Store SKUs** (disabled/preview in web demo, wired cleanly through a `window.PinGlassIAP` bridge just like `ads.js`!):
     - `pinglass_remove_ads` — **Remove Forced Ads** (`$2.99` / `₹249` — removes banners & interstitials; optional rewarded ads stay!)
     - `pinglass_starter_pack` — **Starter Rescue Pack** (`$0.99` / `₹89` — `500` Coins + `3` Undo + `3` Drill + `3` Shuffle + Ad-Free Banners for 7 days / Remove Ads)
     - `pinglass_coins_500` (`$0.99`), `pinglass_coins_1500` (`$2.49`)
   - **Android Billing Plugin Note:** To enable real ₹/$ Google Play purchases in Android:
     1. Install `@capgo/native-purchases` (Capacitor 9 compatible Google Play Billing 7+ wrapper) or RevenueCat.
     2. Create a **Google Play Payments Profile / Merchant Account** in Play Console and register the exact SKU IDs above.
     3. Never grant IAP items unless `purchaseProduct()` returns a verified Play Store transaction; restore non-consumable `pinglass_remove_ads` on app boot via `restorePurchases()`.

---

## 5. Technical Architecture Rules (So Solver, Physics & Offline Play Stay 100% Intact)

### 5.1 Deterministic State Extensions in `game/js/logic.js`
Extend `state` cleanly so **all new obstacles (`ice`, `lockBy`, `mystery`, `bomb`) work inside `applyMove()` and `solve()`**:
- `state.moveCount`: integer incremented on every removed bolt.
- **Ice (`screw.ice`):** `remainingIce = Math.max(0, screw.ice - state.moveCount)` — or track `iceLeft` array in `state` so `Undo` and `solve()` are 100% exact! Blocked if `iceLeft[i] > 0`. Every valid `applyMove` decrements `iceLeft[j]` by `1` for all remaining iced bolts!
- **Key/Lock (`screw.unlocksScrew` or `screw.lockedBy`):** Blocked while `lockedBy != null && !state.removed[lockedBy]`. Once the key bolt is removed, the locked bolt immediately unlocks!
- **Mystery (`screw.mystery`):** In `logic.js`, a mystery bolt still has its true `.color` for box-queue math & `solve()` validation; in UI (`app.js`), render colour as `#6b7a99` with `?` glyph **until `isExposed(ctx, i, state.removed)` becomes `true`**! (Fair, zero guesswork once uncovered, suspenseful while covered!)
- **Bomb (`screw.bombLimit`):** Each move increments `moveCount`; if any unremoved bolt has `screw.bombLimit != null && state.moveCount >= screw.bombLimit` (after checking win!), `statusFor()` returns `'failed'` with `failReason: 'bomb'`. Revive extends active bombs by `+5` moves!
- **Drill Booster (`applyDrill(ctx, state, screwIndex)`):** Directly marks `screwIndex` removed and puts its bolt into its matching future/active box (`next.boxCounts[matchingBoxIndex] += 1`), skipping the dock completely!

### 5.2 Backwards-Compatible Save Migration (`pinglass.progress.v2`)
- Migrate existing `pinglass.progress.v1` saves seamlessly: preserve `cleared`, `unlocked`, `coins`, `dailyStreak`, `sound`, `vibration`, and grant Starter Kit boosters (`undo: 3, drill: 2, shuffle: 2, extraHole: 1`) + `winStreak: 0`, `removeAds: false` on first v2 upgrade.

### 5.3 Preserve Existing Verified Integrations
- Keep `com.gurjeetgill.pinglass`, `Matter.js` 2D physics (`physics.js`), `BOLT_OCCLUSION_RADIUS = 26`, `@capacitor-community/admob` 9.0.1, and `@capacitor/share` 9.0.2 working seamlessly.
- Keep `npm run check` (unit tests + 120-level solver validation) and `npm run qa:browser` (Chrome E2E tests) passing 100%.
