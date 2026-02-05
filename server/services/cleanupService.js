const fs = require('fs').promises;
const path = require('path');

let timer = null;

async function cleanupOnce({ downloadsDir, ttlHours = 24 }) {
  try {
    const files = await fs.readdir(downloadsDir);
    const now = Date.now();
    const ttl = ttlHours * 3600 * 1000;
    await Promise.all(
      files.map(async (f) => {
        try {
          const fp = path.join(downloadsDir, f);
          const st = await fs.stat(fp);
          if (now - st.mtimeMs > ttl) {
            await fs.unlink(fp);
            console.log('deleted', fp);
          }
        } catch (e) {
          // ignore per-file errors
        }
      })
    );
  } catch (e) {
    // ignore directory errors
  }
}

function start({ downloadsDir, ttlHours = 24, intervalHours = 24 }) {
  if (timer) return;
  // run immediately
  cleanupOnce({ downloadsDir, ttlHours });
  timer = setInterval(() => cleanupOnce({ downloadsDir, ttlHours }), intervalHours * 3600 * 1000);
}

function stop() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
}

module.exports = { start, stop };
