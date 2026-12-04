// The wall material: bedded and jointed gneiss with broad colour zones, black water stripes that start at a seep
// and run down, rust and lichen; moss, heather and scrub in clumps that thin out along the ledges; farm fields
// and village pasture; scree in the chutes; wet black rock beside the falls; a dark broken tide line with no
// bright edge; snow gathered in the couloirs, on high ledges and over the tops. Fine detail fades with distance
// so that from across the fjord the great structure reads, not a net of cracks. The cliffs' shadows come from
// the baked horizon angle, so the sunrise creeps down the walls.
// World-space texture tiles all divide 4096 m (and every coefficient on z keeps them whole), and the floating
// origin moves in multiples of that, so nothing jumps when it moves.
import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, float, attribute, positionWorld, positionView, normalGeometry, cameraPosition, cameraProjectionMatrix,
  texture, mix, smoothstep, max, min, abs, pow, exp, dot, normalize, transformNormalToView, varying, floor, fract, sin,
  vec4, If, dFdx, dFdy,
} from 'three/tsl';
import { lin, mulberry32 } from '../lib/core.js';

export function cliffShade(horizon, sunTan) {
  // The sun's disc is half a degree wide and the ridge line is ragged: a soft terminator.
  return smoothstep(horizon.sub(0.005), horizon.add(0.009), sunTan);
}

/**
 * Morning haze lying in the bottom of the fjord. It thickens with distance and thins with height, which is what
 * sets a far wall back from a near one and its foot back from its rim. Returns how much of the surface it hides
 * and its colour (the colour of the air in that direction).
 */
export function valleyHaze(atmosphere) {
  const v = positionWorld.sub(cameraPosition);
  const dist = v.length();
  const far = exp(max(dist.sub(240), 0).div(-1250)).oneMinus();
  const low = exp(max(positionWorld.y, 0).div(-135)).mul(0.82).add(0.18);
  return { amount: far.mul(low).mul(0.34), color: atmosphere.hazeColor(normalize(v)) };
}

/**
 * Rock and bark take no polished sheen: at the grazing angles of a low sun the standard highlight drew a bright
 * orange rim down every edge. Only wet rock keeps its glints.
 */
class MatteLightingModel extends THREE.PhysicalLightingModel {
  constructor(gloss) { super(); this.gloss = gloss; }
  direct(input, builder) {
    super.direct(input, builder);
    input.reflectedLight.directSpecular.mulAssign(this.gloss);
  }
  indirect(builder) {
    super.indirect(builder);
    builder.context.reflectedLight.indirectSpecular.mulAssign(this.gloss);
  }
}

export class MatteMaterial extends THREE.MeshStandardNodeMaterial {
  constructor(parameters) {
    super(parameters);
    this.glossNode = float(0.14);
  }
  setupLightingModel() {
    return new MatteLightingModel(this.glossNode);
  }
}

/**
 * On the CPU by choice: it is made once at load in about 0.2 s, so a compute pass would not pay for itself.
 *
 * A tile of jointed rock, built as a height field: great slabs and pillars bounded by near-upright joints, each a
 * flat face tilted its own way; smaller blocks thick in the shattered stretches; ledge beds that stand out for a
 * stretch and give out; and open cracks, upright and slanting, that never close into a net. From the heights come:
 * R, G: the slope of the faces across and up (flat faces with hard edges between them); B: the shade that lies in
 * the rock itself (the dark seam under every overhanging lip, fading downward, the shadowed side of each step, the
 * cracks); A: a tone of its own for every block, paler along the tops of ledges.
 * Mipmaps average it all away evenly at a distance.
 */
function structureTile(SIZE = 512, seed = 17) {
  const rng = mulberry32(seed);
  const N = SIZE * SIZE, MASK = SIZE - 1;
  const H = new Float32Array(N), fx = new Float32Array(N), fy = new Float32Array(N), tone = new Float32Array(N), crack = new Float32Array(N);
  const TAU = Math.PI * 2;
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Smooth noise that repeats over the tile: `p` cells across it.
  const lattice = (p) => {
    const v = Float32Array.from({ length: p * p }, () => rng());
    return (u, w) => {
      const x = u * p, y = w * p, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
      const s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
      const at = (ii, jj) => v[(((jj % p) + p) % p) * p + (((ii % p) + p) % p)];
      return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
    };
  };
  const warpA = lattice(5), warpB = lattice(7), kink = lattice(24), shatterAt = lattice(4), bedRun = lattice(6);

  /** One set of joint-bounded blocks: columns, each cut across at its own heights, every block a flat tilted face. */
  function blocks({ cols, rows, high, tiltX, tiltY, toneAmp, mask, lean, ragged }) {
    const edges = [];
    let at = 0;
    const widths = Array.from({ length: cols }, () => 0.45 + rng() * 1.2);
    const total = widths.reduce((a, b) => a + b, 0);
    for (let i = 0; i < cols; i++) { edges.push(at); at += widths[i] / total; }
    const column = Array.from({ length: cols }, () => {
      const n = rows[0] + Math.floor(rng() * (rows[1] - rows[0] + 1));
      const hs = Array.from({ length: n }, () => 0.35 + rng() * 1.4);
      const sum = hs.reduce((a, b) => a + b, 0);
      const cuts = [];
      let y = rng();
      for (let j = 0; j < n; j++) { cuts.push(y % 1); y += hs[j] / sum; }
      cuts.sort((a, b) => a - b);
      return {
        cuts, slant: (rng() - 0.5) * 0.5, phase: rng() * TAU,
        faces: Array.from({ length: n }, () => ({
          h: (rng() * 2 - 1), gx: (rng() - 0.5) * 2 * tiltX, gy: (rng() - 0.5) * 2 * tiltY, tone: rng() - 0.5, skew: (rng() - 0.5) * 0.6, odd: rng(),
        })),
      };
    });
    for (let py = 0; py < SIZE; py++) {
      const v0 = py / SIZE;
      for (let px = 0; px < SIZE; px++) {
        const u0 = px / SIZE;
        const m = mask ? mask(u0, v0) : 1;
        if (m <= 0.001) continue;
        let u = u0 + (warpA(u0, v0) - 0.5) * 0.034 + (kink(u0, v0) - 0.5) * ragged + Math.sin(v0 * TAU + 1.3) * lean + Math.sin(v0 * TAU * 3 + u0 * TAU) * lean * 0.3;
        u -= Math.floor(u);
        let i = cols - 1;
        while (i > 0 && u < edges[i]) i--;
        const left = edges[i], right = i + 1 < cols ? edges[i + 1] : 1;
        const C = column[i];
        const across = (u - (left + right) / 2);
        let v = v0 + (warpB(u0, v0) - 0.5) * 0.03 + (kink(v0 + 0.37, u0 + 0.11) - 0.5) * ragged + across * C.slant;
        v -= Math.floor(v);
        const n = C.cuts.length;
        let j = n - 1;
        while (j >= 0 && v < C.cuts[j]) j--;
        const k = (j + n) % n;
        const lo = j >= 0 ? C.cuts[j] : C.cuts[n - 1] - 1;
        const hi = j + 1 < n ? C.cuts[j + 1] : C.cuts[0] + 1;
        const F = C.faces[k];
        const mid = (lo + hi) / 2;
        const o = py * SIZE + px;
        const h = F.h * high + (F.gx * across + F.gy * (v - mid)) * SIZE;
        H[o] += h * m;
        fx[o] += F.gx * m;
        fy[o] += F.gy * m;
        // Some blocks came away not long ago (pale), some stay damp (dark).
        tone[o] += (F.tone * toneAmp + (F.odd > 0.9 ? 0.3 : F.odd < 0.1 ? -0.26 : 0)) * m;
      }
    }
  }

  // Great slabs and pillars.
  blocks({ cols: 6, rows: [2, 4], high: 6.5, tiltX: 0.2, tiltY: 0.16, toneAmp: 0.3, lean: 0.018, ragged: 0.016 });
  // Blocks a few metres across, thick in the shattered stretches and hardly there on the sound slabs.
  blocks({ cols: 15, rows: [3, 8], high: 2.4, tiltX: 0.3, tiltY: 0.24, toneAmp: 0.22, lean: 0.012, ragged: 0.022,
    mask: (u, v) => 0.16 + 0.84 * smooth(0.4, 0.62, shatterAt(u, v)) });

  // Ledge beds: layers that stand out for a stretch with a hard overhanging foot, then give out.
  {
    const beds = 11;
    const thick = Array.from({ length: beds }, () => 0.3 + rng() * 1.5);
    const total = thick.reduce((a, b) => a + b, 0);
    const edges = [0];
    for (const t of thick) edges.push(edges[edges.length - 1] + t / total);
    const bed = Array.from({ length: beds }, () => ({ out: 1.6 + rng() * 4.2, on: rng(), shift: rng(), tone: rng() - 0.5 }));
    for (let py = 0; py < SIZE; py++) {
      for (let px = 0; px < SIZE; px++) {
        const u = px / SIZE, v0 = py / SIZE;
        let v = v0 + Math.sin(u * TAU + 0.7) * 0.022 + Math.sin(u * TAU * 3 + 2.1) * 0.008 + (kink(u + 0.5, v0 * 0.3) - 0.5) * 0.018;
        v -= Math.floor(v);
        let b = 0;
        while (b < beds - 1 && v >= edges[b + 1]) b++;
        const B = bed[b];
        const lv = (v - edges[b]) / (edges[b + 1] - edges[b]);
        const run = smooth(0.46, 0.6, bedRun(u + B.shift, b / beds + 0.03));
        const o = py * SIZE + px;
        // Furthest out at its foot (the overhang), leaning back to a ledge at its top.
        H[o] += B.out * run * (1 - lv * 0.75);
        fy[o] += -0.1 * run;
        tone[o] += B.tone * 0.12;
      }
    }
  }

  // Cracks: long ones near upright, a few on a slant; none closes on itself.
  const line = (u, v, angle, length, width, depth) => {
    let x = u * SIZE, y = v * SIZE, a = angle;
    const steps = Math.floor((length * SIZE) / 1.2);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const strength = Math.pow(Math.sin(Math.PI * Math.min(0.98, t + 0.02)), 0.6);
      a += (rng() - 0.5) * 0.24 + (angle - a) * 0.08;
      if (rng() < 0.02) { x += (rng() - 0.5) * 7; }
      x += Math.cos(a) * 1.2; y += Math.sin(a) * 1.2;
      const w = width * (0.5 + 0.7 * strength);
      const r = Math.ceil(w + 1);
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const cx = Math.floor(x) + dx, cy = Math.floor(y) + dy;
          const d = Math.hypot(cx - x, cy - y);
          const c = Math.max(0, 1 - Math.max(0, d - w * 0.5) / (w * 0.7 + 0.01)) * strength * depth;
          const o = (cy & MASK) * SIZE + (cx & MASK);
          if (c > crack[o]) crack[o] = c;
        }
      }
    }
  };
  for (let i = 0; i < 13; i++) line(rng(), rng(), Math.PI / 2 + (rng() - 0.5) * 0.5, 0.16 + rng() * 0.5, 0.9 + rng() * 1.5, 0.55 + rng() * 0.45);
  const slant = rng() < 0.5 ? 1 : -1;
  for (let i = 0; i < 9; i++) line(rng(), rng(), Math.PI / 2 + slant * (0.7 + rng() * 0.25), 0.1 + rng() * 0.24, 0.8 + rng() * 1.0, 0.4 + rng() * 0.45);
  for (let o = 0; o < N; o++) H[o] -= crack[o] * 1.6;

  // Light from above: what stands out overhead shades the rock under it (a dark seam under every lip, fading
  // downward), a joint's deeper side lies in shade, and a ledge's top catches the sky.
  const at = (x, y) => H[((y & MASK) * SIZE) + (x & MASK)];
  const data = new Uint8Array(N * 4);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const o = y * SIZE + x, h = H[o];
      let shade = 0;
      for (let k = 1; k <= 22; k += k < 8 ? 1 : 2) {
        const over = at(x + (k >> 3), y + k) - h - k * 0.34;
        if (over > 0) shade = Math.max(shade, Math.min(1, over / 2.6) * (1 - (k - 1) / 24));
      }
      for (let k = 1; k <= 5; k++) {
        const over = at(x - k, y) - h - k * 0.8;
        if (over > 0) shade = Math.max(shade, Math.min(1, over / 3) * 0.2 * (1 - (k - 1) / 6));
      }
      const top = Math.max(0, Math.min(1, (h - at(x, y + 3) - 1.1) / 3));
      const dx = (at(x + 1, y) - at(x - 1, y)) / 2, dy = (at(x, y + 1) - at(x, y - 1)) / 2;
      // A face's own tilt written out as it is, plus the hard edges from the neighbouring heights.
      const sx = fx[o] * 0.9 + Math.max(-1.2, Math.min(1.2, dx - fx[o])) * 0.4;
      const sy = fy[o] * 0.9 + Math.max(-1.2, Math.min(1.2, dy - fy[o])) * 0.4;
      data[o * 4] = byte(0.5 + sx);
      data[o * 4 + 1] = byte(0.5 + sy);
      data[o * 4 + 2] = byte(Math.max(shade, crack[o] * 0.8));
      data[o * 4 + 3] = byte(0.5 + tone[o] + top * 0.3);
    }
  }
  // Slopes and tones even out to exactly nothing over the tile: any lean left in them would tip or tint the whole
  // wall, most of all where the mipmaps have averaged it flat.
  for (const c of [0, 1, 3]) {
    let sum = 0;
    for (let i = c; i < data.length; i += 4) sum += data[i];
    const off = Math.round(127.5 - sum / N);
    for (let i = c; i < data.length; i += 4) data[i] = Math.max(0, Math.min(255, data[i] + off));
  }
  return data;
}

