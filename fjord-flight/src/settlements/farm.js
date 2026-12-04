// A small west-country hill farm on a green ledge: the red farmhouse with a smoking chimney, a red barn, a log
// stabbur on stone feet, firewood, hay drying on racks, a flagpole, a slanted-pole fence and a few sheep.
import * as THREE from 'three/webgpu';
import { Rng, hash32 } from '../lib/core.js';
import { getMaterials, K } from './materials.js';
import { createContext, assemble } from './assemble.js';
import { PAL, house, barn, stabbur } from './architecture.js';
import { birch, spruce, bush, tuft, rock, skigard, sheep, woodpile, hayRack, flagpole, lantern, road } from './props.js';
import { shade } from './builder.js';

const FARM_RED = 0x9d2d1c, WHITE = 0xf0ede3;

const flat = () => 0;
// The whole steading is drawn a little large (it is read from several hundred metres) and stands toward the
// front of its ledge: set back, the lip of the shelf hides the houses from anyone looking up from the fjord.
const SCALE = 1.2, FORWARD = 5.2;

export function createFarm({ atmosphere, seed = 1 }) {
  const mats = getMaterials(atmosphere);
  const rng = new Rng(hash32(seed, 811, 5));
  const ctx = createContext(rng);
  const { b, gnd } = ctx;
  const group = new THREE.Group();
  group.name = 'farm';
  const yard = new THREE.Group();
  yard.name = 'steading';
  yard.position.z = FORWARD;
  yard.scale.setScalar(SCALE);
  group.add(yard);

  const variant = ((seed % 3) + 3) % 3;
  const turfHouse = variant === 2;
  // Turned so that the white-edged gable shows to the fjord along with the long front.
  const hx = -4.6, hz = -2.4, hyaw = -0.5 + rng.range(-0.09, 0.09);

  // ---- buildings
  house(ctx, {
    x: hx, z: hz, yaw: hyaw, floorY: 0.5, baseY: -0.8, L: rng.range(11.4, 12.4), D: 7.2, eave: rng.range(4.9, 5.2),
    pitch: turfHouse ? 34 : rng.range(41, 45), wall: FARM_RED, wallKind: K.BOARD, trim: WHITE, sash: PAL.sash, cornerWidth: 0.34, bargeDepth: 0.34,
    roof: turfHouse ? PAL.turf : variant === 1 ? PAL.slateWarm : 0x555b63, roofKind: turfHouse ? K.TURF : K.SLATE,
    lit: 0.55, ark: variant !== 2 && rng.chance(0.7), porch: 'posts', lean: -1, chimneys: 2, smoke: true,
    lintels: true, doorColor: rng.pick([PAL.doorGreen, PAL.doorWhite]), groundFront: 0,
  });
  // What stands against the house turns with it.
  b.push(hx, 0, hz, hyaw);
  lantern(b, 1.45, 2.3, 3.72);
  const bench = { color: 0x7a6247, kind: K.WOOD };
  b.box(-4.3, 0.42, 4.05, -2.5, 0.49, 4.5, bench);
  b.box(-4.3, 0.62, 4.0, -2.5, 0.95, 4.06, bench);
  for (const x of [-4.18, -2.62]) b.box(x - 0.05, -0.2, 4.1, x + 0.05, 0.43, 4.46, bench, 'BT');
  b.cylinder([5.9, -0.2, 3.9], [5.9, 0.98, 3.9], 0.38, 0.34, 10, { color: 0x4f3b29, kind: K.BOARD }, { capColor: 0x1d2420, capKind: K.CARPAINT });
  b.pop();
  barn(ctx, {
    x: 12.6, z: -5.7, yaw: -Math.PI / 2 + rng.range(-0.1, 0.1), floorY: 0.62, baseY: -0.6, L: 9.2, D: 7.0, eave: 3.7,
    pitch: 38, wall: FARM_RED, trim: WHITE, cornerWidth: 0.28, bargeDepth: 0.3, roof: variant === 1 ? PAL.metalRed : PAL.slateDark, roofKind: variant === 1 ? K.METAL : K.SLATE,
    doorColor: shade(FARM_RED, 0.72),
  });
  stabbur(ctx, { x: -19.4, z: -0.4, yaw: 0.2 + rng.range(-0.15, 0.15), y: 0 });

  // ---- the yard
  woodpile(ctx, 4.1, -0.09, -5.4, rng.range(-0.12, 0.12), rng);
  hayRack(ctx, 13.5, 0, 6.6, rng.range(-0.1, 0.06), 10.2, rng);
  hayRack(ctx, 18.6, 0, 2.4, rng.range(-0.15, 0.02), 6.2, rng);
  flagpole(ctx, 3.1, 0, 4.9, 8.8, rng, { width: 2.0, droop: 0.42 });

  // worn earth between the buildings and the paths that lead to it
  const dirt = { color: 0x82715a, step: 0.9, waterline: -Infinity };
  road(gnd, [[25.2, -8.6], [19, -3.4], [8.6, 1.7], [1.6, 2.3], [hx + 0.3, hz + 5.1]], 1.55, flat, { ...dirt, lift: 0.07 });
  road(gnd, [[8.6, 1.7], [12.4, 0.9]], 2.3, flat, { ...dirt, lift: 0.064 });
  road(gnd, [[1.6, 2.3], [-7, 3.6], [-13.4, 2.8], [-18.9, 3.7]], 1.0, flat, { ...dirt, lift: 0.058 });
  road(gnd, [[2.4, 2.1], [4.4, -2.6]], 1.6, flat, { ...dirt, lift: 0.052 });

  // milk churns
  for (const [x, z] of [[7.9, -1.7], [8.35, -1.3]]) {
    b.cylinder([x, -0.16, z], [x, 0.52, z], 0.19, 0.19, 9, { color: 0x9a9d9c, kind: K.METAL });
    b.cylinder([x, 0.52, z], [x, 0.72, z], 0.19, 0.1, 9, { color: 0x9a9d9c, kind: K.METAL });
  }
  // washing out to dry between two poles
  const wash = { x0: -16.2, x1: -12.1, z: -6.6 };
  for (const x of [wash.x0, wash.x1]) b.beam([x, -0.2, wash.z], [x, 2.05, wash.z], 0.09, 0.09, { color: 0x8a7a60, kind: K.WOOD }, [0, 0, 1]);
  b.beam([wash.x0, 1.95, wash.z], [wash.x1, 1.95, wash.z], 0.015, 0.015, { color: 0x4a463e, kind: K.PAINT }, [0, 1, 0], false);
  let u = wash.x0 + 0.3;
  for (const [w, h, color] of [[0.95, 0.9, 0xd7d3c8], [0.55, 0.75, 0x39536e], [0.5, 0.62, 0xd7d3c8], [0.75, 1.05, 0xcfc6ae]]) {
    for (const f of [1, -1]) {
      b.poly([[u, 1.94 - h, wash.z + 0.1], [u + w, 1.94 - h + 0.04, wash.z + 0.14], [u + w, 1.94, wash.z], [u, 1.94, wash.z]], { color, kind: K.PAINT, facing: [0, 0, f] });
    }
    u += w + 0.22;
  }

  // ---- the slanted-pole fence along the drop and up the sides
  skigard(ctx, [[-25.6, 0, -7.5], [-25.5, 0, 3], [-25.6, 0, 11.8], [-13, 0, 12.3], [1, 0, 11.5], [13, 0, 12.25], [25.5, 0, 11.7], [25.6, 0, 1], [25.5, 0, -6]], rng);

  // ---- sheep out on the grass
  const flock = [[-13.6, 7.2], [-10.4, 8.9], [-4.2, 7.8], [-1.6, 9.5], [7.4, 9.4], [22.2, 8.6], [-22.6, 7.6]];
  flock.forEach(([x, z], i) => sheep(ctx.animals, x + rng.range(-0.8, 0.8), 0, z + rng.range(-0.5, 0.5), rng.range(0, 6.28), rng, i === 3 ? 0.66 : rng.range(0.92, 1.08)));

  // ---- trees at the back, bushes against the walls, rocks the ploughs left
  // (positions leave room for each crown inside the ledge's footprint)
  for (const [x, z, h] of [[-21.9, -9.0, 8.2], [-20.6, -9.7, 6.2], [-13.9, -9.3, 7.2], [19.9, -8.8, 8.4], [22.8, -3.2, 6.2], [-0.4, -9.2, 7.4]]) birch(ctx, x, 0, z, h, rng);
  for (const [x, z, h] of [[22.9, -9.8, 10.0], [17.6, -10.55, 7.4], [2.5, -10.25, 8.6], [-23.7, -5.0, 6.0]]) spruce(ctx, x, 0, z, h, rng);
  for (const [x, z, r] of [[-11, -11.0, 1.3], [-8.4, -11.4, 1.0], [5.6, -11.0, 1.3], [8, -11.6, 0.9], [-24, -2.2, 0.9], [23.7, -7, 1.3], [-18, -9.6, 1.1], [24.4, 10.2, 0.8]]) bush(ctx, x, 0, z, r, rng);
  for (const [x, z, r] of [[-17.2, 9.2, 0.7], [-16.4, 9.8, 0.4], [3.8, 9.9, 0.55], [21.0, -1.4, 0.5], [-24.2, 11.0, 0.6], [10.6, 11.0, 0.35]]) rock(b, x, -r * 0.04, z, r, new THREE.Color(0x66625a), rng, 2);

  const solid = [
    [hx - 8.2, hx + 6.0, hz - 3.5, hz + 3.5], [9.0, 16.2, -10.4, 1.4], [-22.2, -16.6, -3.3, 2.5], [2.3, 6.8, -6.3, -4.5],
  ];
  const blocked = (x, z) => solid.some(([a, c, d, e]) => x > a && x < c && z > d && z < e)
    || (Math.abs(z - 2.2) < 0.9 && x > -6 && x < 10);
  // long grass along the fence, the walls and the lip of the ledge, thinner across the grazed meadow
  for (let i = 0; i < 520; i++) {
    let x, z, s;
    if (i < 150) { x = rng.range(-25.5, 25.5); z = rng.range(11.3, 12.68); s = rng.range(0.3, 0.55); }
    else if (i < 260) {
      const [a, c, d, e] = rng.pick(solid);
      if (rng.chance(0.5)) { x = rng.range(a, c); z = rng.chance(0.5) ? d - 0.15 : e + 0.1; } else { z = rng.range(d, e); x = rng.chance(0.5) ? a - 0.1 : c + 0.1; }
      s = rng.range(0.24, 0.5);
    } else { x = rng.range(-25.5, 25.5); z = rng.range(-12.5, 11.2); s = rng.range(0.16, 0.34); }
    if (i >= 150 && blocked(x, z)) continue;
    tuft(ctx.f, x, -0.08, z, s, rng, i % 5 === 0 ? [1.3, 1.14, 0.6] : [0.96, 1.06, 0.72]);
  }

  const tick = assemble(yard, ctx, mats, { smokePuffs: 22 });
  group.userData.triangles = yard.userData.triangles;
  group.userData.drawCalls = yard.userData.drawCalls;
  const out = (p) => p.multiplyScalar(SCALE).add(yard.position);
  group.userData.landmarks = { house: out(new THREE.Vector3(hx, 3.5, hz)), chimneys: ctx.smoke.map((p) => out(p.clone())) };
  return {
    group,
    update(dt, time) { tick(dt, time); },
  };
}
