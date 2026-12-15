import * as T from 'three'
import { group, batch, paint, pi, tau, Props, type Obj } from './props'
import { ease, type Meal } from './dinner'
export function supperTable(root: Obj, h: Props) {
  const { box, ball, rod, lathe, ring, cyl, random: r, tex, curve, ao } = h
  const wood = tex('wood', 0x985c33),
    cloth = tex('oilcloth', 0xffefdc, 1.66, 1.66, 32)
  const glaze = new T.MeshPhongMaterial({
    color: 0xf5f6eb,
    shininess: 74,
    specular: 0x999999,
    side: T.DoubleSide,
  })
  const blue = 0x1d456a,
    bamboo = 0xaf5e28
  const floral = glaze.clone()
  floral.map = paint(1024, 256, c => {
    c.fillStyle = '#fffbed'
    c.fillRect(0, 0, 1024, 256)
    c.strokeStyle = '#1e4264'
    for (const v of [15, 24, 201, 224]) {
      c.lineWidth = v === 201 ? 9 : 4
      c.beginPath()
      c.moveTo(0, v)
      c.lineTo(1024, v)
      c.stroke()
    }
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(62 + i * 128, 103)
      c.fillStyle = '#14416c'
      for (let j = 0; j < 6; j++) {
        c.rotate(pi / 3)
        c.beginPath()
        c.ellipse(0, 31, 11, 25, 0.19, 0, tau)
        c.fill()
      }
      c.fillStyle = '#af3923'
      c.beginPath()
      c.arc(0, 0, 14, 0, tau)
      c.fill()
      c.restore()
    }
  })
  const stains = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
    map: paint(1024, 1024, c => {
      for (let i = 0; i < 225; i++) {
        const x = 130 + r() * 760,
          y = 130 + r() * 760
        if (Math.hypot(x - 512, y - 512) > 448) continue
        c.fillStyle = i % 3 ? '#7e420e55' : '#904312a0'
        c.beginPath()
        c.ellipse(x, y, r() * 5, r() * 3, r() * pi, 0, tau)
        c.fill()
        if (i % 20 === 0) {
          c.strokeStyle = '#ac5b2266'
          c.lineWidth = 2
          c.beginPath()
          c.arc(x, y, 26, 0, 4.72)
          c.stroke()
        }
      }
    }),
  })
  const frame = group(root),
    top = group(frame, 0, 0.755, -2.71)
  cyl(top, wood, 0, -0.036, 0, 0.697, 0.054)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      rod(top, wood, [i * 0.295, -0.72, j * 0.292], [-i * 0.23, -0.05, j * 0.223], 0.033)
      ao(top, i * 0.295, -0.751, j * 0.292, 0.41, 0.37)
    }
  // A square of printed vinyl hanging over a round folding table.
  const sheet = new T.PlaneGeometry(1.55, 1.55, 78, 78),
    v = sheet.attributes.position
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      z = -v.getY(i),
      d = Math.hypot(x, z),
      a = Math.atan2(x, z),
      over = Math.max(d - 0.707, 0)
    const f = over
      ? (0.708 + 0.035 * ease(over / 0.072) + Math.min(0.035, over * 0.2) * Math.cos(a * 24 + over * 8)) / d
      : 1
    v.setXYZ(i, x * f, 0.001 * Math.sin(x * 56) * Math.sin(z * 33) - over * 0.87, z * f)
  }
  sheet.computeVertexNormals()
  cloth.side = T.DoubleSide
  h.mesh(top, cloth, sheet, 0, 0, 0)
  h.mesh(top, stains, new T.PlaneGeometry(1.39, 1.39), 0, 0.002, 0).rotation.x = -pi / 2
  ao(top, 0, -0.75, 0, 2.9, 2.84)
  const bench = group(root, 0, 0, -1.66)
  for (const i of [-1, 1]) {
    box(bench, wood, 0, 0.43, i * 0.077, 1.46, 0.06, 0.15)
    box(bench, wood, i * 0.565, 0.216, 0, 0.069, 0.42, 0.247)
    box(bench, wood, 0, 0.362, i * 0.104, 1.32, 0.092, 0.04)
    for (const j of [-1, 1]) cyl(bench, 0x503a22, i * 0.565, 0.461, j * 0.083, 0.007, 0.003)
  }
  ao(bench, 0, 0.004, 0, 1.99, 0.84)
  batch(bench)
  for (const [x, z, col] of [
    [0, -3.81, 0xae2216],
    [-1, -2.64, 0x22654a],
    [0.96, -2.69, 0xae2216],
  ]) {
    const chair = group(frame, x, 0.43, z)
    chair.rotation.y = x * 0.27
    box(chair, col, 0, 0, 0, 0.345, 0.052, 0.34)
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        rod(chair, wood, [i * 0.156, -0.43, j * 0.16], [i * 0.116, -0.015, j * 0.116], 0.025)
    ao(chair, 0, -0.425, 0, 0.85, 0.8)
  }
  function bowl(parent: Obj, x: number, z: number, withRice = true) {
    const p = group(parent, x, 0.003, z),
      body = group(p)
    cyl(body, glaze, 0, 0.006, 0, 0.034, 0.012)
    lathe(body, floral, 0, 0, 0, [
      [0.03, 0.009],
      [0.043, 0.014],
      [0.056, 0.025],
      [0.063, 0.042],
      [0.068, 0.062],
      [0.069, 0.069],
    ])
    lathe(body, glaze, 0, 0, 0, [
      [0.069, 0.069],
      [0.065, 0.069],
      [0.061, 0.046],
      [0.055, 0.031],
      [0.044, 0.021],
      [0.029, 0.018],
      [0, 0.018],
    ])
    ring(body, blue, 0, 0.068, 0, 0.067, 0.0017)
    ring(body, blue, 0, 0.009, 0, 0.034, 0.0014)
    batch(body)
    const rice = group(p, 0, 0.015, 0)
    if (withRice) {
      ball(rice, 0xfff3d8, 0, 0.043, 0, 0.061, 0.037, 0.061)
      for (let i = 0; i < 420; i++) {
        const a = r() * tau,
          d = Math.sqrt(r()),
          x = 0.062 * d
        ball(
          rice,
          [0xeddebc, 0xfffbea, 0xf1e3cc, 0xfff7da][i % 4],
          Math.cos(a) * x,
          0.043 + 0.037 * Math.sqrt(1 - d * d) + r() * 0.002,
          Math.sin(a) * x,
          0.0046,
          0.0019,
          0.0022,
        ).rotation.set(r() * 0.65, r() * pi, r() * 0.8)
      }
      batch(rice)
    }
    return { p, rice }
  }
  const at = group(root, 0, 0.755, -2.71)
  const own = bowl(at, -0.185, 0.538),
    extra = bowl(at, 0.235, 0.503)
  for (const [x, z] of [
    [-0.185, 0.538],
    [0.235, 0.503],
    [-0.53, 0.027],
    [0.122, -0.55],
  ])
    ao(top, x, 0.003, z, 0.26, 0.245)
  bowl(top, -0.53, 0.027)
  bowl(top, 0.122, -0.55)
  function sticks(p: Obj, x: number, z: number, a: number) {
    const g = group(p, x, 0.009, z)
    g.rotation.y = a
    for (let i = 0; i < 2; i++) {
      const u = i * 0.014
      rod(g, bamboo, [u, 0, -0.12], [u + 0.002, 0, 0.12], 0.004)
      for (let j = 0; j < 3; j++)
        rod(g, 0x6a1c0a, [u + 0.002, 0, 0.084 + j * 0.009], [u + 0.002, 0, 0.088 + j * 0.009], 0.0041)
    }
    ao(g, 0.006, -0.005, 0.004, 0.059, 0.334)
  }
  const restingSticks = group(at)
  sticks(restingSticks, -0.047, 0.545, 0.058)
  batch(restingSticks)
  const spare = group(at, 0.368, 0, 0.433)
  sticks(spare, 0, 0, 0.34)
  batch(spare)
  sticks(top, -0.532, -0.122, pi / 2)
  sticks(top, -0.01, -0.54, pi)
  // Oval platters and a shallow pool of hot oil.
  const oil = new T.MeshPhongMaterial({ color: 0x491f09, shininess: 38, specular: 0xa79b78 })
  const fat = new T.MeshPhongMaterial({ color: 0xc07727, specular: 0xaaaa88, shininess: 59 })
  const plate = (x: number, z: number, a: number, scale: number) => {
    const p = group(top, x, 0.002, z)
    p.rotation.y = a
    const dish = group(p)
    dish.scale.x = scale
    lathe(dish, glaze, 0, 0, 0, [
      [0, 0.001],
      [0.069, 0.001],
      [0.091, 0.013],
      [0.117, 0.031],
      [0.115, 0.034],
      [0.09, 0.019],
      [0.068, 0.009],
      [0, 0.009],
    ])
    ring(dish, blue, 0, 0.032, 0, 0.114, 0.0019)
    ring(dish, 0x75a7b5, 0, 0.029, 0, 0.109, 0.001)
    cyl(dish, oil, 0, 0.013, 0, 0.089, 0.009, 0.07)
    for (let i = 0; i < 84; i++) {
      const a = r() * tau,
        d = 0.04 + r() * 0.047,
        v = 0.0006 + 0.0027 * r()
      ball(dish, fat, d * Math.sin(a), 0.01759, d * Math.cos(a), v, 0.00034, v)
    }
    ao(dish, 0, 0, 0, 0.374, 0.354)
    return p
  }
  const fish = plate(-0.078, 0.212, 0.113, 1.98)
  ball(fish, 0xd4b395, 0, 0.049, 0, 0.128, 0.035, 0.062)
  for (let j = 0; j < 15; j++)
    for (let k = -6; k <= 6; k++) {
      const x = (j - 7) * 0.014 + (k % 2) * 0.006,
        z = k * 0.0082
      const v = 1 - (x / 0.128) ** 2 - (z / 0.062) ** 2
      if (v > 0)
        ball(
          fish,
          [0x998b65, 0xbdb295, 0x8a826b, 0xe4cfab][Math.floor(r() * 4)],
          x,
          0.049 + 0.033 * Math.sqrt(v) + r() * 0.002,
          z,
          0.0108,
          0.0024,
          0.0082,
        ).rotation.y = 0.36
    }
  const cheek = tex('stucco', 0xada184)
  ball(fish, cheek, -0.126, 0.049, 0.001, 0.051, 0.031, 0.046)
  ball(fish, cheek, -0.164, 0.039, 0.001, 0.025, 0.016, 0.025)
  curve(
    fish,
    0x372514,
    [
      [-0.186, 0.044, 0.013],
      [-0.179, 0.05, 0.001],
      [-0.167, 0.055, -0.009],
    ],
    0.0019,
    7,
  )
  for (let i = 0; i < 3; i++)
    curve(
      fish,
      i === 0 ? 0x59422d : 0xbea98b,
      [
        [-0.122 + i * 0.004, 0.064, -0.031],
        [-0.112 + i * 0.004, 0.078, -0.007],
        [-0.115 + i * 0.004, 0.076, 0.019],
        [-0.131 + i * 0.004, 0.055, 0.041],
      ],
      0.0013,
      9,
    )
  for (let j = 0; j < 18; j++) {
    const a = (j - 8.5) * 0.073
    rod(
      fish,
      j % 2 ? 0x996138 : 0xd89e6a,
      [0.101, 0.04, 0],
      [0.178 - 0.013 * Math.cos(a * 4.7), 0.039 + 0.003 * Math.sin(j), 0.076 * a],
      0.0026,
    )
    rod(
      fish,
      0xc6ac77,
      [-0.102 + j * 0.011, 0.041, 0.042],
      [-0.082 + j * 0.011, 0.037, 0.069 - Math.abs(j - 8) * 0.0012],
      0.0014,
    )
  }
  for (let i = 0; i < 45; i++) {
    const x = (r() - 0.5) * 0.246,
      z = (r() - 0.5) * 0.122
    const y = 0.088 - 0.028 * (x / 0.123) ** 2 - 0.031 * (z / 0.061) ** 2
    const g = group(fish, x, Math.max(0.022, y), z)
    g.rotation.y = r() * tau
    curve(
      g,
      [0x224b18, 0x93ac3c, 0x97ab51, 0xc34110, 0xeee5aa][i % 5],
      [
        [-0.032, -0.012, -0.009],
        [0, 0, 0.003],
        [0.031, -0.011, 0.014],
      ],
      0.00164,
      5,
    )
  }
  ball(fish, 0xe3d7bc, -0.147, 0.076, 0.01, 0.012, 0.005, 0.012)
  ball(fish, 0x262017, -0.147, 0.08, 0.01, 0.006, 0.004, 0.006)
  for (const i of [-1, 1]) {
    ball(fish, 0x835234, 0.141, 0.035, i * 0.015, 0.049, 0.008, 0.018).rotation.y = -i * 0.41
    ball(fish, 0x876340, -0.067, 0.04, i * 0.057, 0.045, 0.004, 0.013).rotation.y = -i * 0.33
  }
  for (let i = 0; i < 52; i++) {
    const x = (r() - 0.5) * 0.191,
      z = (r() - 0.5) * 0.062,
      y = 0.091 - 0.026 * (x / 0.11) ** 2 + r() * 0.015
    curve(
      fish,
      [0x39611b, 0xe6b359, 0x708225, 0xf5dc8c, 0xab250a][i % 5],
      [
        [x - 0.034, y - 0.014, z - 0.025],
        [x, y, z],
        [x + 0.035, y - 0.009, z + 0.036 * r()],
      ],
      0.0023,
      6,
    )
  }
  const pork = plate(-0.248, -0.088, -0.13, 1.08)
  ball(pork, 0xb77647, 0, 0.033, 0, 0.088, 0.022, 0.084)
  for (let i = 0; i < 215; i++) {
    const a = r() * tau,
      d = Math.sqrt(r())
    ball(
      pork,
      [0x9a4d23, 0xb98357, 0xd29459, 0xe4ac78][i % 4],
      0.082 * d * Math.sin(a),
      0.033 + 0.02 * Math.sqrt(1 - d * d),
      0.078 * d * Math.cos(a),
      0.009,
      0.005,
      0.007,
    )
  }
  for (let j = 0; j < 33; j++) {
    const a = r() * tau,
      d = 0.034 + r() * 0.045
    ring(
      pork,
      j % 2 ? 0x456016 : 0x899c31,
      Math.sin(a) * d,
      0.061 - 0.017 * (d / 0.079) ** 2,
      Math.cos(a) * d,
      0.003,
      0.0014,
    ).rotation.x = pi * 0.5 + r() * 0.4
  }
  ball(pork, 0xf27709, 0, 0.053, 0.002, 0.032, 0.022, 0.032)
  const greens = plate(0.232, 0.039, -0.4, 1.17)
  for (let i = 0; i < 74; i++) {
    const q = group(greens, (r() - 0.5) * 0.105, 0.026 + i * 0.00078, (r() - 0.5) * 0.077)
    q.rotation.y = r() * 1.57
    curve(
      q,
      i % 2 ? 0x94ad36 : 0x547d19,
      [
        [-0.068, -0.019, 0],
        [0, 0, 0.003],
        [0.061, -0.013, 0.008],
      ],
      0.0034,
      5,
    )
    ball(q, [0x375b0b, 0x48701c, 0x203c0b][i % 3], 0.03, 0.003, 0.005, 0.037, 0.007, 0.016).rotation.x =
      r() * 1.7
  }
  for (let i = 0; i < 69; i++) {
    const a = r() * tau,
      d = r() * 0.093
    ball(
      greens,
      i % 5 ? 0xb1b947 : 0xe0b974,
      d * Math.cos(a),
      0.098 - 0.056 * (d / 0.093) ** 2,
      d * Math.sin(a),
      0.006,
      0.002,
      0.003,
    ).rotation.y = r() * pi
  }
  const soup = group(top, 0.014, 0, -0.227)
  lathe(soup, glaze, 0, 0, 0, [
    [0, 0.002],
    [0.072, 0.002],
    [0.101, 0.031],
    [0.122, 0.097],
    [0.117, 0.098],
    [0.096, 0.036],
    [0, 0.018],
  ])
  ring(soup, blue, 0, 0.096, 0, 0.12, 0.002)
  cyl(soup, 0xc27b2a, 0, 0.077, 0, 0.111, 0.009)
  ao(soup, 0, 0.003, 0, 0.385, 0.39)
  for (let i = 0; i < 66; i++) {
    const a = r() * tau,
      d = Math.sqrt(r()) * 0.101
    ball(
      soup,
      i % 6 === 0 ? 0xe9bb64 : 0xf4bc41,
      Math.sin(a) * d,
      0.082,
      Math.cos(a) * d,
      r() * 0.005 + 0.001,
      0.0005,
      r() * 0.006 + 0.002,
    )
  }
  for (let i = 0; i < 4; i++)
    ball(
      soup,
      i % 2 ? 0xcb6012 : 0xf2dc9e,
      0.046 * Math.cos(i * 2),
      0.071,
      0.057 * Math.sin(i * 2),
      0.024,
      0.019,
      0.021,
    )
  rod(soup, glaze, [0.06, 0.066, -0.018], [0.152, 0.14, -0.015], 0.009)
  const ripple = ring(at, 0xe69d42, 0.014, 0.084, -0.227, 0.092, 0.0009)
  const bottle = group(top, -0.388, 0, -0.358)
  lathe(bottle, 0x361409, 0, 0, 0, [
    [0, 0],
    [0.041, 0],
    [0.043, 0.116],
    [0.034, 0.142],
    [0.017, 0.156],
    [0.016, 0.201],
  ])
  cyl(bottle, 0xffc456, 0, 0.073, 0, 0.0434, 0.071)
  cyl(bottle, 0xc7250c, 0, 0.206, 0, 0.022, 0.032)
  cyl(bottle, 0xb5230e, 0, 0.077, 0, 0.044, 0.042)
  ao(bottle, 0, 0.002, 0, 0.214, 0.22)
  const tea = group(top, 0.382, 0.005, -0.345)
  ball(tea, 0x894022, 0, 0.069, 0, 0.094, 0.065, 0.091)
  cyl(tea, 0x883617, 0, 0.129, 0, 0.059, 0.015)
  ball(tea, 0x74371b, 0, 0.145, 0, 0.016)
  ring(tea, 0x703018, 0.095, 0.076, 0, 0.05, 0.009).rotation.x = 0
  curve(
    tea,
    0x8c4727,
    [
      [-0.05, 0.05, 0],
      [-0.104, 0.078, 0],
      [-0.149, 0.136, 0],
    ],
    0.016,
  )
  ao(tea, 0, -0.001, 0, 0.286, 0.296)
  for (const [x, z] of [
    [-0.4, 0.359],
    [0.491, 0.146],
    [0.302, -0.206],
  ]) {
    lathe(top, glaze, x, 0, z, [
      [0, 0.002],
      [0.028, 0.002],
      [0.038, 0.068],
      [0.035, 0.068],
      [0.026, 0.009],
      [0, 0.009],
    ])
    cyl(top, oil, x, 0.053, z, 0.0334, 0.002)
    ring(top, blue, x, 0.068, z, 0.037, 0.0015)
    ao(top, x, 0.002, z, 0.14, 0.13)
  }
  batch(frame)
  const vapour = new T.SpriteMaterial({
    map: h.shadeMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.1,
    blending: T.AdditiveBlending,
  })
  const fog = paint(128, 128, c => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'white')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  vapour.map = fog
  const steam = Array.from({ length: 28 }, () => {
    const o = new T.Sprite(vapour.clone())
    at.add(o)
    return o
  })
  const flies = [ball(at, 0x120701, 0, 0, 0, 0.004), ball(at, 0x160900, 0, 0, 0, 0.003)]
  return (m: Meal, t: number, close: boolean) => {
    const slide = ease(m.hand / 1.85)
    extra.p.visible = m.hand >= 0
    extra.p.position.set(
      0.235 + 0.89 * (1 - slide),
      0.003 + 0.126 * (1 - slide) + Math.sin(t * 28) * 0.004 * Math.sin(m.guest * pi),
      0.503 - 0.12 * (1 - slide),
    )
    const tug = ease((m.guest - 0.12) / 0.71)
    spare.position.z = 0.433 + 0.046 * tug
    spare.rotation.y = -0.26 * tug
    bench.position.z = -1.66 + 0.029 * tug
    bench.rotation.z = -m.guest * 0.021
    restingSticks.visible = !m.watch
    own.p.visible = !m.leave && !m.watch
    own.rice.scale.y = Math.max(0.016, m.rice)
    ripple.scale.setScalar(0.18 + 0.79 * ((t * 0.73) % 1))
    steam.forEach((v, i) => {
      const f = (t * 0.43 + i * 0.157) % 1
      v.position.set(
        (i % 2 ? -0.06 : 0.014) + 0.054 * Math.cos(i + f * 3) + 0.074 * f * f,
        0.085 + f * 0.36,
        (i % 2 ? 0.21 : -0.22) + 0.04 * Math.sin(i + f * 4),
      )
      v.scale.set(0.045 + f * 0.146, 0.12 + f * 0.1, 1)
      v.material.opacity = 0.021 * Math.sin(pi * f)
    })
    flies.forEach((v, i) =>
      v.position.set(
        0.23 * Math.cos(t * 4 + i),
        0.14 + 0.06 * Math.sin(t * 6) + Number(close) * 0.51,
        0.11 * Math.sin(t * 3 + i),
      ),
    )
    return extra.p
  }
}
