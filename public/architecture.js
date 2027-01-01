import * as T from './lib/three.module.min.js';
import {monuments,PANE} from './monuments.js';
export const season=m=>m===12||m<=2?['#59817b','#758b75','#a68161','#597c73']:m<=5?['#6d9e64','#8fb552','#43896d','#759e51']:m<=8?['#417f60','#477960','#629454','#88a95b']:['#b2783f','#bc5736','#d69639','#68824e'];
export function prepareCity(city){
 city.footprints=city.b;
 city.models=monuments('vg',city)
}
// Window panes live in an unlit mesh of their own, so they can glow at night.
export function insertLandmarks(models,scene){
 const groups=[[],[]],tint=new T.Color();
 for(const model of models)for(const [color,f] of model.faces){
  const pane=color===PANE,rows=groups[+pane];
  if(!pane)tint.set(color);
  for(let i=1;i<f.length-1;i++)for(let v of [f[0],f[i],f[i+1]])rows.push(...v,tint.r,tint.g,tint.b)
 }
 const mesh=groups.map((rows,pane)=>{
  if(!rows.length)return null;
  const geo=new T.BufferGeometry(),data=new T.InterleavedBuffer(new Float32Array(rows),6);
  geo.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0));
  if(!pane){geo.setAttribute('color',new T.InterleavedBufferAttribute(data,3,3));geo.computeVertexNormals()}
  const mesh=new T.Mesh(geo,pane?new T.MeshBasicMaterial({color:PANE,side:T.DoubleSide}):new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}));
  mesh.castShadow=!pane;scene.add(mesh);return mesh
 });
 const lit=new T.Color('#ffcd78');
 return light=>mesh[1]?.material.color.set(PANE).lerp(lit,Math.max(0,Math.min(1,(.5-light)*2.4)))
}
export function paintLandmarks(ctx,models,project,state,width,height){
 const tint=new T.Color();
 for(const m of models){
  const center=project(m.x,m.z,10);
  if(!center.s||center.x<-m.radius*center.s*2||center.x>width+m.radius*center.s*2||center.y<-m.radius*center.s*2||center.y>height+m.radius*center.s*2)continue;
  const faces=[];
  for(const [color,points] of m.faces){
   const f=points.map(([x,y,z])=>project(x,z,y));
   if(f.some(p=>!p.s))continue;
   let d=f.reduce((a,p)=>a+1/p.s,0)/f.length;
   if(m.id==='mendi'&&points.every(v=>v[1]<.9))d=5000-points[2][1];
   let a=f[0],b=f[1],c=f[2];
   if(Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))<.035)continue;
   const norm=points[0][1]===points[2][1]?1:a.x>b.x?.6:.39;
   faces.push({d,f,color:'#'+tint.set(color).multiplyScalar(norm*.71).getHexString()})
  }
  faces.sort((a,b)=>b.d-a.d);
  for(const {f,color} of faces){
    ctx.beginPath();for(const p of f)ctx.lineTo(p.x,p.y);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
    if(state.dist<750){ctx.strokeStyle='#19304470';ctx.lineWidth=.6;ctx.stroke()}
  }
 }
}
