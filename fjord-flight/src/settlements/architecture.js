// Norwegian wooden buildings, built to real proportions: openings cut through clapboard walls with casings and
// reveals, corner boards, roofs with eave and gable overhangs, white bargeboards, stone footings, chimneys,
// porches, cross gables and lean-tos; boathouses on piles, a log stabbur on stone feet, and the white church.
import { shade, v3, wallFrame, wallWithOpenings, slab } from './builder.js';
import { K } from './materials.js';
import { tuft } from './props.js';

export const PAL = {
  white: 0xdcd9d0, trim: 0xe2dfd5, cream: 0xd8cdb0,
  falu: 0x8a2c20, faluDark: 0x6e2419, ochre: 0xc08c3c, butter: 0xd3b56b, blue: 0x8598a2, sage: 0x8f9c85,
  tar: 0x3b2b20, silvered: 0x7d766c, oldWood: 0x6b5a46,
  slate: 0x474c53, slateDark: 0x34383e, slateWarm: 0x55504b, tile: 0x7f4330, tileOld: 0x754a33, tileDark: 0x553227,
  turf: 0x646e2e, metalDark: 0x2e3135, metalRed: 0x5c2c24,
  stone: 0x78746c, stoneDark: 0x57544e, brick: 0x8a4632, plaster: 0xcfc9bd, soot: 0x2b2a29,
  doorGreen: 0x2f4536, doorBlue: 0x2c4256, doorRed: 0x7c2c20, doorWhite: 0xd9d5ca, sash: 0xdedbd1, sashDark: 0x263028,
};

const CASING_OUT = 0.045;   // casings stand proud of the wall
const GLASS_IN = -0.035;    // glass sits behind it

const rad = (d) => (d * Math.PI) / 180;

// ------------------------------------------------------------------------------------------ openings

export const holeFor = (s) => {
  const c = s.casing ?? 0.1;
  const top = s.gothic ? s.spring + s.rise : s.h;
  return { u0: s.u - c, u1: s.u + s.w + c, v0: s.v - c, v1: s.v + top + c };
};

function glassPane(ctx, frame, pts, bounds, s) {
  const [l, b, w, h] = bounds;
  ctx.g.set('aPane', w, h, s.cols ?? 2, s.rows ?? 3);
  const glassSeed = ctx.rng.next();
  ctx.g.set('aLit', s.lit ?? 0, s.plain ? -glassSeed - 0.001 : glassSeed);
  ctx.g.poly(pts.map(([u, v]) => frame.P(u, v, GLASS_IN)), {
    color: s.mullion ?? PAL.sash, facing: frame.N, uv: pts.map(([u, v]) => [(u - l) / w, (v - b) / h]),
  });
}

/** Casing ring + outer sides + reveals around an opening whose clear shape is `inner` (counter-clockwise). */
function casingRing(ctx, frame, hole, frontQuads, inner, trim) {
  const b = ctx.b, P = frame.P, N = frame.N, U = frame.U;
  const o = { color: trim, kind: K.PAINT };
  const D = CASING_OUT;
  for (const q of frontQuads) b.poly(q.map(([u, v]) => P(u, v, D)), { ...o, facing: N });
  const { u0, u1, v0, v1 } = hole;
  b.quad(P(u0, v0, 0), P(u1, v0, 0), P(u1, v0, D), P(u0, v0, D), { ...o, facing: [0, -1, 0] });
  b.quad(P(u0, v1, 0), P(u1, v1, 0), P(u1, v1, D), P(u0, v1, D), { ...o, facing: [0, 1, 0] });
  b.quad(P(u0, v0, 0), P(u0, v0, D), P(u0, v1, D), P(u0, v1, 0), { ...o, facing: U.clone().negate() });
  b.quad(P(u1, v0, 0), P(u1, v0, D), P(u1, v1, D), P(u1, v1, 0), { ...o, facing: U });
  const cu = inner.reduce((s, p) => s + p[0], 0) / inner.length;
  const cv = inner.reduce((s, p) => s + p[1], 0) / inner.length;
  for (let i = 0; i < inner.length; i++) {
    const [au, av] = inner[i], [bu, bv] = inner[(i + 1) % inner.length];
    const inward = v3(U.x * (cu - (au + bu) / 2), cv - (av + bv) / 2, U.z * (cu - (au + bu) / 2));
    b.quad(P(au, av, D), P(bu, bv, D), P(bu, bv, GLASS_IN - 0.005), P(au, av, GLASS_IN - 0.005), { ...o, facing: inward });
  }
}

export function emitWindow(ctx, frame, s) {
  if (s.gothic) return emitGothic(ctx, frame, s);
  const hole = holeFor(s);
  const { u0, u1, v0, v1 } = hole;
  const l = s.u, r = s.u + s.w, b = s.v, t = s.v + s.h;
  const trim = s.trim ?? PAL.trim;
  casingRing(ctx, frame, hole, [
    [[u0, v0], [u1, v0], [r, b], [l, b]],
    [[u1, v0], [u1, v1], [r, t], [r, b]],
    [[u1, v1], [u0, v1], [l, t], [r, t]],
    [[u0, v1], [u0, v0], [l, b], [l, t]],
  ], [[l, b], [r, b], [r, t], [l, t]], trim);
  glassPane(ctx, frame, [[l, b], [r, b], [r, t], [l, t]], [l, b, s.w, s.h], s);
  const o = { color: trim, kind: K.PAINT };
  if (s.sill !== false) ctx.b.beam(frame.P(u0 - 0.04, v0 + 0.01, 0.07), frame.P(u1 + 0.04, v0 + 0.01, 0.07), 0.12, 0.055, o);
  if (s.lintel) ctx.b.beam(frame.P(u0 - 0.07, v1 + 0.045, 0.072), frame.P(u1 + 0.07, v1 + 0.045, 0.072), 0.13, 0.085, o);
}

/** Pointed church window (or, with `shutter`, a boarded belfry opening) under a little gabled hood. */
export function emitGothic(ctx, frame, s) {
  const hole = holeFor(s);
  const { u0, u1, v0, v1 } = hole;
  const l = s.u, r = s.u + s.w, b = s.v, sp = s.v + s.spring, a = s.v + s.spring + s.rise, m = s.u + s.w / 2;
  const trim = s.trim ?? PAL.trim;
  casingRing(ctx, frame, hole, [
    [[u0, v0], [u1, v0], [r, b], [l, b]],
    [[u1, v0], [u1, v1], [r, sp], [r, b]],
    [[u0, v1], [u0, v0], [l, b], [l, sp]],
    [[u1, v1], [m, v1], [m, a], [r, sp]],
    [[m, v1], [u0, v1], [l, sp], [m, a]],
  ], [[l, b], [r, b], [r, sp], [m, a], [l, sp]], trim);
  const shape = [[l, b], [r, b], [r, sp], [m, a], [l, sp]];
  if (s.shutter !== undefined) {
    ctx.b.poly(shape.map(([u, v]) => frame.P(u, v, GLASS_IN)), { color: s.shutter, kind: K.BOARD, facing: frame.N, uv: shape });
    ctx.b.beam(frame.P(l, b + s.spring * 0.5, GLASS_IN + 0.02), frame.P(r, b + s.spring * 0.5, GLASS_IN + 0.02), 0.03, 0.07, { color: shade(s.shutter, 0.75), kind: K.PAINT });
  } else {
    glassPane(ctx, frame, shape, [l, b, s.w, a - b], s);
  }
  const o = { color: trim, kind: K.PAINT };
  const foot = v1 - s.rise * 0.72;
  ctx.b.beam(frame.P(u0 - 0.07, foot, 0.08), frame.P(m, v1 + 0.2, 0.08), 0.11, 0.09, o, frame.N.clone().cross(v3(0, 1, 0)));
  ctx.b.beam(frame.P(m, v1 + 0.2, 0.082), frame.P(u1 + 0.07, foot, 0.082), 0.11, 0.09, o, frame.N.clone().cross(v3(0, 1, 0)));
  ctx.b.beam(frame.P(u0 - 0.04, v0 + 0.01, 0.07), frame.P(u1 + 0.04, v0 + 0.01, 0.07), 0.12, 0.06, o);
}

