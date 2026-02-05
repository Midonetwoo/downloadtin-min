# Downloadtin (Private)

A minimal, self-hosted YouTube downloader and video clipper. Download clips from YouTube with selectable quality and format (MP4/MP3).

## Features

- **YouTube Preview** — Paste a URL and see a live embed preview instantly
- **Batch Clipping** — Queue multiple clips with custom start/end times
- **Format & Quality Options** — Choose MP4 (video) or MP3 (audio); select quality (360p, 480p, 720p, 1080p, Original/Best)
- **Real-Time Progress** — Watch downloads with live percent/speed/ETA updates via WebSocket
- **Job Persistence** — Jobs survive server restarts (saved to `jobs.json`)
- **Local Queue** — Queue clips in the browser (localStorage), then submit in batch
- **Job History** — View all past jobs with download links

## Tech Stack

- **Backend:** Node.js + Express + Socket.IO
- **Frontend:** Vue 3 + vanilla JavaScript
- **Download:** yt-dlp + ffmpeg
- **Storage:** JSON file (no DB required)

## Requirements

- **Node.js** 18+ (with npm)
- **yt-dlp** (in system PATH)
- **ffmpeg** (in system PATH)

On Windows, install via:
```powershell
winget install yt-dlp
winget install ffmpeg
```

On macOS/Linux:
```bash
brew install yt-dlp ffmpeg
# or
apt-get install yt-dlp ffmpeg
```

## Installation

```bash
git clone <your-repo-url>
cd Downloadtin-min
npm install
```

## Running

```bash
npm start
```

Then open **http://localhost:3000** in your browser.

## Usage

1. **Paste YouTube URL** in the input field → preview auto-loads
2. **Choose Format** (MP4 or MP3)
3. **Choose Quality** (360p, 480p, 720p, 1080p, or Original)
4. **Set Start/End Times** (HH:MM:SS, optional for full video)
5. **Click "Add"** to queue the clip locally
6. **Click "Submit Jobs"** to send queued clips to the server
7. **View History** panel — watch real-time progress
8. **Download** the MP4/MP3 when finished

## Project Structure

```
.
├── server/
│   ├── index.js                 (main entry)
│   ├── socket.js                (Socket.IO setup)
│   ├── routes/
│   │   └── download.js          (API routes)
│   ├── services/
│   │   ├── jobQueue.js          (job queue & processing)
│   │   ├── ytdlpService.js      (yt-dlp wrapper)
│   │   ├── cleanupService.js    (auto-cleanup old files)
│   │   └── db.js                (JSON file DB)
│   ├── downloads/               (output directory)
│   └── jobs.json                (job history, auto-created)
├── client/
│   ├── index.html               (Vue app)
│   └── script.js                (Vue logic)
├── package.json
└── README.md
```

## API Endpoints

- `POST /api/download` — Submit jobs for processing
  - Body: `{ jobs: [{ youtube_url, output_filename?, start_time?, end_time?, format?, quality? }, ...] }`
  - Returns: `{ created: [{ jobId }, ...] }`

- `GET /api/jobs` — Fetch all jobs with history
  - Returns: `{ jobs: [...] }`

- `POST /api/cancel` — Cancel a running or queued job
  - Body: `{ jobId }`
  - Returns: `{ cancelled: true/false }`

## WebSocket Events

The server emits real-time job updates via Socket.IO:

- `job_created` — Job queued
- `job_progress` — Download in progress (includes percent, speed, eta)
- `job_completed` — Download finished (includes file URL)
- `job_error` — Job failed
- `job_cancelled` — Job cancelled

## Configuration

- **Port:** `process.env.PORT` (default: 3000)
- **Auto-Cleanup TTL:** 24 hours (edit `server/index.js`)
- **Downloads Dir:** `server/downloads/` (auto-created)

## Notes

- This is a **private tool** for personal/internal use only.
- Input validation and filename sanitization are applied server-side.
- yt-dlp progress is parsed and streamed in real-time.
- Jobs are persisted to `jobs.json` (async writes, fine for small-scale use).
- Old downloaded files are auto-deleted after 24 hours.

## Troubleshooting

**"yt-dlp not found"**
- Ensure yt-dlp is installed and in PATH: `yt-dlp --version`

**"ffmpeg not found"**
- Ensure ffmpeg is installed and in PATH: `ffmpeg -version`

**"Cannot connect to localhost:3000"**
- Check that the server started without errors: `npm start`
- Ensure port 3000 is not in use: `netstat -ano | findstr :3000` (Windows)

**Jobs not persisting**
- Check `server/jobs.json` permissions
- Restart the server and recheck

## Future Ideas

- SQLite DB for better transactional safety (requires build tools on Windows)
- Slider UI for visual start/end time selection
- Clip library / saved presets
- Authentication (if deployed on a shared network)
- Output format customization (bitrate, codec selection)

## License

Private. For personal/internal use only.
