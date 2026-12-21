const express = require('express');
const fs = require('fs');
const path = require('path');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const cors = require('cors');

const env = require('./src/config/env');
const { securityHeaders } = require('./src/middleware/security');
const { generalLimiter } = require('./src/middleware/rateLimiter');
const { notFoundHandler, globalErrorHandler } = require('./src/middleware/errorHandler');
const { optionalAuth } = require('./src/middleware/authMiddleware');
const subdomainMiddleware = require('./src/middleware/subdomainMiddleware');
const { initializeDatabase } = require('./src/models/dbInit');

// Route modules
const webRoutes = require('./src/routes/webRoutes');
const authRoutes = require('./src/routes/authRoutes');
const adminRoutes = require('./src/routes/adminRoutes');
const agentRoutes = require('./src/routes/agentRoutes');
const apiRoutes = require('./src/routes/apiRoutes');
const agentController = require('./src/controllers/agentController');
const jobService = require('./src/services/jobService');
const currencyService = require('./src/services/currencyService');
const documentService = require('./src/services/documentService');
const Setting = require('./src/models/Setting');
const db = require('./src/config/db');

const ASSET_VERSION = '3.4.0';
const app = express();

// Trust reverse proxy (Render / Cloudflare) for accurate client IP, secure cookies, and protocol
app.set('trust proxy', 1);

// 1. Synchronize Cloud Database BEFORE Local Seed Initialization
let _bootstrapped = false;
const bootstrapPromise = (async () => {
  try {
    await db.syncWithSupabase({ force: true });
  } catch (err) {
    console.warn('[Supabase] Initial sync note:', err.message);
  }
  initializeDatabase();
  jobService.invalidateCache();
  _bootstrapped = true;

  // Non-blocking cloud backup check for any committed/local job banners or candidate documents not yet mirrored in Supabase Storage
  documentService.backupLocalJobBannersToStorage(db.jobs.all()).catch(() => {});
  documentService.backupLocalCandidateFilesToStorage(db.leads.all()).catch(() => {});
})();

app.use((req, res, next) => {
  if (_bootstrapped) return next();
  bootstrapPromise.then(() => next()).catch(() => next());
});

// 2. View Engine Configuration (EJS)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 3. Global Security & Optimization Middleware
app.use(securityHeaders);
app.use(compression());
app.use(generalLimiter);

// 4. Request Logging & Parsers
if (env.isProduction) {
  app.use(morgan('combined'));
} else {
  app.use(morgan('dev'));
}

app.use(cors());
app.use(cookieParser(env.cookieSecret));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 5. Static Assets with Safe Revalidation & Cache-Busting Support
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: env.isProduction ? '1h' : '0',
  etag: true
}));

