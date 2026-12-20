'use strict';
const $ = id => document.getElementById(id);
const names = ['红砖机械师','雪地邮差','日常青年'];
const files = ['mechanic','courier','everyday'];
const images = [];
// Each array is one encounter. Uppercase opponents are street bosses.
const stages = [
  {name:'铜锣夜市', waves:['bb'], tip:'靠近后连按 J 出拳，K 踢得更远'},
  {name:'机修后巷', waves:['gb','bg'], tip:'蓝盾挡拳，先用 K 踢破盾'},
  {name:'东岸码头', waves:['br','R'], tip:'冲锋红线锁定后，上下换线再回击'},
  {name:'末班站台', waves:['rr','grb'], tip:'避开冲锋路线，趁对手刹车时追击'},
  {name:'配电屋顶', waves:['sb','sg'], tip:'金色地波掠过脚下时按 L 跳跃'},
  {name:'午夜舞厅', waves:['gbg','S'], tip:'破盾后用快拳追击，当心首领的连续地波'},
  {name:'风暴大桥', waves:['rs','brg','sr'], tip:'红线换线，金波起跳，优先解决发波手'},
  {name:'天际拳馆', waves:['gsr','X'], tip:'拳王会交替冲锋和发波，半血后连续出招'}
];
const classes = {
  b:{hp:4,speed:36,color:'#ff856c',hue:102},
  g:{hp:6,speed:32,color:'#5ce9ff',hue:175},
  r:{hp:5,speed:49,color:'#ff4268',hue:318},
  s:{hp:5,speed:31,color:'#ffd43f',hue:38},
  R:{hp:14,speed:54,color:'#ff4773',hue:327,name:'铁轨'},
  S:{hp:16,speed:42,color:'#ffd65a',hue:40,name:'音爆'},
  X:{hp:26,speed:56,color:'#ff72f7',hue:265,name:'夜枭'}
};
let chosen=0, stage=0, wave=0, mode='menu', points=0, entryPoints=0;
let hero, mobs=[], pulses=[], sparks=[], entrance=0, freeze=0, combo=0, streak=0;
let buffered='', bufferTime=0, last=performance.now(), nextSpawn=0, muted=false;
const keys=new Set(), touches=new Map();
const progressKey='neon-brawl.unlocked.v1';
let unlocked=0;
try {
  const saved=Number(localStorage.getItem(progressKey));
  if(Number.isInteger(saved))unlocked=clamp(saved,0,stages.length);
} catch {}
const sounds={start:new Audio('./confirm_01.wav'),clear:new Audio('./success_01.wav')};
let audio;
function cue(name){
  if(muted)return;
  const player=sounds[name];
  player.currentTime=0;
  player.volume=.35;
  player.play().catch(()=>{});
}
function hitSound(frequency){
  if(!audio || muted)return;
  const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
  osc.type='triangle';
  osc.frequency.setValueAtTime(frequency,t);
  osc.frequency.exponentialRampToValueAtTime(38,t+.095);
  gain.gain.setValueAtTime(.19,t);
  gain.gain.exponentialRampToValueAtTime(.001,t+.12);
  osc.connect(gain).connect(audio.destination);
  osc.start();osc.stop(t+.13);
}

