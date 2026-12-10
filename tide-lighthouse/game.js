// 潮汐灯塔 · 守城塔防（Kit 0.10 / three r187）
// 玩法拓扑：俯视斜角海面中央一座灯塔，玩家左右转动扇形光束把漂来的发光水母推离并净化；
// 灯越亮稀有鱼群越多，但鱼群必须放行不能照射。荧光用于升级光束与布设自动浮标。
import * as THREE from "three";
import { loadAssets, createSkyDome, createStudioEnv } from "./vendor/flux-assets.js";

// ── 场地与手感常量 ──
const ARENA_R = 22;      // 水母出生半径
const BEAM_RANGE = 21;   // 光束射程
const HOLD_R = 20.4;     // 被推回后的最远半径（仍在光束射程内）
const TOWER_R = 2.4;     // 灯塔碰撞半径
const LAMP_Y = 8.3;      // 灯室高度
const TURN = 2.9;        // 光束转速（弧度/秒）
const BASE_HALF = 0.36;  // 初始光束半角
const BREAK_SEC = 3.2;   // 波间休整秒数
const START_GLOW = 80;   // 开局荧光
const MAX_FX = 160;
const MAX_SHADOWS = 72;

const ASSET_LIST = {
  "tower-stone": "assets/tower-stone.png",
  "reef-rock": "assets/reef-rock.png",
  "beam-rune": "assets/beam-rune.png",
  "range-ring": "assets/range-ring.png",
  "boss-ring": "assets/boss-ring.png",
  "beacon-crest": "assets/beacon-crest.png",
  "night-sky": "assets/night-sky.png",
  "purify-burst": "assets/purify-burst.png",
  shadow: "assets/shadow.png",
  purify: "assets/purify.wav",
  push: "assets/push.wav",
  koi: "assets/koi.wav",
  upgrade: "assets/upgrade.wav",
  buoy: "assets/buoy.wav",
  boss: "assets/boss.wav",
  alarm: "assets/alarm.wav",
  bgm: "assets/bgm.wav",
};

// ── 局内升级线（4 条）与自动浮标（2 种） ──
const LINES = [
  { id: "focus", key: "1", icon: "flame", label: "聚光强度", sub: "推力与净化", base: 35, growth: 1.45, max: 5 },
  { id: "lens", key: "2", icon: "radar", label: "灯罩宽度", sub: "覆盖角度", base: 35, growth: 1.45, max: 4 },
  { id: "oil", key: "3", icon: "potion", label: "灯油储备", sub: "灯火上限", base: 40, growth: 1.5, max: 4 },
  { id: "prism", key: "4", icon: "gem", label: "折射破甲", sub: "克制厚胶", base: 50, growth: 1.55, max: 4 },
];
const BUOY_DEFS = [
  { id: "warm", icon: "turret", label: "暖流浮标", sub: "范围减速", base: 90, growth: 1.6, max: 3, color: 0xfbbf24, radius: 5.2, slow: 0.45 },
  { id: "glow", icon: "bolt", label: "荧光伏标", sub: "范围净化", base: 110, growth: 1.6, max: 3, color: 0x38bdf8, radius: 4.6, dps: 15 },
];
const BUOY_SLOTS = [30, 150, 270, 90, 210, 330];
const BUOY_DIST = 9.2;

// ── 水母与访客生态 ──
const JELLY = {
  drifter:   { name: "浮光水母", hp: 30,  speed: 2.0, armor: 0,  reward: 5,   dmg: 8,  scale: 0.95, color: 0x38bdf8, glow: 0x7dd3fc },
  gel:       { name: "厚胶水母", hp: 85,  speed: 1.3, armor: 8,  reward: 10,  dmg: 14, scale: 1.3,  color: 0xa855f7, glow: 0xd8b4fe },
  sprinter:  { name: "疾潮水母", hp: 26,  speed: 3.8, armor: 0,  reward: 7,   dmg: 6,  scale: 0.85, color: 0x34d399, glow: 0xa7f3d0 },
  leaper:    { name: "跃浪水母", hp: 42,  speed: 2.8, armor: 0,  reward: 9,   dmg: 9,  scale: 1.05, color: 0xf472b6, glow: 0xfbcfe8 },
  splitter:  { name: "分裂水母", hp: 55,  speed: 1.6, armor: 2,  reward: 8,   dmg: 10, scale: 1.15, color: 0xfbbf24, glow: 0xfde68a },
  mini:      { name: "幼体水母", hp: 14,  speed: 2.2, armor: 0,  reward: 3,   dmg: 4,  scale: 0.6,  color: 0xfde68a, glow: 0xfef3c7 },
  leviathan: { name: "潮汐巨母", hp: 650, speed: 0.9, armor: 12, reward: 600, dmg: 45, scale: 2.7,  color: 0xe879f9, glow: 0xf5d0fe },
};
const KOI = { name: "稀有鱼群", speed: 2.4, reward: 150, heal: 12 };

// 3 阶段 12 波：arcs 为洋流方向（度），水母沿洋流成群漂来
const WAVES = [
  { stage: 1, gap: 0.42, arcs: [0], list: [["drifter", 6]] },
  { stage: 1, gap: 0.42, arcs: [0, 180], list: [["drifter", 6], ["gel", 2]] },
  { stage: 1, gap: 0.42, arcs: [90, 270], list: [["drifter", 7], ["gel", 3]] },
  { stage: 1, gap: 0.40, arcs: [45, 225], list: [["drifter", 8], ["gel", 3]] },
  { stage: 2, gap: 0.40, arcs: [0, 120, 240], list: [["drifter", 6], ["sprinter", 4]] },
  { stage: 2, gap: 0.40, arcs: [60, 240], list: [["drifter", 6], ["gel", 3], ["leaper", 3]] },
  { stage: 2, gap: 0.38, arcs: [0, 180], list: [["drifter", 6], ["sprinter", 4], ["splitter", 3]] },
  { stage: 2, gap: 0.38, arcs: [30, 150, 270], list: [["gel", 4], ["leaper", 4], ["splitter", 3], ["sprinter", 3]] },
  { stage: 3, gap: 0.36, arcs: [0, 120, 240], list: [["drifter", 8], ["sprinter", 5], ["leaper", 4]] },
  { stage: 3, gap: 0.36, arcs: [45, 165, 285], list: [["gel", 5], ["splitter", 4], ["leaper", 4]] },
  { stage: 3, gap: 0.34, arcs: [0, 90, 180, 270], list: [["sprinter", 6], ["gel", 4], ["splitter", 4], ["leaper", 4]] },
  { stage: 3, gap: 0.40, arcs: [0, 180], list: [["leviathan", 1], ["drifter", 8], ["gel", 4]] },
];

