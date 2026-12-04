// The fuselage is one parametric surface P(z, k): k runs 0 bottom centre → 1 widest point → 2 window sill
// → 3 window header → 4 roof centre. Windows are real openings: each window cell is a frame lofted on that
// surface to a rounded aperture, with a reveal, an inner frame, rubber seals and a pane set into it.
import {
  V, clamp, lerp, smooth, span, stations, curve1D, surface, ringSurface, cap, tube, lathe, blob, place, merge,
  sweep, ellipseSection, paint, skin, thin, cellLoops,
} from './geom.js';
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Rng } from '../lib/core.js';

export const THRUST_Y = -0.58;
export const PROP_Z = 3.07;
export const LINER = 0.045;

//        z:    hw    yMid   yBot  nBot   sill  hwSill  head  hwHead  yTop  nRoof
const TABLE = [
  [-5.75, 0.030, -0.30, -0.44, 2.2, -0.230, 0.026, -0.190, 0.022, -0.160, 2.0],
  [-5.20, 0.125, -0.32, -0.52, 2.4, -0.180, 0.108, -0.105, 0.088, -0.050, 2.0],
  [-4.40, 0.275, -0.37, -0.67, 2.8, -0.120, 0.240, 0.015, 0.190, 0.115, 2.2],
  [-3.40, 0.455, -0.45, -0.88, 3.3, -0.050, 0.415, 0.200, 0.325, 0.335, 2.5],
  [-2.50, 0.605, -0.50, -1.05, 3.8, 0.000, 0.575, 0.440, 0.485, 0.570, 3.0],
  [-1.75, 0.690, -0.52, -1.15, 4.2, 0.040, 0.678, 0.585, 0.595, 0.722, 3.4],
  [-0.80, 0.718, -0.52, -1.19, 4.4, 0.022, 0.708, 0.630, 0.625, 0.780, 3.4],
  [0.20, 0.722, -0.52, -1.20, 4.4, 0.004, 0.712, 0.650, 0.628, 0.800, 3.4],
  [0.90, 0.710, -0.52, -1.19, 4.1, -0.012, 0.700, 0.650, 0.612, 0.788, 3.4],
  [1.12, 0.698, -0.525, -1.185, 3.9, -0.022, 0.688, 0.616, 0.598, 0.756, 3.4],
  // Ahead of the windshield the "sill" drops away toward the cowl: it is where the rounded deck meets the sides.
  [1.46, 0.658, -0.545, -1.17, 3.2, -0.125, 0.647, 0.490, 0.555, 0.620, 3.2],
  [1.97, 0.575, -0.58, -1.135, 2.4, -0.318, 0.567, 0.300, 0.450, 0.400, 3.0],
];
const column = (i) => curve1D(TABLE.map((r) => [r[0], r[i]]));
const C = {
  hw: column(1), yMid: column(2), yBot: column(3), nBot: column(4), sill: column(5),
  hwSill: column(6), head: column(7), hwHead: column(8), yTop: column(9), nR: column(10),
};

const superFrac = (c, s, n) => Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n);

/** Point on the skin. `side` +1 is the pilot's side (+X). */
export function P(z, k, side = 1) {
  let x, y;
  if (k <= 1) {
    const th = -Math.PI / 2 + clamp(k, 0, 1) * (Math.PI / 2);
    const c = Math.max(0, Math.cos(th)), s = Math.max(0, -Math.sin(th));
    const r = superFrac(c, s, C.nBot(z));
    x = C.hw(z) * c * r;
    y = C.yMid(z) - (C.yMid(z) - C.yBot(z)) * s * r;
  } else if (k <= 2) {
    const t = k - 1;
    x = C.hw(z) + (C.hwSill(z) - C.hw(z)) * t * t;
    y = lerp(C.yMid(z), C.sill(z), t);
  } else if (k <= 3) {
    const v = k - 2;
    x = C.hwSill(z) + (C.hwHead(z) - C.hwSill(z)) * Math.pow(v, 1.6);
    y = lerp(C.sill(z), C.head(z), v);
  } else {
    const ph = clamp(k - 3, 0, 1) * (Math.PI / 2);
    const c = Math.max(0, Math.cos(ph)), s = Math.max(0, Math.sin(ph));
    const r = superFrac(c, s, C.nR(z));
    x = C.hwHead(z) * c * r;
    y = C.head(z) + (C.yTop(z) - C.head(z)) * s * r;
  }
  return V(side * x, y, z);
}

/** Ring parameter v in [-4, 4] (period 8): sign is the side, magnitude is k. */
const ringPoint = (z, v) => {
  let w = v;
  if (w > 4) w -= 8;
  if (w < -4) w += 8;
  return P(z, Math.abs(w), w >= 0 ? 1 : -1);
};

const KS = [].concat(span(0, 1, 11), span(1, 2, 5).slice(1), span(2, 3, 6).slice(1), span(3, 4, 9).slice(1));
const ringVs = (kMax) => {
  const up = KS.filter((k) => k <= kMax + 1e-9);
  return up.slice(1).map((k) => -k).reverse().concat(up);
};

const awayFromAxis = (p) => V(p.x, p.y + 0.5, 0);

function skinNormal(z, k, side) {
  const h = 2e-3;
  const du = P(Math.min(1.97, z + h), k, side).sub(P(Math.max(-5.75, z - h), k, side));
  const dk = P(z, Math.min(4, k + h), side).sub(P(z, Math.max(0, k - h), side));
  const n = V().crossVectors(du, dk);
  if (n.lengthSq() < 1e-14) return V(side, 0, 0);
  n.normalize();
  if (n.dot(awayFromAxis(P(z, k, side))) < 0) n.negate();
  return n;
}
const inset = (z, k, side, d) => P(z, k, side).addScaledVector(skinNormal(z, k, side), -d);

// ---------------------------------------------------------------- windshield, deck, roof

const zBase = (w) => 1.46 - 0.34 * Math.pow(Math.abs(w), 2.2);
/** Height of the cowl deck on the centre line. */
const deckCrown = curve1D([[1.12, 0.048], [1.46, 0.047], [1.97, 0.047]]);
/**
 * Cowl deck ahead of the windshield, s = x as a fraction of the half-width where it meets the sides. At the
 * windshield's corners it is a low camber; forward of them it rounds over into a true cowl, turning down to meet
 * the sides without a crease and arriving at the firewall as the same round as the engine cowl ahead of it.
 */
