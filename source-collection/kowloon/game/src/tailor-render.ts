import { reachingArm } from './figure/actor'
import * as T from 'three'
import { axis } from './crossing'
import type { LandingPose } from './landing-render'

type Sewing = LandingPose['sewing']
const half = Math.PI * 0.5,
  up = new T.Vector3(0, 1, 0)
function paper(width: number, height: number) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  const ctx = c.getContext('2d')!
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return { ctx, map }
}
function woodenRule() {
  const { ctx: c, map } = paper(1536, 96)
  c.fillStyle = '#ac7745'
  c.fillRect(0, 0, 1536, 96)
  for (let i = 0; i < 624; i++) {
    c.fillStyle = i % 2 ? '#2f160a12' : '#ffe3a418'
    c.fillRect((i * 163.91) % 1536, (i * 0.325) % 96, 30 + ((i * 13) % 460), 0.91)
  }
  for (let i = 0; i <= 300; i++) {
    const x = 18 + 5 * i
    c.fillStyle = i % 100 ? '#301d12' : '#811f12'
    c.fillRect(x - 1, 0, i % 10 ? 1.5 : 3, i % 10 ? (i % 5 ? 15 : 25) : 35)
    if (i % 10 === 0) {
      c.font = 'bold 27px serif'
      c.textAlign = 'center'
      c.fillText(String(i / 10), x, 63)
    }
    c.fillRect(x - 1, 80, i % 10 ? 1 : 3, i % 10 ? 16 : 27)
  }
  return new T.Mesh(new T.BoxGeometry(0.799, 0.052, 0.026), new T.MeshBasicMaterial({ map }))
}
function colouredPencil() {
  const pencil = new T.Group()
  // Built on the Z axis, sharpened tip exactly at the measured point.
  const band = (from: number, to: number, a: number, b: number, color: number, n = 8) => {
    const part = new T.Mesh(new T.CylinderGeometry(b, a, to - from, n), new T.MeshBasicMaterial({ color }))
    part.rotation.x = half
    part.position.z = (from + to) / 2
    pencil.add(part)
  }
  band(0, 0.006, 0.0008, 0.0025, 0x951f0b)
  band(0.006, 0.027, 0.0025, 0.0073, 0xd1965d)
  band(0.027, 0.19, 0.0074, 0.0074, 0xad2110, 6)
  band(0.19, 0.196, 0.0073, 0.0073, 0xdbc477, 6)
  band(0.196, 0.211, 0.0073, 0.0069, 0x6a0d04, 6)
  const glint = new T.Mesh(
    new T.BoxGeometry(0.0019, 0.0017, 0.142),
    new T.MeshBasicMaterial({ color: 0xe55522 }),
  )
  glint.position.set(0, 0.006, 0.105)
  pencil.add(glint)
  pencil.rotation.set(-0.73, 0.458, 0.17)
  return pencil
}
function oldMarks() {
  const { ctx: c, map } = paper(384, 2560)
  const heights = [1.037, 1.121, 1.286, 1.348, 1.401, 1.495, 1.551, 1.218, 1.608, 0.871]
  heights.forEach((h, i) => {
    c.save()
    c.translate(189, (2.066 - h) * 1280)
    c.rotate(Math.cos(i * 5) * 0.058)
    const x = -172 + ((i * 73) % 95)
    c.strokeStyle = i < 4 ? '#681e12ac' : '#520e04cd'
    for (let j = 0; j < 4; j++) {
      c.lineWidth = 1.1 + j * 0.454
      c.beginPath()
      c.moveTo(x, j)
      for (let k = 1; k <= 20; k++) c.lineTo(x + 12 * k, j + Math.sin(k * 1.3 + j) * 2 + k * 0.28)
      c.stroke()
    }
    c.fillStyle = i % 2 ? '#5e140bd6' : '#511208dd'
    c.font = 'bold 42px "BiauKai","Kaiti TC",serif'
    c.fillText('明', x + 8, -6)
    c.font = 'italic 42px "Bradley Hand","STKaiti",serif'
    c.fillText(String(79 + i) + '.3.14', x + 62, -5)
    c.restore()
  })
  return map
}
function decal(w: number, h: number, map: T.Texture) {
  return new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  )
}
// The boards and the recess have real depth. This plane only fills the
// opening. Keep its texture projective so the far room stays put as we lean.
export class Loft {
  group = new T.Group()
  private jamb = new T.Group()
  private rule = woodenRule()
  private pencil = colouredPencil()
  private reach = reachingArm()
  drawHand(gl: T.WebGLRenderer, eye: T.Camera, w: Sewing) {
    if (!this.group.visible || !this.jamb.visible || !this.pencil.visible) return
    const V = T.Vector3
    const grip = new V(0, 0, 0.115).applyQuaternion(this.pencil.quaternion).add(this.pencil.position)
    this.reach(
      gl,
      eye,
      this.jamb,
      grip,
      new V(0.068, -0.033, 0.038),
      new V(0.18, -0.128, 0.084),
      new V(0.23, -0.165, 0.086),
      w.measure,
    )
  }
  private mark = paper(512, 122)
  private drawn = decal(0.261, 0.062, this.mark.map)
  private progress = -1
  private lens = new T.PerspectiveCamera()
  private portal = new T.WebGLRenderTarget(1, 1)
  private window = new T.Mesh(
    new T.PlaneGeometry(0.52, 1.79),
    new T.ShaderMaterial({
      uniforms: { scene204: { value: this.portal.texture }, open: { value: 0 } },
      vertexShader: `
    varying vec4 projected;
    void main(){projected=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=projected;}
  `,
      fragmentShader: `
    uniform sampler2D scene204;
    uniform float open;
    varying vec4 projected;
    void main(){
     vec2 uv=.5+.5*projected.xy/projected.w;
     vec3 room=texture2D(scene204,uv).rgb;
     gl_FragColor=vec4(mix(vec3(.003,.008,.008),room*1.06,open),1.);
    }`,
    }),
  )
  private dust: T.Points<T.BufferGeometry, T.ShaderMaterial>
  private drip = new T.Mesh(
    new T.SphereGeometry(0.008, 8, 6),
    new T.MeshBasicMaterial({ color: 0xa8dfdb, transparent: true, opacity: 0.74 }),
  )
  constructor(scene: T.Scene) {
    scene.add(this.group)
    this.group.add(this.jamb, this.drip)
    this.jamb.position.set(43.85, 3.42, axis)
    this.jamb.rotation.y = -half
    const old = decal(0.269, 2, oldMarks())
    old.position.set(0.48, 1.066, 0.179)
    this.window.position.set(0, 1.101, -0.041)
    this.jamb.add(this.window, old, this.drawn, this.rule, this.pencil)
    const dust = new Float32Array(1260 * 3)
    for (let i = 0; i < 1260; i++) {
      const a = i % 4
      dust.set(
        [
          a === 0 ? 39.9 + ((i * 0.172321) % 3.71) : 26.71 + ((i * 0.0942) % 8.1),
          (a === 0 ? 3.51 : 2.078) + ((i * 0.73249) % (a === 0 ? 2.17 : 2.881)),
          axis + ((i * 0.58934) % (a === 0 ? 3.41 : 5.51)) - (a === 0 ? 1.779 : 2.783),
        ],
        i * 3,
      )
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(dust, 3))
    this.dust = new T.Points(
      g,
      new T.ShaderMaterial({
        uniforms: { time: { value: 0 }, breeze: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `
    uniform float time,breeze;
    varying float lum;
    void main(){
     float r=fract(position.y*51.134);
     float a=time*(.47+r*.21)+position.x*1.67;
     vec3 q=position+vec3(.104*sin(a),.159*cos(a*.8),.075*cos(a));
     if(position.x<37.) q+=breeze*vec3(.471*sin(3.*a),.514*cos(5.*a),.49*cos(3.1*a));
     vec4 p=modelViewMatrix*vec4(q,1.);
     lum=.31*(.52+.48*sin(a*2.21))*smoothstep(.156,1.,-p.z)*(1.-smoothstep(1.4,7.,-p.z));
     gl_PointSize=clamp((3.+5.*r)/max(.28,-p.z),1.,6.);
     gl_Position=projectionMatrix*p;
    }`,
        fragmentShader: `varying float lum;
    void main(){float u=length(gl_PointCoord-.5);gl_FragColor=vec4(.94,.816,.574,lum*(1.-smoothstep(.05,.5,u)));}`,
      }),
    )
    this.group.add(this.dust)
  }
  // Reuse the actual dining space, down to the shrine, bowls and TV. Map
  // sideways displacement through the doorway instead of panning a still.
  render204(gl: T.WebGLRenderer, scene: T.Scene, eye: T.PerspectiveCamera, w: Sewing) {
    const cam = this.lens
    cam.copy(eye, false)
    cam.position
      .sub(new T.Vector3(43.14, 4.96, axis))
      .multiplyScalar(0.87)
      .applyAxisAngle(up, 0.061)
    cam.position.add(new T.Vector3(1.939, 3.282, -41.944))
    cam.rotation.order = 'YXZ'
    cam.rotation.y += 0.061
    cam.rotation.x -= 0.115
    const h = Math.round(Math.min(810, 1024 / eye.aspect))
    this.portal.setSize(Math.max(1, Math.round(h * eye.aspect)), Math.max(1, h))
    this.window.material.uniforms.open.value = w.peek
    gl.setRenderTarget(this.portal)
    gl.render(scene, cam)
  }
  private write(w: Sewing) {
    const part = Math.floor(w.ink * 96)
    if (part === this.progress) return
    this.progress = part
    const c = this.mark.ctx
    c.clearRect(0, 0, 512, 122)
    c.save()
    c.beginPath()
    c.rect(0, 0, 512 * Math.min(1, w.ink * 1.63), 122)
    c.clip()
    c.strokeStyle = '#a20c02'
    for (let i = 0; i < 6; i++) {
      c.lineWidth = 1 + i * 0.566
      c.beginPath()
      c.moveTo(6, 60 + i)
      for (let j = 1; j <= 61; j++) c.lineTo(8 + j * 8, 60 + i + Math.sin(j * 1.416 + i) * 1.7 + j * 0.053)
      c.stroke()
    }
    c.restore()
    c.save()
    c.beginPath()
    c.rect(0, 0, 512 * Math.max(0, (w.ink - 0.596) * 2.5), 122)
    c.clip()
    c.font = 'bold italic 53px "Bradley Hand","BiauKai",serif'
    c.fillStyle = '#9c0d05'
    c.fillText('明    89.3.14', 71, 54)
    c.restore()
    this.mark.map.needsUpdate = true
  }
  update(eye: T.PerspectiveCamera, w: Sewing, time: number) {
    const { x, z } = eye.position
    this.group.visible = x > 23.44
    if (!this.group.visible) return
    this.dust.material.uniforms.time.value = time
    this.dust.material.uniforms.breeze.value = w.air
    this.drip.visible = x < 28
    this.drip.scale.y = 1.69
    this.drip.position.set(26.199, 3.018 - 4.905 * (time % 0.986) ** 2, -40.083)
    this.jamb.visible = x > 36
    if (!this.jamb.visible) return
    this.window.visible = w.nail < 1.42
    this.window.material.uniforms.open.value = w.peek
    this.drawn.visible = w.ink > 0
    this.drawn.position.set(0.48, w.markY, 0.181)
    this.write(w)
    const show = w.measure
    this.rule.visible = this.pencil.visible = show > 0.004
    if (!this.rule.visible) return
    const far = Math.min(0.981, Math.max(0.475, 43.668 - x))
    const angle = Math.atan2(far, 0.51 - T.MathUtils.clamp(z - axis, -0.3, 0.34))
    this.rule.scale.x = (show * far) / (0.799 * Math.sin(angle))
    this.rule.rotation.y = angle
    this.rule.position.set(
      0.49 - (0.5 * show * far) / Math.tan(angle),
      w.rulerY + 0.032,
      0.215 + 0.5 * show * far,
    )
    this.rule.rotation.z = 0.019 * (1 - show)
    const track = Math.min(1, w.ink * 1.63)
    this.pencil.position.set(
      0.355 + 0.253 * (w.ink > 0.61 ? (w.ink - 0.61) / 0.39 : track),
      w.rulerY + (w.ink > 0.61 ? 0.015 + 0.013 * Math.sin(w.ink * 144) : 0.001),
      0.186 + 0.3 * (1 - show),
    )
    this.pencil.rotation.x = -0.629 + 0.035 * Math.sin(w.ink * 47)
  }
}
