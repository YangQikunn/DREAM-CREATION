import * as T from 'three'
import { group, place, type Obj } from '../props'

export const opacity = 0.73
export const cast = [
  { shape: 'straight', height: 173, chest: 1, hips: 1, girth: 1, head: 1, stoop: 0.025, tempo: 1 },
  {
    shape: 'curved',
    height: 161,
    chest: 0.88,
    hips: 1.12,
    girth: 0.91,
    head: 1.02,
    stoop: 0.035,
    tempo: 0.94,
  },
  { shape: 'round', height: 150, chest: 1.06, hips: 1.25, girth: 1.07, head: 1.08, stoop: 0.31, tempo: 0.74 },
  { shape: 'child', height: 125, chest: 0.88, hips: 0.89, girth: 0.89, head: 1.24, stoop: 0.04, tempo: 1.22 },
] as const
export const motions = ['stand', 'walk', 'sit', 'turn', 'serve', 'eat'] as const
export type Motion = (typeof motions)[number]
export const duration: Record<Motion, number> = { stand: 6, walk: 1.3, sit: 6, turn: 7, serve: 7, eat: 9 }
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const sphere = new T.SphereGeometry(1, 28, 20)

const up = V(0, 1, 0)
const { sin, cos, PI } = Math
const { smoothstep: step, lerp } = T.MathUtils

