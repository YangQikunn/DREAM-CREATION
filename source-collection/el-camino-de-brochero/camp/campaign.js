const chapters={},register=(id,f)=>chapters[id]=f
let region=null,api=null,chapter=1,chapterGroup=null,introTime=0,subOn=false
const baseState=new Map(scene.children.map(o=>[o,o.visible])),keepers=[hero.root,world,sun,sun.target,hemi,dome,ring]
const orderGame=[0,1,2,4,5,6,7,3,8,9,10,11,12,13]
const names=['','La primera misa','Las puertas abiertas','El viaje con Juárez Celman','Juntos a los ejercicios','Una casa en el valle','Las hermanas y el colegio','Agua para la villa','El camino de Madre Catalina','La noche del vendaval','El templo de la villa','Las cartas que siguieron viajando','Volver a casa','Epílogo · Las tres naves']
const pick=$('pick')
pick.add(new Option(saveData.chapter?'Continuar · '+names[saveData.chapter]:'Campaña completa','0'))
orderGame.forEach((i,num)=>{let n=names[i];if(i)pick.add(new Option(String(num).padStart(2,'0')+'   '+n,i))
 if(i===2)pick.add(new Option('02 · El sueño de Catalina','103'))
 if(i===12)pick.add(new Option('Los últimos años y la canonización','104'))
 if(i===13)pick.add(new Option('13 · Canonización en el Vaticano','105'))
 if(i===1)pick.add(new Option('01 · Retomar desde el farol','101'))})
