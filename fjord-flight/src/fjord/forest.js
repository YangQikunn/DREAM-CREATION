// The forest: spruce, birch, pine and the scrub between them, grown once, drawn instanced from each chunk's
// list. Three shapes share each list: sprays of needles and leaf cards near the plane, ragged closed crowns at
// middle distance, and a few triangles far off. Every tree is turned, leant and proportioned its own way, and
// whole stands share a shade of green. Each tree takes the cliffs' shadow from its own baked horizon angle.
// Leaf textures are painted on a canvas at load. Geometry and shading ideas adapted from the world-taste kit.
import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, vec4, float, attribute, texture, uv, normalize, mix, smoothstep, sin, cos, fract, max, fwidth,
  abs, positionWorld, cameraPosition, dot, pow, normalGeometry, positionGeometry, transformNormalToView, dFdx, dFdy,
  length, log2, varying, uniformArray, step, sign,
} from 'three/tsl';
import { ThinMaterial } from '../lib/shading.js';
import { Rng, lin } from '../lib/core.js';
import { cliffShade, valleyHaze, MatteMaterial } from './rock-material.js';

// Muted greens: in a low warm sun anything yellower than this turns to mustard.
const SPECIES = [
  { name: 'spruce', kind: 'conifer', crown: 0.95, radius: 0.22, leaf: 0x2d4026, alt: 0x4b5a2f, bark: 0x453a30 },
  { name: 'birch', kind: 'broadleaf', crown: 0.8, radius: 0.31, leaf: 0x3a4a22, alt: 0x626a30, bark: 0x928e82 },
  { name: 'pine', kind: 'pine', crown: 0.6, radius: 0.27, leaf: 0x2e3f29, alt: 0x4c5636, bark: 0x654a37 },
  { name: 'scrub', kind: 'scrub', crown: 1.0, radius: 0.55, leaf: 0x343f1f, alt: 0x63602f, bark: 0x3d352a },
];

function leafTexture(kind, seed) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const rng = new Rng(seed);
  if (kind === 'bough') {
    // One spruce bough seen from above: a stem from the top edge to the bottom, side twigs raking outward and
    // down, all of them furred with needles, ragged and open toward the tip.
    const twig = (x0, y0, x1, y1, len, width) => {
      x.lineWidth = width;
      x.strokeStyle = 'rgb(70,70,70)';
      x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2.6);
      const a = Math.atan2(y1 - y0, x1 - x0);
      for (let i = 0; i <= n; i++) {
        const f = i / Math.max(1, n);
        const px = x0 + (x1 - x0) * f, py = y0 + (y1 - y0) * f;
        for (const sgn of [-1, 1]) {
          const b = a + sgn * (0.7 + rng.next() * 0.6), l = len * (0.55 + rng.next() * 0.65) * (1 - f * 0.35);
          const v = 90 + rng.next() * 140;
          x.strokeStyle = `rgb(${v},${v},${v})`;
          x.lineWidth = 1.8 + rng.next();
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); x.stroke();
        }
      }
    };
    twig(size / 2, 0, size / 2 + (rng.next() - 0.5) * 14, size * 0.96, size * 0.058, 4);
    for (let i = 0; i < 12; i++) {
      const y = size * (0.03 + i * 0.072 + rng.next() * 0.03);
      for (const sgn of [-1, 1]) {
        if (rng.next() < 0.1) continue;
        const reach = size * 0.47 * (1 - (y / size) ** 1.6) * (0.62 + rng.next() * 0.45) + size * 0.05;
        twig(size / 2, y, size / 2 + sgn * reach, y + reach * (0.38 + rng.next() * 0.5), size * 0.045, 2.2);
      }
    }
  } else if (kind === 'conifer') {
    // A drooping spray: twigs with needles both sides, fanned.
    for (let t = 0; t < 13; t++) {
      const ox = size * (0.18 + rng.next() * 0.64), oy = size * (0.05 + rng.next() * 0.3);
      const ang = Math.PI / 2 + (rng.next() - 0.5) * 1.3, len = size * (0.34 + rng.next() * 0.4);
      for (let i = 0; i < 54; i++) {
        const f = i / 54, px = ox + Math.cos(ang) * len * f, py = oy + Math.sin(ang) * len * f;
        for (const s of [-1, 1]) {
          const a = ang + s * (0.9 + rng.next() * 0.4), l = size * 0.066 * (1 - f * 0.5);
          const v = 80 + rng.next() * 140;
          x.strokeStyle = `rgb(${v},${v},${v})`;
          x.lineWidth = 2.5;
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
        }
      }
    }
  } else {
    // A spray of small leaves in a few uneven clumps, so its outline is torn, darker toward the middle.
    const clumps = Array.from({ length: 7 }, (_, i) => {
      const a = i * 0.9 + rng.next() * 0.8, r = i === 0 ? 0 : size * (0.17 + rng.next() * 0.13);
      return [size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r * 0.9, size * (0.12 + rng.next() * 0.1)];
    });
    // Twigs first, then many small leaves along and about them: from close by it is leaves and gaps, never
    // one flat shape.
    x.strokeStyle = 'rgb(60,60,60)';
    x.lineWidth = 1.6;
    for (const [cx, cy] of clumps) {
      x.beginPath(); x.moveTo(size / 2, size * 0.54); x.quadraticCurveTo((size / 2 + cx) / 2 + 8, (size / 2 + cy) / 2 - 6, cx, cy); x.stroke();
    }
    for (let i = 0; i < 560; i++) {
      const [cx, cy, spread] = clumps[i % clumps.length];
      const r = Math.sqrt(rng.next()) * spread;
      const a = rng.next() * Math.PI * 2;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      const out = Math.hypot(px - size / 2, py - size / 2) / (size * 0.45);
      const v = Math.round(62 + out * 96 + rng.next() * 110);
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.save(); x.translate(px, py); x.rotate(rng.next() * Math.PI * 2);
      x.beginPath(); x.ellipse(0, 0, size * 0.027, size * 0.0155, 0, 0, Math.PI * 2); x.fill();
      x.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  return tex;
}

// ------------------------------------------------------------------------------------------ geometry
// aCrown: xyz = centre the crown is shaded around, w = height within the crown (negative: bark).
class Geo {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.crown = []; this.idx = []; this.n = 0; }
  vert(p, n, u, v, c) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v);
    this.crown.push(c[0], c[1], c[2], c[3]);
    return this.n++;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aCrown', new THREE.Float32BufferAttribute(this.crown, 4));
    g.setIndex(this.idx);
    return g;
  }
}
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BARK = [0, 0, 0, -1];

