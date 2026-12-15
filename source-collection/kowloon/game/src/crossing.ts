import type { LandingPose } from './landing-render'
import type { HouseAudio, Noise, Take } from './residents'
import type { Message } from './i18n'
import type { XYZ } from './plan'
import { takes } from './takes'

export const axis = -40.92
export const threshold: XYZ = [7.81, 3.31, axis]
export const farDoor: XYZ = [23.82, 3.34, axis]
const home: XYZ = [7.21, 3.47, axis - 0.29]
export const bridgeItems = [
  { id: 'farDoor', position: farDoor, radius: 0.57, reach: 1.87 },
  { id: 'redMarks', position: [23.85, 3.48, -40.34] as XYZ, radius: 0.222, reach: 1.52 },
] as const
export type BridgeItem = (typeof bridgeItems)[number]['id']
type Exchange = [Take, XYZ, Take, XYZ]
export const windows: Exchange[] = [
  ['laundryCall', [8.04, 3.49, -38.2], 'laundryReply', [8.16, 6.19, -36.06]],
  ['rentCall', [12.45, 6.2, -50.82], 'rentReply', [15.45, 6.2, -50.82]],
  ['bucketCall', [8.18, 0.73, -43.64], 'bucketReply', [8.13, 3.49, -46.35]],
  ['lineCall', [16.97, 3.49, -31.05], 'lineReply', [17.22, 3.41, -31.05]],
  ['tilesCall', [19.79, 6.19, -40.92], 'tilesReply', [19.78, 6.19, -41.31]],
  ['fishCall', [12.45, 3.49, -50.82], 'fishReply', [12.71, 3.49, -50.82]],
  ['horsesCall', [8.05, 6.2, -43.64], 'horsesReply', [8.19, 6.2, -43.93]],
  ['tvCall', [19.86, 3.49, -38.2], 'tvReply', [19.89, 3.49, -38.42]],
]
const smooth = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v))
export const crossingPose = () => ({
  open: 0,
  chain: 0,
  flight: -100,
  gust: 0,
  guest: 40,
  swish: -100,
  last: 40,
  stamp: -100,
  leg: 1,
  footprints: 0,
  player: -100,
  sealed: false,
  dark: 0,
  seep: 0,
  fade: 0,
  stop: 7.637,
  makeWay: false,
  hold: false,
  done: false,
  next: false,
  supper: false,
  closed: false,
})
export type CrossingPose = ReturnType<typeof crossingPose>
type Cue = { id: Take; p: XYZ; story: boolean }
const walkIn = 19.7
const step = 0.5
const pace = 0.456
// Positions are in world metres. Stamp indices are shared by the plank, wet
// sole, splash and sound; they advance on simulation time, never on an FPS timer.
export class Passage {
  private shortcut = false
  startDoor(t: number) {
    this.start = this.free = t
    this.shortcut = true
    this.b.sealed = true
    this.b.stop = 23.681
    this.b.footprints = 26
    this.b.guest = 7.2
    this.b.flight = 100
  }
  private start = Infinity
  private plane = Infinity
  private arrival = Infinity
  private asked = Infinity
  private again = Infinity
  private pass = Infinity
  private close = Infinity
  private ending = Infinity
  private free = Infinity
  private marked = false
  private call = 0
  private reply = false
  private nextWindow = Infinity
  private nextDrop = Infinity
  private order: number[] = []
  private voice?: Cue
  private clock = -Infinity
  private pending: { effect: Noise; p: XYZ; t: number }[] = []
  constructor(
    private pose: LandingPose,
    private sound: HouseAudio,
    private random: () => number,
  ) {}
  private get b() {
    return this.pose.bridge
  }
  get active() {
    return this.start < Infinity
  }
  get quiet() {
    return this.b.flight > -1.7
  }
  private noise(effect: Noise, p: XYZ, t: number) {
    this.pending.push({ effect, p, t })
  }
  private say(id: Take, p: XYZ, story = true) {
    this.voice = { id, p, story }
  }
  begin(t: number) {
    if (this.active) return
    this.order = windows.map((_, i) => i)
    for (let i = this.order.length - 1; i > 1; i--) {
      const j = 1 + Math.floor(this.random() * i)
      ;[this.order[i], this.order[j]] = [this.order[j], this.order[i]]
    }
    this.start = t
    this.nextDrop = t + 2.1
    const r = t + takes.unlockMing.duration
    this.noise('chain', threshold, r + 0.19)
    this.noise('lock', threshold, r + 0.73)
    this.noise('creak', threshold, r + 1.21)
    this.noise('slosh', [7.26, 2.34, axis], r + 2.12)
    // Stagger two simultaneous households before the jet takes over.
    this.noise('tiles', [9.01, 6.36, -43.64], r + 2.96)
    this.noise('hiss', [12.45, 3.5, -49.92], r + 3.73)
    this.nextWindow = r + 2.58
  }
  prompt(id: BridgeItem): Message | undefined {
    if (this.ending < Infinity) return
    return id === 'redMarks' ? 'notches' : 'knockWood'
  }
  act(id: BridgeItem, t: number): Message | undefined {
    if (!this.prompt(id)) return
    if (id === 'redMarks') {
      this.marked = true
      return 'sameMarks'
    }
    this.sound.domestic('knuckle', farDoor)
    this.noise('knuckle', farDoor, t + 0.22)
    if (t < this.free) return 'listenHome'
    this.ending = t + 0.91
    const stop = this.ending + takes.otherMing.duration
    this.noise('breaker', home, stop + 0.33)
    this.noise('trickle', [23.81, 2, axis], stop + 0.68)
    for (const d of [0, 0.35, 1.13]) this.noise('knuckle', farDoor, stop + 3.34 + d)
  }
  hint(t: number, x: number, z = axis): Message | undefined {
    const b = this.b
    if (b.done) return 'endBridge'
    if (this.ending < Infinity) return
    if (b.flight > -3.85 && b.flight < -0.74) return 'overhead'
    if (b.makeWay && t > this.asked + takes.excuse.duration + 0.64) return x < 13.16 ? 'findBay' : 'stepAside'
    if (b.footprints >= 4 && b.footprints < 8 && this.asked === Infinity) return 'planksBend'
    if (t > this.free + 0.65 && z > axis + 0.37 && x < 15) return 'backToPath'
    if (t > this.free + 1.25) return x > 22 && !this.marked ? 'lookMarks' : 'crossOver'
    if (t > this.close - 0.27 && t < this.close + 1.62) return 'behindYou'
    if (t > this.pass + 1.43 && t < this.close - 0.3) return 'behindYou'
    if (t < this.pass && b.flight > 2.7 && x < 12.72) return 'onBridge'
    if (b.open > 0.99 && x < 9.85 && t < this.plane - 4) return 'takeWater'
  }
  private tread(i: number, t: number) {
    const b = this.b
    b.last = walkIn - step * i
    b.stamp = t
    b.leg = i % 2 ? 1 : -1
    b.footprints = i + 1
    const here: XYZ = [b.last, 2.015, axis + 0.105 * b.leg]
    this.sound.domestic(i >= 4 && i < 20 ? 'timber' : 'wetStep', here)
    if (i === 7 || i === 9 || i === 12 || i === 16) this.noise('splash', here, t + 0.04)
    if (i === 8) {
      b.swish = t
      this.noise('rustle', [15.55, 3.51, axis - 0.34], t + 0.09)
    }
    if (i === 5 || i === 11 || i === 17) this.noise('rattle', [b.last, 2.85, axis - 0.56], t + 0.079)
  }
  tick(t: number, x: number, z: number, available: boolean) {
    if (!this.active || t < this.start) return
    const b = this.b
    if (b.next) return
    if (!this.shortcut) {
      const age = t - this.start
      const latch = age - takes.unlockMing.duration
      if (this.clock < this.start) this.say('unlockMing', [6.05, 3.38, axis - 0.36])
      b.chain = smooth((latch - 0.16) / 0.64)
      b.open = smooth((latch - 1.14) / 1.94) * (1 - smooth((t - this.close + 0.53) / 0.53))
      if (latch > 2.07) this.pose.bucket = 'carried'
      b.stop = b.open > 0.91 ? 14.37 : 7.637
      if (x >= 9.9 && this.plane === Infinity) {
        this.plane = t + 3.86
        this.noise('rattle', [13.95, 2.95, axis + 0.55], this.plane - 0.47)
        this.noise('slosh', [13.91, 2.64, axis], this.plane + 0.19)
        this.noise('rustle', [15.28, 3.35, axis - 0.47], this.plane + 0.32)
        this.noise('rattle', [9.44, 4.62, -42.84], this.plane + 0.59)
      }
      b.flight = Math.max(-100, t - this.plane)
      b.gust = Math.exp(-0.86 * b.flight * b.flight)
      if (t >= this.nextDrop && x > 5.12 && this.ending === Infinity) {
        const at: XYZ = [
          9.69 + this.random() * 8.7,
          this.random() < 0.4 ? -0.7 : 2.01,
          axis + (this.random() - 0.5) * 5.7,
        ]
        this.sound.domestic('drop', at)
        this.nextDrop = t + 0.98 + this.random() * 3.75
      }
      if (t > this.nextWindow && available && x > 5 && b.flight < -2.2) {
        const [first, a, second, c] = windows[this.order[this.call % windows.length]]
        const id = this.reply ? second : first,
          p = this.reply ? c : a
        if (first === 'tilesCall' || first === 'fishCall' || first === 'lineCall')
          this.noise(first === 'tilesCall' ? 'tiles' : first === 'fishCall' ? 'hiss' : 'bell', p, t + 0.08)
        this.say(id, p, false)
        this.nextWindow = t + takes[id].duration + (this.reply ? 1.59 + this.random() * 2.4 : 0.32)
        if (this.reply) this.call++
        this.reply = !this.reply
      }
      if (b.flight > 2.32 && x > 12.57 && this.arrival === Infinity) this.arrival = t + 0.4
      if (t >= this.arrival) {
        const approach = (t - this.arrival) / pace
        const progress = Math.min(9, approach)
        if (b.footprints < 10) b.guest = walkIn - progress * step
        while (b.footprints <= progress) this.tread(b.footprints, t)
        if (approach >= 10.03 && this.asked === Infinity && x > 12.61) {
          this.asked = t
          this.say('excuse', [15.14, 3.49, axis - 0.075])
        }
      }
      b.makeWay = t > this.asked + takes.excuse.duration + 0.13 && this.pass === Infinity
      if (b.makeWay) {
        if (x > 13.125 && x < 14.76 && z - axis > 0.63 && this.again === Infinity) {
          this.pass = t
        } else if (t > this.asked + 5.09 && this.again === Infinity && x > 12.6) {
          this.again = t
          this.tread(10, t)
          this.noise('sigh', [14.71, 3.48, axis], t + 2.97)
        }
        if (t >= this.again) {
          b.guest = 14.7
          if (this.clock < this.again + 0.34 && t >= this.again + 0.34)
            this.say('closer', [14.69, 3.48, axis + 0.035])
          if (x > 13.125 && x < 14.76 && z - axis > 0.63 && t > this.again + 0.51 + takes.closer.duration)
            this.pass = t
        }
      }
      if (t >= this.pass) {
        b.makeWay = false
        const elapsed = t - this.pass
        const first = this.again < Infinity ? 11 : 10
        const stride = first + (elapsed - 0.22) / 0.414
        b.guest = walkIn - step * Math.min(25, stride)
        while (b.footprints <= Math.min(25, stride)) this.tread(b.footprints, t)
        b.hold = (b.hold || !b.sealed) && b.guest > x - 0.66 && stride < 14
        if (!b.hold) b.stop = 23.681
        b.sealed = true
        if (this.close === Infinity) {
          this.close = this.pass + 0.22 + (25 - first) * 0.414 + 0.64
          this.free = this.close + 1.42 + takes.homeMing.duration + takes.washUp.duration + 0.53
          this.noise('slam', threshold, this.close)
          this.noise('chain', threshold, this.close + 0.31)
          this.noise('scrape', [6.84, 2.35, axis - 0.45], this.close + 2.03)
          this.noise('china', home, this.free - 0.61)
        }
        const line = this.close + 0.83
        const dinner = line + takes.homeMing.duration + 0.59
        if (this.clock < this.pass + 1.15 && elapsed >= 1.15) this.say('grateful', [13.44, 3.46, axis + 0.16])
        if (this.clock < line && t >= line) this.say('homeMing', home)
        if (this.clock < dinner && t >= dinner) this.say('washUp', home)
      }
    }
    if (t >= this.ending) {
      if (this.clock < this.ending) this.say('otherMing', [24.13, 3.49, axis])
      const e = t - this.ending - takes.otherMing.duration
      b.dark = smooth((e - 0.31) / 0.17)
      b.seep = smooth((e - 0.43) / 3.37)
      b.next = e >= 4.94
    }
    this.pending = this.pending.filter(e => {
      if (t < e.t) return true
      this.sound.domestic(e.effect, e.p)
      return false
    })
    this.clock = t
    const result = this.voice
    this.voice = undefined
    return result
  }
}
