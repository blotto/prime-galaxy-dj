import { describe, expect, it } from 'vitest';
import {
  DETUNE_SCALE,
  MANUAL_DROP_SCALE,
  computeDetunedK,
  detectBeatDrop,
  extractAudioBands,
  smoothValue,
} from '../../src/core/audioMath';

describe('extractAudioBands', () => {
  it('returns zeroed bands for empty FFT input', () => {
    expect(extractAudioBands(new Uint8Array(0))).toEqual({
      bass: 0,
      mid: 0,
      treble: 0,
      energy: 0,
    });
  });

  it('normalizes full-scale and silent FFT buffers to 1 and 0', () => {
    const silent = new Uint8Array(128);
    expect(extractAudioBands(silent)).toEqual({
      bass: 0,
      mid: 0,
      treble: 0,
      energy: 0,
    });

    const full = new Uint8Array(128).fill(255);
    const fullBands = extractAudioBands(full);
    expect(fullBands.bass).toBeCloseTo(1, 6);
    expect(fullBands.mid).toBeCloseTo(1, 6);
    expect(fullBands.treble).toBeCloseTo(1, 6);
    expect(fullBands.energy).toBeCloseTo(1, 6);
  });

  it('separates bass-heavy and treble-heavy spectra accurately', () => {
    const bassHeavy = new Uint8Array(100);
    for (let i = 0; i < 10; i += 1) {
      bassHeavy[i] = 255;
    }
    const bResult = extractAudioBands(bassHeavy);
    expect(bResult.bass).toBeCloseTo(1, 5);
    expect(bResult.mid).toBe(0);
    expect(bResult.treble).toBe(0);
    expect(bResult.energy).toBeCloseTo(0.48, 5);

    const trebleHeavy = new Uint8Array(100);
    for (let i = 42; i < 100; i += 1) {
      trebleHeavy[i] = 255;
    }
    const tResult = extractAudioBands(trebleHeavy);
    expect(tResult.bass).toBe(0);
    expect(tResult.mid).toBe(0);
    expect(tResult.treble).toBeCloseTo(1, 5);
    expect(tResult.energy).toBeCloseTo(0.2, 5);
  });
});

describe('smoothValue', () => {
  it('returns target immediately when smoothing is 0 and blends exponentially otherwise', () => {
    expect(smoothValue(0.2, 0.8, 0)).toBeCloseTo(0.8, 6);
    expect(smoothValue(0.2, 0.8, 0.5)).toBeCloseTo(0.5, 6);
    expect(smoothValue(0.0, 1.0, 0.9)).toBeCloseTo(0.1, 6);
  });

  it('clamps extreme smoothing values safely', () => {
    expect(smoothValue(0, 1, -5)).toBeCloseTo(1, 6);
    expect(smoothValue(0, 1, 5)).toBeCloseTo(0.01, 6);
  });
});

describe('detectBeatDrop', () => {
  it('triggers on strong bass spikes after cooldown and updates rolling baseline', () => {
    const res = detectBeatDrop(0.84, 0.35, 1000, 0);
    expect(res.isBeatDrop).toBe(true);
    expect(res.intensity).toBeGreaterThan(0.5);
    expect(res.nextLastBeatMs).toBe(1000);
    expect(res.nextAvgBass).toBeGreaterThan(0.35);
  });

  it('suppresses repeat triggers inside cooldown window', () => {
    const res = detectBeatDrop(0.9, 0.3, 1200, 1000, { cooldownMs: 350 });
    expect(res.isBeatDrop).toBe(false);
    expect(res.intensity).toBe(0);
    expect(res.nextLastBeatMs).toBe(1000);
  });

  it('does not trigger below floor threshold or without spike over average', () => {
    const quiet = detectBeatDrop(0.3, 0.1, 2000, 0);
    expect(quiet.isBeatDrop).toBe(false);

    const flatHigh = detectBeatDrop(0.65, 0.62, 2000, 0, { spikeRatio: 1.3 });
    expect(flatHigh.isBeatDrop).toBe(false);
  });
});

describe('computeDetunedK', () => {
  it('returns exact baseK when bass and manualBoost are zero', () => {
    const baseK = (Math.PI * 2) / 30;
    expect(computeDetunedK(baseK, 0, 1.5, 0)).toBe(baseK);
  });

  it('increases monotonically with bass, sensitivity, and manual boost', () => {
    const baseK = (Math.PI * 2) / 30;
    const lowBass = computeDetunedK(baseK, 0.25, 1, 0);
    const highBass = computeDetunedK(baseK, 0.85, 1, 0);
    const boosted = computeDetunedK(baseK, 0.85, 1, 0.9);

    expect(lowBass).toBeGreaterThan(baseK);
    expect(highBass).toBeGreaterThan(lowBass);
    expect(boosted).toBeGreaterThan(highBass);

    // Exact full-scale check
    expect(computeDetunedK(baseK, 1, 1, 0)).toBeCloseTo(baseK + DETUNE_SCALE, 10);
    expect(computeDetunedK(baseK, 0, 1, 1)).toBeCloseTo(baseK + MANUAL_DROP_SCALE, 10);
  });
});
