const jobService = require('../services/jobService');
const documentService = require('../services/documentService');
const db = require('../config/db');

function deleteUnusedJobBanner(bannerUrl, excludeJobId = null) {
  if (!bannerUrl || !String(bannerUrl).startsWith('/uploads/job-banners/')) return;
  const cleanUrl = String(bannerUrl).split('?')[0];
  const stillUsed = jobService.getAllJobs().some(j =>
    String(j.id) !== String(excludeJobId) &&
    String(j.image || '').split('?')[0] === cleanUrl
  );
  if (!stillUsed) {
    documentService.deleteJobGraphicFile(cleanUrl);
  }
}

const jobController = {
  // Public API: List active jobs
  getActiveJobs(req, res, next) {
    try {
      const jobs = jobService.getActiveJobs();
      res.json({ success: true, count: jobs.length, jobs });
    } catch (err) {
      next(err);
    }
  },

  // Public API: Get single job details
  getJobById(req, res, next) {
    try {
      const job = jobService.getJobById(req.params.id);
      if (!job) {
        return res.status(404).json({ success: false, message: 'Job not found.' });
      }
      res.json({ success: true, job });
    } catch (err) {
      next(err);
    }
  },

  // Admin: Create job opening
  async createJob(req, res, next) {
    try {
      const jobData = { ...req.body };
      if (req.file) {
        const documentService = require('../services/documentService');
        const graphicUrl = await documentService.processJobGraphic(req.file);
        if (graphicUrl) jobData.image = graphicUrl;
      }

      const job = jobService.createJob(jobData);
      await db.flushCloudWrites();

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.status(201).json({ success: true, message: 'Job opening published.', job });
      }
      res.redirect('/admin/jobs?created=true');
    } catch (err) {
      next(err);
    }
  },

  // Admin: Update job opening
  async updateJob(req, res, next) {
    try {
      const { id } = req.params;
      const existing = jobService.getJobById(id);
      const jobData = { ...req.body };
      if (req.file) {
        const graphicUrl = await documentService.processJobGraphic(req.file);
        if (graphicUrl) {
          jobData.image = graphicUrl;
          if (existing && existing.image && existing.image !== graphicUrl) {
            deleteUnusedJobBanner(existing.image, id);
          }
        }
      }

      const updated = jobService.updateJob(id, jobData);
      await db.flushCloudWrites();

      if (!updated) {
        return res.status(404).json({ success: false, message: 'Job not found.' });
      }

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: 'Job updated.', job: updated });
      }
      res.redirect('/admin/jobs?updated=true');
    } catch (err) {
      next(err);
    }
  },

  // Admin: Delete/Archive job
  async deleteJob(req, res, next) {
    try {
      const { id } = req.params;
      const existing = jobService.getJobById(id);
      jobService.deleteJob(id);
      if (existing && existing.image) {
        deleteUnusedJobBanner(existing.image, id);
      }
      await db.flushCloudWrites();

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: 'Job removed.' });
      }
      res.redirect('/admin/jobs?deleted=true');
    } catch (err) {
      next(err);
    }
  },

  // Admin: Bulk delete multiple jobs
  async deleteBulkJobs(req, res, next) {
    try {
      let ids = req.body.jobIds;
      if (!ids) {
        if (req.xhr || req.headers.accept?.includes('json')) {
          return res.status(400).json({ success: false, message: 'No job IDs selected.' });
        }
        return res.redirect('/admin/jobs');
      }

      if (typeof ids === 'string') {
        ids = ids.split(',').map(s => s.trim()).filter(Boolean);
      } else if (!Array.isArray(ids)) {
        ids = [ids];
      }

      const bannersToCheck = ids
        .map(id => jobService.getJobById(id))
        .filter(Boolean)
        .map(j => ({ id: j.id, image: j.image }));

      const deletedCount = jobService.deleteBulkJobs(ids);
      bannersToCheck.forEach(item => deleteUnusedJobBanner(item.image, item.id));
      await db.flushCloudWrites();

      if (req.xhr || req.headers.accept?.includes('json')) {
        return res.json({ success: true, message: `Successfully deleted ${deletedCount} job opening(s).`, deletedCount });
      }
      res.redirect(`/admin/jobs?bulk_deleted=${deletedCount}`);
    } catch (err) {
      next(err);
    }
  }
};

module.exports = jobController;
