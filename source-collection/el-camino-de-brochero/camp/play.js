const storeKey='brochero-momentos-v8'
const stages=[
['La cuadrilla','Hablá con Ramón, el maestro de obra.','Ramón','Hablar',1],
['El pedido de Rosa','Acercate a Rosa, junto al pozo.','Rosa','Hablar',2],
['Agua para la mezcla','Subí el balde. Regulá la tensión con pulsos de fuerza.','Pozo','Agarrar la soga',[-9,3.41]],
['Sin perder una gota','Caminá al cajón de mezcla. Frená de a poco y evitá los giros bruscos.','Mezcla','Volcar el agua',[-4,1.51]],
['Preparar la mezcla','Mové la pala de un lado al otro. Cambiá de lado al tocar la franja verde.','Mezcla','Tomar la pala',[-4,1.51]],
['Dos pares de manos','Buscá a Tomás en el acopio y pedile una mano.','Tomás','Hablar',3],
['A la cuenta de tres','Junto a la carretilla, cargá fuerza y soltá en la franja verde.','Carretilla','Levantar juntos',[8.13,6.33]],
['La carretilla','Empujá con W, girá con A y D. S frena. Estacioná en el aro y descargá.','Descarga','Descargar',[5,-.83]],
['La polea','Tirá y aflojá para mantener la tensión. La carga sube mientras estés en verde.','Soga','Tomar la soga',[5.98,-1.44]],
['El arco de ingreso','Guiá cada bloque con A y D. Pulsá Espacio en verde. Un error derrumba el arco.','Arco','Guiar la pieza',[0,-3.18]],
['La clave del arco','Soltá en verde dos veces. Si la clave falla, se cae el arco.','Piedra central','Asegurar la clave',[0,-3.18]],
['El trabajo de hoy','Volvé con Ramón para revisar el tramo que levantaron.','Ramón','Hablar',1],
['Un arco en pie','Tramo terminado. Podés recorrer la obra, hablar con los vecinos o volver a trabajar.','Arco','Repetir la jornada',[0,-3.18]]]
const idStage=$('chapter'),titleNode=$('title'),taskNode=$('task'),mark=$('mark'),promptBtn=$('prompt'),notice=$('tip'),line=$('bar'),cursor=$('pin'),zone=$('zone'),meter=$('prog').firstElementChild,pg=$('bt').lastElementChild,barLabel=$('bt').firstElementChild
let heroPos=hero.root.position,saveData={},playing=false,paused=false,time=0,frameT=0,phase=0,mode='',force=0,progress=0,stamina=1,stress=0,flashT=0,phaseT=0,perfect=0,spill=0,placed=0,clinch=0,lever=0,impulse=0,side=1,cartSpeed=0,cartYaw=.42,loadTilt=0,liftHeight=0,dropV=0,hoistV=0,tiltV=0,footClock=0,effortHeld=false,edgeT=0,talkingTo=-1,goHome=0,orientLock=0,manualLook=false,buildTimer=0,casting=0,pulse=0,rest=0
const cursorPad={x:0,z:0},held=new Set(),velocity=V(),cartPos=V(7.6,0,5.13),seat=V(),camFocus=V(),yawPitch={a:0,e:.306,d:4.85},aim=V(),waypoint=V()
let ring=shape(scene,new T.RingGeometry(.84,.91,54),new T.MeshBasicMaterial({color:0xffc562,transparent:true,opacity:.87,side:T.DoubleSide}),0,.027,0);ring.rotation.x=-pi/2;ring.castShadow=false
const actorAt=i=>actors[i].root.position,vec=(a,len=1)=>V(Math.sin(a)*len,0,Math.cos(a)*len),xz=(x,z)=>V(x,0,z),distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function target(){if(phase===13)return actorAt(invitee());let a=stages[phase][4];return typeof a==='number'?actorAt(a):xz(...a)}
function getDist(){return distance(phase===7?cartPos:heroPos,target())}
function near(){return getDist()<(phase===7?1.46:typeof stages[phase][4]==='number'?2.42:1.57)}
const archOrder=[3,9,4,8,5,7,6],stoneBase=[0,1,2,10,11,12]
function hint(s,d=2.4){flashT=time+d;notice.textContent=localTip(s);notice.hidden=false}
function updateGoal(){storyHUD()
 if(guided){
 const goal={3:'Equilibrá el balde con A y D. Avanzá con W cuando esté derecho.',7:'Corregí con A y D para que la carga se mantenga en verde.',15:'Pulsá y soltá Espacio para mantener el hilo tenso en verde.',16:'Fijá las cuatro tablas en verde. Si errás, se sueltan.',17:'Usá A y D para enderezar el marco.',18:'Levantá cada hoja y soltá en la zona verde.',20:'El pueblo llega al altar para recordar a Brochero.',21:'Fin de la historia · Ahora podés recorrer la iglesia y la plaza libremente.'}
 if(goal[phase])taskNode.textContent=localTip(goal[phase])
 }}
