// Every material of the seaplane, built once and shared. The painted skin carries the whole livery in its
// shader (cheat lines, registration, panel lines, rivets, door gaps, exhaust soot) from model-space
// coordinates, so it needs no textures from disk and one pipeline covers red paint and bare aluminium.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, vec4, uniform, attribute, texture, uv, color, positionGeometry, positionWorld, positionView,
  normalLocal, normalWorld, normalWorldGeometry, normalViewGeometry, normalGeometry, cameraPosition, modelWorldMatrix,
  modelViewMatrix, cameraProjectionMatrix, screenSize, varying, normalize,
  dot, cross, max, min, abs, pow, exp, mix, smoothstep, step, clamp, fract, floor, sin, cos, acos, length, atan, sign,
  fwidth, dFdx, dFdy, reflect, transformNormalToView, mx_noise_float, output, log, Fn, If,
} from 'three/tsl';
import { g } from '../lib/globals.js';
import { captureScale } from '../capture/scale.js';
import { createPanelAtlas, createDecals, createHairAtlas } from './canvas.js';
import { createFjordLight } from './fjordlight.js';
import { HAIR_FLOW, HEAD, HEAD_PIVOT } from './pilot.js';

/** Per-object share of direct sun (terrain shadow), read from the nearest ancestor that carries it. */
export const sunVisNode = uniform(1).onObjectUpdate(({ object }) => {
  for (let o = object; o; o = o.parent) {
    const v = o.userData.sunVisibility;
    if (v !== undefined) return v;
  }
  return 1;
});

/** Uniforms the host-facing update() drives. Render group, so static meshes see changes. */
export const U = {
  cockpit: g(0),
  time: g(0),
  propPhase: g(0),
  propTurn: g(0),      // radians: where the three ghost blades stand, as seen from the seat
  propBlur: g(1),
  navPower: g(1.6),
  beacon: g(0),
  sunLocal: g(new THREE.Vector3(0, 0.3, 1)),
};

let cache = null;

export function getMaterials({ atmosphere, textures }) {
  if (cache) return cache;
  const A = atmosphere.uniforms;
  const decals = createDecals();
  const lit = (m) => { m.userData.horizonNode = sunVisNode; return m; };
  /**
   * Seen from outside, nothing on the aeroplane may burn out: above a soft knee its brightness is rolled off,
   * hue kept, so the low sun leaves a bright sheen on paint and floats with their shape and colour still in it,
   * never a white hole with bloom spilling out of it. (From the seat the sunlit cowl is left as it is.)
   */
  const unburnt = (m) => {
    const peak = max(output.r, max(output.g, output.b)).max(1e-4);
    const over = peak.sub(0.78).max(0);
    // A logarithm, not a ceiling: inside the brightest patch there is still shading, with no flat plate.
    const rolled = min(peak, float(0.78)).add(log(over.div(0.34).add(1)).mul(0.34));
    m.outputNode = vec4(output.rgb.mul(mix(rolled.div(peak), float(1), U.cockpit)), output.a);
    return m;
  };
  const hairAtlas = createHairAtlas();
  const fjord = createFjordLight({ A, noise: textures.noise, time: U.time, sunOn: sunVisNode, seat: U.cockpit });
  cache = {
    skin: unburnt(lit(fjord.mirrorsFjord(skinMaterial(A, textures, decals, fjord)))),
    thin: unburnt(lit(fjord.mirrorsFjord(thinMaterial(fjord)))),
    hard: unburnt(lit(hardMaterial(A, (albedo) => cabinFill(A, albedo)))),
    soft: lit(softMaterial(A, textures)),
    pilot: lit(pilotClothMaterial(A, textures)),
    pilotHard: lit(hardMaterial(A, (albedo) => pilotFill(A, albedo).add(rimLight(A, albedo, 0.55)))),
    flesh: lit(fleshMaterial(A)),
    hair: lit(hairMaterial(A, null)),
    hairCards: lit(hairMaterial(A, hairAtlas)),
    panel: lit(panelMaterial(A)),
    glass: glassMaterial(atmosphere, textures, fjord),
    disc: discMaterial(A, textures),
    nav: lightMaterial(U.navPower),
    beacon: lightMaterial(U.beacon),
  };
  return cache;
}

/**
 * Light the shadow maps and the hemisphere fill cannot give a cabin: sky coming down through the glass, the bright
 * windscreen ahead and warm light thrown back up off the water. Only from the seat (outside, dark windows are what
 * sells the glazing), scaled by the baked visibility so the footwell stays the darkest place.
 */
const cabinLight = (A) => {
  const n = normalWorldGeometry;
  const ahead = dot(n, normalize(vec3(A.sunDir.x, A.sunDir.y.add(0.35), A.sunDir.z))).mul(0.5).add(0.5);
  const sky = A.mid.mul(float(0.48).add(max(n.y, 0).mul(0.26)));
  const glare = A.horizonSun.mul(float(0.07).add(ahead.mul(ahead).mul(0.2)));
  // Warm light off the sunlit water comes in low through the windows, and some of it finds every corner.
  const bounce = A.horizonSun.mul(max(n.y.negate(), 0).mul(0.14).add(0.045));
  return sky.add(glare).add(bounce);
};
const cabinFill = (A, albedo) => albedo.mul(attribute('aAO', 'float')).mul(cabinLight(A)).mul(U.cockpit);

/**
 * The pilot sits with his back to us against a bright windscreen: less fill than the walls round him, so he reads
 * as a person in a dim cabin and not a lit model.
 */
const pilotFill = (A, albedo) => {
  // A soft key from the starboard window, so the folds of his jacket and the round of his shoulder keep their shape.
  const key = A.mid.mul(max(dot(normalWorldGeometry, normalize(vec3(-0.82, 0.52, 0.22))), 0).pow(1.5).mul(0.3));
  return albedo.mul(attribute('aAO', 'float')).mul(cabinLight(A).mul(0.66).add(key)).mul(U.cockpit);
};

/** The warm edge a low sun and the bright sky ahead lay along whatever turns away from the eye toward them. */
const rimLight = (A, albedo, strength) => {
  const view = normalize(cameraPosition.sub(positionWorld));
  const n = normalWorldGeometry;
  const grazing = pow(float(1).sub(clamp(abs(dot(n, view)), 0, 1)), 2.15);
  const from = normalize(vec3(A.sunDir.x, A.sunDir.y.add(0.62), A.sunDir.z));
  // Mostly from the bright sky ahead and above; a weaker share comes in through the side windows.
  const facing = max(smoothstep(-0.12, 0.72, dot(n, from)), smoothstep(0.45, 0.98, abs(n.x)).mul(0.42));
  const sun = A.sunColor.mul(A.sunIntensity).mul(A.sunVisible).mul(sunVisNode.mul(0.62).add(0.38)).mul(0.54);
  const light = sun.add(A.horizonSun.mul(0.42));
  // The baked daylight only eases it off in the footwell: his back is shaded there, yet his edges stand against glass.
  const open = smoothstep(0.04, 0.4, attribute('aAO', 'float')).mul(0.55).add(0.45).mul(smoothstep(-0.3, -0.02, positionGeometry.y).mul(0.6).add(0.4));
  return albedo.mul(1.8).add(0.014).mul(light).mul(grazing).mul(facing).mul(open).mul(strength).mul(U.cockpit);
};

/**
 * A normal bent by a height field given in metres, from screen-space derivatives (Mikkelsen's surface gradient), so
 * relief can be computed from any coordinates without tangents.
 */
const bumped = (height, base) => {
  const dpdx = dFdx(positionView), dpdy = dFdy(positionView);
  const r1 = cross(dpdy, base), r2 = cross(base, dpdx);
  const det = dot(dpdx, r1);
  const grad = r1.mul(dFdx(height)).add(r2.mul(dFdy(height))).mul(sign(det));
  return normalize(base.mul(abs(det)).sub(grad));
};

const hash11 = (x) => fract(sin(x.mul(127.1).add(11.7)).mul(43758.5453));

/** The least roughness the curve of the surface inside one pixel allows (geometric specular anti-aliasing). */
const specularSpread = () => min(length(fwidth(normalWorldGeometry)).mul(0.55), 0.42);

/** One noise channel laid on from all three sides (model space), so it never smears into streaks on a face. */
const triplanar = (noise, channel, scale) => {
  const w0 = abs(normalLocal).pow(vec3(4));
  const w = w0.div(w0.x.add(w0.y).add(w0.z).add(1e-4));
  const q = positionGeometry.mul(scale);
  return texture(noise, q.zy)[channel].mul(w.x).add(texture(noise, q.xz.add(0.31))[channel].mul(w.y)).add(texture(noise, q.xy.add(0.67))[channel].mul(w.z));
};

