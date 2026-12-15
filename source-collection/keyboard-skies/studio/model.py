import bpy, bmesh, math, random, struct, os
from mathutils import Vector as V, Euler
from math import sin, cos, pi, tau
random.seed(82917)
base=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
red='e73337'; cream='fff4d4'; white='fffaf0'
dark='36223a'; gold='f6ab3c'; brass='b55926'; teal='16716b'; blue='15446c'
leather='9e4321'; trim='ffc469'; cocoa='6f3140'
def vec(p):return V((p[0],-p[2],p[1]))
def web(v):return (v.x,v.z,-v.y)
def rgb(c):return list(bytes.fromhex(c))
def lin(c):return [((k/255+.055)/1.055)**2.4 for k in rgb(c)]
cache={}; groups={}; props={}; pivots={}
def group(n,p=(0,0,0),display=(0,0,0)):
 global current
 current=n
 col=bpy.data.collections.new(n)
 scene.collection.children.link(col)
 ob=bpy.data.objects.new(n,None)
 col.objects.link(ob);ob.location=vec(p)+vec(display)
 ob.empty_display_size=.035
 groups[n]=ob
 pivots[n]=V(p)
def mesh(data,loc,col,r=(0,0,0),shine=0,ao=.08):
 par=groups[current]
 obj=bpy.data.objects.new(current+' detail',data);par.users_collection[0].objects.link(obj)
 obj.parent=par
 obj.location=vec(V(loc)-pivots[current]);obj.rotation_euler=Euler(vec(r),'XZY')
 if col not in cache:
  mat=bpy.data.materials.new(col);mat.diffuse_color=(*lin(col),1);cache[col]=mat
 data.materials.append(cache[col])
 for f in data.polygons:f.use_smooth=True
 props[obj]=(col,shine,ao)
 return obj
def ball(p,s,c,r=(0,0,0),shine=0,n=16,ao=.1):
 data=bpy.data.meshes.new('Silhouette');bm=bmesh.new()
 bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=n//2+2,radius=1)
 if isinstance(s,(float,int)):s=(s,s,s)
 bmesh.ops.scale(bm,vec=V((s[0],s[2],s[1])),verts=list(bm.verts))
 bm.to_mesh(data);bm.free()
 return mesh(data,p,c,r,shine,ao)
def make(verts,faces,c,r=(0,0,0),shine=0,ao=.08,p=(0,0,0)):
 data=bpy.data.meshes.new('Turned surface');data.from_pydata([vec(x) for x in verts],[],faces);data.update()
 return mesh(data,p,c,r,shine,ao)
def stitch(verts,m,c,r,shine,ao,p,closed=False):
 n=len(verts)//m;f=[]
 for j in range(n if closed else n-1):
  for i in range(m):
   a=j*m;b=((j+1)%n)*m;k=(i+1)%m
   f.append((a+i,b+i,b+k,a+k))
 if not closed:f.extend([tuple(range(m)),tuple(reversed(range((n-1)*m,n*m)))])
 return make(verts,f,c,r,shine,ao,p)
def lathe(p,profile,c,n=24,r=(0,0,0),shine=0,ao=.1,lobes=0):
 v=[]
 for y,x in profile:
  for i in range(n):
   t=i*tau/n;w=x*(1+(.034*cos(lobes*t) if lobes else 0))
   v.append((w*cos(t),y,w*sin(t)))
 return stitch(v,n,c,r,shine,ao,p)
def tube(pts,rad,c,shine=0,n=10,closed=False):
 pts=[V(x) for x in pts];v=[];b=V((0,0,1))
 for i,p in enumerate(pts):
  d=(pts[(i+1)%len(pts) if closed else min(i+1,len(pts)-1)]-pts[i-1 if closed else max(0,i-1)]).normalized()
  if abs(d.dot(b))>.995:b=V((1,0,0))
  a=d.cross(b).normalized();b=a.cross(d).normalized()
  h=rad[i] if isinstance(rad,list) else rad
  for j in range(n):v.append(p+h*(a*cos(tau*j/n)+b*sin(tau*j/n)))
 return stitch(v,n,c,(0,0,0),shine,.04,(0,0,0),closed)
