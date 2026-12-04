// Wires the world together: renderer and post, sky and sun, the streamed fjord, water, waterfalls, far
// ranges, the seaplane, the places along the shore, the cameras, sound, the loading screen and the capture
// hook the screenshot tools drive.
//
// URL:  ?director=1  start in director mode      ?cam=skim    start on a camera
//       ?hud=0       never show text             ?time=0.5    start at this hour (0 first light .. 1 morning)
//       ?dayspeed=N  seconds from first light to bright morning (0 holds the hour)
//       ?z=2000      start this far down the fjord
//       ?perf=1      record GPU frame times (window.__perf)
import * as THREE from 'three/webgpu';
import { createRenderer, fitToWindow } from './lib/renderer.js';
import { createNoiseTextures } from './lib/noise-textures.js';
import { createAtmosphere } from './lib/atmosphere.js';
import { createLighting } from './lib/lighting.js';
import { createTimeOfDay } from './lib/timeofday.js';
import { createLoader } from './lib/loader.js';
import { g, LAYER } from './lib/globals.js';
import { SEED, SUN_AZIMUTH, FJORD_DAY, DAY_START, DAY_SECONDS, GRADE, TITLE } from './world.js';
import { createFjord } from './fjord/path.js';
import { createSurface } from './fjord/surface.js';
import { createRockMaterial } from './fjord/rock-material.js';
import { createForest } from './fjord/forest.js';
import { createWaterfalls } from './fjord/waterfalls.js';
import { createStream } from './fjord/stream.js';
import { createWater, fieldShift, MAX_FOAM } from './fjord/water.js';
import { createFarRidges } from './fjord/far-ridges.js';
import { createDroplets } from './fjord/droplets.js';
import { createClouds } from './fjord/clouds.js';
import { createFjordPost, createMistState } from './fjord/post.js';
import { FIELD_SPAN } from './fjord/field-layout.js';
import { createFlight } from './flight.js';
import { createCameraDirector, SHOTS } from './cameras.js';
import { createSeaplane } from './plane.js';
import { createLife } from './life.js';
import { createAudio } from './audio.js';
import { createFilm } from './capture/film.js';
import { smoothstep } from './fjord/noise.js';

const params = new URLSearchParams(location.search);
const HUD = params.get('hud') !== '0';
const ORIGIN_STEP = 4096;

/** The still each camera is judged by: where along the fjord, how far into the shot, and at what hour. */
const STILLS = {
  chase: { z: 150, at: 2.4, hour: 0.42, seed: 5 },
  skim: { z: 1190, at: 3.0, hour: 0.43, seed: 9 },
  wide: { z: 1800, at: 3.6, hour: 0.56, seed: 3 },
  cockpit: { z: 3480, at: 1.8, hour: 0.52, seed: 4 },
  spray: { z: 770, at: 3.0, hour: 0.62, seed: 8 },
};

const loader = createLoader({
  stages: { light: ['Finding the sun', 500], land: ['Raising the fjord walls', 1600], life: ['Moored the ferry, painted the plane', 900], shaders: ['Waiting for first light', 3000] },
  done: TITLE,
});
let readyResolve, readyReject;
const ready = new Promise((resolve, reject) => { readyResolve = resolve; readyReject = reject; });
window.__worldTaste = { ready, cameras: [] };

const nextFrame = () => new Promise((resolve) => {
  const timer = setTimeout(resolve, 100);
  requestAnimationFrame(() => { clearTimeout(timer); resolve(); });
});

const RELOADED_KEY = 'fjord-flight:gpu-reload';
/**
 * The GPU device is gone (a driver reset, sleep, a GPU switch). Everything is made in code, so loading again is
 * the clean way back: `where` adds the place and mode to the address. At most once a minute, never in a loop.
 */
