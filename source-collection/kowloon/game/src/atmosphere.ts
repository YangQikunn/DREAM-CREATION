import { hallLighting } from './hall-lights'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const pi = Math.PI
type XYZ = [number, number, number]
// Seen from below through the narrow gap between roofs. Model in aircraft
// coordinates: +X nose, Y up, Z wingspan. The fuselage tapers into the tail.
function makeJet() {
  const pieces: T.BufferGeometry[] = []
  function part(g: T.BufferGeometry, pos: XYZ, color: number) {
    const geom = g.index ? g.toNonIndexed() : g
    geom.translate(...pos)
    geom.deleteAttribute('uv')
    const n = geom.getAttribute('position').count
    const col = new T.Color(color),
      tints = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) col.toArray(tints, i * 3)
    geom.setAttribute('color', new T.BufferAttribute(tints, 3))
    pieces.push(geom)
  }
  function shell(x: number, end: number, r: number, r2: number, y: number, z: number, c: number) {
    part(new T.CylinderGeometry(r2, r, end - x, 24).rotateZ(-pi / 2), [(x + end) * 0.5, y, z], c)
  }
  function airfoil(path: number[][], h: number, offset: number, c: number) {
    const shape = new T.Shape(path.map(p => new T.Vector2(...p)))
    const wing = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-pi / 2)
    part(wing, [0, offset, 0], c)
  }
  const white = 0x394246,
    silver = 0x293334,
    oil = 0x151e21
  shell(-22, 21, 2.94, 2.94, 0, 0, white)
  shell(-32, -22, 0.53, 2.94, 0, 0, silver)
  part(new T.SphereGeometry(1, 24, 16).scale(6.12, 2.953, 2.953), [21, 0, 0], white)
  for (const s of [-1, 1]) {
    airfoil(
      [
        [7.6, 0],
        [-12.436, 29 * s],
        [-14.608, 29 * s],
        [-10, 11 * s],
        [-9, 0],
      ],
      0.69,
      -1.32,
      white,
    )
    airfoil(
      [
        [-21.6, 0],
        [-31, 10 * s],
        [-32.6, 10 * s],
        [-28, 0],
      ],
      0.31,
      0.12,
      silver,
    )
    for (const [x, z] of [
      [-0.32, 9.74],
      [-7.541, 20.443],
    ]) {
      part(new T.BoxGeometry(3.35, 1.69, 0.31), [x, -1.62, z * s], silver)
      shell(x - 3.37, x - 1.03, 0.717, 1.471, -3.321, z * s, silver)
      shell(x - 1.03, x + 2.88, 1.471, 1.457, -3.321, z * s, white)
      shell(x + 2.88, x + 2.96, 1.302, 1.214, -3.321, z * s, oil)
    }
    for (let j = 0; j < 2; j++) {
      part(new T.BoxGeometry(0.227, 2, 0.227), [-4 + j * 20, -3.052, s * (j ? 0.4 : 2.993)], silver)
      part(
        new T.CylinderGeometry(0.692, 0.692, 0.77, 14).rotateX(pi / 2),
        [-4 + j * 20, -4.131, s * (j ? 0.4 : 2.993)],
        oil,
      )
      part(
        new T.CylinderGeometry(0.655, 0.655, 0.77, 14).rotateX(pi / 2),
        [-5.42 + j * 20, -4.131, s * (j ? 0.4 : 2.993)],
        oil,
      )
    }
  }
  const geo = mergeGeometries(pieces)
  for (const p of pieces) p.dispose()
  return new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true }))
}

