#!/usr/bin/env node
// Renders the film frame by frame from the built flight: no screen recording. (The method of the Golden Line
// film, sonnet-next/tools/render-video.mjs.)
//   node tools/render-video.mjs [--html index.html] [--plan tools/film.json] [--out fjord-flight.mp4]
//                               [--work .work/film] [--only name,name] [--seconds N] [--scale 1|2]
// Each take is drawn supersampled, one frame per 1/60 s of the flight, and kept as a lossless PNG.
// The soundtrack is rendered offline from the same frames by the live sound engine and levelled to -14 LUFS.
// One NVENC pass then writes the film from the PNGs and the sound: H.264 High, yuv420p, 1080p60, about 63 Mbit/s
// video (no size limit) and AAC 320k, with a keyframe on every cut. The result is checked.
// Exits 1 if any check fails. Runs on the RTX 4060 only; every exit path closes the browser and ffmpeg.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (key, fallback) => {
  const i = args.indexOf(`--${key}`);
  return i === -1 ? fallback : args[i + 1];
};
const plan = JSON.parse(fs.readFileSync(path.resolve(opt('plan', 'tools/film.json')), 'utf8'));
const HTML = path.resolve(opt('html', 'index.html'));
const FILM = path.resolve(opt('out', 'fjord-flight.mp4'));
const WORK = path.resolve(opt('work', '.work/film'));
const ONLY = opt('only', null)?.split(',');
const SECONDS = opt('seconds', null);
const SCALE = Number(opt('scale', plan.scale));
const { fps: FPS, width: W, height: H } = plan;
const TARGET_LUFS = -14;
const AUDIO_KBPS = 320;
const VIDEO_MBPS = 58, MIN_VIDEO_MBPS = 60, MAX_AIM_MBPS = 66.5;   // first ask for the rate (the encoder overshoots); the film must carry at least MIN
const segments = plan.segments.filter((s) => !ONLY || ONLY.includes(s.name)).map((s) => (SECONDS ? { ...s, seconds: Number(SECONDS) } : s));

// ---------------------------------------------------------------- teardown, installed before anything starts
const STALL_MS = 6 * 60 * 1000;
let browser = null, progressAt = Date.now();
const alive = () => { progressAt = Date.now(); };
const children = new Set();
const bye = async (code, why) => {
  if (why) console.error('[teardown]', why.stack || why);
  for (const child of children) { try { child.kill('SIGKILL'); } catch {} }
  // a hung page must not stop the tool from leaving
  try { await Promise.race([browser?.close(), new Promise((r) => setTimeout(r, 8000))]); } catch {}
  process.exit(code);
};
setInterval(() => { if (Date.now() - progressAt > STALL_MS) bye(1, 'stalled: nothing has moved for six minutes'); }, 10000).unref();
process.on('exit', () => { for (const child of children) { try { child.kill('SIGKILL'); } catch {} } });
process.on('SIGINT', () => bye(130, 'interrupted'));
process.on('SIGTERM', () => bye(143, 'terminated'));
process.on('uncaughtException', (e) => bye(1, e));
process.on('unhandledRejection', (e) => bye(1, e));

/** The GPU belongs to the game while VALORANT runs. */
const gameRunning = () => {
  try { return /VALORANT-Win64-Shipping/i.test(execSync('tasklist /FI "IMAGENAME eq VALORANT-Win64-Shipping.exe"', { encoding: 'utf8' })); } catch { return false; }
};

/** Runs ffmpeg or ffprobe to completion; resolves with everything it printed. */
function run(command, argv, { input = false } = {}) {
  const child = spawn(command, argv, { stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'] });
  children.add(child);
  let out = '', err = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err = (err + d).slice(-200000); alive(); });   // (ffmpeg prints progress while it works)
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => {
      children.delete(child);
      alive();
      if (code === 0) resolve({ out, err });
      else reject(new Error(`${command} exited with ${code}\n${err.slice(-3000)}`));
    });
  });
  done.catch(() => {});                 // reported where it is awaited
  return { child, done };
}
const ffmpeg = (argv) => run('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...argv]).done;

// The frames are full-range sRGB: convert with the BT.709 matrix players assume for HD, and say so in the stream.
const TO_YUV = 'scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p,'
  + 'setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709';
// Every frame is kept as a lossless PNG (f00000.png, f00001.png ... across all the takes), so the film is encoded
// once, from the pictures themselves.
const FRAMES = path.join(WORK, 'frames');
const frameFile = (n) => path.join(FRAMES, `f${String(n).padStart(5, '0')}.png`);

// ---------------------------------------------------------------- audio helpers
function writeWav(file, samples, rate) {
  const data = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8);
  head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(3, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 8, 28); head.writeUInt16LE(8, 32); head.writeUInt16LE(32, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([head, data]));
}

