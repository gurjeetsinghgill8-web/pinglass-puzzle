# BoltJam assets

**Status:** BoltJam working-brand assets generated on 15 December 2026. The gameplay/store screenshots are still drafts from the salvaged prototype and must be regenerated after the Module 1 rules rewrite and final name.

## Store assets

| File | Size | Use |
|---|---|---|
| `icon-512.png` | 512×512 | Play Store app icon (draft) |
| `feature-graphic-1024x500.png` | 1024×500 | Play Store feature graphic (draft) |
| `icon-only.png` | 1024×1024 | Android legacy icon source |
| `icon-foreground.png` | 1024×1024, transparent | Android adaptive icon foreground |
| `icon-background.png` | 1024×1024 | Android adaptive icon background |
| `splash.png` | 2732×2732 | Android splash source |

The old Nutsprout icon, sprout motif and branded screenshots were not carried over.

## Source HTML

The PNG files are rendered from the HTML files in `tools/assets/` with headless Chrome:

- `tools/assets/icon.html` → `assets/icon-only.png` and `assets/icon-512.png`
- `tools/assets/icon-foreground.html` → `assets/icon-foreground.png` (transparent)
- `tools/assets/icon-background.html` → `assets/icon-background.png`
- `tools/assets/splash.html` → `assets/splash.png`
- `tools/assets/feature.html` → `assets/feature-graphic-1024x500.png`

The `icon-foreground.html` and `icon-background.html` files are derived from `icon.html` by the comments/overrides in their own `<style>` blocks. The sprout decoration was removed from the icon/feature HTML.

## Regenerate Android launcher icons and splash

After changing the source PNGs:

```powershell
npm install
npm run assets:android
```

This uses `@capawesome/capacitor-assets` (maintained fork of the old Ionic asset tool) and writes the launcher icons, adaptive-icon XML, splash drawables and Android 12 splash theme values into `android/app/src/main/res/`. Re-run `npx cap sync android` afterwards if you also changed web assets.

## Notes

- The icon and feature graphic are working drafts, not final ASO-approved art. Check the Play Store and trademarks before making "BoltJam" final.
- The feature graphic says "100+ levels" because that is the new PRD target. The current prototype still has 24 levels; regenerate this graphic if the target changes.
- Do not add copied competitor art or names.
