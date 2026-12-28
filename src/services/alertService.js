const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const documentService = require('./documentService');

const REQUEST_TIMEOUT_MS = 15000;
const MAX_EMAIL_ATTACHMENT_BYTES = 18 * 1024 * 1024;
const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

const DC_ENDPOINTS = {
  in: { accounts: 'https://accounts.zoho.in', mail: 'https://mail.zoho.in' },
  com: { accounts: 'https://accounts.zoho.com', mail: 'https://mail.zoho.com' },
  eu: { accounts: 'https://accounts.zoho.eu', mail: 'https://mail.zoho.eu' },
  au: { accounts: 'https://accounts.zoho.com.au', mail: 'https://mail.zoho.com.au' },
  'com.au': { accounts: 'https://accounts.zoho.com.au', mail: 'https://mail.zoho.com.au' },
  jp: { accounts: 'https://accounts.zoho.jp', mail: 'https://mail.zoho.jp' }
};

let _cachedToken = null;
let _tokenExpiresAt = 0;
let _tokenAuthSig = '';
let _cachedAccount = null;

function isValidEmail(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val || '').trim());
}

function dedupeEmails(list = []) {
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const email = String(raw || '').trim();
    if (!isValidEmail(email)) continue;
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(email);
  }
  return out;
}

function getZohoCfg() {
  return (env.alerts && env.alerts.zoho) ? env.alerts.zoho : {};
}

