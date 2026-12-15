// Córdoba • Fachada y cúpula de la Catedral. Reconstrucción estilizada para la campaña.
function cordobaCathedral(parent,x,z){
 const g=group(parent,x,0,z), ivory=0xf7dbab, ochre=0xc39264, brick=0xb36643, shade=0x443632, gold=0xcb954d
 const b=(c,x,y,z,w,h,d)=>box(g,c,x,y,z,w,h,d)
 function cornice(x,y,z,w,d){
  for(let [dh,extra,col] of [[-.17,.16,ochre],[-.045,.30,ivory],[.13,.58,ivory]])b(col,x,y+dh,z,w+extra,.163,d+extra)}
 function pilaster(x,y,z,h,width){
  b(ivory,x,y+h*.5,z,width,h,width*.83)
  for(let t of [.1,.36,h-.52,h-.17])b(ivory,x,y+t,z,width+.22,.18,width+.22)}
 function alcove(x,y,z,r,h){
  b(shade,x,y+h*.5,z,r*2,h,.09)
  cone(g,shade,x,y+h,z,r,r,.09,20).rotation.x=pi/2
  for(let s of [-1,1])b(ivory,x+s*(r+.073),y+h*.5,z+.07,.15,h,.21)
  for(let j=0;j<14;j++){let a=(j+.5)*pi/14;b(ivory,x+Math.cos(a)*(r+.074),y+h+Math.sin(a)*(r+.074),z+.07,.164,(r+.1)*pi/14,.21).rotation.z=a}
 }
 function cupola(x,y,z,r){
  cone(g,ochre,x,y+.48*r,z,r,r,.97*r,16)
  for(let i=0;i<3;i++)cone(g,ivory,x,y+r*(i*.48+.05),z,r*1.09,r*1.09,r*.089,16)
  oval(g,brick,x,y+r,z,r,r*1.25,r)
  for(let i=0;i<12;i++){
   let a=i*tau/12,dx=Math.sin(a),dz=Math.cos(a)
   b(shade,x+r*.988*dx,y+.73*r,z+r*.988*dz,.245*r,.29*r,.08*r).rotation.y=a
   let pt=t=>V(x+r*dx*Math.cos(t),y+r*(1+1.25*Math.sin(t)),z+r*dz*Math.cos(t))
   for(let j=0;j<6;j++)segment(g,ivory,pt(j*pi/12),pt((j+1)*pi/12),.039*r,.039*r,5)
  }
  cone(g,ivory,x,y+2.46*r,z,.16*r,.219*r,.47*r,8)
  cone(g,brick,x,y+2.79*r,z,0,.27*r,.32*r,8)
  b(gold,x,y+3.09*r,z,.05*r,.54*r,.05*r);b(gold,x,y+3.17*r,z,.29*r,.05*r,.05*r)}
 b(ochre,0,3.8,-8,21,7.6,16)
 cornice(0,7.6,-8,21,16)
 cupola(0,7.6,-10.8,4.45)
 for(let s of [-1,1]){
  let x=s*8
  b(ochre,x,6,-1.8,4.45,12,4.7)
  for(let y of [5.4,8.35,12])cornice(x,y,-1.8,4.45,4.7)
  for(let off of [-1.81,1.81])for(let [y,h] of [[0,5.25],[5.55,2.68],[8.5,3.3]])pilaster(x+off,y,.68,h,.36)
  alcove(x,1.9,.6,.59,1.4);alcove(x,6,.6,.58,1.12);alcove(x,8.84,.6,.94,1.65)
  cone(g,gold,x,10,.72,.29,.48,.65,12);oval(g,gold,x,9.66,.72,.13,.19,.13)
  cupola(x,12.15,-1.8,1.62)
  for(let i of [-1,1])cone(g,ivory,x+1.88*i,12.73,.15,0,.23,1.25,7)
 }
 for(let i of [-1,0,1]){
  const x=i*3.4
  alcove(x,0,.06,1.3,3.66)
  for(let j=0;j<10;j++)b(j%2?0x714729:0x694127,x+(j-4.5)*.248,1.82,.14,.241,3.64,.139)
  for(let y of [.41,1.67,3.29])b(shade,x,y,.225,2.49,.094,.06)
  for(let side of [-1,1])torus(g,gold,x+side*.29,1.36,.29,.087,.027)
 }
 for(let i of [-1.5,-.5,.5,1.5])pilaster(i*3.4,0,.61,5.4,.54)
 cornice(0,5.53,.23,11.42,1.17)
 gable(g,0,5.71,.36,11.62,2.55,1.21,ivory)
 for(let s of [-1,1])beam(g,ivory,V(0,8.37,1.03),V(5.97*s,5.66,1.03),.29,.44)
 torus(g,gold,0,6.79,1.01,.49,.081)
 b(shade,0,8.94,.95,.11,1.62,.12);b(shade,0,9.2,.95,.97,.11,.12)
 return bake(g)
}
;(()=>{
const script=[[1,"Padre José Gabriel, lo espero junto a la sacristía."],[1,"¿Me ayuda a encender las velas junto al misal?"],[1,"En aquella mesa quedó un farol de vidrio para el atrio."],[0,"Voy a llevarlo con cuidado, que el viento me apaga la llama."],[2,"Padre, ¿le podemos pedir que nos acompañe hasta la entrada?"],[0,"Vengan conmigo, que hay lugar para todos."],[2,"Padre, desde que llegó el cólera hay dos familias que necesitan compañía."],[0,"Voy a pasar por los dos patios, a ver qué les hace falta."],[0,"Todavía me queda una casa por visitar."],[0,"Busquemos a la hermana de la vecina del patio azul en la plaza."],[2,"Vamos juntos, que mi hermana me espera en el patio azul."],[3,"La familia del patio rojo necesita un relevo y yo puedo quedarme."],[0,"Vení, te acompaño hasta la casa del patio rojo."],[2,"Gracias, padre, esta noche ya nadie va a estar solo."],[2,"José Gabriel, le trajeron noticias de los pueblos de la sierra."],[3,"Desde Soto mandan decir que todavía esperan el ramal."],[1,"En Villa Dolores siguen esperando que los rieles lleguen hasta Soto."],[0,"Anotemos lo que nos cuentan para que se escuche el reclamo."],[0,"Confiemos la carta al correo, aunque el tren se haga esperar."],[2,"Desde la Villa del Tránsito le piden que vuelva a casa."],[2,"¿Se acuerda de mi voz, padre, de cuando yo iba al colegio?"],[0,"Todavía reconozco el agua de la fuente por cómo canta."],[3,"Soy el hijo del carpintero, padre, ¿quiere que lo acompañe?"],[0,"Vamos despacio, que quiero escuchar un rato a la gente de la plaza."],[2,"Aquí estamos, José Gabriel, venga a descansar un rato."],[0,"¿Me alcanzan el rosario y el breviario?"]]
function city(root,api,n){
 const urban=n<3,P=group(root),dark=0x493321,oak=0x94603f,butter=0xffe6b8,terra=0xab5035,brass=0xbe8c42
 const b=(...args)=>box(P,...args)
 const windowAt=(r,x,y,z)=>{
 box(r,0x3c403d,x,y,z,1.25,1.66,.24)
 for(let i=-2;i<=2;i++)box(r,0x211f1e,x+.225*i,y,z+.15,.034,1.68,.055)
 for(let i of [-1,1]){box(r,butter,x,y+.87*i,z,1.57,.17,.49);box(r,0x241e19,x,y+.46*i,z+.15,1.25,.044,.055)}}
 function house(x,z,angle,w,c,paint=dark,h=3.65){
 let r=group(P,x,0,z);r.rotation.y=angle
 box(r,c,0,h/2,-3,w,h,6);box(r,0x926949,0,.28,.03,w,.56,.12)
 for(let k of [-1,1]){
 box(r,terra,0,h+.43,-3+k*1.75,w+.33,.15,3.68).rotation.x=.29*k
 for(let i=-w/2;i<=w/2;i+=.35)segment(r,0xc16e4b,V(i,h+1.02,-3),V(i,h+.01,-3+3.52*k),.069,.068,5)
 windowAt(r,w*.315*k,1.72,.06)
 box(r,butter,k*1.07,1.42,.04,.21,2.84,.28)
 }
 box(r,butter,0,2.86,.13,2.42,.24,.33)
 for(let i=-4;i<=4;i++)box(r,paint,i*.205,1.38,.13,.2,2.75,.22)
 for(let i of [-1,1]){box(r,paint,0,1.4+i*1.06,.28,1.85,.12,.08);torus(r,brass,i*.22,1.23,.29,.093,.022)}
 box(r,butter,0,h-.19,.08,w,.29,.48)}
 for(let s of [-1,1]){
 for(let i=0;i<3;i++)house(s*17.3,-9+i*10,-s*pi/2,9.9,[0xe2b88a,0xf1d8ae,0xdab490][i],i===1?(s<0?0x325877:0x952e2a):dark,urban?4.1+i*.24:3.62)
 house(s*9,16.8,pi,15.4,s>0?0xe3c299:0xe8d1a5)
 house(s*16.44,-15,0,11.45,0xdbbc99)
 }
 if(urban){
 cordobaCathedral(P,0,-13)
 api.block(0,-17,20.4,9.6,14)
 for(let i=0;i<4;i++)b(0xbfa781,0,.028,-11.8+i*.45,13.5,.05,.43)
 for(let x of [-7,7])for(let z of [-7,6]){let s=Math.sign(x)
 b(0xc09c77,x,.125,z,2,.25,2);cone(P,0x745035,x,1.1,z,.13,.21,2.12)
 for(let j=0;j<9;j++){let a=j*2.39;oval(P,j%2?0x576538:0x7c853e,x+Math.sin(a)*.84,2.55+j*.11,z+Math.cos(a)*.84,.93,.91,.84,roughG)}
 for(let j=0;j<19;j++){let a=j*2.4;oval(P,0xf1a233,x+Math.sin(a)*1.49,2.56+(j%4)*.22,z+Math.cos(a)*1.49,.074,.081,.07,roughG)}
 api.block(x,z,1.97,1.97,3.8)
 }
 for(let i=-9;i<=9;i++)for(let k=0;k<33;k++){b([0xb19376,0xbfa284,0xa58b74,0xb99f87][(i+33+k)%4],i*.75+(k%2)*.36,.003,-11+k*.8,.74,.012,.785)}
 }else{
 // Open corridor, writing table and bedroom, with a central patio.
 b(0xe1c498,0,1.88,-14,21.86,3.76,.44)
 b(0x956345,0,.28,-13.73,21.86,.56,.18)
 for(let i=-18;i<=18;i++)b(i%2?0xa45e44:0xb1694d,i*.587,.017,-11.48,.574,.034,4.83)
 for(let s of [-1,1]){
 for(let i of [2.4,7.62])windowAt(P,s*i,1.87,-13.71)
 b(0xe2c396,10.78*s,1.84,-11.44,.36,3.68,5.06);api.block(s*10.78,-11.44,.36,5.06,3.7)
 for(let i of [4.7,10.38]){b(dark,s*i,1.61,-9.11,.24,3.22,.24);api.block(s*i,-9.11,.24,.24,3.27)}
 }
 b(terra,0,3.64,-11.5,22.44,.22,6.4).rotation.x=.13
 for(let i=0;i<38;i++)b(dark,i*.58-10.72,3.45,-11.42,.133,.15,6.46).rotation.x=.13
 b(dark,0,3.02,-9.1,21.63,.22,.24)
 b(dark,0,1.55,-13.62,2,3.1,.22);b(oak,0,1.55,-13.47,1.77,2.88,.1)
 b(dark,5.4,.42,-11.54,1.47,.42,2.86)
 b(butter,5.4,.74,-11.54,1.52,.29,2.86);b(0x75564a,5.4,.94,-10.96,1.53,.14,1.71)
 oval(P,0xffffff,5.4,.94,-12.47,.59,.18,.37)
 b(dark,5.4,.95,-13,1.52,1.53,.12);crucifix(P,5.4,2.62,-13.67,.65)
 api.block(5.4,-11.54,1.55,2.9,1.4)
 if(n===12){
 // Background landmarks as seen from the courtyard.
 let church=group(P,0,0,28);church.rotation.y=pi
 box(church,0xe1bb92,0,4,-3,11,8,6)
 for(let i of [-4.9,-2.6,2.6,4.9])box(church,butter,i,4,.05,.55,8,.45)
 box(church,dark,0,1.6,.24,3.4,3.2,.18);cone(church,dark,0,3.2,.24,1.7,1.7,.18,26).rotation.x=pi/2
 portal(church,0,3.2,.36,1.78,butter)
 for(let x of [-1,1])for(let z of [-1,1])box(church,oak,3.19*x,4,z*.63, .13,8,.13)
 for(let y of [2,4,6,8])box(church,oak,0,y,.67,7,.11,.34)
 for(let x of [-14,14])house(x,26,pi,16,0xefcb9d)
 }
 }
 function table(x,z){
 b(oak,x,.84,z,2.56,.125,.91);for(let i of [-1,1])for(let j of [-1,1])b(dark,x+i*1.07,.41,z+j*.36,.096,.82,.096)
 api.block(x,z,2.56,.92,.94)
 }
 let tx=urban?-13:-2.33,tz=urban?-11.88:-11.91
 table(tx,tz)
 function volume(x,y,z){
 b(0x6a281e,x,y,z,.56,.116,.378);b(butter,x,y+.073,z,.546,.073,.36);b(0x772e21,x,y+.11,z,.566,.016,.39)
 b(brass,x,y+.123,z,.14,.018,.03);b(brass,x,y+.121,z,.024,.018,.21)
 }
 volume(tx,1,tz)
 let candles=[]
 for(let s of [-1,0,1]){
 let x=tx+.69+s*.21,z=tz
 cone(P,brass,x,.96,z,.056,.11,.11,12);cone(P,0xffdfa8,x,1.135,z,.044,.046,.29,10)
 let flame=oval(root,0xffc05e,x,1.359,z,.039,.112,.04)
 cone(P,0x422418,x,1.299,z,.004,.006,.042,6)
 candles.push(flame)
 }
 let letter=group(root)
 if(n===11){
 for(let x of [tx-.84,tx-.67])b(0xfff1cf,x,.924,tz,.37,.015,.48).rotation.y=x*.76
 cone(P,ink,tx-.37,.987,tz,.074,.099,.166,10)
 segment(P,0xede6ce,V(tx-.37,1.01,tz),V(tx-.58,1.43,tz),.023,.048,5)
 box(letter,0xffedce,0,0,0,.34,.027,.19);cone(letter,0x8a2416,0,.018,0,.041,.041,.015,13);letter.position.set(tx,.98,tz+.28)
 }
 if(n===1){table(11.9,-10.16);table(-3.93,-11.1)}
 if(n===2){for(let s of [-1,1]){
 for(let i=0;i<5;i++)b(dark,s*(10.7+i),.59,-2.59,.12,1.18,.12)
 b(oak,s*12.7,.86,-2.59,4.45,.13,.12)
 api.block(s*12.7,-2.59,4.4,.21,1.18)
 }}
 if(n===11){b(oak,13.81,.8,10.12,1.58,1.64,1.07);b(dark,13.81,1.65,10.12,1.73,.14,1.2);b(ink,13.81,1.27,9.565,1.12,.12,.1);api.block(13.81,10.12,1.58,1.07,1.74)}
 if(n===12){
 cone(P,0x987653,0,.24,4,1.61,1.76,.48,32);cone(P,0x487579,0,.5,4,1.49,1.48,.07,32)
 cone(P,0xceb28a,0,1.11,4,.14,.42,1.2,14)
 cone(P,0xd2b083,0,1.65,4,.79,.11,.45,20);oval(P,0xd7b788,0,1.99,4,.15,.23,.15)
 for(let i=0;i<6;i++){let a=i*pi/3;let p=(r,y)=>V(Math.sin(a)*r,y,4+Math.cos(a)*r);rope(P,0x7cc1ca,[p(.66,1.83),p(.88,1.71),p(1.12,.51)],.026)}
 api.block(0,4,3.25,3.25,2.1)
 }
 bake(P)
 const lamp=group(root)
 for(let y of [-.16,.16])cone(lamp,brass,0,y,0,.14,.13,.046,8)
 cone(lamp,dark,0,.219,0,.041,.138,.1,8)
 for(let s of [-1,1])for(let u of [-1,1])box(lamp,metal,s*.087,0,u*.073,.016,.33,.016)
 torus(lamp,brass,0,.304,0,.064,.012);bake(lamp)
 lamp.visible=n===1
 const npc=(who,x,z,rot,c)=>api.npc(who,x,z,rot,c),base=({1:0,2:6,11:14,12:20})[n]
 function step(i,x,z,title,goal,action,skill=''){
 const [who,voice]=script[base+i];return {at:[x,z],title,goal,action,skill,who,voice}}
 let clock=0,walkers=[],steps=[],spawn=[0,11],title,year
 function walkWith(a,start,end){
 let p=a.root.position.clone()
 a.manual=true;walkers.push({a,start,end,p})
 }
if(n===1){
 title='La primera misa';year='1866–1867';spawn=[-3,9]
 npc(1,-11.14,-9.41,.49,0x66533e)
 const family=npc(2,1.13,9.78,pi,0x638585)
 walkWith(family,5,6);walkWith(npc(3,2.21,9.84,pi,0xa6754f),5,6)
 for(let i=0;i<6;i++)npc(i%2?2:3,[7.9,4.84,6,2.5,2.7,-3.45][i],i%2?-6.7:-11.36,i%2?pi+.12*i:-.46,[0x814839,0x948670,0x574945,0x4a7376,0x915339,0x825542][i])
 steps=[
 step(0,-11.14,-9.41,'El sacristán','Seguí la campana hacia el costado izquierdo de la Catedral. F orienta la cámara.','Saludar'),
 step(1,-13,-10.64,'Tres velas','Encendé las velas junto al misal.','Encender','timing'),
 step(2,11.9,-8.91,'El farol','Buscá el farol de vidrio del otro lado del atrio.','Tomar el farol'),
 step(3,-3.93,-10.12,'Que no se apague','Caminá hasta la mesa. Con A y D mantené el farol derecho al apoyarlo.','Apoyar','balance'),
 step(4,1.13,9.78,'La familia de la plaza','Acercate a la mujer del vestido verde y su familia.','Escuchar'),
 step(5,0,-10.62,'La primera misa','Guiá a la familia hasta la puerta central del atrio.','Entrar juntos')]
 }
 if(n===2){
 title='Las puertas abiertas';year='1867–1868';spawn=[0,-8.4]
 npc(2,4.85,9.78,pi,0x638585)
 npc(2,-15.47,1,1.5,0xb4875e);npc(1,15.47,1,-1.5,0x73563f)
 walkWith(npc(2,-3.94,5.44,pi,0x86443a),4,5)
 walkWith(npc(3,4.3,-7.63,0,0xc99f76),6,7)
 const blue=[-15.47,1],rojo=[15.47,1]
 let first=heroPos.x>0?rojo:blue
 try{let saved=localStorage.getItem('brochero.cordoba.patio.v1');if(saved)first=saved==='rojo'?rojo:blue}catch{}
 let a=step(1,0,0,'Dos pedidos','Elegí la casa azul al oeste o la roja al este. La guía señala la más cercana.','Visitar')
 let b2=step(2,0,0,'La segunda puerta','Cruzá la plaza y escuchá a la otra familia.','Visitar')
 Object.defineProperty(a,'at',{get:()=>heroPos.x>0?rojo:blue,enumerable:true})
 a.onStart=()=>{first=a.at;try{localStorage.setItem('brochero.cordoba.patio.v1',first===rojo?'rojo':'azul')}catch{}}
 Object.defineProperty(b2,'at',{get:()=>first===blue?rojo:blue,enumerable:true})
 steps=[step(0,1.13,9.78,'Una plaza en silencio','Buscá a la familia que conociste en el atrio.','Escuchar'),a,b2,
 step(3,-3.94,5.44,'Una hermana','Buscá a la hermana junto a los naranjos de la plaza.','Pedir compañía'),
 step(4,...blue,'El patio azul','Volvé con ella a la casa de la puerta azul.','Acompañar'),
 step(5,4.3,-7.63,'El relevo','Buscá a un joven dispuesto a quedarse esta noche.','Organizar el relevo'),
 step(6,...rojo,'El patio rojo','Rodeá el cerco y acompañá al joven al patio rojo.','Presentarlo'),
 step(7,1.13,9.78,'La ronda termina','Volvé con la vecina y confirmá que ambas casas tienen compañía.','Despedirse')]
 }
 if(n===11){
 title='Las cartas que siguieron viajando';year='1908–1912';spawn=[-2,-6.1]
 npc(2,-4.04,-10.5,.26,0x506464);npc(3,-14.5,1,pi/2,0x804c42);npc(1,14.52,1,-pi/2,0xc48d47)
 steps=[
 step(0,-4.04,-10.5,'Santa Rosa','Acercate a tu hermana en la galería de la casa.','Recibir las noticias'),
 step(1,-14.5,1,'Noticias del norte','Escuchá al mensajero de Soto junto a la puerta azul.','Escuchar'),
 step(2,14.52,1,'El otro extremo','Buscá al hombre que trae noticias de Villa Dolores junto a la puerta roja.','Tomar nota'),
 step(3,-2.33,-10.81,'Una carta en 1910','Volvé a la mesa para dictar el reclamo por el ramal. Marcá cada parte en verde.','Dictar','timing'),
 step(4,13.81,8.95,'El reclamo sigue','Depositá la carta en el correo. El ramal entre Soto y Villa Dolores nunca se construyó.','Enviar la carta'),
 step(5,-4.04,-10.5,'La invitación','Regresá a la galería para recibir las noticias de la villa.','Aceptar el regreso')]
 }
 if(n===12){
 title='Volver a casa';year='1912–1914';spawn=[-.4,10.87]
 npc(2,-3.6,5.51,-.11,0x387273);npc(2,3.52,-10.7,.23,0x815343)
 walkWith(npc(3,6.66,3.64,-pi/2,0xa38652),3,4)
 steps=[
 step(0,-3.6,5.51,'Octubre de 1912','Reconocé la voz de una antigua alumna junto a la fuente. V repite las voces.','Escuchar'),
 step(1,-2.07,3.43,'El agua del valle','Acercate al borde de la fuente y detenete a escuchar.','Recordar'),
 step(2,6.66,3.64,'Una voz familiar','Encontrate con el hijo del carpintero al otro lado de la fuente.','Aceptar su brazo'),
 step(3,2,-5.17,'Sin apuro','Recorré la plaza acompañado hasta la casa.','Descansar'),
 step(4,3.52,-10.7,'La galería','Acercate a la familia que te espera en casa.','Reunirse'),
 step(5,-2.33,-10.78,'Enero de 1914','Junto a la mesa están el rosario y el breviario.','Pedir el breviario')]
 }
 const bookBeads=group(root)
 if(n===12){
 for(let j=0;j<30;j++)oval(bookBeads,0x63382a,tx-.55+Math.cos(j*tau/30)*.15,.936,tz+.19*Math.sin(j*tau/30),.017,.017,.017)
 box(bookBeads,brass,tx-.55,.937,tz+.24,.016,.017,.122);box(bookBeads,brass,tx-.55,.937,tz+.225,.08,.018,.016);bake(bookBeads)}
 let prevStep=-1,lastX=0,lastZ=0,sway=0
 return {title,year,spawn,lamp,candles,letter,bounds:[-16.6,16.6,-12.05,14.4],steps,speed:n===12?.78:1,
 update(dt,x,z,pace){
 clock+=dt
 if(prevStep!==api.step){
 prevStep=api.step
 if(n===1&&api.step===0)chime(330)
 if(n===1&&api.step===5)chime(370)
 if(n===12&&api.step===1)chime(278)
 }
 let ur=heroPos,acc=Math.hypot(ur.x-lastX,ur.z-lastZ)
 lastX=ur.x;lastZ=ur.z
 for(let i=0;i<candles.length;i++){
 let f=candles[i]
 f.visible=n!==1||api.step>1||api.step===1&&api.mode==='timing'&&!!api.aimJob?.hits[i]
 f.scale.y=.096+.027*Math.sin(clock*12+i)
 }
 if(n===1){
 if(api.step===3&&!api.lampSet){
 let p=hero.arms[1].hand.position.clone().applyAxisAngle(yAxis,hero.root.rotation.y).add(heroPos)
 lamp.position.copy(p);lamp.position.y-=.32
 sway=lerp(sway,Math.min(.22,acc/Math.max(dt,.001)*.062),cl(dt*6))
 lamp.rotation.set(0,hero.root.rotation.y,Math.sin(clock*5)*sway)
 }else{lamp.position.set(api.step<3?-11.61:-3.93,1.09,api.step<3?-11.83:-11.1);lamp.rotation.z=0}
 }
 if(n===11){
 letter.visible=api.step<=4
 if(api.step===4){letter.position.copy(hero.arms[1].hand.position).applyAxisAngle(yAxis,hero.root.rotation.y).add(heroPos);letter.rotation.set(1,hero.root.rotation.y,.41)}
 }
 for(let [i,w] of walkers.entries()){
 let obj=w.a.root,loc=obj.position,walk=0
 if(n===2)continue
 if(film&&(n===12||n===1)){if(n!==1||film.seq?.[film.index]?.[0]!==99)pose(w.a,clock,dt,0);continue}
 if(api.step>=w.start){
 let target=api.step<w.end?heroPos:V(steps[w.end-1].at[0]*.874,0,steps[w.end-1].at[1]+1.3)
 let dx=target.x-loc.x,dz=target.z-loc.z,d=Math.hypot(dx,dz)
 let offset=api.step<w.end?1.47+i*.67:.15
 if(d>offset){
 let a=Math.atan2(dx,dz);walk=Math.min(4.4,(d-offset)*2.85)
 obj.rotation.y+=ang(obj.rotation.y,a)*cl(dt*8)
 let v=loc.clone().add(V(dx/d*walk*dt,0,dz/d*walk*dt))
 if(n===12&&Math.abs(v.x)<1.78&&Math.abs(v.z-4)<1.79)v.x=loc.x<0?-1.79:1.79
 loc.copy(v)
 }
 }
 pose(w.a,clock,dt,walk)
 }
 }}
}
for(const n of [1,2,11,12])register(n,(root,api)=>city(root,api,n))
})()
