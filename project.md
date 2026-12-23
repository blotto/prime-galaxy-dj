# Project Specification: Prime Galaxy DJ

## Vision
**Prime Galaxy DJ** is a standalone, open-source, self-deployable, 100% browser-based music-reactive DJ & VJ prime-number polar galaxy visualizer inspired by Prime Studio's Polar Prime Galaxy exhibit.

## Architecture
- **Frontend**: Vite 6 + React 19 + strict TypeScript 5.7 + Lucide icons (`lucide-react`).
- **Pure Domain Core (`src/core/`)**:
  - `src/core/primes.ts`: Fast Sieve of Eratosthenes (`Uint32Array`, up to 60,000 primes), `eulerTotient(q)`, and 6 curated `CRYSTAL_PRESETS`.
  - `src/core/audioMath.ts`: Pure FFT band extractor (`bass`, `mid`, `treble`, `energy`), exponential smoothing, beat-drop detector, and angular detune math `computeDetunedK`.
- **Audio Engine (`src/audio/synthEngine.ts`)**:
  - Visual Demo Pulse (silent simulated groove active automatically on page load).
  - Real-time Web Audio API DJ Beat Synthesizer with 4 selectable grooves (`Deep House`, `Acid Techno`, `Cosmic Dub`, `Liquid DnB`), 70–180 BPM, dynamics compression, tempo-synced delay bus, and real `AnalyserNode` FFT.
  - Live Microphone / Loopback input (`getUserMedia`) routed to an unmonitored `AnalyserNode` with clean permission & error handling.
- **Visual Engine (`src/visuals/galaxyRenderer.ts`)**:
  - Full-viewport DPR-scaled 60 FPS HTML5 Canvas renderer with additive glow (`lighter`), 8 batched radial color buckets across 4 color themes, configurable motion trail persistence, smooth crystal `q` interpolation, treble star bloom, subtle 3D tilt, and 15-second WebM clip export (`canvas.captureStream` + `MediaRecorder`).
- **Production Server (`server/index.ts`)**:
  - Zero-runtime-dependency Node 22 HTTP server serving `dist/`, `/api/health`, strict security headers (`Permissions-Policy: microphone=(self)`), immutable asset caching, and SPA fallback on `0.0.0.0:${PORT:-8080}`.

## Deployment Targets
- Google Cloud Run (via `scripts/deploy-cloud-run.sh` or `gcloud alpha run deploy --no-build`)
- Docker / Docker Compose (`Dockerfile` + `docker-compose.yml`)
- Static hosts: GitHub Pages (`.github/workflows/pages.yml` with `VITE_BASE_PATH`), Vercel, Netlify, Cloudflare Pages
