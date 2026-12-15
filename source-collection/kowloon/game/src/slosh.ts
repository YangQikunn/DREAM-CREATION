import { Vector4, MathUtils } from 'three'
// Impulse from the change in speed, followed by a damped free surface.
export class Slosh {
  value = new Vector4()
  private x = 0
  private z = 0
  private yaw = 0
  private vx = 0
  private vz = 0
  private ax = 0
  private az = 0
  private time = -1
  private held = false
  private echo = false
  update(t: number, x: number, z: number, yaw: number, held: boolean, gust: number, guest: number) {
    const dt = t - this.time,
      v = this.value
    if (dt <= 0 || dt > 0.15 || Math.hypot(x - this.x, z - this.z) > 1) {
      v.set(0, 0, 0, 0)
      this.ax = this.az = this.vx = this.vz = 0
      this.echo = Math.random() < 0.25
    } else {
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      const turn = MathUtils.clamp(Math.sin(yaw - this.yaw) / dt, -4, 4)
      const vx = held ? ((x - this.x) * c - (z - this.z) * s) / dt - turn * 0.46 : 0
      const vz = held ? ((x - this.x) * s + (z - this.z) * c) / dt - turn * 0.29 : 0
      this.ax -= 0.47 * (vx - this.vx)
      this.az -= 0.47 * (vz - this.vz)
      if (held !== this.held) this.az += 0.87
      this.vx = vx
      this.vz = vz
      const n = Math.ceil(dt * 90),
        h = dt / n
      for (let i = 0; i < n; i++) {
        this.ax += h * (-105 * v.x - 4 * this.ax + gust * Math.sin(11 * t) * 4)
        this.az += h * (-116 * v.y - 4 * this.az)
        v.x = MathUtils.clamp(v.x + h * this.ax, -0.156, 0.156)
        v.y = MathUtils.clamp(v.y + h * this.az, -0.156, 0.156)
      }
      v.z = Math.hypot(v.x, v.y)
      v.w = held && this.echo && x > 10 ? 1 - MathUtils.smoothstep(Math.abs(x - guest), 0.15, 1.32) : 0
    }
    this.held = held
    this.time = t
    this.x = x
    this.z = z
    this.yaw = yaw
  }
}
