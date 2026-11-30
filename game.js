'use strict';
const $ = id => document.getElementById(id);
const canvas = $('scene'), ctx = canvas.getContext('2d');
const roles = {courier:'雪地邮差',mechanic:'红砖机械师',everyday:'日常青年'};
const art = {}, keys = new Set();
let role='courier', state='menu', sound=true, audio, width,height,scale,ox,oy,clock=0;
let cameraX=0,cameraZ=0,player={},lives,checkpoint,coins,enemies,jumpBuffer=0,coyote=0;
const islands = [
  {x:0,z:0,w:9,d:5,h:0},{x:7.6,z:-.6,w:3.7,d:3.8,h:.55},
  {x:13.7,z:-2,w:6.3,d:4.8,h:1},{x:20,z:.2,w:3.1,d:3.4,h:1.3},
  {x:25.6,z:1,w:5,d:4,h:1},{x:32,z:-.5,w:4.3,d:4.2,h:1.5},
  {x:39.2,z:-2,w:7.5,d:5,h:1.8}
];
const demo=[{x:0,z:0,w:9.3,d:6.3,h:0},{x:6.8,z:-3.6,w:2.9,d:2.6,h:.7},{x:9.6,z:-5.8,w:1.8,d:1.8,h:1.1}];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const noise=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)};
const project=(x,y,z)=>[ox+scale*((x-cameraX)*.9+(z-cameraZ)*.44),oy+scale*(-(x-cameraX)*.215+(z-cameraZ)*.44-y*.88)];
function poly(points,color){ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()}
function face(points,color){poly(points.map(p=>project(...p)),color)}
function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function line(a,b,color,w){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()}
function box(x,y,z,w,h,d,colors){
 const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,t=y+h;
 face([[l,y,b],[l,t,b],[l,t,f],[l,y,f]],colors[2]);
 face([[l,y,f],[l,t,f],[r,t,f],[r,y,f]],colors[1]);
 face([[l,t,b],[r,t,b],[r,t,f],[l,t,f]],colors[0]);
}
function ring(x,y,z,rx,rz,n=8){return Array.from({length:n},(_,i)=>[x+rx*Math.cos(i*2*Math.PI/n),y,z+rz*Math.sin(i*2*Math.PI/n)])}
function band(bottom,top,colors){for(let i=0;i<bottom.length;i++){const j=(i+1)%bottom.length;
 const pts=[top[i],top[j],bottom[j],bottom[i]].map(p=>project(...p));
 const [a,b,c]=pts;if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0)poly(pts,colors[i%colors.length])}}
