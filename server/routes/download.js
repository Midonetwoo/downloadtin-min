const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const sanitize = require('sanitize-filename');
const jobQueue = require('../services/jobQueue');
const db = require('../services/db');

router.post('/download', (req, res) => {
  const jobs = req.body.jobs;
  if (!Array.isArray(jobs) || jobs.length === 0) {
    return res.status(400).json({ error: 'jobs must be a non-empty array' });
  }

  const created = jobs.map((j) => {
    const jobId = uuidv4();
    const output_filename = sanitize(j.output_filename || `output-${jobId}`);
    const job = {
      jobId,
      output_filename,
      youtube_url: j.youtube_url,
      start_time: j.start_time,
      end_time: j.end_time,
      format: j.format || 'mp4',
      quality: j.quality || 'best',
    };
    jobQueue.addJob(job);
    return { jobId };
  });

  res.json({ created });
});

router.post('/cancel', (req, res) => {
  const { jobId } = req.body;
  if (!jobId) return res.status(400).json({ error: 'jobId required' });
  const ok = jobQueue.cancelJob(jobId);
  res.json({ cancelled: ok });
});

router.get('/jobs', async (req, res) => {
  const jobs = await db.getJobs();
  res.json({ jobs });
});

module.exports = router;
