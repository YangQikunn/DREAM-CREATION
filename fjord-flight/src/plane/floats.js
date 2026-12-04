// A pair of V-bottomed floats with flared chines, spray rails, a transverse step, a rounded turtle-back deck,
// deck hatches, cleats and retracted water rudders, and the strut-and-wire truss that carries the aircraft on
// them.
import {
  V, clamp, lerp, span, stations, curve1D, surface, ringSurface, cap, tube, lathe, blob, sweep, foilSection, paint, skin, thin, place,
} from './geom.js';

export const FLOAT_X = 1.25;
const STEP = -0.36;
const BOW = 3.45, STERN = -3.55;
/** How far the rounded stern reaches aft of the last station. */
const STERN_DOME = 0.17;

const halfW = curve1D([[-3.55, 0.150], [-2.6, 0.258], [-1.4, 0.330], [-0.36, 0.358], [0.7, 0.370], [1.8, 0.352], [2.5, 0.305], [3.0, 0.222], [3.3, 0.125], [3.45, 0.03]]);
/** The deck's shoulder line, and how far the turtle back rises above it. */
const deckY = curve1D([[-3.55, -1.955], [-2.4, -1.865], [-1.0, -1.832], [1.0, -1.826], [2.6, -1.828], [3.15, -1.838], [3.45, -1.874]]);
const crownH = (z) => 0.012 + Math.min(0.082, halfW(z) * 0.24);
const chineY = curve1D([[-3.55, -2.045], [-2.2, -2.13], [-0.36, -2.175], [0.8, -2.20], [1.9, -2.165], [2.65, -2.065], [3.15, -1.96], [3.45, -1.888]]);
const keelFore = curve1D([[-0.36, -2.40], [0.9, -2.405], [1.8, -2.37], [2.45, -2.275], [3.0, -2.115], [3.3, -1.985], [3.45, -1.905]]);
const keelAft = curve1D([[-3.55, -2.075], [-2.2, -2.19], [-1.0, -2.28], [-0.36, -2.31]]);

/** Where the deck's rounded top begins, as a share of the half-width. */
const SHOULDER = 0.74;
/** Height of the deck at `t`, a share of the half-width from the centre line. */
const deckTop = (z, t = 0) => deckY(z) + 0.01 + (crownH(z) - 0.01) * Math.max(0, 1 - (t / SHOULDER) ** 2);

const bottomPoint = (cx, keel) => (z, t) => {
  const a = Math.abs(t), s = t < 0 ? -1 : 1;
  const k = keel(z), c = Math.max(keel(z), chineY(z));
  // A V that opens into a flat flare just inside the chine.
  const rise = 0.45 * a + 0.55 * Math.sin((a * Math.PI) / 2) ** 1.6;
  return V(cx + s * a * halfW(z), lerp(k, c, rise), z);
};

/**
 * One side of a station from the chine to the deck: a hard spray rail, then topsides that roll over one soft
 * shoulder into the turtle back.
 */
function sideRing(cx, z, s) {
  const w = halfW(z), c = chineY(z), d = deckY(z);
  const rail = Math.min(0.022, w * 0.12);
  const top = Math.max(c + 0.03, d - 0.095);
  const pt = (x, y) => V(cx + s * x, y, z);
  return [
    pt(w, c), pt(w + rail, c - 0.008), pt(w + rail, c - 0.008), pt(w + rail * 0.9, c + 0.016), pt(w + rail * 0.9, c + 0.016),
    pt(w * 0.998, c + 0.022), pt(w * 0.998, c + 0.022),
    pt(w * 0.994, lerp(c + 0.022, top, 0.55)), pt(w * 0.978, top), pt(w * 0.945, lerp(top, d, 0.55)), pt(w * 0.885, d - 0.014),
    pt(w * 0.815, d + 0.003), pt(w * SHOULDER, deckTop(z, SHOULDER)),
  ];
}
/** The whole topside of a station, chine to chine over the deck, as one smooth skin. */
function topRing(cx, z) {
  const w = halfW(z);
  const across = [-0.62, -0.46, -0.28, -0.1, 0.1, 0.28, 0.46, 0.62].map((t) => V(cx + t * w, deckTop(z, t), z));
  return [...sideRing(cx, z, -1), ...across, ...sideRing(cx, z, 1).reverse()];
}

