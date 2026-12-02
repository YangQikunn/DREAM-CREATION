import {fresh,cues,tick,release} from './rules.js';
import {render} from './scene.js';
const $=id=>document.getElementById(id),panel=document.querySelector('.sheet'),hud=document.querySelector('.hud'),caption=document.querySelector('.caption');
let s=fresh(), muted=false, ctx, master, last=performance.now(),beat=-1,noiseBeat=-1,pointer=null;
function audioStart(){try{ctx??=new AudioContext();if(!master){master=ctx.createGain();master.connect(ctx.destination)}master.gain.value=muted?0:.24;ctx.resume().catch(()=>{})}catch{}}
function sound(freq,length,volume,type='sine',end=freq){
 if(!ctx||muted)return;const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;
 osc.type=type;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(end,t+length);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+length);
 osc.connect(gain);gain.connect(master);osc.start();osc.stop(t+length);osc.onended=()=>{osc.disconnect();gain.disconnect()};
}
function stop(){if(s.mode==='play')release(s);pointer=null;$('hold').classList.remove('on')}
function start(){stop();audioStart();s=fresh();s.mode='play';last=performance.now();beat=noiseBeat=-1;panel.hidden=true;hud.hidden=false;$('hold').disabled=false;$('start').blur();sound(650,.22,.16,'sine',940)}
function press(){if(s.mode==='play'){s.held=true;$('hold').classList.add('on')}}
$('start').onclick=$('restart').onclick=start;
$('mute').onclick=()=>{muted=!muted;audioStart();$('mute').textContent=muted?'声音 关':'声音 开';$('mute').setAttribute('aria-pressed',String(muted))};
$('hold').onpointerdown=e=>{if(pointer!==null||e.button!==0)return;e.preventDefault();pointer=e.pointerId;e.currentTarget.setPointerCapture(pointer);press()};
for(const name of ['pointerup','pointercancel','lostpointercapture'])$('hold').addEventListener(name,e=>{if(pointer===e.pointerId)stop()});
$('hold').oncontextmenu=e=>e.preventDefault();
addEventListener('keydown',e=>{if(e.code==='Space'&&s.mode==='play'){e.preventDefault();if(!e.repeat)press()}if(e.code==='KeyR'&&!e.repeat)start()});
addEventListener('keyup',e=>{if(e.code==='Space')stop()});addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
function ending(){
 const won=s.mode==='won',secs=Math.max(0,Math.ceil(90-s.t));s.held=false;panel.hidden=false;caption.hidden=true;$('hold').disabled=true;$('hold').classList.remove('on');
 $('clock').textContent='0'+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');$('meter').style.transform='scaleX('+s.suspicion+')';
 $('subject').textContent=won?'课堂记录　/　平安下课':'课堂记录　/　老师点名';
 $('title').textContent=won?'安然无事。':s.mode==='bell'?'铃响了。':'被发现了。';
 $('message').textContent=won?'同桌盯着你手里的铅笔：“这笔哪儿买的？”':'老师放下粉笔：“最后一排，你站起来一下。”';$('start').innerHTML='再上一节 <span>↻</span>';
 sound(won?660:280,.55,.24,'sine',won?880:140);
}
function frame(now){
 const dt=Math.max(0,(now-last)/1000);last=now;const playing=s.mode==='play',count=s.drops.length;
 if(playing){let left=Math.min(dt,91);while(left>0&&s.mode==='play'){const step=Math.min(.033,left);tick(s,step);left-=step}}
 const c=cues(s.t);
 if(playing&&s.mode!=='play')ending();
 if(s.mode==='play'){
 const seconds=Math.max(0,Math.ceil(90-s.t));$('clock').textContent='0'+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 $('meter').style.transform='scaleX('+s.suspicion+')';
 const warning=c.phase==='warn',watch=['turn','watch','back'].includes(c.phase);
 const line=warning?'粉笔停了。':watch?'老师在看。':c.noise?({'窗外的电钻':'窗外 · 电钻声','全班齐读':'全班 · 齐声读题','拖动椅子':'后排 · 椅脚擦地'})[c.noise]:s.ear>.32?'同桌侧过脸。':'';
 caption.textContent=line;caption.hidden=!line;
 $('hint').textContent=s.fill>=1?(s.held?'收紧袋口… '+s.knot.toFixed(1)+' / 2 秒':'袋子满了，连续按住两秒扎口'):s.held?'松手坐直，装作抄题':'按住用力，松手抄题';
 $('hold').lastElementChild.textContent=s.fill>=1?'按住扎口':'按住用力';
 if(count<s.drops.length)sound(170,.19,.65,'sine',48);
 const n=Math.floor(s.t*3);if(c.phase==='write'&&n!==beat)sound(1450+(n%4)*115,.048,.065,'triangle',790);beat=n;
 const k=Math.floor(s.t*6);if(c.noise&&k!==noiseBeat){if(c.noise==='窗外的电钻')sound(110+k%3*12,.16,.16,'sawtooth',96);else if(k%3===0)sound(c.noise==='全班齐读'?210:84,.28,.22,'triangle',130)}noiseBeat=k;
 }else if(s.mode!=='ready')$('hint').textContent='按 R 或点击重开';
 render(s,c,Math.min(dt,.15));requestAnimationFrame(frame);
}
$('start').disabled=false;requestAnimationFrame(frame);