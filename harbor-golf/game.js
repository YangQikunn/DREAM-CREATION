'use strict';
const el=id=>document.getElementById(id);
let s,view,clock=0,last=performance.now(),acc=0,audio,enabled=false;
const saveKey='harbor-golf-three-holes-v1';
function best(){try{const n=Number(localStorage.getItem(saveKey));return n>0&&Number.isFinite(n)?n:null;}catch{return null;}}
function tone(freq,dur,type='sine',delay=0){
 if(!enabled||!audio)return;
 const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime+delay;
 osc.type=type;osc.frequency.setValueAtTime(freq,now);gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.075,now+.009);gain.gain.exponentialRampToValueAtTime(.0001,now+dur);
 osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+dur+.01);
}
function adjust(){
 s.power=Number(el('power').value);s.angle=direction(s.ball,courses[s.hole],Number(el('angle').value));
 const offset=Number(el('angle').value);
 el('angleText').textContent=(offset>0?'+':'')+offset+'°';el('powerText').textContent=s.power+'%';
}
function setup(n,phase){
 const c=courses[n];s.hole=n;s.phase=phase;s.ball={x:c.tee[0],z:c.tee[1],vx:0,vz:0};s.stance={...s.ball};s.strokes=0;s.timer=0;
 s.overview=false;el('camera').textContent='全场视角';el('angle').value=0;el('power').value=62;adjust();sync();
}
function sync(){
 const c=courses[s.hole],p=s.phase,aim=p==='aim',card=['intro','holed','done'].includes(p);
 el('number').textContent='HOLE 0'+(s.hole+1)+' / 03';el('holeName').textContent=c.name;
 el('par').textContent=c.par;el('count').textContent=s.strokes;el('card').hidden=!card;
 for(const id of ['angle','power','putt'])el(id).disabled=!aim;
 el('camera').disabled=card;
 el('status').textContent=aim?(inSand(s.ball.x,s.ball.z,c)?'沙坑 · 阻力较高':'准备推杆'):p==='rolling'?'球在滚动':'';
 if(p==='holed'||p==='done'){
   const total=s.scores.reduce((a,b)=>a+b,0);
   el('eyebrow').textContent=p==='done'?'ROUND COMPLETE':'HOLE COMPLETE';
   el('title').textContent=p==='done'?'完成海岸三洞':s.strokes===1?'一杆进洞！':'漂亮，进洞了';
   el('note').textContent=p==='done'?'本轮 '+total+' 杆 · 总标准杆 8'+(best()?' · 个人最佳 '+best()+' 杆':''):c.name+' · 本洞 '+s.strokes+' 杆 · 标准杆 '+c.par;
   el('results').textContent=p==='done'?s.scores.map((v,i)=>'第 '+(i+1)+' 洞　'+v+' 杆').join(' ／ '):'';
   el('next').textContent=p==='done'?'再打一轮':'下一洞';
 }
}
function next(){
 if(s.phase==='intro')setup(0,'aim');
 else if(s.phase==='holed')setup(s.hole+1,'aim');
 else if(s.phase==='done'){s.scores=[];setup(0,'aim');}
}
function putt(){
 if(s.phase!=='aim')return;
 s.phase='swing';s.strokes++;s.timer=0;sync();
}
function update(dt){
 s.timer+=dt;
 if(s.phase==='swing'&&s.timer>=.51){
   launch(s.ball,s.angle,s.power);s.timer=0;s.phase='rolling';tone(620,.085,'triangle');sync();
 }else if(s.phase==='rolling'){
   const before=Math.hypot(s.ball.vx,s.ball.vz),r=roll(s.ball,courses[s.hole],dt);
   if(r==='stop'){
     s.phase='aim';s.stance={...s.ball};s.timer=0;el('angle').value=0;adjust();sync();
   }else if(r==='cup'){
     s.phase='sink';s.timer=0;tone(640,.14);tone(880,.22,'sine',.12);sync();
   }else if(before-Math.hypot(s.ball.vx,s.ball.vz)>.26)tone(220,.05,'triangle');
 }else if(s.phase==='sink'&&s.timer>=.65){
   s.scores.push(s.strokes);s.phase=s.hole===courses.length-1?'done':'holed';s.timer=0;
   s.stance={x:s.ball.x,z:s.ball.z+.75};s.angle=0;
   if(s.phase==='done'){
     const total=s.scores.reduce((a,b)=>a+b,0);try{localStorage.setItem(saveKey,String(Math.min(best()||Infinity,total)));}catch{}
   }
   sync();el('next').focus({preventScroll:true});
 }
}
el('next').addEventListener('click',next);el('putt').addEventListener('click',putt);
for(const id of ['angle','power'])el(id).addEventListener('input',()=>{if(s?.phase==='aim')adjust();});
el('camera').addEventListener('click',()=>{s.overview=!s.overview;el('camera').textContent=s.overview?'球手视角':'全场视角';});
el('sound').addEventListener('click',async()=>{
 try{audio ||= new AudioContext();await audio.resume();enabled=!enabled;el('sound').textContent=enabled?'声音开':'声音关';el('sound').setAttribute('aria-pressed',String(enabled));tone(500,.09);}
 catch{el('sound').textContent='声音不可用';}
});
document.addEventListener('keydown',e=>{
 if(!s||s.phase!=='aim'||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.code==='Space'){if(document.activeElement?.tagName==='BUTTON'&&document.activeElement!==el('putt'))return;e.preventDefault();if(!e.repeat)putt();return;}
 const steps={ArrowLeft:['angle',-1],ArrowRight:['angle',1],ArrowUp:['power',1],ArrowDown:['power',-1]};
 if(steps[e.code]){e.preventDefault();const [id,n]=steps[e.code],control=el(id);control.value=Number(control.value)+n;adjust();}
});
function frame(now){
 const dt=Math.min(.16,Math.max(0,(now-last)/1000));last=now;
 if(!document.hidden){clock+=dt;acc+=dt;
   while(acc>=1/120){update(1/120);acc-=1/120;}
   view.draw(s,clock,dt);
 }
 requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange',()=>{last=performance.now();acc=0;});
try{view=golfScene(el('view'));s={scores:[]};setup(0,'intro');requestAnimationFrame(frame);}
catch(error){el('title').textContent='3D 球场未能启动';el('note').textContent='请使用支持 WebGL 的浏览器，并开启硬件加速。';el('next').disabled=true;console.error(error);}
