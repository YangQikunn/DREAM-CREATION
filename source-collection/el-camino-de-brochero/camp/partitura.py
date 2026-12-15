"""Brochero. Música original en 6/8. Ejecutar con Python, NumPy y FFmpeg para regrabar los cuatro bucles."""
import numpy as np
from pathlib import Path
import subprocess
from functools import lru_cache
base=Path(__file__).resolve().parents[1]/'docs'/'audio'
sr=32000
tau=2*np.pi
freq=lambda n: 440*2**((n-69)/12)
# low bass, alternating fifth, four strings (nylon)
notes={
 'D':(50,45,57,62,66,69),'Db':(42,49,57,62,66,69),'Ds':(50,45,57,62,67,69),
 'A':(45,40,52,57,61,64),'A7':(45,40,55,61,64,67),'Ac':(49,45,57,61,64,69),
 'G':(43,50,55,59,62,67),'Gb':(47,43,55,59,62,67),'Gm':(43,50,55,58,62,67),
 'Em':(40,47,55,59,64,67),'Bm':(47,42,54,59,62,66),'Fsm':(42,49,54,57,61,66),
 'Dm':(50,45,57,62,65,69),'F':(41,48,53,57,60,65),'Bb':(46,41,53,58,62,65),
 'C':(48,43,55,60,64,67),'Am':(45,40,52,57,60,64),'D7':(50,45,57,60,66,69),
 'B7':(47,42,57,59,63,66),'Ed':(40,47,55,58,62,67)}
# Every phrase has an arc of eight bars. A '-' leaves the lead silent.
themes=[
 (66, [
 ('D Ac Bm G Em A7 Ds D','- 69.76 78_76_74 71.69 67.71.76 73_71_69 67.69 66'),
 ('D Fsm G Db Em A7 D D','69.74.76 73_69_66 67.71.74 69.66 64_67_71 69.67 66.64 62'),
 ('Bm Fsm G D Gb Em A A7','74.78 76.73.69 71_74_79 78.76.74 74.71 67.71.76 76.73 69.67'),
 ('D Ac Bm G Em A7 D D','66.69.74 76_73_69 71.74.78 74.71 67.64 69.73.76 74 -')]),
 (82,[
 ('G D Em C G Am D7 G','- 69.71.74 76_74_71 72.67 71.69.67 64_67_69 66.69.72 71'),
 ('G Gb C G Em Am D7 G','67.71.74 74_71_67 72.76.79 74.71 67_71_76 72.69 74_72_69 67'),
 ('Em Bm C G Am Em D D7','76.79.78 74.71 72.76.79 83_81_79 81.79.76 74_71_67 69.74 72.69'),
 ('G D Em C G Am D7 G','71.74.79 78.74 76_74_71 72.67 71_69_67 64.69 66.69.72 67')]),
 (60,[
 ('Dm Dm Bb F Gm Ed A A7','- 65.64 62 60.57 58.62 64 61.64 67.64'),
 ('Dm Am Bb Gm Dm Ed A A','65.69 67.64 65.62 58 57.62 64.67 69 -'),
 ('Bb C F Dm Gm Bb A A7','70 67.64 65.69 74.72 70.67 65.62 64.61 57'),
 ('Dm Am Bb Gm Dm A7 Dm Dm','57.62 60.64 65.62 58.55 57.65 64.61 62 -')]),
 (56,[
 ('D G D A Bm G Ds D','- 67.71 69 64.61 62.66 67 69.67 66'),
 ('Bm Fsm G D Em A D D','66.71 69.66 67.71.74 69 64.67 69.73 74 -'),
 ('G A Fsm Bm Em G A A7','71.74 76 73.69 71.66 67.71 74.71 69 67.64'),
 ('D Db G Gb Em A D D','66.69 74 71.67 62 64.67 69.73 74 -')])
]
def colored_noise(n,f,width,seed):
 rg=np.random.default_rng(seed)
 xs=np.fft.rfftfreq(n,1/sr)
 y=np.fft.irfft(np.fft.rfft(rg.normal(size=n))*np.exp(-.5*((xs-f)/width)**2),n)
 return y/(y.std()+1e-8)
@lru_cache(maxsize=300)
def pluck(n,v):
 f=freq(n);rg=np.random.default_rng(n*17+v)
 t=np.arange(int(sr*(3.9 if n<56 else 2.65)))/sr
 # A short excursion in pitch and a pair of very slightly detuned polarizations.
 z=t+(.00017+.00003*v)*(1-np.exp(-38*t))
 y=np.zeros_like(t);point=.178+rg.random()*.087
 for h in range(1,min(22,round(8900/f))):
  fh=f*h*np.sqrt(1+.000023*h*h)
  body=1+.58*np.exp(-((fh-206)/42)**2)+.26*np.exp(-((fh-420)/101)**2)
  k=np.sin(np.pi*point*h)/(h**1.39)*body
  phase=tau*fh*z+rg.uniform(-.25,.25)
  amp=np.exp(-(1.58+.006*(n-45)+.18*h+.037*h*h)*t)
  y+=k*amp*(.78*np.sin(phase)+.22*np.sin(phase*(1.00065+v*.00013)+.46))
 y+=.05*colored_noise(len(y),1980,1020,n+9*v)*np.exp(-t*67)
 y*=1-np.exp(-t*620)
 return y/(np.max(np.abs(y))+.015)
