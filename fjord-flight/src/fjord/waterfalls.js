// Waterfalls: falling water on ribbons that hang just off the rock (their shapes are built in the chunk workers,
// falls-builder.js: where the water drops, strikes, parts into strands and joins again, row by row), and spray: a
// low churning boil at each foot, soft billows drifting low over it and, on the great falls, small bursts where
// the water strikes the rock. Across a ribbon each strand is soft-edged, and what it is made of comes from a
// picture of falling water drawn here once at start-up: lumps with a thick head and a thinning tail behind it,
// fine threads, single drops and soft veils, all drawn out more the farther they have fallen. Round the water the
// ribbon darkens the rock it has soaked. It is lit as the spray hanging in the air is (see post.js), so the two
// never part in colour.
import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, vec4, float, attribute, texture, positionWorld, cameraPosition, normalize, mix, smoothstep,
  abs, pow, exp, dot, fract, floor, sin, min, sqrt, select, varying, modelViewMatrix, cameraProjectionMatrix, fwidth,
  positionGeometry, uv,
} from 'three/tsl';
import { LAYER } from '../lib/globals.js';
import { rand } from './noise.js';
import { SHAPE_STRIDE } from './falls-builder.js';

const MAX_PUFFS = 1072;
const TILE_W = 256, TILE_H = 1024;

/**
 * Falling water, one tile of it, wrapping both ways, down being +v. R: lumps of water, each with a dense blunt
 * head and a long tail that wavers and thins above it. G: fine threads. B: single drops and small knots. A: broad
 * soft veils. (Heads and tails are what make a still frame read as falling, where even noise reads as hair.)
 */