def ring(p,x,z,r,c,shine=0,front=False,k=28,n=8):
 tube([(p[0]+x*cos(i*tau/k),p[1]+(z*sin(i*tau/k) if front else 0),p[2]+(0 if front else z*sin(i*tau/k))) for i in range(k)],r,c,shine,n,True)
def bevel(p,s,c,w,r=(0,0,0),shine=0,ao=.12):
 data=bpy.data.meshes.new('Rounded');bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
 bmesh.ops.scale(bm,vec=V((s[0],s[2],s[1])),verts=list(bm.verts))
 bmesh.ops.bevel(bm,geom=list(bm.edges),offset=w,segments=4,affect='EDGES')
 bm.to_mesh(data);bm.free();ob=mesh(data,p,c,r,shine,ao)
 return ob
exec(compile(open(os.path.join(base,'switch.py')).read(),'switch.py','exec'))

group('Coat',(0,.39,0))
ball((0,.438,0),(.206,.254,.16),blue)
lathe((0,.33,0),[(0,.18),(.012,.221),(.032,.218),(.116,.18),(.23,.193),(.29,.14)],teal,32,ao=.21)
ring((0,.362,0),.215,.215,.009,gold,.6)
ring((0,.384,0),.205,.205,.007,'82e5cc',.25)
for i in range(3):ball((0,.45+i*.07,-.183),.016,gold,shine=.7,n=10)
for s in [-1,1]:
 tube([(s*.126,.58,-.123),(s*.158,.617,-.005),(s*.141,.578,.134),(s*.103,.445,.178)],.024,leather)
ball((0,.329,.207),.102,white,n=24)
for i in range(7):ball((.074*cos(i*tau/7),.33+.072*sin(i*tau/7),.229),.036,cream,n=10)

group('Satchel',(0,.582,.177))

bevel((0,.498,.197),(.307,.235,.156),leather,.042)
bevel((0,.499,.228),(.29,.207,.124),'d3752a',.03)
bevel((0,.549,.276),(.314,.12,.061),'743023',.026)
bevel((0,.564,.28),(.31,.115,.058),'db7932',.025)
bevel((0,.506,.311),(.058,.103,.023),leather,.009)
bevel((0,.512,.331),(.054,.046,.014),gold,.006,shine=.8)
for s in [-1,1]:
 ball((s*.119,.565,.31),(.013,.013,.007),trim,shine=.65,n=10)
 tube([(s*.146,.442,.274),(s*.146,.475,.28),(s*.14,.551,.28)],.006,trim,n=6)
for i in range(10):
 ball((.125-i*.028,.532,.311),(.007,.002,.002),trim,n=6)
for s in [-1,1]:
 for j in range(8):
  ball((s*(.038+j*.0125),.588,.309),(.004,.003,.003),cream,n=6)
 bevel((s*.083,.5,.303),(.012,.088,.014),'8b351c',.005,shine=.22)

group('Collar',(0,.674,0))
ball((0,.665,.01),(.262,.106,.239),'bc3514',(0,0,.09),n=28)
ball((0,.704,0),(.271,.088,.239),'f4521b',(0,0,-.09),n=28)
ring((0,.709,0),.265,.232,.008,'ff8461')
ball((-.167,.682,.196),(.101,.092,.089),'fd4b22')
group('Head',(0,.702,0))
exec(compile(open(os.path.join(base,'face.py')).read(),'face.py','exec'))

ring((0,1.095,-.025),.319,.293,.043,'642735',k=40)
ring((0,1.118,-.025),.331,.298,.01,'ec9851',.25,k=40)
for i in range(54):
 t=i*tau/54
 ball((.36*cos(t),1.09,.333*sin(t)-.025),(.009,.003,.007),trim,n=8)