function deckPoint(s, z) {
  const edge = C.sill(z);
  const round = Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(s)), 2.1)), lerp(1, 0.5, smooth(1.12, 1.66, z)));
  return V(s * C.hwSill(z), edge + (deckCrown(z) - edge) * round, z);
}
/** Sample positions across the deck, crowded toward the sides where it turns down. */
const acrossDeck = (t) => Math.sin(t * Math.PI * 0.5);

/** Roof, s in [-1, 1] from the -X header across to the +X header; a = 0 at the back, 1 at the windshield top. */
function roofPoint(s, a) {
  const ph = (1 - Math.min(1, Math.abs(s))) * (Math.PI / 2);
  const side = s >= 0 ? 1 : -1;
  const qb = Math.cos(ph) * superFrac(Math.cos(ph), Math.sin(ph), 3.4);
  const zTop = 1.02 - 0.12 * Math.pow(Math.max(0, qb), 2.2);
  return P(lerp(-1.75, zTop, a), 3 + ph / (Math.PI / 2), side);
}

const XC = C.hwHead(0.9);
const topCache = new Map();
function windshieldTop(w) {
  const key = Math.round(w * 4000);
  let p = topCache.get(key);
  if (!p) {
    const aw = Math.min(1, Math.abs(w));
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (Math.abs(roofPoint(mid, 1).x) / XC < aw) lo = mid; else hi = mid;
    }
    p = roofPoint((w < 0 ? -1 : 1) * ((lo + hi) / 2), 1);
    if (aw < 1e-6) p.x = 0;
    topCache.set(key, p);
  }
  return p;
}

/** Windshield surface: w in [-1, 1] across, v from the base on the deck to the header. */
export function windshield(w, v) {
  const side = w >= 0 ? 1 : -1;
  const aw = Math.min(1, Math.abs(w));
  const base = deckPoint(w, zBase(w));
  const top = windshieldTop(w);
  const p = base.clone().lerp(top, v);
  const pillar = P(lerp(1.12, 0.9, v), 2 + v, side);
  const straight = deckPoint(side, 1.12).lerp(windshieldTop(side), v);
  p.addScaledVector(pillar.sub(straight), aw * aw * aw);
  const bulge = 0.032 * Math.sin(Math.PI * clamp(v, 0, 1)) * (1 - w * w);
  p.y += bulge * 0.62;
  p.z += bulge * 0.78;
  return p;
}

function windshieldNormal(w, v) {
  const h = 3e-3;
  const du = windshield(clamp(w + h, -1, 1), v).sub(windshield(clamp(w - h, -1, 1), v));
  const dv = windshield(w, clamp(v + h, 0, 1)).sub(windshield(w, clamp(v - h, 0, 1)));
  const n = V().crossVectors(du, dv).normalize();
  if (n.dot(V(w * 0.4, 0.55, 0.8)) < 0) n.negate();
  return n;
}

// ---------------------------------------------------------------- window frames

