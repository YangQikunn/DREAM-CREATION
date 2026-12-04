// How the seaplane flies: along the fjord's flight line (a weave that swings through each great waterfall's
// spray), banking into its turns with a little morning turbulence. A camera may "stage" the plane for its
// shot (a lower pass, closer to a wall); that only ever happens on a cut, where nobody can see the jump.
import * as THREE from 'three/webgpu';
import { clamp, lerp, bell } from './fjord/noise.js';

export const SPEED = { cruise: 47, min: 24, max: 92 };

// The layout's line has corners: its shorelines stop dead at a narrowest and a widest width, and a village
// straightens its shore within a hundred metres or so. Flown as drawn, the seaplane snaps into them (80 deg/s
// of roll, over 20 g sideways). So it is flown as a cubic B-spline with a knot every KNOT metres, which rounds
// every corner and never leaves the hull of the points it is drawn through. The channel's edges get the same.
const KNOT = 80;
const EDGE = 40;                // the line is never closer than this to the channel's edge (unless staged)
const BANK = 1.7;               // how briskly the seaplane rolls into a turn
const FERRY_CLEAR = 32;         // never staged lower than this where the ferry crosses (its masts reach 16.6 m)

/** Like a clamp, but it eases onto the limit over the last k metres instead of hitting it. */
export function softClamp(v, lo, hi, k) {
  if (v > hi - k) return hi - k + k * Math.tanh((v - hi + k) / k);
  if (v < lo + k) return lo + k - k * Math.tanh((lo + k - v) / k);
  return v;
}

