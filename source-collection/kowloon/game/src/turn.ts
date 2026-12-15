import { MathUtils } from 'three'
import type { Walker } from './walk'
import type { LandingPose } from './landing-render'
const smooth = MathUtils.smoothstep
export class Turn {
  active = false
  private yaw = 0
  private pitch = 0
  private start = 0
  private release = Infinity
  private lens = 68
  private beam = 0
  constructor(private hud: HTMLElement) {}
  begin(w: Walker, t: number) {
    this.active = true
    this.release = Infinity
    this.start = t
    this.yaw = w.yaw
    this.pitch = w.pitch
    this.lens = w.eye.fov
    this.beam = w.strength
    w.stop()
    this.hud.classList.add('turn')
  }
  reset() {
    this.active = false
    this.hud.classList.remove('turn')
    this.hud.style.removeProperty('--matte')
    this.hud.style.removeProperty('--blink')
  }
  update(w: Walker, t: number, p: LandingPose, reduced: boolean) {
    const age = t - this.start
    if (p.arrival > 0 && p.restore >= 1) this.release = Math.min(this.release, t)
    const end = smooth(t - this.release, 0, 1.28)
    const bars = smooth(age, 0.62, 1.74) * (1 - end)
    const a = smooth(age, 0.84, 4.38)
    const angle = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw))
    const move = reduced ? Number(a >= 0.5) : a
    w.stop()
    w.yaw = this.yaw + ((angle < 0 ? -Math.PI : Math.PI) - angle) * move
    w.pitch = this.pitch + (-0.098 - this.pitch) * move - (reduced ? 0 : Math.sin(Math.PI * a) * 0.093)
    if (!reduced) w.pitch -= 0.272 * smooth(p.arrival, 4.3, 6.12) * (1 - smooth(p.arrival, 6.76, 8.9))
    w.eye.rotation.set(w.pitch, w.yaw, 0, 'YXZ')
    w.beam.copy(w.eye.quaternion)
    w.strength = this.beam * (1 - bars)
    w.eye.fov = this.lens * (1 - (reduced ? 0 : 0.087 * bars))
    w.eye.updateProjectionMatrix()
    this.hud.style.setProperty('--matte', bars.toFixed(4))
    this.hud.style.setProperty('--blink', reduced ? String(1 - smooth(Math.abs(a - 0.5), 0.08, 0.22)) : '0')
    if (end === 1) this.reset()
  }
}
