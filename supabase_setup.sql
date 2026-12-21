-- =============================================================================
-- NG Global Manpower Services - Supabase Database Schema & Migration Script
-- Run this complete script in your Supabase SQL Editor:
-- (Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run)
-- =============================================================================

-- 1. USERS TABLE (Strict Admin & Staff)
CREATE TABLE IF NOT EXISTS users (
    id BIGINT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'admin',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE agents ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE agents ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'admin';
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. AGENTS TABLE (Registered Partner Agencies)
CREATE TABLE IF NOT EXISTS agents (
    id BIGINT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    agency_name VARCHAR(255) NOT NULL,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'India',
    license_no VARCHAR(150),
    status VARCHAR(50) DEFAULT 'active',
    password_hash VARCHAR(255) NOT NULL,
    commission_notes TEXT,
    candidates_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE agents ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE agents ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 3. JOBS TABLE (Active Overseas Openings & Quotas)
CREATE TABLE IF NOT EXISTS jobs (
    id BIGINT PRIMARY KEY,
    job_code VARCHAR(100) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    country VARCHAR(150) NOT NULL,
    flag VARCHAR(20) DEFAULT '🌐',
    salary_inr VARCHAR(100) NOT NULL,
    salary_foreign VARCHAR(100),
    perks JSONB DEFAULT '[]'::jsonb,
    employer_funded INT DEFAULT 0,
    badge_text VARCHAR(100),
    image VARCHAR(255),
    description TEXT,
    requirements JSONB DEFAULT '[]'::jsonb,
    age_limit VARCHAR(100),
    working_hours VARCHAR(150),
    eligibility_notes TEXT,
    active INT DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE agents ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE agents ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Ensure all new job fields exist even if table was created with older schema
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS image VARCHAR(255);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS requirements JSONB DEFAULT '[]'::jsonb;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS age_limit VARCHAR(100);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS working_hours VARCHAR(150);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS eligibility_notes TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS perks JSONB DEFAULT '[]'::jsonb;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]'::jsonb;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS badge_text VARCHAR(100);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS employer_funded INT DEFAULT 0;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS employment_type VARCHAR(150);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS experience VARCHAR(150);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS qualification VARCHAR(150);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS vacancies VARCHAR(100);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS active INT DEFAULT 1;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 4. LEADS & CANDIDATES TABLE
CREATE TABLE IF NOT EXISTS leads (
    id BIGINT PRIMARY KEY,
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    whatsapp VARCHAR(50),
    email VARCHAR(255),
    trade VARCHAR(255) NOT NULL,
    destination VARCHAR(150),
    experience VARCHAR(100),
    city VARCHAR(100),
    state VARCHAR(100),
    nationality VARCHAR(100) DEFAULT 'Indian',
    passport_no VARCHAR(50),
    passport_expiry VARCHAR(50),
    dob VARCHAR(50),
    gamca_status VARCHAR(50),
    source VARCHAR(100) DEFAULT 'web',
    lead_type VARCHAR(50) DEFAULT 'inquiry',
    agent_id BIGINT,
    agent_username VARCHAR(100),
    documents JSONB DEFAULT '[]'::jsonb,
    merged_dossier_pdf VARCHAR(255),
    job_code VARCHAR(100),
    status VARCHAR(50) DEFAULT 'New',
    ip_address VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE agents ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE agents ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Ensure all candidate fields exist even if table was created with older schema
ALTER TABLE leads ADD COLUMN IF NOT EXISTS full_name VARCHAR(255);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS trade VARCHAR(255);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS destination VARCHAR(150);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(50);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS city VARCHAR(100);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS state VARCHAR(100);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS nationality VARCHAR(100) DEFAULT 'Indian';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS passport_no VARCHAR(50);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS passport_expiry VARCHAR(50);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS dob VARCHAR(50);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS gamca_status VARCHAR(50);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS source VARCHAR(100) DEFAULT 'web';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS lead_type VARCHAR(50) DEFAULT 'inquiry';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS agent_id BIGINT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS agent_username VARCHAR(100);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS documents JSONB DEFAULT '[]'::jsonb;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS merged_dossier_pdf VARCHAR(255);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS job_code VARCHAR(100);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'New';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS ip_address VARCHAR(100);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS backout_reason TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS backed_out_at TIMESTAMPTZ;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS backed_out_by VARCHAR(150);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS procedure_explained BOOLEAN DEFAULT FALSE;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS followup_notes TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS current_designation VARCHAR(255);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS expected_salary VARCHAR(150);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS linkedin_url VARCHAR(500);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS consent BOOLEAN DEFAULT FALSE;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS consent_at TIMESTAMPTZ;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS job_title VARCHAR(255);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS merged_dossier_meta JSONB DEFAULT '{}'::jsonb;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE leads ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 5. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT PRIMARY KEY,
    type VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    lead_id BIGINT,
    agent_id BIGINT,
    agent_name VARCHAR(255),
    priority VARCHAR(50) DEFAULT 'normal',
    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT FALSE;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS priority VARCHAR(50) DEFAULT 'normal';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Prevent VARCHAR length overflows (SQLSTATE 22001) on long candidate IPs, file paths, or multi-field strings
ALTER TABLE leads
  ALTER COLUMN phone TYPE TEXT,
  ALTER COLUMN whatsapp TYPE TEXT,
  ALTER COLUMN email TYPE TEXT,
  ALTER COLUMN trade TYPE TEXT,
  ALTER COLUMN destination TYPE TEXT,
  ALTER COLUMN experience TYPE TEXT,
  ALTER COLUMN city TYPE TEXT,
  ALTER COLUMN state TYPE TEXT,
  ALTER COLUMN nationality TYPE TEXT,
  ALTER COLUMN passport_no TYPE TEXT,
  ALTER COLUMN passport_expiry TYPE TEXT,
  ALTER COLUMN dob TYPE TEXT,
  ALTER COLUMN gamca_status TYPE TEXT,
  ALTER COLUMN source TYPE TEXT,
  ALTER COLUMN lead_type TYPE TEXT,
  ALTER COLUMN agent_username TYPE TEXT,
  ALTER COLUMN merged_dossier_pdf TYPE TEXT,
  ALTER COLUMN job_code TYPE TEXT,
  ALTER COLUMN job_title TYPE TEXT,
  ALTER COLUMN status TYPE TEXT,
  ALTER COLUMN ip_address TYPE TEXT,
  ALTER COLUMN backed_out_by TYPE TEXT,
  ALTER COLUMN current_designation TYPE TEXT,
  ALTER COLUMN expected_salary TYPE TEXT,
  ALTER COLUMN linkedin_url TYPE TEXT;

ALTER TABLE jobs
  ALTER COLUMN image TYPE TEXT,
  ALTER COLUMN salary_inr TYPE TEXT,
  ALTER COLUMN salary_foreign TYPE TEXT,
  ALTER COLUMN working_hours TYPE TEXT,
  ALTER COLUMN employment_type TYPE TEXT,
  ALTER COLUMN experience TYPE TEXT,
  ALTER COLUMN qualification TYPE TEXT,
  ALTER COLUMN vacancies TYPE TEXT;

ALTER TABLE agents
  ALTER COLUMN phone TYPE TEXT,
  ALTER COLUMN city TYPE TEXT,
  ALTER COLUMN state TYPE TEXT,
  ALTER COLUMN country TYPE TEXT,
  ALTER COLUMN license_no TYPE TEXT;

-- 6. SETTINGS TABLE (Key-Value)
CREATE TABLE IF NOT EXISTS settings (
    key VARCHAR(100) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed Initial System Settings
INSERT INTO settings (key, value) VALUES
('whatsapp_number', '"918080025670"'::jsonb),
('whatsapp_number_secondary', '"918928939343"'::jsonb),
('helpline_phone', '"+91 80800 25670"'::jsonb),
('helpline_phone_secondary', '"+91 89289 39343"'::jsonb),
('support_email', '"hr@ngglobalmp.in"'::jsonb),
('anti_fraud_notice', '"Official visa & medical fees are paid directly to embassies. NG Global maintains transparent regulated service fees, with select 100% employer-funded positions."'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- Option A: Enable Row Level Security with permissive public access for API syncing:
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow anon all on users" ON users;
CREATE POLICY "Allow anon all on users" ON users FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow anon all on agents" ON agents;
CREATE POLICY "Allow anon all on agents" ON agents FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow anon all on jobs" ON jobs;
CREATE POLICY "Allow anon all on jobs" ON jobs FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow anon all on leads" ON leads;
CREATE POLICY "Allow anon all on leads" ON leads FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow anon all on notifications" ON notifications;
CREATE POLICY "Allow anon all on notifications" ON notifications FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow anon all on settings" ON settings;
CREATE POLICY "Allow anon all on settings" ON settings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Option B (Alternative): If you prefer to completely disable RLS for direct backend syncing:
-- ALTER TABLE users DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE agents DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE jobs DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE leads DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE notifications DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE settings DISABLE ROW LEVEL SECURITY;

-- 8. SUPABASE STORAGE BUCKET & RLS POLICIES (For Job Posters, Candidate CVs, Scans & Master Dossier PDFs)
INSERT INTO storage.buckets (id, name, public)
VALUES ('ng-uploads', 'ng-uploads', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Allow ng-uploads object access" ON storage.objects;
CREATE POLICY "Allow ng-uploads object access"
  ON storage.objects
  FOR ALL
  TO anon, authenticated
  USING (bucket_id = 'ng-uploads')
  WITH CHECK (bucket_id = 'ng-uploads');

-- 9. DROP LEGACY NOT NULL CONSTRAINTS FROM OLDER SCHEMAS (Zero data loss; keeps primary key id intact)
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('users', 'agents', 'jobs', 'leads', 'notifications')
      AND is_nullable = 'NO'
      AND column_name <> 'id'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN %I DROP NOT NULL', rec.table_name, rec.column_name);
  END LOOP;
END $$;

