import { Slosh } from './slosh'
import { Broadcast } from './broadcast'
import { projectResidents } from './figure/projection'
import { feast } from './feast'
import { Loft } from './tailor-render'
import { stairwellOutage } from './hall-lights'
import { BridgeWeather } from './bridge-render'
import { LandingRender } from './landing-render'
import { storey } from './plan'
import { MarketRender } from './market-render'
import { loadAsset, pool } from './assets'
import { Atmosphere } from './atmosphere'
import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { vertex, fragment, finish, fullscreenVertex } from './surfaces'
import type { Layout } from './level'

const photos = new Set([
  'ming',
  'workshop',
  'entry',
  'family',
  'oilcloth',
  'quilt',
  'terrazzo',
  'residence',
  'signs',
  'paper',
  'flats',
  'shelves',
  'street',
  'roadend',
  'market',
  'ceramic',
  'wing',
])
const porous = new Set(['cement', 'jade', 'stucco', 'metal', 'rust', 'flake', 'shutter', 'porcelain'])
const strengths: Record<string, number> = {
  wet: 1.1,
  stucco: 1.03,
  metal: 1.04,
  wood: 0.7,
  cement: 1.6,
  jade: 1.06,
  shutter: 0.628,
}
const mirrorY = new T.Matrix4().makeScale(1, -1, 1)