/** A tapering, slightly bowed stem from `foot` up to `tip`. */
function trunk(geo, foot, tip, radius, sides, bow = 0) {
  const base = geo.n;
  const levels = 2;
  for (let i = 0; i <= levels; i++) {
    const f = i / levels;
    const r = radius * (1 - f * 0.72);
    const mid = foot.clone().lerp(tip, f);
    mid.x += Math.sin(f * Math.PI) * bow;
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const n = V(Math.cos(a), 0, Math.sin(a));
      geo.vert(V(mid.x + n.x * r, mid.y, mid.z + n.z * r), n, s / sides, f, BARK);
    }
  }
  for (let i = 0; i < levels; i++) {
    for (let s = 0; s < sides; s++) {
      const a = base + i * (sides + 1) + s, b = a + sides + 1;
      geo.idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}

function card(geo, p, out, size, rng, crown, droop = 0) {
  const n = out.clone().add(V((rng.next() - 0.5) * 0.8, (rng.next() - 0.15) * 0.8, (rng.next() - 0.5) * 0.8)).normalize();
  const a = Math.abs(n.y) < 0.95 ? V(0, 1, 0) : V(1, 0, 0);
  const right = a.clone().cross(n).normalize();
  const up = n.clone().cross(right).normalize();
  const spin = droop > 0 ? (rng.next() - 0.5) * 0.7 : rng.next() * Math.PI * 2;
  const r = right.clone().multiplyScalar(Math.cos(spin)).addScaledVector(up, Math.sin(spin)).multiplyScalar(size / 2);
  const u = up.clone().multiplyScalar(Math.cos(spin)).addScaledVector(right, -Math.sin(spin)).multiplyScalar(size / 2);
  u.y -= droop * size * 0.3;
  const i = geo.vert(p.clone().sub(r).sub(u), n, 0, 0, crown);
  geo.vert(p.clone().add(r).sub(u), n, 1, 0, crown);
  geo.vert(p.clone().add(r).add(u), n, 1, 1, crown);
  geo.vert(p.clone().sub(r).add(u), n, 0, 1, crown);
  geo.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
}

/**
 * A bough from the stem: two lengths of it, rising a little from the trunk and then sweeping down toward its
 * tip, rolled a little about its own line, so that a crown seen from the side is layers of hanging foliage and
 * never a stack of flat cards.
 */
function bough(geo, y, angle, length, width, rng, crown) {
  const dir = V(Math.cos(angle), 0, Math.sin(angle)), side = V(-dir.z, 0, dir.x);
  const roll = (rng.next() - 0.5) * 1.1;
  const wide = side.clone().multiplyScalar(Math.cos(roll)).add(V(0, Math.sin(roll), 0));
  const lift = (rng.next() - 0.35) * 0.018;
  const spine = [
    V(dir.x * 0.008, y + 0.012, dir.z * 0.008),
    V(dir.x * length * 0.56, y + lift, dir.z * length * 0.56),
    V(dir.x * length, y - length * (0.3 + rng.next() * 0.28), dir.z * length),
  ];
  const widths = [width * 0.42, width, width * 0.42];
  const nrm = dir.clone().multiplyScalar(0.55).add(V(0, 0.84, 0)).normalize();
  const first = geo.n;
  for (let i = 0; i < 3; i++) {
    for (const [sgn, u] of [[-1, 0], [1, 1]]) {
      // The outer edges hang below the stem of the bough.
      const p = spine[i].clone().addScaledVector(wide, sgn * widths[i] * 0.5);
      p.y -= widths[i] * 0.16;
      geo.vert(p, nrm, u, 1 - i * 0.5, crown);
    }
  }
  for (let i = 0; i < 2; i++) {
    const a = first + i * 2;
    geo.idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
}

/** Near tree, height 1: stems and boughs or leaf clusters, full nearly to the ground. */
function growNear(spec, seed) {
  const rng = new Rng(seed);
  const geo = new Geo();
  if (spec.kind === 'conifer') {
    trunk(geo, V(0, 0, 0), V(0, 0.9, 0), 0.027, 4);
    const tiers = 13;
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1);
      const y = 0.09 + f * 0.86;
      // Each tier its own length and gaps, so the outline is notched, not a ruled cone.
      const reach = ((1 - f) ** 0.78 * spec.radius + 0.03) * (0.74 + rng.next() * 0.52);
      const count = f > 0.78 ? 4 : 5;
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + rng.next() * 0.85 + t * 2.4;
        const long = reach * (0.72 + rng.next() * 0.5);
        bough(geo, y + (rng.next() - 0.5) * 0.05, a, long * 1.12, long * 0.84 + 0.022, rng, [0, y + 0.04, 0, f]);
      }
      // Short sprays close in about the stem, so the sky does not show straight through the middle.
      if (t % 2 === 0) card(geo, V(0, y - 0.015, 0), V(Math.cos(t * 2.1), 0.05, Math.sin(t * 2.1)), reach * 0.85 + 0.03, rng, [0, y + 0.05, 0, f * 0.7], 0.5);
    }
    card(geo, V(0, 0.975, 0), V(1, 0, 0), 0.07, rng, [0, 0.95, 0, 1], 0.5);
    return geo.build();
  }
  if (spec.kind === 'scrub') {
    // A bush: clumps from the ground up and no stem to be seen.
    const centre = [0, 0.3, 0];
    for (let b = 0; b < 6; b++) {
      const a = b * 2.4 + rng.next() * 1.5, spread = b === 0 ? 0 : 0.18 + rng.next() * 0.36;
      const c = V(Math.cos(a) * spread, b === 0 ? 0.66 : 0.16 + rng.next() * 0.42, Math.sin(a) * spread);
      for (let k = 0; k < 5; k++) {
        const d = V(rng.next() * 2 - 1, rng.next() * 1.6 - 0.7, rng.next() * 2 - 1).normalize();
        const p = c.clone().addScaledVector(d, 0.21 * Math.cbrt(rng.next()));
        card(geo, p, p.clone().sub(V(...centre)).normalize(), 0.29 + rng.next() * 0.18, rng, [centre[0], centre[1], centre[2], p.y]);
      }
    }
    return geo.build();
  }
  const pine = spec.kind === 'pine';
  if (pine) trunk(geo, V(0, 0, 0), V(0.02, 0.84, 0), 0.031, 4, 0.03);
  else {
    // Mountain birch grows from one foot in two or three leaning stems.
    trunk(geo, V(0, 0, 0), V(0.03, 0.74, 0.02), 0.026, 4, 0.025);
    trunk(geo, V(0, 0, 0), V(-0.14, 0.52, 0.05), 0.019, 3, -0.03);
    trunk(geo, V(0, 0, 0), V(0.1, 0.4, -0.12), 0.015, 3, 0.02);
  }
  const base = 1 - spec.crown;
  const centre = [0, base + spec.crown * 0.55, 0];
  const balls = pine ? 6 : 14;
  for (let b = 0; b < balls; b++) {
    const f = b / (balls - 1);
    const a = rng.next() * Math.PI * 2 + b * 2.4;
    const swell = pine ? 1 - f * 0.4 : 0.45 + Math.sin(Math.PI * (0.18 + f * 0.74)) * 0.75;
    const spread = (b === balls - 1 ? 0 : spec.radius * (0.2 + 0.68 * rng.next()) * swell);
    const c = V(Math.cos(a) * spread, base + (pine ? 0.08 : 0.04) + (pine ? f : f ** 1.25) * (spec.crown - (pine ? 0.16 : 0.12)), Math.sin(a) * spread);
    const radius = (pine ? 0.13 : 0.112) * (1 - f * 0.25);
    const count = pine ? 8 : 7;
    for (let k = 0; k < count; k++) {
      const d = V(rng.next() * 2 - 1, (rng.next() * 2 - 1) * (pine ? 0.45 : 1), rng.next() * 2 - 1).normalize();
      const p = c.clone().addScaledVector(d, radius * 1.18 * Math.cbrt(rng.next()));
      const out = p.clone().sub(V(...centre)).normalize();
      card(geo, p, out, (pine ? 0.158 : 0.106) + rng.next() * (pine ? 0.072 : 0.062), rng, [centre[0], centre[1], centre[2], (p.y - base) / spec.crown]);
    }
  }
  return geo.build();
}

