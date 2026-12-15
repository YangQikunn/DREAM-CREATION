import {noise} from './light.js'
export const fullscreen=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
export const vertex=`
attribute float kind;
attribute vec3 color;
varying vec3 P,C,N;
varying vec2 st;
varying float K;
void main(){
 P=position; C=color; N=normal; K=kind;st=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
export const lighting=`
precision highp sampler3D;
uniform sampler3D field;
uniform sampler2D bulbs,sky,road,wall,atlas,signs;
uniform vec3 low,extent;
uniform sampler2D shadow0,shadow1;
uniform mat4 vp0,vp1;
float visible(sampler2D depthMap,mat4 vp,vec3 p,vec3 n){
 vec4 clip=vp*vec4(p+n*.031,1.);
 if(clip.w<.3)return 1.;
 vec3 uv=clip.xyz/clip.w*.5+.5;
 if(any(greaterThan(abs(uv.xy-.5),vec2(.497))))return 1.;
 float f=0.;
 for(int i=0;i<4;i++){
  vec2 disk=vec2(float(i/2)-.5,float(i%2)-.5);
  float depth=texture2D(depthMap,uv.xy+disk*.0016).r;
  f+=smoothstep(-.00051,.00067,depth-uv.z+.00094);
 }
 return .11+f*.2225;
}
vec3 env(vec3 d){
 return texture2D(sky,vec2(atan(d.x,-d.z)*.15915494,asin(clamp(d.y,-1.,1.))*.3183099)+.5).rgb;
}
vec3 fog(vec3 rgb,vec3 V,float depth){
 float f=1.-exp(-max(0.,depth-5.)*.0087);
 vec3 haze=mix(vec3(.182,.222,.317),vec3(.562,.313,.256),pow(max(V.z,0.),18.));
 float mist=smoothstep(16.,38.,depth)*.195;
 return mix(rgb,haze,min(.83,f+mist));
}
vec3 totalLight(vec3 p,vec3 n,vec3 v,float gloss){
 vec3 q=(p+n*.46-low)/extent;
 vec3 e=texture(field,q).rgb*(.43+.32*n.y)+vec3(.044,.078,.163);
 int row=int(clamp(12.5-p.z,0.,63.));
 for(int j=0;j<textureSize(bulbs,0).x/2;j++){
  vec4 source=texelFetch(bulbs,ivec2(j*2,row),0);
  vec3 d=source.rgb-p;
  vec3 flux=texelFetch(bulbs,ivec2(j*2+1,row),0).rgb;
  if(flux.x<.001)break;
  float d2=dot(d,d);
  if(d2>49.)continue;
  vec3 L=d*inversesqrt(d2+.00001);
  if(source.a>.5&&d2<75.){
   flux*=source.a<1.5?visible(shadow0,vp0,p,n):visible(shadow1,vp1,p,n);
  }
  float ndl=max(0.,dot(n,L));
  float spec=pow(max(0.,dot(n,normalize(v+L))),42.)*gloss;
  e+=flux*(.57*ndl+spec)*(1.-smoothstep(21.,49.,d2))/(1.15+d2);
 }
 return e;
}
`
export const material=`
varying vec3 P,N,C;
varying float K;
varying vec2 st;
${lighting}
${noise}
void main(){
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 v=cameraPosition-P;
 float depth=length(v);v/=depth;
 vec3 base=C;
 int k=int(K+.5);
 vec2 plane=abs(n.y)>.65?P.xz:vec2(abs(n.x)>.65?P.z:P.x,P.y);
 vec3 data=texture2D(wall,plane*vec2(.418,.405)).rgb;
 vec3 grain=texture2D(wall,plane*vec2(1.42,1.1)).rgb;
 float coarse=data.r-.5,medium=grain.r-.5;
 float gloss=k==4?.59:.084;
 if(k==0||k==1||k==8){
  float bottom=1.-smoothstep(.03,.77,P.y+coarse*.38);
  float rain=smoothstep(.53,.796,texture2D(wall,plane*vec2(.919,.169)).g+medium*.27);
  float streak=.164*rain*clamp(1.2-P.y*.26+coarse*.46,.34,1.);
  base*=1.-streak;
  float mark=smoothstep(.52,.89,data.g+.18*coarse);
  float stain=mix(.105,.671,mark);
  float plaster=texture2D(wall,plane*vec2(.786,.962)).r;
  float worn=1.-smoothstep(.047,.209,plaster+.66*coarse+.36*medium+.079*P.y);
  base=mix(base,vec3(.127,.102,.07),.712*worn);
  if(k==0&&P.y<1.68){
   float tide=1.-smoothstep(.021,.47,P.y-.183*data.g+.461*coarse);
   base=mix(base,vec3(.051,.071,.028),clamp(tide*(.83-.85*medium),0.,.93));
  }
  base*=max(.14,1.1+coarse*.62+medium*.42-stain*(.46+grain.g)-bottom*.33);
  if(k==8){
   vec2 seam=min(st,1.-st);
   float border=min(seam.x,seam.y*2.);
   base*=.76+.24*smoothstep(.004,.057,border);
   base*=.96+.18*smoothstep(.02,.09,st.y)-.16*smoothstep(.91,1.,st.y);
  }
  if(k!=0){
    float moss=bottom*smoothstep(.32,.76,data.g+coarse*.46+medium*.5);
    base=mix(base,vec3(.044,.073,.021)*(.72+grain.r*.65),moss);
   }
  n=normalize(n+vec3(dFdx(medium),0.,dFdy(medium))*.12);
 }
 if(k==2){
  float grain1=texture2D(wall,plane*vec2(1.47,.427)+coarse*.002).b;
  base*=clamp(.84+(grain1-.5)*1.41+medium*.48+coarse*.37,.21,1.92);
  base=mix(base,vec3(.026,.026,.029),.51*exp(-P.y*1.77));
 }
 if(k==3||k==4)base*=.93+coarse*.31+medium*.14;
 if(k==1&&abs(n.y)>.73)base=mix(base,vec3(.075,.087,.093),.361+.236*coarse);
 if(k>=11&&k<=13){
  vec2 o=k==11?vec2(0.,.5):k==12?vec2(.5,.5):vec2(0.,0.);
  vec4 mask=texture2D(atlas,o+.001+st*.498);
  if(mask.a<.327)discard;
  base*=mask.r*1.23;
 }
 if(k==14){
  base=texture2D(signs,vec2(.002,.752)+st*vec2(.996,.246)).rgb;
  base*=.857+.196*grain.r+.141*(data.b-.5);
  float chip=smoothstep(.73,.868,data.g-.37*coarse+.21*medium);
  base=mix(base,vec3(.129,.062,.035),chip*.49);
  gloss=.036;
 }
 if(k==15){
  base=texture2D(signs,vec2(.002)+st*vec2(.496,.621)).rgb;
  base*=.846+.208*grain.r+.166*(data.b-.5);
  gloss=.008;
 }
 if(k==16)base=texture2D(signs,vec2(.503,.321)+st*vec2(.494,.301)).rgb;
 vec3 col=base*totalLight(P,n,v,gloss);
 if(k==6||(k>=11&&k<=13))col+=base*(.165+.23*max(n.y,0.)+.065*n.z);
 if(k==5){
  vec3 R=reflect(-v,n);
  float h=smoothstep(-.06,.43,R.y+coarse*.07);
  col=mix(col,env(R)*mix(.031,.174,h),.416);
 }
 if(k==14)col=base*(vec3(.469,.418,.364)+totalLight(P,n,v,.027)*.612);
 if(k==15)col=base*(vec3(.227,.239,.246)+totalLight(P,n,v,.003)*.758);
 if(k==17)col=C*(.47+.53*max(0.,dot(n,v)));
 if(k==18)col*=.767+.231*step(.174,fract(st.x*16.));
 if(P.y>1.41&&P.y<1.644){
  vec2 r=P.xz-vec2(-2.211,-9.006);
  col*=1.-.873*exp(-dot(r,r)*55.);
  if(k==3)col=mix(col,vec3(.045,.066,.019),.55*smoothstep(.39,.814,data.g+coarse*.86));
 }
 if(k==7)col=C;
 if(k==9){
  float textile=texture2D(wall,plane*vec2(.518,.22)).b;
  float stripe=.5+.5*sin(st.x*61.+P.y*.7+sin(plane.x*8.)*.91);
  float shade=.169+textile*.27+.095*stripe;
  float patina=texture2D(wall,plane*vec2(.21,.345)+vec2(.214,.476)).r;
  shade*=.785+.352*patina+.076*sin(plane.x*1.971+P.y*1.405);
  shade*=.66+.45*smoothstep(.14,.64,st.y);
  float edge=min(st.x,1.-st.x);
  shade*=.895+.105*smoothstep(.09,.5,st.x*1.8+.22*sin(P.y*3.));
  shade*=.58+.42*smoothstep(.04,.12,edge+.03*sin(st.y*5.1));
  float shadow=.67+.33*smoothstep(.04,.33,st.y+coarse*.196);
  col=C*shade*shadow*mix(vec3(.9,.9,.83),vec3(1.,.72,.59),.5+.5*sin(plane.x*2.));
 }
 if(k!=7&&k!=9)col*=mix(.61,1.,smoothstep(.009,.243,P.y));
 gl_FragColor=vec4(fog(col,v,depth),1.);
}`
export const ground=`
varying vec3 P;
uniform mat4 mirrorVP;
uniform sampler2D reflection;
uniform vec3 lamps[4];
uniform vec4 drips[8];
${lighting}
${noise}
void main(){
 vec3 v=cameraPosition-P;
 float depth=length(v);v/=depth;
 vec2 coord0=vec2(P.x,-P.z)/vec2(7.5,15.)+vec2(.548,.137);
 vec3 a=texture2D(road,coord0).rgb;
 vec3 micro=texture2D(road,coord0*2.93).rgb;
 vec3 macro=texture2D(wall,P.xz*vec2(.166,.103)).rgb;
 float s=-P.z,mid=.437*sin(s*.27-.911)-.39*sin(s*.13+.01)+.23;
 vec2 paver=vec2(P.x-mid,s)+vec2((a.b-.5)*.018,(micro.b-.5)*.021);
 float row=floor(paver.y/.513);
 float stagger=hash31(vec3(row,3.,7.));
 vec2 cell=vec2(paver.x/.876+stagger,paver.y/.513);
 vec2 joints=min(fract(cell),1.-fract(cell))*vec2(.876,.513);
 float joint=min(joints.x,joints.y);
 float line=1.-smoothstep(.003,.011+min(.03,fwidth(joint)),joint);
 float edge=1.-smoothstep(.009,.036,joint);
 float slab=hash31(vec3(floor(cell),12.));
 float repairEdge=abs(paver.x-.264*sin(s*.61))-.681-.42*(macro.r-.5)+.053*(a.r-.5);
 float stone=smoothstep(-.007,.041,repairEdge);
 float height=a.g*.76+macro.r*.24+stone*(.093*(slab-.467)-.068*edge-.128*line);
 float path=exp(-pow(abs(P.x-.45*sin(P.z*.71))*.98,2.));
 height+=.076*(texture2D(wall,P.xz*.735).r-.5);
 float water=1.-smoothstep(.384,.523,height-.207*path-.023);
 water=mix(water,1.,stone*line*.357);
 float gloss=mix(.225+.111*stone,.992,water);
 float chip=(a.b-.5)*.8+(micro.b-.5)*.38;
 vec2 detail=vec2(chip,texture2D(road,coord0+vec2(.0271,.093)).b-.5);
 vec4 coord=mirrorVP*vec4(P,1.);
 vec2 uv=coord.xy/coord.w*.5+.5;
 vec2 offset=detail*mix(vec2(.071,.154),vec2(.0018,.0046),water);
 offset+=stone*(1.-water)*vec2(.006*(slab-.47),.012*edge);
 offset+=vec2(macro.r-.5,macro.g-.5)*.0048;
 // Two damped crests distort the reflected direction rather than painting rings.
 float sheen=0.;
 for(int i=0;i<8;i++){
  vec4 drop=drips[i];
  float age=drop.z;
  if(age<=0.||age>1.17)continue;
  vec2 q=P.xz-drop.xy;
  float d=length(q);
  float travel=(.513-.103*age)*age;
  if(abs(d-travel+.033)>.153)continue;
  float phase=(d-travel)*105.;
  float envelope=smoothstep(0.,.055,age)*(1.-smoothstep(.28,1.17,age));
  float wave=sin(phase)*exp(-.038*(phase+3.16)*(phase+3.16))*envelope;
  float strength=wave*(.24+.76*water)*(1.-.59*line*stone);
  offset+=q/(d+.0001)*.019*strength;
  sheen+=strength;
 }
 float blur=mix(4.19,.82,water)+chip;
 vec3 rc=textureLod(reflection,uv+offset,blur).rgb;
 vec3 seep=textureLod(reflection,uv+offset*.29,blur+1.38).rgb;
 rc=mix(rc,seep,.281);
 vec3 mat=vec3(.048,.053,.067)*clamp(a.r*1.8+micro.r*.47-.138,.061,1.64);
 vec3 blueSlate=mix(vec3(.064,.088,.101),vec3(.159,.166,.171),slab);
 blueSlate*=clamp(.571+.657*macro.r+.479*(a.r-.273)-.711*line+.106*edge,.041,1.32);
 mat=mix(mat,blueSlate,stone)*(1.-water*.719);
 vec3 n=normalize(vec3(detail.x,1.,detail.y));
 vec3 col=totalLight(P,n,v,.55)*mat;
 float fresnel=.052+.948*pow(1.-v.y,3.36);
 col+=rc*fresnel*gloss*1.41*(1.-line*stone*.335);
 // Long red glints in the rough film beside the sharp lantern reflections.
 vec3 lantern=textureLod(reflection,uv+offset*1.13+vec2(0.,chip*.028),3.17).rgb;
 col+=max(0.,lantern.r-3.1*lantern.g)*vec3(.48,.039,.012)*fresnel;
 // Specular lobes of the lamps stretched by the grazing angle.
 vec3 R=reflect(-v,vec3(0.,1.,0.));
 for(int j=0;j<4;j++){
  vec3 lp=lamps[j];
  vec3 L=normalize(lp-P);
  if(L.y<0.||dot(L.xz,R.xz)<0.)continue;
  vec3 E=j<2?vec3(1.,.463,.157):vec3(1.,.748,.442);
  float stretch=max(0.,dot(normalize(L.xz+vec2(.00001)),normalize(R.xz)));
  float diff=L.y-R.y;
  float lobe=exp(-diff*diff*9.1)*pow(stretch,154.+116.*water);
  float sparkle=clamp(.69+detail.y*2.3+chip*1.24,.021,1.6);
  col+=E*lobe*sparkle*(.371+1.92*water)*fresnel*(j<2?1.:.266);
 }
 col*=mix(1.,.58,smoothstep(1.69,2.09,abs(P.x-mid)));
 col=col*(1.+sheen*.266)+vec3(.127,.094,.069)*max(0.,sheen);
 float bicycle=abs(P.x+2.103+(P.z+3.81)*.061);
 col*=1.-.36*exp(-bicycle*bicycle*23.)*(1.-smoothstep(.69,1.14,abs(P.z+3.81)));
 gl_FragColor=vec4(fog(col,v,depth),1.);
}`
export const dome=`
varying vec3 P;
${lighting}
void main(){gl_FragColor=vec4(env(normalize(P-cameraPosition)),1.);}
`
export const post=`
uniform sampler2D hdr,depthTex,eye,filtered;
uniform vec4 glows[6];
varying vec2 vUv;
uniform float clock,aspect;
vec3 aces(vec3 v){return clamp((v*(2.51*v+.03))/(v*(2.43*v+.59)+.14),0.,1.);}
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float zAt(vec2 p){return 5.8/(145.-texture2D(depthTex,p).r*144.96);}
vec3 positionAt(vec2 p){float z=zAt(p);return vec3((p-.5)*vec2(aspect,1.)*1.024*z,-z);}
float occlusion(vec2 p){
 // Distortion can map adjacent output pixels to the same depth texel.
 // Reconstruct the normal on the original grid, on the nearer side of each edge.
 vec2 res=vec2(textureSize(depthTex,0));
 vec2 du=vec2(1./res.x,0.),dv=vec2(0.,1./res.y);
 p=(floor(p*res)+.5)/res;
 vec3 view=positionAt(p);
 vec3 left=view-positionAt(p-du),right=positionAt(p+du)-view;
 vec3 down=view-positionAt(p-dv),up=positionAt(p+dv)-view;
 vec3 normal=normalize(cross(abs(left.z)<abs(right.z)?left:right,abs(down.z)<abs(up.z)?down:up));
 if(view.z< -32.)return 1.;
 float total=0.;
 float a=grain(gl_FragCoord.xy)*6.2832;
 vec2 r=vec2(cos(a),sin(a));
 float rad=min(.115,.424/(-view.z));
 for(int i=0;i<11;i++){
  float t=(float(i)+1.)/11.;
  vec2 samplePt=p+r*vec2(1./aspect,1.)*rad*t*t;
  r=mat2(-.737,-.6755,.6755,-.737)*r;
  vec3 d=positionAt((floor(samplePt*res)+.5)/res)-view;
  float len=length(d);
  total+=max(0.,dot(normal,d)-.0029)/(len+.0001)*(1.-smoothstep(.033,.52,len));
 }
 return clamp(1.-total*.171,.39,1.);
}
vec3 scatter(vec2 p){
 vec3 sum=vec3(0.);
 for(int i=0;i<6;i++){
  vec4 light=glows[i];
  if(light.z<.3||light.z>47.||any(greaterThan(abs(light.xy-.5),vec2(.52))))continue;
  float vis=smoothstep(-.53,-.21,zAt(light.xy)-light.z);
  vec2 q=(p-light.xy)*vec2(aspect,1.);
  float d=length(q);
  float s=clamp(10./light.z,.4,2.);
  float power=(.39*exp(-d*45./s)+.089*exp(-d*13./s));
  power+=.037*exp(-abs(q.x)*12./s-abs(q.y)*194.);
  vec3 tint=light.w>.8?vec3(1.,.48,.163):vec3(1.,.646,.283);
  sum+=tint*vis*power*light.w*(light.w>.8?1.:.41);
 }
 return sum;
}
void main(){
 vec2 q=2.*vUv-1.;
 float r=dot(q,q);
 vec2 p=q*(.493-.006*r)+.5;
 vec2 c=q*r*.00037;
 vec3 col=vec3(texture2D(hdr,p+c).r,texture2D(hdr,p).g,texture2D(hdr,p-c).b);
 vec3 soft=textureLod(filtered,p,1.).rgb*.082+textureLod(filtered,p,2.5).rgb*.102+textureLod(filtered,p,4.).rgb*.097;
 float exposure=texture2D(eye,vec2(.5)).r;
 float depth=zAt(p);
 float defocus=smoothstep(14.,34.,depth);
 if(defocus>.001){
  vec2 px=vec2(1.65)/vec2(textureSize(hdr,0));
  vec3 around=texture2D(hdr,p+vec2(px.x,0)).rgb+texture2D(hdr,p-vec2(px.x,0)).rgb;
  around+=texture2D(hdr,p+vec2(0,px.y)).rgb+texture2D(hdr,p-vec2(0,px.y)).rgb;
  col=mix(col,around*.25,defocus*.603);
 }
 float ao=occlusion(p);
 col*=ao;
 col+=max(vec3(0),soft-.056)+scatter(p);
 col=aces(col*exposure*(1.-.151*r));
 col=pow(col,vec3(.472,.462,.447));
 col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,.908);
 col*=mix(vec3(.848,.973,1.13),vec3(1.025,1.,.96),smoothstep(.14,.86,col.g));
 col=col*.973+vec3(.009,.014,.025);
 col+=(grain(gl_FragCoord.xy+fract(clock*113.8)*71.)-.5)*.036;
 gl_FragColor=vec4(col,1.);
}`

// Centre-weighted metering and temporal adaptation on a one-pixel HDR target.
export const meter=`
uniform sampler2D hdr,previous;
uniform float blend;
void main(){
 float mip=log2(float(textureSize(hdr,0).x));
 vec3 mean=textureLod(hdr,vec2(.5),mip).rgb;
 vec3 mid=textureLod(hdr,vec2(.5,.46),mip-2.6).rgb;
 float avg=dot(mix(mean,mid,.32),vec3(.2126,.7152,.0722));
 float exposure=clamp(.322/(.14+avg),.678,1.63);
 float adapted=mix(texture2D(previous,vec2(.5)).r,exposure,blend);
 gl_FragColor=vec4(adapted,0.,0.,1.);
}`

// Keep the multisampled scene at native resolution. Meter and bloom use
// their own filtered, single-sample HDR chain.
export const prefilter=`
uniform sampler2D source;
varying vec2 vUv;
void main(){
 vec2 r=1./vec2(textureSize(source,0));
 vec3 c=vec3(0.);
 for(int i=0;i<4;i++){
  vec2 d=vec2(float(i/2),float(i%2))*2.-1.;
  c+=clamp(textureLod(source,vUv+r*d,0.).rgb,0.,24.);
 }
 gl_FragColor=vec4(c*.25,1.);
}`
