// High wing with real aerofoil sections and rounded tips, slotted flaps and ailerons with open hinge gaps,
// the tail group (with the floatplane's little finlets), aerofoil lift struts and the position lights.
import {
  V, clamp, lerp, smooth, span, curve1D, surface, ringSurface, cap, tube, lathe, blob, sweep, foilSection, paint, skin, thin,
} from './geom.js';
import { P } from './fuselage.js';

export const WING = { half: 7.31, chord: 1.60, zLE: 0.52, y: 0.852, dihedral: Math.tan((2.0 * Math.PI) / 180), inc: 0.036 };
const TIP = 6.74;

const naca = (x, t) => (t / 0.2) * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
const camber = (x, m = 0.036, p = 0.4) => (x < p ? (m / (p * p)) * (2 * p * x - x * x) : (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x));
/**
 * Thickness as a share of chord: a deep bush-plane section, deepest at the root. The extra depth is all in the
 * upper surface (the underside runs through the cabin roof, and must stay above the headliner).
 */
const wingT = (x) => lerp(0.222, 0.18, smooth(0.7, 5.8, x));
const UNDER_T = 0.152;

function plan(x) {
  const u = clamp((x - TIP) / (WING.half - TIP), 0, 1);
  const f = Math.pow(Math.max(0, 1 - Math.pow(u, 2.3)), 0.46);
  const chord = WING.chord * Math.max(f, 0.012);
  return { chord, zLE: WING.zLE - (WING.chord - chord) * 0.4, thick: Math.pow(Math.max(0, 1 - Math.pow(u, 2.6)), 0.5) };
}
const yRef = (x) => WING.y + x * WING.dihedral;

/** Point at distance x from the centre line, chord fraction xc, offset yn (in chords) from the chord line. */
export function wingPoint(x, side, xc, yn) {
  const q = plan(x);
  return V(side * x, yRef(x) + yn * q.chord - xc * q.chord * WING.inc, q.zLE - xc * q.chord);
}
const upper = (x, xc) => camber(xc) + naca(xc, wingT(x)) * plan(x).thick;
const lower = (x, xc) => camber(xc) - naca(xc, UNDER_T) * plan(x).thick;
export const wingUnder = (x, side, xc) => wingPoint(x, side, xc, lower(x, xc));

const cosine = (a, b, n) => span(0, 1, n).map((t) => lerp(a, b, (1 - Math.cos(t * Math.PI)) / 2));

/** Whole section: trailing edge → over the top → leading edge → underneath → trailing edge. */
const fullRing = (x, side) => [
  ...cosine(1, 0, 15).map((c) => wingPoint(x, side, c, upper(x, c))),
  ...cosine(0, 1, 15).slice(1).map((c) => wingPoint(x, side, c, lower(x, c))),
];

/**
 * The fixed wing ahead of a hinge at chord fraction h, closed by a slightly hollow cove. The upper skin runs on as
 * a lip over the nose of the flap or aileron: with an open slot the bright water shows through as a thin gold line
 * the length of the wing, which crawls and stair-steps.
 */
const mainRing = (x, side, h) => {
  const lip = h + 0.03;
  const top = cosine(lip, 0, 16).map((c) => wingPoint(x, side, c, upper(x, c)));
  const bot = cosine(0, h, 14).slice(1).map((c) => wingPoint(x, side, c, lower(x, c)));
  const mid = wingPoint(x, side, h - 0.015, (upper(x, h) + lower(x, h)) / 2);
  // The lip thins to almost nothing: any visible end face is a third of a pixel of dark that breaks into dashes.
  const under = wingPoint(x, side, lip, upper(x, lip) - 0.0012);
  return [...top, ...bot, bot[bot.length - 1].clone(), mid, under, under.clone(), top[0].clone()];
};

/** A control surface from chord fraction g to the trailing edge, with a rounded nose. */
const ctrlRing = (x, side, g) => {
  // Its nose runs in under the lip of the wing's upper skin, a finger's width below it: lying in the same surface,
  // the two would fight for every pixel and draw a dotted line along the wing.
  const sunk = (c) => 0.0022 * (1 - smooth(g + 0.022, g + 0.07, c));
  const u = upper(x, g) - sunk(g), l = lower(x, g);
  const nose = [1, 2, 3, 4, 5].map((i) => {
    const t = i / 6;
    return wingPoint(x, side, g - Math.sin(t * Math.PI) * (u - l) * 0.42, lerp(u, l, t));
  });
  return [
    ...span(0, 1, 12).map((t) => { const c = lerp(1, g, t); return wingPoint(x, side, c, upper(x, c) - sunk(c)); }),
    ...nose,
    ...span(0, 1, 8).map((t) => { const c = lerp(g, 1, t); return wingPoint(x, side, c, lower(x, c)); }),
  ];
};

