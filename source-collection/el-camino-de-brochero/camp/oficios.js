// El movimiento asistido guía la dirección. En los trabajos el jugador decide cada paso.
const workLines={'5-3':136,'5-4':137,'6-3':142,'6-4':143,'6-5':144,'7-2':147,'7-3':148,'7-4':149,'8-2':153,'8-3':154,'8-4':155}
let marching=null,aimFinger=null,windBuffer=null
const stepButton=$('andar'),pins=$('lugares')
function resetHand(){
 held.delete('KeyW');held.delete('ArrowUp')
 cursorPad.z=0
 marching=aimFinger=null;stepButton.classList.remove('pressed')
 if(typeof effortHeld!=='undefined')effortHeld=false
}
function stride(){
 return marching!==null||held.has('KeyW')||held.has('ArrowUp')||cursorPad.z<-.23
}
stepButton.onpointerdown=e=>{
 if(paused||mixOpen||film||e.button!==0||marching!==null)return
 e.preventDefault();marching=e.pointerId;stepButton.setPointerCapture(e.pointerId)
 stepButton.classList.add('pressed')
}
stepButton.onlostpointercapture=stepButton.onpointercancel=stepButton.onpointerup=e=>{
 if(e.pointerId===marching){marching=null;stepButton.classList.remove('pressed')}
}
stepButton.oncontextmenu=e=>e.preventDefault()
function breeze(volume=.2,duration=1.35,band=720,wind=true){
 if(!audioBus||!soundDesk||muted)return
 const a=audioBus,t=a.currentTime
 if(!windBuffer){windBuffer=a.createBuffer(1,Math.floor(a.sampleRate*2.2),a.sampleRate);let buf=windBuffer.getChannelData(0)
  for(let j=0;j<buf.length;j++)buf[j]=Math.random()*2-1}
 const src=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain()
 src.buffer=windBuffer;src.loop=true;src.connect(f);f.connect(g);g.connect(wind?soundDesk.world:soundDesk.effects)
 f.type='bandpass';f.frequency.setValueAtTime(band*.48,t);f.frequency.exponentialRampToValueAtTime(band,t+duration*.38);f.frequency.exponentialRampToValueAtTime(band*.56,t+duration);f.Q.value=.84
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+duration*.26);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
 src.onended=()=>{src.disconnect();f.disconnect();g.disconnect()};src.start(t);src.stop(t+duration+.01)
}
function spark(){
 breeze(.13,.19,2500,false);tone(745,.19,.063,0,'sine',1120);tone(1340,.27,.038,.079)
}
function makeLamp(a,r){
 // Vidrio despejado, mecha, halo y reflejo cálido sobre el piso.
 const c=document.createElement('canvas');c.width=c.height=128
 const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(64,64,1,64,64,64)
 for(let [x,y]of [[0,1],[.12,.74],[.29,.32],[.54,.11],[1,0]])grad.addColorStop(x,'rgba(255,181,55,'+y+')')
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace
 const light=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 r.lamp.add(light);light.position.y=.016;a.haloLamp=light
 a.pool=shape(chapterGroup,new T.PlaneGeometry(3.5,3.5),new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.52,depthWrite:false,blending:T.AdditiveBlending}),0,.033,0)
 a.pool.rotation.x=-pi/2;a.pool.castShadow=false;a.pool.visible=false
 a.ember.position.y=-.019;a.ember.scale.set(.066,.117,.066)
 a.tipFire=oval(r.lamp,new T.MeshBasicMaterial({color:0xff9a24}),0,.054,0,.049,.083,.049)
 const glass=cone(r.lamp,new T.MeshBasicMaterial({color:0xffd694,transparent:true,opacity:.13,depthWrite:false}),0,0,0,.113,.116,.268,12);glass.castShadow=false
 r.lamp.scale.setScalar(1.11)
 a.tableSpot=torus(chapterGroup,new T.MeshBasicMaterial({color:0xffce70}),-3.93,.93,-11.1,.23,.018)
 a.tableSpot.rotation.x=pi/2;a.tableSpot.visible=false
 for(let i=0;i<14;i++)a.wind.push(box(chapterGroup,0xceaa5d,0,0,0,.115,.014,.051))
 for(const e of a.wind)e.visible=false
 const slip=new T.MeshBasicMaterial({color:0xfff2d8,transparent:true,opacity:.45,depthWrite:false})
 a.streamers=Array.from({length:7},(_,i)=>{
  let points=Array.from({length:7},(_,j)=>V(.18*j,.058*Math.sin(i+j*.96),0))
  const w=rope(chapterGroup,slip,points,.009)
  w.visible=w.castShadow=w.receiveShadow=false
  return w
 })
 const before=r.dispose;r.dispose=()=>{before?.();light.material.dispose();texture.dispose();a.pool.material.dispose();slip.dispose()}
}
function startLantern(a){
 let initial=distance(heroPos,destination())
 Object.assign(a,{guard:0,flame:1,out:false,gust:0,nearWind:false,coverTime:0,litTime:0,placing:0,arrived:false,windAt:0,began:false,warning:0,
  windStops:initial<2?[]:initial<6?[initial*.59]:[initial*.77,initial*.385]})
 a.tableSpot.visible=true
 a.camera=null
 if(guided){direct();hero.root.rotation.y=yawPitch.a+pi}
}
function lampBlocked(){
 return api.arrived||api.out||effortHeld||api.gust>0
}
function lampCamera(){
 const a=api,t=hero.root.rotation.y,fwd=vec(t),side=vec(t+pi/2),p=heroPos
 if(a.arrived){
  const pt=V(-3.93,1.1,-11.1)
  aimCamera(pt.clone().add(V(1.72,1.05,2.3)),pt.clone().lerp(p.clone().add(V(0,1.18,0)),.32))
  return
 }
 const v=cl(.76*a.gust+a.guard*.38+(a.out?.85:0))
 a.camGuard=lerp(a.camGuard||0,v,.085)
 const h=a.camGuard,behind=lerp(3.2,1.63,h),view=p.clone().addScaledVector(fwd,-behind).addScaledVector(side,.76+h*.55)
 view.y=2.02-h*.33
 let aim=p.clone().addScaledVector(fwd,.27).addScaledVector(side,.28)
 aim.y=1.13
 // Evitar que otra mesa o el muro ocupen el primer plano al girar.
 for(let j=1;j<=16;j++){
  const w=aim.clone().lerp(view,j/16)
  if(api.blocks.some(o=>o.h>w.y&&Math.abs(o.x-w.x)<o.w+.11&&Math.abs(o.z-w.z)<o.d+.11)){
   view.lerp(aim,cl(1-(j-1)/16,0,.58));break
  }
 }
 aimCamera(view,aim)
}
function lanternTick(dt,pace,near){
 const a=api,heldCover=effortHeld,dist=distance(heroPos,destination()),lamp=region.lamp
 if(pace>.04)a.began=true
 const next=a.windStops[a.windAt]
 if(!a.arrived&&next!=null&&dist<next+1.34&&a.began&&!a.gust){
  if(!a.nearWind){breeze(.58,2.3,610);a.nearWind=true;a.warning=0}
  a.warning+=dt
  if(dist<=next||a.warning>1.68||heldCover){a.gust=1;a.nearWind=false;a.whistle=0;a.coverTime=0
   if(guided){marching=null;stepButton.classList.remove('pressed');held.delete('KeyW');held.delete('ArrowUp')}}
 }
 a.guard=lerp(a.guard,heldCover&&!a.arrived?1:0,dt*7)
 if(a.gust){
  a.whistle-=dt
  if(a.whistle<=0){breeze(heldCover?.22:.53,2.1,850);a.whistle=1.68}
  if(a.out){
   a.litTime=cl(a.litTime+dt*(heldCover?.72:-.4))
   a.flame=a.litTime*.58
   if(a.litTime>=1){a.out=false;a.flame=.81;spark()}
  }else{
   a.coverTime=cl(a.coverTime+dt*(heldCover?.664:-.23))
   a.flame=cl(a.flame+dt*(heldCover?.71:-.253))
   if(a.flame<=0){a.out=true;a.litTime=0;a.coverTime=0;tone(173,.58,.14,0,'triangle',48);breeze(.25,.5,1900,false)}
   if(a.coverTime>=1){a.windAt++;a.gust=0;a.calm=1.15;a.flame=1;spark()}
  }
 }else if(!a.arrived){
  a.calm=Math.max(0,(a.calm||0)-dt)
  if(near&&a.windAt>=a.windStops.length){
   a.arrived=true;a.handStart=lamp.position.clone();a.handStart.y=Math.max(.99,a.handStart.y)
   a.placing=0;effortHeld=false;velocity.setScalar(0);syncLantern()
  }
 }
 if(a.arrived){
  facePoint(V(-3.93,0,-11.1))
  a.placing=cl(a.placing+dt*(heldCover?1.03:-.54))
  const u=a.placing
  lamp.position.copy(a.handStart).lerp(V(-3.93,1.109,-11.1),u);lamp.position.y+=.28*Math.sin(pi*u)
  if(u>=1){
   a.wind.forEach(o=>o.visible=false);a.streamers.forEach(o=>o.visible=false);a.pool.visible=a.tableSpot.visible=false;a.glow.intensity=1.44
   knock();resetPadLabels();advance();return
  }
 }
 const hot=a.flame,lit=hot>.015,flick=.96+.044*Math.sin(time*14.4),bent=(a.gust?.83:a.nearWind?.42:.06)*(1-a.guard)
 a.glow.position.copy(lamp.position);a.glow.intensity=(2.54+1.74*a.guard)*flick*hot
 a.ember.visible=a.tipFire.visible=a.pool.visible=lit
 a.pool.position.set(lamp.position.x,.031,lamp.position.z);a.pool.material.opacity=hot*.68
 a.ember.scale.set(.064*hot,.115*flick*Math.sqrt(hot),.064*hot)
 a.tipFire.position.y=.074*hot;a.tipFire.position.x=bent*.069*Math.sin(time*14);a.tipFire.scale.set(.044*hot,.078*hot,.044*hot)
 a.haloLamp.scale.setScalar(1.16*hot*flick);a.haloLamp.material.opacity=lit?.95:0
 a.tableSpot.scale.setScalar(1+.09*Math.sin(time*3))
 for(let i=0;i<a.streamers.length;i++){
  const w=a.streamers[i];w.visible=!!(a.gust||a.nearWind)
  if(!w.visible)continue
  const t=hero.root.rotation.y,q=(time*(a.gust?4.9:2.7)+i*2.43)%6-3.7
  w.position.copy(heroPos).addScaledVector(vec(t+pi/2),q).addScaledVector(vec(t),.57+(i%4)*.38)
  w.position.y=.58+i*.185+.10*Math.cos(4*time+i)
  w.rotation.y=t
  w.scale.x=.76+i*.075
  w.material.opacity=(a.nearWind?.38:.57)*(1-a.guard*.53)
 }
 for(let j=0;j<a.wind.length;j++){
  const o=a.wind[j];o.visible=!!(a.gust||a.nearWind)
  if(!o.visible)continue
  let q=(time*(a.gust?4.6:2.4)+j*3.64)%7-3.5
  o.position.copy(heroPos).addScaledVector(vec(hero.root.rotation.y+pi/2),q).addScaledVector(vec(hero.root.rotation.y),.27+(j%9)*.35)
  o.position.y=.32+(j%6)*.29+.165*Math.sin(time*4+j);o.rotation.set(j+time*5,time*3,j*.6)
 }
 syncLantern()
}