const doorHole = (d) => ({ u0: d.u - 0.12, u1: d.u + d.w + 0.12, v0: -0.01, v1: d.h + 0.14 });

function emitDoor(ctx, frame, d) {
  const b = ctx.b, P = frame.P, N = frame.N;
  const hole = doorHole(d);
  const { u0, u1, v1 } = hole;
  const l = d.u, r = d.u + d.w, t = d.h;
  casingRing(ctx, frame, { u0, u1, v0: 0, v1 }, [
    [[u1, 0], [u1, v1], [r, t], [r, 0]],
    [[u1, v1], [u0, v1], [l, t], [r, t]],
    [[u0, v1], [u0, 0], [l, 0], [l, t]],
  ], [[l, 0], [r, 0], [r, t], [l, t]], d.trim ?? PAL.trim);
  b.quad(P(l, 0, GLASS_IN), P(r, 0, GLASS_IN), P(r, t, GLASS_IN), P(l, t, GLASS_IN), { color: d.color, kind: d.kind ?? K.BOARD, facing: N, uv: [[0, 0], [d.w, 0], [d.w, t], [0, t]] });
  if (d.double) {
    const mid = (l + r) / 2;
    b.beam(P(mid, 0, GLASS_IN + 0.012), P(mid, t, GLASS_IN + 0.012), 0.02, 0.045, { color: shade(d.color, 0.55), kind: K.PAINT }, N);
    for (const [from, to] of [[l, mid], [mid, r]]) {
      for (const hy of [0.18, 0.98, t - 0.2]) b.beam(P(from + 0.07, hy, GLASS_IN + 0.012), P(to - 0.07, hy, GLASS_IN + 0.012), 0.025, 0.09, { color: shade(d.color, 1.25), kind: K.PAINT });
    }
  } else {
    ctx.g.set('aPane', 0.42, 0.42, 2, 2);
    ctx.g.set('aLit', d.lit ?? 0, ctx.rng.next());
    const gl = l + d.w / 2 - 0.21, gb = t - 0.66;
    ctx.g.quad(P(gl, gb, GLASS_IN + 0.018), P(gl + 0.42, gb, GLASS_IN + 0.018), P(gl + 0.42, gb + 0.42, GLASS_IN + 0.018), P(gl, gb + 0.42, GLASS_IN + 0.018),
      { color: d.trim ?? PAL.trim, facing: N, uv: [[0, 0], [1, 0], [1, 1], [0, 1]] });
  }
  b.beam(P(r - 0.13, 1.02, GLASS_IN + 0.04), P(r - 0.07, 1.02, GLASS_IN + 0.04), 0.05, 0.05, { color: PAL.soot, kind: K.PAINT });
}

// ------------------------------------------------------------------------------------------ roofs

/**
 * Gable roof, ridge along local X, over walls at x0..x1 and z = ±D/2 whose tops are at `top` (y).
 * gaps: [{side, xa, xb, zStop}] leave room for a cross gable.
 */
export function gableRoof(ctx, o) {
  const { x0, x1, D, top, pitch, oe = 0.42, og0 = 0.32, og1 = 0.32, th = 0.13, kind, color, trim = PAL.trim, seed = 0, gaps = [] } = o;
  const b = ctx.b;
  const tp = Math.tan(rad(pitch)), cp = Math.cos(rad(pitch)), sp = Math.sin(rad(pitch));
  const tv = th / cp;
  const under = (za) => top + (D / 2 - za) * tp;
  const X0 = x0 - og0, X1 = x1 + og1;
  const zE = D / 2 + oe;
  const side = { color: trim, kind: K.PAINT };
  for (const s of [1, -1]) {
    const cuts = gaps.filter((c) => c.side === s);
    const spans = [];
    let from = X0;
    for (const c of cuts) {
      spans.push({ a: from, b: c.xa, zo: zE, endA: from !== X0, endB: true });
      spans.push({ a: c.xa, b: c.xb, zo: c.zStop, endA: false, endB: false, inner: true });
      from = c.xb;
    }
    spans.push({ a: from, b: X1, zo: zE, endA: from !== X0, endB: false });
    for (const sp0 of spans) {
      if (sp0.b - sp0.a < 0.02) continue;
      const zo = sp0.zo;
      const T = [[sp0.a, under(zo) + tv, s * zo], [sp0.b, under(zo) + tv, s * zo], [sp0.b, under(0) + tv, 0], [sp0.a, under(0) + tv, 0]];
      const vE = (zE - zo) / cp, vR = zE / cp;
      b.poly(T, { color, kind, seed, facing: [0, cp, s * sp], uv: [[sp0.a, vE], [sp0.b, vE], [sp0.b, vR], [sp0.a, vR]] });
      b.poly(T.map(([x, y, z]) => [x, y - tv, z]), { color: o.soffit ?? shade(trim, 0.8), kind: K.BOARD, seed, facing: [0, -cp, -s * sp] });
      if (!sp0.inner) {
        b.poly([[sp0.a, under(zo), s * zo], [sp0.b, under(zo), s * zo], [sp0.b, under(zo) + tv, s * zo], [sp0.a, under(zo) + tv, s * zo]], { ...side, facing: [0, 0, s] });
      }
      for (const [on, x, fx] of [[sp0.endA, sp0.a, -1], [sp0.endB, sp0.b, 1]]) {
        if (on) b.poly([[x, under(zo), s * zo], [x, under(zo) + tv, s * zo], [x, under(0) + tv, 0], [x, under(0), 0]], { ...side, facing: [fx, 0, 0] });
      }
    }
    // bargeboards (vindski) along the gable edges
    for (const [on, X, fx] of [[og0 > 0, X0, -1], [og1 > 0, X1, 1]]) {
      if (!on) continue;
      const x = X + fx * 0.018;
      const drop = tv * 0.5;
      b.beam([x, under(zE + 0.05) + drop, s * (zE + 0.05)], [x, under(0) + drop, 0], 0.06, o.barge ?? Math.max(0.2, th + 0.09), side, [0, cp, s * sp]);
    }
    if (kind === K.TURF) {
      // the peeled log that holds the turf at the eave
      b.beam([X0, under(zE) + tv * 0.85, s * (zE + 0.04)], [X1, under(zE) + tv * 0.85, s * (zE + 0.04)], 0.13, 0.13, { color: PAL.silvered, kind: K.WOOD });
    }
  }
  if (kind === K.TURF) {
    // grass grows on the turf: the cards take the building's frame, then the card builder gets its own back
    const was = ctx.f.matrix.clone();
    ctx.f.matrix.copy(b.matrix);
    ctx.f.normalMatrix.getNormalMatrix(ctx.f.matrix);
    const count = Math.round((X1 - X0) * zE * 2.3);
    for (let i = 0; i < count; i++) {
      const x = ctx.rng.range(X0 + 0.2, X1 - 0.2), z = ctx.rng.range(-zE + 0.15, zE - 0.15);
      // longest along the ridge and the eaves, where nobody's scythe reaches
      const edge = Math.abs(z) > zE - 0.5 || Math.abs(z) < 0.3 ? 1.35 : 1;
      tuft(ctx.f, x, under(Math.abs(z)) + tv - 0.07, z, ctx.rng.range(0.26, 0.54) * edge, ctx.rng, ctx.rng.chance(0.3) ? [1.5, 1.25, 0.62] : [0.98, 1.05, 0.7]);
    }
    ctx.f.matrix.copy(was);
    ctx.f.normalMatrix.getNormalMatrix(was);
  }
  b.beam([X0 - 0.04, under(0) + tv + 0.015, 0], [X1 + 0.04, under(0) + tv + 0.015, 0], 0.26, 0.1, { color: o.ridge ?? shade(color, 0.72), kind: kind === K.TURF ? K.TURF : K.PAINT });
  return { ridgeY: under(0) + tv, tp, tv };
}

