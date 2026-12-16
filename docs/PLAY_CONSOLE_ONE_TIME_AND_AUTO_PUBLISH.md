# Google Play Store: Minimum-Manual Launch & Reusable Auto-Push System

**Last checked:** 16 December 2026  
**Applies to:** **PinGlass: Color Screw Puzzle** (`com.gurjeetgill.pinglass`) + **all your future Android games**

---

## 1. Honest Rule First: Can an AI Push a Brand-New App "Without Touching Play Console"?

**No — Google blocks 100% zero-touch creation of a brand-new app.** Even with your Play Console account details, **Google Play Developer API cannot:**
1. Create a brand-new app entry (`Create app`) or upload the very first `.aab` of a brand-new `packageName`.
2. Accept Google Play Developer Program policies, US export laws, or Play App Signing terms.
3. Fill out **Data Safety**, **Content Rating (IARC)**, **Privacy Policy URL**, or **Target Audience** declarations via API.
4. Skip the **Closed Testing (12 testers × 14 continuous days)** requirement on personal accounts created after 13 Nov 2023.

### What CAN Be 100% Automated (Zero Play Console Clicking!)
Once you do the **one-time setup below**, **every future `.aab` update for PinGlass AND every update for your future Game #2, #3, #4...** builds, signs, and pushes **automatically straight into Google Play Console** from GitHub Actions using [`.github/workflows/play-deploy.yml`](../.github/workflows/play-deploy.yml) (`r0adkll/upload-google-play@v1`).

> **How many apps can you publish?** With your $25 verified Play Console account, there is **no fixed app limit** — you can publish many original games, as long as each game is genuinely distinct (never upload clones/spam, or Google may suspend the account).

---

## 2. Exact Values Under Your Name (Copy-Paste Ready for PinGlass)

Use these exact fields when creating PinGlass in Play Console:

