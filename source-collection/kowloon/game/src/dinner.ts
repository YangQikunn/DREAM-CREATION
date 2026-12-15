import type { LandingPose } from './landing-render'
import type { HouseAudio, Noise, Take } from './residents'
import type { Message } from './i18n'
import type { XYZ } from './plan'
import { axis } from './crossing'
import { takes } from './takes'

export const threshold = 43.85
export const seatZ = -1.66
export const floorY = 3.42
export const local = (x: number, y: number, z: number): XYZ => [threshold - z, floorY + y, axis + x]
export const ease = (v: number) => {
  const a = Math.min(1, Math.max(0, v))
  return a * a * (3 - 2 * a)
}
type Look = { yaw: number; pitch: number }
const head = (): Look => ({ yaw: 0, pitch: 0 })
export const mealPose = () => ({
  open: 0,
  fall: 0,
  seated: false,
  seat: 0,
  shift: false,
  ask: false,
  under: false,
  lean: 0,
  hand: -1,
  guest: 0,
  eating: -1,
  rice: 1,
  player: head(),
  other: head(),
  replay: head(),
  carrying: false,
  sink: false,
  pail: false,
  pour: -1,
  wipe: 0,
  child: 0,
  childY: 1,
  blink: 0,
  sash: 0,
  watch: false,
  final: -1,
  rise: 0,
  lights: 0,
  leave: false,
})
export type Meal = ReturnType<typeof mealPose>
// Obstacles in the flat's own frame. Dimensions include shoulder clearance.
const blocks = [
  [-5, -0.24, -0.34, 0.27],
  [0.34, -0.24, 5, 0.27],
  [-0.84, -1.23, -0.34, 0.2],
  [-0.96, -1.98, 0.96, -1.31],
  [-0.92, -3.6, 0.92, -1.9],
  [-0.51, -4.3, 0.51, -3.51],
  [-2.5, -4.8, -1.65, -1.15],
  [1.62, -4.8, 2.7, -2.65],
  [2.18, -5, 2.7, -1.91],
  [2.18, -0.95, 3.62, 0],
  [2.4, -5, 5, -3.89],
  [2.6, -3.9, 3.25, -2.25],
  [2.4, -0.62, 4.1, 3.43],
  [4.14, 4.02, 5, 5.57],
  [2.2, 5.69, 3.11, 6.5],
]
// The short alley shares one wall with Ming's loft.
export function canWalk(x: number, z: number, m: Meal) {
  if (z > 0.24 && x < 2.35) return !m.leave && z <= 4.2 && Math.abs(x) < 1.9
  if (m.open < 0.92 && z < 0.3) return false
  if (z > 3.4) {
    if (x < 2.5 || x > 4.61 || z > 6.13) return false
  } else if (z > -0.62 && x > 2.1) {
    if (x < 4.1 || x > 4.61) return false
  } else if (x < -2.18 || x > 4.61 || z < -4.42) return false
  if (!m.leave && x > 2.14) return false
  return !blocks.some(([l, f, r, b], i) => !(i === 1 && x > 4.1) && x > l && x < r && z > f && z < b)
}

type Phase =
  | 'start'
  | 'opening'
  | 'invite'
  | 'sit'
  | 'shift'
  | 'copy'
  | 'eat'
  | 'below'
  | 'stand'
  | 'carry'
  | 'tap'
  | 'pail'
  | 'rinse'
  | 'wipe'
  | 'mirror'
  | 'window'
  | 'final'
const mum = local(1.43, 1.38, -2.26),
  boy = local(-0.15, 0.31, -2.46),
  guest = local(0.36, 1.18, -1.63)
const sink = local(4.58, 1, 4.78),
  windowAt = local(3.1, 1.54, 3.19)
