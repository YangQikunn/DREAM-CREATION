let invites=0,film=null,focusID=0,neighborLocked=0,openT=0,plankCount=0
const families=['','Ramón','Rosa','Tomás','Juana','Clara','Pedro'],skills=['','albañilería','agua','transporte','colecta','comida','carpintería'],linesByHouse=[[],[64,67],[59,55],[62,65],[60,56],[61,57],[63,66]]
const groupsJoined=()=>invites.toString(2).split('1').length-1
const invited=i=>!!(invites&(1<<(i-1)))
function invitee(){let best=Infinity,id=1;for(let i=1;i<=6;i++){if(invited(i))continue;let d=distance(heroPos,actorAt(i));if(d<best){best=d;id=i}}return id}
function pickNeighbor(){let id=invitee();if(focusID!==id){focusID=id;storyHUD()}}
stages.push(
 ['De casa en casa','','Vecinos','Invitar',1],
 ['El encuentro','Volvé al centro de la plaza con las seis cuadrillas.','Plaza','Reunir al pueblo',[0,7.9]],
 ['El largo de la nave','Andá al fondo del terreno, entre los postes. Pulsá y soltá Espacio para mantener el hilo tenso en verde.','Replanteo','Tensar el hilo',[0,-32]],
 ['El piso de madera','Cruzá la entrada por el centro. Alineá el martillo con cada clavo y fijá las cuatro tablas.','Entablonado','Tomar el martillo',[0,-18]],
 ['A plomo','Arrimá el marco a la pared. Compensá su inclinación con A y D hasta fijarlo.','Ventanal','Ajustar el marco',[4.33,-13]],
 ['El umbral','Desde la plaza, levantá las dos hojas. Soltá Espacio en la zona verde.','Puerta','Levantar la puerta',[0,-4.64]],
 ['El relevo','Encontrate con Ramón en la plaza para entregar la obra.','Ramón','Entregar la obra',1],
 ['La primera apertura','Ahora sos un vecino de la villa. Entrá por la puerta y recorré la nave hasta el altar.','Presbiterio','Recordar a Brochero',[0,-36]],
 ['Las tres naves','Recorré la iglesia y la plaza. Desde el atrio podés volver a jugar la historia.','Atrio','Repetir historia',[0,-2.6]])
