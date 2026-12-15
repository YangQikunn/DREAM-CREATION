// Mezcla común para los archivos de voz, los bucles estéreo y los sonidos generados.
const soundKey='brochero.audio.v1'
const scoreTitles=['Luz del atrio','Huella serrana','Antes de la lluvia','Un valle en calma']
const mixDefaults={total:90,music:38,voices:100,world:62,effects:76,duck:true,silent:false}
let canSaveAudio=true
let settings={...mixDefaults},soundDesk,scoreIndex=-1,wantedTrack=0,scoreSource=null,requestNo=0,mixOpen=false,fromPlay=false,savedFocus,previewVoice,previewing=false,voiceDeferred=null,nextWeather=0
try{
 let old=JSON.parse(localStorage.getItem(soundKey))
 if(old)for(let [k,v] of Object.entries(mixDefaults)){
  if(typeof v==='boolean'&&typeof old[k]==='boolean')settings[k]=old[k]
  if(typeof v==='number'&&Number.isFinite(old[k]))settings[k]=Math.round(cl(old[k],0,100))
 }
}catch{canSaveAudio=false}
muted=settings.silent
function rememberSound(){try{localStorage.setItem(soundKey,JSON.stringify(settings))}catch{canSaveAudio=false;$('saveAudio').textContent='Cambios válidos durante esta sesión'}}
function gainNode(parent,level=1){
 const n=audioBus.createGain();n.gain.value=level;n.connect(parent);return n
}
function glide(param,value,tau=.02,now=false){
 const t=audioBus.currentTime
 param.cancelScheduledValues(t)
 if(now)param.setValueAtTime(value,t)
 else param.setTargetAtTime(value,t,tau)
}
function makeDesk(){
 let master=gainNode(audioBus.destination,0)
 soundDesk={master,voices:gainNode(master),world:gainNode(master),effects:gainNode(master),music:gainNode(master)}
 const d=soundDesk
 fx=gainNode(d.effects)
 d.bed=gainNode(d.world,.1)
 d.wind=gainNode(d.bed,.085);d.stream=gainNode(d.bed,0)
 // A low breeze and a higher layer of running water share a softly modulated bed.
 for(let j=0;j<2;j++){
  const buffer=audioBus.createBuffer(1,Math.round(audioBus.sampleRate*(4.32+j*1.24)),audioBus.sampleRate)
  let a=buffer.getChannelData(0)
  for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
  let src=audioBus.createBufferSource(),f=audioBus.createBiquadFilter(),hp=audioBus.createBiquadFilter()
  src.buffer=buffer;src.loop=true;f.type='lowpass';f.frequency.value=j?2300:415;f.Q.value=.43
  hp.type='highpass';hp.frequency.value=j?535:76
  src.connect(f).connect(hp).connect(j?d.stream:d.wind);src.start()
  if(!j){let sway=audioBus.createOscillator(),depth=audioBus.createGain();sway.frequency.value=.11;depth.gain.value=105;sway.connect(depth).connect(f.frequency);sway.start()}
 }
 setInterval(()=>{
  if(!playing||paused||muted||document.hidden||[9,13].includes(chapter)||Math.random()<.38)return
  let f=1680+Math.random()*430
  nature(f,.136,.032,0,'sine',f*1.38);nature(f*1.31,.21,.026,.153,'sine',f*.91)
 },5400)
 applyMix(true)
}
function updateNature(force=false){
 if(region?.trail||!soundDesk||!audioBus||(!force&&audioBus.currentTime<nextWeather))return
 nextWeather=audioBus.currentTime+.24
 let rain=chapter===9&&(film?.name!=='returning'),water=0
 if(chapter===3)water=cl(1-Math.abs(heroPos.z+26)/13)
 if(chapter===7&&api?.step>=4||chapter===8||chapter===12)water=.74*cl(1-Math.hypot(heroPos.x,heroPos.z-5)/13)
 if(rain)water=.86
 glide(soundDesk.wind.gain,rain?.42:[3,4].includes(chapter)?.16:.075,.47)
 glide(soundDesk.stream.gain,.13*water,.4)
}
function updateMusicLevel(immediate=false,manual=false){
 if(!soundDesk)return
 let lower=settings.duck&&settings.voices>0&&(previewing||(!mixOpen&&!!sourceAudio))
 const ramp = (manual || !settings.music) ? .016 : (lower ? .056 : .39)
 glide(soundDesk.music.gain,settings.music*.01*(lower ? .29 : 1),ramp,immediate)
}
function applyMix(immediate=false,manual=false){
 if(soundDesk){
  let d=soundDesk
  glide(d.master.gain,muted?0:settings.total*.01,.013,immediate)
  glide(d.voices.gain,.0097*settings.voices,.016,immediate)
  glide(d.world.gain,.0036*settings.world,.018,immediate)
  glide(d.effects.gain,.00355*settings.effects,.018,immediate)
  glide(fx.gain,mixOpen?0:1,.013,immediate)
  glide(d.bed.gain,1,.13,immediate)
  updateMusicLevel(immediate,manual)
 }
 for(const a of [sourceAudio,previewVoice])if(a&&!a.routed){a.volume=muted?0:.97*settings.total*settings.voices/10000;a.muted=muted||!settings.total||!settings.voices}
}
function routeSpeech(a){
 if(soundDesk){
  try{a.audioNode=audioBus.createMediaElementSource(a);a.audioNode.connect(soundDesk.voices);a.routed=true;return}catch{}
 }
 a.volume=muted?0:.97*settings.total*settings.voices/10000;a.muted=muted||!settings.total||!settings.voices
}
function releaseClip(a){
 if(!a)return
 a.onended=a.onerror=a.onplaying=null;a.pause()
 a.audioNode?.disconnect()
}
function chooseScore(n){
 wantedTrack=[2,9].includes(n)?2:[3,4,7,8].includes(n)?1:n>=11?3:0
 if(muted||!settings.music){
  requestNo++;decoding=-1
  if(scoreSource&&scoreIndex!==wantedTrack){scoreSource.src.stop();scoreSource=null;scoreIndex=-1}
 }
 refreshTitle()
 if(audioBus&&soundDesk)startScore(wantedTrack)
 updateNature(true)
}
let decoding=-1
async function startScore(index){
 if(!soundDesk||!audioBus||settings.music===0||muted)return
 if(decoding===index)return
 let ticket=++requestNo
 if(scoreSource&&scoreIndex===index){decoding=-1;return}
 decoding=index
 try{
  const response=await fetch(scoreFiles[index])
  if(!response.ok)throw Error('Música '+index)
  const song=await audioBus.decodeAudioData(await response.arrayBuffer())
  if(ticket!==requestNo)return
  let src=audioBus.createBufferSource(),fade=gainNode(soundDesk.music,0),t=audioBus.currentTime
  src.buffer=song;src.loop=true;src.connect(fade);src.onended=()=>{src.disconnect();fade.disconnect()}
  fade.gain.setValueAtTime(0,t);fade.gain.linearRampToValueAtTime(1,t+(scoreSource?2.15:.82));src.start(t)
  if(scoreSource){
   let old=scoreSource,level=old.fade.gain.value
   old.fade.gain.cancelScheduledValues(t);old.fade.gain.setValueAtTime(level,t);old.fade.gain.linearRampToValueAtTime(0,t+1.55)
   old.src.stop(t+1.65)
  }
  scoreSource={src,fade};scoreIndex=index
 }catch(e){if(ticket===requestNo)$('nowPlaying').textContent='No se pudo cargar la música'}
 finally{if(ticket===requestNo)decoding=-1}
}
function refreshTitle(){
 $('nowPlaying').textContent=scoreTitles[wantedTrack]
}
function unlock(){
 if(!audioBus){
  try{audioBus=new (window.AudioContext||window.webkitAudioContext)();makeDesk()}catch{}
 }
 if(!document.hidden)audioBus?.resume().catch(()=>{})
}
function nature(f,d,gap,delay=0,wave='sine',end=null){tone(f,d,gap,delay,wave,end,soundDesk?.world)}
function toggleMute(){
 muted=!muted;settings.silent=muted;applyMix();rememberSound();paintMixer()
 if(!muted){unlock();startScore(wantedTrack)}
}
function stopPreview(){
 releaseClip(previewVoice);previewVoice=null;previewing=false;updateMusicLevel()
 $('tryVoice').setAttribute('aria-pressed','false')
 $('tryVoice').textContent='Probar'
}
function tryVoice(){
 if(previewVoice){stopPreview();return}
 unlock()
 const clip=previewVoice=new Audio(clips[58]);routeSpeech(clip)
 previewing=true;updateMusicLevel()
 $('tryVoice').setAttribute('aria-pressed','true');$('tryVoice').textContent='Parar'
 const end=()=>{if(clip===previewVoice)stopPreview()}
 clip.onended=clip.onerror=end;clip.play().catch(end)
}
function paintMixer(){
 for(let k of ['total','music','voices','world','effects']){
  let r=$('vol-'+k)
  r.value=settings[k];r.style.setProperty('--value',settings[k]+'%');$('value-'+k).textContent=settings[k]+' %'
 }
 $('dub').checked=settings.duck
 $('off').textContent=muted?'Activar sonido':'Silenciar todo'
 $('off').setAttribute('aria-pressed',String(muted));$('soundBoard').classList.toggle('quiet',muted||!settings.total)
 $('mute').classList.toggle('silent',muted||!settings.total)
 $('saveAudio').textContent=muted?'Sonido silenciado':!settings.total?'Volumen general en cero':canSaveAudio?'Los cambios se guardan automáticamente':'Cambios válidos durante esta sesión'
 $('tryVoice').disabled=$('tryWorld').disabled=$('tryEffects').disabled=muted||!settings.total
 refreshTitle()
}
function openSound(){
 if(mixOpen)return
 savedFocus=document.activeElement;mixOpen=true;fromPlay=playing&&!paused
 if(fromPlay){pauseGame();$('pause').hidden=true}
 if(!playing)chooseScore(pick.value==='101'?1:(+pick.value||saveData.chapter||1))
 unlock();applyMix();paintMixer();startScore(wantedTrack);updateNature(true)
 $('soundBoard').showModal()
}
function closeSound(){
 if(!mixOpen)return
 stopPreview();mixOpen=false
 if($('soundBoard').open)$('soundBoard').close()
 applyMix()
 if(fromPlay&&paused&&!document.hidden){pauseGame()}
 else if(playing&&paused){$('pause').hidden=false;audioBus?.suspend().catch(()=>{})}
 else if(!playing){audioBus?.suspend().catch(()=>{})}
 if(savedFocus?.isConnected&&!fromPlay)savedFocus.focus({preventScroll:true})
}
function bindMixer(){
 const board=$('soundBoard')
 $('audioMenu').onclick=$('audioPaused').onclick=$('audioFilm').onclick=$('mute').onclick=openSound
 $('audioDone').onclick=$('audioX').onclick=closeSound
 board.addEventListener('cancel',e=>{e.preventDefault();closeSound()})
 board.addEventListener('click',e=>{if(e.target===board){let b=board.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeSound()}})
 for(let k of ['total','music','voices','world','effects']){
  $('vol-'+k).oninput=e=>{
   settings[k]=+e.target.value
   unlock();applyMix(false,k==='music');paintMixer();rememberSound()
   if(k==='music'&&settings.music>0&&decoding!==wantedTrack&&scoreIndex!==wantedTrack)startScore(wantedTrack)
  }
 }
 $('off').onclick=toggleMute
 $('audioDefault').onclick=()=>{settings={...mixDefaults};muted=false;unlock();applyMix();paintMixer();rememberSound();startScore(wantedTrack)}
 $('dub').onchange=e=>{settings.duck=e.target.checked;updateMusicLevel();rememberSound()}
 $('tryVoice').onclick=tryVoice
 $('tryWorld').onclick=()=>{unlock();nature(1860,.16,.12,0,'sine',2720);nature(2310,.19,.096,.164,'sine',1570);nature(1710,.14,.089,.44,'sine',2040)}
 $('tryEffects').onclick=()=>{unlock();[293.66,440,587.33].forEach((f,i)=>tone(f,.86,.15,i*.095,'sine',null,soundDesk?.effects))}
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopPreview();audioBus?.suspend().catch(()=>{})}
  else if(mixOpen||playing&&!paused)unlock()
 })
 window.addEventListener('pagehide',()=>{stopPreview();audioBus?.suspend().catch(()=>{})})
 paintMixer()
}
