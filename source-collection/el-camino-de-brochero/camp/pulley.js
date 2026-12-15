const extraLines=Array.from({length:8},()=>cone(scene,ropeColor,0,0,0,.015,.015,1,8))
const archGear=group(scene)
for(let x of [-2.79,2.79]){
box(archGear,timber,x,3.62,-5.36,.151,6.24,.192)
beam(archGear,pine,V(x,5.4,-5.36),V(x*.53,6.42,-5.36),.133)}
box(archGear,timber,0,6.49,-5.36,6.31,.189,.223)
const dolly=group(scene);box(dolly,darkWood,0,.22,0,.38,.38,.25);torus(dolly,metal,0,.04,.11,.165,.052);bake(dolly);bake(archGear)
let guiding=group(scene)
for(let s of [-1,1]){box(guiding,metal,.24*s,0,0,.041,.57,.74);box(guiding,metal,0,-.31,s*.255,.55,.045,.067)}
bake(guiding)
let pourStream=cone(scene,0x77a7af,0,0,0,.038,.072,1),sling=box(scene,timber,0,0,0,.045,1,.045),otherHand=group(scene)
function hands(){let u=hero.arms.map(a=>a.hand.position.clone().applyAxisAngle(yAxis,hero.root.rotation.y).add(heroPos));return u[0].lerp(u[1],.5)}
function extraProps(){
for(let r of extraLines)r.visible=false
let h=hands(),t=0
function tie(a,b){let m=extraLines[t++];m.visible=true;cord(m,a,b)}
if(mode==='well'){tie(V(-9,2.12,2.1),h);tie(h,h.clone().add(V(.015,-.68,.035)))}
if(mode==='hoist'){cord(lineB,V(5.19,5.25,-2.8),h);tie(h,h.clone().add(V(.025,-.68,.014)))}
if(mode==='mix'){
let blade=V(-4+lever*.73,.48,.39);spade.position.copy(blade);let dir=h.clone().sub(blade);spade.quaternion.setFromUnitVectors(yAxis,dir.normalize());spade.position.addScaledVector(dir,.34)}
if(mode==='lift'){let pt=load.getWorldPosition(V());tie(pt.clone().add(V(-.274,.875,.14)),h);tie(pt.clone().add(V(.274,.875,.12)),h)}
let fixing=mode==='guide'||mode==='key'
guiding.visible=dolly.visible=fixing
if(fixing){
let pt=arch[archOrder[placed]].position.clone();guiding.position.copy(pt);guiding.rotation.copy(arch[archOrder[placed]].rotation)
dolly.position.set(pt.x*.82,6.22,-5.36)
for(let s of [-1,1]){let end=V(s*.244,.27,.24).applyQuaternion(guiding.quaternion).add(pt)
tie(end,dolly.position)}
tie(dolly.position.clone().add(V(.145,0,.11)),h)
tie(h,h.clone().add(V(.015,-.64,.058)))
}
pourStream.visible=casting>.12
if(pourStream.visible)cord(pourStream,bucket.position.clone().add(V(0,.099,-.178)),V(-4,.55,.34))
sling.visible=false
if(phase===8&&unload>0){
let f=1-unload;winchLoad.visible=false;load.visible=true
let start=cartPos.clone(),end=platform.position.clone().add(V(0,-.84,0))
let worldPos=start.lerp(end,f);worldPos.y+=1.26*Math.sin(f*pi)
load.position.copy(barrow.worldToLocal(worldPos));load.rotation.z=0
if(unload<.025)burst(platform.position.clone().add(V(0,.21,0)))
}else{load.position.x=load.position.z=0;load.rotation.z=mode==='cart'?loadTilt:0}
}
let unload=0
function helpTomas(dt){
let a=actors[3],p=a.root.position
let aim=phase===6?V(8.61,0,5.39):phase===7?V(9,0,2.55):phase===8?V(6.83,0,-2.14):phase>8?V(7.6,0,1.44):V(9.57,0,7)
if(phase>=7&&p.z>3.02&&p.x<8.94)aim.set(9,0,3.44)
let dif=aim.sub(p)
if(dif.length()>.096){a.root.rotation.y+=ang(a.root.rotation.y,Math.atan2(dif.x,dif.z))*cl(dt*6);p.addScaledVector(dif.normalize(),dt*1.36);return 1.36}
return 0}
