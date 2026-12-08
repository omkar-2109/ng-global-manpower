const env = require('../config/env');

const REQUEST_TIMEOUT_MS = 10000;
const MAX_COLUMN_RETRIES = 25;
const NULLABLE_TIMESTAMPS = ['consent_at', 'backed_out_at', 'read_at', 'created_at', 'updated_at'];
const UNIQUE_CONFLICT_BY_TABLE = {
  users: 'email',
  agents: 'username',
  jobs: 'job_code',
  settings: 'key'
};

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

function toTimestampMs(record) {
  if (!record) return 0;
  const raw = record.updated_at || record.created_at;
  if (!raw) return 0;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

function encodeStoragePath(objectPath) {
  return String(objectPath || '')
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .map(seg => encodeURIComponent(seg))
    .join('/');
}

const _pendingWrites = new Set();
const _knownRemoteIds = {
  users: new Set(),
  agents: new Set(),
  jobs: new Set(),
  leads: new Set(),
  notifications: new Set()
};
let _lastSyncAt = 0;
let _inFlightSync = null;
let _bucketReady = false;
let _onSyncCallbacks = [];

const supabaseService = {
  getKey() {
    return cleanCredential(env.supabase && env.supabase.key);
  },

  getBucket() {
    return cleanCredential(env.supabase && env.supabase.storageBucket) || 'ng-uploads';
  },

  isEnabled() {
    return Boolean(env.supabase && cleanCredential(env.supabase.url) && this.getKey());
  },

  getAuthHeaders() {
    const key = this.getKey();
    const headers = { apikey: key };
    // Legacy JWTs require Authorization: Bearer; opaque sb_secret_/sb_publishable_ keys authenticate via apikey.
    if (isJwtKey(key)) {
      headers['Authorization'] = `Bearer ${key}`;
    }
    return headers;
  },

  getHeaders() {
    return {
      ...this.getAuthHeaders(),
      'Content-Type': 'application/json'
    };
  },

  getBaseUrl() {
    const url = cleanCredential(env.supabase && env.supabase.url).replace(/\/+$/, '');
    return `${url}/rest/v1`;
  },

  getStorageBaseUrl() {
    const url = cleanCredential(env.supabase && env.supabase.url).replace(/\/+$/, '');
    return `${url}/storage/v1`;
  },

  trackWrite(promise) {
    if (!promise || typeof promise.then !== 'function') return Promise.resolve(false);
    const wrapped = Promise.resolve(promise)
      .catch(() => false)
      .finally(() => _pendingWrites.delete(wrapped));
    _pendingWrites.add(wrapped);
    return wrapped;
  },

  async flushWrites() {
    if (_pendingWrites.size === 0) return;
    await Promise.allSettled([..._pendingWrites]);
  },

  sanitizePayload(data) {
    const payload = { ...data };
    for (const col of NULLABLE_TIMESTAMPS) {
      if (payload[col] === '') {
        payload[col] = null;
      }
    }
    return payload;
  },

  // Execute POST/PATCH write with automatic stripping of schema-mismatched columns
  async sendWriteRequest(url, method, extraHeaders, data, contextLabel) {
    const payload = this.sanitizePayload(data);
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
        if (res.ok) return { ok: true, status: res.status };

        const errText = await res.text();
        const colMatch = errText.match(/Could not find the '([^']+)' column/i);
        if (colMatch && colMatch[1] && payload[colMatch[1]] !== undefined) {
          delete payload[colMatch[1]];
          continue;
        }
        console.warn(`[Supabase] ${contextLabel} failed (${res.status}):`, errText.slice(0, 300));
        return { ok: false, status: res.status, error: errText };
      }
      console.warn(`[Supabase] ${contextLabel} failed after ${MAX_COLUMN_RETRIES} column fallback retries.`);
      return { ok: false, status: 400, error: 'Too many unknown columns' };
    } catch (err) {
      console.warn(`[Supabase] ${contextLabel} error:`, err.message);
      return { ok: false, status: 0, error: err.message };
    }
  },

  // Fetch all rows from a Supabase table ordered stably by id
  async fetchTable(table) {
    if (!this.isEnabled()) return null;
    try {
      const orderCol = table === 'settings' ? 'key.asc' : 'id.asc';
      const url = `${this.getBaseUrl()}/${table}?select=*&order=${orderCol}`;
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

  // Push / Upsert full record cleanly (falls back to unique column on 409 ID drift)
  async pushRecord(table, data) {
    if (!this.isEnabled() || !data) return false;
    const conflictCol = table === 'settings' ? 'key' : 'id';
    const url = `${this.getBaseUrl()}/${table}?on_conflict=${encodeURIComponent(conflictCol)}`;
    let result = await this.sendWriteRequest(
      url,
      'POST',
      { Prefer: 'resolution=merge-duplicates,return=minimal' },
      data,
      `Upsert into ${table}`
    );

    const uniqueAlt = UNIQUE_CONFLICT_BY_TABLE[table];
    if (!result.ok && result.status === 409 && uniqueAlt && uniqueAlt !== conflictCol && data[uniqueAlt]) {
      const altPayload = { ...data };
      delete altPayload.id;
      const altUrl = `${this.getBaseUrl()}/${table}?on_conflict=${encodeURIComponent(uniqueAlt)}`;
      result = await this.sendWriteRequest(
        altUrl,
        'POST',
        { Prefer: 'resolution=merge-duplicates,return=minimal' },
        altPayload,
        `Upsert into ${table} (${uniqueAlt})`
      );
    }

    const ok = Boolean(result && result.ok);
    if (ok && _knownRemoteIds[table] && data.id !== undefined) {
      _knownRemoteIds[table].add(String(data.id));
    }
    return ok;
  },

  // Update record: upsert full merged record when available, or PATCH partial fields
  async updateRecord(table, id, data, fullRecord = null) {
    if (!this.isEnabled() || !id) return false;
    if (fullRecord && fullRecord.id !== undefined) {
      return this.pushRecord(table, fullRecord);
    }
    const url = `${this.getBaseUrl()}/${table}?id=eq.${encodeURIComponent(id)}`;
    const result = await this.sendWriteRequest(
      url,
      'PATCH',
      {},
      data,
      `updateRecord in ${table} id=${id}`
    );
    return Boolean(result && result.ok);
  },

  // Delete record by id or extra attributes (e.g. job_code)
  async deleteRecord(table, id, extra = null) {
    if (!this.isEnabled() || !id) return;
    try {
      if (_knownRemoteIds[table]) {
        _knownRemoteIds[table].delete(String(id));
      }
      const url = `${this.getBaseUrl()}/${table}?id=eq.${encodeURIComponent(id)}`;
      const res = await fetch(url, {
        method: 'DELETE',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!res.ok) {
        const errText = await res.text();
        console.warn(`[Supabase] deleteRecord from ${table} id=${id} failed (${res.status}):`, errText.slice(0, 300));
      }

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
      if (_knownRemoteIds[table]) {
        ids.forEach(id => _knownRemoteIds[table].delete(String(id)));
      }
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

  // Supabase Storage bucket setup & binary file sync (survives Render ephemeral redeploys)
  async ensureBucketExists() {
    if (_bucketReady || !this.isEnabled()) return _bucketReady;
    const key = this.getKey();
    if (isPublishableOrAnonKey(key)) return false;

    const bucket = this.getBucket();
    try {
      const res = await fetch(`${this.getStorageBaseUrl()}/bucket`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ id: bucket, name: bucket, public: false }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (res.ok || res.status === 409) {
        _bucketReady = true;
        return true;
      }
      // If bucket already exists or returned 400 duplicate message
      const text = await res.text();
      if (text.toLowerCase().includes('already exists')) {
        _bucketReady = true;
        return true;
      }
      console.warn(`[Supabase Storage] ensureBucket(${bucket}) returned ${res.status}:`, text.slice(0, 200));
    } catch (err) {
      console.warn('[Supabase Storage] ensureBucket notice:', err.message);
    }
    return false;
  },

  async listStorageObjects(prefix = '') {
    if (!this.isEnabled()) return null;
    try {
      const bucket = encodeURIComponent(this.getBucket());
      const res = await fetch(`${this.getStorageBaseUrl()}/object/list/${bucket}`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          prefix: String(prefix || '').replace(/^\/+|\/+$/g, ''),
          limit: 500,
          offset: 0
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      if (!res.ok) return null;
      const rows = await res.json();
      if (!Array.isArray(rows)) return null;
      return new Set(rows.map(r => r && r.name).filter(Boolean));
    } catch {
      return null;
    }
  },

  async uploadStorageFile(objectPath, buffer, contentType = 'application/octet-stream') {
    if (!this.isEnabled() || !objectPath || !buffer) return false;
    const encoded = encodeStoragePath(objectPath);
    if (!encoded) return false;

    await this.ensureBucketExists();
    const bucket = encodeURIComponent(this.getBucket());

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(`${this.getStorageBaseUrl()}/object/${bucket}/${encoded}`, {
          method: 'POST',
          headers: {
            ...this.getAuthHeaders(),
            'Content-Type': contentType,
            'x-upsert': 'true'
          },
          body: buffer,
          signal: AbortSignal.timeout(25000)
        });
        if (res.ok) return true;

        const errText = await res.text();
        console.warn(`[Supabase Storage] Upload ${objectPath} attempt ${attempt} failed (${res.status}):`, errText.slice(0, 220));
        if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
          return false;
        }
      } catch (err) {
        console.warn(`[Supabase Storage] Upload attempt ${attempt} error (${objectPath}):`, err.message);
      }
    }
    return false;
  },

  async downloadStorageFile(objectPath) {
    if (!this.isEnabled() || !objectPath) return null;
    const encoded = encodeStoragePath(objectPath);
    if (!encoded) return null;

    try {
      const bucket = encodeURIComponent(this.getBucket());
      const res = await fetch(`${this.getStorageBaseUrl()}/object/${bucket}/${encoded}`, {
        method: 'GET',
        headers: this.getAuthHeaders(),
        signal: AbortSignal.timeout(20000)
      });
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return {
        buffer: Buffer.from(arr),
        contentType: res.headers.get('content-type') || 'application/octet-stream'
      };
    } catch (err) {
      return null;
    }
  },

  async deleteStorageFile(objectPath) {
    if (!this.isEnabled() || !objectPath) return false;
    const encoded = encodeStoragePath(objectPath);
    if (!encoded) return false;

    try {
      const bucket = encodeURIComponent(this.getBucket());
      const res = await fetch(`${this.getStorageBaseUrl()}/object/${bucket}/${encoded}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders(),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Reconcile one table between Supabase (authoritative cloud) and local JSON store
  async reconcileTable(table, store, uniqueField = null, opts = {}) {
    const remoteRows = await this.fetchTable(table);
    if (!Array.isArray(remoteRows)) return false;

    const isStartup = Boolean(opts.isStartup);
    const localRows = Array.isArray(store[table]) ? store[table] : [];
    const knownSet = _knownRemoteIds[table] || new Set();
    const remoteById = new Map();
    const remoteByUnique = new Map();

    let maxId = 0;
    for (const rRow of remoteRows) {
      const idStr = String(rRow.id);
      remoteById.set(idStr, rRow);
      if (Number(rRow.id) > maxId) maxId = Number(rRow.id);
      if (uniqueField && rRow[uniqueField]) {
        remoteByUnique.set(String(rRow[uniqueField]).trim().toLowerCase(), rRow);
      }
    }

    const mergedMap = new Map();
    for (const rRow of remoteRows) {
      mergedMap.set(String(rRow.id), { ...rRow });
    }

    for (const lRow of localRows) {
      const lIdStr = String(lRow.id);
      const uVal = uniqueField && lRow[uniqueField] ? String(lRow[uniqueField]).trim().toLowerCase() : null;
      const matchedRemote = remoteById.get(lIdStr) || (uVal ? remoteByUnique.get(uVal) : null);

      if (matchedRemote) {
        const localTs = toTimestampMs(lRow);
        const remoteTs = toTimestampMs(matchedRemote);
        // Only push local over remote if local was explicitly modified strictly > 1s after remote
        if (localTs > remoteTs + 1000) {
          const reconciled = { ...matchedRemote, ...lRow, id: matchedRemote.id };
          mergedMap.set(String(matchedRemote.id), reconciled);
          this.trackWrite(this.pushRecord(table, reconciled));
        }
      } else {
        // Local record is not in Supabase:
        // If it was previously synced from remote (knownSet), it was deleted remotely -> drop it locally.
        // If it's a genuinely new offline/startup local row, assign a non-colliding ID and push it to Supabase.
        if (!isStartup && knownSet.has(lIdStr)) {
          continue;
        }
        const localToSync = { ...lRow };
        if (mergedMap.has(String(localToSync.id))) {
          maxId += 1;
          localToSync.id = maxId;
        } else if (Number(localToSync.id) > maxId) {
          maxId = Number(localToSync.id);
        }
        mergedMap.set(String(localToSync.id), localToSync);
        this.trackWrite(this.pushRecord(table, localToSync));
      }
    }

    knownSet.clear();
    for (const rRow of remoteRows) {
      knownSet.add(String(rRow.id));
    }

    store[table] = Array.from(mergedMap.values()).sort((a, b) => Number(a.id) - Number(b.id));
    return true;
  },

  onSyncComplete(fn) {
    if (typeof fn === 'function' && !_onSyncCallbacks.includes(fn)) {
      _onSyncCallbacks.push(fn);
    }
  },

  // Full 6-table synchronization (used at startup and live portal refreshes)
  async syncAllTables(store, persistFn, options = {}) {
    if (!this.isEnabled()) {
      if (options.isStartup) {
        console.log('[Supabase] Supabase credentials not configured; operating in local JSON mode.');
      }
      return false;
    }

    const activeKey = this.getKey();
    if (options.isStartup && isPublishableOrAnonKey(activeKey)) {
      console.warn('[Supabase] Warning: Using a publishable/anon key. Writes/reads may be blocked by RLS; set SUPABASE_SERVICE_ROLE_KEY to your secret key.');
    }

    // Wait for any in-flight local -> Supabase mutations to finish before reading remote state
    await this.flushWrites();

    try {
      if (options.isStartup) {
        console.log('[Supabase] Synchronizing all 6 tables (users, agents, jobs, leads, notifications, settings)...');
      }

      const changed = await Promise.all([
        this.reconcileTable('users', store, 'email', options),
        this.reconcileTable('agents', store, 'username', options),
        this.reconcileTable('jobs', store, 'job_code', options),
        this.reconcileTable('leads', store, null, options),
        this.reconcileTable('notifications', store, null, options)
      ]);

      // Sync Settings key-value map
      const remoteSettings = await this.fetchTable('settings');
      let settingsSynced = false;
      if (Array.isArray(remoteSettings)) {
        if (!store.settings) store.settings = {};
        const remoteKeys = new Set();
        for (const s of remoteSettings) {
          if (s.key && s.value !== undefined) {
            store.settings[s.key] = s.value;
            remoteKeys.add(s.key);
          }
        }
        // Push local-only default keys if missing remotely
        for (const [k, v] of Object.entries(store.settings)) {
          if (!remoteKeys.has(k)) {
            this.trackWrite(this.pushRecord('settings', { key: k, value: v }));
          }
        }
        settingsSynced = true;
      }

      if ((changed.some(Boolean) || settingsSynced) && typeof persistFn === 'function') {
        persistFn();
      }
      _onSyncCallbacks.forEach(fn => {
        try { fn(); } catch {}
      });

      if (options.isStartup) {
        console.log(
          `[Supabase] Startup sync complete: ${store.users.length} users, ${store.agents.length} agents, ` +
          `${store.jobs.length} jobs, ${store.leads.length} leads, ${store.notifications.length} notifications.`
        );
      }
      _lastSyncAt = Date.now();
      return true;
    } catch (err) {
      console.warn('[Supabase] Synchronization notice:', err.message);
      return false;
    }
  },

  async syncOnStartup(store, persistFn) {
    return this.syncAllTables(store, persistFn, { isStartup: true, force: true });
  },

  async ensureFresh(store, persistFn, options = {}) {
    if (!this.isEnabled()) return false;
    const minIntervalMs = typeof options.minIntervalMs === 'number' ? options.minIntervalMs : 10000;
    const force = Boolean(options.force);

    if (!force && Date.now() - _lastSyncAt < minIntervalMs) {
      return true;
    }
    if (_inFlightSync) {
      return _inFlightSync;
    }

    _inFlightSync = this.syncAllTables(store, persistFn, { isStartup: false, force })
      .finally(() => {
        _inFlightSync = null;
      });
    return _inFlightSync;
  },

  resetSyncCacheForTests() {
    _lastSyncAt = 0;
    _inFlightSync = null;
    _bucketReady = false;
    Object.values(_knownRemoteIds).forEach(s => s.clear());
  }
};

module.exports = supabaseService;
