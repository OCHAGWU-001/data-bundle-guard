/* OCHAGWU Data Bundle Guard — pure core logic (no DOM).
   Shared by web, Android WebView and Windows (Neutralino) builds.
   All amounts are stored internally in MB. 1 GB = 1024 MB in this app.
   Built by Isaac Ochagwu Ijachi. */
(function (global) {
  'use strict';
  var MB_PER_GB = 1024;
  var DAY_MS = 86400000;
  var STORAGE_KEY = 'ochagwu-data-bundle-guard-v1';

  function isFiniteNumber(n) { return typeof n === 'number' && isFinite(n); }
  function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
  function round2(n) { return Math.round(n * 100) / 100; }

  /* ---------- amount parsing / formatting ---------- */
  function toMB(value, unit) {
    var v = Number(value);
    if (!isFiniteNumber(v) || v < 0) return null;
    unit = String(unit || '').trim().toUpperCase();
    if (unit === 'GB') return v * MB_PER_GB;
    if (unit === 'MB') return v;
    return null;
  }
  function formatMB(mb, lang) {
    if (!isFiniteNumber(mb)) return '—';
    var neg = mb < 0; var a = Math.abs(mb);
    var s;
    // Promote at the rounding boundary too: 1023.6 MB must read "1 GB",
    // never "1024 MB" (and 0.9999 MB "1 MB", never "1024 KB").
    if (a >= MB_PER_GB || (a >= 1 && Math.round(a) >= MB_PER_GB))
      s = trimNum(a / MB_PER_GB) + ' GB';
    else if (a >= 1 || (a > 0 && Math.round(a * 1024) >= 1024))
      s = trimNum(a) + ' MB';
    else if (a > 0) s = trimNum(a * 1024) + ' KB';
    else s = '0 MB';
    return (neg ? '-' : '') + s;
  }
  function trimNum(n) {
    if (n >= 100) return String(Math.round(n));
    if (n >= 10) return String(Math.round(n * 10) / 10);
    return String(Math.round(n * 100) / 100);
  }
  function formatNaira(n) {
    if (!isFiniteNumber(n)) return '—';
    return '₦' + Math.round(n).toLocaleString('en-NG');
  }

  /* ---------- dates ---------- */
  function dateKey(d) {
    var x = d instanceof Date ? d : new Date(d);
    if (isNaN(x.getTime())) return null;
    var m = String(x.getMonth() + 1).padStart(2, '0');
    var day = String(x.getDate()).padStart(2, '0');
    return x.getFullYear() + '-' + m + '-' + day;
  }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }

  /* ---------- bundle validation ---------- */
  function validateBundle(b) {
    var errors = [];
    if (!b || typeof b !== 'object') return { ok: false, errors: ['bundle-missing'] };
    if (!isFiniteNumber(b.sizeMB) || b.sizeMB <= 0) errors.push('size-positive');
    if (!isFiniteNumber(b.startAt)) errors.push('start-invalid');
    if (!isFiniteNumber(b.expiryAt)) errors.push('expiry-invalid');
    if (isFiniteNumber(b.startAt) && isFiniteNumber(b.expiryAt) && b.expiryAt <= b.startAt)
      errors.push('expiry-after-start');
    if (b.costNGN != null && (!isFiniteNumber(b.costNGN) || b.costNGN < 0))
      errors.push('cost-invalid');
    return { ok: errors.length === 0, errors: errors };
  }
  function validateEntry(e) {
    var errors = [];
    if (!e || typeof e !== 'object') return { ok: false, errors: ['entry-missing'] };
    if (!isFiniteNumber(e.mb) || e.mb <= 0) errors.push('mb-positive');
    if (!isFiniteNumber(e.at)) errors.push('date-invalid');
    return { ok: errors.length === 0, errors: errors };
  }

  /* ---------- the budget maths ----------
     daysLeftCeil: whole days you still have, counting the partial final
       day as one day (expiry tomorrow morning = 1 day left to spread over
       today+tomorrow-morning, treated as 1 budget day... see allowance).
     allowanceTodayMB: fair share for today = (remaining + used today)
       divided by daysLeftCeil. Adding back today's use means the number
       does not shrink just because you already browsed this morning.
     leftTodayMB: allowanceToday - usedToday (can go negative = over).
     plannedDailyMB: bundle size / total bundle days (the original plan). */
  function computeStatus(bundle, entries, now) {
    now = isFiniteNumber(now) ? now : Date.now();
    entries = Array.isArray(entries) ? entries.filter(function (e) { return validateEntry(e).ok; }) : [];
    if (!bundle || !validateBundle(bundle).ok) return null;
    var totalMB = bundle.sizeMB;
    var usedMB = entries.reduce(function (s, e) { return s + e.mb; }, 0);
    var remainingMB = Math.max(0, totalMB - usedMB);
    var overByMB = Math.max(0, usedMB - totalMB);
    var pctUsed = totalMB > 0 ? (usedMB / totalMB) * 100 : 0;
    var pctLeft = clamp(100 - pctUsed, 0, 100);
    var expired = now >= bundle.expiryAt;
    var notStarted = now < bundle.startAt;
    var msLeft = Math.max(0, bundle.expiryAt - now);
    var daysLeftExact = msLeft / DAY_MS;
    var daysLeftCeil = expired ? 0 : Math.max(1, Math.ceil(daysLeftExact));
    var totalDays = Math.max(1, Math.ceil((bundle.expiryAt - bundle.startAt) / DAY_MS));
    var plannedDailyMB = totalMB / totalDays;
    var todayKey = dateKey(new Date(now));
    var todayUsedMB = entries.reduce(function (s, e) {
      return dateKey(new Date(e.at)) === todayKey ? s + e.mb : s;
    }, 0);
    var allowanceTodayMB = expired ? 0 : (remainingMB + todayUsedMB) / daysLeftCeil;
    var leftTodayMB = expired ? 0 : allowanceTodayMB - todayUsedMB;
    var budgetTomorrowMB = (!expired && daysLeftCeil > 1)
      ? remainingMB / (daysLeftCeil - 1) : null;
    var elapsedDays = clamp(Math.ceil((now - bundle.startAt) / DAY_MS), 1, totalDays);
    var avgDailyMB = usedMB / elapsedDays;
    var projectedExhaustionAt = null;
    var willLastToExpiry = true;
    if (avgDailyMB > 0 && remainingMB > 0 && !expired) {
      projectedExhaustionAt = now + (remainingMB / avgDailyMB) * DAY_MS;
      willLastToExpiry = projectedExhaustionAt >= bundle.expiryAt;
    } else if (remainingMB <= 0) {
      willLastToExpiry = false;
      projectedExhaustionAt = now;
    }
    var costPerDayNGN = isFiniteNumber(bundle.costNGN) ? bundle.costNGN / totalDays : null;
    var costPerGBNGN = isFiniteNumber(bundle.costNGN) && totalMB > 0
      ? bundle.costNGN / (totalMB / MB_PER_GB) : null;
    return {
      totalMB: totalMB, usedMB: round2(usedMB), remainingMB: round2(remainingMB),
      overByMB: round2(overByMB), pctUsed: round2(pctUsed), pctLeft: round2(pctLeft),
      expired: expired, notStarted: notStarted, msLeft: msLeft,
      daysLeftExact: round2(daysLeftExact), daysLeftCeil: daysLeftCeil,
      totalDays: totalDays, plannedDailyMB: round2(plannedDailyMB),
      todayUsedMB: round2(todayUsedMB), allowanceTodayMB: round2(allowanceTodayMB),
      leftTodayMB: round2(leftTodayMB),
      budgetTomorrowMB: budgetTomorrowMB == null ? null : round2(budgetTomorrowMB),
      elapsedDays: elapsedDays, avgDailyMB: round2(avgDailyMB),
      projectedExhaustionAt: projectedExhaustionAt,
      willLastToExpiry: willLastToExpiry,
      costPerDayNGN: costPerDayNGN == null ? null : round2(costPerDayNGN),
      costPerGBNGN: costPerGBNGN == null ? null : round2(costPerGBNGN),
      entryCount: entries.length
    };
  }

  /* ---------- alerts / thresholds ---------- */
  var THRESHOLDS = [50, 75, 90, 100];
  function computeAlerts(status, settings) {
    if (!status) return [];
    settings = settings || {};
    var warnAt = THRESHOLDS.indexOf(settings.warnAtPct) >= 0 ? settings.warnAtPct : 75;
    var alerts = [];
    if (status.expired) alerts.push({ level: 'danger', code: 'expired' });
    else if (status.msLeft <= 48 * 3600000) alerts.push({ level: 'warn', code: 'expiry-soon' });
    if (status.pctUsed >= 100) alerts.push({ level: 'danger', code: 'bundle-finished' });
    else if (status.pctUsed >= warnAt)
      alerts.push({ level: status.pctUsed >= 90 ? 'danger' : 'warn', code: 'threshold', pct: Math.floor(status.pctUsed) });
    if (settings.dailyAlert !== false && !status.expired && status.leftTodayMB < 0)
      alerts.push({ level: 'warn', code: 'daily-over', overMB: round2(-status.leftTodayMB) });
    if (!status.expired && !status.willLastToExpiry && status.remainingMB > 0)
      alerts.push({ level: 'warn', code: 'wont-last', at: status.projectedExhaustionAt });
    if (!status.expired && status.remainingMB > 0 && status.leftTodayMB >= 0 &&
        status.pctUsed < warnAt && status.willLastToExpiry)
      alerts.push({ level: 'good', code: 'on-track' });
    return alerts;
  }
  function crossedThresholds(pctUsed) {
    return THRESHOLDS.filter(function (t) { return pctUsed >= t; });
  }

  /* ---------- history ---------- */
  function historyByDay(entries, days, now) {
    days = Math.floor(Number(days));
    if (!isFinite(days) || days < 1) days = 14;
    days = Math.min(90, days);
    now = isFiniteNumber(now) ? now : Date.now();
    var byKey = {};
    (Array.isArray(entries) ? entries : []).forEach(function (e) {
      if (!validateEntry(e).ok) return;
      var k = dateKey(new Date(e.at));
      byKey[k] = (byKey[k] || 0) + e.mb;
    });
    var out = [];
    for (var i = days - 1; i >= 0; i--) {
      var d = addDays(new Date(now), -i);
      var k = dateKey(d);
      out.push({ dateKey: k, at: d.getTime(), mb: round2(byKey[k] || 0) });
    }
    return out;
  }

  /* ---------- state / persistence ---------- */
  function defaultState() {
    return {
      version: 1, lang: 'en', bundle: null, entries: [],
      settings: { warnAtPct: 75, dailyAlert: true },
      tipIndex: 0, welcomeSeen: false
    };
  }
  function sanitizeState(raw) {
    var s = defaultState();
    if (!raw || typeof raw !== 'object') return s;
    if (raw.lang === 'pcm' || raw.lang === 'en') s.lang = raw.lang;
    if (raw.bundle && validateBundle(raw.bundle).ok) {
      s.bundle = {
        network: String(raw.bundle.network || '').slice(0, 40),
        sizeMB: raw.bundle.sizeMB, startAt: raw.bundle.startAt,
        expiryAt: raw.bundle.expiryAt,
        costNGN: isFiniteNumber(raw.bundle.costNGN) ? raw.bundle.costNGN : null
      };
    }
    if (Array.isArray(raw.entries)) {
      s.entries = raw.entries.filter(function (e) { return validateEntry(e).ok; })
        .map(function (e) {
          return { id: String(e.id || ''), mb: e.mb, at: e.at,
                   label: String(e.label || '').slice(0, 60) };
        }).sort(function (a, b) { return a.at - b.at; }).slice(-1000);
      /* sort first: an unsorted imported backup must keep its newest entries, not drop them */
    }
    if (raw.settings && typeof raw.settings === 'object') {
      if (THRESHOLDS.indexOf(raw.settings.warnAtPct) >= 0)
        s.settings.warnAtPct = raw.settings.warnAtPct;
      s.settings.dailyAlert = raw.settings.dailyAlert !== false;
    }
    if (isFiniteNumber(raw.tipIndex)) s.tipIndex = Math.max(0, Math.floor(raw.tipIndex));
    s.welcomeSeen = raw.welcomeSeen === true;
    return s;
  }
  function serializeState(state) { return JSON.stringify(sanitizeState(state)); }
  function parseState(text) {
    try { return sanitizeState(JSON.parse(text)); }
    catch (e) { return defaultState(); }
  }

  /* ---------- i18n: plain English + Nigerian Pidgin ---------- */
  var STRINGS = {
    en: {
      tagline: 'Know your daily data budget. No more surprise “data finished”.',
      welcome: 'Welcome! Set your bundle once, log what you use, and this app tells you how much you can spend each day so your data lasts till expiry.',
      welcomeBtn: 'Got it',
      remaining: 'Data remaining', ofBundle: 'of {total}', leftPct: '{pct}% left',
      expiresIn: 'Expires in {days} day(s) · {date}', expiredOn: 'Expired on {date}',
      notStarted: 'Starts {date}',
      budgetToday: "Today's budget", leftToday: '{amount} left for today',
      overToday: 'Over today’s budget by {amount}',
      statTotal: 'Bundle size', statUsed: 'Used so far', statToday: 'Used today',
      statDaysLeft: 'Days left', statPlanned: 'Planned per day',
      statAvg: 'Your average per day', statTomorrow: 'Budget tomorrow if you stop now',
      statCostDay: 'Cost per day', statCostGB: 'Cost per GB',
      projected: 'At this pace your data finishes around {date}.',
      projectedGood: 'At this pace your data should last till expiry. Well done!',
      setupTitle: 'Your bundle', network: 'Network (optional)',
      networkPh: 'e.g. MTN, Airtel, Glo, 9mobile',
      size: 'Bundle size', start: 'Start date & time', expiry: 'Expiry date & time',
      cost: 'Price paid ₦ (optional)', saveBundle: 'Save bundle',
      newBundle: 'Start a new bundle (clears log)', bundleSaved: 'Bundle saved.',
      sizeHint: '1 GB = 1024 MB in this app.',
      errSize: 'Enter a bundle size bigger than zero.',
      errDates: 'Expiry must be after the start date.',
      errAmount: 'Enter an amount bigger than zero.',
      logTitle: 'Log data you used', amount: 'Amount used', when: 'Date',
      label: 'What used it? (optional)', labelPh: 'e.g. YouTube, WhatsApp call, downloads',
      addUsage: 'Add usage', quickAdd: 'Quick add:',
      historyTitle: 'Last 14 days', chartBudget: 'planned per day',
      chartEmpty: 'Log some usage and your chart will appear here.',
      entriesTitle: 'Usage log', noEntries: 'No usage logged yet.',
      deleteEntry: 'Delete', entryAdded: 'Usage added.',
      alertsTitle: 'Alerts & thresholds', warnAt: 'Warn me when I have used',
      dailyAlert: 'Warn me when I pass today’s budget',
      notifyBtn: 'Allow notifications (when app is open)',
      notifyNote: 'Alerts are checked while the app is open. This app does not run in the background, so it cannot warn you while closed — open it each morning to see your budget.',
      alertExpired: 'This bundle has expired. Start a new bundle when you buy one.',
      alertExpirySoon: 'Your bundle expires within 2 days. Use it or lose it!',
      alertFinished: 'Bundle finished — you have used 100% or more.',
      alertThreshold: 'Careful: you have already used {pct}% of your bundle.',
      alertDailyOver: 'You are {amount} over today’s budget. Tomorrow’s budget will be smaller.',
      alertWontLast: 'At your current pace, data will finish around {date} — before expiry. Slow down small-small.',
      alertOnTrack: 'You are on track. Keep it up!',
      platformTitle: 'Where to check your real usage',
      androidGuide: 'On Android: open Settings → Network & internet (or Connections) → Data usage to see how much each app used, then log the total here. You can also check Settings → Apps → Special app access → Usage access. This app does not read that automatically — you stay in control, and carrier figures can differ from the phone’s count.',
      windowsGuide: 'On Windows: open Settings → Network & internet → Data usage to see usage per app for the last 30 days, then log the total here. Honest limit: this Windows version cannot read that screen automatically, and it will never invent per-app numbers. Manual logging keeps your budget true.',
      openUsageAccess: 'Open Android Usage access settings',
      openDataUsage: 'Open Android Data usage settings',
      tipsTitle: 'Data-saving tips', nextTip: 'Next tip',
      premiumTitle: 'Premium — coming later ($0.99 one-off)',
      premiumBody: 'A future one-time Premium may add multiple bundles at once, home-screen widget, and richer history. It is only a concept in this version: there is no payment, no subscription and no ads here, and everything above is free.',
      dataTitle: 'Your data (offline)', exportBtn: 'Export backup', importBtn: 'Import backup',
      copyBtn: 'Copy', clearBtn: 'Clear everything',
      dataNote: 'Everything is stored only on this device (offline local storage). No account, no tracking, nothing is sent anywhere.',
      confirmClear: 'Clear your bundle and whole usage log? This cannot be undone.',
      confirmNew: 'Start a new bundle? Your current usage log will be cleared.',
      imported: 'Backup imported.', importBad: 'That backup text is not valid.',
      footer: 'OCHAGWU Data Bundle Guard · Built by Isaac Ochagwu Ijachi · Free, offline, no ads',
      langName: 'English'
    },
    pcm: {
      tagline: 'Know how much data you fit spend every day. No more surprise “data don finish”.',
      welcome: 'Welcome o! Set your bundle once, dey log wetin you use, and this app go tell you how much you fit spend every day make your data reach expiry day.',
      welcomeBtn: 'I don hear',
      remaining: 'Data wey remain', ofBundle: 'inside {total}', leftPct: '{pct}% remain',
      expiresIn: 'E go expire in {days} day(s) · {date}', expiredOn: 'E don expire since {date}',
      notStarted: 'E go start {date}',
      budgetToday: 'Budget for today', leftToday: '{amount} remain for today',
      overToday: 'You don pass today budget by {amount}',
      statTotal: 'Bundle size', statUsed: 'Wetin you don use', statToday: 'Wetin you use today',
      statDaysLeft: 'Days wey remain', statPlanned: 'Plan per day',
      statAvg: 'Your average per day', statTomorrow: 'Tomorrow budget if you stop now',
      statCostDay: 'Cost per day', statCostGB: 'Cost per GB',
      projected: 'As you dey go, your data go finish around {date}.',
      projectedGood: 'As you dey go, your data suppose reach expiry. You try well-well!',
      setupTitle: 'Your bundle', network: 'Network (no be must)',
      networkPh: 'e.g. MTN, Airtel, Glo, 9mobile',
      size: 'Bundle size', start: 'Start date & time', expiry: 'Expiry date & time',
      cost: 'Money wey you pay ₦ (no be must)', saveBundle: 'Save bundle',
      newBundle: 'Start new bundle (e go clear log)', bundleSaved: 'Bundle don save.',
      sizeHint: 'For this app, 1 GB = 1024 MB.',
      errSize: 'Put bundle size wey big pass zero.',
      errDates: 'Expiry must dey after start date.',
      errAmount: 'Put amount wey big pass zero.',
      logTitle: 'Log data wey you use', amount: 'How much you use', when: 'Date',
      label: 'Wetin chop am? (no be must)', labelPh: 'e.g. YouTube, WhatsApp call, download',
      addUsage: 'Add am', quickAdd: 'Quick add:',
      historyTitle: 'Last 14 days', chartBudget: 'plan per day',
      chartEmpty: 'Log some usage, your chart go show here.',
      entriesTitle: 'Usage log', noEntries: 'You never log any usage yet.',
      deleteEntry: 'Delete', entryAdded: 'Usage don add.',
      alertsTitle: 'Alert & threshold', warnAt: 'Warn me when I don use reach',
      dailyAlert: 'Warn me when I pass today budget',
      notifyBtn: 'Allow notification (when app open)',
      notifyNote: 'Alert dey check when app open. This app no dey run for background, so e no fit warn you when e close — open am every morning make you see your budget.',
      alertExpired: 'This bundle don expire. Start new one when you buy another.',
      alertExpirySoon: 'Your bundle go expire within 2 days. Use am or e go waste!',
      alertFinished: 'Bundle don finish — you don use 100% or pass am.',
      alertThreshold: 'Take am easy: you don already use {pct}% of your bundle.',
      alertDailyOver: 'You don pass today budget by {amount}. Tomorrow budget go small pass.',
      alertWontLast: 'As you dey use am, data go finish around {date} — before expiry. Slow down small-small.',
      alertOnTrack: 'You dey on track. Continue like that!',
      platformTitle: 'Where to check your real usage',
      androidGuide: 'For Android: open Settings → Network & internet (or Connections) → Data usage make you see how much each app use, then log the total here. You fit still check Settings → Apps → Special app access → Usage access. This app no dey read am by itself — na you dey control am, and network figure fit different from phone own.',
      windowsGuide: 'For Windows: open Settings → Network & internet → Data usage make you see usage per app for last 30 days, then log the total here. Make we talk true: this Windows version no fit read that screen by itself, and e no go ever invent per-app number. Na manual log go keep your budget correct.',
      openUsageAccess: 'Open Android Usage access settings',
      openDataUsage: 'Open Android Data usage settings',
      tipsTitle: 'How to save data', nextTip: 'Next tip',
      premiumTitle: 'Premium — e dey come later ($0.99 one-time)',
      premiumBody: 'For future, one-time Premium fit add many bundles at once, home-screen widget, and better history. For this version na just idea: no payment, no subscription, no ads for here, and everything above na free.',
      dataTitle: 'Your data (offline)', exportBtn: 'Export backup', importBtn: 'Import backup',
      copyBtn: 'Copy', clearBtn: 'Clear everything',
      dataNote: 'Everything dey stored only for this device (offline local storage). No account, no tracking, nothing dey go anywhere.',
      confirmClear: 'Make we clear your bundle and whole usage log? You no fit undo am.',
      confirmNew: 'Start new bundle? Your current usage log go clear.',
      imported: 'Backup don import.', importBad: 'That backup text no correct.',
      footer: 'OCHAGWU Data Bundle Guard · Na Isaac Ochagwu Ijachi build am · Free, offline, no ads',
      langName: 'Pidgin'
    }
  };
  var TIPS = {
    en: [
      'Turn off auto-play videos in Facebook, X and TikTok — auto-play is a silent data thief.',
      'Set WhatsApp to not auto-download videos on mobile data (Settings → Storage and data).',
      'Download music, maps and videos on Wi-Fi before you travel.',
      'Use Data Saver / Lite mode in Chrome and your social apps.',
      'Check which app used the most data this week in your phone settings, then restrict its background data.',
      'Lower video quality to 360p or 480p when you are just listening or watching casually.',
      'Turn off automatic app updates on mobile data; update on Wi-Fi instead.',
      'Night bundles are cheaper for big downloads — schedule downloads for the night window.',
      'Turn mobile data off while sleeping if you do not need notifications — background sync still eats data.',
      'Before buying, compare cost per GB, not just bundle price. This app shows it for your bundle.'
    ],
    pcm: [
      'Off auto-play video for Facebook, X and TikTok — auto-play na silent data thief.',
      'Set WhatsApp make e no auto-download video for mobile data (Settings → Storage and data).',
      'Download music, map and video for Wi-Fi before you travel.',
      'Use Data Saver / Lite mode for Chrome and your social apps.',
      'Check which app chop data pass this week for your phone settings, then restrict im background data.',
      'Reduce video quality go 360p or 480p when you just dey listen or watch anyhow.',
      'Off automatic app update for mobile data; update for Wi-Fi instead.',
      'Night bundle cheap pass for big download — schedule your download for night time.',
      'Off mobile data when you dey sleep if you no need notification — background sync still dey chop data.',
      'Before you buy, compare cost per GB, no be only bundle price. This app dey show am for your bundle.'
    ]
  };
  function t(lang, key, params) {
    var dict = STRINGS[lang] || STRINGS.en;
    var s = dict[key] != null ? dict[key] : (STRINGS.en[key] || key);
    if (params) Object.keys(params).forEach(function (k) {
      s = s.split('{' + k + '}').join(String(params[k]));
    });
    return s;
  }

  var api = {
    MB_PER_GB: MB_PER_GB, DAY_MS: DAY_MS, STORAGE_KEY: STORAGE_KEY,
    THRESHOLDS: THRESHOLDS, STRINGS: STRINGS, TIPS: TIPS, t: t,
    toMB: toMB, formatMB: formatMB, formatNaira: formatNaira,
    dateKey: dateKey, addDays: addDays,
    validateBundle: validateBundle, validateEntry: validateEntry,
    computeStatus: computeStatus, computeAlerts: computeAlerts,
    crossedThresholds: crossedThresholds, historyByDay: historyByDay,
    defaultState: defaultState, sanitizeState: sanitizeState,
    serializeState: serializeState, parseState: parseState
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.GuardCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