function fallingWater() {
  const data = new Uint8Array(TILE_W * TILE_H * 4);
  const layer = new Float32Array(TILE_W * TILE_H);
  const bell = new Float32Array(257);
  for (let i = 0; i <= 256; i++) bell[i] = Math.exp(-((i / 100) ** 2));
  const paint = (channel, count, wide, long, head, strong, waver) => {
    layer.fill(0);
    for (let n = 0; n < count; n++) {
      const r = (k) => rand(n, channel, k, 311);
      const cx = r(0) * TILE_W, cy = Math.floor(r(1) * TILE_H);
      const w = wide[0] + (wide[1] - wide[0]) * r(2) * r(2);
      const len = long[0] + (long[1] - long[0]) * r(3) * (0.35 + 0.65 * (w - wide[0]) / (wide[1] - wide[0]));
      const nose = Math.max(1.2, w * head);
      const amp = strong[0] + (strong[1] - strong[0]) * r(4);
      const above = Math.min(TILE_H >> 1, Math.ceil(len * 2.8)), below = Math.ceil(nose * 2.2);
      const k1 = 0.016 + r(5) * 0.03, k2 = 0.06 + r(6) * 0.07, p1 = r(7) * 6.28, p2 = r(8) * 6.28;
      for (let dy = -above; dy <= below; dy++) {
        const tail = dy < 0 ? -dy / len : 0;
        const along = dy > 0 ? Math.exp(-((dy / nose) ** 2)) : Math.exp(-tail) * Math.min(1, (above + dy) / (above * 0.3));
        const slim = w * (1 - 0.5 * Math.min(1, tail * 0.55));
        const mid = cx + (Math.sin(dy * k1 + p1) * 0.7 + Math.sin(dy * k2 + p2) * 0.3) * w * waver * Math.min(1, tail * 1.6);
        // (The tile's sides are powers of two, so it wraps with a mask.)
        const row = ((cy + dy) & (TILE_H - 1)) * TILE_W;
        const a = amp * along, per = 100 / slim, reach = slim * 2.2;
        for (let x = Math.ceil(mid - reach), last = mid + reach; x <= last; x++) {
          const v = a * bell[(Math.abs(x - mid) * per) | 0];
          const at = row + (x & (TILE_W - 1));
          layer[at] += v * (1 - layer[at]);
        }
      }
    }
    for (let i = 0; i < layer.length; i++) data[i * 4 + channel] = Math.round(layer[i] * 255);
  };
  paint(0, 150, [2.5, 17], [16, 190], 1.1, [0.4, 1], 0.55);
  paint(1, 240, [0.8, 2.8], [50, 300], 1.6, [0.35, 1], 1.5);
  paint(2, 3600, [0.7, 2.3], [2, 18], 1.1, [0.35, 1], 0.5);
  paint(3, 40, [16, 46], [60, 240], 1.4, [0.25, 0.75], 0.45);
  const tex = new THREE.DataTexture(data, TILE_W, TILE_H, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createWaterfalls({ textures, atmosphere, clock }) {
  const u = atmosphere.uniforms;
  const noise = texture(textures.noise);
  const water = texture(fallingWater());
  const aFall = attribute('aFall', 'vec4');      // metres off the fall's line, metres run from the lip, ribbon seed, -1..1 across
  const aShape = attribute('aShape', 'vec4');    // churn, horizon, strength (+2 on the great falls), come apart into drops
  const aLine = attribute('aLine', 'vec4');      // three strands: places (m off the line); wet rock half width
  const aWide = attribute('aWide', 'vec4');      // their breadths (m); how dark the wet rock
  const aDense = attribute('aDense', 'vec4');    // their thicknesses; the ribbon's kind (0 small, 1 curtain,
  //                                                2 thread, 3 the body that reaches out from the wall)

  // Henyey-Greenstein, scaled so an even scatterer reads 1 (as in the spray ray-march).
  const hg = (c, k) => float(1 - k * k).div(pow(float(1 + k * k).sub(c.mul(2 * k)), 1.5));
  /**
   * The light on water broken into drops: in shade only what the strip of sky overhead sends down into the fjord
   * (so a shaded fall is a dim blue-grey and never glows against its rock), in sun far more, brightest looking
   * toward it.
   */
  const sprayLight = (view, horizon, peak, soft = 0.03) => {
    const lit = smoothstep(horizon.sub(0.02), horizon.add(soft), u.sunTan.add(0.012));
    const sky = u.mid.mul(0.34).add(u.zenith.mul(0.19)).add(u.horizonAway.mul(0.12)).add(u.bounce.mul(0.3)).mul(lit.mul(0.34).add(0.78));
    const sun = u.sunColor.mul(u.sunIntensity).mul(u.sunVisible).mul(0.105);
    const c = dot(view, u.sunDir);
    const phase = min(hg(c, 0.7).mul(0.62).add(hg(c, -0.2).mul(0.38)), peak);
    return { sky, sun: sun.mul(lit), scattered: sun.mul(lit).mul(phase).mul(1.35) };
  };

  // (alphaTest: much of a ribbon is clear air round the water, and none of that need be blended.)
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, alphaTest: 0.006 });
  // (x: how much of the picture the water covers, y: how white, z: how much the wet rock darkens what is left)
  const shape = Fn(() => {
    const x = aFall.x, run = aFall.y, seed = aFall.z;
    const great = smoothstep(1.4, 1.6, aShape.z);
    const strength = aShape.z.sub(great.mul(2));
    const churn = aShape.x, apart = aShape.w;
    // The body of a fall, reaching out from the wall: there only as the lens looks along the wall.
    const grazing = smoothstep(0.35, 0.88, abs(normalize(positionWorld.sub(cameraPosition)).z));
    const seen = mix(float(1), grazing, smoothstep(2.4, 2.6, aDense.w));
    // The further it has fallen the faster it goes, until the air holds it to one speed: read by the time it has
    // been falling, every lump and thread draws out longer over the first hundred metres and no further (drawn
    // out ever longer, the foot of a great fall was combed hair).
    const speeding = min(run, 100);
    const fallen = sqrt(speeding.add(9)).mul(0.235).add(run.sub(speeding).mul(0.0113));
    const big = water.sample(vec2(x.div(19).add(seed.mul(0.37)), fallen.sub(clock.mul(0.2))));
    const fine = water.sample(vec2(x.div(7.3).add(seed.mul(0.91)).add(0.43), fallen.mul(1.65).sub(clock.mul(0.37))));
    // The lumps shove each strand's outline about, so its edges are ragged and soft; drawn out as they are
    // down the fall, they never kink it.
    const at = x.add(big.a.sub(0.34).mul(1.7)).add(big.r.sub(0.28).mul(0.9)).add(fine.g.sub(0.2).mul(0.35));
    // Never thinner than the picture can hold: seen from far off or edge on, a strand spreads and pales. In the
    // water's own picture of it (the lens mirrored under the surface) it is spread and faint, as a thin white
    // thing is on water that is never quite still: sharp there, it was a second ruled line.
    const under = cameraPosition.y.lessThan(0);
    const pixel = fwidth(x).mul(select(under, float(4), float(0.62)));
    const line = float(0).toVar();
    const halo = float(0).toVar();
    const strand = (place, breadth, thickness) => {
      const held = sqrt(breadth.mul(breadth).add(pixel.mul(pixel)));
      const q = at.sub(place).div(held);
      const q2 = q.mul(q);
      const amount = thickness.mul(mix(breadth.div(held), float(1), 0.35));
      line.addAssign(exp(q2.negate()).mul(amount));
      halo.addAssign(exp(q2.mul(-0.28)).mul(amount));
    };
    strand(aLine.x, aWide.x, aDense.x);
    strand(aLine.y, aWide.y, aDense.y);
    strand(aLine.z, aWide.z, aDense.z);
    // What a strand is made of: lumps and threads with air between them, solid white only where it strikes.
    // (Threads fewer where it is churned and on the great falls, seen close, or they comb it into hair; those
    // have a second, smaller size of lumps instead.)
    const thread = fine.g.mul(float(1.15).sub(churn.mul(0.6)).sub(great.mul(0.45)));
    const made = big.r.mul(1.55).add(thread).add(fine.r.mul(great.mul(0.75))).add(0.07).toVar();
    made.addAssign(churn.mul(fine.b.mul(1.9).add(fine.r.mul(0.7)).add(0.12)));
    // Coming apart: more and more of it separate drops.
    made.mulAssign(mix(float(1), fine.b.mul(2.3).add(big.r.mul(0.6)).add(0.1), apart.mul(0.72)));
    // Broad gaps and pulses travel down it.
    made.mulAssign(smoothstep(0.08, 0.56, big.a).mul(mix(float(1.22), float(0.9), great)).add(mix(float(0.18), float(0.42), great)));
    const body = line.mul(made);
    // The drifting mist of it, thin and soft, all about the falling water.
    const veil = halo.mul(big.a.mul(big.a).mul(0.42).add(0.025)).mul(churn.mul(1.5).add(apart.mul(0.5)).add(0.6));
    const amount = body.mul(mix(float(1.8), float(2.35), great)).add(veil.mul(great.mul(0.7).add(1))).mul(strength).mul(seen);
    // A great fall leaps from its lip; a small one gathers out of seeps, coming into sight little by little.
    const lip = smoothstep(mix(float(4), float(0), great), mix(fine.g.mul(36).add(38), big.r.mul(20).add(7), great), run);
    // Where it meets the fjord no line at all: lumps and spray.
    const foot = smoothstep(-0.5, 6.0, positionWorld.y.add(big.a.sub(0.34).mul(9)).add(fine.b.sub(0.16).mul(5)).add(big.r.sub(0.28).mul(5)))
      // (And always gone before the water's own flat cuts the ribbon, higher out at the flanks than in the
      // middle and as ragged as the rest: a rounded heap lost in its own spray, with no bottom edge.)
      .mul(smoothstep(0.1, big.a.mul(6).add(fine.r.mul(3.4)).add(abs(x.sub(aLine.x)).mul(0.5)).add(1.6), positionWorld.y));
    const mirrored = select(under, float(0.45), float(1));
    // (Nothing ever reaches the ribbon's own edge: no cut line.)
    const within = smoothstep(1.0, 0.82, abs(aFall.w));
    const alpha = float(1).sub(exp(amount.negate())).mul(lip).mul(foot).mul(mirrored).mul(within).mul(0.94);
    // How white: the lumps and the churn are white, the veil between them a thinner, greyer stuff.
    const white = float(0.55).add(line.min(1).mul(big.r.mul(0.42).add(fine.g.mul(0.26))))
      .add(churn.mul(line.min(1)).mul(0.2)).add(fine.b.sub(0.18).mul(0.34).mul(churn.add(apart).min(1)));
    // The soaked rock round it, in upright seeps that stand still while the water runs.
    const half = aLine.w.max(0.5);
    const seep = noise.sample(vec2(x.div(23).add(seed.mul(1.7)), run.div(151))).g.toVar();
    const trickle = noise.sample(vec2(x.div(9).add(seed.mul(4.1)), run.div(97).add(0.37))).b;
    const reach = x.add(seep.sub(0.5).mul(half.mul(1.3))).add(trickle.sub(0.5).mul(half.mul(0.7))).div(half);
    const reach2 = reach.mul(reach);
    const soaked = exp(reach2.mul(reach2).negate()).mul(aWide.w).mul(smoothstep(0.26, 0.64, trickle.mul(0.55).add(seep.mul(0.45))).mul(0.62).add(0.38));
    const dark = soaked.mul(0.5).mul(alpha.oneMinus()).mul(within);
    return vec4(alpha, white, dark, seep.sub(0.5).add(big.a.sub(0.34).mul(0.7)));
  })();

  const horizon = varying(aShape.y, 'vFallHorizon');
  material.colorNode = Fn(() => {
    const view = normalize(positionWorld.sub(cameraPosition));
    // (Lit exactly where the rock beside it is lit, and not a moment before: in shade it must never glow. Only
    // the great falls, flown through, flare when seen toward the sun.)
    const great = smoothstep(1.4, 1.6, aShape.z);
    const part = shape.toVar();
    // (And where its shadow ends on the water it ends raggedly, never along a level line.)
    const light = sprayLight(view, horizon.add(great.oneMinus().mul(0.016)).add(part.w.mul(0.07)), mix(float(1.2), float(4.0), great),
      mix(float(0.13), float(0.04), great));
    // Part of what lights it is the air it hangs in, as with the mist round it: warm toward the sunrise.
    const air = atmosphere.hazeColor(view);
    const lit = mix(light.sky.add(light.scattered.add(light.sun.mul(0.5)).mul(mix(float(0.84), float(1), great))), air, 0.1).mul(part.y);
    const total = part.x.add(part.z);
    // (The wet rock's part is near black, so it only takes light away from what is behind it.)
    const rgb = lit.mul(part.x).add(vec3(0.008, 0.01, 0.014).mul(part.z)).div(total.max(0.001));
    return vec4(rgb, total);
  })();

  function ribbon(data) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
    g.setAttribute('aFall', new THREE.BufferAttribute(data.aFall, 4));
    const packed = new THREE.InterleavedBuffer(data.aShape, SHAPE_STRIDE);
    ['aShape', 'aLine', 'aWide', 'aDense'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(packed, 4, i * 4)));
    g.setIndex(new THREE.BufferAttribute(data.index, 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, material);
    mesh.renderOrder = 3;
    return mesh;
  }

  // ------------------------------------------------------------ spray (one instanced draw)
  const quad = new THREE.PlaneGeometry(1, 1);
  const puffGeo = new THREE.InstancedBufferGeometry();
  puffGeo.setIndex(quad.index);
  puffGeo.setAttribute('position', quad.getAttribute('position'));
  puffGeo.setAttribute('uv', quad.getAttribute('uv'));
  const posArr = new Float32Array(MAX_PUFFS * 4), dataArr = new Float32Array(MAX_PUFFS * 4);
  const aPuff = new THREE.InstancedBufferAttribute(posArr, 4).setUsage(THREE.DynamicDrawUsage);
  const aPuffData = new THREE.InstancedBufferAttribute(dataArr, 4).setUsage(THREE.DynamicDrawUsage);
  puffGeo.setAttribute('aPuff', aPuff);
  puffGeo.setAttribute('aPuffData', aPuffData);
  puffGeo.instanceCount = 0;

  // fog: false, because the scene fog would use the raw quad's position; the billow fogs itself below.
  const puffMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const puff = attribute('aPuff', 'vec4');          // base x, y, z (render space), size
  const puffData = attribute('aPuffData', 'vec4');  // phase + 2 * kind, rise, horizon, strength
  const kind = floor(puffData.x.div(2));            // 0 drifting billow, 1 the boil at the foot, 2 a burst off a ledge
  const phase = fract(puffData.x);
  const boil = kind.equal(1).select(float(1), float(0));
  const ledge = kind.equal(2).select(float(1), float(0));
  const billow = float(1).sub(boil).sub(ledge);
  const life = fract(clock.mul(billow.mul(0.11).add(boil.mul(0.62)).add(ledge.mul(0.42))).add(phase));
  // How far it has gone: the boil is thrown up and falls back; a ledge's burst sags; a billow rises.
  const lift = billow.mul(life).add(boil.mul(life.mul(life.oneMinus()).mul(2.6))).sub(ledge.mul(life.mul(life).mul(0.9)));
  const size = puff.w.mul(life.mul(billow.mul(0.9).add(ledge.mul(0.9)).add(boil.mul(0.6))).add(billow.mul(0.45).add(ledge.mul(0.5)).add(boil.mul(0.6))));
  const centreOf = vec3(
    puff.x.add(sin(phase.mul(41)).mul(life).mul(puff.w).mul(boil.mul(0.5).add(0.6))),
    puff.y.add(lift.mul(puffData.y)),
    puff.z.add(life.mul(puff.w).mul(billow.mul(0.9).add(ledge.mul(0.25)))).add(sin(phase.mul(97)).mul(life).mul(puff.w).mul(boil.mul(0.5))));
  const stretch = vec2(billow.mul(1.3).add(boil.mul(2.0)).add(ledge), billow.mul(0.76).add(boil.mul(0.62)).add(ledge.mul(0.92)));
  const vLife = varying(life, 'vPuffLife');
  const vPhase = varying(phase, 'vPuffPhase');
  const vHorizon = varying(puffData.z, 'vPuffHorizon');
  const vLook = varying(vec4(puffData.w, boil, ledge, centreOf.y.add(positionGeometry.y.mul(size).mul(stretch.y))), 'vPuffLook');
  puffMaterial.vertexNode = Fn(() => {
    const view = modelViewMatrix.mul(vec4(centreOf, 1)).toVar();
    view.xy.addAssign(positionGeometry.xy.mul(stretch).mul(size));
    return cameraProjectionMatrix.mul(view);
  })();
  // positionWorld is not the billboard's own place with a custom vertexNode, so pass it down ourselves.
  const puffWorld = varying(centreOf, 'vPuffWorld');
  puffMaterial.colorNode = Fn(() => {
    const strength = vLook.x, isBoil = vLook.y, isLedge = vLook.z, worldY = vLook.w;
    const p = uv().sub(0.5).mul(2);
    const r = p.length();
    const churn = isBoil.mul(0.8).add(1);
    const wob = noise.sample(p.mul(0.085).mul(churn).add(vec2(vPhase.mul(3.7), vLife.mul(0.13).mul(churn).sub(vPhase)))).g;
    const fine = noise.sample(p.mul(0.19).mul(churn).add(vec2(vPhase.mul(1.9), vLife.mul(-0.17)))).g;
    const drops = noise.sample(p.mul(0.34).add(vec2(vPhase.mul(5.3), vLife.mul(-0.4)))).b;
    // Never a smooth disc: a ragged heap, thick here and thin there, fraying into grains of spray.
    const soft = smoothstep(1.0, 0.05, r.add(wob.sub(0.5).mul(1.35)).add(fine.sub(0.5).mul(isBoil.mul(0.3).add(0.42))).add(drops.sub(0.5).mul(isBoil.mul(0.7).add(isLedge.mul(1.25)).add(0.2))))
      .mul(fine.mul(isBoil.mul(0.35).add(0.55)).add(isBoil.mul(-0.17).add(0.7)))
      .mul(smoothstep(1.0, isBoil.mul(-0.42).add(0.62), r));
    const fade = smoothstep(0, isBoil.mul(-0.08).add(0.18), vLife).mul(smoothstep(1, 0.42, vLife));
    const nearFade = smoothstep(10, 46, puffWorld.sub(cameraPosition).length());
    const waterFade = smoothstep(-0.3, isBoil.mul(-2.4).add(3.2), worldY);
    const view = normalize(puffWorld.sub(cameraPosition));
    const light = sprayLight(view, vHorizon, 6.0);
    const own = light.sky.add(light.scattered).add(light.sun.mul(isBoil.mul(0.35).add(isLedge.mul(0.2))))
      .mul(isBoil.add(isLedge).mul(drops.sub(0.5).mul(0.7)).add(1));
    // (Tinted by the air round it, so a splash in a warm scene is never a cold grey puff.)
    const rgb = mix(own, atmosphere.hazeColor(view), isBoil.mul(-0.22).add(0.44)).mul(isBoil.mul(0.22).add(1));
    const haze = atmosphere.aerialAt(puffWorld);
    const alpha = soft.mul(fade).mul(nearFade).mul(waterFade).mul(strength).mul(isBoil.mul(0.07).add(isLedge.mul(0.2)).add(0.19));
    return vec4(mix(haze.rgb, rgb, haze.a), alpha.clamp(0, 0.9));
  })();
  const puffs = new THREE.Mesh(puffGeo, puffMaterial);
  puffs.frustumCulled = false;
  puffs.renderOrder = 4;
  puffs.layers.set(LAYER.NO_REFLECT);

  /** Rebuilds the spray from the waterfalls on loaded chunks, nearest first. */
  function setBases(bases, planeZ, originZ) {
    const near = bases.filter((b) => Math.abs(b.z - planeZ) < 2600).sort((a, b) => Math.abs(a.z - planeZ) - Math.abs(b.z - planeZ));
    let n = 0;
    const add = (x, y, z, size, kindOf, phaseOf, rise, horizonOf, strength) => {
      if (n >= MAX_PUFFS) return;
      posArr[n * 4] = x; posArr[n * 4 + 1] = y; posArr[n * 4 + 2] = z - originZ; posArr[n * 4 + 3] = size;
      dataArr[n * 4] = kindOf * 2 + phaseOf * 0.999; dataArr[n * 4 + 1] = rise; dataArr[n * 4 + 2] = horizonOf; dataArr[n * 4 + 3] = strength;
      n++;
    };
    for (const b of near) {
      if (n >= MAX_PUFFS) break;
      // The foot: only where the water gets as far as the fjord.
      if (b.foot) {
        const count = b.hero ? 96 : 12;
        const reach = b.hero ? 32 : 7 + b.width * 1.8;
        for (let i = 0; i < count; i++) {
          const r = (k) => rand(b.seed, i, k, 83);
          const low = r(1) * r(1);
          // (Low and rooted at the foot: standing tall, a great fall's billows were a plume of smoke.)
          add(b.x - b.side * (r(2) * reach * (b.hero ? 1.25 : 0.8) - 2), 0.6 + low * (b.hero ? 9 : 3.4), b.z + (r(3) - 0.5) * reach * 1.7,
            (b.hero ? 4.5 + r(4) * 10 : 2.8 + r(4) * 4.6) * (1 - low * 0.45), 0, r(5), b.hero ? 2.5 + r(6) * 7 : 1.2 + r(6) * 3.4, b.horizon, (b.hero ? 0.56 : 0.46) * (1 - low * 0.4));
        }
        // The boil: dense, low, quick lumps where the weight of water comes down.
        // (A small fall's foot is a ragged line of white churn as broad as the fan it lands in.)
        const churns = b.hero ? 170 : 16;
        for (let i = 0; i < churns; i++) {
          const r = (k) => rand(b.seed, i, k, 89);
          const wide = b.hero ? 24 : 6 + b.width * 2;
          add(b.x - b.side * (r(2) * (b.hero ? 15 : 3.5) - 1), 0.3 + r(1) * r(1) * (b.hero ? 4.4 : 3.6), b.z + (r(3) - 0.5) * wide * (0.4 + r(7)) * (b.hero ? 1 : 1 - 0.5 * r(1)),
            (b.hero ? 1.8 + r(4) * r(4) * 5.4 : 1.1 + r(4) * 2.1), 1, r(5), (b.hero ? 2 + r(6) * r(6) * 9 : 0.9 + r(6) * 2), b.horizon, 0.62 + r(8) * 0.38);
        }
      }
      // Where it strikes the rock on the way down (and where a small fall goes in among the trees).
      for (let i = 0; i < b.impacts.length; i++) {
        const hit = b.impacts[i];
        for (let k = 0; k < 2; k++) {
          const r = (q) => rand(b.seed, i * 4 + k, q, 97);
          add(hit.x + (r(1) - 0.5) * hit.size * 0.6, hit.y + (r(2) - 0.3) * hit.size * 0.5, hit.z + (r(3) - 0.5) * hit.size,
            hit.size * (0.55 + r(4) * 0.6), 2, r(5), 1.2 + r(6) * hit.size * 0.6, b.horizon, hit.strength * 0.62);
        }
      }
    }
    puffGeo.instanceCount = n;
    aPuff.needsUpdate = true;
    aPuffData.needsUpdate = true;
  }

  /** Floating-origin move: shift the spray already placed. */
  function shift(dz) {
    for (let i = 0; i < MAX_PUFFS; i++) posArr[i * 4 + 2] -= dz;
    aPuff.needsUpdate = true;
  }

  return { ribbon, puffs, setBases, shift, material };
}
