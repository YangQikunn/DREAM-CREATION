// FLUX 资源运行时 v0.5.0：在游戏里加载本地 assets/ 下的贴图（PNG/JPEG/WebP）、3D 模型、音效和背景音乐，并提供 6 类 PBR 参数化 3D 构件预制器与天空渐变/工作室环境光辅助。
// 安装位置 vendor/flux-assets.js（由资源脚本或 new-game --assets-pack 安装，不要手改）。只加载 assets/ 目录下的文件，不访问网络。
// 任何资源加载失败都不会抛错：返回 null / 回退外观 / 回退到 kit.sfx，并记录在 window.__FLUX_ASSETS__.failed。
// 3D 模型（.glb）需要模型加载器：资源脚本 install --models 会装好 vendor/flux-assets-gltf.js，游戏改从它导入（接口相同）。
// 矢量 .svg 贴图仍可加载，但提审前应先用资源脚本 bake 转成 PNG（平台审核无法判定 SVG 内容）。
//
//   import { loadAssets, createPrefab, createSkyDome, createStudioEnv } from "./vendor/flux-assets.js";
//   async init(kit) {
//     assets = await loadAssets(kit, { wall: "assets/wall.png", rune: "assets/rune.png", shoot: "assets/shoot.wav", bgm: "assets/bgm.wav" });
//     const mat = assets.material("wall", { repeat: 4, color: 0xffffff });
//     const ring = assets.decalPlane("rune", { size: 3.2, color: 0x38bdf8 });
//     const tower = assets.prefab("watchtower", { height: 3.6, materialId: "wall", accentColor: 0xf59e0b, shadow: !kit.selftest });
//     scene.add(createSkyDome(0x0f172a, 0x38bdf8, 0x1e293b));
//     if (!kit.selftest) scene.environment = createStudioEnv(renderer);
//   }
import * as THREE from "three";

export const VERSION = "0.5.0";
export const PREFAB_KINDS = ["watchtower", "gatehouse", "pine-tree", "crystal-pylon", "cyber-turret", "street-arch"];
const TEX = /\.(png|jpe?g|webp)$/i, SVG_TEX = /\.svg$/i, MODEL = /\.glb$/i, AUDIO = /\.(wav|ogg|mp3)$/i;
const rootGlobal = typeof window !== "undefined" ? window : globalThis;
const status = (rootGlobal.__FLUX_ASSETS__ = rootGlobal.__FLUX_ASSETS__ || { version: VERSION, loaded: [], failed: [], played: 0 });
status.version = VERSION;