const centroid = (ring) => ring.reduce((s, p) => s.add(p), V()).divideScalar(ring.length);
function loft(rings) {
  const centres = rings.map(centroid);
  return ringSurface(rings, { closed: true, outward: (p, i) => p.clone().sub(centres[i]) });
}
function segment(bins, key, part, xs, ringAt, side, caps = [true, true]) {
  const rings = xs.map((x) => ringAt(x, side));
  bins.add(key, skin(loft(rings), part));
  if (caps[0]) bins.add(key, skin(cap(rings[0], V(-side, 0, 0)), part));
  if (caps[1]) bins.add(key, skin(cap(rings[rings.length - 1], V(side, 0, 0)), part));
}

export function buildWings(bins, parts) {
  for (const side of [1, -1]) {
    segment(bins, 'skin', 1, [0, 0.4, 0.8], fullRing, side, [false, true]);
    segment(bins, 'skin', 1, span(0.8, 3.985, 6), (x, s) => mainRing(x, s, 0.745), side);
    segment(bins, 'skin', 1, span(3.985, TIP, 6), (x, s) => mainRing(x, s, 0.768), side);
    const tipXs = span(0, 1, 10).map((t) => TIP + (WING.half - TIP) * Math.sin((t * Math.PI) / 2));
    segment(bins, 'skin', 1, tipXs, fullRing, side, [true, false]);
    // Flap, set a few degrees down.
    segment(bins, 'skin', 1, span(0.835, 3.955, 6), (x, s) => ctrlRing(x, s, 0.757).map((p) => {
      const hinge = wingPoint(x, s, 0.757, camber(0.757));
      const dz = hinge.z - p.z;
      return V(p.x, p.y - Math.max(0, dz) * 0.035, p.z);
    }), side);
    // Aileron, its own mesh on its hinge line.
    const key = side > 0 ? 'aileronL' : 'aileronR';
    segment(parts, key, 1, span(4.015, TIP - 0.03, 6), (x, s) => ctrlRing(x, s, 0.781), side);
    const h0 = wingPoint(4.015, side, 0.775, camber(0.775)), h1 = wingPoint(TIP - 0.03, side, 0.775, camber(0.775));
    const axis = h1.clone().sub(h0).normalize();
    if (axis.x < 0) axis.negate();
    parts.hinges = parts.hinges || {};
    parts.hinges[key] = { pivot: h0.clone().add(h1).multiplyScalar(0.5), axis };

    // Hinge fairings and flap tracks under the gaps, painted with the wing.
    for (const [x, xc] of [[1.15, 0.752], [2.4, 0.752], [3.65, 0.752], [4.35, 0.774], [5.35, 0.774], [6.35, 0.774]]) {
      const a = wingPoint(x, side, xc - 0.05, lower(x, xc - 0.05)).add(V(0, -0.002, 0));
      const b = wingPoint(x, side, xc + 0.02, lower(x, xc + 0.02)).add(V(0, -0.026, 0));
      const c = wingPoint(x, side, xc + 0.07, lower(x, xc + 0.07)).add(V(0, -0.004, 0));
      bins.add('skin', skin(tube([a, b, c], (t) => 0.003 + 0.008 * Math.sin(t * Math.PI), { radial: 5, segments: 6 }), 5));
    }

    // Lift strut: one aerofoil member from the lower longeron to the front spar, faired at both ends.
    const lo = V(side * 0.665, -0.94, 0.14);
    const hi = wingUnder(3.42, side, 0.31).add(V(0, 0.018, 0));
    const flare = (t) => 1 + 0.75 * smooth(0.055, 0.0, t) + 0.75 * smooth(0.945, 1.0, t);
    bins.add('thin', thin(sweep((t) => lo.clone().lerp(hi, t), (t) => foilSection(0.175 * lerp(1, flare(t), 0.7), 0.062 * flare(t), 10),
      [0, 0.02, 0.045, 0.07, 0.2, 0.4, 0.6, 0.8, 0.93, 0.955, 0.98, 1], { hint: V(0, 0, 1) }), [lo, hi], 0.034, 0x7d0e0b, 0.34, 0.05));
    bins.add('hardExt', paint(blob(lo.clone().add(V(side * 0.005, 0, 0)), 0.03, 0.04, 0.13, { seg: 12, power: 2.4 }), 0x8a8e91, 0.35, 0.9));

    // The wing root: a faired fillet that carries the roof's shoulder out into the underside of the wing, so the
    // wing grows from the cabin instead of resting on it like a plank.
    const rootAt = (z, t) => {
      const xc = clamp((WING.zLE - z) / WING.chord, 0.015, 0.97);
      const a = P(z, 3.28, side);
      const b = V(side * 0.74, wingPoint(0.74, side, xc, lower(0.74, xc)).y - 0.012, z);
      const c = wingPoint(1.06, side, xc, lower(1.06, xc) + 0.004);
      const k = 1 - t;
      return V(k * k * a.x + 2 * k * t * b.x + t * t * c.x, k * k * a.y + 2 * k * t * b.y + t * t * c.y, z);
    };
    bins.add('skin', skin(surface(rootAt, cosine(-1.02, 0.5, 18), span(0, 1, 8), { outward: () => V(side * 0.7, -0.7, 0) }), 5));

    // Fuel vent and tie-down ring under the wing.
    const ring = wingUnder(4.6, side, 0.34);
    const loop = [ring.clone().add(V(0, 0, 0.035)), ring.clone().add(V(0, -0.055, 0)), ring.clone().add(V(0, 0, -0.035))];
    bins.add('thin', thin(tube(loop, 0.007, { radial: 5, segments: 10 }), loop, 0.007, 0x9a9da0, 0.35, 0.95));

    // Position light lens faired into the tip's leading edge: red to port (+X), green to starboard.
    const tipPos = wingPoint(7.2, side, 0.012, camber(0.012));
    bins.add('hardExt', paint(blob(tipPos.clone().add(V(-side * 0.012, 0, -0.025)), 0.046, 0.022, 0.032, { seg: 10 }), 0x2b2e31, 0.4, 0.8));
    bins.add('nav', paint(blob(tipPos.clone().add(V(side * 0.008, 0, 0.004)), 0.048, 0.024, 0.036, { seg: 12 }), side > 0 ? 0xb80000 : 0x00c05a, 0.2, 0));
  }

  // Pitot head under the port wing; landing light let into its leading edge.
  const root = wingUnder(4.9, 1, 0.16);
  bins.add('hardExt', paint(tube([root, root.clone().add(V(0, -0.13, 0.03)), root.clone().add(V(0, -0.15, 0.12)), root.clone().add(V(0, -0.15, 0.44))], (t) => (t > 0.7 ? 0.0095 : 0.014), { radial: 7, segments: 16 }), 0xb8babd, 0.28, 1));
  const lamp = wingPoint(5.62, 1, 0.012, camber(0.012));
  bins.add('hardExt', paint(blob(lamp, 0.17, 0.045, 0.026, { seg: 18, power: 3 }), 0x9fb4c0, 0.06, 0.85));

  buildTail(bins, parts);
}

