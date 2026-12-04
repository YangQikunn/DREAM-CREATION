#!/usr/bin/env node
// perf: flies the built world in director mode on the real GPU and measures how cleanly it would record.
//
//   node tools/perf.mjs [--html index.html] [--seconds 120] [--headed] [--size 1920x1080] [--z 0]
//                       [--shots dir]   also save a still 3 s after every cut (stills disturb timing: use a
//                                        separate run for numbers)
//
// Reports frame intervals (what a screen recorder sees), GPU time per frame (timestamp queries), the worst
// frames with what happened around them, console errors, and the shot list. Exits 1 on errors or a CPU
// rasteriser. Every exit path closes the browser.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return def;
  const v = args[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const html = path.resolve(String(opt('html', 'index.html')));
const SECONDS = Number(opt('seconds', 120));
const HEADED = opt('headed', false) === true;
const [W, H] = String(opt('size', '1920x1080')).split('x').map(Number);
const SHOTS = opt('shots', null);
const Z = Number(opt('z', 0));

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
  headless: !HEADED, channel: 'chromium',
  args: ['--use-angle=d3d11', '--use-gl=angle', '--enable-gpu', '--enable-gpu-rasterization', '--ignore-gpu-blocklist',
    '--force_high_performance_gpu', '--enable-unsafe-webgpu', '--autoplay-policy=no-user-gesture-required',
    `--window-size=${W},${H}`, '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const problems = [];
page.on('console', (m) => {
  const text = m.text();
  if (text.includes('powerPreference option is currently ignored')) return;
  if (m.type() === 'error' || /WGSL|GPUValidationError|Invalid .*Pipeline|createShaderModule|THREE\.TSL|THREE\.Node/i.test(text)) problems.push(text);
  else if (/^\[(gpu|world|perf|trees|chunk)\]/.test(text) || m.type() === 'warning') console.log('[page]', text.slice(0, 300));
});
page.on('pageerror', (e) => problems.push(String(e.stack || e)));

const url = new URL(pathToFileURL(html).href);
url.searchParams.set('hud', '0');
url.searchParams.set('perf', '1');
if (Z) url.searchParams.set('z', String(Z));
await page.goto(url.href);
const adapter = await page.evaluate(async () => {
  const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  return a ? `${a.info.vendor} ${a.info.architecture}${a.info.isFallbackAdapter ? ' FALLBACK' : ''}` : 'none';
});
console.log('[gpu]', adapter, HEADED ? '(headed)' : '(headless)');
if (/none|fallback|swiftshader/i.test(adapter)) await bye(1, 'no hardware WebGPU adapter');

try {
  await page.waitForFunction(() => window.__worldTaste, null, { timeout: 20000 });
  const info = await page.evaluate(() => window.__worldTaste.ready);
  console.log(`[perf] ready in ${info.ms} ms`);
} catch (e) {
  for (const p of problems.slice(0, 8)) console.error('  !', p.slice(0, 2000));
  await bye(1, e);
}

await page.evaluate(() => { window.__worldTaste.director(true); window.__perf.frames.length = 0; window.__perf.gpu.length = 0; window.__perf.marks.length = 0; });
if (SHOTS) fs.mkdirSync(path.resolve(String(SHOTS)), { recursive: true });

const log = [];
let last = '', cutAt = 0, shotIndex = 0, taken = true;
const start = Date.now();
while (Date.now() - start < SECONDS * 1000) {
  await new Promise((r) => setTimeout(r, 250));
  const s = await page.evaluate(() => window.__worldTaste.state());
  const key = `${s.shot}:${s.cuts}`;
  if (key !== last) {
    last = key; cutAt = Date.now(); shotIndex++; taken = false;
    log.push({ t: ((Date.now() - start) / 1000).toFixed(1), shot: s.shot, z: Math.round(s.z), hour: s.hour.toFixed(3), originZ: s.originZ, progress: s.progress.toFixed(2) });
  }
  if (SHOTS && !taken && Date.now() - cutAt > 3000) {
    taken = true;
    await page.screenshot({ path: path.join(path.resolve(String(SHOTS)), `${String(shotIndex).padStart(2, '0')}-${s.shot}-z${Math.round(s.z)}.png`) });
  }
}

const data = await page.evaluate(() => ({ frames: window.__perf.frames, gpu: window.__perf.gpu, marks: window.__perf.marks, stats: window.__worldTaste.stats() }));
const pct = (list, p) => { const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0; };
const frames = data.frames.slice(2);
const mean = frames.reduce((a, b) => a + b, 0) / frames.length;
console.log('\n[perf] shots (t, camera, z, hour):');
for (const l of log) console.log(`   ${l.t.padStart(6)}s  ${l.shot.padEnd(8)} z=${l.z}  hour=${l.hour}  origin=${l.originZ}  detail=${l.progress}`);
console.log(`\n[perf] ${frames.length} frames, mean ${mean.toFixed(2)} ms (${(1000 / mean).toFixed(0)} fps)`);
console.log(`[perf] frame interval p50 ${pct(frames, 0.5).toFixed(1)}  p95 ${pct(frames, 0.95).toFixed(1)}  p99 ${pct(frames, 0.99).toFixed(1)}  max ${pct(frames, 1).toFixed(1)} ms`);
const over = (ms) => frames.filter((f) => f > ms).length;
console.log(`[perf] frames over 16.9 ms: ${over(16.9)}  over 25 ms: ${over(25)}  over 34 ms (a dropped frame at 60): ${over(34)}`);
if (data.gpu.length) console.log(`[perf] GPU per frame: mean ${(data.gpu.reduce((a, b) => a + b, 0) / data.gpu.length).toFixed(2)}  p95 ${pct(data.gpu, 0.95).toFixed(2)}  p99 ${pct(data.gpu, 0.99).toFixed(2)}  max ${pct(data.gpu, 1).toFixed(2)} ms`);
const worst = data.frames.map((ms, i) => ({ ms, i })).slice(2).sort((a, b) => b.ms - a.ms).slice(0, 12).filter((w) => w.ms > 20);
if (worst.length) {
  console.log('[perf] worst frames and what happened within 3 frames before them:');
  for (const w of worst) console.log(`   ${w.ms.toFixed(1)} ms  at frame ${w.i}: ${data.marks.filter((m) => m.f >= w.i - 3 && m.f <= w.i).map((m) => m.what).join(', ') || '-'}`);
}
console.log(`[perf] last frame: ${data.stats.drawCalls} draws, ${(data.stats.triangles / 1e6).toFixed(2)}M triangles`);
if (problems.length) {
  console.error(`[perf] ${problems.length} console/page error(s):`);
  for (const p of [...new Set(problems)].slice(0, 10)) console.error('  !', p.slice(0, 1500));
}
await bye(problems.length ? 1 : 0);