function record(){if(!playing||screening)return
if(region){saveRegion();return}
try{localStorage.setItem(storeKey,JSON.stringify({chapter:film?.name==="storm"?9:phase>=20?13:10,guided,phase,invites,reel:film?.name??null,saved:film?.saved,placed,perfect,archScore,plankCount,clinch,hero:[heroPos.x,heroPos.z,hero.root.rotation.y],cart:[cartPos.x,cartPos.z,cartYaw],yaw:yawPitch.a}))}catch{}}
try{saveData=JSON.parse(localStorage.getItem(storeKey)||'{}')||{}}catch{}
if(saveData.chapter!=null||saveData.phase!=null){$('begin').firstChild.textContent='Continuar viaje';$('fresh').hidden=false}
function go(i,lines=[]){clearPassage();resetHand();document.body.classList.toggle('exploring',i===21);
phase=i;phaseT=time;mode='';force=progress=stress=clinch=impulse=pulse=0;stamina=1;lever=0;side=1;notice.hidden=true;flashT=0;line.hidden=true;velocity.set(0,0,0);orientLock=0;effortHeld=false
if(i===7){mode='cart';gripStart=heroPos.clone()}if(i===8){liftHeight=.2;hoistV=tiltV=loadTilt=cartSpeed=0}
if(i===9){liftHeight=3.6;placed=0;archScore=perfect}if(i===10)placed=6;if(i===11){placed=7;for(let i=0;i<4;i++)tone(262*(i%2?1.49:1),2.5,.16,i*.48)}
arrange();updateGoal();record();if(lines.length)say(...lines);if(i>0)success()
}
function templeStart(fresh){
unlock();let d=fresh?{}:saveData;playing=true;paused=false;$('enter').hidden=true;$('ui').hidden=false
if(d.hero){heroPos.set(d.hero[0],0,d.hero[1]);hero.root.rotation.y=d.hero[2];yawPitch.a=d.yaw||0}
if(d.cart){cartPos.set(d.cart[0],0,d.cart[1]);cartYaw=d.cart[2]}
invites=d.invites||0
go(cl(d.phase??15,0,21));placed=d.placed||0;perfect=d.perfect||0;archScore=d.archScore??perfect;plankCount=d.plankCount||0;if(phase===18||phase===10)clinch=d.clinch===1?1:0;liftHeight=phase>8&&phase<=11?3.59:.2;record()
camFocus.copy(heroPos);if(!d.hero)alignView();$('view').focus()
if(d.reel){playFilm(d.reel);if(d.saved){film.saved=d.saved;record()}}else if(!d.hero)say(85)}
function clearInput(){resetHand();releaseBoost();held.clear();cursorPad.x=cursorPad.z=0;effortHeld=false;$('stick').firstChild.style.transform='none'}
function pauseGame(){if(!playing)return;paused=!paused;$('pause').hidden=!paused;clearInput();if(paused){trailPause();sourceAudio?.pause();record();if(!mixOpen)audioBus?.suspend().catch(()=>{})}else{
 unlock();if(film)film.last=performance.now()
 if(voiceDeferred){let resumeSpeech=voiceDeferred;voiceDeferred=null;resumeSpeech()}else sourceAudio?.play().catch(()=>{})
 updateMusicLevel();$('view').focus()}}
