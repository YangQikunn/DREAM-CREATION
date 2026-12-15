import * as T from './vendor/three.module.js'
import {axis,build,V,hotspots} from './world.js'
import {probes,localLights,low,size,skyShader,shadows} from './light.js'
import {vertex,material,ground,dome,fullscreen,post,meter,prefilter} from './shaders.js'

import {loadMaps} from './maps.js'
import {seatHakimi} from './hakimi.js'
import {controls,soundtrack,dropAge,sources} from './sound.js'
import {tour,duration,distance,stepLength} from './motion.js'
const capture=new URLSearchParams(location.search).has('capture')
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:capture})
const canvas=renderer.domElement, hud=document.querySelector('aside')
document.body.appendChild(canvas)
hud.hidden=capture
const listen=capture?null:controls(hud.querySelector("button"))
const gl=renderer.getContext()
if(!gl.getExtension('EXT_color_buffer_float'))throw Error('Requires WebGL2 float color buffers')
const solid=build()
const camera=new T.PerspectiveCamera(54.2,1,.04,145),mirror=camera.clone()
const scene=new T.Scene(),screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
const hdr=(w,h,depthBuffer)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer})
const env=hdr(2048,1024,false),reflection=hdr(8,8,true),frame=hdr(8,8,true)
frame.samples=2
frame.texture.generateMipmaps=false;frame.texture.minFilter=T.LinearFilter
const reduced=hdr(8,8,false)
frame.depthTexture=new T.DepthTexture(8,8,T.UnsignedIntType)
const glows=Array.from({length:6},()=>new T.Vector4())
env.texture.wrapS=T.RepeatWrapping
const full=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:fullscreen,fragmentShader:skyShader}))
screen.add(full);renderer.setRenderTarget(env);renderer.render(screen,ortho)
full.material.dispose()
const mirrorVP=new T.Matrix4()
const uniforms=data=>Object.fromEntries(Object.entries(data).map(([k,value])=>[k,{value}]))
const maps=await loadMaps()
const common=uniforms({...maps,...shadows(renderer,solid,maps.atlas),sky:env.texture,bulbs:localLights(),field:probes(),low,extent:size})
const surface=(fragmentShader,more={})=>new T.ShaderMaterial({vertexShader:vertex,fragmentShader,uniforms:{...common,...uniforms(more)},side:T.DoubleSide})
const shells=new T.Mesh(solid,surface(material))
const sky=new T.Mesh(new T.SphereGeometry(100,28,16),surface(dome))
const drips=sources.map(([x,z,h])=>new T.Vector4(x,z,0,h))
const beads=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xadaeaf}),3)
const dropMatrix=new T.Matrix4()
beads.frustumCulled=false
scene.add(beads)
const floor=new T.Mesh(new T.PlaneGeometry(145,145).rotateX(-Math.PI/2),surface(ground,{mirrorVP,drips,reflection:reflection.texture,lamps:[0,1,4,5].map(i=>hotspots[i][0])}))
scene.add(shells,sky,floor)
const hakimi=await seatHakimi(scene,common)
const downsample=new T.ShaderMaterial({vertexShader:fullscreen,fragmentShader:prefilter,uniforms:uniforms({source:frame.texture})})
const exposurePass=new T.ShaderMaterial({vertexShader:fullscreen,fragmentShader:meter,uniforms:uniforms({hdr:reduced.texture,previous:null,blend:1})})
let eye=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false}),lastEye=eye.clone(),prevTime=-1
const finish=new T.ShaderMaterial({vertexShader:fullscreen,fragmentShader:post,uniforms:uniforms({eye:null,clock:0,hdr:frame.texture,filtered:reduced.texture,depthTex:frame.depthTexture,glows,aspect:1})})
function resize(){
 const scale=capture?1:Math.min(devicePixelRatio,1.5,1600/innerWidth)
 const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale)
 renderer.setSize(w,h,false);canvas.style.width='100vw';canvas.style.height='100vh'
 camera.aspect=w/h;camera.updateProjectionMatrix()
 reflection.setSize(Math.round(.75*w),Math.round(.75*h));frame.setSize(w,h);reduced.setSize(Math.ceil(w/4),Math.ceil(h/4))
 finish.uniforms.aspect.value=w/h
}
resize();addEventListener('resize',resize)
function draw(t){
 hakimi.pose(t)
 for(const [i,q] of drips.entries()){
  q.z=dropAge(t,i)
  if(q.w===0)continue
  const dt=q.z<0?q.z+Math.sqrt(q.w/4.905):0
  const y=q.w-4.905*dt*dt
  dropMatrix.makeScale(.0063,y>0?.012+.029*dt:.009,.0063).setPosition(q.x,y>0?y:q.w,q.y)
  beads.setMatrixAt(i,dropMatrix)
 }
 beads.instanceMatrix.needsUpdate=true
 const {x,y,z}=camera.position,{x:pitch,y:yaw,z:roll}=camera.rotation
 mirror.position.set(x,-y,z);mirror.rotation.set(-pitch,yaw,-roll,'YXZ')
 mirror.projectionMatrix.copy(camera.projectionMatrix)
 mirror.updateMatrixWorld()
 mirrorVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
 floor.visible=false
 renderer.setRenderTarget(reflection);renderer.render(scene,mirror)
 floor.visible=true
 renderer.setRenderTarget(frame);renderer.render(scene,camera)
 for(let i=0;i<glows.length;i++){
  const [source,energy]=hotspots[i],v=source.clone().applyMatrix4(camera.matrixWorldInverse)
  const depth=-v.z
  v.applyMatrix4(camera.projectionMatrix)
  glows[i].set(v.x*.5+.5,v.y*.5+.5,depth,energy)
 }
 full.material=downsample
 renderer.setRenderTarget(reduced);renderer.render(screen,ortho)
 exposurePass.uniforms.blend.value=prevTime<0||t<=prevTime?1:1-Math.exp(-2.62*(t-prevTime))
 prevTime=t
 exposurePass.uniforms.previous.value=lastEye.texture
 full.material=exposurePass
 renderer.setRenderTarget(eye);renderer.render(screen,ortho)
 finish.uniforms.eye.value=eye.texture
 const tmp=lastEye;lastEye=eye;eye=tmp
 full.material=finish
 finish.uniforms.clock.value=t
 renderer.setRenderTarget(null);renderer.render(screen,ortho)
}
const home=[-.06,1.555,0,-.099,-.021,0]
const shots={main:home,shop:[-1.106,1.345,-1.491,-.061,-.411,0],wall:[-.132,1.51,-7.454,.031,.99,0],surface:[.09,.662,-1.682,-.3,-.133,0],back:[.148,1.58,-12.28,-.075,3.11,0]}
function setPose([x,y,z,pitch,yaw,roll]){
 camera.position.set(x,y,z);camera.rotation.set(pitch,yaw,roll,'YXZ')
}
function route(t){setPose(tour(t))}
const intro=document.createElement('canvas')
function encodeFrame(t,mode){
 route(t);draw(t)
 if(mode!=='master'||t>=2.5)return canvas.toDataURL('image/jpeg',.972).split(',')[1]
 if(intro.width!==canvas.width){intro.width=canvas.width;intro.height=canvas.height}
 const c=intro.getContext('2d')
 c.drawImage(canvas,0,0)
 c.save()
 c.scale(canvas.width/1920,canvas.height/1080)
 c.globalAlpha=.921*(1-T.MathUtils.smoothstep(t,1.95,2.5))
 c.fillStyle='#fff8eb';c.shadowColor='#12141cec';c.shadowBlur=9;c.shadowOffsetY=2
 c.font='500 44px "PingFang SC",sans-serif'
 c.fillText('浏览器实时渲染 · 雨后黄昏老街',82,923)
 c.restore()
 return intro.toDataURL('image/jpeg',.972).split(',')[1]
}
const keys=new Set()
let auto=false,autoTime=0,time=0,last=0,stride=0,drag=false
function status(){
 document.querySelector('span').textContent=(auto?'自动漫步':'WASD / 方向键行走　拖动环顾')+'　·　空格切换漫步　 H 隐藏　 R 复位'
}
function reset(){auto=false;autoTime=0;stride=0;setPose(home);status()}
reset()
addEventListener('keydown',e=>{
 if(e.repeat||(e.code==='Space'&&e.target instanceof HTMLButtonElement))return
 if(e.code==='KeyH')hud.hidden=!hud.hidden
 if(e.code==='KeyR')reset()
 if(e.code==='Space'){auto=!auto;autoTime=0;status()}
 if(/^(Key[WASD]|Arrow)/.test(e.code)){keys.add(e.code);auto=false;status()}
})
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear())
canvas.onpointerdown=e=>{drag=true;canvas.setPointerCapture(e.pointerId);auto=false;status()}
canvas.onlostpointercapture=()=>drag=false
canvas.onpointermove=e=>{
 if(!drag)return
 camera.rotation.y-=e.movementX*.003
 camera.rotation.x=T.MathUtils.clamp(camera.rotation.x-e.movementY*.003,-1.35,1.25)
}
function update(dt){
 time+=dt
 if(auto){autoTime=(autoTime+dt)%duration;route(autoTime)}
 else{
  const key=(a,b)=>Number(keys.has(a)||keys.has(b))
  const f=key('KeyW','ArrowUp')-key('KeyS','ArrowDown'),r=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')
  const pos=camera.position,yaw=camera.rotation.y,m=dt*1.51/Math.max(1,Math.hypot(f,r))
  pos.z=T.MathUtils.clamp(pos.z-m*(f*Math.cos(yaw)+r*Math.sin(yaw)),-20.4,5.5)
  const mid=axis(-pos.z)
  pos.x=T.MathUtils.clamp(pos.x+m*(r*Math.cos(yaw)-f*Math.sin(yaw)),mid-1.46,mid+1.46)
  if(f||r)stride+=Math.hypot(f,r)*m*2*Math.PI/stepLength
  pos.y+=(1.555+((f||r)?-.023*Math.cos(stride):0)-pos.y)*Math.min(1,dt*15)
  camera.rotation.z*=.88
 }
 const clock=auto?autoTime:time
 listen?.(clock,Math.floor(auto?distance(autoTime)/stepLength:stride/(2*Math.PI)),camera.position,camera.rotation.y)
 draw(clock)
}
function loop(now){update(Math.min(.08,(now-last)*.001));last=now;requestAnimationFrame(loop)}
if(!capture)requestAnimationFrame(loop)
else window.walk={
 info:()=>({renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),webgl:gl.getParameter(gl.VERSION),size:[canvas.width,canvas.height],triangles:solid.index.count/3+hakimi.triangles,hakimi:hakimi.name,vertices:hakimi.vertices,modelBounds:hakimi.bounds,home,fov:camera.fov,ua:navigator.userAgent}),
 still(name,t=0){setPose(shots[name]);draw(t);return canvas.toDataURL('image/png').split(',')[1]},
 frame:encodeFrame,soundtrack,
 controlsTest(){
  reset()
  const tap=(code,down=true)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
  tap('KeyW');update(.25);tap('KeyW',false);tap('ArrowRight');update(.25);tap('ArrowRight',false)
  const moved=camera.position.toArray();tap('Space');update(.5);const isAuto=auto
  tap('KeyH');const visible=!hud.hidden;tap('KeyH');tap('KeyR')
  const err=gl.getError()
  return {moved,visible,isAuto,err,ok:moved[2]<-.3&&moved[0]>.21&&isAuto&&visible&&hud.hidden&&!err&&camera.position.z===0}
 },
 async measure(){
  reset();auto=true
  const ticks=[],pixel=new Uint8Array(4)
  const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  let prev=await tick()
  for(let i=0;i<25;i++){update(1/60);prev=await tick()}
  let start=prev
  while(prev-start<22000){
   update(Math.min(.1,(ticks.at(-1)||16.67)/1000))
   if(ticks.length%30===0)gl.readPixels(canvas.width>>1,canvas.height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
   const now=await tick()
   ticks.push(now-prev);prev=now
  }
  const sorted=ticks.slice().sort((a,b)=>a-b)
  return {sample:Array.from(pixel),frames:ticks.length,ms:prev-start,fps:ticks.length*1000/(prev-start),p50ms:sorted[Math.floor(ticks.length*.5)],p95ms:sorted[Math.floor(ticks.length*.95)],err:gl.getError()}
 }
}
