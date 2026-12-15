// El punto de partida de una escena se guarda aparte de las posiciones de actuación.
let viewMix=null,gripStart=null,archScore=0
function controlPose(){
 return {x:heroPos.x,z:heroPos.z,facing:hero.root.rotation.y,look:yawPitch.a,pitch:yawPitch.e,zoom:yawPitch.d,
  view:cam.position.toArray(),rotation:cam.quaternion.toArray()}
}
function restoreControl(s,view){
 heroPos.set(s.x,region?heightAt(s.x,s.z):0,s.z)
 hero.root.rotation.y=s.facing;yawPitch.a=s.look;yawPitch.e=s.pitch;yawPitch.d=s.zoom
 if(region)api.safe=[s.x,s.z]
 if(view){cam.position.fromArray(s.view);cam.quaternion.fromArray(s.rotation);cam.updateMatrixWorld();dome.position.copy(cam.position)}
}
function startBlend(){
 if(!viewMix)viewMix={pos:cam.position.clone(),q:cam.quaternion.clone(),t:0}
}
function blendBack(dt){
 if(!viewMix)return
 let mix=viewMix
 mix.t+=dt
 let f=cl(mix.t/.36);f=f*f*(3-2*f)
 cam.position.lerp(mix.pos,1-f);cam.quaternion.slerp(mix.q,1-f);cam.updateMatrixWorld();dome.position.copy(cam.position)
 if(f>=1)viewMix=null
}
function resetContinuity(){
 viewMix=null;gripStart=null;archScore=0
 resetSetback()
}
