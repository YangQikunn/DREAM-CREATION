// A west-coast car ferry about 55 m long, double ended: black hull over a red boot top, the car deck open at
// both ends with raised ramps, white side casings with long window rows, a saloon deck, a wheelhouse with
// raked windows, a black and red funnel, two masts, railings, boats, cars, lights and the flag.
import * as THREE from 'three/webgpu';
import { Rng, hash32, smoothstep, lerp, clamp } from '../lib/core.js';
import { getMaterials, K, FERRY_NAMES } from './materials.js';
import { createContext, assemble } from './assemble.js';
import { MeshBuilder, v3, wallFrame, wallWithOpenings, slab } from './builder.js';
import { emitWindow, holeFor } from './architecture.js';
import { prism, car, flagpole } from './props.js';

const HALF = 27.5;
const BLACK = 0x17191d, BOOT = 0x862019, WHITE = 0xdbdcd6, GREY = 0x9fa3a2, DECK = 0x4a4f50, RAIL = 0xd8d9d4, FRAME = 0x2a2f36;
const CASING_X = 6.42, CAR_DECK = 2.0;

const halfTop = (z) => { const a = Math.abs(z); return a <= 16 ? 6.5 : 6.5 - 2.65 * ((a - 16) / 11.5) ** 2; };
const halfWater = (z) => { const a = Math.abs(z); return halfTop(z) - 0.16 - (a > 17 ? 1.55 * ((a - 17) / 10.5) ** 2 : 0); };
const topY = (z) => 3.05 + 0.78 * smoothstep(17, HALF, Math.abs(z));
/** The ends rake out above the water: lower points are drawn in toward midships. */
const rakeZ = (z, y) => z * (1 - 0.06 * smoothstep(15, HALF, Math.abs(z)) * (1 - clamp((y + 0.2) / (topY(z) + 0.2), 0, 1)));
const hullX = (z, y) => {
  const w = halfWater(z);
  if (y <= -0.9) return w * lerp(0.55, 0.93, clamp((y + 1.35) / 0.45, 0, 1));
  if (y <= 0) return w * lerp(0.93, 1.0, clamp((y + 0.9) / 0.9, 0, 1));
  const k = clamp((y - 0.5) / (topY(z) - 0.5), 0, 1);
  return y <= 0.5 ? w + 0.06 * (y / 0.5) : lerp(w + 0.06, halfTop(z), Math.pow(k, 0.62));
};

function railing(b, pts, { h = 1.05, every = 1.55, color = RAIL } = {}) {
  const o = { color, kind: K.PAINT };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = v3(...pts[i]), c = v3(...pts[i + 1]);
    const len = a.distanceTo(c);
    const n = Math.max(1, Math.round(len / every));
    for (let k = 0; k <= n; k++) {
      const p = a.clone().lerp(c, k / n);
      b.beam(p, p.clone().add(v3(0, h, 0)), 0.05, 0.05, o, [0, 0, 1], false);
    }
    for (const [yy, t] of [[h, 0.075], [h * 0.52, 0.035]]) b.beam(a.clone().add(v3(0, yy, 0)), c.clone().add(v3(0, yy, 0)), t, t, o, [0, 1, 0], false);
  }
}

