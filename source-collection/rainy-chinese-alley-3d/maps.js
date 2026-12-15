import * as T from './vendor/three.module.js'
import {rand} from './world.js'

export async function loadMaps(){
 const loader=new T.TextureLoader()
 const [road,wall]=await Promise.all(['./aggregate.png','./patina.png'].map(async name=>{
  const t=await loader.loadAsync(name)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4
  return t
 }))
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const ctx=canvas.getContext('2d')
 ctx.lineCap='round';ctx.lineJoin='round'
 function branch(x,y,u,v,r){
  ctx.strokeStyle='white';ctx.lineWidth=r
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
 }
 function leaf(x,y,a,len,w){
  ctx.save();ctx.translate(x,y);ctx.rotate(a)
  ctx.fillStyle='rgb('+rand(125,252)+' 255 255)'
  ctx.beginPath();ctx.moveTo(0,0)
  ctx.bezierCurveTo(w*1.2,-len*.33,w*.68,-len*.72,0,-len)
  ctx.bezierCurveTo(-w*.76,-len*.6,-w,-len*.41,0,0);ctx.fill();ctx.restore()
 }
 for(let t=0;t<2;t++){
  ctx.save();ctx.translate(t*512,0)
  branch(257,486,249,151,4)
  for(let i=0;i<14;i++){
   const x=rand(77,435),y=rand(83,414),h=rand(y,474)
   branch(252,h,x,y,2.6)
   const n=t?34:7
   for(let j=0;j<n;j++){
    const f=rand(.28,1)
    leaf(252+(x-252)*f,h+(y-h)*f,rand(-1.69,1.76),rand(33,84),t?rand(2,5):rand(13,29))
   }
  }
  ctx.restore()
 }
 ctx.fillStyle='white'
 for(let j=0;j<5;j++){
  ctx.save();ctx.translate(256,768);ctx.rotate(j*2*Math.PI/5)
  ctx.beginPath();ctx.ellipse(0,-91,95,108,0,0,2*Math.PI);ctx.fill();ctx.restore()
 }
 const atlas=new T.CanvasTexture(canvas)
 return {road,wall,atlas,signs:paintedSigns()}
}

function paintedSigns(){
 const board=document.createElement('canvas')
 board.width=board.height=2048
 const c=board.getContext('2d')
 c.fillStyle='#772e1e';c.fillRect(0,0,2048,512)
 for(let i=0;i<1230;i++){
  c.fillStyle=rand()<.5?'#431f1460':'#a956313d'
  c.fillRect(rand(-1024,2048),rand(0,511),rand(16,1580),rand(.25,2.64))
 }
 c.lineWidth=6;c.strokeStyle='#d5a86c'
 c.strokeRect(28,27,1992,456)
 for(let x of [48,1920])for(let y of [46,384])c.strokeRect(x,y,79,79)
 c.textAlign='center';c.textBaseline='middle'
 c.font='bold 327px "Kaiti SC","STKaiti","Songti SC","PingFang SC",serif'
 for(let j=0;j<5;j++){
  const x=291+365*j
  c.strokeStyle='#391e13';c.lineWidth=22
  c.strokeText('大肥鱼米店'[j],x+4,273,344)
  c.fillStyle='#ffe1a2';c.fillText('大肥鱼米店'[j],x,263,344)
 }
 for(let i=0;i<7803;i++){
  c.fillStyle=rand()<.5?'#321f1873':'#b48e5c88'
  c.fillRect(rand(0,2047),rand(0,511),rand(.49,8.7),rand(.4,3.6))
 }
 c.save();c.translate(0,768)
 const paper=c.createLinearGradient(0,0,147,1280)
 paper.addColorStop(0,'#dad0af');paper.addColorStop(.73,'#eadfc3');paper.addColorStop(1,'#b29d75')
 c.fillStyle=paper;c.fillRect(0,0,1024,1280)
 c.strokeStyle='#8e5945';c.lineWidth=7;c.strokeRect(57,54,910,1160)
 c.lineWidth=2.5;c.strokeRect(71,68,882,1132)
 c.fillStyle='#894432';c.font='bold 73px "Songti SC",serif';c.fillText('告　示',512,209)
 c.fillRect(122,309,780,6)
 c.fillStyle='#423c33';c.font='bold 135px Georgia,serif'
 for(let [j,line] of ['Your','account is','on hold'].entries())c.fillText(line,512,477+j*178,816)
 c.fillStyle='#945341';c.fillRect(122,1001,780,3)
 c.save();c.translate(773,1112);c.rotate(-.15)
 c.lineWidth=5;c.strokeRect(-46,-47,92,94);c.font='bold 66px "Songti SC",serif';c.fillText('印',0,0)
 c.restore()
 for(let i=0;i<17048;i++){
  c.fillStyle=rand()<.5?'#8e6a423e':'#e9deb740'
  c.fillRect(rand(0,1024),rand(0,1279),rand(.6,6),rand(.4,3.1))
 }
 for(let a of [427,836]){
  c.fillStyle='#76503033';c.fillRect(0,a,1024,4)
  c.fillStyle='#ffefca7c';c.fillRect(0,a+5,1024,3)
 }
 c.restore()
 c.fillStyle='#14505d';c.fillRect(1024,768,1024,629)
 c.lineWidth=12;c.strokeStyle='#f4ecda';c.strokeRect(1046,793,977,581)
 c.font='bold 119px "PingFang SC",sans-serif';c.fillStyle='#f4ecda'
 c.fillText('丰 乐 里',1536,933)
 c.font='bold 312px sans-serif';c.fillText('36',1536,1184)
 const signs=new T.CanvasTexture(board)
 signs.anisotropy=8;signs.colorSpace=T.SRGBColorSpace
 return signs
}
