import { clips } from './episode'
import { Dinner } from './dinner'
import { Tailor, speakerFor } from './tailor'
import { Passage } from './crossing'
import { Supper } from './flat'
import { breakers, strideTime } from './hall-lights'
import { takes } from './takes'
import type { LandingPose } from './landing-render'
import type { Message } from './i18n'
import { tenement as at, type XYZ } from './plan'
export type Take = keyof typeof takes
export type Anecdote = Take | 'clock' | 'rain' | 'mist'
export type Noise =
  | 'buzz'
  | 'bolt'
  | 'pailSet'
  | 'pedal'
  | 'snip'
  | 'skirt'
  | 'overhead'
  | 'recPlay'
  | 'recStop'
  | 'pencil'
  | 'ruler'
  | 'nail'
  | 'nailDrop'
  | 'timber'
  | 'rustle'
  | 'rattle'
  | 'sigh'
  | 'splash'
  | 'slam'
  | 'scrape'
  | 'trickle'
  | 'chain'
  | 'pipe'
  | 'bell'
  | 'step'
  | 'wetStep'
  | 'lock'
  | 'fan'
  | 'click'
  | 'tiles'
  | 'china'
  | 'drop'
  | 'slosh'
  | 'knuckle'
  | 'breaker'
  | 'hiss'
  | 'creak'