function hull(b) {
  const zs = [];
  const N = 40;
  for (let i = 0; i <= N; i++) { const t = (i / N) * 2 - 1; zs.push(HALF * Math.sin(t * Math.PI * 0.5) * 0.22 + HALF * t * 0.78); }
  const bands = [
    { ys: () => [-1.35, -0.9, -0.35, 0.0, 0.5], color: BOOT },
    { ys: (z) => { const t = topY(z); return [0.5, 0.95, 1.6, 2.35, lerp(2.35, t, 0.6), t]; }, color: BLACK },
  ];
  for (const s of [1, -1]) {
    for (const band of bands) {
      b.loft(zs.map((z) => band.ys(z).map((y) => [s * hullX(z, y), y, rakeZ(z, y)])), { color: band.color, kind: K.STEEL, seed: s > 0 ? 3 : 9 }, { flip: s > 0 });
    }
    // rubbing strake and the black cap of the bulwark
    for (let i = 0; i < N; i++) {
      const [a, c] = [zs[i], zs[i + 1]];
      const at = (z, y, extra) => [s * (hullX(z, y) + extra), y, rakeZ(z, y)];
      b.beam(at(a, 2.3, 0.07), at(c, 2.3, 0.07), 0.16, 0.2, { color: 0x25282c, kind: K.PAINT }, [0, 1, 0], false);
      b.beam(at(a, topY(a), -0.09), at(c, topY(c), -0.09), 0.26, 0.1, { color: 0x1d2024, kind: K.PAINT }, [0, 1, 0], false);
    }
  }
  // end plates up to the car deck (above it the end is open, closed by the ramp)
  for (const e of [1, -1]) {
    const z = e * HALF;
    for (const [ys, color] of [[[-1.35, -0.9, -0.35, 0.0, 0.5], BOOT], [[0.5, 0.95, 1.6, 2.12], BLACK]]) {
      const pts = ys.map((y) => [hullX(z, y), y, rakeZ(z, y)]).concat(ys.slice().reverse().map((y) => [-hullX(z, y), y, rakeZ(z, y)]));
      for (let i = 0; i < ys.length - 1; i++) {
        const j = pts.length - 1 - i;
        b.quad(pts[i], pts[i + 1], pts[j - 1], pts[j], { color, kind: K.STEEL, facing: [0, 0, e] });
      }
    }
  }
  // car deck, inner faces of the bulwark
  for (let i = 0; i < N; i++) {
    const [a, c] = [zs[i], zs[i + 1]];
    const wa = hullX(a, CAR_DECK) - 0.1, wc = hullX(c, CAR_DECK) - 0.1;
    b.quad([-wa, CAR_DECK, rakeZ(a, CAR_DECK)], [wa, CAR_DECK, rakeZ(a, CAR_DECK)], [wc, CAR_DECK, rakeZ(c, CAR_DECK)], [-wc, CAR_DECK, rakeZ(c, CAR_DECK)], { color: DECK, kind: K.DECK, facing: [0, 1, 0] });
    for (const s of [1, -1]) {
      b.quad([s * wa, CAR_DECK, rakeZ(a, CAR_DECK)], [s * wc, CAR_DECK, rakeZ(c, CAR_DECK)], [s * (halfTop(c) - 0.22), topY(c), c], [s * (halfTop(a) - 0.22), topY(a), a], { color: GREY, kind: K.STEEL, facing: [-s, 0, 0] });
    }
  }
  for (const x of [-2.75, 0, 2.75]) {
    for (const [z0, z1] of [[-26.3, -15], [15, 26.3]]) b.quad([x - 0.06, CAR_DECK + 0.015, z0], [x + 0.06, CAR_DECK + 0.015, z0], [x + 0.06, CAR_DECK + 0.015, z1], [x - 0.06, CAR_DECK + 0.015, z1], { color: x === 0 ? 0xd9d4bd : 0xc9a62c, kind: K.PAINT, facing: [0, 1, 0] });
  }
}

