const leadService = require('../services/leadService');
const documentService = require('../services/documentService');
const alertService = require('../services/alertService');
const db = require('../config/db');

const leadController = {
  // Public API to submit lead from wizard, quick apply, or full job application form
  async submitLead(req, res, next) {
    try {
      const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
      const clientIp = String(Array.isArray(rawIp) ? rawIp[0] : rawIp).split(',')[0].trim().slice(0, 80);
      const payload = { ...req.body };

      // Normalize consent checkbox values from JSON or multipart/form-data
      if (payload.consent !== undefined) {
        payload.consent = payload.consent === true || payload.consent === 'true' || payload.consent === '1' || payload.consent === 'on';
      }

      // Persist uploaded resume (PDF / DOC / DOCX) if attached
      if (req.file) {
        const resumeDoc = await documentService.processCandidateResume(payload.full_name, req.file);
        if (resumeDoc) {
          payload.documents = [resumeDoc];
          if (resumeDoc.mime === 'application/pdf') {
            payload.merged_dossier_pdf = resumeDoc.path;
          }
        }
      }

      const result = leadService.createLead(payload, clientIp);
      await db.flushCloudWrites();

      return res.status(result.duplicate ? 200 : 201).json({
        success: true,
        duplicate: Boolean(result.duplicate),
        message: 'Your application has been submitted successfully.',
        applicationRef: result.applicationRef,
        whatsappUrl: result.whatsappUrl,
        whatsappUrlSecondary: result.whatsappUrlSecondary,
        lead: {
          id: result.lead.id,
          full_name: result.lead.full_name,
          email: result.lead.email || '',
          trade: result.lead.trade,
          destination: result.lead.destination,
          has_resume: Boolean(result.lead.documents && result.lead.documents.length > 0)
        }
      });
    } catch (err) {
      next(err);
    }
  },

  // Public API to submit B2B Employer / Overseas Partner Agency mandate
  async submitEmployerInquiry(req, res, next) {
    try {
      const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
      const clientIp = String(Array.isArray(rawIp) ? rawIp[0] : rawIp).split(',')[0].trim().slice(0, 80);
      const payload = { ...req.body };
      if (payload.consent !== undefined) {
        payload.consent = payload.consent === true || payload.consent === 'true' || payload.consent === '1' || payload.consent === 'on';
      }

      let uploadedDoc = null;
      if (req.file) {
        uploadedDoc = await documentService.processEmployerDocument(payload.company_name, req.file);
      }

      const result = leadService.createEmployerMandate(payload, uploadedDoc, clientIp);
      await db.flushCloudWrites();

      if (!result.duplicate) {
        const baseUrl = alertService.resolveBaseUrl(req);
        await alertService.dispatchB2bEmployerAlert({
          lead: result.lead,
          employer: payload,
          uploadedDoc,
          baseUrl
        }).catch(() => {});
      }

      return res.status(result.duplicate ? 200 : 201).json({
        success: true,
        duplicate: Boolean(result.duplicate),
        message: 'Your B2B collaboration mandate has been received.',
        applicationRef: result.applicationRef,
        whatsappUrl: result.whatsappUrl,
        lead: {
          id: result.lead.id,
          company_name: result.lead.full_name,
          email: result.lead.email,
          country: result.lead.destination,
          has_document: Boolean(uploadedDoc)
        }
      });
    } catch (err) {
      next(err);
    }
  },

  // Admin API: List all leads
  getLeads(req, res, next) {
    try {
      const filter = {
        status: req.query.status,
        trade: req.query.trade,
        search: req.query.search
      };
      const leads = leadService.getAllLeads(filter);
      res.json({ success: true, count: leads.length, leads });
    } catch (err) {
      next(err);
    }
  },

  // Admin API / Form: Update lead status
  async updateStatus(req, res, next) {
    try {
      const { id } = req.params;
      const { status, notes } = req.body;
      const updated = leadService.updateLeadStatus(id, status, notes);
      await db.flushCloudWrites();

      if (!updated) {
        return res.status(404).json({ success: false, message: 'Lead not found.' });
      }

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: 'Lead updated successfully.', lead: updated });
      }

      res.redirect(`/admin/leads/${id}?updated=true`);
    } catch (err) {
      next(err);
    }
  },

  // Admin API: Delete lead
  async deleteLead(req, res, next) {
    try {
      const { id } = req.params;
      leadService.deleteLead(id);
      await db.flushCloudWrites();
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: 'Lead removed.' });
      }
      res.redirect('/admin/leads?deleted=true');
    } catch (err) {
      next(err);
    }
  },

  // Admin: Download CSV export
  exportCsv(req, res, next) {
    try {
      const csv = leadService.exportToCsv();
      const filename = `ng_global_leads_${new Date().toISOString().slice(0, 10)}.csv`;

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.status(200).send(csv);
    } catch (err) {
      next(err);
    }
  }
};

module.exports = leadController;