export function chimney(ctx, x, z, baseY, topY, { color = PAL.brick, kind = K.BRICK, size = 0.56, smoke = false } = {}) {
  const b = ctx.b, h = size / 2;
  b.box(x - h, baseY, z - h, x + h, topY, z + h, { color, kind }, 'B');
  b.box(x - h - 0.09, topY, z - h - 0.09, x + h + 0.09, topY + 0.1, z + h + 0.09, { color: PAL.stoneDark, kind: K.PAINT });
  b.cylinder([x, topY + 0.1, z], [x, topY + 0.34, z], 0.13, 0.11, 7, { color: PAL.soot, kind: K.PAINT });
  if (smoke) ctx.smoke.push(b.toRoot([x, topY + 0.45, z]));
}

/** Corner boards where two walls meet (the walls themselves stop where these begin). */
function cornerBoards(ctx, x0, x1, z0, z1, y0, y1, cw, color) {
  const o = { color, kind: K.PAINT };
  for (const [x, sx] of [[x0, -1], [x1, 1]]) {
    for (const [z, sz] of [[z0, -1], [z1, 1]]) {
      const xa = sx > 0 ? x - cw : x - 0.028, xb = sx > 0 ? x + 0.028 : x + cw;
      const za = sz > 0 ? z - cw : z - 0.028, zb = sz > 0 ? z + 0.028 : z + cw;
      ctx.b.box(xa, y0, za, xb, y1, zb, o, 'BT');
    }
  }
}

/**
 * The four walls of a rectangle centred on the origin (long axis X). `plan` gives openings per face:
 * front (+z), back (-z), east (+x gable), west (-x gable). skip lists faces that are hidden.
 */
function walls(ctx, { L, D, floorY, eave, tp, color, kind, seed, trim, cw = 0.13, plan = {}, skip = [], gable = true, cornerTrim = true }) {
  const faces = {
    front: { frame: wallFrame([-L / 2, floorY, D / 2], [1, 0, 0], [0, 0, 1]), W: L, gable: false },
    back: { frame: wallFrame([L / 2, floorY, -D / 2], [-1, 0, 0], [0, 0, -1]), W: L, gable: false },
    east: { frame: wallFrame([L / 2, floorY, D / 2], [0, 0, -1], [1, 0, 0]), W: D, gable },
    west: { frame: wallFrame([-L / 2, floorY, -D / 2], [0, 0, 1], [-1, 0, 0]), W: D, gable },
  };
  for (const [name, f] of Object.entries(faces)) {
    if (skip.includes(name)) continue;
    const list = plan[name] ?? [];
    const holes = list.map((s) => (s.door ? doorHole(s) : holeFor(s)));
    const top = f.gable ? (u) => eave + (D / 2 - Math.abs(u - D / 2)) * tp : () => eave;
    wallWithOpenings(ctx.b, f.frame, { u0: cw, u1: f.W - cw, top, breaks: f.gable ? [D / 2] : [], holes, color, kind, seed });
    if (f.gable) {
      for (const [a, c] of [[0, cw], [f.W - cw, f.W]]) {
        const peak = a === 0 ? c : a;
        ctx.b.tri(f.frame.P(a, eave), f.frame.P(c, eave), f.frame.P(peak, eave + cw * tp), { color, kind: K.PAINT, facing: f.frame.N });
      }
    }
    for (const s of list) (s.door ? emitDoor : emitWindow)(ctx, f.frame, s);
  }
  if (cornerTrim) cornerBoards(ctx, -L / 2, L / 2, -D / 2, D / 2, floorY - 0.03, floorY + eave, cw, trim);
  return faces;
}

export function footing(ctx, L, D, floorY, baseY, color = PAL.stone, inset = 0.05) {
  ctx.b.box(-L / 2 + inset, baseY, -D / 2 + inset, L / 2 - inset, floorY + 0.01, D / 2 - inset, { color, kind: K.STONE }, 'BT');
}

/** A little gabled hood on brackets or posts over a door. */
function porchRoof(ctx, frame, uc, y, { width = 1.9, depth = 1.15, rise = 0.46, roof, kind, trim, posts = false, floorY }) {
  const b = ctx.b;
  const hw = width / 2;
  for (const s of [-1, 1]) {
    slab(b, [frame.P(uc + s * hw, y, 0), frame.P(uc + s * hw, y, depth), frame.P(uc, y + rise, depth), frame.P(uc, y + rise, 0)], 0.09, { color: roof, kind }, { color: trim, kind: K.PAINT });
    b.beam(frame.P(uc + s * (hw + 0.03), y - 0.03, depth + 0.02), frame.P(uc, y + rise - 0.03, depth + 0.02), 0.05, 0.14, { color: trim, kind: K.PAINT }, frame.N.clone().cross(v3(0, 1, 0)));
    const px = uc + s * (hw - 0.14);
    if (posts) b.beam(frame.P(px, -0.2, depth - 0.1), frame.P(px, y, depth - 0.1), 0.1, 0.1, { color: trim, kind: K.PAINT }, frame.N);
    else b.beam(frame.P(px, y - 0.62, 0.05), frame.P(px, y - 0.03, depth - 0.18), 0.07, 0.07, { color: trim, kind: K.PAINT });
  }
  b.tri(frame.P(uc - hw, y, depth - 0.05), frame.P(uc + hw, y, depth - 0.05), frame.P(uc, y + rise, depth - 0.05), { color: trim, kind: K.BOARD, facing: frame.N });
}

