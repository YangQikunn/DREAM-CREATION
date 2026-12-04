// Builds one chunk of one wall: the rock mesh, its masks and cliff-shadow angles, the boulders along its foot,
// the trees and scrub clinging to it, the waterfall ribbons on it and (once per chunk) the rows of the water's
// shadow-and-shore map. Pure JS; runs in chunk-worker.js.
import { clamp, lerp, smoothstep, saturate, rand } from './noise.js';
import { CHUNK } from './path.js';
import { FIELD } from './field-layout.js';
import { createFallsBuilder } from './falls-builder.js';

export const LODS = [
  { du: 2.35, nuMax: 178, nv: 312, detail: 2, tree: 4.9, grow: 1.0, fallRows: 190, rocks: 1 },
  { du: 6.2, nuMax: 110, nv: 150, detail: 1, tree: 6.4, grow: 1.12, fallRows: 88, rocks: 0.35 },
  { du: 17, nuMax: 52, nv: 70, detail: 0, tree: 10.5, grow: 1.55, fallRows: 36, rocks: 0 },
];
export const SPECIES_COUNT = 4;                  // 0 spruce, 1 birch, 2 pine, 3 scrub

// The crag beside each great fall, which the plane flies through: on the near meshes its cells are cut into
// CRAG_U x CRAG_V and fractured finely (surface.crag), and no tree or bush stands there to be seen as flat leaves.
// Its edge wanders, so it is never a clean-cut panel on the wall.
const CRAG_U = 4, CRAG_V = 4;
function cragAt(N, falls, side, z, y) {
  const zw = z + N.n2(y / 13, z / 37 + 4.7) * 13, yw = y + N.n2(z / 19, y / 29 + 2.2) * 11;
  let w = 0;
  for (let i = 0; i < falls.length; i++) {
    const f = falls[i];
    if (!f.hero || f.side !== side) continue;
    const along = smoothstep(f.z - 98, f.z - 74, zw) * (1 - smoothstep(f.z + 30, f.z + 50, zw));
    w = Math.max(w, along * (1 - smoothstep(52, 70, yw)));
  }
  return w;
}

// A rough stone: the twelve corners and twenty faces of an icosahedron.
const PHI = (1 + Math.sqrt(5)) / 2;
const ICO = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]].map((p) => p.map((v) => v / Math.hypot(1, PHI)));
const FACES = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];

/** Columns along the shoreline, evenly spaced by shore length; deep side valleys get coarser. */
function columnsFor(fjord, side, z0, z1, lod) {
  const STEP = 1.0;
  const n = Math.ceil((z1 - z0) / STEP);
  const cum = new Float64Array(n + 1);
  let prev = fjord.shoreX(side, z0);
  for (let i = 1; i <= n; i++) {
    const z = z0 + (z1 - z0) * (i / n);
    const x = fjord.shoreX(side, z);
    const extra = fjord.armExtra(side, z);
    const len = Math.hypot(x - prev, (z1 - z0) / n);
    cum[i] = cum[i - 1] + len / (1 + extra / 320);
    prev = x;
  }
  const total = cum[n];
  const nu = clamp(Math.ceil(total / lod.du) + 1, 5, lod.nuMax);
  const zs = new Float64Array(nu);
  let k = 0;
  for (let c = 0; c < nu; c++) {
    const t = (c / (nu - 1)) * total;
    while (k < n - 1 && cum[k + 1] < t) k++;
    const f = saturate((t - cum[k]) / Math.max(1e-9, cum[k + 1] - cum[k]));
    zs[c] = z0 + (z1 - z0) * ((k + f) / n);
  }
  zs[0] = z0; zs[nu - 1] = z1;
  return zs;
}

// The coarse face the wall's own shadows are cast from, per level of detail: spacing along z, rows up the
// profile, and how far toward the sun it reaches past the chunk.
const SHADE = [{ dz: 6.5, rows: 92 }, { dz: 7.5, rows: 80 }, { dz: 11, rows: 60 }];
const SHADE_BACK = 16, SHADE_AHEAD = 232, SHADE_DY = 4, SHADE_NY = 210, SHADE_DU = 2, SHADE_NU = 460;
const SHADE_STEPS = [2.8, 6, 10, 15, 21, 28, 37, 48, 63, 82, 107, 139, 182];

