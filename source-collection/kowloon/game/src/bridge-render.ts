import * as T from 'three'
import type { CrossingPose } from './crossing'

// One mesh holds the pegged linen. The top edge follows the sag of each
// individual line, the two unpinned corners can lift and twist independently.
const clothVertex = /*glsl*/ `
uniform float clock,gust,brush;
attribute vec4 linen;
attribute vec3 dye;
varying vec3 vWorld,vDye;
varying vec2 vUv;
varying float vHero;
void main(){
  vec3 p=position;
  float t=clock,fx=uv.x,drop=1.-uv.y;
  float f=drop*drop;
  float phase=linen.z;
  float hero=linen.w;
  float bow=.12*sin(t*2.+phase-3.8*drop+fx*2.31)+.056*sin(t*3.11+fx*5.26-drop*3.4);
  float pinch=sin(fx*21.3+phase+.76*sin(drop*3.+fx*4.+t*1.34));
  float folds=.031*pinch+.012*sin(fx*52.+phase+.84*sin(t*1.54+drop*3.11));
  float wake=gust*.37*sin(clock*9.4-drop*2.5+phase);
  float sweep=clamp(1.22-1.68*brush,-.32,1.3);
  float shoulder=exp(-pow(abs(fx-sweep)*3.9,2.)-pow(abs(drop-.475)*3.27,2.));
  float contact=smoothstep(-.15,.19,brush)*(1.-smoothstep(.78,1.22,brush));
  float flutter=sin(brush*9.-drop*3.2+fx)*exp(-2.3*max(0.,brush-.48))*smoothstep(.35,.66,brush);
  float wind=bow*f+wake*drop+folds*(.19+.86*sin(drop*1.64));
  wind+=hero*(-.497*contact*shoulder+.244*flutter*drop);
  p.xz+=linen.xy*wind;
  p.x-=hero*.257*shoulder*contact;
  p.y+=f*(.022*pinch+.081*abs(wake)+.18*abs(wind))+.11*hero*contact*shoulder;
  vDye=dye;vWorld=p;vHero=hero;vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const clothFragment = /*glsl*/ `
