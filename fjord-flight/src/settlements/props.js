// Everything that stands around the buildings: trees and tufts (cards cut from the leaf atlas), fences, boats,
// jetties and the stone quay, lamps, flagpoles, cars, sheep, firewood, the hay rack, rocks, graves and roads.
import * as THREE from 'three/webgpu';
import { C, shade, v3, slab } from './builder.js';
import { K, LEAF } from './materials.js';

const UP = new THREE.Vector3(0, 1, 0);
const bounded = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** A convex side profile [[z, y]...] pushed out to ±halfW along x. */
export function prism(b, profile, halfW, o, x = 0) {
  const side = (sx) => profile.map(([z, y]) => [x + sx * halfW, y, z]);
  b.poly(side(1), { ...o, facing: [1, 0, 0] });
  b.poly(side(-1), { ...o, facing: [-1, 0, 0] });
  const cz = profile.reduce((s, p) => s + p[0], 0) / profile.length, cy = profile.reduce((s, p) => s + p[1], 0) / profile.length;
  for (let i = 0; i < profile.length; i++) {
    const [z0, y0] = profile[i], [z1, y1] = profile[(i + 1) % profile.length];
    b.poly([[x - halfW, y0, z0], [x + halfW, y0, z0], [x + halfW, y1, z1], [x - halfW, y1, z1]], { ...o, facing: [0, (y0 + y1) / 2 - cy, (z0 + z1) / 2 - cz] });
  }
}

// ------------------------------------------------------------------------------------------ foliage

function card(f, c, uAxis, vAxis, w, h, cell, color, normalAt, flipV = false) {
  const [u0, v0, u1, v1] = cell;
  const va = flipV ? v1 : v0, vb = flipV ? v0 : v1;
  const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => c.clone().addScaledVector(uAxis, (a * w) / 2).addScaledVector(vAxis, (b * h) / 2));
  f.poly(pts, { color, uv: [[u0, va], [u1, va], [u1, vb], [u0, vb]], normals: pts.map(normalAt) });
}

const tintOf = (t, k) => new THREE.Color(t[0] * k, t[1] * k, t[2] * k);
export const BIRCH_TINTS = [[0.74, 0.82, 0.54], [0.6, 0.72, 0.58], [1.02, 0.9, 0.44], [0.5, 0.66, 0.56], [0.82, 0.78, 0.5], [0.58, 0.66, 0.42]];

export function birch(ctx, x, y, z, h, rng, tint = null) {
  const b = ctx.b, f = ctx.f;
  const t = tint ?? rng.pick(BIRCH_TINTS);
  const lean = rng.range(-0.06, 0.06) * h, lean2 = rng.range(-0.05, 0.05) * h;
  const bark = { color: 0xbab4a6, kind: K.BARK, seed: rng.range(0, 20) };
  const r = 0.017 * h + 0.025;
  const mid = v3(x + lean * 0.35, y + h * 0.46, z + lean2 * 0.35), top = v3(x + lean, y + h * 0.86, z + lean2);
  b.cylinder([x, y - 0.35, z], mid, r, r * 0.66, 6, bark, { capEnd: false });
  b.cylinder(mid, top, r * 0.66, r * 0.14, 5, bark, { capEnd: false });
  for (let i = 0; i < 3; i++) {
    const a = rng.range(0, Math.PI * 2), from = mid.clone().lerp(top, rng.range(0.0, 0.6));
    b.cylinder(from, from.clone().add(v3(Math.cos(a) * h * 0.15, h * rng.range(0.1, 0.2), Math.sin(a) * h * 0.15)), r * 0.28, 0.012, 4, { color: 0x8d877a, kind: K.BARK }, { capEnd: false });
  }
  const centre = v3(x + lean * 0.8, y + h * 0.63, z + lean2 * 0.8);
  const rx = h * rng.range(0.19, 0.34), ry = h * rng.range(0.3, 0.4);
  const normalAt = (p) => v3((p.x - centre.x) / (rx * rx), (p.y - centre.y) / (ry * ry) + 0.55 / ry, (p.z - centre.z) / (rx * rx)).normalize();
  const n = h > 8.8 ? 46 : 38;
  for (let i = 0; i < n; i++) {
    const dy = 1 - (2 * (i + 0.5)) / n, ring = Math.sqrt(1 - dy * dy), a = i * 2.39996 + rng.range(-0.35, 0.35);
    const reach = Math.pow(rng.range(0.15, 1), 0.4);
    const squeeze = dy > 0 ? 1 - 0.42 * dy : 1;
    const p = v3(centre.x + Math.cos(a) * ring * rx * reach * squeeze, centre.y + dy * ry * reach + rng.range(-0.25, 0.25), centre.z + Math.sin(a) * ring * rx * reach * squeeze);
    const yaw = a + Math.PI / 2 + rng.range(-0.9, 0.9);
    const across = v3(Math.cos(yaw), 0, Math.sin(yaw));
    const down = v3(Math.cos(a) * rng.range(-0.7, 0.7), 1, Math.sin(a) * rng.range(-0.7, 0.7)).normalize();
    const s = h * rng.range(0.22, 0.31);
    const light = (0.62 + 0.42 * ((p.y - centre.y) / ry * 0.5 + 0.5)) * (reach < 0.55 ? 0.72 : 1) * rng.range(0.85, 1.14);
    card(f, p, across, down, s, s * 1.08, LEAF.birch, tintOf(t, light), normalAt);
  }
}

