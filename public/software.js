// Project the same instanced street models through the Three.js camera on
// browsers without WebGL2. Only the local, street-scale scene uses this pass.
import * as T from './lib/three.module.min.js';
const rgb=new T.Color(),matrix=new T.Matrix4(),v=new T.Vector3();
const cube=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[1,5,7,3],[0,2,6,4]];
const wheels=[Array.from({length:10},(_,i)=>i),Array.from({length:10},(_,i)=>19-i),...Array.from({length:10},(_,i)=>[i,10+i,10+(i+1)%10,(i+1)%10])];
const cubeVerts=Array.from({length:8},(_,i)=>[(i&1)-.5,(i>>1&1)-.5,(i>>2)-.5]);
const wheelVerts=Array.from({length:20},(_,i)=>[(i<10?-.5:.5),.5*Math.sin(i*Math.PI/5),.5*Math.cos(i*Math.PI/5)]);
export function software(ctx,scene,project,camera,level){
 const list=[],width=ctx.canvas.clientWidth,height=ctx.canvas.clientHeight;
 const view=camera.matrixWorldInverse.elements;
 function point(x,y,z){
  v.set(x,y,z).applyMatrix4(matrix);
  const a=project(v.x,v.z,v.y);a.depth=-(v.x*view[2]+v.y*view[6]+v.z*view[10]+view[14]);
  return a
 }
 for(const mesh of scene.children){
  if(!mesh.visible||!mesh.isMesh)continue;
  if(!mesh.isInstancedMesh){
   if(!mesh.material.map)continue;
   mesh.updateMatrix();matrix.copy(mesh.matrix);
   const a=point(-.5,.5,0),b=point(.5,.5,0),c=point(-.5,-.5,0);
   if(a.s>0&&b.s>0&&c.s>0&&(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)>0)
    list.push({face:[a,b,c],img:mesh.material.map.image,z:a.depth-.15});
   continue
  }
  const cylinder=mesh.geometry.type==='CylinderGeometry',indices=cylinder?wheels:cube,verts=cylinder?wheelVerts:cubeVerts;
  const lit=mesh.material.isMeshLambertMaterial,alpha=mesh.material.opacity;
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);const m=matrix.elements;
   const o=project(m[12],m[14],m[13]);if(!o.s||o.x<-o.s*18||o.x>width+o.s*18||o.y<-o.s*18||o.y>height+o.s*18)continue;
   const points=verts.map(p=>point(...p));
   if(points.some(p=>!p.s))continue;
   mesh.getColorAt(i,rgb);
   const color=rgb.clone();
   for(const [j,order] of indices.entries()){
    const a=points[order[0]],b=points[order[1]],c=points[order[2]];
    if((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)<.015)continue;
    const face=order.map(i=>points[i]);
    const depth=face.reduce((s,p)=>s+p.depth,0)/face.length;
    const tint=lit?(.63+.45*level)*(j===3?1.12:j===5?.78:j===4?.95:.85):1;
    list.push({face,z:depth,c:'#'+rgb.copy(color).multiplyScalar(tint).getHexString(),alpha})
   }
  }
 }
 list.sort((a,b)=>b.z-a.z);
 ctx.save();
 for(const {face,img,c,alpha} of list){
  if(img){
    const [u,v,w]=face;
    ctx.save();ctx.globalAlpha=1;
    ctx.transform((v.x-u.x)/img.width,(v.y-u.y)/img.width,(w.x-u.x)/img.height,(w.y-u.y)/img.height,u.x,u.y);
    ctx.drawImage(img,0,0);ctx.restore();continue
  }
  ctx.globalAlpha=alpha;ctx.fillStyle=c;ctx.beginPath();
  for(const p of face)ctx.lineTo(p.x,p.y);
  ctx.closePath();ctx.fill()
 }
 ctx.restore()
}