stages[11]=['La última piedra','Reunite con Ramón para ver cómo avanza la obra.','Ramón','Ver el avance',1]
function storyHUD(){
 let task=stages[phase],order=[15,2,3,4,6,7,8,9,10,16,17,18],idx=Math.max(0,order.indexOf(phase))
 idStage.textContent=phase===21?'VILLA CURA BROCHERO   ·   LEGADO':phase===20?'VILLA DEL TRÁNSITO   ·   1914':(phase===15?'EL TERRENO':phase>=16?'LA NAVE':'LA OBRA')+'   ·   '+(idx+1)+' / '+order.length
 titleNode.textContent=task[0];taskNode.textContent=localTip(task[1]);$('track').innerHTML=Array.from({length:phase<20?order.length:0},(_,i)=>'<i class="'+(i<idx?'ok':'')+'"></i>').join('')
}
function arrange(){
 for(let i=1;i<=6;i++){let o=actors[i].root;o.visible=phase===13||phase===14||phase===15||phase<20&&i<=3||phase===17&&i===6
 let xs=[[0,0],[.94,5.8],[-7.2,5.25],[9.57,7],[6.4,9.4],[-5.9,10],[11,1]]
 if(phase===13){o.position.set(locals[i][0],0,locals[i][1]);o.rotation.y=Math.atan2(-o.position.x,2-o.position.z)}
 else if(phase===14||phase===15){o.position.set((i-3.5)*1.48,0,4.85);o.rotation.y=0}
 else if(i>3||phase===0||phase===2||phase>=16){o.position.set(xs[i][0],0,xs[i][1]);if(phase===17&&i===6)o.position.set(3.71,0,-14.73);if(phase===18&&i===3)o.position.set(1.38,0,-4.67)}
 }
 if(phase===16)plankCount=0
 if(phase===20||phase===21)openT=1
}
function storyAct(){
 if(mode){hint(mode==='frame'?'A y D para equilibrar.':'Usá Espacio o el botón Fuerza.');return}
 if(!near()){hint('Acercate a '+stages[phase][2]+' · '+Math.ceil(getDist())+' m');return}
 if(phase===13){
  let id=invitee();converse(id);invites|=1<<(id-1);say(...linesByHouse[id]);success()
  hint(families[id]+' se suma   ·   '+skills[id],3.5)
  if(invites===63){let p=actorAt(id).clone();go(14);actorAt(id).copy(p);converse(id);say(...linesByHouse[id],68)}else{pickNeighbor();record()}
  return}
 if(phase===14){arrange();playFilm('plaza');return}
 if(phase===15||phase>=16&&phase<=18){beginWork(({15:'survey',16:'plank',17:'frame',18:'gate'})[phase]);if(phase!==18)clinch=0;progress=0;force=0;lever=phase===16?.125:.23;return}
 if(phase===19){playFilm('legacy');return}
 if(phase===20){playFilm('wings');return}
 if(phase===21){if(time-edgeT<2&&edgeT>0){invites=0;placed=perfect=0;openT=0;launch(1)}else{hint('Pulsá otra vez para volver al inicio.');edgeT=time}}
}
function specialTick(dt,axis){
 if(mode==='survey'){
  force=cl(force+dt*((effortHeld?.65:-.43)+.145*Math.sin(time*3)))
  let c=.54+.135*Math.sin(time*1.5)
  progress=cl(progress+dt*(Math.abs(force-c)<.15?.275:-.045))
  gauge('Tensión del hilo',force,c-.15,c+.15,progress,Math.floor(progress*100)+' %')
  if(progress>=1){knock();playFilm('base')}
 }else if(mode==='plank'){
  if(swing){
   swing=cl(swing+dt*3.53)
   if(swing>=1){swing=0;strikeBoard();return}
  }else lever=cl(lever+dt*axis*.65,.05,.95)
  let c=nailX[plankCount]
  gauge('Martillo',lever,c-nailTol,c+nailTol,plankCount/4,plankCount+' / 4')
 }else if(mode==='frame'){
  impulse+=dt*(axis*2.7-impulse*2.96+(frameActive?Math.sin(2.32*time)*.9:0));lever=cl(lever+impulse*dt)
  if(Math.abs(axis)>.12)frameActive=true
  if(frameActive)frameRisk=cl(frameRisk+dt*(Math.abs(lever-.5)>.425?1.64:-3.7))
  if(frameRisk>=1){startSetback('frame');return}
  if(frameRisk>.24)hint(lever>.5?'¡Se vuelca! Corregí a la izquierda.':'¡Se vuelca! Corregí a la derecha.',.4)
  if(frameActive)progress=cl(progress+dt*(Math.abs(lever-.5)<.128?.39:-.096))
  gauge('A / D · Equilibrar',lever,.372,.628,progress,Math.floor(progress*100)+' %')
  if(progress>=1){knock();go(18,[72])}
 }else if(mode==='gate'){
  if(effortHeld&&time>=edgeT)force=cl(force+.67*dt)
  gauge('Soltá en verde',force,.6,.81,clinch/2,clinch+' / 2')
 }}
