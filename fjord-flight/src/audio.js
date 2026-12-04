// All the sound, synthesised with Web Audio: a radial-engined floatplane (exhaust, propeller, airframe), wind
// with slow gusts, up to four waterfalls, herring gulls and the echo of the fjord walls. No files, no libraries.
// The long textures are computed once into AudioBuffers when the sound starts; after that everything runs in
// native audio nodes and update() only moves AudioParams (no per-sample JavaScript, no ScriptProcessor).
//
//   const audio = createAudio();
//   addEventListener('keydown', () => audio.start());      // any user gesture; safe to call again and again
//   audio.update(dt, { view, camera, plane, waterfalls, gulls, cut });
//
// createAudio({ context }) renders into a given context (an OfflineAudioContext for tests).
import { Rng, clamp, lerp, smoothstep, hashFloat, TAU } from './lib/core.js';

const SOUND_SPEED = 343;
const OWN_RATE = 48000;       // sample rate of the context createAudio makes itself
const BASE_FIRING = 90;       // Hz: firing rate of the engine loop at playbackRate 1
const CEILING = 0.84;         // nothing leaves the soft clipper above this (-1.5 dBFS)

// The master compressor. Chrome's DynamicsCompressorNode adds make-up gain of its own; TRIM takes it back
// (measured in .work/audio: a quiet tone must come out as loud as it went in).
export const COMPRESSOR = { threshold: -10, knee: 6, ratio: 4, attack: 0.005, release: 0.28 };
const TRIM = 0.68;

// Level of each layer in each shot. `outside` is how much of the outside world reaches the listener.
const MIX = {
  chase:   { engine: 0.72, cabin: 0, wind: 1.00, windCut: 14000, water: 1.20, gulls: 0.90, echo: 0.90, outside: 20000 },
  skim:    { engine: 1.12, cabin: 0, wind: 0.30, windCut: 9000, water: 0.90, gulls: 1.00, echo: 1.15, outside: 20000 },
  wide:    { engine: 0.95, cabin: 0, wind: 0.34, windCut: 5000, water: 0.55, gulls: 0.80, echo: 1.30, outside: 20000 },
  cockpit: { engine: 0.00, cabin: 1, wind: 0.80, windCut: 1700, water: 0.34, gulls: 0.25, echo: 0.00, outside: 950 },
  spray:   { engine: 0.42, cabin: 0, wind: 0.55, windCut: 11000, water: 1.60, gulls: 0.35, echo: 0.65, outside: 20000 },
};

// Distance (camera to the nearest point of a waterfall, metres) at which the spray starts to be heard on the
// microphone, and where it is full. The great falls are flown past at 50-65 m: their spray reaches that far.
const SPRAY_FAR = 98;
const SPRAY_FULL = 50;

// ------------------------------------------------------------------------------------------------ DSP helpers

/** RBJ cookbook biquad run over a Float32Array. */
function biquad(input, sr, type, freq, q = 0.707) {
  const w = (TAU * Math.min(freq, sr * 0.45)) / sr;
  const cs = Math.cos(w), alpha = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === 'lowpass') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; }
  else if (type === 'highpass') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
  else { b0 = alpha; b1 = 0; b2 = -alpha; }       // band pass, 0 dB at the centre
  const a0 = 1 + alpha, a1 = -2 * cs, a2 = 1 - alpha;
  const out = new Float32Array(input.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i];
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

const white = (n, rng) => {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rng.next() * 2 - 1;
  return out;
};

function pink(n, rng) {
  const out = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = rng.next() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return out;
}

function brown(n, rng) {
  const out = new Float32Array(n);
  let v = 0;
  for (let i = 0; i < n; i++) {
    v = (v + (rng.next() * 2 - 1) * 0.02) * 0.998;
    out[i] = v * 3.5;
  }
  return out;
}

/** Smooth random control signal, about `rate` new values a second, within -1..1. */
function wander(n, sr, rate, rng) {
  const out = new Float32Array(n);
  const step = sr / rate;
  let a = rng.range(-1, 1), b = rng.range(-1, 1), next = step, last = 0;
  for (let i = 0; i < n; i++) {
    if (i >= next) { a = b; b = rng.range(-1, 1); last = next; next += step * rng.range(0.6, 1.4); }
    const t = clamp((i - last) / (next - last), 0, 1);
    out[i] = a + (b - a) * t * t * (3 - 2 * t);
  }
  return out;
}

/** Folds the extra tail of a texture over its start (equal power), so it loops without a seam. */
function seamless(data, length) {
  const fade = data.length - length;
  const out = data.slice(0, length);
  for (let i = 0; i < fade; i++) {
    const t = i / fade;
    out[i] = data[i] * Math.sin((t * Math.PI) / 2) + data[length + i] * Math.cos((t * Math.PI) / 2);
  }
  return out;
}

function normalise(data, rms) {
  let sum = 0, mean = 0;
  for (let i = 0; i < data.length; i++) mean += data[i];
  mean /= data.length;
  for (let i = 0; i < data.length; i++) { data[i] -= mean; sum += data[i] * data[i]; }
  const k = rms / Math.sqrt(sum / data.length + 1e-12);
  for (let i = 0; i < data.length; i++) data[i] *= k;
  return data;
}

// ------------------------------------------------------------------------------------------------ textures

/**
 * A nine-cylinder radial. Every firing is its own little event (pressure pulse, ringing exhaust, a spit of
 * combustion noise). Each cylinder has its own strength, timing and voice, and every firing differs a little,
 * which gives the lumpy, uneven beat that an oscillator never has. Loops exactly after 96 engine cycles.
 */
