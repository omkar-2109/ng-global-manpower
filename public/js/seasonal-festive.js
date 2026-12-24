/**
 * NG Global Manpower Services
 * International Device-Time Christmas & Winter Snow Theme
 * Automatically adjusts to each visitor's local browser clock worldwide (Dec 20 - Jan 5).
 */
(function (root) {
  'use strict';

  var SNOW_PREF_KEY = 'ng_winter_snow';
  var DISMISS_PREF_KEY = 'ng_seasonal_dismissed';

  function resolveSeasonalTheme(dateObj, searchStr) {
    var d = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? dateObj : new Date();
    var query = typeof searchStr === 'string' ? searchStr : (typeof window !== 'undefined' && window.location ? window.location.search : '');

    var preview = '';
    if (query) {
      var m = query.match(/[?&]festive=([^&#]+)/i);
      if (m && m[1]) preview = decodeURIComponent(m[1]).toLowerCase().trim();
    }

    if (preview === 'off' || preview === 'none') {
      return { active: false, key: 'off' };
    }

    var month = d.getMonth(); // 0 = Jan, 11 = Dec (visitor's local device clock)
    var day = d.getDate();

    if (preview === 'christmas' || preview === 'xmas') {
      month = 11;
      day = 25;
    } else if (preview === 'eve') {
      month = 11;
      day = 24;
    } else if (preview === 'newyear') {
      month = 0;
      day = 1;
    } else if (preview === 'winter') {
      month = 11;
      day = 22;
    }

    if (month === 11 && day === 25) {
      return {
        active: true,
        key: 'christmas_day',
        icon: '🎄',
        pillLabel: 'Merry Christmas',
        message: 'Merry Christmas from NG Global Manpower Services! Wishing Warmth, Joy & Global Opportunities Worldwide.',
        snowDense: true
      };
    }

    if (month === 11 && day === 24) {
      return {
        active: true,
        key: 'christmas_eve',
        icon: '🎄',
        pillLabel: 'Christmas Eve',
        message: 'Merry Christmas Eve! Official HR Desks Open — Wishing Joy & Global Career Opportunities.',
        snowDense: false
      };
    }

    if (month === 11 && day >= 20 && day <= 23) {
      return {
        active: true,
        key: 'winter_holiday',
        icon: '❄️',
        pillLabel: 'Holiday Season',
        message: 'Winter Recruitment Season — Verified Overseas Mandates Open Worldwide.',
        snowDense: false
      };
    }

    if (month === 11 && day >= 26 && day <= 30) {
      return {
        active: true,
        key: 'holiday_week',
        icon: '✨',
        pillLabel: "Season's Greetings",
        message: "Season's Greetings from NG Global — Explore Verified International Vacancies.",
        snowDense: false
      };
    }

    if ((month === 11 && day === 31) || (month === 0 && day <= 2)) {
      return {
        active: true,
        key: 'new_year',
        icon: '🎆',
        pillLabel: 'Happy New Year',
        message: 'Happy New Year! Start Your Global Career Journey With NG Global Manpower Services.',
        snowDense: true
      };
    }

    if (month === 0 && day >= 3 && day <= 5) {
      return {
        active: true,
        key: 'winter_grace',
        icon: '❄️',
        pillLabel: 'Winter Season',
        message: 'Winter Season Greetings from NG Global — Direct HR Coordination Open.',
        snowDense: false
      };
    }

    return { active: false, key: 'inactive' };
  }

  function initBrowserSeasonalUI() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    var canvas = document.getElementById('ngWinterSnowCanvas');
    var banner = document.getElementById('ngSeasonalBanner');
    var textEl = document.getElementById('ngSeasonalText');
    var pillEl = document.getElementById('ngSeasonalPill');
    var snowBtn = document.getElementById('ngSnowToggleBtn');
    var closeBtn = document.getElementById('ngSeasonalCloseBtn');
    var heroBadges = document.querySelectorAll('[data-seasonal-hero-pill]');

    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var animId = null;
    var flakes = [];
    var snowRunning = false;
    var currentTheme = null;

    function isSnowEnabledPref() {
      try {
        var saved = window.localStorage.getItem(SNOW_PREF_KEY);
        if (saved === 'off') return false;
        if (saved === 'on') return true;
      } catch (e) {}
      return !reducedMotion;
    }

    function setSnowEnabledPref(enabled) {
      try {
        window.localStorage.setItem(SNOW_PREF_KEY, enabled ? 'on' : 'off');
      } catch (e) {}
    }

    function isDismissedPref() {
      try {
        return window.sessionStorage.getItem(DISMISS_PREF_KEY) === '1';
      } catch (e) {
        return false;
      }
    }

    function createFlakes(width, height, dense) {
      var isSmall = width <= 640;
      var count = isSmall ? (dense ? 30 : 22) : (dense ? 56 : 40);
      var out = [];
      for (var i = 0; i < count; i++) {
        out.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 1.5 + Math.random() * 2.6,
          vy: 0.45 + Math.random() * 0.85,
          vx: (Math.random() - 0.5) * 0.35,
          swayPhase: Math.random() * Math.PI * 2,
          swaySpeed: 0.01 + Math.random() * 0.015,
          alpha: 0.42 + Math.random() * 0.42
        });
      }
      return out;
    }

    function stopSnow() {
      if (animId) {
        window.cancelAnimationFrame(animId);
        animId = null;
      }
      snowRunning = false;
      if (canvas) {
        canvas.style.display = 'none';
        var ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    function startSnow(dense) {
      if (!canvas) return;
      var ctx = canvas.getContext('2d');
      if (!ctx) return;

      stopSnow();
      snowRunning = true;
      canvas.style.display = 'block';

      var width = window.innerWidth;
      var height = window.innerHeight;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);

      function sizeCanvas() {
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        flakes = createFlakes(width, height, dense);
      }

      sizeCanvas();
      canvas._ngResizeHandler = canvas._ngResizeHandler || sizeCanvas;

      function tick() {
        if (!snowRunning) return;
        if (document.hidden) {
          animId = window.requestAnimationFrame(tick);
          return;
        }
        ctx.clearRect(0, 0, width, height);
        for (var i = 0; i < flakes.length; i++) {
          var f = flakes[i];
          f.swayPhase += f.swaySpeed;
          f.x += f.vx + Math.sin(f.swayPhase) * 0.35;
          f.y += f.vy;

          if (f.y > height + 8) {
            f.y = -8;
            f.x = Math.random() * width;
          }
          if (f.x > width + 8) f.x = -8;
          else if (f.x < -8) f.x = width + 8;

          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, ' + f.alpha.toFixed(2) + ')';
          ctx.shadowColor = 'rgba(147, 197, 253, 0.75)';
          ctx.shadowBlur = 4;
          ctx.fill();
        }
        animId = window.requestAnimationFrame(tick);
      }

      animId = window.requestAnimationFrame(tick);
    }

    function updateSnowBtnLabel(on) {
      if (!snowBtn) return;
      snowBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      snowBtn.innerHTML = on ? '<i class="fa-regular fa-snowflake"></i><span>Snow: On</span>' : '<i class="fa-regular fa-snowflake"></i><span>Snow: Off</span>';
    }

    function applySeasonalState() {
      var nextTheme = resolveSeasonalTheme(new Date());
      var changedKey = !currentTheme || currentTheme.key !== nextTheme.key;
      currentTheme = nextTheme;

      if (!nextTheme.active) {
        if (banner) banner.style.display = 'none';
        heroBadges.forEach(function (el) { el.style.display = 'none'; });
        stopSnow();
        return;
      }

      if (pillEl) pillEl.textContent = nextTheme.icon + ' ' + nextTheme.pillLabel;
      if (textEl) textEl.textContent = nextTheme.message;
      heroBadges.forEach(function (el) {
        el.textContent = nextTheme.icon + ' ' + nextTheme.pillLabel;
        el.style.display = 'inline-flex';
      });

      if (banner && !isDismissedPref()) {
        banner.style.display = 'block';
        banner.setAttribute('data-festive-key', nextTheme.key);
      }

      var wantSnow = isSnowEnabledPref();
      updateSnowBtnLabel(wantSnow);
      if (wantSnow && (!snowRunning || changedKey)) {
        startSnow(nextTheme.snowDense);
      } else if (!wantSnow) {
        stopSnow();
      }
    }

    if (snowBtn) {
      snowBtn.addEventListener('click', function () {
        var nextOn = !snowRunning;
        setSnowEnabledPref(nextOn);
        updateSnowBtnLabel(nextOn);
        if (nextOn && currentTheme && currentTheme.active) {
          startSnow(currentTheme.snowDense);
        } else {
          stopSnow();
        }
      });
    }

    if (closeBtn && banner) {
      closeBtn.addEventListener('click', function () {
        banner.style.display = 'none';
        try { window.sessionStorage.setItem(DISMISS_PREF_KEY, '1'); } catch (e) {}
      });
    }

    window.addEventListener('resize', function () {
      if (canvas && canvas._ngResizeHandler && snowRunning) {
        canvas._ngResizeHandler();
      }
    });

    applySeasonalState();
    window.setInterval(applySeasonalState, 60000);
  }

  var api = { resolveSeasonalTheme: resolveSeasonalTheme };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.NgSeasonal = api;
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initBrowserSeasonalUI);
      } else {
        initBrowserSeasonalUI();
      }
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
