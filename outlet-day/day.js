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
  shop.original=price;
  shop.tag=label(sign,'¥'+price,0,1.29,.072,1.86,.46,'#cc4339','#fff9eb');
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
const keys=new Set();
const stick=$('stick');
const pad={x:0,z:0};
const pos=me.p.position;
const buddy=friend.p.position;
const clamp=THREE.MathUtils.clamp;
const lanes=[-3,-11,-18.6];
const crowd=lanes.map((z,i)=>{
  const person=visitor([0x4e9c9a,0x7681c7,0x6c9f58][i],0x50372a,i!==1);
  person.p.scale.setScalar(.89);
  person.p.position.z=z;
  return person;
});
const vouchers=Array.from({length:6},(_,i)=>{
  const token=group(scene);
  box(token,gold,0,0,0,.87,.53,.1);
  label(token,'¥10',0,0,.055,.8,.41,'#ffca4a','#743321');
  oval(token,0xb18350,0,-.64,0,.6,.04,.34);
  return {token,z:2.65-i*3.9};
});
let mode='menu',beforePause,limit=45,remaining,cart,near,challenge,errand;
let last=performance.now(),clock=0,phase=0,messageUntil=0;
let bonus,collisions,dashLeft,cooldown,stagger,immunity,helperUsed;
let dashX,dashZ;
const audioContext=window.AudioContext||window.webkitAudioContext;
let audio;
function chime(high){
  if(!audio)return;
  const osc=audio.createOscillator(),gain=audio.createGain();
  const t=audio.currentTime;
  osc.frequency.setValueAtTime(high?620:195,t);
  osc.frequency.exponentialRampToValueAtTime(high?980:90,t+.12);
  gain.gain.setValueAtTime(.042,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.19);
  osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(t+.2);
}
function record(duration,score=0){
  try{
    const key='outlet-best-'+duration;
    const best=Number(localStorage.getItem(key))||0;
    if(score>best)localStorage.setItem(key,String(score));
    return best;
  }catch{return 0}
}
function clearInput(){
  keys.clear();pad.x=pad.z=0;stick.firstChild.style.transform='';
}
function setMode(next){
  clearInput();mode=next;
  for(const id of ['menu','game','photo'])$(id).hidden=next!==id;
  $('break').hidden=next!=='pause'&&next!=='lost';
  for(const id of ['controls','stick','action','note','task'])$(id).hidden=next!=='street';
  $('help').hidden=next!=='street'||!limit;
  $('clock').hidden=!limit||!['street','game'].includes(next);
  $('cash').hidden=next==='menu';
  $('pause').hidden=!['street','game'].includes(next);
  last=performance.now();
}
function total(){return cart.reduce((sum,s)=>sum+s.price,0)}
function budget(){return limit===25?220:limit===45?250:300}
function balance(){return budget()+bonus-total()}
function points(){
  return cart.reduce((sum,item)=>sum+item.points,0)+bonus*4;
}
function update(){
  $('cash').textContent='余额 ¥'+balance();
  $('task').innerHTML='<b>心愿单　'+cart.length+'/3</b>'+items.map((name,i)=>{
    const item=cart.find(s=>s.type===i);bags[i].visible=!!item;
    return (item?'✓ ':'○ ')+name+(item?'　¥'+item.price:'');
  }).join('<br>')+(limit?'<br><em>金券 +¥'+bonus+'</em>':'');
  const score=points()+' 分';
  if(limit&&$('points').textContent!==score&&points()>0){
    $('clock').animate([{scale:'1'},{scale:'1.1',background:'#128375'},{scale:'1'}],{duration:320});
  }
  $('points').textContent=score;
  $('help').disabled=helperUsed;
  $('help').textContent=errand?'搭子出发了':helperUsed?'已帮忙':'搭子捡券 · Q';
}
function say(text,seconds=2){
  $('note').textContent=text;messageUntil=clock+seconds;
}
function refreshPrices(){
  for(let i=0;i<shops.length;i+=2){
    const pair=shops.slice(i,i+2);
    const prices=pair.map(s=>s.original);
    if(limit&&Math.random()<.5)prices.reverse();
    pair.forEach((shop,k)=>{
      shop.price=prices[k];
      shop.favorite=!!limit&&shop.price>prices[1-k];
      const map=shop.tag.material.map,c=map.image,a=c.getContext('2d');
      a.fillStyle=shop.favorite?'#973d6b':'#cc4339';a.fillRect(0,0,c.width,c.height);
      a.fillStyle='#fff9eb';a.fillText((shop.favorite?'♥ ':'')+'¥'+shop.price,384,99,700);
      map.needsUpdate=true;
    });
  }
}
function reset(seconds){
  limit=seconds;remaining=limit;cart=[];near=challenge=errand=null;
  clock=phase=bonus=collisions=dashLeft=cooldown=stagger=immunity=0;
  helperUsed=false;pos.set(-.65,0,4);buddy.set(.65,0,4.28);
  me.body.rotation.y=friend.body.rotation.y=Math.PI;
  for(const person of [me,friend]){
    person.body.position.y=0;person.legs.forEach(leg=>leg.rotation.x=0);
  }
  refreshPrices();
  for(const v of vouchers){
    v.token.visible=!!limit;
    v.token.position.set((Math.random()-.5)*6,.8,v.z);
  }
  for(const person of crowd){
    person.p.visible=!!limit;person.offset=Math.random()*Math.PI*2;
  }
  setMode('street');resize();update();updateClock();
  say(limit?'捡金券加 ¥10，粉色 ♥ 是搭子心选，多得 120 分！':'咱俩有 ¥300，先去两边看看包吧！',3.5);
  streetUI();
}
function menu(){
  reset(0);setMode('menu');
  me.body.rotation.y=.18;
  friend.body.rotation.y=-.18;
  $('best').textContent='最佳成绩　普通 '+record(45)+' 分　·　高手 '+record(25)+' 分';
}
function start(seconds){
  if(audioContext&&!audio)audio=new audioContext();
  audio?.resume();reset(seconds);
}
function updateClock(){
  $('time').textContent=Math.ceil(remaining)+' 秒';
  $('clock').classList.toggle('urgent',remaining<=10);
}
function pause(){
  if(!['street','game'].includes(mode))return;
  beforePause=mode;setMode('pause');
  $('breakTitle').textContent='歇一歇';
  $('summary').textContent=limit?'靠近价牌挑战，空格冲刺可穿过人群。Q 让搭子帮捡一次金券。每剩 1 秒加 10 分，余额每元加 1 分。':'靠近价牌选购，再次互动可以退货。';
  $('resume').hidden=false;
}
function lose(){
  setMode('lost');chime(false);
  $('breakTitle').textContent='打烊啦！';
  $('summary').textContent='买齐 '+cart.length+'/3 件 · '+points()+' 分 · '+(cart.length===3?'差一点！下次买完冲去喷泉合影。':'试试空格冲刺穿过人群，搭子也能帮你捡券。');
  $('resume').hidden=true;
}
function collect(v){
  if(!v.token.visible)return;
  v.token.visible=false;bonus+=10;
  const sent=errand===v;
  if(sent)errand=null;
  chime(true);update();say(sent?'搭子：帮你拿到 ¥10 券了！':'捡到金券！余额 +¥10　积分 +40',1.3);
}
function sendFriend(){
  if(mode!=='street'||!limit||helperUsed)return;
  const available=vouchers.filter(v=>v.token.visible);
  if(!available.length){say('金券已经捡完啦！');return}
  errand=available.sort((a,b)=>a.token.position.distanceTo(buddy)-b.token.position.distanceTo(buddy))[0];
  helperUsed=true;update();say('搭子：你先逛，我去拿券！');
}
function hint(){
  const type=items.findIndex((_,i)=>!cart.some(s=>s.type===i));
  if(type<0)return '都买齐啦，往街尽头的喷泉走 ↑';
  const left=shops[type*2],right=shops[type*2+1],delta=left.z-pos.z;
  if(Math.abs(delta)<2.55)return items[type]+'　← ¥'+left.price+'　靠近选购　¥'+right.price+' →';
  return items[type]+'在'+(delta>0?'身后，往回走 ↓':'前方，沿街走 ↑');
}
function atFountain(){return cart.length===3&&pos.z<-19.6}
function streetUI(){
  near=shops.find(s=>Math.abs(pos.z-s.z)<2.55&&pos.x*s.side>2.05);
  const old=near&&cart.find(s=>s.type===near.type);
  let text=limit?(cooldown>0?'冲刺 '+cooldown.toFixed(1)+'s':'冲刺'):'查看路线';
  if(atFountain())text='一起合影';
  if(near){
    const verb=old?.shop===near?'退货':old?'换购':limit?'挑战':'购买';
    text=verb+' '+items[near.type]+' ¥'+(old?.shop===near?old.price:near.price);
  }
  if($('action').textContent!==text)$('action').textContent=text;
  if(clock>=messageUntil){
    const note=near?near.name+(near.favorite?' · 心选 +120 分':'')+(limit?' · 过关价 ¥'+(near.price-discounts[near.type]):''):atFountain()?'看镜头，三、二、一！':hint();
    if($('note').textContent!==note)$('note').textContent=note;
  }
}
function action(){
  if(mode==='game'){if(challenge.shop.type!==1)playRound();return}
  if(mode!=='street')return;
  if(atFountain()){takePhoto();return}
  if(!near){
    if(!limit){say(hint());return}
    if(cooldown>0)return;
    const {x,z}=direction();
    dashX=x;dashZ=x||z?z:-1;
    dashLeft=.24;cooldown=2.4;stagger=0;
    say('冲刺！可以穿过人群',.75);return;
  }
  const old=cart.find(item=>item.type===near.type);
  if(old?.shop===near){
    cart=cart.filter(item=>item!==old);update();say('已退回 ¥'+old.price+'，可以重新选。');streetUI();return;
  }
  if(!limit){buy(near,0,0);return}
  if(balance()+(old?.price||0)<near.price-discounts[near.type]){
    say('折后仍超预算，去对面看看或捡金券！');return;
  }
  beginGame(near);
}
const discounts=[20,30,10];
function buy(shop,discount,extra){
  const price=shop.price-discount;
  const next=cart.filter(s=>s.type!==shop.type);
  if(next.reduce((sum,s)=>sum+s.price,0)+price>budget()+bonus){
    say('还超预算，换便宜款或回原店退货。');return;
  }
  const score=200+(shop.favorite?120:0)+extra;
  cart=next.concat({shop,type:shop.type,price,points:score});
  chime(true);update();streetUI();
  say(items[shop.type]+' ¥'+price+(limit?'　省 ¥'+discount+'　+'+score+' 分':'')+(cart.length===3?'　去喷泉合影！':''),2);
}
const arrows=['←','↑','↓','→'];
const arrowCodes=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'];
function beginGame(shop){
  dashLeft=0;
  setMode('game');
  challenge={shop,step:0,misses:0,perfect:0,t:0,offset:Math.random(),center:50};
  const type=shop.type;
  $('shopName').textContent=shop.name+'　/　过关价 ¥'+(shop.price-discounts[type]);
  $('gameTitle').textContent=['抓准折扣','试鞋步伐','双球甜筒'][type];
  $('rule').textContent=[
    '指针进入绿区时锁定，连续命中两轮。金色中心加分。',
    '跟着高亮顺序，按方向键或点下方箭头。',
    '在甜筒正上方落球，再把第二球叠到第一球上。'
  ][type];
  $('hit').hidden=type===1;
  $('hit').textContent=type===0?'锁定 · 空格':'落球 · 空格';
  $('feedback').textContent='全程零失误 +80 分';
  const board=$('board');
  if(type===0){
    board.innerHTML='<div class="track"><div class="zone" id="zone"></div><div class="pin" id="pin"></div></div>';
    moveZone();
  }else if(type===1){
    challenge.sequence=Array.from({length:limit===25?6:4},()=>Math.floor(Math.random()*4));
    board.innerHTML='<div id="pattern"></div><div id="arrows"></div>';
    arrows.forEach((arrow,index)=>{
      const button=document.createElement('button');
      button.textContent=arrow;button.onclick=()=>playRound(index);
      $('arrows').append(button);
    });
    showPattern();
  }else{
    board.innerHTML='<div id="scoops"><div class="cone"></div><div class="scoop" id="pin"></div></div>';
    $('pin').style.background='#f67d8d';
  }
  animateGame(0);
  renderStreet(performance.now());
}
function moveZone(){
  const c=challenge;
  c.radius=limit===25?10:14;
  c.center=(c.step?62:18)+Math.random()*20;
  $('zone').style.left=(c.center-c.radius)+'%';
  $('zone').style.width=c.radius*2+'%';
}
function showPattern(){
  $('pattern').innerHTML=challenge.sequence.map((dir,i)=>{
    const state=i<challenge.step?'done':i===challenge.step?'current':'';
    return '<span class="'+state+'">'+arrows[dir]+'</span>';
  }).join('');
}
function animateGame(dt){
  const c=challenge;
  c.t+=dt;
  if(c.shop.type===1)return;
  const rate=limit===25?1.57:1.1;
  const wave=(c.offset+c.t*rate)%2;
  c.cursor=4+92*(1-Math.abs(wave-1));
  $('pin').style.left=c.cursor+'%';
  if(c.shop.type===2)$('pin').style.bottom=(92+6*Math.sin(c.t*6))+'px';
}
function leaveShop(){
  challenge=null;setMode('street');streetUI();
}
function playRound(dir){
  if(mode!=='game')return;
  const c=challenge,type=c.shop.type;
  const error=Math.abs(c.cursor-c.center);
  const tolerance=type===0?c.radius:(limit===25?6.5:9);
  const correct=type===1?dir===c.sequence[c.step]:error<=tolerance;
  if(!correct){
    c.misses++;chime(false);
    remaining=Math.max(0,remaining-1);updateClock();
    if(remaining===0){lose();return}
    $('feedback').textContent='差一点！扣 1 秒，再试一次';
    return;
  }
  chime(true);c.step++;
  if(type!==1&&error<=tolerance*.22)c.perfect++;
  if(c.step===(type===1?c.sequence.length:2)){
    const extra=(c.misses?0:80)+c.perfect*30;
    leaveShop();buy(c.shop,discounts[type],extra);return;
  }
  if(type===0)moveZone();
  if(type===1)showPattern();
  if(type===2){
    const scoop=document.createElement('div');
    scoop.className='scoop';
    scoop.style.cssText='background:#f67d8d;bottom:37px;left:'+c.cursor+'%';
    $('scoops').append(scoop);
    $('pin').style.background='#86cfa2';
    c.center=c.cursor;c.offset=(c.offset+1)%2;animateGame(0);
  }
  $('feedback').textContent=type===1?'脚步正确！ '+c.step+' / '+c.sequence.length:'漂亮！再来一次';
}
function takePhoto(){
  setMode('photo');
  crowd.forEach(person=>person.p.visible=false);
  vouchers.forEach(v=>v.token.visible=false);
  [me,friend].forEach((v,i)=>{
    v.p.position.set(i ? .55 : -.55,0,-20.6);
    v.body.rotation.y=i?-.17:.17;v.body.position.y=0;
    v.legs.forEach(l=>l.rotation.x=0);
  });
  camera.aspect=1.5;camera.updateProjectionMatrix();
  camera.position.set(0,1.56,-16.55);camera.lookAt(0,1.36,-20.6);
  renderer.setSize(1200/renderer.getPixelRatio(),800/renderer.getPixelRatio(),false);
  renderer.render(scene,camera);
  const url=renderer.domElement.toDataURL('image/jpeg',.94);
  $('shot').src=url;$('save').href=url;
  const score=points()+Math.ceil(remaining)*10+balance();
  const best=limit?record(limit,score):0;
  $('result').textContent=limit?(score>best?'新纪录！':'满载而归！')+score+' 分':'今天，我们满载而归！';
  $('receipt').textContent=limit?'购物与金券 '+points()+' · 时间奖励 '+Math.ceil(remaining)*10+' · 余额 '+balance()+' · 碰撞 '+collisions+' 次':'两个人的奥莱日 · 共花 ¥'+total()+' · 还剩 ¥'+balance();
}
function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
}
$('start').onclick=()=>start(45);
$('hard').onclick=()=>start(25);
$('free').onclick=()=>start(0);
$('again').onclick=$('retry').onclick=()=>reset(limit);
$('quit').onclick=$('modes').onclick=menu;
$('pause').onclick=pause;
$('resume').onclick=()=>setMode(beforePause);
$('action').onclick=action;
$('hit').onclick=()=>playRound();
$('leave').onclick=leaveShop;
$('help').onclick=sendFriend;
window.addEventListener('resize',()=>{
  if(mode!=='photo'){resize();renderStreet(performance.now())}
});
window.addEventListener('keydown',e=>{
  const code=e.code;
  if(code==='KeyP'||code==='Escape'){
    if(e.repeat)return;
    if(mode==='pause')setMode(beforePause);else pause();
    return;
  }
  if(mode!=='street'&&mode!=='game')return;
  if(code==='Space'||code==='KeyE'){
    e.preventDefault();if(!e.repeat)action();return;
  }
  if(code==='KeyQ'){sendFriend();return}
  if(mode==='game'){
    const dir=arrowCodes.indexOf(code);
    if(dir>=0&&challenge.shop.type===1){e.preventDefault();if(!e.repeat)playRound(dir)}
    return;
  }
  keys.add(code);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function steer(e){
  if(!stick.hasPointerCapture(e.pointerId)||mode!=='street')return;
  const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2;
  const len=Math.max(34,Math.hypot(x,z));
  pad.x=x/len;pad.z=z/len;
  stick.firstChild.style.transform='translate('+pad.x*34+'px,'+pad.z*34+'px)';
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steer(e)};
stick.onpointermove=steer;
stick.onlostpointercapture=()=>{pad.x=pad.z=0;stick.firstChild.style.transform=''};
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function axis(a,b){return Number(keys.has('Key'+a)||keys.has('Arrow'+b))}
function direction(){
  const x=axis('D','Right')-axis('A','Left')+pad.x,z=axis('S','Down')-axis('W','Up')+pad.z;
  const length=Math.max(1,Math.hypot(x,z));
  return {x:x/length,z:z/length};
}
function walk(v,dx,dz,dt){
  const speed=Math.hypot(dx,dz);
  if(speed>.02)v.body.rotation.y=Math.atan2(dx,dz);
  v.p.position.x=THREE.MathUtils.clamp(v.p.position.x+dx*dt,-4,4);
  v.p.position.z=THREE.MathUtils.clamp(v.p.position.z+dz*dt,-21,6);
  const strength=Math.min(1,speed/3);
  v.legs.forEach((leg,i)=>leg.rotation.x=(i?1:-1)*Math.sin(phase)*strength*.62);
  v.body.position.y=Math.abs(Math.sin(phase))*.08*strength;
}
function updateStreet(dt){
  phase+=dt*11;
  const {x,z}=direction();
  const speed=stagger>0?1.4:4.9;
  if(dashLeft>0)walk(me,dashX*14,dashZ*14,Math.min(dt,dashLeft));
  else walk(me,x*speed,z*speed,dt);
  const side=pos.x>1?-1:1;
  const targetX=errand?errand.token.position.x:pos.x+side*1.14;
  const targetZ=errand?errand.z:pos.z+.36;
  const dx=targetX-buddy.x,dz=targetZ-buddy.z;
  const follow=Math.min(6,7.5/Math.max(.01,Math.hypot(dx,dz)));
  walk(friend,dx*follow,dz*follow,dt);
  if(Math.hypot(dx,dz)<.08)friend.body.rotation.y=me.body.rotation.y;
  if(limit){
    for(const v of vouchers){
      if(!v.token.visible)continue;
      const p=v.token.position;
      p.y=.78+.13*Math.sin(clock*4+v.z);
      v.token.rotation.y=Math.sin(clock*3+v.z)*.6;
      if(Math.hypot(p.x-pos.x,p.z-pos.z)<.83||Math.hypot(p.x-buddy.x,p.z-buddy.z)<.83)collect(v);
    }
    for(const [i,person] of crowd.entries()){
      const angle=clock*(limit===25?1.15:.8)+person.offset+i;
      const p=person.p.position;
      p.x=3.95*Math.sin(angle);
      person.body.rotation.y=Math.sign(Math.cos(angle))*Math.PI/2;
      person.legs.forEach((l,j)=>l.rotation.x=Math.sin(phase)*.5*(j?1:-1));
      if(immunity<=0&&dashLeft<=0&&Math.hypot(pos.x-p.x,pos.z-p.z)<.75){
        stagger=.65;immunity=1.6;collisions++;chime(false);
        remaining=Math.max(0,remaining-2);
        say('撞到行人 −2 秒！冲刺可以穿过人群',1.4);
      }
    }
    dashLeft=Math.max(0,dashLeft-dt);
    cooldown=Math.max(0,cooldown-dt);
    stagger=Math.max(0,stagger-dt);
    immunity=Math.max(0,immunity-dt);
  }
  streetUI();
}
function renderStreet(now){
  drops.forEach((d,i)=>{
    const f=(now*.00079+i/72)%1,a=i*Math.PI/6;
    d.position.set(Math.cos(a)*f*2,2.25+f*4-5.6*f*f,-24+Math.sin(a)*f*2);
  });
  const narrow=camera.aspect<1;
  if(mode==='menu'){
    const wide=matchMedia('(min-aspect-ratio:123/100) and (min-width:810px)').matches;
    const distance=wide?Math.max(5,5.9/camera.aspect):Math.max(4.6,2.8/camera.aspect);
    const shift=wide ? -distance*camera.aspect*.23 : 0;
    camera.position.set(shift,2.35,4+distance);
    camera.lookAt(shift,wide ? 1.26 : 1-distance*.19,4);
  }else{
    camera.position.set(pos.x*.57,narrow?6.6:4.65,pos.z+(narrow?9.3:6.5));
    camera.lookAt(pos.x*.65,.95,pos.z-(narrow?2.2:3.4));
  }
  renderer.render(scene,camera);
}
function frame(now){
  requestAnimationFrame(frame);
  const delta=Math.max(0,(now-last)/1000);last=now;
  if(mode==='photo'||mode==='pause'||mode==='lost')return;
  if(mode==='street'||mode==='game'){
    if(limit){
      remaining=Math.max(0,remaining-delta);
      updateClock();
      if(!remaining){lose();return}
    }
    if(mode==='game'){animateGame(delta);return}
    clock+=delta;
    updateStreet(Math.min(.08,delta));
    if(limit&&!remaining){lose();return}
  }
  renderStreet(now);
}
menu();requestAnimationFrame(frame);