function tower(x,y,z,r1,r2,h,colors,n=8){const a=ring(x,y,z,r1,r1,n),b=ring(x,y+h,z,r2,r2,n);band(a,b,colors);face(b,colors[0])}
function ground(o,seed){
 const {x,z,w,d,h}=o,l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,c=.32;
 const rim=[[l+c,b],[r-c,b],[r,b+c],[r,f-c],[r-c,f],[l+c,f],[l,f-c],[l,b+c]];
 const top=rim.map(([a,b])=>[a,h,b]);
 const lower=top.map(([a,y,b])=>[a,y-.26,b]);
 const mid=top.map(([a,y,b],i)=>[x+(a-x)*(.88+noise(i+seed)*.09),y-1.05-noise(i+seed+9)*.48,z+(b-z)*.94]);
 const base=mid.map(([a,y,b],i)=>[x+(a-x)*.73,y-.55-noise(i+5)*.65,z+(b-z)*.7]);
 band(base,mid,['#697e7b','#8c9180','#b1a48b','#8a9284','#8b9586','#687f7d','#82918a','#697d78']);
 band(mid,lower,['#ac9276','#c1a180','#cdb28c','#b49c7a','#aa967f','#988e77','#af9f86','#aa977a']);
 band(lower,top,['#839750','#9eaa60','#acb468','#96a957','#a3af64','#849854','#8a9e56','#8fa762']);
 face(top,'#c4cf81');
 face([[l+.4,h,z-.48],[r-.35,h,z-.48],[r-.35,h,z+.4],[l+.4,h,z+.55]],'#e2cf99');
 for(let i=0;i<Math.ceil(w*d*.8);i++){
 const a=l+.35+noise(i+seed+22)*(w-.7),v=b+.35+noise(i+seed+80)*(d-.7);
 if(Math.abs(v-z)<.55)continue;
 face([[a,h+.008,v],[a+.12,h+.008,v+.04],[a+.05,h+.008,v+.11]],i%3?'#a3b76b':'#e0dd96');
 if(i%4===0){const [sx,sy]=project(a,h+.06,v);ellipse(sx,sy,Math.max(1,scale*.048),Math.max(1,scale*.04),i%8?'#fff5ce':'#df8154')}
 }
}
function tree(x,y,z,s){
 box(x,y,z,.24*s,.95*s,.24*s,['#a58b60','#816949','#665d42']);
 for(let i=0;i<3;i++){const r=(.84-i*.19)*s; tower(x,y+(.55+i*.49)*s,z,r,.015,1.18*s,['#659871','#60966e','#6c9e72','#81aa7d','#75a77c','#457e66','#40826a','#538b6c'],6)}
}
function windmill(x,y,z,s){
 tower(x,y,z,.8*s,.54*s,2.1*s,['#f8e8bb','#e4d8b3','#f5e7c7','#fff0c9','#e6ceaa','#c9bd9a','#d7caa6','#efe2ba']);
 tower(x,y+2.08*s,z,.82*s,.04*s,.82*s,['#c36346','#ae553b','#cf7352','#db815a','#cb7552','#a7553c','#ad5c42','#c57150']);
 box(x,y+.01,z+.66*s,.36*s,.66*s,.1*s,['#907956','#6b6550','#716047']);
 const [cx,cy]=project(x,y+1.86*s,z+.65*s), k=scale*s;
 for(let i=0;i<4;i++){const a=clock*.44+i*Math.PI/2,u=Math.cos(a),v=Math.sin(a);
 const pt=(r,w)=>[cx+k*(r*u-w*v),cy+k*(r*v+w*u)];
 poly([pt(.02,-.045),pt(1.65,-.045),pt(1.65,.045),pt(.02,.045)],'#77674f');
 poly([pt(.51,.045),pt(1.64,.045),pt(1.58,.33),pt(.56,.24)],'#ffedc3');
 for(let j=0;j<4;j++)line(pt(.65+j*.24,.04),pt(.65+j*.24,.23+j*.023),'#c8ad85',Math.max(1,k*.024))}
 ellipse(cx,cy,k*.13,k*.13,'#a56d46');
}
function flag(x,y,z){box(x,y,z,.1,2,.1,['#d8bd81','#8d7954','#a88b61']);const a=project(x,y+1.94,z);poly([a,[a[0]+scale*.77,a[1]+2],[a[0]+scale*.55,a[1]+scale*.21],[a[0]+scale*.76,a[1]+scale*.4],[a[0],a[1]+scale*.34]],'#ce5f3d')}
function mailbox(x,y,z){box(x,y,z,.14,.78,.14,['#ad9468','#896e50','#715b44']);box(x,y+.65,z,.69,.49,.44,['#e79268','#ce694b','#a9503c']);box(x,y+.94,z+.23,.4,.045,.016,['#634f45','#634f45','#634f45'])}
function fence(x,y,z,n){for(let i=0;i<n;i++){box(x+i*.67,y,z,.13,.56,.13,['#fae6b4','#c4a679','#ad926a']);if(i<n-1)box(x+i*.67+.335,y+.29,z,.67,.12,.09,['#ecd5a6','#c9ac7c','#ae986a'])}}
function token(x,y,z,i){const [a,b]=project(x,y+Math.sin(clock*3+i)*.07,z),w=scale*(.09+Math.abs(Math.cos(clock*2+i*.4))*.14),h=scale*.28;
 ellipse(a+scale*.04,b,w,h,'#b77c29');ellipse(a,b,w,h,'#efb94b');ellipse(a,b,w*.7,h*.75,'#ffe295');line([a,b-h*.43],[a,b+h*.43],'#ce9436',Math.max(1,w*.18))}
