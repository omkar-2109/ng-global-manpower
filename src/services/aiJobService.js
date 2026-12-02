const env = require('../config/env');
const {
  COUNTRY_CATALOG,
  JOB_CATEGORIES,
  normalizeCountryEntry,
  classifyCategoryFromText,
  cleanEntityText
} = require('../config/jobTaxonomy');

const CANDIDATE_MODELS = [
  env.openrouter.model || 'qwen/qwen3-32b:free',
  'qwen/qwen3-32b:free',
  'qwen/qwen3-14b:free',
  'qwen/qwen-2.5-72b-instruct:free',
  'qwen/qwen-2.5-coder-32b-instruct:free',
  'google/gemma-3-27b-it:free'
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
        return { ...entry, code: entry.iso3 };
      }
    }
  }
  return { country: 'International', flag: '🌐', iso2: 'glb', iso3: 'GLB', code: 'GLB', currency: 'EUR', symbol: '€', inrRate: 101.5 };
}

function extractTitleFromLines(rawText) {
  const lines = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  for (const line of lines) {
    const m = line.match(/^(?:🔧|📦|📢|💼)?\s*(?:position|job\s*title|role|designation|vacancy)\s*:\s*(.+)$/i);
    if (m && m[1]) {
      return toCleanTitleCase(stripLeadingSymbols(m[1]));
    }
  }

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
    const candidate = stripLeadingSymbols(rawLine)
      .replace(/\s+(?:requirement|opening|vacancies|vacancy)$/i, '')
      .replace(/^vacancies available in\s+/i, '')
      .trim();
    if (candidate.length >= 3 && candidate.length <= 90 && (sawBanner || i <= 2)) {
      return toCleanTitleCase(candidate);
    }
  }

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

  let salaryBlock = '';
  for (let i = 0; i < lines.length; i++) {
    if (/(?:^|\s)(?:monthly\s+)?salary\s*:/i.test(lines[i])) {
      salaryBlock = [lines[i], lines[i + 1] || '', lines[i + 2] || ''].join(' ');
      break;
    }
  }

  const currencyHintMatch = (salaryBlock || text).match(/(€|\$|£|\bEUR\b|\bSGD\b|\bUSD\b|\bAED\b|\bSAR\b|\bQAR\b|\bKWD\b|\bGBP\b|\bNOK\b|\bCAD\b|\bAUD\b|\bNZD\b)/i);
  const currencyCode = currencyHintMatch
    ? ({ '€': 'EUR', '£': 'GBP', '$': countryInfo.iso3 === 'SGP' ? 'SGD' : 'USD' }[currencyHintMatch[1]] || currencyHintMatch[1].toUpperCase())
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

function extractDeterministicTags(title = '', text = '', country = '', category = '') {
  const combined = `${title} ${text}`.toLowerCase();
  const tags = [];
  const pushTag = (t) => {
    const clean = String(t || '').trim();
    if (clean && !tags.some(x => x.toLowerCase() === clean.toLowerCase())) {
      tags.push(clean);
    }
  };

  if (country && country !== 'International') pushTag(country);
  if (/order picker|picker/.test(combined)) pushTag('Order Picker');
  if (/pack|packing|packer/.test(combined)) pushTag('Packing');
  if (/warehouse|logistics|fulfillment/.test(combined)) pushTag('Warehouse');
  if (/forklift/.test(combined)) pushTag('Forklift');
  if (/driving|driver|trailer|truck/.test(combined)) pushTag('Driving');
  if (/driving licen[cs]e/.test(combined)) pushTag('Driving Licence');
  if (/event staff|events/.test(combined)) pushTag('Event Staff');
  if (/supermarket|retail/.test(combined)) pushTag('Retail');
  if (/plumber|plumbing/.test(combined)) pushTag('Plumbing');
  if (/electrician|electrical/.test(combined)) pushTag('Electrical');
  if (/welder|fabrication/.test(combined)) pushTag('Welding');
  if (/housekeeping|laundry|cleaner|cleaning/.test(combined)) pushTag('Housekeeping');
  if (/accommodation provided|accommodation|housing/.test(combined)) pushTag('Accommodation');
  if (/food provided|free food|meals/.test(combined)) pushTag('Meals');
  if (/overtime/.test(combined)) pushTag('Overtime');
  if (/fresher|no prior experience|no previous experience/.test(combined)) pushTag('Fresher Friendly');
  else if (/experienced|mandatory|compulsory/.test(combined)) pushTag('Experienced');
  if (/english/.test(combined)) pushTag('English');

  if (tags.length < 3 && category) {
    pushTag(category.split('&')[0].split(',')[0].trim());
  }
  return tags.slice(0, 6);
}

