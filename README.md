# Prime Galaxy DJ

> **100% browser-based, music-reactive DJ & VJ prime-number polar galaxy visualizer.**
> Built with Web Audio FFT, a real-time 4-groove beat synthesizer, live microphone input, and 50,000+ prime numbers rendering at 60 FPS — ready to fork and self-deploy anywhere.

Inspired by [Prime Studio's Polar Prime Galaxy](https://prime-studio-523750734001.us-east1.run.app/build/music-reactive-dj-galaxy).

---

## What It Is

**Prime Galaxy DJ** plots tens of thousands of prime numbers in polar coordinates $(r, \theta) = (\sqrt{p},\, k(t)\cdot p)$ and drives the angle multiplier $k(t)$ directly from live audio FFT energy.

- **Instant visual pulse on load**: opens straight into a live, breathing galaxy before you even touch a button.
- **Built-in Web Audio DJ Beat Synthesizer**: 4 playable electronic grooves (*Deep House 126 BPM*, *Acid Techno 134 BPM*, *Cosmic Dub 96 BPM*, *Liquid DnB 168 BPM*) synthesized live in the browser with punchy kicks, resonant basslines, crisp hi-hats, and tempo-synced dub chord stabs routed through a real `AnalyserNode`.
- **Live Microphone / Loopback Mode**: hook up your room audio, DJ controller, or virtual audio loopback to drive the galaxy from any music source.
- **60 FPS Additive-Glow Canvas Engine**: 8K to 50K primes, 4 cosmic color palettes (*Observatory Cyan/Gold*, *Cyberpunk Neon*, *Solar Flare*, *Ultraviolet*), configurable trail persistence, subtle 3D depth tilt, Auto-VJ crystal switching on beat drops, and **15-second WebM clip export**.
- **Zero-dependency production server**: Node 22 HTTP server with `/api/health`, strict security headers, immutable asset caching, and SPA fallback.

---

## Live Features & Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `1` – `6` | Switch polar crystal preset (`q = 6`, `12`, `30`, `44`, `210`, `k = 1`) |
| `Space` | Play / Pause built-in Web Audio DJ Synth |
| `B` | Trigger manual **Beat Drop!** radial whip impulse |
| `A` | Toggle **Auto-VJ** (auto-switches crystals on big beat drops) |
| `T` | Toggle subtle **3D Tilt** depth perspective |
| `H` | Hide / Show HUD for pure fullscreen VJ projection |
| `F` | Toggle browser Fullscreen |
| `?` | Open / Close the Math Primer & Shortcuts modal |
| `Esc` | Close modal or restore hidden HUD |

---

## Quick Start (Local Development)

Requires **Node.js 22+**.

```bash
git clone https://github.com/blotto/prime-galaxy-dj.git
cd prime-galaxy-dj
npm install
npm run dev
```

Open the local Vite URL printed in your terminal (default `http://localhost:5173`).

### Production Build & Local Server

```bash
npm run build
npm start
```

The production server listens on `http://0.0.0.0:8080` (configurable via `PORT`) and exposes `GET /api/health`:

```json
{ "ok": true, "service": "prime-galaxy-dj", "version": "1.0.0" }
```

### Verification Commands

```bash
npm run lint       # ESLint 9 flat config (--max-warnings=0)
npm run typecheck  # Strict TypeScript check (client + server)
npm test           # Vitest unit tests (primes + audio math)
npm run build      # Builds dist/ and dist-server/
```

---

## Self-Deploy Options

Prime Galaxy DJ is designed to be forked and deployed anywhere in minutes.

### 1. Google Cloud Run (1-Command Script)

Requires the [Google Cloud CLI (`gcloud`)](https://cloud.google.com/sdk/docs/install) authenticated against your GCP project:

```bash
./scripts/deploy-cloud-run.sh <YOUR_GCP_PROJECT_ID> [REGION=us-east1] [SERVICE_NAME=prime-galaxy-dj]
```

### 2. Docker / Docker Compose

Run locally or deploy the multi-stage non-root Node 22 Alpine container to Fly.io, Railway, Render, Kubernetes, or any container host:

```bash
docker compose up --build
```

Or with plain Docker:

```bash
docker build -t prime-galaxy-dj .
docker run --rm -p 8080:8080 prime-galaxy-dj
```

### 3. Static Hosts (GitHub Pages, Vercel, Netlify, Cloudflare Pages)

Because all audio synthesis, FFT analysis, prime sieving, and canvas rendering run 100% client-side, you can also deploy `dist/` to any static host:

- **GitHub Pages**: Enable Pages (`Settings → Pages → Source: GitHub Actions`) and trigger the included **Deploy Static Site to GitHub Pages** workflow (`.github/workflows/pages.yml`), which automatically sets `VITE_BASE_PATH="/<repo>/"`.
- **Vercel / Netlify / Cloudflare Pages**:
  - Build command: `npm run build:client`
  - Output directory: `dist`

---

## The Math Behind It

Each prime number $p$ is mapped to polar coordinates:

$$r = \sqrt{p}, \qquad \theta = k(t)\cdot p, \qquad k(t) = \frac{2\pi}{q} + \Delta k(t)$$

When $\Delta k(t) = 0$ and $k = 2\pi / q$, every prime $p > q$ is coprime to $q$, so its remainder $p \bmod q$ must fall into one of the $\varphi(q)$ reduced residue classes (Euler's totient function):

| Hotkey | Preset | Parameter | Spokes $\varphi(q)$ |
| --- | --- | --- | --- |
| `1` | Binary Pulse | $q = 6$ | 2 arms |
| `2` | Quad Cross | $q = 12$ | 4 arms |
| `3` | Primorial Star | $q = 30 = 2\cdot 3\cdot 5$ | 8 spokes |
| `4` | Acid Lattice | $q = 44$ | 20 spokes |
| `5` | Primorial Nova | $q = 210 = 2\cdot 3\cdot 5\cdot 7$ | 48 spokes |
| `6` | Natural Polar | $k = 1$ rad | Classic curved spiral arms |

When bass hits, the audio engine adds a micro-radian detune $\Delta k(t) \sim 10^{-4}$ rad. Because $p$ reaches $611{,}953$ at 50K primes, outer primes twist dramatically into glowing spiral whips while inner primes remain anchored, snapping back into sharp crystalline spokes between beats.

---

## License

MIT — see [LICENSE](./LICENSE).
