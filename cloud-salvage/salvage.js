'use strict';
const $ = id => document.getElementById(id);
const canvas = $('sea'), ctx = canvas.getContext('2d');
const W = 540, H = 540, ox = W/2, oy = 117, rest = 24;
const pilot = new Image();
pilot.src = '../assets/mechanic.png';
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
function ellipse(x,y,rx,ry,color){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
}
function shape(points,color){
  ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function line(points,color,width){
  ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function box(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
function drawCargo(item,x,y){
 ctx.save();ctx.translate(x,y);
 ellipse(1,17,19,4,'#254e6040');
 if(item.type===types[0]){
   shape([[-12,-9],[8,-12],[16,6],[11,13],[-13,13],[-17,6]],'#936343');
   shape([[-12,-10],[9,-12],[6,-2],[-10,0]],'#ebbd83');
   box(-5,-2,5,6,'#ffdb83');
 }else if(item.type===types[1]){
   box(-19,-13,38,27,'#855027');box(-17,-11,34,23,'#ffdb83');
   line([[-16,-9],[0,2],[16,-9]],'#b97b39',2);ellipse(0,1,5,5,'#b34632');
 }else{
   box(-20,-12,34,26,'#314954');box(-17,-10,25,5,'#94acad');
   for(let i=0;i<3;i++)box(-15+i*8,-17,4,9,'#49606c');
   ellipse(12,4,12,12,'#536e76');ellipse(12,4,7,7,'#c69d66');ellipse(12,4,3,3,'#354951');
 }
 ctx.restore();
}
function draw(){
 const rect=canvas.getBoundingClientRect(), d=Math.min(devicePixelRatio||1,2);
 const width=Math.round(rect.width*d),height=Math.round(rect.height*d);
 if(!width||!height)return;
 if(canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;}
 ctx.setTransform(width/W,0,0,height/H,0,0);
 const bg=ctx.createLinearGradient(0,0,0,H);
 bg.addColorStop(0,'#ffe7b2');bg.addColorStop(.38,'#a6d4c9');bg.addColorStop(1,'#447486');
 ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);ellipse(442,74,32,32,'#fff0c4');
 for(let j=0;j<4;j++){
   const y=135+j*102;
   for(let i=-1;i<7;i++){
     const x=i*111+Math.sin(j*3+i)*18+(elapsed*(3+j)%111);
     ellipse(x,y+Math.sin(i+j)*10,70,15+j*2,'rgba(238,246,216,.24)');
   }
 }
 ellipse(265,49,88,31,'#ae6244');ellipse(265,43,87,28,'#e8ad65');
 for(let i=-1;i<=1;i++)line([[265+i*31,19],[265+i*38,44],[265+i*31,69]],'#bf814d',2);
 line([[203,65],[222,99],[313,99],[328,64]],'#5b5550',2);
 if(pilot.complete && pilot.naturalWidth)ctx.drawImage(pilot,240,61,40,40);
 shape([[202,92],[336,92],[319,109],[290,117],[228,112]],'#594739');
 box(204,91,129,5,'#f4ce83');ellipse(ox,oy-3,9,8,'#3e5356');
 for(const item of cargo)if(item!==caught)drawCargo(item,item.x,item.y+Math.sin(elapsed*2+item.x)*1.5);
 const p=tip(); line([[ox,oy],[p.x,p.y]],'#334f55',2.8);
 ctx.save();ctx.translate(p.x,p.y);ctx.rotate(-angle);
 line([[-8,-1],[-6,7],[0,11],[7,7],[9,-1]],'#364e52',4);ctx.restore();
 if(caught)drawCargo(caught,p.x,p.y+12);
 if(pop && elapsed-pop.t<1.3){
   ctx.fillStyle='#233f42';ctx.font='bold 17px system-ui';ctx.textAlign='center';
   ctx.fillText(pop.label,ox,155-(elapsed-pop.t)*13);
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
   draw();
 }
 requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange',()=>{last=performance.now();});
$('start').addEventListener('click',start);$('cast').addEventListener('click',cast);
canvas.addEventListener('pointerdown',cast);
document.addEventListener('keydown',event=>{
 if(event.code==='Space' && mode==='playing'){event.preventDefault();if(!event.repeat)cast();}
});
populate();requestAnimationFrame(frame);
