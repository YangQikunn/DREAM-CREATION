import { residentGLSL } from './figure/projection'
import { hallLighting } from './hall-lights'
/* Vertex-lit small hardware shares a shader with the larger lightmapped shells.
 * All colour calculations before the final composite use linear light.
 */
export const vertex = /* glsl */ `
attribute vec2 atlas;
uniform float uTime;
uniform vec3 uCloth;
uniform float uPeek;
uniform vec4 uBridge,uFoot,uCross;
uniform vec4 uWater,uRoom,uHaunt;
#ifdef PAIL
 varying vec2 basin;
#endif
attribute vec4 baked;
attribute vec4 tint,spill;
varying vec3 vSpill;
varying vec3 vWorld, vN;
varying vec4 vBaked,vTint;
varying vec2 vAtlas,vMap;
void main(){
  vWorld=(modelMatrix*vec4(position,1.)).xyz;
  vN=mat3(modelMatrix)*normal;
  if(uHaunt.z>0.&&abs(position.x)<.59&&position.z>-47.444&&position.z<-47.321&&position.y<4.13)
    vWorld.x-=uHaunt.z*.05*(position.x+.59)/1.18;
  // Two loose boards shift apart under the nailed crosspieces.
  if(uPeek>0.&&position.x>43.81&&position.x<43.89&&abs(position.z+40.92)<.24){
    float off=position.z+40.92;
    vWorld.z+=sign(off)*uPeek*.108*(1.-smoothstep(.058,.225,abs(off)));
  }
  #ifdef PAIL
    vec3 local=position-vec3(6.72,2.381,-41.685);
    basin=local.xz;
    if(tint.r>.70&&tint.r<.73&&tint.b>.70&&tint.b<.73&&local.x<-.016&&cameraPosition.x>7.63&&length(cameraPosition-vWorld)<1.55){
        vec3 folded=local-vec3(0.,.010,0.);
        vec3 raised=vec3(-.52*folded.x+.854*folded.y,-.854*folded.x-.52*folded.y,folded.z);
        vWorld+=mat3(modelMatrix)*(raised-folded);
    }
    if((abs(local.y)<.009 && tint.g>tint.r && tint.r<.4)||tint.r>.79){
        vWorld.y+=dot(basin,uWater.xy);
        vN=normalize(mat3(modelMatrix)*vec3(-uWater.x,1.,-uWater.y));
    }
  #endif
  #ifdef PLANK
    float index=floor((position.x-9.95)*4.);
    float mid=10.075+.25*index;
    float age=uFoot.y;
    float kick=exp(-age*6.)*sin(age*21.);
    float stepHere=exp(-41.*pow(abs(mid-uFoot.x),2.));
    float weight=exp(-16.*pow(abs(mid-uCross.x),2.));
    float own=exp(-28.*pow(abs(mid-cameraPosition.x),2.));
    vWorld.y-=(.033*stepHere*kick+.027*weight+.014*own)*(1.+(position.z+40.92)*.27*uFoot.z);
    vWorld.y+=.003*uBridge.x*sin(uTime*49.+index*.27);
  #endif
  #ifdef RAIL
    float clatter=exp(-5.*uFoot.y)*sin(uFoot.y*47.)*exp(-.67*abs(position.x-uFoot.x));
    vWorld.z+=(.01*clatter+.005*uBridge.x*sin(uTime*47.+position.x))*clamp(position.y-1.98,0.,1.);
  #endif
  #ifdef SAG
    float off=clamp((position.x-8.)*(19.95-position.x)*.028,0.,1.)*clamp((position.z+50.92)*(-30.92-position.z)*.012,0.,1.);
    vWorld.z+=off*(.033*sin(position.x*.28+uTime*1.203+position.y)+uBridge.x*.185*sin(uTime*9.1+position.y*.2));
    vWorld.y+=off*.068*uBridge.x*sin(uTime*12.2+position.z);
  #endif
  #ifdef CUTTINGS
    float t=clamp((4.36-position.y)*.94,0.,1.);
    float part=position.x<32.?uCloth.x:uCloth.y;
    float flutter=sin(7.32*uTime-position.y*3.+position.z*2.)+.45*cos(12.*uTime+position.z*5.);
    float hem=smoothstep(.03,1.21,4.37-position.y);
    float breeze=hem*(.038+uCloth.z*.169);
    vWorld.x+=breeze*flutter+.106*part*hem;
    float gather=1.-.89*smoothstep(.43,1.69,abs(position.z+40.92));
    float side=sign(position.z+40.92);
    float sway=sin(position.z*4.+position.y*2.+uTime*1.71);
    vWorld.z+=side*part*gather*(.684*smoothstep(.0,.72,t)+.055*hem*flutter);
    vWorld.y+=hem*(.193*part*gather+breeze*.377*flutter+.03*sway);
    vWorld.x+=hem*(.103*cos(4.67*position.z+position.y*1.41)+.043*sway);
    vN.z+=.6*breeze*flutter;
  #endif
  #ifdef LINEN
    // Only the free hem lifts. The wire and pegs remain fixed to the wall.
    float fall=clamp((4.35-position.y)*1.43,0.,1.);
    float swing=sin(position.z*3.6+uTime*1.88+fall)*.017+sin(uTime*3.58+position.z*7.)*.012;
    float wake=1.-smoothstep(.25,1.12,length(cameraPosition.xz-position.xz));
    vWorld.x+=fall*fall*(swing+.073*wake*sin(6.*uTime+position.z));
    vWorld.z+=fall*.009*cos(position.z*3.+uTime*2.);
    vN.z+=fall*.061*cos(position.z*7.+uTime*3.58);
  #endif
  vMap=uv;
  vAtlas=atlas;
  vBaked=baked;
  vSpill=spill.rgb;
  vTint=vec4(pow(tint.rgb,vec3(2.2)),tint.a*15.9375);
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}
`

