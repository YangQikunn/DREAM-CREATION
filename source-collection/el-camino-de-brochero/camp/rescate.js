// Use the same footprint for entering the map, resuming and moving.
const touchMode = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
const atLantern=()=>chapter===1&&!!region&&api.step===3&&!film
const lanternStart=[10.85,-8.84]
function regionFree(x,z){
 const [l,r,u,b]=region.bounds
 return Number.isFinite(x)&&Number.isFinite(z)&&x>l&&x<r&&z>u&&z<b&&
  !api.blocks.some(o=>Math.abs(x-o.x)<o.w+.26&&Math.abs(z-o.z)<o.d+.26)
}
function putOnGround(x,z){
 if(!regionFree(x,z))return false
 heroPos.set(x,heightAt(x,z),z);velocity.setScalar(0)
 api.safe=[x,z];return true
}
function ensureGround(){
 if(regionFree(heroPos.x,heroPos.z))return
 if(api.safe&&putOnGround(...api.safe))return
 if(chapter===1&&api.step===3&&putOnGround(...lanternStart))return
 const x=heroPos.x,z=heroPos.z
 for(let n=1;n<=24;n++)for(let i=0;i<16;i++)
  if(putOnGround(x+.2*n*Math.sin(i*pi/8),z+.2*n*Math.cos(i*pi/8)))return
 putOnGround(...region.spawn)
}
function localTip(s){
 if(!touchMode)return s
 return s.replaceAll('A y D','la palanca').replaceAll('A o D','la palanca').replaceAll('A / D','Palanca').replaceAll('Espacio','Fuerza')
 .replaceAll('F orienta la cámara.','').replaceAll('V repite las voces.','').replaceAll('con W','con la palanca hacia adelante')
 .replaceAll('S frena','Hacia atrás frena').replaceAll('con S','con la palanca hacia atrás')
}
function powerLabel(text,active=false){
 let button=$('power')
 if(button.textContent!==text)button.textContent=text
 button.classList.toggle('lit',active)
 if(atLantern())button.setAttribute('aria-pressed',String(active))
 else button.removeAttribute('aria-pressed')
}
function resetPadLabels(){
 $('act').textContent='Acción';powerLabel('Fuerza');$('returnLamp').hidden=true
 document.body.classList.remove('lantern')
}
function syncLantern(){
 $('act').textContent='Orientar'
 $('returnLamp').hidden=false
 document.body.classList.add('lantern')
 powerLabel(api.out?'Avivar':api.arrived?'Apoyar':'Cubrir',effortHeld)
}
function touchPower(pressed){pushPower(pressed)}
$('returnLamp').onclick=()=>{
 if(!paused||!atLantern())return
 pauseGame();launch(1,{seen:true,step:3,x:lanternStart[0],z:lanternStart[1]})
}
