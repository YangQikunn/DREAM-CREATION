import * as T from './vendor/three.module.js'

import {street,skyline} from './street.js'
import {gardens} from './greens.js'
import {riceShop,notice} from './rice.js'
const {sin,cos,PI}=Math
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
let seed=820024
export function rand(a=0,b=1){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return a+(b-a)*(seed/4294967296)}
export const pick=a=>a[Math.floor(rand(0,a.length))]
export const axis=s=>.437*Math.sin(s*.27-.911)-.39*Math.sin(s*.13+.01)+.23
export const lights=[],blocks=[],lots=[],hotspots=[]
const pos=[],normal=[],colors=[],uvs=[],kinds=[],indices=[]
const A=V(),B=V(),N=V(),c=new T.Color()
function mark(a,n,u,v,k){
 pos.push(a.x,a.y,a.z);normal.push(n.x,n.y,n.z);colors.push(c.r,c.g,c.b);uvs.push(u,v);kinds.push(k)
}
export function face(a,b,d,e,col,k=0,gain=1,uv=[0,0,1,1]){
 const i=pos.length/3
 c.set(col).multiplyScalar(gain)
 N.crossVectors(A.subVectors(b,a),B.subVectors(d,a)).normalize()
 mark(a,N,uv[0],uv[1],k);mark(b,N,uv[2],uv[1],k);mark(d,N,uv[2],uv[3],k);mark(e,N,uv[0],uv[3],k)
 indices.push(i,i+1,i+2,i,i+2,i+3)
}
export function box(x,y,z,w,h,t,col,k=0,ry=0,rx=0,rz=0,gain=1){
 const dx=w/2,dy=h/2,dz=t/2,ctr=V(x,y,z),rot=new T.Euler(rx,ry,rz,'YXZ')
 const p=[]
 for(let i=0;i<8;i++)p.push(V(i&1?dx:-dx,i&2?dy:-dy,i&4?dz:-dz).applyEuler(rot).add(ctr))
 const f=(a,b,d,e)=>face(p[a],p[b],p[d],p[e],col,k,gain)
 f(4,5,7,6);f(1,0,2,3);f(5,1,3,7);f(0,4,6,2);f(6,7,3,2);f(0,1,5,4)
 if(w*h*t>.09&&k!==7&&k!==5&&k!==6){
  const cr=Math.abs(cos(ry)),sr=Math.abs(sin(ry))
  blocks.push([x,y,z,dx*cr+dz*sr,dy,dx*sr+dz*cr,col])
 }
}
export function tube(a,b,r,col,k=4,n=8,rb=r,gain=1){
 const v=b.clone().sub(a).normalize(),u=V().crossVectors(v,Math.abs(v.y)>.94?V(0,0,1):V(0,1,0)).normalize(),w=V().crossVectors(v,u)
 const i=pos.length/3
 c.set(col).multiplyScalar(gain)
 for(let j=0;j<n;j++){
  const t=2*PI*j/n,dir=u.clone().multiplyScalar(cos(t)).addScaledVector(w,sin(t))
  mark(a.clone().addScaledVector(dir,r),dir,j/n,0,k);mark(b.clone().addScaledVector(dir,rb),dir,j/n,1,k)
  const id=i+2*j,next=i+2*((j+1)%n)
  indices.push(id,next,id+1,next,next+1,id+1)
  if(j>1)indices.push(i,id,id-2,i+1,id-1,id+1)
 }
}
export function path(pts,r,col,k=4,n=6){
 for(let i=1;i<pts.length;i++)tube(pts[i-1],pts[i],r,col,k,n)
}
export function lamp(x,y,z,rgb,power=1,halo=0){
 const intensity=V(...rgb).multiplyScalar(power)
 lights.push([V(x,y,z),intensity])
 if(halo)hotspots.push([V(x,y,z),halo,intensity])
}
export function batch(){
 const g=new T.BufferGeometry()
 for(const [key,data,size] of [['position',pos,3],['normal',normal,3],['color',colors,3],['uv',uvs,2],['kind',kinds,1]]){
  g.setAttribute(key,new T.Float32BufferAttribute(data,size));data.length=0
 }
 g.setIndex(indices);indices.length=0
 return g
}
// Local frontage coordinates: along the facade, height, then depth toward the lane.
export function front(x,z,yaw){
 const u=V(cos(yaw),0,-sin(yaw)),n=V(sin(yaw),0,cos(yaw))
 const pos=(t,y,d=0)=>V(x,y,z).addScaledVector(u,t).addScaledVector(n,d)
 const b=(t,y,d,w,h,l,col,k=0,gain=1)=>{
  const o=pos(t,y,d)
  box(o.x,o.y,o.z,w,h,l,col,k,yaw,0,0,gain)
 }
 const rect=(t,y,d,w,h,col,k,gain=1)=>face(pos(t-w/2,y-h/2,d),pos(t+w/2,y-h/2,d),pos(t+w/2,y+h/2,d),pos(t-w/2,y+h/2,d),col,k,gain)
 return {pos,b,rect,yaw}
}
export const shop=front(3.09,-6.13,-.868)
export const corner=front(-2.32,-8.88,.983)
const tile=0x3d4142,wood=0x55352b
function roof(f,w,h,depth=5){
 const {pos,b,yaw}=f
 const o=pos(0,h+.58,-depth*.36)
 box(o.x,o.y,o.z,w+.392,.137,depth*1.21,tile,3,yaw,0,0)
 const q=pos(0,h+.323,-.685)
 box(q.x,q.y,q.z,w+.356,.113,2.88,tile,3,yaw,.24)
 b(0,h-.026,.676,w+.39,.166,.114,wood,2)
 b(0,h-.114,.089,w+.03,.225,.24,wood,2)
}
function dwelling(side,start,end,height,offset,id){
 const s=(start+end)/2,w=end-start
 const f=front(axis(s)+side*offset,-s,-side*PI/2)
 const {b,pos}=f
 const white=pick([0xe2dfd2,0xddd7c9,0xc7c7bc,0xe3d8c8,0xd3cec4])
 const paint=pick([0x336355,0x27564a,wood,0x59473d,0x265953])
 b(0,height/2,-2.63,w,height,5.26,white)
 b(0,.342,.014,w,.684,.104,0x65665e,1)
 roof(f,w,height)
 const windows=[]
 for(const level of [0,1]){
  const count=w>6?3:2
  for(let j=0;j<count;j++){
   const pitch=w/count,u=(j+.5)*pitch-w/2
   if(!level&&j===(id%2?0:count-1)){
    b(u,1.187,.064,1.28,2.356,.144,wood,2)
    const step=id===2?.294:.569
    b(u,.081,step*.5,1.537,.16,step,0x838173,1)
    b(u,2.409,.215,1.56,.148,.465,wood,2)
    continue
   }
   const y=level?4.19:1.712,lit=rand()<.32,width=Math.min(pitch*.598,1.6)
   b(u,y,.064,width+.191,1.53,.149,paint,2)
   b(u,y,.159,width,1.338,.052,lit?0xffbc6c:0x2f4146,lit?9:5,lit?1.388:1)
   for(let m=-1;m<=1;m++)b(u+m*width*.5,y,.201,.051,1.39,.058,paint,2)
   b(u,y+.287,.2,width,.049,.066,paint,2)
   b(u,y-.776,.163,width+.235,.095,.337,0x857c70,1)
   if(lit)lamp(...pos(u,y,.36).toArray(),[1,.45,.141],1.435)
   windows.push({u,y,width,level})
  }
 }
 lots.push({f,w,height,side,windows,id,s,paint})
}
function lane(){
 for(let s=-13;s<46;s+=.67){
  for(let side of [-1,1]){
   const mid=s+.335,r=axis(mid),z=-mid,angle=-Math.atan((axis(s+.67)-axis(s))/.67)
   box(r+side*2.49,.011,z,1.126,.09,.668,0x78776d,1,angle)
  }
 }
}
function core(){
 const {pos,b}=shop
 b(0,4.367,-2.43,3.54,3.827,4.74,0xd8cfc0)
 roof(shop,3.64,6.26)
 b(0,.081,.29,3.51,.167,.78,0x756e5f,1)
 corner.b(0,.724,-.156,1.971,1.448,.317,0xe2ddcc)
 corner.b(0,1.502,-.129,2.071,.109,.462,tile,3)
 for(const [x,y,z,w] of [[-2.966,1.37,-6.52,3.55],[-1.935,1.526,-11.149,2.953]]){
  box(x,.5*y,z,.282,y,w,0xdad4c5)
  box(x,y+.052,z,.413,.128,w+.038,tile,3)
 }
 const lightspec=[
  [-1.685,2.563,-9.81,[1,.514,.164],8.775,1],
  [2.146,2.192,-6.67,[1,.394,.136],3.17,1],
  [1.834,2.521,-17.284,[1,.5,.2],8.312,.93],
  [-2.024,3.24,-23.12,[1,.46,.18],8.576,.9],
  [-.825,.721,-34.15,[1,.66,.344],4.317,.55],
  [.134,.721,-34.15,[1,.66,.344],4.317,.55]
 ]
 for(const [x,y,z,rgb,power,halo] of lightspec){
  lamp(x,y,z,rgb,power,halo)
  if(z!==-6.67)tube(V(x,y-.068,z),V(x,y+.061,z),.119,0xffdfaa,7,10,.105,10)
 }
 lamp(...pos(.59,1.5,.401).toArray(),[1,.458,.179],2.86)
}
export function build(){
 const rows=[
  [-1,-13,-6,5.63,2.53],[-1,-6,1.71,6.44,2.83],[-1,1.71,4.76,5.3,2.643],
  [-1,4.76,12.59,5.718,5.004],[-1,12.59,18.6,6.61,2.44],[-1,18.6,24.27,5.6,2.886],
  [1,-13,-5.2,6.58,2.554],[1,-5.2,2.37,5.737,2.493],[1,2.37,4.96,5.82,4.21],
  [1,7.47,12.61,6.274,2.54],[1,12.61,16.473,5.268,2.758],[1,16.473,24.27,6.504,2.68]
 ]
 for(let j=0;j<rows.length;j++)dwelling(...rows[j],j)
 for(let side of [-1,1])for(let j=0;j<4;j++)dwelling(side,24.27+j*5.34,29.61+j*5.34,rand(3.6,5.83),2.81+rand(0,.824),j+16)


 lane();core();riceShop();notice();street();gardens();skyline()
 return batch()
}
