# Store folder — what is ready and what to fill

**Status:** the website and privacy policy are live on GitHub Pages (<https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/>), and the Play demo lives at `/play/`. The listing copy is still a draft for the owner/final name review, `app-ads.txt` still has a placeholder publisher ID, and real-money packs are demo-only until Play Billing is connected.

| File/folder | Purpose |
|---|---|
| `listing.md` | Play Store title, short/full description, keywords and asset checklist |
| `site/index.html` | Developer/website landing page with the new 1080×1920 screenshots |
| `site/privacy-policy.html` | Privacy policy template — **must be completed and hosted before release** |
| `site/app-ads.txt` | AdMob app-ads.txt template — replace the fake publisher ID and host at the developer website root |
| `site/icon-512.png` | 32-bit store icon used by the site |
| `site/feature-graphic.png` | Feature graphic used by the site |
| `site/screenshots/` | Eight v2 store/website screenshots (4+1 dock, obstacles, Shop, win/fail, levels) |
| `data-safety-worksheet.md` | Draft answers/questions for Play Console Data Safety |

## Must be replaced before hosting/submitting

- `pub-0000000000000000` in `app-ads.txt` with the real AdMob publisher ID.
- Final app name and a deliberate versionCode/versionName bump; package ID `com.gurjeetgill.pinglass` is already fixed for upload.
- Regenerate `07-shop-1080x1920.png` (and update the listing) after Play Billing is connected; the current capture shows the demo store.
- Final AdMob App ID/ad unit IDs only after the owner's account, consent and test-device checks are complete.
- Keep the privacy policy's AdMob/IAP disclosures aligned with the final build.
- Re-check Play Store listing/screenshot requirements before upload.

## Hosting hint

The `site/` folder is static. GitHub Pages (or any HTTPS static host) can serve it. Your Play listing's **developer website** must match the site where `app-ads.txt` is hosted at the root. Do not host the site before replacing the placeholders and testing the final policy.
