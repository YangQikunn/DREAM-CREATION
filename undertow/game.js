'use strict';
const $=id=>document.getElementById(id),keys=new Set(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let mode='menu',player,drones=[],shots=[],sparks=[],count=0,clock=0,last=performance.now(),cool=0,reload=0,flash=0,damage=0,hit=0,held=false,muted=false,sound,steps=0,drag=null,stick=[0,0],fallback=false;
function reset(){player={x:0,z:-3.5,yaw:0,pitch:0,hp:100,ammo:12};count=0;cool=reload=flash=damage=hit=steps=0;shots=[];sparks=[];drones=[3,6.7,10.6,14.4,19.1,23.5].map((z,i)=>({z0:z,x0:i%2===0?-1.3:1.8,z,x:0,y:1.8,id:i,hp:2,timer:2+i*.39,warning:false}));animateDrones(0)}
function eye(){return [player.x,1.62+Math.sin(steps)*.028,player.z]}
function basis(yaw=player.yaw,pitch=player.pitch){let s=Math.sin(yaw),c=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);return [[c,0,-s],[-s*sp,cp,-c*sp],[s*cp,sp,c*cp]]}
function animateDrones(t){for(const d of drones){d.x=d.x0+Math.sin(t*.59+d.id*2.2)*.94;d.y=1.9+.37*Math.sin(t*1.24+d.id);d.z=d.z0+.36*Math.cos(t+d.id)}}
function rayBox(o,d,b){let near=0,far=100;for(let i=0;i<3;i++){const a=b[i],h=b[i+3];if(Math.abs(d[i])<.00001){if(Math.abs(o[i]-a)>h)return Infinity;continue}let t=(a-h-o[i])/d[i],u=(a+h-o[i])/d[i];near=Math.max(near,Math.min(t,u));far=Math.min(far,Math.max(t,u))}return near<=far?near:Infinity}
const blocks=cover.map(([x,z,w,l,h])=>[x,h/2,z,w/2,h/2,l/2]);
function obstacle(o,d){return Math.min(...blocks.map(b=>rayBox(o,d,b)))}
function chirp(from,to,duration,volume=.09,wave='sine'){if(!sound||muted)return;let osc=sound.createOscillator(),gain=sound.createGain(),t=sound.currentTime;osc.type=wave;osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+duration);gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.001,t+duration);osc.connect(gain);gain.connect(sound.destination);osc.start(t);osc.stop(t+duration)}
function charge(){if(mode==='play'&&!reload&&player.ammo<12){reload=1.24;chirp(150,630,.5,.04)}}
function fire(){if(mode!=='play'||cool>0||reload)return;if(!player.ammo){charge();return}player.ammo--;cool=.165;flash=1;chirp(510,64,.14,.08,'sawtooth');
 const origin=eye(),dir=basis()[2];let closest=obstacle(origin,dir),target=null;
 for(const d of drones){if(!d.hp)continue;const t=rayBox(origin,dir,[d.x,d.y,d.z,.61,.29,.34]);if(t<closest){closest=t;target=d}}
 if(target){target.hp--;hit=.22;chirp(target.hp?780:260,target.hp?980:48,.16);if(!target.hp)count++;for(let i=0;i<9;i++)sparks.push({x:target.x,y:target.y,z:target.z,v:[rand()-.5,rand()*.8,rand()-.5],life:.28+rand()*.2})}
}
function stopInput(){keys.clear();stick=[0,0];held=false;drag=null}
function overlay(state,title,summary,button){mode=state;stopInput();document.body.classList.remove('playing');$('menu').hidden=false;$('hud').hidden=true;$('touch').hidden=true;$('title').textContent=title;$('title').style.fontSize='clamp(40px,6vw,80px)';$('brief').textContent=summary;$('start').textContent=button;if(document.pointerLockElement)document.exitPointerLock()}
function pause(){if(mode==='play')overlay('pause','信号挂起','泵站状态已保留。','继续行动')}
function start(){if(mode!=='pause')reset();try{sound??=new AudioContext();sound.resume().catch(()=>{})}catch{}mode='play';stopInput();document.body.classList.add('playing');$('menu').hidden=true;$('hud').hidden=false;$('touch').hidden=false;if(matchMedia('(pointer:fine)').matches){try{canvas.requestPointerLock()?.catch(()=>{fallback=true})}catch{fallback=true}}}
function canMove(x,z){return Math.abs(x)<4.34&&z> -4.85&&z<26.72&&!blocks.some(b=>Math.abs(x-b[0])<b[3]+.23&&Math.abs(z-b[2])<b[5]+.23)&&![1,8,15,22].some(v=>Math.hypot(x+4.05,z-v)<.82)}
function update(dt){cool=Math.max(0,cool-dt);flash=Math.max(0,flash-dt*8);damage=Math.max(0,damage-dt*2.2);hit=Math.max(0,hit-dt);if(reload){reload=Math.max(0,reload-dt);if(!reload){player.ammo=12;chirp(620,910,.1)}}
 const val=(k)=>Number(keys.has(k));let mx=val('KeyD')-val('KeyA')+stick[0],mz=val('KeyW')-val('KeyS')-stick[1],n=Math.max(1,Math.hypot(mx,mz)),v=dt*(keys.has('ShiftLeft')?4.7:3.05)/n;
 player.yaw+=(val('ArrowRight')-val('ArrowLeft'))*dt*1.6;player.pitch=clamp(player.pitch+(val('ArrowUp')-val('ArrowDown'))*dt,-1.25,1.25);
 let s=Math.sin(player.yaw),c=Math.cos(player.yaw),x=player.x+(mx*c+mz*s)*v,z=player.z+(mz*c-mx*s)*v;if(canMove(x,player.z))player.x=x;if(canMove(player.x,z))player.z=z;if(mx||mz)steps+=dt*9;
 animateDrones(clock);if(held||keys.has('Space'))fire();
 for(const d of drones){if(!d.hp)continue;const p=[d.x,d.y,d.z],vec=sub(eye(),p),dist=Math.hypot(...vec),dir=unit(vec);if(dist>12||obstacle(p,dir)<dist){d.warning=false;continue}
 d.timer-=dt;d.warning=d.timer<.85;if(d.timer<=0){shots.push({p,v:dir,life:3});chirp(210,90,.17,.04);d.timer=2.8+d.id*.13}}
 for(const b of shots){const len=dt*5.5;if(obstacle(b.p,b.v)<len){b.life=0;continue}b.p=b.p.map((q,i)=>q+b.v[i]*len);b.life-=dt;if(Math.hypot(...sub(b.p,eye()))<.43){b.life=0;player.hp=Math.max(0,player.hp-12);damage=.72;chirp(76,40,.25,.12)}}
 shots=shots.filter(b=>b.life>0);for(const p of sparks){p.life-=dt;p.x+=p.v[0]*dt*4;p.y+=p.v[1]*dt*4;p.z+=p.v[2]*dt*4;p.v[1]-=dt*3}sparks=sparks.filter(p=>p.life>0);
 $('reticle').textContent=hit?'×':'＋';$('objective').textContent=count===6?'前往尽头绿灯闸门':'清除巡检机　'+count+' / 6';$('status').textContent='护盾　'+player.hp+'%';$('power').textContent=reload?'充能中…':'电荷　'+String(player.ammo).padStart(2,'0')+' / 12';$('hurt').style.opacity=damage;
 if(!player.hp)overlay('loss','信号中断','护盾耗尽。设备箱可阻挡巡检机的能量弹。','重新潜入');else if(count===6&&player.z>25.2&&Math.abs(player.x)<1.8)overlay('win','泵站已接管','六台巡检机已离线，检修闸门恢复通行。','再次进入')
}
function render(){
 const menu=mode==='menu',pos=menu?[-2.05,1.42,-3.8]:eye(),yaw=menu?.265+Math.sin(clock*.14)*.025:player.yaw,pitch=menu?.047:player.pitch,[r,u,f]=basis(yaw,pitch);
 const factor=Math.min(devicePixelRatio,1.4,1550/innerWidth);let w=Math.round(innerWidth*factor),h=Math.round(innerHeight*factor);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);gl.clearColor(.096,.14,.15,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.uniform3fv(U.eye,pos);gl.uniform3fv(U.rightV,r);gl.uniform3fv(U.upV,u);gl.uniform3fv(U.front,f);gl.uniform1f(U.ratio,w/h);gl.uniform1f(U.focal,1.52);gl.uniform1f(U.flash,flash);gl.uniform1f(U.model,0);
 function solid(){draw(architecture);for(const d of drones)if(d.hp)draw(droneMesh,d.x,d.y,d.z,Math.atan2(d.x-pos[0],d.z-pos[2]));for(const b of shots)draw(bolt,...b.p);for(const p of sparks)draw(bolt,p.x,p.y,p.z)}
 gl.uniform1f(U.mirror,-1);solid();gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1f(U.mirror,1);solid();gl.enable(gl.BLEND);draw(floorMesh);
 gl.depthMask(false);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);for(let i=0;i<6;i++){draw(halo,-4.48,3.6,-1+i*5);draw(halo,4.48,3.6,.5+i*5)}
 for(const d of drones)if(d.hp&&d.warning)draw(halo,d.x,d.y,d.z-.32);
 for(let i=0;i<21;i++){let t=(clock*.38+i*.27)%1;draw(halo,-3.9+t*.4,2.25+t*1.8,1+(i%3)*7+Math.sin(i+t*4)*.23)}
 gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(true);gl.disable(gl.BLEND);
 if(!menu){gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1f(U.model,1);let sway=Math.sin(steps)*.009,dip=reload?Math.sin(Math.PI*reload/1.24)*.24:0;draw(emitter,.225+sway,-.219-dip+flash*.018,.71-flash*.052,-.14);gl.uniform1f(U.model,0)}
}
function look(dx,dy){player.yaw+=dx*.0025;player.pitch=clamp(player.pitch-dy*.0025,-1.25,1.25)}
$('start').onclick=start;$('hold').onclick=pause;$('sound').onclick=()=>{muted=!muted;$('sound').textContent='声音 '+(muted?'关':'开')};$('charge').onclick=charge;
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement)fallback=false;else pause()});
onmousemove=e=>{if(mode==='play'&&document.pointerLockElement)look(e.movementX,e.movementY)};
canvas.onpointerdown=e=>{if(mode!=='play')return;if(e.pointerType==='mouse'){if(e.button===0){held=true;fire()}if(!document.pointerLockElement)fallback=true}if(!document.pointerLockElement){drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)}};
canvas.onpointermove=e=>{if(drag?.id===e.pointerId&&!document.pointerLockElement){look((e.clientX-drag.x)*1.5,(e.clientY-drag.y)*1.5);drag.x=e.clientX;drag.y=e.clientY}};
onpointerup=e=>{if(e.pointerType==="mouse")held=false};canvas.onlostpointercapture=()=>{drag=null;held=false};$('trigger').onpointerdown=e=>{e.preventDefault();$('trigger').setPointerCapture(e.pointerId);held=true;fire()};$('trigger').onlostpointercapture=()=>held=false;
const pad=$('stick');function steer(e){const b=pad.getBoundingClientRect();stick=[clamp((e.clientX-b.left-b.width/2)/30,-1,1),clamp((e.clientY-b.top-b.height/2)/30,-1,1)]}pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);steer(e)};pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))steer(e)};pad.onlostpointercapture=()=>stick=[0,0];
onkeydown=e=>{if(mode!=='play')return;keys.add(e.code);if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='KeyR')charge();if(e.code==='Escape'||e.code==='KeyP')pause()};onkeyup=e=>keys.delete(e.code);onblur=pause;
function frame(now){const dt=Math.min(.055,(now-last)/1000);last=now;if(mode==='play'||mode==='menu')clock+=dt;if(mode==='play')update(dt);else if(mode==='menu')animateDrones(clock);render();requestAnimationFrame(frame)}
try{if(!gl)throw Error('WebGL unavailable');initGL();station();reset();requestAnimationFrame(frame)}catch(err){console.error(err);$('brief').textContent='无法启动 3D 渲染。请使用开启硬件加速的浏览器，或更新显卡驱动后重试。';$('start').textContent='重新加载';$('start').onclick=()=>location.reload()}
