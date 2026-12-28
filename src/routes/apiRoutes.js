const express = require('express');
const router = express.Router();
const leadController = require('../controllers/leadController');
const jobController = require('../controllers/jobController');
const documentService = require('../services/documentService');
const currencyService = require('../services/currencyService');
const { requireAuth } = require('../middleware/authMiddleware');
const { leadSubmissionLimiter } = require('../middleware/rateLimiter');
const { validate, leadValidation, jobValidation, employerInquiryValidation } = require('../middleware/validator');

// Public API endpoints
router.post('/v1/leads', leadSubmissionLimiter, documentService.handlePublicResumeUpload, validate(leadValidation), leadController.submitLead);
router.post('/v1/employers/inquire', leadSubmissionLimiter, documentService.handleEmployerMandateUpload, validate(employerInquiryValidation), leadController.submitEmployerInquiry);
router.get('/v1/jobs', jobController.getActiveJobs);
router.get('/v1/jobs/:id', jobController.getJobById);
router.get('/v1/currency/rates', async (req, res) => {
  try {
    const snapshot = await currencyService.getRatesSnapshot();
    res.json({ success: true, ...snapshot });
  } catch (err) {
    res.json({ success: true, ...currencyService.getCachedSnapshotSync() });
  }
});

// Protected Admin API endpoints
router.get('/v1/admin/leads', requireAuth, leadController.getLeads);
router.patch('/v1/admin/leads/:id', requireAuth, leadController.updateStatus);
router.delete('/v1/admin/leads/:id', requireAuth, leadController.deleteLead);

router.post('/v1/admin/jobs', requireAuth, validate(jobValidation), jobController.createJob);
router.put('/v1/admin/jobs/:id', requireAuth, jobController.updateJob);
router.delete('/v1/admin/jobs/:id', requireAuth, jobController.deleteJob);

module.exports = router;
