import { computeDetunedK, type AudioBands } from '../core/audioMath';
import { generatePrimes } from '../core/primes';

export type GalaxyThemeId = 'observatory' | 'cyberpunk' | 'solar' | 'ultraviolet';

export interface GalaxyTheme {
  readonly id: GalaxyThemeId;
  readonly name: string;
  readonly swatch: readonly [string, string, string];
  readonly bgRgb: readonly [number, number, number];
  readonly coreGlow: string;
  readonly outerGlow: string;
  readonly accentHex: string;
  /** 8 radial color buckets from inner core primes (0) to outermost halo primes (7). */
  readonly buckets: readonly string[];
}

export const GALAXY_THEMES: readonly GalaxyTheme[] = [
  {
    id: 'observatory',
    name: 'Observatory Cyan/Gold',
    swatch: ['#fde68a', '#38bdf8', '#818cf8'],
    bgRgb: [3, 7, 18],
    coreGlow: 'rgba(251, 191, 36, 0.32)',
    outerGlow: 'rgba(56, 189, 248, 0.16)',
    accentHex: '#38bdf8',
    buckets: [
      'rgba(254, 243, 199, 0.96)',
      'rgba(251, 191, 36, 0.90)',
      'rgba(245, 158, 11, 0.82)',
      'rgba(125, 211, 252, 0.84)',
      'rgba(56, 189, 248, 0.80)',
      'rgba(34, 211, 238, 0.72)',
      'rgba(99, 102, 241, 0.64)',
      'rgba(129, 140, 248, 0.50)',
    ],
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk Neon',
    swatch: ['#ff2a85', '#00f5d4', '#a855f7'],
    bgRgb: [7, 3, 15],
    coreGlow: 'rgba(255, 42, 133, 0.34)',
    outerGlow: 'rgba(0, 245, 212, 0.18)',
    accentHex: '#ff2a85',
    buckets: [
      'rgba(255, 240, 248, 0.96)',
      'rgba(255, 105, 180, 0.90)',
      'rgba(255, 42, 133, 0.84)',
      'rgba(217, 70, 239, 0.78)',
      'rgba(168, 85, 247, 0.76)',
      'rgba(45, 212, 191, 0.76)',
      'rgba(0, 245, 212, 0.68)',
      'rgba(56, 189, 248, 0.50)',
    ],
  },
  {
    id: 'solar',
    name: 'Solar Flare',
    swatch: ['#fef08a', '#f97316', '#ef4444'],
    bgRgb: [10, 4, 3],
    coreGlow: 'rgba(254, 240, 138, 0.34)',
    outerGlow: 'rgba(239, 68, 68, 0.18)',
    accentHex: '#fb923c',
    buckets: [
      'rgba(255, 251, 235, 0.96)',
      'rgba(254, 240, 138, 0.90)',
      'rgba(250, 204, 21, 0.86)',
      'rgba(251, 146, 60, 0.82)',
      'rgba(249, 115, 22, 0.78)',
      'rgba(239, 68, 68, 0.72)',
      'rgba(220, 38, 38, 0.60)',
      'rgba(190, 24, 93, 0.48)',
    ],
  },
  {
    id: 'ultraviolet',
    name: 'Ultraviolet',
    swatch: ['#f5f3ff', '#e879f9', '#38bdf8'],
    bgRgb: [5, 3, 18],
    coreGlow: 'rgba(232, 121, 249, 0.34)',
    outerGlow: 'rgba(139, 92, 246, 0.18)',
    accentHex: '#c084fc',
    buckets: [
      'rgba(245, 243, 255, 0.96)',
      'rgba(240, 171, 252, 0.90)',
      'rgba(232, 121, 249, 0.84)',
      'rgba(192, 132, 252, 0.80)',
      'rgba(168, 85, 247, 0.76)',
      'rgba(129, 140, 248, 0.70)',
      'rgba(96, 165, 250, 0.62)',
      'rgba(56, 189, 248, 0.48)',
    ],
  },
] as const;

