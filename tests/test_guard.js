/* OCHAGWU Data Bundle Guard tests — node tests/test_guard.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const C = require('../guard-core.js');
const Seasonal = require('../seasonal.js');
let n = 0;
function eq(a, b, msg) { assert.strictEqual(a, b, msg); n++; }
function ok(v, msg) { assert.ok(v, msg); n++; }
const DAY = C.DAY_MS;
const T0 = new Date('2026-12-01T08:00:00').getTime();

/* --- unit conversion / formatting --- */
eq(C.toMB(1, 'GB'), 1024); eq(C.toMB(500, 'MB'), 500);
eq(C.toMB(0, 'GB'), 0); eq(C.toMB(-5, 'MB'), null);
eq(C.toMB('abc', 'MB'), null); eq(C.toMB(2, 'TB'), null);
eq(C.formatMB(1024), '1 GB'); eq(C.formatMB(1536), '1.5 GB');
eq(C.formatMB(512), '512 MB'); eq(C.formatMB(0), '0 MB');
eq(C.formatMB(10240), '10 GB'); eq(C.formatMB(-256), '-256 MB');
eq(C.formatNaira(3500), '₦3,500');

/* --- validation --- */
ok(!C.validateBundle(null).ok);
ok(!C.validateBundle({ sizeMB: 0, startAt: T0, expiryAt: T0 + DAY }).ok);
ok(!C.validateBundle({ sizeMB: 100, startAt: T0, expiryAt: T0 }).ok, 'expiry must be after start');
ok(!C.validateBundle({ sizeMB: 100, startAt: T0, expiryAt: T0 - DAY }).ok);
ok(C.validateBundle({ sizeMB: 100, startAt: T0, expiryAt: T0 + DAY }).ok);
ok(!C.validateEntry({ mb: 0, at: T0 }).ok);
ok(!C.validateEntry({ mb: -10, at: T0 }).ok);
ok(C.validateEntry({ mb: 10, at: T0 }).ok);

/* --- budget maths: 10 GB / 30 days, nothing used, day 1 --- */
const bundle = { network: 'MTN', sizeMB: 10240, startAt: T0, expiryAt: T0 + 30 * DAY, costNGN: 3500 };
let s = C.computeStatus(bundle, [], T0);
eq(s.totalDays, 30); eq(s.daysLeftCeil, 30);
eq(s.plannedDailyMB, Math.round(10240 / 30 * 100) / 100);
eq(s.allowanceTodayMB, s.plannedDailyMB, 'day1 allowance = planned');
eq(s.leftTodayMB, s.allowanceTodayMB);
eq(s.remainingMB, 10240); eq(s.pctLeft, 100); eq(s.expired, false);
eq(s.costPerGBNGN, 350); eq(s.costPerDayNGN, Math.round(3500 / 30 * 100) / 100);
eq(s.willLastToExpiry, true);

/* used 341.33 today -> left today ~0, allowance unchanged */
s = C.computeStatus(bundle, [{ id: 'a', mb: 10240 / 30, at: T0 + 3600000 }], T0 + 7200000);
ok(Math.abs(s.leftTodayMB) < 0.02, 'spending exactly allowance leaves ~0, got ' + s.leftTodayMB);
ok(Math.abs(s.allowanceTodayMB - 10240 / 30) < 0.02, 'allowance adds back today use');

/* overspend today by 500 MB -> leftToday negative, tomorrow smaller */
s = C.computeStatus(bundle, [{ id: 'a', mb: 10240 / 30 + 500, at: T0 + 3600000 }], T0 + 7200000);
ok(s.leftTodayMB < -499 && s.leftTodayMB > -501, 'over by 500: ' + s.leftTodayMB);
ok(s.budgetTomorrowMB < s.plannedDailyMB, 'tomorrow budget shrinks after overspend');

/* halfway: 15 days in, half used -> allowance still planned */
const half = [{ id: 'a', mb: 5120, at: T0 + 14 * DAY }];
s = C.computeStatus(bundle, half, T0 + 15 * DAY);
eq(s.daysLeftCeil, 15); eq(s.remainingMB, 5120);
ok(Math.abs(s.allowanceTodayMB - 5120 / 15) < 0.02);
eq(s.willLastToExpiry, true);

/* heavy use: 9 GB in 5 days -> projected finish before expiry, wont-last alert */
s = C.computeStatus(bundle, [{ id: 'a', mb: 9216, at: T0 + 4 * DAY }], T0 + 5 * DAY);
eq(s.willLastToExpiry, false);
ok(s.projectedExhaustionAt < bundle.expiryAt);
ok(C.computeAlerts(s, {}).some(a => a.code === 'wont-last'));

