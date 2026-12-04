# Fjord Flight: architecture and module contracts

Single self-contained `index.html` (vite + singlefile), three.js **r187** `three/webgpu` + `three/tsl`, WebGPU
only. Everything is made in code: no image files, no model files, no audio files. Canvas-drawn textures and
generated noise are fine.

Read first: `docs/observations.md` (targets), `src/lib/README.md` (the world-taste kit), `src/world.js`
(day track, sun azimuth). Check any TSL API you are unsure of in `node_modules/three/src` (r187 differs from
older examples). Do not guess.

## Space and scale
- Metres. Y up. Water is y = 0. The fjord runs toward **+Z** (toward the sunrise). Lateral axis is X.
- The renderer uses a floating origin along Z (rebased in multiples of 4096 m, `ORIGIN_STEP` in
  `src/main.js`). Static module geometry must therefore live in small local coordinates under a Group that the
  host positions, and any world-space noise tile must divide 4096 m, or its pattern jumps at a rebase.

## Shared rendering rules (every module)
- Node materials only (`MeshStandardNodeMaterial`, `MeshPhysicalNodeMaterial`, `MeshBasicNodeMaterial`,
  TSL nodes). No `ShaderMaterial`, no GLSL.
- **Materials are module-level singletons** (created once, shared by every instance). Creating materials at
  runtime compiles pipelines and drops frames.
- Fog is applied automatically by `scene.fogNode`. Do not add your own distance fog.
- **Terrain shadow from the cliffs** arrives per object: every lit material must set
  `material.userData.horizonNode = sunVisNode` where
  `const sunVisNode = uniform(1).onObjectUpdate(({ object }) => object.userData.sunVisibility ?? object.parent?.userData.sunVisibility ?? 1);`
  Simplest: export a helper that walks up parents until it finds `userData.sunVisibility`. The lighting code
  multiplies the sun's shadow by `horizonNode` (see `src/lib/lighting.js`). The preview harness ignores it,
  which is fine.
- Albedo is physically plausible **linear** colour (`new THREE.Color(0x...)` converts from sRGB for you).
  White paint ≈ sRGB `#dcd9d0`, never `#ffffff`; dark tyres/rubber never `#000000`.
- Merge static geometry by material (`mergeGeometries` from `three/addons/utils/BufferGeometryUtils.js`),
  use vertex colours for variation. Keep draw calls low.
- `castShadow` / `receiveShadow` set deliberately.
- Deterministic: use a seeded RNG (`Rng` from `src/lib/core.js`), never `Math.random()` for geometry.
- Window glow: `atmosphere.uniforms.lamps` is 0 by day and about 1 at first light.

## Preview
`node tools/preview.mjs .work/<you>/preview.js --time 0.46` renders your module on the RTX 4060 under the
game's sunrise sky (see the header of `tools/preview.mjs` for the `setup()` contract). It exits 1 on any
shader/validation error. Read the PNGs it writes and judge them honestly against real photos
(`.work/candidates*/` holds extra real reference photos, including a Norwegian ferry and the white churches
of Undredal and Geiranger). Keep preview files under `.work/<you>/`. Do not edit files outside your own
module and your `.work/<you>/` folder.

## Module contracts