function skinMaterial(A, textures, decals, fjord) {
  const m = new THREE.MeshPhysicalNodeMaterial();
  const p = attribute('aModel', 'vec3');
  const part = attribute('aPart', 'float');
  const is = (k) => step(abs(part.sub(k)), float(0.5));
  const fp = length(fwidth(p)).add(1e-5); // metres covered by a pixel
  const aa = (d, w) => float(1).sub(smoothstep(float(w).sub(fp.mul(0.7)), float(w).add(fp.mul(0.7)), d));
  const rep = (v, period) => abs(fract(v.div(period).add(0.5)).sub(0.5)).mul(period);
  const between = (v, a, b) => step(float(a), v).mul(step(v, float(b)));

  const noise = textures.noise;
  const n1 = texture(noise, vec2(p.x.mul(0.31).add(p.y.mul(0.21)), p.z.mul(0.23).add(p.y.mul(0.13))));
  const streaks = texture(noise, vec2(p.z.mul(0.11), p.y.mul(2.1).add(p.x.mul(0.4))));
  const fine = texture(noise, vec2(p.x.add(p.z.mul(0.37)).mul(2.3), p.y.add(p.z.mul(0.81)).mul(2.3))).b;
  // Long fine brush marks and water streaks that run fore and aft along the floats.
  const brushed = texture(noise, vec2(p.z.mul(0.09), p.y.mul(5.3).add(p.x.mul(3.1)))).b;
  const fuselagePart = is(0).add(is(4)).clamp(0, 1);

  // Panel joints, per part.
  let fus = float(10);
  for (const z of [2.335, 1.955, 1.12, -1.75, -2.66, -3.56, -4.52]) fus = min(fus, abs(p.z.sub(z)));
  fus = min(fus, abs(p.y.add(0.9)).add(step(p.z, float(1.95)).oneMinus().mul(10)));
  fus = min(fus, abs(p.y.sub(0.46)).add(step(p.z, float(-1.75)).oneMinus().mul(10)));
  // The nose deck: a joint running down each shoulder of it.
  const deckJoint = abs(abs(p.x).sub(mix(float(0.52), float(0.43), smoothstep(1.2, 2.0, p.z))));
  fus = min(fus, deckJoint.add(between(p.z, 1.22, 1.955).oneMinus().mul(10)).add(step(float(-0.26), p.y).oneMinus().mul(10)));
  // The engine cowl's own panels, split along four lengthwise joints.
  const cowlAngle = abs(atan(p.x, p.y.add(0.58)));
  const cowlJoint = min(abs(cowlAngle.sub(0.86)), abs(cowlAngle.sub(2.2))).mul(0.62).add(step(p.z, float(2.9)).oneMinus().mul(10));
  fus = mix(fus, min(fus, cowlJoint), is(4));
  const wingD = min(rep(abs(p.x).add(0.13), 0.56), min(abs(p.z.sub(0.27)), abs(p.z.add(0.58))));
  let seam = float(10);
  seam = mix(seam, fus, fuselagePart);
  seam = mix(seam, wingD, is(1));
  seam = mix(seam, rep(p.y.add(0.05), 0.34), is(2));
  seam = mix(seam, rep(abs(p.x).add(0.04), 0.44), is(3));
  seam = mix(seam, rep(p.z.add(0.2), 0.62), is(6).add(is(7)));
  const lineFade = clamp(float(0.006).div(fp), 0, 1);
  const line = aa(seam, 0.0022).mul(lineFade);
  const rivetDist = length(vec2(seam.sub(0.021), rep(p.x.add(p.y).add(p.z.mul(0.83)), 0.04)));
  // No rows of dots across the nose from the seat: at half a metre they read as ruled decoration, not as rivets.
  const noseFromSeat = fuselagePart.mul(step(float(1.0), p.z)).mul(U.cockpit);
  const rivet = aa(rivetDist, 0.0046).mul(clamp(float(0.0065).div(fp).sub(0.55), 0, 1)).mul(noseFromSeat.oneMinus());
  // The joints that still read from thirty metres: control-surface gaps, root and tip joints, the big frames. Each
  // is filtered as a line of real width, never drawn narrower than a pixel and a half, so far off it fades evenly
  // instead of stair-stepping into dashes.
  const major = (d, w) => {
    const wide = max(float(w), fp.mul(0.75));
    return smoothstep(wide.sub(fp.mul(0.8)), wide.add(fp.mul(0.8)), d).oneMinus().mul(clamp(float(w * 1.5).div(wide), 0, 1));
  };
  const wingHinge = abs(p.z.add(0.712)).add(between(abs(p.x), 0.83, 6.72).oneMinus().mul(10));
  const wingSplits = min(abs(abs(p.x).sub(0.82)), min(abs(abs(p.x).sub(3.99)).add(step(p.z, float(-0.62)).oneMinus().mul(10)), abs(abs(p.x).sub(6.74))));
  const structureLines = major(min(wingHinge, wingSplits), 0.008).mul(is(1))
    .add(major(abs(p.z.add(5.44)).add(between(abs(p.x), 0.12, 2.2).oneMinus().mul(10)), 0.009).mul(is(3)))
    .add(major(min(abs(p.z.sub(1.12)), min(abs(p.z.add(1.75)), abs(p.z.add(3.56)))), 0.006).mul(is(0)))
    .add(major(abs(p.z.sub(2.352)), 0.007).mul(is(4)));

  // Each sheet of the skin is its own piece of metal: a touch different in tone and gloss, and never quite in
  // the same plane as its neighbour. This is what still reads as a riveted aeroplane from thirty metres.
  const zBay = step(float(-4.52), p.z).add(step(float(-3.56), p.z)).add(step(float(-2.66), p.z)).add(step(float(-1.75), p.z))
    .add(step(float(1.12), p.z)).add(step(float(1.955), p.z)).add(step(float(2.335), p.z));
  let bay = zBay.mul(7).add(step(float(-0.9), p.y).mul(2)).add(step(float(0.46), p.y).mul(3)).add(step(float(0), p.x));
  bay = mix(bay, floor(abs(p.x).add(0.13).div(0.56).add(0.5)).mul(7).add(step(p.z, float(0.27))).add(step(p.z, float(-0.58)))
    .add(step(float(0), normalLocal.y).mul(3)).add(step(float(0), p.x).mul(41)), is(1));
  bay = mix(bay, floor(p.y.add(0.05).div(0.34).add(0.5)).add(61), is(2));
  bay = mix(bay, floor(abs(p.x).add(0.04).div(0.44).add(0.5)).mul(3).add(step(float(-5.44), p.z)).add(step(float(0), p.x).mul(17)), is(3));
  bay = mix(bay, floor(p.z.add(0.2).div(0.62).add(0.5)).mul(5).add(step(float(0), p.x)).add(is(7).mul(2)), is(6).add(is(7)));
  const h1 = hash11(bay.add(part.mul(13.1))), h2 = hash11(bay.mul(1.73).add(part.mul(7.9))), h3 = hash11(bay.mul(0.61).add(5.3));

  // Door gaps: two rounded rectangles on the cabin sides.
  const doorGap = (cz, cy, hz, hy, r) => {
    const q = vec2(abs(p.z.sub(cz)).sub(hz - r), abs(p.y.sub(cy)).sub(hy - r));
    const d = length(max(q, vec2(0))).add(min(max(q.x, q.y), 0)).sub(r);
    return aa(abs(d), 0.0042);
  };
  const doors = max(doorGap(0.615, -0.205, 0.47, 0.848, 0.13), doorGap(-0.395, -0.19, 0.485, 0.825, 0.1))
    .mul(is(0)).mul(step(float(0.42), abs(p.x))).mul(clamp(float(0.011).div(fp), 0, 1));

  // ---- colour
  const RED = color(0x8f100d), CREAM = color(0xe4d9bd);
  const yc = mix(float(-0.405), float(-0.24), smoothstep(-5.6, -1.5, p.z).oneMinus());
  const sideFace = smoothstep(0.16, 0.34, abs(normalLocal.x)).mul(fuselagePart).mul(smoothstep(2.6, 2.74, p.z).oneMinus()).mul(step(float(-5.7), p.z));
  const cheat = max(aa(abs(p.y.sub(yc)), 0.052), aa(abs(p.y.sub(yc.sub(0.1))), 0.0125)).mul(sideFace);
  const wingTips = is(1).mul(max(step(float(6.9), abs(p.x)), aa(abs(abs(p.x).sub(6.73)), 0.042)));
  const finSlope = p.y.add(p.z.add(5.3).mul(0.16));
  const finBands = is(2).mul(step(float(0.7), p.y)).mul(max(aa(abs(finSlope.sub(1.08)), 0.05), aa(abs(finSlope.sub(0.975)), 0.014)));
  const stabTips = is(3).mul(step(float(2.2), abs(p.x)));

  // The anti-glare strip: a narrow matt band laid along the crown of the cowl and wrapped on its curve, thinning
  // to a rounded end short of the nose ring.
  const upFace = smoothstep(0.5, 0.66, normalLocal.y);
  const glareHalf = mix(float(0.115), float(0.072), smoothstep(1.35, 2.68, p.z))
    .mul(smoothstep(2.6, 2.79, p.z).oneMinus().mul(0.7).add(0.3));
  const onNose = fuselagePart.mul(smoothstep(1.06, 1.1, p.z)).mul(smoothstep(2.74, 2.79, p.z).oneMinus()).mul(upFace);
  const glarePanel = onNose.mul(aa(abs(p.x), glareHalf));
  const creamMask = clamp(cheat.add(wingTips).add(finBands).add(stabTips), 0, 1);

  // Registration on both flanks and under the port wing.
  const portSide = step(float(0), p.x);
  const ru = mix(p.z.add(3.52).div(1.4), float(-2.12).sub(p.z).div(1.4), portSide);
  const rv = p.y.add(0.215).div(0.305);
  const regSide = texture(decals.reg, vec2(ru, rv)).r.mul(between(ru, 0, 1)).mul(between(rv, 0, 1))
    .mul(is(0)).mul(step(float(0.3), abs(normalLocal.x)));
  const wu = p.x.sub(3.74).div(2.72), wv = p.z.add(0.86).div(0.6);
  const regWing = texture(decals.reg, vec2(wu, wv)).r.mul(between(wu, 0, 1)).mul(between(wv, 0, 1))
    .mul(is(1)).mul(step(normalLocal.y, float(-0.55)));

  // The flag on the fin, hoist forward.
  const fu = float(-4.89).sub(p.z).div(0.34), fv = p.y.sub(0.47).div(0.247);
  const flagFace = is(2).mul(step(float(0.55), abs(normalLocal.x))).mul(step(abs(p.x), float(0.2)));
  const flagTex = texture(decals.flag, vec2(fu, fv)).rgb;
  const inFlag = between(fu, 0, 1).mul(between(fv, 0, 1)).mul(flagFace);
  const flagEdge = between(fu, -0.045, 1.045).mul(between(fv, -0.06, 1.06)).mul(flagFace).mul(inFlag.oneMinus());

  let paintCol = mix(vec3(RED), vec3(CREAM), clamp(creamMask.add(regSide).add(regWing).add(flagEdge), 0, 1));
  paintCol = mix(paintCol, flagTex, inFlag);
  // Working paint: a little sun-faded and chalky on top, oil and exhaust film aft of the cowl underneath.
  const chalk = smoothstep(0.55, 0.95, normalLocal.y).mul(smoothstep(0.35, 0.85, n1.g));
  paintCol = mix(paintCol, paintCol.mul(1.04).add(vec3(0.0015, 0.001, 0.001)), chalk);
  const grime = smoothstep(-0.72, -1.08, p.y).mul(fuselagePart).mul(smoothstep(0.3, 0.76, streaks.g)).mul(0.5);
  paintCol = mix(paintCol, vec3(0.045, 0.022, 0.016), grime);
  // Oil mist off the engine, drawn back along the flanks in the slipstream.
  const oil = streaks.b;
  const oilFilm = fuselagePart.mul(smoothstep(-1.6, 1.9, p.z)).mul(step(p.z, float(2.35))).mul(smoothstep(-0.7, -0.1, p.y).oneMinus())
    .mul(smoothstep(0.46, 0.74, oil)).mul(0.55);
  paintCol = mix(paintCol, vec3(0.05, 0.016, 0.01), oilFilm);
  // Wings weather in the direction of flight: sun-bleached and dirtied streaks running along the chord, and a
  // greyer film toward the trailing edge.
  const flow = texture(noise, vec2(p.x.mul(0.47).add(p.z.mul(0.015)), p.z.mul(0.12)));
  const flowN = flow.g, flowF = flow.b;
  const aloft = is(1).add(is(3)).clamp(0, 1);
  const trailing = smoothstep(-0.9, 0.52, p.z).oneMinus().mul(is(1)).add(is(3).mul(0.7));
  const wash = smoothstep(0.52, 0.8, flowN.mul(0.62).add(flowF.mul(0.38))).mul(aloft).mul(trailing.mul(0.7).add(0.3));
  paintCol = mix(paintCol, paintCol.mul(0.55).add(vec3(0.014, 0.007, 0.005)), wash.mul(0.75));
  const bleach = smoothstep(0.55, 0.82, flowN.oneMinus()).mul(aloft).mul(smoothstep(0.4, 0.85, normalLocal.y));
  paintCol = mix(paintCol, paintCol.mul(1.22).add(vec3(0.008, 0.004, 0.003)), bleach.mul(0.7));
  // What a working wing carries on top: three fuel fillers to a side, each in its ring of bare metal with a dark
  // tongue of spilt fuel drawn back from it by the airflow.
  const wingTop = is(1).mul(step(float(0.55), normalLocal.y));
  const bay5 = abs(p.x);
  const capX = min(abs(bay5.sub(1.34)), min(abs(bay5.sub(2.46)), abs(bay5.sub(4.7))));
  const capD = length(vec2(capX, p.z.sub(0.02)));
  const fuelCap = aa(capD, 0.052).mul(wingTop);
  const capHub = aa(capD, 0.027).mul(wingTop);
  const aftOfCap = float(0.0).sub(p.z).max(0);
  const spill = exp(capX.div(aftOfCap.mul(0.09).add(0.045)).pow2().negate()).mul(smoothstep(0.02, 0.09, aftOfCap)).mul(exp(aftOfCap.div(-0.62)))
    .mul(smoothstep(0.3, 0.72, flowF).mul(0.7).add(0.3)).mul(wingTop);
  paintCol = mix(paintCol, vec3(0.03, 0.012, 0.009), spill.mul(0.62));
  paintCol = mix(paintCol, mix(vec3(0.34, 0.35, 0.36), vec3(0.09, 0.09, 0.095), capHub), fuelCap);
  // Stones and spray chip the leading edges back to the metal.
  const leading = is(1).add(is(2)).add(is(3)).clamp(0, 1).mul(smoothstep(0.72, 0.95, normalLocal.z));
  const chips = leading.mul(smoothstep(0.7, 0.8, fine)).mul(clamp(float(0.02).div(fp), 0, 1));
  paintCol = mix(paintCol, vec3(0.36, 0.37, 0.38), chips);

  // Bare aluminium floats and fittings; the bottoms carry a darker, satin anti-corrosion coat.
  const floatStripe = aa(abs(p.y.add(1.945)), 0.036).mul(is(6)).mul(step(p.z, float(3.2)));
  const floatPin = aa(abs(p.y.add(2.003)), 0.007).mul(is(6)).mul(step(p.z, float(3.1)));
  // Where boots go, between the struts: a narrow grip coat, worn and only a little duller than the metal round it.
  const walk = aa(abs(abs(p.x).sub(1.25)), 0.085).mul(is(6)).mul(smoothstep(0.82, 0.93, normalLocal.y)).mul(between(p.z, -1.1, 1.75));
  const grit = fine.sub(0.5);
  const alu = vec3(color(0x7d848b)).mul(n1.g.mul(0.22).add(0.89)).mul(brushed.mul(0.24).add(0.88));
  // Dried spray and weed stain along the foot of the topsides.
  const tide = smoothstep(-2.03, -2.14, p.y).mul(smoothstep(0.3, 0.75, streaks.g.add(brushed.sub(0.5).mul(0.6))));
  // The deck stands in the sky's light and the topsides turn away under it down to the chine: the shading that
  // gives a long round float its section from any side.
  const section = mix(float(0.7), float(1.12), smoothstep(-2.16, -1.83, p.y));
  const side = mix(alu, alu.mul(vec3(0.55, 0.53, 0.46)), tide.mul(0.75)).mul(section);
  const topsides = mix(side, vec3(color(0x62686c)).mul(grit.mul(0.7).add(1)), walk.mul(0.75));
  let col = paintCol;
  col = mix(col, mix(mix(topsides, vec3(color(0x1d2022)), floatPin), vec3(RED), floatStripe), is(6));
  // The bottoms: a darker satin coat, scuffed paler along the keel, so the V of the hull reads.
  const keelWear = smoothstep(0.07, 0.01, abs(abs(p.x).sub(1.25))).mul(smoothstep(0.35, 0.7, streaks.g));
  col = mix(col, vec3(color(0x717a83)).mul(streaks.g.mul(0.42).add(0.77)).mul(brushed.mul(0.28).add(0.86)).mul(keelWear.mul(0.5).add(1)), is(7));
  col = mix(col, vec3(color(0xc4c6c8)), is(8));

  // Exhaust soot down the starboard belly, fading aft.
  const soot = step(p.x, float(-0.12))
    .mul(smoothstep(-2.6, 1.7, p.z)).mul(smoothstep(1.72, 1.84, p.z).oneMinus())
    .mul(smoothstep(-1.08, -0.8, p.y).oneMinus())
    .mul(smoothstep(0.2, 0.75, streaks.r)).mul(fuselagePart);
  col = mix(col, vec3(0.012, 0.01, 0.009), soot.mul(0.72));

  // The strip's paint is never one even black: it is wiped, scuffed and dusted.
  col = mix(col, vec3(color(0x0d1012)).mul(grit.mul(0.2).add(n1.r.mul(0.34).add(n1.b.mul(0.16)).add(0.75))), glarePanel);

  const metalPart = clamp(is(6).mul(floatStripe.oneMinus()).mul(floatPin.oneMinus()).mul(walk.mul(0.6).oneMinus()).mul(0.72)
    .add(is(7).mul(0.38)).add(is(8)).add(chips), 0, 1);
  const painted = clamp(float(1).sub(is(6).mul(floatStripe.oneMinus()).add(is(7)).add(is(8)).add(glarePanel).add(chips)), 0, 1);
  const bare = is(6).add(is(7)).clamp(0, 1);

  // Rib tapes under the wing: the one piece of structure that still reads as the aircraft passes overhead.
  const ribs = aa(rep(abs(p.x).add(0.13), 0.56), 0.017).mul(clamp(float(0.03).div(fp), 0, 1))
    .mul(is(1)).mul(smoothstep(0.55, 0.8, normalLocal.y.negate()));

  // Ribs and stringers show through the skin on top of the wing and tailplane as soft bands, broad enough to
  // read from the chase camera: dirt and fading lie differently over the structure.
  const structure = aa(rep(abs(p.x).add(0.13), 0.56), 0.028).mul(is(1).add(is(3)).clamp(0, 1))
    .mul(clamp(float(0.09).div(fp), 0, 1)).mul(smoothstep(0.55, 0.8, normalLocal.y));
  // (The floats' sheets differ only slightly: a strong checker of tones made them look like leaded glass.)
  const albedo = col.mul(n1.r.mul(0.13).add(0.935)).mul(h1.sub(0.5).mul(mix(float(0.15), float(0.08), bare)).add(1))
    .mul(float(1).sub(line.mul(0.38)).sub(rivet.mul(0.2)).sub(doors.mul(0.74)).sub(ribs.mul(0.3)).sub(structure.mul(0.17)).sub(structureLines.mul(0.62)).clamp(0.1, 1));
  // Flaps, ailerons and elevators are covered and painted apart from the wing: never quite its tone.
  const controls = is(1).mul(step(p.z, float(-0.712))).mul(between(abs(p.x), 0.83, 6.72)).add(is(3).mul(step(p.z, float(-5.44))));
  m.colorNode = albedo.mul(controls.mul(-0.12).add(1));
  const metal = metalPart.mul(mix(float(0.84), float(0.95), is(8)));
  let rough = float(0.38).add(n1.g.sub(0.5).mul(0.2)).add(h2.sub(0.5).mul(0.2)).add(chalk.mul(0.13)).add(grime.mul(0.25));
  // Where the surface turns through a wide angle inside one pixel (a leading edge far off) its highlight is spread
  // to match, or it twinkles along the silhouette as a row of bright dots.
  const spread = specularSpread();
  // Weathered float alloy: a dull satin that still carries the water's light, never a mirror that burns out.
  rough = mix(rough, float(0.5).add(n1.b.sub(0.5).mul(0.22)).add(h2.sub(0.5).mul(0.08)).add(brushed.sub(0.5).mul(0.18)).add(tide.mul(0.16)), is(6).mul(floatStripe.oneMinus()));
  rough = mix(rough, float(0.56).add(h2.sub(0.5).mul(0.08)).add(streaks.g.sub(0.5).mul(0.24)), is(7));
  rough = mix(rough, float(0.82), walk);
  rough = mix(rough, float(0.26), is(8)).add(structure.mul(0.14));
  rough = mix(rough, float(0.86).add(n1.b.sub(0.5).mul(0.2)), glarePanel);
  rough = rough.add(spill.mul(0.2));
  m.roughnessNode = clamp(max(rough.add(line.mul(0.2)).add(soot.mul(0.35)), spread), 0.08, 1);
  // Paint under lacquer barely reflects on its own. Left at full strength it lays a second white sheen over the
  // clearcoat's, and a backlit wing seen at a grazing angle turns salmon pink instead of staying red.
  const viewDir = normalize(cameraPosition.sub(positionWorld));
  const facingEye = abs(dot(normalWorld, viewDir));
  // Flown straight into the sunrise and seen from behind, a flank takes the sun at a glancing angle and throws it
  // whole at the lens, off lacquer and metal alike: a burnt-out slab where the aeroplane should be red. Only the
  // upright sides of fuselage and floats are eased (the thin bright line along a wing edge stays).
  const flank = is(0).add(is(4)).add(is(6).add(is(7)).mul(0.25)).clamp(0, 1).mul(smoothstep(0.25, 0.7, abs(normalLocal.x)));
  const dazzle = flank.mul(smoothstep(0.3, 0.68, dot(viewDir.negate(), A.sunDir))).mul(U.cockpit.oneMinus());
  m.specularIntensityNode = mix(float(1), float(0.2), painted).mul(float(1).sub(glarePanel.mul(0.9))).mul(float(1).sub(dazzle.mul(0.93)));
  m.metalnessNode = metal.mul(float(1).sub(dazzle.mul(0.7)));
  // Where a surface seen from outside throws the sun straight at the lens, its lacquer's ripple and dust spread
  // that image into a soft sheen: a mirror-sharp one burns a white hole that swallows the whole flank.
  const sunImage = pow(max(dot(reflect(viewDir.negate(), normalWorld), A.sunDir), 0), 18).mul(U.cockpit.oneMinus());
  // (Eased right off at the silhouette itself, where the full mirror of a grazing angle makes a crawling bright rim.)
  m.clearcoatNode = painted.mul(mix(float(0.52), float(0.95), smoothstep(0.04, 0.6, facingEye))).mul(smoothstep(0.0, 0.2, facingEye).mul(0.7).add(0.3))
    .mul(float(1).sub(soot.mul(0.6))).mul(float(1).sub(grime.mul(0.6))).mul(float(1).sub(oilFilm.mul(0.4))).mul(float(1).sub(wash.mul(0.25)))
    .mul(float(1).sub(sunImage.mul(0.4))).mul(float(1).sub(dazzle.mul(0.9))).mul(float(1).sub(spill.mul(0.55)))
    // From the seat the whole nose is seen at a grazing angle: a polariser's worth less sheen keeps it red.
    .mul(float(1).sub(noseFromSeat.mul(0.45)));
  // At a grazing angle the lacquer's ripple spreads the sun into a long soft sheen instead of a white flare.
  const grazingBlur = pow(float(1).sub(clamp(facingEye, 0, 1)), 3).mul(0.11);
  m.clearcoatRoughnessNode = clamp(max(float(0.05).add(n1.b.mul(0.045)).add(h3.sub(0.5).mul(0.085)).add(grazingBlur).add(sunImage.mul(0.1))
    .add(soot.mul(0.35)).add(line.mul(0.2)).add(wash.mul(0.12)).add(noseFromSeat.mul(0.075)), spread), 0.04, 1);
  m.clearcoat = 1;

  // A mirror-calm fjord throws the sky and the sun back up: the undersides of a low aircraft are never black.
  const under = fjord.bounce(normalWorld);
  // Far off, a trace of its own light keeps the red readable as a hero colour against hazed rock.
  const away = smoothstep(120, 520, length(cameraPosition.sub(positionWorld)));
  const carry = albedo.mul(A.mid.mul(0.5).add(A.sunColor.mul(A.sunIntensity).mul(0.05))).mul(away).mul(painted).mul(0.55);
  // Backlit (the chase shot flies straight into the sunrise) every face turned to the camera is a shaded one:
  // a little sky light keeps those the aircraft's red rather than brown.
  const backlit = pow(max(dot(viewDir.negate(), A.sunDir), 0), 3);
  const lift = albedo.mul(A.mid.mul(0.55).add(A.horizonAway.mul(0.3))).mul(backlit).mul(painted).mul(0.17);
  // The underside's gloss mirrors the water, and in it the sky and the far wall: a cool grey bloom over the red
  // where the open sky lies in the water, warm toward the sunrise, dappled by slow ripples from below. Without it
  // a banking wing's underside is one flat poster red.
  const facesDown = smoothstep(0.15, -0.7, normalWorld.y);
  const sunwards = smoothstep(-0.55, 0.85, dot(normalize(normalWorld.xz.add(vec2(1e-4, 2e-4))), normalize(A.sunDir.xz)));
  const dapple = texture(noise, positionWorld.xz.mul(1 / 19).add(p.xz.mul(0.11)).add(vec2(U.time.mul(0.07), U.time.mul(0.043)))).g;
  const fromWater = mix(A.mid.mul(0.72).add(A.zenith.mul(0.28)), A.horizonSun.mul(0.5).add(A.horizonAway.mul(0.2)), sunwards.mul(0.75))
    .mul(facesDown).mul(smoothstep(0.24, 0.8, dapple).mul(1.05).add(0.42))
    .mul(pow(float(1).sub(facingEye.clamp(0, 1)), 2).mul(1.1).add(0.55))
    .mul(painted.add(is(7).mul(0.8)).add(is(6).mul(0.35)).clamp(0, 1)).mul(U.cockpit.oneMinus()).mul(0.036);
  // (The floats hang nearest the water, and their satin alloy takes more of its light than a metal mirror would.)
  m.emissiveNode = albedo.mul(under).mul(mix(mix(float(1), float(0.34), metalPart), float(1.15), bare)).add(carry).add(lift).add(fromWater);

  // Oil-canning: riveted sheet is never flat, which is what breaks the sky's reflection into a real surface.
  const wave = (k, amp, phase) => vec3(...k).mul(cos(dot(p, vec3(...k)).add(phase)).mul(amp));
  const tilt = vec3(h1.sub(0.5), h2.sub(0.5), h3.sub(0.5)).mul(mix(float(0.011), float(0.019), bare)).mul(painted.add(metalPart).clamp(0, 1));
  const grad = wave([5.1, 7.3, 9.2], 0.00062, 0).add(wave([-8.7, 3.1, 11.9], 0.00048, 1.7)).add(wave([13.3, -9.8, 4.4], 0.0003, 4.1)).add(tilt);
  const bent = normalize(normalLocal.sub(grad.sub(normalLocal.mul(dot(grad, normalLocal)))));
  // Relief: the joints are shallow grooves, the rivet heads stand proud, the doors sit in their gaps. It fades out
  // before a pixel grows too coarse to hold it.
  const near = clamp(float(0.0072).div(fp).sub(0.45), 0, 1);
  const relief = smoothstep(0.0012, 0.0065, seam).sub(1).mul(0.0009)
    .add(float(1).sub(smoothstep(0.0022, 0.0062, rivetDist)).mul(0.0008))
    .sub(doors.mul(0.0016))
    .add(grit.mul(walk).mul(0.0022))
    .mul(near).mul(float(1).sub(glarePanel.mul(0.7))).mul(float(1).sub(noseFromSeat.mul(0.85)));
  const surfaceNormal = bumped(relief, transformNormalToView(bent));
  m.normalNode = surfaceNormal;
  m.clearcoatNormalNode = surfaceNormal;
  return m;
}

