// The water you can see as drops, and only where there is spray to hold them: clots and grains thrown up out of
// the boil where a great fall lands, drops falling in the column of it, ragged bursts of them torn along the wind
// in the sheets blown across the way, more in the tongues the seaplane flies through, and the water that streams
// off its trailing edges and floats once it is wet. Mostly grains and beads, some drawn out along their motion
// (what a camera's shutter records), no two the same size or brightness; those far from the plane's distance go
// soft and wide, as the lens would show them. One instanced draw, laid over the fog and spray at full size and
// hidden only by what is solid. Water gives light on forwards, so it is simply added: it burns against dark rock
// and against the sun, and is lost against bright spray.
import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, vec4, float, int, attribute, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, normalize,
  cross, dot, pow, max, min, mix, smoothstep, fract, floor, sin, cos, length, varying, positionGeometry, uv, step,
  screenUV, abs, uniformArray,
} from 'three/tsl';
import { g, LAYER } from '../lib/globals.js';
import { rand } from './noise.js';
import { cliffShade } from './rock-material.js';

// How many of each: grains at the fall's foot (first, so that they alone can be drawn when no spray hangs across
// the way), drops in the falling column, in the blown sheets, in the tongues about the plane, and off the plane.
const GRAINS = 4400, COLUMN = 1700, BLOWN = 3800, TONGUE = 3400, SHED = 800;
const COUNT = GRAINS + COLUMN + BLOWN + TONGUE + SHED;
const CLUMP = 26;               // ...flung and falling in bursts of about this many
const EMITTERS = 4;             // 0 the column, 1..3 the blown sheets
const TONGUES = 10;             // (as many as post.js draws)
const SHUTTER = 0.0165;         // seconds the shutter stands open

