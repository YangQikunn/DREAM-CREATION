import * as T from 'three'
import { workshop, paint } from '../src/paint.js'
import { runner } from '../src/runner.js'
const stage = new T.Scene(),
  side = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
side.position.set(4, 0.958, -2.61)
side.lookAt(0, 0.91, 0)
const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
r.setSize(144, 144)
const grey = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1)
grey.needsUpdate = true
const material = paint(
  {
    sun: { value: new T.Vector3(1, 0.894, 0.775) },
    ambient: { value: new T.Vector3(1, 1, 1) },
    mist: { value: new T.Vector3() },
    horizon: { value: grey },
    knitted_fleece_nor_gl: { value: grey },
    fabric_leather_02_nor_gl: { value: grey },
    expression: { value: new T.Vector4() },
  },
  false,
  'PIP',
)
const hero = runner(workshop(), material)
stage.add(hero.root)
const atlas = document.createElement('canvas')
atlas.width = 144 * 8
atlas.height = 144 * 3
const ctx = atlas.getContext('2d')
for (let i = 0; i < 24; i++) {
  const p = {
    x: 0,
    y: 0,
    s: 0,
    ground: i < 22,
    vx: 0,
    vs: i >= 16 && i < 22 ? 0 : 5.8,
    strides: i / 8,
    phaseLen: 1.05,
    landed: -5,
  }
  const t = i < 16 ? i / 36 : (i - 16) / 3
  hero.pose(p, t, 0.9, 0)
  r.render(stage, side)
  ctx.drawImage(r.domElement, (i % 8) * 144, Math.floor(i / 8) * 144)
}
window.sheet = atlas.toDataURL('image/webp', 0.94)