/**
 * Struts, wires and aerials. From a distance a 1 cm wire covers a fraction of a pixel and breaks into crawling
 * dashes, so each vertex is pushed out from the member's centre line until it is a little over a pixel across, and
 * the coverage is thinned by as much as it was widened (alpha to coverage over the 4x multisampling).
 */
function thinMaterial(fjord) {
  const m = new THREE.MeshPhysicalNodeMaterial();
  // A pixel or two wide, they are all silhouette: the grazing-angle mirror along it would sparkle in dots.
  m.specularIntensityNode = float(0.3);
  const rm = attribute('aRM', 'vec2');
  const half = attribute('aThin', 'float');
  const albedo = attribute('color', 'vec3');
  const depth = modelViewMatrix.mul(vec4(attribute('aSpine', 'vec3'), 1)).z.negate().max(0.2);
  // (A pixel of the delivered picture: the film draws supersampled, and its wires must not come out finer.)
  const pixel = depth.mul(2).mul(captureScale).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
  const want = pixel.mul(0.66);
  m.positionNode = positionGeometry.add(normalGeometry.mul(max(want.sub(half), 0)));
  // The shadow is cast by the real member, not the widened one.
  m.castShadowPositionNode = positionGeometry;
  m.opacityNode = clamp(varying(half.div(max(half, want))).sqrt(), 0.3, 1);
  m.alphaToCoverage = true;
  m.colorNode = albedo;
  // A member a pixel or two across turns its whole round inside them: its glint is broadened to suit.
  m.roughnessNode = clamp(max(rm.x, specularSpread().add(smoothstep(0.004, 0.05, pixel.mul(1.0)).mul(0.28))), 0.08, 1);
  m.metalnessNode = rm.y;
  m.emissiveNode = albedo.mul(fjord.bounce(normalWorld)).mul(mix(float(1), float(0.4), rm.y));
  return m;
}

