'use strict';
const $=id=>document.getElementById(id);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x99d9f2);
scene.fog=new THREE.Fog(0xc6e8ef,25,62);
const camera=new THREE.PerspectiveCamera(52,innerWidth/innerHeight,.08,110);
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
renderer.setSize(innerWidth,innerHeight);
document.body.prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xfff6e8,0xffd5c1,1.65));
const sun=new THREE.DirectionalLight(0xfff0cf,2);
sun.position.set(-7,12,5);
scene.add(sun);
const cube=new THREE.BoxGeometry(),ball=new THREE.SphereGeometry(.5,16,12);
const tube=new THREE.CylinderGeometry(.5,.5,1,16);
const materials=new Map();
function group(parent,x=0,y=0,z=0){
  const g=new THREE.Group();parent.add(g);g.position.set(x,y,z);return g;
}
function mesh(parent,geometry,color,x,y,z,w,h,d){
  if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.87}));
  const m=new THREE.Mesh(geometry,materials.get(color));
  m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);return m;
}
const box=(p,...args)=>mesh(p,cube,...args);
const oval=(p,...args)=>mesh(p,ball,...args);
const round=(p,...args)=>mesh(p,tube,...args);
const ivory=0xfff2d5,teal=0x176368,red=0xe85945,ink=0x263746,gold=0xffbd43;
function label(p,text,x,y,z,w,h,bg,fg){
  const c=document.createElement('canvas');c.width=768;c.height=192;
  const a=c.getContext('2d');a.fillStyle=bg;a.fillRect(0,0,768,192);
  a.fillStyle=fg;a.font='900 106px system-ui, sans-serif';a.textAlign='center';a.textBaseline='middle';a.fillText(text,384,99,700);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map}));
  p.add(m);m.position.set(x,y,z);return m;
}
const street=group(scene);
box(street,0xe6c49f,0,-.16,-10,60,.3,70);
for(let x=-6;x<=6;x++)for(let z=-32;z<12;z++){
  box(street,[0xf1d7b4,0xf5dfc2,0xefd0a9][Math.abs(x*7+z*11)%3],x,.002,z,.988,.02,.987);
}
for(const x of [-3.4,3.4])box(street,0xc68d72,x,.021,-9,.13,.018,52);
function tree(x,z,s=1){
  const p=group(street,x,0,z);p.scale.setScalar(s);
  oval(p,0xc09879,.38,.035,.14,2,.035,1.3);
  round(p,0xb8694a,0,.31,0,1.12,.62,1.12);
  round(p,ivory,0,.6,0,1.21,.14,1.21);
  round(p,0x79533e,0,1.3,0,.18,1.5,.18);
  oval(p,0x409367,0,2.18,0,1.74,2.1,1.7);
  oval(p,0x7cbc57,-.27,2.66,.1,1.35,1.44,1.33);
  for(let i=0;i<7;i++)oval(p,gold,Math.cos(i*2.4)*.68,2+Math.sin(i*4)*.55,.51,.19,.2,.19);
}
const items=['帆布包','运动鞋','冰淇淋'];
const shops=[
  ['BAG CLUB',0,119,0xf3ad86,red],['MUSE',0,79,0x99cebf,teal],
  ['STEP',1,129,0xf4ca70,teal],['RUN RUN',1,179,0xf1ab9c,red],
  ['GELATO',2,29,0xf5b4b4,red],['CLOUD',2,39,0x91c9da,teal]
].map(([name,type,price,wall,trim],i)=>({name,type,price,wall,trim,side:i%2?1:-1,z:1-Math.floor(i/2)*8}));
function display(p,type,x,y,z,color){
  const g=group(p,x,y,z);
  if(type===0){
    box(g,color,0,0,0,.69,.56,.28);
    const handle=new THREE.Mesh(new THREE.TorusGeometry(.17,.035,8,18),materials.get(ink));
    handle.position.y=.28;g.add(handle);
  }else if(type===1){
    oval(g,color,0,0,0,1,.47,.48);box(g,ivory,0,-.14,0,.93,.11,.42);
    box(g,color,-.26,.12,0,.39,.25,.4);
  }else{
    mesh(g,new THREE.ConeGeometry(.22,.58,12),0xc78b53,0,-.1,0,1,1,1).rotation.z=Math.PI;
    oval(g,color,0,.25,0,.54,.53,.54);
  }
  return g;
}
function storefront(shop){
  const {side,z,wall,trim,name,type,price}=shop;
  const p=group(street,side*6,0,z);p.rotation.y=-side*Math.PI/2;
  box(p,wall,0,3,-2,7.95,6,4);
  for(const y of [3.53,5.96,6.21])box(p,ivory,0,y,.02,8,.18,.48);
  for(const x of [-3.75,3.75])box(p,ivory,x,3,.06,.36,6,.32);
  for(const x of [-2.4,0,2.4]){
    box(p,ivory,x,4.78,.07,1.48,1.95,.17);
    box(p,0x517783,x,4.78,.18,1.25,1.68,.09);
    box(p,ivory,x,4.78,.24,.06,1.68,.08);
    box(p,ivory,x,4.78,.24,1.3,.07,.08);
    box(p,trim,x,3.94,.31,1.49,.19,.43);
  }
  for(const x of [-2.35,2.35]){
    box(p,teal,x,1.41,.08,2.55,2.68,.18);
    box(p,0x6fa2aa,x,1.43,.22,2.31,2.32,.15);
    box(p,ivory,x,.65,.44,2.35,.24,.69);
    for(const k of [-.5,.5])display(p,type,x+k,1.18,.53,k<0?gold:trim);
  }
  box(p,ink,0,1.4,.13,1.9,2.8,.26);
  box(p,0x4c7a82,0,1.29,.3,1.61,2.46,.08);
  box(p,ivory,0,1.3,.36,.07,2.5,.05);
  for(let j=0;j<16;j++){
    const x=(j-7.5)*.46,col=j%2?ivory:trim;
    box(p,col,x,2.9,.73,.46,.12,1.51).rotation.x=.26;
    box(p,col,x,2.62,1.44,.46,.25,.1);
  }
  label(p,name,0,3.31,.32,4.45,.66,'#fffae5','#234447');
  const sign=group(street,side*4.68,0,z+.6);
  sign.rotation.y=-side*.45;
  box(sign,0x865136,0,.74,0,.12,1.47,.12);
  box(sign,ivory,0,1.53,0,1.99,1.02,.13);
  label(sign,items[type],0,1.73,.071,1.86,.44,'#fff2d5','#224447');
  label(sign,'¥'+price,0,1.29,.072,1.86,.46,'#cc4339','#fff9eb');
}
shops.forEach(storefront);
for(const side of [-1,1]){
  for(const z of [5,-3,-11,-19,-26])tree(side*4.8,z,.91);
  for(let i=0;i<4;i++)tree(side*(7+i*2),-27,1.5);
}
for(const z of [-3,-11,-19]){
  for(let j=-9;j<=9;j++){
    const x=j*.61,y=4.45+.017*j*j;
    const flag=mesh(street,new THREE.ConeGeometry(.3,.57,3),[red,ivory,teal,gold][(j+9)%4],x,y,z,1,1,.15);
    flag.rotation.z=Math.PI;
    box(street,0x714333,x,y+.28,z,.65,.037,.04).rotation.z=.055*j;
  }
}
for(let i=0;i<6;i++){
  const x=(i%6-2.5)*6;
  box(street,[0xe9a37e,0xecc868,0x78b4b2][i%3],x,2,-34,5.9,5+(i*7%4),5);
  for(let j=-1;j<2;j++)box(street,teal,x+j*1.5,3,-31.46,1,1.5,.15);
  oval(street,0xffffff,x,9+i%3,-44,7,2,3);
}
const fountain=group(street,0,0,-24);
round(fountain,ivory,0,.3,0,5,.6,5);
round(fountain,0x36bcd1,0,.61,0,4.6,.07,4.6);
round(fountain,ivory,0,1.15,0,.58,1.2,.58);
round(fountain,ivory,0,1.75,0,2.4,.23,2.4);
round(fountain,0x3cbed0,0,1.88,0,2.25,.05,2.25);
oval(fountain,gold,0,2.2,0,.65,.65,.65);
label(street,'OUTLET DAY',0,5.5,-29,9,1.7,'#18716d','#fff0bb');
for(const x of [-4.2,4.2])round(street,ivory,x,2.65,-29,.26,5.3,.26);
const drops=Array.from({length:72},()=>oval(scene,0x82e7ff,0,0,0,.084,.14,.084));
// Batch repeated static geometry so the whole avenue fits a mobile draw budget.
street.updateMatrixWorld(true);
const batches=new Map();
street.traverse(m=>{
  if(!m.isMesh||m.material.map)return;
  const key=m.geometry.uuid+m.material.uuid;
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(m);
});
for(const list of batches.values()){
  if(list.length<2)continue;
  const batch=new THREE.InstancedMesh(list[0].geometry,list[0].material,list.length);
  list.forEach((m,i)=>{batch.setMatrixAt(i,m.matrixWorld);m.removeFromParent()});
  scene.add(batch);
}
function visitor(coat,hair,cap){
  const p=group(scene);
  oval(p,0xb68f73,0,.04,0,.88,.035,.55);
  const body=group(p);
  const legs=[-.155,.155].map(x=>{
    const leg=group(body,x,.56,0);
    round(leg,ink,0,-.22,0,.22,.46,.22);
    oval(leg,ivory,0,-.42,.06,.27,.2,.41);
    return leg;
  });
  oval(body,coat,0,.83,0,.79,.89,.56);
  for(const x of [-.39,.39]){
    oval(body,coat,x,.86,0,.24,.53,.28);
    oval(body,0xffc291,x,.61,0,.2,.23,.2);
  }
  oval(body,0xffcc9e,0,1.44,0,.88,.87,.85);
  oval(body,hair,0,1.56,-.12,.99,.94,.83);
  for(const x of [-.16,.16]){
    oval(body,ink,x,1.42,.393,.067,.109,.06);
    oval(body,0xe98872,x*1.6,1.34,.338,.11,.053,.04);
  }
  oval(body,0x8e453d,0,1.3,.394,.095,.036,.03);
  if(cap){
    oval(body,coat,0,1.84,0,1,.46,1);
    oval(body,coat,0,1.76,.32,.93,.1,.84);
  }else{
    for(const x of [-.42,.42])oval(body,hair,x,1.83,-.14,.42,.43,.44);
  }
  box(body,cap?red:gold,0,.9,-.28,.52,.58,.2);
  box(body,ivory,0,.84,-.39,.35,.2,.04);
  return {p,body,legs};
}
const me=visitor(gold,0x59392d,true),friend=visitor(0xef766a,0x442b32,false);
const bags=[display(me.body,0,.56,.4,.03,teal),display(friend.body,0,-.55,.4,.03,gold),display(friend.body,2,.47,.88,.15,0xffa0a0)];
bags.forEach(b=>b.scale.setScalar(.63));
let cart=[],near=null,photo=false,last=performance.now(),messageUntil=0,phase=0;
const keys=new Set();
const pad={x:0,z:0};
function total(){return cart.reduce((sum,s)=>sum+s.price,0)}
function update(){
  $('cash').textContent='余额 ¥'+(300-total());
  $('task').innerHTML='<b>今日心愿单　'+cart.length+'/3</b>'+items.map((name,i)=>{
    const item=cart.find(s=>s.type===i);bags[i].visible=!!item;
    return (item?'✓ ':'○ ')+name+(item?'　¥'+item.price:'');
  }).join('<br>');
}
function say(text,seconds=3){
  $('note').textContent=text;messageUntil=performance.now()+seconds*1000;
}
function reset(){
  cart=[];photo=false;near=null;keys.clear();pad.x=pad.z=0;
  me.p.position.set(-.65,0,4);friend.p.position.set(.65,0,4.28);
  me.body.rotation.y=friend.body.rotation.y=Math.PI;
  $('photo').hidden=true;update();
  say('朋友：咱俩一共 ¥300，先去两边看看包吧！',4);
}
function hint(){
  const type=items.findIndex((_,i)=>!cart.some(s=>s.type===i));
  if(type<0)return '都买齐啦，往街尽头的喷泉走！';
  const target=shops[type*2];
  const delta=target.z-me.p.position.z;
  if(Math.abs(delta)<2.5)return items[type]+'　← ¥'+target.price+'　靠近选购　¥'+shops[type*2+1].price+' →';
  return items[type]+'在'+(delta>0?'身后，往回走 ↓':'前方，沿街走 ↑');
}
function action(){
  if(photo)return;
  if(!near){
    if(cart.length===3&&me.p.position.z<-19.6){takePhoto();return}
    say(hint());return;
  }
  const old=cart.find(s=>s.type===near.type);
  if(old===near){
    cart=cart.filter(s=>s!==near);say('已退回 ¥'+near.price+'，再看看另一家。');
  }else{
    const next=cart.filter(s=>s!==old).concat(near);
    const cost=next.reduce((sum,s)=>sum+s.price,0);
    if(cost>300){say('还差 ¥'+(cost-300)+'，回店退货或去对面换便宜款。');return}
    cart=next;
    say(cart.length===3?'朋友：齐啦！去街尾喷泉拍张照吧。':(old?'换购成功！':'拿下！')+hint());
  }
  update();
}
function takePhoto(){
  photo=true;keys.clear();
  [me,friend].forEach((v,i)=>{
    v.p.position.set(i? .52:-.52,0,-20.6);
    v.body.rotation.y=i?-.17:.17;v.body.position.y=0;
    v.legs.forEach(l=>l.rotation.x=0);
  });
  camera.aspect=1.5;camera.updateProjectionMatrix();
  camera.position.set(0,1.56,-16.55);camera.lookAt(0,1.36,-20.6);
  renderer.setSize(1200/renderer.getPixelRatio(),800/renderer.getPixelRatio(),false);renderer.render(scene,camera);
  const url=renderer.domElement.toDataURL('image/jpeg',.94);
  $('shot').src=url;$('save').href=url;
  $('receipt').textContent='两个人的奥莱日 · 共花 ¥'+total()+' · 还剩 ¥'+(300-total());
  $('photo').hidden=false;
}
function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
}
$('again').onclick=()=>{resize();reset()};
$('action').onclick=action;
window.addEventListener('resize',()=>{if(!photo)resize()});
window.addEventListener('keydown',e=>{
  if(photo)return;
  if(e.code==='Space'||e.code==='KeyE'){e.preventDefault();if(!e.repeat)action();return}
  keys.add(e.code);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
const stick=$('stick');
function center(){pad.x=pad.z=0;stick.firstChild.style.transform=''}
function steer(e){
  if(!stick.hasPointerCapture(e.pointerId))return;
  const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2;
  const len=Math.max(34,Math.hypot(x,z));
  pad.x=x/len;pad.z=z/len;
  stick.firstChild.style.transform='translate('+pad.x*34+'px,'+pad.z*34+'px)';
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steer(e)};
stick.onpointermove=steer;stick.onlostpointercapture=center;
window.addEventListener('blur',()=>{keys.clear();center()});
function axis(a,b){return Number(keys.has('Key'+a)||keys.has('Arrow'+b))}
function walk(v,dx,dz,dt){
  const speed=Math.hypot(dx,dz);
  if(speed>.02)v.body.rotation.y=Math.atan2(dx,dz);
  v.p.position.x=THREE.MathUtils.clamp(v.p.position.x+dx*dt,-4,4);
  v.p.position.z=THREE.MathUtils.clamp(v.p.position.z+dz*dt,-21,6);
  const strength=Math.min(1,speed/3);
  v.legs.forEach((leg,i)=>leg.rotation.x=(i?1:-1)*Math.sin(phase)*strength*.62);
  v.body.position.y=Math.abs(Math.sin(phase))*.08*strength;
}
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(photo)return;
  const x=axis('D','Right')-axis('A','Left')+pad.x,z=axis('S','Down')-axis('W','Up')+pad.z;
  const speed=4.9/Math.max(1,Math.hypot(x,z));
  phase+=dt*11;
  walk(me,x*speed,z*speed,dt);
  const pos=me.p.position,other=friend.p.position;
  const side=pos.x>1?-1:1;
  walk(friend,(pos.x+side*1.14-other.x)*6,(pos.z+.36-other.z)*6,dt);
  if(Math.hypot(pos.x+side*1.14-other.x,pos.z+.36-other.z)<.08)friend.body.rotation.y=me.body.rotation.y;
  near=shops.find(s=>Math.abs(pos.z-s.z)<2.55&&pos.x*s.side>2.05);
  const ready=cart.length===3&&pos.z<-19.6;
  const old=near&&cart.find(s=>s.type===near.type);
  const text=near?(old===near?'退货':old?'换购':'购买')+' '+items[near.type]+' ¥'+near.price:ready?'一起合影':'查看路线';
  if($('action').textContent!==text)$('action').textContent=text;
  if(now>messageUntil)$('note').textContent=near?near.name+' · '+(old===near?'已在购物袋里':items[near.type]+' ¥'+near.price):ready?'朋友：看镜头，三、二、一！':hint();
  drops.forEach((d,i)=>{
    const f=(now*.00079+i/72)%1,a=i*Math.PI/6;
    d.position.set(Math.cos(a)*f*2,2.25+f*4-5.6*f*f,-24+Math.sin(a)*f*2);
  });
  const narrow=camera.aspect<1;
  camera.position.set(pos.x*.57,narrow?6.6:4.65,pos.z+(narrow?9.3:6.5));
  camera.lookAt(pos.x*.65,.95,pos.z-(narrow?2.2:3.4));
  renderer.render(scene,camera);
}
reset();requestAnimationFrame(frame);
