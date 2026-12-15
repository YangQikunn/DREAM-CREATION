const world=group(scene),land=group(scene),town=group(scene),site=group(scene),obstacles=[]
const timber=0x805133,darkWood=0x51331f,pine=0xb88452,red=0xb66443,plaster=0xe7c895,ropeColor=0xb48c56,stone=0x968371
function wall(x,z,w,d,h=2.3){obstacles.push({x,z,w:w/2,d:d/2,h})}
function obstruct(x,z,r=.34){return Math.abs(x)>16-r||z>15.5-r||z< -46+r||obstacles.some(b=>activeWall(b)&&Math.abs(x-b.x)<b.w+r&&Math.abs(z-b.z)<b.d+r)}
const loader=new T.TextureLoader(),landMap=loader.load(tiles),pano=loader.load(sky)
for(let t of [landMap,pano]){t.colorSpace=T.SRGBColorSpace;t.anisotropy=4}
let dome=shape(scene,new T.SphereGeometry(174,80,52),new T.MeshBasicMaterial({map:pano,side:T.BackSide,fog:false}),0,0,0);dome.castShadow=dome.receiveShadow=false;dome.geometry.scale(-1,1,1)
dome.material.side=T.FrontSide
pano.wrapS=T.MirroredRepeatWrapping;pano.repeat.set(2,.98);pano.offset.set(.12,-.16);dome.rotation.y=1.1
scene.fog=new T.FogExp2(0xe3c396,.012)
let hemi=new T.HemisphereLight(0xfff6e9,0xb89374,1.65);scene.add(hemi)
let sun=new T.DirectionalLight(0xffe0ac,2.67);sun.position.set(-17,20,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-23,right:23,bottom:-23,top:23,near:.1,far:76});sun.shadow.bias=-.00023;sun.shadow.normalBias=.022;scene.add(sun,sun.target)
let groundMat=new T.MeshStandardMaterial({map:landMap,roughness:1})
groundMat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
 vec2 t=vMapUv;
 vec2 q=fract(t/4.0)*.49+.005;
 vec2 ax=dFdx(t)*.1225,ay=dFdy(t)*.1225;
 vec3 sand=mix(textureGrad(map,q,ax,ay).rgb,textureGrad(map,q+vec2(0.,.5),ax,ay).rgb,.67);
 vec3 grass=textureGrad(map,q+vec2(.5,.5),ax,ay).rgb;
 float margin=max(abs(t.x)*.087,abs(t.y)*.075);
 float border=smoothstep(.72,1.37,margin+sin(t.x*1.3+t.y*.5)*.1+sin(t.y*1.4)*.13);
 float road=smoothstep(.8,2.1,min(abs(t.x),abs(t.y-4.)));
 diffuseColor.rgb*=mix(sand,grass,clamp(border*road+.07*sin(t.x*.63),0.,1.));