function hardMaterial(A, fill) {
  const m = new THREE.MeshStandardNodeMaterial();
  const rm = attribute('aRM', 'vec2');
  m.colorNode = attribute('color', 'vec3');
  m.roughnessNode = rm.x;
  m.metalnessNode = rm.y;
  m.aoNode = attribute('aAO', 'float');
  m.emissiveNode = fill(attribute('color', 'vec3'));
  return m;
}

/** Cabin cloth, leather and trim: vertex colour with a fine grain in colour and relief. */
function softMaterial(A, textures) {
  const m = new THREE.MeshStandardNodeMaterial();
  const rm = attribute('aRM', 'vec2');
  const q = positionGeometry;
  const coords = vec2(q.x.mul(2.9).add(q.y.mul(1.1)), q.z.mul(2.9).add(q.y.mul(2.3)));
  const mottle = texture(textures.noise, coords.mul(0.9)).g;
  const grain = texture(textures.noise, coords.mul(2.1)).b;
  const albedo = attribute('color', 'vec3').mul(mottle.mul(0.26).add(grain.mul(0.12)).add(0.81));
  m.colorNode = albedo;
  // Barely there: any stronger and, half a metre away, leather and cloth turn into sandpaper.
  m.normalNode = bumped(texture(textures.noise, coords.mul(1.5)).b.mul(0.0004), normalViewGeometry);
  m.roughnessNode = clamp(rm.x.add(grain.sub(0.5).mul(0.18)), 0.1, 1);
  m.metalnessNode = rm.y;
  m.aoNode = attribute('aAO', 'float');
  m.emissiveNode = cabinFill(A, albedo);
  return m;
}

