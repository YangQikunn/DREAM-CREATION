// Prólogos y epílogo. Los retratos son fijos y las voces son narración contemporánea.
beats[2].end=[[107,0],[196,'city'],[197,'city'],[198,'mother'],[157,'meet'],[158,'meet'],[174,'padre'],[199,'mail'],[159,'valley']]
beats[3].open=[[200,'valley'],[201,'governor'],[202,'letter'],[203,'pass'],[null,'departureDate',3.4],[182,'depart'],[183,'padre'],[194,1]]
beats[11].open=[[204,'visits'],[205,'visits'],[206,'visits'],[207,'home'],...beats[11].open]
beats[12].open.unshift([208,'return'])
beats[12].end.push([209,'home'])
reels.wings[0][0]=210
reels.wings[0][7]=lengths[210]+.52
reels.wings.splice(3,1,
 [211,'14 de septiembre de 2013','La beatificación','Villa Cura Brochero, Córdoba',[8,6.9,24],[-1,5.9,28],[0,5,-6]],
 [null,'Ciudad del Vaticano  ·  16 de octubre de 2016','Plaza de San Pedro','',null,null,null,5.6,'plazaRoma'],
 [212,'16 de octubre de 2016','El papa Francisco','Canonización de José Gabriel del Rosario Brochero',null,null,null,lengths[212]+.86,'pontifice'],
 [213,'El tapiz central','San José Gabriel Brochero','El primer santo nacido y fallecido en la Argentina',null,null,null,lengths[213]+1.26,'tapiz'],
 [214,'Villa Cura Brochero','Los caminos del valle','En memoria de quienes levantaron y cuidaron la villa.',[-3,6,25],[5,10,34],[0,7,-6]])
const contextCards={
 196:['CÓRDOBA  ·  ANTES DEL COLEGIO','La pregunta de Catalina',''],
 197:['CÓRDOBA','Después de los ejercicios',''],
 198:['CÓRDOBA  ·  1865','Un hogar y un oficio','Catalina de María Rodríguez'],
 199:['ENTRE CÓRDOBA Y EL VALLE','Una carta',''],
 200:['TRASLASIERRA  ·  1882','El costo de cruzar',''],
 201:['CÓRDOBA  ·  1882','Un amigo en el gobierno',''],
 202:['15 DE OCTUBRE DE 1882','La invitación','De José Gabriel Brochero a Miguel Juárez Celman'],
 203:['CAMINO A TRASLASIERRA','A caballo',''],
 204:['TRASLASIERRA  ·  AÑOS DE VISITAS','De casa en casa',''],
 205:['TRASLASIERRA','El cura de todos',''],
 206:['TRASLASIERRA','La enfermedad de Brochero',''],
 207:['1908  ·  SANTA ROSA','La despedida de la parroquia',''],
 208:['1912  ·  TRASLASIERRA','El pedido de los vecinos',''],
 209:['ENERO DE 1914','En casa','Villa del Tránsito']
}
function memoryStart(id){
 if(api?.quill)api.quill.visible=id===199||id===202
 if(film.seq[film.index][1]==='departureDate'){
  $('film').classList.remove('dialogue')
  $('year').textContent='CAPÍTULO 07   ·   FEBRERO DE 1883'
  $('headline').textContent='El viaje con Juárez Celman'
  $('brief').textContent='Córdoba  →  Villa del Tránsito'
 }
 if(!contextCards[id])return
 $('film').classList.remove('dialogue')
 ;[$('year').textContent,$('headline').textContent,$('brief').textContent]=contextCards[id]
 if(id===198||id===201){
  let gov=id===201
  $('persona').hidden=false;$('gob').hidden=!gov;$('cat').hidden=gov
  $('quien').textContent=gov?'Miguel Juárez Celman':'Catalina de María Rodríguez'
  $('funcion').textContent=gov?'Gobernador de Córdoba':'Fundadora de las Esclavas del Corazón de Jesús'
  $('epoca').textContent=gov?'Presidente de la Nación de 1886 a 1890':'Córdoba, 1865  ·  Retrato posterior'
  $('film').classList.add('dialogue')
 }
 if(id===199||id===202){
  if(!api.quill)api.quill=correspondence()
  api.quill.position.set(90,12,0);api.quill.visible=true
 }
 if(id===207){heroPos.set(-2.33,0,-9.1);hero.root.rotation.y=-2.28}
}
function memoryCamera(id,t,dt){
 const shot=(from,to,look)=>take(from,to,look,t*t*(3-2*t))
 if(film.seq[film.index][1]==='departureDate')return storyCamera(167,'wide',t,dt)
 switch(id){
 case 196:return shot([-3,7,11],[3,5,9],[0,1,-4])
 case 197:return shot([-7,3.3,3.3],[-10,2.45,3.1],[-15,1.6,1])
 case 198:return shot([7,6.2,9],[-4,4.1,7],[0,1.1,-8])
 case 199:case 202:return shot([90.52,14.49,.74],[90.28,14.2,.47],[90.09,12.91,.04])
 case 200:return valleyFilm(195,t)
 case 201:return shot([-3.8,4.44,4],[3.46,3.31,3.5],[0,1.64,14.3])
 case 203:{
  let z=region.zOf(region.L*.435),x=region.path(z),y=heightAt(x,z)
  return shot([x+2,y+7,z+9],[x-2,y+4,z+3],[x,y+2,z-9])
 }
 case 204:case 205:case 206:{
  let n=api.npcs[1],r=id===204?t*t*(3-2*t):1
  heroPos.set(-10.17-3.02*r,0,1.24);hero.root.rotation.y=-1.74
  n.root.rotation.y=1.42
  if(id===204){pose(hero,time,dt,2.86*t*(1-t));return shot([-9.54,2.45,6.77],[-12.54,1.81,5.21],[-12.42-r*1.43,1.22,1.11])}
  if(id===205)return shot([-12.25,1.72,2.73],[-12.72,1.68,2.58],[-14.29,1.34,1.09])
  return shot([-14.14,1.86,3.1],[-14.4,1.75,2.66],[-13.14,1.33,1.2])
 }
 case 207:return shot([-4.77,2.76,-4.81],[-4.52,2.02,-6.04],[-3.2,1.35,-9.8])
 case 208:return shot([-3.7,4.56,13.24],[2.9,2.79,12.52],[-.5,1.21,6.34])
 case 209:return shot([4.81,2.51,-5.87],[1.7,2.12,-6.94],[2.93,1.35,-10.38])
 }
 return false
}
