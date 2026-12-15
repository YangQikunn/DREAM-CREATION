'use strict'
const g=new Evening(Math.random,!location.search.includes('office=0'))
const key='rain-fishing.book.v1'
let book=readBook(),saved=true
try{book=readBook(localStorage.getItem(key))}catch{saved=false}
let held=false,modal='',time=0,previous=performance.now(),audio,on=true,focusBefore
const action=$('action'),tap=matchMedia('(pointer: coarse)').matches
const notes=['收到请回复','谁在会议室？','再改最后一版','这个今天能好吗？','大家看下群里','来碰一下进度']
function ensureAudio(){
 if(!on)return
 try{
  if(!audio){
   audio=new AudioContext()
   const noise=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate)
   const a=noise.getChannelData(0)
   for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
   const rain=audio.createBufferSource(),filter=audio.createBiquadFilter(),volume=audio.createGain()
   rain.buffer=noise;rain.loop=true;filter.frequency.value=1650;volume.gain.value=.043
   rain.connect(filter).connect(volume).connect(audio.destination);rain.start()
  }
  if(audio.state==='suspended')audio.resume()
 }catch{}
}
function tone(hz,end,len=.19,delay=0,vol=.075){
 if(!audio||!on)return
 const o=audio.createOscillator(),v=audio.createGain(),at=audio.currentTime+delay
 o.frequency.setValueAtTime(hz,at);o.frequency.exponentialRampToValueAtTime(end,at+len)
 v.gain.setValueAtTime(0,at);v.gain.linearRampToValueAtTime(vol,at+.012);v.gain.exponentialRampToValueAtTime(.0001,at+len)
 o.connect(v).connect(audio.destination);o.start(at);o.stop(at+len+.01)
}
function release(){held=false;action.classList.remove('held')}
function soundLabel(){
 $('sound').innerHTML=icon(on?'audio':'mute')
 $('sound').ariaLabel=on?'关闭声音':'开启声音'
}
$('sound').onclick=()=>{on=!on;soundLabel();if(on){ensureAudio();tone(500,680)}else audio?.suspend()}
function refresh(){
 const p=g.phase,home=p==='home',choose=p==='choose',reel=p==='reel',visible=!home&&p!=='end'
 $('info').hidden=$('title').hidden=!home
 $('hud').hidden=$('pause').hidden=!visible
 $('dock').hidden=p==='end'||p==='result'
 $('meters').hidden=!reel
 $('prev').hidden=$('after').hidden=!choose
 $('hud').innerHTML='第 <b>'+Math.min(g.results.length+(p==='result'?0:1),limit)+'</b> / '+limit+' 竿 <em></em> 钓获 <b>'+g.caught.length+'</b>'
 $('signal').hidden=$('message').hidden=true
 $('prompt').innerHTML=choose?(g.point?'窗灯下 · 鱼劲足，咬钩快':'近岸 · 水面静，适合初试'):p==='wait'?'等红漂完全沉下去，再提竿':''
 action.innerHTML=home?icon('play')+'开始钓鱼':choose?'抛竿':reel?'按住收线':'提竿'
 $('hint').innerHTML=home?(tap?'轻触开始':'按 <kbd>空格</kbd> 开始'):choose?(tap?'左右切换钓点':'← → 换钓点　<kbd>空格</kbd> 抛竿'):reel?(tap?'张力接近红区时松手':'按住 <kbd>空格</kbd> 收线，接近红区时松开'):(tap?'轻触提竿':'按 <kbd>空格</kbd> 提竿')
}
function close(){
 modal='';$('veil').hidden=true;release();previous=performance.now()
 if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true})
}
function panel(type,title,body,buttons){
 if(!modal)focusBefore=document.activeElement
 release();modal=type
 $('panel').innerHTML='<h2 id="heading">'+title+'</h2>'+body+'<div class="row"></div>'
 const row=$('panel').querySelector('.row')
 for(const [label,fn,primary] of buttons){
  const b=document.createElement('button');b.textContent=label
  if(primary)b.className='gold'
  b.onclick=()=>{close();fn?.()};row.append(b)
 }
 $('veil').hidden=false;$('panel').scrollTop=0
 ;(row.querySelector('.gold')||row.firstChild).focus({preventScroll:true})
}
function finish(){
 g.finish();refresh()
 const list=g.caught,total=g.results.length
 const lines=list.map(r=>fish[r.id][0]+' '+r.length+' cm').join('　')
 panel('end','今晚收竿','<p>共抛 '+total+' 竿　·　钓获 <strong>'+list.length+'</strong> 尾</p>'+
 (list.length?'<p>'+lines+'</p>':'')+
 '<p>'+(total===5?'楼里有人关了灯。河边，也有人合上了伞。':'把凳子一折，刚好赶上回程的车。')+'</p><small>'+(saved?'鱼谱已保存在本机':'鱼谱仅保留到关闭页面')+'</small>',
 [['回到河边',()=>{g.enter('home');g.point=0;refresh()}],['再钓一局',start,true]])
}
function result(){
 const r=g.results.at(-1),[name,,,,line]=fish[r.id],good=r.reason==='catch',last=g.results.length>=limit
 let title,body
 if(good){
  const fresh=!book[r.id],best=book[r.id]<r.length
  book[r.id]=Math.max(book[r.id],r.length)
  try{localStorage.setItem(key,JSON.stringify(book));saved=true}catch{saved=false}
  title=name+' · '+r.length+' cm'
  body=sprite(r.id)+'<p>'+line+'</p><small>'+(fresh?'新鱼种，已记入鱼谱':best?'刷新了最长纪录':'已放回河中')+'</small>'
  ;[440,554,659,880].forEach((f,i)=>tone(f,f,.42,i*.085))
 }else{
  const why={early:['提早了','只要还看得见红漂，就再等一等。'],late:['鱼溜走了','红漂完全沉下去时，马上提竿。'],snap:['线断了','张力快碰到红区时松手，回落后再按住。']}
  title=why[r.reason][0];body='<p>'+why[r.reason][1]+'</p>';tone(320,115,.42)
 }
 panel('result',title,body+'<small>已钓 '+g.results.length+' / '+limit+' 竿　·　钓获 '+g.caught.length+' 尾</small>',
 last?[['查看本局',finish,true]]:[['收竿',finish],[good?'下一竿':'再试一竿',()=>{g.next();refresh()},true]])
}
function pause(){
 if(!modal&&!['home','end'].includes(g.phase))
  panel('pause','歇一会儿','<p>雨还在下。鱼会等你。</p>',[['收竿',finish],['继续钓鱼',null,true]])
}
$('pause').onclick=pause
$('book').onclick=()=>panel('book','河畔鱼谱　'+book.filter(Boolean).length+' / 6',
 '<small>近岸</small><div class="grid">'+fish.map(([name],i)=>(i===3?'</div><small>窗灯下</small><div class="grid">':'')+'<article>'+sprite(i,!book[i])+(book[i]?name:'未发现')+'<small>'+(book[i]?book[i]+' cm':'—')+'</small></article>').join('')+'</div><small>'+(saved?'记录每种鱼的最长尺寸':'仅在本页记录')+'</small>',[['返回',null,true]])
