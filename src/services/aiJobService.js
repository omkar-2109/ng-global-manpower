const env = require('../config/env');

const CANDIDATE_MODELS = [
  env.openrouter.model || 'qwen/qwen3-32b:free',
  'qwen/qwen3-32b:free',
  'qwen/qwen3-14b:free',
  'qwen/qwen-2.5-72b-instruct:free',
  'qwen/qwen-2.5-coder-32b-instruct:free',
  'google/gemma-3-27b-it:free'
];

const COUNTRY_CATALOG = [
  { country: 'Netherlands', flag: '🇳🇱', code: 'NLD', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['netherlands', 'holland', 'amersfoort', 'rotterdam', 'amsterdam', 'eindhoven', 'tilburg', 'venlo', 'utrecht', 'zwolle', 'apeldoorn', 'breda', '🇳🇱'] },
  { country: 'Germany', flag: '🇩🇪', code: 'DEU', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['germany', 'deutschland', 'berlin', 'munich', 'frankfurt', 'hamburg', '🇩🇪'] },
  { country: 'Luxembourg', flag: '🇱🇺', code: 'LUX', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['luxembourg', 'kirchberg', 'differdange', 'esch-sur-alzette', '🇱🇺'] },
  { country: 'Norway', flag: '🇳🇴', code: 'NOR', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['norway', 'oslo', 'bergen', 'trondheim', 'drammen', 'kristiansand', 'fredrikstad', '🇳🇴'] },
  { country: 'Poland', flag: '🇵🇱', code: 'POL', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['poland', 'warsaw', 'krakow', 'gdansk', 'wroclaw', '🇵🇱'] },
  { country: 'Croatia', flag: '🇭🇷', code: 'HRV', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['croatia', 'zagreb', '🇭🇷'] },
  { country: 'Slovakia', flag: '🇸🇰', code: 'SVK', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['slovakia', 'bratislava', '🇸🇰'] },
  { country: 'Romania', flag: '🇷🇴', code: 'ROU', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['romania', 'bucharest', '🇷🇴'] },
  { country: 'Malta', flag: '🇲🇹', code: 'MLT', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['malta', 'valletta', '🇲🇹'] },
  { country: 'Italy', flag: '🇮🇹', code: 'ITA', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['italy', 'milan', 'rome', '🇮🇹'] },
  { country: 'France', flag: '🇫🇷', code: 'FRA', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['france', 'paris', 'lyon', '🇫🇷'] },
  { country: 'Austria', flag: '🇦🇹', code: 'AUT', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['austria', 'vienna', '🇦🇹'] },
  { country: 'Greece', flag: '🇬🇷', code: 'GRC', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['greece', 'athens', '🇬🇷'] },
  { country: 'Finland', flag: '🇫🇮', code: 'FIN', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['finland', 'helsinki', '🇫🇮'] },
  { country: 'Cyprus', flag: '🇨🇾', code: 'CYP', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['cyprus', 'limassol', 'nicosia', '🇨🇾'] },
  { country: 'Serbia', flag: '🇷🇸', code: 'SRB', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['serbia', 'belgrade', '🇷🇸'] },
  { country: 'Albania', flag: '🇦🇱', code: 'ALB', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['albania', 'tirana', '🇦🇱'] },
  { country: 'Montenegro', flag: '🇲🇪', code: 'MNE', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['montenegro', 'podgorica', '🇲🇪'] },
  { country: 'United Kingdom', flag: '🇬🇧', code: 'GBR', currency: 'GBP', symbol: '£', inrRate: 108, patterns: ['united kingdom', 'england', 'london', 'manchester', 'uk work', '🇬🇧'] },
  { country: 'Singapore', flag: '🇸🇬', code: 'SGP', currency: 'SGD', symbol: 'SGD', inrRate: 64, patterns: ['singapore', '🇸🇬'] },
  { country: 'Saudi Arabia', flag: '🇸🇦', code: 'KSA', currency: 'SAR', symbol: 'SAR', inrRate: 23, patterns: ['saudi', 'ksa', 'riyadh', 'jeddah', 'neom', 'dammam', '🇸🇦'] },
  { country: 'United Arab Emirates', flag: '🇦🇪', code: 'UAE', currency: 'AED', symbol: 'AED', inrRate: 23, patterns: ['united arab emirates', 'uae', 'dubai', 'abu dhabi', 'sharjah', '🇦🇪'] },
  { country: 'Qatar', flag: '🇶🇦', code: 'QAT', currency: 'QAR', symbol: 'QAR', inrRate: 23.5, patterns: ['qatar', 'doha', '🇶🇦'] },
  { country: 'Kuwait', flag: '🇰🇼', code: 'KWT', currency: 'KWD', symbol: 'KWD', inrRate: 278, patterns: ['kuwait', '🇰🇼'] },
  { country: 'Oman', flag: '🇴🇲', code: 'OMN', currency: 'OMR', symbol: 'OMR', inrRate: 220, patterns: ['oman', 'muscat', '🇴🇲'] },
  { country: 'Bahrain', flag: '🇧🇭', code: 'BHR', currency: 'BHD', symbol: 'BHD', inrRate: 225, patterns: ['bahrain', 'manama', '🇧🇭'] },
  { country: 'United States', flag: '🇺🇸', code: 'USA', currency: 'USD', symbol: '$', inrRate: 85, patterns: ['united states', 'usa', 'h-2b', 'h2b', '🇺🇸'] },
  { country: 'Canada', flag: '🇨🇦', code: 'CAN', currency: 'CAD', symbol: 'CAD', inrRate: 62, patterns: ['canada', 'toronto', 'vancouver', '🇨🇦'] },
  { country: 'New Zealand', flag: '🇳🇿', code: 'NZL', currency: 'NZD', symbol: 'NZD', inrRate: 51, patterns: ['new zealand', 'auckland', 'wellington', '🇳🇿'] },
  { country: 'Australia', flag: '🇦🇺', code: 'AUS', currency: 'AUD', symbol: 'AUD', inrRate: 56, patterns: ['australia', 'sydney', 'melbourne', '🇦🇺'] },
  { country: 'Russia', flag: '🇷🇺', code: 'RUS', currency: 'EUR', symbol: '€', inrRate: 101.5, patterns: ['russia', 'moscow', '🇷🇺'] }
];

