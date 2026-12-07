const { COUNTRY_CATALOG, normalizeCountryEntry } = require('../config/jobTaxonomy');

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

const SUPPORTED_CURRENCIES = [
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

const STATIC_TO_INR = {
  INR: 1,
  EUR: 101.5,
  USD: 85.0,
  AED: 23.15,
  SAR: 22.65,
  QAR: 23.35,
  SGD: 63.5,
  GBP: 108.0,
  KWD: 277.0,
  OMR: 221.0,
  BHD: 225.5,
  CAD: 61.5,
  AUD: 55.5,
  NZD: 50.5,
  MYR: 19.2,
  JPY: 0.56
};

// Seed static rates from COUNTRY_CATALOG where not already explicitly tuned
for (const entry of COUNTRY_CATALOG) {
  if (entry.currency && entry.inrRate && !STATIC_TO_INR[entry.currency]) {
    STATIC_TO_INR[entry.currency] = entry.inrRate;
  }
}

let cachedSnapshot = buildSnapshot({ ...STATIC_TO_INR }, 'fallback', null);
let pendingFetch = null;

function buildSnapshot(toInrMap, source, fetchedAt) {
  const toInr = { ...STATIC_TO_INR, ...toInrMap, INR: 1 };
  const fromInr = {};
  for (const [code, val] of Object.entries(toInr)) {
    const num = Number(val);
    if (num > 0) {
      fromInr[code] = Number((1 / num).toFixed(8));
      toInr[code] = Number(num.toFixed(4));
    }
  }
  return {
    base: 'INR',
    currencies: SUPPORTED_CURRENCIES,
    toInr,
    fromInr,
    source,
    updatedAt: fetchedAt || new Date().toISOString()
  };
}

async function fetchFromOpenErApi() {
  const res = await fetch('https://open.er-api.com/v6/latest/INR', {
    signal: AbortSignal.timeout(5000),
    headers: { Accept: 'application/json' }
  });
  if (!res.ok) throw new Error(`open.er-api HTTP ${res.status}`);
  const data = await res.json();
  if (!data || !data.rates || typeof data.rates !== 'object') {
    throw new Error('open.er-api invalid payload');
  }
  const map = {};
  for (const cur of SUPPORTED_CURRENCIES) {
    const perInr = Number(data.rates[cur.code]);
    if (perInr > 0) {
      map[cur.code] = cur.code === 'INR' ? 1 : (1 / perInr);
    }
  }
  return map;
}

async function fetchFromJsdelivrMirror() {
  const res = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/inr.json', {
    signal: AbortSignal.timeout(5000),
    headers: { Accept: 'application/json' }
  });
  if (!res.ok) throw new Error(`jsdelivr currency HTTP ${res.status}`);
  const data = await res.json();
  const ratesObj = data && data.inr;
  if (!ratesObj || typeof ratesObj !== 'object') {
    throw new Error('jsdelivr currency invalid payload');
  }
  const map = {};
  for (const cur of SUPPORTED_CURRENCIES) {
    const perInr = Number(ratesObj[cur.code.toLowerCase()]);
    if (perInr > 0) {
      map[cur.code] = cur.code === 'INR' ? 1 : (1 / perInr);
    }
  }
  return map;
}