// Una herramienta se acerca al punto elegido. La duración de contacto activa
// la mecha o hunde la estaca. No hay un cursor de tiempo ni una tecla de reflejo.
function prepareWork(a){
 a.trying=false;a.aimJob=null;a.straining=false;a.beat=-1
 if(a.mode!=='timing')return
 const candle=chapter===1,marks=candle?region.candles:a.stakes
 const spots=marks.map(o=>o.position.clone().add(V(0,candle?-.066:chapter===7?1.31:.77,0)))
 a.aimJob={candle,marks,spots,x:0,goal:0,hits:[false,false,false],charge:0,letGo:false,finish:0,last:0}
 if(!candle){
  const head=a.mallet=group(chapterGroup)
  box(head,0x855930,0,.08,.32,.079,.086,.76)
  box(head,0x433b35,0,.04,0,.23,.21,.28)
  box(head,0x9c8b78,0,-.068,0,.241,.021,.286)
 }
}
function aimTick(a,dt){
 const j=a.aimJob
 if(j.finish){
  j.finish+=dt
  if(j.finish>.91)advance()
  return
 }
 const axis=a.axis
 if(aimFinger==null)j.goal=cl(j.goal+axis*dt*1.56,0,2)
 j.x=lerp(j.x,j.goal,cl(dt*12))
 let n=Math.round(j.x),valid=Math.abs(j.x-n)<.28&&!j.hits[n]&&(aimFinger==null||j.goal===n),press=effortHeld&&!j.letGo
 if(n!==j.last){j.charge=0;j.last=n}
 if(!effortHeld)j.letGo=false
 j.charge=cl(j.charge+dt*(valid&&press?(j.candle?1.59:1.31):-3.2))
 let pos=j.spots[0].clone().lerp(j.spots[2],j.x/2)
 a.force=j.charge
 if(j.candle){
  const u=1-j.charge
  a.taper.visible=!j.hits[n];a.taper.rotation.z=-.88
  a.taper.position.copy(pos).add(V(-.181,.051*u-.151,.018+.082*u))
  a.glow.position.copy(pos).add(V(0,.15,.35));a.glow.intensity=.42+.29*a.count+j.charge*.32
 }else{
  const strike=j.charge*Math.PI*4
  for(let i=0;i<3;i++){
   const o=j.marks[i]
   o.position.y=j.spots[i].y-(chapter===7?1.31:.77)+(j.hits[i]?0:i===n?.36*(1-j.charge):.36)
  }
  let lift=press&&valid?Math.abs(Math.sin(strike)):.65
  a.mallet.position.copy(pos).add(V(0,.12+.36*(1-j.charge)+lift*.49,.01))
  a.mallet.rotation.x=-lift*.38
  if(j.charge>.5&&a.beat!==n){knock();a.beat=n}
  if(!press)a.beat=-1
 }
 if(j.charge>=1){
  j.letGo=true;j.hits[n]=true;j.charge=0;a.count++;a.progress=a.count/3
  if(j.candle){spark();a.taper.visible=false}
  else{knock();breeze(.19,.31,1520,false)}
  if(a.count===3){j.finish=.01;if(a.mallet)a.mallet.visible=false}
 }
}
for(let i=0;i<3;i++){
 const b=document.createElement('button')
 b.className='point';pins.append(b)
 b.onpointerdown=e=>{
  if(!region||!api.aimJob||film||paused||mixOpen||aimFinger!==null||e.button!==0||api.aimJob.hits[i])return
  e.preventDefault();b.setPointerCapture(e.pointerId);aimFinger=e.pointerId;api.aimJob.goal=i;pushRegion(true)
 }
 b.onpointercancel=b.onpointerup=b.onlostpointercapture=e=>{
  if(aimFinger===e.pointerId){aimFinger=null;if(region&&api.aimJob)pushRegion(false)}
 }
 b.oncontextmenu=e=>e.preventDefault()
}
function drawPins(j){
 cam.updateMatrixWorld()
 for(let i=0;i<3;i++){
  const b=pins.children[i],pt=j.spots[i].clone()
  pt.y+=j.candle?.044:.44
  pt.project(cam)
  const x=(.5+pt.x/2)*innerWidth,y=(.5-pt.y/2)*innerHeight
  b.style.left=x+'px';b.style.top=(y-(j.candle?9:15))+'px'
  const match=Math.abs(j.x-i)<.28
  b.classList.toggle('match',match);b.classList.toggle('done',j.hits[i])
  b.style.setProperty('--contact',((j.hits[i]?1:match?j.charge:0)*100)+'%')
  const label=j.hits[i]?'✓':String(i+1)
  if(b.textContent!==label)b.textContent=label
  b.setAttribute('aria-label',(j.candle?'Mecha ':'Estaca ')+(i+1));b.disabled=j.hits[i]
 }
}
// La holgura de la soga se ve entre las manos y la carga.
function workRope(parent){
 const rope=Array.from({length:8},()=>cone(parent,0x825327,0,0,0,.031,.031,1,7))
 return (active,end)=>{
  const start=active?hands():null
  let prev=start
  for(let [i,o] of rope.entries()){
   o.visible=active
   if(!active)continue
   let t=(i+1)/rope.length,point=start.clone().lerp(end,t)
   point.y-=Math.sin(t*pi)*.46*cl(1-api.force/.44)
   cord(o,prev,point);prev=point
  }
 }
}
function effortTick(a,dt){
 const balance=a.mode==='balance'
 const old=a.progress
 if(balance){
  // La carga se desplaza con la palanca y queda en su lugar al soltar.
  a.force=cl(a.force+dt*(a.axis*.49+(a.trying?.045*Math.sin(a.clock*2.41):0)))
  const ok=Math.abs(a.force-.5)<.125
  a.progress=cl(a.progress+dt*(ok&&a.trying?.293:-.025))
  if(ok&&!a.straining)tone(388,.25,.066,0,'triangle',514)
  a.straining=ok
  gauge(ok?'En posición':a.force<.5?'Mové hacia la derecha →':'← Mové hacia la izquierda',a.force,.375,.625,a.progress,Math.floor(a.progress*100)+' %')
 }else{
  a.force=cl(a.force+dt*(effortHeld?.49:-.41))
  const taut=a.force>.32&&a.force<.75
  a.progress=cl(a.progress+dt*(taut?.201:a.force>.87?-.059:0))
  if(a.force>.84&&!a.straining){knock();breeze(.16,.23,860,false);a.straining=true}
  if(a.force<.59)a.straining=false
  gauge(a.force>.68?'Aflojá la soga':a.force<.36?'Tirá de la soga':'El tiro es parejo',a.force,.32,.75,a.progress,Math.floor(a.progress*100)+' %')
 }
 if(Math.floor(a.progress*6)>Math.floor(old*6)){
  if(chapter===7){breeze(.17,.44,1630);nature(412,.14,.075,0,'sine',785)}
  else tone(132+28*a.progress,.23,.105,0,'triangle',222)
 }
 if(a.progress>=1)advance()
}
function templeEffects(dt){
 if(phase===3&&guided&&passage&&Math.abs(passage.tilt)>.24&&time-lastCue>.39){
  lastCue=time;breeze(.16,.34,1880,false);tone(460,.13,.082,0,'sine',255)
 }
 if(mode==='mix')mortar.material.color.set(0xc99d65).lerp(new T.Color(0x886e53),progress/6)
 if(mode==='cart'&&Math.abs(cartSpeed)>.34&&time-lastCue>.73){
  lastCue=time;tone(184,.21,.05,0,'triangle',304)
 }
}


