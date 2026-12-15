// El fallo es un estado breve de la simulación. La cámara, el mundo y el
// personaje siguen vivos. Solo se restaura el trabajo de la estación activa.
let setback=null,frameRisk=0,frameActive=false
const looseBoards=Array.from({length:4},(_,i)=>{
 const plank=board.clone()
 plank.material=mat([0x945932,0xb47643,0x9a6032,0xbf814c][i])
 plank.position.set(0,.105,-18.92-i*.403)
 plank.visible=false;scene.add(plank);return plank
})
const failInfo={
 arch:[2.44,'Se vino abajo el arco','Volvé a colocar las seis piedras y la clave.'],
 plank:[1.66,'Se soltaron las tablas','Alineá el martillo con el clavo antes de golpear.'],
 frame:[1.87,'El marco perdió el equilibrio','Llevalo al centro con movimientos cortos.'],
 gate:[1.32,'La hoja se soltó','Soltá en verde para encajar la bisagra.'],
 hoist:[1.94,'La carga se deslizó','Probá otra vez con tirones más cortos.'],
 well:[1.49,'Se te escapó el balde','Aflojá la soga antes de llegar al extremo.']
}
function resetSetback(){
 if(setback)scene.remove(setback.debris)
 setback=null;frameRisk=0;frameActive=false
 for(const plank of looseBoards)plank.visible=false
 $('setback').hidden=true
 document.body.classList.remove('falling')
}
function fallingBody(s,m,velocity,spin,half,delay=0,kind=s.kind){
 const b={m,velocity,spin,half,delay,kind,hit:false,sleep:false}
 m.visible=true;s.debris.add(m);s.parts.push(b);return b
}
function startSetback(kind,detail){
 if(setback||film||paused||region)return
 const [duration,title,help]=failInfo[kind]
 const s=setback={kind,t:0,duration,debris:group(scene),parts:[],dust:[],power:force,
    shake:0,strikes:0,tilt:loadTilt,height:liftHeight,roll:lever,slot:clinch,warning:detail||help}
 if(kind==='arch'){
  const top=archOrder[placed],sign=lever<.5?-1:1
  // La pieza mal asentada cae primero. Las juntas vecinas ceden una a una.
  for(let idx of [top,...archOrder.slice(0,placed).reverse(),...stoneBase]){
   let active=idx===top,move=active?sign:idx<6?-1:1
   let m=arch[idx].clone()
   m.position.copy(archLoc(idx))
   if(active){
    m.position.z+=.18
    if(mode==='guide'){m.position.x+=(lever-.5)*2.43;m.position.y+=.44}
    else m.position.y+=.95-(clinch+force)*.43
   }
   let delay=active?0:.071+.036*Math.abs(idx-top)+.015*(6-Math.abs(idx-6))
   fallingBody(s,m,V(active?move*.95:move*(.43+.18*Math.cos(idx)),active?-.59:.11,.31+.62*Math.sin(idx*8.1)),
    V(.58*Math.sin(idx*5.1),move*.76,move*(1.13+.75*Math.cos(2*idx))),[.24,idx===6?.393:.343,.41],delay)
  }
  // El puntaje conseguido antes del arco sobrevive al derrumbe.
  placed=clinch=0;perfect=archScore;phase=9;mode='guide';updateGoal()
  tone(116,.36,.13,0,'triangle',32)
  for(let k=0;k<4;k++)tone(223-17*k,.124,.08,.065*k,'triangle',81)
 }else if(kind==='plank'){
  let sign=lever<[.3,.68,.44,.78][plankCount]?-1:1
  for(let i=plankCount;i>=0;i--){
   let m=looseBoards[i].clone(),current=i===plankCount
   if(current)m.position.x=(lever-.5)*.52
   fallingBody(s,m,V(sign*(current?1:.26),current?3.23:1.82,-.39-.24*i),V(sign*(current?3.74:1.32),.25*sign,sign*.23),[3,.058,.195],.057*(plankCount-i))
  }
  plankCount=0;tone(202,.23,.24,0,'triangle',75)
 }else if(kind==='frame'){
  let m=windowPiece.clone()
  m.position.set(5.04,1.68+progress*3.2,-13)
  m.rotation.x=(lever-.5)*1.08
  let direction=Math.sign(m.rotation.x)||1
  fallingBody(s,m,V(-.22,-.31,-.42*direction),V(direction*1.79,0,0),[.085,1.495,.825])
  tone(317,.47,.09,0,'triangle',95)
 }else if(kind==='gate'){
  s.angle=1.12*(1-cl(force*1.34));s.swing=.24
  tone(207,.31,.115,0,'triangle',72)
 }else if(kind==='hoist'){
  s.height=Math.max(.25,liftHeight)
  for(let i=0;i<12;i++){
   const side=i%2?1:-1
   let m=box(s.debris,[0xac553b,0xc2734f,0xb46445][i%3],5+Math.sin(loadTilt)*.94+.26*(i%3-1),s.height+.18+Math.floor(i/6)*.16,-2.8+side*.217,.24,.15,.418)
   fallingBody(s,m,V((i%3-1)*.92+Math.cos(i*6.75)*.44,.26+.17*(i%4),side*(.45+.083*i)),V(side*2.84,1.85,Math.cos(i*3.3)*3.4),[.12,.075,.209],.012*i)
  }
  tone(410,.27,.087,0,'triangle',61)
 }else if(kind==='well'){
  s.height=Math.max(.24,.17+progress*1.2);s.hitTime=Math.sqrt(s.height/5)
  tone(473,.24,.09,0,'triangle',119)
 }
 progress=force=stress=impulse=0;frameRisk=0;frameActive=false
 velocity.setScalar(0);clearInput();silence()
 line.hidden=notice.hidden=promptBtn.hidden=mark.hidden=true
 const el=$('setback')
 el.querySelector('strong').textContent=title
 el.querySelector('span').textContent=s.warning
 el.querySelector('i').style.transform='scaleX(1)'
 el.hidden=false;document.body.classList.add('falling')
 record()
}
function scatter(s,p,strength,color,water=false){
 let count=water?26:strength>3?15:7
 for(let i=0;i<count&&s.dust.length<128;i++){
  let dot=oval(s.debris,color,p.x,p.y,p.z,.04,.04,.04,roughG)
  dot.castShadow=false;dot.receiveShadow=false
  let angle=i*2.41+s.strikes*.37,r=.4+.29*(i%5),up=water?2.8+i%6*.43:.59+.32*(i%7)
  s.dust.push({dot,vel:V(Math.sin(angle)*r,up,Math.cos(angle)*r),age:0,life:.29+(i%7)*.06,r:water?.043:.022+.013*(i%4)})
 }
}
function thud(s,p,v){
 s.shake=Math.max(s.shake,Math.min(.066,v*.0075))
 if(s.strikes++<9){
  let rock=s.kind==='arch'||s.kind==='hoist'
  tone(rock?92+s.strikes*5:181+s.strikes*12,.34,Math.min(.27,.032*v),0,'triangle',rock?34:72)
  tone(rock?304:401,.106,.057,.019,'triangle',rock?94:167)
 }
 scatter(s,V(p.x,.15,p.z),v,s.kind==='plank'?0xb68853:0xd4b382)
}
function halfHeight(b){
 // Proyección de las tres aristas del objeto rotado sobre la vertical.
 const {x,y,z,w}=b.m.quaternion,[a,h,c]=b.half
 return Math.abs(2*(x*y+w*z))*a+Math.abs(1-2*(x*x+z*z))*h+Math.abs(2*(y*z-w*x))*c
}
function gravityStep(s,h){
 for(const b of s.parts){
  if(s.t<b.delay||b.sleep)continue
  let {m,velocity:v,spin:w}=b,p=m.position
  v.y-=9.81*h;p.addScaledVector(v,h)
  m.rotation.x+=w.x*h;m.rotation.y+=w.y*h;m.rotation.z+=w.z*h
  const floor=halfHeight(b)+(b.kind==='plank'||b.kind==='frame'?.064:.01)
  if(p.y<=floor&&v.y<0){
   const impact=-v.y
   if(!b.hit){thud(s,p,impact);b.hit=true}
   p.y=floor;v.y*=b.kind==='arch'?-.208:-.27;v.x*=.58;v.z*=.58;w.multiplyScalar(.57)
   if(impact<.44){v.setScalar(0);w.setScalar(0);b.sleep=true}
  }
 }
 if(s.kind!=='arch'&&s.kind!=='hoist')return
 const gap=s.kind==='arch'?.566:.211
 for(let i=0;i<s.parts.length;i++)for(let j=0;j<i;j++){
  let a=s.parts[i],b=s.parts[j]
  if(s.t<a.delay||s.t<b.delay||a.sleep&&b.sleep)continue
  let delta=a.m.position.clone().sub(b.m.position),dist=delta.length()
  if(dist>=gap||dist<.0001)continue
  delta.multiplyScalar(1/dist)
  const strength=Math.max(0,b.velocity.clone().sub(a.velocity).dot(delta))*.57
  // Contacto entre piedras. Se prioriza la separación lateral al tocar el piso.
  if(a.hit&&b.hit){delta.y=0;delta.normalize()}
  for(let [obj,sgn] of [[a,1],[b,-1]]){
   if(!obj.sleep){
    obj.m.position.addScaledVector(delta,sgn*(gap-dist)*.45)
    obj.velocity.addScaledVector(delta,sgn*strength)
   }
  }
 }
}


