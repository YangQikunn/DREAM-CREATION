const sidePanels=[group(scene),group(scene)],old=group(scene),lostRoof=group(scene,0,3.4,-13),foundation=group(scene),masonry=group(scene),high=group(scene),woodfloor=group(scene),ceiling=group(scene),furnish=group(scene),wings=[group(scene),group(scene)],panes=group(scene),doorSet=group(scene),doors=[],traces=group(scene),post=group(scene),facade=group(scene)
const lime=0xffe1aa,creamWall=0xe7bd82,clay=0xab5336,slate=0x765339
function crucifix(g,x,y,z,s){box(g,darkWood,x,y,z,s*.12,1.65*s,s*.12);box(g,darkWood,x,y+.29*s,z,s*.93,s*.115,s*.12)}
function gable(g,x,y,z,w,h,d,c){
 let geom=new T.Shape();geom.moveTo(-w/2,0);geom.lineTo(0,h);geom.lineTo(w/2,0);geom.closePath()
 shape(g,new T.ExtrudeGeometry(geom,{depth:d,bevelEnabled:false}),c,x,y,z-d/2)}
function tileRoof(g,x,y,z,w,d,h){
 for(let s of [-1,1]){let b=box(g,clay,x+s*w/4,y+h/2,z,Math.hypot(w/2,h)+.24,.17,d);b.rotation.z=-s*Math.atan2(h,w/2)
 for(let j=-d/2;j<=d/2;j+=.45)segment(g,jitter(clay,.13),V(x,y+h+.11,z+j),V(x+s*w/2,y+.105,z+j),.071,.07,6)}}
function portal(g,x,y,z,r,c,rot=0,sy=1){
 let a=group(g,x,y,z);a.rotation.y=rot;a.scale.y=sy
 for(let k=0;k<15;k++){let u=(k+.5)*pi/15;box(a,c,Math.cos(u)*r,Math.sin(u)*r,0,r*.22,.23,.26).rotation.z=u-pi/2}}
for(let s of [-1,1]){
 box(old,creamWall,s*2.18,1.7,-6,2.47,3.4,.5);box(old,creamWall,s*3.2,1.7,-13,.43,3.4,14)
 box(old,darkWood,s*.48,1.26,-6,.96,2.52,.24);box(old,pine,s*.49,1.2,-5.85,.87,2.27,.09)}
