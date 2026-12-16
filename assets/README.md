# PinGlass assets

**Status:** PinGlass working-brand assets. The eight screenshots in `assets/screenshots/` and `store/site/screenshots/` were regenerated from the **v2.0 difficulty/economy build** on 16 Dec 2026 (4+1 dock, obstacles, persistent boosters, Coin Shop and HARD/SUPER HARD ribbons). The name and final art direction are still provisional.

## Store assets

| File | Size | Use / format |
|---|---|---|
| `icon-512.png` | 512×512 | Play Store icon; converted to 32-bit ARGB PNG (draft art) |
| `feature-graphic-1024x500.png` | 1024×500 | Play Store feature graphic; 24-bit RGB PNG (draft art) |
| `screenshots/01-home-1080x1920.png` | 1080×1920 | Home: coins, streak, shop trigger, daily reward, Play |
| `screenshots/02-gameplay-1080x1920.png` | 1080×1920 | HARD Level 5: 4+1 dock, four persistent boosters, HARD ribbon |
| `screenshots/03-obstacles-1080x1920.png` | 1080×1920 | SUPER HARD Level 30: ice, mystery, padlock and bomb bolts |
| `screenshots/04-midgame-1080x1920.png` | 1080×1920 | Level 28 mid-game: plates swinging/falling; locked bolt visible |
| `screenshots/05-win-1080x1920.png` | 1080×1920 | Win modal: coins, streak bonus, 2× option, Challenge a Friend |
| `screenshots/06-dock-full-1080x1920.png` | 1080×1920 | Dock Full / Revive modal with Extra Hole |
| `screenshots/07-shop-1080x1920.png` | 1080×1920 | Coin Shop with coin bundles and store packs; shows the DEMO STORE label |
| `screenshots/08-levels-1080x1920.png` | 1080×1920 | Level select with HARD and SUPER HARD ribbons |
| `icon-only.png` | 1024×1024 | Android legacy icon source |
| `icon-foreground.png` | 1024×1024, transparent | Android adaptive icon foreground |
| `icon-background.png` | 1024×1024 | Android adaptive icon background |
| `splash.png` | 2732×2732 | Android splash source |

The old Nutsprout brand, sprout motif and old screenshots were not carried over. The screenshots use the real v2 gameplay UI with the web demo ad placeholders hidden. They are raw app captures, not device frames. The Coin Shop capture includes the demo-store label because Play Billing is not connected yet; regenerate it once billing is live.

## Screenshots

Eight 1080×1920 store screenshots are in `assets/screenshots/` (and copied to `store/site/screenshots/`). They were rendered from the v2 browser build at a 540×960 viewport with deviceScaleFactor 2, with the web demo ad placeholders hidden. They are raw app captures, not simulated device frames. They show:

1. Home with coins, streak, daily reward, Shop trigger and Play.
2. HARD Level 5 with 4+1 holding holes, four persistent boosters and the NEXT preview.
3. SUPER HARD Level 30 with ice, mystery, padlock and bomb bolts together.
4. Level 28 mid-game after seven moves, with swung/tilted plates and a locked bolt.
5. The Win modal with coins, streak bonus and the 2× option.
6. The Dock Full / Revive modal.
7. The Coin Shop (demo store clearly labelled).
8. The 120-level level select with HARD/SUPER HARD ribbons.

If the game rules/UI change, regenerate these screenshots with `npm run assets:screenshots` (server must be running); old images can misrepresent the app. The committed capture script is `tools/capture-screenshots.mjs`. It removes the retired physics-preview filenames and writes the 8 v2 names.

## Source HTML

The PNG files are rendered from the HTML files in `tools/assets/` with headless Chrome:

- `tools/assets/icon.html` → `assets/icon-only.png` and `assets/icon-512.png`
- `tools/assets/icon-foreground.html` → `assets/icon-foreground.png` (transparent)
- `tools/assets/icon-background.html` → `assets/icon-background.png`
- `tools/assets/splash.html` → `assets/splash.png`
- `tools/assets/feature.html` → `assets/feature-graphic-1024x500.png`

The `icon-512.png` was converted to 32-bit ARGB for the Play icon requirement. The feature graphic and screenshots are 24-bit RGB. Verify dimensions/bit depth again before upload.

## Regenerate Android launcher icons and splash

After changing the source PNGs:

```powershell
npm install
npm run assets:android
```

This uses `@capawesome/capacitor-assets` (maintained fork of the old Ionic asset tool) and writes the launcher icons, adaptive-icon XML, splash drawables and Android 12 splash theme values into `android/app/src/main/res/`. Re-run `npm run android:sync` afterwards if you also changed web assets.

## Notes

- The icon and feature graphic are working drafts, not final ASO-approved art. Check the Play Store and trademarks before making "PinGlass" final.
- The feature graphic says "100+ levels"; the release set currently has 120 solver-checked levels. Update the graphic if the level count or target changes.
- Do not add copied competitor art or names.
