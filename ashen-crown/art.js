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
function landscape(cam,t){
  let sky=ctx.createLinearGradient(0,0,0,265);sky.addColorStop(0,'#283d43');sky.addColorStop(.43,'#848077');sky.addColorStop(.78,'#e4a879');sky.addColorStop(1,'#ebc48b');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  for(let i=0;i<60;i++)rect(noise(i)*W,noise(i+32)*90,1,1,'#dad0ac');
  let moon=477-cam*.035;ctx.fillStyle='#f9d99e';ctx.beginPath();ctx.arc(moon,64,34,0,Math.PI*2);ctx.fill();
  for(let i=0;i<75;i++){let x=((noise(i+44)*900-cam*.06+t*.7)%900+900)%900-105;let y=24+noise(i+60)*102;rect(x,y,9+noise(i)*73,1+Math.floor(noise(i+80)*3),'#b1a2928a')}
  for(let k=0;k<3;k++){
    let span=37-k*6,par=.09+k*.13,base=163+k*30,amp=47-k*7;
    let points=[[-span,318]];
    for(let i=Math.floor(cam*par/span)-1;i<=Math.ceil((cam*par+W)/span)+1;i++)points.push([i*span-cam*par,base-Math.sin(i*.59+k)*amp*.45-noise(i+k*99)*amp]);
    points.push([W+span,318]);poly(points,['#7c7975','#606e68','#445f57'][k]);
    if(!k)for(let i=2;i<points.length-2;i++){let [x,y]=points[i];if(y<points[i-1][1]&&y<points[i+1][1])poly([[x,y],[x+15,y+(points[i+1][1]-y)*.4],[x+6,y+5],[x+2,y+7],[x-4,y+4]],'#b9ada0')}
  }
  for(let i=Math.floor(cam*.55/9)-4;i<(W+cam*.55)/9+4;i++){let y=229+Math.sin(i*.2)*7;pine(i*9-cam*.55,y,14+noise(i+29)*25,'#354f45')}
  rect(0,224,W,94,'#657154');for(let i=0;i<110;i++)rect((noise(i)*1000-cam*.6%1000+1000)%1000,226+noise(i+40)*18,2+noise(i+5)*18,1,'#89906a');
  poly([[0,244],[W,236],[W,255],[0,271]],'#a18e6a');rect(0,268,W,50,'#434937');districtScenery(cam);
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
function dragon(x,y,dir,s,t,hit){
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(dir*s,s);
  let flap=Math.sin(t*5.8),tip=-33+flap*12;
  // Far wing, then tail, body and the nearer articulated wing.
  poly([[-6,-2],[6,-20],[20,tip-4],[31,tip-8],[25,-17],[28,-10],[18,-13],[11,1]],'#624748');
  poly([[-4,-2],[-22,1],[-33,6],[-46,5],[-59,-1],[-68,-12],[-60,-6],[-48,0],[-36,1],[-24,-5],[-9,-9]],'#422e35');
  poly([[-62,-5],[-49,1],[-35,3],[-23,-3],[-12,-5],[-23,1],[-35,5],[-48,4]],'#a86352');
  poly([[-27,-3],[-20,-9],[-14,-7],[-9,-14],[-2,-10],[5,-16],[9,-10],[14,-14],[16,-7]],'#d29a6f');
  poly([[-25,-4],[-17,-10],[-4,-12],[9,-10],[18,-13],[23,-21],[31,-22],[30,-15],[21,0],[10,6],[-4,8],[-19,3]],hit?'#dbac92':'#623943');
  poly([[-18,2],[-2,4],[9,1],[19,-5],[26,-16],[29,-16],[24,-4],[17,4],[4,9],[-9,7]],'#c18261');
  poly([[-8,3],[-11,12],[-5,15],[-2,13],[-7,12],[-2,5],[7,4],[9,12],[15,13],[16,10],[12,10],[13,2]],'#44313a');
  poly([[-4,0],[-13,-13],[-28,tip+2],[-43,tip-10],[-31,tip+13],[-29,-7],[-22,-11],[-15,-5],[-11,-7]],'#432f39');
  poly([[-6,-3],[-17,-17],[-38,tip-6],[-29,tip+10],[-28,-10],[-22,-14],[-15,-7],[-11,-9]],'#a25251');
  line(-38,tip-7,-18,-20,'#dd8a6c',1.8);line(-18,-20,-6,-3,'#be7764',2);line(-18,-20,-28,-10,'#743d46');line(-18,-20,-15,-7,'#743d46');
  poly([[20,-16],[21,-25],[14,-32],[26,-28],[32,-26],[37,-22],[43,-21],[41,-16],[32,-16],[27,-12]],'#633c42');
  poly([[22,-24],[13,-34],[23,-29],[28,-24]],'#e1b389');poly([[28,-26],[23,-34],[32,-26]],'#c99c75');
  poly([[29,-23],[37,-23],[41,-20],[34,-19]],'#b77963');rect(32,-22,3,1.8,'#ffe6a3');rect(40,-20,2,1,'#382d31');
  poly([[31,-16],[41,-17],[38,-13],[32,-13]],'#a26f5c');rect(36,-17,1.5,2,'#f7d9a4');ctx.restore()
}
function foreground(cam){
  for(let i=Math.floor(cam/17)-1;i<(cam+W)/17+1;i++){let x=i*17-cam;rect(x,275+noise(i)*30,7+noise(i+4)*14,2,'#586048');for(let j=0;j<3;j++)line(x+j*2,277+noise(i)*26,x+j*2-1,272+noise(i)*26,'#73765a')}
  for(let i=Math.floor(cam/110)-1;i<(cam+W)/110+1;i++)pine(i*110-cam+noise(i)*22,329,21+noise(i+11)*18,'#2c382f')
}