const ACRONYMS = new Set(['MEP', 'HVAC', 'CNC', 'IT', 'AC', 'HR', 'QC', 'QA', 'F&B', '6G', '3G', '4G', 'HGV', 'LGV', 'UK', 'USA', 'UAE', 'EU']);

function stripLeadingSymbols(str) {
  return String(str || '')
    .replace(/^[\s•\-\*#🔧📦🏭🪑💄🔌🚚🛠️📢🔥✨🎉🥳✅📍💶💰👥🏠🎯📲🌐📞🇮🇳🇩🇪🇳🇱🇱🇺🇳🇴🇸🇬🇸🇦🇦🇪🇶🇦🇰🇼🇬🇧🇺🇸\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]+/gu, '')
    .trim();
}

function toCleanTitleCase(str) {
  const cleaned = String(str || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const lettersOnly = cleaned.replace(/[^a-zA-Z]/g, '');
  const isMostlyUpper = lettersOnly.length > 3 && lettersOnly === lettersOnly.toUpperCase();
  if (!isMostlyUpper) return cleaned;

  const minorWords = new Set(['and', 'or', 'for', 'of', 'in', 'to', 'with', '&', '/']);
  return cleaned.split(' ').map((word, idx) => {
    const bare = word.replace(/[^a-zA-Z0-9&/]/g, '').toUpperCase();
    if (ACRONYMS.has(bare)) return word.toUpperCase();
    const lower = word.toLowerCase();
    if (idx > 0 && minorWords.has(lower)) return lower;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
  }).join(' ');
}

function matchCountryFromText(text) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const priorityLines = [];

  for (const line of lines) {
    if (/^(?:📍\s*)?(?:country|location)\s*:/i.test(line)) {
      priorityLines.unshift(line);
    } else if (/job opening in|job opportunity in|requirement in|vacancy in|vacancies in/i.test(line)) {
      priorityLines.push(line);
    }
  }

  const searchBuckets = [priorityLines.join(' \n '), lines.slice(0, 5).join(' \n '), text];
  for (const bucket of searchBuckets) {
    const lowerBucket = String(bucket || '').toLowerCase();
    for (const entry of COUNTRY_CATALOG) {
      if (entry.patterns.some(pat => lowerBucket.includes(pat) || bucket.includes(pat))) {
        return entry;
      }
    }
  }
  return { country: 'International', flag: '🌐', code: 'GLB', currency: 'EUR', symbol: '€', inrRate: 101.5 };
}

function classifyTradeCategory(title, fullText) {
  const combined = `${title} ${fullText}`.toLowerCase();
  if (/\boil\b|\bgas\b|refinery|petrochemical|offshore|rig\b/.test(combined)) {
    return 'Oil & Gas';
  }
  if (/electrician|electrical|plumber|plumbing|\bmep\b|hvac|pipe\s*fitter|ac technician/.test(combined)) {
    return 'Electrical, Plumbing & MEP';
  }
  if (/event staff|hospitality|catering|hotel|restaurant|waiter|chef|cook|kitchen|housekeeping|banquet|steward|hospital|patient|nursing/.test(combined)) {
    return 'Hospitality & Catering';
  }
  if (/driver|driving|trailer|truck|forklift|warehouse|logistics|order picker|parcel|distribution|sorting|storekeeper|supermarket|grocery/.test(combined)) {
    return 'Logistics & Heavy Driving';
  }
  if (/pack|packing|packer|factory|production|manufacturing|assembly|operator|furniture|electronics|cosmetics|bakery|plastic|welder|fabricator|cnc|mechanic|appliance/.test(combined)) {
    return 'Manufacturing & Industrial';
  }
  if (/construction|civil|mason|carpenter|rigger|scaffolder|steel fixer|painter|general worker|maintenance worker/.test(combined)) {
    return 'Construction & Infrastructure';
  }
  return 'Manufacturing & Industrial';
}

function extractTitleFromLines(rawText) {
  const lines = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  // 1. Explicit Position / Title label
  for (const line of lines) {
    const m = line.match(/^(?:🔧|📦|📢|💼)?\s*(?:position|job\s*title|role|designation|vacancy)\s*:\s*(.+)$/i);
    if (m && m[1]) {
      return toCleanTitleCase(stripLeadingSymbols(m[1]));
    }
  }

  // 2. User's structured template: line right after banner ("NEW JOB OPENING IN ..." / "JOB OPPORTUNITY IN ...")
  const skipLinePattern = /^(?:📍|💶|💰|🇮🇳|👥|🏠|🎯|📲|🌐|📞|✅|ng global|whatsapp|http|www\.|build your|your career|apply|salary|monthly salary|approximate|location\s*:|country\s*:|eligibility|accommodation|working conditions|main responsibilities|benefits|candidate requirements|career development|important requirements|interview mandatory)/i;
  const bannerPattern = /(?:new job opening in|job opportunity in|hiring in|urgent recruitment|work permit\b|visa for\b)/i;

  let sawBanner = false;
  for (let i = 0; i < Math.min(lines.length, 8); i++) {
    const rawLine = lines[i];
    if (bannerPattern.test(rawLine) && !/requirement$/i.test(rawLine)) {
      sawBanner = true;
      continue;
    }
    if (skipLinePattern.test(rawLine)) {
      if (/^(?:📍\s*)?(?:country|location)\s*:/i.test(rawLine)) break;
      continue;
    }
    let candidate = stripLeadingSymbols(rawLine)
      .replace(/\s+(?:requirement|opening|vacancies|vacancy)$/i, '')
      .replace(/^vacancies available in\s+/i, '')
      .trim();
    if (candidate.length >= 3 && candidate.length <= 90 && (sawBanner || i <= 2)) {
      return toCleanTitleCase(candidate);
    }
  }

  // 3. Keyword fallback
  const lower = String(rawText || '').toLowerCase();
  if (lower.includes('event staff')) return 'Event Staff';
  if (lower.includes('hospital') || lower.includes('patient') || lower.includes('nursing')) return 'Hospital Staff & Patient Care Attendant';
  if (lower.includes('supermarket') || lower.includes('grocery')) return 'Supermarket Assistant & Retail Storekeeper';
  if (lower.includes('restaurant') || lower.includes('waiter') || lower.includes('chef') || lower.includes('kitchen')) return 'Restaurant Staff (Waiter / Chef / Kitchen)';
  if (lower.includes('welder') || lower.includes('pipe') || lower.includes('fabricator')) return 'Pipe Welder & Industrial Fabricator';
  if (lower.includes('driver') || lower.includes('trailer')) return 'Heavy Driver & Trailer Operator';
  if (lower.includes('electrician') || lower.includes('plumber') || lower.includes('mep')) return 'Electrician & MEP Technician';
  if (lower.includes('general worker')) return 'General Service & Maintenance Worker';
  return 'Overseas Trade Specialist';
}

function extractSalaries(text, countryInfo) {
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let salaryForeign = '';
  let salaryInr = '';

  // 1. Check explicit INR equivalent section (e.g. "APPROXIMATE INDIAN RUPEE EQUIVALENT: \n ₹2.64 lakh – ₹3.05 lakh per month.")
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/indian rupee|inr equivalent/i.test(line)) {
      const nextLine = lines[i + 1] || '';
      const combined = `${line} ${nextLine}`;
      const inrMatch = combined.match(/(₹[\s\d.,]+(?:\s*(?:lakh|lakhs|k|cr))?(?:\s*[–\-to]+\s*₹?[\s\d.,]+(?:\s*(?:lakh|lakhs|k|cr))?)?(?:\s*(?:per\s*month|\/\s*mo))?)/i);
      if (inrMatch) {
        salaryInr = inrMatch[1].replace(/per\s*month/i, '/ mo').replace(/\s+/g, ' ').replace(/\.$/, '').trim();
        break;
      }
    }
  }

  // 2. Check explicit SALARY section first (excluding accommodation lines)
  let salaryBlock = '';
  for (let i = 0; i < lines.length; i++) {
    if (/(?:^|\s)(?:monthly\s+)?salary\s*:/i.test(lines[i])) {
      salaryBlock = [lines[i], lines[i + 1] || '', lines[i + 2] || ''].join(' ');
      break;
    }
  }

  const currencyHintMatch = (salaryBlock || text).match(/(€|\$|£|\bEUR\b|\bSGD\b|\bUSD\b|\bAED\b|\bSAR\b|\bQAR\b|\bKWD\b|\bGBP\b|\bNOK\b|\bCAD\b|\bAUD\b|\bNZD\b)/i);
  const currencyCode = currencyHintMatch
    ? ({ '€': 'EUR', '£': 'GBP', '$': countryInfo.code === 'SGP' ? 'SGD' : 'USD' }[currencyHintMatch[1]] || currencyHintMatch[1].toUpperCase())
    : countryInfo.currency;

  const parseNum = (s) => parseInt(String(s).replace(/,/g, ''), 10);
  const targetForRange = salaryBlock || text;
  const rangeMatch = targetForRange.match(/(?:[€$£]|EUR|SGD|USD|AED|SAR|QAR|KWD|GBP)?\s*(\d{1,3}(?:,\d{3})+|\d{3,5})\s*(?:–|—|-|\bto\b)\s*(?:[€$£]|EUR|SGD|USD|AED|SAR|QAR|KWD|GBP)?\s*(\d{1,3}(?:,\d{3})+|\d{3,5})/i);
  const singleMatch = targetForRange.match(/(?:salary\s*:?\s*)?(?:€|\$|£|EUR|SGD|USD|AED|SAR|QAR|KWD|GBP)\s*(\d{1,3}(?:,\d{3})+|\d{3,5})/i)
    || (salaryBlock && salaryBlock.match(/(\d{1,3}(?:,\d{3})+|\d{3,5})/));
  const basicMatch = text.match(/basic\s*[\$£€]?\s*(\d{1,3}(?:,\d{3})+|\d{3,5})/i);
  const roomMatch = text.match(/room\s*[\$£€]?\s*(\d{1,3}(?:,\d{3})+|\d{3,4})/i);

  const isTbc = /currency and payment period to be confirmed|to be confirmed/i.test(salaryBlock || text);

  if (rangeMatch) {
    const minVal = parseNum(rangeMatch[1]);
    const maxVal = parseNum(rangeMatch[2]);
    if (isTbc && !/[€$£]|\b(EUR|SGD|USD|AED|SAR|QAR)\b/i.test(salaryBlock)) {
      salaryForeign = `${minVal.toLocaleString()} – ${maxVal.toLocaleString()} (${currencyCode} / TBC)`;
    } else {
      const prefix = currencyCode === 'EUR' ? '€' : `${currencyCode} `;
      salaryForeign = `${prefix}${minVal.toLocaleString()} – ${prefix}${maxVal.toLocaleString()} / mo`;
    }
    if (!salaryInr) {
      const minInr = Math.round((minVal * countryInfo.inrRate) / 1000) * 1000;
      const maxInr = Math.round((maxVal * countryInfo.inrRate) / 1000) * 1000;
      salaryInr = `₹${minInr.toLocaleString('en-IN')} – ₹${maxInr.toLocaleString('en-IN')} / mo`;
    }
  } else if (basicMatch) {
    const basicVal = parseNum(basicMatch[1]);
    const roomVal = roomMatch ? parseNum(roomMatch[1]) : 0;
    const total = basicVal + roomVal;
    salaryForeign = roomVal > 0 ? `${currencyCode} ${basicVal} Basic + ${roomVal} Room` : `${currencyCode} ${basicVal}`;
    if (!salaryInr) {
      const approxInr = Math.round((total * countryInfo.inrRate) / 1000) * 1000;
      salaryInr = `₹${approxInr.toLocaleString('en-IN')} / mo (Total Package)`;
    }
  } else if (singleMatch) {
    const val = parseNum(singleMatch[1]);
    salaryForeign = `${currencyCode} ${val.toLocaleString()} / mo`;
    if (!salaryInr) {
      const inrVal = Math.round((val * countryInfo.inrRate) / 1000) * 1000;
      salaryInr = `₹${inrVal.toLocaleString('en-IN')} / mo`;
    }
  } else {
    salaryForeign = `${currencyCode} Competitive Package`;
    if (!salaryInr) {
      salaryInr = 'Competitive Monthly Package';
    }
  }

  return { salaryForeign, salaryInr };
}

