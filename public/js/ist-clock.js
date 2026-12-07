(function () {
  'use strict';

  function formatIst(compact) {
    try {
      const now = new Date();
      const timeOpts = {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      };
      if (!compact) timeOpts.second = '2-digit';
      const timeStr = new Intl.DateTimeFormat('en-IN', timeOpts).format(now).toUpperCase();
      if (compact) return 'IST ' + timeStr;
      const dateStr = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short'
      }).format(now);
      return 'IST ' + timeStr + ' • ' + dateStr;
    } catch (e) {
      return 'IST (UTC+5:30)';
    }
  }

  function updateAllClocks() {
    const isNarrow = window.innerWidth <= 768;
    const nodes = document.querySelectorAll('[data-ist-clock]');
    if (!nodes.length) return;
    nodes.forEach(function (el) {
      const compact = isNarrow || el.getAttribute('data-ist-compact') === 'true';
      el.textContent = formatIst(compact);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      updateAllClocks();
      setInterval(updateAllClocks, 1000);
    });
  } else {
    updateAllClocks();
    setInterval(updateAllClocks, 1000);
  }
  window.addEventListener('resize', updateAllClocks, { passive: true });
})();
