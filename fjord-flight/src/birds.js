// Seabirds: herring gulls with a few smaller kittiwakes and brown immatures, circling in loose flocks by the
// cliffs and low over the water. One draw call: a single instanced gull whose wings are bent in the vertex
// shader (shoulder, wrist and hand each lag the one before, and the hand folds back on the upstroke). The
// flight itself (circling, banking, flapping bouts and glides) is a small simulation on the CPU.
//
//   const birds = createBirds({ atmosphere, seed, count });
//   scene.add(birds.group);                         // keep the group at the origin: positions are render space
//   birds.update(dt, time, { focus, flocks, shiftZ });
//   birds.positions();                              // a few birds near the focus, for the gull calls
//
// Model space of one bird: +Z bill, +Y back, +X left wing. Metres, herring gull span 1.42 m.
import * as THREE from 'three/webgpu';
import {
  Fn, attribute, uniform, vec3, float, sin, cos, abs, step, smoothstep, mix, max, min, dot, normalize, cross,
  positionGeometry, normalGeometry, normalLocal, positionWorld, cameraPosition, normalWorld, select, fract, length, pow,
  mx_noise_float,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng, clamp, TAU } from './lib/core.js';

// ------------------------------------------------------------------------------------------------ shape

const ROOT = 0.045;                 // |x| of the wing root (inside the body)
const HALF = 0.665;                 // wing length from the root: span 2 * (0.045 + 0.665) = 1.42 m
const ARM = 0.40 * HALF;            // root -> wrist
const HAND = 0.34 * HALF;           // wrist -> primaries; the rest is the tip

const PART = { body: 0, wing: 1, tail: 2, bill: 3 };

/** Piecewise-linear lookup in [[u, value], ...]. */
function track(table, u) {
  let i = 0;
  while (i < table.length - 2 && u > table[i + 1][0]) i++;
  const [a, va] = table[i], [b, vb] = table[i + 1];
  return va + (vb - va) * clamp((u - a) / (b - a), 0, 1);
}

// Planform of one wing: leading and trailing edge (z) against the span fraction. The arm leans forward to the
// wrist and the hand sweeps back to a point, which is what makes a gull read as a gull from far away.
const LEAD = [[0, 0.080], [0.12, 0.094], [0.26, 0.112], [0.33, 0.120], [0.39, 0.123], [0.45, 0.118], [0.52, 0.104], [0.62, 0.077], [0.74, 0.037], [0.84, -0.010], [0.92, -0.060], [0.97, -0.102], [1, -0.136]];
const TRAIL = [[0, -0.120], [0.12, -0.119], [0.26, -0.112], [0.40, -0.100], [0.50, -0.099], [0.62, -0.106], [0.74, -0.117], [0.84, -0.130], [0.92, -0.141], [0.97, -0.147], [1, -0.148]];
const SPAN_STATIONS = [0, 0.09, 0.18, 0.27, 0.33, 0.37, 0.40, 0.43, 0.47, 0.54, 0.64, 0.72, 0.77, 0.81, 0.835, 0.865, 0.89, 0.915, 0.935, 0.955, 0.975, 0.99, 1];
const NOTCH = new Set([0.835, 0.89, 0.935, 0.975]);     // gaps between the spread primaries
const CHORD_STATIONS = [0, 0.09, 0.34, 0.68, 1];

function tag(geometry, part, uOf, vOf, surf) {
  const n = geometry.attributes.position.count;
  const info = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    info[i * 4] = part;
    info[i * 4 + 1] = uOf(i);
    info[i * 4 + 2] = vOf(i);
    info[i * 4 + 3] = surf;
  }
  geometry.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  return geometry;
}

