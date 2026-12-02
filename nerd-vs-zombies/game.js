'use strict';
const $=id=>document.getElementById(id);
const lanes=[...document.querySelectorAll('[data-lane]')];
const names=['书脊加固','快速翻页','穿透书签'];
const values=[[2,3,5,7],[.85,.66,.50,.36],[1,2,3,4]];
const cost=[8,16,26];
function fresh(){return {mode:'intro',wave:1,hp:5,credits:0,kills:0,lane:1,playerX:0,level:[1,1,1],foes:[],shots:[],left:0,spawnIn:0,cooldown:0,sinceShot:1};}
let s=fresh(),view,last=performance.now(),clock=0;
function stats(i){return values[i][s.level[i]-1];}
function lane(n){
  if(s.mode!=='fight')return;
  s.lane=Math.max(0,Math.min(2,n));
  lanes.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===s.lane)));
}
function hud(){
  $('wave').textContent=s.wave+' / 5';$('hp').textContent=s.hp;$('credits').textContent=s.credits;
  $('weapon').textContent='书伤 '+stats(0)+' · '+stats(1)+' 秒/投 · 穿 '+stats(2);
  lanes.forEach((btn,i)=>{btn.disabled=s.mode!=='fight';btn.setAttribute('aria-pressed',String(i===s.lane));});
}
function panel(title,body,button){
  $('heading').textContent=title;$('copy').textContent=body;$('action').textContent=button;
  $('shop').replaceChildren();$('veil').hidden=false;hud();
}
function begin(){
  s.mode='fight';s.left=5+s.wave*2;s.spawnIn=.2;s.cooldown=.05;s.shots=[];
  $('veil').hidden=true;hud();
}
function workshop(){
  panel('装订工作台','现有 '+s.credits+' 学分。选择强化项目，余额可带入下一波。','进入第 '+(s.wave+1)+' 波');
  names.forEach((name,i)=>{
    const lv=s.level[i],next=values[i][lv],price=cost[lv-1];
    const btn=document.createElement('button');btn.className='upgrade';btn.disabled=lv===4||s.credits<price;
    const unit=[' 伤害',' 秒/投',' 个目标'][i];
    btn.textContent=name+' Lv.'+lv+'　'+(lv===4?'已满级':stats(i)+' → '+next+unit+'　'+price+' 学分');
    btn.addEventListener('click',()=>buy(i));$('shop').append(btn);
  });
}
function buy(i){
  const lv=s.level[i],price=cost[lv-1];
  if(s.mode!=='shop'||lv>=4||s.credits<price)return;
  s.credits-=price;s.level[i]++;workshop();
}
function complete(){
  s.shots=[];
  if(s.wave===5){s.mode='won';panel('天亮了，图书馆守住了','五波全部结束，共击退 '+s.kills+' 只僵尸，馆门剩余 '+s.hp+' 点耐久。','再守一夜');}
  else{s.mode='shop';s.credits+=4;workshop();}
}
function pause(){if(s.mode!=='fight')return;s.mode='paused';panel('守馆暂停','僵尸和飞行中的书都已停下。','继续守馆');}
function action(){
  if(s.mode==='paused'){s.mode='fight';$('veil').hidden=true;last=performance.now();hud();}
  else if(s.mode==='shop'){s.wave++;begin();}
  else if(['intro','lost','won'].includes(s.mode)){s=fresh();begin();}
}
function makeFoe(kind,lane,z){
  const hp=(kind==='heavy'?7:kind==='runner'?1:2)+Math.floor((s.wave-1)/2);
  return {kind,lane,z,hp,speed:(kind==='heavy'?.86:kind==='runner'?2.05:1.25)+s.wave*.12,offset:Math.random()*6,flash:0};
}
function tick(dt){
  if(s.mode!=='fight')return;
  s.spawnIn-=dt;s.sinceShot+=dt;s.cooldown-=dt;
  if(s.left>0&&s.spawnIn<=0){
    const kind=s.wave>=3&&s.left%4===0?'heavy':s.wave>=2&&s.left%3===0?'runner':'walker';
    s.foes.push(makeFoe(kind,Math.floor(Math.random()*3),-11.8));s.left--;s.spawnIn=Math.max(.65,1.62-s.wave*.14);
  }
  const dest=(s.lane-1)*3.4;
  s.playerX+=Math.sign(dest-s.playerX)*Math.min(Math.abs(dest-s.playerX),dt*15);
  if(s.cooldown<=0&&Math.abs(s.playerX-dest)<.12&&s.foes.some(e=>e.lane===s.lane)){
    s.shots.push({lane:s.lane,z:5.72,power:s.level[0],damage:stats(0),pierce:stats(2),hit:new Set()});
    s.cooldown=stats(1);s.sinceShot=0;
  }
  for(const enemy of s.foes){enemy.z+=dt*enemy.speed;enemy.flash=Math.max(0,enemy.flash-dt);}
  for(const shot of s.shots){
    const from=shot.z;shot.z-=dt*16;
    const hits=s.foes.filter(e=>e.hp>0&&e.lane===shot.lane&&!shot.hit.has(e)&&e.z>=shot.z-.36&&e.z<=from+.36).sort((a,b)=>b.z-a.z);
    for(const e of hits){
      e.hp-=shot.damage;e.flash=.14;shot.hit.add(e);shot.pierce--;
      if(e.hp<=0){s.kills++;s.credits+=e.kind==='heavy'?4:2;hud();}
      if(!shot.pierce)break;
    }
  }
  s.shots=s.shots.filter(b=>b.z>-13&&b.pierce>0);
  for(const e of s.foes)if(e.hp>0&&e.z>=6.8){s.hp=Math.max(0,s.hp-1);hud();}
  s.foes=s.foes.filter(e=>e.hp>0&&e.z<6.8);
  if(s.hp<=0){s.mode='lost';panel('馆门失守','你坚持到了第 '+s.wave+' 波，击退了 '+s.kills+' 只僵尸。','重新守馆');}
  else if(!s.left&&!s.foes.length)complete();
}
lanes.forEach((b,i)=>b.addEventListener('click',()=>lane(i)));
$('action').addEventListener('click',action);
document.addEventListener('keydown',e=>{
 if(e.code==='Escape'){if(s.mode==='paused')action();else pause();return;}
 if(s.mode!=='fight')return;
 if(['ArrowLeft','KeyA','ArrowRight','KeyD','Digit1','Digit2','Digit3'].includes(e.code)){
   e.preventDefault();if(e.repeat)return;
   if(e.code.startsWith('Digit'))lane(Number(e.code.slice(-1))-1);
   else lane(s.lane+(['ArrowLeft','KeyA'].includes(e.code)?-1:1));
 }
});
document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden)pause();});
function frame(now){
  const dt=Math.min(.12,Math.max(0,(now-last)/1000));last=now;
  if(!document.hidden){
    if(s.mode==='intro'||s.mode==='fight')clock+=dt;
    let left=dt;while(left>0){const n=Math.min(.02,left);tick(n);left-=n;}
    view.draw(s,clock);
  }
  requestAnimationFrame(frame);
}
try{
 view=libraryScene($('arena'));s.foes=[makeFoe('heavy',2,-.8),makeFoe('walker',0,-4),makeFoe('runner',1,-7)];
 hud();$('action').disabled=false;requestAnimationFrame(frame);
}catch(err){$('heading').textContent='3D 场景未能启动';$('copy').textContent='请开启浏览器硬件加速，或使用支持 WebGL 的浏览器。';console.error(err);}