uniform sampler2D grime;
uniform float gust;
varying vec3 vWorld,vDye;
varying vec2 vUv;
varying float vHero;
void main(){
  vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
  vec3 n=normalize(cross(dx,dy));
  vec2 st=vUv*vec2(.78,1.);
  float dirt=texture2D(grime,st).r;
  float wrinkles=texture2D(grime,st*vec2(9.,1.5)).g;
  float grain=texture2D(grime,st*vec2(1.6,4.1)).g;
  vec3 light=vec3(.117,.196,.242)*(.51+.82*abs(dot(n,normalize(vec3(.67,.7,.44)))));
  light+=vec3(.082,.056,.037)*max(.0,dot(n,vec3(0.,.47,.78)));
  light+=vHero*vec3(.102,.076,.061)*(.56+.62*sin(st.x*5.4));
  vec2 seam=min(vUv,1.-vUv);
  float hem=1.-smoothstep(.009,.014,min(seam.x,seam.y));
  float stripe=1.-smoothstep(.002,.004,min(abs(seam.y-.053),abs(seam.y-.063)));
  vec3 base=mix(vDye,vec3(.168,.06,.035),stripe*vHero*.84);
  base*=.71+.58*dirt+.28*wrinkles+.21*grain-.28*hem;
  float haze=smoothstep(1.,27.,distance(vWorld,cameraPosition));
  gl_FragColor=vec4(mix(base*light*(1.-.38*gust),vec3(.071,.135,.168),haze*.72),1.);
}`
const rainVertex = /*glsl*/ `
uniform float clock,gust;
attribute vec3 seed;
varying float fade;
void main(){
  vec3 p=position;
  p.y=mod(p.y-clock*mix(6.6,10.2,seed.y),31.)-7.;
  p.y+=seed.x*(.036+.114*seed.z);
  p.x+=.075*sin(p.y*.37+clock*.75+seed.z*13.)-.018*seed.x;
  p.z+=gust*.32*cos(seed.z*6.+clock*4.2)+.021*p.y;
  vec4 pt=viewMatrix*vec4(p,1.);
  float d=length(pt.xyz);
  fade=smoothstep(.18,1.84,d)*(1.-smoothstep(8.,21.,d))*(.022+.119*seed.y)*(.77+.23*seed.x);
  gl_Position=projectionMatrix*pt;
}`
const rainFragment = /*glsl*/ `
varying float fade;
void main(){gl_FragColor=vec4(.41,.59,.69,fade);}`
const mistVertex = /*glsl*/ `
uniform float clock,gust,height;
uniform vec4 impact;
attribute vec3 tint;
attribute vec3 seed;
varying float fade;
varying float mode;
varying vec3 tone;
void main(){
  vec3 p=position;
  mode=seed.x;
  float width=seed.y;
  tone=tint;
  if(mode<.5){
    float age=impact.y;
    p=vec3(impact.x,1.989,-40.92+.105*impact.z);
    p.y+=age*(1.12+width*1.64)-4.9*age*age;
    p.xz+=vec2(sin(seed.z*85.),cos(seed.z*85.))*(.045+age*mix(.31,.98,seed.z));
    width=.003+.007*width;
    fade=.62*(1.-smoothstep(.19,.45,age))*step(1.974,p.y)*step(age,.63);
  }else if(mode<1.5){
    float age=fract(clock*.142+seed.z);
    p.y+=age*3.28;
    p.x+=.34*sin(age*5.+seed.z*12.)+.54*age;
    p.z+=age*.42+gust*.37;
    width*=.62+age;
    fade=.052*sin(age*3.141593);
  }else{
    fade=seed.z*(1.-.56*gust);
  }
  vec4 v=viewMatrix*vec4(p,1.);
  fade*=smoothstep(.12,.6,-v.z);
  gl_PointSize=clamp(width*height/max(.17,-v.z),1.,584.);
  gl_Position=projectionMatrix*v;
}`
const mistFragment = /*glsl*/ `
varying float mode,fade;
varying vec3 tone;
void main(){
  vec2 uv=gl_PointCoord*2.-1.;
  float r=dot(uv,uv);
  float a=max(.0,1.-r);
  a=a*a;
  if(mode>1.5)a/=1.+r*28.;
  gl_FragColor=vec4(tone,a*fade);
}`
export class BridgeWeather {
  private uniforms = {
    clock: { value: 0 },
    gust: { value: 0 },
    brush: { value: 0 },
    height: { value: 0 },
    impact: { value: new T.Vector4() },
    grime: { value: null as T.Texture | null },
  }
  group = new T.Group()
  private cloth: T.Mesh
  constructor(scene: T.Scene) {
    scene.add(this.group)
    this.group.visible = false
    let state = 99312
    const rnd = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
    const sheets = new T.BufferGeometry()
    const xyz: number[] = [],
      uv: number[] = [],
      colors: number[] = [],
      options: number[] = [],
      indices: number[] = []
    const add = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      alongX: boolean,
      colour: number,
      main = false,
    ) => {
      const offset = xyz.length / 3
      const cols = main ? 78 : 32,
        rows = main ? 60 : 24
      const dye = new T.Color(colour)
      const phase = rnd() * 6
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const u = i / cols,
            v = j / rows,
            t = (u - 0.5) * w
          const sag = main ? 0.064 * (x + t - 15.53) ** 2 : 0.013 * Math.cos(u * 6.28)
          xyz.push(x + (alongX ? t : 0), y + sag - v * h, z + (alongX ? 0 : t))
          uv.push(u, 1 - v)
          options.push(alongX ? 0 : 1, alongX ? 1 : 0, phase, Number(main))
          colors.push(dye.r, dye.g, dye.b)
          if (j * i) {
            const k = offset + (cols + 1) * j + i
            indices.push(k - cols - 2, k - 1, k, k, k - cols - 1, k - cols - 2)
          }
        }
    }
    add(15.52, 4.132, -41.568, 1.562, 1.43, true, 0xf0eedc, true)
    const hues = [0x9fa8b4, 0xae4940, 0xefe1cb, 0x475962, 0x437473, 0xe3c78c, 0x7e8d94, 0xc99472]
    const lines: number[] = []
    const support = (x: number, y: number, z: number, ex: number, ey: number, ez: number) => {
      const a = new T.Vector3(x, y, z),
        b = new T.Vector3(ex, ey, ez)
      const d = b.clone().sub(a)
      const geo = new T.CylinderGeometry(0.014, 0.016, d.length(), 6, 1)
      geo
        .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
        .translate(...a.lerp(b, 0.5).toArray())
      const attr = geo.getAttribute('position')
      for (const i of geo.index!.array) lines.push(attr.getX(i), attr.getY(i), attr.getZ(i))
      geo.dispose()
    }
    for (const [x, y, z] of [
      [9.16, 6.88, -44.7],
      [18.8, 6.98, -38.91],
      [9.31, 1.37, -37.89],
      [18.84, 0.95, -43.91],
      [19.01, 9.6, -45.5],
      [9.28, 12.64, -38.93],
      [9.05, 15.44, -46.7],
      [18.77, 15.64, -36.59],
      [18.8, 18.12, -41.61],
      [9.01, 23.85, -41.74],
    ]) {
      for (const k of [-1, 1]) support(x, y, z + k * 1.89, x < 14 ? 7.96 : 19.94, y + 0.077, z + k * 1.89)
      support(x, y, z - 1.89, x, y, z + 1.89)
      for (let i = 0; i < 4; i++) {
        const wide = 0.45 + 0.29 * rnd()
        add(
          x,
          y,
          z + (i - 1.5) * 0.847,
          wide,
          0.62 + rnd() * 0.92,
          false,
          hues[Math.floor(rnd() * hues.length)],
        )
      }
    }
    const attr = (a: number[], n = 3) => new T.Float32BufferAttribute(a, n)
    const bamboo = new T.BufferGeometry()
    bamboo.setAttribute('position', attr(lines))
    this.group.add(new T.Mesh(bamboo, new T.MeshBasicMaterial({ color: 0x49382b })))
    sheets.setAttribute('position', attr(xyz))
    sheets.setAttribute('uv', attr(uv, 2))
    sheets.setAttribute('linen', attr(options, 4))
    sheets.setAttribute('dye', attr(colors))
    sheets.setIndex(indices)
    const uniforms = this.uniforms
    this.cloth = new T.Mesh(
      sheets,
      new T.ShaderMaterial({
        uniforms,
        side: T.DoubleSide,
        vertexShader: clothVertex,
        fragmentShader: clothFragment,
      }),
    )
    this.group.add(this.cloth)
    const streaks = new T.BufferGeometry()
    const pts: number[] = [],
      speeds: number[] = []
    for (let i = 0; i < 4670; i++) {
      const x = 9.34 + rnd() * 9.32,
        y = rnd() * 31,
        z = -49.58 + rnd() * 17.46
      const a = rnd(),
        b = rnd()
      pts.push(x, y, z, x, y, z)
      speeds.push(0, a, b, 1, a, b)
    }
    streaks.setAttribute('position', attr(pts))
    streaks.setAttribute('seed', attr(speeds))
    const soft = { uniforms, blending: T.AdditiveBlending, transparent: true, depthWrite: false }
    const rain = new T.LineSegments(
      streaks,
      new T.ShaderMaterial({ ...soft, vertexShader: rainVertex, fragmentShader: rainFragment }),
    )
    rain.frustumCulled = false
    this.group.add(rain)
    const particles = new T.BufferGeometry()
    const pos: number[] = [],
      kind: number[] = [],
      tint: number[] = []
    function mote(x: number, y: number, z: number, k: number, r: number, a: number, c: number) {
      pos.push(x, y, z)
      kind.push(k, r, a)
      const color = new T.Color(c)
      tint.push(color.r, color.g, color.b)
    }
    for (let i = 0; i < 55; i++) mote(0, 0, 0, 0, rnd(), rnd(), 0xcee9ff)
    for (const [x, y, z] of [
      [9.97, -0.77, -42.69],
      [18.97, 0.19, -38.07],
      [12.45, 2.63, -49.93],
      [9.06, 4.27, -37.51],
      [17.52, -4.94, -42.78],
      [12.57, -3.28, -36.92],
      [15.17, 6.51, -31.85],
    ]) {
      for (let i = 0; i < 11; i++)
        mote(x + 0.32 * rnd(), y + 0.62 * rnd(), z + 0.42 * rnd(), 1, 1.37 + rnd(), rnd(), 0x92a9ad)
    }
    for (const [x, y, z, c, r] of [
      [14.38, 3.99, -39.29, 0xffbb70, 1.46],
      [19.71, 3.48, -43.64, 0xff3e23, 2.79],
      [19.61, 3.42, -38.2, 0x6eb4f5, 2.32],
      [20.29, 4.29, -40.92, 0x96f1d6, 1.68],
      [23.2, 3.97, -40.71, 0xffb15e, 1.26],
      [8.3, 4.1, -41.76, 0xe2b984, 1.74],
    ]) {
      mote(x, y, z, 2, r, 0.44, c)
      mote(x, y, z, 2, r * 2, 0.138, c)
    }
    particles.setAttribute('position', attr(pos))
    particles.setAttribute('seed', attr(kind))
    particles.setAttribute('tint', attr(tint))
    const vapour = new T.Points(
      particles,
      new T.ShaderMaterial({ ...soft, vertexShader: mistVertex, fragmentShader: mistFragment }),
    )
    vapour.frustumCulled = false
    this.group.add(vapour)
  }
  update(clock: number, p: CrossingPose, height: number, grime: T.Texture) {
    const u = this.uniforms
    u.clock.value = clock
    u.gust.value = p.gust
    u.height.value = height
    u.brush.value = clock - p.swish
    u.impact.value.set(p.last, clock - p.stamp, p.leg, p.footprints)
    u.grime.value = grime
  }
}
