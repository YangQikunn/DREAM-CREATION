// The pilot, seen from just behind his right shoulder: a waxed-cotton flying jacket with a corduroy collar over a
// ribbed wool neck, creased sleeves, leather gloves whose gauntlets close over the cuffs, a head modelled as one
// seamless surface (skull, jaw, neck cords, trapezius, nape furrow, ears), a cropped head of hair (a shaped volume
// with soft strand cards along every edge) and a green aviation headset whose single band sits down on the hair.
import { V, clamp, lerp, smooth, span, curve1D, surface, ringSurface, cap, tube, sweep, ellipseSection, blob, paint, merge } from './geom.js';
import { smin, smax, sdEllipsoid, capsule, chain, surfaceNets } from './sdf.js';
import * as THREE from 'three/webgpu';
import { Rng } from '../lib/core.js';
import { YOKE_PIVOT } from './cockpit.js';

const X = 0.34;
export const HEAD_PIVOT = V(X, 0.165, 0.268);
export const HEAD = V(X, 0.283, 0.29);

const JACKET = 0x464634, JACKET_DARK = 0x2c2c22, CORD = 0x3d2c1d, KNIT = 0x565044, SKIN = 0x8e6c58, TROUSER = 0x252c37, BOOT = 0x2b1c11, WEB = 0x1c1c19, GLOVE = 0x6b4a2b;
/** Roughness codes the cloth material reads as a surface kind. */
export const KIND = { knit: 0.99, cord: 0.975 };

// ---------------------------------------------------------------- head, in metres from the head centre

const union3 = (a, b, c, k) => smin(smin(a, b, k), c, k);
const JAW = chain([[-0.055, -0.046, 0.004], [-0.043, -0.08, 0.043], [0, -0.095, 0.072], [0.043, -0.08, 0.043], [0.055, -0.046, 0.004]], [0.0135, 0.0155, 0.0165, 0.0155, 0.0135], 0.008);
const BROW = capsule([-0.036, 0.02, 0.078], [0.036, 0.02, 0.078], 0.0135);
const NOSE = chain([[0, 0.008, 0.09], [0, -0.012, 0.101], [0, -0.029, 0.108]], [0.0072, 0.0086, 0.0098], 0.005);
const LIPS = capsule([-0.017, -0.053, 0.0895], [0.017, -0.053, 0.0895], 0.0065);
const MOUTH = capsule([-0.021, -0.0545, 0.099], [0.021, -0.0545, 0.099], 0.0022);
// The neck: a column that leans forward to the head, the two sternomastoid cords running from behind each ear to
// the breastbone, the slope of the trapezius falling to the shoulders and the shallow furrow down the nape.
const NECK = capsule([0, -0.045, -0.018], [0, -0.178, -0.03], 0.0485, 0.054);
const CORDS = [-1, 1].map((s) => capsule([s * 0.05, -0.043, -0.024], [s * 0.017, -0.165, 0.018], 0.0125, 0.0105));
const TRAPS = [-1, 1].map((s) => capsule([s * 0.012, -0.082, -0.052], [s * 0.1, -0.19, -0.044], 0.025, 0.019));
const FURROW = capsule([0, -0.062, -0.087], [0, -0.16, -0.095], 0.0052);
const APPLE = [0, -0.118, 0.024];

/** The brain case and the back of the head: the shape the hair grows on. */
function skullSDF(x, y, z) {
  const crown = sdEllipsoid(x, y - 0.017, z + 0.008, 0.0752, 0.094, 0.0962);
  const back = sdEllipsoid(x, y + 0.002, z + 0.038, 0.064, 0.067, 0.064);
  return smin(crown, back, 0.028);
}

function headSDF(x, y, z) {
  const ax = Math.abs(x);
  let d = skullSDF(x, y, z);
  const face = sdEllipsoid(x, y + 0.03, z - 0.036, 0.063, 0.074, 0.059);
  d = smin(d, face, 0.026);
  d = smin(d, JAW(x, y, z), 0.014);
  d = smin(d, sdEllipsoid(x, y + 0.088, z - 0.074, 0.021, 0.017, 0.018), 0.012);
  d = smin(d, sdEllipsoid(ax - 0.043, y + 0.017, z - 0.056, 0.022, 0.02, 0.022), 0.012);
  if (z > 0.04) {
    d = smin(d, BROW(x, y, z), 0.012);
    d = smax(d, -(Math.hypot(ax - 0.031, y - 0.004, z - 0.107) - 0.019), 0.009);
    d = smin(d, Math.hypot(ax - 0.031, y - 0.003, z - 0.079) - 0.0112, 0.004);
    d = smin(d, NOSE(x, y, z), 0.007);
    d = smin(d, Math.hypot(ax - 0.0105, y + 0.031, z - 0.097) - 0.0073, 0.004);
    d = smin(d, LIPS(x, y, z), 0.006);
    d = smax(d, -MOUTH(x, y, z), 0.002);
  }
  if (y < 0.0) {
    let neck = NECK(x, y, z);
    for (const c of CORDS) neck = smin(neck, c(x, y, z), 0.016);
    neck = smin(neck, Math.hypot(x - APPLE[0], y - APPLE[1], z - APPLE[2]) - 0.011, 0.014);
    for (const t of TRAPS) neck = smin(neck, t(x, y, z), 0.032);
    neck = smax(neck, -FURROW(x, y, z), 0.013);
    d = smin(d, neck, 0.022);
  }
  return d;
}

/** Direction from the middle of the skull, in the skull's own proportions: what the hairline is drawn on. */
const skullDir = (x, y, z) => {
  const a = x / 0.076, b = (y - 0.017) / 0.094, c = (z + 0.01) / 0.097;
  const l = Math.hypot(a, b, c) || 1;
  return [a / l, b / l, c / l];
};

// The lowest the hair reaches, by bearing round the head (0 = forehead, pi = nape): temples, a short sideburn,
// a clean line over and behind the ear, then down to the nape.
const HAIRLINE = curve1D([[0, 0.6], [0.45, 0.58], [0.8, 0.43], [1.0, 0.2], [1.12, -0.3], [1.25, -0.34], [1.34, 0.04], [1.52, 0.1], [1.68, 0.04], [1.86, -0.22], [2.12, -0.5], [2.5, -0.64], [Math.PI, -0.6]]);

function hairMask(x, y, z) {
  const [a, b, c] = skullDir(x, y, z);
  const az = Math.atan2(Math.abs(a), c);
  const line = HAIRLINE(az) + 0.028 * Math.sin(az * 31 + b * 7) * Math.sin(az * 11 + 1) + 0.016 * Math.sin(a * 73 + b * 19);
  return smooth(line - 0.055, line + 0.15, b);
}

// Hair grows out from a whorl at the back of the crown and spirals on its way down.
const WHORL = V(0.16, 0.86, -0.48).normalize();
const WHORL_U = V().crossVectors(WHORL, V(0, 0, 1)).normalize();
const WHORL_W = V().crossVectors(WHORL, WHORL_U).normalize();
export const HAIR_FLOW = { crown: WHORL, u: WHORL_U, w: WHORL_W, twist: 0.85 };