async function loudness(file, from = null, seconds = null) {
  const cut = from === null ? [] : ['-ss', from.toFixed(4), '-t', seconds.toFixed(4)];
  const { err } = await ffmpeg([...cut, '-i', file, '-vn', '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-']);
  const summary = err.slice(err.lastIndexOf('Summary:'));
  const pick = (re) => Number(summary.match(re)?.[1]);
  return { lufs: pick(/I:\s+(-?[\d.]+|-?inf|nan) LUFS/), peak: pick(/Peak:\s+(-?[\d.]+|-?inf) dBFS/), range: pick(/LRA:\s+([\d.]+) LU/) };
}

// ---------------------------------------------------------------- render
fs.mkdirSync(path.join(WORK, 'stills'), { recursive: true });
fs.rmSync(FRAMES, { recursive: true, force: true });      // (only this tool's own frames of an earlier run)
fs.mkdirSync(FRAMES, { recursive: true });
if (gameRunning()) await bye(75, 'VALORANT is running: the GPU is not ours');
const req = createRequire(path.join(process.cwd(), 'package.json'));
const mod = await import(pathToFileURL(req.resolve('playwright')).href);
const chromium = mod.chromium ?? mod.default.chromium;
browser = await chromium.launch({
  headless: true, channel: 'chromium',
  args: ['--use-angle=d3d11', '--use-gl=angle', '--enable-gpu', '--enable-gpu-rasterization', '--ignore-gpu-blocklist',
    '--force_high_performance_gpu', '--enable-unsafe-webgpu', '--autoplay-policy=no-user-gesture-required'],
  ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const problems = [];
page.on('console', (m) => {
  const t = m.text();
  if (t.includes('powerPreference')) return;
  if (m.type() === 'error' || /WGSL|GPUValidationError|Invalid .*Pipeline|createShaderModule|THREE\.TSL|THREE\.Node|Out of memory/i.test(t)) problems.push(t.slice(0, 600));
});
page.on('pageerror', (e) => problems.push(String(e.stack || e)));
page.on('crash', () => bye(1, 'the page crashed'));
await page.goto(`${pathToFileURL(HTML).href}?hud=0&mute=1`, { waitUntil: 'load', timeout: 90000 });
const gpu = await page.evaluate(async () => {
  const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  const gl = document.createElement('canvas').getContext('webgl2');
  const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
  return { webgpu: a ? `${a.info.vendor} ${a.info.architecture}${a.info.isFallbackAdapter ? ' FALLBACK' : ''}` : 'none', webgl: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown' };
});
console.log(`[gpu] webgpu: ${gpu.webgpu} | webgl: ${gpu.webgl}`);
if (!/nvidia/i.test(gpu.webgpu) || /fallback/i.test(gpu.webgpu) || /swiftshader|llvmpipe|software|basic render/i.test(gpu.webgl)) await bye(1, 'not on the RTX 4060');
await page.waitForFunction(() => window.__worldTaste, null, { timeout: 60000 });
await page.evaluate(() => window.__worldTaste.ready);
alive();
const surface = await page.evaluate((o) => window.__worldTaste.film.begin(o), { width: W, height: H, scale: SCALE });
console.log(`[film] drawing at ${surface.drawing.join('x')}, delivering ${surface.picture.join('x')} at ${FPS} fps`);
if (surface.drawing[0] !== W * SCALE) await bye(1, `unexpected drawing size ${surface.drawing}`);

const takes = [], report = [];
const started = Date.now();
let done = 0;
for (const segment of segments) {
  if (gameRunning()) await bye(75, 'VALORANT started: the render stops here; run it again later');
  const composed = await page.evaluate((o) => window.__worldTaste.film.prepare(o), segment);
  alive();
  const count = Math.round(segment.seconds * FPS);
  const frames = [];
  let repeats = 0, previousHash = '', widest = 0;
  for (let i = 0; i < count; i++) {
    const shot = await page.evaluate(() => window.__worldTaste.film.next());
    const png = Buffer.from(shot.png, 'base64');
    const hash = crypto.createHash('md5').update(png).digest('hex');
    if (hash === previousHash) repeats++;
    previousHash = hash;
    const r = shot.record;
    if (i) {
      const last = frames[i - 1];
      const moved = Math.hypot(r.world[0] - last.world[0], r.world[1] - last.world[1], r.world[2] - last.world[2]);
      widest = Math.max(widest, moved);
      // a take must be one continuous camera: no cut, no replay, no jump down the fjord
      if (r.cuts !== last.cuts || r.shot !== last.shot || moved > 3) {
        await bye(1, `${segment.name}: the camera jumped inside the take at frame ${i} (moved ${moved.toFixed(1)} m, ${last.shot} -> ${r.shot})`);
      }
    }
    frames.push(r);
    await fs.promises.writeFile(frameFile(done), png);
    alive();
    if (i === Math.round(count / 2)) fs.writeFileSync(path.join(WORK, 'stills', `${segment.name}.png`), png);
    done++;
    if (i % 120 === 119 || i === count - 1) console.log(`[film] ${segment.name} ${i + 1}/${count}  (${(done / ((Date.now() - started) / 1000)).toFixed(1)} frames/s)`);
  }
  takes.push(frames);
  report.push({ name: segment.name, shot: frames[0].shot, frames: count, repeats, widestStepM: Math.round(widest * 100) / 100, composedZ: Math.round(composed.z), hour: [frames[0].hour, frames[count - 1].hour] });
}
if (problems.length) await bye(1, `the page reported problems:\n${[...new Set(problems)].slice(0, 8).join('\n')}`);

console.log('[film] rendering the soundtrack');
const sound = await page.evaluate((o) => window.__worldTaste.film.soundtrack(o.takes, { fps: o.fps }), { takes, fps: FPS });
alive();
if (problems.length) await bye(1, `the page reported problems:\n${[...new Set(problems)].slice(0, 8).join('\n')}`);
const bytes = Buffer.concat(sound.chunks.map((c) => Buffer.from(c, 'base64')));
const samples = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
await page.evaluate(() => window.__worldTaste.film.end());
await browser.close();
browser = null;

// ---------------------------------------------------------------- level the sound: clearly audible, never clipped
const rate = sound.rate;
const rawWav = path.join(WORK, 'soundtrack.raw.wav');
writeWav(rawWav, samples, rate);
const whole = await loudness(rawWav);
if (!Number.isFinite(whole.lufs)) await bye(1, 'the soundtrack is silent');
const overall = TARGET_LUFS - whole.lufs;
const spans = [];
let cursor = 0;
for (const take of takes) {
  const length = Math.round((take.length / FPS) * rate);
  spans.push({ from: cursor, length });
  cursor += length;
}
// Quiet takes (the plane far off) are lifted part of the way, so they stay audible but still sound distant.
for (const span of spans) {
  const own = await loudness(rawWav, span.from / rate, span.length / rate);
  const lift = Number.isFinite(own.lufs) ? Math.min(8, Math.max(-4, 0.55 * (TARGET_LUFS - (own.lufs + overall)))) : 0;
  span.rawLufs = own.lufs;
  span.gainDb = overall + lift;
}
const levelled = new Float32Array(samples.length);
const RAMP = Math.round(0.04 * rate);
for (const [i, span] of spans.entries()) {
  const gain = 10 ** (span.gainDb / 20);
  const before = i ? 10 ** (spans[i - 1].gainDb / 20) : gain;
  for (let k = 0; k < span.length && span.from + k < samples.length / 2; k++) {
    const g = k < RAMP ? before + (gain - before) * (k / RAMP) : gain;
    const at = (span.from + k) * 2;
    levelled[at] = samples[at] * g;
    levelled[at + 1] = samples[at + 1] * g;
  }
}
const levelledWav = path.join(WORK, 'soundtrack.levelled.wav');
writeWav(levelledWav, levelled, rate);
const finalWav = path.join(WORK, 'soundtrack.wav');
const total = spans.reduce((a, s) => a + s.length, 0) / rate;
// A look-ahead limiter at 4x the sample rate keeps true peaks under -1.5 dB; short fades open and close the film.
// If limiting leaves the mix short of the target, make the difference up ahead of the limiter and run it again.
let makeUp = 0;
for (let pass = 0; pass < 3; pass++) {
  await ffmpeg(['-i', levelledWav, '-af', `volume=${makeUp.toFixed(2)}dB,aresample=192000,alimiter=limit=0.82:attack=4:release=80:level=false:latency=true,aresample=${rate},afade=t=in:d=0.25,afade=t=out:st=${(total - 0.9).toFixed(3)}:d=0.9`,
    '-c:a', 'pcm_f32le', finalWav]);
  const reached = (await loudness(finalWav)).lufs;
  if (!(Math.abs(TARGET_LUFS - reached) > 0.5)) break;
  makeUp += TARGET_LUFS - reached;
}

// ---------------------------------------------------------------- one film, from the frames and the sound
let frameAt = 0;
const cutList = [];
const stamp = (f) => { const s = f / FPS; return `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(3).padStart(6, '0')}`; };
for (const take of report) {
  take.startFrame = frameAt;
  cutList.push(`${stamp(frameAt)} - ${stamp(frameAt + take.frames)}   frames ${frameAt}-${frameAt + take.frames - 1}   ${take.name}`);
  frameAt += take.frames;
}
fs.writeFileSync(path.join(WORK, 'cut-list.txt'), `${cutList.join('\n')}\n`);
const seconds = frameAt / FPS;
if (done !== frameAt) await bye(1, `${done} frames were drawn but the plan adds up to ${frameAt}`);
const keyTimes = report.map((t) => Math.max(0, t.startFrame / FPS - 0.5 / FPS).toFixed(5)).join(',');
// No size limit. The encoder's variable rate lands some way off what it is asked for, so the pass is repeated
// (at most twice more) until the picture carries between 60.5 and 66.5 Mbit/s, aiming for about 63: over the 60
// the film must have, and a few hundred MB. H.264 High at level 5.1 allows it at 1080p60.
// (The PNGs are read by ffmpeg on the CPU: no hardware decoder exists for them. Everything else is NVENC/NVDEC.)
let videoBits = VIDEO_MBPS * 1e6;
let size = 0;
for (let attempt = 0; attempt < 3; attempt++) {
  await ffmpeg(['-framerate', String(FPS), '-start_number', '0', '-i', path.join(FRAMES, 'f%05d.png'), '-i', finalWav, '-map', '0:v', '-map', '1:a',
    '-vf', TO_YUV,
    '-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-profile:v', 'high', '-level:v', '5.1', '-rc', 'vbr', '-multipass', 'fullres',
    '-b:v', String(videoBits), '-maxrate', String(Math.round(videoBits * 1.25)), '-bufsize', String(Math.round(videoBits * 2)),
    '-spatial-aq', '1', '-temporal-aq', '1', '-rc-lookahead', '32', '-bf', '3', '-b_ref_mode', 'middle', '-g', String(FPS * 2),
    '-forced-idr', '1', '-force_key_frames', keyTimes, '-pix_fmt', 'yuv420p',
    '-color_range', 'tv', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    '-c:a', 'aac', '-b:a', `${AUDIO_KBPS}k`, '-ar', String(rate), '-shortest', '-movflags', '+faststart', '-video_track_timescale', '15360', FILM]);
  size = fs.statSync(FILM).size;
  const gotMbps = (size * 8 / seconds - AUDIO_KBPS * 1000) / 1e6;
  console.log(`[film] pass ${attempt + 1}: asked for ${(videoBits / 1e6).toFixed(1)} Mbit/s, got about ${gotMbps.toFixed(1)} Mbit/s (${(size / 1e6).toFixed(1)} MB)`);
  if (gotMbps >= MIN_VIDEO_MBPS + 0.5 && gotMbps <= MAX_AIM_MBPS) break;
  videoBits = Math.round(videoBits * ((gotMbps < MIN_VIDEO_MBPS ? 64 : 63) / Math.max(gotMbps, 1)));
}

// ---------------------------------------------------------------- check what was written
const probe = JSON.parse((await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', FILM]).done).out);
const v = probe.streams.find((s) => s.codec_type === 'video'), a = probe.streams.find((s) => s.codec_type === 'audio');
const packets = (await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time,flags', '-of', 'csv=p=0', FILM]).done).out
  .trim().split(/\r?\n/).map((l) => { const [t, f] = l.split(','); return { t: Number(t), key: f.startsWith('K') }; }).sort((x, y) => x.t - y.t);
const uneven = packets.filter((p, i) => i && Math.abs(p.t - packets[i - 1].t - 1 / FPS) > 0.0006).length;
const cutsWithoutKey = report.filter((t) => !packets[t.startFrame]?.key).map((t) => t.name);
const decoded = await ffmpeg(['-hwaccel', 'cuda', '-i', FILM, '-map', '0:v', '-f', 'null', '-']);
const decodedFrames = Number([...decoded.err.matchAll(/frame=\s*(\d+)/g)].pop()?.[1]);
const finalSound = await loudness(FILM);
const takeSound = [];
for (const [i] of report.entries()) takeSound.push((await loudness(FILM, spans[i].from / rate, spans[i].length / rate)).lufs);
const summary = {
  file: FILM,
  bytes: size,
  video: { codec: v.codec_name, profile: v.profile, size: `${v.width}x${v.height}`, fps: v.avg_frame_rate, frames: Number(v.nb_frames), pixelFormat: v.pix_fmt,
    colour: `${v.color_space}/${v.color_primaries}/${v.color_transfer}`, mbps: Math.round(Number(v.bit_rate || probe.format.bit_rate - AUDIO_KBPS * 1000) / 1e5) / 10 },
  audio: { codec: a?.codec_name, rate: a?.sample_rate, channels: a?.channels, kbps: Math.round(Number(a?.bit_rate) / 1000), lufs: finalSound.lufs, truePeakDb: finalSound.peak, rangeLU: finalSound.range },
  seconds: Number(probe.format.duration), expectedFrames: frameAt, decodedFrames, unevenFrameTimes: uneven, cutsWithoutKeyframe: cutsWithoutKey,
  takes: report.map((t, i) => ({ name: t.name, shot: t.shot, frames: t.frames, identicalFrames: t.repeats, widestCameraStepM: t.widestStepM, hour: t.hour.map((x) => Math.round(x * 1000) / 1000),
    lufsInFilm: takeSound[i], rawLufs: spans[i].rawLufs, gainDb: Math.round(spans[i].gainDb * 10) / 10 })),
  audioSeconds: Number(a?.duration), videoSeconds: Number(v.duration),
  renderMinutes: Math.round((Date.now() - started) / 6000) / 10,
};
fs.writeFileSync(path.join(WORK, 'report.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
const bad = [];
if (summary.video.codec !== 'h264' || summary.video.size !== `${W}x${H}` || summary.video.fps !== `${FPS}/1`) bad.push('wrong video format');
if (summary.video.profile !== 'High' || summary.video.pixelFormat !== 'yuv420p') bad.push(`profile ${summary.video.profile}, pixel format ${summary.video.pixelFormat}: wanted High, yuv420p`);
if (!(summary.video.mbps >= MIN_VIDEO_MBPS)) bad.push(`video is ${summary.video.mbps} Mbit/s, under ${MIN_VIDEO_MBPS}`);
// (Encoded at 320k; the AAC encoder spends fewer bits on simple stretches, so what is measured sits a little under.)
if (summary.audio.codec !== 'aac' || !(summary.audio.kbps >= 280)) bad.push(`audio is ${summary.audio.codec} ${summary.audio.kbps} kbit/s, wanted AAC 320k`);
if (decodedFrames !== frameAt || summary.video.frames !== frameAt) bad.push('frame count differs');
if (!SECONDS && !ONLY && frameAt !== 60 * FPS) bad.push(`the film is ${frameAt / FPS} s, not 60`);
if (uneven) bad.push(`${uneven} uneven frame times`);
if (cutsWithoutKey.length) bad.push(`cuts without a keyframe: ${cutsWithoutKey}`);
if (!a) bad.push('no audio');
if (report.some((t) => t.repeats > 2)) bad.push('repeated pictures inside a take');
if (!(Math.abs(summary.audio.lufs - TARGET_LUFS) <= 1)) bad.push(`loudness ${summary.audio.lufs} LUFS`);
if (!(summary.audio.truePeakDb <= -1)) bad.push(`true peak ${summary.audio.truePeakDb} dB`);
if (!(Math.abs(summary.audioSeconds - summary.videoSeconds) <= 0.045)) bad.push(`sound is ${summary.audioSeconds} s, picture ${summary.videoSeconds} s`);
if (summary.video.colour !== 'bt709/bt709/bt709') bad.push(`colour tags ${summary.video.colour}`);
console.log(bad.length ? `[film] FAILED CHECKS: ${bad.join('; ')}` : '[film] all checks passed');
// The PNGs run to about 12 GB: kept only if something failed (so the encode can be redone) or --keep-frames is given.
if (!bad.length && !args.includes('--keep-frames')) fs.rmSync(FRAMES, { recursive: true, force: true });
await bye(bad.length ? 1 : 0);
