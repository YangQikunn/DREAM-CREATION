import { wing, tenement } from './plan'
import { machines, workProps } from './machine-plan'
import { takes } from './takes'
import type { Take, Anecdote, Noise } from './residents'
import { clips, type Voice, type Effect } from './episode'
import { loadAsset, pool } from './assets'
import type { PerspectiveCamera } from 'three'
import { Vector3 } from 'three'
type Pos = [number, number, number]
type Track = { gain: GainNode; panner: PannerNode; filter: BiquadFilterNode }
type CourtSound = {
  runoff: Track
  awning: Track
  cooler: Track
  jet: Track
  turbines: OscillatorNode[]
  nextDrop: number
}
type WorkshopSound = {
  heads: { voice: Track; drive: AudioBufferSourceNode; motor: OscillatorNode }[]
  fan: Track
  hub: OscillatorNode
  tape: Track
}
const tvPosition: Pos = [-0.98, 1.16, -5.04]
const pipe: Pos = [-0.95, 1.03, -6.37]
const gap = (a: number, b: number) => a + Math.random() * (b - a)
const unit = (x: number) => Math.min(1, Math.max(0, x))
const forward = new Vector3(),
  up = new Vector3()

// Continuous beds, short transients and the reflection tail are synthesized locally.
// The Cantonese takes are shared by every text locale. Loading requires only
// same-origin assets, and the offline build embeds identical MP3 buffers.
export class Soundscape {
  ctx?: AudioContext
  private main!: GainNode
  private indoors!: GainNode
  private airwell?: CourtSound
  private courtPlaying = false
  private workshop?: WorkshopSound
  private workshopPlaying = false
  private sealed = 0
  private roomVoice!: Track
  private upperFan!: Track
  private upstairsWater!: Track
  private hallNoise!: Track
  private diningTV!: Track
  private kitchenBed!: Track
  private ceilingFan!: Track
  private stairBed!: GainNode
  private tenants: Partial<Record<Take, AudioBuffer>> = {}
  private tenantReady?: Promise<void>
  private nearby?: AudioBufferSourceNode
  private heldLine?: { id: Anecdote; at: number }
  private filtered = 0
  private motorOn = true
  private veil = 0
  private echo!: ConvolverNode
  private white!: AudioBuffer
  private tv!: Track
  private tvNoise!: Track
  private airline!: Track
  private motor!: OscillatorNode
  private turbine!: OscillatorNode
  private sources: Track[] = []
  private channel = 1
  private muted = false
  private volume = 0.71
  private dripTime = 0
  private clatter = 0
  private rattle = 0
  private talk?: AudioBufferSourceNode
  private active = false
  private water!: Track
  private wheel!: Track
  private radio!: Track
  private voice!: Track
  private handle!: Track
  private noiseAt = 0
  private sounds: Partial<Record<Voice, AudioBuffer>> = {}
  private current?: Voice
  private serial = 0
  private pending: Partial<Record<Voice, Promise<void>>> = {}
  private nextTick = 0
  private lastFlicker = 0
  private nextFoot = 0
  private stepIndex = 0
  private replyAt = 0
  private taps = 0
  private previousTaps = 0
  setVolume(vol: number, mute: boolean) {
    this.volume = vol
    this.muted = mute
    if (this.ctx) this.main.gain.setTargetAtTime(mute || !this.active ? 0 : vol, this.ctx.currentTime, 0.045)
  }
  reset() {
    this.pause()
    this.quiet()
    this.hush()
    this.nextFoot = 0
    this.filtered = 0
    this.veil = 0
    this.channel = 1
    this.noiseAt = this.nextTick = this.lastFlicker = this.rattle = this.clatter = this.dripTime = 0
    this.previousTaps = this.taps = this.stepIndex = 0
    if (this.ctx) {
      this.leaveWorkshop()
      this.leaveCourt()
      this.tvNoise.gain.gain.setTargetAtTime(0.016, this.ctx.currentTime, 0.035)
      this.tv.gain.gain.setTargetAtTime(0.68, this.ctx.currentTime, 0.035)
    }
  }
  resume() {
    if (!this.ctx) {
      if (!window.AudioContext) return
      const c = (this.ctx = new AudioContext())
      this.main = c.createGain()
      this.main.gain.value = 0
      const limiter = c.createDynamicsCompressor()
      limiter.threshold.value = -11
      limiter.knee.value = 12
      limiter.ratio.value = 5
      this.main.connect(limiter).connect(c.destination)
      this.echo = c.createConvolver()
      const impulse = c.createBuffer(2, Math.round(c.sampleRate * 1.86), c.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const buf = impulse.getChannelData(ch)
        for (let i = 0; i < buf.length; i++) {
          const x = i / c.sampleRate
          buf[i] = x < 0.019 ? 0 : gap(-1, 1) * Math.exp(-4.53 * x)
        }
      }
      this.echo.buffer = impulse
      this.indoors = c.createGain()
      this.indoors.connect(this.main)
      this.indoors.connect(this.echo)
      const tail = c.createGain()
      tail.gain.value = 0.293
      this.echo.connect(tail).connect(this.main)
      this.white = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
      const samples = this.white.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = gap(-1, 1)
      const constant = (p: Pos, vol: number, f: number, q = 0.1, ref = 1.5) => {
        const t = this.spatial(p, vol, ref, this.indoors)
        this.loop(t.filter, f, q)
        this.sources.push(t)
        return t
      }
      // Two openings onto the rain, a refrigeration motor and a fan at the clinic.
      constant([-1, 2, 2.05], 0.267, 644, 0.48, 3.6)
      constant([0.48, 5.1, -28.1], 0.131, 2294, 0.55, 5.2)
      constant([1.08, 2.22, -3.12], 0.082, 161, 2.66)
      constant([-0.93, 2.48, -8.61], 0.091, 126, 1.05)
      constant([1.58, 1.53, -12.6], 0.103, 536, 2.01)
      const line = constant([0.1, 2.48, -9.62], 0.021, 3721, 0.77, 1.1)
      this.osc(line.filter, 99.96, 0.017, 'triangle')
      this.osc(line.filter, 199.91, 0.008)
      const bed = c.createGain()
      bed.gain.value = 0.047
      bed.connect(this.main)
      this.stairBed = bed
      this.osc(bed, 48, 0.352)
      this.osc(bed, 48.75, 0.306)
      this.osc(bed, 72.1, 0.126)
      this.loop(bed, 99, 0.84)
      this.tv = this.spatial(tvPosition, 0.68, 1.54, this.indoors)
      this.tvNoise = constant(tvPosition, 0.016, 2840, 0.61, 1.43)
      this.airline = constant([40, 19, -26], 0, 145, 0.388, 22)
      this.loop(this.airline.filter, 544, 0.666)
      this.motor = this.osc(this.airline.filter, 82, 0.389)
      this.turbine = this.osc(this.airline.filter, 192, 0.09, 'sawtooth')
      this.water = constant(wing.water, 0.18, 2517, 0.65, 0.941)
      this.loop(this.water.filter, 829, 0.652)
      this.loop(this.water.filter, 5531, 1.347)
      this.wheel = constant(wing.fan, 0.032, 173, 1.061)
      this.osc(this.wheel.filter, 76, 0.096, 'triangle')
      this.radio = this.spatial(wing.radio, 1.17, 4.64)
      this.voice = this.spatial(wing.voice, 1.162, 3.382)
      this.handle = this.spatial(wing.cord, 1.27, 2.356)
      this.diningTV = constant([3.29, 2.94, -40.23], 0, 3135, 0.78, 1.05)
      this.ceilingFan = constant([3.28, 4.34, -42.4], 0, 146, 1.31, 1.05)
      this.osc(this.ceilingFan.filter, 78, 0.087, 'triangle')
      this.kitchenBed = constant([6.637, 3.191, -40.044], 0, 2310, 0.89, 1.34)
      this.upperFan = constant(tenement.fan, 0.0, 348, 0.83, 0.958)
      this.osc(this.upperFan.filter, 82, 0.115, 'triangle')
      this.upstairsWater = constant([-0.771, 2.06, -40.71], 0, 2674, 0.59, 0.757)
      this.hallNoise = constant(tenement.tv, 0, 2589, 0.68, 0.737)
      this.roomVoice = this.spatial(tenement.entry, 0, 1.32)
      this.roomVoice.panner.panningModel = 'HRTF'
      this.roomVoice.filter.Q.value = 0.38
      this.roomVoice.panner.rolloffFactor = 1.27
      for (const id of Object.keys(clips) as Voice[]) {
        this.pending[id] = loadAsset(
          (id === 'prize' ? 'sound/tenants/' : 'sound/') + clips[id].url + '.mp3',
          async url => {
            const r = await fetch(url)
            if (!r.ok) throw Error('Audio unavailable')
            this.sounds[id] = await c.decodeAudioData(await r.arrayBuffer())
          },
        ).catch(() => {
          // Captions and synthesized sounds still work after a failed decode.
        })
      }
      this.tenantReady = pool(Object.keys(takes) as Take[], 4, async id => {
        try {
          this.tenants[id] = await loadAsset('sound/tenants/' + id + '.mp3', async url => {
            const res = await fetch(url)
            if (!res.ok) throw Error('Voice unavailable')
            return c.decodeAudioData(await res.arrayBuffer())
          })
          if (this.heldLine?.id === id) this.startNeighbour()
        } catch {
          /* Text captions continue independently on unsupported decoders. */
        }
      })
    }
    this.active = true
    void this.ctx.resume().catch(() => {})
    this.setVolume(this.volume, this.muted)
  }
  pause() {
    this.active = false
    this.setVolume(this.volume, this.muted)
    setTimeout(() => {
      if (!this.active) void this.ctx?.suspend().catch(() => {})
    }, 45)
  }
  private spatial(p: Pos, level: number, ref = 1, bus?: AudioNode): Track {
    const c = this.ctx!,
      gain = c.createGain(),
      filter = c.createBiquadFilter(),
      panner = c.createPanner()
    filter.type = 'lowpass'
    filter.frequency.value = 12000
    panner.distanceModel = 'inverse'
    panner.refDistance = ref
    panner.rolloffFactor = 1.38
    panner.setPosition(...p)
    gain.gain.value = level
    filter
      .connect(panner)
      .connect(gain)
      .connect(bus ?? this.main)
    if (!bus) gain.connect(this.echo)
    return { gain, panner, filter }
  }
  private osc(bus: AudioNode, f: number, vol: number, type: OscillatorType = 'sine') {
    const c = this.ctx!,
      oscillator = c.createOscillator(),
      gain = c.createGain()
    oscillator.type = type
    oscillator.frequency.value = f
    gain.gain.value = vol
    oscillator.connect(gain).connect(bus)
    oscillator.start()
    return oscillator
  }
  private loop(bus: AudioNode, frequency: number, q: number) {
    const c = this.ctx!,
      source = c.createBufferSource(),
      filter = c.createBiquadFilter()
    source.buffer = this.white
    source.loop = true
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = q
    source.connect(filter).connect(bus)
    source.start(0, gap(0, 2.95))
  }
  private ping(
    f: number,
    to: number,
    length: number,
    vol: number,
    delay = 0,
    bus?: AudioNode,
    type: OscillatorType | 'noise' = 'sine',
    q = 0.74,
    attack = 0.007,
  ) {
    if (!this.ctx || !this.active) return
    const c = this.ctx,
      start = c.currentTime + delay,
      envelope = c.createGain()
    envelope.gain.setValueAtTime(0.00001, start)
    envelope.gain.linearRampToValueAtTime(vol, start + Math.min(attack, length * 0.48))
    envelope.gain.exponentialRampToValueAtTime(0.00001, start + length)
    envelope.connect(bus ?? this.main)
    if (!bus) envelope.connect(this.echo)
    if (type === 'noise') {
      const filter = c.createBiquadFilter(),
        s = c.createBufferSource()
      s.buffer = this.white
      filter.type = 'bandpass'
      filter.Q.value = q
      filter.frequency.setValueAtTime(f, start)
      filter.frequency.exponentialRampToValueAtTime(to, start + length)
      s.connect(filter).connect(envelope)
      s.start(start, gap(0, 1))
      s.stop(start + length)
    } else {
      const s = c.createOscillator()
      s.type = type
      s.frequency.setValueAtTime(f, start)
      s.frequency.exponentialRampToValueAtTime(to, start + length)
      s.connect(envelope)
      s.start(start)
      s.stop(start + length)
    }
  }
  get ready() {
    return Promise.all([...Object.values(this.pending), this.tenantReady])
  }
  hush() {
    if (this.nearby && this.ctx) {
      const now = this.ctx.currentTime
      this.roomVoice.gain.gain.setTargetAtTime(0, now, 0.004)
      this.nearby.stop(now + 0.021)
    }
    this.nearby = undefined
    this.filtered = -1
    this.heldLine = undefined
  }
  neighbour(id: Anecdote, p: Pos, story: boolean) {
    if (!this.ctx) return
    this.hush()
    const pan = this.roomVoice.panner
    pan.setPosition(...p)
    const atWindow = id !== 'clock' && id !== 'rain' && id !== 'mist' && takes[id].kind === 'court'
    const across = id === 'homeMing' || id === 'washUp'
    pan.refDistance = across ? 6.3 : atWindow ? 5.6 : story ? 3.37 : 1.12
    pan.rolloffFactor = across ? 0.48 : atWindow ? 0.65 : story ? 0.576 : 1.287
    this.heldLine = { id, at: this.ctx.currentTime }
    if (id === 'rain' || id === 'mist' || id === 'clock')
      void this.pending[id]?.then(() => this.startNeighbour())
    else this.startNeighbour()
  }
  private startNeighbour() {
    if (!this.ctx || !this.heldLine || this.nearby) return
    const { id, at } = this.heldLine
    const buffer = id === 'clock' || id === 'rain' || id === 'mist' ? this.sounds[id] : this.tenants[id]
    const offset = this.ctx.currentTime - at
    if (!buffer || offset >= buffer.duration) return
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    src.connect(this.roomVoice.filter)
    src.start(0, offset)
    this.nearby = src
  }
  acoustics(gain: number, cutoff: number, fan: boolean, leak: number, veil: number) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    const param = this.roomVoice.gain.gain
    if (Math.abs(this.filtered - gain) > 0.001 || (gain === 0 && this.filtered !== 0)) {
      this.filtered = gain
      param.setTargetAtTime(gain, now, gain > 0 ? 0.028 : 0.005)
    }
    if (gain) {
      const id = this.heldLine?.id
      const throughPanel = id === 'bridgeMan' || id === 'letPass' || id === 'youDid'
      const limit = throughPanel ? 1820 : id === 'notMe' ? 2210 : cutoff
      this.roomVoice.filter.frequency.setTargetAtTime(Math.min(limit, cutoff), now, 0.06)
    }
    this.upstairsWater.gain.gain.setTargetAtTime(0.097 * leak, now, 0.167)
    this.stairBed.gain.setTargetAtTime(0.047 * (1 - 0.923 * veil) * (1 - this.sealed), now, 0.175)
    this.motorOn = fan
    this.veil = veil
  }
  private courtSources(): CourtSound {
    // The grated drain is below the bridge, the compressor above the kitchen
    // and the resonant sheet of tin over the opposite landing.
    const runoff = this.spatial([14.9, -1.6, -38.1], 0, 6.35)
    this.loop(runoff.filter, 634, 0.61)
    this.loop(runoff.filter, 1830, 0.83)
    const cooler = this.spatial([9.46, 5.87, -43.9], 0, 3.77)
    this.loop(cooler.filter, 143, 1.61)
    this.osc(cooler.filter, 49.88, 0.118, 'triangle')
    this.osc(cooler.filter, 100.38, 0.061)
    const awning = this.spatial([19.2, 4.4, -40.92], 0, 2.97)
    this.loop(awning.filter, 3790, 1.74)
    this.loop(awning.filter, 1108, 1.52)
    const jet = this.spatial([14, 77, -40.92], 0, 74)
    jet.panner.panningModel = 'HRTF'
    jet.panner.rolloffFactor = 0.53
    this.loop(jet.filter, 142, 0.52)
    this.loop(jet.filter, 439, 0.74)
    this.loop(jet.filter, 1691, 0.84)
    const turbines = [
      this.osc(jet.filter, 66, 0.235, 'triangle'),
      this.osc(jet.filter, 67.8, 0.173),
      this.osc(jet.filter, 326, 0.076, 'sawtooth'),
    ]
    return { runoff, cooler, awning, jet, turbines, nextDrop: 0 }
  }
  private leaveCourt() {
    if (!this.ctx || !this.airwell || !this.courtPlaying) return
    this.courtPlaying = false
    const now = this.ctx.currentTime
    const { runoff, cooler, awning, jet } = this.airwell
    for (const t of [runoff, cooler, awning, jet]) t.gain.gain.setTargetAtTime(0, now, 0.073)
    this.indoors.gain.setTargetAtTime(1, now, 0.081)
    this.airwell.nextDrop = 0
  }
  court(x: number, flight: number, open: number, ending: number) {
    if (!this.ctx || !this.active) return
    const outside = unit((x - 7.83) / 0.86)
    const aperture = Math.max(outside, 0.53 * open)
    if (!aperture) return this.leaveCourt()
    this.courtPlaying = true
    const bed = (this.airwell ??= this.courtSources())
    const { runoff, cooler, awning, jet, turbines } = bed
    const now = this.ctx.currentTime
    const hall = unit((x - 19.88) / 2.1)
    const level = aperture * (1 - 0.82 * hall) * (1 - unit(ending)) * (1 - this.sealed)
    const cutoff = 815 + 10500 * aperture * (1 - 0.945 * hall)
    this.indoors.gain.setTargetAtTime(1 - outside, now, 0.122)
    for (const t of [runoff, cooler, awning]) t.filter.frequency.setTargetAtTime(cutoff, now, 0.119)
    runoff.gain.gain.setTargetAtTime((0.048 + 0.006 * Math.sin(1.71 * now)) * level, now, 0.097)
    cooler.gain.gain.setTargetAtTime((0.131 + 0.025 * Math.sin(5.07 * now)) * level, now, 0.079)
    awning.gain.gain.setTargetAtTime(0.047 * level, now, 0.089)
    if (now >= bed.nextDrop && level > 0.1) {
      const f = gap(878, 1546)
      this.ping(f, f * 0.96, 0.177, 0.217, 0, awning.filter)
      this.ping(4791, 1586, 0.108, 1.24, 0, awning.filter, 'noise', 1.3)
      if (Math.random() < 0.39) this.ping(f * 1.39, f, 0.139, 0.109, 0.092, awning.filter)
      bed.nextDrop = now + gap(0.086, 0.417)
    }
    // Track the fuselage across the slit of sky. The radial speed reverses
    // as it passes overhead, then only the bass reaches down into the shaft.
    const z = flight * 59.4
    const radial = (59.4 * z) / Math.hypot(73.5, z)
    const doppler = 343 / (343 + radial)
    const pass = unit(1 - Math.abs(flight) / 4.12)
    jet.gain.gain.setTargetAtTime(0.812 * pass ** 2 * level, now, 0.089)
    if (!pass) return
    jet.panner.setPosition(14, 77, -40.92 + z)
    jet.filter.frequency.setTargetAtTime(431 + 6760 * pass ** 3, now, 0.105)
    turbines[0].frequency.setTargetAtTime(66 * doppler, now, 0.067)
    turbines[1].frequency.setTargetAtTime(67.8 * doppler, now, 0.067)
    turbines[2].frequency.setTargetAtTime(326 * doppler, now, 0.067)
  }
  private workshopSources(): WorkshopSound {
    const c = this.ctx!
    const heads = machines.map(({ needle }, i) => {
      const voice = this.spatial(needle, 0, 1.32)
      voice.panner.panningModel = 'HRTF'
      const motor = this.osc(voice.filter, 102, 0.031, 'triangle')
      // Bake a short run of individual stitches per machine. A needle strike,
      // the shuttle returning and the cloth feed have distinct resonances.
      // Playback rate follows the wheel without scheduling clicks per frame.
      // One needle pass and one shuttle return per revolution in Tailor.work.
      const hz = (23.77 + i * 2.032) / (2 * Math.PI)
      const buffer = c.createBuffer(1, Math.round((17 * c.sampleRate) / hz), c.sampleRate)
      const pcm = buffer.getChannelData(0)
      const knock = (offset: number, tone: number, duration: number, level: number, grit: number) => {
        const start = Math.round(c.sampleRate * offset)
        for (let n = 0; n < duration * c.sampleRate; n++) {
          const t = n / c.sampleRate
          const decay = Math.min(1, n / 26) * Math.exp((-7.6 * t) / duration)
          const ring = Math.sin(t * tone * 2 * Math.PI) + grit * gap(-1, 1)
          pcm[(start + n) % pcm.length] += level * decay * ring
        }
      }
      for (let j = 0; j < 17; j++) {
        const hit = j / hz + gap(0.001, 0.003)
        const k = (1 + 0.044 * i) * gap(0.97, 1.03)
        const pressure = gap(0.82, 1.06)
        knock(hit, 207 * k, 0.093, 0.139 * pressure, 0.25)
        knock(hit + 0.001, 1197 * k, 0.043, 0.083 * pressure, 1.27)
        knock(hit + 0.011, 2764 * k, 0.027, 0.043 * pressure, 0.91)
        knock(hit + 0.46 / hz, 728 * k, 0.055, 0.092 * pressure, 0.61)
        knock(hit + 0.61 / hz, 331 * k, 0.061, 0.063 * pressure, 1.25)
      }
      const drive = c.createBufferSource()
      drive.buffer = buffer
      drive.loop = true
      drive.connect(voice.filter)
      drive.start()
      return { voice, drive, motor }
    })
    const fan = this.spatial(workProps.fan, 0, 1.76)
    this.loop(fan.filter, 178, 0.76)
    this.loop(fan.filter, 764, 1.05)
    const hub = this.osc(fan.filter, 93, 0.089, 'triangle')
    const tape = this.spatial([41.04, 4.38, -42.407], 0, 1.41)
    this.loop(tape.filter, 3110, 0.79)
    this.osc(tape.filter, 97.1, 0.064)
    this.osc(tape.filter, 733.7, 0.023)
    return { heads, fan, hub, tape }
  }
  private leaveWorkshop() {
    this.sealed = 0
    if (!this.ctx || !this.workshop || !this.workshopPlaying) return
    this.workshopPlaying = false
    const { heads, fan, tape } = this.workshop
    for (const track of [fan, tape, ...heads.map(h => h.voice)])
      track.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.024)
  }
  tailor(x: number, speeds: number[], fan: number, tape: boolean, closed: number) {
    if (!this.ctx || !this.active) return
    if (x < 23.88) return this.leaveWorkshop()
    this.sealed = Math.max(unit(closed), unit((x - 24.03) / 1.77))
    this.workshopPlaying = true
    const b = (this.workshop ??= this.workshopSources())
    const now = this.ctx.currentTime
    const throughHall = unit((x - 23.88) / 3.42)
    const upstairs = unit((x - 34.26) / 4.84)
    const floor = throughHall * (1 - upstairs)
    const cutoff = 463 + 8430 * floor ** 2
    for (const [i, head] of b.heads.entries()) {
      const rate = unit(speeds[i] ?? 0)
      head.drive.playbackRate.setTargetAtTime(Math.max(0.09, rate), now, 0.034)
      head.motor.frequency.setTargetAtTime(54 + (47 + i * 2.34) * rate, now, 0.043)
      head.voice.filter.frequency.setTargetAtTime(cutoff, now, 0.096)
      head.voice.gain.gain.setTargetAtTime(0.876 * floor * Math.sqrt(rate), now, 0.045)
    }
    const airflow = unit(fan)
    b.hub.frequency.setTargetAtTime(38 + 55 * airflow, now, 0.16)
    b.fan.filter.frequency.setTargetAtTime(cutoff, now, 0.096)
    b.fan.gain.gain.setTargetAtTime(floor * airflow * (0.083 + 0.015 * Math.cos(now * 7.6)), now, 0.081)
    b.tape.gain.gain.setTargetAtTime(tape ? 0.021 * upstairs : 0, now, 0.019)
  }
  private workshopEffect(effect: Noise, track: Track) {
    const bus = track.filter
    switch (effect) {
      case 'bolt':
        this.ping(762, 324, 0.236, 0.159, 0, bus, 'noise', 3.4, 0.076)
        this.ping(2472, 737, 0.164, 0.33, 0.149, bus, 'noise', 1.34)
        this.ping(1104, 1092, 0.202, 0.056, 0.155, bus)
        this.ping(193, 117, 0.214, 0.127, 0.159, bus, 'triangle')
        break
      case 'pailSet':
        this.ping(174, 59, 0.437, 0.217, 0, bus, 'triangle')
        this.ping(761, 193, 0.278, 0.388, 0, bus, 'noise')
        this.ping(537, 529, 0.57, 0.056, 0.01, bus)
        this.ping(1171, 1160, 0.477, 0.038, 0.014, bus)
        this.ping(341, 122, 0.605, 0.293, 0.044, bus, 'noise', 0.97, 0.083)
        for (let i = 0; i < 11; i++) {
          const f = gap(419, 1475)
          this.ping(f, f * 1.66, 0.117, gap(0.009, 0.027), gap(0.13, 0.586), bus)
        }
        break
      case 'pedal':
        this.ping(246, 201, 0.285, 0.073, 0, bus, 'triangle')
        this.ping(397, 596, 0.296, 0.183, 0, bus, 'noise', 7.3, 0.081)
        this.ping(1413, 283, 0.146, 0.27, 0.116, bus, 'noise')
        this.ping(142, 82, 0.242, 0.151, 0.143, bus)
        break
      case 'snip': {
        const k = gap(0.891, 1.183)
        this.ping(2381 * k, 6711 * k, 0.343, 0.173, 0, bus, 'noise', 1.93, 0.109)
        this.ping(5011, 1840, 0.116, 0.281, 0.123, bus, 'noise', 1.08)
        this.ping(2187 * k, 2179 * k, 0.134, 0.043, 0.127, bus)
        this.ping(1820, 3560, 0.167, 0.087, 0.266, bus, 'noise', 2.28, 0.043)
        break
      }
      case 'skirt':
        this.ping(517, 1290, 0.929, 0.213, 0, bus, 'noise', 0.59, 0.175)
        this.ping(4102, 1201, 0.824, 0.109, 0.087, bus, 'noise', 0.89, 0.222)
        this.ping(2091, 467, 0.635, 0.079, 0.351, bus, 'noise', 0.61, 0.165)
        break
      case 'overhead':
        track.panner.refDistance = 3.1
        bus.frequency.value = 978
        this.ping(126, 57, 0.487, 0.252, 0, bus, 'triangle')
        this.ping(411, 76, 0.48, 0.38, 0, bus, 'noise')
        this.ping(353, 546, 0.609, 0.139, 0.091, bus, 'noise', 5.7, 0.177)
        break
      case 'recPlay':
      case 'recStop': {
        const down = effect === 'recPlay'
        this.ping(620, 261, 0.146, 0.316, 0, bus, 'noise')
        this.ping(218, 152, 0.102, 0.147, 0, bus, 'triangle')
        this.ping(3194, 641, 0.126, 0.243, down ? 0.061 : 0.026, bus, 'noise', 2.1)
        this.ping(down ? 83 : 338, down ? 338 : 71, 0.323, 0.044, 0.053, bus, 'triangle', 1, 0.057)
        break
      }
      case 'pencil':
        this.ping(877, 328, 0.081, 0.118, 0, bus, 'noise', 2.33)
        for (let i = 0; i < 10; i++) {
          const start = i * 0.044 + gap(0.023, 0.038)
          this.ping(2841 + i * 139, 1644, 0.163, gap(0.087, 0.14), start, bus, 'noise', 2.78, 0.025)
        }
        this.ping(2393, 4836, 0.245, 0.084, 0.525, bus, 'noise', 4.13, 0.068)
        break
      case 'ruler':
        this.ping(491, 879, 0.607, 0.147, 0, bus, 'noise', 1.38, 0.17)
        this.ping(352, 291, 0.238, 0.088, 0.315, bus, 'triangle')
        this.ping(1868, 405, 0.163, 0.326, 0.315, bus, 'noise')
        this.ping(697, 549, 0.141, 0.071, 0.401, bus)
        break
      case 'nail':
        this.ping(1014, 1590, 0.684, 0.247, 0, bus, 'noise', 13, 0.227)
        this.ping(1638, 1074, 0.328, 0.043, 0.17, bus, 'triangle', 1, 0.07)
        this.ping(2692, 437, 0.149, 0.23, 0.365, bus, 'noise', 1.9)
        break
      case 'nailDrop':
        for (const time of [0, 0.148, 0.233, 0.289, 0.332]) {
          const v = Math.exp(-6.2 * time)
          this.ping(2446, 2437, 0.274, 0.063 * v, time, bus)
          this.ping(4037, 3996, 0.151, 0.037 * v, time, bus)
          this.ping(2187, 756, 0.124, 0.249 * v, time, bus, 'noise', 1.34)
        }
        break
      default:
        return false
    }
    track.panner.panningModel = 'HRTF'
    return true
  }
  domestic(effect: Noise, p: Pos) {
    if (!this.ctx || !this.active) return
    if (effect === 'bell') {
      this.ring(p, 0.94, 0, 1234)
      this.ring(p, 0.55, 0.086, 1213)
      return
    }
    if (effect === 'pipe') {
      this.ring(p, 1.14, 0, 338)
      return
    }
    const track = this.spatial(p, 1, 1.43)
    if (this.workshopEffect(effect, track)) return
    const bus = track.filter
    if (effect === 'buzz') {
      for (let j = 0; j < 4; j++) {
        this.ping(214 + j * 219, 269 + j * 257, 0.51, 0.016 / (j + 1), 0, bus, 'triangle')
        this.ping(263 + j * 253, 187 + j * 186, 0.418, 0.009 / (j + 1), 0.367, bus, 'triangle')
      }
    } else if (effect === 'timber') {
      // The sole lands first. A board bends under the weight, then its wet
      // edge rubs the next board as the weight transfers to the other foot.
      const k = gap(0.886, 1.17)
      track.panner.refDistance = 2.02
      track.panner.rolloffFactor = 0.81
      track.panner.panningModel = 'HRTF'
      this.ping(119 * k, 62, 0.346, 0.204, 0, bus, 'triangle')
      this.ping(417 * k, 101, 0.299, 0.385, 0.005, bus, 'noise')
      this.ping(221 * k, 169 * k, 0.381, 0.046, 0.019, bus)
      this.ping(2544, 491, 0.19, 0.13, 0.053, bus, 'noise', 0.63)
      // Some boards sag, others only give a short, dry crack as the foot lifts.
      const joint = Math.sin(Math.round(p[0] * 2) * 7.93)
      const delay = gap(0.069, 0.142)
      if (joint > -0.54) {
        const f = (264 + 93 * joint) * k
        this.ping(f, f * gap(0.71, 1.31), gap(0.19, 0.42), 0.017, delay, bus, 'triangle', 1, 0.059)
        this.ping(f * 2.17, f * 2.71, 0.247, 0.111, delay + 0.026, bus, 'noise', 7.2, 0.041)
      }
      for (let i = 0; i < 4; i++)
        this.ping(
          gap(371, 770),
          223,
          0.084,
          gap(0.047, 0.13),
          delay + i * gap(0.014, 0.033),
          bus,
          'noise',
          1.73,
        )
    } else if (effect === 'rustle') {
      track.panner.panningModel = 'HRTF'
      this.ping(917, 3240, 0.946, 0.136, 0, bus, 'noise', 0.62, 0.213)
      this.ping(5344, 1088, 0.692, 0.117, 0.227, bus, 'noise', 0.86, 0.133)
      this.ping(317, 87, 0.424, 0.224, 0.311, bus, 'noise')
    } else if (effect === 'rattle') {
      const k = gap(0.89, 1.14)
      for (const t of [0, 0.067, 0.152, 0.283]) {
        const v = 1 - 2.15 * t
        this.ping(2840, 638, 0.154, 0.229 * v, t, bus, 'noise', 2.7)
        this.ping(579 * k, 575 * k, 0.311, 0.041 * v, t, bus)
        this.ping(1327 * k, 1325 * k, 0.242, 0.033 * v, t, bus)
      }
    } else if (effect === 'sigh') {
      track.panner.panningModel = 'HRTF'
      this.ping(3439, 1710, 0.84, 0.079, 0, bus, 'noise', 0.93, 0.131)
      this.ping(948, 427, 1.37, 0.287, 0.126, bus, 'noise', 1.92, 0.217)
      this.ping(132, 74, 0.922, 0.016, 0.206, bus, 'triangle', 1, 0.131)
      this.ping(2050, 821, 1.061, 0.083, 0.323, bus, 'noise', 2.11, 0.214)
    } else if (effect === 'splash') {
      this.ping(619, 141, 0.28, 0.255, 0, bus, 'noise')
      this.ping(3654, 1012, 0.346, 0.183, 0.009, bus, 'noise', 0.88, 0.032)
      for (let i = 0; i < 7; i++) {
        const f = gap(834, 2810)
        this.ping(f, f * 1.59, 0.073, 0.013, gap(0.044, 0.3), bus)
      }
    } else if (effect === 'slam') {
      track.panner.refDistance = 4.38
      track.panner.rolloffFactor = 0.72
      this.ping(106, 48, 0.621, 0.284, 0, bus, 'triangle')
      this.ping(821, 119, 0.469, 0.681, 0.005, bus, 'noise')
      this.ping(2731, 423, 0.273, 0.407, 0.016, bus, 'noise')
      for (const f of [217, 435, 853, 1390]) this.ping(f, f * 0.997, 0.671, 0.052, 0.021, bus)
      this.ping(1539, 672, 0.17, 0.269, 0.143, bus, 'noise', 2.63)
    } else if (effect === 'scrape') {
      track.panner.refDistance = 5.28
      track.panner.rolloffFactor = 0.76
      bus.frequency.value = 1775
      this.ping(282, 94, 0.951, 0.266, 0, bus, 'noise', 1.33, 0.141)
      this.ping(169, 263, 0.793, 0.048, 0.03, bus, 'sawtooth', 1, 0.19)
      for (let i = 0; i < 13; i++)
        this.ping(gap(371, 538), 192, 0.12, gap(0.073, 0.16), i * 0.039, bus, 'noise', 2.24)
      this.ping(224, 104, 0.31, 0.263, 0.568, bus, 'triangle')
    } else if (effect === 'trickle') {
      this.ping(968, 2563, 2.88, 0.125, 0, bus, 'noise', 0.88, 1.09)
      this.ping(3940, 1132, 2.48, 0.114, 1.11, bus, 'noise', 1.7, 0.73)
      for (let i = 0; i < 23; i++) {
        const f = gap(387, 1468)
        this.ping(f, 1.79 * f, gap(0.086, 0.213), gap(0.007, 0.027), gap(0.22, 2.78), bus)
      }
    } else if (effect === 'breaker') {
      this.ping(148, 61, 0.248, 0.216, 0, bus, 'triangle')
      this.ping(2410, 310, 0.093, 0.274, 0.018, bus, 'noise', 2.3)
      this.ping(514, 122, 0.093, 0.127, 0.056, bus, 'noise')
    } else if (effect === 'knuckle') {
      this.ping(218, 119, 0.29, 0.297, 0, bus, 'triangle')
      this.ping(711, 212, 0.138, 0.361, 0.008, bus, 'noise')
    } else if (effect === 'slosh') {
      this.ping(274, 96, 0.215, 0.106, 0, bus, 'noise')
      for (let i = 0; i < 7; i++)
        this.ping(gap(421, 1293), gap(1122, 2100), 0.12, 0.049, i * 0.045, bus, 'noise', 3.83)
    } else if (effect === 'china') {
      for (const [when, f] of [
        [0.0, 1657],
        [0.122, 1924],
        [0.394, 1898],
      ]) {
        this.ping(f, f * 0.989, 0.38, 0.036, when, bus, 'sine')
        this.ping(f * 2.26, f * 2.264, 0.167, 0.014, when, bus, 'sine')
        this.ping(3348, 836, 0.074, 0.113, when, bus, 'noise')
      }
    } else if (effect === 'drop') {
      for (const start of [0.12, 0.685, 1.64]) {
        this.ping(569, 1356, 0.164, 0.061, start, bus, 'sine')
        this.ping(2341, 681, 0.184, 0.097, start, bus, 'noise')
      }
    } else if (effect === 'chain') {
      for (let i = 0; i < 16; i++) {
        const start = i * 0.069 + gap(0.0, 0.024)
        this.ping(1482 + gap(-336, 461), 378, 0.157, 0.146, start, bus, 'noise', 3.7)
        this.ping(579 + gap(-74, 131), 415, 0.092, 0.027, start, bus, 'triangle')
      }
      this.ping(151, 63, 0.632, 0.23, 1.178, bus, 'noise')
      this.ping(328, 162, 0.424, 0.073, 1.187, bus, 'triangle')
    } else if (effect === 'creak') {
      this.ping(260, 519, 1.79, 0.027, 0, bus, 'sawtooth')
      this.ping(749, 1213, 1.02, 0.028, 0.352, bus, 'noise', 12)
      this.ping(422, 190, 0.791, 0.018, 0.717, bus, 'triangle')
    } else if (effect === 'step' || effect === 'wetStep') {
      const k = gap(0.9, 1.073)
      this.ping(122 * k, 57, 0.247, 0.138, 0, bus, 'triangle')
      this.ping(232 * k, 86, 0.348, 0.288, 0, bus, 'noise')
      this.ping(910 * k, 323, 0.251, 0.167, 0.052, bus, 'noise')
      if (effect === 'wetStep') this.ping(3821, 813, 0.282, 0.144, 0.074, bus, 'noise', 0.611)
    } else if (effect === 'tiles') {
      for (let i = 0; i < 11; i++)
        this.ping(gap(940, 3100), 791, 0.113, 0.259, gap(0, 0.661), bus, 'noise', 2)
    } else if (effect === 'hiss') {
      this.ping(2530, 1074, 2.02, 0.209, 0, bus, 'noise')
      for (let i = 0; i < 16; i++) this.ping(2912, 1483, 0.077, 0.081, gap(0, 1.29), bus, 'noise', 1.76)
    } else {
      this.ping(581, 241, 0.164, 0.097, 0, bus, 'triangle')
      this.ping(1977, 733, 0.131, 0.191, 0.006, bus, 'noise')
      if (effect === 'lock') {
        this.ping(1002, 413, 0.32, 0.23, 0.165, bus, 'noise', 3)
        this.ping(117, 61, 0.353, 0.177, 0.247, bus, 'triangle')
      }
    }
  }
  quiet() {
    this.serial++
    this.talk?.stop()
    this.talk = undefined
    this.current = undefined
  }
  say(id: Voice) {
    this.quiet()
    this.current = id
    if (!this.ctx) return
    const serial = this.serial
    const cue = this.ctx.currentTime
    const play = () => {
      const clip = this.sounds[id]
      if (!clip || !this.ctx || serial !== this.serial || this.current !== id) return
      const offset = this.ctx.currentTime - cue
      if (offset >= clip.duration) return
      const source = (this.talk = this.ctx.createBufferSource())
      source.buffer = clip
      const bus =
        clips[id].speaker === 'television'
          ? this.tv
          : clips[id].speaker === 'speaker'
            ? this.radio
            : this.voice
      source.connect(bus.filter)
      source.start(0, offset)
    }
    if (this.sounds[id]) play()
    else void this.pending[id]?.then(play)
  }
  effect(id: Effect) {
    if (!this.ctx || !this.active) return
    if (id === 'switch' || id === 'reignite') {
      const bus = this.handle.filter
      for (let i = 0; i < 6; i++) this.ping(2943 - i * 99, 884, 0.077, 0.113, i * 0.015, bus, 'noise', 3.2)
      this.ping(699, 199, 0.086, 0.163, 0.09, bus, 'triangle')
      this.ping(329, 162, 0.125, 0.089, 0.136, bus)
      if (id === 'reignite') {
        const t = this.spatial([0.061, 2.676, -20.218], 1.31, 2.6)
        this.ping(2471, 977, 0.173, 0.36, 0.129, t.filter, 'noise', 0.79)
        this.ping(109, 57, 0.65, 0.139, 0.176, t.filter, 'triangle')
      }
    } else if (id === 'dry' || id === 'stop') {
      this.ping(1419, 524, 0.407, 0.217, 0, this.water.filter, 'noise', 6)
      this.ping(1300, 750, 0.199, 0.029, 0, this.water.filter, 'triangle')
      this.ping(394, 145, 0.215, 0.152, 0.206, this.water.filter)
      if (id === 'stop')
        for (let i = 0; i < 3; i++)
          this.ping(746, 1233, 0.113, 0.029 + i * 0.006, 0.42 + i * 0.197, this.water.filter)
    } else if (id === 'scale') {
      this.ring(wing.scale, 0.363, 0, 784)
      this.ring(wing.scale, 0.29, 0.572, 897)
    } else if (id === 'strip') {
      const bus = this.spatial(wing.curtain, 0.88, 1.291).filter
      for (let i = 0; i < 7; i++) this.ping(gap(1416, 4201), 814, 0.391, 0.087, 0.049 * i, bus, 'noise', 0.63)
      this.ping(140, 66, 0.198, 0.101, 0.212, bus, 'triangle')
    } else if (id === 'tune') {
      this.ping(3204, 712, 0.213, 0.334, 0, this.radio.filter, 'noise', 1.2)
    }
  }
  switchTorch() {
    this.ping(2293, 1160, 0.066, 0.099, 0, undefined, 'noise', 1.74)
    this.ping(426, 173, 0.059, 0.064, 0.037, undefined, 'triangle')
  }
  tune(upstairs = false) {
    this.channel = (this.channel + 1) % (upstairs ? 3 : 4)
    if (this.ctx) {
      this.tvNoise.gain.gain.setTargetAtTime(this.channel === 0 ? 0 : 0.016, this.ctx.currentTime, 0.09)
      this.tv.gain.gain.setTargetAtTime(this.channel !== 0 ? 0.68 : 0, this.ctx.currentTime, 0.016)
      if (!upstairs) {
        this.ping(2700, 830, 0.252, 0.23, 0, this.tvNoise.filter, 'noise')
        this.ping(680, 89, 0.078, 0.08)
      }
    }
    return this.channel
  }
  private ring(p: Pos, vol: number, delay: number, tone: number) {
    if (!this.ctx) return
    const bus = this.spatial(p, vol, 1.56).filter
    this.ping(3900, 377, 0.17, 0.246, delay, bus, 'noise')
    for (let [h, s, l] of [
      [1, 0.156, 0.61],
      [2.412, 0.051, 0.74],
      [3.03, 0.04, 0.43],
      [5.876, 0.022, 0.29],
    ])
      this.ping(tone * h, tone * h * 0.98, l, s, delay, bus)
  }
  knockPipe(time: number) {
    this.ring(pipe, 1, 0, 337)
    this.taps = Math.min(6, this.taps + 1)
    this.replyAt = time + 0.93
  }
  knockDoor(p: Pos) {
    this.ring(p, 0.87, 0, 189)
    this.ring(p, 0.76, 0.197, 187)
    this.ring([p[0], p[1], p[2] - 0.75], 0.54, 1.28, 212)
    this.ping(513, 213, 0.93, 0.065, 1.7, undefined, 'noise', 9)
  }
  step(ground: number, fast: boolean, low: boolean) {
    if (!this.ctx || this.ctx.currentTime < this.nextFoot) return
    this.nextFoot = this.ctx.currentTime + 0.21
    const volume = low ? 0.27 : fast ? 1.19 : 0.84
    const k = gap(0.89, 1.07) * (this.stepIndex++ % 2 ? 1 : 1.13)
    this.ping(103 * k, 52, 0.244, 0.108 * volume, 0, undefined, 'triangle')
    this.ping(189 * k, 68, 0.345, 0.276 * volume, 0, undefined, 'noise', 0.53)
    this.ping(647 * k, 255, 0.22, 0.163 * volume, 0.013, undefined, 'noise')
    if (ground < 0.08) {
      this.ping(2480 * k, 756, 0.341, 0.105 * volume, 0.029, undefined, 'noise', 0.33)
      for (let j = 0; j < 5; j++) {
        const f = gap(1070, 2590)
        this.ping(f, f * 1.26, 0.059, 0.0125 * volume, gap(0.036, 0.163))
      }
    }
  }
  relay() {
    // A row of switches opening down the corridor. The knock at the end of
    // the power cut comes from the water meters and recalls the last tap.
    for (let i = 0; i < 4; i++) this.ring([0.18, 2.55, -24.94 + 5.45 * i], 0.55, i * 0.46, 105)
    for (let i = 0; i < Math.max(2, this.previousTaps); i++) this.ring(pipe, 1.64, 2.94 + i * 0.23, 337)
  }
  tick(
    eye: PerspectiveCamera,
    time: number,
    fly: number,
    flow = 1,
    opened = 0,
    flat = false,
    tv = false,
    blade = 1,
    burner = 1,
  ) {
    if (!this.ctx || !this.active) return
    const c = this.ctx,
      now = c.currentTime
    const l = c.listener
    const { x, y, z } = eye.position
    l.setPosition(x, y, z)
    eye.getWorldDirection(forward)
    up.set(0, 1, 0).applyQuaternion(eye.quaternion)
    l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z)
    if (this.sealed === 1) return
    const warm = flat ? Math.min(1, Math.max(0, (x - 0.68) * 0.7)) : 0
    this.diningTV.gain.gain.setTargetAtTime(tv ? 0.032 * warm : 0, now, 0.06)
    this.ceilingFan.gain.gain.setTargetAtTime(
      warm * blade * (0.107 + 0.023 * Math.cos(time * 6.7)),
      now,
      0.15,
    )
    this.kitchenBed.gain.gain.setTargetAtTime(warm * burner * 0.053, now, 0.17)
    this.upperFan.gain.gain.setTargetAtTime(
      this.motorOn ? (0.144 + 0.031 * Math.cos(7.2 * time)) * (1 - this.veil) : 0,
      now,
      0.39,
    )
    this.hallNoise.gain.gain.setTargetAtTime((this.channel !== 0 ? 0.014 : 0) * (1 - this.veil), now, 0.067)
    this.water.gain.gain.setTargetAtTime(0.166 * flow * (1 + 0.076 * Math.sin(time * 14.7)), now, 0.061)
    this.wheel.gain.gain.setTargetAtTime(0.096 + 0.029 * Math.cos(time * 5.77), now, 0.044)
    const blocked = x < -1.251 || z < -19.889
    this.voice.filter.frequency.setTargetAtTime(
      blocked ? 1071 : z < -18.341 ? 5600 : 3091 + opened * 3301,
      now,
      0.086,
    )
    this.radio.filter.frequency.setTargetAtTime(blocked ? 853 : 3674, now, 0.066)
    if (time > this.noiseAt && z < -9.62 && z > -20.61) {
      this.ping(324, 96, 0.167, 0.023, 0, this.wheel.filter, 'triangle')
      this.noiseAt = time + 0.981
    }
    if (time > this.nextTick) {
      for (const t of [this.tv, ...this.sources]) {
        const dist = Math.abs(t.panner.positionZ.value - z)
        t.filter.frequency.setTargetAtTime(Math.min(15600, 19600 / (1 + dist * dist * 0.069)), now, 0.11)
      }
      this.nextTick = time + 0.093
    }
    const dx = fly * 27
    this.airline.panner.setPosition(dx, 21, -27.72)
    const a = Math.max(0, 1 - Math.abs(fly) / 9)
    this.airline.gain.gain.setTargetAtTime(a * 0.667, now, 0.087)
    this.motor.frequency.setTargetAtTime(87 - 21 * Math.tanh(fly), now, 0.081)
    this.turbine.frequency.setTargetAtTime(334 - 93 * Math.tanh(fly), now, 0.087)
    if (Math.abs(fly) < 1.8 && time > this.rattle) {
      this.ping(1466, 683, 0.172, 0.087 * a, 0, undefined, 'noise', 5.9)
      this.rattle = time + gap(0.063, 0.22)
    }
    if (time > this.dripTime && z < -33.2) {
      const p: Pos = z < -40.67 ? [0.83, 2.008, -43.885] : [-0.837, 2.008, -38.247]
      if (this.veil < 0.3) this.ping(756, 1450, 0.118, 0.071, 0, this.spatial(p, 0.844, 0.92).filter)
      this.dripTime = time + 1.176
    }
    if (time > this.dripTime) {
      const bus = this.spatial([gap(-0.83, 0.83), 0.023, z + gap(-3.41, 3.41)], gap(0.23, 0.59), 1.2).filter
      const freq = gap(650, 1560)
      this.ping(freq, freq * 1.85, 0.122, 0.062, 0, bus)
      this.ping(3500, 1220, 0.123, 0.143, 0, bus, 'noise')
      this.ping(freq * 1.19, freq * 1.423, 0.11, 0.035, 0.095, bus)
      this.dripTime = time + gap(0.19, 1.26)
    }
    if (time > this.clatter && z < -33.2) {
      if (this.veil < 0.21) this.domestic('tiles', [1.33, 3.345, -45.483])
      this.clatter = time + gap(4.3, 10.22)
    }
    if (time > this.clatter) {
      const bus = this.spatial([1.613, 1.3, -11.31], 0.61).filter
      for (let i = 0; i < 6; i++)
        this.ping(gap(1000, 2400), 840, 0.118, 0.099, gap(0.052, 0.83), bus, 'noise', 2)
      this.clatter = time + gap(4.587, 10.47)
    }
    if (time % 8.697 < 0.3 && time > this.lastFlicker) {
      this.ping(3564, 234, 0.278, 0.821, 0.023, this.sources[5].filter, 'noise', 0.2)
      this.lastFlicker = time + 0.823
    }
    if (this.taps && time > this.replyAt) {
      for (let i = 0; i < this.taps; i++) this.ring([0.37, 2.192, -9.871], 0.819, 0.218 * i, 341)
      for (let i = 0; i < this.previousTaps; i++)
        this.ring([-0.4, 1.93, -4.11], 0.471, 0.224 * i + 1.646, 272)
      this.previousTaps = this.taps
      this.taps = 0
    }
  }
}
