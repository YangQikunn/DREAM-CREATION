random.seed(281)
def shard(p,w,h,c,n=7,snow=False):

 x,y,z=p
 planes=[(random.uniform(.7,1.17)*w,random.uniform(.0,.19)*h) for j in range(n)]
 topx=x+w*random.uniform(-.52,.52)
 for j in range(n):
  v=[]
  for k in (j,(j+1)%n):
   a=tau*k/n;r,o=planes[k]
   v.extend([(x+r*cos(a),y,z+r*sin(a)),(x+r*cos(a)*.78,y+h*.57+o,z+r*sin(a)*.78)])
  v.append((topx,y+h,z))
  make(v,[(0,1,3,2),(1,4,3)],c,ao=.32)
  if snow:
   top=V(v[4]);edge=[top+(V(v[i])-top)*random.uniform(.54,.98) for i in [1,3]]
   make([top,edge[0]+V((0,.026,0)),edge[1]+V((0,.026,0))],[(1,0,2)],'ffeae1',ao=.04)
exec(compile(open(os.path.join(base,'islands.py')).read(),'islands.py','exec'))
def spire(x,z,h,w,roof):
 wall=random.choice(['ffdfa3','ffe7c3','fff0c9','ffc593'])
 corners=10
 lathe((x,0,z),[(0,w*1.13),(.14*h,w*1.09),(.17*h,w),(.39*h,.9*w),(.42*h,w),(.89*h,w),(.92*h,w*1.23),(h,w*1.24)],wall,corners,ao=.46)
 for y in [.43,.91,1.01]:
  lathe((x,y*h,z),[(-.055*w,w*(1.06 if y<.89 else 1.32)),(.062*w,w*(1.06 if y<.89 else 1.32))],gold,corners,shine=.42)
 lathe((x,h,z),[(0,w*1.51),(.21*w,w*1.42),(.57*w,w*1.03),(2.51*w,.31*w),(3.8*w,.03*w)],roof,10,ao=.32)
 ball((x,h+w*3.47,z),w*.141,gold,shine=.84,n=8)
 for k in range(6):
  a=k*tau/6;x1=x+w*.94*cos(a);z1=z+w*.94*sin(a)
  ball((x1,h*.73,z1),(.23*w,.48*w,.23*w),'612d4d',n=6)
  ball((x1+w*.044*cos(a),h*.72,z1+w*.044*sin(a)),(.192*w,.37*w,.192*w),'ffd281',shine=1,n=6)
for idx,name in enumerate(['Citadel','IcePalace']):
 group(name,display=(20+idx*7,0,0))
 for j in range(11):
  t=tau*j/10+.2;d=.0 if j==10 else random.uniform(.45,.806)
  w=.182 if j==10 else random.uniform(.074,.163)
  h=1.92 if j==10 else random.uniform(.52,1.46)
  spire(d*cos(t),d*sin(t),h,w,['176152','20699a'][idx])
 for j in range(4):
  a=j*1.61+.9
  bevel((cos(a)*.31,.39,sin(a)*.31),(.52,.86,.52),'f6c29c',.012,ao=.39)
  lathe((cos(a)*.31,.79,sin(a)*.31),[(0,.51),(.264,.001)],['267759','266d95'][idx],n=4)
group('TeaHouse',display=(34,0,0))
for j in range(5):
 h=j*.427;w=.88-.116*j
 lathe((0,h,0),[(0,.85*w),(.40,.85*w)],'9f2530',8,ao=.4)
 for k in range(8):
  a=tau*k/8
  lathe((.84*w*cos(a),h,.84*w*sin(a)),[(0,.044),(.377,.044)],'672342',5)
  ball((w*.784*cos(a+.39),h+.187,w*.784*sin(a+.39)),(.105,.124,.103),'ffb54d',shine=1,n=6)
  ball((w*1.36*cos(a),h+.341,w*1.36*sin(a)),.041,gold,shine=.88,n=6)
 lathe((0,h+.296,0),[(.07,w*1.38),(0,w*1.14),(.029,w),(.115,w*.78),(.214,w*.54)],'153858',8,ao=.45)
 lathe((0,h+.30,0),[(0,w*1.16),(.054,w*1.362)],'e88a38',8,shine=.44)
lathe((0,2,0),[(0,.51),(.153,.35),(.27,.125),(.6,.023),(.89,.001)],'2a3760',8)
group('Alps',display=(42,0,0))
for j in range(12):
 shard((random.uniform(-.94,.94),0,random.uniform(-.38,.38)),random.uniform(.33,.64),random.uniform(.59,1.75),'795c95',n=8,snow=True)
group('Cascade',display=(0,0,-10))
for j in range(15):
 w=random.uniform(.02,.044);h=random.uniform(.86,1.32)
 x=(j-7)*.059
 tube([(x,0,0),(x,-.045,.102),(x,-.16,.176),(x,-h,.25+random.uniform(-.045,.055))],[w,.046,w,w*.32],random.choice(['fff7c2','91ffff','e4cfff','62cfee']),.66,n=5)
group('Viaduct',display=(44,0,0))
for j in range(4):
 x=j*.51-.765
 bevel((x,-.651,0),(.091,1.322,.183),'f1b491',.009,ao=.49)
 bevel((x,-.092,0),(.143,.218,.227),cream,.012)
 ball((x,.091,0),.051,gold,shine=.77,n=6)
 if j<3:
  curve=[(x+.255+.252*cos(i*pi/18),-.52+.362*sin(i*pi/18),0) for i in range(19)]
  tube(curve,.063,'ffe7b9',n=6)
bevel((0,-.052,0),(1.64,.157,.188),cream,.012)
bevel((0,.023,0),(1.69,.038,.215),gold,.008)
exec(compile(open(os.path.join(base,'grove.py')).read(),'grove.py','exec'))