// El propósito acompaña al objeto. La pista de abajo cambia con la situación.
const purpose={
 lamp:'Llevá luz a la mesa del atrio para que la familia encuentre la entrada.',
 candles:'El sacristán necesita luz para leer el misal durante la primera misa.',
 mates:'Dos familias necesitan compañía. Llegá al patio con los vecinos que van a quedarse.',
 bags:'Repartí el peso en el lomo de la mula para que la carga no se corra en la cuesta.',
 '5-3':'Los tirantes van al techo de la Casa de Ejercicios. Ayudá a los bueyes a mover la carreta.',
 '5-4':'La viga tiene que quedar pareja para que los vecinos puedan apoyarla sobre la entrada.',
 '6-3':'Las alumnas necesitan dónde sentarse. Alzá un extremo del banco junto con el carpintero.',
 '6-4':'El banco es más ancho que la entrada. Giralo de costado para pasar por la galería.',
 '6-5':'Dejá libre el centro del aula para que entren las alumnas.',
 '7-2':'Marcá por dónde va a bajar el agua del río hasta la fuente del pueblo.',
 '7-3':'El agua se estanca en la canaleta. Bajá la punta para que corra hacia la plaza.',
 '7-4':'La fuente sigue seca. Abrí la toma de a poco para que el agua llegue sin desbordar.',
 '8-2':'La curva es angosta. Marcá el borde del camino para dejar paso a las ruedas.',
 '8-3':'La roca bloquea la curva. Tirá de la soga con los vecinos para correrla de la huella.',
 '8-4':'Probá el paso que despejaste. Guiá la carreta entre los dos bordes de piedra.',
 '9-0':'El vendaval dejó al pueblo sin techo. Izá la lona pareja para que puedan guarecerse.',
 '11-3':'Antes de enviarla, cerrá con lacre la carta que pide el ferrocarril para el valle.',
 survey:'El hilo marca el largo del templo. Mantenelo tenso para trazar los cimientos rectos.',
 well:'La cal y la arena necesitan agua. Subí el balde sin romper la soga del pozo.',
 water:'Llevá el agua hasta el cajón de mezcla. Si el balde se inclina, se derrama.',
 mix:'Mezclá la cal, el agua y la arena para que las piedras del muro queden unidas.',
 lift:'Tomás sostiene el otro extremo. Alzá la carga a su altura para subirla a la carretilla.',
 cart:'Llevá las piedras hasta la polea. Una rueda sola sostiene toda la carga.',
 hoist:'Subí las piedras al andamio. Si tirás de golpe la carga puede caer.',
 guide:'Hacé coincidir cada piedra con el hueco del arco. Si queda corrida, el arco cede.',
 key:'La piedra del centro sostiene el arco. Asentala en dos golpes para trabar los dos lados.',
 plank:'El piso se levanta si las tablas quedan sueltas. Llevá el martillo hasta cada clavo.',
 frame:'Enderezá el marco antes de que los vecinos lo fijen a la ventana.',
 gate:'Levantá cada hoja hasta las bisagras para cerrar la entrada del templo.'
}
const trailPurpose={
 river:'La corriente empuja la mula de costado.',scree:'En la piedra suelta la mula puede resbalar.',fog:'Las pircas marcan el camino en la niebla.',wind:'El viento puede sacar a la mula de la huella.',camp:'Antes de pasar la noche hay que detener la marcha.',track:'Reuní a quienes quedaron atrás.',finish:'Es la última parada del viaje.',fork:'Elegí el paso para cruzar la sierra.'
}
const info=$('orienta'),signal=$('signal'),reason=$('pasos')
function setText(el,s){if(el.textContent!==s)el.textContent=s}
function teach(){
 let a=api,s=region&&stepNow(),job='',controls='',button='',msg='',detail='',alert='',ratio=-1,walking=false,way='',only=false
 const mobile=touchMode,go=mobile?(region&&chapter===8&&a.step===4||!region&&mode==='cart'?'Empujar':'Avanzar'):'W o ↑',move=mobile?'la palanca':'A y D',power=mobile?'Fuerza':'Espacio'
 const press=word=>mobile?word:'Espacio'
 if(playing&&!film&&!setback&&!paused){
  if(!region)job=phase===3&&guided?'water':mode
  else if(atLantern())job='lamp'
  else if(chapter===2&&s.travel&&(api.courtyard||a.step===6||!guided))job='mates'
  else if(a.mode)job=a.mode==='timing'&&chapter===1?'candles':s.kind==='bags'?'bags':chapter+'-'+a.step
  else if(region.trail&&a.pilot?.active&&s.travel)job='ride'
 }
 if(!job||!purpose[job]&&job!=='ride'){
  if(document.body.dataset.job){
   delete document.body.dataset.job;delete document.body.dataset.tools
   info.hidden=stepButton.hidden=pins.hidden=true
   if(!region||!region.trail&&!atLantern())powerLabel('Fuerza')
  }
  return
 }
 const isLamp=job==='lamp',isAim=!!(region&&a.aimJob&&a.mode==='timing')
 if(job==='ride'){
  const note=trailPurpose[s.kind]
  if(note&&!taskNode.textContent.includes(note))taskNode.textContent=note+' '+taskNode.textContent
  delete document.body.dataset.job;delete document.body.dataset.tools
  info.hidden=stepButton.hidden=pins.hidden=true;return
 }
 if(isLamp){
  controls=guided?'march':'both';walking=guided&&!a.gust&&!a.out
  button=a.arrived?'Apoyar':a.out?'Avivar':'Cubrir'
  const key=press(button)
  if(a.arrived){
   msg='La mesa del atrio';detail='Mantené '+key+' para dejar el farol.';ratio=a.placing;walking=false;controls='power'
  }else if(a.out){
   msg='Quedó una brasa';detail='Mantené '+key+' y seguí cubriendo la llama.';ratio=a.litTime;alert='wind'
  }else if(a.gust){
   msg=effortHeld?'La mano frena el viento':'¡Ráfaga! Protegé la llama'
   detail=effortHeld?'Seguí cubriendo hasta que pase.':'Mantené '+key+' hasta que pase el viento.'
   ratio=effortHeld?a.coverTime:a.flame;alert=effortHeld?'safe':'wind'
  }else if(a.nearWind){
   msg='Se levanta viento';detail='Mantené '+key+' para proteger la llama.';alert='wind'
  }else if(effortHeld&&!a.calm){
   msg='La llama está a resguardo';detail='Soltá '+key+' para caminar.';alert='safe'
  }else if(a.calm>0){
   msg='Pasó el viento';detail=effortHeld?'Soltá '+key+' para seguir.':guided&&!stride()?'Volvé a mantener '+go+'.':'Seguí hacia la mesa.';alert='safe'
  }else{
   msg=!a.began?'El farol está en tus manos':'Viento en calma'
   detail=guided?'Mantené '+go+' para caminar. Soltá para parar.':mobile?'Usá la palanca. Mantené Cubrir si sopla viento.':'Caminá con W, A, S y D. Espacio cubre la llama.'
   if(a.began&&paceInput())detail='Si vuelan hojas, mantené '+key+'.'
  }
  only=true
 }else if(job==='mates'){
  walking=guided;controls=guided?'escort':'axis';only=true
  const total=a.step===4?2:1
  const lag=a.party.some((o,i)=>(total===2||i!==a.first)&&distance(o.root.position,heroPos)>3.35)
  msg=lag?'Alguien quedó atrás':(a.step===4?(a.courtyard||heroPos.x)>0:!a.first)?'Al patio rojo':'Al patio azul'
  alert=lag?'wind':''
  detail=lag?'Frená para que te alcancen.':guided?'Mantené '+go+'. Soltá para esperarlos.':'Caminá despacio. Mirá si te siguen.'
 }else if(isAim){
  const j=a.aimJob,done=j.finish>0,active=j.hits[Math.round(j.x)]
  controls='aim';only=true;alert=done?'safe':''
  msg=(j.candle?'Velas encendidas':'Estacas clavadas')+'  ·  '+a.count+' de 3'
  detail=done?(j.candle?'Ya se puede leer el misal.':'El trazado quedó marcado.'):effortHeld&&!active?'Mantené hasta completar el círculo.':mobile?'Mantené el dedo sobre '+(j.candle?'cada mecha.':'cada estaca.'):'Elegí con A y D y mantené Espacio, o hacé clic sostenido.'
 }else if(job==='water'||job==='cart'&&guided||job==='8-4'){
  walking=true;controls='steer'
  const tilt=job==='water'?passage?.tilt||0:job==='cart'?passage?.bias||0:a.deviation||0
  const risk=Math.abs(tilt)>(job==='8-4'?.14:.21)
  msg=risk?(tilt>0?'← Corregí hacia la izquierda':'Corregí hacia la derecha →'):job==='water'?'Balde derecho':job==='cart'?'Carga centrada':'Ruedas en la huella'
  detail=risk?'Frená y corregí con '+move+'.':'Mantené '+go+' y corregí con '+move+'.';alert=risk?'wind':''
 }else if(job==='cart'){
  controls='axis';msg='Hasta el aro de descarga';detail=mobile?'Empujá con la palanca y tocá Acción al frenar.':'W empuja, A y D giran. Frená y descargá con E.'
  controls='drive'
 }else if(job==='11-3'){
  controls='both';button='Sellar';only=true
  const aligned=Math.abs(a.aim)<.032
  msg=aligned?'El sello está sobre el lacre':a.aim<0?'Deslizá el sello a la derecha →':'← Deslizá el sello a la izquierda'
  detail=aligned?'Pulsá '+press(button)+' para cerrar la carta.':'Mové el sello con '+move+'.'
  alert=aligned?'safe':''
 }else if(job==='9-0'){
  controls='both';button='Izar'
  msg=Math.abs(a.roll)<.202?'La lona está pareja':a.roll>0?'← Bajá el lado derecho':'Bajá el lado izquierdo →'
  detail='Nivelá con '+move+'. Mantené '+press(button)+' para izar.'
 }else if(job==='guide'||job==='plank'){
  const archJob=job==='guide'
  controls='both';button=archJob?'Asentar':'Clavar'
  const midpoint=archJob?.5:nailX[plankCount],range=archJob?.135-placed*.009:nailTol
  const right=Math.abs(lever-midpoint)<range
  msg=right?(archJob?'Piedra alineada':'Martillo sobre el apoyo'):archJob?(lever<.5?'Mové la piedra a la derecha →':'← Mové la piedra a la izquierda'):lever<midpoint?'Mové el martillo a la derecha →':'← Mové el martillo a la izquierda'
  detail=right?'Pulsá '+press(button)+(archJob?' para asentarla.':' para fijar la tabla.'):'Alineá con '+move+'. Después, '+press(button)+'.'
  if(!archJob&&swing){msg='Golpe de martillo';detail='Mirá dónde cae.'}
  alert=right?'safe':''
 }else if(job==='mix'){
  controls='axis';msg=side>0?'Llevá la pala a la derecha →':'← Volvé por la izquierda'
  detail='Alterná los lados con '+move+' hasta unir la mezcla.'
 }else if(job==='frame'||job==='6-5'||a?.mode==='balance'&&region){
  controls='axis'
  const d=job==='frame'?lever:a.force
  const ready=Math.abs(d-.5)<.125
  msg=job==='6-5'?'Elegí un lado del aula':ready?'Mantené esa posición':d<.5?'Corregí hacia la derecha →':'← Corregí hacia la izquierda'
  detail=job==='6-5'?'Mové el banco con '+move+' hasta liberar el pasillo.':ready?'Soltá y vigilá que no se incline.':'Mové con '+move+' hasta centrar.'
  if(ready&&job!=='6-5')alert='safe'
 }else if(['lift','gate','key','6-3'].includes(job)){
  controls='power';button=job==='key'?'Ajustar':'Levantar'
  const q=region?a.force:force,lo=job==='lift'?.57:job==='6-3'?.565:.6,hi=job==='lift'?.865:job==='key'?.79:.81
  const ready=q>=lo&&q<=hi
  msg=ready?'¡Soltá ahora!':q>hi?'Te pasaste de fuerza':job==='key'?'Ajustá la piedra central':job==='gate'?'Alineá la hoja con el perno':'Levantá junto a tu compañero'
  detail=ready?'Dejá que el peso se apoye.':'Mantené '+press(button)+' y soltá al llegar al apoyo.'
  alert=ready?'safe':q>hi?'wind':''
 }else{
  controls='power';button=job==='survey'?'Tensar':'Tirar'
  const value=region?a.force:force
  const limit=job==='survey'?.53+.135*Math.sin(time*1.5):.53
  msg=value>limit+.11?'Soltá para aflojar':value<limit-.12?'La soga está floja':job==='well'?'El balde sube':job==='hoist'?'La carga está subiendo':job==='7-4'?'El agua avanza':'Tensión pareja'
  detail=value>limit+.11?'Volvé a tirar cuando baje la tensión.':'Mantené '+press(button)+' y aflojá antes del tirón.'
  alert=value>.86?'wind':''
 }
 if(document.body.dataset.job!==job)document.body.dataset.job=job
 if(document.body.dataset.tools!==controls)document.body.dataset.tools=controls
 setText(taskNode,purpose[job])
 if(!isLamp&&button)powerLabel(button,effortHeld)
 stepButton.hidden=!walking||!mobile&&innerWidth>860
 setText(stepButton.lastElementChild,job==='cart'||job==='8-4'?'Empujar':'Avanzar')
 pins.hidden=!isAim;if(isAim)drawPins(a.aimJob)
 info.hidden=false
 setText(signal,msg);setText(reason,detail)
 if(info.dataset.state!==alert)info.dataset.state=alert
 info.style.setProperty('--fill',Math.round(100*cl(ratio))+'%')
 info.classList.toggle('metering',ratio>=0)
 if(only||job==='plank'||job==='guide')line.hidden=true
 const total=job==='plank'?plankCount+' de 4':job==='guide'?placed+' de 6':line.hidden?'':pg.textContent;if(info.dataset.total!==total)info.dataset.total=total
}
function paceInput(){return stride()||velocity.lengthSq()>.04}
