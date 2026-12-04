// The picture: the scene (4x MSAA) → the fog on the water and the waterfalls' spray, ray-marched at half
// resolution against the scene's depth and lit by the sun wherever the cliffs let it through → the drops of
// water, drawn at full size over that → what the spray does to the lens → bloom on real light → ACES tone
// mapping → a gentle grade.
//
// The fog is ONE layer lying on the water, with a level base and a low soft top: a broad 2D field says how
// thick it lies (never in separate heaps), and solid noise eats into it, hardest where it is thin, so its top
// and edges break into wisps. It never stands above the lens's eye line, so it can never be painted up the
// walls. A ray that meets the water goes on through the same layer upside down: the mirror shows it exactly. A
// bank on the flight line is a place where that layer swells up to the plane, with torn shreds along the line
// itself that pass in front of the airframe.
//
// Whatever lies between the lens and the seaplane may veil only part of it: it stays a solid red shape, lit
// along its sunward edges, even in the thick of the spray.
import * as THREE from 'three/webgpu';
import {
  Fn, If, Loop, Break, vec2, vec3, vec4, float, texture, texture3D, screenUV, screenCoordinate, uniform, uniformArray,
  normalize, dot, mix, smoothstep, pow, max, min, abs, exp, length, fract, sqrt, acos, atan, log, sin, floor, step,
  pass, rtt, renderOutput, luminance, int, perspectiveDepthToViewZ, cross, reflect,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { g } from '../lib/globals.js';
import { captureScale } from '../capture/scale.js';
import { mulberry32 } from '../lib/core.js';
import { fieldUV, fogField, fogClearing, boat } from './water.js';

// Spray volumes: the plumes at the great falls' feet and the curtains blown across the flight line.
export const MAX_SPRAY = 8;
// Places where the fog on the water swells up into the plane's path.
export const MAX_BANKS = 3;
// Torn tongues of spray about the seaplane itself (see nearSpray below). The droplets read the same list.
export const MAX_TONGUES = 10;
// Where those tongues are cut through: metres along each ray, from the plane's own distance.
const SLICES = [-12.5, -8.6, -5.6, -3.2, -1.4, 0.3, 2.6, 6.0];
const FOG_STEPS = 34, MIRROR_STEPS = 7, SPRAY_STEPS = 13, SPRAY_STEPS_FAR = 8;
const FOG_REACH = 2400;        // metres of fog marched along a ray; beyond, the haze has it

export function createMistState() {
  return {
    amount: g(1),
    top: g(32),
    sun: g(1),
    ceiling: g(48),            // nothing of the layer stands higher than this
    eye: g(1000),              // nor higher than this: just under the lens, so it never covers more than the water's edge
    clearing: g(0),            // metres round the lens kept thin (a camera lying on the water must see out)
    aside: g(0),               // metres to either side of the lens kept clear down the fjord (a long lens off its shore)
    band: g(0),                // 0 patches and banks (near cameras) .. 1 smooth bands along the shores (far ones)
    sprayData: Array.from({ length: MAX_SPRAY }, () => new THREE.Vector4(0, -1000, 0, 1)),    // centre, radius along x
    sprayInfo: Array.from({ length: MAX_SPRAY }, () => new THREE.Vector4(0, 0.2, 1, 0)),      // strength, horizon, radius y, kind (0 plume, 1 curtain, 2 boil)
    sprayShape: Array.from({ length: MAX_SPRAY }, () => new THREE.Vector4(1, 0, 1, 0)),       // radius z, seed, wind toward x
    sprayFlow: Array.from({ length: MAX_SPRAY }, () => new THREE.Vector4(1, 1, 1, 0)),        // how far its lumps are drawn out along x, y, z; droop
    // In the plane's own frame (+x its left wing, +z its nose): centre and strength, then half sizes and the
    // slope (up per metre toward +x) along which each is drawn out.
    tongueData: Array.from({ length: MAX_TONGUES }, () => new THREE.Vector4(0, -1000, 0, 0)),
    tongueShape: Array.from({ length: MAX_TONGUES }, () => new THREE.Vector4(1, 1, 1, 0)),
    bankData: Array.from({ length: MAX_BANKS }, () => new THREE.Vector4(0, -1e6, 100, 50)),   // x, z, half width, half length
    bankInfo: Array.from({ length: MAX_BANKS }, () => new THREE.Vector4(0, 0, 0, 0)),         // top, strength
  };
}

/**
 * A small tileable block of solid noise, baked once at start-up. On the CPU on purpose: it is tiny (64³), takes
 * a quarter of a second, and is the same on every machine.
 *   R billows (value noise swollen by cells)   G lumps (cells, two sizes)   B fine soft grain   A a slow field for curling
 */
function createSolidNoise() {
  const N = 64;
  const random = mulberry32(917);
  const filled = (n) => { const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = random(); return t; };

  const value = (P) => {
    const t = filled(P * P * P);
    return (u, v, w) => {
      const x = u * P, y = v * P, z = w * P;
      const xi = x | 0, yi = y | 0, zi = z | 0;
      let fx = x - xi, fy = y - yi, fz = z - zi;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
      const x1 = (xi + 1) % P, y0 = yi * P, y1 = ((yi + 1) % P) * P, z0 = zi * P * P, z1 = ((zi + 1) % P) * P * P;
      const a = t[z0 + y0 + xi] + (t[z0 + y0 + x1] - t[z0 + y0 + xi]) * fx;
      const b = t[z0 + y1 + xi] + (t[z0 + y1 + x1] - t[z0 + y1 + xi]) * fx;
      const c = t[z1 + y0 + xi] + (t[z1 + y0 + x1] - t[z1 + y0 + xi]) * fx;
      const d = t[z1 + y1 + xi] + (t[z1 + y1 + x1] - t[z1 + y1 + xi]) * fx;
      const e = a + (b - a) * fy;
      return e + (c + (d - c) * fy - e) * fz;
    };
  };
  const cells = (C) => {
    const pts = filled(C * C * C * 3);
    const wrap = (i) => (i < 0 ? i + C : i >= C ? i - C : i);
    return (u, v, w) => {
      const px = u * C, py = v * C, pz = w * C;
      const ix = px | 0, iy = py | 0, iz = pz | 0;
      let best = 9;
      for (let dz = -1; dz <= 1; dz++) {
        const cz = wrap(iz + dz) * C * C;
        for (let dy = -1; dy <= 1; dy++) {
          const cy = wrap(iy + dy) * C;
          for (let dx = -1; dx <= 1; dx++) {
            const k = (cz + cy + wrap(ix + dx)) * 3;
            const ex = ix + dx + pts[k] - px, ey = iy + dy + pts[k + 1] - py, ez = iz + dz + pts[k + 2] - pz;
            const d = ex * ex + ey * ey + ez * ez;
            if (d < best) best = d;
          }
        }
      }
      return Math.max(0, 1 - Math.sqrt(best));
    };
  };

  const v4 = value(4), v8 = value(8), v16 = value(16), v4b = value(4), v8b = value(8), v8c = value(8), v16c = value(16), v32c = value(32);
  const c4 = cells(4), c8 = cells(8), c16 = cells(16);
  const channels = [0, 1, 2, 3].map(() => new Float32Array(N * N * N));
  for (let z = 0, i = 0; z < N; z++) {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++, i++) {
        const u = (x + 0.5) / N, v = (y + 0.5) / N, w = (z + 0.5) / N;
        channels[0][i] = (v4(u, v, w) + v8(u, v, w) * 0.5 + v16(u, v, w) * 0.25) / 1.75 * 0.72 + c4(u, v, w) * 0.28;
        channels[1][i] = c8(u, v, w) * 0.65 + c16(u, v, w) * 0.35;
        channels[2][i] = (v8c(u, v, w) + v16c(u, v, w) * 0.65 + v32c(u, v, w) * 0.4) / 2.05;
        channels[3][i] = (v4b(u, v, w) + v8b(u, v, w) * 0.45) / 1.45;
      }
    }
  }
  const data = new Uint8Array(N * N * N * 4);
  for (let c = 0; c < 4; c++) {
    // Stretch each channel so that all but the extreme two hundredths span 0..1: its median sits near a half.
    const sorted = channels[c].slice().sort();
    const lo = sorted[Math.floor(sorted.length * 0.02)], hi = sorted[Math.floor(sorted.length * 0.98)];
    for (let i = 0; i < N * N * N; i++) data[i * 4 + c] = Math.round(255 * Math.min(1, Math.max(0, (channels[c][i] - lo) / (hi - lo))));
  }
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

