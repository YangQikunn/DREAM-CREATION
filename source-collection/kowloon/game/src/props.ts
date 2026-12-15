import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const pi = Math.PI,
  tau = pi * 2
export type Obj = T.Object3D
export type Mat = T.Material | number
export type V = [number, number, number]
export function place<TObject extends Obj>(parent: Obj, o: TObject, x: number, y: number, z: number) {
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
export const group = (parent: Obj, x = 0, y = 0, z = 0) => place(parent, new T.Group(), x, y, z)
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function placard(text: string, fg: string, bg: string, vertical = false) {
  const w = vertical ? 128 : text.length * 112,
    h = vertical ? text.length * 112 : 128
  return new T.MeshPhongMaterial({
    map: paint(w, h, c => {
      c.fillStyle = bg
      c.fillRect(0, 0, w, h)
      c.strokeStyle = c.fillStyle = fg
      c.lineWidth = 3
      c.strokeRect(6, 6, w - 12, h - 12)
      c.font = 'bold 96px "Songti TC","Noto Serif CJK TC",serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      Array.from(text).forEach((ch, i) =>
        c.fillText(ch, vertical ? 64 : 56 + i * 112, vertical ? 59 + 112 * i : 68),
      )
    }),
  })
}
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 18, 12),
  tiny = new T.SphereGeometry(1, 6, 4),
  unit = new T.CylinderGeometry(1, 1, 1, 12)
const axis = new T.Vector3(0, 1, 0)
export class Props {
  private seed = 204
  random = () => (this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0) / 4294967296
  flat = new Map<number, T.MeshPhongMaterial>()
  constructor(public library: Map<string, T.Texture>) {}
  tex = (key: string, color = 0xffffff, u = 1, v = 1, shine = 8) => {
    const copy = (name: string) => {
      const t = this.library.get(name)
      if (!t || (u === 1 && v === 1)) return t ?? null
      const m = t.clone()
      m.repeat.set(u, v)
      m.needsUpdate = true
      return m
    }
    return new T.MeshPhongMaterial({
      color,
      map: copy(key),
      normalMap: copy(key + '-nr'),
      normalScale: new T.Vector2(0.56, 0.56),
      shininess: shine,
      specular: shine > 20 ? 0x414141 : 0x101010,
    })
  }
  material = (m: Mat) => {
    if (typeof m !== 'number') return m
    if (!this.flat.has(m))
      this.flat.set(m, new T.MeshPhongMaterial({ color: m, shininess: 22, specular: 0x1a1917 }))
    return this.flat.get(m)!
  }
  mesh = (p: Obj, m: Mat, g: T.BufferGeometry, x: number, y: number, z: number) => {
    const o = place(p, new T.Mesh(g, this.material(m)), x, y, z)
    o.castShadow = o.receiveShadow = true
    return o
  }
  box = (p: Obj, m: Mat, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const o = this.mesh(p, m, cube, x, y, z)
    o.scale.set(w, h, d)
    return o
  }
  ball = (p: Obj, m: Mat, x: number, y: number, z: number, w: number, h = w, d = w) => {
    const o = this.mesh(p, m, Math.max(w, h, d) < 0.022 ? tiny : sphere, x, y, z)
    o.scale.set(w, h, d)
    return o
  }
  cyl = (p: Obj, m: Mat, x: number, y: number, z: number, r: number, h: number, b = r, n = 32) =>
    this.mesh(p, m, new T.CylinderGeometry(r, b, h, n), x, y, z)
  rod = (p: Obj, m: Mat, a: V, b: V, r: number) => {
    const dir = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const o = this.mesh(p, m, unit, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    o.scale.set(r, dir.length(), r)
    o.quaternion.setFromUnitVectors(axis, dir.normalize())
    return o
  }
  ring = (p: Obj, m: Mat, x: number, y: number, z: number, r: number, s: number) => {
    const o = this.mesh(p, m, new T.TorusGeometry(r, s, 7, 40), x, y, z)
    o.rotation.x = pi / 2
    return o
  }
  lathe = (p: Obj, m: Mat, x: number, y: number, z: number, list: number[][]) => {
    const geo = new T.LatheGeometry(
      list.map(([u, v]) => new T.Vector2(u, v)),
      52,
    )
    return this.mesh(p, m, geo, x, y, z)
  }
  curve = (p: Obj, m: Mat, pts: V[], r: number, n = 16) =>
    this.mesh(
      p,
      m,
      new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v => new T.Vector3(...v))), n, r, 6),
      0,
      0,
      0,
    )
  shadeMap = paint(128, 128, c => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#090401ef')
    g.addColorStop(0.53, '#0904019a')
    g.addColorStop(1, '#09040100')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  shadow = new T.MeshBasicMaterial({
    transparent: true,
    map: this.shadeMap,
    depthWrite: false,
    opacity: 0.78,
  })
  ao = (p: Obj, x: number, y: number, z: number, w: number, d: number) => {
    const o = this.mesh(p, this.shadow, new T.PlaneGeometry(w, d), x, y, z)
    o.rotation.x = -pi / 2
    o.castShadow = false
    return o
  }
}
// Bake individual props into one draw per finish per rigid assembly. Plain
// shades share vertex colours so rice, ginger and flecks need no separate draw.
export function batch(p: Obj) {
  p.updateWorldMatrix(true, true)
  const inv = p.matrixWorld.clone().invert(),
    buckets = new Map<T.Material, T.BufferGeometry[]>()
  const base = new T.MeshPhongMaterial({ vertexColors: true, shininess: 22, specular: 0x1a1917 })
  p.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    const g = o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    let m = o.material
    if (m instanceof T.MeshPhongMaterial && !m.map && m.shininess === 22) {
      const colors = new Float32Array(g.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3) m.color.toArray(colors, i)
      g.setAttribute('color', new T.BufferAttribute(colors, 3))
      m = base
    }
    if (!buckets.has(m)) buckets.set(m, [])
    buckets.get(m)!.push(g)
  })
  p.clear()
  buckets.forEach((gs, m) => {
    const merged = mergeGeometries(gs, false)!
    const mesh = new T.Mesh(merged, m)
    mesh.castShadow = !m.transparent && !(m instanceof T.MeshBasicMaterial)
    mesh.receiveShadow = true
    p.add(mesh)
  })
}
