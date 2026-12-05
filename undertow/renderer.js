'use strict';
const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'});
function shader(kind,source){const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const vert=`attribute vec3 pos,norm,tint;attribute vec2 uv;attribute float mat;
uniform vec3 eye,rightV,upV,front,offset;uniform float mirror,model,angle,ratio,focal;
varying vec3 P,N,C;varying vec2 T;varying float M;
void main(){float c=cos(angle),s=sin(angle);mat3 rot=mat3(c,0.,-s,0.,1.,0.,s,0.,c);P=rot*pos+offset;N=rot*norm;C=tint;T=uv;M=mat;vec3 q=P;q.y*=mirror;vec3 d=q-eye;vec3 v=vec3(dot(d,rightV),dot(d,upV),dot(d,front));if(model>.5){v=P;P=eye+rightV*v.x+upV*v.y+front*v.z;N=rightV*N.x+upV*N.y+front*N.z;}gl_Position=vec4(v.x*focal/ratio,v.y*focal,v.z*1.001-.091,v.z);}`;
const frag=`precision highp float;
varying vec3 P,N,C;varying vec2 T;varying float M;
uniform vec3 eye;uniform sampler2D grain,signs,albedo,normalMap;uniform float clock,mirror,flash,model;
vec3 lamp(vec3 p,vec3 color,vec3 n,vec3 v,float gloss){vec3 d=p-P;float d2=dot(d,d);vec3 l=normalize(d);return color*(max(dot(n,l),0.)+pow(max(dot(n,normalize(l+v)),0.),gloss)*1.8)/(1.+.16*d2);}
void main(){vec3 n=normalize(N);vec3 v=normalize(eye-P);vec3 a=abs(n);vec2 st=a.y>.55?P.xz:(a.x>.55?P.zy:P.xy);
vec4 tex=texture2D(grain,st*.15),detail=texture2D(grain,st*1.9);float grime=tex.r*.65+detail.g*.35;vec3 base=C*(.59+grime*.68);
if(M<.5){vec2 uv=st*.42;vec3 scan=texture2D(albedo,uv).rgb;vec3 nm=texture2D(normalMap,uv).rgb*2.-1.;base*=mix(vec3(.22),scan*1.85,.88);n=normalize(n+(a.y>.55?vec3(nm.x,0.,nm.y):a.x>.55?vec3(0.,nm.y,nm.x):vec3(nm.x,nm.y,0.))*.64);float joint=min(abs(fract(st.x/3.)-.5)*3.,abs(fract(st.y/2.)-.5)*2.);base*=mix(.48,1.,smoothstep(0.,.022,joint));base-=vec3(.065)*smoothstep(.55,.78,tex.r)*(.5+.5*sin(st.x*44.));}
if(M>1.5&&M<2.5){base*=.75+.25*detail.r;n=normalize(n+vec3((tex.r-.5)*.09,0.,(detail.g-.5)*.045));}
if(M>4.5&&M<5.5){vec4 t=texture2D(signs,T);if(t.a<.25)discard;base=t.rgb*(.8+.22*grime);}
vec3 light=vec3(.2,.25,.28)+max(n.y,0.)*.15;
for(int i=0;i<6;i++){float z=-1.+float(i)*5.;light+=lamp(vec3(-4.,3.5,z),vec3(1.8,.66,.24),n,v,24.)+lamp(vec3(3.8,3.9,z+1.5),vec3(.54,1.23,1.57),n,v,42.);}
light+=lamp(eye+vec3(.1,-.3,.2),vec3(.19,.25,.24)+flash*vec3(.9,2.,2.8),n,v,22.);
float groundAO=1.;if(M>1.5&&M<2.5){vec2 t=P.xz;float nearest=min(length(max(abs(t-vec2(-1.9,4.))-vec2(1.05,.675),0.)),min(length(max(abs(t-vec2(2.,10.8))-vec2(1.1,.8),0.)),length(max(abs(t-vec2(-1.2,17.8))-vec2(1.25,.7),0.))));groundAO=.32+.68*smoothstep(0.,1.14,nearest);base*=.56+texture2D(albedo,st*.49).r;}float wallAO=mix(.64,1.,smoothstep(0.,.94,min(P.y,abs(5.45-P.y))));vec3 col=base*light*groundAO*wallAO;if(M>2.5&&M<3.5)col=C*2.6;
float dist=length(eye-P);float fog=1.-exp(-dist*.019);col=mix(col,vec3(.095,.141,.148),fog);
if(M>5.5){float f=1.-smoothstep(.0,.5,length(T-.5));gl_FragColor=vec4(C,f*f*.22);return;}
col=pow(max(col,vec3(0.)),vec3(.79));float alpha=1.;if(M>1.5&&M<2.5)alpha=clamp(.27+smoothstep(.37,.61,tex.r)*.63+abs(v.y)*.20,.3,.98);
if(mirror<0.)col*=vec3(.51,.62,.65);gl_FragColor=vec4(col,alpha);}`;
let program,U={},attrib=[],batch=[],seed=71;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function texture(unit,source){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
function initGL(){
program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
for(const k of 'eye rightV upV front offset mirror model angle ratio focal grain signs albedo normalMap clock flash'.split(' '))U[k]=gl.getUniformLocation(program,k);
attrib=['pos','norm','tint','uv','mat'].map(k=>gl.getAttribLocation(program,k));
let c=document.createElement('canvas');c.width=c.height=512;let ctx=c.getContext('2d'),im=ctx.createImageData(512,512);
const grids=[8,32,128].map(n=>Float32Array.from({length:n*n},rand));
function sample(x,y,n,grid){const a=x*n/512,b=y*n/512,i=a|0,j=b|0,u=a-i,v=b-j;const at=(i,j)=>grid[(i%n)+(j%n)*n];return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v}
for(let y=0;y<512;y++)for(let x=0;x<512;x++){let k=(x+y*512)*4;im.data[k]=255*(.44*sample(x,y,8,grids[0])+.28*sample(x,y,32,grids[1])+.13*sample(x,y,128,grids[2])+.15*rand());im.data[k+1]=255*rand();im.data[k+2]=125;im.data[k+3]=255}ctx.putImageData(im,0,0);texture(0,c);
c=document.createElement('canvas');c.width=1024;c.height=512;ctx=c.getContext('2d');['B—07','PUMP STATION','07   //   排 水','←  SERVICE','EXIT   /   出口','DANGER   高压','潮  位  线','INTAKE   02'].forEach((s,i)=>{ctx.fillStyle=i===4?'#8effbd':i===5?'#ffac55':'#dfdcc7';ctx.font='900 50px Arial';ctx.fillText(s,6,i*64+52,980)});texture(1,c);scannedSurfaces.forEach((url,i)=>{const im=new Image();texture(2+i,c);im.onload=()=>texture(2+i,im);im.src=url});gl.uniform1i(U.albedo,2);gl.uniform1i(U.normalMap,3);gl.uniform1i(U.grain,0);gl.uniform1i(U.signs,1);gl.enable(gl.DEPTH_TEST);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}
const sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(v=>v/(Math.hypot(...a)||1));
function quad(a,b,c,d,color,m=1,uv=[[0,0],[1,0],[1,1],[0,1]]){let n=unit(cross(sub(b,a),sub(c,a)));for(const i of [0,1,2,0,2,3])batch.push(...[a,b,c,d][i],...n,...color,...uv[i],m)}
function box(x,y,z,w,h,l,col,m=1){let a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2,e=z-l/2,f=z+l/2;const pts=[[a,c,e],[b,c,e],[b,d,e],[a,d,e],[a,c,f],[b,c,f],[b,d,f],[a,d,f]];for(const face of [[3,2,1,0],[4,5,6,7],[0,4,7,3],[2,6,5,1],[7,6,2,3],[0,1,5,4]])quad(...face.map(i=>pts[i]),col,m)}
function tube(a,b,r,col,m=1,steps=16){const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),v=cross(axis,u);function point(p,i){const t=i*2*Math.PI/steps;return p.map((q,k)=>q+r*(u[k]*Math.cos(t)+v[k]*Math.sin(t)))}for(let i=0;i<steps;i++){let c=point(a,i),d=point(a,i+1),e=point(b,i+1),f=point(b,i);quad(c,d,e,f,col,m);quad(a,d,c,c,col,m);quad(b,f,e,e,col,m)}}
function mesh(){let buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(batch),gl.STATIC_DRAW);let count=batch.length/12;batch=[];return{buffer,count}}
function draw(mesh,x=0,y=0,z=0,ang=0){gl.uniform3f(U.offset,x,y,z);gl.uniform1f(U.angle,ang);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);let off=0;[3,3,3,2,1].forEach((n,i)=>{gl.enableVertexAttribArray(attrib[i]);gl.vertexAttribPointer(attrib[i],n,gl.FLOAT,false,48,off*4);off+=n});gl.drawArrays(gl.TRIANGLES,0,mesh.count)}
