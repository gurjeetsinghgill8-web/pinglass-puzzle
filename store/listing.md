# Google Play store listing — PinGlass: Color Screw Puzzle

**Status:** ready for final review and Play Console upload once your AdMob live IDs are added (or closed testing with test ads).

---

## App identity

| Field | Value |
|---|---|
| App name | PinGlass: Color Screw Puzzle (28 characters) |
| Package ID | `com.gurjeetgill.pinglass` |
| Category | Games → Puzzle (Casual) |
| Default language | English (United States) |
| Target audience | 13+ (not Families) |
| Developer contact | Gurjeet Singh Gill · `gurjeetsinghgill8@gmail.com` |
| Privacy Policy URL | `https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/privacy-policy.html` |
| Developer Website | `https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/` |
| Ads | Yes, optional rewarded ads + interstitial + banner (Google AdMob) |
| In-app purchases | Not yet — the Coin Shop's real-money packs are demo-only in the web preview; Play Billing is not connected. Declare "No" in Play Console for this test build. |
| Offline | Core game works offline |
| Accounts | None |

---

## Short description (≤80 characters)

> Unscrew bolts, fill toolboxes and keep the 4+1 holding holes free. No timers!

(75 characters including spaces.)

---

## Full description (draft)

> **PinGlass: Color Screw Puzzle** is a relaxing screw-sorting puzzle with real glass-plate physics. Unscrew bright bolts, fill matching toolboxes and keep the 4+1 holding holes from overflowing.
>
> Each level has two open toolboxes. Remove a bolt of the right colour and it flies straight in. Choose the wrong bolt and it waits in a holding hole until its toolbox opens. Complete a toolbox of three to bring the next one in. Clear a glass plate and it swings on its last bolt, then drops under gravity — revealing what is underneath.
>
> **Easy to learn, hard to put down**
> • Tap a visible bolt. Covered bolts flash the plate above them; ice, padlocks and bomb countdowns explain themselves when tapped.
> • Match three bolts per toolbox and complete the queue.
> • Ice bolts thaw as you make moves; mystery bolts reveal their colour when uncovered; key bolts unlock padlocked bolts; bomb bolts fail the level if their countdown hits zero.
> • 120 solver-checked levels, from two colours to deep six-colour stacks, with a HARD level every 5th and a SUPER HARD boss every 10th.
> • Four holding holes plus one unlockable fifth — plan ahead or the dock fills up and the level ends.
>
> **Rewarding (and optional) help**
> • Undo a move when you need a second look.
> • Drill an exposed bolt straight into its matching toolbox.
> • Shuffle the remaining bolts — only when the game's solver proves a safe route exists.
> • Unlock the fifth holding hole when you are really stuck.
> • Revive from a full dock or an expired bomb and keep going.
> • Build a win streak for bonus coins, collect daily rewards, and spend coins in the Coin Shop.
> • Revive from a full dock or an expired bomb: up to three docked bolts move into their matching toolboxes and every bomb gets +5 moves.
>
> **Built for small breaks**
> • No real-time timers, no lives and no account.
> • Play offline; progress stays on your device.
> • Portrait-friendly controls and a clean, readable puzzle.
>
> The game shows banner and interstitial ads, plus optional rewarded videos for the helpers above. If ads are unavailable or you are offline, the game keeps working and every level still has a no-ad solution.
>
> Unplug the jam. One more move.

**Claim check:** every listed feature exists in the current v2 release build; "120 solver-checked levels" matches the shipped set. The Coin Shop's real-money packs are demo-only until native Play Billing is connected, so the listing does not promise paid packs, live ads or a Remove Ads purchase. Difficulty claims are deliberately qualitative: the audited random-tap numbers are below target (32/120 in-band under the generator bands, 14/120 under the original PRD table) so do not market a specific curve or win-rate. The 120-level solver proof holds.

**Screenshot caveat:** the 8 screenshots in `assets/screenshots/` are raw captures from the v2 preview. `07-shop-1080x1920.png` visibly shows the "DEMO STORE (Play Billing not connected yet)" label. Before a production Play listing, regenerate that screenshot after billing is connected (or omit it), and review the other captures against the final build.

---

## What's new (v2.0 difficulty & economy draft)

> Big difficulty update: a tighter 4+1 holding dock, ice/mystery/key-lock/bomb bolts, HARD and SUPER HARD levels, and a trap-first 120-level set. Persistent Undo/Drill/Shuffle/Extra Hole boosters, a Coin Shop, win streaks, revive choices and realistic swinging glass plates complete the update.

---

## Keywords / ASO notes (not shown in the store listing)

- Main terms: screw puzzle, bolt puzzle, color sort, color sort puzzle, glass plate puzzle, glass physics puzzle, screw jam puzzle, holding holes, brain puzzle, casual puzzle, offline puzzle.
- Avoid competitor names, "Bolt Jam" trademark status is unverified and the name must be checked before release.
- Screenshot captions (draft): "UNPLUG THE JAM!", "MIND THE 4+1 HOLES", "ICE, LOCKS, MYSTERY & BOMBS", "SUPER HARD", "NO TIMERS".
- Current app category candidates: Puzzle (primary), Casual.

---

## Store assets checklist

| Asset | Status |
|---|---|
| Play icon 512×512 PNG | `assets/icon-512.png` (PinGlass icon) |
| Feature graphic 1024×500 | `assets/feature-graphic-1024x500.png` (PinGlass) |
| 8 phone screenshots 1080×1920 | `assets/screenshots/01-home-1080x1920.png` .. `08-levels-1080x1920.png` (home, HARD gameplay, obstacles, mid-game, win, dock-full, Shop, level select) |
| Privacy policy URL | `https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/privacy-policy.html` (`store/site/privacy-policy.html`) |
| Data safety form | Worksheet in `store/data-safety-worksheet.md`; confirm AdMob disclosures |
| Content rating (IARC) | Complete in Play Console |
| App-ads.txt | `store/site/app-ads.txt` — replace `pub-0000000000000000` with your real AdMob publisher ID |

---

## Privacy & ad declarations reminder

- Declare Google AdMob and its data collection/sharing in Play Data Safety.
- The app's target audience is planned as 13+; do not select "Under 13"/Families in AdMob or Play without a proper review.
- UMP consent is required where applicable (EEA/UK/Swiss) and was implemented in the native bridge, but must be verified on a real device.
- Do not use live ad unit IDs in development builds.
- Do not copy screenshots, icons, names, levels or wording from other screw puzzle games.
