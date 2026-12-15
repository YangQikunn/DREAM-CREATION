def face(u,v):
 ny=sin(v)
 x=.357*sin(u)*cos(v)
 y=.945+.315*ny
 z=-.027-.328*cos(v)*cos(u)
 def spot(cx,cy,rx,ry):
  return math.exp(-((abs(x)-cx)/rx)**2-((y-cy)/ry)**2)
 x*=1+.105*spot(.3,.846,.22,.095)
 z-=max(0,cos(u))**.68*(.047*spot(.044,.846,.095,.073)+.045*spot(.222,.848,.103,.069))
 return V((x,y,z))
angles=88
v=[face(i*tau/angles,-1.558+j*3.116/61) for j in range(62) for i in range(angles)]

stitch(v,angles,'fffaf2',(0,0,0),.127,.107,(0,0,0))

rng=random.Random(8212)
verts=[];tris=[]
for j in range(14600):
 a=rng.uniform(0,tau);b=math.asin(rng.uniform(-.98,.98))
 root=face(a,b)
 x,y,z=root
 if y>1.056 or y<.693 or (z<-.21 and abs(x)<.269):continue
 du=(face(a+.001,b)-root).normalized()
 dv=(face(a,b+.001)-root).normalized()
 normal=dv.cross(du).normalized()
 flow=(du*(-1 if x<0 else 1)*(.85 if z<0 else -.12)-dv*.61)
 length=rng.uniform(.007,.022)
 if abs(x)>.312 and y<.903:length*=1.53
 side=flow.cross(normal).normalized()*.0024
 basept=root-normal*.0026
 tip=root+(normal*.52+flow+du*rng.uniform(-.4,.4))*length
 i=len(verts)
 verts.extend([basept-side,basept+side,tip,basept-(normal+side)*.0022,basept+normal*.0023,tip+du*.0003])
 tris.extend([(i,i+1,i+2),(i+3,i+4,i+5)])
make(verts,tris,'fff7e6',shine=.131,ao=.11)
for j in range(4):
 ball((-.061+j*.042,1.207+sin(j*1.53)*.05,-.142),(.046,.084,.076),white,(.58,.22,.43-j*.143))
ball((0,.866,-.385),(.036,.023,.017),'702f24',n=22,shine=.16)
ball((-.008,.875,-.399),(.011,.004,.004),'fbb491',n=10)
