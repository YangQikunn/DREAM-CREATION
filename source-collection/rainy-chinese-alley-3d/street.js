import {V,rand,pick,axis,face,box,tube,path,lamp,lots,corner,shop} from './world.js'
const metal=0x363739,stone=0x838075,wood=0x573c30,green=0x335046,black=0x252527,gray=0x4f514c
const {abs,sin,cos,PI}=Math

function wire(a,b,drop,r=.011,col=0x282528){
 const pts=[]
 for(let i=0;i<=13;i++){
  const t=i/13,q=a.clone().lerp(b,t)
  q.y-=4*drop*t*(1-t);pts.push(q)
 }
 path(pts,r,col,4,4)
}
function cables(){
 const clips=[]
 for(const [side,s,x,h] of [[1,-6,2.044,6.26],[-1,1.354,-2.296,6.31],[1,11.326,2.358,6.972],[-1,18.663,-2.61,6.132],[1,25.469,2.239,6.71],[-1,34.12,-2.58,6.08]]){
  const p=(t,y,d=0)=>V(x+t,y,-s+d)
  clips.push({p,h,side,s})
  tube(p(0,.024),p(0,h+.132),.109,0xa19b8b,1,13,.071)
  for(const y of [1.425,2.954,h-1.38,h-.326,h-.106]){
   const w=.118-y*.0061
   tube(p(0,y-.031),p(0,y+.024),w,metal,4,12)
   if(y>h-1.5)box(x-side*.133,y,-s,.243,.065,.128,metal,4)
  }
  for(const y of [h-1.38,h-.326]){
   box(x,y,-s,.994,.078,.069,gray,4)
   for(let i of [-1,0,1]){
    tube(p(.408*i,y),p(.408*i,y+.217),.031,metal,4,6)
    for(let u of [.082,.12,.164])tube(p(.408*i,y+u),p(.408*i,y+u+.021),.055,0x9b9a87,1,7)
   }
  }
  box(x-side*.127,2.355,-s,.145,.462,.316,0x595d55,4)
  for(let k=0;k<3;k++)box(x-side*.202,2.225+k*.053,-s,.019,.013,.193,black,4)
  wire(p(-side*.133,2.606),p(-side*.164,h-1.431),.041,.017)
 }
 for(let i=1;i<clips.length;i++){
  const a=clips[i-1],b=clips[i]
  for(let j=0;j<7;j++){
   const dy=j<3?-.112:j<6?-1.166:-1.595,dx=(j%3-1)*.41
   wire(a.p(dx,a.h+dy),b.p(dx,b.h+dy),j<3?.497+.066*j:.663-.147*(j%3),j===3?.024:.013)
  }
 }
 for(let o of lots){
  if(o.s>33)continue
  const src=clips.slice().sort((a,b)=>abs(a.s-o.s)-abs(b.s-o.s))[0]
  const hook=o.f.pos(-o.w*.384,4.14,.237)
  tube(hook,o.f.pos(-o.w*.384,4.14),.024,metal)
  wire(src.p(-.178*o.side,src.h-1.443),hook,.365,.011)
  if(o.id%2)wire(src.p(.104,src.h-1.46),hook,.538,.007)
 }
}
function oldUnit(f,u,y){
 const {b,pos}=f
 const cream=pick([0xa19985,0xc4bdac,0xa5a69c])
 for(const i of [-1,1]){
  b(u+i*.321,y-.326,.262,.067,.06,.486,metal,4)
  tube(pos(u+i*.321,y-.322,.442),pos(u+i*.321,y-.705,.042),.022,metal,4,5)
 }
 b(u,y,.262,.913,.641,.376,cream,0)
 b(u+.315,y,.462,.171,.521,.033,cream,1)
 b(u+.286,y+.136,.484,.136,.05,.017,green,4)
 tube(pos(u-.087,y,.445),pos(u-.087,y,.479),.266,0x343638,4,23)
 for(let i=-8;i<=8;i++)b(u-.087,y+.031*i,.483,.565,.014,.014,cream,4)
 for(let i=-3;i<=3;i++)b(u-.087+.078*i,y,.493,.009,.513,.01,gray,4)
 path([pos(u+.436,y-.116,.302),pos(u+.556,y-.111,.276),pos(u+.618,y+.022,.118),pos(u+.618,y+.834,.077),pos(u+.512,y+.903,.011)],.032,cream)
}
function dwelling({f,s,w,windows,height:h,side,id,paint}){
 const {b,pos}=f,near=s<24
 for(let j=-w*.5-.097;j<w*.5+.192;j+=.134){
  const tint=pick([0x303940,0x444744,0x373835,0x44474d,0x373832])
  tube(pos(j,h+.593,-.576),pos(j,h+.012,.786),.054,tint,3,near?8:5,.064)
  if(near)tube(pos(j,h+.018,.712),pos(j,h+.007,.824),.067,tint,3,9,.057)
 }
 for(let j=-w*.48;j<w*.5;j+=.618){
  b(j,h-.174,.347,.111,.106,.716,wood,2)
  b(j,h-.316,.125,.13,.159,.241,wood,2)
  tube(pos(j,h-.477,.094),pos(j,h-.174,.537),.051,wood,2,6)
 }
 if(id%3!==1){
  const a=id%2?-1:1
  for(let j=0;j<3;j++){
   const t=a*(w*.5-.081)
   b(t,h+.18+j*.248,-.453-j*.963,.244,.624,.998,0xd7d2c4)
   b(t,h+.531+j*.248,-.431-j*.963,.306,.098,1.075,metal,3)
   tube(pos(t,h+.593+j*.248,.057-j*.963),pos(t,h+.593+j*.248,-.977-j*.963),.092,gray,3,8)
  }
 }
 const u=w*.5-.183,pipe=pick([0x7a6046,0x815539,0x64665f,0x716c63])
 path([pos(u,.074,.332),pos(u,.191,.154),pos(u,h-.467,.154),pos(u,h-.202,.686),pos(u,h,.687)],.061,pipe)
 for(let y of [.486,1.713,2.853,4.361,h-.511])tube(pos(u,y,.154),pos(u,y+.053,.154),.078,gray,4,9)
 tube(pos(-w*.5,h-.126,.79),pos(w*.5,h-.126,.79),.078,pipe)
 for(let j=-w*.498;j<w*.5;j+=.452){
  const gap=Math.min(.449,w*.5-j-.005)
  if(gap<=.03)break
  for(let r=0;r<3;r++)b(j+gap*.5,.118+.22*r,.049,gap,.21,.052,pick([0x75756f,0x66635b,0x76736b]),8)
 }
 const doorU=(id%2?-1:1)*(w*.5-w/(w>6?6:4))
 b(doorU,1.217,.143,.045,2.06,.056,black,2)
 for(let t of [-1,1]){
  b(doorU+t*.674,1.181,.156,.093,2.376,.167,wood,2)
  b(doorU+t*.134,1.089,.178,.057,.154,.042,0x917147,4)
  for(let y of [.39,1.41,2.094])b(doorU+t*.317,y,.149,.61,.062,.071,wood,2)
  for(let m=-2;m<=2;m++)b(doorU+t*.311+m*.118,1.777,.16,.027,.587,.052,wood,2)
 }
 if(near)for(let i=-.81;i<.811;i+=.14)tube(pos(doorU+i,2.654,-.005),pos(doorU+i,2.436,.52),.063,metal,3,7)
 for(let j=0;j<windows.length;j++){
  const {u:t,y,width,level}=windows[j]
  const grille=(id+j)%3===0
  if(grille){
   for(let i of [-1,1]){
    b(t,y+i*.672,.41,width+.116,.034,.041,gray,4)
    b(t+i*width*.51,y,.41,.048,1.388,.053,gray,4)
    b(t+i*width*.51,y,.258,.029,.031,.304,gray,4)
   }
   for(let m=-width*.48;m<width*.49;m+=.103)b(t+m,y,.409,.015,1.347,.023,metal,4)
   b(t,y-.221,.41,width+.028,.026,.036,metal,4)
  }else{
   for(let a of [-.251,.251])b(t+width*a,y,.212,.033,1.33,.048,paint,2)
   b(t,y-.227,.201,width,.031,.039,paint,2)
  }
  if(level&&j%2===0&&near){
   const tint=0x796142
   for(let a of [-.651,.651])tube(pos(t+a,y-.491,.209),pos(t+a,y-.201,.867),.028,metal)
   tube(pos(t-1.12,y-.186,.832),pos(t+1.13,y-.186,.832),.026,tint,2)
   for(let a of [-.613,-.15,.406,.836])tube(pos(t+a,y-.186,.832),pos(t+a+.026,y-.186,.832),.032,0x544232,2)
   if(id%2&&j===0){
    for(let a=0;a<13;a++){
     const q=(i,h)=>pos(t-.537+i*.039,y-.199-h,.821+.027*sin(i*1.14)+h*.032)
     face(q(a,.702),q(a+1,.707),q(a+1,0),q(a,0),id%3?0x697e82:0xb19a74,18)
    }
   }
  }
 }
 if(near&&id%3!==2)oldUnit(f,-w*.326,2.976)
 if(id%2===0){
  const p=pos(doorU,2.281,.32)
  b(doorU,2.291,.321,.181,.12,.19,0xffbc65,7,2.261)
  lamp(p.x,p.y,p.z,[1,.566,.216],1.758)
 }
}
export function street(){
 for(let o of lots)dwelling(o)
 cables()
 for(let i=-1;i<=1;i++){
  shop.b(i*.969,4.503,.016,.862,1.549,.198,wood,2)
  shop.b(i*.969,4.503,.13,.738,1.382,.063,0x3e4c4d,5)
  for(let a=-1;a<=1;a++)shop.b(i*.969+.247*a,4.496,.174,.037,1.367,.049,green,2)
  shop.b(i*.969,4.614,.177,.827,.049,.057,green,2)
 }
 for(let t=-1.71;t<1.76;t+=.176)tube(shop.pos(t,6.693,-.231),shop.pos(t,6.286,.768),.067,gray,3,7)
 const endpoints=[[-2.17,4.476],[2.041,8.52],[-2.279,6.146],[1.77,13.351],[-2.735,16.183],[2.126,-2.18]]
 for(let [x,s] of endpoints){
  let r=rand(.126,.173)
  tube(V(x,.053,-s),V(x,.41,-s),r,stone,1,12,r*.78)
  tube(V(x,.381,-s),V(x,.416,-s),r*.886,0x706f6a,1,12)
 }
 // Tile ends and irregular caps continue around the bend of the garden wall.
 for(let [x,h,z,w] of [[-2.966,1.37,-6.52,3.55],[-1.935,1.526,-11.149,2.953]]){
  for(let t=z-w*.5;t<=z+w*.5;t+=.139)tube(V(x-.226,h+.17,t),V(x+.247,h+.068,t),.067,0x414949,3,8)
 }
 for(let [x,y,z] of [[1.834,2.521,-17.284],[-2.024,3.24,-23.12]]){
  const a=Math.sign(x)
  path([V(x+1.51*a,y-.331,z),V(x+a*.243,y+.376,z),V(x,y+.311,z),V(x,y+.063,z)],.028,metal)
  tube(V(x,y+.057,z),V(x,y+.16,z),.219,green,4,15,.066)
 }
 box(-.361,.639,-34.381,1.586,.71,.361,0x584c47,4)
 box(-.361,1.172,-34.657,1.43,.474,.696,0x393e44,5)
 box(-.361,.376,-34.388,1.446,.561,.339,0x363432,4)
 for(let t of [-1,1])box(-.361+.656*t,.182,-34.25,.203,.347,.259,0x222328,4)
}

