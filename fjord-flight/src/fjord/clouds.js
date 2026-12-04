// Everything airborne and wet that the plane meets: how the fog lies on the water for each camera, the places
// where it swells up into the flight line (so the plane flies through it), the spray boiling at the foot of
// each great fall and the curtain of it blown across the way there, the torn tongues of it that wrap the plane as
// it goes through, the droplets, and what all that does to the lens: drops on the glass, a moment of torn white,
// then the picture opening out warm.
import * as THREE from 'three/webgpu';
import { smoothstep, rand, bell } from './noise.js';
import { MAX_SPRAY, MAX_BANKS, MAX_TONGUES } from './post.js';

/**
 * Per camera: how much fog (amount), how full the banks in the flight line (banks), how much spray hangs across
 * the line at a great fall (curtain), the clear patch round the lens in metres (clearing), how far the layer is
 * gathered into smooth bands along the shores (band: for lenses that see it from far off), and a strip kept clear
 * along the lens's own side (aside). The low pass lies on the water and must see out; the wide shot must never lose
 * its tiny plane in a bank, nor have its own shore's bank across the foreground.
 */
const LOOK = {
  chase: { amount: 0.92, banks: 1.0, curtain: 0.7, clearing: 170, band: 0.34 },
  cockpit: { amount: 0.55, banks: 0.8, curtain: 0.85, clearing: 160, band: 0.4 },
  // In the spray shot the spray is the weather: only a thin breath of fog, so the dark rock and water stay dark.
  spray: { amount: 0.4, banks: 0.0, curtain: 1.0, clearing: 0, band: 0.6 },
  // No curtain for these two: from far off or from the water it would stand there as a lone ball of cloud.
  skim: { amount: 0.8, banks: 0.0, curtain: 0.0, clearing: 230, band: 0.7 },
  wide: { amount: 0.54, banks: 0.0, curtain: 0.0, clearing: 420, band: 1.0, aside: 205 },
};
const BANK_GAP = 590;
// The film opens on clear mirror water: no bank lies across the first stretch of the flight.
const FIRST_BANK = 620;
// The curtain of spray across the flight line: its half sizes in metres, across, up and along.
const CURTAIN = { x: 38, y: 25, z: 21 };

/**
 * The tongues of spray the seaplane flies through in the spray shot, in the order it meets them. `at` is where the
 * plane is when the tongue sits at its own place (metres along the fjord, from the curtain: negative before it).
 * Place and half sizes are in the plane's frame: x toward the fall's side, y up, z toward the nose. Each is met
 * from ahead, lies across its part of the airframe and streams away past the lens; between them, and beside each,
 * the paint stands clear.
 */
// (The lens rides about 23 m back, 4 m out toward the open water and 3 m up: what is to lie across a part of the
// airframe stands on the sight line to it, a little way out from it.)
const TONGUES = [
  // The first wet fingers, low about the floats.
  { at: -76, x: 2.6, y: -1.9, z: -3.0, rx: 4.4, ry: 0.9, rz: 6, amount: 0.72 },
  { at: -57, x: 1.4, y: -1.35, z: -5.4, rx: 4.0, ry: 1.05, rz: 5.5, amount: 0.9 },
  // Into it: the wing on the fall's side is swallowed from half way out, a tongue lies across the floats, and a
  // tatter crosses the far tailplane.
  { at: -39.5, x: 6.1, y: 0.95, z: -1.2, rx: 3.1, ry: 1.75, rz: 6.2, amount: 1.0 },
  { at: -40, x: -0.2, y: -1.38, z: -6.4, rx: 3.7, ry: 0.8, rz: 4.6, amount: 1.0 },
  { at: -38, x: -2.6, y: 0.4, z: -7.3, rx: 2.3, ry: 0.9, rz: 3.8, amount: 1.0 },
  // Then the other wing, and the belly and tail.
  { at: -21, x: -5.2, y: 1.0, z: -3.4, rx: 3.2, ry: 1.55, rz: 5.6, amount: 1.0 },
  { at: -19, x: 0.9, y: -0.75, z: -6.8, rx: 3.3, ry: 1.0, rz: 4.6, amount: 0.92 },
  // The thick of it.
  { at: -3, x: 3.8, y: -0.35, z: -2.2, rx: 5.6, ry: 2.3, rz: 8.5, amount: 0.96 },
  // The last tatters it drags out with it.
  { at: 14, x: -2.0, y: -1.45, z: -4.6, rx: 4.6, ry: 1.45, rz: 7, amount: 0.76 },
];
// How fast they stream back past the plane, as a share of its own speed.
const STREAM = 0.55;