function fighter(x,y,id,type=''){
  const stats=classes[type];
  return {x,y,id,type,dir:type?-1:1,hp:stats?.hp??100,boss:!!stats?.name,
    cd:0,pose:0,flash:0,z:0,vz:0,walking:false,attack:'',wind:0,
    guard:type==='g',dash:0,rest:0,turn:0,chain:0};
}
function clearInput(){
  keys.clear();
  touches.clear();
  for(const b of document.querySelectorAll('[data-k]'))b.classList.remove('active');
  buffered='';
}
function panel(state,title,description,primary,secondary){
  mode=state;
  clearInput();
  $('panel').hidden=false;
  $('roles').hidden=state!=='menu';
  $('levels').hidden=state!=='select';
  $('hud').hidden=true;
  $('tip').hidden=true;
  $('pad').hidden=true;
  $('pause').disabled=state!=='paused';
  $('pause').textContent=state==='paused'?'继续':'暂停';
  $('tag').textContent=['menu','select'].includes(state)?'NIGHT SHIFT  /  八街区':'街区 0'+(stage+1)+'  /  '+stages[stage].name;
  $('title').textContent=title;
  $('desc').textContent=description;
  $('go').textContent=primary;
  $('other').textContent=secondary;
}
function menu(){
  stage=0;cam=0;
  panel('menu','霓虹双拳','选好搭档，从铜锣夜市一路打到天际拳馆。','开始闯关','选择关卡');
}
function selectLevel(){
  stage=Math.min(unlocked,stages.length-1);
  cam=0;
  panel('select','选择街区','','进入街区','返回选人');
  $('levels').replaceChildren();
  stages.forEach((level,i)=>{
    const b=document.createElement('button');
    b.disabled=i>unlocked;
    b.innerHTML='<b>'+(i<unlocked?'✓ ':b.disabled?'锁定 ':'')+'0'+(i+1)+'</b>'+level.name;
    b.onclick=()=>{
      stage=i;
      [...$('levels').children].forEach((el,n)=>el.setAttribute('aria-pressed',String(n===i)));
      $('desc').textContent=level.tip;
    };
    $('levels').append(b);
  });
  $('levels').children[stage].click();
}
function spawn(){
  const group=stages[stage].waves[wave];
  const edge=hero.x+Math.min(166,W*.52);
  mobs=[...group].map((type,i)=>{
    const left=wave>0&&i===1&&hero.x>122;
    const spawnX=left?hero.x-105:Math.min(edge+i*39,arenaEnd()-12);
    const e=fighter(spawnX,194+(i*21+stage*8)%38,(chosen+1+i%2)%3,type);
    e.cd=.45+i*.35;
    return e;
  });
  nextSpawn=0;
}
function play(){
  clearInput();
  mode='play';last=performance.now();
  $('panel').hidden=true;
  $('hud').hidden=false;
  $('pad').hidden=false;
  $('pause').disabled=false;
  $('pause').textContent='暂停';
  hud();
}
function begin(index,score=0){
  try{
    audio??=new AudioContext();
    audio.resume().catch(()=>{});
  }catch{}
  cue('start');
  stage=index;wave=0;points=entryPoints=score;
  cam=freeze=combo=streak=0;
  pulses=[];sparks=[];
  hero=fighter(55,209,chosen);
  entrance=3.2;
  spawn();play();
}
function pause(){
  if(mode==='play')panel('paused','街机暂停',stages[stage].tip,'继续闯关','返回选人');
  else if(mode==='paused')play();
}
function cleared(){
  unlocked=Math.max(unlocked,stage+1);
  try{localStorage.setItem(progressKey,String(unlocked))}catch{}
  cue('clear');
  const final=stage===stages.length-1;
  const msg=final?'八街区全部通关':'下一站 · '+stages[stage+1].name;
  panel(final?'won':'clear',final?'街区已夺回':'街区肃清',msg+'　得分 '+points,final?'再战一轮':'前往下一关','选择关卡');
}
$('go').onclick=()=>{
  if(mode==='paused')play();
  else if(mode==='clear')begin(stage+1,points);
  else if(mode==='lost')begin(stage,entryPoints);
  else begin(mode==='select'?stage:0);
};
$('other').onclick=()=>['select','paused'].includes(mode)?menu():selectLevel();
$('pause').onclick=pause;
$('sound').onclick=()=>{
  muted=!muted;
  $('sound').textContent=muted?'音效 关':'音效 开';
  Object.values(sounds).forEach(s=>s.muted=muted);
  cue('start');
};

