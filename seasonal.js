/* Christmas seasonal theme — shared by Android + Windows (same file).
   Active 1-27 December (local date); auto-off from 28 December, including
   while the app stays open (re-checked every minute). No core logic touched. */
(function (global) {
  'use strict';
  function isChristmasSeason(date) {
    var d = date || new Date();
    return d.getMonth() === 11 && d.getDate() >= 1 && d.getDate() <= 27;
  }
  function daysToChristmas(date) {
    var d = date || new Date();
    return isChristmasSeason(d) && d.getDate() < 25 ? 25 - d.getDate() : 0;
  }
  function bannerText(date) {
    var d = date || new Date();
    if (!isChristmasSeason(d)) return null;
    var day = d.getDate();
    if (day === 25) return '\uD83C\uDF84 Merry Christmas! Wishing you joy today.';
    if (day === 26) return '\uD83C\uDF84 Merry Christmas \u2014 happy Boxing Day!';
    if (day === 27) return "\uD83C\uDF84 Merry Christmas \u2014 season's greetings!";
    var n = 25 - day;
    return '\uD83C\uDF84 Christmas season \u00B7 ' + n + (n === 1 ? ' day' : ' days') +
      ' to Christmas \u2014 enjoy the festive theme!';
  }
  function applySeasonalTheme(doc, date) {
    doc = doc || global.document;
    if (!doc || !doc.body) return false;
    var on = isChristmasSeason(date);
    doc.documentElement.classList.toggle('christmas-season', on);
    doc.body.classList.toggle('christmas-season', on);
    var old = doc.querySelectorAll('.seasonal-banner,.seasonal-snow');
    for (var i = 0; i < old.length; i++) old[i].remove();
    if (!on) return false;
    var banner = doc.createElement('div');
    banner.className = 'seasonal-banner';
    banner.setAttribute('role', 'status');
    banner.textContent = bannerText(date);
    doc.body.insertBefore(banner, doc.body.firstChild);
    var snow = doc.createElement('div');
    snow.className = 'seasonal-snow';
    snow.setAttribute('aria-hidden', 'true');
    for (var f = 0; f < 24; f++) { /* lightweight, deterministic flakes */
      var flake = doc.createElement('span');
      flake.textContent = '\u2744';
      flake.style.left = ((f * 41) % 100) + 'vw';
      flake.style.fontSize = (10 + (f * 7) % 12) + 'px';
      flake.style.animationDuration = (7 + (f * 13) % 8) + 's';
      flake.style.animationDelay = (-(f * 17) % 12) + 's';
      flake.style.opacity = String(0.45 + ((f * 11) % 50) / 100);
      snow.appendChild(flake);
    }
    doc.body.appendChild(snow);
    return true;
  }
  var api = { isChristmasSeason: isChristmasSeason, daysToChristmas: daysToChristmas,
              bannerText: bannerText, applySeasonalTheme: applySeasonalTheme };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.SeasonalTheme = api;
  if (global.document) {
    var start = function () {
      applySeasonalTheme(global.document);
      global.setInterval(function () { applySeasonalTheme(global.document); }, 60000);
    };
    if (global.document.readyState === 'loading')
      global.document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})(typeof window !== 'undefined' ? window : globalThis);
