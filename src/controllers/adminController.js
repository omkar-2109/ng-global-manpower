const leadService = require('../services/leadService');
const jobService = require('../services/jobService');
const db = require('../config/db');
const Setting = require('../models/Setting');
const Agent = require('../models/Agent');
const Lead = require('../models/Lead');
const Job = require('../models/Job');
const Notification = require('../models/Notification');
const documentService = require('../services/documentService');
const candidatePortalService = require('../services/candidatePortalService');
const aiJobService = require('../services/aiJobService');
const alertService = require('../services/alertService');
const env = require('../config/env');

const adminController = {
  // Dashboard Overview with real-time backout alerts and notifications
  async showDashboard(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 10000 }).catch(() => {});
      const metrics = leadService.getDashboardMetrics();
      const recentLeads = leadService.getAllLeads().slice(0, 10);
      const activeJobsCount = jobService.getActiveJobs().length;
      const unreadNotifications = Notification.getUnread();
      const backedOutCandidates = Lead.all({ status: 'Backed Out' });

      res.render('admin/dashboard', {
        title: 'Recruitment Command Center | NG Global',
        metrics,
        recentLeads,
        activeJobsCount,
        unreadNotifications,
        backedOutCandidates,
        path: '/admin/dashboard'
      });
    } catch (err) {
      next(err);
    }
  },

  // Leads Management Page with Pipeline Tab Filtering
  async showLeads(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 10000 }).catch(() => {});
      const { status, trade, search, lead_type, destination, job_code } = req.query;
      const filter = { status, trade, search };
      if (lead_type) filter.lead_type = lead_type;
      if (destination) filter.destination = destination;
      if (job_code) filter.job_code = job_code;

      const leads = leadService.getAllLeads(filter);
      const metrics = leadService.getDashboardMetrics();
      const activeJobs = candidatePortalService.getActiveJobsForForm();

      res.render('admin/leads', {
        title: 'Candidate Applications & Dossiers | NG Global',
        leads,
        metrics,
        activeJobs,
        standardCountries: candidatePortalService.STANDARD_COUNTRIES,
        filter: { status, trade, search, lead_type, destination, job_code },
        path: '/admin/leads'
      });
    } catch (err) {
      next(err);
    }
  },

  // Admin Direct Add Candidate & Document Dossier Form
  showNewLeadForm(req, res) {
    const activeJobs = candidatePortalService.getActiveJobsForForm();
    const agents = Agent.all();
    const preselectedKey = (req.query.job || '').trim();
    const preselectedJob = preselectedKey
      ? activeJobs.find(j => j.job_code === preselectedKey || String(j.id) === preselectedKey) || null
      : null;

    res.render('admin/lead-new', {
      title: 'Add Candidate & Document Dossier | NG Global CRM',
      activeJobs,
      agents,
      preselectedJob,
      docSlots: documentService.DOC_SLOT_CONFIG,
      standardCountries: candidatePortalService.STANDARD_COUNTRIES,
      formAction: '/admin/leads',
      cancelUrl: '/admin/leads',
      path: '/admin/leads',
      error: req.query.error || null
    });
  },

  // Admin Direct Create Candidate + Compressed Docs + Master PDF
  async createAdminLead(req, res) {
    try {
      const candidate = await candidatePortalService.createCandidateWithDossier(req.body, req.files);
      await db.flushCloudWrites();
      res.redirect(`/admin/leads/${candidate.id}?docsUploaded=true`);
    } catch (err) {
      res.render('admin/lead-new', {
        title: 'Add Candidate & Document Dossier | NG Global CRM',
        activeJobs: candidatePortalService.getActiveJobsForForm(),
        agents: Agent.all(),
        preselectedJob: null,
        docSlots: documentService.DOC_SLOT_CONFIG,
        standardCountries: candidatePortalService.STANDARD_COUNTRIES,
        formAction: '/admin/leads',
        cancelUrl: '/admin/leads',
        path: '/admin/leads',
        error: err.message,
        formData: req.body
      });
    }
  },

  // Single Lead Detail Page with Documentation Management & Follow-up Actions
  async showLeadDetail(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 10000 }).catch(() => {});
      const lead = leadService.getLeadById(req.params.id);
      if (!lead) {
        return res.status(404).render('pages/404', { title: 'Candidate Profile Not Found' });
      }

      // WhatsApp direct clean link
      const cleanPhone = (lead.phone || '').replace(/[^0-9]/g, '');
      const quickWhatsAppUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(`Hello ${lead.full_name}, this is NG Global Manpower Services following up on your overseas application (#NG-${lead.id}) for ${lead.trade}.`)}`;

      // WhatsApp explanation of procedure link
      const procedureMessage = `Hello ${lead.full_name},\n\n` +
        `Thank you for your interest in overseas deployment with NG Global Manpower Services (#NG-${lead.id} - ${lead.trade}).\n\n` +
        `OVERSEAS RECRUITMENT & MOBILIZATION PROCEDURE:\n` +
        `1. Profile & Document Verification (CV, Experience, Passport Copy & 1 Photo)\n` +
        `2. Trade test evaluation or direct client video interview\n` +
        `3. Offer letter signing & GAMCA medical examination\n` +
        `4. Official Embassy Visa stamping & work permit clearance\n` +
        `5. Pre-departure orientation & flight ticket deployment\n\n` +
        `Please share your updated CV, Passport copy front/back, and 1 studio photo so our documentation team can compile your official dossier.\n\n` +
        `Best regards,\nNG Global Manpower Services | WhatsApp Desks: +91 89289 39343 / +91 80800 25670`;

      const procedureWhatsAppUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(procedureMessage)}`;

      res.render('admin/lead-detail', {
        title: `Candidate: ${lead.full_name} | NG Global`,
        lead,
        quickWhatsAppUrl,
        procedureWhatsAppUrl,
        activeJobs: candidatePortalService.getActiveJobsForForm(),
        docSlots: documentService.DOC_SLOT_CONFIG,
        standardCountries: candidatePortalService.STANDARD_COUNTRIES,
        formatBytes: documentService.formatBytes,
        getDocMeta: documentService.getDocMeta,
        docsUploaded: req.query.docsUploaded === 'true',
        updated: req.query.updated === 'true',
        merged: req.query.merged === 'true',
        docDeleted: req.query.docDeleted === 'true',
        docError: req.query.docError || null,
        path: '/admin/leads'
      });
    } catch (err) {
      next(err);
    }
  },

  // Jobs Management Page
  async showJobs(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 10000 }).catch(() => {});
      const jobs = jobService.getAllJobs();
      res.render('admin/jobs', {
        title: 'Overseas Job Openings | NG Global',
        jobs,
        query: req.query,
        path: '/admin/jobs'
      });
    } catch (err) {
      next(err);
    }
  },

  // Job Create / Edit Form
  showJobForm(req, res, next) {
    try {
      const { id } = req.params;
      let job = null;
      let isEdit = false;

      if (id) {
        job = jobService.getJobById(id);
        if (!job) {
          return res.status(404).render('pages/404', { title: 'Job Not Found' });
        }
        isEdit = true;
      }

      res.render('admin/job-edit', {
        title: isEdit ? `Edit Job: ${job.title}` : 'Add New Job Quota | NG Global',
        job: job || {},
        isEdit,
        path: '/admin/jobs'
      });
    } catch (err) {
      next(err);
    }
  },

  // Settings Page
  showSettings(req, res, next) {
    try {
      const settings = Setting.all();
      res.render('admin/settings', {
        title: 'Platform Settings & Routing | NG Global',
        settings: {
          whatsapp_number: settings.whatsapp_number || env.whatsappNumber,
          whatsapp_number_secondary: settings.whatsapp_number_secondary || env.whatsappNumberSecondary,
          helpline_phone: settings.helpline_phone || env.helplinePhone,
          helpline_phone_secondary: settings.helpline_phone_secondary || env.helplinePhoneSecondary,
          support_email: settings.support_email || env.supportEmail,
          anti_fraud_notice: settings.anti_fraud_notice || ''
        },
        alertChannels: alertService.getChannelStatus(),
        alertTestSummary: req.query.alertTest || null,
        syncResult: req.query.syncResult || null,
        saved: req.query.saved === 'true',
        path: '/admin/settings'
      });
    } catch (err) {
      next(err);
    }
  },

  // Diagnostic: Trigger 1-Click Test Email via Zoho Mail API
  async sendTestAlerts(req, res, next) {
    try {
      const results = await alertService.sendTestAlert(alertService.resolveBaseUrl(req));
      if (!results || results.length === 0) {
        return res.redirect(`/admin/settings?alertTest=${encodeURIComponent('Zoho Mail API is not configured in Render environment variables yet.')}`);
      }
      const summary = results
        .map(r => {
          if (!r) return null;
          const dest = Array.isArray(r.recipients) ? r.recipients.join(', ') : '';
          return r.ok
            ? `Zoho Email (${dest || r.target}): OK`
            : `Zoho Email (${dest || r.target}): FAILED (${r.error || 'error'})`;
        })
        .filter(Boolean)
        .join(' | ');
      res.redirect(`/admin/settings?alertTest=${encodeURIComponent(summary)}`);
    } catch (err) {
      next(err);
    }
  },

  // Diagnostic: Force Push & Reconcile All Local Records + Uploads to Supabase
  async forceSyncSupabase(req, res, next) {
    try {
      const syncRes = await db.pushAllToSupabase();
      const banners = await documentService.backupLocalJobBannersToStorage(db.jobs.all());
      const docs = await documentService.backupLocalCandidateFilesToStorage(db.leads.all());
      const summary = syncRes.ok
        ? `Cloud sync OK: ${syncRes.pushed} records synced, ${banners} job posters & ${docs} candidate docs verified.`
        : `Cloud sync partial: ${syncRes.pushed} synced, ${syncRes.failed} failed. ${syncRes.error || (syncRes.diagnostics && syncRes.diagnostics.lastWriteError && syncRes.diagnostics.lastWriteError.error) || ''}`.trim();
      res.redirect(`/admin/settings?syncResult=${encodeURIComponent(summary)}#supabase-diagnostics`);
    } catch (err) {
      next(err);
    }
  },

  // Update Settings
  async updateSettings(req, res, next) {
    try {
      const {
        whatsapp_number,
        whatsapp_number_secondary,
        helpline_phone,
        helpline_phone_secondary,
        support_email,
        anti_fraud_notice
      } = req.body;
      if (whatsapp_number) Setting.set('whatsapp_number', whatsapp_number.replace(/[^0-9]/g, ''));
      if (whatsapp_number_secondary) Setting.set('whatsapp_number_secondary', whatsapp_number_secondary.replace(/[^0-9]/g, ''));
      if (helpline_phone) Setting.set('helpline_phone', helpline_phone.trim());
      if (helpline_phone_secondary) Setting.set('helpline_phone_secondary', helpline_phone_secondary.trim());
      if (support_email) Setting.set('support_email', support_email.trim());
      if (anti_fraud_notice) Setting.set('anti_fraud_notice', anti_fraud_notice.trim());
      await db.flushCloudWrites();

      res.redirect('/admin/settings?saved=true');
    } catch (err) {
      next(err);
    }
  },

  // Agent Management: List all agents
  async showAgents(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 10000 }).catch(() => {});
      const agents = Agent.all();
      const { passwordReset, updated, created, deleted, error } = req.query;
      res.render('admin/agents', {
        title: 'Recruitment Partner Agents | NG Global',
        agents,
        passwordReset: passwordReset === 'true',
        updated: updated === 'true',
        created: created === 'true',
        deleted: deleted === 'true',
        error: error || null,
        path: '/admin/agents'
      });
    } catch (err) {
      next(err);
    }
  },

  // Agent Management: Show create / edit form
  showAgentForm(req, res, next) {
    try {
      const { id } = req.params;
      let agent = null;
      let isEdit = false;

      if (id) {
        agent = Agent.findById(id);
        if (!agent) {
          return res.status(404).render('pages/404', { title: 'Agent Partner Not Found' });
        }
        isEdit = true;
      }

      res.render('admin/agent-edit', {
        title: isEdit ? `Edit Agent: ${agent.name}` : 'Register New Recruitment Partner Agent | NG Global',
        agent: agent || {},
        isEdit,
        error: req.query.error || null,
        path: '/admin/agents'
      });
    } catch (err) {
      next(err);
    }
  },

  // Agent Management: Create new agent
  async createAgent(req, res, next) {
    try {
      const {
        name,
        agency_name,
        username,
        email,
        phone,
        city,
        state,
        country,
        license_no,
        password,
        commission_notes,
        status
      } = req.body;

      if (!name || !email || !password) {
        throw new Error('Agent Name, Email, and Password are required.');
      }

      // Check unique email and username
      const existingEmail = Agent.findByEmail(email);
      if (existingEmail) {
        throw new Error('An agent with this email address already exists.');
      }

      const existingUser = Agent.findByUsername(username || name);
      if (existingUser) {
        throw new Error('This subdomain slug / username is already taken. Please choose another.');
      }

      Agent.create({
        name,
        agency_name,
        username,
        email,
        phone: phone || '',
        city,
        state,
        country,
        license_no,
        password,
        commission_notes,
        status: status || 'active'
      });
      await db.flushCloudWrites();

      res.redirect('/admin/agents?created=true');
    } catch (err) {
      res.render('admin/agent-edit', {
        title: 'Register New Recruitment Partner Agent | NG Global',
        agent: req.body,
        isEdit: false,
        error: err.message,
        path: '/admin/agents'
      });
    }
  },

  // Agent Management: Update agent
  async updateAgent(req, res, next) {
    try {
      const { id } = req.params;
      const {
        name,
        agency_name,
        username,
        email,
        phone,
        city,
        state,
        country,
        license_no,
        commission_notes,
        status,
        password,
        new_password
      } = req.body;

      const updateData = {
        name,
        agency_name,
        username,
        email,
        phone,
        city,
        state,
        country,
        license_no,
        commission_notes,
        status
      };

      const passToSet = password || new_password;
      if (passToSet && passToSet.trim().length >= 6) {
        updateData.password = passToSet.trim();
      }

      Agent.update(id, updateData);
      await db.flushCloudWrites();

      const queryNotice = passToSet && passToSet.trim().length >= 6 ? 'updated=true&passwordReset=true' : 'updated=true';
      res.redirect(`/admin/agents?${queryNotice}`);
    } catch (err) {
      res.redirect(`/admin/agents/${req.params.id}/edit?error=${encodeURIComponent(err.message)}`);
    }
  },

  // Agent Management: Reset Password
  async resetAgentPassword(req, res, next) {
    try {
      const { id } = req.params;
      const new_password = req.body.new_password || req.body.password;

      if (!new_password || new_password.trim().length < 6) {
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
        }
        return res.redirect(`/admin/agents?error=${encodeURIComponent('Password must be at least 6 characters.')}`);
      }

      const agent = Agent.findById(id);
      if (!agent) {
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(404).json({ success: false, message: 'Agent not found.' });
        }
        return res.redirect(`/admin/agents?error=${encodeURIComponent('Agent partner not found.')}`);
      }

      Agent.updatePassword(id, new_password.trim());
      await db.flushCloudWrites();

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: `Password for agent ${agent.agency_name || agent.name} successfully updated.` });
      }

      res.redirect('/admin/agents?passwordReset=true');
    } catch (err) {
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(500).json({ success: false, message: err.message });
      }
      res.redirect(`/admin/agents?error=${encodeURIComponent(err.message)}`);
    }
  },

  // Agent Management: Delete agent
  async deleteAgent(req, res, next) {
    try {
      const { id } = req.params;
      Agent.delete(id);
      await db.flushCloudWrites();
      res.redirect('/admin/agents?deleted=true');
    } catch (err) {
      next(err);
    }
  },

  // AI Job Generator API endpoint
  async generateJobAi(req, res, next) {
    try {
      const { details } = req.body;
      const flyerInfo = req.file ? {
        filename: req.file.filename,
        originalName: req.file.originalname,
        path: req.file.path
      } : null;

      const jobData = await aiJobService.generateJobPost({ details, flyerInfo });
      res.json({ success: true, data: jobData });
    } catch (err) {
      console.error('[Admin] AI Job Generation error:', err.message);
      res.status(500).json({
        success: false,
        message: err.message || 'AI Job generation encountered an error.'
      });
    }
  },

  // Direct Admin Document Upload & Dossier Compilation
  async uploadCandidateDocuments(req, res) {
    try {
      const lead = leadService.getLeadById(req.params.id);
      if (!lead) {
        return res.status(404).render('pages/404', { title: 'Candidate Not Found' });
      }
      if (!req.files || Object.keys(req.files).length === 0) {
        return res.redirect(`/admin/leads/${lead.id}?docError=${encodeURIComponent('Please choose at least one document file to upload.')}`);
      }
      await candidatePortalService.appendCandidateDocuments(lead, req.files, 'admin', req.body);
      await db.flushCloudWrites();
      res.redirect(`/admin/leads/${lead.id}?docsUploaded=true`);
    } catch (err) {
      res.redirect(`/admin/leads/${req.params.id}?docError=${encodeURIComponent(err.message)}`);
    }
  },

  // Admin: Merge All or Selected Documents into Single Master PDF
  async mergeLeadDocuments(req, res) {
    try {
      const lead = leadService.getLeadById(req.params.id);
      if (!lead) {
        return res.status(404).render('pages/404', { title: 'Candidate Not Found' });
      }
      await candidatePortalService.mergeCandidateDocuments(lead, {
        selectedDocIds: req.body.docIds,
        includeCoverSheet: req.body.include_cover_sheet !== '0'
      });
      await db.flushCloudWrites();
      res.redirect(`/admin/leads/${lead.id}?merged=true`);
    } catch (err) {
      res.redirect(`/admin/leads/${req.params.id}?docError=${encodeURIComponent(err.message)}`);
    }
  },

  // Admin: Remove Single Stored Document & Refresh Master PDF
  async deleteLeadDocument(req, res) {
    try {
      const lead = leadService.getLeadById(req.params.id);
      if (!lead) {
        return res.status(404).render('pages/404', { title: 'Candidate Not Found' });
      }
      await candidatePortalService.removeCandidateDocument(lead, req.body.docKey);
      await db.flushCloudWrites();
      res.redirect(`/admin/leads/${lead.id}?docDeleted=true`);
    } catch (err) {
      res.redirect(`/admin/leads/${req.params.id}?docError=${encodeURIComponent(err.message)}`);
    }
  },

  // Admin: Edit Candidate Bio, Job Code, Country, Passport & GAMCA
  async updateLeadProfile(req, res, next) {
    try {
      const lead = leadService.getLeadById(req.params.id);
      if (!lead) {
        return res.status(404).render('pages/404', { title: 'Candidate Not Found' });
      }
      candidatePortalService.updateCandidateDetails(lead, req.body);
      await db.flushCloudWrites();
      res.redirect(`/admin/leads/${lead.id}?updated=true`);
    } catch (err) {
      next(err);
    }
  },

  // Update Lead Procedure Follow-up notes & Classification
  async updateLeadFollowup(req, res, next) {
    try {
      const { id } = req.params;
      const { lead_type, status, procedure_explained, followup_notes } = req.body;
      const updateData = {};
      if (lead_type) updateData.lead_type = lead_type;
      if (status) updateData.status = status;
      if (procedure_explained !== undefined) {
        updateData.procedure_explained = procedure_explained === '1' || procedure_explained === 'true' || procedure_explained === true;
      }
      if (followup_notes !== undefined) {
        updateData.followup_notes = followup_notes;
      }

      Lead.update(id, updateData);
      await db.flushCloudWrites();
      res.redirect(`/admin/leads/${id}?updated=true`);
    } catch (err) {
      next(err);
    }
  },

  // Notification Dismissal
  async dismissNotification(req, res, next) {
    try {
      const { id } = req.params;
      Notification.markAsRead(id);
      await db.flushCloudWrites();
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: 'Notification marked as read.' });
      }
      res.redirect('/admin/dashboard');
    } catch (err) {
      next(err);
    }
  },

  // Dismiss All Notifications
  async dismissAllNotifications(req, res, next) {
    try {
      Notification.markAllAsRead();
      await db.flushCloudWrites();
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: 'All notifications cleared.' });
      }
      res.redirect('/admin/dashboard');
    } catch (err) {
      next(err);
    }
  },

  // Smart Job Post Parser (Qwen AI + Deterministic Format Guardrail)
  async smartParseJob(req, res, next) {
    try {
      const { rawText } = req.body;
      if (!rawText || !rawText.trim()) {
        return res.status(400).json({ success: false, message: 'Please provide job description text.' });
      }

      const parsedData = await aiJobService.generateJobPost({ details: rawText });
      res.json({ success: true, data: parsedData });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  },

  // Generate WhatsApp / Telegram Broadcast Copy for Job
  getJobWhatsAppBroadcast(req, res, next) {
    try {
      const { id } = req.params;
      const job = jobService.getJobById(id);
      if (!job) {
        return res.status(404).json({ success: false, message: 'Job not found' });
      }

      const broadcastText = aiJobService.generateSocialBroadcastCopy(job);
      res.json({ success: true, broadcastText });
    } catch (err) {
      next(err);
    }
  },

  // Qwen AI: Identify canonical Country, Flag, Category & Tags for form preview
  async aiIdentifyJobFields(req, res) {
    try {
      const data = await aiJobService.identifyAndTagJob(req.body || {});
      res.json({ success: true, data });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  },

  // Qwen AI: Auto-Tag & Normalize an Existing Job in Database
  async aiTagSingleJob(req, res) {
    try {
      const job = jobService.getJobByCodeOrId(req.params.id);
      if (!job) {
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(404).json({ success: false, message: 'Job not found.' });
        }
        return res.status(404).render('pages/404', { title: 'Job Not Found' });
      }
      const tagged = await aiJobService.identifyAndTagJob(job);
      const updated = jobService.updateJob(job.id, tagged);
      await db.flushCloudWrites();
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, job: updated, aiPowered: tagged.aiPowered });
      }
      res.redirect('/admin/jobs?tagged=1');
    } catch (err) {
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(500).json({ success: false, message: err.message });
      }
      res.redirect('/admin/jobs?error=' + encodeURIComponent(err.message));
    }
  },

  // Qwen AI: Batch Auto-Tag & Normalize Selected or All Jobs
  async bulkAiTagJobs(req, res) {
    try {
      const rawParam = req.body.jobIds !== undefined ? req.body.jobIds : req.body['jobIds[]'];
      const idList = Array.isArray(rawParam)
        ? rawParam.map(s => String(s).trim()).filter(Boolean)
        : String(rawParam || '').split(',').map(s => s.trim()).filter(Boolean);
      const isAll = idList.length === 0 || (idList.length === 1 && idList[0].toLowerCase() === 'all');
      const allJobs = jobService.getAllJobs();
      const targets = isAll
        ? allJobs
        : allJobs.filter(j => idList.includes(String(j.id)));

      let count = 0;
      for (const job of targets) {
        const tagged = await aiJobService.identifyAndTagJob(job);
        jobService.updateJob(job.id, tagged);
        count++;
      }
      await db.flushCloudWrites();
      res.redirect(`/admin/jobs?bulk_tagged=${count}`);
    } catch (err) {
      res.redirect('/admin/jobs?error=' + encodeURIComponent(err.message));
    }
  },

  // Fast 1-Click AI Generate & Auto-Publish Job Post
  async autoPublishJobAi(req, res, next) {
    try {
      const rawText = req.body.rawText || req.body.details;
      if (!rawText || !rawText.trim()) {
        return res.status(400).json({ success: false, message: 'Please provide job description text.' });
      }

      // Generate structured job data using Qwen-3 engine
      const jobData = await aiJobService.generateJobPost({ details: rawText });

      // Handle optional graphic upload
      if (req.file) {
        const graphicUrl = await documentService.processJobGraphic(req.file);
        if (graphicUrl) {
          jobData.image = graphicUrl;
        }
      }

      // Insert job directly into database
      const newJob = Job.create(jobData);
      jobService.invalidateCache();
      await db.flushCloudWrites();

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(201).json({
          success: true,
          message: 'Job opening synthesized and published successfully!',
          job: newJob,
          redirectUrl: `/jobs/${newJob.job_code || newJob.id}`
        });
      }

      res.redirect(`/jobs/${newJob.job_code || newJob.id}`);
    } catch (err) {
      console.error('[Admin] Auto-publish AI error:', err.message);
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(500).json({ success: false, message: err.message });
      }
      res.redirect('/admin/jobs?error=' + encodeURIComponent(err.message));
    }
  }
};

module.exports = adminController;
