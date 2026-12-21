const authService = require('../services/authService');
const db = require('../config/db');
const documentService = require('../services/documentService');
const candidatePortalService = require('../services/candidatePortalService');
const alertService = require('../services/alertService');
const Lead = require('../models/Lead');
const Agent = require('../models/Agent');
const Notification = require('../models/Notification');
const env = require('../config/env');
const { getCookieDomain, clearAgentCookie } = require('../middleware/authMiddleware');

const agentController = {
  // Agent Login View
  showLogin(req, res) {
    if (req.agent && req.cookies && req.cookies.agent_token) {
      return res.redirect('/agent/dashboard');
    }
    res.render('agent/login', {
      title: 'Recruitment Partner Agent Portal | NG Global',
      error: req.query.error || null,
      redirect: req.query.redirect || '/agent/dashboard'
    });
  },

  // Agent Login POST
  async login(req, res, next) {
    try {
      await db.ensureFresh({ force: true }).catch(() => {});
      const { identifier, password, redirect } = req.body;
      const { token, agent } = authService.agentLogin(identifier, password);

      const cookieOpts = {
        httpOnly: true,
        secure: env.isProduction,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000
      };
      const cookieDomain = getCookieDomain(req);
      if (cookieDomain) cookieOpts.domain = cookieDomain;

      res.cookie('agent_token', token, cookieOpts);

      const dashboardUrl = '/agent/dashboard';

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: 'Welcome back, Agent partner!', agent, token, redirectUrl: dashboardUrl });
      }

      const target = redirect && redirect.startsWith('/') && redirect !== '/agent/login' ? redirect : dashboardUrl;
      res.redirect(target);
    } catch (err) {
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(401).json({ success: false, message: err.message });
      }
      res.render('agent/login', {
        title: 'Recruitment Partner Agent Portal | NG Global',
        error: err.message,
        redirect: req.body.redirect || '/agent/dashboard'
      });
    }
  },

  // Agent Logout
  logout(req, res) {
    clearAgentCookie(req, res);
    res.redirect('/agent/login?loggedOut=true');
  },

  // Agent Dashboard
  showDashboard(req, res, next) {
    try {
      const agentId = req.agent.id;
      const candidates = Lead.all({ agent_id: agentId });
      const metrics = Lead.getMetrics(agentId);
      const analytics = Lead.getAgentAnalytics(agentId);

      // Fetch all notifications/updates for this agent
      const allNotifications = Notification.all();
      const agentNotifications = allNotifications.filter(n => 
        n.agent_id === agentId || 
        n.agent_id === null || 
        (n.metadata && n.metadata.agent_id === agentId)
      );

      // System announcements & urgent trade quota updates
      const systemNotices = [
        {
          id: 'notice-1',
          type: 'urgent_quota',
          title: '🔥 High-Demand Quota: 6G Welders & Riggers (Saudi NEOM)',
          message: 'Client interview drive confirmed. Fast-track visa processing with free food, accommodation & overtime.',
          date: 'Active Now',
          priority: 'urgent',
          badge: 'Fast Track'
        },
        {
          id: 'notice-2',
          type: 'gamca_update',
          title: '📋 GAMCA Medical Validity Guidelines',
          message: 'Ensure candidate passports have at least 8 months validity prior to medical slot booking to prevent GCC portal rejections.',
          date: 'Advisory',
          priority: 'high',
          badge: 'Compliance'
        },
        {
          id: 'notice-3',
          type: 'embassy_update',
          title: '✈️ Direct UAE & Qatar Embassy Stamping Operational',
          message: 'Consulate document clearance turnaround now averaging 5-7 working days upon dossier submission.',
          date: 'Operational',
          priority: 'normal',
          badge: 'Update'
        }
      ];

      const activeJobs = candidatePortalService.getActiveJobsForForm();

      res.render('agent/dashboard', {
        title: `${req.agent.agency_name} | Agent Intelligence Portal | NG Global`,
        agent: req.agent,
        candidates,
        activeJobs,
        metrics,
        analytics,
        notifications: agentNotifications,
        systemNotices,
        activeTab: req.query.tab || 'analytics',
        path: '/agent/dashboard'
      });
    } catch (err) {
      next(err);
    }
  },

  // Export Candidates as CSV Spreadsheet
  exportCandidatesCsv(req, res, next) {
    try {
      const agentId = req.agent.id;
      const candidates = Lead.all({ agent_id: agentId });

      const headers = [
        'Candidate ID',
        'Full Name',
        'Phone',
        'Trade',
        'Destination',
        'Experience',
        'Passport No',
        'GAMCA Status',
        'Status',
        'Lead Type',
        'Dossier Compiled',
        'Date Registered'
      ];

      const rows = candidates.map(c => [
        `"NG-${c.id}"`,
        `"${(c.full_name || '').replace(/"/g, '""')}"`,
        `"${(c.phone || '').replace(/"/g, '""')}"`,
        `"${(c.trade || '').replace(/"/g, '""')}"`,
        `"${(c.destination || '').replace(/"/g, '""')}"`,
        `"${(c.experience || '').replace(/"/g, '""')}"`,
        `"${(c.passport_no || 'N/A').replace(/"/g, '""')}"`,
        `"${(c.gamca_status || 'Pending').replace(/"/g, '""')}"`,
        `"${(c.status || 'New').replace(/"/g, '""')}"`,
        `"${(c.lead_type || 'confirmed_candidate').replace(/"/g, '""')}"`,
        `"${c.merged_dossier_pdf ? 'Yes' : 'No'}"`,
        `"${new Date(c.created_at).toLocaleDateString('en-GB')}"`
      ]);

      const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const filename = `candidates_${req.agent.username}_${new Date().toISOString().slice(0, 10)}.csv`;

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.status(200).send(csvContent);
    } catch (err) {
      next(err);
    }
  },

  // Mark Notification Read
  async markNotificationRead(req, res, next) {
    try {
      const { id } = req.params;
      Notification.markAsRead(id);
      await db.flushCloudWrites();
      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: 'Notification marked as read.' });
      }
      res.redirect('/agent/dashboard?tab=updates');
    } catch (err) {
      next(err);
    }
  },

  // New Candidate Intake Form
  showCandidateForm(req, res) {
    const activeJobs = candidatePortalService.getActiveJobsForForm();
    const preselectedKey = (req.query.job || '').trim();
    const preselectedJob = preselectedKey
      ? activeJobs.find(j => j.job_code === preselectedKey || String(j.id) === preselectedKey) || null
      : null;

    res.render('agent/candidate-new', {
      title: 'New Candidate Intake & Document Dossier | NG Global',
      agent: req.agent,
      activeJobs,
      preselectedJob,
      docSlots: documentService.DOC_SLOT_CONFIG,
      standardCountries: candidatePortalService.STANDARD_COUNTRIES,
      formAction: '/agent/candidates',
      cancelUrl: '/agent/dashboard',
      path: '/agent/candidates/new',
      error: req.query.error || null
    });
  },

  // Submit Candidate with Job Post + Country, Compressed Documents & PDF Merging
  async createCandidate(req, res) {
    try {
      const candidate = await candidatePortalService.createCandidateWithDossier(
        req.body,
        req.files,
        { agent: req.agent }
      );
      await db.flushCloudWrites();
      alertService.dispatchAgentAlert({
        eventType: 'createCandidate',
        agent: req.agent,
        candidate,
        uploadedFiles: Array.isArray(candidate.documents) ? candidate.documents : [],
        pdfUrl: candidate.merged_dossier_pdf,
        baseUrl: alertService.resolveBaseUrl(req)
      }).catch(() => {});
      res.redirect(`/agent/candidates/${candidate.id}?created=true`);
    } catch (err) {
      const activeJobs = candidatePortalService.getActiveJobsForForm();
      res.render('agent/candidate-new', {
        title: 'New Candidate Intake & Document Dossier | NG Global',
        agent: req.agent,
        activeJobs,
        preselectedJob: null,
        docSlots: documentService.DOC_SLOT_CONFIG,
        standardCountries: candidatePortalService.STANDARD_COUNTRIES,
        formAction: '/agent/candidates',
        cancelUrl: '/agent/dashboard',
        path: '/agent/candidates/new',
        error: err.message,
        formData: req.body
      });
    }
  },

  // View Candidate Details, Document Vault & Dossier Merge
  showCandidateDetail(req, res, next) {
    try {
      const candidate = Lead.findById(req.params.id);
      if (!candidate || candidate.agent_id !== req.agent.id) {
        return res.status(404).render('pages/404', { title: 'Candidate Profile Not Found' });
      }

      res.render('agent/candidate-detail', {
        title: `Candidate: ${candidate.full_name} | NG Global`,
        candidate,
        agent: req.agent,
        activeJobs: candidatePortalService.getActiveJobsForForm(),
        docSlots: documentService.DOC_SLOT_CONFIG,
        standardCountries: candidatePortalService.STANDARD_COUNTRIES,
        formatBytes: documentService.formatBytes,
        getDocMeta: documentService.getDocMeta,
        created: req.query.created === 'true',
        statusUpdated: req.query.statusUpdated === 'true',
        profileUpdated: req.query.profileUpdated === 'true',
        docsUploaded: req.query.docsUploaded === 'true',
        merged: req.query.merged === 'true',
        docDeleted: req.query.docDeleted === 'true',
        docError: req.query.docError || null,
        path: '/agent/dashboard'
      });
    } catch (err) {
      next(err);
    }
  },

  // Update Candidate Profile, Job Post & Country (Agent Action)
  async updateCandidateProfile(req, res, next) {
    try {
      const candidate = Lead.findById(req.params.id);
      if (!candidate || candidate.agent_id !== req.agent.id) {
        return res.status(404).render('pages/404', { title: 'Candidate Profile Not Found' });
      }
      candidatePortalService.updateCandidateDetails(candidate, req.body);
      await db.flushCloudWrites();
      res.redirect(`/agent/candidates/${candidate.id}?profileUpdated=true`);
    } catch (err) {
      next(err);
    }
  },

  // Append / Compress Additional Documents & Auto-Compile Master PDF (Agent Action)
  async uploadCandidateDocuments(req, res) {
    try {
      const candidate = Lead.findById(req.params.id);
      if (!candidate || candidate.agent_id !== req.agent.id) {
        return res.status(404).render('pages/404', { title: 'Candidate Profile Not Found' });
      }
      if (!req.files || Object.keys(req.files).length === 0) {
        return res.redirect(`/agent/candidates/${candidate.id}?docError=${encodeURIComponent('Please select at least one document file to upload.')}`);
      }
      const updatedCandidate = await candidatePortalService.appendCandidateDocuments(candidate, req.files, `agent:${req.agent.username}`, req.body);
      await db.flushCloudWrites();
      const uploadedCount = Object.values(req.files || {}).reduce((sum, list) => sum + (Array.isArray(list) ? list.length : 0), 0);
      const uploadedFiles = Array.isArray(updatedCandidate && updatedCandidate.documents)
        ? updatedCandidate.documents.slice(-Math.max(1, uploadedCount))
        : [];
      alertService.dispatchAgentAlert({
        eventType: 'uploadCandidateDocuments',
        agent: req.agent,
        candidate: updatedCandidate || candidate,
        uploadedFiles,
        pdfUrl: updatedCandidate ? updatedCandidate.merged_dossier_pdf : candidate.merged_dossier_pdf,
        baseUrl: alertService.resolveBaseUrl(req)
      }).catch(() => {});
      res.redirect(`/agent/candidates/${candidate.id}?docsUploaded=true`);
    } catch (err) {
      res.redirect(`/agent/candidates/${req.params.id}?docError=${encodeURIComponent(err.message)}`);
    }
  },

  // Merge All or Selected Documents into Single Master PDF (Agent Action)
  async mergeCandidateDocuments(req, res) {
    try {
      const candidate = Lead.findById(req.params.id);
      if (!candidate || candidate.agent_id !== req.agent.id) {
        return res.status(404).render('pages/404', { title: 'Candidate Profile Not Found' });
      }
      const mergedCandidate = await candidatePortalService.mergeCandidateDocuments(candidate, {
        selectedDocIds: req.body.docIds,
        includeCoverSheet: req.body.include_cover_sheet !== '0'
      });
      await db.flushCloudWrites();
      alertService.dispatchAgentAlert({
        eventType: 'mergeCandidateDocuments',
        agent: req.agent,
        candidate: mergedCandidate || candidate,
        uploadedFiles: Array.isArray(mergedCandidate && mergedCandidate.documents) ? mergedCandidate.documents : [],
        pdfUrl: mergedCandidate ? mergedCandidate.merged_dossier_pdf : candidate.merged_dossier_pdf,
        baseUrl: alertService.resolveBaseUrl(req)
      }).catch(() => {});
      res.redirect(`/agent/candidates/${candidate.id}?merged=true`);
    } catch (err) {
      res.redirect(`/agent/candidates/${req.params.id}?docError=${encodeURIComponent(err.message)}`);
    }
  },

  // Remove Individual Document from Vault & Refresh Master PDF (Agent Action)
  async deleteCandidateDocument(req, res) {
    try {
      const candidate = Lead.findById(req.params.id);
      if (!candidate || candidate.agent_id !== req.agent.id) {
        return res.status(404).render('pages/404', { title: 'Candidate Profile Not Found' });
      }
      await candidatePortalService.removeCandidateDocument(candidate, req.body.docKey);
      await db.flushCloudWrites();
      res.redirect(`/agent/candidates/${candidate.id}?docDeleted=true`);
    } catch (err) {
      res.redirect(`/agent/candidates/${req.params.id}?docError=${encodeURIComponent(err.message)}`);
    }
  },

  // Update Candidate Status / Report Backout (Agent Action)
  async updateCandidateStatus(req, res, next) {
    try {
      const candidate = Lead.findById(req.params.id);
      if (!candidate || candidate.agent_id !== req.agent.id) {
        return res.status(404).render('pages/404', { title: 'Candidate Profile Not Found' });
      }

      const { status, reason, notes } = req.body;
      const agentIdentifier = `${req.agent.name} (${req.agent.agency_name})`;

      if (status === 'Backed Out') {
        const backoutReason = (reason || notes || '').trim() || 'Candidate backed out / no longer available';
        Lead.markBackedOut(candidate.id, backoutReason, agentIdentifier);

        // Send immediate URGENT alert notification to Admin
        Notification.create({
          type: 'candidate_backout',
          title: `🚨 Candidate Backed Out: ${candidate.full_name}`,
          message: `Agent ${req.agent.agency_name} reported that candidate #${candidate.id} (${candidate.full_name}, ${candidate.trade}) has BACKED OUT. Reason: "${backoutReason}"`,
          lead_id: candidate.id,
          agent_id: req.agent.id,
          agent_name: req.agent.agency_name,
          priority: 'urgent',
          metadata: {
            candidate_name: candidate.full_name,
            phone: candidate.phone,
            trade: candidate.trade,
            reason: backoutReason
          }
        });

        await db.flushCloudWrites();
        alertService.dispatchAgentAlert({
          eventType: 'backout',
          agent: req.agent,
          candidate,
          backoutReason,
          baseUrl: alertService.resolveBaseUrl(req)
        }).catch(() => {});
      } else {
        Lead.updateStatus(candidate.id, status, notes ? `[Agent update: ${notes}]` : null);

        Notification.create({
          type: 'status_update',
          title: `Candidate Stage Update: ${candidate.full_name}`,
          message: `Agent ${req.agent.agency_name} updated candidate #${candidate.id} to "${status}".`,
          lead_id: candidate.id,
          agent_id: req.agent.id,
          agent_name: req.agent.agency_name,
          priority: 'normal'
        });

        await db.flushCloudWrites();
      }

      res.redirect(`/agent/candidates/${candidate.id}?statusUpdated=true`);
    } catch (err) {
      next(err);
    }
  },

  // Public Verified Agent Profile Page ([username].url or /agency/:username)
  async showAgencyProfile(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 10000 }).catch(() => {});
      const username = req.params.username || (req.subdomainAgent ? req.subdomainAgent.username : null);
      if (!username) {
        return res.status(404).render('pages/404', { title: 'Agent Profile Not Found' });
      }

      const agent = Agent.findByUsername(username);
      if (!agent || agent.status !== 'active') {
        return res.status(404).render('pages/404', { title: 'Partner Agency Not Found or Inactive' });
      }

      res.render('pages/agent-profile', {
        title: `${agent.agency_name} | Official Recruitment Partner | NG Global`,
        agent,
        submitted: req.query.applied === 'true'
      });
    } catch (err) {
      next(err);
    }
  },

  // Public candidate submission via Agent Landing Page
  async handlePublicCandidateApplication(req, res, next) {
    try {
      await db.ensureFresh({ minIntervalMs: 10000 }).catch(() => {});
      const { username } = req.params;
      const agent = Agent.findByUsername(username);
      if (!agent || agent.status !== 'active') {
        return res.status(404).json({ success: false, message: 'Agent partner not active.' });
      }

      const full_name = String(req.body.full_name || '').trim();
      const phone = String(req.body.phone || '').trim();
      if (!full_name || !phone) {
        return res.status(400).json({ success: false, message: 'Full Name and Phone number are required.' });
      }
      const { trade, city, experience } = req.body;
      const candidate = Lead.create({
        full_name,
        phone,
        trade: (trade || 'General Trade').trim(),
        city: (city || 'Not Specified').trim(),
        experience: (experience || '1 to 2 Years').trim(),
        source: 'agent_public_profile',
        agent_id: agent.id,
        agent_username: agent.username,
        status: 'New',
        notes: `Applied through verified partner agent page: ${agent.agency_name} (${agent.city}, ${agent.state})`
      });

      Agent.incrementCandidateCount(agent.id);
      Notification.create({
        type: 'new_confirmed_candidate',
        title: `New Partner Page Application: ${candidate.full_name}`,
        message: `Candidate ${candidate.full_name} (${candidate.trade}) applied via partner page ${agent.agency_name}.`,
        lead_id: candidate.id,
        agent_id: agent.id,
        agent_name: agent.agency_name,
        priority: 'high'
      });
      await db.flushCloudWrites();
      alertService.dispatchAgentAlert({
        eventType: 'createCandidate',
        agent,
        candidate,
        uploadedFiles: [],
        baseUrl: alertService.resolveBaseUrl(req)
      }).catch(() => {});

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: 'Application submitted directly to partner agent.' });
      }

      if (req.subdomainAgent || (req.headers.host && req.headers.host.toLowerCase().startsWith(agent.username.toLowerCase()))) {
        return res.redirect('/?applied=true');
      }
      res.redirect(`/agency/${agent.username}?applied=true`);
    } catch (err) {
      next(err);
    }
  }
};

module.exports = agentController;
