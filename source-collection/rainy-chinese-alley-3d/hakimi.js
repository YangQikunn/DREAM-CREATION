import * as T from './vendor/three.module.js'
import {GLTFLoader} from './lib/GLTFLoader.js'
import {corner,V} from './world.js'
import {lighting} from './shaders.js'

export async function seatHakimi(scene,common){
 const glb=await new GLTFLoader().loadAsync('./hakimi_chibi_rigged.glb')
 const root=glb.scene
 const bone=name=>root.getObjectByName(name)
 const body=bone('ChibiMesh'),tail=bone('Tail'),head=bone('Head')
 const bindTail=tail.quaternion.clone(),bindHead=head.quaternion.clone()
 for(const side of [-1,1]){
  const leg=bone(side===1?'LeftLeg':'RightLeg')
  leg.quaternion.premultiply(new T.Quaternion().setFromEuler(new T.Euler(-1.324,.22*side,.11*side)))
 }
 root.scale.setScalar(.575)
 root.rotation.y=.637
 root.position.copy(corner.pos(.165,1.534,.021))
 const albedo=body.material.map
 body.material=new T.ShaderMaterial({
  uniforms:{...common,albedo:{value:albedo}},
  vertexShader:`
   #include <common>
   #include <skinning_pars_vertex>
   varying vec3 P,N;
   varying vec2 st;
   void main(){
    #include <skinbase_vertex>
    #include <beginnormal_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    st=uv;
    P=(modelMatrix*vec4(transformed,1.)).xyz;
    N=normalize(mat3(modelMatrix)*objectNormal);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
  fragmentShader:`
   uniform sampler2D albedo;
   varying vec3 P,N;
   varying vec2 st;
   ${lighting}
   void main(){
    vec3 n=normalize(N),v=normalize(cameraPosition-P);
    vec3 paint=texture2D(albedo,st).rgb;
    paint=mix(vec3(dot(paint,vec3(.25,.6,.15))),paint,.808);
    vec3 light=totalLight(P,n,v,.009);
    float rim=pow(1.-max(0.,dot(n,v)),2.81)*max(0.,dot(n,normalize(vec3(.4,1.,-.43))));
    vec3 cloth=paint*(light*.48+vec3(.304,.302,.332)*(.95+.27*n.y));
    cloth+=vec3(.852,.444,.173)*rim;
    cloth*=mix(.41,1.,smoothstep(1.55,1.639,P.y));
    gl_FragColor=vec4(fog(cloth,v,length(cameraPosition-P)),1.);
   }`
 })
 scene.add(root)
 const q=new T.Quaternion(),X=V(1,0,0),Y=V(0,1,0)
 function pose(t){
  head.quaternion.copy(bindHead).premultiply(q.setFromAxisAngle(X,-.181-.024*Math.sin(t*1.23)))
  tail.quaternion.copy(bindTail).premultiply(q.setFromAxisAngle(Y,.424+.296*Math.sin(t*1.894)))
  root.updateMatrixWorld(true)
 }
 pose(0)
 const bounds=new T.Box3().setFromObject(root,true)
 return {pose,bounds,vertices:body.geometry.attributes.position.count,name:body.name,triangles:body.geometry.index.count/3}
}
