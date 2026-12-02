/* All dimensions are in classroom metres. Pupils face negative Z. */
const T=THREE, scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.1,60);
const canvas=document.querySelector('canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
renderer.setClearColor(0xdcc8ae);
const materials=new Map();
function paint(color){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,flatShading:true,roughness:1,side:T.DoubleSide}));
  return materials.get(color);
}
function group(parent,x=0,y=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
function mesh(parent,geo,c,x,y,z){const m=new T.Mesh(geo,typeof c==='number'?paint(c):c);parent.add(m);m.position.set(x,y,z);return m}
const cube=new T.BoxGeometry(1,1,1);
function box(p,x,y,z,w,h,d,c){const m=mesh(p,cube,c,x,y,z);m.scale.set(w,h,d);return m}
function cyl(p,x,y,z,top,bottom,h,n,c){return mesh(p,new T.CylinderGeometry(top,bottom,h,n),c,x,y,z)}
function rod(p,a,b,r,c,n=6){
  const v=new T.Vector3(...a),u=new T.Vector3(...b),delta=u.clone().sub(v);
  const m=cyl(p,0,0,0,r,r,delta.length(),n,c);m.position.copy(v.add(u).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m;
}
const wood=0xc99954,edge=0x8c623e,metal=0x50645d,blue=0x7796ab,navy=0x364e63,skin=0xe6bb93,hair=0x382f30,paper=0xffefd0,green=0x355a50;
scene.add(new T.HemisphereLight(0xffecd5,0xc4b49f,1.75));
const sun=new T.DirectionalLight(0xffe2ab,2.1);sun.position.set(-6,10,4);scene.add(sun);
function shadow(x,z,w,d,y=.011){const m=mesh(scene,new T.CircleGeometry(1,16),new T.MeshBasicMaterial({color:0x64554a,transparent:true,opacity:.14,depthWrite:false}),x,y,z);m.rotation.x=-Math.PI/2;m.scale.set(w,d,1)}
box(scene,0,-.11,-1,18,.2,20,0xc2ac86);
for(let i=-8;i<9;i+=1.4)box(scene,i,.002,-1,.015,.008,18,0xb09a7b);
for(let j=-8;j<8;j+=1.7)box(scene,0,.003,j,18,.009,.013,0xb09a7b);
box(scene,0,3,-6.5,18,6,.2,0xd7b9aa);box(scene,0,.68,-6.36,18,1.36,.1,0x92a697);
box(scene,0,1.39,-6.28,18,.07,.10,0x697e71);
box(scene,-7,3,-.4,.16,6,12,0xd6b8a6);
function label(p,x,y,z,w,h,draw,bg){
  const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);draw(g,c.width,c.height);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),x,y,z);
}
box(scene,-.6,2.92,-6.18,9.15,2.65,.19,edge);
label(scene,-.6,2.92,-6.07,8.95,2.46,(g,w,h)=>{
  g.fillStyle='#e5e6c9';g.font='bold 27px serif';g.fillText('第三节　·　二次函数',42,50);
  g.lineWidth=2;g.strokeStyle='#a9c5ad';g.strokeRect(35,17,292,50);
  g.font='italic 42px Georgia';g.fillText('y = ax² + bx + c',73,139);g.font='italic 26px Georgia';g.fillText('Δ = b² − 4ac',80,206);
  g.beginPath();g.moveTo(605,169);g.lineTo(904,169);g.moveTo(740,230);g.lineTo(740,34);g.moveTo(626,48);g.quadraticCurveTo(740,350,857,48);g.stroke();
  g.fillStyle='#e0c47d';g.font='italic 23px Georgia';g.fillText('O',717,194);g.fillText('x',906,172);g.fillText('y',748,47);
},'#305b50');
box(scene,-.6,1.54,-5.99,9.3,.1,.34,wood);box(scene,2.1,1.64,-5.93,.32,.09,.14,navy);
for(let i=0;i<3;i++)box(scene,-2+i*.18,1.62,-5.93,.13,.035,.04,paper);
label(scene,0,4.72,-6.35,3.5,.52,(g,w,h)=>{g.fillStyle='#8b493a';g.font='bold 96px serif';g.textAlign='center';g.fillText('独 立 思 考',w/2,111)},'#e6d6b7');
const clock=group(scene,5,3.5,-6.12);
const dial=cyl(clock,0,0,0,.46,.46,.12,16,green);dial.rotation.x=Math.PI/2;
label(clock,0,0,.068,.68,.68,(g,w)=>{g.strokeStyle='#3f5149';g.lineWidth=30;g.beginPath();g.moveTo(220,360);g.lineTo(512,512);g.lineTo(690,160);g.stroke()},'#e5dfc5');
for(let z=-4.5;z<4;z+=3){
  box(scene,-6.85,2.86,z,.12,2.84,2.54,paper);
  for(let j of [-.59,.59])for(let k of [-.62,.62])box(scene,-6.74,2.86+k,z+j,.09,1.16,1.10,0xa8c9c4);
  box(scene,-6.66,1.45,z,.43,.12,2.7,wood);
}
function desk(x,z,variant){
 const g=group(scene,x,0,z);
 box(g,0,1.09,0,1.72,.14,1.01,wood);box(g,0,.9,-.37,1.56,.34,.11,edge);
 for(const a of [-.69,.69])for(const b of [-.36,.36])box(g,a,.51,b,.07,1.02,.07,metal);
 shadow(x,z,.98,.66);
 const book=group(g,.08,1.17,.1);book.rotation.y=.1*variant;
 for(const s of [-1,1]){const page=box(book,s*.19,0,0,.37,.034,.46,paper);page.rotation.z=-s*.035;for(let i=0;i<4;i++)box(book,s*.19,.026,-.14+i*.077,.25,.008,.011,0xa7a996)}
 box(g,-.54,1.21,-.2,.35,.095,.25,variant%2?0x998568:0x748c82);
}
function chair(g){
 box(g,0,.64,0,.93,.12,.72,wood);box(g,0,1.04,.34,.85,.26,.08,wood);
 for(let a of [-.35,.35])for(let b of [-.26,.28])box(g,a,b>0?.56:.31,b,.055,b>0?1.12:.62,.055,metal);
}
function student(x,z,i,hero=false){
 const g=group(scene,x,0,z);chair(g);desk(x,z-.93,i);shadow(x,z,.63,.53);
 for(let a of [-.24,.24]){box(g,a,.74,-.21,.32,.25,.66,navy);box(g,a,.42,-.45,.27,.55,.24,navy);box(g,a,.15,-.52,.32,.16,.44,hair)}
 const body=group(g,0,.77,0);
 const coat=cyl(body,0,.36,0,.41,.56,.83,5,blue);coat.scale.z=.76;
 box(body,0,.68,.23,.66,.075,.086,0xe0e0ca);
 const head=group(body,0,.98,-.03);
 box(head,0,.035,0,.62,.46,.5,skin);box(head,0,.27,.015,.66,.16,.53,hair);box(head,0,.14,.22,.66,.24,.12,hair);
 for(let a of [-.15,.15]){box(head,a,.07,-.256,.067,.061,.028,hair);box(head,a,.145,-.258,.12,.026,.027,hair)}
 box(head,0,-.065,-.265,.15,.021,.021,edge);
 const arms=[];
 for(const a of [-1,1]){
 const arm=group(body,a*.36,.63,-.03);arms.push(arm);
 rod(arm,[0,0,0],[a*.12,-.25,-.22],.133,blue);rod(arm,[a*.12,-.25,-.22],[a*.1,-.23,-.60],.104,blue);
 box(arm,a*.1,-.23,-.63,.16,.14,.20,skin);
 }
 const pen=group(arms[1],.10,-.16,-.66);pen.rotation.z=-.30;
 rod(pen,[0,-.12,0],[0,.20,0],.032,0xb77724);
 const bent=group(pen,0,.20,0);rod(bent,[0,0,0],[0,.31,0],.034,0xe1ab41);box(bent,0,.32,0,.068,.055,.068,0xaf645c);
 return {g,body,head,arms,bent};
}
const hero=student(-1.32,2.2,1,true),mate=student(1.67,-.07,2);
const classMates=[student(-3.9,.05,3),student(-3.5,-2.38,4),student(-.95,-2.38,5),student(3.65,-2.45,6)];
// The desk mate's chamfered pink eraser head has a faded paper sleeve.
const eraser=group(mate.head);for(const m of mate.head.children.slice(0,4))m.visible=false;
const outline=new T.Shape();outline.moveTo(-.39,-.16);outline.lineTo(.33,-.16);outline.lineTo(.42,-.07);outline.lineTo(.42,.17);outline.lineTo(.34,.24);outline.lineTo(-.34,.24);outline.lineTo(-.42,.15);outline.closePath();
mesh(eraser,new T.ExtrudeGeometry(outline,{depth:.41,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:1,steps:1}),0xc99887,0,0,-.225);
box(eraser,.14,.04,.005,.24,.45,.49,0x91a5a1);
for(const a of [-.18,.02])box(eraser,a,.06,-.265,.07,.042,.035,0x493c39);
box(eraser,-.08,-.07,-.267,.13,.019,.03,edge);
box(scene,7.6,2.8,-1,.16,5.6,13,0xd5b7a5);
box(scene,6.02,1.22,-6.12,1.38,2.46,.11,edge);box(scene,6.02,1.22,-6.04,1.23,2.31,.1,0x98a897);
box(scene,6.02,1.73,-5.97,.81,.62,.09,0xc3d0c0);box(scene,5.59,1.04,-5.95,.17,.045,.08,metal);
const teacher=group(scene,.72,0,-5.45);shadow(.72,-5.45,.63,.46);
for(const a of [-.19,.19]){box(teacher,a,.44,0,.15,.79,.17,navy);box(teacher,a,.1,-.08,.22,.16,.40,hair)}
const gown=cyl(teacher,0,1.52,0,.22,.59,1.61,3,0x965b48);gown.rotation.y=Math.PI;
const neck=group(teacher,0,2.29,0), joints=[];let root=neck;
for(let i=0;i<3;i++){const j=group(root,0,i?.16:0,0);box(j,0,.08,0,.16,.16,.17,skin);joints.push(j);root=j}
const face=group(root,0,.35,0);box(face,0,0,0,.43,.48,.37,skin);box(face,0,.21,.026,.48,.17,.4,hair);
for(const a of [-.115,.115]){box(face,a,.02,-.195,.19,.112,.023,navy);box(face,a,.026,-.21,.13,.059,.02,0xcabda0)}
box(face,0,-.11,-.198,.15,.025,.02,hair);
const chalkArm=group(teacher,.19,2.13,0);
rod(chalkArm,[0,0,0],[.32,.08,-.28],.105,0x965b48);rod(chalkArm,[.32,.08,-.28],[.40,.23,-.49],.065,skin);rod(chalkArm,[.40,.23,-.49],[.43,.27,-.61],.027,paper);
rod(teacher,[-.2,2.14,0],[-.42,1.52,.05],.11,0x965b48);
// The near lip dips to expose the first coil from the fixed aisle camera.
const bag=group(scene,-.38,0,2.48),N=12,verts=new Float32Array(N*18);
const sackGeo=new T.BufferGeometry();sackGeo.setAttribute('position',new T.BufferAttribute(verts,3));
const sack=mesh(bag,sackGeo,0xe5be6a,0,0,0);
const rim=[],lobes=[];
for(let i=0;i<N;i++)rim.push(mesh(bag,new T.SphereGeometry(1,6,4),0xf1d595,0,0,0));
function bagShape(fill,knot){
 const ring=[],bottom=[];
 for(let i=0;i<N;i++){const a=i*2*Math.PI/N,s=Math.sin(a),c=Math.cos(a), radius=(.46+fill*.09)*(1-knot*.87);
 ring.push(new T.Vector3(c*radius,.63-.19*s+.035*Math.cos(3*a)+.36*knot,s*radius*.85));
 bottom.push(new T.Vector3(c*.39,.09,s*.37))}
 let pos=0;
 for(let i=0;i<N;i++){const j=(i+1)%N;for(const v of [bottom[i],bottom[j],ring[j],bottom[i],ring[j],ring[i]]){v.toArray(verts,pos);pos+=3}
 const m=rim[i],d=ring[j].clone().sub(ring[i]);m.position.copy(ring[i]).lerp(ring[j],.5);m.scale.set(.028,d.length()*.57,.028);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());}
 sackGeo.attributes.position.needsUpdate=true;sackGeo.computeVertexNormals();sackGeo.computeBoundingSphere();
}
cyl(bag,0,.12,0,.34,.32,.08,12,0xb39559);
function coil(i){
 const g=group(bag);const vs=[],idx=[];const steps=30,side=6;
 for(let j=0;j<=steps;j++){
 const u=j/steps,a=u*Math.PI*4.5+.65,r=.21*(1-u)+.013,thick=.113*(1-.36*u)*Math.min(1,(1-u)*8+.06);
 for(let k=0;k<side;k++){const b=k*Math.PI*2/side;vs.push((r+Math.cos(b)*thick)*Math.cos(a),.045+u*.31+Math.sin(b)*thick,(r+Math.cos(b)*thick)*Math.sin(a));
 if(j<steps){const n=j*side+k,m=j*side+(k+1)%side;idx.push(n,m,m+side,n,m+side,n+side)}}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.setIndex(idx);const facets=geo.toNonIndexed();facets.computeVertexNormals();mesh(g,facets,[0x79432a,0x845033,0x72412a][i%3],0,0,0);return g;
}
for(let i=0;i<7;i++)lobes.push(coil(i));
const tie=group(bag,0,.94,0);rod(tie,[-.14,0,0],[.15,.04,0],.028,edge);rod(tie,[0,.02,0],[-.13,.13,.06],.028,edge);
rod(tie,[0,.02,0],[.12,.11,-.05],.028,edge);
let posture=0,glance=0,lastShape='';
export function render(s,cues,dt){
 const {phase,cycle,noise}=cues, active=s.mode==='play',force=active&&s.held;
 posture=T.MathUtils.damp(posture,force?.42+Math.min(1,s.effort/3)*.58:0,force?5:27,dt);
 hero.body.rotation.x=-.12-.24*posture;hero.body.position.y=.77+.11*posture;
 hero.head.rotation.x=.10+.18*posture;hero.bent.rotation.z=-s.bend*Math.PI*.50;
 hero.arms.forEach((a,i)=>{a.position.y=.63+.16*posture;a.rotation.x=force?-.18*posture:Math.sin(s.t*12+i)*.045});
 glance=T.MathUtils.damp(glance,s.mode==='won'?1:Math.min(1,s.ear*1.2),3,dt);mate.head.rotation.y=2.23*glance;
 classMates.forEach(({head,g},i)=>{head.rotation.x=noise==='全班齐读'?.13*Math.sin(s.t*7+i):.10;g.position.z=[.05,-2.38,-2.38,-2.45][i]+(noise==='拖动椅子'?.11*Math.sin(s.t*8+i):0)});
 let turn=phase==='away'?1-cycle/.85:phase==='turn'?(cycle-7.05)/.6:phase==='watch'?1:phase==='back'?1-(cycle-10.85)/.7:0;
 if(s.mode==='caught'||s.mode==='bell')turn=1;
 joints.forEach((j,i)=>{const f=Math.max(0,Math.min(1,turn*1.48-i*.24));j.rotation.y=f*1.01;j.rotation.z=f*(i===1?-.29:.19)});
 chalkArm.rotation.z=phase==='write'?Math.round(Math.sin(s.t*8)*4)*.035:phase==='warn'?.18:0;chalkArm.position.y=phase==='warn'?2.23:2.13;chalkArm.rotation.x=turn*-1.2;
 tie.visible=s.knot>1.65;
 if(s.fill===1&&force){hero.arms[1].rotation.z=-.62;hero.body.rotation.z=-.16}else{hero.arms[1].rotation.z=0;hero.body.rotation.z=0}
 const key=s.drops.length+'-'+s.knot;
 if(key!==lastShape){bagShape(s.fill,s.knot/2);lastShape=key}
 lobes.forEach((l,i)=>{l.visible=i<s.drops.length;if(!l.visible)return;
 const age=s.t-s.drops[i],fall=Math.min(1,age/.33),b=Math.max(0,age-.33),next=s.drops[i+1];
 const squash=next===undefined?0:Math.min(1,Math.max(0,(s.t-next-.26)*6));
 const loc=[[.08,.12],[-.12,-.05],[.12,-.06],[-.09,.13],[.09,.02],[-.06,0],[.04,.02]][i];
 l.position.set(loc[0]-.44*(1-fall),.33+i*.080+.55*(1-fall*fall)+.108*Math.abs(Math.sin(b*17))*Math.exp(-b*7),loc[1]);
 l.rotation.set(.10+squash*.12,i*1.7,.21*Math.sin(i+1)*fall);l.scale.set(1+squash*.07,.94-squash*.23,1);
 l.scale.multiplyScalar(.90*(1-.78*s.knot/2));
 });
 renderer.render(scene,camera);
}
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;
 camera.position.set(2.12,3.85,7.48);camera.lookAt(-.34,1.27,-1.55);
 camera.fov=Math.max(42,2*Math.atan(Math.tan(.38)*1.63/camera.aspect)*180/Math.PI);camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);resize();