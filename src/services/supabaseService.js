const env = require('../config/env');

const REQUEST_TIMEOUT_MS = 10000;
const MAX_COLUMN_RETRIES = 5;

function cleanCredential(val) {
  return String(val || '').trim().replace(/^(['"])(.*)\1$/, '$2').trim();
}

function isJwtKey(key) {
  return typeof key === 'string' && key.split('.').length === 3;
}

function isPublishableOrAnonKey(key) {
  if (!key) return false;
  if (key.startsWith('sb_publishable_')) return true;
  if (!isJwtKey(key)) return false;
  try {
    const payload = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8'));
    return payload && payload.role === 'anon';
  } catch (err) {
    return false;
  }
}

const supabaseService = {
  getKey() {
    return cleanCredential(env.supabase && env.supabase.key);
  },

  isEnabled() {
    return Boolean(env.supabase && cleanCredential(env.supabase.url) && this.getKey());
  },

  getHeaders() {
    const key = this.getKey();
    const headers = {
      'apikey': key,
      'Content-Type': 'application/json'
    };
    // Legacy JWTs require Authorization: Bearer; opaque sb_secret_/sb_publishable_ keys authenticate via apikey.
    if (isJwtKey(key)) {
      headers['Authorization'] = `Bearer ${key}`;
    }
    return headers;
  },

  getBaseUrl() {
    const url = cleanCredential(env.supabase && env.supabase.url).replace(/\/+$/, '');
    return `${url}/rest/v1`;
  },

  // Execute POST/PATCH write with automatic stripping of schema-mismatched columns
  async sendWriteRequest(url, method, extraHeaders, data, contextLabel) {
    const payload = { ...data };
    try {
      for (let attempt = 0; attempt <= MAX_COLUMN_RETRIES; attempt++) {
        const res = await fetch(url, {
          method,
          headers: {
            ...this.getHeaders(),
            ...extraHeaders
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
        if (res.ok) return true;

        const errText = await res.text();
        const colMatch = errText.match(/Could not find the '([^']+)' column/i);
        if (colMatch && colMatch[1] && payload[colMatch[1]] !== undefined) {
          delete payload[colMatch[1]];
          continue;
        }
        console.warn(`[Supabase] ${contextLabel} failed (${res.status}):`, errText.slice(0, 300));
        return false;
      }
      console.warn(`[Supabase] ${contextLabel} failed after ${MAX_COLUMN_RETRIES} column fallback retries.`);
      return false;
    } catch (err) {
      console.warn(`[Supabase] ${contextLabel} error:`, err.message);
      return false;
    }
  },

  // Fetch all rows from a Supabase table
  async fetchTable(table) {
    if (!this.isEnabled()) return null;
    try {
      const url = `${this.getBaseUrl()}/${table}?select=*`;
      const res = await fetch(url, { headers: this.getHeaders(), signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      if (!res.ok) {
        const errorText = await res.text();
        console.warn(`[Supabase] Table ${table} fetch returned status ${res.status}:`, errorText.slice(0, 300));
        return null;
      }
      const data = await res.json();
      return Array.isArray(data) ? data : null;
    } catch (err) {
      console.warn(`[Supabase] Table ${table} fetch error:`, err.message);
      return null;
    }
  },

  // Push single record (upsert)
  async pushRecord(table, data) {
    if (!this.isEnabled() || !data) return false;
    const url = `${this.getBaseUrl()}/${table}`;
    return this.sendWriteRequest(
      url,
      'POST',
      { 'Prefer': 'resolution=merge-duplicates' },
      data,
      `Upsert into ${table}`
    );
  },

  // Update record by id
  async updateRecord(table, id, data) {
    if (!this.isEnabled() || !id) return false;
    const url = `${this.getBaseUrl()}/${table}?id=eq.${id}`;
    return this.sendWriteRequest(
      url,
      'PATCH',
      {},
      data,
      `updateRecord in ${table} id=${id}`
    );
  },

  // Delete record by id or extra attributes (e.g. job_code)
  async deleteRecord(table, id, extra = null) {
    if (!this.isEnabled() || !id) return;
    try {
      const url = `${this.getBaseUrl()}/${table}?id=eq.${id}`;
      const res = await fetch(url, {
        method: 'DELETE',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!res.ok) {
        const errText = await res.text();
        console.warn(`[Supabase] deleteRecord from ${table} id=${id} failed (${res.status}):`, errText.slice(0, 300));
      }

      // If deleting a job, also delete by job_code just in case it was stored under its unique code
      if (table === 'jobs' && extra && extra.job_code) {
        const urlCode = `${this.getBaseUrl()}/${table}?job_code=eq.${encodeURIComponent(extra.job_code)}`;
        await fetch(urlCode, {
          method: 'DELETE',
          headers: this.getHeaders(),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        }).catch(() => {});
      }
    } catch (err) {
      console.warn(`[Supabase] deleteRecord error for ${table}:`, err.message);
    }
  },

  // Delete many records by ids
  async deleteManyRecords(table, ids) {
    if (!this.isEnabled() || !Array.isArray(ids) || ids.length === 0) return;
    try {
      const idList = ids.map(id => encodeURIComponent(id)).join(',');
      const url = `${this.getBaseUrl()}/${table}?id=in.(${idList})`;
      const res = await fetch(url, {
        method: 'DELETE',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!res.ok) {
        const errText = await res.text();
        console.warn(`[Supabase] deleteManyRecords from ${table} failed (${res.status}):`, errText.slice(0, 300));
      }
    } catch (err) {
      console.warn(`[Supabase] deleteManyRecords error for ${table}:`, err.message);
    }
  },

  // Synchronize on startup: fetch remote state and merge any unsynced local jobs safely
  async syncOnStartup(store, persistFn) {
    if (!this.isEnabled()) {
      console.log('[Supabase] Supabase credentials not configured; operating in local JSON mode.');
      return;
    }

    const activeKey = this.getKey();
    if (isPublishableOrAnonKey(activeKey)) {
      console.warn('[Supabase] Warning: Using a publishable/anon key. Writes/reads may be blocked by RLS; set SUPABASE_SERVICE_ROLE_KEY to your secret key.');
    }

    try {
      console.log('[Supabase] Connecting to Supabase to fetch live jobs & database state...');
      const remoteJobs = await this.fetchTable('jobs');

      if (Array.isArray(remoteJobs) && remoteJobs.length > 0) {
        console.log(`[Supabase] Successfully fetched ${remoteJobs.length} live jobs from Supabase.`);
        const remoteCodes = new Set(remoteJobs.map(j => j.job_code).filter(Boolean));
        const remoteIds = new Set(remoteJobs.map(j => j.id));
        let maxId = remoteJobs.reduce((max, j) => (Number(j.id) > max ? Number(j.id) : max), 0);

        const localOnlyJobs = (store.jobs || []).filter(j => {
          if (j.job_code) return !remoteCodes.has(j.job_code);
          return !remoteIds.has(j.id);
        });

        const mergedJobs = [...remoteJobs];
        for (const localJob of localOnlyJobs) {
          const jobToSync = { ...localJob };
          if (remoteIds.has(jobToSync.id)) {
            maxId += 1;
            jobToSync.id = maxId;
          }
          remoteIds.add(jobToSync.id);
          if (jobToSync.job_code) remoteCodes.add(jobToSync.job_code);
          mergedJobs.push(jobToSync);
          this.pushRecord('jobs', jobToSync).catch(() => {});
        }

        if (localOnlyJobs.length > 0) {
          console.log(`[Supabase] Merged and queued ${localOnlyJobs.length} local-only jobs for Supabase sync.`);
        }

        store.jobs = mergedJobs;
        if (typeof persistFn === 'function') persistFn();
      } else if (Array.isArray(remoteJobs) && remoteJobs.length === 0) {
        if (store.jobs && store.jobs.length > 0) {
          console.log(`[Supabase] Remote jobs table is empty; preserving ${store.jobs.length} local catalog jobs.`);
          for (const localJob of store.jobs) {
            this.pushRecord('jobs', localJob).catch(() => {});
          }
        } else {
          console.log('[Supabase] No jobs found locally or in Supabase.');
        }
      } else {
        console.warn('[Supabase] Could not fetch jobs from Supabase (returned non-array or error). Keeping current memory state.');
      }

      // Check leads
      const remoteLeads = await this.fetchTable('leads');
      if (Array.isArray(remoteLeads) && remoteLeads.length > 0) {
        console.log(`[Supabase] Found ${remoteLeads.length} leads in Supabase.`);
        const localLeadIds = new Set((store.leads || []).map(l => l.id));
        for (const rLead of remoteLeads) {
          if (!localLeadIds.has(rLead.id)) {
            store.leads.push(rLead);
          }
        }
        if (typeof persistFn === 'function') persistFn();
      }

      // Check settings
      const remoteSettings = await this.fetchTable('settings');
      if (Array.isArray(remoteSettings) && remoteSettings.length > 0) {
        for (const s of remoteSettings) {
          if (s.key && s.value !== undefined) {
            store.settings[s.key] = s.value;
          }
        }
        if (typeof persistFn === 'function') persistFn();
      }
    } catch (err) {
      console.warn('[Supabase] Startup synchronization notice:', err.message);
    }
  }
};

module.exports = supabaseService;