// Also alias legacy folder paths and upload directories
app.use('/assets', express.static(path.join(__dirname, 'public')));
app.use('/NG_Global_Manpower_Logo_Kit', express.static(path.join(__dirname, 'public/brand')));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Transparent Supabase Storage Fallback for /uploads/* when local container disk restarted
app.use('/uploads', async (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  try {
    const cleanRel = decodeURIComponent(req.path || '');
    const restoredPath = await documentService.ensureLocalUploadFile(`/uploads${cleanRel}`);
    if (restoredPath && fs.existsSync(restoredPath)) {
      return res.sendFile(restoredPath);
    }
  } catch (err) {
    // Fall through cleanly to 404
  }
  return next();
});

// 6. Subdomain Routing & Global View Context
app.use(optionalAuth);
app.use(subdomainMiddleware);
app.use((req, res, next) => {
  res.locals.assetVersion = ASSET_VERSION;
  res.locals.appName = env.appName;
  res.locals.appUrl = env.appUrl;
  res.locals.currentYear = new Date().getFullYear();
  res.locals.user = req.user || null;
  res.locals.currentUser = req.user || null;
  res.locals.agent = req.agent || null;
  res.locals.currentAgent = req.agent || null;

  const allSettings = Setting.all();
  const cleanPhoneSetting = (val, fallback) => String(val || fallback || '').replace(/['"]+/g, '').trim();
  const jobTaxonomy = require('./src/config/jobTaxonomy');
  res.locals.COUNTRY_CATALOG = jobTaxonomy.COUNTRY_CATALOG;
  res.locals.JOB_CATEGORIES = jobTaxonomy.JOB_CATEGORIES;
  res.locals.getJobFlagInfo = jobTaxonomy.getFlagInfo;
  res.locals.normalizeCountryEntry = jobTaxonomy.normalizeCountryEntry;
  res.locals.currencyRates = currencyService.getCachedSnapshotSync();
  res.locals.currencyService = currencyService;
  res.locals.initialIstTime = currencyService.formatIstClockString(new Date(), false);
  res.locals.settings = {
    whatsappNumber: cleanPhoneSetting(allSettings.whatsapp_number, env.whatsappNumber).replace(/[^0-9]/g, '') || '918080025670',
    whatsappNumberSecondary: cleanPhoneSetting(allSettings.whatsapp_number_secondary, env.whatsappNumberSecondary).replace(/[^0-9]/g, '') || '918928939343',
    helplinePhone: cleanPhoneSetting(allSettings.helpline_phone, env.helplinePhone) || '+91 80800 25670',
    helplinePhoneSecondary: cleanPhoneSetting(allSettings.helpline_phone_secondary, env.helplinePhoneSecondary) || '+91 89289 39343',
    supportEmail: cleanPhoneSetting(allSettings.support_email, env.supportEmail) || 'hr@ngglobalmp.in'
  };
  
  const host = (req.headers.host || '').split(':')[0].toLowerCase();
  const port = (req.headers.host || '').split(':')[1];
  const portSuffix = port ? `:${port}` : '';
  const proto = (req.secure || req.headers['x-forwarded-proto'] === 'https') ? 'https' : 'http';
  const isLocal = host === 'localhost' || host.endsWith('.localhost');
  const isIpOrRender = /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.endsWith('.onrender.com');

  let rootDomain = host;
  if (isLocal) {
    rootDomain = `localhost${portSuffix}`;
  } else if (!isIpOrRender) {
    const parts = host.split('.');
    rootDomain = parts.length >= 3 ? parts.slice(1).join('.') : host;
  }
  res.locals.rootHostname = rootDomain;

  // Subdomain URL builder helper
  res.locals.getSubdomainUrl = function(subdomain, targetPath = '/') {
    const cleanPath = targetPath.startsWith('/') ? targetPath : '/' + targetPath;
    if (isLocal) {
      if (!subdomain) return `${proto}://localhost${portSuffix}${cleanPath}`;
      return `${proto}://${subdomain}.localhost${portSuffix}${cleanPath}`;
    }
    if (isIpOrRender) {
      return cleanPath;
    }
    if (!subdomain) {
      return `${proto}://${rootDomain}${cleanPath}`;
    }
    return `${proto}://${subdomain}.${rootDomain}${cleanPath}`;
  };

  res.locals.adminUrl = res.locals.getSubdomainUrl('admin', '/admin/dashboard');
  res.locals.adminLoginUrl = res.locals.getSubdomainUrl('admin', '/admin/login');
  res.locals.agentLoginUrl = res.locals.getSubdomainUrl('agents', '/agent/login');
  res.locals.agentPortalUrl = res.locals.getSubdomainUrl('agents', '/agent/dashboard');
  res.locals.publicSiteUrl = res.locals.getSubdomainUrl('', '/');
  res.locals.getAgentLandingUrl = function(username) {
    if (!username) return '/';
    return res.locals.publicSiteUrl.replace(/\/$/, '') + '/agency/' + encodeURIComponent(username);
  };

  try {
    res.locals.tickerJobs = jobService.getActiveJobs().slice(0, 10);
  } catch (err) {
    res.locals.tickerJobs = [];
  }
  if (req.originalUrl && req.originalUrl.startsWith('/admin')) {
    res.locals.syncDiagnostics = db.getSyncDiagnostics();
  }
  next();
});

const keepAliveService = require('./src/services/keepAliveService');

// 6.5. Health Check & Ping Endpoints for Render Keep-Alive & External Uptime Monitors
app.get(['/health', '/ping', '/api/v1/health', '/api/v1/ping'], (req, res) => {
  res.status(200).json({
    status: 'healthy',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    service: env.appName,
    environment: env.nodeEnv,
    keepAlive: keepAliveService.getStatus(),
    supabase: db.getSyncDiagnostics()
  });
});

// 7. Mount Application Routes
app.use('/', webRoutes);
app.use('/auth', authRoutes);
app.use('/admin', adminRoutes);
app.use('/agent', agentRoutes);
app.use('/api', apiRoutes);

// Public Verified Agency Profiles ([username].url or /agency/:username)
app.get('/agency/:username', agentController.showAgencyProfile);
app.post('/agency/:username/apply', agentController.handlePublicCandidateApplication);

// 8. 404 & Global Error Handling
app.use(notFoundHandler);
app.use(globalErrorHandler);

// Trigger non-blocking initial exchange rate warm-up outside test mode
if (env.nodeEnv !== 'test') {
  currencyService.refreshRates().catch(() => {});
}

// 9. Start Server
let server = null;
if (require.main === module) {
  server = app.listen(env.port, () => {
    console.log(`=======================================================`);
    console.log(`🚀 ${env.appName} running on port ${env.port}`);
    console.log(`🌐 Environment: ${env.nodeEnv}`);
    console.log(`🔗 Local URL:   ${env.appUrl}`);
    console.log(`🛡️ Admin Portal: ${env.appUrl}/admin/login (Strict HR Credentials)`);
    console.log(`🤝 Agent Portal: ${env.appUrl}/agent/login (Subdomain: agents.url)`);
    const alertStatus = require('./src/services/alertService').getChannelStatus();
    console.log(`📧 Zoho Email Alerts: ${alertStatus.zoho.enabled ? `Enabled (.${alertStatus.zoho.dc}) -> ${alertStatus.zoho.adminEmails.join(', ')} (+ partner agent email)` : 'Disabled (set ZOHO_CLIENT_ID / ZOHO_CLIENT_SECRET / ZOHO_REFRESH_TOKEN)'}`);
    console.log(`=======================================================`);

    // Start Render 24/7 Keep-Alive Background Service
    keepAliveService.start();
  });
}

module.exports = { app, server, bootstrapPromise };