// Each row is a cross section: elevation, half width, half depth and
// optional sagittal offset. Smooth the contour, keeping the ends flat.
type Row = [number, number, number, number?]
function turned(rows: Row[], n = 32) {
  const path = new T.CatmullRomCurve3(rows.map(([y, x, z]) => V(x, y, z)))
  const offsets = new T.CatmullRomCurve3(rows.map(([y, , , d]) => V(0, y, d || 0)))
  const pos: number[] = [],
    indices: number[] = []
  const m = (rows.length - 1) * 3
  for (let j = 0; j <= m; j++) {
    const p = path.getPoint(j / m),
      dz = offsets.getPoint(j / m).z
    for (let i = 0; i < n; i++) {
      const a = (2 * PI * i) / n
      pos.push(p.x * sin(a), p.y, p.z * cos(a) + dz)
      const u = j * n + i,
        v = j * n + ((i + 1) % n)
      if (j) indices.push(u - n, v - n, u, u, v - n, v)
    }
  }
  for (const [edge, dir] of [
    [0, -1],
    [m, 1],
  ]) {
    const k = edge * n
    for (let i = 1; i < n - 1; i++) indices.push(k, k + i + Number(dir < 0), k + i + Number(dir > 0))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// A single continuous shell per torso keeps the jointed, unpainted look.
// Local -Z is the front. Broaden both the belly and back on the stooped figure.
function torso(shape: (typeof cast)[number]['shape']) {
  if (shape === 'round')
    return turned([
      [0.115, 0.132, 0.116, -0.016],
      [0.147, 0.166, 0.152, -0.018],
      [0.205, 0.197, 0.175, -0.019],
      [0.264, 0.204, 0.179, -0.014],
      [0.33, 0.198, 0.17, -0.003],
      [0.397, 0.181, 0.147, 0.012],
      [0.46, 0.148, 0.115, 0.021],
      [0.5, 0.103, 0.083, 0.012],
      [0.515, 0.061, 0.053],
    ])
  if (shape === 'curved') {
    const g = turned(
      [
        [0.14, 0.103, 0.081],
        [0.18, 0.112, 0.086],
        [0.235, 0.127, 0.094],
        [0.282, 0.15, 0.104],
        [0.335, 0.162, 0.112, -0.006],
        [0.38, 0.166, 0.108, -0.004],
        [0.427, 0.16, 0.096],
        [0.475, 0.135, 0.08],
        [0.508, 0.082, 0.062],
        [0.514, 0.059, 0.052],
      ],
      56,
    )
    // Blend a paired bust into the front only, without seams or extra parts.
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const across = (Math.abs(x) - 0.073) / 0.07
      const vertical = (y - 0.335) / (y > 0.335 ? 0.084 : 0.059)
      const fullness = 0.069 * Math.exp(-(across ** 2 + vertical ** 2)) * step(-z, 0.008, 0.079)
      p.setZ(i, z - fullness)
    }
    g.computeVertexNormals()
    return g
  }
  return turned([
    [0.14, 0.094, 0.075],
    [0.157, 0.11, 0.087],
    [0.254, 0.144, 0.107, -0.004],
    [0.35, 0.164, 0.115, -0.009],
    [0.427, 0.171, 0.102],
    [0.474, 0.145, 0.082],
    [0.508, 0.084, 0.063],
    [0.514, 0.059, 0.052],
  ])
}

// The flat end seats against the wrist ball. The rounded end is the only
// visible hand geometry for every figure, including close-up prop poses.
const handShape = turned(
  Array.from({ length: 13 }, (_, i): Row => {
    const angle = (i * PI) / 24
    return [-0.012 - 0.117 * cos(angle), 0.027 * sin(angle), 0.043 * sin(angle)]
  }),
)
const down = V(0, -1, 0)

// First draw the nearest surface to the depth buffer, then shade that
// surface once. Both passes share the opaque room and prop depth.
export function silhouette(wrist?: T.Vector3) {
  const mask = new T.MeshBasicMaterial({ colorWrite: false })
  const ink = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthFunc: T.EqualDepth,
    defines: wrist ? { REACH: 1 } : {},
    uniforms: { density: { value: opacity }, wrist: { value: wrist } },
    vertexShader: `varying vec3 n; varying vec3 eye;
      #ifdef REACH
        uniform vec3 wrist;
        varying float reach;
      #endif
      void main(){
      #ifdef REACH
        reach=distance(wrist,(modelMatrix*vec4(position,1.)).xyz);
      #endif
      vec4 p=modelViewMatrix*vec4(position,1.);eye=-p.xyz;
      n=normalMatrix*normal; gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 n; varying vec3 eye; uniform float density;
      #ifdef REACH
        varying float reach;
      #endif
      void main(){
        vec3 N=normalize(n);
        float edge=pow(1.-abs(dot(N,normalize(eye))),3.);
        float key=max(0.,dot(N,normalize(vec3(.8,1.,-.32))));
        float soft=max(0.,dot(N,normalize(vec3(-.7,.6,.42))));
        vec3 c=vec3(.00015)+vec3(.060,.040,.022)*key*key+vec3(.004,.007,.009)*soft*soft+vec3(.034,.041,.039)*edge;
        gl_FragColor=vec4(c,density);
        #ifdef REACH
          gl_FragColor.a*=1.-smoothstep(.27,.47,reach);
        #endif
        #include <colorspace_fragment>
      }`,
  })
  const layer = new T.Scene()
  return {
    layer,
    ink,
    draw(gl: T.WebGLRenderer, camera: T.Camera, amount: number) {
      ink.uniforms.density.value = amount
      const auto = gl.autoClear
      gl.autoClear = false
      layer.overrideMaterial = mask
      gl.render(layer, camera)
      layer.overrideMaterial = null
      gl.render(layer, camera)
      gl.autoClear = auto
    },
  }
}

// Two-link IK in the puppet's local metre space. A pole selects the
// bend direction and keeps knees and elbows from flipping at extension.
export function hinge(a: T.Vector3, b: T.Vector3, pole: T.Vector3, l: number, r: number) {
  const axis = b.clone().sub(a)
  if (axis.lengthSq() < 1e-12) axis.set(0, 0, 1e-6)
  const d = T.MathUtils.clamp(axis.length(), Math.abs(l - r) + 0.0001, l + r - 0.0001)
  axis.normalize()
  b.copy(a).addScaledVector(axis, d)
  const along = (l * l - r * r + d * d) / (2 * d)
  const bend = pole.clone().addScaledVector(axis, -axis.dot(pole))
  if (bend.lengthSq() < 1e-10) bend.crossVectors(axis, Math.abs(axis.y) < 0.9 ? up : V(1, 0, 0))
  bend.normalize()
  return a
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(bend, Math.sqrt(Math.max(0, l * l - along * along)))
}

