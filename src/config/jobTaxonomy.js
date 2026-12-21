// Canonical A-Z Country Catalog, SVG Flag Mapping & 18-Category Recruitment Taxonomy

const COUNTRY_CATALOG = [
  { country: 'Albania', iso2: 'al', iso3: 'ALB', flag: '🇦🇱', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['albania', 'tirana', '🇦🇱'] },
  { country: 'Australia', iso2: 'au', iso3: 'AUS', flag: '🇦🇺', currency: 'AUD', symbol: 'AUD', inrRate: 56, patterns: ['australia', 'sydney', 'melbourne', 'brisbane', 'perth', '🇦🇺'] },
  { country: 'Austria', iso2: 'at', iso3: 'AUT', flag: '🇦🇹', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['austria', 'vienna', 'graz', '🇦🇹'] },
  { country: 'Bahrain', iso2: 'bh', iso3: 'BHR', flag: '🇧🇭', currency: 'BHD', symbol: 'BHD', inrRate: 225, patterns: ['bahrain', 'manama', '🇧🇭'] },
  { country: 'Belgium', iso2: 'be', iso3: 'BEL', flag: '🇧🇪', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['belgium', 'brussels', 'antwerp', '🇧🇪'] },
  { country: 'Canada', iso2: 'ca', iso3: 'CAN', flag: '🇨🇦', currency: 'CAD', symbol: 'CAD', inrRate: 62, patterns: ['canada', 'toronto', 'vancouver', 'calgary', 'montreal', '🇨🇦'] },
  { country: 'Croatia', iso2: 'hr', iso3: 'HRV', flag: '🇭🇷', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['croatia', 'zagreb', 'split', '🇭🇷'] },
  { country: 'Cyprus', iso2: 'cy', iso3: 'CYP', flag: '🇨🇾', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['cyprus', 'limassol', 'nicosia', 'larnaca', '🇨🇾'] },
  { country: 'Czech Republic', iso2: 'cz', iso3: 'CZE', flag: '🇨🇿', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['czech', 'prague', 'brno', '🇨🇿'] },
  { country: 'Denmark', iso2: 'dk', iso3: 'DNK', flag: '🇩🇰', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['denmark', 'copenhagen', 'aarhus', '🇩🇰'] },
  { country: 'Europe (Multi-Country)', iso2: 'eu', iso3: 'EUR', flag: '🇪🇺', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['europe', 'schengen', '🇪🇺'] },
  { country: 'Finland', iso2: 'fi', iso3: 'FIN', flag: '🇫🇮', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['finland', 'helsinki', 'tampere', '🇫🇮'] },
  { country: 'France', iso2: 'fr', iso3: 'FRA', flag: '🇫🇷', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['france', 'paris', 'lyon', 'marseille', '🇫🇷'] },
  { country: 'Germany', iso2: 'de', iso3: 'DEU', flag: '🇩🇪', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['germany', 'deutschland', 'berlin', 'munich', 'frankfurt', 'hamburg', 'stuttgart', '🇩🇪'] },
  { country: 'Greece', iso2: 'gr', iso3: 'GRC', flag: '🇬🇷', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['greece', 'athens', 'thessaloniki', '🇬🇷'] },
  { country: 'Hungary', iso2: 'hu', iso3: 'HUN', flag: '🇭🇺', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['hungary', 'budapest', 'debrecen', '🇭🇺'] },
  { country: 'Ireland', iso2: 'ie', iso3: 'IRL', flag: '🇮🇪', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['ireland', 'dublin', 'cork', '🇮🇪'] },
  { country: 'Israel', iso2: 'il', iso3: 'ISR', flag: '🇮🇱', currency: 'USD', symbol: '$', inrRate: 85, patterns: ['israel', 'tel aviv', 'jerusalem', 'haifa', '🇮🇱'] },
  { country: 'Italy', iso2: 'it', iso3: 'ITA', flag: '🇮🇹', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['italy', 'milan', 'rome', 'turin', '🇮🇹'] },
  { country: 'Japan', iso2: 'jp', iso3: 'JPN', flag: '🇯🇵', currency: 'JPY', symbol: '¥', inrRate: 0.56, patterns: ['japan', 'tokyo', 'osaka', '🇯🇵'] },
  { country: 'Kuwait', iso2: 'kw', iso3: 'KWT', flag: '🇰🇼', currency: 'KWD', symbol: 'KWD', inrRate: 278, patterns: ['kuwait', '🇰🇼'] },
  { country: 'Luxembourg', iso2: 'lu', iso3: 'LUX', flag: '🇱🇺', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['luxembourg', 'kirchberg', 'differdange', 'esch-sur-alzette', '🇱🇺'] },
  { country: 'Malaysia', iso2: 'my', iso3: 'MYS', flag: '🇲🇾', currency: 'MYR', symbol: 'MYR', inrRate: 19, patterns: ['malaysia', 'kuala lumpur', 'penang', 'johor', '🇲🇾'] },
  { country: 'Malta', iso2: 'mt', iso3: 'MLT', flag: '🇲🇹', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['malta', 'valletta', 'sliema', '🇲🇹'] },
  { country: 'Montenegro', iso2: 'me', iso3: 'MNE', flag: '🇲🇪', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['montenegro', 'podgorica', '🇲🇪'] },
  { country: 'Netherlands', iso2: 'nl', iso3: 'NLD', flag: '🇳🇱', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['netherlands', 'the netherlands', 'holland', 'amersfoort', 'rotterdam', 'amsterdam', 'eindhoven', 'tilburg', 'venlo', 'utrecht', 'zwolle', 'apeldoorn', 'breda', 'duiven', 'heteren', 'puttershoek', '🇳🇱'] },
  { country: 'New Zealand', iso2: 'nz', iso3: 'NZL', flag: '🇳🇿', currency: 'NZD', symbol: 'NZD', inrRate: 51, patterns: ['new zealand', 'auckland', 'wellington', 'christchurch', '🇳🇿'] },
  { country: 'Norway', iso2: 'no', iso3: 'NOR', flag: '🇳🇴', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['norway', 'oslo', 'bergen', 'trondheim', 'drammen', 'kristiansand', 'fredrikstad', '🇳🇴'] },
  { country: 'Oman', iso2: 'om', iso3: 'OMN', flag: '🇴🇲', currency: 'OMR', symbol: 'OMR', inrRate: 220, patterns: ['oman', 'muscat', 'sohar', '🇴🇲'] },
  { country: 'Poland', iso2: 'pl', iso3: 'POL', flag: '🇵🇱', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['poland', 'warsaw', 'krakow', 'gdansk', 'wroclaw', 'poznan', '🇵🇱'] },
  { country: 'Portugal', iso2: 'pt', iso3: 'PRT', flag: '🇵🇹', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['portugal', 'lisbon', 'porto', '🇵🇹'] },
  { country: 'Qatar', iso2: 'qa', iso3: 'QAT', flag: '🇶🇦', currency: 'QAR', symbol: 'QAR', inrRate: 23.5, patterns: ['qatar', 'doha', 'wakrah', 'lusail', '🇶🇦'] },
  { country: 'Romania', iso2: 'ro', iso3: 'ROU', flag: '🇷🇴', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['romania', 'bucharest', 'cluj', 'timisoara', '🇷🇴'] },
  { country: 'Russia', iso2: 'ru', iso3: 'RUS', flag: '🇷🇺', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['russia', 'moscow', 'saint petersburg', '🇷🇺'] },
  { country: 'Saudi Arabia', iso2: 'sa', iso3: 'KSA', flag: '🇸🇦', currency: 'SAR', symbol: 'SAR', inrRate: 23, patterns: ['saudi arabia', 'saudi', 'ksa', 'riyadh', 'jeddah', 'neom', 'dammam', 'jubail', 'khobar', '🇸🇦'] },
  { country: 'Serbia', iso2: 'rs', iso3: 'SRB', flag: '🇷🇸', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['serbia', 'belgrade', 'novi sad', '🇷🇸'] },
  { country: 'Singapore', iso2: 'sg', iso3: 'SGP', flag: '🇸🇬', currency: 'SGD', symbol: 'SGD', inrRate: 64, patterns: ['singapore', 'jurong', 'changi', '🇸🇬'] },
  { country: 'Slovakia', iso2: 'sk', iso3: 'SVK', flag: '🇸🇰', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['slovakia', 'bratislava', 'kosice', '🇸🇰'] },
  { country: 'Spain', iso2: 'es', iso3: 'ESP', flag: '🇪🇸', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['spain', 'madrid', 'barcelona', 'valencia', '🇪🇸'] },
  { country: 'Sweden', iso2: 'se', iso3: 'SWE', flag: '🇸🇪', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['sweden', 'stockholm', 'gothenburg', '🇸🇪'] },
  { country: 'United Arab Emirates', iso2: 'ae', iso3: 'UAE', flag: '🇦🇪', currency: 'AED', symbol: 'AED', inrRate: 23, patterns: ['united arab emirates', 'uae', 'dubai', 'abu dhabi', 'sharjah', 'ajman', '🇦🇪'] },
  { country: 'United Kingdom', iso2: 'gb', iso3: 'GBR', flag: '🇬🇧', currency: 'GBP', symbol: '£', inrRate: 108, patterns: ['united kingdom', 'england', 'scotland', 'london', 'manchester', 'birmingham', 'uk work', '🇬🇧'] },
  { country: 'United States', iso2: 'us', iso3: 'USA', flag: '🇺🇸', currency: 'USD', symbol: '$', inrRate: 85, patterns: ['united states', 'usa', 'h-2b', 'h2b', '🇺🇸'] }
].map(entry => ({
  ...entry,
  flagUrl: `/images/flags/${entry.iso2}.svg`
})).sort((a, b) => a.country.localeCompare(b.country));