/**
 * On the CPU by choice, once at load (about 0.3 s).
 *
 * Eight metres of the rock by a great fall, seen close: irregular upright blocks of two sizes bounded by joints
 * that open along some of their edges and never close into a net, and grain.
 * No block is a rectangle and none has a flat tone of its own (that is what read as translucent tiles). R, G: the
 * slope across and up (metres per metre, 0.5 + 0.3 s). B: the shade held in joints and under lips. A: tone.
 */
function cragTile(SIZE = 512, seed = 29) {
  const rng = mulberry32(seed);
  const N = SIZE * SIZE, MASK = SIZE - 1, METRES = 8;
  const H = new Float32Array(N), blocky = new Float32Array(N), groove = new Float32Array(N), tone = new Float32Array(N);
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lattice = (p) => {
    const v = Float32Array.from({ length: p * p }, () => rng());
    return (u, w) => {
      const x = u * p, y = w * p, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
      const s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
      const at = (ii, jj) => v[(((jj % p) + p) % p) * p + (((ii % p) + p) % p)];
      return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
    };
  };
  const warpU = lattice(6), warpV = lattice(5), fineU = lattice(21), fineV = lattice(19);
  const g1 = lattice(16), g2 = lattice(48), g3 = lattice(128), zones = lattice(5);
  const cells = (cx, cy) => {
    const pts = Array.from({ length: cx * cy }, () => ({ x: 0.12 + rng() * 0.76, y: 0.12 + rng() * 0.76, h: rng() * 2 - 1, gx: rng() * 2 - 1, gy: rng() * 2 - 1, id: rng() }));
    return (u, v, out) => {
      const x = u * cx, y = v * cy, ix = Math.floor(x), iy = Math.floor(y);
      let a = 1e9, b = 1e9, A = null, B = null, ax = 0, ay = 0, bx = 0, by = 0;
      for (let j = iy - 1; j <= iy + 1; j++) {
        for (let i = ix - 1; i <= ix + 1; i++) {
          const P = pts[(((j % cy) + cy) % cy) * cx + (((i % cx) + cx) % cx)];
          const dx = x - i - P.x, dy = y - j - P.y, d = dx * dx + dy * dy;
          if (d < a) { b = a; B = A; bx = ax; by = ay; a = d; A = P; ax = dx; ay = dy; } else if (d < b) { b = d; B = P; bx = dx; by = dy; }
        }
      }
      const edge = Math.sqrt(b) - Math.sqrt(a);
      const face = (P, dx, dy) => P.h + P.gx * dx * 1.3 + P.gy * dy * 0.9;
      const w = 0.5 + 0.5 * smooth(0, 0.1, edge);
      out.v = face(A, ax, ay) * w + face(B, bx, by) * (1 - w);
      out.edge = edge; out.pair = (A.id + B.id) * 37.31 % 1; out.id = A.id;
      return out;
    };
  };
  const large = cells(7, 3), small = cells(17, 10);
  const c = { v: 0, edge: 0, pair: 0, id: 0 };
  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      const u0 = px / SIZE, v0 = py / SIZE, o = py * SIZE + px;
      const u = u0 + (warpU(u0, v0) - 0.5) * 0.034 + (fineU(u0, v0) - 0.5) * 0.012;
      const v = v0 + (warpV(u0, v0) - 0.5) * 0.045 + (fineV(u0, v0) - 0.5) * 0.012;
      large(u, v, c);
      let h = c.v * 0.075;
      let cut = c.pair < 0.5 ? 1 - smooth(0.0, 0.06, c.edge) : 0;
      cut *= smooth(0.3, 0.52, zones(u0 + 0.31, v0 + 0.17));
      h -= cut * 0.11;
      let dark = cut;
      tone[o] = (c.id - 0.5) * 0.07;
      small(u + v * 1, v, c);
      const broken = 0.35 + 0.65 * smooth(0.38, 0.62, zones(u0, v0));
      h += c.v * 0.028 * broken;
      const nick = (c.pair < 0.11 ? 1 - smooth(0.0, 0.07, c.edge) : 0) * broken;
      h -= nick * 0.028;
      dark = Math.max(dark, nick * 0.45);
      const grain = (g1(u0, v0) - 0.5) * 0.55 + (g2(u0, v0) - 0.5) * 0.3 + (g3(u0, v0) - 0.5) * 0.15;
      blocky[o] = h;
      h += grain * 0.016;
      H[o] = h; groove[o] = dark;
      tone[o] += grain * 0.42 + (warpV(u0 * 2, v0 * 2) - 0.5) * 0.2;
    }
  }
  const at = (x, y) => H[((y & MASK) * SIZE) + (x & MASK)];
  const data = new Uint8Array(N * 4);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const per = SIZE / METRES / 2;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const o = y * SIZE + x, h = H[o];
      let shade = 0;
      for (let k = 2; k <= 12; k += 2) {
        const over = blocky[(((y + k) & MASK) * SIZE) + x] - blocky[o] - k * 0.003;
        if (over > 0) shade = Math.max(shade, Math.min(1, over / 0.05) * (1 - (k - 2) / 14));
      }
      const sx = Math.max(-1.6, Math.min(1.6, (at(x + 1, y) - at(x - 1, y)) * per));
      const sy = Math.max(-1.6, Math.min(1.6, (at(x, y + 1) - at(x, y - 1)) * per));
      data[o * 4] = byte(0.5 + sx * 0.3);
      data[o * 4 + 1] = byte(0.5 + sy * 0.3);
      data[o * 4 + 2] = byte(Math.max(shade * 0.85, groove[o]));
      data[o * 4 + 3] = byte(0.5 + tone[o]);
    }
  }
  return data;
}