/* last day: expiry in 5 hours -> daysLeftCeil 1, allowance = all remaining */
s = C.computeStatus(bundle, [{ id: 'a', mb: 9240, at: T0 + DAY }], bundle.expiryAt - 5 * 3600000);
eq(s.daysLeftCeil, 1); eq(s.allowanceTodayMB, 1000);
eq(s.budgetTomorrowMB, null);

/* expired */
s = C.computeStatus(bundle, [], bundle.expiryAt + DAY);
eq(s.expired, true); eq(s.daysLeftCeil, 0); eq(s.allowanceTodayMB, 0);
ok(C.computeAlerts(s, {}).some(a => a.code === 'expired'));

/* finished / over-used bundle never goes negative remaining */
s = C.computeStatus(bundle, [{ id: 'a', mb: 12000, at: T0 + DAY }], T0 + 2 * DAY);
eq(s.remainingMB, 0); eq(s.overByMB, 1760); eq(s.pctLeft, 0);
ok(C.computeAlerts(s, {}).some(a => a.code === 'bundle-finished'));
eq(JSON.stringify(C.crossedThresholds(s.pctUsed)), '[50,75,90,100]');
eq(JSON.stringify(C.crossedThresholds(74.9)), '[50]');
eq(JSON.stringify(C.crossedThresholds(10)), '[]');

/* threshold alert respects chosen warn level */
s = C.computeStatus(bundle, [{ id: 'a', mb: 6144, at: T0 + DAY }], T0 + 2 * DAY); // 60%
ok(!C.computeAlerts(s, { warnAtPct: 75 }).some(a => a.code === 'threshold'));
ok(C.computeAlerts(s, { warnAtPct: 50 }).some(a => a.code === 'threshold' && a.pct === 60));

/* daily-over alert can be switched off */
s = C.computeStatus(bundle, [{ id: 'a', mb: 2000, at: T0 + 3600000 }], T0 + 7200000);
ok(C.computeAlerts(s, { dailyAlert: true }).some(a => a.code === 'daily-over'));
ok(!C.computeAlerts(s, { dailyAlert: false }).some(a => a.code === 'daily-over'));

/* expiry-soon within 48h */
s = C.computeStatus(bundle, [], bundle.expiryAt - 30 * 3600000);
ok(C.computeAlerts(s, {}).some(a => a.code === 'expiry-soon'));

/* invalid entries are ignored, not crashing maths */
s = C.computeStatus(bundle, [{ mb: -5, at: T0 }, { mb: 'x', at: T0 }, null,
  { id: 'ok', mb: 100, at: T0 }], T0 + DAY);
eq(s.usedMB, 100); eq(s.entryCount, 1);
eq(C.computeStatus(null, [], T0), null);
eq(C.computeStatus({ sizeMB: -1, startAt: T0, expiryAt: T0 + DAY }, [], T0), null);

/* small bundle: 500 MB / 1 day */
s = C.computeStatus({ sizeMB: 500, startAt: T0, expiryAt: T0 + DAY }, [], T0);
eq(s.totalDays, 1); eq(s.allowanceTodayMB, 500);

/* --- history chart data --- */
const hist = C.historyByDay([
  { id: '1', mb: 100, at: T0 }, { id: '2', mb: 50, at: T0 + 3600000 },
  { id: '3', mb: 200, at: T0 - 2 * DAY }, { id: '4', mb: 999, at: T0 - 40 * DAY }
], 14, T0 + 12 * 3600000);
eq(hist.length, 14);
eq(hist[13].mb, 150, 'today sums both entries');
eq(hist[11].mb, 200);
eq(hist.reduce((a, d) => a + d.mb, 0), 350, 'out-of-window entry excluded');

/* --- persistence round-trip + corruption safety --- */
const state = C.defaultState();
state.lang = 'pcm'; state.bundle = bundle;
state.entries = [{ id: 'e1', mb: 250, at: T0, label: 'YouTube' }];
state.settings = { warnAtPct: 90, dailyAlert: false };
state.welcomeSeen = true; state.tipIndex = 3;
const back = C.parseState(C.serializeState(state));
eq(back.lang, 'pcm'); eq(back.bundle.sizeMB, 10240);
eq(back.entries.length, 1); eq(back.entries[0].label, 'YouTube');
eq(back.settings.warnAtPct, 90); eq(back.settings.dailyAlert, false);
eq(back.welcomeSeen, true);
eq(C.parseState('not json{{{').lang, 'en', 'corrupt storage -> defaults, no crash');
eq(C.parseState('').bundle, null);
const dirty = C.sanitizeState({ lang: 'fr', bundle: { sizeMB: -3, startAt: 1, expiryAt: 2 },
  entries: [{ mb: -1, at: 1 }, { id: 'x', mb: 10, at: T0, label: 'y'.repeat(200) }],
  settings: { warnAtPct: 33 } });
eq(dirty.lang, 'en'); eq(dirty.bundle, null);
eq(dirty.entries.length, 1); eq(dirty.entries[0].label.length, 60);
eq(dirty.settings.warnAtPct, 75, 'invalid threshold falls back to 75');