### `src/plane.js` (the star of every shot)
A small **red seaplane**: a de Havilland Beaver–style high-wing floatplane, glossy deep red with a thin
white/cream cheat line, registration `LN-FJD`.
```js
export function createSeaplane({ atmosphere, textures }) => {
  group,                      // THREE.Group, model space: +Z nose, +Y up, -X right wing (+X is the pilot's left seat)
                              // origin: centre of gravity, about 1.2 m above the fuselage belly.
                              // Real scale: span ≈ 14.6 m, length ≈ 9.3 m, floats ≈ 7 m, float keels ≈ 2.4 m below origin.
  update(dt, state),          // state = { time, throttle (0..1), bank (rad, + = right wing down), pitch (rad),
                              //           yawRate (rad/s), sunVisibility (0..1), lamps (0..1) }
                              // spins the three-blade propeller (at speed one translucent disc; from outside soft,
                              // evenly spaced sectors and a faint broken tip trace; from the seat a dark film with
                              // three soft ghost blades turning 150°/s and a warm tip band; phase from the clock),
                              // small aileron/elevator/rudder motion from bank/pitch/yawRate, subtle pilot head motion,
                              // sets group.userData.sunVisibility = state.sunVisibility
  setView(mode),              // 'external' | 'cockpit'
  cockpit: { eye: THREE.Vector3, lookAt: THREE.Vector3, fov: number },  // model-space over-the-pilot's-shoulder camera
}
```
Must hold up in these shots: chase (camera 20–40 m behind, 5–10 m above), skim (seen from below as it passes
15–25 m overhead), wide (a tiny red shape ~600 m away: the red must read), cockpit (camera ≈ 0.5–0.8 m
behind the pilot's shoulder: instrument panel with canvas-drawn gauges, yoke, windshield frame and posts,
side windows, seats, interior trim, the pilot with headset and jacket seen from behind, one hand on the yoke,
and through the windshield the cowling and the **spinning propeller**; the world must be clearly visible
through the glass), spray (close-up from behind-side in backlit mist).
Budget: ≤ 150k triangles total, ≤ 45 draw calls. (The built plane is over the triangle figure, about 176k in
27 meshes when last counted; frame times are measured on the whole game.) Position lights (red left, green
right, white tail) and a slow beacon may glow faintly.

## The fjord (`src/fjord/`)
- `path.js`: `createFjord(seed)`, the endless layout as pure functions of z: shorelines, side arms, the
  flight line, and where the falls, farms, villages and ferry crossings are. `CHUNK` is 256 m.
- `surface.js`: the walls' cross-section, rock relief and heights, shared by the workers and the host
  (cameras, villages, tests).
