const fs = require('fs').promises;
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'jobs.json');

async function load() {
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return { jobs: [] };
  }
}

async function save(db) {
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

async function getJobs() {
  const db = await load();
  return db.jobs || [];
}

async function addJob(job) {
  const db = await load();
  db.jobs = db.jobs || [];
  db.jobs.push(job);
  await save(db);
  return job;
}

async function updateJob(jobId, patch) {
  const db = await load();
  db.jobs = db.jobs || [];
  const idx = db.jobs.findIndex((j) => j.jobId === jobId);
  if (idx === -1) return null;
  db.jobs[idx] = Object.assign({}, db.jobs[idx], patch);
  await save(db);
  return db.jobs[idx];
}

async function getPendingJobs() {
  const jobs = await getJobs();
  return jobs.filter((j) => j.state === 'pending');
}

module.exports = { getJobs, addJob, updateJob, getPendingJobs };