| Play Console Field | Exact Value to Enter |
|---|---|
| **App name** | `PinGlass: Color Screw Puzzle` |
| **Package ID** | `com.gurjeetgill.pinglass` |
| **App or game** | `Game` |
| **Free or paid** | `Free` |
| **Default language** | `English (United States)` |
| **Developer display name** | `Gurjeet Singh Gill` (or your verified Play developer name) |
| **Support email** | `gurjeetsinghgill8@gmail.com` |
| **Website** | `https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/` |
| **Privacy Policy URL** | `https://gurjeetsinghgill8-web.github.io/pinglass-puzzle/privacy-policy.html` |
| **Ads declaration** | **Yes, my app contains ads** |
| **Target audience / Age** | **13–15, 16–17, 18+** (Do **NOT** select under-13 / Families!) |
| **Short description (75 chars)** | `Unscrew bolts, fill toolboxes and keep the 4 holding holes free. No timers!` |
| **Full description** | Copy from [`store/listing.md`](../store/listing.md) |
| **Icon (`512×512`)** | `C:\PlayStore_Game_1\assets\icon-512.png` |
| **Feature graphic (`1024×500`)** | `C:\PlayStore_Game_1\assets\feature-graphic-1024x500.png` |
| **Screenshots (`1080×1920`)** | `C:\PlayStore_Game_1\assets\screenshots\` (6–8 PNGs) |
| **Data Safety answers** | Follow [`store/data-safety-worksheet.md`](../store/data-safety-worksheet.md) (AdMob SDK: Device IDs, Approximate Location via IP, App Interactions, Diagnostics) |

> **IMPORTANT BEFORE PRODUCTION EARNING:**  
> Before submitting **Production**, add your **real AdMob App ID + Ad Unit IDs** (`strings.xml`, `src/native-admob.js`, `store/site/app-ads.txt`), bump `versionCode` (e.g. `2`) and `versionName` (`1.0.1`), and rebuild! Current `preview-v1.0.0-economy` uses Google **test** AdMob IDs (safe for Internal/Closed testing).

---

## 3. One-Time Setup: Build Your "Auto-Push to Play Store" System (Takes ~10 Mins Once, Works for ALL Future Games!)

Do this **once** for your Google Play account — the same single JSON key will push **PinGlass + Game #2 + Game #3...** forever:

### Part A — Google Cloud Service Account (Once per Developer Account)
1. Open **Google Cloud Console** → select or create a project (e.g., `gurjeet-play-publisher`).
2. Search and **Enable**: **`Google Play Android Developer API`**.
3. Go to **IAM & Admin → Service Accounts → Create Service Account**:
   - Name: `github-play-auto-publisher`
   - Click **Create and Continue** → skip GCP roles (leave empty) → **Done**.
4. Click the created service account → **Keys → Add Key → Create new key → JSON** → download the `.json` file to `C:\Users\pc\AndroidKeys\google-play-service-account.json` (**NEVER commit this file to GitHub!**).
5. Copy the service account email (`...@...iam.gserviceaccount.com`).

### Part B — Link Service Account in Google Play Console (Once per Developer Account)
1. Open **Google Play Console → Users and permissions → Invite new users**.
2. Paste the service account email (`...@...iam.gserviceaccount.com`).
3. Under **Account permissions** (so it works for **ALL current & future games** automatically!):
   - Check **Release apps to testing tracks**
   - Check **Manage production releases, device feature filters, and pre-launch reports**
   - Check **View app information and download bulk reports (read-only)**
   - *(Optional for store-text automation)* Check **Manage store presence**
4. Click **Invite user → Send invite** (auto-accepts for service accounts).

### Part C — Add the 1 Secret to GitHub (Once per Repo)
Run this single PowerShell command on your PC (replace path if different):

```powershell
cd C:\PlayStore_Game_1
Get-Content -Raw "$env:USERPROFILE\AndroidKeys\google-play-service-account.json" | gh secret set GOOGLE_PLAY_SERVICE_ACCOUNT_JSON
```

*(PinGlass already has the 4 keystore secrets `ANDROID_KEYSTORE_*` configured!)*

---

## 4. Per-Game Minimal Manual Checklist (~10 Mins per New Game)

Whenever we build a new game (PinGlass today, Game #2 next week, Game #3 later):

1. **Create App Shell (Manual, 3 mins):** Play Console → **Create app** → enter Game Name, Game, Free → create.
2. **Fill App Content & Store Listing (Manual, 5 mins):** Privacy Policy URL, Ads = Yes, Age 13+, Data Safety, Content Rating (IARC), Icon + Feature Graphic + Screenshots.
3. **Upload First `.aab` Once (Manual, 2 mins):** Upload the first signed `.aab` (`builds\pinglass-release-v1.0.0-signed.aab`) to **Internal Testing** or **Closed Testing**.
4. **DONE WITH MANUAL CONSOLE UPLOADS FOREVER FOR THIS GAME!**  
   From version `2` onward (or when you switch to live AdMob IDs, fix bugs, or add levels):
   - Just run in PowerShell:
     ```powershell
     gh workflow run play-deploy.yml -f track=internal -f release_status=completed
     ```
     (or push a tag `git tag play-v1.0.1 && git push --tags`!)
   - GitHub Actions automatically runs `npm run check`, builds & signs the `.aab`, and pushes it straight into your Google Play Console!

---

## 5. How to Reuse This Exact Factory for Game #2, #3, #4...

For every new game we build together in the future:
1. Reuse the same **AdMob account** + **same hosted root `app-ads.txt` domain** (`gurjeetsinghgill8-web.github.io`) — you don't even need a new domain!
2. Reuse the **same Google Cloud Service Account JSON** (`GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`).
3. Copy `.github/workflows/play-deploy.yml` into the new game's repo (it automatically reads `appId` from `capacitor.config.json`).
4. Create a fresh unique Package ID (`com.gurjeetgill.<gamename>`) and keystore alias, create the app shell once in Play Console, and let GitHub Actions push every release automatically!
