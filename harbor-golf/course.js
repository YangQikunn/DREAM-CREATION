'use strict';
const courses=[
 {name:'灯塔草坪',par:2,tee:[0,6.2],cup:[0,-6],sand:[],rails:[]},
 {name:'金沙湾',par:3,tee:[-2.75,6.4],cup:[2.65,-6.5],sand:[[-.45,-.15,2.2,2.8]],rails:[]},
 {name:'折返海堤',par:3,tee:[2.65,6.3],cup:[-2.55,-6.35],sand:[[-3.1,2.8,1.1,1.5]],rails:[[-1.25,-.35,5.2,.55]]}
];
const field={halfX:5,halfZ:8.5,radius:.14,cupRadius:.43};
function inSand(x,z,c){return c.sand.some(([cx,cz,rx,rz])=>((x-cx)/rx)**2+((z-cz)/rz)**2<1);}
function roll(b,c,dt){
  const r=field.radius;
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  for(const [pos,v,limit] of [['x','vx',field.halfX],['z','vz',field.halfZ]]){
    if(Math.abs(b[pos])>limit-r){const side=Math.sign(b[pos]);b[pos]=side*(limit-r);if(side*b[v]>0)b[v]*=-.75;}
  }
  for(const [cx,cz,w,d] of c.rails){
    const dx=b.x-cx,dz=b.z-cz,overX=w/2+r-Math.abs(dx),overZ=d/2+r-Math.abs(dz);
    if(overX<=0||overZ<=0)continue;
    const horizontal=overX<overZ,axis=horizontal?'x':'z',v=horizontal?'vx':'vz';
    const sign=Math.sign(horizontal?dx:dz)||1;b[axis]+=sign*(horizontal?overX:overZ);
    if(b[v]*sign<0)b[v]*=-.78;
  }
  const speed=Math.hypot(b.vx,b.vz);
  if(speed<4.6 && Math.hypot(b.x-c.cup[0],b.z-c.cup[1])<field.cupRadius){b.x=c.cup[0];b.z=c.cup[1];b.vx=b.vz=0;return 'cup';}
  const next=Math.max(0,speed-(inSand(b.x,b.z,c)?6.4:2.28)*dt);
  if(next<.095){b.vx=b.vz=0;return 'stop';}
  b.vx*=next/speed;b.vz*=next/speed;return 'roll';
}
function direction(b,c,adjust){return Math.atan2(c.cup[0]-b.x,b.z-c.cup[1])+adjust*Math.PI/180;}
function launch(b,angle,power){const speed=1.2+power*.099;b.vx=Math.sin(angle)*speed;b.vz=-Math.cos(angle)*speed;}