export function broadleaf(ctx, x, y, z, h, rng) {
  const b = ctx.b, f = ctx.f;
  b.cylinder([x, y - 0.35, z], [x, y + h * 0.5, z], 0.03 * h + 0.03, 0.012 * h + 0.02, 6, { color: 0x4a4238, kind: K.PAINT }, { capEnd: false });
  const tint = rng.pick([[0.72, 0.82, 0.62], [0.9, 0.88, 0.52], [0.56, 0.7, 0.6], [0.66, 0.74, 0.6], [0.94, 0.72, 0.4]]);
  const centre = v3(x, y + h * 0.58, z);
  const rx = h * rng.range(0.34, 0.45), ry = h * 0.4;
  const normalAt = (p) => v3((p.x - centre.x) / (rx * rx), (p.y - centre.y) / (ry * ry) + 0.6 / ry, (p.z - centre.z) / (rx * rx)).normalize();
  const n = 40;
  for (let i = 0; i < n; i++) {
    const dy = 1 - (2 * (i + 0.5)) / n, ring = Math.sqrt(1 - dy * dy), a = i * 2.39996 + rng.range(-0.3, 0.3);
    const reach = Math.pow(rng.range(0.2, 1), 0.38);
    const p = v3(centre.x + Math.cos(a) * ring * rx * reach, centre.y + dy * ry * reach, centre.z + Math.sin(a) * ring * rx * reach);
    const yaw = a + Math.PI / 2 + rng.range(-0.8, 0.8);
    const s = h * rng.range(0.27, 0.36);
    const light = (0.7 + 0.45 * ((p.y - centre.y) / ry * 0.5 + 0.5)) * (reach < 0.55 ? 0.7 : 1) * rng.range(0.85, 1.15);
    card(f, p, v3(Math.cos(yaw), 0, Math.sin(yaw)), v3(Math.cos(a) * rng.range(-0.8, 0.8), 1, Math.sin(a) * rng.range(-0.8, 0.8)).normalize(), s, s, LEAF.bush, tintOf(tint, light), normalAt);
  }
}

export function spruce(ctx, x, y, z, h, rng) {
  const b = ctx.b, f = ctx.f;
  b.cylinder([x, y - 0.35, z], [x, y + h * 0.93, z], 0.016 * h + 0.03, 0.015, 5, { color: 0x3c2e23, kind: K.PAINT }, { capEnd: false });
  const tiers = Math.max(7, Math.min(13, Math.round(h * 1.25)));
  const tint = rng.pick([[0.78, 0.92, 0.86], [0.9, 1.02, 0.8], [0.68, 0.84, 0.84]]);
  for (let i = 0; i < tiers; i++) {
    const k = i / (tiers - 1);
    const yy = y + h * (0.13 + 0.79 * k);
    const reach = h * 0.235 * (1 - k * 0.84) + 0.2;
    const count = k > 0.7 ? 4 : 5;
    const spin = rng.range(0, 6.3);
    for (let j = 0; j < count; j++) {
      const a = spin + (j / count) * Math.PI * 2 + rng.range(-0.22, 0.22);
      const d = v3(Math.cos(a), 0, Math.sin(a)), side = v3(-d.z, 0, d.x);
      const inner = v3(x, yy + reach * 0.3, z), outer = v3(x + d.x * reach * 1.06, yy - reach * rng.range(0.26, 0.46), z + d.z * reach * 1.06);
      const axis = inner.clone().sub(outer);
      const len = axis.length();
      const normal = d.clone().multiplyScalar(0.62).add(v3(0, 0.78, 0)).normalize();
      card(f, inner.clone().add(outer).multiplyScalar(0.5), side, axis.divideScalar(len), reach * 1.08, len * 1.06, LEAF.spruce, tintOf(tint, (0.74 + 0.34 * k) * rng.range(0.86, 1.12)), () => normal);
    }
  }
  for (const a of [0, Math.PI / 2]) {
    const side = v3(Math.cos(a), 0, Math.sin(a));
    card(f, v3(x, y + h * 0.9, z), side, UP, h * 0.12, h * 0.22, LEAF.spruce, tintOf(tint, 1.05), (p) => v3(p.x - x, 0.5, p.z - z).normalize(), true);
  }
}

export function bush(ctx, x, y, z, r, rng, tint = [0.95, 1.05, 0.8]) {
  const centre = v3(x, y + r * 0.45, z);
  const normalAt = (p) => p.clone().sub(centre).add(v3(0, r * 0.6, 0)).normalize();
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996, reach = rng.range(0.2, 0.75) * r;
    const p = v3(x + Math.cos(a) * reach, y + r * rng.range(0.28, 0.82), z + Math.sin(a) * reach);
    const yaw = rng.range(0, 6.3);
    card(ctx.f, p, v3(Math.cos(yaw), 0, Math.sin(yaw)), v3(rng.range(-0.4, 0.4), 1, rng.range(-0.4, 0.4)).normalize(), r * rng.range(0.9, 1.25), r * rng.range(0.8, 1.1), LEAF.bush, tintOf(tint, rng.range(0.78, 1.2)), normalAt);
  }
}

export function tuft(f, x, y, z, s, rng, tint = [1.0, 1.05, 0.72]) {
  const yaw = rng.range(0, 3.14);
  const color = tintOf(tint, rng.range(0.8, 1.2));
  for (const a of [yaw, yaw + Math.PI / 2]) {
    const across = v3(Math.cos(a), 0, Math.sin(a));
    card(f, v3(x, y + s * 0.4, z), across, UP, s * 1.15, s * 0.85, LEAF.grass, color, (p) => v3((p.x - x) * 0.5, 1, (p.z - z) * 0.5).normalize());
  }
}

