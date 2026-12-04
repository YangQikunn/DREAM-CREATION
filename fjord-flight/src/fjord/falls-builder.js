// Where each waterfall runs: the gully it has cut into the rock, and the water laid down it. Both are built in
// the chunk workers (chunk-builder.js); waterfalls.js draws the water.
//
// A fall drops all but upright from ledge to ledge (fjord.fallLedges gives the ledges, fjord.fallLineZ the short
// cascade across each). Water cannot run far down a wooded slope unseen by the trees: where the rock stands on
// such a slope the fall ends among the trees at its head, and only where the rock itself goes down to the water
// does it reach the fjord. Each fall is one ribbon (the great falls have loose threads beside theirs), and across
// it up to three strands whose place, breadth and thickness are set here row by row: they part at one ledge and
// join again at a lower one, draw out into thinning veils on the way down and burst white where they strike.
import { clamp, lerp, smoothstep, saturate, rand } from './noise.js';

const FACE_STEP = 1.5, FACE_N = 480;             // the waterfalls' lookup of the rock face: metres, entries
const SHEER = 26;                                // a wooded slope lower than this: the water goes on into the fjord
const LEAST_DROP = 55;                           // a small fall that would show less bare rock than this is none

// Across a ribbon, closer together in the middle, where the water is.
const ACROSS = [-1, -0.74, -0.5, -0.29, -0.1, 0.1, 0.29, 0.5, 0.74, 1];
/** Floats per vertex in aShape: churn, horizon, strength, grain; three places, wet half width; three breadths,
 *  wet strength; three thicknesses, the layer's kind. */
export const SHAPE_STRIDE = 16;
// The ribbons of a fall. 0 a small fall; a great one has its heavy curtain (1) and thin loose threads beside it
// (2), each on a narrow ribbon of its own. Every fall also has its body (3): the same water reaching out from the
// wall, seen only from up or down the fjord, where the flat sheet is edge on and would be a cable.
const SMALL = 0, CURTAIN = 1, THREAD = 2, BODY = 3;
const THIN = [-1, -0.5, -0.16, 0.16, 0.5, 1];  // across a thread
const OUT = [-1, -0.62, -0.32, -0.08, 0.2, 1];  // across the body: -1 farthest out over the water