function effect(a,label,color){
  sparks.push({x:a.x,y:a.y-39,t:.28,label,color});
}
function damage(amount){
  if(hero.flash||!hero.hp)return;
  hero.hp=Math.max(0,hero.hp-amount);
  hero.flash=.75;
  combo=0;
  hitSound(100);
  effect(hero,'-'+amount,'#ff7783');
}
function attack(k){
  if(mode!=='play')return;
  if(k==='l'){
    if(!hero.z&&!hero.vz)hero.vz=198;
    return;
  }
  if(hero.cd>0){
    if(hero.cd<.15){buffered=k;bufferTime=.17}
    return;
  }
  buffered='';
  const kick=k==='k';
  hero.attack=k;hero.pose=kick?.21:.14;hero.cd=kick?.46:.225;
  for(const e of mobs){
    const dx=(e.x-hero.x)*hero.dir;
    if(dx< -6||dx>(kick?52:41)||Math.abs(e.y-hero.y)>16||hero.z>29)continue;
    if(e.guard&&!kick){
      effect(e,'踢破盾','#7ffaff');
      hitSound(690);
      continue;
    }
    const broken=e.guard;
    e.guard=false;
    combo++;streak=.88;
    const amount=Math.min(e.hp,kick||combo%3===0?2:1);
    e.hp-=amount;
    points+=amount*50+(e.hp===0?200:0);
    e.flash=.14;
    // A committed rush or wave keeps its direction and timing through hits.
    if(!e.dash&&!e.wind&&!e.rest){
      e.x=clamp(e.x+hero.dir*(kick?13:5),14,arenaEnd());
      if(!e.boss)e.cd=Math.max(e.cd,.32);
    }else if(e.attack==='punch'&&e.wind&&!e.boss){
      e.wind=0;e.cd=.44;
    }
    effect(e,broken?'破盾':combo>=3?combo+' HIT':'',broken?'#6dfaff':'#ffdb70');
    freeze=kick?.059:.037;
    hitSound(kick?158:245);
  }
  mobs=mobs.filter(e=>e.hp>0);
}
const arenaEnd=()=>Math.max(W*.83,355)+wave*150;
function windUp(e,kind){
  e.attack=kind;
  e.wind=kind==='punch'?.47:kind==='rush'?.78:.87;
  e.walking=false;
  e.turn++;
}
function recover(e){
  e.rest=e.boss?1.12:.81;
  e.cd=e.rest+.1;
  e.chain=0;
}
function enemyStep(e,dt){
  const dx=hero.x-e.x,dy=hero.y-e.y;
  const distance=Math.abs(dx),lane=Math.abs(dy);
  const stats=classes[e.type];
  e.walking=false;
  if(e.wind>0){
    e.wind=Math.max(0,e.wind-dt);
    if(e.wind)return;
    e.pose=.19;
    if(e.attack==='rush'){
      e.dash=.53;
    }else if(e.attack==='wave'){
      const burst=e.type==='S'||(e.type==='X'&&e.hp<=13);
      for(const dir of [-1,1]){
        pulses.push({x:e.x,dir,age:0});
        if(burst)pulses.push({x:e.x,dir,age:-.94});
      }
      recover(e);
    }else{
      if(distance<36&&lane<14&&hero.z<13&&dx*e.dir>=-6)damage(e.boss?16:9);
      e.cd=1.05;
    }
    return;
  }
  if(e.dash>0){
    e.x=clamp(e.x+e.dir*295*dt,14,arenaEnd());
    if(Math.abs(e.x-hero.x)<22&&lane<13&&hero.z<26)damage(e.boss?20:14);
    e.dash=Math.max(0,e.dash-dt);
    if(!e.dash||e.x<=14||e.x>=arenaEnd()){
      e.dash=0;
      if(e.type==='X'&&e.hp<=13&&!e.chain){
        e.chain=1;e.dir=e.x>hero.x?-1:1;
        e.wind=.54;
      }else recover(e);
    }
    return;
  }
  if(e.rest||(!e.boss&&e.flash))return;
  e.dir=dx<0?-1:1;
  const special=e.type==='X'?(e.turn%2?'wave':'rush'):e.type.toLowerCase();
  const rush=special==='r'||special==='rush';
  const waveUser=special==='s'||special==='wave';
  if(!e.cd&&distance<Math.min(W*.54,148)){
    if(waveUser){windUp(e,'wave');return}
    if(rush&&lane<11){windUp(e,'rush');return}
    if(!rush&&distance<31&&lane<12){windUp(e,'punch');return}
  }
  const speed=stats.speed+stage*1.6;
  if(distance>(waveUser?87:24)){
    e.x+=e.dir*speed*dt;
    e.walking=true;
  }
  e.y+=clamp(dy,-27*dt,27*dt);
}

