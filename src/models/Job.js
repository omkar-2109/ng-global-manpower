const db = require('../config/db');
const { normalizeCountryEntry, classifyCategoryFromText } = require('../config/jobTaxonomy');

function normalizeTags(rawTags) {
  const arr = Array.isArray(rawTags)
    ? rawTags
    : (typeof rawTags === 'string' ? rawTags.split(',') : []);
  const seen = new Set();
  const out = [];
  for (const t of arr) {
    const clean = String(t || '').trim().replace(/^#/, '');
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 8) break;
  }
  return out;
}

function sortJobsNewestFirst(list) {
  return [...(Array.isArray(list) ? list : [])].sort((a, b) => {
    const tA = Date.parse(a && (a.created_at || a.updated_at) ? (a.created_at || a.updated_at) : '') || 0;
    const tB = Date.parse(b && (b.created_at || b.updated_at) ? (b.created_at || b.updated_at) : '') || 0;
    if (tB !== tA) return tB - tA;
    const idA = Number(a && a.id) || 0;
    const idB = Number(b && b.id) || 0;
    return idB - idA;
  });
}

const Job = {
  all(activeOnly = false) {
    const list = activeOnly
      ? db.jobs.find(j => j.active === 1)
      : db.jobs.all();
    return sortJobsNewestFirst(list);
  },

  findById(id) {
    return db.jobs.findById(id);
  },

  findByCode(jobCode) {
    if (!jobCode) return null;
    const clean = String(jobCode).trim().toLowerCase();
    return db.jobs.findOne(j => j.job_code && String(j.job_code).trim().toLowerCase() === clean);
  },

  findByCategory(category) {
    return sortJobsNewestFirst(
      db.jobs.find(j => (j.category || '').toLowerCase().includes(category.toLowerCase()))
    );
  },

  create(jobData) {
    const countryNorm = normalizeCountryEntry(jobData.country);
    const country = countryNorm.country;
    const flag = (jobData.flag && jobData.flag !== '🌐') ? jobData.flag : countryNorm.flag;
    const job_code = jobData.job_code || `NG-${countryNorm.iso3 || 'GLB'}-${Math.floor(1000 + Math.random() * 9000)}`;
    const perks = Array.isArray(jobData.perks)
      ? jobData.perks
      : (jobData.perks ? String(jobData.perks).split(',').map(s => s.trim()).filter(Boolean) : []);
    const requirements = Array.isArray(jobData.requirements)
      ? jobData.requirements
      : (jobData.requirements ? String(jobData.requirements).split('\n').map(s => s.trim()).filter(Boolean) : []);
    const tags = normalizeTags(jobData.tags);
    const category = jobData.category
      ? classifyCategoryFromText(jobData.title, jobData.description, jobData.category)
      : classifyCategoryFromText(jobData.title, jobData.description, '');

    return db.jobs.insert({
      job_code,
      title: jobData.title,
      category: category || 'General Skilled & Semi-Skilled Trades',
      country,
      flag,
      salary_inr: jobData.salary_inr,
      salary_foreign: jobData.salary_foreign || '',
      perks,
      tags,
      employer_funded: jobData.employer_funded ? 1 : 0,
      badge_text: jobData.badge_text || '',
      image: jobData.image || '/brand/1_Complete_Color_Logo/ng-logo-complete-color-1024px.png',
      description: jobData.description || '',
      requirements,
      age_limit: jobData.age_limit || '',
      working_hours: jobData.working_hours || '',
      eligibility_notes: jobData.eligibility_notes || '',
      employment_type: jobData.employment_type || (countryNorm.permitHint ? `Full-Time • ${countryNorm.permitHint}` : 'Full-Time • Work Permit'),
      experience: jobData.experience || '',
      qualification: jobData.qualification || '',
      vacancies: jobData.vacancies || '',
      active: jobData.active !== undefined ? (jobData.active ? 1 : 0) : 1
    });
  },

  update(id, jobData) {
    const payload = { ...jobData };
    if (payload.country !== undefined) {
      const countryNorm = normalizeCountryEntry(payload.country);
      payload.country = countryNorm.country;
      if (!payload.flag || payload.flag === '🌐') {
        payload.flag = countryNorm.flag;
      }
      if (!payload.employment_type && countryNorm.permitHint) {
        payload.employment_type = `Full-Time • ${countryNorm.permitHint}`;
      }
    }
    if (payload.perks !== undefined && !Array.isArray(payload.perks)) {
      payload.perks = String(payload.perks).split(',').map(s => s.trim()).filter(Boolean);
    }
    if (payload.requirements !== undefined && !Array.isArray(payload.requirements)) {
      payload.requirements = String(payload.requirements).split('\n').map(s => s.trim()).filter(Boolean);
    }
    if (payload.tags !== undefined) {
      payload.tags = normalizeTags(payload.tags);
    }
    if (payload.employer_funded !== undefined) {
      payload.employer_funded = payload.employer_funded ? 1 : 0;
    }
    if (payload.active !== undefined) {
      payload.active = payload.active ? 1 : 0;
    }
    return db.jobs.update(id, payload);
  },

  delete(id) {
    return db.jobs.delete(id);
  },

  deleteMany(ids) {
    return db.jobs.deleteMany(ids);
  },

  count(activeOnly = false) {
    if (activeOnly) {
      return db.jobs.count(j => j.active === 1);
    }
    return db.jobs.count();
  }
};

module.exports = Job;
