def floating():
 R=random.Random(1579)
 group('Islet',display=(16,0,0))
 def rock(p,w,h,c,n=8,tilt=.08):
  rings=[(-1,.236),(-.842,.57),(-.576,.73),(-.534,.69),(-.494,.846),(-.24,.994),(-.169,.96),(-.062,1.),(-.016,.91),(.0,.73),(.003,.36)]
  verts=[]
  offset=R.random()*tau
  xs=[R.uniform(.67,1.16) for _ in range(n)]
  ys=[R.uniform(-.072,.024) for _ in range(n)]
  for y,r in rings:
   for i in range(n):
    a=tau*i/n+offset
    width=xs[i]*r*R.uniform(.88,1.09)*w
    verts.append(p+V((width*cos(a)+y*tilt,(y+ys[i])*h,width*sin(a)-y*tilt*.34)))
  stitch(verts,n,c,(0,0,0),.017,.57,(0,0,0))
 rock(V((0,.033,0)),1.13,1.56,'594f43',23,.096)
 leaves={};stones=['776451','545541','706353','5d584b','5a5143','715c45']
 def leaf(p,d,w,c):
  vs,fs=leaves.setdefault(c,([],[]));i=len(vs)
  n=V((d.z,.036,-d.x)).normalized()*w
  m=p+d*.49
  vs.extend([p,m-n,m+V((0,.012,0)),p+d,m+n])
  fs.extend([(i,i+2,i+1),(i+1,i+2,i+3),(i+2,i+4,i+3),(i+2,i,i+4)])
 for j in range(27):
  t=tau*j/27
  out=V((cos(t),0,sin(t)))
  cross=V((-sin(t),0,cos(t)))
  root=out*R.uniform(.785,.954)+V((0,R.uniform(-.09,.057),0))
  h=R.uniform(.64,1.69);w=R.uniform(.216,.335)
  rock(root,w,h,R.choice(stones),R.randint(6,9),R.uniform(-.23,.23))
  rock(root+V((0,.029,0)),w*.998,.18,R.choice(['80a13e','568937','417635']),8,.017)
  if j%2:
   rock(root+out*w*.66+V((0,-.25,0)),w*.67,.47,R.choice(stones),7,.11)
  for k in range(2):
   a=root+out*w*R.uniform(.84,1.02)+cross*R.uniform(-.136,.136)
   b=R.uniform(.19,.78)
   curve=[a+V((.03*sin(t+l),.018-b*l/9,.037*cos(t*5+l))) for l in range(10)]
   tube(curve,[.012-.001*i for i in range(10)],'574025',n=4)
   for l in range(10):
    for side in [-1,1]:
     y=R.uniform(.021,.095)
     q=(out*.046+cross*side*R.uniform(.042,.115)+V((0,-y,0)))*(1-l*.052)
     leaf(curve[l],q,.031,R.choice(['36743a','578832','79a43a','34703a','1d5c38','7f9d3f']))
  for k in range(17):
   a=root+out*R.uniform(-.143,.197)+cross*R.uniform(-.127,.154)
   dy=R.uniform(.036,.173)
   leaf(a,out*R.uniform(.04,.155)+cross*R.uniform(-.109,.109)+V((0,dy,0)),.022,R.choice(['96b433','598a2f','659336','528134','568831']))
 for c,(vs,fs) in leaves.items():make(vs,fs,c,shine=.065,ao=.57)
floating()
