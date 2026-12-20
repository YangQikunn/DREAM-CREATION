let mode='title',g=newRun(),timer=0,prev=0,acc=0,keys=new Set(),pointer=null,brakes=null
let trails=[],fx=[],cx=0,cy=0,shake=0
const coarse=matchMedia('(pointer:coarse)').matches
let best=0,muted=false
try{best=Number(localStorage.frostBest)||0;muted=localStorage.frostMute==='1'}catch{}
const audio={},loops={}
let ac,master
function enableAudio(){
  if(muted||!window.AudioContext)return
  if(!ac){
    ac=new AudioContext();master=ac.createGain();master.connect(ac.destination)
    for(let name of ['motor','skid','gate','crash','ice']){
      fetch('./audio/'+name+'_01.wav').then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)).then(b=>{
        audio[name]=b
        if(name==='motor'||name==='skid')loops[name]=play(name,0,true)
      }).catch(()=>{})
    }
  }
  ac.resume().catch(()=>{})
}
function play(name,level=.56,loop=false,rate=1){
  if(!audio[name])return
  let s=ac.createBufferSource(),v=ac.createGain()
  s.buffer=audio[name];s.loop=loop;s.playbackRate.value=rate;v.gain.value=level
  s.connect(v);v.connect(master);s.start();return {s,v}
}
function soundState(){
  $('sound').classList.toggle('muted',muted)
  $('sound').setAttribute('aria-label',muted?'开启声音':'关闭声音')
  if(ac)master.gain.value=muted?0:1
}
$('sound').onclick=()=>{
  muted=!muted;enableAudio();soundState()
  try{localStorage.frostMute=muted?'1':'0'}catch{}
}
soundState()
function resize(){
  const h=mode==='title'||dialog==='help'?(innerWidth/innerHeight<.58?291:248):405
  const z=max(innerHeight/h,innerWidth/(h*2.12),min(innerWidth/(h*.62),innerHeight/(h*1.36)))
  W=scene.width=round(innerWidth/z);H=scene.height=round(innerHeight/z)
  ctx.imageSmoothingEnabled=false
}
let dialog=''
function clearInput(){
  keys.clear();pointer=brakes=null
  $('stick').style.cssText='';$('stick').firstElementChild.style.transform=''
  $('drift').classList.remove('held')
}
function screen(name,d=''){
  mode=name;dialog=d;document.body.dataset.mode=mode;clearInput();resize()
  if(mode!=='play')for(let l of Object.values(loops))l.v.gain.value=0
  $('record').textContent=best?'最快撤离  '+format(best):''
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
}
function start(){
  enableAudio();g=newRun();trails=[];fx=[];cx=0;cy=-22;acc=0;shake=0
  screen('play')
  $('hint').textContent=coarse?'拖动转向 · 短按漂移，松开回稳':'方向键 / WASD 转向 · 短按空格漂移，松开回稳'
  hud()
}
function popup(id){
  if(id==='pause'&&mode!=='play')return
  screen('dialog',id)
  let instructions=coarse?'拖动屏幕转向，右手短按漂移':'方向键 / WASD 转向，短按空格漂移'
  let goal='<strong>穿过 5 个蓝色信标，再到金色出口</strong>'
  let tip='撞红色消防栓造冰，让追兵打滑'
  let msg,head
  if(id==='help'){
    head='驾驶指南'
    msg=goal+'<br>自动加速，松开方向保持车头朝向<br>'+instructions+'<br>松开漂移恢复抓地力<br>'+tip+'<br>绕回来时小心自己也会滑<br>撞墙或被撞共 5 次就会出局'
  }else if(id==='pause'){
    head='追逐暂停';msg=goal+'<br>'+instructions+'<br>'+tip
  }else{
    let win=id==='escaped',record=win&&(!best||g.time<best)
    let saved=false
    if(record){
      best=g.time
      try{localStorage.frostBest=best;saved=true}catch{}
    }
    head=win?'成功突围':'车辆报废'
    msg='<strong>'+format(g.time)+'　·　信标 '+g.score+' / 5</strong><br>警车打滑 '+g.slips+' 次　·　剩余耐久 '+g.hp+'<br>'+
      (win?(record?'新纪录'+(saved?'已保存':'（仅本次有效）'):'最快撤离 '+format(best)):g.cause+(g.cause==='撞上街墙'?'，试试提前转向':'，试试撞栓造冰'))
    if(win)play('gate',.53,false,1.5)
  }
  $('headline').textContent=head;$('detail').innerHTML=msg
  $('primary').textContent=id==='pause'?'继续追逐':id==='help'?'开始追逐':'再来一局'
}
function format(t){return String(~~(t/60)).padStart(2,'0')+':'+String(~~t%60).padStart(2,'0')+'.'+~~(t*10%10)}
$('home').onclick=()=>screen('title')
$('primary').onclick=()=>dialog==='pause'?screen('play'):start()
$('start').onclick=start;$('help').onclick=()=>popup('help');$('pause').onclick=()=>popup('pause')
addEventListener('resize',resize)
addEventListener('blur',()=>popup('pause'))
document.addEventListener('visibilitychange',()=>{if(document.hidden)popup('pause')})
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  if(e.code==='Escape'&&!e.repeat){
    if(mode==='play')popup('pause')
    else if(dialog==='pause')screen('play')
    else screen('title')
  }
  if(mode!=='play'){
    if(e.code==='Enter'&&!e.repeat&&document.activeElement===document.body){
      if(mode==='title')start();else $('primary').click()
    }
    return
  }
  if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
  keys.add(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
$('drift').onpointerdown=e=>{
  brakes=e.pointerId;$('drift').classList.add('held')
}
addEventListener('pointerdown',e=>{
  if(mode!=='play'||e.target.closest('button,a')||pointer)return
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY}
  if(coarse){
    let box=$('stick').getBoundingClientRect()
    if(hypot(box.x+49-e.clientX,box.y+49-e.clientY)<60){
      pointer.x=box.x+49;pointer.y=box.y+49;steer(e)
    }else $('stick').style.cssText='left:'+(pointer.x-49)+'px;top:'+(pointer.y-49)+'px'
  }
})
function steer(e){
  if(pointer?.id!==e.pointerId)return
  let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y,d=hypot(dx,dy)
  let a=atan2(dx,-dy),snap=round(a/(PI/2))*PI/2
  pointer.a=d<6?undefined:abs(a-snap)<.27?snap:a
  let k=min(1,29/(d||1))
  $('stick').firstElementChild.style.transform='translate('+dx*k+'px,'+dy*k+'px)'
}
addEventListener('pointermove',steer)
function release(e){
  if(e.pointerId===brakes){brakes=null;$('drift').classList.remove('held')}
  if(e.pointerId===pointer?.id){pointer=null;$('stick').style.cssText='';$('stick').firstElementChild.style.transform=''}
}
addEventListener('pointerup',release);addEventListener('pointercancel',release)
function input(){
  let key=(a,b)=>+(keys.has('Key'+a)||keys.has('Arrow'+b))
  let x=key('D','Right')-key('A','Left'),y=key('W','Up')-key('S','Down')
  return {a:x||y?atan2(x,y):pointer?.a,brake:keys.has('Space')||brakes!==null}
}
function drawWorld(x,y){
  c.fillStyle='#1c2c51';c.fillRect(x-W,y-H,W*2,H*2)
  c.drawImage(city,-half,-half)
}
function tracks(o){
  const dx=cos(o.a)*5,dy=sin(o.a)*5,x=o.x-dy*1.7,y=o.y+dx*1.7
  let pos=[x-dx,y-dy,x+dx,y+dy]
  if(o.last)trails.push([o.last,pos,g.time,o.id])
  o.last=pos
  if(rand()<.4||o.spin||o.slide){
    fx.push({x,y,vx:rand()*46-23,vy:rand()*46-23,life:.34,size:rand()>.7?2:1,color:'#e6faff'})
  }
}
function burst(x,y,type){
  for(let i=0;i<45;i++){
    let a=rand()*PI*2,r=rand()*121
    fx.push({x,y,vx:cos(a)*r,vy:sin(a)*r,life:rand()*.53+.22,size:1+~~(rand()*3),
      color:type==='crash'?'#ffb04d':i%2?'#b5ffff':'#fff'})
  }
}
function tick(dt){
  acc+=dt
  const move=input()
  while(acc>=STEP&&!g.ends){update(g,move);acc-=STEP}
  let p=g.p
  for(let event of g.events){
    const [type,x,y]=event;burst(x,y,type);play(type,.6,false,.97+rand()*.08)
    if(type==='crash')shake=.26
  }
  g.events.length=0
  if(g.ends){popup(g.ends);return}
  for(let o of [p,...g.cops])tracks(o)
  while(trails.length&&trails[0][2]<g.time-5)trails.shift()
  shake=max(0,shake-dt)
  for(let f of fx){f.x+=f.vx*dt;f.y+=f.vy*dt;f.life-=dt}
  fx=fx.filter(f=>f.life>0)
  cx+=(p.x+p.vx*.26-cx)*(1-Math.exp(-dt*8))
  cy+=(p.y+p.vy*.26-cy)*(1-Math.exp(-dt*8))
  if(loops.motor){
    loops.motor.v.gain.value=.47
    loops.motor.s.playbackRate.value=.68+hypot(p.vx,p.vy)*.006
  }
  if(loops.skid)loops.skid.v.gain.setTargetAtTime(move.brake||p.slide?.47:min(.32,abs(p.vx*cos(p.a)+p.vy*sin(p.a))*.005),ac.currentTime,.04)
  hud()
}
function hud(){
  let html=''
  for(let i=0;i<5;i++)html+='<i class="'+(i<g.hp?'':'empty')+'"></i>'
  if($('health').dataset.hp!=g.hp){$('health').innerHTML=html;$('health').dataset.hp=g.hp}
  $('count').textContent=g.score===5?'出口':'◆ '+g.score+'/5'
  $('count').style.color=g.score===5?'#ffd350':''
  $('clock').textContent=format(g.time)
  $('notice').textContent=g.until>g.time?g.msg:g.p.slide?'冰面打滑':''
  if(g.time>4)$('hint').textContent=g.time<8?'撞红色消防栓造冰，甩开警车':''
  c=$('map').getContext('2d');c.clearRect(0,0,98,98)
  for(let i=0;i<5;i++){
    rect(5,6+i*20,88,6,'#476186');rect(6+i*20,5,6,88,'#476186')
  }
  function dot(q,color,w){rect(49+q.x*20/GRID-w/2,49+q.y*20/GRID-w/2,w,w,color)}
  for(let q of g.goals)dot(q,'#56ffff',6)
  if(!g.goals.length)dot(g.exit,'#ffda39',8)
  for(let o of g.cops)dot(o,'#ff3a62',4)
  dot(g.p,'#0b132a',9);dot(g.p,'#ffca2e',6)
  c=ctx
}
function beacon(q){
  let col=g.goals.length?'#4effff':'#ffda4e'
  c.save();c.translate(q.x,q.y)
  glow(0,0,65,col,.56)
  c.strokeStyle=col;c.lineWidth=2;c.setLineDash([8,4]);c.lineDashOffset=-timer*15
  c.beginPath();c.arc(0,0,GATE_RADIUS,0,2*PI);c.stroke()
  c.translate(0,sin(timer*4)*3);c.rotate(PI/4)
  rect(-12,-12,24,24,'#142847');rect(-10,-10,20,20,col);rect(-6,-6,12,12,'#153d62');rect(-3,-3,6,6,'#fff')
  c.restore()
}
function action(){
  let p=g.p,all=[...g.cops,p],q=target(g)
  c.save();c.translate(round(W/2-cx+shake*(rand()-.5)*24),round(H/2-cy+shake*(rand()-.5)*24))
  drawWorld(cx,cy)
  for(let f of g.ice)frozen(f,g.time)
  for(let [a,b,t,id] of trails){
    if(abs(a[0]-cx)>W/2+20||abs(a[1]-cy)>H/2+20)continue
    c.globalAlpha=(1-(g.time-t)/5)*(id?.33:.65)
    for(let j of [0,2])line(a[j],a[j+1],b[j],b[j+1],'#0c1227',2.3)
  }
  c.globalAlpha=1
  for(let t of g.taps)if((!t.ready||t.ready<g.time)&&abs(t.x-cx)<W/2+25&&abs(t.y-cy)<H/2+25)hydrant(t,timer)
  for(let b of g.goals.length?g.goals:[g.exit])beacon(b)
  for(let o of all)lights(o,timer)
  for(let f of fx){c.globalAlpha=min(1,f.life*4);rect(f.x,f.y,f.size,f.size,f.color)}
  c.globalAlpha=1
  for(let o of all)car(o,timer)
  if(dist(q,p)>65){
    c.translate(p.x,p.y);c.rotate(atan2(q.x-p.x,p.y-q.y))
    poly([[-9,-32],[0,-44],[9,-32],[0,-35]],'#071834')
    poly([[-7,-34],[0,-43],[7,-34],[0,-37]],g.goals.length?'#64ffff':'#ffe557')
  }
  c.restore()
  if(shake)rect(0,0,W,H,'#ff243322')
}
// The starting scene uses the same streets and sprites as the chase.
function intro(){
  let t=timer
  c.save();c.translate(round(W*.5),round(H*.49));c.rotate(-.32)
  c.save();c.translate(21,-42);drawWorld(0,0);c.restore()
  let team=[{x:-52,y:9,a:1.29,id:1},{x:26,y:54,a:-.26,id:2},{x:2,y:0,a:1.15+.04*sin(t*1.7)}]
  for(let o of team){
    for(let s of [-5,5]){
      c.beginPath();c.moveTo(o.x+s*cos(o.a),o.y+s*sin(o.a))
      if(!o.id)c.bezierCurveTo(-52,50+s,4+s,75,-18+s,180)
      else if(o.id===1)c.bezierCurveTo(-116,s+44,-100,s-28,-230,s-14)
      else c.bezierCurveTo(55+s,110,18+s,132,39+s,210)
      c.strokeStyle='#121c38a8';c.lineWidth=2.3;c.stroke()
    }
  }
  for(let i=0;i<5;i++)cone(72+i*10,29)
  hydrant({x:67,y:-73},t)
  for(let o of team)lights(o,t)
  for(let o of team){
    for(let i=0;i<80;i++){
      let k=(i*.83371+t*1.52)%1,s=(i%2?1:-1)*(5+k*13*sin(i*374)),h=12+k*44
      let u=o.x-sin(o.a)*h+s*cos(o.a),v=o.y+cos(o.a)*h+s*sin(o.a)
      if(!o.id)v+=k*17
      c.globalAlpha=(1-k)*.97;rect(u,v,i%7?1:2,i%7?1:2,'#fff')
    }
    c.globalAlpha=1;car(o,t)
  }
  c.restore()
}
function snow(){
  for(let i=0;i<W*H/550;i++){
    let size=i%9?1:2,x=(i*173.718+timer*(8+i%15)+sin(i+timer)*3)%W,y=(i*i*327.351+timer*(10+i%27))%H
    rect(x,y,size,size,['#c1dbff74','#f6fcffbb','#a8bbf74a'][i%3])
  }
}
function frame(now){
  let dt=min(.06,(now-prev)/1000);prev=now;timer+=dt
  if(mode==='play')tick(dt)
  if(mode==='title'||dialog==='help')intro()
  else action()
  snow()
  requestAnimationFrame(frame)
}
screen('title');requestAnimationFrame(frame)
