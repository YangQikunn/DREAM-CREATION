const $=id=>document.getElementById(id),scene=$('scene'),ctx=scene.getContext('2d',{alpha:false})
let c=ctx,W,H,seed=41035
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(round(x),round(y),w,h)}
function line(x,y,a,b,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
}
function poly(points,color){
  c.fillStyle=color;c.beginPath()
  for(let [x,y] of points)c.lineTo(x,y)
  c.closePath();c.fill()
}
function glow(x,y,r,color,power=1){
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=power
  let g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color);g.addColorStop(.36,color+'77');g.addColorStop(1,color+'00')
  rect(x-r,y-r,2*r,2*r,g);c.restore()
}
function sheet(w,h){
  let el=document.createElement('canvas')
  el.width=w;el.height=h;return el
}
function logo(){
  let el=$('logo');el.width=206;el.height=56
  const mask=sheet(206,56),m=mask.getContext('2d')
  m.font='900 43px "Microsoft YaHei", "PingFang SC", sans-serif'
  m.transform(1,0,-.18,1,13,0)
  for(let i=0;i<4;i++){
    m.fillText('雪夜狂飙'[i],i*46,40)
  }
  const d=m.getImageData(0,0,206,56),pixels=[]
  for(let i=0;i<d.data.length;i+=4)if(d.data[i+3]>100)pixels.push([i/4%206,Math.floor(i/824)])
  c=el.getContext('2d')
  for(let [dy,r,color] of [[6,3,'#060e27'],[0,3,'#060e27'],[5,1,'#203869'],[3,0,'#27477f'],[1,0,'#37629e']])
    for(let [x,y] of pixels)rect(x-r,y+dy-r,2*r+1,2*r+1,color)
  for(let [x,y] of pixels)rect(x,y,1,1,y<23?'#ffffff':y<27?'#c3eeff':y<35?'#88dbff':'#69c9ff')
  c=ctx
}
const half=1060,city=sheet(half*2,half*2)
function pine(x,y){
  c.save();c.translate(x,y)
  rect(-6,-1,15,4,'#111e3b99');rect(-2,-7,4,8,'#251e30')
  for(let i=0;i<3;i++){
    let w=11-i*2,y=-4-i*7
    for(let j=0;j<w;j+=2){
      rect(j-w,y-j,2*(w-j),3,j<4?'#132646':'#224262')
      rect(j-w+1,y-j-3,w-j,3,'#7199cb')
      rect(0,y-j-3,w-j,3,'#4c70a8')
    }
  }
  rect(-2,-26,4,3,'#cde6ff');c.restore()
}
function lamp(x,y){
  rect(x-3,y-1,7,3,'#172544');rect(x-1,y-18,2,18,'#0a1529')
  rect(x-3,y-21,6,5,'#ffd47c');rect(x-4,y-22,8,2,'#344156')
  glow(x,y-10,56,'#ff9652',.61);glow(x,y-18,19,'#ffb956',.95)
  rect(x-2,y-20,4,4,'#fff6cf')
}
function cone(x,y){
  rect(x-3,y,7,3,'#141b31');rect(x-2,y-3,5,5,'#cc491d')
  rect(x-1,y-5,3,6,'#ff7129');rect(x-1,y-3,3,1,'#fff2d3')
}
function roof(x,y,w,h){
  rect(x+5,y+10,w+5,h+5,'#06102470')
  rect(x,y,w,h+11,'#0a122b')
  for(let i=4;i<w-4;i+=7)if(rand()>.24){
    let color=rand()>.55?'#ffcb77':'#6391c4'
    rect(x+i,y+h+2,4,5,color)
    if(rand()>.72)glow(x+i,y+h+4,11,color,.28)
  }
  rect(x,y,w,h,'#152346');rect(x+2,y+2,w-4,h-4,'#506695')
  rect(x+4,y+5,w-8,h-9,['#283965','#344572','#25345a'][~~(rand()*3)])
  rect(x+3,y+3,w-6,2,'#809bc6')
  for(let i=0;i<32;i++)rect(x+6+rand()*(w-18),y+6+rand()*(h-15),2+~~(rand()*6),2,'#8498cc22')
  for(let i=0;i<2;i++){
    let u=x+10+~~(rand()*(w-39)),v=y+10+~~(rand()*(h-34))
    rect(u+3,v+4,18,15,'#101e4077');rect(u,v,17,15,'#162744')
    rect(u,v,17,12,'#6e83ad');rect(u+1,v,16,2,'#b5cfee')
    for(let j=0;j<5;j++)rect(u+3+j*2,v+4,1,6,'#253c61')
  }
}
function build(){
  c=city.getContext('2d');c.translate(half,half)
  rect(-half,-half,2*half,2*half,'#384f75')
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
    let x=i*GRID,y=j*GRID
    c.save();c.translate(x,y)
    for(let k=0;k<2;k++){
      rect(-64,76,128,160,'#304567')
      for(let s of [-1,1]){
        rect(s*62,77,1,157,'#9bb4d774')
        rect(s*3,94,1,124,'#ffc37769')
        for(let z=0;z<5;z++)rect(s*32,103+z*23,2,11,'#c9e3ff45')
        for(let z=0;z<115;z++)rect(s*(59+rand()*16),80+rand()*150,2+~~(rand()*6),2,'#bbd8ff38')
      }
      for(let a=-53;a<55;a+=10){
        rect(a,76,6,14,'#bfd8ed5c');rect(a,222,6,14,'#bfd8ed5c')
      }
      c.rotate(-PI/2)
    }
    c.restore()
    if(i===2||i===-2||j===2||j===-2){
      for(let k=0;k<16;k++){
        for(let s of [-1,1]){
          let u=s*EDGE,v=-76+k*10,col=k%2?'#fd8159':'#a9cae7'
          if(i===2){rect(u,y+v,5,10,col);rect(u+s*5-2,y+v,3,10,'#16264c')}
          if(j===2){rect(x+v,u,10,5,col);rect(x+v,u+s*5-2,10,3,'#16264c')}
        }
      }
    }
    x+=76;y+=76
    rect(x,y,160,160,'#1c3052');rect(x+2,y+2,156,156,'#526890')
    for(let z=0;z<9;z++){
      rect(x+z*18,y,1,160,'#27376277');rect(x,y+z*18,160,1,'#27376277')
    }
    if(rand()<.5){
      roof(x+12,y+13,136,64);roof(x+12,y+79,136,57)
    }else{
      roof(x+13,y+13,70,123);roof(x+84,y+13,63,123)
    }
    for(let z=0;z<3;z++){
      cone(x+3,y+31+z*10);cone(x+110+z*10,y+155)
    }
    pine(x+10,y+14);pine(x+148,y+146);pine(x+21,y+150)
    lamp(x+3,y+141);lamp(x+155,y+21)
    if((i+j)%2===0){
      let nx=x+53,ny=y+130,neon=i%2?'#ff668c':'#56d5ff'
      rect(nx,ny,43,12,'#111834');rect(nx+1,ny+1,41,1,neon)
      c.fillStyle=neon;c.font='bold 9px monospace';c.fillText(i%2?'MOTEL':'24H GAS',nx+3,ny+10)
      glow(nx+21,ny+5,36,neon,.4)
    }
  }
  // Baked snow grain stays fixed relative to the road.
  const d=c.getImageData(0,0,half*2,half*2),data=d.data
  for(let i=0;i<data.length;i+=4){
    let k=rand()*12-6+((i/4+~~(i/(half*8)))%2?2:-2)
    data[i]+=k;data[i+1]+=k;data[i+2]+=k
  }
  c.putImageData(d,0,0)
  for(let i=0;i<16000;i++)rect(rand()*2000-1000,rand()*2000-1000,rand()>.95?2:1,1,'#b3d8ff55')
  c=ctx
}
function hydrant(t,time){
  let {x,y}=t
  glow(x,y,19,'#35cdff',.55)
  rect(x-6,y+2,13,4,'#171e36');rect(x-4,y-7,9,11,'#8d1636')
  rect(x-3,y-9,7,12,'#ff4535');rect(x-6,y-8,13,2,'#ff6351')
  rect(x-1,y-11,3,2,'#ffd184');rect(x-6,y-4,13,3,'#ff9587')
  rect(x-2,y-6,2,8,'#ffbc6f');rect(x-1,y-4,4,4,'#a61325')
  let v=y-19+round(sin(time*4))
  for(let a=0;a<3;a++)line(x-cos(a*PI/3)*4,v-sin(a*PI/3)*4,x+cos(a*PI/3)*4,v+sin(a*PI/3)*4,'#9afdff',1.5)
}
function frozen(f,time){
  let r=min(1,(time-f.start)*5,f.end-time)
  c.save();c.translate(f.x,f.y);c.scale(r,r)
  let pts=Array.from({length:24},(_,i)=>[cos(i*PI/12)*(50+sin(i*7)*4),sin(i*PI/12)*(51+sin(i*3)*5)])
  poly(pts,'#96faffb3');c.scale(.93,.93);poly(pts,'#488ed4ca')
  for(let i=0;i<15;i++){
    let u=sin(i*4)*31,v=cos(i*9)*29
    line(u-9,v+4,u+8,v-8,'#b8fdffb0',i%3?1:3)
  }
  glow(0,0,64,'#42dcff',.48);c.restore()
}
const carArt=[
'   xxxxxxxxxx   ',
'  xHHHxxxxHHHx  ',
' xHHHHyyyyHHHHx ',
' xyyybbyybbyyyx ',
' xgyybbyybbyygx ',
' xgyybbyybbyygx ',
'xxgyybbyybbyggxx',
'xxgyybbyybbyggxx',
'xxgyyyyyyyyyygxx',
' xgxxxxxxxxxxgx ',
' xxccllllllccxx ',
' xxccllllccccxx ',
'xxxcccccbbbbcxxx',
'ygxbddbbbbbbbxgy',
' xxyyyyyyyyyyxx ',
' xcyybbyybbyycx ',
' xcyybbyybbyycx ',
' xcyybbyybbyycx ',
' xbyybbyybbyybx ',
'xxgyyyyyyyyyygxx',
'xxgxxxxxxxxxxgxx',
'xxgbccccccccbgxx',
'xxgbbbbbbbbbbgxx',
' xgyyyyyyyyyygx ',
' xgggbbggbbgggx ',
' xxxxxxxxxxxxxx ',
' xRRRggHHggRRRx ',
'  xxxxxxxxxxxx  ']
const ink={x:'#090e21',y:'#ffce32',g:'#e28419',b:'#14233e',c:'#33516c',l:'#8bbede',d:'#658db9',H:'#fffee1',R:'#ff3345'}
const police={...ink,y:'#5493e2',g:'#25539c',b:'#172951',c:'#273e73',l:'#8fcaff'}
function sprite(cop){
  let el=sheet(16,28);c=el.getContext('2d')
  carArt.forEach((row,i)=>[...row].forEach((letter,j)=>{
    if(letter!==' ')rect(j,i,1,1,(cop?police:ink)[letter])
  }))
  if(cop){
    rect(3,3,10,5,'#3765b3');rect(3,14,10,6,'#d7eeff')
    rect(1,15,14,4,ink.x);rect(6,4,4,3,'#c9eaff')
  }else{
    rect(3,3,1,5,'#fff397');rect(3,14,10,1,'#fff397')
  }
  c=ctx;return el
}
const cars=[sprite(false),sprite(true)]
function lights(o,time){
  c.save();c.translate(round(o.x),round(o.y));c.rotate(o.a)
  let beam=c.createLinearGradient(0,-11,0,-94)
  beam.addColorStop(0,'#c2eaff99');beam.addColorStop(.36,'#9dcaff38');beam.addColorStop(1,'#77acff00')
  c.globalCompositeOperation='lighter'
  glow(0,-30,44,'#7bbaff',.35)
  for(let s of [-1,1]){
    for(let i=0;i<4;i++){
      c.globalAlpha=.25
      poly([[s*7,-12],[s*2,-12],[s*(-14+i*3),-95],[s*(41-i*6),-95]],beam)
    }
    c.globalAlpha=1
    glow(s*5,-15,17,'#97cbff',.87)
    glow(s*5,14,16,'#ff2237',.61)
  }
  if(o.id){
    let flip=sin(time*10+o.id*2)>0
    for(let s of [-1,1])glow(s*12,0,67,s===1?'#3067ff':'#ff173c',flip===(s===1)?.96:.29)
  }
  c.restore()
}
function car(o,time){
  c.save();c.translate(round(o.x),round(o.y));c.rotate(o.a)
  rect(-8,-10,18,27,'#05081d88')
  if(o.hit>0&&round(time*13)%2)c.globalAlpha=.56
  c.drawImage(cars[+!!o.id],-8,-14)
  if(o.id){
    let flip=sin(time*10+o.id*2)>0
    rect(-6,2,5,2,flip?'#fb1833':'#ffbeba');rect(1,2,5,2,flip?'#bcffff':'#166eff')
    glow(flip?4:-4,3,10,flip?'#1b9fff':'#ff2442',1.3)
  }
  for(let s of [-1,1]){
    glow(s*5,-13,6,'#c2efff',.75);glow(s*5,12,6,'#ff222a',.7)
  }
  c.restore()
}
logo();build()
