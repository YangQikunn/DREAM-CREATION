// Camera and staging for the in-engine sequences. The portrait composition
// leaves room above the principal's face for Skip and below for subtitles.
function take(eye,end,point,t){
 aimCamera(V(...eye).lerp(V(...end),t),V(...point));return true
}
function portraitShot(actor,heading,t,range=2.28,level=1.25){
 let spot=actor.root.position.clone().add(V(0,level*actor.root.scale.y,0))
 let dist=range*(cam.aspect<1?1:1.04)
 let eye=spot.clone().add(vec(heading+.103*(1-t),dist*(1-.105*t)))
 eye.y+=.24
 aimCamera(eye,spot);return true
}
function arrangeCaravan(list,high,clock,dt){
 let terminal=api.final
 let x=heroPos.x,z=heroPos.z
 if(terminal){
  x=0;z=-37.6;heroPos.set(x,high(x,z),z);hero.root.rotation.y=pi
 }
 list.forEach((o,i)=>{
  let row=i>>1,side=i%2?1:-1
  let px=x+side*(1.72+row*.51),pz=z-1.33-row*1.32
  o.root.position.set(px,high(px,pz),pz)
  o.root.rotation.y=-side*.49
  pose(o,clock+i*.32,dt,0)
 })
}
function directShot(id,focus,t,dt){
 let a=api,h=a.npcs,portrait=cam.aspect<1
 t=t*t*(3-2*t)
 const shot=(eye,end,pt)=>take(eye,end,pt,t)
 const close=(i,angle,d,level)=>portraitShot(h[i],angle,t,d,level)
 switch(id){
 case 76:return shot([-9.6,4.7,-4],[-10.32,2.31,-6.26],[-12,1.24,-10.6])
 case 95:case 96:
  hero.root.rotation.y=1.08;h[0].root.rotation.y=-.64
  return close(0,id===95?-.27:-.9,2.49)
 case 97:return portraitShot(hero,hero.root.rotation.y+.31,t,2.12,1.04)
 case 98:return close(1,pi+.16)
 case 99:
  for(let i of [1,2]){
   let o=h[i];o.root.position.set(i===1?-.93:.93,0,heroPos.z+1.33+(i-1)*.24);o.root.rotation.y=pi
   pose(o,time,dt,1.4)
  }
  return shot([3.66,1.88,-11.72],[4.9,2.18,-11.9],[0,1.14,heroPos.z+.71])
 case 77:return shot([3.8,4.85,-3.56],[2.25,2.65,-2.27],[0,1.29,4.44])
 case 104:case 105:{
  let side=id===104?-1:1
  h[3].root.rotation.y=pi-.17;h[4].root.rotation.y=pi+.17
  hero.root.rotation.y=side*.52
  return close(focus,pi-side*.19,2.49,1.16)
 }
 case 78:return shot([5.04,4.13,18.56],[2.8,2.56,17],[0,1.36,11.9])
 case 79:return shot([3.46,4.97,20.4],[1.46,3.39,20.1],[0,1.64,12.5])
 case 126:case 132:
  return close(0,-.17,2.41)
 case 127:return portraitShot(hero,pi-.18,t,2.43,1.27)
 case 138:
  heroPos.set(-8.38,0,-7.56);hero.root.rotation.y=-.97
  return shot([-10.72,4.72,.52],[-9.92,2.76,-1.84],[-10.54,1.73,-10.33])
 case 81:return shot([6.52,4.77,2.48],[8.31,3.13,1.34],[10.8,1.11,-5.14])
 case 141:return shot([-4.8,1.67,5.58],[-5.6,1.56,5.24],[-5.47,1.12,3.57])
 case null:
  if(chapter===6){
   heroPos.set(8.76,0,-10.24);hero.root.rotation.y=1.18
   return shot([8.11,3.56,-3.21],[10.37,2.2,-4.47],[10.82,1.14,-10.46])
  }break
 case 82:return shot([-9.9,4.06,13.48],[-10.78,2.64,11.87],[-13.33,1.27,7.64])
 case 146:return shot([-6.33,2.83,9.7],[-10.32,2.04,9.4],[-13.24,1.32,6.36])
 case 150:return shot([2.72,2.08,10.31],[1.38,1.88,9.67],[0,1.12,6])
 case 152:return shot([4.3,2.69,2.87],[5.83,1.86,2.08],[8.36,1,-.91])
 case 156:return shot([18,3.87,4],[17.56,2.46,2.91],[16.34,1.19,-1.87])
 case 88:case 89:
  return close(focus,focus===0?.18:-.25,2.54)
 case 90:
  heroPos.set(-2.23,0,4.87);hero.root.rotation.y=pi-.36
  return shot([.1,2.95,portrait?13.8:10.2],[.9,2.3,portrait?11.34:8.62],[0,1.83,2.9])
 case 91:
  h[3].root.rotation.y=1.04
  return close(3,1.1,2.4)
 case 108:case 113:return close(0,.03,2.27)
 case 109:case 110:return close(focus,focus===1?1.17:-1.14,2.41)
 case 112:{
  let letter=region.letter
  letter.rotation.set(0,0,0)
  letter.position.set(13.8,1.27,9.24+cl(t*1.7)*.55)
  letter.visible=t<.55
  return shot([11.64,1.65,8.07],[11.94,1.47,8.77],[13.8,1.23,9.28])
 }
 case 114:return close(0,-.28,2.49)
 case 116:h[2].root.rotation.y=.48;return close(2,.02,2.42)
 case 118:return close(1,.22,2.58)
 }
 return false
}
function templeShot(id,f,t){
 let portrait=cam.aspect<1
 const shot=(eye,end,pt)=>take(eye,end,pt,t)
 if(id===47)return portraitShot(hero,.18,t,2.94,1.23)
 if(id===58)return portraitShot(hero,pi-.064,t,1.8,1.33)
 let player={55:2,65:3,67:1}[id]
 if(player){
  let o=actors[player];o.root.rotation.y=.34
  return portraitShot(o,player===3?.035:.14,t,player===3?1.73:2.34,1.28)
 }
 if([23,92,43,73,74].includes(id)){
  if(id===23||id===73)return portraitShot(hero,portrait?.68:.32,t,2.4,1.26)
  if(id===43)return shot([.09,1.83,portrait?9.76:8.57],[-.33,1.59,portrait?9.21:8.17],[.04,1.17,5.65])
  return shot([.48,1.72,portrait?9.68:8.33],[.04,1.56,portrait?9.12:8.11],[.04,1.12,5.65])
 }
 if(id===69)return shot([2,28,6],[1,31,-6],[0,0,-22])
 if(f.name==='base')return shot([4,18,3],[8,13,-3],[0,1.82,-20])
 if(id===49)return shot([9,14,12],[13,21,1],[0,4.1,-16])
 if(id===70)return shot([1,2.61,-6.4],[2.4,2.08,-13.1],[0,.42,-21])
 if(id===93)return shot([3.31,11.1,.68],[1.6,11.91,-.74],[0,12.16,-6])
 if(id===51)return shot([9.6,9.72,7],[4.5,10,6],[0,6,-12])
 if(id===52)return shot([.8,4.5,portrait?23:21],[0,2.4,6],[0,7-4*t,-5.4])
 if(f.name==='wings'&&f.index===0)return shot([portrait?24:26,20,8],[15,14,portrait?22:15],[0,7.8,-12])
 if(id===53)return shot([14,13,portrait?25:20],[10,10,portrait?24:19],[2,7.7,-7])
 if(id===54)return shot([-9,10,portrait?33:22],[0,6,portrait?31:21],[0,8.4,-5])
 if(f.name==='wings'&&id===null)return shot([0,1.9,-8],[0,3.4,-19],[0,6.5,-35])
 return false
}
