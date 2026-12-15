// Epílogo de 2016. La escena usa su propia cámara, luces y coordenadas.
// La edición pública usa viñetas simbólicas. Las voces 212 a 214 son del narrador.
let romeShot='',rome=null,screening=false
function showCanonization(){
 screening=true;chapter=13;chooseScore(chapter)
 $('skip').textContent='Volver al menú  ↵'
 playFilm('wings',reels.wings.findIndex(s=>s[8]==='plazaRoma'))
}
function finishScreening(){
 playing=false;screening=false;chapter=1;dust.visible=false
 $('skip').textContent='Omitir escena  ↵'
 $('ui').hidden=true;$('enter').hidden=false
 pick.value='0';pick.onchange();pick.focus({preventScroll:true})
 audioBus?.suspend().catch(()=>{})
}
function closeRome(){
 if(!romeShot&&!rome)return
 romeShot='';delete $('film').dataset.roma
 $('archivo').hidden=$('francisco').hidden=$('tapices').hidden=true
 if(rome){rome.dispose();rome=null}
}
function selectRomeShot(f,s){
 const tag=f.name==='wings'&&s[8]
 if(!tag){closeRome();return}
 if(!rome)rome=buildRome()
 romeShot=tag;$('film').dataset.roma=tag
 $('archivo').hidden=tag==='plazaRoma'
 $('archivo').querySelector('figcaption').textContent=tag==='pontifice'?'Filadelfia, 2015 · Nick Ameen / USCG':'Roma · 16 de octubre de 2016'
 $('francisco').hidden=tag!=='pontifice'
 $('tapices').hidden=tag!=='tapiz'
 moveRome(0,0,0)
 f.last=performance.now()
}
function renderFilm(){
 if(romeShot)renderer.render(rome.scene,rome.camera)
 else renderer.render(scene,cam)
}
function moveRome(t,u,dt){
 const {camera:c,flags,pilgrims,sky}=rome
 const a=cam.aspect,vertical=a<=1
 c.aspect=a
 if(romeShot==='plazaRoma'){
  c.fov=vertical?68:53
  const depth=vertical?Math.max(0,1/a-1)*20:0
  c.position.set(lerp(-14,-2,u),lerp(8,12,u),lerp(106,88,u)+depth)
  c.lookAt(0,vertical?25:26.4,0)
 }else if(romeShot==='pontifice'){
  c.fov=vertical?55:41
  c.position.set(lerp(-13,-7,u),lerp(5.1,3.9,u),lerp(48,43,u))
  c.lookAt(vertical?0:-10,vertical?14:11.2,3)
 }else{
  c.fov=vertical?58:38
  c.position.set(lerp(13,18,u),lerp(5.2,4,u),lerp(64,60,u))
  c.lookAt(vertical?1:-16,vertical?21:17,4)
 }
 sky.position.copy(c.position);c.updateProjectionMatrix()
 rome.clock+=Math.max(0,Math.min(dt,.12))
 const now=rome.clock
 for(let i=0;i<flags.length;i++){
  const {mesh,g,span,x0}=flags[i],p=g.attributes.position,uv=g.attributes.uv
  for(let j=0;j<p.count;j++){
   let x=uv.getX(j),y=uv.getY(j),phase=x*7-4.5*now+i*2.1+y*.44
   p.setXYZ(j,span*x*(.97+.025*Math.sin(phase)),span*((y-1)*.622+x*(.06*Math.cos(phase)-.08)),span*x*(.124*Math.sin(phase)+.06*Math.sin(phase*2.3)))
  }
  p.needsUpdate=true;g.computeVertexNormals();mesh.rotation.y=x0+.09*Math.sin(i+now*2)
 }
 for(let i=0;i<pilgrims.length;i++){
  pilgrims[i].position.y=.034*Math.sin(1.92*now+i*2.33)
  pilgrims[i].position.x=.044*Math.cos(1.16*now+i*2.41)
 }
}
function buildRome(){
 const s=new T.Scene(),camera=new T.PerspectiveCamera(45,cam.aspect,.2,525)
 const flags=[],pilgrims=[],tex=[],meshes=[],geos=new Set(),mats=new Set()
 const white=0xffefd6,honey=0xe0c49e,warm=0xb59070,deep=0x523d32,dark=0x231e22,red=0x881e24,gold=0xe7b55d,stone=0xc6b398
 let r=9053
 const rand=()=>((r=r*16807%2147483647)/2147483647)
 s.background=new T.Color(0xbedeee);s.fog=new T.FogExp2(0xf5ebd9,.00345)
 const hemi=new T.HemisphereLight(0xfffaff,0xffe0bd,1.72),sun=new T.DirectionalLight(0xfff0d9,2.18)
 sun.position.set(-48,59,33);sun.target.position.set(0,11,0);s.add(hemi,sun,sun.target)
 sun.castShadow=true;const sh=sun.shadow;sh.mapSize.set(1024,1024)
 Object.assign(sh.camera,{left:-58,right:58,bottom:-52,top:52,near:2,far:155})
 sh.camera.updateProjectionMatrix();sh.normalBias=.085;sh.bias=-.00028;sh.autoUpdate=false;sh.needsUpdate=true
 function texture(w,h,draw){
  const cn=document.createElement('canvas');cn.width=w;cn.height=h
  draw(cn.getContext('2d'),w,h)
  const t=new T.CanvasTexture(cn);t.colorSpace=T.SRGBColorSpace;tex.push(t);return t
 }
 const air=texture(32,512,(ctx,w,h)=>{
  const grad=ctx.createLinearGradient(0,0,0,h)
  for(let [v,c]of [[0,'#366399'],[.19,'#4b84b7'],[.37,'#88b8df'],[.505,'#ffedd3'],[1,'#f8e5c6']])grad.addColorStop(v,c)
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
 })
 function mesh(geometry,material,x,y,z,shadow=false){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z)
  m.castShadow=m.receiveShadow=shadow;s.add(m);meshes.push(m);geos.add(geometry);mats.add(material);return m
 }
 const sky=mesh(new T.SphereGeometry(398,32,32),new T.MeshBasicMaterial({map:air,side:T.BackSide,fog:false}),0,0,0)
 const sign=texture(2048,64,(ctx,w,h)=>{
  ctx.fillStyle='#e6ccab';ctx.fillRect(0,0,w,h);ctx.textAlign='center';ctx.font='46px Georgia';ctx.fillStyle='#684f3a'
  ctx.fillText('IN HONOREM PRINCIPIS APOST · PAVLVS V BVRGHESIVS ROMANVS PONT MAX AN MDCXII',w/2,49,w-16)
 })
 mesh(new T.PlaneGeometry(94,2.14),new T.MeshLambertMaterial({map:sign}),0,32.1,2.79)
 // Agrupamos las piezas repetidas por geometría. Se comparte el material de piedra.
 const parts=new Map(),unit=new T.Object3D(),paint=new T.MeshLambertMaterial(),cube=new T.BoxGeometry(),
       column=new T.CylinderGeometry(1,1,1,16),flared=new T.CylinderGeometry(.75,1,1,10),
       ball=new T.SphereGeometry(1,10,7),cap=new T.SphereGeometry(1,40,18,0,tau,0,pi/2),arch=new T.CylinderGeometry(1,1,1,24,1,false,-pi/2,pi)
 mats.add(paint)
 function piece(g,col,x,y,z,w,h,d,rx=0,ry=0,rz=0,batch=g){
  if(!parts.has(batch))parts.set(batch,{g,items:[]})
  unit.position.set(x,y,z);unit.rotation.set(rx,ry,rz);unit.scale.set(w,h,d);unit.updateMatrix()
  parts.get(batch).items.push([unit.matrix.clone(),col])
 }
 const box=(col,x,y,z,w,h,d,rz=0,ry=0)=>piece(cube,col,x,y,z,w,h,d,0,ry,rz)
 const cyl=(col,x,y,z,r,h)=>piece(column,col,x,y,z,r,h,r)
 const bead=(col,x,y,z,r,h=r,d=r)=>piece(ball,col,x,y,z,r,h,d)
 const cross=(x,y,z,k)=>{
  box(gold,x,y,z,.14*k,2.7*k,.18*k);box(gold,x,y+.43*k,z,1.7*k,.14*k,.18*k)
 }
 // Escalinata, puertas, logia, cornisas y frontón de la basílica.
 box(0xad9d88,0,-.26,58,206,.48,196)
 for(let i=0;i<17;i++)box(i%2?honey:stone,0,i*.18,8-i*.47,96,.18,17)
 box(honey,0,20,-9,106,35,17)
 for(let i=0;i<15;i++)box(i%2?0xdbbd98:0xe3c6a2,0,4.2+i*1.81,-.38,105.9,1.78,.45)
 for(let [y,w,h,z,d,col] of [[3.4,107,.9,.15,1.6,stone],[14.2,106,.54,.14,1.1,white],[29.35,107,.7,1.2,2.7,honey],[30.05,108,.6,1.36,3.5,white],[30.6,108,.3,1.6,3.6,warm],[32.17,107,2.86,1.15,3.2,honey],[33.64,108,.45,1.59,4,stone],[34.19,109,.55,1.67,4.3,white],[38.45,107,.63,.2,2.9,white]])box(col,0,y,z,w,h,d)
 for(let x of [-48,-38,-28,-17,-12,-6,6,12,17,28,38,48]){
  const z=Math.abs(x)<18?1.36:.83
  cyl(white,x,16.96,z,1.18,21.63)
  for(let [y,w,h,c]of [[4.6,3.1,2.81,honey],[6.12,3.42,.39,white],[28.89,3.6,.6,white],[28.38,3.28,.56,honey]])box(c,x,y,z,w,h,3.1)
  for(let [y,w,h,c]of [[6.6,1.36,.42,stone],[7,1.25,.25,white],[26.8,1.3,.3,honey],[27.55,1.54,.75,white]])cyl(c,x,y,z,w,h)
  for(let j=-2;j<=2;j++)bead(stone,x+.55*j,27.76,z+1.07,.32,.51,.36)
 }
 for(let x of [-43,-32.9,-22.5,-9,0,9,22.5,32.9,43]){
  const W=x===0?7.6:Math.abs(x)===9?3.2:4.9
  for(let [y,h,c]of [[3.2,7.69,x===0?red:dark],[19.7,5.1,0x55616a]]){
   box(c,x,y+h*.5,.04,W,h,.68)
   piece(arch,c,x,y+h,.03,W/2,.72,W/2,-pi/2,0,0)
   if(y>10||W<4){
    for(let j=0;j<15;j++){
     let a=(j+.5)*pi/15,d=W/2+.2
     box(j===7?white:honey,x+d*Math.cos(a),y+h+d*Math.sin(a),.42,.47,d*.202,.52,a)
    }
   }
   for(let k of [-1,1])box(white,x+k*(W/2+.23),y+h*.5,.47,.32,h,.58)
   if(y>10){
    for(let i=-3;i<=3;i++){
     const h=5.1+Math.sqrt(1-i*i/16)*W*.5
     box(0xcbb699,x+i*W/8,19.7+h/2,.49,.062,h,.12)
    }
    for(let i=1;i<5;i++)box(0xcbb699,x,20+i,.49,W,.05,.14)
   }
  }
  if(x&&Math.abs(x)!==9){
   box(0x705640,x,11.14,.4,W,.48,.38)
   box(white,x,11.49,.56,W+.44,.26,.66)
   box(honey,x,12.61,.34,W,1.95,.37)
   bead(white,x,12.7,.77,.69,.67,.27)
   for(const side of [-1,1]){
    cyl(white,x+side*(W*.5+.25),7.53,.72,.26,7.49)
    box(white,x+side*(W*.5+.25),11.05,.75,.82,.5,.86)
    box(stone,x+side*.93,12.58,.76,1.29,.27,.46,side*.21)
   }
  }
  box(warm,x,14.81,.54,W+1,.56,1.34)
  box(honey,x,15.23,.57,W+1.28,.29,1.44)
 }
 for(let x=-50;x<=50;x+=5){
  box(0x987253,x,36.4,.39,2.8,2.52,.44);box(0x504138,x,36.44,.65,2.12,1.85,.18)
  box(white,x,37.78,.7,3.23,.28,.61)
 }
 for(let i=0;i<36;i++)box(honey,0,34.5+i*.188,2.71,39.4-i*1.08,.2,1.35)
 for(let d of [-1,1])for(let [dy,c]of [[0,warm],[.55,white]])box(c,d*10,37.71+dy,3.31,21.3,.55,1.8,-d*.333)
 bead(white,0,36.7,3.63,1.43,1.82,.65)
 for(let x=-48;x<=48;x+=8){
  const y=x===0?41.5:38.84
  box(honey,x,y+.34,.2,2.3,.82,1.94)
  piece(flared,white,x,y+2.39,.2,.91,3.36,.63,0,0,.038*Math.sin(x))
  bead(white,x,y+4.4,.2,.5,.66,.46)
  box(white,x+.82,y+3.4,.2,1.54,.43,.48,.45*Math.cos(x))
  if(!x)cross(x+1.45,y+4.3,.2,1.42)
 }
 const dial=texture(256,256,(ctx,w,h)=>{
  ctx.fillStyle='#cfaf72';ctx.fillRect(0,0,w,h);ctx.translate(128,128)
  ctx.fillStyle='#eee1bc';ctx.beginPath();ctx.arc(0,0,110,0,tau);ctx.fill()
  ctx.strokeStyle='#3e4142';ctx.lineWidth=5;ctx.fillStyle='#373632';ctx.font='bold 21px Georgia';ctx.textAlign='center'
  for(let n of ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']){ctx.fillText(n,0,-83);ctx.rotate(pi/6)}
  ctx.beginPath();ctx.moveTo(-51,-29);ctx.lineTo(0,0);ctx.lineTo(0,-69);ctx.stroke()
 })
 const clockMat=new T.MeshBasicMaterial({map:dial})
 for(let d of [-1,1]){
  box(honey,d*52,38,-2,10,6,5)
  mesh(new T.CircleGeometry(3.1,32),clockMat,d*51.75,38.5,1.3)
  cross(52*d,42.5,-1,.91)
 }
 // Cúpula acanalada, linterna y dos cúpulas menores.
 function cupola(x,z,y,k){
  cyl(stone,x,y+6*k,z,16*k,14*k)
  for(let i=0;i<32;i++){
   const a=i*tau/32,X=x+Math.sin(a)*16*k,Z=z+Math.cos(a)*16*k
   if(i%2===0)cyl(white,X,y+6*k,Z,.91*k,12*k)
   else box(0x525458,X,y+6.6*k,Z,2.1*k,7.4*k,.5*k,0,a)
  }
  for(let i=0;i<4;i++)cyl(i%2?honey:white,x,y+(11.5+i*.74)*k,z,(17.6-.2*i)*k,.76*k)
  piece(cap,0x637481,x,y+14*k,z,16.44*k,22*k,16.44*k)
  for(let i=0;i<16;i++){
   const a=i*tau/16
   for(let j=0;j<11;j++){
    let v=(j+.5)*pi/22,dist=16.52*Math.cos(v)*k
    piece(cube,0xa09982,x+Math.sin(a)*dist,y+(14+22.06*Math.sin(v))*k,z+Math.cos(a)*dist,.36*k,3.32*k,.41*k,-Math.atan2(16.5*Math.sin(v),22*Math.cos(v)),a,0)
   }
  }
  cyl(honey,x,y+37*k,z,2.7*k,6*k);cyl(white,x,y+40*k,z,3.1*k,.58*k)
  for(let i=-1;i<=1;i++)box(deep,x+i*1.24*k,y+37.52*k,z+2.48*k,.57*k,3.2*k,.4*k)
  piece(cap,stone,x,y+40*k,z,2.73*k,2*k,2.73*k)
  bead(gold,x,y+42.7*k,z,.77*k);cross(x,y+44.57*k,z,1.36*k)
 }
 cupola(0,-29,36,1.08)
 for(let d of [-1,1])cupola(34*d,-18,32,.46)
 // Paños simbólicos. El del centro lleva la cruz de la misión.
 ;[-43,-32.9,-22.5,0,22.5,32.9,43].forEach((x,i)=>{
  box(gold,x,19.17,2.01,6.58,8.62,.17)
  box(i===3?0x37718b:0x8f3331,x,19.17,2.12,6.1,8.32,.14)
  box(0xffedba,x,19.38,2.24,.31,4.41,.11)
  box(0xffedba,x,20.36,2.24,2.9,.32,.11)
  box(gold,x,15.79,2.24,4.88,.12,.09)
 })
 // Altar y dosel, frente a la puerta roja.
 box(red,0,3.13,8.6,4.5,.14,14.9)
 for(let i=0;i<17;i++)box(red,0,i*.18+.039,16.29-i*.47,4.5,.18,.52)
 box(0xfff8ea,0,4.1,10.82,7.1,1.71,2.52)
 box(white,0,5.02,10.82,7.35,.205,2.8)
 for(let i of [-1,1])for(let j of [-1,1])cyl(gold,5.05*i,6,10+2.84*j,.067,6.32)
 box(white,0,9.21,10.2,11.3,.32,6.66);box(gold,0,9,10.2,11.27,.14,6.62)
 box(red,0,5.2,4.28,4.34,4.35,.46)
 box(red,0,7.53,5.08,4.64,.27,2.27)
 cross(0,8.56,4,1)
 for(let i of [-3,-2,-1,1,2,3]){
  cyl(gold,i,5.52,11.32,.084,.9);cyl(white,i,6.3,11.32,.088,.73)
  bead(0x75824c,i,3.31,12.42,.78,.51,.62)
  for(let j=0;j<7;j++)bead(j%3?white:gold,i+rand()-.5,3.71+rand()*.25,12.73,.135)
 }
 for(let d of [-1,1]){
  for(let i=0;i<25;i++){
   const x=d*(59+11*Math.sin(i*.081)),z=4.5*i
   cyl(white,x,7,z,1.32,14);cyl(honey,x,13.32,z,1.81,.78)
   box(honey,x,15,z,5.2,2.1,5.45);box(white,x,16.18,z,5.73,.5,5.55)
   if(i%2===0){piece(flared,stone,x,17.46,z,.67,2.37,.58);bead(white,x,18.93,z,.36)}
  }
  for(let j=0;j<38;j++){
   let x=d*(7+.91*j),h=rand()*.19,z=10+rand()*.15
   piece(flared,j%3?white:0xf3e9d3,x,3.9+h/2,z,.38,1.48+h,.32)
   bead(0xbc8358,x,4.73+h,z,.17,.222,.19)
   bead(j%7?0xf6efea:red,x,4.89+h,z,.175,.096,.194)
   for(let k of [-1,1])box(white,x+.314*k,4.25+h,z+.12,.19,.59,.34,k*.14)
  }
 }
 const clothes=[0x2b3948,0xe9d9c9,0x8e4942,0x8c978b,0x405a6a,0x5c7b91,0x61483f,0xd9c996,0xa79989,0xe3e3d3,0x27252b,0x43727e]
 const heads=[0x583f34,0x372e2e,0x563826,0x261f1e,0xb49979,0xe7ded0,0x43332c,0xa8744a]
 // Siluetas de hombros, mangas y pantalones en una sola malla por grupo.
 // Las caras en el reverso de la multitud no se ven desde la cámara.
 const crowdHead=new T.SphereGeometry(1,6,4),crowdBody=new T.BufferGeometry()
 {
  const pos=[],ind=[],rgb=[]
  function tube(stops,col){
   let n=pos.length/3
   for(let i=0;i<stops.length;i++){
    let [x,y,w,d]=stops[i]
    for(let j=0;j<6;j++){
     const a=j*tau/6
     pos.push(x+w*Math.sin(a),y,d*Math.cos(a));rgb.push(...col)
     const p=n+i*6+j,q=n+i*6+(j+1)%6
     if(i>0)ind.push(p-6,q-6,p,p,q-6,q)
    }
   }
  }
  const jacket=[1,1,1]
  tube([[0,.4,.24,.17],[0,.82,.288,.16],[0,.9,.14,.121]],jacket)
  for(let k of [1,-1]){
   tube([[k*.125,0,.115,.099],[k*.112,.43,.134,.14]],[.23,.24,.29])
   tube([[k*.323,.43,.089,.091],[k*.263,.78,.098,.137],[k*.196,.85,.067,.09]],[.86,.86,.86])
  }
  crowdBody.setIndex(ind);crowdBody.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  crowdBody.setAttribute('color',new T.Float32BufferAttribute(rgb,3));crowdBody.computeVertexNormals()
 }
 const jackets=new T.MeshLambertMaterial({vertexColors:true});mats.add(jackets)
 const choose=a=>a[Math.floor(rand()*a.length)]
 for(let d of [-1,1]){
  box(0x877663,d*24.66,-.015,65,44.32,.03,94)
  box(0xcdb89c,d*2.44,.018,64,.18,.036,94)
 }
 for(let j=0;j<74;j++)for(let i=-44;i<=44;i++){
  if(!i||j%15===0||Math.abs(i)===21)continue
  if(j>46&&Math.abs(i)>80-j)continue
  const x=Math.sign(i)*(2.25+Math.abs(i)*.96)+.56*(rand()-.5),z=18+j*1.22+rand()*.49,y=1.31+rand()*.44,k=(i+3*j+180)%5
  piece(crowdBody,choose(clothes),x,0,z,.89+.23*rand(),y,1.19,0,(rand()-.5)*.63,0,'body'+k)
  piece(crowdHead,choose(heads),x,y,z,.2,.247,.23,0,0,0,'head'+k)
  if(j<58&&rand()<.09){
   piece(flared,0xb9886c,x+.35,1.55,z,.064,1.13,.064,.15,0,-.19,'arm'+k)
   piece(crowdHead,0xd5aa83,x+.459,2.13,z-.09,.098,.143,.085,0,0,0,'head'+k)
  }
 }
 // Las banderas se mueven por vértices. El borde del asta permanece sujeto.
 const cloth=texture(320,200,(ctx,w,h)=>{
  ctx.fillStyle='#63b6ed';ctx.fillRect(0,0,w,h);ctx.fillStyle='#fffefa';ctx.fillRect(0,66,w,68)
  ctx.translate(160,100);ctx.fillStyle='#e4a535';ctx.strokeStyle='#99581b';ctx.lineWidth=.83
  ctx.beginPath()
  for(let j=0;j<64;j++){let d=j%2?13:26;ctx.lineTo(Math.cos(pi*j/32)*d,Math.sin(pi*j/32)*d)}
  ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(0,0,11,0,tau);ctx.fill();ctx.stroke()
 })
 const satin=new T.MeshLambertMaterial({map:cloth,side:T.DoubleSide})
 function flag(x,z,h,span){
  cyl(0xa0875d,x,h/2,z,.034*span/2,h);bead(gold,x,h+.08,z,.086)
  const g=new T.PlaneGeometry(1,1,17,5),m=mesh(g,satin,x,h-.05,z)
  m.frustumCulled=false;flags.push({mesh:m,g,span,x0:(rand()-.5)*.9})
 }
 for(let [x,z,h,k]of [[-18,81,7.4,4.5],[4.6,74,6.7,4.2],[-6.6,61,6.45,3.65],[16,63,5.4,3.6],[9,41,5.21,2.93],[-12,36,5.46,3.26],[2.8,31,5.6,3.21],[-29,45,5.5,3.2],[27,51,6.2,3.4],[-29,79,6,3.4],[19,96,6.5,3.5]])flag(x,z,h,k)
 const col=new T.Color()
 for(let [key,{g,items}]of parts){
  const instances=new T.InstancedMesh(g,g===crowdBody?jackets:paint,items.length)
  items.forEach(([matrix,c],i)=>{instances.setMatrixAt(i,matrix);instances.setColorAt(i,col.setHex(c))})
  if(typeof key==='string')pilgrims.push(instances)
  else instances.castShadow=instances.receiveShadow=true
  instances.frustumCulled=false;s.add(instances);geos.add(g);meshes.push(instances)
 }
 return {scene:s,camera,flags,pilgrims,sky,clock:0,dispose(){
  for(const m of meshes)if(m.isInstancedMesh)m.dispose()
  for(const set of [geos,mats,tex])for(const item of set)item.dispose()
  sh.dispose();s.clear()
 }}
}