export const fragment = /* glsl */ `
#ifdef GLASS
${residentGLSL}
#endif
uniform sampler2D uProgramme;
uniform sampler2D uMap,uBump,uLightmap,uMarketMap,uReflection,uShadow,uGrime;
${hallLighting}
uniform float uCircuit,uDiningTV,uDoor,uFanAngle;
uniform vec4 uBridge,uFoot,uCross;
uniform vec4 uWater,uRoom,uHaunt;
#ifdef PAIL
 varying vec2 basin;
#endif
uniform vec4 uHouse; // tap leak, spare bulb, neighbour at grille, seconds into last approach
varying vec3 vSpill;
uniform vec2 uSize;
uniform float uTime,uLamp,uFlicker,uTv,uChannel,uVisitor,uCut,uBumpScale;
uniform mat4 uBeamMatrix;
uniform vec3 uFlash;
uniform vec4 uSource[7];
uniform vec3 uPower[7];
varying vec3 vWorld,vN;
varying vec4 vBaked,vTint;
varying vec2 vAtlas,vMap;
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
mat3 frame(vec3 n,vec3 p,vec2 uv){
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec2 du=dFdx(uv),dv=dFdy(uv);
  vec3 tx=cross(dy,n),ty=cross(n,dx);
  vec3 T=tx*du.x+ty*dv.x;
  vec3 B=tx*du.y+ty*dv.y;
  float inv=inversesqrt(max(max(dot(T,T),dot(B,B)),1.e-22));
  return mat3(T*inv,B*inv,n);
}
float beam(vec3 point,float ndl){
  vec4 clip=uBeamMatrix*vec4(point,1.);
  vec3 xyz=clip.xyz/clip.w*.5+.5;
  vec2 c=xyz.xy-.5;
  float r=length(c)*2.;
  if(clip.w<.08||r>1.||xyz.z>1.)return 0.;
  float edge=1.-smoothstep(.65,1.,r);
  float focus=exp(-11.*r*r)*.83 + .195 + .062*exp(-1150.*sq(r-.752))+.088*exp(-420.*sq(r-.477));
  float bias=.00015+.00043*(1.-sat(ndl));
  float visible=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    float z=texture2D(uShadow,xyz.xy+vec2(float(i),float(j))/768.).r;
    visible+=step(xyz.z-bias,z);
  }
  return edge*focus*visible/9.;
}
#ifdef WET
vec2 ripple(vec2 p,vec2 centre,float phase) {
  float t=fract(uTime*(.64+.41*fract(phase*59.))+phase);
  vec2 off=p-centre;
  float d=length(off);
  float env=exp(-700.*sq(d-.32*t))*(1.-t);
  return off/(d+.001)*(sin(127.*(d-.32*t))+.36*sin(207.*(d-.32*t)))*env;
}
#endif
void main(){
  vec3 p=vWorld;
  #ifdef SHAFT
    if(cameraPosition.y<1.89&&p.y<1.97)discard;
  #endif
  vec3 n=normalize(vN);
  vec3 ray=cameraPosition-p;
  float distanceToView=length(ray);
  vec3 eye=ray/distanceToView;
  vec3 albedo=vTint.rgb;
  float rough=.55;
  vec3 gn=n;
  vec2 texOffset=vec2(0.);
  float water=0.;
  #if defined(HALL) || defined(DECK)
  float track=0.;
  #endif
  #ifndef FLAT
    vec3 diff=texture2D(uMap,vMap).rgb;
    albedo*=diff;
    #ifdef PORK
     if(vMap.x<.51||vMap.y>.496) albedo*=vec3(.611,.794,.753);
    #endif
    #ifdef SCAN
      vec3 bump=texture2D(uBump,vMap).rgb;
      vec2 slopes=(bump.rg*2.-1.)*uBumpScale;
      rough=clamp(bump.b,.15,.99);
      #ifdef WET
        vec2 xz=p.xz;
        vec2 stainUV=xz*vec2(.387,.244)+vec2(.13,.67);
        float h=texture2D(uGrime,stainUV).r*.66 + texture2D(uGrime,stainUV*2.641).g*.34;
        #ifdef DECK
        // Water collects in streaks along the timber. A sole expels the
        // surface film and a travelling wave catches the opposite windows.
        float top=step(.78,gn.y)*step(1.84,p.y)*step(p.y,2.027);
        float alley=step(19.94,p.x);
        vec2 qd=(p.xz-vec2(23.98,-40.92))*vec2(.75,1.43);
        float tide=1.-smoothstep(.0,.094,length(qd)-uBridge.z*1.26+(h-.17)*.87);
        if(alley>.5){
          vec2 grid=fract(xz*5.2);
          float edge=min(min(grid.x,grid.y),min(1.-grid.x,1.-grid.y));
          float joint=1.-smoothstep(.006,.023+fwidth(grid.x),edge);
          albedo*=mix(vec3(.74,.82,.73),vec3(.21,.34,.28),step(.38,abs(p.z+40.92)))*(.97-.49*joint);
          albedo*=.81+.31*fract(dot(floor(xz*5.2),vec2(.324,.238)));
          tide=max(tide,joint*smoothstep(.01,.4,uBridge.z)*(1.-smoothstep(.01,.21,length(qd)-uBridge.z*1.26)));
        }
        water=top*mix(.21+.75*smoothstep(.127,.324,h),.047+.953*tide*step(.01,uBridge.z),alley);
        float idx=floor((19.95-p.x)*2.);
        float foot=mod(idx,2.)*2.-1.;
        vec2 q=vec2((p.z+40.92)*foot-.105,19.70-idx*.5-p.x);
        q.x-=.104*q.y;
        float toe=length((q-vec2(-.007,.057))*vec2(1.44,.91))-.081;
        float heel=length((q-vec2(.005,-.084))*vec2(1.12,.87))-.052;
        float sole=min(min(toe,heel),length((q-vec2(.022,-.012))*vec2(1.64,.77))-.043);
        float ready=uFoot.w-idx;
        float age=ready>1.05?2.:uFoot.y;
        float tread=1.-smoothstep(-.003,.004,sole+(h-.23)*.035);
        track=tread*step(.5,ready)*step(.0,idx)*smoothstep(.0,.119,age-q.y*.416)*top;
        vec2 puddle=p.xz-vec2(uFoot.x,-40.92+.105*uFoot.z);
        float front=length(puddle)-age*.64;
        float ring=sin(front*142.)*exp(-sq(front*13.))*max(0.,1.-age*1.25);
        vec2 cell=floor(p.xz*1.92);
        float seed=fract(sin(dot(cell,vec2(21.32,63.174)))*6137.);
        vec2 rain=ripple(p.xz,(cell+.26+.47*vec2(seed,fract(seed*4.32)))/1.92,seed);
        vec2 waves=rain*.23*(1.-alley)+puddle/(length(puddle)+.01)*ring*.38;
        waves+=uBridge.z*alley*.21*ripple(xz,vec2(23.68,-40.88),.37);
        slopes=mix(slopes*1.15,slopes*.28,water)+top*waves;
        texOffset=slopes*.169;
        rough=mix(rough,.14,water);
        albedo*=mix(1.46,.72,water)*(1.-.91*track);
        albedo+=top*(1.-smoothstep(.003,.017,abs(sole)))*step(.5,ready)*step(.0,idx)*vec3(.158,.235,.266)*exp(-age*1.82);
        #elif defined(HALL)
        // Dark green perimeter edging and small worn granolithic tiles.
        vec2 tile=(p.xz+vec2(.1,.06))/.188;
        vec2 cell=fract(tile);
        vec2 edge=.5-abs(cell-.5);
        vec2 aa=max(fwidth(tile),vec2(.004));
        vec2 grout=smoothstep(vec2(.005),.017+aa*.55,edge);
        float seam=min(grout.x,grout.y);
        float tint=fract(sin(dot(floor(tile),vec2(127.1,311.7)))*43758.54);
        float band=abs(p.x)<.663?0.:1.;
        albedo*=mix(vec3(.87,.871,.758),vec3(.23,.47,.42),band)*(.689+tint*.49)*mix(.55,1.,seam);
        slopes+=(1.-smoothstep(vec2(.01),vec2(.041),edge))*sign(cell-.5)*.22;
        // The pipe at 203 starts under the door, then finds the grout.
        vec2 delta=(xz-vec2(-.856,-40.72))*vec2(.94,1.59);
        float seep=1.-smoothstep(.0,.116,length(delta)-uHouse.x*1.11+(h-.17)*1.21);
        seep*=smoothstep(.0,.12,uHouse.x);
        water=max(.073+.22*smoothstep(.104,.262,h),seep);
        // Water prints develop from the stairwell, a heel then a tread.
        float index=floor((-p.z-34.)/.576);
        float side=mod(index,2.)*2.-1.;
        vec2 q=vec2((p.x-.107*side-.033*sin(index*1.3))*side,mod(-p.z-34.,.576)-.276);
        q.x-=q.y*.093;
        float heel=length((q-vec2(.002,-.076))*vec2(1.128,.97))-.045;
        float ball=length((q-vec2(.0,.046))*vec2(1.324,.83))-.071;
        float sole=min(min(heel,ball),length((q-vec2(.019,-.016))*vec2(1.74,.763))-.041);
        float printAge=uHouse.w-.319*index;
        float shoe=(1.-smoothstep(-.006,.006,sole+.038*(h-.223)))*smoothstep(.0,.115,printAge-q.y*.36);
        track=shoe*(1.-step(22.,index))*step(0.,index)*(.89+.11*sin(q.y*388.));
        water=max(water,track);
        slopes=mix(slopes*1.27,slopes*.077,water)+seep*ripple(xz,vec2(-.58,-40.51),.33)*.16;
        texOffset=slopes*.253;
        rough=mix(.535,.106,water);
        albedo*=mix(1.2,.54,water)*(1.-.85*track);
        #else
        water=smoothstep(.193,.277,h+sin(xz.x*6.+1.4)*.012);
        float inMarket=smoothstep(-16.73,-15.3,p.z)*(1.-smoothstep(-14.,-11.,p.z));
        water=max(water,.87*inMarket*smoothstep(.09,.25,h));
        vec2 ripples=ripple(xz,vec2(.37,-3.03),.05)+ripple(xz,vec2(-.54,-6.384),.57)+ripple(xz,vec2(.49,-10.55),.31)+ripple(xz,vec2(-.43,-24.048),.02)+ripple(xz,vec2(.409,-27.86),.84)+ripple(xz,vec2(.693,-14.182),.39)+ripple(xz,vec2(-2.464,-18.7),.68);
        vec2 micro=texture2D(uBump,stainUV*3.+vec2(0.,uTime*.014)).rg-.5;
        slopes=mix(slopes*2.17,slopes*.18,water)+ripples*.116+micro*.138;
        texOffset=(slopes+micro*.27)*.213;
        rough=mix(.528,.119,water);
        albedo*=vec3(1.8,2.27,2.676)*mix(1.76,.716,water)*clamp(h*2.63+.451,.29,1.42);
        #endif
      #endif
      vec3 local=normalize(vec3(slopes,sqrt(max(1.-dot(slopes,slopes),.036))));
      n=normalize(frame(n,p,vMap)*local);
    #endif
  #endif
  #if defined(TILES) || defined(PORK)
    vec2 stepUV=vec2(.0011,0.);
    float height=diff.g;
    vec2 slope=vec2(height-texture2D(uMap,vMap+stepUV).g,height-texture2D(uMap,vMap+stepUV.yx).g);
    #ifdef TILES
      float glaze=smoothstep(.074,.46,height);
      rough=mix(.794,.219,glaze);
      slope+=.019*sin(vMap.yx*vec2(99.,121.));
      n=normalize(frame(n,p,vMap)*normalize(vec3(slope*.884,1.)));
    #else
      n=normalize(frame(n,p,vMap)*normalize(vec3(slope*1.68,1.)));
      rough=.288+height*.229;
    #endif
  #endif
  #ifdef WEATHER
    vec2 coord=vec2((p.x+p.z*.962)*.45,p.y*.38);
    float grime=texture2D(uGrime,coord+vec2(.25,-.44)).r;
    float streaks=texture2D(uGrime,coord*vec2(1.62,.29)).r;
    float damp=sat(1.-p.y*.61);
    float w=smoothstep(.04,.36,grime+streaks*.42-damp*.081);
    albedo*=mix(vec3(.274,.32,.288),vec3(1.076),w);
    rough=mix(rough,.295,(1.-w)*.65);
  #endif
  float spec=vBaked.w;
  vec3 irradiance=vBaked.rgb;
  vec3 spill=vSpill;
  if(vAtlas.x>0.){
    irradiance=texture2D(uLightmap,vAtlas).rgb;
    spill=texture2D(uMarketMap,vAtlas).rgb;
  }
  float swing=1.+.031*cos(3.63*uTime+p.x*1.77+p.z*.66);
  irradiance=12.*(irradiance*irradiance+uCircuit*swing*spill*spill);
  float emission=vTint.w;
  #ifdef PENDANT
    emission*=uCircuit;
    irradiance+=vec3(.054,.038,.04)*(1.-uCircuit);
    if(vTint.w>1.&&uCircuit<.1)albedo*=.54;
  #endif
  #ifdef GLASS
    vec2 q = vec2(p.x+p.z,p.y);
    vec3 stain=texture2D(uGrime,q*vec2(.468,.734)).rgb;
    float grain=texture2D(uGrime,q*vec2(3.456,.49)).r;
    float blind=step(.929,fract(q.x*17.));
    albedo*=clamp(.113+stain*.99+grain*.52-.12*blind,.028,.96);
    #ifdef SHAFT
      float course=floor((p.y-1.98)/2.89);
      float roomY=mod(p.y-1.98,2.89);
      float side=abs(gn.z)>.6?p.x-13.95:p.z+40.92;
      float size=abs(gn.z)>.6?3.:2.72;
      float pane=abs(gn.z)>.6?mod(side,size)-1.5:mod(side+1.36,size)-1.36;
      float seed=fract(sin(dot(vec2(course,floor((side-pane)/size+.5)),vec2(3.24,7.26)))*367.);
      float where=fract(uTime*.046+seed);
      float cx=pane-mix(-2.3,2.3,smoothstep(.41,.84,where));
      float human=resident(vec2(cx,roomY),floor(fract(seed*13.)*4.),uTime*.83+seed,.018);
      albedo*=1.-human*step(.47,seed)*step(uCross.w,1.3);
      float warm=step(albedo.b,albedo.r);
      emission*=1.-.58*uBridge.x*step(.41,seed);
      emission*=1.+.091*(uTv-1.)*(1.-warm);
      albedo*=.81+.17*cos(pane*8.12)+.18*roomY;
    #endif
    if(p.x<2.&&p.z<-33.039 && p.z>-35.043){
      albedo*=1.-resident(vec2(p.x-uVisitor,p.y-1.98),0.,uTime*.87,.016);
    }
    if(p.z<-35.05 && p.x < 1.28){
      float depth=-p.z;
      float nearGranny=1.-smoothstep(.49,.57,abs(depth-41.97));
      float glide=fract(uTime*.065+floor(depth*.237)*.811);
      float side=(depth-41.97)-uHouse.z;
      float dx=nearGranny>.5 ? side-.144 : fract(depth*.239)*4.18-mix(-2.,6.,smoothstep(.24,.84,glide));
      if(depth>47.3) dx=p.x-(uHouse.w>0.?max(0.,1.98-uHouse.w*.338):3.);
      bool waiting=nearGranny>.5||depth>47.3;
      float role=nearGranny>.5?2.:depth>47.3?0.:mod(floor(depth*.237),2.);
      float y=p.y-1.98-.106*nearGranny+.007*sin(uTime*1.8);
      albedo*=1.-resident(vec2(dx+(grain-.406)*.012,y),role,waiting?-1.:uTime*.78,.012);
      if(depth>42.625&&depth<43.84&&p.x<0.)emission*=mix(.173,uTv,step(.5,uChannel));
    }
  #endif
  #ifdef CRT
    vec2 q=vec2((-p.z-5.047)/.352,(p.y-1.154)/.273);
    if(p.z<-40.)q=vec2((-p.z-43.168)/.352,(p.y-3.388)/.273);
    #ifdef DINING
    q=vMap-.5;
    #endif
    float noise=fract(sin(dot(floor(q*vec2(216.,163.)),vec2(28.151,17.371))+floor(uTime*29.))*541.456);
    float scan=sin(q.y*684.25)*.053+.94;
    float field=1.-smoothstep(.365,.56,max(abs(q.x),abs(q.y)));
    float bars=fract(q.x+q.y*.57+uTime*.012);
    vec3 pattern=vec3(.132,.283,.392)+vec3(.23,.417,.318)*smoothstep(.52,.59,bars);
    float y=.212+.048*sin(q.x*11.);
    if(q.y<y&&q.y>y-.029&&abs(q.x)<.283) pattern=vec3(.929);
    if(length(vec2(q.x-.226,q.y-.091))<.089)pattern=vec3(.951,.671,.142);
    if(q.y<-.256&&q.y>-.358)pattern=vec3(.083,.194,.236)+step(.521,fract((q.x+uTime*.125)*14.))*.4;
    if(p.z>-20.){
      vec2 raster=q*(1.+.085*dot(q,q))+.5;
      raster.x+=.002*sin(154.*q.y+uTime*4.);
      pattern=texture2D(uProgramme,raster).rgb;
      pattern.r=mix(pattern.r,texture2D(uProgramme,raster+vec2(.006,0.)).r,.39);
    }else if(uChannel>1.5)pattern=vec3(.52,.56,.612)*noise;
    emission=uChannel<.5?.033:field*uTv;
    albedo=(pattern+noise*.086)*scan;
    #ifdef DINING
      float line=sin(26.*uTime+q.y*18.);
      emission=mix(.014,field*uTv*1.43,uDiningTV);
      albedo=mix(vec3(.018,.027,.028),mix(vec3(.066,.186,.293),vec3(.694,.815,.832),noise*.34+step(.05,bars)*.094+step(.481,bars)*.26)*scan*(.84+.12*line),uDiningTV);
    #endif
  #endif
  #ifdef RED
    emission*=uHouse.y;
  #endif
  float flicker=mix(1.,uFlicker,smoothstep(-12.65,-9.645,p.z)*(1.-smoothstep(-9.645,-6.867,p.z)));
  if(p.z < -9.54 && p.z > -9.7 && p.y > 2.4 && emission > 4.)flicker=uFlicker;
  
  vec3 outgoing=albedo*(irradiance+emission)*flicker;
  vec3 highlights=vec3(0.);
  float gloss=1.-rough;
  float ndv=sat(dot(n,eye));
  float fresnel=pow(1.-ndv,4.);
  float shininess=8.+145.*gloss*gloss;
  vec3 r=reflect(-eye,n);
  if(emission<.9){
    float strength=0.,relief=0.;
    for(int i=0;i<7;i++){
      vec3 delta=uSource[i].xyz-p;
      float d2=dot(delta,delta);
      float att=sat(1.-d2/uSource[i].w);
      if(att<=.001)continue;
      vec3 l=delta*inversesqrt(max(.00001,d2));
      vec3 energy=uPower[i]*att*att/(d2+.296);
      float ndl=dot(n,l);
      float w=dot(energy,vec3(.33));
      relief+=w*(ndl-dot(gn,l));
      strength+=w;
      float angle=max(.002,dot(n,normalize(eye+l)));
      highlights+=energy*pow(angle,shininess)*sat(ndl*3.)*(.17+.92*gloss);
    }
    outgoing*=clamp(1.+relief/(.094+strength)*1.41,.314,1.675);
    #ifdef PORK
      if(vMap.x<.51||vMap.y>.496){
        outgoing+=albedo*vec3(.289,.038,.027)*(.29+gloss)*(fresnel+.061)*uCircuit;
        outgoing+=albedo*vec3(.138,.041,.028)*sat(strength)*uCircuit;
      }
    #endif
    highlights*=min(1.,dot(irradiance,vec3(.78)));
    outgoing+=highlights*spec*(.412+fresnel)*flicker;
    outgoing+=vec3(.054,.08,.092)*spec*fresnel*sat(r.y+.2);
  }
  if(p.z<-33.6){
    float red=exp(-.398*dot(p-vec3(-.34,4.18,-46.821),p-vec3(-.34,4.18,-46.821)));
    outgoing+=uHouse.y*red*vec3(2.67,.056,.008)*(albedo+.046);

  }
  if(uCut>0.) {
    float elapsed=uCut-clamp((p.z+26.)*.142,0.,3.61);
    float dim=smoothstep(.0,.215,elapsed)*(1.-smoothstep(9.,10.4,elapsed));
    dim*=smoothstep(-28.75,-25.,p.z)*(1.-smoothstep(-4.,-.2,p.z));
    vec3 unlit=outgoing*vec3(.037,.076,.102);
    float warm=smoothstep(.11,.48,albedo.r-albedo.g);
    outgoing=mix(outgoing,unlit+outgoing*warm*.23,dim);
  }
  #ifdef PAIL
    if(vTint.g>vTint.r&&vTint.r<.087&&gn.y>.6){
      float d=length(basin);
      float lip=smoothstep(.193,.205,d);
      vec2 w=vec2(sin(45.*basin.y+4.*uTime),cos(66.*basin.x-5.*uTime))*(.009+.36*uWater.z);
      vec3 N=normalize(gn+vec3(w.x,0.,w.y)-vec3(basin.x,0.,basin.y)*lip);
      vec3 V=normalize(cameraPosition-p);
      vec3 R=reflect(-V,N);
      float f=.032+.95*pow(1.-max(0.,dot(V,N)),4.);
      float exterior=smoothstep(7.6,9.,p.x)*(1.-smoothstep(22.,24.,p.x));
      float tube=exp(-abs(R.z+.28*R.x-.264)*68.)*smoothstep(.1,.44,R.y);
      vec3 sky=mix(vec3(.067,.086,.064)+vec3(2.3,2.6,2.15)*tube,vec3(.64,.93,1.2)*(.26+smoothstep(.7,.98,R.y)),exterior);
      vec2 q=basin+w*.12;
      float shape=1.-smoothstep(.044,.051,length(q-vec2(.0,.058)));
      shape=max(shape,1.-smoothstep(.083,.1,length(vec2(q.x,(q.y+.13)*.55))));
      sky*=1.-shape*uWater.w*.97;
      vec3 bed=mix(vec3(.013,.023,.019),vec3(.089,.017,.009),smoothstep(.09,.208,length(basin+R.xz*.05)));
      outgoing=bed*.65+outgoing*.16+sky*(f+.052)+lip*.021;
    }else if(cameraPosition.x>7.61){
      outgoing+=vec3(.037,.056,.074)*(.056+.56*pow(1.-ndv,2.));
    }
  #endif
  #ifdef SHAFT
    float fade=1.-.58*uBridge.x*exp(-abs(p.y-3.3)*.08);
    outgoing*=fade;
    vec2 shift=p.xz-vec2(14.28,-39.31);
    float lamp=exp(-dot(shift,shift)*1.09);
    outgoing+=vec3(.62,.27,.083)*lamp*albedo*max(0.,gn.y);
    #ifdef DECK
      outgoing+=vec3(.018,.027,.032)*water*(1.-track)*(1.-.74*step(19.9,p.x));
      outgoing*=1.-.72*track;
      outgoing+=.042*track*vec3(.35,.48,.6)*(.5+.5*sin(p.x*289.));
    #endif
  #endif
  #ifdef WORKFLOOR
    // Blurred shadow under the belt-driven fan, faded against the spot lamps.
    vec2 delta=p.xz-vec2(31.08,-41.271);
    float range=length(delta);
    float angle=atan(delta.y,delta.x)+uFanAngle;
    float vane=pow(.5+.5*cos(angle*3.+.35*range),3.);
    float shade=(1.-smoothstep(.77,1.96,range))*(.063+.137*vane);
    outgoing*=1.-shade;
    vec2 lightUV=p.xz*vec2(.46,.64);
    float oil=smoothstep(.33,.51,texture2D(uGrime,lightUV).r);
    outgoing+=vec3(.012,.017,.016)*oil*(.32+fresnel);
  #endif
  float outage=p.x>23.82?0.:switchedOff(-p.z);
  if(p.x>.96&&p.x<8.69&&p.y<4.858&&p.y>1.86&&p.z<-39.57&&p.z>-44.76)outage=max(outage,uBridge.y);
  // Leave a faint diffuse silhouette. Even 1% of an HDR tube's radiance
  // stays conspicuous after tone mapping. The torch is added separately.
  vec3 unpowered=albedo*vec3(.002,.003,.0035)/(1.+emission);
  outgoing=mix(outgoing,unpowered,outage);
  if(p.z<-39. && p.z>-45. && p.x<1.3){
    float pool=1.-smoothstep(.12,1.55,abs(p.z+41.97));
    outgoing+=albedo*vec3(.43,.219,.063)*pool*uDoor*smoothstep(-.3,1.26,p.x);
  }
  if(p.x>1.22&&p.x<7.87&&p.z< -39.62&&p.z> -44.74&&p.y>1.94&&p.y<4.71){
    float shade=mix(uRoom.x,uRoom.y,smoothstep(4.54,4.96,p.x));
    vec2 q=p.xz-vec2(3.279,-42.4);
    float blade=smoothstep(.86,.998,cos(3.*(atan(q.y,q.x)+uRoom.w)))*(1.-smoothstep(.45,1.64,length(q)));
    outgoing*=mix(.081,1.,shade)*(1.-.18*blade);
    vec3 burner=p-vec3(6.636,2.965,-40.044);
    if(abs(length(burner.xz)-.077)<.011&&abs(burner.y)<.017)outgoing*=uRoom.z;
    outgoing+=uRoom.z*vec3(.009,.047,.156)*exp(-dot(burner,burner)*29.)*(1.-outage);
  }
  if(uHaunt.w>0.&&p.x<-.42&&abs(p.z+45.365)<.62&&p.y<3.07){
    vec3 d=p-vec3(-.815,2.246,-45.365);
    outgoing+=uHaunt.w*vec3(.53,.016,.002)*exp(-dot(d,d)*8.);
    d.z=abs(d.z)-.167;
    outgoing+=uHaunt.w*vec3(4.,.29,.01)*exp(-dot(d,d)*180.);
  }
  if(abs(p.z+39.76)<.68&&p.x<-.42&&p.x> -1.19&&p.y<3.1){
    float bulb=smoothstep(-.07,.07,p.z+39.76);
    outgoing*=1.-mix(uHaunt.x,uHaunt.y,bulb)*.983;
    outgoing+=uHaunt.w*vec3(.69,.026,.002)*exp(-19.*dot(p-vec3(-.79,2.24,-39.76),p-vec3(-.79,2.24,-39.76)));
  }
  if(uHaunt.w>0.&&abs(p.x)<1.2&&p.z< -42.&&abs(p.y-1.98)<.055){
    float h=(p.z+46.48)*.285;
    vec2 twins=abs(p.x-vec2(-.18,.27)-h*vec2(-.18,.32));
    float width=.115+.093*smoothstep(.29,.61,h)-.108*smoothstep(.7,.79,h);
    float shadow=smoothstep(width-.035,width+.035,min(twins.x,twins.y));
    float bounce=exp(-.73*pow(abs(p.z+44.14),2.)-1.4*sq(p.x+.06));
    outgoing+=uHaunt.w*vec3(.15,.013,.003)*bounce*(albedo+.079)*mix(1.,shadow,1.-smoothstep(.84,.91,h));
  }
  if(uLamp>.005) {
    vec3 d=uFlash-p;
    float d2=dot(d,d);
    vec3 l=d*inversesqrt(d2);
    float cosine=dot(n,l);
    float b=beam(p+gn*.006,cosine)*uLamp;
    float spot=pow(sat(dot(n,normalize(eye+l))),shininess);
    outgoing+=b*vec3(1.,.846,.624)*(albedo*(.07+sat(cosine))+.24*spot*spec)*10./(.85+d2);
  }
  #ifdef WET
    vec2 screenUV=gl_FragCoord.xy/uSize;
    vec2 uv=vec2(screenUV.x,1.-screenUV.y)+texOffset*vec2(.41,1.12);
    vec3 reflected=texture2D(uReflection,uv).rgb;
    float mixAmt=(.113+.887*pow(1.-ndv,3.4))*mix(.155,.933,water);
    #ifdef DECK
    mixAmt*=step(.78,gn.y)*step(1.84,p.y)*step(p.y,2.027)*(.32+.55*water)*(1.-track*.97)*(1.-.32*step(19.9,p.x));
    #endif
    #ifdef HALL
    mixAmt*=.54+.26*water;
    mixAmt*=1.-.885*track;
    #endif
    outgoing=outgoing*(1.-.609*mixAmt)+reflected*mixAmt;
  #endif
  float fog=1.-exp(-distanceToView*(.0125+smoothstep(7.,28.,distanceToView)*.038));
  vec3 haze=mix(vec3(.028,.063,.069),vec3(.212,.328,.412),smoothstep(3.,17.,p.y));
  #ifdef SHAFT
    haze=mix(vec3(.013,.029,.037),vec3(.162,.268,.354),smoothstep(1.,26.,p.y));
    haze*=1.-.34*uBridge.x;
    fog=1.-exp(-distanceToView*(.013+smoothstep(6.,32.,distanceToView)*.021));
  #endif
  float redScatter=exp(-.077*dot(p-vec3(.48,1.42,-15.78),p-vec3(.48,1.42,-15.78)));
  haze=mix(haze,vec3(.189,.021,.012),redScatter*sat(uCircuit));
  #ifdef OUTSIDE
    haze=vec3(.175,.225,.266);
  #endif
  haze*=1.-.965*outage;
  vec3 combined=mix(outgoing,haze,fog);
  #ifdef HORIZON
    combined=mix(combined,vec3(.408,.578,.674),smoothstep(8.,11.11,p.y)*(1.-outage));
  #endif
  gl_FragColor=vec4(combined,1.);
}
`