export function createChunkBuilder(fjord, surface, sun) {
  const N = fjord.noise;
  const { gullyAt, buildFalls } = createFallsBuilder(fjord, surface, sun);
  const tmp = { d: 0, cavity: 0, gully: 0, ledge: 0, roof: 0 };

  /**
   * One wall's face from a little behind the chunk to well toward the sun: for each column of z how far out the
   * rock stands at each height (metres inland of the waterline), and, inverted, how high the rock reaches at each
   * distance inland. The sun's shadow cascades reach only the near ground, so buttresses, ledge belts and
   * overhangs have their shadows worked out here, once, against this face.
   */
  function shadeFace(side, z0, z1, falls, spec) {
    const first = z0 - SHADE_BACK;
    const count = Math.ceil((z1 + SHADE_AHEAD - first) / spec.dz) + 2;
    const face = new Float32Array(count * SHADE_NY);
    const reach = new Float32Array(count * SHADE_NU);
    const shore = new Float64Array(count), least = new Float32Array(count);
    const s = { off: new Float64Array(spec.rows), h: new Float64Array(spec.rows), relief: new Float64Array(spec.rows), seg: new Float64Array(spec.rows) };
    const cut = { carve: 0, wet: 0, bed: 0, channel: 0 };
    const suffix = new Float32Array(SHADE_NY);
    for (let i = 0; i < count; i++) {
      const z = first + i * spec.dz;
      const P = surface.profile(side, z);
      surface.sample(P, spec.rows, s);
      shore[i] = P.shore;
      const at = i * SHADE_NY;
      face.fill(1e9, at, at + SHADE_NY);
      let pu = 0, py = -1e9;
      for (let j = 0; j < spec.rows; j++) {
        if (s.seg[j] > 11.2) break;
        const a = Math.max(0, j - 1), b = Math.min(spec.rows - 1, j + 1);
        const run = s.off[b] - s.off[a], rise = s.h[b] - s.h[a];
        const len = Math.hypot(run, rise) || 1;
        const x = P.shore + side * s.off[j], y = s.h[j];
        surface.relief(x, y, z, s.relief[j], 0.5, tmp);
        gullyAt(falls, side, z, y, cut);
        let d = tmp.d - cut.carve - Math.max(tmp.jointed, tmp.jointed * 0.3) * cut.bed * 0.85;
        if (d > 0 && y < 12) d = Math.min(d, 2.4 + Math.max(0, s.off[j]) * 0.55);
        const u = s.off[j] - (rise / len) * d, yy = y + (run / len) * d;
        if (py > -1e8) {
          const lo = Math.max(0, Math.ceil(Math.min(py, yy) / SHADE_DY)), hi = Math.min(SHADE_NY - 1, Math.floor(Math.max(py, yy) / SHADE_DY));
          for (let k = lo; k <= hi; k++) {
            const f = Math.abs(yy - py) < 1e-6 ? 0 : (k * SHADE_DY - py) / (yy - py);
            const v = pu + (u - pu) * f;
            if (v < face[at + k]) face[at + k] = v;
          }
        }
        pu = u; py = yy;
      }
      // The outermost rock at or above each height, and from it the greatest height rock reaches at each reach.
      let low = 1e9;
      for (let k = SHADE_NY - 1; k >= 0; k--) { if (face[at + k] < low) low = face[at + k]; suffix[k] = low; }
      least[i] = low;
      let k = -1;
      for (let q = 0; q < SHADE_NU; q++) {
        const u = low + q * SHADE_DU;
        while (k + 1 < SHADE_NY && suffix[k + 1] <= u) k++;
        reach[i * SHADE_NU + q] = k * SHADE_DY;
      }
      for (let b = 1; b < SHADE_NY; b++) if (face[at + b] > 1e8) face[at + b] = face[at + b - 1];
    }
    // A blurred copy: rock set back behind the face round it sits in a recess.
    const soft = new Float32Array(count * SHADE_NY);
    const wide = Math.max(2, Math.round(14 / spec.dz));
    const mean = new Float32Array(count * SHADE_NY);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < SHADE_NY; k++) {
        let sum = 0;
        for (let q = -3; q <= 3; q++) sum += face[i * SHADE_NY + clamp(k + q, 0, SHADE_NY - 1)];
        mean[i * SHADE_NY + k] = sum / 7;
      }
    }
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < SHADE_NY; k++) {
        let sum = 0;
        for (let q = -wide; q <= wide; q++) sum += mean[clamp(i + q, 0, count - 1) * SHADE_NY + k];
        soft[i * SHADE_NY + k] = sum / (wide * 2 + 1);
      }
    }
    // The march runs a little out over the water from the sun's true bearing, which grazes the walls so closely
    // that every small step would throw its shadow hundreds of metres.
    let dx = sun[0] - side * 0.2, dz = sun[1];
    const l = Math.hypot(dx, dz);
    dx /= l; dz /= l;

    const bilinear = (grid, z, y) => {
      const c = clamp((z - first) / spec.dz, 0, count - 1.001), i = Math.floor(c), f = c - i;
      const r = clamp(y / SHADE_DY, 0, SHADE_NY - 1.001), k = Math.floor(r), g = r - k;
      const a = grid[i * SHADE_NY + k] * (1 - g) + grid[i * SHADE_NY + k + 1] * g;
      const b = grid[(i + 1) * SHADE_NY + k] * (1 - g) + grid[(i + 1) * SHADE_NY + k + 1] * g;
      return a + (b - a) * f;
    };
    const reachAt = (i, u) => {
      const q = (u - least[i]) / SHADE_DU;
      if (q < 0) return -1000;
      const k = q >= SHADE_NU - 1 ? SHADE_NU - 2 : Math.floor(q);
      return reach[i * SHADE_NU + k] + (reach[i * SHADE_NU + k + 1] - reach[i * SHADE_NU + k]) * Math.min(1, q - k);
    };
    const shoreAt = (z) => {
      const c = clamp((z - first) / spec.dz, 0, count - 1.001), i = Math.floor(c);
      return shore[i] + (shore[i + 1] - shore[i]) * (c - i);
    };
    return {
      /** The tangent of the sun's height below which the wall's own relief shades a point on it (normal n). */
      horizon(x, y, z, nx, ny, nz) {
        const px = x + nx * 1.7, py = y + ny * 1.7 + 0.5, pz = z + nz * 1.7;
        // Start just clear of the coarse face, which lacks the finest relief.
        const stood = bilinear(face, pz, Math.max(0, py));
        const own = side * (px - shoreAt(pz));
        const pull = Math.max(0, own - (stood - 0.9));
        const ox = px - side * pull;
        let best = -0.05;
        for (let q = 0; q < SHADE_STEPS.length; q++) {
          const t = SHADE_STEPS[q];
          if ((820 - py) / t < best || best > 0.62) break;
          const c = (pz + dz * t - first) / spec.dz;
          if (c < 0 || c > count - 1.001) break;
          const i = Math.floor(c), f = c - i;
          const xt = ox + dx * t;
          const a = reachAt(i, side * (xt - shore[i]) - 1.1), b = reachAt(i + 1, side * (xt - shore[i + 1]) - 1.1);
          const k = (a + (b - a) * f - py) / t;
          if (k > best) best = k;
        }
        return best > 0.62 ? 0.62 : best;
      },
      /** How much of the open sky a point loses to rock jutting out over it, and to lying in a recess. */
      occlusion(x, y, z) {
        const own = side * (x - shoreAt(z));
        let over = 0;
        for (let q = 0; q < 4; q++) {
          const up = 4.5 + q * q * 2.4 + q * 2.5;
          const o = (own - bilinear(face, z, y + up) - 1.2) / (up * 0.75);
          if (o > over) over = o;
        }
        return { over: saturate(over), recess: saturate((own - bilinear(soft, z, y) - 1.5) / 10) };
      },
    };
  }

  const gully = { carve: 0, wet: 0, bed: 0, channel: 0 };

  /** The farm ledges near a chunk, each with the frame its buildings stand in (as life.js places them). */
  function farmPads(side, z0, z1) {
    return fjord.farmsIn(z0 - 140, z1 + 140).filter((f) => f.side === side).map((f) => {
      const P = surface.profile(side, f.z);
      const m = clamp((fjord.shoreX(side, f.z + 60) - fjord.shoreX(side, f.z - 60)) / 120, -0.4, 0.4);
      const yaw = Math.atan2(-side, side * m);
      return { z: f.z, x: P.shore + side * (P.off[6] + P.off[7]) / 2, y: P.h[6], cos: Math.cos(yaw), sin: Math.sin(yaw) };
    });
  }

  function build(job) {
    const { k, side, lod: lodIndex } = job;
    const lod = LODS[lodIndex];
    const z0 = k * CHUNK, z1 = z0 + CHUNK;
    const zs = columnsFor(fjord, side, z0, z1, lod);
    const nu = zs.length, nv = lod.nv;
    const falls = fjord.fallsIn(z0 - 130, z1 + 130);
    const pads = farmPads(side, z0, z1);

    // Columns: [0] z0-E, [1] z0+E, [2 .. nu+1] the real ones, [nu+2] z1-E, [nu+3] z1+E. E is the usual spacing of
    // the columns at that edge (the same seen from either chunk): with a narrower reach there, the edge column was
    // pushed out a little differently from its neighbours and drew a straight line up the wall.
    const reach = (z) => lod.du * (1 + fjord.armExtra(side, z) / 320) / Math.hypot(1, (fjord.shoreX(side, z + 1) - fjord.shoreX(side, z - 1)) / 2);
    const e0 = reach(z0), e1 = reach(z1);
    const cols = [z0 - e0, z0 + e0, ...zs, z1 - e1, z1 + e1];
    const nc = cols.length;
    const base = new Float64Array(nc * nv * 3);
    const rel = new Float32Array(nc * nv), seg = new Float32Array(nc * nv);
    const prof = new Array(nc);
    const s = { off: new Float64Array(nv), h: new Float64Array(nv), relief: new Float64Array(nv), seg: new Float64Array(nv) };
    for (let c = 0; c < nc; c++) {
      const z = cols[c];
      const P = surface.profile(side, z);
      prof[c] = P;
      surface.sample(P, nv, s);
      for (let j = 0; j < nv; j++) {
        const o = (c * nv + j) * 3;
        base[o] = P.shore + side * s.off[j];
        base[o + 1] = s.h[j];
        base[o + 2] = z;
        rel[c * nv + j] = s.relief[j];
        seg[c * nv + j] = s.seg[j];
      }
    }
    const leftOf = (c) => (c <= 1 ? c : c === 2 ? 0 : c === nu + 1 ? nu + 2 : c - 1);
    const rightOf = (c) => (c === 2 ? 1 : c === nu + 1 ? nu + 3 : Math.min(nc - 1, c + 1));

    // Outward normal of a grid at column c, row j (points into the open air).
    const normalOn = (grid, c, j, cl, cr, out) => {
      const a = (cl * nv + j) * 3, b = (cr * nv + j) * 3;
      const d = (c * nv + Math.max(0, j - 1)) * 3, e = (c * nv + Math.min(nv - 1, j + 1)) * 3;
      const ux = grid[b] - grid[a], uy = grid[b + 1] - grid[a + 1], uz = grid[b + 2] - grid[a + 2];
      const vx = grid[e] - grid[d], vy = grid[e + 1] - grid[d + 1], vz = grid[e + 2] - grid[d + 2];
      let nx = (uy * vz - uz * vy) * side, ny = (uz * vx - ux * vz) * side, nz = (ux * vy - uy * vx) * side;
      const l = Math.hypot(nx, ny, nz) || 1;
      out[0] = nx / l; out[1] = ny / l; out[2] = nz / l;
      return out;
    };

    const disp = new Float64Array(nc * nv * 3);
    const cavity = new Float32Array(nc * nv), wet = new Float32Array(nc * nv), couloir = new Float32Array(nc * nv);
    const proud = new Float32Array(nc * nv);
    const ledgeTop = new Float32Array(nc * nv), roofs = new Float32Array(nc * nv), streamed = new Float32Array(nc * nv);
    const shade = shadeFace(side, z0, z1, falls, SHADE[lodIndex]);
    const nb = [0, 0, 0];
    const baseNormal = new Float32Array(nc * nv * 3);
    // Real columns and the four helpers all get displaced: the helpers feed the edge normals.
    for (let c = 0; c < nc; c++) {
      const isHelper = c < 2 || c >= nu + 2;
      const cl = isHelper ? c : leftOf(c), cr = isHelper ? c : rightOf(c);
      for (let j = 0; j < nv; j++) {
        const o = (c * nv + j) * 3;
        if (isHelper) {
          // helpers borrow the base normal direction of the edge they serve
          const edge = c < 2 ? 2 : nu + 1;
          normalOn(base, edge, j, c < 2 ? 0 : nu + 2, c < 2 ? 1 : nu + 3, nb);
        } else {
          normalOn(base, c, j, cl, cr, nb);
        }
        baseNormal[o] = nb[0]; baseNormal[o + 1] = nb[1]; baseNormal[o + 2] = nb[2];
        const x = base[o], y = base[o + 1], z = base[o + 2];
        gullyAt(falls, side, z, y, gully);
        // (Over the rim the rows lie farther apart than the finest relief can be drawn with, and nothing there is
        // ever seen close: it is left off.)
        surface.relief(x, y, z, rel[c * nv + j], seg[c * nv + j] > 9.9 ? 0 : lod.detail, tmp);
        let d = tmp.d - gully.carve - Math.max(tmp.jointed, tmp.jointed * 0.3) * gully.bed * 0.92;
        // A farm's fields are no ramp: the ground swells and hollows below the yard (never on it).
        const sg = seg[c * nv + j];
        if (prof[c].meadowW > 0.02 && sg > 4.7 && sg < 5.96 && !prof[c].village) {
          const amount = smoothstep(4.7, 5.15, sg) * (1 - smoothstep(5.76, 5.96, sg)) * smoothstep(0.05, 0.5, prof[c].meadowW);
          d += (N.n3(x / 27, y / 17, z / 27) * 2.9 + N.n3(x / 10.5 + 3, y / 7.5, z / 10.5) * 1.25 + N.n3(x / 5.2 + 9, y / 4.1, z / 5.2) * 0.42) * amount;
        }
        // Keep the waterline where the layout put it: relief never pushes rock far out over the water.
        const intoWater = side * (x - prof[c].shore);
        if (d > 0 && y < 12) d = Math.min(d, 2.4 + Math.max(0, intoWater) * 0.55);
        disp[o] = x + nb[0] * d; disp[o + 1] = y + nb[1] * d; disp[o + 2] = z + nb[2] * d;
        if (y <= 0.05 && disp[o + 1] > 0.4) disp[o + 1] = 0.4;
        cavity[c * nv + j] = tmp.cavity;
        wet[c * nv + j] = gully.wet;
        couloir[c * nv + j] = tmp.gully;
        proud[c * nv + j] = d;
        ledgeTop[c * nv + j] = tmp.ledge * (1 - gully.bed);
        roofs[c * nv + j] = tmp.roof * (1 - gully.bed);
        streamed[c * nv + j] = gully.channel;
      }
    }

    // The crag: its weight at every vertex (the near and middle meshes both clear it and colour it alike, so nothing
    // changes when one is swapped for the other) and the cells it cuts finer (near meshes only).
    const cragW = new Float32Array(nu * nv);
    const fineCells = [];
    if (lodIndex < 2 && falls.some((f) => f.hero && f.side === side)) {
      for (let i = 0; i < nu; i++) {
        const P = prof[i + 2];
        if (P.village || P.meadowW > 0.02) continue;
        for (let j = 0; j < nv; j++) {
          const c = (i + 2) * nv + j;
          if (seg[c] < 9.9) cragW[i * nv + j] = cragAt(N, falls, side, disp[c * 3 + 2], disp[c * 3 + 1]);
        }
      }
      for (let i = 0; i < nu - 1 && lodIndex === 0; i++) {
        for (let j = 0; j < nv - 1; j++) {
          const a = i * nv + j;
          if (Math.max(cragW[a], cragW[a + 1], cragW[a + nv], cragW[a + nv + 1]) <= 0.001) continue;
          if (Math.max(disp[((i + 2) * nv + j + 1) * 3 + 1], disp[((i + 3) * nv + j + 1) * 3 + 1]) > 0) fineCells.push(a);
        }
      }
    }
    const fine = fineCells.length ? fineGrid(fineCells, nv) : null;

    // ------------------------------------------------------------ cliff-shadow angles on a coarse lattice
    const hsU = Math.max(1, Math.round(10 / lod.du)), hsV = lodIndex === 0 ? 7 : 4;
    const iu = [], iv = [];
    for (let i = 0; i < nu - 1; i += hsU) iu.push(i);
    iu.push(nu - 1);
    for (let j = 0; j < nv - 1; j += hsV) iv.push(j);
    iv.push(nv - 1);
    const hz = new Float32Array(iu.length * iv.length);
    for (let a = 0; a < iu.length; a++) {
      const c = iu[a] + 2;
      for (let b = 0; b < iv.length; b++) {
        const o = (c * nv + iv[b]) * 3;
        hz[a * iv.length + b] = surface.horizonTan(base[o] + baseNormal[o] * 5, Math.max(0.5, base[o + 1] + baseNormal[o + 1] * 5),
          base[o + 2] + baseNormal[o + 2] * 5, sun[0], sun[1], 5);
      }
    }
    const horizonAt = (i, j) => {
      let a = Math.min(iu.length - 2, Math.floor(i / hsU));
      let b = Math.min(iv.length - 2, Math.floor(j / hsV));
      while (a > 0 && iu[a] > i) a--;
      while (b > 0 && iv[b] > j) b--;
      const fa = saturate((i - iu[a]) / Math.max(1, iu[a + 1] - iu[a]));
      const fb = saturate((j - iv[b]) / Math.max(1, iv[b + 1] - iv[b]));
      const m = iv.length;
      return lerp(lerp(hz[a * m + b], hz[a * m + b + 1], fb), lerp(hz[(a + 1) * m + b], hz[(a + 1) * m + b + 1], fb), fa);
    };

    // ------------------------------------------------------------ final vertices, normals and masks
    const skirt = nv * 2;
    const grid = nu * nv + skirt;
    const rocks = lod.rocks > 0 ? layRocks(job, lod, nu, nv, cols, prof, disp) : [];
    if (lodIndex === 0) rocks.push(...layFarmStones(side, z0, z1, nu, nv, cols, disp, seg));
    const rockVerts = rocks.reduce((sum, rock) => sum + rock.faces.length * 3, 0);
    const total = grid + rockVerts + (fine ? fine.count : 0);
    const position = new Float32Array(total * 3), normal = new Float32Array(total * 3);
    // aData: forest, grass, wet, occlusion. aHorizon: cliff-shadow angle, couloir, scree, shore (+1 plunging
    // .. -1 stony).
    const data = new Float32Array(total * 4), horizon = new Float32Array(total * 4);
    const forest = new Float32Array(nu * nv), scrub = new Float32Array(nu * nv);
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
    const n = [0, 0, 0];
    // Smooth normals first, then the creases sharpened: a normal averaged across a ledge's edge or a block's
    // corner rounds it off, and from across the fjord the whole wall looks melted. (Sideways only well inside
    // the chunk, so its edges still match its neighbour's.)
    const smooth = new Float32Array(nu * nv * 3);
    for (let i = 0; i < nu; i++) {
      const c = i + 2;
      for (let j = 0; j < nv; j++) {
        normalOn(disp, c, j, leftOf(c), rightOf(c), n);
        smooth.set(n, (i * nv + j) * 3);
      }
    }
    const crisp = lodIndex === 2 ? 0.15 : 0.34;
    const sharpen = (i, j, out) => {
      const at = (i * nv + j) * 3;
      const up = (i * nv + Math.min(nv - 1, j + 2)) * 3, down = (i * nv + Math.max(0, j - 2)) * 3;
      const inside = smoothstep(0, 4, Math.min(i, nu - 1 - i) - 1);
      const left = (Math.max(0, i - 2) * nv + j) * 3, right = (Math.min(nu - 1, i + 2) * nv + j) * 3;
      // Round the top of the first cliff the other way: there the normals are averaged, not sharpened, or the
      // snow lying on them comes out in teeth, one to a column.
      const sg = seg[(i + 2) * nv + j];
      const round = smoothstep(7.5, 8.05, sg);
      for (let a = 0; a < 3; a++) {
        const own = smooth[at + a];
        const hard = own + crisp * (own - (smooth[up + a] + smooth[down + a]) / 2) + crisp * 0.8 * inside * (own - (smooth[left + a] + smooth[right + a]) / 2);
        const soft = own * (1 - inside * 0.75) + inside * 0.75 * (own * 2 + smooth[up + a] + smooth[down + a] + smooth[left + a] * 1.5 + smooth[right + a] * 1.5) / 7;
        out[a] = hard + (soft - hard) * round;
      }
      const l = Math.hypot(out[0], out[1], out[2]) || 1;
      out[0] /= l; out[1] /= l; out[2] /= l;
      return out;
    };
    const sharp = [0, 0, 0];
    const shadows = new Float32Array(nu * nv).fill(NaN);
    const ownShadow = (i, j) => {
      const v = i * nv + j;
      let value = shadows[v];
      if (Number.isNaN(value)) {
        const o = ((i + 2) * nv + j) * 3, s3 = v * 3;
        value = shadows[v] = disp[o + 1] > 0.5 ? shade.horizon(disp[o], disp[o + 1], disp[o + 2], smooth[s3], smooth[s3 + 1], smooth[s3 + 2]) : -0.05;
      }
      return value;
    };
    for (let i = 0; i < nu; i++) {
      const c = i + 2;
      const P = prof[c];
      const shoreWord = P.kind.plunge - P.kind.stony;
      for (let j = 0; j < nv; j++) {
        const o = (c * nv + j) * 3;
        const v = i * nv + j, v3 = v * 3;
        n[0] = smooth[v3]; n[1] = smooth[v3 + 1]; n[2] = smooth[v3 + 2];
        const x = disp[o], y = disp[o + 1], z = disp[o + 2];
        position[v3] = x; position[v3 + 1] = y; position[v3 + 2] = z - z0;
        sharpen(i, j, sharp);
        normal[v3] = sharp[0]; normal[v3 + 1] = sharp[1]; normal[v3 + 2] = sharp[2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z - z0 < minZ) minZ = z - z0; if (z - z0 > maxZ) maxZ = z - z0;

        const sg = seg[c * nv + j], cav = cavity[c * nv + j], wt = wet[c * nv + j], gu = couloir[c * nv + j];
        const belt = ledgeTop[c * nv + j], roofed = roofs[c * nv + j];
        const ny = n[1];
        const apron = sg >= 2 && sg < 5.15 ? 1 : 0;
        const upper = sg >= 10 ? 1 : 0;
        const slopeOk = smoothstep(0.24, 0.56, ny);
        const ragged = N.n3(x / 13 + 4, y / 11, z / 13) * 0.55 + N.n3(x / 33, y / 29, z / 33 + 7) * 0.5;
        // Tongues of the low wood follow the dipping strata.
        const band = N.n2((z + x * 0.3) / 150 + side * 3.7, (y + z * 0.14 + N.n1(z / 190) * 40) / 34 + ragged * 0.18);
        let f, scree = 0;
        if (apron) {
          // The wooded slope, torn by chutes of fallen rock that run down from the couloirs and by bare knees.
          const run = Math.max(0, 1 - Math.abs(N.n2((z + y * 0.55 + side * 41) / 83, y / 260 + side * 3)) * 6.5)
            * smoothstep(-0.05, 0.3, N.n2(z / 190 + side * 9, 4.4));
          scree = saturate(run * 1.5 - 0.1 + ragged * 0.28) * smoothstep(3, 14, y);
          // (Knees of bare rock in clumps of their own shapes: squashed flat they lay in stripes along the slope.)
          const knee = smoothstep(0.42, 0.58, N.n3(x / 41 + 12, y / 37, z / 41) + ragged * 0.24);
          f = smoothstep(0.1, 0.36, ny) * (1 - scree) * (1 - knee * 0.88);
          const patch = f > 0 ? smoothstep(-0.4, 0.08, N.n3(x / 125, y / 84, z / 125) + 0.38 * N.n3(x / 39, y / 31, z / 39) + 0.32) : 0;
          f *= patch;
        } else {
          // On the walls growth takes only where the rock as built gives it footing: the ledges, the tops of the
          // belts and standing blocks, and the couloirs. There it grows in colonies, long along the bedding, thick
          // right up to their edges; the sheer faces between are left clean. (Strewn thinly by chance, or run
          // along drawn lines, it looks like stamps stuck on a smooth wall.)
          const flat = smoothstep(0.24, 0.56, ny + ragged * 0.16);
          const onBelt = belt > 0.04 ? smoothstep(0.07, 0.3, belt + ragged * 0.1) * smoothstep(-0.14, 0.12, ny) : 0;
          const inCouloir = gu > 0 ? smoothstep(0.14, 0.5, gu + ragged * 0.28 - 0.06) * smoothstep(-0.1, 0.18, ny + ragged * 0.16) : 0;
          const footing = Math.max(flat, onBelt, inCouloir * 0.95);
          const dip = y + z * 0.15 + x * 0.05 + N.n1(z / 190) * 34;
          const bedded = N.n2((z + x * 0.3) / 128 + side * 11.3, dip / 27 + ragged * 0.12);
          const colony = N.n3(x / 92 + 3.1, dip / 46, z / 92) * 0.8 + bedded * 0.55 + N.n3(x / 24, y / 16 + 5.2, z / 24) * 0.34 + ragged * 0.18;
          // (Where a colony is strong it spills off its ledge down onto steeper ground, as a mat.)
          const spill = smoothstep(0.22, 0.46, colony) * smoothstep(-0.05, 0.18, ny + ragged * 0.2) * 0.95;
          const takes = Math.max(footing * smoothstep(-0.08, 0.06, colony + footing * 0.1), spill);
          f = takes * (upper ? 0.74 : 1) * (1 - roofed * 0.85);
          if (upper) f = Math.max(f, slopeOk * smoothstep(-0.05, 0.14, colony) * 0.7);
        }
        let patch = 1;
        // Low down the wood climbs wherever a root can hold, steep as it is: thick over the water, thinning upward
        // in tongues until only the ledges carry it.
        const low = 1 - smoothstep(45, 235, y + band * 75 - gu * 80);
        if (low > 0) {
          const cling = low * smoothstep(-0.04, 0.3, ny + ragged * 0.34) * smoothstep(-0.22, 0.2, N.n3(x / 66 + 3, y / 52, z / 66) + ragged * 0.45 + low * 0.2)
            * (1 - scree) * (1 - roofed * 0.7);
          if (cling * 0.9 > f * patch) { f = cling * 0.9; patch = 1; }
          // A clear edge against bare rock: no thin fringe for single stems to be strewn over.
          if (!apron) { f = smoothstep(0.24, 0.6, f * patch); patch = 1; }
        }
        // No trees among the summit snow.
        const treeline = y < 320 ? 1 : 1 - smoothstep(350, 475, y + N.n3(x / 97, y / 97, z / 97) * 80 - gu * 30);
        // Down to the water where the shore is wooded; held back where it is rock or boulders.
        const footing = 0.5 + 2.6 * Math.max(P.kind.plunge, P.kind.stony * 0.7) + ragged * 1.6;
        f *= patch * treeline * smoothstep(footing, footing + 1.7, y) * (1 - smoothstep(0.62, 0.95, wt)) * smoothstep(-0.22, 0.04, ny);
        let grass = smoothstep(0.5, 0.82, ny) * (1 - smoothstep(520, 700, y)) * smoothstep(1.4, 3.5, y) * (1 - scree);
        const offHere = side * (base[o] - P.shore);
        if (P.village && offHere < P.village.edge && offHere > 0) {
          const w = P.village.w;
          f *= 1 - smoothstep(0.1, 0.7, w) * 0.97;
          scree *= 1 - w;
          grass = lerp(grass, 1 + w, smoothstep(0.1, 0.5, w) * smoothstep(0.9, 2.2, y));
        }
        let bush = f;
        if (P.village && offHere > 6 && offHere < P.village.edge + 12 && Math.abs(P.village.xl) > 174) {
          // Beyond the houses the fields are broken by lines and knots of birch and juniper along their banks.
          const hedge = smoothstep(0.8, 0.95, 1 - Math.abs(N.n2((z + offHere * 0.5) / 63, (offHere - z * 0.22) / 47)));
          const knot = smoothstep(0.3, 0.48, N.n2(z / 21 + 9.1, offHere / 17));
          const grown = Math.max(hedge, knot) * smoothstep(0.05, 0.4, P.village.w);
          bush = Math.max(bush, grown * 0.78);
          f = Math.max(f, grown * 0.5);
        }
        if (P.meadowW > 0.02 && sg > 4.7 && sg < 7.22) {
          // The farm's fields: bright grass from the foot of its slope up to the yard, ragged at the sides where
          // the wood presses in. A farm is read from across the fjord by its fields before its houses.
          const shelf = sg > 5.82 ? smoothstep(0.1, 0.5, P.farmW) : 0;
          // Its lower edge and flanks wander in tongues and bays, never along a ruled line.
          const tongue = N.n2(z / 31, y / 23 + side) * 1.05 + N.n2(z / 11.5 + 4.2, y / 9) * 0.6 + ragged * 0.55;
          const lower = P.h[5] + 3 + tongue * 13;
          const wide = smoothstep(0.34, 0.6, P.meadowW + tongue * 0.42);
          let fields = Math.max(shelf, wide * smoothstep(lower - 2.2, lower + 2.2, y) * (sg < 6.4 ? 1 : shelf));
          // Knots of birch and juniper left standing in the grass where it was never cleared.
          const knot = sg < 5.84 ? smoothstep(0.3, 0.46, N.n3(x / 12.5 + 7, y / 9, z / 12.5) + N.n2(z / 47, y / 21) * 0.34) : 0;
          fields *= 1 - knot * 0.45;
          // Farm grass counts from two up (the village's from one), so the rock's shader can tell them apart.
          grass = lerp(grass, 2 + fields, smoothstep(0.02, 0.4, fields));
          // The yard stays open; scrub and a few trees crowd in round it, up to the ragged lip.
          let open = sg < 6.05 ? fields : 0;
          for (const pad of pads) {
            const dx = x - pad.x, dz = z - pad.z;
            const lx = dx * pad.cos - dz * pad.sin, lz = dx * pad.sin + dz * pad.cos;
            const away = Math.max((Math.abs(lx) - 34) / 6, (lz - 24) / 4, (-lz - 18) / 4) + ragged * 0.7;
            open = Math.max(open, 1 - smoothstep(0, 1, away));
          }
          const fringe = smoothstep(-0.12, 0.25, N.n3(x / 19 + 3, y / 19, z / 19) + ragged * 0.4);
          const near = smoothstep(0.05, 0.5, P.meadowW);
          f = lerp(f, Math.max(f * 0.6, fringe * 0.72, knot * 0.55), near) * (1 - open);
          bush = lerp(bush, Math.max(0.35, fringe, knot), near) * (1 - smoothstep(0.15, 0.7, open));
          scree *= 1 - fields;
        }
        const open = 1 - streamed[c * nv + j];
        // (By a great fall nothing stands: from a few tens of metres a sapling is flat leaves on sticks. The
        // painted ground keeps its growth, which the rock's shader shows again from farther off.)
        const standing = open * (1 - smoothstep(0.02, 0.35, cragW[v]));
        forest[v] = saturate(f) * standing;
        scrub[v] = saturate(bush) * standing;
        const skyView = 0.74 + 0.26 * smoothstep(0, 330, y);
        // Rock jutting out overhead and the backs of recesses lose the sky: the ledges read in shade too.
        const hidden = sg < 10.9 && y > 3 ? shade.occlusion(x, y, z) : { over: 0, recess: 0 };
        data[v * 4] = saturate(f) * open;
        data[v * 4 + 1] = grass;
        data[v * 4 + 2] = wt;
        data[v * 4 + 3] = saturate(1 - cav * 0.5) * (1 - hidden.over * 0.56) * (1 - hidden.recess * 0.34) * skyView;
        // The far cliffs and ridges (on the coarse lattice), and over them the shadows the wall casts on itself.
        let hz = horizonAt(i, j) + ragged * 0.006;
        if (sg < 10.9 && y > 0.5 && hz < 0.6) {
          // Worked out at every other row and carried across the one between.
          const own = (j % 2 === 0 || j === nv - 1 ? ownShadow(i, j) : (ownShadow(i, j - 1) + ownShadow(i, j + 1)) / 2) + ragged * 0.008;
          if (own > hz) hz = own;
        }
        horizon[v * 4] = hz;
        horizon[v * 4 + 1] = Math.max(gu * (1 - apron), Math.min(1, cav * 0.8) * (apron ? 0 : 0.6));
        if (grass > 1.9 && P.farm) horizon[v * 4 + 1] = trackAt(P.farm, z, y);
        horizon[v * 4 + 2] = scree;
        // (A farm's ground says so here: two, where the shore's own word is only ever between -1 and 1.)
        // (The crag by a fall says so here too: from minus one down to minus three, by its weight.)
        horizon[v * 4 + 3] = P.farm && P.meadowW > 0.02 && sg > 4.7 && sg < 7.22 ? 2 : cragW[v] > 0.001 ? -1 - 2 * cragW[v] : shoreWord;
      }
    }
    // Skirts hide the hairline cracks between chunks and detail levels.
    for (let e = 0; e < 2; e++) {
      const i = e === 0 ? 0 : nu - 1;
      for (let j = 0; j < nv; j++) {
        const src = i * nv + j, dst = nu * nv + e * nv + j;
        const drop = [9, 13, 24][lodIndex];
        for (let a = 0; a < 3; a++) {
          position[dst * 3 + a] = position[src * 3 + a] - normal[src * 3 + a] * drop;
          normal[dst * 3 + a] = normal[src * 3 + a];
        }
        for (let a = 0; a < 4; a++) { data[dst * 4 + a] = data[src * 4 + a]; horizon[dst * 4 + a] = horizon[src * 4 + a]; }
      }
    }
    const index = new Uint32Array(((nu - 1) * (nv - 1) + 2 * (nv - 1) + fineCells.length * (CRAG_U * CRAG_V - 1)) * 6 + rockVerts);
    let t = 0;
    const tri = (a, b, c) => { index[t++] = a; if (side > 0) { index[t++] = b; index[t++] = c; } else { index[t++] = c; index[t++] = b; } };
    for (let i = 0; i < nu - 1; i++) {
      for (let j = 0; j < nv - 1; j++) {
        const a = i * nv + j, b = a + nv, c = a + 1, d = b + 1;
        if (fine && fine.cut.has(a)) continue;
        tri(a, b, c); tri(c, b, d);
      }
    }
    for (let j = 0; j < nv - 1; j++) {
      const a = j, b = nu * nv + j;
      tri(b, a, b + 1); tri(b + 1, a, a + 1);
      const p = (nu - 1) * nv + j, q = nu * nv + nv + j;
      tri(p, q, p + 1); tri(p + 1, q, q + 1);
    }
    if (fine) layCrag(fine, side, nv, z0, grid + rockVerts, { position, normal, data, horizon }, smooth, cragW, tri);
    // The stones, flat-faced, in the same mesh and the same rock.
    let at = grid;
    for (const rock of rocks) {
      const shade = horizonAt(rock.i, rock.j);
      for (const p of rock.faces) {
        const ux = p[1][0] - p[0][0], uy = p[1][1] - p[0][1], uz = p[1][2] - p[0][2];
        const vx = p[2][0] - p[0][0], vy = p[2][1] - p[0][1], vz = p[2][2] - p[0][2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        for (let q = 0; q < 3; q++) {
          position[at * 3] = p[q][0]; position[at * 3 + 1] = p[q][1]; position[at * 3 + 2] = p[q][2] - z0;
          // Weathered edges: each corner's normal leans a little toward the stone's own roundness, so it is
          // broken stone with worn arrises, not a cut gem.
          let rx = p[q][0] - rock.cx, ry = p[q][1] - rock.cy, rz = p[q][2] - rock.cz;
          const rl = Math.hypot(rx, ry, rz) || 1;
          rx = nx * 0.68 + (rx / rl) * 0.42; ry = ny * 0.68 + (ry / rl) * 0.42; rz = nz * 0.68 + (rz / rl) * 0.42;
          const nl = Math.hypot(rx, ry, rz) || 1;
          normal[at * 3] = rx / nl; normal[at * 3 + 1] = ry / nl; normal[at * 3 + 2] = rz / nl;
          // The low corners sit in the shade between the stones.
          // (Their feet are wet and dark; moss lies on the dry tops of many.)
          data[at * 4] = 0; data[at * 4 + 1] = rock.mossy < 0.55 ? 0.85 * smoothstep(1.1, 2.4, p[q][1]) : 0; data[at * 4 + 2] = 0.42 * saturate(1 - p[q][1] / 2.8);
          data[at * 4 + 3] = rock.tone * (0.62 + 0.38 * saturate((p[q][1] - rock.low) / (rock.size * 1.3)));
          horizon[at * 4] = shade; horizon[at * 4 + 1] = 0; horizon[at * 4 + 2] = 0.12; horizon[at * 4 + 3] = rock.walling ? 3 : 0;
          if (p[q][1] > maxY) maxY = p[q][1];
          index[t++] = at++;
        }
      }
    }

    const result = {
      k, side, lod: lodIndex, position, normal, data, horizon, index,
      bounds: [minX - 4, Math.min(minY, -4), minZ - 10, maxX + 4, maxY, maxZ + 10],
      trees: growTrees(job, lod, lodIndex, nu, nv, position, normal, forest, scrub, horizon, z0, prof),
      falls: buildFalls(job, lod, lodIndex, z0, z1, falls, { zs, nu, nv, disp, seg, side }, shade),
      field: job.field ? buildField(k) : null,
    };
    return result;
  }

  // -------------------------------------------------------------------------------------- the crag by a fall
  /** The fine vertices of the cut cells, shared between neighbours: a slot for each on one grid over the wall. */
  function fineGrid(cells, nv) {
    let i0 = 1e9, i1 = -1, j0 = 1e9, j1 = -1;
    for (const a of cells) {
      const i = Math.floor(a / nv), j = a % nv;
      if (i < i0) i0 = i;
      if (i > i1) i1 = i;
      if (j < j0) j0 = j;
      if (j > j1) j1 = j;
    }
    const wide = (i1 - i0 + 1) * CRAG_U + 1, high = (j1 - j0 + 1) * CRAG_V + 1;
    const slot = new Int32Array(wide * high).fill(-1);
    const where = [];                       // for each fine vertex: grid I, J, its cell and its place in the cell
    let count = 0;
    for (const a of cells) {
      const i = Math.floor(a / nv), j = a % nv;
      for (let p = 0; p <= CRAG_U; p++) {
        for (let q = 0; q <= CRAG_V; q++) {
          const I = (i - i0) * CRAG_U + p, J = (j - j0) * CRAG_V + q;
          if (slot[I * high + J] >= 0) continue;
          slot[I * high + J] = count++;
          where.push(I, J, a, p / CRAG_U, q / CRAG_V);
        }
      }
    }
    return { cells, cut: new Set(cells), slot, where, count, i0, j0, high, wide };
  }

  /**
   * Fills the fine vertices: everything carried across from the coarse corners (so that along the edge of the cut
   * cells they lie on the neighbouring cells' straight edges), then moved along the wall's smooth normal by
   * surface.crag, given normals from their own shape and shaded in the joints and under the lips.
   */
  function layCrag(fine, side, nv, z0, first, out, smooth, cragW, tri) {
    const { position, normal, data, horizon } = out;
    const { count, where, slot, high, wide, i0, j0 } = fine;
    const moved = new Float32Array(count), weight = new Float32Array(count), cracked = new Float32Array(count), lipped = new Float32Array(count);
    const placed = new Float64Array(count * 3);
    const rough = { d: 0, crack: 0, ledge: 0 };
    for (let n = 0; n < count; n++) {
      const a = where[n * 5 + 2], u = where[n * 5 + 3], w = where[n * 5 + 4];
      const corner = [a, a + nv, a + 1, a + nv + 1];
      const share = [(1 - u) * (1 - w), u * (1 - w), (1 - u) * w, u * w];
      const v = first + n;
      let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0, sx = 0, sy = 0, sz = 0, cw = 0;
      for (let k = 0; k < 4; k++) {
        const c = corner[k], s = share[k];
        if (s === 0) continue;
        x += position[c * 3] * s; y += position[c * 3 + 1] * s; z += position[c * 3 + 2] * s;
        nx += normal[c * 3] * s; ny += normal[c * 3 + 1] * s; nz += normal[c * 3 + 2] * s;
        sx += smooth[c * 3] * s; sy += smooth[c * 3 + 1] * s; sz += smooth[c * 3 + 2] * s;
        cw += cragW[c] * s;
        for (let q = 0; q < 4; q++) {
          data[v * 4 + q] += data[c * 4 + q] * s;
          horizon[v * 4 + q] += horizon[c * 4 + q] * s;
        }
      }
      const l = Math.hypot(sx, sy, sz) || 1;
      sx /= l; sy /= l; sz /= l;
      // (Never at the waterline, which stays where the layout put it.)
      const amount = smoothstep(0, 0.6, cw) * smoothstep(0.7, 4.5, y);
      if (amount > 0) {
        surface.crag(x, y, z + z0, rough);
        const d = rough.d * amount;
        moved[n] = rough.d; cracked[n] = rough.crack * amount; lipped[n] = rough.ledge * amount;
        x += sx * d; y += sy * d; z += sz * d;
      }
      weight[n] = amount;
      position[v * 3] = x; position[v * 3 + 1] = y; position[v * 3 + 2] = z;
      normal[v * 3] = nx; normal[v * 3 + 1] = ny; normal[v * 3 + 2] = nz;
      if (cw > 0.001) horizon[v * 4 + 3] = -1 - 2 * cw;
      placed[n * 3] = x; placed[n * 3 + 1] = y; placed[n * 3 + 2] = z;
    }
    const at = (I, J) => (I < 0 || J < 0 || I >= wide || J >= high ? -1 : slot[I * high + J]);
    // Each vertex's own normal from its neighbours, then the creases sharpened as on the coarse wall.
    const own = new Float32Array(count * 3);
    for (let n = 0; n < count; n++) {
      const I = where[n * 5], J = where[n * 5 + 1];
      const l = at(I - 1, J), r = at(I + 1, J), b = at(I, J - 1), t = at(I, J + 1);
      const A = (l < 0 ? n : l) * 3, B = (r < 0 ? n : r) * 3, C = (b < 0 ? n : b) * 3, D = (t < 0 ? n : t) * 3;
      const ux = placed[B] - placed[A], uy = placed[B + 1] - placed[A + 1], uz = placed[B + 2] - placed[A + 2];
      const vx = placed[D] - placed[C], vy = placed[D + 1] - placed[C + 1], vz = placed[D + 2] - placed[C + 2];
      const nx = (uy * vz - uz * vy) * side, ny = (uz * vx - ux * vz) * side, nz = (ux * vy - uy * vx) * side;
      const len = Math.hypot(nx, ny, nz);
      if (len > 1e-9) { own[n * 3] = nx / len; own[n * 3 + 1] = ny / len; own[n * 3 + 2] = nz / len; }
    }
    for (let n = 0; n < count; n++) {
      const I = where[n * 5], J = where[n * 5 + 1], v = first + n;
      const round = [at(I - 1, J), at(I + 1, J), at(I, J - 1), at(I, J + 1)];
      let ax = 0, ay = 0, az = 0;
      for (const q of round) {
        const o = (q < 0 ? n : q) * 3;
        ax += own[o] / 4; ay += own[o + 1] / 4; az += own[o + 2] / 4;
      }
      let nx = own[n * 3] * 1.7 - ax * 0.7, ny = own[n * 3 + 1] * 1.7 - ay * 0.7, nz = own[n * 3 + 2] * 1.7 - az * 0.7;
      const len = Math.hypot(nx, ny, nz);
      const k = len > 1e-9 ? smoothstep(0, 0.45, weight[n]) : 0;
      if (k > 0) {
        nx = normal[v * 3] * (1 - k) + (nx / len) * k;
        ny = normal[v * 3 + 1] * (1 - k) + (ny / len) * k;
        nz = normal[v * 3 + 2] * (1 - k) + (nz / len) * k;
      } else {
        nx = normal[v * 3]; ny = normal[v * 3 + 1]; nz = normal[v * 3 + 2];
      }
      const m = Math.hypot(nx, ny, nz) || 1;
      normal[v * 3] = nx / m; normal[v * 3 + 1] = ny / m; normal[v * 3 + 2] = nz / m;
      // Shade held in the shape: what lies back from the rock round it, and what is tucked under a lip.
      if (weight[n] > 0) {
        let sum = 0, got = 0;
        for (let p = -3; p <= 3; p += 3) {
          for (let q = -3; q <= 3; q += 3) {
            const o = at(I + p, J + q);
            if (o >= 0 && o !== n) { sum += moved[o]; got++; }
          }
        }
        const sunk = got ? saturate((sum / got - moved[n]) / 0.55) : 0;
        let under = 0;
        for (let q = 1; q <= 4; q++) {
          const o = at(I, J + q);
          if (o >= 0) under = Math.max(under, saturate((moved[o] - moved[n] - 0.08 - q * 0.07) / 0.45) * (1 - (q - 1) / 5));
        }
        const dark = Math.max(sunk * 0.7, under * 0.85, cracked[n] * 0.55) * weight[n];
        data[v * 4 + 3] = saturate(data[v * 4 + 3] * (1 - dark * 0.72) + lipped[n] * 0.1);
        // Moss takes on the ledges' tops, where water and footing meet.
        data[v * 4 + 1] = Math.max(data[v * 4 + 1], lipped[n] * smoothstep(0.25, 0.65, normal[v * 3 + 1]) * 0.95);
      }
    }
    for (const a of fine.cells) {
      const i = Math.floor(a / nv), j = a % nv;
      for (let p = 0; p < CRAG_U; p++) {
        for (let q = 0; q < CRAG_V; q++) {
          const I = (i - i0) * CRAG_U + p, J = (j - j0) * CRAG_V + q;
          const A = first + at(I, J), B = first + at(I + 1, J), C = first + at(I, J + 1), D = first + at(I + 1, J + 1);
          tri(A, B, C); tri(C, B, D);
        }
      }
    }
  }

  // -------------------------------------------------------------------------------------- the farm's ground
  // Laid out from the farm itself, in metres along the shore from the house and metres below the yard: one track
  // that winds down through the meadow and two old field walls, neither of them straight.
  const TRACK = [[9, -0.4], [21, -4.5], [27, -8], [13, -11.5], [2, -14], [6, -17.5], [21, -21], [37, -24.5], [47, -31]];
  const WALLS = [
    [[-52, -17], [-41, -12.5], [-29, -13.5], [-17, -10], [-6, -11.2], [7, -8.8], [15, -9.6]],
    [[-17, -10], [-22, -15.5], [-18, -21], [-26, -27]],
    [[22, -20], [31, -15.5], [43, -17], [52, -13]],
  ];
  const turned = (farm) => (rand(Math.round(farm.z), 3, 7, 211) < 0.5 ? -1 : 1);
  /** Distance from (u, w) to a line through `points`, the fall counted double: the slope lies at about thirty degrees. */
  function lineDistance(points, u, w) {
    let best = 1e9;
    for (let i = 1; i < points.length; i++) {
      const ax = points[i - 1][0], ay = points[i - 1][1] * 1.9, bx = points[i][0] - ax, by = points[i][1] * 1.9 - ay;
      const t = saturate(((u - ax) * bx + (w * 1.9 - ay) * by) / (bx * bx + by * by));
      const d = Math.hypot(u - ax - bx * t, w * 1.9 - ay - by * t);
      if (d < best) best = d;
    }
    return best;
  }
  function trackAt(farm, z, y) {
    const u = (z - farm.z) * turned(farm) + N.n2(y / 4.3, z / 13) * 1.3;
    return 1 - smoothstep(0.9, 2.9, lineDistance(TRACK, u, y - farm.height));
  }

  /** The field walls, stone on stone with gaps where they have fallen, and boulders the ground has thrown up. */
  function layFarmStones(side, z0, z1, nu, nv, cols, disp, seg) {
    const out = [];
    for (const farm of fjord.farmsIn(z0 - 90, z1 + 90)) {
      if (farm.side !== side) continue;
      const way = turned(farm), id = Math.round(farm.z);
      /** Where the field as built lies, `u` along from the house and `w` below the yard. */
      const ground = (u, w) => {
        const z = farm.z + u * way;
        if (z < z0 || z >= z1) return null;
        let c = 2;
        while (c < nu && cols[c + 1] < z) c++;
        const f = saturate((z - cols[c]) / Math.max(1e-6, cols[c + 1] - cols[c]));
        const target = farm.height + w;
        const on = (column) => {
          for (let j = 1; j < nv; j++) {
            const sg = seg[column * nv + j];
            if (sg < 4.6) continue;
            if (sg > 6.1) return null;
            const o = (column * nv + j) * 3, q = o - 3;
            if (disp[o + 1] >= target && disp[q + 1] < target) {
              const t = (target - disp[q + 1]) / (disp[o + 1] - disp[q + 1]);
              return [disp[q] + (disp[o] - disp[q]) * t, target, disp[q + 2] + (disp[o + 2] - disp[q + 2]) * t, j];
            }
          }
          return null;
        };
        const a = on(c), b = on(c + 1);
        if (!a || !b) return null;
        return { x: lerp(a[0], b[0], f), y: target, z: lerp(a[2], b[2], f), i: Math.min(nu - 1, c - 2), j: a[3] };
      };
      const stone = (at, size, key, flat, tone, mossy) => {
        const r = (m) => rand(key, m, id, 223);
        const spin = r(1) * 6.283, cos = Math.cos(spin), sin = Math.sin(spin);
        const sx = size * (0.8 + r(2) * 0.5), sy = size * flat * (0.7 + r(3) * 0.5), sz = size * (0.8 + r(4) * 0.5);
        const points = ICO.map((p, m) => {
          const bumpy = 0.66 + rand(key, m + 11, id, 227) * 0.62;
          const px = p[0] * sx * bumpy, py = p[1] * sy * bumpy, pz = p[2] * sz * bumpy;
          return [at.x + px * cos - pz * sin, at.y + sy * 0.35 + py, at.z + px * sin + pz * cos];
        });
        const faces = shear(FACES.map((face) => face.map((m) => points[m])), at.x, at.y + sy * 0.35, at.z, size, key * 7 + id, 3);
        out.push({ faces, size, low: at.y - sy * 0.4, i: at.i, j: at.j, tone, cx: at.x, cy: at.y, cz: at.z, mossy, walling: key < 5000 });
      };
      WALLS.forEach((wall, which) => {
        let key = which * 1000;
        for (let n = 1; n < wall.length; n++) {
          const [au, aw] = wall[n - 1], [bu, bw] = wall[n];
          const length = Math.hypot(bu - au, (bw - aw) * 1.9);
          for (let l = 0; l < length; l += 0.8) {
            key++;
            const t = l / length;
            const u = lerp(au, bu, t) + N.n2(key / 9.3, which * 3.1) * 1.1;
            const w = lerp(aw, bw, t) + N.n2(key / 6.7, which * 5.9 + 2) * 0.7;
            // Fallen for a stretch here and there, and open where the track goes through.
            if (N.n2(key / 11, which * 7.7 + id * 0.013) > 0.2 || rand(key, 8, id, 229) < 0.07 || lineDistance(TRACK, u, w) < 2.6) continue;
            const at = ground(u, w);
            if (at) stone(at, 0.52 + rand(key, 5, id, 229) * 0.38, key, 0.86, 1.0 + rand(key, 6, id, 229) * 0.35, 0.5 + rand(key, 7, id, 229) * 0.5);
          }
        }
      });
      // Boulders: knots of them about the edges of the meadow, a few out in it.
      for (let q = 0; q < 74; q++) {
        const r = (m) => rand(q, m, id, 233);
        const edge = q < 56;
        const u = edge ? (r(1) < 0.5 ? -1 : 1) * (36 + r(2) * 30) : (r(2) - 0.5) * 78;
        const w = edge ? -2 - r(3) * 31 : -4 - r(3) * 24;
        const cu = u + N.n2(q / 3.1, id * 0.7) * 7;
        if (lineDistance(TRACK, cu, w) < 3.4) continue;
        const at = ground(cu, w);
        if (at) stone(at, 0.4 + r(4) ** 3 * (edge ? 2.3 : 1.2), 5000 + q, 0.66, 0.74 + r(5) * 0.4, r(6));
      }
    }
    return out;
  }

  // -------------------------------------------------------------------------------------- the shore's stones
  /** Each face of a large stone broken into four, every new corner knocked in or out (shared edges agree). */
  function broken(faces, size, salt, rough = 0.34) {
    const knocked = new Map();
    const between = (a, b) => {
      const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2;
      const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
      let v = knocked.get(key);
      if (!v) {
        const bump = (m) => (rand(Math.round(x * 64) + m, Math.round(y * 64), Math.round(z * 64), 131) - 0.5 + (salt - 0.5) * 0.1) * size * rough;
        knocked.set(key, v = [x + bump(0), y + bump(1) * 0.7, z + bump(2)]);
      }
      return v;
    };
    return faces.flatMap(([a, b, c]) => {
      const ab = between(a, b), bc = between(b, c), ca = between(c, a);
      return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]];
    });
  }

  /**
   * A fallen block is cut along the joints it came away on: whatever sticks out past a few planes is shorn off
   * flat, which leaves hard faces and edges in place of a rounded, even stone.
   */
  function shear(faces, cx, cy, cz, size, key, cuts) {
    const planes = [];
    for (let m = 0; m < cuts; m++) {
      const a = rand(key, m, 1, 137) * 6.283, b = (rand(key, m, 2, 137) - 0.35) * 1.5;
      const nx = Math.cos(a) * Math.cos(b), ny = Math.sin(b), nz = Math.sin(a) * Math.cos(b);
      planes.push([nx, ny, nz, size * (0.42 + rand(key, m, 3, 137) * 0.34)]);
    }
    const moved = new Map();
    const cutPoint = (p) => {
      let q = moved.get(p);
      if (q) return q;
      let x = p[0] - cx, y = p[1] - cy, z = p[2] - cz;
      for (const [nx, ny, nz, far] of planes) {
        const over = x * nx + y * ny + z * nz - far;
        if (over > 0) { x -= nx * over; y -= ny * over; z -= nz * over; }
      }
      moved.set(p, q = [cx + x, cy + y, cz + z]);
      return q;
    };
    return faces.map((face) => face.map(cutPoint));
  }

  /**
   * Fallen blocks and boulders along the foot of the wall, many on a stony shore, a few big ones under a
   * plunging one, half in the water. None where people have built.
   */
  function layRocks(job, lod, nu, nv, cols, prof, disp) {
    const out = [];
    const salt = (job.k * 4 + (job.side > 0 ? 1 : 0)) * 4 + 3;
    const side = job.side;
    for (let i = 1; i < nu - 1; i++) {
      const c = i + 2, P = prof[c];
      if (P.village) continue;
      const width = (cols[c + 1] - cols[c - 1]) / 2;
      // In heaps with bare stretches between them, never a kerb of even stones.
      const gather = smoothstep(-0.08, 0.5, N.n2(cols[c] / 19 + side * 5, 1.7) + 0.4 * N.n2(cols[c] / 7.3, side * 2.1));
      const per = (P.kind.stony * 1.25 + P.kind.plunge * 0.34 + 0.52) * (0.14 + 2.2 * gather) * width * 0.68 * lod.rocks;
      const count = Math.floor(per + rand(i, salt, 1, 71));
      for (let q = 0; q < Math.min(count, 6); q++) {
        const r = (m) => rand(i, q * 16 + m, salt, 73);
        let size = 0.34 + Math.pow(r(0), 3.2) * (P.kind.plunge > 0.5 ? 4.6 : 3.4);
        if (lod.rocks < 1) size = Math.max(1.3, size * 1.35);
        // Where along the rise of the bank, measured inland from the waterline on the rock as built.
        const inland = -1.9 + r(1) * (2.2 + Math.max(P.off[2], 1) * 1.15);
        let j = 1;
        while (j < nv - 2 && !(disp[(c * nv + j) * 3 + 1] > -0.3 && side * (disp[(c * nv + j) * 3] - P.shore) >= inland)) j++;
        const o = (c * nv + j) * 3;
        const y = clamp(disp[o + 1], -0.2, 6.5);
        const x = (inland < 0 ? P.shore + side * inland : disp[o]) + side * (r(2) - 0.5) * 1.2;
        const z = disp[o + 2] + (r(3) - 0.5) * width * 1.6;
        const spin = r(4) * 6.283, cos = Math.cos(spin), sin = Math.sin(spin);
        const sx = size * (0.75 + r(5) * 0.7), sy = size * (0.5 + r(6) * 0.45), sz = size * (0.75 + r(7) * 0.6);
        const lean = (r(8) - 0.5) * 0.7;
        const points = ICO.map((p, m) => {
          const bumpy = 0.62 + rand(i * 31 + m, q, salt, 79) * 0.72;
          const px = p[0] * sx * bumpy, py = p[1] * sy * bumpy, pz = p[2] * sz * bumpy;
          return [x + px * cos - pz * sin, y + size * 0.12 + py + px * lean * 0.4, z + px * sin + pz * cos];
        });
        let faces = FACES.map((face) => face.map((m) => points[m]));
        const key = (i * 97 + q) * 131 + salt;
        if (size > 1.0) faces = broken(faces, size, rand(i, q, salt, 83), 0.3);
        if (size > 2.4 && lod.rocks >= 1) faces = broken(faces, size, rand(i, q, salt, 89), 0.15);
        faces = shear(faces, x, y + size * 0.12, z, size, key, size > 0.95 ? 5 : 3);
        out.push({ faces, size, low: y - size * 0.4, i, j, tone: 0.3 + r(9) * 0.46, cx: x, cy: y - size * 0.1, cz: z, mossy: r(10) });
      }
    }
    return out;
  }

  // ---------------------------------------------------------------------------------------- trees
  function growTrees(job, lod, lodIndex, nu, nv, position, normal, forest, scrub, horizon, z0, prof) {
    const lists = Array.from({ length: SPECIES_COUNT }, () => []);
    const area = lod.tree * lod.tree;
    const salt = (job.k * 4 + (job.side > 0 ? 1 : 0)) * 4 + lodIndex;
    for (let i = 0; i < nu - 1; i++) {
      const P = prof[i + 2];
      const wooded = 1 - Math.max(P.kind.plunge, P.kind.stony);
      for (let j = 0; j < nv - 1; j++) {
        const a = i * nv + j, b = a + nv, c = a + 1, d = b + 1;
        const dens = (forest[a] + forest[b] + forest[c] + forest[d]) / 4;
        const low = (scrub[a] + scrub[b] + scrub[c] + scrub[d]) / 4;
        if (dens < 0.06 && low < 0.06) continue;
        const ax = position[a * 3], ay = position[a * 3 + 1], az = position[a * 3 + 2];
        const ux = position[b * 3] - ax, uy = position[b * 3 + 1] - ay, uz = position[b * 3 + 2] - az;
        const vx = position[c * 3] - ax, vy = position[c * 3 + 1] - ay, vz = position[c * 3 + 2] - az;
        const surfaceArea = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
        // Steep faces are seen nearly face-on, so they need fewer crowns per square metre to look closed.
        const steep = 1 - 0.28 * smoothstep(0.75, 0.2, normal[a * 3 + 1]);
        // Woods grow in clumps with ragged gaps between them, and each clump has an age of its own: that is
        // what gives a canopy its swell and fall. (Placed by chance in every cell, never in step with the mesh.)
        const wz = az + z0;
        const clump = N.n3(ax / 17, ay / 13, wz / 17) + 0.6 * N.n3(ax / 43 + 5, ay / 31, wz / 43);
        const thick = clamp(1.1 + clump * 1.25, 0.5, 2.0);
        const age = saturate(0.5 + N.n3(ax / 38 + 17, ay / 27, wz / 38) * 1.25);
        // (Hardly a stem where the mask is thin: the woods end at an edge, with bare rock beyond it.)
        const expected = (surfaceArea / area) * smoothstep(0.26, 0.86, dens) * steep * thick * 0.94;
        const count = Math.min(7, Math.floor(expected + rand(a, 0, salt, 7)));
        for (let q = 0; q < count; q++) {
          const r0 = rand(a, q, salt, 11), r1 = rand(a, q, salt, 23), r2 = rand(a, q, salt, 37), r3 = rand(a, q, salt, 41), r4 = rand(a, q, salt, 47);
          const px = ax + ux * r0 + vx * r1, py = ay + uy * r0 + vy * r1, pz = az + uz * r0 + vz * r1;
          if (py < 0.9) continue;
          const twz = pz + z0;
          // Stands: birch low and in patches, spruce in dark blocks, pine up on the dry rock.
          const stand = N.n3(px / 74, py / 58, twz / 74) + (r2 - 0.5) * 0.55;
          const birchLine = 0.1 - smoothstep(40, 330, py) * 0.46;
          // (Up on the steep ledges it is mostly low birch and juniper, the spruce only in their own dark stands.)
          const ledgy = smoothstep(0.55, 0.25, normal[a * 3 + 1]) * smoothstep(40, 90, py);
          let species = stand + (r3 - 0.5) * 0.4 < birchLine + ledgy * 0.36 || (py < 9 && r4 < 0.55 * wooded) ? 1 : 0;
          if (species === 0 && (py > 250 ? N.n3(px / 53 + 8, py / 53, twz / 53) + (r3 - 0.5) * 0.6 > 0.12 : r3 > 0.92)) species = 2;
          const stunt = 1 - 0.46 * smoothstep(340, 590, py);
          const cliffy = 1 - 0.36 * smoothstep(0.62, 0.12, normal[a * 3 + 1]);
          // Many small, a few tall: saplings under the old trees, and here and there one head above the rest.
          const own = 0.36 + 0.92 * Math.pow(r0 * 0.45 + r4 * 0.55, 1.3) + (r3 > 0.955 ? 0.42 : 0);
          const stature = own * (0.56 + 0.8 * age);
          const kind = species === 0 ? 12.4 : species === 1 ? 8.2 : 9.8;
          let height = kind * stature * stunt * cliffy * lod.grow;
          const hz = horizon[a * 4] + (horizon[d * 4] - horizon[a * 4]) * r1;
          // Trees grow up toward the light, rooted a little into the rock and leaning out over steep ground.
          let out = smoothstep(0.7, 0.1, normal[a * 3 + 1]) * height * 0.12;
          // At a wooded shore the lowest ones reach out over their own reflection.
          const edge = (1 - smoothstep(2.2, 6, py)) * wooded;
          if (edge > 0) { out += edge * (0.7 + r2 * 1.9); height *= 1 - edge * 0.22; }
          const width = (0.74 + r2 * 0.56) * (1 + edge * 0.4) * (species === 1 ? 1.06 : 1);
          // (Some of the birches at the very edge bow out over the water.)
          const bows = species === 1 && edge > 0.45 && r4 < 0.62;
          lists[species].push(
            px + normal[a * 3] * out - job.side * edge * 0.9, py - height * 0.085 - edge * 0.5, pz + normal[a * 3 + 2] * out,
            bows ? height * 1.18 : height, r1 * 0.999 + species * 2, hz, bows ? -job.side * (10 + width) : width, r3,
          );
        }
        // Scrub and saplings: in the gaps, under the edges of the clumps, over ledges and down to the water.
        if (lodIndex > 0) continue;
        const gaps = clamp(1.25 - thick * 0.55, 0.3, 1.2);
        // (Higher up they only grow where growth has really taken hold: strewn singly they look stuck on.)
        const wanted = (surfaceArea / 28) * smoothstep(ay < 9 ? 0.07 : 0.34, 0.76, Math.max(low, dens)) * gaps * (1 + 0.9 * (1 - smoothstep(3, 9, ay)) * wooded);
        const bushes = Math.min(3, Math.floor(wanted + rand(a, 1, salt, 59)));
        for (let q = 0; q < bushes; q++) {
          const r0 = rand(a, q, salt, 61), r1 = rand(a, q, salt, 63), r2 = rand(a, q, salt, 67), r3 = rand(a, q, salt, 71);
          const px = ax + ux * r0 + vx * r1, py = ay + uy * r0 + vy * r1, pz = az + uz * r0 + vz * r1;
          if (py < 0.7) continue;
          const height = 1.1 + r2 * r2 * 2.9;
          const edge = (1 - smoothstep(1.6, 4.5, py)) * wooded;
          lists[3].push(
            px + normal[a * 3] * height * 0.12 - job.side * edge * (0.4 + r3), py - height * 0.2 - edge * 0.4,
            pz + normal[a * 3 + 2] * height * 0.12, height,
            r1 * 0.999 + 6, horizon[a * 4] + (horizon[d * 4] - horizon[a * 4]) * r1, 0.8 + r3 * 0.65, r0,
          );
        }
      }
    }
    // Each species on its own for the detailed shapes, and everything mixed for the shared crown. Seen from
    // that far, one bush in two, a little larger, stands for the scrub: it is what joins the crowns into mats.
    const mixed = [...lists[0], ...lists[1], ...lists[2]];
    const scrubList = lists[3];
    for (let o = 0; o < scrubList.length; o += 16) {
      const bushAt = scrubList.slice(o, o + 8);
      bushAt[3] *= 1.45;
      for (const v of bushAt) mixed.push(v);
    }
    return [...lists, mixed].map((list) => {
      const count = list.length / 8;
      const a = new Float32Array(count * 4), b = new Float32Array(count * 4);
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
      // Shuffled so that drawing the first n of them thins the whole forest evenly.
      const order = Array.from({ length: count }, (_, i) => i);
      for (let i = count - 1; i > 0; i--) {
        const r = Math.floor(rand(i, salt, count, 53) * (i + 1));
        const q = order[i]; order[i] = order[r]; order[r] = q;
      }
      for (let i = 0; i < count; i++) {
        const o = order[i] * 8;
        a[i * 4] = list[o]; a[i * 4 + 1] = list[o + 1]; a[i * 4 + 2] = list[o + 2]; a[i * 4 + 3] = list[o + 3];
        b[i * 4] = list[o + 4]; b[i * 4 + 1] = list[o + 5]; b[i * 4 + 2] = list[o + 6]; b[i * 4 + 3] = list[o + 7];
        if (list[o] < minX) minX = list[o]; if (list[o] > maxX) maxX = list[o];
        if (list[o + 1] < minY) minY = list[o + 1]; if (list[o + 1] > maxY) maxY = list[o + 1];
        if (list[o + 2] < minZ) minZ = list[o + 2]; if (list[o + 2] > maxZ) maxZ = list[o + 2];
      }
      return { count, a, b, bounds: count ? [minX - 8, minY, minZ - 8, maxX + 8, maxY + 24, maxZ + 8] : null };
    });
  }

  // ------------------------------------------------------------- the water's shadow and shore map rows
  function buildField(k) {
    const rows = CHUNK / FIELD.dz, cols = FIELD.cols;
    const data = new Float32Array(rows * cols * 4);
    const row0 = k * rows;
    const hzStep = 3;
    for (let r = 0; r < rows; r++) {
      const z = (row0 + r + 0.5) * FIELD.dz;
      const left = fjord.shoreX(-1, z), right = fjord.shoreX(1, z);
      let prevH = 0, prevC = -99;
      const hzCol = new Float32Array(Math.ceil(cols / hzStep) + 1);
      for (let q = 0; q < hzCol.length; q++) {
        const c = Math.min(cols - 1, q * hzStep);
        const x = FIELD.x0 + (c + 0.5) * FIELD.dx;
        const dist = Math.min(x - left, right - x);
        hzCol[q] = dist > -30 ? surface.horizonTan(clamp(x, left + 6, right - 6), 1.5, z, sun[0], sun[1], 1.5) : prevH;
        prevH = hzCol[q]; prevC = c;
      }
      for (let c = 0; c < cols; c++) {
        const x = FIELD.x0 + (c + 0.5) * FIELD.dx;
        const q = Math.floor(c / hzStep), f = (c % hzStep) / hzStep;
        const o = (r * cols + c) * 4;
        data[o] = lerp(hzCol[q], hzCol[Math.min(hzCol.length - 1, q + 1)], f);
        data[o + 1] = clamp(Math.min(x - left, right - x), -64, 512);
        // Mist gathers in patches that drift along the shores and pools in the side valleys.
        data[o + 2] = saturate(0.5 + N.fbm2(x / 520 + 3.3, z / 640, 3) * 1.5 + (fjord.armExtra(x < (left + right) / 2 ? -1 : 1, z) > 90 ? 0.2 : 0));
        data[o + 3] = 1;
      }
    }
    return { row0, rows, data };
  }

  return { build, buildField };
}