/** Geometry from rings of { p, n }, closed around; winding follows the given normals triangle by triangle. */
function loopStrip(rings, closed = true) {
  const N = rings[0].length;
  const pos = [], nor = [], idx = [];
  for (const ring of rings) {
    for (const { p, n } of ring) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); }
  }
  const a = V(), b = V();
  const tri = (i, j, k) => {
    const A = rings[Math.floor(i / N)][i % N], B = rings[Math.floor(j / N)][j % N], D = rings[Math.floor(k / N)][k % N];
    a.subVectors(B.p, A.p); b.subVectors(D.p, A.p);
    const c = a.cross(b);
    if (c.lengthSq() < 1e-15) return;
    const want = A.n.dot(c) + B.n.dot(c) + D.n.dot(c);
    if (want >= 0) idx.push(i, j, k); else idx.push(i, k, j);
  };
  for (let r = 0; r < rings.length - 1; r++) {
    for (let j = 0; j < (closed ? N : N - 1); j++) {
      const j1 = (j + 1) % N;
      tri(r * N + j, (r + 1) * N + j, (r + 1) * N + j1);
      tri(r * N + j, (r + 1) * N + j1, r * N + j1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

export const TRIM = { frame: 0x444b43, liner: 0x757768, head: 0x827c6d, floor: 0x33312c, bulk: 0x55564a, seal: 0x0e0f10 };

/**
 * One window: S(u, v) is the wall point, N(u, v) its outward normal, loops from cellLoops().
 * `samples` collects points the cabin's ambient light comes in through.
 */
function windowCell(bins, S, N, loops, { paintOuter = true, depth = LINER, glassDepth = 0.012, samples, area }) {
  const { outer, inner, center } = loops;
  const at = ([u, v], d, flip = 1) => {
    const n = N(u, v);
    return { p: S(u, v).addScaledVector(n, -d), n: n.multiplyScalar(flip) };
  };
  const mix2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const band = (d, flip, ts) => ts.map((t) => outer.map((o, i) => at(mix2(o, inner[i], t), d, flip)));

  if (paintOuter) bins.add('skin', skin(loopStrip(band(0, 1, [0, 0.5, 1])), 0));
  // Reveal: the thickness of the wall seen at the edge of the opening.
  const midC = S(center[0], center[1]).addScaledVector(N(center[0], center[1]), -depth * 0.5);
  const reveal = [0, 1].map((k) => inner.map((q) => {
    const a = at(q, k * depth, 1);
    const toward = midC.clone().sub(a.p);
    toward.addScaledVector(a.n, -toward.dot(a.n)).normalize();
    return { p: a.p, n: toward };
  }));
  bins.add('hardInt', paint(loopStrip(reveal), TRIM.frame, 0.55, 0.1));
  bins.add('hardInt', paint(loopStrip(band(depth, -1, [0, 1])), TRIM.frame, 0.55, 0.1));
  const loop3 = (d) => inner.map((q) => at(q, d).p);
  bins.add('hardExt', paint(tube(loop3(0.004), 0.0085, { radial: 4, closed: true, segments: Math.round(inner.length * 0.68) }), TRIM.seal, 0.75, 0));
  bins.add('hardInt', paint(tube(loop3(depth - 0.004), 0.0075, { radial: 4, closed: true, segments: Math.round(inner.length * 0.66) }), TRIM.seal, 0.7, 0));
  // Screw heads round the inner frame: low domes lying flat on the trim, dull with use. (As bare eight-faced
  // points they caught the light as a string of white diamonds.)
  for (let i = 0; i < outer.length; i += Math.max(1, Math.floor(outer.length / 11))) {
    const s = at(mix2(outer[i], inner[i], 0.55), depth + 0.0006);
    bins.add('hardInt', paint(lathe([[0.0046, 0], [0.0042, 0.001], [0.0024, 0.0017], [0.0004, 0.0014]], 8, s.p, s.n.clone().negate()),
      (p) => (p.distanceTo(s.p) < 0.0024 ? 0x2a2c29 : 0x4e524b), 0.55, 0.6));
  }
  // The first ring collapses onto the centre (a closed fan); starting any wider leaves a pinhole in every pane.
  const pane = [0, 0.5, 1.0].map((t) => inner.map((q) => at(mix2(center, q, t), glassDepth, 1)));
  bins.add('glass', loopStrip(pane));
  if (samples) {
    const pts = [center, ...[0, 0.25, 0.5, 0.75].map((f) => mix2(center, inner[Math.floor(f * inner.length)], 0.62))];
    for (const q of pts) samples.push({ p: S(q[0], q[1]), n: N(q[0], q[1]), a: area / pts.length });
  }
}

const SIDE_CELLS = [
  { quad: [[0.11, 0], [1.12, 0], [0.90, 1], [0.11, 1]], margins: [0.03, 0.026, 0.033, 0.03], radius: 0.065, area: 0.42 },
  { quad: [[-0.84, 0], [0.11, 0], [0.11, 1], [-0.84, 1]], margins: [0.075, 0.045, 0.058, 0.045], radius: 0.09, area: 0.36 },
  { quad: [[-1.62, 0], [-0.84, 0], [-0.84, 1], [-1.62, 1]], margins: [0.12, 0.055, 0.095, 0.09], radius: 0.12, area: 0.24 },
];

// ---------------------------------------------------------------- cabin light

/**
 * How much daylight reaches a cabin vertex through the windows: a cheap form-factor sum over window samples.
 * Written to aAO, which only dims sky and environment light; the sun is left to the shadow map.
 */
export function bakeCabinAO(g, samples, { floor = 0.13, gain = 1.0, scale = 1 } = {}) {
  const p = g.attributes.position, nr = g.attributes.normal;
  let attr = g.attributes.aAO;
  if (!attr) { attr = new THREE.BufferAttribute(new Float32Array(p.count).fill(1), 1); g.setAttribute('aAO', attr); }
  const q = V(), n = V(), l = V();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    n.fromBufferAttribute(nr, i);
    let e = 0;
    for (const s of samples) {
      l.subVectors(s.p, q);
      const d2 = l.lengthSq();
      const d = Math.sqrt(d2) || 1e-4;
      l.divideScalar(d);
      const through = Math.max(0, s.n.dot(l));
      const facing = Math.max(0, n.dot(l) * 0.78 + 0.22);
      e += (s.a * facing * (0.35 + 0.65 * through)) / (Math.PI * d2 * 0.55 + s.a * 2.2);
    }
    let ao = floor + (1 - floor) * Math.pow(clamp(e * gain, 0, 1), 0.85);
    ao *= lerp(1, 0.45, smooth(-0.45, -0.92, q.y));
    attr.setX(i, ao * attr.getX(i) * scale);
  }
  return g;
}

// ---------------------------------------------------------------- build

export function buildFuselage(bins) {
  const samples = [];

  // Lower hull from the firewall to the aft end of the cabin, and the full rear fuselage.
  const zFront = stations(-1.75, 1.97, 28, [-1.62, -0.84, 0.11, 0.9, 1.12, 1.46]);
  bins.add('skin', skin(surface((z, v) => ringPoint(z, v), zFront, ringVs(2), { outward: awayFromAxis }), 0));
  const zRear = stations(-5.75, -1.75, 28, [-5.65, -5.5]);
  const fullVs = ringVs(4);
  bins.add('skin', skin(surface((z, v) => ringPoint(z, v), zRear, fullVs, { outward: awayFromAxis }), 0));
  bins.add('skin', skin(cap(fullVs.slice(0, -1).map((v) => ringPoint(-5.75, v)), V(0, 0, -1)), 0));

  // Roof, deck, the solid panel behind the last window, rain gutters.
  bins.add('skin', skin(surface((s, a) => roofPoint(s, a), span(-1, 1, 24), span(0, 1, 20), { outward: awayFromAxis }), 0));
  bins.add('skin', skin(surface(
    (t, a) => deckPoint(acrossDeck(t), lerp(zBase(acrossDeck(t)), 1.97, a)), span(-1, 1, 52), span(0, 1, 18), { outward: (p) => V(p.x, p.y + 0.5, 0) },
  ), 0));
  for (const side of [1, -1]) {
    bins.add('skin', skin(surface((z, v) => P(z, 2 + v, side), span(-1.75, -1.62, 2), span(0, 1, 6), { outward: awayFromAxis }), 0));
    const gutter = stations(-1.7, 0.9, 18).map((z) => inset(z, 3, side, -0.004));
    bins.add('skin', skin(tube(gutter, 0.011, { radial: 5, segments: 36 }), 0));
  }

  // Side windows.
  for (const side of [1, -1]) {
    const S = (z, v) => P(z, 2 + v, side);
    const N = (z, v) => skinNormal(z, 2 + clamp(v, 0, 1), side);
    for (const c of SIDE_CELLS) {
      const loops = cellLoops({ quad: c.quad, metric: [1, 0.6], margins: c.margins, radius: c.radius, samples: 44 });
      windowCell(bins, S, N, loops, { samples, area: c.area });
    }
    // Sliding-pane divider in the door window. Its ends bury into the frame: stopping short, it floats.
    const bar = span(0.02, 0.98, 8).map((v) => inset(0.47 - 0.03 * v, 2 + v, side, 0.02));
    bins.add('hardExt', paint(tube(bar, 0.0085, { radial: 5 }), 0x1a1c1c, 0.45, 0.6));
  }

  // Windshield: two panes either side of a slim centre post.
  for (const half of [1, -1]) {
    const quad = half > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[-1, 0], [0, 0], [0, 1], [-1, 1]];
    const margins = half > 0 ? [0.016, 0.023, 0.021, 0.008] : [0.016, 0.008, 0.021, 0.023];
    const loops = cellLoops({ quad, metric: [0.66, 0.82], margins, radius: 0.05, samples: 52 });
    windowCell(bins, windshield, (w, v) => windshieldNormal(clamp(w, -1, 1), clamp(v, 0, 1)), loops, {
      glassDepth: 0.006, depth: 0.026, samples, area: 0.5,
    });
  }
  // The painted seam strips over the windshield's outer edges.
  const edge = (fn, n) => span(0, 1, n).map(fn);
  for (const side of [1, -1]) {
    bins.add('skin', skin(tube(edge((v) => windshield(side, v).add(V(side * 0.004, 0, 0.002)), 10), 0.014, { radial: 6 }), 0));
  }
  bins.add('hardExt', paint(tube(edge((t) => windshield(t * 2 - 1, 0.004).add(V(0, 0.006, 0.004)), 36), 0.011, { radial: 5, segments: 60 }), TRIM.seal, 0.75, 0));

  buildLiner(bins);
  buildCowl(bins);
  buildEngine(bins);
  buildExteriorDetails(bins);

  return { samples };
}

function buildLiner(bins) {
  const kLow = [0.55, 0.65, 0.75, 0.85, 0.93, 1, 1.2, 1.45, 1.7, 1.85, 2];
  // The skin has no inside face, so every cabin joint must overlap or the sky shows through it: the liner runs
  // past the firewall, and the firewall and rear bulkhead reach below the floor and out behind the liner.
  const zl = stations(-1.74, 1.535, 22, [1.12]);
  const inward = (p) => V(-p.x, -(p.y + 0.4), 0);
  for (const side of [1, -1]) {
    bins.add('softInt', paint(surface((z, k) => inset(z, k, side, LINER), zl, kLow, { outward: inward }), (p) => (p.y > -0.3 ? TRIM.liner : TRIM.bulk), 0.82));
    // The sill ledge closes the gap between skin and liner.
    bins.add('hardInt', paint(surface(
      (z, t) => inset(z, 2, side, t * (LINER + 0.012)), stations(-1.74, 1.12, 20), [0, 0.5, 1], { outward: () => V(0, 1, 0) },
    ), TRIM.frame, 0.45, 0.15));
    bins.add('softInt', paint(surface((z, v) => inset(z, 2 + v, side, LINER), span(-1.74, -1.62, 2), span(0, 1, 6), { outward: inward }), TRIM.liner, 0.85));
  }
  // Overhead hardware sits just behind the header; where it lies close against the roof it shades it.
  const under = (s, a, drop) => roofPoint(s, a).addScaledVector(skinNormalAtRoof(s, a), -(LINER + drop));
  // A sun visor: a padded panel with rounded ends, folded up a finger's width under the headliner.
  const round = (u) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 6)), 0.35);
  const visorAt = (side, u, v, lift = 0) => {
    const pad = Math.sin(Math.PI * clamp(v, 0, 1)) * Math.sin(Math.PI * clamp(u, 0.03, 0.97));
    // A stitched crease runs along its middle.
    const crease = Math.exp(-(((v - 0.52) / 0.07) ** 2)) * Math.sin(Math.PI * clamp(u, 0.05, 0.95));
    return under(side * lerp(0.17, 0.66, u), 0.925 - v * 0.095 * round(u), 0.016 + 0.008 * v + 0.009 * pad - 0.0035 * crease + lift);
  };
  const shadePoints = [];
  for (const side of [1, -1]) {
    for (let i = 0; i <= 14; i++) for (let j = 0; j <= 5; j++) shadePoints.push(under(side * lerp(0.17, 0.66, i / 14), 0.922 - (j / 5) * 0.1 * round(i / 14), 0));
  }
  const header = span(-1, 1, 40).map((s) => under(s, 0.995, 0));

  // Headliner, quilted between its ribs: aged vinyl, never one flat grey. It is darker where it meets the header
  // and the side rails, shaded behind the folded visors, and grubby where hands reach up to them.
  const quilt = (s, a) => {
    const p = roofPoint(s, a);
    const n = skinNormalAtRoof(s, a);
    const puff = 0.011 * Math.pow(Math.abs(Math.sin(a * Math.PI * 9) * Math.sin((s * 0.5 + 0.5) * Math.PI * 8)), 0.5);
    return p.addScaledVector(n, -(LINER * 0.75 + puff));
  };
  const near = (p, list) => list.reduce((best, q) => Math.min(best, p.distanceToSquared(q)), 1e9) ** 0.5;
  const liner = surface(quilt, span(-1, 1, 64), span(0, 1, 60), { outward: (p) => V(-p.x * 0.4, -1, 0) });
  bins.add('softInt', paint(liner, (p) => {
    const age = 0.62 * Math.sin(p.x * 9.3 + Math.sin(p.z * 7.1) * 1.7) * Math.sin(p.z * 8.2 - p.x * 3.1) + 0.38 * Math.sin(p.x * 31 + p.z * 23) * Math.sin(p.z * 37 - p.x * 17);
    const seat = 0.52 + 0.48 * smooth(0.012, 0.075, near(p, shadePoints));
    const joint = 0.62 + 0.38 * smooth(0.012, 0.11, near(p, header));
    const rail = 0.7 + 0.3 * smooth(0.0, 0.14, P(clamp(p.z, -1.7, 0.9), 3, 1).x - LINER - Math.abs(p.x));
    const grime = Math.exp(-(((Math.abs(p.x) - 0.12) / 0.09) ** 2)) * smooth(0.62, 0.9, p.z);
    return new THREE.Color(TRIM.head).lerp(new THREE.Color(0x5c4c34), clamp(grime * 0.5 + Math.max(0, age) * 0.28, 0, 0.7))
      .multiplyScalar(seat * joint * rail * (1 + age * 0.07));
  }, 0.86));
  // Its sewn joints: a piped welt with a row of pale stitches either side, along the roof and across it.
  const sewn = (pts) => {
    bins.add('softInt', paint(tube(pts, 0.0036, { radial: 5, segments: pts.length * 3 }), 0x4a4334, 0.6, 0));
    for (const off of [-0.0085, 0.0085]) {
      const row = pts.map((p, i) => {
        const along = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
        return p.clone().addScaledVector(V(0, 1, 0).cross(along).normalize(), off).add(V(0, -0.0012, 0));
      });
      let length = 0;
      for (let i = 1; i < row.length; i++) length += row[i].distanceTo(row[i - 1]);
      bins.add('softInt', paint(tube(row, 0.0011, { radial: 3, segments: Math.max(24, Math.round(length / 0.0045)) }),
        (p, i) => new THREE.Color(Math.floor(i / 3) % 3 === 2 ? 0x4d4636 : 0xb7aa86), 0.8, 0));
    }
  };
  const roofLine = (s, a) => quilt(s, a).add(V(0, -0.0095, 0));
  for (const s of [-0.74, 0, 0.74]) sewn(span(0.5, 0.985, 18).map((a) => roofLine(s, a)));
  sewn(span(-0.74, 0.74, 24).map((s) => roofLine(s, 0.79)));
  for (const z of [0.1, -0.84, -1.62]) {
    const rib = [];
    for (const side of [-1, 1]) {
      const ks = side < 0 ? [3, 3.2, 3.4, 3.6, 3.8, 4] : [3.8, 3.6, 3.4, 3.2, 3];
      for (const k of ks) rib.push(inset(z, k, side, LINER + 0.008));
    }
    bins.add('hardInt', paint(tube(rib, 0.016, { radial: 6, segments: 30 }), TRIM.frame, 0.6, 0.1));
  }
  // Windshield header trim and centre post cover, seen from inside.
  bins.add('hardInt', paint(tube(span(-1, 1, 20).map((w) => windshield(w, 0.995).addScaledVector(windshieldNormal(w, 0.99), -0.027)), 0.016, { radial: 7, segments: 36 }), TRIM.frame, 0.6, 0.1));
  bins.add('hardInt', paint(tube(span(0.02, 0.99, 8).map((v) => windshield(0, v).addScaledVector(windshieldNormal(0, v), -0.018)), 0.0085, { radial: 7, segments: 14 }), TRIM.frame, 0.5, 0.15));
  for (const side of [1, -1]) {
    bins.add('hardInt', paint(tube(span(0, 1, 8).map((v) => windshield(side, v).addScaledVector(windshieldNormal(side * 0.98, v), -0.034)), 0.015, { radial: 7, segments: 14 }), TRIM.frame, 0.6, 0.1));
  }

  // The rest of the overhead hardware, which gives the ceiling its scale from the pilot's seat: the two folded
  // sun visors on their rods, a wing-root fresh-air vent in each corner and the dome lamp.
  for (const side of [1, -1]) {
    // Padded vinyl gone brown and supple: a stitched crease along the middle, a row of stitches inside the edge,
    // a bound edge rubbed pale where fingers pull it down.
    const visor = surface((u, v) => visorAt(side, u, v), span(0, 1, 28), span(0, 1, 12), { outward: () => V(0, -1, 0) });
    bins.add('softInt', paint(visor, (p, i) => {
      const u = Math.floor(i / 13) / 28, v = (i % 13) / 12;
      const worn = smooth(0.55, 1.0, v) * (0.5 + 0.5 * Math.sin(u * 23 + Math.sin(u * 61))) * Math.sin(Math.PI * u);
      const crease = Math.exp(-(((v - 0.52) / 0.09) ** 2));
      const mottle = Math.sin(p.x * 57 + Math.sin(p.z * 43) * 2) * Math.sin(p.z * 71 + p.x * 29);
      return new THREE.Color(0x3b3022).lerp(new THREE.Color(0x73603f), worn * 0.62)
        .multiplyScalar((1 - 0.38 * crease) * (0.78 + 0.22 * smooth(0, 0.3, v)) * (1 + 0.09 * mottle));
    }, 0.56, 0));
    const binding = [];
    for (let i = 0; i <= 14; i++) binding.push(visorAt(side, i / 14, 1));
    for (let i = 14; i >= 0; i -= 2) binding.push(visorAt(side, i / 14, 0).add(V(0, -0.001, 0)));
    bins.add('softInt', paint(tube(binding, 0.0052, { radial: 5, closed: true, segments: 56 }), (p) => new THREE.Color(0x5d4a2e)
      .multiplyScalar(1 + 0.3 * Math.sin(p.x * 41 + Math.sin(p.z * 67) * 2)), 0.5, 0));
    const stitched = (v0, u0, u1) => bins.add('softInt', paint(tube(span(u0, u1, 22).map((u) => visorAt(side, u, v0, 0.0024)), 0.00105, { radial: 3, segments: 96 }),
      (p, i) => new THREE.Color(Math.floor(i / 3) % 3 === 2 ? 0x3a2f20 : 0xb49e72), 0.8, 0));
    stitched(0.14, 0.07, 0.93);
    stitched(0.86, 0.07, 0.93);
    stitched(0.58, 0.1, 0.9);
    // The rod it swings on, in two screwed clamps on the header.
    bins.add('hardInt', paint(tube([0.12, 0.42, 0.72].map((f) => under(side * f, 0.934, 0.017)), 0.0058, { radial: 6, segments: 8 }), 0x6f726d, 0.38, 0.9));
    for (const f of [0.13, 0.71]) {
      const c = under(side * f, 0.938, 0.013);
      bins.add('hardInt', paint(blob(c, 0.017, 0.011, 0.022, { seg: 10, power: 4 }), 0x23231f, 0.5, 0.3));
      bins.add('hardInt', paint(blob(c.clone().add(V(0, -0.011, 0)), 0.0042, 0.0022, 0.0042, { seg: 8 }), 0x70736c, 0.45, 0.85));
    }
    const at = under(side * 0.8, 0.88, 0.0);
    const down = skinNormalAtRoof(side * 0.8, 0.88).negate();
    bins.add('hardInt', paint(lathe([[0.036, 0], [0.033, 0.018], [0.027, 0.022], [0.027, 0.022], [0.021, 0.012], [0.001, 0.016]], 12, at, down), (p) => (p.distanceTo(at) < 0.026 ? 0x101111 : 0x5d6158), 0.4, 0.45));
  }
  // The dome lamp: a worn bezel round a ribbed milky lens, with its switch beside it.
  const dome = under(0, 0.8, -0.002);
  bins.add('hardInt', paint(lathe([[0.054, 0], [0.052, 0.012], [0.043, 0.017], [0.043, 0.017], [0.039, 0.012]], 24, dome, V(0, -1, 0), { scaleX: 1.35 }), 0x585a52, 0.42, 0.75));
  const lens = lathe([[0.04, 0.011], [0.034, 0.021], [0.024, 0.027], [0.012, 0.03], [0.001, 0.031]], 24, dome, V(0, -1, 0), { scaleX: 1.35 });
  bins.add('hardInt', paint(lens, (p) => new THREE.Color(0x9b9682).multiplyScalar(0.9 + 0.16 * Math.sin(p.x * 620)), 0.28, 0));
  bins.add('hardInt', paint(blob(dome.clone().add(V(0.1, -0.016, 0.004)), 0.007, 0.008, 0.012, { seg: 8, power: 2.6 }), 0x14140f, 0.5, 0.2));

  // Floor, rear bulkhead, firewall.
  const floorY = -0.93;
  const halfAt = (z) => {
    let lo = 0.3, hi = 1;
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (P(z, m, 1).y < floorY) lo = m; else hi = m; }
    return Math.max(0.1, P(z, lo, 1).x - LINER + 0.01);
  };
  bins.add('softInt', paint(surface(
    (z, t) => V(t * halfAt(z), floorY, z), span(-1.72, 1.52, 14), span(-1, 1, 6), { outward: () => V(0, 1, 0) },
  ), TRIM.floor, 0.9));
  for (let i = -5; i <= 5; i++) {
    bins.add('hardInt', paint(tube([V(i * 0.09, floorY + 0.004, -1.55), V(i * 0.09, floorY + 0.004, 0.0), V(i * 0.085, floorY + 0.004, 1.3)], 0.006, { radial: 3, segments: 4 }), 0x4a4c4e, 0.55, 0.7));
  }
  const seal = 0.012; // how far inside the skin the end walls reach
  const section = (z) => {
    const ring = [];
    for (let i = 0; i <= 10; i++) ring.push(inset(z, 0.5 + (i / 10) * 2.5, 1, seal));
    for (let i = 1; i <= 8; i++) ring.push(inset(z, 3 + i / 8, 1, seal));
    for (let i = 1; i <= 8; i++) ring.push(inset(z, 4 - i / 8, -1, seal));
    for (let i = 1; i <= 10; i++) ring.push(inset(z, 3 - (i / 10) * 2.5, -1, seal));
    return ring;
  };
  bins.add('softInt', paint(cap(section(-1.72), V(0, 0, 1)), TRIM.bulk, 0.9));
  const fire = [];
  // Its top stays under the sill: any higher and the corners poke out through the cowl deck.
  for (let i = 0; i <= 12; i++) fire.push(inset(1.52, 0.5 + (i / 12) * 1.46, 1, seal));
  for (let i = 0; i <= 12; i++) fire.push(inset(1.52, 1.96 - (i / 12) * 1.46, -1, seal));
  bins.add('softInt', paint(cap(fire, V(0, 0, -1)), 0x1d1e1c, 0.9));
  // Trim over the joints whose two sides are tessellated differently (hairline cracks otherwise): a cant rail
  // where the headliner meets the window frames, and a bead down each door post.
  for (const side of [1, -1]) {
    const rail = stations(-1.735, 0.93, 20).map((z) => inset(z, 3, side, LINER - 0.012));
    bins.add('hardInt', paint(tube(rail, 0.018, { radial: 6, segments: 30 }), TRIM.frame, 0.65, 0.1));
    for (const z of [-1.62, -0.84, 0.11]) {
      const bead = span(0, 1, 6).map((v) => inset(z, 2 + v, side, LINER - 0.003));
      bins.add('hardInt', paint(tube(bead, 0.009, { radial: 5, segments: 8 }), TRIM.frame, 0.6, 0.1));
    }
    const corner0 = span(0, 1, 6).map((v) => inset(-1.718, 2 + v, side, 0.03));
    bins.add('hardInt', paint(tube(corner0, 0.022, { radial: 5, segments: 8 }), TRIM.frame, 0.7, 0.05));
  }
  // Gussets where the windshield, the roof and the door posts meet.
  for (const side of [1, -1]) {
    const corner = windshield(side, 1).addScaledVector(windshieldNormal(side * 0.97, 0.99), -0.03);
    bins.add('hardInt', paint(blob(corner.add(V(0, 0.006, -0.012)), 0.027, 0.024, 0.042, { seg: 8, power: 2.6 }), TRIM.frame, 0.75, 0.05));
  }

  // Door furniture: armrests, pull handles, a map pocket with a folded chart.
  for (const side of [1, -1]) {
    const wall = (z, y, d = 0) => {
      let lo = 0.5, hi = 2;
      for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (P(z, m, side).y < y) lo = m; else hi = m; }
      return inset(z, lo, side, LINER + d);
    };
    bins.add('softInt', paint(tube([wall(0.18, -0.2, 0.02), wall(0.4, -0.215, 0.045), wall(0.68, -0.215, 0.045), wall(0.86, -0.17, 0.02)], 0.027, { radial: 10, segments: 20 }), 0x33271c, 0.62));
    bins.add('hardInt', paint(tube([wall(0.55, -0.09, 0.012), wall(0.58, -0.09, 0.04), wall(0.72, -0.095, 0.04), wall(0.75, -0.095, 0.012)], 0.009, { radial: 6, segments: 14 }), 0xa7a9a4, 0.3, 0.95));
    for (const z of [0.14, 0.11 - 0.95, 1.04]) {
      bins.add('hardInt', paint(tube([wall(z, -0.62, 0.006), wall(z, -0.3, 0.006), wall(z, 0.0, 0.006)], 0.007, { radial: 5 }), TRIM.frame, 0.5, 0.3));
    }
    bins.add('softInt', paint(tube([wall(0.26, -0.36, 0.012), wall(0.55, -0.37, 0.02), wall(0.84, -0.35, 0.012)], 0.016, { radial: 8 }), 0x3a2c1f, 0.7));
    const chart = new RoundedBoxGeometry(0.014, 0.15, 0.3, 2, 0.005);
    bins.add('softInt', paint(place(chart, { pos: wall(0.55, -0.33, 0.022), rot: V(0.04, 0, side * 0.14) }), (p) => (p.y > -0.28 ? 0xcfc6a8 : 0x9fb0a0), 0.85));
  }
}

