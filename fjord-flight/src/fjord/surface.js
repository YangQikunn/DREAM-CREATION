// The walls: a cross-section (profile) for each side at every z, from under the water up the shore, the forested
// apron, the cliff bands and ledges to the ridge; plus the rock relief laid over it. Pure JS, shared by the
// chunk workers (meshes, trees, shadows) and the main thread (camera and flight safety).
//
// The relief is fractured gneiss, not noise: the wall is cut into irregular blocks at three sizes (great slabs
// and pillars, blocks, small blocks), each a flat facet standing proud of or sunk into its neighbours and tilted
// its own way (so some overhang), split by leaning joint sets, scored by slanting gullies and stepped by ledges
// that start and stop.
import { clamp, lerp, smoothstep, saturate, bell } from './noise.js';

export const POINTS = 14;
/** How far below a farm's yard its fields reach down the slope, in metres. */
export const FARM_FIELDS = 30;
// How much of the rock relief each control point takes (0 smooth shore or ledge .. 1 bare cliff).
const RELIEF = [0.04, 0.12, 0.3, 0.34, 0.38, 0.66, 1.0, 1.0, 0.74, 0.46, 0.92, 0.6, 0.72, 0.5];
// Vertex rows are shared out along each segment of the profile by these weights (detail where the camera looks;
// the back of the mountain beyond the skyline is hardly ever seen).
const ROWS = [0.3, 1.7, 1.2, 1.1, 1.1, 1.18, 1.3, 1.12, 1.15, 1.08, 0.55, 0.27, 0.1];