/** Steps from the ground up to a door. */
function steps(ctx, frame, uc, width, floorY, groundDrop) {
  const n = Math.max(1, Math.min(5, Math.round(groundDrop / 0.19)));
  for (let i = 0; i < n; i++) {
    const y = -0.06 - i * (groundDrop / n);
    const w = width + i * 0.12;
    ctx.b.beam(frame.P(uc - w / 2, y - 0.13, 0.28 + i * 0.28), frame.P(uc + w / 2, y - 0.13, 0.28 + i * 0.28), 0.34, 0.24, { color: PAL.stone, kind: K.STONE });
  }
}

function verandah(ctx, L, D, floorY, baseY, trim, doorX) {
  const b = ctx.b;
  const z0 = D / 2 + 0.02, z1 = D / 2 + 1.75, x0 = -L / 2 + 0.15, x1 = L / 2 - 0.15, y = floorY - 0.07;
  b.box(x0, y - 0.18, z0, x1, y, z1, { color: PAL.silvered, kind: K.WOOD }, 'K');
  for (let x = x0 + 0.1; x <= x1; x += (x1 - x0 - 0.2) / 4) b.beam([x, baseY, z1 - 0.1], [x, y - 0.15, z1 - 0.1], 0.14, 0.14, { color: PAL.oldWood, kind: K.WOOD }, [0, 0, 1], false);
  const o = { color: trim, kind: K.PAINT };
  const run = (a, c) => {
    if (c - a < 0.3) return;
    b.beam([a, y + 0.95, z1 - 0.07], [c, y + 0.95, z1 - 0.07], 0.1, 0.07, o);
    const n = Math.round((c - a) / 0.21);
    for (let i = 0; i <= n; i++) {
      const x = a + ((c - a) * i) / n;
      b.box(x - 0.025, y, z1 - 0.095, x + 0.025, y + 0.93, z1 - 0.045, o, 'BT');
    }
  };
  run(x0 + 0.05, doorX - 0.75);
  run(doorX + 0.75, x1 - 0.05);
}

// ------------------------------------------------------------------------------------------ houses

/**
 * A timber house. s: {x, z, yaw, floorY, baseY, L, D, eave, pitch, wall, wallKind, trim, sash, roof, roofKind,
 * lit (share of lit windows), ark, porch ('hood'|'posts'|null), lean (-1|0|1), verandah, chimneys, smoke,
 * doorColor, lintels, doorBay, back}
 */
