// Instanced low-poly trees, one matrix each. Three silhouettes share the
// palette of the season and keep the crown inside the radius they were given.
import * as T from './lib/three.module.min.js';
import {season} from './architecture.js';
import {clearance} from './clearance.js';
const PI=Math.PI,hash=(x,z)=>{const s=Math.sin(x*12.9898+z*78.233)*43758.5453;return s-Math.floor(s)};
// [width, height, depth, centre height, offset x, offset z, turn, colour]
// Crowns are white to grey and take the tint of each instance.
const shapes=[
 [[.3,1.5,.3,.75,0,0,0,'#a2643a'],[1.5,.95,1.5,1.72,0,0,.1,'#b7cdbd'],[1.34,.85,1.34,2.28,.07,-.05,.62,'#dfe8d2'],[.86,.52,.86,2.83,-.06,.05,.25,'#ffffff'],[.72,.66,.72,1.62,.5,.42,.8,'#c2d2bd'],[.6,.55,.6,2.1,-.52,-.4,.4,'#cfdcc4']],
 [[.26,1.1,.26,.55,0,0,0,'#8f5a38'],[1.02,1.25,1.02,1.5,0,0,.2,'#b0c8b9'],[.94,1.2,.94,2.55,.03,.02,.75,'#d3dfc9'],[.62,.95,.62,3.5,0,0,.35,'#ffffff']],
 [[.3,.9,.3,.45,0,0,0,'#7d4f35'],[1.6,.55,1.6,1.05,0,0,.1,'#a9c4b8'],[1.28,.6,1.28,1.6,0,0,.6,'#c4dac9'],[.92,.62,.92,2.18,0,0,.2,'#cfddcb'],[.5,.72,.5,2.82,0,0,.7,'#f4f9ea']]
];
function geometry(parts){
 const pos=[],col=[],nor=[],c=new T.Color(),m=new T.Matrix4(),n=new T.Matrix3();
 for(const [w,h,d,y,x,z,turn,color] of parts){
  const g=new T.BoxGeometry(w,h,d).toNonIndexed();
  g.applyMatrix4(m.makeRotationY(turn).setPosition(x,y,z));c.set(color);
  const P=g.attributes.position,N=g.attributes.normal;
  for(let i=0;i<P.count;i+=6){
   if(N.getY(i)<-.9)continue;
   for(let j=i;j<i+6;j++){pos.push(P.getX(j),P.getY(j),P.getZ(j));nor.push(N.getX(j),N.getY(j),N.getZ(j));col.push(c.r,c.g,c.b)}
  }
  g.dispose()
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 return g
}
// Without the packaged layer, keep the edges of the parks that have room.
function edges(city){
 const clear=clearance(city),out=[];let seed=5;
 const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 for(const p of city.a||[]){
  if(p[0]!==2||!city.bounds&&(Math.abs(p[1])>3950||Math.abs(p[2])>3750))continue;
  for(let j=1;j<p.length-2;j+=2){
   const dx=p[j+2]-p[j],dz=p[j+3]-p[j+1],steps=Math.min(8,Math.floor(Math.hypot(dx,dz)/24));
   for(let i=0;i<steps;i++){const r=rand(),x=p[j]+(i+r)*dx/steps,z=p[j+1]+(i+r)*dz/steps;if(clear.free(x,z,{rail:4.3,road:1.3,path:.35,wall:2.3,dry:true}))out.push(x,z,1.7+rand())}
  }
 }
 return out
}
const grids=new WeakMap();
export function forest(city,scene,month){
 const trees=city.trees||edges(city),leaves=season(month),winter=month===12||month<3;
 city.trees=trees;
 const greens=winter?['#45c78c','#70cd78','#9ccc66']:['#2fd094','#5ad878','#9be85a'];
 const focus={value:new T.Vector4(0,0,0,0)};
 const material=new T.MeshLambertMaterial({vertexColors:true});
 // Trees that would hide the followed vehicle shrink to a low shrub.
 material.onBeforeCompile=shader=>{
  shader.uniforms.watch=focus;
  shader.vertexShader='uniform vec4 watch;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
  vec2 reach=instanceMatrix[3].xz-watch.xy;
  float ahead=dot(reach,watch.zw),across=abs(reach.x*watch.w-reach.y*watch.z);
  if(dot(watch.zw,watch.zw)>.5&&ahead>-2.&&ahead<34.&&across<9.)transformed*=vec3(.42,.2,.42);
  #endif`)
 };
 const geos=shapes.map(geometry),areas=new Map(),matrix=new T.Matrix4(),rgb=new T.Color(),tone=new T.Color(),turn=new T.Quaternion(),up=new T.Vector3(0,1,0),at=new T.Vector3(),scale=new T.Vector3();
 for(let i=0;i<trees.length;i+=3){
  const x=trees[i],z=trees[i+1],h=hash(x,z),species=h<.64?0:h<.84?1:2,k=Math.floor(x/1450)+','+Math.floor(z/1450)+','+species;
  let a=areas.get(k);if(!a)areas.set(k,a={species,rows:[]});
  a.rows.push(i)
 }
 const owner=Array(trees.length/3),place=(mesh,n,i,shown=1)=>{
  const x=trees[i],z=trees[i+1],r=trees[i+2]*shown,h=hash(z,x);
  // The crown spans 1.9 units, so the radius on file is its real half width.
  mesh.setMatrixAt(n,matrix.compose(at.set(x,0,z),turn.setFromAxisAngle(up,h*PI),scale.set(r*1.02,r*(1.02+h*.3),r*1.02)))
 };
 for(const {species,rows} of areas.values()){
  const mesh=new T.InstancedMesh(geos[species],material,rows.length);
  rows.forEach((i,n)=>{
   owner[i/3]=[mesh,n];place(mesh,n,i);const h=hash(trees[i]+3,trees[i+1]);
   rgb.set(greens[Math.floor(h*3)]);
   if(species<2&&(winter?h>.62:h>.86))rgb.lerp(tone.set(leaves[Math.floor(h*97)%4]).multiplyScalar(1.45),winter?.62:.45);
   mesh.setColorAt(n,rgb)
  });
  scene.add(mesh)
 }
 return {
  watch(state,following){
   const a=state.yaw*PI/180;
   if(following&&state.dist<240)focus.value.set(state.x,state.z,Math.sin(a),Math.cos(a));else focus.value.set(0,0,0,0)
  },
  // Shelters may belong to a newer timetable than the packaged trees.
  clear(spots){
   for(const s of spots)near(city,s.x,s.z,s.curb/2+3,i=>{
    if(!trees[i+2]||!s.covers(trees[i],trees[i+1],trees[i+2]*.8))return;
    const [mesh,n]=owner[i/3];place(mesh,n,i,0);trees[i+2]=0;mesh.instanceMatrix.needsUpdate=true
   })
  }
 }
}
// Nearest planted tree, for the furniture added along the pavements.
function near(city,x,z,r,visit){
 const trees=city.trees;if(!trees)return;
 let g=grids.get(trees);
 if(!g){
  g=new Map();for(let i=0;i<trees.length;i+=3){const k=Math.floor(trees[i]/16)*65536+Math.floor(trees[i+1]/16);g.has(k)?g.get(k).push(i):g.set(k,[i])}
  grids.set(trees,g)
 }
 for(let a=Math.floor((x-r)/16);a<=Math.floor((x+r)/16);a++)for(let b=Math.floor((z-r)/16);b<=Math.floor((z+r)/16);b++)for(const i of g.get(a*65536+b)||[])visit(i)
}
export function planted(city){
 return (x,z,r)=>{
  let hit=false;
  near(city,x,z,r+2,i=>{hit||=Math.hypot(city.trees[i]-x,city.trees[i+1]-z)<r+city.trees[i+2]*.5});
  return hit
 }
}
