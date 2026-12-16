# Play Console Data Safety — worksheet

**App:** PinGlass: Color Screw Puzzle (`com.gurjeetgill.pinglass`)  
**Draft date:** 15 December 2026 (v2 note added 16 December 2026)  
**Status:** worksheet only. Complete the real form in Play Console after the final SDK list is fixed. This is not legal advice.

Official reference: [Google Play Data safety](https://support.google.com/googleplay/android-developer/answer/10787469)  
AdMob SDK disclosure: [GMA Next-Gen SDK](https://developers.google.com/admob/android/next-gen/privacy/play-data-disclosure) (the plugin version 9.x uses GMA Next-Gen; confirm for your exact build)

---

## 1. What the app actually contains at launch

| Feature | Present? | Notes |
|---|---|---|
| Accounts / login | No | No account to delete |
| Cloud save | No | Progress is local only |
| Ads SDK | **Yes** | Google AdMob via Capacitor plugin 9.0.1; currently test App ID/ad units in the native bridge. Confirm the final SDK list before submission. |
| Analytics SDK | No at launch | Add later only with disclosure |
| Crash reporting SDK | No at launch | Add later only with disclosure |
| In-app purchases | **No real transactions** | The v2 web preview has a clearly labelled demo Coin Shop; native Play Billing is not connected and the bridge fails closed. Add billing disclosures when real purchases are enabled. |
| Location permission / precise location | No | Ads may infer approximate location from IP |
| Contacts, camera, microphone, photos | No | — |
| Push notifications | No | — |
| User-generated content / social | No | — |

Game-local data stored with `localStorage`: level progress, unlocked levels, coin balance, daily reward streak, sound/vibration settings, tutorial seen. It is not sent to the developer.

---

## 2. Data Safety answers — likely mapping

> **Verify every line.** Google's Data Safety labels and AdMob disclosures change. The final form must match the final AAB and the privacy policy.

| Form area | Likely answer / draft | Confidence | Notes |
|---|---|---|---|
| Does your app collect or share required user data? | **Yes** | High | AdMob changes this from "No" |
| Approximate location | **Collect + share** (likely) | Medium | Derived from IP; check current AdMob guidance |
| Precise location | No | High | No location permission or use |
| Personal info (name, email, phone, address) | No | High | No forms/accounts |
| Financial info | No (no real transactions) | High | Enabling Play Billing later requires an update; demo purchases charge nothing |
| Health and fitness | No | High | — |
| Messages | No | High | — |
| Photos and videos | No | High | — |
| Audio (voice/sound recordings) | No | High | Generated game SFX only; no recording |
| Files and docs | No | High | — |
| Calendar | No | High | — |
| Contacts | No | High | — |
| App activity / app interactions | **Collect + share** (likely) | Medium | User product interactions; confirm categories |
| Web browsing | No | High | No webview browsing of websites in app |
| App info and performance / diagnostics | **Collect + share** (likely) | Medium | Diagnostic info; confirm categories |
| Device or other IDs | **Collect + share** | High | Advertising ID and SDK identifiers |
| Is data encrypted in transit? | **Yes** — verify | Medium | Confirm from Google SDK docs/actual traffic |
| Can users request data deletion? | No account deletion; local data can be reset; privacy contact for requests | Medium | Follow the form's exact wording; don't overpromise deletion from Google systems |
| Is data collection optional? | Ads data: check AdMob guidance (consent controls personalization, not all collection) | Low/Medium | Do not guess; verify per data type |
| Data shared with third parties? | **Yes** — Google and ad partners | High | Mediation later changes partners |
| Purpose: advertising/marketing | **Yes** | High | — |
| Purpose: analytics | **Yes / likely** | Medium | For ad measurement; verify |
| Purpose: fraud prevention/security | **Yes** | High | — |
| Purpose: personalization | Depends on consent/settings | Medium | Document in privacy policy |
| Is app child-directed? | **No** | High | 13+ audience; don't enroll in Families |
| Families policy | Not enrolled | High | Do not select under-13 age groups |
| Data deletion URL | No account deletion URL needed unless form asks; provide privacy contact | Medium | Verify current form requirements |

---

## 3. Privacy policy cross-check

The public privacy policy must mention all of these if true:

- [x] Developer legal name (Gurjeet Singh Gill)
- [x] Contact email (gurjeetsinghgill8@gmail.com)
- [x] Effective date (December 15, 2026)
- [ ] No accounts
- [ ] Local progress storage
- [ ] Google AdMob and its data categories/purposes
- [ ] Consent choices / UMP
- [ ] Settings → Privacy options (the native bridge now calls the UMP privacy-options form where available; still verify on a device)
- [ ] Advertising ID controls
- [ ] Children's privacy (13+)
- [ ] Retention/deletion
- [ ] International transfers
- [ ] Security
- [ ] Changes
- [ ] Link to Google's privacy policy

Fill `store/site/privacy-policy.html`, remove the template notice, and host publicly.

---

## 4. Questions to answer before submitting the form

1. Exactly which SDKs are in the final AAB? (List version numbers.) The plugin README says AdMob 9.0.0 uses Google Mobile Ads Next-Gen 1.2.1 and UMP 4.0.0; confirm the exact locked versions in this build's dependencies.
2. Does AdMob mediation add additional SDKs/partners?
3. Did you add analytics, crash reporting, or billing?
4. Does every data collection segment have a clear user-facing purpose?
5. Is the in-app "Privacy options" row present and working?
6. Does the privacy policy name every SDK/partner that receives data?
7. Have you tested UMP in an applicable region?
8. Does the Play listing disclose ads and the 13+ target audience?
9. Does the app avoid children's/Families settings in AdMob?
10. Is any data collected before consent in a region where that is not allowed?

---

## 5. Final sign-off

- [ ] Data Safety completed by: _[name]_
- [ ] Date: _[date]_
- [ ] Checked against final SDK list by: _[name]_
- [ ] Privacy policy URL live and matches
- [ ] No placeholders remain
- [ ] Re-checked after final ad IDs/build

**Reminder:** There is no need to guess. Google publishes the current list of data types for the Mobile Ads SDK. Match that list to your final build.
