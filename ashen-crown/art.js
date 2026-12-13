const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
function poly(points,color){
  ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();
}
function line(x,y,u,v,color,width=1){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
function noise(n){const v=Math.sin(n*91.753+1.6)*43758.5453;return v-Math.floor(v)}
function pine(x,y,s,c){
  rect(x-s*.045,y-s,s*.09,s,c);
  for(let i=0;i<4;i++){let a=y-s+i*s*.14,b=s*(.14+i*.037);poly([[x,a],[x-b,a+s*.43],[x-b*.5,a+s*.39],[x,a+s*.45],[x+b,a+s*.42]],c)}
}
const villageArt = new Image();
villageArt.src = 'village.png';
function districtScenery(cam){
  for(let i=0;i<6;i++){
    const x=57+i*57-cam;
    pine(x,247,27+(i%3)*7,'#405444');
    line(x+8,247,x+34,246,'#796b4e',2);
    rect(x+9,242,2,9,'#64563e');rect(x+31,241,2,9,'#64563e');
  }
  for(let i=0;i<2;i++){
    const x=550+i*119-cam;
    line(x,218,x+52,226,'#635849');line(x+52,226,x+99,217,'#635849');
    for(let j=1;j<10;j++){let u=x+j*10,v=218+8*Math.sin(j*Math.PI/10);poly([[u,v],[u+5,v],[u+2,v+6]],j%2?'#a76146':'#c5aa67')}
  }
  for(let i=0;i<12;i++){
    const x=882+i*27-cam;
    rect(x,240,26,7,'#858371');rect(x,238,26,2,'#a69c86');
    rect(x,235,4,4,'#938a78');
  }
}
function cottage(h,x,t){
  let y=246+(h.id%3)*5,w=h.w,high=h.tower?48:23, roof=y-high;
  if(h.hp<=0){
    poly([[x-w/2-3,y],[x-w/2, y-8],[x-w*.2,y-5],[x-6,y-14],[x+4,y-6],[x+w*.25,y-11],[x+w*.5,y-4],[x+w*.6,y]],'#382f2b');
    line(x-w*.25,y-2,x-w*.39,y-13,'#514036',3);rect(x+w*.25,y-14,4,14,'#61483a');
    for(let j=0;j<6;j++){let v=(t*.5+noise(h.id*9+j))%1;rect(x+(j-3)*3+v*v*13,y-5-v*34,2+v*4,3+v*3,'rgba(58,54,49,'+(.55*(1-v))+')')}return;
  }
  if(villageArt.complete && villageArt.naturalWidth){
    const width=w*(h.id===2?1.85:1.36), height=high+(h.tower?24:13);
    ctx.fillStyle='#444938';ctx.beginPath();ctx.ellipse(x+3,y,width*.53,3,0,0,Math.PI*2);ctx.fill();
    ctx.drawImage(villageArt,h.id*96,0,96,96,Math.round(x-width/2),y-height,width,height);
  }else{
  rect(x-w*.48+5,y-1,w+5,3,'#47513e');rect(x-w/2,roof,w,high,h.tower?'#908374':'#c39f75');
  rect(x+2,roof,w/2-2,high,h.tower?'#746f62':'#98775a');
  let peak=roof-(h.tower?34:15);rect(x+w*.19,roof-18,5,16,'#745a4d');
  poly([[x-w*.65,roof+2],[x-w*.16,peak],[x+w*.33,peak+2],[x+w*.63,roof+1]],'#593f39');
  poly([[x-w*.65,roof+1],[x-w*.16,peak],[x+w*.33,peak+2],[x-w*.13,roof+1]],'#a45f4c');
  for(let j=1;j<5;j++)line(x-w*.61+j*w*.1,roof,x-w*.16+j*w*.1,peak+2,'#b87854');
  for(let j=-1;j<=1;j++)rect(x+j*w*.41-1,roof+2,2,high-2,'#685444');
  rect(x-w*.34,roof+7,5,h.tower?9:5,'#483f36');rect(x-w*.32,roof+8,2,3,'#f0c583');rect(x+4,y-12,7,12,'#544537');rect(x-w/2,y-3,w,3,'#78745b');
  if(h.tower){rect(x,peak-10,1,11,'#503e35');poly([[x+1,peak-10],[x+14,peak-8],[x+1,peak-4]],'#a44e3c')}
  }
  if(h.hp<h.max){for(let i=0;i<5;i++){let fx=x+(i-2)*4,fy=roof+2;let f=4+(1-h.hp/h.max)*14+3*Math.sin(t*12+i);poly([[fx-3,fy],[fx+2,fy-f],[fx+4,fy]],i%2?'#ffc16c':'#df683d')}}
}
function glow(x,y,r,color){
  const light=ctx.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);light.addColorStop(1,'#ff5e1200');
  ctx.fillStyle=light;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function landscape(cam,t){
  const sky=ctx.createLinearGradient(0,0,0,258);
  sky.addColorStop(0,'#24172e');sky.addColorStop(.35,'#883444');
  sky.addColorStop(.75,'#fa7740');sky.addColorStop(1,'#ffcc79');
  rect(0,0,W,H,sky);
  const sun=436-cam*.06;
  glow(sun,111,190,'#ffbc56');
  ctx.fillStyle='#ffde90';ctx.beginPath();ctx.arc(sun,111,76,0,Math.PI*2);ctx.fill();
  for(let i=0;i<65;i++){
    const x=(noise(i)*940+t*1.8+940-cam*.14)%940-165,y=noise(i+7)*155;
    poly([[x,y],[x+58,y-2],[x+84,y-5],[x+148,y],[x+60,y+1]],i%3?'#63264033':'#ffb87455');
  }
  for(let k=0;k<3;k++){
    const shift=cam*(.11+k*.14), ridge=[];
    for(let i=Math.floor(shift/7)-1;i<(W+shift)/7+2;i++){
      let y=163+k*26+Math.sin(i*.15+k*8)*19+Math.cos(i*.36)*9-noise(i+k*36)*10;
      ridge.push([i*7-shift,y]);
    }
    poly([...ridge,[W,H],[0,H]],['#a74646','#753344','#452538'][k]);
  }
  for(let i=0;i<26;i++){
    let x=322+i*8-cam*.36,y=192-22*Math.sin(i*.12)-noise(i)*13;
    if(i%5===0)y-=22;
    rect(x,y,10,70,'#482438');poly([[x-2,y],[x+5,y-(i%5?7:22)],[x+12,y]],'#482438');
    rect(x+4,y+3,1,3,'#f79a52');
  }
  for(let i=Math.floor(cam*.6/10);i<(W+cam*.6)/10+2;i++)pine(i*10-cam*.6,240,16+noise(i)*35,'#312035');
  rect(0,232,W,86,'#452831');
  poly([[0,243],[W,237],[W,264],[0,273]],'#865041');
  for(let i=0;i<180;i++)rect((noise(i)*940+940-cam)%940,241+noise(i+32)*23,noise(i+6)*12+1,1,'#d486513d');
  districtScenery(cam);
}
function dragon(x,y,dir,s,t,hit){
  ctx.save();ctx.translate(x,y);ctx.scale(dir*s,s);
  const ink=hit?'#ff9166':'#180f21';
  function shape(path,color){ctx.fillStyle=color;ctx.fill(new Path2D(path))}
  function wing(angle,far){
    ctx.save();ctx.rotate(angle);
    shape('M 5 0 Q 0 -21 -15 -39 L -14 -46 L -19 -41 Q -50 -40 -72 -18 Q -56 -25 -54 -13 Q -40 -23 -36 -8 Q -25 -16 -19 -4 L -12 3 Z',ink);
    shape('M -16 -37 Q -46 -36 -65 -22 Q -54 -26 -54 -16 L -19 -36 Q -40 -22 -36 -11 L -16 -35 Q -25 -19 -20 -8 L -10 -18 Z',far?'#542037':'#a13038');
    shape('M -67 -22 Q -43 -41 -17 -40 L -4 -17 L -18 -37 Q -40 -37 -67 -22','#e56841');
    shape('M -17 -38 L -33 -15 L -25 -29 L -47 -22 Z','#661d34');
    ctx.restore();
  }
  wing(.58+Math.sin(t*4)*.18,true);
  const curl=Math.sin(t*3)*6;
  shape(`M -5 -9 C -36 -9 -36 21 -65 ${7+curl} Q -77 ${2+curl} -76 -9 Q -84 6 -66 ${11+curl} C -39 27 -29 3 -7 7 Z`,ink);
  shape('M -72 -6 L -76 -17 L -82 -4 L -77 -8 Z',ink);
  for(let i=0;i<7;i++){
    let u=-31+i*6,v=-8+Math.max(0,-u-16)*.7;
    poly([[u,v+3],[u-5,v-5],[u+5,v+1]],ink);
  }
  shape('M -26 2 Q -17 -16 3 -10 Q 14 -7 17 -19 L 11 -27 L 22 -23 L 16 -31 L 27 -25 L 32 -24 L 36 -20 L 44 -19 L 42 -15 L 30 -16 Q 21 9 0 7 L -18 4 Z',ink);
  shape('M -16 3 Q 12 10 27 -14 Q 18 10 -2 8 Z','#c45838');
  shape('M 19 -20 L 8 -25 L 21 -24 L 12 -32 L 29 -25 L 22 -24 L 27 -20 Z','#86323a');
  shape('M 26 -24 L 33 -23 L 37 -20 L 43 -19 L 36 -19 Z','#bb4735');
  shape('M 25 -13 L 42 -12 L 37 -9 L 26 -10 Z',ink);
  shape('M 33 -16 L 35 -13 L 36 -16 M 39 -16 L 40 -14 L 41 -16','#ffe6a8');
  glow(32,-20,5,'#ff5014');shape('M 29 -21 L 34 -21 L 33 -19 Z','#fff290');
  for(const u of [-13,6]){
    ctx.save();ctx.translate(u,3);
    shape('M 0 0 L -4 8 L 1 11 L 5 10 L 2 14 L -9 10 L -6 -2 Z',ink);ctx.restore();
  }
  wing(-.12+Math.sin(t*4)*.37,false);
  ctx.restore();
}
function foreground(cam){
  for(let i=Math.floor(cam/11)-2;i<(cam+W)/11+2;i++){
    const x=i*11-cam;
    pine(x,330,28+noise(i)*36,'#1a1424');
  }
  for(let i=0;i<88;i++){
    let v=(noise(i)+sceneTime*(.06+noise(i+20)*.09))%1;
    rect((noise(i+9)*810+v*95+810-cam*.6)%810,315-v*310,i%4?1:2,1+i%2,'#ffa64d99');
  }
}
