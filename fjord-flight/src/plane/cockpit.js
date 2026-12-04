// The cockpit as seen from just behind the pilot's right shoulder: glare shield, instrument panel with real
// bezels over canvas-drawn dials and live needles, yokes, throttle quadrant, seats and the clutter of a
// working bush plane.
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, lerp, smooth, span, surface, cap, tube, lathe, blob, place, paint } from './geom.js';
import { windshield } from './fuselage.js';
import { GAUGES, HORIZON_CELL, ATLAS, cellRect, panelUV } from './canvas.js';

export const PANEL_Z = 1.168;
const FACE_Z = PANEL_Z - 0.0035;
export const YOKE_PIVOT = V(0.34, -0.118, 0.80);

const lipPoint = (s) => V(s * 0.662, 0.008 - 0.028 * s * s * s * s + 0.014 * Math.exp(-(((s - 0.52) / 0.26) ** 2)), 1.108 - 0.014 * s * s);
const panelTop = (s) => lipPoint(s).y - 0.012;

function atlasUV(g, cell, scale = 1) {
  const r = cellRect(cell);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = 0.5 + (uv.getX(i) - 0.5) * scale, v = 0.5 + (uv.getY(i) - 0.5) * scale;
    uv.setXY(i, (r.x + u * r.s) / ATLAS.w, 1 - (r.y + (1 - v) * r.s) / ATLAS.h);
  }
  return g;
}
function withAO(g, value = 1) {
  g.setAttribute('aAO', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(value), 1));
  return g;
}
/** A dial face or card, turned to face the pilot. */
function faceDisc(r, cell, { inner = 0, scale = 1 } = {}) {
  const g = inner > 0 ? new THREE.RingGeometry(inner, r, 48, 1) : new THREE.CircleGeometry(r, 48);
  g.rotateY(Math.PI);
  return withAO(atlasUV(g, cell, scale));
}

/** A rounded cushion: a superellipsoid with a gently puffed front and stitched channels. */
function cushion(hw, hh, hd, { power = 4.2, puff = 0.012, channels = 0, seg = 36, rows = 16 } = {}) {
  const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2 / power);
  return surface((u, v) => {
    const x = hw * f(Math.cos(u)) * f(Math.sin(v));
    const y = hh * f(Math.cos(v));
    let z = hd * f(Math.sin(u)) * f(Math.sin(v));
    const k = Math.max(0, 1 - (x / hw) ** 2) * Math.max(0, 1 - (y / hh) ** 2);
    if (z > 0) z += puff * k - (channels ? 0.006 * Math.pow(Math.abs(Math.cos((x / hw) * Math.PI * channels)), 24) * k : 0);
    return V(x, y, z);
  }, span(0, Math.PI * 2, seg), span(0, Math.PI, rows), { outward: (p) => p.clone() });
}

function yokeParts(offset, { stowed = false } = {}) {
  const list = [];
  const at = (x, y, z = 0) => V(x, y, z).add(offset);
  const wheel = [[-0.151, 0.088], [-0.158, 0.042], [-0.152, -0.004], [-0.122, -0.043], [-0.068, -0.052], [-0.032, -0.034], [0, -0.028], [0.032, -0.034], [0.068, -0.052], [0.122, -0.043], [0.152, -0.004], [0.158, 0.042], [0.151, 0.088]].map(([x, y]) => at(x, y));
  list.push(paint(tube(wheel, 0.0135, { radial: 8, segments: 40 }), 0x1b1d1f, 0.42, 0.35));
  for (const s of [-1, 1]) {
    // Tall ribbed grips: the head of each, with its push-to-talk button, stands clear above the fist round it.
    list.push(paint(tube([at(s * 0.156, 0.002), at(s * 0.158, 0.05), at(s * 0.153, 0.098), at(s * 0.145, 0.134)], (t) => 0.019 + 0.0013 * Math.sin(t * 52) - 0.0038 * smooth(0.9, 1, t), { radial: 12, segments: 30 }), 0x101012, 0.72, 0));
    list.push(paint(blob(at(s * 0.1445, 0.139), 0.0185, 0.0135, 0.0185, { seg: 12, power: 2.4 }), 0x17181a, 0.55, 0.15));
    list.push(paint(blob(at(s * 0.1445, 0.1405, -0.0165), 0.0068, 0.0068, 0.0048, { seg: 10 }), s > 0 ? 0x1d1e20 : 0x8e1d14, 0.42, 0.1));
    list.push(paint(tube(span(0, Math.PI * 2, 18).slice(0, -1).map((a) => at(s * 0.1458 + Math.cos(a) * 0.0185, 0.1275, Math.sin(a) * 0.0185)), 0.0017, { radial: 4, closed: true, segments: 22 }), 0x8f9288, 0.4, 0.85));
  }
  list.push(paint(blob(at(0, -0.032, 0), 0.05, 0.03, 0.022, { seg: 18, power: 3.4 }), 0x1d2022, 0.46, 0.4));
  list.push(paint(blob(at(0, -0.032, -0.022), 0.017, 0.011, 0.004, { seg: 12 }), 0x2f3336, 0.38, 0.6));
  // One plain dark column, from the hub straight down and forward into a rubber boot under the panel: nothing else
  // crosses it, so the wheel, the hand and the column read apart at a glance.
  const column = stowed
    ? [at(0, -0.04, 0.012), at(0, -0.11, 0.15), at(0, -0.25, 0.25), at(0, -0.46, 0.3)]
    : [at(0, -0.045, 0.012), at(0, -0.115, 0.14), at(0, -0.17, 0.27), at(0, -0.2, 0.37)];
  list.push(paint(tube(column, 0.0165, { radial: 10, segments: 14 }), 0x17191b, 0.55, 0.4));
  if (!stowed) {
    const boot = lathe([[0.045, 0], [0.036, 0.012], [0.039, 0.02], [0.029, 0.03], [0.031, 0.038], [0.0215, 0.052], [0.019, 0.07]], 16, at(0, -0.196, 0.362), V(0, 0.34, -1));
    list.push(paint(boot, 0x101011, 0.86, 0));
  }
  return list;
}