/**
 * What the pilot wears: waxed cotton (the default), corduroy, ribbed wool and leather, told apart by their
 * roughness codes (see KIND in pilot.js). Wale and rib run in model space; the weave is only a whisper.
 */
function pilotClothMaterial(A, textures) {
  const m = new THREE.MeshStandardNodeMaterial();
  const rm = attribute('aRM', 'vec2');
  const q = positionGeometry;
  const cord = step(abs(rm.x.sub(0.975)), float(0.004));
  const knit = step(abs(rm.x.sub(0.99)), float(0.004));
  const leather = step(rm.x, float(0.6));
  const broad = triplanar(textures.noise, 'g', 1.9);
  const mid = triplanar(textures.noise, 'b', 5.4);
  const around = atan(q.x.sub(0.34), q.z.sub(0.259));
  const ribs = abs(sin(around.mul(44)));
  const wale = abs(sin(around.mul(46).add(q.y.mul(210))));
  // Waxed cotton wears pale along its high spots; leather darkens where it creases.
  const tone = broad.sub(0.5).mul(mix(float(0.3), float(0.2), leather)).add(mid.sub(0.5).mul(0.15)).add(1)
    .mul(mix(float(1), ribs.mul(0.4).add(0.74), knit))
    .mul(mix(float(1), wale.mul(0.16).add(0.9), cord));
  const albedo = attribute('color', 'vec3').mul(tone);
  m.colorNode = albedo;
  // Worn leather: a net of fine creases between the grains, which also break up the shine.
  const grainA = triplanar(textures.noise, 'b', 23);
  const crease = pow(float(1).sub(abs(grainA.sub(0.5)).mul(4.4)).clamp(0, 1), 3).mul(leather);
  const scuff = smoothstep(0.52, 0.74, triplanar(textures.noise, 'g', 8.5)).mul(leather);
  m.colorNode = albedo.mul(float(1).sub(crease.mul(0.36)).add(scuff.mul(0.3)));
  const height = broad.mul(0.0012).add(mid.mul(0.0004)).mul(mix(float(1), float(0.35), leather))
    .add(ribs.mul(0.0016).mul(knit)).add(wale.mul(0.00042).mul(cord))
    .sub(crease.mul(0.0002)).add(grainA.mul(0.00011).mul(leather));
  m.normalNode = bumped(height, normalViewGeometry);
  const rough = mix(rm.x, float(0.96), cord.add(knit).clamp(0, 1));
  m.roughnessNode = clamp(rough.add(mid.sub(0.5).mul(0.2)).add(crease.mul(0.22)).add(scuff.mul(0.18))
    .sub(broad.sub(0.5).mul(0.3).mul(leather)), 0.2, 1);
  m.metalnessNode = float(0);
  m.aoNode = attribute('aAO', 'float');
  // Napped cloth catches a rim far more than smooth leather does.
  const nap = mix(float(1), float(1.45), cord.add(knit).clamp(0, 1)).mul(mix(float(1), float(0.7), leather));
  m.emissiveNode = pilotFill(A, albedo).add(rimLight(A, albedo, nap));
  return m;
}

