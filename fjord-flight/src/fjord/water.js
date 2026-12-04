// The fjord's water: dark and mirror-calm, with the whole fjord upside down in it (a planar reflection), a few
// broken breeze lanes that turn the mirror silver, ripples that fade out before they can shimmer, the cliffs'
// shadow across it, a broken column of sun glitter, foam where the falls land and the ferry's wake.
import * as THREE from 'three/webgpu';
import {
  Fn, If, Loop, vec2, vec3, float, texture, positionWorld, cameraPosition, normalize, dot, mix, smoothstep, pow,
  max, min, abs, reflect, reflector, screenUV, exp, sin, length, fwidth, uniformArray, vec4, sqrt, sign, step,
  cameraProjectionMatrix, cameraViewMatrix,
} from 'three/tsl';
import { LAYER, g } from '../lib/globals.js';
import { lin } from '../lib/core.js';
import { FIELD, FIELD_SPAN } from './field-layout.js';
import { REFLECT_ONLY } from './stream.js';
import { cliffShade } from './rock-material.js';

export const MAX_FOAM = 8;
const SIZE = 22000;
const FERRY_HALF = 27;          // metres from the ferry's middle to her bow and to her stern

/** Metres the floating origin has moved along the map ring. */
export const fieldShift = g(0);
export function fieldUV(xz) {
  return vec2(xz.x.sub(FIELD.x0).div(FIELD.cols * FIELD.dx), xz.y.add(fieldShift).div(FIELD_SPAN));
}

/**
 * The ferry nearest in sight (render space): where she lies and which way she points. The water draws her wake
 * and breaks up her reflection; the post pass gives her a little more of the air she stands in.
 */
export const boat = { pos: g(new THREE.Vector2(0, -1e6)), dir: g(new THREE.Vector2(0, 1)) };

/**
 * How thick the fog lies on the water, seen from above (0..1), read by the march in post.js. `map` is the field
 * texture's sample at xz. It is ONE layer, thicker here and thinner there, never a row of separate heaps.
 */
export function fogField(noise, map, xz, clock, band) {
  const drift = vec2(clock.mul(1.1), clock.mul(0.65));
  const wide = noise.sample(xz.add(drift).div(1024)).level(1).r.toVar();
  const broken = noise.sample(xz.add(drift.mul(1.7)).mul(vec2(1 / 512, 1 / 512))).level(1.5).g.toVar();
  const shore = smoothstep(190, 12, map.g);
  const lie = wide.mul(0.6).add(broken.mul(0.4)).add(map.b.sub(0.5).mul(0.24));
  // Near lenses: broad swathes with thin places between, a little more of it along the shores.
  const near = smoothstep(0.37, 0.73, lie).mul(shore.mul(0.55).add(0.45)).add(shore.mul(0.1));
  // Seen from high or far off: one unbroken band along the feet of the walls, over their shores and the lowest
  // trees, swelling and thinning along its length, the mirror clear down the middle.
  const along = smoothstep(-44, -8, map.g).mul(smoothstep(108, 14, map.g.add(broken.sub(0.5).mul(60))))
    .mul(smoothstep(0.3, 0.74, wide.add(map.b.sub(0.5).mul(0.3))).mul(0.56).add(0.44))
    .mul(smoothstep(0.27, 0.72, broken).mul(0.62).add(0.6));
  return { drift, wide, broken, cover: mix(near, along, band).toVar() };
}
/**
 * 1 outside what is kept clear for the lens: a round patch (`clearing`, for one lying low on the water) and a
 * strip as far as `aside` metres to either side of it down the fjord (for a long lens standing off its own shore,
 * whose nearest bank would otherwise lie across the foreground as a great soft blur).
 */
export function fogClearing(clearing, aside, xz, eye) {
  const round = mix(float(1), smoothstep(clearing.mul(0.45), clearing, length(xz.sub(eye))), smoothstep(1, 20, clearing));
  const strip = mix(float(1), smoothstep(aside.mul(0.72), aside.mul(1.12), abs(xz.x.sub(eye.x))), smoothstep(1, 20, aside));
  return round.mul(strip);
}

/** 1 - x. */
const oneLess = (x) => float(1).sub(x);

