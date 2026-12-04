// Small hard-surface modelling kit for the seaplane: parametric surfaces with finite-difference normals (so
// separate panels of one skin shade without seams), lofted ring stacks with creases, sweeps, window cells
// (a frame lofted from a quad to a rounded inner opening), and per-vertex attribute helpers.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (e0, e1, v) => {
  const t = clamp((v - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** n+1 evenly spaced values from a to b. */
export function span(a, b, n) {
  const out = [];
  for (let i = 0; i <= n; i++) out.push(a + ((b - a) * i) / n);
  return out;
}

/** Evenly spaced stations plus exact feature positions, sorted, without near-duplicates. */
export function stations(a, b, n, extra = []) {
  const all = span(a, b, n).concat(extra.filter((x) => x >= a - 1e-9 && x <= b + 1e-9)).sort((p, q) => p - q);
  const out = [all[0]];
  for (let i = 1; i < all.length; i++) if (all[i] - out[out.length - 1] > 1e-4) out.push(all[i]);
  return out;
}

/** Monotone cubic (Fritsch-Carlson) through [[x, y], ...] with x ascending: smooth lofts without overshoot. */
export function curve1D(keys) {
  const n = keys.length;
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return ys[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t)
      + ys[i + 1] * (-2 * t3 + 3 * t2) + m[i + 1] * h * (t3 - t2);
  };
}

function finish(positions, normals, indices) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(indices);
  return g;
}

const _a = V(), _b = V(), _c = V();
function pushTri(indices, P, i, j, k) {
  _a.subVectors(P[j], P[i]); _b.subVectors(P[k], P[i]);
  if (_c.crossVectors(_a, _b).lengthSq() > 1e-16) indices.push(i, j, k);
}

function gridIndices(P, R, N, sign, closed) {
  const indices = [];
  const cols = closed ? N : N - 1;
  for (let i = 0; i < R - 1; i++) {
    for (let j = 0; j < cols; j++) {
      const j1 = (j + 1) % N;
      const a = i * N + j, b = (i + 1) * N + j, c = (i + 1) * N + j1, d = i * N + j1;
      if (sign > 0) { pushTri(indices, P, a, b, c); pushTri(indices, P, a, c, d); }
      else { pushTri(indices, P, a, c, b); pushTri(indices, P, a, d, c); }
    }
  }
  return indices;
}

function orientSign(P, Nm, outward, flip) {
  let s = 1;
  if (outward) {
    let vote = 0;
    const step = Math.max(1, Math.floor(P.length / 90));
    for (let i = 0; i < P.length; i += step) {
      const o = outward(P[i], i);
      vote += Nm[i].dot(o);
    }
    s = vote < 0 ? -1 : 1;
  }
  return flip ? -s : s;
}

/**
 * Parametric surface fn(u, v) → Vector3 over the grid us × vs, with normals from finite differences of fn
 * itself. `outward(p)` returns the direction the surface should face near p; winding follows it.
 */
export function surface(fn, us, vs, { outward = null, flip = false } = {}) {
  const R = us.length, N = vs.length;
  const u0 = us[0], u1 = us[R - 1], v0 = vs[0], v1 = vs[N - 1];
  const hu = (u1 - u0) * 2e-4, hv = (v1 - v0) * 2e-4;
  const lo = Math.min, hi = Math.max;
  const uMin = lo(u0, u1), uMax = hi(u0, u1), vMin = lo(v0, v1), vMax = hi(v0, v1);
  const P = [], Nm = [];
  const du = V(), dv = V(), n = V();
  const diff = (u, v) => {
    du.copy(fn(clamp(u + hu, uMin, uMax), v)).sub(fn(clamp(u - hu, uMin, uMax), v));
    dv.copy(fn(u, clamp(v + hv, vMin, vMax))).sub(fn(u, clamp(v - hv, vMin, vMax)));
    n.crossVectors(du, dv);
    return n.length();
  };
  for (let i = 0; i < R; i++) {
    for (let j = 0; j < N; j++) {
      const u = us[i], v = vs[j];
      P.push(fn(u, v).clone());
      let len = diff(u, v);
      const scale = du.length() * dv.length();
      if (len < 1e-14 || len < scale * 1e-3) {
        // A pole or a collapsed edge: take the normal a little way in.
        const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
        len = diff(u + (uc - u) * 0.012, v + (vc - v) * 0.012);
      }
      Nm.push(len > 0 ? n.clone().divideScalar(len) : V(0, 1, 0));
    }
  }
  const sign = orientSign(P, Nm, outward, flip);
  const pos = [], nor = [];
  for (let i = 0; i < P.length; i++) {
    pos.push(P[i].x, P[i].y, P[i].z);
    nor.push(Nm[i].x * sign, Nm[i].y * sign, Nm[i].z * sign);
  }
  return finish(pos, nor, gridIndices(P, R, N, sign, false));
}