function reloadAfterDeviceLoss(where) {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_KEY) || 0) > 60000) {
      sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
      const url = new URL(location.href);
      for (const [key, value] of Object.entries(where)) url.searchParams.set(key, value);
      location.replace(url);
      return;
    }
  } catch {}          // without storage a loop cannot be told from a one-off, so ask instead
  showFailure(new Error('The graphics device was lost. Reload the page to fly on.'), 'The picture stopped', '');
}

async function boot() {
  const started = performance.now();
  await loader.stage('light');
  const renderer = await createRenderer({ trackTimestamp: params.has('perf') });
  renderer.highPrecision = true;        // near geometry stays steady far down the fjord
  // On its own three.js only logs a lost device and stops drawing: a frozen picture and no word why.
  const stopDrawing = renderer.onDeviceLost;
  let whereNow = () => ({});
  renderer.onDeviceLost = (info) => {
    stopDrawing.call(renderer, info);
    renderer.setAnimationLoop(null);
    reloadAfterDeviceLoss(whereNow());
  };
  const canvas = renderer.domElement;
  document.body.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.6, 20000);
  camera.layers.enable(LAYER.NO_REFLECT);

  const textures = createNoiseTextures();
  // The sky light is soft: a small environment map is enough, and cheap enough to re-filter on a cut.
  const atmosphere = createAtmosphere({ renderer, scene, textures, sunAzimuth: SUN_AZIMUTH, haze: 90, envSize: 128 });
  const lighting = createLighting({ scene, camera, renderer, atmosphere, splits: [26, 170], margin: 220 });
  const daySeconds = params.has('dayspeed') ? Number(params.get('dayspeed')) : DAY_SECONDS;
  const fixedHour = params.has('time') ? Number(params.get('time')) : null;
  const tod = createTimeOfDay({ keys: FJORD_DAY, start: fixedHour ?? DAY_START, duration: fixedHour === null ? daySeconds : 0 });
  atmosphere.apply(tod.params);
  lighting.apply(tod.params);

  await loader.stage('land');
  const clock = g(0);
  const mist = createMistState();
  const fjord = createFjord(SEED);
  const surface = createSurface(fjord);
  const sunFlat = [Math.sin(SUN_AZIMUTH), Math.cos(SUN_AZIMUTH)];
  const land = new THREE.Group();
  scene.add(land);
  const forest = createForest({ atmosphere, textures, wind: { time: clock } });
  const waterfalls = createWaterfalls({ textures, atmosphere, clock });
  scene.add(waterfalls.puffs);
  const droplets = createDroplets({ atmosphere, clock });
  const rock = createRockMaterial({ textures, atmosphere });
  const stream = createStream({ seed: SEED, sun: sunFlat, root: land, rock, forest, waterfalls });
  const water = createWater({ textures, atmosphere, fieldTexture: stream.fieldTexture, scene, camera, clock, mist });
  scene.add(water.mesh);
  const farRidges = createFarRidges({ atmosphere, sunAzimuth: SUN_AZIMUTH });
  scene.add(farRidges.group);

  const startZ = Number(params.get('z') || 0);
  let originZ = Math.round(startZ / ORIGIN_STEP) * ORIGIN_STEP;
  stream.setOrigin(originZ);
  fieldShift.value = ((originZ % FIELD_SPAN) + FIELD_SPAN) % FIELD_SPAN;
  // The whole streamed window before the first frame, so every shape and shader exists before the film starts.
  for (let i = 0; i < 1500 && stream.progress(startZ, 8200) < 1; i++) {
    stream.update(startZ, 8, 64);
    await nextFrame();
  }

  await loader.stage('life');
  const plane = createSeaplane({ atmosphere, textures });
  scene.add(plane.group);
  const life = createLife({ scene, fjord, surface, atmosphere, sun: sunFlat });
  const flight = createFlight({ fjord, startZ });
  const post = createFjordPost({ renderer, scene, camera, atmosphere, textures, fieldTexture: stream.fieldTexture, mist, clock, grade: GRADE });
  const clouds = createClouds({ mist, flight, fjord, surface, droplets, post, camera, sunFlat });
  fitToWindow(renderer, camera, () => lighting.cameraChanged());
  const audio = createAudio();
  audio.prepare?.();

  let cutPending = true;
  let envHour = -1;
  let spraysAge = 9, falls = [];
  const perf = params.has('perf') ? { frames: [], gpu: [], marks: [], pending: false } : null;
  const mark = (what) => perf?.marks.push({ f: perf.frames.length, what });
  let cuts = 0;
  const cameras = createCameraDirector({
    camera, flight, fjord, surface, plane, element: canvas, sunAzimuth: SUN_AZIMUTH,
    onCut: (name) => {
      cutPending = true;
      spraysAge = 9;
      cuts++;
      mark(`cut:${name}`);
    },
  });
  cameras.setOrigin(originZ);
  life.setOrigin(originZ);
  flight.jumpTo(startZ, originZ);
  whereNow = () => ({ z: Math.round(flight.state.z), ...(cameras.director ? { director: 1 } : {}) });

  /** Moves the floating origin when the plane has flown far from it. */
  function rebaseIfNeeded() {
    const wanted = Math.round(flight.state.z / ORIGIN_STEP) * ORIGIN_STEP;
    if (Math.abs(flight.state.z - originZ) < ORIGIN_STEP * 0.75) return false;
    const delta = wanted - originZ;
    originZ = wanted;
    fieldShift.value = ((originZ % FIELD_SPAN) + FIELD_SPAN) % FIELD_SPAN;
    stream.setOrigin(originZ);
    flight.rebase(originZ);
    waterfalls.shift(delta);
    life.setOrigin(originZ);
    cameras.setOrigin(originZ);
    spraysAge = 9;
    return true;
  }

  /** The nearest great falls get volumetric spray; the nearest feet get foam, billows and a voice. */
  let basesVersion = -1, basesZ = -1e9;
  function updateFalls(force) {
    const planeZ = flight.state.z;
    if (force || stream.version !== basesVersion || Math.abs(planeZ - basesZ) > 240) {
      basesVersion = stream.version;
      basesZ = planeZ;
      falls = stream.fallBases();
      waterfalls.setBases(falls, planeZ, originZ);
    }
    const byDistance = (z) => falls.slice().sort((a, b) => Math.abs(a.z - z) - Math.abs(b.z - z));
    const viewZ = camera.position.z + originZ;
    clouds.place(planeZ, byDistance(planeZ).filter((f) => f.hero && Math.abs(f.z - planeZ) < 2200).slice(0, 3), originZ, cameras.name, tod.params);
    // Falls that end among the trees leave the water alone.
    water.setFoam(byDistance(viewZ + 250).filter((f) => f.foot !== 0).slice(0, MAX_FOAM).map((f) => ({
      x: f.x - f.side * (f.hero ? 8 : 3), z: f.z - originZ, radius: f.hero ? 22 : 5 + f.width * 1.2, strength: f.hero ? 1 : 0.65,
    })));
  }

  const audioFalls = [];
  const voices = Array.from({ length: 4 }, () => ({ position: new THREE.Vector3(), strength: 0 }));
  const right = new THREE.Vector3();
  /** What the sound engine hears this frame: the same for the live sound and the film's soundtrack. */
  function soundFrame() {
    audioFalls.length = 0;
    const p = flight.state.position;
    const cz = camera.position.z + originZ;
    // The four nearest voices, picked without sorting or allocating.
    for (const voice of voices) voice.near = 1e9;
    for (const f of falls) {
      const d = Math.abs(f.z - cz);
      let slot = 0;
      for (let i = 1; i < 4; i++) if (voices[i].near > voices[slot].near) slot = i;
      if (d >= voices[slot].near) continue;
      voices[slot].near = d;
      // The voice sits on the part of the fall nearest the camera, anywhere between its foot and its lip.
      voices[slot].position.set(f.x, Math.max(6, Math.min(camera.position.y, f.lip * 0.7)), f.z - originZ);
      // (One that ends in the trees above the water is heard more faintly.)
      voices[slot].strength = (f.hero ? 1 : 0.35 + Math.min(0.3, f.width * 0.05)) * (f.foot === 0 ? 0.6 : 1);
    }
    for (const voice of voices) if (voice.near < 1e9) audioFalls.push(voice);
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    return {
      view: cameras.name,
      camera: { position: camera.position, right },
      plane: { position: p, velocity: flight.state.velocity, throttle: flight.throttle },
      waterfalls: audioFalls,
      gulls: life.gulls(),
      cut: cutPending,
    };
  }
  function updateAudio(dt) {
    if (audio.running) audio.update(dt, soundFrame());
  }

  const planeState = { time: 0, throttle: 0, bank: 0, pitch: 0, yawRate: 0, sunVisibility: 1, lamps: 0 };
  let simTime = 0, sunVisible = 1;
  function step(dt) {
    simTime += dt;
    clock.value = simTime;
    tod.update(dt);
    atmosphere.apply(tod.params);
    lighting.apply(tod.params);
    renderer.toneMappingExposure = tod.params.exposure;

    flight.update(dt, originZ);
    cameras.update(dt);
    if (rebaseIfNeeded()) cameras.apply(0);

    const f = flight.state;
    const hz = surface.horizonTan(f.world.x, f.world.y, f.world.z, sunFlat[0], sunFlat[1], 4);
    const want = smoothstep(hz - 0.006, hz + 0.014, atmosphere.uniforms.sunTan.value);
    sunVisible = cutPending ? want : sunVisible + (want - sunVisible) * (1 - Math.exp(-dt * 5));
    plane.group.position.copy(f.position);
    plane.group.quaternion.copy(f.quaternion);
    Object.assign(planeState, { time: simTime, throttle: flight.throttle, bank: f.bank, pitch: f.pitch, yawRate: f.yawRate, sunVisibility: sunVisible, lamps: tod.params.lamps });
    plane.update(dt, planeState);

    water.follow(camera);
    farRidges.follow(camera);
    life.update(dt, simTime, f.z, f.position);
    // The ferry's wake is drawn by the water.
    const wake = life.wake;
    water.wake.pos.value.set(wake.x, wake.z);
    water.wake.dir.value.set(wake.dx, wake.dz);
    water.wake.strength.value = wake.strength;
    spraysAge += dt;
    if (spraysAge > 0.25) { spraysAge = 0; updateFalls(cutPending); }
    clouds.frame(dt, { originZ, shot: cameras.name, cut: cutPending, planeZ: f.z, params: tod.params });

    // The sky light is re-filtered only on a cut (where nobody can see it cost a frame) or after a long drift.
    const drift = Math.abs(tod.params.t - envHour);
    const refresh = (cutPending && drift > 0.006) || drift > 0.035 || envHour < 0;
    if (refresh) { envHour = tod.params.t; mark('sky-light'); }
    atmosphere.update(dt, { t: envHour }, refresh);
  }

  const render = () => { lighting.beforeRender(); post.render(clouds.active); };

  // ------------------------------------------------------------ warm every pipeline before the first frame shows
  await loader.stage('shaders');
  const first = SHOTS.includes(params.get('cam')) ? params.get('cam') : 'chase';
  for (const name of [...SHOTS.filter((n) => n !== first), first]) {
    flight.jumpTo(startZ, originZ);
    cameras.select(name, { manual: true });
    step(1 / 60);
    stream.update(flight.state.z, 8, 64);
    lighting.cameraChanged();
    life.warm(true);          // every pooled house, farm and boat drawn once, wherever it stands
    render();
    life.warm(false);
    await nextFrame();
    cutPending = false;
  }
  flight.jumpTo(startZ, originZ);
  simTime = 0;
  if (fixedHour === null) tod.set(DAY_START);
  cameras.select(first, { manual: true });
  step(1 / 60);

  // ------------------------------------------------------------ the live loop
  const state = { timeScale: 1 };
  let last = null, frozen = false, sinceChunk = 0;
  function loop(now) {
    const raw = last === null ? 1 / 60 : (now - last) / 1000;
    last = now;
    const dt = Math.min(raw, 1 / 20) * state.timeScale;
    const t0 = perf ? performance.now() : 0;
    if (!frozen) step(dt);
    const t1 = perf ? performance.now() : 0;
    // At most one chunk goes on screen every third frame: uploads never pile up on one frame. New tree shapes come
    // two a frame, except on a cut, where they all arrive at once so none pops in during the new shot.
    sinceChunk++;
    const shown = stream.update(flight.state.z, sinceChunk >= 3 ? 1 : 0, cutPending ? 64 : 2);
    if (shown) { sinceChunk = 0; mark('chunk'); }
    const t2 = perf ? performance.now() : 0;
    if (cutPending) lighting.cameraChanged();
    render();
    const t3 = perf ? performance.now() : 0;
    updateAudio(dt);
    cutPending = false;
    if (perf) {
      const t4 = performance.now();
      if (t4 - t0 > 12) mark(`slow js: step ${(t1 - t0).toFixed(1)} stream ${(t2 - t1).toFixed(1)} render ${(t3 - t2).toFixed(1)} audio ${(t4 - t3).toFixed(1)}`);
      perf.frames.push(raw * 1000);
      if (!perf.pending) {
        perf.pending = true;
        Promise.all([renderer.resolveTimestampsAsync('render'), renderer.resolveTimestampsAsync('compute')]).then(([ms]) => {
          if (ms !== undefined) perf.gpu.push(ms);
          perf.pending = false;
        }, () => { perf.pending = false; });
      }
    }
  }
  if (perf) window.__perf = perf;

  /**
   * Stands the world at one moment of one shot: `at` seconds after its cut, the plane starting at `z`, at `hour`,
   * with the camera's choices seeded by `seed`. The stills are posed this way, and so is every take of the film
   * (which also holds the shot: no cut and no replay until the next take).
   */
  async function poseShot(name, { z, at, hour, seed }, { hold = false } = {}) {
    tod.set(hour);
    atmosphere.apply(tod.params);
    envHour = -1;
    for (let i = 0; i < 600 && stream.progress(z, 3000) < 1; i++) { stream.update(z, 8, 64); await nextFrame(); }
    simTime = 20;
    flight.state.time = 20;
    flight.state.speed = flight.state.target = 47;
    flight.jumpTo(z, originZ);
    cameras.reseed(seed);
    cameras.select(name, { manual: true, hold });
    rebaseIfNeeded();
    const duration = tod.duration;
    tod.duration = 0;
    for (let t = 0; t < at; t += 1 / 60) step(1 / 60);
    tod.duration = duration;
    // Let the stream catch up where the shot ended, then let reflections and sky light settle.
    for (let i = 0; i < 600 && stream.progress(flight.state.z, 8200) < 1; i++) { stream.update(flight.state.z, 8, 64); await nextFrame(); }
    envHour = -1;
    cutPending = true;
    step(0);
    updateFalls(true);
    lighting.cameraChanged();
  }

  /** One frame of the film: the live loop's frame, stepped by exactly `dt`, its shaders on the film's clock. */
  function filmFrame(dt) {
    step(dt);
    const frame = renderer._nodes.nodeFrame;
    frame.time = simTime;
    frame.deltaTime = dt;
    if (cutPending) lighting.cameraChanged();
    render();
    const heard = soundFrame();
    const record = {
      dt, shot: cameras.name, cuts, hour: tod.t,
      world: [camera.position.x, camera.position.y, camera.position.z + originZ],
      camera: heard.camera.position.toArray(), right: heard.camera.right.toArray(),
      plane: { position: heard.plane.position.toArray(), velocity: heard.plane.velocity.toArray(), throttle: heard.plane.throttle },
      waterfalls: heard.waterfalls.map((w) => ({ position: w.position.toArray(), strength: w.strength })),
      gulls: heard.gulls.map(({ x, y, z }) => ({ x, y, z })),
    };
    cutPending = false;
    return record;
  }
  window.__worldTaste.film = createFilm({
    renderer, post, stream, flight, live: loop, advance: filmFrame,
    compose: async (take) => {
      await poseShot(take.camera, { z: take.z, at: take.from, hour: take.hour, seed: take.seed }, { hold: true });
      return { shot: cameras.name, z: flight.state.z, cuts };
    },
  });

  // ------------------------------------------------------------ sound starts with the first key or click
  const startSound = () => { if (!params.has('mute')) audio.start(); };
  addEventListener('keydown', startSound);
  addEventListener('pointerdown', startSound);

  // ------------------------------------------------------------ one quiet line of keys, never while filming
  const hud = document.getElementById('hud');
  let hudTimer = 0;
  function showHud(ms) {
    if (!HUD || !hud || cameras.director) return;
    hud.classList.add('show');
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => hud.classList.remove('show'), ms);
  }
  cameras.onChange(() => { if (cameras.director) hud?.classList.remove('show'); else showHud(2600); });

  // ------------------------------------------------------------ capture hook (tools/capture.mjs)
  Object.assign(window.__worldTaste, {
    cameras: SHOTS,
    /** Poses the camera's still: the same moment every run. { live: true } keeps it moving; { at } picks another
     *  moment of the same shot (seconds after its cut). */
    async setCamera(name, { live = false, ...place } = {}) {
      // `at`, `z`, `hour` and `seed` move a still elsewhere along the fjord or the shot.
      const still = { ...STILLS[name] };
      for (const [key, value] of Object.entries(place)) if (value !== null && value !== undefined) still[key] = value;
      frozen = true;
      await poseShot(name, { ...still, hour: fixedHour ?? still.hour });
      for (let i = 0; i < 4; i++) await nextFrame();
      if (live) frozen = false;
    },
    setTimeScale(s) { state.timeScale = s; frozen = s === 0; },
    setTime(t) { tod.set(t); envHour = -1; },
    stats: () => ({ drawCalls: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles }),
    director: (on) => cameras.setDirector(on),
    state: () => ({ z: flight.state.z, shot: cameras.name, cuts, director: cameras.director, hour: tod.t, originZ, streaming: stream.busy, progress: stream.progress(flight.state.z) }),
    loadTimes: loader.times,
    scene, camera, renderer, tod, flight, cameraDirector: cameras, stream, fjord,
  });

  // Run the live loop behind the loading screen until the GPU has built and drawn everything once, so the
  // first frames anyone sees (or records) are already smooth; then start the film from the top.
  renderer.setAnimationLoop(loop);
  for (let i = 0; i < 40; i++) await nextFrame();
  await renderer.backend.device.queue.onSubmittedWorkDone();
  await loader.arrive();
  simTime = 0;
  flight.state.time = 0;
  flight.jumpTo(startZ, originZ);
  if (fixedHour === null) tod.set(DAY_START);
  cameras.reseed(11);
  cameras.select(first, { manual: true });
  await nextFrame();
  canvas.classList.add('shown');
  loader.reveal();
  if (params.get('director') === '1') cameras.setDirector(true);
  else setTimeout(() => showHud(6000), 2200);
  console.log(`[world] ready in ${Math.round(performance.now() - started)} ms`);
  readyResolve({ ms: Math.round(performance.now() - started) });
}

function showFailure(error, title = 'This fjord needs WebGPU', advice = ' Use a current Chrome or Edge with hardware acceleration on.') {
  console.error(error);
  const box = document.createElement('div');
  box.id = 'failure';
  box.innerHTML = '<h1></h1><p></p>';
  box.querySelector('h1').textContent = title;
  box.querySelector('p').textContent = `${error.message}${advice}`;
  document.body.appendChild(box);
}

boot().catch((error) => { loader.remove(); readyReject(error); showFailure(error); });