const DEFAULT_THEME: GalaxyTheme = {
  id: 'observatory',
  name: 'Observatory Cyan/Gold',
  swatch: ['#fde68a', '#38bdf8', '#818cf8'],
  bgRgb: [3, 7, 18],
  coreGlow: 'rgba(251, 191, 36, 0.32)',
  outerGlow: 'rgba(56, 189, 248, 0.16)',
  accentHex: '#38bdf8',
  buckets: [
    'rgba(254, 243, 199, 0.96)',
    'rgba(251, 191, 36, 0.90)',
    'rgba(245, 158, 11, 0.82)',
    'rgba(125, 211, 252, 0.84)',
    'rgba(56, 189, 248, 0.80)',
    'rgba(34, 211, 238, 0.72)',
    'rgba(99, 102, 241, 0.64)',
    'rgba(129, 140, 248, 0.50)',
  ],
};

export function getGalaxyTheme(id: GalaxyThemeId): GalaxyTheme {
  return GALAXY_THEMES.find((theme) => theme.id === id) ?? DEFAULT_THEME;
}

export interface GalaxyRenderSettings {
  readonly targetBaseK: number;
  readonly primeCount: number;
  readonly bassSensitivity: number;
  readonly trailPersistence: number;
  readonly orbitalDrift: number;
  readonly tilt3d: boolean;
  readonly themeId: GalaxyThemeId;
}

export interface GalaxyFrameMetrics {
  readonly liveK: number;
  readonly fps: number;
}

const PRECOMPUTED_MAX = 50_000;
const BUCKET_COUNT = 8;

export function isCanvasRecordingSupported(): boolean {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return false;
  }
  const proto = HTMLCanvasElement.prototype as HTMLCanvasElement & {
    captureStream?: (frameRate?: number) => MediaStream;
  };
  return typeof proto.captureStream === 'function';
}

