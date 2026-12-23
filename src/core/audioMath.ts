export interface AudioBands {
  readonly bass: number;
  readonly mid: number;
  readonly treble: number;
  readonly energy: number;
}

export interface BeatDropOptions {
  readonly minThreshold?: number;
  readonly spikeRatio?: number;
  readonly cooldownMs?: number;
  readonly avgDecay?: number;
}

export interface BeatDropResult {
  readonly isBeatDrop: boolean;
  readonly intensity: number;
  readonly nextAvgBass: number;
  readonly nextLastBeatMs: number;
}

/**
 * Base angular detune scale for Δk(t) in θ = k(t)·p.
 * Because p reaches ~600,000, a micro-radian detune (~1e-4) bends outer crystal
 * spokes into dramatic glowing spiral whips without disintegrating into static.
 */
export const DETUNE_SCALE = 0.00014;

/** Manual "Beat Drop!" impulse detune scale. */
export const MANUAL_DROP_SCALE = 0.00032;

export function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  if (value >= 1) {
    return 1;
  }
  return value;
}

/**
 * Extracts normalized bass, mid, treble, and weighted overall energy in [0, 1]
 * from an AnalyserNode byte frequency buffer (0–255 per FFT bin).
 */
export function extractAudioBands(
  freqData: Uint8Array | ArrayLike<number>,
): AudioBands {
  const length = freqData.length;
  if (length === 0) {
    return { bass: 0, mid: 0, treble: 0, energy: 0 };
  }

  const bassEnd = Math.max(1, Math.min(length, Math.round(length * 0.1)));
  const midEnd = Math.max(
    bassEnd,
    Math.min(length, Math.round(length * 0.42)),
  );

  let bassSum = 0;
  for (let i = 0; i < bassEnd; i += 1) {
    bassSum += freqData[i] ?? 0;
  }

  let midSum = 0;
  const midCount = midEnd - bassEnd;
  for (let i = bassEnd; i < midEnd; i += 1) {
    midSum += freqData[i] ?? 0;
  }

  let trebleSum = 0;
  const trebleCount = length - midEnd;
  for (let i = midEnd; i < length; i += 1) {
    trebleSum += freqData[i] ?? 0;
  }

  const bass = clamp01(bassSum / (bassEnd * 255));
  const mid = midCount > 0 ? clamp01(midSum / (midCount * 255)) : bass;
  const treble =
    trebleCount > 0 ? clamp01(trebleSum / (trebleCount * 255)) : mid;
  const energy = clamp01(bass * 0.48 + mid * 0.32 + treble * 0.2);

  return { bass, mid, treble, energy };
}

/**
 * Exponential smoothing filter. Higher `smoothing` (closer to 0.99) yields
 * silkier, slower response; `0` returns `target` immediately.
 */
export function smoothValue(
  current: number,
  target: number,
  smoothing: number,
): number {
  const safeCurrent = Number.isFinite(current) ? current : 0;
  const safeTarget = Number.isFinite(target) ? target : 0;
  const alpha = Math.max(0, Math.min(0.99, Number.isFinite(smoothing) ? smoothing : 0));
  return safeCurrent * alpha + safeTarget * (1 - alpha);
}

/**
 * Pure beat-drop detector comparing instantaneous bass energy against a rolling
 * bass baseline with refractory cooldown to avoid double-triggering on one kick.
 */
export function detectBeatDrop(
  bass: number,
  avgBass: number,
  nowMs: number,
  lastBeatMs: number,
  options: BeatDropOptions = {},
): BeatDropResult {
  const safeBass = clamp01(bass);
  const safeAvg = clamp01(avgBass);
  const minThreshold = options.minThreshold ?? 0.52;
  const spikeRatio = options.spikeRatio ?? 1.28;
  const cooldownMs = options.cooldownMs ?? 340;
  const avgDecay = options.avgDecay ?? 0.92;

  const elapsed = nowMs - lastBeatMs;
  const aboveFloor = safeBass >= minThreshold;
  const aboveSpike = safeBass >= Math.max(minThreshold, safeAvg * spikeRatio);
  const ready = elapsed >= cooldownMs;

  const isBeatDrop = aboveFloor && aboveSpike && ready;
  const intensity = isBeatDrop
    ? clamp01((safeBass - minThreshold) / Math.max(0.05, 1 - minThreshold))
    : 0;

  const nextAvgBass = smoothValue(safeAvg, safeBass, avgDecay);
  const nextLastBeatMs = isBeatDrop ? nowMs : lastBeatMs;

  return {
    isBeatDrop,
    intensity,
    nextAvgBass,
    nextLastBeatMs,
  };
}

/**
 * Computes instantaneous polar angle multiplier k(t) = baseK + Δk(t)
 * driven by bass FFT energy, user sensitivity, and manual Beat Drop impulse.
 */
export function computeDetunedK(
  baseK: number,
  bass: number,
  sensitivity: number,
  manualBoost: number,
): number {
  const safeBase = Number.isFinite(baseK) ? baseK : 0;
  const safeBass = clamp01(bass);
  const safeSensitivity = Math.max(
    0,
    Math.min(3, Number.isFinite(sensitivity) ? sensitivity : 1),
  );
  const safeBoost = clamp01(manualBoost);

  // Subtle quadratic punch on bass so quiet passages stay razor-sharp while kicks whip strongly.
  const bassCurve = safeBass * (0.45 + 0.55 * safeBass);
  const audioDelta = bassCurve * safeSensitivity * DETUNE_SCALE;
  const manualDelta = safeBoost * MANUAL_DROP_SCALE;

  return safeBase + audioDelta + manualDelta;
}
