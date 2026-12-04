// Frame-by-frame capture for the film (used by tools/render-video.mjs; nothing here runs in normal play).
// The flight is stepped by exactly one frame per picture on a virtual clock and drawn supersampled, and its
// soundtrack is rendered offline afterwards from the same per-frame record, by the real sound engine.
// (The same method as the Golden Line film, sonnet-next/src/capture/film.js.)
import * as THREE from 'three/webgpu';
import { createAudio } from '../audio.js';
import { captureScale } from './scale.js';

const base64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @param compose  async (take) => info: stands the world at the take's place, hour and moment of its shot
 * @param advance  (dt) => record: one frame of the live loop (step, light, render), and what the sound needs of it
 * @param live     the live loop, put back by end()
 */
export function createFilm({ renderer, post, stream, flight, compose, advance, live }) {
  const nodeFrame = renderer._nodes.nodeFrame;
  let saved = null;
  let job = null;
  let picture = null, pictureContext = null;

  /** One animation frame draws at most one film frame, so three's once-per-frame passes stay in step. */
  function tick() {
    if (!job) return;
    const current = job;
    job = null;
    try {
      const record = advance(current.dt);
      // The canvas must be read in the same task that drew it.
      if (current.keep) pictureContext.drawImage(renderer.domElement, 0, 0, picture.width, picture.height);
      current.resolve(record);
    } catch (error) {
      current.reject(error);
    }
  }
  const draw = (dt, keep = false) => new Promise((resolve, reject) => { job = { dt, keep, resolve, reject }; });

  /** Offline there is time to wait: every chunk wanted here is on screen before the picture is drawn. */
  async function built() {
    for (let i = 0; i < 6000; i++) {
      stream.update(flight.state.z, 8, 64);
      if (!stream.busy) return;
      await pause(3);
    }
    throw new Error('the fjord never finished building');
  }

  return {
    begin({ width = 1920, height = 1080, scale = 2 } = {}) {
      if (saved) throw new Error('capture is already running');
      saved = { update: nodeFrame.update, pixelRatio: renderer.getPixelRatio(), bloom: post.bloom.getResolutionScale() };
      nodeFrame.update = function () { this.frameId++; };   // time and deltaTime are the film's (see advance)
      renderer.setPixelRatio(scale);
      renderer.setSize(width, height, false);
      captureScale.value = scale;
      post.bloom.setResolutionScale(saved.bloom / scale);   // the glow keeps its size relative to the picture
      picture = new OffscreenCanvas(width, height);
      pictureContext = picture.getContext('2d', { alpha: false });
      pictureContext.imageSmoothingQuality = 'high';
      renderer.setAnimationLoop(tick);
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      return { drawing: [size.x, size.y], picture: [width, height] };
    },

    /** Composes a take, then draws it standing still until reflections, shadows and sky light have settled. */
    async prepare(take, settle = 30) {
      const info = await compose(take);
      for (let i = 0; i < settle; i++) {
        await built();
        await draw(0);
      }
      return info;
    },

    /** The next picture, one sixtieth of a second on. */
    async next() {
      await built();
      const record = await draw(1 / 60, true);
      return { png: await base64(await picture.convertToBlob({ type: 'image/png' })), record };
    },

    end() {
      if (!saved) return;
      nodeFrame.update = saved.update;
      captureScale.value = 1;
      renderer.setPixelRatio(saved.pixelRatio);
      renderer.setSize(innerWidth, innerHeight);
      post.bloom.setResolutionScale(saved.bloom);
      saved = null;
      renderer.setAnimationLoop(live);
    },

    /**
     * The soundtrack of the takes laid end to end, 48 kHz stereo, made by the live sound engine from the frame
     * records. Each join is sent as a cut, as director mode does. `preroll` seconds before the first frame let
     * the engine's fade-in finish. Returns interleaved 32-bit floats as base64 chunks.
     */
    async soundtrack(takes, { fps = 60, preroll = 2.5 } = {}) {
      const rate = 48000, quantum = 128 / rate;
      const lead = Math.round(preroll * fps);
      const frames = [];
      for (let k = 0; k < lead; k++) frames.push({ ...takes[0][0], cut: false });
      takes.forEach((take, n) => take.forEach((f, i) => frames.push({ ...f, cut: i === 0 && n > 0 })));

      const context = new OfflineAudioContext(2, Math.ceil((frames.length / fps) * rate), rate);
      const audio = createAudio({ context });
      audio.start();
      const v = (a) => new THREE.Vector3(a[0], a[1], a[2]);
      const play = (f) => audio.update(1 / fps, {
        view: f.shot,
        camera: { position: v(f.camera), right: v(f.right) },
        plane: { position: v(f.plane.position), velocity: v(f.plane.velocity), throttle: f.plane.throttle },
        waterfalls: f.waterfalls.map((w) => ({ position: v(w.position), strength: w.strength })),
        gulls: f.gulls,
        cut: f.cut,
      });
      play(frames[0]);
      let failure = null;
      for (let i = 1; i < frames.length; i++) {
        // Suspend times are rounded to the render quantum; rounding up keeps them strictly increasing.
        context.suspend(Math.ceil(i / fps / quantum) * quantum).then(() => {
          try { play(frames[i]); } catch (error) { failure ||= error; }
          context.resume();
        }).catch((error) => { failure ||= error; });
      }
      const buffer = await context.startRendering();
      if (failure) throw failure;
      const from = Math.round((lead / fps) * rate);
      const length = Math.round(((frames.length - lead) / fps) * rate);
      const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
      const mixed = new Float32Array(length * 2);
      for (let i = 0; i < length; i++) { mixed[i * 2] = left[from + i] || 0; mixed[i * 2 + 1] = right[from + i] || 0; }
      const chunks = [];
      const bytes = new Uint8Array(mixed.buffer);
      for (let at = 0; at < bytes.length; at += 3 << 20) chunks.push(await base64(new Blob([bytes.subarray(at, at + (3 << 20))])));
      return { rate, samples: length, chunks };
    },
  };
}