function selectWebmMimeType(): string {
  if (typeof MediaRecorder === 'undefined') {
    return 'video/webm';
  }
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

/**
 * 60 FPS full-viewport HTML5 Canvas polar prime galaxy renderer.
 * Pre-computes 50,000 primes and sqrt(p) radii once and batches draws across
 * 8 radial color slices with additive blending for ultra-smooth club visuals.
 */
export class PrimeGalaxyRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  private readonly primes: Uint32Array;
  private readonly sqrtPrimes: Float32Array;

  private width = 1;
  private height = 1;
  private dpr = 1;

  private displayK: number;
  private rotationAngle = 0;
  private tiltPhase = 0;
  private manualBoost = 0;
  private beatFlash = 0;

  private lastFrameMs = 0;
  private fpsSamples = 0;
  private fpsAccumMs = 0;
  private currentFps = 60;

  private recorder: MediaRecorder | null = null;
  private recordChunks: Blob[] = [];
  private recordInterval: number | null = null;
  private recordTimeout: number | null = null;

  public constructor(canvas: HTMLCanvasElement, initialBaseK: number) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context.');
    }
    this.ctx = context;
    this.displayK = initialBaseK;

    this.primes = generatePrimes(PRECOMPUTED_MAX);
    this.sqrtPrimes = new Float32Array(this.primes.length);
    for (let i = 0; i < this.primes.length; i += 1) {
      this.sqrtPrimes[i] = Math.sqrt(this.primes[i] ?? 2);
    }

    this.resize();
    this.clearSolid(DEFAULT_THEME);
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssWidth = Math.max(1, Math.floor(rect.width || window.innerWidth));
    const cssHeight = Math.max(1, Math.floor(rect.height || window.innerHeight));
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

    if (cssWidth === this.width && cssHeight === this.height && nextDpr === this.dpr) {
      return;
    }

    this.width = cssWidth;
    this.height = cssHeight;
    this.dpr = nextDpr;
    this.canvas.width = Math.floor(cssWidth * nextDpr);
    this.canvas.height = Math.floor(cssHeight * nextDpr);
    this.ctx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);
  }

  public clearSolid(theme: GalaxyTheme): void {
    const [r, g, b] = theme.bgRgb;
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  public triggerBeatDrop(strength = 1): void {
    this.manualBoost = Math.min(1.2, Math.max(this.manualBoost, strength));
    this.beatFlash = Math.min(1, Math.max(this.beatFlash, 0.85 * strength));
  }

  public renderFrame(
    nowMs: number,
    bands: AudioBands,
    settings: GalaxyRenderSettings,
  ): GalaxyFrameMetrics {
    const dtMs = this.lastFrameMs > 0 ? Math.min(60, Math.max(4, nowMs - this.lastFrameMs)) : 16.67;
    this.lastFrameMs = nowMs;
    const dt = dtMs * 0.001;

    // Rolling FPS meter updated every ~400ms.
    this.fpsSamples += 1;
    this.fpsAccumMs += dtMs;
    if (this.fpsAccumMs >= 400) {
      this.currentFps = Math.round((this.fpsSamples * 1000) / this.fpsAccumMs);
      this.fpsSamples = 0;
      this.fpsAccumMs = 0;
    }

    // Exponential glide when switching crystals so transitions swirl smoothly.
    const kGlide = 1 - Math.exp(-dt * 5.2);
    this.displayK += (settings.targetBaseK - this.displayK) * kGlide;

    // Smooth decay of Beat Drop impulse & flash.
    this.manualBoost *= Math.exp(-dt * 2.1);
    if (this.manualBoost < 0.002) {
      this.manualBoost = 0;
    }
    this.beatFlash *= Math.exp(-dt * 4.5);
    if (this.beatFlash < 0.002) {
      this.beatFlash = 0;
    }

    const liveK = computeDetunedK(
      this.displayK,
      bands.bass,
      settings.bassSensitivity,
      this.manualBoost,
    );

    this.rotationAngle += dt * (settings.orbitalDrift * (0.4 + bands.energy * 0.9));
    this.tiltPhase += dt * 0.55;

    const theme = getGalaxyTheme(settings.themeId);
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxRadius = Math.min(w, h) * 0.465;

    // 1. Motion trail persistence veil.
    const [bgR, bgG, bgB] = theme.bgRgb;
    // trailPersistence in [0, 0.95] -> fadeAlpha in [0.55, 0.065]
    const clampedTrail = Math.max(0, Math.min(0.95, settings.trailPersistence));
    const fadeAlpha = 0.54 - clampedTrail * 0.5;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(${bgR}, ${bgG}, ${bgB}, ${fadeAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    // 2. Additive cosmic glow pass.
    ctx.globalCompositeOperation = 'lighter';

    // Core nebula bloom pulsing with bass and beat drops.
    const coreRadius = maxRadius * (0.28 + bands.bass * 0.24 + this.beatFlash * 0.22);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreRadius);
    grad.addColorStop(0, theme.coreGlow);
    grad.addColorStop(0.5, theme.outerGlow);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle expanding shockwave ring on Beat Drop.
    if (this.beatFlash > 0.04) {
      const ringRadius = maxRadius * (0.18 + (1 - this.beatFlash) * 0.85);
      ctx.strokeStyle = theme.accentHex;
      ctx.globalAlpha = this.beatFlash * 0.35;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 3. Plot primes batched into 8 radial color buckets.
    const count = Math.min(
      this.primes.length,
      Math.max(1000, Math.floor(settings.primeCount)),
    );
    const maxSqrt = this.sqrtPrimes[count - 1] ?? 1;
    const radiusScale =
      (maxRadius / maxSqrt) * (1 + bands.bass * 0.055 + this.manualBoost * 0.065);

    const tiltYScale = settings.tilt3d
      ? 0.64 + 0.14 * Math.sin(this.tiltPhase)
      : 1;
    const tiltSkew = settings.tilt3d ? Math.cos(this.tiltPhase * 0.7) * 0.09 : 0;

    // Treble drives micro star bloom so high-hats make the galaxy shimmer.
    const baseDotSize = count <= 15_000 ? 1.85 : count <= 30_000 ? 1.48 : 1.25;
    const trebleBloom = bands.treble * 0.95 + this.beatFlash * 0.55;
    const bucketStep = Math.ceil(count / BUCKET_COUNT);
    const rot = this.rotationAngle;

    for (let b = 0; b < BUCKET_COUNT; b += 1) {
      const start = b * bucketStep;
      if (start >= count) break;
      const end = Math.min(count, start + bucketStep);

      ctx.fillStyle = theme.buckets[b] ?? theme.accentHex;
      // Inner stars slightly larger and warmer; outer stars crisp pinpoint sparkles.
      const size = Math.max(
        1.0,
        baseDotSize * (1.28 - b * 0.06) + trebleBloom * (0.28 + (b === 0 ? 0.4 : 0.12)),
      );
      const half = size * 0.5;

      for (let i = start; i < end; i += 1) {
        const p = this.primes[i] ?? 2;
        const r = (this.sqrtPrimes[i] ?? 1) * radiusScale;
        const theta = liveK * p + rot;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        let x = cx + r * cosT;
        let y = cy + r * sinT;

        if (settings.tilt3d) {
          const dx = x - cx;
          const dy = y - cy;
          x = cx + dx + dy * tiltSkew;
          y = cy + dy * tiltYScale;
        }

        ctx.fillRect(x - half, y - half, size, size);
      }
    }

    // 4. Treble-driven hero star sparkles (sampled every ~180th prime).
    if (bands.treble > 0.22 || this.beatFlash > 0.1) {
      const sparkleAlpha = Math.min(0.85, bands.treble * 0.65 + this.beatFlash * 0.4);
      ctx.fillStyle = `rgba(255, 255, 255, ${sparkleAlpha.toFixed(2)})`;
      const sparkleSize = 2.1 + bands.treble * 2.2;
      const halfS = sparkleSize * 0.5;
      const stride = Math.max(120, Math.floor(count / 140));
      for (let i = 11; i < count; i += stride) {
        const p = this.primes[i] ?? 2;
        const r = (this.sqrtPrimes[i] ?? 1) * radiusScale;
        const theta = liveK * p + rot;
        let x = cx + r * Math.cos(theta);
        let y = cy + r * Math.sin(theta);
        if (settings.tilt3d) {
          const dx = x - cx;
          const dy = y - cy;
          x = cx + dx + dy * tiltSkew;
          y = cy + dy * tiltYScale;
        }
        ctx.fillRect(x - halfS, y - halfS, sparkleSize, sparkleSize);
      }
    }

    ctx.globalCompositeOperation = 'source-over';
    return { liveK, fps: this.currentFps };
  }

  public startRecording(
    durationSec: number,
    callbacks: {
      onRemainingChange: (remainingSec: number) => void;
      onComplete: (blob: Blob) => void;
      onError: (message: string) => void;
    },
  ): boolean {
    if (!isCanvasRecordingSupported()) {
      callbacks.onError('WebM recording is not supported in this browser.');
      return false;
    }
    if (this.recorder && this.recorder.state === 'recording') {
      return false;
    }

    try {
      const stream = this.canvas.captureStream(30);
      const mimeType = selectWebmMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 })
        : new MediaRecorder(stream);

      this.recordChunks = [];
      this.recorder = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          this.recordChunks.push(event.data);
        }
      };

      recorder.onstop = () => {
        this.clearRecordTimers();
        const type = mimeType || 'video/webm';
        const blob = new Blob(this.recordChunks, { type });
        this.recordChunks = [];
        this.recorder = null;
        for (const track of stream.getTracks()) {
          track.stop();
        }
        callbacks.onComplete(blob);
      };

      recorder.onerror = () => {
        this.clearRecordTimers();
        this.recorder = null;
        callbacks.onError('Recording failed unexpectedly.');
      };

      recorder.start(250);
      let remaining = durationSec;
      callbacks.onRemainingChange(remaining);

      this.recordInterval = window.setInterval(() => {
        remaining = Math.max(0, remaining - 1);
        callbacks.onRemainingChange(remaining);
      }, 1000);

      this.recordTimeout = window.setTimeout(() => {
        this.stopRecording();
      }, durationSec * 1000);

      return true;
    } catch (err: unknown) {
      callbacks.onError(
        err instanceof Error ? err.message : 'Unable to start canvas recording.',
      );
      return false;
    }
  }

  public stopRecording(): void {
    this.clearRecordTimers();
    if (this.recorder && this.recorder.state === 'recording') {
      this.recorder.stop();
    }
  }

  private clearRecordTimers(): void {
    if (this.recordInterval !== null) {
      window.clearInterval(this.recordInterval);
      this.recordInterval = null;
    }
    if (this.recordTimeout !== null) {
      window.clearTimeout(this.recordTimeout);
      this.recordTimeout = null;
    }
  }

  public dispose(): void {
    this.stopRecording();
  }
}
