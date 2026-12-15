import * as T from 'three'
import { puppet, cast, opacity } from './actor'

// One shared sheet for every translucent pane, including reflections.
// Bake silhouettes of the real models once at load. Rows are the four
// residents. The first column is still, the others are one stride.
const steps = 8
export function projectResidents(gl: T.WebGLRenderer) {
  const target = new T.WebGLRenderTarget((steps + 1) * 128, cast.length * 256, {
    depthBuffer: false,
    minFilter: T.LinearFilter,
  })
  const scene = new T.Scene()
  const white = new T.MeshBasicMaterial({ color: 0xffffff })
  const eye = new T.OrthographicCamera(-0.5, 0.5, 1.92, -0.08, 0.1, 8)
  eye.position.z = 3
  const previous = gl.getRenderTarget(),
    auto = gl.autoClear
  const clear = gl.getClearColor(new T.Color()),
    alpha = gl.getClearAlpha()
  gl.setRenderTarget(target)
  gl.setClearColor(0, 0)
  gl.clear()
  gl.autoClear = false
  const geometries = new Set<T.BufferGeometry>()
  for (const [row] of cast.entries()) {
    const actor = puppet(scene, white, row)
    for (let col = 0; col <= steps; col++) {
      actor.root.rotation.y = col ? -1.06 : row === 2 ? -0.63 : 0.33
      actor.pose(col ? 'walk' : 'stand', (col - 1) / steps)
      target.viewport.set(col * 128, row * 256, 128, 256)
      gl.setRenderTarget(target)
      gl.render(scene, eye)
    }
    scene.remove(actor.root)
    actor.root.traverse(o => {
      if (o instanceof T.Mesh) geometries.add(o.geometry)
    })
  }
  for (const g of geometries) g.dispose()
  white.dispose()
  gl.setRenderTarget(previous)
  gl.autoClear = auto
  gl.setClearColor(clear, alpha)
  return target.texture
}

export const residentGLSL = /*glsl*/ `
uniform sampler2D uResidents;
// Input is relative to the ground at the actor's feet, in metres.
float residentFrame(vec2 p, float row, float col){
  vec2 uv=vec2(p.x+.5,(p.y+.08)*.5);
  uv=clamp(uv,vec2(.01),vec2(.99));
  return texture2D(uResidents,(uv+vec2(col,row))/vec2(${steps + 1}.,${cast.length}.)).r;
}
float resident(vec2 p,float row,float stride,float blur){
  if(abs(p.x)>.475||p.y>1.86||p.y<-.05)return 0.;
  float col=stride<0.?0.:1.+floor(fract(stride)*${steps}.);
  vec2 d=vec2(blur,0.);
  float a=residentFrame(p,row,col)*4.;
  a+=residentFrame(p-d,row,col)+residentFrame(p+d,row,col);
  a+=residentFrame(p-d.yx,row,col)+residentFrame(p+d.yx,row,col);
  return a*(${opacity}/8.);
}
`
