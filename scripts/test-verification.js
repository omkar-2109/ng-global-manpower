const fs = require('fs');
const os = require('os');
const path = require('path');

// Use isolated temp DB so verification never mutates production/workspace data files
const tempDbPath = path.join(os.tmpdir(), `ngglobal-verify-${Date.now()}.json`);
process.env.NODE_ENV = 'test';
process.env.DB_FILE = tempDbPath;
process.env.SUPABASE_URL = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.SUPABASE_ANON_KEY = '';

const db = require('../src/config/db');
const Agent = require('../src/models/Agent');
const Job = require('../src/models/Job');
const authService = require('../src/services/authService');
const jobService = require('../src/services/jobService');
const { initializeDatabase } = require('../src/models/dbInit');

async function runVerification() {
  initializeDatabase();

  console.log('--- 0. Verifying No Auto-Seeded Demo Agent ---');
  if (Agent.findByUsername('apex-global')) {
    throw new Error('Demo agent apex-global was unexpectedly auto-seeded!');
  }
  console.log('Demo agent check: PASS (Zero demo agents auto-seeded)');

  console.log('\n--- 1. Testing Agent Creation, Password Reset & Login ---');
  const agent = Agent.create({
    name: 'Test Verification Partner',
    agency_name: 'Verified Partner Agency',
    username: 'verify-partner',
    email: 'verify-partner@ngglobalmp.in',
    phone: '+91 98000 00001',
    city: 'Mumbai',
    state: 'Maharashtra',
    password: 'InitialPassword@2026'
  });
  console.log(`Created isolated test agent: ${agent.name} (${agent.agency_name}), id=${agent.id}`);

  // Test password reset
  const testNewPassword = 'PartnerVerified@2026';
  Agent.updatePassword(agent.id, testNewPassword);
  console.log('Agent password updated via Agent.updatePassword()');

  // Verify password matches
  const updatedAgent = db.agents.findById(agent.id);
  const isValid = Agent.verifyPassword(testNewPassword, updatedAgent.password_hash);
  console.log(`Password verification check: ${isValid ? 'PASS' : 'FAIL'}`);
  if (!isValid) throw new Error('Password verification failed!');

  // Test agent login via username
  const loginResult1 = authService.agentLogin('verify-partner', testNewPassword);
  console.log(`Agent login via username: PASS (token generated: ${loginResult1.token.substring(0, 20)}...)`);

  // Test agent login via email
  const loginResult2 = authService.agentLogin('verify-partner@ngglobalmp.in', testNewPassword);
  console.log(`Agent login via email: PASS (token generated: ${loginResult2.token.substring(0, 20)}...)`);

  Agent.delete(agent.id);

  console.log('\n--- 2. Testing Job Openings & Counters ---');
  const activeJobs = jobService.getActiveJobs();
  console.log(`Active live jobs in catalog: ${activeJobs.length}`);
  const dummyCodes = ['NG-KSA-9041', 'NG-EU-7720', 'NG-UAE-4412', 'NG-QAT-3180', 'NG-NZ-5510', 'NG-USA-8210'];
  const hasDummy = activeJobs.some(j => dummyCodes.includes(j.job_code));
  if (hasDummy) {
    throw new Error('Hardcoded sample jobs detected in active job catalog!');
  }
  console.log('Sample dummy jobs check: PASS (Zero dummy jobs auto-seeded)');
  if (activeJobs.length > 0) {
    activeJobs.forEach((j, i) => {
      console.log(`  ${i + 1}. [${j.job_code}] ${j.title} (${j.country}) - ${j.employer_funded ? '100% Funded' : j.salary_inr}`);
    });
  } else {
    console.log('  Catalog is clean and ready for HR postings (0 dummy jobs).');
  }

  console.log('\n--- 3. Testing Files & Assets ---');
  const assets = [
    '../public/favicon.ico',
    '../public/favicon.png',
    '../public/images/og-preview.png',
    '../public/brand/1_Favicons/favicon.ico',
    '../public/brand/1_Favicons/favicon-32x32.png',
    '../public/brand/1_Favicons/apple-touch-icon-180x180.png',
    '../public/brand/2_Web_Navbar_Logos/logo-wordmark-header@2x.png'
  ];

  for (const asset of assets) {
    const full = path.resolve(__dirname, asset);
    const exists = fs.existsSync(full);
    const size = exists ? fs.statSync(full).size : 0;
    console.log(`  ${path.basename(asset)}: ${exists ? 'EXISTS (' + size + ' bytes)' : 'MISSING'}`);
    if (!exists) throw new Error(`Missing asset: ${asset}`);
  }

  console.log('\nALL VERIFICATIONS PASSED SUCCESSFULLY!');
}

runVerification()
  .finally(() => {
    try { fs.unlinkSync(tempDbPath); } catch {}
  })
  .catch(err => {
    console.error('Verification failed:', err);
    process.exit(1);
  });
