'use strict';
const $ = id => document.getElementById(id);
const canvas = $('sea');
const W = 540, H = 540, ox = W/2, oy = 117, rest = 24;

const types = [
  {name:'信袋', value:70, speed:240, radius:17},
  {name:'急件', value:180, speed:170, radius:19},
  {name:'引擎', value:130, speed:95, radius:23}
];
let mode='ready', phase='aim', angle=0, swing=0, length=rest, caught=null;
let score=0, remaining=60, best=0, last=0, elapsed=0, pop=null, cargo=[];
try { best=Number(localStorage.getItem('cloud-salvage-best')) || 0; } catch {}
$('best').textContent=best;
function populate(){
  cargo=[];
  for(let row=0;row<3;row++){
    for(let col=0;col<4;col++){
      const type=types[(col+row*2)%3];
      cargo.push({x:58+col*140+(Math.random()-.5)*26,y:230+row*117+(Math.random()-.5)*30,type});
    }
  }
}
function start(){
  score=0; remaining=60; swing=0; angle=0; length=rest; caught=null; pop=null;
  phase='aim'; mode='playing'; last=performance.now(); populate();
  $('score').textContent=0; $('time').textContent=60;
  $('panel').hidden=true; $('cast').disabled=false;
}
function cast(){
  if(mode==='playing' && phase==='aim'){phase='drop'; $('cast').disabled=true;}
}
function finish(){
  mode='over'; best=Math.max(score,best);
  try {localStorage.setItem('cloud-salvage-best',String(best));} catch {}
  $('best').textContent=best; $('cast').disabled=true;
  $('title').textContent='飞艇返航'; $('message').textContent='本航次货款 '+score+'，个人纪录 '+best+'。';
  $('start').textContent='再出航一次'; $('panel').hidden=false; $('start').focus();
}
function tip(){return {x:ox+Math.sin(angle)*length,y:oy+Math.cos(angle)*length};}
function step(dt){
  if(phase==='aim'){swing+=dt*1.55; angle=Math.sin(swing)*1.17;return;}
  if(phase==='drop'){
    length+=dt*330;
    const p=tip();
    caught=cargo.find(item=>Math.hypot(item.x-p.x,item.y-p.y)<item.type.radius+4)||null;
    if(caught || p.x<8 || p.x>W-8 || p.y>H-12) phase='haul';
  }else{
    length=Math.max(rest,length-dt*(caught?caught.type.speed:320));
    if(length===rest){
      if(caught){
        score+=caught.type.value; $('score').textContent=score;
        pop={label:caught.type.name+' +'+caught.type.value,t:elapsed};
        cargo=cargo.filter(i=>i!==caught); caught=null;
        if(!cargo.length)populate();
      }
      phase='aim'; $('cast').disabled=false;
    }
  }
}
function frame(now){
 const delta=Math.max(0,(now-last)/1000);last=now;
 if(!document.hidden){
   elapsed+=delta;
   if(mode==='playing'){
     let sim=Math.min(delta,remaining,.25);
     while(sim>0){const dt=Math.min(.015,sim);step(dt);sim-=dt;}
     remaining=Math.max(0,remaining-delta); $('time').textContent=Math.ceil(remaining);
     if(!remaining)finish();
   }
   world.render({cargo,caught,tip:tip(),phase,mode,elapsed,types});
   $('notice').textContent=pop && elapsed-pop.t<1.4 ? pop.label : '';
 }
 requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange',()=>{last=performance.now();});
$('start').addEventListener('click',start);$('cast').addEventListener('click',cast);
canvas.addEventListener('pointerdown',cast);
document.addEventListener('keydown',event=>{
 if(event.code==='Space' && mode==='playing'){event.preventDefault();if(!event.repeat)cast();}
});
let world;
try {
  world = createWorld(canvas);
  populate();
  requestAnimationFrame(frame);
} catch (error) {
  $('title').textContent='3D 场景未能启动';
  $('message').textContent='请开启浏览器硬件加速，或换用支持 WebGL 的浏览器。';
  $('start').disabled=true;
  console.error(error);
}