export function createDroplets({ atmosphere, clock }) {
  const u = atmosphere.uniforms;
  const cameraVelocity = g(new THREE.Vector3());
  const horizon = g(0.2);
  const wind = g(1);                                  // toward the fall's side (±x); the spray blows the other way
  const foot = g(new THREE.Vector4(0, 0, 1, 0));      // x, z, toward the open water (±1), strength
  const footHorizon = g(0.2);
  const planeAt = g(new THREE.Matrix4());             // the plane's own frame, in render space
  const planePos = g(new THREE.Vector3(0, -1000, 0));
  const shedding = g(0);
  const emitData = Array.from({ length: EMITTERS }, () => new THREE.Vector4(0, -1000, 0, 0));     // centre, strength
  const emitSize = Array.from({ length: EMITTERS }, () => new THREE.Vector4(1, 1, 1, 0));         // half sizes
  const tongueData = Array.from({ length: TONGUES }, () => new THREE.Vector4(0, -1000, 0, 0));
  const tongueSize = Array.from({ length: TONGUES }, () => new THREE.Vector4(1, 1, 1, 0));
  const emit = uniformArray(emitData), emitHalf = uniformArray(emitSize);
  const tongue = uniformArray(tongueData), tongueHalf = uniformArray(tongueSize);

  const quad = new THREE.PlaneGeometry(1, 1);
  quad.translate(0, 0.5, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(quad.index);
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setAttribute('uv', quad.getAttribute('uv'));
  // aDrop: its own draws (-1..1, 0..1, -1..1, 0..1). aBurst: its burst's place (-1..1, 0..1, -1..1) and speed.
  // aKind: 0 grain at the foot, 1 column, 2 blown, 3 tongue, 4 off the plane; and which emitter or tongue.
  const seeds = new Float32Array(COUNT * 4), bursts = new Float32Array(COUNT * 4), kinds = new Float32Array(COUNT * 2);
  const starts = [0, GRAINS, GRAINS + COLUMN, GRAINS + COLUMN + BLOWN, GRAINS + COLUMN + BLOWN + TONGUE];
  for (let i = 0; i < COUNT; i++) {
    seeds[i * 4] = rand(i, 1, 0, 91) * 2 - 1;
    seeds[i * 4 + 1] = rand(i, 2, 0, 91);
    seeds[i * 4 + 2] = rand(i, 3, 0, 91) * 2 - 1;
    seeds[i * 4 + 3] = rand(i, 4, 0, 91);
    let kind = 0;
    while (kind < 4 && i >= starts[kind + 1]) kind++;
    const c = Math.floor((i - starts[kind]) / CLUMP);
    // A burst's place: anywhere in a ball, more of them toward its middle.
    let bx = 0, by = 0, bz = 0;
    for (let k = 0; k < 12; k++) {
      bx = rand(c, 11 + k * 3, kind, 93) * 2 - 1; by = rand(c, 12 + k * 3, kind, 93) * 2 - 1; bz = rand(c, 13 + k * 3, kind, 93) * 2 - 1;
      if (bx * bx + by * by + bz * bz <= 1) break;
    }
    bursts[i * 4] = bx; bursts[i * 4 + 1] = by; bursts[i * 4 + 2] = bz; bursts[i * 4 + 3] = rand(c, 5, kind, 94);
    kinds[i * 2] = kind;
    kinds[i * 2 + 1] = kind === 2 ? 1 + (c % 3) : kind === 3 ? c % TONGUES : 0;
  }
  geometry.setAttribute('aDrop', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.setAttribute('aBurst', new THREE.InstancedBufferAttribute(bursts, 4));
  geometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(kinds, 2));
  geometry.instanceCount = COUNT;

  // The streak turns with its motion, so either face may be the one toward the lens.
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.AdditiveBlending,
  });
  const drop = attribute('aDrop', 'vec4');
  const burst = attribute('aBurst', 'vec4');
  const kindOf = attribute('aKind', 'vec2');
  const kind = kindOf.x, slot = int(kindOf.y.add(0.5));
  const is = (k) => step(k - 0.5, kind).mul(step(kind, k + 0.5));

  // What it is: a grain of mist, a bead, or (few) a drop fast and near enough to draw out.
  const sort = fract(drop.w.mul(7.31));
  const bead = step(0.6, sort).mul(step(sort, 0.9));
  const streaked = step(0.9, sort);
  const size01 = fract(drop.w.mul(17.77));
  // Where in its own burst it is: a ragged knot, strung out behind along the way it goes.
  const knot = vec3(drop.x, fract(drop.y.mul(13.7)).mul(2).sub(1), drop.z).mul(fract(drop.w.mul(3.13)).mul(0.8).add(0.2));

  // ---- at the foot: flung up and out from where the water lands, falling back under its own weight
  const lot = fract(floor(drop.y.mul(26)).add(floor(drop.w.mul(5)).mul(26)).mul(0.3819));      // one draw per burst
  const age = fract(clock.mul(lot.mul(0.3).add(0.42)).add(lot.mul(7.3)).add(drop.w.mul(0.13)));
  const flight = lot.mul(1.4).add(1.2);        // seconds in the air
  const upward = fract(lot.mul(29.3)).pow(1.6).mul(13).add(3.5).add(fract(drop.w.mul(41.9)).mul(2.6));
  const outward = vec2(foot.z.mul(fract(lot.mul(5.1)).mul(12).add(1).add(drop.x.mul(1.4))), fract(lot.mul(11.7)).sub(0.5).mul(11).add(drop.z.mul(1.5)));
  // Water does not leave in single drops: it is flung in bursts. Grains share the throw of their burst and
  // straggle after it, so they fly in ragged clumps with gaps between.
  const footPos = Fn(() => {
    const s = age.mul(flight);
    const b = floor(drop.y.mul(26)).add(floor(drop.w.mul(5)).mul(26));
    const from = vec2(fract(b.mul(0.7548)).sub(0.5).mul(13), fract(b.mul(0.5698)).sub(0.5).mul(24));
    return vec3(
      foot.x.add(from.x).add(drop.x.mul(1.6)).add(outward.x.mul(s)),
      float(0.4).add(upward.mul(s)).sub(s.mul(s).mul(4.9 * 0.72)),
      foot.y.add(from.y).add(drop.z.mul(2.2)).add(outward.y.mul(s)));
  });
  const footSpeed = vec3(outward.x, upward.sub(age.mul(flight).mul(9.8 * 0.72)), outward.y);

  // ---- in the falling column and the blown sheets: each burst goes round and round its volume, in the one
  // falling fast and nearly straight, in the others carried off on the wind and sinking
  const inColumn = is(1);
  const centreE = emit.element(slot);
  const halfE = emitHalf.element(slot);
  const volumeSpeed = Fn(() => {
    const fast = burst.w.mul(11).add(13);
    const falling = vec3(wind.negate().mul(burst.w.mul(3).add(1)), fast.negate(), burst.z.mul(1.6));
    const blowing = vec3(wind.negate().mul(burst.w.mul(8).add(6)), burst.w.mul(-6.5).sub(1.5), burst.x.mul(3).sub(2.5));
    return mix(blowing, falling, inColumn);
  });
  const volumeLocal = Fn(() => {
    const gone = volumeSpeed().mul(clock).div(halfE.xyz.max(vec3(1)).mul(2));
    const round = fract(burst.xyz.mul(0.5).add(0.5).add(gone)).mul(2).sub(1);
    // (The knot is a few metres across, drawn out along its way.)
    const lump = knot.mul(vec3(2.2, 2.6, 2.2)).sub(volumeSpeed().mul(fract(drop.w.mul(9.1)).mul(0.14)));
    return round.add(lump.div(halfE.xyz.max(vec3(1))));
  });
  const volumePos = Fn(() => centreE.xyz.add(volumeLocal().mul(halfE.xyz)));
  const volumeFade = Fn(() => smoothstep(1.05, 0.5, length(volumeLocal())).mul(centreE.w));

  // ---- in the tongues about the plane: they stream back through each, faster than it goes itself
  const tongueAt = tongue.element(slot);
  const tongueR = tongueHalf.element(slot);
  const tongueLocal = Fn(() => {
    const round = vec3(burst.x, burst.y, fract(burst.z.mul(0.5).add(0.5).sub(clock.mul(burst.w.mul(0.5).add(0.7)))).mul(2).sub(1));
    return round.add(knot.mul(vec3(0.3, 0.36, 0.34)));
  });
  const tonguePos = Fn(() => {
    const own = tongueLocal().mul(tongueR.xyz).mul(vec3(1.25, 1.35, 1.2)).toVar();
    own.y.addAssign(own.x.mul(tongueR.w));
    return planeAt.mul(vec4(tongueAt.xyz.add(own), 1)).xyz;
  });
  const tongueFade = Fn(() => smoothstep(1.1, 0.45, length(tongueLocal())).mul(tongueAt.w));
  // (Its motion past the lens, which flies along with the plane: back and a little down, never two quite alike.)
  const tongueSpeed = Fn(() => planeAt.mul(vec4(drop.x.mul(5), drop.z.mul(4).sub(3), burst.w.mul(-16).sub(15), 0)).xyz);

  // ---- off the plane: from along the wing's trailing edge, the floats' sterns and the tailplane, into the airflow
  const part = fract(drop.w.mul(29.7));
  const sideOf = step(0, drop.x).mul(2).sub(1);
  const shedAge = fract(clock.mul(fract(drop.w.mul(5.77)).mul(1.4).add(2.1)).add(drop.y));
  const shedLength = fract(drop.w.mul(11.3)).mul(5).add(3);
  const shedFrom = Fn(() => {
    const out = drop.x.abs();
    const wing = vec3(sideOf.mul(out.mul(6.4).add(0.85)), out.mul(0.23).add(0.84), -1.08);
    const floats = vec3(sideOf.mul(1.25).add(drop.z.mul(0.2)), -2.12, -3.65);
    const tail = vec3(sideOf.mul(out.mul(2.0).add(0.3)), 0.16, -5.75);
    return part.lessThan(0.55).select(wing, part.lessThan(0.86).select(floats, tail));
  });
  const shedPos = Fn(() => {
    const a = shedAge;
    const spread = vec3(drop.z.mul(0.55), fract(drop.w.mul(9.7)).sub(0.5).mul(0.8).sub(a.mul(1.1)), shedLength.negate());
    return planeAt.mul(vec4(shedFrom().add(spread.mul(a)), 1)).xyz;
  });
  const shedSpeed = Fn(() => planeAt.mul(vec4(drop.z.mul(1.6), fract(drop.w.mul(9.7)).sub(0.62).mul(3), -19, 0)).xyz);
  const shedFade = Fn(() => shedding.mul(smoothstep(0.02, 0.12, shedAge)).mul(smoothstep(1, 0.25, shedAge)));

  const isFoot = is(0), isVolume = is(1).add(is(2)), isTongue = is(3), isShed = is(4);
  const place = Fn(() => footPos().mul(isFoot).add(volumePos().mul(isVolume)).add(tonguePos().mul(isTongue)).add(shedPos().mul(isShed)));
  // How much of it there is: nothing outside its spray.
  const there = Fn(() => {
    const atFoot = smoothstep(0, 0.12, age).mul(smoothstep(1, 0.5, age)).mul(foot.w);
    return atFoot.mul(isFoot).add(volumeFade().mul(isVolume)).add(tongueFade().mul(isTongue)).add(shedFade().mul(isShed));
  });

  // The streak runs from the drop back along its motion relative to the camera over the shutter. (Only part of
  // the lens's own motion is drawn: with all of it every streak points out from the middle, as in a leap through
  // stars, and the fall of the water is lost.)
  const moving = Fn(() => {
    const free = footSpeed.mul(isFoot).add(volumeSpeed().mul(isVolume)).sub(cameraVelocity.mul(isFoot.mul(0.18).add(0.26)));
    return free.mul(isFoot.add(isVolume)).add(tongueSpeed().mul(isTongue)).add(shedSpeed().mul(isShed));
  });
  // How long the shutter's record of it is: a grain stays a grain, a bead is a little drawn out, a streak long.
  const drawn = mix(mix(float(0.1), fract(drop.w.mul(23.9)).mul(0.5).add(0.15), bead), fract(drop.w.mul(31.1)).mul(1.1).add(0.55), streaked);

  const at = place();
  const head = cameraViewMatrix.mul(vec4(at, 1)).xyz;
  const tail = cameraViewMatrix.mul(vec4(at.sub(moving().mul(drawn.mul(SHUTTER))), 1)).xyz;
  // Its own half width: most are fine, here and there a clot.
  const trueWide = mix(mix(size01.pow(2).mul(0.008).add(0.004), size01.pow(3).mul(0.032).add(0.009), bead), size01.mul(0.006).add(0.004), streaked)
    .mul(isFoot.mul(size01.pow(4).mul(2.4).add(0.25)).add(1));
  // The lens is focused on the plane: what is much nearer or farther spreads into a soft disc.
  const far = head.z.negate().max(0.5);
  const focus = length(planePos.sub(cameraPosition)).clamp(12, 60);
  const blur = abs(far.sub(focus)).div(focus).mul(0.026);
  // Never thinner on screen than a pixel and a bit, or it is lost in the picture; it is made fainter to match.
  const least = far.mul(0.00064);
  const wide = max(trueWide.add(blur), least);
  const thinned = trueWide.add(least.mul(0.6)).div(wide.add(least.mul(0.6))).pow(1.25).clamp(0.07, 1);
  // Never longer than a hand's sweep: a drop right by the lens must not draw a stick across the frame.
  const full = tail.sub(head);
  const limit = mix(float(0.22), float(0.85), streaked);
  const run = full.mul(min(float(1), limit.div(length(full).max(0.001))));
  const dir = normalize(run.add(vec3(1e-4, 2e-4, 0)));
  const axis = run.add(dir.mul(wide.mul(2)));
  const across = normalize(cross(axis, head)).mul(wide);
  const corner = head.sub(dir.mul(wide)).add(axis.mul(positionGeometry.y)).add(across.mul(positionGeometry.x.mul(2)));
  material.vertexNode = cameraProjectionMatrix.mul(vec4(corner, 1));

  const world = varying(at, 'vDropAt');
  const vGrain = varying(isFoot, 'vDropFoot');
  const vThere = varying(there(), 'vDropThere');
  const vSeed = varying(drop.w, 'vDropSeed');
  const vThin = varying(thinned, 'vDropThin');
  const vSoft = varying(smoothstep(1.2, 3.2, wide.div(trueWide.add(least))), 'vDropSoft');
  const vLong = varying(length(run).div(wide.mul(2)).clamp(0, 6), 'vDropLong');
  const vZ = varying(corner.z, 'vDropZ');

  const shade = (sceneZ) => Fn(() => {
    const view = normalize(world.sub(cameraPosition));
    const into = pow(max(dot(view, u.sunDir), 0), 4);
    const sky = u.mid.mul(0.7).add(u.horizonAway.mul(0.45));
    const sun = u.sunColor.mul(u.sunIntensity).mul(u.sunVisible).mul(cliffShade(mix(horizon, footHorizon, vGrain), u.sunTan));
    // Water drops send light on forwards: bright against the sun, all but lost away from it. Water is clear, so
    // its glint is paler than the dawn that lights it: in full sun colour the streaks read as sparks.
    const pale = mix(sun, vec3(dot(sun, vec3(0.3, 0.55, 0.15))), 0.6);
    const light = sky.mul(0.6).add(pale.mul(float(0.07).add(into.mul(1.35))));
    const d = length(world.sub(cameraPosition));
    const near = smoothstep(2.2, 5.5, d).mul(smoothstep(mix(float(110), float(230), vGrain), mix(float(40), float(100), vGrain), d));
    // A soft bead drawn out as far as it moved, fading toward its tail; out of focus, a flat disc with an edge.
    const o = uv().sub(0.5).mul(2);
    const body = smoothstep(1.0, 0.2, o.x.abs()).mul(smoothstep(1.0, 0.35, o.y.abs()));
    const round = smoothstep(1.0, 0.25, length(o));
    const sharp = mix(round, body.mul(mix(float(1), uv().y.oneMinus().mul(0.8).add(0.3), vLong.sub(0.6).clamp(0, 1))), smoothstep(0.4, 1.6, vLong));
    const disc = smoothstep(1.0, 0.72, length(o)).mul(smoothstep(0.3, 0.86, length(o)).mul(0.4).add(0.62));
    const shape = mix(sharp, disc, vSoft);
    // No two as bright: most faint, a few catching the light full.
    const spark = fract(vSeed.mul(53.17)).pow(3).mul(2.3).add(0.22);
    // A long streak spreads its light along itself.
    const spent = float(1).div(vLong.mul(0.22).add(1));
    // Hidden by what is solid, fading in over the last metre so a drop never ends in a cut edge on it.
    const clear = smoothstep(0, 1.1, vZ.sub(sceneZ(screenUV)));
    return vec4(light, shape.mul(near).mul(vThere.clamp(0, 1)).mul(spark).mul(0.46).mul(vThin).mul(spent).mul(clear));
  })();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.layers.set(LAYER.NO_REFLECT);
  mesh.name = 'droplets';
  let footOn = false;
  // Always drawn, if only as one unseen grain: so its shader is built behind the loading screen and never on the
  // frame the first great fall comes into reach.
  geometry.instanceCount = 1;
  const spraying = () => shedding.value > 0.001 || emitData.some((e) => e.w > 0.001) || tongueData.some((e) => e.w > 0.001);
  return {
    mesh,
    /** `sceneZ(q)`: the solid scene's view-space z at screen position q. Called once, before the first frame. */
    hideBehind(sceneZ) {
      material.colorNode = shade(sceneZ);
    },
    /** The volumes of spray that carry drops (render space): 0 the falling column, 1..3 the blown sheets. */
    emitters: {
      clear() { for (const e of emitData) e.set(0, -1000, 0, 0); },
      set(i, x, y, z, rx, ry, rz, strength) {
        emitData[i].set(x, y, z, strength);
        emitSize[i].set(rx, ry, rz, 0);
      },
    },
    /** The tongues of spray about the plane, in its own frame (the lists post.js draws them from). */
    tongues(data, shapes) {
      for (let i = 0; i < TONGUES; i++) {
        tongueData[i].copy(data[i]);
        tongueSize[i].copy(shapes[i]);
      }
    },
    /** The seaplane (render space), and how much water is streaming off it (0..1). */
    placePlane(position, quaternion, shed) {
      planeAt.value.compose(position, quaternion, mesh.scale);
      planePos.value.copy(position);
      shedding.value = shed;
    },
    /** The cliff-shadow angle where the blown spray is, and which way (±x) the fall's side lies. */
    placeVeil(shadow, side) {
      horizon.value = shadow;
      wind.value = side;
    },
    /** Where the great fall comes down (render space), which way the open water lies (±x), how strong. */
    placeFoot(x, z, toward, amount, shadow) {
      foot.value.set(x, z, toward, amount);
      footHorizon.value = shadow;
      footOn = amount > 0.001;
    },
    /** After all of the above: draws as many as there is spray for. */
    update() {
      geometry.instanceCount = spraying() ? COUNT : footOn ? GRAINS : 1;
    },
    cameraVelocity: cameraVelocity.value,
  };
}