box(old,creamWall,0,2.94,-6,2,.92,.5);gable(old,0,3.4,-6,6.9,1.45,.54,creamWall);crucifix(old,0,5.35,-6,1)
tileRoof(lostRoof,0,0,0,7.33,14.8,1.51)
for(let j=0;j<10;j++)box(lostRoof,timber,0,0,-6.75+1.5*j,7.28,.17,.19)
bake(old);bake(lostRoof)
for(let s of [-1,1]){for(let [x,z,w,d] of [[3.61,-6,3.78,.62],[5.5,-17.5,.63,23],[8.1,-29,5.4,.62],[10.75,-33,.62,8],[8.1,-37,5.4,.62],[5.5,-37.75,.62,1.5]]){
 box(foundation,stone,x*s,.14,z,w,.27,d)
 wall(x*s,z,w,d,8.1)}
 for(let [x,z,w,d] of [[8.1,-29,5.4,.58],[10.75,-33,.56,8],[8.1,-37,5.4,.58],[5.5,-37.75,.56,1.5]])box(masonry,creamWall,x*s,4,z,w,8,d)
 for(let j=0;j<5;j++){
  let z=-8.3-j*4.6
  box(sidePanels[s>0?0:1],creamWall,s*5.5,1.7,z,.54,3.4,4.62)
  box(masonry,creamWall,s*5.5,7.31,z,.54,1.38,4.62)
  for(let q of [-1,1])box(masonry,creamWall,s*5.5,5,z+1.54*q,.54,3.38,1.55)
  box(panes,0x637b7a,s*5.5,5,z,.09,3.36,1.65)
  for(let q of [-1,0,1]){box(panes,slate,s*5.5,5,z+q*.74,.18,3.46,.071);box(panes,slate,s*5.5,5+q*1.54,z,.19,.08,1.56)}
  for(let k of [-1,1])portal(masonry,s*5.5+k*.28,6.15,z,.82,lime,pi/2)
  for(let k of [3.36,6.7])box(masonry,lime,s*5.5,k,z,.77,.16,1.87)
 }
 for(let j=0;j<=5;j++){
  let z=-6-j*4.6
  box(masonry,0xdaa367,s*5.49,4,z,.91,8,.55);for(let y of [.44,6.85,7.41])box(masonry,lime,s*5.49,y,z,1.02,.24,.77)

 }
 for(let j=0;j<13;j++){
  box(masonry,0xc39263,s*3.61,.119+j*.245,-6,3.83,.246,.56)
  for(let k=0;k<7;k++)box(masonry,jitter([0xb76443,0xb06c4a,0xa85c44][(k+j)%3],.12),s*(1.99+k*.545),.116+j*.245,-5.715,.523,.228,.055)}
 for(let x of [1.75,2.25])box(masonry,lime,x*s,1.5,-6,.24,3,.89)
 box(masonry,lime,s*1.98,2.87,-6,.98,.25,1.04)
 box(high,creamWall,s*3.86,4.2,-6,3.47,2.1,.59);box(high,creamWall,s*1.9,4.72,-6,.65,1.14,.52)
 box(facade,creamWall,s*3.65,1.61,-5.672,3.84,3.2,.06)
 for(let x of [2.6,4.92]){
  box(high,lime,s*x,4,-5.63,.52,8,.53)
  for(let y of [.46,1.04,7.39,7.75])box(high,0xffe8ba,s*x,y,-5.64,.75,.21,.76)}
 for(let z of [-15,-19,-23,-27,-31,-35]){box(furnish,timber,s*2.87,.46,z,3.24,.135,.49);box(furnish,slate,s*2.87,.76,z+.24,3.21,.45,.091)
 for(let x of [-1,1])box(furnish,slate,s*2.87+x,.22,z,.12,.44,.45)}
 let leaf=group(doorSet,1.66*s,0,-6.14);doors.push(leaf)
 for(let k=0;k<8;k++)box(leaf,jitter(0x734224,.12),-s*(k+.5)*.207,1.51,0,.204,3,.17)
 for(let y of [.25,1.38,2.8])box(leaf,darkWood,-s*.82,y,0,1.65,.16,.24)
 torus(leaf,bronze,-s*1.43,1.29,.163,.09,.02);bake(leaf)
 let wing=wings[s===1?0:1]
 box(wing,creamWall,s*8.1,2.99,-6,5.14,5.98,.6)
 box(wing,creamWall,s*10.51,3,-17.5,.42,6,23);box(wing,clay,s*8,6.24,-17.5,5.72,.22,23.9).rotation.z=-s*.28
 for(let x of [6,10])box(wing,lime,s*x,2.9,-5.77,.39,5.8,.53)
 box(wing,lime,s*8,5.97,-6,5.55,.27,.92);box(wing,slate,s*8,1.55,-5.65,2,3.1,.21);portal(wing,s*8,3.1,-5.5,1.15,lime)
 cone(wing,slate,s*8,3.1,-5.66,1,1,.18,28).rotation.x=pi/2
 for(let j=0;j<7;j++)box(wing,timber,s*8+(j-3)*.268,1.56,-5.49,.25,3.1,.1)
 box(wing,pine,s*8,.032,-17.5,5.11,.062,22.98)
 for(let j=0;j<5;j++){
 let z=-8.3-j*4.6
 for(let q of [-1,1]){
 box(wing,lime,s*5.5,1.7,z+q*1.96,.57,3.4,.69)
 portal(wing,s*5.5+.29*q,1.87,z,1.57,lime,pi/2,.94)
 box(wing,lime,s*5.5,1.88,z+q*1.78,.85,.19,.65)}
 for(let k=-8;k<=8;k++){let dz=k*.19,y=1.86+1.48*Math.sqrt(Math.max(0,1-(dz/1.61)**2));box(wing,creamWall,s*5.5,(3.45+y)*.5,z+dz,.52,3.45-y,.194)}
 box(wing,slate,s*10.19,3.61,z,.23,2.45,1.53)
 for(let k of [-1,1])box(wing,0x92aba2,s*10.06,3.61,z+k*.35,.05,2.15,.59)
 box(wing,lime,s*10.05,2.36,z,.41,.15,1.89)
 }
 bake(sidePanels[s>0?0:1])}