function sprite(p,animated=true){const [a,b]=project(p.x,p.y,p.z);
 const img=art[role];if(!img.complete||!img.naturalWidth)return;
 const row=!animated?0:!p.grounded?3:p.moving?2:0;
 const col=row===3?(p.vy>2?1:p.vy< -2?3:2):Math.floor(clock*(row?10:3))%(row?4:2);
 const s=scale*2.25;ctx.save();ctx.translate(a,b);ctx.scale(p.dir<0?-1:1,1);ctx.imageSmoothingEnabled=false;
 ctx.drawImage(img,col*128,row*128,128,128,-s/2,-s*114/128,s,s);ctx.restore()}
function beetle(e){const [a,b]=project(e.x,e.y,e.z),s=scale;ellipse(a,b,s*.4,s*.13,'#69764c66');
 for(const k of [-1,1])ellipse(a+k*s*.22,b-s*.04,s*.13,s*.08,'#554d40');
 ellipse(a,b-s*.23,s*.39,s*.27,'#ae523e');ellipse(a-s*.09,b-s*.32,s*.14,s*.07,'#dc8c5e');
 ellipse(a+s*.25,b-s*.23,s*.15,s*.14,'#524c41');ellipse(a+s*.29,b-s*.25,s*.035,s*.035,'#fff3cd')}
