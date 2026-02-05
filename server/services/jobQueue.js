const fs = require('fs');
const path = require('path');
const socket = require('../socket');
const ytdlp = require('./ytdlpService');
const db = require('./db');

const downloadsDir = path.join(__dirname, '..', 'downloads');
if (!fs.existsSync(downloadsDir)) fs.mkdirSync(downloadsDir, { recursive: true });

const queue = [];
let running = false;
let current = null;

function emit(event, data) {
  socket.emit(event, data);
}

async function addJob(job) {
  job.state = 'pending';
  job.createdAt = new Date().toISOString();
  await db.addJob(job);
  queue.push(job);
  emit('job_created', { jobId: job.jobId, job });
  processNext();
}

async function loadPending() {
  try {
    const pending = await db.getPendingJobs();
    pending.forEach((j) => queue.push(j));
    if (pending.length) console.log('Loaded', pending.length, 'pending jobs from DB');
    setImmediate(processNext);
  } catch (e) {
    // ignore
  }
}

// load pending jobs on startup
loadPending();

async function processNext() {
  if (running) return;
  const job = queue.shift();
  if (!job) return;
  running = true;
  current = { job };

  emit('job_progress', { jobId: job.jobId, state: 'downloading', percent: 0 });
  await db.updateJob(job.jobId, { state: 'downloading', startedAt: new Date().toISOString() });

  try {
    const { proc, promise } = ytdlp.startYtdlpJob(job, async (progress) => {
      emit('job_progress', { jobId: job.jobId, state: 'downloading', percent: progress.percent, speed: progress.speed, eta: progress.eta });
      // persist progress occasionally (cheap write)
      await db.updateJob(job.jobId, { lastProgress: { percent: progress.percent, speed: progress.speed, eta: progress.eta }, updatedAt: new Date().toISOString() });
    });

    current.proc = proc;

    await promise;

    const ext = job.format === 'mp3' ? 'mp3' : 'mp4';
    const fileUrl = `/downloads/${job.output_filename}.${ext}`;
    await db.updateJob(job.jobId, { state: 'done', file: fileUrl, completedAt: new Date().toISOString() });
    emit('job_completed', { jobId: job.jobId, file: fileUrl });
  } catch (err) {
    if (err && err.message === 'cancelled') {
      await db.updateJob(job.jobId, { state: 'cancelled', updatedAt: new Date().toISOString() });
      emit('job_cancelled', { jobId: job.jobId });
    } else {
      await db.updateJob(job.jobId, { state: 'error', error: err.message, updatedAt: new Date().toISOString() });
      emit('job_error', { jobId: job.jobId, error: err.message });
    }
  } finally {
    running = false;
    current = null;
    // process next in queue
    setImmediate(processNext);
  }
}

function cancelJob(jobId) {
  // if in queue, remove
  const idx = queue.findIndex((j) => j.jobId === jobId);
  if (idx !== -1) {
    queue.splice(idx, 1);
    db.updateJob(jobId, { state: 'cancelled', updatedAt: new Date().toISOString() });
    emit('job_cancelled', { jobId });
    return true;
  }

  // if currently running
  if (current && current.job.jobId === jobId && current.proc) {
    try {
      current.proc.kill('SIGTERM');
      // db update will be done in catch handler when process closes
      return true;
    } catch (e) {
      return false;
    }
  }

  return false;
}

module.exports = { addJob, cancelJob };