function tileTexture(data, SIZE) {
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function fractureTexture() {
  const SIZE = 512;
  const tex = new THREE.DataTexture(structureTile(SIZE, 17), SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Distance scaled to a 42 degree lens, so that detail fades by how large it shows, not how far off it is. */
const lensDistance = () => positionView.z.negate().mul(float(2.605).div(cameraProjectionMatrix.element(1).element(1)));

export function createRockMaterial({ textures, atmosphere }) {
  const u = atmosphere.uniforms;
  const noise = texture(textures.noise);
  const slopes = texture(textures.normal);
  const broken = texture(fractureTexture());
  const close = texture(tileTexture(cragTile(512), 512));
  const material = new MatteMaterial({ roughness: 0.93, metalness: 0 });
  const data = attribute('aData', 'vec4');
  const extra = varying(attribute('aHorizon', 'vec4'), 'vRockExtra');     // horizon, couloir, scree, shore

  const col = (hex) => vec3(...lin(hex));

  // ------------------------------------------------------------ shared by the colour and the normal
  const weights = (() => {
    const w = pow(abs(normalize(normalGeometry)), vec3(4));
    return w.div(w.x.add(w.y).add(w.z));
  })();
  // The fracture tile laid on from three sides at one size: its tone and partings blended, its slopes turned into
  // a tilt of the surface. The side faces take it on a slant, so the beds dip across the walls.
  // The lookups are bent by two slow waves, so that joints and beds wander and the tile never shows its repeat
  // from across the fjord. (Worked out, not looked up: a lookup that waits on another costs far more.)
  const turn = (k) => positionWorld.z.mul((6.283185307 * k) / 4096);
  const bendU = sin(turn(31).add(positionWorld.y.mul(0.043)).add(sin(positionWorld.y.mul(0.0191).add(turn(13))).mul(1.9))).mul(0.5);
  const bendV = sin(turn(47).sub(positionWorld.y.mul(0.0287)).add(positionWorld.x.mul(0.051)).add(sin(turn(19).add(positionWorld.x.mul(0.017))).mul(2.3))).mul(0.5);
  // (The two coarse sizes are laid on from the two sides only: nearly all they show is wall.)
  const fracture = (scale, ox, oy, bu, bv, topped) => {
    const p = positionWorld;
    const bend = vec2(bendU.mul(bu), bendV.mul(bv));
    const a = broken.sample(vec2(p.z, p.y.add(p.z.mul(0.1875))).div(scale).add(vec2(ox, oy)).add(bend));
    const b = broken.sample(vec2(p.x, p.y.add(p.x.mul(0.25))).div(scale).add(vec2(ox + 0.37, oy + 0.19)).add(bend));
    const sa = a.xy.sub(0.5), sb = b.xy.sub(0.5);
    if (!topped) {
      const side = weights.z.div(weights.x.add(weights.z).add(1e-4));
      const flat = weights.y;
      const both = mix(a, b, side);
      const lean = mix(vec3(0, sa.y, sa.x), vec3(sb.x, sb.y, 0), side).negate().mul(flat.oneMinus());
      return { crack: both.z.mul(flat.mul(0.7).oneMinus()), tone: both.w.sub(0.5), tilt: lean };
    }
    const c = broken.sample(vec2(p.x, p.z).div(scale).add(vec2(ox + 0.71, oy + 0.53)).add(bend));
    const blend = a.mul(weights.x).add(b.mul(weights.z)).add(c.mul(weights.y));
    const sc = c.xy.sub(0.5);
    const tilt = vec3(0, sa.y, sa.x).mul(weights.x).add(vec3(sb.x, sb.y, 0).mul(weights.z)).add(vec3(sc.x, 0, sc.y).mul(weights.y)).negate();
    return { crack: blend.z, tone: blend.w.sub(0.5), tilt };
  };
  // The crag by a great fall (chunk-builder.js says where, from minus one down to minus three in the shore's word).
  // There the rock is real fractured geometry flown past close, and the tile's blocks, each a flat rectangle of one
  // tone and tilt, showed as layers of translucent tiles: they are taken off and the crag's own tile laid on.
  // (Its close look is for close to: from across the fjord the wall keeps the same rock as all the rest.)
  const crag = smoothstep(0.0, 0.55, extra.w.add(1).mul(-0.5).clamp(0, 1)).mul(smoothstep(460, 200, lensDistance()));
  const away = crag.oneMinus();
  const quieted = (f, tilt) => ({ crack: f.crack.mul(away), tone: f.tone.mul(away), tilt: f.tilt.mul(float(1).sub(crag.mul(1 - tilt))) });
  // (Sizes that go a whole number of times into 4096 m, with their slant, so nothing jumps when the origin moves.)
  const great = quieted(fracture(4096 / 48, 0.0, 0.0, 0.17, 0.1, false), 0.25);        // slabs and pillars ten to thirty metres
  const block = quieted(fracture(4096 / 176, 0.31, 0.67, 0.2, 0.11, false), 0.1);      // blocks of two to eight metres
  const chip = quieted(fracture(4096 / 736, 0.58, 0.23, 0.2, 0.12, true), 0);          // hand-sized slabs and partings
  // (Sampled only where there is crag, with its gradients worked out outside the branch, so the rest of the wall
  // pays nothing for it.) xyz: the tilt it gives the surface. w: its shade in steps of one, its tone in between.
  const cragTilt = Fn(() => {
    const p = positionWorld;
    const dx = dFdx(p).toVar(), dy = dFdy(p).toVar();
    const out = vec4(0, 0, 0, 0.5).toVar();
    If(crag.greaterThan(0.002), () => {
      const bend = vec2(bendU.mul(0.11), bendV.mul(0.09));
      const a = close.sample(vec2(p.z, p.y).div(8).add(bend)).grad(vec2(dx.z, dx.y).div(8), vec2(dy.z, dy.y).div(8)).toVar();
      const b = close.sample(vec2(p.x, p.y).div(8).add(vec2(0.37, 0.19)).add(bend)).grad(vec2(dx.x, dx.y).div(8), vec2(dy.x, dy.y).div(8)).toVar();
      const c = close.sample(vec2(p.x, p.z).div(8).add(vec2(0.71, 0.53))).grad(vec2(dx.x, dx.z).div(8), vec2(dy.x, dy.z).div(8)).toVar();
      const hard = weights.mul(weights).mul(weights);
      const w = hard.div(hard.x.add(hard.y).add(hard.z));
      const sa = a.xy.sub(0.5).mul(3.33), sb = b.xy.sub(0.5).mul(3.33), sc = c.xy.sub(0.5).mul(3.33);
      const tilt = vec3(0, sa.y, sa.x).mul(w.x).add(vec3(sb.x, sb.y, 0).mul(w.z)).add(vec3(sc.x, 0, sc.y).mul(w.y)).negate();
      const mixed = a.mul(w.x).add(b.mul(w.z)).add(c.mul(w.y));
      out.assign(vec4(tilt, floor(mixed.z.mul(200)).add(mixed.w.clamp(0.001, 0.999))));
    });
    return out;
  })();
  const fineTilt = cragTilt.xyz.mul(crag);
  const fineShade = floor(cragTilt.w).div(200).mul(crag);
  const fineTone = fract(cragTilt.w).sub(0.5).mul(crag);
  // A lookup for the crag laid on from the two sides, upright shapes `wide` by `tall` metres to the tile. (Never
  // along the one skewed coordinate the far wall uses: on a face turned across it, its lines of one value are the
  // contours of the relief, and fine streaks came out as wavy wood grain.)
  const sideways = weights.z.div(weights.x.add(weights.z).add(1e-4));
  const upSides = (wide, tall, ou, ov) => mix(noise.sample(vec2(positionWorld.z.div(wide).add(ou), positionWorld.y.div(tall).add(ov))),
    noise.sample(vec2(positionWorld.x.div(wide).add(ou + 0.37), positionWorld.y.div(tall).add(ov + 0.19))), sideways);
  // Water films on the crag: upright running streaks, thick where the spray soaks it and on the tops of ledges.
  const film = Fn(() => {
    const wetted = float(0).toVar();
    If(crag.greaterThan(0.002), () => {
      const p = positionWorld;
      const run = upSides(16, 128, 0.0, 0.0).g;
      const patch = upSides(32, 32, 0.41, 0.13).r;
      const soak = smoothstep(0.45, 0.68, run.add(data.z.mul(0.16)).add(patch.sub(0.5).mul(0.5)).add(normalGeometry.y.max(0).mul(0.14)));
      wetted.assign(soak.mul(crag).mul(smoothstep(0.9, 4.0, p.y)));
    });
    return wetted;
  })();

  // (One broad lookup, shared by the colour and the normal.)
  const broadAt = noise.sample(vec2(positionWorld.x.mul(0.62).add(positionWorld.z).div(512), positionWorld.y.div(512).add(positionWorld.x.div(1024))));
  const surface = Fn(() => {
    const p = positionWorld;
    const x = p.x, y = p.y, z = p.z;
    const n = normalize(normalGeometry).toVar();
    const forest = data.x, grassIn = data.y, wet = data.z, ao = data.w;
    const couloir = extra.y, scree = extra.z, shoreWord = extra.w;
    // Distance as the lens sees it: through a long lens the far wall shows what is near through a wide one.
    const dist = lensDistance().toVar();
    // How close: partings and block tones belong to the near rock only.
    const mediumRange = smoothstep(480, 110, dist).toVar();
    const micro = smoothstep(130, 32, dist).toVar();

    const w = weights;
    const tri = (scale) => noise.sample(vec2(z, y).div(scale)).mul(w.x)
      .add(noise.sample(vec2(x, y).div(scale).add(vec2(0.37, 0.11))).mul(w.z))
      .add(noise.sample(vec2(x, z).div(scale).add(vec2(0.71, 0.53))).mul(w.y));
    // A horizontal coordinate that runs along walls facing any way, for features stretched up or across.
    const along = x.mul(0.62).add(z).toVar();
    const big = broadAt.toVar();
    const mid = tri(128).toVar();
    const small = tri(32).toVar();
    // (Laid on from three sides: any single skewed lookup draws hatching down the slopes.)
    const grain = tri(8).toVar();
    // Fine grain fades to its average before it can crawl or speckle.
    grain.assign(mix(vec3(0.5).xyzz, grain, smoothstep(420, 60, dist).mul(0.75).add(0.25)));
    const warp = noise.sample(vec2(along.div(1024), y.div(1024))).r.toVar();

    // ---------------------------------------------------------------- gneiss, in broad zones of colour
    // (Zones of colour change from one block to the next, never in a soft airbrushed cloud.)
    const jointed = great.tone.mul(0.34).add(block.tone.mul(0.16)).toVar();
    const rock = mix(col(0x4b4f56), col(0x857d70), smoothstep(0.43, 0.57, big.r.add(jointed.mul(0.7)))).toVar();
    // Dipping courses of darker and paler rock, tens of metres thick, bent over long distances.
    const courseY = y.add(z.mul(0.1875)).add(x.mul(0.06)).add(warp.sub(0.5).mul(150)).toVar();
    const course = noise.sample(vec2(along.div(1024).add(0.43), courseY.div(256))).r;
    rock.mulAssign(course.sub(0.5).mul(0.78).add(1));
    // Paler rock where a slab has come away, tall rather than wide, soft within and ragged at its edges.
    const scarField = noise.sample(vec2(along.div(128).add(0.19), y.div(512).add(courseY.div(1024)))).r;
    const scar = smoothstep(0.69, 0.73, scarField.add(jointed.mul(0.5)).add(small.g.sub(0.5).mul(0.1)).add(grain.r.sub(0.5).mul(0.05))).toVar();
    rock.assign(mix(rock, col(0xa49a88), scar.mul(grain.g.mul(0.5).add(0.42))));
    // Rust and ochre where iron weeps out, in patches that spread downward.
    const rusty = noise.sample(vec2(along.div(256).add(0.13), y.div(256).add(0.41))).r;
    const ochre = smoothstep(0.58, 0.64, rusty.add(jointed.mul(0.45)).add(small.g.sub(0.5).mul(0.16)).add(grain.a.sub(0.5).mul(0.08)));
    rock.assign(mix(rock, rock.mul(vec3(1.44, 1.03, 0.66)), ochre.mul(grain.g.mul(0.6).add(0.4))));
    // Great weathered tracts gone dark with black lichen and damp, brown-purple against the grey.
    const darkField = noise.sample(vec2(along.div(512).add(0.63), y.div(512).add(0.27))).g;
    const tract = smoothstep(0.56, 0.6, darkField.add(jointed.mul(0.42)).add(mid.g.sub(0.5).mul(0.16)).add(small.r.sub(0.5).mul(0.08))).mul(scar.oneMinus());
    rock.assign(mix(rock, rock.mul(vec3(0.55, 0.53, 0.55)), tract.mul(0.72)));
    // The black stripes of a Norwegian wall: broad washes down which rain has run for ages, darkest in the
    // middle, a few metres to a few tens wide.
    const washAt = noise.sample(vec2(along.add(courseY.mul(0.06)).div(128).add(0.07), y.div(1024).add(0.31))).g;
    const washOn = noise.sample(vec2(along.div(256).add(0.57), y.div(256).add(0.11))).r;
    const wash = smoothstep(0.55, 0.7, washAt.add(mid.b.sub(0.5).mul(0.16))).mul(smoothstep(0.38, 0.62, washOn)).mul(smoothstep(0.82, 0.4, abs(n.y))).toVar();
    rock.assign(mix(rock, rock.mul(vec3(0.46, 0.47, 0.52)), wash.mul(grain.r.mul(0.4).add(0.62))));
    // Block by block: every broken face weathers its own way.
    // (How far each size of block carries: by how large it shows. The mipmaps do the rest.)
    const farRange = smoothstep(2200, 500, dist).toVar();
    const blockRange = smoothstep(1500, 420, dist).toVar();
    rock.mulAssign(great.tone.mul(farRange.mul(0.22).add(0.18)).add(1));
    // (Close to, the blocks' own tones ease off: there the edges and steps say block, and flat squares of tone
    // would say tiles.)
    const apart = smoothstep(35, 190, dist).mul(0.65).add(0.35);
    rock.mulAssign(block.tone.mul(0.43).mul(blockRange.mul(0.75).add(0.25)).mul(apart).add(1));
    rock.mulAssign(chip.tone.mul(0.22).mul(micro).add(1));
    // Foliation: thin bands dipping across the walls, offset from block to block and faint over long stretches.
    const bedY = courseY.add(great.tone.mul(9)).toVar();
    const bandB = noise.sample(vec2(along.div(256).add(0.31), bedY.div(64))).g;
    const banded = smoothstep(0.34, 0.68, mid.g);
    rock.mulAssign(bandB.sub(0.5).mul(0.34).mul(banded).add(1));
    // Pale and olive lichen on the open faces, crisp-edged.
    const lichen = smoothstep(0.62, 0.7, small.g.add(chip.tone.mul(0.22).mul(micro))).mul(smoothstep(0.44, 0.6, mid.b))
      .mul(smoothstep(0.4, 0.62, big.g));
    rock.assign(mix(rock, mix(col(0x959a8a), col(0x77783f), smoothstep(0.45, 0.62, mid.a)), lichen.mul(0.44).mul(mediumRange.mul(0.6).add(0.4))));

    // ---------------------------------------------------------------- water stripes, each from its own seep
    const upright = smoothstep(0.8, 0.36, abs(n.y));
    const runs = noise.sample(vec2(along.div(32).add(warp.mul(0.7)), y.div(256))).g.toVar();
    // A sideways drift that changes on the way down only (a drift that changed across would split each stain
    // into a bundle of parallel lines).
    const drift = noise.sample(vec2(along.div(512).add(0.19), y.div(64)));
    const wander = warp.sub(0.5).mul(12).add(drift.r.sub(0.5).mul(9)).add(drift.b.sub(0.5).mul(2.4));
    const stain = (cell, offset, share0) => {
      const q = along.add(wander).div(cell).add(offset);
      const i = floor(q);
      // 4096 m holds a whole number of cells, so the same seep keeps its place when the origin moves.
      const id = i.sub(floor(i.div(4096 / cell)).mul(4096 / cell));
      const rnd = (k) => fract(sin(id.mul(12.9898).add(k)).mul(4375.8545));
      const lateral = fract(q).sub(rnd(1.7).mul(0.5).add(0.25)).mul(cell);
      const source = rnd(4.1).mul(500).add(45).add(small.r.sub(0.5).mul(26));
      const long = rnd(7.3).mul(rnd(7.3)).mul(300).add(46);
      const down = source.sub(y);
      const share = down.div(long).clamp(0, 1);
      const half = rnd(2.9).mul(cell * 0.24).add(1.2).mul(share.mul(0.9).add(0.55));
      const ragged = mid.b.sub(0.5).mul(half.mul(0.8)).add(grain.r.sub(0.5).mul(1.3)).add(small.g.sub(0.5).mul(half.mul(0.9)));
      const body = smoothstep(half.mul(1.15), half.mul(0.05), abs(lateral.add(ragged)));
      return body.mul(smoothstep(-1.5, 3.5, down)).mul(smoothstep(1.0, 0.4, share)).mul(smoothstep(share0, share0 - 0.12, rnd(9.2)));
    };
    const streak = max(max(stain(32, 0.0, 0.74), stain(16, 0.37, 0.6).mul(0.8)), stain(64, 0.71, 0.55).mul(0.78))
      .mul(upright).mul(smoothstep(0.24, 0.7, runs).mul(0.78).add(0.4)).clamp(0, 1).toVar();
    rock.assign(mix(rock, col(0x23252b), streak.mul(0.8)));
    // Pale mineral tracks beside some of them.
    const pale = max(stain(32, 0.53, 0.66), stain(64, 0.19, 0.5)).mul(upright).mul(streak.oneMinus()).mul(smoothstep(0.46, 0.64, mid.g));
    rock.assign(mix(rock, col(0xbab19f), pale.mul(0.68)));

    // ---------------------------------------------------------------- partings and joints, near only
    const sound = smoothstep(0.46, 0.62, big.b).mul(0.55).oneMinus().toVar();     // low on the great sound slabs
    const shattered = smoothstep(0.38, 0.6, small.r.mul(0.55).add(mid.r.mul(0.45))).toVar();
    const cracks = great.crack.mul(farRange.mul(0.36).add(0.52)).mul(sound.mul(0.4).add(0.6))
      .add(block.crack.mul(blockRange.mul(0.47)).mul(shattered.mul(0.7).add(0.3)).mul(sound))
      .add(chip.crack.mul(0.6).mul(micro).mul(shattered)).clamp(0, 1).toVar();
    // (Brightened by what the seams take on average, so the wall as a whole is no darker for having them.)
    rock.mulAssign(float(1.12).sub(cracks.mul(0.68)));
    rock.mulAssign(grain.b.sub(0.5).mul(0.26).add(1));
    // No face is one flat tone: weathering a few metres across mottles it, and thin seeps run straight down it.
    rock.mulAssign(small.g.sub(0.5).mul(0.34).add(1));
    const thread = noise.sample(vec2(along.add(warp.mul(5.0)).add(mid.g.mul(2.2)).div(32).add(0.83), y.div(256).add(0.19))).b.toVar();
    const steep = smoothstep(0.62, 0.3, abs(n.y));
    rock.mulAssign(float(1).sub(smoothstep(0.56, 0.72, thread.add(small.r.sub(0.5).mul(0.2))).mul(steep).mul(0.34))
      .add(smoothstep(0.36, 0.22, thread).mul(steep).mul(smoothstep(0.42, 0.62, mid.a)).mul(0.3)));
    // Under every overhang and in every recess the rock is darker (lichen and damp, as well as less sky).
    rock.mulAssign(mix(float(0.62), float(1.07), smoothstep(0.42, 0.9, ao)));
    // Close to, the rock reads as broken beds even where no sun reaches it: a dark seam under every lip that
    // overhangs and a paler edge on the step above.
    const tip = block.tilt.y.mul(blockRange.mul(0.7)).add(chip.tilt.y.mul(micro).mul(0.8)).toVar();
    rock.mulAssign(float(1).sub(smoothstep(0.08, 0.3, tip.negate()).mul(small.r.mul(0.3).add(0.08))).add(smoothstep(0.08, 0.3, tip).mul(0.14)));
    // Faces that lean up take the sky and undersides lose it. Painted in as well as lit, so the blocks still
    // read where only the soft light of the sky reaches them.
    const lean = great.tilt.y.mul(farRange.mul(0.3).add(0.12)).add(block.tilt.y.mul(blockRange).mul(0.3)).add(chip.tilt.y.mul(micro).mul(0.28));
    rock.mulAssign(float(1).add(lean).add(smoothstep(0.06, -0.36, n.y).mul(-0.34)).add(smoothstep(0.24, 0.72, n.y).mul(0.3)).clamp(0.45, 1.55));

    // ---------------------------------------------------------------- moss, heather and pasture
    const farmland = grassIn.sub(2).clamp(0, 1).toVar();
    const pasture = grassIn.sub(1).clamp(0, 1).toVar();
    const mossBase = grassIn.min(2).clamp(0, 1);
    // Cushions of every size, feathered into the rock at their edges: never one flat patch with a cut outline.
    const cushion = grain.a.oneMinus().mul(0.34).add(small.b.mul(0.34)).add(grain.r.mul(0.32)).toVar();
    const turf = smoothstep(0.34, 0.86, n.y.add(small.r.sub(0.5).mul(0.55)).add(grain.r.sub(0.5).mul(0.3)));
    const mossColor = mix(col(0x2c361a), col(0x6a682f), smoothstep(0.34, 0.66, mid.b.add(grain.g.sub(0.5).mul(0.3))))
      .mul(cushion.mul(1.1).add(0.34));
    const mossy = mossBase.mul(turf).mul(smoothstep(0.28, 0.66, cushion.add(mossBase.mul(0.16)))).toVar();
    // Moss and heather in the partings and tucked under every step, even where it is too steep for trees.
    // (On footing only, and mostly about the colonies: dabbed over the sheer faces it reads as spots.)
    const tuft = smoothstep(0.5, 0.66, small.r.mul(0.42).add(mid.g.mul(0.3)).add(cushion.mul(0.28)))
      .mul(smoothstep(0.2, 0.52, n.y.add(cracks.mul(0.24)))).mul(smoothstep(0.0, 0.3, forest).mul(0.65).add(0.35))
      .mul(smoothstep(580, 380, y)).mul(smoothstep(2.4, 6, y));
    const heather = mix(mossColor, col(0x4c4026).mul(grain.g.mul(0.7).add(0.62)), smoothstep(0.5, 0.64, mid.a));
    rock.assign(mix(rock, heather, max(mossy, tuft.mul(0.78))));
    // Village pasture: a patchwork of small fields (mown, standing, hay, a strip of turned earth) with rank grass
    // along their edges, laid out on the ground itself.
    const plotW = noise.sample(vec2(x.div(128), z.div(128))).rg.sub(0.5);
    const px = x.mul(0.883).add(z.mul(0.469)).add(plotW.x.mul(7)), pz = z.mul(0.883).sub(x.mul(0.469)).add(plotW.y.mul(7));
    const row = floor(pz.div(26));
    const colx = px.div(37).add(fract(sin(row.mul(91.17)).mul(4375.85)));
    const plot = fract(sin(floor(colx).mul(12.9898).add(row.mul(78.233))).mul(43758.545));
    const plotEdge = min(abs(fract(colx).sub(0.5)).oneMinus().sub(0.5).mul(37), abs(fract(pz.div(26)).sub(0.5)).oneMinus().sub(0.5).mul(26));
    const crop = mix(mix(col(0x4b6429), col(0x6d8433), smoothstep(0.2, 0.3, plot)),
      mix(col(0x95894a), col(0x5a4a32), smoothstep(0.86, 0.9, plot)), smoothstep(0.62, 0.68, plot));
    const furrow = sin(px.add(plot.mul(40)).mul(2.1)).mul(smoothstep(420, 90, dist)).mul(0.07).add(1);
    // Only some boundaries are banks of rank grass and bushes, broken along their length; the rest are where one
    // field's colour gives way to the next.
    const hedge = smoothstep(1.9, 0.4, plotEdge.add(grain.r.sub(0.5).mul(1.8))).mul(smoothstep(0.46, 0.62, small.b.mul(0.6).add(mid.a.mul(0.4))));
    // (Never a smooth lawn: bare trodden earth, rank grass gone to seed and dug plots break every field.)
    const village = mix(crop.mul(furrow), col(0x3c4c1e).mul(grain.a.oneMinus().mul(0.7).add(0.5)), hedge.mul(0.85)).toVar();
    village.assign(mix(village, col(0x5e5139), smoothstep(0.58, 0.68, small.g.add(grain.r.sub(0.5).mul(0.24))).mul(0.82)));
    village.assign(mix(village, col(0x6f6a3c), smoothstep(0.55, 0.68, mid.r.add(grain.g.sub(0.5).mul(0.3))).mul(0.7)));
    village.assign(mix(village, col(0x252f16), smoothstep(0.6, 0.72, small.b.mul(0.5).add(mid.g.mul(0.5))).mul(0.75)));
    village.mulAssign(small.r.sub(0.5).mul(0.5).add(1).mul(grain.b.mul(0.5).add(0.75)).mul(small.a.oneMinus().mul(0.34).add(0.82)));
    // The farm's own meadow on its slope: rough old grass, muted, never one green for long and never laid out in
    // squares. Broad patches where it was mown or has gone to hay, rushes in the wet hollows, tussocks and cropped
    // turf at the size of grass, stony knuckles showing through, and the one track winding down through it.
    const sward = mix(col(0x47551f), col(0x70742f), smoothstep(0.36, 0.64, mid.g.add(small.g.sub(0.5).mul(0.35)))).toVar();
    sward.assign(mix(sward, col(0x948044), smoothstep(0.54, 0.66, mid.r.add(small.r.sub(0.5).mul(0.4)).add(grain.g.sub(0.5).mul(0.14))).mul(0.82)));
    sward.assign(mix(sward, col(0x2b3519), smoothstep(0.58, 0.7, mid.b.mul(0.45).add(small.g.mul(0.55))).mul(0.8)));
    sward.assign(mix(sward, col(0x5c4a2c), smoothstep(0.62, 0.74, small.b.mul(0.5).add(mid.a.mul(0.5))).mul(0.6)));
    // Tussocks and cropped turf: clumps of two sizes, each lighter on one side than the other.
    const fine = smoothstep(560, 150, dist);
    sward.mulAssign(small.r.sub(0.5).mul(0.5).add(1).mul(small.b.sub(0.5).mul(fine.mul(0.7).add(0.4)).add(1))
      .mul(grain.b.sub(0.5).mul(fine.mul(0.7)).add(1)).mul(grain.a.oneMinus().sub(0.5).mul(0.4).add(1)));
    sward.mulAssign(small.g.sub(0.5).mul(0.42).add(1));
    const knuckle = smoothstep(0.66, 0.72, small.g.mul(0.42).add(small.a.oneMinus().mul(0.38)).add(grain.b.mul(0.2)));
    sward.assign(mix(sward, mix(col(0x5c594e), col(0x8f8b7c), small.b), knuckle.mul(0.66)));
    const trodden = smoothstep(0.14, 0.62, extra.y.add(grain.r.sub(0.5).mul(0.5)).add(small.b.sub(0.5).mul(0.24)));
    const earth = mix(col(0x6d5f49), col(0x8d7d62), small.g).mul(grain.b.mul(0.5).add(0.74));
    // (Two ruts worn bare with grass left between them.)
    const fields = mix(sward, earth, trodden.mul(mix(float(0.55), float(0.96), smoothstep(0.34, 0.62, extra.y))));
    const onFarm = smoothstep(1.2, 1.8, shoreWord);
    const meadow = mix(village, fields, onFarm);
    const brokenIn = small.r.sub(0.5).mul(0.7).add(grain.g.sub(0.5).mul(0.5)).add(mid.g.sub(0.5).mul(0.4)).mul(onFarm);
    const sown = mix(pasture, farmland, onFarm);
    rock.assign(mix(rock, meadow, smoothstep(0.1, 0.8, sown.add(brokenIn.mul(sown.oneMinus().mul(1.6).add(0.1))))
      .mul(smoothstep(0.34, 0.7, n.y.add(grain.r.sub(0.5).mul(0.26)).add(onFarm.mul(0.28))))));

    // ---------------------------------------------------------------- scree: broken stone in the chutes
    // Weathered stone, close in tone to the wall it fell from, with scrub rooting through it. (Paler, harder
    // contrasted blocks read as a checkerboard from across the fjord.)
    const stones = mix(col(0x47443f), col(0x5f5b54), smoothstep(-0.28, 0.28, block.tone.mul(0.5).add(chip.tone.mul(micro).mul(0.4))))
      .mul(float(1).sub(block.crack.mul(0.3).add(chip.crack.mul(micro).mul(0.3)).clamp(0, 1))).mul(small.b.mul(0.3).add(0.85));
    const rubble = mix(stones, col(0x333f20).mul(grain.b.mul(0.5).add(0.75)), smoothstep(0.46, 0.68, small.g.add(grain.g.sub(0.5).mul(0.3))));
    const talus = smoothstep(0.3, 0.74, scree.add(small.r.sub(0.5).mul(0.55)).add(grain.r.sub(0.5).mul(0.24))).mul(farmland.oneMinus()).toVar();
    rock.assign(mix(rock, rubble, talus.mul(0.84)));

    // ---------------------------------------------------------------- the canopy and the scrub under it
    // One continuous mat of shrub and low wood wherever a colony holds, its edge frayed into clumps against the
    // bare rock, with only a few stray clumps just beyond it. Inside, crowns of two sizes are lit on top and dark
    // at their skirts.
    const flatness = smoothstep(0.66, 0.86, abs(n.y));
    const leafAt = mix(vec2(along, y.mul(0.82).add(x.mul(0.21))), vec2(x, z), flatness).add(vec2(small.g.sub(0.5).mul(2.4), small.r.sub(0.5).mul(2.4)));
    const cellsA = noise.sample(leafAt.div(128));                                   // clumps about five metres
    const cellsUp = noise.sample(leafAt.add(vec2(0.55, 1.35)).div(128)).a;
    const cellsB = noise.sample(leafAt.div(64).add(vec2(0.37, 0.61))).a;            // and under three
    const frayed = forest.add(small.r.sub(0.5).mul(0.34)).add(grain.g.sub(0.5).mul(0.24)).add(float(0.42).sub(cellsA.a).mul(0.36)).toVar();
    const mat = smoothstep(0.3, 0.41, frayed);
    const stray = smoothstep(0.28, 0.16, cellsB).mul(smoothstep(0.16, 0.3, forest)).mul(0.66);
    const cover = max(mat, stray).toVar();
    // Lit from above: where the next point up lies farther from the clump's middle, this is its top.
    const crownTop = cellsUp.sub(cellsA.a).mul(4.2).add(0.5).clamp(0, 1);
    const stand = noise.sample(vec2(x.add(y), z).div(256).add(vec2(0.21, 0.4))).g;
    const birch = smoothstep(0.45, 0.62, stand.add(cellsA.r.sub(0.5).mul(0.2))).mul(smoothstep(430, 150, y));
    const greens = mix(mix(col(0x202a1a), col(0x2f381d), smoothstep(0.4, 0.62, mid.g)), mix(col(0x3b4a20), col(0x55592a), smoothstep(0.42, 0.6, small.g)), birch).toVar();
    greens.assign(mix(greens, col(0x453b26), smoothstep(0.61, 0.72, mid.a.add(small.b.sub(0.5).mul(0.2))).mul(0.8)));
    // Moss, heather and dwarf willow between the crowns and out to the edge of the mat.
    const under = mix(col(0x515f30), col(0x7c6e3a), smoothstep(0.42, 0.62, small.b.add(grain.a.sub(0.5).mul(0.3))));
    greens.assign(mix(greens, under, smoothstep(0.62, 0.4, frayed.sub(crownTop.mul(0.12))).mul(0.75)));
    const canopy = greens.mul(crownTop.mul(1.04).add(0.4)).mul(grain.r.mul(0.7).add(0.65)).toVar();
    // Up close the ground under the real crowns is a floor of scrub, moss, litter and stones, not a flat stain.
    const closeBy = smoothstep(420, 110, dist);
    const shrubby = smoothstep(0.4, 0.6, small.b.mul(0.5).add(grain.g.mul(0.5)));
    const floorColor = mix(col(0x232a18), mix(col(0x3a4723), col(0x55502f), smoothstep(0.42, 0.62, small.g)), shrubby)
      .mul(grain.b.mul(0.8).add(0.6)).mul(crownTop.mul(0.5).add(0.74));
    const stony = smoothstep(0.58, 0.68, grain.a.oneMinus().mul(0.5).add(small.r.mul(0.5)));
    canopy.assign(mix(canopy, mix(floorColor, rock.mul(0.5), stony.mul(0.6)), closeBy.mul(0.78)));
    // Close to, it is a mat the rock shows through in partings and bare knuckles.
    const gaps = smoothstep(0.34, 0.6, grain.g.mul(0.6).add(small.b.mul(0.4)).add(forest.sub(0.5).mul(0.35)));
    const c = mix(rock, canopy, cover.mul(mix(float(0.94), gaps.mul(0.7).add(0.26), closeBy)).mul(farmland.oneMinus())).toVar();

    const walling = smoothstep(2.4, 2.8, shoreWord);
    c.assign(mix(c, mix(col(0x6e6c64), col(0xa8a597), smoothstep(0.36, 0.66, grain.g.mul(0.5).add(small.b.mul(0.5))))
      .mul(smoothstep(0.1, 0.9, n.y).mul(0.4).add(0.72)), walling.mul(0.85)));

    // ---------------------------------------------------------------- wet rock by the falls
    const soaked = smoothstep(0.07, 0.72, wet.add(mid.r.sub(0.5).mul(0.34)).add(runs.sub(0.5).mul(0.42)).add(small.g.sub(0.5).mul(0.16))).toVar();
    c.assign(mix(c, c.mul(vec3(0.5, 0.53, 0.58)).mul(block.tone.mul(0.12).add(great.tone.mul(0.14)).add(thread.sub(0.5).mul(0.8)).add(grain.r.sub(0.5).mul(0.7)).add(1.03)),
      soaked.mul(cover.mul(0.7).oneMinus())));
    // Bright green moss thrives on the spray at the edge of the soaked ground.
    const damp = smoothstep(0.08, 0.34, wet).mul(smoothstep(0.76, 0.38, wet)).mul(smoothstep(0.46, 0.68, small.g.mul(0.5).add(cushion.mul(0.5))))
      .mul(smoothstep(-0.05, 0.4, n.y.add(cracks.mul(0.3))));
    c.assign(mix(c, col(0x384a1a).mul(cushion.mul(0.9).add(0.5)), damp.mul(0.74)));

    // Stripe on tract on soaking must not stack up to black: wet rock is still stone, with its blocks and grain.
    // (Closer to, a little higher still, so that cracks and blocks have something to be dark against.)
    const least = vec3(0.064, 0.066, 0.076).mul(block.tone.mul(1.1).add(chip.tone.mul(micro).mul(0.9)).add(grain.r.mul(0.9)).add(0.55))
      .mul(float(1).sub(cracks.mul(0.6))).mul(micro.mul(0.5).add(1));
    c.assign(max(c, least.mul(cover.mul(0.5).oneMinus())));

    // The crag, close to: dark wet gneiss in its own blocks and seams, with paler dry faces where the spray does
    // not reach, rusty weeps, and cushions of moss only where a ledge gives them footing.
    If(crag.greaterThan(0.002), () => {
      const stripe = upSides(32, 128, 0.29, 0.0).g;
      const tall = upSides(32, 72, 0.11, 0.31).r;
      const patchy = tall.mul(0.62).add(small.g.mul(0.38));
      const stone = mix(col(0x4d4f50), col(0x817c70), smoothstep(0.46, 0.62, patchy.add(stripe.sub(0.5).mul(0.35)))).toVar();
      stone.assign(mix(stone, col(0x6b5238), smoothstep(0.6, 0.72, mid.b.mul(0.5).add(small.r.mul(0.5))).mul(0.6)));
      stone.assign(mix(stone, col(0x8c8b80), smoothstep(0.66, 0.74, small.a.oneMinus().mul(0.3).add(small.b.mul(0.45)).add(grain.g.mul(0.25))).mul(0.55)));
      stone.mulAssign(mix(float(1), float(0.62), smoothstep(0.5, 0.64, stripe)));
      // Thin upright seeps and pale scratches down the faces, a hand to a stride wide.
      const vein = upSides(8, 64, 0.61, 0.07).b;
      stone.mulAssign(float(1).sub(smoothstep(0.58, 0.72, vein).mul(0.34)).add(smoothstep(0.34, 0.2, vein).mul(0.22)));
      stone.mulAssign(fineTone.mul(1.15).add(1).mul(grain.b.sub(0.5).mul(0.3).add(1)));
      stone.mulAssign(float(1).sub(film.mul(0.26)));
      const mossOn = smoothstep(0.3, 0.62, n.y.add(small.r.sub(0.5).mul(0.55)).add(grain.r.sub(0.5).mul(0.25)).add(data.y.mul(0.12)))
        .mul(smoothstep(0.42, 0.66, cushion)).mul(smoothstep(0.42, 0.62, mid.a.add(small.r.sub(0.5).mul(0.5)))).mul(smoothstep(1.8, 5, y));
      stone.assign(mix(stone, mix(col(0x222e13), col(0x55561f), smoothstep(0.38, 0.62, grain.g)).mul(cushion.add(0.45)), mossOn.mul(0.85)));
      stone.mulAssign(float(1.03).sub(fineShade.mul(0.32)));
      stone.mulAssign(upSides(8, 8, 0.52, 0.27).b.sub(0.5).mul(0.42).add(1));
      c.assign(mix(c, stone, crag));
    });

    // ---------------------------------------------------------------- the shore: only a dark, broken tide line
    // Above it a ragged black crust of lichen and weed with a brown line at the top of the weed; below it soaked
    // rock; nowhere a pale beach or a bright edge.
    const lift = small.g.sub(0.5).mul(1.9).add(mid.b.sub(0.5).mul(1.4)).add(grain.g.sub(0.5).mul(0.55)).toVar();
    const crust = smoothstep(5.4, 2.0, y.sub(lift.mul(2.1))).mul(cover.mul(0.6).oneMinus()).mul(farmland.oneMinus());
    c.assign(mix(c, c.mul(0.36).add(col(0x12140e).mul(0.5)), crust.mul(smoothstep(0.28, 0.58, mid.r.add(block.tone.mul(0.5))).mul(0.62).add(0.34))));
    const rim = smoothstep(0.34, 0.04, abs(y.sub(1.35).sub(lift.mul(0.45))));
    c.assign(mix(c, col(0x4a3716).mul(grain.b.mul(0.7).add(0.6)), rim.mul(smoothstep(0.4, 0.6, small.b)).mul(0.6)));
    const tide = smoothstep(1.25, 0.7, y.sub(lift.mul(0.6))).toVar();
    const weed = mix(col(0x15140d), col(0x2a220f), smoothstep(0.4, 0.62, small.b));
    c.assign(mix(c, mix(c.mul(0.3), weed, smoothstep(0.42, 0.66, grain.r.mul(0.5).add(small.r.mul(0.5))).mul(0.75)), tide));
    c.mulAssign(mix(float(1), float(0.82), smoothstep(5.5, 1.0, y).mul(smoothstep(-0.2, -0.8, shoreWord))));

    // ---------------------------------------------------------------- snow: in the couloirs first, then the tops
    // Never a smooth cap poured over the rim: it lies in the gullies in streaks that run down with them, along the
    // tops of the ledges and in the hollows, and the wind has scoured the shoulders so that the rock stands through
    // it in ribs, joints and dark patches with ragged edges.
    const line = y.add(big.g.sub(0.5).mul(150)).add(mid.r.sub(0.5).mul(80)).toVar();
    const ragged = small.r.sub(0.5).mul(0.44).add(mid.g.sub(0.5).mul(0.36)).add(grain.r.sub(0.5).mul(0.14)).toVar();
    // (The stains' own runs, and the thin seeps, carry the snow down the wall too.)
    const chute = runs.mul(0.62).add(thread.mul(0.38)).toVar();
    const lying = smoothstep(380, 520, line).mul(smoothstep(0.06, 0.52, couloir.add(ragged.mul(0.62))))
      .mul(smoothstep(-0.24, 0.2, n.y.add(ragged.mul(0.4))));
    const cap = smoothstep(540, 700, line).mul(smoothstep(-0.02, 0.5, n.y.add(ragged.mul(0.9))));
    const ledges = smoothstep(460, 640, line).mul(smoothstep(0.24, 0.66, n.y.add(ragged.mul(0.5))));
    const streaked = smoothstep(430, 600, line).mul(smoothstep(0.54, 0.68, chute.add(grain.g.sub(0.5).mul(0.1))))
      .mul(smoothstep(-0.2, 0.3, n.y.add(ragged.mul(0.5)))).mul(0.86);
    const amount = max(max(cap, lying), max(ledges, streaked)).toVar();
    // What stands proud or faces down sheds it; the flat tops of the steps hold it.
    const scoured = smoothstep(0.5, 0.68, small.b.mul(0.45).add(mid.a.mul(0.25)).add(chute.oneMinus().mul(0.3)));
    const drifted = amount.sub(scoured.mul(0.34)).add(great.tilt.y.mul(0.55)).add(block.tilt.y.mul(blockRange).mul(0.4))
      .sub(great.crack.mul(0.2)).sub(block.crack.mul(blockRange).mul(0.22)).add(grain.r.sub(0.5).mul(0.24)).add(small.g.sub(0.5).mul(0.2));
    const knobs = smoothstep(0.55, 0.64, mid.g.mul(0.58).add(small.g.mul(0.42)).sub(block.tone.mul(0.22)).sub(great.tone.mul(0.12)));
    const snow = smoothstep(0.34, 0.58, drifted).mul(smoothstep(0.04, 0.2, amount)).mul(knobs.mul(0.9).oneMinus()).toVar();
    // Old snow: a little grey where it thins, dimpled and streaked by the wind, never one even white.
    const driftTone = mix(col(0xb7c1d2), col(0xe1e5ec), smoothstep(0.36, 0.64, mid.r.add(great.tilt.y.mul(0.6)).add(small.r.sub(0.5).mul(0.4))));
    c.assign(mix(c, driftTone.mul(small.b.mul(0.2).add(0.9)).mul(grain.b.mul(0.14).add(0.93)).mul(mix(float(0.86), float(1.02), smoothstep(0.4, 0.8, drifted))), snow));
    return c;
  })();

  const haze = valleyHaze(atmosphere);
  // (One node used twice, so the albedo is worked out once.)
  const albedo = surface;
  material.colorNode = albedo.mul(haze.amount.oneMinus());

  // Water-darkened rock is glossy and catches the low sun in small glints.
  const wetness = smoothstep(0.12, 0.75, data.z.add(chip.tone.mul(0.3)));
  // (At the waterline itself hardly any: a glossy lip there drew a bright ruled line along the whole shore.)
  material.roughnessNode = Fn(() => {
    const low = smoothstep(1.7, 0.6, positionWorld.y).mul(0.1);
    return mix(mix(float(0.93), float(0.74), wetness).sub(low).sub(block.tone.mul(0.1).mul(wetness)), float(0.44), film);
  })();
  material.glossNode = mix(wetness.mul(smoothstep(0.6, 3.5, positionWorld.y)).mul(0.32).add(0.07), float(0.24), film);

  material.normalNode = Fn(() => {
    const p = positionWorld;
    const n = normalize(normalGeometry).toVar();
    const w = weights;
    const dist = lensDistance();
    // Detail that would shimmer is faded out as it shrinks below a pixel.
    const nearA = smoothstep(150, 30, dist);
    const forest = data.x;
    const bare = float(1).sub(forest.mul(0.6));
    // Water has worn the rock under the falls smoother than the dry faces.
    const worn = float(1).sub(data.z.mul(0.45));
    // Some stretches are one sound slab and some are shattered.
    const sound = smoothstep(0.4, 0.6, broadAt.b).mul(0.86).oneMinus();
    n.addAssign(great.tilt.mul(smoothstep(1800, 400, dist).mul(0.3).add(0.75)).mul(bare).mul(sound.mul(0.5).add(0.5)));
    // (Soaked rock is water-worn: its little beds hardly stand out, where on dry rock they are sharp.)
    const closest = smoothstep(190, 55, dist);
    const dry = smoothstep(0.2, 0.75, data.z).mul(0.6).oneMinus();
    n.addAssign(block.tilt.mul(smoothstep(1500, 420, dist)).mul(bare).mul(worn).mul(sound.mul(0.4).add(0.6)).mul(closest.mul(0.42).add(0.75)).mul(dry));
    n.addAssign(chip.tilt.mul(nearA).mul(bare).mul(worn).mul(closest.mul(0.4).add(0.5)).mul(dry));
    const bump = (scale, offset) => {
      const a = slopes.sample(vec2(p.z, p.y.mul(1.5)).div(scale).add(offset)).xy.sub(0.5);
      const b = slopes.sample(vec2(p.x, p.y.mul(1.5)).div(scale).add(offset.add(0.37))).xy.sub(0.5);
      const c = slopes.sample(vec2(p.x, p.z).div(scale).add(offset.add(0.71))).xy.sub(0.5);
      return vec3(0, a.y, a.x).mul(w.x).add(vec3(b.x, b.y, 0).mul(w.z)).add(vec3(c.x, 0, c.y).mul(w.y));
    };
    n.addAssign(fineTilt.mul(smoothstep(260, 90, dist).mul(0.45).add(0.4)));
    // A little unevenness between the joints, and the knotted surface of scrub where the ground is overgrown.
    const meadowGround = data.y.sub(2).clamp(0, 1);
    n.addAssign(bump(8, vec2(0.19, 0.47)).mul(smoothstep(260, 50, dist)).mul(forest.mul(0.9).add(data.y.min(1).mul(0.5)).add(0.1)).mul(away));
    // (Along the shore and up the slope only: with the distance inland mixed in, the lumps drew out into strokes.)
    const hummock = slopes.sample(vec2(p.z.div(32).add(0.43), p.y.div(16))).xy.sub(0.5);
    n.addAssign(vec3(0, hummock.y, hummock.x).mul(meadowGround).mul(smoothstep(900, 220, dist).mul(1.15)));

    return transformNormalToView(normalize(n));
  })();

  // The terminator follows the broken rock instead of running straight across it.
  const raggedEdge = noise.sample(vec2(positionWorld.x.mul(0.62).add(positionWorld.z).div(64), positionWorld.y.div(32))).g.sub(0.5).mul(0.016);
  // The bedding takes the low sun off in lines and blocks: dark under each bed's lip and along the open
  // partings, so that a lit flank is a stack of broken faces and never one smooth glowing vein.
  const lensFar = smoothstep(1700, 400, lensDistance());
  const parting = great.crack.mul(0.62).add(block.crack.mul(smoothstep(1100, 250, lensDistance()).mul(0.46))).clamp(0, 1);
  const lip = smoothstep(0.1, 0.3, great.tilt.y.negate().add(block.tilt.y.negate().mul(smoothstep(900, 200, lensDistance()))));
  // (Not where the snow lies: it covers the beds.)
  const broke = max(parting, lip).mul(lensFar.mul(0.78)).mul(float(1).sub(data.x.mul(0.7))).mul(float(1).sub(data.y.min(1)))
    .mul(smoothstep(560, 430, positionWorld.y));
  // On the farm's meadow the shadow's edge is broad and wanders: a hard edge across open grass reads as a decal.
  const onMeadow = data.y.sub(2).mul(3).clamp(0, 1);
  const drifted = extra.x.add(raggedEdge.mul(onMeadow.mul(3.5).add(1))).add(broadAt.g.sub(0.5).mul(onMeadow).mul(0.07));
  const sunVis = mix(cliffShade(drifted, u.sunTan), smoothstep(drifted.sub(0.045), drifted.add(0.05), u.sunTan), onMeadow).mul(broke.oneMinus());
  material.userData.horizonNode = sunVis;
  // Light thrown back into the shade: warm from the bright sky and the sunlit walls down toward the sunrise, cool
  // from the sky overhead. It falls differently on every facet, so shaded rock keeps its shape and colour.
  material.emissiveNode = Fn(() => {
    const face = normalize(normalGeometry.add(great.tilt.mul(0.8)).add(block.tilt.mul(smoothstep(1400, 320, lensDistance()).mul(0.72)))
      .add(chip.tilt.mul(smoothstep(170, 40, lensDistance()).mul(0.55))));
    const toward = normalize(vec3(u.sunDir.x, 0.22, u.sunDir.z));
    const warm = pow(dot(face, toward).mul(0.5).add(0.5).clamp(0, 1), 3);
    const above = face.y.mul(0.5).add(0.5).clamp(0, 1);
    const fill = u.bounce.mul(warm.mul(1.2).add(0.1)).add(u.zenith.mul(above.mul(above).mul(0.2))).add(u.mid.mul(0.034));
    const open = data.w.mul(data.w).mul(0.68).add(0.32);
    // Soaked rock gives back the bright sky at a slant: wet streaks glint even deep in shade.
    // (Taken from the broad shape of the rock alone: off every little bed it drew bright zigzag lines.)
    const slant = pow(float(1).sub(abs(dot(normalize(normalGeometry), normalize(cameraPosition.sub(positionWorld))))).clamp(0, 1), 3);
    const grainy = noise.sample(vec2(positionWorld.x.mul(0.62).add(positionWorld.z).div(8), positionWorld.y.div(32))).g;
    const sheen = u.mid.mul(wetness.mul(slant).mul(smoothstep(0.44, 0.7, grainy)).mul(0.07));
    // Low over the water, what leans out over it is lit from below by the bright mirror under it.
    const below = face.y.negate().mul(1.4).add(0.25).clamp(0, 1).mul(exp(max(positionWorld.y, 0).div(-70)));
    const mirrored = u.horizonAway.add(u.mid).mul(0.3).mul(below);
    // Near by, the eye opens to the shade: cracks and blocks keep their shape there, as they would on film
    // exposed for the rock.
    const near = smoothstep(190, 40, positionView.z.negate()).mul(0.7).add(1);
    const wetLight = vec3(0).toVar();
    const skyFill = vec3(0).toVar();
    If(crag.greaterThan(0.002), () => {
      // The shaded crag is read by the open sky over the water: ledge tops and faces turned out to it are paler,
      // undersides and the sides of joints that look away fall dark.
      const rough = normalize(normalGeometry.add(cragTilt.xyz.mul(0.55)));
      const out = rough.x.mul(5).clamp(-1, 1);
      const toSky = dot(rough, normalize(vec3(out.mul(0.35), 0.8, -0.5))).mul(0.5).add(0.5).clamp(0, 1);
      const overhead = u.zenith.mul(0.75).add(u.mid.mul(0.4)).add(u.horizonAway.mul(0.26));
      skyFill.assign(mix(overhead, vec3(dot(overhead, vec3(0.3, 0.55, 0.15))), 0.45).mul(pow(toSky, 2.2).mul(1.2).add(0.16)).mul(crag));
      // Water gives back the sky it mirrors at a slant (brightest toward the sunrise, dim where what it mirrors
      // is the fjord), in streaks and small glints that break on the rock's own grain.
      const eye = normalize(cameraPosition.sub(positionWorld));
      const facing = dot(eye, rough).clamp(0, 1);
      const back = rough.mul(dot(eye, rough).mul(2)).sub(eye);
      const sky = atmosphere.hazeColor(normalize(back));
      const mirrors = pow(facing.oneMinus(), 4).mul(0.9).add(0.04).mul(smoothstep(-0.35, 0.25, back.y).mul(0.75).add(0.25));
      const grit = upSides(4, 4, 0.0, 0.0).b;
      const toSun = pow(dot(normalize(back), normalize(vec3(u.sunDir.x, 0.32, u.sunDir.z))).clamp(0, 1), 6);
      const glint = smoothstep(0.64, 0.8, grit).mul(toSun).mul(2.2);
      // (Never one smooth shine over a bulge, which reads as wax: the film breaks into runs and flecks.)
      const broke = upSides(4, 16, 0.23, 0.0).g;
      const runsOf = smoothstep(0.46, 0.68, broke);
      wetLight.assign(sky.mul(mirrors.mul(runsOf.mul(0.9).add(0.08)).add(glint.mul(runsOf).mul(0.2))).mul(film).mul(float(1).sub(fineShade)).mul(data.w.mul(0.8).add(0.2)).mul(0.8));
    });
    return albedo.mul(haze.amount.oneMinus()).mul(fill.add(mirrored).add(skyFill)).mul(open).mul(near).add(sheen).add(wetLight).add(haze.color.mul(haze.amount));
  })();
  // The sky's own light too is stronger on faces turned to the bright east than on those turned away from it.
  const turned = dot(normalize(normalGeometry), normalize(vec3(u.sunDir.x, 0.5, u.sunDir.z))).mul(0.5).add(0.5);
  material.aoNode = mix(float(0.36), float(1), data.w.mul(data.w).mul(0.5).add(data.w.mul(0.5))).mul(turned.mul(0.56).add(0.7)).mul(u.groundFill);
  return material;
}