function buildFloat(bins, cx, outer) {
  const zFore = stations(STEP, BOW, 24, [2.6, 3.0, 3.3, 3.38]);
  const zAft = stations(STERN, STEP, 16, []);
  const zAll = stations(STERN, BOW, 36, [STEP, 3.0, 3.3, 3.38]);
  const ts = [-1, -0.86, -0.66, -0.46, -0.28, -0.12, 0, 0, 0.12, 0.28, 0.46, 0.66, 0.86, 1];
  const below = () => V(0, -1, 0);
  const bottomFace = (keel, zs) => {
    const f = bottomPoint(cx, keel);
    // Two halves so the keel stays a crisp edge.
    for (const half of [ts.slice(0, 7), ts.slice(7)]) bins.add('skin', skin(surface(f, zs, half, { outward: below }), 7));
  };
  bottomFace(keelFore, zFore);
  bottomFace(keelAft, zAft);
  // The step: the face joining the two bottoms.
  const fFore = bottomPoint(cx, keelFore), fAft = bottomPoint(cx, keelAft);
  const tf = span(-1, 1, 12);
  bins.add('skin', skin(ringSurface([tf.map((t) => fFore(STEP, t)), tf.map((t) => fAft(STEP, t))], { outward: () => V(0, 0, -1) }), 7));

  bins.add('skin', skin(ringSurface(zAll.map((z) => topRing(cx, z)), { outward: (p) => V(p.x - cx, p.y - (deckY(p.z) - 0.2), 0) }), 6));

  // The stern is closed by a rounded dome drawn out of the last station, bottom and deck each keeping its own coat:
  // a flat end plate there made the float read from astern as an open six-sided box.
  const heart = V(cx, (keelAft(STERN) + deckY(STERN)) / 2 + 0.012, STERN);
  const dome = (ring) => [...span(0, 0.93, 6), 0.985].map((t) => {
    const shrink = Math.cos((t * Math.PI) / 2), aft = Math.sin((t * Math.PI) / 2) * STERN_DOME;
    return ring.map((p) => V(heart.x + (p.x - heart.x) * shrink, heart.y + (p.y - heart.y) * shrink, STERN - aft));
  });
  const fromHeart = (p) => V(p.x - heart.x, p.y - heart.y, (p.z - STERN - 0.02) * 1.4);
  const sternBottom = dome(span(-1, 1, 12).map((t) => fAft(STERN, t))), sternTop = dome(topRing(cx, STERN));
  bins.add('skin', skin(ringSurface(sternBottom, { outward: fromHeart }), 7));
  bins.add('skin', skin(ringSurface(sternTop, { outward: fromHeart }), 6));
  bins.add('skin', skin(cap([...sternBottom[sternBottom.length - 1], ...sternTop[sternTop.length - 1].slice().reverse().slice(1, -1)], V(0, 0, -1)), 6));
  const bowRing = [...span(-1, 1, 12).map((t) => fFore(BOW, t)), ...topRing(cx, BOW).reverse().slice(1, -1)];
  bins.add('skin', skin(cap(bowRing, V(0, 0, 1)), 6));
  // The keel's wear strip and the two chine rails: the lines that give a float its boat's shape from below.
  // (Through the thin-member material: as plain tubes they break into rows of bright dots at thirty metres.)
  const rail = (pts, radius, segments, color, rough, metal) => bins.add('thin', thin(tube(pts, radius, { radial: 4, segments }), pts, radius, color, rough, metal));
  const keelLine = (keel, a, b, n) => span(a, b, n).map((z) => V(cx, keel(z) - 0.004, z));
  rail(keelLine(keelFore, STEP, 3.28, 12), 0.012, 22, 0x70777e, 0.78, 0.3);
  rail(keelLine(keelAft, -3.5, STEP, 6), 0.012, 9, 0x70777e, 0.78, 0.3);
  for (const s of [1, -1]) {
    const chine = span(STERN + 0.06, 3.24, 16).map((z) => {
      const w = halfW(z);
      return V(cx + s * (w + Math.min(0.022, w * 0.12) + 0.001), chineY(z) - 0.008, z);
    });
    rail(chine, 0.0075, 30, 0x666d74, 0.86, 0.15);
  }
  // Rubber bow bumper.
  bins.add('hardExt', paint(tube([V(cx - 0.12, -1.855, 3.30), V(cx - 0.055, -1.866, 3.43), V(cx, -1.868, 3.47), V(cx + 0.055, -1.866, 3.43), V(cx + 0.12, -1.855, 3.30)], 0.032, { radial: 10, segments: 18 }), 0x101112, 0.82, 0));

  // Hatches (low domes that follow the turtle back), pump-out handles, cleats.
  for (const z of [2.3, 0.75, -1.35, -2.45]) {
    const y = deckTop(z) - 0.006;
    bins.add('skin', skin(lathe([[0.1, -0.014], [0.092, 0.006], [0.092, 0.006], [0.06, 0.013], [0.001, 0.015]], 18, V(cx, y, z)), 6));
    bins.add('hardExt', paint(tube([V(cx - 0.034, y + 0.017, z), V(cx + 0.034, y + 0.017, z)], 0.006, { radial: 6 }), 0x6d7073, 0.4, 0.9));
  }
  for (const z of [3.0, 0.25, -3.25]) {
    const y = deckTop(z) + 0.002;
    bins.add('hardExt', paint(tube([V(cx, y + 0.03, z - 0.1), V(cx, y + 0.04, z), V(cx, y + 0.03, z + 0.1)], 0.012, { radial: 7, segments: 10 }), 0xaeb1b4, 0.3, 1));
    for (const dz of [-0.035, 0.035]) bins.add('hardExt', paint(tube([V(cx, y - 0.016, z + dz), V(cx, y + 0.037, z + dz)], 0.012, { radial: 7 }), 0x8d9094, 0.35, 1));
  }
  // Water rudder, hauled up behind the stern in flight, with its post and steering cable.
  const aft = V(0, 0, -(STERN_DOME - 0.015));
  bins.add('hardExt', paint(tube([V(cx, -2.07, -3.575).add(aft), V(cx, -1.9, -3.605).add(aft)], 0.019, { radial: 8 }), 0x6f7377, 0.45, 0.8));
  // A flat plate with a squared heel, swung up clear of the water. Dull alloy: anything darker mirrors the black
  // fjord and reads as a pipe sticking out of the stern, anything brighter as a lamp.
  const blade = blob(V(0, 0, 0), 0.007, 0.082, 0.125, { seg: 14, power: 4.5 });
  bins.add('hardExt', paint(place(blade, { rot: V(0.62, 0, 0), pos: V(cx, -1.955, -3.735).add(aft) }), 0x969a9e, 0.62, 0.45));
  bins.add('hardExt', paint(tube([V(cx, -1.9, -3.60).add(aft), V(cx, -1.92, -3.665).add(aft)], 0.013, { radial: 6 }), 0x7d8185, 0.5, 0.75));
  const cable = [V(cx, -1.89, -3.58).add(aft), V(cx + outer * 0.02, deckTop(-3.0) + 0.02, -3.0), V(cx + outer * 0.04, deckTop(-1.0) + 0.02, -1.0), V(cx - outer * 0.22, deckTop(-0.76, 0.6) + 0.02, -0.76)];
  bins.add('thin', thin(tube(cable, 0.004, { radial: 4, segments: 14 }), cable, 0.004, 0x303234, 0.5, 0.8));
}

