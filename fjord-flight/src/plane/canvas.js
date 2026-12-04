// Everything painted on a 2D canvas: the instrument panel and its gauge faces (one atlas), the registration
// letters and the little flag on the fin. No image files.
import * as THREE from 'three/webgpu';
import { Rng } from '../lib/core.js';

export const ATLAS = { w: 2048, h: 1152, panel: { x0: 0.66, x1: -0.66, y0: 0.06, y1: -0.34, px: 640 }, cell: 256, rowY: 640 };

/** Gauge positions on the panel in model metres: [x, y, radius, atlas cell]. +X is the pilot's side. */
export const GAUGES = {
  asi: [0.456, -0.082, 0.046, 0], ai: [0.347, -0.082, 0.049, 1], alt: [0.238, -0.082, 0.046, 2],
  tc: [0.456, -0.188, 0.046, 3], hi: [0.347, -0.188, 0.049, 4], vsi: [0.238, -0.188, 0.046, 5],
  tach: [0.116, -0.084, 0.045, 6], map: [0.014, -0.084, 0.045, 7], cht: [0.128, -0.182, 0.035, 8],
  oilT: [0.046, -0.182, 0.035, 9], oilP: [-0.036, -0.182, 0.035, 10], carb: [-0.083, -0.088, 0.031, 11],
  fuel: [-0.392, -0.092, 0.037, 12], amps: [-0.492, -0.092, 0.037, 13], clock: [-0.392, -0.19, 0.037, 14],
};
export const HORIZON_CELL = 15;

export function cellRect(i) {
  return { x: (i % 8) * ATLAS.cell, y: ATLAS.rowY + Math.floor(i / 8) * ATLAS.cell, s: ATLAS.cell };
}
export function panelUV(x, y) {
  const p = ATLAS.panel;
  const px = ((p.x0 - x) / (p.x0 - p.x1)) * ATLAS.w;
  const py = ((p.y0 - y) / (p.y0 - p.y1)) * p.px;
  return [px / ATLAS.w, 1 - py / ATLAS.h];
}

const WHITE = '#e8e4d6', DIM = '#a9a595', AMBER = '#ffa62b';
const FONT = 'Arial, Helvetica, sans-serif';

function text(ctx, str, x, y, size, color = WHITE, weight = 700, align = 'center') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
const polar = (cx, cy, r, deg) => [cx + Math.sin((deg * Math.PI) / 180) * r, cy - Math.cos((deg * Math.PI) / 180) * r];

function ticks(ctx, cx, cy, r0, r1, from, to, count, width = 3, color = WHITE) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  for (let i = 0; i <= count; i++) {
    const a = from + ((to - from) * i) / count;
    ctx.beginPath();
    ctx.moveTo(...polar(cx, cy, r0, a));
    ctx.lineTo(...polar(cx, cy, r1, a));
    ctx.stroke();
  }
}
function arc(ctx, cx, cy, r, from, to, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(cx, cy, r, ((from - 90) * Math.PI) / 180, ((to - 90) * Math.PI) / 180);
  ctx.stroke();
}