export function buildCockpit(bins, moving) {
  buildGlareShield(bins);
  buildPanel(bins);
  buildControls(bins, moving);
  buildSeats(bins);

  // Instruments that move: one instanced draw of needles, the horizon and the heading card.
  const shape = [V(-0.0026, -0.2, 0), V(0.0026, -0.2, 0), V(0.0019, 0.2, 0), V(0.001, 0.88, 0), V(0, 1, 0), V(-0.001, 0.88, 0), V(-0.0019, 0.2, 0)];
  const needle = paint(cap(shape, V(0, 0, -1)), 0xece7d6, 0.45, 0);
  const aiR = GAUGES.ai[2];
  const horizon = faceDisc(aiR * 0.79, HORIZON_CELL, { scale: 0.62 });
  const heading = faceDisc(GAUGES.hi[2] * 0.93, 4);
  return { needle, horizon, heading, faceZ: FACE_Z };
}

function buildGlareShield(bins) {
  const base = (s) => windshield(s * 0.992, 0).add(V(0, -0.009, -0.014));
  const top = (s, a) => {
    const p = base(s).lerp(lipPoint(s), a);
    p.y += 0.016 * Math.sin(Math.PI * a) * (1 - s * s);
    return p;
  };
  bins.add('softInt', paint(surface(top, span(-1, 1, 40), span(0, 1, 10), { outward: () => V(0, 1, 0) }), 0x151513, 0.88));
  const lip = span(-1, 1, 24).map((s) => lipPoint(s).add(V(0, -0.002, 0)));
  bins.add('softInt', paint(tube(lip, 0.0175, { radial: 9, segments: 44 }), 0x1c1a17, 0.66));
  bins.add('softInt', paint(tube(lip.map((p) => p.clone().add(V(0, 0.017, 0.012))), 0.0028, { radial: 4, segments: 44 }), 0x5a4a34, 0.7));
  bins.add('hardInt', paint(surface(
    (s, a) => lipPoint(s).add(V(0, -0.012, 0.004)).lerp(V(s * 0.658, panelTop(s), PANEL_Z + 0.006), a),
    span(-1, 1, 40), [0, 0.5, 1], { outward: () => V(0, -1, -0.3) },
  ), 0x0b0b0c, 0.9, 0, 0.5));

  // The standby compass on its pedestal.
  const c = V(-0.01, 0.052, 1.29);
  bins.add('hardInt', paint(tube([c.clone().add(V(0, -0.05, 0.004)), c.clone().add(V(0, -0.015, 0))], 0.011, { radial: 8 }), 0x151617, 0.5, 0.4));
  bins.add('hardInt', paint(blob(c, 0.04, 0.029, 0.034, { seg: 16, power: 2.8 }), 0x121314, 0.32, 0.4));
  bins.add('hardInt', paint(place(new RoundedBoxGeometry(0.046, 0.02, 0.004, 2, 0.002), { pos: c.clone().add(V(0, 0, -0.033)) }), 0xb9b49c, 0.2, 0));
  for (let i = -2; i <= 2; i++) {
    bins.add('hardInt', paint(tube([c.clone().add(V(i * 0.008, -0.006, -0.036)), c.clone().add(V(i * 0.008, i === 0 ? 0.007 : 0.002, -0.036))], 0.0008, { radial: 4 }), 0x111111, 0.6, 0));
  }
}

