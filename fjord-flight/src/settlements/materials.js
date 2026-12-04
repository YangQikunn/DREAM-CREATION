// Materials for farm, village and ferry. All are singletons (built on the first factory call and shared by every
// instance, so no pipeline is ever compiled while flying). One "surface" shader draws every painted, tiled,
// stone and timber face from a per-vertex `kind` and UVs in metres; each pattern is filtered by its pixel
// footprint and fades to its average colour in the distance, so nothing shimmers at 600 m.
import * as THREE from 'three/webgpu';
import {
  Fn, If, attribute, uv, float, vec2, vec3, vec4, texture, fwidth, floor, fract, abs, min, max, mix, smoothstep,
  sin, cos, cross, length, dot, normalize, pow, uniform, positionWorld, positionLocal, cameraPosition,
  transformNormalToView, normalLocal, normalWorld, step,
} from 'three/tsl';
import { g } from '../lib/globals.js';
import { Rng, mulberry32 } from '../lib/core.js';
import { valleyHaze } from '../fjord/rock-material.js';

export const K = {
  PAINT: 0, CLAP: 1, BOARD: 2, SLATE: 3, TILE: 4, TURF: 5, STONE: 6, WOOD: 7, METAL: 8, GRAVEL: 9, GRASS: 10,
  LAMP: 11, STEEL: 12, DECK: 13, BRICK: 14, LOG: 15, HAY: 16, WOOL: 17, BARK: 18, ENDGRAIN: 19, CARPAINT: 20,
};

/** Cells of the foliage atlas as [u0, v0, u1, v1]. */
export const LEAF = {
  birch: [0.0, 0.5, 0.5, 1.0],
  spruce: [0.5, 0.5, 1.0, 1.0],
  grass: [0.0, 0.0, 0.5, 0.5],
  bush: [0.5, 0.0, 1.0, 0.5],
};

export const FERRY_NAMES = ['M/F SKARVEN', 'M/F TERNA', 'M/F LUNDEN', 'M/F KVITSKJÆR'];

/** The cliffs' shadow reaches each object through userData.sunVisibility on it or any of its parents. */
export const sunVisNode = uniform(1).onObjectUpdate(({ object }) => {
  for (let o = object; o; o = o.parent) {
    const v = o.userData.sunVisibility;
    if (v !== undefined) return v;
  }
  return 1;
});

/** Animation clock shared by flags, smoke and sheep; set from each factory's update(dt, time). */
export const uTime = g(0);

// ---------------------------------------------------------------------------------------------- textures

function valueTile(size, base, octaves, gain, seed) {
  const out = new Float32Array(size * size);
  let amp = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    const period = base << o;
    const rand = mulberry32(seed + o * 977);
    const lat = new Float32Array(period * period);
    for (let i = 0; i < lat.length; i++) lat[i] = rand();
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * period, yi = Math.floor(fy), ty = fy - yi, wy = ty * ty * (3 - 2 * ty);
      const y0 = (yi % period) * period, y1 = ((yi + 1) % period) * period;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * period, xi = Math.floor(fx), tx = fx - xi, wx = tx * tx * (3 - 2 * tx);
        const x0 = xi % period, x1 = (xi + 1) % period;
        const a = lat[y0 + x0] + (lat[y0 + x1] - lat[y0 + x0]) * wx;
        const c = lat[y1 + x0] + (lat[y1 + x1] - lat[y1 + x0]) * wx;
        out[y * size + x] += (a + (c - a) * wy) * amp;
      }
    }
    norm += amp;
    amp *= gain;
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < out.length; i++) { out[i] /= norm; lo = Math.min(lo, out[i]); hi = Math.max(hi, out[i]); }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}

