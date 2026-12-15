# Store folder — what is ready and what to fill

**Status:** drafts and templates. Nothing here is live, and the privacy page still has placeholders.

| File/folder | Purpose |
|---|---|
| `listing.md` | Play Store title, short/full description, keywords and asset checklist |
| `site/index.html` | Developer/website landing page with the new 1080×1920 screenshots |
| `site/privacy-policy.html` | Privacy policy template — **must be completed and hosted before release** |
| `site/app-ads.txt` | AdMob app-ads.txt template — replace the fake publisher ID and host at the developer website root |
| `site/icon-512.png` | 32-bit store icon used by the site |
| `site/feature-graphic.png` | Feature graphic used by the site |
| `site/screenshots/` | Six store/website screenshots from the new 120-level build |
| `data-safety-worksheet.md` | Draft answers/questions for Play Console Data Safety |

## Must be replaced before hosting/submitting

- `[DEVELOPER NAME]`, `[CONTACT EMAIL]`, effective date and any other bracketed placeholders in the privacy policy/site.
- `pub-0000000000000000` in `app-ads.txt` with the real AdMob publisher ID.
- Final app name, package ID, support email, privacy URL and developer website URL.
- Final AdMob App ID/ad unit IDs only after the owner's account, consent and test-device checks are complete.
- Re-check Play Store listing/screenshot requirements before upload.

## Hosting hint

The `site/` folder is static. GitHub Pages (or any HTTPS static host) can serve it. Your Play listing's **developer website** must match the site where `app-ads.txt` is hosted at the root. Do not host the site before replacing the placeholders and testing the final policy.