export function house(ctx, s) {
  const rng = ctx.rng;
  const b = ctx.b;
  const { L, D, eave, pitch, floorY, baseY } = s;
  const tp = Math.tan(rad(pitch));
  const seed = rng.range(0, 40);
  const trim = s.trim ?? PAL.trim;
  const sash = s.sash ?? PAL.sash;
  const litShare = s.lit ?? 0.45;
  const lit = (bias = 1) => (rng.chance(litShare * bias) ? rng.range(0.4, 1.0) : 0);
  const twoStorey = eave >= 4.55;
  const win = (u, v, w, h, extra = {}) => ({ u: u - w / 2, v, w, h, cols: 2, rows: h > 1.0 ? 3 : 2, trim, mullion: sash, lit: lit(), lintel: s.lintels, ...extra });

  b.push(s.x, 0, s.z, s.yaw);
  ctx.g.push(s.x, 0, s.z, s.yaw);

  const margin = 0.42;
  const bays = Math.max(2, Math.floor((L - 2 * margin) / 2.15));
  const bayW = (L - 2 * margin) / bays;
  const bayU = (i) => margin + (i + 0.5) * bayW;
  const doorBay = s.doorBay ?? (bays >= 3 ? Math.floor(bays / 2) - (bays % 2 === 0 && rng.chance(0.5) ? 1 : 0) : rng.int(0, bays - 1));
  const gW = Math.min(1.02, bayW - 0.42);

  const plan = { front: [], back: [], east: [], west: [] };
  const doorColor = s.doorColor ?? rng.pick([PAL.doorGreen, PAL.doorBlue, PAL.doorRed, PAL.doorWhite, PAL.tar]);
  for (let i = 0; i < bays; i++) {
    if (i === doorBay) plan.front.push({ door: true, u: bayU(i) - 0.52, w: 1.04, h: 2.1, color: doorColor, trim, lit: lit(1.2) });
    else plan.front.push(win(bayU(i), 0.86, gW, 1.3));
    plan.back.push(win(bayU(i), 0.86, gW, 1.25, { lit: lit(0.6) }));
    if (twoStorey) {
      plan.back.push(win(bayU(i), eave - 1.62, gW, 1.12, { lit: lit(0.4) }));
      if (!(s.ark && i === doorBay)) plan.front.push(win(bayU(i), eave - 1.62, gW, 1.15, { lit: lit(0.65) }));
    }
  }
  for (const face of ['east', 'west']) {
    if (s.lean && ((s.lean > 0) === (face === 'east'))) {
      // the lean-to covers the ground floor on this side
    } else {
      for (const u of [D * 0.29, D * 0.71]) plan[face].push(win(u, 0.86, 0.96, 1.28));
    }
    if (twoStorey) for (const u of [D * 0.3, D * 0.7]) plan[face].push(win(u, eave - 1.62, 0.92, 1.12, { lit: lit(0.6) }));
    const room = (D / 2 - 0.55) * tp;
    if (room > 1.55) plan[face].push(win(D / 2, eave + 0.22, 0.88, 0.92, { rows: 2, lit: lit(0.5) }));
    if (room > 3.4) plan[face].push(win(D / 2, eave + 1.75, 0.5, 0.5, { cols: 2, rows: 2, lit: 0, sill: false }));
  }

  walls(ctx, { L, D, floorY, eave, tp, color: s.wall, kind: s.wallKind, seed, trim, plan, cw: s.cornerWidth });
  footing(ctx, L, D, floorY, baseY);

  // a cross gable (ark) over the entrance
  const gaps = [];
  let ark = null;
  if (s.ark && L > 6.5) {
    const aw = Math.min(2.9, L * 0.34);
    const uc = bayU(doorBay);
    const mainRise = (D / 2) * tp;
    const lift = Math.min(1.15, mainRise - (aw / 2) * tp - 0.25);
    if (lift > 0.45) ark = { aw, xc: uc - L / 2, uc, eaveY: eave + lift };
  }
  const roofOpts = { x0: -L / 2, x1: L / 2, D, top: floorY + eave, pitch, kind: s.roofKind, color: s.roof, trim, seed, th: s.roofKind === K.TURF ? 0.28 : 0.13, oe: 0.46, og0: 0.34, og1: 0.34, barge: s.bargeDepth };
  const tv = roofOpts.th / Math.cos(rad(pitch));
  if (ark) gaps.push({ side: 1, xa: ark.xc - ark.aw / 2, xb: ark.xc + ark.aw / 2, zStop: D / 2 - (ark.eaveY - eave - tv) / tp });
  const { ridgeY } = gableRoof(ctx, { ...roofOpts, gaps });

  if (ark) {
    const { aw, xc, uc, eaveY } = ark;
    const frame = wallFrame([-L / 2, floorY, D / 2], [1, 0, 0], [0, 0, 1]);
    const lift = eaveY - eave;
    const wr = { u: uc - 0.5, v: eave + Math.max(0.12, lift - 0.9), w: 1.0, h: Math.min(1.08, lift + 0.12), cols: 2, rows: 3, trim, mullion: sash, lit: lit(0.8), lintel: s.lintels };
    const arkTop = (u) => eaveY + (aw / 2 - Math.abs(u - uc)) * tp;
    wallWithOpenings(b, frame, { u0: uc - aw / 2, u1: uc + aw / 2, base: eave, top: arkTop, breaks: [uc], holes: [holeFor(wr)], color: s.wall, kind: s.wallKind, seed });
    emitWindow(ctx, frame, wr);
    const zJoin = D / 2 - lift / tp;
    for (const sx of [-1, 1]) {
      const x = xc + (sx * aw) / 2;
      b.tri([x, floorY + eave, D / 2], [x, floorY + eaveY, D / 2], [x, floorY + eaveY, zJoin], { color: s.wall, kind: K.PAINT, facing: [sx, 0, 0] });
      b.beam([x, floorY + eave - 0.05, D / 2 - 0.05], [x, floorY + eaveY, D / 2 - 0.05], 0.15, 0.15, { color: trim, kind: K.PAINT }, [0, 0, 1], false);
      const hw = aw / 2 + 0.26;
      const yRidge = floorY + eaveY + (aw / 2) * tp + tv;
      const yEdge = yRidge - hw * tp;
      const zOf = (y) => D / 2 - (y - tv - floorY - eave) / tp;
      const zF = D / 2 + 0.32;
      slab(b, [[xc + sx * hw, yEdge, zF], [xc, yRidge, zF], [xc, yRidge, zOf(yRidge) - 0.05], [xc + sx * hw, yEdge, Math.min(zF, zOf(yEdge)) - 0.02]], 0.12, { color: s.roof, kind: s.roofKind, seed }, { color: trim, kind: K.PAINT });
      b.beam([xc + sx * (hw + 0.02), yEdge - 0.07, zF + 0.02], [xc, yRidge - 0.07, zF + 0.02], 0.05, 0.18, { color: trim, kind: K.PAINT }, [0, 1, 0]);
    }
    const yRidge = floorY + eaveY + (aw / 2) * tp + tv;
    b.beam([xc, yRidge + 0.02, D / 2 + 0.36], [xc, yRidge + 0.02, D / 2 - (yRidge - floorY - eave - tv) / tp], 0.2, 0.08, { color: shade(s.roof, 0.72), kind: K.PAINT });
  }

  // entrance
  const front = wallFrame([-L / 2, floorY, D / 2], [1, 0, 0], [0, 0, 1]);
  const doorU = bayU(doorBay);
  const drop = Math.max(0.15, floorY - (s.groundFront ?? floorY - 0.4));
  if (s.verandah) verandah(ctx, L, D, floorY, baseY, trim, doorU - L / 2);
  else steps(ctx, front, doorU, 1.5, floorY, drop);
  if (s.porch) porchRoof(ctx, front, doorU, 2.4, { roof: s.roof, kind: s.roofKind === K.TURF ? K.WOOD : s.roofKind, trim, posts: s.porch === 'posts', depth: s.porch === 'posts' ? 1.45 : 0.95, floorY });

  // chimneys
  const count = s.chimneys ?? 1;
  const spots = count === 2 ? [-L * 0.27, L * 0.27] : [L * rng.pick([-0.24, 0.2, 0.28])];
  spots.forEach((x, i) => {
    const white = rng.chance(0.35);
    chimney(ctx, x, -0.12, ridgeY - 0.75, ridgeY + rng.range(0.55, 0.85), { color: white ? PAL.plaster : PAL.brick, kind: white ? K.PAINT : K.BRICK, smoke: !!s.smoke && i === 0 });
  });

  // lean-to shed on one gable end
  if (s.lean) {
    const sx = s.lean, lw = 2.3, hi = Math.min(eave - 0.45, 2.95), lo = 2.1;
    const za = -D / 2 + 0.25, zb = D / 2 - 0.7;
    const xa = sx * (L / 2), xb = sx * (L / 2 + lw);
    const frontF = wallFrame([Math.min(xa, xb), floorY, zb], [1, 0, 0], [0, 0, 1]);
    const backF = wallFrame([Math.max(xa, xb), floorY, za], [-1, 0, 0], [0, 0, -1]);
    const topAt = (x) => hi + ((lo - hi) * Math.abs(x - xa)) / lw;
    wallWithOpenings(b, frontF, { u0: 0, u1: lw, top: (u) => topAt(Math.min(xa, xb) + u), holes: [], color: s.wall, kind: s.wallKind, seed });
    wallWithOpenings(b, backF, { u0: 0, u1: lw, top: (u) => topAt(Math.max(xa, xb) - u), holes: [], color: s.wall, kind: s.wallKind, seed });
    const endF = sx > 0 ? wallFrame([xb, floorY, zb], [0, 0, -1], [1, 0, 0]) : wallFrame([xb, floorY, za], [0, 0, 1], [-1, 0, 0]);
    const endW = zb - za;
    const lw1 = { u: endW * 0.5 - 0.45, v: 0.95, w: 0.9, h: 0.9, cols: 2, rows: 2, trim, mullion: sash, lit: lit(0.5) };
    wallWithOpenings(b, endF, { u0: 0, u1: endW, top: () => lo, holes: [holeFor(lw1)], color: s.wall, kind: s.wallKind, seed });
    emitWindow(ctx, endF, lw1);
    for (const z of [za, zb]) b.beam([xb, floorY - 0.02, z], [xb, floorY + lo, z], 0.14, 0.14, { color: trim, kind: K.PAINT }, [0, 0, 1], false);
    const xo = xb + sx * 0.28;
    slab(b, [[xa, floorY + hi + 0.13, za - 0.25], [xo, floorY + lo + 0.06, za - 0.25], [xo, floorY + lo + 0.06, zb + 0.25], [xa, floorY + hi + 0.13, zb + 0.25]], 0.11, { color: s.roof, kind: s.roofKind, seed }, { color: trim, kind: K.PAINT });
    b.box(Math.min(xa, xb) + 0.03, baseY, za + 0.05, Math.max(xa, xb) - 0.05, floorY + 0.01, zb - 0.05, { color: PAL.stone, kind: K.STONE }, 'BT');
  }

  ctx.g.pop();
  b.pop();
  return { ridgeY };
}

