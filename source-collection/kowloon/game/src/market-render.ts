import { residentGLSL } from './figure/projection'
import * as T from 'three'
import { curtainWidth, railY, railZ, rack, wing, type XYZ } from './plan'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function initialPose() {
  return { power: 1, flow: 1, needle: 0, open: 0, pull: 0, glimpse: 0 }
}
export type MarketPose = ReturnType<typeof initialPose>

const plasticVertex = /*glsl*/ `
  attribute float strip;
  varying vec2 vUv;
  varying float vIndex;
  varying vec3 vWorld;
  uniform float t,open;
  void main(){
    vec3 p=position;
    float h=1.-uv.y;
    float dir=sign(strip);
    float sweep=1.-abs(strip)/6.;
    float sway=sin(t*2.72+strip*.82+h*4.)*.035+cos(t*1.54+strip)*.017;
    float arch=smoothstep(0.,.47,h);
    p.x+=dir*open*arch*(.072+.475*sweep)+sway*h*h*.337;
    p.y+=open*arch*.083*sweep;
    p.z+=.008*sin(uv.x*9.+strip*7.2)+.016*cos(strip*4.4)+h*h*sway+
         open*arch*dir*(.077*sin(strip*2.+h*4.)+.062);
    vWorld=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    vUv=uv;
    vIndex=strip;
  }
`
const plasticFragment = /*glsl*/ `
  varying vec2 vUv;
  varying float vIndex;
  varying vec3 vWorld;
  uniform vec2 size;
  uniform sampler2D backdrop,stain;
  ${residentGLSL}
  uniform float power,torch,glimpse;
  float sq(float a){return a*a;}
  void main(){
    vec2 uv=gl_FragCoord.xy/size;
    vec2 q=vUv;
    float k=vIndex;
    float grain=texture2D(stain,vec2(q.x*.212+k*.61,q.y*2.37)).r;
    float film=texture2D(stain,vec2(q.x*.61+k*.347,q.y*.4)).g;
    float scratch=texture2D(stain,vec2(q.x*1.32+k*.147,q.y*.057)).r;
    vec2 edge=abs(q-.5);
    float rim=smoothstep(.444,.5,edge.x);
    float wrinkle=sin(9.27*q.x-1.87*q.y+k*.477);
    vec2 distortion=vec2(wrinkle*.006+(film-.3)*.011+sin(k*8.74)*.003,
                       .001+grain*.009+sin(k*7.21)*.007);
    float fog=1.-smoothstep(3.,8.,distance(vWorld,cameraPosition));
    vec3 bg=textureLod(backdrop,clamp(uv+distortion,vec2(.002),vec2(.998)),.54+1.95*abs(grain-.35)+.62*rim).rgb;
    vec3 through=bg*mix(vec3(.196,.143,.096),vec3(.912,.752,.402),smoothstep(.016,.48,film));
    // Behind the dirty vinyl, a shape recedes along the aisle.
    vec3 eyeRay=vWorld-cameraPosition;
    vec2 behind=vWorld.xy+eyeRay.xy*.31/max(.17,-eyeRay.z);
    float x=behind.x-1.77+(1.-glimpse)*.537+(grain-.24)*.087+wrinkle*.016;
    float y=behind.y;
    float shade=resident(vec2(x*.89,y),0.,-1.,.014)*glimpse*
                smoothstep(.01,.16,-eyeRay.z)*(.13+.87*smoothstep(.035,1.31,y));
    float glare=pow(max(.01,wrinkle),6.)*.164+rim*.11+.016;
    vec3 sheen=vec3(.017,.038,.036)+vec3(.34,.074,.025)*power;
    float ray=length(uv-.5);
    float spot=torch*exp(-sq(ray*5.45))*smoothstep(-3.,1.,3.86-distance(cameraPosition,vWorld));
    vec3 filmColor=through+
       (sheen+vec3(1.,.82,.48)*spot)*(glare+scratch*.17+grain*.062)
       +vec3(.028,.018,.008)*(1.-q.y+.13)+rim*vec3(.032,.043,.027);
    // Backlight through vinyl scatters, with only the wet ridges retaining glare.
    float spill=exp(-sq((y-1.52)*1.84)-sq(x*1.36))*glimpse;
    filmColor+=vec3(.026,.064,.042)*spill;
    filmColor*=1.-shade*(1.-.18*rim-.12*spot);
    gl_FragColor=vec4(mix(vec3(.08,.043,.025),filmColor,.22+.78*fog),.944);
  }
`
const streamVertex = /*glsl*/ `
 varying vec2 vUv;
 varying vec3 ray,n;
 uniform float t,flow;
 void main(){
   float h=1.-uv.y;
   vec3 p=position;
   float pulse=sin(h*42.-t*32.)+.4*sin(h*82.-t*55.);
   p.xz*=sqrt(flow)*(.75+.042*pulse+.03*sin(uv.x*31.4+t*17.));
   p.x+=h*h*.0028*pulse;
   p.y-=pow(1.-flow,4.)*.34;
   vUv=uv;
   vec4 w=modelMatrix*vec4(p,1.);
   ray=cameraPosition-w.xyz;
   n=mat3(modelMatrix)*normal;
   gl_Position=projectionMatrix*viewMatrix*w;
 }
`
const streamFragment = /*glsl*/ `
 varying vec2 vUv;
 varying vec3 ray,n;
 uniform float t,flow,power,torch;
 void main(){
   float s=sin(73.*vUv.y+t*62.+vUv.x*9.);
   vec3 N=normalize(n+vec3(.07*s,.22*s,.11*cos(38.*vUv.y+t*32.)));
   vec3 r=reflect(-normalize(ray),N);
   float edge=pow(1.-abs(dot(normalize(ray),N)),3.);
   float glint=pow(max(0.,1.-abs(r.x+.33)),14.);
   vec3 c=vec3(.036,.068,.075)+vec3(.38,.52,.55)*(edge+glint)+vec3(1.,.33,.095)*power*pow(max(r.z,0.),8.)+torch*.16;
   gl_FragColor=vec4(c,sqrt(flow)*(.29+.5*edge+.22*glint));
 }
`
const bowlFragment = /*glsl*/ `
 varying vec2 vUv;
 varying vec3 ray;
 uniform float t,flow,power,torch,age;
 void main(){
   vec2 q=vUv-.5;
   float d=length(q+vec2(.023,-.023));
   float noise=sin(43.*q.x+t*4.)*cos(37.*q.y-t*3.);
   float front=age-d*1.15;
   float wave=flow*sin(81.*d-t*20.+noise*1.45)*exp(-6.*d);
   if(front>0.)wave+=.46*exp(-front*7.-d*3.)*sin(front*42.);
   float edge=smoothstep(.466,.502,length(q));
   vec2 slope=normalize(q+.0001)*(wave*.26-edge*.19)+.023*vec2(noise,sin(q.y*55.+t));
   vec3 N=normalize(vec3(slope.x,1.,-slope.y));
   vec3 r=reflect(-normalize(ray),N);
   float fres=.045+.955*pow(1.-max(0.,dot(N,normalize(ray))),4.);
   float strip=exp(-abs(r.x+.27+r.z*.22)*45.);
   vec3 sky=vec3(.17,.31,.34)*(.62+.22*noise+strip*3.)+vec3(3.,.65,.19)*power*pow(max(0.,r.y),12.);
   float foam=flow*exp(-28.*d)*(.71+.35*sin(56.*t+noise*9.));
   vec3 bed=vec3(.015,.031,.025)*(.64+.36*noise)+vec3(.038,.012,.004)*power*(.45+q.x);
   bed+=vec3(.11,.075,.048)*smoothstep(.38,.49,length(q))*smoothstep(-.4,.24,q.y);
   gl_FragColor=vec4(mix(bed,sky,fres)+foam*.55+torch*(.042+.15*strip)+edge*.029,.84+fres*.16);
 }
`
export class MarketRender {
  pose = initialPose()
  screen: T.WebGLRenderTarget
  private focus = new T.Vector3(...wing.curtain)
  private curtainBox = new T.Box3(new T.Vector3(1.1, 0, -18.5), new T.Vector3(2.59, 2.25, -18.112))
  private visible = new T.Frustum()
  private glass: T.Mesh
  private group = new T.Group()
  private stream: T.Mesh
  private flies: T.Points
  private waterDrops: T.Points
  private items = new Map<string, T.Mesh[]>()
  assignResidents(texture: T.Texture) {
    this.u.uResidents.value = texture
  }
  private u = {
    uResidents: { value: null as T.Texture | null },
    backdrop: { value: null as T.Texture | null },
    stain: { value: null as T.Texture | null },
    size: { value: new T.Vector2() },
    t: { value: 0 },
    open: { value: 0 },
    flow: { value: 1 },
    age: { value: 10 },
    power: { value: 1 },
    torch: { value: 0 },
    glimpse: { value: 0 },
  }
  private shift = new T.Matrix4()
  private quat = new T.Quaternion()
  private pivot = new T.Vector3()
  private euler = new T.Euler()
  private transform = new T.Matrix4()
  private unit = new T.Vector3(1, 1, 1)
  constructor(scene: T.Scene, type: T.TextureDataType) {
    this.screen = new T.WebGLRenderTarget(1, 1, {
      type,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    })
    this.u.backdrop.value = this.screen.texture
    const strips: T.BufferGeometry[] = []
    for (let i = 0; i < 10; i++) {
      const strip = i - 4.5
      const h = 2.143 - 0.013 * Math.sin(i * 1.8)
      const g = new T.PlaneGeometry(curtainWidth / 10 + 0.008, h, 7, 18)
      g.translate(wing.curtain[0] + (strip * curtainWidth) / 10, 2.213 - h * 0.5, wing.curtain[2])
      g.setAttribute(
        'strip',
        new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(strip), 1),
      )
      strips.push(g)
    }
    this.glass = new T.Mesh(
      mergeGeometries(strips),
      new T.ShaderMaterial({
        vertexShader: plasticVertex,
        fragmentShader: plasticFragment,
        side: T.DoubleSide,
        uniforms: this.u,
        transparent: true,
        depthWrite: true,
        forceSinglePass: true,
      }),
    )
    this.glass.frustumCulled = false
    strips.forEach(g => g.dispose())
    this.stream = new T.Mesh(
      new T.CylinderGeometry(0.014, 0.009, 0.33, 24, 64, true),
      new T.ShaderMaterial({
        uniforms: this.u,
        vertexShader: streamVertex,
        fragmentShader: streamFragment,
        transparent: true,
        depthWrite: false,
      }),
    )
    this.stream.position.set(wing.water[0], 0.901, wing.water[2])
    const pool = new T.Mesh(
      new T.CircleGeometry(0.216, 64),
      new T.ShaderMaterial({
        uniforms: this.u,
        vertexShader:
          'varying vec2 vUv; varying vec3 ray; void main(){vUv=uv;ray=cameraPosition-(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: bowlFragment,
        transparent: true,
        depthWrite: false,
      }),
    )
    pool.position.set(1.29, 0.752, -15.543)
    pool.rotation.x = -Math.PI / 2
    const rim = new T.Mesh(
      new T.TorusGeometry(0.217, 0.003, 8, 64),
      new T.MeshBasicMaterial({ color: 0x947358 }),
    )
    rim.position.set(1.29, 0.754, -15.543)
    rim.rotation.x = -Math.PI / 2
    this.group.add(rim)
    const dots = (n: number, color: number, size: number) => {
      const g = new T.BufferGeometry()
      g.setAttribute(
        'position',
        new T.Float32BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage),
      )
      const points = new T.Points(g, new T.PointsMaterial({ color, size, sizeAttenuation: true }))
      points.frustumCulled = false
      return points
    }
    this.flies = dots(11, 0x190d0a, 0.008)
    this.waterDrops = dots(42, 0x9baaa6, 0.0026)
    this.group.add(this.stream, pool, this.flies, this.waterDrops)
    scene.add(this.group, this.glass)
    this.glass.visible = false
  }
  assignDust(t: T.Texture) {
    this.u.stain.value = t
  }
  bind(name: string, mesh: T.Mesh) {
    if (!this.items.has(name)) this.items.set(name, [])
    this.items.get(name)!.push(mesh)
  }
  resize(w: number, h: number) {
    this.screen.setSize(Math.max(2, Math.floor(w * 0.41)), Math.max(2, Math.floor(h * 0.41)))
    this.u.size.value.set(w, h)
  }
  private move(name: string, p: XYZ, rx = 0, ry = 0, rz = 0, lift = 0) {
    this.pivot.set(p[0], p[1] + lift, p[2])
    this.quat.setFromEuler(this.euler.set(rx, ry, rz))
    this.transform.compose(this.pivot, this.quat, this.unit)
    this.transform.multiply(this.shift.makeTranslation(-p[0], -p[1], -p[2]))
    const parts = this.items.get(name)
    if (!parts) return
    for (const m of parts) {
      m.matrix.copy(this.transform)
      m.matrixWorldNeedsUpdate = true
    }
  }
  update(t: number, torch: number, depth: number) {
    this.glass.visible = false
    this.group.visible = depth > 5 && depth < 26
    if (!this.group.visible) return
    const { power, flow, needle, open, pull, glimpse } = this.pose
    this.u.t.value = t
    this.u.open.value = open
    this.u.flow.value = flow
    this.u.power.value = power
    this.u.torch.value = torch
    this.u.glimpse.value = glimpse
    this.stream.visible = flow > 0.019
    const age = this.u.age.value
    this.waterDrops.visible = flow > 0.065 || age < 0.22
    this.move(
      'bigLamp',
      wing.bigLamp,
      0.024 * Math.sin(3.27 * t),
      0,
      0.065 * Math.sin(3.44 * t) + 0.032 * pull,
    )
    this.move(
      'littleLamp',
      wing.littleLamp,
      0.043 * Math.sin(3.41 * t + 0.27),
      0,
      0.036 * Math.sin(3.64 * t) + 0.108 * pull,
    )
    this.move('lever', wing.tap, 0, (1 - flow) * 2.516, 0)
    this.move('needle', wing.scale, 0, 0, -needle * 3.476 + 0.01 * Math.sin(t * 4))
    this.move('pan', wing.scale, 0, 0, 0.02 * Math.sin(t * 2.36), -needle * 0.043)
    this.move(
      'string',
      [wing.cord[0], 2.18, wing.cord[2]],
      0.026 * Math.cos(t * 3.1),
      0,
      0.043 * Math.sin(t * 3.86) - 0.102 * pull,
      -pull * 0.093,
    )
    this.move('fan', wing.fan, 0, 0, t * -6.37 + 0.15 * Math.sin(6.271 * t))
    for (let i = 0; i < rack.length; i++)
      this.move(
        'hang' + i,
        [rack[i], railY, railZ],
        0.051 * Math.sin(3.6 * t + i * 0.53),
        0.076 * Math.sin(t * 1.312 + 2 * i),
        0.036 * Math.cos(t * 4.09 + i * 0.9),
      )
    const p = this.flies.geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++)
      p.setXYZ(
        i,
        0.179 + 0.497 * Math.sin(4 * i + 3.2 * t) + 0.041 * Math.sin(23 * t + i),
        1.326 + 0.205 * Math.sin(2.121 * t + i * 2.834) + 0.048 * Math.cos(t * 15 + i),
        -15.882 + 0.285 * Math.sin(2 * t + i * 7.3) + 0.12 * Math.cos(t * 4.3 + i * 3.11),
      )
    p.needsUpdate = true
    const b = this.waterDrops.geometry.getAttribute('position')
    for (let i = 0; i < b.count; i++) {
      if (flow < 0.065) {
        const f = Math.max(0, age) / 0.21
        if (age < 0)
          b.setXYZ(i, 1.28, 1.066 - 0.312 * Math.pow(Math.max(0, 1 + age / 0.254), 2) + i * 0.00016, -15.553)
        else
          b.setXYZ(
            i,
            1.28 + 0.049 * f * Math.sin(i * 4),
            0.754 + (0.14 * f * (1 - f) * (i % 7)) / 7,
            -15.553 + 0.049 * f * Math.cos(i * 4),
          )
        continue
      }
      const f = (t * (4.3 + (i % 4)) + i * 0.141) % 1
      b.setXYZ(
        i,
        1.28 + 0.064 * f * Math.sin(i * 3.64),
        0.754 + flow * (0.056 + 0.019 * (i % 9)) * f * (1 - f),
        -15.553 + 0.064 * f * Math.cos(i * 3.64),
      )
    }
    b.needsUpdate = true
  }
  // Render the shop behind the strips before adding the refractive surface.
  impact(age: number) {
    this.u.age.value = age
  }
  transmit(gl: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
    if (!this.group.visible || camera.position.distanceToSquared(this.focus) > 93) return
    this.visible.setFromProjectionMatrix(
      this.transform.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    if (!this.visible.intersectsBox(this.curtainBox)) return
    gl.setRenderTarget(this.screen)
    gl.render(scene, camera)
    this.glass.visible = true
  }
}
