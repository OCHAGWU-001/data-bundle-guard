# 🛡️ OCHAGWU Data Bundle Guard

Know your daily data budget — in plain English or Nigerian Pidgin — so your
bundle lasts till expiry. No more surprise "data finished".

![UI](screenshot.png)

Built by **Isaac Ochagwu Ijachi** — part of the OCHAGWU daily app builds.
Free, fully offline, no account, no ads, no tracking, no permissions.

## Features

- **Bundle setup** — network, size (GB/MB), start and expiry date/time,
  optional price paid (₦). Cost per day and cost per GB are worked out for you.
- **Daily budget** — a fair share for today that re-balances as you spend:
  overspend today and tomorrow's budget shrinks; save today and it grows.
  Also shows planned-per-day, your average per day, and a projection of
  when the data will finish at your current pace.
- **Usage logging** — quick-add chips (50 MB – 1 GB) or exact amounts with
  date and label ("YouTube", "WhatsApp call"…). Delete mistakes any time.
- **English / Pidgin toggle** — every screen, alert and tip in both.
- **Alerts & thresholds** — warn at 50/75/90/100% used, daily-budget
  overrun, expiry within 2 days, and "won't last till expiry" projection.
  Optional notifications while the app is open.
- **History chart** — last 14 days of usage against the planned daily line.
- **Data-saving tips** — practical Nigerian-context tips in both languages.
- **Offline local storage** — everything stays on your device, with
  export/import backup text. Nothing is sent anywhere.
- **Christmas seasonal theme** — festive banner, colours and gentle snow
  from 1–27 December, switching itself off on 28 December.

## Honest platform limits

- **Android:** the app declares **no permissions** and never reads your
  usage itself. Buttons open Android's own *Usage access* and *Data usage*
  settings screens so you can check real per-app usage and log the total.
  Carrier figures can differ from the phone's count.
- **Windows:** check *Settings → Network & internet → Data usage* for
  per-app usage, then log the total here. This version cannot read that
  screen automatically and will never invent per-app numbers.
- **Alerts** are checked while the app is open; it does not run in the
  background. Open it each morning to see today's budget.
- 1 GB = 1024 MB in this app.

## Premium concept

A future one-time **Premium ($0.99)** may add multiple bundles at once, a
home-screen widget and richer history. In this version it is only a
concept card: no payment, no subscription, no ads — everything is free.

## Run it

- Web: open `index.html` in any browser (no build step, no dependencies).
- Android: install the APK from `builds/`.
- Windows: run `builds/DataBundleGuard.exe` (portable) or
  `builds/DataBundleGuard-Setup.exe` (installer with desktop-shortcut option).

## Tests

```bash
node tests/test_guard.js   # budget maths, Pidgin parity, persistence, seasonal dates
```

## Builds

```bash
# Android (targetSdk 36, minSdk 24, package com.isaac.databundleguard)
BUNDLETOOL_JAR=/path/to/bundletool.jar ./android/build-apk.sh
# Windows EXE (Neutralino, embedded resources)
./windows/build-windows.sh
# MSIX (unsigned; placeholder identity until Partner Center name is reserved)
python3 windows/build-msix.py 1.0.0.0
# Installer (NSIS)
cd windows && makensis installer.nsi
```

APK/AAB are debug-signed by default (direct install only). For Google Play,
rebuild with Isaac's release keystore via `GUARD_KEYSTORE` / `GUARD_KS_PASS` /
`GUARD_KEY_ALIAS` / `GUARD_KEY_PASS` (kept outside this repo). Store listing
draft and what's-new text are in `STORE-LISTING.md`; privacy policy in
`PRIVACY.md`; honest build notes in `BUILD-REPORT.md`.

## Version 1.0 — what's new

"New in version 1.0: OCHAGWU Data Bundle Guard is here. Set your bundle
size and expiry, log what you use, and see exactly how much data you can
spend today so it lasts till expiry — in plain English or Pidgin. Free,
offline, no ads."

## Licence

MIT — original code and artwork by Isaac Ochagwu Ijachi. No third-party
assets, fonts, SDKs or APIs are used in the app itself.
