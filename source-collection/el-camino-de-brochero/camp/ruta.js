function bindTrail(){
 $('mini').onclick=$('travelStatus').onclick=()=>{if(region?.trail&&!paused&&!film)pauseGame()}
}
function trailPause(){
 const r=region
 $('roadPause').hidden=!r?.trail
 document.querySelector('#pause .tag').textContent=r?.trail?r.year:chapter===13&&phase===21?'Villa Cura Brochero · Legado':chapter<=2?'Córdoba':chapter===13?'Villa del Tránsito · 1914':'Los caminos del valle'
 if(!r?.trail)return
 let u=r.station(heroPos.z),f=r.progress(u)
 $('roadName').textContent=r.title
 $('roadProgress').textContent='Jornada '+stepNow().day+' de 3  ·  '+r.measure(u)+' del viaje'
 $('roadInfo').textContent=chapter===4?'Villa del Tránsito → Córdoba. Los hombres viajan a los ejercicios mientras el pueblo levanta su propia Casa.':'Córdoba → Villa del Tránsito. Brochero lleva al gobernador a conocer la Casa, el colegio y las dificultades de la huella.'
 const g=$('profile').getContext('2d')
 g.clearRect(0,0,840,226)
 function height(t){return 168-105*(smooth((t-.11)/.38)-.88*smooth((t-.59)/.3))+Math.sin(t*66)*4+Math.sin(t*131)*3}
 function smooth(v){v=cl(v);return v*v*(3-2*v)}
 const point=t=>[18+804*t,height(chapter===4?1-t:t)]
 g.beginPath();g.moveTo(18,182)
 for(let i=0;i<=420;i++)g.lineTo(...point(i/420))
 g.lineTo(822,182);g.closePath()
 const fill=g.createLinearGradient(0,47,0,188);fill.addColorStop(0,'#9baa7b82');fill.addColorStop(1,'#80976a15')
 g.fillStyle=fill;g.fill();g.strokeStyle='#bea886';g.lineWidth=2;g.stroke()
 g.save();g.clip();g.fillStyle='#ffce7440';g.fillRect(0,0,18+804*f,190);g.restore()
 let labels=['Córdoba','Malagueño','San Antonio','Achala','Las Ensenadas','Tránsito']
 if(chapter===4){labels[1]='La llanura';labels.reverse()}
 let points=chapter===3?[0,.145,.31,.525,.68,1]:[0,.32,.475,.69,.855,1]
 g.font='29px Georgia'
 for(let [j,p]of points.entries()){
  let [x,y]=point(p)
  g.fillStyle=p<=f?'#fdda8c':'#c7c7af';g.beginPath();g.arc(x,y,5,0,tau);g.fill()
  g.textAlign=p===0?'left':p===1?'right':'center';let level=chapter===4?5-j:j
  const ty=[149,87,37,124,37,137][level]
  g.strokeStyle='#111912a0';g.lineWidth=4;g.strokeText(labels[j],x,ty)
  g.fillText(labels[j],x,ty)
  if(Math.abs(y-ty)>35){
   g.strokeStyle='#efe7c887';g.lineWidth=1.5;g.beginPath();g.moveTo(x,ty<y?ty+7:ty-27);g.lineTo(x,y);g.stroke()
  }
 }
 let [x,y]=point(f)
 g.strokeStyle='#fac674';g.beginPath();g.moveTo(x,y-16);g.lineTo(x,y+16);g.stroke()
 g.fillStyle='#fff6ce';g.beginPath();g.arc(x,y,8,0,tau);g.fill()
 g.font='23px Arial';g.fillStyle='#d8c6a7';g.textAlign='left';g.fillText('SALIDA',18,214);g.textAlign='right';g.fillText('LLEGADA',822,214)
}
function setupTrail(a,r,d){
 a.route=r.route;a.opening=beats[chapter].open;a.step=r.route.includes(d.step)?d.step:0
 a.final=d.scene?.after==='end';a.passed=!!d.passed;a.roadChoice=d.roadChoice
 if(a.step&&!Number.isFinite(d.z)){d.z=r.zOf(r.steps[a.step-1].u);d.x=r.path(d.z)}
 if(a.final&&!Number.isFinite(d.z)){d.x=-1.71;d.z=r.zOf(r.L)}
}
function trailFilm(id,focus,t){
 if(focus==='camp'){
  const look=heroPos.clone().add(V(1,1.38,0)),eye=look.clone().add(V(5.8*Math.cos(1.25*t),1.78+t*1.8,5.6+3*Math.sin(t)))
  eye.y=Math.max(eye.y,heightAt(eye.x,eye.z)+1.6);aimCamera(eye,look);return true
 }
 return false
}
function trailShot(f,id,focus){
 if(focus==='camp'){
  const s=stepNow()
  $('film').classList.remove('dialogue')
  $('year').textContent=region.year+'   ·   JORNADA '+(s.day-1)
  $('headline').textContent=region.steps[api.step-1].title
  $('brief').textContent='Noche en las sierras   ·   '+region.measure(region.station(heroPos.z))+' del recorrido'
 }else if(id===160||id===167){
  $('brief').textContent=chapter===4?'Villa del Tránsito  →  Córdoba   ·   Junio de 1876':'Córdoba  →  Villa del Tránsito   ·   Febrero de 1883'
 }
}
function trailMarker(s){
 const r=region,u=r.station(heroPos.z),du=s.u-u,m=Math.abs(r.progress(s.u)-r.progress(u))*r.actual
 let [x,z]=r.nextPoint(u),p=V(x,heightAt(x,z)+1.65,z).project(cam)
 mark.hidden=!!api.mode||Math.abs(du)<3.4
 mark.style.left=100*cl(.5+p.x*.5,.18,.82)+'%'
 mark.style.top=100*cl(.5-p.y*.5,cam.aspect<1?.40:.31,.62)+'%'
 mark.firstChild.textContent=Math.abs(du)<28?s.title:Math.ceil(m)+' m'
}