// Canonical A-Z 18-Category Recruitment Taxonomy
const JOB_CATEGORIES = [
  { name: 'Agriculture, Farming & Greenhouse', icon: 'fa-seedling', subtitle: 'Greenhouse, Horticulture, Livestock', keywords: ['agriculture', 'farm', 'greenhouse', 'dairy', 'poultry', 'crop', 'gardener', 'landscape', 'flower'] },
  { name: 'Automotive & Heavy Mechanics', icon: 'fa-car-wrench', subtitle: 'Diesel Mechanics, Denters, Painters', keywords: ['automotive', 'mechanic', 'auto', 'diesel', 'tyre', 'denter', 'spray painter', 'vehicle', 'garage'] },
  { name: 'Construction & Civil Infrastructure', icon: 'fa-trowel-bricks', subtitle: 'Masons, Carpenters, Steel Fixers', keywords: ['construction', 'civil', 'mason', 'carpenter', 'shuttering', 'tile', 'scaffolder', 'steel fixer', 'plasterer', 'concrete', 'road', 'rebar', 'builder'] },
  { name: 'Domestic Helpers & Caretakers', icon: 'fa-house-user', subtitle: 'Housekeepers, Nannies, Home Aides', keywords: ['domestic', 'maid', 'nanny', 'caretaker', 'babysitter', 'home aide'] },
  { name: 'Electrical, Plumbing & MEP', icon: 'fa-screwdriver-wrench', subtitle: 'Electricians, Plumbers, HVAC Techs', keywords: ['electrician', 'electrical', 'plumber', 'plumbing', 'mep', 'hvac', 'ac tech', 'chiller', 'duct', 'wireman'] },
  { name: 'Food Processing & Beverage', icon: 'fa-wheat-awn', subtitle: 'Bakery, Meat & Seafood Packaging', keywords: ['food processing', 'bakery', 'butcher', 'slaughterhouse', 'seafood', 'meat', 'dairy factory', 'beverage', 'bottling'] },
  { name: 'General Skilled & Semi-Skilled Trades', icon: 'fa-helmet-safety', subtitle: 'General Helpers & Site Workers', keywords: ['general worker', 'helper', 'labourer', 'laborer', 'handyman', 'general trade'] },
  { name: 'Healthcare, Nursing & Caregiving', icon: 'fa-user-nurse', subtitle: 'Nurses, Caregivers, Hospital Staff', keywords: ['healthcare', 'nurse', 'nursing', 'hospital', 'caregiver', 'elderly care', 'patient', 'medical assistant', 'pharmacy'] },
  { name: 'Heavy & Light Vehicle Driving', icon: 'fa-truck-moving', subtitle: 'Trailer, Bus, Van & Courier Drivers', keywords: ['driver', 'driving', 'trailer', 'truck driver', 'hgv', 'lgv', 'bus driver', 'delivery rider', 'courier', 'chauffeur'] },
  { name: 'Hospitality, Events & Catering', icon: 'fa-utensils', subtitle: 'Event Staff, Chefs, Waiters, Hotels', keywords: ['hospitality', 'event staff', 'catering', 'hotel', 'restaurant', 'waiter', 'chef', 'cook', 'kitchen', 'steward', 'banquet', 'barista', 'bartender'] },
  { name: 'Housekeeping, Cleaning & Facility', icon: 'fa-broom', subtitle: 'Industrial & Hotel Housekeeping', keywords: ['housekeeping', 'cleaner', 'cleaning', 'janitor', 'laundry', 'linen', 'facility', 'maintenance'] },
  { name: 'IT, Telecom & Technical Support', icon: 'fa-laptop-code', subtitle: 'Fiber Optic, Network & Electronics', keywords: ['it ', 'telecom', 'fiber', 'network', 'cctv', 'technician', 'computer', 'software', 'electronics tech'] },
  { name: 'Logistics, Warehouse & Packaging', icon: 'fa-boxes-packing', subtitle: 'Order Pickers, Forklift, Sorting', keywords: ['logistics', 'warehouse', 'order picker', 'packer', 'packing', 'forklift', 'parcel', 'sorting', 'inventory', 'fulfillment', 'dispatch', 'supply chain'] },
  { name: 'Manufacturing & Industrial Production', icon: 'fa-industry', subtitle: 'Factory Operators, Assembly, CNC', keywords: ['manufacturing', 'factory', 'production', 'assembly', 'operator', 'machine operator', 'cnc', 'plastics', 'cosmetics', 'furniture', 'appliance', 'line worker'] },
  { name: 'Marine, Shipyards & Offshore', icon: 'fa-ship', subtitle: 'Shipbuilding, Drydock & Marine Crew', keywords: ['marine', 'shipyard', 'drydock', 'vessel', 'hull', 'blaster', 'sandblaster'] },
  { name: 'Oil, Gas & Petrochemicals', icon: 'fa-gas-pump', subtitle: 'Refinery, Offshore Rig & Piping', keywords: ['oil', 'gas', 'refinery', 'petrochemical', 'offshore', 'rig', 'shut down', 'shutdown'] },
  { name: 'Security & Safety Operations', icon: 'fa-shield-halved', subtitle: 'Security Guards, Safety & Fire Watch', keywords: ['security', 'guard', 'bouncer', 'patrol', 'hse', 'safety officer', 'fire watch', 'lifeguard'] },
  { name: 'Supermarket, Retail & Store Operations', icon: 'fa-cart-shopping', subtitle: 'Storekeepers, Cashiers, Shelves', keywords: ['supermarket', 'grocery', 'retail', 'storekeeper', 'cashier', 'merchandiser', 'shop', 'hypermarket'] }
].sort((a, b) => a.name.localeCompare(b.name));

