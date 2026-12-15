// Retratos documentales fijos. Los diálogos son escenas escritas para el juego.
function storyStart(f,id,focus){
 const portrait=$('persona')
 portrait.hidden=true
 if(id==null)return
 const governor=[182,184,186,188,190,195].includes(id)
 const mother=[158,164,166,172,173].includes(id)
 if(mother||governor){
  $('cat').hidden=!mother;$('gob').hidden=mother
  $('funcion').textContent=governor?'Gobernador de Córdoba':id===158?'Córdoba  ·  1867–1868':id===164?'Entre cartas':'Esclavas del Corazón de Jesús'
  $('quien').textContent=governor?'Miguel Juárez Celman':id===158?'Catalina de María Rodríguez':'Madre Catalina de María'
  $('epoca').textContent=id===158?'Retrato posterior · Diálogo recreado':governor?'1883  ·  Diálogo recreado':id===164?'Córdoba y el Tránsito  ·  Recreación':id===166?'Córdoba, 1880  ·  Recreación':'Villa del Tránsito, 1887  ·  Recreación'
  portrait.hidden=false
 }
 const labels={
  157:['CÓRDOBA  ·  EN TIEMPOS DEL CÓLERA','Un encuentro','Catalina de María Rodríguez y José Gabriel Brochero'],
  159:['1869  ·  SAN ALBERTO','Al otro lado de las sierras',''],
  160:['CAPÍTULO 03   ·   JUNIO DE 1876','Juntos a los ejercicios','Villa del Tránsito  →  Córdoba'],
  162:['CAPÍTULO 04   ·   OBRA INICIADA EN 1875','Una casa en el valle','Villa del Tránsito   ·   1876–1877'],
  138:['15 DE AGOSTO DE 1877','La Casa abre sus puertas','Villa del Tránsito'],
  163:['VILLA DEL TRÁNSITO  ·  CÓRDOBA','Una escuela junto a la Casa',''],
  165:['CAPÍTULO 05   ·   1880','Las hermanas y el colegio','Villa del Tránsito'],
  167:['CAPÍTULO 07   ·   FEBRERO DE 1883','El viaje con Juárez Celman','Córdoba  →  Villa del Tránsito'],
  169:['CÓRDOBA  ·  1883','Un camino de herradura','La comisión estudiará por dónde trazarlo.'],
  170:['TRASLASIERRA   ·   CON EL PASO DEL TIEMPO','El valle recibe a sus visitantes',''],
  171:['JUNIO DE 1887  ·  VILLA DEL TRÁNSITO','La visita de Madre Catalina','En carruaje por Soto y Panaholma'],
  187:['TRASLASIERRA   ·   1883','El futuro del valle','Conversación recreada para el juego']
 }
 if(labels[id]){
  $('film').classList.remove('dialogue')
  ;[$('year').textContent,$('headline').textContent,$('brief').textContent]=labels[id]
 }
 if(chapter===2&&[157,158,174,159].includes(id))for(let o of api.npcs)o.root.visible=false
 if(id===171&&!api.welcome){
  api.welcome=[]
  for(let x of [9.46,11.94])api.welcome.push(sister(api.npc(2,x,-11.84,(10.6-x)*.43,0x252330)))
  for(let j=0;j<6;j++){
   let girl=api.npc(2,9.96+j%3*.714+(j>=3?.29:0),-13.13-(j>=3?1.2:0),.19*Math.cos(j),[0x87a298,0xc0916c,0xe9caa2][j%3])
   girl.root.scale.setScalar(.67+.035*Math.sin(j))
   api.welcome.push(girl)
  }
 }
 if(id===171||id===192||id===172||id===173){
  heroPos.set(9.05,.045,-9.77);hero.root.rotation.y=.89
 }
 if(id===164&&!api.mail)api.mail=correspondence()
 if(id===174||id===158){heroPos.set(0,0,2.01);hero.root.rotation.y=.46}
 if(id===181){heroPos.set(-8.38,0,-7.56);hero.root.rotation.y=.37}
 if(id===183)hero.root.rotation.y=1.94
 if(id===176||id===127)hero.root.rotation.y=-2.44
}
function sister(actor){
 const dark=0x24202b,linen=0xfff0d6
 let neck=actor.neck
 oval(neck,linen,0,.014,-.004,.147,.041,.13)
 oval(neck,linen,0,.181,-.034,.135,.12,.166)
 oval(neck,dark,0,.182,-.064,.15,.133,.182)
 for(let s of [-1,1]){
  oval(neck,linen,s*.113,.091,.021,.024,.127,.069)
  oval(neck,dark,s*.136,.054,-.041,.034,.184,.104)
 }
 surface(neck,dark,[[-.38,.232,.092,0,-.194],[-.1,.204,.108,0,-.158],[.104,.165,.141,0,-.115],[.205,.144,.129,0,-.101],[.274,.111,.11,0,-.077]],26,.048)
 actor.robe.material=mat(dark)
 let cross=group(actor.body,0,.337,.153)
 box(cross,0xd6ac68,0,0,0,.019,.125,.012);box(cross,0xd6ac68,0,.022,0,.081,.018,.012)
 for(let q of [-1,1])segment(cross,0xad905c,V(0,.05,0),V(.092*q,.206,-.044),.005)
 return actor
}
function correspondence(){
 const p=group(chapterGroup,-10.18,0,-12.3)
 box(p,0x774127,0,.81,0,2.32,.12,1.46)
 for(let s of [-1,1])for(let r of [-1,1])box(p,timber,s*.93,.41,r*.52,.09,.82,.09)
 for(let i=0;i<4;i++){
  let letter=group(p,i===3?-.29:.24,.883+i*.009,i===3?.13:-.06)
  letter.rotation.y=i===3?.27:-.23+.047*i
  box(letter,i===3?0xffe6ab:0xead0a0,0,0,0,.61,.007,.75)
  for(let j=0;j<10;j++){
   let count=j===0?8:j===9?11:18+Math.floor(Math.sin(j*1.71)*3)
   for(let k=0;k<count;k++){
    let pen=.008+.008*Math.cos(k*1.91+j*.6)
    let a=box(letter,0x9d7151,-.221+k*.021,.0045,-.28+j*.046+.003*Math.cos(k*1.13),.022,.001,pen)
    a.rotation.y=.33*Math.cos(k*.65+j*1.7)
   }
  }
  cone(letter,0x962c23,.162,.014,.254,.047,.051,.018,14)
 }
 let ink=group(p,.82,.874,-.32)
 cone(ink,0x372426,0,.06,0,.061,.074,.118)
 cone(ink,0x9e773c,0,.131,0,.05,.05,.036)
 segment(ink,0xf9e2b1,V(0,.114,0),V(.19,.68,-.08),.009,.003)
 for(let i=0;i<20;i++){let h=.26+i*.02
  segment(ink,0xf3dfb0,V((h-.12)*.31,h,-h*.13),V((h-.12)*.31+.078*Math.sin(i*.157),h+.05,-h*.13),.014,.001)}
 return bake(p)
}
function storyCamera(id,focus,t,dt){
 if(id==null)return false
 const shot=(from,to,look)=>take(from,to,look,t*t*(3-2*t))
 if(focus==='valley')return valleyFilm(id,t)
 if(focus==='padre'){
  const mounted=region.trail&&api.step>0&&!api.final
  return portraitShot(hero,hero.root.rotation.y+(id===183?-.45:mounted?.46:.21),t,mounted?3.75:2.52,mounted?1.77:1.26)
 }
 switch(id){
 case 157:case 158:return shot([3.2,3.33,8.8],[1.35,2.1,6.1],[0,1.35,2.01])
 case 160:return shot([3.4,5.7,19.9],[1.41,3.24,17.7],[0,1.16,8.34])
 case 175:case 177:case 179:return portraitShot(api.npcs[0],api.npcs[0].root.rotation.y+.26,t,2.49,1.32)
 case 180:{
  let z=heroPos.z,y=heroPos.y
  return shot([1,y+3.31,z+5.3],[1,y+5.41,z+3.35],[0,y+5.21,z-20])
 }
 case 163:return shot([-13.2,6.2,-4],[-11.78,4,-4.9],[-10.45,2.1,-13])
 case 164:return shot([-9.63,2.41,-10.8],[-10.08,2.21,-11.34],[-9.97,.897,-12.31])
 case 165:return shot([7.5,5.5,-3.1],[10.28,3.52,-5.12],[10.62,1.4,-11.4])
 case 166:return shot([11.5,2.4,-6.3],[10.56,1.8,-7.41],[9.06,1.21,-11.18])
 case 167:return shot([1.14,5.84,1.6],[.43,3.64,4.47],[0,2.15,16.3])
 case 182:return shot([.41,3.63,4.55],[-1.75,2.61,5.14],[0,1.51,10.74])
 case 194:return portraitShot(api.npcs[1],api.npcs[1].root.rotation.y-.27,t,3.55,1.79)
 case 184:case 186:{
  const {x,y,z}=heroPos
  return shot([x+4.52,y+4.9,z+5],[x+2.29,y+4.1,z+4.75],[x,y+1.43,z-2.2])
 }
 case 191:case 169:{
  let z=heroPos.z,y=heroPos.y
  return id===191?shot([-6.6,y+5.56,z+8],[4.2,y+6.25,z+8.6],[0,y+2.61,z-10]):shot([3.6,y+9.3,z+21],[-3.25,y+10.24,z+23],[0,y+1.4,z-11])
 }
 case 193:return shot([3.2,4.2,1.4],[5.44,2.97,.28],[8.36,1.25,-2.85])
 case 171:return shot([11.9,3.3,-5.19],[10.83,2.56,-7.65],[10.66,1.12,-12.62])
 case 192:return shot([10.94,1.82,-7.63],[10.68,1.59,-7.97],[9.05,1.27,-9.77])
 case 172:return shot([10.98,2.1,-8.25],[10.41,1.79,-8.74],[10.61,1.21,-12.64])
 case 173:return shot([10.61,1.93,-9.4],[10.78,1.52,-10.18],[10.65,1.07,-13.62])
 }
 return false
}