// ---------------------------------------------------------------- tail

const STAB_Y = -0.145;
// Section thickness as a share of chord: chunky enough that the tail reads as solid surfaces, not slats.
const STAB_T = 0.132, FIN_T = 0.112;
const stabLE = curve1D([[0, -4.70], [1.0, -4.79], [1.8, -4.89], [2.2, -5.01], [2.34, -5.12], [2.42, -5.31]]);
const stabTE = curve1D([[0, -5.97], [1.0, -5.93], [1.8, -5.87], [2.2, -5.79], [2.34, -5.68], [2.42, -5.45]]);
const STAB_HINGE = -5.44;

const FIN_TOP = 1.52;
const finLE = curve1D([[-0.14, -3.70], [-0.02, -4.02], [0.08, -4.27], [0.18, -4.46], [0.32, -4.58], [0.66, -4.73], [1.05, -4.89], [1.29, -5.03], [1.43, -5.16], [FIN_TOP, -5.35]]);
const finHinge = curve1D([[-0.43, -5.785], [-0.16, -5.775], [-0.05, -5.50], [0.12, -5.40], [0.6, -5.385], [FIN_TOP, -5.40]]);
const rudTE = curve1D([[-0.43, -5.82], [-0.38, -5.885], [-0.24, -5.945], [0.1, -6.005], [0.55, -6.03], [1.0, -5.97], [1.28, -5.84], [1.43, -5.67], [FIN_TOP, -5.45]]);

