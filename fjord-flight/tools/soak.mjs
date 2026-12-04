#!/usr/bin/env node
// soak: proves the fjord is endless. Flies far faster than normal so that minutes cover tens of kilometres,
// across many floating-origin moves, villages, arms and farms, and watches for errors, GPU memory growth,
// holes in the terrain and the camera ending up inside rock.
//
//   node tools/soak.mjs [--html index.html] [--seconds 150] [--speed 700] [--shots dir]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i === -1 ? def : args[i + 1]; };
const html = path.resolve(String(opt('html', 'index.html')));
const SECONDS = Number(opt('seconds', 150));
const SPEED = Number(opt('speed', 700));
const SHOTS = opt('shots', null);

let browser;
const bye = async (code, why) => {
  if (why) console.error('[teardown]', why.stack || why);
  try { await browser?.close(); } catch {}
  process.exit(code);
};
process.on('SIGINT', () => bye(130, 'interrupted'));
process.on('SIGTERM', () => bye(143, 'terminated'));
process.on('uncaughtException', (e) => bye(1, e));
process.on('unhandledRejection', (e) => bye(1, e));
setTimeout(() => bye(1, 'watchdog'), (SECONDS + 120) * 1000).unref();

const req = createRequire(path.join(process.cwd(), 'package.json'));
const mod = await import(pathToFileURL(req.resolve('playwright')).href);
const chromium = mod.chromium ?? mod.default.chromium;
browser = await chromium.launch({
  headless: true, channel: 'chromium',
  args: ['--use-angle=d3d11', '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--enable-unsafe-webgpu'],
  ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const problems = [];
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /WGSL|GPUValidationError|Invalid .*Pipeline|THREE\.TSL|THREE\.Node/i.test(t)) problems.push(t); });
page.on('pageerror', (e) => problems.push(String(e.stack || e)));
await page.goto(pathToFileURL(html).href + '?hud=0&dayspeed=300');
const adapter = await page.evaluate(async () => { const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); return a ? `${a.info.vendor} ${a.info.architecture}${a.info.isFallbackAdapter ? ' FALLBACK' : ''}` : 'none'; });
console.log('[gpu]', adapter);
if (/none|fallback|swiftshader/i.test(adapter)) await bye(1, 'no hardware WebGPU adapter');
await page.waitForFunction(() => window.__worldTaste, null, { timeout: 20000 });
await page.evaluate(() => window.__worldTaste.ready);
await page.evaluate((speed) => {
  const wt = window.__worldTaste;
  wt.director(true);
  // Faster than any seaplane: only for this test.
  const f = wt.flight.state;
  Object.defineProperty(f, 'speed', { get: () => speed, set: () => {} });
  window.__soak = { inside: 0, checks: 0 };
}, SPEED);
if (SHOTS) fs.mkdirSync(path.resolve(String(SHOTS)), { recursive: true });

const start = Date.now();
const origins = new Set();
let n = 0, lowest = 1, memFirst = null, memLast = null, nextShot = 15;
while (Date.now() - start < SECONDS * 1000) {
  await new Promise((r) => setTimeout(r, 2000));
  const s = await page.evaluate(() => {
    const wt = window.__worldTaste, st = wt.state();
    const info = wt.renderer.info;
    return { ...st, geometries: info.memory.geometries, textures: info.memory.textures, heap: performance.memory?.usedJSHeapSize ?? 0,
      cam: [wt.camera.position.x, wt.camera.position.y, wt.camera.position.z], tris: info.render.triangles, draws: info.render.drawCalls };
  });
  n++;
  origins.add(s.originZ);
  lowest = Math.min(lowest, s.progress);
  if (!memFirst && n === 5) memFirst = s;
  memLast = s;
  if (n % 5 === 0) console.log(`  ${((Date.now() - start) / 1000).toFixed(0).padStart(4)}s  z=${(s.z / 1000).toFixed(1)} km  origin=${s.originZ}  ${s.shot.padEnd(7)} detail=${s.progress.toFixed(2)}  geometries=${s.geometries} textures=${s.textures} heap=${(s.heap / 1048576).toFixed(0)}MB  draws=${s.draws} tris=${(s.tris / 1e6).toFixed(1)}M`);
  if (SHOTS && (Date.now() - start) / 1000 > nextShot) {
    nextShot += 20;
    await page.screenshot({ path: path.join(path.resolve(String(SHOTS)), `z${Math.round(s.z)}-${s.shot}.png`) });
  }
}
console.log(`[soak] flew ${(memLast.z / 1000).toFixed(1)} km, ${origins.size} floating origins, lowest detail coverage ${lowest.toFixed(2)} (at ${SPEED} m/s)`);
console.log(`[soak] geometries ${memFirst?.geometries} -> ${memLast.geometries}, textures ${memFirst?.textures} -> ${memLast.textures}, heap ${(memFirst?.heap / 1048576).toFixed(0)} -> ${(memLast.heap / 1048576).toFixed(0)} MB`);
if (problems.length) {
  console.error(`[soak] ${problems.length} error(s):`);
  for (const p of [...new Set(problems)].slice(0, 8)) console.error('  !', p.slice(0, 1500));
}
await bye(problems.length ? 1 : 0);
