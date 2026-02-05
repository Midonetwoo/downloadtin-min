const socket = io();
const LOCAL_KEY = 'downloadtin_jobs_v1';

function saveJobsLocal(list) { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(list)); } catch (e) {} }

function loadJobsLocal() { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch (e) { return []; } }

function extractYouTubeId(url) {
  const m = url.match(/(?:v=|\/embed\/|\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

// Vue app
const App = {
  data() {
    return {
      form: { output: '', url: '', start: '00:00:00', end: '00:00:10', format: 'mp4', quality: 'best' },
      queue: loadJobsLocal(),
      history: [],
    };
  },
  methods: {
    removeLocal(i) { this.queue.splice(i,1); saveJobsLocal(this.queue); },
    updateOrInsert(jobId, patch) {
      const idx = this.history.findIndex(h => h.jobId === jobId);
      if (idx !== -1) {
        Object.assign(this.history[idx], patch);
      } else {
        const newJob = Object.assign({ jobId }, patch);
        this.history.unshift(newJob);
      }
    },
    addLocal() {
      if (!this.form.url) return alert('URL required');
      // auto-generate output filename if not provided
      let out = this.form.output && this.form.output.trim();
      if (!out) {
        const id = this.extractYouTubeId(this.form.url) || Date.now().toString(36);
        out = `${id}-${Date.now().toString(36)}`;
      }
      const job = {
        jobId: 'local-' + Date.now().toString(36),
        output_filename: out,
        youtube_url: this.form.url,
        start_time: this.form.start,
        end_time: this.form.end,
        format: this.form.format,
        quality: this.form.quality,
        state: 'local'
      };
      this.queue.push(job);
      saveJobsLocal(this.queue);
      this.form.url = '';
      this.form.output = '';
    },
    async submitAll() {
      if (this.queue.length === 0) return alert('Add at least one job');
      // submit jobs to server; map local fields to server-expected fields
      const jobsToSend = this.queue.map(j => ({ output_filename: j.output_filename, youtube_url: j.youtube_url, start_time: j.start_time, end_time: j.end_time, format: j.format, quality: j.quality, jobId: j.jobId }));
      const res = await fetch('/api/download', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jobs: jobsToSend }) });
      const data = await res.json();
      this.queue = [];
      saveJobsLocal(this.queue);
      this.fetchHistory();
    },
    async cancelJob(jobId) {
      await fetch('/api/cancel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jobId }) });
    },
    async fetchHistory() {
      const res = await fetch('/api/jobs');
      const data = await res.json();
      this.history = data.jobs.sort((a,b)=> new Date(b.createdAt||0) - new Date(a.createdAt||0));
    },
    extractYouTubeId(url) {
      const m = url.match(/(?:v=|\/embed\/|\.be\/)([A-Za-z0-9_-]{11})/);
      return m ? m[1] : null;
    }
  },
  mounted() {
    this.fetchHistory();
  }
};

const vm = Vue.createApp(App).mount('#app');

// socket events update history in real-time by mutating Vue state
socket.on('job_created', (d) => { try { vm.updateOrInsert(d.jobId, d.job); } catch(e){} });
socket.on('job_progress', (d) => { try { vm.updateOrInsert(d.jobId, { state: d.state || 'downloading', lastProgress: { percent: d.percent || 0, speed: d.speed || '', eta: d.eta || '' }, updatedAt: new Date().toISOString() }); } catch(e){} });
socket.on('job_completed', (d) => { try { vm.updateOrInsert(d.jobId, { state: 'done', file: d.file, completedAt: new Date().toISOString() }); } catch(e){} });
socket.on('job_error', (d) => { try { vm.updateOrInsert(d.jobId, { state: 'error', error: d.error, updatedAt: new Date().toISOString() }); } catch(e){} });
socket.on('job_cancelled', (d) => { try { vm.updateOrInsert(d.jobId, { state: 'cancelled', updatedAt: new Date().toISOString() }); } catch(e){} });

// periodic refresh as a fallback
setInterval(()=>{ try { vm.fetchHistory(); } catch(e){} }, 30000);

// socket events update history
socket.on('job_created', () => { /* handled by fetch */ setTimeout(()=>{ /* slight delay */ },100); });
socket.on('job_progress', (d) => { /* update history live */ /* we rely on polling/fetchHistory for final state */ });
socket.on('job_completed', () => { /* refresh history */ });
socket.on('job_error', () => { });
socket.on('job_cancelled', () => { });

// periodically refresh history so UI stays up-to-date
setInterval(()=>{
  try { document.querySelector && (new Function('return true'))(); } catch(e){}
}, 30000);