function skinNormalAtRoof(s, a) {
  const h = 4e-3;
  const du = roofPoint(clamp(s + h, -1, 1), a).sub(roofPoint(clamp(s - h, -1, 1), a));
  const dv = roofPoint(s, clamp(a + h, 0, 1)).sub(roofPoint(s, clamp(a - h, 0, 1)));
  const n = V().crossVectors(du, dv).normalize();
  if (n.dot(V(roofPoint(s, a).x * 0.8, 0.5, 0)) < 0) n.negate();
  return n;
}

/** Radius, from the thrust axis, of the fuselage's front section at angle a. */
function firewallRadius() {
  const outline = ringVs(2).map((v) => ringPoint(1.97, v));
  for (const s of span(1, -1, 36).slice(1, -1)) outline.push(deckPoint(acrossDeck(s), 1.97));
  const pts = outline.map((p) => [p.x, p.y - THRUST_Y]);
  return (a) => {
    const dx = Math.cos(a), dy = Math.sin(a);
    let best = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      const ex = x1 - x0, ey = y1 - y0;
      const det = dx * -ey + dy * ex;
      if (Math.abs(det) < 1e-9) continue;
      const t = (x0 * -ey + y0 * ex) / det;
      const u = (dx * y0 - dy * x0) / det;
      if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t);
    }
    return best || 0.6;
  };
}

