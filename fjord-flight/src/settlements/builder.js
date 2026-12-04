// Geometry accumulator for the settlements: everything static is poured into a few builders (one per material),
// so a whole village is a handful of draw calls. Positions are transformed by a matrix stack, so each building
// is authored in its own little frame. Every face takes a `facing` hint and winds itself to match it.
import * as THREE from 'three/webgpu';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const v3 = V;
const toV = (p) => (Array.isArray(p) ? V(p[0], p[1], p[2]) : p);

const colorCache = new Map();
/** sRGB hex (or THREE.Color) to a cached linear THREE.Color. */
export function C(hex) {
  if (hex && hex.isColor) return hex;
  let c = colorCache.get(hex);
  if (!c) { c = new THREE.Color(hex); colorCache.set(hex, c); }
  return c;
}
/** A colour scaled and tinted a little, for per-part variation. */
export function shade(hex, k, tint = null) {
  const c = C(hex).clone().multiplyScalar(k);
  if (tint) { c.r *= tint[0]; c.g *= tint[1]; c.b *= tint[2]; }
  return c;
}

const _a = V(), _b = V(), _c = V(), _n = V(), _p = V();

export class MeshBuilder {
  /** @param extras  {name: itemSize} extra attributes; set their current value with `set(name, ...values)` */
  constructor(extras = {}) {
    this.pos = []; this.nor = []; this.uvs = []; this.col = []; this.dat = []; this.idx = [];
    this.count = 0;
    this.matrix = new THREE.Matrix4();
    this.normalMatrix = new THREE.Matrix3();
    this.stack = [];
    this.extraSize = extras;
    this.extra = {};
    this.cur = {};
    for (const [k, n] of Object.entries(extras)) { this.extra[k] = []; this.cur[k] = new Array(n).fill(0); }
  }

  set(name, ...values) { this.cur[name] = values; }

