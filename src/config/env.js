require('dotenv').config();

function cleanEnv(val) {
  return String(val || '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();
}

function parseEmailList(val) {
  return String(val || '')
    .split(/[\s,;]+/)
    .map(s => cleanEnv(s))
    .filter(s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
}

module.exports = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  appName: process.env.APP_NAME || 'NG Global Manpower Services',
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  jwtSecret: process.env.JWT_SECRET || 'fallback_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSecret: process.env.COOKIE_SECRET || 'fallback_cookie_secret',
  dbFile: process.env.DB_FILE || './data/ngglobal.sqlite',
  whatsappNumber: cleanEnv(process.env.WHATSAPP_NUMBER || '918080025670').replace(/[^0-9]/g, ''),
  whatsappNumberSecondary: cleanEnv(process.env.WHATSAPP_NUMBER_SECONDARY || '918928939343').replace(/[^0-9]/g, ''),
  helplinePhone: cleanEnv(process.env.HELPLINE_PHONE || '+91 80800 25670'),
  helplinePhoneSecondary: cleanEnv(process.env.HELPLINE_PHONE_SECONDARY || '+91 89289 39343'),
  supportEmail: process.env.SUPPORT_EMAIL || 'hr@ngglobalmp.in',
  defaultAdmin: {
    email: process.env.DEFAULT_ADMIN_EMAIL || 'hr@ngglobalmp.in',
    password: process.env.DEFAULT_ADMIN_PASSWORD || '918080025670',
    name: process.env.DEFAULT_ADMIN_NAME || 'NG Global HR Director'
  },
  openrouter: {
    apiKey: cleanEnv(process.env.OPENROUTER_API_KEY),
    model: cleanEnv(process.env.OPENROUTER_MODEL || 'qwen/qwen3-32b:free')
  },
  supabase: {
    url: cleanEnv(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL),
    key: cleanEnv(
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ),
    storageBucket: cleanEnv(process.env.SUPABASE_STORAGE_BUCKET || 'ng-uploads')
  },
  alerts: {
    zoho: {
      dc: cleanEnv(process.env.ZOHO_DC || 'in').toLowerCase(),
      clientId: cleanEnv(process.env.ZOHO_CLIENT_ID),
      clientSecret: cleanEnv(process.env.ZOHO_CLIENT_SECRET),
      refreshToken: cleanEnv(process.env.ZOHO_REFRESH_TOKEN),
      accountId: cleanEnv(process.env.ZOHO_ACCOUNT_ID),
      fromEmail: cleanEnv(process.env.ZOHO_FROM_EMAIL || 'alerts@ngglobalmp.in'),
      adminEmails: parseEmailList(process.env.ALERT_EMAIL_TO || 'alerts@ngglobalmp.in,omkars@ngglobalmp.in')
    }
  }
};

