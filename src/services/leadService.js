const Lead = require('../models/Lead');
const Notification = require('../models/Notification');
const Setting = require('../models/Setting');
const documentService = require('./documentService');
const env = require('../config/env');

const leadService = {
  createLead(data, clientIp = null) {
    const cleanDigits = String(data.phone || '').replace(/\D/g, '');
    const nowMs = Date.now();
    // Guard against accidental double-clicks / duplicate submissions within 20 seconds
    const recentDup = Lead.all().find(existing => {
      const existingDigits = String(existing.phone || '').replace(/\D/g, '');
      const samePhone = cleanDigits && existingDigits === cleanDigits;
      const sameJob = String(existing.job_code || '') === String(data.job_code || '');
      const ageMs = nowMs - new Date(existing.created_at || 0).getTime();
      return samePhone && sameJob && ageMs >= 0 && ageMs < 20000;
    });

    const lead = recentDup || Lead.create({
      ...data,
      ip_address: clientIp
    });

    const primaryWhatsApp = String(Setting.get('whatsapp_number_secondary', env.whatsappNumberSecondary || '918928939343')).replace(/[^0-9]/g, '') || '918928939343';
    const secondaryWhatsApp = String(Setting.get('whatsapp_number', env.whatsappNumber || '918080025670')).replace(/[^0-9]/g, '') || '918080025670';

    // Build contextual WhatsApp confirmation message
    const jobLabel = data.job_title ? `${data.job_title}${lead.job_code ? ` (${lead.job_code})` : ''}` : (lead.job_code ? `[${lead.job_code}]` : lead.trade);
    let message = `Hello NG Global, I am interested in the ${jobLabel} position. I have just submitted my application.\n\n` +
      `*APPLICATION SUMMARY (NG GLOBAL)*\n` +
      `🆔 *Application Ref:* #NG-${lead.id}\n` +
      `👤 *Candidate Name:* ${lead.full_name}\n` +
      `📞 *Mobile / WhatsApp:* ${lead.phone}\n`;

    if (lead.email) message += `✉️ *Email:* ${lead.email}\n`;
    message += `🛠️ *Trade / Role:* ${lead.current_designation || lead.trade}\n` +
      `🌍 *Destination:* ${lead.destination}\n` +
      `⏱️ *Experience:* ${lead.experience}\n` +
      `📍 *Location:* ${lead.city}\n`;
    if (lead.expected_salary) message += `💰 *Expected Salary:* ${lead.expected_salary}\n`;
    if (lead.documents && lead.documents.length > 0) message += `📄 *Resume Attached:* Yes (${lead.documents[0].originalName})\n`;

    message += `\nPlease share interview instructions and next steps.`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${primaryWhatsApp}?text=${encodedMessage}`;
    const whatsappUrlSecondary = `https://wa.me/${secondaryWhatsApp}?text=${encodedMessage}`;

    return {
      lead,
      duplicate: Boolean(recentDup),
      whatsappUrl,
      whatsappUrlSecondary,
      applicationRef: `NG-${lead.id}`
    };
  },

  getAllLeads(filter = {}) {
    return Lead.all(filter);
  },

  getLeadById(id) {
    return Lead.findById(id);
  },

  updateLeadStatus(id, status, notes = null) {
    return Lead.updateStatus(id, status, notes);
  },

  markLeadBackedOut(id, reason, updatedBy) {
    return Lead.markBackedOut(id, reason, updatedBy);
  },

  deleteLead(id) {
    const existing = Lead.findById(id);
    const deleted = Lead.delete(id);
    if (deleted && existing) {
      try {
        const docs = Array.isArray(existing.documents) ? existing.documents : [];
        docs.forEach(doc => documentService.deleteCandidateDocFile(doc));
        if (existing.merged_dossier_pdf || docs.length > 0) {
          const subdir = documentService.resolveCandidateSubdir(existing);
          documentService.removeMasterDossierFile(subdir, existing.full_name);
        }
      } catch {}
    }
    return deleted;
  },

  getDashboardMetrics() {
    return Lead.getMetrics();
  },

  exportToCsv() {
    const leads = Lead.all();
    const headers = ['ID', 'Date', 'Type', 'Full Name', 'Phone', 'Trade', 'Destination', 'Experience', 'City', 'Status', 'Backout Reason', 'Dossier Ready', 'Job Code', 'Notes'];
    
    const rows = leads.map(l => [
      l.id,
      `"${new Date(l.created_at).toLocaleString('en-IN')}"`,
      `"${l.lead_type || 'inquiry_lead'}"`,
      `"${(l.full_name || '').replace(/"/g, '""')}"`,
      `"${(l.phone || '').replace(/"/g, '""')}"`,
      `"${(l.trade || '').replace(/"/g, '""')}"`,
      `"${(l.destination || '').replace(/"/g, '""')}"`,
      `"${(l.experience || '').replace(/"/g, '""')}"`,
      `"${(l.city || '').replace(/"/g, '""')}"`,
      `"${(l.status || '').replace(/"/g, '""')}"`,
      `"${(l.backout_reason || '').replace(/"/g, '""')}"`,
      `"${l.merged_dossier_pdf ? 'Yes' : 'No'}"`,
      `"${(l.job_code || '').replace(/"/g, '""')}"`,
      `"${(l.notes || '').replace(/"/g, '""')}"`
    ]);

    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  },

  getLeadsCsv() {
    return this.exportToCsv();
  },

  createEmployerMandate(data, uploadedDoc = null, clientIp = null) {
    const cleanDigits = String(data.phone || '').replace(/\D/g, '');
    const cleanEmail = String(data.email || '').trim().toLowerCase();
    const nowMs = Date.now();

    const recentDup = Lead.all({ lead_type: 'b2b_employer' }).find(existing => {
      const existingDigits = String(existing.phone || '').replace(/\D/g, '');
      const existingEmail = String(existing.email || '').trim().toLowerCase();
      const sameContact = (cleanDigits && existingDigits === cleanDigits) || (cleanEmail && existingEmail === cleanEmail);
      const ageMs = nowMs - new Date(existing.created_at || 0).getTime();
      return sameContact && ageMs >= 0 && ageMs < 20000;
    });

    const partnerType = String(data.partner_type || 'Direct International Employer').trim();
    const companyName = String(data.company_name || '').trim();
    const contactName = String(data.contact_name || '').trim();
    const country = String(data.country || 'International').trim();
    const city = String(data.city || country).trim();
    const headcount = String(data.headcount || 'Multiple Roles').trim();
    const timeline = String(data.timeline || '1 to 3 Months').trim();
    const tradesRequired = String(data.trades_required || 'Skilled Workforce').trim();
    const notesParts = [
      `Collaboration Track: ${partnerType}`,
      `Company / Agency: ${companyName}`,
      `Contact Person: ${contactName}`,
      `Headcount: ${headcount}`,
      `Target Timeline: ${timeline}`,
      `Required Trades: ${tradesRequired}`,
      data.requirements_notes ? `Details: ${String(data.requirements_notes).trim()}` : ''
    ].filter(Boolean);

    const lead = recentDup || Lead.create({
      full_name: companyName,
      current_designation: `${contactName} (${partnerType})`,
      phone: String(data.phone || '').trim(),
      whatsapp: String(data.phone || '').trim(),
      email: String(data.email || '').trim(),
      trade: `${partnerType} — ${tradesRequired}`.slice(0, 240),
      destination: country,
      experience: `${headcount} • ${timeline}`,
      expected_salary: headcount,
      city: city || country,
      nationality: country,
      linkedin_url: String(data.website_url || '').trim(),
      consent: Boolean(data.consent !== false),
      source: 'employer_b2b_page',
      lead_type: 'b2b_employer',
      status: 'New',
      documents: uploadedDoc ? [uploadedDoc] : [],
      merged_dossier_pdf: uploadedDoc ? uploadedDoc.path : null,
      notes: notesParts.join('\n'),
      ip_address: clientIp
    });

    if (!recentDup) {
      Notification.create({
        type: 'b2b_employer',
        title: `New B2B Employer Mandate: ${companyName}`,
        message: `${partnerType} in ${country} requesting ${headcount} (${tradesRequired}). Contact: ${contactName} (${lead.phone}).`,
        lead_id: lead.id,
        priority: 'high',
        metadata: {
          partner_type: partnerType,
          country,
          headcount,
          email: lead.email
        }
      });
    }

    const primaryWhatsApp = String(Setting.get('whatsapp_number_secondary', env.whatsappNumberSecondary || '918928939343')).replace(/[^0-9]/g, '') || '918928939343';
    const waMessage = `Hello NG Global B2B Desk, we have submitted our employer collaboration request.\n\n` +
      `*B2B MANDATE SUMMARY*\n` +
      `Ref: #NG-B2B-${lead.id}\n` +
      `Track: ${partnerType}\n` +
      `Company: ${companyName}\n` +
      `Contact: ${contactName}\n` +
      `Market: ${country}\n` +
      `Headcount: ${headcount}\n` +
      `Trades: ${tradesRequired}`;

    return {
      lead,
      duplicate: Boolean(recentDup),
      applicationRef: `NG-B2B-${lead.id}`,
      whatsappUrl: `https://wa.me/${primaryWhatsApp}?text=${encodeURIComponent(waMessage)}`
    };
  }
};

module.exports = leadService;