function makeNoiseTexture() {
  const S = 256;
  const ch = [valueTile(S, 6, 5, 0.55, 301), valueTile(S, 12, 4, 0.55, 401), valueTile(S, 32, 3, 0.6, 503), valueTile(S, 4, 5, 0.55, 607)];
  const data = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) for (let c = 0; c < 4; c++) data[i * 4 + c] = Math.round(ch[c][i] * 255);
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function leafShape(ctx, x, y, w, h, angle, fill, rib) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.quadraticCurveTo(w * 1.35, -h * 0.1, 0, h * 0.75);
  ctx.quadraticCurveTo(-w * 1.35, -h * 0.1, 0, -h);
  ctx.fillStyle = fill;
  ctx.fill();
  if (rib) {
    ctx.strokeStyle = rib;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.8);
    ctx.lineTo(0, h * 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLeaves(ctx) {
  const rng = new Rng(8807);
  const hsl = (h, s, l) => `hsl(${h.toFixed(0)} ${s.toFixed(0)}% ${l.toFixed(0)}%)`;
  const cluster = (cx, cy, { count, hue, sat, light, leafW, leafH, radius }) => {
    const twigs = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + rng.range(-0.3, 0.3), r = radius * rng.range(0.55, 0.96);
      twigs.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    ctx.strokeStyle = '#4b3c2a';
    ctx.lineWidth = 2;
    for (const [tx, ty] of twigs) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + 14);
      ctx.quadraticCurveTo(cx + tx * 0.3, cy + ty * 0.7, cx + tx, cy + ty);
      ctx.stroke();
    }
    for (let i = 0; i < count; i++) {
      const [tx, ty] = rng.pick(twigs);
      const t = Math.sqrt(rng.range(0.04, 1));
      let x = tx * t + rng.range(-17, 17), y = ty * t + rng.range(-17, 17);
      const d = Math.hypot(x, y);
      if (d > radius) { x *= radius / d; y *= radius / d; }
      const k = i / count; // later leaves sit on top and catch more light
      leafShape(ctx, cx + x, cy + y, leafW * rng.range(0.75, 1.2), leafH * rng.range(0.75, 1.2), rng.range(0, Math.PI * 2),
        hsl(rng.range(hue[0], hue[1]), rng.range(sat[0], sat[1]), rng.range(light[0], light[1]) + k * 7),
        'rgba(210,220,140,0.35)');
    }
  };
  cluster(128, 128, { count: 330, hue: [66, 92], sat: [42, 60], light: [22, 38], leafW: 6.6, leafH: 10.5, radius: 114 });
  cluster(384, 384, { count: 470, hue: [76, 108], sat: [32, 50], light: [17, 31], leafW: 5.4, leafH: 8.4, radius: 112 });

  // Spruce branch: attached at the top of the cell, tip at the bottom, drooping twigs with needles.
  const needles = (x0, y0, x1, y1, len) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2.4);
    const a = Math.atan2(y1 - y0, x1 - x0);
    for (let i = 0; i <= n; i++) {
      const t = i / Math.max(1, n);
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      for (const side of [-1, 1]) {
        const na = a + side * rng.range(0.55, 1.15);
        const l = len * rng.range(0.6, 1.15) * (1 - t * 0.35);
        ctx.strokeStyle = hsl(rng.range(95, 138), rng.range(24, 42), rng.range(13, 27));
        ctx.lineWidth = rng.range(1.5, 2.6);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(na) * l, y + Math.sin(na) * l);
        ctx.stroke();
      }
    }
  };
  needles(384, 8, 384, 244, 15);
  for (let i = 0; i < 13; i++) {
    const y = 14 + i * 16.5;
    const reach = 108 * (1 - (i / 15)) * rng.range(0.82, 1.05);
    for (const side of [-1, 1]) needles(384, y, 384 + side * reach, y + reach * rng.range(0.34, 0.6), 11);
  }

  // Grass tuft: blades from the bottom of the cell.
  for (let i = 0; i < 120; i++) {
    const x = 128 + rng.range(-92, 92) * rng.range(0.3, 1);
    const h = rng.range(70, 232) * (1 - Math.abs(x - 128) / 250);
    const lean = rng.range(-46, 46) + (x - 128) * 0.4;
    ctx.fillStyle = hsl(rng.range(56, 92), rng.range(34, 56), rng.range(25, 48));
    ctx.beginPath();
    ctx.moveTo(x - 3, 511);
    ctx.quadraticCurveTo(x + lean * 0.25 - 1.5, 511 - h * 0.65, x + lean, 511 - h);
    ctx.quadraticCurveTo(x + lean * 0.25 + 2.5, 511 - h * 0.6, x + 3, 511);
    ctx.fill();
  }
}

