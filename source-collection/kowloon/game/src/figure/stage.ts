import { tableware } from './tableware'
import * as T from 'three'
import { group, place, paint, batch, Props, pi } from '../props'
import { flatFour, kitchen } from '../flat-four'
import { mealPose } from '../dinner'
import { loadAsset } from '../assets'
import { puppet, silhouette, cast, type Motion } from './actor'

export async function textures() {
  const library = new Map<string, T.Texture>()
  const loader = new T.TextureLoader()
  const surfaces = ['stucco', 'jade', 'wood', 'metal']
  const photos = ['quilt', 'oilcloth', 'ceramic', 'family', 'terrazzo', 'wing']
  await Promise.all(
    [...surfaces, ...surfaces.map(x => x + '-nr'), ...photos].map(async name => {
      const path = 'compact/' + (photos.includes(name) ? 'photographs/' : 'materials/') + name + '.webp'
      const t = await loadAsset(path, url => loader.loadAsync(url))
      if (!name.endsWith('-nr')) t.colorSpace = T.SRGBColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 4
      library.set(name, t)
    }),
  )
  return library
}

// A plaster measuring wall in the garment workshop. The marks are in
// world metres; all four subjects stand the same distance from the camera.
function fittingRoom(scene: T.Scene, h: Props) {
  const { box, rod, tex, random: r } = h
  const wall = group(scene)
  box(wall, tex('stucco', 0xe2d9bc, 3, 2), 0, 3.42, -0.82, 9, 5, 0.15)
  box(wall, tex('jade', 0x8cb9a5, 4, 1), 0, 0.47, -0.82, 9, 0.94, 0.15)
  box(wall, tex('wood', 0x243531, 6, 1), 0, 0.055, -0.71, 9, 0.11, 0.074)
  box(wall, tex('terrazzo', 0x93a8a0, 7, 6), 0, -0.08, 0, 10, 0.16, 8)
  const ruler = paint(3072, 1536, c => {
    c.scale(640, 640)
    for (let j = 0; j < 2350; j++) {
      c.fillStyle = j % 3 ? '#452c1810' : '#181b1118'
      c.fillRect(r() * 4.8, r() * 2.4, 0.0009 + r() * 0.003, r() ** 6 * 0.57)
    }
    for (let i = 10; i <= 210; i++) {
      const y = 2.4 - i * 0.01
      c.fillStyle = i > 96 ? '#271f16c9' : '#f3eaccdd'
      for (const s of [-1, 1]) {
        const x = 2.4 + 0.54 * s
        c.fillRect(
          x,
          y,
          s * (i % 10 === 0 ? 0.091 : i % 5 === 0 ? 0.055 : 0.021),
          i % 10 === 0 ? 0.003 : 0.0015,
        )
        if (i % 10 === 0) {
          c.font = 'bold 0.034px monospace'
          c.textAlign = s === 1 ? 'left' : 'right'
          c.fillText(String(i), x + s * 0.11, y + 0.012)
        }
      }
      if (i % 10 === 0) {
        c.fillStyle = '#25251f40'
        c.fillRect(0.24, y, 4.32, 0.0017)
      }
    }
    c.fillStyle = '#862f21d9'
    c.font = 'bold 0.09px serif'
    c.fillText('永 興 製 衣', 1.1, 0.57)
    c.font = '0.036px monospace'
    c.fillText('WING HING   /   204', 1.1, 0.635)
    for (let i = 0; i < 8000; i++) c.clearRect(r() * 4.8, r() * 2.4, r() * 0.006, r() * 0.006)
  })
  const marks = new T.MeshPhongMaterial({ map: ruler, transparent: true, depthWrite: false })
  h.mesh(wall, marks, new T.PlaneGeometry(4.8, 2.4), 0, 1.2, -0.739).castShadow = false
  const pipe = tex('metal', 0x685741)
  for (const x of [-1.84, -1.77, 1.74]) {
    rod(wall, pipe, [x, 0, -0.64], [x, 2.8, -0.64], 0.028)
    for (const y of [0.2, 1.04, 1.79, 2.18]) rod(wall, pipe, [x, y, -0.64], [x, y + 0.05, -0.64], 0.038)
  }
  for (let i = 0; i < 10; i++) box(wall, tex('wood', 0x473a2e), 2.05 + i * 0.21, 1.2, -0.7, 0.19, 2.4, 0.05)
  batch(wall)
  // Warm overhead pool, cool light from the side window.
  const light = place(scene, new T.SpotLight(0xffe7b6, 8, 6, 1, 0.88, 1.7), 0.28, 2.49, 0.85)
  place(scene, light.target, 0, 1.05, -0.73)
  place(scene, new T.PointLight(0x88cfc4, 2.35, 4), -1.33, 1.35, 0.28)
  scene.add(new T.HemisphereLight(0xf1f4ff, 0x988565, 1.12))
  scene.background = new T.Color(0x171c19)
  scene.fog = new T.FogExp2(0x182320, 0.056)
}