export function createWater({ textures, atmosphere, fieldTexture, scene, camera, clock, resolution = 0.55 }) {
  const u = atmosphere.uniforms;
  const geometry = new THREE.PlaneGeometry(SIZE, SIZE, 24, 24);
  geometry.rotateX(-Math.PI / 2);

  // 4x MSAA on the mirror too: calm water shows every stair-step of a reflected ridge or tree line.
  const mirror = reflector({ resolutionScale: resolution, samples: 4 });
  mirror.target.rotateX(-Math.PI / 2);
  scene.add(mirror.target);
  const virtual = mirror.reflector.getVirtualCamera(camera);
  virtual.layers.disable(LAYER.NO_REFLECT);
  virtual.layers.enable(REFLECT_ONLY);

  const foamData = Array.from({ length: MAX_FOAM }, () => new THREE.Vector4(0, 0, 1, 0));
  const foam = uniformArray(foamData);
  const wake = { pos: boat.pos, dir: boat.dir, strength: g(0) };

  const noise = texture(textures.noise);
  const slopes = texture(textures.normal);
  const field = texture(fieldTexture);

  // The scene's haze is NOT applied to this material as a whole. The mirror's picture already carries the haze
  // of the whole way (lens → water → thing seen); hazing it again made the far water paler than the shore it
  // reflects (a ruled bright line along every waterline) and laid a milky film over the whole mirror. Only the
  // water's own light is hazed, below.
  const material = new THREE.MeshBasicNodeMaterial({ fog: false });
  material.colorNode = Fn(() => {
    const p = positionWorld;
    const xz = p.xz.toVar();
    const toEye = cameraPosition.sub(p).toVar();
    const dist = length(toEye).toVar();
    const V = toEye.div(dist).toVar();
    const map = field.sample(fieldUV(xz)).toVar();
    const sunVis = cliffShade(map.r, u.sunTan).toVar();
    const shore = map.g;

    // Metres covered by one pixel: ripple bands fade out before they alias into sparkle noise.
    const foot = length(fwidth(xz)).toVar();
    const keep = (tile) => smoothstep(tile / 24, tile / 90, foot);

    // Breeze lanes: few, drawn out along the fjord, drifting slowly, torn into ragged pieces. They are bent
    // sideways by a BROAD noise (its features are 100 m and more), so a lane wanders but never breaks into
    // speckle, and a second, shorter noise breaks it along its length so it is never a ruled streak.
    // A lens high above the water (the long look down to the farm) reads the surface by these lanes and by the
    // mirror between them, so there they are a touch more plentiful.
    const high = smoothstep(58, 115, cameraPosition.y).toVar();
    const bend = noise.sample(vec2(xz.x.div(1024).add(0.37), xz.y.div(512).add(0.11))).r.sub(0.5);
    const bent = vec2(xz.x.add(bend.mul(90)), xz.y);
    const gust = noise.sample(vec2(bent.x.div(512).add(clock.mul(0.0011)), bent.y.div(1024).sub(clock.mul(0.0007)))).r.mul(0.66)
      .add(noise.sample(vec2(bent.x.div(256).sub(clock.mul(0.0015)), bent.y.div(512))).g.mul(0.34));
    const torn = noise.sample(vec2(bent.x.div(64).add(0.19), bent.y.div(128).add(clock.mul(0.004)))).g;
    const breeze = smoothstep(0.6, 0.76, gust.add(high.mul(0.055))).mul(smoothstep(0.34, 0.66, torn)).mul(smoothstep(12, 70, shore)).toVar();

    const a = slopes.sample(xz.div(4).add(vec2(clock.mul(0.09), clock.mul(0.05)))).xy.sub(0.5).toVar();
    const b = slopes.sample(xz.div(16).add(vec2(clock.mul(-0.021), clock.mul(0.033)))).xy.sub(0.5).toVar();
    const c = slopes.sample(xz.div(64).add(vec2(clock.mul(0.006), clock.mul(-0.004)))).xy.sub(0.5).toVar();
    const s = a.mul(breeze.mul(0.15).add(0.0055)).mul(keep(4))
      .add(b.mul(breeze.mul(0.05).add(0.0062)).mul(keep(16)))
      .add(c.mul(0.0048).mul(keep(64))).toVar();

    // ------------------------------------------------------------ foam and rings where falls land
    const white = float(0).toVar();
    const froth = float(0).toVar();      // the ferry's own white water: churned thick, brighter than a fall's lace
    Loop(MAX_FOAM, ({ i }) => {
      const f = foam.element(i);
      const rel = xz.sub(f.xy);
      const d = length(rel).div(f.z);
      const churn = noise.sample(xz.div(32).add(vec2(clock.mul(0.05), clock.mul(-0.07)))).b;
      const lace = noise.sample(xz.div(32).add(vec2(clock.mul(-0.07), clock.mul(0.05)))).g;
      // A nearly solid boil right under the plunge, softening outward, and a few long streaks drawn off down the fjord.
      const core = smoothstep(0.82, 0.2, d.add(churn.sub(0.5).mul(0.42)).add(lace.sub(0.5).mul(0.3)));
      const drawn = noise.sample(vec2(rel.x.div(32), rel.y.div(128).sub(clock.mul(0.021)))).g;
      const streak = smoothstep(0.5, 0.78, drawn).mul(smoothstep(1.15, 0.4, d)).mul(core.oneMinus());
      white.addAssign(f.w.mul(core.mul(0.55).add(streak.mul(0.26))));
      const ring = sin(d.mul(f.z).mul(1.25).sub(clock.mul(5.2))).mul(exp(d.mul(-1.15))).mul(f.w).mul(smoothstep(3.2, 0.4, d));
      s.addAssign(normalize(rel.add(vec2(0.001, 0))).mul(ring.mul(0.04)).mul(keep(24)));
    });

    // ------------------------------------------------------------ the ferry's wake
    // What reads from the air: the white churn off her screws drawing out into a soft pale trail, and the two
    // arms of her wake spreading from the bow, fading, broken along their length and wandering a little, with
    // short crests lying across them that bend the mirror. Never a ruled line. All of it painted as light and
    // dark and as uneven ripple (a periodic slope large enough to see drags the mirror into zigzags).
    const rough = float(0).toVar();      // water broken up by the arms: shows the sky
    const trough = float(0).toVar();     // the shaded faces between the crests
    const slick = float(0).toVar();      // the smoothed trail astern, paler than the mirror round it
    const rel = xz.sub(wake.pos);
    const back = dot(rel, wake.dir).negate().toVar();
    const side = dot(rel, vec2(wake.dir.y.negate(), wake.dir.x)).toVar();
    // Her reflection lies in water she has stirred: broken into uneven ripples, never a second ship.
    const beside = smoothstep(92, 28, length(vec2(side.mul(1.5), back))).toVar();
    If(beside.greaterThan(0.001), () => {
      // (Read through a slow warp, so the same few ripples never repeat in rows.)
      const warp = noise.sample(xz.div(128).add(vec2(0.31, 0.67))).rg.sub(0.5).mul(1.3);
      const chop = slopes.sample(xz.div(16).add(warp).add(vec2(clock.mul(0.05), clock.mul(-0.037)))).xy.sub(0.5)
        .add(slopes.sample(xz.div(8).sub(warp.mul(1.7)).add(vec2(clock.mul(-0.043), clock.mul(0.061)))).xy.sub(0.5).mul(0.6));
      s.addAssign(chop.mul(beside).mul(0.05).mul(keep(16)));
    });
    // The wake is drawn only while the lens has its source in sight: a trail running into the picture with no
    // boat at its end reads as a scratch across it.
    const clip = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(wake.pos.x, 5, wake.pos.y, 1))).toVar();
    const screen = clip.xy.div(max(clip.w, 0.001));
    const sighted = step(1, clip.w).mul(smoothstep(1.16, 0.92, abs(screen.x))).mul(smoothstep(1.24, 0.96, abs(screen.y)));
    const live = wake.strength.mul(sighted).toVar();
    // Worked out only where it can show: from the bow to a long way astern, inside the spread of the arms.
    If(live.greaterThan(0.001).and(back.greaterThan(-FERRY_HALF - 14)).and(back.lessThan(900))
      .and(abs(side).lessThan(back.max(0).mul(0.47).add(70))), () => {
      const aft = back.sub(FERRY_HALF - 3);                  // metres astern
      const run = back.add(FERRY_HALF);                      // metres behind the bow
      const lace = noise.sample(vec2(side.div(16).add(0.21), back.div(32).add(clock.mul(0.012)))).g;
      const grain = noise.sample(xz.div(16).add(vec2(clock.mul(0.04), clock.mul(0.03)))).b;
      // Slow wandering and long gaps, different on each side.
      const flank = sign(side).mul(0.31).add(0.2);
      const roam = noise.sample(vec2(run.div(256).add(flank), flank.mul(1.7))).g.sub(0.5);
      const patchy = smoothstep(0.3, 0.74, noise.sample(vec2(run.div(512).mul(1.7).add(flank.mul(2.3)), abs(side).div(256))).g);

      const wide = aft.max(0).mul(0.12).add(8.5);
      const across = abs(side).div(wide).add(lace.sub(0.5).mul(1.5));
      const astern = smoothstep(-3, 6, aft).mul(live);
      const churn = smoothstep(1.35, 0.1, across).mul(astern);
      // White under the stern, soon tearing into lace.
      const solid = exp(aft.max(0).div(-72));
      const laced = smoothstep(0.42, 0.72, grain.mul(0.6).add(lace.mul(0.4))).mul(exp(aft.max(0).div(-170)));
      froth.addAssign(churn.mul(solid.mul(0.56).add(laced.mul(0.34))));
      slick.assign(smoothstep(2.1, 0.3, across).mul(astern).mul(exp(aft.max(0).div(-420))));

      // The arms: broader and fainter the farther they have spread.
      const armAt = abs(side).sub(run.max(0).mul(0.354).add(3)).add(roam.mul(run.max(0).mul(0.09).add(2)));
      const armWide = run.max(0).mul(0.095).add(2.8);
      const spent = exp(run.max(0).div(-165)).mul(smoothstep(-1, 12, run)).mul(sqrt(float(7).div(armWide.add(4.2)))).mul(live).toVar();
      const arm = exp(armAt.mul(armAt).div(armWide.mul(armWide)).negate()).mul(spent).mul(patchy.mul(0.82).add(0.18)).toVar();
      // The second, fainter arm leaves from the stern.
      const arm2At = abs(side).sub(aft.max(0).mul(0.354).add(4)).sub(roam.mul(aft.max(0).mul(0.07)));
      arm.addAssign(exp(arm2At.mul(arm2At).div(armWide.mul(armWide)).negate()).mul(exp(aft.max(0).div(-120)))
        .mul(smoothstep(0, 10, aft)).mul(live).mul(oneLess(patchy).mul(0.3).add(0.12)));
      // Short crests lying slantwise across each arm, no two alike or evenly spaced; where a pixel cannot hold
      // them they average out to a soft haze.
      const slant = vec2(run.mul(0.62).sub(abs(side).mul(0.5)).add(clock.mul(-2.2)).div(64), run.mul(0.5).add(abs(side).mul(0.62)).div(256));
      const crest = noise.sample(slant).g.sub(0.5).mul(4.2).clamp(-1, 1);
      const told = smoothstep(3.4, 1.1, foot).toVar();
      rough.assign(arm.mul(mix(float(0.72), smoothstep(-0.25, 0.85, crest).mul(0.95).add(0.1), told)).mul(grain.mul(0.7).add(0.62)));
      trough.assign(arm.mul(smoothstep(0.1, -0.9, crest)).mul(told.mul(0.6).add(0.2)));
      // Between the arms the crossing waves she leaves: uneven bars that curve back, dying away astern.
      const within = smoothstep(run.max(0).mul(0.35).add(4), run.max(0).mul(0.12), abs(side)).mul(spent).toVar();
      const bars = noise.sample(vec2(side.div(128).add(0.63), run.add(side.mul(side).div(run.max(0).add(60))).sub(clock.mul(4)).div(64))).g.sub(0.5).mul(3.2).clamp(-1, 1);
      rough.addAssign(within.mul(bars.max(0)).mul(0.42));
      trough.addAssign(within.mul(bars.negate().max(0)).mul(0.36));
      froth.addAssign(arm.mul(smoothstep(0.2, 0.95, crest)).mul(smoothstep(0.5, 0.74, grain)).mul(smoothstep(150, 8, run)).mul(0.62));
      // The bow wave: a white moustache thrown out at the stem and running back along both sides.
      const bow = smoothstep(17, 2, abs(run.sub(9))).mul(smoothstep(6.5, 1.2, abs(abs(side).sub(run.max(0).mul(0.2).add(4.8))))).mul(live);
      froth.addAssign(bow.mul(smoothstep(0.24, 0.55, grain).mul(0.75).add(0.35)));
      // And all of it bends the mirror unevenly.
      const shift = noise.sample(xz.div(128).add(vec2(0.73, 0.19))).rg.sub(0.5).mul(1.3);
      const stirred = slopes.sample(xz.div(16).add(shift).add(vec2(clock.mul(-0.031), clock.mul(0.047)))).xy.sub(0.5);
      s.addAssign(stirred.mul(churn.mul(0.1).add(arm.mul(0.14)).add(within.mul(0.06))).mul(keep(16)));
    });

    const N = normalize(vec3(s.x, 1, s.y)).toVar();
    const cosV = max(dot(N, V), 0.001).toVar();
    // (Looked down on from high above, a fjord still shows the far wall and the sky in it: the long lens sees it
    // polarised and dark between, so there the mirror keeps more of its strength than the bare formula gives.)
    const slope = max(float(1).sub(cosV), 0).toVar();
    const fresnel = min(float(0.022).add(float(0.978).mul(mix(pow(slope, 5.0), pow(slope, 3.1), high))), float(1)).toVar();

    // ------------------------------------------------------------ reflection
    const R = reflect(V.negate(), N).toVar();
    R.y.assign(max(R.y, 0.003));
    // A tilted ripple swings the reflected ray far more up and down than sideways: long vertical streaks.
    // The slopes are in world axes; the offsets must be in the screen's: along and across the view. The offset
    // is eased onto a small limit (never more than about 20 px) and dies away toward the grazing view, where the
    // thing reflected is far off and any larger swing folds the mirror over on itself.
    const ahead = normalize(xz.sub(cameraPosition.xz).add(vec2(0, 0.0001)));
    const alongView = dot(s, ahead), acrossView = dot(s, vec2(ahead.y.negate(), ahead.x));
    const ease = (v, limit) => v.div(abs(v).div(limit).add(1));
    const calm = smoothstep(900, 30, dist).mul(0.6).add(0.4).mul(smoothstep(0.0, 0.09, V.y).mul(0.7).add(0.3));
    const sway = vec2(ease(acrossView.mul(-0.16), float(0.006)), ease(alongView.mul(-0.75), float(0.019))).mul(calm);
    // The lanes lie flat to a low eye: seen at a grazing angle their sky shows only faintly, never as a ruled line.
    const open = smoothstep(0.004, 0.07, V.y).mul(0.75).add(0.25);
    const silver = breeze.mul(open).toVar();
    const smear = silver.mul(0.009).add(0.0003);
    const uvR = vec2(float(1).sub(screenUV.x).add(sway.x), screenUV.y.add(sway.y).add(0.0009)).toVar();
    const tap = (dy) => mirror.sample(vec2(uvR.x, uvR.y.add(smear.mul(dy))).clamp(0.001, 0.999)).rgb;
    const mirrored = tap(float(0)).mul(0.5).add(tap(float(1)).mul(0.18)).add(tap(float(-1)).mul(0.18))
      .add(tap(float(2.4)).mul(0.07)).add(tap(float(-2.4)).mul(0.07)).toVar();
    // Where the water is ruffled it shows an average of the open sky: the silver cat's paws, the wake's arms.
    const ruffled = atmosphere.skyReflect(normalize(vec3(R.x, R.y.add(0.17), R.z))).toVar();
    mirrored.assign(mix(mirrored, ruffled, silver.mul(high.mul(0.3).add(0.34))));
    // The ferry's own reflection lies in water she has stirred, so it is never a second ship: where the
    // reflected ray would meet her (her side, taken as one upright plane) the mirror is shaken into broken
    // bands, shifted and paled. (This lies well this side of her for a low eye, far outside the chop round her.)
    const beam = vec2(wake.dir.y, wake.dir.x.negate());
    const facingHer = dot(R.xz, beam);
    const reach = dot(wake.pos.sub(xz), beam).div(facingHer.add(step(0, facingHer).mul(2).sub(1).mul(1e-4)));
    const strike = xz.add(R.xz.mul(reach)).sub(wake.pos);
    const her = step(0, reach).mul(smoothstep(46, 24, abs(dot(strike, wake.dir)))).mul(smoothstep(27, 15, R.y.mul(reach))).toVar();
    If(her.greaterThan(0.001), () => {
      const shake = noise.sample(xz.div(vec2(128, 256)).add(vec2(clock.mul(0.013), clock.mul(0.009)))).gb.sub(0.5);
      const fine = noise.sample(xz.div(vec2(64, 128)).sub(vec2(clock.mul(0.021), clock.mul(0.006)))).g.sub(0.5);
      const moved = uvR.add(vec2(shake.x.add(fine.mul(0.7)).mul(0.017), shake.y.mul(0.012))).clamp(0.001, 0.999);
      const broken = mirror.sample(moved).rgb.mul(0.6).add(mirror.sample(moved.add(vec2(0, 0.006))).rgb.mul(0.4));
      mirrored.assign(mix(mirrored, mix(broken, ruffled, smoothstep(0.42, 0.7, fine.add(0.5)).mul(0.3).add(0.1)), her));
    });
    // (The fog over the water is put into the mirror by the post pass, which marches it along the reflected ray.)

    // ------------------------------------------------------------ body of the water
    const skyLight = u.mid.mul(0.55).add(u.zenith.mul(0.45));
    const sunLight = u.sunColor.mul(u.sunIntensity).mul(u.sunVisible).mul(sunVis);
    const deep = vec3(...lin(0x0b2b2f)).mul(skyLight.mul(0.5).add(sunLight.mul(0.022)));
    // In the last few metres the rocks of the shore show through.
    const bed = vec3(...lin(0x4a4a2c)).mul(skyLight.mul(0.5).add(sunLight.mul(0.09)))
      .mul(noise.sample(xz.div(16)).a.mul(0.9).add(0.4));
    const body = mix(deep, bed, smoothstep(9, 0.5, shore).mul(cosV.mul(0.75))).toVar();

    // The haze between the lens and the water, laid over the water's own light only.
    const air = atmosphere.aerialAt(p).toVar();
    const hazed = (own) => own.mul(air.a).add(air.rgb.mul(air.a.oneMinus()));
    // Still water gives back a little less than it gets, so the mirror reads darker than what it shows.
    const col = mix(hazed(body), mirrored.mul(0.9), fresnel).toVar();

    // The wake's light and dark, over the mirror.
    const skyShine = hazed(ruffled.mul(0.78).add(skyLight.mul(0.12)));
    col.assign(mix(col, skyShine, rough.mul(0.72).add(slick.mul(0.22)).clamp(0, 0.84)));
    col.mulAssign(trough.mul(-0.42).add(1).clamp(0.5, 1));

    // ------------------------------------------------------------ sun glitter
    const H = normalize(V.add(u.sunDir));
    const NdH = max(dot(N, H), 0);
    const matte = breeze.mul(0.9).add(float(1).sub(keep(4)).mul(0.3)).clamp(0, 1);
    const sharp = pow(NdH, mix(float(5200), float(420), matte)).mul(mix(float(36), float(5.5), matte));
    const broad = pow(NdH, 150).mul(silver.mul(0.5).add(0.09));
    const sparkle = smoothstep(0.46, 0.74, noise.sample(xz.div(8).add(vec2(clock.mul(0.13), clock.mul(-0.08)))).b).mul(1.7).add(0.25);
    const mirrorSun = float(0.025).add(float(0.975).mul(pow(max(float(1).sub(max(dot(V, H), 0)), 0), 4.7)));
    col.addAssign(u.sunColor.mul(u.sunIntensity).mul(u.sunVisible).mul(sunVis).mul(sharp.add(broad).mul(sparkle)).mul(mirrorSun).mul(air.a));

    const foamLight = skyLight.mul(0.72).add(sunLight.mul(0.17));
    col.assign(mix(col, hazed(foamLight.mul(0.8)), white.clamp(0, 0.92)));
    col.assign(mix(col, hazed(skyLight.mul(0.84).add(sunLight.mul(0.2)).add(u.horizonAway.mul(0.22))), froth.clamp(0, 0.94)));
    return col;
  })();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'water';
  mesh.layers.set(LAYER.NO_REFLECT);
  mesh.frustumCulled = false;

  return {
    mesh,
    mirror,
    wake,
    /** Keeps the sheet under the camera. */
    follow(cam) {
      mesh.position.set(Math.round(cam.position.x / 64) * 64, 0, Math.round(cam.position.z / 64) * 64);
    },
    /** The nearest waterfall feet: [{ x, z (render space), radius, strength }]. */
    setFoam(list) {
      for (let i = 0; i < MAX_FOAM; i++) {
        const f = list[i];
        if (f) foamData[i].set(f.x, f.z, f.radius, f.strength);
        else foamData[i].set(0, -1e6, 1, 0);
      }
    },
  };
}
