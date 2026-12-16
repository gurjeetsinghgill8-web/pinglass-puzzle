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
| In-app purchases | No (Remove Ads is a future placeholder) |
| Offline | Core game works offline |
| Accounts | None |

---

## Short description (≤80 characters)

> Unscrew bolts, fill toolboxes and keep the 5 holding holes free. No timers!

(75 characters including spaces.)

---

## Full description (draft)

> **PinGlass: Color Screw Puzzle** is a relaxing screw-sorting puzzle. Unscrew bright bolts, fill matching toolboxes and keep the five holding holes from overflowing.
>
> Each level has two open toolboxes. Remove a bolt of the right colour and it flies straight in. Choose the wrong bolt and it waits in a holding hole until its toolbox opens. Complete a toolbox of three to bring the next one in. Every glass plate you clear reveals more of the puzzle underneath.
>
> **Easy to learn, hard to put down**
> • Tap a visible bolt. Covered bolts are locked under higher plates — tap one and the blocking plate flashes to show you why.
> • Match three bolts per toolbox and complete the queue.
> • Glass plates tilt and swing on their last bolt, then fall under gravity when cleared.
> • 120 solver-checked levels, from two colours to deep six-colour stacks.
> • Five holding holes — plan ahead or the dock fills up and the level ends.
>
> **Rewarding (and optional) help**
> • Undo a move when you need a second look.
> • Shuffle the remaining bolts — only when the game's solver proves a safe route exists.
> • Unlock a sixth holding hole when you are really stuck.
> • Revive from a full dock and keep going.
> • Daily reward and coins.
>
> **Built for small breaks**
> • No timers, no lives and no account.
> • Play offline; progress stays on your device.
> • Portrait-friendly controls and a clean, readable puzzle.
>
> The game shows banner and interstitial ads, plus optional rewarded videos for the helpers above. If ads are unavailable or you are offline, the game keeps working and every level still has a no-ad solution.
>
> Unplug the jam. One more move.

**Claim check:** every listed feature exists in the current build; "120 solver-checked levels" matches the current release set. If levels are added, update the number here. Do not promise live ads or Remove Ads purchase yet.

---

## What's new (physics update draft)

> Realistic glass-plate physics arrives: plates now swing on their last bolt and fall under gravity, with collisions and clink sounds. Blocked bolts shake and flash the plate above them. Also includes 120 solver-checked levels, five holding holes, two open toolboxes, daily rewards, and Undo/Shuffle boosters.

---

## Keywords / ASO notes (not shown in the store listing)

- Main terms: screw puzzle, bolt puzzle, color sort, color sort puzzle, glass plate puzzle, glass physics puzzle, brain puzzle, casual puzzle, offline puzzle.
- Avoid competitor names, "Bolt Jam" trademark status is unverified and the name must be checked before release.
- Screenshot captions (draft): "UNPLUG THE JAM!", "MATCH THREE BOLTS", "MIND THE HOLES", "120 PUZZLES", "NO TIMERS".
- Current app category candidates: Puzzle (primary), Casual.

---

## Store assets checklist

| Asset | Status |
|---|---|
| Play icon 512×512 PNG | `assets/icon-512.png` (PinGlass icon) |
| Feature graphic 1024×500 | `assets/feature-graphic-1024x500.png` (PinGlass) |
| 6 phone screenshots 1080×1920 | `assets/screenshots/01-home-1080x1920.png` .. `06-levels-1080x1920.png` |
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