export function createClouds({ mist, flight, fjord, surface, droplets, post, camera, sunFlat }) {
  const lineAt = { x: 0, y: 0 };
  const lastCamera = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const volumes = Array.from({ length: MAX_SPRAY + 6 }, () => ({ x: 0, y: 0, z: 0, rx: 1, ry: 1, rz: 1, strength: 0, shade: 0.2, kind: 0, seed: 0, wind: 1, fx: 1, fy: 1, fz: 1, droop: 0, far: 0 }));
  const sorted = [];
  let veil = null, foot = null, active = 0, homes = 0;
  // Where the droplets of the blown spray are (render space): the same places as the spray itself.
  const emitters = droplets.emitters;
  let clockNow = 0;
  // The drops go over the fog and spray, hidden only by what is solid.
  droplets.hideBehind(post.sceneZAt);
  post.overlay.add(droplets.mesh);

  /** Places the tongues about the plane for where it is (`along`: metres past the curtain), or puts them away. */
  function placeTongues(along, side, amount) {
    for (let i = 0; i < MAX_TONGUES; i++) {
      const t = TONGUES[i];
      let strength = 0, dz = 0;
      if (t && amount > 0.001) {
        // How far it has come from its own place: ahead of it (plus) before the plane is there, then behind.
        dz = (t.at - along) * STREAM;
        strength = t.amount * amount * smoothstep(-19, -9, dz) * (1 - smoothstep(9, 19, dz));
      }
      if (strength <= 0.004) {
        mist.tongueData[i].set(0, -1000, 0, 0);
        continue;
      }
      // Torn off the fall's side, it drifts across and down as it goes by, and spreads.
      const gone = -dz;
      mist.tongueData[i].set(side * (t.x - gone * 0.07), t.y - gone * 0.03, t.z + dz, strength);
      const spread = 1 + Math.max(0, gone) * 0.018;
      mist.tongueShape[i].set(t.rx * spread, t.ry * spread, t.rz, side * 0.2);
    }
  }

  return {
    /** How many spray volumes the post pass should march. */
    get active() { return active; },

    /** Re-places the volumes. `heroes`: the nearest great falls' feet, in world coordinates. */
    place(planeZ, heroes, originZ, shot, params) {
      let n = 0;
      // `flow`: how far its lumps are drawn out along x, y and z, and how steeply they droop toward -x.
      const put = (x, y, z, rx, ry, rz, strength, shade, kind, seed, wind, fx = 1, fy = 1, fz = 1, droop = 0) => {
        if (n >= volumes.length || strength <= 0.01) return;
        Object.assign(volumes[n++], { x, y, z, rx, ry, rz, strength, shade, kind, seed, wind, fx, fy, fz, droop });
      };
      const flown = shot === 'spray';
      // Where the water comes down: a low mound against the rock and a wide apron rolling out over the fjord.
      // `f.side` is the wall's side of the fjord, so -f.side points out over the water.
      foot = null;
      for (const f of heroes) {
        // Seen from the far side of the fjord (the long lens) the same boil would stand up as a ball: thinner there.
        const seen = (1 - smoothstep(1600, 2200, Math.abs(f.z - planeZ))) * (shot === 'wide' ? 0.55 : 1);
        const k = (f.seed % 97) * 0.013;
        // A low mound of spray rooted where the water lands, and a wide apron of it creeping out over the fjord.
        put(f.x - f.side * 12, 4, f.z - 1, 20, flown ? 11 : 14, 22, (flown ? 0.72 : 0.9) * seen, f.horizon, 0, k, -f.side, flown ? 1.7 : 1, 1, 1, 0);
        put(f.x - f.side * 30, 1.5, f.z + 13, 36, 7, 40, 0.62 * seen, f.horizon, 0, k + 0.37, -f.side, flown ? 2.3 : 1, flown ? 0.8 : 1, 1, 0);
        if (!foot || Math.abs(f.z - planeZ) < Math.abs(foot.z - planeZ)) foot = f;
      }
      // The boil itself, dense and quick, only at the nearest fall (from far off it is lost in the mound).
      if (foot && Math.abs(foot.z - planeZ) < 900 && shot !== 'wide') {
        if (flown) put(foot.x - foot.side * 7, 3.4, foot.z - 1, 13.5, 11, 16, 2.3, foot.horizon, 2, (foot.seed % 71) * 0.014, -foot.side);
        else put(foot.x - foot.side * 6, 2.2, foot.z, 12, 8.5, 14, 1.9, foot.horizon, 2, (foot.seed % 71) * 0.014, -foot.side);
      }
      // The curtain: spray torn off the nearest fall and carried across the very line the plane flies.
      veil = null;
      const hung = (LOOK[shot] ?? LOOK.chase).curtain;
      for (const f of heroes) {
        const near = (1 - smoothstep(560, 880, Math.abs(f.z - planeZ))) * hung;
        if (near <= 0 || (veil && Math.abs(f.z - planeZ) >= Math.abs(veil.fall - planeZ))) continue;
        flight.pointAt(f.z + 7, lineAt);
        veil = { x: lineAt.x + f.side * 4, y: Math.max(11, lineAt.y + 1), z: f.z + 7, fall: f.z, fallX: f.x, strength: near, shade: f.horizon, side: f.side, k: (f.seed % 89) * 0.017 };
      }
      let blown = 0;
      /** A volume of blown spray that carries droplets too. */
      const wetPut = (x, y, z, rx, ry, rz, strength, shade, seed, wind, fx, fy, fz, droop, drops = 1) => {
        put(x, y, z, rx, ry, rz, strength, shade, 1, seed, wind, fx, fy, fz, droop);
        if (blown < 3) emitters.set(1 + blown++, x, y, z - originZ, rx * 0.86, ry * 0.86, rz * 0.86, drops * Math.min(1, strength * 1.5));
      };
      emitters.clear();
      if (veil && flown) {
        const w = veil.side, a = veil.strength;
        // The water coming down is wrapped in its own spray: a tall column of it, streaked the way it falls,
        // thickest where it lands.
        put(veil.fallX - w * 8.5, 17, veil.fall - 0.5, 9, 25, 12, 0.58 * a, veil.shade, 0, veil.k + 0.13, -w, 0.75, 2.8, 0.75, 0);
        emitters.set(0, veil.fallX - w * 9, 19, veil.fall - 0.5 - originZ, 9, 22, 12, a);
        // From the boil it is torn away on the wind in long ragged sheets, out across the fjord and down.
        wetPut(veil.fallX - w * 24, 7.5, veil.fall - 3, 27, 10, 15, 0.8 * a, veil.shade, veil.k, -w, 2.8, 0.72, 1.2, -w * 0.24);
        // One sheet higher and thinner, reaching over toward the line ahead of the fall...
        wetPut(veil.x + w * 13, veil.y - 4.5, veil.z - 15, 23, 7, 17, 0.5 * a, veil.shade, veil.k + 0.29, -w, 3.1, 0.64, 1.6, -w * 0.34);
        // ...and the body of it lying across the line past the fall, which the plane and then the lens go through.
        wetPut(veil.x - w * 1, veil.y - 6.5, veil.z + 6, 25, 9.5, 18, 0.42 * a, veil.shade, veil.k + 0.51, -w, 2.1, 0.8, 1.35, -w * 0.2);
      } else if (veil) {
        // The billows rolling off the boil across the very line the plane flies: heaped low, their crests only
        // just over the plane, so the wall and the sky stand clear above them.
        wetPut(veil.x + veil.side * 9, veil.y - 14, veil.z - 2, 30, 17, 22, 0.8 * veil.strength, veil.shade, veil.k, -veil.side, 1, 1, 1, 0, 0.6);
        // The thinner spray blown on across the line, which the plane and then the lens go through.
        wetPut(veil.x + veil.side * 1, veil.y - 3.5, veil.z + 3, 24, 11.5, 16, 0.78 * veil.strength, veil.shade, veil.k + 0.51, -veil.side, 1, 1, 1, 0);
        // Torn clumps blown on ahead of it, small and right on the line: one after another the plane flies into
        // them, so part of it (a wing, the floats, the tail) is lost in white water while the rest stays clear,
        // before the lens itself goes into the thick of it.
        for (const [back, wide, drop, size, thick, key] of [[22, -2, 2.8, 13, 0.95, 0.23], [43.5, -4.6, 1.2, 10, 1.55, 0.71], [62, 2.5, 2.2, 10, 0.8, 0.47]]) {
          flight.pointAt(veil.z - back, lineAt);
          put(lineAt.x + veil.side * wide, lineAt.y - drop, veil.z - back, size, size * 0.56, size * 0.74, thick * veil.strength, veil.shade, 1, veil.k + key, -veil.side);
        }
      }
      // A long lens on a village must see it: there only a breath of the band is left along that shore.
      homes = shot === 'wide' && fjord.villagesIn(planeZ - 450, planeZ + 650).length ? 1 : 0;
      // The post pass lays them over one another in order, so the nearest goes first.
      sorted.length = 0;
      for (let i = 0; i < n; i++) {
        const v = volumes[i];
        v.far = Math.hypot(v.x - camera.position.x, v.y - camera.position.y, v.z - originZ - camera.position.z);
        sorted.push(v);
      }
      sorted.sort((a, b) => a.far - b.far);
      active = Math.min(MAX_SPRAY, sorted.length);
      for (let i = 0; i < active; i++) {
        const v = sorted[i];
        mist.sprayData[i].set(v.x, v.y, v.z - originZ, v.rx);
        mist.sprayInfo[i].set(v.strength, v.shade, v.ry, v.kind);
        mist.sprayShape[i].set(v.rz, v.seed, v.wind, 0);
        mist.sprayFlow[i].set(v.fx, v.fy, v.fz, v.droop);
      }

      // Banks: where the fog on the water swells up to the height of the flight line and a little over, lying
      // broad across the way. None where a great fall's own spray or the ferry should be seen clearly.
      const look = LOOK[shot] ?? LOOK.chase;
      const full = look.banks * smoothstep(0.2, 0.75, params.mist);
      let b = 0, ceiling = params.mistTop * 0.74;
      for (let k = Math.floor((planeZ - 220) / BANK_GAP), i = 0; i < 5 && b < MAX_BANKS; k++, i++) {
        const z = (k + 0.5) * BANK_GAP + (rand(k, 1, 2, 17) - 0.5) * 200;
        if (full <= 0.01 || (z > -FIRST_BANK && z < FIRST_BANK) || heroes.some((f) => Math.abs(f.z - z) < 260) || fjord.ferriesIn(z - 250, z + 250).length) continue;
        flight.pointAt(z, lineAt);
        const seen = smoothstep(-300, -120, z - planeZ) * (1 - smoothstep(1300, 1800, z - planeZ));
        if (seen <= 0.001) continue;
        const x = lineAt.x + (rand(k, 3, 4, 17) - 0.5) * 70;
        // A swell of the layer up to the plane: the floats and struts plough through its top, torn tongues of it
        // reach over the wings, and the camera above still looks over it.
        const top = lineAt.y - 1 + rand(k, 5, 6, 17) * 2.5;
        mist.bankData[b].set(x, z - originZ, 95 + rand(k, 7, 8, 17) * 60, 40 + rand(k, 9, 10, 17) * 20);
        // Where the line runs through its middle: the threads follow it there.
        flight.pointAt(z, lineAt);
        mist.bankInfo[b].set(top, full * seen * (0.86 + rand(k, 11, 12, 17) * 0.14), lineAt.x, lineAt.y);
        ceiling = Math.max(ceiling, top * 1.45);
        b++;
      }
      for (; b < MAX_BANKS; b++) {
        mist.bankData[b].set(0, -1e6, 100, 50);
        mist.bankInfo[b].set(0, 0, 0, 0);
      }
      mist.ceiling.value = ceiling;
    },

    /** Every frame: the fog's settings for this camera, the tongues, the droplets, and the lens. */
    frame(dt, { originZ, shot, cut, planeZ, params }) {
      const look = LOOK[shot] ?? LOOK.chase;
      clockNow = cut ? 0 : clockNow + dt;
      // A long lens tipped down onto the water (to the farm on its shelf) would show the layer from above as soft
      // pale blots in the foreground, which cannot be told from smears on the glass: there it has none.
      const down = shot === 'wide' ? smoothstep(-0.045, 0.055, camera.getWorldDirection(aim).y) : 1;
      mist.amount.value = params.mist * look.amount * down * (homes ? 0.16 : 1);
      mist.top.value = params.mistTop;
      mist.sun.value = params.mistSun;
      mist.clearing.value = look.clearing;
      mist.band.value = look.band;
      mist.aside.value = look.aside ?? 0;
      // The layer lies below the eye: from above it stays on the water and can never climb the walls on screen.
      mist.eye.value = camera.position.y > 9 ? camera.position.y - 1.2 : 1000;

      // Metres the plane is past the curtain (negative before it).
      const along = veil ? planeZ - veil.z : -1e4;
      const flown = shot === 'spray' && veil !== null;
      const side = veil ? veil.side : 1;
      placeTongues(along, side, flown ? veil.strength : 0);
      // In the spray the airframe's sunward edges burn.
      const wetted = veil ? veil.strength * (1 - smoothstep(30, 110, Math.abs(planeZ - veil.z + 14))) : 0;
      // Wet from the first tongues until well after it is out in the sun again.
      const soaked = flown ? veil.strength * smoothstep(-70, -44, along) * (1 - smoothstep(34, 76, along)) : 0;
      post.setSubject(flight.state.position, shot === 'spray' || shot === 'chase' ? wetted : 0, flight.state.quaternion);
      post.setTorn({
        own: shot === 'spray' ? 1 : 0, wet: soaked, shade: veil ? veil.shade : 0.2, side,
        drift: clockNow * 9 + along * 0.22,
      });
      // Water streaming off the trailing edges and the floats' sterns while it is wet from the thick of it.
      const shed = flown ? veil.strength * smoothstep(-62, -42, along) * (1 - smoothstep(26, 80, along)) : 0;
      droplets.placePlane(flight.state.position, flight.state.quaternion, shed);
      droplets.tongues(mist.tongueData, mist.tongueShape);
      droplets.placeVeil(veil ? veil.shade : 0.2, veil ? veil.side : 1);
      if (foot) droplets.placeFoot(foot.x - foot.side * 8, foot.z - originZ, -foot.side, 1 - smoothstep(500, 800, Math.abs(foot.z - planeZ)), foot.horizon);
      else droplets.placeFoot(0, 0, 1, 0, 0.2);
      if (!veil) emitters.clear();
      droplets.update();
      // The lens's own motion draws the droplets' streaks; a cut is not motion.
      if (cut || dt <= 0) droplets.cameraVelocity.set(0, 0, 0);
      else droplets.cameraVelocity.copy(camera.position).sub(lastCamera).divideScalar(dt).clampLength(0, 120);
      lastCamera.copy(camera.position);

      // The lens goes by where it is itself, not the plane: whatever the camera does, it whites out only while it
      // is truly in the thick of the curtain, carries drops from its first breath of spray, and then opens out.
      let white = 0, drops = 0, since = 0, dazzle = 0;
      if (veil && (shot === 'spray' || shot === 'cockpit')) {
        const dz = camera.position.z + originZ - veil.z;
        const off = Math.hypot((camera.position.x - veil.x) / CURTAIN.x, (camera.position.y - veil.y) / CURTAIN.y);
        const through = (1 - smoothstep(0.55, 1.25, off)) * veil.strength;
        white = through * bell(dz + 1, 13, 0.25) * (shot === 'cockpit' ? 0.52 : 0.3);
        since = Math.max(0, dz + 2);
        // A few drops strike the glass as it nears the spray, many more as it goes through, and they are gone
        // before the view has opened.
        if (shot === 'spray') drops = Math.max(through, 0.8 * veil.strength) * (0.34 * smoothstep(-74, -52, dz) + 0.66 * smoothstep(-16, 4, dz)) * (1 - smoothstep(0, 24, dz));
        // (Not weighted by how far aside the lens has swung by now: coming out, it swings wide on purpose.)
        dazzle = veil.strength * smoothstep(4, 22, dz) * (1 - smoothstep(60, 220, dz));
      }
      post.setLens(white, drops, since);
      post.setGlare(dazzle);
    },
  };
}
