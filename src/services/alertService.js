const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const env = require('../config/env');
const documentService = require('./documentService');

const REQUEST_TIMEOUT_MS = 15000;
const MAX_GMAIL_ATTACHMENT_BYTES = 18 * 1024 * 1024;
const MAX_TELEGRAM_FILE_BYTES = 45 * 1024 * 1024;
const GRAPH_API_VERSION = 'v22.0';

let _mailTransporter = null;
let _mailAuthSig = '';

function maskValue(val, visibleEnd = 4) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= visibleEnd) return '*'.repeat(s.length);
  return `${'*'.repeat(Math.max(4, s.length - visibleEnd))}${s.slice(-visibleEnd)}`;
}

function cleanTemplateParam(val, fallback = '-') {
  const cleaned = String(val || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return (cleaned || fallback).slice(0, 900);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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
  const wa = env.alerts && env.alerts.whatsapp ? env.alerts.whatsapp : {};
  const tg = env.alerts && env.alerts.telegram ? env.alerts.telegram : {};
  const gm = env.alerts && env.alerts.gmail ? env.alerts.gmail : {};

  return {
    whatsapp: {
      enabled: Boolean(wa.phoneNumberId && wa.accessToken && wa.to),
      phoneNumberId: wa.phoneNumberId || '',
      maskedTo: wa.to ? `+${maskValue(wa.to, 4)}` : '',
      templateName: wa.templateName || ''
    },
    telegram: {
      enabled: Boolean(tg.botToken && tg.chatId),
      maskedChat: tg.chatId ? maskValue(tg.chatId, 4) : ''
    },
    gmail: {
      enabled: Boolean(gm.user && gm.appPassword && gm.to),
      from: gm.user || '',
      to: gm.to || ''
    }
  };
}

function buildAlertContent({
  eventType = 'upload',
  agent = {},
  candidate = {},
  uploadedFiles = [],
  pdfUrl = null,
  baseUrl = 'https://ngglobalmp.in',
  backoutReason = ''
}) {
  const agencyName = cleanTemplateParam(agent.agency_name || agent.name || 'Partner Agency');
  const candId = candidate.id ? `#NG-${candidate.id}` : '#NG-NEW';
  const candName = cleanTemplateParam(candidate.full_name || 'Candidate');
  const candPhone = cleanTemplateParam(candidate.phone || 'N/A');
  const jobLabel = cleanTemplateParam(
    [candidate.job_code, candidate.job_title || candidate.trade].filter(Boolean).join(' ')
  );
  const destination = cleanTemplateParam(candidate.destination || 'Overseas');
  const totalDocs = Array.isArray(candidate.documents) ? candidate.documents.length : (uploadedFiles ? uploadedFiles.length : 0);
  const newCount = Array.isArray(uploadedFiles) ? uploadedFiles.length : 0;

  const fallbackFilePath = (!pdfUrl && Array.isArray(uploadedFiles) && uploadedFiles[0] && uploadedFiles[0].path)
    ? uploadedFiles[0].path
    : null;
  const directLink = toAbsoluteUrl(pdfUrl || candidate.merged_dossier_pdf || fallbackFilePath, baseUrl);

  let eventLabel = 'Portal Update';
  let headerLine = `📄 *AGENT UPLOAD:* ${agencyName}`;
  if (eventType === 'createCandidate') {
    eventLabel = newCount > 0 ? `New Candidate + ${newCount} file(s)` : 'New Candidate Intake';
    headerLine = `📄 *AGENT UPLOAD:* ${agencyName} (${eventLabel})`;
  } else if (eventType === 'uploadCandidateDocuments') {
    eventLabel = `Docs Uploaded (${newCount} new)`;
    headerLine = `📄 *AGENT UPLOAD:* ${agencyName} (${eventLabel})`;
  } else if (eventType === 'mergeCandidateDocuments') {
    eventLabel = 'Master PDF Compiled';
    headerLine = `📑 *AGENT DOSSIER:* ${agencyName} (${eventLabel})`;
  } else if (eventType === 'backout') {
    eventLabel = 'URGENT BACKOUT';
    headerLine = `🚨 *URGENT BACKOUT:* ${agencyName}`;
  } else if (eventType === 'test') {
    eventLabel = 'System Diagnostic Test';
    headerLine = `✅ *NG GLOBAL ALERT TEST:* Multi-Channel Integration Active`;
  }

  const candidateLine = `👤 *Candidate:* ${candId} ${candName} (${candPhone})`;
  const jobLine = eventType === 'backout'
    ? `💼 *Job:* ${jobLabel} → ${destination}`
    : `💼 *Job:* ${jobLabel} → ${destination} | *Docs:* ${totalDocs} file(s)`;
  const fourthLine = eventType === 'backout'
    ? `⚠️ *Reason:* ${cleanTemplateParam(backoutReason || candidate.backout_reason || 'Candidate backed out')}`
    : (directLink ? `📑 *Master PDF:* ${directLink}` : '📑 *Master PDF:* Not compiled yet');

  const text = [headerLine, candidateLine, jobLine, fourthLine].join('\n');
  const plainText = text.replace(/\*/g, '');

  const subject = eventType === 'backout'
    ? `[URGENT BACKOUT] ${candId} ${candName} (${agencyName})`
    : eventType === 'test'
      ? '[NG Global] Automated Agent Alert System Test'
      : `[Agent Upload] ${candId} ${candName} — ${jobLabel} (${agencyName})`;

  const html = `
    <div style="font-family: Arial, sans-serif; color: #0F172A; max-width: 600px; line-height: 1.55;">
      <div style="background: #0F172A; color: #FFFFFF; padding: 14px 18px; border-radius: 10px 10px 0 0;">
        <strong style="font-size: 15px;">NG Global Manpower — Automated Partner Alert</strong>
      </div>
      <div style="border: 1px solid #E2E8F0; border-top: none; padding: 18px; border-radius: 0 0 10px 10px; background: #F8FAFC;">
        <p style="margin: 0 0 8px;"><strong>Event:</strong> ${escapeHtml(agencyName)} (${escapeHtml(eventLabel)})</p>
        <p style="margin: 0 0 8px;"><strong>Candidate:</strong> ${escapeHtml(candId)} ${escapeHtml(candName)} (${escapeHtml(candPhone)})</p>
        <p style="margin: 0 0 12px;"><strong>Job &amp; Vault:</strong> ${escapeHtml(jobLabel)} &rarr; ${escapeHtml(destination)} &bull; ${totalDocs} file(s)</p>
        ${eventType === 'backout'
          ? `<p style="margin: 0; color: #B91C1C;"><strong>Reason:</strong> ${escapeHtml(backoutReason || candidate.backout_reason || 'Candidate backed out')}</p>`
          : (directLink
            ? `<p style="margin: 0;"><a href="${escapeHtml(directLink)}" style="display: inline-block; background: #1D4ED8; color: #FFFFFF; padding: 10px 16px; border-radius: 8px; text-decoration: none; font-weight: 700;">Open Master PDF Dossier</a></p>`
            : `<p style="margin: 0; color: #64748B;">No Master Dossier PDF compiled yet.</p>`)
        }
      </div>
    </div>
  `.trim();

  const templateParams = [
    cleanTemplateParam(`${agencyName} (${eventLabel})`),
    cleanTemplateParam(`${candId} ${candName} (${candPhone})`),
    cleanTemplateParam(`${jobLabel} -> ${destination} | Docs: ${totalDocs}`),
    cleanTemplateParam(
      eventType === 'backout'
        ? (backoutReason || candidate.backout_reason || 'Candidate backed out')
        : (directLink || 'No PDF compiled yet')
    )
  ];

  return { text, plainText, subject, html, templateParams, directLink };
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
        if (buffer.length > 0) {
          return {
            filename: item.filename || path.basename(absPath),
            mime: item.mime || 'application/pdf',
            buffer
          };
        }
      }
    } catch {
      // Fall back cleanly to text/link-only alert
    }
  }
  return null;
}

