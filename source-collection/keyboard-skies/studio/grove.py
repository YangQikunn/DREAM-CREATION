random.seed(6824)
up=V((0,1,0))
X=V((1,0,0))
Z=V((0,0,1))
def horizontal(a):return X*cos(a)+Z*sin(a)
def blade(c,root,tip,width,bend):
 verts,faces=foliage.setdefault(c,([],[]))
 q=len(verts)
 shoulder=root.lerp(tip,.49)
 verts.extend([root,shoulder+width,tip,shoulder-width,shoulder+bend])
 for i in range(4):
  tri=[q+i,q+(i+1)%4,q+4]
  if (verts[tri[1]]-verts[tri[0]]).cross(verts[q+4]-verts[tri[0]]).y<0:tri.reverse()
  faces.append(tri)
def scatter():
 for c,(v,f) in foliage.items():make(v,f,c,ao=.49)
def fir(snow):
 global foliage
 group('Evergreen' if snow else 'Fir',display=(39 if snow else 48,0,0));foliage={}
 lathe((0,0,0),[(0,.055),(.19,.031),(1.3,.004)],'653621',7)
 for i in range(52):
  t=i*2.4;d=i/52
  h=.257+1.032*d
  length=(.42-.386*d)*random.uniform(.74,1.17)
  side=horizontal(t);cross=horizontal(t+pi/2)
  root=up*h+cross*.008
  end=root+side*length+up*length*random.uniform(-.48,-.14)
  middle=root.lerp(end,.66)-up*.037
  tube([root,middle,end],[.015*(1-d*.61),.009*(1-.4*d),.0015],'243e2c',n=4)
  for j in range(6):
   a=.1+j*.172
   start=root.lerp(end,a)+up*(.041*(1-a)-.034*sin(a*pi))
   lean=(.171-.142*d)*(1-.6*a)
   for s in [-1,1]:
    tip=start+cross*s*lean*random.uniform(.82,1.16)+side*(.117-.068*d)+up*((-.117+.121*d)*(1-a)+random.uniform(-.054,.024))
    w=(.034-.021*d)*(.86-.39*a)
    color=random.choice(['184e36','1e6235','277345','1f623b','35833e','256637'] if d<.76 else ['408446','65a43e','47843c','3b7a36'])
    blade(color,start,tip,(cross-side*s)*w,up*.028)
    if not snow:

     for k in range(3):
      pt=start.lerp(tip,.22+k*.28)
      needle=pt+side*(.066-.04*d)+cross*s*.023-up*random.uniform(.032,.093)*(1.12-d)
      blade(random.choice(['2b7338','174a31','115136','3a8232','0f5033']),pt,needle,(cross-side*s)*w*.39,up*.009)
    if snow and random.random()<.74:
     blade(random.choice(['cbe7ed','f1fcfa','b7daec']),start+up*.025,tip+up*.021,(cross-side*s)*w*.88,up*.032)
    elif not snow and random.random()<.48:
     blade(random.choice(['94b74b','549344','70ad4b']),start.lerp(tip,.41)+up*.012,tip+side*.026+up*.012,(cross-side*s)*w*.53,up*.016)
 for k in range(19):
  a=k*2.4
  blade('e6f4f4' if snow else '6ba237',up*(1.17+k*.008),up*(1.213+k*.009)+horizontal(a)*(.112-k*.0054),horizontal(a+pi/2)*.021,up*.018)
 scatter()
fir(False);fir(True)
def broadleaf(autumn):
 global foliage
 group('Blossom' if autumn else 'Oak',display=(37 if autumn else 52,0,0));foliage={}
 tube([(0,0,0),(-.036,.142,0),(.022,.327,.034),(-.04,.598,.061),(.021,.852,.03)],[.076,.059,.044,.029,.013],'5c3923',n=7)
 pal=['c74e26','f47f29','da6b17','ffa93a','e8a636'] if autumn else ['13572c','276632','46822b','689b32','8cba3f','b5c849']
 for i in range(12):
  t=i*2.399;d=(i+1)/12
  side=horizontal(t)
  p=V((.012,.23+.47*d,.03))
  end=side*(.61-.51*d)+up*(.51+.563*d+random.uniform(-.08,.08))
  middle=p.lerp(end,.47)-up*.07+horizontal(t+1.57)*.062
  tube([p,middle,end],[.033,.022,.006],'59321c',n=6)
  for j in range(6):
   root=middle.lerp(end,.24+j*.132)
   a=t+(-1 if j%2 else 1)*random.uniform(.69,1.57)
   tip=root+horizontal(a)*random.uniform(.162,.332)+up*random.uniform(.074,.198)
   stem=root.lerp(tip,.59)+up*.04
   tube([root,stem,tip],[.014,.008,.001],'753f1c',n=4)
   for k in range(7):
    side=horizontal(a+k*2.399)
    start=root.lerp(tip,.27+k*.111)+up*.049
    endTwig=start+side*random.uniform(.088,.171)+up*random.uniform(-.064,.093)
    blade(pal[1],start,endTwig,side.cross(up)*.041,up*.023)
    for l in range(4):
     angle=random.uniform(-1.05,1.05)
     twig=horizontal(a+k*2.399+angle)
     leaf=start.lerp(endTwig,l/4)
     height=random.uniform(-.074,.103)
     color=pal[int(max(0,min(len(pal)-1,(height+.072)*18+random.random()*2)))]
     blade(color,leaf,leaf+twig*random.uniform(.069,.146)+up*height,twig.cross(up)*random.uniform(.018,.044)+up*.012,up*.017)
 scatter()