export function rock(b, x, y, z, r, color, rng, detail = 0) {
  const s = rng.range(0, 20), sx = rng.range(0.8, 1.4), sy = rng.range(0.45, 0.75), sz = rng.range(0.8, 1.3), spin = rng.range(0, 6.3);
  const cs = Math.cos(spin), sn = Math.sin(spin);
  // The few boulders seen close (detail > 0) are rounder and softly shaded; the shore stones stay faceted.
  const soft = detail > 0;
  const normal = (d) => {
    const nx = d.x / sx + 0.35 * Math.sin(d.y * 7.1 + s) * Math.sin(d.z * 5.3 + s), ny = d.y / sy + 0.35 * Math.sin(d.x * 6.3 + s * 1.3);
    const nz = d.z / sz + 0.35 * Math.sin(d.x * 5.7 + s * 0.4) * Math.sin(d.y * 4.9 + s);
    return v3(nx * cs - nz * sn, ny, nx * sn + nz * cs).normalize();
  };
  // granite speckle, not the coursed-masonry pattern of the walls
  b.blob(detail, (d) => {
    const k = 1 + (soft ? 0.2 : 0.34) * Math.sin(d.x * 4.7 + s) * Math.sin(d.y * 3.9 + s * 1.7) + (soft ? 0.13 : 0.22) * Math.sin(d.z * 6.1 + s * 0.6);
    const px = d.x * r * k * sx, pz = d.z * r * k * sz;
    return v3(x + px * cs - pz * sn, y + d.y * r * k * sy, z + px * sn + pz * cs);
  }, { color, kind: K.GRAVEL, seed: s, smooth: soft }, soft ? normal : null);
}

// ------------------------------------------------------------------------------------------ fences

/** White picket fence along [[x, y, z]...] (y = ground at each point). */
export function picketFence(ctx, points, { height = 0.95, color = PICKET, spacing = 0.17 } = {}) {
  const b = ctx.b;
  const o = { color, kind: K.PAINT };
  for (let i = 0; i < points.length - 1; i++) {
    const a = v3(...points[i]), c = v3(...points[i + 1]);
    const dir = c.clone().sub(a);
    const len = Math.hypot(dir.x, dir.z);
    if (len < 0.25) continue;
    const nx = -dir.z / len, nz = dir.x / len;
    const at = (t, dy = 0, off = 0) => v3(a.x + dir.x * t + nx * off, a.y + dir.y * t + dy, a.z + dir.z * t + nz * off);
    const posts = Math.max(1, Math.round(len / 2.2));
    for (let p = 0; p <= posts; p++) {
      if (p === posts && i < points.length - 2) continue;
      b.beam(at(p / posts, -0.25), at(p / posts, height + 0.1), 0.1, 0.1, o, [nx, 0, nz]);
    }
    for (const h of [0.26, height - 0.22]) b.beam(at(0, h, -0.035), at(1, h, -0.035), 0.04, 0.075, o, [0, 1, 0], false);
    const n = Math.floor(len / spacing);
    const half = 0.038 / len;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const pent = (off) => [at(t - half, 0.07, off), at(t + half, 0.07, off), at(t + half, height - 0.06, off), at(t, height + 0.03, off), at(t - half, height - 0.06, off)];
      b.poly(pent(0.012), { ...o, facing: [nx, 0, nz] });
      b.poly(pent(-0.012), { ...o, facing: [-nx, 0, -nz] });
    }
  }
}
const PICKET = 0xd8d4c9;

/** Skigard: paired stakes holding long slanted split poles, the old Norwegian field fence. */
export function skigard(ctx, points, rng) {
  const b = ctx.b;
  for (let i = 0; i < points.length - 1; i++) {
    const a = v3(...points[i]), c = v3(...points[i + 1]);
    const dir = c.clone().sub(a);
    const len = Math.hypot(dir.x, dir.z);
    const nx = -dir.z / len, nz = dir.x / len;
    const at = (s, dy, off = 0) => v3(a.x + (dir.x * s) / len + nx * off, a.y + (dir.y * s) / len + dy, a.z + (dir.z * s) / len + nz * off);
    for (let s = 0; s <= len + 0.01; s += len / Math.max(1, Math.round(len / 1.85))) {
      for (const off of [-0.085, 0.085]) {
        b.cylinder(at(s, -0.2, off), at(s, rng.range(1.2, 1.48), off * 0.65), 0.052, 0.038, 4, { color: shade(0x6f6454, rng.range(0.8, 1.15)), kind: K.WOOD });
      }
      b.beam(at(s, 0.62, -0.13), at(s, 0.62, 0.13), 0.05, 0.05, { color: 0x4f4436, kind: K.WOOD }, [0, 1, 0], false);
    }
    for (let s = -1.5; s < len; s += 0.5) {
      const s0 = Math.max(0, s), s1 = Math.min(len, s + 2.15);
      if (s1 - s0 < 0.4) continue;
      const y = (q) => 0.1 + ((q - s) / 2.15) * 1.02;
      b.cylinder(at(s0, y(s0), rng.range(-0.025, 0.025)), at(s1, y(s1), rng.range(-0.025, 0.025)), 0.05, 0.038, 4, { color: shade(0x786d5e, rng.range(0.75, 1.2)), kind: K.WOOD });
    }
  }
}

// ------------------------------------------------------------------------------------------ water things