function setbackTick(dt){
 const s=setback
 s.t+=dt;s.shake*=Math.exp(-dt*8.5)
 $('setback').querySelector('i').style.transform='scaleX('+cl(1-s.t/s.duration)+')'
 for(let i=0;i<2;i++)gravityStep(s,dt*.5)
 if(s.kind==='gate'){
  s.swing+=dt*6.1*(.53+Math.sin(s.angle))
  s.angle+=dt*s.swing
  if(s.angle>1.536){if(!s.strikes)thud(s,V(s.slot?.8:-.8,0,-8.54),6.32);s.angle=1.536;s.swing*=-.21}
 }
 if(s.kind==='hoist'){
  let h=s.height-4.905*s.t*s.t
  liftHeight=Math.max(.13,h)
  platform.position.set(5+Math.sin(s.t*7)*.16,liftHeight,-2.8)
  platform.rotation.z=h>.13?s.t*.36:.06*Math.sin(20*s.t)*Math.exp(-2*s.t)
  cord(lineA,V(5,5.25,-2.8),platform.position.clone().add(V(0,1,0)))
 }
 if(s.kind==='well'){
  bucket.position.y=Math.max(.13,s.height-5*s.t*s.t)
  bucket.rotation.z=.32*Math.sin(9*s.t)*Math.exp(-s.t)
  cord(waterCord,V(-9,2.12,2),bucket.position.clone().add(V(0,.43,0)))
  if(s.t>=s.hitTime&&!s.strikes){
   s.strikes++;tone(119,.32,.15,0,'triangle',46)
   for(let i=0;i<8;i++)tone(249+i*27,.12,.04,.038*i,'sine',590)
   scatter(s,V(-9,.86,2),5,0x95d0d8,true)
  }
 }
 for(let d of s.dust){
  if(!d.dot.visible)continue
  d.age+=dt;d.vel.y-=9.81*dt;d.dot.position.addScaledVector(d.vel,dt)
  let r=d.r*(1-d.age/d.life)
  d.dot.scale.set(r,s.kind==='well'?r*1.54:r,r)
  if(d.age>=d.life||d.dot.position.y<0)d.dot.visible=false
 }
 pose(hero,time,dt,0,s.t<.57?'pull':'',cl(1-s.t*1.74))
 for(let i=1;i<4;i++)pose(actors[i],time+1.63*i,dt,0)
 dustStep(dt)
 if(s.t>=s.duration)finishSetback()
}
function displayLooseWork(){
 for(let i=0;i<4;i++)looseBoards[i].visible=phase===16&&i<plankCount
 if(!setback)return
 const s=setback
 for(let line of extraLines)line.visible=false
 guiding.visible=dolly.visible=hammer.visible=false
 if(s.kind==='arch')for(let m of arch)m.visible=false
 if(s.kind==='plank')board.visible=false
 if(s.kind==='frame')windowPiece.visible=false
 if(s.kind==='hoist')winchLoad.visible=false
 if(s.kind==='gate')doors[s.slot].rotation.x=-s.angle
}
function finishSetback(){
 const prev=setback.kind
 resetSetback();clearInput()
 edgeT=time+.34;phaseT=time;stress=force=impulse=progress=0
 if(prev==='arch'){lever=.05;impulse=.07;liftHeight=3.6}
 if(prev==='frame')lever=.5
 if(prev==='plank'){lever=.125;swing=0}
 if(prev==='well')bucket.rotation.z=0
 if(prev==='hoist'){loadTilt=tiltV=hoistV=0;liftHeight=.2}
 animateProps(0);extraProps();record()
}
function archDone(){playFilm('walls')}
