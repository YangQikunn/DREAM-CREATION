// The red seaplane, LN-FJD: a Beaver-style high-wing floatplane built entirely in code.
// Model space: metres, +Z nose, +Y up, -X the starboard (right) wing; the pilot sits on +X.
// Origin at the centre of gravity, 1.2 m above the fuselage belly; float keels at y = -2.4.
import * as THREE from 'three/webgpu';
import { V, clamp, smooth, Bins } from './plane/geom.js';
import { getMaterials, U } from './plane/materials.js';
import { buildFuselage, bakeCabinAO, THRUST_Y } from './plane/fuselage.js';
import { buildWings } from './plane/wings.js';
import { buildFloats } from './plane/floats.js';
import { buildPropeller } from './plane/prop.js';
import { buildCockpit, YOKE_PIVOT } from './plane/cockpit.js';
import { buildPilot, HEAD_PIVOT } from './plane/pilot.js';
import { GAUGES, HORIZON_CELL, cellRect, ATLAS } from './plane/canvas.js';

/**
 * Over the pilot's right shoulder. Vertical fov in degrees; use a camera near plane of 0.1 m or less. The eye sits
 * well to starboard of the centre post, so the post stands left of the view ahead and the sunrise and the far end
 * of the fjord share the clear starboard pane.
 */
export const COCKPIT = {
  eye: V(-0.28, 0.52, -0.355),
  lookAt: V(-0.05, 0.278, 1.105),
  fov: 52,
};

// The ghost blades as the seat sees them: how fast they seem to go round (radians a second), and where they start.
const SEAT_TURN = (150 * Math.PI) / 180, SEAT_TURN_FROM = (31 * Math.PI) / 180;

// Dials read through a needle each: [gauge, length as a share of the radius, width scale].
const NEEDLES = [
  ['asi', 0.8, 1], ['alt', 0.8, 0.9], ['alt', 0.52, 1.7], ['vsi', 0.8, 1], ['tach', 0.8, 1], ['map', 0.8, 1],
  ['cht', 0.78, 0.9], ['oilT', 0.78, 0.9], ['oilP', 0.78, 0.9], ['carb', 0.76, 0.8], ['fuel', 0.76, 0.9],
  ['amps', 0.76, 0.9], ['clock', 0.5, 1.6], ['clock', 0.74, 1],
];

