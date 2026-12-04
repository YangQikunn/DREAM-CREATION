// The five cameras and the two ways of using them. Director mode (C) cuts between shots every 6 to 10 seconds
// like a nature film, each shot a slow, deliberate move, with no UI and no cursor. In manual mode the number
// keys pick a camera, the mouse looks around and W / S change the plane's speed.
//
//   1 chase    behind and above the seaplane, drifting slowly round it
//   2 skim     just above the water as the plane overtakes overhead, its reflection under it
//   3 wide     far across the fjord on a long lens: a tiny red plane against a huge wall
//   4 cockpit  over the pilot's shoulder, the propeller spinning
//   5 spray    through the spray of a great waterfall and out into the light
//
// Camera positions are worked out in world coordinates and moved into render space at the end.
import * as THREE from 'three/webgpu';
import { clamp, lerp, smoothstep, bell } from './fjord/noise.js';
import { softClamp } from './flight.js';
import { Rng } from './lib/core.js';

export const SHOTS = ['chase', 'skim', 'wide', 'cockpit', 'spray'];
const SPRAY_LEAD = 3.4;       // seconds from the cut to the middle of the spray
const SPRAY_JUMP = 900;       // how far ahead a cut may move the plane (inside the detailed fjord)
const SPRAY_OFF = 34;         // metres off the waterline the plane takes a great fall: in its spray, clear of rock
// The low pass: the camera runs along the water at `run` m/s looking up the fjord into the sunrise, `beside`
// metres off the line. The plane comes over from behind `pass` seconds in, sweeping down into the top of the
// frame, and flies away into the light above its own reflection.
const SKIM = { pass: 1.3, run: 9, beside: 11.5 };

const DURATION = { chase: [8, 10], skim: [6.6, 7.6], wide: [8, 10], cockpit: [6, 7.6], spray: [8, 9.4] };

