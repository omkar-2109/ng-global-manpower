const express = require('express');
const router = express.Router();
const pageController = require('../controllers/pageController');

router.get('/', pageController.getHomePage);
router.get('/jobs', pageController.getJobsPage);
router.get('/jobs/:id', pageController.getJobDetailPage);
router.get('/jobs/:id/apply', pageController.getJobApplyPage);

router.get('/employers', pageController.getEmployersPage);
router.get('/b2b', (req, res) => res.redirect(301, '/employers'));
router.get('/b2b-collaborations', (req, res) => res.redirect(301, '/employers'));
router.get('/partners', (req, res) => res.redirect(301, '/employers'));
router.get('/for-employers', (req, res) => res.redirect(301, '/employers'));

router.get('/contact', pageController.getContactPage);
router.get('/about', (req, res) => res.redirect('/#about-ng-global'));
router.get('/privacy-policy', pageController.getPrivacyPolicyPage);
router.get('/terms-and-conditions', pageController.getTermsPage);

// SEO routes
router.get('/sitemap.xml', pageController.getSitemapXml);
router.get('/robots.txt', pageController.getRobotsTxt);

// Quick redirect to fraud advisory section
router.get('/fraud-advisory', (req, res) => {
  res.redirect('/#fraud-advisory');
});

// Quick redirect to eligibility wizard
router.get('/apply', (req, res) => {
  res.redirect('/#lead-funnel');
});

module.exports = router;
