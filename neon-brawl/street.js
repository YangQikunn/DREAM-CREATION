'use strict';
const canvas = document.getElementById('scene');
const g = canvas.getContext('2d');
const H = 250;
let W, cam = 0, time = 0;
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const rnd = i => Math.abs(Math.sin(i * 13.27) * 7431) % 1;

function resize() {
  W = clamp(Math.round(H * canvas.clientWidth / canvas.clientHeight), 212, 900);
  canvas.width = W;
  canvas.height = H;
  g.imageSmoothingEnabled = false;
}

function rect(x,y,w,h,color) {
  g.fillStyle = color;
  g.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
}

function word(str,x,y,size,color,align='left') {
  g.fillStyle = color;
  g.font = 'bold '+size+'px monospace';
  g.textAlign = align;
  g.fillText(str, Math.round(x), Math.round(y));
}

function line(x,y,endX,endY,color,width=1) {
  const steps = Math.ceil(Math.max(Math.abs(endX-x),Math.abs(endY-y))) || 1;
  for (let i=0; i<=steps; i++) rect(x+(endX-x)*i/steps,y+(endY-y)*i/steps,width,width,color);
}

const palettes = [
  ['#171235','#bf3d70','#ffbd59','#ff4774'],
  ['#111435','#28758c','#51f3da','#ff9657'],
  ['#191540','#7552a1','#f995b7','#58e9fa'],
  ['#101732','#467b9b','#ffbf68','#87ffcd'],
  ['#211442','#af4285','#ff7480','#f4d563'],
  ['#100d38','#352c8e','#49eaff','#ea52ff'],
  ['#0c1735','#295380','#78dffa','#fc6a7a'],
  ['#4f2a74','#fa815a','#ffe492','#ff4663']
];
const signs = [['金龍冰室','夜市','陳記餃子','大排檔'],['電機商行','修車','极速車房','五金行'],['星光舞廳','音樂','午夜電台','唱片店']];

function skyline(stage, sky, dusk, sun) {
  const grad = g.createLinearGradient(0,0,0,155);
  grad.addColorStop(0,sky);
  grad.addColorStop(1,dusk);
  rect(0,0,W,175,grad);
  for(let i=0;i<80;i++) rect((rnd(i)*1000-cam*.12+1000)%1000,rnd(i+2)*90,1,1,'#ffffff8c');
  const x = W*.72-cam*.035;
  const size = stage===7?42:27;
  for(let j=-size;j<size;j++){
    if(j>6 && j%5===0) continue;
    const r=Math.sqrt(size*size-j*j);
    rect(x-r,62+j,2*r,1,sun);
  }
  for(let layer=0;layer<2;layer++){
    const pan=cam*(.12+layer*.15);
    for(let i=-1;i<W/32+2;i++){
      const n=i+Math.floor(pan/32)+stage*3;
      const x=i*32-pan%32;
      const y=65+layer*20+rnd(n+7)*49;
      const tone=layer?'#211d41':'#35295b';
      rect(x,y,30,144-y,tone);
      rect(x+6,y-5,14,5,tone);
      if(n%3===0){
        rect(x+10,y-19,1,17,tone);
        rect(x+10,y-20,2,2,'#ff617b');
      }
      for(let k=0;k<25;k++){
        if(rnd(n*24+k)<.38)continue;
        rect(x+3+k%5*5,y+4+Math.floor(k/5)*6,3,2,k%3?'#ac6491':sun);
      }
    }
  }
}