export type HouseAudio = {
  neighbour(id: Anecdote, p: XYZ, story: boolean): void
  court?(x: number, flight: number, open: number, ending: number): void
  tailor?(x: number, speeds: number[], fan: number, tape: boolean, closed: number): void
  hush(): void
  domestic(effect: Noise, p: XYZ): void
  acoustics(gain: number, cutoff: number, fan: boolean, leak: number, veil: number): void
}
function room(x: number, y: number, z: number, shy: number, ...lines: Take[]) {
  return { p: [x, y, -z] as XYZ, shy, lines }
}
export const homes = [
  room(1.34, 1.43, 1.028, 0.22, 'whereKeys', 'anotherPair', 'smoke', 'bill'),
  room(-1.73, 2.82, 1.183, 0.09, 'steam', 'dinner', 'looseChange', 'soup', 'rice'),
  room(
    1.385,
    1.53,
    3.038,
    0.44,
    'laughLittle',
    'fan',
    'stopDragging',
    'homework',
    'finished',
    'testPaper',
    'newspaper',
  ),
  room(-2.1, 1.69, 4.15, 0.16, 'looseChange', 'phone', 'shutIt', 'soy', 'race'),
  room(-1.34, 1.48, 7.804, 0.59, 'laughLow', 'phone', 'openGate', 'lift', 'bill'),
  room(1.36, 1.58, 7.716, 0.29, 'dinner', 'whereKeys', 'shutIt', 'soup', 'soy'),
  room(-1.04, 1.4, 11.537, 0.59, 'laughHigh', 'stopDragging', 'anotherPair', 'drip', 'newspaper'),
  room(1.271, 1.46, 11.24, 0.13, 'mahjong', 'stopTiles', 'tomorrow', 'hush', 'laughLow', 'race', 'smoke'),
  room(-2.076, 1.4, 12.98, 0.38, 'looseChange', 'laughLow', 'washing', 'rice', 'bill'),
  room(3.09, 1.634, 14.103, 0.32, 'steam', 'shutIt', 'washing', 'soup', 'rice'),
  room(-3.566, 1.46, 16.111, 0.35, 'laughLittle', 'phone', 'homework', 'finished', 'testPaper', 'newspaper'),
  room(-3.573, 1.592, 17.75, 0.52, 'countSteps', 'whereKeys', 'laughHigh', 'lift', 'bill'),
  room(-3.573, 1.562, 20.523, 0.34, 'fan', 'phone', 'stopTiles', 'race', 'smoke'),
  room(-0.453, 1.841, 19.78, 0.51, 'dinner', 'stopDragging', 'laughLow', 'soy', 'soup'),
  room(-2.241, 1.54, 22.14, 0.28, 'openGate', 'anotherPair', 'countSteps', 'drip', 'homework'),
  room(-1.059, 1.426, 23.214, 0.28, 'fan', 'dinner', 'laughLittle', 'bill', 'newspaper'),
  room(-1.066, 1.63, 24.8, 0.43, 'anotherPair', 'stopDragging', 'openGate', 'drip', 'lift'),
  room(1.286, 1.83, 23.68, 0.1, 'stopTiles', 'mahjong', 'looseChange', 'race', 'smoke'),
  room(-2.53, 1.36, 28.84, 0.24, 'shutIt', 'steam', 'laughHigh', 'rice', 'soy'),
  room(2.51, 1.598, 28.78, 0.62, 'laughLow', 'washing', 'stopDragging', 'soup', 'newspaper'),
  room(-2.47, 3.61, 28.826, 0.21, 'mahjong', 'stopTiles', 'tomorrow', 'hush', 'whereKeys', 'race', 'bill'),
  room(2.43, 3.58, 28.821, 0.48, 'washing', 'laughLittle', 'fan', 'homework', 'drip'),
  room(-0.314, 3.381, 33.85, 0.56, 'countSteps', 'openGate', 'laughLow', 'lift', 'smoke'),
  room(-1.194, 3.491, 36.48, 0.25, 'anotherPair', 'looseChange', 'shutIt', 'rice', 'lift'),
  room(1.158, 3.513, 36.22, 0.41, 'steam', 'dinner', 'washing', 'soup', 'soy'),
  room(
    1.221,
    3.425,
    37.9,
    0.5,
    'fan',
    'laughLittle',
    'phone',
    'homework',
    'finished',
    'testPaper',
    'newspaper',
  ),
  room(-1.174, 3.447, 40.72, 0.48, 'anotherPair', 'laughHigh', 'bill', 'drip'),
  room(1.213, 3.41, 41.97, 0.22, 'whereKeys', 'countSteps', 'laughLittle', 'rice', 'smoke'),
  room(-1.18, 3.5, 44.27, 0.56, 'washing', 'openGate', 'stopDragging', 'homework', 'lift'),
  room(
    1.235,
    3.472,
    45.53,
    0.25,
    'mahjong',
    'stopTiles',
    'tomorrow',
    'hush',
    'laughLow',
    'race',
    'newspaper',
  ),
]
// The old wrong-door complaint now only plays after a real knock.
export const doorReplies = [
  'knockHell',
  'knockGetLost',
  'knockSleep',
  'knockBaby',
  'knockMad',
  'knockGo',
  'wrongFlat',
] as const satisfies readonly Take[]
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const ease = (x: number) => {
  const v = clamp(x)
  return v * v * (3 - 2 * v)
}
const duration = (id: Anecdote) =>
  id === 'clock' || id === 'rain' || id === 'mist' ? clips[id].duration : takes[id].duration
const kind = (id: Anecdote) => (id === 'clock' || id === 'rain' || id === 'mist' ? 'tv' : takes[id].kind)
type Line = { id: Anecdote; p: XYZ; start: number; end: number; story: boolean; shy: boolean; level: number }
type Event = { at: number; effect: Noise; p: XYZ }
export function acousticPath(p: XYZ, x: number, y: number, z: number, opened: number) {
  const distance = Math.hypot(p[0] - x, p[1] - y, p[2] - z)
  let cover = 0
  if (p[2] < -33.65 !== z < -33.65) cover += 1 - 0.76 * opened
  // Intersect the sound path with the long wall shared by the shop and the side lane.
  // Fade around each corner to keep a walk past a window continuous.
  if ((x + 1.146) * (p[0] + 1.146) < 0) {
    const cross = z + ((-1.146 - x) / (p[0] - x)) * (p[2] - z)
    cover += 0.88 * ease((-15.39 - cross) / 0.55) * ease((cross + 20.1) / 0.55)
  }
  if (Math.abs(p[1] - y) > 1.62) cover += 0.41
  return {
    distance,
    level: (1 - ease((distance - 2.25) / 4.46)) * Math.exp(-1.5 * cover),
    cutoff: Math.max(490, 3920 / (1 + 0.083 * distance * distance + 2.88 * cover)),
  }
}