function aeroStrut(bins, a, b, chord, thick) {
  const flare = (t) => 1 + 0.55 * Math.max(0, 1 - t / 0.07) + 0.55 * Math.max(0, 1 - (1 - t) / 0.07);
  const hint = Math.abs(b.clone().sub(a).normalize().z) > 0.8 ? V(1, 0, 0) : V(0, 0, 1);
  bins.add('thin', thin(sweep((t) => a.clone().lerp(b, t), (t) => foilSection(chord * (0.5 + flare(t) * 0.5), thick * flare(t), 8),
    [0, 0.03, 0.07, 0.25, 0.5, 0.75, 0.93, 0.97, 1], { hint }), [a, b], thick * 0.56, 0x8d9398, 0.5, 0.45));
}

export function buildFloats(bins) {
  for (const s of [1, -1]) buildFloat(bins, s * FLOAT_X, s);

  const onFloat = (s, z, dx = -0.04) => V(s * (FLOAT_X + dx), deckTop(z, clamp(Math.abs(dx) / halfW(z), 0, 1)) - 0.004, z);
  for (const s of [1, -1]) {
    const frontTop = V(s * 0.5, -1.10, 1.36), rearTop = V(s * 0.55, -1.12, -0.42);
    const frontFoot = onFloat(s, 1.52), rearFoot = onFloat(s, -0.82);
    aeroStrut(bins, frontFoot, frontTop, 0.145, 0.054);
    aeroStrut(bins, rearFoot, rearTop, 0.145, 0.054);
    aeroStrut(bins, frontFoot.clone().add(V(0, 0.01, -0.07)), rearTop.clone().add(V(0, 0, 0.05)), 0.11, 0.042);
    // Foot fittings.
    for (const f of [frontFoot, rearFoot]) {
      bins.add('hardExt', paint(blob(f.clone().add(V(0, 0.008, -0.02)), 0.05, 0.02, 0.14, { seg: 10, power: 3 }), 0x7d8185, 0.35, 0.95));
    }
    // Climbing rungs on the front strut.
    for (const t of [0.35, 0.68]) {
      const p = frontFoot.clone().lerp(frontTop, t);
      const rung = [p.clone().add(V(0, 0, 0.04)), p.clone().add(V(s * 0.11, 0, 0.06)), p.clone().add(V(s * 0.11, 0, -0.06)), p.clone().add(V(0, 0, -0.04))];
      bins.add('thin', thin(tube(rung, 0.01, { radial: 6, segments: 14 }), rung, 0.01, 0x2a2c2f, 0.6, 0.7));
    }
  }
  // Spreader bars between the floats.
  for (const z of [1.50, -0.80]) {
    const y = deckTop(z, 0.4) + 0.02;
    aeroStrut(bins, V(-FLOAT_X + 0.1, y, z), V(FLOAT_X - 0.1, y, z), 0.15, 0.052);
  }
  // Crossed bracing wires in both strut planes and along the sides.
  const wire = (a, b) => bins.add('thin', thin(tube([a, b], 0.0058, { radial: 4, caps: false }), [a, b], 0.0058, 0x55585c, 0.35, 0.95));
  for (const [zf, zt] of [[1.56, 1.34], [-0.76, -0.40]]) {
    wire(onFloat(1, zf, -0.1), V(-0.48, -1.12, zt));
    wire(onFloat(-1, zf, -0.1), V(0.48, -1.12, zt + 0.012));
  }
  for (const s of [1, -1]) wire(onFloat(s, -0.74, 0.0), V(s * 0.52, -1.11, 1.30));
}
