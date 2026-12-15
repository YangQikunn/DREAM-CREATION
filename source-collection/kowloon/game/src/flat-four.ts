import * as T from 'three'
import { group, batch, place, placard, paint, pi, tau, Props, type Obj } from './props'
import { ease, type Meal } from './dinner'
import { supperTable } from './supper-table'
export function flatFour(parent: Obj, h: Props) {
  const root = group(parent),
    room = group(root)
  const { tex, box, ball, rod, ring, cyl, curve, random: r, ao } = h
  const lime = tex('stucco', 0xe5d6b8, 2, 1),
    green = tex('jade', 0x609480, 2, 1),
    wood = tex('wood', 0x814627),
    oak = tex('wood', 0xb27848),
    black = 0x191712,
    gold = 0xb67a34
  const tile = tex('terrazzo', 0xe5dbcd, 3, 3, 28)
  const bulb = new T.MeshBasicMaterial({ color: new T.Color(4, 2.47, 1.27) })
  const red = new T.MeshBasicMaterial({ color: new T.Color(3, 0.086, 0.02) })
  const coal = tex('wood', 0x442218)
  const lamp = (x: number, y: number, z: number, color: number, intensity: number, reach: number) =>
    place(root, new T.PointLight(color, intensity, reach, 1.88), x, y, z)
  box(room, tile, 0, -0.056, -2.39, 4.96, 0.112, 4.78)
  box(room, lime, 0, 2.62, -2.39, 4.98, 0.13, 4.81)
  for (const z of [-0.26, -2.35, -4.55]) box(room, coal, 0, 2.5, z, 4.88, 0.127, 0.116)
  for (let i = 0; i < 6; i++) {
    const x = 1.67 + i * 0.073
    curve(
      room,
      i % 2 ? black : wood,
      [
        [x, 2.52, 0.01],
        [x - 0.08, 2.35, -1.71],
        [x + 0.12, 2.468, -2.54],
        [x, 2.31, -4.8],
      ],
      0.011,
    )
  }
  function wall(x: number, z: number, w: number, a: number) {
    const p = group(room, x, 0, z)
    p.rotation.y = a
    box(p, lime, 0, 1.712, 0, w, 1.72, 0.096)
    box(p, green, 0, 0.458, 0, w, 0.916, 0.108)
    for (const y of [0.059, 0.927]) box(p, coal, 0, y, 0.058, w, y > 0.1 ? 0.033 : 0.105, 0.04)
    ao(p, 0, 0.005, 0.031, w * 1.66, 0.427)
  }
  wall(-2.44, -2.394, 4.86, pi / 2)
  wall(0, -4.79, 4.96, 0)
  wall(2.44, -3.47, 2.64, -pi / 2)
  wall(2.44, -0.35, 0.7, -pi / 2)
  box(room, lime, 2.44, 2.34, -1.42, 0.098, 0.45, 1.5)
  for (const x of [-1, 1]) {
    wall(x * 1.505, 0.028, 1.91, pi)
    box(room, wood, x * 0.565, 1.08, 0.056, 0.139, 2.16, 0.15)
    box(room, oak, x * 0.566, 1.08, 0.131, 0.093, 2.16, 0.059)
  }
  box(room, wood, 0, 2.132, 0.079, 1.34, 0.147, 0.13)
  box(room, lime, 0, 2.36, 0, 1.18, 0.39, 0.12)
  box(room, 0xcfb991, 0.48, 1.066, 0.159, 0.269, 2.057, 0.037)
  for (const z of [-0.697, -2.15]) box(room, wood, 2.406, 1.08, z, 0.171, 2.16, 0.076)
  box(room, wood, 2.4, 2.126, -1.42, 0.171, 0.096, 1.49)
  const door = group(root, -0.524, 0, 0)
  for (let j = 0; j < 6; j++) {
    const x = 0.085 + 0.175 * j
    box(door, j % 2 ? wood : oak, x, 1.069, 0, 0.173, 2.133, 0.062)
    for (let k = 0; k < 23; k++)
      box(door, wood, x + (r() - 0.5) * 0.165, 0.1 + r() * 1.92, 0.032, 0.002, 0.037 + r() * 0.23, 0.001)
  }
  batch(door)
  const boards = [0.242, 0.776, 1.918].map((y, i) => {
    const p = group(root, -0.079, y, 0.078)
    box(p, oak, 0, 0, 0, 1.059, 0.141, 0.061)
    for (const x of [-0.4, -0.207, 0.022, 0.364])
      if (i !== 2 || x < 0.3) ball(p, black, x, 0, 0.032, 0.012, 0.012, 0.007)
    batch(p)
    return p
  })
  // Two closed doors, glazed and cross-barred. Shadows run over both leaves.
  const glass = tex('metal', 0x8b9e89)
  glass.emissiveMap = paint(256, 256, c => {
    const g = c.createRadialGradient(116, 115, 17, 122, 119, 164)
    g.addColorStop(0, '#ffffe4')
    g.addColorStop(1, '#395d51')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 5000; i++) {
      c.fillStyle = '#0c262e21'
      c.fillRect(r() * 256, r() * 256, r() * 3, 1 + r() * 7)
    }
  })
  for (const side of [-1, 1]) {
    const p = group(room, side * 1.101, 0, -4.693)
    box(p, wood, 0, 1.09, 0, 1.17, 2.18, 0.081)
    box(p, glass, 0, 1.431, 0.051, 0.952, 1.213, 0.019)
    for (const i of [-1, 1]) box(p, coal, i * 0.572, 1.112, 0.056, 0.072, 2.221, 0.128)
    for (let i = -4; i <= 4; i++) box(p, wood, i * 0.111, 1.435, 0.074, 0.015, 1.211, 0.023)
    for (let j = 0; j < 5; j++) box(p, coal, 0, 0.835 + j * 0.296, 0.081, 1.014, 0.027, 0.024)
    for (let j = 0; j < 6; j++)
      box(p, coal, 0, 2.225 + j * 0.041, 0.037, 1.055, 0.036, 0.071).rotation.x = 0.38
    box(p, oak, 0, 0.419, 0.037, 0.88, 0.58, 0.039)
    ball(p, gold, -side * 0.428, 0.895, 0.124, 0.037)
  }
  const shrine = group(room, 0, 0, -4.38)
  box(shrine, coal, 0, 0.399, 0, 0.932, 0.798, 0.577)
  for (const s of [-1, 1]) {
    box(shrine, wood, 0.217 * s, 0.344, 0.298, 0.397, 0.515, 0.035)
    box(shrine, wood, 0.217 * s, 0.684, 0.3, 0.396, 0.13, 0.039)
    ball(shrine, gold, 0.217 * s, 0.684, 0.331, 0.016)
  }
  box(shrine, wood, 0, 0.811, 0, 0.99, 0.056, 0.609)
  box(shrine, wood, 0, 1.454, -0.186, 0.99, 1.243, 0.149)
  box(shrine, 0x771812, 0, 1.468, -0.096, 0.806, 1.18, 0.039)
  for (let j = 0; j < 4; j++)
    box(shrine, j === 1 ? gold : wood, 0, 2.03 + 0.041 * j, -0.065, 1.004 + j * 0.026, 0.035, 0.371)
  box(shrine, placard('出入平安', '#ffe697', '#861c08'), 0, 2.083, 0.128, 0.523, 0.093, 0.011)
  box(shrine, placard('福', '#ffca5e', '#ac1607'), 0, 1.526, -0.06, 0.347, 0.347, 0.019).rotation.z = pi / 4
  for (const s of [-1, 1]) {
    box(shrine, wood, s * 0.442, 1.441, 0.031, 0.058, 1.173, 0.056)
    box(
      shrine,
      placard(s > 0 ? '門迎四季福' : '戶納八方財', '#201100', '#cf210f', true),
      s * 0.329,
      1.536,
      -0.057,
      0.112,
      0.896,
      0.021,
    )
    cyl(shrine, 0x9e1a10, s * 0.33, 0.945, 0.174, 0.021, 0.222)
    cyl(shrine, gold, s * 0.33, 0.855, 0.174, 0.059, 0.028)
    ball(shrine, red, s * 0.33, 1.101, 0.174, 0.047, 0.078, 0.047)
    for (const y of [1.046, 1.156]) ring(shrine, gold, s * 0.33, y, 0.174, 0.041, 0.006)
  }
  cyl(shrine, gold, 0, 0.897, 0.172, 0.088, 0.097, 0.06)
  for (let j = 0; j < 7; j++) {
    const x = (j - 3) * 0.015
    rod(shrine, 0x752d15, [x * 0.4, 0.932, 0.159], [x, 1.259, 0.159], 0.0025)
    ball(shrine, red, x, 1.26, 0.159, 0.003)
  }
  for (let i = 0; i < 4; i++)
    ball(shrine, i % 2 ? 0xf09815 : 0xcb4318, -0.24 + i * 0.155, 0.89, 0.049, 0.059, 0.057, 0.061)
  ao(shrine, 0, 0.004, 0, 1.8, 1.5)
  const shrineLight = lamp(0, 1.199, -3.965, 0xff2509, 0.59, 1.67)
  // Date block and stopped wall clock.
  const calendar = tex('wing')
  calendar.map = calendar.map!.clone()
  calendar.map.repeat.set(0.224, 0.285)
  calendar.map.offset.set(0.297, 0.542)
  calendar.map.needsUpdate = true
  box(room, calendar, 1.93, 1.621, -4.701, 0.35, 0.47, 0.018)
  box(room, wood, -1.979, 1.629, -4.714, 0.502, 0.405, 0.039)
  box(room, tex('family'), -1.979, 1.629, -4.687, 0.445, 0.35, 0.011)
  const clock = group(room, -2.338, 1.88, -2.84)
  clock.rotation.y = pi / 2
  ring(clock, wood, 0, 0, 0, 0.213, 0.027).rotation.x = 0
  cyl(clock, 0xe2cc9f, 0, 0, 0, 0.214, 0.026).rotation.x = pi / 2
  for (let i = 0; i < 12; i++) {
    const a = (i * pi) / 6
    box(clock, black, 0.178 * Math.sin(a), 0.178 * Math.cos(a), 0.017, 0.009, 0.031, 0.005).rotation.z = -a
  }
  rod(clock, black, [0, 0, 0.032], [-0.034, -0.167, 0.032], 0.006)
  rod(clock, black, [0, 0, 0.033], [-0.085, -0.082, 0.033], 0.009)
  const tv = group(room, -2.043, 0, -2.917)
  tv.rotation.y = 1.15
  box(tv, wood, 0, 0.344, 0, 0.931, 0.686, 0.522)
  box(tv, coal, 0, 0.966, 0, 0.836, 0.548, 0.481)
  box(tv, black, -0.053, 0.96, 0.245, 0.631, 0.489, 0.035)
  const tube = new T.MeshBasicMaterial({
    map: paint(512, 384, c => {
      const g = c.createLinearGradient(0, 0, 0, 384)
      g.addColorStop(0, '#10194a')
      g.addColorStop(1, '#a7d9dd')
      c.fillStyle = g
      c.fillRect(0, 0, 512, 384)
      for (let j = 0; j < 105; j++) {
        c.fillStyle = '#ffe9b8'
        c.fillRect(r() * 512, r() * 384, 3, 3)
      }
      c.fillStyle = '#ffe299'
      c.font = 'bold 72px serif'
      c.fillText('歡樂滿堂', 103, 209)
      for (let y = 0; y < 384; y += 3) {
        c.fillStyle = '#14233888'
        c.fillRect(0, y, 512, 1)
      }
    }),
  })
  box(tv, tube, -0.053, 0.96, 0.269, 0.59, 0.445, 0.02)
  for (let i = 0; i < 13; i++) box(tv, black, 0.313, 0.78 + i * 0.015, 0.241, 0.106, 0.009, 0.011)
  for (const j of [1.06, 1.158]) cyl(tv, 0x6b5d4e, 0.321, j, 0.252, 0.038, 0.038).rotation.x = pi / 2
  for (let i = 0; i < 2; i++) rod(tv, black, [0, 1.22, 0], [i - 0.5, 1.72, 0.037], 0.003)
  for (let i = -3; i <= 3; i++) box(tv, coal, i * 0.119, 0.35, 0.27, 0.104, 0.576, 0.03)
  const blue = lamp(-1.66, 1.018, -2.39, 0x7dcaff, 0.84, 2.62)
  // Chair, tea cupboard, bottles, ledgers and a wall fan.
  const cabinet = group(room, 2.046, 0, -3.57)
  cabinet.rotation.y = -1.33
  box(cabinet, coal, 0, 0.5, 0, 1.429, 0.999, 0.533)
  for (const j of [-1, 1]) box(cabinet, wood, j * 0.345, 0.527, 0.279, 0.65, 0.869, 0.046)
  for (const y of [1, 1.5, 1.95]) box(cabinet, wood, 0, y, 0, 1.426, 0.052, 0.478)
  for (const s of [-1, 1]) box(cabinet, wood, s * 0.688, 1.489, 0, 0.058, 0.938, 0.458)
  for (let i = 0; i < 21; i++) {
    const x = (i % 11) * 0.119 - 0.595,
      y = i < 11 ? 1.03 : 1.53,
      height = 0.112 + r() * 0.191
    if (i === 5 || i === 6 || i === 7 || i === 8) {
      for (let k = 0; k < 2 + (i % 3); k++)
        cyl(cabinet, 0xbbbfa9, x, y + 0.029 + k * 0.032, 0, 0.059, 0.055, 0.037)
      continue
    }
    if (i === 15 || i === 18 || i === 19) continue
    const col = [0xb5a677, 0x773616, 0x486448, 0xb54219][i % 4]
    cyl(cabinet, col, x, y + height / 2, 0, 0.048, height)
    cyl(cabinet, 0xddbd81, x, y + 0.58 * height, 0, 0.0487, height * 0.45)
    cyl(cabinet, wood, x, y + height, 0, 0.04, 0.036)
  }
  for (let i = 0; i < 9; i++)
    box(cabinet, i % 2 ? 0xbdaf94 : 0xd2bc8b, -0.41, 1.99 + 0.016 * i, 0, 0.44, 0.015, 0.3).rotation.y =
      0.2 * r()
  const fan = group(root, 0, 2.357, -2.551)
  cyl(room, coal, 0, 2.446, -2.551, 0.024, 0.305)
  cyl(fan, 0x526053, 0, 0, 0, 0.104, 0.091)
  for (let i = 0; i < 3; i++) {
    const p = group(fan)
    p.rotation.y = (tau * i) / 3
    box(p, 0x485548, 0.368, 0, 0, 0.614, 0.017, 0.141).rotation.x = 0.153
  }
  batch(fan)
  rod(room, black, [0.41, 2.542, -2.12], [0.41, 2.14, -2.12], 0.008)
  cyl(room, 0x335548, 0.41, 2.144, -2.12, 0.069, 0.126, 0.208)
  ball(room, bulb, 0.41, 2.063, -2.12, 0.056, 0.068, 0.056)
  const key = place(root, new T.SpotLight(0xffcf8d, 5.55, 6, 1.26, 0.58, 1.94), 0.393, 2.004, -2.16)
  place(root, key.target, 0, 0.67, -2.79)
  key.castShadow = true
  key.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 512 : 1024)
  key.shadow.bias = -0.0004
  key.shadow.normalBias = 0.006
  key.shadow.camera.near = 0.045
  key.shadow.camera.far = 6
  const fill = lamp(-0.26, 1.823, -1.19, 0xffd49e, 1.76, 5.1)
  const seam = lamp(0.02, 1.791, 0.787, 0xffb973, 0.52, 2.26)
  batch(room)
  const table = supperTable(root, h)
  let previous: Meal | undefined
  return {
    root,
    update(m: Meal, t: number, close: boolean) {
      door.rotation.y = m.open * 1.6
      boards.forEach((p, i) => {
        const f = ease(m.fall * 1.64 - i * 0.29)
        p.position.y = [0.242, 0.776, 1.918][i] * (1 - f * f) + (0.048 + i * 0.044) * f * f
        p.position.z = 0.078 + (0.152 + i * 0.087) * f
        p.rotation.z = [0.168, -0.24, 0.074][i] * (1 - f)
        p.rotation.x = f * 1.57
      })
      const dim = 1 - ease(m.lights * 3.6)
      glass.emissive.setRGB(0.175, 0.234, 0.181).multiplyScalar(dim * (m.seated ? 1 : 0.36))
      key.shadow.autoUpdate = false
      key.shadow.needsUpdate =
        previous !== m ||
        !key.shadow.map ||
        m.watch ||
        (m.hand < 3.6 && m.hand >= 0) ||
        m.open < 1 ||
        (m.guest > 0 && m.guest < 1) ||
        (m.rice < 1 && m.rice > 0) ||
        m.carrying
      previous = m
      key.intensity = dim * (4.18 + 0.16 * Math.sin(t * 6))
      fill.intensity = dim * 1.48
      shrineLight.intensity = 0.54 * dim
      seam.intensity = 0.46 * dim
      blue.intensity = dim * (0.71 + 0.17 * Math.cos(t * 3.18))
      tube.color.setScalar(dim * (1.21 + 0.21 * Math.sin(t * 7.35)))
      red.color.setRGB(dim * 3, dim * 0.08, dim * 0.013)
      bulb.color.setRGB(dim * 4, dim * 2.46, dim * 1.16)
      fan.rotation.y = t * 2.019
      return table(m, t, close)
    },
  }
}
export function kitchen(p: Obj, h: Props) {
  const { tex, box, ball, cyl, rod, ring, curve } = h
  const w = tex('wood', 0x8c6747),
    lime = tex('ceramic', 0xd3d1be, 2, 1),
    dark = 0x1e1916
  const enamel = 0xc8c5a1,
    metal = tex('metal', 0xc3ccc8, 1, 1, 49)
  box(p, tex('terrazzo', 0xe5dbcd, 1.5, 3), 3.63, -0.057, -2.57, 2.42, 0.114, 4.43)
  box(p, lime, 4.855, 1.27, -2.57, 0.106, 2.59, 4.43)
  box(p, lime, 3.62, 1.27, -4.8, 2.41, 2.57, 0.095)
  box(p, lime, 3.17, 1.27, -0.348, 1.52, 2.59, 0.107)
  box(p, lime, 3.624, 2.611, -2.57, 2.46, 0.105, 4.44)
  box(p, w, 3.66, 0.425, -4.44, 2.36, 0.85, 0.652)
  box(p, metal, 3.66, 0.887, -4.44, 2.36, 0.08, 0.684)
  for (let i = 0; i < 5; i++) {
    box(p, w, 2.766 + i * 0.451, 0.422, -4.103, 0.423, 0.737, 0.046)
    rod(p, dark, [2.696 + i * 0.451, 0.703, -4.04], [2.837 + i * 0.451, 0.703, -4.04], 0.013)
  }
  box(p, w, 2.747, 0.452, -3.223, 0.575, 0.9, 1.642)
  box(p, metal, 2.747, 0.936, -3.223, 0.6, 0.071, 1.687)
  for (let j = 0; j < 2; j++) {
    const z = -2.845 - j * 0.69
    cyl(p, dark, 2.76, 1.008, z, 0.174, 0.066)
    ball(p, dark, 2.76, 1.079, z, 0.217, 0.063, 0.217)
    cyl(p, metal, 2.76, 1.116, z, 0.212, 0.036)
    ball(p, dark, 2.76, 1.168, z, 0.041, 0.028, 0.041)
  }
  for (let j = 0; j < 3; j++) box(p, w, 3.63, 1.35 + j * 0.339, -4.615, 2.24, 0.032, 0.288)
  for (let j = 0; j < 16; j++) {
    const x = 2.71 + j * 0.125
    if (j > 5 && j < 12) {
      for (let k = 0; k < 4; k++) cyl(p, enamel, x, 1.396 + k * 0.037, -4.584, 0.061, 0.058, 0.032)
      continue
    }
    if (j === 1 || j === 13) continue
    cyl(p, j % 3 ? 0x452818 : 0x37624a, x, 1.475, -4.603, 0.043, 0.212)
    cyl(p, 0xdbb77e, x, 1.465, -4.603, 0.044, 0.117)
    cyl(p, 0x9c1d0c, x, 1.608, -4.603, 0.026, 0.052)
    for (let i = 0; i < j % 6; i++) cyl(p, enamel, x, 1.74 + i * 0.033, -4.59, 0.062, 0.051, 0.036)
  }
  const cooker = group(p, 4.193, 0.94, -4.348)
  cyl(cooker, enamel, 0, 0.124, 0, 0.17, 0.251)
  ring(cooker, dark, 0, 0.239, 0, 0.161, 0.014)
  ball(cooker, metal, 0, 0.26, 0, 0.171, 0.047, 0.171)
  ball(cooker, dark, 0, 0.315, 0, 0.05, 0.032, 0.032)
  box(cooker, dark, 0, 0.118, 0.171, 0.119, 0.071, 0.022)
  box(cooker, 0xaf2618, 0, 0.113, 0.192, 0.068, 0.031, 0.03)
  for (const s of [-1, 1]) box(cooker, dark, s * 0.176, 0.207, 0, 0.067, 0.041, 0.083)
  for (let j = 0; j < 4; j++)
    curve(
      p,
      j === 0 ? dark : metal,
      [
        [4.69, 2.22, -0.35],
        [4.68, 2.33, -2.118],
        [4.68 - j * 0.05, 2.31, -4.66],
        [4.68 - j * 0.05, 1.01, -4.659],
      ],
      0.013 + j * 0.005,
    )
  for (let i = 0; i < 4; i++) {
    const z = -2.235 + i * 0.214
    rod(p, metal, [4.701, 1.225, z], [4.701, 1.825, z], 0.014)
    ball(p, i % 2 ? dark : metal, 4.704, 1.202, z, 0.045, 0.109, 0.079)
  }
  rod(p, dark, [4.705, 1.768, -2.356], [4.705, 1.768, -1.438], 0.017)
  for (let i = 0; i < 2; i++) {
    const d = group(p, 4.689, 1.221, -3.387 + 0.426 * i)
    d.rotation.z = pi / 2
    cyl(d, metal, 0, 0, 0, 0.183, 0.034)
    ring(d, dark, 0, 0.021, 0, 0.179, 0.009)
    rod(d, dark, [0, 0.017, 0], [0.354, 0.018, 0], 0.023)
  }
  box(p, placard('小心火種', '#a02115', '#ddd2ac'), 4.787, 1.56, -2.723, 0.546, 0.192, 0.017).rotation.y =
    -pi / 2
  box(p, placard('後巷', '#231d12', '#d5c78d'), 4.368, 2.172, -0.426, 0.38, 0.149, 0.011).rotation.y = pi
  box(p, w, 4.367, 2.374, -0.352, 0.985, 0.462, 0.137)
}