function sky(){
 const grad=ctx.createLinearGradient(0,0,0,height);
 grad.addColorStop(0,'#a8d9dc');grad.addColorStop(.57,'#e3eedc');grad.addColorStop(1,'#f4e4c9');ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
 const sun=Math.min(width,height)*.09;ellipse(width*.78,height*.23,sun,sun,'#fff0be');
 for(let layer=0;layer<3;layer++){const points=[[0,height]],step=width/26;
 for(let i=-1;i<29;i++){const x=i*step;points.push([x,height*(.58+layer*.13+.055*Math.sin(i*.56+layer*2)+noise(i+layer*29)*.07)])}
 points.push([width,height]);poly(points,['#b6d5c8','#b1cfc3','#c3d8c8'][layer])}
 for(let i=0;i<19;i++){const u=(noise(i+21)+clock*.001*(1+i%3))%1.24-.12, v=.12+noise(i+160)*.86, s=width*(.014+noise(i+9)*.038);const a=u*width,b=height*v;
 ctx.fillStyle=i%3?'#fff7dfb5':'#ffffed9e';ctx.beginPath();ctx.moveTo(a-s,b);ctx.quadraticCurveTo(a-s*.86,b-s*.32,a-s*.45,b-s*.24);ctx.bezierCurveTo(a-s*.34,b-s*.82,a+s*.28,b-s*.68,a+s*.37,b-s*.28);ctx.quadraticCurveTo(a+s*.8,b-s*.35,a+s,b);ctx.quadraticCurveTo(a,b+s*.14,a-s,b);ctx.fill()}
 for(let i=0;i<5;i++){const x=width*(.55+i*.056),y=height*(.16+noise(i+3)*.12),k=3+i%3;line([x-k*1.4,y-k*.5],[x,y+1],'#789e96',1.6);line([x,y+1],[x+k,y-k*.8],'#789e96',1.6)}
}
function render(){
 const menu=state==='menu',portrait=width<height&&width<=720;
 if(menu){cameraX=0;cameraZ=0;ox=width*(portrait?.44:.69);oy=height*(portrait?.766:.58);
 scale=portrait?Math.min(width/12,height/20):Math.min(width/21,height/10.8)}
 else{scale=Math.min(width/(portrait?12:20),height/9.4);ox=width*(portrait?.39:.36);oy=height*.59}
 sky();
 const draw=[];
 const put=(x,z,fn)=>draw.push({depth:z*.9-x*.44,fn});
 const list=menu?demo:islands;
 for(let i=list.length-1;i>=0;i--){const o=list[i];if(!menu&&Math.abs(o.x-cameraX)>30)continue;ground(o,37*i)}
 function prop(x,z,fn){if(menu||Math.abs(x-cameraX)<26)put(x,z,fn)}
 for(let i=0;i<list.length;i++){
 const {x,z,w,d,h}=list[i];
 if(menu&&i===2){prop(x,z,()=>tree(x,h,z,.7));continue}
 const rear=z-d/2+.52;
 if((menu&&i===0)||(!menu&&(i===0||i===6))){
 prop(x+1.35,rear,()=>windmill(x+1.35,h,rear,menu?1.25:1));
 prop(x-w*.36,rear,()=>tree(x-w*.36,h,rear,1.15));
 prop(x-w*.23,rear-.18,()=>tree(x-w*.23,h,rear-.18,.85));
 prop(x+w*.4,z+.8,()=>tree(x+w*.4,h,z+.8,.78));
 prop(x-w*.43,z+.78,()=>mailbox(x-w*.43,h,z+.78));
 prop(x-.4,z+d*.38,()=>fence(x-.4,h,z+d*.38,4));
 }else{prop(x+w*.3,rear,()=>tree(x+w*.3,h,rear,.65+i%2*.13))}
 }
 if(menu){for(let i=0;i<3;i++)prop(.35+i*1.05,.38,()=>token(.35+i*1.05,.92,.38,i));prop(-1.6,.35,()=>sprite({x:-1.6,y:0,z:.35,dir:1},false));prop(7,-3.6,()=>flag(7,.7,-3.6))}
 else{
 for(const c of coins)if(!c.got)prop(c.x,c.z,()=>token(c.x,c.y,c.z,c.x));
 for(const e of enemies)if(e.alive)prop(e.x,e.z,()=>beetle(e));
 for(const i of [2,6]){const o=islands[i];prop(o.x,o.z-.9,()=>flag(o.x,o.h,o.z-.9))}
 const under=platformAt(player.x,player.z);
 if(under){const [a,b]=project(player.x,under.h,player.z);ellipse(a,b,scale*.33,scale*.11,'#60785461')}
 put(player.x,player.z,()=>sprite(player));
 }
 draw.sort((a,b)=>a.depth-b.depth).forEach(p=>p.fn());
}
function platformAt(x,z){return islands.find(o=>Math.abs(x-o.x)<=o.w/2&&Math.abs(z-o.z)<=o.d/2)}
function tone(hz,duration=.12){if(!sound||!audio)return;const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.setValueAtTime(hz,audio.currentTime);osc.frequency.exponentialRampToValueAtTime(hz*1.3,audio.currentTime+duration);gain.gain.setValueAtTime(.07,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration)}
function respawn(){const o=islands[checkpoint];player={x:o.x-(checkpoint?1.5:3),z:o.z,y:o.h,vy:0,dir:1,moving:false,grounded:true};cameraX=player.x;cameraZ=player.z;jumpBuffer=0;coyote=.1}
function tally(){return coins.filter(c=>c.got).length}
function hud(){ $('score').textContent='金币 '+tally()+' / '+coins.length;$('lives').textContent='♥ × '+lives;$('hud').firstElementChild.textContent=checkpoint?'中途邮站':'风车草甸'}
function setPlaying(active){$('menu').hidden=active;$('caption').hidden=active;$('hud').hidden=!active;$('touch').hidden=!active;document.body.classList.toggle('playing',active)}
function start(){
 try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{})}catch{}
 checkpoint=0;lives=3;coins=islands.flatMap((o,i)=>[-.22,.22].map(k=>({x:o.x+k*o.w,z:o.z,y:o.h+(i%2?1.4:.9),got:false})));
 enemies=[2,4,6].map(i=>({origin:islands[i].x+.7,x:islands[i].x+.7,y:islands[i].h,z:islands[i].z+.45,alive:true}));
 keys.clear();respawn();hud();state='play';setPlaying(true);tone(440)
}
function modal(mode,title,msg,action){state=mode;keys.clear();jumpBuffer=0;$('modalTitle').textContent=title;$('message').textContent=msg;$('resume').textContent=action;$('modal').showModal()}
function pause(){if(state==='play')modal('pause','邮路休息站','沿着金币穿过浮岛，把信送到终点旗。','继续投递')}
function lose(){lives--;tone(125,.28);hud();if(lives>0)respawn();else modal('lost','信件掉进云里了','本次收集了 '+tally()+' 枚金币。','重新出发')}
function step(dt){
 const pressed=(a,b)=>keys.has(a)||keys.has(b);
 let x=Number(pressed('KeyD','ArrowRight'))-Number(pressed('KeyA','ArrowLeft'));
 let z=Number(pressed('KeyS','ArrowDown'))-Number(pressed('KeyW','ArrowUp'));
 const n=Math.hypot(x,z);if(n){x/=n;z/=n}player.moving=n>0;if(x)player.dir=Math.sign(x);
 coyote=player.grounded?.105:Math.max(0,coyote-dt);jumpBuffer=Math.max(0,jumpBuffer-dt);
 if(jumpBuffer>0&&coyote>0){player.vy=8.45;player.grounded=false;coyote=0;jumpBuffer=0;tone(320)}
 const previousY=player.y;
 function move(axis,delta){const nx=player.x+(axis==='x'?delta:0),nz=player.z+(axis==='z'?delta:0),o=platformAt(nx,nz);
 if(!o||previousY>=o.h-.055||previousY<o.h-2.6)player[axis]+=delta}
 move('x',x*6.6*dt);move('z',z*6.6*dt);
 player.vy-=19*dt;player.y+=player.vy*dt;player.grounded=false;
 const o=platformAt(player.x,player.z);
 if(o&&previousY>=o.h-.055&&player.y<=o.h&&player.vy<=0){player.y=o.h;player.vy=0;player.grounded=true;
 if(o===islands[2]&&!checkpoint){checkpoint=2;hud();tone(580)}}
 if(player.y< -5){lose();return}
 for(const c of coins)if(!c.got&&Math.hypot(c.x-player.x,c.z-player.z)<.7&&Math.abs(c.y-player.y-.65)<1){c.got=true;tone(850);hud()}
 for(const e of enemies){if(!e.alive)continue;e.x=e.origin+Math.sin(clock*1.7+e.origin)*.88;
 if(Math.hypot(e.x-player.x,e.z-player.z)<.59&&player.y<e.y+.57&&player.y>e.y-.35){
 if(previousY>=e.y+.34&&player.vy<0){e.alive=false;player.vy=5;player.grounded=false;tone(220)}else{lose();return}}}
 if(o===islands[6]&&player.grounded&&Math.hypot(player.x-o.x,player.z-(o.z-.9))<1.2){tone(980,.3);modal('won','信件已送达！',roles[role]+' 带回了 '+tally()+' / '+coins.length+' 枚金币。','再跑一次');return}
 cameraX+=(player.x-cameraX)*(1-Math.exp(-6*dt));cameraZ+=(player.z-cameraZ)*(1-Math.exp(-4*dt))
}
for(const [key,label] of Object.entries(roles)){const img=new Image();img.src='assets/'+key+'.png';art[key]=img;
 const btn=document.createElement('button');btn.className='role';btn.innerHTML='<span class="avatar"></span>'+label;btn.firstElementChild.style.backgroundImage='url('+img.src+')';btn.setAttribute('aria-pressed',String(key===role));btn.onclick=()=>{role=key;for(const b of $('roles').children)b.setAttribute('aria-pressed',String(b===btn))};$('roles').append(btn)}
