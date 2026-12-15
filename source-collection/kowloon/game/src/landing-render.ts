import { Matrix4, Vector3, MathUtils, type PerspectiveCamera, type Mesh } from 'three'
import { mealPose } from './dinner'
import { sewingPose } from './tailor'
import { machines, workProps } from './machine-plan'
import { crossingPose } from './crossing'
import { tenement } from './plan'

export function landingPose() {
  return {
    bridge: crossingPose(),
    sewing: sewingPose(),
    meal: mealPose(),
    gate: 0,
    rotation: 0,
    wet: 0,
    red: 0,
    visitor: -2,
    arrival: -100,
    restore: 1,
    door: 0,
    back: 0,
    tv: true,
    rock: 0,
    bucket: 'floor' as 'floor' | 'carried' | 'placed' | 'basin',
    fanOn: true,
  }
}
export type LandingPose = ReturnType<typeof landingPose>
export class LandingRender {
  fanAngle = 0
  pose = landingPose()
  private parts = new Map<string, Mesh[]>()
  private seatAxis = new Vector3(Math.sin(2.17), 0, Math.cos(2.17))
  private matrix = new Matrix4()
  private shift = new Matrix4()
  bind(name: string, mesh: Mesh) {
    if (!this.parts.has(name)) this.parts.set(name, [])
    this.parts.get(name)!.push(mesh)
  }
  private transform(name: string, x: number, y: number, z: number, angle: number, scale = false) {
    const m = this.matrix.makeTranslation(x, y, z)
    m.multiply(
      scale
        ? this.shift.makeScale(angle, 1, 1)
        : name === 'homeFan'
          ? this.shift.makeRotationX(angle)
          : this.shift.makeRotationY(angle),
    )
    m.multiply(this.shift.makeTranslation(-x, -y, -z))
    this.assign(name)
  }
  private assign(name: string) {
    const m = this.matrix
    for (const part of this.parts.get(name) ?? []) {
      part.matrix.copy(m)
      part.matrixWorldNeedsUpdate = true
    }
  }
  update(time: number, eye: PerspectiveCamera) {
    const pose = this.pose
    const m = this.matrix,
      b = this.shift
    this.transform('door204', 1.025, 0, -42.472, Math.min(1, pose.door * 1.39) * 1.581)
    const fold = Math.max(0, (pose.door - 0.235) / 0.765)
    m.makeTranslation(0, 0, -41.465)
      .multiply(b.makeScale(1, 1, 1 - 0.884 * fold))
      .multiply(b.makeTranslation(0, 0, 41.465))
    this.assign('gate204')
    this.transform('diningFan', 3.279, 0, -42.4, this.fanAngle)
    const bway = pose.bridge
    this.transform(
      'backDoor',
      7.814,
      0,
      -41.36,
      (1 - bway.open) * 0.205 * pose.back * (1 - bway.chain) + 1.562 * bway.open,
    )
    m.makeTranslation(7.675, 3.394, -40.458)
      .multiply(b.makeRotationX(-1.51 * bway.chain))
      .multiply(b.makeTranslation(-7.675, -3.394, 40.458))
    this.assign('doorChain')
    m.makeTranslation(1.986, 1.98, -43.545)
      .multiply(b.makeRotationAxis(this.seatAxis, pose.rock))
      .multiply(b.makeTranslation(-1.986, -1.98, 43.545))
    this.assign('rocker')
    const w = pose.sewing
    this.transform('farLeaf', 23.974, 0, -41.392, 1.545 * w.leaf)
    if (eye.position.x > 20) {
      for (const { index: i, yaw, wheel, treadle } of machines) {
        const angle = w.spin[i - 1],
          direction = Math.cos(yaw)
        for (const [id, point, turn] of [
          ['wheel', wheel, direction * angle],
          ['treadle', treadle, 0.132 * direction * Math.sin(angle * 0.5)],
        ] as const) {
          const [x, y, z] = point
          m.makeTranslation(x, y, z)
            .multiply(b.makeRotationX(turn))
            .multiply(b.makeTranslation(-x, -y, -z))
          this.assign(id + i)
        }
        m.makeTranslation(0, 0.0165 * Math.sin(angle), 0)
        this.assign('needle' + i)
      }
      this.transform('workFan', ...workProps.fan, w.blade)
      for (let i = 0; i < 2; i++) {
        const x = 40.958 + i * 0.164
        m.makeTranslation(x, 4.38, -42.407)
          .multiply(b.makeRotationZ(-w.reel * (1 + i * 0.17)))
          .multiply(b.makeTranslation(-x, -4.38, 42.407))
        this.assign('reel' + i)
      }
      for (let i = 0; i < 6; i++) {
        const f = MathUtils.clamp((w.paper - i * 0.41) / 2.814, 0, 1)
        const x = 29.8 + i * 0.475,
          z = Math.sin(i * 5) * 0.56,
          k = Math.sin(f * Math.PI)
        m.makeTranslation(x + 0.84 * f, 0.012 + k * (0.368 + i * 0.21), z + 0.47 * k * Math.sin(f * 8 + i))
          .multiply(b.makeRotationY(f * 8 + i))
          .multiply(b.makeRotationX(f * Math.PI * 4))
          .multiply(b.makeTranslation(-x, -0.012, -z))
        this.assign('offcut' + i)
      }
      const n = Math.max(0, w.nail),
        fall = MathUtils.clamp((n - 0.704) / 0.632, 0, 1),
        bounce = Math.max(0, n - 1.336)
      m.makeTranslation(
        43.729 - 0.117 * MathUtils.smoothstep(n, 0, 0.704) - 0.358 * fall,
        5.365 - 1.919 * fall * fall + 0.089 * Math.abs(Math.sin(bounce * 14)) * Math.exp(-bounce * 5),
        -40.636,
      )
        .multiply(
          b.makeRotationZ(
            -fall * Math.PI * 4 - 0.17 * Math.sin(n * 37) * Math.min(n, 1) * Math.exp(-bounce * 5),
          ),
        )
        .multiply(b.makeTranslation(-43.729, -5.365, 40.636))
      this.assign('lastNail')
    }
    if (pose.bucket === 'basin') m.makeTranslation(26.199 - 6.72, 0.016, -40.09 + 41.685)
    else if (pose.bucket === 'floor') m.identity()
    else if (pose.bucket === 'placed') m.makeTranslation(0.633, 0, 0.078)
    else {
      const p = eye.position
      const outside = p.x > 7.62
      const bob = Math.exp(-3.5 * Math.max(0, time - bway.player))
      // Tuck the bucket along the rail rather than crossing the tubes.
      let dx = 0,
        dz = 0
      if (outside) {
        const a = eye.rotation.y
        const x = p.x + 0.421 * Math.cos(a) - 0.525 * Math.sin(a)
        const z = p.z - 0.421 * Math.sin(a) - 0.525 * Math.cos(a)
        dx = w.leaf < 0.63 && p.x < 24 ? Math.min(0, 23.57 - x) : 0
        const inBay = MathUtils.smoothstep(x, 13.1, 13.42) * (1 - MathUtils.smoothstep(x, 14.44, 14.79))
        const dist = Math.max(0, 9.98 - x, x - 17.94)
        const clearance = 0.301 + MathUtils.smoothstep(dist, 0, 0.452) * 1.021
        dz = MathUtils.clamp(z, -40.92 - clearance, -40.92 + clearance + inBay * 1.016) - z
        if (x > 19.64) dz = MathUtils.clamp(z, x < 24.31 ? -41.18 : -41.723, x < 24.31 ? -40.68 : -39.943) - z
      }
      m.makeTranslation(p.x + dx, Math.max(2.044, p.y - 1.071), p.z + dz)
        .multiply(b.makeRotationY(eye.rotation.y))
        .multiply(
          b.makeTranslation(
            outside ? 0.421 : 0.296,
            0.013 * Math.sin(4.17 * time),
            outside ? -0.525 : -0.555,
          ),
        )
        .multiply(b.makeRotationX((bob * 0.132 + bway.gust * 0.093) * Math.sin(time * 11.65)))
        .multiply(b.makeRotationZ(0.023 * Math.sin(3.22 * time)))
        .multiply(b.makeTranslation(-6.72, -1.98, 41.685))
    }
    this.assign('pail')
    this.transform('homeFan', ...tenement.fan, pose.rotation)
    this.transform('hinge', -0.591, 0, -33.69, 1.582 * Math.min(1, pose.gate * 1.62))
    this.transform(
      'accordion',
      0.588,
      0,
      0,
      1 - 0.846 * Math.min(1, Math.max(0, (pose.gate - 0.183) / 0.817)),
      true,
    )
  }
}