const COWL_JOINT = 2.352;

function buildCowl(bins) {
  const o = V(0, THRUST_Y, 0);
  const ax = V(0, 0, 1);
  // Lathe about +Y then turned so that "along" is +Z.
  const shell = [
    [0.452, 2.73], [0.447, 2.80], [0.452, 2.868], [0.468, 2.912], [0.497, 2.938], [0.532, 2.938], [0.566, 2.914],
    [0.592, 2.866], [0.607, 2.80], [0.621, 2.66], [0.630, 2.50], [0.630, COWL_JOINT],
  ];
  bins.add('skin', skin(lathe(shell, 128, o, ax, { flip: true }), 4));
  // Dark inner liner of the cowl so nothing shows through the mouth.
  bins.add('hardExt', paint(lathe([[0.452, 2.74], [0.535, 2.66], [0.575, 2.45], [0.58, 2.3]], 36, o, ax), 0x0c0d0e, 0.85, 0.3, 0.25));
  // The accessory cowl: round at its front joint, the fuselage's own section at the firewall.
  const rf = firewallRadius();
  // It starts just inside the engine cowl and runs a finger's width up into it: with the two merely meeting, the
  // sky shows through the joint from the seat as a bright ruled line.
  const nose = (a, t, lift = 0) => {
    const r = lerp(0.6275, rf(a) + 0.002, smooth(0, 1, t)) + lift;
    return V(Math.cos(a) * r, THRUST_Y + Math.sin(a) * r, lerp(COWL_JOINT + 0.016, 1.962, t));
  };
  bins.add('skin', skin(surface((a, t) => nose(a, t), span(0, Math.PI * 2, 128), span(0, 1, 14), { outward: (p) => V(p.x, p.y - THRUST_Y, 0) }), 4));
  // Cooling-gill flaps along the lower rear of the cowl, standing slightly open.
  for (let i = 0; i < 5; i++) {
    const a0 = Math.PI * (1.2 + i * 0.122), a1 = a0 + Math.PI * 0.112;
    const flap = (a, u) => {
      const p = nose(a, 0.66 + u * 0.34, 0.006 + u * 0.024);
      p.z -= u * 0.035;
      return p;
    };
    bins.add('skin', skin(surface(flap, span(a0, a1, 4), span(0, 1, 3), { outward: (p) => V(p.x, p.y - THRUST_Y, 0) }), 4));
    bins.add('hardExt', paint(surface((a, u) => flap(a, u).add(V(-Math.cos(a) * 0.006, -Math.sin(a) * 0.006, 0)), span(a0, a1, 4), span(0, 1, 3), { outward: (p) => V(-p.x, THRUST_Y - p.y, 0) }), 0x16171a, 0.7, 0.4, 0.5));
  }
  // Bulkhead that closes the front of the cabin shell.
  const front = ringVs(2).map((v) => ringPoint(1.962, v));
  for (const s of span(1, -1, 36).slice(1, -1)) front.push(deckPoint(acrossDeck(s), 1.962));
  bins.add('hardExt', paint(cap(front, V(0, 0, 1)), 0x131416, 0.8, 0.3, 0.3));
  // Fasteners round the lower half of the cowl seam (over the top, in front of the pilot, the skin runs clean).
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + 0.05;
    if (Math.sin(a) > -0.1) continue;
    bins.add('hardExt', paint(blob(V(Math.cos(a) * 0.6305, THRUST_Y + Math.sin(a) * 0.6305, 2.39), 0.0085, 0.0085, 0.0085, { seg: 5 }), 0xa9aaac, 0.3, 0.9));
  }
}