/** A clinker rowing boat (or a small cruiser with `cabin`). Keel along local z, floating at y = 0. */
export function boat(ctx, { x, y = 0, z, yaw, len = 4.6, beam = 1.65, color, cabin = false, rng }) {
  const b = ctx.b;
  b.push(x, y, z, yaw);
  ctx.g.push(x, y, z, yaw);
  const N = 12;
  const width = (t) => (cabin && t < 0.5 ? (beam / 2) * (0.84 + 0.16 * Math.sin(Math.PI * t)) : (beam / 2) * Math.pow(Math.max(0, Math.sin(Math.PI * (t * 0.94 + 0.03))), 0.62));
  const sheer = (t) => 0.4 + (cabin ? 0.16 + 0.22 * t * t : 0.3 * Math.pow(2 * t - 1, 4));
  const keel = (t) => -0.2 + (cabin ? 0.42 * Math.pow(Math.max(0, 2 * t - 1), 4) : 0.42 * Math.pow(2 * t - 1, 6));
  const rows = (inset, lift) => Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N, w = Math.max(0.015, width(t) - inset), yg = sheer(t), yk = keel(t) + lift, zz = (t - 0.5) * len;
    const mid = yk + (yg - yk) * 0.42;
    return [[-w, yg, zz], [-w * 0.93, mid, zz], [-w * 0.6, yk + 0.07, zz], [0, yk, zz], [w * 0.6, yk + 0.07, zz], [w * 0.93, mid, zz], [w, yg, zz]];
  });
  const outer = rows(0, 0);
  b.loft(outer, { color, kind: K.PAINT, seed: rng.range(0, 9) }, { flip: true });
  b.loft(rows(0.045, 0.06), { color: cabin ? 0xbdb7a8 : 0x6a4d32, kind: K.WOOD });
  if (cabin) {
    const s = outer[0];
    b.poly(s.map((p) => v3(...p)), { color, kind: K.PAINT, facing: [0, 0, -1] });
  }
  for (const col of [0, 6]) {
    for (let i = 0; i < N; i++) b.beam(outer[i][col], outer[i + 1][col], 0.075, 0.06, { color: cabin ? 0x6a4d32 : 0xcfc6b0, kind: K.PAINT }, [0, 1, 0], false);
  }
  if (!cabin) {
    for (const t of [0.28, 0.5, 0.72]) {
      const w = width(t) - 0.06;
      b.box(-w, sheer(t) - 0.2, (t - 0.5) * len - 0.11, w, sheer(t) - 0.155, (t - 0.5) * len + 0.11, { color: 0x8a6a44, kind: K.WOOD });
    }
    for (const [i, s] of [[0, -1], [N, 1]]) b.beam([0, keel(i / N), (i / N - 0.5) * len], [0, sheer(i / N) + 0.2, (i / N - 0.5) * len + s * 0.1], 0.07, 0.08, { color: 0x3b2a1c, kind: K.PAINT });
  } else {
    // deck, wheelhouse and outboard
    const w = beam / 2 - 0.22;
    prism(b, [[-len * 0.12, 0.45], [len * 0.2, 0.45], [len * 0.13, 1.32], [-len * 0.1, 1.34]], w, { color: 0xd8d5cb, kind: K.CARPAINT });
    b.box(-w - 0.05, 1.33, -len * 0.14, w + 0.05, 1.4, len * 0.15, { color: 0xcfccc2, kind: K.PAINT });
    for (const sx of [-1, 1]) {
      ctx.g.set('aPane', len * 0.2, 0.36, 2, 1); ctx.g.set('aLit', 0, -rng.next() - 0.001);
      ctx.g.poly([[sx * (w + 0.006), 0.82, -len * 0.085], [sx * (w + 0.006), 0.82, len * 0.145], [sx * (w + 0.006), 1.2, len * 0.115], [sx * (w + 0.006), 1.2, -len * 0.085]], { color: 0xd8d5cb, facing: [sx, 0, 0], uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
    }
    ctx.g.set('aPane', w * 1.7, 0.45, 2, 1);
    const zl = (yy) => len * 0.2 - ((yy - 0.45) / 0.87) * len * 0.07 + 0.012;
    ctx.g.poly([[-w * 0.88, 0.85, zl(0.85)], [w * 0.88, 0.85, zl(0.85)], [w * 0.88, 1.22, zl(1.22)], [-w * 0.88, 1.22, zl(1.22)]], { color: 0xd8d5cb, facing: [0, 0.2, 1], uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
    const inner = rows(0.05, 0).slice(1, N);
    b.poly(inner.map((row) => [row[0][0], 0.42, row[0][2]]).concat(inner.map((row) => [row[6][0], 0.42, row[6][2]]).reverse()), { color: 0x9d9484, kind: K.WOOD, facing: [0, 1, 0] });
    b.box(-0.18, 0.1, -len / 2 - 0.32, 0.18, 0.78, -len / 2 - 0.02, { color: 0x24272b, kind: K.CARPAINT });
  }
  ctx.g.pop();
  b.pop();
}

/** A plank jetty on timber piles running out along +z from z0 to z1. */
export function jetty(ctx, { x, z0, z1, y = 0.72, w = 1.9 }) {
  const b = ctx.b;
  b.box(x - w / 2, y - 0.1, z0, x + w / 2, y, z1, { color: PLANK, kind: K.WOOD, seed: Math.abs(x) % 7 }, '');
  for (const sx of [-1, 1]) b.box(x + sx * (w / 2 - 0.1) - 0.08, y - 0.3, z0, x + sx * (w / 2 - 0.1) + 0.08, y - 0.1, z1, { color: 0x4a3b2c, kind: K.WOOD }, 'T');
  const n = Math.max(1, Math.round((z1 - z0) / 2.4));
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0 - 0.15) * i) / n;
    for (const sx of [-1, 1]) {
      const up = i % 2 === 0 ? 0.42 : -0.06;
      b.cylinder([x + sx * (w / 2 + 0.03), -2.8, z], [x + sx * (w / 2 + 0.03), y + up, z], 0.14, 0.11, 6, { color: 0x3a2e22, kind: K.WOOD });
    }
  }
}
const PLANK = 0x8a7a64;

function tyre(b, x, y, z) {
  const R = 0.4, n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, c = ((i + 1) / n) * Math.PI * 2;
    b.cylinder([x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(c) * R, y + Math.sin(c) * R, z], 0.12, 0.12, 6, { color: 0x1c1c1d, kind: K.PAINT }, { capEnd: false });
  }
}

