'use strict';
const fish = [
 ['麦穗鱼',6,12,'#92ded1','一粒银光，差点当成了雨点。'],
 ['鲫鱼',13,27,'#a1caeb','隔壁大叔挪了挪小凳，给你让出位置。'],
 ['鳊鱼',21,39,'#c7b5f9','身子翻过来，像一小面照着天的镜子。'],
 ['白条',9,18,'#b5edfa','鱼尾一甩，整排窗子都碎了。'],
 ['鲤鱼',24,51,'#ffab59','有人端着杯子，站在窗边看你遛鱼。'],
 ['青鱼',42,76,'#76b6ce','岸边的人都站了起来。谁也没出声。']
];
const limit=5;
class Evening {
 constructor(random=Math.random, office=true) {
  this.random=random;this.office=office;this.point=0;this.results=[];this.phase='home';this.t=0
 }
 enter(phase){this.t=0;this.phase=phase}
 start(){this.results=[];this.point=0;this.enter('choose')}
 cast(point){
  if(this.phase!=='choose'||![0,1].includes(point))return;
  this.point=point
  const chance=this.random()
  this.id=point*3+(chance<.4?0:chance<.77?1:2)
  const [,min,max]=fish[this.id]
  this.length=Math.round(min+(max-min)*this.random())
  this.bite=2.85+point*.65+this.random()*2.6
  this.window=point?.94:1.48
  this.pings=this.office?(point?[1.05,this.bite-.8]:[1.16]):[]
  this.nibbles=[this.bite-1.24,...(this.bite>4.5?[2.03]:[])]
  this.offset=this.random()*Math.PI*2
  this.enter('wait')
 }
 get sunk(){return this.phase==='wait'&&this.t>=this.bite}
 get tug(){return Math.sin(this.offset+this.t*(this.point?3.8:3))>.42}
 hook(){
  if(this.phase!=='wait'||this.t<.55)return
  if(!this.sunk)return this.record('early')
  this.tension=.25;this.progress=0;this.enter('reel')
 }
 record(reason){
  this.results.push({reason,id:this.id,length:this.length,point:this.point})
  this.enter('result')
 }
 next(){
  if(this.phase==='result')this.enter(this.results.length>=limit?'end':'choose')
 }
 finish(){if(!['home','end'].includes(this.phase))this.enter('end')}
 tick(dt,held){
  if(!(dt>0&&Number.isFinite(dt)))return
  this.t+=dt
  if(this.phase==='wait'&&this.t>this.bite+this.window)this.record('late')
  else if(this.phase==='reel'){
   const pull=this.tug
   this.tension=Math.max(0,this.tension+dt*(held?(pull?1.02:.44)+this.point*.13:-.84))
   this.progress=Math.max(0,this.progress+dt*(held?(pull?.24:.56)-this.point*.055:-.045))
   if(this.tension>=1)this.record('snap')
   else if(this.progress>=1)this.record('catch')
  }
 }
 get caught(){return this.results.filter(x=>x.reason==='catch')}
}
function readBook(raw){
 let book
 try{book=JSON.parse(raw)}catch{}
 return fish.map(([,lo,hi],i)=>Number.isInteger(book?.[i])&&book[i]>=lo&&book[i]<=hi?book[i]:0)
}
if(typeof module!=='undefined')module.exports={Evening,fish,readBook}
