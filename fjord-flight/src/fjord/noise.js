// Integer-lattice gradient noise. Unlike a 256-entry permutation table it has no practical period, so the
// fjord never repeats. Pure JS: used by the main thread and the chunk workers.

const hash = (a, b, c, seed) => {
  let h = seed ^ Math.imul(a | 0, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) ^ Math.imul(b | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 16), 0x2c1b3c6d);
  return (h ^ (h >>> 15)) >>> 0;
};

/** Uniform [0, 1) from up to three integers. */
export const rand = (a, b = 0, c = 0, seed = 1) => hash(a, b, c, seed) / 4294967296;

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a, b, t) => a + (b - a) * t;

export function createNoise(seed) {
  const s = (seed * 0x6c8e9cf5) | 0;

  const g1 = (i, x) => ((hash(i, 0, 0, s) / 2147483648) - 1) * x;
  /** 1D gradient noise, about [-1, 1]. */
  function n1(x) {
    const i = Math.floor(x), f = x - i;
    return mix(g1(i, f), g1(i + 1, f - 1), fade(f)) * 2;
  }

  const g2 = (i, j, x, y) => {
    const h = hash(i, j, 0, s) & 7;
    const u = h < 4 ? x : y, v = h < 4 ? y : x;
    return ((h & 1) ? -u : u) + ((h & 2) ? -0.5 * v : 0.5 * v);
  };
  /** 2D gradient noise, about [-1, 1]. */
  function n2(x, y) {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fade(fx), v = fade(fy);
    return mix(mix(g2(i, j, fx, fy), g2(i + 1, j, fx - 1, fy), u), mix(g2(i, j + 1, fx, fy - 1), g2(i + 1, j + 1, fx - 1, fy - 1), u), v) * 0.95;
  }

  const g3 = (i, j, k, x, y, z) => {
    const h = hash(i, j, k, s) & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
  };
  /** 3D gradient noise, about [-1, 1]. */
  function n3(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const fx = x - i, fy = y - j, fz = z - k, u = fade(fx), v = fade(fy), w = fade(fz);
    const a = mix(mix(g3(i, j, k, fx, fy, fz), g3(i + 1, j, k, fx - 1, fy, fz), u),
      mix(g3(i, j + 1, k, fx, fy - 1, fz), g3(i + 1, j + 1, k, fx - 1, fy - 1, fz), u), v);
    const b = mix(mix(g3(i, j, k + 1, fx, fy, fz - 1), g3(i + 1, j, k + 1, fx - 1, fy, fz - 1), u),
      mix(g3(i, j + 1, k + 1, fx, fy - 1, fz - 1), g3(i + 1, j + 1, k + 1, fx - 1, fy - 1, fz - 1), u), v);
    return mix(a, b, w);
  }

  function fbm2(x, y, oct = 3) {
    let sum = 0, amp = 0.5, f = 1;
    for (let o = 0; o < oct; o++) { sum += amp * n2(x * f + o * 19.19, y * f - o * 7.73); f *= 2.03; amp *= 0.5; }
    return sum;
  }

  return { n1, n2, n3, fbm2 };
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const saturate = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, v) => { const t = saturate((v - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
/** 1 at the centre, 0 beyond `half`, with a flat top of `core` (0..1 of half). */
export const bell = (d, half, core = 0) => 1 - smoothstep(half * core, half, Math.abs(d));