/** A barn: board walls, few small windows, wide double doors, vented gables. */
export function barn(ctx, s) {
  const b = ctx.b, rng = ctx.rng;
  const { L, D, eave, pitch, floorY, baseY } = s;
  const tp = Math.tan(rad(pitch));
  const seed = rng.range(0, 40);
  const trim = s.trim ?? PAL.trim;
  b.push(s.x, 0, s.z, s.yaw);
  ctx.g.push(s.x, 0, s.z, s.yaw);
  const small = (u, v) => ({ u: u - 0.38, v, w: 0.76, h: 0.62, cols: 3, rows: 2, trim, mullion: PAL.sash, lit: 0 });
  const doorColor = s.doorColor ?? shade(s.wall, 0.82);
  const plan = {
    front: [small(L * 0.2, 1.35), small(L * 0.8, 1.35)],
    back: [small(L * 0.3, 1.35), small(L * 0.7, 1.35)],
    east: [{ door: true, double: true, u: D / 2 - 1.3, w: 2.6, h: 2.45, color: doorColor, trim }, small(D / 2, eave + 0.45)],
    west: [small(D * 0.3, 1.3), small(D / 2, eave + 0.45)],
  };
  walls(ctx, { L, D, floorY, eave, tp, color: s.wall, kind: K.BOARD, seed, trim, plan, cw: s.cornerWidth });
  footing(ctx, L, D, floorY, baseY, PAL.stoneDark, 0.02);
  gableRoof(ctx, { x0: -L / 2, x1: L / 2, D, top: floorY + eave, pitch, kind: s.roofKind, color: s.roof, trim, seed, oe: 0.4, og0: 0.35, og1: 0.45, th: s.roofKind === K.TURF ? 0.26 : 0.12, barge: s.bargeDepth });
  // ramp up to the doors
  slab(b, [[L / 2 + 0.02, floorY, 1.5], [L / 2 + 2.0, floorY - 0.65, 1.5], [L / 2 + 2.0, floorY - 0.65, -1.5], [L / 2 + 0.02, floorY, -1.5]], 0.22, { color: PAL.silvered, kind: K.WOOD }, { color: PAL.oldWood, kind: K.WOOD });
  ctx.g.pop();
  b.pop();
}

/** A boathouse (naust): gable and double doors toward the water, standing on piles. */
export function boathouse(ctx, s) {
  const b = ctx.b, rng = ctx.rng;
  const { L, D, eave, pitch, floorY } = s;
  const tp = Math.tan(rad(pitch));
  const seed = rng.range(0, 40);
  const weathered = s.wall === PAL.silvered || s.wall === PAL.oldWood || s.wall === PAL.tar;
  const trim = s.trim ?? (weathered ? shade(s.wall, 1.18) : PAL.trim);
  // yaw 0 = doors toward +z; the building itself is authored with its ridge along x, doors at +x
  b.push(s.x, 0, s.z, s.yaw - Math.PI / 2);
  ctx.g.push(s.x, 0, s.z, s.yaw - Math.PI / 2);
  const small = (u) => ({ u: u - 0.4, v: 1.05, w: 0.8, h: 0.66, cols: 3, rows: 2, trim, mullion: weathered ? PAL.silvered : PAL.sash, lit: rng.chance(0.18) ? rng.range(0.4, 0.8) : 0, sill: false });
  const doorW = Math.min(2.7, D - 1.3);
  const plan = {
    front: [small(L * 0.45)], back: [small(L * 0.55)],
    east: [{ door: true, double: true, u: D / 2 - doorW / 2, w: doorW, h: 2.0, color: s.doorColor ?? shade(s.wall, 0.72), trim }],
    west: [small(D / 2)],
  };
  const room = (D / 2 - 0.4) * tp;
  if (room > 1.1) plan.east.push({ u: D / 2 - 0.36, v: eave + 0.18, w: 0.72, h: 0.62, cols: 2, rows: 2, trim, mullion: trim, lit: 0, sill: false });
  walls(ctx, { L, D, floorY, eave, tp, color: s.wall, kind: K.BOARD, seed, trim, plan });
  gableRoof(ctx, { x0: -L / 2, x1: L / 2, D, top: floorY + eave, pitch, kind: s.roofKind, color: s.roof, trim, seed, oe: 0.3, og0: 0.25, og1: 0.45, th: s.roofKind === K.TURF ? 0.24 : 0.11 });
  // sill beams, piles into the water and a stone crib under the landward end
  b.box(-L / 2 - 0.02, floorY - 0.26, -D / 2 - 0.02, L / 2 + 0.04, floorY + 0.005, D / 2 + 0.02, { color: PAL.oldWood, kind: K.WOOD }, 'T');
  for (let x = L / 2 - 0.25; x > -L / 2 + 0.8; x -= 1.85) {
    for (const z of [-D / 2 + 0.25, 0, D / 2 - 0.25]) b.cylinder([x, -2.6, z], [x, floorY - 0.2, z], 0.15, 0.12, 6, { color: PAL.tar, kind: K.WOOD }, { capEnd: false });
  }
  b.box(-L / 2 + 0.05, -1.6, -D / 2 + 0.05, -L / 2 + 1.9, floorY - 0.24, D / 2 - 0.05, { color: PAL.stoneDark, kind: K.STONE }, 'BT');
  const rw = doorW * 0.36;
  slab(b, [[L / 2 + 0.03, floorY - 0.04, rw], [L / 2 + 2.5, -0.26, rw], [L / 2 + 2.5, -0.26, -rw], [L / 2 + 0.03, floorY - 0.04, -rw]], 0.1, { color: PAL.silvered, kind: K.WOOD }, { color: PAL.oldWood, kind: K.WOOD });
  ctx.g.pop();
  b.pop();
}