function engineLoop(sr, rng) {
  const cycles = 96, cylinders = 9;
  const n = Math.round((cycles * cylinders * sr) / BASE_FIRING);
  const period = n / (cycles * cylinders);
  const out = new Float32Array(n);
  const voice = Array.from({ length: cylinders }, () => ({
    amp: rng.range(0.58, 1.38), late: rng.range(-0.065, 0.065), tone: rng.range(0.9, 1.11), spit: rng.range(0.5, 1.5),
  }));
  // [Hz, strength, ring time]. The upper pipe modes carry the bark, and are what small speakers can play. The two
  // lowest are kept modest and short: tuned on the firing note and its octave, anything stronger turns the whole
  // engine into a two-tone hum.
  const pipes = [[88, 0.30, 0.0075], [172, 0.36, 0.0085], [355, 0.60, 0.0075], [545, 0.46, 0.0055], [730, 0.42, 0.0044], [1240, 0.24, 0.0026]];
  const length = Math.round(sr * 0.05);
  const blow = new Float32Array(length), puff = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / sr;
    // blow-down pulse with no net pressure: a sharp rise and a slower, shallow trough
    blow[i] = 0.75 * ((t / 0.0013) * Math.exp(1 - t / 0.0013) - 0.236 * (t / 0.0055) * Math.exp(1 - t / 0.0055));
    puff[i] = Math.exp(-t / 0.0042);
  }
  const k1 = new Float64Array(pipes.length), k2 = new Float64Array(pipes.length);
  const y1 = new Float64Array(pipes.length), y2 = new Float64Array(pipes.length);
  for (let k = 0; k < cycles * cylinders; k++) {
    const c = voice[k % cylinders];
    const at = Math.round((k + c.late + rng.range(-0.03, 0.03)) * period);
    const amp = c.amp * (1 + rng.range(-0.26, 0.26));
    const tone = c.tone * rng.range(0.965, 1.035);
    const spit = c.spit * rng.range(0.4, 1.6);
    pipes.forEach(([f, a, d], j) => {
      const w = (TAU * f * tone) / sr, r = Math.exp(-1 / (d * sr));
      k1[j] = 2 * r * Math.cos(w); k2[j] = r * r; y1[j] = 0; y2[j] = (-a * Math.sin(w)) / r;
    });
    let low = 0;
    for (let i = 0; i < length; i++) {
      let v = blow[i];
      for (let j = 0; j < pipes.length; j++) {
        const y = k1[j] * y1[j] - k2[j] * y2[j];
        y2[j] = y1[j]; y1[j] = y;
        v += y;
      }
      low += ((rng.next() * 2 - 1) - low) * 0.34;
      v += low * spit * 1.7 * puff[i];
      out[(at + i + n) % n] += v * amp * Math.min(1, (length - i) / (sr * 0.008));
    }
  }
  return normalise(out, 0.22);
}

/** Falling water: a deep thud at the foot, a churning roar, clumps slapping rock and fine hiss. */
function waterLoop(sr, rng) {
  const n = Math.round(sr * 9), total = n + Math.round(sr * 0.6);
  const rumble = normalise(biquad(brown(total, rng), sr, 'lowpass', 170, 0.7), 1);
  const body = normalise(biquad(pink(total, rng), sr, 'bandpass', 430, 0.45), 1);
  const crash = normalise(biquad(white(total, rng), sr, 'bandpass', 1500, 0.55), 1);
  const hiss = normalise(biquad(biquad(white(total, rng), sr, 'highpass', 3600, 0.6), sr, 'lowpass', 9500, 0.6), 1);
  const slow = wander(total, sr, 2.4, rng), mid = wander(total, sr, 9, rng), fast = wander(total, sr, 23, rng);
  const out = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    out[i] = rumble[i] * 0.55 * (1 + slow[i] * 0.3)
      + body[i] * 0.85 * (1 + mid[i] * 0.22 + slow[i] * 0.12)
      + crash[i] * 0.50 * (1 + fast[i] * 0.34 + mid[(i + 7919) % total] * 0.18)
      + hiss[i] * 0.20 * (1 + mid[(i + 104729) % total] * 0.25);
  }
  // Thousands of separate splashes: short bursts of ringing noise, mostly small, a few heavy ones.
  for (let k = 0; k < 2600; k++) {
    const at = Math.floor(rng.next() * (total - sr * 0.08));
    const heavy = rng.next() ** 4;
    const dur = Math.floor(sr * (0.004 + heavy * 0.045 + rng.next() * 0.008));
    const f = lerp(4800, 380, Math.sqrt(heavy)) * rng.range(0.7, 1.35);
    const w = (TAU * f) / sr, r = 1 - (Math.PI * f * 0.9) / sr;
    const k1 = 2 * r * Math.cos(w), k2 = r * r, gain = (0.12 + heavy * 0.9) * (1 - r) * 2.6;
    let y1 = 0, y2 = 0;
    for (let i = 0; i < dur; i++) {
      const env = Math.min(1, i / (sr * 0.0012)) * Math.exp((-4.2 * i) / dur);
      const y = (rng.next() * 2 - 1) * env + k1 * y1 - k2 * y2;
      y2 = y1; y1 = y;
      out[at + i] += y * gain;
    }
  }
  return normalise(seamless(out, n), 0.2);
}

/**
 * Loose cockpit trim: short buzzes of metal and plastic chattering against each other. Each buzz is a train of
 * little noisy knocks at about the propeller's shaking rate, ringing in a panel's own band, so it reads as
 * vibration and never as a beep or a click.
 */
function rattleLoop(sr, rng) {
  const seconds = 11.3;
  const n = Math.round(sr * seconds);
  const knocks = new Float32Array(n), panels = [[620, 5], [1150, 6], [1900, 7]];
  const raw = panels.map(() => new Float32Array(n));
  let t = 0;
  while (t < seconds) {
    t += rng.next() < 0.55 ? rng.range(0.08, 0.3) : rng.range(0.4, 1.1);
    const at = Math.floor(t * sr);
    const length = Math.floor(rng.range(0.07, 0.34) * sr);
    const rate = rng.range(36, 47), amp = 0.25 + 0.75 * rng.next() ** 2;
    const panel = raw[Math.floor(rng.next() * panels.length)];
    for (let i = 0; i < length; i++) {
      const s = i / sr;
      const chatter = Math.max(0, Math.sin(TAU * rate * s)) ** 6;
      const swell = Math.sin((Math.PI * i) / length);
      panel[(at + i) % n] += (rng.next() * 2 - 1) * chatter * swell * amp;
    }
  }
  panels.forEach(([f, q], k) => {
    const ringing = biquad(raw[k], sr, 'bandpass', f, q);
    for (let i = 0; i < n; i++) knocks[i] += ringing[i];
  });
  return normalise(knocks, 0.08);
}

/**
 * The fjord's echo: no early room reflections, then separate slaps from walls a few hundred metres off, each
 * smeared by the broken rock and duller than the last, over a thin diffuse tail that darkens as it dies.
 */
