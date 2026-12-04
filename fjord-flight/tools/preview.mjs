#!/usr/bin/env node
// preview: renders one asset module on the real GPU under the game's own sunrise lighting and saves stills.
//
//   node tools/preview.mjs <entry.js> [--out .work/preview/<name>] [--time 0.46] [--size 1280x720] [--keep]
//
// The entry module must export:
//   export async function setup({ THREE, TSL, renderer, scene, camera, atmosphere, textures, sun }) {
//     return {
//       views: [{ name, position: [x, y, z], target: [x, y, z], fov }],
//       shadowRadius: 30,                 // optional, metres covered by the preview's shadow map
//       update(dt, time, viewName) {},    // optional, called every frame
//     };
//   }
// Exits 1 on any page, shader or WebGPU validation error, or on a CPU rasteriser. Every exit path closes
// the browser.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const entry = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && args[i - 1] !== '--keep'));
if (!entry) { console.error('usage: node tools/preview.mjs <entry.js> [--out dir] [--time 0.46] [--size WxH]'); process.exit(2); }
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i === -1 ? def : args[i + 1]; };
const abs = path.resolve(entry);
const name = path.basename(path.dirname(abs)) + '-' + path.basename(abs, '.js');
const out = path.resolve(opt('out', path.join(root, '.work', 'preview', name)));
const [W, H] = opt('size', '1280x720').split('x').map(Number);
const time = Number(opt('time', 0.46));
const work = path.join(root, '.work', 'preview-build', `${name}-${process.pid}`);

let browser;
const bye = async (code, why) => {
  if (why) console.error('[preview] ' + (why.stack || why));
  try { await browser?.close(); } catch {}
  if (!args.includes('--keep')) { try { fs.rmSync(work, { recursive: true, force: true }); } catch {} }
  process.exit(code);
};
process.on('SIGINT', () => bye(130, 'interrupted'));
process.on('SIGTERM', () => bye(143, 'terminated'));
process.on('uncaughtException', (e) => bye(1, e));
process.on('unhandledRejection', (e) => bye(1, e));
setTimeout(() => bye(1, 'watchdog: 240 s'), 240000).unref?.();

const req = createRequire(path.join(root, 'package.json'));
const load = async (m) => import(pathToFileURL(req.resolve(m)).href);