// One voice in focus at a time. Each household has its own cooldown, vocabulary
// and chance of hearing someone at the door. Clocks use gameplay time only.
export class Residents {
  private later = homes.map(() => 0)
  private recent: Take[] = []
  private lastHome = -1
  private nextLaugh = 0
  private lastLaugh?: Anecdote
  private lastComplaint: Take[] = []
  private doorstep?: { p: XYZ; id: Take; at: number }
  private answerAfter = new Map<number, number>()
  private nextComplaint = 0
  private next = -1
  private exchange?: { at: number; p: XYZ; lines: Take[] }
  private line?: Line
  private note?: { id: Message; until: number }
  private events: Event[] = []
  private spoken: Anecdote[] = []
  private speakAt = 0
  private unlock = Infinity
  private entered = false
  private warned = false
  private call = false
  private wait = false
  private lastKnock = 0
  private final = Infinity
  private heard = false
  private powerAt = Infinity
  readonly dinner: Dinner
  pitch = 0
  readonly tailor: Tailor
  readonly crossing: Passage
  readonly flat: Supper
  private after = 0
  private previousStride = 0
  private delayed = Infinity
  private foot: XYZ = [0, 0, 0]
  private speed = 1
  private piped: number[] = []
  private changed = false
  private pulled = false
  private quietUntil = 0
  private oldAt = -100
  private lastStep = 0
  private subTread = false
  constructor(
    readonly pose: LandingPose,
    private sound: HouseAudio,
    private random = Math.random,
  ) {
    this.dinner = new Dinner(pose, sound)
    this.tailor = new Tailor(pose, sound)
    this.flat = new Supper(pose, sound)
    this.crossing = new Passage(pose, sound, random)
  }
  // The shortcut opens the existing landing, including the way back out.
  start207(t: number) {
    this.unlock = t - 12
    this.entered = this.call = this.warned = true
    this.pose.gate = 1
    this.quietUntil = t + 4
  }
  start204(t: number) {
    this.start207(t)
    this.wait = this.heard = true
    this.flat.kitchen(t)
  }
  get opening() {
    return this.unlock < Infinity
  }
  get passable() {
    return this.pose.gate > 0.96
  }
  get answered() {
    return this.wait
  }
  get caption() {
    if (this.line && this.line.level > 0.21) {
      const { id } = this.line,
        k = kind(id)
      const speaker: Message =
        id === 'otherMing'
          ? 'woodVoice'
          : id === 'excuse' || id === 'closer' || id === 'grateful'
            ? 'stranger'
            : k === 'tv'
              ? 'roomTv'
              : id === 'mimic'
                ? 'follower'
                : k === 'story'
                  ? 'oldLady'
                  : 'neighbour'
      return { id, speaker: speakerFor(id) ?? speaker }
    }
    if (this.note) return { id: this.note.id, speaker: undefined }
  }
  private out(id: Anecdote, p: XYZ, t: number, story: boolean, shy = false) {
    this.stop()
    this.line = { id, p, start: t, end: t + duration(id), story, shy, level: 1 }
    if (kind(id) === 'laugh') {
      this.nextLaugh = this.line.end + 60
      this.lastLaugh = id
    }
    this.sound.neighbour(id, p, story)
    this.next = this.line.end + 2.24 + this.random() * 3.31
    if (id === 'mahjong') this.effect(t + 0.415, 'tiles', p)
    if (id === 'steam' || id === 'dinner') this.effect(t + 0.363, 'hiss', p)
  }
  private stop() {
    if (this.line) this.sound.hush()
    this.line = undefined
  }
  private effect(t: number, effect: Noise, p: XYZ) {
    this.events.push({ at: t, effect, p })
  }
  private hush(t: number, span: number) {
    this.exchange = undefined
    this.doorstep = undefined
    if (!this.line?.story) this.stop()
    this.quietUntil = Math.max(t + span, this.quietUntil)
  }
  knock(t: number) {
    if (this.opening) return
    this.unlock = t + 2.72
    this.hush(t, 5.07)
    this.effect(t + 2.53, 'lock', at.entry)
    this.effect(t + 2.86, 'creak', at.entry)
    this.effect(t + 3.12, 'chain', at.entry)
  }
  door(p: XYZ, t: number) {
    if (this.wait || this.spoken.length || this.line?.story) return
    if (Math.abs(p[2] - at.old[2]) < 0.05) {
      this.hush(t, 4.46)
      this.call = true
      this.spoken.push('oldWait')
      this.speakAt = t + 1.384
      return
    }
    // A volley of knocks is one interruption. Never restart an answer already in progress.
    if (this.doorstep || t < this.nextComplaint || t < (this.answerAfter.get(p[2]) ?? 0)) return
    this.hush(t, 3.6)
    this.answerAfter.set(p[2], t + 3.6)
    if (this.random() >= 0.38) return
    const pool = doorReplies.filter(id => !this.lastComplaint.includes(id))
    const id = pool[Math.floor(this.random() * pool.length)]
    this.doorstep = { id, p, at: t + 0.62 + this.random() * 1.14 }
    this.answerAfter.set(p[2], t + 14)
    this.nextComplaint = t + 5.5
  }
  private reply = at.old
  private react(id: Anecdote, t: number, delay: number, source: XYZ) {
    if (this.spoken.length || this.line?.story || this.wait) return
    this.reply = source
    this.speakAt = t + delay
    this.spoken.push(id)
  }
  touch(id: 'bell' | 'fan' | 'upTv' | 'pipe' | 'tv' | 'cord', t: number, depth: number, channel: number) {
    if (this.wait && (this.pose.restore < 1 || !this.heard || this.flat.hasLines)) return
    if (id === 'pipe') {
      if (depth < 30) {
        if (this.piped.length && t - this.piped[this.piped.length - 1] > 2.5) this.piped = []
        this.piped.push(t)
        if (this.piped.length > 7) this.piped.shift()
      } else {
        this.sound.domestic('pipe', at.pipe)
        this.effect(t + 0.86, 'pipe', [-1.07, 4.3, -38.222])
      }
    } else if (id === 'fan') {
      this.pose.fanOn = !this.pose.fanOn
      this.sound.domestic('fan', at.fan)
      if (!this.pose.fanOn) this.react('fan', t, 1.043, [1.17, 3.457, -39.66])
    } else if (id === 'bell') {
      this.sound.domestic('bell', at.bike)
      this.effect(t + 1.35, 'bell', [-0.557, 2.462, -45.78])
      // The far bell still answers every ring. A nearby giggle is much rarer.
      if (t >= this.nextLaugh && this.lastLaugh !== 'laughLittle' && this.random() < 0.22)
        this.react('laughLittle', t, 1.786, [1.098, 3.492, -37.872])
    } else if (id === 'tv') this.changed = true
    else if (id === 'upTv') {
      if (this.line && kind(this.line.id) === 'tv') this.stop()
      if (this.spoken.length && kind(this.spoken[0]) === 'tv') this.spoken = []
      this.sound.domestic('click', at.tv)
      if (channel === 1) this.react('clock', t, 0.28, at.tv)
    } else this.pulled = true
  }
  silence(t: number) {
    this.hush(t, 4.26)
  }
  complain(t: number) {
    this.react('knockSleep', t, 0.1, [-1.05, 3.36, -37.9])
  }
  knockLast(t: number) {
    if (this.wait) return
    this.wait = true
    this.lastKnock = t
    this.hush(t, 25)
    this.spoken = this.spoken.filter(s => kind(s) === 'story' && s !== 'oldWait')
    if (this.line?.id === 'oldWait') {
      this.approach(this.line.end)
      return
    }
    this.spoken.push('oldWait')
    this.speakAt = Math.max(this.speakAt, t + 1.246)
  }
  private approach(after: number) {
    this.final = Math.max(after + 0.802, this.lastKnock + 4.5)
    this.effect(this.final + 6.72, 'sigh', [-0.237, 3.49, -46.61])
    for (const [i, d] of breakers) this.effect(this.final + i * strideTime, 'breaker', [0, 4.31, -d])
    for (let i = 0; i < 22; i++)
      this.effect(this.final + i * strideTime, 'wetStep', [
        (i % 2 ? 1 : -1) * 0.109,
        2.032,
        -34.276 - 0.576 * i,
      ])
  }
  private ambient(t: number, x: number, y: number, z: number, main: boolean) {
    let best = -1,
      weight = 0
    for (let i = 0; i < homes.length; i++) {
      if (t < this.later[i]) continue
      const path = acousticPath(homes[i].p, x, y, z, this.pose.gate)
      if (path.distance > 4.481 || path.level < 0.35) continue
      const score =
        (((0.57 + this.random()) * path.level) / (0.711 + path.distance)) * (i === this.lastHome ? 0.08 : 1)
      if (score > weight) {
        weight = score
        best = i
      }
    }
    if (best < 0) {
      this.next = t + 0.466
      return
    }
    const home = homes[best]
    // Give speech the default slot. Under the shop TV, only use the quieter mutters.
    const spoken = home.lines.filter(
      id => kind(id) !== 'laugh' && !['testPaper', 'finished', 'tomorrow', 'hush'].includes(id),
    )
    const soft = main ? spoken.filter(id => kind(id) === 'mutter') : spoken
    const pool = soft.length ? soft : spoken
    let options = pool.filter(id => !this.recent.includes(id))
    if (!options.length) {
      // All the room's lines have played recently. Reuse its oldest one.
      options = [this.recent.find(id => pool.includes(id))!]
    }
    const laugh =
      !main && t >= this.nextLaugh
        ? home.lines.find(id => kind(id) === 'laugh' && id !== this.lastLaugh)
        : undefined
    const id = laugh && this.random() < 0.16 ? laugh : options[Math.floor(this.random() * options.length)]
    this.recent = this.recent.filter(s => s !== id)
    this.recent.push(id)
    if (this.recent.length > 9) this.recent.shift()
    this.lastHome = best
    this.later[best] = t + 13 + this.random() * 13
    const replies: Take[] =
      id === 'homework'
        ? ['finished', 'testPaper']
        : id === 'stopTiles'
          ? ['rentReply', 'tomorrow', 'hush']
          : []
    this.out(id, home.p, t, false, replies.length > 0 || this.random() < home.shy)
    if (replies.length) this.exchange = { at: t + duration(id) + 0.35, p: home.p, lines: replies }
  }
  tick(
    t: number,
    dt: number,
    x: number,
    y: number,
    z: number,
    strides: number,
    main: boolean,
    running: boolean,
    channel: number,
  ) {
    const d = -z,
      p = this.pose
    if (this.next < 0) {
      this.next = t + 2.173
      this.nextLaugh = t + 10
    }
    if (this.note && this.note.until < t) this.note = undefined
    if (this.line && t > this.line.end) this.stop()
    const exchange = this.exchange
    if (exchange) {
      const path = acousticPath(exchange.p, x, y, z, p.gate)
      if (
        main ||
        this.spoken.length ||
        this.line?.story ||
        path.distance < 1.013 ||
        path.distance > 4.6 ||
        t < this.quietUntil
      )
        this.exchange = undefined
      else if (t >= exchange.at && !this.line) {
        const reply = exchange.lines.shift()!
        this.out(reply, exchange.p, t, false, true)
        exchange.at = t + duration(reply) + 0.4
        if (!exchange.lines.length) this.exchange = undefined
      }
    }
    const gateAge = t - this.unlock
    if (gateAge > 0 && !p.gate) this.note = { id: 'unlocked', until: t + 1.31 }
    p.gate = ease(gateAge / 1.85)
    if (this.opening && d > 34.321 && !this.entered) {
      this.entered = true
      if (running && !this.warned) {
        this.warned = true
        this.react('oldSkip', t, 0.32, at.old)
      }
      for (const stamp of this.piped)
        this.effect(t + 1.157 + stamp - this.piped[0], 'pipe', [-0.967, 4.31, -36.859])
    }
    if (d > 38.941 && !this.call) {
      this.call = true
      this.hush(t, 10)
      this.spoken.push('oldAsk', 'oldTwo')
      this.speakAt = Math.max(this.speakAt, t + 0.242)
    }
    if (this.changed && d > 41.25 && !this.wait && this.call) {
      this.changed = false
      if (channel === 1) this.spoken.push('rain')
      else if (channel === 2) this.effect(t + 0.28, 'hiss', at.tv)
    }
    if (!this.line?.story && this.spoken.length && t >= this.speakAt && !main) {
      const id = this.spoken.shift()!
      const pos = kind(id) === 'tv' ? at.tv : kind(id) === 'story' ? at.old : this.reply
      this.out(id, pos, t, true)
      this.speakAt = t + duration(id) + 0.831
      if (kind(id) === 'story') this.oldAt = t
      if (id === 'oldTwo') this.after = t + 0.412
      if (id === 'oldWait' && this.wait) this.approach(t + duration(id))
    }
    if (this.previousStride !== strides) {
      this.previousStride = strides
      if (this.after && t > this.after && d > 34.48 && !this.wait) {
        this.delayed = t + 0.29
        this.foot = [x + (strides % 2 ? 0.19 : -0.18), 2.091, z + 0.927]
        this.lastStep = t
      }
    }
    if (t > this.delayed) {
      this.delayed = Infinity
      this.sound.domestic('step', this.foot)
    }
    if (
      this.lastStep &&
      !this.subTread &&
      !this.wait &&
      t - this.lastStep > 0.677 &&
      d > 35.3 &&
      !this.line?.story
    ) {
      this.subTread = true
      this.sound.domestic('step', this.foot)
      this.note = { id: 'tread', until: t + 1.72 }
    }
    // After retreating down the stairs the approach stays in the corridor.
    p.arrival = Math.max(-100, t - this.final)
    if (p.arrival > 0 && p.arrival < 4) this.note = { id: 'climbing', until: this.final + 4 }
    if (p.arrival > 0) p.restore = ease((t - this.powerAt) / 0.327)
    if (p.arrival > 6.97 && !this.heard) {
      this.heard = true
      this.sound.domestic('lock', at.end)
      if (d > 33.52) this.out('mimic', [x - 0.264, y - 0.016, z - 0.218], t, true)
      this.powerAt = t + (d > 33.52 ? duration('mimic') : 0) + 0.083
      this.effect(this.powerAt, 'breaker', at.entry)
      this.effect(this.powerAt + 0.042, 'breaker', at.end)
    }
    if (t >= this.powerAt && !this.flat.active && d > 34.5) this.flat.begin(t)
    const spoken = this.flat.tick(t, x, z, strides, !main && !this.line && !this.spoken.length)
    if (spoken) {
      this.out(spoken.id, spoken.p, t, true)
      if (spoken.id === 'saveMeal') this.crossing.begin(t + duration(spoken.id) + 2.71)
    }
    const court = this.crossing.tick(t, x, z, !this.line && !main)
    if (court) this.out(court.id, court.p, t, court.story)
    if (this.crossing.quiet && this.line && kind(this.line.id) === 'court') this.stop()
    if (p.bridge.next) {
      const cue = p.bridge.supper
        ? this.dinner.tick(t, dt, x, y, z, this.tailor.yaw, this.pitch)
        : this.tailor.tick(t, dt, x, y, z, strides)
      if (cue) this.out(cue.id, cue.p, t, 'story' in cue ? !!cue.story : true, 'story' in cue && !cue.story)
    }
    this.sound.court?.(x, p.bridge.flight, p.bridge.open, Math.max(p.sewing.closed, p.bridge.fade))
    this.speed += ((p.fanOn ? 1 : 0) - this.speed) * (1 - Math.exp(-dt * (p.fanOn ? 2.5 : 1.31)))
    p.rotation += dt * this.speed * (12.11 + 0.34 * Math.sin(t * 3.77))
    p.wet += ((!running && this.entered ? 1 : 0) - p.wet) * (1 - Math.exp(-dt * 0.447))
    p.red = this.pulled ? ease((d - 35.312) / 2.742) : 0
    const age = t - this.oldAt
    p.visitor = -1.336 + 1.364 * ease((age + 0.33) / 1.33) - 1.576 * ease((age - 2.887) / 1.441)
    // Replies come from the actual door and fade like any other resident.
    // Do not leave a delayed reply queued behind a scene or after the player has left.
    const reply = this.doorstep
    if (reply && t >= reply.at) {
      this.doorstep = undefined
      if (!main && !this.spoken.length && !this.line && acousticPath(reply.p, x, y, z, p.gate).level > 0.2) {
        this.out(reply.id, reply.p, t, false)
        this.lastComplaint = [reply.id, ...this.lastComplaint.slice(0, 2)]
      }
    }
    if (
      (!this.wait || d < 31.5) &&
      t > this.quietUntil &&
      !this.line &&
      !this.spoken.length &&
      t > this.next &&
      !this.note
    ) {
      if (!main || (d < 8.5 && d > 3.51)) this.ambient(t, x, y, z, main)
    }
    const a = this.line
    let gain = 0,
      cut = 4500
    if (a) {
      const path = acousticPath(a.p, x, y, z, p.gate)
      if (kind(a.id) === 'court') {
        const covered = 1 - ease((x - 6.3) / 1.84)
        path.level = (0.97 - 0.52 * ease((path.distance - 2) / 11)) * (1 - 0.65 * covered)
        path.cutoff = 4700 / (1 + 0.043 * path.distance * path.distance + covered * 4.6)
      }
      const near = path.distance < 1.013 && a.shy && t - a.start > 0.326
      if (!a.story && (near || path.level < 0.075 || (main && d > 8.45))) {
        this.hush(t, 1.433)
      } else {
        a.level = (a.story ? 1 : path.level) * (main ? 0.43 : 1)
        cut = a.id === 'mimic' ? 9400 : a.story ? 3900 : path.cutoff
        gain =
          a.level *
          (a.story
            ? 1.07
            : kind(a.id) === 'knock'
              ? 1.04
              : kind(a.id) === 'rage'
                ? 0.938
                : kind(a.id) === 'laugh'
                  ? 0.693
                  : 0.788)
      }
    }
    if (this.events.length)
      this.events = this.events.filter(e => {
        if (e.at > t) return true
        this.sound.domestic(e.effect, e.p)
        return false
      })
    const veil = this.wait
      ? Math.max(
          ease((p.arrival + 3.64) / 2.45) * (1 - ease((t - this.powerAt) / 1.341)),
          ease((x - 0.88) / 1.69),
        )
      : 0
    this.sound.acoustics(gain, cut, p.fanOn, p.wet, veil)
  }
}