  /** Moves the local frame: translate then yaw. Pair with pop(). */
  push(x = 0, y = 0, z = 0, yaw = 0, scale = 1) {
    this.stack.push(this.matrix.clone());
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(scale, scale, scale));
    this.matrix.multiply(m);
    this.normalMatrix.getNormalMatrix(this.matrix);
  }

  pop() {
    this.matrix.copy(this.stack.pop());
    this.normalMatrix.getNormalMatrix(this.matrix);
  }

  /** World (builder-root) position of a local point. */
  toRoot(p) { return toV(p).clone().applyMatrix4(this.matrix); }

  vertex(p, n, u, v, color, kind = 0, seed = 0, ao = 10) {
    _p.copy(p).applyMatrix4(this.matrix);
    _n.copy(n).applyMatrix3(this.normalMatrix).normalize();
    this.pos.push(_p.x, _p.y, _p.z);
    this.nor.push(_n.x, _n.y, _n.z);
    this.uvs.push(u, v);
    this.col.push(color.r, color.g, color.b);
    this.dat.push(kind, seed, ao);
    for (const k in this.extra) this.extra[k].push(...this.cur[k]);
    return this.count++;
  }

  /**
   * A planar polygon (convex), fan triangulated. o = {color, kind, seed, ao: number|number[], uv: [[u,v]...],
   * facing: hint the face must point toward, normals: per-vertex normals}.
   */
  poly(points, o = {}) {
    let pts = points.map(toV);
    let uvs = o.uv ?? null;
    let aos = Array.isArray(o.ao) ? o.ao : null;
    let normals = o.normals ? o.normals.map(toV) : null;
    // Newell normal: robust even when two corners of a quad coincide.
    const nrm = V();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      nrm.x += (p.y - q.y) * (p.z + q.z);
      nrm.y += (p.z - q.z) * (p.x + q.x);
      nrm.z += (p.x - q.x) * (p.y + q.y);
    }
    if (nrm.lengthSq() < 1e-12) return;
    nrm.normalize();
    if (o.facing && nrm.dot(toV(o.facing)) < 0) {
      pts = pts.slice().reverse();
      if (uvs) uvs = uvs.slice().reverse();
      if (aos) aos = aos.slice().reverse();
      if (normals) normals = normals.slice().reverse();
      nrm.negate();
    }
    if (!uvs) {
      // Metres on the surface: u along the horizontal direction in the plane, v up the slope.
      const uAxis = V(0, 1, 0).cross(nrm);
      if (uAxis.lengthSq() < 1e-6) uAxis.set(1, 0, 0); else uAxis.normalize();
      const vAxis = nrm.clone().cross(uAxis).normalize();
      uvs = pts.map((p) => [p.dot(uAxis), p.dot(vAxis)]);
    }
    const color = C(o.color ?? 0x808080);
    const base = this.count;
    for (let i = 0; i < pts.length; i++) {
      this.vertex(pts[i], normals ? normals[i] : nrm, uvs[i][0], uvs[i][1], color, o.kind ?? 0, o.seed ?? 0, aos ? aos[i] : (o.ao ?? 10));
    }
    for (let i = 2; i < pts.length; i++) this.idx.push(base, base + i - 1, base + i);
  }

  quad(a, b, c, d, o) { this.poly([a, b, c, d], o); }
  tri(a, b, c, o) { this.poly([a, b, c], o); }

  /** Axis-aligned box in the local frame. skip: any of 'RLTBFK' (+x -x +y -y +z -z). */
  box(x0, y0, z0, x1, y1, z1, o, skip = '') {
    const f = (key, pts, facing, uv) => { if (!skip.includes(key)) this.poly(pts, { ...o, facing, uv }); };
    f('R', [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], [[z0, y0], [z0, y1], [z1, y1], [z1, y0]]);
    f('L', [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0], [[z0, y0], [z0, y1], [z1, y1], [z1, y0]]);
    f('T', [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
    f('B', [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
    f('F', [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    f('K', [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  }

  /** A bar of width w (sideways) and height h from p0 to p1. `up` orients the cross-section. */
  beam(p0, p1, w, h, o, up = [0, 1, 0], caps = true) {
    const a = toV(p0), b = toV(p1);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-4) return;
    dir.divideScalar(len);
    let upv = toV(up).clone();
    upv.addScaledVector(dir, -upv.dot(dir));
    if (upv.lengthSq() < 1e-6) { upv.set(1, 0, 0).addScaledVector(dir, -dir.x); }
    upv.normalize();
    const side = dir.clone().cross(upv).normalize();
    const corner = (base, su, sv) => base.clone().addScaledVector(side, su * w / 2).addScaledVector(upv, sv * h / 2);
    const A = [corner(a, -1, -1), corner(a, 1, -1), corner(a, 1, 1), corner(a, -1, 1)];
    const B = [corner(b, -1, -1), corner(b, 1, -1), corner(b, 1, 1), corner(b, -1, 1)];
    const faces = [[0, 1, upv.clone().negate()], [1, 2, side], [2, 3, upv], [3, 0, side.clone().negate()]];
    for (const [i, j, f] of faces) {
      const width = A[i].distanceTo(A[j]);
      this.poly([A[i], A[j], B[j], B[i]], { ...o, facing: f, uv: [[0, 0], [0, width], [len, width], [len, 0]] });
    }
    if (caps) {
      this.poly(A, { ...o, facing: dir.clone().negate() });
      this.poly(B, { ...o, facing: dir });
    }
  }

  /** Tapered round bar with smooth sides. */
  cylinder(p0, p1, r0, r1, seg, o, { capStart = false, capEnd = true, capColor = null, capKind = null } = {}) {
    const a = toV(p0), b = toV(p1);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-5) return;
    dir.divideScalar(len);
    const s = Math.abs(dir.y) < 0.95 ? V(0, 1, 0).cross(dir).normalize() : V(1, 0, 0).cross(dir).normalize();
    const t = dir.clone().cross(s);
    const color = C(o.color ?? 0x808080);
    const base = this.count;
    const slope = (r0 - r1) / len;
    for (let i = 0; i <= seg; i++) {
      const ang = (i / seg) * Math.PI * 2;
      const radial = s.clone().multiplyScalar(Math.cos(ang)).addScaledVector(t, Math.sin(ang));
      const n = radial.clone().addScaledVector(dir, slope).normalize();
      const u = (i / seg) * Math.PI * 2 * Math.max(r0, r1);
      this.vertex(_a.copy(a).addScaledVector(radial, r0), n, u, 0, color, o.kind ?? 0, o.seed ?? 0, o.ao ?? 10);
      this.vertex(_b.copy(b).addScaledVector(radial, r1), n, u, len, color, o.kind ?? 0, o.seed ?? 0, o.ao ?? 10);
    }
    for (let i = 0; i < seg; i++) {
      const k = base + i * 2;
      this.idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    const cap = (centre, r, facing, flip) => {
      const pts = [], uvs = [];
      for (let i = 0; i < seg; i++) {
        const ang = ((flip ? seg - i : i) / seg) * Math.PI * 2;
        pts.push(centre.clone().addScaledVector(s, Math.cos(ang) * r).addScaledVector(t, Math.sin(ang) * r));
        uvs.push([Math.cos(ang) * r, Math.sin(ang) * r]);
      }
      this.poly(pts, { ...o, color: capColor ?? o.color, kind: capKind ?? o.kind, facing, uv: uvs });
    };
    if (capEnd && r1 > 0.004) cap(b, r1, dir, false);
    if (capStart && r0 > 0.004) cap(a, r0, dir.clone().negate(), true);
  }

  /**
   * A grid surface through `rows` (arrays of points, all the same length), smooth shaded.
   * `flip` reverses which side is the front.
   */
  loft(rows, o, { flip = false, flat = false } = {}) {
    const R = rows.length, N = rows[0].length;
    const P = rows.map((r) => r.map(toV));
    if (flat) {
      for (let i = 0; i < R - 1; i++) for (let j = 0; j < N - 1; j++) {
        const q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]];
        this.poly(flip ? q.reverse() : q, o);
      }
      return;
    }
    const normals = P.map((r) => r.map(() => V()));
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < N - 1; j++) {
      const p00 = P[i][j], p10 = P[i + 1][j], p11 = P[i + 1][j + 1], p01 = P[i][j + 1];
      const n = _a.copy(p11).sub(p00).cross(_b.copy(p01).sub(p10)).clone();
      if (flip) n.negate();
      for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) normals[a][b].add(n);
    }
    const color = C(o.color ?? 0x808080);
    const base = this.count;
    const along = new Array(N).fill(0);
    for (let i = 0; i < R; i++) {
      let across = 0;
      for (let j = 0; j < N; j++) {
        if (i > 0) along[j] += P[i][j].distanceTo(P[i - 1][j]);
        if (j > 0) across += P[i][j].distanceTo(P[i][j - 1]);
        const n = normals[i][j];
        if (n.lengthSq() < 1e-12) n.set(0, 1, 0); else n.normalize();
        this.vertex(P[i][j], n, along[j], across, color, o.kind ?? 0, o.seed ?? 0, o.ao ?? 10);
      }
    }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < N - 1; j++) {
      const a = base + i * N + j, b = base + (i + 1) * N + j, c = b + 1, d = a + 1;
      if (flip) this.idx.push(a, d, c, a, c, b); else this.idx.push(a, b, c, a, c, d);
    }
  }

  /** An icosphere pushed through `shape(unitVector) -> point`, with smooth normals from the ellipsoid. */
  blob(detail, shape, o, normalFrom = null) {
    const geo = new THREE.IcosahedronGeometry(1, detail);
    const p = geo.attributes.position;
    const color = C(o.color ?? 0x808080);
    for (let i = 0; i < p.count; i += 3) {
      const tri = [0, 1, 2].map((k) => V().fromBufferAttribute(p, i + k));
      const pts = tri.map((d) => shape(d));
      let normals;
      if (o.smooth === false) {
        const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
        normals = [n, n, n];
      } else {
        normals = tri.map((d, k) => (normalFrom ? normalFrom(d, pts[k]) : d.clone()));
      }
      const base = this.count;
      for (let k = 0; k < 3; k++) this.vertex(pts[k], normals[k], pts[k].x + pts[k].z, pts[k].y, color, o.kind ?? 0, o.seed ?? 0, o.ao ?? 10);
      this.idx.push(base, base + 1, base + 2);
    }
    geo.dispose();
  }

  get triangles() { return this.idx.length / 3; }

  build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('aData', new THREE.Float32BufferAttribute(this.dat, 3));
    for (const [k, n] of Object.entries(this.extraSize)) geo.setAttribute(k, new THREE.Float32BufferAttribute(this.extra[k], n));
    geo.setIndex(this.idx);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
}

/**
 * A flat wall frame: P(u, v, d) = origin + u along the wall + v up + d out of the wall.
 */
export function wallFrame(origin, uDir, normal) {
  const O = toV(origin), U = toV(uDir).clone().normalize(), N = toV(normal).clone().normalize();
  return {
    origin: O, U, N,
    P: (u, v, d = 0) => V(O.x + U.x * u + N.x * d, O.y + v + N.y * d, O.z + U.z * u + N.z * d),
  };
}

/**
 * Wall between u0..u1 from v = base up to top(u), with rectangular openings cut out of it (so nothing ever
 * lies a few centimetres in front of the wall and flickers at 600 m). `breaks` adds columns where top() bends.
 * The distance below the top is stored per vertex for the soft shade under eaves.
 */
export function wallWithOpenings(b, frame, { u0, u1, top, base = 0, breaks = [], holes = [], color, kind, seed = 0, eaveShade = true }) {
  const set = [u0, u1, ...breaks, ...holes.flatMap((h) => [h.u0, h.u1])].filter((u) => u >= u0 - 1e-6 && u <= u1 + 1e-6).sort((a, c) => a - c);
  const us = set.filter((u, i) => i === 0 || u - set[i - 1] > 1e-4);
  for (let i = 0; i < us.length - 1; i++) {
    const a = us[i], c = us[i + 1], mid = (a + c) / 2;
    const cuts = holes.filter((h) => h.u0 <= mid && h.u1 >= mid).sort((p, q) => p.v0 - q.v0);
    const topA = top(a), topC = top(c);
    let lo = base;
    const piece = (vLo, hiA, hiC) => {
      if (Math.max(hiA, hiC) - vLo < 1e-4) return;
      const ao = (v, u) => (eaveShade ? top(u) - v : 10);
      b.poly([frame.P(a, vLo), frame.P(c, vLo), frame.P(c, hiC), frame.P(a, hiA)], {
        color, kind, seed, facing: frame.N,
        uv: [[a, vLo], [c, vLo], [c, hiC], [a, hiA]],
        ao: [ao(vLo, a), ao(vLo, c), ao(hiC, c), ao(hiA, a)],
      });
    };
    for (const h of cuts) {
      if (h.v0 > lo + 1e-4) piece(lo, h.v0, h.v0);
      lo = Math.max(lo, h.v1);
    }
    piece(lo, Math.max(lo, topA), Math.max(lo, topC));
  }
}

/** A thick sheet given by its four top corners; thickness goes straight down. */
export function slab(b, top, thickness, topO, sideO, { under = true, edges = [0, 1, 2, 3] } = {}) {
  const T = top.map((p) => (Array.isArray(p) ? V(...p) : p));
  const B = T.map((p) => V(p.x, p.y - thickness, p.z));
  b.poly(T, { ...topO, facing: [0, 1, 0] });
  if (under) b.poly(B, { ...sideO, facing: [0, -1, 0], uv: null });
  const mid = T.reduce((m, p) => m.add(p), V()).divideScalar(T.length);
  for (const i of edges) {
    const j = (i + 1) % T.length;
    const out = V((T[i].x + T[j].x) / 2 - mid.x, 0, (T[i].z + T[j].z) / 2 - mid.z);
    b.poly([T[i], T[j], B[j], B[i]], { ...sideO, facing: out, uv: null });
  }
}