fs.mkdirSync(work, { recursive: true });
const rel = (p) => path.relative(work, p).replace(/\\/g, '/');
fs.writeFileSync(path.join(work, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style></head><body><script type="module" src="./main.js"></script></body></html>`);
fs.writeFileSync(path.join(work, 'main.js'), `
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { createRenderer, createPost } from '${rel(path.join(root, 'src/lib/renderer.js'))}';
import { createNoiseTextures } from '${rel(path.join(root, 'src/lib/noise-textures.js'))}';
import { createAtmosphere } from '${rel(path.join(root, 'src/lib/atmosphere.js'))}';
import { createTimeOfDay } from '${rel(path.join(root, 'src/lib/timeofday.js'))}';
import { LAYER } from '${rel(path.join(root, 'src/lib/globals.js'))}';
import { FJORD_DAY, SUN_AZIMUTH, GRADE } from '${rel(path.join(root, 'src/world.js'))}';
import { setup } from '${rel(abs)}';

window.__preview = { ready: null };
let done, fail;
window.__preview.ready = new Promise((a, b) => { done = a; fail = b; });
(async () => {
  const renderer = await createRenderer();
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.2, 20000);
  camera.layers.enable(LAYER.NO_REFLECT);
  const textures = createNoiseTextures();
  const atmosphere = createAtmosphere({ renderer, scene, textures, sunAzimuth: SUN_AZIMUTH });
  const tod = createTimeOfDay({ keys: FJORD_DAY, start: ${time} });
  atmosphere.apply(tod.params);
  const sun = new THREE.DirectionalLight(tod.params.sunColor, tod.params.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(tod.params.hemiSky, tod.params.hemiGround, tod.params.hemiIntensity);
  scene.add(hemi);
  scene.environmentIntensity = 0.55;
  const api = await setup({ THREE, TSL, renderer, scene, camera, atmosphere, textures, sun });
  const r = api.shadowRadius ?? 30;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 8 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.position.copy(atmosphere.uniforms.lightDir.value).multiplyScalar(r * 4);
  renderer.toneMappingExposure = tod.params.exposure;
  const post = createPost({ renderer, scene, camera, grade: GRADE });
  let view = api.views[0], t = 0, last = performance.now();
  const place = (v) => { camera.position.fromArray(v.position); camera.lookAt(new THREE.Vector3().fromArray(v.target)); camera.fov = v.fov ?? 40; camera.updateProjectionMatrix(); };
  place(view);
  atmosphere.update(0, tod.params, true);
  await renderer.compileAsync(scene, camera);
  renderer.setAnimationLoop(() => {
    const now = performance.now(); const dt = Math.min((now - last) / 1000, 0.05); last = now; t += dt;
    api.update?.(dt, t, view.name);
    atmosphere.update(dt, tod.params, false);
    post.render();
  });
  window.__preview.views = api.views.map((v) => v.name);
  window.__preview.set = (n) => { view = api.views.find((v) => v.name === n); place(view); };
  window.__preview.stats = () => ({ drawCalls: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles });
  done();
})().catch((e) => { console.error(e.stack || e); fail(e); });
`);

const { build } = await load('vite');
const { viteSingleFile } = await load('vite-plugin-singlefile');
await build({
  configFile: false, root: work, base: './', logLevel: 'error', plugins: [viteSingleFile()],
  build: { target: 'esnext', outDir: path.join(work, 'dist'), emptyOutDir: true, assetsInlineLimit: 1e8, modulePreload: false, chunkSizeWarningLimit: 9000 },
});

const pw = await load('playwright');
const chromium = pw.chromium ?? pw.default.chromium;
browser = await chromium.launch({
  headless: true, channel: 'chromium',
  args: ['--use-angle=d3d11', '--use-gl=angle', '--enable-gpu', '--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--enable-unsafe-webgpu'],
  ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const problems = [];
page.on('console', (m) => {
  const text = m.text();
  if (text.includes('powerPreference option is currently ignored')) return;
  if (m.type() === 'error' || /WGSL|GPUValidationError|Invalid .*Pipeline|createShaderModule|THREE\.TSL|THREE\.Node/i.test(text)) problems.push(text);
  else console.log('[page]', text.slice(0, 300));
});
page.on('pageerror', (e) => problems.push(String(e.stack || e)));
await page.goto(pathToFileURL(path.join(work, 'dist', 'index.html')).href);
const adapter = await page.evaluate(async () => {
  const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  return a ? `${a.info.vendor} ${a.info.architecture}${a.info.isFallbackAdapter ? ' FALLBACK' : ''}` : 'none';
});
console.log('[gpu]', adapter);
if (/none|fallback|swiftshader/i.test(adapter)) await bye(1, 'no hardware WebGPU adapter');
try {
  await page.waitForFunction(() => window.__preview, null, { timeout: 20000 });
  await page.evaluate(() => window.__preview.ready);
} catch (e) {
  for (const p of problems.slice(0, 8)) console.error('  !', p.slice(0, 3000));
  await bye(1, e);
}
fs.mkdirSync(out, { recursive: true });
for (const v of await page.evaluate(() => window.__preview.views)) {
  await page.evaluate(async (n) => { window.__preview.set(n); for (let i = 0; i < 12; i++) await new Promise((r) => requestAnimationFrame(r)); }, v);
  const file = path.join(out, `${v}.png`);
  await page.screenshot({ path: file });
  const s = await page.evaluate(() => window.__preview.stats());
  console.log(`[preview] ${file}  (${s.drawCalls} draws, ${(s.triangles / 1000).toFixed(1)}k tris)`);
}
if (problems.length) {
  console.error(`[preview] ${problems.length} error(s):`);
  for (const p of problems.slice(0, 10)) console.error('  !', p.slice(0, 3000));
}
await bye(problems.length ? 1 : 0);