/**
 * Surface through a stack of rings (arrays of Vector3, same count). Repeat a point in a ring (or a whole ring)
 * to make a hard crease. `closed` wraps each ring. `outward(p, ringIndex)` sets the facing.
 */
export function ringSurface(rings, { closed = false, outward = null, flip = false } = {}) {
  const R = rings.length, N = rings[0].length;
  const same = (a, b) => a.distanceToSquared(b) < 1e-12;
  const P = [], Nm = [], ringOf = [];
  const du = V(), dv = V();
  const normalAt = (i, j, out) => {
    const p = rings[i][j];
    let ip = i > 0 ? rings[i - 1][j] : p, inx = i < R - 1 ? rings[i + 1][j] : p;
    if (same(ip, p) && i > 0) ip = p;
    if (same(inx, p) && i < R - 1) inx = p;
    du.subVectors(inx, ip);
    let jm = closed ? (j - 1 + N) % N : Math.max(0, j - 1);
    let jp = closed ? (j + 1) % N : Math.min(N - 1, j + 1);
    let a = rings[i][jm], b = rings[i][jp];
    if (same(a, p)) a = p;
    if (same(b, p)) b = p;
    dv.subVectors(b, a);
    out.crossVectors(du, dv);
    return out.length();
  };
  for (let i = 0; i < R; i++) {
    for (let j = 0; j < N; j++) {
      P.push(rings[i][j]);
      ringOf.push(i);
      const n = V();
      let len = normalAt(i, j, n);
      if (len < 1e-10 || len < du.length() * dv.length() * 1e-3) len = normalAt(i > R / 2 ? Math.max(0, i - 1) : Math.min(R - 1, i + 1), j, n);
      Nm.push(len > 0 ? n.divideScalar(len) : V(0, 1, 0));
    }
  }
  const sign = orientSign(P, Nm, outward ? (p, idx) => outward(p, ringOf[idx]) : null, flip);
  const pos = [], nor = [];
  for (let i = 0; i < P.length; i++) {
    pos.push(P[i].x, P[i].y, P[i].z);
    nor.push(Nm[i].x * sign, Nm[i].y * sign, Nm[i].z * sign);
  }
  return finish(pos, nor, gridIndices(P, R, N, sign, closed));
}

/** Flat fan over a ring of points, facing `dir`. */
export function cap(ring, dir) {
  const c = V();
  for (const p of ring) c.add(p);
  c.divideScalar(ring.length);
  const pts = [c, ...ring];
  const n = dir.clone().normalize();
  const pos = [], nor = [];
  for (const p of pts) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); }
  const idx = [];
  const a = V(), b = V();
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    a.subVectors(ring[i], c); b.subVectors(ring[j], c);
    const cr = a.cross(b);
    if (cr.lengthSq() < 1e-16) continue;
    if (cr.dot(n) > 0) idx.push(0, 1 + i, 1 + j);
    else idx.push(0, 1 + j, 1 + i);
  }
  return finish(pos, nor, idx);
}

/** Circle or ellipse section for sweeps, as [a, b] pairs. */
export function ellipseSection(ra, rb, n = 10) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    out.push([Math.cos(t) * ra, Math.sin(t) * rb]);
  }
  return out;
}

/** Symmetric aerofoil section (chord along a, thickness along b), centred on mid chord, sharp trailing edge. */
export function foilSection(chord, thick, n = 12) {
  const yt = (x) => (thick / 0.2) * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const out = [];
  for (let i = 0; i <= n; i++) {
    const x = (1 + Math.cos((i / n) * Math.PI)) / 2; // TE → LE
    out.push([chord * (0.5 - x), yt(x)]);
  }
  for (let i = 1; i <= n; i++) {
    const x = (1 - Math.cos((i / n) * Math.PI)) / 2; // LE → TE
    out.push([chord * (0.5 - x), -yt(x)]);
  }
  return out;
}

