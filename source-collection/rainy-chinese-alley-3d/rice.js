import {shop,corner,V,face,tube,path,box,lamp,pick,rand} from './world.js'
const bronze=0x8c633e,wood=0x543428,black=0x302521,trim=0x89573a,porcelain=0x253e43
const {sin,cos,PI}=Math
function lantern(u,y,d,hang){
 const p=h=>shop.pos(u,y+h,d)
 tube(p(.197),p(hang-y),.009,0x332725)
 function point(t,a,r=0){
  const v=p(.204*sin(t)),w=.096+.112*cos(t)+r
  return v.add(V(w*cos(a),0,w*sin(a)))
 }
 for(let j=0;j<16;j++){
  const a=j*PI/8,b=a+PI/8
  for(let i=0;i<10;i++){
   const t=(i-5)*PI/10,q=t+PI/10
   face(point(t,a),point(t,b),point(q,b),point(q,a),0xff4023,17,.819+cos(t)*1.671)
   tube(point(t,a,.001),point(q,a,.001),.0031,0x752e1c,4,4)
  }
 }
 for(let t of [-.213,.196])tube(p(t),p(t+.036),.102,0x805125,4,17)
 tube(p(-.253),p(-.214),.017,0xc28328,4)
 tube(p(-.372),p(-.253),.033,0xb52917,2,10,.014)
 const l=p(-.09)
 lamp(l.x,l.y,l.z,[1,.127,.048],2.385,.37)
}
function riceJar(t,d,r,h,finish,lid){
 const q=(y,x=0,dz=0)=>shop.pos(t+x,.163+y*h,d+dz)
 const profile=[[.0,.713],[.13,.79],[.54,.999],[.81,.948],[.952,.732],[.994,.798],[1.023,.788]]
 for(let j=1;j<profile.length;j++){
  const [y0,w0]=profile[j-1],[y1,w1]=profile[j]
  tube(q(y0),q(y1),r*w0,finish,4,18,r*w1)
 }
 for(let y of [.786,.832,.952])tube(q(y),q(y+.017),r*(y>.9?.792:.966),0x806347,4,18)
 if(lid){
  tube(q(1.025),q(1.082),r*.864,0x806043,2,19)
  tube(q(1.082),q(1.176),.031,wood,2)
 }else{
  tube(q(1.023),q(1.122),r*.723,0xe8d6ab,0,21,r*.079)
  for(let j=0;j<90;j++){
   const a=rand(0,2*PI),w=rand(.06,.695)
   const p=q(1.139-.15*w,r*w*cos(a),r*w*sin(a))
   tube(p,p.clone().add(V(.008,.002,.003)),.0027,pick([0xcbb182,0xf5e1b9,0xe8d7b2]),1,3)
  }
  tube(q(1.064),q(1.32,.073,-.043),.011,wood)
 }
}
export function riceShop(){
 const {b,pos,rect}=shop
 // The shop is open to the lane, with sacks on shelves behind the counter.
 b(0,1.242,-3.214,3.574,2.484,.136,0xbf9862)
 // A hanging pan and the old wooden scale beam in the opening.
 const pan=pos(-.271,1.286,-.274)
 tube(pan,pan.clone().add(V(0,.058,0)),.053,0x706346,4,22,.174)
 for(let a=0;a<3;a++){
  tube(pos(-.271+.167*cos(a*PI*2/3),1.341,-.274+.167*sin(a*PI*2/3)),pos(-.271,1.697,-.274),.0044,0x5d5037,4,4)
 }
 tube(pos(-.389,1.691,-.274),pos(.433,1.743,-.274),.015,0x5c4832,2,9)
 tube(pos(-.163,1.71,-.274),pos(-.163,2.321,-.274),.006,0x30281e)
 tube(pos(.212,1.554,-.274),pos(.212,1.733,-.274),.008,0x333029)
 tube(pos(.212,1.485,-.274),pos(.212,1.57,-.274),.046,0x433929,4,8,.031)
 for(const y of [1.174,1.482,1.799])b(0,y,-1.482,1.421,.043,.389,wood,2)
 for(let k=0;k<5;k++){
  let t=-.567+k*.286
  tube(pos(t,1.512,-1.381),pos(t,1.719,-1.381),.091,0x99724c,1,11,.106)
  tube(pos(t,1.719,-1.381),pos(t,1.758,-1.381),.103,0xe1c498,1,11,.018)
 }
 for(let side of [-1,1]){
  b(1.667*side,1.245,-1.535,.18,2.49,3.268,0xba9c6b)
  b(side*1.69,1.238,.186,.166,2.476,.247,wood,2)
  b(side*1.715,1.191,.295,.133,1.794,.025,0xa43422)
  for(let j=0;j<6;j++)b(side*1.715,1.889-j*.264,.316,.061,rand(.06,.139),.023,0xbf8950,2)
 }
 for(let j=0;j<=4;j++){
  b(0,.366+j*.443,-2.842,3.077,.065,.601,wood,2)
  if(j<4)for(let m=0;m<7;m++){
   const q=pos(-1.227+m*.416,.407+j*.443,-2.803)
   tube(q,q.clone().add(V(0,.267,0)),.163,pick([0xa98858,0xa79678,0xd1af80,0xd9c598]),0,13,.171)
   tube(q.clone().add(V(0,.267,0)),q.clone().add(V(0,.334,0)),.179,0xd1bc93,0,12,.037)
  }
 }
 for(let j=-1;j<=1;j++)b(j*1.48,1.194,-2.578,.085,1.892,.072,black,2)
 b(0,1.422,-3.108,2.967,1.824,.062,0x9e673d,0)
 b(.628,1.252,-1.298,.068,2.51,.071,wood,2)
 b(.175,.548,-.752,2.378,.886,.591,0x754532,2)
 b(.175,1.012,-.752,2.481,.071,.656,0x37251b,2)
 for(let j=0;j<23;j++)b(-.913+j*.094,.537,-.446,.073,.786,.034,0x794d33,2)
 for(let i=0;i<4;i++){
  const t=.021+i*.304
  tube(pos(t,1.064,-.661),pos(t,1.294,-.661),.127,porcelain,4,13,.118)
  tube(pos(t,1.291,-.661),pos(t,1.32,-.661),.121,bronze,4,13)
 }
 for(const t of [-.85,.85]){
  tube(pos(t,2.114,-1.321),pos(t,2.482,-1.321),.008,black)
  tube(pos(t,2.074,-1.321),pos(t,2.182,-1.321),.166,0x624732,4,14,.051)
  tube(pos(t,1.983,-1.321),pos(t,2.074,-1.321),.069,0xffcd73,7,13,.084,7.34)
  lamp(...pos(t,1.902,-1.327).toArray(),[1,.56,.216],3.862)
 }
 for(const side of [-1,1]){
  const u=side*1.059
  b(u,.588,.019,.838,.956,.122,0x5b3828,2)
  b(u,1.634,.01,.836,1.252,.052,side<0?0xffc57a:0xffb563,9,side<0?1.12:.939)
  for(let j=-2;j<=2;j++)b(u+j*.198,1.544,.094,.039+.003*Math.sin(6.6*j+side),1.571,.081,j===side?0x634137:wood,2)
  for(let j=0;j<4;j++)b(u,1.059+j*.347+side*.011,.102,.838,.049,.083,j%2?0x604031:wood,2)
  for(let j=0;j<5;j++)b(side*(1.421+.043*j),1.235,.139,.031,2.294,.209,0x3b6351,2)
  b(side*.604,1.211,.103,.086,2.42,.145,wood,2)
 }
 b(0,2.328,.02,3.327,.274,.084,0x432a22,2)
 b(0,2.712,.192,3.177,.762,.119,0x463124,2)
 rect(0,2.724,.255,2.994,.651,0xffffff,14)
 for(let side of [-1,1]){
  b(0,2.724+side*.361,.263,3.172,.064,.085,trim,2)
  b(side*1.538,2.719,.263,.07,.733,.085,trim,2)
  for(let d of [-1,1])tube(pos(side*1.534,2.724+d*.281,.306),pos(side*1.534,2.724+d*.281,.318),.018,bronze,4,8)
 }
 b(0,3.161,.274,3.76,.125,1.044,wood,2)
 for(let t=-1.81;t<=1.84;t+=.145)tube(pos(t,3.347,-.21),pos(t,3.231,.804),.057,0x373732,3,8)
 tube(pos(-1.183,3.078,.406),pos(1.183,3.078,.406),.019,0xffce8e,7,11,.019,3.29)
 lamp(...pos(.008,2.946,.61).toArray(),[1,.665,.332],1.321)
 // Green canvas awning and standing water along the pleated edge.
 for(let i=0;i<36;i++){
  let l=-1.732+i*.0963,r=l+.0963
  face(pos(l,2.212,.763),pos(r,2.212,.763),pos(r,2.38,.188),pos(l,2.38,.188),i%4<3?0x35635b:0x968f71,18)
  face(pos(l,2.136,.766),pos(r,2.13,.766),pos(r,2.212,.766),pos(l,2.212,.766),i%4<3?0x335b53:0xafa285,18)
  if(i%4!==0){
   let t=rand(l,r)
   tube(pos(t,rand(2.092,2.123),.767),pos(t,2.142,.77),.0049,0xe9c895,4,6,.002)
  }
 }
 for(const side of [-1,1]){
  tube(pos(side*1.613,1.902,.162),pos(side*1.613,2.203,.762),.017,0x66665e,4)
  lantern(side*1.54,1.883,.871,2.219)
 }
 riceJar(-1.154,.514,.228,.644,0x604332,false)
 riceJar(-.72,.438,.184,.478,0x43372d,true)
 riceJar(1.276,.506,.247,.502,0x635041,true)
 b(.362,.542,.537,.876,.079,.269,0x7e5439,2)
 for(let a of [-1,1])for(let i of [-1,1])b(.362+a*.339,.346,.537+i*.087,.059,.364,.062,wood,2)
 b(.362,.297,.537,.692,.047,.052,wood,2)
 rect(1.674,1.586,.329,.242,.148,0xffffff,16)
 for(let j=0;j<2;j++){
  const t=-.507+j*.69
  b(t,.052,.898,1.013,.109,.562,0x827969,1)
 }
}
export function notice(){
 const {b,pos}=corner
 b(0,.107,.007,1.976,.214,.109,0x4e5145,1)
 b(0,1.421,-.056,2.116,.076,.386,0x686a59,1)
 for(let i=-8;i<=8;i++){
  const u=i*.127
  if(Math.abs(u-.165)>.246)tube(pos(u,1.588,-.319),pos(u,1.529,.173),.067,pick([0x394346,0x4d524a,0x37423b]),3,9)
  tube(pos(u,1.526,.129),pos(u,1.537,.173),.054,0x414443,3,10)
 }
 const at=(u,v)=>{
  let bend=Math.max(0,u*1.317-v-.941)
  return pos(-.232+(u-.5)*.626-.013*v-.523*bend*bend,.969+(v-.5)*.731+.014*u+.427*bend*bend,.014+.005*sin(9*u+3*v)+1.036*bend*bend)
 }
 for(let i=0;i<12;i++)for(let j=0;j<16;j++){
  const x=i/12,y=j/16,u=(i+1)/12,v=(j+1)/16
  face(at(x,y),at(u,y),at(u,v),at(x,v),0xffffff,15,1,[x,y,u,v])
 }
 for(let t of [-.472,.014])tube(pos(t,1.318,.014),pos(t,1.318,.031),.011,0x523628,4,7)
 const steel=0x383632
 const pole=V(-1.859,0,-9.859)
 tube(pole,pole.clone().setY(2.691),.041,steel,4,10,.027)
 path([pole.clone().setY(2.391),V(-1.726,2.759,-9.807),V(-1.685,2.788,-9.81),V(-1.685,2.669,-9.81)],.023,steel)
 tube(V(-1.685,2.635,-9.81),V(-1.685,2.747,-9.81),.212,0x35524c,4,24,.051)
 tube(V(-1.685,2.631,-9.81),V(-1.685,2.643,-9.81),.231,0x433932,4,24)
}
