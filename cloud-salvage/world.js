/* All models use original geometry. Logical hook and cargo coordinates share one plane. */
function createWorld(canvas) {
  const T = THREE;
  const scene = new T.Scene();
  scene.fog = new T.Fog(0xbcd6d5, 48, 92);
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.75));
  renderer.setClearColor(0x000000,0);
  canvas.style.background='linear-gradient(#71aecc 0%,#f5d1ae 41%,#ffdfbc 54%,#b7ced2 75%,#799eaf 100%)';
  const camera = new T.OrthographicCamera(-15,15,11,-11,.1,160);
  const aim = new T.Vector3(0,-.1,0);
  camera.position.set(3.5,5.3,46); camera.lookAt(aim);
  scene.add(new T.HemisphereLight(0xfff3da,0x878eaa,2.05));
  const sun=new T.DirectionalLight(0xffdda8,2.9);
  sun.position.set(-12,18,14); scene.add(sun);
  const rim=new T.DirectionalLight(0xa4dbf5,1.2);rim.position.set(10,5,-8);scene.add(rim);
  const mats=new Map(), unit=new T.BoxGeometry(), ball=new T.SphereGeometry(1,16,12),
    stone=new T.IcosahedronGeometry(1,0), tube=new T.CylinderGeometry(1,1,1,16),
    cone=new T.ConeGeometry(1,1,8), wheel=new T.TorusGeometry(1,.12,8,28);
  function material(color){
    if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.78}));
    return mats.get(color);
  }
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  function mesh(parent,geo,color,x,y,z,w,h,d){
    const m=new T.Mesh(geo,material(color));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
  }
  const box=(p,c,x,y,z,w,h,d)=>mesh(p,unit,c,x,y,z,w,h,d);
  const oval=(p,c,x,y,z,w,h,d)=>mesh(p,ball,c,x,y,z,w,h,d);
  const cylinder=(p,c,x,y,z,r,h)=>mesh(p,tube,c,x,y,z,r,h,r);
  function rod(p,c,a,b,r){
    const v=new T.Vector3(...a), end=new T.Vector3(...b),delta=end.sub(v);
    const m=cylinder(p,c,v.x+delta.x/2,v.y+delta.y/2,v.z+delta.z/2,r,delta.length());
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m;
  }
  const brass=0xce914b, dark=0x334352,wood=0xa96545,cream=0xffe2ac,red=0xa64034;
  // Floating sandstone outcrops, a lighthouse and distant wind farms.
  const rotors=[];
  function island(x,y,z,s,beacon){
    const g=group(scene,x,y,z);g.scale.setScalar(s);
    mesh(g,stone,0x91857f,0,-1.35,0,3.4,2.8,2);
    mesh(g,stone,0xbbb09a,.2,-.48,0,3.8,1.3,2.2);
    oval(g,0x889f83,0,.12,0,3.3,.42,1.86);
    for(let i=0;i<4;i++){
      const xx=-2.3+i*.63,zz=-.4+Math.sin(i*5)*.45;
      cylinder(g,wood,xx,.6,zz,.08,.8);mesh(g,cone,0x547e76,xx,1.12,zz,.37,1.14,.37);
    }
    if(beacon){
      cylinder(g,cream,1.1,1.6,0,.58,2.9);cylinder(g,red,1.1,2,0,.59,.56);
      cylinder(g,dark,1.1,3.05,0,.77,.19);cylinder(g,0xffc66c,1.1,3.39,0,.44,.54);
      mesh(g,cone,red,1.1,3.88,0,.8,.54,.8);
    }else{
      cylinder(g,cream,1,1.3,0,.38,2.3);
      const fan=group(g,1,2.36,.43);rotors.push(fan);
      for(let i=0;i<4;i++){const arm=group(fan);arm.rotation.z=i*Math.PI/2;
        rod(arm,wood,[0,0,0],[0,1.52,0],.045);box(arm,cream,.15,.98,0,.34,.92,.065);}
    }
  }
  island(-10,-.4,-14,1.28,true);island(11,1,-22,1.48,false);island(-18,-5,-27,2,false);
  island(5,-6,-35,1.2,true);
  const clouds=[];
  for(let i=0;i<26;i++){
    const x=((i*19)%61)-30,y=((i*7)%20)-11,z=-9-(i*13)%32;
    const g=group(scene,x,y,z);clouds.push(g);g.userData.x=x;
    for(let k=0;k<4;k++)oval(g,i%3?0xf5e5d7:0xe2dbd8,k*1.16-1.8,Math.sin(k)*.45,0,1.65,.64+(k%2)*.32,1.1);
  }
  const ship=group(scene,0,3.35,-.6);
  // Cabin and gas envelope sit behind the open winch deck.
  oval(ship,0x5b4545,-1,.05,-.65,4,.72,1.25);
  oval(ship,wood,-1,.31,-.65,4.16,.46,1.34);
  box(ship,0xd8a56b,-1,.54,-.65,7.35,.16,2.12);
  for(let i=0;i<12;i++)box(ship,0xac784d,-4.42+i*.62,.627,-.65,.026,.016,2);
  for(let i=0;i<5;i++)oval(ship,brass,-3.55+i*1.18,.18,.53,.105,.105,.05);
  const balloon=group(ship,-3.25,3.3,-2.75);balloon.rotation.z=.075;
  oval(balloon,0xd68c5c,0,0,0,3.48,1.28,1.35);
  for(const x of [-2.3,-1.15,0,1.15,2.3]){
    const r=Math.sqrt(1-(x/3.48)**2);
    const belt=mesh(balloon,wheel,0xbb7549,x,0,0,1.30*r,1.27*r,.32);belt.rotation.y=Math.PI/2;
  }
  for(const x of [-5.2,-1.55])rod(ship,0x795c4f,[x,2.85,-2.2],[x+.65,.64,-1],.043);
  box(ship,0x5e8e87,-3,.99,-.8,1.65,.7,1.12);
  box(ship,cream,-3,1.4,-.8,1.86,.15,1.28);
  const prop=group(ship,-5.04,.6,-.75);for(let i=0;i<3;i++){
    const blade=group(prop);blade.rotation.z=i*2*Math.PI/3;oval(blade,brass,0,.47,0,.15,.52,.08);
  }
  // Articulated mechanic: tied-back dark hair, rolled rust sleeves and a spanner belt.
  const hero=group(ship,.9,.63,.17);hero.rotation.y=-.32;hero.scale.setScalar(1.35);
  const skin=0xe9aa7f,hair=0x302b30,coat=0xb6503b,trousers=0x854937;
  for(const x of [-.21,.21]){
    oval(hero,dark,x,.14,.10,.22,.145,.32);
    oval(hero,trousers,x,.56,0,.195,.49,.20);
  }
  const upper=group(hero,0,.91,0);
  oval(upper,coat,0,.44,0,.44,.56,.267);
  box(upper,0xe5ab6e,0,.51,.248,.05,.61,.028);
  oval(upper,0x503c35,0,.06,0,.425,.105,.278);
  box(upper,brass,.03,.06,.27,.16,.105,.055);box(upper,wood,-.38,.02,.06,.18,.26,.22);
  rod(upper,0x9aa7a5,[-.42,-.15,.2],[-.37,.16,.22],.038);
  cylinder(upper,skin,0,.96,0,.14,.23);
  const head=group(upper,0,1.23,0);
  oval(head,skin,0,0,0,.335,.385,.30);
  oval(head,hair,-.015,.19,-.035,.354,.255,.312);
  oval(head,hair,-.08,.105,-.30,.22,.22,.19);
  oval(head,hair,-.13,-.08,-.39,.14,.23,.13);
  const fringe=oval(head,hair,-.155,.125,.216,.18,.119,.1);fringe.rotation.z=.42;
  for(const x of [-.138,.138]){
    oval(head,0x322b2b,x,-.005,.282,.035,.043,.02);
    box(head,hair,x,.064,.278,.094,.021,.024);
    oval(head,skin,x*2.4,-.025,-.008,.065,.09,.06);
  }
  oval(head,skin,0,-.06,.296,.064,.074,.065);
  const arms=[];
  for(const side of [-1,1]){
    const arm=group(upper,side*.37,.75,0);arms.push(arm);
    rod(arm,coat,[0,0,0],[side*.12,-.31,.09],.155);
    rod(arm,0xe18d64,[side*.12,-.28,.09],[side*.11,-.36,.13],.15);
    rod(arm,skin,[side*.11,-.37,.13],[side*.11,-.48,.35],.103);
    oval(arm,skin,side*.11,-.48,.36,.122,.12,.13);
  }
  const winch=group(ship,-.28,.52,.72);
  box(winch,dark,0,.23,0,.88,.47,.54);
  const spool=mesh(winch,wheel,brass,0,.56,.27,.38,.38,.38);
  for(let i=0;i<3;i++){const spoke=box(spool,brass,0,0,0,.09,1.85,.1);spoke.rotation.z=i*Math.PI/3;}
  rod(ship,brass,[-.36,.7,.76],[0,-.51,.6],.075);
  const cable=cylinder(scene,0x51474a,0,0,0,.043,1);
  const claw=group(scene);oval(claw,brass,0,0,0,.14,.14,.14);
  for(const side of [-1,1]){
    rod(claw,dark,[side*.08,0,0],[side*.27,-.22,0],.063);
    rod(claw,brass,[side*.27,-.22,0],[side*.15,-.36,0],.067);
  }
  const objects=new Map();
  function buildCargo(index){
    const g=group(scene);
    if(index===0){
      oval(g,0xb46d4d,0,-.03,0,.48,.42,.33);
      box(g,0xe1ae74,0,.17,.17,.75,.28,.25);box(g,brass,0,.06,.324,.12,.16,.05);
      mesh(g,wheel,0x715548,0,.42,0,.15,.12,.15);
    }else if(index===1){
      box(g,0xf8c879,0,0,0,1.02,.63,.32);
      for(const x of [-.37,.37])box(g,0xb87531,x,0,0,.073,.66,.35);
      rod(g,0xb47746,[-.5,.28,.17],[0,-.02,.18],.018);
      rod(g,0xb47746,[0,-.02,.18],[.5,.28,.17],.018);
      oval(g,red,0,-.03,.20,.13,.13,.043);
    }else{
      box(g,0x4e7180,0,0,0,.96,.57,.55);
      for(let k=0;k<3;k++){cylinder(g,0x929c98,-.29+k*.26,.35,0,.092,.25);}
      mesh(g,wheel,brass,.21,-.04,.31,.28,.28,.32);
      oval(g,dark,.21,-.04,.33,.1,.1,.07);
    }
    return g;
  }
  const sx=x=>(x-270)/31,sy=y=>6.62-y/31;
  const axis=new T.Vector3(0,1,0), delta=new T.Vector3(),anchor=new T.Vector3(0,sy(117),0);
  let lastW=0,lastH=0;
  function render({cargo,caught,tip,phase,mode,elapsed:t,types}){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    if(w!==lastW||h!==lastH){
      lastW=w;lastH=h;renderer.setSize(w,h,false);
      const half=Math.max(10.8,9.65*h/w);
      camera.top=half;camera.bottom=-half;camera.right=half*w/h;camera.left=-camera.right;camera.updateProjectionMatrix();
    }
    const busy=phase==='haul'&&mode==='playing';
    ship.rotation.z=.008*Math.sin(t*1.25);upper.rotation.x=busy?.14:.025*Math.sin(t*2);
    head.rotation.y=-.22+Math.sin(t*.95)*.13;head.rotation.x=.14+.07*Math.sin(t*1.4);
    arms.forEach((arm,i)=>{arm.rotation.x=-.40+(busy?.47:.09)*Math.sin(t*(busy?7:1.7)+i*Math.PI);});
    spool.rotation.z=t*(busy?5:.36);prop.rotation.z=t*6;
    rotors.forEach(f=>f.rotation.z=t*.38);
    clouds.forEach((g,i)=>g.position.x=g.userData.x+Math.sin(t*.06+i)*1.2);
    for(const [item,g] of objects)if(!cargo.includes(item)){scene.remove(g);objects.delete(item);}
    for(const item of cargo){
      if(!objects.has(item))objects.set(item,buildCargo(types.indexOf(item.type)));
      const g=objects.get(item),held=item===caught;
      g.position.set(sx(held?tip.x:item.x),sy(held?tip.y:item.y)+(held?-.53:.05*Math.sin(t+item.x)),0);
      g.rotation.y=.20+.27*Math.sin(t*.8+item.x);g.rotation.z=.075*Math.sin(t+item.y);
    }
    claw.position.set(sx(tip.x),sy(tip.y),0);
    delta.copy(claw.position).sub(anchor);
    cable.position.copy(anchor).addScaledVector(delta,.5);cable.scale.y=delta.length();
    cable.quaternion.setFromUnitVectors(axis,delta.normalize());
    renderer.render(scene,camera);
  }
  return {render};
}