const vertex = /* glsl */ `
  ${hallLighting}
  uniform float clock; uniform vec4 room,haunt;
  attribute float kind;
  attribute float phase;
  varying float vKind,vFade;
  varying vec3 vTint;
  void main(){
    float k=kind;
    vec3 p=position;
    vKind=k;
    float size=1.,alpha=1.;
    vTint=vec3(.75,.91,.97);
    if(k<1.5){
      // Rain in both open areas and the five slower leaks in the arcade.
      float t=fract(clock*(k<.5?.85:1.34)+phase);
      float base=p.z< -33.7?1.98:0.;
      p.y=base+(p.y-base)*(1.-(k<.5?t*t:t));
      p.x+=t*.159*step(.5,k);
      size=k<.5?8.:5.;
      alpha=(k<.5?.74:.31)*smoothstep(.0,.057,t);
      vTint*=.551;
    }else if(k<2.5){
      p.x+=.067*sin(phase*31.+clock*.468);
      p.y+=.132*cos(phase*73.+clock*.51);
      p.z+=.12*cos(phase*9.+clock*.331);
      size=3.2;
      alpha=.069+.148*pow(sin(phase*7.+clock*.32),4.);
      vTint=vec3(1.,.874,.674);
    }else if(k<3.5){
      // Slowly curl wisps above burning joss sticks.
      float t=fract(phase+.189*clock);
      p.y+=t*.923;p.x+=sin(clock*.75+t*9.)*.022+t*.073;p.z+=t*t*.144;
      alpha=.042*(1.-t)*smoothstep(0.,.179,t);
      size=19.+146.*t;
    }else if(k>6.5){
      float t=fract(phase+.462*clock);
      p.y+=t*.314;p.x+=sin(clock*1.11+t*6.)*.025+t*.022;p.z+=t*t*.042;
      alpha=.026*(1.-t)*smoothstep(.0,.117,t);
      size=21.+105.*t;
      vTint=vec3(1.,.93,.83);
    }else{
      // Fluorescent tubes, filament bulbs and red shrine light scattering.
      size=k<4.5?399.:k<5.5?242.:152.;
      alpha=k<4.5?.115:k<5.5?.338:.212;
      vTint=k<4.5?vec3(.348,.666,.542):k<5.5?vec3(1.,.493,.116):vec3(1.,.059,.005);
      alpha*=1.+.027*sin(7.*clock);
    }
    vec4 pView=modelViewMatrix*vec4(p,1.);
    float d=length(pView.xyz);
    gl_PointSize=clamp(size/max(.216,-pView.z),1.,420.);
    gl_Position=projectionMatrix*pView;
    if(k>6.5&&position.x>6.5)alpha*=room.z;
    if(k>4.5&&k<5.5&&distance(position,vec3(3.085,4.062,-41.436))<.1)alpha*=room.x;
    if(k>5.5&&k<6.5&&abs(position.z+39.76)<.1)alpha*=1.-.5*(haunt.x+haunt.y);
    vFade=(1.-switchedOff(-p.z))*alpha*smoothstep(.14,.66,d)*(1.-smoothstep(9.,20.,d));
  }
`
const fragment = /* glsl */ `
  varying float vKind,vFade;
  varying vec3 vTint;
  void main(){
    vec2 q=gl_PointCoord-.5;
    if(vKind<1.5)q.x=(q.x-.023*q.y)*6.;
    float d=dot(q,q)*4.;
    float fade=max(0.,1.-d);
    fade*=vKind>3.5&&vKind<6.5?1./(1.+d*34.):fade;
    gl_FragColor=vec4(vTint,fade*vFade);
  }
`
export class Atmosphere {
  private group = new T.Group()
  private jet = makeJet()
  private power = { value: new T.Vector3(-100, 1, 0) }
  room = { value: new T.Vector4(1, 1, 1, 0) }
  haunt = { value: new T.Vector4() }
  private clock = { value: 0 }
  constructor(scene: T.Scene) {
    const points: number[] = [],
      kinds: number[] = [],
      phases: number[] = []
    let seed = 7241
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    function add(x: number, y: number, z: number, k: number, t = rnd()) {
      points.push(x, y, z)
      kinds.push(k)
      phases.push(t)
    }
    for (let i = 0; i < 7; i++) {
      add(
        [0.37, -0.54, 0.49, -0.43, 0.409, 0.693, -2.464][i],
        2.721,
        [-3.03, -6.384, -10.55, -24.048, -27.86, -14.182, -18.7][i],
        0,
        [0.05, 0.57, 0.31, 0.02, 0.84, 0.39, 0.68][i],
      )
    }
    add(-0.818, 3.48, -38.237, 0, 0.0)
    add(0.841, 3.432, -43.89, 0, 0.43)
    for (let i = 0; i < 281; i++) add((rnd() - 0.5) * 1.457, 2.14 + rnd() * 2.277, -34.03 - rnd() * 13.48, 2)
    for (let i = 0; i < 1280; i++) {
      add((rnd() - 0.5) * 4.312, 7.202, -26.19 - rnd() * 4.152, 1)
      add((rnd() - 0.5) * 12.27, 6.52, 1.56 + rnd() * 7.8, 1)
    }
    for (let i = 0; i < 568; i++) add((rnd() - 0.5) * 1.544, 0.4 + rnd() * 2.28, -rnd() * 26.6, 2)
    for (let i = 0; i < 36; i++) {
      add(-0.727 + rnd() * 0.019, 2.396, -39.76 + rnd() * 0.021, 3, i / 36)
      add(-0.737 + rnd() * 0.019, 2.398, -45.366 + rnd() * 0.018, 3, i / 36)
      add(-0.841 + rnd() * 0.016, 0.444, -0.583 + rnd() * 0.064, 3, i / 36)
      add(0.74 + rnd() * 0.01, 0.455, -12.501 + rnd() * 0.052, 3, i / 36)
    }
    for (const [x, y, z] of [
      [0, 4.381, -36.91],
      [0, 4.381, -44.19],
      [0.19, 2.638, -1.14],
      [0.16, 2.549, -5.235],
      [0.269, 2.459, -9.614],
      [0.11, 2.43, -24.964],
      [0, 3.633, -30.61],
      [0.872, 1.921, -7.511],
      [0.217, 2.534, -20.997],
      [0.737, 2.339, -18.985],
    ]) {
      for (let i = -1; i <= 1; i++) add(x + 0.266 * i, y, z, 4)
    }
    for (const [x, y, z] of [
      [-0.132, 4.178, -39.193],
      [0.184, 4.201, -46.142],
      [-1.03, 1.935, -2.89],
      [0.847, 2.322, -1.39],
      [-0.633, 2.186, -11.8],
      [-1.944, 2.37, -28.49],
      [0.31, 4.21, -33.247],
    ])
      add(x, y, z, 5)
    for (const [x, y, z] of [
      [-0.767, 2.277, -39.76],
      [-0.757, 2.266, -45.368],
      [-0.843, 0.297, -0.596],
      [0.794, 0.337, -12.533],
      [1.68, 0.294, -29.91],
      [2.67, 0.294, -14.921],
    ])
      add(x, y, z, 6)
    for (let i = 0; i < 32; i++) {
      add(4.55, 3.37, -41.95, 3, i / 32)
      add(2.941 + rnd() * 0.046, 2.89, -42.125 + rnd() * 0.044, 7, i / 32)
      add(6.636 + rnd() * 0.049, 3.191, -40.044 + rnd() * 0.069, 7, i / 32)
    }
    add(3.085, 4.062, -41.436, 5)
    add(4.526, 3.365, -41.97, 6)
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setAttribute('kind', new T.Float32BufferAttribute(kinds, 1))
    g.setAttribute('phase', new T.Float32BufferAttribute(phases, 1))
    const mat = new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { room: this.room, haunt: this.haunt, clock: this.clock, uOutage: this.power },
      vertexShader: vertex,
      fragmentShader: fragment,
    })
    const mist = new T.Points(g, mat)
    mist.frustumCulled = false
    this.group.add(mist)
    scene.add(this.jet, this.group)
  }
  set mainPass(visible: boolean) {
    this.group.visible = visible
  }
  update(time: number, fly: number, power: T.Vector3, flight = -100) {
    this.power.value.copy(power)
    this.clock.value = time
    if (Math.abs(flight) < 1.91) {
      this.jet.visible = true
      this.jet.position.set(13.93 + flight * 4, 77 - flight * 3.03, -40.92 + flight * 59.4)
      this.jet.rotation.set(0.01, -1.504, -0.031, 'YXZ')
      return
    }
    this.jet.visible = Math.abs(fly) < 1.38
    this.jet.position.set(fly * 59.4, 269 - fly * 3.7, -28.37)
    this.jet.rotation.set(-0.096, 0.11, 0.024)
  }
}