function echoImpulse(sr, rng) {
  const n = Math.round(sr * 3.7);       // longer costs real audio-thread time and is lost under the engine
  const walls = [[0.23, 0.80, 0.018, 4200], [0.43, 0.52, 0.030, 3400], [0.76, 0.62, 0.048, 2700], [1.21, 0.36, 0.065, 2100], [1.79, 0.40, 0.085, 1700], [2.63, 0.22, 0.13, 1250]];
  return [0, 1].map((channel) => {
    const out = new Float32Array(n);
    walls.forEach(([delay, gain, spread, bright], w) => {
      const d = delay * rng.range(0.93, 1.07);
      const level = gain * ((w + channel) % 2 ? 0.62 : 1);
      const len = Math.round(spread * 3 * sr);
      const burst = new Float32Array(len);
      for (let k = 0; k < 90; k++) {
        const s = -Math.log(1 - rng.next() * 0.95) * spread;
        const i = Math.floor(s * sr);
        if (i < len) burst[i] += rng.sign() * Math.exp(-s / spread);
      }
      const dull = biquad(burst, sr, 'lowpass', bright, 0.6);
      let energy = 0;
      for (const v of dull) energy += v * v;
      const k = level / Math.sqrt(energy + 1e-9);
      const start = Math.round(d * sr);
      for (let i = 0; i < len && start + i < n; i++) out[start + i] += dull[i] * k;
    });
    let low = 0, energy = 0;
    const tail = new Float32Array(n);
    for (let i = Math.round(sr * 0.14); i < n; i++) {
      const t = i / sr;
      const cut = 550 + 2800 * Math.exp(-t / 0.9);
      low += ((rng.next() * 2 - 1) - low) * (1 - Math.exp((-TAU * cut) / sr));
      tail[i] = low * Math.exp(-t / 1.05) * smoothstep(0.14, 0.6, t);
      energy += tail[i] * tail[i];
    }
    const k = 0.75 / Math.sqrt(energy + 1e-9);
    let total = 0;
    for (let i = 0; i < n; i++) {
      out[i] = (out[i] + tail[i] * k) * Math.min(1, (n - i) / (sr * 0.3));
      total += out[i] * out[i];
    }
    // unit-order energy: the wet signal is about as strong as what is sent
    const scale = 0.9 / Math.sqrt(total);
    for (let i = 0; i < n; i++) out[i] *= scale;
    return out;
  });
}

// ------------------------------------------------------------------------------------------------ gulls

// Herring gull notes. f0 is [time share, Hz]: a quick leap up at the onset and a long fall.
const NOTES = {
  keow: { dur: 0.36, f0: [[0, 610], [0.09, 990], [0.26, 1075], [0.58, 930], [1, 590]], rough: [0.10, 0.42] },
  long: { dur: 0.78, f0: [[0, 650], [0.06, 930], [0.18, 1045], [0.52, 995], [0.78, 830], [1, 540]], rough: [0.08, 0.38] },
  kyow: { dur: 0.19, f0: [[0, 690], [0.13, 1035], [0.42, 975], [1, 640]], rough: [0.14, 0.36] },
  gag: { dur: 0.092, f0: [[0, 505], [0.28, 560], [1, 425]], rough: [0.55, 0.7] },
};

/**
 * One note: a harmonic voice whose harmonics are weighted by three moving formants (the "ee" opening into
 * "ow"), a rasp that grows toward the end, breath through the same formants, and a hard "k" at the start.
 */
function gullNote(sr, kind, rng) {
  const spec = NOTES[kind];
  const dur = spec.dur * rng.range(0.9, 1.12);
  const n = Math.round(dur * sr);
  const out = new Float32Array(n);
  const pitch = rng.range(0.96, 1.045);
  const rasp = rng.range(95, 135);
  const noise = white(n, rng);
  const breathA = biquad(noise, sr, 'bandpass', 1750, 3.5);
  const breathB = biquad(noise, sr, 'bandpass', 3000, 3.5);
  const shiver = wander(n, sr, 38, rng);
  const jitter = wander(n, sr, 110, rng);
  const HARMONICS = 15;
  const weight = new Float32Array(HARMONICS + 1);
  // each harmonic has its own fixed phase offset, so the wave is not a buzzing pulse train
  const offCos = Float32Array.from({ length: HARMONICS + 1 }, (_, h) => Math.cos(h * h * 0.37));
  const offSin = Float32Array.from({ length: HARMONICS + 1 }, (_, h) => Math.sin(h * h * 0.37));
  let phase = 0, seg = 0, f0 = spec.f0[0][1];
  for (let i = 0; i < n; i++) {
    const t = i / sr, x = i / n;
    while (seg < spec.f0.length - 2 && x > spec.f0[seg + 1][0]) seg++;
    const [xa, fa] = spec.f0[seg], [xb, fb] = spec.f0[seg + 1];
    f0 = lerp(fa, fb, smoothstep(0, 1, (x - xa) / (xb - xa)) * 0.6 + clamp((x - xa) / (xb - xa), 0, 1) * 0.4)
      * pitch * (1 + shiver[i] * 0.012 + jitter[i] * 0.007);
    phase += (TAU * f0) / sr;
    if (i % 48 === 0) {
      const vowel = smoothstep(0.30, 0.92, x);
      const F1 = lerp(1850, 1180, vowel), F2 = lerp(3150, 2350, vowel), F3 = lerp(4600, 3800, vowel);
      for (let h = 1; h <= HARMONICS; h++) {
        const f = h * f0;
        let a = 0.035 + 1.0 / (1 + ((f - F1) / 330) ** 2) + 0.72 / (1 + ((f - F2) / 430) ** 2) + 0.28 / (1 + ((f - F3) / 650) ** 2);
        a *= h === 1 ? 0.55 : h ** -0.25;
        weight[h] = f < Math.min(8600, sr * 0.45) ? a : 0;
      }
    }
    // sin(h * phase + offset) for every harmonic, from one rotation per harmonic
    const c1 = Math.cos(phase), s1 = Math.sin(phase);
    let v = 0, ch = 1, sh = 0;
    for (let h = 1; h <= HARMONICS; h++) {
      const next = ch * c1 - sh * s1;
      sh = sh * c1 + ch * s1;
      ch = next;
      v += weight[h] * (sh * offCos[h] + ch * offSin[h]);
    }
    const rough = lerp(spec.rough[0], spec.rough[1], smoothstep(0.28, 0.85, x));
    const am = 1 - rough * 0.5 + rough * 0.5 * Math.sin(TAU * rasp * t + jitter[i] * 2.5) + rough * 0.22 * Math.sin(phase * 0.5);
    const attack = 1 - Math.exp(-t / 0.0045);
    const release = x > 0.78 ? Math.cos(((x - 0.78) / 0.22) * (Math.PI / 2)) ** 2 : 1;
    const shape = attack * release * (1 - 0.32 * x) * (1 + shiver[(i + 997) % n] * 0.1);
    const k = Math.exp(-(((t - 0.006) / 0.004) ** 2));
    out[i] = (v * am * 0.5 + (breathA[i] + breathB[i] * 0.7) * (0.35 + rough * 0.7)) * shape + breathB[i] * k * 1.4;
  }
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const scale = 0.8 / (peak + 1e-9);
  for (let i = 0; i < n; i++) out[i] *= scale * Math.min(1, (n - 1 - i) / (sr * 0.004));
  return out;
}

