import * as T from 'three'
import { paint, Props, type Obj } from './props'
import { ease, type Meal } from './dinner'
import { puppet, opacity } from './figure/actor'
export function silhouettes(root: Obj, h: Props) {
  const stage = new T.Scene(),
    cam = new T.OrthographicCamera(-1.355, 1.355, 1.71, -0.06, 0.1, 8)
  cam.position.set(0, 0, 4)
  const target = new T.WebGLRenderTarget(640, 416, { minFilter: T.LinearFilter })
  const black = new T.MeshBasicMaterial({ color: 0x000000 })
  stage.background = new T.Color(0xffffff)
  const people = [puppet(stage, black, 0), puppet(stage, black, 0)]
  const mat = new T.ShaderMaterial({
    uniforms: { mask: { value: target.texture } },
    transparent: true,
    depthWrite: false,
    vertexShader:
      'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 st;uniform sampler2D mask;
 void main(){float a=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++)a+=1.-texture2D(mask,st+vec2(float(i),float(j))*.0022).r;
 gl_FragColor=vec4(.001,.0006,.0002,a*(${opacity}/25.)*smoothstep(0.,.33,st.y));}`,
  })
  const wall = h.mesh(root, mat, new T.PlaneGeometry(3.58, 2.36), 0, 1.18, -3.91)
  wall.castShadow = false
  return (gl: T.WebGLRenderer, m: Meal, t: number) => {
    wall.visible = m.seated
    if (!wall.visible) return
    const [you, him] = people
    you.root.position.x = 0.035 - 0.735 * m.seat
    you.pose('sit', 0, true, { look: m.player })
    him.root.visible = m.guest > 0.001
    him.root.position.set(0.693, (m.guest - 1) * 1.55, 0)
    const turn = ease(m.eating / 0.91) - ease((m.eating - 1.96) / 0.67)
    him.pose(m.eating > 1.78 ? 'eat' : 'sit', 0, true, {
      look: { yaw: m.other.yaw * (1 - turn), pitch: m.other.pitch * (1 - turn) },
      bite: m.eating > 1.78 ? 0.5 - 0.5 * Math.cos((m.eating - 1.78) * 2.31) : 0,
      turn: turn * 1.58,
    })
    wall.position.y = 1.18 + Math.sin(t * 2) * 0.005
    gl.setRenderTarget(target)
    gl.render(stage, cam)
  }
}
export function frosted(h: Props) {
  const map = paint(512, 512, c => {
    c.fillStyle = '#b6b7a3'
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 21500; i++) {
      const x = h.random() * 512,
        y = h.random() * 512
      c.fillStyle = i % 2 ? '#54533749' : '#ebe9cc3f'
      c.fillRect(x, y, h.random() * 6, h.random() * 3)
    }
    for (let i = 0; i < 280; i++) {
      c.fillStyle = '#41382526'
      c.fillRect(h.random() * 512, h.random() * 512, 1, 14 + h.random() * 88)
    }
  })
  return new T.MeshPhongMaterial({ color: 0x74938e, map, transparent: true, opacity: 0.94, shininess: 41 })
}