for(let j=0;j<18;j++){
 let a=(j+.5)*pi/18,x=Math.cos(a)*5.5,z=-38-Math.sin(a)*5.5
 box(masonry,creamWall,x,4,z,1.02,8,.53).rotation.y=a-pi/2;wall(x,z,1.06,1,8)
 if(j%3===1){box(masonry,lime,x*.963,4,-38+(z+38)*.963,.43,8,.54)}
}
box(high,creamWall,0,6.63,-6,11.02,2.82,.61)
for(let j=0;j<14;j++){let x=(j-6.5)*.3,y=2.98+Math.sqrt(2.16**2-x*x);box(high,creamWall,x,(y+5.32)/2,-6,.31,5.32-y,.48)}
for(let j=0;j<94;j++){box(woodfloor,jitter(0xb17e50,.12),0,.028,-6.2-j*.4,10.99,.055,.393)}
box(woodfloor,pine,0,.018,-33,21.4,.035,8)
for(let h of [7.47,7.89,8.22])box(high,lime,0,h,-6,11.8,.17,.96)
// Santuario del Tránsito. Dimensiones de planta del Santuario. El alzado es una recreación.
function levantarSantuario(){
 const marfil=0xffedce,revoque=0xe9c994,luz=0xffefc9,cantera=0xbb966a,plomo=0xa4a7a1,azul=0x315774
 // Paño de mampostería con hueco pasante y moldura, construido en el plano XY.
 function arc(g,x,y,z,r,h,depth,stone,top){
  const sh=new T.Shape()
  sh.moveTo(-r,0);for(let i=0;i<=32;i++)sh.lineTo(-r*Math.cos(i*pi/32),h*Math.sin(i*pi/32))
  sh.lineTo(r,top);sh.lineTo(-r,top);sh.closePath()
  shape(g,new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false}),stone,x,y,z-depth*.5)
  for(let i=0;i<32;i++){
   let at=a=>V(x+r*Math.cos(a),y+h*Math.sin(a),z+depth*.51)
   beam(g,luz,at(pi*i/32),at(pi*(i+1)/32),.124,.15)
  }
 }
 function corn(g,x,y,z,w,d){
  for(const [dy,h,delta,c] of [[-.25,.14,0,cantera],[-.144,.11,.1,luz],[.001,.18,.27,marfil],[.14,.09,.43,luz]])
   box(g,c,x,y+dy,z,w+delta,h,d+delta)
 }
 function pilaster(g,x,y,z,w,h,d){
  box(g,marfil,x,y+h/2,z,w,h,d)
  for(const [v,a,t] of [[.09,.18,.21],[.45,.56,.09],[.8,.08,.18],[h-.54,.105,.11],[h-.38,.19,.15],[h-.19,.15,.32]])box(g,luz,x,y+v,z,w+t,a,d+t)
 }
 // Curved metal covering and lower, creamy intrados. A narrow rib is visible between bays.
 function vault(g,w,rise,y,z,len,depth,col,n=48){
  let path=new T.Shape()
  for(let i=0;i<=n;i++){
   const a=pi*i/n;path[i?'lineTo':'moveTo'](w*Math.cos(a),rise*Math.sin(a))
  }
  for(let i=n;i>=0;i--){let a=pi*i/n;path.lineTo((w-depth)*Math.cos(a),(rise-depth)*Math.sin(a))}
  path.closePath()
  shape(g,new T.ExtrudeGeometry(path,{depth:len,bevelEnabled:false}),col,0,y,z-len/2)
 }
 // Cierre macizo del testero delantero sobre el coro.
 let cara=new T.Shape()
 cara.moveTo(-5.49,0)
 for(let j=0;j<=44;j++)cara.lineTo(-5.49*Math.cos(pi*j/44),2.92*Math.sin(pi*j/44))
 cara.closePath()
 shape(ceiling,new T.ExtrudeGeometry(cara,{depth:.32,bevelEnabled:false}),revoque,0,8.01,-6.19)
 vault(ceiling,5.67,3.04,8.03,-22.21,32.66,.26,plomo)
 vault(ceiling,5.51,2.93,7.84,-22.13,32.55,.21,marfil)
 for(let i=1;i<=19;i++)vault(ceiling,5.698,3.087,8.03,-6-i*1.6,.055,.068,0x828b8c)
 for(let i=0;i<=6;i++)vault(ceiling,5.43,2.88,7.82,-6.65-4.58*i,.33,.25,luz)
 for(let j of [-1,1]){
  box(ceiling,marfil,5.52*j,7.91,-22.06,.58,.36,32.5)
  const transept=group(ceiling,8*j,0,-33);transept.rotation.y=j*pi/2
  vault(transept,4.19,1.99,8,-.25,6.36,.21,plomo)
  let cap=new T.Shape();cap.moveTo(4.2,0)
  for(let i=1;i<=32;i++)cap.lineTo(4.2*Math.cos(i*pi/32),2*Math.sin(i*pi/32))
  shape(transept,new T.ExtrudeGeometry(cap,{depth:.32,bevelEnabled:false}),revoque,0,7.96,2.55)
  corn(transept,0,8.03,2.75,8.48,.38)
  box(ceiling,revoque,j*5.51,3.9,-38,.64,7.8,1.73)
 }
 const cap=shape(ceiling,new T.SphereGeometry(5.68,42,14,0,tau,0,pi/2),plomo,0,7.95,-38)
 cap.scale.y=.54
 // Nartex: tres arcadas abiertas delante de la puerta de madera.
 const g=ceiling
 for(let s of [-1,1]){
  box(g,revoque,s*5.23,3.04,-4.68,.64,6.08,2.72)
  for(let x of [1.963,5.127]){
   let w=x<3?.81:.96
   box(g,revoque,x*s,3.025,-3.86,w,6.05,.9)
   pilaster(g,x*s,0,-3.33,.56,5.73,.36)
   box(g,marfil,x*s,3.08,-3.63,w+.18,.2,1.48)
  }
  arc(g,s*3.508,3.08,-3.87,1.142,1.24,.94,revoque,2.97)
  box(g,revoque,3.51*s,5.57,-4.79,4.14,1.1,2.36)
  box(g,marfil,3.49*s,6.27,-4.22,4.16,.68,2.14)
  for(let x of [2.11,5.02]){box(g,revoque,s*x,6.68,-3.74,.57,.98,.68);corn(g,s*x,7.08,-3.74,.57,.68)}
  for(let y of [6.06,6.73])corn(g,3.5*s,y,-3.61,4.12,.54)
  box(g,revoque,s*4.4,6.86,-5.39,2.64,1.93,.97)
 }
 arc(g,0,3.08,-3.87,1.56,1.73,.94,revoque,2.97)
 box(g,marfil,0,5.68,-4.7,10.87,.4,2.53)
 corn(g,0,5.89,-3.71,11.3,.9)
 box(g,revoque,0,7.88,-5.39,5.24,3.94,3.52)
 for(let s of [-1,1]){
  for(let x of [1.68,2.34])pilaster(g,s*x,6.02,-3.44,.41,3.39,.42)
  box(g,marfil,s*.83,7.23,-3.54,.16,1.71,.28)
 }
 box(g,0x4b4537,0,7.33,-3.61,1.46,1.66,.12)
 cone(g,0x4b4537,0,8.12,-3.61,.74,.74,.13,32).rotation.x=pi/2
 for(let j=-3;j<=3;j++)box(g,bronze,j*.19,7.44,-3.51,.032,2.03,.058)
 portal(g,0,8.11,-3.49,.82,marfil)
 box(g,luz,0,6.53,-3.39,2.08,.15,.42)
 corn(g,0,9.54,-5.3,5.63,3.94)
 gable(g,0,9.67,-3.5,5.66,.93,.46,revoque)
 for(let s of [-1,1])beam(g,luz,V(0,10.65,-3.29),V(s*2.96,9.68,-3.29),.18,.42)
 torus(g,marfil,0,10.04,-3.18,.19,.053)
 // Campanario abierto, con campana, cupulín de gajos y cruz.
 const b=group(g,0,0,-5.51)
 box(b,revoque,0,10.21,0,3.72,1.36,3.72)
 corn(b,0,10.98,0,3.94,3.94)
 for(let i=0;i<4;i++){
  let f=group(b);f.rotation.y=pi*i/2
  for(let s of [-1,1]){
   box(f,revoque,s*1.42,12.65,1.49,.94,3.16,.78)
   pilaster(f,s*1.49,11.13,1.86,.42,3.12,.32)
  }
  arc(f,0,12.86,1.5,.97,.99,.78,revoque,1.37)
 }
 box(b,darkWood,0,13.31,0,3.08,.18,.18)
 surface(b,0x78603c,[[11.65,.77,.77],[11.78,.78,.78],[12.07,.53,.53],[12.84,.4,.4],[12.98,.16,.16],[13.3,.1,.1]],28)
 oval(b,bronze,0,11.58,0,.134,.24,.134)
 corn(b,0,14.37,0,3.92,3.92)
 cone(b,marfil,0,14.73,0,1.92,2.03,.44,8)
 let dome=shape(b,new T.SphereGeometry(1.87,32,13,0,tau,0,pi/2),azul,0,14.94,0);dome.scale.y=1.19
 for(let i=0;i<12;i++){
  let p=[],a=i*tau/12
  for(let j=0;j<11;j++){let t=pi*j/20;p.push(V(1.88*Math.cos(a)*Math.cos(t),14.94+2.24*Math.sin(t),1.88*Math.sin(a)*Math.cos(t)))}
  rope(b,0x7293a7,p,.035)
 }
 cone(b,marfil,0,17.23,0,.27,.37,.27,16)
 oval(b,bronze,0,17.5,0,.21,.21,.21)
 crucifix(b,0,18.22,0,.9)
 for(let s of [-1,1]){
  const w=wings[s===1?0:1],x=s*8.16
  box(w,revoque,x,2.92,-4.85,5.17,5.84,2.29)
  for(let dx of [-1,1]){
   pilaster(w,x+dx*2.04,0,-3.53,.54,5.63,.54)
   box(w,marfil,x+dx*1.04,1.77,-3.57,.17,3.56,.32)
   beam(w,marfil,V(x,4.19,-3.46),V(x+dx*1.34,3.65,-3.46),.14,.27)
  }
  box(w,slate,x,1.72,-3.68,2.05,3.44,.15)
  for(let k=-4;k<=4;k++)box(w,k===0?darkWood:timber,x+k*.21,1.66,-3.55,.2,3.31,.13)
  for(let dy of [.19,1.73,3.17])box(w,darkWood,x,dy,-3.45,1.93,.098,.06)
  corn(w,x,3.55,-3.51,2.22,.3)
  corn(w,x,5.87,-4.14,5.18,1.25)
  box(w,revoque,x,6.22,-4.29,5.2,.74,1.19)
  corn(w,x,6.69,-4.08,5.17,1.23)
  for(let dx of [-2.07,2.08]){box(w,marfil,x+dx,6.86,-3.95,.58,.8,.8);corn(w,x+dx,7.18,-3.95,.6,.8)}
  bake(w)
 }
}

