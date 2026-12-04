'use strict';
function golfScene(canvas){
 const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(41,1,.1,220);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 scene.fog=new T.FogExp2(0xbfdcd8,.014);
 const sky=new T.Mesh(new T.SphereGeometry(145,36,18),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 uniforms:{top:{value:new T.Color(0x78b6ce)},low:{value:new T.Color(0xffe2b2)}},
 vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 dir;uniform vec3 top,low;void main(){vec3 n=normalize(dir);float t=smoothstep(-.12,.64,n.y);float d=distance(n,normalize(vec3(-.55,.26,-.79)));vec3 c=mix(low,top,t)+vec3(1.,.68,.23)*(.30*exp(-6.*d)+.78*(1.-smoothstep(.068,.075,d)));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'}));scene.add(sky);
 scene.add(new T.HemisphereLight(0xfff1da,0xb7ccb7,1.64));
 const sun=new T.DirectionalLight(0xffe2ac,2.25);sun.position.set(-13,20,8);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-13,right:13,top:16,bottom:-16,near:.5,far:65});sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.022;scene.add(sun);
 const unit=new T.BoxGeometry(),ballGeom=new T.SphereGeometry(1,20,14),cyl=new T.CylinderGeometry(1,1,1,20),cone=new T.ConeGeometry(1,1,9),rock=new T.IcosahedronGeometry(1,0),ring=new T.TorusGeometry(1,.072,7,32),materials=new Map();
 function material(color){if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.82}));return materials.get(color);}
 function group(p,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;}
 function shape(p,geo,col,x,y,z,w,h,d){
   const m=new T.Mesh(geo,typeof col==='object'?col:material(col));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m;
 }
 const box=(p,...v)=>shape(p,unit,...v),oval=(p,...v)=>shape(p,ballGeom,...v);
 function stick(p,col,a,b,r){const m=shape(p,cyl,col,0,0,0,r,1,r);poseStick(m,new T.Vector3(...a),new T.Vector3(...b));return m;}
 const up=new T.Vector3(0,1,0),diff=new T.Vector3();
 function poseStick(m,a,b){diff.subVectors(b,a);m.position.copy(a).addScaledVector(diff,.5);m.scale.y=diff.length();m.quaternion.setFromUnitVectors(up,diff.normalize());}
 let seed=9817;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
 // Batch coastal scenery into instanced meshes by material and silhouette.
 const batches=new Map(),stamp=new T.Object3D();
 function place(geo,col,x,y,z,w,h,d,rotation=0){
   const key=geo.uuid+col;if(!batches.has(key))batches.set(key,{geo,col,poses:[]});
   stamp.position.set(x,y,z);stamp.scale.set(w,h,d);stamp.rotation.set(0,rotation,0);stamp.updateMatrix();batches.get(key).poses.push(stamp.matrix.clone());
 }
 const sea=box(scene,0x56aeb2,0,-2.32,0,160,.18,155);sea.receiveShadow=true;
 for(let i=0;i<155;i++)place(unit,i%2?0x90cfc5:0x76c0bd,(rand()-.5)*109,-2.215,(rand()-.65)*98,.5+rand()*3,.012,.025+rand()*.08);
 for(let i=0;i<18;i++){let x=-57+i*7,z=-38-rand()*24;place(rock,0x7ca8a3,x,-2.9,z,9+rand()*6,5+rand()*10,7+rand()*5,rand()*5);}
 function island(x,z,w,h,d){place(rock,0xb08c71,x,-1.6,z,w,h,d,.15);place(ballGeom,0x94ae76,x,h*.42-1.25,z,w*.92,.53,d*.88);}
 function tree(x,y,z,s){
   place(cyl,0x886e52,x,y+s*.53,z,.10*s,1.1*s,.10*s);
   place(cone,0x416f5a,x,y+1.15*s,z,.63*s,1.5*s,.63*s);
   place(cone,0x59866b,x,y+1.68*s,z,.46*s,1.29*s,.46*s);
 }
 island(-12,-15,6.5,5,5.5);island(19,-23,13,7,7);island(-26,-10,8,6,8);
 for(let i=0;i<23;i++){const x=14+rand()*11,z=-25+rand()*4;tree(x,1.9,z,.7+rand()*1.4);}
 for(let i=0;i<8;i++)tree(-16+rand()*3,1,-16+rand()*3,1+rand()*.6);
 const lh=group(scene,-10.7,1,-15);
 for(let i=0;i<5;i++)shape(lh,cyl,i%2?0xc16649:0xffe5bb,0,.54+i*1.04,0,.89-i*.066,1.06,.89-i*.066);
 shape(lh,cyl,0x385e5e,0,5.15,0,.95,.18,.95);shape(lh,cyl,0xffce79,0,5.66,0,.55,.92,.55);
 for(let i=0;i<6;i++)box(lh,0x52645b,.54*Math.sin(i*Math.PI/3),5.66,.54*Math.cos(i*Math.PI/3),.055,.96,.055);
 shape(lh,cone,0xad5340,0,6.4,0,.96,.72,.96);
 for(let i=0;i<3;i++){
   const x=9+i*3.4,z=-18-i*1.7;
   place(unit,0xf1d9ae,x,1.95,z,1.65,1.65,1.7);
   const roof=shape(scene,cone,0xb77055,x,3.12,z,1.52,.98,1.52);roof.rotation.y=.5;
 }
 function boat(x,z,s){
   const g=group(scene,x,-2.05,z);g.scale.setScalar(s);
   oval(g,0xba7450,0,0,0,.51,.20,1.27);box(g,0x916e50,0,1.12,0,.054,2.25,.054);
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([0,2.22,0,0,.36,0,0,.36,.96],3));geo.computeVertexNormals();
   const sail=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xffe4ae,side:T.DoubleSide}));g.add(sail);g.rotation.y=-.65;return g;
 }
 const boats=[boat(11,-5,1.28),boat(-16,-2,1)];
 // Cliff rim, stone foundation, shell-coloured coping and striped putting turf.
 box(scene,0xbd9472,0,-1.10,0,11.2,1.93,18.1);box(scene,0xdbbb8b,0,-.18,0,10.92,.30,17.93);
 for(let i=0;i<58;i++){
   const side=i%2===0,sign=i%4<2?-1:1,x=side?sign*5.46:(rand()-.5)*11,z=side?(rand()-.5)*18:sign*8.96;
   place(rock,i%3?0xb89678:0xd0ab84,x,-1.34,z,.63+rand()*.55,.57+rand(),.65+rand()*.45,rand()*5);
 }
 for(let i=0;i<17;i++){const m=box(scene,i%2?0x72a56e:0x78aa71,0,-.045,i-8,10,.09,1);m.receiveShadow=true;}
 for(const sign of [-1,1]){
   box(scene,0xdab785,sign*5.15,.115,0,.30,.24,17.55).receiveShadow=true;
   box(scene,0xe2c597,0,.115,sign*8.65,10,.24,.30).receiveShadow=true;
 }
 for(const b of batches.values()){const m=new T.InstancedMesh(b.geo,material(b.col),b.poses.length);b.poses.forEach((pose,i)=>m.setMatrixAt(i,pose));scene.add(m);}
 const cup=group(scene);shape(cup,cyl,0x27463a,0,.013,0,.43,.019,.43);
 const lip=shape(cup,ring,0xa5bb90,0,.019,0,.44,.44,.27);lip.rotation.x=Math.PI/2;
 stick(cup,0xf8e5b4,[.25,0,0],[.25,2,0],.027);
 const flag=group(cup,.25,1.99,0);const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,-.46,0,.78,-.17,.03],3));fg.computeVertexNormals();
 flag.add(new T.Mesh(fg,new T.MeshStandardMaterial({color:0xcf643d,side:T.DoubleSide})));
 const obstacles=group(scene),guide=group(scene),dots=[];
 for(let i=0;i<23;i++)dots.push(oval(guide,0xffefb0,0,.044,0,.046,.019,.046));
 const ball=oval(scene,0xfff8e1,0,.15,0,.15,.15,.15);ball.castShadow=true;
 // Character stands beside the ball. The club and both hands use the same animated grip.
 const golfer=group(scene),doll=group(golfer,-.84,0,0),jacket=0x795e48,jeans=0x585952,skin=0xd19974,hair=0x302c2c;
 for(const z of [-.215,.215]){
   const boot=oval(doll,0x373735,.052,.115,z,.225,.12,.15);
   stick(doll,jeans,[0,.22,z],[-.035,.64,z*.95],.132);
   stick(doll,jeans,[-.035,.62,z*.95],[-.09,.97,z*.87],.149);
 }
 const torso=group(doll,-.09,.88,0);torso.rotation.z=-.115;
 oval(torso,jacket,0,.35,0,.238,.48,.34);
 box(torso,0x413d38,.212,.41,0,.045,.59,.105);
 for(const z of [-.155,.155]){const lapel=box(torso,0x926e50,.206,.62,z,.056,.25,.11);lapel.rotation.x=z>0?-.23:.23;}
 oval(torso,0x443e34,.005,.014,0,.224,.075,.316);
 shape(torso,cyl,skin,.022,.83,0,.112,.22,.112);
 const head=group(torso,.055,1.045,0);
 oval(head,skin,0,0,0,.235,.295,.229);oval(head,hair,-.039,.142,0,.259,.218,.239);
 for(let i=0;i<6;i++){const h=oval(head,hair,-.03+i*.033,.105+(i%2)*.018,.196-i*.063,.13,.16,.085);h.rotation.z=.52;}
 oval(head,hair,-.173,-.025,0,.105,.198,.219);
 for(const z of [-.106,.106]){
   oval(head,0x392e29,.207,.006,z,.016,.028,.025);
   box(head,hair,.209,.067,z,.021,.019,.077);
   oval(head,skin,-.035,-.018,z*2.11,.055,.077,.036);
 }
 oval(head,skin,.225,-.055,0,.057,.049,.042);
 const arms=[-1,1].map(s=>({s,sleeve:shape(doll,cyl,jacket,0,0,0,.097,1,.097),fore:shape(doll,cyl,0x906d50,0,0,0,.078,1,.078),hand:oval(doll,skin,0,0,0,.078,.082,.073)}));
 const club=group(golfer);stick(club,0x606e69,[0,0,0],[.24,-.91,0],.025);
 stick(club,0x493f36,[0,0,0],[.063,-.25,0],.044);
 box(club,0x536b68,.25,-.91,.012,.25,.10,.10);
 golfer.traverse(o=>{if(o.isMesh)o.castShadow=true;});
 const A=new T.Vector3(),E=new T.Vector3(),G=new T.Vector3();
 function animateGolfer(s,t){
   golfer.position.set(s.stance.x,0,s.stance.z);golfer.rotation.y=-s.angle;
   let swing=0;
   if(s.phase==='swing'){
     const f=s.timer/.76;swing=f<.52?-.74*Math.sin(f/.52*Math.PI/2):-.74+1.55*Math.sin((f-.52)/.48*Math.PI/2);
   }else if(s.phase==='rolling')swing=.79*Math.exp(-s.timer*4);
   const cheer=s.phase==='holed'||s.phase==='done'?1:0;
   torso.rotation.z=cheer?0:-.115;head.rotation.z=cheer?.10:-.16;head.rotation.y=cheer?-.42:-.13;
   club.position.set(-.25,.99,.13);club.rotation.x=swing;
   for(const arm of arms){
     const sign=arm.s;A.set(-.05,1.51,sign*.27);
     G.set(.59+.025*sign,.97+sign*.045,.13+.16*Math.sin(swing));
     if(cheer&&sign===1)G.set(.15,2.15,.43);
     E.set((A.x+G.x)/2-.055,(A.y+G.y)/2-.07,(A.z+G.z)/2+sign*.11);
     poseStick(arm.sleeve,A,E);poseStick(arm.fore,E,G);arm.hand.position.copy(G);
   }
 }
 let current=null;
 function configure(c){
   current=c;obstacles.clear();cup.position.set(c.cup[0],0,c.cup[1]);
   for(const [x,z,w,d] of c.rails){
     box(obstacles,0xbc8c66,x,.23,z,w,.46,d).castShadow=true;
     box(obstacles,0xe2bf8e,x,.475,z,w+.03,.03,d+.03);
   }
   for(const [x,z,rx,rz] of c.sand){shape(obstacles,cyl,0xe0bb79,x,.012,z,rx,.02,rz).receiveShadow=true;}
 }
 const focus=new T.Vector3(),look=new T.Vector3(),camTarget=new T.Vector3(),orbit=new T.Vector3();let lastW=0,lastH=0,first=true;
 function draw(s,t,dt){
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
   if(w!==lastW||h!==lastH){lastW=w;lastH=h;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
   const c=courses[s.hole];if(current!==c)configure(c);
   animateGolfer(s,t);ball.position.set(s.ball.x,s.phase==='sink'?.15-Math.min(.35,s.timer*.7):.15,s.ball.z);
   ball.visible=!['holed','done'].includes(s.phase);flag.rotation.y=.15*Math.sin(t*2);
   boats.forEach((b,i)=>{b.position.y=-2.05+.055*Math.sin(t+i);b.rotation.z=.035*Math.sin(t+i);});
   guide.visible=s.phase==='aim';
   if(guide.visible){
     const preview={...s.ball};launch(preview,s.angle,s.power);
     for(let i=0;i<dots.length;i++){
       let stopped=false;for(let j=0;j<4;j++){if(roll(preview,c,1/120)!=='roll'){stopped=true;break;}}
       dots[i].position.set(preview.x,.045,preview.z);dots[i].visible=!stopped;
     }
   }
   const narrow=w/h<1.13;
   if(s.phase==='intro'){
     focus.set(s.stance.x-.59,1.07,s.stance.z);camTarget.copy(focus).add(orbit.set(4.4,1.63,3.4).multiplyScalar(narrow?1.1:1.22));
   }else if(s.phase==='holed'||s.phase==='done'){
     focus.set(s.stance.x-.48,1.19,s.stance.z);camTarget.copy(focus).add(orbit.set(4.7,1.4,3.2));
   }else if(s.overview){focus.set(0,0,0);camTarget.set(0,22*(narrow?1.28:1),11);}
   else if(s.phase==='rolling'||s.phase==='sink'){
     focus.set(s.ball.x*.82,.20,s.ball.z-.65);camTarget.copy(focus).add(orbit.set(2.8,5.4,6.5));
   }else{
     const dx=Math.sin(s.angle),dz=-Math.cos(s.angle);
     focus.set(s.stance.x+dx*1.7,.35,s.stance.z+dz*1.7);
     camTarget.copy(focus).add(orbit.set(-dx*7.4-dz*1.5,5.25,-dz*7.4+dx*1.5).multiplyScalar(narrow?1.15:1));
   }
   const k=first?1:1-Math.exp(-dt*4);camera.position.lerp(camTarget,k);look.lerp(focus,k);camera.lookAt(look);first=false;
   renderer.render(scene,camera);
 }
 return {draw};
}
