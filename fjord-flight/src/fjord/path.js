// The fjord's layout as a pure function of z: where the water runs, how wide it is, and every place along it
// (side arms, village, farms, waterfalls, ferry crossings). The same seed always gives the same fjord; the
// noise has no practical period and features are drawn from per-segment random streams, so it never repeats.
// The first few kilometres are composed by hand so the opening has a waterfall, a farm, a side arm and the
// village early. Used by the main thread and the chunk workers.
import { createNoise, rand, clamp, lerp, smoothstep, bell } from './noise.js';

export const CHUNK = 256;

const OPENING_END = 5200;
const SPACING = { arm: 3100, village: 6200, farm: 2300, fall: 390, hero: 1450, ferry: 5200 };

export function createFjord(seed) {
  const N = createNoise(seed);

  // Nearly straight for the first kilometres so the sunrise sits at the far end of the opening view.
  const calm = (z) => 0.28 + 0.72 * smoothstep(1500, 3600, Math.abs(z - 700));

  function centerX(z) {
    return (N.n1(z / 2700 + 0.31) * 430 + N.n1(z / 1120 + 7.1) * 135 + N.n1(z / 430 + 3.3) * 24) * calm(z);
  }
  function naturalHalf(side, z) {
    const common = 235 + N.n1(z / 1850 + 11.4) * 120 + N.n1(z / 760 + 5.2) * 48;
    const own = N.n1(z / 610 + (side > 0 ? 31.7 : 57.9)) * 55 + N.n1(z / 205 + (side > 0 ? 3.1 : 8.7)) * 14;
    return clamp(common + own, 118, 410);
  }
  const naturalShore = (side, z) => centerX(z) + side * naturalHalf(side, z);

  // ------------------------------------------------------------------------------------------ places
  const OPENING = {
    arm: [{ z: 2450, side: 1, mouth: 175, depth: 1150 }],
    village: [{ z: 3650, side: -1 }],
    farm: [{ z: 1130, side: -1, height: 112 }],
    hero: [{ z: 930, side: 1, lip: 405, strands: 6, width: 8.5 }],
    fall: [
      // (Where they can, the opening's falls stand where the wall drops sheer into the fjord.)
      { z: 322, side: -1, lip: 335, strands: 2, width: 4.2 },
      { z: 640, side: 1, lip: 250, strands: 1, width: 2.6 },
      { z: 1480, side: 1, lip: 520, strands: 3, width: 4.0 },
      { z: 1760, side: -1, lip: 470, strands: 2, width: 3.2 },
      { z: 2020, side: -1, lip: 280, strands: 1, width: 3.0 },
      { z: 3050, side: 1, lip: 440, strands: 4, width: 4.6 },
      { z: 4290, side: 1, lip: 380, strands: 2, width: 3.6 },
    ],
    ferry: [{ z: 3920 }],
  };

  const cache = new Map();
  /** The procedural event of `type` in segment k (or null). Deterministic. */
  function event(type, k) {
    const key = `${type}:${k}`;
    let e = cache.get(key);
    if (e !== undefined) return e;
    e = makeEvent(type, k);
    cache.set(key, e);
    return e;
  }

  function makeEvent(type, k) {
    const S = SPACING[type];
    const r = (i) => rand(k, i, type.length * 31 + type.charCodeAt(0), seed);
    const z = (k + 0.18 + r(0) * 0.64) * S;
    if (z > -600 && z < OPENING_END) return null;       // the opening is composed by hand
    const side = r(1) < 0.5 ? -1 : 1;
    if (type === 'arm') return r(2) < 0.82 ? { z, side, mouth: 130 + r(3) * 110, depth: 650 + r(4) * 850 } : null;
    if (type === 'village') return { z, side };
    if (type === 'farm') return r(2) < 0.9 ? { z, side, height: 75 + r(3) * 135 } : null;
    if (type === 'ferry') return r(2) < 0.85 ? { z } : null;
    if (type === 'hero') return { z, side, lip: 300 + r(2) * 250, strands: 4 + Math.floor(r(3) * 4), width: 6.5 + r(4) * 4 };
    return r(2) < 0.82 ? { z, side, lip: 170 + r(3) * 440, strands: 1 + Math.floor(r(4) * r(5) * 4), width: 2.2 + r(6) * 3.6 } : null;
  }

  /** Every event of `type` within [z0, z1], opening and procedural. */
  function eventsIn(type, z0, z1) {
    const out = [];
    for (const e of OPENING[type]) if (e.z >= z0 && e.z <= z1) out.push(e);
    const S = SPACING[type];
    for (let k = Math.floor(z0 / S) - 1; k <= Math.floor(z1 / S) + 1; k++) {
      const e = event(type, k);
      if (e && e.z >= z0 && e.z <= z1) out.push(e);
    }
    return out.sort((a, b) => a.z - b.z);
  }

  // ---------------------------------------------------------------- side arms and village shorelines
  function armExtra(side, z) {
    let extra = 0;
    for (const a of eventsIn('arm', z - 600, z + 600)) {
      if (a.side !== side) continue;
      const u = Math.abs(z - a.z) / a.mouth;
      if (u > 2.6) continue;
      // A deep valley that narrows toward its head, with a flared mouth.
      // The valley ends in a blunt, wooded head rather than a sharp point (which reads as a hill of water).
      const head = a.depth * 0.74;
      const inlet = head * Math.tanh((Math.pow(1 - smoothstep(0.06, 1.0, u), 1.7) * a.depth) / head);
      extra += inlet + Math.exp(-u * u * 1.4) * a.mouth * 0.42;
    }
    return extra;
  }

  /** Village sites: validated against arms (an inlet never opens under a village). */
  function villagesIn(z0, z1) {
    return eventsIn('village', z0, z1).map((v) => {
      if (v.site) return v.site;
      let side = v.side;
      if (eventsIn('arm', v.z - 450, v.z + 450).some((a) => a.side === side)) side = -side;
      const m = clamp((naturalShore(side, v.z + 150) - naturalShore(side, v.z - 150)) / 300, -0.32, 0.32);
      const x = naturalShore(side, v.z) + side * 26;
      v.site = { z: v.z, side, x, slope: m, cos: 1 / Math.sqrt(1 + m * m), yaw: Math.atan2(-side, side * m), key: Math.round(v.z) };
      return v.site;
    });
  }

  function villageAt(side, z) {
    for (const v of villagesIn(z - 400, z + 400)) {
      if (v.side !== side) continue;
      const w = bell(z - v.z, 330, 0.6);
      if (w > 0) return { v, w };
    }
    return null;
  }

  /** Village ground in the village's own frame: x along the shore, z < 0 inland (perpendicular metres). */
  function villageGround(x, z) {
    if (z > 0) return -0.2 - Math.min(1, z / 7) * 3;
    const d = -z;
    let h = d < 4 ? lerp(-0.2, 1.5, d / 4) : d < 30 ? 1.5 + (d - 4) * 0.05 : 2.8 + (d - 30) * 0.125;
    // The church stands on a small rise near the shore.
    const cx = x - 55, cd = d - 46;
    h += 4.6 * Math.exp(-(cx * cx + cd * cd) / 700) * smoothstep(3, 20, d);
    h += (Math.sin(x * 0.045) * Math.sin(d * 0.06) * 0.7) * smoothstep(20, 60, d);
    return h;
  }

  /** Lateral position of the waterline on one side (side -1 = low x, +1 = high x). */
  function shoreX(side, z) {
    let x = naturalShore(side, z) + side * armExtra(side, z);
    const at = villageAt(side, z);
    if (at) {
      const { v, w } = at;
      // Dead straight under the houses: the village is built against a straight waterline.
      x = lerp(x, v.x + v.slope * (z - v.z), w);
    }
    return x;
  }

  // ---------------------------------------------------------------------------------------- waterfalls
  const fallCache = new Map();
  /** All waterfalls (hero and small) with their shape, filtered away from farms, villages and arm mouths. */
  function fallsIn(z0, z1) {
    const out = [];
    for (const type of ['hero', 'fall']) {
      for (const e of eventsIn(type, z0, z1)) {
        const key = `${type}:${e.z}`;
        let f = fallCache.get(key);
        if (f === undefined) {
          let side = e.side;
          const blocked = (s) => eventsIn('farm', e.z - 130, e.z + 130).some((q) => q.side === s)
            || villagesIn(e.z - 380, e.z + 380).some((q) => q.side === s)
            || eventsIn('arm', e.z - 330, e.z + 330).some((q) => q.side === s);
          if (blocked(side)) side = -side;
          const clash = type === 'fall' && eventsIn('hero', e.z - 190, e.z + 190).some((q) => q.side === side);
          // A small fall keeps well inside one chunk of the walls: its water is fitted to that chunk's rock alone.
          // (A great one stays where it is, for the flight line swings through its spray.)
          const into = ((e.z % CHUNK) + CHUNK) % CHUNK;
          const z = type === 'hero' ? e.z : e.z - into + clamp(into, 28, CHUNK - 28);
          f = blocked(side) || clash ? null
            : { ...e, z, side, hero: type === 'hero', phase: rand(Math.round(e.z), 3, 7, seed) * 6.28, seed: Math.round(e.z) };
          fallCache.set(key, f);
        }
        if (f) out.push(f);
      }
    }
    return out.sort((a, b) => a.z - b.z);
  }

  const ledgeCache = new Map();
  /**
   * The ledges a waterfall strikes, from the top down: at height `y` it lands, runs a short way across and down
   * (over `cascade` metres of height, from `from` to `to` metres off its line) and leaps again. `hit` is how hard.
   */
  function fallLedges(f) {
    let list = ledgeCache.get(f.seed);
    if (!list) {
      list = [];
      let y = f.lip - 22 - rand(f.seed, 1, 2, 193) * 36;
      let at = 0;
      for (let k = 0; y > 18; k++) {
        const r = (i) => rand(f.seed, k, i, 191);
        // Some drops start a few metres to one side of the last, never wandering far off the fall's line.
        const to = r(6) < 0.4 ? at : (r(1) < 0.5 ? -1 : 1) * (0.25 + 0.75 * r(5)) * (f.hero ? 1.5 : 1.7);
        list.push({ y, from: at, to, hit: 0.45 + r(2) * 0.55, cascade: 9 + r(3) * 10 });
        at = to;
        y -= (f.hero ? 36 : 28) + r(4) * r(4) * 84;
      }
      ledgeCache.set(f.seed, list);
    }
    return list;
  }

  /**
   * The z of a waterfall's centre line at height y: it falls all but straight, and only steps aside in the short
   * cascades over its ledges.
   */
  function fallLineZ(f, y) {
    let off = 0;
    for (const l of fallLedges(f)) {
      if (y >= l.y) break;
      off = l.from + (l.to - l.from) * smoothstep(0, l.cascade, l.y - y);
    }
    return f.z + off + Math.sin(y / 151 + f.phase) * 0.8 + N.n1(y / 113 + f.seed * 0.137) * 1.1;
  }

  // -------------------------------------------------------------------------------------------- farms
  function farmsIn(z0, z1) {
    return eventsIn('farm', z0, z1).filter((e) => !villagesIn(e.z - 400, e.z + 400).some((v) => v.side === e.side)
      && !eventsIn('arm', e.z - 360, e.z + 360).some((a) => a.side === e.side));
  }

  const ferriesIn = (z0, z1) => eventsIn('ferry', z0, z1);

  // --------------------------------------------------------------------------------------- the flight
  /** Middle of the main channel, ignoring side arms (the plane never strays up one). */
  function channel(z) {
    let l = naturalShore(-1, z), r = naturalShore(1, z);
    for (const s of [-1, 1]) {
      const at = villageAt(s, z);
      if (at) { if (s < 0) l = lerp(l, shoreX(s, z), at.w); else r = lerp(r, shoreX(s, z), at.w); }
    }
    return [l, r];
  }

  /** The plane's lateral position and height at z: a slow weave that swings through each great waterfall's spray. */
  function flightPoint(z, out = { x: 0, y: 0 }) {
    const [l, r] = channel(z);
    const half = (r - l) / 2, mid = (l + r) / 2;
    let x = mid + (N.n1(z / 690 + 91.3) * 0.62 + N.n1(z / 270 + 41.1) * 0.16) * Math.max(0, half - 70);
    let y = 34 + N.n1(z / 880 + 13.7) * 22 + N.n1(z / 330 + 2.9) * 6;
    for (const f of fallsIn(z - 520, z + 520)) {
      if (!f.hero) continue;
      const w = bell(z - f.z, 500, 0.06);
      if (w <= 0) continue;
      const shore = f.side < 0 ? l : r;
      x = lerp(x, shore - f.side * 46, w);
      y = lerp(y, 30, w);
    }
    for (const e of ferriesIn(z - 500, z + 500)) y = Math.max(y, lerp(y, 62, bell(z - e.z, 460, 0.25)));
    out.x = clamp(x, l + 44, r - 44);
    out.y = clamp(y, 16, 82);
    return out;
  }

  return {
    seed, noise: N, centerX, naturalHalf, naturalShore, shoreX, channel, eventsIn, villagesIn, villageAt, villageGround,
    fallsIn, fallLineZ, fallLedges, farmsIn, ferriesIn, flightPoint, armExtra,
  };
}
