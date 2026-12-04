// Everything that lives along the fjord: villages with their white church, farms on their ledges, the car
// ferry shuttling across, and the seabirds. A few variants are built once at load (so nothing is ever built
// or compiled mid-flight) and moved to whichever places are near.
import * as THREE from 'three/webgpu';
import { createVillage, createFarm, createFerry } from './settlements.js';
import { createBirds } from './birds.js';
import { clamp, smoothstep, rand } from './fjord/noise.js';

const RANGE_BEHIND = 2600, RANGE_AHEAD = 7600;
const FERRY_SPEED = 6.5;

export function createLife({ scene, fjord, surface, atmosphere, sun }) {
  const root = new THREE.Group();
  root.name = 'life';
  scene.add(root);

  const pool = (n, make) => Array.from({ length: n }, (_, i) => {
    const item = make(i);
    item.group.visible = false;
    item.group.userData.sunVisibility = 1;
    root.add(item.group);
    return { item, key: null, at: new THREE.Vector3() };
  });
  const villages = pool(2, (i) => createVillage({ atmosphere, seed: 11 + i * 7, groundAt: (x, z) => fjord.villageGround(x, z) }));
  const farms = pool(5, (i) => createFarm({ atmosphere, seed: 31 + i * 13 }));
  // Two boats: crossings can be under 2 km apart, and a single one would have to jump from one to the next in view.
  const ferries = pool(2, (i) => createFerry({ atmosphere, seed: 53 + i * 14 }));
  const birds = createBirds({ atmosphere, seed: 71, count: 110 });
  root.add(birds.group);
  const places = [...villages, ...farms];            // the ones that stand still
  const everything = [...places, ...ferries];
  const warmed = [];

  let originZ = 0, since = 9, placedAt = -1e9, shift = 0, nearFerry = null;
  const flocks = [];
  const wake = { x: 0, z: 0, dx: 1, dz: 0, strength: 0 };
  const focus = new THREE.Vector3();
  const birdContext = { focus, flocks, shiftZ: 0 };

  /** Gives each nearby place a slot from the pool, keeping the ones already shown where they are. */
  function assign(slots, places, keyOf, place) {
    const keys = new Set(places.map(keyOf));
    for (const s of slots) if (s.key !== null && !keys.has(s.key)) { s.key = null; s.item.group.visible = false; }
    for (const p of places) {
      const key = keyOf(p);
      if (slots.some((s) => s.key === key)) continue;
      const free = slots.find((s) => s.key === null);
      if (!free) break;
      free.key = key;
      place(free, p);
      free.item.group.visible = true;
      since = 9;
    }
  }

  function placeAll(planeZ) {
    const z0 = planeZ - RANGE_BEHIND, z1 = planeZ + RANGE_AHEAD;
    const near = (list) => list.sort((a, b) => Math.abs(a.z - planeZ) - Math.abs(b.z - planeZ));
    assign(villages, near(fjord.villagesIn(z0, z1)).slice(0, villages.length), (v) => v.key, (s, v) => {
      s.at.set(v.x, 0, v.z);
      s.item.group.rotation.set(0, v.yaw, 0);
    });
    assign(farms, near(fjord.farmsIn(z0, z1)).slice(0, farms.length), (f) => Math.round(f.z), (s, f) => {
      const P = surface.profile(f.side, f.z);
      const middle = (P.off[6] + P.off[7]) / 2;
      const m = clamp((fjord.shoreX(f.side, f.z + 60) - fjord.shoreX(f.side, f.z - 60)) / 120, -0.4, 0.4);
      s.at.set(P.shore + f.side * middle, P.h[6] + 0.06, f.z);
      s.item.group.rotation.set(0, Math.atan2(-f.side, f.side * m), 0);
    });
    // A boat belongs to its crossing from far ahead until far behind (what is behind counts as farther off).
    const rank = (e) => (e.z >= planeZ ? e.z - planeZ : (planeZ - e.z) * 2);
    assign(ferries, fjord.ferriesIn(z0, z1).sort((a, b) => rank(a) - rank(b)).slice(0, ferries.length), (e) => Math.round(e.z), (s, e) => {
      const [l, r] = fjord.channel(e.z);
      const from = l + 52, to = r - 52;
      const run = Math.max(60, to - from) / FERRY_SPEED;
      // Timed so the first one is already out in the middle when the plane first comes by.
      s.route = { z: e.z, from, to, run, offset: run * 0.42 + rand(Math.round(e.z), 1, 2, 5) * 8, heading: 0, ease: 0 };
      s.at.set(from, 0, e.z);
    });
    settle();
  }

  function settle() {
    for (const s of places) if (s.key !== null) s.item.group.position.set(s.at.x, s.at.y, s.at.z - originZ);
  }

  /**
   * Draws what is placed, up to the far end of the placing range. (The haze does not hide a village or a ferry
   * at 4 km: they would pop into the picture there.)
   */
  function showNear(planeZ) {
    for (const s of everything) {
      if (s.key === null) continue;
      const ahead = s.at.z - planeZ;
      s.item.group.visible = ahead < RANGE_AHEAD && ahead > -2400;
    }
  }

  /** Where each ferry is: shuttling from one shore to the other, resting briefly at each. */
  function sailFerry(s, time, dt) {
    const route = s.route;
    const { from, to, run } = route;
    const dwell = 22;
    const cycle = 2 * (run + dwell);
    const t = (((time + route.offset) % cycle) + cycle) % cycle;
    let u, dir, moving;
    if (t < run) { u = t / run; dir = 1; moving = 1; } else if (t < run + dwell) { u = 1; dir = 1; moving = 0; } else if (t < 2 * run + dwell) { u = 1 - (t - run - dwell) / run; dir = -1; moving = 1; } else { u = 0; dir = -1; moving = 0; }
    const ease = moving ? smoothstep(0, 0.08, u) * smoothstep(1, 0.92, u) : 0;
    // A slight curve down the fjord on the way over.
    const z = route.z + Math.sin(u * Math.PI) * 70;
    const x = from + (to - from) * u;
    const heading = Math.atan2(dir * (to - from), dir * Math.cos(u * Math.PI) * Math.PI * 70);
    const group = s.item.group;
    group.position.set(x, 0, z - originZ);
    group.rotation.set(0, heading, 0);
    s.at.set(x, 0, z);
    route.heading = heading;
    route.ease = ease;
    if (group.visible) s.item.update?.(dt, time, FERRY_SPEED * (0.2 + 0.8 * ease));
  }

  /** The water draws one wake: that of the nearest ferry in sight, one ahead before one behind. */
  function pickWake(planeZ) {
    let best = Infinity;
    nearFerry = null;
    for (const s of ferries) {
      if (s.key === null || !s.item.group.visible) continue;
      const ahead = s.at.z - planeZ;
      const d = ahead >= 0 ? ahead : -ahead * 3;
      if (d < best) { best = d; nearFerry = s; }
    }
    // (With none in sight, put well out of the world: the water and the post pass treat this spot as hers.)
    if (!nearFerry) { wake.strength = 0; wake.x = 0; wake.z = -1e6; return; }
    const { heading, ease } = nearFerry.route;
    wake.x = nearFerry.at.x; wake.z = nearFerry.at.z - originZ; wake.dx = Math.sin(heading); wake.dz = Math.cos(heading);
    wake.strength = ease;               // none while she lies at the quay
  }

  /** Sun or cliff shadow, per place. */
  function lightPlaces(sunTan) {
    for (const s of everything) {
      if (!s.item.group.visible) continue;
      s.horizon ??= {};
      if (s.horizon.key !== s.key || s.route) {       // a ferry moves: measured again each time
        s.horizon.key = s.key;
        s.horizon.value = surface.horizonTan(s.at.x, s.at.y + 12, s.at.z, sun[0], sun[1], 4);
      }
      s.item.group.userData.sunVisibility = smoothstep(s.horizon.value - 0.008, s.horizon.value + 0.016, sunTan);
    }
  }

  function placeFlocks(planeZ) {
    flocks.length = 0;
    const step = 620;
    const first = Math.floor((planeZ - 400) / step);
    for (let k = first; k < first + 5; k++) {
      const z = (k + 0.3 + rand(k, 3, 1, 9) * 0.4) * step;
      const side = rand(k, 5, 2, 9) < 0.5 ? -1 : 1;
      const [l, r] = fjord.channel(z);
      // Far enough out that a circling flock never flies into the wall.
      const out = Math.min((r - l) / 2, 62 + rand(k, 7, 3, 9) * 60);
      const x = side < 0 ? l + out : r - out;
      flocks.push({ x, y: 14 + rand(k, 9, 4, 9) ** 2 * 110, z: z - originZ, radius: 24 });
    }
    // One loose party over the water near the ferry, as gulls do (one within earshot of the plane's flight).
    const f = nearFerry;
    if (f && Math.abs(f.at.z - planeZ) < 6500) flocks.push({ x: f.at.x, y: 26, z: f.at.z - originZ, radius: 26 });
  }

  return {
    wake,
    setOrigin(z) {
      shift += z - originZ;
      originZ = z;
      settle();
      placedAt = -1e9;
    },
    update(dt, time, planeZ, planePosition) {
      const replace = Math.abs(planeZ - placedAt) > 150;
      if (replace) {
        placedAt = planeZ;
        placeAll(planeZ);
      }
      showNear(planeZ);
      for (const s of ferries) if (s.key !== null) sailFerry(s, time, dt);
      pickWake(planeZ);
      if (replace) placeFlocks(planeZ);
      since += dt;
      if (since > 0.4) {
        since = 0;
        const sunTan = atmosphere.uniforms.sunTan.value;
        lightPlaces(sunTan);
        const hz = surface.horizonTan(planePosition.x, 60, planeZ + 200, sun[0], sun[1], 4);
        birds.group.userData.sunVisibility = smoothstep(hz - 0.008, hz + 0.016, sunTan);
      }
      for (const s of places) if (s.item.group.visible) s.item.update?.(dt, time);
      focus.copy(planePosition);
      birdContext.shiftZ = shift;
      birds.update(dt, time, birdContext);
      shift = 0;
    },
    /**
     * Loading only. `true` makes every pooled model drawn, wherever it stands, for the next render, so that its
     * buffers and its shadow and mirror shaders are made behind the loading screen and not on the frame it first
     * comes into sight. `false` puts everything back.
     */
    warm(on) {
      if (!on) {
        for (const [object, property, value] of warmed) object[property] = value;
        warmed.length = 0;
        return;
      }
      for (const { item } of everything) {
        warmed.push([item.group, 'visible', item.group.visible]);
        item.group.visible = true;
        item.group.traverse((o) => { warmed.push([o, 'frustumCulled', o.frustumCulled]); o.frustumCulled = false; });
      }
    },
    gulls: () => birds.positions(),
  };
}