const COLORS = {
  bg: 0x06122a, fog: 0x071630, sea: 0x0b2c4d, seaDeep: 0x061a33,
  tower: 0xe2e8f0, towerDark: 0x475569, roof: 0x0f766e, lamp: 0xfde047,
  beam: 0xffe9a8, koi: 0xfda4af, rock: 0x1e293b,
};

// ── 运行时状态 ──
let K = null;
let renderer, scene, camera, raycaster, baseCamPos = new THREE.Vector3();
let assets = null;
let beamGroup, beamFan, beamCone, lampCore, lampHalo, seaRings = [], bossRing = null;
let shadowMesh, fxMesh, burstPool = [];
let jellies = [], kois = [], buoys = [], particles = [], bursts = [];
let geoCache = {};
let lv = { focus: 0, lens: 0, oil: 0, prism: 0 };
let buoyCount = { warm: 0, glow: 0 };
let score = 0, lamp = 100, glow = START_GLOW, wave = 1, stage = 1;
let waveT = 0, spawnIdx = 0, spawnT = 0.35, breakT = 0, elapsed = 0, spawnList = [];
let beamAng = -Math.PI / 2, botAng = null, botAcc = 0, botLast = 0, panelOpen = false;
let lastAim = new THREE.Vector2();
let purified = 0, koiReleased = 0, koiScared = 0, combo = 0, comboT = 0;
let koiT = 9, alarmT = 0, bossRef = null, summonT = 0;
let lampMaxCache = 100;
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitP = new THREE.Vector3(), tmpV = new THREE.Vector3(), tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpC = new THREE.Color();
const anchor = new THREE.Vector3(0, 0, 0);

// ── 小工具 ──
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function mat(x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz));
}
function mergeParts(parts) {
  let total = 0;
  const list = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (p.m) g.applyMatrix4(p.m);
    total += g.attributes.position.count;
    return g;
  });
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return out;
}
function fanGeo(half, range, y, seg) {
  const pos = [];
  for (let i = 0; i < seg; i++) {
    const a0 = -half + (i / seg) * half * 2, a1 = -half + ((i + 1) / seg) * half * 2;
    pos.push(0, y, 0, Math.cos(a0) * range, y, -Math.sin(a0) * range, Math.cos(a1) * range, y, -Math.sin(a1) * range);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
function coneGeo(half, range, apexY, seg) {
  const pos = [];
  for (let i = 0; i < seg; i++) {
    const a0 = -half + (i / seg) * half * 2, a1 = -half + ((i + 1) / seg) * half * 2;
    pos.push(0, apexY, 0, Math.cos(a0) * range, 0.05, -Math.sin(a0) * range, Math.cos(a1) * range, 0.05, -Math.sin(a1) * range);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
function makeBlobTexture() {
  const sz = 64, data = new Uint8Array(sz * sz * 4);
  for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) {
    const dx = (x + 0.5) / sz * 2 - 1, dy = (y + 0.5) / sz * 2 - 1;
    const fall = Math.max(0, 1 - Math.hypot(dx, dy) / 0.94);
    const o = (y * sz + x) * 4;
    data[o] = 2; data[o + 1] = 8; data[o + 2] = 20; data[o + 3] = Math.round(fall * fall * 150);
  }
  const tex = new THREE.DataTexture(data, sz, sz, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}
function projectToNdc(pos, yOff) {
  tmpV.set(pos.x, pos.y + yOff, pos.z).project(camera);
  return { x: tmpV.x, y: tmpV.y };
}

// ── 水母造型：伞盖 + 触须 + 发光核，合并为单个网格 ──
function bellProfile() {
  const pts = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    pts.push(new THREE.Vector2(Math.sin(t * 1.75) * 0.62, Math.cos(t * 1.75) * 0.46));
  }
  return pts;
}
function jellyGeo(kind) {
  if (geoCache[kind]) return geoCache[kind];
  const parts = [];
  const bell = new THREE.LatheGeometry(bellProfile(), 18);
  if (kind === "splitter") {
    parts.push({ geo: bell, m: mat(-0.3, 0, 0, 0.78) });
    parts.push({ geo: bell, m: mat(0.3, 0, 0, 0.78) });
  } else if (kind === "mini") {
    parts.push({ geo: bell, m: mat(0, 0, 0, 0.9, 0.75, 0.9) });
  } else {
    parts.push({ geo: bell, m: mat(0, 0, 0) });
  }
  const tent = new THREE.CylinderGeometry(0.045, 0.012, 0.78, 5);
  const n = kind === "leviathan" ? 9 : kind === "gel" ? 6 : 5;
  const rad = kind === "leviathan" ? 0.5 : kind === "mini" ? 0.24 : 0.3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    parts.push({ geo: tent, m: mat(Math.cos(a) * rad, -0.4, Math.sin(a) * rad, 1, 1, 1, 0, 0, Math.cos(a) * 0.16) });
  }
  if (kind === "gel") parts.push({ geo: new THREE.TorusGeometry(0.61, 0.1, 6, 18), m: mat(0, -0.06, 0, 1, 1, 1, Math.PI / 2) });
  if (kind === "sprinter") {
    const fin = new THREE.ConeGeometry(0.16, 0.6, 5);
    parts.push({ geo: fin, m: mat(0, 0.1, 0.55, 1, 1, 1, Math.PI / 2) });
    parts.push({ geo: fin, m: mat(0, 0.1, -0.55, 1, 1, 1, -Math.PI / 2) });
  }
  if (kind === "leaper") {
    const wing = new THREE.BoxGeometry(0.5, 0.05, 0.22);
    parts.push({ geo: wing, m: mat(0.66, 0.12, 0, 1, 1, 1, 0, 0, 0.35) });
    parts.push({ geo: wing, m: mat(-0.66, 0.12, 0, 1, 1, 1, 0, 0, -0.35) });
  }
  if (kind === "leviathan") {
    const spike = new THREE.ConeGeometry(0.1, 0.42, 6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parts.push({ geo: spike, m: mat(Math.cos(a) * 0.36, 0.46, Math.sin(a) * 0.36, 1, 1, 1, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3) });
    }
  }
  parts.push({ geo: new THREE.SphereGeometry(kind === "leviathan" ? 0.26 : 0.2, 10, 8), m: mat(0, 0.1, 0) });
  const g = mergeParts(parts);
  geoCache[kind] = g;
  return g;
}
function koiGeo() {
  if (geoCache.koi) return geoCache.koi;
  const parts = [];
  const body = new THREE.ConeGeometry(0.16, 0.62, 8);
  const tail = new THREE.ConeGeometry(0.14, 0.3, 4);
  const offs = [[0, 0], [0.42, 0.3], [-0.38, 0.34], [0.16, -0.42], [-0.3, -0.36]];
  for (const [ox, oz] of offs) {
    parts.push({ geo: body, m: mat(ox, 0, oz, 1, 1, 1, 0, 0, -Math.PI / 2) });
    parts.push({ geo: tail, m: mat(ox - 0.42, 0, oz, 1, 1, 1, 0, 0, Math.PI / 2) });
  }
  const g = mergeParts(parts);
  geoCache.koi = g;
  return g;
}
function buoyGeo() {
  if (geoCache.buoy) return geoCache.buoy;
  const parts = [
    { geo: new THREE.CylinderGeometry(0.5, 0.62, 0.42, 12), m: mat(0, 0.21, 0) },
    { geo: new THREE.SphereGeometry(0.36, 12, 10), m: mat(0, 0.62, 0) },
    { geo: new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), m: mat(0, 1.15, 0) },
    { geo: new THREE.OctahedronGeometry(0.2, 0), m: mat(0, 1.7, 0) },
  ];
  const g = mergeParts(parts);
  geoCache.buoy = g;
  return g;
}

// ── 场景搭建 ──
function buildSea() {
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 320),
    new THREE.MeshStandardMaterial({ color: COLORS.sea, roughness: 0.2, metalness: 0.72 }));
  sea.rotation.x = -Math.PI / 2;
  scene.add(sea);
  const deep = new THREE.Mesh(
    new THREE.CircleGeometry(ARENA_R + 0.4, 64),
    new THREE.MeshStandardMaterial({ color: COLORS.seaDeep, roughness: 0.32, metalness: 0.6 }));
  deep.rotation.x = -Math.PI / 2; deep.position.y = 0.01;
  scene.add(deep);
  for (const r of [6, 11, 16]) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.06, r + 0.06, 64),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.16, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    scene.add(ring); seaRings.push(ring);
  }
  // 远海礁石剪影，增加纵深
  const rockMat = new THREE.MeshStandardMaterial({ color: COLORS.rock, roughness: 0.95, metalness: 0.05 });
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const spots = [[-34, -30, 5], [30, -34, 6], [-46, -8, 4], [44, -6, 4.5], [-20, -44, 5.5], [16, -46, 6.5]];
  for (const [x, z, s] of spots) {
    const m = new THREE.Mesh(rockGeo, rockMat);
    m.position.set(x, s * 0.3, z); m.scale.set(s * 1.5, s, s * 1.3); m.rotation.y = x;
    scene.add(m);
  }
  // 远海星云倒影
  const skyMat = assets.material("night-sky", { type: "basic", clamp: true, transparent: true, opacity: 0.5, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(190, 95), skyMat);
  sky.rotation.x = -Math.PI / 2; sky.position.set(0, 0.02, -52);
  scene.add(sky);
  // 光束射程刻度环
  const ring = assets.decalPlane("range-ring", { size: BEAM_RANGE * 2, opacity: 0.22, color: 0xfde047 });
  ring.position.y = 0.04;
  scene.add(ring);
}

