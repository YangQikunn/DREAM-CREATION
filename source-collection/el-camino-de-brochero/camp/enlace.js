// Dirección de los traslados en la campaña. Los trabajos usan sus controles propios.
let guided=true,passage=null,rush=false,stageTag='',routeError=''
const rail=$('passage')
function clearPassage(){
 releaseBoost()
 passage=null;routeError='';stageTag='';rail.hidden=true
 document.body.classList.remove('enroute','hands','autoWalk','chooseSide','crossNow','justPower','justBalance')
 $('decision').hidden=true
}
function onRoute(kind,title='',tip='',pct=0){
 if(kind!=='scene'&&rush)releaseBoost()
 let id=[kind,title,tip,rush,touchMode].join('|')
 if(stageTag!==id){
  stageTag=id
  for(let [name,v]of Object.entries({enroute:kind==='scene',hands:kind==='live',autoWalk:kind==='walk',chooseSide:kind==='choice',crossNow:kind==='start'}))document.body.classList.toggle(name,v)
  const k=region?.trail?stepNow().kind:''
  document.body.classList.toggle('justPower',!!region&&kind==='walk')
  document.body.classList.toggle('justBalance',!region&&kind==='walk'||kind==='live'&&k==='fog'&&chapter===3)
  rail.hidden=kind!=='scene'
  $('decision').hidden=kind!=='choice'&&kind!=='start'
  if(kind==='choice'||kind==='start'){
   $('decision').classList.toggle('single',kind==='start')
   $('decisionText').textContent=title
   $('sideA').textContent=tip
   $('sideB').textContent=chapter===2?'Patio rojo':'Rodeo amplio'
   $('commit').textContent=touchMode?'Empezar':'E  ·  Empezar'
  }
  if(kind==='scene'){
   $('destName').textContent=title
   $('viaName').textContent=tip
   $('fast').textContent=(touchMode?'':'E  ·  ')+(rush?'Acelerando »':'Mantener para acelerar')
  }
 }
 if(kind==='scene')$('travelFill').style.transform='scaleX('+cl(pct)+')'
}
const fastButton=$('fast')
let boostFinger=null,boostKey=false
function syncBoost(){
 rush=boostFinger!==null||boostKey
 fastButton.classList.toggle('pressed',rush)
}
function releaseBoost(){
 boostFinger=null;boostKey=false;syncBoost()
}
fastButton.onpointerdown=e=>{
 if(e.button!==0||boostFinger!==null||rail.hidden||paused||film||mixOpen)return
 e.preventDefault()
 fastButton.setPointerCapture(e.pointerId)
 boostFinger=e.pointerId;syncBoost()
}
fastButton.onpointerup=fastButton.onpointercancel=fastButton.onlostpointercapture=e=>{
 if(boostFinger===e.pointerId){boostFinger=null;syncBoost()}
}
fastButton.oncontextmenu=e=>e.preventDefault()
window.addEventListener('keyup',e=>{if(e.code==='KeyE'){boostKey=false;syncBoost()}})
window.addEventListener('blur',releaseBoost)
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseBoost()})
function choosePassage(dir){
 if(!guided||film||paused||mixOpen)return
 if(!rail.hidden)return
 if(region?.trail&&api.pilot?.wait){
  const r=api.pilot
  if(r.wait==='choice'&&!dir)return
  r.branch=dir>0?1:0;r.wait='';r.active=true;r.kick=0
  if(stepNow().kind==='fork')api.roadChoice=r.branch?'Rodeo amplio':'Cuesta angosta'
  clearInput();onRoute('live');return
 }
 if(chapter===2&&region&&api.step===4&&dir&&!api.courtyard){
  api.courtyard=dir;passage=null;onRoute('walk');record()
 }
}
$('sideA').onclick=()=>choosePassage(-1)
$('sideB').onclick=()=>choosePassage(1)
$('commit').onclick=()=>choosePassage(0)
function assistedKey(e){
 if(!guided||!playing||paused||mixOpen||film||setback)return false
 if(!$('decision').hidden){
  if(e.code==='KeyA'||e.code==='ArrowLeft')choosePassage(-1)
  if(e.code==='KeyD'||e.code==='ArrowRight')choosePassage(1)
  if(e.code==='KeyE'||e.code==='Space'||e.code==='Enter')choosePassage(0)
  return /^(Key[ADWE]|ArrowLeft|ArrowRight|Space|Enter)$/.test(e.code)
 }
 if(!rail.hidden&&e.code==='KeyE'){boostKey=true;syncBoost();return true}
 return false
}
function setTravelPreference(){
 document.body.classList.toggle('assisted',guided)
 $('method').textContent=guided?'Traslados · En escena':'Traslados · Manuales'
 $('method').setAttribute('aria-pressed',String(guided))
 $('drivingInfo').textContent=guided?'Entre desafíos, mantené Acelerar o E para ir más rápido. En cada prueba, avanzá con la palanca o con W o ↑. Soltá para frenar.':'Guiar o E sigue la senda hasta cada paso difícil.'
}
$('method').onclick=()=>{
 guided=!guided;clearPassage();clearInput();velocity.setScalar(0)
 if(region){api.pilot=null;api.courtyard=null;if(region.trail)region.startLeg(true);else taskNode.textContent=localTip(stepNow().goal)}
 else updateGoal()
 setTravelPreference();record()
}
setTravelPreference()
// A* sobre el mismo terreno y las mismas huellas de colisión que el modo manual.
// Reducir la ruta con comprobación de visibilidad evita caminar en zigzag.
function footPath(end,range){
 const start=heroPos.clone(),delta=.395
 const blocked=region?(x,z)=>!regionFree(x,z):(x,z)=>obstruct(x,z)||(phase<16&&phase!==7&&Math.hypot(x-cartPos.x,z-cartPos.z)<.75)||actors.slice(1).some(a=>a.root.visible&&Math.hypot(a.root.position.x-x,a.root.position.z-z)<.55)
 function clear(p,q){
  const n=Math.ceil(distance(p,q)/.115)
  for(let i=1;i<=n;i++)if(blocked(lerp(p.x,q.x,i/n),lerp(p.z,q.z,i/n)))return false
  return true
 }
 let nodes=new Map(),q=[],winner=null,dist=Infinity
 function enqueue(x,z,g,prev){
  const id=x+1024*z
  if(nodes.has(id)&&nodes.get(id).g<=g+.0001)return
  const v=V(start.x+x*delta,0,start.z+z*delta),d=distance(v,end)
  if(prev&&(blocked(v.x,v.z)||!clear(prev.v,v)))return
  const p={x,z,v,d,g,w:g+1.27*d,prev,id};nodes.set(id,p);q.push(p)
  if(d<dist){dist=d;winner=p}
 }
 enqueue(0,0,0,null)
 let count=0
 while(q.length&&dist>range&&++count<13000){
  let ix=0
  for(let i=1;i<q.length;i++)if(q[i].w<q[ix].w)ix=i
  const p=q[ix];q[ix]=q[q.length-1];q.pop()
  if(nodes.get(p.id)!==p)continue
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(i||j)enqueue(p.x+i,p.z+j,p.g+delta*Math.hypot(i,j),p)
 }
 let path=[]
 for(let p=winner;p;p=p.prev)path.push(p.v)
 let line=[start]
 while(path.length){
  let i=path.findIndex(v=>clear(line[line.length-1],v))
  if(i<0)break
  if(distance(line[line.length-1],path[i])>.01)line.push(path[i])
  path.splice(i)
 }
 return {line,dist,total:line.slice(1).reduce((s,v,i)=>s+distance(line[i],v),0)}
}
function walkInScene(dt){
 const t=region?stepNow():null
 if(region&&chapter===2&&api.step===4&&!api.courtyard){
  taskNode.textContent=touchMode?'Elegí a qué familia acompañar primero.':'Elegí el primer patio con A o D.'
  onRoute('choice','Hay dos familias solas. ¿A cuál acompañás primero?','Patio azul')
  if(Math.abs(api.axis)>.58)choosePassage(api.axis)
  return V(0,0,0)
 }
 if(!passage){
  const end=t?destination():target().clone(),range=t?Math.min(1.15,(t.radius||2)*.73):.47
  const path=footPath(end,range)
  passage={...path,idx:1,end,t:0,wait:0,length:0,face:yawPitch.a}
  if(path.dist>=(t?(t.radius||2):1.55))routeError=[chapter,t?.title||phase,path.dist.toFixed(2)].join('/')
 }
 const b=passage
 b.t+=dt
 let dest=b.line[b.idx],ratio=b.total?b.length/b.total:1
 const interactive=t&&(chapter===1||chapter===2)&&t.travel
 let stop=false
 if(interactive){
  onRoute('walk')
  if(chapter===1){
   stop=lampBlocked()||!stride()
  }else{
   let wait=!stride()
   powerLabel('Esperar',wait)
   taskNode.textContent='Soltá para esperar a los vecinos rezagados.'
   stop=!!wait
  }
 }else if(!t&&phase===3){
  onRoute('walk');stop=balanceBucket(dt)||!stride()
 }else{
  let label=t?t.title:stages[phase][0]
  if(!t&&phase===20)label='Hacia el altar'
  onRoute('scene',label,chapter===12?'VILLA DEL TRÁNSITO  ·  1912':chapter===13?'1 DE MARZO DE 1914':t?'EN CAMINO':'EN LA OBRA',ratio)
 }
 if(!dest){
  if((!t||!t.travel)&&!stop){
   b.wait+=dt
   if(b.wait>.27&&(!t?near():distance(heroPos,destination())<=(t.radius||2))){
    clearPassage();velocity.setScalar(0)
    if(t)interact();else doAct()
   }
  }
  return V(0,0,0)
 }
 const v=dest.clone().sub(heroPos);v.y=0
 const dist=v.length()
 let speed=interactive?(chapter===1?1.37:2.82):!t&&phase===3?1.1:chapter===12?1.25:chapter===13?2.15:3.2
 if(!rail.hidden&&rush)speed*=2.45
 speed=stop?0:Math.min(speed,dist/dt)
 if(!stop&&dist<speed*dt+.001)b.idx++
 b.length+=speed*dt
 const face=Math.atan2(-v.x,-v.z)
 if(dist>.001)b.face+=ang(b.face,face)*cl(dt*4)
 if(!interactive||speed>0)yawPitch.a+=ang(yawPitch.a,b.face+(interactive?.05:.34)*Math.sin(b.t*.67))*cl(dt*3.5)
 yawPitch.e=lerp(yawPitch.e,chapter===12?.16:.255,dt*3)
 return v.normalize().multiplyScalar(speed)
}
function balanceBucket(dt){
 const b=passage
 b.tilt=cl((b.tilt||0)+dt*((stride()?.26*Math.sin(b.t*2.1)+.106:-(b.tilt||0)*.55)+.83*(Number(held.has('KeyD')||held.has('ArrowRight'))-Number(held.has('KeyA')||held.has('ArrowLeft'))+cursorPad.x)),-.5,.5)
 spill=cl(spill+dt*(stride()&&Math.abs(b.tilt)>.245?.8:-.26))
 gauge('A / D · Equilibrá el balde',.5+b.tilt,.255,.745,1-spill,Math.round((1-spill)*100)+' %')
 if(spill>=1){b.tilt=0;spill=.56;knock();hint('¡Se volcó agua! Corregí hacia el centro.',1.1)}
 return Math.abs(b.tilt)>.33
}
function cartScene(dt,x){
 if(!passage)passage={bias:0,t:0}
 const b=passage;b.t+=dt
 onRoute('walk')
 let d=getDist(),a=Math.atan2(cartPos.x-5,cartPos.z+.83)
 b.bias=cl(b.bias+dt*(x*.79+(stride()?.32*Math.sin(b.t*2.12)-.16:-b.bias*.36)),-.5,.5)
 const fine=Math.abs(b.bias)<.22
 let dst=cl(d-.52,0,2.32)
 cartSpeed=stride()?lerp(cartSpeed,fine?Math.min(dst,1.6):0,dt*6):0
 if(stride())cartYaw+=ang(cartYaw,a)*cl(dt*6)
 cartPos.add(vec(cartYaw,-cartSpeed*dt));if(stride())positionCart();wheel.rotation.x-=cartSpeed*dt/.336
 yawPitch.a+=ang(yawPitch.a,cartYaw)*dt*3.2
 loadTilt=b.bias*.58
 gauge('A / D · Equilibrá la carga',.5+b.bias,.28,.72,cl(1-d/7.8),fine?'En marcha':'Enderezá')
 if(d<.96&&fine){cartSpeed=0;loadTilt=0;doAct()}
}
