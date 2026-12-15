import * as T from './vendor/three.module.js'
import {lights,blocks,V,hotspots} from './world.js'

// Voxelise the alley, trace visibility from irradiance probes, then transfer
// diffuse radiance between the hit surfaces. All values stay in linear HDR.
export const low=V(-7,0,-45),size=V(14,11.2,53.2)
export function probes(){
 const nx=35,ny=28,nz=133,plane=nx*ny,L=plane*nz,R=24,pitch=.4
 const solid=new Uint16Array(L),albedo=[0,0,0,.084,.078,.076],color=new T.Color()
 const idx=(x,y,z)=>x+y*nx+z*plane
 for(const [x,y,z,w,h,d,col] of blocks){
  const a=albedo.length/3
  color.set(col)
  albedo.push(color.r,color.g,color.b)
  const startX=Math.max(0,Math.floor((x-w-low.x)/pitch)),endX=Math.min(nx,Math.ceil((x+w-low.x)/pitch))
  const startZ=Math.max(0,Math.floor((z-d-low.z)/pitch)),endZ=Math.min(nz,Math.ceil((z+d-low.z)/pitch))
  for(let k=startZ;k<endZ;k++)for(let j=Math.max(0,Math.floor((y-h)/pitch));j<Math.min(ny,Math.ceil((y+h)/pitch));j++)
   solid.fill(a,idx(startX,j,k),idx(endX,j,k))
 }
 const direct=new Float32Array(L*3),sky=new Float32Array(L*3),hits=new Int32Array(L*R),tint=new Uint16Array(L*R)
 const dirs=Array.from({length:R},(_,d)=>{
  let y=(d+.5)*2/R-1,r=Math.sqrt(1-y*y)
  return [r*Math.cos(2.39996*d),y,r*Math.sin(2.39996*d)]
 })
 for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const id=idx(i,j,k),o=id*3
  if(solid[id]) continue
  const x=(i+.5)*pitch+low.x,y=(j+.5)*pitch,z=(k+.5)*pitch+low.z
  for(const [p,E] of lights){
   let dist=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2
   if(dist>49)continue
   let f=.31/(.77+dist)
   direct[o]+=E.x*f;direct[o+1]+=E.y*f;direct[o+2]+=E.z*f
  }
  for(let d=0;d<R;d++){
   let [dx,dy,dz]=dirs[d],X=i+.5,Y=j+.5,Z=k+.5,last=id
   for(let step=0;step<40;step++){
    X+=dx;Y+=dy;Z+=dz
    if(X<0||Z<0||X>=nx||Z>=nz||Y>=ny||step==39){
     const e=(dy>.02?1:.18)/R,warm=Math.max(0,-dz)**8
     sky[o]+=(.69+1.76*warm)*e;sky[o+1]+=(.836+.46*warm)*e;sky[o+2]+=1.56*e;break
    }
    const t=idx(X|0,Y|0,Z|0)
    if(Y<0||solid[t]){
     hits[id*R+d]=last;tint[id*R+d]=Y<0?1:solid[t];break
    }
    last=t
   }
  }
 }
 let prev=sky.slice()
 for(let bounce=0;bounce<2;bounce++){
  const next=sky.slice()
  for(let p=0;p<3*L;p++)prev[p]+=direct[p]
  for(let p=0;p<L;p++)if(!solid[p]){
   let r=0,g=0,b=0
   for(let n=p*R;n<(p+1)*R;n++){
    const a=3*tint[n],i=3*hits[n]
    r+=albedo[a]*prev[i];g+=albedo[a+1]*prev[i+1];b+=albedo[a+2]*prev[i+2]
   }
   next[3*p]+=r/R;next[3*p+1]+=g/R;next[3*p+2]+=b/R
  }
  prev=next
 }
 const data=new Uint16Array(L*4)
 for(let i=0;i<L;i++)for(let c=0;c<3;c++)data[i*4+c]=T.DataUtils.toHalfFloat(prev[i*3+c])
 const tex=new T.Data3DTexture(data,nx,ny,nz)
 tex.type=T.HalfFloatType;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
