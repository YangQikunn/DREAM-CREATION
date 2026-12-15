const meterBox=$('pulse')
function readout(head,detail,value,total,warn=false){
 let key=[head,detail,value,total,warn].join('/')
 meterBox.hidden=false;if(meterBox.dataset.last===key)return
 meterBox.dataset.last=key;meterBox.classList.toggle('warn',warn)
 meterBox.children[0].textContent=localTip(head);meterBox.children[2].textContent=localTip(detail)
 meterBox.children[1].innerHTML=Array.from({length:total},(_,j)=>'<i class="'+(j<value?'on':'')+'"></i>').join('')
}
function configureMoment(n,a,r,d){
 let edit=(i,q)=>Object.assign(r.steps[i],q)
 let travel=(i,title,goal,radius,extra={})=>edit(i,{title,goal,radius,travel:true,skill:'',...extra})
 if(n===1){
  edit(1,{silent:true,radius:2.65,goal:'Encendé las tres velas junto al misal.'})
  travel(3,'Que no se apague','Llevá el farol al otro lado del atrio. En las ráfagas, mantené Espacio para cubrirlo.',.52,{silent:true})
  a.taper=group(chapterGroup)
  cone(a.taper,0xe6c895,0,0,0,.016,.019,.41,8)
  oval(a.taper,0xffad38,0,.238,0,.021,.055,.021)
  a.taper.rotation.z=-1.16;a.taper.visible=false
  a.flame=1;a.out=a.shield=false
  a.ember=oval(r.lamp,new T.MeshBasicMaterial({color:0xffed99}),0,0,0,.104,.129,.105)
  a.lampSet=!!d.scene&&d.scene.after==='end'
  a.glow=new T.PointLight(0xffa13b,1.1,2.4);chapterGroup.add(a.glow)
  a.wind=[]
  for(let i=0;i<15;i++)a.wind.push(box(chapterGroup,0xb99049,0,0,0,.14,.014,.069))
  makeLamp(a,r)
 }
 if(n===2){
  a.first=d.first||0;a.courtyard=d.courtyard||null
  let doors=[[-15.04,1],[15.04,1]]
  travel(4,'Dos familias, dos patios','Elegí el patio azul o el rojo. Guiá a los dos vecinos sin dejarlos atrás.',2.12,{silent:true})
  travel(6,'El segundo relevo','Cruzá la plaza con quien falta. Si corrés, mirá el mapa y esperá a tu acompañante.',2.12,{silent:true})
  Object.defineProperty(r.steps[4],'at',{get:()=>doors[(guided&&a.courtyard?a.courtyard:heroPos.x)>0?1:0]})
  Object.defineProperty(r.steps[6],'at',{get:()=>doors[a.first===1?0:1]})
  a.party=a.npcs.slice(3,5)
  for(let [i,o] of a.party.entries()){
   o.root.position.set((d.x??0)+(i?1:-1),0,(d.z??3)+1.45)
   if(a.step===6&&i===a.first)o.root.position.set(i?14:-14,0,1.9)
  }
  a.history=[];a.doorLights=doors.map(([x,z],i)=>{let light=new T.PointLight(0xffbd61,0,4);light.position.set(x*1.09,1.5,z);chapterGroup.add(light);return light})
 }
 if(n===5)edit(3,{radius:3.3})
 if(n===6)edit(3,{radius:3.3})
 if(n===7)edit(2,{radius:3.9})
 if(n===8)edit(2,{radius:3.85})
 if(n===11){
  edit(3,{radius:2.3,title:'El sello de la carta',goal:'Alineá el sello con el lacre rojo usando A y D. Pulsá Espacio cuando coincidan.',skill:'seal',action:'Sellar la carta'})
  a.aim=-.152;a.dip=0;a.dropped=0
  let stamp=a.stamp=group(chapterGroup)
  cone(stamp,0x96633c,0,.032,0,.039,.04,.056,22);cone(stamp,0xd5b965,0,.007,0,.044,.044,.013,22)
  cone(stamp,0x462016,0,.094,0,.026,.015,.12,16);oval(stamp,0x462016,0,.147,0,.046,.043,.046)
  bake(stamp);stamp.visible=false
  let paper=group(chapterGroup,-2.98,.976,-11.67)
  box(paper,0xffe7c3,0,0,0,.47,.022,.31)
  for(let j=0;j<5;j++)box(paper,0x745a49,-.043,.013,-.118+j*.03,.236+Math.cos(j)*.056,.002,.005)
  a.wax=cone(paper,0xae221c,0,.018,.069,.048,.052,.017,20)
  a.halo=torus(paper,0xc59546,0,.031,.069,.059,.003);a.halo.rotation.x=pi/2
  a.shadow=torus(paper,0x65442c,0,.033,.069,.044,.004);a.shadow.rotation.x=pi/2
  a.sealPaper=paper
 }
 if(n===12){
  travel(1,'La voz del agua','Rodeá la fuente por la izquierda. Escuchá las campanas y el agua.',2.05)
  travel(3,'Volver a casa','Acompañado por el hijo del carpintero, caminá hasta la galería.',1.96,{at:[1.88,-9.91]})
 }
 if(d.scene?.after==='end'){a.final=true;a.step=n===11?4:r.steps.length-1}
}
function paintMomentMap(g){
 const dot=(x,z,color,r=.63)=>{g.fillStyle=color;g.beginPath();g.arc(x-heroPos.x,z-heroPos.z,r,0,tau);g.fill()}
 if(chapter===2){
  if(api.step===4){dot(-15,1,'#86cafa',1.26);dot(15,1,'#ff7465',1.26)}
  for(let [i,o] of api.party.entries())if(api.step===4||i!==api.first)dot(o.root.position.x,o.root.position.z,'#acf2d7')
 }
 if(region.trail)region.paint(g,dot)
}
function momentButton(v){
 let a=api
 if(region.trail)return region.button(v)
 if(chapter===1&&a.step===3){effortHeld=v;syncLantern();return true}
 if(a.mode==='seal'){
  if(v&&!a.dip){a.dip=.46;a.dropped=a.aim;a.hit=Math.abs(a.aim)<.032}
  return true
 }
 return false
}
function momentTick(dt,pace){
 let a=api,k=a.step,s=stepNow(),d=distance(heroPos,destination()),near=d<=(s.radius||2)
 a.elapsed+=dt
 if(chapter===9){rainView(dt,false);return}
 if(a.mode==='seal'){sealLetter(dt);return}
 if(chapter===1){
  a.taper.visible=a.mode==='timing'&&(!a.aimJob||!a.aimJob.hits[Math.round(a.aimJob.x)])
  if(a.taper.visible&&!a.aimJob){
   a.taper.position.set(-12.75+.21*a.count,1.26+.41*Math.abs(a.force-.5),-11.77)
   a.glow.position.set(-12.25,1.6,-11.54);a.glow.intensity=.43+.28*a.count
  }
 }
 if(!s.travel)return
 if(chapter===1){
  lanternTick(dt,pace,near);return
 }
 if(chapter===2){
  let trail=a.history
  if(!trail.length||distance(trail[0],heroPos)>.14)trail.unshift(heroPos.clone())
  if(trail.length>170)trail.pop()
  let lag=0,count=0,goal=k===4?Number((guided&&a.courtyard?a.courtyard:heroPos.x)>0):1-a.first
  for(let [i,o] of a.party.entries()){
   if(k===6&&i===a.first){a.doorLights[i].intensity=4;pose(o,time,dt,0);continue}
   let pos=o.root.position,sep=distance(pos,heroPos)
   let target=heroPos.clone()
   for(let h=0;h<trail.length;h++)if(distance(pos,trail[h])<1.45){target=trail[Math.max(0,h-4)].clone();break}
   let shift=(i?.58:-.58)
   if(sep<3.75){target=heroPos.clone().add(vec(hero.root.rotation.y,-1.27)).add(vec(hero.root.rotation.y+pi/2,shift))}
   let gap=distance(pos,target),v=Math.min(2.42-.19*i,gap*3)
   pos.lerp(target,cl(dt*v/Math.max(gap,.001)));o.root.rotation.y+=ang(o.root.rotation.y,Math.atan2(target.x-pos.x,target.z-pos.z))*cl(dt*6)
   pose(o,time+i*.54,dt,v);lag=Math.max(lag,sep);if(sep<3.35)count++
  }
  let total=k===4?2:1
  readout(lag>3.35?'Esperá a que te alcancen':goal?'Patio rojo':'Patio azul',count+' de '+total+' a tu lado',count,total,lag>3.35)
  if(near&&count===total&&(!guided||!passage||passage.idx>=passage.line.length)){if(k===4){a.first=goal;a.doorLights[goal].intensity=4}advance()}return
 }
 if(region.trail)return region.travel(dt,pace)
 if(chapter===12){
  if(k===1&&Math.floor(a.elapsed*3)!==a.drip){a.drip=Math.floor(a.elapsed*3);nature(740+Math.sin(time*24)*140,.19,cl(.27-d*.028,.014,.22),0,'sine',1090)}
  if(k===3&&a.elapsed>=3&&!a.heard){a.heard=true;chime(294)}
  if(near)advance()
 }
}
function sealLetter(dt){
 let a=api
 let eye=V(-2.98,1.87,-11.34),target=V(-2.98,1.012,-11.66)
 a.camera=()=>aimCamera(eye,target)
 if(!a.dip)a.aim=cl(a.aim+dt*(a.axis*.19),-.178,.178)
 else{
  a.dip=Math.max(0,a.dip-dt)
  if(a.dip<=.23&&a.dip+dt>.23)knock()
  if(!a.dip){
   if(a.hit){a.stamp.visible=a.sealPaper.visible=false;advance();return}
   hint('El sello quedó fuera del lacre. Alineá los dos círculos.',1.7)
  }
 }
 a.stamp.visible=true;a.stamp.position.set(-2.98+a.aim,1.166-.158*Math.sin(pi*a.dip/.46),-11.601)
 a.shadow.position.x=a.aim
 readout(Math.abs(a.aim)<.032?'Espacio · Sellar':'A / D · Alinear el sello','Centrado sobre el lacre',Math.round(10*cl(1-Math.abs(a.aim)/.18)),10,Math.abs(a.aim)>=.028)
 pose(hero,time,dt,0,'work',a.dip)
}
// The shelter is a dramatized task, not a reconstruction of a documented individual act.
register(9,(root,a)=>{
 for(let o of [land,town,old,storm])o.visible=true
 let positions=[[-6.9,4.9,.84],[6,4.6,-.91],[-4.65,5,-.48],[5.4,1.5,-.88],[-6,2.6,1],[6.2,.5,-1.04],[-6.9,1.2,.56],[6.8,2.8,-1.42]]
 positions.forEach(([x,z,t],i)=>{let o=a.npc([2,1,3,1,2,3,1,2][i],x,z,t,[0x79554c,0x93774f,0xa55632,0x56736a,0x4f6982,0xbca056,0x93604b,0x9c8259][i]);o.manual=true})
 a.positions=positions
 let frame=group(root)
 for(let x of [-3.65,3.65])for(let z of [-1.16,3.62]){
  box(frame,0x643c24,x,1.92,z,.18,3.84,.18)
  for(let k=0;k<5;k++)torus(frame,0xc8a36e,x,3.48+k*.05,z,.117,.028).rotation.x=pi/2
 }
 bake(frame)
 let cloth=new T.PlaneGeometry(7.24,4.77,28,16)
 let sheet=new T.Mesh(cloth,new T.MeshStandardMaterial({color:0xc3a475,side:T.DoubleSide,roughness:1}))
 sheet.castShadow=sheet.receiveShadow=true;root.add(sheet)
 a.cloth=cloth;a.sides=[-1,1].map(side=>({side,
 rail:box(root,0x855531,side*3.62,1,1.23,.112,.096,4.79),
 ropes:[0,1,2].map(()=>cone(root,0xd8b779,0,0,0,.032,.032,1,7))}))
 a.roll=.36;a.speedRoll=0;a.tied=0;a.finished=0
 a.windTimer=0;a.nextThunder=1.9
 if(a.final)a.roll=0
 return {title:'Un patio para todos',year:'Tras el vendaval · 1896',bounds:[-13,13,-3,15],spawn:[0,6.1],steps:[
 {at:[0,4.75],title:'Un techo para el patio',goal:'A y D enderezan la lona. Mantené Espacio para izarla cuando esté pareja. Cada nudo asegura un tramo.',radius:2.2,skill:'canopy',action:'Tomar las cuerdas',silent:true,
 onStart(){heroPos.set(0,0,6.1);hero.root.rotation.y=pi}}]}
})
function rainView(dt,cinema){
 let a=api;a.windTimer+=dt
 let t=a.windTimer,win=a.final
 let wind=.68*Math.sin(t*1.48)+.3*Math.sin(t*3.17+.7)+.17*Math.cos(t*.72)
 if(!cinema&&a.mode==='canopy'){
  if(!a.trying)wind=0
  a.speedRoll+=dt*(a.axis*1.88+wind*1.26-a.speedRoll*3.15-.46*a.roll)
  a.roll=cl(a.roll+dt*a.speedRoll,-.75,.75)
  let flat=Math.abs(a.roll)<.202
  let power=effortHeld||held.has('Space')
  let base=a.tied/3
  a.progress=cl(a.progress+dt*(flat&&power?.205:power?-.085:-.024),base,1)
  if(a.progress>=(a.tied+1)/3){knock();a.tied++;tone(240+70*a.tied,.44,.22);if(a.tied===3){a.progress=1;advance();return}}
  let msg=flat?(power?'Izando la lona':'Espacio · Izar'):a.roll>0?'A · Bajá la derecha':'D · Bajá la izquierda'
  a.camera=()=>aimCamera(V(1.3+wind*.12,2.54,12.05),V(0,1.92,3.9))
  gauge(msg,.5+a.roll*.5,.399,.601,a.progress,a.tied+' / 3 nudos')
  pose(hero,time,dt,0,'pull',power?.61+.29*Math.sin(time*5):.11)
 }
 if(win){a.finished+=dt;a.roll*=Math.exp(-dt*3)}
 let f=win?1:a.progress,mid=.66+f*2.74,tilt=a.roll*.86
 for(let {side,rail,ropes} of a.sides){
  rail.position.y=mid+side*tilt
  let top=V(3.65*side,3.6,3.62)
  cord(ropes[0],top,V(3.62*side,rail.position.y,3.62))
  cord(ropes[1],top,V(.31*side,1.11,5.78))
  cord(ropes[2],V(3.65*side,3.6,-1.16),V(3.62*side,rail.position.y,-1.16))
 }
 const p=a.cloth.attributes.position
 for(let i=0;i<p.count;i++){
  let x=(i%29)/14-1,z=Math.floor(i/29)/16
  let wobble=(.16*Math.sin(x*5+t*5.6+z*4)+.081*Math.cos(t*9+z*5))*(1-f*.72)
  p.setXYZ(i,3.62*x,mid+x*tilt+(1-x*x)*(wobble-.21+f*.38),-1.16+4.78*z)
 }
 p.needsUpdate=true;a.cloth.computeVertexNormals()
 a.npcs.forEach((o,i)=>{
   let [x,z,r]=a.positions[i],v=cl((a.finished-[.27,0,0,.1,.28,0,0,.34][i])/2.48)
   let dx=[-2.18,.74,-.74,2.18,-2.18,.74,-.74,2.18][i],dz=[2.19,2.19,2.19,.34,.34,.34,.34,2.19][i]
   o.root.position.set(lerp(x,dx,v),0,lerp(z,dz,v))
   o.root.rotation.y=v>0&&v<1?Math.atan2(dx-x,dz-z):v===1?0:r
   pose(o,time+i*.45,dt,v>0&&v<1?2.18:0,i===2&&!win?'pull':'',f)
 })
 storm.position.set(t*4%1,-3.1*(t*4%1),7)
 storm.visible=a.finished<1.95
 sun.intensity=.79+.27*wind+cl(a.finished*.28)*1.42;hemi.intensity=1.21
 dome.material.color.setHex(win?0xb1baba:0x919ba5)
 if(t>a.nextThunder&&!win){nature(71,1.46,.19,0,'triangle',33);a.nextThunder=t+5.4}
}