function buildEngine(bins) {
  const o = V(0, THRUST_Y, 0);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI / 2 + (i / 9) * Math.PI * 2;
    const dir = V(Math.cos(a), Math.sin(a), 0);
    const fins = [[0.03, 0.13]];
    for (let f = 0; f < 6; f++) {
      const h = 0.165 + f * 0.031;
      fins.push([0.049, h], [0.072, h + 0.01], [0.049, h + 0.022]);
    }
    fins.push([0.05, 0.352], [0.064, 0.354], [0.064, 0.378], [0.052, 0.4], [0.03, 0.418], [0.001, 0.422]);
    const at = V(0, THRUST_Y, 2.665);
    bins.add('hardExt', paint(lathe(fins, 9, at, dir), 0x77797d, 0.48, 0.85, 0.55));
    const side = V(-dir.y, dir.x, 0);
    for (const s of [-1, 1]) {
      const rocker = at.clone().addScaledVector(dir, 0.4).addScaledVector(side, s * 0.05).add(V(0, 0, 0.012));
      bins.add('hardExt', paint(blob(rocker, 0.032, 0.032, 0.036, { seg: 7, power: 3 }), 0x25272b, 0.4, 0.6, 0.7));
      const rod = [at.clone().addScaledVector(dir, 0.13).addScaledVector(side, s * 0.018).add(V(0, 0, 0.09)), rocker.clone().add(V(0, 0, 0.03))];
      bins.add('hardExt', paint(tube(rod, 0.0085, { radial: 4, segments: 1 }), 0xa2a4a8, 0.35, 0.9, 0.7));
    }
    // Intake pipe curving back to the accessory case.
    const pipe = [
      at.clone().addScaledVector(dir, 0.33).add(V(0, 0, -0.05)),
      at.clone().addScaledVector(dir, 0.27).add(V(0, 0, -0.13)),
      at.clone().addScaledVector(dir, 0.14).add(V(0, 0, -0.16)),
    ];
    bins.add('hardExt', paint(tube(pipe, 0.022, { radial: 5, segments: 5 }), 0x33353a, 0.5, 0.7, 0.45));
  }
  bins.add('hardExt', paint(lathe([[0.19, 2.52], [0.19, 2.66], [0.175, 2.74], [0.13, 2.79], [0.12, 2.80], [0.12, 2.80], [0.095, 2.86], [0.07, 2.94], [0.052, 3.03], [0.052, 3.06]], 28, o, V(0, 0, 1)), 0x5c5f65, 0.42, 0.85, 0.7));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    bins.add('hardExt', paint(blob(V(Math.cos(a) * 0.135, THRUST_Y + Math.sin(a) * 0.135, 2.785), 0.012, 0.012, 0.014, { seg: 6 }), 0x9a9ca0, 0.35, 0.9, 0.8));
  }
  const baffle = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    baffle.push(V(Math.cos(a) * 0.578, THRUST_Y + Math.sin(a) * 0.578, 2.47));
  }
  bins.add('hardExt', paint(cap(baffle, V(0, 0, 1)), 0x0a0a0b, 0.9, 0.1, 0.2));
}