// A second roof line across each T junction lets the sunset show through gaps.
export function skyline(){
 for(const [s,z] of [[-1,12.82],[1,-46.96]]){
  for(let j=-1;j<=1;j++){
   let h=s<0?5.37+.89*Math.abs(j):3.12+.573*j+1.343*Math.abs(j)
   const x=j*4.658
   box(x,h*.5,z,4.632,h,2.18,j===0?0xc4bcaa:0x857d76)
   for(let sign of [-1,1]){
    box(x,h+.396,z+sign*.86,4.942,.165,1.982,0x343941,3,0,sign*.392)
    for(let y=.8;y<h-1.23;y+=2.31){
     box(x+sign*.918,y+.817,z+s*1.102,1.284,1.315,.088,0x433937,2)
     box(x+sign*.918,y+.817,z+s*1.171,1.118,1.127,.076,sign===1&&j===0?0xfab46c:0x354348,sign===1&&j===0?9:5)
     for(let dz of [-.287,0,.287])box(x+sign*.918+dz,y+.817,z+s*1.222,.034,1.184,.058,0x312c28,2)
    }
   }
   box(x,h+.787,z,4.976,.126,.209,metal,3)
   if(j!==0){
    tube(V(x-.55,h+.552,z),V(x-.55,h+2.26,z),.039,metal)
    box(x-.55,h+2.117,z,1.3,.037,.051,gray,4)
   }
  }
 }
 for(const [x,h,z] of [[-3.234,5.192,-39.03],[2.612,4.203,-37.52]]){
  tube(V(x,0,z),V(x,h+2.324,z),.073,metal)
  box(x,h+2.11,z,.792,.052,.069,metal,4)
  wire(V(x,h+2.16,z),V(-x,5.015,z-3.174),.842,.027)
 }
}
