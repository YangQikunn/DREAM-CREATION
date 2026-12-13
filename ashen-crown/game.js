const el = id => document.getElementById(id);
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const keys = new Set(), touches = new Map();
const sites = [155,272,395,540,658,782,915,1043,1160];
let mode='intro', buildings, dragonX, dragonY, facing, hp, energy, spent, invulnerable;
let shakeUntil=0;
let camera=0, elapsed=0, sceneTime=0, destroyed=0, bolts=[], fire=false, last=0, audio, audible=false, crackle=0;
function reset(){
  buildings=sites.map((x,id)=>({x,id,tower:id%3===2,w:id%3===2?28:39+(id%2)*7,max:id%3===2?115:78,hp:id%3===2?115:78,cool:2.4}));
  shakeUntil=0;dragonX=65;dragonY=156;facing=1;hp=energy=100;spent=false;invulnerable=0;camera=0;elapsed=destroyed=0;bolts=[];clearInput();updateHUD();
}
function clearInput(){keys.clear();touches.clear();fire=false}
function pressed(code){return keys.has(code)||Array.from(touches.values()).includes(code)}
function sound(from,to,duration,shape='triangle',volume=.045){
  if(!audio||!audible)return;
  const o=audio.createOscillator(),g=audio.createGain(),n=audio.currentTime;
  o.type=shape;o.frequency.setValueAtTime(from,n);o.frequency.exponentialRampToValueAtTime(to,n+duration);
  g.gain.setValueAtTime(volume,n);g.gain.exponentialRampToValueAtTime(.0001,n+duration);o.connect(g);g.connect(audio.destination);o.start(n);o.stop(n+duration);
}
el('sound').onclick=()=>{audible=!audible;if(audible){const A=window.AudioContext||window.webkitAudioContext;if(A){audio=audio||new A();audio.resume();sound(160,260,.16)}}el('sound').textContent='声音 · '+(audible?'开':'关');el('sound').setAttribute('aria-pressed',audible)};
function updateHUD(){el('count').textContent='焚毁 '+destroyed+' / 9';el('life').value=hp;el('heat').value=energy;el('position').textContent=dragonX<440?'西境 · 林口':dragonX<860?'谷中 · 旧市集':'东境 · 钟楼'}
function panel(chapter,title,story,button){
  el('chapter').textContent=chapter;el('title').textContent=title;el('story').textContent=story;el('start').textContent=button;el('panel').hidden=false;el('start').focus({preventScroll:true});
}
function finish(win){
  mode=win?'win':'lost';clearInput();el('pause').disabled=true;
  panel(win?'终章　/　新王登基':'终章　/　龙坠灰谷',win?'钟声归我':'王冠坠地',win?'最后一口钟熔成了铜水。我用它浇了一顶王冠。明夜，邻谷会准时献上贡金。':'我折翼落在钟楼的影子里。那口该死的钟，竟敢为我敲响。',win?'再次征伐　↻':'重新展翼　↻');
  el('voice').textContent='本次焚毁 '+destroyed+' / 9 座建筑 · 用时 '+Math.floor(elapsed)+' 秒';sound(win?130:100,win?330:32,.5)
}
function pause(){if(mode!=='play')return;mode='paused';clearInput();el('pause').disabled=true;panel('征伐暂歇','盘旋待命','村庄的钟声停在这一刻。','继续征伐　→')}
el('pause').onclick=pause;
el('start').onclick=()=>{if(mode!=='paused'){reset();el('voice').textContent='“先烧林口的屋顶。让钟楼看着。”'}document.body.classList.add("active");mode='play';el('panel').hidden=true;el('pause').disabled=false;last=performance.now();sound(110,180,.18)};
const controls=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','Space'];
window.addEventListener('keydown',e=>{
  if((e.code==='KeyP'||e.code==='Escape')&&!e.repeat){if(mode==='paused')el('start').click();else pause();return}
  if(mode==='play'&&controls.includes(e.code)){e.preventDefault();keys.add(e.code)}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{if(mode!=='play')return;e.preventDefault();b.setPointerCapture(e.pointerId);touches.set(e.pointerId,b.dataset.key)};
  b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>touches.delete(e.pointerId)
}
function step(dt){
  elapsed+=dt;invulnerable=Math.max(0,invulnerable-dt);
  let dx=Number(pressed('KeyD')||pressed('ArrowRight'))-Number(pressed('KeyA')||pressed('ArrowLeft'));
  let dy=Number(pressed('KeyS')||pressed('ArrowDown'))-Number(pressed('KeyW')||pressed('ArrowUp'));
  let norm=Math.hypot(dx,dy)||1;if(dx)facing=dx;
  dragonX=clamp(dragonX+dx/norm*125*dt,18,1220);dragonY=clamp(dragonY+dy/norm*105*dt,56,227);
  camera+=(clamp(dragonX-W*.43,0,1250-W)-camera)*(1-Math.exp(-dt*6));
  fire=pressed('Space')&&!spent;
  energy=clamp(energy+(fire?-25:32)*dt,0,100);
  if(energy===0){spent=true;el('voice').textContent='龙息耗尽，松开喷火可恢复。'}if(spent&&energy>=35)spent=false;
  if(fire){crackle-=dt;if(crackle<=0){sound(74,32,.13,'sawtooth',.023);crackle=.12}}
  for(const b of buildings){
    if(b.hp<=0)continue;
    let roof=246+b.id%3*5-(b.tower?48:23);
    let reach=(b.x-dragonX)*facing-40, drop=roof-(dragonY-15);
    if(fire&&reach>=-b.w*.5&&reach<=138+b.w*.5&&Math.abs(drop-reach*.85)<22+b.w*.39){
      b.hp=Math.max(0,b.hp-dt*74);
      if(b.hp===0){b.fell=elapsed;shakeUntil=elapsed+.32;destroyed++;energy=Math.min(100,energy+16);sound(120,30,.25,'sawtooth');el('voice').textContent=destroyed===3?'“钟还响着。往东飞。”':destroyed===6?'“最后一座钟楼，我要它的铜。”':'“把这片灰，记在我的名下。”';continue}
    }
    if(!b.tower||Math.abs(b.x-dragonX)>230)continue;
    b.cool-=dt;if(b.cool<=0){let ax=dragonX-b.x,ay=dragonY-roof,len=Math.hypot(ax,ay)||1;bolts.push({x:b.x,y:roof,vx:ax/len*94,vy:ay/len*94,life:3.1});b.cool=2.8;sound(450,285,.09)}
  }
  for(const a of bolts){
    a.x+=a.vx*dt;a.y+=a.vy*dt;a.life-=dt;
    if(invulnerable===0&&Math.abs(a.x-dragonX)<21&&Math.abs(a.y-dragonY)<12){
      hp=Math.max(0,hp-20);a.life=0;invulnerable=.8;sound(150,48,.21,'square',.03);el('voice').textContent='中箭！改变高度，或先焚毁守军钟楼。'
    }
  }
  bolts=bolts.filter(a=>a.life>0);updateHUD();if(destroyed===buildings.length||hp===0)finish(hp>0);
}
function flames(x,y,dir,t){
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.rotate(.704);
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<30;i++){
    const v=(i/30+t*1.3)%1;
    glow(v*176,Math.sin(v*19-t*12)*v*7,7+v*25,'#ff35005a');
  }
  for(let j=0;j<3;j++){
    const upper=[],lower=[];
    for(let i=0;i<=40;i++){
      let v=i/40,u=178*v*(1-j*.1),r=(3+v*16)*(1-j*.28)*Math.min(1,(1-v)*6);
      upper.push([u,-r*(1+.38*Math.sin(i*1.2-t*19))]);
      lower.push([u,r*(1+.34*Math.cos(i*.9-t*21))]);
    }
    poly([...upper,...lower.reverse()],['#ed3904','#ff8a18','#fff5a4'][j]);
  }
  ctx.restore();
}
function burn(b,x,t){
  if(b.hp===b.max)return;
  const age=b.hp>0?0:elapsed-b.fell;
  const y=246+b.id%3*5-(b.hp>0?(b.tower?48:23):4);
  glow(x,y,49,'#ff4b00a6');
  for(let i=0;i<20;i++){
    const v=(noise(i)+t*(.8+noise(i+1)))%1;
    const u=x+(noise(i+35)-.5)*b.w+Math.sin(t*7+i)*v*6;
    const h=(1-v)*(age>1?15:33);
    poly([[u-4,y],[u+v*6,y-h],[u+5,y]],i%3?'#ef4209aa':'#ffbb37');
    rect(u+v*12,y-v*55,1,2,'#ffdf75');
    if(!b.hp&&age<.8)rect(x+(noise(i+2)-.5)*age*105,y-age*(50+noise(i)*80)+155*age*age,3,3,'#311a22');
  }
}
function render(){
  const intro=mode==='intro',cam=intro?165:camera,t=sceneTime;
  ctx.save();
  const shake=Math.max(0,shakeUntil-elapsed);
  if(shake)ctx.translate(Math.sin(t*110)*shake*8,Math.sin(t*142)*shake*9);
  landscape(cam,t);
  for(const b of buildings){
    const x=b.x-cam;
    if(x<-55||x>W+55)continue;
    cottage(b,x,t);burn(b,x,t);
    if(mode==='play'&&b.tower&&b.hp>0&&b.cool<.65)glow(x,201,13,'#fff597');
  }
  if(intro){
    const y=141+Math.sin(t*2)*4;
    dragon(442,y,-1,2.45,t*.52,false);
    flames(342,y-36,-1,t);
  }else{
    dragon(dragonX-cam,dragonY,facing,1,t,invulnerable>.1&&Math.sin(t*35)>0);
    if(fire)flames(dragonX-cam+40*facing,dragonY-15,facing,t);
  }
  for(const a of bolts){
    line(a.x-cam-a.vx*.13,a.y-a.vy*.13,a.x-cam,a.y,'#ffe6b0',2);
    glow(a.x-cam,a.y,6,'#fff6b9');
  }
  foreground(cam);ctx.restore();
}
function frame(now){let dt=Math.min(.045,Math.max(0,(now-last)/1000));last=now;if(mode==='play'||mode==='intro')sceneTime+=dt;if(mode==='play')step(dt);render();requestAnimationFrame(frame)}
reset();requestAnimationFrame(frame);