/**
 * Middle and far trees share one ring mesh for all the species, so a whole chunk's forest is one draw.
 * position = (cos, ring index, sin); uv.x = side index. The vertex shader gives each ring its height and
 * radius from the species' profile: stacked skirts for spruce, a lumpy oval for birch, a crown on a bare
 * trunk for pine, a low mound for scrub.
 */
// [height, radius, jaggedness, bark] per ring, for spruce, birch, pine, scrub.
const PROFILES = {
  mid: {
    rings: 6, sides: 6,
    table: [
      [0.03, 0.24, 0.36, 0], [0.38, 0.085, 0.12, 0], [0.3, 0.19, 0.36, 0], [0.65, 0.06, 0.12, 0], [0.57, 0.13, 0.36, 0], [1.0, 0.0, 0, 0],
      [0.06, 0.07, 0.1, 0], [0.26, 0.25, 0.34, 0], [0.48, 0.3, 0.46, 0], [0.68, 0.26, 0.44, 0], [0.87, 0.18, 0.4, 0], [1.02, 0.012, 0, 0],
      [0.0, 0.022, 0, 1], [0.46, 0.019, 0, 1], [0.5, 0.2, 0.26, 0], [0.68, 0.3, 0.34, 0], [0.86, 0.21, 0.28, 0], [1.0, 0.015, 0, 0],
      [0.0, 0.34, 0.3, 0], [0.17, 0.56, 0.42, 0], [0.4, 0.6, 0.46, 0], [0.64, 0.48, 0.46, 0], [0.86, 0.3, 0.4, 0], [1.0, 0.02, 0, 0],
    ],
  },
  far: {
    rings: 4, sides: 4,
    table: [
      [0.03, 0.26, 0.2, 0], [0.45, 0.14, 0.1, 0], [0.72, 0.1, 0.1, 0], [1.0, 0.0, 0, 0],
      [0.1, 0.12, 0, 0], [0.42, 0.3, 0.14, 0], [0.76, 0.23, 0.14, 0], [1.0, 0.01, 0, 0],
      [0.28, 0.03, 0, 0], [0.6, 0.29, 0.22, 0], [0.82, 0.23, 0.12, 0], [1.0, 0.02, 0, 0],
      [0.0, 0.4, 0.2, 0], [0.34, 0.58, 0.2, 0], [0.72, 0.42, 0.2, 0], [1.0, 0.02, 0, 0],
    ],
  },
};

