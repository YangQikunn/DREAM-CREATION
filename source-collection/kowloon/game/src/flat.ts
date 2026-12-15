import { inside, tenement, type XYZ } from './plan'
import type { Message } from './i18n'
import type { LandingPose } from './landing-render'
import type { HouseAudio, Noise, Take } from './residents'
import { takes } from './takes'

export const roomItems = [
  { id: 'rice', position: inside(-0.15, 0.845, -1.765), radius: 0.516, reach: 1.97 },
  { id: 'armchair', position: inside(-1.575, 0.676, -0.686), radius: 0.446, reach: 1.63 },
  { id: 'flatTV', position: inside(1.738, 0.962, -1.988), radius: 0.406, reach: 1.78 },
  { id: 'almanac', position: inside(1.849, 1.686, -3.338), radius: 0.258, reach: 1.59 },
  { id: 'incense', position: inside(0.02, 1.328, -3.235), radius: 0.338, reach: 1.74 },
  { id: 'portrait', position: inside(-0.915, 0.94, -6.23), radius: 0.397, reach: 1.91 },
  { id: 'notches', position: inside(-0.255, 1.34, -4.632), radius: 0.424, reach: 1.626 },
  { id: 'sink', position: inside(1.946, 1.016, -4.255), radius: 0.36, reach: 1.622 },
  { id: 'pail', position: inside(0.285, 0.388, -5.42), radius: 0.448, reach: 1.97 },
  { id: 'backDoor', position: inside(1.05, 1.32, -6.453), radius: 0.487, reach: 1.847 },
] as const
export type RoomItem = (typeof roomItems)[number]['id']
export const isItem = (id: string): id is RoomItem => roomItems.some(s => s.id === id)
const kitchen = inside(1.669, 1.435, -4.718)
const bedroom = inside(-1.43, 1.423, -4.642)
const table = inside(-0.25, 1.17, -2.04)
const bowl = inside(-0.155, 0.84, -1.64)
const back = inside(1.05, 1.08, -6.416)
const smooth = (n: number) => (n <= 0 ? 0 : n >= 1 ? 1 : n * n * (3 - 2 * n))
type Cue = { id: Take | 'clock'; p: XYZ; at: number }
// The kitchen and bedroom are connected through the parlour, never through
// the dividing wall. Block interactions on the other side of either wall.
export function canReach(x: number, z: number, spot: (typeof roomItems)[number]) {
  if (x < 1.267) return false
  const [a, , b] = spot.position
  const threshold = 4.776
  if (x > threshold && a > threshold && z < -42.07 !== b < -42.07) return false
  if (x > threshold !== a > threshold) {
    const u = z + ((b - z) * (threshold - x)) / (a - x) + 41.97
    if (Math.abs(u + 1) > 0.49 && Math.abs(u - 1.05) > 0.49) return false
  }
  return true
}
export class Supper {
  private queue: Cue[] = []
  private pending: { effect: Noise; p: XYZ; at: number }[] = []
  private played = new Set<Take | 'clock'>()
  private next = 0
  private started = Infinity
  private seated = Infinity
  private rockAt = -100
  private nextDish = Infinity
  private asked = Infinity
  private end = Infinity
  private oldSteps = 0
  private soothed = false
  photoRead = false
  mealSeen = false
  constructor(
    private pose: LandingPose,
    private sound: HouseAudio,
  ) {}
  get open() {
    return this.pose.door > 0.956
  }
  get finished() {
    return this.pose.back > 0.99
  }
  get carried() {
    return this.pose.bucket === 'carried'
  }
  get active() {
    return Number.isFinite(this.started)
  }
  get hasLines() {
    return !!this.queue.length
  }
  private say(id: Take | 'clock', p: XYZ, at: number) {
    if (id !== 'clock' && this.played.has(id)) return
    this.played.add(id)
    this.queue.push({ id, p, at })
  }
  private noise(effect: Noise, p: XYZ, at: number) {
    this.pending.push({ effect, p, at })
  }
  kitchen(t: number) {
    this.started = t - 25
    this.seated = t - 18
    this.photoRead = this.mealSeen = true
    this.pose.door = 1
    this.pose.bucket = 'carried'
  }
  begin(t: number) {
    if (this.active) return
    this.started = t
    this.noise('lock', tenement.old, t + 0.72)
    this.noise('creak', tenement.old, t + 1.168)
    this.noise('chain', tenement.old, t + 2.017)
    this.say('invite', tenement.old, t + 2.03)
  }
  private noticeMeal(t: number) {
    if (this.mealSeen) return
    this.mealSeen = true
    this.rockAt = t + 0.452
    this.noise('china', bowl, t + 0.19)
    this.say('friend', bedroom, t + 1.121)
  }
  readPhoto(t: number) {
    if (this.photoRead) return
    this.photoRead = true
    this.noticeMeal(t)
    this.say('son', kitchen, t + 0.364)
    this.say('water', table, t + 3.381)
  }
  prompt(id: RoomItem): Message | undefined {
    if (id === 'flatTV') return this.pose.tv ? 'flatTV' : 'switchTV'
    if (id === 'backDoor')
      return this.finished
        ? this.pose.bridge.chain > 0
          ? undefined
          : 'chain'
        : this.carried
          ? 'leavePail'
          : this.pose.bucket === 'placed'
            ? undefined
            : 'backDoor'
    if (id === 'pail') {
      if (this.pose.bucket !== 'floor') return
      return this.photoRead ? 'takePail' : 'pail'
    }
    return id
  }
  act(id: RoomItem, t: number): Message | undefined {
    const p = roomItems.find(s => s.id === id)!.position
    switch (id) {
      case 'rice':
        this.noticeMeal(t)
        this.sound.domestic('china', p)
        return 'threeBowls'
      case 'armchair':
        this.rockAt = t
        this.sound.domestic('creak', p)
        return 'chairText'
      case 'flatTV':
        this.pose.tv = !this.pose.tv
        this.sound.domestic('click', p)
        if (this.pose.tv) this.say('clock', p, t + 0.423)
        else this.queue = this.queue.filter(r => r.id !== 'clock')
        return
      case 'almanac':
        return 'dateText'
      case 'incense':
        return 'altarText'
      case 'notches':
        return 'marksText'
      case 'sink':
        this.sound.domestic('drop', p)
        return 'basinText'
      case 'pail':
        if (!this.photoRead) return 'lookPhoto'
        if (this.pose.bucket !== 'floor') return
        this.pose.bucket = 'carried'
        this.sound.domestic('slosh', p)
        return 'goBack'
      case 'backDoor':
        if (this.end !== Infinity) return 'endRoom'
        if (!this.carried) return this.photoRead ? 'getWater' : 'lookPhoto'
        this.pose.bucket = 'placed'
        this.sound.domestic('slosh', p)
        this.sound.domestic('lock', p)
        this.say('backWay', table, t + 0.624)
        return
    }
  }
  hint(t: number, x: number, z: number): Message | undefined {
    if (!this.open || this.hasLines) return
    if (this.finished) return
    if (x < 1.2 && z < -34 && this.seated === Infinity && t > this.started + 6.3) return 'find204'
    if (x < 1.2 || this.pose.bucket === 'placed') return
    if (this.carried) return 'goBack'
    if (t > this.asked + 4.36) return 'getWater'
    if (!this.photoRead && t > this.seated + 11) return 'lookPhoto'
  }
  tick(t: number, x: number, z: number, steps: number, available: boolean) {
    if (!this.active) return
    const age = t - this.started,
      p = this.pose
    p.door = smooth((age - 1.064) / 2.878)
    if (x > 1.31 && this.open) {
      if (!Number.isFinite(this.seated)) {
        this.seated = t
        this.nextDish = t + 3.27
        this.say('comeSit', kitchen, t + 0.09)
        this.say('eat', table, t + 3.796)
      }
      if (t > this.seated + 8.55 && !this.photoRead) this.noticeMeal(t)
      if (t > this.nextDish) {
        if (this.end === Infinity) this.sound.domestic('china', x > 4.775 ? kitchen : bedroom)
        this.nextDish = t + 13.453
      }
      if (this.carried && steps !== this.oldSteps && steps % 2 === 0)
        this.sound.domestic('slosh', [x, 2.644, z])
      this.oldSteps = steps
    }
    const shake = Math.max(0, t - this.rockAt)
    p.rock = 0.06 * Math.sin(shake * 3.85) * Math.exp(-shake * 0.31)
    p.back = smooth((t - this.end) / 1.527)
    if (this.finished && !this.soothed) {
      this.soothed = true
      this.rockAt = t
      for (const a of [0, 0.35, 1.13]) this.noise('knuckle', back, t + a)
      this.noise('china', bowl, t + 2.3)
      this.say('saveMeal', table, t + 2.912)
    }
    this.pending = this.pending.filter(e => {
      if (t < e.at) return true
      this.sound.domestic(e.effect, e.p)
      return false
    })
    const cue = this.queue[0]
    if (!available || !cue || t < cue.at || t < this.next || z > -34 || (x < 1.18 && cue.id !== 'invite'))
      return
    this.queue.shift()
    const span = cue.id === 'clock' ? 3.92 : takes[cue.id].duration
    this.next = t + span + 0.586
    if (cue.id === 'water') this.asked = t
    if (cue.id === 'backWay') {
      this.end = t + span + 0.295
      this.noise('creak', back, this.end)
      this.noise('chain', back, this.end + 0.493)
    }
    return cue
  }
}
