# Store listing draft — OCHAGWU Data Bundle Guard

Prepared 23 Dec 2026. **Not submitted** to Google Play or Microsoft Store.
Publishing needs Isaac's explicit approval (Play Console account / Partner
Center name reservation + identity values).

## Listing (both stores)

- **App name:** OCHAGWU Data Bundle Guard
- **Short description (≤80 chars):** Daily data budget in English + Pidgin. Make your bundle last till expiry.
- **Full description:**
  Know your daily data budget — in plain English or Nigerian Pidgin — so
  your bundle lasts till expiry. No more surprise "data finished".

  Set your bundle size, start and expiry once. Log what you use with
  quick-add buttons. Data Bundle Guard tells you exactly how much you can
  spend today, warns you at 50/75/90% used, shows a 14-day history chart,
  works out your cost per day and per GB, and projects whether your data
  will last till expiry at your current pace.

  • English / Pidgin toggle on every screen
  • Daily budget that re-balances as you spend
  • Alerts for thresholds, daily overrun and expiry
  • 14-day usage chart and practical data-saving tips
  • Works fully offline — no account, no ads, no tracking, no permissions
  • Your data never leaves your device

  By Isaac Ochagwu Ijachi.
- **Category:** Tools / Productivity (Microsoft Store: Utilities & tools)
- **Tags:** data bundle, data usage, budget, Nigeria, Pidgin, MTN, Airtel, Glo
- **Icon:** `store/icon-512.png` (512×512)
- **Feature graphic:** `store/feature-graphic.png` (1024×500)
- **Phone screenshot:** `store/phone-1.png` (720×1280, rendered preview with
  sample data — replace with a real device capture before submission if the
  store review asks)

## What's new — version 1.0 (plain user language)

> New in version 1.0: OCHAGWU Data Bundle Guard is here. Set your bundle
> size and expiry, log what you use, and see exactly how much data you can
> spend today so it lasts till expiry — in plain English or Pidgin. Free,
> offline, no ads.

## Declarations (draft answers)

- **Ads:** No ads.
- **In-app purchases:** None in this version. (A future one-time Premium
  $0.99 is a concept card only — no payment code ships in v1.0. If Premium
  is ever added, declare it then and use store billing.)
- **Data safety (Play):** No data collected, no data shared. All data is
  stored only on the device. No third-party SDKs/APIs. Users can delete
  data in-app ("Clear everything"), by clearing app storage, or uninstalling.
- **Content rating (IARC):** Everyone expected — no violence, sexual
  content, gambling, user-generated content, chat or location sharing.
- **Target audience:** 13+ (general utility audience; not designed for children).
- **Permissions (Android):** None.
- **Privacy policy:** `PRIVACY.md` (host at a public URL before submission).

## Release readiness

- Android: package `com.isaac.databundleguard`, versionName 1.0,
  versionCode 1, targetSdk 36 / minSdk 24, adaptive icon with monochrome
  layer, cleartext disabled. APK + AAB built, **debug-signed** — rebuild
  with Isaac's release upload keystore and enrol in Play App Signing
  before upload. Remaining: hosted privacy-policy URL, Play Console
  account, closed testing (12 testers × 14 days on a personal account).
- Windows: portable EXE + NSIS installer built. MSIX built unsigned with
  **placeholder identity** (`OCHAGWU.DataBundleGuard`) — reserve the name
  in Partner Center under publisher OCHAGWU, copy the exact Identity
  Name/Publisher Partner Center issues into `windows/build-msix.py`,
  rebuild, then submit. Do not submit the placeholder package.
- Seasonal Christmas theme (1–27 Dec, auto-off 28 Dec) is included in v1.0.