function growCrowd({ rings, sides }) {
  const geo = new Geo();
  for (let r = 0; r < rings; r++) {
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      geo.vert(V(Math.cos(angle), r, Math.sin(angle)), V(Math.cos(angle), 0.4, Math.sin(angle)).normalize(), k, r / (rings - 1), [0, 0, 0, 0]);
    }
  }
  for (let r = 0; r < rings - 1; r++) {
    for (let k = 0; k < sides; k++) {
      const a = r * sides + k, b = r * sides + ((k + 1) % sides), c = a + sides, d = b + sides;
      geo.idx.push(a, c, b, b, c, d);
    }
  }
  return geo.build();
}

/**
 * The shade a whole stand shares, from where it grows: darker blue-greens in one patch, grey-olive in the next,
 * a few warmer ones. Broad enough that neighbours agree.
 */
const standShade = (noise, tint) => {
  const p = positionWorld;
  const at = noise.sample(vec2(p.x.add(p.y.mul(0.7)).div(256), p.z.add(p.y.mul(0.45)).div(256)));
  const cool = smoothstep(0.56, 0.4, at.g);
  const warm = smoothstep(0.55, 0.72, at.g);
  return tint.mul(mix(vec3(1), vec3(0.72, 0.86, 0.92), cool)).mul(mix(vec3(1), vec3(1.2, 1.1, 0.82), warm));
};

