import { axis, farDoor } from './crossing'
import { machines, workProps } from './machine-plan'
import type { Message } from './i18n'
import type { LandingPose } from './landing-render'
import type { HouseAudio, Noise, Take } from './residents'
import type { XYZ } from './plan'
import { takes } from './takes'
const limiter = (a: number) => Math.max(0, Math.min(1, a))
const ease = (a: number) => {
  const u = limiter(a)
  return u * u * (3 - 2 * u)
}
const item = <K extends string>(id: K, position: XYZ, radius: number, reach = 1.94) => ({
  id,
  position,
  radius,
  reach,
})
const deck: XYZ = [41.04, 4.38, -42.407],
  seam: XYZ = [43.782, 4.909, axis]
const pan: XYZ = [26.199, 2.097, axis + 0.83]
export const tailorItems = [
  item('setPail', pan, 0.484, 2.34),
  item('readBill', [25.927, 3.531, axis + 1.26], 0.272),
  item('checkMeter', [25.843, 3.606, axis - 1.097], 0.53),
  ...machines.map(m => item(m.id, m.target, 0.469)),
  item('checkIron', workProps.iron, 0.307),
  item('checkRate', workProps.rates, 0.339),
  item('checkLedger', workProps.ledger, 0.257),
  item('tuneAM', workProps.radio, 0.286),
  item('cloth1', [30.177, 3.502, axis], 0.668, 1.47),
  item('cloth2', [33.766, 3.502, axis], 0.668, 1.47),
  item('playTape', deck, 0.329, 2.36),
  item('lookCopy', [41.49, 4.205, -42.351], 0.204),
  item('seePencil', [41.654, 4.218, -42.282], 0.115),
  item('checkTin', [41.39, 4.25, -42.76], 0.141, 2.108),
  item('checkPortrait', [40.66, 4.34, -42.553], 0.218),
  item('checkPlane', [42.14, 3.976, -39.738], 0.348),
  item('seeShoes', [41.58, 3.46, -39.961], 0.308, 2.16),
  item('seeDate', [42.32, 4.96, -43], 0.319, 2.23),
  item('seeClock', [43.76, 5.23, -41.966], 0.272),
  item('peekGap', seam, 0.424, 1.54),
  item('readFrame', [43.658, 4.837, axis + 0.481], 0.346, 1.59),
]
export type TailorItem = (typeof tailorItems)[number]['id']
export const isTailorItem = (s: string): s is TailorItem => tailorItems.some(p => p.id === s)
const channels = ['chan1', 'chan2', 'chan3', 'chan4'] as const
const clues: Partial<Record<TailorItem, Message>> = {
  setPail: 'panClue',
  readBill: 'billClue',
  checkMeter: 'meterClue',
  sew1: 'sewA',
  sew2: 'sewB',
  sew3: 'sewC',
  sew4: 'sewD',
  checkIron: 'ironClue',
  checkRate: 'rateClue',
  checkLedger: 'ledgerClue',
  lookCopy: 'copyClue',
  seePencil: 'pencilClue',
  checkTin: 'tinClue',
  checkPortrait: 'portraitClue',
  checkPlane: 'planeClue',
  seeShoes: 'shoesClue',
  seeDate: 'dateClue',
  seeClock: 'clockClue',
  readFrame: 'heightClue',
}
export function speakerFor(id: string): Message | undefined {
  if (['brother', 'letHim', 'followed', 'seeMe', 'mySeat', 'dontLook'].includes(id)) return 'smallBoy'
  if (id === 'yesMum') return 'mingVoice'
  if (id === 'tvMeal') return 'roomTv'
  if (['dryClothes', 'sauce', 'inUse', 'anotherBowl'].includes(id)) return 'neighbour'
  if (['bridgeMan', 'letPass', 'youDid', 'shutDoor', 'putBack', 'workDone', 'notMe'].includes(id))
    return 'mingVoice'
  if (['kidPlane', 'taller', 'whoKnocks'].includes(id)) return 'boyTape'
  if (['careful', 'measureBoy', 'heelsTape', 'ignoreHim'].includes(id)) return 'womanTape'
  if (id.startsWith('chan')) return 'amVoice'
}
export const sewingPose = () => ({
  leaf: 0,
  closed: 0,
  spin: [0, 0, 0, 0],
  speed: [0, 0, 0, 0],
  fan: 0,
  blade: 0,
  air: 0,
  part: [0, 0],
  paper: -1,
  play: false,
  reel: 0,
  peek: 0,
  measure: 0,
  rulerY: 1.96,
  markY: 0,
  ink: 0,
  nail: -1,
  ready: false,
})
// All cues run on simulation time. No audio event can advance in the pause
// screen, and a restart discards the queue together with the residents.
export class Tailor {
  private queue: { id: Take; p: XYZ; t: number }[] = []
  private effects: { id: Noise; p: XYZ; t: number }[] = []
  private start = Infinity
  private open = Infinity
  private shut = Infinity
  private water = Infinity
  private kick = Infinity
  private run = Infinity
  private still = Infinity
  private nextRadio = 0
  private station = 0
  private hand = [-100, -100]
  private step = 0
  private tape = Infinity
  private stop = Infinity
  private peek = Infinity
  private quiet = Infinity
  private last: [number, number] = [0, 0]
  private writing = Infinity
  private scolded = false
  private warned = false
  private busy = 0
  private end = Infinity
  private loose = Infinity
  private ear: XYZ = [0, 0, 0]
  yaw = -Math.PI / 2
  constructor(
    private pose: LandingPose,
    private sound: HouseAudio,
  ) {}
  private get p() {
    return this.pose.sewing
  }
  private noise(id: Noise, p: XYZ, t: number) {
    this.effects.push({ id, p, t })
  }
  private say(id: Take, p: XYZ, t: number) {
    this.queue.push({ id, p, t })
    return t + takes[id].duration
  }
  private knocks(position: XYZ, t: number) {
    for (const delay of [0, 0.35, 1.13]) this.noise('knuckle', position, t + delay)
  }
  private begin(t: number) {
    this.start = t
    const door: XYZ = [24.174, 3.529, axis + 0.298]
    this.noise('scrape', [25.28, 2.168, axis - 0.51], t + 0.16)
    this.noise('bolt', door, t + 1.064)
    this.noise('lock', door, t + 1.57)
    this.noise('creak', farDoor, t + 2.004)
    let next = this.say('bridgeMan', door, t + 2.94)
    next = this.say('letPass', door, next + 0.644)
    next = this.say('youDid', door, next + 1.047)
    this.noise('sigh', door, next + 0.28)
    this.open = next + 1.51
    this.say('shutDoor', door, this.open - 0.2)
    this.noise('creak', farDoor, this.open + 0.32)
  }
  private listen(t: number) {
    this.tape = t
    this.noise('recPlay', deck, t)
    let next = this.say('kidPlane', deck, t + 0.898)
    next = this.say('careful', deck, next + 0.19)
    this.noise('rustle', deck, next + 0.25)
    next = this.say('measureBoy', deck, next + 0.9)
    next = this.say('taller', deck, next + 0.24)
    next = this.say('heelsTape', deck, next + 0.35)
    this.noise('pencil', deck, next + 0.17)
    this.knocks(deck, next + 1.48)
    next = this.say('whoKnocks', deck, next + 3.3)
    next = this.say('ignoreHim', deck, next + 0.76)
    this.stop = next + 0.63
    this.noise('recStop', deck, this.stop)
    this.knocks(seam, this.stop + 1.37)
  }
  prompt(id: TailorItem): Message | undefined {
    if (this.end < Infinity) return
    if (id === 'peekGap' || id === 'readFrame') {
      if (this.p.ready) return 'newMark'
      if (this.peek < Infinity) return
      return id === 'peekGap' ? 'peekGap' : 'readFrame'
    }
    if (id === 'playTape' && this.tape < Infinity) return
    if (id === 'sew1' || id === 'sew2' || id === 'sew3' || id === 'sew4') return 'seeSew'
    if (id === 'cloth1' || id === 'cloth2') return 'partCloth'
    if (id === 'setPail' && this.water < Infinity) return
    return id
  }
  act(id: TailorItem, t: number): Message | undefined {
    if (!this.prompt(id)) return
    if (id === 'setPail') {
      this.water = t
      this.pose.bucket = 'basin'
      this.noise('pailSet', pan, t + 0.11)
      this.noise('slosh', pan, t + 0.32)
      this.say(
        'putBack',
        [27.127, 3.25, axis - 0.451],
        Math.max(t + 0.56, this.open + takes.shutDoor.duration + 0.27),
      )
    } else if (id === 'cloth1' || id === 'cloth2') {
      const i = id === 'cloth1' ? 0 : 1
      this.hand[i] = t
      this.noise('skirt', [i ? 33.766 : 30.177, 3.3, axis], t)
      return
    } else if (id === 'tuneAM') {
      if (t < this.nextRadio) return
      this.noise('hiss', workProps.radio, t)
      const line = channels[this.station++ % 4]
      this.nextRadio = this.say(line, workProps.radio, t + 0.28) + 0.27
      return
    } else if (id === 'playTape') {
      this.listen(t)
      return
    } else if (id === 'peekGap' || id === 'readFrame') {
      if (this.p.ready) {
        this.end = t
        let next = this.say('notMe', seam, t + 0.587)
        next = this.say('iKnow', this.ear, next + 1.141)
        next = this.say('finishRice', this.ear, next + 1.236)
        this.noise('scrape', seam, next + 0.36)
        this.noise('china', seam, next + 0.842)
        this.loose = next + 1.39
        this.noise('nail', seam, this.loose)
        this.noise('nailDrop', [43.254, 3.43, axis + 0.276], this.loose + 1.337)
        return
      }
      if (id === 'peekGap') {
        if (t < this.stop + 2.57) return this.tape === Infinity ? 'followTape' : undefined
        this.peek = t
        this.noise('ruler', seam, t + 2.12)
        this.busy = this.say('standUp', this.ear, this.say('heels', this.ear, t + 3.286) + 0.71)
        return 'recognise'
      }
    } else if (id === 'checkIron') this.noise('hiss', workProps.iron, t)
    else if (id === 'checkTin') this.noise('click', [41.39, 4.25, -42.76], t)
    else if (id === 'lookCopy' || id === 'checkLedger')
      this.noise('rustle', id === 'lookCopy' ? deck : workProps.ledger, t)
    return clues[id]
  }
  hint(t: number, x: number, y: number, mobile: boolean): Message | undefined {
    if (this.pose.bridge.done) return 'endFit'
    if (this.end < Infinity) return
    if (this.p.ready) return 'markHint'
    if (this.peek < Infinity) return this.writing === Infinity && t > this.busy + 1.07 ? 'byFrame' : undefined
    if (this.stop < Infinity) return t > this.stop + 2.48 ? 'goSlit' : undefined
    if (this.tape < Infinity || t < this.open + 2.144) return
    if (x < 24.254) return 'stepIn'
    if (this.water === Infinity) return 'findPan'
    if (t < this.water + 3.11) return
    if (x < 29.433) return 'toMachines'
    if (t < this.still + 1.087) return x > 33.06 ? 'waitShift' : undefined
    if (x < 35.19) return 'goLoft'
    if (x < 39.54) return y > 4.04 && x < 36.51 ? (mobile ? 'duckTouch' : 'duckLow') : undefined
    return 'followTape'
  }
  private work(t: number, dt: number, x: number) {
    const p = this.p
    if (x > 27.92 && this.kick === Infinity) {
      this.kick = t
      this.noise('pedal', machines[0].treadle, t)
    }
    if (x > 29.36 && this.run === Infinity) {
      this.run = Math.max(t + 0.22, this.kick + 1.375)
      this.still = this.say('workDone', [34.47, 4.359, axis], this.run + 5.984) + 0.12
      this.noise('snip', machines[2].needle, this.still)
    }
    const running = t - this.run,
      stopped = t - this.still
    for (let i = 0; i < 4; i++) {
      const phase = running - [3.93, 2.445, 1.457, 0][i]
      p.speed[i] = ease(phase / 0.71) * (stopped >= 0 ? (i === 3 ? Math.exp(-3.51 * stopped) : 0) : 1)
      p.spin[i] += p.speed[i] * (23.77 + i * 2.032) * dt
      if (i === 0 && phase < 0) p.spin[i] = Math.PI * ease((t - this.kick) / 0.418)
    }
    p.air = ease((running - 2.5) / 2.4) * (1 - ease(stopped / 1.382))
    p.fan = (0.214 + 0.786 * p.air) * (1 - ease(stopped / 2.736))
    p.blade += dt * 8.759 * p.fan
    p.paper = running - 3.51
    ;[30.177, 33.766].forEach((a, i) => {
      const dist = Math.abs(a - x)
      if (dist < 0.661 && t > this.hand[i] + 3.7) {
        this.hand[i] = t
        this.noise('skirt', [a, 3.418, axis], t)
      }
      const part = Math.max(1 - ease((dist - 0.233) / 0.785), 1 - ease((t - this.hand[i] - 2.52) / 1.12))
      p.part[i] += (part - p.part[i]) * (1 - Math.exp(-dt * 9.61))
    })
  }
  private measure(t: number, dt: number, x: number, y: number, z: number) {
    const p = this.p,
      age = t - this.peek
    this.ear[0] = x + 0.341 * Math.sin(this.yaw) + 0.154 * Math.cos(this.yaw)
    this.ear[1] = y + 0.043
    this.ear[2] = z + 0.341 * Math.cos(this.yaw) - 0.154 * Math.sin(this.yaw)
    p.peek = ease(age / 1.33)
    if (age < 0) return
    const low = y < 4.736
    const moving = Math.hypot(x - this.last[0], z - this.last[1]) > 0.264 * dt
    this.last = [x, z]
    p.measure = ease((age - 4.6) / 1.72) * (1 - ease((t - this.writing - 1.93) / 1.47))
    const top = y - 3.42 + 0.123
    const follow = age < 5.84 ? 1.949 : Math.min(1.94, top)
    p.rulerY += ((p.markY || follow) - p.rulerY) * (1 - Math.exp(-dt * 3.175))
    const near = x > 42.595 && Math.abs(z - axis - 0.194) < 0.811
    if (t >= this.busy && this.writing === Infinity) {
      if (low && !this.scolded) {
        this.scolded = true
        this.busy = this.say('naughty', this.ear, t)
      } else if ((moving || !near) && !this.warned) {
        this.warned = true
        this.busy = this.say('holdStill', this.ear, t)
      }
      if (!near || moving || t < this.busy || Math.abs(p.rulerY - top) > 0.021) this.quiet = Infinity
      else if (this.quiet === Infinity) this.quiet = t
      // Give a crouching player a chance to stand, but accept either pose.
      if (t - this.quiet > (low ? 2.413 : 1.424)) {
        this.writing = t
        p.markY = top
        this.noise('pencil', [43.666, y + 0.12, axis + 0.456], t + 0.023)
      }
    }
    p.ink = ease((t - this.writing) / 1.327)
    p.ready = t - this.writing > 2.119
    p.nail = t - this.loose
    const b = this.pose.bridge
    if (p.nail >= 1.42 && x >= 39.72) b.supper = true
  }
  tick(t: number, dt: number, x: number, y: number, z: number, strides: number) {
    if (this.start === Infinity) this.begin(t)
    const b = this.pose.bridge,
      p = this.p
    if (x > 25.129 && this.shut === Infinity) {
      this.shut = t
      b.closed = true
      this.noise('slam', farDoor, t + 0.763)
      this.noise('bolt', farDoor, t + 1.451)
    }
    p.closed = ease((t - this.shut) / 0.797)
    p.leaf =
      (0.161 * ease((t - this.start - 2) / 0.793) + 0.839 * ease((t - this.open) / 1.486)) * (1 - p.closed)
    if (t > this.open + 1.223)
      b.stop = t < this.water + 0.74 ? 26.629 : t < this.still + 0.88 ? 33.382 : 43.407
    this.work(t, dt, x)
    if (strides !== this.step && x > 34.904 && x < 39.445)
      this.noise('overhead', [x + 0.27, 4.946, z + 0.066], t + 0.119)
    this.step = strides
    p.play = t >= this.tape && t < this.stop
    if (p.play) p.reel += dt * 4.83
    this.measure(t, dt, x, y, z)
    this.sound.tailor?.(x, p.speed, p.fan, p.play, p.closed)
    this.effects = this.effects.filter(e => {
      if (e.t > t) return true
      this.sound.domestic(e.id, e.p)
      return false
    })
    const i = this.queue.findIndex(e => e.t <= t)
    if (i >= 0) return this.queue.splice(i, 1)[0]
  }
}