export function createFallsBuilder(fjord, surface, sun) {
  const N = fjord.noise;

  const groundCache = new Map();
  /**
   * What the wall under a fall allows: `lip`, where the water comes into view (no higher than the rim the layout
   * put it under: where the skyline is notched it pours out of the hanging valley rather than starting in the
   * air); `ground`, the head of the wooded slope; `plunge`, whether the rock goes down to the water; `end`, the
   * height the water is lost at; `seen`, whether there is rock enough to show a fall at all.
   */
  function wallUnder(f) {
    let v = groundCache.get(f.seed);
    if (v === undefined) {
      const P = surface.profile(f.side, f.z);
      // (A small fall pours from the edge of the first great cliff where a broad shelf lies back above it: on
      // the shelf it would be out of sight from below, and its top would hang in the air as a lone dash.)
      const shelved = !f.hero && P.off[9] - P.off[8] > 20 && f.lip > P.h[8] - 4;
      const ground = P.h[5];
      const lip = Math.min(f.lip, shelved ? P.h[8] - 3 : P.h[10] - 4);
      const plunge = !!f.hero || ground <= SHEER;
      v = { ground, lip, plunge, end: plunge ? -0.6 : ground - 3, seen: plunge || lip - ground >= LEAST_DROP };
      groundCache.set(f.seed, v);
    }
    return v;
  }

  /**
   * How far a waterfall has cut into the rock at (z, y), and how wet the rock is there. A fall that ends in the
   * trees cuts nothing below them, and they close over where it went.
   */
  function gullyAt(falls, side, z, y, out) {
    let carve = 0, wet = 0, bed = 0, channel = 0;
    for (let i = 0; i < falls.length; i++) {
      const f = falls[i];
      if (f.side !== side || y > f.lip + 26 || Math.abs(z - f.z) > 110) continue;
      const { lip, plunge, end, seen } = wallUnder(f);
      if (!seen || y > lip + 26) continue;
      const alive = plunge ? 1 : smoothstep(end - 4, end + 30, y);
      if (alive <= 0) continue;
      const dz = z - fjord.fallLineZ(f, y);
      // It swells and pinches on the way down, each flank on its own, so the two never run as a pair of ribs.
      const flank = 1 + N.n1(y / 31 + f.seed * 0.41 + (dz > 0 ? 17.3 : 0)) * 0.9 + N.n1(y / 13 + f.seed * 0.9 + (dz > 0 ? 5.1 : 0)) * 0.34;
      const w = (f.width * (1 + 1.3 * saturate(1 - y / f.lip) ** 2) + (f.hero ? 13 : 5)) * clamp(flank, 0.5, 1.9);
      const g = Math.exp(-(dz * dz) / (w * w));
      const below = 1 - smoothstep(lip - 12, lip + 18, y);
      const sunk = f.hero ? 1 : clamp(1 + N.n1(y / 53 + f.seed * 0.27) * 1.1, 0.4, 1.6);
      carve += g * below * (f.hero ? 7 : 4.4) * sunk * smoothstep(0, 9, y) * alive;
      // The rock steps the water strikes: each stands out under its ledge, flat on top and drawn back below.
      let landed = 0;
      for (const l of fjord.fallLedges(f)) {
        const dy = y - (l.y - l.cascade * 0.75);
        if (dy > 5 || dy < -34) continue;
        // (Its edge is broken along its length, so none juts out as one thin pointed blade.)
        const chipped = 0.45 + 0.75 * saturate(0.5 + N.n2(z / 5.7 + f.seed * 0.37, y / 9.3) * 1.4);
        const proud = smoothstep(3.4, -1.2, dy) * smoothstep(-20, -4, dy);
        carve -= Math.exp(-(dz * dz) / (w * w * 1.3)) * below * proud * (f.hero ? 3.8 : 2.8) * l.hit * chipped * smoothstep(3, 14, y) * alive;
        // Spray off the ledge soaks the rock under it far to either side.
        landed = Math.max(landed, l.hit * smoothstep(5, -2, dy) * smoothstep(-34, -6, dy));
      }
      // Broken rock in and beside the bed, so its flanks never run down the wall as two smooth ribs.
      if (g > 0.08 && !f.hero) carve += N.n2(z / 7.5 + f.seed, y / 6.2) * 2.4 * g * below * smoothstep(5, 20, y) * alive;
      // Black wet rock beside it: broad and ragged, broader under each ledge, combed into upright seeps.
      const ww = (w * (f.hero ? 0.86 : 1.45) + (f.hero ? 4 : 5) + N.n2(y / 17, z / 23 + f.seed) * 7 + N.n2(y / 5.3, z / 7 + f.seed) * 2.5) * (1 + 0.45 * landed);
      const seeps = saturate(0.9 + N.n2(z / 3.9 + f.seed * 0.19, y / 61) * 0.7);
      wet = Math.max(wet, Math.min(1, 1.3 * Math.exp(-(dz * dz) / (ww * ww))) * seeps * (1 - smoothstep(lip, lip + 22, y)) * alive);
      // Falling water wears away whatever stands out in its path: no block or ledge belt juts through it.
      const wide = f.hero ? w * 2.2 + 16 : w * 1.6 + 20;
      const open = Math.exp(-(((dz * dz) / (wide * wide)) ** 2)) * (1 - smoothstep(lip + 4, lip + 30, y)) * alive;
      bed = Math.max(bed, open * (f.hero ? 1 : 0.8));
      // Where the water runs no tree stands in it or crowds over it; below its end the wood closes over.
      const clear = (f.hero ? w : f.width * 1.4 + 7) + N.n2(y / 13, f.seed * 0.31) * 3;
      const cleared = plunge ? 1 : smoothstep(end + 8, end + 44, y);
      channel = Math.max(channel, Math.exp(-(((dz * dz) / (clear * clear)) ** 2)) * (1 - smoothstep(lip, lip + 16, y)) * cleared);
      // A small fall runs in a broad shallow re-entrant of its own: no spur beside it hides part of its drop.
      if (!f.hero) carve += open * (8 + N.n2(y / 71, f.seed * 0.13) * 3) * smoothstep(4, 40, y);
    }
    out.carve = carve; out.wet = wet; out.bed = bed; out.channel = channel;
    return out;
  }
  // ----------------------------------------------------------------------------------- waterfalls
  /**
   * Where the rock face stands, from the mesh just built: for any (z, y) the foremost rock within a few metres
   * to either side, as side * x (smaller is farther out over the water). Falling water stays in front of it.
   */
  function faceOf({ zs, nu, nv, disp, seg, side }) {
    const cache = new Array(nu);
    function column(i) {
      let face = cache[i];
      if (face) return face;
      face = cache[i] = new Float64Array(FACE_N).fill(1e12);
      const c = i + 2;
      for (let j = 0; j < nv - 1; j++) {
        if (seg[c * nv + j] >= 10.3) break;         // beyond the rim
        const o = (c * nv + j) * 3, q = o + 3;
        const y0 = disp[o + 1], y1 = disp[q + 1], u0 = side * disp[o], u1 = side * disp[q];
        const first = Math.max(0, Math.ceil(Math.min(y0, y1) / FACE_STEP)), last = Math.min(FACE_N - 1, Math.floor(Math.max(y0, y1) / FACE_STEP));
        for (let b = first; b <= last; b++) {
          const f = Math.abs(y1 - y0) < 1e-6 ? 0 : (b * FACE_STEP - y0) / (y1 - y0);
          const u = u0 + (u1 - u0) * f;
          if (u < face[b]) face[b] = u;
        }
      }
      for (let b = 1; b < FACE_N; b++) if (face[b] > 1e11) face[b] = face[b - 1];
      for (let b = FACE_N - 2; b >= 0; b--) if (face[b] > 1e11) face[b] = face[b + 1];
      return face;
    }
    return (z, y, reach = 1) => {
      let lo = 0, hi = nu - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (zs[mid] <= z) lo = mid; else hi = mid; }
      const at = clamp(y / FACE_STEP, 0, FACE_N - 1.001), b = Math.floor(at), f = at - b;
      let best = 1e12;
      for (let i = Math.max(0, lo - reach + 1); i <= Math.min(nu - 1, hi + reach - 1); i++) {
        const face = column(i);
        const u = face[b] + (face[b + 1] - face[b]) * f;
        if (u < best) best = u;
      }
      return best;
    };
  }

  // ------------------------------------------------------------ the shape of the water, row by row
  /** The strands that leave the main one at a ledge and come back to it lower down: where, and how far out. */
  function braidsOf(f, ledges, top, bottom) {
    const marks = [top - 8, ...ledges.map((l) => l.y - l.cascade * 0.4), Math.max(bottom, 0) - 30];
    return [0, 1].map((n) => {
      const spans = [];
      const r = (a, b) => rand(f.seed, n * 31 + a, b, 211);
      let at = n === 0 ? 0 : 1;
      for (let k = 0; at < marks.length - 1; k++) {
        const to = Math.min(marks.length - 1, at + 1 + Math.floor(r(k, 1) * 2.4));
        const out = f.hero ? 5.5 + r(k, 2) * 5.5 : 1.5 + f.width * 0.45 + r(k, 2) * 4.2;
        spans.push({ from: marks[at], to: marks[to], out: (n === 0 ? -1 : 1) * (r(k, 3) < 0.16 ? -0.6 : 1) * out, body: 0.42 + r(k, 4) * 0.42, thin: 0.42 + r(k, 5) * 0.34 });
        at = to + (r(k, 6) < 0.45 ? 1 : 0);
      }
      return spans;
    });
  }

  /**
   * The curtain of a fall at height y: out.c, out.s, out.d (three strands' places, breadths and thicknesses, in
   * metres off the fall's line), out.churn (broken white water), out.grain (come apart into drops).
   */
  function waterAt(f, ledges, braids, y, top, bottom, plunge, out) {
    const W = f.width, seed = (f.seed % 977) * 0.137;
    let k = 0;
    while (k < ledges.length && y < ledges[k].y - ledges[k].cascade) k++;
    const from = k === 0 ? top : ledges[k - 1].y - ledges[k - 1].cascade;
    const to = k < ledges.length ? ledges[k].y : bottom;
    // How far down this one leap the water is: gathered where it leaves a ledge, spread and thin as it lands.
    const leap = saturate((from - y) / Math.max(10, from - to));
    // Where it strikes: white all at once on the step, then a fan that runs down and out over the rock below,
    // paling as it spreads, until it gathers itself for the next leap. (Swelling the same above and below its
    // ledge, a strike looked like a bead on a string.)
    let splash = 0, fanned = 0, under = 0;
    for (let j = Math.max(0, k - 3); j < Math.min(ledges.length, k + 1); j++) {
      const l = ledges[j];
      const below = l.y - y;
      const length = (f.hero ? 26 : 18) + 30 * rand(f.seed, j, 11, 223) * l.hit;
      const here = smoothstep(-6, 3.5, below) * (1 - smoothstep(length * 0.7, length * 1.7, below)) * (0.45 + 0.55 * l.hit);
      if (here > splash) { splash = here; fanned = smoothstep(0, length, below); under = saturate(below / (length * 1.5)); }
    }
    const down = saturate((top - y) / Math.max(1, top - bottom));
    const thick = 0.66 + rand(f.seed, k, 3, 223) * 0.68;
    // Some leaps are lost behind the lip of the step below: only a breath of them shows.
    const hidden = rand(f.seed, k, 7, 223) < (f.hero ? 0.34 : 0.46) ? smoothstep(0.22, 0.74, leap) : 0;
    // Pulses of water and starved stretches.
    const flow = saturate(0.5 + N.n1(y / 57 + seed) * 1.1 + N.n1(y / 21 + seed * 2.3) * 0.5);
    const grow = 0.74 + 0.62 * down;
    const lumpy = 1 + N.n1(y / 9.3 + seed * 3.1) * 0.42 + N.n1(y / 4.1 + seed * 5.3) * 0.2;
    let s0 = W * (f.hero ? 0.34 : 0.28) * grow * (0.42 + 1.2 * leap ** 1.35) * (0.72 + 0.3 * thick) * lumpy;
    let d0 = thick * (1.2 - 0.74 * leap ** 1.2) * (f.hero ? 0.3 + 1.2 * flow : 0.08 + 1.62 * flow) * (1 - (f.hero ? 0.8 : 0.9) * hidden);
    // (Never so starved that it breaks off into a dash with nothing above it.)
    d0 = Math.max(d0, 0.13);
    s0 = lerp(s0, W * (f.hero ? 0.28 + 0.4 * fanned : 0.2 + 0.66 * fanned) * (0.8 + 0.3 * down) * lumpy, splash);
    d0 = lerp(d0, 1.45 - 0.95 * under, splash);
    const c0 = N.n1(y / 47 + seed * 1.7) * W * (f.hero ? 0.18 : 0.12);
    out.c[0] = c0; out.s[0] = Math.max(0.34, s0); out.d[0] = d0;
    for (let n = 0; n < 2; n++) {
      let open = 0, span = braids[n][0];
      for (const b of braids[n]) {
        if (y > b.from || y < b.to) continue;
        // It leaves over a ledge, swings out and draws in again lower down: never two lines side by side.
        const reachOf = Math.min(62, (b.from - b.to) * 0.6);
        open = smoothstep(b.from, b.from - reachOf, y) * smoothstep(b.to, b.to + reachOf * 1.15, y);
        span = b;
        break;
      }
      const sway = 0.8 + 0.4 * saturate(0.5 + N.n1(y / 43 + n * 7.7 + seed) * 1.3);
      out.c[n + 1] = c0 + (span ? span.out * open ** 0.7 * sway : 0);
      out.s[n + 1] = Math.max(0.26, out.s[0] * (span?.thin ?? 0.5));
      const run = saturate(0.5 + N.n1(y / 31 + n * 3.1 + seed * 0.7) * 1.45);
      out.d[n + 1] = smoothstep(0.04, 0.4, open) * (span?.body ?? 0) * (0.35 + 1.0 * run) * (0.7 + 0.3 * thick) + splash * open * 0.3;
    }
    let churn = splash * (1 - 0.7 * under), grain = saturate(leap * 0.45 * (0.4 + down) + down * 0.2 + hidden * 0.3);
    if (plunge) {
      // The foot: the strands fan apart into a low skirt of broken water over the last of the rock.
      const foot = smoothstep(f.hero ? 46 : 34, 1, y);
      if (foot > 0) {
        const spread = foot ** 1.5;
        const fan = f.hero ? 10 : 1.2 + W * 0.55;
        for (let q = 0; q < 3; q++) out.s[q] *= 1 + spread * (f.hero ? 1.1 : 0.95);
        out.c[1] = lerp(out.c[1], c0 - fan * (0.75 + 0.5 * rand(f.seed, 1, 4, 227)), spread);
        out.c[2] = lerp(out.c[2], c0 + fan * (0.75 + 0.5 * rand(f.seed, 2, 4, 227)), spread);
        out.d[1] = lerp(out.d[1], f.hero ? 0.62 : 0.34, spread);
        out.d[2] = lerp(out.d[2], f.hero ? 0.55 : 0.24, spread);
        out.d[0] = lerp(out.d[0], f.hero ? 1.0 : 0.66, foot);
        churn = Math.max(churn, foot * (f.hero ? 0.95 : 0.42));
        grain = Math.max(grain, foot * 0.5);
      }
    }
    // Low on a great fall, flown past close, the sheet gives way to the cords that strike the ledges
    // (cordOf): one broad veil there was a flat streaked curtain with the rock nowhere in it.
    if (f.hero) {
      const open = smoothstep(96, 52, y) * smoothstep(3, 18, y);
      for (let q = 0; q < 3; q++) {
        out.d[q] *= 1 - open * (q === 0 ? 0.62 : 0.45);
        out.s[q] *= 1 - open * 0.34;
      }
    }
    // (No broader than reads as falling water, and no more of the picture drawn than that needs.)
    for (let q = 0; q < 3; q++) out.s[q] = Math.min(out.s[q], f.hero ? 8.5 : 5.5);
    out.churn = churn; out.grain = grain;
    return out;
  }

  /** The thin loose threads beside a great fall: each leaves the lip on its own and some give out on the way. */
  function threadsAt(f, y, top, curtain, out) {
    const seed = (f.seed % 877) * 0.171;
    const gathered = 1 - 0.5 * smoothstep(150, 10, y);
    for (let n = 0; n < 3; n++) {
      const r = (k) => rand(f.seed, n, k, 229);
      const place = [-1.9, 1.55, 2.35][n] * f.width * (0.82 + 0.36 * r(1));
      const lip = top * (0.55 + 0.45 * r(2));
      const gone = r(3) < 0.4 ? top * (0.12 + r(4) * 0.3) : -200;
      out.c[n] = place * gathered + N.n1(y / 67 + seed + n * 5.1) * 3.2 + curtain.c[0] * 0.5;
      const lumpy = 1 + N.n1(y / 13 + seed + n * 9.7) * 0.5 + N.n1(y / 5.3 + n * 2.9) * 0.22;
      out.s[n] = (0.55 + r(5) * 0.6) * (0.75 + 0.8 * saturate((lip - y) / lip) + curtain.churn * 0.9) * lumpy;
      const flow = saturate(0.5 + N.n1(y / 39 + seed + n * 3.7) * 1.4);
      out.d[n] = smoothstep(lip, lip - 38, y) * smoothstep(gone - 25, gone + 55, y) * (0.34 + 0.55 * flow) * (1 + curtain.churn * 0.35)
        * (0.5 + 0.5 * smoothstep(8, 70, y));
    }
    out.churn = curtain.churn * 0.6; out.grain = Math.min(1, 0.45 + curtain.grain * 0.5);
    return out;
  }

  const blank = () => ({ c: [0, 0, 0], s: [1, 1, 1], d: [0, 0, 0], churn: 0, grain: 0 });

  // ------------------------------------------------------------ the cords low on a great fall
  // Where each leaves the sheet: metres up, and how far off the line of the fall (in its widths).
  const CORDS = [[66, -0.95], [84, 0.62], [54, -0.3], [74, 1.18], [46, 0.2], [60, -1.5]];
  const CORD_ACROSS = [-1, -0.56, -0.2, 0.2, 0.56, 1];
  // (How many of the rock mesh's columns each side a cord stands clear of: on the coarse far mesh one column's
  // face is a step, and the cord's sheet would fold across it.)
  const CORD_REACH = 2;
  const rough = { d: 0, crack: 0, ledge: 0 };

  /**
   * The next ledge of the crag under (z, y): where its rock stands out as a lip with a flat top, looked for over a
   * leap of `least` to `most` metres. Without one the water lands where its leap ends.
   */
  function ledgeUnder(faceAt, side, z, y, least, most) {
    let best = y - most, found = 0.3;
    for (let at = y - least; at > Math.max(3, y - most); at -= 0.5) {
      const here = surface.crag(side * faceAt(z, Math.max(0.5, at), 1), at, z, rough).ledge;
      if (here > found) { found = here; best = at; } else if (found > 0.45) break;
    }
    return best;
  }

  /**
   * One cord: from where it leaves the sheet it falls to a ledge, bursts white on it, runs off along the lip and
   * leaps again, out from the rock and back to it at the next. Returns its rows and where it struck.
   */
  function cordOf(f, n, faceAt, reach) {
    const r = (a, b) => rand(f.seed, n * 37 + a, b, 241);
    let [y, off] = CORDS[n];
    off *= f.width * (0.88 + 0.28 * r(0, 1));
    const top = y;
    const rows = [], strikes = [];
    let struck = 0.35;                        // (the first leap leaves the sheet gently)
    for (let k = 0; y > 1 && k < 16; k++) {
      const out = off + (r(k, 2) - 0.5) * 2;
      let next = ledgeUnder(faceAt, f.side, fjord.fallLineZ(f, y) + out, y, 5 + r(k, 3) * 4, 13 + r(k, 4) * 9);
      if (next < 5) next = -0.8;
      const gap = y - next;
      // Along the lip it goes one way or the other, mostly out from the middle of the fall.
      const way = (r(k, 5) < 0.68 ? 1 : -1) * (off >= 0 ? 1 : -1);
      const run = way * (1.1 + r(k, 6) * r(k, 6) * 4.2);
      const heavy = 0.55 + 0.75 * r(k, 7);
      const steps = Math.max(5, Math.round(gap / 0.8));
      for (let q = k === 0 ? 0 : 1; q <= steps; q++) {
        const t = q / steps;
        const at = y - gap * t;
        const place = off + run * ((1 - Math.exp(-3.4 * t)) / 0.967);
        const burst = struck * (1 - smoothstep(0.02, 0.34, t));
        const lumpy = 1 + N.n1(at / 3.3 + f.seed * 0.7 + n * 3.1) * 0.5 + N.n1(at / 1.4 + n * 5.7) * 0.24;
        // Gathered as it nears the next lip; broad and broken just after it struck the last.
        const s0 = Math.max(0.2, (0.36 + 0.3 * t + burst * 1.25) * lumpy * (0.7 + 0.45 * heavy));
        const d0 = heavy * (1.45 - 0.9 * Math.pow(t, 0.6) + burst * 0.5);
        const split = (0.7 + 1.9 * t) * (0.7 + 0.6 * r(k, 8));
        const w = {
          c: [place, place + way * split, place - way * split * (0.45 + 0.4 * r(k, 9))],
          s: [s0, s0 * 0.42 + 0.06, s0 * 0.3 + 0.05],
          d: [d0, d0 * (0.2 + 0.55 * burst) * smoothstep(0, 0.2, t), d0 * (0.1 + 0.5 * burst) * smoothstep(0, 0.12, t)],
          churn: Math.min(1, burst * 1.15), grain: Math.min(1, 0.5 + 0.45 * t + 0.35 * burst),
        };
        // Off the lip it flies out clear of the rock and falls back on to the next.
        const stand = 0.42 + Math.sin(Math.PI * Math.min(1, t * 1.08)) * (0.35 + 1.1 * r(k, 10));
        rows.push({ y: at, w, stand, strength: smoothstep(top + 0.1, top - 9, at) });
      }
      off += run;
      y = next;
      struck = 0.62 + 0.38 * r(k, 11);
      if (next > 5) strikes.push({ y: next, off, size: 1.15 + 1.5 * r(k, 12) * heavy, strength: 0.42 + 0.34 * struck });
    }
    for (const row of rows) {
      const w = row.w;
      let edge = 0;
      // (Room enough for the soft tail of a broad burst, or the ribbon's straight edge cuts it off.)
      for (let q = 0; q < 3; q++) edge = Math.max(edge, Math.abs(w.c[q] - w.c[0]) + w.s[q] * 3);
      row.half = edge + 0.35;
      row.z = fjord.fallLineZ(f, row.y);
      row.u = faceAt(row.z + w.c[0], Math.max(0.4, row.y), reach) - row.stand;
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < rows.length - 1; i++) rows[i].u = Math.min(rows[i].u, (rows[i - 1].u + rows[i].u * 2 + rows[i + 1].u) / 4);
    }
    return { rows, strikes };
  }

  function buildFalls(job, lod, lodIndex, z0, z1, falls, mesh, shade) {
    const mine = falls.filter((f) => f.side === job.side && f.z >= z0 && f.z < z1 && wallUnder(f).seen);
    if (!mine.length) return null;
    const faceAt = faceOf(mesh);
    const reach = lodIndex === 0 ? 2 : 1;
    const pos = [], aFall = [], aShape = [], idx = [], bases = [];
    const rows = lod.fallRows;
    for (const f of mine) {
      const side = job.side;
      const { lip: brink, plunge, end } = wallUnder(f);
      const ledges = fjord.fallLedges(f).filter((l) => l.y < brink - 12 && l.y > Math.max(end, 4) + 10);
      const braids = braidsOf(f, ledges, brink, end);
      const impacts = [];
      let curtainLight = null;
      let baseZ = f.z, baseU = side * fjord.shoreX(side, f.z);
      for (const [kind, thread] of f.hero ? [[CURTAIN], [THREAD, 0], [THREAD, 1], [THREAD, 2]] : [[SMALL]]) {
        const top = brink * (kind === THREAD ? 0.97 : 1);
        const seed = rand(f.seed, kind, thread ?? 4, 61) * 9.7 + (f.seed % 97) * 0.113;
        const across = kind === THREAD ? THIN : ACROSS;
        // How far each vertex may stand out from the line of the water to clear a knob of rock beside it.
        const limit = f.hero ? 5 : 3.6;
        const stand = kind === THREAD ? 0.7 : 0.9;     // off the rock by this much
        const path = [];
        // How far out the water must come at each row to clear the rock, never going back in on the way down.
        let outmost = 1e12;
        for (let i = 0; i <= rows; i++) {
          const y = lerp(top, end, (i / rows) ** 1.04); // from the lip to the foot
          const water = waterAt(f, ledges, braids, y, brink, end, plunge, blank());
          let w = water;
          if (kind === THREAD) {
            const all = threadsAt(f, y, top, water, blank());
            w = { c: [all.c[thread], 0, 0], s: [all.s[thread], 1, 1], d: [all.d[thread], 0, 0], churn: all.churn, grain: all.grain };
          }
          let strength = 1;
          if (!plunge) {
            // Lost in the trees: it comes apart, spreads over the broken rock at their head, and is gone.
            const lost = smoothstep(end + 70, end + 10, y);
            for (let q = 0; q < 3; q++) w.s[q] *= 1 + 0.9 * lost;
            w.grain = Math.max(w.grain, lost);
            strength *= smoothstep(end + 4, end + 62, y);
          }
          const z = fjord.fallLineZ(f, y);
          const here = faceAt(z + w.c[0], Math.max(0.4, y), reach) - stand;
          outmost = Math.min(outmost, here);
          path.push({ x: 0, u: outmost, here, y, z, w, strength });
        }
        // Between the rocks it strikes it flies in one clean line (the taut string stretched outside them), but
        // never far off the rock behind it, or it would hang in the air in front of its own bed. Following every hollow, it snaked: seen from down the fjord, the wall's own
        // ins and outs became a hose's bends.
        const hull = [];
        for (let i = 0; i < path.length; i++) {
          while (hull.length > 1) {
            const a = path[hull[hull.length - 2]], b = path[hull[hull.length - 1]], c = path[i];
            if ((b.u - a.u) * (a.y - c.y) >= (c.u - a.u) * (a.y - b.y)) hull.pop(); else break;
          }
          hull.push(i);
        }
        // ("The rock behind it" is the wall's broad shape there, some sixty metres of it: measured from every
        // hollow, the water would follow each one in again.)
        const span = Math.max(2, Math.round((30 * rows) / Math.max(60, top - end)));
        for (let h = 0; h < hull.length - 1; h++) {
          const a = path[hull[h]], b = path[hull[h + 1]];
          for (let i = hull[h]; i <= hull[h + 1]; i++) {
            const taut = lerp(a.u, b.u, (a.y - path[i].y) / Math.max(1e-6, a.y - b.y));
            let sum = 0;
            for (let q = -span; q <= span; q++) sum += path[clamp(i + q, 0, path.length - 1)].here;
            path[i].x = side * Math.min(path[i].here, Math.max(taut, sum / (span * 2 + 1) - 6));
          }
        }
        // Smooth the line so it never kinks over the finest relief, keeping it in front of the rock.
        for (let pass = 0; pass < 10; pass++) {
          for (let i = 1; i < path.length - 1; i++) {
            path[i].x = side * Math.min(side * path[i].x, side * (path[i - 1].x + path[i].x * 2 + path[i + 1].x) / 4);
          }
        }
        // Where the bed lies back the water can only tumble down it, white and broken.
        for (let i = 0; i < path.length; i++) {
          const p = path[i], a = path[Math.max(0, i - 4)], b = path[Math.min(path.length - 1, i + 4)];
          const laid = smoothstep(0.42, 1.0, Math.abs(b.x - a.x) / Math.max(0.5, Math.abs(a.y - b.y)));
          p.w.churn = Math.max(p.w.churn, laid * 0.55);
          // The broken dark rock the water has soaked, either side of all its strands.
          const w = p.w;
          let spread = 0, edge = 0;
          for (let q = 0; q < 3; q++) {
            if (w.d[q] < 0.03) continue;
            spread = Math.max(spread, Math.abs(w.c[q]));
            // (A faint strand needs less room round it than a full one: every metre of ribbon is fill.)
            edge = Math.max(edge, Math.abs(w.c[q]) + w.s[q] * (1.35 + 0.85 * saturate(w.d[q] * 1.6)));
          }
          // (A thread's narrow ribbon follows its one strand; the others lie about the line of the fall.)
          p.mid = kind === THREAD ? w.c[0] : 0;
          if (kind === THREAD) edge = w.s[0] * 2.4;
          p.wetHalf = 0; p.wetAmount = 0;
          // (The great falls' broad wet rock is the wall's own: see gullyAt.)
          if (kind === SMALL) {
            p.wetHalf = Math.min(10, (1.8 + f.width * 0.85 + spread * 0.5) * (1 + 0.42 * N.n2(p.y / 27, f.seed * 0.7) + 0.35 * w.churn));
            p.wetAmount = smoothstep(top + 4, top - 26, p.y) * (plunge ? smoothstep(1, 7, p.y) : smoothstep(end + 12, end + 52, p.y))
              * saturate(0.78 + N.n1(p.y / 83 + f.seed * 0.31) * 0.6);
          }
          p.half = Math.max(edge, p.wetHalf * 1.12) + 0.6;
        }
        // (The ribbon's own outline changes gently, or its facets would show.)
        for (let pass = 0; pass < 6; pass++) {
          let prev = path[0].half;
          for (let i = 1; i < path.length - 1; i++) {
            const here = path[i].half;
            path[i].half = Math.max(here, (prev + here * 2 + path[i + 1].half) / 4);
            prev = here;
          }
        }
        const hzBase = [];
        for (let i = 0; i < path.length; i += Math.max(1, Math.floor(path.length / 24))) {
          const { x, y, z, here } = path[i];
          const far = surface.horizonTan(x - side * 9, Math.max(1, y), z, sun[0], sun[1], 6);
          // (Shaded where the rock behind it is shaded too: standing a few metres out from its bed, it must not
          // catch a sun its own wall does not have and glow against it.)
          // (Not the great falls: flown through, they stand clear of their wall and flare in what light there is.)
          const bed = f.hero ? -1 : shade.horizon(side * (here + stand), Math.max(1, y), z, -side, 0.25, 0);
          hzBase.push([i, Math.max(far, bed, shade.horizon(x - side * 1.5, Math.max(1, y), z, -side, 0.25, 0))]);
        }
        for (const sample of hzBase) sample[1] = Math.min(sample[1], 0.46);
        for (let pass = 0; pass < 4; pass++) {
          let prev = hzBase[0][1];
          for (let i = 1; i < hzBase.length - 1; i++) {
            const here = hzBase[i][1];
            hzBase[i][1] = (prev + here * 2 + hzBase[i + 1][1]) / 4;
            prev = here;
          }
        }
        const ownAt = (i) => {
          let a = 0;
          while (a < hzBase.length - 2 && hzBase[a + 1][0] < i) a++;
          const [i0, h0] = hzBase[a], [i1, h1] = hzBase[Math.min(a + 1, hzBase.length - 1)];
          return i1 === i0 ? h0 : lerp(h0, h1, saturate((i - i0) / (i1 - i0)));
        };
        // A great fall is lit all of a piece, by its curtain: a thread with a shadow of its own, laid over the
        // bright water beside it, bit black scallops out of it.
        if (kind === CURTAIN) curtainLight = ownAt;
        const hzAt = kind === THREAD && curtainLight
          ? (i) => curtainLight(rows * saturate((brink - path[i].y) / (brink - end)) ** (1 / 1.04))
          : ownAt;
        const sections = path.map(({ x, y, z, half, mid }) => across.map((a, q) => {
          // The edges hang a little behind the middle, never inside the rock beside them, and never so far out
          // in front of it that the ribbon is drawn into a spike.
          const back = side * x + a * a * Math.min(1.3, half * 0.08);
          // The sheet is a flat panel from each vertex to the next, so each must clear the rock half way to its
          // neighbours, across and up and down: a lip standing between two of them would poke through the water.
          const from = (a + across[Math.max(0, q - 1)]) * 0.5, to = (a + across[Math.min(across.length - 1, q + 1)]) * 0.5;
          const probes = Math.max(1, Math.ceil(((to - from) * half) / 2.6));
          let clear = 1e12;
          for (let p = 0; p <= probes; p++) {
            const at = z + mid + lerp(from, to, p / probes) * half;
            for (let dy = -1.2; dy <= 1.2; dy += 1.2) clear = Math.min(clear, faceAt(at, Math.max(0.4, y + dy), reach) - 0.45);
          }
          return Math.max(Math.min(back, clear), side * x - limit);
        }));
        // (On the great falls, which are seen close, more passes: the sheet bellies over a ledge, never kinks on it.)
        for (let pass = 0; pass < (f.hero ? 12 : 5); pass++) {
          for (let i = 1; i < sections.length - 1; i++) {
            for (let a = 0; a < across.length; a++) {
              sections[i][a] = Math.min(sections[i][a], (sections[i - 1][a] + sections[i][a] * 2 + sections[i + 1][a]) / 4);
            }
          }
        }
        const first = pos.length / 3;
        const n = across.length;
        let run = 0;
        for (let i = 0; i < path.length; i++) {
          const p = path[i], w = p.w;
          if (i > 0) run += Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y, p.z - path[i - 1].z);
          const hz = hzAt(i);
          for (let q = 0; q < n; q++) {
            pos.push(side * sections[i][q], p.y, p.z + p.mid + across[q] * p.half - z0);
            // (The first is in metres off the line of the fall, so the water's own shapes are the same size
            // however broad the ribbon is.)
            aFall.push(p.mid + across[q] * p.half, run, seed, across[q]);
            // (A great fall's strength is carried two up, so its shader can give it more and finer detail.)
            aShape.push(w.churn, hz, p.strength + (f.hero ? 2 : 0), w.grain,
              w.c[0], w.c[1], w.c[2], p.wetHalf,
              w.s[0], w.s[1], w.s[2], p.wetAmount,
              w.d[0], w.d[1], w.d[2], kind);
          }
          if (i > 0) {
            const a1 = first + i * n, a0 = a1 - n;
            for (let a = 0; a < n - 1; a++) idx.push(a0 + a, a1 + a, a0 + a + 1, a0 + a + 1, a1 + a, a1 + a + 1);
          }
        }
        if (kind === SMALL || kind === CURTAIN) {
          const last = path[path.length - 1];
          baseZ = last.z + last.w.c[0]; baseU = side * last.x;
          // Its body, reaching out from the wall along the middle of the main water.
          const at = pos.length / 3, m = OUT.length;
          let along = 0;
          for (let i = 0; i < path.length; i++) {
            const p = path[i], w = p.w;
            if (i > 0) along += Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y, p.z - path[i - 1].z);
            const broad = w.s[0];
            // Broken along its length like the water it belongs to: knots and starved stretches, and an outer
            // part that draws away from the inner one and back.
            const knots = saturate(0.5 + N.n1(p.y / 19 + f.seed * 0.37) * 1.35 + N.n1(p.y / 7.1 + f.seed) * 0.55);
            const loose = saturate(0.5 + N.n1(p.y / 29 + f.seed * 0.71) * 1.35 + N.n1(p.y / 10.3 + f.seed * 1.9) * 0.5);
            const inner = broad * (0.45 + 0.7 * knots) + 0.3;
            const outer = broad * (0.5 + 1.0 * loose) + 0.5;
            const away = broad * 0.95 + 0.7 + 1.9 * loose;
            const from = -(away + outer * 1.7 + 0.5), to = 0.8;
            const hz = hzAt(i);
            // (Low on a great fall it is the cords that are seen along the wall, not one broad veil.)
            const thinned = f.hero ? 1 - 0.55 * smoothstep(96, 48, p.y) * smoothstep(3, 18, p.y) : 1;
            for (let q = 0; q < m; q++) {
              const out = (from + to) / 2 + (OUT[q] * (to - from)) / 2;
              pos.push(side * (side * p.x + out), p.y, p.z + w.c[0] - z0);
              aFall.push(out, along, seed + 3.7, OUT[q]);
              aShape.push(w.churn, hz, p.strength + (f.hero ? 2 : 0), Math.max(0.62, w.grain),
                -(broad * 0.6 + 0.4), -away, 0, 0,
                inner, outer, 1, 0,
                w.d[0] * (0.2 + 1.0 * knots) * thinned, (w.d[0] * (0.06 + 0.5 * loose) + w.churn * 0.15) * thinned, 0, BODY);
            }
            if (i > 0) {
              const a1 = at + i * m, a0 = a1 - m;
              for (let a = 0; a < m - 1; a++) idx.push(a0 + a, a1 + a, a0 + a + 1, a0 + a + 1, a1 + a, a1 + a + 1);
            }
          }
        }
        if (kind === CURTAIN) {
          for (const l of ledges) {
            if (l.y < 10) continue;
            const at = l.y - l.cascade * 0.8;
            let i = 0;
            while (i < path.length - 1 && path[i].y > at) i++;
            const p = path[i];
            impacts.push({ x: p.x - side * 1.4, y: p.y, z: p.z + p.w.c[0], size: 1.6 + p.w.s[0] * 1.15, strength: 0.3 + l.hit * 0.45 });
          }
        }
      }
      const low = [];
      if (f.hero && lodIndex < 2) {
        for (let n = 0; n < CORDS.length; n++) {
          const cord = cordOf(f, n, faceAt, CORD_REACH);
          const first = pos.length / 3, m = CORD_ACROSS.length;
          let run = 0;
          // Each edge stays in front of whatever rock stands there, and the sheet is then smoothed down the cord
          // and across it, as the curtain's is (it bellies over a ledge, never kinks on it). Left as the rock's
          // bumps had it, the edges jumped in and out with every one of them as the cord's breadth changed, and the
          // sheet folded into chevrons.
          const sections = cord.rows.map(({ y, w, z, u, half }) => CORD_ACROSS.map((a) => {
            const clear = faceAt(z + w.c[0] + a * half, Math.max(0.4, y), CORD_REACH) - 0.38;
            return Math.max(Math.min(u, clear), u - 2.6);
          }));
          for (let pass = 0; pass < 12; pass++) {
            for (let i = 1; i < sections.length - 1; i++) {
              for (let a = 0; a < m; a++) sections[i][a] = Math.min(sections[i][a], (sections[i - 1][a] + sections[i][a] * 2 + sections[i + 1][a]) / 4);
            }
          }
          for (let pass = 0; pass < 6; pass++) {
            for (const row of sections) {
              for (let a = 1; a < m - 1; a++) row[a] = Math.min(row[a], (row[a - 1] + row[a] * 2 + row[a + 1]) / 4);
            }
          }
          for (let i = 0; i < cord.rows.length; i++) {
            const { y, w, z, u, half, strength } = cord.rows[i];
            if (i > 0) run += Math.hypot(u - cord.rows[i - 1].u, y - cord.rows[i - 1].y, w.c[0] - cord.rows[i - 1].w.c[0]);
            const hz = curtainLight(rows * saturate((brink - y) / (brink - end)) ** (1 / 1.04));
            for (let q = 0; q < m; q++) {
              const at = w.c[0] + CORD_ACROSS[q] * half;
              pos.push(side * sections[i][q], y, z + at - z0);
              // (It has fallen a long way already: read so, its lumps are drawn out like falling water.)
              aFall.push(at, run + 34, (f.seed % 89) * 0.113 + n * 1.73, CORD_ACROSS[q]);
              aShape.push(w.churn, hz, strength + 2, w.grain,
                w.c[0], w.c[1], w.c[2], 0,
                w.s[0], w.s[1], w.s[2], 0,
                w.d[0], w.d[1], w.d[2], THREAD);
            }
            if (i > 0) {
              const a1 = first + i * m, a0 = a1 - m;
              for (let a = 0; a < m - 1; a++) idx.push(a0 + a, a1 + a, a0 + a + 1, a0 + a + 1, a1 + a, a1 + a + 1);
            }
          }
          for (const hit of cord.strikes) {
            if (hit.y > 62) continue;
            const z = fjord.fallLineZ(f, hit.y) + hit.off;
            low.push({ x: side * (faceAt(z, hit.y + 0.6, reach) - 1.1), y: hit.y + 0.4, z, size: hit.size, strength: hit.strength });
          }
        }
      }
      bases.push({
        x: side * baseU, z: baseZ, side, lip: brink, width: f.width, hero: !!f.hero, seed: f.seed, foot: plunge ? 1 : 0,
        impacts: [...impacts.sort((p, q) => q.strength * q.size - p.strength * p.size).slice(0, 18),
          ...low.sort((p, q) => q.strength * q.size - p.strength * p.size).slice(0, 20)],
        horizon: surface.horizonTan(side * baseU - side * 24, 18, baseZ, sun[0], sun[1], 4),
      });
    }
    return {
      position: new Float32Array(pos), aFall: new Float32Array(aFall), aShape: new Float32Array(aShape), index: new Uint32Array(idx), bases,
    };
  }

  return { wallUnder, gullyAt, buildFalls };
}
