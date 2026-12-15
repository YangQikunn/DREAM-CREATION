from pathlib import Path
import numpy as np, scipy.signal as sig, soundfile as sf
import json,sys,hashlib
source=Path(sys.argv[1]);dest=Path(__file__).resolve().parent.parent/'art'
def load(file,hp):
 a,fs=sf.read(source/file,always_2d=True)
 a=sig.sosfilt(sig.butter(2,hp,fs=fs,btype='highpass',output='sos'),a.mean(axis=1))
 return sig.resample_poly(a,24000,fs)
def pack(name,a,dur,fade,attack=.001):
 a=a[:int(dur*24000)].copy()
 a[:int(attack*24000)]*=np.linspace(0,1,int(attack*24000))
 a[-int(24000*fade):]*=np.cos(np.linspace(0,np.pi/2,int(24000*fade)))**2
 a*=.87/np.max(np.abs(a))
 rms=np.sqrt(np.mean(a[:int(24000*min(.21,dur))]**2))
 index[name]=[len(data)//2,len(a),round(rms,5)]
 data.extend(np.round(a*32767).astype('<i2').tobytes())
index={};data=bytearray()
assert hashlib.sha1((source/'IBM_M2_sound.ogg').read_bytes()).hexdigest()=='3c64c15dd174840d8e4e8b2d5f02a35c6680ec63'
a=load('IBM_M2_sound.ogg',110)

a=.41*a+.74*sig.sosfilt(sig.butter(2,2630,fs=24000,output='sos'),a)
for i,ms in enumerate([128,313,501,794,1117,1223,1638,1921,2506,3129,3340,3794,220,632,916,1742,3241]):
 start=(ms-14)*24
 b=a[start:start+int(.116*24000)]
 i0=max(0,np.argmax(abs(b[:590])>.14*np.max(abs(b[:590])))-28)
 pack('key'+str(i),b[i0:],.093 if i<12 else .061,.034,.0008)
for f,name in [('KSHarp_G3_mf1','harp55'),('KSHarp_D4_mf1','harp62'),('KSHarp_A4_mf1','harp69'),('KSHarp_E5_mf1','harp76'),('JHPiano_NoSus_Close_E2_vl2_rr1','piano40'),('JHPiano_NoSus_Close_D4_vl2_rr1','piano62'),('Vibes_soft_B3_v1_rr1_Main','bell71'),('Vibes_soft_A4_v1_rr1_Main','bell81'),('Marimba_hit_Outrigger_G2_soft_01','wood55'),('Marimba_hit_Outrigger_F3_soft_01','wood65')]:
 a=load(f+'.wav',33 if '40' in name else 93)
 a=a[max(0,np.argmax(abs(a)>np.max(abs(a))*.026)-115):]
 pack(name,a,3.14 if 'piano' in name else 1.43 if 'wood' in name else 2.32,.54)
(dest/'orchestra.pcm').write_bytes(data)
(dest/'orchestra.json').write_text(json.dumps(index))