pick.onchange=()=>{$('begin').firstChild.textContent=pick.value==='0'&&saveData.chapter?'Continuar viaje':pick.value==='105'?'Ver la canonización':pick.value==='101'?'Retomar el farol':'Empezar viaje'}
pick.onchange();$('fresh').hidden=true
$('menu').onclick=()=>{record();location.reload()}
$('cc').onclick=()=>{subOn=!subOn;$('cc').textContent='Subtítulos · '+(subOn?'Sí':'No')}
function captions(){let el=$('sub');el.hidden=!subOn||!speaking||currentLine<0||paused;if(!el.hidden&&el.textContent!==phrases[currentLine][1])el.textContent=phrases[currentLine][1]}
function start(){let d=+pick.value?{}:saveData;unlock();playing=true;$('enter').hidden=true;$('ui').hidden=false;if(pick.value==='105')showCanonization();else if(pick.value==='103')launch(2,{step:6,scene:{seq:beats[2].end.slice(1),after:'end'}});else if(pick.value==='104')launch(11,{step:3,scene:{seq:beats[11].open.slice(0,4),after:'end'}});else if(pick.value==='101')launch(1,{step:3,seen:true,x:lanternStart[0],z:lanternStart[1]});else launch(+pick.value||d.chapter||1,d)}
function saveRegion(){try{localStorage.setItem(storeKey,JSON.stringify({chapter,guided,pilot:api.pilot,courtyard:api.courtyard,roadChoice:api.roadChoice,passed:api.passed,step:api.step,look:controlPose(),seen:!film,x:heroPos.x,z:heroPos.z,angle:yawPitch.a,first:api.first,scene:film?.seq?{seq:film.seq,after:film.after,saved:film.saved}:null}))}catch{}}
const stepNow=()=>region.steps[api.step],heightAt=(x,z)=>region.height?.(x,z)??0
function destination(){let [x,z]=stepNow().at;return V(x,heightAt(x,z),z)}
function direct(){let p=destination();if(region.trail){let [x,z]=region.nextPoint(region.station(heroPos.z));p.set(x,0,z)}yawPitch.a=Math.atan2(heroPos.x-p.x,heroPos.z-p.z);yawPitch.e=.28}
function launch(n,d={}){
 closeRome();screening=false
 clearPassage();document.body.classList.remove('exploring');if(d.guided!=null)guided=d.guided;setTravelPreference();
 resetContinuity();resetPadLabels();$('persona').hidden=true
 $('pulse').hidden=true;$('film').classList.remove('dialogue');silence();clearInput();film=null;mode='';line.hidden=notice.hidden=mark.hidden=promptBtn.hidden=true;velocity.set(0,0,0);daylight();dust.visible=false
 document.body.classList.remove('watching');$('film').hidden=true;$('ui').classList.remove('archview')
 if(region){region.dispose?.();scene.remove(chapterGroup);chapterGroup.traverse(o=>{if(o.isMesh&&![boxG,ballG,roughG].includes(o.geometry))o.geometry.dispose()});region=null}
 chapter=n;chooseScore(n);hero.root.visible=true;hero.root.rotation.set(0,pi,0);hero.root.scale.setScalar(1);heroPos.set(0,0,10);yawPitch.a=0;camFocus.copy(heroPos)
 for(let [o,v] of baseState)o.visible=n===10||n===13?v:keepers.includes(o)
 ring.visible=false
 if((n===9&&!d.seen&&!d.scene&&!d.afterStorm)||n===10||n===13){
  for(let [o,v] of baseState)o.visible=v;for(let o of [dolly,guiding,pourStream,sling,ring,dust,...extraLines])o.visible=false
  if(n===9){go(13);playFilm('storm');return}
  placed=0;openT=0;cartPos.set(7.6,0,5.13);cartYaw=.42;saveData=d
  if(n===10&&!d.hero){beginTemple();return}
  if(n===13&&!d.hero){go(20);playFilm('farewell')}else templeStart(false)
  return}
 chapterGroup=group(scene);let npcs=[],blocks=[]
 api={step:d.step||0,first:d.first,mode:'',axis:0,progress:0,force:0,cameraHeight:0,keys:held,npcs,blocks,hint,gauge,done:advance,
 block(x,z,w,l,h=3){blocks.push({x,z,w:w/2,d:l/2,h})},
 npc(id,x,z,yaw,col){let o=person(id,x,z,yaw,col);chapterGroup.add(o.root);o.who=id;npcs.push(o);return o}}
 region=chapters[n](chapterGroup,api);prepareMoments(n,d)
 let [x,z]=region.spawn;if(Number.isFinite(d.x)&&Number.isFinite(d.z)){x=d.x;z=d.z}
 heroPos.set(x,heightAt(x,z),z);ensureGround();direct();if(d.angle!=null)yawPitch.a=d.angle
 hero.root.rotation.y=yawPitch.a+pi;camFocus.copy(heroPos);cam.position.set(x,heroPos.y+4,z+7)
 if(d.look)restoreControl(d.look,false)
 if(d.scene)montage(d.scene.seq,d.scene.after,d.scene.saved)
 else if(!d.seen)montage(api.opening)
 else {enterStep(!!d.look);if(guided&&region.trail&&d.pilot?.step===api.step){api.pilot=d.pilot;api.signalled=false}}
 record();$('view').focus()
}
function interact(){
 if(guided&&region?.trail&&stepNow().travel){choosePassage(0);return}
 if(region?.trail&&stepNow().travel)return region.guide()
 if(film||paused||api.mode||stepNow().travel)return
 let s=stepNow(),p=destination();if(distance(heroPos,p)>(s.radius||2)){hint('Acercate a la marca dorada. F orienta la cámara.');return}
 resetHand();facePoint(p);api.mode=s.skill||'';api.clock=0;api.count=0;api.force=api.mode==='balance'?.18:0;api.progress=0;effortHeld=false;velocity.set(0,0,0);s.onStart?.();prepareWork(api)
 if(!api.mode)advance()
}
function pushRegion(v){
 if(paused||film)return
 if(momentButton(v))return
 if(api.mode==='timing'){effortHeld=v;return}
 if(!api.mode||effortHeld===v)return
 effortHeld=v
 if(api.mode==='lift'&&!v){
 let rhythm=false,center=.69
 if(Math.abs(api.force-center)<(rhythm?.15:.125)){knock();api.count++;api.progress=api.count/(rhythm?3:2);if(api.progress>=1){advance();return}}else if(api.force>.01){hint(api.force<.565?'El banco no se despegó. Levantá un poco más.':'Se inclinó el banco. Soltá un poco antes.',1.8);knock()}
 if(!rhythm)api.force=0}
}
function practice(dt){
 let a=api,m=a.mode;if(effortHeld||Math.abs(a.axis)>.09)a.trying=true
 if(a.trying)a.clock+=dt
 if(m==='timing'){aimTick(a,dt);return}
 if(m==='lift'){a.force=cl(a.force+(effortHeld?dt*.5:0));gauge('Altura del banco',a.force,.565,.815,a.progress,a.count+' / 2')}
 if(m==='tension'||m==='balance'){effortTick(a,dt);return}
}
function regionalTick(dt){
 let a=api;time+=dt
 let key=(x,y)=>Number(held.has(x)||held.has(y))
 a.axis=cl(key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+cursorPad.x,-1,1)
 let dz=cl(key('KeyS','ArrowDown')-key('KeyW','ArrowUp')+cursorPad.z,-1,1)
 let pace=0; a.travelZ=dz
 if(a.mode){practice(dt);if(api!==a||!region||film)return}
 else{
 yawPitch.a+=dt*1.8*(+held.has('KeyQ')-held.has('KeyR'))
 let inp=V(a.axis,0,dz).clampLength(0,1).applyAxisAngle(yAxis,yawPitch.a).multiplyScalar((key('ShiftLeft','ShiftRight')?4.6:2.38)*(region.speed??1)*(a.rate??1))
 if(atLantern()&&!guided){if(lampBlocked())inp.setScalar(0);else inp.clampLength(0,1.5)}
 if(guided){
  let prior=a.step
  inp=region.trail&&stepNow().travel?rideInScene(dt):walkInScene(dt)
  if(film||region==null||a.mode||a.step!==prior)return
 }else if(region.trail)inp=region.steer(inp,key('ShiftLeft','ShiftRight'),dt)
 if(guided||atLantern())velocity.copy(inp);else velocity.lerp(inp,cl(dt*9));if(a.current)velocity.x+=a.current*dt*9
 ensureGround();const free=regionFree
 let p=heroPos,q=p.clone(),x=p.x+velocity.x*dt,z=p.z+velocity.z*dt
 if(free(x,p.z))p.x=x
 if(free(p.x,z))p.z=z
 a.safe=[p.x,p.z]
 pace=distance(p,q)/dt
 if(pace>.06)hero.root.rotation.y+=ang(hero.root.rotation.y,Math.atan2(velocity.x,velocity.z))*cl(dt*12)
 footClock+=pace*dt;if(footClock>.74&&!region.trail){footClock=0;tone(91,.14,.15,0,'triangle',47)}
 }
 heroPos.y=heightAt(heroPos.x,heroPos.z)
 pose(hero,time,dt,pace,atLantern()?'lantern':({balance:'push',lift:'lift',tension:'pull',timing:'work'})[a.mode]||'',atLantern()?(a.guard||0):a.force)
 for(let o of a.npcs)if(!o.manual){let p=o.root.position;if(distance(p,heroPos)<3.4)o.root.rotation.y+=ang(o.root.rotation.y,Math.atan2(heroPos.x-p.x,heroPos.z-p.z))*cl(dt*6);pose(o,time,dt,0)}
 region.update?.(dt,heroPos.x,heroPos.z,pace);if(region&&api===a&&!film)momentTick(dt,pace)
}
function renderRegion(t){
 let dt=renderDt
 if(film){renderMontage(dt);renderer.render(scene,cam);return}
 else{
 acc+=dt;while(acc>=1/60){acc-=1/60;regionalTick(1/60);if(!region||film)return}
 let a=api,s=stepNow(),p=destination(),d=distance(heroPos,p),near=d<=(s.radius||2)
 let at=heroPos.clone().add(V(0,1.32+a.cameraHeight,0)),dir=V(Math.sin(yawPitch.a)*Math.cos(yawPitch.e),Math.sin(yawPitch.e),Math.cos(yawPitch.a)*Math.cos(yawPitch.e))
 let len=region.trail?Math.max(5.7,yawPitch.d):yawPitch.d
 for(let q=1;q<len;q+=.16){let w=at.clone().addScaledVector(dir,q);if(w.y<heightAt(w.x,w.z)+.21||a.blocks.some(o=>o.h>w.y&&Math.abs(w.x-o.x)<o.w+.18&&Math.abs(w.z-o.z)<o.d+.18)){len=q;break}}
 if(!guided||!region.trail||!api.pilot||api.pilot.wait||api.pilot.active)aimCamera(cam.position.clone().lerp(at.clone().addScaledVector(dir,len),cl(dt*14)),at)
 if(a.camera)a.camera(dt);else workCamera(a);if(atLantern()&&guided)lampCamera();if(region.trail)rideCamera(dt,at);blendBack(dt);if(time>flashT)notice.hidden=true
 ring.visible=!a.mode;ring.position.copy(p);ring.position.y+=.056
 mark.hidden=!!a.mode||near;let m=p.clone();m.y+=1.94;m.project(cam)
 mark.style.left=100*(m.z>1?(m.x>0?.08:.92):cl(.5+.5*m.x,.09,.91))+'%';mark.style.top=100*cl(.5-.5*m.y,touchMode&&innerHeight>innerWidth?.405:.22,.69)+'%';mark.firstChild.textContent=Math.ceil(d)+' m'
 if(region.trail)trailMarker(s)
 promptBtn.hidden=guided||!near||!!a.mode||!!s.travel
 let label='<b>E</b>'+s.action;if(promptBtn.dataset.text!==label){promptBtn.dataset.text=label;promptBtn.innerHTML=label}
 if(time>markerTime){let g=$('mini').getContext('2d');g.save();g.fillStyle='#352e21';g.fillRect(0,0,320,320);g.translate(160,160);g.rotate(yawPitch.a);g.scale(7,7)
 g.fillStyle='#b59b72';for(let o of a.blocks)g.fillRect(o.x-o.w-heroPos.x,o.z-o.d-heroPos.z,2*o.w,2*o.d)
 paintMomentMap(g);if(region.trail){let [xx,zz]=region.nextPoint(region.station(heroPos.z));p.set(xx,0,zz)}let q=p.sub(heroPos);q.y=0;q.clampLength(0,19);g.strokeStyle='#ffdd96';g.lineWidth=.26;g.setLineDash([.5,.51]);g.beginPath();g.moveTo(0,0);g.lineTo(q.x,q.z);g.stroke();g.fillStyle='#ffce72';g.beginPath();g.arc(q.x,q.z,1,0,tau);g.fill()
 g.rotate(pi-hero.root.rotation.y);g.fillStyle='white';g.beginPath();g.moveTo(0,-1.65);g.lineTo(1,1);g.lineTo(-1,1);g.fill();g.restore();markerTime=time+.08}
 }
 renderer.render(scene,cam)
}
reels.storm=reels.intro.slice(0,2);reels.returning=reels.intro.slice(2);const lastActs=reels.legacy.splice(3)
reels.farewell=[[93,'23 de enero de 1914','El viático','Villa del Tránsito',[5,10,2],[3,11,1],[0,11,-6]],...lastActs]