function shops(stage,accent) {
  const pan=cam*.7;
  const set=signs[stage===5?2:stage];
  for(let i=-1;i<W/125+2;i++){
    const n=i+Math.floor(pan/125), x=i*125-pan%125, y=91+rnd(n+1)*17;
    const glow=n%2===0?accent:'#69efd9';
    rect(x,y,123,170-y,'#372845');
    rect(x-2,y-4,127,5,'#1a1730');
    rect(x+4,y+4,114,24,'#141427');
    rect(x+5,y+5,112,1,glow);
    rect(x+5,y+26,112,1,glow);
    word(set[(n+4)%4],x+61,y+21,14,glow,'center');
    for(let j=0;j<11;j++) rect(x+2+j*11,y+30,11,7,j%2?'#74355c':'#ae4c61');
    for(let j=0;j<5;j++) {
      rect(x+6+j*23,y+38,19,170-y-38,'#1c1931');
      rect(x+7+j*23,y+40,16,9,j%2?'#924663':'#663963');
    }
    if(stage===5){
      for(let j=0;j<13;j++) {
        const h=4+Math.sin(time*5+j)*3;
        rect(x+10+j*8,87-h,5,h,glow);
      }
    } else if(stage===1){
      rect(x+15,145,83,24,'#25243d');
      for(let k=0;k<6;k++)rect(x+15,146+4*k,83,1,'#635272');
      rect(x+106,y-22,4,20,'#10152b');
    } else {
      for(let j=0;j<124;j++)rect(x+j,66+Math.sin(j/125*Math.PI)*14,1,1,'#140f2b');
      for(let j=0;j<4;j++){
        const xx=x+12+j*31, yy=66+Math.sin((12+j*31)/125*Math.PI)*14;
        rect(xx,yy,2,9,'#211732');
        rect(xx-3,yy+5,8,10,'#fa4954');
        rect(xx-1,yy+6,3,8,'#ffa044');
        rect(xx,yy+15,1,4,'#ffcf68');
      }
    }
  }
}

function waterfront(stage,light,accent){
  rect(0,133,W,38,'#252648');
  for(let i=0;i<145;i++)rect((rnd(i)*963+1000-cam*.4+Math.sin(time+i)*3)%963,134+rnd(i+3)*33,3+rnd(i)*14,1,i%6?'#444676':light);
  if(stage===3){
    const shift=(time*135+cam*.75)%130;
    for(let x=-shift;x<W;x+=130){
      rect(x,97,128,37,'#372847');
      rect(x,99,128,26,'#9899a8');
      rect(x,122,128,4,'#ff764e');
      for(let j=0;j<6;j++)rect(x+6+j*20,103,16,14,j%3?'#394561':'#ffca77');
      rect(x,132,128,3,'#11152d');
    }
  }
  for(let x=-(cam*.64%210);x<W+210;x+=210){
    const dark='#18182e';
    if(stage===2){
      rect(x+40,76,7,86,dark);
      rect(x-12,78,140,4,dark);
      line(x+40,60,x+115,78,dark,2);
      line(x+40,60,x+40,78,dark,3);
      rect(x+95,81,1,30,dark);
      rect(x+91,109,8,4,accent);
      for(let k=0;k<2;k++){
        rect(x+7+52*k,140,49,26,k?'#713951':'#375373');
        for(let j=0;j<9;j++)rect(x+10+52*k+j*5,142,2,22,'#242445');
      }
    } else if(stage===6){
      rect(x,49,7,116,dark);
      for(let k=0;k<210;k++){
        const top=50+Math.sin(k*Math.PI/210)*55;
        rect(x+k,top,1,2,light);
        if(k%14===0)rect(x+k,top,1,94-top+50,dark);
      }
    } else if(stage===4||stage===7){
      rect(x,111,42,54,dark);
      for(let j=0;j<6;j++)rect(x+5,120+j*5,32,2,'#404464');
      rect(x+12,72,2,40,dark);
      rect(x+12,71,2,3,accent);
      if(stage===7){
        rect(x+63,93,119,32,dark);
        rect(x+66,95,113,1,light);
        word('天 際 拳 館',x+75,115,15,light);
      }
    }
  }
  for(let x=-cam*.8%30;x<W;x+=30)rect(x,146,3,24,'#191733');
  rect(0,145,W,3,'#1b1732');
  rect(0,145,W,1,accent);
}

function street(stage){
  const [sky,dusk,light,accent]=palettes[stage];
  skyline(stage,sky,dusk,light);
  if([0,1,5].includes(stage))shops(stage,accent);
  else waterfront(stage,light,accent);
  rect(0,169,W,81,'#302942');
  rect(0,169,W,3,'#77607c');
  for(let i=0;i<190;i++){
    const x=(rnd(i)*1600-cam+3200)%1600, y=173+rnd(i+75)*78;
    rect(x,y,4+rnd(i+4)*25,1,i%6?'#493855':accent+'75');
  }
  for(let x=-cam%76;x<W+50;x+=76){
    line(x,173,x-40,250,'#211e39');
    rect(x,239,41,2,light);
  }
  if(stage===6){
    for(let i=0;i<72;i++){
      const y=(time*155+rnd(i)*260)%260;
      line((rnd(i+9)*940-y*.3+940)%940,y,(rnd(i+9)*940-y*.3+940)%940-2,y+6,'#92c9ea82');
    }
  }
}
resize();
window.addEventListener('resize',resize);
