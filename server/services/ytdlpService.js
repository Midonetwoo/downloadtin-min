const { spawn } = require('child_process');
const path = require('path');

function parseProgressChunk(chunk) {
  const s = chunk.toString();
  // try to find a percentage like 12.3% or 5%
  const m = s.match(/(\d{1,3}(?:\.\d+)?)%/);
  if (m) return parseFloat(m[1]);
  return null;
}

function startYtdlpJob(job, onProgress) {
  const start = job.start_time || '00:00:00';
  const end = job.end_time || '';
  const range = end ? `*${start}-${end}` : `*${start}-`;

  const outDir = path.join(__dirname, '..', 'downloads');
  // choose extension placeholder based on requested format
  const isAudio = job.format === 'mp3';
  const output = `${outDir}/${job.output_filename}.%(ext)s`;

  // Use a progress template so we can reliably parse structured progress lines
  // Fields: percent|total_bytes|downloaded_bytes|speed|eta
  const progressTemplate = '%(progress._percent_str)s|%(progress.total_bytes)s|%(progress.downloaded_bytes)s|%(progress.speed)s|%(progress.eta)s';
  // determine format selection based on job.format and job.quality
  let args = ['--newline', `--download-sections`, range, '--progress-template', progressTemplate, '-o', output, job.youtube_url];

  if (isAudio) {
    // extract audio to mp3
    args = ['--newline', `--download-sections`, range, '--extract-audio', '--audio-format', 'mp3', '--progress-template', progressTemplate, '-o', output, job.youtube_url];
  } else {
    // video output (mp4)
    const quality = (job.quality || 'best').toString();
    let formatSelector = 'bv*+ba/b';
    if (quality === '360p') formatSelector = 'bestvideo[height<=360]+bestaudio/best[height<=360]';
    else if (quality === '480p') formatSelector = 'bestvideo[height<=480]+bestaudio/best[height<=480]';
    else if (quality === '720p') formatSelector = 'bestvideo[height<=720]+bestaudio/best[height<=720]';
    else if (quality === '1080p') formatSelector = 'bestvideo[height<=1080]+bestaudio/best[height<=1080]';
    else if (quality === 'best') formatSelector = 'bv*+ba/b';

    args = ['--newline', `--download-sections`, range, '-f', formatSelector, '--merge-output-format', 'mp4', '--progress-template', progressTemplate, '-o', output, job.youtube_url];
  }

  const proc = spawn('yt-dlp', args, { stdio: ['ignore', 'pipe', 'pipe'] });

  const promise = new Promise((resolve, reject) => {
    function handleChunk(chunk) {
      const s = chunk.toString().trim();
      // expected format from progress-template: "12.3%|12345|1500|12.3KiB/s|00:01"
      if (s.includes('|')) {
        const parts = s.split('|');
        if (parts.length >= 5) {
          const percentStr = parts[0] || '';
          const percent = parseFloat(percentStr.replace('%', '')) || 0;
          const total = parts[1] ? parseInt(parts[1], 10) || null : null;
          const downloaded = parts[2] ? parseInt(parts[2], 10) || null : null;
          const speed = parts[3] || null;
          const eta = parts[4] || null;
          onProgress({ percent, total, downloaded, speed, eta, raw: s });
          return;
        }
      }

      // fallback: try to parse any percentage in the chunk
      const p = parseProgressChunk(chunk);
      if (p !== null) onProgress({ percent: p, raw: s });
    }

    proc.stdout.on('data', handleChunk);
    proc.stderr.on('data', handleChunk);

    proc.on('error', (err) => reject(err));
    proc.on('close', (code, signal) => {
      if (signal === 'SIGTERM') return reject(new Error('cancelled'));
      if (code === 0) return resolve({ code });
      return reject(new Error(`yt-dlp exited ${code}`));
    });
  });

  return { proc, promise };
}

module.exports = { startYtdlpJob };
