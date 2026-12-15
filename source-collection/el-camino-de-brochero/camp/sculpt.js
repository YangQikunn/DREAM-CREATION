const $=id=>document.getElementById(id),pi=Math.PI,tau=pi*2,V=(...p)=>new T.Vector3(...p),cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(x,y,t)=>x+(y-x)*t,ang=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),rnd=(a,b)=>a+(b-a)*random()
let seed=7829;function random(){seed=seed*16807%2147483647;return seed/2147483647}
const scene=new T.Scene(),cam=new T.PerspectiveCamera(52,1,.09,235),renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace
const matCache=new Map(),boxG=new T.BoxGeometry(),ballG=new T.SphereGeometry(1,14,11),roughG=new T.DodecahedronGeometry(1,0),yAxis=V(0,1,0),lit=new T.MeshStandardMaterial({vertexColors:true,roughness:.92})
function mat(c){if(c.isMaterial)return c;if(!matCache.has(c))matCache.set(c,new T.MeshStandardMaterial({color:c,roughness:.91}));return matCache.get(c)}
function group(par,x=0,y=0,z=0){let a=new T.Group();par.add(a);a.position.set(x,y,z);return a}
function shape(par,geo,c,x,y,z){let a=new T.Mesh(geo,mat(c));a.position.set(x,y,z);a.castShadow=a.receiveShadow=true;par.add(a);return a}
function box(p,c,x,y,z,w,h,d){let a=shape(p,boxG,c,x,y,z);a.scale.set(w,h,d);return a}
function oval(p,c,x,y,z,w,h,d,g=ballG){let a=shape(p,g,c,x,y,z);a.scale.set(w,h,d);return a}
function cone(p,c,x,y,z,r1,r2,h,count=16){return shape(p,new T.CylinderGeometry(r1,r2,h,count),c,x,y,z)}
function segment(p,c,a,b,r,r2=r,count=10){let d=b.clone().sub(a),m=a.clone().lerp(b,.5),s=cone(p,c,m.x,m.y,m.z,r2,r,d.length(),count);s.quaternion.setFromUnitVectors(yAxis,d.normalize());return s}
function beam(p,c,a,b,w,d=w){let v=b.clone().sub(a),m=a.clone().lerp(b,.5),s=box(p,c,m.x,m.y,m.z,w,v.length(),d);s.quaternion.setFromUnitVectors(yAxis,v.normalize());return s}
function rope(p,c,pts,r){return shape(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts),Math.max(6,pts.length*3),r,7,false),c,0,0,0)}
function torus(p,c,x,y,z,r,t){return shape(p,new T.TorusGeometry(r,t,8,26),c,x,y,z)}
function bake(gr){
gr.updateWorldMatrix(true,true);let inv=gr.matrixWorld.clone().invert(),sets=new Map()
gr.traverse(m=>{if(!m.isMesh)return;let source=m.geometry,mm=m.material,k=mm.map||mm.isMeshBasicMaterial?mm:lit;if(!sets.has(k))sets.set(k,{pos:[],nor:[],col:[],uv:[]});let set=sets.get(k),a=source.attributes,matrix=inv.clone().multiply(m.matrixWorld),nm=new T.Matrix3().getNormalMatrix(matrix),idx=source.index,v=V(),col=mm.color;
for(let j=0;j<(idx?idx.count:a.position.count);j++){let i=idx?idx.getX(j):j;v.fromBufferAttribute(a.position,i).applyMatrix4(matrix);set.pos.push(v.x,v.y,v.z);v.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);set.nor.push(v.x,v.y,v.z);set.col.push(col.r,col.g,col.b);set.uv.push(a.uv?.getX(i)||0,a.uv?.getY(i)||0)}})
gr.clear();for(let [k,o]of sets){let geo=new T.BufferGeometry();for(let [attr,v,n] of [['position',o.pos,3],['normal',o.nor,3],['uv',o.uv,2],['color',o.col,3]])geo.setAttribute(attr,new T.Float32BufferAttribute(v,n));shape(gr,geo,k,0,0,0)}return gr}
function surface(p,c,rings,N=32,fold=0){let pts=[],ix=[],uv=[];for(let j=0;j<rings.length;j++){let [y,rx,rz,x=0,z=0]=rings[j];for(let i=0;i<=N;i++){let a=i*tau/N,k=1+fold*(Math.sin(9*a+j*.08)+.46*Math.sin(16*a));pts.push(x+Math.sin(a)*rx*k,y,z+Math.cos(a)*rz*k);uv.push(i/N,j/(rings.length-1));let b=j*(N+1)+i;if(j&&i<N)ix.push(b-N-1,b-N,b,b-N,b+1,b)}}
let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return shape(p,g,c,0,0,0)}
const pelt=0x382218,ink=0x24262a,boot=0x422b22,cream=0xe0cdaa,metal=0x574638,bronze=0xbc8242,cloth=0x493f32
function person(id,x,z,facing,custom){
let isB=id===0,woman=id===2,root=group(scene,x,0,z),hips=group(root,0,.89,0),body=group(hips),trunk=group(body),neck=group(body,0,.635,0),head=group(neck),arms=[],legs=[],skin=[0xb47856,0x945036,0xb7764e,0xa96749][id],hair=[0x786f62,0x39261e,0x2d1e17,0x332016][id],coat=[0x272930,0x965038,0xd2ac71,0xc6b490][id],pants=[0x252323,0x4d4839,0x265255,0x615240][id];
const habito=woman&&(custom===0x252330||custom===0x282531)
if(habito)pants=custom
if(custom)coat=custom;let jacket=surface(trunk,coat,[[isB||woman?-.09:.013,.173,.132],[.09,.16,.13],[.24,.178,.138],[.4,.218,.142],[.49,.205,.125],[.54,.132,.098],[.55,.08,.082]],30,.013)
cone(trunk,skin,0,.572,0,.071,.076,.145);cone(trunk,isB?0xf4e9d3:coat,0,.549,0,.092,.105,.065)
if(isB){
for(let i of [-1,1]){let a=box(trunk,0x161820,i*.054,.445,.132,.066,.205,.021);a.rotation.z=-i*.38;box(trunk,0x14171b,i*.071,.535,.05,.052,.07,.145).rotation.z=i*.35}
for(let j=0;j<7;j++)oval(trunk,0x38373a,0,.425-j*.066,.141,.013,.013,.01)
let scarf=cone(trunk,0x181b23,0,.062,0,.177,.18,.082,24);scarf.scale.z=.795
rope(trunk,0x96774d,[V(-.09,.5,.11),V(0,.285,.155),V(.09,.5,.11)],.004);box(trunk,bronze,0,.269,.155,.014,.086,.014);box(trunk,bronze,0,.284,.155,.052,.013,.015)
}else{
if(!woman){surface(trunk,pants,[[-.127,.116,.078],[-.086,.179,.127],[-.038,.182,.132],[.018,.169,.123]],22,.004)}
let a=cone(trunk,habito?0x201e27:woman?0x7e4435:0x512e20,0,.023,0,.174,.19,.082);a.scale.z=.8
for(let j=0;j<4;j++)oval(trunk,0x563525,0,.416-j*.082,.144,.01,.01,.011)
if(!habito){let band=cone(trunk,id===1?0xd9bc89:0x873a2a,0,.516,0,.11,.142,.066);band.scale.z=1.02;oval(trunk,0x7e3727,0,.48,.127,.04,.047,.028)}
}
bake(trunk)
surface(head,skin,[[-.032,.049,.063,0,.025],[.009,.085,.088,0,.019],[.086,.112,.116,0,.006],[.15,.114,.12],[.215,.099,.105],[.251,.055,.065],[.258,.002,.002]],30)
for(let s of [-1,1]){
oval(head,skin,s*.112,.085,-.005,.023,.041,.021)
oval(head,0x7b412f,s*.121,.088,.006,.011,.024,.008)
oval(head,hair,s*.104,.128,-.008,.016,.061,.049)
oval(head,0xe0c1a2,s*.046,.12,.113,.024,.009,.011)
oval(head,0x2b211c,s*.045,.12,.122,.009,.01,.006)
oval(head,hair,s*.047,.14,.113,.035,.007,.008).rotation.z=s*.11
oval(head,skin,s*.066,.082,.094,.035,.025,.016)
if(isB){segment(head,0x955e44,V(.028*s,.066,.12),V(.048*s,.024,.101),.0023);oval(head,0x7c7369,s*.1,.113,-.009,.017,.042,.056)}
}
oval(head,skin,0,.093,.121,.018,.04,.023);oval(head,skin,0,.074,.134,.022,.014,.019)
oval(head,hair,0,.168,-.038,.12,.105,.112)
oval(head,hair,0,.087,-.08,.11,.074,.073)
if(woman&&!habito){oval(head,hair,0,.135,-.158,.09,.092,.071);oval(head,hair,-.045,.212,.046,.076,.046,.073)}
else if(!woman){
let felt=isB?0x18191e:id===1?0x987042:0x543e28
let brim=cone(head,felt,0,.193,0,isB?.257:.247,isB?.254:.249,.021,48);brim.scale.z=1.05
cone(head,felt,0,.256,0,.134,.163,.125,36);cone(head,isB?0x0d0f13:0x473425,0,.225,0,.161,.166,.036,36)
oval(head,felt,0,.316,0,.136,.017,.141)
if(id===1)for(let s of [-1,1])oval(head,0x36211a,.022*s,.049,.115,.03,.01,.012).rotation.z=-s*.23
}
bake(head)
let mouth=oval(neck,0x582c20,0,.033,.114,.028,.0037,.008)
let robe,baseVerts
if(woman||isB){robe=surface(root,woman?pants:0x24272e,[[.14,.265,.253],[.25,.257,.233],[.44,.228,.205],[.66,.205,.174],[.85,.19,.151],[.98,.169,.135]],54,.027);baseVerts=robe.geometry.attributes.position.array.slice()
if(isB)for(let i=0;i<8;i++)oval(hips,0x151719,0,-i*.085,.157+i*.011,.012,.01,.01)}
for(let s of [-1,1]){
let thigh=group(root),shin=group(root),shoe=group(root),up=group(root),low=group(root),hand=group(root)
cone(thigh,pants,0,.208,0,.076,.089,.415);oval(thigh,pants,0,.41,0,.077,.079,.08)
cone(shin,pants,0,.125,0,.076,.067,.253);cone(shin,boot,0,.281,0,.057,.073,.263);cone(shin,boot,0,.17,0,.077,.079,.035)
oval(shoe,boot,0,-.025,.045,.069,.078,.143);box(shoe,0x271c19,0,-.079,.046,.128,.035,.236)
cone(up,coat,0,.155,0,.063,.08,.311);oval(up,coat,0,.02,0,.082,.09,.08);oval(up,coat,0,.305,0,.063,.064,.065)
cone(low,coat,0,.13,0,.052,.063,.26);cone(low,isB?0xcdbea8:coat,0,.249,0,.054,.053,.035)
oval(hand,skin,0,0,0,.041,.064,.049);for(let j=-1;j<3;j++)oval(hand,skin,0,-.046,j*.019-.009,.024,.045,.011);oval(hand,skin,-s*.026,-.006,.041,.023,.044,.017)
for(let m of [thigh,shin,shoe,up,low,hand])bake(m)
arms.push({s,up,low,hand});legs.push({s,thigh,shin,shoe})
}
root.rotation.y=facing;root.scale.setScalar([1,1.03,.934,.99][id]);const actor={id,root,hips,body,neck,arms,legs,robe,baseVerts,mouth,phase:0,walking:0,home:facing}
 // A walk controller can be dormant on a cut or a resume frame. Bind all joints before the first render.
 pose(actor,0,0,0,'',0,true)
 return actor}
