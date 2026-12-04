// A west-fjord village: houses stepping up from the shore, boathouses on piles, a stone quay and jetties with
// boats, a gravel road, birches between the gardens and the white church on its walled churchyard.
import * as THREE from 'three/webgpu';
import { Rng, createNoise, smoothstep, lerp, clamp, hash32 } from '../lib/core.js';
import { getMaterials, K } from './materials.js';
import { createContext, assemble } from './assemble.js';
import { PAL, house, barn, boathouse, church } from './architecture.js';
import { birch, broadleaf, spruce, bush, tuft, rock, picketFence, boat, jetty, quay, lampPost, lantern, flagpole, car, gravestone, road } from './props.js';
import { v3 } from './builder.js';

const rect = (x0, x1, z0, z1, tag = '') => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), tag });

export function createVillage({ atmosphere, seed = 1, groundAt }) {
  const mats = getMaterials(atmosphere);
  const rng = new Rng(hash32(seed, 517, 3));
  const noise = createNoise(hash32(seed, 99));
  const ground = (x, z) => { const h = groundAt(x, z); return Number.isFinite(h) ? h : 0; };
  const ctx = createContext(rng);
  const { b, gnd } = ctx;
  const group = new THREE.Group();
  group.name = 'village';

  const taken = [];
  const free = (r, margin = 0.8) => taken.every((t) => r.x1 + margin <= t.x0 || r.x0 - margin >= t.x1 || r.z1 + margin <= t.z0 || r.z0 - margin >= t.z1);
  const sample = (cx, cz, hx, hz) => {
    let min = Infinity, max = -Infinity;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const h = ground(cx + i * hx, cz + j * hz);
      min = Math.min(min, h); max = Math.max(max, h);
    }
    return { min, max, mid: ground(cx, cz) };
  };

  // ---- the waterline: follow the host's ground instead of assuming the shore is exactly z = 0, so boathouses,
  // jetties, the quay and the shore stones still meet the water if the host's cove curves it
  const shoreTable = [];
  for (let i = 0; i <= 86; i++) {
    const x = -172 + i * 4;
    let prev = ground(x, 14), found = prev > 0.05 ? 14 : -26;
    for (let z = 13.5; found === -26 && z >= -26; z -= 0.5) {
      const h = ground(x, z);
      if (h > 0.05) found = z + 0.5 * clamp((h - 0.05) / Math.max(1e-4, h - prev), 0, 1);
      prev = h;
    }
    shoreTable.push(found);
  }
  /** z of the waterline at x: 0 on a straight shore. */
  const shoreAt = (x) => {
    const f = clamp((x + 172) / 4, 0, 85.999), i = Math.floor(f);
    return clamp(lerp(shoreTable[i], shoreTable[i + 1], f - i) + 0.2, -24, 11);
  };

  // ---- the church site: a rise close to the water if the ground has one, else the flattest spot near the middle
  let site = null;
  for (let cx0 = -64; cx0 <= 64; cx0 += 8) {
    for (const cz0 of [-25, -29, -34, -40, -46, -50]) {
      const s = sample(cx0, cz0, 17, 11);
      const rise = clamp(s.mid - (ground(cx0 - 36, cz0) + ground(cx0 + 36, cz0)) / 2, 0, 5);
      const crowded = cz0 + 12 > shoreAt(cx0) - 8;
      const score = (s.max - s.min) - rise * 1.3 + Math.abs(cx0) * 0.012 + Math.abs(cz0 + 27) * 0.05
        + (s.min < 0.9 || crowded ? 100 : 0) + rng.range(0, 0.35);
      if (!site || score < site.score) site = { score, x: cx0 + rng.range(-3, 3), z: cz0 };
    }
  }
  const cx = site.x, cz = site.z;
  const yardW = 36, yardD = 23;
  const yard = rect(cx - yardW / 2, cx + yardW / 2, cz - yardD / 2 + 0.5, cz + yardD / 2 + 0.5, 'yard');
  const under = sample(cx, cz + 0.5, yardW / 2, yardD / 2);
  const yardY = Math.max(under.max + 0.3, ground(cx, yard.z1 + 1) + 1.5);
  taken.push(yard);
  const sightline = (x, z) => x > cx - 21 && x < cx + 19 && z > cz + 9;
  const hub = cx * 0.5;      // the houses crowd round here

  // ---- road
  const ph1 = rng.range(0, 6.3), ph2 = rng.range(0, 6.3);
  const roadZ = (x) => {
    const base = -17.4 + 1.9 * Math.sin(x * 0.027 + ph1) + 0.9 * Math.sin(x * 0.067 + ph2);
    const front = Math.max(base, Math.min(-5.4, yard.z1 + 4.4));
    return Math.min(lerp(base, front, 1 - smoothstep(20, 44, Math.abs(x - cx))), shoreAt(x) - 5.6);
  };
  const mainRoad = [];
  for (let x = -161; x <= 162; x += 7) mainRoad.push([x, roadZ(x)]);
  road(gnd, mainRoad, 3.7, ground, { lift: 0.15 });
  const jx = cx + 29;
  const spur = [[jx + 0.4, roadZ(jx) - 1.75], [jx + 3.5, roadZ(jx) - 11], [jx + 1, cz - 8], [jx - 4, cz - 19], [jx + 6, cz - 39], [jx - 1, cz - 62], [jx + 12, cz - 84]]
    .map(([x, z]) => [x, Math.max(-116, z)]);
  road(gnd, spur, 2.8, ground, { lift: 0.12 });
  // plain gravel over the join, so the main road's grass verge does not cut the side road off
  road(gnd, [[jx, roadZ(jx) - 0.7], [jx + 1.1, roadZ(jx) - 3.4]], 2.5, ground, { verge: false, lift: 0.158 });
  const lane = [[jx + 1, cz - 8], [cx + 4, cz - 17], [cx - 22, cz - 19], [cx - 48, cz - 31], [cx - 84, cz - 29], [cx - 118, cz - 40]];
  road(gnd, lane.map(([x, z]) => [clamp(x, -162, 162), Math.max(-114, z)]), 2.4, ground, { color: 0x877c6b, lift: 0.095 });
  const nearTrack = (x, z, r) => {
    for (const path of [spur, lane]) {
      for (let i = 0; i < path.length - 1; i++) {
        const [ax, az] = path[i], [bx, bz] = path[i + 1];
        const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1), 0, 1);
        if (Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) < r) return true;
      }
    }
    return false;
  };
  const clearOfRoads = (r, margin) => {
    for (let x = r.x0; ; x = Math.min(r.x1, x + 2)) {
      const z = roadZ(x);
      if (z > r.z0 - 1.85 - margin && z < r.z1 + 1.85 + margin) return false;
      if (x >= r.x1) break;
    }
    const mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2;
    return !nearTrack(mx, mz, Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2 + 1.5 + margin);
  };

  // ---- quay
  const flip = rng.sign();
  const qSide = Math.abs(cx) > 20 ? -Math.sign(cx) : flip;     // toward the longer side of the village
  const qx = cx + qSide * rng.range(44, 66);
  let qs = 0;                                                  // the waterline along the quay
  for (let i = -2; i <= 2; i++) qs += shoreAt(qx + i * 9.5) / 5;
  const qTop = clamp(ground(qx, qs - 5.2) + 0.18, 1.15, 3.0);
  const q = rect(qx - 19, qx + 19, qs - 5.4, qs + 2.3, 'quay');
  quay(ctx, { x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, top: qTop, rng });
  taken.push(q);
  // a tall red harbour warehouse stands on the quay, doors to the water
  const whx = qx - qSide * 11.5;
  barn(ctx, { x: whx, z: qs - 1.9, yaw: -Math.PI / 2, floorY: qTop, baseY: qTop - 0.5, L: 6.6, D: 6.4, eave: 4.3, pitch: 40, wall: PAL.falu, roof: PAL.slate, roofKind: K.SLATE });
  jetty(ctx, { x: qx + qSide * 9, z0: qs + 2.2, z1: Math.min(qs + 13.2, 13.7), y: Math.min(qTop - 0.15, 1.1), w: 2.4 });

  // ---- the church on its walled yard
  const wallBase = under.min - 1.3;
  b.box(yard.x0, wallBase, yard.z0, yard.x1, yardY - 0.06, yard.z1, { color: 0x75716a, kind: K.STONE, seed: 8 }, 'BT');
  const coping = { color: 0x8f8b82, kind: K.PAINT };
  b.box(yard.x0 - 0.14, yardY - 0.1, yard.z1 - 0.34, yard.x1 + 0.14, yardY + 0.07, yard.z1 + 0.14, coping, 'B');
  b.box(yard.x0 - 0.14, yardY - 0.1, yard.z0 - 0.14, yard.x1 + 0.14, yardY + 0.07, yard.z0 + 0.34, coping, 'B');
  b.box(yard.x0 - 0.14, yardY - 0.1, yard.z0 + 0.34, yard.x0 + 0.34, yardY + 0.07, yard.z1 - 0.34, coping, 'BFK');
  b.box(yard.x1 - 0.34, yardY - 0.1, yard.z0 + 0.34, yard.x1 + 0.14, yardY + 0.07, yard.z1 - 0.34, coping, 'BFK');
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 5; j++) {
      const x0 = yard.x0 + (i / 8) * yardW, x1 = yard.x0 + ((i + 1) / 8) * yardW;
      const z0 = yard.z0 + (j / 5) * yardD, z1 = yard.z0 + ((j + 1) / 5) * yardD;
      gnd.quad([x0, yardY, z0], [x1, yardY, z0], [x1, yardY, z1], [x0, yardY, z1], { color: 0x55702a, kind: K.GRASS, facing: [0, 1, 0], uv: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] });
    }
  }
  const churchYaw = rng.range(-0.3, -0.12);
  const chx = cx + 0.6, chz = cz - 0.7, chFloor = yardY + 0.62;
  const churchInfo = church(ctx, { x: chx, z: chz, yaw: churchYaw, floorY: chFloor, baseY: yardY - 0.35 });
  const toVillage = (lx, lz) => [chx + lx * Math.cos(churchYaw) + lz * Math.sin(churchYaw), chz - lx * Math.sin(churchYaw) + lz * Math.cos(churchYaw)];
  const [doorX, doorZ] = toVillage(12.4, 0);
  const gateX = cx + 12.4;
  // gate stairs down to the road, and the gravel walk to the church door
  const stairFoot = ground(gateX, yard.z1 + 2.4);
  const nSteps = clamp(Math.ceil((yardY - stairFoot) / 0.19), 2, 18);
  for (let i = 0; i < nSteps; i++) {
    const top = yardY - ((i + 1) * (yardY - stairFoot)) / (nSteps + 1);
    b.box(gateX - 1.35, stairFoot - 0.8, yard.z1 + 0.1 + i * 0.31, gateX + 1.35, top, yard.z1 + 0.41 + i * 0.31, { color: 0x827e76, kind: K.STONE, seed: 3 }, 'B');
  }
  const stairEnd = yard.z1 + 0.1 + nSteps * 0.31, roadEdge = roadZ(gateX) - 1.6;
  if (roadEdge > stairEnd + 0.4) road(gnd, [[gateX, roadEdge], [gateX, stairEnd]], 2.4, ground, { verge: false, lift: 0.11 });
  road(gnd, [[gateX, yard.z1 - 0.3], [gateX, (yard.z1 + doorZ) / 2], [doorX, doorZ]], 2.0, () => yardY, { lift: 0.05, color: 0x9a938a });
  const fz = yard.z1 - 0.36, bz = yard.z0 + 0.36, lx = yard.x0 + 0.36, rx = yard.x1 - 0.36, fy = yardY + 0.05;
  picketFence(ctx, [[lx, fy, bz], [lx, fy, fz], [gateX - 1.45, fy, fz]]);
  picketFence(ctx, [[gateX + 1.45, fy, fz], [rx, fy, fz], [rx, fy, bz]]);
  picketFence(ctx, [[rx, fy, bz], [lx, fy, bz]], { spacing: 0.3 });
  for (const sx of [-1, 1]) {
    const x = gateX + sx * 1.45;
    b.box(x - 0.14, yardY - 0.1, fz - 0.14, x + 0.14, yardY + 1.45, fz + 0.14, { color: PAL.trim, kind: K.PAINT });
    b.blob(0, (d) => v3(x + d.x * 0.17, yardY + 1.55 + d.y * 0.14, fz + d.z * 0.17), { color: PAL.trim, kind: K.PAINT, smooth: false });
  }
  // headstones in rows around the church
  const stones = (x0, x1, z0, z1, dx, dz) => {
    for (let x = x0; x <= x1; x += dx) {
      for (let z = z0; z <= z1; z += dz) {
        if (rng.chance(0.3) || Math.abs(x - gateX) < 2.0) continue;
        gravestone(b, x + rng.range(-0.25, 0.25), yardY, z + rng.range(-0.15, 0.15), rng.range(-0.09, 0.09), rng);
      }
    }
  };
  stones(cx - 16.4, cx - 14.2, cz - 8.5, cz + 7.5, 1.7, 2.3);
  stones(cx - 12.5, cx + 7.5, cz + 7.4, cz + 9.4, 1.9, 2.0);
  stones(cx - 12.0, cx + 9.0, cz - 9.2, cz - 7.8, 2.1, 1.4);
  for (const [dx, dz, h] of [[-16.2, -9.2, 8.6], [16.0, -8.8, 7.4], [-17.0, 9.8, 5.2]]) birch(ctx, cx + dx, yardY, cz + dz, h, rng);
  flagpole(ctx, cx + 16.2, yardY, cz + 9.4, 9.5, rng);

  // ---- boathouses in small huddles on the water, and jetties between them
  const huddle = [];
  const busy = (x, r) => x > q.x0 - r && x < q.x1 + r;
  const spots = [-150, -130, -112, -94, -78, -64, -41, -17, 17, 41, 64, 80, 96, 114, 132, 152].map((x) => x + rng.range(-7, 7));
  rng.shuffle(spots);
  let built = 0, jetties = 0;
  const jettyAt = (x) => {
    const s0 = shoreAt(x);
    const len = Math.min(rng.range(7.5, 12.6), 13.7 - s0);
    if (len < 3.5) return;
    jetty(ctx, { x, z0: s0 - 2.0, z1: s0 + len, y: clamp(ground(x, s0 - 2) + 0.14, 0.62, 1.3), w: rng.range(1.6, 2.1) });
    taken.push(rect(x - 1.4, x + 1.4, s0 - 3, s0 + len, 'jetty'));
    jetties++;
    const side = rng.sign();
    for (let i = 0; i < rng.int(1, 2); i++) {
      const bz0 = s0 + 3.4 + i * 5.6 + rng.range(-0.6, 0.6);
      if (bz0 + 3.1 > 14) break;
      const cabin = rng.chance(0.28);
      boat(ctx, { x: x + side * (i ? -1 : 1) * 2.25, y: 0.02, z: bz0, yaw: rng.range(-0.12, 0.12) + (rng.chance(0.5) ? Math.PI : 0), len: cabin ? 5.4 : rng.range(3.9, 4.9), beam: cabin ? 2.0 : 1.55, color: rng.pick([0xd8d4c8, 0xd8d4c8, 0x7e2c20, 0x2b4a66, 0x2e2a26]), cabin, rng });
    }
  };
  for (const x0 of spots) {
    if (busy(x0, 9) || (cz > -37 && x0 > cx - 24 && x0 < cx + 22)) continue;
    if (built >= 17) break;
    const count = rng.int(1, 3);
    let x = x0;
    for (let i = 0; i < count && built < 17; i++) {
      const D = rng.range(3.9, 5.1), L = rng.range(5.6, 7.2);
      const z = shoreAt(x) + 3.3 - L / 2 + rng.range(-0.5, 0.6);
      const back = ground(x, z - L / 2);
      const r = rect(x - D / 2 - 0.4, x + D / 2 + 0.4, z - L / 2 - 0.5, z + L / 2 + 2.5, 'naust');
      if (!free(r, 0.2) || busy(x, D) || Math.abs(x) > 162) break;
      const wall = rng.pick([PAL.falu, PAL.falu, PAL.faluDark, PAL.silvered, PAL.oldWood, PAL.white]);
      const turf = rng.chance(0.2);
      boathouse(ctx, { x, z, yaw: rng.range(-0.07, 0.07), floorY: clamp(back + 0.2, 1.15, 2.1), L, D, eave: rng.range(2.15, 2.6), pitch: rng.range(34, 43), wall, roof: turf ? PAL.turf : rng.pick([PAL.slate, PAL.slateDark, PAL.metalRed, PAL.tileDark]), roofKind: turf ? K.TURF : rng.chance(0.6) ? K.SLATE : K.METAL });
      taken.push(r);
      huddle.push({ x, z, D });
      built++;
      x += D + rng.range(0.9, 1.8);
    }
    const jx0 = x + 0.6;
    if (jetties < 9 && !busy(jx0, 3) && Math.abs(jx0) < 164 && free(rect(jx0 - 1.2, jx0 + 1.2, shoreAt(jx0) - 2, shoreAt(jx0) + 12), 0.2)) jettyAt(jx0);
  }
  jettyAt(cx + 21.5 * -qSide);

  // ---- houses
  const schemes = [
    { w: 40, wall: () => rng.pick([PAL.white, PAL.white, PAL.cream]), kind: () => (rng.chance(0.62) ? K.CLAP : K.BOARD), trim: PAL.trim, sash: () => rng.pick([PAL.sash, PAL.sash, PAL.sashDark]) },
    { w: 28, wall: () => rng.pick([PAL.falu, PAL.falu, PAL.faluDark]), kind: () => (rng.chance(0.8) ? K.BOARD : K.CLAP), trim: PAL.trim, sash: () => PAL.sash },
    { w: 18, wall: () => rng.pick([PAL.ochre, PAL.butter]), kind: () => (rng.chance(0.5) ? K.CLAP : K.BOARD), trim: PAL.trim, sash: () => PAL.sash },
    { w: 9, wall: () => rng.pick([PAL.blue, PAL.sage]), kind: () => K.CLAP, trim: PAL.trim, sash: () => PAL.sash },
    { w: 5, wall: () => PAL.tar, kind: () => K.BOARD, trim: PAL.cream, sash: () => PAL.cream },
  ];
  // deal the colours from a shuffled deck so every village gets the whole mix
  const deck = [];
  for (let i = 0; i < schemes.length; i++) for (let k = 0; k < Math.round(schemes[i].w / 4); k++) deck.push(i);
  rng.shuffle(deck);
  const roofFor = (red) => {
    const r = rng.next();
    if (red && r < 0.12) return { roof: PAL.turf, roofKind: K.TURF, pitch: rng.range(29, 35) };
    if (r < 0.5) return { roof: rng.pick([PAL.slate, PAL.slate, PAL.slateWarm]), roofKind: K.SLATE, pitch: rng.range(37, 47) };
    if (r < 0.68) return { roof: PAL.slateDark, roofKind: rng.chance(0.5) ? K.SLATE : K.METAL, pitch: rng.range(36, 46) };
    return { roof: rng.pick([PAL.tile, PAL.tileOld, PAL.tileDark]), roofKind: K.TILE, pitch: rng.range(37, 46) };
  };
  // [share, z, spread, how closely the row follows the shore]
  const rows = [[0.36, -10.2, 1.6, 1], [0.33, -26, 5.5, 0.6], [0.2, -46, 9, 0.2], [0.11, -80, 20, 0]];
  const target = rng.int(28, 30);
  const houses = [];
  let smoking = 0;
  for (let attempt = 0; attempt < 6000 && houses.length < target; attempt++) {
    const relaxed = attempt > 3500;
    let pick = rng.next(), row = 0;
    while (row < rows.length - 1 && pick > rows[row][0]) { pick -= rows[row][0]; row++; }
    let L = rng.range(7.8, 11.6), D = rng.range(5.9, 7.4);
    const sideways = rng.chance(row === 0 ? 0.36 : 0.28);
    if (sideways) L = Math.min(L, 9.8);
    const yaw = sideways ? rng.sign() * (Math.PI / 2) + rng.range(-0.22, 0.22) : rng.range(-0.3, 0.3);
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
    const hx = (c * L + s * D) / 2, hz = (s * L + c * D) / 2;
    const x = clamp(hub + (rng.next() + rng.next() + rng.next() - 1.5) * 84 + (rng.chance(0.14) ? rng.range(-90, 90) : 0), -166 + hx, 166 - hx);
    const z = rows[row][1] + rng.range(-1, 1) * rows[row][2] + shoreAt(x) * rows[row][3];
    const r = rect(x - hx, x + hx, z - hz, z + hz, 'house');
    if (r.z1 > shoreAt(x) - 5.2 || r.z0 < -118.4) continue;
    if (sightline(x, r.z1)) continue;
    if (!free(r, relaxed ? 0.8 : 1.15) || !clearOfRoads(r, relaxed ? 0.2 : 0.55)) continue;
    const g0 = sample(x, z, hx, hz);
    if (g0.min < (relaxed ? 0.2 : 0.75) || g0.max - g0.min > (relaxed ? 6.5 : 3.3)) continue;
    const idx = deck[houses.length % deck.length];
    const sc = schemes[idx];
    const two = rng.chance(0.56);
    const longFront = !sideways;
    const roof = roofFor(idx === 1);
    const floorY = g0.max + 0.38;
    const fx = x + Math.sin(yaw) * (D / 2 + 0.8), fzz = z + Math.cos(yaw) * (D / 2 + 0.8);
    const smoke = smoking < 5 && rng.chance(0.24);
    if (smoke) smoking++;
    house(ctx, {
      x, z, yaw, floorY, baseY: g0.min - 0.8, L, D,
      eave: two ? rng.range(4.65, 5.45) : rng.range(3.3, 3.9),
      wall: sc.wall(), wallKind: sc.kind(), trim: sc.trim, sash: sc.sash(), ...roof,
      lit: 0.4, ark: rng.chance(0.34), porch: rng.chance(0.55) ? 'hood' : rng.chance(0.45) ? 'posts' : null,
      lean: rng.chance(0.24) ? rng.sign() : 0,
      verandah: longFront && row < 3 && rng.chance(0.14),
      chimneys: rng.chance(0.25) ? 2 : 1, smoke, lintels: rng.chance(0.45), groundFront: ground(fx, fzz),
    });
    if (rng.chance(0.42)) lantern(b, fx + rng.range(-0.1, 0.1) + Math.cos(yaw) * 1.1, floorY + 1.85, fzz - Math.sin(yaw) * 1.1 - 0.62 * Math.cos(yaw));
    // a garden with a white picket fence on some of them
    if (longFront && rng.chance(0.38) && g0.max - g0.min < 2.2) {
      const gz = r.z1 + rng.range(1.7, 2.6);
      const yard0 = rect(r.x0 - 1.0, r.x1 + 1.0, r.z0, gz + 0.1);
      if (clearOfRoads(yard0, -0.35) && gz < shoreAt(x) - 4.6) {
        const pts = [[yard0.x0, r.z0 + 0.5], [yard0.x0, gz], [yard0.x1, gz], [yard0.x1, r.z0 + 0.5]];
        const dense = [];
        for (let i = 0; i < pts.length - 1; i++) {
          for (let k = 0; k < 4; k++) {
            const px = lerp(pts[i][0], pts[i + 1][0], k / 4), pz = lerp(pts[i][1], pts[i + 1][1], k / 4);
            dense.push([px, ground(px, pz), pz]);
          }
        }
        dense.push([pts[3][0], ground(...pts[3]), pts[3][1]]);
        picketFence(ctx, dense, { height: 0.82, spacing: 0.21 });
        r.z1 = gz;
      }
    }
    taken.push(r);
    houses.push({ x, z, hx, hz, yaw, floorY });
  }

  // red barns up the slope and small sheds between the houses
  const outbuilding = (L, D, eave, zMin, zMax, wall, roof, roofKind) => {
    for (let attempt = 0; attempt < 120; attempt++) {
      const x = rng.range(-158, 158), z = rng.range(zMin, zMax);
      const yaw = rng.chance(0.5) ? rng.range(-0.3, 0.3) : Math.PI / 2 + rng.range(-0.3, 0.3);
      const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
      const hx = (c * L + s * D) / 2 + 0.6, hz = (s * L + c * D) / 2 + 0.6;
      const r = rect(x - hx, x + hx, z - hz, z + hz);
      const g0 = sample(x, z, hx, hz);
      if (r.z1 > shoreAt(x) - 5.5 || r.z0 < -118.4 || sightline(x, r.z1) || !free(r, 1.2) || !clearOfRoads(r, 0.5) || g0.min < 0.7 || g0.max - g0.min > 3.6) continue;
      barn(ctx, { x, z, yaw, floorY: g0.max + 0.2, baseY: g0.min - 0.7, L, D, eave, pitch: rng.range(34, 42), wall, roof, roofKind });
      taken.push(r);
      return;
    }
  };
  outbuilding(11.5, 7.4, 3.4, -112, -48, PAL.falu, PAL.slate, K.SLATE);
  outbuilding(10, 7, 3.2, -100, -34, PAL.faluDark, PAL.metalRed, K.METAL);
  outbuilding(9, 6.4, 3.0, -116, -60, PAL.silvered, PAL.slateDark, K.METAL);
  for (let i = 0; i < 3; i++) outbuilding(rng.range(4.2, 5.4), rng.range(3.4, 3.9), 2.2, -62, -9, rng.pick([PAL.falu, PAL.white, PAL.oldWood]), rng.pick([PAL.slate, PAL.slateDark]), K.SLATE);

  // ---- road furniture: lamps, flagpoles, parked cars
  for (let x = -128 + rng.range(-6, 6); x < 140; x += rng.range(30, 40)) {
    const z = roadZ(x) + 2.45;
    if (Math.abs(x - gateX) < 3) continue;
    lampPost(ctx, x, ground(x, z), z);
  }
  lampPost(ctx, qx - 4, qTop, qs + 0.4);
  lampPost(ctx, qx + 10, qTop, qs - 4.2);
  lampPost(ctx, gateX - 2.2, ground(gateX - 2.2, yard.z1 + 2.6), yard.z1 + 2.6);
  let poles = 0;
  for (const h of houses) {
    if (poles >= 2) break;
    const px = h.x + h.hx + 1.3, pz = h.z + h.hz;
    if (Math.abs(h.x) < 130 && free(rect(px - 0.4, px + 0.4, pz - 0.4, pz + 0.4), 0.1) && rng.chance(0.4)) { flagpole(ctx, px, ground(px, pz), pz, 8.2, rng, { width: 1.9 }); poles++; }
  }
  for (let i = 0; i < 4; i++) {
    const x = i === 0 ? qx + qSide * 2.5 : clamp(cx + rng.sign() * rng.range(24, 110), -150, 150);
    const slope = (roadZ(x + 1) - roadZ(x - 1)) / 2;
    const dir = rng.sign();
    const yaw = Math.atan2(dir, dir * slope);
    const z = roadZ(x) + dir * 0.78;
    car(ctx, x, ground(x, z) + 0.12, z, yaw, rng.pick([0x1f3553, 0x7b1f18, 0xc9c8c2, 0x2d3a33, 0x5c5f63]), rng, { van: rng.chance(0.25) });
  }
  // boats drawn up and one at anchor
  for (let i = 0; i < 2; i++) {
    const h = huddle[i * 2];
    if (!h) continue;
    const x = h.x - h.D / 2 - 1.3, z = shoreAt(x) - 0.9;
    if (free(rect(x - 0.7, x + 0.7, z - 2, z + 2), 0.0)) boat(ctx, { x, y: Math.max(0.12, ground(x, z) + 0.14), z, yaw: rng.range(-0.25, 0.25), len: 4.2, beam: 1.5, color: rng.pick([0x7e2c20, 0x3a342c, 0xd8d4c8]), rng });
  }
  const ax = cx - qSide * rng.range(6, 24);
  boat(ctx, { x: ax, y: 0.02, z: Math.min(11.3, shoreAt(ax) + rng.range(8, 11)), yaw: rng.range(1.0, 2.1), len: 4.6, beam: 1.7, color: 0xd8d4c8, rng });

  // ---- the shore: a continuous band of stones with a dark wet line, and boulders lying along it
  const dry = new THREE.Color(0x8b857a), damp = new THREE.Color(0x302d26), brown = new THREE.Color(0x6d6150);
  let bank = null;
  for (let i = 0; i <= 130; i++) {
    const x = -168.5 + i * (337 / 130);
    const s0 = shoreAt(x);
    // from the grass edge down under the water: [offset from the waterline, lift over the ground]
    const row = [[-1.6 - rng.range(0, 1.5), 0.03], [-0.9 + rng.range(-0.35, 0.35), 0.15], [-0.22 + rng.range(-0.18, 0.18), 0.1], [0.75, 0.05]]
      .map(([dz, lift]) => v3(x, Math.max(ground(x, s0 + dz) + lift + rng.range(-0.04, 0.05), -0.35), s0 + dz));
    if (bank && !(x > q.x0 - 0.5 && x - 337 / 130 < q.x1 + 0.5)) {
      // loose shingle (the gravel pattern), darker and wet toward the water
      // the tone drifts slowly along the shore, so the band never shows as separate patches
      const drift = clamp(noise.fbm(x * 0.06, 7.3, 2) + 0.5, 0, 1);
      const tones = [dry.clone().lerp(brown, drift).multiplyScalar(0.46), dry.clone().lerp(damp, 0.62 + 0.14 * drift), damp];
      for (let j = 0; j < 3; j++) gnd.quad(bank[j], row[j], row[j + 1], bank[j + 1], { color: tones[j], kind: K.GRAVEL, facing: [0, 1, 0] });
    }
    bank = row;
  }
  for (let x = -167; x <= 167; x += 1.15) {
    const xx = x + rng.range(-0.45, 0.45);
    if (xx > q.x0 - 0.6 && xx < q.x1 + 0.6) continue;
    for (let k = 0; k < (rng.chance(0.3) ? 2 : 1); k++) {
      const z = shoreAt(xx) + rng.range(-1.9, 0.55) - k * 0.7;
      const y = Math.max(ground(xx, z), -0.18) + 0.04;
      const wet = smoothstep(0.1, 0.75, y);
      const boulder = rng.chance(0.07);                          // the big ones are rounded off
      const r = rng.range(0.2, 0.6) * (boulder ? 1.7 : 1);
      rock(b, xx, y, z, r, damp.clone().lerp(rng.chance(0.3) ? brown : dry, wet * rng.range(0.55, 1)), rng, boulder ? 1 : 0);
    }
  }

  // ---- vegetation: birches among the gardens, spruce up the back, bushes and grass at every foot
  const roadGap = (x, z) => Math.abs(z - roadZ(x));
  const plant = (r) => free(rect(r[0] - r[2], r[0] + r[2], r[1] - r[2], r[1] + r[2]), 0.25) && roadGap(r[0], r[1]) > 3.0 && !nearTrack(r[0], r[1], 2.6);
  // crowns stay inside the footprint; \`reach\` is the crown's half width
  const inX = (x, reach) => clamp(x, -169.7 + reach, 169.7 - reach);
  const inZ = (z, reach) => Math.max(z, -119.7 + reach);
  let birches = 0;
  let leafy = 0;
  for (let attempt = 0; attempt < 900 && leafy < 28; attempt++) {
    // dark round crowns tucked in beside the houses and along the shore
    const h = houses[rng.int(0, houses.length - 1)];
    const shoreline = rng.chance(0.22);
    const tall = rng.range(4.6, 8.4);
    const x = inX(shoreline ? rng.range(-150, 150) : h.x + rng.sign() * (h.hx + rng.range(1.6, 4.2)), tall * 0.62);
    const z = inZ(shoreline ? shoreAt(x) + rng.range(-8.5, -4.6) : h.z - rng.range(-2.5, 4.5), tall * 0.62);
    if (z > shoreAt(x) - 4.4 || sightline(x, z + 3) || !plant([x, z, 1.5]) || ground(x, z) < 0.65) continue;
    broadleaf(ctx, x, ground(x, z), z, z > -20 ? Math.min(tall, 6.4) : tall, rng);
    leafy++;
  }
  const birchAt = (x0, z0, h, gap) => {
    const x = inX(x0, h * 0.47), z = inZ(z0, h * 0.47);
    if (z > shoreAt(x) - 4.6 || sightline(x, z + 2.5) || !plant([x, z, gap]) || ground(x, z) < 0.65) return false;
    birch(ctx, x, ground(x, z), z, h, rng);
    birches++;
    return true;
  };
  for (let attempt = 0; attempt < 2600 && birches < 92; attempt++) {
    const x = rng.range(-166.5, 166.5), z = rng.range(-116.5, -4.8) + Math.max(0, shoreAt(x)) * 0.6;
    if (noise.fbm(x * 0.031, z * 0.031, 3) < 0.09 && !rng.chance(0.025)) continue;
    const h = 3.4 + rng.next() ** 1.4 * (z > -24 ? 6.2 : 9.6);
    if (!birchAt(x, z, h, 1.1)) continue;
    // birches come up in thickets of every age, not singly on a grid
    for (let k = rng.int(1, 6); k > 0 && birches < 92; k--) birchAt(x + rng.range(-4.6, 4.6), z + rng.range(-3.8, 2.6), h * rng.range(0.34, 1.08), 0.35);
  }
  let spruces = 0;
  for (let attempt = 0; attempt < 600 && spruces < 34; attempt++) {
    const tall = rng.range(6.5, 13.5);
    const x = inX(rng.range(-166.5, 166.5), tall * 0.3);
    const z = inZ(rng.chance(0.75) ? rng.range(-116.5, -66) : rng.range(-66, -30), tall * 0.3);
    if (!plant([x, z, 1.5]) || ground(x, z) < 1) continue;
    spruce(ctx, x, ground(x, z), z, tall, rng);
    spruces++;
  }
  let bushes = 0;
  for (let attempt = 0; attempt < 700 && bushes < 70; attempt++) {
    const x = rng.range(-167.4, 167.4), z = rng.range(-92, -3.2) + Math.max(0, shoreAt(x));
    const r = rng.range(0.6, 1.5);
    if (z > shoreAt(x) - 3.2 || !plant([x, z, r * 0.5]) || ground(x, z) < 0.5 || (sightline(x, z) && z > cz + 10 && r > 0.9)) continue;
    bush(ctx, x, ground(x, z), z, r, rng);
    bushes++;
  }
  for (let k = 0; k < 34; k++) {
    // knots of alder and willow scrub along the top of the stones
    const at = rng.range(-165, 165);
    for (let i = rng.int(1, 5); i > 0; i--) {
      const x = clamp(at + rng.range(-4.5, 4.5), -167, 167), z = shoreAt(x) - rng.range(1.5, 3.6), r = rng.range(0.45, 1.35);
      if (busy(x, 2) || ground(x, z) < 0.25 || !free(rect(x - 0.5, x + 0.5, z - 0.5, z + 0.5), 0.1)) continue;
      bush(ctx, x, ground(x, z) - 0.15, z, r, rng, rng.chance(0.2) ? [0.98, 0.82, 0.44] : [0.58, 0.72, 0.54]);
    }
  }
  for (const h of houses) {
    for (let i = 0; i < 12; i++) {
      const a = rng.range(0, Math.PI * 2);
      const x = h.x + Math.cos(a) * (h.hx + rng.range(0.1, 0.8)), z = h.z + Math.sin(a) * (h.hz + rng.range(0.1, 0.8));
      if (ground(x, z) > 0.5 && roadGap(x, z) > 2.3) tuft(ctx.f, x, ground(x, z), z, rng.range(0.34, 0.62), rng);
    }
  }
  for (let i = 0; i < 260; i++) {
    const x = rng.range(-168, 168), dz = i < 150 ? rng.range(-4.4, -1.9) : rng.range(0.15, 0.8);
    const xx = i < 150 ? x : rng.range(yard.x0, yard.x1);
    const z = i < 150 ? shoreAt(xx) + dz : yard.z1 + dz;
    if ((i < 150 && busy(xx, 1)) || (i >= 150 && Math.abs(xx - gateX) < 1.8) || ground(xx, z) < 0.3) continue;
    tuft(ctx.f, xx, ground(xx, z) - 0.03, z, rng.range(0.35, 0.75), rng, i % 3 ? [0.95, 1.05, 0.72] : [1.25, 1.12, 0.62]);
  }

  const tick = assemble(group, ctx, mats, { smokePuffs: 13 });
  const [tx, tz] = toVillage(churchInfo.towerX, 0);
  group.userData.landmarks = {
    church: new THREE.Vector3(chx, chFloor + 8, chz),
    spireTop: new THREE.Vector3(tx, chFloor + churchInfo.height, tz),
    churchFloor: chFloor,
    quay: new THREE.Vector3(qx, qTop, qs - 1),
    road: { zAt: roadZ },
    shore: { zAt: shoreAt },
    houses: houses.length,
  };
  return {
    group,
    update(dt, time) { tick(dt, time); },
  };
}
