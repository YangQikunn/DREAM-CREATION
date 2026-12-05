import { colors, patterns, charms, fingerNames, owner, blankNail, orders, patternGroups, charmGroups } from './catalog.js'
import { drawNail, drawHand, drawCharm, fingers, nailPath } from './art.js'
import { drawStorefront, drawOrderCard } from './scenery.js'
import { icon } from './icons.js'

const $ = id => document.getElementById(id)
let order = orders[0]
let visit=null, paperId='plain'
import { completed, mastered, available, nextOrder, revisit, visitCount, settle, papers } from './journal.js'
const requirements=()=>visit?[...order.rules,visit.rule]:order.rules
let nails, selected, history, mode, tab, color, chosenCharm, gesture, name
const app = $('app')
const dialog = $('dialog')
const sample = document.createElement('canvas').getContext('2d')
const current = () => nails[selected]
const portrait = (pose,alt) => '<div class="portrait"><img src="'+owner[pose]+'" alt="'+alt+'"></div>'
const button = (id,label,kind='soft',symbol='') => '<button class="'+kind+'" id="'+id+'">'+(symbol?icon(symbol):'')+label+'</button>'
const swatchRack = () => colors.map(c=>'<div class="rack-item"><i class="bottle" style="--polish:'+c.hex+'"><b></b></i><small>'+c.name+'</small></div>').join('')
const ruleRows = () => requirements().map(rule=>{const r=rule(nails);return '<li class="'+(r.ok?'met':'')+'"><i>'+(r.ok?'✓':'')+'</i>'+r.text+'<strong>'+r.progress+'</strong></li>'}).join('')
let toastTimer
function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2000)}
function modal(title,body,actions){
  $('dialog-content').innerHTML='<h2>'+title+'</h2>'+body+'<div class="actions">'+actions.map((a,i)=>button('modal-'+i,a[0],i?'soft':'primary')).join('')+'</div>'
  actions.forEach((a,i)=>$('modal-'+i).onclick=()=>{dialog.close();a[1]?.()})
  dialog.showModal()
}
$('brand-flower').innerHTML=icon('flower',29)
$('guide').innerHTML=icon('help',17)+'玩法指南'
$('guide').onclick=()=>modal('玩法指南','<ol class="guide-list"><li>选择「开始营业」继续下一张订单，也可以在客人明信片里选择已解锁的关卡。</li><li>轻点手上的甲面，在放大区拖刷甲油，也可以一键铺色。</li><li>在下方选择花纹或饰品。把饰品拖上甲面，再拖动即可调整位置。</li><li>每位新客人会送一款作品卡纸。满足加分心愿能拿到金色花章；交过第一单后，每天可再接一次熟客回访。</li></ol>',[['知道啦']])
function home(){
  order=nextOrder();visit=null
  const done=orders.filter(completed).length, gold=orders.filter(mastered).length
  const daily=revisit()
  app.className='home'
  app.innerHTML='<section class="hero"><div class="hero-copy"><div class="welcome-tag">'+icon('shop',17)+'街角工作室</div><div class="hero-title"><h1>雅雅美甲店</h1><i>✦</i></div><p class="script">Yaya’s Nail Atelier</p><p class="invite">推开小店的门，为客人的小心愿，<br>调出一抹专属的指尖色彩。</p><div class="hero-actions">'+button('start','开始营业','primary','shop')+button('free','自由创作','outline','brush')+'</div></div><div class="shop-picture"><canvas id="scene" width="1240" height="790" aria-hidden="true"></canvas><img class="host" src="'+owner.home+'" alt="店主雅雅挥手欢迎"><span class="owner-label">店主 · 雅雅</span></div></section>'+
  '<div class="section-title"><span>'+icon('spark',19)+'店内手记</span><i></i></div><div class="home-cards"><article class="ticket"><div class="card-title">'+icon('note',18)+'推荐订单</div><div class="order-teaser"><div class="postcard"><canvas id="mountain" width="400" height="232" aria-label="推荐订单插画"></canvas></div><div><h2>'+order.title+'</h2><p>'+order.guest+'</p></div></div><div class="perfs"></div></article><article class="supplies"><div class="card-title">'+icon('palette',18)+'店内色卡</div><div class="rack">'+swatchRack()+'</div></article></div>'
  
  app.insertAdjacentHTML('beforeend','<section class="journal"><div class="section-title"><span>'+icon('note')+'客人明信片</span><i></i></div><p class="journal-status">已收集 '+done+' / '+orders.length+' 张 · 金色花章 '+gold+' / '+orders.length+' 枚 · 进度保存在此浏览器</p><div class="post-grid">'+orders.map((o,i)=>{
    const state=mastered(o)?'金色花章':completed(o)?'已收藏 · 可重玩':available(o)?'可接单':'完成上一单后解锁'
    return '<button class="order-tile" data-gold="'+(mastered(o)?'yes':'no')+'" data-order="'+o.id+'" '+(available(o)?'':'disabled')+'><canvas width="400" height="232"></canvas><strong>'+o.title+'</strong><small>'+state+'</small></button>'
  }).join('')+'</div>'+(daily?'<div class="revisit"><div><strong>今日回访 · '+daily.order.title+'</strong><p>再为熟客做一次美甲，加上「'+daily.rule([]).text+'」。累计三个不同日期的邮戳，领取晨光邮局卡纸。</p><small>回访邮戳 '+visitCount()+' 枚</small></div>'+button('return-guest',daily.done?'今日已盖戳':'接回访单','soft')+'</div>':'')+'</section>')
  drawStorefront($('scene'));drawOrderCard($('mountain'),order.id)
  app.querySelectorAll('[data-order]').forEach((b,i)=>{drawOrderCard(b.querySelector('canvas'),orders[i].id);b.onclick=()=>{
    const entry=orders[i]
    if(!completed(entry)){begin('order',entry);return}
    modal(entry.title,'<canvas class="letter-art" id="letter-art" width="400" height="232"></canvas><blockquote>“'+entry.reply+'”</blockquote><p>来自'+entry.guest+' · '+(mastered(entry)?'已盖金色花章':'待完成的加分心愿 · '+entry.bonus(fingerNames.map(blankNail)).text)+'</p>',[['再做一次',()=>begin('order',entry)],['合上手记']])
    drawOrderCard($('letter-art'),entry.id)
  }})
  if(daily){$('return-guest').disabled=daily.done;$('return-guest').onclick=()=>begin('order',daily.order,daily)}

  $('start').onclick=()=>begin('order');$('free').onclick=()=>begin('free');window.scrollTo(0,0)
}
function begin(kind,choice=nextOrder(),returning=null){
  order=choice;visit=returning;paperId='plain'
  mode=kind;nails=fingerNames.map(blankNail);history=[];selected=1;tab='color';color=colors[0].hex;chosenCharm='star';gesture=null;name=kind==='order'?order.title:'我的指尖配色'
  if(kind==='free'){workspace();return}
  app.className='story'
  app.innerHTML='<section class="story-card"><div class="character-stage">'+portrait('welcome','雅雅拿着色卡介绍订单')+'</div><div class="story-copy"><div class="card-title">'+icon('note')+(visit?'熟客回访':order.guest)+'</div><h1>'+order.title+'</h1><blockquote>“'+order.request+'”</blockquote>'+(visit?'<p class="daily-note">今天还想要「'+visit.rule(nails).text+'」。</p>':'')+'<div class="chip-row"><span>加分心愿 · '+order.bonus(nails).text+'</span></div><p class="prize-note">首次交单可得「'+order.theme+'」作品卡纸。</p><div class="actions">'+button('accept','接单制作','primary','brush')+button('back','返回小店')+'</div></div></section>'
  $('accept').onclick=workspace;$('back').onclick=home;window.scrollTo(0,0)
}
function workspace(){
  app.className='workspace'
  app.innerHTML='<div class="workspace-heading"><div><div class="card-title">'+icon('brush',16)+'美甲工作台</div><h1>'+(mode==='order'?order.title:'自由创作')+'</h1></div>'+button('leave','返回小店','plain','shop')+'</div>'+
  '<section class="desk"><aside class="order-side"><div class="card-title">'+icon(mode==='order'?'note':'palette',17)+(mode==='order'?'客人要求':'创作手记')+'</div><div id="rules"></div>'+portrait('work','工作台旁的店主雅雅')+'</aside><div class="hand-area"><span class="area-label">整手预览</span><canvas id="hand" width="750" height="780" aria-label="整手预览，点选甲面"></canvas></div><div class="detail"><span class="area-label" id="zoom-label"></span><canvas id="zoom" width="420" height="460" aria-label="放大甲面，拖动刷色或调整饰品"></canvas><small id="hint"></small></div></section>'+
  '<div class="finger-row" aria-label="选择手指">'+fingerNames.map((f,i)=>'<button data-finger="'+i+'">'+f+'</button>').join('')+'</div><section class="tools"><div class="tool-head"><div class="tabs">'+['底色','花纹','饰品'].map((s,i)=>'<button data-tab="'+['color','pattern','charm'][i]+'">'+s+'</button>').join('')+'</div>'+button('undo','撤销','plain','undo')+'</div><div class="tool-body" id="tool-body"></div><div class="tool-foot"><div>'+button('copy','复制底色','small')+button('clear','清空当前指','small')+'</div>'+button('deliver',mode==='order'?'交单':'拍照','primary',mode==='order'?'check':'camera')+'</div></section>'
  $('leave').onclick=()=>modal('返回小店？','<p>当前工作台上的作品将结束。</p>',[['继续制作'],['返回小店',home]])
  $('undo').onclick=()=>{if(history.length){nails=history.pop();refresh();toast('已撤销上一步')}}
  $('clear').onclick=()=>{if(JSON.stringify(current())!==JSON.stringify(blankNail())){remember();nails[selected]=blankNail();refresh()}}
  $('copy').onclick=copyDialog;$('deliver').onclick=deliver
  app.querySelectorAll('[data-finger]').forEach(b=>b.onclick=()=>selectFinger(+b.dataset.finger))
  app.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;toolBody();refresh()})
  for(const id of ['hand','zoom']){const el=$(id);el.onpointerdown=startCanvas;wireMove(el)}
  toolBody();refresh();window.scrollTo(0,0)
}
function remember(){if(history.length>=80)history.shift();history.push(structuredClone(nails))}
function selectFinger(i){selected=i;refresh()}
function toolBody(){
  const body=$('tool-body')
  if(tab==='color'){
    body.innerHTML='<div class="choices">'+colors.map(c=>'<button class="paint-choice" data-color="'+c.hex+'"><i style="--polish:'+c.hex+'"></i>'+c.name+'</button>').join('')+'</div>'+button('fill','一键铺色','fill','bottle')
    body.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>{color=b.dataset.color;refresh()})
    $('fill').onclick=()=>{const n=current();if(n.base!==color||n.strokes.length){remember();n.base=n.finished=color;n.strokes=[];refresh()}}
  }else if(tab==='pattern'){
    body.innerHTML='<div class="choices">'+Object.entries(patternGroups).map(([group,keys])=>'<div class="material-group"><small>'+group+'</small>'+keys.map(k=>'<button data-pattern="'+k+'"><canvas width="40" height="50"></canvas>'+patterns[k]+'</button>').join('')+'</div>').join('')+'<button data-pattern="">无花纹</button></div>'
    body.querySelectorAll('[data-pattern] canvas').forEach(c=>{const ctx=c.getContext('2d');ctx.translate(20,25);ctx.scale(.31,.31);drawNail(ctx,{...blankNail(),base:colors[3].hex,pattern:c.parentElement.dataset.pattern})})
    body.querySelectorAll('[data-pattern]').forEach(b=>b.onclick=()=>{const p=b.dataset.pattern||null;if(current().pattern!==p){remember();current().pattern=p;refresh()}})
  }else{
    body.innerHTML='<div class="choices">'+Object.entries(charmGroups).map(([group,keys])=>'<div class="material-group"><small>'+group+'</small>'+keys.map(k=>'<button class="charm" data-charm="'+k+'"><canvas width="60" height="60"></canvas>'+charms[k]+'</button>').join('')+'</div>').join('')+'</div>'
    body.querySelectorAll('[data-charm]').forEach(b=>{
      const ctx=b.querySelector('canvas').getContext('2d');ctx.translate(30,30);ctx.scale(1.5,1.5);drawCharm(ctx,b.dataset.charm,0,0)
      b.onpointerdown=e=>{if(gesture||e.button!==0)return;chosenCharm=b.dataset.charm;gesture={kind:'tray',id:e.pointerId,startX:e.clientX,startY:e.clientY};b.setPointerCapture(e.pointerId);refresh()}
      b.onclick=e=>{if(!e.detail){chosenCharm=b.dataset.charm;refresh()}};wireMove(b)
    })
  }
}
function active(selector,test){app.querySelectorAll(selector).forEach(b=>{const on=test(b);b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))})}
function refresh(){
  active('[data-finger]',b=>+b.dataset.finger===selected);active('[data-tab]',b=>b.dataset.tab===tab)
  active('[data-color]',b=>b.dataset.color===color);active('[data-pattern]',b=>(b.dataset.pattern||null)===current().pattern);active('[data-charm]',b=>b.dataset.charm===chosenCharm)
  $('undo').disabled=!history.length;$('copy').disabled=!current().finished
  $('zoom-label').textContent=fingerNames[selected]+' · 放大区'
  $('hint').textContent={color:'沿甲面拖动刷色',pattern:'轻点花纹即可试贴',charm:'拖入饰品，或点甲面放置'}[tab]
  $('rules').innerHTML=mode==='order'?'<ul class="rules">'+ruleRows()+'</ul><p class="bonus '+(order.bonus(nails).ok?'met':'')+'">'+(order.bonus(nails).ok?'✓ ':'✧ ')+'加分心愿 · '+order.bonus(nails).text+'</p>':'<p>为五指自由配色，完成后拍下你的作品。</p>'
  render()
}
function render(){
  const hand=$('hand').getContext('2d');hand.resetTransform();hand.clearRect(0,0,750,780);hand.scale(1.5,1.5);drawHand(hand,nails,selected)
  const z=$('zoom').getContext('2d');z.resetTransform();z.clearRect(0,0,420,460);z.translate(210,230);z.scale(2.35,2.35);drawNail(z,current())
}
function coords(el,e,w,h){const r=el.getBoundingClientRect();return {x:(e.clientX-r.left)*w/r.width,y:(e.clientY-r.top)*h/r.height}}
function local(el,e,i){
  if(el.id==='zoom'){const p=coords(el,e,420,460);return {x:(p.x-210)/2.35,y:(p.y-230)/2.35}}
  const p=coords(el,e,500,520),f=fingers[i],dx=p.x-f.x,dy=p.y-f.y,a=f.angle
  return {x:(dx*Math.cos(a)+dy*Math.sin(a))*100/f.w,y:(-dx*Math.sin(a)+dy*Math.cos(a))*150/f.h}
}
function inNail(p){return sample.isPointInPath(nailPath,p.x,p.y)}
function hitFinger(e){
  let hit=-1,best=Infinity
  fingers.forEach((_,i)=>{const p=local($('hand'),e,i),d=(p.x/75)**2+(p.y/100)**2;if(d<1 && d<best){best=d;hit=i}})
  return hit
}
function startCanvas(e){
  if(gesture||e.button!==0)return
  const el=e.currentTarget, isHand=el.id==='hand'
  if(isHand){const i=hitFinger(e);if(i<0)return;selectFinger(i);return}
  const p=local(el,e,selected);if(!inNail(p))return
  if(tab==='pattern')return
  e.preventDefault();el.setPointerCapture(e.pointerId)
  if(tab==='charm'){
    const items=current().charms,idx=items.findLastIndex(c=>Math.hypot(c.x-p.x,c.y-p.y)<18)
    if(idx<0){placeCharm(p);gesture={kind:'move',idx:items.length-1,id:e.pointerId,saved:true,offset:{x:0,y:0}}}
    else gesture={kind:'move',idx,id:e.pointerId,saved:false,offset:{x:items[idx].x-p.x,y:items[idx].y-p.y}}
  }else{
    remember();current().strokes.push({color,points:[p]});gesture={kind:'brush',id:e.pointerId};render()
  }
}
function safePoint(p){
  // Keep the entire jewel on the nail by bringing its centre inward near curved tips.
  let x=p.x,y=p.y
  for(let i=0;i<64;i++){
    if([[19,0],[-19,0],[0,19],[0,-19],[14,14],[-14,14],[14,-14],[-14,-14]].every(([dx,dy])=>inNail({x:x+dx,y:y+dy})))break
    x*=.93;y*=.93
  }
  return {x,y}
}
function placeCharm(p){remember();current().charms.push({kind:chosenCharm,...safePoint(p)});refresh()}
function wireMove(el){
  el.onpointermove=e=>{
    if(!gesture||e.pointerId!==gesture.id)return
    if(gesture.kind==='tray'){
      if(Math.hypot(e.clientX-gesture.startX,e.clientY-gesture.startY)>5){
        let ghost=$('drag-jewel');if(!ghost){ghost=document.createElement('div');ghost.id='drag-jewel';ghost.textContent=charms[chosenCharm];document.body.append(ghost)}
        ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px'
      }return
    }
    const p=local(el,e,selected)
    if(gesture.kind==='brush'){
      const stroke=current().strokes.at(-1),prev=stroke.points.at(-1)
      if(Math.hypot(p.x-prev.x,p.y-prev.y)>1){stroke.points.push(p);render()}
    }else{
      const c=current().charms[gesture.idx],dest=safePoint({x:p.x+gesture.offset.x,y:p.y+gesture.offset.y})
      if(Math.hypot(dest.x-c.x,dest.y-c.y)<.4)return
      if(!gesture.saved){remember();gesture.saved=true}
      Object.assign(c,dest);render()
    }
  }
  function end(e,cancel){
    if(!gesture||e.pointerId!==gesture.id)return
    if(gesture.kind==='tray'&&!cancel){
      const target=document.elementFromPoint(e.clientX,e.clientY)
      if(target===$('hand')){const i=hitFinger(e);if(i>=0){selected=i;placeCharm(local(target,e,i))}}
      if(target===$('zoom')){const p=local(target,e,selected);if(inNail(p))placeCharm(p)}
    }
    if(gesture.kind==='brush')settleColor()
    $('drag-jewel')?.remove();gesture=null;refresh()
  }
  el.onpointerup=e=>end(e,false);el.onpointercancel=e=>end(e,true);el.onlostpointercapture=e=>end(e,true)
}
// Sample the actual clipped brush layer before recognizing a finished base.
function settleColor(){
  const c=document.createElement('canvas');c.width=112;c.height=164
  const ctx=c.getContext('2d',{willReadFrequently:true}),n=current();ctx.translate(56,82);ctx.clip(nailPath)
  if(n.base){ctx.fillStyle=n.base;ctx.fillRect(-56,-82,112,164)}
  ctx.lineWidth=28;ctx.lineCap='round';ctx.lineJoin='round'
  for(const stroke of n.strokes){
    const [p,...rest]=stroke.points;ctx.strokeStyle=ctx.fillStyle=stroke.color;ctx.beginPath();ctx.arc(p.x,p.y,14,0,Math.PI*2);ctx.fill()
    ctx.beginPath();ctx.moveTo(p.x,p.y);for(const q of rest)ctx.lineTo(q.x,q.y);ctx.stroke()
  }
  const data=ctx.getImageData(0,0,112,164).data, counts=new Map();let total=0
  for(let y=2;y<164;y+=3)for(let x=2;x<112;x+=3){
    if(!inNail({x:x-56,y:y-82}))continue
    total++;const k=4*(y*112+x);if(data[k+3]<235)continue
    const rgb=(data[k]<<16)|(data[k+1]<<8)|data[k+2];counts.set(rgb,(counts.get(rgb)||0)+1)
  }
  n.finished=colors.find(c=>(counts.get(parseInt(c.hex.slice(1),16))||0)>=total*.9)?.hex||null
  if(n.finished===color){n.base=color;n.strokes=[]}
}
function copyDialog(){
  const src=current().finished;if(!src)return
  modal('复制底色到哪一指？','<p>将'+colors.find(c=>c.hex===src).name+'铺到选中的手指。</p>',[...fingerNames.flatMap((f,i)=>i===selected?[]:[[f,()=>{remember();Object.assign(nails[i],{base:src,finished:src,strokes:[]});refresh();toast('已复制到'+f)}]]),['取消']])
}
function deliver(){
  if(mode==='order'){const missing=requirements().map(rule=>rule(nails)).filter(r=>!r.ok);if(missing.length){modal('这张订单还差一点','<ul class="guide-list">'+missing.map(r=>'<li>'+r.missing+'</li>').join('')+'</ul>',[['继续修改']]);return}}
  const notes=mode==='order'?settle(order,nails,visit):[]
  if(mode==='order')paperId=order.id
  const choices=papers()
  app.className='result'
  app.innerHTML='<section class="result-card"><div class="print-frame"><canvas id="photo" width="900" height="1200" aria-label="作品卡预览"></canvas></div><div class="checkout"><div class="result-top">'+portrait('done','雅雅展示完成的美甲作品')+'<div><div class="card-title">'+icon('spark',17)+(mode==='order'?'交单成功':'作品已就绪')+'</div><h1>'+(mode==='order'?'客人收到了！':'拍张作品照')+'</h1></div></div>'+(mode==='order'?'<blockquote>“'+order.reply+'”</blockquote><div class="receipt">'+notes.map(line=>'<p>'+line+'</p>').join('')+'</div>':'')+'<label for="paper">作品卡纸</label><select id="paper">'+choices.map(p=>'<option value="'+p.id+'">'+p.theme+'</option>').join('')+'</select><label for="name">作品名</label><input id="name" maxlength="32" autocomplete="off"><div class="actions">'+button('download','下载作品卡','primary','camera')+button('edit','回到工作台')+'</div>'+(mode==='order'&&!completed(nextOrder())?button('next','下一单 · '+nextOrder().title,'soft'):'')+button('finish','返回小店','plain')+'</div></section>'
  $('paper').value=paperId;$('paper').onchange=()=>{paperId=$('paper').value;drawPhoto()}
  if($('next'))$('next').onclick=()=>begin('order')
  $('name').value=name;$('name').oninput=()=>{name=$('name').value;drawPhoto()}
  $('edit').onclick=workspace;$('finish').onclick=home;$('download').onclick=downloadPhoto
  drawPhoto();window.scrollTo(0,0)
}
function drawPhoto(){
  const ctx=$('photo').getContext('2d');const grad=ctx.createLinearGradient(0,0,900,1200);const sheet=papers().find(p=>p.id===paperId)||papers()[0];grad.addColorStop(0,sheet.paper[0]);grad.addColorStop(1,sheet.paper[1])
  ctx.fillStyle=grad;ctx.fillRect(0,0,900,1200);ctx.strokeStyle='#fff9ec';ctx.lineWidth=4;ctx.strokeRect(30,30,840,1140)
  if(orders.some(o=>o.id===paperId)){
    const illustration=document.createElement('canvas');illustration.width=400;illustration.height=232;drawOrderCard(illustration,paperId)
    ctx.save();ctx.translate(715,114);ctx.rotate(.07);ctx.fillStyle='#fff9ed';ctx.fillRect(-95,-58,190,116);ctx.drawImage(illustration,-89,-52,178,104);ctx.restore()
  }
  ctx.fillStyle='#fff9ea';for(const [x,y,s] of [[150,245,18],[737,305,13],[780,730,24],[140,825,13],[675,140,10]]){ctx.beginPath();ctx.moveTo(x,y-s);ctx.quadraticCurveTo(x+2,y-2,x+s,y);ctx.quadraticCurveTo(x+2,y+2,x,y+s);ctx.quadraticCurveTo(x-2,y+2,x-s,y);ctx.quadraticCurveTo(x-2,y-2,x,y-s);ctx.fill()}
  ctx.save();ctx.translate(85,146);ctx.scale(1.46,1.46);drawHand(ctx,nails);ctx.restore()
  ctx.fillStyle='#504458';ctx.textAlign='center';ctx.font='bold 48px "Microsoft YaHei",sans-serif';ctx.fillText(name.trim()||'未命名作品',450,1020,740)
  ctx.font='italic 27px Georgia,serif';ctx.fillText('Yaya’s Nail Atelier',450,1085)
}
function downloadPhoto(){
  $('photo').toBlob(blob=>{if(!blob){toast('生成失败，请再试一次');return}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(name.trim()||'未命名作品').replace(/[<>:"/\\|?*]/g,'_')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);toast('作品卡已生成')},'image/png')
}
home()

