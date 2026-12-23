import { describe, expect, it } from 'vitest';
import {
  CRYSTAL_PRESETS,
  DEFAULT_PRESET_INDEX,
  MAX_PRIMES,
  eulerTotient,
  generatePrimes,
  getPresetByHotkey,
} from '../../src/core/primes';

function isPrimeNaive(n: number): boolean {
  if (n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  for (let d = 3; d * d <= n; d += 2) {
    if (n % d === 0) return false;
  }
  return true;
}

describe('generatePrimes', () => {
  it('handles zero, negative, and NaN counts safely', () => {
    expect(generatePrimes(0).length).toBe(0);
    expect(generatePrimes(-10).length).toBe(0);
    expect(generatePrimes(Number.NaN).length).toBe(0);
  });

  it('generates exact small prime sequences', () => {
    expect(Array.from(generatePrimes(1))).toEqual([2]);
    expect(Array.from(generatePrimes(5))).toEqual([2, 3, 5, 7, 11]);
    expect(Array.from(generatePrimes(10))).toEqual([2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
  });

  it('matches known nth-prime milestones up to 60,000 primes', () => {
    const primes = generatePrimes(60_000);
    expect(primes).toBeInstanceOf(Uint32Array);
    expect(primes.length).toBe(60_000);

    // Classic prime milestones (1-indexed -> 0-indexed)
    expect(primes[99]).toBe(541); // 100th prime
    expect(primes[999]).toBe(7_919); // 1,000th prime
    expect(primes[9_999]).toBe(104_729); // 10,000th prime
    expect(primes[49_999]).toBe(611_953); // 50,000th prime
    expect(primes[59_999]).toBe(746_773); // 60,000th prime

    // Strictly increasing & spot-check primality across the full range
    for (let i = 1; i < 200; i += 1) {
      expect(primes[i] ?? 0).toBeGreaterThan(primes[i - 1] ?? 0);
    }
    for (const idx of [0, 1, 25, 500, 7777, 25000, 49999, 59999]) {
      expect(isPrimeNaive(primes[idx] ?? 0)).toBe(true);
    }
  });

  it('clamps counts above MAX_PRIMES to MAX_PRIMES', () => {
    const capped = generatePrimes(MAX_PRIMES + 5000);
    expect(capped.length).toBe(MAX_PRIMES);
  });
});

describe('eulerTotient', () => {
  it('returns 0 for non-positive or non-finite inputs', () => {
    expect(eulerTotient(0)).toBe(0);
    expect(eulerTotient(-6)).toBe(0);
    expect(eulerTotient(Number.NaN)).toBe(0);
  });

  it('computes exact φ(q) values for primes, prime powers, and primorials', () => {
    expect(eulerTotient(1)).toBe(1);
    expect(eulerTotient(2)).toBe(1);
    expect(eulerTotient(6)).toBe(2);
    expect(eulerTotient(12)).toBe(4);
    expect(eulerTotient(13)).toBe(12);
    expect(eulerTotient(30)).toBe(8);
    expect(eulerTotient(44)).toBe(20);
    expect(eulerTotient(210)).toBe(48);
  });
});

describe('CRYSTAL_PRESETS', () => {
  it('defines all 6 curated presets with exact k = 2π/q (or 1) and unique hotkeys 1–6', () => {
    expect(CRYSTAL_PRESETS).toHaveLength(6);
    const hotkeys = CRYSTAL_PRESETS.map((p) => p.hotkey);
    expect(hotkeys).toEqual(['1', '2', '3', '4', '5', '6']);

    for (const preset of CRYSTAL_PRESETS) {
      if (preset.q !== null) {
        expect(preset.k).toBeCloseTo((Math.PI * 2) / preset.q, 12);
        expect(preset.spokes).toBe(eulerTotient(preset.q));
      } else {
        expect(preset.k).toBe(1);
        expect(preset.spokes).toBeNull();
      }
      expect(preset.vibe.length).toBeGreaterThan(8);
    }
  });

  it('resolves presets by hotkey and exposes a valid default preset', () => {
    expect(CRYSTAL_PRESETS[DEFAULT_PRESET_INDEX]?.q).toBe(30);
    expect(getPresetByHotkey('1')?.q).toBe(6);
    expect(getPresetByHotkey('3')?.spokes).toBe(8);
    expect(getPresetByHotkey('5')?.spokes).toBe(48);
    expect(getPresetByHotkey('6')?.k).toBe(1);
    expect(getPresetByHotkey('9')).toBeUndefined();
  });
});