export type Room = 'dinner' | 'studio' | 'line'
export function stage(library: Map<string, T.Texture>) {
  const room = new T.Scene(),
    studio = new T.Scene(),
    props = new T.Scene()
  const view = new T.PerspectiveCamera(44, 1, 0.025, 16)
  const h = new Props(library)
  const flat = flatFour(room, h)
  const rear = group(room)
  kitchen(rear, h)
  batch(rear)
  place(room, new T.PointLight(0xa0d5d0, 1.3, 3.15), 3.65, 1.76, -1.75)
  room.add(new T.HemisphereLight(0xe5f8ff, 0xffac6e, 0.35))
  const meal = { ...mealPose(), open: 1, fall: 1, seated: true }
  fittingRoom(studio, h)
  const shadow = silhouette()
  const actors = cast.map((_, i) => {
    const player = puppet(shadow.layer, shadow.ink, i)
    const base = group(props),
      tools = group(base)
    const { bowl, sticks } = tableware(h, tools)
    const seat = group(base)
    const wood = h.tex('wood', 0x894126)
    h.box(seat, wood, 0, 0.431, 0, 0.408, 0.058, 0.335)
    for (const x of [-0.16, 0.16])
      for (const z of [-0.118, 0.118]) h.rod(seat, wood, [x, 0.412, z], [x * 1.14, 0, z * 1.14], 0.026)
    batch(seat)
    const contact = h.ao(base, 0, 0.004, 0, 0.88, 0.71)
    return { player, base, tools, bowl, sticks, seat, contact }
  })
  // Render opaque scenery, handheld objects, and finally the actor.
  // Separating the props keeps moving tableware out of the static shadow map.
  props.add(new T.HemisphereLight(0xffe8ca, 0xcfaa92, 1.55))
  place(props, new T.DirectionalLight(0xffe7bf, 1.85), 1, 3, 1)
  const target = new T.Vector3()
  return function render(
    gl: T.WebGLRenderer,
    mode: Room,
    id: number,
    action: Motion,
    u: number,
    density: number,
    yaw: number,
    tilt: number,
    zoom: number,
  ) {
    const dining = mode === 'dinner',
      line = mode === 'line'
    const atTable = action === 'eat' || action === 'sit',
      serve = action === 'serve'
    view.aspect = gl.domElement.width / gl.domElement.height
    const portrait = view.aspect < 0.85
    const size = actors[id].player.scale
    const x = serve ? 0.86 : atTable ? 0.15 : 0.48,
      z = serve ? -1.951 : atTable ? -1.671 : -1.16
    actors.forEach(({ player, base, tools, bowl, sticks, seat, contact }, i) => {
      const { root, scale } = player
      root.visible = base.visible = line || i === id
      if (!root.visible) return
      root.position.set(line ? (i - 1.5) * 0.744 : dining ? x : 0, 0, dining ? z : 0)
      root.rotation.y = dining ? (serve ? 0.78 : atTable ? 0 : pi + 0.46) : pi - 0.51 + yaw
      player.pose(action, u, dining)
      base.position.copy(root.position)
      base.rotation.copy(root.rotation)
      seat.visible = !dining && atTable
      contact.visible = !dining || !atTable
      tools.scale.setScalar(scale)
      bowl.visible = serve || action === 'eat'
      bowl.position.copy(player.bowl)
      sticks.visible = action === 'eat'
      sticks.position.copy(player.tip)
      sticks.quaternion.setFromUnitVectors(
        new T.Vector3(0, 0, 1),
        player.gripPoint.clone().sub(player.tip).normalize(),
      )
    })
    const offset = portrait ? 0.06 : 0.028
    if (dining) {
      const baseAngle = serve ? -1.17 : atTable ? 0.74 : 1.15
      const angle = baseAngle + yaw * (serve ? 0.53 : atTable ? 0.85 : 0.39)
      const distance = serve ? 1.93 : atTable ? 1.56 : 1.82
      const level = atTable ? 0.478 + 0.411 * size : 0.86 * size
      target.set(
        x + (atTable && !portrait ? 0.21 : 0),
        level + offset + (serve ? 0.085 : 0),
        z - (atTable ? 0.199 : serve ? 0.19 : 0),
      )
      view.position.set(
        x + distance * Math.sin(angle),
        level + (atTable ? 0.34 : serve ? 0.34 : 0.16) + tilt,
        z + distance * Math.cos(angle),
      )
      // Avoid crossing furniture and walls while orbiting a confined room.
      view.position.z = Math.min(-0.15, view.position.z)
      view.position.x = T.MathUtils.clamp(view.position.x, -1.64, 2.14)
      view.fov = (atTable ? 45 : serve ? 58 : 69) * (portrait ? 1.32 : 1) * zoom
      flat.update(meal, u * 9, true)
    } else {
      const height = line ? 1.8 : action === 'eat' ? 0.46 + 0.84 * size : 1.73 * size
      target.set(0, height * (0.45 - offset * 0.48), 0)
      const depth = Math.max(
        height * (portrait ? 2.42 : line ? 2.16 : 2.19),
        ((line ? 3.45 : 1.03) / view.aspect) * 1.36,
      )
      view.position.set(0, height * 0.56 + tilt, depth)
      view.far = Math.max(16, depth + 6)
      view.fov = 42 * zoom
    }
    view.lookAt(target)
    view.updateProjectionMatrix()
    gl.render(dining ? room : studio, view)
    gl.autoClear = false
    gl.render(props, view)
    shadow.draw(gl, view, density)
  }
}