const aiJobService = {
  /**
   * Generate overseas job quota post from brief notes or flyer details
   * Uses Qwen via OpenRouter, enriched & protected by deterministic parser
   */
  async generateJobPost({ details, flyerInfo = null }) {
    const rawText = details || (flyerInfo ? flyerInfo.originalName : '');
    const deterministic = aiJobService.parseSocialJobPost(rawText);
    const apiKey = env.openrouter.apiKey;

    if (!apiKey) {
      console.log('[AI] OpenRouter API key not set, using high-speed deterministic parser.');
      return deterministic;
    }

    const systemPrompt = `You are the Lead Recruitment Director at NG Global Manpower Services, a premier licensed overseas workforce consultancy.
Extract and structure an overseas job listing from the recruiter's description.
Follow these strict rules:
1. NEVER invent or substitute a different job title or country. If the text says "EVENT STAFF REQUIREMENT" in Germany, the title MUST be "Event Staff" and country "Germany (Work Permit)" with flag "🇩🇪" and job_code "NG-DEU-XXXX". If it says "HOUSEHOLD PRODUCTS PACKING OPERATOR" in Netherlands, title MUST be "Household Products Packing Operator", country "Netherlands (Work Permit)", flag "🇳🇱", job_code "NG-NLD-XXXX".
2. Pick "category" strictly from: 'Logistics & Heavy Driving', 'Manufacturing & Industrial', 'Electrical, Plumbing & MEP', 'Construction & Infrastructure', 'Hospitality & Catering', or 'Oil & Gas'.
   - Event Staff / Hotel / Kitchen / Catering -> 'Hospitality & Catering'
   - Packing Operator / Factory / Assembly / Production -> 'Manufacturing & Industrial'
   - Warehouse / Order Picker / Driver / Logistics -> 'Logistics & Heavy Driving'
3. Extract exact salary ranges (both foreign and INR if provided).
4. Always respond ONLY with a raw JSON object (no markdown fences, no backticks):
{
  "title": "Clean Title Case job designation",
  "job_code": "NG-XXX-XXXX using accurate 3-letter country code (DEU, NLD, LUX, NOR, SGP, UAE, KSA, QAT, GBR, USA, etc.)",
  "category": "Exact category from list above",
  "country": "Country Name (Permit Type)",
  "flag": "Matching country flag emoji",
  "salary_inr": "INR salary string",
  "salary_foreign": "Foreign salary string",
  "perks": ["4-6 short perk labels"],
  "badge_text": "Short uppercase badge e.g. 'GERMANY WORK PERMIT'",
  "employer_funded": 0,
  "age_limit": "Age criteria if mentioned, else ''",
  "working_hours": "Shift / duty hours if mentioned, else ''",
  "eligibility_notes": "Eligibility summary (gender, experience, nationalities)",
  "description": "Clean formatted job description preserving all details",
  "requirements": ["4-5 requirement bullets"]
}`;

    const userPrompt = `Job Requirements / Details provided by Recruiter:
${rawText || 'Urgent Overseas Recruitment'}
${flyerInfo ? `\nFlyer graphic filename: ${flyerInfo.filename || flyerInfo.originalName}` : ''}

Convert this into a fully compliant JSON job listing.`;

    let generatedText = '';
    let lastError = null;

    for (const model of CANDIDATE_MODELS) {
      try {
        console.log(`[AI] Attempting job post generation with model: ${model}`);
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': env.appUrl,
            'X-Title': 'NG Global Manpower AI Recruiter'
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ],
            temperature: 0.15
          }),
          signal: AbortSignal.timeout(12000)
        });

        if (response.ok) {
          const data = await response.json();
          generatedText = data.choices?.[0]?.message?.content || '';
          if (generatedText) {
            console.log(`[AI] Successfully generated with model: ${model}`);
            break;
          }
        } else {
          const errorText = await response.text();
          lastError = new Error(`OpenRouter (${model}) status ${response.status}: ${errorText}`);
          console.warn(`[AI] Model ${model} returned error: ${lastError.message}`);
        }
      } catch (err) {
        lastError = err;
        console.warn(`[AI] Model ${model} network error: ${err.message}`);
      }
    }

    if (!generatedText) {
      console.warn('[AI] OpenRouter models unavailable, using deterministic parser:', lastError?.message);
      return deterministic;
    }

    let cleaned = generatedText.trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '').trim();
    }

    try {
      const parsed = JSON.parse(cleaned);
      // Guardrail: keep accurate deterministic country/flag/code/title/salary if AI hallucinated generic placeholders
      const genericAiTitle = !parsed.title || /overseas trade specialist/i.test(parsed.title);
      const explicitCountryDetected = deterministic.flag !== '🌐';

      return {
        ...deterministic,
        ...parsed,
        title: genericAiTitle ? deterministic.title : parsed.title,
        country: explicitCountryDetected ? deterministic.country : (parsed.country || deterministic.country),
        flag: explicitCountryDetected ? deterministic.flag : (parsed.flag || deterministic.flag),
        job_code: explicitCountryDetected ? deterministic.job_code : (parsed.job_code || deterministic.job_code),
        salary_inr: deterministic.salary_inr && deterministic.salary_inr !== 'Competitive Monthly Package' ? deterministic.salary_inr : (parsed.salary_inr || deterministic.salary_inr),
        salary_foreign: deterministic.salary_foreign && !deterministic.salary_foreign.includes('Competitive') ? deterministic.salary_foreign : (parsed.salary_foreign || deterministic.salary_foreign),
        description: rawText.trim() || parsed.description || deterministic.description,
        image: deterministic.image
      };
    } catch (parseErr) {
      console.error('[AI] JSON Parse Error on text, falling back to deterministic parser:', cleaned);
      return deterministic;
    }
  },

  /**
   * High-accuracy deterministic parser for structured & unstructured job posts
   */
  parseSocialJobPost(rawText) {
    if (!rawText || !rawText.trim()) {
      throw new Error('Please paste a job description or WhatsApp message.');
    }

    const text = rawText.trim();
    const lower = text.toLowerCase();

    // 1. Detect Country, Flag, ISO Code, Currency
    const countryInfo = matchCountryFromText(text);

    // 2. Detect Permit / Visa Type
    let permitType = 'Work Permit';
    if (lower.includes('e-pass') && lower.includes('s-pass')) permitType = 'E-Pass & S-Pass';
    else if (lower.includes('e-pass') || lower.includes('epass')) permitType = 'E-Pass';
    else if (lower.includes('s-pass') || lower.includes('spass')) permitType = 'S-Pass';
    else if (lower.includes('blue card')) permitType = 'EU Blue Card';
    else if (lower.includes('employment visa')) permitType = 'Employment Visa';

    // 3. Extract Accurate Title & Category
    const title = extractTitleFromLines(text);
    const category = classifyTradeCategory(title, text);

    // 4. Extract Salaries (Foreign & INR)
    const { salaryForeign, salaryInr } = extractSalaries(text, countryInfo);

    // 5. Extract Perks
    const perks = [];
    if (/first month free/i.test(text)) perks.push('First Month Free Accommodation');
    if (lower.includes('accommodation')) perks.push('Accommodation Provided');
    if (lower.includes('food provided') || lower.includes('free food') || lower.includes('meals')) perks.push('Food / Meals Provided');
    if (lower.includes('transport')) perks.push('Company Transport');
    if (lower.includes('training')) perks.push('Workplace Training');
    if (lower.includes('medical') || lower.includes('insurance')) perks.push('Medical Insurance');
    if (lower.includes('overtime') || lower.includes('additional hours')) perks.push('Overtime Available');
    if (lower.includes('wi-fi') || lower.includes('wifi')) perks.push('Furnished Rooms & Wi-Fi');
    if (lower.includes('days off') || lower.includes('day off')) {
      const offMatch = text.match(/(\d+)\s*days?\s*off/i);
      perks.push(offMatch ? `${offMatch[1]} Days Off / Month` : 'Monthly Days Off');
    }
    if (perks.length === 0) {
      perks.push('Accommodation Support', 'Verified Employer Contract', 'Interview Coordination');
    }

    // 6. Generate Job Code
    const random4 = Math.floor(1000 + Math.random() * 9000);
    const jobCode = `NG-${countryInfo.code}-${random4}`;

    // 7. Age Limit, Working Hours, Eligibility Notes & Requirements
    const requirements = [
      'Valid Passport with minimum 1+ year validity',
      'Updated CV / Biodata detailing work experience',
      'White background passport photograph (1 studio print)',
      'Experience / Trade certificates (if available)'
    ];

    let ageLimit = '';
    const ageMatch = text.match(/age\s*:?\s*(\d{1,2}\s*[–\-to]+\s*\d{1,2})/i);
    if (ageMatch) {
      ageLimit = `${ageMatch[1].replace(/\s+/g, '')} Years`;
      requirements.push(`Age Requirement: ${ageLimit}`);
    }

    let workingHours = '';
    const hrMatch = text.match(/(?:standard\s*)?(\d{1,2}(?:\s*[–\-]\s*\d{1,2})?)\s*[- ]?(?:hrs?|hours?)(?:\s*(?:duty|shifts?|per\s*day))?/i);
    const daysMatch = text.match(/monday\s*to\s*(?:friday|saturday)/i);
    const daysOffMatch = text.match(/(\d+)\s*days?\s*off/i);
    if (hrMatch) {
      workingHours = `${hrMatch[1]} Hours Daily Duty${daysMatch ? ` (${daysMatch[0]})` : ''}${daysOffMatch ? ` / ${daysOffMatch[1]} Days Off` : ''}`;
    } else if (/working hours as per company/i.test(lower)) {
      workingHours = 'As per company requirements';
    }

    const eligibilityParts = [];
    if (/ladies and gentlemen|both eligible|male\s*\/\s*female/i.test(lower)) {
      eligibilityParts.push('Male & Female eligible');
    }
    if (/previous (?:event )?experience is (?:compulsory|mandatory)|experienced candidates only/i.test(lower)) {
      eligibilityParts.push('Previous experience mandatory');
      requirements.unshift('Mandatory previous relevant work experience');
    }
    if (/interview (?:is )?mandatory|interview is compulsory/i.test(lower)) {
      eligibilityParts.push('Interview mandatory');
    }
    const lowerWithoutCurrency = lower.replace(/indian rupee(?:\s+equivalent)?/gi, '');
    if (lowerWithoutCurrency.includes('indian') || lowerWithoutCurrency.includes('bangladesh') || lowerWithoutCurrency.includes('nepal')) {
      const natList = [];
      if (lowerWithoutCurrency.includes('indian')) natList.push('Indian');
      if (lowerWithoutCurrency.includes('bangladesh')) natList.push('Bangladeshi');
      if (lowerWithoutCurrency.includes('nepal')) natList.push('Nepali');
      eligibilityParts.push(`Eligible: ${natList.join(', ')} passport holders`);
    }
    const eligibilityNotes = eligibilityParts.join(' • ');

    let defaultImage = '/brand/1_Complete_Color_Logo/ng-logo-complete-color-1024px.png';
    if (category.includes('Hospitality')) defaultImage = '/images/job_croatia_hospitality.jpg';
    else if (category.includes('Logistics')) defaultImage = '/images/job_saudi_driver.jpg';
    else if (category.includes('Manufacturing')) defaultImage = '/images/job_poland_factory.jpg';
    else if (category.includes('Construction')) defaultImage = '/images/job_germany_construction.jpg';

    return {
      title,
      job_code: jobCode,
      category,
      country: `${countryInfo.country} (${permitType})`,
      flag: countryInfo.flag,
      salary_inr: salaryInr,
      salary_foreign: salaryForeign,
      perks,
      badge_text: `${countryInfo.country.toUpperCase()} ${permitType.toUpperCase()}`,
      employer_funded: lower.includes('free visa') || lower.includes('100% free') ? 1 : 0,
      age_limit: ageLimit,
      working_hours: workingHours,
      eligibility_notes: eligibilityNotes,
      image: defaultImage,
      description: text,
      requirements
    };
  },

  /**
   * Generate ready-to-broadcast WhatsApp/Telegram formatted social post
   */
  generateSocialBroadcastCopy(job) {
    const flag = job.flag || '🇸🇬';
    const perksFormatted = Array.isArray(job.perks)
      ? job.perks.map(p => `✨ ${p}`).join('\n')
      : (job.perks || '').split(',').map(p => `✨ ${p.trim()}`).join('\n');

    return `${flag} ${job.country.toUpperCase()} PERMIT QUOTA 🥳\n` +
      `====================================\n\n` +
      `🔥 VACANCY: ${job.title.toUpperCase()}\n` +
      `📌 JOB REF: ${job.job_code}\n` +
      `💰 SALARY: ${job.salary_foreign} (${job.salary_inr})\n\n` +
      `🍱 PERKS & BENEFITS:\n` +
      `${perksFormatted}\n\n` +
      `📑 REQUIRED DOCUMENTS (IN ORDER):\n` +
      `1️⃣ Updated CV / Bio-Data\n` +
      `2️⃣ Trade & Experience Certificates\n` +
      `3️⃣ Original Passport Copy (Front & Back)\n` +
      `4️⃣ White-Background Studio Photograph 📸\n\n` +
      `⚡ CANDIDATE REQUIREMENT:\n` +
      `Confirmed candidates ready to pay & go for immediate processing.\n\n` +
      `📲 DM / CALL OFFICIAL HELPLINE:\n` +
      `NG Global Manpower Services\n` +
      `WhatsApp Desk 1: +91 80800 25670\n` +
      `WhatsApp Desk 2: +91 89289 39343\n` +
      `Official Portal: https://ngglobalmp.in/jobs`;
  }
};

module.exports = aiJobService;