/* --- Pidgin: full key parity, no empty strings, spot checks --- */
const enKeys = Object.keys(C.STRINGS.en).sort();
const pcmKeys = Object.keys(C.STRINGS.pcm).sort();
eq(JSON.stringify(pcmKeys), JSON.stringify(enKeys), 'Pidgin must cover every English key');
enKeys.forEach(k => {
  ok(C.STRINGS.en[k].length > 0, 'en ' + k);
  ok(C.STRINGS.pcm[k].length > 0, 'pcm ' + k);
});
eq(C.TIPS.en.length, C.TIPS.pcm.length);
ok(C.TIPS.en.length >= 8);
ok(C.t('pcm', 'remaining').includes('remain'));
ok(C.t('pcm', 'alertFinished').includes('don finish'));
ok(C.t('pcm', 'overToday', { amount: '50 MB' }).includes('50 MB'));
ok(C.t('pcm', 'windowsGuide').includes('no go ever invent'),
  'Windows honesty line present in Pidgin');
ok(C.t('en', 'windowsGuide').includes('never invent per-app numbers'));
ok(C.t('en', 'premiumBody').includes('$0.99') === false, 'price is in title');
ok(C.t('en', 'premiumTitle').includes('$0.99'));
ok(C.t('pcm', 'premiumTitle').includes('$0.99'));
ok(C.t('en', 'premiumBody').toLowerCase().includes('no payment'));
ok(C.t('xx', 'remaining') === C.STRINGS.en.remaining, 'unknown lang falls back to English');

/* --- seasonal Christmas Dec 1-27, off Dec 28 --- */
eq(Seasonal.isChristmasSeason(new Date(2026, 11, 1)), true);
eq(Seasonal.isChristmasSeason(new Date(2026, 11, 23)), true);
eq(Seasonal.isChristmasSeason(new Date(2026, 11, 27)), true);
eq(Seasonal.isChristmasSeason(new Date(2026, 11, 28)), false);
eq(Seasonal.isChristmasSeason(new Date(2026, 10, 30)), false);
eq(Seasonal.isChristmasSeason(new Date(2027, 0, 1)), false);
ok(Seasonal.bannerText(new Date(2026, 11, 25)).includes('Merry Christmas'));
eq(Seasonal.bannerText(new Date(2026, 11, 28)), null);

/* --- UI wiring: every id app.js touches exists in index.html --- */
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const appJs = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const ids = new Set([...appJs.matchAll(/\$\('([a-z0-9-]+)'\)/g)].map(m => m[1]));
ids.forEach(id => ok(html.includes('id="' + id + '"'), 'missing element #' + id));
ok(html.includes('OCHAGWU'), 'branding');
ok(!/https?:\/\//.test(html), 'no external resources (offline)');
ok(!/https?:\/\//.test(appJs), 'app.js makes no network calls');
const i18nKeys = [...html.matchAll(/data-i18n="([A-Za-z]+)"/g)].map(m => m[1]);
i18nKeys.forEach(k => ok(C.STRINGS.en[k] && C.STRINGS.pcm[k], 'i18n key ' + k));

/* --- edge cases: historyByDay day-count sanitising --- */
const histNow = new Date(2026, 11, 24, 12).getTime();
eq(C.historyByDay([], NaN, histNow).length, 14);
eq(C.historyByDay([], undefined, histNow).length, 14);
eq(C.historyByDay([], 2.9, histNow).length, 2);
eq(C.historyByDay([], 0, histNow).length, 14);
eq(C.historyByDay([], -5, histNow).length, 14);
eq(C.historyByDay([], 500, histNow).length, 90);
eq(C.historyByDay([], '7', histNow).length, 7);
eq(C.historyByDay([], 3, histNow)[2].dateKey, '2026-12-24');

/* --- edge cases (25 Dec 2026): unit case, unsorted import keeps newest --- */
eq(C.toMB(2, 'gb'), 2048);
eq(C.toMB(500, ' Mb '), 500);
eq(C.toMB(2, 'TB'), null);
const unsorted = C.sanitizeState({ entries: [
  { id: 'new', mb: 10, at: histNow, label: 'newest' },
  { id: 'old', mb: 10, at: histNow - 86400000, label: 'oldest' }] });
eq(unsorted.entries[0].id, 'old');
eq(unsorted.entries[1].id, 'new');

/* --- edge cases (26 Dec 2026): formatMB rounding boundary --- */
eq(C.formatMB(1023.6), '1 GB');    // never "1024 MB"
eq(C.formatMB(1023.4), '1023 MB');
eq(C.formatMB(0.9999), '1 MB');    // never "1024 KB"
eq(C.formatMB(-1023.6), '-1 GB');

console.log('All ' + n + ' Data Bundle Guard tests passed.');