// Map legacy 6 categories cleanly when keywords also match better categories or keep exact match
const LEGACY_CATEGORY_MAP = {
  'logistics & heavy driving': 'Logistics, Warehouse & Packaging',
  'hospitality & catering': 'Hospitality, Events & Catering',
  'manufacturing & industrial': 'Manufacturing & Industrial Production',
  'electrical, plumbing & mep': 'Electrical, Plumbing & MEP',
  'construction & infrastructure': 'Construction & Civil Infrastructure',
  'oil & gas': 'Oil, Gas & Petrochemicals'
};

function cleanEntityText(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&#x2F;|&#47;/g, '/')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '')
    .trim();
}

function normalizeCountryEntry(rawCountry) {
  const cleaned = cleanEntityText(rawCountry);
  const baseName = cleaned.split('(')[0].trim();
  const lower = cleaned.toLowerCase();
  const baseLower = baseName.toLowerCase();

  // Extract optional permit inside parentheses e.g. "Singapore (Work Permit)"
  const parenMatch = cleaned.match(/\(([^)]+)\)/);
  const permitHint = parenMatch ? parenMatch[1].trim() : '';

  for (const entry of COUNTRY_CATALOG) {
    if (entry.country.toLowerCase() === baseLower || entry.country.toLowerCase() === lower) {
      return { ...entry, permitHint };
    }
  }

  for (const entry of COUNTRY_CATALOG) {
    if (entry.patterns.some(pat => baseLower === pat || lower.includes(pat))) {
      return { ...entry, permitHint };
    }
  }

  return {
    country: baseName ? baseName.replace(/\b\w/g, c => c.toUpperCase()) : 'International',
    iso2: 'glb',
    iso3: 'GLB',
    flag: '🌐',
    flagUrl: '/images/flags/glb.svg',
    currency: 'EUR',
    symbol: '€',
    inrRate: 101.5,
    permitHint
  };
}