function limb(
  root: Obj,
  mat: T.Material,
  len: number,
  radius: number,
  start: number,
  end: number,
  bulge: number,
) {
  const g = turned([
    [0, radius * 0.73, radius * 0.72],
    [0.08, radius * 0.89, radius * 0.87],
    [bulge, radius, radius * 0.96],
    [0.85, radius * 0.7, radius * 0.71],
    [1, radius * 0.58, radius * 0.6],
  ])
  const m = place(root, new T.Mesh(g, mat), 0, 0, 0)
  m.scale.y = len - start - end
  return (a: T.Vector3, b: T.Vector3) => {
    const dir = b.clone().sub(a).normalize()
    m.position.copy(a).addScaledVector(dir, start)
    m.quaternion.setFromUnitVectors(up, dir)
  }
}

// Only the reaching arm enters the frame. Let its upper end disappear
// into shadow even when the player turns to look for the owner.
export function reachingArm() {
  const root = new T.Group()
  const pass = silhouette(root.position)
  pass.layer.add(root)
  const g = cast[2].girth,
    scale = cast[2].height / 173
  root.scale.setScalar(scale)
  const upper = limb(root, pass.ink, 0.314, 0.057 * g, 0, 0.023, 0.37)
  const fore = limb(root, pass.ink, 0.265, 0.047 * g, 0.023, 0.014, 0.27)
  const joint = (r: number) => {
    const mesh = place(root, new T.Mesh(sphere, pass.ink), 0, 0, 0)
    mesh.scale.setScalar(r * g)
    return mesh
  }
  const elbow = joint(0.044)
  joint(0.031)
  const palm = place(root, new T.Mesh(handShape, pass.ink), 0, 0, 0)
  return (
    gl: T.WebGLRenderer,
    eye: T.Camera,
    frame: Obj,
    grip: T.Vector3,
    offset: T.Vector3,
    bend: T.Vector3,
    shoulder: T.Vector3,
    amount: number,
  ) => {
    root.position.copy(frame.localToWorld(grip.clone().add(offset)))
    root.quaternion.copy(frame.getWorldQuaternion(new T.Quaternion()))
    palm.quaternion.setFromUnitVectors(down, offset.clone().normalize().negate())
    const mid = elbow.position.copy(bend).normalize().multiplyScalar(0.265)
    fore(mid, V())
    upper(shoulder.clone().normalize().multiplyScalar(0.314).add(mid), mid)
    pass.draw(gl, eye, opacity * amount)
  }
}