/** A call as a list of { kind, at (s), rate, gain }. */
function gullPhrase(rng, type) {
  const notes = [];
  let at = 0;
  const add = (kind, gain, rate, gap) => { notes.push({ kind, at, gain, rate: rate * rng.range(0.985, 1.015) }); at += gap; };
  if (type === 'long') {
    // the long call: a drawn-out opening, then a quick laughing series that tires toward the end
    const first = rng.int(1, 2);
    for (let i = 0; i < first; i++) add('long', 0.85, 1.0 - i * 0.02, rng.range(0.72, 0.9));
    const run = rng.int(6, 11);
    for (let i = 0; i < run; i++) {
      const x = i / (run - 1);
      add('kyow', 1 - 0.55 * smoothstep(0.55, 1, x), 1.04 - 0.09 * x, lerp(0.235, 0.31, x * x) * rng.range(0.95, 1.05));
    }
  } else if (type === 'mew') {
    const count = rng.int(1, 3);
    for (let i = 0; i < count; i++) add('long', 0.8 - i * 0.12, rng.range(0.88, 0.97), rng.range(1.05, 1.5));
  } else if (type === 'gag') {
    const count = rng.int(3, 7);
    for (let i = 0; i < count; i++) add('gag', 0.6, 1 - i * 0.008, rng.range(0.125, 0.175));
  } else {
    const count = rng.int(1, 4);
    let rate = 1;
    for (let i = 0; i < count; i++) { add('keow', 1 - i * 0.1, rate, rng.range(0.46, 0.8)); rate *= rng.range(0.975, 1.005); }
  }
  return { notes, length: at + 0.8 };
}

/** Every texture as plain sample arrays. The slow part of starting the sound; needs no AudioContext. */
function synthesise(sr, seed) {
  const rng = new Rng(seed * 9973 + 5);
  const noiseLength = Math.round(sr * 6), over = Math.round(sr * 0.25);
  const noteRng = new Rng(seed + 5);
  return {
    sampleRate: sr,
    engine: [engineLoop(sr, new Rng(seed + 1))],
    water: [waterLoop(sr, new Rng(seed + 2))],
    white: [seamless(white(noiseLength + over, rng).map((v) => v * 0.35), noiseLength)],
    pink: [0, 1].map(() => normalise(seamless(pink(noiseLength + over, rng), noiseLength), 0.2)),
    brown: [normalise(seamless(brown(noiseLength + over, rng), noiseLength), 0.2)],
    flutter: [seamless(wander(Math.round(sr * 8.5), sr, 9, rng), Math.round(sr * 8))],
    rattle: [rattleLoop(sr, new Rng(seed + 3))],
    echo: echoImpulse(sr, new Rng(seed + 4)),
    notes: Object.fromEntries(Object.keys(NOTES).map((kind) => [kind, Array.from({ length: 3 }, () => [gullNote(sr, kind, noteRng)])])),
  };
}

// ------------------------------------------------------------------------------------------------ the engine of it

const gustNoise = (t, lane) => {
  const i = Math.floor(t), f = t - i;
  const s = f * f * (3 - 2 * f);
  return lerp(hashFloat(i, lane, 31), hashFloat(i + 1, lane, 31), s);
};

/**
 * @param context  optional AudioContext or OfflineAudioContext to build into
 * @param volume   master volume, 0..1
 * @param eager    synthesise the sound textures now (about 0.25 s, so it lands in the loading time) instead of
 *                 inside the first start(), where it would freeze the picture on the first key press
 * @param solo     tests only: names of the layers to keep ('engine', 'wind', 'water', 'gulls', 'echo')
 * @param autoGulls  tests only: false stops the gulls calling on their own
 */