function placePlank(){
 if(time>=edgeT&&!swing)swing=.001
}
function strikeBoard(){
 const c=nailX[plankCount]
 edgeT=time+.16;knock()
 if(Math.abs(lever-c)<nailTol){tone(912,.155,.079,0,'triangle',679);burst(V((c-.5)*2.42,.196,-18.92-plankCount*.403));plankCount++;if(plankCount>=4){go(17,[71])}else record()}
 else startSetback('plank')
}
function gateRelease(){
 if(force>=.6&&force<=.81){knock();clinch++;if(clinch>=2){go(19);playFilm('legacy')}else record()}
 else if(force>.01)startSetback('gate',clinch?'La primera hoja sigue firme. Reintentá la segunda.':force<.6?'Faltó fuerza. Soltá dentro de la franja verde.':'Demasiada fuerza. Soltá un poco antes.')
 force=0;edgeT=time+.14
}
function showBuild(level,done=0){
 nail.visible=impact.visible=archSeat.visible=false;memorial.visible=false;hammer.visible=false;sidePanels[0].visible=level>=1&&level<6;sidePanels[1].visible=level>=1&&level<7
 let work=level>=1&&level<3
 for(let m of [site,spade,mortar,barrow,platform,lineA,lineB])m.visible=level>=0&&level<3
 if(level<0||level>=3){waterCord.visible=bucket.visible=false}
 scaff.visible=archGear.visible=work
 old.visible=lostRoof.visible=storm.visible=false
 foundation.visible=level>=0;traces.visible=level===0
 masonry.visible=level>=1;masonry.scale.y=level===1?.425+.575*done:1
 for(let p of sidePanels)p.scale.y=masonry.scale.y;high.visible=level>=2||done>.44;high.scale.y=level===1?cl((done-.44)/.56,.001,1):1
 facade.visible=level>=3
 ceiling.visible=furnish.visible=level>=5
 panes.visible=level>=4;woodfloor.visible=level>=3;doorSet.visible=level>=4
 wings[0].visible=level>=6;wings[1].visible=level>=7
 for(let j=0;j<arch.length;j++){if(level<1)arch[j].visible=false;else if(level>=2)arch[j].visible=true}
 if(level===1)for(let j of stoneBase)arch[j].visible=true
 for(let [i,d]of doors.entries()){d.rotation.y=(i?1:-1)*-openT*1.48;d.position.y=0;d.rotation.x=0}
 hero.root.visible=phase<20;visitor.root.visible=phase>=20
 board.visible=windowPiece.visible=chalk.visible=false
}
function stageView(dt){
 let lev=phase===21?7:phase===20?5:phase>=18?4:phase>=16?3:phase>=13?0:1
 showBuild(lev)
 if(phase===15){chalk.visible=true;cord(chalk,V(0,.35,-6),mode==='survey'?hands():V(0,.37,-33))}
 if(phase===16){woodfloor.scale.z=.426+plankCount*.013;woodfloor.position.z=-6*(1-woodfloor.scale.z);board.visible=true;board.position.set(0,.11,-18.92-plankCount*.403)
 if(mode==='plank'&&!setback){
  hero.root.visible=false
  nail.visible=hammer.visible=impact.visible=true
  const z=board.position.z,hit=Math.abs(lever-nailX[plankCount])<nailTol
  nail.position.set((nailX[plankCount]-.5)*2.42,.17,z)
  impact.position.set((lever-.5)*2.42,.169,z)
  const f=1-swing*swing
  hammer.rotation.x=-f*.82
  hammer.position.set(impact.position.x,.575+f*.376,z-.35*Math.sin(f*.82))
  nailRing.material.color.set(hit?0x79ffbc:0xffd875);chalkRing.material.color.set(hit?0x79ffbc:0xfff7cb)
 }}
 else {woodfloor.scale.z=1;woodfloor.position.z=0}
 if(phase===17){windowPiece.visible=true;windowPiece.rotation.x=mode==='frame'?(lever-.5)*1.08:.28;windowPiece.position.y=1.68+progress*3.2}
 if(phase===18){for(let [i,d]of doors.entries()){let f=cl(clinch-i)+(mode==='gate'&&i===clinch?force:0);d.rotation.x=lerp(-1.12,0,cl(f*1.34));d.rotation.y=0}}
 for(let i=4;i<=6;i++)if(actors[i].root.visible){let a=actors[i];if(distance(a.root.position,heroPos)<4)a.root.rotation.y=Math.atan2(heroPos.x-a.root.position.x,heroPos.z-a.root.position.z);pose(a,time,dt,0)}
 if(mode==='guide'&&!setback&&placed<6){
  const ix=archOrder[placed]
  archSeat.visible=true;archSeat.position.copy(archLoc(ix));archSeat.rotation.copy(arch[ix].rotation)
  archSeat.material.color.set(Math.abs(lever-.5)<.135-placed*.009?0x79ffbc:0xffac39)
  archSeat.material.opacity=.64+.14*Math.sin(time*4)
 }
 displayLooseWork()
 population(time,phase===13?'invite':phase===14?'meeting':phase>=20?'church':'workers')
}
function aimCamera(eye,point){cam.position.copy(eye);cam.lookAt(point);cam.updateMatrixWorld();dome.position.copy(cam.position)}
function openingView(t){
 showBuild(7);for(let d of doors)d.rotation.y=0
 visitor.root.visible=false;hero.root.visible=true
 for(let a of actors.slice(1))a.root.visible=false
 population(t,'empty')
 ring.visible=false;dolly.visible=guiding.visible=pourStream.visible=sling.visible=false;for(let l of extraLines)l.visible=false;aimCamera(V(4.3+Math.sin(t*.14)*.56,1.58,13.8),V(-.25,2.1,9.8))
}
function chime(pitch=329){
 for(let [r,g] of [[.5,.15],[1,.37],[2.01,.16],[2.42,.08],[3.14,.08],[4.9,.041]])tone(pitch*r,4.7,g)
}
const reels={
 intro:[
 [44,'Villa del Tránsito   ·   Córdoba','La iglesia de la plaza','Una sola nave, junto a la Casa de Ejercicios.',[10,5,11],[6,3,8],[0,2,-6]],
 [45,'4 de febrero de 1896','El vendaval','La iglesia queda inutilizada.',[-6,2.4,5],[-4,4,4],[0,3,-9]],
 [46,'31 de diciembre de 1898','La piedra fundamental','Comienza el proyecto de un nuevo templo.',[3,1.15,-1.4],[2,.79,-3.4],[1.96,.49,-6]],
 [47,'1902   ·   Villa del Tránsito','El regreso de Brochero','Los feligreses pidieron su vuelta.',[-3,3.5,12],[-1.6,1.43,12.65],[0,1.21,10]],
 [58,'1902','De casa en casa','Reuní a las familias de la villa.',[1.7,1.76,12.7],[2.6,1.65,12.7],[0,1.35,10]]],
 plaza:[[48,'La plaza','Una obra compartida','Seis cuadrillas se reúnen con herramientas y materiales.',[-8,6,5],[7,4.1,-1],[0,1.15,9]],[69,'El proyecto de Alfonso Pons','Una planta en cruz','Nave central de unos 37,5 × 11 metros. Crucero de 21,5 metros.',[13,27,0],[9,30,-10],[0,.1,-23]]],
 base:[[null,'Los primeros trabajos','De los cimientos al muro','En los años siguientes, la villa vuelve una y otra vez a la obra.',[14,12,-28],[10,8,6],[0,1,-19],6]],
 walls:[[22,'La entrada','Un arco en pie','',[3.2,2.1,3],[1.9,3.5,3],[0,3.1,-6]],[23,'La entrada','Un arco en pie','',[-3,2.6,6],[-2,2.1,5],[0,1.55,3.5]],[49,'Los años de obra','Hasta las bóvedas','Crecen el crucero y la nave central.',[-10,15,6],[-15,18,-27],[0,3,-23]],[70,'El interior','Madera y carpintería','El trabajo continúa dentro de la nave.',[0,2,-7],[0,2.3,-12],[0,2,-26]]],
 legacy:[[73,'Villa del Tránsito','El relevo','',[3.65,2.14,6.1],[3.3,1.87,5.7],[.73,1.23,5.84]],[74,'Villa del Tránsito','El relevo','',[-3,2.2,5.4],[-2,1.6,5.5],[.64,1.36,5.9]],[50,'Al dejar el curato','Los trabajos continúan','Piso, puertas y ventanas ya estaban colocados.',[13,10,6],[8,12,1],[0,3,-11]],[51,'26 de enero de 1914','José Gabriel del Rosario Brochero','1840 — 1914',[5,12,2],[1.7,12,-.85],[0,12.2,-6]],[52,'1 de marzo de 1914','La nave abre sus puertas','Continuás la historia como un vecino de la villa.',[0,3.2,11],[0,1.7,-1],[0,2,-8]]],
 wings:[[null,'28 de enero de 1916','Villa Cura Brochero','Por decreto del gobernador Ramón J. Cárcano, Villa del Tránsito recibe el nombre de su cura.',[18,15,8],[11,11,14],[0,7,-11],7.8],[53,'1934','La nave derecha','La iglesia crece hacia un costado de la plaza.',[11,9,13],[8,7,14],[3,4,-6]],[54,'1992','Las tres naves','El templo de Nuestra Señora del Tránsito.',[-8.5,7.8,14],[-4,5.2,15],[0,4.7,-6]],[null,'Fin del capítulo','El templo de la villa','En memoria de quienes levantaron y cuidaron la iglesia.',[0,1.6,-9],[0,3.9,-19],[0,3.9,-38],6]]
}
function playFilm(name,index=0){clearPassage();
 $('pulse').hidden=true;$('film').classList.remove('dialogue');
 silence();clearInput();mode='';velocity.set(0,0,0);ring.visible=false;dust.visible=false
 film={name,saved:['base','walls','wings'].includes(name)?controlPose():null,index,t:0,last:performance.now()};$('film').hidden=false;document.body.classList.add('watching')
 shotStart();record()
}
function shotStart(){
 $('persona').hidden=true
 let f=film,shot=reels[f.name][f.index];f.t=0;f.duration=shot[7]||lengths[shot[0]]+.39
 $('film').classList.toggle('dialogue',f.name==='plaza'&&[55,65,67].includes(shot[0]));$('year').textContent=shot[1];$('headline').textContent=shot[2];$('brief').textContent=shot[3]
 $('legend').getAnimations().forEach(a=>{a.cancel();a.play()})
 selectRomeShot(f,shot)
 if(shot[0]!=null)say(shot[0]);else silence()
 if(shot[0]===45){nature(56,5,.62,.32,'triangle',26);nature(89,3,.42,2.6,'sawtooth',31)}
 if(shot[0]===51||shot[0]===52||shot[0]===211||shot[0]===212||shot[0]===null&&f.name==='wings')chime(shot[0]===51?246:370)
 if(f.name==='base'||shot[0]===49)for(let k=0;k<12;k++)tone(170, .16,.084,k*.43,'triangle',62)
}
function stepFilm(dt){
 let f=film;f.t+=Math.max(0,dt);if(f.t>=f.duration&&(!sourceAudio||f.t>f.duration+2)){f.index++;if(f.index>=reels[f.name].length){endFilm();return}shotStart()}
 let [id,y,h,b,eye,end,point]=reels[f.name][f.index],u=cl(f.t/f.duration),v=u*u*(3-2*u)
 if(romeShot){moveRome(f.t,v,dt);return}
 let lev=f.name==='storm'?-1:f.name==='returning'?0:f.name==='intro'?f.index<2?-1:0:f.name==='plaza'?0:f.name==='base'?1:f.name==='walls'?(id===70?3:1):f.name==='farewell'?(id===52?5:4):f.name==='legacy'?4:f.index===0?5:f.index===1?6:7
 let growth=id===49?v:0
 showBuild(lev,growth);if(lev===0&&(f.name==='intro'||f.name==='returning')){site.visible=barrow.visible=spade.visible=platform.visible=lineA.visible=lineB.visible=mortar.visible=bucket.visible=waterCord.visible=false}
 if(f.name==='base'){masonry.scale.y=Math.max(.005,v*.425);for(let p of sidePanels)p.scale.y=masonry.scale.y;scaff.visible=archGear.visible=u>.8}
 if(f.name==='storm'||f.name==='intro'&&f.index<2){old.visible=lostRoof.visible=true;let wind=id===45?cl((u-.31)*1.81):0
  lostRoof.position.set(14*wind*wind,3.41+6*Math.sin(wind*pi)-2.6*wind,-13-4*wind);lostRoof.rotation.z=wind*3.2;lostRoof.rotation.y=wind*.49
  storm.visible=id===45;storm.position.set(1.2*(f.t*3%1),-2.8*(f.t*3%1),0)}
 if(id===46){foundation.scale.y=1.6;memorial.visible=true}
 else foundation.scale.y=1
 if([23,92,73,74,43].includes(id)){heroPos.set(-.64,0,5.67);actorAt(1).set(.88,0,5.68);converse(1);hero.root.rotation.y=1.23;actors[1].root.rotation.y=-1.24}if(id===47||id===58&&f.name!=='plaza'){hero.root.rotation.y=.29;heroPos.set(0,0,10)}
 if(id===45){sun.intensity=.48+((u>.35&&u<.39)||(u>.46&&u<.47)?5:0);hemi.intensity=.88;dome.material.color.setHex(0x778592)}
 else if(id===51){sun.intensity=.55;hemi.intensity=.72;dome.material.color.setHex(0x91889b)}
 else daylight()
 if(id===52){openT=v;doors.forEach((o,i)=>o.rotation.y=(i?1:-1)*v*1.48)}
 if(id===53)wings[0].scale.y=Math.max(.01,v)
 if(id===54)wings[1].scale.y=Math.max(.01,v)
 hero.root.visible=[23,43,47,58,73,74,92].includes(id)||f.name==='plaza'
 visitor.root.visible=false
 for(let i=1;i<actors.length;i++){
   let o=actors[i];o.root.visible=([23,43,73,74,92].includes(id)&&i===1)||f.name==='plaza'
   if(f.name==='plaza'){let k={55:2,65:3,67:1}[id];o.who=i===k?phrases[id][0]:-1;o.root.rotation.y=Math.atan2(-o.root.position.x,3.7)}
 }
 for(let o of actors)if(o.root.visible)pose(o,time+f.t,dt,0)
 population(id===48?v:time+f.t,id===48?'arrival':lev===1||id===50?'workers':id===52||f.name==='wings'?'church':f.name==='plaza'?'meeting':'empty')
 if(f.name==='plaza'&&id!==48&&id!==69){
   let ix={58:0,55:2,65:3,67:1,66:6,57:5,56:4}[id]
   for(let i=1;i<=6;i++){let o=actors[i];o.root.visible=true;o.who=(i===ix?phrases[id][0]:-1);o.root.rotation.y=Math.atan2(-o.root.position.x,3.7)}
   if(ix){facePoint(actorAt(ix));hero.root.visible=true}
 }else if(f.name==='plaza'){for(let i=1;i<=6;i++){actors[i].root.visible=true;actors[i].who=i}}
 if(templeShot(id,f,v))return
 let path=V(...eye).lerp(V(...end),u);if(id===45)path.y+=.058*Math.sin(f.t*28)
 aimCamera(path,V(...point))
}
function daylight(){sun.intensity=2.67;hemi.intensity=1.65;dome.material.color.setHex(0xffffff)}
function endFilm(){
 if(region){endIntro();return}if(!film||paused)return
 let {name,saved}=film;film=null;$('film').classList.remove('dialogue');silence();clearInput();daylight();for(let w of wings)w.scale.y=1;foundation.scale.y=1
 dust.visible=true;$('film').hidden=true;document.body.classList.remove('watching')
 closeRome()
 if(screening){finishScreening();return}
 if(name==='plaza'){for(let i=1;i<=6;i++)actors[i].who=i;heroPos.set(0,0,-26.2);hero.root.rotation.y=pi;invites=63}
 if(name==='legacy'){launch(11);return}if(name==='storm'){launch(9,{afterStorm:true});return}if(name==='returning'){launch(10);return}
 let next={intro:13,plaza:15,base:2,walls:16,legacy:20,farewell:20,wings:21}[name]
 if(name==='intro'||name==='farewell'||name==='legacy'){heroPos.set(0,0,10);hero.root.rotation.y=pi}
 if(name==='base'){cartPos.set(7.6,0,5.13);cartYaw=.42;placed=0;liftHeight=.2}
 if(name==='intro')facePoint(target())
 if(saved)restoreControl(saved,true)
 go(next,name==='farewell'?[75]:name==='base'?[3,4,5]:[]);if(!saved)alignView();camFocus.copy(heroPos);record()
 if(name==='intro')hint('Seguí el rombo o acercate a cualquier familia. F orienta la cámara.',6)
 if(name==='farewell'||name==='wings'){chime();visitor.root.position.copy(heroPos)}
 if(name==='base')hint('Volvé por el centro de la nave y buscá el pozo en la plaza.',5)
 if(name==='walls')hint('Cruzá el arco y entrá a la nave.',4)
 if(name==='wings')hint('Historia completa · Exploración libre',6)
}
$('skip').onclick=endFilm
