import * as T from 'three'
import { Props, place, group, batch, pi } from './props'
import { threshold, local, floorY, ease, type Meal } from './dinner'
import { axis } from './crossing'
import { flatFour } from './flat-four'
import { wash } from './wash'
import { puppet, silhouette, opacity, reachingArm } from './figure/actor'
import { tableware } from './figure/tableware'
import { silhouettes } from './guest'

export function feast(scene: T.Scene, library: Map<string, T.Texture>) {
  const h = new Props(library)
  const root = group(scene, threshold, floorY, axis)
  root.rotation.y = -pi / 2
  root.visible = false
  const dining = flatFour(root, h),
    rear = wash(root, h)
  const wall = silhouettes(root, h),
    ghost = silhouette(),
    man = puppet(ghost.layer, ghost.ink, 0)
  man.root.position.set(...local(-0.28, 0, -1.66))
  man.root.rotation.y = root.rotation.y
  const tools = group(root, -0.28, 0, -1.66)
  tools.visible = false
  const { bowl, sticks } = tableware(h, tools)
  const reach = reachingArm()
  const grip = new T.Vector3()
  let amount = 0
  const ambient = place(root, new T.HemisphereLight(0xe5f8ff, 0xffac6e, 0.29), 0, 2, 0)
  const torch = place(root, new T.SpotLight(0xfff1cc, 0, 6, 0.52, 0.72), 0, 0, 0)
  root.add(torch.target)
  const toy = group(root, -0.24, 0.048, -2.37)
  h.ball(toy, 0xbda16a, 0, 0, 0, 0.022, 0.023, 0.154)
  h.box(toy, 0xdab672, 0, 0.005, 0.008, 0.282, 0.012, 0.047)
  h.box(toy, 0xa12a13, 0, 0.015, 0.119, 0.101, 0.009, 0.027)
  h.box(toy, 0xb5250c, 0, 0.034, 0.112, 0.009, 0.051, 0.037)
  h.rod(toy, 0x563519, [-0.063, 0.026, -0.15], [0.063, -0.026, -0.15], 0.007)
  toy.rotation.y = 0.64
  batch(toy)
  const prints = group(root)
  for (const side of [-1, 1]) {
    const p = group(prints, -0.017 + side * 0.088, 0.007, -2.413 + side * 0.052)
    p.rotation.y = -side * 0.12
    h.ball(p, 0x24180e, 0, 0, 0, 0.054, 0.004, 0.089)
    h.ball(p, 0x271b12, 0, 0, 0.093, 0.041, 0.004, 0.049)
    for (let i = 0; i < 5; i++)
      h.ball(p, 0x26190e, (i - 2) * 0.02, 0, -0.096 + i * 0.003, 0.011, 0.004, 0.018)
    h.ao(p, 0, 0.002, 0, 0.267, 0.408)
  }
  batch(prints)
  const carry = group(root)
  h.lathe(carry, 0xe4dfd0, 0, 0, 0, [
    [0, 0],
    [0.033, 0],
    [0.057, 0.022],
    [0.069, 0.065],
    [0.065, 0.065],
    [0.053, 0.025],
    [0.031, 0.009],
    [0, 0.009],
  ])
  for (const y of [0.056, 0.062]) h.ring(carry, 0x194c76, 0, y, 0, 0.068, 0.0015)
  batch(carry)
  return {
    root,
    drawHand(gl: T.WebGLRenderer, eye: T.Camera) {
      if (amount <= 0) return
      const V = T.Vector3
      reach(
        gl,
        eye,
        root,
        grip,
        new V(0.077, 0.034, -0.012),
        new V(0.234, 0.065, -0.048),
        new V(0.242, 0.147, -0.105),
        amount,
      )
    },
    update(gl: T.WebGLRenderer, eye: T.PerspectiveCamera, m: Meal, t: number, strength: number) {
      root.visible = true
      const x = eye.position.z - axis,
        z = threshold - eye.position.x
      const inRear = x > 2.21 && z > 3.01
      const dim = 1 - m.lights
      dining.root.visible = !inRear || m.watch
      rear.root.visible = true
      rear.update(m)
      const extra = dining.update(m, t, z < -1)
      const pull = ease((m.hand - 2.12) / 1.19)
      amount = ease(m.hand / 0.28) * (1 - pull)
      if (amount > 0) {
        root.worldToLocal(extra.getWorldPosition(grip))
        grip.x += 0.056 + 0.78 * pull
        grip.y += 0.049 + 0.185 * pull
        grip.z += 0.025
      }
      prints.visible = m.guest > 0 || m.leave
      toy.visible = prints.visible
      carry.visible = m.carrying
      if (m.carrying) {
        const point = new T.Vector3(0.182, -0.214, -0.349).applyQuaternion(eye.quaternion).add(eye.position)
        carry.position.set(point.z - axis, point.y - floorY, threshold - point.x)
        carry.rotation.y = eye.rotation.y + pi / 2
      }
      ambient.intensity = 0.29 * dim * (1 - m.blink)
      torch.position.set(x, eye.position.y - floorY, z)
      const dir = eye.getWorldDirection(new T.Vector3())
      torch.target.position.copy(torch.position).add(new T.Vector3(dir.z, dir.y, -dir.x))
      torch.intensity = 3.85 * strength * dim
      wall(gl, m, t)
      if (inRear && m.watch) {
        const { watch, windowRT, sash } = rear
        // A small parallax shift preserves the sight line as the player leans.
        watch.position.set(
          ...local(0.647 + (x - 3.101) * 0.285, 1.546 + (eye.position.y - floorY - 1.542) * 0.32, -0.335),
        )
        watch.lookAt(...local(-0.116, 1.012, -2.061))
        const turn = ease((m.final - 14.9) / 2.2)
        man.pose('eat', 0, true, {
          look: { yaw: m.replay.yaw * (1 - turn), pitch: m.replay.pitch * (1 - turn) },
          // Complete five bites and leave the sticks at rest before the knocks.
          bite: 0.5 - 0.5 * Math.cos(Math.min(10 * pi, m.final * 2.36)),
          turn: -2.18 * turn,
          rise: m.rise,
        })
        tools.visible = true
        bowl.position.copy(man.bowl)
        sticks.position.copy(man.tip)
        sticks.quaternion.setFromUnitVectors(
          new T.Vector3(0, 0, 1),
          man.gripPoint.clone().sub(man.tip).normalize(),
        )
        sash.visible = false
        gl.setRenderTarget(windowRT)
        gl.render(scene, watch)
        ghost.draw(gl, watch, opacity * dim)
        tools.visible = false
        sash.visible = true
        dining.root.visible = false
      }
      if (inRear && dir.z > 0.11) rear.reflect(gl, scene, eye, m)
    },
  }
}