function alignView(){if(region)return direct();let t=target();yawPitch.a=phase===7?cartYaw:Math.atan2(heroPos.x-t.x,heroPos.z-t.z);yawPitch.e=.318}
function nearbyNPC(){
let best=-1,range=2.13
for(let i=1;i<=3;i++){let d=distance(heroPos,actorAt(i));if(d<range){range=d;best=i}}
return best}
function facePoint(p){hero.root.rotation.y=Math.atan2(p.x-heroPos.x,p.z-heroPos.z)}
function converse(i){talkingTo=i;goHome=time+10;facePoint(actorAt(i));actors[i].root.rotation.y=Math.atan2(heroPos.x-actorAt(i).x,heroPos.z-actorAt(i).z)}
function beginWork(type){clearPassage();resetHand();swing=0;frameActive=false;frameRisk=0;mode=type;velocity.set(0,0,0);phaseT=time;lever=force=progress=stress=impulse=0;side=1;stamina=1;notice.hidden=true;orientLock=.36;effortHeld=false;edgeT=time+.34;rest=0
if(type==='guide'||type==='key'){lever=.05;impulse=0}
if(type==='lift')say(12);if(type==='mix')say(7);if(type==='hoist')say(15,16)}
function doAct(){
if(setback||paused||film)return
if(guided&&!rail.hidden&&(!passage||passage.idx<passage.line?.length)){return}
if(region)return interact();if(!playing||paused||film)return
if(phase>=13){storyAct();return}
if(mode&&mode!=='cart'){if(mode==='guide')layBlock();else if(mode==='mix')hint('A y D alternan los lados. En celular, mové la palanca.');else hint('Mantené y soltá Espacio o el botón Fuerza.');return}
if(!near()){let npc=nearbyNPC();if(npc>0&&phase!==7){converse(npc);if(npc===2){stamina=1;say(25,26)}else if(npc===1)say(phase>=11?30:28);else say(phase>=8?37:31);return}
hint('Acercate a '+stages[phase][2]+' · '+Math.ceil(getDist())+' m');return}
switch(phase){
case 0:converse(1);go(1,[0,42,1,2]);break
case 1:converse(2);go(2,[3,4,5]);break
case 2:beginWork('well');break
case 3:facePoint(xz(-4,.2));casting=.98;spill=0;go(4);knock();break
case 4:beginWork('mix');break
case 5:converse(3);go(6,[10,11]);break
case 6:beginWork('lift');break
case 7:if(Math.abs(cartSpeed)>.82){hint('Frená con S antes de descargar.');return}
cartSpeed=0;unload=1;knock();burst(cartPos.clone().add(V(0,1,0)));go(8,[14,37]);break
case 8:beginWork('hoist');break
case 9:beginWork('guide');say(21);break
case 10:beginWork('key');say(40);break
case 11:converse(1);playFilm('walls');hint('Arco terminado  ·  '+perfect+' aciertos de precisión',7);break
case 12:if(time-edgeT<1.7&&edgeT>0&&edgeT<=time){locationRestart()}else{hint('Volvé a pulsar E para repetir desde el inicio.');edgeT=time}break}}
function locationRestart(){heroPos.set(0,0,10);hero.root.rotation.y=pi;cartPos.set(7.6,0,5.13);cartYaw=.42;cartSpeed=placed=perfect=spill=liftHeight=casting=0;camFocus.copy(heroPos);yawPitch.a=0;yawPitch.e=.3;go(0,[32,33])}
function releaseWork(){if(mode==='lift'||mode==='key'){
let lo=mode==='key'?.60:.57,hi=mode==='key'?.79:.865
if(force>=lo&&force<=hi){knock();if(Math.abs(force-(lo+hi)*.5)<.048)perfect++
if(mode==='lift'){go(7,[13]);return}
clinch++;if(clinch===2){burst(archLoc(6));go(11);archDone();return}record();hint('Una vez más. Soltá en verde.',1.5)
}else if(force>.015&&mode==='key'){startSetback('arch',force<lo?'La clave quedó floja. Volvé a armar el arco.':'La clave se pasó de fuerza. Volvé a armar el arco.');return}else if(force>.015)hint(force<lo?'Faltó fuerza. Mantené un poco más.':'Demasiada fuerza. Soltá antes.',1.4)
force=0;edgeT=time+.19}}
function pushPower(on){if(setback)return;if(region)return pushRegion(on);if(!playing||paused||film||effortHeld===on)return;if(mode==='plank'&&on){placePlank();return}effortHeld=on
if(on&&mode==='guide'){layBlock();return}if(!on){if(mode==="gate")gateRelease();else releaseWork()}}
function layBlock(){
if(setback||time<edgeT||mode!=='guide')return
let tol=.135-placed*.009
if(Math.abs(lever-.5)<tol){let idx=archOrder[placed];if(Math.abs(lever-.5)<.04)perfect++;burst(archLoc(idx));knock();placed++;record();edgeT=time+.36;lever=placed%2?.94:.06;impulse=0;frameActive=false
if(placed===6){go(10);beginWork('key');say(40)}else if(placed===2)say(34)
}else{startSetback('arch',lever<.5?'La piedra quedó a la izquierda. Centrá la próxima.':'La piedra quedó a la derecha. Centrá la próxima.')}}
function gauge(label,val,lo,hi,done,sub){line.hidden=false;barLabel.textContent=localTip(label);pg.textContent=sub;zone.style.left=100*cl(lo)+'%';zone.style.width=100*cl(hi-lo)+'%';cursor.style.left=cl(val)*100+'%';meter.style.width=cl(done)*100+'%';cursor.style.background=val>=lo&&val<=hi?'#c7ffcd':val>hi?'#ff967a':'#fff8df'}
function taskTick(dt,axis){if(phase>=13){specialTick(dt,axis);return}
let powered=effortHeld&&time>=edgeT
if(mode==='well'||mode==='hoist'){
let hard=mode==='hoist',center=hard?.567+.077*Math.sin(time*1.61):.54,band=hard?.139:.184
force=cl(force+dt*(powered?(hard?.62:.75):-.49));stress=cl(stress+dt*(force>.872?1.46:-1.2))
let good=Math.abs(force-center)<band
if(good){progress+=dt*(hard?.175:.275);if(time-lastCue>.46){tone(145,.16,.11,0,'triangle',222);lastCue=time}}
else if(force<.19)progress=cl(progress-.028*dt)
if(stress>.76){startSetback(mode);return}
if(hard){let goal=.2+progress*3.45;hoistV+=((goal-liftHeight)*24-6*hoistV)*dt;liftHeight+=hoistV*dt;tiltV+=(-loadTilt*11-tiltV*1.4+(powered?1:-1)*force*1.1)*dt;loadTilt+=tiltV*dt}
gauge('Tensión · Espacio',force,center-band,center+band,progress,Math.floor(progress*100)+' %')
if(progress>=1){if(hard){go(9,[18,19,20])}else{go(3,[6])}}}
else if(mode==='mix'){
lever=cl(lever+axis*dt*1.18,-1,1);let goal=side*.79
if(Math.abs(goal-lever)<.14){progress++;side*=-1;knock();burst(V(-4+lever*.47,.56,.22));if(progress>=6){go(6,[8,9,10,11]);return}}
gauge('Pala · '+(side>0?'D →':'← A'),.5+lever*.5,.5+side*.394-.072,.5+side*.394+.072,progress/6,progress+' / 6')}
else if(mode==='lift'||mode==='key'){
let key=mode==='key';if(powered)force=cl(force+dt*(key?.83:.61))
gauge('Soltá en verde',force,key?.60:.57,key?.79:.865,key?clinch/2:force,key?(clinch+' / 2'):Math.round(force*100)+' %')}
else if(mode==='guide'){
if(Math.abs(axis)>.09)frameActive=true;impulse+=dt*(axis*2.48-impulse*3.15+(frameActive?Math.sin(time*2.78+placed)*.47:0));lever+=dt*impulse;if(lever>1||lever<0){impulse*=-.36;lever=cl(lever)}
let tol=.135-placed*.009;gauge('A / D · Espacio para fijar',lever,.5-tol,.5+tol,placed/6,placed+' / 6')}
}
function positionCart(){
 let goal=cartPos.clone().add(vec(cartYaw,1.58)),t=cl((time-phaseT)/.33)
 if(gripStart&&t<1)heroPos.copy(gripStart).lerp(goal,t*t*(3-2*t));else heroPos.copy(goal)
 hero.root.rotation.y+=ang(hero.root.rotation.y,cartYaw+pi)*.25
}
function steer(dt,x,z){let reverse=held.has('ControlLeft')||held.has('KeyB')
cartSpeed+=dt*(z>0?2.35*z:z<0?(cartSpeed>.01?4.6:1.85)*z:0);cartSpeed*=Math.exp(-dt*(z? .66:2.67));cartSpeed=cl(cartSpeed,-1.33,3.53)
let dir=cartYaw-x*dt*(1.55-Math.abs(cartSpeed)*.152),next=cartPos.clone().add(vec(dir,-cartSpeed*dt)),driver=next.clone().add(vec(dir,1.58))
if(!obstruct(next.x,next.z,.5)&&!obstruct(driver.x,driver.z,.29)){cartPos.copy(next);cartYaw=dir;positionCart();wheel.rotation.x-=cartSpeed*dt/.336}else{cartSpeed*=-.125;hint('Retrocedé con S y girá para salir.',1.25)}
yawPitch.a+=ang(yawPitch.a,cartYaw)*dt*3.2
loadTilt=lerp(loadTilt,x*Math.abs(cartSpeed)*.114,dt*4.3)
spill=cl(spill+dt*(Math.abs(loadTilt)>.24?.64:-.37))
if(spill>.99){say(27);knock();burst(cartPos.clone().add(V(0,.94,0)));cartSpeed=.18;spill=0}
gauge('Equilibrio',.5+loadTilt,.255,.745,1-spill,Math.abs(cartSpeed).toFixed(1)+' m/s')
if(getDist()<2.25&&cartSpeed>1.4)hint('Frená con S junto al aro.',.56)}
function tick(dt){if(film)return;if(setback){time+=dt;setbackTick(dt);return}
time+=dt;let key=(a,b)=>held.has(a)||held.has(b)?1:0,x=cl(key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+cursorPad.x,-1,1),z=cl(key('KeyW','ArrowUp')-key('KeyS','ArrowDown')-cursorPad.z,-1,1),pace=0
if(held.has('KeyQ'))yawPitch.a+=dt*1.8;if(held.has('KeyR'))yawPitch.a-=dt*1.8
if(mode==='cart'){if(guided)cartScene(dt,x);else steer(dt,x,z);pace=Math.abs(cartSpeed)}
else if(mode){
let t=target(),a=cl(dt*8);heroPos.lerp(t,a);hero.root.rotation.y+=ang(hero.root.rotation.y,mode==='frame'?pi/2:pi)*a;taskTick(dt,x);if(setback)return
}else{
let sprint=held.has('ShiftLeft')||held.has('ShiftRight'),speed=sprint&&stamina>.08?4.65:2.45;if(phase===3)speed=sprint?3.1:1.82
let input=V(x,0,-z);if(input.length()>1)input.normalize();input.applyAxisAngle(yAxis,yawPitch.a).multiplyScalar(speed)
const assisted=guided&&phase!==21
 if(assisted){
  let prior=phase;input=walkInScene(dt)
  if(phase!==prior||film||mode)return
 }
 let lastV=velocity.clone();if(assisted)velocity.copy(input);else velocity.lerp(input,1-Math.exp(-dt*(phase===3?5:9)))
let pos=heroPos,before=pos.clone(),u=pos.x+velocity.x*dt,v=pos.z+velocity.z*dt
function free(x,z){if(obstruct(x,z))return false;if(phase<16&&phase!==7&&distance(xz(x,z),cartPos)<.74)return false;return actors.slice(1).every(p=>!p.root.visible||distance(p.root.position,xz(x,z))>.54)}
if(free(u,pos.z))pos.x=u;else velocity.x=0;if(free(pos.x,v))pos.z=v;else velocity.z=0
pace=distance(before,pos)/dt
if(pace>.055){let dir=Math.atan2(velocity.x,velocity.z);hero.root.rotation.y+=ang(hero.root.rotation.y,dir)*cl(dt*13)}
stamina=cl(stamina+dt*(pace>2.7?-.135:.118))
if(phase===3&&!assisted){
let sudden=velocity.clone().sub(lastV).length()/dt
spill=cl(spill+dt*((pace>2.3?.35:0)+Math.max(0,sudden-12)*.047))
if(spill>.99){spill=0;go(2,[29]);hint('El balde se vació. Volvé al pozo.')}
else gauge('Agua en el balde',1-spill,.4,1,1-spill,Math.round((1-spill)*100)+' %')}
}
footClock+=pace*dt;if(footClock>.73){footClock=0;tone(rnd(70,96),.121,.17,0,'triangle',41);if(mode==='cart')tone(332,.11,.047,.055,'triangle',277)}
let anim=mode==='gate'?'lift':mode==='survey'?'pull':mode==='frame'?'push':mode==='plank'?'work':mode==='cart'?'push':mode==='mix'?'work':mode==='well'||mode==='hoist'?'pull':mode==='lift'||mode==='key'?'lift':mode==='guide'?'work':phase===3||casting>0?'carry':''
pose(hero,time,dt,pace,anim,force)
for(let i=1;i<4;i++){
let a=actors[i],o=a.root,walking=0,gesture='',aimAt=0
if(i===3&&phase<=11){walking=helpTomas(dt);if(walking){pose(a,time,dt,walking);continue}}
if(i===1&&phase>=2&&phase<=10&&speaker!==1){
let tt=(time%22)/22,ler=cl((tt<.5?tt:1-tt)*3.4-.23),end=V(-2.5,0,5.8).lerp(V(-2.5,0,-2.76),ler)
let diff=end.sub(o.position);if(diff.length()>.12){walking=1.04;o.rotation.y+=ang(o.rotation.y,Math.atan2(diff.x,diff.z))*cl(dt*5);o.position.addScaledVector(diff.normalize(),dt*walking)}else if(ler>.98)gesture='work'
}else if(i===3&&phase===6&&mode==='lift'){gesture='lift';aimAt=force;o.rotation.y=-1.98}
else if(distance(o.position,heroPos)<3.8||speaker===i){o.rotation.y+=ang(o.rotation.y,Math.atan2(heroPos.x-o.position.x,heroPos.z-o.position.z))*cl(dt*4)}
else o.rotation.y+=ang(o.rotation.y,a.home)*cl(dt*2)
pose(a,time,dt,walking,gesture,aimAt)}
if(phase>=20){visitor.root.position.copy(heroPos);visitor.root.rotation.copy(hero.root.rotation);pose(visitor,time,dt,pace)}
animateProps(dt);templeEffects(dt);unload=cl(unload-dt*.84);extraProps();dustStep(dt)
}
function cord(mesh,a,b){mesh.position.copy(a).lerp(b,.5);let d=b.clone().sub(a);mesh.scale.y=d.length();mesh.quaternion.setFromUnitVectors(yAxis,d.normalize())}
function animateProps(dt){
casting=Math.max(0,casting-dt)
barrow.position.copy(cartPos);barrow.rotation.y=cartYaw;cartBody.rotation.x=mode==='cart'?-.07:0;load.visible=phase<8||phase===13||phase===14||phase===15;load.rotation.z=phase===7?loadTilt:0;cartBody.rotation.z=phase===7?loadTilt*.64:0
load.position.y=phase===6?.16*force:0;winchLoad.visible=phase>=8&&phase<10
platform.position.set(5+Math.sin(loadTilt)*.94,liftHeight,-2.8);platform.rotation.z=loadTilt*.5
cord(lineA,V(5,5.25,-2.8),platform.position.clone().add(V(0,1,0)))
cord(lineB,V(5.2,5.26,-2.8),mode==='hoist'?heroPos.clone().add(V(0,1.49-force*.56,-.36)):V(5.9,.12,-1.97))
bucket.visible=phase<=3||phase>=13&&phase<16||casting>0;waterCord.visible=phase<3
bucket.rotation.z=phase===3&&guided?(passage?.tilt||0)*1.6:0;
if(phase===3||casting>0){let d=vec(hero.root.rotation.y,.423);bucket.position.copy(heroPos).add(d);bucket.position.y=.71+Math.sin(hero.phase)*hero.walking*.027;bucket.rotation.y=hero.root.rotation.y;bucket.rotation.x=casting>0?1.19*Math.sin(casting*pi):0}
else{bucket.position.set(-9,.17+(mode==='well'?progress*1.2:0),2);bucket.rotation.x=0;cord(waterCord,V(-9,2.12,2),bucket.position.clone().add(V(0,.43,0)))}
mortar.material.color.set(phase>=4?0x977f61:0xc99d65);spade.position.set(-4+(mode==='mix'?lever*.67:.8),.83,.45);spade.rotation.x=.44;spade.rotation.z=mode==='mix'?-.31*lever:.16
for(let [j,idx]of archOrder.entries()){let m=arch[idx],current=(mode==='guide'||mode==='key')&&j===placed;m.visible=phase===11||phase>=16||j<placed||current;m.position.copy(archLoc(idx));if(current){if(mode==='guide')m.position.x+=(lever-.5)*2.43;m.position.y+=mode==='key'?.95-(clinch+force)*.43:.44;m.position.z+=.18}}
}