bevel((0,1.06,.308),(.097,.071,.019),gold,.008,shine=.75)
bevel((0,1.06,.319),(.069,.046,.01),leather,.005)
for s in [-1,1]:
 ball((s*.321,1.071,.043),(.055,.082,.082),brass,shine=.5)
 ball((s*.353,1.071,.043),(.036,.064,.064),gold,shine=.85)
 ball((s*.374,1.071,.043),(.021,.04,.04),'1f6b78',shine=.7)
 ball((s*.143,1.173,-.219),(.145,.138,.067),brass,(.61,-s*.25,0),.7,n=24)
 ball((s*.143,1.179,-.227),(.136,.13,.074),gold,(.61,-s*.25,0),.8,n=24)
 ball((s*.15,1.184,-.238),(.108,.105,.077), '185966',(.61,-s*.25,0),.7,n=24)
 ball((s*.15-.027,1.243,-.291),(.039,.016,.017),white,(0,0,.4),n=12)
for s,n in [(-1,'L'),(1,'R')]:
 group('Brow'+n,(s*.143,1.034,-.329))
 tube([(s*.087,1.046,-.325),(s*.127,1.058,-.319),(s*.163,1.054,-.298),(s*.188,1.042,-.29)],[.006,.012,.012,.004],'7a4325',n=8)
 group('Eye'+n,(s*.145,.947,-.328))
 ball((s*.145,.947,-.328),(.062,.079,.024),'542d29',(0,-s*.39,0),n=24)
 ball((s*.145,.944,-.337),(.054,.071,.021),'341d24',(0,-s*.39,0),n=24)
 ball((s*.145,.919,-.349),(.047,.039,.012),'bd6225',(0,-s*.39,0),n=20)
 tube([(s*.096,.988,-.352),(s*.127,1.015,-.339),(s*.174,1.012,-.313),(s*.214,1.004,-.293)],[.006,.012,.013,.004],'3c2125',n=8)
 group('Iris'+n,(s*.145,.951,-.353))
 ball((s*.145,.951,-.353),(.041,.054,.013),'211529',(0,-s*.39,0),n=24)
 ball((s*.14-.011,.974,-.372),.018,'ffffff',shine=1,n=12)
 ball((s*.15+.014,.924,-.365),.008,'ffeca8',shine=1,n=10)
 group('Ear'+n,(s*.114,1.134,-.015))
 ball((s*.156,1.381,.018),(.109,.322,.094),white,(.17,0,-s*.17),n=28,ao=.21)
 ball((s*.166,1.404,-.027),(.069,.247,.069),'f39d69',(.17,0,-s*.17),n=24)
 ball((s*.185,1.573,.056),(.077,.108,.068),'ffe4d7',(.17,0,-s*.17))
 group('Arm'+n,(s*.203,.593,0))
 ball((s*.235,.522,0),(.092,.119,.088),teal,(0,0,s*.23),n=20)
 group('Elbow'+n,(s*.248,.45,0))
 ball((s*.248,.433,-.011),(.084,.082,.081),teal)

 ball((s*.256,.412,-.022),(.084,.058,.089),blue)
 ball((s*.26,.396,-.023),(.082,.034,.09),gold,shine=.4)
 ball((s*.27,.352,-.037),(.075,.079,.078),white)
 ball((s*.227,.363,-.087),.038,cream,n=12)
 group('Thigh'+n,(s*.119,.331,0))
 ball((s*.119,.26,0),(.093,.12,.093),blue)
 group('Shin'+n,(s*.119,.19,0))
 ball((s*.119,.153,0),(.079,.103,.075),cream)
 group('Boot'+n,(s*.119,.095,0))
 ball((s*.119,.109,.006),(.087,.104,.088),leather)
 ball((s*.119,.076,-.038),(.094,.081,.146),'ad4621')
 bevel((s*.119,.035,-.038),(.184,.06,.262),dark,.028)
 ball((s*.119,.151,.005),(.1,.049,.097),'c0652e')
 ball((s*.119,.162,.006),(.097,.024,.094),trim,shine=.45)
 ball((s*.119,.107,.088),(.024,.024,.01),gold,shine=.72,n=10)
 for j in range(4):
  bevel((s*.119,.008,.053-.05*j),(.14,.013,.021),'934822',.006)
 ring((s*.119,.131,0),.095,.087,.009,'f19735',k=12,n=6)