function buildPanel(bins) {
  const plate = surface((s, v) => {
    const bottom = -0.338 + 0.085 * smooth(0.74, 1.0, Math.abs(s));
    return V(s * 0.66, lerp(bottom, panelTop(s), v), PANEL_Z);
  }, span(-1, 1, 64), span(0, 1, 12), { outward: () => V(0, 0, -1) });
  const pos = plate.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const [u, v] = panelUV(pos.getX(i), pos.getY(i));
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  plate.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  bins.add('panel', withAO(plate));

  // Rolled lower edge of the panel.
  const edge = span(-1, 1, 30).map((s) => V(s * 0.66, -0.34 + 0.085 * smooth(0.74, 1.0, Math.abs(s)), PANEL_Z - 0.004));
  bins.add('hardInt', paint(tube(edge, 0.012, { radial: 8, segments: 60 }), 0x2a2d2e, 0.4, 0.6));

  for (const [key, [x, y, r, cell]] of Object.entries(GAUGES)) {
    const disc = key === 'ai' ? faceDisc(r, cell, { inner: r * 0.79 }) : faceDisc(r, cell);
    if (key === 'ai') {
      // The ring keeps the cell's own scale.
      const uv = disc.attributes.uv, p = disc.attributes.position, rr = cellRect(cell);
      for (let i = 0; i < uv.count; i++) {
        const u = 0.5 - p.getX(i) / (2 * r), v = 0.5 + p.getY(i) / (2 * r);
        uv.setXY(i, (rr.x + u * rr.s) / ATLAS.w, 1 - (rr.y + (1 - v) * rr.s) / ATLAS.h);
      }
    }
    disc.translate(x, y, FACE_Z);
    bins.add('panel', disc);
    const o = V(x, y, PANEL_Z);
    bins.add('hardInt', paint(lathe([[r * 0.995, 0.002], [r * 1.0, 0.012], [r * 1.045, 0.0165], [r * 1.14, 0.014], [r * 1.18, 0]], 24, o, V(0, 0, -1), { flip: true }), 0x0e0f11, 0.3, 0.55));
    if (x > 0.19) bins.add('hardInt', paint(lathe([[r * 1.015, 0.0145], [r * 1.045, 0.0172], [r * 1.07, 0.016]], 24, o, V(0, 0, -1), { flip: true }), 0x9b9d9a, 0.22, 0.95));
    if (key !== 'ai' && key !== 'tc') {
      bins.add('hardInt', paint(blob(V(x, y, FACE_Z - 0.0075), 0.0056, 0.0056, 0.0035, { seg: 10 }), 0x202224, 0.3, 0.7));
    }
    if (key === 'asi' || key === 'vsi' || key === 'map') {
      bins.add('hardInt', paint(blob(V(x + r * 0.86, y - r * 0.86, PANEL_Z - 0.009), 0.0085, 0.0085, 0.009, { seg: 10 }), 0x17181a, 0.5, 0.2));
    }
  }
  // Attitude indicator's fixed aeroplane symbol and the heading lubber line.
  const [ax, ay, ar] = GAUGES.ai;
  const z = FACE_Z - 0.011;
  for (const s of [-1, 1]) {
    bins.add('hardInt', paint(tube([V(ax + s * ar * 0.62, ay, z), V(ax + s * ar * 0.24, ay, z), V(ax + s * ar * 0.14, ay - ar * 0.13, z)], 0.0022, { radial: 5, segments: 8 }), 0xf09a18, 0.45, 0));
  }
  bins.add('hardInt', paint(blob(V(ax, ay, z), 0.0036, 0.0036, 0.003, { seg: 8 }), 0xf09a18, 0.45, 0));
  const [hx, hy, hr] = GAUGES.hi;
  bins.add('hardInt', paint(tube([V(hx, hy + hr * 0.98, z), V(hx, hy + hr * 0.62, z)], 0.0022, { radial: 5 }), 0xf09a18, 0.45, 0));
  for (const dy of [-0.06, 0.32]) {
    bins.add('hardInt', paint(tube([V(hx - hr * 0.2, hy + hr * dy, z), V(hx + hr * 0.2, hy + hr * dy, z)], 0.0018, { radial: 4 }), 0xf09a18, 0.45, 0));
  }

  // Switches, pulls and radio knobs stand proud of the painted legends.
  const out = V(0, 0, -1);
  for (let i = 0; i < 7; i++) {
    const p = V(0.17 - i * 0.041, -0.288, PANEL_Z);
    bins.add('hardInt', paint(lathe([[0.009, 0], [0.009, 0.006], [0.009, 0.006], [0.005, 0.009], [0.001, 0.009]], 12, p, out), 0xb6b8b4, 0.28, 0.95));
    const up = i === 1 || i === 5 ? -1 : 1;
    bins.add('hardInt', paint(tube([p.clone().add(V(0, 0, -0.006)), p.clone().add(V(0, up * 0.012, -0.027))], (t) => 0.0028 + 0.0016 * t, { radial: 8 }), i === 0 ? 0xa31b12 : 0xd5d6d2, 0.3, i === 0 ? 0 : 0.9));
  }
  const pulls = [0x151617, 0xb9bbb6, 0x151617, 0xa31b12];
  for (let i = 0; i < 4; i++) {
    const p = V(0.5 - i * 0.092, -0.284, PANEL_Z);
    bins.add('hardInt', paint(lathe([[0.007, 0], [0.006, 0.022], [0.0125, 0.024], [0.015, 0.03], [0.0145, 0.04], [0.009, 0.043], [0.001, 0.043]], 16, p, out), pulls[i], 0.35, i === 1 ? 0.9 : 0.1));
  }
  for (const [y0] of [[-0.176], [-0.230], [-0.271]]) {
    for (const x of [-0.164, -0.287]) {
      bins.add('hardInt', paint(lathe([[0.0095, 0], [0.0095, 0.016], [0.0095, 0.016], [0.007, 0.019], [0.001, 0.019]], 14, V(x, y0, PANEL_Z), out), 0x1c1d1f, 0.4, 0.3));
    }
  }
  // Frame round the radio stack.
  const frame = [V(-0.128, -0.022, PANEL_Z - 0.004), V(-0.322, -0.022, PANEL_Z - 0.004), V(-0.322, -0.286, PANEL_Z - 0.004), V(-0.128, -0.286, PANEL_Z - 0.004)];
  for (let i = 0; i < 4; i++) bins.add('hardInt', paint(tube([frame[i], frame[(i + 1) % 4]], 0.0045, { radial: 6 }), 0x35383a, 0.4, 0.7));
}