/**
 * Skin: uneven colour with freckles and flush, pores, the folds across the back of a turned neck, short hairs
 * running down into the nape, a shine that changes from patch to patch; a warm soft edge, and ears that glow a
 * little against the light.
 */
function fleshMaterial(A) {
  const m = new THREE.MeshStandardNodeMaterial();
  const rm = attribute('aRM', 'vec2');
  const q = positionGeometry;
  const local = q.sub(vec3(HEAD.x, HEAD.y, HEAD.z));
  // Solid noise, so neck and jaw carry no streaks whichever way they turn.
  const mottle = mx_noise_float(q.mul(150));
  const pore = mx_noise_float(q.mul(640));
  const flush = mx_noise_float(q.mul(48).add(3.1));
  const fleck = smoothstep(0.34, 0.6, mx_noise_float(q.mul(310).add(11.7)));
  // The nape: behind the ears and below the hairline.
  const nape = smoothstep(-0.062, -0.022, local.z).oneMinus().mul(smoothstep(-0.062, -0.05, local.y).oneMinus());
  // Two or three folds that run round the back of the neck, wandering and dying out toward the sides.
  const sag = sin(local.x.mul(47).add(0.6)).mul(0.0036).add(mx_noise_float(q.mul(70)).mul(0.0025));
  // (pow2, never pow(x, 2): WGSL's pow of a negative number is NaN, and the picture silently loses whatever it fed.)
  const fold = (y, w) => exp(local.y.sub(y).sub(sag).div(w).pow2().negate());
  // (All above the collar, which covers the neck from about 11 cm below the middle of the head.)
  const folds = fold(-0.079, 0.0015).mul(0.65).add(fold(-0.0935, 0.002)).add(fold(-0.107, 0.0017).mul(0.75))
    .mul(nape).mul(smoothstep(0.026, 0.06, abs(local.x)).oneMinus());
  const fuzz = smoothstep(0.1, 0.52, mx_noise_float(vec3(q.x.mul(780), q.y.mul(210), q.z.mul(780))))
    .mul(smoothstep(-0.118, -0.06, local.y)).mul(nape);
  // The crinkled net of a weathered nape: short cross-hatched creases a few millimetres apart.
  const net = float(1).sub(abs(mx_noise_float(vec3(q.x.mul(250), q.y.mul(430).add(q.x.mul(170)), q.z.mul(250)))).mul(3.4)).clamp(0, 1).pow2();
  // The skin lies in shadow where the collar closes round it and under the edge of the hair.
  const tucked = float(1).sub(smoothstep(-0.135, -0.104, local.y)).mul(0.36);
  const hairShade = smoothstep(-0.074, -0.048, local.y).mul(nape).mul(0.2);
  const albedo = attribute('color', 'vec3').mul(mottle.mul(0.13).add(pore.mul(0.085)).add(1)).mul(1.05)
    .mul(mix(vec3(0.95, 1.01, 1.02), vec3(1.06, 0.955, 0.935), clamp(flush.mul(1.5).add(0.5), 0, 1)))
    .mul(float(1).sub(fleck.mul(0.18)))
    .mul(float(1).sub(folds.mul(0.32)).sub(net.mul(nape).mul(0.08)))
    .mul(float(1).sub(tucked).sub(hairShade))
    .mul(mix(vec3(1), vec3(0.42, 0.36, 0.32), fuzz.mul(0.8)));
  m.colorNode = albedo;
  m.normalNode = bumped(pore.mul(0.00007).add(mottle.mul(0.00026)).sub(folds.mul(0.0012)).add(fuzz.mul(0.00006)), normalViewGeometry);
  // Dry, matt skin: any more shine and it turns to wax.
  m.roughnessNode = clamp(rm.x.add(0.15).add(mottle.mul(0.13)).add(pore.mul(0.05)).add(folds.mul(0.1)).add(fuzz.mul(0.16)).add(net.mul(0.08)), 0.66, 0.95);
  m.metalnessNode = float(0);
  m.aoNode = attribute('aAO', 'float');
  const view = normalize(cameraPosition.sub(positionWorld));
  const into = pow(max(dot(view.negate(), A.sunDir), 0), 3);
  const sun = A.sunColor.mul(A.sunIntensity).mul(A.sunVisible).mul(sunVisNode);
  // rm.y marks the ears (not a metalness here): thin enough for a low sun ahead to shine through.
  const through = albedo.mul(vec3(1.3, 0.56, 0.38)).mul(sun).mul(into.mul(0.045).add(0.004)).mul(rm.y).mul(U.cockpit);
  // Light that has soaked in comes out a little warm where the skin turns away from the bright windows.
  const soak = albedo.mul(vec3(0.36, 0.2, 0.14)).mul(A.horizonSun).mul(pow(float(1).sub(abs(dot(normalWorldGeometry, view))).clamp(0, 1), 1.3).mul(0.018)).mul(U.cockpit);
  // The warm edge is mostly the colour of the light, not of the skin: lit by its own red twice over it glows pink.
  const tan = mix(albedo, vec3(dot(albedo, vec3(0.3, 0.59, 0.11))), 0.62);
  m.emissiveNode = pilotFill(A, albedo).add(rimLight(A, tan, 0.52)).add(through).add(soak);
  return m;
}

/**
 * Hair. Strands run along the spiral the hair is combed in (the same field pilot.js lays its locks on): streaks of
 * lighter and darker strand across it, a soft sheen sliding along it from the windscreen and, at the edge against
 * the light, the bright halo that tells the eye this is hair. With an atlas it draws the loose locks, their edges
 * resolved by the 4x multisampling (alpha to coverage).
 */