/** The foliage atlas with mip levels that keep their alpha coverage, so crowns don't thin out far away. */
function makeLeafTexture(cutoff = 0.4) {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  drawLeaves(ctx);
  const src = ctx.getImageData(0, 0, S, S).data;
  let level = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) level.set(src.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);   // v up
  const cut = cutoff * 255;
  const cells = [[0, 0], [1, 0], [0, 1], [1, 1]];
  // Colour under transparent pixels = the cell's mean leaf colour (no dark fringes when filtered).
  const baseCoverage = cells.map(([cx, cy]) => {
    let r = 0, gg = 0, b = 0, w = 0, covered = 0;
    const each = (fn) => { for (let y = cy * 256; y < cy * 256 + 256; y++) for (let x = cx * 256; x < cx * 256 + 256; x++) fn((y * S + x) * 4); };
    each((i) => { const a = level[i + 3]; r += level[i] * a; gg += level[i + 1] * a; b += level[i + 2] * a; w += a; if (a > cut) covered++; });
    each((i) => { if (level[i + 3] < 24) { level[i] = r / w; level[i + 1] = gg / w; level[i + 2] = b / w; } });
    return covered / (256 * 256);
  });
  const mipmaps = [{ data: level, width: S, height: S }];
  for (let size = S / 2; size >= 1; size /= 2) {
    const prevSize = size * 2;
    const next = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let r = 0, gg = 0, b = 0, a = 0;
      for (let k = 0; k < 4; k++) {
        const i = ((y * 2 + (k >> 1)) * prevSize + x * 2 + (k & 1)) * 4;
        const w = level[i + 3] + 0.5;
        r += level[i] * w; gg += level[i + 1] * w; b += level[i + 2] * w; a += w;
      }
      const o = (y * size + x) * 4;
      next[o] = r / a; next[o + 1] = gg / a; next[o + 2] = b / a; next[o + 3] = Math.max(0, Math.round(a / 4 - 0.5));
    }
    level = next;
    const out = new Uint8Array(next);
    const cell = size / 2;
    if (cell >= 4) {
      cells.forEach(([cx, cy], c) => {
        const idx = [];
        for (let y = cy * cell; y < (cy + 1) * cell; y++) for (let x = cx * cell; x < (cx + 1) * cell; x++) idx.push((y * size + x) * 4 + 3);
        let lo = 0.4, hi = 6;
        for (let it = 0; it < 14; it++) {
          const mid = (lo + hi) / 2;
          let n = 0;
          for (const i of idx) if (next[i] * mid > cut) n++;
          if (n / idx.length > baseCoverage[c]) hi = mid; else lo = mid;
        }
        for (const i of idx) out[i] = Math.min(255, Math.round(next[i] * lo));
      });
    }
    mipmaps.push({ data: out, width: size, height: size });
  }
  const t = new THREE.DataTexture(mipmaps[0].data, S, S, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.mipmaps = mipmaps;
  t.generateMipmaps = false;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** The Norwegian flag, 22:16, cross proportions 6-1-2-1-12 by 6-1-2-1-6. */
function makeFlagTexture() {
  const W = 220, H = 160;
  const data = new Uint8Array(W * H * 4);
  const red = [186, 20, 42], white = [232, 230, 224], blue = [0, 34, 94];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = x / 10, cy = y / 10;
    const inBlue = (cx >= 7 && cx < 9) || (cy >= 7 && cy < 9);
    const inWhite = (cx >= 6 && cx < 10) || (cy >= 6 && cy < 10);
    const c = inBlue ? blue : inWhite ? white : red;
    data.set([c[0], c[1], c[2], 255], (y * W + x) * 4);
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Ship names, one per row of a 1024 x 512 sheet. */
function makeNameTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#18202c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  FERRY_NAMES.forEach((name, i) => {
    let size = 96;
    do { ctx.font = `700 ${size}px "Segoe UI", Arial, Helvetica, sans-serif`; size -= 4; } while (ctx.measureText(name).width > 980);
    ctx.fillText(name, 512, i * 128 + 66);
  });
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------------------------------------- shaders

/** Hash without sine, 0..1. */
const hash2 = (x, y) => {
  const a = fract(vec3(x, y, x).mul(0.1031));
  const b = a.add(dot(a, a.yzx.add(33.33)));
  return fract(b.x.add(b.y).mul(b.z));
};
/** 1 once a pattern of `period` metres is smaller than a few pixels. */
const farness = (footprint, period) => smoothstep(0.3, 0.8, footprint.div(period));
/** Coverage of a stripe centred at `centre` (in periods) with half width `half`, filtered; averages out far away. */
const lines = (t, centre, half, footprint, period) => {
  const w = footprint.div(period).clamp(0.002, 0.5);
  const d = abs(fract(t.sub(centre).add(0.5)).sub(0.5));
  const near = float(1).sub(smoothstep(float(half).sub(w), float(half).add(w), d));
  return mix(near, float(half * 2), farness(footprint, period));
};