async function callQwenJson(systemPrompt, userPrompt) {
  const apiKey = env.openrouter.apiKey;
  if (!apiKey) return null;

  let generatedText = '';
  let lastError = null;

  for (const model of CANDIDATE_MODELS) {
    try {
      console.log(`[AI] Querying model: ${model}`);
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
          temperature: 0.1
        }),
        signal: AbortSignal.timeout(12000)
      });

      if (response.ok) {
        const data = await response.json();
        generatedText = data.choices?.[0]?.message?.content || '';
        if (generatedText) break;
      } else {
        const errorText = await response.text();
        lastError = new Error(`OpenRouter (${model}) ${response.status}: ${errorText}`);
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (!generatedText) {
    if (lastError) console.warn('[AI] OpenRouter fallback triggered:', lastError.message);
    return null;
  }

  let cleaned = generatedText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '').trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch (err) {
    console.warn('[AI] JSON parse failed, falling back to deterministic engine');
    return null;
  }
}

const aiJobService = {
  /**
   * Generate overseas job quota post using Qwen AI + deterministic taxonomy guardrails
   */
  async generateJobPost({ details, flyerInfo = null }) {
    const rawText = details || (flyerInfo ? flyerInfo.originalName : '');
    const deterministic = aiJobService.parseSocialJobPost(rawText);

    const countryListStr = COUNTRY_CATALOG.map(c => c.country).join(', ');
    const catListStr = JOB_CATEGORIES.map(c => c.name).join(' | ');

    const systemPrompt = `You are the Lead Recruitment Director at NG Global Manpower Services.
Extract and structure an overseas job listing from the recruiter's description.
Follow these strict rules:
1. NEVER invent a wrong job title or country.
2. "country" MUST be one exact canonical country name from this sorted list (no permit words inside country): ${countryListStr}.
3. Put the permit/visa type inside "employment_type" (e.g., "Full-Time • Work Permit", "Full-Time • E-Pass").
4. Pick "category" strictly from one of these 18 exact department names: ${catListStr}.
5. Generate 4-6 concise, high-signal searchable skill/benefit "tags" (array of strings, e.g. ["Warehouse", "Order Picker", "Forklift", "Accommodation", "English"]).
6. Always respond ONLY with raw JSON (no markdown fences):
{
  "title": "Clean Title Case job designation",
  "job_code": "NG-XXX-XXXX",
  "category": "Exact category from list above",
  "country": "Exact canonical country name",
  "flag": "Matching emoji flag",
  "employment_type": "Full-Time • Work Permit",
  "experience": "Experience requirement summary e.g. 1-2 Years or Fresher Eligible",
  "qualification": "Education/license requirement if mentioned, else ''",
  "vacancies": "Openings count if mentioned, else ''",
  "salary_inr": "INR salary string",
  "salary_foreign": "Foreign salary string",
  "perks": ["4-6 short perk labels"],
  "tags": ["4-6 concise skill/location/benefit tags"],
  "badge_text": "Short uppercase badge e.g. 'NETHERLANDS WORK PERMIT'",
  "employer_funded": 0,
  "age_limit": "Age criteria if mentioned, else ''",
  "working_hours": "Shift / duty hours if mentioned, else ''",
  "eligibility_notes": "Eligibility summary",
  "description": "Clean formatted job description",
  "requirements": ["4-5 requirement bullets"]
}`;

    const userPrompt = `Job Details:\n${rawText || 'Urgent Overseas Recruitment'}\n${flyerInfo ? `\nFlyer: ${flyerInfo.filename || flyerInfo.originalName}` : ''}`;

    const parsed = await callQwenJson(systemPrompt, userPrompt);
    if (!parsed) return deterministic;

    const genericAiTitle = !parsed.title || /overseas trade specialist/i.test(parsed.title);
    const explicitCountryDetected = deterministic.flag !== '🌐';
    const resolvedCountry = normalizeCountryEntry(explicitCountryDetected ? deterministic.country : (parsed.country || deterministic.country));
    const resolvedCategory = classifyCategoryFromText(
      genericAiTitle ? deterministic.title : parsed.title,
      rawText,
      parsed.category || deterministic.category
    );

    return {
      ...deterministic,
      ...parsed,
      title: genericAiTitle ? deterministic.title : parsed.title,
      country: resolvedCountry.country,
      flag: resolvedCountry.flag,
      job_code: explicitCountryDetected ? deterministic.job_code : (parsed.job_code || deterministic.job_code),
      category: resolvedCategory,
      tags: Array.isArray(parsed.tags) && parsed.tags.length > 0 ? parsed.tags.slice(0, 6) : deterministic.tags,
      salary_inr: deterministic.salary_inr && deterministic.salary_inr !== 'Competitive Monthly Package' ? deterministic.salary_inr : (parsed.salary_inr || deterministic.salary_inr),
      salary_foreign: deterministic.salary_foreign && !deterministic.salary_foreign.includes('Competitive') ? deterministic.salary_foreign : (parsed.salary_foreign || deterministic.salary_foreign),
      description: rawText.trim() || parsed.description || deterministic.description,
      image: deterministic.image
    };
  },

  /**
   * Use Qwen AI (+ deterministic canonical normalization) to identify canonical Country,
   * SVG Flag, best 18-Category Department, and searchable skill tags for any existing job.
   */
  async identifyAndTagJob(job) {
    if (!job) throw new Error('Job record is required.');
    const reqList = Array.isArray(job.requirements)
      ? job.requirements
      : (typeof job.requirements === 'string' && job.requirements.trim() ? [job.requirements.trim()] : []);
    const perkList = Array.isArray(job.perks)
      ? job.perks
      : (typeof job.perks === 'string' && job.perks.trim() ? [job.perks.trim()] : []);
    const combinedText = `${job.title || ''}\nCountry: ${job.country || ''}\n${job.description || ''}\nRequirements: ${reqList.join(', ')}\nPerks: ${perkList.join(', ')}`;
    const detCountry = normalizeCountryEntry(job.country || combinedText);
    const detCategory = classifyCategoryFromText(job.title, combinedText, job.category);
    const detTags = extractDeterministicTags(job.title, combinedText, detCountry.country, detCategory);

    const countryListStr = COUNTRY_CATALOG.map(c => c.country).join(', ');
    const catListStr = JOB_CATEGORIES.map(c => c.name).join(' | ');

    const systemPrompt = `You classify and tag an existing overseas recruitment job posting.
Return ONLY raw JSON with:
- "country": Exact canonical country from: ${countryListStr}
- "category": Exact category from: ${catListStr}
- "employment_type": e.g. "Full-Time • Work Permit" or "Full-Time • E-Pass"
- "experience": concise experience criteria if clear (e.g. "Experienced Compulsory" or "Freshers & Experienced")
- "tags": 4 to 6 short searchable skill/role/perk tags (array of strings)`;

    const userPrompt = `Title: ${cleanEntityText(job.title)}
Current Country: ${cleanEntityText(job.country)}
Current Category: ${cleanEntityText(job.category)}
Description: ${cleanEntityText(job.description)}
Perks: ${perkList.join(', ')}`;

    const aiOut = await callQwenJson(systemPrompt, userPrompt);

    const finalCountry = normalizeCountryEntry((aiOut && aiOut.country) || detCountry.country);
    // Keep explicitly detected country if AI ever returned International
    const chosenCountry = (finalCountry.iso2 === 'glb' && detCountry.iso2 !== 'glb') ? detCountry : finalCountry;
    const chosenCategory = classifyCategoryFromText(job.title, combinedText, (aiOut && aiOut.category) || detCategory);
    const aiTags = aiOut && Array.isArray(aiOut.tags) && aiOut.tags.length > 0 ? aiOut.tags : detTags;

    return {
      country: chosenCountry.country,
      flag: chosenCountry.flag,
      category: chosenCategory,
      employment_type: (aiOut && aiOut.employment_type) || job.employment_type || (chosenCountry.permitHint ? `Full-Time • ${chosenCountry.permitHint}` : 'Full-Time • Work Permit'),
      experience: (aiOut && aiOut.experience) || job.experience || '',
      tags: Array.from(new Set([...aiTags.map(t => String(t).trim()).filter(Boolean)])).slice(0, 6),
      aiPowered: Boolean(aiOut)
    };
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

    const countryInfo = matchCountryFromText(text);

    let permitType = 'Work Permit';
    if (lower.includes('e-pass') && lower.includes('s-pass')) permitType = 'E-Pass & S-Pass';
    else if (lower.includes('e-pass') || lower.includes('epass')) permitType = 'E-Pass';
    else if (lower.includes('s-pass') || lower.includes('spass')) permitType = 'S-Pass';
    else if (lower.includes('blue card')) permitType = 'EU Blue Card';
    else if (lower.includes('employment visa')) permitType = 'Employment Visa';

    const title = extractTitleFromLines(text);
    const category = classifyCategoryFromText(title, text);

    const { salaryForeign, salaryInr } = extractSalaries(text, countryInfo);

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

    const random4 = Math.floor(1000 + Math.random() * 9000);
    const jobCode = `NG-${countryInfo.iso3 || countryInfo.code || 'GLB'}-${random4}`;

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
    let experienceSummary = 'Freshers & Experienced';
    if (/previous (?:event )?experience is (?:compulsory|mandatory)|experienced candidates only/i.test(lower)) {
      eligibilityParts.push('Previous experience mandatory');
      experienceSummary = 'Experienced Compulsory';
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
    else if (category.includes('Logistics') || category.includes('Driving')) defaultImage = '/images/job_saudi_driver.jpg';
    else if (category.includes('Manufacturing') || category.includes('Food')) defaultImage = '/images/job_poland_factory.jpg';
    else if (category.includes('Construction')) defaultImage = '/images/job_germany_construction.jpg';

    const tags = extractDeterministicTags(title, text, countryInfo.country, category);

    return {
      title,
      job_code: jobCode,
      category,
      country: countryInfo.country,
      flag: countryInfo.flag,
      employment_type: `Full-Time • ${permitType}`,
      experience: experienceSummary,
      salary_inr: salaryInr,
      salary_foreign: salaryForeign,
      perks,
      tags,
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

  generateSocialBroadcastCopy(job) {
    const flag = job.flag || '🇸🇬';
    const perksFormatted = Array.isArray(job.perks)
      ? job.perks.map(p => `✨ ${p}`).join('\n')
      : (job.perks || '').split(',').map(p => `✨ ${p.trim()}`).join('\n');

    return `${flag} ${job.country.toUpperCase()} PERMIT QUOTA\n` +
      `====================================\n\n` +
      `VACANCY: ${job.title.toUpperCase()}\n` +
      `JOB REF: ${job.job_code}\n` +
      `SALARY: ${job.salary_foreign} (${job.salary_inr})\n\n` +
      `PERKS & BENEFITS:\n` +
      `${perksFormatted}\n\n` +
      `REQUIRED DOCUMENTS (IN ORDER):\n` +
      `1. Updated CV / Bio-Data\n` +
      `2. Trade & Experience Certificates\n` +
      `3. Original Passport Copy (Front & Back)\n` +
      `4. White-Background Studio Photograph\n\n` +
      `NG Global Manpower Services\n` +
      `WhatsApp Desk 1: +91 89289 39343\n` +
      `WhatsApp Desk 2: +91 80800 25670\n` +
      `Official Portal: https://ngglobalmp.in/jobs`;
  }
};

module.exports = aiJobService;