function hairMaterial(A, atlas) {
  const m = new THREE.MeshLambertNodeMaterial({ side: atlas ? THREE.DoubleSide : THREE.FrontSide });
  const toHead = HEAD_PIVOT.clone().sub(HEAD);
  const rel = positionGeometry.add(vec3(toHead.x, toHead.y, toHead.z));
  const d = normalize(rel.sub(vec3(0, 0.017, -0.01)).div(vec3(0.076, 0.094, 0.097)));
  const C = vec3(...HAIR_FLOW.crown.toArray()), Uu = vec3(...HAIR_FLOW.u.toArray()), W = vec3(...HAIR_FLOW.w.toArray());
  const phi = acos(clamp(dot(d, C), -0.999, 0.999));
  const theta = atan(dot(d, W), dot(d, Uu));
  const spiral = theta.sub(phi.mul(HAIR_FLOW.twist));
  // Sampled round a circle, so the pattern never meets itself in a seam. Far finer across the strands than along.
  const ring = (k, f, off) => mx_noise_float(vec3(cos(spiral).mul(k), sin(spiral).mul(k), phi.mul(f).add(off)));
  const lock = ring(14, 2.4, 0.3), strand = ring(46, 3.6, 7.1), thread = ring(92, 5.2, 3.9);
  const streak = clamp(lock.mul(0.3).add(strand.mul(0.46)).add(thread.mul(0.42)).add(0.5), 0, 1);

  const base = attribute('color', 'vec3').mul(streak.mul(1.1).add(0.44));
  const ao = attribute('aAO', 'float');
  m.colorNode = base;
  m.aoNode = ao;

  // Strand direction on the skull, turned into the world.
  const radial = Uu.mul(cos(theta)).add(W.mul(sin(theta)));
  const dPhi = C.mul(sin(phi).negate()).add(radial.mul(cos(phi)));
  const dTheta = Uu.mul(sin(theta).negate()).add(W.mul(cos(theta))).mul(sin(phi));
  const along = normalize(dPhi.add(dTheta.mul(HAIR_FLOW.twist)));
  const T = normalize(modelWorldMatrix.mul(vec4(along, 0)).xyz);
  const n = normalWorldGeometry;
  const view = normalize(cameraPosition.sub(positionWorld));
  const from = normalize(vec3(A.sunDir.x, A.sunDir.y.add(0.8), A.sunDir.z));
  const H = normalize(from.add(view));
  // Kajiya-Kay, with each strand shifted a little so the sheen breaks into threads.
  const th = dot(normalize(T.add(n.mul(strand.mul(0.34).add(0.08)))), H);
  const sheen = pow(max(float(1).sub(th.mul(th)), 0).sqrt(), 38).mul(smoothstep(-0.25, 0.5, dot(n, from)));
  const light = A.sunColor.mul(A.sunIntensity).mul(A.sunVisible).mul(sunVisNode.mul(0.7).add(0.3)).mul(0.04).add(A.horizonSun.mul(0.05));
  const gloss = vec3(0.4, 0.31, 0.23).mul(light).mul(sheen).mul(streak.pow(2).mul(2.1).add(0.04)).mul(smoothstep(0.2, 0.7, ao));
  // Outdoors, strands against a low sun light up along their edges.
  const into = max(dot(view.negate(), A.sunDir), 0);
  const backlit = base.mul(A.sunColor).mul(pow(into, 5).mul(A.sunIntensity).mul(0.022)).mul(sunVisNode).mul(A.sunVisible);
  const halo = rimLight(A, base.mul(1.2).add(vec3(0.021, 0.016, 0.01)), 1.15).mul(streak.mul(0.9).add(0.35));
  m.emissiveNode = backlit.add(pilotFill(A, base)).add(gloss.mul(U.cockpit.mul(0.7).add(0.3))).add(halo);

  if (atlas) {
    const t = texture(atlas, uv());
    const cover = clamp(t.a.mul(1.35), 0, 1).mul(float(1).sub(smoothstep(0.86, 1.0, uv().y)));
    m.colorNode = vec4(base.mul(t.r.mul(0.9).add(0.45)), 1);
    m.opacityNode = cover;
    m.maskNode = cover.greaterThan(0.06);
    m.alphaToCoverage = true;
  }
  return m;
}

function panelMaterial(A) {
  const m = new THREE.MeshStandardNodeMaterial();
  const t = texture(createPanelAtlas(), uv());
  m.colorNode = t.rgb;
  m.roughnessNode = float(0.42);
  m.metalnessNode = float(0);
  m.aoNode = attribute('aAO', 'float');
  // Post lighting on the dials at first light, and the radios' own amber windows at any hour.
  const markings = t.rgb.mul(t.rgb).mul(vec3(1.0, 0.8, 0.56)).mul(A.lamps.mul(0.55).add(0.1));
  const amber = t.rgb.mul(smoothstep(0.16, 0.45, t.r.sub(t.b))).mul(A.lamps.mul(0.5).add(0.35));
  m.emissiveNode = markings.add(amber).add(cabinFill(A, t.rgb));
  return m;
}

/**
 * Perspex: premultiplied, so the sky's reflection stays bright however clear the pane is. From outside it
 * mirrors the sunrise and the walls; from the seat (U.cockpit = 1) it is nearly invisible but not quite: sun haze
 * on the film of dust and salt, and the faint reflection of the glare shield standing in the foot of the
 * windscreen.
 */
function glassMaterial(atmosphere, textures, fjord) {
  const A = atmosphere.uniforms;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.forceSinglePass = true;
  m.fog = false;
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  const view = normalize(cameraPosition.sub(positionWorld));
  const facing = dot(normalWorld, view);
  const n = normalWorld.mul(step(float(0), facing).mul(2).sub(1));
  const ndv = clamp(abs(facing), 0, 1);
  const F = pow(float(1).sub(ndv), 5).mul(0.96).add(0.04);
  const R = reflect(view.negate(), n);
  const walls = fjord.walls(vec3(R.x, abs(R.y), R.z), float(0.015));
  const sky = mix(atmosphere.skyReflect(R), walls.rock, walls.cliff);
  const mirrored = mix(vec3(0.024, 0.034, 0.038), sky, smoothstep(-0.16, 0.02, R.y));
  const sunOn = sunVisNode.mul(A.sunVisible);
  const glint = A.sunColor.mul(pow(max(dot(R, A.sunDir), 0), 700).mul(A.sunIntensity).mul(0.7)).mul(sunOn);

  const outAlpha = clamp(F.mul(0.8).add(0.22), 0, 0.93);
  const outside = vec4(mirrored.mul(F.mul(1.15).add(0.045)).add(vec3(0.006, 0.009, 0.011).mul(outAlpha)).add(glint), outAlpha);

  // Everything below is keyed to model space: anything keyed to the world slides across the pane as it flies.
  const q = positionGeometry;
  const into = max(dot(view.negate(), A.sunDir), 0);
  const screen = smoothstep(1.0, 1.07, q.z);
  const smudge = texture(textures.noise, q.xy.mul(1.35).add(vec2(0.21, 0.57))).g;
  // The low sun on a film of dust and salt: a soft veil round it, uneven where the pane was last wiped. (Drawn
  // scratches and specks were tried: at this size they read as rain.)
  const sunTint = A.sunColor.mul(sunOn);
  const veil = sunTint.mul(pow(into, 14).mul(0.007).add(pow(into, 60).mul(0.016))).mul(smudge.mul(1.5).add(0.25));
  // The foot of the screen mirrors the pale top of the glare shield; the upper corner, the cabin's far window.
  const foot = smoothstep(0.2, 0.035, q.y).mul(screen);
  const shield = A.horizonSun.mul(0.028).add(A.mid.mul(0.012)).mul(foot).mul(smudge.mul(0.5).add(0.75));
  const across = q.x.mul(0.72).add(q.y);
  const streak = exp(across.sub(0.62).div(0.075).pow2().negate()).add(exp(across.sub(0.4).div(0.025).pow2().negate()).mul(0.6));
  const cabinGhost = A.mid.mul(0.016).mul(streak).mul(screen);
  const sideHaze = A.mid.mul(0.011).add(A.horizonAway.mul(0.006)).mul(screen.oneMinus()).mul(smudge.mul(0.7).add(0.65));
  const insideRGB = mirrored.mul(F.mul(0.045)).add(veil).add(shield).add(cabinGhost).add(sideHaze);
  const inside = vec4(insideRGB, F.mul(0.035).add(0.018).add(foot.mul(0.035)));
  m.colorNode = mix(outside, inside, U.cockpit);
  return m;
}

/**
 * The turning propeller as a film camera sees it: ONE disc centred on the spinner. One material, two pictures of
 * it (U.cockpit picks), both premultiplied.
 *
 * FROM OUTSIDE it is very faint, with nothing in it that has the outline of a blade:
 *   - six soft sectors, evenly spaced round the whole circle, each a wedge running into the hub, its trailing side
 *     drawn out and its leading side shorter, bent a little by the rolling shutter;
 *   - broken streaks that follow the circle, as everything on a spinning blade is smeared along its own path;
 *   - denser toward the hub (a blade fills more of a small circle), ending softly where the tips end;
 *   - on the sun's side only, the painted tips as a thin broken part of an arc, and one soft glint.
 *   The pattern steps 83 degrees every sixtieth of a second, 23 of them past its own sixty-degree spacing, so it
 *   strobes round as a filmed propeller does.
 *
 * FROM THE SEAT it is the point of the shot. Only the outer half shows over the cowl, so what says "disc" has to be
 * out there:
 *   - a thin dark film with a definite round edge, a little denser toward the tips: inside differs from outside;
 *   - three soft ghost blades, a third of a turn apart, turning slowly and evenly one way (U.propTurn): each a
 *     swept-back wedge running into the hub, sharp ahead and drawn out behind, a dim sheen along its leading edge so
 *     that it shows on dark rock as well as on bright haze;
 *   - the painted tips as one broad soft band just inside the edge: brightest toward the sun and where a blade is
 *     passing, broken along its own path. (Thin, crisp or even it reads as a gunsight; thin and faint, a scratch.)
 * (The old seat picture failed because its darkening and its sheen cancelled over rock, and its density fell away
 * toward the rim, which is all the pilot sees: no edge, so no disc.)
 * (Never pow(x, 2) here: WGSL's pow of a negative number is NaN, and the whole disc silently vanishes.)
 */