export function createFerry({ atmosphere, seed = 1 }) {
  const mats = getMaterials(atmosphere);
  const rng = new Rng(hash32(seed, 1231, 7));
  const ctx = createContext(rng);
  const { b } = ctx;
  const group = new THREE.Group();
  group.name = 'ferry';
  const body = new THREE.Group();
  body.name = 'ferry-body';
  group.add(body);

  hull(b);
  // a row of small ports low in the black hull, some lit from the crew spaces (kept well proud of the plating)
  for (const s of [1, -1]) {
    for (let i = 0; i < 12; i++) {
      const z = -13.2 + i * 2.4;
      const at = (dz, y) => [s * (hullX(z + dz, y) + 0.07), y, rakeZ(z + dz, y)];
      ctx.g.set('aPane', 0.42, 0.28, 1, 1);
      ctx.g.set('aLit', i % 3 === 1 ? 0.5 : 0, -0.001 - ((i * 0.37 + (s > 0 ? 0.11 : 0.53)) % 1));
      ctx.g.poly([at(-0.21, 1.46), at(0.21, 1.46), at(0.21, 1.74), at(-0.21, 1.74)], { color: 0x6f757b, facing: [s, 0, 0], uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
    }
  }

  const pane = (u, v, w, h, extra = {}) => ({ u: u - w / 2, v, w, h, cols: 1, rows: 1, casing: 0.06, trim: FRAME, mullion: FRAME, sill: false, plain: true, lit: rng.chance(0.78) ? rng.range(0.55, 1.0) : 0, ...extra });
  const steel = { color: WHITE, kind: K.STEEL, seed: 5 };

  // ---- side casings (the long white sides, raked at their ends)
  const E = 16.9, RK = 2.3, Y1 = 6.42;
  for (const s of [1, -1]) {
    const frame = s > 0 ? wallFrame([CASING_X, CAR_DECK, E], [0, 0, -1], [1, 0, 0]) : wallFrame([-CASING_X, CAR_DECK, -E], [0, 0, 1], [-1, 0, 0]);
    const W = E * 2;
    const top = (u) => lerp(1.25, Y1 - CAR_DECK, clamp(Math.min(u, W - u) / RK, 0, 1));
    const uOf = (z) => (s > 0 ? E - z : z + E);
    const windows = [];
    for (const [from, count] of [[-12.9, 8], [3.9, 8]]) for (let i = 0; i < count; i++) windows.push(pane(uOf(from + i * 1.28), 2.72, 0.98, 0.9));
    for (const z of [-13.2, -10.4, -7.1, -4.6, 4.9, 7.8, 11.0, 13.4]) windows.push(pane(uOf(z), 1.56, 0.36, 0.34, { casing: 0.07, lit: rng.chance(0.4) ? 0.6 : 0 }));
    wallWithOpenings(b, frame, { u0: 0, u1: W, top, breaks: [RK, W - RK], holes: windows.map(holeFor), color: WHITE, kind: K.STEEL, seed: s > 0 ? 11 : 17, eaveShade: false });
    for (const w of windows) emitWindow(ctx, frame, w);
    const profile = [[-E, CAR_DECK], [E, CAR_DECK], [E, CAR_DECK + 1.25], [E - RK, Y1], [-E + RK, Y1], [-E, CAR_DECK + 1.25]];
    b.poly(profile.map(([z, y]) => [s * 4.55, y, z]), { ...steel, facing: [-s, 0, 0] });
    for (const e of [1, -1]) {
      b.quad([s * 4.55, CAR_DECK, e * E], [s * CASING_X, CAR_DECK, e * E], [s * CASING_X, CAR_DECK + 1.25, e * E], [s * 4.55, CAR_DECK + 1.25, e * E], { ...steel, facing: [0, 0, e] });
      b.quad([s * 4.55, CAR_DECK + 1.25, e * E], [s * CASING_X, CAR_DECK + 1.25, e * E], [s * CASING_X, Y1, e * (E - RK)], [s * 4.55, Y1, e * (E - RK)], { ...steel, facing: [0, 1, e] });
      // handrail up the raked end
      railing(b, [[s * 6.34, CAR_DECK + 1.25, e * E], [s * 6.34, Y1, e * (E - RK)]], { h: 0.9, every: 1.2 });
    }
  }

  // ---- passenger deck bridging the car deck
  const PZ = 14.7;
  b.box(-6.5, 5.95, -PZ, 6.5, 6.4, PZ, { color: WHITE, kind: K.PAINT }, 'T');
  b.quad([-6.5, 6.4, -PZ], [6.5, 6.4, -PZ], [6.5, 6.4, PZ], [-6.5, 6.4, PZ], { color: 0x56665c, kind: K.DECK, facing: [0, 1, 0] });
  for (const s of [1, -1]) b.box(s * 6.5 - 0.035, 6.06, -PZ, s * 6.5 + 0.035, 6.17, PZ, { color: 0x2b323c, kind: K.PAINT });
  for (const e of [1, -1]) {
    for (const x of [-4.4, 4.4, 0]) b.beam([x, CAR_DECK, e * 14.4], [x, 5.96, e * 14.4], x === 0 ? 0.2 : 0.26, x === 0 ? 0.2 : 0.26, steel, [0, 0, 1], false);
    b.box(-5.9, 5.55, e * PZ - 0.09, 5.9, 5.97, e * PZ + 0.09, { color: WHITE, kind: K.PAINT }, 'T');
    // clearance stripes over the car deck mouth
    for (let i = 0; i < 12; i++) b.box(-4.5 + i * 0.75, 5.55, e * (PZ + 0.095) - 0.006, -4.5 + i * 0.75 + 0.375, 5.7, e * (PZ + 0.095) + 0.006, { color: 0xd2a41e, kind: K.PAINT });
  }
  railing(b, [[6.36, 6.4, -14.55], [6.36, 6.4, 14.55]]);
  railing(b, [[-6.36, 6.4, -14.55], [-6.36, 6.4, 14.55]]);
  for (const e of [1, -1]) railing(b, [[-6.36, 6.4, e * 14.55], [6.36, 6.4, e * 14.55]]);

  // ---- saloon
  const SX = 5.05, SZ0 = -9.6, SZ1 = 10.8, SY0 = 6.4, SY1 = 8.72;
  const saloonFaces = [
    { f: wallFrame([SX, SY0, SZ1], [0, 0, -1], [1, 0, 0]), W: SZ1 - SZ0, n: 14 },
    { f: wallFrame([-SX, SY0, SZ0], [0, 0, 1], [-1, 0, 0]), W: SZ1 - SZ0, n: 14 },
    { f: wallFrame([-SX, SY0, SZ1], [1, 0, 0], [0, 0, 1]), W: SX * 2, n: 7 },
    { f: wallFrame([SX, SY0, SZ0], [-1, 0, 0], [0, 0, -1]), W: SX * 2, n: 6 },
  ];
  for (const { f, W, n } of saloonFaces) {
    const step = (W - 0.7) / n;
    const windows = Array.from({ length: n }, (_, i) => pane(0.35 + (i + 0.5) * step, 0.82, step - 0.28, 1.08));
    wallWithOpenings(b, f, { u0: 0, u1: W, top: () => SY1 - SY0, holes: windows.map(holeFor), color: WHITE, kind: K.STEEL, seed: 23, eaveShade: false });
    for (const w of windows) emitWindow(ctx, f, w);
  }
  b.box(-5.6, SY1, SZ0 - 0.55, 5.6, SY1 + 0.2, SZ1 + 0.65, { color: WHITE, kind: K.PAINT });
  railing(b, [[5.5, SY1 + 0.2, SZ0 - 0.45], [5.5, SY1 + 0.2, SZ1 + 0.55], [-5.5, SY1 + 0.2, SZ1 + 0.55], [-5.5, SY1 + 0.2, SZ0 - 0.45], [5.5, SY1 + 0.2, SZ0 - 0.45]], { h: 0.95 });

  // ---- wheelhouse with windows raked outward all round
  const WY = SY1 + 0.2, sill = WY + 0.92, head = WY + 2.16, flare = 0.24;
  const lo = [[-3.05, -1.5], [3.05, -1.5], [3.05, 3.0], [-3.05, 3.0]];
  const hi = [[-3.05 - flare, -1.5 - flare], [3.05 + flare, -1.5 - flare], [3.05 + flare, 3.0 + flare + 0.16], [-3.05 - flare, 3.0 + flare + 0.16]];
  const panes = [5, 4, 5, 4];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const out = [(lo[i][0] + lo[j][0]) / 2, 0, (lo[i][1] + lo[j][1]) / 2 - 0.75];
    b.quad([lo[i][0], WY, lo[i][1]], [lo[j][0], WY, lo[j][1]], [lo[j][0], sill, lo[j][1]], [lo[i][0], sill, lo[i][1]], { ...steel, facing: out });
    const at = (t, up) => { const r = up ? hi : lo; return [lerp(r[i][0], r[j][0], t), up ? head : sill, lerp(r[i][1], r[j][1], t)]; };
    const n = panes[i];
    for (let k = 0; k < n; k++) {
      const quad = [at(k / n, false), at((k + 1) / n, false), at((k + 1) / n, true), at(k / n, true)];
      const w = v3(...quad[0]).distanceTo(v3(...quad[1]));
      ctx.g.set('aPane', w, 1.3, 1, 1);
      ctx.g.set('aLit', 0.28, -rng.next() - 0.001);
      ctx.g.poly(quad, { color: 0xd4d6d0, facing: out, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
    }
    for (let k = 0; k <= n; k++) b.beam(at(k / n, false), at(k / n, true), 0.09, 0.09, { color: WHITE, kind: K.PAINT }, out, false);
    b.beam(at(0, false), at(1, false), 0.13, 0.1, { color: WHITE, kind: K.PAINT }, [0, 1, 0]);
  }
  b.box(-3.75, head, -2.2, 3.75, head + 0.24, 3.95, { color: WHITE, kind: K.PAINT });
  railing(b, [[3.65, head + 0.24, -2.1], [3.65, head + 0.24, 3.85], [-3.65, head + 0.24, 3.85], [-3.65, head + 0.24, -2.1], [3.65, head + 0.24, -2.1]], { h: 0.62, every: 1.25 });
  const roofY = head + 0.24;
  // radar, radome, aerials and the signal lamp
  b.cylinder([0, roofY, 0.3], [0, roofY + 1.15, 0.3], 0.12, 0.08, 8, { color: WHITE, kind: K.PAINT });
  b.box(-1.25, roofY + 1.12, 0.2, 1.25, roofY + 1.26, 0.4, { color: 0xc7c9c6, kind: K.PAINT });
  b.blob(1, (d) => v3(1.7 + d.x * 0.42, roofY + 0.55 + d.y * 0.42, -0.7 + d.z * 0.42), { color: WHITE, kind: K.CARPAINT });
  b.cylinder([1.7, roofY, -0.7], [1.7, roofY + 0.3, -0.7], 0.12, 0.12, 6, { color: WHITE, kind: K.PAINT });
  for (const [x, z, h] of [[-2.6, -1.4, 2.4], [-1.9, -1.6, 1.7], [2.8, 2.6, 1.5]]) b.cylinder([x, roofY, z], [x, roofY + h, z], 0.025, 0.012, 4, { color: 0x3b4046, kind: K.PAINT });
  // bridge wings with the side lights: red to port (+x), green to starboard (-x)
  for (const s of [1, -1]) {
    b.box(s > 0 ? 3.05 : -5.75, WY - 0.02, 0.9, s > 0 ? 5.75 : -3.05, WY + 0.12, 2.7, { color: WHITE, kind: K.PAINT });
    railing(b, [[s * 3.2, WY + 0.12, 0.98], [s * 5.68, WY + 0.12, 0.98], [s * 5.68, WY + 0.12, 2.62], [s * 3.2, WY + 0.12, 2.62]], { h: 0.95, every: 1.2 });
    b.box(s * 5.76 - 0.14, WY + 0.55, 1.65, s * 5.76 + 0.14, WY + 0.85, 1.98, { color: s > 0 ? 0xff2418 : 0x18e05a, kind: K.LAMP });
    b.box(s * 5.5 - 0.1, WY + 0.5, 1.55, s * 5.5 + 0.1, WY + 0.9, 2.05, { color: 0x16181b, kind: K.PAINT });
  }

  // ---- funnel on the port quarter: black with a broad red band, raked aft
  const FX = 3.55, FZ = -11.9;
  const section = (y) => {
    const k = (y - 6.4) / 6.1;
    const rx = 0.82 - 0.14 * k, rz = 1.45 - 0.3 * k, zc = FZ - 0.55 * k;
    return Array.from({ length: 17 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const cs = Math.cos(a), sn = Math.sin(a);
      return [FX + rx * Math.sign(cs) * Math.pow(Math.abs(cs), 0.75), y, zc + rz * Math.sign(sn) * Math.pow(Math.abs(sn), 0.8)];
    });
  };
  for (const [ys, color] of [[[6.4, 8.2], WHITE], [[8.2, 9.7, 10.15], BLACK], [[10.15, 11.35], 0xb0231a], [[11.35, 12.1, 12.5], BLACK]]) {
    b.loft(ys.map(section), { color, kind: K.PAINT, seed: 31 });
  }
  b.poly(section(12.5).slice(0, 16), { color: 0x0f1012, kind: K.PAINT, facing: [0, 1, 0] });
  for (const dx of [-0.24, 0.24]) b.cylinder([FX + dx, 12.2, FZ - 0.75], [FX + dx, 13.35, FZ - 1.05], 0.17, 0.16, 8, { color: 0x1b1d20, kind: K.METAL }, { capColor: 0x070707 });

  // ---- masts fore and aft
  const mast = (z, base, h) => {
    const o = { color: WHITE, kind: K.PAINT };
    b.cylinder([0, base, z], [0, h, z], 0.15, 0.055, 7, o);
    for (const x of [-1.1, 1.1]) b.cylinder([x, base, z + (z > 0 ? -0.5 : 0.5)], [0, base + (h - base) * 0.62, z], 0.06, 0.05, 5, o, { capEnd: false });
    for (const y of [0.45, 0.62]) b.beam([-0.9 * (1 - y), base + (h - base) * y * 0.8, z], [0.9 * (1 - y), base + (h - base) * y * 0.8, z], 0.045, 0.045, o);
    b.beam([-1.35, h - 2.3, z], [1.35, h - 2.3, z], 0.06, 0.08, o);
    b.box(-0.11, h, z - 0.11, 0.11, h + 0.24, z + 0.11, { color: 0xfff1cf, kind: K.LAMP });
    b.box(-0.09, h - 2.25, z - 0.09, 0.09, h - 2.05, z + 0.09, { color: 0xfff1cf, kind: K.LAMP });
  };
  mast(-7.6, SY1 + 0.2, 16.3);
  mast(12.7, 6.4, 15.4);
  flagpole(ctx, 0, 0, -7.9, 15.6, rng, { dir: [0, 0, -1], width: 2.1, droop: 0.12, pole: false });

  // ---- rescue boat in its davit, liferaft canisters, vents and benches on deck
  b.blob(2, (d) => v3(-5.05 + d.x * 0.82 * (1 - 0.12 * d.z * d.z), 7.55 + d.y * (d.y > 0 ? 0.5 : 0.7), 12.2 + d.z * 2.05), { color: 0xc9551a, kind: K.CARPAINT });
  b.box(-5.8, 7.62, 11.2, -4.3, 7.72, 13.2, { color: 0x2b2e31, kind: K.PAINT });
  for (const z of [10.9, 13.5]) {
    b.beam([-4.2, 6.4, z], [-4.35, 8.55, z], 0.16, 0.16, { color: WHITE, kind: K.PAINT }, [0, 0, 1], false);
    b.beam([-4.35, 8.55, z], [-5.35, 8.75, z], 0.14, 0.14, { color: WHITE, kind: K.PAINT }, [0, 0, 1]);
  }
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      const z = -6.6 + i * 1.5 + (s > 0 ? 9.2 : 4.5);
      b.cylinder([s * 4.75, SY1 + 0.55, z - 0.52], [s * 4.75, SY1 + 0.55, z + 0.52], 0.33, 0.33, 10, { color: 0xe2e1da, kind: K.CARPAINT }, { capStart: true });
      b.box(s * 4.75 - 0.3, SY1 + 0.2, z - 0.32, s * 4.75 + 0.3, SY1 + 0.3, z + 0.32, { color: 0x32363a, kind: K.PAINT });
    }
    for (const z of [-13.4, -4, 4]) b.box(s * 5.75 - 0.22, 6.4, z - 0.8, s * 5.75 + 0.22, 6.9, z + 0.8, { color: 0x7a5a38, kind: K.WOOD });
  }
  for (const [x, z] of [[-3.4, -12.6], [-1.6, -13.3], [-3.0, 8.9]]) {
    const y = z > SZ0 && z < SZ1 ? SY1 + 0.2 : 6.4;
    b.cylinder([x, y, z], [x, y + 0.9, z], 0.24, 0.24, 9, { color: WHITE, kind: K.PAINT });
    b.cylinder([x, y + 0.9, z], [x, y + 1.12, z], 0.36, 0.3, 9, { color: 0xbfc2c0, kind: K.PAINT });
  }
  for (const s of [1, -1]) {
    for (const z of [-12, -1, 9]) {
      const n = 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, c = ((i + 1) / n) * Math.PI * 2;
        b.cylinder([s * 6.44, 6.95 + Math.sin(a) * 0.32, z + Math.cos(a) * 0.32], [s * 6.44, 6.95 + Math.sin(c) * 0.32, z + Math.cos(c) * 0.32], 0.075, 0.075, 5, { color: i % 5 < 1 ? 0xdddbd2 : 0xd4481c, kind: K.CARPAINT }, { capEnd: false });
      }
    }
  }

  // ---- ends: raised ramps, their posts and wires, railings on the bulwark, mooring gear
  for (const e of [1, -1]) {
    const zh = e * (HALF - 0.12), ang = (54 * Math.PI) / 180, len = 4.1, rw = 3.1;
    // the bulwark turns in to meet the ramp
    for (const s of [1, -1]) {
      const z = e * HALF, w0 = hullX(z, 2.1), w1 = halfTop(z), t = topY(z);
      for (const [off, face, color] of [[0, e, BLACK], [-0.18, -e, GREY]]) {
        b.quad([s * (rw - 0.1), 2.1, z + e * off], [s * w0, 2.1, z + e * off], [s * w1, t, z + e * off], [s * (rw - 0.1), t, z + e * off], { color, kind: K.STEEL, facing: [0, 0, face] });
      }
      b.box(Math.min(s * (rw - 0.1), s * w1), t - 0.06, z - 0.2, Math.max(s * (rw - 0.1), s * w1), t + 0.05, z + 0.02, { color: 0x1d2024, kind: K.PAINT });
    }
    const tipZ = zh + e * Math.cos(ang) * len, tipY = CAR_DECK + 0.1 + Math.sin(ang) * len;
    slab(b, [[-rw, CAR_DECK + 0.12, zh], [rw, CAR_DECK + 0.12, zh], [rw, tipY, tipZ], [-rw, tipY, tipZ]], 0.2, { color: 0x3a3f42, kind: K.DECK }, { color: 0x24292d, kind: K.STEEL });
    // stiffening ribs on the outer face
    for (let i = 1; i <= 3; i++) {
      const k = i / 4;
      b.beam([-rw + 0.1, lerp(CAR_DECK + 0.12, tipY, k) - 0.24, lerp(zh, tipZ, k) + e * 0.05], [rw - 0.1, lerp(CAR_DECK + 0.12, tipY, k) - 0.24, lerp(zh, tipZ, k) + e * 0.05], 0.14, 0.1, { color: 0x33383c, kind: K.STEEL });
    }
    for (const s of [1, -1]) {
      b.beam([s * rw, CAR_DECK + 0.15, zh], [s * rw, tipY + 0.1, tipZ], 0.24, 0.4, { color: 0x1c1f22, kind: K.STEEL });
      b.beam([s * rw, tipY + 0.28, tipZ - e * 0.25], [s * rw, tipY + 0.28, tipZ], 0.26, 0.12, { color: 0xd2a41e, kind: K.PAINT });
      const px = s * (halfTop(HALF - 2.1) - 0.78), pz = e * (HALF - 2.1);
      b.beam([px, CAR_DECK, pz], [px, 6.15, pz], 0.28, 0.28, { color: WHITE, kind: K.PAINT }, [0, 0, 1]);
      b.box(px - 0.12, 6.15, pz - 0.12, px + 0.12, 6.38, pz + 0.12, { color: 0xffa51e, kind: K.LAMP });
      b.beam([px, 6.0, pz], [s * rw, tipY + 0.2, tipZ - e * 0.2], 0.045, 0.045, { color: 0x2a2d30, kind: K.PAINT }, [0, 1, 0], false);
      // bulwark rails, bollards
      const pts = [];
      for (const z of [17.4, 19.8, 22.2, 24.6, 26.9]) pts.push([s * (halfTop(z) - 0.13), topY(z), e * z]);
      railing(b, pts, { h: 0.62, every: 1.35 });
      for (const z of [18.6, 25.6]) {
        const x = s * (halfTop(z) - 0.75);
        b.cylinder([x, CAR_DECK, e * z], [x, CAR_DECK + 0.55, e * z], 0.16, 0.14, 8, { color: 0x15171a, kind: K.PAINT });
      }
    }
  }

  // ---- the load on the car deck
  const paints = [0xc6c7c3, 0x1d3a5c, 0x8a1c14, 0x2a2d31, 0x6c7278, 0xd1c6a4, 0x234735];
  const place = [[-1.5, 17.3, 0], [1.45, 18.1, 1], [-1.45, 22.4, 0], [4.25, 19.3, 0], [1.5, -18.2, 0], [-3.9, -19.0, 0], [-1.4, -12.6, 0], [2.0, 12.7, 1]];
  rng.shuffle(paints);
  place.forEach(([x, z, van], i) => car(ctx, x, CAR_DECK, z + rng.range(-0.35, 0.35), rng.range(-0.025, 0.025), paints[i % paints.length], rng, { van: !!van }));
  // a freight lorry at the stern end
  b.box(-2.75, 2.95, -24.2, -0.25, 5.05, -18.7, { color: rng.pick([0xc4c6c2, 0x31516b, 0xb9bdb8]), kind: K.BOARD, seed: 4 });
  prism(b, [[-18.45, 2.55], [-16.55, 2.55], [-16.6, 3.7], [-16.95, 4.65], [-18.45, 4.65]], 1.2, { color: 0xb7bab8, kind: K.CARPAINT }, -1.5);
  b.box(-2.55, 3.75, -16.94, -0.45, 4.45, -16.66, { color: 0x14181d, kind: K.CARPAINT }, 'K');
  b.box(-2.55, 2.55, -24.1, -0.45, 2.96, -16.7, { color: 0x1d1f22, kind: K.PAINT });
  for (const z of [-23.2, -22.0, -19.6, -17.5]) for (const x of [-2.62, -0.38]) b.cylinder([x - 0.17, 2.5, z], [x + 0.17, 2.5, z], 0.5, 0.5, 11, { color: 0x1b1b1c, kind: K.PAINT }, { capStart: true });

  const tick = assemble(body, ctx, mats);

  // ---- name on both sides
  const names = new MeshBuilder();
  const row = ((seed % FERRY_NAMES.length) + FERRY_NAMES.length) % FERRY_NAMES.length;
  const v0 = 1 - (row + 1) / 4, v1 = 1 - row / 4;
  for (const s of [1, -1]) {
    const x = s * (CASING_X + 0.035), half = 4.3;
    names.quad([x, 3.34, s * half], [x, 3.34, -s * half], [x, 4.415, -s * half], [x, 4.415, s * half], { color: 0xffffff, facing: [s, 0, 0], uv: [[0, v0], [1, v0], [1, v1], [0, v1]] });
  }
  const lettering = new THREE.Mesh(names.build(), mats.decal);
  lettering.name = 'lettering';
  lettering.receiveShadow = true;
  body.add(lettering);

  const flagMesh = body.getObjectByName('flags');
  const phase = rng.range(0, 6.28);
  group.userData.triangles = body.userData.triangles + names.triangles;
  group.userData.drawCalls = body.children.length;
  group.userData.name = FERRY_NAMES[row];

  return {
    group,
    length: HALF * 2,
    /** speed in m/s: the flag streams harder when under way. */
    update(dt, time, speed = 5) {
      tick(dt, time);
      if (flagMesh) flagMesh.userData.flagWind = clamp(0.22 + speed * 0.12, 0.22, 1);
      body.position.y = Math.sin(time * 0.62 + phase) * 0.028;
      body.rotation.z = Math.sin(time * 0.47 + phase * 1.7) * 0.0032;
      body.rotation.x = Math.sin(time * 0.39 + phase * 0.6) * 0.0016;
    },
  };
}