$('start').onclick=start;$('pause').onclick=pause;
$('sound').onclick=()=>{sound=!sound;$('sound').textContent=sound?'♫　音效开':'♫　音效关';$('sound').setAttribute('aria-pressed',String(sound));if(sound)tone(600)};
$('resume').onclick=()=>{const paused=state==='pause';$('modal').close();if(paused)state='play';else start()};
$('home').onclick=()=>{$('modal').close();state='menu';setPlaying(false);$('start').focus()};
$('modal').oncancel=e=>{e.preventDefault();if(state==='pause')$('resume').click()};
window.addEventListener('keydown',e=>{if(state!=='play')return;if(e.code==='Escape'){pause();return}if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD'].includes(e.code)){e.preventDefault();keys.add(e.code);if(e.code==='Space'&&!e.repeat)jumpBuffer=.16}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
for(const btn of document.querySelectorAll('[data-key]')){const key=btn.dataset.key;btn.onpointerdown=e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);keys.add(key);if(key==='Space')jumpBuffer=.16};btn.onlostpointercapture=()=>keys.delete(key)}
function resize(){width=canvas.clientWidth;height=canvas.clientHeight;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
resize();window.addEventListener('resize',resize);let last=performance.now();
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;if(state==='menu'||state==='play')clock+=dt;if(state==='play'){const steps=Math.max(1,Math.ceil(dt*120));for(let i=0;i<steps&&state==='play';i++)step(dt/steps)}render();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