function discMaterial(A, textures) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.forceSinglePass = true;
  m.fog = false;
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  const TAU = Math.PI * 2;
  const xy = positionGeometry.xy;
  const noise = textures.noise;
  // Neutral, not the blue of the sky: tinted, the disc reads as a pane of coloured glass.
  const neutral = (c) => mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))).mul(vec3(1.05, 1.0, 0.93)), c, 0.15);
  // What lights it: the open sky and the low sun.
  const lights = () => ({
    sunLight: A.sunColor.mul(A.sunIntensity).mul(sunVisNode.mul(A.sunVisible)),
    air: A.mid.mul(0.62).add(A.horizonAway.mul(0.2)),
  });
  /** How far a point of the disc lies toward the sun, -1 .. 1. */
  const sunward = (r) => dot(xy.div(r.max(1e-3)), normalize(U.sunLocal.xy.add(vec2(1e-4, 1e-3))));

  const outside = () => {
    const r = length(xy).toVar();
    // Angles in whole turns. Every multiple used below comes whole round a turn, so no pattern has a seam where atan
    // wraps, and the noise is read at a fixed mip level so that the wrap draws no line either.
    const turn = atan(xy.y, xy.x).div(TAU).toVar();
    const spun = U.propPhase.div(TAU);
    const { sunLight, air } = lights();

    // ---- the six sectors
    const u = turn.sub(spun).add(r.sub(0.75).mul(0.07)).mul(6);
    const f = fract(u);
    const lobe = smoothstep(0.0, 0.7, f).mul(smoothstep(0.7, 1.0, f).oneMinus()).max(1e-4).pow(1.15);
    // No two frames expose a sector quite alike (only a little: a strong one beside weak ones would be a paddle).
    const cell = floor(u).sub(floor(floor(u).div(6)).mul(6));
    const beat = floor(U.time.mul(60));
    const strength = hash11(cell.add(beat.sub(floor(beat.div(53)).mul(53)).mul(0.173))).mul(0.3).add(0.85);

    // ---- smear along the path: broad broken bands, and finer ones inside them
    const broad = smoothstep(0.2, 0.8, texture(noise, vec2(turn.sub(spun.mul(0.63)).mul(4), r.mul(1.7).add(0.13).add(spun.mul(0.017)))).level(1).r);
    // (The fine ones run slightly spiral and creep from frame to frame: held to one radius they would stand as drawn rings.)
    const fine = texture(noise, vec2(turn.sub(spun.mul(0.29)), r.mul(3.7).add(0.52).add(turn).add(spun.mul(0.07)))).level(1).g.sub(0.5);

    // ---- how much of the view the blades fill
    const hub = exp(r.sub(0.18).max(0).div(-0.4)).mul(0.9).add(0.62);
    const span = smoothstep(0.172, 0.27, r).mul(smoothstep(1.215, 1.292, r).oneMinus());
    const grain = broad.mul(0.13).add(fine.mul(0.17)).add(0.935);
    const view = normalize(cameraPosition.sub(positionWorld));
    const aslant = min(float(1).div(max(abs(dot(normalWorld, view)), 0.5)), 1.7);
    const cover = clamp(span.mul(hub).mul(lobe.mul(strength).mul(1.95).add(0.17)).mul(grain).mul(aslant).mul(0.38), 0, 0.6);

    // The matt black of the blades, nearly: darker than hazed rock, so that it dulls rock and sky alike.
    const body = neutral(air.mul(0.034).add(sunLight.mul(0.0012)));
    // The sky caught along the leading side of each sector: what shows the disc against dark water and rock.
    const sheen = neutral(air.mul(0.12).add(sunLight.mul(0.004))).mul(lobe.mul(smoothstep(0.42, 0.72, f)))
      .mul(span).mul(grain.mul(grain)).mul(1.9);

    // ---- the sun's side
    const toward = sunward(r);
    const sunSide = smoothstep(-0.25, 0.9, toward);
    // The yellow tips: one thin band, broken into pieces that change every frame, gone on the side away from the sun.
    const pieces = smoothstep(0.4, 0.68, texture(noise, vec2(turn.sub(spun.mul(0.37)).mul(3), 0.31)).level(2).g);
    const tipBand = exp(r.sub(1.212).add(fine.mul(0.016)).div(0.019).pow2().negate());
    const tip = tipBand.mul(pieces.mul(0.95).add(0.05)).mul(sunSide.mul(0.78).add(0.22)).mul(lobe.mul(0.55).add(0.55)).mul(0.135);
    const tipColour = vec3(0.98, 0.7, 0.22).mul(air.mul(0.7).add(sunLight.mul(0.062)));
    // One soft glint: a wedge toward the sun, broken along the smear.
    const glint = sunLight.mul(pow(max(toward, 0), 11)).mul(smoothstep(0.34, 0.86, r).mul(smoothstep(1.02, 1.25, r).oneMinus()))
      .mul(lobe.mul(0.8).add(0.2)).mul(broad.mul(broad).mul(1.4).add(0.15)).mul(span).mul(0.0105);

    const light = body.mul(cover).add(sheen).add(tipColour.mul(tip)).add(glint);
    // (The yellow adds nearly as pure light: given as much cover as colour, it would cut a dark ring out of the sky.)
    return vec4(light, clamp(cover.add(tip.mul(0.3)), 0, 0.66));
  };

  const inSeat = () => {
    const SECTOR = TAU / 3;
    const r = length(xy).toVar();
    const angle = atan(xy.y, xy.x).toVar();
    const { sunLight, air } = lights();
    // The round edge (about eight pixels soft), clear of the spinner at the middle.
    const disc = smoothstep(1.266, 1.292, r).oneMinus().mul(smoothstep(0.172, 0.3, r)).toVar();

    // Radians from the nearest ghost blade, + ahead of it (the way it turns). Its tip trails: a swept-back wedge.
    const d = fract(angle.sub(U.propTurn).add(r.sub(0.85).mul(0.34)).div(SECTOR).add(0.5)).sub(0.5).mul(SECTOR).toVar();
    const blade = exp(d.div(mix(float(0.38), float(0.095), step(0, d))).pow2().negate()).toVar();
    const edgeLight = exp(d.sub(0.17).div(0.075).pow2().negate()).toVar();
    const reach = mix(float(1), float(0.8), smoothstep(0.55, 1.2, r));

    // Smear along the path: faint broken arcs that turn with the blades. (Whole numbers of turns: no seam.)
    const turns = angle.sub(U.propTurn).div(TAU);
    const smear = smoothstep(0.25, 0.75, texture(noise, vec2(turns.mul(3), r.mul(4.3).add(turns))).level(1).r).sub(0.5).toVar();

    const sunSide = smoothstep(-0.35, 0.95, sunward(r)).toVar();

    // The painted tips: one soft band with a long inner skirt. Stronger toward the sun and where a blade passes.
    const band = max(exp(r.sub(1.238).div(0.032).pow2().negate()), smoothstep(1.06, 1.238, r).mul(0.45)).mul(disc).toVar();
    const passing = blade.mul(0.8).add(edgeLight.mul(0.5));
    const tipCover = min(band.mul(sunSide.mul(0.7).add(0.4).add(passing.mul(1.5))).mul(smear.mul(0.9).add(1)).mul(0.18), 0.46);

    // Laid one over another, premultiplied: the film, a ghost blade, the light along its edge, the tips.
    const light = vec3(0).toVar();
    const alpha = float(0).toVar();
    const over = (colour, amount) => {
      const k = amount.toVar();
      light.assign(mix(light, colour, k));
      alpha.assign(mix(alpha, float(1), k));
    };
    over(neutral(air.mul(0.07).add(sunLight.mul(0.0012))),
      disc.mul(smoothstep(0.7, 1.22, r).mul(0.19).add(0.13)).mul(smear.mul(0.35).add(1)));
    over(neutral(air.mul(0.03).add(sunLight.mul(0.001))), blade.mul(reach).mul(disc).mul(0.66));
    over(neutral(air.mul(0.62).add(sunLight.mul(0.02))), edgeLight.mul(reach).mul(disc).mul(0.22));
    over(vec3(0.94, 0.76, 0.45).mul(air.mul(0.7).add(sunLight.mul(0.062))), tipCover);
    // The low sun glancing off whatever faces it.
    const glint = sunLight.mul(pow(sunSide, 4)).mul(edgeLight.mul(0.8).add(blade.mul(0.15)).add(band.mul(0.35)))
      .mul(disc).mul(0.012);
    return vec4(light.add(glint), alpha);
  };

  m.colorNode = Fn(() => {
    const picture = vec4(0).toVar();
    If(U.cockpit.greaterThan(0.5), () => { picture.assign(inSeat()); })
      .Else(() => { picture.assign(outside()); });
    return picture.mul(U.propBlur);
  })();
  return m;
}

function lightMaterial(power) {
  const m = new THREE.MeshBasicNodeMaterial();
  m.colorNode = attribute('color', 'vec3').mul(power);
  return m;
}