export function createAudio({ context = null, volume = 1, solo = null, seed = 11, autoGulls = true, eager = true } = {}) {
  let ac = context;
  const owned = !context;
  let graph = null;
  let samples = null;
  let muted = false;
  let disposed = false;
  let buildMs = 0, prepareMs = 0;
  const rng = new Rng(seed * 7717 + 3);

  function prepare() {
    const rate = ac?.sampleRate ?? OWN_RATE;
    if (disposed || samples?.sampleRate === rate) return;
    const t0 = globalThis.performance?.now() ?? 0;
    samples = synthesise(rate, seed);
    prepareMs = (globalThis.performance?.now() ?? 0) - t0;
  }
  const live = new Set();          // one-shot sources still playing

  const state = {
    time: 0, view: 'chase', range: null, radial: null, doppler: 1, distance: 30,
    nextCall: 1.4, callCount: 0, answer: null, near: 0,
  };
  const targets = new WeakMap();

  /** Glides a parameter to a value; only schedules when the value has moved. */
  function set(param, value, tau) {
    if (!Number.isFinite(value)) return;
    const last = targets.get(param);
    if (last !== undefined && Math.abs(value - last) <= Math.max(Math.abs(last) * 0.002, 1e-5)) return;
    targets.set(param, value);
    param.setTargetAtTime(value, ac.currentTime, tau);
  }

  const node = {
    gain: (value = 1) => { const g = ac.createGain(); g.gain.value = value; return g; },
    filter: (type, frequency, q = 0.707, gain = 0) => {
      const f = ac.createBiquadFilter();
      f.type = type; f.frequency.value = frequency; f.Q.value = q; f.gain.value = gain;
      // Once per 128 samples is smooth enough and far cheaper than new coefficients for every sample.
      for (const p of [f.frequency, f.Q, f.gain, f.detune]) { try { p.automationRate = 'k-rate'; } catch {} }
      return f;
    },
    pan: () => ac.createStereoPanner(),
    shaper: (fn, samples = 2048) => {
      const s = ac.createWaveShaper();
      const curve = new Float32Array(samples);
      for (let i = 0; i < samples; i++) curve[i] = fn((i / (samples - 1)) * 2 - 1);
      s.curve = curve;
      return s;
    },
  };
  const chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; };

  function toBuffer(channels) {
    const buffer = ac.createBuffer(channels.length, channels[0].length, ac.sampleRate);
    channels.forEach((data, i) => buffer.copyToChannel(data, i));
    return buffer;
  }

  function loop(buffer, destination, { rate = 1, offset = 0 } = {}) {
    const s = ac.createBufferSource();
    s.buffer = buffer; s.loop = true; s.playbackRate.value = rate;
    if (destination) s.connect(destination);
    s.start(ac.currentTime, offset % buffer.duration);
    graph.sources.push(s);
    return s;
  }

  function build() {
    prepare();
    const t0 = globalThis.performance?.now() ?? 0;
    graph = { sources: [] };
    const G = graph;

    // ---- textures
    const buffers = { notes: {} };
    for (const name of ['engine', 'water', 'white', 'pink', 'brown', 'flutter', 'rattle', 'echo']) buffers[name] = toBuffer(samples[name]);
    for (const [kind, list] of Object.entries(samples.notes)) buffers.notes[kind] = list.map(toBuffer);
    G.buffers = buffers;

    // ---- master: low cut, compressor, soft ceiling, fade-in, mute
    G.master = node.gain(1);
    const lowCut = node.filter('highpass', 26, 0.6);
    const comp = ac.createDynamicsCompressor();
    for (const [k, v] of Object.entries(COMPRESSOR)) comp[k].value = v;
    const trim = node.gain(TRIM);
    const KNEE = 0.62;
    const clip = node.shaper((x) => {
      const a = Math.abs(x);
      return Math.sign(x) * (a < KNEE ? a : KNEE + (CEILING - KNEE) * Math.tanh((a - KNEE) / (CEILING - KNEE)));
    }, 4097);
    G.fade = node.gain(0);
    G.mute = node.gain(muted ? 0 : volume);
    chain(G.master, lowCut, comp, trim, clip, G.fade, G.mute, ac.destination);
    const now = ac.currentTime;
    G.fade.gain.setValueAtTime(0, now);
    G.fade.gain.linearRampToValueAtTime(1, now + 2.0);

    const layer = (name, destination) => {
      const g = node.gain(!solo || solo.includes(name) ? 1 : 0);
      g.connect(destination);
      return g;
    };

    // ---- echo
    const convolver = ac.createConvolver();
    convolver.normalize = false;
    convolver.buffer = buffers.echo;
    G.echoIn = node.gain(1);
    G.echoIn.channelCount = 1;                     // one signal in, two different walls out: half the cost
    G.echoIn.channelCountMode = 'explicit';
    chain(G.echoIn, node.filter('highpass', 140, 0.6), convolver, layer('echo', G.master));

    const engineOut = layer('engine', G.master);
    const engineEcho = layer('engine', G.echoIn);

    // ---- the aeroplane itself (mono, a point source)
    const flutterDepth = (param, depth, offset, rate = 1) => {
      const d = node.gain(depth);
      loop(buffers.flutter, d, { offset, rate });
      d.connect(param);
    };
    G.plane = node.gain(1);
    // Mixed to one channel: some of the noise textures are stereo, and without this the whole aeroplane turned
    // stereo, which pans by another law (up to 3 dB louder off to one side) and costs twice the filtering.
    G.plane.channelCount = 1;
    G.plane.channelCountMode = 'explicit';
    // exhaust: one engine, one loop. (A second detuned copy combs against the first and sounds like a flanger.)
    const exhaust = node.gain(0.92);
    G.exhaustA = loop(buffers.engine, exhaust);
    // a living engine never holds one pitch: a slow uneven wander of a few cents
    flutterDepth(G.exhaustA.detune, 11, 3.7, 0.37);
    const grit = node.shaper((x) => Math.tanh(x * 2.4) / Math.tanh(2.4));
    G.exhaustTone = node.filter('lowpass', 3600, 0.5);
    const exhaustAm = node.gain(1);
    flutterDepth(exhaustAm.gain, 0.2, 1.3);
    // the radial's growl: the exhaust swells once a turn of the crank (a nine-cylinder fires 4.5 times a turn)
    G.growl = ac.createOscillator();
    G.growl.frequency.value = BASE_FIRING / 4.5;
    const growlDepth = node.gain(0.15);
    chain(G.growl, growlDepth, exhaustAm.gain);
    G.growl.start();
    graph.sources.push(G.growl);
    chain(exhaust, grit, G.exhaustTone, node.filter('peaking', 420, 0.8, 5), node.filter('peaking', 1000, 0.9, 3), exhaustAm, G.plane);

    // propeller: blade-pass tones with scattered phases, beating against the firing note, plus its swish
    const harmonics = [0, 1, 0.9, 0.62, 0.52, 0.36, 0.3, 0.21, 0.17, 0.12, 0.095, 0.07, 0.055, 0.042, 0.032, 0.024, 0.018];
    const real = new Float32Array(harmonics.length), imag = new Float32Array(harmonics.length);
    const phases = new Rng(seed + 6);
    harmonics.forEach((a, i) => { const p = phases.range(0, TAU); real[i] = a * Math.cos(p); imag[i] = a * Math.sin(p); });
    const wave = ac.createPeriodicWave(real, imag);
    G.prop = node.gain(0.15);
    G.props = [0, 0.34].map((detune, i) => {
      const o = ac.createOscillator();
      o.setPeriodicWave(wave);
      o.frequency.value = BASE_FIRING * 0.5 + 0.9 + detune;
      const g = node.gain(i ? 0.45 : 1);
      chain(o, g, G.prop);
      // rough air through the disc: the blade note wanders, each oscillator on its own
      flutterDepth(o.detune, 7, 1.1 + i * 3.3, 0.23 + i * 0.09);
      o.start();
      graph.sources.push(o);
      return { osc: o, detune };
    });
    flutterDepth(G.prop.gain, 0.028, 4.6, 0.8);
    chain(G.prop, G.plane);

    const swishAm = node.gain(0.55);
    G.swishLfo = ac.createOscillator();
    G.swishLfo.frequency.value = BASE_FIRING * 0.5 + 0.9;
    const swishDepth = node.gain(0.45);
    chain(G.swishLfo, swishDepth, swishAm.gain);
    G.swishLfo.start();
    graph.sources.push(G.swishLfo);
    G.swishTone = node.filter('bandpass', 620, 0.8);
    G.swish = node.gain(0.42);
    loop(buffers.pink, G.swishTone, { offset: 2.1 });
    chain(G.swishTone, swishAm, G.swish, G.plane);

    // airframe, struts and floats rushing through the air: heard as the plane goes by
    G.slipTone = node.filter('bandpass', 900, 0.55);
    G.slip = node.gain(0.26);
    loop(buffers.pink, G.slipTone, { offset: 4.4, rate: 0.93 });
    chain(G.slipTone, G.slip, G.plane);

    // outside: air absorption, distance, bearing
    G.airA = node.filter('lowpass', 14000, 0.5);
    G.airB = node.filter('lowpass', 18000, 0.5);
    G.body = node.filter('lowshelf', 150, 0.7, 0);
    G.extGain = node.gain(0.5);
    G.extPan = node.pan();
    G.extSend = node.gain(0.18);
    chain(G.plane, G.airA, G.airB, G.body, G.extGain, G.extPan, engineOut);
    chain(G.extGain, G.extSend, engineEcho);

    // inside: the cabin booms low, the highs are shut out, and loose trim buzzes
    G.cabin = node.gain(0);
    const cabinOut = node.gain(0.76);
    chain(G.plane, node.filter('highpass', 34, 0.7), node.filter('peaking', 86, 1.6, 4.5), node.filter('peaking', 171, 2.2, 3),
      node.filter('lowpass', 700, 0.75), cabinOut, G.cabin, engineOut);
    // some mid rasp comes straight through the firewall
    chain(G.plane, node.filter('bandpass', 1050, 0.9), node.gain(0.2), G.cabin);
    G.rattle = node.gain(0.23);
    const rattleAm = node.gain(0.8);
    flutterDepth(rattleAm.gain, 0.65, 6.1, 0.37);
    loop(buffers.rattle, rattleAm);
    chain(rattleAm, node.filter('highpass', 450, 0.7), node.filter('lowpass', 3200, 0.7), G.rattle, G.cabin);

    // ---- everything outside the cabin goes through one filter that the cockpit closes
    G.outside = node.filter('lowpass', 20000, 0.5);
    G.outside.connect(G.master);

    // ---- wind: a broad low rush and a mid band, different in each ear, and a faint whistle
    G.windCut = node.filter('lowpass', 12000, 0.5);
    G.wind = node.gain(0.2);
    chain(G.windCut, G.wind, layer('wind', G.master));
    G.windLow = node.filter('lowpass', 330, 0.6);
    G.windLowGain = node.gain(0.85);
    G.windMid = node.filter('bandpass', 760, 0.55);
    G.windMidGain = node.gain(0.34);
    const windSource = loop(buffers.pink, G.windLow, { rate: 0.82 });
    windSource.connect(G.windMid);
    chain(G.windLow, G.windLowGain, G.windCut);
    chain(G.windMid, G.windMidGain, G.windCut);
    G.whistle = node.filter('bandpass', 1450, 14);
    G.whistleGain = node.gain(0.0);
    loop(buffers.white, G.whistle, { offset: 1.9 });
    chain(G.whistle, G.whistleGain, G.windCut);
    G.hiss = node.gain(0.03);
    chain(loop(buffers.white, null, { offset: 3.3 }), node.filter('highpass', 3800, 0.6), G.hiss, G.windCut);

    // ---- waterfalls: four voices
    const waterOut = layer('water', G.outside);
    const waterEcho = layer('water', G.echoIn);
    G.water = node.gain(1);
    G.water.connect(waterOut);
    G.waterSend = node.gain(0.16);
    chain(G.water, G.waterSend, waterEcho);
    G.falls = [0, 1, 2, 3].map((i) => {
      const low = node.filter('lowpass', 3000, 0.5);
      const low2 = node.filter('lowpass', 9000, 0.5);
      const gain = node.gain(0);
      const pan = node.pan();
      loop(buffers.water, low, { rate: [1.0, 0.93, 1.07, 0.88][i], offset: i * 2.27 });
      chain(low, low2, gain, pan, G.water);
      return { low, low2, gain, pan, rel: [0, 0, 0], following: false, used: false };
    });
    // flying into the spray: drops drumming on the skin and a deep thud of air
    G.drench = node.gain(0);
    const surge = node.gain(0.85), patter = node.gain(0.8);
    flutterDepth(surge.gain, 0.5, 2.2, 0.55);      // sheets of spray arriving
    flutterDepth(patter.gain, 0.45, 5.7, 2.3);     // and the quicker patter inside each one
    // (reaching down into the mids and rolled off on top: bare high-passed noise is a harsh hiss, not water)
    chain(loop(buffers.white, null, { offset: 0.7 }), node.filter('highpass', 750, 0.6), node.filter('peaking', 2400, 0.7, 3),
      node.filter('lowpass', 6200, 0.6), surge, patter, G.drench, G.water);
    G.thud = node.gain(0);
    chain(loop(buffers.brown, null, { offset: 2.9 }), node.filter('lowpass', 150, 0.7), G.thud, G.water);

    // ---- gulls
    G.gulls = node.gain(1);
    G.gulls.connect(layer('gulls', G.outside));
    G.gullSend = node.gain(0.5);
    chain(G.gulls, G.gullSend, layer('gulls', G.echoIn));

    buildMs = (globalThis.performance?.now() ?? 0) - t0;
  }

  /** Schedules one phrase from one bird. `where` = { distance, pan }. */
  function sing(type, where, when = ac.currentTime + 0.05, voice = rng.range(0.9, 1.1)) {
    const phrase = gullPhrase(rng, type);
    const d = Math.max(where.distance, 4);
    const low = node.filter('lowpass', clamp(1100 + 12000 * Math.exp(-d / 210), 1100, 13000), 0.5);
    const high = node.filter('highpass', 380, 0.6);
    // A gentler fall with distance than the air alone would give: a gull's call is made to carry, and the
    // flocks are mostly a few hundred metres off, where a true roll-off would bury every call under the engine.
    const level = node.gain(0.8 * (26 / (26 + Math.max(0, d - 26))) ** 0.62);
    const pan = node.pan();
    pan.pan.value = clamp(where.pan, -0.95, 0.95);
    chain(high, low, level, pan, graph.gulls);
    let pending = phrase.notes.length;
    for (const note of phrase.notes) {
      const s = ac.createBufferSource();
      s.buffer = rng.pick(graph.buffers.notes[note.kind]);
      s.playbackRate.value = note.rate * voice;
      const g = node.gain(note.gain * rng.range(0.85, 1.1));
      chain(s, g, high);
      s.start(when + note.at);
      live.add(s);
      s.onended = () => {
        live.delete(s);
        s.disconnect(); g.disconnect();
        if (--pending === 0) { high.disconnect(); low.disconnect(); level.disconnect(); pan.disconnect(); }
      };
    }
    state.callCount++;
    return phrase.length;
  }

  function bearing(p, camera, out = { distance: 0, pan: 0 }) {
    const dx = p.x - camera.position.x, dy = p.y - camera.position.y, dz = p.z - camera.position.z;
    const d = Math.hypot(dx, dy, dz);
    const r = camera.right;
    out.distance = d;
    out.pan = d > 0.01 ? (dx * r.x + dy * r.y + dz * r.z) / d : 0;
    return out;
  }
  // scratch space, so that update() allocates nothing
  const here = { distance: 0, pan: 0 };
  const incoming = Array.from({ length: 4 }, () => ({ w: null, rel: [0, 0, 0], voice: null }));

  function callingGulls(c, now) {
    if (!autoGulls || !c.gulls?.length) return;
    if (state.answer && now >= state.answer.at) {
      sing(state.answer.type, state.answer.where, now + 0.05, rng.range(0.88, 1.14));
      state.answer = null;
    }
    if (now < state.nextCall) return;
    // nearer birds are heard more often
    const heard = [];
    let total = 0;
    for (const p of c.gulls) {
      const where = bearing(p, c.camera);
      if (where.distance > 650 || !Number.isFinite(where.distance)) continue;
      const weight = 1 / (25 + where.distance);
      heard.push({ where, weight });
      total += weight;
    }
    if (!heard.length) { state.nextCall = now + 1.5; return; }
    let pick = rng.next() * total, chosen = heard[0];
    for (const h of heard) { pick -= h.weight; if (pick <= 0) { chosen = h; break; } }
    const roll = rng.next();
    const type = roll < 0.24 ? 'long' : roll < 0.70 ? 'keow' : roll < 0.88 ? 'mew' : 'gag';
    const length = sing(type, { distance: chosen.where.distance, pan: chosen.where.pan * 0.85 }, now + 0.05);
    if (heard.length > 1 && rng.chance(type === 'long' ? 0.5 : 0.25)) {
      const other = rng.pick(heard);
      state.answer = { at: now + rng.range(0.5, 1.7), type: rng.pick(['keow', 'keow', 'mew', 'gag']), where: other.where };
    }
    state.nextCall = now + length * 0.5 + rng.range(2.2, 7.5);
  }

  function engine(c, dt, mix, tau, cut) {
    const G = graph;
    const plane = c.plane, camera = c.camera;
    const vx = plane.velocity?.x ?? 0, vy = plane.velocity?.y ?? 0, vz = plane.velocity?.z ?? 0;
    const velocity = Math.hypot(vx, vy, vz);
    const speed = Number.isFinite(velocity) ? velocity : 0;
    // A host that sends no throttle still has an engine that follows the speed (24..92 m/s).
    const throttle = Number.isFinite(plane.throttle) ? clamp(plane.throttle, 0, 1) : speed > 1 ? clamp((speed - 24) / 68, 0, 1) : 0.5;
    const dx = plane.position.x - camera.position.x, dy = plane.position.y - camera.position.y, dz = plane.position.z - camera.position.z;
    const range = Math.hypot(dx, dy, dz);
    const known = Number.isFinite(range);       // one bad frame must not stick in the Doppler's memory
    const inside = mix.cabin > 0.5;

    // Doppler from how fast the distance changes. It does not care about a shifted origin, and a cut or a
    // jump starts it afresh instead of reading the jump as speed.
    let snap = false;
    const jumped = !known || cut || state.range === null || !(dt > 1e-4) || Math.abs(range - state.range) > 160 * dt + 4;
    if (jumped) {
      state.radial = null;
    } else {
      const v = clamp((range - state.range) / dt, -110, 110);
      if (state.radial === null) { state.radial = v; snap = true; }
      else state.radial += (v - state.radial) * (1 - Math.exp(-dt / 0.07));
    }
    if (!known) state.range = null;
    else if (dt > 1e-4 || cut) state.range = range;
    const doppler = inside ? 1 : state.radial === null ? null : SOUND_SPEED / (SOUND_SPEED + state.radial);
    if (doppler !== null) state.doppler = doppler;
    if (known) state.distance = range;
    const pitchTau = snap || (inside && cut) ? 0.012 : 0.05;

    const firing = lerp(74, 108, throttle) * (1 + (gustNoise(state.time * 0.35, 5) - 0.5) * 0.012);
    const rate = (firing / BASE_FIRING) * state.doppler;
    set(G.exhaustA.playbackRate, rate, pitchTau);
    set(G.growl.frequency, (firing / 4.5) * state.doppler, pitchTau);
    const blade = (firing * 0.5 + 0.9) * state.doppler;
    for (let i = 0; i < G.props.length; i++) set(G.props[i].osc.frequency, blade + G.props[i].detune, pitchTau);
    set(G.swishLfo.frequency, blade, pitchTau);
    set(G.swishTone.frequency, (520 + 260 * throttle) * state.doppler, pitchTau);
    set(G.slipTone.frequency, 880 * state.doppler, pitchTau);
    set(G.exhaustTone.frequency, 2300 + 2900 * throttle, 0.2);

    // Where the listener stands relative to the nose: the prop sings ahead, the exhaust barks behind.
    let ahead = 0;
    if (speed > 1 && range > 1) ahead = -(dx * vx + dy * vy + dz * vz) / (speed * range);
    const level = 0.80 + 0.35 * throttle;
    set(G.prop.gain, 0.15 * (1 + 0.38 * ahead), 0.12);
    set(G.swish.gain, 0.42 * (1 + 0.25 * ahead), 0.12);
    set(G.slip.gain, 0.26 * clamp(speed / 55, 0.2, 1.3) * (inside ? 0.45 : 1), 0.15);

    // distance and the air in between
    const far = Math.max(range, 17);
    const attenuation = 27 / (27 + 0.82 * Math.max(0, far - 27)) * Math.min(1.35, Math.sqrt(30 / Math.min(far, 30)));
    const cutoff = clamp((600 + 15000 * Math.exp(-far / 240)) * (1 + 0.22 * ahead), 500, 17000);
    set(G.airA.frequency, cutoff, tau);
    set(G.airB.frequency, clamp(cutoff * 1.7, 900, 20000), tau);
    set(G.body.gain, clamp(-ahead * 2.5, -1.5, 2.5) - smoothstep(150, 700, range) * 4, tau);
    // 0.84: a mono source loses 3 dB through the panner at the centre. In the thick of the spray the roar of
    // the water takes over, so the engine steps back a little and the fly-through is heard as one swell.
    const masked = 1 - 0.34 * state.near * state.near;
    set(G.extGain.gain, mix.engine * attenuation * level * 0.84 * masked, Math.max(tau, state.near > 0.02 ? 0.12 : 0));
    const right = camera.right;
    const pan = range > 0.5 ? (dx * right.x + dy * right.y + dz * right.z) / range : 0;
    set(G.extPan.pan, clamp(pan * 0.8 * smoothstep(3, 20, range), -0.9, 0.9), tau);
    set(G.extSend.gain, 0.17 * mix.echo * (1 + smoothstep(80, 500, range) * 1.1), tau);
    set(G.cabin.gain, mix.cabin * level * 0.74, tau);
  }

  function wind(c, mix, tau) {
    const G = graph;
    const t = state.time;
    const gust = clamp(0.5 + (gustNoise(t * 0.19, 1) - 0.5) * 0.9 + (gustNoise(t * 0.73, 2) - 0.5) * 0.45, 0.05, 1);
    set(G.wind.gain, mix.wind * (0.18 + 0.22 * gust), Math.max(tau, 0.03));
    set(G.windCut.frequency, mix.windCut, tau);
    set(G.windLow.frequency, 220 + 320 * gust, 0.25);
    set(G.windMid.frequency, 520 + 480 * gust + 120 * gustNoise(t * 1.7, 3), 0.25);
    set(G.windMidGain.gain, 0.22 + 0.3 * gust * gust, 0.25);
    set(G.whistle.frequency, 1150 + 620 * gustNoise(t * 0.41, 4), 0.35);
    set(G.whistleGain.gain, (mix.cabin > 0.5 ? 0.075 : 0.018) * smoothstep(0.42, 0.85, gust), 0.3);
    set(G.hiss.gain, 0.02 + 0.05 * gust, 0.25);
  }

  function waterfalls(c, mix, tau) {
    const G = graph;
    const list = c.waterfalls;
    const p = c.plane.position;
    // Voices follow their waterfall. Matching is done relative to the plane, which never jumps on a cut and
    // moves with the origin when the world is shifted.
    let count = 0;
    for (let i = 0; list && i < list.length && count < 4; i++) {
      const w = list[i];
      if (!w?.position || !(w.strength > 0)) continue;
      const item = incoming[count];
      item.rel[0] = w.position.x - p.x; item.rel[1] = w.position.y - p.y; item.rel[2] = w.position.z - p.z;
      if (!Number.isFinite(item.rel[0] + item.rel[1] + item.rel[2])) continue;
      item.w = w; item.voice = null;
      count++;
    }
    for (let k = 0; k < 4; k++) G.falls[k].used = false;
    for (let i = 0; i < count; i++) {
      const item = incoming[i];
      let best = null, bd = 90;
      for (let k = 0; k < 4; k++) {
        const v = G.falls[k];
        if (v.used || !v.following) continue;
        const d = Math.hypot(v.rel[0] - item.rel[0], v.rel[1] - item.rel[1], v.rel[2] - item.rel[2]);
        if (d < bd) { bd = d; best = v; }
      }
      if (best) { best.used = true; item.voice = best; }
    }
    for (let i = 0; i < count; i++) {
      const item = incoming[i];
      if (item.voice) continue;
      // a new waterfall takes an idle voice, or failing that the one that was quietest
      let best = null;
      for (let k = 0; k < 4; k++) {
        const v = G.falls[k];
        if (!v.used && (!best || (targets.get(v.gain.gain) ?? 0) < (targets.get(best.gain.gain) ?? 0))) best = v;
      }
      if (best) { best.used = true; best.following = false; item.voice = best; }
    }
    let near = 0;
    for (let k = 0; k < 4; k++) {
      const v = G.falls[k];
      if (!v.used) { set(v.gain.gain, 0, Math.max(tau, 0.25)); v.following = false; }
    }
    for (let i = 0; i < count; i++) {
      const { w, rel, voice } = incoming[i];
      const fresh = !voice.following;
      voice.following = true;
      voice.rel[0] = rel[0]; voice.rel[1] = rel[1]; voice.rel[2] = rel[2];
      const where = bearing(w.position, c.camera, here);
      if (!Number.isFinite(where.distance)) continue;
      const d = Math.max(where.distance, 6);
      const strength = clamp(w.strength, 0, 1);
      const attenuation = (42 / (42 + Math.max(0, d - 42))) ** 0.9 * Math.min(1.2, Math.sqrt(42 / Math.min(d, 42)));
      const cut = clamp(650 + 13000 * Math.exp(-d / 190), 650, 13500);
      const follow = fresh ? Math.max(tau, 0.3) : tau;
      set(voice.gain.gain, strength * attenuation * mix.water * 1.15, follow);
      set(voice.low.frequency, cut, tau);
      set(voice.low2.frequency, clamp(cut * 1.8, 1100, 18000), tau);
      // close by, the water is all around; far off it has a clear direction
      set(voice.pan.pan, clamp(where.pan * 0.85 * smoothstep(8, 70, d), -0.9, 0.9), tau);
      near = Math.max(near, strength * smoothstep(SPRAY_FAR, SPRAY_FULL, d));
    }
    const inside = mix.cabin > 0.5;
    set(G.drench.gain, near * near * (inside ? 0.32 : 1.0), Math.max(tau, 0.12));
    set(G.thud.gain, near * near * 0.9, Math.max(tau, 0.12));
    set(G.waterSend.gain, 0.16 * mix.echo, tau);
    state.near = near;
  }

  const api = {
    /** Optional: do the slow synthesis now (behind a loading screen) so that start() does not stall a frame. */
    prepare,

    /** Call from a user gesture. Builds the sound on first use and fades it in. */
    start() {
      if (disposed) return;
      if (!ac) {
        const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AC) return;
        ac = new AC({ latencyHint: 'balanced', sampleRate: OWN_RATE });
      }
      if (!graph) build();
      if (ac.state === 'suspended' && typeof ac.startRendering !== 'function') ac.resume().catch(() => {});
    },

    /**
     * Once per frame. ctx = { view, camera: { position, right }, plane: { position, velocity, throttle },
     * waterfalls: [{ position, strength }], gulls: [{ x, y, z }], cut }
     */
    update(dt, ctx) {
      if (!graph || disposed || !ctx?.camera?.position || !ctx.camera.right || !ctx.plane?.position) return;
      const view = Object.hasOwn(MIX, ctx.view) ? ctx.view : 'chase';
      const cut = !!ctx.cut || view !== state.view;
      state.view = view;
      const step = Number.isFinite(dt) && dt > 0 ? dt : 0;
      state.time += Math.min(step, 0.25);
      const mix = MIX[view];
      // On a cut everything moves to its new place within a few hundredths of a second: fast, but never a step.
      const tau = cut ? 0.03 : 0.1;
      engine(ctx, step, mix, tau, cut);
      wind(ctx, mix, tau);
      waterfalls(ctx, mix, tau);
      set(graph.gulls.gain, mix.gulls, tau);
      set(graph.gullSend.gain, 0.5 * mix.echo, tau);
      set(graph.outside.frequency, mix.outside, cut ? 0.02 : 0.1);
      callingGulls(ctx, ac.currentTime);
    },

    setMuted(value) {
      muted = !!value;
      if (graph) graph.mute.gain.setTargetAtTime(muted ? 0 : volume, ac.currentTime, 0.06);
    },

    get running() {
      return !!graph && !disposed && ac.state === 'running';
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (graph) {
        for (const s of [...graph.sources, ...live]) { try { s.stop(); } catch {} s.onended = null; s.disconnect(); }
        graph.mute.disconnect();
        live.clear();
        graph = null;
      }
      if (owned && ac && ac.state !== 'closed') ac.close().catch(() => {});
    },

    /** For tests: what the engine heard last, and a way to ask for one gull phrase. */
    debug: {
      get state() { return { ...state, prepareMs, buildMs, liveSources: live.size, loops: graph?.sources.length ?? 0 }; },
      sing: (type, where, when) => (graph ? sing(type, where, when) : 0),
      get buffers() { return graph?.buffers; },
      get nodes() { return graph; },
    },
  };
  if (eager) prepare();
  return api;
}