function makeSurfaceNode(noiseTex) {
  return Fn(() => {
    const data = attribute('aData', 'vec3');
    const kind = floor(data.x.add(0.5)).toVar();
    const seed = data.y;
    const p = uv().toVar();
    const fw = max(fwidth(p), vec2(1e-5)).toVar();
    // All texture lookups happen before the branches.
    const nA = texture(noiseTex, p.mul(0.067).add(vec2(seed.mul(0.37), seed.mul(0.61)))).toVar();
    const nB = texture(noiseTex, p.mul(0.41).add(vec2(seed.mul(0.13), seed.mul(0.29)))).toVar();
    const nC = texture(noiseTex, p.mul(2.1).add(seed.mul(0.77))).toVar();
    const nS = texture(noiseTex, p.mul(vec2(0.83, 0.085)).add(seed.mul(0.71))).toVar();     // vertical streaks
    const nG = texture(noiseTex, p.mul(vec2(0.21, 2.6)).add(seed.mul(0.31))).toVar();       // grain along u
    const nH = texture(noiseTex, p.mul(vec2(1.9, 0.34)).add(seed.mul(0.53))).toVar();       // straw
    const nL = texture(noiseTex, p.mul(vec2(0.9, 3.4)).add(seed)).toVar();                  // bark lenticels
    const col = vec3(attribute('color', 'vec3')).toVar();
    const rough = float(0.72).toVar();
    const useShade = float(1).toVar();

    const weather = () => {
      col.mulAssign(mix(float(0.9), float(1.07), nA.r));
      col.mulAssign(mix(float(0.93), float(1.02), smoothstep(0.25, 0.75, nS.g)));
      // splash and moss grime low on the wall
      col.mulAssign(mix(vec3(0.74, 0.76, 0.68), vec3(1), smoothstep(0.0, 0.95, p.y.add(nB.g.sub(0.5).mul(0.7)))));
    };

    If(kind.lessThan(0.5), () => {                                       // paint
      col.mulAssign(nB.r.mul(0.1).add(0.95));
      col.mulAssign(nS.g.mul(0.06).add(0.97));
      rough.assign(0.66);
    }).ElseIf(kind.lessThan(1.5), () => {                                // lapped horizontal clapboard
      const t = p.y.div(0.17);
      const shadow = lines(t, 0.91, 0.085, fw.y, float(0.17));
      const lip = lines(t, 0.07, 0.055, fw.y, float(0.17));
      const tone = hash2(floor(t), seed.mul(17)).sub(0.5).mul(0.075).mul(farness(fw.y, float(0.17)).oneMinus());
      col.mulAssign(shadow.mul(-0.34).add(lip.mul(0.07)).add(tone).add(1.025));
      weather();
      rough.assign(0.7);
    }).ElseIf(kind.lessThan(2.5), () => {                                // vertical board and batten
      const t = p.x.div(0.23);
      const batten = lines(t, 0.0, 0.15, fw.x, float(0.23));
      const edge = lines(t, 0.205, 0.048, fw.x, float(0.23));
      const tone = hash2(floor(t.add(0.15)), seed.mul(29)).sub(0.5).mul(0.14).mul(farness(fw.x, float(0.23)).oneMinus());
      col.mulAssign(batten.mul(0.08).sub(edge.mul(0.34)).add(tone).add(1.01));
      col.mulAssign(nG.r.mul(0.04).add(0.98));
      weather();
      rough.assign(0.76);
    }).ElseIf(kind.lessThan(3.5), () => {                                // slate
      const row = floor(p.y.div(0.21));
      const t = p.x.div(0.27).add(row.mul(0.5)).add(hash2(row, seed).mul(0.3));
      const tone = hash2(floor(t), row.add(seed.mul(91)));
      const far = farness(fw.y, float(0.21));
      col.mulAssign(mix(tone.mul(0.56).add(0.72), float(1), far));
      col.mulAssign(mix(vec3(1), vec3(1.2, 1.08, 0.9), step(0.8, tone).mul(far.oneMinus())));
      col.mulAssign(lines(p.y.div(0.21), 0.08, 0.085, fw.y, float(0.21)).mul(-0.4).add(1.07));
      col.mulAssign(lines(t, 0.0, 0.035, fw.x, float(0.27)).mul(-0.25).add(1.02));
      col.mulAssign(nB.g.mul(0.3).add(0.85));
      col.mulAssign(nA.r.mul(0.24).add(0.88));
      col.assign(mix(col, vec3(0.05, 0.062, 0.022), smoothstep(0.6, 0.82, nA.g).mul(smoothstep(0.5, 0.75, nB.r)).mul(0.7)));
      rough.assign(0.6);
    }).ElseIf(kind.lessThan(4.5), () => {                                // clay pantiles
      const tx = p.x.div(0.24);
      const farX = farness(fw.x, float(0.24));
      const farY = farness(fw.y, float(0.34));
      // each course ends in a row of rounded noses, and old courses sag a little out of true
      const course = p.y.div(0.34).add(cos(tx.mul(6.2831853)).mul(0.11).mul(farX.oneMinus())).add(nB.g.sub(0.5).mul(0.22));
      const row = floor(course);
      const tone = hash2(floor(tx), row.add(seed.mul(57)));
      col.mulAssign(cos(tx.mul(6.2831853)).mul(0.11).mul(farX.oneMinus()).add(1.0));
      col.mulAssign(lines(tx, 0.5, 0.06, fw.x, float(0.24)).mul(-0.18).add(1.02));
      col.mulAssign(lines(course, 0.06, 0.085, fw.y, float(0.34)).mul(-0.46).add(1.08));
      col.mulAssign(mix(tone.mul(0.3).add(0.85), float(1), max(farX, farY)));
      col.mulAssign(mix(vec3(1), vec3(1.22, 1.05, 0.84), step(0.82, tone).mul(farY.oneMinus())));
      // a century of weather: broad soot-dark and sun-faded patches, ochre lichen, moss in the damp runs
      col.mulAssign(float(1).sub(smoothstep(0.42, 0.78, nA.r).mul(0.4)));
      col.assign(mix(col, col.mul(vec3(1.3, 1.16, 0.96)), smoothstep(0.58, 0.8, nA.a).mul(0.6)));
      col.mulAssign(nB.r.mul(0.42).add(0.8));
      col.assign(mix(col, vec3(0.36, 0.22, 0.045), smoothstep(0.62, 0.8, nC.b).mul(smoothstep(0.5, 0.68, nB.r)).mul(0.6)));
      col.assign(mix(col, vec3(0.045, 0.058, 0.016), smoothstep(0.56, 0.82, nS.g).mul(smoothstep(0.46, 0.76, nB.b)).mul(0.7)));
      rough.assign(0.82);
    }).ElseIf(kind.lessThan(5.5), () => {                                // turf roof
      col.mulAssign(nB.g.mul(0.8).add(0.6));
      col.assign(mix(col, vec3(0.17, 0.12, 0.04), smoothstep(0.52, 0.74, nA.r).mul(0.8)));
      col.mulAssign(nC.g.mul(0.62).add(0.68));
      col.mulAssign(nH.b.mul(0.3).add(0.85));
      rough.assign(0.97);
    }).ElseIf(kind.lessThan(6.5), () => {                                // stone work
      const q = p.add(nB.xy.sub(0.5).mul(0.16));
      const row = floor(q.y.div(0.31));
      const t = q.x.div(0.58).add(hash2(row, seed.add(3)).mul(4.0));
      const tone = hash2(floor(t), row.add(seed.mul(13)));
      const far = farness(fw.y, float(0.31));
      col.mulAssign(mix(tone.mul(0.62).add(0.68), float(1), far));
      col.mulAssign(mix(vec3(1), vec3(1.14, 1.03, 0.88), step(0.7, tone).mul(far.oneMinus())));
      const mortar = max(lines(q.y.div(0.31), 0.0, 0.065, fw.y, float(0.31)), lines(t, 0.0, 0.035, fw.x, float(0.58)));
      col.mulAssign(mortar.mul(-0.55).add(1.1));
      col.assign(mix(col, vec3(0.3, 0.33, 0.24), smoothstep(0.64, 0.8, nB.b).mul(0.45)));
      col.mulAssign(nC.r.mul(0.4).add(0.8));
      col.mulAssign(nA.g.mul(0.3).add(0.85));
      rough.assign(0.92);
    }).ElseIf(kind.lessThan(7.5), () => {                                // weathered planks (running along u)
      const t = p.y.div(0.19);
      const board = floor(t);
      const tone = hash2(board, floor(p.x.div(2.6).add(hash2(board, seed))).add(seed));
      col.mulAssign(mix(tone.mul(0.42).add(0.79), float(1), farness(fw.y, float(0.19))));
      col.mulAssign(nG.b.mul(0.34).add(0.83));
      col.mulAssign(nB.r.mul(0.28).add(0.86));
      col.mulAssign(lines(t, 0.0, 0.045, fw.y, float(0.19)).mul(-0.58).add(1.04));
      rough.assign(0.86);
    }).ElseIf(kind.lessThan(8.5), () => {                                // standing seam sheet metal
      const t = p.x.div(0.52);
      col.mulAssign(lines(t, 0.0, 0.035, fw.x, float(0.52)).mul(0.3).sub(lines(t, 0.08, 0.04, fw.x, float(0.52)).mul(0.3)).add(1.0));
      col.mulAssign(nB.r.mul(0.2).add(0.9));
      col.mulAssign(nA.r.mul(0.2).add(0.9));
      col.assign(mix(col, vec3(0.19, 0.072, 0.024), smoothstep(0.66, 0.84, nA.g).mul(smoothstep(0.45, 0.75, nS.g)).mul(0.4)));
      rough.assign(0.46);
    }).ElseIf(kind.lessThan(9.5), () => {                                // gravel road; data.z = distance to edge
      col.mulAssign(nC.g.mul(0.5).add(0.74));
      col.mulAssign(smoothstep(0.66, 0.86, nB.b).mul(0.2).add(0.96));
      col.mulAssign(nA.r.mul(0.26).add(0.87));
      const rut = float(1).sub(smoothstep(0.12, 0.42, abs(data.z.sub(0.85))));
      col.mulAssign(rut.mul(0.17).mul(step(data.z, 4.0)).add(1.0));
      const verge = smoothstep(0.02, 0.5, data.z.add(nB.g.sub(0.5).mul(0.75)));
      col.assign(mix(vec3(0.07, 0.1, 0.028).mul(nC.r.mul(0.7).add(0.65)), col, verge));
      useShade.assign(0.0);
      rough.assign(0.96);
    }).ElseIf(kind.lessThan(10.5), () => {                               // mown grass
      col.mulAssign(nB.g.mul(0.62).add(0.7));
      col.mulAssign(mix(vec3(1), vec3(1.38, 1.16, 0.62), smoothstep(0.52, 0.78, nA.r)));
      col.mulAssign(nC.r.mul(0.5).add(0.76));
      useShade.assign(0.0);
      rough.assign(0.97);
    }).ElseIf(kind.lessThan(11.5), () => {                               // lamp lens
      col.mulAssign(0.35);
      rough.assign(0.3);
    }).ElseIf(kind.lessThan(12.5), () => {                               // welded ship plate
      const seam = max(lines(p.y.div(1.45), 0.5, 0.008, fw.y, float(1.45)), lines(p.x.div(3.2), 0.5, 0.004, fw.x, float(3.2)));
      col.mulAssign(seam.mul(-0.28).add(1.0));
      col.mulAssign(nA.g.mul(0.14).add(0.93));
      const rust = smoothstep(0.64, 0.84, nS.g).mul(smoothstep(0.46, 0.74, nB.r));
      col.assign(mix(col, vec3(0.2, 0.075, 0.022), rust.mul(0.32)));
      col.mulAssign(nS.r.mul(0.1).add(0.95));
      rough.assign(0.42);
    }).ElseIf(kind.lessThan(13.5), () => {                               // steel deck
      col.mulAssign(nC.r.mul(0.3).add(0.85));
      col.mulAssign(nA.r.mul(0.3).add(0.84));
      useShade.assign(0.0);
      rough.assign(0.82);
    }).ElseIf(kind.lessThan(14.5), () => {                               // brick
      const row = floor(p.y.div(0.08));
      const t = p.x.div(0.24).add(row.mul(0.5));
      col.mulAssign(mix(hash2(floor(t), row).mul(0.4).add(0.8), float(1), farness(fw.y, float(0.08))));
      const mortar = max(lines(p.y.div(0.08), 0.0, 0.09, fw.y, float(0.08)), lines(t, 0.0, 0.035, fw.x, float(0.24)));
      col.assign(mix(col, vec3(0.29, 0.26, 0.22), mortar.mul(0.65)));
      col.mulAssign(nB.r.mul(0.3).add(0.85));
      rough.assign(0.9);
    }).ElseIf(kind.lessThan(15.5), () => {                               // round logs
      const t = p.y.div(0.25);
      const round = sin(fract(t).mul(3.14159265));
      col.mulAssign(mix(round.mul(0.62).add(0.56), float(0.95), farness(fw.y, float(0.25))));
      col.mulAssign(lines(t, 0.0, 0.05, fw.y, float(0.25)).mul(-0.5).add(1.05));
      col.mulAssign(nG.b.mul(0.5).add(0.74));
      col.mulAssign(nB.g.mul(0.28).add(0.86));
      rough.assign(0.86);
    }).ElseIf(kind.lessThan(16.5), () => {                               // hay on the drying rack
      col.mulAssign(nH.b.mul(0.95).add(0.5));
      col.mulAssign(nB.g.mul(0.42).add(0.78));
      col.assign(mix(col, col.mul(vec3(0.7, 0.9, 0.6)), smoothstep(0.5, 0.75, nA.r)));
      rough.assign(1.0);
    }).ElseIf(kind.lessThan(17.5), () => {                               // wool
      col.mulAssign(nC.r.mul(0.34).add(0.74));
      col.mulAssign(nB.b.mul(0.24).add(0.9));
      useShade.assign(0.0);
      rough.assign(1.0);
    }).ElseIf(kind.lessThan(18.5), () => {                               // birch bark
      const dash = smoothstep(0.6, 0.72, nL.g);
      col.mulAssign(nB.r.mul(0.2).add(0.9));
      col.assign(mix(col, vec3(0.03, 0.027, 0.023), dash.mul(float(1).sub(farness(fw.y, float(0.3)).mul(0.7)))));
      col.assign(mix(col, vec3(0.045, 0.04, 0.03), smoothstep(0.58, 0.74, nB.g).mul(float(1).sub(smoothstep(0.3, 1.8, p.y)))));
      useShade.assign(0.0);
      rough.assign(0.85);
    }).ElseIf(kind.lessThan(19.5), () => {                               // sawn log end; data.z = radius
      const r = length(p);
      col.mulAssign(sin(r.mul(210.0).add(nC.r.mul(3.0))).mul(0.09).add(0.95));
      col.mulAssign(nB.r.mul(0.3).add(0.85));
      col.assign(mix(col, col.mul(0.34), smoothstep(data.z.mul(0.74), data.z.mul(0.92), r)));
      useShade.assign(0.0);
      rough.assign(0.85);
    }).Else(() => {                                                      // car paint
      useShade.assign(0.0);
      rough.assign(0.26);
    });

    // Soft shade just under eaves and gable boards (data.z = distance below the top of the wall).
    col.mulAssign(mix(float(1), mix(float(0.64), float(1), smoothstep(0.0, 0.62, data.z)), useShade));
    return vec4(col, rough);
  })();
}