const currencyService = {
  SUPPORTED_CURRENCIES,

  getCachedSnapshotSync() {
    return cachedSnapshot;
  },

  async refreshRates(force = false) {
    const age = Date.now() - Date.parse(cachedSnapshot.updatedAt || 0);
    if (!force && cachedSnapshot.source === 'live' && age >= 0 && age < CACHE_TTL_MS) {
      return cachedSnapshot;
    }
    if (pendingFetch) return pendingFetch;

    pendingFetch = (async () => {
      try {
        const liveMap = await fetchFromOpenErApi();
        cachedSnapshot = buildSnapshot(liveMap, 'live', new Date().toISOString());
        return cachedSnapshot;
      } catch (err1) {
        try {
          const backupMap = await fetchFromJsdelivrMirror();
          cachedSnapshot = buildSnapshot(backupMap, 'live', new Date().toISOString());
          return cachedSnapshot;
        } catch (err2) {
          if (cachedSnapshot.source !== 'live') {
            cachedSnapshot = buildSnapshot({ ...STATIC_TO_INR }, 'fallback', new Date().toISOString());
          }
          return cachedSnapshot;
        }
      } finally {
        pendingFetch = null;
      }
    })();

    return pendingFetch;
  },

  async getRatesSnapshot() {
    if (process.env.NODE_ENV === 'test') {
      return cachedSnapshot;
    }
    return this.refreshRates(false);
  },

  detectCurrencyFromText(salaryText, countryName) {
    const text = String(salaryText || '');
    const upper = text.toUpperCase();
    if (text.includes('€') || /\bEUR\b/.test(upper)) return 'EUR';
    if (text.includes('£') || /\bGBP\b/.test(upper)) return 'GBP';
    if (text.includes('₹') || /\bINR\b/.test(upper) || /\bRS\.?/i.test(text) || /\bLAKH\b/i.test(text)) return 'INR';
    if (/\bAED\b/.test(upper)) return 'AED';
    if (/\bSAR\b/.test(upper)) return 'SAR';
    if (/\bQAR\b/.test(upper)) return 'QAR';
    if (/\bKWD\b/.test(upper)) return 'KWD';
    if (/\bOMR\b/.test(upper)) return 'OMR';
    if (/\bBHD\b/.test(upper)) return 'BHD';
    if (/\bSGD\b|\bS\$/i.test(upper)) return 'SGD';
    if (/\bCAD\b/.test(upper)) return 'CAD';
    if (/\bAUD\b/.test(upper)) return 'AUD';
    if (/\bNZD\b/.test(upper)) return 'NZD';
    if (/\bMYR\b/.test(upper)) return 'MYR';
    if (text.includes('¥') || /\bJPY\b/.test(upper)) return 'JPY';
    if (text.includes('$') || /\bUSD\b/.test(upper)) return 'USD';

    const entry = normalizeCountryEntry(countryName);
    return (entry && entry.currency) ? entry.currency : 'EUR';
  },

  extractSalaryNumbers(salaryText) {
    const raw = String(salaryText || '');
    if (!raw.trim()) return null;
    const isLakh = /lakh|lac/i.test(raw);
    const cleaned = raw.replace(/,/g, '');
    const matches = cleaned.match(/\d+(?:\.\d+)?/g);
    if (!matches || matches.length === 0) return null;
    const nums = matches
      .map(n => parseFloat(n) * (isLakh ? 100000 : 1))
      .filter(n => Number.isFinite(n) && n > 0 && n < 100000000);
    if (nums.length === 0) return null;
    const min = nums[0];
    const max = nums.length > 1 && nums[1] >= nums[0] ? nums[1] : null;
    return { min, max };
  },

  convertAmount(amount, fromCode, toCode, snapshot = cachedSnapshot) {
    const val = Number(amount);
    if (!Number.isFinite(val) || val <= 0) return 0;
    const fromRate = Number((snapshot && snapshot.toInr && snapshot.toInr[fromCode]) || STATIC_TO_INR[fromCode] || 1);
    const toRate = Number((snapshot && snapshot.toInr && snapshot.toInr[toCode]) || STATIC_TO_INR[toCode] || 1);
    if (fromCode === toCode) return val;
    const inInr = val * fromRate;
    return inInr / toRate;
  },

  formatCurrencyNumber(amount, code) {
    if (!Number.isFinite(amount) || amount <= 0) return '';
    if (code === 'INR') {
      if (amount >= 100000) {
        return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '')} Lakh`;
      }
      return `₹${Math.round(amount).toLocaleString('en-IN')}`;
    }
    const curMeta = SUPPORTED_CURRENCIES.find(c => c.code === code);
    const sym = curMeta ? curMeta.symbol : code;
    const formatted = amount >= 100 ? Math.round(amount).toLocaleString('en-US') : amount.toFixed(2);
    return sym.length <= 2 ? `${sym}${formatted}` : `${sym} ${formatted}`;
  },

  formatConvertedSalaryRange(salaryText, countryName, targetCode = 'INR', snapshot = cachedSnapshot) {
    const parsed = this.extractSalaryNumbers(salaryText);
    if (!parsed) return '';
    const sourceCode = this.detectCurrencyFromText(salaryText, countryName);
    const cMin = this.convertAmount(parsed.min, sourceCode, targetCode, snapshot);
    const cMax = parsed.max ? this.convertAmount(parsed.max, sourceCode, targetCode, snapshot) : null;
    const left = this.formatCurrencyNumber(cMin, targetCode);
    if (!cMax) return `${left} / mo`;
    const right = this.formatCurrencyNumber(cMax, targetCode);
    return `${left} – ${right} / mo`;
  },

  formatIstClockString(date = new Date(), includeSeconds = true) {
    try {
      const opts = {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      };
      if (includeSeconds) opts.second = '2-digit';
      const timeStr = new Intl.DateTimeFormat('en-IN', opts).format(date).toUpperCase();
      return `IST ${timeStr}`;
    } catch {
      return 'IST --:--';
    }
  }
};

module.exports = currencyService;
