(function () {
  'use strict';

  function openPortalFilterSheet(sheetId, backdropId) {
    const sheet = document.getElementById(sheetId);
    const backdrop = document.getElementById(backdropId || sheetId + 'Backdrop');
    if (!sheet) return;
    sheet.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closePortalFilterSheet(sheetId, backdropId) {
    const sheet = document.getElementById(sheetId);
    const backdrop = document.getElementById(backdropId || sheetId + 'Backdrop');
    if (sheet) sheet.classList.remove('active');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      document.querySelectorAll('.crm-filter-sheet.active').forEach(function (el) {
        el.classList.remove('active');
      });
      document.querySelectorAll('.crm-filter-sheet-backdrop.active').forEach(function (el) {
        el.classList.remove('active');
      });
      document.body.style.overflow = '';
    }
  });

  window.openPortalFilterSheet = openPortalFilterSheet;
  window.closePortalFilterSheet = closePortalFilterSheet;
})();