group('Mint',display=(3,1,0))
ball((0,0,0),.73,'c7273c',shine=.35,n=32)
for i in range(8):
 path=[];width=[]
 for j in range(29):
  a=.048+(pi-.096)*j/28;t=i*tau/8+a*.78
  path.append((.677*sin(a)*cos(t),.68*cos(a),.677*sin(a)*sin(t)))
  width.append(.063+.073*sin(a))
 tube(path,width,cream,.22,n=10)
group('Bonbon',display=(5,1,0))
ball((0,0,0),(.691,.691,.147),'134d37',shine=.23,n=28)
for i in range(2):
 path=[];width=[]
 for j in range(97):
  t=j*.143;h=.036+t*.045
  path.append((cos(t+pi*i)*h,sin(t+pi*i)*h,.123-.062*max(0,(j-84)/12)**2))
  width.append(.075+.007*sin(j/96*pi))
 tube(path,width,[cream,'298763'][i],.25,n=12)
 ball(path[-1],.075,[cream,'298763'][i],shine=.25,n=12)
ring((0,0,0),.693,.693,.04,'ffb566',.5,True,k=44)
tube([(0,-.58,0),(0,-3.55,0)],.067,cream)
ball((0,-.84,0),(.126,.13,.116),gold,shine=.8)
for s in [-1,1]:
 ball((s*.155,-.879,.032),(.173,.096,.064),teal,(0,0,s*.45))
group('Macaron',display=(7,1,0))
lathe((0,0,0),[(-.344,.26),(-.33,.47),(-.28,.58),(-.166,.625),(-.09,.605),(-.08,.52),(.08,.52),(.09,.615),(.19,.63),(.295,.547),(.344,.395),(.35,.24)],'72b652',32,shine=.1)
lathe((0,0,0),[(-.1,.54),(-.08,.607),(0,.614),(.08,.607),(.1,.54)],cream,32)
for i in range(145):
 t=tau*i/145
 for s in [-1,1]:
  r=random.uniform(.576,.622)
  ball((r*cos(t),(.131+random.uniform(-.018,.021))*s,r*sin(t)),(.017+random.random()*.034,.017+random.random()*.021,.022),random.choice(['92bc60','6a923d','b7d46f','91ac56']),n=6)
group('Chocolate',display=(9,1,0))
bevel((0,0,0),(.97,.9,.788),'582239',.067,shine=.15)
bevel((0,.01,.016),(.93,.874,.78),'843832',.085,shine=.25)
bevel((0,0,.4),(.69,.615,.04),'5a2029',.02)
bevel((0,0,.426),(.58,.52,.089),'a34d3d',.044,shine=.27)
bevel((0,0,.476),(.212,.212,.025),gold,.012,(0,0,pi/4),.65)
group('Lamp',display=(-2,0,0))
lathe((0,0,0),[(-.78,.01),(-.5,.075),(-.407,.179),(-.23,.138),(-.198,.174),(-.134,.153),(-.08,.098),(.485,.055),(.505,.146),(.557,.151),(.59,.09)],cocoa,n=12,shine=.22)
for y,r in [(-.2,.162),(-.38,.161),(.402,.063),(.532,.143),(.929,.111)]:ring((0,y,0),r,r,.021,gold,.65,k=16,n=6)
lathe((0,0,0),[(.57,.089),(.84,.134),(.9,.125)],'fff3a2',n=8,shine=1)
for i in range(4):
 t=tau*i/4+.68
 tube([(.091*cos(t),.559,.091*sin(t)),(.14*cos(t),.86,.14*sin(t))],.013,brass,.56,n=6)