levantarSantuario()
for(let z of [-10,-17,-24,-31]){
 segment(ceiling,metal,V(0,10.67,z),V(0,6.17,z),.019);torus(ceiling,bronze,0,6.17,z,.72,.046).rotation.x=pi/2
 for(let j=0;j<8;j++)cone(ceiling,0xffefbc,Math.sin(j*pi/4)*.72,6.29,z+Math.cos(j*pi/4)*.72,.047,.06,.25)}
for(let i of [0,1,2])box(furnish,0xe0be8e,0,.13+i*.22,-39.1-i*.4,7.5-i*.59,.27,4.5)
box(furnish,lime,0,1.21,-38.12,3.3,1.12,1.25);box(furnish,slate,0,1.87,-38.12,3.65,.16,1.54)
for(let i of [-1,0,1]){let z=i?-40.9:-41.65;box(furnish,slate,2.4*i,3.7,z,2.13,5.4,.54);portal(furnish,2.4*i,5.33,z+.35,.92,bronze)
 for(let s of [-1,1])cone(furnish,bronze,2.4*i+s*.91,3.2,z+.35,.088,.12,4.32)}
crucifix(furnish,0,4,-40.96,2.12)
box(furnish,0x852e23,0,.069,-23,1.89,.02,30)
wall(0,-39.5,7,4,2)
for(let z of [-15,-19,-23,-27,-31,-35])for(let s of [-1,1])wall(s*2.87,z,3.24,.54,1.1)
const endBlocks=obstacles.length
for(let s of [-1,1]){
 wall(s*8,-6,5.2,.65,6);wall(s*10.55,-17.5,.5,23,6)
 for(let j=0;j<=5;j++)wall(s*5.5,-6-4.6*j,.88,1.42,7)
 }
