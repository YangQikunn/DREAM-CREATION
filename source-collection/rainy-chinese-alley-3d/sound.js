import {distance,duration,stepLength,tour} from './motion.js'

// A roof drip, its wavefront and its sound all use the same impact clock.
export const sources=[
 [1.578,-6.697,2.136,1.81,3.47],[1.713,-6.537,2.136,.737,2.823],[1.917,-6.302,2.136,2.64,4.19],
 [-.367,-3.806,0,.406,2.749],[.355,-5.04,0,2.26,3.64],[-.167,-9.208,0,1.288,2.941],
 [.164,-13.876,0,1.469,3.256],[-.589,-15.54,0,.32,3.81]
]
export function dropAge(t,i){
 const [, ,h,start,period]=sources[i]
 const air=Math.sqrt(h/4.905)
 return (t-start+air+period)%period-air
}
async function layer(ctx){
 const load=async name=>{
  const r=await fetch('./audio/'+name)
  if(!r.ok)throw Error(name+' '+r.status)
  return ctx.decodeAudioData(await r.arrayBuffer())
 }
 const [air,foley]=await Promise.all(['air.mp3','foley.wav'].map(load))
 const gain=ctx.createGain()
 gain.gain.value=0;gain.connect(ctx.destination)
 const bed=ctx.createBufferSource()
 bed.buffer=air;bed.loop=true;bed.connect(gain);bed.start()
 // Low-level lateral early reflections from the two masonry walls.
 const echoes=[]
 for(const [lag,vol,pan] of [[.032,.098,-.53],[.059,.062,.64],[.104,.029,-.19]]){
  const d=ctx.createDelay(),g=ctx.createGain(),p=ctx.createStereoPanner(),f=ctx.createBiquadFilter()
  d.delayTime.value=lag;g.gain.value=vol;p.pan.value=pan;f.frequency.value=3800
  d.connect(f).connect(g).connect(p).connect(gain);echoes.push(d)
 }
 function play(index,at,amount,pan,rate){
  const src=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createStereoPanner()
  src.buffer=foley;src.playbackRate.value=rate;g.gain.value=amount;p.pan.value=pan
  src.connect(g).connect(p).connect(gain)
  for(const d of echoes)g.connect(d)
  const lead=index<15?.078:index===18?.196:index===16?.009:.018
  src.start(Math.max(ctx.currentTime,at-lead/rate),index,.97)
 }
 function step(n,at){
  play((n*7+3)%15,at,.764+.11*Math.sin(n*2.64),n%2?-.099:.095,.944+.056*Math.sin(n*4.038))
 }
 function drip(i,t,at,x,z,yaw){
  const [u,v,h]=sources[i],dx=u-x,dz=v-z,d=Math.hypot(dx,dz)
  if(d>9)return
  const pan=.61*(dx*Math.cos(yaw)-dz*Math.sin(yaw))/(d+.4)
  const proximity=(h?1:.79)/(1+.077*d*d)
  const variant=Math.floor(t*1.4+i*7)%3
  play(15+variant,at,proximity*[.417,.313,.493][variant],pan,.753+.366*(.5+.5*Math.sin(i*41.44+t*1.8)))
 }
 function leaf(at){
  play(18,at,.489,-.349,.94)
  play(17,at+.344,.381,-.286,.86)
  play(16,at+.58,.168,-.24,.89)
 }
 function volume(v,seconds){
  const g=gain.gain
  g.cancelScheduledValues(ctx.currentTime)
  g.setValueAtTime(g.value,ctx.currentTime);g.linearRampToValueAtTime(v,ctx.currentTime+seconds)
 }
 return {step,drip,leaf,volume}
}
export function controls(button){
 let ctx,audio,enabled=false,lastStep=0,lastTime=0,leafTime=-12
 button.onclick=async event=>{
  if(event.detail)button.blur()
  button.disabled=true
  try{
   ctx??=new AudioContext({sampleRate:48000})
   await ctx.resume()
   audio??=await layer(ctx)
   enabled=!enabled
   audio.volume(enabled?1.43:0,.113)
   button.textContent=enabled?'声音开':'声音关'
   button.setAttribute('aria-pressed',String(enabled))
  }catch(error){
   button.textContent='重试声音';console.error(error)
  }finally{button.disabled=false}
 }
 return (t,n,position,yaw)=>{
  if(enabled){
   const at=ctx.currentTime
   if(t>=lastTime&&t-lastTime<.12){
    if(n>lastStep)audio.step(n,at)
    for(let i=0;i<sources.length;i++)if(dropAge(t,i)>=0&&dropAge(t,i)<t-lastTime)audio.drip(i,t,at,position.x,position.z,yaw)
   }
   if(t<lastTime)leafTime=-12
   if(position.z< -7.68&&position.z> -9.22&&yaw>.66&&t-leafTime>10){
    audio.leaf(at);leafTime=t
   }
  }
  lastStep=n;lastTime=t
 }
}
export async function soundtrack(){
 const ctx=new OfflineAudioContext(2,duration*48000,48000),audio=await layer(ctx)
 audio.volume(1,.15)
 const events=[]
 for(let n=1;n<=distance(duration)/stepLength;n++){
  let a=0,b=duration
  for(let k=0;k<22;k++){
   const t=(a+b)/2
   if(distance(t)<n*stepLength-.00001)a=t
   else b=t
  }
  audio.step(n,b);events.push(['step',b,n])
 }
 for(let i=0;i<sources.length;i++){
  const [,,h,first,period]=sources[i]
  for(let t=first;t<duration;t+=period){
   const [x,,z,,yaw]=tour(t)
   audio.drip(i,t,t,x,z,yaw)
   events.push([h?'eave':'puddle',t,i])
  }
 }
 audio.leaf(13.382);events.push(['leaf',13.382])
 const rendered=await ctx.startRendering()
 const l=rendered.getChannelData(0),r=rendered.getChannelData(1)
 const pcm=new Int16Array(2*l.length)
 let peak=0
 for(let i=0;i<l.length;i++){
  peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
  pcm[i*2]=Math.round(l[i]*32767);pcm[i*2+1]=Math.round(r[i]*32767)
 }
 if(peak>=1||peak<.01)throw Error('Invalid raw audio peak '+peak)
 const raw=new Uint8Array(pcm.buffer),chunks=[]
 for(let i=0;i<raw.length;i+=16384)chunks.push(String.fromCharCode(...raw.subarray(i,i+16384)))
 return {pcm:btoa(chunks.join('')),events:events.sort((a,b)=>a[1]-b[1]),peak}
}