function workCamera(a){
 if(!a.mode)return
 const cut=(eye,aim)=>aimCamera(V(...eye),V(...aim))
 if(chapter===1&&a.step===1)cut([-12.31,1.68,-11.03],[-12.31,1.26,-11.88])
 if(chapter===3&&a.step===0)cut([3,2.21,12.68],[0,1,10.72])
 if(chapter===5&&a.step===3)cut([-5.8,3.36,heroPos.z+3.7],[-9.31,1,heroPos.z-.72])
 if(chapter===5&&a.step===4)cut([-10.65,3.42,cam.aspect<1?.71:-2.3],[-10.68,1.31,-8.79])
 if(chapter===6&&a.step===3)cut([7.6,1.94,-1.94],[10.75,1,-4.7])
 if(chapter===6&&a.step===4){const v=heroPos.clone();aimCamera(v.clone().add(V(-1.47,4.38,3.25)),v.add(V(0,.71,-.55)))}
 if(chapter===6&&a.step===5)cut([10.65,6.85,-9.8],[10.65,.57,-12.39])
 if(chapter===7&&a.step===2)cut([-13.2,3.05,cam.aspect<1?12.66:11.32],[-13.2,cam.aspect<1?1.15:1.64,6.51])
 if(chapter===7&&a.step===3)cut([-11.63,2.68,11.87],[-9.16,1,6.23])
 if(chapter===7&&a.step===4){
  const u=cl((a.progress-.18)/.77),x=-15.9+u*15.3
  cut([x+2.6,4.36,11.36],[x,1.23,6])
 }
 if(chapter===8&&a.step===3)cut([11.39,5.16,5.74],[9.62,.68,.39])
 if(chapter===8&&a.step===2)cut([8.12,3.01,cam.aspect<1?1.93:.12],[8.4,cam.aspect<1?.79:1.12,-4.32])
 if(chapter===8&&a.step===4){let h=hero.root.rotation.y,dir=vec(h),v=heroPos.clone().addScaledVector(vec(h+pi/2),-1.59)
  aimCamera(v.clone().addScaledVector(dir,-5.82).add(V(0,6.2,0)),v.addScaledVector(dir,1.21).add(V(0,.37,0)))}
}