const porchIndex=obstacles.length
for(let s of [-1,1]){wall(1.965*s,-3.8,.98,1.4,5.8);wall(5.18*s,-4.52,1.13,2.94,6)}
const wingIndex=obstacles.length
for(let s of [-1,1])wall(8.15*s,-4.5,5.25,2.72,6)
for(let i of [-1,1])for(let z of [-6,-33])box(traces,timber,i*4.95,.56,z,.1,1.12,.1)
for(let g of [foundation,masonry,high,woodfloor,ceiling,furnish,panes,facade,traces])bake(g)
const storm=new T.Group();scene.add(storm)
for(let j=0;j<360;j++){let x=rnd(-15,15),y=rnd(-5,13),z=rnd(-16,5);segment(storm,0xc8d1d0,V(x,y,z),V(x+.19,y-.43,z),.012,.005,3)}
bake(storm)
const memorial=group(scene,1.96,0,-5.98)
 box(memorial,0x847563,0,.38,0,1.17,.74,.83);box(memorial,lime,0,.79,0,1.22,.11,.87)
 const tablet=document.createElement('canvas');tablet.width=512;tablet.height=240;let ctx=tablet.getContext('2d')
 ctx.fillStyle='#504437';ctx.fillRect(0,0,512,240);ctx.strokeStyle='#dab982';ctx.lineWidth=6;ctx.strokeRect(9,9,494,222)
 ctx.fillStyle='#ebd1a7';ctx.font='48px Georgia';ctx.textAlign='center';ctx.fillText('TRÁNSITO',256,92);ctx.font='77px Georgia';ctx.fillText('1898',256,183)
 const inscription=new T.CanvasTexture(tablet);inscription.colorSpace=T.SRGBColorSpace
 shape(memorial,new T.PlaneGeometry(1,.48),new T.MeshBasicMaterial({map:inscription}),0,.39,.425)
 const nailX=[.3,.68,.44,.78],nailTol=.066
