// Beats share the existing props, poses, speech and save file. A whole conversation takes one skip.
const beats={
 1:{path:[1,3],spawn:[-12.62,-10.28],open:[[76,'wide'],[95,0]],bridge:{3:[[96,0],[97,'lamp']]},end:[[98,1],[99,'family']]},
 2:{path:[4,6],spawn:[0,3],open:[[77,'wide'],[100,0],[104,3],[105,4]],end:[[107,0],[157,'meet'],[158,'meet'],[174,'padre'],[159,'valley']]},
 4:{path:[],open:[[160,'wide'],[175,0],[176,'padre'],[127,'padre']],bridge:{5:[[177,0],[178,'padre']]},end:[[179,0],[180,'arrival']]},
 5:{path:[3,4],spawn:[-7.7,14.6],open:[[162,'wide'],[134,0],[135,1]],end:[[138,'house'],[163,'letters'],[164,'letters'],[181,'padre']]},
 6:{path:[3,4,5],spawn:[10.62,-3.92],open:[[165,'wide'],[166,'mission'],[81,'wide'],[139,0],[141,'books']],end:[[null,'class',4.2]]},
 3:{path:[],open:[[167,'wide'],[182,'depart'],[183,'padre'],[194,1]],bridge:{2:[[184,'pass'],[185,'padre']],8:[[186,'pass']],9:[[195,'valley'],[187,'valley'],[188,'valley'],[189,'valley'],[190,'valley']]},end:[[191,'arrival'],[169,'plans'],[170,'valley']]},
 7:{path:[2,3,4],spawn:[-13.25,7.78],open:[[82,'wide'],[145,0],[146,'water']],end:[[150,'spring']]},
 8:{path:[2,3,4],spawn:[8.47,-2.85],open:[[193,'wide'],[151,0],[152,'road']],end:[[156,'roadEnd'],[171,'visit'],[192,'welcome'],[172,'visit'],[173,'visit']]},
 9:{path:[0],open:[[88,0],[89,1]],end:[[90,'tent'],[91,3]]},
 11:{path:[3],spawn:[-2.33,-9.1],open:[[86,'wide'],[108,0],[109,1],[110,2]],end:[[112,'mail'],[113,0]]},
 12:{path:[1,3],open:[[87,'wide'],[114,0]],bridge:{3:[[116,2]]},end:[[118,1],[119,'book']]}
}
function prepareMoments(n,d){
 const a=api,b=beats[n]
 a.final=d.scene?.after==='end'
 if(region.trail)return setupTrail(a,region,d)
 a.route=b.path;a.opening=b.open;a.step=a.route.includes(d.step)?d.step:a.route[0]
 if(b.spawn)region.spawn=b.spawn
 configureMoment(n,a,region,d)
 if(a.final&&[5,6,8].includes(n))a.step=region.steps.length-1
}
function montage(seq,after='play',saved=null){
 clearPassage();
 if(after==='play'&&api.started&&!saved)saved=controlPose()
 silence();clearInput();velocity.setScalar(0);line.hidden=mark.hidden=promptBtn.hidden=notice.hidden=$('pulse').hidden=true
 ring.visible=false;film={name:'scene',seq,after,index:0,saved};$('film').hidden=false
 document.body.classList.add('watching');startCut();record()
}
function startCut(){
 let f=film,[id,focus,duration]=f.seq[f.index];f.t=0;f.duration=duration||lengths[id]+.28
 $('film').classList.toggle('dialogue',focus!=='wide'&&id!==88)
 $('year').textContent='CAPÍTULO '+String(orderGame.indexOf(chapter)).padStart(2,'0')+'   ·   '+region.year
 $('headline').textContent=region.title;$('brief').textContent=''
 if(region.trail)trailShot(f,id,focus)
 storyStart(f,id,focus);memoryStart(id)
 if(id!=null)say(id);else silence()
 if(chapter===1&&id===99){heroPos.set(0,0,-5);for(let i of [1,2])api.npcs[i].root.position.set(i*1.3-1.8,0,-2.8)}
 if(chapter===12&&id===116){heroPos.set(-2.82,0,3.37);hero.root.rotation.y=-1.1;let o=api.npcs[2].root;o.position.set(-5.11,0,4.03);o.rotation.y=1.42}
 if(chapter===12&&id===118){heroPos.set(2.15,0,-10.25);hero.root.rotation.y=1.54}
 if(chapter===11&&id===112)heroPos.set(13.69,0,8.94)

}
function endIntro(){
 if(paused||!film)return
 $('persona').hidden=true;let {after,saved}=film;film=null;silence();$('film').hidden=true;$('film').classList.remove('dialogue');document.body.classList.remove('watching')
 clearInput()
 if(after==='end'){
  if(chapter===9){scene.remove(chapterGroup);region=null;daylight();for(let [o,v] of baseState)o.visible=v
   for(let o of [dolly,guiding,pourStream,sling,ring,dust,...extraLines])o.visible=false
   go(13);heroPos.set(0,0,10);playFilm('returning');return}
  launch(orderGame[orderGame.indexOf(chapter)+1]);return}
 if(saved)restoreControl(saved,true)
 if(chapter===12&&api.step===3){let guide=api.npcs[2];guide.root.position.set(heroPos.x-.81,0,heroPos.z+.29)}
 enterStep(!!saved)
}
function renderMontage(dt){
 let f=film;f.t+=dt
 if(f.t>f.duration&&(!sourceAudio||f.t>f.duration+2)){if(++f.index>=f.seq.length){endIntro();return}startCut()}
 let [id,focus]=f.seq[f.index],t=cl(f.t/f.duration),a=api
 time+=dt
 if(chapter===1&&id===99){heroPos.z=-5-t*5.8;hero.root.rotation.y=pi}
 if(chapter===11&&id===112)hero.root.rotation.y=0
 pose(hero,time,dt,chapter===1&&id===99?1.86:0,id===97?'lantern':id===112?'carry':'')
 for(let [i,o] of a.npcs.entries()){
  o.who=i===focus?phrases[id][0]:-1
  if(!o.manual||chapter===2)pose(o,time+i*.25,dt,0)
 }
 region.update?.(dt,heroPos.x,heroPos.z,0)
 if(chapter===9)rainView(dt,true)
 if(memoryCamera(id,t,dt)||storyCamera(id,focus,t,dt))return
 if(region.trail&&trailFilm(id,focus,t))return
 if(directShot(id,focus,t,dt))return
 let center=heroPos.clone().add(V(0,1.25,0)),eye
 if(typeof focus==='number'){
  let obj=a.npcs[focus].root
  let dir=obj.rotation.y
  center=obj.position.clone().add(V(0,1.37,0))
  eye=center.clone().add(vec(dir+.25-t*.21,2.52-.3*t));eye.y+=.24
 }else if(focus==='wide'){
  let p=destination().lerp(heroPos,.54);p.y+=1.24
  eye=p.clone().add(V(6.2-4*t,6.9-4*t,9.6-3*t));center=p
  if(chapter===11)eye=V(1,2.8,-3-t*2)
 }else{
  const views={
    lead:[[0,1.32,14],[3,2,9],[1,1.6,10]],lamp:[[11.9,1,-9],[9.3,1.67,-9.6],[10,1.25,-10]],
    family:[[0,1.2,-5-t*5],[3,2,-11],[4,1.9,-11.4]],
    house:[[-10,2,-11],[-7,3.5,1],[-10,2,-2]],books:[[-5.5,1,3.5],[-4,1.5,5.2],[-6,1.8,5.1]],class:[[11,1,-10],[6.4,2.4,-5],[8,1.5,-6]],
    water:[[-12,1,6],[-5,3,10],[-9,2,10]],spring:[[0,1,6],[6,2.7,9],[3,1.8,8]],
    road:[[9,.65,-1],[3,2,2],[4,1.6,0]],roadEnd:[[15,1,-4],[12,3,4],[14,1.9,3]],
    tent:[[0,1.4,2.5],[9,3.6,8],[6.3,2.8,7.4]],mail:[[13.8,1.1,9.5],[11,1.7,10],[11.9,1.6,10]],
    book:[[-2.65,1,-11.91],[-2.1,1.84,-10.65],[-2.39,1.57,-11.16]]
  }
  let [point,from,to]=views[focus];center=V(...point);eye=V(...from).lerp(V(...to),t)
 }
 aimCamera(eye,center)
}
function enterStep(ongoing=false){
 clearPassage();resetHand();api.started=true
 let a=api,s=stepNow(),i=a.route.indexOf(a.step)
 a.rate=1;a.current=0;a.camera=null;a.elapsed=0;effortHeld=false;a.mode='';a.clock=0;a.force=0;a.progress=0
 $('pulse').hidden=true;notice.hidden=true;line.hidden=true
 a.npcs.forEach(o=>o.who=o.id)
 idStage.textContent=orderGame.indexOf(chapter)+'   ·   '+region.year+'     /     '+(i+1)+' de '+a.route.length
 titleNode.textContent=s.title;taskNode.textContent=localTip(s.goal)
 if(atLantern()){ensureGround();a.safe=[heroPos.x,heroPos.z];startLantern(a);syncLantern();if(touchMode)taskNode.textContent='Llevá la luz a la mesa. Mantené Cubrir cuando sople el viento.'}
 $('track').innerHTML=a.route.map((_,j)=>'<i class="'+(j<i?'ok':'')+'"></i>').join('')
 if(workLines[chapter+'-'+a.step]!=null)say(workLines[chapter+'-'+a.step]);else if(s.voice&&!s.silent){let id=phrases.findIndex(q=>q[1]===s.voice);if(id>=0)say(id)}
 if(!ongoing){direct();hero.root.rotation.y=yawPitch.a+pi;cam.position.copy(heroPos).add(vec(yawPitch.a,5));cam.position.y+=2.8
 if(chapter===3&&a.step===2)cam.position.y+=.65
 if(chapter===9)cam.position.set(1.2,3.1,11)}
 if((!guided||region.trail||chapter===9)&&i===0&&s.skill&&distance(heroPos,destination())<=s.radius)interact()
 if(!ongoing&&chapter===1&&a.step===1)hero.root.rotation.y=pi
 if(region.trail){a.pilot=null;region.startLeg(ongoing)}
 if(chapter===11&&a.step===3){a.camera=()=>aimCamera(V(-2.98,1.87,-11.34),V(-2.98,1.012,-11.66))}
 record()
}
function advance(){
 if(!region||film)return
 let a=api,b=beats[chapter],i=a.route.indexOf(a.step)
 if(a.mode||a.camera)startBlend()
 const walking=!a.mode&&stepNow().travel
 stepNow().onDone?.();a.mode='';a.force=a.progress=0;effortHeld=false;line.hidden=true;if(!walking)velocity.setScalar(0);a.camera=null
 if(i===a.route.length-1){
  a.final=true;a.step=region.steps.length-1
  if(chapter===1){a.lampSet=true;chime(370)}
  if(region.trail)velocity.setScalar(0)
  if(chapter===6)chime(440)
  if(chapter===11)a.step=4
  if(chapter===9)a.step=0
  montage(b.end,'end');return
 }
 if(region.trail&&stepNow().kind==='bags')a.mountTime=0
 let camp=region.trail&&stepNow().kind==='camp'
 if(a.taper)a.taper.visible=false;if(a.mallet)a.mallet.visible=false;a.aimJob=null;a.step=a.route[i+1];success()
 if(camp){
  let line=chapter===4&&a.step===3?161:chapter===3&&a.step===8?168:null
  montage([[line,'camp',line?lengths[line]+.32:4.8],...(b.bridge?.[a.step]||[])]);return
 }
 if(b.bridge?.[a.step]){montage(b.bridge[a.step]);return}
 enterStep(true)
}
function beginTemple(){
 invites=63;go(14);heroPos.set(0,0,7.55);hero.root.rotation.y=pi;playFilm('plaza')
}
reels.returning=reels.returning.slice(0,2)
reels.plaza=[
 [58,'1902   ·   Villa del Tránsito','La convocatoria','',[2,1.9,5.2],[.8,1.7,5.5],[0,1.27,7.55]],
 ...[55,65,67].map((id,k)=>{let x=([2,3,1][k]-3.5)*1.48;return [id,'La plaza',['El agua','El transporte','Los planos'][k],'',[x+.4,1.65,7],[x-.29,1.64,6.59],[x,1.36,4.85]]}),
 ...reels.plaza]
reels.legacy.unshift([43,'El umbral','Las puertas abiertas','',[-4,1.82,5],[-3,1.87,6],[-.61,1.32,5.61]])
reels.walls.splice(2,0,[92,'Los caminos del valle','El pedido del ferrocarril','',[2,1.85,3],[1,1.68,3.6],[-.63,1.36,5.61]])