function buildLighthouse() {
  const g = new THREE.Group();
  const stoneMat = assets.material("tower-stone", { repeat: 3, roughness: 0.78, metalness: 0.08, fallbackColor: 0xcbd5e1 });
  const reefMat = assets.material("reef-rock", { repeat: 2, roughness: 0.92, metalness: 0.05, fallbackColor: 0x334155 });
  const reef = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 4.3, 1.2, 14), reefMat);
  reef.position.y = 0.6; g.add(reef);
  const chunkGeo = new THREE.DodecahedronGeometry(0.9, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const c = new THREE.Mesh(chunkGeo, reefMat);
    c.position.set(Math.cos(a) * 3.9, 0.35, Math.sin(a) * 3.9);
    c.scale.set(1.2, 0.8, 1.1); c.rotation.set(a, a * 2, 0);
    g.add(c);
  }
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, 0.9, 20), stoneMat);
  plinth.position.y = 1.6; g.add(plinth);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.5, 5.4, 24), stoneMat);
  body.position.y = 4.75; g.add(body);
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55, metalness: 0.2 });
  for (const [y, r] of [[3.2, 1.36], [5.4, 1.16]]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 8, 28), bandMat);
    band.rotation.x = Math.PI / 2; band.position.y = y; g.add(band);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.35, 0.3, 24), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.4 }));
  gallery.position.y = 7.6; g.add(gallery);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 6, 28), new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.7 }));
  rail.rotation.x = Math.PI / 2; rail.position.y = 8.0; g.add(rail);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.86, 1.25, 20),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.72 }));
  glass.position.y = 8.35; g.add(glass);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.1, 20), new THREE.MeshStandardMaterial({ color: COLORS.roof, roughness: 0.5, metalness: 0.35 }));
  roof.position.y = 9.5; g.add(roof);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.2 }));
  cap.position.y = 10.12; g.add(cap);
  const crest = assets.decalPlane("beacon-crest", { size: 1.5, opacity: 0.95 });
  crest.rotation.x = 0; crest.position.set(0, 5.2, 1.24);
  g.add(crest);
  scene.add(g);
  // 灯芯与光晕跟随光束旋转
  lampCore = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfffbeb }));
  lampCore.position.y = LAMP_Y;
  lampHalo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.35, depthWrite: false }));
  lampHalo.position.y = LAMP_Y;
  scene.add(lampCore, lampHalo);
}