// Vista compuesta de Traslasierra. Cada plano conserva el cauce y la ubicación de la villa.
function miniature(){
 let land=group(chapterGroup,480,0,0),seed=2457
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647),{sin,cos,abs}=Math
 const river=z=>-3.2+sin(z*.135)*6.6+cos(z*.237)*2.44+z*.095
 box(land,0x989851,0,-.7,-28,200,1.38,145)
 for(let i=0;i<3;i++)for(let j=-12;j<=12;j++){
  let x=j*8,z=-47-i*16+4*sin(j*1.57),y=(7+i*5)*(1.06+.23*cos(j*1.2+i*2))*(.68+.5*rnd())
  oval(land,[0x607949,0x566c59,0x475663][i],x,-1.6,z,13,y,16,roughG).rotation.z=rnd()*.34
 }
 for(let side of [-1,1])for(let i=0;i<24;i++){
  const z=-47+i*4
  oval(land,i%2?0x7c8947:0x6e8042,side*(33+rnd()*21),-2,z,12+rnd()*16,7+rnd()*9,13,roughG)
 }
 function grove(x,z,h){
  cone(land,0x574936,x,h*.38,z,h*.09,h*.125,h*.72,5)
  oval(land,[0x777f34,0x515f2c,0x536c37,0x3f592d,0x878f36][Math.floor(rnd()*5)],x,h*.79,z,h*.48,h*.51,h*.48,roughG)
 }
 for(let i=0;i<680;i++){
  let x=(rnd()-.5)*66,z=-39+rnd()*69
  if(abs(x-river(z))<2.45||x>1&&x<19&&z>-18&&z<5)continue
  if(i<55&&abs(x-river(z))>10)oval(land,i%2?0x928e4b:0xb5a95d,x,-.62,z,rnd()*4+3,.999,5,roughG)
  if(i%3===0||abs(x-river(z))<6)grove(x,z,.56+rnd()*1.98)
 }
 for(let i=0;i<=215;i++){
  let z=36-i*.4,x=river(z),a=Math.atan2(river(z+.4)-x,.4)
  for(let j=0;j<2;j++){
   let w=(j?2.25:3.35)+.33*cos(i*.13)
   box(land,j?0x408f99:0xc1ae77,x,.057+j*.062,z,w,.042,.89).rotation.y=a
   if(j&&rnd()<.28)box(land,0x78b3ac,x+(.5-rnd())*1.47,.153,z,.036,.009,rnd()*.68).rotation.y=a
  }
  if(i%3===0)grove(x+(i%2?1:-1)*(2.11+rnd()),z,rnd()*1.2+.82)
 }
 let road=[]
 for(let i=0;i<60;i++){
  let z=24-.8*i,x=9+sin(.34*z)*1.5
  road.push(V(x,.03,z))
 }
 for(let i=1;i<road.length;i++){let p=road[i],q=road[i-1];box(land,0xc7a571,(p.x+q.x)/2,.061,(p.z+q.z)/2,.5,.015,1.18).rotation.y=Math.atan2(p.x-q.x,p.z-q.z)}
 for(let i=0;i<23;i++){
  let x=i%2?4.6+rnd()*1.35:12.74+rnd()*2.21,z=4-(i>>1)*1.86
  if(i>7&&i<13||abs(x-river(z))<2.53)continue
  box(land,0xffe4b2,x,.49,z,2.09,.95,1.22)
  for(let j of [-1,1])box(land,i%3?0xa54d31:0xcd7547,x,1.11,z+.379*j,2.32,.091,.86).rotation.x=.35*j
  box(land,0x693e2f,x,.4,z+.623,.39,.82,.045)
  grove(x+1.41,z+.45,1.18+rnd()*.89)
 }
 box(land,0xc8a96d,9.2,.026,-5.22,14.3,.039,5.17)
 box(land,0xffeac3,8.4,1.12,-6.2,2.65,2.19,4)
 for(let j of [-1,1]){
  box(land,0xb9653d,8.4+j*.76,2.41,-6.2,1.65,.113,4.4).rotation.z=-.33*j
  box(land,0xf7d7ab,8.4+j*3.65,.59,-5.6,4.37,1.18,2.8)
  box(land,0xbf6140,8.4+j*3.65,1.27,-5.6,4.65,.135,3.09).rotation.x=.1
  for(let k=-2;k<3;k++)box(land,0x78503e,8.4+j*3.65+.75*k,.42,-4.185,.245,.84,.035)
 }
 box(land,0x623825,8.4,.62,-4.16,.73,1.23,.085)
 box(land,0x553125,8.4,2.97,-4.13,.08,1,.09);box(land,0x553125,8.4,3.14,-4.13,.63,.078,.085)
 for(let j=0;j<25;j++)oval(land,0x735e4d,2+j*.6,-1,26.4+cos(j)*1.06,2.1,5+rnd()*2.75,3.65,roughG)
 return bake(land)
}
function valleyFilm(id,t){
 if(!api.valley)api.valley=miniature()
 const tracks={
  159:[[-14,17,26],[-8,12,22],[3,2,-6]],
  195:[[16,15,27],[11,13,23],[5,1,-4]],
  187:[[11,13,23],[4,9,17],[1,.6,1]],
  188:[[-6,7,14],[-4,6,12],[5,1,-5]],
  189:[[4,7,11],[6,4,6],[8,.9,-5]],
  190:[[6,4,6],[8,8,13],[8,1,-5]],
  170:[[10,7,14],[1,16,24],[4,2,-9]]
 }
 let [from,to,look]=tracks[id]
 let pos=v=>V(480+v[0],v[1],v[2])
 aimCamera(pos(from).lerp(pos(to),t),pos(look));return true
}