export function createSeaplane({ atmosphere, textures }) {
  const mats = getMaterials({ atmosphere, textures });
  const bins = new Bins();   // parts fixed to the airframe
  const moving = new Bins(); // parts with their own pivots

  const { samples } = buildFuselage(bins);
  buildWings(bins, moving);
  buildFloats(bins);
  const prop = buildPropeller(bins, moving);
  const cockpitParts = buildCockpit(bins, moving);
  buildPilot(bins, moving);

  // Daylight inside the cabin, baked per vertex while every part is still in model space.
  const bake = (list, opts) => { for (const g of list) bakeCabinAO(g, samples, opts); };
  bake(bins.get('softInt'), { floor: 0.24, gain: 1.15 });
  bake(bins.get('pilotSoft'), { floor: 0.22, gain: 1.15 });
  bake(bins.get('hardInt'), { floor: 0.27, gain: 1.15 });
  bake(bins.get('panel'), { floor: 0.66, gain: 1.2 });
  bake(moving.get('yoke'), { floor: 0.3, gain: 1.2 });
  bake(moving.get('handSoft'), { floor: 0.34, gain: 1.2 });
  bake(moving.get('headSkin'), { floor: 0.22, gain: 1.2 });
  bake(moving.get('headSoft'), { floor: 0.24, gain: 1.25 });
  bake(moving.get('headHard'), { floor: 0.24, gain: 1.25 });
  bake(moving.get('hair'), { floor: 0.28, gain: 1.25 });
  bake(moving.get('hairCards'), { floor: 0.28, gain: 1.25 });

  const group = new THREE.Group();
  group.name = 'seaplane';
  group.userData.sunVisibility = 1;
  const add = (mesh, parent = group) => { if (mesh) parent.add(mesh); return mesh; };

  add(bins.mesh('skin', mats.skin, { cast: true, receive: true, name: 'plane-skin' }));
  add(bins.mesh('hardExt', mats.hard, { cast: true, receive: true, name: 'plane-fittings' }));
  add(bins.mesh('thin', mats.thin, { cast: true, receive: true, name: 'plane-struts' }));
  add(bins.mesh('softInt', mats.soft, { cast: true, receive: true, name: 'plane-cabin-soft' }));
  add(bins.mesh('pilotSoft', mats.pilot, { cast: true, receive: true, name: 'plane-pilot' }));
  add(bins.mesh('hardInt', mats.hard, { cast: true, receive: true, name: 'plane-cabin-hard' }));
  add(bins.mesh('panel', mats.panel, { receive: true, name: 'plane-panel' }));
  const glass = add(bins.mesh('glass', mats.glass, { name: 'plane-glass' }));
  add(bins.mesh('nav', mats.nav, { name: 'plane-navlights' }));
  add(bins.mesh('beacon', mats.beacon, { name: 'plane-beacon' }));

  // A mesh that turns about a hinge: geometry moved so the pivot is its origin.
  const hinged = (key, pivot, material, opts) => {
    const mesh = moving.mesh(key, material, opts);
    mesh.geometry.translate(-pivot.x, -pivot.y, -pivot.z);
    mesh.position.copy(pivot);
    return mesh;
  };
  const surfaces = {};
  for (const key of ['aileronL', 'aileronR', 'elevator', 'rudder']) {
    const h = moving.hinges[key];
    surfaces[key] = { mesh: add(hinged(key, h.pivot, mats.skin, { cast: true, receive: true, name: `plane-${key}` })), axis: h.axis };
  }
  const tailLight = hinged('tailLight', moving.hinges.rudder.pivot, mats.nav, { name: 'plane-taillight' });
  tailLight.position.set(0, 0, 0);
  surfaces.rudder.mesh.add(tailLight);

  // Propeller: solid blades while it turns slowly, the blur disc at power.
  const blades = moving.mesh('blades', mats.hard, { cast: true, receive: true, name: 'plane-blades' });
  blades.position.copy(prop.hub);
  group.add(blades);
  const disc = new THREE.Mesh(prop.disc, mats.disc);
  disc.name = 'plane-propdisc';
  disc.position.copy(prop.hub);
  group.add(disc);

  // Yoke with the hand that flies it.
  const yoke = new THREE.Group();
  yoke.position.copy(YOKE_PIVOT);
  group.add(yoke);
  for (const [key, mat, name] of [['yoke', mats.hard, 'plane-yoke'], ['handSoft', mats.pilot, 'plane-yokehand']]) {
    const mesh = hinged(key, YOKE_PIVOT, mat, { receive: true, name });
    mesh.position.set(0, 0, 0);
    yoke.add(mesh);
  }
  const head = new THREE.Group();
  head.position.copy(HEAD_PIVOT);
  group.add(head);
  for (const [key, mat, name] of [
    ['headSkin', mats.flesh, 'plane-head'], ['headSoft', mats.pilot, 'plane-head-pads'], ['headHard', mats.pilotHard, 'plane-headset'],
    ['hair', mats.hair, 'plane-hair'], ['hairCards', mats.hairCards, 'plane-haircards'],
  ]) {
    const mesh = hinged(key, HEAD_PIVOT, mat, { cast: !key.startsWith('hair'), receive: true, name });
    mesh.position.set(0, 0, 0);
    head.add(mesh);
  }

  // Live instruments.
  const needleAO = (geo, x, y) => {
    const probe = geo.clone();
    probe.translate(x, y, cockpitParts.faceZ - 0.006);
    bakeCabinAO(probe, samples, { floor: 0.45, gain: 1.2 });
    return probe.attributes.aAO.getX(0);
  };
  cockpitParts.needle.attributes.aAO.array.fill(needleAO(cockpitParts.needle, 0.15, -0.11));
  const needles = new THREE.InstancedMesh(cockpitParts.needle, mats.hard, NEEDLES.length);
  needles.name = 'plane-needles';
  needles.frustumCulled = false;
  group.add(needles);
  const dial = (geo, key, dz) => {
    const [x, y] = GAUGES[key];
    geo.attributes.aAO.array.fill(needleAO(geo, x, y));
    const mesh = new THREE.Mesh(geo, mats.panel);
    mesh.position.set(x, y, cockpitParts.faceZ - dz);
    mesh.name = `plane-${key}-card`;
    group.add(mesh);
    return mesh;
  };
  const horizon = dial(cockpitParts.horizon, 'ai', 0.0015);
  const heading = dial(cockpitParts.heading, 'hi', 0.0015);
  const horizonUV = Float32Array.from(horizon.geometry.attributes.uv.array);
  const horizonSpan = cellRect(HORIZON_CELL).s / ATLAS.h;

  const dummy = new THREE.Object3D();
  // Each needle's place and size, worked out once.
  const layout = NEEDLES.map(([key, len, wide], i) => {
    const [x, y, r] = GAUGES[key];
    return { x, y, z: cockpitParts.faceZ - 0.0045 - (i % 3) * 0.0006, sx: wide * (r / 0.046), sy: r * len };
  });
  const readings = new Float32Array(NEEDLES.length); // dial angles in degrees, rewritten every frame
  let horizonShift = 0;
  /** Moves the needles and the two cards to the latest readings. Only worth doing while they are on screen. */
  const writeInstruments = () => {
    for (let i = 0; i < layout.length; i++) {
      const n = layout[i];
      dummy.position.set(n.x, n.y, n.z);
      dummy.rotation.set(0, 0, (readings[i] * Math.PI) / 180);
      dummy.scale.set(n.sx, n.sy, 1);
      dummy.updateMatrix();
      needles.setMatrixAt(i, dummy.matrix);
    }
    needles.instanceMatrix.needsUpdate = true;
    const uvs = horizon.geometry.attributes.uv;
    for (let i = 0; i < uvs.count; i++) uvs.setY(i, horizonUV[i * 2 + 1] + horizonShift);
    uvs.needsUpdate = true;
  };

  const live = {
    started: false, rpm: 0, propAngle: 0.6, bank: 0, pitch: 0, bankRate: 0, pitchRate: 0, alt: 0, vsi: 0, clock: 6.7 * 3600,
    at: V(), // where the aircraft was last frame
  };
  const q = new THREE.Quaternion(), qInverse = new THREE.Quaternion(), fwd = V(), world = V();
  const X_AXIS = V(1, 0, 0);

  function update(dt, state = {}) {
    const {
      time = 0, throttle = 0.7, bank = 0, pitch = 0, yawRate = 0, sunVisibility = 1,
      lamps = atmosphere.uniforms.lamps.value,
    } = state;
    const step = Math.max(dt, 1e-3);
    group.userData.sunVisibility = sunVisibility;
    group.updateWorldMatrix(true, false);
    group.getWorldPosition(world);
    const feet = Math.max(0, world.y * 3.281);
    // A camera cut may restage the aircraft (and the floating origin may move under it). No real aeroplane does
    // either, so no rate is read across such a jump: otherwise the ailerons, yoke and VSI kick after the cut.
    const jumped = !live.started
      || Math.abs(bank - live.bank) > 0.05 + step * 2 || Math.abs(pitch - live.pitch) > 0.05 + step
      || Math.abs(world.y - live.at.y) > 1.5 + step * 30 || world.distanceTo(live.at) > 6 + step * 150;
    live.at.copy(world);
    if (jumped) {
      live.bank = bank;
      live.pitch = pitch;
      live.alt = feet;
      live.bankRate = live.pitchRate = live.vsi = 0;
    }
    const ease = Math.min(1, step * 4);
    live.bankRate += (clamp((bank - live.bank) / step, -1.5, 1.5) - live.bankRate) * ease;
    live.pitchRate += (clamp((pitch - live.pitch) / step, -1, 1) - live.pitchRate) * ease;
    live.bank = bank;
    live.pitch = pitch;

    // Control surfaces: mostly following how fast the pilot is changing attitude, with small corrections.
    const aileron = clamp(live.bankRate * 0.55 + bank * 0.035, -0.28, 0.28) + 0.008 * Math.sin(time * 1.7) * Math.sin(time * 0.63);
    const elevator = clamp(live.pitchRate * 1.1 + pitch * 0.14, -0.24, 0.24) + 0.01 * Math.sin(time * 2.3) * Math.sin(time * 0.71 + 1);
    const rudder = clamp(-yawRate * 1.5, -0.3, 0.3) + 0.007 * Math.sin(time * 1.13 + 2);
    // +angle about a hinge that runs toward +X lifts the trailing edge.
    surfaces.aileronR.mesh.quaternion.setFromAxisAngle(surfaces.aileronR.axis, aileron);
    surfaces.aileronL.mesh.quaternion.setFromAxisAngle(surfaces.aileronL.axis, -aileron);
    surfaces.elevator.mesh.quaternion.setFromAxisAngle(X_AXIS, elevator);
    surfaces.rudder.mesh.rotation.y = rudder;

    const wanted = throttle <= 0.001 ? 0 : 750 + throttle * 1450;
    live.rpm = live.started ? live.rpm + (wanted - live.rpm) * Math.min(1, step * 1.6) : wanted;
    live.propAngle = (live.propAngle + (live.rpm / 60) * Math.PI * 2 * dt) % (Math.PI * 2);
    const blur = smooth(220, 700, live.rpm);
    blades.rotation.z = live.propAngle;
    blades.visible = blur < 0.62;
    disc.visible = blur > 0.01;
    U.propBlur.value = blur;
    // As a film camera sees a prop at power: the disc's pattern jumps 83 degrees every sixtieth of a second, an
    // aliased strobe against its sixty-degree spacing, so every frame shows it somewhere new. Read off the flight
    // clock, so a still of a given moment is the same picture every time. (It wraps after whole turns: no jump.)
    U.propPhase.value = (time * ((83 * 60 * Math.PI) / 180) + (27 * Math.PI) / 180) % (Math.PI * 200);
    // From the seat the strobe is played the other way a filmed prop can look: three ghost blades creeping steadily
    // round one way, 150 degrees a second (two and a half to a frame at sixty), clockwise as the pilot sees it.
    U.propTurn.value = (time * SEAT_TURN + SEAT_TURN_FROM) % (Math.PI * 2);
    U.time.value = time;

    group.getWorldQuaternion(q);
    U.sunLocal.value.copy(atmosphere.uniforms.sunDir.value).applyQuaternion(qInverse.copy(q).invert());

    // Kept modest: pushed harder, tone mapping turns a red lamp orange.
    U.navPower.value = 0.95 + lamps * 1.15;
    const beat = (time * 0.85) % 1;
    U.beacon.value = 0.2 + Math.exp(-(((beat - 0.12) / 0.04) ** 2)) * (1.7 + lamps * 1.4);

    // The pilot: keeps his head near level, scans ahead, now and then looks out of the side window.
    const phase = ((time + 5) / 14) % 1;
    const glance = smooth(0.0, 0.1, phase) * (1 - smooth(0.24, 0.38, phase));
    head.rotation.set(
      0.022 * Math.sin(time * 0.53) + 0.014 * Math.sin(time * 1.31) - glance * 0.05 + pitch * 0.12,
      0.075 * Math.sin(time * 0.37) + 0.04 * Math.sin(time * 0.91 + 1.3) + glance * 0.44,
      -bank * 0.16 + 0.012 * Math.sin(time * 0.77),
    );
    head.position.set(HEAD_PIVOT.x, HEAD_PIVOT.y + throttle * (0.0009 * Math.sin(time * 31) + 0.0006 * Math.sin(time * 47)), HEAD_PIVOT.z);

    yoke.rotation.z = clamp(aileron * 0.85, -0.16, 0.16);
    yoke.position.z = YOKE_PIVOT.z - clamp(elevator * 0.1, -0.018, 0.018);

    // Instruments.
    const climb = clamp(((feet - live.alt) / step) * 60, -2000, 2000);
    live.alt = feet;
    live.vsi += (climb - live.vsi) * Math.min(1, step * 2);
    live.clock += dt;
    const shake = 1.2 * Math.sin(time * 23) * throttle;
    const knots = 62 + throttle * 62 + Math.sin(time * 0.43) * 1.5;
    // In the order of NEEDLES.
    readings[0] = (knots / 200) * 320;
    readings[1] = ((feet % 1000) / 1000) * 360;
    readings[2] = (feet / 10000) * 360;
    readings[3] = 270 + (live.vsi / 2000) * 170;
    readings[4] = -135 + (live.rpm / 100 / 35) * 270 + shake;
    readings[5] = -135 + ((15 + throttle * 20 - 10) / 40) * 270 + shake * 0.4;
    readings[6] = -120 + ((165 + throttle * 25) / 300) * 240;
    readings[7] = -120 + (64 / 120) * 240;
    readings[8] = -120 + (79 / 150) * 240 + shake * 0.5;
    readings[9] = -110 + (34 / 60) * 220;
    readings[10] = -100 + 0.69 * 200 + shake * 0.6;
    readings[11] = -100 + (68 / 120) * 200;
    readings[12] = ((live.clock / 3600) % 12) * 30;
    readings[13] = ((live.clock / 60) % 60) * 6;
    horizonShift = clamp(pitch, -0.3, 0.3) * 0.55 * horizonSpan;
    horizon.rotation.z = -bank;
    if (needles.visible) writeInstruments();
    fwd.set(0, 0, 1).applyQuaternion(q);
    heading.rotation.z = Math.atan2(fwd.x, fwd.z);
    live.started = true;
  }

  // Cabin parts only need to cast shadows when the camera sits among them: outside, the skin's own shadow
  // is the same, and every cascade is spared some 70k triangles.
  const cabinCasters = [];
  group.traverse((o) => { if (['plane-cabin-soft', 'plane-cabin-hard', 'plane-pilot', 'plane-head', 'plane-head-pads', 'plane-headset'].includes(o.name)) cabinCasters.push(o); });

  function setView(mode) {
    const inside = mode === 'cockpit';
    U.cockpit.value = inside ? 1 : 0;
    // From the seat the disc is nearer than every fall and puff of spray, which would otherwise be drawn over it.
    disc.renderOrder = inside ? 6 : 0;
    needles.visible = horizon.visible = heading.visible = inside;
    if (inside) writeInstruments(); // never a stale frame on the cut, whatever order the host calls in
    for (const o of cabinCasters) o.castShadow = inside;
  }

  update(1 / 60, {});
  live.started = false;
  setView('external');

  let triangles = 0, meshes = 0;
  group.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    const n = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    triangles += n * (o.isInstancedMesh ? o.count : 1);
  });
  group.userData.stats = { triangles: Math.round(triangles), meshes };

  return {
    group,
    update,
    setView,
    cockpit: { eye: COCKPIT.eye.clone(), lookAt: COCKPIT.lookAt.clone(), fov: COCKPIT.fov },
    /** Where the engine is, model space: for exhaust haze, spray or audio placement. */
    engine: V(0, THRUST_Y, 2.7),
  };
}