function whorlAngles(a, b, c) {
  const along = a * WHORL.x + b * WHORL.y + c * WHORL.z;
  const phi = Math.acos(clamp(along, -1, 1));
  const theta = Math.atan2(a * WHORL_W.x + b * WHORL_W.y + c * WHORL_W.z, a * WHORL_U.x + b * WHORL_U.y + c * WHORL_U.z);
  return [theta, phi];
}

/** How far the hair stands off the scalp (negative where there is none, so its surface dives under the skin). */
function hairDepth(x, y, z) {
  const m = hairMask(x, y, z);
  if (m <= 0) return -0.0045;
  const [a, b, c] = skullDir(x, y, z);
  const [theta, phi] = whorlAngles(a, b, c);
  const spiral = theta - HAIR_FLOW.twist * phi;
  const top = smooth(0.1, 0.85, b);
  const quiff = smooth(0.35, 0.75, c) * smooth(0.45, 0.85, b);
  const short = lerp(0.42, 1, smooth(-0.62, -0.05, b));
  // Locks lying along the flow: broad ridges, finer ones across them.
  const locks = (0.0019 * Math.sin(spiral * 11 + 2.6 * Math.sin(phi * 5 + theta)) * Math.sin(phi * 8.5 + spiral * 3)
    + 0.0009 * Math.sin(spiral * 23 + phi * 4)) * smooth(0.18, 0.55, phi) * m;
  return m * (0.0052 + 0.0078 * top + 0.0038 * quiff) * short - (1 - m) * 0.0045 + locks;
}
const hairSDF = (x, y, z) => skullSDF(x, y, z) - hairDepth(x, y, z);