/** A log storehouse on stone feet, the upper floor jettied out, under a turf roof. Gable toward +z. */
export function stabbur(ctx, { x, z, yaw = 0, y = 0 }) {
  const b = ctx.b, rng = ctx.rng;
  b.push(x, 0, z, yaw);
  ctx.g.push(x, 0, z, yaw);
  const lowW = 3.9, upW = 4.55, y0 = y + 0.74, h0 = 1.85, y1 = y0 + h0 + 0.2, h1 = 1.55;
  for (const px of [-1.65, 0, 1.65]) {
    for (const pz of [-1.65, 1.65]) {
      b.cylinder([px, y - 0.4, pz], [px, y + 0.56, pz], 0.3, 0.19, 7, { color: PAL.stone, kind: K.STONE }, { capEnd: false });
      b.box(px - 0.31, y + 0.54, pz - 0.31, px + 0.31, y0 - 0.06, pz + 0.31, { color: PAL.stoneDark, kind: K.STONE });
    }
  }
  const log = 0x59371f, logDark = 0x3d2617;
  const logBox = (w, base, height, plan, gableTp = 0) => {
    // four walls, front faces +z
    const faces = {
      front: wallFrame([-w / 2, base, w / 2], [1, 0, 0], [0, 0, 1]),
      back: wallFrame([w / 2, base, -w / 2], [-1, 0, 0], [0, 0, -1]),
      east: wallFrame([w / 2, base, w / 2], [0, 0, -1], [1, 0, 0]),
      west: wallFrame([-w / 2, base, -w / 2], [0, 0, 1], [-1, 0, 0]),
    };
    for (const [name, f] of Object.entries(faces)) {
      const gable = gableTp > 0 && (name === 'front' || name === 'back');
      const list = plan[name] ?? [];
      const top = gable ? (u) => height + (w / 2 - Math.abs(u - w / 2)) * gableTp : () => height;
      wallWithOpenings(b, f, { u0: 0, u1: w, top, breaks: gable ? [w / 2] : [], holes: list.map((s) => (s.door ? doorHole(s) : holeFor(s))), color: log, kind: K.LOG, seed: 3 });
      for (const s of list) (s.door ? emitDoor : emitWindow)(ctx, f, s);
    }
    // notched log ends at the corners
    for (let k = 0; k * 0.25 < height - 0.1; k++) {
      const yy = base + k * 0.25 + 0.13;
      // alternate courses poke out along x, then along z
      const out = (s) => (s > 0 ? [w / 2, w / 2 + 0.17] : [-w / 2 - 0.17, -w / 2]);
      const inside = (s) => (s > 0 ? [w / 2 - 0.15, w / 2 + 0.015] : [-w / 2 - 0.015, -w / 2 + 0.15]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const [xa, xb] = k % 2 === 0 ? out(sx) : inside(sx);
        const [za, zb] = k % 2 === 0 ? inside(sz) : out(sz);
        b.box(xa, yy - 0.095, za, xb, yy + 0.095, zb, { color: logDark, kind: K.WOOD });
      }
    }
  };
  b.box(-lowW / 2 - 0.1, y0 - 0.16, -lowW / 2 - 0.1, lowW / 2 + 0.1, y0 + 0.01, lowW / 2 + 0.1, { color: logDark, kind: K.WOOD });
  logBox(lowW, y0, h0, { front: [{ door: true, u: lowW / 2 - 0.5, w: 1.0, h: 1.6, color: PAL.faluDark, trim: PAL.cream }], east: [{ u: lowW / 2 - 0.3, v: 0.85, w: 0.6, h: 0.5, cols: 2, rows: 2, trim: PAL.cream, mullion: PAL.cream, lit: 0, sill: false }] });
  b.box(-upW / 2 - 0.05, y0 + h0 - 0.02, -upW / 2 - 0.05, upW / 2 + 0.05, y1 + 0.02, upW / 2 + 0.05, { color: 0x6e2b1c, kind: K.PAINT });
  for (let u = -upW / 2 + 0.22; u < upW / 2 - 0.1; u += 0.36) b.box(u - 0.055, y1 - 0.3, upW / 2 + 0.02, u + 0.055, y1 - 0.18, upW / 2 + 0.07, { color: 0xa8977a, kind: K.PAINT });
  const pitch = 34, tp = Math.tan(rad(pitch));
  const small = (u) => ({ u: u - 0.28, v: 0.55, w: 0.56, h: 0.55, cols: 2, rows: 2, trim: PAL.cream, mullion: PAL.cream, lit: rng.chance(0.2) ? 0.6 : 0, sill: false });
  logBox(upW, y1, h1, { front: [small(upW * 0.3), small(upW * 0.7)], east: [small(upW * 0.5)], west: [small(upW * 0.5)] }, tp);
  // roof with the ridge along z
  b.push(0, 0, 0, -Math.PI / 2);
  gableRoof(ctx, { x0: -upW / 2, x1: upW / 2, D: upW, top: y1 + h1, pitch, kind: K.TURF, color: PAL.turf, trim: 0x4c2a19, th: 0.3, oe: 0.55, og0: 0.5, og1: 0.62, soffit: logDark });
  b.pop();
  // stone steps that stop short of the threshold, as they should
  for (let i = 0; i < 3; i++) b.box(-0.75, y - 0.2, lowW / 2 + 0.28 + (2 - i) * 0.36, 0.75, y + 0.19 * (i + 1), lowW / 2 + 0.62 + (2 - i) * 0.36, { color: PAL.stone, kind: K.STONE }, 'B');
  ctx.g.pop();
  b.pop();
}

// ------------------------------------------------------------------------------------------ church

/**
 * A white wooden church after the little churches of the west fjords: long clapboard nave under a steep red
 * tile roof, a lower chancel and porch, a square board tower with red belfry shutters and a tall red spire.
 * Long axis X, tower at the +x (west) end, long side toward +z.
 */