`)}
let floor=shape(world,new T.PlaneGeometry(184,184),groundMat,0,0,0);floor.rotation.x=-pi/2;floor.castShadow=false;let uv=floor.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)-.5)*184,(uv.getY(i)-.5)*-184)
function tree(x,z,size){
let root=group(land,x,0,z);root.scale.setScalar(size)
segment(root,0x59432b,V(0,0,0),V(.12,2.15,0),.22,.115,9)
for(let i=0;i<7;i++){let a=i*2.4,h=rnd(2.4,3.75),dx=Math.sin(a)*rnd(.9,1.75),dz=Math.cos(a)*rnd(.8,1.7);segment(root,0x59432b,V(.1,1.1+i*.13,0),V(dx,h,dz),.101,.035,7)
for(let j=0;j<6;j++)oval(root,[0x687038,0x555d2c,0x797b3c,0x8a843f,0x5a622b][Math.floor(random()*5)],dx+rnd(-.59,.59),h+rnd(-.34,.4),dz+rnd(-.55,.55),rnd(.5,1.04),rnd(.46,.78),rnd(.58,1.12),roughG).rotation.y=a}
if(Math.abs(x)<16&&Math.abs(z)<16)wall(x,z,.46,.43)}
for(let [x,z,s]of [[-12.5,7.6,.86],[13.1,1.35,.92],[-13,-8,1.8],[11,-12,1.09],[-14,1,.83],[15,12,1.4]])tree(x,z,s)
for(let j=0;j<38;j++){let a=j*2.4,r=rnd(25,49);if(Math.cos(a)>0||Math.abs(Math.sin(a)*r)>24)tree(Math.sin(a)*r,Math.cos(a)*r,rnd(1,2.2))}
for(let j=0;j<84;j++){let a=j*2.4,r=rnd(74,103);oval(land,[0x998566,0x958365,0x928167,0x786e5b][j%4],Math.sin(a)*r,-4,Math.cos(a)*r,rnd(14,26),rnd(9,22),rnd(12,23),roughG)}
for(let j=0;j<840;j++){let x=rnd(-26,26),z=rnd(-25,20);if(Math.abs(x)<12&&z<11||Math.abs(x)<2||Math.abs(z-4)<1.45)continue
for(let k=0;k<5;k++){let a=rnd(0,tau),r=rnd(.05,.27);segment(land,[0xab903e,0x838540,0xae9b57,0xc0a356][k%4],V(x,0,z),V(x+r*Math.cos(a),rnd(.11,.41),z+r*Math.sin(a)),.035,0,3)}}
for(let j=0;j<330;j++){let x=rnd(-14,14),z=rnd(-13,13),r=rnd(.025,.09);oval(land,[0x967554,0xc7a275,0x7d694f][j%3],x,.005,z,r,r*.42,r*.82,roughG)}
bake(land);land.children[0].castShadow=true
function home(x,z,yaw,w,h=3.5){
let b=group(town,x,0,z);b.rotation.y=yaw
box(b,[0xe6c7a2,0xd9b889,0xe3cfb0][Math.floor(random()*3)],0,h/2,0,w,h,6);box(b,0x977254,0,.22,0,w+.07,.44,6.09)
for(let i of [-1,1]){let roof=box(b,0x944930,0,h+.49,i*1.67,w+.84,.18,3.68);roof.rotation.x=i*.314
for(let k=-w/2-.36;k<w/2+.4;k+=.285)segment(b,jitter(0xb16143,.08),V(k,h+1,0),V(k,h-.06,3.45*i),.084,.084,7)}
for(let i of [-1,0,1]){
let x=i*w*.31;box(b,darkWood,x,1.51,3.06,1.35,i===0?2.95:1.58,.16)
if(i){for(let j=-2;j<=2;j++)box(b,metal,x+j*.19,1.52,3.18,.033,1.52,.046);box(b,pine,x,.72,3.21,1.5,.12,.32)}else{for(let j=-3;j<=3;j++)box(b,timber,j*.176,1.5,3.165,.16,2.82,.064);oval(b,bronze,.37,1.32,3.21,.063,.063,.054)}}
for(let j=0;j<=4;j++)box(b,timber,(j/4-.5)*(w-.5),1.54,4.69,.17,3.08,.17)
box(b,timber,0,3.04,4.69,w+.37,.19,.2);box(b,0xa05434,0,3.24,4.04,w+.48,.13,2.43).rotation.x=.184}
function jitter(col,v){return new T.Color(col).multiplyScalar(rnd(1-v,1+v)).getHex()}
for(let s of [-1,1]){for(let z of [-13,-3,10])home(s*21,z,-s*pi/2,rnd(8,11),rnd(3.2,4.11));home(8*s,21,pi,13);for(let z of [-24,-35,-46])home(s*21,z,-s*pi/2,10)}
function fence(x,z,a,w){let p=group(town,x,0,z);p.rotation.y=a;for(let j=0;j<=w;j+=2)box(p,timber,j, .57,0,.13,1.14,.16);for(let l of [.34,.86])box(p,pine,w/2,l,0,w,.09,.11)}
fence(-16,-17,-pi/2,14);fence(16,-17,-pi/2,14);bake(town)
const equipmentStart=obstacles.length,scaff=group(scene)
for(let s of [-1,1]){
for(let x of [2.7,5.4])for(let z of [-5.29,-4.28])box(scaff,timber,x*s,2.24,z,.13,4.48,.13)
for(let y of [1.98,3.61]){for(let z of [-5.27,-4.96,-4.65,-4.34])box(scaff,pine,4*s,y,z,3.12,.12,.29)
beam(scaff,timber,V(2.7*s,y-1.6,-4.28),V(5.4*s,y,-4.28),.094)}
wall(s*4,-4.82,3,1.23,3.9)}
const arch=[],archLoc=i=>{let a=(i+.5)*pi/13;return V(Math.cos(a)*1.99,2.98+Math.sin(a)*1.99,-6)}
for(let i=0;i<13;i++){let a=(i+.5)*pi/13,stoneMesh=group(scene);stoneMesh.position.copy(archLoc(i));stoneMesh.rotation.z=a-pi/2;let o=box(stoneMesh,i===6?0xe1bf88:jitter(0xdaba8e,.14),0,0,0,.48,i===6?.78:.61,.82)
let arr=o.geometry.clone();o.geometry=arr;let pos=arr.attributes.position;for(let k=0;k<pos.count;k++)pos.setX(k,pos.getX(k)*(1+pos.getY(k)*.3))
box(stoneMesh,0xb08762,0,.25,0,.514,.073,.866);arch.push(stoneMesh)}
for(let z of [-6.28,-5.64]){let pts=[];for(let j=0;j<=28;j++)pts.push(V(Math.cos(j*pi/28)*1.637,2.98+Math.sin(j*pi/28)*1.637,z));rope(scaff,timber,pts,.081)}
for(let x of [-1.44,1.44]){box(scaff,timber,x,1.91,-5.78,.15,3.82,.15);beam(scaff,pine,V(x,.6,-5.78),V(x*.22,4.42,-5.78),.096)}
box(scaff,timber,0,3.05,-5.74,3.2,.174,.18)
for(let j=0;j<8;j++)box(scaff,pine,2.5, .22+j*.42,-3.71-j*.109,.66,.074,.085)
for(let s of [-1,1])beam(scaff,timber,V(2.5+s*.35,.02,-3.64),V(2.5+s*.35,3.62,-4.56),.085)
wall(2.5,-4.04,.79,.62)
bake(scaff);const scaffStop=obstacles.length
const well=group(site,-9,0,2);cone(well,0x2b4544,0,.73,0,.78,.78,.03,32)
for(let k=0;k<4;k++)for(let j=0;j<15;j++){let a=(j+k*.5)*tau/15;box(well,jitter(stone,.27),Math.sin(a)*.88,.112+k*.222,Math.cos(a)*.88,.359,.213,.32).rotation.y=a}
for(let s of [-1,1])box(well,timber,s,1.36,0,.18,2.72,.2)
box(well,darkWood,0,2.65,0,2.54,.22,.25);segment(well,pine,V(-1.3,2.12,0),V(1.32,2.12,0),.12,.12)
wall(-9,2,2.32,2.1,2.4)
function pail(parent){let p=group(parent);cone(p,0x966742,0,0,0,.215,.161,.398)
for(let h of [-.142,.136])torus(p,metal,0,h,0,.189+h*.135,.018).rotation.x=pi/2
cone(p,0x4b8c98,0,.2,0,.198,.198,.012);rope(p,metal,[V(-.196,.15,0),V(0,.45,0),V(.196,.15,0)],.014);return bake(p)}
let bucket=pail(scene),waterCord=cone(scene,ropeColor,-9,1,2,.018,.018,1),mix=group(site,-4,0,.2)
for(let s of [-1,1]){box(mix,timber,0,.31,s*.6,2.43,.62,.13);box(mix,timber,s*1.15,.31,0,.12,.62,1.21)}
let mortar=box(scene,0xb59063,-4,.467,.2,2.17,.08,1.1),spade=group(scene);box(spade,pine,0,.37,0,.07,1.55,.07);box(spade,metal,0,-.34,0,.29,.26,.044);wall(-4,.2,2.43,1.35,.8)
function stackBricks(x,z,rows){let p=group(site,x,0,z);for(let j=0;j<rows;j++)for(let i=0;i<4;i++)for(let k=0;k<3;k++)box(p,jitter(red,.2),i*.43-.64,j*.152+.08,k*.26-.26,.41,.145,.249).rotation.y=rnd(-.043,.043);wall(x,z,1.73,.79,rows*.155)}
stackBricks(10,4,6);stackBricks(10.7,5.2,4);stackBricks(-6.4,-2.66,5);stackBricks(7.93,-7,5)
for(let j=0;j<12;j++){let z=-8+.24*(j%4);box(site,jitter(pine,.23),-10.1,.1+Math.floor(j/4)*.196,z,4.3,.19,.228)}
wall(-10.1,-7.62,4.3,1.08,.8)
const barrow=group(scene),cartBody=group(barrow),wheel=group(barrow,0,.33,-.54),load=group(barrow)
for(let s of [-1,1]){box(cartBody,timber,s*.28,.62,.36,.085,.096,2.05).rotation.x=-.218;box(cartBody,pine,s*.405,.827,0,.086,.39,1.17).rotation.z=-s*.18;box(cartBody,timber,s*.25,.34,.44,.079,.61,.1)}
box(cartBody,timber,0,.648,0,.87,.084,1.25)
for(let s of [-1,1])box(cartBody,pine,0,.84,s*.56,.84,.38,.08)
torus(wheel,darkWood,0,0,0,.292,.052).rotation.y=pi*.5;for(let i=0;i<5;i++)box(wheel,pine,0,0,0,.05,.62,.04).rotation.x=i*pi/5
for(let i=0;i<12;i++)box(load,jitter(red,.19),.19*(i%2?1:-1),.965+Math.floor(i/6)*.125,(Math.floor(i/2)%3-1)*.3,.365,.115,.255)
bake(wheel);bake(load);bake(cartBody)
const winch=group(site,5,0,-2.8)
for(let s of [-1,1]){box(winch,darkWood,s*.89,2.78,0,.175,5.56,.185);beam(winch,pine,V(s*.89,.01,.74),V(s*.89,2,0),.096)}
box(winch,timber,0,5.41,0,2.34,.2,.25);torus(winch,metal,0,5.11,0,.21,.064)
wall(5,-2.8,1.93,.63,5)
let platform=group(scene),lineA=cone(scene,ropeColor,5,2,-2.8,.023,.023,1),lineB=cone(scene,ropeColor,5,2,-2.8,.022,.022,1)
for(let s of [-1,1])for(let b of [-1,1])segment(platform,ropeColor,V(.66*s,0,.44*b),V(0,1,0),.017,.017)
box(platform,timber,0,0,0,1.38,.14,.96);bake(platform)
let winchLoad=group(platform);for(let j=0;j<12;j++)box(winchLoad,jitter(red,.2),.26*(j%3-1),.15+Math.floor(j/6)*.16,j%2?.217:-.217,.24,.15,.418);bake(winchLoad)
for(let j=0;j<6;j++){let a=j*tau/6;box(site,timber,-12+Math.cos(a)*.48,.53,3+Math.sin(a)*.48,.28,.94,.24)}
bake(site);const equipmentStop=obstacles.length
const actors=[person(0,0,10,pi),person(1,.94,5.8,0),person(2,-7.2,5.25,1.66),person(3,9.57,7,-1.57)],hero=actors[0]
const dust=group(scene);let chips=Array.from({length:25},()=>{let v=oval(dust,0xc8905f,0,0,0,.04,.04,.04,roughG);v.visible=false;return v})
function burst(pos){for(let obj of chips){obj.position.copy(pos);obj.visible=true;obj.userData.velocity=V(rnd(-1.25,1.25),rnd(.25,1.75),rnd(-1.25,1.25));obj.userData.life=rnd(.25,.7);obj.scale.setScalar(rnd(.018,.058))}}
function dustStep(dt){for(let a of chips)if(a.visible){a.userData.velocity.y-=dt*5.7;a.position.addScaledVector(a.userData.velocity,dt);a.userData.life-=dt;if(a.userData.life<0)a.visible=false}}