/**
 * Sweeps a closed section along path(t), t in `ts`. `hint` is the direction the section's `a` axis should
 * lie along (re-orthogonalised against the tangent). Open ends are capped unless caps = false.
 */
export function sweep(path, section, ts, { hint = V(0, 0, 1), caps = true, closedPath = false } = {}) {
  const rings = [], centers = [], tangents = [];
  const e = 1e-3;
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i];
    const p = path(t).clone();
    const tan = closedPath
      ? path((t + e) % 1).clone().sub(path((t - e + 1) % 1)).normalize()
      : path(Math.min(1, t + e)).clone().sub(path(Math.max(0, t - e))).normalize();
    const h = typeof hint === 'function' ? hint(t) : hint;
    const a = h.clone().addScaledVector(tan, -h.dot(tan)).normalize();
    const b = V().crossVectors(tan, a).normalize();
    const sec = typeof section === 'function' ? section(t) : section;
    rings.push(sec.map(([sa, sb]) => p.clone().addScaledVector(a, sa).addScaledVector(b, sb)));
    centers.push(p);
    tangents.push(tan);
  }
  const body = ringSurface(rings, { closed: true, outward: (p, i) => p.clone().sub(centers[i]) });
  if (!caps || closedPath) return body;
  const parts = [body, cap(rings[0], tangents[0].clone().negate()), cap(rings[rings.length - 1], tangents[ts.length - 1])];
  return merge(parts);
}

/** Round tube through points (Catmull-Rom), radius a number or fn(t). */
export function tube(points, radius, { radial = 8, segments = 0, caps = true, closed = false, hint = null } = {}) {
  const curve = points.length === 2 && !closed
    ? new THREE.LineCurve3(points[0], points[1])
    : new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const segs = segments || Math.max(1, points.length === 2 ? 1 : (points.length - 1) * 4);
  const r = typeof radius === 'function' ? radius : () => radius;
  const frames = curve.computeFrenetFrames(segs, closed);
  const rings = [], centers = [];
  const n = closed ? segs : segs + 1;
  for (let i = 0; i < n; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const ring = [];
    for (let k = 0; k < radial; k++) {
      const ang = (k / radial) * Math.PI * 2;
      ring.push(p.clone()
        .addScaledVector(frames.normals[i], Math.cos(ang) * r(t))
        .addScaledVector(frames.binormals[i], Math.sin(ang) * r(t)));
    }
    rings.push(ring);
    centers.push(p);
  }
  if (closed) { rings.push(rings[0]); centers.push(centers[0]); }
  const body = ringSurface(rings, { closed: true, outward: (p, i) => p.clone().sub(centers[i]) });
  if (!caps || closed) return body;
  return merge([
    body,
    cap(rings[0], curve.getTangentAt(0).negate()),
    cap(rings[rings.length - 1], curve.getTangentAt(1)),
  ]);
}

/**
 * Surface of revolution of [[radius, along], ...] about `axis` through `origin`. Repeat a point for a crease.
 * A profile that runs up the axis faces outward; `flip` turns it (inner-forward-then-outer-back shells).
 */
export function lathe(profile, segments, origin = V(), axis = V(0, 1, 0), { scaleX = 1, scaleZ = 1, flip = false } = {}) {
  const rings = profile.map(([r, h]) => {
    const ring = [];
    for (let k = 0; k < segments; k++) {
      const a = (k / segments) * Math.PI * 2;
      ring.push(V(Math.cos(a) * r * scaleX, h, Math.sin(a) * r * scaleZ));
    }
    return ring;
  });
  const g = ringSurface(rings, { closed: true, flip });
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.clone().normalize());
  g.applyQuaternion(q);
  g.translate(origin.x, origin.y, origin.z);
  return g;
}