export class Dinner {
  phase: Phase = 'start'
  prompt?: Message
  hint?: Message
  private since = 0
  private age = 0
  private spoken = new Set<string>()
  private track: Look[] = []
  private previous = head()
  private still = 0
  private sample = 0
  private nearTable = false
  private facing = false
  private invited = false
  private waiting = 0
  private atWindow = false
  private foley = 0
  private focus = 0
  private pending?: { id: Take; p: XYZ; story: boolean }
  private nextAmbient = 0
  private get m() {
    return this.pose.meal
  }
  constructor(
    private pose: LandingPose,
    private sound: HouseAudio,
  ) {}
  private next(name: Phase, t: number) {
    this.phase = name
    this.since = t
    this.age = 0
    this.prompt = this.hint = undefined
  }
  private noise(id: Noise, p: XYZ) {
    this.sound.domestic(id, p)
  }
  private once(key: string, at: number, effect: () => void) {
    if (this.age >= at && !this.spoken.has(key)) {
      this.spoken.add(key)
      effect()
    }
  }
  private line(id: Take, at = 0, p: XYZ = mum, story = true) {
    this.once(id, at, () => {
      this.pending = { id, p, story }
      this.nextAmbient = this.since + this.age + takes[id].duration + 3
    })
  }
  private fx(id: Noise, at: number, p: XYZ, tag = this.phase + at) {
    this.once(tag, at, () => this.noise(id, p))
  }
  act(t: number) {
    const m = this.m
    switch (this.prompt) {
      case 'takeSeat':
        m.seated = true
        this.next('sit', t)
        this.noise('scrape', guest)
        break
      case 'moveSeat':
        m.shift = true
        break
      case 'leanDown':
        m.under = true
        break
      case 'takeBowl':
        m.seated = false
        m.under = false
        m.carrying = m.leave = true
        this.next('carry', t)
        this.noise('china', boy)
        break
      case 'placeBowl':
        m.carrying = false
        m.sink = true
        this.next('tap', t)
        this.noise('china', sink)
        break
      case 'tryTap':
        this.next('pail', t)
        this.noise('pipe', sink)
        break
      case 'getWater':
        m.pail = false
        this.next('rinse', t)
        this.noise('slosh', local(2.72, 0.38, 5.3))
        break
      case 'cleanGlass':
        this.next('mirror', t)
        this.noise('rustle', sink)
        break
      case 'slideGlass':
        this.next('final', t)
        this.noise('scrape', windowAt)
        break
      case 'knockWC':
        this.noise('knuckle', local(4.81, 1.32, 1.55))
        this.line('inUse', 0, local(5, 1.43, 1.55))
        break
      case 'checkStore':
        this.noise('lock', local(3.87, 1.4, 2.53))
        this.line('dontLook', 0, local(3.8, 1.05, 2.53))
        break
    }
    this.prompt = undefined
  }
  // Fixed-rate samples keep the half-second delay independent of render speed.
  private record(t: number, dt: number, look: Look) {
    const m = this.m
    if (Math.hypot(look.yaw - this.previous.yaw, look.pitch - this.previous.pitch) > 0.001) {
      this.still = 0
      this.previous = look
    } else this.still += dt
    while (t >= this.sample) {
      this.track.push(look)
      if (this.track.length > 240) this.track.shift()
      this.sample += 0.05
    }
    m.other = this.track[Math.max(0, this.track.length - 11)]
  }
  tick(t: number, dt: number, wx: number, y: number, wz: number, yaw: number, pitch: number) {
    const x = wz - axis,
      z = threshold - wx,
      m = this.m,
      b = this.pose.bridge
    const a = yaw + Math.PI / 2,
      look = { yaw: Math.atan2(Math.sin(a), Math.cos(a)), pitch }
    const face = (u: number, v: number) =>
      ((x - u) * Math.sin(a) + (z - v) * Math.cos(a)) / Math.max(0.01, Math.hypot(x - u, z - v))
    this.nearTable = z < -0.24 && Math.hypot(x, z - seatZ) < 1.88
    this.facing = face(0, seatZ - 0.21) > 0.34
    this.atWindow = z > 3.32 && z < 4.96 && x < 4.06 && face(3.16, 3.12) > 0.69 && Math.abs(pitch) < 0.63
    const basin = x > 3.08 && Math.abs(z - 4.8) < 1.11 && face(4.86, 4.8) > 0.38
    const glass = basin && Math.abs(z - 4.8) < 0.76 && Math.sin(a) < -0.73
    const front = Math.abs(look.yaw) < 0.84 && pitch > -0.38 && pitch < 0.53
    const age = (this.age = t - this.since)
    this.prompt = this.hint = undefined
    if (t > this.foley && !b.done) {
      if (this.phase === 'invite' || this.phase === 'sit') {
        this.noise(
          this.phase === 'invite' ? 'tiles' : 'hiss',
          this.phase === 'invite' ? local(-2.21, 1.3, -2.35) : local(3.31, 0.98, -3.67),
        )
      } else if (this.phase === 'carry' || this.phase === 'pail' || this.phase === 'wipe')
        this.noise('drop', sink)
      this.foley = t + 6.41
    }
    m.player = look
    m.lean += ((m.under ? 1 : 0) - m.lean) * (1 - Math.exp(-dt * 4))
    m.seat += ((m.shift ? 1 : 0) - m.seat) * (1 - Math.exp(-dt * 4))
    if (this.phase === 'start') {
      this.sound.tailor?.(wx, [0, 0, 0, 0], 0, false, 1)
      this.next('opening', t)
    } else if (this.phase === 'opening') {
      this.fx('china', 0.24, mum)
      this.line('openUp', 0.79)
      this.fx('nailDrop', 3.64, local(0.1, 0.2, 0))
      this.fx('timber', 4.27, local(-0.2, 0.1, 0))
      this.fx('creak', 4.68, local(-0.55, 1, 0))
      m.fall = ease((age - 3.55) / 1.1)
      m.open = ease((age - 4.69) / 2.24)
      this.line('coldRice', 5.02)
      if (age > 7.22) this.next('invite', t)
    } else if (this.phase === 'invite') {
      if (z < -0.25 || age > 6) {
        if (!this.invited) {
          this.invited = true
          this.waiting = t + 3.26
        }
        this.line('sitHere')
      }
      if (this.invited && t >= this.waiting && this.nearTable && this.facing) this.prompt = 'takeSeat'
      if (age > 3) this.hint = 'benchHint'
      if (age > 12 && t > this.nextAmbient) this.line('tvMeal', 0, local(-2, 1.14, -2.75), false)
      if (age > 21 && t > this.nextAmbient) this.line('sauce', 0, local(2.7, 1.35, -2.9), false)
    } else if (this.phase === 'sit') {
      this.fx('buzz', 0.37, local(0.34, 1.13, -1.71))
      this.line('forgot', 1)
      this.line('oneMore', 3.66)
      m.hand = age - 3.32
      this.fx('china', 5.17, local(0.24, 0.8, -2.16))
      for (let i = 0; i < 4; i++) this.fx('wetStep', 6.8 + i * 0.46, local(0.3 + i * 0.19, 0, -i * 0.43))
      this.line('excuse', 8.57, guest)
      this.line('moveIn', 11.65)
      if (age > 14.75) {
        m.ask = true
        this.next('shift', t)
      }
    } else if (this.phase === 'shift') {
      this.hint = 'leftHint'
      this.prompt = 'moveSeat'
      if (!m.shift) this.line('giveSeat', 3.75)
      else {
        m.ask = false
        this.next('copy', t)
        this.noise('scrape', guest)
        this.sample = t
      }
    } else if (this.phase === 'copy') {
      this.record(t, dt, look)
      m.guest = ease((age - 0.65) / 1.4)
      this.fx('creak', 0.69, guest)
      this.fx('china', 1.19, guest)
      this.fx('sigh', 2.18, guest)
      this.line('grateful', 3.11, guest)
      if (age > 4.8) this.hint = front && age > 8 ? 'stillHint' : 'shadowHint'
      if (age > 9 && front && (this.still > 1.37 || age > 23)) {
        this.next('eat', t)
        this.noise('sigh', guest)
      }
    } else if (this.phase === 'eat') {
      m.eating = age
      this.line('pickUp', 1.92)
      m.rice = 1 - ease((age - 3.45) / 5)
      for (let i = 0; i < 3; i++) this.fx('china', 2.4 + i * 2.72, boy)
      this.line('brother', 9, boy)
      if (age > 10.6) {
        this.prompt = 'leanDown'
        this.hint = 'belowHint'
        if (pitch < -0.84 || y < floorY + 0.91) m.under = true
        if (m.under) this.next('below', t)
      }
    } else if (this.phase === 'below') {
      m.eating += dt
      this.line('letHim', 1.02, boy)
      this.line('followed', 3.97, boy)
      this.line('scold', 7.22)
      this.fx('slam', 7.21, mum)
      if (age > 8.77) {
        m.under = false
        m.guest = 0
      }
      this.line('washBowl', 12.62)
      if (age > Math.max(15.23, 12.62 + takes.washBowl.duration + 0.12)) this.next('stand', t)
    } else if (this.phase === 'stand') {
      this.prompt = 'takeBowl'
      this.hint = 'bowlHint'
    } else if (this.phase === 'carry') {
      this.hint = z > 3.15 ? 'sinkHint' : 'kitchenHint'
      if (z > 0.15 && z < 3.18 && x > 3.93) {
        if (Math.sin(a) < -0.6 && Math.abs(z - 1.55) < 0.77) this.prompt = 'knockWC'
        if (Math.sin(a) > 0.6 && Math.abs(z - 2.53) < 0.6) this.prompt = 'checkStore'
        if (t > this.nextAmbient) this.line('dryClothes', 0, local(3.72, 1.65, 0.89), false)
      } else if (basin) {
        this.prompt = 'placeBowl'
      } else if (x > 2.52 && z < -0.57) this.line('anotherBowl', 0, local(3.02, 1.4, -3.4), false)
    } else if (this.phase === 'tap') {
      if (basin) this.prompt = 'tryTap'
      this.hint = 'sinkHint'
    } else if (this.phase === 'pail') {
      this.fx('drop', 0.69, sink)
      this.line('noWater', 1.32, local(4.26, 1.46, 2.95))
      this.line('yourPail', 3.94, local(4.26, 1.46, 2.95))
      if (age > 4.1) {
        m.pail = true
        this.fx('pailSet', 4.11, local(2.72, 0.28, 5.3))
        this.hint = 'pailHint'
        if (age > 6.4 && z > 3.7 && face(2.72, 5.3) > 0.38) this.prompt = 'getWater'
      }
    } else if (this.phase === 'rinse') {
      if (basin || m.pour >= 0) {
        if (m.pour < 0) {
          this.noise('trickle', sink)
          m.pour = 0
        }
        m.pour += dt
        if (m.pour > 1.82) {
          this.noise('splash', sink)
          this.next('wipe', t)
        }
      }
      this.hint = 'sinkHint'
    } else if (this.phase === 'wipe') {
      this.hint = 'glassHint'
      if (glass) this.prompt = 'cleanGlass'
    } else if (this.phase === 'mirror') {
      m.wipe = ease(age / 1.5)
      if (glass && pitch > -0.45 && pitch < 0.43) this.focus += dt
      else this.hint = 'glassHint'
      m.child = ease((this.focus - 2.14) / 1.02)
      m.childY +=
        ((this.focus > 6.46 ? 0.46 : Math.min(1, (y - floorY) / 1.54)) - m.childY) * (1 - Math.exp(-dt * 10))
      if (this.focus > 4.25 && this.focus < 6.45) this.hint = 'duckHint'
      if (this.focus > 7) this.line('seeMe', 0, local(2.99, 0.96, 4.88))
      if (this.focus > 10.12) {
        this.noise('breaker', sink)
        this.next('window', t)
      }
    } else if (this.phase === 'window') {
      m.child = 0
      m.blink = 1 - ease((age - 0.51) / 0.47)
      if (age > 1) {
        this.hint = 'sashHint'
        if (this.atWindow) this.prompt = 'slideGlass'
      }
    } else if (this.phase === 'final') {
      m.watch = true
      m.sash = ease(age / 1.53)
      // Let the player look away without losing the replay.
      if (!this.atWindow && age < 15) {
        this.since += dt
        this.hint = 'sashHint'
      }
      m.final = age
      const frame = Math.max(0, Math.floor((age - 1.76) * 20))
      m.replay = this.track[Math.min(frame, this.track.length - 1)] ?? head()
      this.line('mySeat', 10.7, windowAt)
      for (let i = 0; i < 5; i++) this.fx('china', 1.76 + i * 2.66, windowAt)
      for (let i = 0; i < 3; i++) this.fx('knuckle', 14.81 + i * 0.39, windowAt)
      this.line('goAnswer', 16.24, windowAt)
      this.line('yesMum', 19.72, windowAt)
      m.rise = ease((age - 21.71) / 1.48)
      this.fx('scrape', 21.77, windowAt)
      m.lights = ease((age - 23.61) / 2.49)
      for (let i = 0; i < 4; i++) this.fx('breaker', 23.67 + i * 0.61, local(4.32, 2.23, i * 1.53 - 1))
      this.line('oldWait', 26.54, local(x, 1.48, z + 0.2))
      b.fade = ease((age - 26.91 - takes.oldWait.duration) / 1.87)
      b.done = b.fade === 1
      if (b.done) this.hint = 'endFit'
    }
    const cue = this.pending
    this.pending = undefined
    return cue
  }
}