function gridGeometry(positions, cols, rows, flip) {
  const index = [];
  for (let i = 0; i < cols - 1; i++) {
    for (let j = 0; j < rows - 1; j++) {
      const a = i * rows + j, b = (i + 1) * rows + j, c = a + 1, d = b + 1;
      if (flip) index.push(a, c, b, b, c, d);
      else index.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function wingSurface(sideSign, top) {
  const cols = SPAN_STATIONS.length, rows = CHORD_STATIONS.length;
  const positions = [];
  for (const u of SPAN_STATIONS) {
    const lead = track(LEAD, u);
    let trail = track(TRAIL, u);
    if (NOTCH.has(u)) trail += (lead - trail) * 0.09;       // shallow: deep ones read as a saw blade
    const thickness = track([[0, 0.030], [0.2, 0.024], [0.4, 0.017], [0.65, 0.008], [1, 0.0015]], u);
    const camber = track([[0, 0.010], [0.3, 0.022], [0.6, 0.012], [1, 0.0]], u);
    for (const v of CHORD_STATIONS) {
      const z = lead + (trail - lead) * v;
      const arch = camber * 4 * v * (1 - v);
      const t = thickness * 2.6 * Math.sqrt(v) * (1 - v);
      const y = 0.012 + arch + (top ? 0.62 : -0.38) * t;
      positions.push(sideSign * (ROOT + u * HALF), y, z);
    }
  }
  // Mirrored wings and undersides each flip the winding once.
  const geometry = gridGeometry(positions, cols, rows, (sideSign < 0) !== !top);
  return tag(geometry, PART.wing, (i) => SPAN_STATIONS[Math.floor(i / rows)], (i) => CHORD_STATIONS[i % rows], top ? 1 : -1);
}

/** A lofted tube through stations [z, half width, half height, centre y]. */
function loft(stations, segments, part) {
  const positions = [];
  for (const [z, rx, ry, yc] of stations) {
    for (let k = 0; k < segments; k++) {
      const a = (k / segments) * TAU;
      const s = Math.sin(a);
      // Flatter back, fuller breast.
      positions.push(Math.cos(a) * rx, yc + s * ry * (s > 0 ? 0.92 : 1.06), z);
    }
  }
  const index = [];
  for (let i = 0; i < stations.length - 1; i++) {
    for (let k = 0; k < segments; k++) {
      const a = i * segments + k, b = i * segments + ((k + 1) % segments), c = a + segments, d = b + segments;
      index.push(a, b, c, b, d, c);              // counter-clockwise seen from outside
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return tag(geometry, part, (i) => Math.floor(i / segments) / (stations.length - 1), (i) => (i % segments) / segments, 0);
}

function tailSurface(top) {
  // A short rounded white fan, rooted broadly inside the rump so that body and tail are one outline.
  const cols = 9, rows = 3;
  const positions = [];
  for (let i = 0; i < cols; i++) {
    const f = (i / (cols - 1)) * 2 - 1;
    const end = -0.348 + 0.012 * f * f + 0.030 * f * f * f * f;
    for (let j = 0; j < rows; j++) {
      const t = j / (rows - 1);
      const half = 0.046 + (0.080 - 0.046) * Math.sqrt(t);
      const z = -0.145 + (end + 0.145) * t;
      positions.push(f * half, 0.012 + (top ? 0.006 : -0.004) * (1 - t) - f * f * 0.004, z);
    }
  }
  const geometry = gridGeometry(positions, cols, rows, !top);
  return tag(geometry, PART.tail, (i) => Math.floor(i / rows) / (cols - 1), (i) => (i % rows) / (rows - 1), top ? 1 : -1);
}

function buildGull() {
  const body = loft([
    [-0.236, 0.010, 0.006, 0.012], [-0.205, 0.031, 0.020, 0.011], [-0.150, 0.052, 0.041, 0.007], [-0.080, 0.068, 0.062, -0.001],
    [0.000, 0.074, 0.072, -0.004], [0.070, 0.068, 0.069, -0.003], [0.128, 0.052, 0.053, 0.007], [0.170, 0.042, 0.043, 0.018],
    [0.206, 0.041, 0.042, 0.025], [0.238, 0.032, 0.032, 0.024], [0.256, 0.017, 0.019, 0.019],
  ], 14, PART.body);
  const bill = loft([
    [0.248, 0.015, 0.017, 0.018], [0.282, 0.0095, 0.0115, 0.015], [0.308, 0.0075, 0.0100, 0.011], [0.324, 0.0015, 0.0020, 0.003],
  ], 6, PART.bill);
  const parts = [
    body, bill, tailSurface(true), tailSurface(false),
    wingSurface(1, true), wingSurface(1, false), wingSurface(-1, true), wingSurface(-1, false),
  ];
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

// ------------------------------------------------------------------------------------------------ material

const sunVisibilityOf = (object) => {
  for (let o = object; o; o = o.parent) if (o.userData.sunVisibility !== undefined) return o.userData.sunVisibility;
  return 1;
};
const sunVisNode = uniform(1).onObjectUpdate(({ object }) => sunVisibilityOf(object));

const linear = (hex) => {
  const c = new THREE.Color(hex);
  return vec3(c.r, c.g, c.b);
};

let sharedMaterial = null;
let sharedGeometry = null;

function createMaterial(atmosphere) {
  const info = attribute('aInfo', 'vec4');
  const iPos = attribute('iPos', 'vec3');
  const iQuat = attribute('iQuat', 'vec4');
  const iAnim = attribute('iAnim', 'vec4');     // flap phase, flap strength, wing set (glide), unused
  const iLook = attribute('iLook', 'vec4');     // scale, plumage (0 adult, 1 immature, 2 kittiwake), tint, unused

  const rotate = (v, q) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));

  const deform = Fn(() => {
    const p = positionGeometry.toVar();
    const n = normalGeometry.toVar();
    const isWing = step(0.5, info.x).mul(step(info.x, 1.5));
    const side = select(p.x.lessThan(0), float(-1), float(1)).toVar();

    const ph = iAnim.x.toVar();
    const A = iAnim.y.toVar();
    const set = iAnim.z.toVar();                // -1..1: how this bird holds its wings in a glide

    // Joint angles: positive raises the tip. In a glide the arm is lifted a little and the hand droops (the
    // shallow "M" of a soaring gull). Flapping: each joint lags the one inboard of it.
    const th1 = mix(set.mul(0.065).add(0.22), sin(ph).mul(0.60).add(0.12), A).toVar();
    const th2 = mix(set.mul(-0.04).sub(0.29), sin(ph.sub(0.95)).mul(0.36).sub(0.08), A).toVar();
    const th3 = mix(float(-0.13), sin(ph.sub(1.75)).mul(0.26).sub(0.05), A).toVar();
    // Upstroke (angle rising): the hand pulls in and back.
    const upstroke = max(cos(ph), 0).toVar();
    const fold = upstroke.mul(upstroke).mul(A).mul(0.62).add(0.03).toVar();

    const s = max(abs(p.x).sub(ROOT), 0).toVar();
    const outer = max(s.sub(ARM), 0).toVar();
    const reach = min(s, float(ARM)).add(outer.mul(cos(fold))).toVar();
    const sweptZ = p.z.sub(outer.mul(sin(fold))).toVar();

    const s1 = min(reach, float(ARM)).toVar();
    const s2 = min(max(reach.sub(ARM), 0), float(HAND)).toVar();
    const s3 = max(reach.sub(ARM + HAND), 0).toVar();
    const a2 = th1.add(th2).toVar();
    const a3 = a2.add(th3).toVar();
    // The angle blends across each joint, so thickness and normals turn smoothly.
    const here = th1.add(th2.mul(smoothstep(ARM - 0.05, ARM + 0.05, reach)))
      .add(th3.mul(smoothstep(ARM + HAND - 0.05, ARM + HAND + 0.05, reach))).toVar();
    const lift = p.y.sub(0.012).toVar();        // thickness and camber, measured from the wing plane
    const wx = float(ROOT).add(cos(th1).mul(s1)).add(cos(a2).mul(s2)).add(cos(a3).mul(s3)).sub(sin(here).mul(lift));
    const wy = float(0.012).add(sin(th1).mul(s1)).add(sin(a2).mul(s2)).add(sin(a3).mul(s3)).add(cos(here).mul(lift));
    const wingPos = vec3(wx.mul(side), wy, sweptZ);

    const nx = n.x.mul(side).toVar();
    const wingNormal = vec3(
      nx.mul(cos(here)).sub(n.y.mul(sin(here))).mul(side),
      nx.mul(sin(here)).add(n.y.mul(cos(here))),
      n.z,
    );

    p.assign(mix(p, wingPos, isWing));
    n.assign(mix(n, wingNormal, isWing));
    // The body rides against the wing beat.
    p.y.subAssign(sin(ph).mul(A).mul(0.034));

    // Far away a gull is a few pixels: widen it a little so it neither vanishes nor shimmers.
    const range = length(iPos.sub(cameraPosition)).toVar();
    const far = smoothstep(90, 380, range).toVar();
    p.z.mulAssign(far.mul(1.0).mul(isWing).add(1));
    // A gull that all but touches the lens is folded away, rather than sliced open by the near plane.
    const clear = smoothstep(1.1, 2.6, range);
    const world = rotate(p.mul(iLook.x.mul(far.mul(0.45).add(1)).mul(clear)), iQuat).add(iPos);
    normalLocal.assign(normalize(rotate(n, iQuat)));
    return world;
  });

  // ---- plumage, painted per pixel from the span (u) and chord (v) coordinates
  const g = positionGeometry;
  const white = linear(0xe6e3dc);
  const underWhite = linear(0xd8d9d8);
  // Cooler and paler than it looks in the hand: the low warm sun turns a true mid grey brown.
  const mantle = linear(0x8994a5);
  const black = linear(0x1b1c21);
  const dusk = linear(0xaab0ba);
  const brown = linear(0x5f5a56);
  const buff = linear(0xa9a39a);

  const plumage = Fn(() => {
    const part = info.x;
    const u = info.y;
    const v = info.z;
    const top = step(0.0, info.w);
    const immature = step(0.5, iLook.y).mul(step(iLook.y, 1.5));
    const kittiwake = step(1.5, iLook.y);

    // upper wing: blue-grey, white along both edges, black wedge on the outer primaries with two white spots
    const upper = mantle.mul(mix(float(1), float(1.12), kittiwake)).toVar();
    upper.assign(mix(upper, upper.mul(0.88), smoothstep(0.42, 0.72, u).mul(smoothstep(0.3, 0.6, v))));
    // a hairline of white along the front, a broader one along the back: any wider in front and it reads as an
    // outline drawn round the wing
    const edge = smoothstep(0.05, 0.015, v).mul(smoothstep(0.70, 0.58, u)).mul(0.6)
      .add(smoothstep(0.84, 0.94, v).mul(smoothstep(0.78, 0.68, u))).min(1);
    upper.assign(mix(upper, white, edge));
    // Kittiwakes: a small, clean "dipped in ink" tip. Herring gulls: a long wedge along the leading edge.
    const blackStart = mix(v.mul(0.13).add(0.735), v.mul(0.03).add(0.875), kittiwake);
    const tip = smoothstep(-0.012, 0.012, u.sub(blackStart)).toVar();
    upper.assign(mix(upper, black, tip));
    const mirror = smoothstep(0.022, 0.012, abs(u.sub(0.945))).mul(smoothstep(0.62, 0.34, v)).mul(kittiwake.oneMinus());
    const pearls = smoothstep(0.80, 0.93, v).mul(smoothstep(0.90, 0.86, u)).mul(tip).mul(kittiwake.oneMinus());
    upper.assign(mix(upper, white, mirror.add(pearls).min(1)));

    // the rows of coverts end in a faint step before the long flight feathers start
    const step1 = smoothstep(0.40, 0.46, v).mul(smoothstep(0.58, 0.46, v)).mul(smoothstep(0.7, 0.6, u));
    upper.mulAssign(step1.mul(0.10).oneMinus());

    // under wing: white, the flight feathers a shade greyer, the tip dark from below too
    const under = underWhite.toVar();
    under.assign(mix(under, dusk, smoothstep(0.40, 0.80, v).mul(smoothstep(0.30, 0.66, u)).mul(0.75)));
    under.assign(mix(under, white, smoothstep(0.88, 0.97, v).mul(smoothstep(0.72, 0.6, u))));
    // the scalloped edge where the white coverts end and the long, thinner flight feathers begin
    const coverts = v.add(sin(u.mul(95)).mul(0.016)).add(u.mul(0.06));
    under.mulAssign(smoothstep(0.49, 0.55, coverts).mul(smoothstep(0.72, 0.58, coverts)).mul(smoothstep(0.8, 0.68, u)).mul(0.13).oneMinus());
    under.assign(mix(under, black.mul(2.2), smoothstep(-0.015, 0.015, u.sub(v.mul(0.09).add(mix(float(0.83), float(0.90), kittiwake))))));
    under.assign(mix(under, white, mirror.mul(0.8)));

    const wing = mix(under, upper, top).toVar();
    // separate flight feathers show as fine darker lines toward the rear of the wing
    const vanes = smoothstep(0.78, 0.98, fract(u.mul(27).add(v.mul(2.2)))).mul(smoothstep(0.42, 0.7, v));
    wing.mulAssign(vanes.mul(0.11).oneMinus());

    // body: white, with the grey of the wings carried across the back as a tapered mantle: broad where the
    // wings join, narrowing to the rump and the nape (a straight-edged band reads as a strap round the bird)
    const flank = abs(g.x);
    const front = flank.mul(0.75).add(0.038);
    const back = flank.mul(0.85).sub(0.168);
    const saddle = smoothstep(-0.20, 0.42, normalGeometry.y)
      .mul(smoothstep(back.sub(0.022), back.add(0.030), g.z))
      .mul(smoothstep(front.add(0.045), front.sub(0.020), g.z));
    const body = mix(white, mantle, saddle).toVar();
    const eye = smoothstep(0.0095, 0.0060, length(vec3(abs(g.x).sub(0.034), g.y.sub(0.037), g.z.sub(0.222))));
    body.assign(mix(body, black, eye));

    const bill = mix(linear(0xd9a224), linear(0xb9331c),
      smoothstep(0.012, 0.004, abs(g.z.sub(0.296))).mul(smoothstep(0.014, 0.008, g.y))).toVar();
    bill.assign(mix(bill, linear(0x4a403a), immature));

    const isWing = step(0.5, part).mul(step(part, 1.5));
    const isBill = step(2.5, part);
    const col = mix(body, wing, isWing).toVar();
    // Young birds are speckled grey-brown, darker above, with dark flight feathers and a dark band across the
    // tail. Two octaves of noise in fine bars across the feathers; the speckle fades out before it can shimmer.
    const speck = mx_noise_float(vec3(g.x.mul(46), g.z.mul(105), g.y.mul(40)))
      .add(mx_noise_float(vec3(g.x.mul(118), g.z.mul(230), g.y.mul(90))).mul(0.55));
    const near = smoothstep(40, 12, length(positionWorld.sub(cameraPosition)));
    const young = mix(brown, buff, mix(float(0.45), smoothstep(-0.46, 0.52, speck), near.mul(0.58).add(0.06))).toVar();
    const quills = smoothstep(0.50, 0.68, v).max(smoothstep(0.66, 0.76, u)).mul(isWing);
    young.assign(mix(young, brown.mul(0.55), quills.mul(0.8)));
    const isTail = step(1.5, part).mul(step(part, 2.5));
    const bar = smoothstep(0.40, 0.80, v.add(speck.mul(0.16))).mul(isTail).mul(0.85);
    const share = immature.mul(mix(float(0.58), float(0.9), top.mul(isWing).max(quills)));
    col.assign(mix(col, young, share));
    col.assign(mix(col, brown.mul(0.5), immature.mul(bar)));
    col.assign(mix(col, bill, isBill));
    return col.mul(iLook.z);
  });

  // Feathers have almost no sheen. A standard material mirrors the low sun at grazing angles and washes a
  // backlit gull out into the glare behind it, so the specular term is turned well down.
  const material = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.78, metalness: 0, specularIntensity: 0.2 });
  material.name = 'gull';
  material.positionNode = deform();
  const au = atmosphere.uniforms;
  const albedo = plumage();
  // Close to the sun a camera exposes for the sky, and a white bird falls to a silhouette. Without this the
  // flat sky fill keeps a backlit gull as bright as the glare behind it and it disappears.
  const againstSun = max(dot(normalize(positionWorld.sub(cameraPosition)), au.sunDir), 0);
  material.colorNode = albedo.mul(mix(float(1), float(0.42), smoothstep(0.86, 0.995, againstSun)));

  // Backlight through the thin flight feathers: strongest looking toward the sun at the shaded face.
  material.emissiveNode = Fn(() => {
    const view = normalize(positionWorld.sub(cameraPosition));
    const toward = max(dot(view, au.sunDir), 0).toVar();
    const shaded = dot(normalWorld, au.sunDir).negate().add(0.15).clamp(0, 1);
    const isWing = step(0.5, info.x).mul(step(info.x, 2.5));
    const thin = isWing.mul(smoothstep(0.15, 0.7, info.z).mul(0.7).add(0.3)).add(0.08);
    const amount = shaded.mul(thin).mul(pow(toward, 4).mul(0.016).add(0.006));
    return albedo.mul(au.sunColor).mul(au.sunIntensity).mul(amount).mul(au.sunVisible).mul(sunVisNode);
  })();

  material.userData.horizonNode = sunVisNode;
  return material;
}

// ------------------------------------------------------------------------------------------------ flight

const STRIDE = 15;      // iPos 3, iQuat 4, iAnim 4, iLook 4
const TELEPORT = 420;   // an anchor further than this from its flock is a recycled one
const HIDDEN = 380;     // a flock nearer the focus than this is never moved by teleport
const SHY = 38;         // metres: how close the focus (the plane) may come before gulls peel away
const LOOK_AHEAD = 0.45; // seconds of the focus's own motion that the gulls anticipate
const wrap = (a) => a - TAU * Math.round(a / TAU);
const approach = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

/**
 * @param atmosphere  from createAtmosphere()
 * @param seed        any integer
 * @param count       birds in all, shared out between the anchors given to update()
 */
export function createBirds({ atmosphere, seed = 1, count = 90 }) {
  sharedMaterial ??= createMaterial(atmosphere);
  sharedGeometry ??= buildGull();

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(sharedGeometry.index);
  for (const name of ['position', 'normal', 'aInfo']) geometry.setAttribute(name, sharedGeometry.getAttribute(name));
  const data = new Float32Array(count * STRIDE);
  const buffer = new THREE.InstancedInterleavedBuffer(data, STRIDE, 1);
  buffer.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('iPos', new THREE.InterleavedBufferAttribute(buffer, 3, 0));
  geometry.setAttribute('iQuat', new THREE.InterleavedBufferAttribute(buffer, 4, 3));
  geometry.setAttribute('iAnim', new THREE.InterleavedBufferAttribute(buffer, 4, 7));
  geometry.setAttribute('iLook', new THREE.InterleavedBufferAttribute(buffer, 4, 11));
  geometry.instanceCount = 0;                    // nothing is drawn until the first update places the birds

  const mesh = new THREE.Mesh(geometry, sharedMaterial);
  mesh.name = 'gulls';
  mesh.frustumCulled = false;                    // positions live in the instance buffer
  mesh.castShadow = false;                       // a gull's shadow is never seen
  mesh.receiveShadow = true;                     // needed for the cliffs' shadow (userData.sunVisibility)
  const group = new THREE.Group();
  group.name = 'birds';
  group.add(mesh);

  const rng = new Rng(seed * 7919 + 13);
  const birds = [];
  for (let i = 0; i < count; i++) {
    const roll = rng.next();
    const plumage = roll < 0.22 ? 2 : roll < 0.32 ? 1 : 0;        // kittiwake, immature, adult herring gull
    const scale = plumage === 2 ? rng.range(0.70, 0.76) : rng.range(0.92, 1.07);
    birds.push({
      x: 0, y: 0, z: 0, heading: 0, speed: 10, vy: 0, yawRate: 0, bank: 0, pitch: 0,
      phase: rng.range(0, TAU), amp: 0, power: rng.range(0.75, 1), flapping: rng.chance(0.4), timer: rng.range(0.2, 5),
      // Wing beats per second: no two birds share one, so they can never stay in step.
      freq: (plumage === 2 ? rng.range(3.4, 4.1) : rng.range(2.35, 3.05)),
      cruise: rng.range(8.2, 11.5),
      radius: rng.range(0.35, 1.15),             // share of the flock radius this bird circles at
      turn: 1,
      contrary: rng.chance(0.2),
      offX: rng.range(-1, 1), offY: rng.range(-1, 1), offZ: rng.range(-1, 1),
      lazy: rng.range(0.6, 1.5),
      w1: rng.range(0, TAU), w2: rng.range(0, TAU), w3: rng.range(0, TAU),
      set: rng.range(-1, 1),
      scale, plumage, tint: rng.range(0.93, 1.04),
      flock: 0,
    });
  }

  const FLOCKS = clamp(Math.round(count / 18), 1, 6);
  const flocks = [];     // smoothed anchors
  const fallback = [{ x: 0, y: 25, z: 120 }];
  const shyFrom = new THREE.Vector3(1e9, 1e9, 1e9);
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const quat = new THREE.Quaternion();
  const representatives = [];
  const reported = [];
  const focus = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const travel = new THREE.Vector3();
  let hadFocus = false;
  let pose = null;       // debugging and previews only

  function place(bird, flock) {
    const a = rng.range(0, TAU);
    const r = flock.radius * bird.radius;
    bird.turn = bird.contrary ? -flock.turn : flock.turn;
    bird.x = flock.x + Math.cos(a) * r + bird.offX * flock.radius * 0.35;
    bird.z = flock.z + Math.sin(a) * r + bird.offZ * flock.radius * 0.35;
    bird.y = Math.max(2.2, flock.y + bird.offY * flock.radius * 0.28);
    bird.heading = Math.atan2(-Math.sin(a) * bird.turn, Math.cos(a) * bird.turn) + rng.range(-0.35, 0.35);
    bird.speed = bird.cruise;
    bird.vy = 0;
    bird.yawRate = (-bird.turn * bird.speed) / Math.max(r, 12);
    bird.bank = Math.atan((bird.speed * bird.yawRate) / 9.81);
    bird.amp = bird.flapping ? bird.power : 0;
  }

  const taken = [];      // flocks per anchor this frame

  function createFlocks(anchors) {
    for (let i = 0; i < FLOCKS; i++) {
      const a = anchors[i % anchors.length];
      flocks.push({
        x: a.x, y: a.y, z: a.z, radius: a.radius ?? rng.range(20, 40), turn: rng.sign(),
        lift: ((i * 5) % 7) * 3 - 8,             // height apart when two flocks share one anchor
        anchor: -1,
      });
    }
    birds.forEach((b, i) => {
      b.flock = i % FLOCKS;
      place(b, flocks[b.flock]);
    });
  }

  /**
   * Each flock follows one anchor. Pairs are made nearest first, so a list that comes in another order, grows or
   * shrinks never swaps flocks around. A flock whose anchor has gone is recycled to a new one: carried there at
   * once when nobody can see it, and flown there when it is near the focus.
   */
  function syncFlocks(anchors, dt, seen) {
    if (!flocks.length) createFlocks(anchors);
    const n = anchors.length;
    const share = Math.ceil(FLOCKS / n);
    taken.length = n;
    taken.fill(0);
    for (const f of flocks) f.anchor = -1;
    for (let pick = 0; pick < FLOCKS; pick++) {
      let bf = null, ba = -1, bd = Infinity;
      for (const f of flocks) {
        if (f.anchor >= 0) continue;
        for (let j = 0; j < n; j++) {
          if (taken[j] >= share) continue;
          const a = anchors[j];
          // An empty anchor is preferred over doubling up when the two are about as far.
          const d = Math.hypot(a.x - f.x, a.y - f.y, a.z - f.z) + taken[j] * TELEPORT * 0.5;
          if (d < bd) { bd = d; bf = f; ba = j; }
        }
      }
      if (!bf) break;
      bf.anchor = ba;
      taken[ba]++;
    }
    for (let i = 0; i < FLOCKS; i++) {
      const f = flocks[i];
      if (f.anchor < 0) continue;
      const a = anchors[f.anchor];
      if (a.radius !== undefined) f.radius = a.radius;
      const lift = taken[f.anchor] > 1 ? f.lift : 0;
      const dx = a.x - f.x, dy = Math.max(3, a.y + lift) - f.y, dz = a.z - f.z;
      const d = Math.hypot(dx, dy, dz);
      // (judged bird by bird: a loose flock reaches well beyond its centre)
      const recycle = d > TELEPORT && !(seen && birds.some((b) => b.flock === i
        && (b.x - seen.x) ** 2 + (b.y - seen.y) ** 2 + (b.z - seen.z) ** 2 < HIDDEN * HIDDEN));
      if (recycle) {
        // Carry the flock over, formation and all.
        f.x += dx; f.y += dy; f.z += dz;
        for (const b of birds) if (b.flock === i) { b.x += dx; b.z += dz; b.y = Math.max(2.2, b.y + dy); }
        representatives.length = 0;
      } else if (d > 1e-3) {
        const move = Math.min(d, Math.min(14, d * 0.5) * dt);
        f.x += (dx / d) * move; f.y += (dy / d) * move; f.z += (dz / d) * move;
      }
    }
  }

  function fly(b, dt, time) {
    const f = flocks[b.flock];
    const R = f.radius;
    // The centre this bird circles wanders, so the flock never closes into a ring.
    const cx = f.x + b.offX * R * 0.35 + Math.sin(time * 0.061 * b.lazy + b.w1) * R * 0.26;
    const cz = f.z + b.offZ * R * 0.35 + Math.cos(time * 0.047 * b.lazy + b.w2) * R * 0.26;
    const dx = b.x - cx, dz = b.z - cz;
    const r = Math.hypot(dx, dz) + 1e-4;
    const want = R * b.radius;
    const pull = clamp((r - want) / (want * 0.7 + 6), -1.2, 2.5);
    // tangent (-dz, dx) * turn, bent inward or outward toward the wanted radius
    const tx = (-dz / r) * b.turn - (dx / r) * pull;
    const tz = (dx / r) * b.turn - (dz / r) * pull;
    let command = clamp(wrap(Math.atan2(tx, tz) - b.heading) * 1.15, -0.85, 0.85)
      + Math.sin(time * 0.71 * b.lazy + b.w3) * 0.13 + Math.sin(time * 1.9 + b.w1) * 0.04;

    let targetY = f.y + b.offY * R * 0.28 + Math.sin(time * 0.11 * b.lazy + b.w2) * 5 + Math.sin(time * 0.29 + b.w3) * 1.6;
    let scared = 0;
    const sx = b.x - shyFrom.x, sy = b.y - shyFrom.y, sz = b.z - shyFrom.z;
    const sd = Math.hypot(sx, sy, sz);
    if (sd < SHY) {
      scared = 1 - sd / SHY;
      command = clamp(wrap(Math.atan2(sx, sz) - b.heading) * 3, -2.4, 2.4);
      targetY += (sy >= 0 ? 1 : -1) * 14 * scared;
      b.flapping = true;
      b.timer = Math.max(b.timer, 1.2);
    }
    // Never through the focus itself.
    if (hadFocus) {
      const hx = b.x - focus.x, hy = b.y - focus.y, hz = b.z - focus.z;
      const hd = Math.hypot(hx, hy, hz);
      if (hd < 12 && hd > 1e-3) {
        const push = (12 - hd) * Math.min(1, dt * 7);
        b.x += (hx / hd) * push; b.y += (hy / hd) * push; b.z += (hz / hd) * push;
      }
    }

    b.yawRate = approach(b.yawRate, command, 2.4, dt);
    b.heading = wrap(b.heading + b.yawRate * dt);
    // Positive yaw rate turns left; a coordinated turn banks by atan(v * w / g).
    b.bank = approach(b.bank, clamp(Math.atan((b.speed * b.yawRate) / 9.81), -0.95, 0.95), 3.2, dt);

    targetY = Math.max(targetY, 2.4);
    const climb = clamp((targetY - b.y) * 0.32, -2.8, 1.7);
    const sink = b.flapping ? 0.25 : -0.28;
    b.vy = approach(b.vy, climb + sink, 1.3, dt);
    const lost = r > want * 2.5 + 45;
    b.speed = approach(b.speed, b.cruise + (b.flapping ? 0.8 : -0.5) - b.vy * 0.6 + (lost ? 5 : 0) + scared * 6, 0.9, dt);

    b.x += Math.sin(b.heading) * b.speed * dt;
    b.z += Math.cos(b.heading) * b.speed * dt;
    b.y += b.vy * dt;
    if (b.y < 1.7) { b.y = 1.7; b.vy = Math.max(b.vy, 0.4); }

    // Bouts of flapping between glides. Climbing and skimming birds work harder.
    b.timer -= dt;
    if (b.timer <= 0) {
      const needsPower = climb > 0.6 || b.y < 6 || lost;
      b.flapping = needsPower ? true : !b.flapping;
      b.timer = b.flapping ? rng.range(0.9, needsPower ? 5 : 3.4) : rng.range(1.8, 8.5) * b.lazy;
      b.power = rng.range(0.7, 1);
    }
    b.amp = approach(b.amp, b.flapping ? b.power : 0, b.flapping ? 4.5 : 2.6, dt);
    if (b.amp > 0.015) {
      b.phase = (b.phase + dt * TAU * b.freq * (0.9 + 0.1 * b.amp) * (1 + Math.sin(time * 1.3 + b.w1) * 0.05)) % TAU;
    }
    b.pitch = Math.atan2(b.vy, b.speed) * 0.75 + Math.cos(b.phase) * b.amp * 0.035 + 0.02;
  }

  function write(i, x, y, z, heading, pitch, bank, phase, amp, set, scale, plumage, tint) {
    euler.set(-pitch, heading, -bank);
    quat.setFromEuler(euler);
    const o = i * STRIDE;
    data[o] = x; data[o + 1] = y; data[o + 2] = z;
    data[o + 3] = quat.x; data[o + 4] = quat.y; data[o + 5] = quat.z; data[o + 6] = quat.w;
    data[o + 7] = phase; data[o + 8] = amp; data[o + 9] = set; data[o + 10] = 0;
    data[o + 11] = scale; data[o + 12] = plumage; data[o + 13] = tint; data[o + 14] = 0;
  }

  /** One bird per flock nearest the focus, then the next nearest, for the audio. */
  function pickRepresentatives() {
    representatives.length = 0;
    const near = (b) => (b.x - focus.x) ** 2 + (b.y - focus.y) ** 2 + (b.z - focus.z) ** 2;
    for (let f = 0; f < flocks.length; f++) {
      let best = null, bd = Infinity;
      for (const b of birds) {
        if (b.flock !== f) continue;
        const d = near(b);
        if (d < bd) { bd = d; best = b; }
      }
      if (best) representatives.push(best);
    }
    representatives.sort((a, b) => near(a) - near(b));
    if (representatives.length > 6) representatives.length = 6;
    for (let k = 0; representatives.length < Math.min(6, count) && k < count; k += 7) {
      if (!representatives.includes(birds[k])) representatives.push(birds[k]);
    }
  }
  let repAge = 0;

  return {
    group,
    update(dt, time, ctx = {}) {
      const step_ = dt > 0 ? Math.min(dt, 0.05) : 0;          // NaN and negative steps count as no time
      const shift = Number.isFinite(ctx.shiftZ) ? ctx.shiftZ : 0;
      if (shift) {
        for (const b of birds) b.z -= shift;
        for (const f of flocks) f.z -= shift;
      }
      if (ctx.focus && Number.isFinite(ctx.focus.x + ctx.focus.y + ctx.focus.z)) {
        // The focus's velocity, ignoring jumps (a cut to another subject, a respawn).
        if (hadFocus && step_ > 0) {
          travel.copy(ctx.focus).sub(focus);
          travel.z += shift;
          if (travel.length() < 150 * step_ + 1) ahead.lerp(travel.divideScalar(step_), 1 - Math.exp(-step_ * 8));
          else ahead.set(0, 0, 0);
        }
        hadFocus = true;
        focus.copy(ctx.focus);
        shyFrom.copy(focus).addScaledVector(ahead, LOOK_AHEAD);
      } else {
        hadFocus = false;
        shyFrom.set(1e9, 1e9, 1e9);
      }
      if (ctx.flocks?.length) syncFlocks(ctx.flocks, step_, hadFocus ? focus : null);
      else if (!flocks.length) syncFlocks(fallback, step_, null);

      if (pose) {
        pose.forEach((p, i) => {
          if (i >= count) return;
          write(i, p.x, p.y, p.z, p.heading ?? 0, p.pitch ?? 0, p.bank ?? 0, p.phase ?? 0, p.amp ?? 0, p.set ?? 0, p.scale ?? 1, p.plumage ?? 0, 1);
        });
        geometry.instanceCount = Math.min(pose.length, count);
      } else {
        // Two half steps keep tight turns smooth when a frame runs long.
        for (let i = 0; i < count; i++) {
          const b = birds[i];
          if (step_ > 0.025) { fly(b, step_ / 2, time - step_ / 2); fly(b, step_ / 2, time); } else if (step_ > 0) fly(b, step_, time);
          write(i, b.x, b.y, b.z, b.heading, b.pitch, b.bank, b.phase, b.amp, b.set, b.scale, b.plumage, b.tint);
        }
        geometry.instanceCount = count;
      }
      buffer.needsUpdate = true;

      repAge -= step_;
      if (repAge <= 0 || !representatives.length || shift) { pickRepresentatives(); repAge = 1.5; }
    },
    /** Live positions (render space) of up to six birds near the focus. The objects are reused between calls. */
    positions() {
      reported.length = representatives.length;
      for (let i = 0; i < representatives.length; i++) {
        const b = representatives[i];
        const o = (reported[i] ??= { x: 0, y: 0, z: 0 });
        o.x = b.x; o.y = b.y; o.z = b.z;
      }
      return reported;
    },
    /** For previews and checks only. */
    debug: {
      setPose(list) { pose = list; },
      state: () => birds.map((b) => ({ x: b.x, y: b.y, z: b.z, phase: b.phase, amp: b.amp, bank: b.bank, speed: b.speed, flock: b.flock })),
      anchors: () => flocks.map((f) => ({ ...f })),
      trianglesPerBird: sharedGeometry.index.count / 3,
    },
  };
}