/** An ellipsoid (optionally squared off with exponent > 2). */
export function blob(center, rx, ry, rz, { seg = 12, power = 2 } = {}) {
  const f = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  const e = 2 / power;
  return surface(
    (u, v) => V(
      center.x + rx * f(Math.cos(u), e) * f(Math.sin(v), e),
      center.y + ry * f(Math.cos(v), e),
      center.z + rz * f(Math.sin(u), e) * f(Math.sin(v), e),
    ),
    span(0, Math.PI * 2, seg), span(0, Math.PI, Math.max(6, Math.round(seg * 0.65))),
    { outward: (p) => p.clone().sub(center) },
  );
}

/** Position, orient and scale a geometry (normals follow). */
export function place(g, { pos = null, rot = null, quat = null, scale = null } = {}) {
  if (scale) g.scale(scale.x, scale.y, scale.z);
  if (rot) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(rot.x, rot.y, rot.z)));
  if (quat) g.applyQuaternion(quat);
  if (pos) g.translate(pos.x, pos.y, pos.z);
  return g;
}

/** Mirror across x = 0 (winding fixed). */
export function mirrorX(g) {
  const m = g.clone();
  const p = m.attributes.position, n = m.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  const idx = Array.from(m.index.array);
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  m.setIndex(idx);
  return m;
}

function ensureIndexed(g) {
  if (!g.index) {
    const idx = [];
    for (let i = 0; i < g.attributes.position.count; i++) idx.push(i);
    g.setIndex(idx);
  }
  return g;
}

/** Merge geometries that carry the same attributes. */
export function merge(list) {
  const clean = list.filter(Boolean).map(ensureIndexed);
  if (clean.length === 1) return clean[0];
  const out = mergeGeometries(clean, false);
  if (!out) {
    const names = clean.map((g) => Object.keys(g.attributes).sort().join(','));
    throw new Error('plane: merge failed, attribute sets differ: ' + [...new Set(names)].join(' | '));
  }
  return out;
}

/** Keep only position and normal (drops uv etc. from three's primitives). */
export function bare(g) {
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  return ensureIndexed(g);
}

const _col = new THREE.Color();
/** Vertex colour (sRGB hex or fn(p) → hex/THREE.Color), roughness/metalness and ambient visibility. */
export function paint(g, color, rough = 0.6, metal = 0, ao = 1) {
  bare(g);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3), rm = new Float32Array(p.count * 2), occ = new Float32Array(p.count);
  const q = V();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    const c = typeof color === 'function' ? color(q, i) : color;
    if (c.isColor) _col.copy(c); else _col.setHex(c);
    col[i * 3] = _col.r; col[i * 3 + 1] = _col.g; col[i * 3 + 2] = _col.b;
    rm[i * 2] = rough; rm[i * 2 + 1] = metal;
    occ[i] = typeof ao === 'function' ? ao(q, i) : ao;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aRM', new THREE.BufferAttribute(rm, 2));
  g.setAttribute('aAO', new THREE.BufferAttribute(occ, 1));
  return g;
}

/**
 * A strut, wire or aerial: painted, and carrying for every vertex the nearest point of its centre line (`line`, a
 * polyline) and the half-thickness of the member there. The shader uses them to keep it at least a pixel wide on
 * screen and to thin its coverage instead, so it never breaks into dashes.
 */
export function thin(g, line, half, color, rough = 0.45, metal = 0.8) {
  paint(g, color, rough, metal);
  const p = g.attributes.position;
  const spine = new Float32Array(p.count * 3);
  const q = V(), ab = V(), at = V(), best = V();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    let near = Infinity;
    for (let s = 0; s + 1 < line.length; s++) {
      ab.subVectors(line[s + 1], line[s]);
      const t = clamp(at.subVectors(q, line[s]).dot(ab) / (ab.lengthSq() || 1), 0, 1);
      at.copy(line[s]).addScaledVector(ab, t);
      const d = at.distanceToSquared(q);
      if (d < near) { near = d; best.copy(at); }
    }
    spine.set([best.x, best.y, best.z], i * 3);
  }
  g.setAttribute('aSpine', new THREE.BufferAttribute(spine, 3));
  g.setAttribute('aThin', new THREE.BufferAttribute(new Float32Array(p.count).fill(half), 1));
  return g;
}