/** The stone quay: block wall, coping, concrete deck, timber fenders, tyres, bollards and cargo. */
export function quay(ctx, { x0, x1, z0, z1, top, rng }) {
  const b = ctx.b;
  b.box(x0, -3.2, z0, x1, top - 0.14, z1, { color: 0x6f6b63, kind: K.STONE, seed: 21 }, 'BT');
  b.box(x0 - 0.12, top - 0.14, z0, x1 + 0.12, top, z1 + 0.14, { color: 0x8d8a82, kind: K.DECK, seed: 2 }, 'B');
  b.box(x0 - 0.14, top - 0.12, z1 + 0.14, x1 + 0.14, top + 0.06, z1 + 0.3, { color: 0x6d5a43, kind: K.WOOD });
  for (let x = x0 + 1.2; x < x1 - 0.6; x += 2.9) b.beam([x, -1.6, z1 + 0.24], [x, top - 0.1, z1 + 0.24], 0.24, 0.2, { color: 0x3f3226, kind: K.WOOD }, [0, 0, 1]);
  for (let x = x0 + 3.9; x < x1 - 2; x += 5.8) tyre(b, x, top * 0.5, z1 + 0.28);
  for (let x = x0 + 2.4; x < x1 - 1; x += 7.2) {
    b.cylinder([x, top - 0.02, z1 - 0.45], [x, top + 0.34, z1 - 0.45], 0.13, 0.11, 8, { color: 0x26282b, kind: K.PAINT });
    b.cylinder([x, top + 0.34, z1 - 0.45], [x, top + 0.44, z1 - 0.45], 0.18, 0.17, 8, { color: 0x26282b, kind: K.PAINT });
  }
  for (let i = 0; i < 9; i++) {
    const x = rng.range(x0 + 1.2, x1 - 1.2), z = rng.range(z0 + 0.8, z1 - 1.5), s = rng.range(0.45, 0.85);
    if (rng.chance(0.55)) {
      b.push(x, top, z, rng.range(0, 3));
      b.box(-s / 2, 0, -s / 2, s / 2, s * 0.8, s / 2, { color: rng.pick([0x8a704c, 0x6c5a40, 0x3d5360]), kind: K.WOOD }, 'B');
      b.pop();
    } else b.cylinder([x, top, z], [x, top + 0.85, z], 0.3, 0.3, 9, { color: rng.pick([0x2f4a63, 0x7a2d22, 0x4c4a44]), kind: K.METAL });
  }
}

// ------------------------------------------------------------------------------------------ street furniture

export function lampPost(ctx, x, y, z) {
  const b = ctx.b;
  const o = { color: 0x23272b, kind: K.PAINT };
  b.cylinder([x, y - 0.3, z], [x, y + 3.35, z], 0.07, 0.045, 6, o, { capEnd: false });
  b.box(x - 0.13, y + 3.34, z - 0.13, x + 0.13, y + 3.66, z + 0.13, { color: 0xffc77a, kind: K.LAMP }, 'T');
  b.box(x - 0.2, y + 3.66, z - 0.2, x + 0.2, y + 3.75, z + 0.2, o);
}

/** A small wall lamp beside a door; glows at dawn. */
export function lantern(b, x, y, z) {
  b.box(x - 0.08, y, z - 0.08, x + 0.08, y + 0.2, z + 0.08, { color: 0xffbd6a, kind: K.LAMP }, 'T');
  b.box(x - 0.11, y + 0.2, z - 0.11, x + 0.11, y + 0.25, z + 0.11, { color: 0x1f2226, kind: K.PAINT });
}

/** White pole with a Norwegian flag streaming toward `dir` (builder-root coordinates). */
export function flagpole(ctx, x, y, z, height, rng, { dir = [1, 0, 0.18], width = 2.3, droop = 0.5, pole = true } = {}) {
  const b = ctx.b, f = ctx.flags;
  if (pole) {
    b.cylinder([x, y - 0.3, z], [x, y + height, z], 0.085, 0.045, 7, { color: 0xd6d3ca, kind: K.PAINT });
    b.blob(0, (d) => v3(x + d.x * 0.1, y + height + 0.08 + d.y * 0.1, z + d.z * 0.1), { color: 0xc9a14a, kind: K.CARPAINT });
  }
  const out = v3(...dir).normalize(), side = v3(-out.z, 0, out.x);
  const H = width * (16 / 22), cols = 16, rows = 6;
  const top = y + height - 0.12;
  const phase = rng.range(0, 6.3);
  f.set('aWave', side.x, side.y, side.z, phase);
  const point = (u, v) => {
    const reach = u * width * (1 - droop * 0.3 * u);
    const fall = droop * Math.pow(u, 1.5) * H * 0.72;
    const ripple = Math.sin(u * 9 + phase) * 0.07 * u;
    return v3(x + out.x * (reach + 0.07) + side.x * ripple, top - (1 - v) * H - fall, z + out.z * (reach + 0.07) + side.z * ripple);
  };
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const u0 = i / cols, u1 = (i + 1) / cols, v0 = j / rows, v1 = (j + 1) / rows;
    f.poly([point(u0, v0), point(u1, v0), point(u1, v1), point(u0, v1)], { color: 0xffffff, uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], facing: side });
  }
}