function face(ctx, i) {
  const { x, y, s } = cellRect(i);
  const cx = x + s / 2, cy = y + s / 2;
  ctx.fillStyle = '#050607';
  ctx.fillRect(x, y, s, s);
  const g = ctx.createRadialGradient(cx - 30, cy - 40, 10, cx, cy, s * 0.52);
  g.addColorStop(0, '#17191b');
  g.addColorStop(1, '#07080a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.5, 0, Math.PI * 2);
  ctx.fill();
  return { cx, cy, R: s * 0.47 };
}

function dial(ctx, i, { from, to, min, max, major, minor, label, sub, arcs = [], fmt = (v) => `${v}`, size = 24 }) {
  const { cx, cy, R } = face(ctx, i);
  const ang = (v) => from + ((v - min) / (max - min)) * (to - from);
  for (const [a, b, color] of arcs) arc(ctx, cx, cy, R - 10, ang(a), ang(b), color, 9);
  ticks(ctx, cx, cy, R - 22, R - 4, from, to, Math.round((max - min) / minor), 2.2);
  ticks(ctx, cx, cy, R - 30, R - 4, from, to, Math.round((max - min) / major), 4.5);
  for (let v = min; v <= max + 1e-6; v += major) {
    if (to - from >= 359 && v >= max) break;
    const [px, py] = polar(cx, cy, R - 49, ang(v));
    text(ctx, fmt(Math.round(v * 10) / 10), px, py, size);
  }
  if (label) text(ctx, label, cx, cy - 34, 18, DIM);
  if (sub) text(ctx, sub, cx, cy + 36, 15, DIM, 400);
}

function drawGauges(ctx) {
  dial(ctx, 0, { from: 0, to: 320, min: 0, max: 200, major: 20, minor: 5, label: 'AIRSPEED', sub: 'KNOTS', arcs: [[48, 95, '#e9e9e2'], [60, 130, '#2f9e4a'], [130, 163, '#d8b21c'], [163, 167, '#c4261c']], fmt: (v) => (v >= 40 ? `${v}` : ''), size: 21 });
  // Attitude indicator bezel ring with bank marks (the horizon itself is a separate turning disc).
  {
    const { cx, cy, R } = face(ctx, 1);
    for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) {
      ticks(ctx, cx, cy, R - (a % 30 === 0 ? 24 : 15), R - 2, a, a, 1, a % 30 === 0 ? 6 : 3.5);
    }
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.moveTo(...polar(cx, cy, R - 26, 0));
    ctx.lineTo(...polar(cx, cy, R - 3, -4.5));
    ctx.lineTo(...polar(cx, cy, R - 3, 4.5));
    ctx.fill();
  }
  dial(ctx, 2, { from: 0, to: 360, min: 0, max: 10, major: 1, minor: 0.2, label: 'ALT', sub: 'x1000 FEET', size: 28 });
  {
    const { x, y } = cellRect(2);
    ctx.fillStyle = '#000';
    ctx.fillRect(x + 150, y + 116, 52, 24);
    text(ctx, '29.92', x + 176, y + 129, 15, WHITE, 400);
  }
  {
    const { cx, cy, R } = face(ctx, 3);
    text(ctx, 'TURN COORDINATOR', cx, cy - 52, 15, DIM);
    for (const a of [-110, -90, 90, 110]) ticks(ctx, cx, cy, R - 26, R - 4, a, a, 1, 6);
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 76, cy - 2); ctx.lineTo(cx + 76, cy - 2);
    ctx.moveTo(cx, cy - 28); ctx.lineTo(cx, cy - 2);
    ctx.stroke();
    ctx.fillStyle = WHITE;
    ctx.beginPath(); ctx.arc(cx, cy - 2, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'L', cx - 74, cy + 34, 22);
    text(ctx, 'R', cx + 74, cy + 34, 22);
    ctx.fillStyle = '#d9d5c4';
    ctx.fillRect(cx - 58, cy + 52, 116, 22);
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(cx + 3, cy + 63, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 17, cy + 52, 3, 22); ctx.fillRect(cx + 17, cy + 52, 3, 22);
    text(ctx, '2 MIN', cx, cy + 90, 14, DIM, 400);
  }
  // Heading card.
  {
    const { cx, cy, R } = face(ctx, 4);
    ticks(ctx, cx, cy, R - 14, R - 2, 0, 360, 72, 2);
    ticks(ctx, cx, cy, R - 24, R - 2, 0, 360, 36, 3.5);
    ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'].forEach((s, k) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((k * 30 * Math.PI) / 180);
      text(ctx, s, 0, -(R - 46), 28);
      ctx.restore();
    });
  }
  dial(ctx, 5, { from: 100, to: 440, min: -2000, max: 2000, major: 500, minor: 100, label: '', sub: '100 FT/MIN', fmt: (v) => (Math.abs(v) === 2000 ? '2' : `${Math.abs(v) / 1000}`.replace('0.5', '.5')), size: 23 });
  { const { x, y } = cellRect(5); text(ctx, 'VERTICAL', x + 138, y + 98, 15, DIM); text(ctx, 'SPEED', x + 138, y + 114, 15, DIM); }
  dial(ctx, 6, { from: -135, to: 135, min: 0, max: 35, major: 5, minor: 1, label: 'RPM', sub: 'x100', arcs: [[16, 22, '#2f9e4a'], [22, 23, '#c4261c']] });
  dial(ctx, 7, { from: -135, to: 135, min: 10, max: 50, major: 5, minor: 1, label: 'MANIFOLD', sub: 'IN. HG', arcs: [[26, 36.5, '#2f9e4a'], [36.5, 37.5, '#c4261c']], size: 21 });
  dial(ctx, 8, { from: -120, to: 120, min: 0, max: 300, major: 100, minor: 20, label: 'CYL HEAD', sub: '°C', arcs: [[100, 232, '#2f9e4a'], [260, 270, '#c4261c']], size: 30 });
  dial(ctx, 9, { from: -120, to: 120, min: 0, max: 120, major: 40, minor: 10, label: 'OIL TEMP', sub: '°C', arcs: [[40, 85, '#2f9e4a'], [92, 96, '#c4261c']], size: 30 });
  dial(ctx, 10, { from: -120, to: 120, min: 0, max: 150, major: 50, minor: 10, label: 'OIL PRESS', sub: 'PSI', arcs: [[70, 90, '#2f9e4a'], [24, 28, '#c4261c']], size: 30 });
  dial(ctx, 11, { from: -110, to: 110, min: -30, max: 30, major: 15, minor: 5, label: 'CARB AIR', sub: '°C', arcs: [[-10, 5, '#d8b21c']], size: 27 });
  dial(ctx, 12, { from: -100, to: 100, min: 0, max: 4, major: 1, minor: 0.25, label: 'FUEL', sub: 'FRONT TANK', fmt: (v) => ['E', '¼', '½', '¾', 'F'][v], arcs: [[0, 0.35, '#c4261c']], size: 32 });
  dial(ctx, 13, { from: -100, to: 100, min: -60, max: 60, major: 30, minor: 10, label: 'AMPERES', sub: '', size: 27 });
  {
    const { cx, cy, R } = face(ctx, 14);
    ticks(ctx, cx, cy, R - 14, R - 4, 0, 360, 60, 2);
    ticks(ctx, cx, cy, R - 26, R - 4, 0, 360, 12, 5);
    for (let h = 1; h <= 12; h++) { const [px, py] = polar(cx, cy, R - 46, h * 30); text(ctx, `${h}`, px, py, 24); }
  }
  // Artificial horizon.
  {
    const { x, y, s } = cellRect(HORIZON_CELL);
    const cx = x + s / 2, cy = y + s / 2;
    ctx.fillStyle = '#3f79b8'; ctx.fillRect(x, y, s, s / 2);
    ctx.fillStyle = '#6b4526'; ctx.fillRect(x, cy, s, s / 2);
    ctx.fillStyle = '#f0ede0'; ctx.fillRect(x, cy - 2.5, s, 5);
    for (const [dy, w] of [[-44, 56], [-22, 30], [22, 30], [44, 56]]) ctx.fillRect(cx - w / 2, cy + dy - 1.5, w, 3);
    for (const [dy, v] of [[-44, '10'], [44, '10']]) { text(ctx, v, cx - 44, cy + dy, 15); text(ctx, v, cx + 44, cy + dy, 15); }
  }
}