function withTimeout(p, ms, what) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} 加载超时`)), ms))]);
}
const ASSET_PATH = /^assets\/[\w./-]+$/;
function localOnly(url) {
  if (typeof url !== "string" || !ASSET_PATH.test(url) || url.split("/").includes("..")) throw new Error(`只能加载 assets/ 目录下的文件：${url}`);
  return url;
}

function fetchBytes(url, timeout) {
  return withTimeout(new THREE.FileLoader().setResponseType("arraybuffer").loadAsync(url), timeout, url);
}
function audioHeaderOk(buf) {
  const b = new Uint8Array(buf, 0, Math.min(12, buf.byteLength)), s = String.fromCharCode(...b);
  return s.startsWith("RIFF") || s.startsWith("OggS") || s.startsWith("ID3") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
}
function parseSvgDims(svgText) {
  const open = (svgText.match(/<svg\b[^>]*>/i) || [""])[0];
  let w = 512, h = 512;
  const vb = open.match(/\bviewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
  if (vb) { w = Math.round(parseFloat(vb[1]) || 512); h = Math.round(parseFloat(vb[2]) || 512); }
  const scale = Math.min(1024 / Math.max(1, w), 1024 / Math.max(1, h), w < 512 && h < 512 ? 512 / Math.max(w, h) : 1);
  return { w: Math.max(64, Math.round(w * scale)), h: Math.max(64, Math.round(h * scale)) };
}
function makeQuickStubTexture() {
  const data = new Uint8Array(4 * 4 * 4);
  for (let i = 0; i < data.length; i += 4) { data[i] = 210; data[i + 1] = 225; data[i + 2] = 240; data[i + 3] = 255; }
  const t = new THREE.DataTexture(data, 4, 4);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
async function rasterizeSvgTexture(svgText, timeout, label) {
  const stripped = svgText.replace(/^\uFEFF/, "").trim();
  if (!/<svg[\s>]/i.test(stripped) || !/<\/svg>\s*$/i.test(stripped)) throw new Error("不是有效的 SVG 矢量文件");
  if (/<\s*(?:script|foreignObject|iframe)\b|\bon[a-z]+\s*=|javascript\s*:/i.test(stripped)) throw new Error("SVG 含不安全脚本或事件属性");
  const { w, h } = parseSvgDims(stripped);
  const cvs = document.createElement("canvas");
  cvs.width = w; cvs.height = h;
  const ctx2d = cvs.getContext("2d");
  const blobUrl = URL.createObjectURL(new Blob([stripped], { type: "image/svg+xml" }));
  try {
    const img = await withTimeout(new THREE.ImageLoader().loadAsync(blobUrl), timeout, label)
      .catch((e) => { throw new Error(`SVG 栅格化解码失败：${(e && e.message) || e}`); });
    ctx2d.drawImage(img, 0, 0, w, h);
  } finally { URL.revokeObjectURL(blobUrl); }
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// 轻量程序化三段渐变天空穹顶（零贴图、零 DOM、不参与雾化）
export function createSkyDome(topColor = 0x1e3a8a, horizonColor = 0x93c5fd, bottomColor = 0x1e293b, radius = 140) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(topColor) },
      uMid: { value: new THREE.Color(horizonColor) },
      uBot: { value: new THREE.Color(bottomColor) },
    },
    vertexShader: "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader: "uniform vec3 uTop,uMid,uBot;varying vec3 vP;void main(){float h=normalize(vP).y;vec3 c=h>=0.0?mix(uMid,uTop,pow(h,0.55)):mix(uMid,uBot,pow(-h,0.65));gl_FragColor=vec4(c,1.0);}",
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), mat);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

// 轻量程序化工作室环境反射贴图（PMREMGenerator），显著提升金属/清漆/PBR 材质质感；无头自检下建议跳过
export function createStudioEnv(renderer, { topColor = 0xe0f2fe, warmColor = 0xffedd5, coolColor = 0x93c5fd, intensity = 1.0 } = {}) {
  if (!renderer || typeof THREE.PMREMGenerator !== "function") return null;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1e293b);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const panel = (col, sx, sy, sz, x, y, z) => {
    const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(intensity) }));
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    envScene.add(m);
  };
  panel(topColor, 18, 0.5, 18, 0, 10, 0);
  panel(warmColor, 10, 8, 0.5, 9, 5, 10);
  panel(coolColor, 10, 7, 0.5, -10, 4, -8);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  box.dispose();
  return rt.texture;
}

export function createPrefab(kind, opts = {}) {
  const {
    height, scale = 1, color, accentColor, trimColor,
    material, accentMaterial, foliageColor, tiers = 3, seed = 1, shadow = false,
  } = opts;
  const group = new THREE.Group();
  const parts = {};
  const mkMat = (hex, custom, extra = {}) => custom || new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65, metalness: 0.14, ...extra });
  const addMesh = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = !!shadow;
    m.receiveShadow = !!shadow;
    parent.add(m);
    return m;
  };
  let resolvedKind = kind;

  if (kind === "watchtower") {
    const stone = mkMat(color ?? 0x64748b, material, { roughness: 0.78, metalness: 0.08 });
    const trim = mkMat(trimColor ?? 0x475569, null, { roughness: 0.52, metalness: 0.28 });
    const bannerMat = mkMat(accentColor ?? 0xf59e0b, accentMaterial, { side: THREE.DoubleSide, roughness: 0.5, metalness: 0.12 });
    addMesh(group, new THREE.CylinderGeometry(0.94, 1.16, 0.52, 16), trim, 0, 0.26, 0);
    addMesh(group, new THREE.CylinderGeometry(0.7, 0.88, 2.05, 16), stone, 0, 1.54, 0);
    addMesh(group, new THREE.TorusGeometry(0.76, 0.07, 10, 20), trim, 0, 2.48, 0, Math.PI / 2, 0, 0);
    addMesh(group, new THREE.CylinderGeometry(1.06, 0.88, 0.28, 16), trim, 0, 2.7, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      addMesh(group, new THREE.BoxGeometry(0.32, 0.3, 0.24), stone, Math.cos(a) * 0.86, 2.98, Math.sin(a) * 0.86, 0, -a, 0);
    }
    addMesh(group, new THREE.CylinderGeometry(0.04, 0.055, 0.98, 12), trim, 0, 3.28, 0);
    parts.banner = addMesh(group, new THREE.PlaneGeometry(0.66, 0.34), bannerMat, 0.35, 3.52, 0);
  } else if (kind === "gatehouse") {
    const wallMat = mkMat(color ?? 0x64748b, material, { roughness: 0.78, metalness: 0.08 });
    const trimMat = mkMat(trimColor ?? 0x334155, null, { roughness: 0.5, metalness: 0.32 });
    const woodMat = mkMat(0x78350f, null, { roughness: 0.72, metalness: 0.1 });
    const crestMat = mkMat(accentColor ?? 0xf59e0b, accentMaterial, { roughness: 0.32, metalness: 0.65, emissive: accentColor ?? 0xf59e0b, emissiveIntensity: 0.16 });
    for (const sx of [-1.12, 1.12]) {
      addMesh(group, new THREE.BoxGeometry(1.06, 0.34, 1.24), trimMat, sx, 0.17, 0);
      addMesh(group, new THREE.BoxGeometry(0.92, 2.52, 1.12), wallMat, sx, 1.56, 0);
    }
    addMesh(group, new THREE.BoxGeometry(3.2, 0.66, 1.18), wallMat, 0, 2.68, 0);
    addMesh(group, new THREE.BoxGeometry(3.34, 0.14, 1.3), trimMat, 0, 3.04, 0);
    for (const x of [-1.2, -0.4, 0.4, 1.2]) addMesh(group, new THREE.BoxGeometry(0.36, 0.28, 0.34), wallMat, x, 3.22, 0.38);
    parts.gate = addMesh(group, new THREE.BoxGeometry(1.32, 2.08, 0.18), woodMat, 0, 1.04, 0);
    parts.crest = addMesh(group, new THREE.CylinderGeometry(0.34, 0.34, 0.12, 16), crestMat, 0, 2.68, 0.62, Math.PI / 2, 0, 0);
  } else if (kind === "pine-tree") {
    const trunkMat = mkMat(trimColor ?? 0x713f12, null, { roughness: 0.88, metalness: 0.02 });
    const leafMat = mkMat(foliageColor ?? color ?? 0x16a34a, material, { roughness: 0.72, metalness: 0.04 });
    addMesh(group, new THREE.CylinderGeometry(0.14, 0.25, 0.9, 12), trunkMat, 0, 0.45, 0);
    const crown = new THREE.Group();
    crown.position.set(0, 0.72, 0);
    const n = Math.max(2, Math.min(5, Math.round(tiers) || 3));
    for (let i = 0; i < n; i++) {
      const r = 0.96 * (1 - i * 0.2);
      const h = 0.94 * (1 - i * 0.12);
      const yaw = (((seed * 37 + i * 97) % 100) / 100) * Math.PI;
      addMesh(crown, new THREE.ConeGeometry(r, h, 14), leafMat, 0, i * 0.55 + h * 0.5, 0, 0, yaw, 0);
    }
    group.add(crown);
    parts.crown = crown;
  } else if (kind === "crystal-pylon") {
    const baseMat = mkMat(trimColor ?? 0x334155, material, { roughness: 0.45, metalness: 0.45 });
    const gemHex = accentColor ?? color ?? 0x38bdf8;
    const gemMat = accentMaterial || new THREE.MeshStandardMaterial({ color: gemHex, emissive: gemHex, emissiveIntensity: 0.45, roughness: 0.18, metalness: 0.25 });
    addMesh(group, new THREE.CylinderGeometry(0.86, 1.06, 0.42, 16), baseMat, 0, 0.21, 0);
    addMesh(group, new THREE.CylinderGeometry(0.64, 0.78, 0.24, 16), baseMat, 0, 0.52, 0);
    addMesh(group, new THREE.TorusGeometry(0.72, 0.05, 10, 24), gemMat, 0, 0.66, 0, Math.PI / 2, 0, 0);
    const core = addMesh(group, new THREE.OctahedronGeometry(0.48, 0), gemMat, 0, 1.72, 0);
    core.scale.set(0.82, 1.88, 0.82);
    parts.core = core;
    const orbit = new THREE.Group();
    orbit.position.set(0, 1.38, 0);
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const shard = addMesh(orbit, new THREE.OctahedronGeometry(0.2, 0), gemMat, Math.cos(ang) * 0.8, (i - 1) * 0.12, Math.sin(ang) * 0.8, 0.25, ang, -0.2);
      shard.scale.set(0.7, 1.65, 0.7);
    }
    group.add(orbit);
    parts.orbit = orbit;
  } else if (kind === "cyber-turret") {
    const chassisMat = mkMat(color ?? 0x334155, material, { roughness: 0.42, metalness: 0.55 });
    const headMat = mkMat(trimColor ?? 0x475569, null, { roughness: 0.36, metalness: 0.62 });
    const glowHex = accentColor ?? 0x22d3ee;
    const glowMat = accentMaterial || new THREE.MeshStandardMaterial({ color: glowHex, emissive: glowHex, emissiveIntensity: 0.65, roughness: 0.2, metalness: 0.3 });
    addMesh(group, new THREE.CylinderGeometry(0.8, 0.98, 0.42, 18), chassisMat, 0, 0.21, 0);
    addMesh(group, new THREE.TorusGeometry(0.76, 0.05, 10, 24), glowMat, 0, 0.43, 0, Math.PI / 2, 0, 0);
    const yaw = new THREE.Group();
    yaw.position.set(0, 0.68, 0);
    addMesh(yaw, new THREE.CylinderGeometry(0.54, 0.62, 0.46, 16), headMat, 0, 0.12, 0);
    addMesh(yaw, new THREE.BoxGeometry(0.64, 0.14, 0.14), glowMat, 0, 0.18, 0.54);
    const barrel = new THREE.Group();
    barrel.position.set(0, 0.1, 0.5);
    addMesh(barrel, new THREE.CylinderGeometry(0.075, 0.095, 0.96, 14), chassisMat, -0.22, 0, 0.44, Math.PI / 2, 0, 0);
    addMesh(barrel, new THREE.CylinderGeometry(0.075, 0.095, 0.96, 14), chassisMat, 0.22, 0, 0.44, Math.PI / 2, 0, 0);
    addMesh(barrel, new THREE.BoxGeometry(0.6, 0.14, 0.18), glowMat, 0, 0, 0.15);
    yaw.add(barrel);
    group.add(yaw);
    parts.yaw = yaw;
    parts.barrel = barrel;
  } else if (kind === "street-arch") {
    const pillarMat = mkMat(color ?? 0x475569, material, { roughness: 0.48, metalness: 0.42 });
    const roofMat = mkMat(trimColor ?? 0x0f172a, null, { roughness: 0.4, metalness: 0.5 });
    const signHex = accentColor ?? 0xf97316;
    const signMat = accentMaterial || new THREE.MeshStandardMaterial({ color: signHex, emissive: signHex, emissiveIntensity: 0.35, roughness: 0.32, metalness: 0.25 });
    for (const sx of [-1.28, 1.28]) {
      addMesh(group, new THREE.CylinderGeometry(0.28, 0.34, 0.32, 16), roofMat, sx, 0.16, 0);
      addMesh(group, new THREE.CylinderGeometry(0.16, 0.18, 2.48, 16), pillarMat, sx, 1.52, 0);
    }
    addMesh(group, new THREE.BoxGeometry(3.4, 0.24, 0.7), roofMat, 0, 2.84, 0);
    addMesh(group, new THREE.BoxGeometry(2.9, 0.18, 0.44), pillarMat, 0, 3.04, 0);
    parts.sign = addMesh(group, new THREE.BoxGeometry(1.78, 0.5, 0.14), signMat, 0, 2.38, 0);
  } else {
    resolvedKind = "fallback-pillar";
    const baseMat = mkMat(trimColor ?? 0x475569, null, { roughness: 0.5, metalness: 0.35 });
    const mainMat = mkMat(color ?? 0x94a3b8, material, { roughness: 0.58, metalness: 0.22 });
    addMesh(group, new THREE.CylinderGeometry(0.62, 0.74, 0.32, 16), baseMat, 0, 0.16, 0);
    parts.core = addMesh(group, new THREE.CylinderGeometry(0.38, 0.44, 1.52, 16), mainMat, 0, 1.06, 0);
  }

  const box = new THREE.Box3().setFromObject(group);
  const sz = box.getSize(new THREE.Vector3());
  const factor = (height > 0 && sz.y > 0 ? height / sz.y : 1) * (scale > 0 ? scale : 1);
  if (Math.abs(factor - 1) > 1e-4 || Math.abs(box.min.y) > 1e-4) {
    group.scale.multiplyScalar(factor);
    const aligned = new THREE.Box3().setFromObject(group);
    if (Number.isFinite(aligned.min.y) && Math.abs(aligned.min.y) > 1e-5) {
      for (const ch of group.children) ch.position.y -= aligned.min.y / factor;
    }
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = !!shadow; o.receiveShadow = !!shadow; } });
  group.userData = { fluxPrefab: resolvedKind, requestedKind: kind, parts };
  return group;
}

// gltf：由 vendor/flux-assets-gltf.js 注入的 { loader, clone }；纯贴图 / 音频游戏不需要
export async function loadAssets(kit, list = {}, { timeout, gltf } = {}) {
  const textures = {}, models = {}, buffers = {}, sources = {};
  let ctx = null, master = null, musicNode = null, gltfLoader = null, skeletonClone = null;
  const mode = kit && typeof kit.mode === "string" ? kit.mode : (kit && kit.selftest ? "selftest" : "play");
  const headlessTest = mode === "selftest" || mode === "probe" || !!(kit && kit.selftest);
  const quiet = headlessTest || mode === "cover";
  if (!(timeout > 0)) timeout = quiet ? 6000 : 15000;
  const audio = () => {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
    const resume = () => { if (ctx.state === "suspended") ctx.resume().catch(() => {}); };
    window.addEventListener("pointerdown", resume, true); window.addEventListener("keydown", resume, true);
    return ctx;
  };
  const fail = (id, url, e) => {
    if (typeof Event !== "undefined" && e instanceof Event) e = new Error("文件不存在或无法解码");
    status.failed.push({ id, url, error: String((e && e.message) || e) }); console.warn(`[flux-assets] ${id}: ${(e && e.message) || e}`); };

  const jobs = Object.entries(list).map(async ([id, url]) => {
    try {
      localOnly(url);
      sources[id] = url;
      if (SVG_TEX.test(url)) {
        const data = await fetchBytes(url, timeout);
        const svgText = new TextDecoder("utf-8").decode(data);
        if (headlessTest) {
          if (!/<svg[\s>]/i.test(svgText) || /<\s*script\b|\bon[a-z]+\s*=/i.test(svgText)) throw new Error("无效或不安全的 SVG");
          textures[id] = makeQuickStubTexture();
        } else {
          // 真实试玩与 ?cover=1 封面截图均按高清分辨率栅格化为锐利的 CanvasTexture
          textures[id] = await rasterizeSvgTexture(svgText, timeout, url);
        }
      } else if (TEX.test(url)) {
        const t = await withTimeout(new THREE.TextureLoader().loadAsync(url), timeout, url);
        t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
        textures[id] = t;
      } else if (MODEL.test(url)) {
        if (!gltfLoader) {
          const g = typeof gltf === "function" ? gltf() : gltf;
          if (!g || !g.loader) throw new Error("加载 .glb 需要模型加载器：用资源脚本 install --models 安装，并改从 ./vendor/flux-assets-gltf.js 导入 loadAssets");
          gltfLoader = g.loader;
          skeletonClone = typeof g.clone === "function" ? g.clone : null;
        }
        const data = await fetchBytes(url, timeout);
        const base = url.slice(0, url.lastIndexOf("/") + 1);
        const g = await withTimeout(new Promise((resolve, reject) => {
          const cib = window.createImageBitmap, hide = quiet && typeof cib === "function";
          if (hide) window.createImageBitmap = undefined;
          try { gltfLoader.parse(data, base, resolve, reject); } finally { if (hide) window.createImageBitmap = cib; }
        }), timeout, url);
        g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
        models[id] = g;
      } else if (AUDIO.test(url)) {
        const data = await fetchBytes(url, timeout);
        if (!audioHeaderOk(data)) throw new Error("不是有效的音频文件");
        if (quiet) { buffers[id] = "quiet"; status.loaded.push(id); return; }
        const c = audio();
        if (!c) throw new Error("浏览器不支持 WebAudio");
        buffers[id] = await withTimeout(c.decodeAudioData(data), timeout, url);
      } else throw new Error(`不支持的资源类型：${url}`);
      status.loaded.push(id);
    } catch (e) { fail(id, url, e); }
  });
  await Promise.all(jobs);

  const last = {}, mixers = new Set();
  const api = {
    ok: status.failed.length === 0,
    failed: status.failed,
    has: (id) => !!(textures[id] || models[id] || buffers[id]),
    texture(id, { repeat = 1, pixel = false, clamp = false } = {}) {
      const base = textures[id];
      if (!base) return null;
      const t = base.clone();
      const [rx, ry] = Array.isArray(repeat) ? repeat : [repeat, repeat];
      t.repeat.set(rx, ry);
      if (clamp) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
      if (pixel) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter; }
      t.needsUpdate = true;
      return t;
    },
    material(id, { repeat = 1, pixel = false, clamp = false, color = 0xffffff, fallbackColor, type = "standard", roughness = 0.72, metalness = 0.1, ...rest } = {}) {
      const map = api.texture(id, { repeat, pixel, clamp });
      const M = type === "physical" ? THREE.MeshPhysicalMaterial : type === "lambert" ? THREE.MeshLambertMaterial : type === "basic" ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial;
      const pbr = (type === "standard" || type === "physical") ? { roughness, metalness } : {};
      return map ? new M({ map, color, ...pbr, ...rest }) : new M({ color: fallbackColor ?? (color === 0xffffff ? 0x9ca3af : color), ...pbr, ...rest });
    },
    // 矢量贴花平面（适用于地面奥术法阵、射程环、受击裂纹、Boss 预警圈，默认平躺于 XZ 平面）
    decalPlane(id, { size = 2.4, width, height, color = 0xffffff, opacity = 0.9 } = {}) {
      const map = api.texture(id, { repeat: 1, clamp: true });
      const w = width || size, h = height || size;
      const mat = new THREE.MeshBasicMaterial({
        ...(map ? { map } : {}),
        color,
        transparent: true,
        opacity: map ? opacity : opacity * 0.45,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.03;
      return mesh;
    },
    // 矢量精灵广告牌（适用于暴击星芒、受击闪光、飘浮徽记）
    sprite(id, { scale = 1.2, color = 0xffffff, opacity = 0.95 } = {}) {
      const map = api.texture(id, { repeat: 1, clamp: true });
      const mat = new THREE.SpriteMaterial({
        ...(map ? { map } : {}),
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      if (Array.isArray(scale)) sp.scale.set(scale[0], scale[1], 1);
      else sp.scale.set(scale, scale, 1);
      return sp;
    },
    // 参数化 PBR 3D 构件预制器（watchtower / gatehouse / pine-tree / crystal-pylon / cyber-turret / street-arch）
    prefab(kind, { materialId, accentMaterialId, repeat = 2, ...opts } = {}) {
      const material = materialId
        ? api.material(materialId, { repeat, color: opts.color ?? 0xffffff, fallbackColor: opts.fallbackColor })
        : opts.material;
      const accentMaterial = accentMaterialId
        ? api.material(accentMaterialId, { repeat: 1, clamp: true, color: opts.accentColor ?? 0xffffff })
        : opts.accentMaterial;
      return createPrefab(kind, { ...opts, material, accentMaterial });
    },
    model(id, { height, center = true, shadow = false, fallback } = {}) {
      const g = models[id];
      let obj;
      if (g) obj = skeletonClone ? skeletonClone(g.scene) : g.scene.clone(true);
      else if (fallback) return fallback();
      else return new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.7, metalness: 0.12 }));
      if (shadow) obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      if (height > 0 || center) {
        const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
        const s = height > 0 && size.y > 0 ? height / size.y : 1;
        const wrap = new THREE.Group();
        obj.scale.multiplyScalar(s);
        if (center) obj.position.set(-(box.min.x + size.x / 2) * s, -box.min.y * s, -(box.min.z + size.z / 2) * s);
        wrap.add(obj);
        wrap.userData.fluxModel = id;
        return wrap;
      }
      return obj;
    },
    animate(object, id) {
      const g = models[id];
      if (!g || !g.animations.length) return null;
      const mixer = new THREE.AnimationMixer(object);
      mixers.add(mixer);
      return { mixer, clips: g.animations.map((c) => c.name), play(name) {
        const clip = name ? THREE.AnimationClip.findByName(g.animations, name) : g.animations[0];
        if (!clip) return null;
        mixer.stopAllAction(); const a = mixer.clipAction(clip); a.play(); return a;
      } };
    },
    update(dt) { for (const m of mixers) m.update(dt); },
    play(id, { volume = 0.8, rate = 1, fallback } = {}) {
      status.played++;
      if (quiet) { if (kit && kit.sfx) kit.sfx(fallback || "click", { volume }); return; }
      const now = performance.now();
      if (last[id] && now - last[id] < 40) return;
      last[id] = now;
      const b = buffers[id];
      if (!b || !ctx) { if (fallback && kit && kit.sfx) kit.sfx(fallback, { volume }); return; }
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = b; src.playbackRate.value = rate; gain.gain.value = volume;
      src.connect(gain).connect(master); src.start();
    },
    music(id, { volume = 0.45 } = {}) {
      api.stopMusic();
      const b = buffers[id];
      if (!b || !ctx || quiet) return false;
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = b; src.loop = true; gain.gain.value = volume;
      src.connect(gain).connect(master); src.start();
      musicNode = { src, gain };
      return true;
    },
    stopMusic() { if (musicNode) { try { musicNode.src.stop(); } catch {} musicNode = null; } },
    volume(v) { if (master) master.gain.value = Math.max(0, Math.min(1, v)); },
    sources,
  };
  return api;
}
