
// An articulated pack mule. Local +Z is forward, feet track the slope.
function makeAndeanMule(parent,heightAt,quiet=false){
 const root=group(parent),back=group(root),barrel=group(back),head=group(back,0,1.66,.73),face=group(head),tail=group(back,0,1.29,-.75),limbs=[],ears=[],packs=[]
 const coat=0x855231,shadow=0x64402a,mane=0x32271e,white=0xd2b894,leather=0x532e1c,buckle=0xbb8b49,blanket=0x8a3225
 oval(barrel,coat,0,1.08,.01,.31,.353,.785)
 oval(barrel,coat,0,1.084,-.44,.321,.366,.385)
 oval(barrel,coat,0,1.105,.44,.297,.36,.326)
 segment(barrel,coat,V(0,1.15,.4),V(0,1.69,.73),.254,.144,16)
 oval(barrel,coat,0,1.389,.57,.184,.286,.214).rotation.x=.39
 for(let i=0;i<13;i++)oval(barrel,mane,0,1.395+i*.027,.309+i*.022,.035,.092,.042).rotation.x=-.28
 // leather seat and woven saddle pad
 oval(barrel,blanket,0,1.308,-.103,.358,.149,.401)
 oval(barrel,leather,0,1.397,-.11,.284,.135,.345)
 for(let side of [-1,1]){
  oval(barrel,blanket,.29*side,1.201,-.095,.057,.213,.374)
  for(let k=0;k<3;k++)box(barrel,k===1?0x42302b:0xd6ad75,.338*side,1.087+.037*k,-.093,.016,.023,.646)
  let sack=group(back,side*.272,1.115,-.51)
  box(sack,0x9e6a3a,0,0,0,.257,.298,.286)
  box(sack,0xc18a51,0,.107,0,.277,.132,.311)
  for(let d of [-1,1]){box(sack,leather,0,0,d*.091,.282,.351,.027);box(sack,buckle,.146*side,.031,d*.091,.012,.056,.037)}
  packs.push(bake(sack))
  rope(barrel,leather,[V(side*.12,1.36,.301),V(side*.323,1.086,.298),V(side*.21,.801,.294),V(0,.75,.27)],.036)
  oval(face,0x18130d,.13*side,.047,.066,.024,.028,.033)
  oval(face,0xffebe3,.15*side,.054,.081,.005,.006,.006)
  let ear=group(head,side*.074,.101,-.032);ear.rotation.z=-side*.163
  oval(ear,shadow,0,.151,0,.049,.191,.061);oval(ear,0xa4806a,0,.171,.022,.034,.141,.049)
  ears.push(bake(ear))
  oval(face,mane,side*.068,-.193,.299,.018,.02,.019)
  segment(face,leather,V(.126*side,.13,-.008),V(.099*side,-.174,.24),.014)
  torus(face,buckle,.109*side,-.179,.25,.035,.006).rotation.y=pi/2
  rope(barrel,leather,[V(.15*side,1.62,.839),V(.20*side,1.421,.76),V(.155*side,1.60,.319)],.01)
 }
 oval(face,coat,0,.004,.022,.144,.17,.188)
 segment(face,coat,V(0,.055,.064),V(0,-.183,.254),.13,.087)
 oval(face,white,0,-.205,.26,.095,.09,.095)
 oval(face,mane,0,-.245,.28,.089,.009,.07)
 torus(face,leather,0,-.13,.215,.106,.016).rotation.x=.765
 for(let j=-2;j<=2;j++)rope(tail,mane,[V(0,0,0),V(j*.01,-.245,-.138),V(j*.02,-.59,-.081),V(j*.015,-.812,-.126)],.026)
 bake(tail);bake(face);bake(barrel)
 for(let side of [-1,1])for(let fore of [-1,1]){
  let up=group(root),down=group(root),hoof=group(root)
  cone(up,coat,0,.193,0,.088,.135,.415,10)
  oval(up,coat,0,.04,0,.135,.237,.166)
  oval(up,shadow,0,.426,0,.079,.105,.073)
  cone(down,shadow,0,.23,0,.046,.06,.46,9)
  oval(down,mane,0,.436,0,.066,.078,.069)
  cone(hoof,0x2c231f,0,-.047,.024,.064,.089,.097,10)
  cone(hoof,white,0,.041,0,.055,.061,.105,9)
  limbs.push({side,fore,up:bake(up),down:bake(down),hoof:bake(hoof)})
 }
 let cycle=0,last=0
 function step(t,dt,speed){
  const a=root.rotation.y,s=Math.sin(a),c=Math.cos(a)
  const dy=(x,z)=>heightAt(root.position.x+x*c+z*s,root.position.z+z*c-x*s)-root.position.y
  let gait=cl(speed*.75),tilt=Math.atan2(dy(0,-.48)-dy(0,.48),.96)
  cycle+=dt*speed*4.7
  let bounce=gait*.027*Math.sin(cycle*2)+.006*Math.sin(t*2.8)
  back.rotation.x=tilt;back.position.y=bounce
  head.rotation.x=.062*Math.sin(t*1.77)+gait*.107*Math.cos(cycle*2)
  head.rotation.y=.079*Math.sin(t*1.33)*(1-gait)
  tail.rotation.z=.18*Math.sin(t*2.77)+.13*gait*Math.cos(cycle)
  ears.forEach((e,i)=>e.rotation.x=.08+.14*Math.sin(t*1.61+i*3.4))
  for(let {side,fore,up,down,hoof} of limbs){
   const ph=cycle+(side>0?pi:0)+(fore>0?1.52:0),z=fore*.459+gait*.257*Math.cos(ph),x=side*.188, lift=Math.max(0,-Math.sin(ph))*.14*gait
   let hip=V(x,.92,fore*.459).applyAxisAngle(V(1,0,0),tilt);hip.y+=bounce
   let foot=V(x,.105+dy(x,z)+lift,z)
   limb(up,down,hip,foot,V(0,.01,fore),.448,.455)
   hoof.position.copy(foot);hoof.rotation.x=tilt+lift*1.35
  }
  if(!quiet&&Math.floor(cycle/(pi/2))!==last){last=Math.floor(cycle/(pi/2));tone(last%2?118:87,.119,.12,0,'triangle',55)}
  return [bounce,tilt]
 }
 return {root,step,packs}
}
function seatAndeanRider(o,t,bounce,tilt){
 let seat=1.484+bounce+tilt*.13
 o.hips.position.set(0,seat,-.084);o.body.rotation.set(.128+.016*Math.cos(t*3),0,0)
 for(let {s,thigh,shin,shoe} of o.legs){
  let p=V(s*.365,seat-.584,.019)
  limb(thigh,shin,V(s*.145,seat,-.099),p,V(s*.74,0,1),.415,.412)
  shoe.position.copy(p);shoe.rotation.set(0,.12*s,0)
 }
 for(let {s,up,low,hand} of o.arms){
  let p=V(s*.157,seat+.176,.339)
  limb(up,low,V(s*.202,seat+.44,-.04),p,V(s*.363,-.62,-1),.305,.285)
  hand.position.copy(p);hand.rotation.x=-.81
 }
 if(o.robe){
  let arr=o.robe.geometry.attributes.position
  for(let i=0;i<arr.count;i++){
   let x=o.baseVerts[i*3],z=o.baseVerts[i*3+2],k=cl((.98-o.baseVerts[i*3+1])/.84)
   arr.setXYZ(i,x*(1+1.18*k),seat+.028-k*(.158+.272*Math.abs(Math.sin(x*6))),z*1.15-.083+.129*k)
  }
  arr.needsUpdate=true
 }
}
// Dos viajes distintos sobre un perfil de juego común, con hitos en sentido inverso.
function sierra(root,a,convoy){
 const metres=1304
 const {sin,cos,abs,sqrt,min,max,floor,hypot}=Math
 const smooth=t=>{t=cl(t);return t*t*(3-2*t)}
 const belt=(x,r,w)=>smooth((r-abs(x))/w)
 const profile=t=>smooth((t-.11)/.38)-.88*smooth((t-.59)/.3)
 const west=u=>convoy?1-cl(u/L):cl(u/L)
 const zOf=u=>10-u,station=z=>10-z
 let L=metres
 // Elevated grasslands between two steeper, very different approaches.
 function level(u){
  let w=west(u),b=profile(w),ends=smooth(u/43)*smooth((L-u)/48)
  return (b-(convoy?.12:0))*48+.08+ends*(.96*sin(u*.042)+.51*sin(.086*u)+1.27*cos(u*.023)+b*sin(u*.016)*2.6)
 }
 function axis(u){
  return smooth(u/36)*smooth((L-u)/51)*(4.5*sin(u*.087)+7.6*sin(u*.039)+3.8*sin(u*.13+.4)+2.4*sin(.17*u)*profile(west(u)))
 }
 // Integrate once per metre, solve for the projected length. The final sample may be fractional.
 function survey(len,arr){
  L=len;let px=axis(0),py=level(0),d=0,z=0
  for(let i=1;i<=Math.ceil(len);i++){
   let p=min(i,len),x=axis(p),y=level(p)
   d+=sqrt((x-px)**2+(y-py)**2+(p-z)**2);if(arr)arr[i]=d
   z=p;px=x;py=y
  }
  return d
 }
 for(let i=0;i<5;i++){let r=survey(L);L*=metres/r;if(abs(r-metres)<.01)break}
 const table=new Float64Array(Math.ceil(L)+1),actual=survey(L,table)
 function progress(u){
  if(u<=0)return 0;if(u>=L)return 1
  let j=floor(u)
  return lerp(table[j],table[j+1],(u-j)/min(1,L-j))/actual
 }
 const river=(convoy?.81:.19)*L,split=(convoy?.23:.77)*L
 const fork=u=>abs(u-split)<29?cos((u-split)*pi/58)**2:0
 const path=(z,side=0)=>axis(station(z))+(side?12:-3)*fork(station(z))
 const offset=(x,u)=>min(abs(x-path(zOf(u))),abs(x-path(zOf(u),1)))
 const ranches=[.145,.31,.525,.68].map((key,i)=>{
  let u=(convoy?1-key:key)*L
  return {u,x:axis(u)+(i===1?-11:11),y:level(u),i}
 })
 function high(x,z){
  const u=station(z),d=offset(x,u),m=profile(west(u))
  const off=smooth((d-1.1)/6),far=cl((d-7)/28)
  let ridge=far*(6+10*m)*(sin(.029*u+.084*x)+.49*sin(.061*x-.037*u)+.19*cos(.147*x+.085*u))
  let hollow=off*(.8*sin(.38*x+.29*u)+.33*cos(.71*x-.4*u)+.56*sin(.54*u))+sin(.84*x+.43*u)*.032
  let plain=smooth(u/24)*smooth((L-u)/29)
  let h=lerp(level(u)+(ridge+hollow)*plain,level(river)-.25+off*.2,belt(u-river,7,4))
  for(let post of ranches)if(abs(u-post.u)<9)h=lerp(h,post.y,belt(u-post.u,9,3)*belt(x-post.x,8,3)*smooth((d-2)/2))
  return h
 }
 const camp1=(convoy?.32:.31)*L,camp2=(convoy?.69:.68)*L
 let route=[],steps=[]
 function leg(day,p,title,goal,kind,voice){
  let u=L*p
  route.push(steps.length)
  let s={day,u,title,goal,kind,travel:kind!=='bags',radius:kind==='bags'?2.4:3.2,skill:kind==='bags'?'balance':'',action:'Equilibrar',voice:voice?phrases[voice][1]:null}
  Object.defineProperty(s,'at',{get(){
   let z=zOf(u)
   if(kind==='fork'&&heroPos.x>axis(station(heroPos.z))+4*max(.2,fork(station(heroPos.z))))return [path(z,1),z]
   return [path(z),z]
  }})
  steps.push(s)
 }
 if(!convoy){
  leg(1,0,'Las alforjas','Usá A y D para mantener la carga equilibrada.','bags',120)
  leg(1,.145,'Malagueño','Seguí la huella clara. E activa la marcha guiada.','track',121)
  leg(1,.19,'El vado','Entre las banderas, mantené Espacio y corregí con A y D.','river',123)
  leg(1,.31,'San Antonio','Frená junto al fuego para pasar la noche.','camp')
  leg(2,.432,'La cuesta','Al llegar a las piedras sueltas, subí al paso hasta la cruz.','scree',122)
  leg(2,.525,'Pampa de Achala','Con niebla, seguí los montículos de piedra y mirá el mapa.','fog')
  leg(2,.60,'El filo','Mantené Espacio en las ráfagas. Compensá el viento hacia el costado.','wind')
  leg(2,.68,'Las Ensenadas','Soltá el avance junto al segundo fogón.','camp')
  leg(3,.77,'Reconocer el terreno','Probá la cuesta izquierda o la vuelta derecha. Frená y sostené Espacio para marcar el paso.','fork')
  leg(3,.884,'Bajada al valle','Frená en las lajas y bajá por el sendero hasta la cruz.','scree')
  leg(3,1,'Villa del Tránsito','Detenete junto al palenque de la Casa.','finish')
 }else{
  leg(1,.118,'Villa del Tránsito','E activa la marcha guiada. Espacio reúne a los seis vecinos.','track')
  leg(1,.23,'Las dos huellas','Tomá el atajo izquierdo o el rodeo. Esperá a todo el grupo.','fork',128)
  leg(1,.32,'Las Ensenadas','Reuní a los vecinos junto al fuego y frená.','camp')
  leg(2,.406,'La cornisa','Marchá despacio con viento y llamá a quienes se atrasen.','wind')
  leg(2,.445,'Niebla en la pampa','Seguí las pircas para entrar en la niebla sin perder a nadie.','track')
  leg(2,.475,'Pampa de Achala','Frená en la marca y tocá Espacio para reunir al grupo antes de seguir.','fog')
  leg(2,.57,'El alto de la cruz','Moderá el paso en la piedra suelta. Reuní al grupo en la cruz.','scree',129)
  leg(2,.69,'San Antonio','Detenete con todo el grupo al abrigo del fogón.','camp')
  leg(3,.81,'Aguas frías','Buscá el vado entre las banderas. Corregí el rumbo con A y D.','river',123)
  leg(3,.855,'La llanura','Volvé a juntar a los vecinos a la salida de las sierras.','track')
  leg(3,1,'Córdoba','Frená y tocá el cencerro para contar al grupo antes de entrar.','finish')
 }
 const camps=steps.filter(s=>s.kind==='camp')
 const measure=u=>Math.floor(progress(u)*100)+' %'
 const cloud=steps.find(s=>s.kind==='fog').u,windPoint=steps.find(s=>s.kind==='wind').u
 let weather=0,night=0,clock=0,party=[],lastSave=0,slipped=0,lastKind=-1,auto=false,nextUI=-1,edge=0
 const mats=[],tileMap=new Map(),sizes=56
 const prevFog=scene.fog,prevFloor=world.visible
 world.visible=false;scene.fog=new T.FogExp2(0xccc6b3,.013)
 function signal(){for(let i=0;i<3;i++){tone(862,.62,.15,i*.38);tone(1714,.43,.056,i*.38)}}
 const prop=group(root)
 function cross(x,u){
  let z=zOf(u),y=high(x,z)
  box(prop,darkWood,x,y+1.36,z,.14,2.81,.15);box(prop,timber,x,y+2,z,1.46,.16,.14)
  for(let i=0;i<7;i++)oval(prop,stone,x+.33*cos(i),y+.08,z+.33*sin(i),.34,.19,.38,roughG)
 }
 function inn(x,u){
  let z=zOf(u),house=group(prop,x,high(x,z)-.32,z)
  box(house,0xe3c292,0,1.84,0,7.56,3.68,5)
  for(let s of [-1,1]){
   box(house,0xa44c32,0,4,s*1.5,8,.17,3.25).rotation.x=s*.31
   for(let j=-13;j<=13;j++)segment(house,0xb95834,V(j*.295,4.51,0),V(j*.295,3.53,3.08*s),.066,.066,6)
   box(house,darkWood,s*2.36,1.98,2.55,1.19,1.46,.11)
   for(let j=-2;j<=2;j++)box(house,pine,s*2.36+j*.19,1.98,2.65,.051,1.39,.05)
  }
  box(house,darkWood,0,1.47,2.56,1.65,2.94,.13)
  for(let j=-4;j<=4;j++)box(house,timber,j*.17,1.46,2.64,.151,2.88,.055)
  box(house,0xb25e40,0,3,3.28,7.84,.16,1.89).rotation.x=.12
  for(let x of [-3.41,3.41])box(house,timber,x,1.54,3.93,.15,3.1,.17)
  a.block(x,z,7.6,5.3,5)
 }
 for(let x of [-11,0,11]){if(convoy&&x!==0)inn(x,L+11);if(convoy||x!==0)inn(x,-14)}
 // El conjunto de la plaza se ve terminado en la llegada de 1883.
 if(!convoy){
  const base=group(prop,0,level(L)-.02,zOf(L+15))
  const adobe=0xf4d5a2, tile=0xaf4c2a
  box(base,0xcfaa76,0,0,1,48,.09,20)
  function roof(x,z,w,d,h){
   for(let s of [-1,1]){
    box(base,tile,x,h+.33,z+s*d*.25,w,.15,d*.55).rotation.x=s*Math.atan(1.48/d)
    for(let j=-w/2;j<w/2;j+=.28)segment(base,0xbd5a34,V(x+j,h+.818,z),V(x+j,h+.055,z+s*d*.54),.082,.073,6)
   }
  }
  box(base,adobe,0,2.1,0,6.61,4.2,9.5);roof(0,0,7.21,10.26,4.2)
  box(base,darkWood,0,1.51,4.86,2.2,3.02,.28)
  for(let i=-4;i<=4;i++)box(base,timber,i*.22,1.45,5,.21,2.9,.11)
  box(base,darkWood,0,4.97,4.94,.098,1.79,.117);box(base,darkWood,0,5.26,4.94,1.05,.112,.132)
  for(let s of [-1,1]){
   const x=9.18*s
   box(base,adobe,x,1.74,-2.32,11.7,3.48,5.04);roof(x,-2.1,12.32,6.19,3.48)
   for(let j of [-1,1]){
    box(base,adobe,x+4.94*j,1.68,2.55,1.88,3.36,6.15)
    roof(x+4.94*j,2.5,2.3,6.8,3.33)
    box(base,darkWood,x+2.42*j,1.63,.28,1.3,1.75,.16)
    for(let k=-2;k<=2;k++)box(base,pine,x+2.42*j+.21*k,1.63,.42,.05,1.75,.071)
   }
   box(base,darkWood,x,1.35,.28,1.72,2.7,.19)
   box(base,0xb5704a,x,.067,2.9,11.66,.096,5.61)
   for(let k=-3;k<=3;k++)box(base,timber,x+k*1.18,1.65,5.36,.13,3.3,.15)
   box(base,timber,x,3.31,5.36,10.64,.27,.23)
   box(base,tile,x,3.61,4.62,10.8,.141,2.51).rotation.x=.13
   for(let j=0;j<8;j++){
    const g=group(base,s*(16+j%3*1.45),0,1.48*j-7)
    segment(g,0x5a3d26,V(),V(.21,3.1,0),.21,.14,7)
    for(let h=0;h<4;h++)oval(g,h%2?0x536635:0x64753b,cos(h*2),3.26+h*.35,sin(h*2),1.6,1.51,1.66,roughG)
   }
  }
  for(let col of [-1,1])for(let j=0;j<2;j++)inn(9*col,L+25+j*7)
 }


 const skyline=cordobaCathedral(root,0,convoy?zOf(L+30):zOf(-30))
 skyline.position.y=level(convoy?L:0)
 if(!convoy)skyline.rotation.y=pi
 if(convoy)for(let x of [-20,20,-9,9])inn(x,L+21)
 for(let {x,u,y,i} of ranches){
  inn(x,u)
  // Corrales de piedra en las aproximaciones. Sus cotas siguen la ladera.
  for(let j=0;j<31;j++){
   const xx=x+(i===1?1:-1)*(4.87+.08*sin(j*2.6)),z=zOf(u)+.51*j-12
   if(offset(xx,station(z))<3.2)continue
   let yy=high(xx,z)
   for(let k=0;k<3;k++)oval(prop,[0x826752,0x897669,0xa58b6e][(k+j)%3],xx,yy+.23*k,z,.36-.036*k,.20,.42,roughG)
  }
 }
 for(let s of steps){
  let u=s.u,z=zOf(u),x=axis(u)
  if(['scree','track','fog'].includes(s.kind))cross(x+2.1,u)
  if(s.kind==='fork')for(let t of [0,1])cross(path(z,t)+(t?1.89:-1.89),u)
  if(s.kind==='wind')for(let j=-38;j<=5;j+=5){
   let zz=zOf(u+j),xx=axis(u+j)
   for(let i=0;i<4;i++)oval(prop,0x766659,xx-2,high(xx-2,zz)+i*.21,zz,.46-.074*i,.18,.38-i*.045,roughG)
  }
 }
 for(let x of [-1.9,1.9])box(prop,timber,x,level(L)+.72,zOf(L+2.15),.16,1.42,.16)
 box(prop,pine,0,level(L)+1.25,zOf(L+2.15),4.27,.13,.15)
 a.block(0,zOf(L+2.15),4.26,.16,1.4)
 const fires=[]
 for(let c of camps){
  let x=axis(c.u)+2.23,z=zOf(c.u),y=high(x,z)
  const g=group(prop,x,y,z)
  for(let j=0;j<10;j++)oval(g,stone,.57*sin(j*.63),.06,.57*cos(j*.63),.24,.16,.22,roughG)
  for(let j=0;j<4;j++)box(g,darkWood,0,.11+j*.044,0,1,.13,.145).rotation.y=j*1.38
  for(let k of [-1,1]){let xx=x+k*2.8,zz=z-3.7,h=high(xx,zz)
   for(let j=0;j<3;j++)box(prop,j===2?0xb19c76:0x9b7855,xx,h+.19+.28*j,zz,1.6,.27,.63)
   box(prop,darkWood,xx,h+.51,zz,.12,1,.67)}
  let fire=group(root,x,y+.32,z),light=new T.PointLight(0xff8d32,4,8)
  fire.add(light)
  for(let j=0;j<6;j++){
   let col=new T.MeshBasicMaterial({color:j%2?0xffc342:0xf87026});mats.push(col)
   cone(fire,col,.24*sin(j),.22,.24*cos(j),.007,.18,.51+.16*cos(j),6).rotation.z=sin(j)*.29
  }
  fires.push({fire,light,u:c.u})
 }
 let riverY=level(river)-.089
 const water=new T.MeshStandardMaterial({color:0x4c9195,roughness:.23,transparent:true,opacity:.84})
 mats.push(water)
 box(root,water,axis(river),riverY,zOf(river),63,.034,6.9).castShadow=false
 for(let i=0;i<64;i++){
  let x=axis(river)+sin(i*192.4)*18,z=zOf(river)+cos(i*22.6)*3
  if(offset(x,station(z))>2.05)oval(prop,0x626769,x,riverY-.095,z,.29,.37+.1*sin(i),.49,roughG)
  if(i%3===0)box(prop,0xc2e1d5,x,riverY+.024,z+.35,.71,.011,.035)
 }
 for(let i of [-1,1]){
  let x=axis(river)+1.81*i,z=zOf(river)
  box(prop,timber,x,riverY+.85,z,.1,2,.1);box(prop,0xd8572f,x+.25,riverY+1.67,z,.52,.29,.054)
 }
 bake(prop)

 // Sólo se conservan los paños cercanos. La misma semilla reconstruye cada paisaje al regresar.
 function makeTile(k){
  let rndSeed=1+Math.abs(k*69107+4831)%2147483646
  const rand=()=>((rndSeed=rndSeed*16807%2147483647)/2147483647)
  let tile=group(root),field=group(tile),u0=k*sizes,zone=profile(west(u0+28))
  let pos=[],co=[],idx=[],geo=new T.BufferGeometry()
  let grid=[-145,-109,-84,-64,-55,-48,-43,-39,-36,-33,-30,-28,-26,-24,-22,-20]
  for(let i=-19;i<=19;i++)grid.push(i)
  grid=grid.concat(grid.slice(0,16).reverse().map(x=>-x))
  let stride=grid.length,grass=new T.Color(0x90934e).lerp(new T.Color(0xb0955f),zone),shale=new T.Color(0x705e55),road=new T.Color(0xd0ab78),snow=new T.Color(0xe0e4e3)
  for(let i=0;i<=sizes;i++){
   let u=u0+i,z=zOf(u),t=axis(u),mist=convoy?belt(u-cloud,135,99):0
   for(let j=0;j<stride;j++){
    let x=grid[j]+t,d=offset(x,u),y=high(x,z)
    if(abs(grid[j])>56)y+=smooth((abs(grid[j])-56)/66)*(18+zone*20+11*sin(u*.045+x*.04)+6*sin(.255*u+.34*x))
    pos.push(x,y,z)
    const c=grass.clone().lerp(shale,cl((d-4)*.04+.26*sin(1.3*x+u*.41)+.26*cos(u*.61)))
      .lerp(snow,cl((d-1.2)*.64)*mist*.79).lerp(road,cl(2.06-d*1.12+rand()*.34))
    c.multiplyScalar(.83+rand()*.27+.075*sin(.18*u+.28*x))
    co.push(c.r,c.g,c.b)
    let j0=i*stride+j
    if(i&&j)idx.push(j0-stride-1,j0-stride,j0,j0-stride-1,j0,j0-1)
   }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(co,3));geo.setIndex(idx);geo.computeVertexNormals()
  shape(tile,geo,lit,0,0,0).castShadow=false
  function tree(x,y,z,h){
   let trunk=group(field,x,y-.19,z);trunk.scale.setScalar(h)
   segment(trunk,0x553825,V(),V(.19,2.69,0),.19,.085,6)
   for(let j=0;j<6;j++){
    let v=V(1.28*sin(j*2.41),2.1+rand()*1.57,1.19*cos(j*2.41))
    segment(trunk,0x573a26,V(.07,1.3,0),v,.079,.033,5)
    oval(trunk,[0x647137,0x404e2a,0x7e8737][j%3],v.x,v.y,v.z,1.31,1.01,1.22,roughG)
   }
  }
  for(let j=0;j<490;j++){
   let u=u0+rand()*sizes,z=zOf(u),s=j%2?1:-1,x=axis(u)+s*(1.56+rand()**1.85*29),y=high(x,z),d=offset(x,u)
   if(d<1.85||u<6||u>L-9||abs(u-river)<4||camps.some(c=>abs(u-c.u)<6&&d<6)||ranches.some(c=>abs(u-c.u)<8&&abs(x-c.x)<6))continue
   if(j<27&&d>5.5&&rand()>.18+zone*.9)tree(x,y,z,.62+rand()*.89)
   else if(j<87&&d>6.6||j>370){
    let r=j<87?.45+rand()**2*min(4.9,d*.31):.05+rand()*.31
    oval(field,[0x817065,0x8a7870,0x7a7167,0xa6977e][j%4],x,y-.38*r,z,r,r*(.96+rand()*.62),r*1.17,roughG).rotation.set(rand()*.77,rand()*pi,rand()*.61)
   }else{
    let r=.13+.52*rand()
    for(let i=-1;i<=1;i++)segment(field,[0x9b8b44,0x747238,0xbaa361,0xccb875][j%4],V(x,y-.05,z),V(x+i*r*.64,y+r*(1-.34*abs(i)),z+rand()*.24),.059,0,3)
   }
  }
  for(let j=0;j<7;j++){
   let u=u0+j*8,x=path(zOf(u))+(j%2?1:-1)*1.86,z=zOf(u)
   if(abs(u-river)<4||u<6||u>L-8)continue
   for(let i=0;i<3;i++)oval(field,0x8c7a68,x,high(x,z)+i*.14,z,.29-i*.05,.139,.257-i*.02,roughG)
  }
  bake(field);tileMap.set(k,tile)
 }
 let mid=NaN
 function stream(u){
  const cur=floor(u/sizes)
  if(cur===mid)return
  mid=cur
  for(let [k,g]of tileMap)if(abs(k-cur)>3){root.remove(g);g.traverse(o=>o.geometry?.dispose());tileMap.delete(k)}
  for(let k=cur-3;k<=cur+3;k++)if(!tileMap.has(k))makeTile(k)
 }
 const flakes=new T.BufferGeometry(),flake=new Float32Array(540*3)
 for(let i=0;i<flake.length;i++)flake[i]=Math.random()*19-9.5
 flakes.setAttribute('position',new T.BufferAttribute(flake,3))
 const snowMat=new T.PointsMaterial({color:0xffffff,size:.086,transparent:true})
 const storm=new T.Points(flakes,snowMat);root.add(storm);mats.push(snowMat)
 let condor=group(root),wingtip=[]
 oval(condor,0x292427,0,0,0,.17,.12,.55,roughG)
 for(let s of [-1,1]){
  let g=group(condor);wingtip.push(g)
  oval(g,0x302932,.8*s,0,0,.91,.09,.36,roughG)
  oval(g,0xe0d2b4,.79*s,.036,.02,.41,.071,.265,roughG)
  for(let i=0;i<5;i++)oval(g,0x29232c,s*1.39,.012,(i-2)*.093,.45,.045,.072,roughG).rotation.y=-s*(i-2)*.125
  bake(g)
 }
 const amber=new T.Color(0xf7ac78),blue=new T.Color(0x778398),day=new T.Color(0xfffcf2),gray=new T.Color(0xa9b5bf)
 function environment(u,dt){
  stream(u)
  const v=profile(west(u)),t=cl(u/L),dusk=max(belt(u-camp1,64,55),belt(u-camp2,64,55))
  weather=belt(u-cloud,104,64)
  const dark=night*.87
  scene.fog.density=.0125+weather*.051
  scene.fog.color.setHex(0xb5aa96).lerp(gray,weather).lerp(amber,dusk*.45).lerp(blue,dark)
  dome.material.color.copy(day).lerp(amber,dusk*.57).lerp(gray,.86*weather).lerp(blue,night)
  sun.color.setHex(0xffe0ac).lerp(amber,dusk).lerp(gray,weather*.78)
  sun.intensity=(2.27-.9*dusk-1.74*weather)*(1-dark)
  hemi.intensity=(1.58-.34*dusk)*(1-dark)
  sun.target.position.copy(heroPos);sun.position.copy(heroPos).add(V(-17,19-dusk*11,10))
  storm.visible=convoy&&weather>.05
  if(storm.visible){
   storm.position.copy(heroPos);snowMat.opacity=weather
   for(let i=0;i<flake.length;i+=3){
    flake[i]+=dt*3.2;flake[i+1]-=dt*2.19
    if(flake[i]>9.5)flake[i]-=19;if(flake[i+1]<-2)flake[i+1]+=13
   }
   flakes.attributes.position.needsUpdate=true
  }
  condor.visible=v>.3
  condor.position.set(14*sin(clock*.26),heroPos.y+12+sin(clock*.21)*3,heroPos.z-26-13*cos(clock*.26))
  condor.rotation.set(.035,pi/2-clock*.26,-.21)
  wingtip.forEach((o,i)=>o.rotation.z=(i?1:-1)*(.15+.14*sin(2*clock)))
  for(let o of fires){
   o.fire.visible=abs(u-o.u)<92;o.light.intensity=5+sin(clock*12)
   o.fire.scale.y=1+.23*sin(clock*9)+.12*cos(clock*16)
  }
  if(soundDesk&&clock>edge){
   edge=clock+.34
   glide(soundDesk.stream.gain,.165*belt(u-river,26,20),.21)
   glide(soundDesk.wind.gain,.08+.2*v+.33*weather+.32*belt(u-windPoint,58,28),.26)
  }
 }

 const mule=makeAndeanMule(root,high)
 let host
 if(convoy){
  for(let i=0;i<6;i++){
   let o=a.npc(i%2?3:1,0,14,pi,[0x9b4637,0x368277,0xc79b48,0x514143,0xb56e38,0x757c51][i])
   o.manual=true;party.push(o)
  }
 }else{host=a.npc(1,2.18,zOf(L+.92),-.65,0x96632c);host.root.position.y=high(host.root.position.x,host.root.position.z)}
 // Acompañantes anónimos de la comitiva. Sus animales pisan la misma huella que la mula del jugador.
 const riders=convoy?[]:[1,3].map((id,j)=>{
  let rider=a.npc(id,0,0,pi,j?0x4c605a:0x4d4b59)
  rider.manual=true
  const mount=makeAndeanMule(root,high,true)
  return {rider,mount,j}
 })
 function escort(dt,x,z){
  const u=station(z),initial=a.step===0,finish=a.final
  for(let {rider,mount,j} of riders){
   let p=rider.root.position
   let v=initial?1.3+j*2.1:finish?L-6-j*2:u+(j?-8.9:6.9)
   let tz=zOf(v),wide=x>axis(u)+3.6*max(.16,fork(u))
   let tx=initial?(j?-2.75:2.7):path(tz,wide)+(finish?(j?-1.7:1.7):.15)
   let speed=min(4.2,hypot(tx-p.x,tz-p.z)/max(dt,.001))
   let heading=initial?(j?.65:-.65):pi+Math.atan2(tx-path(tz-1.2,wide),1.2)
   mount.root.position.set(tx,high(tx,tz),tz)
   mount.root.rotation.y=heading;p.copy(mount.root.position);rider.root.rotation.y=heading
   pose(rider,clock+.42*j,dt,0)
   seatAndeanRider(rider,clock,...mount.step(clock+j*.39,dt,speed))
  }
 }

 let history=[]
 function companions(dt,x,z){
  if(!convoy)return escort(dt,x,z)
  let init=!history.length
  if(init||hypot(x-history[0][0],z-history[0][1])>.24){history.unshift([x,z]);if(history.length>30)history.pop()}
  let count=0,lag=0
  for(let [i,o] of party.entries()){
   let row=i>>1,side=i%2?1:-1,p=o.root.position,index=6+5*row
   let [gx,gz]=history[min(history.length-1,index)]
   gx+=side*.83;gz+=.33+max(0,index-history.length+1)*.25
   let gather=a.call>0||a.gather
   if(gather){gx=x+side*(1.46+.51*row);gz=z+.81+row*.91}
   if(film){
    let intro=film.after==='play'&&film.seq[0][0]===160
    gx=x+side*(1.72+row*.63+(intro?0:row===1?.52:row===2?-.66:0));gz=z+(intro?-1:1)*(1.41+row*1.24)
   }
   if(init||film&&!film.saved||distance(p,heroPos)>60){p.set(gx,0,gz);o.root.rotation.y=Math.atan2(x-gx,z-gz)}
   let r=hypot(gx-p.x,gz-p.z),v=guided&&a.pilot&&!a.pilot.active?min(r*7.5,rush?10.8:5.6):min(r*3.6,gather?5.85:3.34-i*.095)
   if(r>.115){o.root.rotation.y+=ang(o.root.rotation.y,Math.atan2(gx-p.x,gz-p.z))*cl(dt*7);p.x+=(gx-p.x)/r*v*dt;p.z+=(gz-p.z)/r*v*dt}
   else{v=0;o.root.rotation.y+=ang(o.root.rotation.y,Math.atan2(x-p.x,z-p.z))*cl(dt*5)}
   p.y=high(p.x,p.z);pose(o,clock+i*.5,dt,min(3.45,v))
   const gap=distance(p,heroPos)
   if(gap<6.3)count++
   lag=max(lag,gap)
  }
  a.together=count;a.lag=lag
 }
 function march(on){
  auto=on;a.marching=on
  $('act').textContent=on?'Frenar':'Guiar'
  $('act').classList.toggle('lit',on)
 }
 function nextPoint(u){
  let s=steps[a.step],v=cl(s.u,u-7,u+7),z=zOf(v),second=heroPos.x>axis(u)+3.6*max(.16,fork(u))
  return [path(z,second),z]
 }
 function steer(inp,fast,dt){
  let u=station(heroPos.z),s=steps[a.step],remain=s.u-u
  if(remain< (s.kind==="river"?-3.55:-2.64)&&inp.z<0){inp.z=0;velocity.z=max(0,velocity.z)}
  if(auto&&inp.lengthSq()>.01)march(false)
  if(auto&&remain<approach(s)){
   march(false);velocity.setScalar(0);hint('Tomá las riendas · '+s.title,1.7);return inp
  }
  if(auto){
   let [x,z]=nextPoint(u)
   let aim=V(x-heroPos.x,0,z-heroPos.z).normalize(),angle=Math.atan2(-aim.x,-aim.z)
   yawPitch.a+=ang(yawPitch.a,angle)*cl(dt*3.2)
   return aim.multiplyScalar((convoy?2.74:fast?5.14:3.72)*(a.rate||1))
  }
  if(fast)inp.multiplyScalar(1.14)
  return inp
 }
 function approach(s){return {camp:11,finish:16,river:15,wind:45,fog:38,scree:29,fork:30}[s.kind]||0}
 function guide(){
  if(a.mode||film||paused)return
  if(auto){march(false);velocity.setScalar(0);return}
  let u=station(heroPos.z),s=steps[a.step]
  if(s.u-u<=approach(s)){
   let [x,z]=nextPoint(u);yawPitch.a=Math.atan2(heroPos.x-x,heroPos.z-z);yawPitch.e=.24
   hint('Guiá a mano en este tramo.',1.6);return
  }
  march(true)
 }
 function startLeg(ongoing){
  let s=steps[a.step]
  if(guided)a.call=a.cooldown=0;a.rangHere=false;a.surveyTime=0;a.cameraHeight=1.03;a.gather=false;a.signalled=false;a.rate=1;a.current=0;slipped=0
  if(!ongoing)march(false);night=0;nextUI=-1
  powerLabel(convoy?'Llamar':'Afirmar')
  if(s.kind==='scree'&&a.roadChoice){
   s.title=a.roadChoice==='Rodeo amplio'?'La vuelta hacia el valle':'La bajada angosta'
   titleNode.textContent=s.title
   hint(a.roadChoice==='Rodeo amplio'?'Hay más espacio para pasar con la carga.':'En este descenso hay que ir al paso.',3)
  }
  if(s.kind==='bags'){a.cameraHeight=0;$('act').textContent='Carga';powerLabel('Fuerza')}
  if(!ongoing){const [x,z]=nextPoint(station(heroPos.z));yawPitch.a=Math.atan2(heroPos.x-x,heroPos.z-z);yawPitch.e=.225
  if(s.kind!=='bags'){hero.root.rotation.y=yawPitch.a+pi;cam.position.copy(heroPos).add(vec(yawPitch.a,5.7));cam.position.y+=3.56}}
  idStage.textContent=(convoy?'1876':'1883')+'   ·   JORNADA '+s.day+' / 3'
  night=0;refresh(true)
 }
 function refresh(force=false){
  if(clock<nextUI&&!force)return
  nextUI=clock+.15
  const u=station(heroPos.z),s=steps[a.step],short=Math.max(0,s.u-u)<approach(s)
  $('kmName').textContent=(convoy?'A Córdoba':'Al Tránsito')+'   ·   '+measure(u)
  const groupCount=$('partyCount')
  groupCount.hidden=!convoy
  if(convoy){
   groupCount.textContent='Caravana   '+a.together+' / 6'+(a.call>0?'   ·   Cencerro':a.together<6?'   ·   Rezagados':'   ·   En grupo')
   groupCount.style.color=a.together===6?'#a8e2bc':'#ffbe83'
  }
  $('kmLine').style.width=progress(u)*100+'%'
  if(guided)return
  if(s.kind!=='bags')$('act').textContent=auto?'Frenar':short?'Orientar':'Guiar'
  let goal=s.goal.replace('E activa','Guiar activa').replace('Espacio','Afirmar')
  if(convoy)goal=goal.replace('Afirmar','Llamar')
  if(!touchMode)goal=s.goal
  if(!short&&s.u-u>34&&s.kind!=='bags'&&(auto||s.kind!=='track'))goal=auto?'En marcha. Retomá el control cuando quieras.':touchMode?'Tocá Guiar para seguir la huella o usá la palanca.':'E sigue la huella. Movete para tomar las riendas.'
  if(a.lag>9&&convoy)goal=touchMode?'Frená y tocá Llamar para reagrupar a los vecinos.':'Frená y tocá Espacio para reagrupar a los vecinos.'
  goal=localTip(goal)
  if(taskNode.textContent!==goal)taskNode.textContent=goal
 }
 function update(dt,x,z,pace){
  clock+=dt;let u=station(z),s=steps[a.step]
  if(film&&film.seq?.[film.index]?.[1]==='camp'){
   let t=cl(film.t/film.duration);night=sin(t*pi)
  }
  environment(u,dt);companions(dt,x,z)
  let on=(!film||(!a.final&&a.step>0))&&s.kind!=='bags'
  let mount=1
  if(on&&a.mountTime!=null){a.mountTime+=dt;mount=cl(a.mountTime/.53);mount=mount*mount*(3-2*mount)}
  let mx=on?x*mount:a.final?x+1.7:0,mz=on?lerp(10,z,mount):a.final?z:10
  mule.root.visible=!(film&&convoy&&!on&&!a.final)
  mule.root.position.set(mx,high(mx,mz),mz);mule.root.rotation.y=on?hero.root.rotation.y:a.final?-pi/2:pi
  const [bounce,tilt]=mule.step(clock,dt,on?min(pace,4.35):0)
  mule.packs.forEach((p,i)=>p.position.y=1.115+(i?1:-1)*.12*(s.kind==='bags'?(a.mode?(.5-a.force)*3.1:1):0))
  if(on){
   seatAndeanRider(hero,clock,bounce,tilt)
   if(mount<1){hero.hips.position.y-=.575*(1-mount);hero.hips.position.z-=.29*Math.sin(mount*pi)}
   a.cameraHeight=1.03*mount
  }
  if(film)return
  if(lastKind!==a.step){lastKind=a.step;lastSave=clock}
  if(clock>lastSave+9&&!a.mode){lastSave=clock;record()}
  refresh()
 }
 function button(v){
  if(guided&&a.pilot?.wait){if(v)choosePassage(0);return true}
  if(guided&&steps[a.step].kind==='scree'){effortHeld=v;return true}
  if(a.mode)return true
  if(convoy){
   if(v&&steps[a.step].kind==='fog'&&Math.abs(steps[a.step].u-station(heroPos.z))<=3.15&&!a.rangHere){
    a.rangHere=true;a.cooldown=0
   }
   if(v&&a.cooldown<=0){a.call=3.3;a.cooldown=4.1;signal();a.signalled=true}
  }else effortHeld=v
  return true
 }
 function travel(dt,pace){
  const s=steps[a.step],u=station(heroPos.z),left=s.u-u,x=heroPos.x,kind=s.kind,off=offset(x,u),near=abs(left)<=3.15&&off<3.32
  let firm=!convoy&&(effortHeld||held.has('Space')),hazard=false,rest=kind==='camp'||kind==='finish'
  a.cooldown=max(0,a.cooldown-dt);a.call=max(0,a.call-dt);a.gather=near
  a.rate=(off>2.48?.53:1)*(firm?.71:1)
  a.current=0
  if(convoy&&a.lag>8)a.rate*=.44
  const meter=(head,detail,f,warn=false)=>{readout(head,detail,Math.round(8*cl(f)),8,warn);hazard=true}
  if(kind==='river'&&abs(left)<9){
   const lateral=x-axis(s.u)
   const wrong=abs(lateral)>1.62
   a.current=abs(left)<3.5?(firm?.17:convoy?.58:1.41):0
   meter('Corriente hacia la derecha',touchMode?(convoy?'Corregí con la palanca':'Mantené Afirmar y corregí'):(convoy?'A / D · Corregí el rumbo':'Espacio · Afirmar   A / D · Corregir'),1-abs(lateral)/2,wrong)
   if(left<.03&&!a.passed){
    if(wrong){
     putOnGround(axis(s.u),zOf(s.u-5.2));hint('Buscá el centro de las banderas.',1.9);knock();return
    }
    a.passed=true
   }
   if(left>3)a.passed=false
  }
  if(kind==='wind'&&left<41&&left>0){
   let gust=cos(clock*2.33),push=sin(clock*.72)>.1?1:-1
   a.current=(firm?.27:convoy?1.03:2.25)*push*(.72+.55*gust)
   meter(push>0?'Viento hacia la derecha':'Viento hacia la izquierda',convoy?'Corregí el rumbo sin apurarte':touchMode?'Afirmá el paso y corregí':'Espacio · Afirmar el paso',1-off/3,off>1.9)
   if(off>3.65){putOnGround(axis(u-1.9),zOf(u-1.9));hint('Volvé a la huella, al reparo de las piedras.',2);return}
  }
  if(kind==='scree'&&left<27&&left>0){
   let limit=guided?(a.roadChoice==='Rodeo amplio'?2.88:2.67):(a.roadChoice==='Rodeo amplio'?4.18:3.64)
   slipped=cl(slipped+dt*(pace>limit?1.45:-1.3))
   meter('Piedra suelta',touchMode?'Soltá Correr y seguí al paso':'Soltá Shift y seguí al paso',1-slipped,slipped>.3)
   if(slipped>.97){slipped=0;putOnGround(axis(u-3.6),zOf(u-3.6));knock();hint('La mula resbaló. Bajá el ritmo.',1.8);return}
  }
  if(kind==='fork'&&left<27&&left>0&&off>2.6)meter('Buscá una de las dos sendas','La derecha es más ancha',1-off/6,true)
  if(kind==='finish'&&left<48&&!a.announced){a.announced=true;if(convoy)say(131)}
  if(rest&&near&&pace>.59)meter('Soltá el avance',kind==='camp'?'Frená junto al fuego':'Detenete al llegar',1)
  const ready=!convoy||a.together===6
  if(!hazard){
   if(convoy&&!ready)readout('Caravana   ·   '+a.together+' / 6',a.call>0?'Siguen el cencerro':(touchMode?'Llamar':'Espacio')+' · Reunir al grupo',a.together,6,true)
   else $('pulse').hidden=true
  }
  if(left< -2.45&&(!ready||off>=3.32||rest||kind==='river'&&!a.passed)){
   march(false)
   if(off>=3.32||left< -3.15)hint('Volvé a la marca en la huella.',.6)
   else if(rest&&pace>.59)hint('Frená en la parada.',.6)
  }
  let done=kind==='river'?a.passed&&left< -2.35&&off<3.5:near&&(!rest||pace<.59)
  if(kind==='fog'&&convoy&&near){
   if(!a.rangHere||pace>.62){
    readout('Que nadie quede atrás',pace>.62?'Detenete al reparo de la pirca':touchMode?'Tocá Llamar para dar la señal':'Tocá Espacio para dar la señal',a.together,6,true)
    done=false
   }
  }
  if(kind==='finish'&&convoy&&near&&!a.signalled){readout('Último recuento',touchMode?'Tocá Llamar junto al palenque':'Tocá Espacio junto al palenque',a.together,6,true);done=false}
  if(kind==='fork'&&!convoy){
   const outer=x>axis(u)+4
   if(near){
    const still=pace<.64
    a.surveyTime=cl((a.surveyTime||0)+dt*(still&&firm?(outer?.86:.59):-.56))
    meter(outer?'Rodeo amplio':'Cuesta angosta',!still?'Frená para marcar el paso':(touchMode?'Mantené Afirmar':'Mantené Espacio')+' · Marcar',a.surveyTime,!still)
    if(a.surveyTime<1)done=false
    else{
     a.roadChoice=outer?'Rodeo amplio':'Cuesta angosta'
     const stake=group(root,x+(outer?1:-1)*1.19,0,zOf(s.u))
     stake.position.y=high(stake.position.x,stake.position.z)
     box(stake,timber,0,.71,0,.076,1.42,.076)
     box(stake,0xffbc53,.21,1.31,0,.48,.22,.048)
     knock()
    }
   }else a.surveyTime=0
  }

  if(guided){
   if(a.pilot?.wait)return
   if(kind==='scree'&&left<27&&left>0)meter('Piedra suelta',touchMode?'Mantené Frenar':'Mantené Espacio',1-slipped,slipped>.3)
   if(kind==='fog'&&!convoy&&left<22){let d=x-path(heroPos.z);readout('Entre las pircas',abs(d)<1.6?'Seguí las piedras':d>0?'Corregí hacia la izquierda':'Corregí hacia la derecha',max(0,8-Math.round(2*abs(d))),8,abs(d)>1.6)}
   if(kind==='camp'||(kind==='finish'&&!convoy)||kind==='track'&&convoy&&a.step===9){
    if(!a.pilot?.active||!near||pace>.6)done=false
    else if(convoy?!a.signalled:!firm){done=false;readout(convoy?'Reuní a los vecinos':'Alto en la huella',touchMode?(convoy?'Tocá Llamar':'Mantené Frenar'):(convoy?'Tocá Espacio':'Mantené Espacio'),convoy?a.together:0,6,true)}
   }
   if(kind==='fork'&&convoy&&(!a.signalled||!a.pilot?.active)){done=false;if(near)readout('Reuní al grupo',touchMode?'Tocá Llamar':'Tocá Espacio',a.together,6,true)}
   if(kind==='track'&&convoy&&a.step===9&&!a.pilot?.active)done=false
  }
  if(ready&&done){
   if(kind!=='track')march(false)
   a.passed=false;$('pulse').hidden=true;a.current=0;advance()
  }
 }
 function paint(g,dot){
  let u=station(heroPos.z)
  g.fillStyle='#6397a4';g.fillRect(-35,u-river-3,70,6)
  for(let dir of [0,1]){
   g.lineWidth=2.72;g.strokeStyle='#c0a178';g.beginPath()
   for(let j=-25;j<=25;j++){let z=heroPos.z+j;g.lineTo(path(z,dir)-heroPos.x,j)}
   g.stroke()
  }
  for(let c of camps)dot(axis(c.u)+2.23,zOf(c.u),'#ff9140',1.14)
  for(let o of party)dot(o.root.position.x,o.root.position.z,distance(o.root.position,heroPos)>6.3?'#ff9d65':'#8df6cd',.8)
 }
 function dispose(){
  world.visible=prevFloor;scene.fog=prevFog;dome.material.color.setHex(0xffffff)
  sun.position.set(-17,20,10);sun.target.position.set(0,0,0);sun.color.setHex(0xffe0ac);daylight()
  flakes.dispose();for(let m of mats)m.dispose()
  $('travelStatus').hidden=true;$('partyCount').hidden=true;document.body.classList.remove('crossing')
  $('act').classList.remove('lit');$('roadPause').hidden=true;$('mini').removeAttribute('title')
  a.cameraHeight=0
 }
 a.together=6;a.call=a.cooldown=a.lag=0
 $('travelStatus').hidden=false;$('mini').title='Mapa de la travesía';document.body.classList.add('crossing')
 return {trail:true,route,steps,progress,L,actual,high,axis,station,zOf,path,nextPoint,paint,startLeg,measure,guide,button,steer,travel,update,dispose,camps,river,
  title:convoy?'Juntos a los ejercicios':'El viaje con Juárez Celman',year:convoy?'Junio de 1876':'Febrero de 1883',
  bounds:[-43,43,zOf(L+6),19],spawn:[0,convoy?10:11.79],height:high,speed:1}
}
register(3,(root,a)=>sierra(root,a,false))
register(4,(root,a)=>sierra(root,a,true))