/** Livery attributes for the painted skin: model-space position (baked before any pivot move) and part id. */
export function skin(g, part) {
  bare(g);
  const p = g.attributes.position;
  g.setAttribute('aModel', new THREE.BufferAttribute(Float32Array.from(p.array), 3));
  const ids = new Float32Array(p.count).fill(part);
  g.setAttribute('aPart', new THREE.BufferAttribute(ids, 1));
  return g;
}

/** Named bins of geometry that become one mesh each. */
export class Bins {
  constructor() { this.map = new Map(); }
  add(key, ...geos) {
    if (!this.map.has(key)) this.map.set(key, []);
    for (const g of geos) if (g) this.map.get(key).push(g);
  }
  get(key) { return this.map.get(key) ?? []; }
  mesh(key, material, { cast = false, receive = false, name = key } = {}) {
    const list = this.get(key);
    if (!list.length) return null;
    const m = new THREE.Mesh(merge(list), material);
    m.name = name;
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
}

/**
 * A window cell on a parametric wall: `quad` is four [u, v] corners in order, `metric` turns parameter units
 * into metres, `margins` the frame width in metres along edges 0-1, 1-2, 2-3, 3-0, `radius` the opening's
 * corner radius. Returns matching outer and inner loops in parameter space, and the opening's centre.
 */
export function cellLoops({ quad, metric, margins, radius, samples = 72 }) {
  const M = quad.map(([u, v]) => ({ x: u * metric[0], y: v * metric[1] }));
  let area = 0;
  for (let i = 0; i < 4; i++) area += M[i].x * M[(i + 1) % 4].y - M[(i + 1) % 4].x * M[i].y;
  const ccw = area > 0 ? 1 : -1;
  const edges = M.map((a, i) => {
    const b = M[(i + 1) % 4];
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
    return { a, b, nx: (dy / l) * ccw, ny: (-dx / l) * ccw, dx: dx / l, dy: dy / l, l }; // n points outward
  });
  // Shrunk polygon: each edge moved in by margin + radius.
  const lines = edges.map((e, i) => ({ nx: e.nx, ny: e.ny, c: e.nx * e.a.x + e.ny * e.a.y - (margins[i] + radius) }));
  const meet = (p, q) => {
    const det = p.nx * q.ny - p.ny * q.nx;
    return { x: (p.c * q.ny - p.ny * q.c) / det, y: (p.nx * q.c - p.c * q.nx) / det };
  };
  const S = lines.map((l, i) => meet(lines[(i + 3) % 4], l));
  const cx = S.reduce((s, p) => s + p.x, 0) / 4, cy = S.reduce((s, p) => s + p.y, 0) / 4;
  const sdf = (x, y) => {
    let inside = -1e9, outside = 1e9, out = false;
    for (let i = 0; i < 4; i++) {
      const l = lines[i], d = l.nx * x + l.ny * y - l.c;
      if (d > inside) inside = d;
      if (d > 0) out = true;
      const a = S[i], b = S[(i + 1) % 4];
      const ex = b.x - a.x, ey = b.y - a.y;
      const t = clamp(((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey || 1), 0, 1);
      outside = Math.min(outside, Math.hypot(x - a.x - ex * t, y - a.y - ey * t));
    }
    return (out ? outside : inside) - radius;
  };
  const angles = span(0, Math.PI * 2, samples).slice(0, -1);
  for (const p of M) angles.push((Math.atan2(p.y - cy, p.x - cx) + Math.PI * 2) % (Math.PI * 2));
  angles.sort((a, b) => a - b);
  const outer = [], inner = [];
  for (const ang of angles) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let t = 1e9;
    for (const e of edges) {
      const denom = e.nx * dx + e.ny * dy;
      if (denom > 1e-9) t = Math.min(t, (e.nx * (e.a.x - cx) + e.ny * (e.a.y - cy)) / denom);
    }
    let lo = 0, hi = t;
    for (let k = 0; k < 28; k++) {
      const mid = (lo + hi) / 2;
      if (sdf(cx + dx * mid, cy + dy * mid) > 0) hi = mid; else lo = mid;
    }
    outer.push([(cx + dx * t) / metric[0], (cy + dy * t) / metric[1]]);
    inner.push([(cx + dx * lo) / metric[0], (cy + dy * lo) / metric[1]]);
  }
  return { outer, inner, center: [cx / metric[0], cy / metric[1]] };
}