export function createFjordPost({ renderer, scene, camera, atmosphere, textures, fieldTexture, mist, clock, grade: gradeOptions = {} }) {
  const u = atmosphere.uniforms;
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera, { samples: 4 });
  const color = scenePass.getTextureNode('output');
  const depth = scenePass.getTextureNode('depth');
  const near = uniform(camera.near), far = uniform(camera.far);

  const invProj = uniform(new THREE.Matrix4());
  const camWorld = uniform(new THREE.Matrix4());
  const camPos = uniform(new THREE.Vector3());
  const spray = uniformArray(mist.sprayData);
  const sprayInfo = uniformArray(mist.sprayInfo);
  const sprayShape = uniformArray(mist.sprayShape);
  const sprayFlow = uniformArray(mist.sprayFlow);
  // The spray shot's own look (0 for every other camera, whose spray stays as it was).
  const through_ = uniform(0);
  const sprayCount = uniform(0, 'int');
  const banks = uniformArray(mist.bankData);
  const bankInfo = uniformArray(mist.bankInfo);

  const noise = texture(textures.noise);
  const solid = texture3D(createSolidNoise());
  const field = texture(fieldTexture);

  /** View-space unit direction through screen position q. */
  const viewDirAt = (q) => {
    const h = invProj.mul(vec4(q.x.mul(2).sub(1), float(1).sub(q.y).mul(2).sub(1), 0.5, 1));
    return normalize(h.xyz.div(h.w));
  };
  /** Metres from the camera to whatever the scene drew at q. */
  const distAt = (q) => perspectiveDepthToViewZ(depth.sample(q).x, near, far).div(viewDirAt(q).z);

  // Henyey-Greenstein, scaled so an even scatterer reads 1.
  const hg = (c, k) => float(1 - k * k).div(pow(float(1 + k * k).sub(c.mul(2 * k)), 1.5));
  /** One look-up of the solid noise (its finest level: these are only ever read coarser than a pixel). */
  const grain = (at) => solid.sample(at).level(0);
  /** What is left of a soft shape once noise `e` (0..1) has eaten into it: thin parts break up, thick parts hold. */
  const eroded = (shape, e) => shape.sub(e).div(float(1).sub(e).max(0.05)).clamp(0, 1);

  const march = Fn(() => {
    const q = screenUV;
    const dirView = viewDirAt(q).toVar();
    const rd = normalize(camWorld.mul(vec4(dirView, 0)).xyz).toVar();
    const ro = camPos;
    const d = depth.sample(q).x;
    const sceneDist = d.greaterThanEqual(0.999999).select(float(6000), distAt(q)).toVar();
    // A 4 x 4 ordered pattern, steady from frame to frame: every 4 x 4 block of rays holds all sixteen offsets, so
    // the 4 x 4 blur that follows cancels the pattern completely (noise with no fixed period left a weave in the fog).
    const bayer2 = (a) => fract(a.x.mul(0.5).add(a.y.mul(a.y).mul(0.75)));
    const pixel = floor(screenCoordinate.xy);
    const jitter = bayer2(floor(pixel.mul(0.5))).mul(0.25).add(bayer2(pixel)).add(1 / 32).toVar();

    const cosSun = dot(rd, u.sunDir).toVar();
    const phase = min(hg(cosSun, 0.6).mul(0.55).add(hg(cosSun, 0.1).mul(0.45)), float(2.7)).toVar();
    const skyAmbient = u.mid.mul(0.52).add(u.zenith.mul(0.22)).add(u.horizonAway.mul(0.34)).toVar();
    const sunBase = u.sunColor.mul(u.sunIntensity).mul(u.sunVisible).mul(mist.sun).mul(0.105).toVar();
    const air = atmosphere.hazeColor(rd).toVar();

    const scatter = vec3(0).toVar();
    const trans = float(1).toVar();

    // ------------------------------------------------------------ the fog lying on the water
    // Where the ray meets the water it goes on in the mirror: the same layer, seen upside down. So the fog's
    // reflection is the fog itself, and hides in the mirror what it hides above it.
    const hitY = ro.y.add(rd.y.mul(sceneDist));
    const onWater = rd.y.lessThan(-0.0015).and(sceneDist.lessThan(5000)).and(abs(hitY).lessThan(sceneDist.mul(0.0007).add(0.45))).toVar();
    // How much of what the water shows there is its mirror (Fresnel, as the water itself uses it).
    const mirrorShare = float(0.022).add(float(0.978).mul(pow(float(1).add(min(rd.y, 0)).clamp(0, 1), 5))).mul(0.9).toVar();
    const safeY = abs(rd.y).lessThan(1e-4).select(float(1e-4), rd.y);
    const ta = float(-0.6).sub(ro.y).div(safeY), tb = mist.ceiling.sub(ro.y).div(safeY);
    const t0 = max(min(ta, tb), 0).toVar();
    const direct = min(min(max(ta, tb), sceneDist), t0.add(FOG_REACH)).toVar();
    // The mirrored leg runs until it has climbed out of the layer again.
    const climbed = mist.ceiling.add(ro.y).div(rd.y.negate().max(0.0015));
    const t1 = onWater.select(min(min(climbed, sceneDist.add(520)), t0.add(FOG_REACH)), direct).toVar();
    const directTrans = float(1).toVar();
    If(t1.greaterThan(t0).and(mist.amount.greaterThan(0.001)), () => {
      const at = t0.toVar();
      // A steep view crosses the thin layer in a short run: cap the step by that run, or two or three long
      // steps would be all that sample it and its patches would come out as smooth blobs.
      const finest = max(direct.sub(t0).max(0).div(14), float(3)).toVar();
      Loop({ start: int(0), end: int(FOG_STEPS + MIRROR_STEPS), type: 'int', condition: '<', name: 'i' }, () => {
        If(at.greaterThanEqual(t1).or(trans.lessThan(0.025)), () => { Break(); });
        const below = onWater.and(at.greaterThanEqual(sceneDist.sub(0.03))).toVar();
        // Short steps near the lens (wisps a few metres across must be caught), long ones far away.
        const ds = min(min(max(at.mul(0.15), float(2.5)), finest), t1.sub(at)).toVar();
        // No step straddles the water (the two legs are weighted differently), and the mirrored leg, seen only
        // dimly and softly, is taken in a few long ones.
        If(onWater.and(below.not()), () => { ds.assign(min(ds, sceneDist.sub(at).max(0.025))); });
        If(below, () => { ds.assign(min(max(t1.sub(sceneDist).div(MIRROR_STEPS), 3), t1.sub(at))); });
        const t = at.add(ds.mul(jitter)).toVar();
        at.addAssign(ds);
        const straight = ro.add(rd.mul(t)).toVar();
        const p = vec3(straight.x, abs(straight.y), straight.z).toVar();
        const map = field.sample(fieldUV(p.xz)).level(0).toVar();
        // How thick it lies here: one field, thicker and thinner, a little more along the shores.
        const lying = fogField(noise, map, p.xz, clock, mist.band);
        const { drift, broken, wide } = lying;
        const cover = lying.cover;
        // A lens lying low on the water looks out through a clear patch.
        cover.mulAssign(fogClearing(mist.clearing, mist.aside, p.xz, ro.xz));
        // (Thin round the ferry too: she is meant to be seen.)
        cover.mulAssign(smoothstep(45, 165, length(p.xz.sub(boat.pos))).mul(0.82).add(0.18));
        // A low top, gently higher where it is thick.
        const height = mist.top.mul(cover.mul(0.22).add(broken.sub(0.5).mul(0.16)).add(0.22).max(0.12)).toVar();
        // (Along the shores, seen from far off or from the water, its top rises and sinks: never a ruled band.)
        height.mulAssign(mix(float(1), broken.mul(1.15).add(0.43), mist.band));
        // Where it swells up into the plane's path. The outline is pushed about by the same fields.
        const swell = float(0).toVar();
        const trail = float(0).toVar();
        Loop({ start: int(0), end: int(MAX_BANKS), type: 'int', condition: '<', name: 'b' }, ({ b }) => {
          const place = banks.element(b);
          const size = bankInfo.element(b);
          const away = length(p.xz.sub(place.xy).div(place.zw)).add(broken.sub(0.5).mul(0.9)).add(wide.sub(0.5).mul(0.5));
          const w = smoothstep(1.2, 0.2, away).mul(size.y).toVar();
          swell.assign(max(swell, w));
          // Along the line itself torn fog always stands, so the plane never slips through a gap.
          const across = length(vec2(p.x.sub(size.z).div(24), p.y.sub(size.w.sub(0.7)).div(7.5)));
          const along = abs(p.z.sub(place.y)).div(place.w);
          trail.assign(max(trail, smoothstep(1.0, 0.3, across).mul(smoothstep(1.35, 0.55, along)).mul(size.y)));
          height.assign(max(height, size.x.mul(smoothstep(0.0, 0.85, w)).mul(broken.mul(0.34).add(0.83))));
        });
        // Never up into the eye line: seen from above, it lies on the water.
        height.assign(min(height, mist.eye));
        cover.assign(max(cover, swell.mul(0.92)));

        const density = float(0).toVar();
        const rise = p.y.div(height).toVar();
        If(cover.greaterThan(0.004).and(rise.lessThan(1.3)), () => {
          // A level foot lying on the water, full below, thinning away to a soft top. (Held clear of the water it
          // left a dark ruled seam between the fog and its reflection.)
          const body = cover.mul(smoothstep(1.3, 0.4, rise)).mul(smoothstep(-1.4, 1.3, p.y)).toVar();
          const wind = vec3(drift.x, clock.mul(-0.17), drift.y);
          // Solid noise, nearly the same size every way (never drawn out into level stripes): soft masses...
          const big = grain(p.add(wind.mul(1.6)).mul(vec3(1 / 64, 1 / 32, 1 / 64))).toVar();
          // ...and curling wisps a few metres across, read through them so they bend and fold.
          const curl = vec3(big.a.sub(0.5), big.a.sub(0.5).mul(0.6), big.b.sub(0.5));
          // Fine detail only where the steps are short enough to hold it; beyond, its average.
          const sharp = smoothstep(21, 8, ds).toVar();
          const lumps = float(0.5).toVar();
          If(sharp.greaterThan(0.01), () => {
            const small = grain(p.add(wind.mul(2.9)).mul(vec3(1 / 24, 1 / 17, 1 / 32)).add(curl.mul(0.24))).toVar();
            lumps.assign(mix(float(0.5), small.g.mul(0.46).add(small.r.mul(0.54)), sharp));
          });
          const bite = float(1).sub(big.r).mul(0.56).add(float(1).sub(lumps).mul(0.44)).toVar();
          const thick = eroded(body, bite.mul(mix(float(0.86), float(0.7), mist.band)));
          // A faint bed under the wisps ties them into one layer.
          density.assign(thick.mul(mist.band.mul(0.25).add(1)).add(body.mul(mix(float(0.07), float(0.11), mist.band))).mul(mix(float(0.028), float(0.0078), swell)));
        });
        If(trail.greaterThan(0.003).and(t.lessThan(150)).and(t.greaterThan(7)), () => {
          // Torn fog a few metres across along the line: ragged clumps with clear air between, which stream past
          // the lens and cross in front of the wings and floats.
          const stir = vec3(drift.x.mul(3.0), clock.mul(-0.5), drift.y.mul(1.5));
          const slow = grain(p.add(stir).mul(vec3(1 / 40, 1 / 30, 1 / 32)).add(0.37)).toVar();
          const twist = vec3(slow.a.sub(0.5), slow.g.sub(0.5), slow.b.sub(0.5));
          const fine = grain(p.add(stir.mul(1.7)).mul(vec3(1 / 14, 1 / 11, 1 / 16)).add(twist.mul(0.34))).toVar();
          const lump = slow.r.mul(0.48).add(fine.g.mul(0.24)).add(fine.r.mul(0.28));
          // Gathered in clumps with clear air between: one wing goes into a clump while the other stays clear. (None
          // right against the lens, where it would only lay an even veil over everything.)
          const torn = smoothstep(0.52, 0.72, lump.add(trail.sub(1).mul(0.28))).mul(smoothstep(0.34, 0.62, slow.r));
          density.addAssign(mix(float(0.05), torn, smoothstep(17, 6, ds)).mul(trail).mul(0.135)
            .mul(smoothstep(150, 80, t)).mul(smoothstep(7, 18, t)));
        });
        density.mulAssign(mist.amount);

        const a = float(1).sub(exp(density.mul(ds).negate())).toVar();
        // Fog in the cliffs' shadow stays blue; where the sun gets in it glows. Its top and its torn edges take the
        // sun full; its foot and heart lie in its own shade: that is what draws the top of the layer.
        const lit = smoothstep(map.r.sub(0.012), map.r.add(0.02), u.sunTan.add(p.y.mul(0.0007)));
        const up = rise.clamp(0, 1);
        const open = smoothstep(0.05, 0.95, up.add(float(1).sub(density.mul(18).clamp(0, 1)).mul(0.4))).mul(0.84).add(0.3);
        // (A bank looked into toward the sun would glare like a lamp: there its glow is held back.)
        const own = skyAmbient.mul(up.mul(0.4).add(0.66)).add(sunBase.mul(min(phase, float(2.7).sub(max(swell, trail).clamp(0, 1).mul(1.3)))).mul(lit).mul(open).mul(float(1.1).sub(max(swell, trail).clamp(0, 1).mul(0.38))));
        // (Far off it melts into the haze: a sunlit patch a kilometre away stood out as a glowing blob.)
        const light = mix(air, own, exp(u.fogDensity.mul(t.sub(90).max(0)).mul(-3.2)));
        scatter.addAssign(light.mul(a).mul(trans).mul(below.select(mirrorShare, float(1))));
        trans.mulAssign(float(1).sub(a));
        If(below.not(), () => { directTrans.assign(trans); });
      });
    });
    // The fog seen in the water dims only the mirrored part of the picture there.
    If(onWater, () => {
      trans.assign(directTrans.mul(mix(float(1), trans.div(directTrans.max(1e-3)).clamp(0, 1), mirrorShare)));
    });

    // ------------------------------------------------------------ spray off the great falls and blown across the way
    const sprayScatter = vec3(0).toVar();
    const sprayTrans = float(1).toVar();
    // Droplets throw light forward: against the sun spray burns, edges first.
    const sprayPhase = min(hg(cosSun, 0.7).mul(0.6).add(hg(cosSun, -0.15).mul(0.4)), float(3.1)).toVar();
    // Broken water is white: far paler than the dawn that lights it. In the sun's full colour it read as dust.
    // (Flown through, it is seen against the sunrise: looking toward the sun it takes more of its warm colour.)
    const waterSun = mix(sunBase, vec3(dot(sunBase, vec3(0.25, 0.6, 0.15))),
      float(0.56).sub(pow(max(cosSun, 0), 4).mul(through_).mul(0.34))).toVar();
    // A rainbow stands 40-42 degrees round the point opposite the sun (in the plumes, where the sun gets in).
    const bowAngle = acos(dot(rd, u.sunDir.negate()).clamp(-1, 1));
    const bowBand = bowAngle.sub(0.723).div(0.018);
    const bowHue = bowAngle.sub(0.723).div(0.03).add(0.5).clamp(0, 1);
    const rainbow = vec3(smoothstep(0.35, 0.85, bowHue), float(1).sub(abs(bowHue.sub(0.5)).mul(2.2)).clamp(0, 1), smoothstep(0.65, 0.15, bowHue))
      .mul(exp(bowBand.mul(bowBand).negate())).mul(u.sunColor).mul(u.sunIntensity).mul(u.sunVisible).mul(0.085).toVar();
    Loop({ start: int(0), end: sprayCount, type: 'int', condition: '<', name: 's' }, ({ s }) => {
      const centre = spray.element(s);
      const info = sprayInfo.element(s);
      const shapeOf = sprayShape.element(s);
      const flow = sprayFlow.element(s);
      const radius = vec3(centre.w, info.z, shapeOf.x);
      const oc = ro.sub(centre.xyz).div(radius).toVar();
      const dd = rd.div(radius).toVar();
      const A = dot(dd, dd), B = dot(oc, dd), C = dot(oc, oc).sub(1);
      const disc = B.mul(B).sub(A.mul(C)).toVar();
      If(disc.greaterThan(0).and(sprayTrans.greaterThan(0.02)), () => {
        const root = sqrt(disc);
        const enter = max(B.negate().sub(root).div(A), 0).toVar();
        const leave = min(B.negate().add(root).div(A), sceneDist).toVar();
        If(leave.greaterThan(enter), () => {
          const span = leave.sub(enter).toVar();
          const lit = smoothstep(info.y.sub(0.02), info.y.add(0.03), u.sunTan.add(0.012)).toVar();
          const clear = exp(u.fogDensity.mul(length(centre.xyz.sub(ro)).sub(90).max(0)).mul(-1.2)).toVar();
          // 0 a plume rolling out from a fall's foot, 1 spray blown across the way, 2 the boil where it lands.
          const boil = step(1.5, info.w).toVar();
          const curtain = step(0.5, info.w).mul(boil.oneMinus()).toVar();
          const wind = shapeOf.z;
          const seed = vec3(shapeOf.y, shapeOf.y.mul(1.7), shapeOf.y.mul(2.9));
          // The billows' size goes with the size of the cloud: small ones where it boils, great ones where it rolls.
          const tile = info.z.mul(2.1).clamp(17, 40).toVar();
          // Billows roll out over the water and sink; only the boil is thrown upward. Never streaming up like flame.
          const move = vec3(wind.mul(clock).mul(mix(mix(float(-3.2), float(-5.0), curtain), float(-6.5), boil)),
            clock.mul(mix(mix(float(2.3), float(3.4), curtain), float(-3.6), boil)), clock.mul(-0.8)).toVar();
          // Torn spray: its lumps drawn out along the fall or along the wind, and drooping as they go.
          const torn = max(flow.x, flow.y).sub(1).clamp(0, 1).toVar();
          const drawn = (at) => vec3(at.x.div(flow.x), at.y.add(at.x.mul(flow.w)).div(flow.y), at.z.div(flow.z));
          const prev = enter.toVar();
          // A volume seen from far off needs fewer samples than one the lens is in.
          const steps = int(mix(float(SPRAY_STEPS), float(SPRAY_STEPS_FAR), smoothstep(90, 380, length(centre.xyz.sub(ro))))).toVar();
          Loop({ start: int(0), end: steps, type: 'int', condition: '<', name: 'k' }, ({ k }) => {
            If(sprayTrans.lessThan(0.03), () => { Break(); });
            // Closer steps toward the near end of the chord.
            const next = enter.add(span.mul(pow(float(k).add(1).div(float(steps)), 1.3))).toVar();
            const ds = next.sub(prev).toVar();
            const t = prev.add(ds.mul(jitter)).toVar();
            prev.assign(next);
            const p = ro.add(rd.mul(t)).toVar();
            const rel = p.sub(centre.xyz).toVar();
            const local = rel.div(radius).toVar();
            const shell = length(local).toVar();
            If(shell.lessThan(1), () => {
              // (Measured from the cloud's own middle, so the moving floating origin never shifts the billows.)
              const q3 = drawn(rel.add(move)).toVar();
              const big = grain(q3.mul(vec3(1, 1.2, 1)).div(tile).add(seed)).toVar();
              const curl = big.a.sub(0.5);
              // The outline is not the ellipsoid's: the big noise heaves it out in rounded billows and bites it
              // back in bays. A flatter underside. It closes inside the clipping shell, so no edge is ever cut.
              const push = vec3(big.a.sub(0.5), big.g.sub(0.5), big.b.sub(0.5)).mul(vec3(0.8, 0.6, 0.8)).mul(torn.mul(0.5).add(1));
              const domed = vec3(local.x, local.y.mul(local.y.lessThan(0).select(float(0.72), float(1))), local.z);
              const reach = length(domed.add(push));
              const body = smoothstep(1.02, 0.34, reach).mul(smoothstep(1.0, 0.74, shell)).toVar();
              If(body.greaterThan(0.002), () => {
                // Cauliflower: rounded lumps on the lumps.
                const mid = grain(q3.mul(vec3(1, 1.15, 1)).div(tile.mul(0.47)).add(vec3(curl.mul(0.6), curl.mul(0.45), curl.mul(0.35)))).toVar();
                const bite = float(1).sub(big.r).mul(0.5).add(float(1).sub(mid.g).mul(0.5)).add(local.y.max(0).mul(0.28));
                const thick = eroded(body, bite.mul(torn.mul(0.2).add(0.96)).min(0.97)).toVar();
                // Granular: thousands of little knots of water, seen only near enough to be told apart.
                // (and not within a few metres, where the same knots would look like static on the picture)
                const close = smoothstep(135, 50, t).mul(smoothstep(3, 20, t));
                If(close.greaterThan(0.01).and(thick.greaterThan(0.002)), () => {
                  const knots = grain(q3.div(tile.mul(0.17)).add(curl.mul(0.9))).toVar();
                  thick.mulAssign(mix(float(1), smoothstep(0.22, 0.82, knots.r.mul(0.5).add(knots.g.mul(0.5))).mul(2.0).add(0.04), close));
                });
                // The heart of the blown spray, where the lens goes through: thick enough to white it out a moment.
                const heart = smoothstep(0.62, 0.12, length(local.mul(vec3(1.15, 1.25, 1.5)))).mul(curtain).mul(through_.mul(-0.8).add(1));
                thick.addAssign(heart.mul(smoothstep(0.42, 0.8, mid.g)).mul(0.22));
                // Densest low down and toward the fall it is torn from; it thins away upward and downwind.
                const spent = smoothstep(-0.65, 0.9, local.y).mul(0.66).add(smoothstep(-0.2, 1.0, local.x.mul(wind)).mul(0.36));
                // (A plume or apron right at the lens is only a smooth smear on it, so it fades there.)
                const sigma = thick.mul(info.x).mul(mix(mix(float(0.1), float(0.082), curtain), float(0.2), boil))
                  .mul(float(1).sub(spent).max(0.12)).mul(smoothstep(-1.0, 1.6, p.y))
                  .mul(mix(smoothstep(12, 42, t), float(1), curtain.max(boil)))
                  // (In the spray shot nothing stands thick right at the glass: what the lens meets there is drawn
                  // as streaks and drops, not as a flat fill.)
                  .mul(mix(float(1), smoothstep(6, 34, t), through_.mul(boil.oneMinus()))).toVar();
                If(sigma.greaterThan(0.001), () => {
                  // How much of the sun gets in this far: one look toward it through the same lumps. Bright rims and
                  // sunlit shoulders against grey-blue hollows are what give the cloud its form against the light.
                  const toSun = rel.add(u.sunDir.mul(tile.mul(0.17))).add(vec3(0, 2.5, 0)).toVar();
                  const ahead = smoothstep(1.05, 0.2, length(toSun.div(radius)));
                  const over = grain(drawn(toSun.add(move)).mul(vec3(1, 1.2, 1)).div(tile).add(seed));
                  const above = eroded(ahead, float(1).sub(over.r).mul(0.7).add(0.16));
                  const sunIn = exp(above.mul(info.x.min(1.4)).mul(-4.4));
                  // The thick heart takes less of the sky as well as less of the sun.
                  const own = skyAmbient.mul(local.y.mul(0.22).add(0.66)).mul(float(1).sub(thick.clamp(0, 1).mul(0.32)))
                    .add(waterSun.mul(lit).mul(sprayPhase.mul(sunIn.mul(1.72).add(0.05)).add(sunIn.mul(0.5))))
                    .mul(boil.mul(0.2).add(1)).add(skyAmbient.mul(boil.mul(0.22)));
                  const a = float(1).sub(exp(sigma.mul(ds).negate())).toVar();
                  sprayScatter.addAssign(mix(air, own.add(rainbow.mul(lit).mul(curtain.oneMinus())), clear).mul(a).mul(sprayTrans));
                  sprayTrans.mulAssign(float(1).sub(a));
                });
              });
            });
          });
        });
      });
    });

    const total = trans.mul(sprayTrans);
    const inscatter = scatter.mul(sprayTrans.add(1).mul(0.5)).add(sprayScatter.mul(trans.add(1).mul(0.5)));
    return vec4(inscatter, total);
  })();

  const raw = rtt(march, null, null, { type: THREE.HalfFloatType, resolutionScale: 0.5 });
  const texel = uniform(new THREE.Vector2(1 / 960, 1 / 540));

  // A depth-aware 4 x 4 blur at half resolution, across then down: it takes the ray jitter's pattern out.
  const blur = (source, ax, ay) => rtt(Fn(() => {
    const q = screenUV;
    const here = distAt(q).toVar();
    const sum = vec4(0).toVar();
    const weight = float(0).toVar();
    for (let i = -2; i <= 1; i++) {
      const at = q.add(texel.mul(vec2(i * ax, i * ay))).toVar();
      // (Equal weights wherever the surface is merely sloping away, as water is to a low eye: unequal ones left
      // the ray jitter in the picture as a fine weave. Only a real step in depth is held out.)
      const k = float(1).div(abs(distAt(at).sub(here)).div(here.add(1)).sub(0.055).max(0).mul(60).add(1));
      sum.addAssign(source.sample(at).mul(k));
      weight.addAssign(k);
    }
    return sum.div(weight);
  })(), null, null, { type: THREE.HalfFloatType, resolutionScale: 0.5 });
  const half = blur(blur(raw, 1, 0), 0, 1);

  // The seaplane (render space; w = the radius that holds all of it and nothing else): whatever lies in front
  // of it may take only so much of it, and in spray its sunward edges catch the light.
  const subject = uniform(new THREE.Vector4(0, -1000, 0, 9.4));
  // At least this much of the airframe always comes through: wisps of fog may hide nearly half of it as it ploughs
  // through them; spray, which bleached it to a ghost, only a quarter.
  const held = uniform(0.58);
  const veilMost = uniform(20);                     // the brightest that veil may be (in spray: no brighter than soft grey)
  const rim = uniform(0);                           // how strongly its edges burn (only in spray)
  const sunStep = uniform(new THREE.Vector2(0, -0.002));   // two or three pixels toward the sun on screen
  // The drops of water are drawn after the fog and spray, at full size, so they stay crisp in front of it.
  const overlay = new THREE.Scene();
  const overlayPass = pass(overlay, camera, { samples: 0 });
  const drops = overlayPass.getTextureNode('output');

  // ------------------------------------------------------------ torn spray about the seaplane
  // What the plane flies through: ragged tongues of broken water a few metres across, in front of it and behind
  // it, drawn at full size so their edges stay torn and sharp. Each tongue is a place in the plane's own frame
  // (clouds.js streams them back past it); what is in it is solid noise, drawn out along the airflow and drooping
  // away from the fall. It is cut through on a few shells round the lens. Where it lies across the airframe it is
  // nearly solid white water with a torn edge, and beside it the paint is untouched: never an even film.
  const planeToLocal = uniform(new THREE.Matrix4());
  // The ones that are there, packed to the front each frame (see render).
  const tongueNow = Array.from({ length: MAX_TONGUES }, () => new THREE.Vector4(0, -1000, 0, 0));
  const shapeNow = Array.from({ length: MAX_TONGUES }, () => new THREE.Vector4(1, 1, 1, 0));
  const tongues = uniformArray(tongueNow);
  const tongueShapes = uniformArray(shapeNow);
  const tongueCount = uniform(0, 'int');
  const tongueRect = uniform(new THREE.Vector4(1, 1, 0, 0));   // where on screen they can be at all
  const tongueDrift = uniform(0);                              // metres the water in them has travelled
  const flowAlong = uniform(new THREE.Vector3(-1, 0, 0)), flowUp = uniform(new THREE.Vector3(0, 1, 0)), flowSide = uniform(new THREE.Vector3(0, 0, 1));
  const sunFlow = uniform(new THREE.Vector3(0, 0, 1));         // toward the sun, in that frame
  const tongueShade = uniform(0.2);                            // the cliff-shadow angle where they are
  const slices = uniformArray(SLICES, 'float');

  const nearSpray = Fn(() => {
    const q = screenUV;
    const light = vec3(0).toVar();
    const clearness = float(1).toVar();
    const inRect = q.x.greaterThan(tongueRect.x).and(q.x.lessThan(tongueRect.z)).and(q.y.greaterThan(tongueRect.y)).and(q.y.lessThan(tongueRect.w));
    If(tongueCount.greaterThan(0).and(inRect), () => {
      const here = distAt(q).toVar();
      const rd = normalize(camWorld.mul(vec4(viewDirAt(q), 0)).xyz).toVar();
      const eye = planeToLocal.mul(vec4(camPos, 1)).xyz.toVar();
      const ray = planeToLocal.mul(vec4(rd, 0)).xyz.toVar();
      const toPlane = length(eye).toVar();
      const cosSun = dot(rd, u.sunDir).toVar();
      const forward = min(hg(cosSun, 0.7).mul(0.6).add(hg(cosSun, -0.15).mul(0.4)), float(3.1)).toVar();
      const skyAmbient = u.mid.mul(0.52).add(u.zenith.mul(0.22)).add(u.horizonAway.mul(0.34)).toVar();
      const sunRaw = u.sunColor.mul(u.sunIntensity).mul(u.sunVisible).mul(mist.sun).mul(0.105).toVar();
      // (Backlit, it takes the sunrise's own warmth, most of all looking toward the sun.)
      const sunWater = mix(sunRaw, vec3(dot(sunRaw, vec3(0.25, 0.6, 0.15))).mul(vec3(1.08, 1.0, 0.86)),
        float(0.4).sub(pow(max(cosSun, 0), 5).mul(0.26))).toVar();
      const tongueLit = smoothstep(tongueShade.sub(0.02), tongueShade.add(0.03), u.sunTan.add(0.012)).toVar();
      Loop({ start: int(0), end: int(SLICES.length), type: 'int', condition: '<', name: 'j' }, ({ j }) => {
        const t = toPlane.add(slices.element(j)).toVar();
        const open = smoothstep(-0.2, 0.9, here.sub(t)).toVar();
        If(t.greaterThan(4).and(open.greaterThan(0.001)).and(clearness.greaterThan(0.04)), () => {
          const l = eye.add(ray.mul(t)).toVar();
          const env = float(0).toVar();
          Loop({ start: int(0), end: tongueCount, type: 'int', condition: '<', name: 'w' }, ({ w }) => {
            const place = tongues.element(w);
            const form = tongueShapes.element(w);
            const off = l.sub(place.xyz).toVar();
            off.y.subAssign(off.x.mul(form.w));
            const away = length(off.div(form.xyz));
            env.assign(max(env, smoothstep(1.3, 0.25, away).mul(place.w)));
          });
          If(env.greaterThan(0.015), () => {
            // Its own frame: along the way the water is travelling (blown off the fall, falling, and left behind),
            // and two ways square to that. Everything in it is drawn out along the first.
            const at = vec3(dot(l, flowAlong).sub(tongueDrift), dot(l, flowUp), dot(l, flowSide)).toVar();
            const big = grain(at.mul(vec3(1 / 24, 1 / 8.6, 1 / 11))).toVar();
            const bend = vec3(0, big.a.sub(0.5).mul(0.16), big.g.sub(0.5).mul(0.12)).toVar();
            const mid = grain(at.mul(vec3(1 / 9.5, 1 / 3.7, 1 / 4.6)).add(bend).add(0.31)).toVar();
            // Threads and knots of water, a hand to a few feet across: the grain its edges come apart into.
            const fine = grain(at.mul(vec3(1 / 3.9, 1 / 1.25, 1 / 1.6)).add(bend.mul(2.2))).toVar();
            const field_ = big.r.mul(0.5).add(mid.r.mul(0.34)).add(fine.r.mul(0.16)).toVar();
            // (The noise cuts the tongue to rags, but out at the rim of its envelope the noise alone must not hold a
            // piece up: there the threshold climbs above the noise's top, so every shred shrinks to nothing where
            // the envelope ends. Without it a whole peak of the noise was cut off there, body and all, as a sphere
            // is, and read as a hard round edge across the spray.)
            const edge = float(0.84).sub(env.mul(0.5)).add(float(1).sub(smoothstep(0.015, 0.2, env)).mul(0.22)).toVar();
            const thick = smoothstep(edge.sub(0.04), edge.add(0.2), field_).toVar();
            // Atomised water: knots of it with air between, most of all where it is thin, and the finest of it
            // a dust of specks no wider than a hand.
            const speck = grain(at.mul(vec3(1 / 1.7, 1 / 0.62, 1 / 0.8)).add(bend.mul(3.1)).add(0.57)).toVar();
            const knots = smoothstep(0.22, 0.78, fine.g.mul(0.5).add(speck.b.mul(0.28)).add(speck.r.mul(0.22))).toVar();
            const body = thick.mul(mix(knots.mul(1.7).add(0.06), knots.mul(0.36).add(0.8), thick)).clamp(0, 1).toVar();
            // A thin breath of it round the thick, which ties the tatters into one cloud.
            const a = body.mul(0.62).add(env.mul(env).mul(smoothstep(0.12, 0.85, mid.g)).mul(knots.mul(0.1).add(0.08))).mul(open).toVar();
            // Its side toward the sun: where the water thins out that way. That side burns; the other lies in the
            // tongue's own shade, grey-blue, which is what gives each its shape.
            const sunward = grain(at.add(sunFlow.mul(2.1)).mul(vec3(1 / 24, 1 / 8.6, 1 / 11))).r;
            const lit = big.r.sub(sunward).mul(2.4).add(0.55).clamp(0, 1).toVar();
            const own = skyAmbient.mul(mix(float(0.94), float(0.66), body))
              .add(sunWater.mul(tongueLit).mul(forward.mul(lit.mul(0.74).add(0.12)).add(lit.mul(0.36))
                // (thin water at its fringes lets the most light through)
                .add(forward.mul(body.oneMinus()).mul(0.16))))
              .mul(knots.mul(0.22).add(speck.g.mul(0.18)).add(0.8));
            light.addAssign(own.mul(a).mul(clearness));
            clearness.mulAssign(float(1).sub(a));
          });
        });
      });
    });
    return vec4(light, clearness);
  });

  const wetness = uniform(0);                        // how wet the airframe is, 0..1
  const hash3 = (c) => fract(sin(dot(c, vec3(127.1, 311.7, 74.7))).mul(43758.5453));

  // Depth-aware upsample, so the plane and the nearest rock keep clean edges in the mist.
  const composite = Fn(() => {
    const q = screenUV;
    const here = distAt(q).toVar();
    const base = q.div(texel).sub(0.5).floor().add(0.5).mul(texel).toVar();
    const f = q.sub(base).div(texel).clamp(0, 1).toVar();
    const sum = vec4(0).toVar();
    const weight = float(0).toVar();
    const add = (ox, oy, w) => {
      const at = base.add(texel.mul(vec2(ox, oy))).toVar();
      const there = distAt(at);
      const k = w.div(abs(there.sub(here)).div(here.add(1)).sub(0.03).max(0).mul(40).add(0.03));
      sum.addAssign(half.sample(at).mul(k));
      weight.addAssign(k);
    };
    add(0, 0, float(1).sub(f.x).mul(float(1).sub(f.y)).add(0.001));
    add(1, 0, f.x.mul(float(1).sub(f.y)).add(0.001));
    add(0, 1, float(1).sub(f.x).mul(f.y).add(0.001));
    add(1, 1, f.x.mul(f.y).add(0.001));
    const m = sum.div(weight);
    const through = m.a.toVar();
    const light = m.rgb.toVar();
    const rd = normalize(camWorld.mul(vec4(viewDirAt(q), 0)).xyz).toVar();
    const hit = camPos.add(rd.mul(here)).toVar();

    const airframe = step(length(hit.sub(subject.xyz)), subject.w).toVar();
    const glint = vec3(0).toVar();
    If(airframe.greaterThan(0.5), () => {
      // (A thin strut has no half-size sample of its own: without this it took on the spray of the far
      // background, and the airframe seemed to be made of glass.)
      const least = max(through, held).toVar();
      // Spray lit from behind is ten times as bright as dark red paint: even a quarter of it over the airframe
      // bleached it to salmon, so there its own light is held down as well as its share.
      const own = light.div(float(1).sub(through).max(0.001)).toVar();
      light.assign(own.mul(min(float(1), veilMost.div(luminance(own).max(1e-3)))).mul(float(1).sub(least)));
      through.assign(least);
      If(rim.greaterThan(0.01), () => {
        // A warm line of light along the edges that face the sun, bright at the very edge and falling off inward.
        const beside = smoothstep(4, 14, distAt(q.add(sunStep)).sub(here)).toVar();
        const further = smoothstep(4, 14, distAt(q.add(sunStep.mul(2.2))).sub(here)).toVar();
        const wider = smoothstep(4, 14, distAt(q.add(sunStep.mul(3.9))).sub(here)).toVar();
        const edge = beside.mul(0.74).add(further.mul(0.2)).add(wider.mul(0.06));
        const toward = pow(max(dot(rd, u.sunDir), 0), 4).mul(0.75).add(0.25).toVar();
        const sunLight = u.sunColor.mul(u.sunIntensity).mul(u.sunVisible).toVar();
        glint.assign(mix(sunLight, vec3(1.6, 0.9, 0.38).mul(luminance(sunLight)), 0.7).mul(edge.mul(edge)).mul(toward).mul(rim).mul(0.22));
        // The lit spray behind it spills a little round that edge.
        glint.addAssign(half.sample(q.add(sunStep.mul(6))).rgb.mul(further.mul(0.5).add(wider.mul(0.5))).mul(rim).mul(0.045));
      });
      If(wetness.greaterThan(0.01), () => {
        // Wet paint: a gloss where it is seen at a slant, and beads of water standing on it that catch the light.
        // (The surface's slant is read from the depth; at an edge, where that means nothing, it is left out.)
        const px = vec2(texel.x.mul(0.5), 0), py = vec2(0, texel.y.mul(0.5));
        const dx = distAt(q.add(px)).toVar(), dy = distAt(q.add(py)).toVar();
        const o = viewDirAt(q).mul(here).toVar();
        const ex = viewDirAt(q.add(px)).mul(dx).sub(o), ey = viewDirAt(q.add(py)).mul(dy).sub(o);
        const flat_ = smoothstep(0.5, 0.15, max(abs(dx.sub(here)), abs(dy.sub(here))));
        const facing = normalize(cross(ex, ey).add(vec3(0, 0, 1e-7))).toVar();
        const nv = dot(facing, o).greaterThan(0).select(facing.negate(), facing);
        const n = normalize(camWorld.mul(vec4(nv, 0)).xyz).toVar();
        const slant = pow(float(1).sub(dot(n, rd.negate()).clamp(0, 1)), 3).mul(flat_).toVar();
        const bounced = reflect(rd, n).toVar();
        const sunLight = u.sunColor.mul(u.sunIntensity).mul(u.sunVisible).toVar();
        const gloss = mix(u.horizonAway, u.zenith, bounced.y.clamp(0, 1)).mul(smoothstep(-0.15, 0.3, bounced.y)).mul(slant).mul(0.09)
          .add(sunLight.mul(pow(max(dot(bounced, u.sunDir), 0), 24)).mul(flat_).mul(0.018));
        const l = planeToLocal.mul(vec4(hit, 1)).xyz.toVar();
        // (Fine points where water stands on its curves, and runs of it drawn back along the airflow.)
        const cell = l.mul(vec3(27, 27, 16)).toVar();
        const pick = hash3(floor(cell));
        const bead = step(0.972, pick).mul(smoothstep(0.7, 0.2, length(fract(cell).sub(0.5))));
        const run = smoothstep(0.66, 0.9, grain(l.mul(vec3(1 / 1.3, 1 / 1.1, 1 / 9))).g);
        glint.addAssign(gloss.add(u.mid.mul(0.55).add(sunLight.mul(0.05)).mul(bead.mul(slant.mul(1.2).add(0.035)).add(run.mul(slant.add(0.015)).mul(0.2)))).mul(wetness));
      });
    });

    const seen = color.rgb.add(glint).toVar();
    // The ferry stands in the same air as the water round her: a little more of it than the haze alone gives, or
    // her white paint reads as a model set down on the picture.
    const off = hit.xz.sub(boat.pos).toVar();
    const along = abs(dot(off, boat.dir)), across = abs(off.x.mul(boat.dir.y).sub(off.y.mul(boat.dir.x)));
    If(along.lessThan(30).and(across.lessThan(9.5)).and(hit.y.greaterThan(0.35)).and(hit.y.lessThan(19)), () => {
      // (Only a little: any more and the haze, many times as bright as her black hull, bleached it to a ghost.)
      const veil = smoothstep(80, 520, here).mul(0.085);
      seen.assign(mix(seen, mix(atmosphere.hazeColor(rd), u.mid, 0.4).mul(0.6), veil));
    });

    const torn = nearSpray().toVar();
    // Over the airframe a tongue's thin skirts leave the paint clear (a thin white film over red made the plane
    // look bleached) and its dense body hides it altogether; between, it lies on the plane as on what is behind it
    // (made any whiter there, the plane's own shape showed in the spray like a piece of glass).
    If(airframe.greaterThan(0.5).and(torn.a.lessThan(0.995)), () => {
      const has = float(1).sub(torn.a);
      const made = mix(has.mul(smoothstep(0.1, 0.44, has)), float(0.98), smoothstep(0.58, 0.86, has));
      torn.assign(vec4(torn.rgb.mul(made.div(has.max(0.004))), float(1).sub(made)));
    });
    const picture = seen.mul(through).add(light).mul(torn.a).add(torn.rgb).toVar();
    // Drops are seen only in and just about the spray: over dry rock away from it they would be rain.
    const about = (ox, oy) => float(1).sub(half.sample(q.add(vec2(ox, oy))).a);
    const spread = max(max(about(0, 0), float(1).sub(torn.a).mul(2.5)),
      max(max(about(0.022, 0), about(-0.022, 0)), max(about(0, 0.038), about(0, -0.038))));
    // The drops are mostly in front of the spray, so it dims them only a little.
    const wet = drops.sample(q).rgb.mul(through.mul(0.4).add(0.6)).mul(torn.a.mul(0.4).add(0.6)).mul(smoothstep(0.025, 0.2, spread));
    // (Where a tongue lies over the airframe, what the lens's own spray does treats it as spray, not as paint.)
    return vec4(picture.add(wet), airframe.mul(smoothstep(0.25, 0.8, torn.a)));
  })();

  const mixed = rtt(composite, null, null, { type: THREE.HalfFloatType });

  // Bloom only on values well above white: the sun, its glitter, windows.
  const glow = bloom(mixed, 0.24, 0.6, 1.3);
  const cap = uniform(34);
  glow.highPassFn = ({ input, threshold, smoothWidth }) => {
    const v = luminance(input.rgb);
    const keep = min(float(1), cap.div(max(v, 1e-4)));
    return mix(vec4(0), vec4(input.rgb.mul(keep), input.a), smoothstep(threshold, threshold.add(smoothWidth), v));
  };

  // ------------------------------------------------------------ what flying into spray does to the lens
  const opened = uniform(1);
  const warm = uniform(new THREE.Vector3(1, 1, 1));
  const whiteout = uniform(0);        // 0..1: inside the thick of it
  const wet = uniform(0);             // 0..1: drops standing on the glass afterwards
  const wetAge = uniform(0);          // metres flown since they landed: they creep and thin out
  const aspect = uniform(16 / 9);
  const sunOnScreen = uniform(new THREE.Vector2(0, -1));   // from the seaplane toward the sun, on screen (y down)

  const hash2 = (cell, k) => fract(sin(dot(cell, vec2(127.1, 311.7)).add(k * 74.7)).mul(43758.5453));

  const lensed = Fn(() => {
    const q = screenUV;
    const bend = vec2(0).toVar();
    const lift = float(0).toVar();
    const soften = float(0).toVar();
    const rimmed = float(0).toVar();
    const spot = float(0).toVar();
    If(wet.greaterThan(0.002), () => {
      // Water on a lens is far inside its focus: soft blots that smear and brighten what is behind them, drawn
      // out from the middle by the air. One to a cell of a jittered grid, only a few cells holding one.
      const outward = normalize(q.sub(vec2(0.5, 0.47)).mul(vec2(aspect, 1)).add(vec2(1e-4, 0))).toVar();
      const layer = (cells, share, small, big, key) => {
        const place = vec2(q.x.mul(aspect), q.y.sub(wetAge.mul(0.00016 * key))).mul(cells).toVar();
        const cell = floor(place).toVar();
        const has = hash2(cell, key);
        const size = mix(float(small), float(big), hash2(cell, key + 1).pow(2)).toVar();
        const centre = vec2(hash2(cell, key + 2), hash2(cell, key + 3)).sub(0.5).mul(float(1).sub(size.mul(3.2)).max(0)).add(0.5);
        const o = fract(place).sub(centre).toVar();
        const along = dot(o, outward).toVar();
        const across = o.x.mul(outward.y.negate()).add(o.y.mul(outward.x)).toVar();
        // Drawn out and uneven: a fat head with a thinner tail toward the middle.
        const drawn = mix(float(1.08), hash2(cell, key + 4).mul(0.8).add(1.15), smoothstep(0, 22, wetAge));
        const waist = smoothstep(-1.6, 0.6, along.div(size.mul(drawn))).mul(0.55).add(0.45);
        const wobble = sin(along.mul(23).add(across.mul(19)).add(has.mul(31))).mul(0.05);
        const r = length(vec2(along.div(drawn), across.div(waist))).div(size).add(wobble);
        const held_ = smoothstep(share, share - 0.02, has).mul(smoothstep(0.0, 0.12, wet.sub(hash2(cell, key + 6).mul(0.8))));
        const there = smoothstep(1.12, 0.74, r).mul(held_);
        // A bead of water on the glass is a small lens of its own: what lies behind it comes through turned
        // over and shrunk, with a dark ring at its edge and one bright point toward the light.
        bend.addAssign(o.div(cells).mul(vec2(float(1).div(aspect), 1)).mul(-1.5).mul(there));
        lift.addAssign(there.mul(along.div(size.mul(drawn)).mul(0.5).add(0.55).clamp(0, 1)));
        soften.assign(max(soften, there));
        rimmed.assign(max(rimmed, there.mul(smoothstep(0.5, 0.96, r))));
        const lit_ = dot(normalize(o.add(vec2(1e-5, 0))), sunOnScreen);
        spot.assign(max(spot, smoothstep(0.3, 0.04, abs(r.sub(0.66))).mul(smoothstep(0.45, 0.98, lit_)).mul(held_)));
      };
      layer(6.5, 0.12, 0.07, 0.165, 1);
      layer(15, 0.075, 0.065, 0.17, 9);
    });
    const at = q.add(bend).clamp(0.001, 0.999);
    const here = mixed.sample(at).level(0).toVar();
    const c = here.rgb.toVar();
    const airframe = here.a.clamp(0, 1).toVar();   // 1 on the seaplane
    If(soften.greaterThan(0.001), () => {
      const px = vec2(0.0042, 0.0072);
      const flip = vec2(px.x, px.y.negate());
      const blurred = mixed.sample(at.add(px)).level(0).rgb.add(mixed.sample(at.sub(px)).level(0).rgb)
        .add(mixed.sample(at.add(flip)).level(0).rgb).add(mixed.sample(at.sub(flip)).level(0).rgb).add(c).div(5);
      c.assign(mix(c, blurred, soften.mul(0.72)));
    });
    // (The glow of the bright spray all round must not spill across the seaplane, or its red washes out.)
    c.addAssign(glow.rgb.mul(float(1).sub(airframe.mul(whiteout.mul(2).clamp(0, 1)).mul(0.85))));
    const sunTint = u.sunColor.mul(u.sunIntensity).mul(u.sunVisible);
    // Each blot gathers a little more of the light round it on one side.
    c.mulAssign(float(1).sub(rimmed.mul(0.17)));
    c.addAssign(mix(u.mid, sunTint.mul(0.3), 0.35).mul(lift.clamp(0, 1)).mul(0.07));
    c.addAssign(mix(u.mid.mul(0.38), sunTint.mul(0.1), 0.45).mul(spot));
    If(whiteout.greaterThan(0.002), () => {
      // Not a flat wash: bright toward the sun, and streaked outward from the way ahead as the spray flies past.
      const from = q.sub(vec2(0.5, 0.46)).mul(vec2(aspect, 1)).toVar();
      const round = atan(from.y, from.x.add(1e-5)).div(6.2831853);
      const out = log(length(from).add(0.04));
      // (Two soft sizes of streak. The finest grain read as sand: a dust storm, not water.)
      const streak = noise.sample(vec2(round.mul(3), out.mul(0.35).sub(clock.mul(1.7)))).level(1).g
        .add(noise.sample(vec2(round.mul(2).add(0.37), out.mul(0.22).sub(clock.mul(1.1)))).level(1.5).g.sub(0.5).mul(0.6));
      const clumps = noise.sample(q.mul(vec2(aspect, 1)).mul(0.9).add(vec2(clock.mul(0.62), clock.mul(-0.41)))).level(1).r;
      const rush = mix(clumps.sub(0.5).mul(1.1).add(0.5), streak, smoothstep(0.16, 0.7, length(from)));
      const rd = normalize(camWorld.mul(vec4(viewDirAt(q), 0)).xyz);
      const toward = pow(max(dot(rd, u.sunDir), 0), 3);
      const lit = u.mid.mul(0.5).add(u.horizonAway.mul(0.45)).add(sunTint.mul(toward.mul(0.2).add(0.12))).toVar();
      // White water, not tan: most of the dawn's colour is taken out of it, but for a little toward the sun.
      const veil = mix(vec3(luminance(lit)).mul(vec3(0.985, 1.0, 1.035)), lit, toward.mul(0.4).add(0.35));
      // (Never over all of the seaplane: even in the whitest instant it stays a red shape in the spray.)
      // Torn right through: where it is thin the dark rock and the water still come through.
      const wash = whiteout.mul(rush.sub(0.5).mul(1.15).add(0.93)).mul(smoothstep(0.0, 0.62, length(from)).mul(-0.16).add(1.04));
      // In the spray shot soft puffs on the glass read as smoke: there it is only a breath over the middle, with
      // torn threads of water rushing out past the lens, and the dark rock still seen between them.
      const threadsA = noise.sample(vec2(round.mul(9), out.mul(0.42).sub(clock.mul(2.4)))).level(0.5).g;
      const threadsB = noise.sample(vec2(round.mul(21).add(0.37), out.mul(0.8).sub(clock.mul(3.7)))).level(0.5).b;
      const threads = smoothstep(0.5, 0.86, threadsA.mul(0.62).add(threadsB.mul(0.38)))
        .mul(smoothstep(0.2, 0.7, length(from))).mul(smoothstep(0.28, 0.72, clumps));
      const flownThrough = whiteout.mul(threads.mul(1.9).add(0.5));
      const cover = mix(wash, flownThrough, through_).clamp(0, 0.9).mul(float(1).sub(airframe.mul(0.9)));
      c.assign(mix(c, veil.mul(rush.sub(0.5).mul(0.5).add(0.98)), cover));
    });
    return vec4(c.mul(warm).mul(opened), 1);
  })();

  const options = { saturation: 1, contrast: 1, lift: [0, 0, 0], gain: [1, 1, 1], ...gradeOptions };
  const grade = {
    saturation: uniform(options.saturation),
    contrast: uniform(options.contrast),
    lift: uniform(new THREE.Vector3(...options.lift)),
    gain: uniform(new THREE.Vector3(...options.gain)),
  };
  const mapped = renderOutput(lensed);
  const graded = Fn(() => {
    const c = mapped.rgb.toVar();
    const shadows = pow(float(1).sub(luminance(c)).clamp(0, 1), 2);
    c.assign(c.mul(mix(vec3(1), vec3(grade.gain), luminance(c).clamp(0, 1))).add(vec3(grade.lift).mul(shadows)));
    c.assign(c.sub(0.5).mul(grade.contrast).add(0.5));
    c.assign(mix(vec3(luminance(c)), c, grade.saturation));
    // The deepest shade keeps the cool light of the open sky overhead: dark blue-grey water, not black-brown.
    const toe = float(1).sub(luminance(c).max(0).div(0.22)).clamp(0, 1);
    c.addAssign(vec3(0.004, 0.02, 0.038).mul(toe.mul(toe)));
    // A whisper of dither keeps the dawn sky free of banding after compression.
    const d = fract(float(52.9829189).mul(fract(screenCoordinate.x.mul(0.06711056).add(screenCoordinate.y.mul(0.00583715))))).sub(0.5);
    return vec4(c.add(d.div(255)).max(0), 1);
  })();
  pipeline.outputColorTransform = false;
  pipeline.outputNode = graded;

  const planeMatrix = new THREE.Matrix4(), unit = new THREE.Vector3(1, 1, 1), upward = new THREE.Vector3(0, 1, 0);
  const towardSun = new THREE.Vector3();
  const sphere = new THREE.Vector3();
  /** Packs the tongues that are there and finds the part of the screen they can touch. */
  function packTongues() {
    let n = 0, x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    const focal = camera.projectionMatrix.elements[5];
    for (let i = 0; i < MAX_TONGUES; i++) {
      const from = mist.tongueData[i], form = mist.tongueShape[i];
      if (from.w <= 0.004) continue;
      tongueNow[n].copy(from);
      shapeNow[n].copy(form);
      n++;
      sphere.set(from.x, from.y, from.z).applyMatrix4(planeMatrix).applyMatrix4(camera.matrixWorldInverse);
      const r = Math.max(form.x, form.y + Math.abs(form.w) * form.x, form.z) * 1.3;
      if (-sphere.z - r < 1.5) { x0 = 0; y0 = 0; x1 = 1; y1 = 1; continue; }
      const wide = (focal * r) / (-sphere.z - r);          // in half screen heights
      sphere.applyMatrix4(camera.projectionMatrix);
      const cx = sphere.x * 0.5 + 0.5, cy = 0.5 - sphere.y * 0.5;
      x0 = Math.min(x0, cx - (wide * 0.5) / camera.aspect); x1 = Math.max(x1, cx + (wide * 0.5) / camera.aspect);
      y0 = Math.min(y0, cy - wide * 0.5); y1 = Math.max(y1, cy + wide * 0.5);
    }
    tongueCount.value = n;
    tongueRect.value.set(x0, y0, x1, y1);
  }

  const size = new THREE.Vector2();
  const subjectNow = new THREE.Vector3(), sunNow = new THREE.Vector3(), toSunPx = new THREE.Vector2();
  return {
    pipeline,
    /** What is drawn over the fog and spray at full size (the drops). */
    overlay,
    /** The scene's view-space z at screen position q: what the drops hide behind. */
    sceneZAt: (q) => perspectiveDepthToViewZ(depth.sample(q).x, near, far),
    /** The seaplane (render space), how strongly its sunward edges burn (0..1, in spray) and how it is turned. */
    setSubject(position, glow, quaternion) {
      subject.value.set(position.x, position.y, position.z, subject.value.w);
      planeMatrix.compose(position, quaternion, unit);
      planeToLocal.value.copy(planeMatrix).invert();
      held.value = 0.58 + glow * 0.28;
      veilMost.value = 0.25 + (1 - glow) ** 3 * 0.6;
      rim.value = glow;
    },
    /**
     * The spray shot's spray (call after setSubject): `own` 0..1 its look for the great volumes, `wet` how wet the
     * airframe is, `shade` the cliff-shadow angle where the torn tongues about it are, `side` which way (±x) the
     * fall's side lies, and `drift` the metres the water in them has travelled.
     */
    setTorn({ own, wet: soaked, shade, side, drift }) {
      through_.value = own;
      wetness.value = soaked;
      tongueShade.value = shade;
      tongueDrift.value = drift;
      // Blown from the fall's side (+x times `side`) out over the water, falling, and dropping back past the plane.
      flowAlong.value.set(-side * 0.8, -0.4, -0.45).normalize();
      flowSide.value.crossVectors(flowAlong.value, upward).normalize();
      flowUp.value.crossVectors(flowSide.value, flowAlong.value).normalize();
      towardSun.copy(u.sunDir.value).transformDirection(planeToLocal.value);
      sunFlow.value.set(towardSun.dot(flowAlong.value), towardSun.dot(flowUp.value), towardSun.dot(flowSide.value));
    },
    scenePass,
    grade,
    bloom: glow,
    /** 0..1: the dazzle of breaking out of the spray into the sun: the picture opens up, warmer. */
    setGlare(amount) {
      glow.strength.value = 0.24 + amount * 0.12;
      glow.radius.value = 0.6 + amount * 0.14;
      glow.threshold.value = 1.3 - amount * 0.18;
      opened.value = 1 + amount * 0.17;
      warm.value.set(1 + amount * 0.085, 1 + amount * 0.01, 1 - amount * 0.11);
    },
    /** The spray on the lens: `white` 0..1 inside the thick of it, `drops` 0..1 afterwards, `age` metres since. */
    setLens(white, drops, age) {
      whiteout.value = white;
      wet.value = drops;
      wetAge.value = age;
    },
    render(activeSprays) {
      camera.updateMatrixWorld();
      near.value = camera.near;
      far.value = camera.far;
      aspect.value = camera.aspect;
      invProj.value.copy(camera.projectionMatrixInverse);
      camWorld.value.copy(camera.matrixWorld);
      camPos.value.setFromMatrixPosition(camera.matrixWorld);
      sprayCount.value = activeSprays;
      renderer.getDrawingBufferSize(size);
      texel.value.set(1 / Math.max(1, Math.floor(size.x * 0.5)), 1 / Math.max(1, Math.floor(size.y * 0.5)));
      // Which way the sun lies on screen from the seaplane, for the light along its edges.
      subjectNow.set(subject.value.x, subject.value.y, subject.value.z);
      sunNow.copy(u.sunDir.value).multiplyScalar(400).add(subjectNow).project(camera);
      subjectNow.project(camera);
      toSunPx.set((sunNow.x - subjectNow.x) * size.x, -(sunNow.y - subjectNow.y) * size.y);
      if (!(toSunPx.lengthSq() > 1e-6)) toSunPx.set(0, -1);
      toSunPx.normalize();
      sunOnScreen.value.copy(toSunPx);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      packTongues();
      // (2.4 pixels of the delivered picture: the film draws supersampled.)
      const reach = 2.4 * captureScale.value;
      sunStep.value.set((toSunPx.x * reach) / Math.max(1, size.x), (toSunPx.y * reach) / Math.max(1, size.y));
      pipeline.render();
    },
  };
}
