let speaking=false,speaker=-1,muted=false,audioBus,fx,sourceAudio,utter,currentTurn=0,voiceTimer,lastLines=[],lastCue=0,visualSpeech=0
function tone(freq,len,gain=.2,delay=0,wave='sine',end=null,out=fx){if(!audioBus||!out||muted)return;let o=audioBus.createOscillator(),g=audioBus.createGain(),t=audioBus.currentTime+delay;o.type=wave;o.frequency.setValueAtTime(freq,t);if(end)o.frequency.exponentialRampToValueAtTime(end,t+len);o.connect(g);g.connect(out);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.start(t);o.stop(t+len+.03)}
function knock(){tone(162,.19,.43,0,'triangle',48);tone(433,.094,.19,.012,'triangle',120)}
function success(){[293.66,440,587.33].forEach((a,i)=>tone(a,.88,.116,i*.089))}

let currentLine=-1
function voiceLevel(){
 const curve=envelopes[currentLine]
 if(!curve||!sourceAudio||sourceAudio.paused)return 0
 const at=sourceAudio.currentTime/.03,i=Math.floor(at),k=at-i
 return ((curve[i]||0)*(1-k)+(curve[i+1]||0)*k)/100
}
function silence(){
 currentTurn++;clearTimeout(voiceTimer);voiceDeferred=null
 if(sourceAudio){releaseClip(sourceAudio);sourceAudio=null};updateMusicLevel()
 speaker=currentLine=-1;speaking=false
}
function say(...seq){
 silence();lastLines=seq.slice();if(paused)return
 const token=currentTurn
 function next(){
  if(token!==currentTurn||!seq.length)return
  if(paused){voiceDeferred=next;return}
  const id=seq.shift(),a=sourceAudio=new Audio(clips[id])
  currentLine=id;speaker=phrases[id][0];routeSpeech(a);updateMusicLevel()
  a.onplaying=()=>{if(a===sourceAudio)speaking=true}
  function done(){
   if(a!==sourceAudio||token!==currentTurn)return
   releaseClip(a);speaker=currentLine=-1;speaking=false;sourceAudio=null;updateMusicLevel()
   voiceTimer=setTimeout(next,120)
  }
  a.onended=a.onerror=done
  a.play().catch(()=>{if(!paused)done()})
 }
 next()
}