function lampEmissive(atmosphere) {
  const data = attribute('aData', 'vec3');
  const isLamp = step(abs(data.x.sub(K.LAMP)), 0.4);
  return attribute('color', 'vec3').mul(isLamp).mul(smoothstep(0.16, 0.85, atmosphere.uniforms.lamps).mul(6.0).add(0.04));
}

function lit(material) {
  material.userData.horizonNode = sunVisNode;
  return material;
}

let cache = null;

/** The shared materials. Built once, from the first atmosphere passed in. */
export function getMaterials(atmosphere) {
  if (cache) return cache;
  const noise = makeNoiseTexture();
  const leaves = makeLeafTexture(0.4);
  const flagTex = makeFlagTexture();
  const names = makeNameTexture();
  const u = atmosphere.uniforms;

  // The morning thrown back off the bright sky and the sunlit walls down toward the sunrise: warm on whatever
  // faces that way and a little of it everywhere, so a gable in shade keeps its colour.
  const valleyFill = (albedo) => {
    const toward = normalize(vec3(u.sunDir.x, 0.22, u.sunDir.z));
    const warm = pow(dot(normalWorld, toward).mul(0.5).add(0.5).clamp(0, 1), 2);
    return albedo.mul(u.bounce.mul(warm.mul(1.5).add(0.45)).add(u.horizonSun.mul(0.035)));
  };

  // The morning haze lying in the fjord, the same that lies over the rock and woods behind: without it the
  // houses stand out crisper and brighter than anything round them, like models set down on the picture.
  // (A little less of it than the wall takes: the houses are small, and must still read.)
  const veil = valleyHaze(atmosphere);
  const air = { amount: veil.amount.mul(0.55), color: veil.color };

  const surfaceLike = (name, extra = {}) => {
    const m = lit(new THREE.MeshStandardNodeMaterial({ metalness: 0, ...extra }));
    const s = makeSurfaceNode(noise);
    m.colorNode = vec4(s.xyz.mul(air.amount.oneMinus()), 1.0);
    m.roughnessNode = s.w;
    m.emissiveNode = lampEmissive(atmosphere).add(valleyFill(s.xyz)).mul(air.amount.oneMinus()).add(air.color.mul(air.amount));
    m.name = name;
    return m;
  };
  const surface = surfaceLike('settlement-surface');
  // Roads, yards and lawns lie a few centimetres above the host terrain.
  const ground = surfaceLike('settlement-ground', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });

  // Window glass: mullions drawn in the shader (clean at any distance), warm rooms behind it at dawn.
  const glass = lit(new THREE.MeshStandardNodeMaterial());
  glass.name = 'settlement-glass';
  {
    const q = uv();
    const pane = attribute('aPane', 'vec4');        // width m, height m, columns, rows
    const glow = attribute('aLit', 'vec2');         // strength, seed (negative seed: plain glass, no curtains)
    const parts = Fn(() => {
      const metres = max(fwidth(q).mul(pane.xy), vec2(1e-4)).toVar();
      const bar = (coord, cells, size, fp) => {
        const d = abs(fract(coord.mul(cells).add(0.5)).sub(0.5)).mul(size.div(cells));
        return float(1).sub(smoothstep(float(0.017).sub(fp), float(0.017).add(fp), d));
      };
      const edge = min(min(q.x, q.x.oneMinus()).mul(pane.x), min(q.y, q.y.oneMinus()).mul(pane.y));
      const near = max(max(bar(q.x, pane.z, pane.x, metres.x), bar(q.y, pane.w, pane.y, metres.y)),
        float(1).sub(smoothstep(float(0.05).sub(metres.x), float(0.05).add(metres.x), edge)));
      const average = pane.z.div(pane.x).add(pane.w.div(pane.y)).mul(0.028).add(float(0.065).div(pane.x)).clamp(0.0, 0.5);
      const mullion = mix(near, average, smoothstep(0.028, 0.1, max(metres.x, metres.y))).toVar();
      // only homes have curtains: not cars, boats, the ferry or the church
      const hasCurtain = step(0.42, fract(glow.y.mul(7.31))).mul(step(0.0, glow.y));
      const side = float(1).sub(smoothstep(0.17, 0.26, min(q.x, q.x.oneMinus()).add(q.y.mul(q.y).mul(0.12)).sub(0.04)));
      const valance = smoothstep(0.82, 0.86, q.y.add(sin(q.x.mul(19)).mul(0.012)));
      const curtain = max(side, valance).mul(hasCurtain).toVar();
      return vec3(mullion, curtain, 0);
    })();
    const mullion = parts.x;
    const curtain = parts.y;
    const dark = mix(vec3(0.012, 0.017, 0.022), vec3(0.03, 0.042, 0.052), smoothstep(0.2, 0.95, q.y));
    const pale = mix(dark, vec3(0.2, 0.185, 0.155), curtain.mul(0.75));
    glass.colorNode = vec4(mix(pale, attribute('color', 'vec3'), mullion).mul(air.amount.oneMinus()), 1.0);
    glass.roughnessNode = mix(float(0.07), float(0.62), mullion);
    glass.metalnessNode = mix(float(0.42), float(0.0), max(mullion, curtain.mul(0.6)));
    const warm = mix(vec3(1.0, 0.5, 0.15), vec3(1.0, 0.72, 0.42), fract(glow.y.mul(3.7)));
    const room = mix(float(1.0), float(0.5), q.y).mul(sin(q.x.mul(3.1).add(glow.y.mul(40))).mul(0.18).add(0.9));
    const lampsOn = smoothstep(0.18, 0.85, u.lamps);
    glass.emissiveNode = warm.mul(room.mul(mix(float(1), float(0.55), curtain))).mul(glow.x).mul(lampsOn)
      .mul(mullion.mul(0.85).oneMinus()).mul(3.1).mul(air.amount.oneMinus()).add(air.color.mul(air.amount));
  }

  // Leaf, needle and grass cards: crowns are shaded as volumes (normals point out of the crown).
  const foliage = lit(new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.84, metalness: 0 }));
  foliage.name = 'settlement-foliage';
  {
    const leaf = texture(leaves, uv());
    const tint = attribute('color', 'vec3');
    foliage.colorNode = vec4(leaf.rgb.mul(tint).mul(air.amount.oneMinus()), leaf.a);
    foliage.alphaTest = 0.4;
    foliage.alphaToCoverage = true;
    foliage.normalNode = transformNormalToView(normalLocal).toVarying('v_leafNormal').normalize();
    // Light coming through the leaves when looking toward the sun.
    const look = normalize(positionWorld.sub(cameraPosition));
    const through = pow(max(dot(look, u.sunDir), 0.0), 5.0);
    foliage.emissiveNode = leaf.rgb.mul(tint).mul(u.sunColor).mul(u.sunIntensity).mul(through).mul(u.sunVisible)
      .mul(sunVisNode).mul(0.065).add(leaf.rgb.mul(tint).mul(u.bounce.mul(0.4))).mul(air.amount.oneMinus()).add(air.color.mul(air.amount));
  }

  const flag = lit(new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.78, metalness: 0 }));
  flag.name = 'settlement-flag';
  {
    const wind = uniform(0.4).onObjectUpdate(({ object }) => object.userData.flagWind ?? 0.4);
    const wave = attribute('aWave', 'vec4');        // sideways direction, phase
    const along = uv().x;
    const a = sin(along.mul(8.2).sub(uTime.mul(wind.mul(6).add(3.2))).add(wave.w)).mul(wind.mul(0.09).add(0.07));
    const b = sin(along.mul(15.5).sub(uTime.mul(wind.mul(8).add(4.6))).add(wave.w.mul(1.7))).mul(0.028);
    const lift = sin(along.mul(5.1).sub(uTime.mul(2.3)).add(wave.w)).mul(0.04);
    flag.positionNode = positionLocal.add(wave.xyz.mul(a.add(b)).mul(along)).add(vec3(0, 1, 0).mul(lift.mul(along)));
    flag.colorNode = vec4(texture(flagTex, uv()).rgb, 1.0);
    flag.emissiveNode = texture(flagTex, uv()).rgb.mul(u.sunColor).mul(u.sunIntensity).mul(u.sunVisible).mul(sunVisNode).mul(0.012);
  }

  // Wood smoke: soft puffs that rise from each chimney, lean with the morning air and fade.
  const smoke = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  smoke.name = 'settlement-smoke';
  {
    const source = attribute('aSmoke', 'vec4');     // chimney top, phase
    const age = fract(uTime.mul(0.072).add(source.w));
    const phase = source.w.mul(47.0);
    const wobble = vec3(sin(uTime.mul(0.55).add(phase).add(age.mul(8))), 0.0, cos(uTime.mul(0.41).add(phase.mul(0.7)).add(age.mul(6)))).mul(age.mul(0.42));
    const drift = vec3(pow(age, 1.6).mul(5.2), age.mul(7.2).sub(age.mul(age).mul(2.0)), pow(age, 1.5).mul(1.4));
    smoke.positionNode = source.xyz.add(drift).add(wobble);
    smoke.scaleNode = vec2(pow(age, 0.72).mul(2.7).add(0.34));
    smoke.rotationNode = phase.add(age.mul(1.4));
    const r = length(uv().sub(0.5)).mul(2.0);
    const n = texture(noise, uv().mul(0.55).add(vec2(source.w.mul(7.3), age.mul(0.18)))).g;
    const body = float(1).sub(smoothstep(0.12, 1.0, r.add(n.sub(0.5).mul(1.1))));
    smoke.opacityNode = body.mul(smoothstep(0.0, 0.06, age)).mul(pow(age.oneMinus(), 1.5)).mul(0.5);
    smoke.colorNode = mix(u.fogAway, vec3(0.62, 0.62, 0.64), 0.35).mul(u.sunVisible.mul(0.12).add(0.72))
      .add(u.sunColor.mul(u.sunIntensity).mul(u.sunVisible).mul(sunVisNode).mul(0.022));
  }

  // Sheep: the surface shader plus grazing heads.
  const sheep = surfaceLike('settlement-sheep');
  {
    const pivot = attribute('aPivot', 'vec4');      // neck pivot, phase
    const axis = attribute('aAxis', 'vec4');        // the animal's side axis, head weight
    const s = sin(uTime.mul(0.23).add(pivot.w.mul(6.2831)));
    const down = smoothstep(-0.35, 0.3, s);
    const munch = sin(uTime.mul(6.5).add(pivot.w.mul(31))).mul(0.045).mul(smoothstep(0.3, 0.6, s));
    const angle = down.mul(1.05).add(munch).mul(axis.w);
    const v = positionLocal.sub(pivot.xyz);
    const k = axis.xyz;
    sheep.positionNode = pivot.xyz.add(v.mul(cos(angle))).add(cross(k, v).mul(sin(angle))).add(k.mul(dot(k, v)).mul(cos(angle).oneMinus()));
  }

  const decal = lit(new THREE.MeshStandardNodeMaterial({ roughness: 0.5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  decal.name = 'settlement-lettering';
  decal.colorNode = texture(names, uv());
  decal.alphaTest = 0.35;
  decal.alphaToCoverage = true;

  cache = { surface, ground, glass, foliage, flag, smoke, sheep, decal };
  return cache;
}
