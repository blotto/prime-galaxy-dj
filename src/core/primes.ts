export const MAX_PRIMES = 60_000;

export type CrystalHotkey = '1' | '2' | '3' | '4' | '5' | '6';

export interface CrystalPreset {
  readonly id: string;
  readonly name: string;
  readonly shortLabel: string;
  /** Denominator q in k = 2π/q, or null for the Natural Polar Spiral (k = 1). */
  readonly q: number | null;
  /** Base polar angle multiplier k in θ = k·p. */
  readonly k: number;
  /** Exact φ(q) spoke count, or null for Natural Polar Spiral. */
  readonly spokes: number | null;
  /** Human-readable spoke count label for HUD and pads. */
  readonly spokesLabel: string;
  readonly hotkey: CrystalHotkey;
  readonly vibe: string;
}

/**
 * Computes Euler's totient function φ(q): the count of integers in [1, q]
 * that are coprime to q. For primes p > q, all residues p mod q land in
 * these φ(q) coprime classes, forming φ(q) crystal spokes at k = 2π/q.
 */
export function eulerTotient(q: number): number {
  if (!Number.isFinite(q) || q < 1) {
    return 0;
  }
  let n = Math.floor(q);
  if (n === 1) {
    return 1;
  }

  let result = n;
  for (let p = 2; p * p <= n; p += p === 2 ? 1 : 2) {
    if (n % p === 0) {
      while (n % p === 0) {
        n /= p;
      }
      result -= Math.floor(result / p);
    }
  }
  if (n > 1) {
    result -= Math.floor(result / n);
  }
  return result;
}

/**
 * Fast Sieve of Eratosthenes returning the first `count` prime numbers
 * as a compact Uint32Array (clamped to [0, MAX_PRIMES]).
 */
export function generatePrimes(count: number): Uint32Array {
  if (!Number.isFinite(count) || count <= 0) {
    return new Uint32Array(0);
  }

  const target = Math.min(Math.floor(count), MAX_PRIMES);
  const primes = new Uint32Array(target);

  if (target === 1) {
    primes[0] = 2;
    return primes;
  }

  // Rosser's upper bound p_n < n * (ln n + ln ln n) holds for all n >= 6.
  const limit =
    target < 6
      ? 20
      : Math.ceil(target * (Math.log(target) + Math.log(Math.log(target))) + 32);

  const isComposite = new Uint8Array(limit + 1);
  const sqrtLimit = Math.floor(Math.sqrt(limit));

  for (let i = 3; i <= sqrtLimit; i += 2) {
    if (isComposite[i] === 0) {
      const step = i * 2;
      for (let j = i * i; j <= limit; j += step) {
        isComposite[j] = 1;
      }
    }
  }

  primes[0] = 2;
  let found = 1;
  for (let candidate = 3; candidate <= limit && found < target; candidate += 2) {
    if (isComposite[candidate] === 0) {
      primes[found] = candidate;
      found += 1;
    }
  }

  return found === target ? primes : primes.subarray(0, found);
}

const TWO_PI = Math.PI * 2;

export const CRYSTAL_PRESETS: readonly CrystalPreset[] = [
  {
    id: 'q-6',
    name: 'Binary Pulse',
    shortLabel: 'q = 6',
    q: 6,
    k: TWO_PI / 6,
    spokes: eulerTotient(6),
    spokesLabel: '2 arms',
    hotkey: '1',
    vibe: 'Hypnotic twin-arm vortex — minimal deep house lock',
  },
  {
    id: 'q-12',
    name: 'Quad Cross',
    shortLabel: 'q = 12',
    q: 12,
    k: TWO_PI / 12,
    spokes: eulerTotient(12),
    spokesLabel: '4 arms',
    hotkey: '2',
    vibe: 'Crisp four-ray symmetry — locked to four-on-the-floor kicks',
  },
  {
    id: 'q-30',
    name: 'Primorial Star',
    shortLabel: 'q = 30',
    q: 30,
    k: TWO_PI / 30,
    spokes: eulerTotient(30),
    spokesLabel: '8 spokes',
    hotkey: '3',
    vibe: '8 razor spokes of 2·3·5 — iconic laser-show geometry',
  },
  {
    id: 'q-44',
    name: 'Acid Lattice',
    shortLabel: 'q = 44',
    q: 44,
    k: TWO_PI / 44,
    spokes: eulerTotient(44),
    spokesLabel: '20 spokes',
    hotkey: '4',
    vibe: '20 shimmering arms — relentless techno turbine',
  },
  {
    id: 'q-210',
    name: 'Primorial Nova',
    shortLabel: 'q = 210',
    q: 210,
    k: TWO_PI / 210,
    spokes: eulerTotient(210),
    spokesLabel: '48 spokes',
    hotkey: '5',
    vibe: '48 hyper-dense spokes of 2·3·5·7 — cosmic starburst',
  },
  {
    id: 'k-1',
    name: 'Natural Polar',
    shortLabel: 'k = 1',
    q: null,
    k: 1,
    spokes: null,
    spokesLabel: 'Spiral',
    hotkey: '6',
    vibe: 'Classic (p, p) polar spiral — rational 44/7 ≈ 2π swirl arms',
  },
] as const;

export const DEFAULT_PRESET_INDEX = 2; // Primorial Star (q = 30, 8 spokes)

export function getPresetByHotkey(hotkey: string): CrystalPreset | undefined {
  return CRYSTAL_PRESETS.find((preset) => preset.hotkey === hotkey);
}