/** Distance from the head centre to a surface along a direction (the field is negative inside). */
function reach(f, dir, from = 0.17) {
  let lo = 0.03, hi = from;
  for (let i = 0; i < 26; i++) {
    const m = (lo + hi) / 2;
    if (f(dir.x * m, dir.y * m, dir.z * m) < 0) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}
const onSurface = (f, dir, lift = 0) => dir.clone().multiplyScalar(reach(f, dir) + lift);
const fieldNormal = (f, p) => {
  const e = 0.0012;
  return V(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize();
};

const wave = (x, y, z) => Math.sin(x * 391 + y * 127) * Math.sin(y * 353 - z * 211) * Math.sin(z * 337 + x * 149);

function skinColour(p) {
  const x = p.x - HEAD.x, y = p.y - HEAD.y, z = p.z - HEAD.z, ax = Math.abs(x);
  const c = new THREE.Color(SKIN);
  const near = (cx, cy, cz, r) => Math.exp(-(((ax - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r)));
  c.lerp(new THREE.Color(0x9a5444), 0.4 * near(0.04, -0.022, 0.07, 0.022) + 0.5 * near(0, -0.03, 0.108, 0.018));
  c.lerp(new THREE.Color(0x86463e), near(0, -0.054, 0.093, 0.012));
  // Eyes and brows, for the glances out of the side window.
  c.lerp(new THREE.Color(0x35241c), clamp(near(0.031, 0.002, 0.089, 0.0072) * 1.4, 0, 0.92));
  c.lerp(new THREE.Color(0x3a281a), clamp(Math.exp(-(((ax - 0.031) / 0.02) ** 2) - (((y - 0.019) / 0.0042) ** 2)) * (z > 0.06 ? 1 : 0), 0, 0.85));
  // A day's stubble on the jaw and upper lip.
  const stubble = smooth(-0.045, -0.07, y) * smooth(-0.02, 0.02, z) * (y > -0.118 ? 1 : 0);
  c.lerp(new THREE.Color(0x544139), stubble * 0.32);
  // Roots showing through where the hair thins, and a short fuzz down the nape.
  const roots = clamp(hairMask(x, y, z) * 2.2, 0, 1) * (z < 0.075 ? 1 : 0);
  const nape = Math.exp(-(((y + 0.062) / 0.02) ** 2)) * smooth(-0.03, -0.075, z) * Math.exp(-((x / 0.034) ** 2));
  c.lerp(new THREE.Color(0x2c1f15), clamp(roots * 0.82 + nape * 0.4 * (0.6 + 0.4 * wave(p.x * 3, p.y, p.z)), 0, 0.88));
  return c.multiplyScalar(0.955 + 0.075 * wave(p.x, p.y, p.z) + 0.03 * wave(p.z * 2.7, p.x * 2.1, p.y * 2.3));
}

/**
 * One ear: a shallow dished plate with a rolled rim, an inner ridge, the bowl in front of the canal and a soft
 * lobe, standing off the head at the back. Built around +X and mirrored for the other side.
 */
function ear(side) {
  const centre = V(side * 0.0745, -0.019, -0.01);
  const lean = -0.2;
  const outline = (a) => {
    // a = 0 forward, pi/2 up. The lobe is narrower than the bowl above it.
    const up = Math.sin(a), fwd = Math.cos(a);
    const w = 0.0165 * (1 - 0.34 * smooth(-0.2, -1, up)) * (fwd > 0 ? 0.82 : 1.08);
    const h = up > 0 ? 0.031 : 0.0295;
    return [fwd * w, up * h];
  };
  const point = (a, r, face) => {
    const [oz, oy] = outline(a);
    let z = oz * r, y = oy * r;
    const back = smooth(0.2, -0.9, Math.cos(a));
    const upper = smooth(-0.55, -0.1, Math.sin(a));
    // How far the surface stands out from the side of the head.
    const stand = 0.0022 + 0.0125 * r * back + 0.003 * r;
    const helix = 0.0042 * Math.exp(-(((r - 0.9) / 0.11) ** 2)) * upper;
    const anti = 0.003 * Math.exp(-(((r - 0.55) / 0.12) ** 2)) * upper * smooth(0.55, -0.2, Math.cos(a));
    const bowl = -0.0042 * Math.exp(-(((r - 0.18) / 0.26) ** 2));
    const lobe = 0.0028 * (1 - upper) * (1 - smooth(0.75, 1, r));
    const thick = 0.0042 * Math.sqrt(Math.max(0.04, 1 - r * r * r * r));
    const out = stand + helix + anti + bowl + lobe + (face > 0 ? thick : -thick * 0.4);
    const c = Math.cos(lean), s = Math.sin(lean);
    return V(centre.x + side * out, centre.y + y * c - z * s, centre.z + y * s + z * c);
  };
  const parts = [];
  for (const face of [1, -1]) {
    parts.push(surface((r, a) => point(a, r, face), span(0.02, 1, 7), span(0, Math.PI * 2, 20),
      { outward: () => V(side * face, 0, 0) }));
  }
  return merge(parts).translate(HEAD.x, HEAD.y, HEAD.z);
}

function buildHead(moving) {
  const insideHair = (x, y, z) => !(hairMask(x, y, z) > 0.86 && hairDepth(x, y, z) > 0.0022);
  const skin = surfaceNets(headSDF, [-0.116, -0.178, -0.116], [0.116, 0.118, 0.13], 0.0056, { keep: (x, y, z) => y > -0.168 && insideHair(x, y, z) });
  skin.translate(HEAD.x, HEAD.y, HEAD.z);
  moving.add('headSkin', paint(skin, skinColour, 0.58, 0));
  for (const side of [-1, 1]) {
    moving.add('headSkin', paint(ear(side), (p) => skinColour(p).lerp(new THREE.Color(0x955b48), 0.2), 0.54, 1));
  }

  // The body of the hair.
  const volume = surfaceNets(hairSDF, [-0.096, -0.092, -0.118], [0.096, 0.13, 0.108], 0.0058,
    { keep: (x, y, z) => hairMask(x, y, z) > 0.012 });
  volume.translate(HEAD.x, HEAD.y, HEAD.z);
  const dark = new THREE.Color(0x1d150f), mid = new THREE.Color(0x30251b);
  paint(volume, (p) => {
    const v = 0.5 + 0.5 * wave(p.x * 0.31 + p.y * 0.2, p.y * 0.27, p.z * 0.33);
    // Thin at the edge: let the skin tone through.
    const m = hairMask(p.x - HEAD.x, p.y - HEAD.y, p.z - HEAD.z);
    return dark.clone().lerp(mid, v).lerp(new THREE.Color(0x3e2d23), 1 - smooth(0.04, 0.5, m));
  }, 0.8, 0);
  moving.add('hair', volume);

  buildHairCards(moving);
  buildHeadset(moving);
}

/**
 * Soft locks laid over the volume: each card is a short curved strip carrying a painted clump of tapering strands,
 * so every edge of the head breaks into hair rather than a rim.
 */
function buildHairCards(moving) {
  const rng = new Rng(90210);
  const pos = [], nor = [], colour = [], uvs = [], idx = [];
  const base = new THREE.Color(0x261c13), warm = new THREE.Color(0x4b3a29), deep = new THREE.Color(0x150f0a);
  const SEG = 3;
  let made = 0, guard = 0;
  const flowAt = (a, b, c, n) => {
    const [theta, phi] = whorlAngles(a, b, c);
    const radial = WHORL_U.clone().multiplyScalar(Math.cos(theta)).addScaledVector(WHORL_W, Math.sin(theta));
    const dPhi = WHORL.clone().multiplyScalar(-Math.sin(phi)).addScaledVector(radial, Math.cos(phi));
    const dTheta = WHORL_U.clone().multiplyScalar(-Math.sin(theta)).addScaledVector(WHORL_W, Math.cos(theta)).multiplyScalar(Math.sin(phi));
    const t = dPhi.addScaledVector(dTheta, HAIR_FLOW.twist);
    // Down the back and sides the hair falls rather than spirals.
    t.y -= 0.75 * smooth(0.35, -0.35, b);
    return t.addScaledVector(n, -t.dot(n)).normalize();
  };
  while (made < 520 && guard++ < 40000) {
    const u = rng.range(-1, 1), th = rng.range(0, Math.PI * 2), q = Math.sqrt(1 - u * u);
    const d = V(q * Math.cos(th), u, q * Math.sin(th));
    const probe = onSurface(skullSDF, d);
    const m = hairMask(probe.x, probe.y, probe.z);
    if (m < 0.06) continue;
    // Thickest along the hairline, where the silhouette and the soft edge are made.
    if (!rng.chance(0.34 + 0.66 * (1 - smooth(0.35, 0.95, m)))) continue;
    const root = onSurface(hairSDF, d, -0.0009);
    if (headSDF(root.x, root.y, root.z) < -0.0025) continue;
    made++;
    const n = fieldNormal(hairSDF, root);
    const [a, b, c] = skullDir(root.x, root.y, root.z);
    const flow = flowAt(a, b, c, n);
    flow.addScaledVector(V().crossVectors(n, flow), rng.range(-0.22, 0.22) + 0.28 * Math.sin(a * 9 + c * 7) * Math.sin(b * 8)).normalize();
    const edge = 1 - smooth(0.25, 0.8, m);
    const nape = smooth(-0.25, -0.62, b);
    const len = rng.range(0.019, 0.034) * (1 + 0.3 * smooth(0.5, 0.95, b)) * (1 - 0.45 * nape) * (1 - 0.25 * edge);
    const width = rng.range(0.0085, 0.0135) * (1 - 0.3 * nape);
    const lift = rng.range(0.0012, 0.0038) * (1 - 0.6 * edge) * (rng.chance(0.11) ? 2.4 : 1);
    const side = V().crossVectors(n, flow).normalize();
    const bend = rng.range(-0.0035, 0.0035);
    const tint = base.clone().lerp(rng.chance(0.24) ? warm : deep, rng.range(0.1, 0.8));
    const column = rng.int(0, 3);
    const first = pos.length / 3;
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG;
      const along = root.clone().addScaledVector(flow, len * t).addScaledVector(side, bend * t * t);
      const dir = along.clone().normalize();
      const surf = onSurface(hairSDF, dir, 0);
      // Where the volume has dived under the skin the lock lies on the skin instead.
      if (headSDF(surf.x, surf.y, surf.z) < 0) surf.copy(onSurface(headSDF, dir, 0));
      const sn = fieldNormal(hairSDF, surf);
      const p = surf.addScaledVector(sn, -0.0006 + lift * Math.sin(t * Math.PI * 0.62));
      const w = width * (1 - 0.42 * t * t) * 0.5;
      for (const s of [-1, 1]) {
        pos.push(p.x + side.x * w * s + HEAD.x, p.y + side.y * w * s + HEAD.y, p.z + side.z * w * s + HEAD.z);
        const nn = sn.clone().addScaledVector(side, s * 0.28).normalize();
        nor.push(nn.x, nn.y, nn.z);
        colour.push(tint.r, tint.g, tint.b);
        uvs.push((column + (s < 0 ? 0 : 1)) / 4, t);
      }
    }
    for (let k = 0; k < SEG; k++) {
      const a0 = first + k * 2;
      // Wound to face away from the scalp, or two-sided shading would turn the normal into the head.
      idx.push(a0, a0 + 3, a0 + 1, a0, a0 + 2, a0 + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('aAO', new THREE.BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
  g.setIndex(idx);
  moving.add('hairCards', g);
}

function buildHeadset(moving) {
  const shell = 0x243a2a, black = 0x0e0f10, metal = 0x33363a;
  const cupAt = (s) => V(HEAD.x + s * 0.098, HEAD.y - 0.018, HEAD.z - 0.01);
  for (const s of [-1, 1]) {
    const c = cupAt(s);
    // Ear cup: a moulded shell, flatter and squarer than an egg, over a fat leatherette seal that presses in.
    const dome = blob(c.clone().add(V(s * 0.008, -0.001, 0)), 0.0235, 0.047, 0.0365, { seg: 20, power: 3.1 });
    moving.add('headHard', paint(dome, shell, 0.46, 0.12));
    const plate = blob(c.clone().add(V(s * 0.029, -0.002, 0)), 0.0045, 0.029, 0.022, { seg: 14, power: 3.4 });
    moving.add('headHard', paint(plate, 0x1b2b20, 0.52, 0.1));
    const ring = span(0, Math.PI * 2, 22).slice(0, -1).map((a) => V(c.x - s * 0.0165, c.y + Math.sin(a) * 0.0385, c.z + Math.cos(a) * 0.029));
    moving.add('headSoft', paint(tube(ring, 0.0132, { radial: 8, closed: true, segments: 26 }), 0x121213, 0.56));
    // The stirrup: a slim dark fork from the band down to a pivot on each side of the cup.
    const apex = V(c.x + s * 0.002, c.y + 0.064, c.z + 0.002);
    for (const dz of [-1, 1]) {
      moving.add('headHard', paint(tube([
        apex, V(c.x + s * 0.017, c.y + 0.049, c.z + dz * 0.021), V(c.x + s * 0.02, c.y + 0.022, c.z + dz * 0.037), V(c.x + s * 0.016, c.y + 0.001, c.z + dz * 0.038),
      ], 0.0027, { radial: 5, segments: 12 }), metal, 0.42, 0.85));
      moving.add('headHard', paint(blob(V(c.x + s * 0.0165, c.y, c.z + dz * 0.0372), 0.0048, 0.0048, 0.0042, { seg: 7 }), 0x4a4d51, 0.4, 0.85));
    }
    moving.add('headHard', paint(blob(apex, 0.007, 0.009, 0.011, { seg: 8, power: 2.8 }), black, 0.4, 0.5));
  }
  // One band, from stirrup to stirrup, resting on the hair: padded and broad across the crown, slim at the ends.
  const rise = (a) => V(Math.sin(a), Math.cos(a), -0.085).normalize();
  const apexOf = (s) => { const c = cupAt(s); return V(c.x + s * 0.002, c.y + 0.064, c.z + 0.002); };
  const path = [apexOf(-1)];
  for (let i = 0; i <= 10; i++) {
    const a = lerp(-0.98, 0.98, i / 10);
    const pad = 0.0052 + 0.0012 * Math.cos((a / 0.98) * Math.PI * 0.5);
    path.push(onSurface(hairSDF, rise(a), pad).add(HEAD));
  }
  path.push(apexOf(1));
  const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');
  const padded = (t) => smooth(0.1, 0.26, t) * (1 - smooth(0.74, 0.9, t));
  // The section's first axis runs fore and aft (the band's width), the second is its thickness.
  moving.add('headSoft', paint(sweep((t) => curve.getPointAt(t), (t) => ellipseSection(lerp(0.0078, 0.0158, padded(t)), lerp(0.0028, 0.0062, padded(t)), 12),
    span(0, 1, 36), { hint: V(0, 0, 1) }), 0x121213, 0.5));
  // A stitched seam along the middle of the pad.
  const stitch = span(0.2, 0.8, 18).map((t) => {
    const p = curve.getPointAt(t);
    return p.clone().addScaledVector(p.clone().sub(HEAD).normalize(), 0.0062);
  });
  moving.add('headSoft', paint(tube(stitch, 0.0009, { radial: 4, segments: 24 }), 0x34322c, 0.7));

  // Boom microphone on the port cup, and the lead out of the starboard cup that runs under the collar.
  moving.add('headHard', paint(tube([
    V(HEAD.x + 0.118, HEAD.y - 0.032, HEAD.z + 0.004), V(HEAD.x + 0.108, HEAD.y - 0.075, HEAD.z + 0.062),
    V(HEAD.x + 0.068, HEAD.y - 0.079, HEAD.z + 0.112), V(HEAD.x + 0.016, HEAD.y - 0.065, HEAD.z + 0.122),
  ], 0.0032, { radial: 6, segments: 16 }), black, 0.42, 0.5));
  moving.add('headSoft', paint(blob(V(HEAD.x + 0.006, HEAD.y - 0.064, HEAD.z + 0.12), 0.019, 0.0122, 0.0122, { seg: 12 }), 0x0f0f10, 0.9));
}

// ---------------------------------------------------------------- body

//             y:   cz     half-w  front  back
const TORSO = [
  [-0.52, 0.170, 0.160, 0.105, 0.115], [-0.42, 0.168, 0.164, 0.108, 0.112], [-0.30, 0.172, 0.152, 0.105, 0.102],
  [-0.16, 0.190, 0.174, 0.120, 0.114], [-0.05, 0.215, 0.202, 0.128, 0.126], [0.035, 0.230, 0.218, 0.118, 0.118],
  [0.085, 0.240, 0.192, 0.098, 0.104], [0.118, 0.248, 0.142, 0.078, 0.086], [0.142, 0.254, 0.084, 0.064, 0.066],
  [0.165, 0.258, 0.050, 0.048, 0.050],
];
const col = (i) => curve1D(TORSO.map((r) => [r[0], r[i]]));
const T = { cz: col(1), hw: col(2), front: col(3), back: col(4) };

// Creases in the jacket as short ridges: [y0, a0, y1, a1, half-width in metres, height in metres]. Angles are
// turns of pi: 1 is the starboard side, 1.5 the middle of the back, 2 the port side. A seated man leaning to a yoke:
// tension lines running from each armpit down to the spine, a pinch across the shoulder blades and a roll of slack
// above the harness.
const CREASES = [
  [-0.012, 1.1, -0.085, 1.36, 0.011, 0.0062], [-0.045, 1.06, -0.155, 1.33, 0.013, 0.0052], [0.018, 1.13, -0.012, 1.39, 0.008, 0.0042],
  [-0.012, 1.9, -0.095, 1.65, 0.012, 0.0058], [-0.056, 1.95, -0.17, 1.7, 0.012, 0.0046], [0.02, 1.86, -0.004, 1.62, 0.008, 0.0038],
  [0.052, 1.16, 0.066, 1.37, 0.007, 0.0036], [0.062, 1.64, 0.046, 1.86, 0.007, 0.0034],
  [-0.075, 1.38, -0.092, 1.62, 0.014, 0.0036], [-0.13, 1.42, -0.118, 1.66, 0.012, 0.0042],
  [-0.1, 1.03, -0.07, 0.8, 0.013, 0.0048], [-0.165, 1.12, -0.19, 1.42, 0.016, 0.0055],
  [0.03, 1.02, -0.03, 1.12, 0.007, 0.0048], [0.09, 1.2, 0.062, 1.08, 0.006, 0.0032],
  [-0.22, 1.55, -0.31, 1.62, 0.015, 0.004],
];

function creaseAt(y, a) {
  let sum = 0;
  const arc = 0.175; // metres per radian round the back
  for (const [y0, a0, y1, a1, w, h] of CREASES) {
    const ax = a0 * Math.PI * arc, bx = a1 * Math.PI * arc;
    const ex = bx - ax, ey = y1 - y0;
    let px = a * arc - ax;
    const period = Math.PI * 2 * arc;
    if (px > period / 2) px -= period; if (px < -period / 2) px += period;
    const py = y - y0;
    const t = clamp((px * ex + py * ey) / (ex * ex + ey * ey), 0, 1);
    let dx = px - ex * t, dy = py - ey * t;
    // Signed across the crease: one side of a fold is steeper than the other.
    const sign = ex * dy - ey * dx > 0 ? 1 : -1;
    const d = Math.hypot(dx, dy) * (sign > 0 ? 1.35 : 0.82);
    if (d > w * 3.4) continue;
    const ends = Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * t)), 0.6);
    const wiggle = 1 + 0.18 * Math.sin(t * 9 + y0 * 60);
    sum += h * ends * wiggle * (Math.exp(-((d / w) ** 2)) - (sign > 0 ? 0.55 : 0.2) * Math.exp(-(((d - w * 1.65) / w) ** 2)));
  }
  return sum;
}

function torsoPoint(y, a, lift = 0) {
  const e = 2 / 2.5;
  const c = Math.cos(a), s = Math.sin(a);
  const cx = Math.sign(c) * Math.pow(Math.abs(c), e), cz = Math.sign(s) * Math.pow(Math.abs(s), e);
  const band = (lo, hi) => smooth(lo - 0.05, lo, y) * (1 - smooth(hi, hi + 0.05, y));
  let r = 0.006 * Math.sin(y * 88 + 2.6 * Math.sin(a * 2.0 + y * 9)) * band(-0.42, -0.3);
  const turn = a < 0 ? a + Math.PI * 2 : a;
  r += creaseAt(y, turn < Math.PI * 0.4 ? turn + Math.PI * 2 : turn);
  // Soft unevenness: cloth is never a clean surface.
  r += 0.0016 * Math.sin(a * 9 + y * 41 + 2 * Math.sin(y * 27)) * Math.sin(y * 57 - a * 4);
  const back = s < 0 ? 1 : 0;
  // The centre-back seam and the yoke seam, pressed into the cloth.
  r -= back * 0.0018 * Math.exp(-(((a - Math.PI * 1.5) / 0.03) ** 2)) * (y < 0.02 ? 1 : 0);
  r += back * 0.003 * Math.exp(-(((y - 0.014) / 0.007) ** 2));
  r -= back * 0.0026 * Math.exp(-(((y - 0.002) / 0.0055) ** 2));
  r += lift;
  // The round of the shoulders, so the sleeves grow out of the body.
  const shoulder = 0.024 * Math.exp(-(((y - 0.018) / 0.048) ** 2)) * Math.pow(Math.abs(c), 5);
  const hw = T.hw(y) + r + shoulder;
  const d = (s > 0 ? T.front(y) : T.back(y)) + r;
  return V(X + hw * cx, y, T.cz(y) + d * cz);
}

const cloth = (base, p, shade = 1) => {
  const c = new THREE.Color(base);
  const wear = Math.sin(p.x * 61 + Math.sin(p.y * 37) * 2) * Math.sin(p.y * 49 + p.z * 53) + 0.6 * Math.sin(p.x * 23 - p.z * 31 + p.y * 17);
  return c.multiplyScalar((0.96 + 0.065 * wear) * shade);
};

/** A sleeve or trouser leg along a path, with radius keys, compression folds at `bend` and slack along its length. */
function limb(points, radii, { bend = 0.5, crease = 0.0055, segs = 36, radial = 16, colour = null } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const radius = curve1D(radii);
  const frames = curve.computeFrenetFrames(segs, false);
  const rings = [], centres = [], shade = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const c = curve.getPointAt(t);
    const ring = [];
    for (let k = 0; k < radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const skew = t + 0.028 * Math.sin(a * 2 + t * 7) + 0.014 * Math.sin(a * 5 + 1.7);
      let fold = 0;
      // Folds at the elbow: uneven rolls, deeper on one side of the arm.
      for (const [off, depth, w, phase] of [[-0.085, 0.8, 0.019, 0.4], [-0.034, 1.25, 0.016, 2.1], [0.018, 1.0, 0.014, 3.9], [0.07, 0.7, 0.02, 5.2]]) {
        const u = (skew - bend - off) / w;
        fold += crease * depth * (Math.exp(-u * u) - 0.5 * Math.exp(-((u - 1.6) ** 2))) * (0.42 + 0.58 * Math.max(0, Math.cos(a - phase)));
      }
      // Slack above the cuff and long drapes on the upper arm.
      fold += 0.003 * Math.exp(-(((skew - 0.84) / 0.025) ** 2)) - 0.0024 * Math.exp(-(((skew - 0.875) / 0.014) ** 2));
      fold += 0.0026 * Math.sin(a * 3 + t * 19) * Math.sin(t * 11 + 1) * smooth(0.05, 0.2, t) * (1 - smooth(0.8, 0.9, t));
      // The underarm seam and the sleeve seam.
      fold -= 0.0016 * Math.exp(-(((Math.cos(a - 0.9) - 1) / 0.006) ** 2));
      const r = radius(t) + fold;
      ring.push(c.clone().addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r));
      shade.push(clamp(1 + fold * 26, 0.78, 1.14));
    }
    rings.push(ring);
    centres.push(c);
  }
  const body = ringSurface(rings, { closed: true, outward: (p, i) => p.clone().sub(centres[i]) });
  const ends = [cap(rings[0], curve.getTangentAt(0).negate()), cap(rings[segs], curve.getTangentAt(1))];
  if (!colour) return merge([body, ...ends]);
  return [paint(body, (p, i) => colour(p, shade[i]), 0.78, 0), ...ends.map((g) => paint(g, (p) => colour(p, 0.8), 0.78, 0))];
}

/**
 * A gloved hand wrapped round a grip: `axis` runs along the grip (little finger toward -axis), `back` points from
 * the grip to the back of the hand and the fingers curl on from there. One seamless surface with the grip's own
 * shape pressed into it, so no joint can show.
 */
function gloveHand(centre, axis, back, R, wrist, { start = 0.35, cell = 0.0033, grip = true } = {}) {
  const A = axis.clone().normalize();
  const B = back.clone().addScaledVector(A, -back.dot(A)).normalize();
  const W = V().crossVectors(A, B).normalize();
  const dir = (a) => B.clone().multiplyScalar(Math.cos(a)).addScaledVector(W, Math.sin(a));
  const at = (a, h, rad) => centre.clone().addScaledVector(A, h).addScaledVector(dir(a), rad);
  const arr = (v) => [v.x, v.y, v.z];
  const heights = [0.0305, 0.0095, -0.0118, -0.0318];
  const lengths = [0.094, 0.103, 0.096, 0.079];
  const fingers = [], palms = [];
  let knuckles = V();
  for (let i = 0; i < 4; i++) {
    const h = heights[i];
    const sweepA = lengths[i] / (R + 0.011);
    const rad = [0.0138, 0.0114, 0.0102, 0.0096, 0.0092];
    const pts = [0, 0.24, 0.52, 0.79, 1].map((f, k) => at(start + f * sweepA, h * (1 - k * 0.035), R + rad[k]));
    const thick = i === 3 ? 0.9 : 1;
    fingers.push(chain(pts.map(arr), [0.0112, 0.0099, 0.0094, 0.0086, 0.0082].map((r) => r * thick), 0.0026));
    palms.push(capsule(arr(wrist.clone().addScaledVector(A, h * 0.35)), arr(pts[0].clone().addScaledVector(B, -0.0015)), 0.0205, 0.0118 * thick));
    knuckles.add(pts[0]);
  }
  knuckles.multiplyScalar(0.25);
  const reachA = Math.min(1, 0.032 / (R + 0.011));
  const thumb = chain([
    wrist.clone().lerp(at(0, 0, R + 0.022), 0.32).addScaledVector(A, 0.022),
    at(-0.35 * reachA, 0.047, R + 0.018), at(-1.3 * reachA, 0.049, R + 0.0128), at(-2.2 * reachA, 0.044, R + 0.0106),
  ].map(arr), [0.0188, 0.0128, 0.0107, 0.0091], 0.006);
  const forearm = wrist.clone().addScaledVector(knuckles.clone().sub(wrist).normalize(), -0.035);
  const wristPart = capsule(arr(forearm), arr(wrist.clone().lerp(knuckles, 0.18)), 0.0265, 0.024);
  const web = capsule(arr(wrist.clone().lerp(at(start, 0.03, R + 0.014), 0.6)), arr(at(-0.45 * reachA, 0.044, R + 0.016)), 0.0105, 0.009);
  const f = (x, y, z) => {
    let palm = wristPart(x, y, z);
    for (const p of palms) palm = smin(palm, p(x, y, z), 0.008);
    palm = smin(palm, thumb(x, y, z), 0.007);
    palm = smin(palm, web(x, y, z), 0.008);
    // Fingers join the palm softly but keep their creases between one another.
    let fist = fingers[0](x, y, z);
    for (let i = 1; i < 4; i++) fist = smin(fist, fingers[i](x, y, z), 0.0012);
    let d = smin(palm, fist, 0.0062) - 0.0006;
    if (grip) {
      const px = x - centre.x, py = y - centre.y, pz = z - centre.z;
      const along = px * A.x + py * A.y + pz * A.z;
      const off = Math.hypot(px - A.x * along, py - A.y * along, pz - A.z * along);
      d = smax(d, -Math.max(off - (R - 0.0004), Math.abs(along) - 0.075), 0.0016);
    }
    return d;
  };
  const box = new THREE.Box3().setFromPoints([at(start, 0.05, R + 0.03), at(-2.2 * reachA, 0.055, R + 0.025), forearm, wrist, at(start + 1.5, -0.045, R + 0.025),
    at(start + 3.0, -0.045, R + 0.025), at(start + 3.0, 0.045, R + 0.025), at(0, -0.045, R + 0.03)]).expandByScalar(0.016);
  const geo = surfaceNets(f, [box.min.x, box.min.y, box.min.z], [box.max.x, box.max.y, box.max.z], cell);
  const leather = new THREE.Color(GLOVE);
  /** How deep in the folds across a finger's joints a point of the glove lies, 0..1. */
  const jointCrease = (p) => {
    const rel = p.clone().sub(centre);
    const along = rel.dot(A);
    const angle = Math.atan2(rel.dot(W), rel.dot(B));
    let deep = 0;
    for (let i = 0; i < 4; i++) {
      const near = Math.exp(-(((along - heights[i]) / 0.0098) ** 4));
      if (near < 0.02) continue;
      const sweepA = lengths[i] / (R + 0.011);
      for (const [at01, weight] of [[0.02, 0.55], [0.5, 1], [0.78, 0.8]]) {
        // Each fold wanders a little across its finger.
        const arc = (angle - start - at01 * sweepA) * (R + 0.012) + 0.0017 * Math.sin((along - heights[i]) * 520 + i * 2.1);
        deep = Math.max(deep, near * weight * Math.max(Math.exp(-((arc / 0.0021) ** 2)), 0.6 * Math.exp(-(((arc - 0.0058) / 0.0015) ** 2))));
      }
    }
    return deep;
  };
  paint(geo, (p) => {
    // Rubbed paler over the knuckles and the tops of the fingers, dark in the folds across their joints.
    const k = Math.exp(-p.distanceToSquared(knuckles) / (0.03 * 0.03));
    const worn = 0.5 + 0.5 * Math.sin(p.x * 211 + Math.sin(p.z * 157) * 2.1) * Math.sin(p.y * 173 + p.x * 91);
    return leather.clone().multiplyScalar((0.82 + 0.34 * k + 0.22 * worn * (0.4 + k) + 0.07 * wave(p.x * 0.5, p.y * 0.5, p.z * 0.5))
      * (1 - (grip ? 0.62 : 0.3) * jointCrease(p)));
  }, 0.52, 0);
  /** A raised seam stitched in pale thread, laid on the glove's own surface. */
  const seam = (pts) => {
    const laid = pts.map((p) => {
      const q = p.clone();
      for (let i = 0; i < 6; i++) {
        const e = 0.001;
        const n = V(f(q.x + e, q.y, q.z) - f(q.x - e, q.y, q.z), f(q.x, q.y + e, q.z) - f(q.x, q.y - e, q.z), f(q.x, q.y, q.z + e) - f(q.x, q.y, q.z - e)).normalize();
        q.addScaledVector(n, -(f(q.x, q.y, q.z) - 0.0003));
      }
      return q;
    });
    return paint(tube(laid, 0.00085, { radial: 4, segments: pts.length * 3 }), (p) => new THREE.Color(0x8d6a43).multiplyScalar(Math.sin((p.x + p.y * 1.3 + p.z * 0.7) * 1500) > -0.35 ? 1 : 0.35), 0.75, 0);
  };
  const stitches = [];
  if (grip) {
    for (let i = 0; i < 4; i++) {
      const sweepA = lengths[i] / (R + 0.011);
      stitches.push(seam(span(0.06, 0.9, 9).map((t) => at(start + t * sweepA, heights[i] * (1 - t * 0.14) + 0.0058, R + 0.021))));
    }
    // The three lines of stitching down the back of the hand.
    for (const h of [0.0195, -0.001, -0.021]) {
      const knuckle = at(start + 0.1, h, R + 0.03);
      stitches.push(seam(span(0.18, 0.86, 7).map((t) => wrist.clone().addScaledVector(A, h * 0.4).lerp(knuckle, t).addScaledVector(B, 0.014))));
    }
  }
  return merge([geo, ...stitches]);
}

/** The glove's gauntlet: a short flared leather cuff over the end of the sleeve, with its strap. */
function gauntlet(from, to, r0, r1) {
  const axis = to.clone().sub(from);
  const L = axis.length();
  axis.normalize();
  const ref = Math.abs(axis.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  const u = V().crossVectors(axis, ref).normalize(), v = V().crossVectors(axis, u);
  const rings = [[-0.02, r0 - 0.004], [0, r0], [0.02, r0 + 0.0022], [0.1, r0 + 0.001], [0.5, lerp(r0, r1, 0.45) - 0.0015], [0.86, r1 + 0.0012], [1, r1 - 0.002]]
    .map(([t, r]) => span(0, Math.PI * 2, 20).slice(0, -1).map((a) => from.clone().addScaledVector(axis, t * L)
      .addScaledVector(u, Math.cos(a) * r * (1 + 0.03 * Math.sin(a * 5 + t * 9))).addScaledVector(v, Math.sin(a) * r * 0.9)));
  const centres = rings.map((ring) => ring.reduce((s, p) => s.add(p), V()).divideScalar(ring.length));
  const shell = ringSurface(rings, { closed: true, outward: (p, i) => p.clone().sub(centres[i]) });
  const strap = span(0, Math.PI * 2, 20).slice(0, -1).map((a) => from.clone().addScaledVector(axis, L * 0.62)
    .addScaledVector(u, Math.cos(a) * (lerp(r0, r1, 0.62) + 0.0006)).addScaledVector(v, Math.sin(a) * (lerp(r0, r1, 0.62) + 0.0006) * 0.9));
  return [
    paint(shell, (p) => new THREE.Color(GLOVE).multiplyScalar(0.86 + 0.1 * wave(p.x, p.y, p.z)), 0.55, 0),
    paint(tube(strap, 0.0038, { radial: 5, closed: true, segments: 28 }), 0x24150c, 0.5, 0),
  ];
}

/**
 * A fold-down corduroy collar: it stands off the back of the neck, turns over and lies on the shoulders, running
 * down to two points at the throat. Its outer edge is built on the torso itself, so it can never float or sink.
 */
function buildCollar(bins) {
  const OPEN = 0.44;
  const angles = span(Math.PI / 2 + OPEN, Math.PI * 2.5 - OPEN, 60);
  const profile = (a) => {
    const front = Math.max(0, Math.sin(a));
    const end = smooth(0, 0.42, Math.min(a - angles[0], angles[angles.length - 1] - a));
    // Points at the throat reach further down the chest than the roll behind.
    const tip = front * Math.exp(-(((Math.min(a - angles[0], angles[angles.length - 1] - a) - 0.12) / 0.22) ** 2));
    const outer = 0.1375 - 0.03 * Math.pow(front, 1.4) - 0.024 * tip;
    const crest = 0.172 - 0.032 * front;
    const on = (t, lift) => torsoPoint(lerp(outer, 0.15, t), a, 0.0036 + lift * (0.4 + 0.6 * end));
    const ring = (y, r) => V(X + Math.cos(a) * r, y, 0.259 + Math.sin(a) * r * 1.03);
    return [
      on(0, -0.003), on(0, 0.003), on(0.08, 0.0068), on(0.42, 0.0082), on(0.8, 0.0092),
      ring(lerp(0.155, crest - 0.003, end), 0.072), ring(lerp(0.157, crest + 0.002, end), 0.066), ring(lerp(0.155, crest - 0.004, end), 0.0608), ring(0.142, 0.0575),
    ];
  };
  const columns = angles.map(profile);
  const rings = columns[0].map((_, r) => columns.map((c) => c[r]));
  const collar = ringSurface(rings, { outward: (p) => V(p.x - X, p.y - 0.07, p.z - 0.256) });
  bins.add('pilotSoft', paint(collar, (p) => cloth(CORD, p, 1.02), KIND.cord));
  // The stitched edge of the collar.
  const edge = angles.map((a, i) => columns[i][1].clone().add(V(Math.cos(a) * 0.0008, 0.0006, Math.sin(a) * 0.0008)));
  bins.add('pilotSoft', paint(tube(edge, 0.0021, { radial: 5, segments: 90 }), 0x2a1d12, 0.7));
  // The ribbed neck of a wool jersey inside it.
  const rib = (dy, r) => span(0, Math.PI * 2, 40).slice(0, -1).map((a) => V(X + Math.cos(a) * r, 0.1555 + dy - 0.011 * Math.max(0, Math.sin(a)), 0.259 + Math.sin(a) * r * 1.02));
  const roll = [rib(-0.02, 0.057), rib(0.001, 0.0602), rib(0.016, 0.0592), rib(0.0228, 0.0545), rib(0.021, 0.0492)];
  bins.add('pilotSoft', paint(ringSurface(roll, { closed: true, outward: (p) => V(p.x - X, p.y - 0.145, p.z - 0.259) }), (p) => cloth(KNIT, p), KIND.knit));
}

export function buildPilot(bins, moving) {
  const torso = surface((y, a) => torsoPoint(y, a), [...span(-0.52, -0.2, 14), ...span(-0.2, 0.163, 46).slice(1)], span(0, Math.PI * 2, 68),
    { outward: (p) => V(p.x - X, 0, p.z - T.cz(p.y)) });
  bins.add('pilotSoft', paint(torso, (p) => {
    if (p.y < -0.42) return new THREE.Color(JACKET_DARK);
    // Creases hold shadow in their troughs and catch the light along their crests.
    const a = Math.atan2(p.z - T.cz(p.y), p.x - X);
    const turn = a < 0 ? a + Math.PI * 2 : a;
    return cloth(JACKET, p, clamp(1 + creaseAt(p.y, turn < Math.PI * 0.4 ? turn + Math.PI * 2 : turn) * 48, 0.68, 1.26));
  }, 0.8));
  // Topstitching: the yoke across the back, the back seam, and the seams over the shoulders.
  const stitched = (pts, r = 0.0016) => bins.add('pilotSoft', paint(tube(pts, r, { radial: 4, segments: pts.length * 2 }), 0x4a4736, 0.7));
  const welt = (pts, r = 0.002) => bins.add('pilotSoft', paint(tube(pts, r, { radial: 5, segments: pts.length * 2 }), JACKET_DARK, 0.7));
  stitched(span(0.06, 0.94, 26).map((f) => torsoPoint(0.0165 + 0.04 * Math.pow(Math.abs(f - 0.5) * 2, 2), Math.PI * (1 + f), 0.0021)), 0.00075);
  welt(span(0.06, 0.94, 26).map((f) => torsoPoint(0.001 + 0.04 * Math.pow(Math.abs(f - 0.5) * 2, 2), Math.PI * (1 + f), 0.0012)), 0.0017);
  welt(span(-0.4, 0.0, 14).map((y) => torsoPoint(y, Math.PI * 1.5, 0.001)), 0.0014);
  for (const a of [Math.PI * 1.04, Math.PI * 1.96]) {
    welt(span(0.04, 0.13, 8).map((y) => torsoPoint(y, a + (a < Math.PI * 1.5 ? 1 : -1) * (y - 0.04) * 1.2, 0.0018)), 0.0021);
    stitched(span(0.04, 0.13, 8).map((y) => torsoPoint(y, a + (a < Math.PI * 1.5 ? 1 : -1) * ((y - 0.04) * 1.2 + 0.045), 0.0022)), 0.00075);
  }
  // Ribbed waistband.
  bins.add('pilotSoft', paint(tube(span(0, Math.PI * 2, 28).slice(0, -1).map((a) => torsoPoint(-0.415, a, 0.004)), 0.019, { radial: 7, closed: true, segments: 44 }), JACKET_DARK, KIND.knit));
  buildCollar(bins);

  // Arms. The starboard hand is on the yoke; the port hand rests on the thigh.
  const sleeveCloth = (p, shade) => cloth(JACKET, p, shade);
  const sleeve = [[0, 0.048], [0.12, 0.063], [0.42, 0.049], [0.56, 0.05], [0.8, 0.041], [0.93, 0.0335], [0.95, 0.0385], [1, 0.0362]];
  bins.add('pilotSoft', ...limb([V(0.228, 0.03, 0.245), V(0.128, -0.03, 0.272), V(0.082, -0.158, 0.385), V(0.118, -0.14, 0.535), V(0.16, -0.101, 0.708)], sleeve, { bend: 0.47, crease: 0.0062, segs: 56, radial: 24, colour: sleeveCloth }));
  bins.add('pilotSoft', ...limb([V(0.452, 0.03, 0.245), V(0.552, -0.04, 0.262), V(0.6, -0.21, 0.33), V(0.558, -0.31, 0.42), V(0.488, -0.377, 0.505)], sleeve, { bend: 0.48, crease: 0.0055, segs: 30, radial: 14, colour: sleeveCloth }));
  // Legs and boots, down in the footwell.
  for (const s of [-1, 1]) {
    bins.add('pilotSoft', paint(limb([V(X + s * 0.085, -0.485, 0.17), V(X + s * 0.12, -0.492, 0.4), V(X + s * 0.155, -0.47, 0.6), V(X + s * 0.14, -0.64, 0.76), V(X + s * 0.12, -0.83, 0.92)],
      [[0, 0.088], [0.35, 0.072], [0.55, 0.058], [0.75, 0.054], [1, 0.046]], { bend: 0.56, crease: 0.0045, segs: 20, radial: 10 }), TROUSER, 0.86));
    bins.add('pilotSoft', paint(blob(V(X + s * 0.12, -0.87, 0.98), 0.058, 0.052, 0.13, { seg: 14, power: 2.6 }), BOOT, 0.5));
  }
  bins.add('pilotSoft', paint(blob(V(X, -0.49, 0.165), 0.165, 0.085, 0.125, { seg: 16, power: 2.6 }), TROUSER, 0.86));

  // Shoulder harness webbing and its buckles.
  for (const s of [-1, 1]) {
    const path = [
      torsoPoint(-0.3, Math.PI * 1.5 + s * 0.22, 0.016), torsoPoint(-0.14, Math.PI * 1.5 + s * 0.36, 0.012),
      torsoPoint(0.02, Math.PI * 1.5 + s * 0.54, 0.01), torsoPoint(0.088, Math.PI * 1.5 + s * 0.74, 0.011),
      torsoPoint(0.108, Math.PI * 0.5 - s * 0.8, 0.012), torsoPoint(0.03, Math.PI * 0.5 - s * 0.9, 0.012),
      torsoPoint(-0.17, Math.PI * 0.5 - s * 1.3, 0.012),
    ];
    const c = new THREE.CatmullRomCurve3(path, false, 'centripetal');
    const outwardAt = (t) => { const q = c.getPointAt(t); return V(q.x - X, (q.y - (-0.02)) * 0.9, q.z - T.cz(clamp(q.y, -0.5, 0.15))).normalize(); };
    bins.add('pilotSoft', paint(sweep((t) => c.getPointAt(t), () => ellipseSection(0.0205, 0.0032, 8), span(0, 1, 30), {
      hint: (t) => V().crossVectors(c.getTangentAt(t), outwardAt(t)).normalize(),
    }), WEB, 0.7));
    const b = torsoPoint(-0.085, Math.PI * 1.5 + s * 0.42, 0.018);
    bins.add('hardInt', paint(blob(b, 0.024, 0.016, 0.0065, { seg: 12, power: 4 }), 0x6f716e, 0.42, 0.9));
  }
  // Headset lead running down to the intercom jack. It leaves the ear cup with the head and passes under the
  // collar: both halves end inside the shoulder, so a glance out of the window never pulls it apart.
  const tuck = V(X - 0.09, 0.112, 0.218);
  moving.add('headHard', paint(tube([V(X - 0.104, 0.226, 0.268), V(X - 0.112, 0.176, 0.228), tuck], 0.003, { radial: 5, segments: 8 }), 0x0c0c0d, 0.55, 0.2));
  bins.add('hardInt', paint(tube([tuck, V(X - 0.15, 0.092, 0.118), V(X - 0.2, -0.03, 0.082), V(X - 0.245, -0.2, 0.1), V(X - 0.22, -0.36, 0.3)], 0.003, { radial: 5, segments: 28 }), 0x0c0c0d, 0.55, 0.2));

  // Gloved hands, each with its gauntlet closed over the sleeve.
  const gripLocal = V(-0.1545, 0.047, 0);
  const grip = YOKE_PIVOT.clone().add(gripLocal);
  const wrist = V(0.158, -0.101, 0.712);
  // The back of the hand is turned a little inboard, so that from the seat behind all four fingers are seen
  // curling round the grip, and not just the flat back of a glove.
  moving.add('handSoft', gloveHand(grip, V(0.03, 1, 0), V(0.34, 0, -0.94), 0.019, wrist, { cell: 0.0031 }));
  moving.add('handSoft', ...gauntlet(V(0.1485, -0.1105, 0.668), V(0.1592, -0.1008, 0.722), 0.0432, 0.0285));
  const thighAxis = V(0.12, 0.03, 0.99).normalize();
  const thighCentre = V(X + 0.135, -0.478, 0.55);
  const portWrist = V(0.486, -0.385, 0.513);
  bins.add('pilotSoft', gloveHand(thighCentre, thighAxis, V(0.15, 1, 0), 0.062, portWrist, { start: 0.12, cell: 0.0084, grip: false }));
  bins.add('pilotSoft', ...gauntlet(V(0.502, -0.364, 0.488), portWrist.clone().add(V(-0.002, -0.004, 0.008)), 0.0425, 0.029));

  buildHead(moving);
}