export function car(ctx, x, y, z, yaw, color, rng, { van = false } = {}) {
  const b = ctx.b;
  b.push(x, y, z, yaw);
  ctx.g.push(x, y, z, yaw);
  const paint = { color, kind: K.CARPAINT };
  const w = 0.86;
  // lower body with a rounded nose and tail
  prism(b, [[-1.98, 0.34], [1.86, 0.34], [2.07, 0.5], [2.06, 0.7], [1.86, 0.84], [1.1, 0.95], [-1.94, 0.99], [-2.08, 0.82], [-2.08, 0.46]], w, paint);
  // the cab narrows toward its rounded roof: [z, y] from the tail, over the roof, down the windscreen
  const cab = van
    ? [[-2.0, 0.96], [1.12, 0.94], [0.76, 1.76], [0.52, 1.92], [-1.8, 1.92], [-1.98, 1.78]]
    : [[-1.56, 0.96], [1.12, 0.94], [0.5, 1.42], [0.22, 1.51], [-0.95, 1.49], [-1.24, 1.38]];
  const half = (yy) => w - 0.05 - (yy - 0.94) * (van ? 0.09 : 0.22);
  for (const sx of [-1, 1]) b.poly(cab.map(([cz, cy]) => [sx * half(cy), cy, cz]), { ...paint, facing: [sx, 0.15, 0] });
  const midZ = cab.reduce((s, p) => s + p[0], 0) / cab.length, midY = cab.reduce((s, p) => s + p[1], 0) / cab.length;
  for (let i = 1; i < cab.length; i++) {
    const [z0, y0] = cab[i], [z1, y1] = cab[(i + 1) % cab.length];
    b.poly([[-half(y0), y0, z0], [half(y0), y0, z0], [half(y1), y1, z1], [-half(y1), y1, z1]], { ...paint, facing: [0, (y0 + y1) / 2 - midY, (z0 + z1) / 2 - midZ] });
  }
  const pane = (pts, facing, pw, ph, cols) => {
    ctx.g.set('aPane', pw, ph, cols, 1); ctx.g.set('aLit', 0, -rng.next() - 0.001);
    ctx.g.poly(pts, { color: 0x22262a, facing, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  };
  // windscreen and rear window, laid just proud of the sloping ends of the cab
  const glaze = (lo, hi, dz, t0, t1) => {
    const at = (t) => [lo[0] + (hi[0] - lo[0]) * t + dz, lo[1] + (hi[1] - lo[1]) * t + 0.008];
    const a = at(t0), c = at(t1), wa = half(a[1]) - 0.09, wc = half(c[1]) - 0.09;
    pane([[-wa, a[1], a[0]], [wa, a[1], a[0]], [wc, c[1], c[0]], [-wc, c[1], c[0]]], [0, 0.5, Math.sign(dz)], wa * 2, 0.55, 1);
  };
  glaze(cab[1], cab[2], 0.014, 0.14, 0.92);
  if (!van) glaze(cab[0], cab[5], -0.014, 0.18, 0.92);
  for (const sx of [-1, 1]) {
    const at = (cz, cy) => [sx * (half(cy) + 0.012), cy, cz];
    if (van) pane([at(0.02, 1.2), at(0.86, 1.2), at(0.62, 1.72), at(0.02, 1.72)], [sx, 0, 0], 0.75, 0.5, 1);
    else pane([at(-1.18, 1.06), at(0.8, 1.06), at(0.34, 1.39), at(-0.98, 1.39)], [sx, 0, 0], 1.85, 0.36, 2);
    for (const zz of [-1.32, 1.34]) {
      b.cylinder([sx * 0.69, 0.33, zz], [sx * 0.91, 0.33, zz], 0.33, 0.33, 11, { color: 0x1b1b1c, kind: K.PAINT }, { capEnd: true });
      b.cylinder([sx * 0.9, 0.33, zz], [sx * 0.925, 0.33, zz], 0.17, 0.16, 8, { color: 0x9a9c9e, kind: K.CARPAINT });
    }
    b.box(sx * 0.62 - 0.14, 0.62, 2.03, sx * 0.62 + 0.14, 0.74, 2.095, { color: 0xd9d6c4, kind: K.CARPAINT }, 'K');
    b.box(sx * 0.66 - 0.12, 0.72, -2.1, sx * 0.66 + 0.12, 0.86, -2.04, { color: 0x7a150f, kind: K.CARPAINT }, 'F');
  }
  ctx.g.pop();
  b.pop();
}

// ------------------------------------------------------------------------------------------ the farm yard

/**
 * A grazing sheep. `s` is a builder with extras aPivot (4) and aAxis (4); the head and neck turn about the
 * pivot in the vertex shader.
 */
export function sheep(s, x, y, z, yaw, rng, scale = 1) {
  s.push(x, y, z, yaw, scale);
  const phase = rng.next();
  const axis = v3(Math.cos(yaw), 0, -Math.sin(yaw));
  const dark = rng.chance(0.35);
  const wool = shade(dark ? 0x5d5449 : 0xb7ac95, rng.range(0.88, 1.08));
  const face = rng.chance(0.75) ? 0x2c2622 : 0x9c907c;
  const legs = 0x3a312a;
  const still = () => { s.set('aPivot', 0, 0, 0, phase); s.set('aAxis', axis.x, axis.y, axis.z, 0); };
  still();
  const seed = rng.range(0, 30);
  // a soft lumpy fleece: smooth shading (no facets), with the lumps bent into the normals
  const fleece = (d) => v3(
    d.x / 0.32 + 0.9 * Math.sin(d.y * 12 + seed) * Math.sin(d.z * 9),
    d.y / 0.28 + 0.9 * Math.sin(d.z * 11 + seed) * Math.sin(d.x * 10),
    d.z / 0.5 + 0.7 * Math.sin(d.x * 9 + seed) * Math.sin(d.y * 13),
  ).normalize();
  s.blob(2, (d) => {
    const lump = 1 + 0.09 * Math.sin(d.x * 9 + seed) * Math.sin(d.y * 11 + seed) * Math.sin(d.z * 8) + 0.05 * Math.sin(d.z * 15 + d.y * 9 + seed) * Math.sin(d.x * 13);
    const round = 1 + 0.1 * (1 - Math.abs(d.z));       // barrel-shaped, not an egg
    return v3(d.x * 0.3 * lump * round, 0.61 + d.y * (d.y > 0 ? 0.27 : 0.25) * lump * round, d.z * 0.5 * lump - 0.02);
  }, { color: wool, kind: K.WOOL, seed }, fleece);
  for (const sx of [-1, 1]) {
    for (const [zz, splay] of [[0.27, 0.02], [-0.31, -0.05]]) {
      const knee = [sx * 0.165, 0.24, zz + splay * 0.4];
      s.cylinder([sx * 0.15, 0.55, zz], knee, 0.095, 0.047, 5, { color: wool, kind: K.WOOL }, { capEnd: false });
      // the hooves reach a little below the floor, so nothing floats on ground that is not quite level
      s.cylinder(knee, [sx * 0.17, -0.17, zz + splay + rng.range(-0.03, 0.03)], 0.047, 0.04, 5, { color: legs, kind: K.WOOL }, { capEnd: false });
    }
  }
  s.blob(0, (d) => v3(d.x * 0.09, 0.6 + d.y * 0.13, -0.5 + d.z * 0.08), { color: wool, kind: K.WOOL });
  const pivot = s.toRoot([0, 0.72, 0.3]);
  s.set('aPivot', pivot.x, pivot.y, pivot.z, phase);
  s.set('aAxis', axis.x, axis.y, axis.z, 1);
  s.cylinder([0, 0.66, 0.28], [0, 0.93, 0.6], 0.17, 0.095, 8, { color: wool, kind: K.WOOL }, { capEnd: false });
  s.blob(1, (d) => v3(d.x * 0.1 * (1 - d.z * 0.28), 0.95 + d.y * 0.11 * (1 - d.z * 0.2) - d.z * 0.06, 0.68 + d.z * 0.18), { color: face, kind: K.WOOL });
  s.blob(0, (d) => v3(d.x * 0.1, 1.035 + d.y * 0.06, 0.6 + d.z * 0.09), { color: wool, kind: K.WOOL });
  for (const sx of [-1, 1]) s.beam([sx * 0.07, 1.01, 0.63], [sx * 0.2, 0.99, 0.6], 0.075, 0.025, { color: face, kind: K.WOOL }, [0, 1, 0.4]);
  still();
  s.pop();
}

/** Split firewood stacked under a little plank roof: mostly birch, ends toward ±z. */
export function woodpile(ctx, x, y, z, yaw, rng) {
  const b = ctx.b;
  b.push(x, y, z, yaw);
  const W = 3.0;
  for (let row = 0; row < 8; row++) {
    let u = -W / 2 + (row % 2) * 0.07;
    while (u < W / 2 - 0.12) {
      const r = rng.range(0.062, 0.105);
      const birchLog = rng.chance(0.66);
      const yy = 0.09 + row * 0.158 + rng.range(-0.015, 0.02);
      const z0 = -0.36 + rng.range(-0.06, 0.06), z1 = 0.36 + rng.range(-0.06, 0.07);
      b.cylinder([u + r, yy, z0], [u + r, yy + rng.range(-0.015, 0.015), z1], r, r * rng.range(0.9, 1.05), 6,
        { color: birchLog ? 0xcfc8b8 : 0x5a402c, kind: birchLog ? K.BARK : K.WOOD, seed: rng.range(0, 30), ao: r },
        { capStart: true, capEnd: true, capColor: shade(birchLog ? 0xd0b283 : 0xb27c46, rng.range(0.75, 1.15)), capKind: K.ENDGRAIN });
      u += r * 1.94;
    }
  }
  for (const px of [-W / 2 - 0.12, W / 2 + 0.12]) {
    b.beam([px, -0.1, 0.52], [px, 1.62, 0.52], 0.1, 0.1, { color: 0x5d4a36, kind: K.WOOD }, [0, 0, 1]);
    b.beam([px, -0.1, -0.52], [px, 1.4, -0.52], 0.1, 0.1, { color: 0x5d4a36, kind: K.WOOD }, [0, 0, 1]);
  }
  slab(b, [[-W / 2 - 0.4, 1.74, 0.78], [W / 2 + 0.4, 1.74, 0.78], [W / 2 + 0.4, 1.47, -0.72], [-W / 2 - 0.4, 1.47, -0.72]], 0.09, { color: 0x6f665a, kind: K.WOOD }, { color: 0x54483a, kind: K.WOOD });
  // chopping block and axe
  b.cylinder([W / 2 + 0.95, -0.05, 0.5], [W / 2 + 0.95, 0.48, 0.5], 0.27, 0.25, 9, { color: 0x4f3a28, kind: K.WOOD }, { capColor: 0xb08a58, capKind: K.WOOD });
  b.beam([W / 2 + 0.98, 0.5, 0.5], [W / 2 + 1.34, 0.98, 0.62], 0.035, 0.05, { color: 0x8a6a42, kind: K.PAINT });
  b.box(W / 2 + 0.9, 0.46, 0.44, W / 2 + 1.04, 0.6, 0.56, { color: 0x4a4c50, kind: K.METAL });
  b.pop();
}

/** Hesje: grass hung to dry over wires between stakes, a shaggy tan-green wall. */
export function hayRack(ctx, x, y, z, yaw, length, rng) {
  const b = ctx.b, f = ctx.f;
  b.push(x, y, z, yaw);
  ctx.f.push(x, y, z, yaw);
  const n = Math.round(length / 2.1);
  for (let i = 0; i <= n; i++) {
    const u = -length / 2 + (i / n) * length;
    b.cylinder([u, -0.25, 0], [u + rng.range(-0.08, 0.08), rng.range(1.98, 2.3), rng.range(-0.06, 0.06)], 0.068, 0.038, 5, { color: 0x766750, kind: K.WOOD });
  }
  // The hay hangs as one shaggy curtain in upright folds, drawn in a little at each wire, with a ragged hem.
  // Ring points are [half thickness, height]: up one face, over the top, down the other.
  const face = [[0.1, 0.3], [0.17, 0.52], [0.12, 0.72], [0.19, 0.95], [0.13, 1.14], [0.18, 1.38], [0.11, 1.56], [0.035, 1.7]];
  const section = [...face.map(([w, h]) => [w, h]), ...face.slice().reverse().map(([w, h]) => [-w, h])];
  section.push(section[0]);
  const last = section.length - 1;
  const seg = Math.round(length / 0.22);
  const rows = [];
  let hem = 0.28, crest = 0;
  for (let i = 0; i <= seg; i++) {
    const u = -length / 2 + 0.08 + (i / seg) * (length - 0.16);
    const sag = -0.07 * Math.abs(Math.sin((u / (length / n)) * Math.PI));
    const fold = i % 2 ? rng.range(0.98, 1.3) : rng.range(0.62, 0.9);
    hem = bounded(hem + rng.range(-0.17, 0.17), 0.12, 0.56);
    crest = bounded(crest + rng.range(-0.09, 0.09), -0.13, 0.13);
    const ring = section.map(([w, h]) => {
      const low = Math.max(0, 1 - (h - 0.3) / 0.45), high = Math.max(0, (h - 1.35) / 0.35);
      return [u + rng.range(-0.05, 0.05), h + sag + (hem - 0.3) * low + crest * high + rng.range(-0.035, 0.035), w * fold + rng.range(-0.025, 0.025)];
    });
    ring[last] = ring[0];
    rows.push(ring);
  }
  const first = b.count;
  b.loft(rows, { color: shade(0x7c6c44, rng.range(0.94, 1.06)), kind: K.HAY, seed: 3.7 });
  // upright uvs (metres along the rack, metres up), so the straw hangs straight instead of in a herringbone
  rows.forEach((row, i) => row.forEach((p, j) => {
    const k = (first + i * row.length + j) * 2;
    b.uvs[k] = p[0];
    b.uvs[k + 1] = p[1];
  }));
  for (const [row, fx] of [[rows[0], -1], [rows[seg], 1]]) b.poly(row.slice(0, last).map((p) => v3(...p)), { color: 0x65592f, kind: K.HAY, facing: [fx, 0, 0] });
  const strands = Math.round(length * 7);
  for (let i = 0; i < strands; i++) {
    // loose hanging strands in the hay's own colour, never in a row
    const sz = rng.chance(0.5) ? 1 : -1;
    const u = rng.range(-length / 2 + 0.25, length / 2 - 0.25), h = rng.range(0.28, 1.4);
    card(f, v3(u, h, sz * rng.range(0.15, 0.22)), v3(1, rng.range(-0.45, 0.45), 0).normalize(), UP, rng.range(0.24, 0.52), rng.range(0.3, 0.62), LEAF.grass, new THREE.Color(1.22, 0.86, 0.55).multiplyScalar(rng.range(0.48, 0.82)), () => v3(0, 0.55, sz).normalize(), true);
  }
  for (let i = 0; i < Math.round(length * 2); i++) {
    card(f, v3(rng.range(-length / 2 + 0.2, length / 2 - 0.2), rng.range(1.66, 1.76), rng.range(-0.07, 0.07)), v3(1, 0, 0), UP, rng.range(0.3, 0.46), rng.range(0.14, 0.3), LEAF.grass, new THREE.Color(1.1, 0.92, 0.6), () => v3(0, 1, 0));
  }
  ctx.f.pop();
  b.pop();
}

export function gravestone(b, x, y, z, yaw, rng) {
  const color = rng.pick([0x77787a, 0x4a4b4e, 0x9c9a92, 0x5e5a55]);
  const w = rng.range(0.22, 0.34), h = rng.range(0.5, 0.85);
  b.push(x, y, z, yaw);
  const pts = [[-w, -0.15], [w, -0.15], [w, h], [w * 0.6, h + w * 0.45], [0, h + w * 0.62], [-w * 0.6, h + w * 0.45], [-w, h]];
  for (const f of [1, -1]) b.poly(pts.map(([px, py]) => [px, py, f * 0.07]), { color, kind: K.PAINT, facing: [0, 0, f] });
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
    b.poly([[ax, ay, -0.07], [bx, by, -0.07], [bx, by, 0.07], [ax, ay, 0.07]], { color, kind: K.PAINT, facing: [(ax + bx) / 2, (ay + by) / 2 - h * 0.5, 0] });
  }
  b.pop();
}

/**
 * A gravel strip draped over the ground along [[x, z]...]. It stops where the ground meets the water.
 */
export function road(gnd, path, width, groundAt, { lift = 0.14, color = 0x8d857a, verge = true, step = 1.6, waterline = 0.25 } = {}) {
  const pts = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = i === 0 ? 0 : 1; k <= n; k++) pts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  const offs = [-0.5, -0.28, 0, 0.28, 0.5];
  let along = 0, prev = null;
  for (let i = 0; i < pts.length; i++) {
    const [px, pz] = pts[i];
    const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(bx - ax, bz - az) || 1;
    const nx = -(bz - az) / len, nz = (bx - ax) / len;
    if (i > 0) along += Math.hypot(px - pts[i - 1][0], pz - pts[i - 1][1]);
    const row = offs.map((o) => {
      const qx = px + nx * o * width, qz = pz + nz * o * width;
      const edge = (0.5 - Math.abs(o)) * width;
      const gy = groundAt(qx, qz);
      return { p: v3(qx, gy + (Math.abs(o) > 0.45 ? lift * 0.45 : lift), qz), uv: [(o + 0.5) * width, along], ao: verge ? edge : 10, wet: gy < waterline };
    });
    if (prev) {
      for (let j = 0; j < offs.length - 1; j++) {
        const q = [prev[j], prev[j + 1], row[j + 1], row[j]];
        if (q.some((v) => v.wet)) continue;
        gnd.poly(q.map((v) => v.p), { color: C(color), kind: K.GRAVEL, facing: [0, 1, 0], uv: q.map((v) => v.uv), ao: q.map((v) => v.ao) });
      }
    }
    prev = row;
  }
}