function buildControls(bins, moving) {
  moving.add('yoke', ...yokeParts(YOKE_PIVOT));
  // The empty seat's yoke sits low and outboard, clear of the radios and the placards as seen from the left seat.
  bins.add('hardInt', ...yokeParts(V(-0.37, YOKE_PIVOT.y - 0.15, YOKE_PIVOT.z), { stowed: true }));

  // Throttle quadrant on its pedestal between the seats.
  const box = new RoundedBoxGeometry(0.19, 0.085, 0.17, 3, 0.022);
  bins.add('hardInt', paint(place(box, { pos: V(0.03, -0.345, 1.075), rot: V(-0.22, 0, 0) }), 0x24272a, 0.45, 0.4));
  bins.add('softInt', paint(place(new RoundedBoxGeometry(0.17, 0.56, 0.17, 3, 0.02), { pos: V(0.03, -0.66, 1.17) }), 0x34362f, 0.8));
  const levers = [[0.085, 0x0e0f10, 0.03, 0.06], [0.03, 0x17427e, 0.023, -0.1], [-0.025, 0xa01a12, 0.022, -0.2]];
  for (const [x, colour, r, tilt] of levers) {
    const foot = V(x, -0.318, 1.082), tip = V(x, -0.197 + tilt * 0.04, 0.985 + tilt * 0.12);
    bins.add('hardInt', paint(tube([foot, foot.clone().lerp(tip, 0.5).add(V(0, 0.012, 0)), tip], 0.0065, { radial: 8, segments: 10 }), 0xb6b8b5, 0.28, 0.95));
    bins.add('hardInt', paint(blob(tip, r, r * 0.86, r * 0.86, { seg: 18, power: r > 0.025 ? 2 : 2.6 }), colour, 0.28, 0.05));
    bins.add('hardInt', paint(tube([V(x, -0.303, 1.12), V(x, -0.296, 1.03)], 0.0042, { radial: 6 }), 0x040404, 0.9, 0));
  }
  // Rudder pedals in the shadow of the footwell.
  for (const x of [0.46, 0.23, -0.23, -0.46]) {
    bins.add('hardInt', paint(place(new RoundedBoxGeometry(0.1, 0.13, 0.025, 2, 0.01), { pos: V(x, -0.8, 1.24), rot: V(0.35, 0, 0) }), 0x3a3d40, 0.55, 0.7));
  }
}

