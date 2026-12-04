// Streams the endless fjord: asks the workers for wall chunks at the detail their distance from the plane
// calls for, puts at most one finished chunk on screen per frame (so nothing hitches while recording),
// swaps detail without gaps and frees what falls far behind. A worker that crashes is replaced and a chunk
// that fails is asked for again later, so one bad job can never stall the flight.
import * as THREE from 'three/webgpu';
import ChunkWorker from './chunk-worker.js?worker&inline';
import { CHUNK } from './path.js';
import { FIELD } from './field-layout.js';
import { LAYER } from '../lib/globals.js';

export const REFLECT_ONLY = 2;
const BEHIND = 3300, AHEAD = 8200;
const NEAR_TREES = [-260, 380];

export function lodFor(k, planeZ) {
  const d = (k + 0.5) * CHUNK - planeZ;
  if (d >= -620 && d <= 1180) return 0;
  if (d >= -1500 && d <= 2950) return 1;
  if (d >= -BEHIND && d <= AHEAD) return 2;
  return -1;
}

export function createStream({ seed, sun, root, rock, forest, waterfalls }) {
  const count = Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 8) - 4));
  const RESTARTS = 4;           // crashes in a row after which a worker's place is given up
  let jobId = 0, tick = 0;      // tick counts update() calls
  const jobs = new Map();

  /** Puts a fresh worker in a slot. */
  function hire(slot) {
    const w = new ChunkWorker();
    slot.w = w;
    w.postMessage({ type: 'init', seed, sun });
    w.onmessage = (e) => {
      const job = jobs.get(e.data.id);
      if (!job || slot.w !== w) return;
      jobs.delete(job.id);
      slot.job = null;
      if (e.data.error) { console.error('[chunk]', e.data.error); giveBack(job); return; }
      slot.crashes = 0;
      results.push({ entry: job.entry, result: e.data.result });
    };
    // After an uncaught error the job is never answered: without a new worker the slot stays busy for good.
    w.onerror = (e) => { e.preventDefault?.(); crashed(slot, w, e.message); };
    w.onmessageerror = () => crashed(slot, w, 'unreadable reply');
  }

  /** A failed job's chunk is asked for again, but later and later (up to every 30 s), not on the next frame. */
  function giveBack({ entry, field }) {
    entry.pending = null;
    if (field) entry.hasField = false;     // its rows of the water map were never written
    entry.fails++;
    entry.retryAt = tick + Math.min(1800, 15 * 2 ** entry.fails);
  }

  function crashed(slot, w, why) {
    if (slot.w !== w || slot.dead) return;
    console.error('[chunk worker]', why);
    w.terminate();
    if (slot.job) { jobs.delete(slot.job.id); giveBack(slot.job); slot.job = null; }
    if (slot.crashes++ < RESTARTS) hire(slot);
    else slot.dead = true;
  }

  const workers = Array.from({ length: count }, () => {
    const slot = { w: null, job: null, crashes: 0, dead: false };
    hire(slot);
    return slot;
  });

  const chunks = new Map();
  const results = [];
  let originZ = 0, version = 0, fieldDirty = false;

  // ------------------------------------------------------------ the water's shadow and shore map
  const half = new Uint16Array(FIELD.cols * FIELD.rows * 4);
  const toHalf = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < FIELD.cols * FIELD.rows; i++) {
    half[i * 4] = toHalf(0.15); half[i * 4 + 1] = toHalf(200); half[i * 4 + 2] = toHalf(0.5); half[i * 4 + 3] = toHalf(1);
  }
  const fieldTexture = new THREE.DataTexture(half, FIELD.cols, FIELD.rows, THREE.RGBAFormat, THREE.HalfFloatType);
  fieldTexture.wrapS = THREE.ClampToEdgeWrapping;
  fieldTexture.wrapT = THREE.RepeatWrapping;
  fieldTexture.magFilter = fieldTexture.minFilter = THREE.LinearFilter;
  fieldTexture.generateMipmaps = false;
  fieldTexture.needsUpdate = true;

  function writeField(field) {
    const { row0, rows, data } = field;
    for (let r = 0; r < rows; r++) {
      const row = (((row0 + r) % FIELD.rows) + FIELD.rows) % FIELD.rows;
      const dst = row * FIELD.cols * 4, src = r * FIELD.cols * 4;
      for (let i = 0; i < FIELD.cols * 4; i++) half[dst + i] = toHalf(data[src + i]);
    }
    fieldDirty = true;
  }

  // ------------------------------------------------------------ meshes
  /**
   * Frees a chunk. Each mesh is disposed first: on r187 that is what drops the renderer's render objects
   * (disposing a geometry does not), which otherwise keep every chunk ever flown past, vertex arrays and all,
   * in memory. It must also come before forest.release(), or those render objects still hear the geometry's
   * dispose and destroy the tree shapes' GPU buffers that every other chunk is drawing.
   */
  function dispose(built) {
    if (!built) return;
    root.remove(built.group);
    built.terrain.dispose();
    built.terrain.geometry.dispose();
    for (const t of built.trees) for (const m of Object.values(t.meshes)) { m.dispose(); forest.release(m); }
    if (built.falls) { built.falls.dispose(); built.falls.geometry.dispose(); }
    version++;
  }

  function build(result) {
    const group = new THREE.Group();
    group.position.z = result.k * CHUNK - originZ;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(result.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(result.normal, 3));
    geometry.setAttribute('aData', new THREE.BufferAttribute(result.data, 4));
    geometry.setAttribute('aHorizon', new THREE.BufferAttribute(result.horizon, 4));      // horizon, couloir, scree, shore
    geometry.setIndex(new THREE.BufferAttribute(result.index, 1));
    const [x0, y0, z0, x1, y1, z1] = result.bounds;
    geometry.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
    geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
    const terrain = new THREE.Mesh(geometry, rock);
    terrain.receiveShadow = true;
    terrain.castShadow = false;
    group.add(terrain);

    // One list per species (for the detailed shapes) and, last, the whole mixed forest of the chunk.
    const trees = [];
    result.trees.forEach((t, species) => {
      if (!t.count) return;
      const [a0, b0, c0, a1, b1, c1] = t.bounds;
      const sphere = new THREE.Box3(new THREE.Vector3(a0, b0, c0), new THREE.Vector3(a1, b1, c1)).getBoundingSphere(new THREE.Sphere());
      trees.push({
        species, mixed: species === result.trees.length - 1, count: t.count, sphere,
        instances: { a: new THREE.InstancedBufferAttribute(t.a, 4), b: new THREE.InstancedBufferAttribute(t.b, 4) },
        meshes: {},
      });
    });

    let falls = null, bases = [];
    if (result.falls) {
      falls = waterfalls.ribbon(result.falls);
      group.add(falls);
      bases = result.falls.bases;
    }
    return { lod: result.lod, k: result.k, side: result.side, group, terrain, trees, falls, bases, shape: null };
  }

  // Up close, detailed trees (per species) for the eye; at middle distance the mixed crowns. The water's mirror
  // always takes the simplest shape (its ripples hide the difference). Farther off one simple mesh for the eye
  // and the mirror; far off only the eye needs it; beyond sight the painted canopy does the work.
  const NEEDS = {
    near: [['near', LAYER.NO_REFLECT, false], ['far', REFLECT_ONLY, true]],
    mid: [['mid', LAYER.NO_REFLECT, true], ['far', REFLECT_ONLY, true]],
    distant: [['far', LAYER.MAIN, true]],
    far: [['far', LAYER.NO_REFLECT, true]],
    none: [],
  };
  let treeBudget = 2;

  /** Switches a chunk's tree shapes. New meshes are made a few per frame; until then the old shape stays. */
  function showTrees(built, shape) {
    if (built.shape === shape) return;
    const need = NEEDS[shape];
    for (const t of built.trees) {
      for (const [s, , mixed] of need) {
        if (t.mixed !== mixed || t.meshes[s] || (treeBudget <= 0 && built.shape !== null)) continue;
        const m = forest.mesh(t.species, s, t.instances, t.count, t.sphere);
        m.visible = false;
        t.meshes[s] = m;
        built.group.add(m);
        treeBudget--;
      }
    }
    if (built.trees.some((t) => need.some(([s, , mixed]) => t.mixed === mixed && !t.meshes[s]))) return;
    built.shape = shape;
    for (const t of built.trees) {
      for (const m of Object.values(t.meshes)) m.visible = false;
      for (const [s, layer, mixed] of need) {
        if (t.mixed !== mixed) continue;
        const m = t.meshes[s];
        m.layers.set(layer);
        m.visible = true;
      }
    }
  }

  const shapeFor = (built, planeZ) => {
    const d = (built.k + 0.5) * CHUNK - planeZ;
    if (built.lod === 0 && d > NEAR_TREES[0] && d < NEAR_TREES[1]) return 'near';
    if (built.lod < 2) return d > -950 && d < 1350 ? 'mid' : 'distant';
    return d > -2600 && d < 4300 ? 'far' : 'none';
  };

  // ------------------------------------------------------------ scheduling
  /**
   * Lower is sooner, both for building and for going on screen: a hole in view, then sharper walls beside the
   * plane, then holes out at the far end, then the swaps to coarser meshes. Within each, the nearest and finest
   * (ahead before behind). After a jump the walls beside the plane must not wait behind the far end.
   */
  function priorityOf(entry, planeZ) {
    const d = (entry.k + 0.5) * CHUNK - planeZ;
    const reach = Math.abs(d) * (d < 0 ? 1.7 : 1);
    const rank = !entry.built ? (reach < 3000 ? 0 : 2e4) : entry.want === 0 ? 1e4 : 4e4;
    return rank + entry.want * 700 + reach;
  }

  const wanted = [];
  function schedule(planeZ) {
    wanted.length = 0;
    const k0 = Math.floor((planeZ - BEHIND) / CHUNK) - 2, k1 = Math.floor((planeZ + AHEAD) / CHUNK) + 2;
    for (let k = k0; k <= k1; k++) {
      for (const side of [-1, 1]) {
        const key = k * 2 + (side > 0 ? 1 : 0);
        let want = lodFor(k, planeZ);
        let entry = chunks.get(key);
        // Hysteresis: keep a finer mesh until the chunk is clearly out of its band.
        if (entry?.built && want > entry.built.lod && lodFor(k, planeZ - 150) <= entry.built.lod) want = entry.built.lod;
        if (want < 0) continue;
        if (!entry) { entry = { key, k, side, built: null, pending: null, want, hasField: false, fails: 0, retryAt: 0 }; chunks.set(key, entry); }
        entry.want = want;
        if ((!entry.built || entry.built.lod !== want) && entry.pending === null && tick >= entry.retryAt) wanted.push([priorityOf(entry, planeZ), entry]);
      }
    }
    for (const [key, entry] of chunks) {
      if (entry.k < k0 || entry.k > k1 || (lodFor(entry.k, planeZ) < 0 && lodFor(entry.k, planeZ - 300) < 0 && lodFor(entry.k, planeZ + 300) < 0)) {
        dispose(entry.built);
        entry.built = null;
        entry.dead = true;
        chunks.delete(key);
      }
    }
    wanted.sort((a, b) => a[0] - b[0]);
    let next = 0;
    for (const slot of workers) {
      if (slot.job || slot.dead || next >= wanted.length) continue;
      const entry = wanted[next++][1];
      const id = ++jobId;
      entry.pending = entry.want;
      // Each right-wall chunk brings its rows of the water map once. The map is a ring, and a chunk that is
      // dropped and later comes back is a new entry, so its rows are written again.
      const field = entry.side > 0 && !entry.hasField;
      if (field) entry.hasField = true;
      slot.job = { id, entry, field };
      jobs.set(id, slot.job);
      slot.w.postMessage({ type: 'build', job: { id, k: entry.k, side: entry.side, lod: entry.want, field } });
    }
  }

  function apply(budget, planeZ) {
    let done = 0;
    while (results.length && done < budget) {
      let best = 0;
      for (let i = 1; i < results.length; i++) if (priorityOf(results[i].entry, planeZ) < priorityOf(results[best].entry, planeZ)) best = i;
      const { entry, result } = results.splice(best, 1)[0];
      entry.pending = null;
      // Built for a chunk that has since gone out of range: its rows of the ring may be another chunk's by now.
      if (entry.dead) continue;
      entry.fails = 0;
      if (result.field) writeField(result.field);
      // Asked for before a jump: never swap what is on screen for something coarser than is now wanted.
      if (entry.built && result.lod !== entry.want && result.lod >= entry.built.lod) continue;
      const built = build(result);
      const old = entry.built;
      entry.built = built;
      root.add(built.group);
      dispose(old);
      version++;
      done++;
    }
    return done;
  }

  return {
    fieldTexture,
    /** Once per frame. `budget`: finished chunks that may go on screen now; `meshes`: new tree meshes. Returns chunks shown. */
    update(planeZ, budget = 1, meshes = 2) {
      tick++;
      schedule(planeZ);
      treeBudget = meshes;
      const shown = apply(budget, planeZ);
      for (const entry of chunks.values()) if (entry.built) showTrees(entry.built, shapeFor(entry.built, planeZ));
      if (fieldDirty) { fieldTexture.needsUpdate = true; fieldDirty = false; }
      return shown;
    },
    /** Share of the chunks within `reach` of the plane that are on screen at the detail they need. */
    progress(planeZ, reach = 8200) {
      let need = 0, have = 0;
      const k0 = Math.floor((planeZ - Math.min(reach, BEHIND)) / CHUNK), k1 = Math.floor((planeZ + reach) / CHUNK);
      for (let k = k0; k <= k1; k++) {
        for (const side of [-1, 1]) {
          const want = lodFor(k, planeZ);
          if (want < 0) continue;
          need++;
          const e = chunks.get(k * 2 + (side > 0 ? 1 : 0));
          if (e?.built && e.built.lod <= want) have++;
        }
      }
      return need ? have / need : 1;
    },
    setOrigin(z) {
      originZ = z;
      for (const e of chunks.values()) if (e.built) e.built.group.position.z = e.k * CHUNK - originZ;
    },
    /** Waterfall feet on loaded chunks (world z). */
    fallBases() {
      const out = [];
      for (const e of chunks.values()) if (e.built) out.push(...e.built.bases);
      return out;
    },
    get version() { return version; },
    get busy() { return results.length + jobs.size; },
    dispose() { for (const s of workers) s.w.terminate(); },
  };
}
