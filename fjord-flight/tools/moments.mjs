#!/usr/bin/env node
// moments: a second still from every camera, a few seconds further into its shot (the skim after the pass, the
// spray as the plane breaks out into the light), so a critic sees more than one frozen frame per camera.
//
//   node tools/moments.mjs [--html index.html] [--out stills/moments] [--size 1920x1080]
//
// Runs on the real GPU only; every exit path closes the browser.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i === -1 ? def : args[i + 1]; };
const html = path.resolve(String(opt('html', 'index.html')));
const out = path.resolve(String(opt('out', 'stills/moments')));
const [W, H] = String(opt('size', '1920x1080')).split('x').map(Number);
// Another moment of each shot, in seconds after its cut: the skim as the plane comes over, the spray breaking
// out into the light, the others a few seconds on. `village` is the wide camera further along, where the
// white church stands at the water's edge, `farm` where the red farmhouse sits on its ledge, and `bank` the chase
// camera inside a bank of mist.
const MOMENTS = {
  chase: { camera: 'chase', at: 8.4 }, skim: { camera: 'skim', at: 2.2 }, wide: { camera: 'wide', at: 8.5 },
  cockpit: { camera: 'cockpit', at: 5.6 }, spray: { camera: 'spray', at: 5.6 },
  village: { camera: 'wide', at: 2.0, z: 3300, hour: 0.62, seed: 3 }, bank: { camera: 'chase', at: 4.7, z: 1330, hour: 0.42, seed: 9 },
  farm: { camera: 'wide', at: 3.0, z: 700, hour: 0.62, seed: 3 },
};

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
setTimeout(() => bye(1, 'watchdog'), 240000).unref();

const req = createRequire(path.join(process.cwd(), 'package.json'));
const mod = await import(pathToFileURL(req.resolve('playwright')).href);
const chromium = mod.chromium ?? mod.default.chromium;
browser = await chromium.launch({
  headless: true, channel: 'chromium',
  args: ['--use-angle=d3d11', '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--enable-unsafe-webgpu'],
  ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const problems = [];
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /WGSL|GPUValidationError|Invalid .*Pipeline|THREE\.TSL|THREE\.Node/i.test(t)) problems.push(t); });
page.on('pageerror', (e) => problems.push(String(e.stack || e)));
await page.goto(`${pathToFileURL(html).href}?hud=0`);
const adapter = await page.evaluate(async () => { const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }); return a ? `${a.info.vendor} ${a.info.architecture}${a.info.isFallbackAdapter ? ' FALLBACK' : ''}` : 'none'; });
console.log('[gpu]', adapter);
if (/none|fallback|swiftshader/i.test(adapter)) await bye(1, 'no hardware WebGPU adapter');
await page.waitForFunction(() => window.__worldTaste, null, { timeout: 20000 });
await page.evaluate(() => window.__worldTaste.ready);
await page.waitForFunction(() => !document.querySelector('#wt-loader'), null, { timeout: 8000 }).catch(() => {});
fs.mkdirSync(out, { recursive: true });
for (const [name, { camera, ...place }] of Object.entries(MOMENTS)) {
  await page.evaluate(async ({ camera, place }) => { await window.__worldTaste.setCamera(camera, place); }, { camera, place });
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file });
  console.log('[moments]', path.relative(process.cwd(), file), `${camera} ${place.at}s into the shot`);
}
if (problems.length) {
  console.error(`[moments] ${problems.length} error(s):`);
  for (const p of [...new Set(problems)].slice(0, 8)) console.error('  !', p.slice(0, 1500));
}
await bye(problems.length ? 1 : 0);
