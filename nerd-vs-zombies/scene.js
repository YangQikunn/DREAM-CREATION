'use strict';
function libraryScene(canvas){
  const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,140);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  scene.background=new T.Color(0x253646);scene.fog=new T.FogExp2(0x293748,.026);
  scene.add(new T.HemisphereLight(0xffeecf,0x899ba4,2));
  const sun=new T.DirectionalLight(0xffcf95,2.4);sun.position.set(-5,12,8);scene.add(sun);
  const fill=new T.DirectionalLight(0x80cfef,1.4);fill.position.set(5,7,-8);scene.add(fill);
  const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,9),ring=new T.TorusGeometry(1,.19,6,20);
  const mats=new Map(),batches=new Map(),stamp=new T.Object3D();
  function mat(c){if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.78}));return mats.get(c);}
  function grp(p,x=0,y=0,z=0){const g=new T.Group();p.add(g);g.position.set(x,y,z);return g;}
  function part(p,g,c,x,y,z,w,h,d){const m=new T.Mesh(g,mat(c));p.add(m);m.position.set(x,y,z);m.scale.set(w,h,d);return m;}
  const box=(p,...v)=>part(p,cube,...v),oval=(p,...v)=>part(p,sphere,...v);
  // Batch the fixed shelves, books, mosaic, and leaded windows by material.
  function tile(c,x,y,z,w,h,d){
    if(!batches.has(c))batches.set(c,[]);
    stamp.position.set(x,y,z);stamp.scale.set(w,h,d);stamp.updateMatrix();
    batches.get(c).push(stamp.matrix.clone());
  }
  const gold=0xd6aa60,oak=0x805037,teal=0x315e63,stone=0xa7a397;
  tile(0x506068,0,-.24,-1,22,.46,28);
  for(let row=0;row<13;row++)for(let col=0;col<9;col++)
    tile((col+row)%2?0x88918c:0x768483,col*2-8,.005,row*2-13,1.97,.025,1.97);
  for(const x of [-3.4,0,3.4]){
    tile(teal,x,.034,-1,2.75,.035,23);
    for(const off of [-1.22,1.22])tile(gold,x+off,.058,-1,.045,.018,23);
  }
  tile(0xf6c36d,0,.084,6.8,10.2,.025,.16);
  tile(0x535a61,0,3.8,-14.3,22,7.6,.65);
  const colors=[0x9d514b,0x538286,0xb88a56,0x596881,0x718065];
  for(const side of [-1,1])for(let i=0;i<5;i++){
    const x=side*7.5,z=-11+i*4;
    tile(oak,x,1.8,z,1.3,3.6,3.45);
    for(let j=0;j<4;j++){
      tile(0xc5945c,x-side*.3,.38+j*.83,z,1,.13,3.54);
      for(let b=0;b<8;b++){const h=.42+((i+b*3+j)%4)*.07;
        tile(colors[(b+i+j)%5],x-side*.7,.46+j*.83+h/2,z-1.4+b*.39,.42,h,.29);}
    }
    tile(stone,side*8.5,3.3,z-1.92,.8,6.6,.7);
    tile(gold,side*8.5,5.9,z-1.92,1,.18,.95);
  }
  for(let i=-3;i<=3;i++){
    const x=i*2.6;
    tile(0x2d414d,x,4.1,-13.89,2.24,5.9,.2);
    tile(i%2?0x82b5b6:0xe7b77b,x,4.3,-13.74,1.82,4.65,.12);
    tile(oak,x,4.3,-13.62,.1,4.7,.08);tile(oak,x,4.6,-13.62,1.9,.12,.08);
  }
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const z=-9+7*i,x=side*5.7;
    tile(0x554944,x,1.18,z,.11,2.36,.11);
    tile(gold,x,.14,z,.5,.22,.5);tile(0xffdc91,x,2.45,z,.46,.60,.46);
    tile(oak,x,2.81,z,.59,.12,.59);
  }
  for(const [c,matrices] of batches){
    const m=new T.InstancedMesh(cube,mat(c),matrices.length);
    matrices.forEach((v,i)=>m.setMatrixAt(i,v));scene.add(m);
  }
  const clock=grp(scene,0,6.5,-13.36);
  oval(clock,gold,0,0,0,.82,.82,.12);oval(clock,0x273942,0,0,.1,.70,.70,.06);
  box(clock,0xffde97,0,.19,.2,.055,.46,.05);box(clock,0xffde97,.13,.04,.2,.32,.055,.05);
  const shadowGeo=new T.CircleGeometry(1,22),shadowMat=new T.MeshBasicMaterial({color:0x293b41,transparent:true,opacity:.33,depthWrite:false});
  function actor(kind){
    const hero=kind==='hero',heavy=kind==='heavy',runner=kind==='runner';
    const root=grp(scene),body=grp(root),skin=hero?0xe0a879:heavy?0x83a49e:0xa4ba87;
    const jacket=hero?0xd48b45:heavy?0x745375:runner?0xa35a4c:0x4d7976;
    const shadow=new T.Mesh(shadowGeo,shadowMat);root.add(shadow);shadow.rotation.x=-Math.PI/2;shadow.scale.set(.64,.44,1);shadow.position.y=.085;
    const legs=[],arms=[];
    for(const s of [-1,1]){
      const leg=grp(body,s*.21,.75,0);legs.push(leg);
      box(leg,0x354451,0,-.30,0,.31,.63,.35);box(leg,0x393737,0,-.64,.06,.34,.18,.49);
      const arm=grp(body,s*.45,1.48,.02);arms.push(arm);
      box(arm,jacket,0,-.19,0,.25,.42,.30);oval(arm,skin,0,-.44,.03,.13,.17,.13);
    }
    box(body,jacket,0,1.13,0,.76,.85,.44);box(body,hero?0xffdfa8:0x35495a,0,1.25,.23,.14,.60,.05);
    const head=grp(body,0,1.91,0);box(head,skin,0,0,0,.68,.65,.54);
    box(head,hero?0x353237:0x515842,0,.31,-.015,.72,.20,.57);
    box(head,hero?0x353237:0x515842,-.19,.21,.24,.36,.15,.13);
    for(const s of [-1,1]){
      if(hero)part(head,ring,0x28323d,s*.167,.035,.283,.132,.115,.12);
      box(head,hero?0x28323d:0xffdf78,s*.165,.03,.286,.071,.067,.028);
    }
    if(hero){box(head,0x28323d,0,.038,.29,.12,.035,.03);box(body,teal,0,1.25,-.31,.57,.63,.29);}
    else{box(head,0x565748,.04,-.16,.28,.28,.06,.02);arms.forEach(a=>a.rotation.x=-1);}
    if(heavy)root.scale.set(1.33,1.27,1.28);
    if(runner)root.scale.setScalar(.88);
    return {root,body,arms,legs};
  }
  function book(parent,color){
    const g=grp(parent);box(g,0xf8e4b5,0,0,0,.56,.13,.72);
    for(const y of [-.086,.086])box(g,color,0,y,0,.62,.046,.78);
    box(g,gold,-.26,0,0,.07,.21,.77);return g;
  }
  const player=actor('hero');const held=book(player.arms[1],0x9c4243);held.position.set(0,-.46,.18);
  const foes=new Map(),shots=new Map(),tints=[0xb8464b,0x3b9897,0x7164b6,0xd59139];
  function sync(map,items,create,update){
    const live=new Set(items);
    for(const [item,obj] of map)if(!live.has(item)){scene.remove(obj.root);map.delete(item);}
    items.forEach(item=>{if(!map.has(item))map.set(item,create(item));update(map.get(item),item);});
  }
  let width=0,height=0;
  function draw(s,t){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.position.set(w<h?2.3:7,w<h?16:11,w<h?23:16);
      camera.fov=w<h?48:42;camera.lookAt(0,.55,-1.9);camera.updateProjectionMatrix();}
    player.root.position.set(s.playerX,.08,6);
    player.root.rotation.y=s.mode==='intro'?.3:Math.PI;
    const kick=Math.max(0,1-s.sinceShot*5);
    player.arms[1].rotation.x=-.65-kick*1.6;player.arms[0].rotation.x=-.5;
    held.scale.setScalar(1+(s.level[0]-1)*.19);
    held.children[1].material=held.children[2].material=mat(tints[s.level[0]-1]);
    sync(foes,s.foes,e=>actor(e.kind),(a,e)=>{
      a.root.position.set((e.lane-1)*3.4,.09,e.z);
      const k=Math.sin(t*(e.kind==='runner'?9:5)+e.offset);
      a.body.position.y=.06*Math.abs(k);a.body.rotation.z=k*.045;
      a.legs[0].rotation.x=k*.48;a.legs[1].rotation.x=-k*.48;
      a.arms[0].rotation.x=-1.1+k*.19;a.arms[1].rotation.x=-1.1-k*.19;
      a.body.rotation.x=e.flash>0?-.18:0;
    });
    sync(shots,s.shots,b=>({root:book(scene,tints[b.power-1])}),(o,b)=>{
      o.root.position.set((b.lane-1)*3.4,1.28,b.z);o.root.rotation.y=t*14;
      o.root.scale.setScalar(1+.18*(b.power-1));});
    renderer.render(scene,camera);
  }
  return {draw};
}
