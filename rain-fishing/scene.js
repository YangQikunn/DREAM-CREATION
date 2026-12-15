'use strict'
const $=id=>document.getElementById(id)
function icon(name){
 const shapes={
  book:'<path d="M1 2h5v1h4V2h5v11h-5v1H6v-1H1z"/><path fill="#143348" d="M7 4h2v8H7zM3 5h3v1H3zm7 0h3v1h-3z"/>',
  audio:'<path d="M1 6h3V4h2V2h2v12H6v-2H4v-2H1zm9-1h1v1h1v4h-1v1h-1zm2-3h1v1h1v2h1v6h-1v2h-1v1h-1v-2h1V4h-1z"/>',
  mute:'<path d="M1 6h3V4h2V2h2v12H6v-2H4v-2H1zM10 5h2v2h1V5h2v2h-1v2h1v2h-2V9h-1v2h-2V9h1V7h-1z"/>',
  help:'<path d="M5 1h6v1h2v5h-2v2H9v1H6V7h3V6h1V4H6v2H3V3h2zM6 12h3v3H6z"/>',
  pause:'<path d="M3 2h3v12H3zm7 0h3v12h-3z"/>',
  play:'<path d="M3 1h2v1h2v1h2v2h2v1h2v1h2v2h-2v1h-2v1H9v2H7v1H5v1H3z"/>',
  rain:'<path fill="#a9d2e8" d="M1 6h2V4h2V2h6v2h2v2h2v4H1z"/><path fill="#f2f9ee" d="M1 6h2V4h2V2h5v1H6v2H4v2H1z"/><path fill="#77dcff" d="M3 11h2v3H3zm4 1h2v3H7zm4-1h2v3h-2z"/>'
 }
 return '<svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" shape-rendering="crispEdges">'+shapes[name]+'</svg>'
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
function logo(){
 const c=$('logo').getContext('2d'), glyphs=[
 [[0,0,17,2],[7,2,3,14],[1,4,15,2],[1,6,2,11],[14,6,2,11],[12,15,2,2],[4,7,2,2],[5,8,2,2],[4,11,2,2],[5,12,2,2],[10,7,2,2],[11,8,2,2],[10,11,2,2],[11,12,2,2]],
 [[7,0,3,17],[0,3,17,2],[0,5,3,8],[14,5,3,8],[2,10,13,2]],
 [[2,0,2,16],[0,3,6,2],[0,9,3,2],[3,8,3,2],[0,15,3,2],[6,1,11,2],[8,0,2,4],[13,0,2,4],[7,4,9,1],[7,5,2,5],[14,5,2,5],[9,6,5,1],[8,8,7,2],[6,11,11,2],[10,10,3,4],[9,13,2,2],[7,14,3,2],[6,15,2,2],[12,13,2,2],[13,14,3,2],[15,15,2,2]],
 [[5,0,3,2],[4,1,10,2],[3,2,3,2],[1,3,3,2],[10,3,3,1],[9,4,3,2],[2,5,14,2],[2,7,2,7],[14,7,2,7],[4,8,10,2],[4,12,10,2],[8,6,2,7],[0,15,17,2]]
 ]
 for(const [dy,extra,col] of [[2,1,'#041e30'],[0,1,'#06273a'],[1,0,'#bc782f'],[0,0,null]])
 glyphs.forEach((g,i)=>{
  c.fillStyle=col===null?(i<2?'#fff8df':'#ffd363'):dy===1&&i<2?'#85b6ba':col
  for(const [x,y,w,h] of g)c.fillRect(1+i*19+x-extra,1+y+dy-extra,w+extra*2,h+extra*2)
 })
 c.fillStyle='#051f30';c.fillRect(80,1,3,16);c.fillRect(78,6,7,8)
 c.fillStyle='#ffe994';c.fillRect(81,2,1,14)
 c.fillStyle='#ff6340';c.fillRect(79,7,5,4);c.fillRect(80,6,3,1)
 c.fillStyle='#fff6db';c.fillRect(79,10,5,3);c.fillRect(80,13,3,1);c.fillRect(80,7,1,2)
 c.fillStyle='#82dbe2';c.fillRect(77,15,3,1);c.fillRect(83,15,3,1);c.fillRect(79,17,5,1)
}
logo()
function sprite(id,unknown=false){
 const scales=['#fcf6d2','#ebfffc','#fff3ce','#ffffff','#ffdf74','#b2dce3']
 const color=fish[id][3], light=scales[id], height=[3,5,6,3,5,4][id]
 let pixels=''
 function rect(x,y,w,h,c){pixels+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'}
 for(let x=1;x<27;x++){
  const r=x<6?6-x:Math.max(1,Math.round(height*Math.sqrt(1-((x-16)/11)**2)))
  rect(x,8-r,1,2*r,'#021827');rect(x,9-r,1,r*2-2,color)
  if(r>2&&x>7)rect(x,8+Math.floor(r/2),1,Math.ceil(r/2)-1,light)
 }
 rect(12,7-height,7,2,color);rect(14,6-height,4,1,color)
 rect(12,8,5,2,'#17374c88');rect(11,9,3,2,color);rect(21,6,3,3,'#fff6cc');rect(22,7,2,2,'#142233')
 for(let i=10;i<20;i+=3)rect(i,6,2,1,light)
 return '<svg class="pixel '+(unknown?'unknown':'')+'" aria-hidden="true" viewBox="0 0 28 16" shape-rendering="crispEdges">'+pixels+'</svg>'
}
const ctx=$('weather').getContext('2d'),drops=Array.from({length:330},()=>[Math.random(),Math.random(),Math.random()])
let W,H,w,h,left,topY
function resize(){
 W=innerWidth;H=innerHeight
 w=Math.max(W,Math.min(W*1.34,H*1672/941));h=w*941/1672
 left=(W-w)*.45;topY=(H-h)*(h>H?.6:.52)
 Object.assign($('world').style,{width:w+'px',height:h+'px',left:left+'px',top:topY+'px'})
 const d=Math.min(devicePixelRatio,2)
 $('weather').width=W*d;$('weather').height=H*d
 $('weather').style.width=W+'px';$('weather').style.height=H+'px'
 ctx.setTransform(d,0,0,d,0,0)
}
resize();addEventListener('resize',resize)
const X=u=>left+u*w,Y=v=>topY+v*h
function ring(x,y,r,a){
 ctx.strokeStyle='rgba(172,238,255,'+a+')';ctx.lineWidth=1.4;ctx.beginPath()
 ctx.ellipse(x,y,r,r*.18,0,0,Math.PI*2);ctx.stroke()
}
function draw(s,g){
 const c=ctx;c.clearRect(0,0,W,H)
 for(let i=0;i<12;i++){
  const x=.665+(i%4)*.076,y=.091+Math.floor(i/4)*.119
  c.fillStyle='rgba(255,193,80,'+(.05+.05*Math.sin(i*12+s*2))+')'
  c.fillRect(X(x),Y(y),w*.067,h*.045)
 }
 for(let i=0;i<drops.length;i++){
  const [a,b,d]=drops[i], x=a*W,y=((b+s*(.52+d*.62))%1)*H
  c.fillStyle='rgba(171,224,255,'+(.09+d*.24)+')'
  c.fillRect(x,y,1+d,d*11+3)
  if(i<60){
   const p=(a+s*(.62+d*.45))%1
   ring(X(.39+b*.61),Y(.545+d*.45),2+p*18,(1-p)*.38)
  }
 }
 const stage=g.phase,playing=['wait','reel'].includes(stage)
 const waterY=i=>Math.min(Y(i?.635:.69),H*.72)
 let x=X(g.point?.75:.527),y=waterY(g.point)
 if(stage==='reel'){
  x+=(X(.43)-x)*g.progress
  y=Math.min(y+(Y(.67)-y)*g.progress,H*(H<570?.555:.615))
  x+=Math.sin(g.t*5)*9
  c.save();c.translate(x,y);c.scale(1+.22*Math.sin(s*9),1)
  c.fillStyle='#031d2da8'
  c.beginPath();c.ellipse(0,0,21,6,0,0,2*Math.PI);c.fill()
  const tail=Math.sin(s*16)*5
  c.beginPath();c.moveTo(14,0);c.lineTo(30,tail-6);c.lineTo(30,tail+6);c.fill()
  c.restore()
 }
 if(stage==='choose'){
  for(let i=0;i<2;i++){
   let xx=X(i?.75:.527),yy=waterY(i)
   ring(xx,yy,34+Math.sin(s*3)*4,.72)
   c.fillStyle=g.point===i?'#ffd260':'#e3f3ed';c.font='bold 15px sans-serif';c.textAlign='center'
   c.shadowColor='#082136';c.shadowBlur=5;c.fillText(i?'窗灯下':'近岸',xx,yy-36);c.shadowBlur=0
  }
 }
 if(!playing&&stage!=='home'&&stage!=='choose')return
 const t=g.t,wait=stage==='wait',cast=wait?Math.min(t/.55,1):1
 const dip=wait&&g.nibbles.some(n=>t>n&&t<n+.27)?9:0
 const deep=g.sunk||stage==='reel'
 const tx=X(673/1672),ty=Y(464/941)
 x=tx+(x-tx)*cast;y=ty+(y-ty)*cast-Math.sin(cast*Math.PI)*H*.16
 const k=Math.max(.82,Math.min(1.4,W/1280))
 c.strokeStyle='#ddffffa8';c.lineWidth=1.25;c.beginPath();c.moveTo(tx,ty)
 c.quadraticCurveTo((tx+x)/2,y-(y-ty)*.33,x,y-(deep?0:15*k));c.stroke()
 if(cast===1){
  for(let j=0;j<2;j++){
   const p=(s*(deep?2:.72)+j*.5)%1
   ring(x,y,9+p*(deep?47:33),.9-p*.85)
  }
 }
 if(!deep){
  c.save();c.translate(x,y+Math.sin(s*3.5)*2+dip);c.scale(k,k)
  c.fillStyle='#082332';c.fillRect(-3,-28,6,28);c.fillRect(-7,-17,14,15)
  c.fillStyle='#ff5039';c.fillRect(-2,-27,4,7);c.fillRect(-6,-16,12,8)
  c.fillStyle='#fff8dc';c.fillRect(-2,-20,4,4);c.fillRect(-6,-8,12,5);c.fillRect(-4,-15,3,4)
  c.restore()
 }else{
  c.fillStyle='#d2faff'
  for(let j=0;j<9;j++)c.fillRect(x+Math.sin(j*9+s*3)*19,y-((j*.37+s*2)%1)*14,3,3)
 }
 $('signal').style.left=x+'px';$('signal').style.top=y-32+'px'
}
