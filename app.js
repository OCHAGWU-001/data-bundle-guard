/* OCHAGWU Data Bundle Guard — UI. Offline local storage only.
   Built by Isaac Ochagwu Ijachi. */
(function () {
  'use strict';
  var C = window.GuardCore;
  var $ = function (id) { return document.getElementById(id); };
  var memoryFallback = null;
  var storage = {
    get: function () {
      try { return window.localStorage.getItem(C.STORAGE_KEY); }
      catch (e) { return memoryFallback; }
    },
    set: function (v) {
      try { window.localStorage.setItem(C.STORAGE_KEY, v); }
      catch (e) { memoryFallback = v; }
    }
  };
  var state = C.parseState(storage.get() || '');
  var notifiedCodes = {};

  function save() { storage.set(C.serializeState(state)); }
  function lang() { return state.lang; }
  function t(key, params) { return C.t(lang(), key, params); }
  function fmtDate(ts) {
    return new Date(ts).toLocaleString(lang() === 'pcm' ? 'en-NG' : undefined,
      { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function toLocalInput(ts) {
    var d = new Date(ts), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function flash(msg) { $('status-msg').textContent = msg; }

  function applyI18n() {
    document.documentElement.lang = lang() === 'pcm' ? 'pcm' : 'en';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    $('lang-en').setAttribute('aria-pressed', String(lang() === 'en'));
    $('lang-pcm').setAttribute('aria-pressed', String(lang() === 'pcm'));
    $('f-network').placeholder = t('networkPh');
    $('u-label').placeholder = t('labelPh');
  }

  function renderAlerts(status) {
    var box = $('alerts'); box.innerHTML = '';
    if (!status) return;
    C.computeAlerts(status, state.settings).forEach(function (a) {
      var div = document.createElement('div');
      div.className = 'alert ' + a.level;
      var key = { expired: 'alertExpired', 'expiry-soon': 'alertExpirySoon',
        'bundle-finished': 'alertFinished', threshold: 'alertThreshold',
        'daily-over': 'alertDailyOver', 'wont-last': 'alertWontLast',
        'on-track': 'alertOnTrack' }[a.code];
      div.textContent = t(key, {
        pct: a.pct, amount: C.formatMB(a.overMB || 0),
        date: a.at ? fmtDate(a.at) : ''
      });
      box.appendChild(div);
      maybeNotify(a, div.textContent);
    });
  }
  function maybeNotify(alert, text) {
    if (alert.level === 'good' || notifiedCodes[alert.code]) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try { new Notification('OCHAGWU Data Bundle Guard', { body: text }); } catch (e) {}
    notifiedCodes[alert.code] = true;
  }

  function drawChart(status) {
    var canvas = $('chart');
    var hist = C.historyByDay(state.entries, 14, Date.now());
    var hasData = hist.some(function (d) { return d.mb > 0; });
    $('chart-empty').hidden = hasData;
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth || 640, h = 220;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.height = h + 'px';
    var ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    var planned = status ? status.plannedDailyMB : 0;
    var max = Math.max(planned, Math.max.apply(null, hist.map(function (d) { return d.mb; })), 1);
    var padL = 8, padB = 26, padT = 18;
    var bw = (w - padL * 2) / hist.length;
    ctx.font = '11px system-ui'; ctx.textAlign = 'center';
    hist.forEach(function (d, i) {
      var bh = (h - padB - padT) * (d.mb / max);
      var x = padL + i * bw + 3, y = h - padB - bh;
      ctx.fillStyle = planned && d.mb > planned ? '#ffc24d' : '#2ee6a8';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, bw - 6, Math.max(bh, d.mb > 0 ? 3 : 0), 4);
      else ctx.rect(x, y, bw - 6, Math.max(bh, d.mb > 0 ? 3 : 0));
      ctx.fill();
      ctx.fillStyle = '#b9e4d2';
      ctx.fillText(String(new Date(d.at).getDate()), padL + i * bw + bw / 2, h - 8);
      if (d.mb > 0) ctx.fillText(C.formatMB(d.mb), padL + i * bw + bw / 2, Math.max(12, y - 5));
    });
    if (planned > 0) {
      var ly = h - padB - (h - padB - padT) * (planned / max);
      ctx.strokeStyle = '#f2b705'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(padL, ly); ctx.lineTo(w - padL, ly); ctx.stroke();
      ctx.setLineDash([]);
    }
    var list = $('chart-list'); list.innerHTML = '';
    hist.forEach(function (d) {
      var li = document.createElement('li');
      li.textContent = d.dateKey + ': ' + C.formatMB(d.mb);
      list.appendChild(li);
    });
  }

  function render() {
    applyI18n();
    $('welcome').hidden = state.welcomeSeen;
    var status = C.computeStatus(state.bundle, state.entries, Date.now());
    var ring = $('ring-fg'), CIRC = 540.4;
    if (status) {
      $('hero-remaining').textContent = C.formatMB(status.remainingMB);
      $('hero-pct').textContent = t('leftPct', { pct: Math.round(status.pctLeft) }) +
        ' · ' + t('ofBundle', { total: C.formatMB(status.totalMB) });
      ring.style.strokeDashoffset = String(CIRC * (1 - status.pctLeft / 100));
      ring.className = 'ring-fg' + (status.pctLeft <= 10 ? ' critical' :
        status.pctLeft <= 25 ? ' low' : '');
      $('hero-network').textContent = state.bundle.network || '📶';
      $('hero-expiry').textContent = status.expired
        ? t('expiredOn', { date: fmtDate(state.bundle.expiryAt) })
        : status.notStarted
          ? t('notStarted', { date: fmtDate(state.bundle.startAt) })
          : t('expiresIn', { days: status.daysLeftCeil, date: fmtDate(state.bundle.expiryAt) });
      $('budget-amount').textContent = C.formatMB(status.allowanceTodayMB);
      var bl = $('budget-left');
      bl.textContent = status.leftTodayMB >= 0
        ? t('leftToday', { amount: C.formatMB(status.leftTodayMB) })
        : t('overToday', { amount: C.formatMB(-status.leftTodayMB) });
      bl.className = 'budget-left' + (status.leftTodayMB < 0 ? ' over' : '');
      $('projected').textContent = status.expired ? '' :
        status.willLastToExpiry ? t('projectedGood')
          : t('projected', { date: fmtDate(status.projectedExhaustionAt) });
      $('st-total').textContent = C.formatMB(status.totalMB);
      $('st-used').textContent = C.formatMB(status.usedMB);
      $('st-today').textContent = C.formatMB(status.todayUsedMB);
      $('st-days').textContent = String(status.daysLeftCeil);
      $('st-planned').textContent = C.formatMB(status.plannedDailyMB);
      $('st-avg').textContent = C.formatMB(status.avgDailyMB);
      $('st-tomorrow').textContent = status.budgetTomorrowMB == null ? '—'
        : C.formatMB(status.budgetTomorrowMB);
      $('st-costday').textContent = status.costPerDayNGN == null ? '—'
        : C.formatNaira(status.costPerDayNGN);
      $('st-costgb').textContent = status.costPerGBNGN == null ? '—'
        : C.formatNaira(status.costPerGBNGN);
    } else {
      $('hero-remaining').textContent = '—';
      $('hero-pct').textContent = '';
      ring.style.strokeDashoffset = String(CIRC);
      $('hero-network').textContent = '';
      $('hero-expiry').textContent = '';
      $('budget-amount').textContent = '—';
      $('budget-left').textContent = '';
      $('projected').textContent = '';
      ['st-total','st-used','st-today','st-days','st-planned','st-avg',
       'st-tomorrow','st-costday','st-costgb'].forEach(function (id) { $(id).textContent = '—'; });
    }
    renderAlerts(status);
    /* entries, newest first */
    var ul = $('entries'); ul.innerHTML = '';
    var sorted = state.entries.slice().sort(function (a, b) { return b.at - a.at; });
    $('no-entries').hidden = sorted.length > 0;
    sorted.slice(0, 100).forEach(function (e) {
      var li = document.createElement('li');
      var left = document.createElement('div');
      var amt = document.createElement('span'); amt.className = 'amt';
      amt.textContent = C.formatMB(e.mb);
      var meta = document.createElement('div'); meta.className = 'meta';
      meta.textContent = new Date(e.at).toLocaleDateString() +
        (e.label ? ' · ' + e.label : '');
      left.appendChild(amt); left.appendChild(meta);
      var del = document.createElement('button');
      del.type = 'button'; del.textContent = '✕';
      del.setAttribute('aria-label', t('deleteEntry') + ' ' + C.formatMB(e.mb));
      del.addEventListener('click', function () {
        state.entries = state.entries.filter(function (x) { return x.id !== e.id; });
        save(); render();
      });
      li.appendChild(left); li.appendChild(del); ul.appendChild(li);
    });
    $('s-warn').value = String(state.settings.warnAtPct);
    $('s-daily').checked = state.settings.dailyAlert;
    var tips = C.TIPS[lang()] || C.TIPS.en;
    $('tip-text').textContent = tips[state.tipIndex % tips.length];
    drawChart(status);
  }

  function fillBundleForm() {
    if (state.bundle) {
      $('f-network').value = state.bundle.network || '';
      var gb = state.bundle.sizeMB / C.MB_PER_GB;
      if (gb >= 1) { $('f-size').value = Math.round(gb * 100) / 100; $('f-size-unit').value = 'GB'; }
      else { $('f-size').value = state.bundle.sizeMB; $('f-size-unit').value = 'MB'; }
      $('f-start').value = toLocalInput(state.bundle.startAt);
      $('f-expiry').value = toLocalInput(state.bundle.expiryAt);
      $('f-cost').value = state.bundle.costNGN == null ? '' : state.bundle.costNGN;
      $('setup-card').open = false;
    } else {
      var now = Date.now();
      $('f-start').value = toLocalInput(now);
      $('f-expiry').value = toLocalInput(now + 30 * C.DAY_MS);
      $('setup-card').open = true;
    }
    $('u-date').value = C.dateKey(new Date());
  }

  /* ---------- events ---------- */
  $('lang-en').addEventListener('click', function () { state.lang = 'en'; save(); render(); });
  $('lang-pcm').addEventListener('click', function () { state.lang = 'pcm'; save(); render(); });
  $('welcome-btn').addEventListener('click', function () {
    state.welcomeSeen = true; save(); render();
  });
  $('bundle-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var sizeMB = C.toMB($('f-size').value, $('f-size-unit').value);
    var bundle = {
      network: $('f-network').value.trim(), sizeMB: sizeMB,
      startAt: new Date($('f-start').value).getTime(),
      expiryAt: new Date($('f-expiry').value).getTime(),
      costNGN: $('f-cost').value === '' ? null : Number($('f-cost').value)
    };
    var v = C.validateBundle(bundle);
    if (!v.ok) {
      $('bundle-err').textContent = v.errors.indexOf('size-positive') >= 0
        ? t('errSize') : t('errDates');
      return;
    }
    $('bundle-err').textContent = '';
    state.bundle = bundle; notifiedCodes = {};
    save(); $('setup-card').open = false; render(); flash(t('bundleSaved'));
  });
  $('btn-new-bundle').addEventListener('click', function () {
    if (!window.confirm(t('confirmNew'))) return;
    state.bundle = null; state.entries = []; notifiedCodes = {};
    save(); fillBundleForm(); render();
  });
  function addUsage(mb, label, at) {
    var entry = { id: 'e' + Date.now() + Math.random().toString(36).slice(2, 8),
                  mb: mb, at: at, label: label || '' };
    if (!C.validateEntry(entry).ok) { $('usage-err').textContent = t('errAmount'); return false; }
    $('usage-err').textContent = '';
    state.entries.push(entry); save(); render(); flash(t('entryAdded'));
    return true;
  }
  $('usage-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var mb = C.toMB($('u-amount').value, $('u-unit').value);
    var at = new Date($('u-date').value + 'T12:00:00').getTime();
    if (addUsage(mb, $('u-label').value.trim(), at)) {
      $('u-amount').value = ''; $('u-label').value = '';
    }
  });
  document.querySelectorAll('[data-quick]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      addUsage(Number(btn.getAttribute('data-quick')), '', Date.now());
    });
  });
  $('s-warn').addEventListener('change', function () {
    state.settings.warnAtPct = Number($('s-warn').value); save(); render();
  });
  $('s-daily').addEventListener('change', function () {
    state.settings.dailyAlert = $('s-daily').checked; save(); render();
  });
  $('btn-notify').addEventListener('click', function () {
    if ('Notification' in window) Notification.requestPermission().then(function () { render(); });
  });
  $('btn-tip').addEventListener('click', function () {
    state.tipIndex += 1; save(); render();
  });
  $('btn-export').addEventListener('click', function () {
    $('backup').value = C.serializeState(state); $('backup').select();
  });
  $('btn-copy').addEventListener('click', function () {
    if (!$('backup').value) $('backup').value = C.serializeState(state);
    $('backup').select();
    try { document.execCommand('copy'); } catch (e) {}
    if (navigator.clipboard) navigator.clipboard.writeText($('backup').value).catch(function () {});
  });
  $('btn-import').addEventListener('click', function () {
    var parsed;
    try { parsed = JSON.parse($('backup').value); }
    catch (e) { flash(t('importBad')); return; }
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
      flash(t('importBad')); return;
    }
    state = C.sanitizeState(parsed); notifiedCodes = {};
    save(); fillBundleForm(); render(); flash(t('imported'));
  });
  $('btn-clear').addEventListener('click', function () {
    if (!window.confirm(t('confirmClear'))) return;
    var keepLang = state.lang;
    state = C.defaultState(); state.lang = keepLang; state.welcomeSeen = true;
    notifiedCodes = {}; save(); fillBundleForm(); render();
  });

  /* Android bridge (only present inside the Android app): opens the
     system Usage access / Data usage settings screens. No data is read. */
  if (window.AndroidGuard) {
    $('android-btns').hidden = false;
    $('btn-usage-access').addEventListener('click', function () {
      try { window.AndroidGuard.openUsageAccessSettings(); } catch (e) {}
    });
    $('btn-data-usage').addEventListener('click', function () {
      try { window.AndroidGuard.openDataUsageSettings(); } catch (e) {}
    });
  }

  window.addEventListener('resize', function () { render(); });
  setInterval(render, 60000); /* keep countdown/budget fresh while open */
  fillBundleForm();
  render();
})();
