import { canWalk, seatZ, threshold, floorY, type Meal } from './dinner'
import { tailorItems } from './tailor'
import { axis, bridgeItems, crossingPose } from './crossing'
import { roomItems, canReach } from './flat'
import { wing, aisleBounds, curtainWidth, wellShift, tenement, unitDepths, storey } from './plan'
import { MathUtils, Quaternion, Vector3, type PerspectiveCamera } from 'three'
import type { Soundscape } from './audio'

export type Settings = {
  vol: number
  sens: number
  fov: number
  exp: number
  detail: number
  sway: boolean
  steady: boolean
  mute: boolean
  subtitles: boolean
}
export const damp = MathUtils.damp
const clamp = MathUtils.clamp
type Coord = [number, number, number]
export const interactions = [
  { position: [-0.962, 1.17, -5.049], id: 'tv', reach: 1.823, radius: 0.32 },
  { position: [-1.006, 1.017, -6.376], id: 'pipe', reach: 1.937, radius: 0.586 },
  { position: [-1.146, 1.465, -9.462], id: 'notice', reach: 1.746, radius: 0.352 },
  { position: [1.098, 1.35, -7.867], id: 'clinic', reach: 1.75, radius: 0.495 },
  { position: wing.tap, id: 'tap', reach: 1.95, radius: 0.426 },
  { position: wing.cord, id: 'cord', reach: 1.875, radius: 0.318 },
  { position: wing.scale, id: 'scale', reach: 1.659, radius: 0.333 },
  { position: [1.28, 0.346, -15.421], id: 'note', reach: 1.78, radius: 0.24 },
  { position: wing.curtain, id: 'curtain', reach: 1.96, radius: 0.706 },
  { position: wing.radio, id: 'radio', reach: 1.584, radius: 0.35 },
  { position: [0.734, 1.912, -18.298], id: 'date', reach: 1.558, radius: 0.382 },
  { position: [2.852, 1.544, -16.205], id: 'notice', reach: 1.455, radius: 0.266 },
  { position: [1.259, 1.553, -19.721], id: 'notice', reach: 1.168, radius: 0.309 },
  { position: [1.099, 1.32, -19.92], id: 'notice', reach: 1.436, radius: 0.32 },
  { position: [1.067, 1.448, -1.028], id: 'flat', reach: 1.59, radius: 0.476 },
  { position: [-1.067, 1.448, -7.804], id: 'flat', reach: 1.59, radius: 0.48 },
  { position: [-0.767, 1.448, -11.537], id: 'flat', reach: 1.54, radius: 0.441 },
  { position: [-2.184, 1.448, -28.827], id: 'flat', reach: 1.65, radius: 0.53 },
  { position: [-3.287, 1.48, -16.113], id: 'flat', reach: 1.599, radius: 0.559 },
  { position: [-0.768, 1.446, -15.786 - wellShift], id: 'flat', reach: 1.61, radius: 0.64 },
  { position: tenement.entry, id: 'landing', reach: 1.73, radius: 0.775 },
  { position: [-1.68, 1.53, -21.294 - wellShift], id: 'notice', reach: 1.669, radius: 0.389 },
  { position: tenement.directory, id: 'directory', reach: 1.78, radius: 0.432 },
  { position: tenement.fan, id: 'fan', reach: 1.63, radius: 0.285 },
  { position: tenement.bike, id: 'bell', reach: 1.86, radius: 0.344 },
  { position: tenement.pipe, id: 'pipe', reach: 1.677, radius: 0.413 },
  { position: tenement.memo, id: 'memo', reach: 1.69, radius: 0.246 },
  { position: tenement.end, id: 'lastDoor', reach: 1.762, radius: 0.694 },
  { position: tenement.tv, id: 'upTv', reach: 1.59, radius: 0.25 },
  ...unitDepths.map((d, i) => ({
    position: [i % 2 ? 0.824 : -0.824, 3.393, -d] as Coord,
    id: 'unit' as const,
    reach: 1.56,
    radius: 0.496,
  })),
] as const satisfies ReadonlyArray<{ position: Coord; id: string; reach: number; radius: number }>
export type Hotspot =
  | (typeof tailorItems)[number]
  | (typeof bridgeItems)[number]
  | (typeof interactions)[number]
  | (typeof roomItems)[number]
const dir = new Vector3(),
  delta = new Vector3()