async function sendWhatsAppCloud(content) {
  const wa = env.alerts && env.alerts.whatsapp ? env.alerts.whatsapp : {};
  if (!wa.phoneNumberId || !wa.accessToken || !wa.to) {
    return { channel: 'whatsapp', ok: false, skipped: true, reason: 'Not configured' };
  }

  const endpoint = `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(wa.phoneNumberId)}/messages`;
  let payload;

  if (wa.templateName) {
    const templateObj = {
      name: wa.templateName,
      language: { code: wa.templateLang || 'en' }
    };
    if (wa.templateName !== 'hello_world') {
      templateObj.components = [
        {
          type: 'body',
          parameters: content.templateParams.map(text => ({ type: 'text', text }))
        }
      ];
    }
    payload = {
      messaging_product: 'whatsapp',
      to: wa.to,
      type: 'template',
      template: templateObj
    };
  } else {
    payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: wa.to,
      type: 'text',
      text: {
        preview_url: false,
        body: content.text
      }
    };
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${wa.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    const bodyText = await res.text();
    if (!res.ok) {
      console.warn(`[Alerts:WhatsApp] Delivery failed (${res.status}):`, bodyText.slice(0, 300));
      return { channel: 'whatsapp', ok: false, status: res.status, error: bodyText.slice(0, 220) };
    }
    return { channel: 'whatsapp', ok: true, status: res.status };
  } catch (err) {
    console.warn('[Alerts:WhatsApp] Error:', err.message);
    return { channel: 'whatsapp', ok: false, error: err.message };
  }
}