function getFlagInfo(jobOrCountry) {
  if (!jobOrCountry) {
    return { iso2: 'glb', flagUrl: '/images/flags/glb.svg', flagEmoji: '🌐', countryDisplay: 'International' };
  }
  const rawCountry = typeof jobOrCountry === 'string'
    ? jobOrCountry
    : (jobOrCountry.country || '');
  const entry = normalizeCountryEntry(rawCountry);

  // Fallback check via job_code prefix e.g. NG-NLD-1234 -> nld
  if (entry.iso2 === 'glb' && typeof jobOrCountry === 'object' && jobOrCountry.job_code) {
    const m = String(jobOrCountry.job_code).match(/^NG-([A-Z]{3})-/i);
    if (m) {
      const byIso3 = COUNTRY_CATALOG.find(c => c.iso3 === m[1].toUpperCase());
      if (byIso3) {
        return {
          iso2: byIso3.iso2,
          flagUrl: byIso3.flagUrl,
          flagEmoji: byIso3.flag,
          countryDisplay: byIso3.country
        };
      }
    }
  }

  return {
    iso2: entry.iso2,
    flagUrl: entry.flagUrl,
    flagEmoji: entry.flag,
    countryDisplay: entry.country
  };
}

function classifyCategoryFromText(title = '', description = '', currentCategory = '') {
  const titleLower = String(title || '').toLowerCase();
  const fullLower = `${title} ${description}`.toLowerCase();

  // Check exact match in new 18 categories first
  const cleanCat = cleanEntityText(currentCategory).toLowerCase();
  const exactNew = JOB_CATEGORIES.find(c => c.name.toLowerCase() === cleanCat);
  if (exactNew && !LEGACY_CATEGORY_MAP[cleanCat]) {
    return exactNew.name;
  }

  // Score keyword matches (title weight x3, full text weight x1)
  let best = null;
  let bestScore = 0;
  for (const cat of JOB_CATEGORIES) {
    let score = 0;
    for (const kw of cat.keywords) {
      if (titleLower.includes(kw)) score += 3;
      else if (fullLower.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = cat.name;
    }
  }
  if (best && bestScore > 0) return best;

  if (LEGACY_CATEGORY_MAP[cleanCat]) return LEGACY_CATEGORY_MAP[cleanCat];
  return exactNew ? exactNew.name : 'General Skilled & Semi-Skilled Trades';
}

function getCategoryMeta(categoryName) {
  const clean = cleanEntityText(categoryName).toLowerCase();
  const exact = JOB_CATEGORIES.find(c => c.name.toLowerCase() === clean);
  if (exact) return exact;
  if (LEGACY_CATEGORY_MAP[clean]) {
    return JOB_CATEGORIES.find(c => c.name === LEGACY_CATEGORY_MAP[clean]);
  }
  const partial = JOB_CATEGORIES.find(c => clean && (c.name.toLowerCase().includes(clean) || clean.includes(c.name.split(',')[0].toLowerCase())));
  return partial || { name: categoryName || 'General Skilled Trades', icon: 'fa-briefcase', subtitle: 'Verified Overseas Roles' };
}

function getSortedActiveCountries(jobs = []) {
  const byCountry = new Map();
  for (const job of jobs) {
    const norm = normalizeCountryEntry(job.country);
    const key = norm.country.toLowerCase();
    if (!byCountry.has(key)) {
      byCountry.set(key, {
        country: norm.country,
        iso2: norm.iso2,
        flag: norm.flag,
        flagUrl: norm.flagUrl,
        count: 0
      });
    }
    byCountry.get(key).count++;
  }
  return Array.from(byCountry.values()).sort((a, b) => a.country.localeCompare(b.country));
}

function getSortedActiveCategories(jobs = []) {
  const byCat = new Map();
  for (const job of jobs) {
    const rawCat = cleanEntityText(job.category);
    if (!rawCat) continue;
    const meta = getCategoryMeta(rawCat);
    const displayName = LEGACY_CATEGORY_MAP[rawCat.toLowerCase()] || meta.name || rawCat;
    const key = displayName.toLowerCase();
    if (!byCat.has(key)) {
      byCat.set(key, {
        name: displayName,
        icon: meta.icon || 'fa-briefcase',
        subtitle: meta.subtitle || 'Verified Openings',
        count: 0
      });
    }
    byCat.get(key).count++;
  }
  return Array.from(byCat.values())
    .filter(c => c.count > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function getRegionalCorridors(jobs = []) {
  const europeSet = new Set([
    'albania', 'austria', 'belgium', 'croatia', 'cyprus', 'czech republic', 'denmark',
    'europe (multi-country)', 'finland', 'france', 'germany', 'greece', 'hungary',
    'ireland', 'italy', 'luxembourg', 'malta', 'montenegro', 'netherlands', 'norway',
    'poland', 'portugal', 'romania', 'russia', 'serbia', 'slovakia', 'spain', 'sweden'
  ]);
  const gulfSet = new Set(['bahrain', 'kuwait', 'oman', 'qatar', 'saudi arabia', 'united arab emirates']);

  const buckets = {
    europe: {
      id: 'europe',
      title: 'Europe & Schengen',
      eyebrow: 'Work Permits & Skilled Mobility',
      image: '/images/job_germany_welder.jpg',
      queryCountry: 'Germany',
      countries: new Map(),
      totalOpenings: 0
    },
    gulf: {
      id: 'gulf',
      title: 'Gulf & Middle East',
      eyebrow: 'Fast-Track e-Visa Demand',
      image: '/images/job_qatar_construction.jpg',
      queryCountry: 'Qatar',
      countries: new Map(),
      totalOpenings: 0
    },
    global: {
      id: 'global',
      title: 'UK, USA, Israel & Asia-Pacific',
      eyebrow: 'Priority Direct Mandates',
      image: '/images/job_usa_hospitality.jpg',
      queryCountry: 'United States',
      countries: new Map(),
      totalOpenings: 0
    }
  };

  for (const job of jobs || []) {
    const norm = normalizeCountryEntry(job && job.country);
    const key = norm.country.toLowerCase();
    const target = europeSet.has(key)
      ? buckets.europe
      : (gulfSet.has(key) ? buckets.gulf : buckets.global);

    target.totalOpenings++;
    if (!target.countries.has(key)) {
      target.countries.set(key, {
        country: norm.country,
        iso2: norm.iso2,
        flagUrl: norm.flagUrl,
        count: 0
      });
    }
    target.countries.get(key).count++;
  }

  return [buckets.europe, buckets.gulf, buckets.global].map(b => ({
    id: b.id,
    title: b.title,
    eyebrow: b.eyebrow,
    image: b.image,
    queryCountry: b.queryCountry,
    totalOpenings: b.totalOpenings,
    countries: Array.from(b.countries.values()).sort((a, b2) => b2.count - a.count || a.country.localeCompare(b2.country))
  }));
}

module.exports = {
  COUNTRY_CATALOG,
  JOB_CATEGORIES,
  LEGACY_CATEGORY_MAP,
  cleanEntityText,
  normalizeCountryEntry,
  getFlagInfo,
  classifyCategoryFromText,
  getCategoryMeta,
  getSortedActiveCountries,
  getSortedActiveCategories,
  getRegionalCorridors
};