function buildExteriorDetails(bins) {
  const rng = new Rng(4127);
  // Exhaust stack under the right side of the cowl.
  const exhaust = [V(-0.2, -1.04, 2.2), V(-0.31, -1.17, 2.08), V(-0.37, -1.235, 1.9), V(-0.39, -1.25, 1.7)];
  bins.add('hardExt', paint(tube(exhaust, 0.058, { radial: 14, segments: 16, caps: false }), () => (rng.chance(0.5) ? 0x4b3326 : 0x372a24), 0.52, 0.75));
  bins.add('hardExt', paint(tube([V(-0.388, -1.249, 1.74), V(-0.39, -1.25, 1.702)], 0.047, { radial: 14, caps: true }), 0x050505, 0.95, 0));
  // Oil-cooler scoop under the cowl.
  bins.add('skin', skin(blob(V(0.1, -1.19, 2.22), 0.15, 0.085, 0.36, { seg: 20, power: 2.6 }), 4));
  bins.add('hardExt', paint(blob(V(0.1, -1.215, 2.545), 0.092, 0.045, 0.045, { seg: 14, power: 3 }), 0x08090a, 0.9, 0.2, 0.3));

  for (const side of [1, -1]) {
    // Door handles.
    const h = (z, y, out) => {
      let lo = 0.5, hi = 2;
      for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (P(z, m, side).y < y) lo = m; else hi = m; }
      return inset(z, lo, side, -out);
    };
    bins.add('hardExt', paint(tube([h(0.19, -0.12, 0), h(0.2, -0.12, 0.028), h(0.3, -0.12, 0.03), h(0.31, -0.12, 0.004)], 0.01, { radial: 7, segments: 12 }), 0xc9cbce, 0.22, 1));
    bins.add('hardExt', paint(tube([h(-0.72, -0.2, 0), h(-0.72, -0.2, 0.026), h(-0.62, -0.2, 0.028), h(-0.61, -0.2, 0.003)], 0.009, { radial: 7, segments: 12 }), 0xc9cbce, 0.22, 1));
    // Hinges of the doors.
    for (const [z, y] of [[1.04, -0.5], [1.05, -0.1], [-1.27, -0.55], [-1.27, -0.18]]) {
      bins.add('hardExt', paint(tube([h(z, y - 0.045, 0.006), h(z, y + 0.045, 0.006)], 0.012, { radial: 6 }), 0x55585c, 0.4, 0.9));
    }
    // Boarding step.
    bins.add('hardExt', paint(tube([P(0.55, 0.62, side), V(side * 0.78, -1.17, 0.55), V(side * 0.8, -1.2, 0.74), P(0.74, 0.62, side)], 0.014, { radial: 6, segments: 18 }), 0x3c3f42, 0.45, 0.85));
  }
  // Fuel filler caps on the pilot's side.
  for (const z of [-0.15, -0.55, -0.95]) {
    const p = inset(z, 1.62, 1, -0.003);
    const n = skinNormal(z, 1.62, 1);
    bins.add('hardExt', paint(lathe([[0.029, 0], [0.029, 0.006], [0.029, 0.006], [0.017, 0.009], [0.001, 0.009]], 14, p, n), 0x7d8083, 0.3, 1));
  }
  // Aerials: a mast behind the wing, a wire to the fin, a whip further aft.
  const mastFoot = V(0, 0.64, -1.95), mastTop = V(0, 0.97, -2.02);
  bins.add('hardExt', paint(sweep((t) => mastFoot.clone().lerp(mastTop, t), (t) => ellipseSection(0.035 - 0.022 * t, 0.007, 8), span(0, 1, 3)), 0xd8d4c8, 0.4, 0.1));
  const wire = [mastTop, V(0, 1.47, -5.22)];
  bins.add('thin', thin(tube(wire, 0.0035, { radial: 4 }), wire, 0.0035, 0x2a2b2d, 0.5, 0.8));
  const whip = [V(0, 0.36, -3.2), V(0, 0.62, -3.3), V(0, 0.86, -3.46)];
  bins.add('thin', thin(tube(whip, (t) => 0.007 - 0.004 * t, { radial: 5, segments: 8 }), whip, 0.005, 0x17181a, 0.5, 0.5));
}