export const fullscreenVertex = /* glsl */ `
  varying vec2 vUv;
  void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
export const finish = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uScreen;
  uniform vec4 uBridge;
  uniform float uTime,uExposure;
  uniform vec2 uSize;
  float noise(vec2 p){
    return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
  }
  vec3 film(vec3 c){
    return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  }
  void main(){
    vec2 uv=vUv;
    vec2 centered=uv-.5;
    float r2=dot(centered,centered);
    vec3 base=texture2D(uScreen,uv).rgb;
    vec3 halo=textureLod(uScreen,uv,3.).rgb*.27+textureLod(uScreen,uv,4.5).rgb*.29+
              textureLod(uScreen,uv,5.5).rgb*.27+textureLod(uScreen,uv,6.8).rgb*.17;
    vec3 c=base+.274*max(halo-.117,0.)+.044*halo;
    c*=uExposure*(1.-smoothstep(.02,.62,r2)*.68);
    c=film(c);
    c=mix(vec3(dot(c,vec3(.239,.641,.12))),c,.948);
    c=pow(max(vec3(0.),c),vec3(.465,.452,.45));
    c=c*vec3(.998,.999,.97)+vec3(.004,.008,.008);
    float grain=noise(gl_FragCoord.xy+fract(uTime*.51)*84.36)-.5;
    gl_FragColor=vec4((c+grain*.029)*(1.-uBridge.w),1.);
  }
`