$('help').onclick=()=>panel('help','怎么钓鱼','<div class="rules"><p><strong>1　选个钓点</strong>　用左右箭头换位置，近岸更容易。选好后抛竿。</p><p><strong>2　看漂提竿</strong>　别被楼里的消息催着走。轻点时等一等，红漂完全没入水中就提竿。</p><p><strong>3　按住收线</strong>　张力快进红区就松手，降下来再按住，直到收线条满。</p></div><small>点按钮或用空格操作。每局五竿，随时可暂停收竿。</small>',[['知道了',null,true]])
function start(){ensureAudio();tone(330,490);g.start();refresh()}
function swap(){
 if(modal||g.phase!=='choose')return
 g.point=1-g.point;tone(410,520,.09);refresh()
}
$('prev').onclick=$('after').onclick=swap
function press(){
 if(modal)return
 ensureAudio()
 switch(g.phase){
  case 'home':start();break
  case 'choose':g.cast(g.point);tone(260,750,.26);refresh();break
  case 'wait':
   g.hook()
   if(g.phase==='result'){refresh();result()}
   else if(g.phase==='reel'){tone(240,820,.23);refresh();held=true}
   break
  case 'reel':held=true;break
 }
 if(held)action.classList.add('held')
}
action.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 e.preventDefault();action.setPointerCapture(e.pointerId);press()
}
action.onclick=e=>{if(e.detail===0)press()}
for(const type of ['pointerup','pointercancel','lostpointercapture'])action.addEventListener(type,release)
$('veil').onclick=e=>{if(e.target===$('veil')&&['book','help','pause'].includes(modal))close()}
addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  if(!modal)pause()
  else if(!['end','result'].includes(modal))close()
  return
 }
 if(modal){
  if(e.key==='Tab'){
   const buttons=[...$('panel').querySelectorAll('button')]
   e.preventDefault();buttons[(buttons.indexOf(document.activeElement)+buttons.length+(e.shiftKey?-1:1))%buttons.length].focus()
  }
  if(e.code==='Space'&&e.repeat)e.preventDefault()
  return
 }
 if(e.code==='Space'){
  if(e.target.closest('nav')&&e.target.matches(':focus-visible'))return
  e.preventDefault();if(!e.repeat)press()
 }else if(e.key==='ArrowLeft'||e.key==='ArrowRight')swap()
})
addEventListener('keyup',e=>{if(e.code==='Space')release()})
addEventListener('blur',()=>{release();pause()})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){release();pause();audio?.suspend()}else if(on)audio?.resume()
})
let oldTug=false
function frame(now){
 const dt=Math.min(.08,Math.max(0,(now-previous)*.001));previous=now
 if(!modal){
  time+=dt
  const p=g.phase,t=g.t
  g.tick(dt,held)
  if(g.phase!==p){refresh();result()}
  else if(p==='wait'){
   if(t<.55&&g.t>=.55)tone(600,100,.28)
   const ping=g.pings.findIndex(n=>g.t>=n&&g.t<n+.74)
   $('message').hidden=ping<0
   if(ping>=0){
    const msg=$('message')
    msg.textContent=notes[(g.results.length+ping+g.id)%notes.length]
    msg.style.left=Math.min(W-87,X(.78))+'px';msg.style.top=Math.max(138,Y(.35))+'px'
    if(t<g.pings[ping]){tone(860,860,.14,0,.035);tone(1140,1140,.19,.1,.04)}
   }
   if(t<g.bite&&g.sunk){tone(240,630,.15);tone(350,105,.26,.13)}
   $('signal').hidden=!g.sunk;$('signal').textContent='!'
  }else if(p==='reel'){
   $('stress').style.width=g.tension*100+'%'
   $('stress').style.background=g.tension>.7?'#ff7051':'#ffd363'
   $('reel').style.width=g.progress*100+'%'
   $('prompt').textContent=g.tension>.69?'快松手，让线缓一缓':g.tug?'鱼在发力，小心张力':'鱼缓下来了，按住收线'
   if(g.tug&&!oldTug)tone(170,270,.16,0,.04)
   oldTug=g.tug
  }
  draw(time,g)
 }
 requestAnimationFrame(frame)
}
refresh();requestAnimationFrame(frame)