lathe((0,0,0),[(.854,.185),(.903,.173),(.95,.091),(1.05,.013)],red,n=10,shine=.42)
ball((0,1.044,0),.048,gold,shine=.8,n=10)
group('Gate',display=(0,0,-5))
for s in [-1,1]:
 for h,c in [(0,cocoa),(.028,gold)]:
  if h==0:lathe((3.57*s,0,0),[(-1.12,.03),(-.5,.34),(-.27,.39),(.22,.353),(.63,.234),(.72,.35),(.862,.227),(2.38,.201),(2.45,.315),(2.61,.3),(3.2,.1),(3.9,.01)],c,16,shine=.22)
  else:
   for j in [0,.19,.742,2.45,2.61]:ring((3.57*s,j,0),.344 if j<.3 else .30,.344 if j<.3 else .30,.049,c,.75,k=18)
   ball((3.57*s,3.12,0),(.192,.409,.19),'fff0ab',shine=1,n=12)
 for i in [-1,1]:tube([(3.57*s+i*.12,.74,.179),(3.57*s+i*.12,2.48,.179)],.037,gold,.7)
 for j in range(3):
  ball((s*(3.94+.13*j),2.33-.229*j,0),(.72-j*.103,.112,.112),cream,(0,0,s*(.89-.24*j)),.36)
for radius,radius2,thick,z,c,shine in [(3.57,2.36,.188,0,cocoa,.2),(3.57,2.36,.117,.094,red,.1),(3.75,2.56,.046,0,gold,.85),(3.4,2.19,.054,.048,'ffe389',1),(3.24,2.02,.026,.026,gold,.83)]:
 tube([(cos(t*pi/48)*radius,2.45+sin(t*pi/48)*radius2,z) for t in range(49)],thick,c,shine,n=12)
for j in range(1,20):
 t=j*pi/20
 ball((3.57*cos(t),2.45+2.36*sin(t),.207),.062,'ffecab',shine=1,n=8)
for s in [-1,1]:
 for j in range(3):
  ball((s*(.64-.085*j),4.98-.15*j,.167),(.48,.097,.101),cream,(0,0,s*(.5-.14*j)),.47)
for a,z,c in [(.57,.203,brass),(.498,.26,gold),(.365,.335,'fffdbc')]:
 bevel((0,4.84,z),(a,a,.123),c,.051,(0,0,pi/4),.74 if c!='fffdbc' else 1)
group('Balloon',display=(-5,3,0))
profile=[(-.95,.211),(-.72,.339),(-.47,.558),(-.21,.71),(.15,.822),(.42,.81),(.696,.684),(.919,.4),(.986,.13),(1,.014)]

for j in range(12):
 vs=[];fs=[]
 for i,(y,h) in enumerate(profile):
  for k in range(7):
   a=tau*(j+k/6)/12;w=h*(.943+.063*sin(pi*k/6))
   vs.append((cos(a)*w,y,sin(a)*w))
   if i and k:
    q=i*7+k;fs.append((q-8,q-1,q,q-7))
 make(vs,fs,cream if j%2 else 'da6423',shine=.1)
 tube([(cos(tau*j/12)*x*.945,y,sin(tau*j/12)*x*.945) for y,x in profile],.009,trim,n=5)
 if j%2==0:tube([(.33*cos(tau*j/12),-.721,.33*sin(tau*j/12)),(.133*cos(tau*j/12),-1.353,.133*sin(tau*j/12))],.011,leather,n=5)
for y,x in [(-.95,.204),(-.7,.34),(.992,.122),(-1.324,.16)]:ring((0,y,0),x,x,.038,gold,.69,k=20,n=6)
ball((0,-1,0),(.11,.188,.11),'ffec99',shine=1,n=12)
lathe((0,0,0),[(-1.611,.11),(-1.534,.154),(-1.334,.175)],leather,n=12)
group('Lantern',display=(-7,1.5,0))
lathe((0,0,0),[(-.57,.274),(-.51,.372),(-.341,.49),(-.12,.535),(.11,.535),(.34,.49),(.51,.372),(.57,.274)],'ff6921',32,shine=1,ao=.42)
for j in range(-5,6):
 y=j*.092
 ring((0,y,0),.542-.8*abs(y)**2.85,.542-.8*abs(y)**2.85,.0095,'ce4220',k=24,n=5)
