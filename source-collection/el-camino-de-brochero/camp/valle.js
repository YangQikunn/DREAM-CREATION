;(function(){
 const voces=[[0,"¿Y si en vez de cruzar las sierras cada vez, hacemos acá una casa de ejercicios?"],[2,"Mi familia se ocupa de la comida, y en la carpintería le guardaron los tirantes."],[1,"Vamos a llevarlos en la carreta hasta la obra."],[3,"Dele la señal a los bueyes, yo voy con usted."],[1,"Gire despacito la viga, que yo la recibo del otro lado."],[0,"Abran el patio que ya vienen los primeros ejercitantes."],[2,"Padre, ¿nos acompaña a invitar a las familias al colegio?"],[0,"Vamos hasta el puesto del otro lado del camino."],[2,"Trajimos unos cuadernos para las chicas, están sobre la mesa."],[3,"Entre los dos podemos levantar ese banco."],[1,"Gírelo de costado para pasar por la galería."],[2,"Dejemos un pasillo libre para que entren las alumnas."],[2,"Cada día hay que ir más lejos a buscar agua, padre."],[0,"Sigamos la acequia hasta la toma del río Panaholma."],[1,"Clave las estacas para marcar la pendiente."],[3,"Ahí se estanca, hay que bajar la canaleta de ese lado."],[1,"Suelte el agua de a poquito, vamos a ver si llega."],[2,"¡Ya corre el agua en la fuente de la plaza!"],[1,"El camino a Soto es angosto para pasar con la carreta."],[0,"Veamos dónde se traban las ruedas al doblar."],[3,"Marque el ancho con las estacas y nosotros despejamos la curva."],[1,"Tiremos todos juntos para correr esa piedra."],[3,"Ayúdeme a guiar el carro, que no se nos salga la rueda."],[0,"¡Miren cómo pasan ahora los carros de los vecinos!"]]
 const slate=0x654528
 function carreta(g){
 const rig=group(g),body=group(rig),wheels=[],legs=[]
 for(let i=-3;i<=3;i++)box(body,i%2?pine:timber,i*.2,.72,0,.19,.13,2.54)
 for(let s of [-1,1]){
  for(let z of [-1.17,0,1.17])box(body,timber,.68*s,1.08,z,.093,.86,.099)
  for(let y of [.85,1.18,1.43])box(body,pine,.68*s,y,0,.069,.136,2.5)
  box(body,timber,.34*s,.71,1.7,.10,.12,2.95)
  let wh=group(rig,.84*s,.67,0)
  for(let i=0;i<7;i++)box(wh,slate,0,0,0,.077,.066,1.2).rotation.x=i*pi/7
  torus(wh,slate,0,0,0,.596,.075).rotation.y=pi/2
  torus(wh,metal,0,0,0,.65,.027).rotation.y=pi/2
  segment(wh,pine,V(-.165,0,0),V(.165,0,0),.114)
  wheels.push(bake(wh))
  let ox=group(body,.6*s,0,2.64),skin=s>0?0xc28c5c:0xd3bc92
  oval(ox,skin,0,1,0,.385,.493,.84)
  oval(ox,skin,0,1.1,.67,.32,.389,.42)
  oval(ox,skin,0,1.14,.98,.237,.347,.316)
  oval(ox,0x674330,0,.963,1.209,.205,.134,.193)
  segment(ox,skin,V(0,1.17,-.8),V(.067,.46,-1),.048,.026)
  for(let k of [-1,1]){
   oval(ox,ink,k*.173,1.18,1.157,.029,.04,.039)
   oval(ox,skin,k*.268,1.24,.905,.151,.064,.07)
   rope(ox,cream,[V(k*.132,1.32,.92),V(k*.34,1.43,.92),V(k*.423,1.572,1.031)],.036)
   for(let q of [-1,1]){
    let limb=group(rig,.6*s+k*.20,.875,2.64+q*.484)
    cone(limb,skin,0,-.36,0,.13,.073,.77,8)
    oval(limb,darkWood,0,-.797,.026,.084,.085,.116)
    legs.push(bake(limb))
   }
  }
 }
 box(body,slate,0,1.399,3.29,2.1,.157,.146)
 for(let i=-2;i<=2;i++)box(body,timber,.225*i,.927,0,.189,.17,2.89)
 bake(body)
 return [rig,(a)=>{for(let m of wheels)m.rotation.x=a/.66;legs.forEach((o,i)=>o.rotation.x=Math.sin(a*4.24+((i%4===0||i%4===3)?0:pi))*.29)}]
}

 function barrio(root,api,ch){
 const flora=group(root), oldChurch=group(root), landmarks=group(root)
 function solid(p,x,z,w,d,h=3,c=0xe6c392){box(p,c,x,h/2,z,w,h,d);box(p,0x9c7554,x,.205,z,w+.033,.41,d+.033);api.block(x,z,w,d,h)}
 function roof(p,x,z,w,d,height=3.4){
 for(let s of [-1,1]){
 let m=box(p,0x9c492e,x,height+.32,z+s*d*.25,w,.15,d*.54);m.rotation.x=s*Math.atan(1.37/d)
 for(let u=-w/2;u<w/2;u+=.31)segment(p,jitter(0xb6623d,.12),V(x+u,height+.79,z),V(x+u,height+.104,z+s*d*.5),.088,.082,6)
 }}
 function vent(p,x,z,y=1.72){
 box(p,slate,x,y,z,1.2,1.64,.13)
 for(let i=-2;i<=2;i++)box(p,metal,x+i*.19,y,z+.102,.043,1.5,.05)
 for(let t of [-.81,.81])box(p,cream,x,y+t,z+.092,1.45,.14,.22)
 }
 // The existing small parish church predates the new complex.
 solid(oldChurch,0,-15.5,6.52,11,4.1)
 roof(oldChurch,0,-15.5,7,11.8,4.1)
 box(oldChurch,slate,0,1.45,-9.9,2.16,2.9,.2)
 for(let j=-4;j<=4;j++)box(oldChurch,timber,j*.218,1.36,-9.75,.205,2.7,.11)
 box(oldChurch,slate,0,4.81,-10,.104,1.8,.137);box(oldChurch,slate,0,5.14,-10,.92,.123,.126)
 for(let s of [-1,1])vent(oldChurch,s*2.16,-9.92)
 bake(oldChurch)
 for(let i=0;i<36;i++){
 let a=i*2.4,r=rnd(29,42),x=Math.sin(a)*r,z=Math.cos(a)*r
 oval(flora,[0x918165,0x80705b,0x746e58][i%3],x*1.48,-3,z*1.48,12,rnd(6,15),13,roughG)
 segment(flora,timber,V(x,0,z),V(x+.16,3,z),.26,.13,8)
 for(let k=0;k<9;k++)oval(flora,[0x6d7235,0x535831,0x778342][k%3],x+rnd(-1.55,1.55),rnd(2.48,4.26),z+rnd(-1.5,1.5),1.32,1.33,1.14,roughG)
 }
 for(let z of [-13,0,12])for(let s of [-1,1]){
 if(z===12&&s===-1&&ch>=7)continue
 let p=group(flora,s*23.3,0,z);p.rotation.y=-s*pi/2
 box(p,0xe7cba5,0,1.54,0,9,3.08,5.5);roof(p,0,0,9.56,6.28,3.05)
 box(p,timber,0,1.3,2.81,1.29,2.61,.16);for(let j of [-1,1])vent(p,2.75*j,2.81)
 }
 for(let i=0;i<3;i++){let x=(i-1)*14;box(flora,0xd7b17b,x,1.51,23,11,3.02,6);roof(flora,x,23,11.83,6.9,3)}
 for(let i=0;i<330;i++){let x=rnd(-20,20),z=rnd(-21,19);if(Math.abs(x)<16&&z<15)continue
 let l=rnd(.11,.43);for(let k=-1;k<=1;k++)segment(flora,0xbbb162,V(x,0,z),V(x+k*l*.5,l,z+.14),.04,.002,3)}
 bake(flora)
 function patio(x,clase){
 let p=group(root)
 solid(p,x,-19,11.8,3.45,3.35)
 roof(p,x,-18.35,12.2,5.18,3.35)
 for(let s of [-1,1]){
 solid(p,x+5.05*s,-13.95,1.65,6.55,3.35)
 roof(p,x+5.05*s,-13.95,2.58,7.11,3.35)
 for(let zz of [-15.93,-13.56,-11.2]){
 box(p,timber,x+3.88*s,1.67,zz,.156,3.34,.156)
 box(p,slate,x+3.88*s,3.08,zz,.36,.37,.35)
 }
 vent(p,x+s*2.7,-17.24)
 }
 box(p,slate,x,1.28,-17.14,1.64,2.56,.24)
 for(let j=-3;j<=3;j++)box(p,pine,x+j*.204,1.244,-16.99,.192,2.48,.116)
 box(p,0xa95f43,x,.026,-13.66,10.78,.046,6.77)
 for(let k=-4;k<=4;k++)box(p,timber,x+k*1.16,3.33,-10.62,.096,.129,.88)
 box(p,timber,x,3.18,-10.9,11.67,.21,.18)
 if(clase){
 box(p,slate,x,1.64,-16.84,3.5,1.82,.11);box(p,0x293d32,x,1.64,-16.75,3.31,1.63,.07)
 for(let k=-4;k<=4;k++){let h=.16+(k+4)*.062
 box(p,0xe6ded2,x+k*.31,1.14+h/2,-16.68,.066,h,.026)}
 }
 return bake(p)
 }
 let casa=patio(-10.65,false),colegio=ch>=6?patio(10.65,true):null
 const prelim=group(root)
 for(let x of [-15.56,-6.02])for(let z of [-16.9,-10.3])box(prelim,slate,x,1.7,z,.16,3.4,.16)
 for(let k=-3;k<=3;k++)box(prelim,timber,-10.65+k*1.51,.094,-10.26,1.41,.19,.31)
 bake(prelim)
 let neighbors=[]
 function vecino(id,x,z,rot=0,c){let o=api.npc(id,x,z,rot,c);neighbors.push(o);return o}
 function step(x,z,title,goal,action,skill=''){return{at:[x,z],title,goal,action,skill,radius:2}}
 const stages=[]
 let elapsed=0,animate=()=>{},spawn=[0,11]
 if(ch===5){
 vecino(2,-4.6,6.9,.74);vecino(1,10,4,-1.65);vecino(3,-6,13,1.5)
 let [cart,cycle]=carreta(root)
 let lumber=group(root,10,0,3)
 for(let j=0;j<11;j++)box(lumber,jitter(pine,.15),0,.124+Math.floor(j/4)*.211,(j%4)*.232-.28,4,.19,.2)
 bake(lumber);api.block(10,3,4,.98,.73)
 let girder=box(root,pine,-10.65,1,-8.66,6.81,.21,.22)
 let workers=[vecino(3,-13.92,-8,pi,0x43554b),vecino(1,-7.4,-8,pi,0x9b6237)]
 workers.forEach(a=>a.manual=true)
 let rows=Array.from({length:11},(_,j)=>{let a=vecino(j%2?1:3,-14+j*.64,-11,0,[0x727a5c,0x965439,0x4c5d64,0xc18f58][j%4]);a.manual=true;return a})
 stages.push(step(-4.6,6.9,'Una casa en el valle','Hablá con la vecina para organizar los primeros aportes.','Convocar'),
 step(10,4,'Los tirantes','Visitá al carpintero y conseguí madera para el techo.','Pedir tirantes'),
 step(-6,13,'El traslado','Pedile al carrero que prepare la yunta.','Acordar viaje'),
 step(-8,12,'Rumbo al patio','Pulsá y aflojá Espacio para mantener el tiro parejo.','Guiar la yunta','tension'),
 step(-10.65,-6.55,'La viga maestra','Compensá con A y D hasta alinear la viga con la entrada.','Girar la viga','balance'),
 step(-10.65,-12.56,'15 de agosto de 1877','Cruzá el umbral y recibí a los primeros ejercitantes.','Abrir la Casa'))
 let arrival=0,haul=workRope(root)
 animate=dt=>{
 let f=api.step>3?1:api.step===3&&api.mode?cl(api.progress):0
 cart.position.set(-10.65,0,12-14.5*f);cart.rotation.y=pi;cycle(f*14.5)
 if(api.step===3&&api.mode){heroPos.set(-8.64,0,12-14.5*f);hero.root.rotation.y=pi;pose(hero,elapsed,dt,api.force>.32&&api.force<.75?1.32:0,'pull',api.force)}
 haul(api.step===3&&!!api.mode,V(-9.86,1.13,cart.position.z-1.38))
 if(api.step===3&&!api.mode)cart.position.z=12
 let done=api.step>=5;cart.visible=api.step<4;arrival=done?cl(arrival+dt*.73):0
 let tilt=api.step===4&&api.mode?(.5-api.force)*.84*(1-cl(api.progress)):0
 girder.visible=api.step>=4;girder.position.set(-10.65,1.15+2.02*arrival,-8.66-2.25*arrival);girder.rotation.z=tilt*.68;girder.rotation.y=tilt*.33
 casa.scale.y=.32+.68*arrival;prelim.visible=!done
 workers.forEach((o,j)=>{let s=j?1:-1;o.root.position.set(-10.65+s*3.22*Math.cos(tilt),0,-8.21-s*3.22*Math.sin(tilt*.33));pose(o,elapsed,dt,0,done?'':api.step<4?'work':'lift',1-arrival)})
 if(done)api.procession=(api.procession||0)+dt
 rows.forEach((a,j)=>{a.root.visible=done;if(!done)return
 let dz=cl((api.procession||0)*1.23+((j/3)|0)*2.46,0,14)
 a.root.position.set(-10.65+(j%3-1)*1.5,0,-5.3-dz*.71);a.root.rotation.y=pi;pose(a,elapsed+j,dt,1)})
 }
 }else{prelim.visible=false}
 function seat(x,z){
  let p=group(root,x,0,z);box(p,pine,0,.491,0,2.14,.098,.45);box(p,timber,0,.775,.177,2.11,.27,.089)
  for(let s of [-1,1]){box(p,slate,s*.85,.431,.18,.082,.853,.088);box(p,timber,s*.85,.246,-.157,.092,.492,.093)}
  return bake(p)
 }
 if(ch>=6){
 for(let x of [8.53,12.77])for(let z of [-15.3,-13.9])seat(x,z)
 let bank=seat(8.53,-12.43)
 if(ch===6){
 sister(vecino(2,6,3.2,-1.1,0x282531));vecino(2,-16.65,10.6,1.3,0x5a8681);let mate=vecino(3,13,-4.8,-1.34);mate.manual=true
 let school=group(root,-5.5,0,3.5)
 box(school,timber,0,.83,0,2.2,.132,1.12)
 for(let s of [-1,1])for(let k of [-1,1])box(school,slate,s*.94,.39,k*.41,.121,.78,.11)
 for(let j=0;j<12;j++){let x=(j%3-1)*.6,y=.93+Math.floor(j/3)*.096
 box(school,[0x574234,0x317067,0x9d6336][j%3],x,y,0,.36,.082,.48);box(school,cream,x,y,.241,.31,.059,.009)}
 bake(school);api.block(-5.5,3.5,2.2,1.12,1.27)
 let girls=Array.from({length:6},(_,j)=>{let a=vecino(2,17-j*.91,-7,pi,j%2?cream:0x789287);a.root.scale.setScalar(.66+.026*(j%3));a.manual=true;return a})
 let timer=0,lateral=-1.06,dist=0
 stages.push(step(6,3.2,'Las educadoras','Encontrá a la maestra frente al colegio.','Conversar'),step(-16.65,10.6,'Invitar a las familias','Visitá a la familia del puesto.','Invitar'),step(-5.5,4.65,'Cuadernos y pizarras','Recogé los útiles que dejaron sobre la mesa.','Juntar útiles'),step(10.65,-4.4,'Dos pares de manos','Soltá la fuerza en verde dos veces para levantar el banco.','Levantar','lift'),step(10.65,-9.32,'Bajo la galería','Con A y D acercá el banco al centro y mantenelo de costado.','Girar el banco','balance'),step(10.65,-11.47,'1 de marzo de 1880','Desplazá el banco con A o D hasta despejar el pasillo por cualquiera de los lados.','Ubicar banco','custom'))
 animate=(dt,x,z,pace)=>{
 let s=api.step,p=api.mode?cl(api.progress):0
 if(s<4)bank.position.set(10.65,s===3?.32*api.force+.27*(api.count||0):0,-5.1)
 else if(s===4){
 let t=hero.root.rotation.y
 bank.position.copy(heroPos).add(V(Math.sin(t)*.57,.55,Math.cos(t)*.57));bank.rotation.y=t+pi*.5*cl(api.force*2)*.86+.22*p
 if(!api.mode)pose(hero,elapsed,dt,pace,'carry')
 }else{
 if(api.final)timer+=dt
 if(api.mode){lateral=cl(lateral+api.axis*dt*1.6,-2.9,2.9);dist=cl(dist+dt*(Math.abs(lateral)>1.89?.91:-.45))
 api.gauge('A / D · Pasillo libre',Math.abs(lateral)/2.9,.65,1,dist,Math.round(dist*100)+' %')}
 bank.position.set(10.65+lateral,.55*(1-dist),-12.43);bank.rotation.y=0
 }
 mate.root.position.copy(bank.position);mate.root.position.y=0;mate.root.position.x+=1.39*Math.cos(bank.rotation.y);mate.root.position.z-=1.39*Math.sin(bank.rotation.y)
 mate.root.rotation.y=bank.rotation.y-pi/2;pose(mate,elapsed,dt,s===4?pace:0,s>=3?'carry':'')
 if(api.final){mate.root.position.set(13.38,0,-10.55);mate.root.rotation.y=-1.02}
 girls.forEach((a,j)=>{let row=j>>1,col=j%2, f=cl((timer-row*.26)*.38)
  a.root.position.set(lerp(13.22+col*.93,10.08+col*1.16,f),0,lerp(-7.5+row*.98,-11.16+row*.98,f))
  a.root.rotation.y=-2.46-f*.65;pose(a,elapsed+j,dt,f>0&&f<1?1.65:0)})
 if(dist>=1&&!film)api.done()
 }
 }}
 let flowView=()=>{}
 if(ch>=7){
 let river=group(root),color=0x5b9da0
 box(river,color,-19,.03,5,2.66,.044,25)
 for(let j=0;j<71;j++)oval(river,jitter(stone,.23),-17.45+rnd(-.32,.22),.073,rnd(-7,17),.28,.22,.31,roughG)
 for(let x=-16.8;x<-1.48;x+=1.7){box(river,stone,x,.49+(1-x)*.028,6,.47,.97+(1-x)*.056,.84);box(river,0xc99f76,x,.98+(1-x)*.056,6,.71,.18,.93)}
 box(river,timber,-16.98,1.56,6,.16,3.12,1.22)
 cone(river,stone,0,.295,6,1.27,1.39,.59,24);torus(river,cream,0,.59,6,1.22,.137).rotation.x=pi/2
 cone(river,slate,0,.914,6,.144,.28,1.23);cone(river,cream,0,1.45,6,.65,.237,.31)
 cone(river,bronze,0,1.68,6,.107,.12,.25)
 bake(river)
 api.block(-9.3,6,15.84,.9,2);api.block(0,6,2.49,2.49,1.7)
 let basin=cone(root,0x5bb9ba,0,.604,6,1.15,1.15,.051,32)
 let pours=group(root,0,0,6)
 for(let j=0;j<7;j++){let t=tau*j/7;rope(pours,0x80cbd0,[V(0,1.74,0),V(Math.cos(t)*.53,1.95,Math.sin(t)*.53),V(Math.cos(t)*.89,.62,Math.sin(t)*.89)],.026)}
 bake(pours)
 let levels=[],spans=[]
 for(let j=0;j<3;j++){let b=group(root,-17+j*5.35,2.17-j*.34,6)
 box(b,0xb4764e,2.675,0,0,5.41,.161,.65)
 for(let k of [-1,1])box(b,0xd59767,2.675,.12,k*.33,5.41,.23,.084)
 bake(b)
 let q=group(b,0,.12,0);box(q,color,2.68,0,0,5.36,.047,.57)
 let leaf=box(q,0xedd56b,0,.045,0,.19,.02,.094)
 spans.push({b,q,leaf})}
 flowView=(dt)=>{
 let s=ch===8?6:api.step
 let progress=api.mode?cl(api.progress):0
 let water=s>4?3:s===4?1+2*progress:s===3?1:0
 spans.forEach(({b,q,leaf},j)=>{b.rotation.z=-.0635+(j===1&&s<=3?.188*(s===3&&api.mode?cl((.5-api.force)*3.125,-.52,1):1)*(1-progress):0);q.scale.x=cl(water-j,.00001,1);leaf.position.x=(elapsed*1.48)%5.32})
 basin.visible=pours.visible=water>=3;pours.scale.y=1+.019*Math.sin(elapsed*3.5)
 }
 if(ch===7){
 spawn=[3.1,10.6];vecino(2,2.31,6,-.74);vecino(1,-16.42,8.44,.6);vecino(3,-8.46,7.76,pi)
 stages.push(step(2.31,6,'La fuente seca','Escuchá lo que falta en la plaza.','Escuchar'),step(-16.52,8.46,'A orillas del Panaholma','Seguí el canal por el costado hasta llegar a la toma.','Examinar toma'),step(-13.27,7.3,'Los Chiflones','Clavá las tres estacas junto al canal.','Marcar pendiente','timing'),step(-9.1,7.41,'El desnivel','Compensá con A y D para hacer descender el tramo central.','Nivelar','balance'),step(-16.44,7.5,'Primera corriente','Pulsá y soltá Espacio para alzar la compuerta sin sacudidas.','Abrir compuerta','tension'),step(1.22,7.82,'Agua en la plaza','Seguí el agua hasta la fuente del pueblo.','Probar la fuente'))
 let liftGate=workRope(root)
 const hatch=group(root,-16.94,2.33,6)
 box(hatch,timber,0,.28,0,.095,.63,.67)
 for(let z of [-.27,.27])box(hatch,0x503d2d,.056,.28,z,.04,.57,.057)
 box(hatch,0x493731,0,.643,0,.14,.084,.783)
 for(let z of [-.416,.416])box(root,timber,-16.94,2.761,6+z,.136,1.53,.155)
 box(root,timber,-16.94,3.5,6,.157,.145,1.034)
 const ringTop=V(-16.94,3.48,6.02),lead=cone(root,0x694623,0,0,0,.027,.027,1,8)
 let pegs=api.stakes=Array.from({length:3},(_,j)=>box(root,timber,-14.55+j*1.35,.834,6.51,.113,2.62,.12))
 animate=()=>{
  const active=api.step===4&&!!api.mode
  hatch.position.y=2.33+.47*(api.step>4?1:active?cl(api.progress*2):0)
  liftGate(active,ringTop);cord(lead,ringTop,hatch.position.clone().add(V(0,.636,0)))
  pegs.forEach((a,j)=>a.visible=api.step>2||api.step===2&&!!api.aimJob)
 }
 }
 }
 if(ch===8){
 spawn=[3,14]
 let [cart,cycle]=carreta(root),t=0,bias=0,vel=0,fall=0
 let lineRock=workRope(root),boulder=oval(root,stone,8.5,.5,-.8,1.33,1.04,1.13,roughG)
 let road=group(root)
 for(let i=0;i<=30;i++){
 let [x,z,a]=track(i*.8)
 box(road,jitter(0xbb9564,.024),x,.017+i*.0003,z,3.82,.024,1.32).rotation.y=a
 for(let s of [-1,1])oval(road,0x95765b,x+Math.cos(a)*s*2,.06,z-Math.sin(a)*s*2,.22,.116,.24,roughG)
 }
 bake(road)
 let stakes=api.stakes=Array.from({length:3},(_,j)=>box(root,timber,7.1+j*1.3,.77,-3.9-j*.42,.1,1.54,.116))
 let crew=[vecino(1,4.1,10,-.45),vecino(3,10.1,-4.1,pi/2),vecino(1,11.26,.32,pi,0x3a534f)]
 crew[2].manual=true
 stages.push(step(4.1,10,'Camino a Soto','Consultá al vecino sobre el paso de carros hacia Soto.','Escuchar'),
 step(6.76,-1.23,'La curva','Explorá a pie el paso entre las piedras.','Medir paso'),
 step(9.63,-4.07,'El ancho de la huella','Fijá las estacas que marcan el borde exterior.','Poner estacas','timing'),
 step(10.32,.64,'Despejar la senda','Tirá y aflojá con Espacio hasta correr el peñasco.','Tirar juntos','tension'),
 step(5.16,11.89,'La primera carreta','A y D corrigen el rumbo. Seguí la curva dentro de la franja verde.','Guiar la carreta','custom'),
 step(17.16,-4.65,'Paso habilitado','Alcanzá al carrero al otro lado de la curva.','Despedir al carro'))
 function track(d){
 if(d<8)return[7,11-d,pi]
 let u=Math.min(pi*.5,(d-8)/5)
 return[7+5*(1-Math.cos(u))+Math.max(0,d-8-pi*2.5),3-5*Math.sin(u),pi-u]
 }
 animate=dt=>{
 let s=api.step
 stakes.forEach((a,j)=>a.visible=s>2||s===2&&!!api.aimJob)
 let pull=s>3?1:s===3&&api.mode?cl(api.progress):0
 boulder.position.set(8.5+pull*2.21,.5,-.8+pull*2.3);boulder.rotation.z=-pull*1.9
 pose(crew[2],elapsed,dt,0,s===3?'pull':'work',api.force)
 lineRock(s===3&&!!api.mode,boulder.position.clone().add(V(0,.47,0)))
 if(s===4&&api.mode){
 let goal=.5+.32*Math.sin(t*.35)
 vel+=dt*(api.axis*.98-vel*4.6)
 bias=cl(bias+vel*dt,-.48,.48)
 api.deviation=.5+bias-goal;let ok=Math.abs(api.deviation)<.177
 fall=cl(fall+dt*(ok?-1:.69))
 if(stride())t=cl(t+dt*(ok?1.76:0),0,19.8)
 api.gauge('A / D · Corregir rumbo',.5+bias,goal-.177,goal+.177,t/19.8,Math.round(t/19.8*100)+' %')
 let [x,z,a]=track(t)
 heroPos.set(x+1.89*Math.cos(a),0,z-1.89*Math.sin(a));hero.root.rotation.y=a
 pose(hero,elapsed,dt,ok&&stride()?1.76:0)
 if(t>=19.8){api.done();return}
 }else if(s===5)t=Math.min(21.5,Math.max(t,19.8)+dt*.63)
 else t=bias=0
 let [x,z,a]=track(t)
 let offset=s===4&&api.mode?-api.deviation*1.86:0
 cart.position.set(x+offset*Math.cos(a),0,z-offset*Math.sin(a));cart.rotation.y=a-offset*.2;cycle(t)
 if(s===5)crew[0].root.position.set(17.24,0,-4.68)
 }
 }
 const titles=['Una casa en el valle','Las hermanas y el colegio','Agua para la villa','El camino de Madre Catalina'],years=['1876–1877','1880','1882','1885–1887']
 stages.forEach((s,i)=>{[s.who,s.voice]=voces[(ch-5)*6+i]})
 if(ch===6){sister(api.npc(2,8.98,-11.22,1.1,0x252330));sister(api.npc(2,12.3,-10.48,-.83,0x252330))}
 return {title:titles[ch-5],year:years[ch-5],spawn,bounds:[-17.85,19.55,-21.4,18.67],steps:stages,speed:1,update(dt,x,z,pace){elapsed+=dt;animate(dt,x,z,pace||0);flowView(dt)}}
 }
 for(let ch=5;ch<=8;ch++)register(ch,(root,api)=>barrio(root,api,ch))
})();
