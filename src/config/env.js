require('dotenv').config();

function cleanEnv(val) {
  return String(val || '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();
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
    whatsapp: {
      phoneNumberId: cleanEnv(process.env.WHATSAPP_PHONE_NUMBER_ID || process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID),
      accessToken: cleanEnv(process.env.WHATSAPP_ACCESS_TOKEN || process.env.WHATSAPP_CLOUD_ACCESS_TOKEN),
      to: cleanEnv(process.env.WHATSAPP_ALERT_TO).replace(/[^0-9]/g, ''),
      templateName: cleanEnv(process.env.WHATSAPP_TEMPLATE_NAME),
      templateLang: cleanEnv(process.env.WHATSAPP_TEMPLATE_LANG || 'en')
    },
    telegram: {
      botToken: cleanEnv(process.env.TELEGRAM_BOT_TOKEN),
      chatId: cleanEnv(process.env.TELEGRAM_CHAT_ID)
    },
    gmail: {
      user: cleanEnv(process.env.GMAIL_SMTP_USER),
      appPassword: cleanEnv(process.env.GMAIL_SMTP_APP_PASSWORD).replace(/\s+/g, ''),
      to: cleanEnv(process.env.ALERT_EMAIL_TO || process.env.GMAIL_SMTP_USER)
    }
  }
};

