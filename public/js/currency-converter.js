(function () {
  'use strict';

  const DEFAULT_CURRENCIES = [
    { code: 'INR', symbol: '₹', name: 'Indian Rupee', flag: '🇮🇳' },
    { code: 'EUR', symbol: '€', name: 'Euro (Schengen)', flag: '🇪🇺' },
    { code: 'USD', symbol: '$', name: 'US Dollar', flag: '🇺🇸' },
    { code: 'AED', symbol: 'AED', name: 'UAE Dirham', flag: '🇦🇪' },
    { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', flag: '🇸🇦' },
    { code: 'QAR', symbol: 'QAR', name: 'Qatari Riyal', flag: '🇶🇦' },
    { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', flag: '🇸🇬' },
    { code: 'GBP', symbol: '£', name: 'British Pound', flag: '🇬🇧' },
    { code: 'KWD', symbol: 'KWD', name: 'Kuwaiti Dinar', flag: '🇰🇼' },
    { code: 'OMR', symbol: 'OMR', name: 'Omani Rial', flag: '🇴🇲' },
    { code: 'BHD', symbol: 'BHD', name: 'Bahraini Dinar', flag: '🇧🇭' },
    { code: 'CAD', symbol: 'CAD', name: 'Canadian Dollar', flag: '🇨🇦' },
    { code: 'AUD', symbol: 'AUD', name: 'Australian Dollar', flag: '🇦🇺' },
    { code: 'NZD', symbol: 'NZD', name: 'New Zealand Dollar', flag: '🇳🇿' },
    { code: 'MYR', symbol: 'MYR', name: 'Malaysian Ringgit', flag: '🇲🇾' },
    { code: 'JPY', symbol: '¥', name: 'Japanese Yen', flag: '🇯🇵' }
  ];

  let snapshot = (window.NG_CURRENCY_SNAPSHOT && window.NG_CURRENCY_SNAPSHOT.toInr)
    ? window.NG_CURRENCY_SNAPSHOT
    : {
        base: 'INR',
        source: 'fallback',
        currencies: DEFAULT_CURRENCIES,
        toInr: { INR: 1, EUR: 101.5, USD: 85, AED: 23.15, SAR: 22.65, QAR: 23.35, SGD: 63.5, GBP: 108, KWD: 277, OMR: 221, BHD: 225.5, CAD: 61.5, AUD: 55.5, NZD: 50.5, MYR: 19.2, JPY: 0.56 }
      };

  async function refreshRates() {
    try {
      const res = await fetch('/api/v1/currency/rates', { headers: { Accept: 'application/json' } });
      if (!res.ok) return snapshot;
      const data = await res.json();
      if (data && data.toInr) {
        snapshot = data;
        document.dispatchEvent(new CustomEvent('ng:currency-updated', { detail: snapshot }));
      }
    } catch (e) {}
    return snapshot;
  }

  function convert(amount, fromCode, toCode) {
    const val = Number(amount);
    if (!Number.isFinite(val) || val <= 0) return 0;
    const fromRate = Number((snapshot.toInr && snapshot.toInr[fromCode]) || 1);
    const toRate = Number((snapshot.toInr && snapshot.toInr[toCode]) || 1);
    if (fromCode === toCode) return val;
    return (val * fromRate) / toRate;
  }

  function formatMoney(amount, code, compactInr) {
    if (!Number.isFinite(amount) || amount <= 0) return '';
    if (code === 'INR') {
      if (compactInr && amount >= 100000) {
        return '₹' + (amount / 100000).toFixed(2).replace(/\.00$/, '') + ' Lakh';
      }
      return '₹' + Math.round(amount).toLocaleString('en-IN');
    }
    const meta = (snapshot.currencies || DEFAULT_CURRENCIES).find(c => c.code === code);
    const sym = meta ? meta.symbol : code;
    const formatted = amount >= 100 ? Math.round(amount).toLocaleString('en-US') : amount.toFixed(2);
    return sym.length <= 2 ? sym + formatted : sym + ' ' + formatted;
  }

  function extractRange(salaryText) {
    const raw = String(salaryText || '');
    if (!raw.trim()) return null;
    const isLakh = /lakh|lac/i.test(raw);
    const cleaned = raw.replace(/,/g, '');
    const matches = cleaned.match(/\d+(?:\.\d+)?/g);
    if (!matches || !matches.length) return null;
    const nums = matches.map(n => parseFloat(n) * (isLakh ? 100000 : 1)).filter(n => Number.isFinite(n) && n > 0 && n < 100000000);
    if (!nums.length) return null;
    return { min: nums[0], max: (nums.length > 1 && nums[1] >= nums[0]) ? nums[1] : null };
  }

  function convertRangeText(salaryText, sourceCode, targetCode) {
    const parsed = extractRange(salaryText);
    if (!parsed) return salaryText;
    const cMin = convert(parsed.min, sourceCode || 'EUR', targetCode);
    const cMax = parsed.max ? convert(parsed.max, sourceCode || 'EUR', targetCode) : null;
    const left = formatMoney(cMin, targetCode, true);
    if (!cMax) return left + ' / mo';
    return left + ' – ' + formatMoney(cMax, targetCode, true) + ' / mo';
  }

  function switchSalaryCards(targetCurrency) {
    const els = document.querySelectorAll('.js-salary-display');
    els.forEach(function (el) {
      const origPrimary = el.getAttribute('data-orig-primary') || '';
      const rawText = el.getAttribute('data-salary-raw') || origPrimary;
      const srcCurr = el.getAttribute('data-salary-currency') || 'EUR';
      if (!targetCurrency || targetCurrency === 'ORIG') {
        el.textContent = origPrimary;
        el.classList.remove('is-converted');
        return;
      }
      const parsed = extractRange(rawText);
      if (!parsed) {
        el.textContent = origPrimary;
        return;
      }
      el.textContent = convertRangeText(rawText, srcCurr, targetCurrency);
      el.classList.add('is-converted');
    });

    // Update active pill buttons if any
    document.querySelectorAll('[data-currency-switch]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-currency-switch') === (targetCurrency || 'ORIG'));
    });
  }

  function computeModalConversion() {
    const amtInput = document.getElementById('ngConvAmount');
    const fromSel = document.getElementById('ngConvFrom');
    const toSel = document.getElementById('ngConvTo');
    const outEl = document.getElementById('ngConvOutput');
    const rateEl = document.getElementById('ngConvRateInfo');
    if (!amtInput || !fromSel || !toSel || !outEl) return;

    const amt = parseFloat(amtInput.value || '0');
    const from = fromSel.value || 'EUR';
    const to = toSel.value || 'INR';
    if (!Number.isFinite(amt) || amt <= 0) {
      outEl.textContent = 'Enter a valid amount';
      return;
    }
    const result = convert(amt, from, to);
    outEl.textContent = formatMoney(result, to, true);
    if (rateEl) {
      const unitRate = convert(1, from, to);
      const srcLabel = snapshot.source === 'live' ? 'Live market rate' : 'Reference rate';
      rateEl.textContent = '1 ' + from + ' = ' + (unitRate >= 10 ? unitRate.toFixed(2) : unitRate.toFixed(4)) + ' ' + to + ' • ' + srcLabel;
    }
  }

  function openConverterModal(prefillAmount, prefillFrom, prefillTo) {
    const modal = document.getElementById('ngCurrencyModal');
    if (!modal) return;
    const amtInput = document.getElementById('ngConvAmount');
    const fromSel = document.getElementById('ngConvFrom');
    const toSel = document.getElementById('ngConvTo');
    if (amtInput && prefillAmount) amtInput.value = String(prefillAmount);
    if (fromSel && prefillFrom) fromSel.value = prefillFrom;
    if (toSel && prefillTo) toSel.value = prefillTo;
    computeModalConversion();
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    refreshRates().then(computeModalConversion);
  }

  function closeConverterModal() {
    const modal = document.getElementById('ngCurrencyModal');
    if (!modal) return;
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
  }

  function swapConverterCurrencies() {
    const fromSel = document.getElementById('ngConvFrom');
    const toSel = document.getElementById('ngConvTo');
    if (!fromSel || !toSel) return;
    const tmp = fromSel.value;
    fromSel.value = toSel.value;
    toSel.value = tmp;
    computeModalConversion();
  }

  // Bind inline Job Detail salary switcher
  function initInlineDetailConverter() {
    const detailWidget = document.getElementById('jobSalaryConverter');
    if (!detailWidget) return;
    const rawSalary = detailWidget.getAttribute('data-salary-raw') || '';
    const srcCurrency = detailWidget.getAttribute('data-salary-currency') || 'EUR';
    const resultEl = document.getElementById('jobSalaryConvertedDisplay');
    const noteEl = document.getElementById('jobSalaryRateMeta');
    const btns = detailWidget.querySelectorAll('[data-detail-curr]');

    function renderDetail(targetCurr) {
      btns.forEach(b => b.classList.toggle('active', b.getAttribute('data-detail-curr') === targetCurr));
      if (!resultEl) return;
      const converted = convertRangeText(rawSalary, srcCurrency, targetCurr);
      resultEl.textContent = converted;
      if (noteEl) {
        const rate = convert(1, srcCurrency, targetCurr);
        const tag = snapshot.source === 'live' ? 'Live Rate' : 'Approx. Rate';
        noteEl.textContent = '1 ' + srcCurrency + ' ≈ ' + (rate >= 10 ? rate.toFixed(2) : rate.toFixed(4)) + ' ' + targetCurr + ' (' + tag + ')';
      }
    }

    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        renderDetail(btn.getAttribute('data-detail-curr'));
      });
    });

    const activeBtn = detailWidget.querySelector('[data-detail-curr].active') || btns[0];
    if (activeBtn) renderDetail(activeBtn.getAttribute('data-detail-curr'));
    document.addEventListener('ng:currency-updated', function () {
      const currentActive = detailWidget.querySelector('[data-detail-curr].active');
      if (currentActive) renderDetail(currentActive.getAttribute('data-detail-curr'));
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    const amtInput = document.getElementById('ngConvAmount');
    const fromSel = document.getElementById('ngConvFrom');
    const toSel = document.getElementById('ngConvTo');
    if (amtInput) amtInput.addEventListener('input', computeModalConversion);
    if (fromSel) fromSel.addEventListener('change', computeModalConversion);
    if (toSel) toSel.addEventListener('change', computeModalConversion);
    initInlineDetailConverter();
    refreshRates();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeConverterModal();
  });

  window.NgCurrency = {
    getSnapshot: function () { return snapshot; },
    refreshRates: refreshRates,
    convert: convert,
    formatMoney: formatMoney,
    extractRange: extractRange,
    convertRangeText: convertRangeText,
    switchSalaryCards: switchSalaryCards,
    openConverterModal: openConverterModal,
    closeConverterModal: closeConverterModal,
    swapConverterCurrencies: swapConverterCurrencies,
    computeModalConversion: computeModalConversion
  };
})();