function limb(a,b,start,end,pole,A,B){
let axis=end.clone().sub(start),d=cl(axis.length(),.025,A+B-.002);axis.normalize();let mid=(A*A-B*B+d*d)/(2*d),p=pole.addScaledVector(axis,-pole.dot(axis)).normalize()
let joint=start.clone().addScaledVector(axis,mid).addScaledVector(p,Math.sqrt(Math.max(0,A*A-mid*mid)))
for(let [obj,u,v,len] of [[a,start,joint,A],[b,joint,end,B]]){let n=v.clone().sub(u);obj.position.copy(u);obj.scale.y=n.length()/len;obj.quaternion.setFromUnitVectors(yAxis,n.normalize())}}
function pose(o,time,dt,pace,action='',amount=0,initial=false){
let {id,root,hips,body,neck,arms,legs,robe,mouth}=o
o.walking=lerp(o.walking,cl(pace*.64),1-Math.exp(-dt*11))
let w=o.walking,p=o.phase+=dt*(pace>0?Math.max(4.2,pace*3.62):0),swing=Math.sin(p)*w,breath=Math.sin(time*2.65+id)*.009,effort=action==='pull'||action==='lift',working=action==='work',carry=action==='carry',push=action==='push',talk=!initial&&speaker>=0&&(o.who??id)===speaker&&speaking,lean=effort?.21-.36*amount:working?.34:push?.24:carry?.06:.087*w
let bend=effort?.22*(1-amount):working?.11:0
hips.position.set(.022*swing,.90+breath+.033*w*Math.sin(p*2-1)-bend,0)
body.rotation.set(lean,.127*swing+(working?Math.sin(time*4)*.24:0),swing*.033)
neck.rotation.set(-lean*.58+(talk?.062*Math.sin(time*6):.018*Math.cos(time*2)),.092*Math.sin(time*1.3+id),0)
mouth.scale.y+=((talk?.003+.013*voiceLevel():.003)-mouth.scale.y)*cl(dt*30)
for(let {s,thigh,shin,shoe}of legs){
let t=s*Math.sin(p),lift=Math.max(0,s*Math.cos(p))*w
let foot=V(s*(.112+(effort?.065:0)),.10+lift*.125,t*w*.314+(push||effort?s*.133:0))
limb(thigh,shin,V(s*.101,hips.position.y,0),foot,V(0,0,1),.415,.412);shoe.position.copy(foot);shoe.rotation.x=lift*.29;shoe.rotation.y=s*.085
}
if(robe){let arr=robe.geometry.attributes.position
for(let i=0;i<arr.count;i++){let x=o.baseVerts[i*3],y=o.baseVerts[i*3+1],z=o.baseVerts[i*3+2],k=cl(1-y)
let shift=swing*Math.sin(x*6)*.32*k
let drape=(effort?.126:push||working?.083:.022*w)*Math.exp(-((y-.4)**2)/.085)
arr.setXYZ(i,x*(1+drape*1.38)+hips.position.x*(1-k)+Math.sin(time*3+i*.13)*.005*k,y+(hips.position.y-.90)*(1-k)+Math.abs(shift)*.16,z+shift+Math.sign(z)*(.026*w+.06*bend)*k+Math.max(0,z)*drape*5)}
arr.needsUpdate=true}
for(let {s,up,low,hand}of arms){
let shoulder=V(s*.2,.446,0).applyEuler(body.rotation).add(hips.position)
let target=V(s*.25,hips.position.y-.084+Math.abs(swing)*.064,.092-s*swing*.26)
if(effort)target.set(s*.105,1.26+.29*(1-amount)-amount*.32,.42-.14*amount)
else if(working)target.set(s*.135+.125*Math.sin(time*4),1.02+s*.08,.46+.11*Math.cos(time*4))
else if(push)target.set(s*.263,.92,.54)
else if(action==='lantern'&&s===1)target.set(.46-.225*amount,1.34+breath+.018*swing,.32+.1*amount)
else if(action==='lantern')target.set(-.24+.37*amount,.82+.245*amount+breath,.15+.4*amount)
else if(carry)target.set(s*.116,1.12,.395)
else if(talk&&s===1)target.set(.34+.09*Math.sin(time*4),1.12+.065*Math.sin(time*6),.35)
limb(up,low,shoulder,target,V(s*.38,-.5,-1),.305,.285);hand.position.copy(target);hand.rotation.x=effort||push||working||carry?-.98:-.22
}}