function buildBeam() {
  beamGroup = new THREE.Group();
  scene.add(beamGroup);
  beamFan = new THREE.Mesh(
    fanGeo(BASE_HALF, BEAM_RANGE, 0.07, 20),
    new THREE.MeshBasicMaterial({ color: COLORS.beam, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beamCone = new THREE.Mesh(
    coneGeo(BASE_HALF, BEAM_RANGE, LAMP_Y, 20),
    new THREE.MeshBasicMaterial({ color: COLORS.beam, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beamGroup.add(beamFan, beamCone);
  const lens = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.1, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  lens.rotation.z = -Math.PI / 2; lens.position.set(0.6, LAMP_Y, 0);
  beamGroup.add(lens);
}
function rebuildBeamGeo(half) {
  beamFan.geometry.dispose(); beamFan.geometry = fanGeo(half, BEAM_RANGE, 0.07, 20);
  beamCone.geometry.dispose(); beamCone.geometry = coneGeo(half, BEAM_RANGE, LAMP_Y, 20);
}

function buildPools() {
  const shadowGeo = new THREE.PlaneGeometry(1, 1); shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = assets.has("shadow")
    ? assets.material("shadow", { type: "basic", transparent: true, opacity: 0.6, depthWrite: false })
    : new THREE.MeshBasicMaterial({ map: makeBlobTexture(), transparent: true, depthWrite: false });
  shadowMesh = new THREE.InstancedMesh(shadowGeo, shadowMat, MAX_SHADOWS);
  fxMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_FX);
  for (const m of [shadowMesh, fxMesh]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
  for (let i = 0; i < 8; i++) {
    const sp = assets.sprite("purify-burst", { scale: 1.6, opacity: 0 });
    sp.visible = false; scene.add(sp); burstPool.push(sp);
  }
  bossRing = assets.decalPlane("boss-ring", { size: 7, opacity: 0.85 });
  bossRing.visible = false; scene.add(bossRing);
}

// ── 数值 ──
function beamStats() {
  const f = lv.focus, l = lv.lens;
  return {
    half: BASE_HALF + l * 0.11,
    dps: 30 * (1 + 0.35 * f),
    push: 3.4 * (1 + 0.22 * f),
    pierce: lv.prism * 3,
  };
}
function lampMax() { return 100 + 25 * lv.oil; }
function lineCost(def, level) { return Math.round(def.base * Math.pow(def.growth, level)); }
function brightLevel() { return Math.min(5, Math.floor(purified / 12)); }
function comboMult() { return 1 + Math.min(combo, 20) * 0.05; }

// ── 实体 ──
function spawnJelly(typeId, ang, r) {
  const def = JELLY[typeId] || JELLY.drifter;
  const hpScale = 1 + (wave - 1) * 0.08;
  const material = new THREE.MeshStandardMaterial({
    color: def.color, emissive: def.glow, emissiveIntensity: 0.75,
    roughness: 0.32, metalness: 0.08, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(jellyGeo(typeId), material);
  mesh.scale.setScalar(def.scale);
  mesh.position.set(Math.cos(ang) * r, 0.55, Math.sin(ang) * r);
  scene.add(mesh);
  const e = {
    typeId, def, mesh, material, a: ang, r, x: mesh.position.x, z: mesh.position.z,
    hp: Math.round(def.hp * hpScale), maxHp: Math.round(def.hp * hpScale), armor: def.armor,
    hitT: 0, slowT: 0, slowVal: 0, dead: false, phase: Math.random() * 6.28, air: false, summonT: 4.5,
  };
  jellies.push(e);
  if (typeId === "leviathan") { bossRef = e; bossRing.visible = true; }
  return e;
}
function removeJelly(e) {
  if (e.dead) return;
  e.dead = true;
  scene.remove(e.mesh);
  e.material.dispose();
  if (bossRef === e) { bossRef = null; bossRing.visible = false; }
}
function spawnKoi(ang) {
  const material = new THREE.MeshStandardMaterial({
    color: COLORS.koi, emissive: 0xfda4af, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.25, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(koiGeo(), material);
  mesh.scale.setScalar(1.25);
  const k = { mesh, material, a: ang, r: ARENA_R, x: 0, z: 0, scare: 0, state: "in", dead: false, phase: Math.random() * 6.28 };
  k.x = Math.cos(ang) * k.r; k.z = Math.sin(ang) * k.r;
  mesh.position.set(k.x, 0.3, k.z);
  scene.add(mesh);
  kois.push(k);
  K.banner("稀有鱼群出现，收光放行", 1.2, { icon: "star" });
  return k;
}
function removeKoi(k) {
  if (k.dead) return;
  k.dead = true;
  scene.remove(k.mesh);
  k.material.dispose();
}
function placeBuoy(typeId) {
  const def = BUOY_DEFS.find((d) => d.id === typeId);
  const idx = buoys.length;
  const ang = (BUOY_SLOTS[idx % BUOY_SLOTS.length] * Math.PI) / 180;
  const material = new THREE.MeshStandardMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.7, roughness: 0.35, metalness: 0.35 });
  const mesh = new THREE.Mesh(buoyGeo(), material);
  const x = Math.cos(ang) * BUOY_DIST, z = Math.sin(ang) * BUOY_DIST;
  mesh.position.set(x, 0, z);
  const decal = assets.decalPlane("beam-rune", { size: def.radius * 2, opacity: 0.55, color: def.color });
  decal.position.set(x, 0.05, z);
  scene.add(mesh, decal);
  buoys.push({ typeId, def, mesh, material, decal, x, z, pulse: Math.random() * 6.28 });
}
function clearBuoys() {
  for (const b of buoys) { scene.remove(b.mesh); scene.remove(b.decal); b.material.dispose(); }
  buoys = [];
}

function spawnFx(x, y, z, color, count, speed, size) {
  for (let i = 0; i < count && particles.length < MAX_FX; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.35 + Math.random() * 0.8);
    particles.push({ x, y, z, vx: Math.cos(a) * s, vy: 1.2 + Math.random() * 2.6, vz: Math.sin(a) * s, life: 0.4 + Math.random() * 0.3, maxLife: 0.7, size, color });
  }
}
function spawnBurst(x, y, z, scale) {
  const sp = burstPool.find((s) => !s.visible);
  if (!sp) return;
  sp.position.set(x, y, z);
  sp.scale.setScalar(1.2 * scale);
  sp.material.opacity = 0.95;
  sp.visible = true;
  bursts.push({ sp, life: 0.34, maxLife: 0.34, scale: 1.2 * scale });
}

// ── 得分与经济 ──
function addScore(delta, tag) {
  const d = Math.max(0, Math.round(delta));
  score += d;
  K.addScore(d, tag);
}
function gainGlow(amount) { glow += Math.max(0, Math.round(amount * K.knob("glowRate"))); }

function purifyJelly(e) {
  const pos = e.mesh.position.clone();
  const isBoss = e.typeId === "leviathan";
  const def = e.def;
  removeJelly(e);
  purified += 1;
  combo += 1; comboT = 3.5;
  gainGlow(def.reward);
  addScore(isBoss ? def.reward : Math.round(def.reward * comboMult()), isBoss ? "boss" : "purify");
  spawnFx(pos.x, pos.y + 0.2, pos.z, def.color, isBoss ? 34 : 9, isBoss ? 7 : 4.2, isBoss ? 0.4 : 0.24);
  spawnBurst(pos.x, pos.y + 0.4, pos.z, def.scale);
  const ndc = projectToNdc(pos, 0.9);
  K.floatText(`+${def.reward}`, ndc.x, ndc.y, { coord: "ndc", color: "#7dd3fc", mergeKey: "p" + purified });
  if (isBoss) {
    K.shake(0.8); K.flash("rgba(253,224,71,.35)", 0.45);
    assets.play("boss", { volume: 0.6, fallback: "horn" });
    K.sfx("explode", { volume: 0.8 });
  } else {
    assets.play("purify", { volume: 0.45, fallback: "hit" });
  }
  if (e.typeId === "splitter") {
    for (const off of [-0.22, 0.22]) spawnJelly("mini", e.a + off, Math.min(HOLD_R, e.r + 0.4));
  }
  K.emit("purify", { type: e.typeId, total: purified });
}

function hitTower(e) {
  const def = e.def;
  removeJelly(e);
  K.flash("rgba(248,113,113,.36)", 0.3);
  K.shake(def.dmg >= 14 ? 0.7 : 0.4);
  K.sfx("hit", { volume: 0.7 });
  K.emit("hurt", { dmg: def.dmg });
  if (K.godMode) return;
  lamp = Math.max(0, lamp - def.dmg);
  if (lamp <= 0) {
    K.gameOver(false, {
      title: "灯火熄灭",
      subtitle: `坚持到第 ${wave}/${WAVES.length} 波`,
      stats: [
        { label: "到达波次", value: `${wave}/${WAVES.length}`, icon: "wave" },
        { label: "净化水母", value: `${purified} 只`, icon: "flame" },
        { label: "放行鱼群", value: `${koiReleased} 群`, icon: "star" },
        { label: "最高连击", value: `${combo}`, icon: "bolt" },
      ],
    });
  }
}

function tryUpgrade(id) {
  const def = LINES.find((l) => l.id === id);
  const level = lv[id];
  if (level >= def.max) { K.sfx("click", { volume: 0.3 }); return false; }
  const cost = lineCost(def, level);
  if (glow < cost) { K.sfx("click", { volume: 0.3 }); return false; }
  glow -= cost; lv[id] += 1;
  if (id === "oil") { lampMaxCache = lampMax(); lamp = Math.min(lampMaxCache, lamp + 25); }
  if (id === "lens") rebuildBeamGeo(beamStats().half);
  K.sfx("powerup", { volume: 0.5 });
  assets.play("upgrade", { volume: 0.6, fallback: "powerup" });
  const ndc = projectToNdc(anchor, LAMP_Y + 2);
  K.floatText(`${def.label} Lv${lv[id]}`, ndc.x, ndc.y, { coord: "ndc", color: "#fde047", crit: true });
  return true;
}
function tryBuyBuoy(id) {
  const def = BUOY_DEFS.find((d) => d.id === id);
  const count = buoyCount[id];
  if (count >= def.max) { K.sfx("click", { volume: 0.3 }); return false; }
  const cost = lineCost(def, count);
  if (glow < cost) { K.sfx("click", { volume: 0.3 }); return false; }
  glow -= cost; buoyCount[id] += 1;
  placeBuoy(id);
  K.sfx("build", { volume: 0.6 });
  assets.play("buoy", { volume: 0.6, fallback: "build" });
  return true;
}
function repairCost() { return 40 + 12 * wave; }
function tryRepair() {
  if (lamp >= lampMaxCache - 1) { K.sfx("click", { volume: 0.3 }); return false; }
  const cost = repairCost();
  if (glow < cost) { K.sfx("click", { volume: 0.3 }); return false; }
  glow -= cost;
  lamp = Math.min(lampMaxCache, lamp + lampMaxCache * 0.3);
  K.sfx("powerup", { volume: 0.5 });
  K.floatText("灯火修补", 0, 0.2, { color: "#fde047", crit: true });
  return true;
}

// ── 波次 ──
function buildSpawnList(w) {
  const k = K.knob("jellyCount");
  const out = [];
  for (const [type, n] of w.list) {
    const c = type === "leviathan" ? n : Math.max(1, Math.round(n * k));
    for (let i = 0; i < c; i++) out.push(type);
  }
  if (out.length > 2) {
    for (let i = out.length - 1; i > 1; i--) {
      const j = 1 + Math.floor(Math.random() * i);
      const t = out[i]; out[i] = out[j]; out[j] = t;
    }
  }
  return out;
}
function startWave(n) {
  const w = WAVES[n - 1];
  const prevStage = stage;
  wave = n; stage = w.stage; waveT = 0; spawnIdx = 0; spawnT = 0.35; breakT = 0;
  spawnList = buildSpawnList(w);
  if (stage !== prevStage) {
    K.banner(`第 ${stage} 阶段 · ${stage === 2 ? "深潮" : "狂潮"}`, 1.6, { sub: `共 ${WAVES.length} 波`, icon: "wave" });
    K.sfx("horn", { volume: 0.5 });
  } else {
    K.banner(`第 ${n}/${WAVES.length} 波`, 1.1, { icon: "wave" });
    K.sfx("powerup", { volume: 0.35 });
  }
}
function callEarlyWave() {
  if (breakT <= 0 || wave >= WAVES.length) return false;
  const bonus = Math.max(4, Math.round((BREAK_SEC - breakT) * 4));
  gainGlow(bonus);
  K.floatText(`提前开波 +${bonus}`, 0.5, 0.25, { color: "#7dd3fc", crit: true });
  K.sfx("coin", { volume: 0.6 });
  startWave(wave + 1);
  return true;
}
function finishGame() {
  const ratio = Math.round((lamp / lampMaxCache) * 100);
  K.gameOver(true, {
    title: "黎明到来",
    subtitle: `守住了全部 ${WAVES.length} 波潮汐`,
    stats: [
      { label: "灯火保有", value: `${ratio}%`, icon: "flame" },
      { label: "净化水母", value: `${purified} 只`, icon: "bolt" },
      { label: "放行鱼群", value: `${koiReleased} 群`, icon: "star" },
      { label: "最高连击", value: `${combo}`, icon: "crown" },
    ],
  });
}

// ── 机器人（自检推进与分档标定） ──
function botBuy(tier) {
  const order = tier === "high" || tier === "selftest"
    ? ["lens", "focus", "prism", "oil"]
    : ["focus", "oil", "lens", "prism"];
  for (const id of order) if (tryUpgrade(id)) return;
  if (tier !== "low") for (const id of ["warm", "glow"]) if (tryBuyBuoy(id)) return;
  if (lamp < lampMaxCache * 0.55) tryRepair();
}
function runBot(tier, t, kit, rng) {
  if (tier === "idle") { botAng = null; return; }
  const dt = Math.max(0, t - botLast);
  botLast = t; botAcc += dt;
  const st = beamStats();
  let best = null, bestR = 1e9;
  for (const e of jellies) {
    if (e.dead) continue;
    const rr = e.r + (tier === "low" ? rng() * 7 : 0);
    if (rr < bestR) { bestR = rr; best = e; }
  }
  let target = best ? Math.atan2(best.z, best.x) : beamAng;
  if (tier !== "low" && tier !== "selftest") {
    for (const k of kois) {
      if (k.dead || k.state !== "in") continue;
      const ka = Math.atan2(k.z, k.x);
      if (Math.abs(angDiff(ka, target)) < st.half + 0.05 && k.scare < 0.5) { target = ka + Math.PI; break; }
    }
  }
  botAng = target;
  const every = tier === "low" ? 3.6 : tier === "mid" ? 1.5 : 0.6;
  if (botAcc >= every) { botAcc = 0; botBuy(tier); }
  if (tier !== "low" && breakT > 0.4 && wave < WAVES.length) callEarlyWave();
}

// ── Kit 接入 ──
GameBuddyKit.create({
  engine: "three@0.187.0",
  genre: "tower-defense",
  title: "潮汐灯塔",
  hint: "A/D 或鼠标转动光束 · 1-4 升级 · 5 修补灯火 · Tab 浮标 · N 提前开波",
  theme: "arcane-crystal",
  emblem: "flame",
  stages: 3,
  coverAt: 24,
  knobs: {
    jellySpeed: { value: 1.0, min: 0.6, max: 1.6, label: "水母漂流速度" },
    jellyCount: { value: 1.0, min: 0.6, max: 1.6, label: "水母数量倍率" },
    glowRate: { value: 1.0, min: 0.6, max: 1.8, label: "荧光获取倍率" },
  },

  selftestPolicy(t, kit, rng) { runBot("selftest", t, kit, rng); },
  playtestBot(tier, t, kit, rng) { runBot(tier, t, kit, rng); },

  async init(kit) {
    K = kit;
    renderer = new THREE.WebGLRenderer({ canvas: kit.canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(COLORS.bg);
    scene.fog = new THREE.FogExp2(COLORS.fog, 0.011);
    camera = new THREE.PerspectiveCamera(48, 1, 0.1, 300);
    raycaster = new THREE.Raycaster();

    scene.add(createSkyDome(0x050b1f, 0x1e3a5f, 0x0b2c4d, 220));
    scene.add(new THREE.HemisphereLight(0x93c5fd, 0x0b2c4d, 0.85));
    const moon = new THREE.DirectionalLight(0xbfdbfe, 1.1);
    moon.position.set(-14, 26, 12); scene.add(moon);
    const warm = new THREE.PointLight(0xfde047, 2.2, 46, 1.4);
    warm.position.set(0, LAMP_Y, 0); scene.add(warm);
    if (!kit.selftest) scene.environment = createStudioEnv(renderer, { topColor: 0x1e3a5f, warmColor: 0xfde68a, coolColor: 0x38bdf8, intensity: 0.55 });

    assets = await loadAssets(kit, ASSET_LIST);
    buildSea();
    buildLighthouse();
    buildBeam();
    buildPools();
  },

  reset(kit) {
    K = kit;
    for (const e of jellies) removeJelly(e);
    for (const k of kois) removeKoi(k);
    clearBuoys();
    jellies = []; kois = []; particles = []; bursts = [];
    for (const sp of burstPool) sp.visible = false;
    bossRef = null; bossRing.visible = false;
    score = 0; lamp = 100; lampMaxCache = 100; glow = START_GLOW;
    wave = 1; stage = 1; waveT = 0; spawnIdx = 0; spawnT = 0.35; breakT = 0; elapsed = 0;
    lv = { focus: 0, lens: 0, oil: 0, prism: 0 };
    buoyCount = { warm: 0, glow: 0 };
    purified = 0; koiReleased = 0; koiScared = 0; combo = 0; comboT = 0;
    koiT = 9; alarmT = 0; summonT = 0;
    beamAng = -Math.PI / 2; botAng = null; botAcc = 0; botLast = 0; panelOpen = false;
    lastAim.set(kit.input.aimX, kit.input.aimY);
    rebuildBeamGeo(beamStats().half);
    startWave(1);
    if (assets) assets.music("bgm", { volume: 0.4 });
  },

  update(dt, kit) {
    K = kit;
    elapsed += dt;
    const inp = kit.input;
    const kSpeed = kit.knob("jellySpeed");
    kit.knob("jellyCount"); kit.knob("glowRate");
    const st = beamStats();

    // 光束方向：键盘持续转动；鼠标移动时指向光标；机器人直接给目标角
    if (botAng !== null) {
      const diff = angDiff(botAng, beamAng);
      beamAng += Math.max(-TURN * dt, Math.min(TURN * dt, diff));
    } else {
      const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (dir) beamAng += dir * TURN * dt;
      if (Math.abs(inp.aimX - lastAim.x) + Math.abs(inp.aimY - lastAim.y) > 1e-4) {
        lastAim.set(inp.aimX, inp.aimY);
        raycaster.setFromCamera(lastAim, camera);
        if (raycaster.ray.intersectPlane(ground, hitP)) {
          const want = Math.atan2(hitP.z, hitP.x);
          const diff = angDiff(want, beamAng);
          beamAng += Math.max(-TURN * dt, Math.min(TURN * dt, diff));
        }
      }
    }
    if (beamAng > Math.PI) beamAng -= Math.PI * 2;
    if (beamAng < -Math.PI) beamAng += Math.PI * 2;

    if (kit.justPressed("slot1")) tryUpgrade("focus");
    if (kit.justPressed("slot2")) tryUpgrade("lens");
    if (kit.justPressed("slot3")) tryUpgrade("oil");
    if (kit.justPressed("slot4")) tryUpgrade("prism");
    if (kit.justPressed("slot5")) tryRepair();
    if (kit.justPressed("shop")) panelOpen = !panelOpen;
    if (kit.justPressed("nextWave")) callEarlyWave();

    // 波次自然推进（不删怪、不丢荧光）
    const w = WAVES[wave - 1];
    waveT += dt;
    if (spawnIdx < spawnList.length && (spawnT -= dt) <= 0) {
      const perArc = Math.max(1, Math.ceil(spawnList.length / w.arcs.length));
      const arcIdx = Math.min(w.arcs.length - 1, Math.floor(spawnIdx / perArc));
      const arc = (w.arcs[arcIdx] * Math.PI) / 180;
      spawnJelly(spawnList[spawnIdx++], arc + (Math.random() - 0.5) * 0.5, ARENA_R);
      spawnT = w.gap;
    }
    let alive = 0;
    for (const e of jellies) if (!e.dead) alive++;
    if (spawnIdx >= spawnList.length && alive === 0) {
      if (wave === WAVES.length) { finishGame(); return; }
      if (breakT === 0) {
        const bonus = 40 + 10 * wave;
        addScore(bonus, "wave");
        gainGlow(20 + 5 * wave);
        K.floatText(`波次补给 +${20 + 5 * wave}`, 0.5, 0.22, { color: "#38bdf8" });
      }
      if ((breakT += dt) >= BREAK_SEC) startWave(wave + 1);
    }

    // 稀有鱼群：亮度越高来得越勤
    if (breakT === 0 && (koiT -= dt) <= 0) {
      let live = 0;
      for (const k of kois) if (!k.dead) live++;
      if (live < 2) spawnKoi(Math.random() * Math.PI * 2);
      koiT = Math.max(5, 13 - brightLevel() * 1.6);
    }

    // 水母：漂流、光束推离与净化、浮标效果
    for (const e of jellies) {
      if (e.dead) continue;
      const def = e.def;
      let inward = def.speed * kSpeed;
      if (e.typeId === "sprinter") {
        const ph = (elapsed * 0.9 + e.phase) % 2;
        inward *= ph < 0.8 ? 1.55 : 0.7;
      }
      e.air = false;
      if (e.typeId === "leaper") {
        const ph = (elapsed * 0.7 + e.phase) % 2.2;
        if (ph < 0.9) { e.air = true; inward *= 1.25; }
      }
      const effArmor = Math.max(0, e.armor - st.pierce);
      const resist = effArmor / (effArmor + 25);
      const inBeam = e.r <= BEAM_RANGE && Math.abs(angDiff(e.a, beamAng)) <= st.half;
      let v = inward;
      if (inBeam) {
        v = inward * 0.3 - st.push * (1 - resist * 0.85);
        e.hp -= st.dps * (1 - resist) * dt;
        e.hitT = 0.08;
        if (Math.random() < dt * 6) assets.play("push", { volume: 0.18, fallback: "shoot" });
      }
      for (const b of buoys) {
        if (e.air) continue;
        const d = Math.hypot(e.x - b.x, e.z - b.z);
        if (d > b.def.radius) continue;
        if (b.typeId === "warm") { e.slowT = 0.35; e.slowVal = Math.max(e.slowVal, b.def.slow); }
        else e.hp -= b.def.dps * (1 - resist) * dt;
      }
      if (e.slowT > 0) { e.slowT = Math.max(0, e.slowT - dt); v *= 1 - e.slowVal; if (e.slowT === 0) e.slowVal = 0; }
      e.r -= v * dt;
      if (e.r > HOLD_R) e.r = HOLD_R;
      if (e.typeId === "leviathan") {
        if ((e.summonT -= dt) <= 0) { e.summonT = 4.5; spawnJelly("drifter", e.a + (Math.random() - 0.5) * 0.6, Math.min(ARENA_R, e.r + 2)); }
      }
      if (e.hp <= 0) { purifyJelly(e); continue; }
      if (e.r <= TOWER_R) { hitTower(e); continue; }
      e.a += Math.sin(elapsed * 0.8 + e.phase) * 0.06 * dt;
      e.x = Math.cos(e.a) * e.r; e.z = Math.sin(e.a) * e.r;
      const bob = Math.sin(elapsed * 2.2 + e.phase) * 0.12;
      e.mesh.position.set(e.x, e.air ? 1.6 + Math.sin(elapsed * 6 + e.phase) * 0.5 : 0.55 + bob, e.z);
      e.mesh.rotation.y = elapsed * 0.4 + e.phase;
      const pulse = 1 + Math.sin(elapsed * 3 + e.phase) * 0.06;
      e.mesh.scale.set(def.scale * pulse, def.scale * (2 - pulse), def.scale * pulse);
      e.hitT = Math.max(0, e.hitT - dt);
      e.material.emissive.setHex(e.hitT > 0 ? 0xffffff : def.glow);
      e.material.emissiveIntensity = e.hitT > 0 ? 1.4 : 0.75;
    }
    jellies = jellies.filter((e) => !e.dead);
    if (lamp <= 0) return;

    // 稀有鱼群：被照到会受惊逃离，放行到灯塔则加分并回灯火
    for (const k of kois) {
      if (k.dead) continue;
      const inBeam = k.r <= BEAM_RANGE && Math.abs(angDiff(k.a, beamAng)) <= st.half + 0.05;
      if (k.state === "in") {
        k.r -= KOI.speed * dt;
        if (inBeam) { k.scare += dt * 2.4; k.material.emissiveIntensity = 1.6; }
        else { k.scare = Math.max(0, k.scare - dt * 0.6); k.material.emissiveIntensity = 0.9; }
        if (k.scare >= 1) {
          k.state = "flee"; koiScared += 1;
          const ndc = projectToNdc(k.mesh.position, 1);
          K.floatText("鱼群受惊", ndc.x, ndc.y, { coord: "ndc", color: "#fda4af" });
          K.emit("koi-scared", { total: koiScared });
          continue;
        }
        if (k.r <= TOWER_R + 0.6) {
          koiReleased += 1;
          addScore(KOI.reward, "koi");
          if (!kit.godMode) lamp = Math.min(lampMaxCache, lamp + KOI.heal);
          assets.play("koi", { volume: 0.7, fallback: "coin" });
          const ndc = projectToNdc(k.mesh.position, 1.2);
          K.floatText(`鱼群到访 +${KOI.reward}`, ndc.x, ndc.y, { coord: "ndc", color: "#fde047", crit: true });
          K.emit("koi-released", { total: koiReleased });
          removeKoi(k);
          continue;
        }
      } else {
        k.r += KOI.speed * 1.6 * dt;
        if (k.r > ARENA_R + 3) { removeKoi(k); continue; }
      }
      k.x = Math.cos(k.a) * k.r; k.z = Math.sin(k.a) * k.r;
      k.mesh.position.set(k.x, 0.3 + Math.sin(elapsed * 3 + k.phase) * 0.08, k.z);
      k.mesh.rotation.y = Math.atan2(-Math.sin(k.a), -Math.cos(k.a)) + (k.state === "flee" ? Math.PI : 0);
    }
    kois = kois.filter((k) => !k.dead);

    // 连击衰减、灯火自愈与告急预警
    if (comboT > 0 && (comboT -= dt) <= 0) combo = 0;
    if (lv.oil > 0 && lamp < lampMaxCache) lamp = Math.min(lampMaxCache, lamp + 0.35 * lv.oil * dt);
    if (lamp < lampMaxCache * 0.3 && (alarmT -= dt) <= 0) {
      alarmT = 6;
      assets.play("alarm", { volume: 0.5, fallback: "warning" });
    }

    // 粒子与净化星芒
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy -= 3.2 * dt; p.x += p.vx * dt; p.y = Math.max(0.08, p.y + p.vy * dt); p.z += p.vz * dt;
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt;
      if (b.life <= 0) { b.sp.visible = false; bursts.splice(i, 1); continue; }
      const k = b.life / b.maxLife;
      b.sp.material.opacity = k * 0.95;
      b.sp.scale.setScalar(b.scale * (1.5 - k * 0.5));
    }

    // 画面同步
    beamGroup.rotation.y = -beamAng;
    const bright = brightLevel();
    lampCore.scale.setScalar(0.85 + bright * 0.07);
    lampHalo.scale.setScalar(1 + bright * 0.18 + Math.sin(elapsed * 3) * 0.06);
    for (let i = 0; i < seaRings.length; i++) {
      seaRings[i].material.opacity = 0.1 + 0.08 * Math.sin(elapsed * 1.2 + i * 1.3);
    }
    for (const b of buoys) {
      b.pulse += dt * 2.2;
      b.mesh.rotation.y = elapsed * 0.5;
      b.material.emissiveIntensity = 0.55 + Math.sin(b.pulse) * 0.25;
      b.decal.rotation.z = elapsed * 0.3;
    }
    if (bossRef && !bossRef.dead) {
      bossRing.position.set(bossRef.x, 0.06, bossRef.z);
      bossRing.rotation.z = elapsed * 0.6;
    }

    let shN = 0;
    for (const e of jellies) {
      if (shN >= MAX_SHADOWS) break;
      const sc = e.def.scale * 1.9;
      tmpM.compose(tmpV.set(e.x, 0.04, e.z), tmpQ.identity(), tmpS.set(sc, 1, sc));
      shadowMesh.setMatrixAt(shN++, tmpM);
    }
    for (const k of kois) {
      if (shN >= MAX_SHADOWS) break;
      tmpM.compose(tmpV.set(k.x, 0.04, k.z), tmpQ.identity(), tmpS.set(2.4, 1, 2.4));
      shadowMesh.setMatrixAt(shN++, tmpM);
    }
    shadowMesh.count = shN; shadowMesh.instanceMatrix.needsUpdate = true;

    fxMesh.count = Math.min(particles.length, MAX_FX);
    for (let i = 0; i < fxMesh.count; i++) {
      const p = particles[i], sc = p.size * Math.max(0.1, p.life / p.maxLife);
      tmpM.compose(tmpV.set(p.x, p.y, p.z), tmpQ.identity(), tmpS.set(sc, sc, sc));
      fxMesh.setMatrixAt(i, tmpM);
      fxMesh.setColorAt(i, tmpC.setHex(p.color));
    }
    fxMesh.instanceMatrix.needsUpdate = true;
    if (fxMesh.instanceColor) fxMesh.instanceColor.needsUpdate = true;

    const sh = kit.getShake(dt);
    camera.position.set(baseCamPos.x + sh.x * 0.6, baseCamPos.y + sh.y * 0.4, baseCamPos.z);

    // 界面：顶栏、底栏、浮标面板、Boss 血条、准星
    kit.hud({
      items: [
        { label: "得分", value: score },
        { label: "灯火", value: `${Math.ceil(lamp)}/${lampMaxCache}`, icon: "flame", bar: lamp / lampMaxCache },
        { label: "荧光", value: glow, icon: "gem" },
        { label: "波次", value: `${wave}/${WAVES.length}`, icon: "wave" },
        { label: "亮度", value: `${bright}级`, icon: "star" },
      ],
    });
    const items = LINES.map((d) => {
      const level = lv[d.id], maxed = level >= d.max, cost = maxed ? null : lineCost(d, level);
      return {
        id: "up-" + d.id, key: d.key, icon: d.icon, label: d.label,
        level, maxLevel: d.max, cost, affordable: !maxed && glow >= cost,
        disabled: maxed || glow < cost, onSelect: () => tryUpgrade(d.id),
      };
    });
    const rc = repairCost();
    items.push({
      id: "repair", key: "5", icon: "repair", label: "修补灯火",
      sublabel: lamp >= lampMaxCache - 1 ? "已满" : "回 30%",
      cost: rc, affordable: glow >= rc && lamp < lampMaxCache - 1,
      disabled: glow < rc || lamp >= lampMaxCache - 1, onSelect: () => tryRepair(),
    });
    items.push({
      id: "next-wave", key: "N", icon: "wave",
      label: breakT > 0 ? "提前开波" : `第${wave}波`,
      sublabel: breakT > 0 ? "领早鸟奖励" : "战斗中",
      cooldown: breakT > 0 ? 0 : Math.max(0, Math.min(1, 1 - spawnIdx / Math.max(1, spawnList.length))),
      affordable: breakT > 0 && wave < WAVES.length,
      disabled: !(breakT > 0 && wave < WAVES.length),
      onSelect: () => callEarlyWave(),
    });
    kit.actions(items);
    kit.panel({
      open: panelOpen, icon: "turret", title: "浮标布设",
      subtitle: "自动浮标持续帮灯塔控场",
      columns: [{
        icon: "turret", title: "自动浮标",
        items: BUOY_DEFS.map((d) => {
          const count = buoyCount[d.id], maxed = count >= d.max, cost = maxed ? null : lineCost(d, count);
          return {
            id: "buoy-" + d.id, icon: d.icon, label: d.label, desc: d.sub,
            level: count, maxLevel: d.max, cost, affordable: !maxed && glow >= cost,
            disabled: maxed || glow < cost, onSelect: () => tryBuyBuoy(d.id),
          };
        }),
      }],
      footer: "按 Tab 关闭",
      onClose: () => { panelOpen = false; },
    });
    if (bossRef && !bossRef.dead) kit.bar(bossRef.hp / bossRef.maxHp, `潮汐巨母（护甲 ${bossRef.armor}）`);
    else kit.bar(Math.min(1, spawnIdx / Math.max(1, spawnList.length)), `第 ${wave}/${WAVES.length} 波`, { shake: false });
    kit.crosshair({ visible: true, style: "arcane", color: "#fde047", spread: 0.2 });
  },

  render() { renderer.render(scene, camera); },

  resize(w, h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const k = Math.max(1, 1.78 / camera.aspect);
    baseCamPos.set(0, 26 * k, 32 * k);
    camera.position.copy(baseCamPos);
    camera.lookAt(0, 0, -2);
    camera.updateProjectionMatrix();
  },

  state() {
    return {
      score, lives: Math.ceil(lamp), maxLives: lampMaxCache, level: stage, stage, wave, totalWaves: WAVES.length,
      gold: glow, beamAngle: +beamAng.toFixed(3), purified, koiReleased, koiScared, combo, bright: brightLevel(),
      focus: lv.focus, lens: lv.lens, oil: lv.oil, prism: lv.prism, buoys: buoys.length,
      bossHp: bossRef && !bossRef.dead ? Math.round(bossRef.hp) : null,
      player: { x: Math.cos(beamAng) * 4, y: 0, z: Math.sin(beamAng) * 4 },
      entities: jellies.length + kois.length,
    };
  },
});