export function church(ctx, { x, z, yaw, floorY, baseY }) {
  const b = ctx.b;
  b.push(x, 0, z, yaw);
  ctx.g.push(x, 0, z, yaw);
  const white = PAL.white, trim = PAL.trim, tile = 0x663d2e, red = 0x8e3224, lead = 0x3b3c40;
  const pitch = 50, tp = Math.tan(rad(pitch));
  // white wooden window frames with a close grid of white glazing bars, as at Undredal
  const lancet = (u, v, w, spring, rise, extra = {}) => ({ gothic: true, u: u - w / 2, v, w, spring, rise, casing: 0.13, cols: w > 0.8 ? 4 : 2, rows: Math.round((spring + rise) / 0.46), trim, mullion: PAL.sash, lit: 0.44, plain: true, ...extra });

  // nave
  const L = 15, D = 9, eave = 5.15;
  const side = [2.55, 6.55, 11.0].map((u) => lancet(u, 1.45, 1.2, 2.15, 0.75));
  walls(ctx, { L, D, floorY, eave, tp, color: white, kind: K.CLAP, seed: 2, trim, cw: 0.2, plan: { front: side, back: side.map((s) => ({ ...s, lit: 0.34 })), west: [], east: [] } });
  gableRoof(ctx, { x0: -L / 2, x1: L / 2, D, top: floorY + eave, pitch, kind: K.TILE, color: tile, trim, seed: 4, oe: 0.38, og0: 0.34, og1: 0.34, th: 0.15, ridge: 0x5a2c1c });
  footing(ctx, L, D, floorY, baseY, PAL.stoneDark, 0.04);
  b.box(-L / 2 - 0.05, floorY + eave - 0.2, D / 2, L / 2 + 0.05, floorY + eave - 0.02, D / 2 + 0.06, { color: trim, kind: K.PAINT }, 'K');

  // chancel (east) and porch (west)
  const annex = (cx, aL, aD, aEave, skip, plan, og0, og1) => {
    b.push(cx, 0, 0, 0);
    ctx.g.push(cx, 0, 0, 0);
    walls(ctx, { L: aL, D: aD, floorY, eave: aEave, tp, color: white, kind: K.CLAP, seed: 5, trim, cw: 0.17, plan, skip: [skip] });
    gableRoof(ctx, { x0: -aL / 2, x1: aL / 2, D: aD, top: floorY + aEave, pitch, kind: K.TILE, color: tile, trim, seed: 7, oe: 0.32, og0, og1, th: 0.13, ridge: 0x5a2c1c });
    footing(ctx, aL, aD, floorY, baseY, PAL.stoneDark, 0.04);
    ctx.g.pop();
    b.pop();
  };
  const chL = 5.6;
  annex(-L / 2 - chL / 2, chL, 6.5, 4.05, 'east', {
    front: [lancet(chL * 0.5, 1.35, 0.98, 1.55, 0.6)], back: [lancet(chL * 0.5, 1.35, 0.98, 1.55, 0.6)],
    west: [lancet(3.25, 1.5, 0.98, 1.6, 0.62), lancet(3.25, 5.0, 0.55, 0.55, 0.4, { lit: 0 })],
  }, 0.32, 0);
  const pL = 3.5, pD = 4.8, pE = 3.05;
  annex(L / 2 + pL / 2, pL, pD, pE, 'west', {
    front: [lancet(pL * 0.5, 1.2, 0.62, 0.9, 0.42, { cols: 2 })], back: [lancet(pL * 0.5, 1.2, 0.62, 0.9, 0.42, { cols: 2 })],
    east: [{ door: true, double: true, u: pD / 2 - 0.72, w: 1.44, h: 2.35, color: PAL.doorRed, trim }, lancet(pD / 2, 3.35, 0.5, 0.45, 0.36, { cols: 2, lit: 0.5 })],
  }, 0, 0.36);
  const doorF = wallFrame([L / 2 + pL, floorY, pD / 2], [0, 0, -1], [1, 0, 0]);
  const hoodO = { color: trim, kind: K.PAINT };
  b.beam(doorF.P(pD / 2 - 1.0, 2.52, 0.1), doorF.P(pD / 2, 3.1, 0.1), 0.14, 0.12, hoodO, [0, 0, 1]);
  b.beam(doorF.P(pD / 2, 3.1, 0.102), doorF.P(pD / 2 + 1.0, 2.52, 0.102), 0.14, 0.12, hoodO, [0, 0, 1]);
  steps(ctx, doorF, pD / 2, 2.1, floorY, 0.35);

  // tower
  const tw = 4.15, tx = L / 2 - 2.35, tBase = floorY + 6.6, tTop = floorY + 15.15;
  b.push(tx, 0, 0, 0);
  const faces = [
    wallFrame([-tw / 2, tBase, tw / 2], [1, 0, 0], [0, 0, 1]),
    wallFrame([tw / 2, tBase, -tw / 2], [-1, 0, 0], [0, 0, -1]),
    wallFrame([tw / 2, tBase, tw / 2], [0, 0, -1], [1, 0, 0]),
    wallFrame([-tw / 2, tBase, -tw / 2], [0, 0, 1], [-1, 0, 0]),
  ];
  for (const f of faces) {
    const louvre = lancet(tw / 2, 5.2, 1.28, 1.55, 0.62, { shutter: red });
    wallWithOpenings(b, f, { u0: 0.2, u1: tw - 0.2, top: () => tTop - tBase, holes: [holeFor(louvre)], color: white, kind: K.BOARD, seed: 9 });
    emitGothic(ctx, f, louvre);
    b.beam(f.P(0.1, 4.55, 0.06), f.P(tw - 0.1, 4.55, 0.06), 0.1, 0.16, hoodO);
  }
  cornerBoards(ctx, -tw / 2, tw / 2, -tw / 2, tw / 2, tBase, tTop, 0.2, trim);
  b.box(-tw / 2 - 0.14, tTop - 0.05, -tw / 2 - 0.14, tw / 2 + 0.14, tTop + 0.17, tw / 2 + 0.14, hoodO);

  // flared lead skirt, then the eight-sided spire
  const ring = (r, y, square = false) => Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    const k = square && i % 2 === 1 ? Math.SQRT2 : 1;
    return v3(Math.cos(a) * r * k, y, Math.sin(a) * r * k);
  });
  const rings = [ring(2.62, tTop + 0.17, true), ring(2.05, tTop + 0.5, true), ring(1.52, tTop + 1.08)];
  const spireRings = [ring(1.5, tTop + 1.02), ring(1.13, tTop + 2.15), ring(0.075, tTop + 11.1)];
  const sheet = (lower, upper, o, vBase) => {
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const out = lower[i].clone().add(lower[j]).multiplyScalar(0.5);
      const wLow = lower[i].distanceTo(lower[j]), wUp = upper[i].distanceTo(upper[j]);
      const h = lower[i].distanceTo(upper[i]);
      b.poly([lower[i], lower[j], upper[j], upper[i]], { ...o, facing: [out.x, 0.25, out.z], uv: [[-wLow / 2, vBase], [wLow / 2, vBase], [wUp / 2, vBase + h], [-wUp / 2, vBase + h]] });
    }
  };
  b.box(-2.62, tTop + 0.1, -2.62, 2.62, tTop + 0.18, 2.62, { color: shade(lead, 0.8), kind: K.PAINT });
  sheet(rings[0], rings[1], { color: lead, kind: K.METAL, seed: 3 }, 0);
  sheet(rings[1], rings[2], { color: lead, kind: K.METAL, seed: 3 }, 0.8);
  sheet(spireRings[0], spireRings[1], { color: red, kind: K.CLAP, seed: 11 }, 0);
  sheet(spireRings[1], spireRings[2], { color: red, kind: K.CLAP, seed: 11 }, 1.2);
  for (let i = 0; i < 8; i++) {
    const out = [spireRings[0][i].x, 0.2, spireRings[0][i].z];
    b.beam(spireRings[0][i], spireRings[1][i], 0.09, 0.07, { color: shade(red, 0.8), kind: K.PAINT }, out, false);
    b.beam(spireRings[1][i], spireRings[2][i], 0.09, 0.07, { color: shade(red, 0.8), kind: K.PAINT }, out, false);
  }
  const apex = tTop + 11.05;
  b.cylinder([0, apex - 0.25, 0], [0, apex + 0.45, 0], 0.14, 0.05, 6, { color: lead, kind: K.PAINT });
  b.cylinder([0, apex + 0.4, 0], [0, apex + 2.0, 0], 0.035, 0.025, 5, { color: PAL.soot, kind: K.PAINT });
  b.blob(1, (d) => v3(d.x * 0.24, apex + 0.85 + d.y * 0.24, d.z * 0.24), { color: 0xd9d2bd, kind: K.CARPAINT });
  const cock = [[-0.42, 1.86], [-0.2, 1.74], [0.05, 1.78], [0.18, 2.04], [0.34, 2.14], [0.28, 2.28], [0.12, 2.2], [0.02, 1.98], [-0.18, 1.96], [-0.34, 2.18], [-0.5, 2.1]];
  for (const f of [1, -1]) {
    const tris = [[0, 1, 10], [1, 9, 10], [1, 8, 9], [1, 2, 8], [2, 7, 8], [2, 3, 7], [3, 6, 7], [3, 4, 6], [4, 5, 6]];
    for (const t of tris) b.poly(t.map((i) => [cock[i][0], apex + cock[i][1], f * 0.012]), { color: 0xe6e0cc, kind: K.CARPAINT, facing: [0, 0, f] });
  }
  b.pop();
  ctx.g.pop();
  b.pop();
  return { height: apex + 2.3 - floorY, towerX: tx };
}
