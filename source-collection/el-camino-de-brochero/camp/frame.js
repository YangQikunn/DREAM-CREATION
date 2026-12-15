const renderCam=()=>{
$('ui').classList.toggle('archview',mode==='guide'||mode==='key');let at=heroPos.clone().add(V(0,1.27,0)),d=yawPitch.d,e=yawPitch.e,a=yawPitch.a
if(!playing){a=.52;d=5.4;e=.146;at=V(-.45,1.15,9)}
if(mode==='guide'||mode==='key'){a=.20;e=.023;d=8.88;at=V(.5,2.79,-4.45)}
else if(mode==='hoist'){at.add(V(-.38,1.03,-.7));d=5.25;e=.084}
else if(mode==='cart'){at.add(vec(cartYaw,-1.07));e=.437;d=5.75}
else if(mode==='well'||mode==='mix'||mode==='lift'){at.add(V(0,0,-.61));a=mode==='well'?-.78:.74;e=.36;d=4.32}
if(mode==='frame'){a=-.7;e=.19;d=5;at=V(4.6,1.84,-13)}
if(mode==='gate'){a=.22;e=.25;d=6;at=V(0,1.83,-6.7)}
if(mode==='plank'){a=0;e=1.03;d=cam.aspect<1?4.1:2.44;at=V(0,.34,-18.92-plankCount*.403)}
if(mode==='survey'){a=2.77;e=.28;d=5;at=V(0,1,-32)}
if(setback){
 const t=setback.t,v=cl(t*3.7)*cl((setback.duration-t)*3.8)
 if(setback.kind==='arch'){at.lerp(V(0,1.64,-5.8),v);e+=.152*v;d-=v*.72}
 if(setback.kind==='hoist'){at.lerp(V(5,1.21,-2.84),v);a+=.34*v;e+=.18*v}
 if(setback.kind==='frame'){at.y-=v*.45;d+=v}
 if(setback.kind==='gate'){at.z-=v*.81;e+=v*.25}
 if(setback.kind==='plank'){d+=v*.91;e+=.07*v}
}
let f=cl(1-Math.exp(-renderDt*12));if(!playing)camFocus.copy(at);else camFocus.lerp(at,f)
let dir=V(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e))
if(playing&&!mode){for(let q=.65;q<d;q+=.16){let p=camFocus.clone().addScaledVector(dir,q);if(obstacles.some(b=>activeWall(b)&&b.h>p.y-.1&&Math.abs(p.x-b.x)<b.w+.23&&Math.abs(p.z-b.z)<b.d+.23)){d=Math.max(1.36,q-.19);break}}}
let desired=camFocus.clone().addScaledVector(dir,d)
if(!playing)cam.position.copy(desired);else cam.position.lerp(desired,cl(1-Math.exp(-renderDt*16)))
if(setback){let k=setback.shake;cam.position.y+=k*Math.sin(time*53);cam.position.x+=k*.73*Math.sin(time*64)}
cam.lookAt(camFocus);cam.updateMatrixWorld();dome.position.copy(cam.position)
}
let markerTime=0
function radar(){
let g=$('mini').getContext('2d');g.clearRect(0,0,320,320);g.save();g.translate(160,160);g.fillStyle='#24281ff1';g.fillRect(-160,-160,320,320)
g.rotate(yawPitch.a);g.scale(8,8);g.translate(-heroPos.x,-heroPos.z)
g.fillStyle='#625440';g.fillRect(-16,-46,32,62);g.fillStyle='#837254';g.fillRect(-2,-6,4,20);g.fillRect(-16,3,32,2.4)
for(let b of obstacles){if(!activeWall(b))continue;g.fillStyle=b.h>3?'#e2c19a':'#bc9462';g.fillRect(b.x-b.w,b.z-b.d,b.w*2,b.d*2)}
for(let i=1;i<actors.length;i++){if(!actors[i].root.visible)continue;let p=actorAt(i);g.fillStyle=phase===13&&!invited(i)?'#ffdf81':'#b1d9ca';g.beginPath();g.arc(p.x,p.z,.45,0,tau);g.fill()}
if(phase===13)for(let i=1;i<=6;i++)if(!invited(i)){
let p=actorAt(i).clone().sub(heroPos).clampLength(0,17.25).add(heroPos);g.fillStyle='#ffdf81';g.beginPath();g.arc(p.x,p.z,.53,0,tau);g.fill()}
let q=target().clone().sub(heroPos),length=q.length();q.clampLength(0,17.4);g.strokeStyle='#fadb94';g.lineWidth=.16;g.setLineDash([.37,.54]);g.beginPath();g.moveTo(heroPos.x,heroPos.z);g.lineTo(heroPos.x+q.x,heroPos.z+q.z);g.stroke()
g.save();g.translate(heroPos.x+q.x,heroPos.z+q.z);g.rotate(pi/4);g.fillStyle='#ffd369';g.fillRect(-.74,-.74,1.48,1.48);g.restore()
g.translate(heroPos.x,heroPos.z);g.rotate(pi-hero.root.rotation.y);g.fillStyle='white';g.setLineDash([]);g.strokeStyle='#211c10';g.lineWidth=.14;g.beginPath();g.moveTo(0,-1.27);g.lineTo(-.87,.92);g.lineTo(0,.51);g.lineTo(.87,.92);g.closePath();g.fill();g.stroke();g.restore()}
function updateUI(){
if(setback){promptBtn.hidden=mark.hidden=line.hidden=true;ring.visible=false;return}
if(phase===13)pickNeighbor();let dst=target(),d=getDist(),close=near(),npc=phase>=13?-1:nearbyNPC(),engaged=mode&&mode!=='cart'
if(time>flashT)notice.hidden=true
if(!engaged&&mode!=='cart'&&phase!==3)line.hidden=true
let label='',key='E'
if(engaged&&phase>=13){key=mode==='frame'?'A / D':'Espacio';label=({survey:'Tensar',gate:'Levantar',frame:'Equilibrar',plank:'Clavar'})[mode]}else if(engaged){if(mode==='mix'){label='Alternar lados';key='A · D'}else{key='Espacio';label=mode==='guide'?'Asentar':mode==='well'||mode==='hoist'?'Tirar / aflojar':'Cargar / soltar'}}
else if(close)label=stages[phase][3]
else if(npc>0&&phase!==7)label='Hablar con '+['','Ramón','Rosa','Tomás'][npc]
promptBtn.hidden=guided&&!engaged&&phase!==21||!label;let txt='<b>'+localTip(key==='E'&&touchMode?'Acción':key)+'</b>'+label;if(promptBtn.dataset.text!==txt){promptBtn.dataset.text=txt;promptBtn.innerHTML=txt}
$('stam').firstElementChild.style.width=100*stamina+'%'
ring.visible=!engaged&&!close;ring.position.set(dst.x,.035,dst.z);ring.scale.setScalar((phase===7?1.5:1)+Math.sin(time*3)*.046)
mark.hidden=!!engaged||close;let t=dst.clone();t.y=typeof stages[phase][4]==='number'?2.14:1.58;t.project(cam)
if(!mark.hidden){let w=innerWidth,h=innerHeight,x=cl(t.x*.5+.5,.098,.9),y=cl(.5-t.y*.5,.235,.723);if(t.z>=1){x=t.x>0?.09:.91;y=.58}
mark.style.left=x*w+'px';mark.style.top=y*h+'px';mark.firstChild.textContent=stages[phase][2]+' · '+Math.ceil(d)+' m'}
if(time>markerTime){radar();markerTime=time+.071}}
function resize(){
let w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(1.6,devicePixelRatio,1690/w,1060/h));renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=w/h<1?68:52;cam.updateProjectionMatrix()}
function bind(){
$('begin').onclick=()=>start(false);$('fresh').onclick=()=>start(true);$('stop').onclick=$('resume').onclick=pauseGame;$('voice').onclick=()=>say(...lastLines)
$('full').onclick=()=>{try{let p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();p.catch(()=>{})}catch{}}
window.addEventListener('keydown',e=>{
if(mixOpen){if(e.code==='KeyM'&&!e.repeat)toggleMute();return}
if(e.repeat)return;if(assistedKey(e)){e.preventDefault();return}if(setback&&!['Escape','KeyM','KeyO'].includes(e.code)){if(e.code==='Space')e.preventDefault();return}if(e.code==='KeyO'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();openSound();return}if(!playing){if(e.code==='Enter'&&e.target.tagName!=='SELECT'&&e.target.tagName!=='BUTTON')start(false);return}if(e.code==='Escape'){pauseGame();return}if(paused)return
if(film){if(e.code==="Enter")endFilm();if(e.code==="KeyM")toggleMute();return}
if(['Space','ArrowDown','ArrowLeft','ArrowUp','ArrowRight'].includes(e.code))e.preventDefault()
held.add(e.code);switch(e.code){case 'KeyV':say(...lastLines);break;case 'KeyE':doAct();break;case 'Space':pushPower(true);break;case 'KeyF':alignView();break;case 'KeyM':toggleMute();break}})
window.addEventListener('keyup',e=>{if(mixOpen)return;held.delete(e.code);if(e.code==='Space')pushPower(false)})
window.addEventListener('blur',clearInput);window.addEventListener('pagehide',record)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing&&!paused)pauseGame()})
let drag=$('view'),lx=0,ly=0
drag.onpointerdown=e=>{if(!playing||paused||film||setback||api?.aimJob&&api.mode==='timing'&&region)return;drag.setPointerCapture(e.pointerId);lx=e.clientX;ly=e.clientY;drag.focus()}
drag.onpointermove=e=>{if(!drag.hasPointerCapture(e.pointerId)||paused)return;yawPitch.a-=(e.clientX-lx)*.0053;yawPitch.e=cl(yawPitch.e+(e.clientY-ly)*.0045,-.024,1.1);lx=e.clientX;ly=e.clientY}
drag.onwheel=e=>{yawPitch.d=cl(yawPitch.d+e.deltaY*.004,1.9,7.55)}
const stick=$('stick')
function steerTouch(e){let b=stick.getBoundingClientRect(),x=(e.clientX-b.left)/b.width*2-1,z=(e.clientY-b.top)/b.height*2-1,r=Math.max(1,Math.hypot(x,z));cursorPad.x=x/r;cursorPad.z=z/r;stick.firstChild.style.transform='translate('+x/r*28+'px,'+z/r*28+'px)'}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steerTouch(e)};stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))steerTouch(e)};stick.onlostpointercapture=()=>{cursorPad.x=cursorPad.z=0;stick.firstChild.style.transform='none'}
$('act').onclick=()=>{if(atLantern())direct();else doAct()};
for(let [el,fn]of [[$('dash'),v=>v?held.add('ShiftLeft'):held.delete('ShiftLeft')],[$('power'),touchPower],[promptBtn,v=>{if(region&&api.mode)pushPower(v);else if(mode&&mode!=='cart')pushPower(v);else if(v)doAct()}]]){
el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);fn(true)};el.onlostpointercapture=()=>fn(false)}
window.addEventListener('resize',resize)}
let last=0,acc=0,renderDt=.02
function loop(t){
renderDt=cl((t-last)/1000,.001,.125);last=t;requestAnimationFrame(loop);captions();if(paused||mixOpen)return;if(playing)updateNature()
if(region){renderRegion(t);teach();return}
if(film){let prev=film;stepFilm(Math.min((t-film.last)/1000,.5));if(film!==prev)return;film.last=t;renderFilm();return}
if(playing){acc+=renderDt;while(acc>=1/60){tick(1/60);acc-=1/60;if(film||region)return}}else{for(let a of actors)pose(a,t*.001,renderDt,0);animateProps(renderDt)}
renderCam();if(playing&&!film){stageView(renderDt);updateUI()}else if(region){renderRegion(t);teach();return}
if(!playing)openingView(t*.001);teach();renderer.render(scene,cam)
}
bind();bindMixer();bindTrail();resize();hero.root.rotation.y=.33;heroPos.set(1,0,10);$('fresh').addEventListener('click',()=>hero.root.rotation.y=pi)
$('loading').hidden=true;requestAnimationFrame(loop)
