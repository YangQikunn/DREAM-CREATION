import {V,rand,pick,axis,face,box,tube,path,lamp,lots,corner,shop} from './world.js'
const {sin,cos,PI}=Math
const dark=0x232325,chrome=0x989690,tire=0x151618
function ring(center,u,v,r,wire,color,n=28){
 const pts=[]
 for(let i=0;i<=n;i++)pts.push(center.clone().addScaledVector(u,r*cos(i*2*PI/n)).addScaledVector(v,r*sin(i*2*PI/n)))
 path(pts,wire,color,4,5)
}
function bicycle(){
 const s=3.81,x=-2.086
 const p=(y,z,u=0)=>V(x+u-.166*y-.061*z,y+.061,-s+z)
 const paint=0x1c2728
 for(const t of [-.571,.553]){
  const q=p(.34,t),vertical=V(-.166,1,0).normalize(),along=V(-.061,0,1).normalize()
  ring(q,vertical,along,.323,.018,tire,36)
  ring(q,vertical,along,.299,.011,chrome,36)
  for(let a=0;a<22;a++){
   const angle=a*PI/11
   tube(p(.34,t,a%2?.03:-.03),p(.34+cos(angle)*.298,t+sin(angle)*.298),.0023,chrome,4,3)
  }
  tube(p(.34,t,-.061),p(.34,t,.061),.037,chrome)
  const arc=[]
  for(let a=0;a<=15;a++)arc.push(p(.34+.36*cos(a*.16-1.15),t+.36*sin(a*.16-1.15)))
  path(arc,.014,chrome)
 }
 const frame=(coords,r,col=paint)=>path(coords.map(q=>p(...q)),r,col,4,8)
 for(let t of [-.042,.042]){
  frame([[.34,-.571,t],[.291,-.069,t],[.363,.018,t],[.692,.215,t],[.811,.343,t]],.017)
  frame([[.34,-.571,t],[.735,-.221,t]],.013)
  frame([[.34,.553,t],[.446,.468,t],[.757,.367,t]],.016)
  frame([[.34,-.571,t],[.712,-.718,t],[.712,-.247,t]],.009,chrome)
 }
 frame([[.291,-.069],[.93,-.274]],.021)
 frame([[.716,-.182],[.73,.386]],.019)
 frame([[.694,.41],[1.046,.326]],.022,chrome)
 frame([[.935,-.274],[.94,-.192]],.045,dark)
 tube(p(.935,-.347),p(.95,-.124),.083,0x38261c,4,12,.034)
 frame([[1.027,.324],[1.05,.313]],.022)
 for(const t of [-1,1]){
  frame([[1.034,.326],[1.107,.265,.174*t],[1.093,.159,.272*t]],.013,chrome)
  frame([[1.093,.159,.272*t],[1.072,.022,.27*t]],.021,0x422e26)
  frame([[1.063,.17,.252*t],[.928,.415,.143*t],[.821,.436,.057*t],[.66,.386]],.004,dark)
  frame([[.291,-.069,.054*t],[.291+.123*t,-.119,.071*t],[.291+.123*t,-.119,.171*t]],.009,chrome)
  frame([[.291+.123*t,-.119,.097*t],[.291+.123*t,-.119,.192*t]],.023,dark)
 }
 ring(p(.291,-.069,.048),V(0,1,0),V(0,0,1),.099,.014,chrome)
 frame([[.394,-.066,.049],[.383,-.573,.049],[.294,-.6,.049],[.193,-.072,.049]],.009,ironColor)
 frame([[.29,-.141],[.005,-.378,.21]],.009,chrome)
 for(let j=0;j<=5;j++){
  const y=.736+j*.05,l=.145+j*.007,w=.117+j*.006
  frame([[y,.58-w,-l],[y,.58+w,-l],[y,.58+w,l],[y,.58-w,l],[y,.58-w,-l]],j===5?.008:.0037,ironColor)
 }
 for(let a=-4;a<=4;a++)for(const t of [-1,1]){
  frame([[.736,.58+t*.117,a*.036],[.986,.58+t*.147,a*.045]],.003,ironColor)
  frame([[.736,.58+a*.029,t*.145],[.986,.58+a*.036,t*.18]],.003,ironColor)
 }
 tube(p(.785,.722),p(.791,.76),.044,chrome)
 tube(p(.774,-.76),p(.774,-.801),.038,0xaa231b)
}
const ironColor=0x49494b
function cluster(o,w,h,c,k=11,yaw=rand(0,6.28),tilt=rand(-.51,.62)){
 const u=V(cos(yaw)*w,0,sin(yaw)*w),v=V(-sin(yaw)*h*sin(tilt),h*cos(tilt),cos(yaw)*h*sin(tilt))
 const pt=(a,b)=>o.clone().addScaledVector(u,a).addScaledVector(v,b)
 face(pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1),c,k)
}
export function tree(x,z,h,pine=false){
 const trunk=pick([0x4a392e,0x382e25,0x392c23]),crown=V(x+rand(-.48,.48),h,z+rand(-.38,.38))
 const foot=V(x,.018,z),start=foot.clone().lerp(crown,.37).add(V(rand(-.2,.26),0,.23))
 tube(foot,start,.151,trunk,2,8,.098)
 tube(start,crown,.1,trunk,2,8,.018)
 const near=z>-24
 for(let j=0;j<(near?17:11);j++){
  const a=j*2.419,r=(.6+.41*rand())*(2.72-1.7*j/17)
  const node=start.clone().lerp(crown,j/22),arm=V(cos(a),0,sin(a))
  const q=node.clone().addScaledVector(arm,.47*r).add(V(0,pine?.27:rand(.7,1.83),0))
  const end=q.clone().addScaledVector(arm,r*.52).add(V(0,pine?.263:rand(.3,1.63),0))
  tube(node,q,.052,trunk,2,6,.036);tube(q,end,.036,trunk,2,6,.012)
  for(let l=0;l<6;l++){
   const dst=end.clone().lerp(q,l/9).add(V(rand(-.68,.68),pine?rand(.012,.42):rand(-.186,.776),rand(-.68,.68)))
   if(near)tube(end.clone().lerp(q,.56),dst,.019,trunk,2,5,.004)
   const count=near?19:10
   for(let i=0;i<count;i++){
    const o=dst.clone().add(V(rand(-.53,.53),rand(-.34,.44)*(pine?.5:1),rand(-.53,.53)))
    if(Math.abs(o.x)<1.22)o.x+=Math.sign(x)*1.19
    const col=pine?pick([0x142f23,0x1c3326,0x26442c,0x2c4d34,0x435831]):pick([0x1f321e,0x35461b,0x233f28,0x455d28,0x384622,0x556b31,0x6a722e])
    cluster(o,rand(.207,.46),rand(.21,.46)*(pine?.56:1),col,pine?12:11,rand(0,6.28),rand(-1.34,1.54))
   }
  }
 }
}
function pot(x,z,y,r,n){
 const c=pick([0xa2593a,0x884427,0x985538,0x8c8267,0x919084,0x53585a,0x694836,0x486075])
 const top=y+r*(1.02+.18*(n%4)),p=t=>V(x,t,z)
 tube(p(y),p(top),r*.731,c,0,13,r)
 tube(p(top-.046),p(top+.015),r*1.065,c,0,13)
 tube(p(top+.016),p(top+.019),r*.919,0x2e231b,1,14)
 const hue=pick([0xac4152,0xdb92b5,0x8990d5,0xa78bd7,0xee9474,0xd4c4ac])
 const tall=n%3===0
 for(let j=0;j<13;j++){
  const a=rand(0,6.28)
  const h=rand(.73,2.56)*(tall?1.64:.9)
  const v=V(sin(a),0,cos(a)),root=p(top+.015).addScaledVector(v,r*.3),tip=root.clone().addScaledVector(v,rand(.35,1.1)*r)
  tip.y+=r*h
  tube(root,tip,.006,0x405226,6,4,.002)
  for(let k=0;k<6;k++){
   const o=root.clone().lerp(tip,rand(.33,1)),a=rand(0,PI*2)
   const u=V(cos(a),0,sin(a)),w=V(-sin(a),0,cos(a)),len=r*rand(.36,.99)
   
   const q=o.clone().addScaledVector(u,len).add(V(0,rand(-.6,.76)*len,0))
   const color=pick([0x455d31,0x2c4e2d,0x3a652d,0x1f4832,0x697336,0x305322])
   const curve=(t,dir)=>{
    const mid=o.clone().lerp(q,t)
    mid.y+=sin(t*PI)*len*(.237-.046*Math.abs(dir))
    return mid.addScaledVector(w,dir*len*sin(t*PI)*(n%3===1?.072:.237))
   }
   for(let part=0;part<4;part++){
    let a=part/4,b=a+.25
    for(const dir of [-1,1]){
     const l=curve(a,0),r=curve(b,0),u=curve(a,dir),v=curve(b,dir)
     if(part===0)face(l,r,v,u,color,6,dir<0?.8:1)
     else face(l,u,v,r,color,6,dir<0?.8:1)
    }
   }
  }
  if(n%3===0&&j%2===0){
   for(let k=0;k<18;k++){
    const q=tip.clone().add(V(rand(-.061,.061),rand(-.038,.072),rand(-.061,.061)))
    cluster(q,.017,.016,k%4===0?0xe6a8b9:hue,13)
   }
  }
 }
}
export function gardens(){
 for(const [x,z,h] of [[-3.117,-7.269,5.431],[-3.96,-11.88,5.741],[3.573,-14.3,6.591],[-3.98,-18.413,6.74],[3.538,-23.622,6.425],[-3.835,-27.14,5.651],[3.47,3.852,5.65],[-3.41,6.11,6.12],[3.58,-32.481,5.786]])tree(x,z,h)
 bicycle()
 let n=0
 for(const [x,s,l] of [[-2.336,4.875,4],[-2.546,6.971,1],[1.925,7.685,2],[2.476,9.246,4],[-1.609,10.624,2],[2.194,14.45,4],[-2.482,17.096,3],[2.078,-1.73,3]]){
  for(let j=0;j<l;j++){
   const a=s+j*.434
   pot(x+rand(-.084,.134),-a,Math.abs(x-axis(a))>1.935?.059:.003,rand(.124,.199),n++)
  }
 }
 const leaf=()=>pick([0x374f2b,0x486537,0x2d4b2a,0x566b2e,0x315c45])
 for(let i=0;i<386;i++){
  const s=rand(-7,22),side=rand()>.5?1:-1
  cluster(V(axis(s)+side*(1.88-rand()**3*1.69),.006,-s),rand(.015,.054),rand(.009,.026),pick([leaf(),0x8b6633,0x725635]),6,rand(0,6.28),PI/2)
 }
 for(let i=0;i<238;i++){
  let u=rand(-1.058,1.054)
  const near=Math.abs(u-.165)<.273
  const o=corner.pos(u,near?1.552:1.596,near?rand(-.304,-.126):rand(-.221,.173))
  cluster(o,rand(.027,.093),rand(.018,.069),leaf(),11,rand(.481,1.445),rand(-1.45,1.31))
 }
 for(let j=0;j<16;j++){
  const u=j%2?rand(-1.044,-.691):rand(.692,1.067)
  const len=rand(.245,.925)
  let prev=corner.pos(u,1.61,.13)
  for(let l=0;l<16;l++){
   const q=corner.pos(u+.031*sin(l*.61+j),1.593-l*len/16,.188-.125*Math.min(1,l/6))
   tube(prev,q,.004,0x51432d,2,4)
   cluster(q,rand(.077,.118),rand(.057,.119),leaf(),11,rand(.653,1.475),rand(-.73,.792))
   prev=q
  }
 }
 for(const [x,y,z] of [[-3.177,1.591,-6.12],[-3.375,1.812,-7.15],[-2.451,1.861,-11.036],[2.795,1.326,-12.271]]){
  for(let k=0;k<265;k++)cluster(V(x+rand(-.432,.438),y+rand(-.498,.511),z+rand(-.728,.731)),rand(.167,.336),rand(.141,.303),leaf(),11,rand(-2.84,3.13),rand(-1.4,1.44))
 }
}
