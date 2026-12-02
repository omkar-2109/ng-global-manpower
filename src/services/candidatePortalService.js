const Lead = require('../models/Lead');
const Agent = require('../models/Agent');
const Notification = require('../models/Notification');
const jobService = require('./jobService');
const documentService = require('./documentService');

const STANDARD_COUNTRIES = [
  'Germany',
  'Netherlands',
  'Poland',
  'Romania',
  'Croatia',
  'United Kingdom (UK)',
  'Saudi Arabia (NEOM / Riyadh / Jeddah)',
  'United Arab Emirates (Dubai / Abu Dhabi)',
  'Qatar (Doha)',
  'Kuwait',
  'Oman',
  'Bahrain',
  'Singapore (Work Permit / S-Pass)',
  'Malaysia',
  'United States (H-2B)',
  'New Zealand & Australia'
];

const candidatePortalService = {
  STANDARD_COUNTRIES,

  getActiveJobsForForm() {
    return jobService.getActiveJobs().map(j => ({
      id: j.id,
      job_code: j.job_code,
      title: j.title,
      country: j.country,
      flag: j.flag || '🌐',
      category: j.category,
      salary_foreign: j.salary_foreign || '',
      salary_inr: j.salary_inr || ''
    }));
  },

  resolveJobAndDestination(body = {}) {
    const jobLookupKey = (body.job_code || body.job_id || '').trim();
    const matchedJob = jobLookupKey && jobLookupKey !== '__custom__'
      ? jobService.getJobByCodeOrId(jobLookupKey)
      : null;

    const trade = (body.trade || '').trim() || (matchedJob ? matchedJob.title : '');
    const destination = (body.destination || '').trim() || (matchedJob ? matchedJob.country : 'Gulf Countries');
    const job_code = matchedJob ? matchedJob.job_code : (jobLookupKey && jobLookupKey !== '__custom__' ? jobLookupKey : null);
    const job_title = (body.job_title || '').trim() || (matchedJob ? matchedJob.title : trade);

    return { matchedJob, job_code, job_title, trade, destination };
  },

  /**
   * Create candidate from either Agent Portal (/agent/candidates) or Recruiter CRM (/admin/leads)
   */
  async createCandidateWithDossier(body, filesByField, options = {}) {
    const {
      full_name, phone, whatsapp, email, experience,
      city, state, nationality, passport_no, passport_expiry,
      dob, gamca_status, notes, current_designation, expected_salary
    } = body;

    const { matchedJob, job_code, job_title, trade, destination } = this.resolveJobAndDestination(body);

    if (!full_name || !phone || !trade) {
      throw new Error('Full Name, Contact Phone, and Position / Trade Applied are required.');
    }

    let agentRecord = options.agent || null;
    if (!agentRecord && body.agent_id) {
      agentRecord = Agent.findById(body.agent_id);
    }

    const uploadedBy = agentRecord ? `agent:${agentRecord.username}` : 'admin';

    let processedFiles = [];
    let candidateFolder = null;
    if (filesByField && Object.keys(filesByField).length > 0) {
      const result = await documentService.processCandidateFiles(full_name, filesByField, null, uploadedBy);
      processedFiles = result.files;
      candidateFolder = result.candidateFolder;
    }

    const tempCandidateInfo = {
      full_name,
      phone,
      trade,
      job_code,
      job_title,
      destination,
      experience: experience || '1 to 2 Years',
      passport_no,
      passport_expiry,
      gamca_status: gamca_status || 'Pending',
      city: city || 'Not Specified',
      state: state || '',
      nationality: nationality || 'Indian',
      agent_username: agentRecord ? agentRecord.username : null
    };

    let compiledUrl = null;
    let compiledMeta = null;
    if (processedFiles.length > 0 && candidateFolder) {
      const compiled = await documentService.compileCandidateDossier(
        tempCandidateInfo,
        processedFiles,
        candidateFolder,
        { includeCoverSheet: body.include_cover_sheet !== '0' }
      );
      compiledUrl = compiled.url;
      compiledMeta = compiled.meta;
    }

    const isAgentSource = Boolean(agentRecord);
    const defaultNotes = isAgentSource
      ? (notes ? `[Agent: ${agentRecord.name}] ${notes}` : `Submitted via partner agency: ${agentRecord.agency_name}`)
      : (notes || 'Registered directly by NG Global HR Recruiter');

    const candidate = Lead.create({
      full_name: full_name.trim(),
      phone: phone.trim(),
      whatsapp: (whatsapp || phone).trim(),
      email: (email || '').trim(),
      trade,
      destination,
      job_code,
      job_title,
      experience: experience || '1 to 2 Years',
      current_designation: current_designation || '',
      expected_salary: expected_salary || '',
      city: (city || 'Not Specified').trim(),
      state: (state || '').trim(),
      nationality: (nationality || 'Indian').trim(),
      passport_no,
      passport_expiry,
      dob,
      gamca_status: gamca_status || 'Pending',
      source: isAgentSource ? 'agent_portal' : 'admin_portal',
      lead_type: body.lead_type || ((isAgentSource || processedFiles.length > 0) ? 'confirmed_candidate' : 'inquiry_lead'),
      agent_id: agentRecord ? agentRecord.id : null,
      agent_username: agentRecord ? agentRecord.username : null,
      documents: processedFiles,
      merged_dossier_pdf: compiledUrl,
      merged_dossier_meta: compiledMeta,
      status: body.status || (processedFiles.length > 0 || isAgentSource ? 'Confirmed' : 'New'),
      notes: defaultNotes
    });

    if (agentRecord) {
      Agent.incrementCandidateCount(agentRecord.id);
      Notification.create({
        type: 'new_confirmed_candidate',
        title: `New Candidate: ${candidate.full_name}`,
        message: `Partner agency ${agentRecord.agency_name} submitted #NG-${candidate.id} (${candidate.full_name} - ${candidate.trade}${matchedJob ? ' [' + matchedJob.job_code + ']' : ''}) for ${candidate.destination}.`,
        lead_id: candidate.id,
        agent_id: agentRecord.id,
        agent_name: agentRecord.agency_name,
        priority: 'high'
      });
    }

    return candidate;
  },

  /**
   * Append newly uploaded documents onto an existing candidate, compress them, and recompile Master PDF
   */
  async appendCandidateDocuments(candidate, filesByField, uploadedBy = 'portal', body = {}) {
    if (!filesByField || Object.keys(filesByField).length === 0) {
      return candidate;
    }

    const existingFolder = documentService.resolveCandidateSubdir(candidate);
    const { candidateFolder, files } = await documentService.processCandidateFiles(
      candidate.full_name,
      filesByField,
      existingFolder,
      uploadedBy
    );

    let updatedDocs = Array.isArray(candidate.documents) ? [...candidate.documents] : [];
    const singleSlotTypes = new Set(['photo']);

    for (const newDoc of files) {
      if (singleSlotTypes.has(newDoc.type)) {
        updatedDocs.filter(d => d.type === newDoc.type).forEach(old => documentService.deleteCandidateDocFile(old));
        updatedDocs = updatedDocs.filter(d => d.type !== newDoc.type);
      }
      updatedDocs.push(newDoc);
    }

    const { url, meta } = await documentService.compileCandidateDossier(
      { ...candidate, documents: updatedDocs },
      updatedDocs,
      candidateFolder,
      { includeCoverSheet: body.include_cover_sheet !== '0' }
    );

    return Lead.update(candidate.id, {
      documents: updatedDocs,
      merged_dossier_pdf: url || candidate.merged_dossier_pdf,
      merged_dossier_meta: meta || candidate.merged_dossier_meta,
      lead_type: updatedDocs.length > 0 ? 'confirmed_candidate' : candidate.lead_type,
      status: candidate.status === 'New' ? 'Confirmed' : candidate.status
    });
  },

  /**
   * Merge all (or user-selected) documents into a fresh compressed Master PDF dossier
   */
  async mergeCandidateDocuments(candidate, options = {}) {
    const docs = Array.isArray(candidate.documents) ? candidate.documents : [];
    if (docs.length === 0) {
      throw new Error('No uploaded files found for this candidate to merge.');
    }

    const candidateFolder = documentService.resolveCandidateSubdir(candidate);
    let selectedDocIds = options.selectedDocIds;
    if (typeof selectedDocIds === 'string') {
      selectedDocIds = [selectedDocIds];
    }

    const { url, meta } = await documentService.compileCandidateDossier(
      candidate,
      docs,
      candidateFolder,
      {
        selectedDocIds: Array.isArray(selectedDocIds) && selectedDocIds.length > 0 ? selectedDocIds : null,
        includeCoverSheet: options.includeCoverSheet !== false
      }
    );

    if (!url) {
      throw new Error('Could not build a Master PDF from the selected files. Note: Word (.doc/.docx) resumes cannot be binary-merged without a PDF or image scan.');
    }

    return Lead.update(candidate.id, {
      merged_dossier_pdf: url,
      merged_dossier_meta: meta
    });
  },

  /**
   * Remove a single stored document cleanly and recompile remaining Master PDF
   */
  async removeCandidateDocument(candidate, docKey) {
    const docs = Array.isArray(candidate.documents) ? [...candidate.documents] : [];
    const target = docs.find(d => String(d.id || '') === String(docKey) || String(d.filename || '') === String(docKey));
    if (!target) {
      return candidate;
    }

    documentService.deleteCandidateDocFile(target);
    const remaining = docs.filter(d => d !== target);
    const candidateFolder = documentService.resolveCandidateSubdir(candidate);

    if (remaining.length === 0) {
      documentService.removeMasterDossierFile(candidateFolder, candidate.full_name);
      return Lead.update(candidate.id, {
        documents: [],
        merged_dossier_pdf: null,
        merged_dossier_meta: null
      });
    }

    const { url, meta } = await documentService.compileCandidateDossier(
      candidate,
      remaining,
      candidateFolder,
      { includeCoverSheet: true }
    );

    return Lead.update(candidate.id, {
      documents: remaining,
      merged_dossier_pdf: url,
      merged_dossier_meta: meta
    });
  },

  updateCandidateDetails(candidate, body) {
    const { job_code, job_title, trade, destination } = this.resolveJobAndDestination(body);
    return Lead.update(candidate.id, {
      full_name: (body.full_name || candidate.full_name).trim(),
      phone: (body.phone || candidate.phone).trim(),
      whatsapp: (body.whatsapp || body.phone || candidate.whatsapp || candidate.phone).trim(),
      email: body.email !== undefined ? body.email.trim() : (candidate.email || ''),
      job_code: job_code || null,
      job_title: job_title || '',
      trade: trade || candidate.trade,
      destination: destination || candidate.destination,
      experience: body.experience || candidate.experience,
      city: body.city !== undefined ? body.city.trim() : candidate.city,
      state: body.state !== undefined ? body.state.trim() : candidate.state,
      nationality: body.nationality !== undefined ? body.nationality.trim() : candidate.nationality,
      passport_no: body.passport_no ? body.passport_no.trim().toUpperCase() : null,
      passport_expiry: body.passport_expiry || null,
      dob: body.dob || null,
      gamca_status: body.gamca_status || candidate.gamca_status
    });
  }
};

module.exports = candidatePortalService;
