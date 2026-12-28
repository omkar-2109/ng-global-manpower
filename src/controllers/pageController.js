const jobService = require('../services/jobService');
const db = require('../config/db');
const Setting = require('../models/Setting');
const env = require('../config/env');
const {
  normalizeCountryEntry,
  getCategoryMeta,
  getSortedActiveCountries,
  getSortedActiveCategories,
  getRegionalCorridors,
  LEGACY_CATEGORY_MAP
} = require('../config/jobTaxonomy');

function buildSettingsContext() {
  const settings = Setting.all();
  return {
    whatsappNumber: String(settings.whatsapp_number || env.whatsappNumber || '918080025670').replace(/[^0-9]/g, ''),
    whatsappNumberSecondary: String(settings.whatsapp_number_secondary || env.whatsappNumberSecondary || '918928939343').replace(/[^0-9]/g, ''),
    helplinePhone: String(settings.helpline_phone || env.helplinePhone || '+91 80800 25670').replace(/['"]+/g, '').trim(),
    helplinePhoneSecondary: String(settings.helpline_phone_secondary || env.helplinePhoneSecondary || '+91 89289 39343').replace(/['"]+/g, '').trim(),
    supportEmail: String(settings.support_email || env.supportEmail || 'hr@ngglobalmp.in').trim()
  };
}

function getBaseUrl(req) {
  const host = req.get('host');
  if (host) {
    const proto = (req.secure || req.headers['x-forwarded-proto'] === 'https') ? 'https' : req.protocol || 'https';
    return `${proto}://${host}`;
  }
  return (env.appUrl || 'https://ngglobalmp.in').replace(/\/+$/, '');
}

function parseMonthlyInrFloor(salaryStr) {
  const s = String(salaryStr || '').toLowerCase();
  const lakhMatch = s.match(/([\d.]+)\s*lakh/);
  if (lakhMatch) {
    return Math.round(parseFloat(lakhMatch[1]) * 100000);
  }
  const numMatch = s.replace(/,/g, '').match(/(\d{4,7})/);
  return numMatch ? parseInt(numMatch[1], 10) : 0;
}

const pageController = {
  async getHomePage(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 15000 }).catch(() => {});
      const activeJobs = jobService.getActiveJobs();
      const stats = jobService.getLiveMarketStats();
      const distinctCountries = getSortedActiveCountries(activeJobs);
      const activeCategories = getSortedActiveCategories(activeJobs);
      const regionalCorridors = getRegionalCorridors(activeJobs);

      res.render('pages/index', {
        title: 'NG Global Manpower Services | Find Your Next Career Opportunity',
        description: 'Connect with verified international employers across Gulf, Europe, UK, USA, and New Zealand. Transparent regulated processes, verified job quotas, and direct WhatsApp career guidance.',
        jobs: activeJobs,
        stats,
        distinctCountries,
        activeCategories,
        regionalCorridors,
        settings: buildSettingsContext(),
        path: '/'
      });
    } catch (err) {
      next(err);
    }
  },

  async getJobsPage(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 15000 }).catch(() => {});
      const q = (req.query.q || '').trim();
      const category = (req.query.category || '').trim();
      const country = (req.query.country || '').trim();
      const experience = (req.query.experience || '').trim();
      const employmentType = (req.query.employment_type || '').trim();
      const salary = (req.query.salary || '').trim();

      const allActive = jobService.getActiveJobs();
      const countryObjs = getSortedActiveCountries(allActive);
      const categoryObjs = getSortedActiveCategories(allActive);
      const distinctCountries = countryObjs.map(c => c.country);
      const distinctCategories = categoryObjs.map(c => c.name);

      let jobs = [...allActive];

      if (q) {
        const needle = q.toLowerCase();
        jobs = jobs.filter(j =>
          (j.title || '').toLowerCase().includes(needle) ||
          (j.category || '').toLowerCase().includes(needle) ||
          (j.country || '').toLowerCase().includes(needle) ||
          (j.job_code || '').toLowerCase().includes(needle) ||
          (j.description || '').toLowerCase().includes(needle) ||
          (Array.isArray(j.tags) ? j.tags.join(' ') : '').toLowerCase().includes(needle)
        );
      }
      if (category) {
        const needle = category.toLowerCase();
        jobs = jobs.filter(j => {
          const rawCat = String(j.category || '').toLowerCase();
          const mappedCat = (LEGACY_CATEGORY_MAP[rawCat] || getCategoryMeta(rawCat).name || rawCat).toLowerCase();
          return rawCat.includes(needle) || mappedCat.includes(needle) || needle.includes(mappedCat);
        });
      }
      if (country) {
        const targetNorm = normalizeCountryEntry(country).country.toLowerCase();
        const needle = country.toLowerCase();
        jobs = jobs.filter(j => {
          const jobNorm = normalizeCountryEntry(j.country).country.toLowerCase();
          return jobNorm === targetNorm || (j.country || '').toLowerCase().includes(needle);
        });
      }
      if (experience) {
        jobs = jobs.filter(j => {
          const text = `${j.experience || ''} ${j.description || ''} ${j.eligibility_notes || ''}`.toLowerCase();
          if (experience === 'fresher') return /no previous experience|fresher|fresh|not essential|not required/.test(text);
          if (experience === 'experienced') return /compulsory|mandatory|previous.*experience|1\+|2\+|3\+|5\+/.test(text);
          return text.includes(experience.toLowerCase());
        });
      }
      if (employmentType) {
        jobs = jobs.filter(j => {
          const typeText = `${j.employment_type || ''} ${j.country || ''} ${j.badge_text || ''} ${j.working_hours || ''}`.toLowerCase();
          return typeText.includes(employmentType.toLowerCase());
        });
      }
      if (salary) {
        if (salary === 'funded') {
          jobs = jobs.filter(j => j.employer_funded == 1 || j.employer_funded === true);
        } else {
          const minInr = parseInt(salary, 10) || 0;
          jobs = jobs.filter(j => parseMonthlyInrFloor(j.salary_inr) >= minInr);
        }
      }

      res.render('pages/jobs', {
        title: 'International Job Openings & Verified Quotas | NG Global Manpower',
        description: 'Browse active overseas job openings across Europe, the Gulf, USA, and New Zealand. Filter by role, location, department, experience, and salary.',
        jobs,
        totalActiveCount: allActive.length,
        distinctCountries,
        distinctCategories,
        selectedQ: q,
        selectedCategory: category,
        selectedCountry: country,
        selectedExperience: experience,
        selectedEmploymentType: employmentType,
        selectedSalary: salary,
        settings: buildSettingsContext(),
        path: '/jobs'
      });
    } catch (err) {
      next(err);
    }
  },

  async getJobDetailPage(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 15000 }).catch(() => {});
      const { id } = req.params;
      const job = jobService.getJobByCodeOrId(id);

      if (!job || job.active === 0) {
        return res.status(404).render('pages/404', {
          title: 'Job Opening Not Found | NG Global Manpower',
          message: 'The requested overseas job opening may have expired, reached its applicant quota, or moved.'
        });
      }

      const allActiveJobs = jobService.getActiveJobs();
      const relatedJobs = allActiveJobs
        .filter(j => j.id !== job.id && (j.category === job.category || j.country.split('(')[0] === job.country.split('(')[0]))
        .slice(0, 3);

      res.render('pages/job-detail', {
        title: `${job.title} – ${job.country} | NG Global Manpower`,
        description: `Verified job opening for ${job.title} in ${job.country}. Package: ${job.salary_foreign || job.salary_inr}. Read full role criteria, benefits, and apply online.`,
        job,
        relatedJobs,
        settings: buildSettingsContext(),
        path: `/jobs/${job.job_code || job.id}`
      });
    } catch (err) {
      next(err);
    }
  },

  getJobApplyPage(req, res, next) {
    try {
      const { id } = req.params;
      const job = jobService.getJobByCodeOrId(id);

      if (!job || job.active === 0) {
        return res.status(404).render('pages/404', {
          title: 'Job Opening Not Found | NG Global Manpower',
          message: 'The requested overseas job opening may have expired or closed.'
        });
      }

      res.render('pages/job-apply', {
        title: `Apply: ${job.title} (${job.job_code}) | NG Global Manpower`,
        description: `Submit your job application and resume for ${job.title} in ${job.country}.`,
        job,
        settings: buildSettingsContext(),
        path: `/jobs/${job.job_code || job.id}/apply`
      });
    } catch (err) {
      next(err);
    }
  },

  getContactPage(req, res, next) {
    try {
      res.render('pages/contact', {
        title: 'Contact & Official Verification Desks | NG Global Manpower Services',
        description: 'Verify job offers and connect with NG Global Manpower Services via official WhatsApp desks (+91 89289 39343 & +91 80800 25670) or email hr@ngglobalmp.in.',
        settings: buildSettingsContext(),
        path: '/contact'
      });
    } catch (err) {
      next(err);
    }
  },

  async getEmployersPage(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 15000 }).catch(() => {});
      const activeJobs = jobService.getActiveJobs();
      const stats = jobService.getLiveMarketStats();
      const regionalCorridors = getRegionalCorridors(activeJobs);
      const activeCategories = getSortedActiveCategories(activeJobs);
      const distinctCountries = getSortedActiveCountries(activeJobs);

      res.render('pages/employers', {
        title: 'Global Employers & B2B Manpower Collaborations | Hire Skilled Talent From India | NG Global',
        description: 'Partner with NG Global Manpower Services for verified international workforce supply from India to Europe, GCC, Israel, USA, UK & New Zealand. Submit direct employer mandates or B2B agency collaborations.',
        keywords: 'hire skilled workers from india, manpower supply agency india, b2b recruitment partner india, overseas staffing partner europe gulf, international recruitment agency india, bulk trade recruitment, employer manpower mandate, work permit recruitment partner',
        pageType: 'employers',
        stats,
        regionalCorridors,
        activeCategories,
        distinctCountries,
        settings: buildSettingsContext(),
        path: '/employers'
      });
    } catch (err) {
      next(err);
    }
  },

  getPrivacyPolicyPage(req, res, next) {
    try {
      res.render('pages/legal', {
        title: 'Privacy Policy | NG Global Manpower Services',
        description: 'How NG Global Manpower Services collects, protects, and processes candidate resumes and contact details.',
        pageType: 'privacy',
        settings: buildSettingsContext(),
        path: '/privacy-policy'
      });
    } catch (err) {
      next(err);
    }
  },

  getTermsPage(req, res, next) {
    try {
      res.render('pages/legal', {
        title: 'Terms & Conditions | NG Global Manpower Services',
        description: 'Candidate portal terms of use, anti-fraud compliance, and transparent recruitment process policies for NG Global Manpower Services.',
        pageType: 'terms',
        settings: buildSettingsContext(),
        path: '/terms-and-conditions'
      });
    } catch (err) {
      next(err);
    }
  },

  getSitemapXml(req, res) {
    const baseUrl = getBaseUrl(req);
    const activeJobs = jobService.getActiveJobs();
    const staticUrls = ['/', '/employers', '/jobs', '/contact', '/privacy-policy', '/terms-and-conditions'];

    const urlEntries = [
      ...staticUrls.map(p => ({
        loc: `${baseUrl}${p}`,
        lastmod: new Date().toISOString().slice(0, 10),
        changefreq: p === '/jobs' || p === '/' ? 'daily' : (p === '/employers' ? 'weekly' : 'monthly'),
        priority: p === '/' ? '1.0' : (p === '/employers' ? '0.95' : (p === '/jobs' ? '0.9' : '0.6'))
      })),
      ...activeJobs.map(job => ({
        loc: `${baseUrl}/jobs/${encodeURIComponent(job.job_code || String(job.id))}`,
        lastmod: (job.updated_at || job.created_at || new Date().toISOString()).slice(0, 10),
        changefreq: 'weekly',
        priority: '0.8'
      }))
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urlEntries.map(u => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`).join('\n') +
      `\n</urlset>`;

    res.header('Content-Type', 'application/xml');
    res.send(xml);
  },

  getRobotsTxt(req, res) {
    const baseUrl = getBaseUrl(req);
    const body = [
      'User-agent: *',
      'Allow: /',
      'Allow: /employers',
      'Allow: /jobs',
      'Disallow: /admin',
      'Disallow: /agent',
      'Disallow: /api',
      `Sitemap: ${baseUrl}/sitemap.xml`
    ].join('\n');
    res.header('Content-Type', 'text/plain');
    res.send(body);
  }
};

module.exports = pageController;