export function localLights(){
 const shadowLights=hotspots.filter(l=>l[1]===1).slice(0,2)
 const rows=64,tiles=Array.from({length:rows},(_,i)=>lights.filter(([p])=>Math.abs(p.z+i-12)<7.5))
 const slots=Math.max(...tiles.map(t=>t.length)),data=new Float32Array(rows*slots*2*4)
 for(const [row,nearby] of tiles.entries()){
  nearby.forEach(([p,E],i)=>data.set([p.x,p.y,p.z,shadowLights.findIndex(l=>l[2]===E)+1,E.x,E.y,E.z,1],(row*slots+i)*8))
 }
 const tex=new T.DataTexture(data,2*slots,rows,T.RGBAFormat,T.FloatType)
 tex.needsUpdate=true
 return tex
}
export const noise=`
float hash31(vec3 p) {
 p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p){
 vec3 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(hash31(a),hash31(a+vec3(1,0,0)),f.x),mix(hash31(a+vec3(0,1,0)),hash31(a+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash31(a+vec3(0,0,1)),hash31(a+vec3(1,0,1)),f.x),mix(hash31(a+vec3(0,1,1)),hash31(a+1.),f.x),f.y),f.z);
}`
export const skyShader=`
varying vec2 vUv;
${noise}
float density(vec3 p){
 vec3 q=p*vec3(.34,.48,.34);
 float a=noise3(q)*.57+noise3(q*2.46)*.25+noise3(q*5.21)*.115+noise3(q*12.7)*.05+noise3(q*29.8)*.027;
 return clamp((a-.485-.086*pow(abs(p.y-2.8),1.45))*5.8,0.,1.);
}
void main(){
 float phi=(vUv.x-.5)*6.2831853,theta=(vUv.y-.5)*3.14159265;
 vec3 d=vec3(sin(phi)*cos(theta),sin(theta),-cos(phi)*cos(theta));
 vec3 sun=normalize(vec3(-.019,.111,-1.));
 float h=max(0.,d.y),k=max(0.,dot(d,sun));
 vec3 base=mix(vec3(1.29,.59,.44),vec3(.074,.159,.486),smoothstep(.02,.54,h));
 base=mix(base,vec3(.024,.074,.224),smoothstep(.45,.95,h));
 base+=vec3(1.504,.515,.157)*pow(k,26.)+vec3(2.274,1.118,.346)*pow(k,302.)+vec3(16.,12.,7.)*smoothstep(.99985,.99996,k);
 vec3 clouds=vec3(0);float trans=1.;
 if(h>.024){
  float start=1.24/h;
  float delta=min(.46,3.4/(h*26.));
  for(int i=0;i<32;i++){
   vec3 p=d*(start+(float(i)+.5)*delta)+vec3(10.4,0.,-2.31);
   float den=density(p);
   if(den>.001){
    float bright=clamp(.51+2.05*(den-density(p+sun*.46)),0.,1.);
    vec3 col=mix(vec3(.116,.087,.236),vec3(.434,.227,.39),bright)*(.58+.56*h);
    col+=vec3(3.69,1.084,.208)*pow(bright,2.)*(.22+.91*k*k);
    float a=1.-exp(-den*delta*3.1);
    clouds+=trans*a*col;trans*=1.-a;
   }
   if(trans<.012)break;
  }
 }
 vec3 lit=mix(base,base*trans+clouds,smoothstep(.01,.083,h));
 lit+=vec3(.945,.354,.108)*pow(k,214.)+vec3(.728,.154,.142)*pow(k,41.);
 gl_FragColor=vec4(lit,1.);
}`

// Depth from each of the two lanterns, generated once for the static alley.
export function shadows(renderer,shells,atlas){
 const result={},scene=new T.Scene()
 const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{atlas:{value:atlas}},
  vertexShader:`attribute float kind; varying float k; varying vec2 st;
    void main(){k=kind;st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D atlas; varying float k; varying vec2 st;
    void main(){
      if(k>10.5&&k<13.5){
       vec2 offset=k<11.5?vec2(0.,.5):k<12.5?vec2(.5,.5):vec2(0.);
       if(texture2D(atlas,offset+st*.498+.001).a<.34)discard;
      }
      gl_FragColor=vec4(0.);
    }`})
 scene.add(new T.Mesh(shells,material))
 const lanterns=hotspots.filter(l=>l[1]===1).slice(0,2)
 for(const [i,[p]] of lanterns.entries()){
  const cam=new T.PerspectiveCamera(139,1,.278,12)
  cam.position.copy(p);cam.up.set(0,0,-1)
  cam.lookAt(p.x,0,p.z)
  const rt=new T.WebGLRenderTarget(1024,1024,{depthTexture:new T.DepthTexture(1024,1024,T.UnsignedIntType)})
  renderer.setRenderTarget(rt);renderer.render(scene,cam)
  result['shadow'+i]=rt.depthTexture
  result['vp'+i]=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 }
 material.dispose()
 return result
}