function getDcEndpoints(dc = 'in') {
  return DC_ENDPOINTS[String(dc || 'in').toLowerCase()] || DC_ENDPOINTS.in;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function cleanText(val, fallback = '-') {
  const cleaned = String(val || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned || fallback;
}

function resolveBaseUrl(req = null) {
  if (req && typeof req.get === 'function') {
    const host = req.get('host');
    if (host && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) {
      const proto = (req.secure || req.headers['x-forwarded-proto'] === 'https') ? 'https' : (req.protocol || 'https');
      return `${proto}://${host}`;
    }
  }
  const configured = String(env.appUrl || '').replace(/\/+$/, '');
  if (configured && !/localhost|127\.0\.0\.1/i.test(configured)) {
    return configured;
  }
  return configured || 'https://ngglobalmp.in';
}

function toAbsoluteUrl(relOrAbs, baseUrl) {
  if (!relOrAbs) return null;
  const trimmed = String(relOrAbs).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const cleanBase = String(baseUrl || 'https://ngglobalmp.in').replace(/\/+$/, '');
  return `${cleanBase}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

function getChannelStatus() {
  const zoho = getZohoCfg();
  const adminEmails = dedupeEmails(zoho.adminEmails || []);
  const enabled = Boolean(zoho.clientId && zoho.clientSecret && zoho.refreshToken && adminEmails.length > 0);
  return {
    zoho: {
      enabled,
      dc: zoho.dc || 'in',
      accountId: zoho.accountId || '',
      fromEmail: zoho.fromEmail || '',
      adminEmails,
      notifyAgents: true
    }
  };
}

function buildEmailAlertContent({
  eventType = 'upload',
  agent = {},
  candidate = {},
  uploadedFiles = [],
  pdfUrl = null,
  baseUrl = 'https://ngglobalmp.in',
  backoutReason = ''
}) {
  const agencyName = cleanText(agent.agency_name || agent.name || 'Partner Agency');
  const candId = candidate.id ? `#NG-${candidate.id}` : '#NG-NEW';
  const candName = cleanText(candidate.full_name || 'Candidate');
  const candPhone = cleanText(candidate.phone || 'N/A');
  const jobLabel = cleanText([candidate.job_code, candidate.job_title || candidate.trade].filter(Boolean).join(' '));
  const destination = cleanText(candidate.destination || 'Overseas');
  const totalDocs = Array.isArray(candidate.documents) ? candidate.documents.length : (uploadedFiles ? uploadedFiles.length : 0);
  const newCount = Array.isArray(uploadedFiles) ? uploadedFiles.length : 0;

  const fallbackFilePath = (!pdfUrl && Array.isArray(uploadedFiles) && uploadedFiles[0] && uploadedFiles[0].path)
    ? uploadedFiles[0].path
    : null;
  const directPdfLink = toAbsoluteUrl(pdfUrl || candidate.merged_dossier_pdf || fallbackFilePath, baseUrl);
  const crmLink = candidate.id ? toAbsoluteUrl(`/admin/leads/${candidate.id}`, baseUrl) : toAbsoluteUrl('/admin/leads', baseUrl);
  const agentDetailLink = candidate.id ? toAbsoluteUrl(`/agent/candidates/${candidate.id}`, baseUrl) : toAbsoluteUrl('/agent/dashboard', baseUrl);

  let eventLabel = 'Portal Update';
  if (eventType === 'createCandidate') {
    eventLabel = newCount > 0 ? `New Candidate + ${newCount} File(s)` : 'New Candidate Intake';
  } else if (eventType === 'uploadCandidateDocuments') {
    eventLabel = `Documents Uploaded (${newCount} new)`;
  } else if (eventType === 'mergeCandidateDocuments') {
    eventLabel = 'Master Dossier PDF Compiled';
  } else if (eventType === 'backout') {
    eventLabel = 'URGENT CANDIDATE BACKOUT';
  } else if (eventType === 'test') {
    eventLabel = 'Zoho Mail API Diagnostic Test';
  }

  const uploadedNames = Array.isArray(uploadedFiles) && uploadedFiles.length > 0
    ? uploadedFiles.map(f => cleanText(f.label || f.originalName || f.filename)).filter(Boolean).join(', ')
    : '';

  const adminSubject = eventType === 'backout'
    ? `[URGENT BACKOUT] ${candId} ${candName} — ${agencyName}`
    : eventType === 'test'
      ? '[NG Global] Zoho Mail Automated Alert System Test'
      : `[Agent Update] ${candId} ${candName} (${eventLabel}) — ${agencyName}`;

  const agentSubject = eventType === 'backout'
    ? `[Confirmation] Backout Recorded: ${candId} ${candName} — NG Global`
    : `[Receipt] Candidate Update Submitted: ${candId} ${candName} — NG Global`;

  const buildBodyHtml = ({ forAgent = false }) => {
    const headerBg = eventType === 'backout' ? '#991B1B' : '#0F172A';
    const headerTitle = forAgent
      ? 'NG Global Manpower Services — Partner Submission Confirmation'
      : 'NG Global Manpower Services — Partner Agent Alert';
    const actionLink = forAgent ? agentDetailLink : crmLink;
    const actionLabel = forAgent ? 'Open in Agent Portal' : 'Open Candidate in HR Portal';

    return `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; max-width: 620px; margin: 0 auto; line-height: 1.55;">
        <div style="background: ${headerBg}; color: #FFFFFF; padding: 16px 20px; border-radius: 10px 10px 0 0;">
          <strong style="font-size: 15px; display: block;">${escapeHtml(headerTitle)}</strong>
          <span style="font-size: 12px; color: #CBD5E1;">${escapeHtml(eventLabel)} &bull; ${escapeHtml(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))} IST</span>
        </div>
        <div style="border: 1px solid #E2E8F0; border-top: none; padding: 20px; border-radius: 0 0 10px 10px; background: #F8FAFC;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px;">
            <tr><td style="padding: 6px 0; color: #475569; width: 145px;"><strong>Partner Agency</strong></td><td style="padding: 6px 0;">${escapeHtml(agencyName)}${agent.email ? ` (${escapeHtml(agent.email)})` : ''}</td></tr>
            <tr><td style="padding: 6px 0; color: #475569;"><strong>Candidate</strong></td><td style="padding: 6px 0;"><strong>${escapeHtml(candId)}</strong> ${escapeHtml(candName)} (${escapeHtml(candPhone)})</td></tr>
            <tr><td style="padding: 6px 0; color: #475569;"><strong>Job / Corridor</strong></td><td style="padding: 6px 0;">${escapeHtml(jobLabel)} &rarr; ${escapeHtml(destination)}</td></tr>
            <tr><td style="padding: 6px 0; color: #475569;"><strong>Document Vault</strong></td><td style="padding: 6px 0;">${totalDocs} total file(s)${uploadedNames ? ` &bull; Latest: ${escapeHtml(uploadedNames)}` : ''}</td></tr>
            ${eventType === 'backout'
              ? `<tr><td style="padding: 6px 0; color: #B91C1C;"><strong>Backout Reason</strong></td><td style="padding: 6px 0; color: #B91C1C; font-weight: 700;">${escapeHtml(backoutReason || candidate.backout_reason || 'Candidate backed out')}</td></tr>`
              : ''}
          </table>
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <a href="${escapeHtml(actionLink)}" style="display: inline-block; background: #1D4ED8; color: #FFFFFF; padding: 10px 16px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 13px; margin-right: 8px;">${escapeHtml(actionLabel)}</a>
            ${eventType !== 'backout' && directPdfLink
              ? `<a href="${escapeHtml(directPdfLink)}" style="display: inline-block; background: #059669; color: #FFFFFF; padding: 10px 16px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 13px;">Download Master PDF</a>`
              : ''}
          </div>
          ${forAgent
            ? `<p style="margin: 14px 0 0; font-size: 12px; color: #64748B;">This is an automated confirmation copy sent to your registered partner agency email. NG Global HR has been notified.</p>`
            : `<p style="margin: 14px 0 0; font-size: 12px; color: #64748B;">Automated Zoho Mail notification from NG Global Portal (delivered via HTTPS API).</p>`}
        </div>
      </div>
    `.trim();
  };

  return {
    adminSubject,
    agentSubject,
    adminHtml: buildBodyHtml({ forAgent: false }),
    agentHtml: buildBodyHtml({ forAgent: true }),
    directPdfLink
  };
}

async function resolveAttachment({ pdfUrl = null, uploadedFiles = [] }) {
  const candidates = [];
  if (pdfUrl) {
    candidates.push({ url: pdfUrl, mime: 'application/pdf' });
  }
  if (Array.isArray(uploadedFiles)) {
    for (const f of uploadedFiles) {
      if (f && (f.absolutePath || f.path)) {
        candidates.push({
          absolutePath: f.absolutePath || null,
          url: f.path || null,
          filename: f.filename || f.originalName || null,
          mime: f.mime || 'application/octet-stream'
        });
        break;
      }
    }
  }

  for (const item of candidates) {
    try {
      let absPath = item.absolutePath && fs.existsSync(item.absolutePath) ? item.absolutePath : null;
      if (!absPath && item.url) {
        absPath = await documentService.ensureLocalUploadFile(item.url);
      }
      if (absPath && fs.existsSync(absPath)) {
        const buffer = fs.readFileSync(absPath);
        if (buffer.length > 0 && buffer.length <= MAX_EMAIL_ATTACHMENT_BYTES) {
          return {
            filename: item.filename || path.basename(absPath),
            mime: item.mime || 'application/pdf',
            buffer
          };
        }
      }
    } catch {
      // Fall back cleanly to email without attachment
    }
  }
  return null;
}

async function getAccessToken(forceRefresh = false) {
  const zoho = getZohoCfg();
  if (!zoho.clientId || !zoho.clientSecret || !zoho.refreshToken) {
    return null;
  }

  const sig = `${zoho.dc}:${zoho.clientId}:${zoho.refreshToken.slice(-8)}`;
  if (!forceRefresh && _cachedToken && _tokenAuthSig === sig && Date.now() < _tokenExpiresAt - TOKEN_REFRESH_BUFFER_MS) {
    return _cachedToken;
  }

  const { accounts } = getDcEndpoints(zoho.dc);
  const params = new URLSearchParams({
    refresh_token: zoho.refreshToken,
    client_id: zoho.clientId,
    client_secret: zoho.clientSecret,
    grant_type: 'refresh_token'
  });

  const res = await fetch(`${accounts}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json || !json.access_token) {
    const errMsg = (json && (json.error_description || json.error)) || `HTTP ${res.status}`;
    throw new Error(`Zoho OAuth token refresh failed: ${errMsg}`);
  }

  _cachedToken = json.access_token;
  _tokenExpiresAt = Date.now() + ((Number(json.expires_in) || 3600) * 1000);
  _tokenAuthSig = sig;
  return _cachedToken;
}

async function resolveAccountInfo(accessToken) {
  const zoho = getZohoCfg();
  if (_cachedAccount && _cachedAccount.accountId && (!zoho.accountId || _cachedAccount.accountId === zoho.accountId)) {
    return _cachedAccount;
  }

  const { mail } = getDcEndpoints(zoho.dc);
  let accountId = '';
  let primaryEmail = '';
  const desiredFromLower = isValidEmail(zoho.fromEmail) ? zoho.fromEmail.toLowerCase() : '';

  try {
    const res = await fetch(`${mail}/api/accounts`, {
      method: 'GET',
      headers: { Authorization: `Zoho-oauthtoken ${accessToken}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (res.ok) {
      const json = await res.json();
      const accounts = Array.isArray(json && json.data) ? json.data : [];
      const chosen = accounts.find(a => desiredFromLower && (
          String(a.primaryEmailAddress || '').toLowerCase() === desiredFromLower ||
          (Array.isArray(a.emailAddress) && a.emailAddress.some(e => String(e && e.mailId || '').toLowerCase() === desiredFromLower)) ||
          (Array.isArray(a.sendMailDetails) && a.sendMailDetails.some(s => String(s && s.fromAddress || '').toLowerCase() === desiredFromLower))
        ))
        || accounts.find(a => zoho.accountId && String(a.accountId) === String(zoho.accountId))
        || accounts.find(a => a && a.isDefaultAccount)
        || accounts[0];
      if (chosen) {
        accountId = String(chosen.accountId || '');
        if (isValidEmail(chosen.primaryEmailAddress)) {
          primaryEmail = chosen.primaryEmailAddress;
        }
      }
    }
  } catch (err) {
    console.warn('[Alerts:Zoho] Account lookup note:', err.message);
  }

  if (!accountId && zoho.accountId) {
    accountId = zoho.accountId;
  }
  if (!accountId) {
    throw new Error('Could not resolve Zoho Mail accountId. Set ZOHO_ACCOUNT_ID in environment variables.');
  }

  _cachedAccount = { accountId, primaryEmail };
  return _cachedAccount;
}

async function uploadZohoAttachment(accessToken, accountId, mailOrigin, attachment) {
  if (!attachment || !attachment.buffer) return null;
  try {
    const form = new FormData();
    form.append(
      'attach',
      new Blob([attachment.buffer], { type: attachment.mime || 'application/pdf' }),
      attachment.filename || 'Master_Dossier.pdf'
    );

    const res = await fetch(`${mailOrigin}/api/accounts/${encodeURIComponent(accountId)}/messages/attachments?uploadType=multipart`, {
      method: 'POST',
      headers: { Authorization: `Zoho-oauthtoken ${accessToken}` },
      body: form,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    const json = await res.json().catch(() => null);
    const uploaded = Array.isArray(json && json.data) ? json.data[0] : (json && json.data);
    if (!res.ok || !uploaded || !uploaded.storeName) {
      console.warn(`[Alerts:Zoho] Attachment upload skipped (${res.status}):`, JSON.stringify(json || {}).slice(0, 220));
      return null;
    }

    return {
      storeName: uploaded.storeName,
      name: uploaded.attachmentName || attachment.filename || 'Master_Dossier.pdf',
      path: uploaded.attachmentPath
    };
  } catch (err) {
    console.warn('[Alerts:Zoho] Attachment upload error:', err.message);
    return null;
  }
}

async function sendSingleZohoMessage({
  accessToken,
  accountId,
  mailOrigin,
  fromAddress,
  fallbackFromAddress,
  toAddress,
  subject,
  html,
  attachments = null
}) {
  const sendWith = async (sender, token) => {
    const payload = {
      fromAddress: sender,
      toAddress,
      subject,
      content: html,
      mailFormat: 'html'
    };
    if (Array.isArray(attachments) && attachments.length > 0) {
      payload.attachments = attachments;
    }

    const res = await fetch(`${mailOrigin}/api/accounts/${encodeURIComponent(accountId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  };

  let activeToken = accessToken;
  let result = await sendWith(fromAddress, activeToken);

  if (!result.ok && result.status === 401) {
    activeToken = await getAccessToken(true);
    result = await sendWith(fromAddress, activeToken);
  }

  // If custom ZOHO_FROM_EMAIL is not yet a verified alias, fall back to primary mailbox address
  if (!result.ok && fallbackFromAddress && fromAddress.toLowerCase() !== fallbackFromAddress.toLowerCase()) {
    console.warn(`[Alerts:Zoho] Sender "${fromAddress}" rejected (${result.status}); retrying with verified "${fallbackFromAddress}".`);
    result = await sendWith(fallbackFromAddress, activeToken);
  }

  if (!result.ok) {
    throw new Error(`Zoho send failed (${result.status}): ${result.text.slice(0, 220)}`);
  }
  return result;
}

async function dispatchAgentAlert(payload = {}) {
  const status = getChannelStatus();
  if (!status.zoho.enabled) {
    return [];
  }

  const zoho = getZohoCfg();
  const { mail: mailOrigin } = getDcEndpoints(zoho.dc);

  try {
    const accessToken = await getAccessToken();
    if (!accessToken) return [];

    const accountInfo = await resolveAccountInfo(accessToken);
    const primaryFrom = accountInfo.primaryEmail || zoho.fromEmail || 'alerts@ngglobalmp.in';
    const preferredFrom = isValidEmail(zoho.fromEmail) ? zoho.fromEmail : primaryFrom;

    const content = buildEmailAlertContent(payload);
    const attachment = (payload.eventType !== 'backout' && payload.eventType !== 'test')
      ? await resolveAttachment({
          pdfUrl: payload.pdfUrl || (payload.candidate && payload.candidate.merged_dossier_pdf),
          uploadedFiles: payload.uploadedFiles
        })
      : null;

    const zohoAttachment = attachment
      ? await uploadZohoAttachment(accessToken, accountInfo.accountId, mailOrigin, attachment)
      : null;
    const attachmentList = zohoAttachment ? [zohoAttachment] : null;

    const adminRecipients = dedupeEmails(zoho.adminEmails || []);
    const agentEmailRaw = payload.agent && isValidEmail(payload.agent.email) ? payload.agent.email.trim() : null;
    const adminLower = new Set(adminRecipients.map(e => e.toLowerCase()));
    const partnerRecipient = (agentEmailRaw && !adminLower.has(agentEmailRaw.toLowerCase())) ? agentEmailRaw : null;

    const jobs = [];
    if (adminRecipients.length > 0) {
      jobs.push(
        sendSingleZohoMessage({
          accessToken,
          accountId: accountInfo.accountId,
          mailOrigin,
          fromAddress: preferredFrom,
          fallbackFromAddress: primaryFrom,
          toAddress: adminRecipients.join(','),
          subject: content.adminSubject,
          html: content.adminHtml,
          attachments: attachmentList
        }).then(() => ({ target: 'admin', ok: true, recipients: adminRecipients }))
          .catch(err => ({ target: 'admin', ok: false, recipients: adminRecipients, error: err.message }))
      );
    }

    if (partnerRecipient) {
      jobs.push(
        sendSingleZohoMessage({
          accessToken,
          accountId: accountInfo.accountId,
          mailOrigin,
          fromAddress: preferredFrom,
          fallbackFromAddress: primaryFrom,
          toAddress: partnerRecipient,
          subject: content.agentSubject,
          html: content.agentHtml,
          attachments: attachmentList
        }).then(() => ({ target: 'agent', ok: true, recipients: [partnerRecipient] }))
          .catch(err => ({ target: 'agent', ok: false, recipients: [partnerRecipient], error: err.message }))
      );
    }

    const results = await Promise.all(jobs);
    results.forEach(r => {
      if (!r.ok) {
        console.warn(`[Alerts:Zoho] Delivery to ${r.target} (${r.recipients.join(',')}) failed:`, r.error);
      }
    });
    return results;
  } catch (err) {
    console.warn('[Alerts:Zoho] Dispatch error:', err.message);
    return [{ target: 'zoho_mail', ok: false, error: err.message }];
  }
}

function buildB2bEmployerEmailContent({
  lead = {},
  employer = {},
  uploadedDoc = null,
  baseUrl = 'https://ngglobalmp.in'
}) {
  const refId = lead.id ? `#NG-B2B-${lead.id}` : '#NG-B2B-NEW';
  const company = cleanText(employer.company_name || lead.full_name || 'International Employer');
  const contactName = cleanText(employer.contact_name || lead.current_designation || 'Authorized Contact');
  const partnerType = cleanText(employer.partner_type || 'Direct International Employer');
  const country = cleanText(employer.country || lead.destination || 'International');
  const city = cleanText(employer.city || lead.city || '');
  const headcount = cleanText(employer.headcount || lead.expected_salary || 'Multiple Roles');
  const timeline = cleanText(employer.timeline || lead.experience || 'Flexible');
  const trades = cleanText(employer.trades_required || lead.trade || 'Skilled Workforce');
  const email = cleanText(employer.email || lead.email || '');
  const phone = cleanText(employer.phone || lead.phone || '');
  const website = cleanText(employer.website_url || lead.linkedin_url || '', '');
  const notes = cleanText(employer.requirements_notes || '', 'No additional notes provided');
  const crmLink = lead.id ? toAbsoluteUrl(`/admin/leads/${lead.id}`, baseUrl) : toAbsoluteUrl('/admin/leads?lead_type=b2b_employer', baseUrl);
  const docLink = uploadedDoc && uploadedDoc.path ? toAbsoluteUrl(uploadedDoc.path, baseUrl) : null;

  const adminSubject = `[B2B Mandate ${refId}] ${company} (${country}) — ${headcount}`;
  const employerSubject = `Confirmation ${refId}: B2B Workforce Request Received — NG Global Manpower Services`;

  const renderHtml = ({ forEmployer = false }) => `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; max-width: 640px; margin: 0 auto; line-height: 1.55;">
      <div style="background: #0F2942; color: #FFFFFF; padding: 18px 22px; border-radius: 10px 10px 0 0;">
        <strong style="font-size: 15px; display: block;">${escapeHtml(forEmployer ? 'NG Global Manpower Services — B2B Collaboration Receipt' : 'NG Global Manpower Services — New B2B Employer Mandate')}</strong>
        <span style="font-size: 12px; color: #CBD5E1;">Ref: ${escapeHtml(refId)} &bull; ${escapeHtml(partnerType)} &bull; ${escapeHtml(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))} IST</span>
      </div>
      <div style="border: 1px solid #E2E8F0; border-top: none; padding: 20px; border-radius: 0 0 10px 10px; background: #F8FAFC;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 16px;">
          <tr><td style="padding: 6px 0; color: #475569; width: 155px;"><strong>Company / Agency</strong></td><td style="padding: 6px 0;"><strong>${escapeHtml(company)}</strong>${website ? ` (<a href="${escapeHtml(website)}" style="color: #1D4ED8;">Website</a>)` : ''}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;"><strong>Contact Person</strong></td><td style="padding: 6px 0;">${escapeHtml(contactName)}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;"><strong>Email &amp; Phone</strong></td><td style="padding: 6px 0;">${escapeHtml(email)} &bull; ${escapeHtml(phone)}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;"><strong>Market / Location</strong></td><td style="padding: 6px 0;">${escapeHtml(country)}${city ? ` (${escapeHtml(city)})` : ''}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;"><strong>Headcount &amp; SLA</strong></td><td style="padding: 6px 0;">${escapeHtml(headcount)} &bull; ${escapeHtml(timeline)}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;"><strong>Required Trades</strong></td><td style="padding: 6px 0;">${escapeHtml(trades)}</td></tr>
          <tr><td style="padding: 6px 0; color: #475569;"><strong>Mandate Notes</strong></td><td style="padding: 6px 0;">${escapeHtml(notes)}</td></tr>
          ${uploadedDoc ? `<tr><td style="padding: 6px 0; color: #475569;"><strong>Attached Brief</strong></td><td style="padding: 6px 0;">${escapeHtml(uploadedDoc.originalName || uploadedDoc.filename)}</td></tr>` : ''}
        </table>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          ${forEmployer
            ? `<a href="${escapeHtml(toAbsoluteUrl('/employers', baseUrl))}" style="display: inline-block; background: #1D4ED8; color: #FFFFFF; padding: 10px 16px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 13px;">Visit B2B Employers Desk</a>`
            : `<a href="${escapeHtml(crmLink)}" style="display: inline-block; background: #1D4ED8; color: #FFFFFF; padding: 10px 16px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 13px; margin-right: 8px;">Open B2B Mandate in HR Portal</a>`}
          ${docLink ? `<a href="${escapeHtml(docLink)}" style="display: inline-block; background: #059669; color: #FFFFFF; padding: 10px 16px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 13px;">Download Demand Document</a>` : ''}
        </div>
        ${forEmployer
          ? `<p style="margin: 14px 0 0; font-size: 12px; color: #64748B;">Thank you for contacting NG Global Manpower Services. Our B2B mobilization director will review your requirement and respond within 24 business hours. Official desks: +91 89289 39343 / +91 80800 25670 &bull; hr@ngglobalmp.in</p>`
          : `<p style="margin: 14px 0 0; font-size: 12px; color: #64748B;">Automated B2B Lead Alert from ngglobalmp.in/employers delivered via Zoho Mail API.</p>`}
      </div>
    </div>
  `.trim();

  return {
    adminSubject,
    employerSubject,
    adminHtml: renderHtml({ forEmployer: false }),
    employerHtml: renderHtml({ forEmployer: true })
  };
}

async function dispatchB2bEmployerAlert(payload = {}) {
  const status = getChannelStatus();
  if (!status.zoho.enabled) {
    return [];
  }

  const zoho = getZohoCfg();
  const { mail: mailOrigin } = getDcEndpoints(zoho.dc);

  try {
    const accessToken = await getAccessToken();
    if (!accessToken) return [];

    const accountInfo = await resolveAccountInfo(accessToken);
    const primaryFrom = accountInfo.primaryEmail || zoho.fromEmail || 'alerts@ngglobalmp.in';
    const preferredFrom = isValidEmail(zoho.fromEmail) ? zoho.fromEmail : primaryFrom;

    const content = buildB2bEmployerEmailContent(payload);
    const uploadedDoc = payload.uploadedDoc || null;
    const attachment = uploadedDoc
      ? await resolveAttachment({ uploadedFiles: [uploadedDoc] })
      : null;

    const zohoAttachment = attachment
      ? await uploadZohoAttachment(accessToken, accountInfo.accountId, mailOrigin, attachment)
      : null;
    const attachmentList = zohoAttachment ? [zohoAttachment] : null;

    const adminRecipients = dedupeEmails(zoho.adminEmails || []);
    const employerEmailRaw = payload.employer && isValidEmail(payload.employer.email) ? payload.employer.email.trim() : null;
    const adminLower = new Set(adminRecipients.map(e => e.toLowerCase()));
    const employerRecipient = (employerEmailRaw && !adminLower.has(employerEmailRaw.toLowerCase())) ? employerEmailRaw : null;

    const jobs = [];
    if (adminRecipients.length > 0) {
      jobs.push(
        sendSingleZohoMessage({
          accessToken,
          accountId: accountInfo.accountId,
          mailOrigin,
          fromAddress: preferredFrom,
          fallbackFromAddress: primaryFrom,
          toAddress: adminRecipients.join(','),
          subject: content.adminSubject,
          html: content.adminHtml,
          attachments: attachmentList
        }).then(() => ({ target: 'admin', ok: true, recipients: adminRecipients }))
          .catch(err => ({ target: 'admin', ok: false, recipients: adminRecipients, error: err.message }))
      );
    }

    if (employerRecipient) {
      jobs.push(
        sendSingleZohoMessage({
          accessToken,
          accountId: accountInfo.accountId,
          mailOrigin,
          fromAddress: preferredFrom,
          fallbackFromAddress: primaryFrom,
          toAddress: employerRecipient,
          subject: content.employerSubject,
          html: content.employerHtml
        }).then(() => ({ target: 'employer', ok: true, recipients: [employerRecipient] }))
          .catch(err => ({ target: 'employer', ok: false, recipients: [employerRecipient], error: err.message }))
      );
    }

    return await Promise.all(jobs);
  } catch (err) {
    console.warn('[Alerts:Zoho] B2B employer alert error:', err.message);
    return [{ target: 'zoho_mail', ok: false, error: err.message }];
  }
}

async function sendTestAlert(baseUrl = 'https://ngglobalmp.in') {
  return dispatchAgentAlert({
    eventType: 'test',
    agent: { agency_name: 'HR Portal Diagnostic' },
    candidate: {
      id: 0,
      full_name: 'Test Candidate Check',
      phone: '+91 89289 39343',
      job_code: 'NG-TEST-001',
      job_title: 'Zoho Mail API Verification',
      destination: 'All Corridors',
      documents: []
    },
    pdfUrl: `${String(baseUrl).replace(/\/+$/, '')}/admin/dashboard`,
    baseUrl
  });
}

function resetAlertServiceForTests() {
  _cachedToken = null;
  _tokenExpiresAt = 0;
  _tokenAuthSig = '';
  _cachedAccount = null;
}

module.exports = {
  getChannelStatus,
  resolveBaseUrl,
  buildEmailAlertContent,
  buildB2bEmployerEmailContent,
  dispatchAgentAlert,
  dispatchB2bEmployerAlert,
  sendTestAlert,
  resetAlertServiceForTests
};