async function sendTelegram(content, attachment = null) {
  const tg = env.alerts && env.alerts.telegram ? env.alerts.telegram : {};
  if (!tg.botToken || !tg.chatId) {
    return { channel: 'telegram', ok: false, skipped: true, reason: 'Not configured' };
  }

  const baseApi = `https://api.telegram.org/bot${tg.botToken}`;
  try {
    let res;
    if (attachment && attachment.buffer && attachment.buffer.length <= MAX_TELEGRAM_FILE_BYTES) {
      const form = new FormData();
      form.append('chat_id', tg.chatId);
      form.append('caption', content.plainText.slice(0, 1024));
      form.append(
        'document',
        new Blob([attachment.buffer], { type: attachment.mime || 'application/pdf' }),
        attachment.filename || 'Master_Dossier.pdf'
      );
      res = await fetch(`${baseApi}/sendDocument`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
    } else {
      res = await fetch(`${baseApi}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: tg.chatId,
          text: content.plainText,
          disable_web_page_preview: true
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });
    }

    const bodyText = await res.text();
    if (!res.ok) {
      console.warn(`[Alerts:Telegram] Delivery failed (${res.status}):`, bodyText.slice(0, 300));
      return { channel: 'telegram', ok: false, status: res.status, error: bodyText.slice(0, 220) };
    }
    return { channel: 'telegram', ok: true, status: res.status };
  } catch (err) {
    console.warn('[Alerts:Telegram] Error:', err.message);
    return { channel: 'telegram', ok: false, error: err.message };
  }
}

function getGmailTransporter() {
  const gm = env.alerts && env.alerts.gmail ? env.alerts.gmail : {};
  if (!gm.user || !gm.appPassword) return null;
  const sig = `${gm.user}:${gm.appPassword.slice(0, 4)}:${gm.appPassword.length}`;
  if (_mailTransporter && _mailAuthSig === sig) {
    return _mailTransporter;
  }
  _mailTransporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: gm.user,
      pass: gm.appPassword
    }
  });
  _mailAuthSig = sig;
  return _mailTransporter;
}

async function sendGmail(content, attachment = null) {
  const gm = env.alerts && env.alerts.gmail ? env.alerts.gmail : {};
  if (!gm.user || !gm.appPassword || !gm.to) {
    return { channel: 'gmail', ok: false, skipped: true, reason: 'Not configured' };
  }

  const transporter = getGmailTransporter();
  if (!transporter) {
    return { channel: 'gmail', ok: false, skipped: true, reason: 'Transporter unavailable' };
  }

  try {
    const mailOptions = {
      from: `"NG Global Manpower Alerts" <${gm.user}>`,
      to: gm.to,
      subject: content.subject,
      text: content.plainText,
      html: content.html
    };

    if (attachment && attachment.buffer && attachment.buffer.length <= MAX_GMAIL_ATTACHMENT_BYTES) {
      mailOptions.attachments = [
        {
          filename: attachment.filename || 'Master_Dossier.pdf',
          content: attachment.buffer,
          contentType: attachment.mime || 'application/pdf'
        }
      ];
    }

    await transporter.sendMail(mailOptions);
    return { channel: 'gmail', ok: true };
  } catch (err) {
    console.warn('[Alerts:Gmail] Error:', err.message);
    return { channel: 'gmail', ok: false, error: err.message };
  }
}

async function dispatchAgentAlert(payload = {}) {
  const status = getChannelStatus();
  if (!status.whatsapp.enabled && !status.telegram.enabled && !status.gmail.enabled) {
    return [];
  }

  try {
    const content = buildAlertContent(payload);
    const needFileAttachment = Boolean(status.telegram.enabled || status.gmail.enabled);
    const attachment = (needFileAttachment && payload.eventType !== 'backout' && payload.eventType !== 'test')
      ? await resolveAttachment({ pdfUrl: payload.pdfUrl || (payload.candidate && payload.candidate.merged_dossier_pdf), uploadedFiles: payload.uploadedFiles })
      : null;

    const settled = await Promise.allSettled([
      sendWhatsAppCloud(content),
      sendTelegram(content, attachment),
      sendGmail(content, attachment)
    ]);

    return settled.map(item => (item.status === 'fulfilled' ? item.value : { ok: false, error: item.reason && item.reason.message }));
  } catch (err) {
    console.warn('[Alerts] Dispatch notice:', err.message);
    return [];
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
      job_title: 'System Verification',
      destination: 'All Corridors',
      documents: []
    },
    pdfUrl: `${String(baseUrl).replace(/\/+$/, '')}/admin/dashboard`,
    baseUrl
  });
}

function resetAlertServiceForTests() {
  _mailTransporter = null;
  _mailAuthSig = '';
}

module.exports = {
  getChannelStatus,
  resolveBaseUrl,
  buildAlertContent,
  sendWhatsAppCloud,
  sendTelegram,
  sendGmail,
  dispatchAgentAlert,
  sendTestAlert,
  resetAlertServiceForTests
};