def flute(n,dur,seed):
 t=np.arange(round((dur+.12)*sr))/sr
 vib=np.sin(tau*(4.76+.16*np.sin(t*3))*t+seed)
 ph=tau*freq(n)*(t-.00039*(1-np.exp(-22*t))+.000185*(1-np.exp(-4*t))*vib)
 breath=colored_noise(len(t),1500,700,seed)
 env=(1-np.exp(-t*15))*np.minimum(1,np.maximum(0,(dur+.12-t)/.23))**1.6
 return (np.sin(ph)+.225*np.sin(2*ph)+.088*np.sin(3*ph)+.031*breath)*env*(.91+.086*np.sin(t*6))
@lru_cache(maxsize=150)
def bowed(n,dur,s):
 t=np.arange(round((dur+.63)*sr))/sr
 env=np.sin(np.pi/2*np.clip(t/.59,0,1))**2*np.clip((dur+.63-t)/.92,0,1)
 y=np.zeros_like(t)
 for j in range(3):
  ph=tau*freq(n)*((1+(j-1)*.0028)*t+.000145*np.sin((27+j)*t+j+s))+j*2.08
  y+=np.sin(ph)+.37*np.sin(2*ph+.3)+.19*np.sin(3*ph)+.11*np.sin(4*ph+.2)+.056*np.sin(5*ph)
 return env*y/3
def drum():
 t=np.arange(sr)/sr
 return (np.sin(tau*(72*t+.75*(1-np.exp(-38*t))))+.39*np.sin(tau*129*t)+.26*np.sin(tau*172*t)+.17*colored_noise(sr,430,600,11)*np.exp(-t*48))*np.exp(-t*8.8)*(1-np.exp(-t*450))
def make(i):
 bpm,phrases=themes[i];rg=np.random.default_rng(72+i);step=60/bpm/3;total=round(6*32*step*sr)
 mix=np.zeros((total,2));dr=drum()
 def add(when,y,g,p=0,loose=.011):
  start=round(((when*step)+rg.normal(0,loose))*sr)%total
  v=y[:,None]*np.sqrt([.5-p*.48,.5+p*.48])*(g*rg.uniform(.916,1.044))
  n=min(len(v),total-start);mix[start:start+n]+=v[:n];mix[:len(v)-n]+=v[n:]
 def guitar(at,n,g,p=-.29):
  add(at,pluck(n,int(rg.integers(3))),g,p)
 for section,(harmony,melody) in enumerate(phrases):
  for j,(name,m) in enumerate(zip(harmony.split(),melody.split(),strict=True)):
   bar=section*8+j;t=bar*6;ch=notes[name];soft=.79 if bar%8 in (7,0) else 1
   guitar(t,ch[0],.59,-.1)
   if i!=2 or j%2:
    guitar(t+1.02,ch[2],.28)
    guitar(t+2.05,ch[4 if j%3==0 else 3],.31*soft)
   else:guitar(t+1.96,ch[3],.23)
   if i!=3 or j%2==0:guitar(t+3,ch[1],.34,-.12)
   if bar%8!=7:
    guitar(t+3.09,ch[4],.25)
    if i!=2:guitar(t+4.06,ch[3 if j%2 else 5],.235)
    if i in (0,1) or j%2:guitar(t+5.04,ch[2],.215)
   if i==1 or (i==0 and section==2):
    add(t,dr,.29,-.03)
    add(t+4,dr,.17,.06)
    if i==1 and section in (1,2):
     for k in [2,4]:
      for u,pitch in enumerate(ch[2:5]):guitar(t+k+.05*u,pitch,.157,.59)
   if section>0 or i>=2:
    for a in (0,1):
     n=ch[2+a]-(12 if i==2 else 0)
     add(t-.28,bowed(n,step*6,a),[.086,.073,.126,.118][i],[-.51,.59][a])
   if m=='-':continue
   lead=list(map(int,m.replace('_','.').split('.')))
   loc=([0,3,4.52] if '_' in m else [0,2.07,4.04]) if len(lead)==3 else [0,3.07] if len(lead)==2 else [0]
   for k,(off,n) in enumerate(zip(loc,lead)):
    dur=((loc+[6])[k+1]-off)*step
    if section==2 or (i==3 and section==1):
     add(t+off+.016,flute(n,dur*.89,bar*8+k),.184,.17)
     if k==0:guitar(t+off,n-12,.184,.42)
    else:
     guitar(t+off+.025,n,.49 if k==0 else .388,.31)
     if len(lead)==1 and n>=65:guitar(t+.134,n-12,.149,.17)
 # Stereo room tail with early reflections, wrapped to make the music seamless.
 for c in range(2):
  ir=rg.normal(size=sr*2);tt=np.arange(len(ir))/sr
  ir*=np.exp(-tt*(4.6 if i<2 else 3.65))*np.clip((tt-.014)*120,0,1)
  ir/=np.linalg.norm(ir)
  for delay,g in [(0.019,.37),(.041,.27),(.055,.18),(.107,.15)]:
   ir[int((delay+c*.003)*sr)]+=g
  n=1<<int(np.ceil(np.log2(total+len(ir))))
  wet=np.fft.irfft(np.fft.rfft(mix[:,c],n)*np.fft.rfft(ir,n),n)
  wet[:len(ir)]+=wet[total:total+len(ir)]
  mix[:,c]+=wet[:total]*(.214 if i<2 else .245)
 mix=np.tanh(mix*.91)
 mix*=min(.93/np.max(abs(mix)),.111/np.sqrt(np.mean(mix**2)))
 pcm=(mix*32767).astype('<i2').tobytes()
 subprocess.run(['ffmpeg','-y','-v','error','-f','s16le','-ar',str(sr),'-ac','2','-i','-','-map_metadata','-1','-c:a','libmp3lame','-b:a','96k',str(base/('tema'+str(i)+'.mp3'))],input=pcm,check=True)
 print('tema',i,round(total/sr,1),'s',flush=True)
if __name__=='__main__':
 for i in range(4):make(i)