function makeCrowdMaterial(profile, { atmosphere, textures, wind }, torn) {
  const u = atmosphere.uniforms;
  const noise = texture(textures.noise);
  // No highlight at all: at a low sun the standard one lit an orange rim round every crown alike.
  const m = new MatteMaterial({ roughness: 0.95, metalness: 0 });
  m.glossNode = float(0.02);
  // Two shapes to each species: the second narrower or broader, its swells at other heights.
  const second = profile.table.map((p, i) => {
    const ring = i % profile.rings, kind = Math.floor(i / profile.rings);
    const swell = kind === 0 ? [0.7, 0.8, 0.62, 1.25, 0.9, 1] : kind === 1 ? [1.3, 1.22, 0.86, 1.12, 0.74, 1] : kind === 2 ? [1, 1, 0.7, 0.9, 1.35, 1.6] : [1.2, 0.9, 0.82, 1.1, 0.9, 1];
    const tall = ring === 0 || ring === profile.rings - 1 ? 0 : (ring % 2 === 0 ? 0.05 : -0.045);
    return [p[0] + tall, p[1] * swell[Math.min(swell.length - 1, ring)], p[2] * 1.12, p[3]];
  });
  const table = uniformArray([...profile.table, ...second].map((p) => new THREE.Vector4(...p)));
  const leaves = uniformArray(SPECIES.map((s) => new THREE.Vector3(...lin(s.leaf))));
  const alts = uniformArray(SPECIES.map((s) => new THREE.Vector3(...lin(s.alt))));
  const barks = uniformArray(SPECIES.map((s) => new THREE.Vector3(...lin(s.bark))));
  const inst = attribute('aInst', 'vec4');
  const inst2 = attribute('aInst2', 'vec4');         // hue + 2 * species, horizon, width, phase
  const species = inst2.x.div(2).floor().toInt();
  const hue = inst2.x.mod(2);
  const ring = positionGeometry.y;
  const side = uv().x;
  const variant = fract(inst2.w.mul(5.31)).greaterThan(0.5).select(float(SPECIES.length), float(0)).toInt();
  const shape = table.element(species.add(variant).mul(profile.rings).add(ring.toInt()));
  const odd = side.mod(2);
  const lump = fract(sin(side.mul(12.9).add(ring.mul(78.2)).add(inst2.w.mul(437.1))).mul(43758.5)).sub(0.5);
  // Fuller on one side than the other, as a tree crowded by its neighbours grows.
  const lopsided = positionGeometry.x.mul(sin(inst2.w.mul(91.7))).add(positionGeometry.z.mul(cos(inst2.w.mul(57.3)))).mul(0.24).add(1);
  const radius = shape.y.mul(float(1).sub(shape.z.mul(odd))).mul(lump.mul(shape.w.oneMinus()).mul(0.95).add(1)).mul(lopsided);
  const rise = shape.x.sub(shape.z.mul(shape.y).mul(odd.oneMinus()).mul(0.55)).add(lump.mul(0.11).mul(shape.w.oneMinus()));
  // Every crown is turned its own way, or the whole wood shows the same six faces.
  const turn = inst2.w.mul(6.2832);
  const ct = cos(turn), st = sin(turn);
  const dirX = positionGeometry.x.mul(ct).sub(positionGeometry.z.mul(st));
  const dirZ = positionGeometry.x.mul(st).add(positionGeometry.z.mul(ct));

  // Scalars packed together: this material must stay within the 16 inter-stage variables WebGPU promises.
  const packA = varying(vec4(shape.x, shape.w, hue, inst2.w), 'vCrowdA');
  const packB = varying(vec2(inst2.y, species.equal(1).select(float(1), float(0))), 'vCrowdB');
  const vHeight = packA.x, vBark = packA.y, vHue = packA.z, vPhase = packA.w;
  const vHorizon = packB.x, vBirch = packB.y;
  const vLeaf = varying(leaves.element(species), 'vCrowdLeaf');
  const vAlt = varying(alts.element(species), 'vCrowdAlt');
  const vBarkColor = varying(barks.element(species), 'vCrowdBarkColor');
  const spreadN = radius.mul(2.6).add(0.2);
  const normalObject = vec3(dirX.mul(spreadN), rise.sub(0.5).mul(1.15).add(0.34).add(lump.mul(0.9)), dirZ.mul(spreadN));
  const vNormal = varying(normalObject, 'vCrowdNormal');
  const vLocal = varying(vec3(dirX.mul(radius), rise, dirZ.mul(radius)), 'vCrowdLocal');

  m.positionNode = Fn(() => {
    const height = inst.w;
    const leans = step(5, abs(inst2.z));
    const width = height.mul(abs(inst2.z).sub(leans.mul(10)));
    const p = vec3(dirX.mul(radius).mul(width), rise.mul(height), dirZ.mul(radius).mul(width)).toVar();
    const reach = rise.mul(rise).mul(height).mul(leans);
    p.x.addAssign(reach.mul(sign(inst2.z)).mul(0.5));
    p.y.subAssign(reach.mul(0.12));
    // A lean of its own, and a little wind.
    const bend = rise.mul(rise).mul(height);
    const sway = sin(wind.time.mul(0.9).add(inst2.w.mul(6.28))).mul(0.009);
    p.x.addAssign(bend.mul(sway.add(fract(inst2.w.mul(13.7)).sub(0.5).mul(0.15))));
    p.z.addAssign(bend.mul(sway.mul(0.6).add(fract(inst2.w.mul(29.3)).sub(0.5).mul(0.15))));
    return p.add(inst.xyz);
  })();
  // The crown is a heap of leaf clumps: each patch of it faces its own way and holds its own light, at a size
  // that still shows from across the water (finer grain alone mips away and leaves a smooth blob).
  const at = vLocal.mul(vec3(2.6, 3.4, 2.6)).add(vec3(vPhase.mul(7), vPhase.mul(3), vPhase.mul(11)));
  const heap = texture(textures.noise, vec2(at.x.add(at.z.mul(0.71)), at.y.add(at.z.mul(0.33))).mul(0.23));
  m.normalNode = Fn(() => {
    const tilt = vec3(heap.g.sub(0.5), heap.r.sub(0.5), heap.b.sub(0.5).mul(0.9));
    return transformNormalToView(normalize(normalize(vNormal).add(tilt.mul(3.2))));
  })();
  if (torn) {
    // Seen against what is behind it, a crown's outline is frayed into clumps and gaps, never a smooth edge.
    m.opacityNode = Fn(() => {
      const facing = abs(dot(normalize(vNormal), normalize(cameraPosition.sub(positionWorld))));
      return smoothstep(0.42, 0.58, facing.mul(1.5).add(heap.g.sub(0.5).mul(2.6)).add(heap.b.sub(0.5).mul(1.1)).add(smoothstep(0.9, 0.5, vHeight).mul(0.12)));
    })();
    m.alphaTest = 0.5;
  }

  const tint = Fn(() => {
    const mixAlt = vHeight.mul(0.3).add(smoothstep(0.45, 1.0, vHue).mul(0.8)).clamp(0, 1);
    const turned = smoothstep(0.97, 0.995, vPhase).mul(vBirch);
    const c = mix(vLeaf, vAlt, mixAlt).toVar();
    c.assign(mix(c, c.mul(vec3(1.32, 1.08, 0.66)), turned));
    return standShade(noise, c).mul(fract(vHue.mul(7.31)).mul(0.7).add(0.62));
  })();
  // Dark down among the neighbours, light on the crown.
  const shadeUp = mix(float(0.4), float(1.16), smoothstep(0.04, 0.92, vHeight));
  // Leaf-scale break-up painted over the closed crown, so it never reads as smooth plastic.
  const q = vLocal.mul(vec3(2.6, 3.4, 2.6)).add(vec3(vPhase.mul(7), vPhase.mul(3), vPhase.mul(11)));
  const grain = texture(textures.noise, vec2(q.x.add(q.z.mul(0.7)), q.y.add(q.z.mul(0.31)))).b;
  const speck = texture(textures.noise, vec2(q.x.sub(q.z.mul(0.5)), q.y.add(q.x.mul(0.4))).mul(2.7)).b;
  // The morning haze lies over the far woods as over the rock behind them.
  const haze = valleyHaze(atmosphere);
  const clumps = smoothstep(0.3, 0.7, heap.g.mul(0.55).add(heap.r.mul(0.45))).mul(1.05).add(0.46);
  const foliage = mix(tint.mul(shadeUp).mul(clumps).mul(grain.mul(1.0).add(0.42)).mul(speck.mul(0.8).add(0.6)), vBarkColor.mul(0.55), vBark);
  m.colorNode = foliage.mul(haze.amount.oneMinus());

  const sunVis = cliffShade(vHorizon, u.sunTan);
  m.userData.horizonNode = sunVis;
  const into = pow(dot(normalize(positionWorld.sub(cameraPosition)), u.sunDir).saturate(), 5);
  m.emissiveNode = tint.mul(u.sunColor).mul(vec3(0.82, 1.0, 0.86)).mul(into.mul(sunVis).mul(u.sunVisible).mul(vHeight.mul(grain).mul(0.18)))
    .add(tint.mul(u.bounce.mul(0.46).add(u.mid.mul(0.1).mul(vHeight.add(0.3))).add(u.zenith.mul(0.075).mul(vHeight))))
    .mul(haze.amount.oneMinus()).add(haze.color.mul(haze.amount));
  m.aoNode = mix(float(0.52), float(1), smoothstep(0, 0.82, vHeight)).mul(u.groundFill);
  return m;
}