let swing=0
const nail=group(scene),impact=group(scene)
nail.visible=impact.visible=false
cone(nail,0x3a332f,0,.068,0,.015,.015,.136,8)
cone(nail,0x43392f,0,.134,0,.054,.056,.019,14)
const nailRing=torus(nail,new T.MeshBasicMaterial({color:0xffd875}),0,.015,0,.145,.012)
nailRing.rotation.x=pi/2
const chalkRing=torus(impact,new T.MeshBasicMaterial({color:0xfff7cb}),0,.012,0,.079,.012);chalkRing.rotation.x=pi/2
const archSeat=box(scene,new T.MeshBasicMaterial({color:0xffd367,transparent:true,opacity:.43,depthWrite:false}),0,0,0,.51,.63,.85);archSeat.visible=false;archSeat.castShadow=false
const hammer=group(scene);box(hammer,pine,0,.012,0,.063,.72,.063);box(hammer,metal,0,-.35,0,.145,.119,.268);box(hammer,0x9c8b77,0,-.403,0,.15,.018,.274);bake(hammer)
 let chalk=cone(scene,ropeColor,0,0,0,.03,.03,1),board=box(scene,0xab6938,0,.11,-19,6,.115,.39),windowPiece=group(scene,5.1,1.76,-13)
for(let i of [-1,1]){box(windowPiece,darkWood,0,i*1.42,0,.17,.15,1.65);box(windowPiece,pine,0,0,i*.79,.17,2.85,.14)}box(windowPiece,slate,0,0,0,.1,2.78,.11);bake(windowPiece)
const locals=[null,[13.85,-10.3],[-13.8,4.5],[13.9,8],[-4.1,14.4],[5.35,14.4],[-13.45,-12.4]]
for(let i=4;i<=6;i++){let a=person(i===6?3:2,...locals[i],pi,[0x43756d,0x903f33,0x50677a][i-4]);a.who=i;actors.push(a)}
const visitor=person(3,0,9,pi,0x54524b);visitor.who=100
function extraPerson(i){
 let root=group(scene),female=i%3===1,shirt=[0x9e644a,0xa77a4e,0x68807c,0x60534a,0x965040,0xdbc795,0x46646c,0xc49865][i%8],pants=[0x493e34,0x4b585e,0x735046][i%3],skin=[0xb07a54,0xae6948,0xba865e,0x99573d][i%4],torso=group(root),arms=[],legs=[]
 cone(torso,shirt,0,1.165,0,.22,.18,.58,10).scale.z=.71
 oval(torso,skin,0,1.591,0,.124,.167,.14);cone(torso,pelt,0,1.681,0,.118,.139,.109,10)
 for(let s of [-1,1]){oval(torso,pelt,s*.044,1.616,.131,.014,.01,.01);let limb=group(root,s*.207,1.388,0);segment(limb,shirt,V(),V(0,-.31,0),.078,.055,7);segment(limb,skin,V(0,-.31,0),V(0,-.54,.15),.056,.047,7);arms.push(bake(limb))
 let leg=group(root,s*.101,.91,0);cone(leg,pants,0,-.415,0,.089,.063,.83,7);oval(leg,boot,0,-.838,.06,.079,.068,.146);legs.push(bake(leg))}
 if(female){cone(torso,pants,0,.57,0,.164,.35,.82);oval(torso,pelt,0,1.57,-.131,.118,.123,.1)}else if(i%4!==0){cone(torso,slate,0,1.759,0,.124,.155,.14);cone(torso,timber,0,1.69,0,.275,.29,.029)}
 box(torso,darkWood,0,.96,0,.376,.08,.268);bake(torso);root.scale.setScalar(rnd(.9,1.07))
 let cargo=group(root,0,1.04,.37);for(let n=0;n<2;n++)box(cargo,red,0,n*.128,0,.44,.12,.255);bake(cargo)
 return {root,torso,arms,legs,cargo}
}
const crowd=Array.from({length:30},(_,i)=>extraPerson(i))
function population(t,sceneType){
 crowd.forEach(({root,torso,arms,legs,cargo},i)=>{
 let row=Math.floor(i/6),col=i%6,s=i%2?1:-1,walk=0,work=0,x=0,z=0,yaw=0
 root.visible=sceneType!=='empty'&&(sceneType!=='invite'||(invites&(1<<col)))
 if(!root.visible)return
 if(sceneType==='workers'){
 x=s*(6.6+row*.91);z=-9-Math.floor(col/2)*8.5-row*.54;work=1;yaw=-s*pi/2
 if(row%2){let f=t*.29+i*1.94;z+=Math.sin(f)*4;walk=Math.abs(Math.cos(f));yaw=Math.cos(f)>0?0:pi}
 if(i<6){x=s*(11.24+Math.floor(i/2)*1.32);z=-2.4+Math.sin(t*.31+i)*4;walk=1;yaw=Math.cos(t*.31+i)>0?0:pi;work=0}
 }else if(sceneType==='church'){x=s*(1.62+(i%6>>1)*1.1);z=-14.12-row*4; yaw=pi}
 else{x=(col-2.5)*1.9+(row%2)*.68;z=8.6+row*1.12; yaw=pi+Math.atan2(x,12)
 if(sceneType==='arrival'){let approach=(col-2.5)*2.12;x+=approach*(1-t);z+=3*(1-t);walk=1;yaw=Math.atan2(-approach,-3)}
 if(sceneType==='invite'){x=(col-2.5)*1.39+s*1.75;z=6.86+row*1.65}}
 root.position.set(x,0,z);root.rotation.y=yaw
 let a=Math.sin((sceneType==='arrival'?t*34:t*5)+i)*walk*.46
 cargo.visible=sceneType==='workers'&&row%2===1
 torso.rotation.x=work&&!walk?.095+.12*Math.sin(t*3+i):0
 for(let k=0;k<2;k++){legs[k].rotation.x=k?a:-a;arms[k].rotation.x=cargo.visible?-.89:work&&!walk?-.71+.42*Math.sin(i+t*3+k):k?-a:a}
 })}
function activeWall(b){let i=obstacles.indexOf(b)
 if(i>=equipmentStart&&i<scaffStop)return phase<=11
 if(i>=scaffStop&&i<equipmentStop)return phase<16
 if(phase===21&&Math.abs(b.x)===5.5&&b.d===11.5)return false
 if(i>=wingIndex)return phase===21
 if(i>=porchIndex)return phase>=20
 if(i>=endBlocks)return phase===21
 if(i>=endBlocks-13)return phase>=20
 if(i>=equipmentStop)return phase!==13&&phase!==14&&phase!==15
 return true}
