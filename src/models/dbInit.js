const db = require('../config/db');
const bcrypt = require('bcryptjs');
const env = require('../config/env');

function initializeDatabase() {
  // 1. Seed or Migrate Strict Administrator
  const hrEmail = env.defaultAdmin.email.toLowerCase();
  const hrSalt = bcrypt.genSaltSync(10);
  const hrHash = bcrypt.hashSync(env.defaultAdmin.password, hrSalt);

  // Check if legacy demo admin exists and remove it
  const legacyAdmin = db.users.findOne(u => u.email === 'admin@ngglobal.com');
  if (legacyAdmin) {
    db.users.delete(legacyAdmin.id);
    console.log('[DB] Removed legacy demo administrator account.');
  }

  // Find or create HR Admin
  const existingHrAdmin = db.users.findOne(u => u.email === hrEmail);
  if (!existingHrAdmin) {
    db.users.insert({
      name: env.defaultAdmin.name,
      email: hrEmail,
      password_hash: hrHash,
      role: 'admin'
    });
    console.log(`[DB] Initialized strict HR administrator: ${hrEmail}`);
  } else if (!existingHrAdmin.password_hash || !existingHrAdmin.role) {
    // Only patch missing auth fields; preserve manual user profile/password updates across deploys
    db.users.update(existingHrAdmin.id, {
      name: existingHrAdmin.name || env.defaultAdmin.name,
      password_hash: existingHrAdmin.password_hash || hrHash,
      role: existingHrAdmin.role || 'admin'
    });
  }

  // 1b. Partner Agents are strictly managed by HR Admin & persisted in Supabase
  // No demo or sample agent is auto-seeded here to avoid overwriting or restoring deleted partner agencies.

  // 2. Job Openings are strictly managed by HR Admin
  // No sample or dummy jobs are seeded here to prevent overwriting live HR data.

  // 3. Candidate Leads are submitted strictly by live portal applicants and partner agents
  // No dummy sample leads are seeded here.

  // 4. Default Settings
  if (!db.settings.get('whatsapp_number')) {
    db.settings.set('whatsapp_number', env.whatsappNumber);
    db.settings.set('helpline_phone', env.helplinePhone);
    db.settings.set('support_email', env.supportEmail);
    db.settings.set('anti_fraud_notice', 'Official visa & medical fees are paid directly to embassies. NG Global maintains transparent regulated service fees, with select 100% employer-funded positions.');
  }
  if (!db.settings.get('whatsapp_number_secondary')) {
    db.settings.set('whatsapp_number_secondary', env.whatsappNumberSecondary);
  }
  if (!db.settings.get('helpline_phone_secondary')) {
    db.settings.set('helpline_phone_secondary', env.helplinePhoneSecondary);
  }
}

module.exports = { initializeDatabase };