// ------------------------------------------------------------------------------------------ materials
function makeNearMaterial(spec, { map, atmosphere, textures, wind }) {
  const u = atmosphere.uniforms;
  const noise = texture(textures.noise);
  const m = new ThinMaterial({ side: THREE.DoubleSide, roughness: 0.84 });
  const crown = attribute('aCrown', 'vec4');
  const inst = attribute('aInst', 'vec4');           // x, y, z, height
  const inst2 = attribute('aInst2', 'vec4');         // hue + 2 * species, horizon, width, phase
  const pack = varying(vec3(inst2.x.mod(2), inst2.y, inst2.w), 'vTreeA');
  const hue = pack.x, horizon = pack.y, phase = pack.z;
  const leaf = vec3(...lin(spec.leaf)), alt = vec3(...lin(spec.alt)), bark = vec3(...lin(spec.bark));
  const isBark = crown.w.lessThan(-0.5);
  const h = crown.w.clamp(0, 1);
  // Turned about its own stem, so that no two neighbours show the same side.
  const turn = inst2.w.mul(41.7);
  const ct = cos(turn), st = sin(turn);
  const spun = (v) => vec3(v.x.mul(ct).sub(v.z.mul(st)), v.y, v.x.mul(st).add(v.z.mul(ct)));

  const tint = Fn(() => {
    // Each tree its own shade; the sunlit top a little lighter; a rare birch already turning.
    const mixAlt = h.mul(0.3).add(smoothstep(0.45, 1.0, hue).mul(0.8)).clamp(0, 1);
    const turned = smoothstep(0.97, 0.995, phase).mul(spec.kind === 'broadleaf' ? 1 : 0);
    const c = mix(leaf, alt, mixAlt).toVar();
    c.assign(mix(c, c.mul(vec3(1.32, 1.08, 0.66)), turned));
    return standShade(noise, c).mul(fract(hue.mul(7.31)).mul(0.7).add(0.62));
  })();

  // Dark in among its own boughs and light out at their tips: that depth is what makes a crown solid.
  const outward = spec.kind === 'conifer'
    ? positionGeometry.xz.length().div(float(spec.radius).mul(float(1).sub(h).pow(0.78)).add(0.04))
    : positionGeometry.sub(crown.xyz).length().div(spec.kind === 'scrub' ? 0.5 : spec.radius * 1.15);
  const vOutward = varying(outward.clamp(0, 1.2), 'vTreeOut');
  const shadeUp = mix(float(0.36), float(1.08), smoothstep(0.0, 0.85, h)).mul(mix(float(0.5), float(1.2), smoothstep(0.18, 1.0, vOutward)));
  {
    const tex = texture(map, uv());
    // Scale alpha up as mips average the coverage away, so distant crowns do not thin to nothing.
    const texel = uv().mul(256);
    const mip = max(log2(max(length(dFdx(texel)), length(dFdy(texel)))), 0);
    const a = tex.a.mul(mip.mul(0.28).add(1));
    const alpha = a.sub(0.42).div(max(fwidth(a), 0.03)).add(0.5).saturate();
    const foliage = tint.mul(tex.r.mul(1.34).add(0.14)).mul(shadeUp);
    // Bark in rough patches: dark scars on a pale birch, flaking plates on the others. Never in rings.
    const patch = noise.sample(vec2(uv().x.mul(1.4).add(phase.mul(3.1)), uv().y.mul(2.7))).b;
    const wood = bark.mul(spec.kind === 'broadleaf'
      ? mix(float(0.2), float(0.92), smoothstep(0.34, 0.6, patch))
      : patch.mul(0.9).add(0.35));
    // The sharpened alpha becomes MSAA coverage, so needle and leaf edges stay smooth in motion. (These
    // meshes are only drawn in the 4x main pass, never the mirror.)
    m.colorNode = vec4(isBark.select(wood, foliage), isBark.select(float(1), alpha));
    m.alphaToCoverage = true;
  }

  // Crown-volume normals (from the crown's centre out) make card and low-poly trees read as solid.
  const out = normalize(positionGeometry.sub(crown.xyz));
  const nObj = normalize(mix(normalize(out.mul(0.76).add(normalGeometry.mul(0.24))), normalGeometry, isBark.select(float(1), float(0))));
  const vNormal = varying(spun(nObj), 'vTreeNormal');
  m.normalNode = Fn(() => transformNormalToView(normalize(vNormal)))();

  m.positionNode = Fn(() => {
    const height = inst.w;
    const leans = step(5, abs(inst2.z));
    const width = height.mul(abs(inst2.z).sub(leans.mul(10)));
    const p = spun(positionGeometry).mul(vec3(width, height, width)).toVar();
    // At the water's edge some bow far out over their own reflection, stem and all.
    const reach = positionGeometry.y.mul(positionGeometry.y).mul(height).mul(leans);
    p.x.addAssign(reach.mul(sign(inst2.z)).mul(0.5));
    p.y.subAssign(reach.mul(0.12));
    // Its own lean, and a little wind: the crown moves more than the foot, every tree on its own phase.
    const t = wind.time;
    const bend = positionGeometry.y.mul(positionGeometry.y).mul(height);
    const sway = sin(t.mul(0.9).add(inst2.w.mul(6.28))).add(sin(t.mul(2.2).add(inst2.w.mul(19)).add(positionGeometry.x.mul(9))).mul(0.3)).mul(0.011);
    p.x.addAssign(bend.mul(sway.add(fract(inst2.w.mul(13.7)).sub(0.5).mul(0.15))));
    p.z.addAssign(bend.mul(sway.mul(0.6).add(fract(inst2.w.mul(29.3)).sub(0.5).mul(0.15))));
    return p.add(inst.xyz);
  })();

  const sunVis = cliffShade(horizon, u.sunTan);
  m.userData.horizonNode = sunVis;
  const into = pow(dot(normalize(positionWorld.sub(cameraPosition)), u.sunDir).saturate(), 3);
  m.thin = { transmit: tint.mul(vec3(0.96, 1.12, 0.72)).mul(0.36).mul(into.mul(0.8).add(0.2)), wrap: 0.24 };
  m.emissiveNode = isBark.select(vec3(0), tint.mul(u.bounce.mul(0.38).add(u.mid.mul(0.075).mul(h.add(0.3))).add(u.zenith.mul(0.045).mul(h))));
  m.aoNode = mix(float(0.5), float(1), smoothstep(0, 0.8, crown.w)).mul(u.groundFill);
  return m;
}

