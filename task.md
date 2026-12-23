# Task Checklist — Prime Galaxy DJ

- [x] Scaffold Vite 6 + React 19 + strict TypeScript 5.7 + Vitest 3 + ESLint 9 flat config
- [x] Implement pure domain core (`src/core/primes.ts`, `src/core/audioMath.ts`)
- [x] Implement Web Audio DJ Beat Synth (4 grooves), Visual Demo Pulse, and Live Mic engine (`src/audio/synthEngine.ts`)
- [x] Implement 60 FPS additive-glow Galaxy Visual Engine with 4 palettes, 3D tilt, and 15s WebM recording (`src/visuals/galaxyRenderer.ts`)
- [x] Build responsive glassmorphic DJ Performance Deck, live telemetry + 24-bar FFT meter, keyboard shortcuts, and Math Primer modal (`src/App.tsx`, `src/components/MathModal.tsx`, `src/styles/app.css`)
- [x] Build zero-runtime-dependency Node 22 HTTP server (`server/index.ts`) with `/api/health` and security headers
- [x] Generate Favicon & Social Meta Pack (`favicon.svg`, `favicon.ico`, `favicon-32x32.png`, `apple-touch-icon.png`, `og-card.svg`)
- [x] Package self-deployment configs (`Dockerfile`, `.dockerignore`, `.gcloudignore`, `docker-compose.yml`, `scripts/deploy-cloud-run.sh`, `.github/workflows/ci.yml`, `.github/workflows/pages.yml`)
- [x] Write comprehensive documentation (`README.md`, `LICENSE`, `project.md`, `task.md`, `ACTIVITY_LOG.md`, `AGENTS.md`)
- [x] Write thorough unit tests (`tests/unit/primes.test.ts`, `tests/unit/audioMath.test.ts`)
- [x] Run full verification (`npm install`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, local server `/api/health` check)