function drawPanel(ctx) {
  const rng = new Rng(311);
  const W = ATLAS.w, H = ATLAS.panel.px;
  const toPx = (x, y) => [((ATLAS.panel.x0 - x) / (ATLAS.panel.x0 - ATLAS.panel.x1)) * W, ((ATLAS.panel.y0 - y) / (ATLAS.panel.y0 - ATLAS.panel.y1)) * H];
  const ppm = W / 1.32;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#202325');
  g.addColorStop(1, '#2b2e2f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Crinkle paint.
  for (let i = 0; i < 26000; i++) {
    const v = rng.chance(0.5) ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${rng.range(0.015, 0.055)})`;
    ctx.fillRect(rng.range(0, W), rng.range(0, H), rng.range(1, 3.4), rng.range(1, 3.4));
  }
  const screw = (px, py, r = 7) => {
    ctx.fillStyle = '#6d706e'; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#25272a'; ctx.lineWidth = 2.5;
    const a = rng.range(0, 3.1);
    ctx.beginPath(); ctx.moveTo(px - Math.cos(a) * r, py - Math.sin(a) * r); ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); ctx.stroke();
  };
  const plate = (x0, y0, x1, y1, fill = '#17191b') => {
    const [a, b] = toPx(x0, y0), [c, d] = toPx(x1, y1);
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.roundRect(a, b, c - a, d - b, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 3; ctx.stroke();
    for (const [sx, sy] of [[a + 14, b + 14], [c - 14, b + 14], [a + 14, d - 14], [c - 14, d - 14]]) screw(sx, sy, 6);
  };
  // The shock-mounted flight panel.
  plate(0.525, -0.018, 0.178, -0.236, '#121315');
  for (const key of Object.keys(GAUGES)) {
    const [x, y, r] = GAUGES[key];
    const [px, py] = toPx(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.arc(px + 3, py + 5, r * ppm * 1.24, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      screw(px + Math.cos(a) * r * ppm * 1.28, py + Math.sin(a) * r * ppm * 1.28, 5);
    }
  }
  // Radio stack with lit frequency windows and a moving-map screen.
  plate(-0.128, -0.022, -0.322, -0.286, '#0e0f10');
  const unit = (y0, y1, a, b, label) => {
    const [px0, py0] = toPx(-0.14, y0), [px1, py1] = toPx(-0.31, y1);
    ctx.fillStyle = '#1b1d1f'; ctx.fillRect(px0, py0, px1 - px0, py1 - py0);
    ctx.fillStyle = '#060403'; ctx.fillRect(px0 + 16, py0 + 10, px1 - px0 - 32, (py1 - py0) * 0.46);
    const midY = py0 + 10 + (py1 - py0) * 0.23;
    text(ctx, a, px0 + 70, midY, 30, AMBER, 700);
    text(ctx, b, px1 - 70, midY, 30, '#c67a18', 700);
    text(ctx, label, (px0 + px1) / 2, py1 - 13, 16, DIM);
    for (const kx of [px0 + 36, px1 - 36]) { ctx.fillStyle = '#3b3e40'; ctx.beginPath(); ctx.arc(kx, py1 - 17, 12, 0, Math.PI * 2); ctx.fill(); }
  };
  {
    const [a, b] = toPx(-0.145, -0.035), [c, d] = toPx(-0.305, -0.125);
    ctx.fillStyle = '#07181a'; ctx.fillRect(a, b, c - a, d - b);
    ctx.strokeStyle = '#2d7f86'; ctx.lineWidth = 3;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      let px = a + 20 + k * 70;
      ctx.moveTo(px, d);
      for (let py = d; py > b; py -= 14) { px += rng.range(-12, 17); ctx.lineTo(Math.min(c - 8, px), py); }
      ctx.stroke();
    }
    ctx.strokeStyle = '#d047c0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo((a + c) / 2, d); ctx.lineTo((a + c) / 2 + 30, b + 8); ctx.stroke();
    ctx.fillStyle = WHITE;
    ctx.beginPath(); ctx.moveTo((a + c) / 2 + 12, d - 62); ctx.lineTo((a + c) / 2 + 26, d - 28); ctx.lineTo((a + c) / 2 - 2, d - 28); ctx.fill();
    text(ctx, 'AURLAND  14.2 NM', a + 12, b + 16, 17, '#8ef0d0', 700, 'left');
    text(ctx, 'GS 98  ALT 310', a + 12, d - 14, 16, '#8ef0d0', 400, 'left');
  }
  unit(-0.136, -0.186, '118.30', '121.50', 'COM 1');
  unit(-0.192, -0.240, '123.45', '119.10', 'COM 2');
  unit(-0.245, -0.280, '7000', 'ALT', 'XPDR');
  const label = (s, x, y, size = 17) => text(ctx, s, ...toPx(x, y), size, DIM);
  label('FLIGHT INSTRUMENTS', 0.352, -0.2315, 14);
  label('ENGINE', 0.047, -0.133, 15);
  // Switch row and its legends.
  plate(0.2, -0.236, -0.108, -0.322, '#1a1c1e');
  ['MASTER', 'GEN', 'PITOT', 'NAV', 'BCN', 'LAND', 'FUEL'].forEach((s, i) => label(s, 0.17 - i * 0.041, -0.252, 15));
  ['MAGS', 'PRIMER', 'COWL FLAPS', 'CARB HEAT'].forEach((s, i) => label(s, 0.5 - i * 0.092, -0.31, 15));
  // Circuit breakers.
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 9; c++) {
      const [px, py] = toPx(-0.37 - c * 0.024, -0.255 - r * 0.036);
      ctx.fillStyle = '#0a0a0b'; ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8b8d88'; ctx.lineWidth = 2.5; ctx.stroke();
      text(ctx, `${[5, 10, 15][(r + c) % 3]}`, px, py + 22, 12, DIM, 400);
    }
  }
  // The plate is sized to its longest line, so no letter ever runs off its edge.
  const placard = (x, y, w, h, lines, bg, fg) => {
    const [px, py] = toPx(x, y);
    const size = (h / lines.length) * 0.62;
    ctx.font = `700 ${size}px ${FONT}`;
    const need = Math.max(...lines.map((s) => ctx.measureText(s).width)) + 18;
    const wide = Math.max(w, need);
    ctx.fillStyle = bg; ctx.fillRect(px - wide / 2, py - h / 2, wide, h);
    lines.forEach((s, i) => text(ctx, s, px, py - h / 2 + ((i + 0.5) * h) / lines.length, size, fg));
  };
  // Below the glare shield's lip and clear of the ammeter's bezel, as seen from the pilot's shoulder.
  placard(-0.581, -0.077, 132, 56, ['LN-FJD', 'DHC-2 BEAVER'], '#bdbaad', '#16171a');
  placard(-0.581, -0.155, 140, 84, ['VNE 163 KIAS', 'FLAPS 91 KIAS', 'DAY VFR ONLY'], '#16171a', '#e8e4d6');
  placard(0.575, -0.12, 118, 90, ['FUEL SELECT', 'FRONT', 'BEFORE', 'TAKE-OFF'], '#8e1a14', '#efeadb');
  label('CABIN HEAT', -0.57, -0.235);
}

function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function toTexture(canvas, srgb) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  return t;
}

/**
 * Four locks of hair side by side, each a clump of fine tapering strands: roots at the bottom of the canvas (v = 0),
 * wisps at the top. Red carries each strand's own lightness, alpha its cover.
 */
export function createHairAtlas() {
  const W = 512, H = 512, COL = W / 4;
  const canvas = canvasOf(W, H);
  const ctx = canvas.getContext('2d');
  const rng = new Rng(7719);
  ctx.lineCap = 'round';
  for (let c = 0; c < 4; c++) {
    const x0 = c * COL;
    for (let s = 0; s < 54; s++) {
      const spread = rng.range(-1, 1);
      const from = x0 + COL / 2 + spread * COL * 0.36;
      // Strands of a lock gather toward its tip.
      const to = x0 + COL / 2 + spread * COL * rng.range(0.08, 0.42) + rng.range(-9, 9);
      const bow = rng.range(-16, 16);
      const bottom = H - rng.range(0, 90);
      const top = rng.range(4, 250) + Math.abs(spread) * 60;
      const shade = Math.round(rng.range(110, 255));
      const weight = rng.range(1.5, 3.4);
      const point = (t) => [from + (to - from) * t + bow * Math.sin(t * Math.PI), bottom + (top - bottom) * t];
      const STEPS = 14;
      for (let k = 0; k < STEPS; k++) {
        const t = k / STEPS;
        // Soft where it leaves the scalp, thinning to nothing at the end.
        const alpha = Math.min(1, 0.35 + t * 5) * (1 - Math.max(0, t - 0.55) / 0.45 * 0.85);
        ctx.strokeStyle = `rgba(${shade},${shade},${shade},${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.7, weight * (1 - t * 0.72));
        ctx.beginPath();
        ctx.moveTo(...point(t));
        ctx.lineTo(...point((k + 1.06) / STEPS));
        ctx.stroke();
      }
    }
  }
  const t = toTexture(canvas, false);
  t.premultiplyAlpha = false;
  return t;
}

export function createPanelAtlas() {
  const canvas = canvasOf(ATLAS.w, ATLAS.h);
  const ctx = canvas.getContext('2d');
  drawPanel(ctx);
  drawGauges(ctx);
  return toTexture(canvas, true);
}

export function createDecals() {
  const reg = canvasOf(1024, 224);
  {
    const ctx = reg.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 1024, 224);
    ctx.fillStyle = '#fff';
    ctx.font = `700 196px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText('LN-FJD').width;
    ctx.save();
    ctx.translate(512, 118);
    ctx.scale(Math.min(1, 960 / w), 1);
    ctx.fillText('LN-FJD', 0, 0);
    ctx.restore();
  }
  const flag = canvasOf(440, 320);
  {
    const ctx = flag.getContext('2d');
    ctx.fillStyle = '#ba0c2f'; ctx.fillRect(0, 0, 440, 320);
    ctx.fillStyle = '#e9e5d8'; ctx.fillRect(120, 0, 80, 320); ctx.fillRect(0, 120, 440, 80);
    ctx.fillStyle = '#00205b'; ctx.fillRect(140, 0, 40, 320); ctx.fillRect(0, 140, 440, 40);
  }
  return { reg: toTexture(reg, false), flag: toTexture(flag, true) };
}