for sign in [-1,1]:
 lathe((0,sign*.591,0),[(-.066,.29),(-.053,.325),(.046,.325),(.068,.299)],'4e2633',n=20)
 ring((0,sign*.611,0),.317,.317,.023,gold,.74,k=22,n=6)
for j in range(8):
 t=tau*j/8
 tube([(.30*cos(t),-.568,.30*sin(t)),(.504*cos(t),-.32,.504*sin(t)),(.552*cos(t),0,.552*sin(t)),(.504*cos(t),.32,.504*sin(t)),(.30*cos(t),.568,.30*sin(t))],.019,red,n=6)
tube([(0,-.62,0),(0,-.858,0)],.029,brass)
ball((0,-.804,0),.076,gold,shine=.7,n=12)
lathe((0,0,0),[(-1.1,.082),(-.89,.038),(-.839,.043)],'d91b3d',n=10)
group('Snowflake',display=(-9,1.5,0))
for j in range(6):
 t=j*pi/3
 radial=V((cos(t),sin(t),0))
 tangent=V((-sin(t),cos(t),0))
 tube([radial*.127,radial*.615,radial*.775],[.062,.044,.001],cream,.78,n=6)
 for d in (-1,1):
  tube([radial*.36,radial*.554+tangent*.165*d],[.042,.013],'abefff',.51,n=6)
 ball(radial*.637,.051,'e9ffff',shine=1,n=8)
ring((0,0,0),.194,.194,.031,'ffffce',.78,True,k=12)
bevel((0,0,0),(.221,.221,.09),'8bdeff',.021,(0,0,pi/4),.69)
group('Comet',display=(0,2,0))
for j in range(2):
 bevel((0,0,0),(.26,.26,.085),gold if not j else 'fff6b0',.036,(0,0,pi/4),.7 if not j else 1)
 if j:bpy.data.objects[groups[current].children[-1].name].scale=(.66,1.26,.66)
for s in [-1,1]:
 for j in range(2):
  ball((s*(.206-.031*j),.072-.075*j,0),(.123-.023*j,.04,.031),cream,(0,0,s*.49),.41,n=10)
exec(compile(open(os.path.join(base,'skyline.py')).read(),'skyline.py','exec'))
exec(compile(open(os.path.join(base,'guardians.py')).read(),'guardians.py','exec'))
exec(compile(open(os.path.join(base,'venues.py')).read(),'venues.py','exec'))

bpy.context.view_layer.update()
path=os.path.join(base,'../art/workshop.bin')
with open(path,'wb') as f:
 for name,root in groups.items():
  verts=[];indices=[]
  for ob in root.children:
   data=ob.data;data.calc_loop_triangles()
   color,shine,ao=props[ob];mat=ob.matrix_local;norm=mat.to_3x3().inverted().transposed()
   off=len(verts)
   coords=[mat @ v.co for v in data.vertices]
   bottom=min(q.z for q in coords);top=max(q.z for q in coords)
   for q,v in zip(coords,data.vertices):
    normal=norm@v.normal;normal.normalize()
    light=1-ao*(1-(q.z-bottom)/(top-bottom+.0001))
    verts.append(struct.pack('<3f4b4B',*web(q),*[round(127*a) for a in web(normal)],0,*[int(k*light) for k in rgb(color)],int(255*shine)))
   for t in data.loop_triangles:indices.extend(i+off for i in t.vertices)
  assert len(verts)<65535
  f.write(struct.pack('<16s3fII',name.encode(),*pivots[name],len(verts),len(indices)))
  f.write(b''.join(verts));f.write(struct.pack('<%dH'%len(indices),*indices))
  if len(indices)%2:f.write(b'\0\0')
  print(name,len(verts),len(indices)//3)
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   space=area.spaces.active;space.shading.color_type='MATERIAL';space.shading.show_cavity=True;space.overlay.show_overlays=False
   space.region_3d.view_distance=4.3;space.region_3d.view_location=(0,0,.83)
   space.region_3d.view_rotation=Euler((1.27,0,2.76)).to_quaternion()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(base,'Keyboard Skies.blend'),compress=True)
