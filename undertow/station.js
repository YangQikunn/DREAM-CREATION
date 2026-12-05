'use strict';
const concrete=[.42,.43,.399],steel=[.21,.25,.25],edge=[.48,.49,.43],rust=[.48,.21,.103],dark=[.083,.102,.106],brass=[.67,.43,.16],warm=[1,.57,.23],ice=[.55,.91,1],green=[.3,1,.55];
const cover=[[-1.9,4,2.1,1.35,1.55],[2.0,10.8,2.2,1.6,1.7],[-1.2,17.8,2.5,1.4,1.45]];
let architecture,floorMesh,droneMesh,emitter,halo,bolt;
function plate(x,y,z,w,h,row,side=0){
 const dx=side===0?w/2:0,dz=side*w/2;
 const uv=[[0,row/8],[.52,row/8],[.52,(row+1)/8],[0,(row+1)/8]];
 quad([x-dx,y+h/2,z-dz],[x+dx,y+h/2,z+dz],[x+dx,y-h/2,z+dz],[x-dx,y-h/2,z-dz],edge,5,uv)
}
function casing(x,y,z,w,h,l,bevel,col){
 const a=w/2,b=h/2,k=bevel;const rim=[[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]];
 const point=(i,s)=>[x+rim[i][0],y+rim[i][1],z+s*l/2];
 for(let i=0;i<8;i++){let j=(i+1)%8;quad(point(i,-1),point(j,-1),point(j,1),point(i,1),col);quad([x,y,z-l/2],point(j,-1),point(i,-1),point(i,-1),col);quad([x,y,z+l/2],point(i,1),point(j,1),point(j,1),col)}
}
function station(){
 box(0,-.08,11,10.5,.16,33,[.3,.32,.31],2);floorMesh=mesh();
 box(0,2.75,27.5,10.5,5.5,.4,concrete,0);box(0,2.75,-5.5,10.5,5.5,.4,concrete,0);box(0,5.65,11,10.5,.3,33,concrete,0);
 for(let side of [-1,1]){
 box(side*5.2,2.75,11,.4,5.5,33,concrete,0);box(side*4.98,.69,11,.07,1.35,33,[.15,.28,.28],0);box(side*4.925,1.41,11,.04,.065,33,brass);
 for(let j=0;j<3;j++){let x=side*(4.8-j*.29),y=4.48+j*.26,r=.14+j*.045;tube([x,y,-5.35],[x,y,27.25],r,j===1?rust:steel,1,20);
 for(let z=-4;z<27;z+=2.5)tube([x,y,z],[x,y,z+.09],r+.025,edge)}
 for(let i=0;i<6;i++){let z=-1+i*5+(side>0?1.5:0),x=side*4.73;
 box(side*4.88,2.65,z-1.1,.38,5.3,.34,concrete,0);box(side*4.77,.21,z-1.12,.68,.42,.64,steel);
 box(x,3.64,z,.29,.25,1.68,dark);box(x-side*.16,3.60,z,.045,.12,1.44,side<0?warm:ice,3);
 for(let k=-3;k<=3;k++)box(x-side*.19,3.6,z+k*.22,.08,.17,.026,steel);
 tube([side*4.81,.16,z+.8],[side*4.81,3.45,z+.8],.075,rust);
 box(side*4.84,2.13,z+.65,.22,.78,.49,steel);box(side*4.70,2.28,z+.66,.045,.12,.27,brass);
 for(let k=0;k<5;k++)box(side*4.71,2.05-k*.047,z+.68,.022,.018,.3,dark);
 plate(side*4.965,2.65,z-1.95,1.7,.43,(i+2)%8,side);
 }
 }
 for(let z=-3;z<27;z+=5){
 box(0,5.26,z,10.35,.26,.21,steel);box(0,5.08,z,10.35,.10,.42,edge);
 if(z===-3)for(let x=-2;x<=2;x+=1)tube([x*.55,5.34,-5.25],[x*.55,5.34,27],.038,dark,1,6);
 }
 for(let z=1;z<=22;z+=7){
 const x=-4.05;tube([x,.3,z],[x,2.27,z],.55,steel,1,36);
 for(let y of [.38,1.94,2.25])tube([x,y,z],[x,y+.1,z],.63,edge,1,32);
 tube([x,1.38,z],[x+.61,1.38,z],.21,rust);
 for(let k=0;k<12;k++){let t=k*Math.PI/6;
 let p=a=>[x+.65,1.38+.33*Math.cos(a),z+.33*Math.sin(a)];tube(p(t),p(t+Math.PI/6),.043,rust,1,8);if(k%3===0)tube([x+.65,1.38,z],p(t),.025,steel,1,6)}
 }
 for(let [x,z,w,l,h] of cover){box(x,h/2,z,w,h,l,[.24,.31,.28]);box(x,h+.03,z,w+.1,.09,l+.09,edge);
 for(let s of [-1,1]){box(x+s*(w/2-.12),h/2,z,.12,h,l+.06,steel);for(let j=0;j<7;j++)box(x+s*(.2+j*.071),h*.58,z-l/2-.015,.035,.39,.03,dark)}
 box(x,.15,z,w+.08,.17,l+.09,dark);plate(x,h*.83,z-l/2-.025,1.02,.23,5)}
 for(let x of [-2.18,2.18]){for(let z=-5;z<27;z+=1.55)box(x,.012,z,.062,.013,.91,brass)}
 for(let z=-5;z<27;z+=.21)box(3.71,.012,z,.39,.019,.067,dark);
 box(0,1.94,27.18,3.65,3.88,.27,dark);for(let s of [-1,1]){box(s*.83,1.72,26.98,1.6,3.4,.14,steel);for(let j=0;j<6;j++)box(s*.82,.4+j*.5,26.88,1.44,.045,.08,edge)}
 box(0,3.72,26.97,2.8,.09,.09,green,3);plate(0,4.34,27.2,3.5,.55,4);plate(3.42,2.57,27.24,2.62,.91,0);
 architecture=mesh();
 box(0,0,0,.62,.31,.44,steel);box(0,.16,0,.5,.11,.34,edge);box(0,0,-.236,.41,.12,.03,dark);box(0,0,-.262,.25,.067,.018,[1,.16,.045],3);
 for(let s of [-1,1]){tube([0,.03,0],[s*.52,.06,0],.06,edge);tube([s*.49,-.07,0],[s*.49,.08,0],.18,dark,1,20);tube([s*.49,-.085,0],[s*.49,-.068,0],.126,ice,3);box(s*.5,.1,0,.55,.025,.076,steel)}
 droneMesh=mesh();
 casing(0,-.012,0,.214,.155,.46,.022,[.23,.26,.27]);box(0,.072,.03,.19,.034,.34,edge);box(.002,.015,.12,.14,.13,.31,brass);
 for(let s of [-1,1]){box(s*.094,.005,.115,.04,.092,.36,steel);box(s*.118,.02,.128,.012,.023,.24,ice,3);for(let j=0;j<7;j++)box(s*.109,-.013,-.13+j*.026,.015,.082,.011,dark)}
 for(let x of [-.063,.063]){tube([x,.024,.23],[x,.024,.49],.045,steel,1,20);tube([x,.024,.455],[x,.024,.493],.048,edge);tube([x,.024,.493],[x,.024,.496],.027,ice,3)}
 casing(0,-.05,-.24,.17,.16,.19,.025,dark);box(0,-.138,-.05,.11,.20,.12,dark); casing(0,.087,-.118,.112,.028,.144,.011,dark);
 box(0,.103,-.119,.09,.002,.105,[.025,.10,.11]);
 for(let i=0;i<5;i++)box(-.032+i*.016,.105,-.133,.011,.001,.032,[.12,.55,.49],3);
 for(let i=0;i<7;i++){box(-.047,.087,.015+i*.023,.09,.012,.009,steel);box(-.071,.071,-.04+i*.028,.012,.017,.014,edge)}
 for(let x of [-.076,.076])for(let z of [-.192,-.052,.147]){tube([x,.084,z],[x,.09,z],.007,edge,1,8);box(x,.091,z,.009,.002,.002,dark)}
 for(let s of [-1,1]){casing(s*.082,.037,.32,.044,.05,.205,.008,steel);
 for(let i=0;i<5;i++)tube([s*.063,.024,.34+i*.019],[s*.063,.024,.346+i*.019],.047,dark)}
 for(let j=0;j<5;j++){box(0,-.047,-.19-j*.022,.166,.122,.008,steel)}
 emitter=mesh();quad([-.5,.5,0],[.5,.5,0],[.5,-.5,0],[-.5,-.5,0],warm,6);halo=mesh();box(0,0,0,.105,.10,.33,[1,.27,.055],3);bolt=mesh()
}