export function createFlight({ fjord, startZ = 0 }) {
  const N = fjord.noise;
  const staging = [];
  const a = { x: 0, y: 0 }, b = { x: 0, y: 0 }, c = { x: 0, y: 0 };
  const f0 = { x: 0, y: 0 }, f1 = { x: 0, y: 0 }, f2 = { x: 0, y: 0 }, drawn = { x: 0, y: 0, l: 0, r: 0 };

  const knots = new Map();
  function knot(k) {
    let p = knots.get(k);
    if (p) return p;
    p = { x: 0, y: 0, l: 0, r: 0 };
    for (const [offset, weight] of [[-0.5, 0.25], [0, 0.5], [0.5, 0.25]]) {
      const z = (k + offset) * KNOT;
      const at = fjord.flightPoint(z);
      const [l, r] = fjord.channel(z);
      p.x += at.x * weight; p.y += at.y * weight; p.l += l * weight; p.r += r * weight;
    }
    if (knots.size > 4000) knots.clear();
    knots.set(k, p);
    return p;
  }

  /** The rounded line and channel edges at world z: { x, y, l, r }. */
  function rounded(z, out) {
    const i = Math.floor(z / KNOT), f = z / KNOT - i, g = 1 - f;
    const w0 = (g * g * g) / 6, w1 = (3 * f * f * f - 6 * f * f + 4) / 6, w3 = (f * f * f) / 6, w2 = 1 - w0 - w1 - w3;
    const p0 = knot(i - 1), p1 = knot(i), p2 = knot(i + 1), p3 = knot(i + 2);
    out.x = p0.x * w0 + p1.x * w1 + p2.x * w2 + p3.x * w3;
    out.y = p0.y * w0 + p1.y * w1 + p2.y * w2 + p3.y * w3;
    out.l = p0.l * w0 + p1.l * w1 + p2.l * w2 + p3.l * w3;
    out.r = p0.r * w0 + p1.r * w1 + p2.r * w2 + p3.r * w3;
    return out;
  }

  /** 1 over the water the ferry crosses (it bows from the crossing's z to 70 m beyond), easing to 0. */
  function ferryZone(z) {
    let w = 0;
    for (const e of fjord.ferriesIn(z - 400, z + 470)) w = Math.max(w, bell(z - e.z - 35, 360, 0.4));
    return w;
  }

  /**
   * The staged flight line at world z. A staging is { z, half, core? } plus any of: x (with slope) and y to fly
   * to, dx to lean sideways off the line, and edge, how close to the channel's edge it may go.
   */
  function pointAt(z, out) {
    rounded(z, drawn);
    let x = drawn.x, y = drawn.y, edge = EDGE;
    for (const s of staging) {
      const w = bell(z - s.z, s.half, s.core ?? 0.35);
      if (w <= 0) continue;
      if (s.x !== undefined) x = lerp(x, s.x + (s.slope ?? 0) * (z - s.z), w);
      if (s.dx !== undefined) x += s.dx * w;
      if (s.y !== undefined) y = lerp(y, s.y, w);
      if (s.edge !== undefined) edge = lerp(edge, s.edge, w);
    }
    out.x = softClamp(x, drawn.l + edge, drawn.r - edge, 10);
    const floor = lerp(8, FERRY_CLEAR, ferryZone(z));
    out.y = 0.5 * (y + floor + Math.hypot(y - floor, 2));      // a rounded max(y, floor)
    return out;
  }

  const state = {
    z: startZ,
    speed: SPEED.cruise,
    target: SPEED.cruise,
    time: 0,
    /** World position (x, y, z) as plain numbers: z grows without limit. */
    world: { x: 0, y: 30, z: startZ },
    position: new THREE.Vector3(),      // render space
    velocity: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    heading: 0, pitch: 0, bank: 0, yawRate: 0,
  };
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  let smoothBank = 0, bankRate = 0, smoothHeading = 0, lastHeading = 0;

  /** Recomputes pose from z. `snap` skips the smoothing (after a cut). */
  function pose(dt, originZ, snap) {
    pointAt(state.z - 14, a);
    pointAt(state.z, b);
    pointAt(state.z + 14, c);
    const slopeX = (c.x - a.x) / 28, slopeY = (c.y - a.y) / 28;
    // Turns are read over a longer stretch and a little ahead, so the bank leads the turn and never twitches.
    const ahead = state.z + state.speed * 0.8;
    const far0 = pointAt(ahead - 70, f0).x, here = pointAt(ahead, f2).x, far1 = pointAt(ahead + 70, f1).x;
    const slope = (far1 - far0) / 140;
    const curve = (far0 - 2 * here + far1) / (70 * 70) / Math.pow(1 + slope * slope, 1.5);
    // +x is the pilot's left, so a curve toward +x banks left (negative).
    // Flown gently, for the film: the roll shows the turn without ever standing the wing on end.
    const wantBank = 0.3 * Math.tanh((-Math.atan((state.speed * state.speed * curve) / 9.81) * 0.7) / 0.3);
    const t = state.time;
    const gustRoll = N.n1(t * 0.31 + 3.1) * 0.035 + N.n1(t * 1.1 + 7.7) * 0.009;
    const gustLift = N.n1(t * 0.37 + 11.3) * 0.55 + N.n1(t * 1.3 + 2.2) * 0.09;
    const gustYaw = N.n1(t * 0.23 + 5.5) * 0.012;
    // A damped spring, so the roll starts and stops gently (30 deg/s or so at the most, as a seaplane rolls).
    if (snap) { smoothBank = wantBank; bankRate = 0; } else {
      bankRate += (BANK * BANK * (wantBank - smoothBank) - 2 * BANK * bankRate) * dt;
      smoothBank += bankRate * dt;
    }
    smoothHeading = Math.atan2(slopeX, 1);
    state.yawRate = snap || dt <= 0 ? 0 : clamp((smoothHeading - lastHeading) / dt, -0.5, 0.5);
    lastHeading = smoothHeading;
    state.bank = smoothBank + gustRoll;
    state.pitch = Math.atan2(slopeY, Math.hypot(1, slopeX)) + 0.018 + N.n1(t * 0.9 + 17) * 0.006;
    state.heading = smoothHeading + gustYaw;

    state.world.x = b.x + N.n1(t * 0.21 + 23) * 0.8;
    state.world.y = b.y + gustLift;
    state.world.z = state.z;
    state.position.set(state.world.x, state.world.y, state.world.z - originZ);
    const norm = 1 / Math.hypot(slopeX, slopeY, 1);
    state.velocity.set(slopeX * norm, slopeY * norm, norm).multiplyScalar(state.speed);
    euler.set(-state.pitch, state.heading, state.bank);
    state.quaternion.setFromEuler(euler);
  }

  return {
    state,
    pointAt,
    ferryZone,
    /** The rounded channel edges at world z: { l, r } (and the unstaged line, x and y). */
    edges: (z, out) => rounded(z, out),
    update(dt, originZ) {
      state.time += dt;
      state.speed += (state.target - state.speed) * (1 - Math.exp(-dt * 0.9));
      pointAt(state.z - 3, a);
      pointAt(state.z + 3, c);
      const stretch = Math.hypot(1, (c.x - a.x) / 6, (c.y - a.y) / 6);
      state.z += (state.speed * dt) / stretch;
      pose(dt, originZ, false);
    },
    /** Jump along the line (only on a cut). */
    jumpTo(z, originZ) {
      state.z = z;
      pose(0, originZ, true);
    },
    /** Replaces the staging with these adjustments (see pointAt). */
    stage(list = [], originZ = 0) {
      staging.length = 0;
      staging.push(...list);
      pose(0, originZ, true);
    },
    /** Re-places the render-space position after the floating origin moved. */
    rebase(originZ) {
      state.position.z = state.world.z - originZ;
    },
    nudge(delta) {
      state.target = clamp(state.target + delta, SPEED.min, SPEED.max);
    },
    get throttle() { return clamp((state.speed - SPEED.min) / (SPEED.max - SPEED.min), 0, 1); },
  };
}