export function createForest({ atmosphere, textures, wind, seed = 3 }) {
  const leaves = leafTexture('broadleaf', seed + 2);
  const maps = { conifer: leafTexture('bough', seed + 1), pine: leafTexture('conifer', seed + 5), broadleaf: leaves, scrub: leaves };
  const near = SPECIES.map((spec, i) => ({
    geometry: growNear(spec, seed * 31 + i * 7), material: makeNearMaterial(spec, { map: maps[spec.kind], atmosphere, textures, wind }),
  }));
  const crowd = Object.fromEntries(['mid', 'far'].map((name) => [name, {
    geometry: growCrowd(PROFILES[name]), material: makeCrowdMaterial(PROFILES[name], { atmosphere, textures, wind }, name === 'mid'),
  }]));

  /**
   * One chunk mesh: shape 'near' draws one species' list (detailed); 'mid' and 'far' draw the chunk's whole
   * mixed list in one call.
   */
  function mesh(species, shape, instances, count, sphere) {
    const proto = shape === 'near' ? near[species] : crowd[shape];
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(proto.geometry.index);
    for (const name of ['position', 'normal', 'uv', 'aCrown']) geometry.setAttribute(name, proto.geometry.getAttribute(name));
    geometry.setAttribute('aInst', instances.a);
    geometry.setAttribute('aInst2', instances.b);
    geometry.instanceCount = count;
    geometry.boundingSphere = sphere;
    const m = new THREE.Mesh(geometry, proto.material);
    m.castShadow = false;
    m.receiveShadow = true;
    // Trees go down first, so the rock behind them is never shaded for nothing.
    m.renderOrder = -1;
    return m;
  }

  /** Frees a chunk mesh without touching the shared prototype buffers. */
  function release(m) {
    const g = m.geometry;
    g.setIndex(null);
    for (const name of ['position', 'normal', 'uv', 'aCrown']) g.deleteAttribute(name);
    g.dispose();
  }

  return { mesh, release };
}