// ---------------------------------------------------------------------------------------- fractured blocks
const cellHash = (i, j, k, s) => {
  let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(k, 0x9e3779b1) ^ s;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

/** One block's face: a plane standing off the wall by its own amount and tilted its own way. About [-1.2, 1.2]. */
const facet = (h, dx, dy, dz) => {
  const r = Math.imul(h ^ 0x5bd1e995, 0x2c1b3c6d) >>> 0;
  return ((r & 255) / 127.5 - 1) * 0.72
    - ((((r >>> 8) & 255) / 127.5 - 1) * dx + (((r >>> 16) & 255) / 127.5 - 1) * dy + ((r >>> 24) / 127.5 - 1) * dz) * 0.62;
};

/**
 * Space cut into irregular cells (a jittered lattice, nearest of the eight around the point). out.v is the face
 * height, blended across a joint `soft` cells wide so the mesh can hold the edge; out.edge is how far (in cells)
 * the point is from the nearest joint.
 */
function blockField(x, y, z, salt, soft, out) {
  const ix = Math.floor(x - 0.5), iy = Math.floor(y - 0.5), iz = Math.floor(z - 0.5);
  let a = 1e9, b = 1e9, ha = 0, hb = 0, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
  for (let k = iz; k <= iz + 1; k++) {
    for (let j = iy; j <= iy + 1; j++) {
      for (let i = ix; i <= ix + 1; i++) {
        const h = cellHash(i, j, k, salt);
        const dx = x - (i + 0.22 + (h & 1023) * 0.000547);
        const dy = y - (j + 0.22 + ((h >>> 10) & 1023) * 0.000547);
        const dz = z - (k + 0.22 + ((h >>> 20) & 1023) * 0.000547);
        const d = dx * dx + dy * dy + dz * dz;
        if (d < a) {
          b = a; hb = ha; bx = ax; by = ay; bz = az;
          a = d; ha = h; ax = dx; ay = dy; az = dz;
        } else if (d < b) {
          b = d; hb = h; bx = dx; by = dy; bz = dz;
        }
      }
    }
  }
  const edge = Math.sqrt(b) - Math.sqrt(a);
  const va = facet(ha, ax, ay, az);
  if (edge < soft) {
    const w = 0.5 + 0.5 * smoothstep(0, soft, edge);
    out.v = va * w + facet(hb, bx, by, bz) * (1 - w);
  } else out.v = va;
  out.edge = edge;
  out.id = ha;
  return out;
}

/**
 * One set of parallel joints: s counts planes (one per unit). Some planes are open cracks, most are not.
 * Returns 0 away from a crack .. 1 in the bottom of it.
 */
function joint(s, width, share, salt) {
  const i = Math.floor(s + 0.5);
  const f = Math.abs(s - i);
  if (f >= width) return 0;
  const h = cellHash(i, 17, salt, 0x6a09e667);
  if ((h & 255) > share * 255) return 0;
  return (1 - f / width) * (0.45 + ((h >>> 8) & 255) / 464);
}

// ---------------------------------------------------------------------------------------- the jointed wall
// What reads on a gneiss wall from across the fjord: tall irregular blocks standing proud or set back, whose
// undersides are overhangs and whose tops are ledges; belts of harder rock running level or on a slant for a
// stretch and then giving out; and narrow chimneys cut down the joints. Edges are as narrow as the mesh can hold,
// so the low sun draws them with hard shadows.
const jit = (i, salt) => (cellHash(i, 5, salt, 0x2f1b3a91) & 1023) / 1023;
const colEdge = (i, w, salt) => (i + (jit(i, salt) - 0.5) * 0.74) * w;
const rowEdge = (i, j, salt) => j + ((cellHash(i, j, salt, 0x51ab77c3) & 1023) / 1023 - 0.5) * 0.7;

/** One block's face: mostly near the mean wall, a few standing well out or set well back, each turned its own way. */
const blockFace = (i, j, salt, across) => {
  const h = cellHash(i, j, salt, 0x7c3d9e15);
  const a = (h & 255) / 127.5 - 1, b = ((h >>> 8) & 255) / 127.5 - 1;
  return Math.sign(a) * Math.pow(Math.abs(a), 1.25) + b * across * 0.85;
};

/** One column of blocks at (s, y). Sets lg.v, and how much of a ledge top or a roof's underside this point is. */
const lg = { v: 0, ledge: 0, roof: 0 };
function column(i, s, y, w, tall, salt, soft) {
  const a = colEdge(i, w, salt), b = colEdge(i + 1, w, salt);
  const across = (s - (a + b) / 2) / w;
  // Each column is cut by its own slanting breaks, at its own heights.
  const at = (y + (s - (a + b) / 2) * (jit(i, salt + 1) - 0.5) * 1.1) / tall + jit(i, salt + 2) * 9;
  let j = Math.floor(at);
  if (at < rowEdge(i, j, salt)) j--; else if (at >= rowEdge(i, j + 1, salt)) j++;
  const below = (at - rowEdge(i, j, salt)) * tall, above = (rowEdge(i, j + 1, salt) - at) * tall;
  let v = blockFace(i, j, salt, across);
  lg.ledge = 0; lg.roof = 0;
  if (below < soft) {
    // The underside: where this block stands out past the one under it, it overhangs.
    const u = blockFace(i, j - 1, salt, across);
    const t = 0.5 + 0.5 * smoothstep(0, soft, below);
    if (v > u) lg.roof = Math.min(1, v - u) * (1 - below / soft);
    else lg.ledge = Math.min(1, u - v) * (1 - below / soft);
    v = u + (v - u) * t;
  } else if (above < soft * 1.6) {
    const o = blockFace(i, j + 1, salt, across);
    const t = 0.5 + 0.5 * smoothstep(0, soft * 1.6, above);
    if (v > o) lg.ledge = Math.min(1, v - o) * (1 - above / (soft * 1.6));
    else lg.roof = Math.min(1, o - v) * (1 - above / (soft * 1.6));
    v = o + (v - o) * t;
  }
  lg.v = v;
}

function jointedBlocks(s, y, w, tall, salt, soft, out) {
  let i = Math.floor(s / w);
  if (s < colEdge(i, w, salt)) i--; else if (s >= colEdge(i + 1, w, salt)) i++;
  const a = colEdge(i, w, salt), b = colEdge(i + 1, w, salt);
  column(i, s, y, w, tall, salt, soft);
  let v = lg.v, ledge = lg.ledge, roof = lg.roof;
  const near = s - a < b - s ? s - a : b - s;
  if (near < soft) {
    const other = s - a < b - s ? i - 1 : i + 1;
    column(other, s, y, w, tall, salt, soft);
    const t = 0.5 + 0.5 * smoothstep(0, soft, near);
    v = lg.v + (v - lg.v) * t;
    ledge = lg.ledge + (ledge - lg.ledge) * t;
    roof = lg.roof + (roof - lg.roof) * t;
  }
  out.v = v; out.ledge = ledge; out.roof = roof;
  // The nearest joint between columns (for chimneys).
  out.edge = s - a < b - s ? i : i + 1;
  out.off = s - colEdge(out.edge, w, salt);
  return out;
}

// ---------------------------------------------------------------------------------------- the crag by a great fall
// The rock beside a great waterfall is flown past a few tens of metres off, far closer than the wall's mesh can
// show. There chunk-builder.js cuts the mesh finer and lays this fracturing on it.

/** Irregular upright blocks in a plane (nearest of the four jittered points about it). out.v about [-1.2, 1.2]. */
function shards(u, v, salt, soft, out) {
  const iu = Math.floor(u - 0.5), iv = Math.floor(v - 0.5);
  let a = 1e9, b = 1e9, ha = 0, hb = 0, ax = 0, ay = 0, bx = 0, by = 0;
  for (let j = iv; j <= iv + 1; j++) {
    for (let i = iu; i <= iu + 1; i++) {
      const h = cellHash(i, j, 3, salt);
      const dx = u - (i + 0.16 + (h & 1023) * 0.00066), dy = v - (j + 0.16 + ((h >>> 10) & 1023) * 0.00066);
      const d = dx * dx + dy * dy;
      if (d < a) { b = a; hb = ha; bx = ax; by = ay; a = d; ha = h; ax = dx; ay = dy; } else if (d < b) { b = d; hb = h; bx = dx; by = dy; }
    }
  }
  const edge = Math.sqrt(b) - Math.sqrt(a);
  const face = (h, dx, dy) => (((h >>> 20) & 255) / 127.5 - 1) * 0.7 + (((h >>> 4) & 255) / 127.5 - 1) * dx * 0.8 + (((h >>> 12) & 255) / 127.5 - 1) * dy * 0.55;
  let value = face(ha, ax, ay);
  if (edge < soft) {
    const w = 0.5 + 0.5 * smoothstep(0, soft, edge);
    value = value * w + face(hb, bx, by) * (1 - w);
  }
  out.v = value; out.edge = edge; out.pair = (ha ^ hb) >>> 0;
  return out;
}

export function createSurface(fjord) {
  const N = fjord.noise;
  const jb = { v: 0, ledge: 0, roof: 0, edge: 0, off: 0 };
  const sh = { v: 0, edge: 0, pair: 0 };

  /**
   * Metres to move the rock along its normal at (x, y, z): tall polygonal slabs, smaller broken blocks, deep
   * near-upright joints and bedding ledges whose tops stand out under rock set back above them. Almost all of it
   * is set back (the falling water, fitted to the unbroken wall, must still clear it). out.crack 0..1 in the joints.
   */
  function crag(x, y, z, out) {
    const s = z + x * 0.23;
    const w1 = N.n2(s / 13, y / 21), w2 = N.n2(s / 3.3 + 9.1, y / 5.1);
    const sc = s + w1 * 1.0 + w2 * 0.22 + y * 0.13;
    const tc = y + w2 * 0.5 + w1 * 0.7 - s * 0.06;
    shards(sc / 2.6, tc / 8.2, 0x3f17, 0.075, sh);
    let d = sh.v * 0.5 - 0.5;
    let crack = 0;
    if ((sh.pair & 7) < 4 && sh.edge < 0.15) { const c = 1 - sh.edge / 0.15; d -= c * 0.3; crack = c; }
    shards(sc / 1.05 + tc * 0.07, tc / 2.5 - sc * 0.09, 0x08a7, 0.11, sh);
    const shattered = smoothstep(-0.2, 0.32, N.n2(s / 14 + 31, y / 12));
    d += sh.v * (0.07 + 0.2 * shattered);
    if ((sh.pair & 7) < 2 && sh.edge < 0.18) { const c = (1 - sh.edge / 0.18) * shattered; d -= c * 0.14; crack = Math.max(crack, c * 0.6); }
    // Upright ribs between the master joints: each stands at its own depth, with a hard step to the next, and
    // some of the joints between them are open clefts over part of the height.
    const lean = sc + N.n2(s / 7.7 + 4.2, y / 27) * 0.9;
    const q = lean / 3.4;
    const i = Math.round(q);
    const off = (q - i) * 3.4;
    const rib = (k) => ((cellHash(k, 11, 2, 0x2b7e15) & 255) / 255 - 0.5) * 0.95;
    d += lerp(rib(i - 1), rib(i), smoothstep(-0.32, 0.32, off));
    if (Math.abs(off) < 0.75) {
      const h = cellHash(i, 9, 1, 0x1ab3c9);
      const cut = Math.pow(1 - Math.abs(off) / 0.75, 1.15) * smoothstep(-0.2, 0.2, N.n2(i * 3.71, y / 15 + 0.3));
      d -= cut * (0.5 + (h & 255) / 340);
      crack = Math.max(crack, cut);
    }
    // Bedding: a sharp lip with a flat top, the rock set back above it, each for a stretch and then giving out.
    let ledge = 0;
    // (Bent and pinched, and short in their runs: evenly ruled across the face they read as courses of masonry.)
    const bed = y + s * 0.17 + w1 * 1.5 + w2 * 0.35 + N.n2(s / 27 + 2.7, y / 41) * 3.4;
    const k = Math.floor(bed / 4.3);
    for (let j = k - 1; j <= k; j++) {
      const h = cellHash(j, 4, 21, 0x72e1b5);
      const foot = (j + 0.04 + (h & 255) / 280) * 4.3;
      if (bed < foot - 0.5 || bed > foot + 3.8) continue;
      const runs = smoothstep(0.0, 0.34, N.n2(s / 9.5 + j * 5.37, j * 2.71 + 0.5));
      if (runs <= 0) continue;
      const band = smoothstep(foot - 0.22, foot + 0.3, bed) * (1 - smoothstep(foot + 1.0, foot + 3.6, bed));
      d -= band * runs * (0.6 + ((h >>> 8) & 255) / 300);
      ledge = Math.max(ledge, runs * bell(bed - foot - 0.55, 1.3, 0.2));
    }
    d += N.n3(x / 1.5, y / 1.9, z / 1.5) * 0.06;
    out.d = d < 0.28 ? d : 0.28; out.crack = crack; out.ledge = ledge;
    return out;
  }

  /**
   * The jointed structure at (x, y, z): metres proud of the smooth wall, with ledge tops, overhangs and chimneys.
   * detail 0 keeps only the great blocks and belts (the far meshes cannot hold anything narrower).
   */
  function structure(x, y, z, style, detail, out) {
    const s = z + x * 0.23;
    // Joints lean, more here than there, and wander on their way up.
    const wander = N.n2(y / 96, s / 230) * 8 + N.n2(y / 31 + 7.3, s / 90) * 1.3;
    const lean = y * 0.1 + N.n1(s / 610 + 3.7) * 120;
    const sj = s + wander + lean * 0.42;
    // (A block's edge is never narrower than the mesh that has to carry it, or it comes out as saw teeth.)
    jointedBlocks(sj, y, 66, 118, 11, detail >= 2 ? 4.4 : detail >= 1 ? 7 : 10, jb);
    const amp = 5.6 + style * 7.8;
    let d = jb.v * amp;
    const great = d;                       // what the great blocks alone stand out by
    let belts = 0;
    let ledge = jb.ledge * smoothstep(0.1, 0.5, style + 0.2), roof = jb.roof, chimney = 0;
    if (detail > 0) {
      jointedBlocks(sj * 1.0 + y * 0.07 + 400, y, 22, 43, 23, detail >= 2 ? 3 : 5.4, jb);
      // Shattered stretches carry the small blocks; the great sound slabs hardly any.
      const fine = 1.1 + smoothstep(0.28, 0.72, style) * 3.1;
      d += jb.v * fine;
      ledge = Math.max(ledge, jb.ledge * 0.7 * smoothstep(0.35, 0.7, style));
      roof = Math.max(roof, jb.roof * 0.7);
      // Chimneys down some of those joints, each only over part of the height.
      const h = cellHash(jb.edge, 3, 91, 0x33a1c5);
      const width = 2.3 + ((h >>> 8) & 255) / 110;
      if ((h & 255) < 88 && Math.abs(jb.off) < width) {
        const run = smoothstep(0.02, 0.3, N.n2(jb.edge * 3.71, y / 130 + 0.4));
        const cut = Math.pow(1 - Math.abs(jb.off) / width, 0.7) * run;
        d -= cut * (3.6 + ((h >>> 16) & 255) / 42);
        chimney = cut;
      }
    }
    // Belts of harder rock: level here, slanting there, and only along parts of their run.
    const q = y + N.n1(s / 520 + 9.1) * 150 + s * 0.11 + N.n2(s / 57, y / 80) * 5;
    const SPACE = 54;
    const k = Math.floor(q / SPACE);
    for (let j = k - 1; j <= k; j++) {
      const h = cellHash(j, 1, 7, 0x6b2d11);
      const foot = (j + 0.1 + (h & 255) / 460) * SPACE, thick = 7 + ((h >>> 8) & 255) / 13;
      // (As soft as the mesh is coarse.)
      const e = detail >= 2 ? 1.5 : detail >= 1 ? 3.6 : 7;
      if (q < foot - e - 0.5 || q > foot + thick + e * 1.8 + 0.5) continue;
      const runs = smoothstep(-0.04, 0.3, N.n2(s / 118 + j * 7.31, j * 3.17 + 0.5));
      if (runs <= 0) continue;
      const deep = (2.6 + ((h >>> 16) & 255) / 46) * runs;
      const band = smoothstep(foot - e, foot + e * 0.75, q) * (1 - smoothstep(foot + thick - e * 0.85, foot + thick + e * 1.7, q));
      d += deep * (band - 0.3);
      belts += deep * (band - 0.3);
      ledge = Math.max(ledge, runs * bell(q - foot - thick - 0.6, 4.2, 0.2));
      roof = Math.max(roof, runs * bell(q - foot - 0.2, 3.2, 0.2));
    }
    if (detail >= 2) {
      // Thin hard beds between the great belts: short steps a few metres thick that cut every upright rib across,
      // so that sunlit edges break into blocks instead of running down the wall in one line.
      const q2 = y + N.n1(s / 290 + 4.2) * 70 + s * 0.15 + N.n2(s / 33, y / 41) * 2.2;
      const j = Math.floor(q2 / 15.5);
      const h = cellHash(j, 2, 13, 0x1d872b41);
      const foot = (j + 0.12 + (h & 255) / 640) * 15.5, thick = 4 + ((h >>> 8) & 255) / 46;
      if (q2 > foot - 1 && q2 < foot + thick + 2) {
        const runs = smoothstep(-0.06, 0.3, N.n2(s / 57 + j * 5.17, j * 2.31 + 0.7));
        const band = smoothstep(foot - 1.5, foot + 1.5, q2) * (1 - smoothstep(foot + thick - 1.4, foot + thick + 2.8, q2));
        d += (0.9 + ((h >>> 16) & 255) / 140) * runs * (band - 0.3) * (0.45 + style);
        ledge = Math.max(ledge, runs * 0.55 * bell(q2 - foot - thick - 0.7, 2.6, 0.2));
      }
    }
    out.big = great + belts;
    out.d = d; out.ledge = ledge; out.roof = roof; out.chimney = chimney;
    return out;
  }
  const st = { d: 0, big: 0, ledge: 0, roof: 0, chimney: 0 };


  /**
   * What the shore is like here: `plunge` (rock going straight down into deep water), `stony` (a bouldery
   * foot); neither means trees and scrub down to the water.
   */
  function shoreKind(side, z) {
    const s = side > 0 ? 1 : 0;
    const v = N.n2(z / 205, s * 8.7 + 2.3) + 0.55 * N.n2(z / 67, s * 3.3 + 7.1);
    return { plunge: smoothstep(0.02, 0.3, v), stony: smoothstep(0.02, 0.32, -v) };
  }

  // The farms and villages round a stretch of fjord, looked up once (every column of every chunk asks).
  const regions = new Map();
  function placesNear(z) {
    const k = Math.floor(z / 256);
    let r = regions.get(k);
    if (!r) {
      if (regions.size > 400) regions.clear();
      const z0 = k * 256 - 1360, z1 = k * 256 + 256 + 320;
      regions.set(k, r = { farms: fjord.farmsIn(z0, z1), villages: fjord.villagesIn(z0, z1) });
    }
    return r;
  }

  /** The cross-section of one side at z: control points (offset into the land, height) plus what acts on them. */
  function profile(side, z) {
    const s = side > 0 ? 1 : 0;
    const off = new Float64Array(POINTS), h = new Float64Array(POINTS), relief = Float64Array.from(RELIEF);
    const kind = shoreKind(side, z);

    // The forested apron: sometimes a tall slope of birch and spruce, sometimes the rock drops straight in.
    let apron = clamp(66 + N.n2(z / 430, s * 7.3 + 0.4) * 190 + N.n2(z / 150, s * 3.9 + 9.1) * 38, 4, 215);
    // The great waterfalls come down sheer rock into the water.
    for (const f of fjord.fallsIn(z - 330, z + 330)) {
      if (f.hero && f.side === side) apron = lerp(apron, 7, bell(z - f.z, 300, 0.3));
    }
    let grade = 0.82 + (N.n2(z / 260, s * 5.5 + 3.3) * 0.5 + 0.5) * 0.5;
    // A farm sits where the sun finds it. The low sun comes up the fjord almost along the wall, so for a long
    // way toward it the cliff lies back as one wooded slope that never stands between the farm and the sunrise.
    let open = 0;
    const places = placesNear(z);
    for (const f of places.farms) {
      if (f.side !== side || z - f.z < 40 || z - f.z > 620) continue;
      const w = bell(z - f.z - 270, 300, 0.62) * smoothstep(40, 110, z - f.z);
      if (w > open) {
        open = w;
        apron = lerp(apron, f.height + 78, w);
        grade = lerp(grade, 0.6, w);
      }
    }
    // So too beyond a village: its church and gables catch the morning sun down the fjord.
    for (const v of places.villages) {
      if (v.side !== side || z - v.z < 120 || z - v.z > 1300) continue;
      let w = bell(z - v.z - 640, 600, 0.6) * smoothstep(120, 330, z - v.z);
      // (A farm in that stretch keeps its own ground: the opening would swing its ledge out of true.)
      for (const f of places.farms) if (f.side === side) w *= smoothstep(180, 300, Math.abs(z - f.z));
      if (w > open) {
        open = w;
        apron = lerp(apron, 150, w);
        grade = lerp(grade, 0.52, w);
      }
    }
    // Under a farm the wooded slope climbs steeply to the foot of its sloping fields, a good way below the yard.
    for (const f of places.farms) {
      if (f.side !== side || Math.abs(z - f.z) > 150) continue;
      const w = bell(z - f.z, 145, 0.52);
      apron = lerp(apron, f.height - FARM_FIELDS, w);
      grade = lerp(grade, 1.38, w);
    }
    off[0] = -5; h[0] = -14;
    off[1] = 0; h[1] = 0;
    // The first step out of the water: a wall, a tumble of stones or a low bank.
    const lipOff = 2.2 + N.n2(z / 37, s * 2.1) * 1.3, lipH = 2.3 + N.n2(z / 53, s * 4.4) * 1.1;
    off[2] = lerp(lerp(lipOff, 0.6, kind.plunge), 5.4 + N.n2(z / 29, s * 6.2) * 2.6, kind.stony);
    h[2] = lerp(lerp(lipH, 5.6 + N.n2(z / 23, s * 1.3) * 3, kind.plunge), 1.5 + N.n2(z / 19, s * 9.8) * 0.7, kind.stony);
    const top = Math.max(h[2] + 1.5, apron);
    const run = (top - h[2]) / grade;
    off[5] = off[2] + run + 0.6; h[5] = top;
    // The apron is not one even ramp: it swells into spurs and sags into hollows.
    const sag = N.n2(z / 71, s * 8.1 + 4.4) * 0.13;
    off[3] = lerp(off[2], off[5], 0.36 + sag); h[3] = lerp(h[2], h[5], 0.29 - sag * 0.6);
    off[4] = lerp(off[2], off[5], 0.7 + sag * 0.5); h[4] = lerp(h[2], h[5], 0.64 - sag * 0.9);
    // (Nor does a bluff stand on that shore: even a low one so near would shade them.)
    if (open > 0) kind.plunge *= 1 - Math.min(1, open * 1.5);
    // Where the shore plunges, its lower part is a rock bluff standing straight out of the water, with the
    // forest only on the bench above it. The great cliff behind stays where it is.
    if (kind.plunge > 0) {
      const w = kind.plunge;
      const bluff = Math.min(top - h[2] - 1, 24 + N.n2(z / 83, s * 5.1 + 2.2) * 18);
      if (bluff > 3) {
        off[3] = lerp(off[3], Math.min(off[5] - 1.4, off[2] + bluff * 0.2), w);
        h[3] = lerp(h[3], h[2] + bluff, w);
        off[4] = lerp(off[4], Math.min(off[5] - 0.7, off[2] + bluff * 0.34 + 2), w);
        h[4] = lerp(h[4], Math.max(h[2] + bluff + 0.5, lerp(h[2] + bluff, top, 0.22)), w);
      }
      for (let i = 1; i <= 4; i++) relief[i] = lerp(relief[i], i === 1 ? 0.34 : 0.74, w);
    }

    // The rim: spurs and teeth every hundred metres or so, and here and there a hanging valley cut deep into it.
    const tooth = Math.pow(Math.max(0, 1 - Math.abs(N.n1(z / 126 + s * 5.9 + 0.4)) * 1.7), 2);
    const jag = Math.max(0, 1 - Math.abs(N.n1(z / 47 + s * 13.7)) * 1.5) - 0.45;
    const notch = smoothstep(0.34, 0.66, N.n1(z / 520 + s * 21.7 + 0.9));

    // First great cliff.
    let c1 = clamp(top + 158 + (N.n2(z / 790, s * 3.1 + 1.7) * 0.95 + 0.5) * 292 + tooth * 56 + jag * 18 - notch * 170,
      top + 96, 640);
    for (const f of places.farms) {
      if (f.side === side && Math.abs(z - f.z) <= 200) c1 = lerp(c1, Math.max(c1, f.height + 75), bell(z - f.z, 190, 0.45));
    }
    const lean1 = 0.06 + (N.n2(z / 300, s * 11.7 + 5.2) * 0.5 + 0.5) * 0.2;
    const cliffTopOff = off[5] + (c1 - top) * lean1;

    // A grassy shelf for a farm cuts into the cliff (a zero-width step elsewhere), with its fields falling away
    // below it toward the water, where they can be seen from the fjord.
    let farmW = 0, meadowW = 0, farm = null;
    for (const f of places.farms) {
      if (f.side !== side || Math.abs(z - f.z) > 160) continue;
      const w = bell(z - f.z, 74, 0.52);
      const m = bell(z - f.z, 128, 0.5);
      if (m > meadowW) { meadowW = m; farmW = w; farm = f; }
    }
    let shelfH = lerp(top, c1, 0.42);
    if (farm) shelfH = lerp(shelfH, clamp(farm.height, top + 16, c1 - 40), smoothstep(0, 0.35, meadowW));
    const shelfT = saturate((shelfH - top) / (c1 - top));
    const depth = 44 * smoothstep(0, 1, farmW);
    off[6] = lerp(off[5], cliffTopOff, shelfT); h[6] = shelfH;
    if (farm) {
      // About thirty degrees. Clear of the yard its run swells and shrinks, so the fields are no ruled wedge.
      const run = 44 + N.n2(z / 41, 6.1 + s) * 11 * smoothstep(34, 60, Math.abs(z - farm.z));
      off[6] = lerp(off[6], off[5] + run, smoothstep(0, 0.75, meadowW));
    }
    off[7] = off[6] + depth + 0.05; h[7] = shelfH + 0.043;
    if (farm && farmW > 0.01) {
      // Beyond the yard the shelf is no ruled strip: its lip juts and falls back, and the ground rises and dips.
      // (Only ever added outward, and only past the buildings' own ground.)
      const away = Math.abs(z - farm.z);
      const juts = Math.max(0, N.n2(z / 11.3, 3.3 + s) * 1.5 + N.n2(z / 4.7, 9.1 + s) * 0.6) * 6 * smoothstep(23, 38, away) * smoothstep(0, 0.2, farmW);
      off[6] = Math.max(off[5] + 0.3, off[6] - juts);
      const hump = (N.n2(z / 19, 5.7 + s) * 3.4 + N.n2(z / 7.3, 1.9 + s) * 1.1) * smoothstep(34, 48, away);
      h[6] += hump; h[7] += hump;
    }
    off[8] = Math.max(cliffTopOff + depth, off[7] + (Math.max(c1, h[7] + 20) - h[7]) * lean1 + 3 * meadowW);
    h[8] = Math.max(c1, h[7] + 20);
    if (meadowW > 0) {
      const flat = 1 - smoothstep(0, 0.5, farmW);
      relief[6] *= flat; relief[7] *= flat;
      relief[5] *= 1 - meadowW * 0.92; relief[6] *= 1 - meadowW * 0.9;
      relief[4] *= 1 - meadowW * 0.3;
      // No block juts out over the yard or the fields.
      relief[7] *= 1 - meadowW * 0.85; relief[8] *= 1 - meadowW * 0.72; relief[9] *= 1 - meadowW * 0.4;
    }

    const shelf2 = 7 + Math.pow(N.n2(z / 340, s * 2.2 + 8.8) * 0.5 + 0.5, 2) * 110;
    off[9] = off[8] + shelf2; h[9] = h[8] + shelf2 * 0.34;
    const tooth2 = Math.pow(Math.max(0, 1 - Math.abs(N.n1(z / 164 + s * 9.1 + 7.3)) * 1.6), 2);
    const c2 = Math.max(h[9] + 18, h[9] + (N.n2(z / 520, s * 19.3) * 0.5 + 0.5) * 196 + tooth2 * 70 + jag * 24 - notch * 96);
    off[10] = off[9] + (c2 - h[9]) * 0.24; h[10] = c2;

    // The skyline: deep saddles and sharp tops.
    const crag = Math.pow(1 - Math.abs(N.n1(z / 370 + s * 3.3 + 0.7)), 2.4);
    const peak = Math.max(c2 + 48, 500 + N.n1(z / 1750 + s * 40.3) * 330 + N.n1(z / 610 + s * 7.7) * 190 + crag * 188
      + tooth2 * 100 + tooth * 44 + jag * 50 - notch * 220);
    off[11] = off[10] + 150 + (N.n2(z / 450, s * 6.1) * 0.5 + 0.5) * 240; h[11] = lerp(c2, peak, 0.58 + jag * 0.16);
    off[12] = off[11] + 170 + (N.n2(z / 610, s * 9.4) * 0.5 + 0.5) * 190; h[12] = peak;
    off[13] = off[12] + 700; h[13] = peak * 0.42;

    // The slope toward a farm's sunrise lies back all the way up: no crag on it stands into the light.
    if (open > 0) {
      for (let i = 6; i < POINTS; i++) off[i] += open * 96;
      for (let i = 3; i <= 9; i++) relief[i] *= 1 - open * 0.56;
    }

    // The village cove: a gentle shelf for houses, easing back into forest and cliff behind.
    let village = null;
    const at = fjord.villageAt(side, z);
    if (at) {
      const { v, w } = at;
      // The village frame is turned to its shore, so a step inland also moves a little along it.
      const xl = side * (z - v.z) / v.cos;
      const k = 1 / v.cos;
      const shear = v.slope * v.cos;
      const ds = [4, 24, 60, 128];   // the shelf runs on past the last house at 120 m
      const vo = new Array(POINTS), vh = new Array(POINTS);
      for (let i = 0; i < 4; i++) { vo[i + 2] = ds[i] * k; vh[i + 2] = fjord.villageGround(xl + ds[i] * k * shear, -ds[i]); }
      vo[6] = vo[5] + 105; vh[6] = vh[5] + 72;
      vo[7] = vo[6] + 0.1; vh[7] = vh[6] + 0.1;
      vh[8] = Math.max(h[8], vh[7] + 60); vo[8] = vo[7] + (vh[8] - vh[7]) * 0.6;
      const shift = vo[8] - off[8];
      for (let i = 2; i <= 8; i++) { off[i] = lerp(off[i], vo[i], w); h[i] = lerp(h[i], vh[i], w); }
      for (let i = 9; i < POINTS; i++) off[i] += shift * w;
      for (let i = 1; i <= 5; i++) relief[i] *= 1 - w;
      relief[6] *= 1 - w * 0.75; relief[7] *= 1 - w * 0.75; relief[8] *= 1 - w * 0.4;
      village = { w, xl, cos: v.cos, shear, edge: lerp(off[5], vo[5], w) };
    }
    return { side, z, shore: fjord.shoreX(side, z), off, h, relief, farmW, meadowW, farm, village, kind };
  }

  /** Height of the smooth cross-section at `d` metres into the land from the waterline. */
  function heightFromOff(P, d) {
    const { off, h, village } = P;
    let y;
    if (d <= off[0]) y = h[0];
    else if (d >= off[POINTS - 1]) y = h[POINTS - 1];
    else {
      let i = 0;
      while (i < POINTS - 2 && d > off[i + 1]) i++;
      const span = off[i + 1] - off[i];
      y = span > 1e-6 ? h[i] + (h[i + 1] - h[i]) * ((d - off[i]) / span) : h[i + 1];
    }
    if (village && d > 0 && d < village.edge) {
      y = lerp(y, fjord.villageGround(village.xl + d * village.shear, -d * village.cos), village.w ** 4);
    }
    return y;
  }

  /** How far into the land the smooth wall first reaches height y. */
  function offFromHeight(P, y) {
    const { off, h } = P;
    if (y <= 0) return 0;
    for (let i = 1; i < POINTS - 2; i++) {
      if (y <= h[i + 1] && h[i + 1] > h[i]) return off[i] + (off[i + 1] - off[i]) * saturate((y - h[i]) / (h[i + 1] - h[i]));
    }
    return off[12];
  }

  /**
   * Resamples a profile into `n` rows spaced evenly along its weighted length.
   * out: { off, h, relief, seg (segment index + fraction) } Float64Arrays of length n.
   */
  function sample(P, n, out) {
    const { off, h, relief } = P;
    const cum = out.cum || (out.cum = new Float64Array(POINTS));
    cum[0] = 0;
    for (let i = 0; i < POINTS - 1; i++) {
      cum[i + 1] = cum[i] + Math.hypot(off[i + 1] - off[i], h[i + 1] - h[i]) * ROWS[i] + 0.001;
    }
    const total = cum[POINTS - 1];
    let i = 0;
    for (let j = 0; j < n; j++) {
      const t = (j / (n - 1)) * total;
      while (i < POINTS - 2 && t > cum[i + 1]) i++;
      const f = saturate((t - cum[i]) / (cum[i + 1] - cum[i]));
      let d = off[i] + (off[i + 1] - off[i]) * f;
      let y = h[i] + (h[i + 1] - h[i]) * f;
      if (P.village && d > 0 && d < P.village.edge) y = lerp(y, fjord.villageGround(P.village.xl + d * P.village.shear, -d * P.village.cos), P.village.w ** 4);
      out.off[j] = d; out.h[j] = y;
      out.relief[j] = relief[i] + (relief[i + 1] - relief[i]) * f;
      out.seg[j] = i + f;
    }
    // Round the corners a little.
    for (let pass = 0; pass < 2; pass++) {
      let prevO = out.off[0], prevH = out.h[0];
      for (let j = 1; j < n - 1; j++) {
        const o = out.off[j], y = out.h[j];
        if (!(P.village && o > 0 && o < P.village.edge) && !(P.farmW > 0.5 && out.seg[j] > 5.9 && out.seg[j] < 7.1)) {
          out.off[j] = (prevO + 2 * o + out.off[j + 1]) / 4;
          out.h[j] = (prevH + 2 * y + out.h[j + 1]) / 4;
        }
        prevO = o; prevH = y;
      }
    }
    // The corner at the top of the first cliff falls between different rows from one column to the next: rounded
    // well over, so it never comes out as a row of saw teeth along the skyline.
    for (let pass = 0; pass < 5; pass++) {
      let prevO = out.off[0], prevH = out.h[0];
      for (let j = 1; j < n - 1; j++) {
        const o = out.off[j], y = out.h[j], sg = out.seg[j];
        if (sg > 7.65 && sg < 9.7 && !P.village && !(P.meadowW > 0.02)) {
          out.off[j] = (prevO + 2 * o + out.off[j + 1]) / 4;
          out.h[j] = (prevH + 2 * y + out.h[j + 1]) / 4;
        }
        prevO = o; prevH = y;
      }
    }
    return out;
  }

  const bf = { v: 0, edge: 0, id: 0 };
  const sb = { v: 0, ledge: 0, roof: 0, edge: 0, off: 0 };

  /**
   * Rock relief along the surface normal, in metres. detail: 2 near meshes, 1 middle, 0 far, and 0.5 for the
   * coarse face the cliffs' shadows are cast from. The great forms are the same at every detail, so the walls
   * keep their shape as they are swapped.
   * out.cavity comes back 0 (open) .. 1 (deep crevice), for ambient occlusion and colour; out.gully 0..1 in the
   * couloirs, where snow lingers and scrub climbs; out.ledge 0..1 on ledge tops, where trees take root;
   * out.roof 0..1 on the undersides of overhangs.
   */
  function relief(x, y, z, weight, detail, out) {
    const w1 = N.n3(x / 190, y / 130, z / 190);
    const w2 = N.n3(x / 83 + 5.3, y / 71, z / 83 + 1.9);
    const wy = y + w1 * 6 + w2 * 2.5;
    const wz = z + w2 * 7 - w1 * 4;
    // The character of the rock changes along the wall: smooth great slabs here, shattered rock there.
    const style = saturate(0.5 + N.n3(x / 300 + 11.1, y / 230, z / 300) * 1.7);

    // Broad swells and bays.
    const big = N.n3(x / 175, wy / 205, z / 175) * 19;
    let d = big;

    // Great slabs on leaning joints; their faces step in and out and some lean out overhead.
    blockField((x + wy * 0.1) / 96, (wy + wz * 0.42 + x * 0.12) / 146, (wz - wy * 0.46) / 84, 0x1a2b, detail >= 2 ? 0.045 : 0.075, bf);
    d += bf.v * (4.5 + style * 3);
    let cavity = saturate(-bf.v * 0.5) * 0.4 + (1 - smoothstep(0, 0.07, bf.edge)) * 0.2;

    // Couloirs slanting down the wall, a second steeper set crossing them; each only along parts of its run.
    const gn = N.n2((wz + wy * 0.62 + x * 0.35) / 172, wy / 540 + 3.1);
    const gm = N.n2((wz - wy * 0.34 + x * 0.22) / 236 + 7.7, wy / 460 - 1.3);
    const ga = Math.max(0, 1 - Math.abs(gn) * 5.2) * smoothstep(-0.15, 0.3, w1 + 0.12);
    const gb = Math.max(0, 1 - Math.abs(gm) * 7) * smoothstep(-0.1, 0.35, w2);
    const gully = saturate(Math.max(ga, gb * 0.85));
    // (Its bed is broken into hard steps, one flat above another: a smooth trough catches the low sun in one long
    // waxy line, and a rippled one looks like melted wax.)
    let chopped = 1;
    if (gully > 0.02) {
      const q = (wy + w2 * 9 + wz * 0.11) / 14.5, i = Math.floor(q), edge = smoothstep(0.82, 1, q - i);
      const here = (cellHash(i, 3, 29, 0x4be1) & 255) / 255, next = (cellHash(i + 1, 3, 29, 0x4be1) & 255) / 255;
      chopped = 0.72 + 0.56 * lerp(here, next, edge);
    }
    d -= gully * Math.sqrt(gully) * 12.5 * chopped;
    cavity += gully * 0.55;

    // Buttresses, overhangs, ledges and chimneys. (Fading in above the foot, which has its own broken shape.)
    structure(x, y, z, style, detail, st);
    // (High up, where the mountain rounds over toward its top, the forms ease off: bent round that corner, hard
    // blocks only fold the mesh into saw teeth.)
    const standing = smoothstep(5, 34, y) * (1 - 0.62 * smoothstep(390, 540, y));
    d += st.d * standing;
    cavity += st.chimney * 0.75 + st.roof * 0.3;

    // Open joints: one set near upright, one steeply slanted.
    const patchy = smoothstep(-0.35, 0.2, w2 - w1 * 0.4);
    const j1 = joint((wz * 0.93 + x * 0.37 + wy * 0.17) / 23, 0.13, 0.36, 3) * patchy;
    const j2 = joint((wz * 0.5 + x * 0.19 - wy * 0.84) / 31, 0.1, 0.3, 5) * (1 - patchy * 0.6);
    d -= (j1 * 2.6 + j2 * 2.2) * (0.4 + style * 1.1);
    cavity += j1 * 0.5 + j2 * 0.4;

    d *= weight;
    out.ledge = st.ledge * standing * weight;
    out.roof = st.roof * standing * weight;
    // (How much of the relief is its great blocks and belts, which a fall's bed wears back; the small blocks,
    // chimneys and thin beds stay, so the rock beside the water keeps its grain.)
    out.jointed = st.big * standing * weight;
    // Built ground (the village shelf, a farm's ledge) has weight 0 and stays exactly as laid out.
    const live = smoothstep(0, 0.07, weight);
    const rough = (0.22 + 0.78 * weight) * live;
    if (detail >= 2 && rough > 0) {
      // The small joints cut square: flat faces a few metres across with a hard step between one and the next,
      // as narrow as the mesh can carry. (Round noise at this size turns the whole wall to orange peel and wax.)
      const sj = z + x * 0.23 + w2 * 7 - w1 * 3;
      jointedBlocks(sj + y * 0.16 + 131, y + sj * 0.11, 12.5, 19, 61, 2.5, sb);
      const loose = smoothstep(0.3, 0.72, style);
      d += sb.v * (0.16 + loose * 0.95) * rough;
      out.ledge = Math.max(out.ledge, sb.ledge * 0.5 * loose * rough);
      cavity += sb.roof * 0.3 * rough * loose;
      if (y < 135) {
        // Low on the wall, where it is flown past close: blocks a few metres long, broken out along the
        // bedding, with hard steps between them.
        const close = 1 - smoothstep(80, 135, y);
        jointedBlocks(sj - y * 0.24 + 57, y + sj * 0.21 + w1 * 3, 7.4, 5.8, 77, 2.1, sb);
        d += sb.v * (0.42 + style * 0.62) * rough * close;
        cavity += sb.roof * 0.4 * rough * close;
      }
    }
    // The foot of the wall: the great forms die away into the water, but the edge itself stays broken, with
    // buttresses, undercuts and clefts a few metres across.
    const nearWater = smoothstep(-2, 18, y);
    d *= 0.14 + 0.86 * nearWater;
    if (live > 0 && y < 22) {
      const foot = (1 - smoothstep(8, 22, y)) * live;
      let jagged = N.n3(x / 21 + 9.4, y / 17, z / 21) * 2.9;
      if (detail >= 1) {
        blockField(x / 8.6, (y + z * 0.3) / 9, z / 7.2, 0x51d7, 0.18, bf);
        jagged += bf.v * 1.9;
      }
      if (detail >= 2 && y < 13) {
        // Close to, the shore is broken stone: hard-faced blocks a few metres across, split and stepped.
        blockField((x + y * 0.5) / 3.7, (y * 1.15 - z * 0.2) / 2.9, (z + y * 0.3) / 4.1, 0x2c9d, 0.07, bf);
        jagged += bf.v * 1.15 * (1 - smoothstep(6, 13, y));
        cavity += (1 - smoothstep(0, 0.1, bf.edge)) * 0.35 * (1 - smoothstep(6, 13, y));
      }
      d += jagged * foot;
    }
    out.d = d;
    out.cavity = saturate(cavity) * weight;
    out.gully = gully * weight;
    return out;
  }

  // ------------------------------------------------------------------------- fast height queries
  const bins = [new Map(), new Map()];
  const BIN = 7;
  function binned(side, k) {
    const map = bins[side > 0 ? 1 : 0];
    let p = map.get(k);
    if (!p) {
      if (map.size > 9000) map.clear();
      p = profile(side, k * BIN);
      map.set(k, p);
    }
    return p;
  }

  /**
   * Smooth land height at (x, z); 0 over water. Blended between the two nearest stored cross-sections: taken
   * from the nearer one alone, the cliffs' shadow broke into ruler-straight steps.
   */
  function landHeight(x, z) {
    let best = 0;
    const at = z / BIN;
    const k = Math.floor(at), f = at - k;
    for (let s = -1; s <= 1; s += 2) {
      const A = binned(s, k), B = binned(s, k + 1);
      const da = s * (x - A.shore), db = s * (x - B.shore);
      if (da > 0 || db > 0) {
        const ha = da > 0 ? heightFromOff(A, da) : 0, hb = db > 0 ? heightFromOff(B, db) : 0;
        const v = ha + (hb - ha) * f;
        if (v > best) best = v;
      }
    }
    return best;
  }

  const MARCH = [4, 7, 11, 16, 23, 27, 32, 38, 45, 53, 62, 73, 85, 99, 115, 134, 155, 178, 205, 236, 270, 310, 355, 406, 465, 532, 610,
    700, 800, 920, 1050, 1210, 1400, 1610, 1850, 2130, 2450, 2800, 3200, 3670, 4200, 4850, 5600];

  /**
   * The tangent of the sun elevation at which the walls stop shading this point: the sun reaches it when
   * tan(elevation) is above this. The azimuth is fixed through the day, so one number holds all morning.
   */
  function horizonTan(x, y, z, sunX, sunZ, bias = 3) {
    let best = -0.05;
    for (let i = 0; i < MARCH.length; i++) {
      const t = MARCH[i];
      if ((1300 - y) / t < best) break;          // nothing on earth is tall enough to matter beyond here
      const h = landHeight(x + sunX * t, z + sunZ * t);
      const k = (h - y - bias) / t;
      if (k > best) best = k;
    }
    return best;
  }

  /** World position on the rendered wall near height y (approximate, for waterfalls and placement). */
  function wallPoint(side, z, y, out = {}) {
    const P = profile(side, z);
    const d = offFromHeight(P, y);
    const da = offFromHeight(P, y + 4), db = offFromHeight(P, Math.max(0, y - 4));
    // Outward normal of the cross-section, pointing into the open air over the water.
    let nx = -side * (y + 4 - Math.max(0, y - 4)), ny = Math.max(0, da - db);
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    // Which segment are we on, for the relief weight.
    let i = 1;
    while (i < POINTS - 2 && d > P.off[i + 1]) i++;
    const f = saturate((d - P.off[i]) / Math.max(1e-6, P.off[i + 1] - P.off[i]));
    const weight = lerp(P.relief[i], P.relief[i + 1], f);
    out.x = P.shore + side * d; out.y = y; out.z = z; out.nx = nx; out.ny = ny; out.weight = weight; out.off = d; out.shore = P.shore;
    return out;
  }

  return { profile, sample, heightFromOff, offFromHeight, relief, crag, landHeight, horizonTan, wallPoint, shoreKind };
}
