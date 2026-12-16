# PinGlass assets

**Status:** PinGlass working-brand assets updated for the physics/occlusion build on 16 December 2026 (screenshots regenerated). The name and final art direction are still provisional.

## Store assets

| File | Size | Use / format |
|---|---|---|
| `icon-512.png` | 512×512 | Play Store icon; converted to 32-bit ARGB PNG (draft art) |
| `feature-graphic-1024x500.png` | 1024×500 | Play Store feature graphic; 24-bit RGB PNG (draft art) |
| `screenshots/01-home-1080x1920.png` | 1080×1920 | Store screenshot with caption; 24-bit RGB PNG |
| `screenshots/02-gameplay-1080x1920.png` | 1080×1920 | Store screenshot with caption |
| `screenshots/03-midgame-1080x1920.png` | 1080×1920 | Store screenshot with caption |
| `screenshots/04-win-1080x1920.png` | 1080×1920 | Store screenshot with caption |
| `screenshots/05-dock-full-1080x1920.png` | 1080×1920 | Store screenshot with caption |
| `screenshots/06-levels-1080x1920.png` | 1080×1920 | Store screenshot with caption |
| `icon-only.png` | 1024×1024 | Android legacy icon source |
| `icon-foreground.png` | 1024×1024, transparent | Android adaptive icon foreground |
| `icon-background.png` | 1024×1024 | Android adaptive icon background |
| `splash.png` | 2732×2732 | Android splash source |

The old Nutsprout brand, sprout motif and old screenshots were not carried over. The new screenshots use the real new gameplay UI with the web demo ad placeholders hidden. They are not a claim of live ads or final device screenshots.

## Screenshots

Six 1080×1920 store screenshots are in `assets/screenshots/` (and copied to `store/site/screenshots/`). They were rendered from the current browser build at a 540×960 viewport with deviceScaleFactor 2, with the web demo ad placeholders hidden. They are raw app captures, not simulated device frames. They show:

1. Home with coins, daily reward and Play.
2. Level 5 with two open toolboxes and the NEXT preview.
3. Level 28 mid-game, including plates that have swung/tilted under the physics engine.
4. The Win modal with coin reward and 2× option.
5. The Dock Full / Revive modal.
6. The 120-level level select.

If the game rules/UI change, regenerate these screenshots with `npm run assets:screenshots` (server must be running); old images can misrepresent the app. The committed capture script is `tools/capture-screenshots.mjs`.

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