- `chunk-worker.js` runs `chunk-builder.js` (terrain, trees, rocks, the water's shadow and shore map).
  `falls-builder.js` (`createFallsBuilder(fjord, surface, sun)` => `{ wallUnder, gullyAt, buildFalls }`) is the
  gully each waterfall cuts and the ribbon of water laid down it, `SHAPE_STRIDE` floats of shape per vertex.
  Beside each great fall (the crag) the near mesh is cut finer into slabs, joints and ledges, `rock-material.js`
  swaps the block tile for a close-up one with water films, trees are held off it, and braided cords of water
  strike its ledges.
- `stream.js`: `createStream(...)` builds, shows and drops chunks around the plane; `fallBases()` is where each
  fall ends (`foot: 0` for one that is lost in the trees), read by the foam, spray and sound.
- `water.js`: planar mirror, wind lanes, foam (`MAX_FOAM`), the ferry's wake (`boat`) and the fog field
  (`fogField`) that `post.js` marches too, so the mirror shows the same mist.
- `waterfalls.js`: draws the ribbons, and the billows at their feet.
- `post.js`: `createMistState()`, `createFjordPost(...)`: the half-resolution march of mist, banks
  (`MAX_BANKS`) and spray volumes (`MAX_SPRAY`), the droplet overlay and the lens effects. In the spray shot it
  also draws, at full size, up to `MAX_TONGUES` torn tongues of spray in front of and behind the plane (cut on
  the depth shells in `SLICES`), with a lit rim and wet paint.
- `clouds.js`: `createClouds(...)` => `{ active, place(...), frame(dt, ...) }`: per camera, how much mist,
  where the banks, spray and tongues lie, and what that does to the lens. `droplets.js`: grains, beads and a
  few short streaks, only where there is spray.
- `far-ridges.js`: the mountains beyond the streamed fjord; they travel with the camera.

## The film (`src/capture/`, `tools/render-video.mjs`)
- `film.js` steps the live game one film frame at a time on a virtual clock, draws it at twice the delivered
  size and renders the soundtrack offline from the per-frame record with the real sound engine. `tools/film.json`
  is the shot list. Nothing here runs in normal play.
- **Anything sized in screen pixels must be multiplied by `captureScale`** (`capture/scale.js`; 1 in normal
  play), or it comes out finer in the film than on screen.

### `src/settlements.js`
```js
export function createFarm({ atmosphere, seed }) => { group, update(dt, time) }
//  local: origin at the centre of a FLAT grassy ledge at y = 0; +Z faces the fjord (the open drop).
//  Fits x ∈ [-26, 26], z ∈ [-13, 13]. A tiny red (falu) wooden farmhouse with white trim and a grey slate
//  or turf roof, a red barn/stabbur on stilts, a woodpile, a drying hay rack (hesje), a flagpole, a rail
//  fence, a few sheep, a thin chimney smoke column (soft animated puffs).

export function createVillage({ atmosphere, seed, groundAt }) => { group, update(dt, time) }
//  local: origin at the middle of the shoreline; +Z points out over the water (water surface y = 0, the
//  land is z < 0). groundAt(x, z) => terrain height in local coords (provided by the host; for the
//  preview use e.g. (x, z) => z > 0 ? -2 : Math.min(2.2, -z * 0.25) + Math.max(0, -z - 30) * 0.12).
//  Fits x ∈ [-170, 170], z ∈ [-120, 14]. 18–30 wooden houses (white, falu red, ochre; steep slate or red
//  tile roofs, windows with warm light when lamps > 0), boathouses on stilts at the water, a stone quay
//  and wooden jetties with small boats, a WHITE WOODEN CHURCH with a tall spire on a small rise near the
//  shore (the village's focal point, readable from 500 m), picket fence, a gravel road, some birches
//  (simple card or low-poly crowns) between houses.

export function createFerry({ atmosphere, seed }) => { group, update(dt, time, speed), length }
//  local: +Z bow, y = 0 waterline. A Norwegian car ferry about 55 m long: black hull with red boot top,
//  white two-deck superstructure with long window rows, wheelhouse, black/red funnel, open car deck with a
//  few cars, bow ramps, mast, nav lights, a small flag. The wake is drawn by the water shader (not here).
```
Each factory may be called several times with different seeds (the host builds variants at load).
Budget: village ≤ 120k triangles and ≤ 20 draw calls; farm ≤ 25k and ≤ 10; ferry ≤ 30k and ≤ 8.

### `src/birds.js`
```js
export function createBirds({ atmosphere, seed, count = 90 }) => {
  group,
  update(dt, time, ctx),   // ctx = { focus: THREE.Vector3 (render space), flocks: [{ x, y, z }] (render space
                           //   anchor points near cliffs/water, given by the host, may change over time),
                           //   shiftZ: number (floating-origin shift applied this frame, subtract from state) }
  positions: () => [{ x, y, z }]   // a few representative bird positions, for the audio's calls
}
```
Seabirds (herring gulls / kittiwakes): white bodies, grey upperwings, black wing tips, 1.2–1.5 m span;
one instanced draw (or two) with wing flapping done in the vertex shader (TSL), gliding with banked turns,
flapping bouts and glides, loose flocks circling near cliff faces and low over water. Never in lockstep.

### `src/audio.js`
All sound synthesised with Web Audio. No files, no libraries.
```js
export function createAudio() => {
  start(),          // call from a user gesture (key/click); safe to call repeatedly
  update(dt, ctx),  // ctx = {
                    //   view: 'chase'|'skim'|'wide'|'cockpit'|'spray',
                    //   camera: { position: THREE.Vector3, right: THREE.Vector3 },
                    //   plane: { position: THREE.Vector3, velocity: THREE.Vector3, throttle: 0..1 },
                    //   waterfalls: [{ position: THREE.Vector3, strength: 0..1 }]   // nearest few
                    //   gulls: [{ x, y, z }],
                    //   cut: boolean       // true on the frame of a camera cut (jump positions: no doppler spike)
                    // }  all positions in the same render space
  setMuted(b), get running(), dispose()
}
```
- Propeller drone: a radial-engine seaplane (firing note ~75–110 Hz plus harmonics, blade-pass beating,
  exhaust rasp, wind roar from the airframe), level and brightness by distance, **Doppler** as the plane
  passes the skim camera, muffled boomy cabin version in the cockpit view with a little vibration rattle.
- Wind: filtered noise with slow gusts; louder in chase/cockpit.
- Waterfalls: up to 4 spatial voices (broadband roar, darker with distance, panned by direction).
- Seabirds: synthesised gull calls (FM / formant "kee-yah", "kyow-kyow" series), spatialised near
  `gulls`, random timing, varied pitch.
- A long, soft fjord echo: convolver with a generated impulse response (discrete cliff slap-backs).
- A master compressor/limiter; nothing clips; everything fades in over ~2 s on start; smooth parameter
  ramps (`setTargetAtTime`), no clicks on camera cuts. CPU cost small (no per-sample JS; ScriptProcessor
  is forbidden).