function buildSeats(bins) {
  const leather = 0x4a2c1b, piping = 0x24150d;
  for (const sx of [0.34, -0.34]) {
    const back = cushion(0.205, 0.255, 0.045, { puff: 0.02, channels: 3, seg: 30, rows: 14 });
    place(back, { rot: V(-0.17, 0, 0), pos: V(sx, -0.315, -0.025) });
    bins.add('softInt', paint(back, leather, 0.56));
    const seat = cushion(0.205, 0.215, 0.05, { puff: 0.018, channels: 3, seg: 28, rows: 12 });
    place(seat, { rot: V(-Math.PI / 2, 0, 0), pos: V(sx, -0.585, 0.19) });
    bins.add('softInt', paint(seat, leather, 0.58));
    const rim = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2 / 4.2);
      const p = V(f(Math.cos(a)) * 0.2, f(Math.sin(a)) * 0.248, 0.034);
      p.applyEuler(new THREE.Euler(-0.17, 0, 0)).add(V(sx, -0.315, -0.025));
      rim.push(p);
    }
    bins.add('softInt', paint(tube(rim, 0.0075, { radial: 5, closed: true, segments: 40 }), piping, 0.5));
    for (const dx of [-0.17, 0.17]) {
      bins.add('hardInt', paint(tube([V(sx + dx, -0.93, -0.02), V(sx + dx, -0.66, 0.02), V(sx + dx, -0.62, 0.34), V(sx + dx, -0.93, 0.38)], 0.014, { radial: 7, segments: 18 }), 0x4d5154, 0.4, 0.85));
    }
  }
  // A folded chart and gloves left on the right seat, a thermos wedged between the seats.
  bins.add('softInt', paint(place(new RoundedBoxGeometry(0.22, 0.012, 0.29, 2, 0.004), { pos: V(-0.36, -0.512, 0.23), rot: V(0, 0.35, 0.02) }), (p) => (Math.sin(p.x * 70) * Math.sin(p.z * 55) > 0.35 ? 0x8fa58c : 0xd3caa9), 0.82));
  bins.add('hardInt', paint(lathe([[0.001, 0], [0.043, 0.004], [0.045, 0.02], [0.045, 0.2], [0.045, 0.2], [0.036, 0.22]], 22, V(-0.095, -0.73, 0.43)), 0x2c4636, 0.34, 0.55));
  bins.add('hardInt', paint(lathe([[0.037, 0], [0.038, 0.062], [0.032, 0.07], [0.001, 0.07]], 22, V(-0.095, -0.51, 0.43)), 0xb7babc, 0.26, 0.95));

  // Rear bench and the load, glimpsed through the cabin windows.
  const rearBack = cushion(0.56, 0.25, 0.06, { power: 5, puff: 0.02, channels: 5, seg: 26, rows: 10 });
  bins.add('softInt', paint(place(rearBack, { rot: V(-0.12, 0, 0), pos: V(0, -0.4, -1.47) }), leather, 0.6));
  const rearSeat = cushion(0.56, 0.06, 0.19, { power: 5, puff: 0, seg: 20, rows: 10 });
  bins.add('softInt', paint(place(rearSeat, { pos: V(0, -0.66, -1.28) }), leather, 0.6));
  const duffel = blob(V(-0.22, -0.5, -1.25), 0.27, 0.13, 0.17, { seg: 22, power: 2.8 });
  bins.add('softInt', paint(duffel, 0x6d6a44, 0.88));
  bins.add('softInt', paint(tube([V(-0.4, -0.4, -1.25), V(-0.22, -0.33, -1.24), V(-0.05, -0.4, -1.25)], 0.014, { radial: 6, segments: 14 }), 0x2f2a1c, 0.8));
  for (let k = 0; k < 4; k++) {
    bins.add('softInt', paint(tube(span(0, Math.PI * 2, 14).slice(0, -1).map((a) => V(0.27 + Math.cos(a) * (0.12 - k * 0.012), -0.58 + k * 0.02, -1.24 + Math.sin(a) * (0.12 - k * 0.012))), 0.013, { radial: 4, closed: true, segments: 18 }), 0xb49a6a, 0.9));
  }
  bins.add('hardInt', paint(place(new RoundedBoxGeometry(0.2, 0.28, 0.13, 3, 0.03), { pos: V(0.42, -0.78, -0.65), rot: V(0, 0.2, 0) }), 0x9a1d12, 0.42, 0.2));
  bins.add('softInt', paint(blob(V(-0.45, -0.77, -0.5), 0.15, 0.13, 0.2, { seg: 18, power: 3 }), 0x3d5040, 0.85));
}