export function createCameraDirector({ camera, flight, fjord, surface, plane, element, sunAzimuth = 0, seed = 11, onCut = null }) {
  let rng = new Rng(seed);
  const state = {
    name: 'chase', t: 0, duration: 9, director: false, data: {}, history: [], originZ: 0,
    yaw: 0, pitch: 0, yawT: 0, pitchT: 0, holdW: false, holdS: false,
    clock: 0, seen: Object.fromEntries(SHOTS.map((n) => [n, 0])),   // when each camera last came on
  };
  const pos = new THREE.Vector3(), target = new THREE.Vector3();    // world coordinates (x, y, z)
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
  const q1 = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const listeners = [];
  const P = () => v3.set(flight.state.world.x, flight.state.world.y, flight.state.world.z);

  const fwdOf = (heading, out) => out.set(Math.sin(heading), 0, Math.cos(heading));
  const rightOf = (heading, out) => out.set(-Math.cos(heading), 0, Math.sin(heading));

  const lane = { x: 0, y: 0, l: 0, r: 0 }, ahead = { x: 0, y: 0 };
  /**
   * Keeps a camera over open water, never under it, easing onto its limits so it never stops dead. `margin` is
   * from the channel's edge (crags stand up to 23 m out over the water); `overFerry` is its floor where the
   * ferry crosses.
   */
  function inAir(p, margin, floor, overFerry = 0) {
    const { l, r } = flight.edges(p.z, lane);
    p.x = softClamp(p.x, l + margin, r - margin, 8);
    const low = overFerry ? lerp(floor, overFerry, flight.ferryZone(p.z)) : floor;
    p.y = Math.max(low, p.y);
    return p;
  }
  function clearLine(from, to) {
    for (let i = 1; i < 24; i++) {
      const f = i / 24;
      const h = surface.landHeight(lerp(from.x, to.x, f), lerp(from.z, to.z, f));
      if (h > 0.5 && h + 14 > lerp(from.y, to.y, f)) return false;
    }
    return true;
  }
  const damp = (cur, want, rate, dt) => cur.lerp(want, 1 - Math.exp(-dt * rate));
  /** How many metres the flight line moves sideways for each metre down the fjord. */
  const lineSlope = (z) => (flight.pointAt(z + 20, ahead).x - flight.pointAt(z - 20, ahead).x) / 40;

  /**
   * The next great waterfall the spray shot could fly through. Where one falls close to the ferry crossing, the
   * plane is flying high over the ferry, above the spray: that one is passed over.
   */
  function nextHero(maxAhead = SPRAY_JUMP) {
    const z = flight.state.z;
    return fjord.fallsIn(z + 30, z + flight.state.speed * SPRAY_LEAD + maxAhead)
      .find((f) => f.hero && fjord.flightPoint(f.z, ahead).y < 38) ?? null;
  }

  /**
   * The ferry, if a low pass starting now would meet it: on the stretch ahead, or so close behind that the
   * flight is still holding the plane high over its crossing (flight.ferryZone reaches 395 m past it).
   */
  const ferryOnPass = () => fjord.ferriesIn(flight.state.z - 400, flight.state.z + 200 + flight.state.speed * 9)[0] ?? null;

  /** The chase looks partly down the plane's track and partly at the sunrise, so the light stays in frame. */
  const chaseYaw = (heading) => heading * 0.55 + sunAzimuth * 0.45;

  // ------------------------------------------------------------------------------------------ shots
  const shots = {
    chase: {
      begin(d) {
        flight.stage([], state.originZ);
        d.phase = rng.range(0, 6.28);
        d.side = rng.sign();
        d.yaw = chaseYaw(flight.state.heading);
        d.look = null;
      },
      update(d, dt) {
        const t = state.t, f = flight.state;
        d.yaw += (chaseYaw(f.heading) - d.yaw) * (1 - Math.exp(-dt * 1.3));
        // Drifting round the tail, in and out, up and down: never a fixed mount. Mouse right swings the camera
        // round to the plane's left, which turns the view to the right as on every other camera.
        const az = d.side * (0.2 + 0.27 * Math.sin(t * 0.1 + d.phase)) - state.yaw;
        const dist = 26 + 4.5 * Math.sin(t * 0.13 + d.phase * 2.1);
        const height = 5.4 + 2.2 * Math.sin(t * 0.11 + d.phase * 3.3) + state.pitch * dist;
        const fwd = fwdOf(d.yaw, v1), right = rightOf(d.yaw, v2);
        const p = P();
        pos.copy(p).addScaledVector(fwd, -Math.cos(az) * dist).addScaledVector(right, Math.sin(az) * dist);
        pos.y += height;
        inAir(pos, 30, 3.2, 21);
        target.copy(p).addScaledVector(fwd, 30 * Math.cos(state.yaw)).addScaledVector(right, -Math.sin(az) * 2.5);
        target.y += 1.5;
        return { fov: 42, near: 0.6 };
      },
    },

    skim: {
      begin(d) {
        // A low pass: the camera runs along the water ahead of the plane, which overtakes just overhead.
        // Never where the ferry crosses: if it is on this stretch, the cut takes the plane on past it.
        const ferry = ferryOnPass();
        if (ferry) {
          flight.stage([], state.originZ);
          flight.jumpTo(ferry.z + 400, state.originZ);
        }
        const f = flight.state;
        const passZ = f.z + f.speed * SKIM.pass;
        flight.stage([{ z: passZ + 170, half: 640, core: 0.55, y: 12 }], state.originZ);
        const at = flight.pointAt(passZ, ahead);
        const { l, r } = flight.edges(passZ, lane);
        d.side = r - at.x > at.x - l ? 1 : -1;
        d.until = passZ + 330;                // past this the plane is climbing away from the low stretch
        // The camera and the plane are level at passZ, `pass` seconds in.
        d.cz = passZ - SKIM.run * SKIM.pass;
        d.yaw = null;
        d.up = null;
      },
      update(d, dt) {
        const t = state.t;
        d.cz += SKIM.run * dt;
        const m = lineSlope(d.cz);
        const nx = 1 / Math.hypot(1, m), nz = -m * nx;       // square to the line, toward +x
        const cx = flight.pointAt(d.cz, ahead).x;
        pos.set(cx + d.side * SKIM.beside * nx, 1.35 + 0.1 * Math.sin(t * 1.9) + 0.3 * smoothstep(5, 9, t), d.cz + d.side * SKIM.beside * nz);
        inAir(pos, 12, 1.1);
        // Always up the fjord: along the line ahead, leaning toward the sunrise and a little toward the plane.
        const along = Math.atan2(flight.pointAt(d.cz + 240, ahead).x - pos.x, 240);
        const wantYaw = along * 0.62 + sunAzimuth * 0.38 - d.side * 0.07;
        d.yaw = d.yaw === null ? wantYaw : d.yaw + (wantYaw - d.yaw) * (1 - Math.exp(-dt * 1.4));
        // Tilt up to meet the plane as it comes over, then settle so it and its reflection recede together.
        const gap = flight.state.world.z - pos.z;
        const wantUp = 0.065 + 0.25 * Math.exp(-(((gap - 15) / 36) ** 2));
        d.up = d.up === null ? wantUp : d.up + (wantUp - d.up) * (1 - Math.exp(-dt * 3.2));
        const yaw = d.yaw, up = d.up;
        target.set(pos.x + Math.sin(yaw) * Math.cos(up) * 60, pos.y + Math.sin(up) * 60, pos.z + Math.cos(yaw) * Math.cos(up) * 60);
        return { fov: 54, near: 0.4 };
      },
    },

    wide: {
      begin(d) {
        const f = flight.state;
        // A farm up ahead is worth a shot of its own: the red house on its green shelf, the plane passing below.
        // The cut takes the plane up to it, so the lens can stand close enough for the house to read.
        const farm = fjord.farmsIn(f.z + 180, f.z + 640).find((e) => surface.profile(e.side, e.z).h[6] < 150) ?? null;
        if (farm && farm.z - 250 > f.z + 20) flight.jumpTo(farm.z - 250, state.originZ);
        const zm = f.z + f.speed * 4.2;
        // The side with the taller wall right behind the plane, better still if the sunrise reaches it or a
        // village stands at its foot.
        const sunX = Math.sin(sunAzimuth), sunZ = Math.cos(sunAzimuth), foot = {};
        const sunlit = (side) => {
          let lit = 0;
          for (const z of [zm - 40, zm + 80, zm + 200]) {
            for (const y of [110, 190, 280]) {
              surface.wallPoint(side, z, y, foot);
              lit += 1 - smoothstep(0.12, 0.3, surface.horizonTan(foot.x + foot.nx * 9, y, z, sunX, sunZ, 4));
            }
          }
          return lit / 9;
        };
        const wall = (side) => {
          const p = surface.profile(side, zm + 90);
          const village = fjord.villageAt(side, zm + 60)?.w > 0.5;
          // The left-hand wall faces a little into the sunrise.
          return p.h[8] - fjord.armExtra(side, zm + 90) * 2 + (village ? 260 : 0) + (side < 0 ? 90 : 0) + sunlit(side) * 240
            + (farm?.side === side ? 600 : 0);
        };
        d.side = wall(1) > wall(-1) ? 1 : -1;
        const side = d.side;
        const offshore = 125;
        const sx = fjord.shoreX(side, zm + 40) - side * offshore;
        const slope = clamp((fjord.shoreX(side, zm + 160) - fjord.shoreX(side, zm - 80)) / 240, -0.4, 0.4);
        const shelf = farm?.side === side ? surface.profile(side, farm.z) : null;
        // High enough to stand against the wall and the haze, clear of the forest at its foot.
        const planeY = shelf ? clamp(shelf.h[6] - 22, 58, 135) : 58 + rng.range(0, 14);
        flight.stage([{ z: zm + 40, half: 560, core: 0.5, x: sx, slope, y: planeY }], state.originZ);

        // The lens stands behind the plane and out toward the other shore, looking obliquely down the fjord:
        // the great wall climbing away on one side, sky over its rim, and the sunrise at the far end.
        const near = farm?.side === side;
        const cz = f.z - (near ? rng.range(60, 75) : rng.range(70, 120));
        const out = near ? rng.range(140, 165) : rng.range(190, 250);   // metres out from the plane's line
        const across = Math.max(side * flight.pointAt(zm, ahead).x - out, side * fjord.shoreX(-side, cz) + 45);
        d.cam = new THREE.Vector3(side * across, shelf ? shelf.h[6] + rng.range(20, 32) : rng.range(30, 52), cz);
        d.pitch = null;
        // Never let a headland come between the lens and the plane.
        const at = flight.pointAt(zm, { x: 0, y: 0 });
        v1.set(at.x, at.y, zm);
        for (let i = 0; i < 8 && !clearLine(d.cam, v1); i++) {
          d.cam.x = lerp(d.cam.x, at.x, 0.14);
          d.cam.y += 9;
        }
        d.farm = null;
        if (shelf) {
          d.farm = new THREE.Vector3(shelf.shore + side * (shelf.off[6] + shelf.off[7]) / 2, shelf.h[6] + 4, farm.z);
        }
        d.psi = rng.range(0.48, 0.56);                         // how far the lens is turned toward the wall
        d.yaw = null;
        // It tracks along as a helicopter would, falling behind slowly, so the plane stays small yet never dwindles
        // to a speck. With a farm to hold it all but hangs still.
        d.track = d.farm ? 6 : f.speed * 0.6;
      },
      update(d, dt) {
        const t = state.t;
        pos.copy(d.cam);
        pos.z += t * d.track;
        pos.y += t * 0.5;
        inAir(pos, 30, 4, 21);
        const p = P();
        let want = sunAzimuth + d.side * (d.psi - 0.008 * t);
        // With a farm to show, favour it, a little inside of centre.
        if (d.farm) want = lerp(want, Math.atan2(d.farm.x - pos.x, d.farm.z - pos.z) - d.side * 0.1, 0.65);
        // The plane never leaves the middle two thirds of the frame.
        const bearing = Math.atan2(p.x - pos.x, p.z - pos.z);
        want = clamp(want, bearing - 0.4, bearing + 0.4);
        d.yaw = d.yaw === null ? want : d.yaw + (want - d.yaw) * (1 - Math.exp(-dt * 1.5));
        // Level enough to hold the dark water along the bottom; tipped up enough for the rim and some sky.
        let pitch = 0.155;
        if (d.farm) {
          // Aimed between the house and the plane.
          const to = (v) => Math.atan2(v.y - pos.y, Math.hypot(v.x - pos.x, v.z - pos.z));
          const mid = clamp((to(d.farm) + to(p)) / 2, -0.14, 0.09);
          d.pitch = d.pitch === null ? mid : d.pitch + (mid - d.pitch) * (1 - Math.exp(-dt * 1.5));
          pitch = d.pitch;
        }
        target.set(pos.x + Math.sin(d.yaw) * Math.cos(pitch) * 100, pos.y + Math.sin(pitch) * 100, pos.z + Math.cos(d.yaw) * Math.cos(pitch) * 100);
        return { fov: (d.farm ? 33 : 42) - 3 * smoothstep(0, 10, t), near: 1.5 };
      },
    },

    cockpit: {
      begin() { flight.stage([], state.originZ); },
      update() {
        // On windows narrower than 16:9 the lens widens, so the pilot and the side windows stay in frame.
        const wide = (2 * Math.atan(Math.tan((plane.cockpit.fov * Math.PI) / 360) * (16 / 9) / camera.aspect) * 180) / Math.PI;
        return { fov: Math.max(plane.cockpit.fov, wide), near: 0.09, rigid: true };
      },
    },

    spray: {
      begin(d, { manual = false } = {}) {
        const f = flight.state;
        const hero = nextHero(manual ? 2600 : SPRAY_JUMP);
        d.hero = hero;
        const staging = [];
        if (hero) {
          // Closer in and lower than its everyday line: through the heart of the spray, not past its edge.
          const off = hero.side * (fjord.shoreX(hero.side, hero.z) - flight.edges(hero.z, lane).x);
          staging.push({ z: hero.z, half: 430, core: 0.1, dx: hero.side * clamp(off - SPRAY_OFF, 0, 24), y: 25, edge: 28 });
        }
        flight.stage(staging, state.originZ);
        if (hero) {
          const start = hero.z - f.speed * SPRAY_LEAD;
          if (start > f.z + 20) flight.jumpTo(start, state.originZ);
        }
        d.open = hero ? -hero.side : 1;
        d.yaw = flight.state.heading;
        d.phase = rng.range(0, 6.28);
      },
      update(d, dt) {
        const t = state.t, f = flight.state;
        // Going in, along the fjord past the fall. Coming out, the lens swings off the shaded wall and out over
        // the water to the sunrise: the plane breaks from the spray into the light.
        const out = smoothstep(3.7, 5.5, t);
        const want = lerp(f.heading * 0.65 + sunAzimuth * 0.35, sunAzimuth + d.open * 0.27, out);
        d.yaw += (want - d.yaw) * (1 - Math.exp(-dt * 2.2));
        const fwd = fwdOf(d.yaw, v1);
        const p = P();
        const back = 19 + 1.1 * t + Math.sin(t * 0.4 + d.phase) * 1.2;
        pos.copy(p).addScaledVector(fwd, -back);
        // Off the open-water side, so the plane is seen against the falling water and the light; as they reach
        // the fall the camera closes in behind and follows it through the mist, then drifts out again.
        const through = bell(t - 3.9, 2.8, 0.2);
        pos.x += d.open * (9.5 + 2.5 * Math.sin(t * 0.31) - 6 * through - 0.5 * out);
        // Coming out it stays off the open-water quarter and drops to about the plane's height, so the plane rides
        // against the bright end of the fjord in a three-quarter view. (Dead astern and below, the tailplane lies
        // along the wing and the floats are two stubby ends.)
        pos.y += 3.2 + 0.25 * t - 2 * through - 4.0 * out;
        inAir(pos, 28, 3, 21);
        target.copy(p).addScaledVector(fwd, 17);
        target.x -= d.open * 2.5 * (1 - out);
        target.y += 2.6 + 1.6 * out;
        return { fov: 47, near: 0.6 };
      },
    },
  };

  // ------------------------------------------------------------------------------------- switching
  function cut(name, { manual = false, hold = false } = {}) {
    state.name = name;
    state.hold = hold;                    // a film take: the shot stays until the next one is asked for
    state.t = 0;
    state.yaw = state.pitch = state.yawT = state.pitchT = 0;
    state.data = {};
    const [a, b] = DURATION[name];
    state.duration = rng.range(a, b);
    state.seen[name] = state.clock;
    plane.setView(name === 'cockpit' ? 'cockpit' : 'external');
    shots[name].begin(state.data, { manual });
    state.history.push(name);
    if (state.history.length > 4) state.history.shift();
    onCut?.(name);
  }

  function sprayReady() {
    const hero = nextHero();
    return !!hero && hero.z - flight.state.z > flight.state.speed * 1.8;
  }

  function nextShot() {
    const weights = { chase: 3, skim: ferryOnPass() ? 0 : 2.3, wide: 2.3, cockpit: 1.5, spray: sprayReady() ? 4.5 : 0 };
    const last = state.history[state.history.length - 1], before = state.history[state.history.length - 2];
    weights[last] = 0;
    // No camera goes missing for long. A great fall is only in reach for a while, so the spray is taken whenever
    // it has been away 40 s; any other camera away 70 s comes next.
    const waited = (n) => state.clock - state.seen[n];
    if (weights.spray && waited('spray') > 40) return 'spray';
    const overdue = SHOTS.filter((n) => weights[n] && waited(n) > 70).sort((p, q) => waited(q) - waited(p))[0];
    if (overdue) return overdue;
    if (before) weights[before] *= 0.3;
    // Come back to the plane often enough that the film never loses it.
    if (last !== 'chase' && before !== 'chase') weights.chase *= 2.2;
    const open = SHOTS.filter((n) => weights[n] > 0);
    let r = rng.next() * open.reduce((s, n) => s + weights[n], 0);
    for (const n of open) { r -= weights[n]; if (r <= 0) return n; }
    return open[open.length - 1];
  }

  function setDirector(on) {
    const was = state.director;
    state.director = !!on;
    document.body.classList.toggle('director', state.director);
    if (state.director) {
      if (document.pointerLockElement) document.exitPointerLock();
      for (const n of SHOTS) state.seen[n] = state.clock;
      state.seen.spray -= 20;        // the waterfall early in the film
      // Already on the untouched chase camera: the film simply starts there, with no jump from chase to chase.
      const settled = Math.abs(state.yaw) + Math.abs(state.pitch) + Math.abs(state.yawT) + Math.abs(state.pitchT) < 0.03;
      if (state.name === 'chase' && settled && state.history.length) {
        state.yaw = state.pitch = state.yawT = state.pitchT = 0;
        if (!was) state.duration = state.t + rng.range(7, 9);
      } else {
        cut('chase');
        state.duration = 9;
      }
    } else {
      cut(state.name, { manual: true });
    }
    listeners.forEach((fn) => fn());
  }

  // --------------------------------------------------------------------------------------- applying
  function apply(dt) {
    const d = state.data;
    const lens = shots[state.name].update(d, dt);
    const originZ = state.originZ;
    if (lens.rigid) {
      // Rigidly mounted behind the pilot's shoulder, with the airframe's small shake.
      const f = flight.state, t = f.time;
      const eye = plane.cockpit.eye, at = plane.cockpit.lookAt;
      v1.copy(eye);
      v1.x += Math.sin(t * 0.83) * 0.012 + Math.sin(t * 37) * 0.0007;
      v1.y += Math.sin(t * 1.31) * 0.007 + Math.sin(t * 53) * 0.0009;
      v2.copy(at).sub(eye);
      if (state.yaw || state.pitch) {
        v2.applyAxisAngle(UP, -state.yaw);
        q1.setFromAxisAngle(v3.set(-1, 0, 0).applyAxisAngle(UP, -state.yaw), -state.pitch);
        v2.applyQuaternion(q1);
      }
      v2.add(v1);
      v1.applyQuaternion(f.quaternion).add(f.position);
      v2.applyQuaternion(f.quaternion).add(f.position);
      camera.position.copy(v1);
      camera.up.set(0, 1, 0).applyQuaternion(f.quaternion);
      camera.lookAt(v2);
    } else {
      camera.up.set(0, 1, 0);
      camera.position.set(pos.x, pos.y, pos.z - originZ);
      v1.set(target.x, target.y, target.z - originZ);
      if ((state.yaw || state.pitch) && state.name !== 'chase') {
        // Look around from where the camera stands.
        v2.copy(v1).sub(camera.position);
        v2.applyAxisAngle(UP, -state.yaw);
        v3.crossVectors(v2, UP).normalize();
        v2.applyAxisAngle(v3, -state.pitch);
        v1.copy(camera.position).add(v2);
      }
      camera.lookAt(v1);
    }
    if (Math.abs(camera.fov - lens.fov) > 1e-4 || camera.near !== lens.near) {
      camera.fov = lens.fov;
      camera.near = lens.near;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  // ------------------------------------------------------------------------------------------ input
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 'w') state.holdW = true;
    if (key === 's') state.holdS = true;
    if (e.repeat) return;
    const n = Number(e.key);
    if (n >= 1 && n <= SHOTS.length) {
      state.director = false;
      document.body.classList.remove('director');
      cut(SHOTS[n - 1], { manual: true });
      listeners.forEach((fn) => fn());
    } else if (key === 'c') setDirector(!state.director);
  };
  const onKeyUp = (e) => {
    const key = e.key.toLowerCase();
    if (key === 'w') state.holdW = false;
    if (key === 's') state.holdS = false;
  };
  const onBlur = () => { state.holdW = state.holdS = false; };
  const onDown = () => {
    if (state.director || document.pointerLockElement === element) return;
    element.requestPointerLock?.()?.catch?.(() => {});
  };
  const onMove = (e) => {
    if (state.director || (document.pointerLockElement !== element && !(e.buttons & 1))) return;
    state.yawT = clamp(state.yawT + e.movementX * 0.0026, -2.9, 2.9);
    state.pitchT = clamp(state.pitchT + e.movementY * 0.0022, -0.55, 0.75);
  };
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', onBlur);
  element.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);

  return {
    names: SHOTS,
    get name() { return state.name; },
    get director() { return state.director; },
    get shotTime() { return state.t; },
    select(name, options) { cut(name, options); },
    /** Restarts the random choices (so a still is the same every time). */
    reseed(value) { rng = new Rng(value); },
    setDirector,
    onChange(fn) { listeners.push(fn); },
    setOrigin(z) { state.originZ = z; },
    /** Once per frame, after the flight has moved. */
    update(dt) {
      state.t += dt;
      state.clock += dt;
      if (state.holdW) flight.nudge(24 * dt);
      if (state.holdS) flight.nudge(-24 * dt);
      const k = 1 - Math.exp(-dt * 7);
      state.yaw += (state.yawT - state.yaw) * k;
      state.pitch += (state.pitchT - state.pitch) * k;
      if (state.director) {
        if (state.t >= state.duration) cut(nextShot());
      } else if (!state.hold) {
        // In manual mode a staged shot plays again once the plane has left it.
        const d = state.data;
        const again = (state.name === 'skim' && (state.t > 11 || (state.t > 6 && flight.state.z > d.until)))
          || (state.name === 'wide' && state.t > 12)
          // With no great fall in reach it flies on and looks again.
          || (state.name === 'spray' && (d.hero ? state.t > 6 && flight.state.z > d.hero.z + 520 : state.t > 10));
        if (again) {
          // The viewer's own look carries over whole, so the view does not swing back from the middle.
          const { yaw, pitch, yawT, pitchT } = state;
          cut(state.name, { manual: true });
          Object.assign(state, { yaw, pitch, yawT, pitchT });
        }
      }
      apply(dt);
    },
    apply,
    dispose() {
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKeyUp);
      removeEventListener('blur', onBlur);
      element.removeEventListener('pointerdown', onDown);
      removeEventListener('pointermove', onMove);
    },
  };
}
