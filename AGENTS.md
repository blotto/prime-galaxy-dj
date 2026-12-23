# AGENTS.md — Prime Galaxy DJ

## Repository Overview
Standalone, open-source, browser-based DJ & VJ prime-number polar galaxy visualizer (`Vite 6 + React 19 + TypeScript 5.7 + Node 22`).

## Key Paths
- `src/core/primes.ts` — Pure prime sieve (up to 60K primes), `eulerTotient`, and `CRYSTAL_PRESETS` (zero dependencies).
- `src/core/audioMath.ts` — Pure FFT band extraction, smoothing, beat-drop detection, and detune math (zero dependencies).
- `src/audio/synthEngine.ts` — Web Audio API DJ beat synth (4 grooves), Visual Demo Pulse, and Live Microphone FFT input.
- `src/visuals/galaxyRenderer.ts` — 60 FPS DPR-scaled HTML5 Canvas polar renderer, 4 color palettes, 3D tilt, and 15s WebM recorder.
- `src/App.tsx` & `src/components/MathModal.tsx` — Full-viewport live HUD, collapsible DJ Performance Deck, and Math Primer modal.
- `server/index.ts` — Zero-runtime-dependency Node 22 HTTP server compiled to `dist-server/server/index.js`.
- `scripts/generate-assets.mjs` — Zero-dependency PNG/ICO generator for `public/` favicons.
- `scripts/deploy-cloud-run.sh` — One-command Google Cloud Run deploy script.

## Quality Gates (Must Pass Before Merging)
```bash
npm run lint       # ESLint 9 flat config with --max-warnings=0
npm run typecheck  # Strict TypeScript for client, tests, and server
npm test           # Vitest unit tests
npm run build      # Client (dist/) + Server (dist-server/)
```

## Coding Conventions
- Strict TypeScript everywhere — never use `any` or non-null assertions (`!`).
- Keep `src/core/` 100% pure and free of DOM/Web Audio dependencies so unit tests run fast in Node.
- Keep `server/index.ts` free of third-party runtime dependencies and preserve `Permissions-Policy: microphone=(self)` so Live Mic mode works in production.
