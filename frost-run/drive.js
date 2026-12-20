// Coordinates in road pixels. Heading zero is north.
const STEP=1/120, GRID=312, R=76, EDGE=GRID*2+R, GATE_RADIUS=58
const {sin,cos,abs,atan2,hypot,round,min,max,sign,PI}=Math
const clamp=(v,l,h)=>max(l,min(h,v)), wrap=a=>atan2(sin(a),cos(a))
const near=v=>round(v/GRID)*GRID, dist=(p,q)=>hypot(p.x-q.x,p.y-q.y)
const loc=(x,y)=>({x,y})
function vehicle(x,y,id=0){
  return {x,y,id,a:0,vx:0,vy:-75,spin:0,slide:0,immune:0,hit:0}
}
function newRun(){
  let taps=[]
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    let x=i*GRID,y=j*GRID,k=(i+j)%2?1:-1
    if(i<2)taps.push(loc(x+133,y+49*k))
    if(j<2)taps.push(loc(i===0&&j===-1?16:x+49*k,y+175))
  }
  return {p:vehicle(0,0),time:0,hp:5,score:0,ends:'',cause:'',slips:0,
    cops:[vehicle(-19,106,1),vehicle(36,161,2)],taps,ice:[],
    goals:[[0,-1],[-2,-1],[2,-1],[1,2],[-1,2]].map(([x,y])=>loc(x*GRID,y*GRID)),
    exit:loc(0,-GRID*2),msg:'',until:0,events:[]}
}
function say(g,m){g.msg=m;g.until=g.time+1.45}
function target(g){
  return g.goals.reduce((a,b)=>!a||dist(b,g.p)<dist(a,g.p)?b:a,null)||g.exit
}
function drive(c,a,speed,grip,turn,dt){
  let delta=wrap(a-c.a)
  c.a+=clamp(delta,-turn*dt,turn*dt)
  let t=1-Math.exp(-dt*grip)
  c.vx+=(sin(c.a)*speed-c.vx)*t
  c.vy+=(-cos(c.a)*speed-c.vy)*t
}
function move(c,dt){
  c.x+=c.vx*dt;c.y+=c.vy*dt
  let dx=c.x-near(c.x),dy=c.y-near(c.y),limit=R-10,wall=EDGE-10
  let axis=abs(c.x)>wall?'x':abs(c.y)>wall?'y':
    min(abs(dx),abs(dy))>limit?(abs(dx)<abs(dy)?'x':'y'):null
  if(!axis)return false
  let v='v'+axis,hit=abs(c[v])>65
  c[axis]=abs(c[axis])>wall?sign(c[axis])*wall:near(c[axis])+sign(axis==='x'?dx:dy)*limit
  c[v]*=-.38
  return hit
}
// Route around buildings via the nearest visible junction.
function chase(c,p){
  const aim=(x,y)=>atan2(x-c.x,c.y-y)
  let x=near(c.x),y=near(c.y),tx=near(p.x),ty=near(p.y)
  if(dist(c,p)<125||x===tx&&abs(c.x-x)<63&&abs(p.x-tx)<63||
    y===ty&&abs(c.y-y)<63&&abs(p.y-ty)<63)return aim(p.x+p.vx*.09,p.y+p.vy*.09)
  let side=abs(c.x-x)>51,vert=abs(c.y-y)>51
  if(!vert&&tx!==x&&(side||ty===y||c.id%2))x+=sign(tx-x)*GRID
  else if(!side&&ty!==y)y+=sign(ty-y)*GRID
  else if(!side&&!vert&&tx===x&&ty===y)return aim(p.x,p.y)
  return aim(x,y)
}
function hurt(g,reason){
  let p=g.p
  if(p.hit>0)return
  p.hit=1.85;g.hp--;g.cause=reason
  g.events.push(['crash',p.x,p.y]);say(g,reason+'  −1')
  if(!g.hp)g.ends='wreck'
}
function update(g,input,dt=STEP){
  if(g.ends)return
  let p=g.p
  g.time+=dt
  g.ice=g.ice.filter(f=>f.end>g.time)
  p.hit=max(0,p.hit-dt)
  const slick=g.ice.some(f=>g.time>f.start+.58&&dist(f,p)<49)
  p.slide=slick? .35:max(0,p.slide-dt)
  const drift=input.brake
  drive(p,input.a??p.a,drift?83:137,p.slide?1.12:drift?2.65:5.4,drift?6.6:4.7,dt)
  if(move(p,dt))hurt(g,'撞上街墙')
  if(g.ends)return
  for(let t of g.taps)if((!t.ready||t.ready<g.time)&&dist(t,p)<20){
    t.ready=g.time+14
    g.ice.push({...t,start:g.time,end:g.time+8})
    g.events.push(['ice',t.x,t.y]);say(g,'冰面形成！')
  }
  for(let c of g.cops){
    c.immune-=dt
    if(c.immune<=0&&g.ice.some(f=>dist(c,f)<54)){
      c.spin=1.48;c.immune=3.6;g.slips++
      c.vx+=c.id%2?90:-90;c.vy*=1.18
      g.events.push(['ice',c.x,c.y]);say(g,'警车打滑 ×'+g.slips)
    }
    let d=dist(c,p)
    if(c.spin>0){
      c.a+=dt*(c.id%2?8:-8);c.spin-=dt
      c.vx*=1-dt*.9;c.vy*=1-dt*.9
    }else{
      let speed=119+g.score*2.8+(c.id===1?5:0)+clamp((d-90)*.18,0,69)
      drive(c,chase(c,p),speed,4.2,3.7,dt)
    }
    move(c,dt)
    d=dist(c,p)
    if(d<22&&c.spin<=0&&c.immune<=0){
      hurt(g,'遭警车撞击')
      let dx=(c.x-p.x)/(d||1),dy=(c.y-p.y)/(d||1)
      c.vx=dx*155;c.vy=dy*155;c.spin=.76;c.immune=1.5
      p.vx-=dx*42;p.vy-=dy*42
      if(g.ends)return
    }
    for(let b of g.cops)if(c.id>b.id&&dist(c,b)<24){
      let k=dt*12,dx=(c.x-b.x)*k,dy=(c.y-b.y)*k
      c.vx+=dx;b.vx-=dx;c.vy+=dy;b.vy-=dy
    }
  }
  let q=target(g)
  if(dist(q,p)<GATE_RADIUS){
    g.events.push(['gate',q.x,q.y])
    if(!g.goals.length){g.ends='escaped';return}
    g.goals.splice(g.goals.indexOf(q),1);g.score++
    say(g,g.score===5?'冲向金色出口！':'信标点亮  '+g.score+' / 5')
    if(g.score===2||g.score===4){
      let dx=near(p.x),dy=near(p.y)
      let candidates=[[1,0],[0,1],[-1,0],[0,-1]].map(([x,y])=>loc(dx+x*GRID,dy+y*GRID))
        .filter(c=>max(abs(c.x),abs(c.y))<EDGE)
      let spawn=candidates.sort((a,b)=>dist(b,p)-dist(a,p))[0]
      g.cops.push(vehicle(spawn.x,spawn.y,g.cops.length+1))
    }
  }
}
if(typeof module!=='undefined')module.exports={newRun,update,target,dist,GRID,STEP,EDGE}