// Live acting cues come from the recorded gaze and the chapter clock.
// When omitted, the review room plays the original looping motions.
interface Acting {
  look?: { yaw: number; pitch: number }
  turn?: number
  bite?: number
  rise?: number
  duck?: number
}
export function puppet(layer: Obj, mat: T.Material, index: number) {
  const type = cast[index],
    scale = type.height / 173
  const root = group(layer)
  root.scale.setScalar(scale)
  const part = (p: Obj, g: T.BufferGeometry, x = 0, y = 0, z = 0) => place(p, new T.Mesh(g, mat), x, y, z)
  const oval = (p: Obj, x: number, y: number, z: number, w: number, h = w, d = w) => {
    const m = part(p, sphere, x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  const pelvis = group(root),
    spine = group(root),
    head = group(spine, 0, 0.564, 0)
  const hip = type.hips * 0.104,
    shoulder = type.chest * 0.183
  const waist = part(
    pelvis,
    turned([
      [-0.099, 0.052, 0.061],
      [-0.079, 0.099, 0.09],
      [-0.021, 0.137, 0.109],
      [0.048, 0.145, 0.105],
      [0.091, 0.12, 0.087],
    ]),
  )
  const round = type.shape === 'round'
  waist.scale.set(type.hips, 1, round ? 1.36 : 1)
  if (round) oval(pelvis, 0, 0.101, -0.009, 0.156, 0.09, 0.139)
  else oval(pelvis, 0, 0.101, 0, 0.085, 0.083, 0.077)
  const ribs = part(spine, torso(type.shape))
  ribs.name = 'torso'
  if (!round) ribs.scale.set(type.chest, 1, type.girth)
  part(
    spine,
    turned([
      [0.497, 0.052, 0.051],
      [0.536, 0.047, 0.047],
      [0.582, 0.045, 0.045],
    ]),
  )
  oval(spine, 0, 0.569, 0, 0.047)
  // A slight planar chin and a full occiput give the blank face a direction.
  const skull = part(
    head,
    turned([
      [0.009, 0.043, 0.048, -0.048],
      [0.036, 0.065, 0.076, -0.03],
      [0.084, 0.088, 0.103, -0.013],
      [0.153, 0.098, 0.113],
      [0.201, 0.085, 0.102, 0.004],
      [0.232, 0.054, 0.068, 0.006],
      [0.244, 0.025, 0.031, 0.007],
      [0.247, 0.002, 0.002, 0.007],
    ]),
  )
  skull.scale.setScalar(type.head)
  spine.scale.y = (type.stoop > 0.2 ? 1.006 : 0.974) - (type.head - 1) * 0.289
  const limbs = [-1, 1].map(s => {
    const g = type.girth
    const arm = limb(root, mat, 0.314, 0.057 * g, 0.042, 0.023, 0.37),
      fore = limb(root, mat, 0.265, 0.047 * g, 0.023, 0.014, 0.27)
    const thigh = limb(root, mat, 0.43, 0.086 * g, 0.05, 0.037, 0.28),
      calf = limb(root, mat, 0.432, 0.066 * g, 0.042, 0.024, 0.28)
    const foot = group(root)
    foot.name = s > 0 ? 'right foot' : 'left foot'
    oval(foot, 0, -0.037, -0.053, 0.053, 0.046, 0.128)
    oval(foot, 0, -0.022, -0.009, 0.045, 0.053, 0.071)
    const joints = [0.066, 0.044, 0.031, 0.079, 0.06, 0.043].map(r => oval(root, 0, 0, 0, r * g))
    // Hand and tableware share the actor scale, independent of arm thickness.
    const palm = part(root, handShape)
    palm.name = s > 0 ? 'right hand' : 'left hand'
    return { s, arm, fore, thigh, calf, foot, joints, palm }
  })
  // Keep props outside the translucent actor pass.
  const bowl = V(),
    tip = V(),
    gripPoint = V()
  const stoop = type.stoop
  const seatY = 0.46 / scale + 0.098
  function pose(action: Motion, u: number, dining = false, cue?: Acting) {
    const phase = u * PI * 2,
      walking = action === 'walk',
      eating = action === 'eat',
      serving = action === 'serve'
    const seated = eating || action === 'sit'
    // In the narrow dining room the sitter is already on the bench.
    const sit =
      action === 'sit' && !dining
        ? step(u, 0.05, 0.39) - step(u, 0.72, 0.985)
        : Number(seated) * (1 - (cue?.rise ?? 0))
    const crouch = sin(sit * PI)
    const stride = walking ? sin(phase) : 0
    const look = action === 'turn' ? step(u, 0.15, 0.43) - step(u, 0.68, 0.95) : 0
    const extend = serving ? step(u, 0.075, 0.415) - step(u, 0.735, 0.985) : 0
    const cycle = (u * 2) % 1
    const bite =
      cue?.bite ?? (eating ? step(cycle, 0.12, 0.46) - step(cycle, 0.58, u > 0.5 ? 0.74 : 0.92) : 0)
    const gaze = eating && !cue ? step(u, 0.82, 0.91) - step(u, 0.96, 1) : 0
    const sway = 0.008 * sin(phase)
    const rise = walking ? 0.036 * stride * stride : 0
    const duck = cue?.duck ?? 0
    const yaw = T.MathUtils.clamp(cue?.look?.yaw ?? 0, -1.45, 1.45)
    const nod = T.MathUtils.clamp(cue?.look?.pitch ?? 0, -0.87, 0.78)
    // The table prevents a full step forward. A little knee flexion
    // keeps the heels planted at the end of the window replay.
    const standingY = cue?.rise ? 0.91 : 0.94
    const base = V(
      walking ? -0.032 * cos(phase) : sway - 0.055 * yaw,
      lerp(standingY - rise - 0.064 * extend, seatY, sit) - duck * 0.24,
      extend * 0.014 - (seated ? (cue?.rise ? 0.205 : 0.37) * (1 - sit) : 0),
    )
    pelvis.position.copy(base)
    pelvis.rotation.y = stride * 0.12
    spine.position.copy(base)
    const pitch = stoop + 0.012 * sin(phase * 2) + 0.28 * extend + 0.155 * sit + 0.38 * crouch + 0.08 * bite
    spine.rotation.set(-pitch, -0.33 * look - stride * 0.14 - 0.32 * gaze, sway * 1.5, 'YXZ')
    head.rotation.set(
      0.6 * stoop - 0.065 - 0.14 * extend - 0.19 * bite + 0.13 * gaze + 0.02 * sin(phase),
      -1.22 * look - 1.38 * gaze + 0.045 * sin(phase),
      0.075 * look,
      'YXZ',
    )
    if (cue) {
      spine.rotation.y += yaw * 0.34 + (cue.turn ?? 0) * 0.39
      spine.rotation.z += yaw * 0.093
      spine.rotation.x += nod * 0.24 - duck * 0.28
      head.rotation.y += yaw * 0.66 + (cue.turn ?? 0) * 0.61
      head.rotation.x += nod * 0.76 + duck * 0.67
    }
    spine.updateMatrix()
    head.updateMatrix()
    const mouth = V(0, 0.058 * type.head, -0.12 * type.head)
      .applyMatrix4(head.matrix)
      .applyMatrix4(spine.matrix)
    if (serving) {
      const tableHeight = dining ? 0.755 / scale : 0.76
      bowl.set(
        0,
        lerp(Math.max(1.105, tableHeight + 0.097), tableHeight + 0.051, extend) + sin(extend * PI) * 0.056,
        -0.32 - 0.195 * extend,
      )
    } else bowl.set(-0.114, (cue?.rise ? base.y : seatY) + 0.357 + 0.043 * bite, -0.397 + 0.01 * bite)
    tip
      .copy(bowl)
      .add(V(0.02, 0.092, 0))
      .lerp(mouth, bite)
    tip.y += sin(bite * PI) * 0.052
    gripPoint.copy(tip).add(V(0.146, 0.069 - 0.059 * bite, -0.009 - 0.071 * bite))
    for (const { s, arm, fore, thigh, calf, foot, joints, palm } of limbs) {
      const a = V(s * shoulder, 0.435, 0).applyMatrix4(spine.matrix)
      const b = V(s * hip, 0, 0)
        .applyQuaternion(pelvis.quaternion)
        .add(base)
      const lift = walking ? Math.max(0, s * cos(phase)) : 0
      const seatedAnkle = Math.max(0.083, seatY - 0.507)
      const heel = V(
        s * (hip + 0.032),
        seated ? lerp(0.083, seatedAnkle, sit) : 0.083 + 0.102 * lift,
        seated ? -0.393 + s * 0.042 : 0.024 - s * stride * 0.245,
      )
      const knee = hinge(b, heel, V(s * 0.081, 0, -1), 0.43, 0.432)
      thigh(b, knee)
      calf(knee, heel)
      foot.position.copy(heel)
      foot.rotation.set(0.42 * lift * stride * s, -s * 0.12, 0)
      const wrist = V(
        s * (shoulder + (round ? 0.12 : 0.091)),
        a.y - 0.548 + 0.125 * stride * stride,
        a.z - 0.054 + s * stride * 0.267,
      )
      palm.rotation.set(0.21, 0, s * 0.08, 'XYZ')
      if (serving || (eating && s < 0)) {
        wrist.copy(bowl).add(V(s * 0.108, 0.021, 0.049))
        palm.rotation.set(0, -s * 0.49, -s * 1.11, 'YZX')
      } else if (eating) {
        wrist.copy(gripPoint).add(V(0.047, -0.044, 0.044))
        palm.quaternion.setFromUnitVectors(down, gripPoint.clone().sub(wrist).normalize())
      } else if (seated) {
        wrist.lerp(V(s * (hip + 0.07), base.y + 0.138, -0.329), sit)
        palm.rotation.set(0.21 + 1.05 * sit, 0, -s * 0.19)
      }
      const elbow = hinge(a, wrist, V(s * (round ? 0.58 : eating ? 0.25 : 0.36), -1, 0.43), 0.314, 0.265)
      arm(a, elbow)
      fore(elbow, wrist)
      palm.position.copy(wrist)
      ;[a, elbow, wrist, b, knee, heel].forEach((p, i) => joints[i].position.copy(p))
    }
  }
  return { root, pose, bowl, tip, gripPoint, scale }
}