async function load<T>(path: string, mode: 'json' | 'gzip'): Promise<T> {
  return loadAsset('scene/' + path, async url => {
    const res = await fetch(url)
    if (!res.ok) throw new Error(path + ' ' + res.status)
    if (mode === 'json') return await res.json()
    const unpacked = res.body!.pipeThrough(new DecompressionStream('gzip'))
    return (await new Response(unpacked).arrayBuffer()) as T
  })
}
export class AlleyRenderer {
  dinner!: ReturnType<typeof feast>
  landing = new LandingRender()
  market: MarketRender
  gl: T.WebGLRenderer
  scene = new T.Scene()
  eye = new T.PerspectiveCamera(68, 1, 0.035, 340)
  reflection = new T.PerspectiveCamera()
  flash = new T.PerspectiveCamera(55, 1, 0.056, 13)
  color: T.WebGLRenderTarget
  water: T.WebGLRenderTarget
  shadow: T.WebGLRenderTarget
  depthMaterial = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
  private interiors = new T.Color(0.05, 0.061, 0.045)
  private sky = new T.Color(0.408, 0.578, 0.674)
  private unlit = new T.Color(0.00029, 0.00055, 0.00068)
  private backdrop = new T.Color()
  private screen: FullScreenQuad
  cut = 0
  private broadcast = new Broadcast()
  programme = ''
  slosh = new Slosh()
  room = new T.Vector4(1, 1, 1, 0)
  haunting = new T.Vector4()
  private common = {
    uWater: { value: this.slosh.value },
    uRoom: { value: this.room },
    uHaunt: { value: this.haunting },
    uProgramme: { value: this.broadcast.texture },
    uBridge: { value: new T.Vector4() },
    uPeek: { value: 0 },
    uFanAngle: { value: 0 },
    uCloth: { value: new T.Vector3() },
    uFoot: { value: new T.Vector4() },
    uCross: { value: new T.Vector4() },
    uOutage: { value: new T.Vector3(-100, 1, 0) },
    uDoor: { value: 0 },
    uDiningTV: { value: 1 },
    uHouse: { value: new T.Vector4() },
    uMarketMap: { value: null as T.Texture | null },
    uCircuit: { value: 1 },
    uLightmap: { value: null as T.Texture | null },
    uReflection: { value: null as T.Texture | null },
    uShadow: { value: null as T.Texture | null },
    uGrime: { value: null as T.Texture | null },
    uScreen: { value: null as T.Texture | null },
    uTime: { value: 0 },
    uSize: { value: new T.Vector2() },
    uLamp: { value: 0 },
    uFlicker: { value: 1 },
    uTv: { value: 1 },
    uChannel: { value: 1 },
    uResidents: { value: null as T.Texture | null },
    uVisitor: { value: 0 },
    uCut: { value: 0 },
    uBeamMatrix: { value: new T.Matrix4() },
    uFlash: { value: new T.Vector3() },
    uExposure: { value: 0.89 },
    uSource: { value: Array.from({ length: 7 }, () => new T.Vector4()) },
    uPower: { value: Array.from({ length: 7 }, () => new T.Vector3()) },
  }
  private lights: { p: T.Vector3; r2: number; c: T.Vector3; d2: number; switched: boolean }[] = []
  private batches: { motion?: string; zone: number; material: string; mesh: T.Mesh }[] = []
  channel = 1
  visitor = -10
  reducedFlicker = false
  private loft = new Loft(this.scene)
  private weather = new BridgeWeather(this.scene)
  private atmosphere = new Atmosphere(this.scene)
  fly = 10
  layout!: Layout
  quality = 1
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new T.WebGLRenderer({
      canvas,
      alpha: false,
      powerPreference: 'high-performance',
      antialias: false,
    })
    const half = this.gl.extensions.has('EXT_color_buffer_float')
    this.gl.info.autoReset = false
    const type = half ? T.HalfFloatType : T.UnsignedByteType
    this.market = new MarketRender(this.scene, type)
    this.color = new T.WebGLRenderTarget(1, 1, {
      type,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    })
    this.water = new T.WebGLRenderTarget(1, 1, { type })
    this.shadow = new T.WebGLRenderTarget(768, 768, {
      depthTexture: new T.DepthTexture(768, 768, T.UnsignedIntType),
    })
    this.common.uShadow.value = this.shadow.depthTexture
    this.common.uReflection.value = this.water.texture
    this.common.uScreen.value = this.color.texture
    this.scene.background = this.sky
    this.eye.rotation.order = 'YXZ'
    this.screen = new FullScreenQuad(
      new T.ShaderMaterial({
        uniforms: this.common,
        vertexShader: fullscreenVertex,
        fragmentShader: finish,
        depthTest: false,
        depthWrite: false,
      }),
    )
    this.resize()
  }
  resize() {
    const w = window.innerWidth,
      h = window.innerHeight
    const density = Math.min(window.devicePixelRatio || 1, Math.sqrt(2250000 / (w * h)), 1.65) * this.quality
    const a = Math.max(2, Math.round(w * density)),
      b = Math.max(2, Math.round(h * density))
    this.gl.setSize(a, b, false)
    this.eye.aspect = w / h
    this.eye.updateProjectionMatrix()
    this.color.samples = this.quality >= 0.99 ? Math.min(this.gl.capabilities.maxSamples, 2) : 0
    this.color.setSize(a, b)
    this.water.setSize(Math.floor(a * 0.512), Math.floor(b * 0.512))
    this.market.resize(a, b)
    this.common.uSize.value.set(a, b)
  }
  async init(progress: (fraction: number) => void) {
    this.layout = await load<Layout>('alley.json', 'json')
    const geometry = load<ArrayBuffer>('alley.bin', 'gzip')
    const loader = new T.TextureLoader()
    const mobile = matchMedia('(pointer: coarse)').matches
    const prefix = mobile && !window.kowloonFiles ? 'compact/' : ''
    const library = new Map<string, T.Texture>()
    const materials = new Map<string, T.ShaderMaterial>()
    const paths = new Set(['scene/lightmap', 'scene/market-light', 'materials/stucco'])
    for (const part of this.layout.batches) {
      if (['plain', 'glass', 'crt'].includes(part.material)) continue
      if (photos.has(part.material)) paths.add('photographs/' + part.material)
      else {
        const name = part.material === 'wet' ? 'road' : part.material
        paths.add('materials/' + name)
        paths.add('materials/' + name + '-nr')
      }
    }
    const [raw] = await Promise.all([
      geometry,
      pool(paths, mobile ? 7 : 10, async path => {
        const tex = await loadAsset(prefix + path + '.webp', url => loader.loadAsync(url))
        if (path.startsWith('scene/')) {
          tex.flipY = false
          tex.minFilter = T.LinearFilter
          tex.generateMipmaps = false
        } else {
          if (path.startsWith('materials/') || /^photographs\/(ceramic|oilcloth|quilt|terrazzo)$/.test(path))
            tex.wrapS = tex.wrapT = T.RepeatWrapping
          if (!path.endsWith('-nr')) tex.colorSpace = T.SRGBColorSpace
          tex.anisotropy = mobile ? 2 : 4
        }
        library.set(path.split('/')[1], tex)
        progress((library.size / paths.size) * 0.77)
      }),
    ])
    this.common.uLightmap.value = library.get('lightmap')!
    this.common.uMarketMap.value = library.get('market-light')!
    this.common.uResidents.value = projectResidents(this.gl)
    this.market.assignResidents(this.common.uResidents.value)
    this.market.assignDust(library.get('stucco')!)
    this.common.uGrime.value = library.get('stucco')!
    let offset = 0
    for (const b of this.layout.batches) {
      const geom = new T.BufferGeometry(),
        n = b.vertices
      const floats = (name: string, s: number) => {
        geom.setAttribute(name, new T.BufferAttribute(new Float32Array(raw, offset, n * s), s))
        offset += n * s * 4
      }
      floats('position', 3)
      floats('uv', 2)
      geom.setAttribute('atlas', new T.BufferAttribute(new Uint16Array(raw, offset, n * 2), 2, true))
      offset += n * 4
      geom.setAttribute('normal', new T.BufferAttribute(new Int8Array(raw, offset, n * 3), 3, true))
      offset += n * 3
      for (let name of ['baked', 'tint', 'spill']) {
        geom.setAttribute(name, new T.BufferAttribute(new Uint8Array(raw, offset, n * 4), 4, true))
        offset += n * 4
      }
      offset += n % 4
      geom.setIndex(new T.BufferAttribute(new Uint32Array(raw, offset, b.indices), 1))
      offset += b.indices * 4
      const key = b.material
      const pendant = b.motion?.endsWith('Lamp')
      const special = b.motion?.startsWith('linen')
        ? 'cuttings'
        : b.motion === 'pail' ||
            b.motion === 'sag' ||
            b.motion === 'rails' ||
            b.motion === 'planks' ||
            b.motion === 'laundry' ||
            b.motion === 'redBulb' ||
            b.motion === 'flatTV'
          ? b.motion
          : ''
      const yard = b.zone >= 8 && b.zone <= 10
      const deck =
        yard &&
        (b.material === 'floor' ||
          (b.zone === 10 && key === 'cement' && !b.motion) ||
          (b.motion === 'planks' && key === 'wood'))
      const dry = b.zone === 12 && key === 'floor'
      const matID =
        key +
        (dry ? '-dry' : '') +
        (yard ? (deck ? '-deck' : '-shaft') : '') +
        (pendant ? '-bulb' : '') +
        special
      if (!materials.has(matID)) {
        const name = key === 'wet' ? 'road' : key
        const defs: Record<string, number> = {}
        if (['plain', 'glass', 'crt'].includes(key)) defs.FLAT = 1
        else if (!photos.has(key)) defs.SCAN = 1
        if (dry) defs.WORKFLOOR = 1
        if (!dry && (key === 'wet' || key === 'asphalt' || key === 'floor')) defs.WET = 1
        if (!dry && key === 'floor' && !yard) defs.HALL = 1
        if (yard) defs.SHAFT = 1
        if (deck) {
          defs.WET = 1
          defs.DECK = 1
        }
        if (special === 'cuttings') defs.CUTTINGS = 1
        if (special === 'pail') defs.PAIL = 1
        if (special === 'sag') defs.SAG = 1
        if (special === 'planks') defs.PLANK = 1
        if (special === 'rails') defs.RAIL = 1
        if (special === 'flatTV') defs.DINING = 1
        if (special === 'laundry') defs.LINEN = 1
        if (special === 'redBulb') defs.RED = 1
        if (pendant) defs.PENDANT = 1
        if (key === 'ceramic') defs.TILES = 1
        if (key === 'market') defs.PORK = 1
        if (key === 'roadend') defs.HORIZON = 1
        if (key === 'glass') defs.GLASS = 1
        if (key === 'crt') defs.CRT = 1
        if (porous.has(key)) defs.WEATHER = 1
        if (key === 'street' || key === 'flats' || key === 'roadend') defs.OUTSIDE = 1
        const uniforms = {
          ...this.common,
          uMap: { value: library.get(name) ?? null },
          uBump: { value: library.get(name + '-nr') ?? null },
          uBumpScale: { value: strengths[key] ?? 1 },
        }
        materials.set(
          matID,
          new T.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, defines: defs }),
        )
      }
      const mesh = new T.Mesh(geom, materials.get(matID))
      if (b.motion) (b.zone >= 6 ? this.landing : this.market).bind(b.motion, mesh)
      mesh.name = key + '/' + b.zone
      mesh.matrixAutoUpdate = false
      this.batches.push({ mesh, motion: b.motion, zone: b.zone, material: key })
      this.scene.add(mesh)
    }
    if (offset !== raw.byteLength) throw new Error('Level binary length mismatch')
    this.lights = this.layout.fixtures.map(l => ({
      p: new T.Vector3().fromArray(l.pos),
      c: new T.Vector3().fromArray(l.color),
      r2: l.radius * l.radius,
      d2: 0,
      switched: !!l.circuit,
    }))
    this.dinner = feast(this.scene, library)
    this.gl.shadowMap.enabled = true
    this.gl.shadowMap.type = T.PCFShadowMap
    progress(0.89)
    await this.gl.compileAsync(this.scene, this.eye)
    progress(1)
  }
  draw(time: number, light: number, exposure = 1, flashDirection?: T.Quaternion) {
    const { gl, scene, eye, common: u, reflection, flash } = this
    gl.info.reset()
    this.dinner.root.visible = false
    const power = this.landing.pose
    const stairs = stairwellOutage(-eye.position.z, power.arrival, power.restore)
    u.uOutage.value.set(power.arrival, power.restore, stairs)
    u.uDoor.value = power.door
    u.uDiningTV.value = power.tv ? 1 : 0
    const bway = power.bridge
    u.uCloth.value.set(power.sewing.part[0], power.sewing.part[1], power.sewing.air)
    u.uBridge.value.set(bway.gust, bway.dark, bway.seep, bway.fade)
    u.uFoot.value.set(bway.last, time - bway.stamp, bway.leg, bway.footprints)
    u.uCross.value.set(bway.guest, bway.open, time - bway.player, bway.flight)
    this.atmosphere.room.value = this.room
    this.atmosphere.haunt.value = this.haunting
    this.atmosphere.update(time, this.fly, u.uOutage.value, bway.flight)
    this.atmosphere.mainPass = false
    eye.updateMatrixWorld()
    const pos = eye.position,
      d = -pos.z
    this.market.update(time, light, d)
    const hall = this.landing.pose
    this.slosh.update(time, pos.x, pos.z, eye.rotation.y, hall.bucket === 'carried', bway.gust, bway.guest)
    if (d > 18) this.landing.update(time, eye)
    u.uHouse.value.set(hall.wet, hall.red, hall.visitor, hall.arrival)
    u.uCircuit.value = this.market.pose.power
    u.uExposure.value = exposure
    u.uTime.value = time
    const phase = this.reducedFlicker ? 1 : time % 8.697
    u.uChannel.value = this.channel
    if (d < 13) this.broadcast.draw(this.channel, time, this.programme)
    u.uVisitor.value = this.visitor
    u.uCut.value = this.cut
    u.uFlicker.value =
      phase < 0.063 || (phase > 0.147 && phase < 0.195) || (phase > 0.359 && phase < 0.411)
        ? 0.084
        : 0.992 + 0.008 * Math.cos(214 * time)
    u.uTv.value = this.reducedFlicker ? 1 : 1.125 + 0.293 * Math.sin(31 * time) * Math.cos(3.23 * time)
    for (const s of this.lights) s.d2 = s.p.distanceToSquared(pos)
    this.lights.sort((a, b) => a.d2 - b.d2)
    for (let i = 0; i < 7; i++) {
      const { p, c, r2, switched } = this.lights[i]
      u.uSource.value[i].set(p.x, p.y, p.z, r2)
      u.uPower.value[i].copy(c)
      if (switched) u.uPower.value[i].multiplyScalar(u.uCircuit.value)
    }
    const yard = pos.x > 1.48 && d > 36 && power.door > 0.95
    this.loft.group.visible = false
    u.uPeek.value = power.sewing.peek
    u.uFanAngle.value = power.sewing.blade
    this.weather.group.visible = false
    const inHouse = pos.x > 24 && (power.sewing.closed > 0.999 || pos.x > 26.95)
    const exterior = yard && !inHouse
    if (exterior) this.weather.update(time, bway, u.uSize.value.y, u.uGrime.value!)
    // Keep the timber leaf in the exterior draw list until the latch
    // closes. Avoid drawing the whole workshop through the closed door.
    const further = inHouse || (power.sewing.leaf > 0.002 && pos.x > 18.1)
    const nearDoor = pos.x < 27.08
    const showZones = () => {
      for (const b of this.batches) {
        b.mesh.visible = bway.supper
          ? (b.zone === 14 || (pos.x < 41.2 && b.zone >= 11 && b.zone < 14)) &&
            pos.x < 47.54 &&
            pos.z < -38.63
          : b.zone >= 11
            ? further
            : inHouse
              ? ((b.motion === 'pail' || b.motion === 'farLeaf') && pos.x < 36) || (b.zone === 10 && nearDoor)
              : b.zone >= 8
                ? exterior
                : b.zone < 6 && yard
                  ? false
                  : b.zone === 7
                    ? hall.door > 0.001 && d > 32 && (pos.x > 1.19 || Math.abs(d - 41.97) < 5.95)
                    : b.zone === 6
                      ? d > 19.9
                      : b.zone === 5
                        ? d < 35.1
                        : b.zone === 4
                          ? d > 20 || d < 3 || eye.rotation.x > 0.38
                          : b.zone === 3
                            ? d > 12.7
                            : b.zone === 0 || b.zone === 1
                              ? d < 20.3
                              : b.zone === 2
                                ? d < 23.2
                                : true
      }
    }
    showZones()
    u.uLamp.value = light
    if (light > 0.001 && !bway.supper) {
      flash.position.set(0.148, -0.136, -0.061).applyQuaternion(eye.quaternion).add(pos)
      flash.quaternion.copy(flashDirection ?? eye.quaternion)
      flash.updateMatrixWorld()
      u.uFlash.value.copy(flash.position)
      u.uBeamMatrix.value.multiplyMatrices(flash.projectionMatrix, flash.matrixWorldInverse)
      // Flat transfers and the water itself cannot cast visible beam shadows.
      for (const b of this.batches)
        if (
          [
            'paper',
            'residence',
            'floor',
            'signs',
            'wet',
            'asphalt',
            'street',
            'roadend',
            'flats',
            'shelves',
            'crt',
          ].includes(b.material)
        )
          b.mesh.visible = false
      scene.overrideMaterial = this.depthMaterial
      gl.setRenderTarget(this.shadow)
      gl.render(scene, flash)
      scene.overrideMaterial = null
      showZones()
    }
    if (!inHouse) {
      reflection.copy(eye, false)
      reflection.matrixWorld.multiplyMatrices(mirrorY, eye.matrixWorld).multiply(mirrorY)
      if (d > 31.93) reflection.matrixWorld.elements[13] += 2 * storey
      reflection.matrixWorld.decompose(reflection.position, reflection.quaternion, reflection.scale)
      // Keep only objects above the water in the reflection pass.
      for (const b of this.batches)
        if (
          b.material === 'wet' ||
          b.material === 'asphalt' ||
          b.material === 'floor' ||
          (d > 31.93 && b.zone < 6) ||
          (b.zone === 10 && (b.material === 'cement' || b.motion === 'planks')) ||
          b.motion === 'pail' ||
          (b.zone === 9 && pos.x < 7.91)
        )
          b.mesh.visible = false
      this.scene.background = this.backdrop
        .copy(d > 31.93 ? this.interiors : this.sky)
        .lerp(this.unlit, stairs)
      gl.setRenderTarget(this.water)
      gl.render(scene, reflection)
      this.scene.background = this.backdrop.copy(this.sky).lerp(this.unlit, stairs)
      showZones()
      this.market.transmit(gl, scene, eye)
    } else this.scene.background = this.interiors
    // Draw a genuinely different point of view behind the boards. Hide
    // the aperture during this pass and restore the outage on the far side.
    if (!bway.supper && power.sewing.peek > 0 && pos.x > 39.35 && Math.sin(eye.rotation.y) < 0.57) {
      const dark = u.uBridge.value.y
      u.uBridge.value.y = 0
      u.uLamp.value = 0
      for (const b of this.batches) b.mesh.visible = b.zone === 7 && b.motion !== 'pail'
      this.loft.render204(gl, scene, eye, power.sewing)
      u.uBridge.value.y = dark
      u.uLamp.value = light
      showZones()
    }
    this.loft.update(eye, power.sewing, time)
    this.weather.group.visible = exterior
    this.atmosphere.mainPass = pos.x < 7.86
    if (bway.supper) {
      this.loft.group.visible = pos.x < 44.71 && pos.z < -38.63
      this.dinner.update(gl, eye, power.meal, time, light)
    }
    gl.setRenderTarget(this.color)
    gl.render(scene, eye)
    if (bway.supper) this.dinner.drawHand(gl, eye)
    else this.loft.drawHand(gl, eye, power.sewing)
    gl.setRenderTarget(null)
    this.screen.render(gl)
  }
}
