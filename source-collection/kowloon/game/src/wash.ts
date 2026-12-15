import * as T from 'three'
import { group, batch, place, placard, paint, pi, Props, type Obj } from './props'
import { ease, type Meal } from './dinner'
import { kitchen } from './flat-four'
import { puppet, silhouette, opacity } from './figure/actor'
import { frosted } from './guest'
export function wash(parent: Obj, h: Props) {
  const root = group(parent),
    p = group(root),
    { tex, box, ball, cyl, ring, curve, rod, ao, random: r } = h
  const tile = tex('ceramic', 0xe6edd7, 1.7, 1.24),
    oak = tex('wood', 0x855b39),
    green = tex('jade', 0x66967e),
    rust = tex('rust', 0x985438),
    dark = 0x171718
  const metal = tex('metal', 0xd3dfd5, 1, 1, 68),
    wall = tex('flake', 0xb4ba9e),
    bulb = new T.MeshBasicMaterial({ color: new T.Color(2.3, 3.4, 2.87) })
  const back = group(root)
  kitchen(p, h)
  const light = (x: number, y: number, z: number, c: number, n: number, d: number) =>
    place(root, new T.PointLight(c, n, d, 1.87), x, y, z)
  const cook = light(3.61, 2.14, -2.56, 0xe2edca, 3.16, 4.67),
    alley = light(4.31, 2.22, 1.23, 0xffa957, 1.29, 3.97),
    bath = light(4.136, 2.07, 4.73, 0xbceade, 2.49, 4.01)
  box(p, tex('asphalt', 0x686e65, 1, 4, 67), 4.37, -0.073, 1.46, 0.96, 0.146, 3.62)
  box(p, wall, 4.37, 2.461, 1.45, 1.02, 0.087, 3.65)
  box(p, wall, 4.874, 1.25, 1.45, 0.127, 2.51, 3.65)
  box(p, wall, 3.844, 1.25, 1.45, 0.127, 2.51, 3.65)
  const brick = tex('cement', 0xa54c32)
  for (let j = 0; j < 17; j++)
    for (let i = 0; i < 12; i++) {
      const z = -0.18 + i * 0.279 + (j % 2) * 0.14
      box(p, brick, 3.91, j * 0.129 + 0.064, z, 0.031, 0.12, 0.27)
    }
  box(p, dark, 4.723, 0.001, 1.478, 0.142, 0.018, 3.52)
  for (let i = 0; i < 65; i++) box(p, metal, 4.723, 0.021, -0.311 + i * 0.054, 0.135, 0.015, 0.017)
  for (let i = 0; i < 11; i++) {
    const x = 3.969 + i * 0.073
    curve(
      p,
      i % 3 === 0 ? rust : dark,
      [
        [x, 2.38, -0.51],
        [x + 0.022, 2.14 + r() * 0.22, 0.95],
        [x - 0.016, 2.22 + r() * 0.16, 2.21],
        [x, 2.366, 3.43],
      ],
      0.009 + r() * 0.021,
    )
  }
  for (let i = 0; i < 3; i++) {
    const z = -0.006 + i * 0.134
    cyl(p, i === 0 ? rust : metal, 4.043, 1.205, z, 0.047, 2.401)
    for (const y of [0.13, 1.82, 2.14]) cyl(p, dark, 4.043, y, z, 0.058, 0.055)
    box(p, green, 4.738, 1.66 - i * 0.299, 0.132, 0.126, 0.239, 0.233)
    box(p, dark, 4.662, 1.686 - i * 0.299, 0.132, 0.038, 0.081, 0.159)
    for (let j = 0; j < 4; j++)
      box(p, 0xd9c5a5, 4.639, 1.692 - i * 0.299, 0.079 + 0.035 * j, 0.009, 0.037, 0.022)
  }
  for (const [x, z, sign] of [
    [4.78, 1.55, '廁所'],
    [3.956, 2.53, '雜物房'],
  ] as const) {
    box(p, oak, x, 1.032, z, 0.078, 2.052, 0.813)
    const side = x > 4 ? -1 : 1
    for (let j = 0; j < 6; j++)
      box(p, x > 4 ? green : oak, x + side * 0.041, 1.017, z - 0.323 + j * 0.129, 0.025, 2.012, 0.123)
    for (const y of [0.27, 1.201, 1.881]) box(p, oak, x + side * 0.061, y, z, 0.046, 0.103, 0.748)
    box(p, placard(sign, '#171a18', '#dfddbe'), x + side * 0.064, 1.581, z, 0.247, 0.123, 0.02).rotation.y =
      (side * pi) / 2
    ball(p, metal, x + side * 0.105, 1.078, z + 0.274, 0.042)
  }
  box(p, oak, 3.961, 1.547, 1.233, 0.077, 1.06, 1.28)
  const lit = new T.MeshBasicMaterial({ color: 0xffd096 })
  box(p, lit, 4.002, 1.547, 1.233, 0.027, 0.961, 1.19)
  for (let j = 0; j < 7; j++) box(p, metal, 4.045, 1.547, 0.691 + j * 0.177, 0.021, 1.061, 0.016)
  for (const y of [1.26, 1.811]) box(p, rust, 4.052, y, 1.233, 0.024, 0.02, 1.211)
  for (let i = 0; i < 3; i++) {
    const z = 2.29 + i * 0.28
    const sheet = group(p, 4.61, 2.304, z)
    sheet.rotation.y = 0.24
    for (let j = 0; j < 6; j++)
      box(
        sheet,
        i === 0 ? green : i === 1 ? tile : oak,
        j * 0.027,
        -0.279,
        (j % 2) * 0.013,
        0.035,
        0.56 + 0.017 * r(),
        0.018,
      ).rotation.y = j % 2 ? 0.46 : -0.46
  }
  box(p, tile, 3.59, -0.045, 4.792, 2.61, 0.09, 3.31)
  box(p, wall, 3.59, 2.598, 4.792, 2.61, 0.112, 3.31)
  box(p, tile, 2.291, 1.264, 4.792, 0.099, 2.564, 3.31)
  box(back, tile, 4.878, 1.264, 4.792, 0.071, 2.564, 3.31)
  box(p, tile, 3.59, 1.264, 6.43, 2.61, 2.564, 0.112)
  box(p, tile, 3.101, 0.491, 3.156, 1.634, 0.982, 0.094)
  box(p, wall, 3.101, 2.31, 3.156, 1.634, 0.517, 0.095)
  for (const s of [-1, 1]) box(p, tile, 3.101 + s * 0.716, 1.508, 3.156, 0.199, 1.147, 0.098)
  // At a grazing angle on the window pipe, normal mapping can produce a
  // black tile in the bloom pass. Keep its rust colour and smooth normals.
  const windowPipe = rust.clone()
  windowPipe.normalMap = null
  for (const z of [3.478, 5.814, 5.988]) {
    cyl(p, z === 3.478 ? windowPipe : rust, 2.455, 1.273, z, 0.048, 2.57)
    for (const y of [0.19, 1, 1.69, 2.398]) cyl(p, metal, 2.455, y, z, 0.066, 0.077)
  }
  box(p, oak, 2.698, 0.512, 6.063, 0.723, 1.013, 0.519)
  for (let i = 0; i < 5; i++)
    cyl(p, i % 2 ? 0xb62417 : 0x477693, 2.68, 1.096 + i * 0.052, 6.035, 0.237, 0.118, 0.197)
  const steel = 0x898f84
  // Pressed steel sink, raised rim, waste pipe and a wall tap.
  box(p, metal, 4.57, 0.732, 4.78, 0.513, 0.071, 1.121)
  for (const x of [4.295, 4.795]) box(p, metal, x, 0.831, 4.78, 0.043, 0.179, 1.12)
  for (const z of [4.24, 5.32]) box(p, metal, 4.554, 0.831, z, 0.541, 0.179, 0.041)
  for (const x of [4.29, 4.805]) rod(p, steel, [x, 0.923, 4.218], [x, 0.923, 5.34], 0.018)
  curve(
    p,
    metal,
    [
      [4.56, 0.719, 4.78],
      [4.568, 0.252, 4.787],
      [4.771, 0.24, 4.78],
      [4.817, 0.045, 4.78],
    ],
    0.036,
  )
  curve(
    p,
    steel,
    [
      [4.812, 1.13, 4.782],
      [4.59, 1.13, 4.782],
      [4.565, 1.058, 4.782],
    ],
    0.024,
  )
  rod(p, steel, [4.689, 1.13, 4.782], [4.689, 1.216, 4.782], 0.014)
  rod(p, 0x9b2712, [4.689, 1.217, 4.72], [4.689, 1.217, 4.844], 0.012)
  for (const z of [4.119, 5.452]) box(back, oak, 4.773, 1.494, z, 0.077, 1.075, 0.067)
  for (const y of [0.985, 2.004]) box(back, oak, 4.773, y, 4.78, 0.077, 0.066, 1.37)
  for (let j = 0; j < 4; j++)
    cyl(p, j % 2 ? 0x9f5472 : 0xb9c68d, 4.714, 1.012, 5.014 + j * 0.074, 0.032, 0.182)
  for (const [x, y, z] of [
    [4.535, 2.137, 4.78],
    [3.59, 2.42, -2.47],
    [4.34, 2.391, 1.38],
  ])
    rod(p, bulb, [x, y, z - 0.421], [x, y, z + 0.421], 0.019)
  batch(p)
  batch(back)
  const bucket = group(root, 2.72, 0.004, 5.3)
  cyl(bucket, 0xbc2014, 0, 0.198, 0, 0.189, 0.395, 0.148)
  ring(bucket, 0xbf1206, 0, 0.394, 0, 0.19, 0.013)
  cyl(bucket, 0x45261b, 0, 0.4, 0, 0.179, 0.004)
  curve(
    bucket,
    metal,
    [
      [-0.19, 0.309, 0],
      [-0.162, 0.46, 0],
      [0, 0.54, 0],
      [0.162, 0.46, 0],
      [0.19, 0.309, 0],
    ],
    0.006,
  )
  ao(bucket, 0, 0, 0, 0.72, 0.72)
  batch(bucket)
  const bowl = group(root, 4.56, 0.771, 4.78)
  cyl(bowl, 0xe2decf, 0, 0.041, 0, 0.071, 0.078, 0.036)
  ring(bowl, 0x113b58, 0, 0.079, 0, 0.07, 0.003)
  const dipper = group(root, 4.36, 1.124, 4.81)
  cyl(dipper, 0xc42914, 0, 0, 0, 0.109, 0.121, 0.089)
  rod(dipper, 0xb9210b, [0, 0.024, 0], [-0.306, 0.024, 0], 0.015)
  const water = new T.MeshPhongMaterial({
    color: 0x66817e,
    transparent: true,
    opacity: 0.57,
    depthWrite: false,
    shininess: 95,
    specular: 0xf2fffa,
  })
  const level = new T.Mesh(new T.CircleGeometry(0.063, 36), water)
  level.rotation.x = -pi / 2
  bowl.add(level)
  const surface = new T.Mesh(new T.CircleGeometry(0.178, 48), water)
  surface.position.y = 0.404
  surface.rotation.x = -pi / 2
  bucket.add(surface)
  const tube = new T.CylinderGeometry(0.011, 0.006, 0.24, 12, 28, true)
  const stream = new T.Mesh(tube, water)
  stream.frustumCulled = false
  root.add(stream)
  const pos = tube.getAttribute('position'),
    base = pos.clone()
  const glass = frosted(h),
    fog = frosted(h)
  const shutter = group(root, 3.101, 1.519, 3.237)
  box(shutter, glass, 0, 0, 0, 1.293, 1.132, 0.039)
  for (let i = -1; i <= 1; i++) box(shutter, metal, i * 0.633, 0, 0.033, 0.047, 1.13, 0.043)
  for (const y of [-0.553, 0.548]) box(shutter, metal, 0, y, 0.032, 1.362, 0.045, 0.047)
  box(shutter, oak, -0.546, -0.171, 0.059, 0.04, 0.235, 0.05)
  for (const y of [0.954, 2.103]) box(p, oak, 3.101, y, 3.263, 1.458, 0.073, 0.137)
  const windowRT = new T.WebGLRenderTarget(896, 760),
    mirrorRT = new T.WebGLRenderTarget(768, 768)
  const sash = h.mesh(
    root,
    new T.MeshBasicMaterial({ map: windowRT.texture }),
    new T.PlaneGeometry(1.331, 1.135),
    3.101,
    1.519,
    3.163,
  )
  const mirror = group(root, 4.723, 1.494, 4.78)
  mirror.rotation.y = -pi / 2
  const plane = new T.PlaneGeometry(1.315, 1.016)
  const silver = new T.ShaderMaterial({
    uniforms: { image: { value: mirrorRT.texture } },
    vertexShader:
      'varying vec4 clip;void main(){clip=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=clip;}',
    fragmentShader:
      'varying vec4 clip;uniform sampler2D image;void main(){gl_FragColor=texture2D(image,vec2(.5)+.5*clip.xy/clip.w*vec2(-1.,1.))*vec4(.71,.82,.72,1.);}',
  })
  h.mesh(mirror, silver, plane, 0, 0, 0)
  const grime = paint(512, 384, c => {
    for (let i = 0; i < 7000; i++) {
      const x = r() * 512,
        y = r() * 384
      if (Math.min(x, 512 - x, y, 384 - y) > r() ** 4 * 69) continue
      c.fillStyle = i % 2 ? '#1b1311e0' : '#70401dbb'
      c.fillRect(x, y, r() * 8, r() * 9)
    }
  })
  h.mesh(
    mirror,
    new T.MeshBasicMaterial({ map: grime, transparent: true, depthWrite: false }),
    plane,
    0,
    0,
    0.006,
  )
  h.mesh(mirror, fog, plane, 0, 0, 0.003)
  // The child belongs only to the silvered side of the glass.
  const ghost = silhouette()
  const room = group(ghost.layer)
  room.position.copy(parent.position)
  room.rotation.copy(parent.rotation)
  const child = puppet(room, ghost.ink, 3)
  child.root.rotation.y = -pi / 2
  const camera = new T.PerspectiveCamera(),
    watch = new T.PerspectiveCamera(51, 1.17, 0.035, 8)
  return {
    root,
    watch,
    sash,
    windowRT,
    update(m: Meal) {
      const power = 1 - m.lights
      cook.intensity = 3.16 * (1 - ease(m.lights * 3 - 0.51))
      alley.intensity = 1.29 * (1 - ease(m.lights * 3 - 1.21))
      bath.intensity = 2.49 * (1 - m.blink) * (1 - ease(m.lights * 3 - 2))
      bulb.color.setRGB(2.3, 3.4, 2.87).multiplyScalar(power * (1 - m.blink))
      lit.color.setScalar(0.89 * power)
      bucket.visible = m.pail
      bowl.visible = m.sink
      dipper.visible = m.pour >= 0 && m.pour < 1.73
      dipper.rotation.z = -ease(m.pour / 0.55) * 1.34
      stream.visible = m.pour > 0.38 && m.pour < 1.62
      const fill = ease((m.pour - 0.4) / 1.24)
      level.visible = fill > 0
      level.position.y = 0.017 + 0.056 * fill
      level.scale.setScalar(0.61 + 0.39 * fill)
      if (stream.visible) {
        const angle = -dipper.rotation.z
        const x = 4.36 + 0.109 * Math.cos(angle) + 0.061 * Math.sin(angle)
        const y = 1.124 - 0.109 * Math.sin(angle) + 0.061 * Math.cos(angle)
        const flow = 0.24 + 0.76 * Math.sin(fill * pi)
        for (let i = 0; i < pos.count; i++) {
          const f = 0.5 - base.getY(i) / 0.24
          const radius = flow * (1 + 0.13 * Math.sin(f * 43 - m.pour * 37))
          pos.setXYZ(
            i,
            x + (4.56 - x) * f + base.getX(i) * radius,
            y + (0.771 + level.position.y - y) * f * f,
            4.81 - 0.03 * f + base.getZ(i) * radius,
          )
        }
        pos.needsUpdate = true
        tube.computeVertexNormals()
      }
      shutter.position.x = 3.101 + m.sash * 1.261
      glass.emissive.setScalar(m.wipe > 0 && !m.child ? 0.225 * (1 - m.lights) : 0.026)
      fog.opacity = 0.94 - 0.877 * m.wipe
      sash.visible = m.watch
    },
    reflect(gl: T.WebGLRenderer, scene: T.Scene, eye: T.PerspectiveCamera, m: Meal) {
      // Reflect in the vertical plane at x=4.723 of the washroom. World Z is
      // the normal here. Hide the wall behind the silver on this pass only.
      camera.copy(eye, false)
      camera.position.z = 2 * (-40.92 + 4.723) - eye.position.z
      const dir = eye.getWorldDirection(new T.Vector3())
      dir.z *= -1
      camera.lookAt(camera.position.clone().add(dir))
      back.visible = mirror.visible = false
      gl.setRenderTarget(mirrorRT)
      gl.render(scene, camera)
      if (m.child > 0.01) {
        child.root.position.set(3.214, (m.child - 1) * 1.7, 4.486)
        child.pose('stand', 0, false, { duck: 1 - m.childY })
        ghost.draw(gl, camera, opacity * m.child)
      }
      mirror.visible = back.visible = true
    },
  }
}