const clearances = [
  [-1.5, -1.98, -0.981, 0.04],
  [0.96, -9.922, 1.233, 0.06],
  [-1.63, -9.922, -0.976, -5.571],
  [-1.194, -13.006, -0.707, -9.95],
  [0.93, -13.006, 1.183, -9.95],
  [-1.194, -25.88, -0.707, -22.044],
  [0.93, -25.88, 1.183, -22.044],
  [-2.45, -30.32, -2.139, -26],
  [2.113, -30.32, 2.45, -26],
  [-2.39, -30.389, -0.817, -30.116],
  [0.817, -30.389, 2.39, -30.116],
  [-1.104, -34.407, -0.45, -33.499],
  [0.446, -34.407, 1.104, -33.499],
  [-1.362, 0.001, -0.829, 0.526],
  [0.866, 0.001, 1.362, 0.462],
]
// Stair tread in the model rises 165 mm per 271 mm of run. Interpolate the
// support plane, so small forward/backward motions don't bounce the view.
export function heightAt(x: number, z: number) {
  if (x >= 34.81 && z < -37) return storey + clamp((x - 34.845) * 0.72, 0, 1.44)
  if (z <= -32.271) return storey
  return Math.abs(x) < 0.804 ? clamp(((-z - 29.019) * 0.165) / 0.271, 0, 1.98) : 0
}
export class Walker {
  meal?: Meal
  private sitting = false
  duck = false
  bridge = crossingPose()
  passageOpen = false
  upstairsOpen = false
  homeOpen = false
  bucketOnFloor = true
  private flatGate = [0.766, -42.478, 1.302, -41.464]
  private folded = [0.815, -41.602, 1.017, -41.452]
  private door204 = [0.941, -42.51, 2.047, -42.376]
  private bucket = [6.504, -41.91, 6.94, -41.47]
  strides = 0
  private gate = [
    wing.curtain[0] - curtainWidth / 2,
    wing.curtain[2] - 0.024,
    wing.curtain[0] + curtainWidth / 2,
    wing.curtain[2] + 0.024,
  ]
  held = new Set<string>()
  movingX = 0
  movingY = 0
  zoom = false
  torch = false
  beam = new Quaternion()
  strength = 0
  yaw = 0
  pitch = -0.071
  private sway = 0
  private cycle = 0
  private nextStep = 0.206
  private distance = 0
  private height = 1.542
  private speed = 0
  private x = 0
  private z = 0.31
  private rects: number[][]
  constructor(
    public eye: PerspectiveCamera,
    public settings: Settings,
    solids: number[][],
    private sound: Soundscape,
  ) {
    this.rects = [...solids, ...clearances, this.gate, this.flatGate, this.folded, this.door204, this.bucket]
  }
  reset(atStairs = false) {
    this.sitting = false
    this.passageOpen = false
    this.upstairsOpen = false
    this.homeOpen = false
    this.bucketOnFloor = true
    this.duck = false
    this.strides = 0
    this.x = 0.026
    this.z = atStairs ? -32.56 : 0.247
    this.pitch = -0.071
    this.yaw = 0
    this.distance = this.strength = this.sway = this.cycle = this.speed = 0
    this.height = 1.542
    this.torch = false
    this.nextStep = 0.25
    this.stop()
    this.eye.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    this.beam.copy(this.eye.quaternion)
  }
  start207() {
    this.reset(true)
    this.upstairsOpen = true
    this.z = -46.4
    this.eye.position.set(this.x, storey + this.height, this.z)
  }
  start204() {
    this.start207()
    this.homeOpen = true
    this.bucketOnFloor = false
    this.x = 6.481
    this.z = axis
    this.pitch = -0.159
    this.yaw = -Math.PI / 2
    this.eye.position.set(this.x, storey + this.height, this.z)
    this.eye.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    this.beam.copy(this.eye.quaternion)
  }
  startDinner() {
    this.startDoor()
    this.x = 42.91
    this.eye.position.set(this.x, floorY + this.height, this.z)
  }
  startDoor() {
    this.start204()
    this.x = 22.543
    this.pitch = -0.133
    this.eye.position.set(this.x, storey + this.height, this.z)
    this.eye.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
    this.beam.copy(this.eye.quaternion)
  }
  stop() {
    this.zoom = false
    this.held.clear()
    this.movingX = this.movingY = this.speed = 0
  }
  look(dx: number, dy: number) {
    const factor = this.settings.sens * 0.0000208 * (this.zoom ? 0.49 : 1)
    this.pitch = clamp(this.pitch - dy * factor, -1.528, 1.541)
    this.yaw -= dx * factor
  }
  toggle() {
    this.torch = !this.torch
    this.sound.switchTorch()
  }
  private slide(x: number, z: number) {
    const radius = 0.212
    const b = this.bridge
    if (b.done) return
    if (b.supper) {
      if (this.meal) {
        if (canWalk(this.z - axis, threshold - x, this.meal)) this.x = x
        if (canWalk(z - axis, threshold - this.x, this.meal)) this.z = z
      }
      return
    }
    const workshop = b.next && x >= 23.352 && b.stop > 24
    if (
      !workshop &&
      x > 7.49 &&
      this.x > 7.44 &&
      b.stop > 7.7 &&
      (this.x >= 7.64 || Math.abs(z - axis) < 0.237)
    ) {
      // A shoulder can slide along the rail, never over the gaps between boards.
      let offset = z - axis
      x = clamp(x, b.sealed ? Math.min(12.91, this.x) : 0, b.stop)
      if (b.hold) {
        x = clamp(x, 13.19, 14.68)
        offset = Math.max(0.59, offset)
      }
      if (this.x >= 8.14 && x < 8.14 && Math.abs(offset) > 0.214) x = 8.14
      if (this.x >= 8.94 && x < 8.94 && offset < -0.215) x = 8.94
      if (this.x < 8.94 && x >= 8.94 && offset < -0.514) x = 8.937
      if (Math.abs(offset) > 0.343) {
        if (this.x <= 9.75 && x > 9.75) x = 9.75
        if (this.x >= 18.15 && x < 18.15) x = 18.15
        if (offset > 0 && this.x >= 13.164 && this.x <= 14.73) x = clamp(x, 13.164, 14.73)
      }
      if (this.x < 19.71 && x >= 19.71 && Math.abs(offset) > 0.446) x = 19.709
      const span = x > 9.75 && x < 18.15
      const width = x < 8.14 ? 0.21 : span ? 0.343 : x > 19.709 ? 0.446 : 1.407
      z = axis + clamp(offset, x < 8.94 ? -0.203 : -width, x >= 13.164 && x <= 14.73 ? 1.37 : width)
      if (x >= 7.636) {
        this.x = x
        this.z = z
        return
      }
    }
    // Ease a shoulder past the folded gate only while walking through the
    // narrow reveal. Walking sideways still lets the player inspect the latch.
    if (
      this.upstairsOpen &&
      Math.abs(x) < 0.446 &&
      Math.abs(x) > 0.155 &&
      ((z < this.z && z < -32.741 && z > -33.5) || (z > this.z && z < -34.56 && z > -35.281))
    ) {
      x -= Math.sign(x) * Math.min(Math.abs(x) - 0.155, 0.523 * Math.abs(z - this.z))
    }
    for (let i = 0; i < 3; i++) {
      if (this.homeOpen && this.x < 1.23 && x > this.x && x > 0.24 && Math.abs(z + 41.97) < 0.517) {
        z -= clamp(z + 41.97, -0.48 * (x - this.x), 0.48 * (x - this.x))
      }
      if (workshop) {
        x = clamp(x, b.closed ? 24.36 : 23.32, b.stop)
        // An adult can walk up to the lintel, but must duck under the beams.
        if (this.height > 1.16) {
          if (this.x <= 36.19 && x > 36.19) x = 36.19
          if (this.x >= 39.652 && x < 39.652) x = 39.652
        }
        const span =
          x < 24.31
            ? 0.22
            : x < 25.11
              ? 0.251
              : x < 26.92
                ? 1.005
                : x < 34.8
                  ? 2.832
                  : x < 39.4
                    ? 0.326
                    : 1.89
        z = clamp(z, axis - span, axis + span)
      } else {
        x = clamp(
          x,
          z > 0 ? -0.852 : aisleBounds[0] + radius,
          this.homeOpen && z < -39.49 && z > -44.8 ? 7.85 - radius : z > 0 ? 0.883 : aisleBounds[1] - radius,
        )
        z = clamp(z, this.upstairsOpen ? -46.654 : -32.672, 1.499)
      }
      for (const rect of this.rects) {
        if (rect === this.flatGate && this.homeOpen) continue
        if ((rect === this.folded || rect === this.door204) && !this.homeOpen) continue
        if (rect === this.bucket && !this.bucketOnFloor) continue
        if (rect === this.gate && this.passageOpen) continue
        const [x0, z0, x1, z1] = rect
        if (z < z0 - radius || z > z1 + radius || x < x0 - radius || x > x1 + radius) continue
        const dx = x - clamp(x, x0, x1),
          dz = z - clamp(z, z0, z1)
        const d2 = dx * dx + dz * dz
        if (d2 >= radius * radius || d2 < 1e-12) continue
        const scale = radius / Math.sqrt(d2) - 1
        x += dx * scale
        z += dz * scale
      }
    }
    this.x = x
    this.z = z
  }
  target() {
    this.eye.getWorldDirection(dir)
    let nearest: Hotspot | undefined,
      best = Infinity
    const inside = this.homeOpen && this.eye.position.x > 1.267 && this.eye.position.z < -39
    const outside = inside && this.eye.position.x >= 7.86
    const inWorkshop = this.bridge.next && this.eye.position.x > 24.034
    for (const spot of inWorkshop ? tailorItems : outside ? bridgeItems : inside ? roomItems : interactions) {
      const { x, z } = this.eye.position
      if (
        inside &&
        !outside &&
        (!canReach(x, z, spot as (typeof roomItems)[number]) || (spot.id === 'pail' && !this.bucketOnFloor))
      )
        continue
      if (this.homeOpen && spot.id === 'unit' && Math.abs(spot.position[2] + 41.97) < 0.02) continue
      if (spot.id === 'landing' && this.upstairsOpen) continue
      if (spot.position[2] < -33.98 && !this.upstairsOpen) continue
      if ((spot.id === 'tap' || spot.id === 'note' || spot.id === 'scale') && z < -16.03) continue
      if ((spot.id === 'date' || spot.id === 'radio') && (z < -18.32 || x < -1.1)) continue
      if (spot.id === 'curtain' && (Math.abs(x - wing.curtain[0]) > 0.998 || z < -19.86)) continue
      if (
        spot.id === 'notice' &&
        spot.position[2] < -19 &&
        spot.position[2] > -21 &&
        (spot.position[2] < -19.82 ? z > -19.8 : z < -19.8 || z > -18.327)
      )
        continue
      if (spot.id === 'scale' && x < -1.154 && z < -15.5) continue
      // The player can touch any of the hanging strips, including when
      // stopped right against the curtain or crouching at its edge.
      if (spot.id === 'curtain' && Math.abs(dir.z) > 0.1) {
        const t = (wing.curtain[2] - z) / dir.z
        const y = this.eye.position.y + dir.y * t
        if (
          t > 0 &&
          t <= spot.reach &&
          y > 0.03 &&
          y < 2.29 &&
          Math.abs(x + dir.x * t - wing.curtain[0]) <= curtainWidth / 2
        ) {
          return spot
        }
      }
      if (inWorkshop && ((x < 26.87 && spot.position[0] > 27.92) || (x < 39.386 && spot.position[0] > 40)))
        continue
      delta.fromArray(spot.position).sub(this.eye.position)
      if (spot.id === 'peekGap' || spot.id === 'readFrame') {
        const rise = dir.x > 0.02 ? (delta.x * dir.y) / dir.x : 0
        delta.y += clamp(rise - delta.y, -0.516, 0.32)
      }
      if (spot.id === 'cord' || spot.id === 'scale') {
        // Aim at the visible pull, chain or top pan, as well as the original
        // anchor. Clamp the closest point to the actual height of that prop.
        const flatLen = dir.x * dir.x + dir.z * dir.z
        if (flatLen > 0.001) {
          const distance = (dir.x * delta.x + dir.z * delta.z) / flatLen
          const y = dir.y * distance - delta.y
          delta.y += spot.id === 'cord' ? clamp(y, -0.21, 0.53) : clamp(y, 0, 0.305)
        }
      }
      const d = delta.length(),
        along = dir.dot(delta)
      if (d > spot.reach || along <= 0.09) continue
      const miss = Math.sqrt(Math.max(0, d * d - along * along))
      if (miss > spot.radius || miss > d * 0.81) continue
      if (miss < best) {
        nearest = spot
        best = miss
      }
    }
    return nearest
  }
  update(dt: number, time: number, fly: number) {
    const down = (code: string) => Number(this.held.has(code))
    const fast = !!(down('ShiftLeft') + down('ShiftRight'))
    const crouch =
      this.duck ||
      (!this.bridge.supper && this.x > 36.19 && this.x < 39.652) ||
      !!(down('ControlLeft') + down('ControlRight') + down('KeyC'))
    let f = down('KeyW') - down('KeyS') + down('ArrowUp') - down('ArrowDown') + this.movingY
    let s = down('KeyD') - down('KeyA') + this.movingX
    if (down('ArrowLeft')) this.yaw += 1.91 * dt
    if (down('ArrowRight')) this.yaw -= 1.91 * dt
    const meal = this.bridge.supper ? this.meal : undefined
    if (meal?.seated) {
      if (!this.sitting) {
        this.sitting = true
        this.yaw = -Math.PI / 2
        this.pitch = -0.37
        this.duck = false
      }
      if (meal.ask && s < -0.2) meal.shift = true
      if (meal.eating > 10.6 && crouch && meal.guest > 0) meal.under = true
      if (meal.shift && meal.seat < 0.94 && this.pitch < -0.2) this.pitch = damp(this.pitch, -0.081, 4, dt)
      this.x = damp(this.x, threshold - seatZ + 0.17 * meal.lean, 6, dt)
      this.z = damp(this.z, axis + 0.04 - 0.32 * meal.seat, 6, dt)
      if (meal.under && meal.lean < 0.935) this.pitch = damp(this.pitch, -0.32, 5, dt)
      f = s = 0
    } else if (this.sitting) {
      this.sitting = false
      this.duck = false
      this.x = threshold + 1.22
      this.z = axis - 0.21
      this.pitch = -0.132
    }
    const mag = Math.hypot(f, s),
      a = Math.cos(this.yaw),
      b = Math.sin(this.yaw)
    const stride = fast && !crouch ? 0.862 : crouch ? 0.432 : 0.647
    const goal = crouch ? 0.825 : this.zoom ? 0.92 : fast ? 2.973 : 1.609
    this.speed = damp(this.speed, goal * Math.min(1, mag), 18, dt)
    const prevX = this.x,
      prevZ = this.z
    if (mag > 0.002) {
      const step = (dt * this.speed) / mag,
        substeps = Math.ceil((dt * this.speed) / 0.038) || 1
      for (let i = 0; i < substeps; i++)
        this.slide(this.x + ((s * a - f * b) * step) / substeps, this.z - ((f * a + s * b) * step) / substeps)
    }
    const moved = meal?.seated ? 0 : Math.hypot(this.x - prevX, this.z - prevZ)
    const ground = meal ? floorY : heightAt(this.x, this.z)
    this.distance += moved
    this.cycle += (Math.PI * moved) / stride
    if (this.distance > this.nextStep) {
      this.nextStep = this.distance + stride
      this.strides++
      if (this.x > 9.91 && this.x < 18.01) {
        this.bridge.player = time
        this.sound.domestic('timber', [this.x, 2.01, this.z])
      } else if (meal && this.x > threshold)
        this.sound.domestic(this.z > axis + 3 ? 'wetStep' : 'step', [this.x, ground, this.z])
      else if (this.x > 34.884) this.sound.domestic('timber', [this.x, ground, this.z])
      else this.sound.step(ground, fast, crouch)
    }
    const natural = this.settings.sway && !this.zoom
    this.sway = damp(this.sway, natural ? Math.min(1, moved / Math.max(0.001, dt)) : 0, 12, dt)
    const swing = Math.sin(this.cycle) * 0.013 * this.sway
    const wave = Math.cos(this.cycle * 2) * 0.014 * this.sway
    this.height = damp(
      this.height,
      meal?.seated ? 1.158 - 0.68 * meal.lean : crouch ? 1.028 : 1.542,
      10.8,
      dt,
    )
    const rumble = natural ? (Math.exp(-fly * fly) + 1.71 * this.bridge.gust) * Math.sin(time * 78.55) : 0
    this.eye.position.set(
      this.x + a * swing,
      ground + this.height + wave + (natural ? 0.0035 * Math.sin(time * 2.1) : 0) + rumble * 0.0034,
      this.z - b * swing,
    )
    this.eye.rotation.set(this.pitch + rumble * 0.00092, this.yaw, -swing * 0.32, 'YXZ')
    this.eye.fov = damp(this.eye.fov, this.settings.fov * (this.zoom ? 0.5 : 1), 13, dt)
    this.eye.updateProjectionMatrix()
    this.beam.slerp(this.eye.quaternion, 1 - Math.exp(-dt * 15))
    this.strength = damp(this.strength, this.torch ? 1 : 0, 41, dt)
  }
}