function hud(){
  $('label').textContent=(stage+1)+'/8 '+stages[stage].name+'　'+(wave+1)+'/'+stages[stage].waves.length+' 波';
  $('hp').firstElementChild.style.width=hero.hp+'%';
  $('score').textContent=String(points).padStart(5,'0')+' 分';
  $('tip').hidden=entrance<=0&&!nextSpawn;
  const tip=stages[stage].tip.replace('J 出拳','拳键').replace('K 踢得更远','踢键打得更远').replace('K 踢破盾','踢键破盾').replace('L 跳跃','跳键');
  $('tip').textContent=nextSpawn?'下一波即将抵达':matchMedia('(pointer:coarse)').matches?tip:stages[stage].tip;
}
function update(dt){
  if(freeze>0){freeze-=dt;return}
  entrance-=dt;streak-=dt;bufferTime-=dt;
  if(streak<=0)combo=0;
  const dx=Number(keys.has('d'))-Number(keys.has('a'));
  const dy=Number(keys.has('s'))-Number(keys.has('w'));
  const len=Math.hypot(dx,dy)||1;
  hero.walking=!!(dx||dy);
  if(dx)hero.dir=dx;
  hero.x=clamp(hero.x+dx*107*dt/len,14,arenaEnd());
  hero.y=clamp(hero.y+dy*69*dt/len,179,235);
  hero.z=Math.max(0,hero.z+hero.vz*dt);
  hero.vz=hero.z?hero.vz-570*dt:0;
  for(const a of [hero,...mobs]){
    for(const k of ['cd','pose','flash','rest'])a[k]=Math.max(0,a[k]-dt);
  }
  if(buffered&&bufferTime>0&&!hero.cd)attack(buffered);
  for(const e of mobs)enemyStep(e,dt);
  for(const p of pulses){
    p.age+=dt;
    if(p.age<0)continue;
    p.x+=p.dir*145*dt;
    if(Math.abs(p.x-hero.x)<10&&hero.z<12)damage(14);
  }
  pulses=pulses.filter(p=>p.x>=0&&p.x<arenaEnd()+30);
  for(const s of sparks)s.t-=dt;
  sparks=sparks.filter(s=>s.t>0);
  cam=clamp(hero.x-W*.45,0,Math.max(0,arenaEnd()-W+35));
  if(!hero.hp){
    panel('lost','倒地了','得分 '+points+' · '+stages[stage].tip,'重试本关','选择关卡');
    return;
  }
  if(!mobs.length){
    pulses=[];
    if(wave===stages[stage].waves.length-1){cleared();return}
    if(!nextSpawn)nextSpawn=1.2;
    nextSpawn-=dt;
    if(nextSpawn<=0){
      wave++;
      hero.hp=Math.min(100,hero.hp+10);
      spawn();
    }
  }
  hud();
}

