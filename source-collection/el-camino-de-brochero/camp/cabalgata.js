// La distancia se mide sobre la curva de la huella. Cada obstáculo conserva su espacio de maniobra.
const pasoMula={caravana:3.4,comitiva:4,acelerado:2}
function ritmoDeViaje(p,dt,convoy,restante){
 const normal=convoy?pasoMula.caravana:pasoMula.comitiva
 const objetivo=normal*(rush?pasoMula.acelerado:1)
 // Conservar la marcha al cruzar una marca y frenar gradualmente al llegar al obstáculo.
 const anterior=p.pace??Math.min(normal,Math.hypot(velocity.x,velocity.z))
 const limite=Math.sqrt(.42**2+2*3.2*Math.max(0,restante))
 p.pace=Math.min(limite,objetivo,anterior+3.3*dt)
 return p.pace
}
function rideInScene(dt){
 const a=api,r=region,s=stepNow(),k=s.kind,convoy=chapter===4
 const u=r.station(heroPos.z),left=s.u-u,side=a.axis
 if(!a.pilot||a.pilot.step!==a.step){
  const start=a.step?r.steps[a.step-1].u:0
  const wide=heroPos.x-r.axis(u)>3.6
  a.pilot={step:a.step,start,t:0,active:false,wait:'',branch:+wide,offset:0,kick:0,heading:yawPitch.a,ring:0}
  a.rate=1
 }
 const p=a.pilot,act=effortHeld||held.has('Space')
 p.t+=dt
 const signal=convoy?'Tocá Llamar':'Mantené Afirmar'
 let lead={river:14,wind:44,scree:28,fog:22,fork:29,camp:10,finish:12,track:-5}[k]
 if(k==='track'&&convoy&&a.step===9)lead=9
 p.lead=lead
 const call=touchMode?signal:convoy?'Tocá Espacio':'Mantené Espacio'
 const cues={
  river:convoy?'Corregí a la izquierda para resistir la corriente.':'Afirmá la carga y compensá la corriente hacia la izquierda.',
  wind:convoy?'Corregí las ráfagas con A y D. Llamá al grupo si se atrasa.':call+' en las ráfagas. Corregí con A y D.',
  fog:convoy?call+' al detenerte junto a la pirca.':'Seguí la hilera de piedras. Corregí con A y D.',
  scree:touchMode?'Mantené Frenar sobre la piedra suelta.':'Mantené Espacio para bajar al paso sobre la piedra suelta.',
  fork:convoy?'Elegí por dónde llevar a los vecinos.':'Elegí la senda y marcala al frenar.',
  camp:convoy?call+' para reunir al grupo junto al fogón.':call+' para detener la mula junto al fuego.',
  finish:convoy?call+' para el último recuento.':call+' para detenerte en el palenque.',
  track:call+' para volver a juntar a todos.'
 }
 const input=localTip(cues[k]),end=['camp','finish','track'].includes(k)
 const holding=k==='scree'||(!convoy&&end)
 if(left<=lead&&!p.active&&k==='fork'){
  p.wait='choice'
  velocity.setScalar(0)
  onRoute(p.wait,p.wait==='choice'?'¿Por dónde seguimos?':s.title,'Cuesta angosta')
  if(p.wait==='choice'&&Math.abs(side)>.55)choosePassage(side)
  taskNode.textContent=input
  return V(0,0,0)
 }
 if(lead>0&&left<=lead&&!p.active){
  p.active=true;p.wait='';p.kick=0;velocity.setScalar(0)
  clearInput();a.travelZ=0;a.axis=0
 }
 const forward=cl((-a.travelZ-.105)/.895)
 if(p.active){
  onRoute('live')
  const cue=k==='fork'?(a.roadChoice+(convoy?' · Reuní a los seis vecinos.':' · Al frenar, '+call.toLowerCase()+' para marcar.')):input
  const text=(touchMode?'Palanca ↑ para avanzar. ':'W o ↑ para avanzar. ')+cue
  if(taskNode.textContent!==text)taskNode.textContent=text
  if(holding)powerLabel('Frenar',!!act)
  else if(!convoy&&k==='fork')powerLabel('Afirmar',!!act)
  else if(convoy)powerLabel('Llamar',a.call>0)
 }else{
  onRoute('scene',s.title,'JORNADA '+s.day+' / 3   ·   '+(convoy?'RUMBO A CÓRDOBA':'RUMBO AL TRÁNSITO'),(u-p.start)/Math.max(1,s.u-p.start-lead))
 }
 // El botón de aceleración sólo afecta los enlaces entre las pruebas.
 let speed=p.active?(convoy?3.03:3.56):ritmoDeViaje(p,dt,convoy,left-lead)
 if(p.active&&end)speed=Math.min(speed,Math.sqrt(.32**2+3*Math.max(0,left)))
 if(p.active&&k==='scree')speed=act?2.3:speed
 if(p.active&&k==='wind'&&!convoy&&act)speed=3.27
 if(p.active&&k==='fog'&&!convoy){
  const fog=Math.sin(time*1.24)*.66
  a.current=fog
  let d=heroPos.x-r.path(heroPos.z)
  readout('Entre las pircas',Math.abs(d)<1.6?'Seguí las piedras':d>0?'Corregí hacia la izquierda':'Corregí hacia la derecha',Math.max(0,8-Math.round(2*Math.abs(d))),8,Math.abs(d)>1.6)
  if(Math.abs(d)>2.2)speed=.35
 }
 if(p.active&&k==='river'&&!convoy&&act)speed=2.45
 if(p.active)speed*=forward
 const wide=(k==='fork'&&p.branch===1)||(k!=='fork'&&a.roadChoice==='Rodeo amplio'&&Math.abs(u-(convoy?.23:.77)*r.L)<30)
 let now=r.path(heroPos.z,wide),slope=(r.path(heroPos.z-.4,wide)-now)/.4
 let dz=Math.min(Math.max(0,left+(k==='river'?2.72:0)),dt*speed/Math.hypot(1,slope))
 if(!p.active&&left>lead&&lead>0)dz=Math.min(dz,left-lead+.001)
 let line=r.path(heroPos.z-dz,wide)
 let free=p.active&&['wind','fog','river'].includes(k)
 let x=heroPos.x-now
 if(p.active&&!forward){
  // Al soltar, ni el viento ni la corrección de la senda arrastran a la mula.
  if(free&&Math.abs(side)>.12)x+=side*dt*3.14
 }else if(free){
  if(k==='river'&&left<10)now=line=r.axis(s.u)
  const last=heroPos.x-now
  const pull=k==='river'?.05:k==='wind'?.095:.12
  x=cl(last+(side*3.14+(a.current||0)-pull*last)*dt,-4,4)
  if(k==='river'&&left<0&&a.passed)x=lerp(x,0,dt*2.1)
 }else x=lerp(x,0,cl(dt*5.8))
 if(!dz&&forward&&Math.abs(x)>1.25)x=lerp(x,0,dt*4)
 a.current=0
 const ahead=p.active?3:6
 let target=Math.atan2(-(r.path(heroPos.z-ahead,wide)-r.path(heroPos.z,wide)),ahead)
 p.heading+=ang(p.heading,target)*cl(dt*(p.active?4:1.55))
 yawPitch.a+=ang(yawPitch.a,p.heading)*cl(dt*4)
 yawPitch.e=lerp(yawPitch.e,.235,dt*4)
 return V((line+x-heroPos.x)/dt,0,-dz/dt)
}
function rideCamera(dt,at){
 let p=api?.pilot
 if(!p||p.active||p.wait||!guided||film)return
 const ease=x=>{x=cl(x);return x*x*(3-2*x)}
 const f=ease(p.t/3.1)*ease((stepNow().u-region.station(heroPos.z)-(p.lead??0))/18)
 let a=p.heading+((api.step%2)?-1:1)*(.47+.31*Math.sin(p.t*.16))*f
 let d=6.25+2.6*f,eye=at.clone().add(vec(a,d))
 eye.y+=2.15+(1.48+.57*Math.sin(p.t*.28))*f
 eye.y=Math.max(eye.y,heightAt(eye.x,eye.z)+1.26)
 for(let i=.2;i<.99;i+=.1){
  let q=at.clone().lerp(eye,i)
  eye.y+=Math.max(0,(heightAt(q.x,q.z)+.38-q.y)/i)
 }
 aimCamera(cam.position.clone().lerp(eye,1-Math.exp(-dt*5.8)),at)
}
