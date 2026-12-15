import * as T from 'three'
import { group, batch, Props, pi } from '../props'
export function tableware(h: Props, parent: T.Group) {
  const bowl = group(parent),
    sticks = group(parent)
  const glaze = new T.MeshPhongMaterial({ color: 0xf6efdc, side: T.DoubleSide, shininess: 56 })
  h.lathe(bowl, glaze, 0, 0, 0, [
    [0, 0],
    [0.034, 0],
    [0.034, 0.01],
    [0.05, 0.019],
    [0.066, 0.044],
    [0.072, 0.071],
    [0.069, 0.071],
    [0.062, 0.044],
    [0.044, 0.024],
    [0, 0.017],
  ])
  for (const y of [0.06, 0.067]) h.ring(bowl, 0x163958, 0, y, 0, 0.069 + (y - 0.06) * 0.25, 0.0017)
  for (let i = 0; i < 10; i++) {
    const p = group(bowl)
    p.rotation.y = (i * pi) / 5
    for (let j = 0; j < 5; j++) {
      const a = j * pi * 0.4
      h.ball(
        p,
        j === 0 ? 0xb44027 : 0x133651,
        0.008 * Math.sin(a),
        0.042 + 0.007 * Math.cos(a),
        0.065 + 0.003 * Math.cos(a),
        0.003,
        0.005,
        0.003,
      ).rotation.z = -a
    }
  }
  h.ball(bowl, 0xeee3c6, 0, 0.067, 0, 0.065, 0.024, 0.065)
  for (let i = 0; i < 320; i++) {
    const a = h.random() * 2 * pi,
      d = Math.sqrt(h.random()) * 0.065
    h.ball(
      bowl,
      i % 2 ? 0xfffada : 0xf6ebcf,
      d * Math.sin(a),
      0.067 + 0.024 * Math.sqrt(1 - (d / 0.065) ** 2),
      d * Math.cos(a),
      0.004,
      0.002,
      0.002,
    ).rotation.y = i
  }
  batch(bowl)
  for (const s of [-1, 1]) {
    h.rod(sticks, 0xc98137, [0, s * 0.0025, 0], [0, s * 0.012, 0.245], 0.0038)
    for (const z of [0.223, 0.23, 0.237])
      h.rod(sticks, 0x7b2e10, [0, s * 0.011, z], [0, s * 0.011, z + 0.003], 0.0042)
  }
  batch(sticks)
  return { bowl, sticks }
}