function drawFighter(a){
  const size=a.boss?93:76;
  const x=Math.round(a.x-cam), y=Math.round(a.y);
  const row=a.z?3:a.pose||a.wind?0:a.walking||a.dash?2:0;
  const col=a.pose||a.wind?3:Math.floor(time*(a.walking?10:3))%(row?4:2);
  const img=images[a.id],stats=classes[a.type];
  rect(x-15,y-2,30,4,'#17172d');
  if(a.dash)rect(x-a.dir*38,y-26,38*a.dir,3,'#ff5577');
  g.save();
  g.translate(x,y-a.z);
  g.scale(a.dir,1);
  if(a.flash>0&&Math.floor(a.flash*18)%2===0)g.globalAlpha=.45;
  if(stats)g.filter='hue-rotate('+stats.hue+'deg) saturate(1.4)';
  if(a.rest)g.translate(0,4);
  if(img.naturalWidth)g.drawImage(img,col*128,row*128,128,128,-size/2,-size*.89,size,size);
  g.filter='none';
  if(a.pose){
    const kick=a.attack==='k', reach=kick?36:27, h=kick?-19:-33;
    rect(3,h,reach,6,kick?'#4e425f':'#cc734b');
    rect(reach,h-1,9,7,kick?'#1c1b38':'#ffb17b');
    rect(reach+11,h,7,2,'#ffe3a6');
  }
  if(a.guard){
    rect(8,-42,13,28,'#5ceaff');
    rect(10,-40,9,24,'#225884');
    word('盾',10,-24,9,'#ffffff');
  }
  g.restore();
  const top=y-size*.87-3;
  if(stats){
    const width=a.boss?48:25;
    rect(x-width/2-1,top-1,width+2,5,'#15122b');
    rect(x-width/2,top,width*a.hp/stats.hp,3,stats.color);
    if(a.boss)word(stats.name,x,top-5,10,'#fff0bf','center');
    if(a.wind)word('!',x+16,y-44,17,'#ffdd70');
    if(a.rest)word('···',x,y-54,13,'#ffe988','center');
    if(x<0||x>W)word(x<0?'◀':'▶',clamp(x,9,W-9),y-30,12,stats.color,'center');
  }else{
    word('1P',x,top-3-a.z,11,'#72ffdb','center');
    rect(x-9,y+2,18,2,'#72ffdb');
  }
}
function drawWarnings(){
  for(const e of mobs){
    if(!e.wind)continue;
    const x=e.x-cam;
    if(e.attack==='rush'){
      const length=e.dir*156;
      rect(x,e.y-13,length,26,'#ff214451');
      for(const y of [e.y-13,e.y+12])rect(x,y,length,1,'#ff5c69');
      for(let i=20;i<150;i+=27)word(e.dir>0?'»':'«',x+e.dir*i,e.y+5,15,'#ff9c77','center');
    }else if(e.attack==='wave'){
      rect(x-6,173,12,68,'#ffe85370');
      word('跳 ↑',x,157,12,'#ffeb76','center');
    }
  }
  for(const p of pulses)if(p.age>=0){
    rect(p.x-cam-8,172,16,68,'#ffba3a66');
    rect(p.x-cam-2,172,4,68,'#fff79b');
    for(let j=0;j<6;j++)rect(p.x-cam-6,174+j*12,12,3,'#ff933a');
  }
}
function frame(now){
  let dt=clamp((now-last)/1000,0,.1);
  last=now;
  const preview=mode==='menu'||mode==='select';
  if(mode==='play'||preview)time+=dt;
  while(dt>0&&mode==='play'){
    const step=Math.min(dt,1/60);
    update(step);
    dt-=step;
  }
  street(stage);
  if(preview){
    const left=fighter(W*.69,214,chosen);
    const right=fighter(W*.87,207,(chosen+1)%3,'b');
    left.walking=right.walking=true;
    drawFighter(left);drawFighter(right);
  }else{
    drawWarnings();
    [...mobs,hero].sort((a,b)=>a.y-b.y).forEach(drawFighter);
    for(const s of sparks){
      const x=s.x-cam,y=s.y-(.28-s.t)*50;
      word('✦',x,y,18,s.color,'center');
      word(s.label,x,y-15,11,s.color,'center');
    }
  }
  requestAnimationFrame(frame);
}
files.forEach((file,i)=>{
  const img=new Image();
  img.src='../assets/'+file+'.png';
  images.push(img);
  const b=document.createElement('button');
  b.innerHTML='<i></i>'+names[i];
  b.firstElementChild.style.backgroundImage='url('+img.src+')';
  b.setAttribute('aria-pressed',String(i===0));
  b.onclick=()=>{
    chosen=i;
    [...$('roles').children].forEach((el,n)=>el.setAttribute('aria-pressed',String(n===i)));
  };
  $('roles').append(b);
});
const bind=k=>({ArrowLeft:'a',ArrowRight:'d',ArrowUp:'w',ArrowDown:'s'}[k]||k.toLowerCase());
function down(k){
  keys.add(k);
  if(['j','k','l'].includes(k))attack(k);
}
window.onkeydown=e=>{
  if(e.key==='Escape'&&!e.repeat)pause();
  const k=bind(e.key);
  if(mode==='play'&&/^[wasdjkl]$/.test(k)){
    e.preventDefault();
    if(!e.repeat)down(k);
  }
};
window.onkeyup=e=>keys.delete(bind(e.key));
window.onblur=()=>{if(mode==='play')pause()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause()});
for(const b of document.querySelectorAll('[data-k]')){
  b.onpointerdown=e=>{
    e.preventDefault();
    if(mode!=='play')return;
    b.setPointerCapture(e.pointerId);
    touches.set(e.pointerId,b.dataset.k);
    b.classList.add('active');
    down(b.dataset.k);
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
    if(!touches.delete(e.pointerId))return;
    if(![...touches.values()].includes(b.dataset.k)){
      keys.delete(b.dataset.k);
      b.classList.remove('active');
    }
  };
  b.oncontextmenu=e=>e.preventDefault();
}
menu();
requestAnimationFrame(frame);