broadleaf(False);broadleaf(True)

def maple():
 global foliage
 group('Maple',display=(57,0,0))
 foliage={}
 r=random.Random(2471)
 def wood(pts,radii,w=7):
  tube(pts,radii,r.choice(['4e3228','49332c','553524','66422b']),n=w)
 def arc(a,b,bow,w):
  v=[a.lerp(b,t)+bow*sin(pi*t) for t in [0,.219,.48,.71,1]]
  wood(v,[w,w*.92,w*.72,w*.44,w*.167],6)
  return v
 def crown(base,angle,scale):

  for i in range(9):
   a=angle+(i%2-.5)*(.164+.23*i)
   d=horizontal(a)
   cross=d.cross(up)
   root=base+d*r.uniform(-.03,.037)
   h=r.uniform(.013,.102)
   tip=root+(d*r.uniform(.088,.197)+up*h)*scale
   mid=root.lerp(tip,.48)+up*.034*scale
   wood([base,mid,tip],[.0062,.0041,.0009],3)
   for k in range(11):
    b=(k%2-.5)*2
    t=k*.085
    start=mid.lerp(tip,t)
    direction=horizontal(a+b*(1.31-t*.77))
    lean=(r.uniform(-.008,.062)-.022*t)
    width=r.uniform(.016,.032)*scale
    point=start+(direction*r.uniform(.052,.103)+up*lean)*scale
    light=point.y-base.y
    colors=['0a3932','0c5039','135939','20713e','368536','589d37','7fb239','9eba40','c1d154','e2d75b']
    tone=max(0,min(9,int((light+.031)*31+.9*point.y+r.uniform(-1.2,.92))))
    blade(colors[tone],start,point,direction.cross(up)*width+up*width*r.uniform(-.52,.46),up*.012)
    if k%4==1:
     blade(colors[min(9,tone+1)],start,point+cross*.023+up*.021,cross*width,up*.006)
 trunk=[V(p) for p in [(0,-.032,0),(.027,.089,.016),(.083,.218,.012),(.049,.308,.036),(-.034,.399,.007),(-.094,.535,.027),(-.064,.628,.043),(.049,.726,.015),(.08,.816,-.016),(.063,.929,-.045),(.124,1.016,.022)]]
 wood(trunk,[.124,.076,.068,.061,.053,.046,.039,.031,.023,.016,.0062],11)
 for i in range(8):
  t=i*2.399
  tip=horizontal(t)*r.uniform(.175,.302)
  wood([trunk[2],trunk[1]+tip*.23,tip*.61+up*.042,tip-up*.027],[.04,.049,.032,.004],7)
 for i,(j,t,length,rise) in enumerate([(2,2.94,.571,.238),(3,.13,.52,.279),(4,1.82,.45,.32),(5,3.39,.451,.331),(6,5.41,.39,.342),(7,.59,.28,.31),(8,2.67,.306,.275),(9,1.4,.23,.245),(10,4.1,.184,.194)]):
  d=horizontal(t)
  first=trunk[j]
  end=first+d*length+up*rise
  knee=first.lerp(end,.45)-up*.05+d.cross(up)*r.uniform(-.055,.063)
  main=[first,first.lerp(knee,.48)+d*.014,knee,knee.lerp(end,.41)+up*.044,end-d*.044-up*.081,end]
  w=.027*(1.41-i*.108)
  wood(main,[w*1.16,w,w*.83,w*.63,w*.4,w*.14],7)
  for k in range(5):
   a=t+(-1 if k%2 else 1)*r.uniform(.54,1.65)
   start=main[k+1]
   tip=start+horizontal(a)*r.uniform(.115,.217)+up*r.uniform(.071,.159)
   twig=arc(start,tip,up*(-.034)+d*.02,w*(.48-.06*k))
   crown(tip,a,r.uniform(.78,1.22))
   if k%2:
    fork=twig[2]+horizontal(a+1.27)*.124+up*.072
    arc(twig[2],fork,up*.01,.0067)
    crown(fork,a+1.27,.82)
 scatter()
maple()