/** Symmetric tail section between chord fractions c0..c1, as a closed loop with an optional rounded nose. */
function symRing(at, chord, t, c0, c1, thickScale, nose) {
  const half = (c) => naca(c, t) * chord * thickScale;
  const top = cosine(c1, c0, 10).map((c) => at(c, half(c)));
  const bot = cosine(c0, c1, 10).slice(1).map((c) => at(c, -half(c)));
  if (c0 < 1e-4) return [...top, ...bot];
  // A control surface: rounded nose at c0, sharp tail.
  if (nose) {
    const arc = [1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI;
      return at(c0 - (Math.sin(a) * half(c0) * 0.8) / chord, Math.cos(a) * half(c0));
    });
    return [...top, ...arc, at(c0, -half(c0)), ...bot];
  }
  return [...top, at(c0, -half(c0)), ...bot];
}
function mainTailRing(at, chord, t, c1, thickScale) {
  const half = (c) => naca(c, t) * chord * thickScale;
  const top = cosine(c1, 0, 12).map((c) => at(c, half(c)));
  const bot = cosine(0, c1, 12).slice(1).map((c) => at(c, -half(c)));
  return [...top, ...bot, bot[bot.length - 1].clone(), top[0].clone()];
}

function buildTail(bins, parts) {
  for (const side of [1, -1]) {
    const geo = (x) => {
      const le = stabLE(x), te = stabTE(x), chord = le - te;
      const tip = clamp((x - 2.2) / 0.22, 0, 1);
      return { le, te, chord, scale: Math.sqrt(Math.max(0.02, 1 - Math.pow(tip, 2.4))), at: (c, h) => V(side * x, STAB_Y + h, le - c * chord) };
    };
    const mainAt = (x) => { const g = geo(x); return mainTailRing(g.at, g.chord, STAB_T, (g.le - STAB_HINGE) / g.chord, g.scale); };
    segment(bins, 'skin', 3, span(0, 2.205, 9), mainAt, side, [false, true]);
    const tipXs = span(0, 1, 8).map((t) => 2.205 + 0.215 * Math.sin((t * Math.PI) / 2));
    segment(bins, 'skin', 3, tipXs, (x) => { const g = geo(x); return symRing(g.at, g.chord, STAB_T, 0, 1, g.scale); }, side, [true, true]);
    segment(parts, 'elevator', 3, span(0.14, 2.17, 9), (x) => {
      const g = geo(x);
      return symRing(g.at, g.chord, STAB_T, (g.le - STAB_HINGE + 0.004) / g.chord, 1, g.scale, true);
    }, side);

    // Finlets: the extra vertical area a floatplane carries on its tailplane. Deep enough in chord and thick
    // enough in section to read as small fins from behind, with a faired shoe where each sits on the tailplane.
    // Mostly above the tailplane with a short root below: stubby and deep, so even from dead astern they read as
    // little fins standing on it rather than sticks crossing it.
    const ys = span(0, 1, 14).map((t) => -0.265 + 0.575 * (0.5 - 0.5 * Math.cos(t * Math.PI)));
    const finlet = ys.map((y) => {
      const u = (y - 0.0225) / 0.2885;
      const w = Math.pow(Math.max(0.004, 1 - Math.pow(Math.abs(u), 3.4)), 0.46);
      // Swept: the top is set back, so the plate reads as a fin and not a paddle.
      const le = -5.28 - 0.17 * u - (1 - w) * 0.15;
      const chord = (0.58 - 0.12 * u) * w;
      return symRing((c, h) => V(side * 1.9 + h, y, le - c * chord), chord, 0.128, 0, 1, Math.sqrt(w));
    });
    bins.add('skin', skin(loft(finlet), 2));
    bins.add('skin', skin(blob(V(side * 1.9, STAB_Y, -5.55), 0.048, 0.062, 0.25, { seg: 12, power: 2.2 }), 3));
  }

  // Fin with its dorsal fillet, then the rudder.
  const finRing = (y) => {
    const le = finLE(y), te = rudTE(y), chord = le - te;
    const sc = Math.sqrt(Math.max(0.03, 1 - Math.pow(smooth(1.33, FIN_TOP + 0.002, y), 2)));
    return mainTailRing((c, h) => V(h, y, le - c * chord), chord, FIN_T, clamp((le - finHinge(y)) / chord, 0.05, 0.97), sc);
  };
  const finYs = [-0.14, -0.08, -0.02, 0.03, 0.08, 0.13, 0.18, 0.25, 0.32, 0.48, 0.66, 0.86, 1.05, 1.18, 1.29, 1.37, 1.43, 1.475, 1.505, FIN_TOP];
  const finRings = finYs.map(finRing);
  bins.add('skin', skin(loft(finRings), 2));
  bins.add('skin', skin(cap(finRings[finRings.length - 1], V(0, 1, 0)), 2));
  const rudYs = [-0.43, -0.41, -0.38, -0.31, -0.24, -0.19, -0.15, -0.1, -0.05, 0.02, 0.12, 0.3, 0.55, 0.78, 1.0, 1.16, 1.28, 1.37, 1.43, 1.475, 1.505, FIN_TOP];
  const rudRings = rudYs.map((y) => {
    const hz = finHinge(y) - 0.022;
    const te = rudTE(y);
    const sc = Math.sqrt(Math.max(0.05, 1 - Math.pow(smooth(1.33, FIN_TOP + 0.002, y), 2)));
    const chord = Math.max(0.02, hz - te);
    // Nose thickness matches the fin at the hinge line, then tapers straight to the trailing edge.
    const nose = (y < -0.1 ? 0.044 : 0.07) * sc;
    const half = (c) => nose * (1 - Math.pow(c, 1.25));
    const at = (c, h) => V(h, y, hz - c * chord);
    const top = span(1, 0, 10).map((c) => at(c, half(c)));
    const arc = [1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI;
      return V(Math.cos(a) * nose, y, hz + Math.sin(a) * nose * 0.5);
    });
    return [...top, ...arc, ...span(0, 1, 10).map((c) => at(c, -half(c)))];
  });
  parts.add('rudder', skin(loft(rudRings), 2));
  parts.add('rudder', skin(cap(rudRings[0], V(0, -1, 0)), 2));
  parts.add('rudder', skin(cap(rudRings[rudRings.length - 1], V(0, 1, 0)), 2));

  parts.hinges.elevator = { pivot: V(0, STAB_Y, STAB_HINGE), axis: V(1, 0, 0) };
  parts.hinges.rudder = { pivot: V(0, 0.4, -5.39), axis: V(0, 1, 0) };

  // White tail light rides on the rudder's trailing edge; red beacon sits on top of the fin.
  parts.add('tailLight', paint(blob(V(0, 0.2, -6.022), 0.016, 0.024, 0.024, { seg: 10 }), 0xfff2dc, 0.2, 0));
  bins.add('hardExt', paint(lathe([[0.046, 0], [0.046, 0.016], [0.046, 0.016], [0.029, 0.022]], 14, V(0, FIN_TOP - 0.008, -5.42)), 0x8b8e92, 0.3, 0.95));
  bins.add('beacon', paint(lathe([[0.029, 0], [0.028, 0.023], [0.02, 0.039], [0.001, 0.046]], 14, V(0, FIN_TOP + 0.012, -5.42)), 0xc00000, 0.2, 0));

  // Elevator and rudder horns with their cables.
  for (const side of [1, -1]) {
    const cable = [V(side * 0.085, -0.43, -4.55), V(side * 0.045, -0.34, -5.78)];
    bins.add('thin', thin(tube(cable, 0.0028, { radial: 4 }), cable, 0.0028, 0x4a4d50, 0.4, 0.9));
  }
  // Tail tie-down.
  const t = P(-5.2, 0, 1);
  bins.add('hardExt', paint(tube([t.clone().add(V(0, 0.01, 0.04)), t.clone().add(V(0, -0.045, 0)), t.clone().add(V(0, 0.01, -0.04))], 0.008, { radial: 5, segments: 10 }), 0x9a9da0, 0.35, 0.95));
}
