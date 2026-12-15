import * as T from 'three'
import type { AlleyRenderer } from './renderer'
import type { HouseAudio, Noise, Residents } from './residents'
import { inside, type XYZ } from './plan'
import type { Message } from './i18n'
const smooth = T.MathUtils.smoothstep
const controls = [
  inside(-1.93, 1.31, -3.309),
  inside(1.85, 1.31, -3.309),
  inside(1.954, 0.914, -5.666),
  inside(1.954, 0.985, -5.336),
  inside(-0.43, 2.3, -1.979),
  inside(0.534, 2.164, -1.785),
  inside(1.134, 2.49, -4.987),
]
const actions = [0, 1, 2, 2, 1, 0, 3]
const labels: Message[][] = [
  ['roomOn', 'roomOff'],
  ['bladeOn', 'bladeOff'],
  ['stoveOn', 'stoveOff'],
  ['tubeOn', 'tubeOff'],
]
const drops = [0.9, 1.4, 2.6, 4.8]
export function dropAge(age: number) {
  let stamp = -100
  for (const d of drops) if (age >= d - 0.254) stamp = d
  return stamp === -100 ? 10 : age - stamp
}
export class Odds {
  next = 0
  used = new Set<string>()
  constructor(private random = Math.random) {}
  try(key: string, chance: number, t: number, quiet: boolean) {
    if (!quiet || t < this.next || this.used.has(key)) return false
    this.used.add(key)
    if (this.random() >= chance) return false
    this.next = t + 45 + 45 * this.random()
    return true
  }
}
function item(root: T.Group, p: XYZ) {
  const g = new T.Group()
  root.add(g)
  g.position.set(...p)
  return g
}
function part(g: T.Group, geo: T.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color }))
  m.position.set(x, y, z)
  g.add(m)
  return m
}
function box(g: T.Group, c: number, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
  return part(g, new T.BoxGeometry(w, h, d), c, x, y, z)
}
function drum(g: T.Group, c: number, r: number, h: number, y: number) {
  return part(g, new T.CylinderGeometry(r, r * 0.96, h, 16), c, 0, y)
}
function loose(root: T.Group) {
  const list: {
    g: T.Group
    p: XYZ
    kind: string
    sound: Noise
    r: number
    start: number
    hit: boolean
    force: number
  }[] = []
  function add(kind: string, p: XYZ, sound: Noise, r: number) {
    const g = item(root, p)
    list.push({ g, p, kind, sound, r, start: Infinity, hit: false, force: 1 })
    return g
  }
  const broom = add('broom', [-0.69, 1.989, -36.91], 'timber', 0.55)
  drum(broom, 0x684c31, 0.014, 1.15, 0.75)
  part(broom, new T.CylinderGeometry(0.036, 0.127, 0.268, 18), 0x92734a, 0, 0.134).scale.z = 0.38
  for (const y of [0.186, 0.208, 0.24]) drum(broom, 0x622a1e, 0.124 - y * 0.31, 0.013, y).scale.z = 0.41
  for (const [x, z] of [
    [0.27, -37.68],
    [-0.37, -43.38],
  ]) {
    const can = add('can', [x, 2.019, z], 'rattle', 0.335)
    drum(can, 0x853420, 0.034, 0.116, 0)
    for (const y of [-0.058, 0.058]) drum(can, 0x868579, 0.035, 0.006, y)
    for (const y of [-0.032, -0.023, 0.029]) drum(can, 0xb49c65, 0.0346, 0.004, y)
  }
  const stool = add('stool', [0.52, 1.985, -41.13], 'scrape', 0.408)
  box(stool, 0x832418, 0.287, 0.048, 0.268, 0, 0.284)
  for (const s of [-1, 1])
    for (const d of [-1, 1])
      box(stool, 0x69180e, 0.042, 0.273, 0.04, 0.108 * s, 0.139, 0.098 * d).rotation.z = 0.096 * s
  const tin = add('bowl', [5.34, 1.993, -41.63], 'china', 0.355)
  part(tin, new T.CylinderGeometry(0.104, 0.054, 0.072, 24, 1, true), 0x887e69, 0, 0.036).material.side =
    T.DoubleSide
  drum(tin, 0x635e51, 0.054, 0.005, 0)
  part(tin, new T.TorusGeometry(0.104, 0.005, 6, 24), 0x253747, 0, 0.072).rotation.x = Math.PI / 2
  const carton = add('box', [-0.525, 1.99, -35.79], 'rustle', 0.44)
  box(carton, 0x685039, 0.305, 0.202, 0.218, 0, 0.101)
  box(carton, 0x8a7650, 0.045, 0.205, 0.22, 0, 0.103)
  const spool = add('spool', [28.6, 2.012, -41.48], 'drop', 0.35)
  drum(spool, 0x9a1512, 0.026, 0.071, 0)
  for (const y of [-0.037, 0.037]) drum(spool, 0xc0996b, 0.031, 0.006, y)
  for (const o of list) if (['can', 'spool'].includes(o.kind)) o.g.rotation.z = Math.PI / 2
  return list
}
export class Life {
  private root = new T.Group()
  private objects = loose(this.root)
  private thread = box(this.root, 0x98231c, 0.004, 0.003, 1)
  private levers = controls.slice(0, 3).map((p, i) => {
    const a = item(this.root, p)
    if (i === 2) box(a, 0x181514, 0.021, 0.058, 0.022, 0.002).rotation.x = 0.88
    else box(a, 0x796f54, 0.018, 0.049, 0.034)
    return a
  })
  private cup = item(this.root, [-0.632, 2.02, -39.85])
  private hanger = item(this.root, [0.599, 4.104, -43.94])
  private aim = new T.Vector3()
  private delta = new T.Vector3()
  private on = [true, true, true, true]
  private at = [-100, -100, -100, -100]
  get blade() {
    return this.speed
  }
  private speed = 1
  private dry = Infinity
  private shrine = Infinity
  private gap = Infinity
  private flip = Infinity
  private relight = Infinity
  private reply = Infinity
  private odds = new Odds()
  private quiet = false
  private oldX = 0
  private oldZ = 0
  constructor(
    private view: AlleyRenderer,
    private audio: HouseAudio,
  ) {
    view.scene.add(this.root)
    drum(this.cup, 0xa69980, 0.026, 0.047, 0.025)
    drum(this.cup, 0x422412, 0.024, 0.003, 0.049)
    for (const s of [-1, 1])
      box(this.hanger, 0x635344, 0.008, 0.008, 0.224, 0, -0.062, s * 0.092).rotation.x = s * 0.51
    box(this.hanger, 0x635344, 0.008, 0.008, 0.384, 0, -0.116)
    part(this.hanger, new T.TorusGeometry(0.028, 0.004, 5, 12, 4.4), 0x635344, 0, 0.018).rotation.y =
      Math.PI / 2
    this.reset()
  }
  reset() {
    this.on.fill(true)
    this.at.fill(-100)
    this.speed = 1
    this.view.room.set(1, 1, 1, 0)
    this.view.haunting.set(0, 0, 0, 0)
    this.odds = new Odds()
    this.dry = this.shrine = this.gap = this.flip = this.relight = this.reply = Infinity
    this.root.visible = false
    for (const o of this.objects) {
      o.start = Infinity
      o.hit = false
      o.g.position.set(...o.p)
      o.g.rotation.x = 0
    }
    this.view.landing.fanAngle = 0
    this.hanger.rotation.x = 0
    this.quiet = false
    this.view.market.impact(10)
  }
  target() {
    const eye = this.view.eye,
      p = eye.position
    if (p.x < 1.28 || p.x > 7.9 || !this.view.landing.pose.door) return -1
    eye.getWorldDirection(this.aim)
    for (const [i, c] of controls.entries()) {
      if (c[0] > 4.78 !== p.x > 4.78 || (p.x > 4.78 && p.z < -42.07)) continue
      const d = this.delta.set(...c).sub(p),
        r = d.length()
      if (
        r < (i >= 4 ? 2.44 : 1.68) &&
        d.dot(this.aim) > 0 &&
        d.cross(this.aim).length() < (i >= 4 ? 0.294 : 0.146)
      )
        return actions[i]
    }
    return -1
  }
  prompt() {
    const k = this.target()
    return k < 0 ? undefined : labels[k][+this.on[k]]
  }
  act(t: number) {
    const k = this.target()
    if (k < 0) return false
    this.on[k] = !this.on[k]
    this.at[k] = t
    this.audio.domestic(k === 2 ? 'hiss' : k === 1 ? 'fan' : 'click', controls[k === 3 ? 6 : k])
    if (k === 0)
      this.relight = !this.on[k] && this.odds.try('light', 0.2, t, this.quiet) ? t + 3.41 : Infinity
    if (k === 1) this.flip = !this.on[k] && this.odds.try('fan', 0.15, t, this.quiet) ? t + 4.1 : Infinity
    return true
  }
  tick(t: number, dt: number, homes: Residents, blocked: boolean, steady: boolean) {
    const v = this.view,
      eye = v.eye,
      { x, z } = eye.position,
      h = v.haunting,
      pose = v.landing.pose
    const quiet = (this.quiet = !blocked && !homes.caption && !pose.bridge.supper)
    if (v.market.pose.flow < 1 && this.dry === Infinity) this.dry = t - 0.07
    const age = t - this.dry
    v.market.impact(dropAge(age))
    if (drops.some(d => age >= d && age - d < dt) && Math.abs(z + 15.55) < 6)
      this.audio.domestic('drop', [1.28, 0.754, -15.553])
    if (t >= this.relight) {
      if (quiet) {
        this.on[0] = true
        this.at[0] = t
        this.audio.domestic('click', controls[0])
      }
      this.relight = Infinity
    }
    const light = (k: number) =>
      Number(this.on[k]) *
      (steady ? 1 : 1 - 0.9 * (smooth(t - this.at[k], 0.065, 0.1) - smooth(t - this.at[k], 0.18, 0.21)))
    this.speed = T.MathUtils.damp(this.speed, this.on[1] ? 1 : 0, this.on[1] ? 1.13 : 0.99, dt)
    v.landing.fanAngle += dt * this.speed * 3.84
    if (t > this.flip && !blocked)
      v.landing.fanAngle -= 1.57 * (smooth(t - this.flip, 0, 1.15) - smooth(t - this.flip - dt, 0, 1.15))
    v.room.set(light(0), light(3), this.on[2] ? 1 + 0.076 * Math.sin(t * 32) : 0, v.landing.fanAngle)
    this.root.visible = z < -33 && x < 34 && !pose.bridge.supper
    const speed = Math.hypot(x - this.oldX, z - this.oldZ) / dt
    this.oldX = x
    this.oldZ = z
    if (!this.root.visible) return
    this.levers.forEach((g, i) => {
      g.rotation[i === 2 ? 'x' : 'z'] = this.on[i] ? -0.33 : 0.39
      g.visible = x > 1.22
    })
    if (Math.abs(z + 39.76) < 0.91 && x < 0.34 && this.odds.try('shrine', 0.3, t, quiet)) {
      this.shrine = t
      this.audio.domestic('breaker', [-0.79, 2.22, -39.76])
      homes.silence(t)
    }
    const a = t - this.shrine
    const dark = (delay: number) =>
      smooth(a, delay, delay + 0.09) * (1 - smooth(a, 4.2 + delay, 4.34 + delay))
    h.x = dark(0)
    h.y = dark(0.36)
    this.cup.position.z = a > 2.1 ? -39.67 : -39.85
    h.w = smooth(pose.arrival, 5.32, 6.1) * (1 - smooth(pose.arrival, 6.65, 7.02))
    if (pose.arrival > 0 && pose.restore === 1) {
      if (this.gap === Infinity && Math.cos(eye.rotation.y) > 0.75 && z < -45.43) this.gap = t + 0.38
      h.z = 1 - smooth(t - this.gap, 0, 0.107)
      if (t >= this.gap && t - this.gap < dt) this.audio.domestic('lock', [0, 3, -47.45])
    }
    if (t >= this.reply) {
      if (quiet) {
        this.audio.domestic('knuckle', [-1.05, 3.36, -37.9])
        homes.complain(t)
      }
      this.reply = Infinity
    }
    this.thread.visible = false
    const hall = x < 1.26 && !(pose.arrival > 0 && pose.restore < 1)
    this.cup.visible = this.hanger.visible = hall
    for (const o of this.objects) {
      const { g, p, kind } = o
      g.visible = p[0] < 1 ? hall : p[0] > 20 ? x > 24 : x > 4.78 && x < 8
      if (!g.visible) continue
      const dist = Math.hypot(x - p[0], z - p[2])
      if (!blocked && o.start === Infinity) {
        const rare = kind === 'broom' || kind === 'spool'
        if (rare && dist < (kind === 'broom' ? 1.12 : 1.45) && this.odds.try(kind, 0.35, t, quiet))
          o.start = t + (kind === 'broom' ? 1.53 : 0.27)
        if (kind === 'can' && dist < 0.94 && this.odds.try('can', 0.15, t, quiet)) o.start = t + 0.66
        if (dist < o.r && speed > 0.1 && speed < 10) o.start = t
        if (o.start < Infinity) o.force = Math.min(1.28, 0.64 + speed * 0.21)
      }
      if (t < o.start) continue
      const f = t - o.start
      if (kind === 'broom') g.rotation.x = -1.53 * Math.min(1, 0.07 + f * f * 2.1)
      else if (kind === 'can' || kind === 'spool') {
        const d = (kind === 'can' ? -0.542 : 0.789) * o.force * (1 - Math.exp(-f * 3.25))
        g.position.z = p[2] + d
        g.rotation.x = d / 0.034
        if (kind === 'spool') {
          this.thread.visible = true
          this.thread.scale.z = d
          this.thread.position.set(p[0], 1.99, p[2] + d / 2)
        }
      } else {
        const move = smooth(f, 0, 0.392) * o.force
        g.position.z = p[2] - 0.216 * move
        g.rotation.x = -0.129 * Math.sin(Math.min(1, f * 2.55) * Math.PI)
      }
      if (!o.hit && (kind !== 'broom' || f > 0.665)) {
        o.hit = true
        this.audio.domestic(o.sound, p)
        if (x < 1 && !homes.answered && this.odds.try('reply', 0.2, t, quiet)) this.reply = t + 1.12
      }
    }
    const wind = Math.abs(z + 43.94) < 0.9 && x > 0.07 && hall ? Math.min(1, speed * 0.48) : 0
    this.hanger.rotation.x = T.MathUtils.damp(
      this.hanger.rotation.x,
      wind * 0.81 + Math.sin(t * 3) * 0.04,
      wind ? 6 : 1.21,
      dt,
    )
  }
}
