import * as T from './lib/three.module.min.js';
import {localRows,inside} from './bizi-life.js';

// Keep coordinates, floor area and heights from the city mesh. Only the
// architectural treatment is procedural, shared by WebGL and the canvas path.
const roofs=['#ee764d','#fc9758','#d36243','#369b9f','#e56d42','#538ba4','#db7451','#f7a353'];
const walls=['#ffe2a8','#8ee7d3','#ffbd7e','#ffebc5','#f79375','#f8db94','#b4dcf0','#d3e884'];
const awning=['#e34f4d','#099a86','#e55f39','#138f96','#f69f31','#3776aa','#1bb485','#f26543'];
const cream='#fff7da',blue='#215069',dark='#16354b',tile='#d76e48';
export const houseId=b=>Math.abs(Math.round(b[1]*37+b[2]*79+b[0]*43))%walls.length;
export const roofOf=b=>roofs[houseId(b)],wallOf=b=>walls[houseId(b)];
export function edges(b,visit){
 let area=0;
 for(let i=1,j=b.length-2;i<b.length;j=i,i+=2)area+=b[j]*b[i+1]-b[i]*b[j+1];
 const dir=area>0?1:-1;
 for(let i=1,j=b.length-2;i<b.length;j=i,i+=2){
  const u=dir===1?i:j,v=dir===1?j:i;
  const x=b[u],z=b[u+1],dx=b[v]-x,dz=b[v+1]-z,len=Math.hypot(dx,dz);
  if(len>.35)visit(x,z,dx/len,dz/len,len,i)
 }
}
// Local x runs along the wall, local z is the outward normal.
function dress(b,x,z,dx,dz,L,side,emit,rich,night=false){
 const h=b[0],id=houseId(b),floors=Math.max(1,Math.round(h/3.65)),fh=h/floors;
 const columns=Math.max(1,Math.round(L/3.85)),step=L/columns;
 const shop=h>=6&&L>8&&(id+side)%3!==0;
 const B=(u,y,v,w,t,d,c)=>emit(x+u*dx-v*dz,y,z+u*dz+v*dx,w,t,d,c);
 B(L/2,h-.19,0,L+.32,.37,.57,cream);
 B(L/2,h+.136,-.13,L+.515,.35,.944,roofs[id]);
 if(L<2.8||!rich)return;
 B(L/2,.57,.02,L,1.08,.32,'#92a7a4');
 B(L/2,1.15,.048,L,.18,.38,cream);
 B(.189,h*.48,.029,.36,h*.94,.36,cream);
 if(L>9&&h>4){
  B(L/2,h-.79,.05,L,.18,.41,'#ffe6b2');
  B(L/2,fh,.069,L,.21,.56,cream)
 }
 if(L>9&&(side+id)%4===0){
  const p={x:x+L*.37*dx+dz*2,z:z+L*.37*dz-dx*2};
  if(inside(p,b)){
   B(.37*L,h+.74,-2,1.15,1.76,1.18,'#ffb784');B(.37*L,h+1.68,-2,1.39,.31,1.46,cream);
   B(.37*L,h+1.9,-2,.92,.19,.95,'#794640')
  }
 }
 if(L>13&&h>6&&id%2){
  for(let n=0;n<3;n++){
   const off=-1.52-1.11*n;
   if(inside({x:x+L*.5*dx-dz*off,z:z+L*.5*dz+dx*off},b))B(.5*L,h+.213+n*.409,off,Math.min(11,L*.6),.425,1.21,roofs[id])
  }
 }
 for(let j=0;j<Math.min(40,columns);j++){
  const u=step*(j+.5),entrance=j===Math.floor(columns*.47);
  if(entrance&&h>3){
   B(u,1.47,.125,1.91,2.7,.32,cream);
   B(u,1.42,.258,1.58,2.61,.2,dark);
   B(u,1.82,.38,1.24,1.38,.118,'#37899e');
   B(u,1.33,.457,.09,2.39,.09,cream);
   B(u,.19,.49,2.09,.33,.79,'#dae2d6');
   B(u,2.91,.37,2.38,.268,1.21,awning[id])
  }else if(shop){
   B(u,1.64,.081,step*.86,2.5,.36,cream);
   B(u,1.64,.217,step*.764,2.24,.22,blue);
   B(u,2.15,.365,step*.72,.57,.12,night?'#ffd881':'#5cb9bf');
   for(let a=-2;a<=2;a++)B(u+step*.173*a,2.736,.66,step*.174,.45,1.47,a%2?cream:awning[id])
  }
  if(h<5||step<2.4)continue;
  for(let f=1;f<Math.min(9,floors);f++){
   const y=f*fh+fh*.482,balcony=(j+f+id)%4===0,plant=(j+id+f)%3===0;
   const w=Math.min(2.07,step*.58),height=fh*.57;
   B(u,y,.075,w,height,.246,cream);
   B(u,y,.179,w-.32,height-.257,.152,night&&(f+side+j)%3===1?'#ffcd70':blue);
   B(u,y+height*.19,.254,w-.356,height*.254,.069,'#5aaabb');
   B(u,y,.274,.106,height-.2,.105,cream);
   B(u,y-height*.5,.123,w+.286,.213,balcony?1.69:.563,cream);
   if(balcony){
    B(u,y-.29,.923,w+.23,.173,.15,dark);
    for(let n of [-1,0,1])B(u+w*.47*n,y-.57,.92,.106,.619,.13,dark)
   }
   if(plant){
    const off=balcony?.94:.448;
    B(u,y-.743,off,w*.68,.312,.418,tile);
    B(u,y-.511,off,w*.73,.289,.458,'#2cb468');
    B(u+.221,y-.27,off,.34,.268,.34,'#ffd437');
    B(u-.26,y-.338,off,.32,.294,.31,'#ff6960')
   }
  }
 }
}
export function localFacades(city,scene,focus){
 let mesh,last,plots;
 const m=new T.Matrix4(),rgb=new T.Color();
 return (s,light)=>{
  if(s.dist>570){if(mesh)mesh.visible=false;return}
  if(!mesh){
   const mat=new T.MeshLambertMaterial();
   mat.onBeforeCompile=shader=>clipPlots(shader,focus);
   mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,14800);
   plots=new T.InstancedBufferAttribute(new Float32Array(14800),1);
   mesh.geometry.setAttribute('plot',plots);mesh.frustumCulled=false;scene.add(mesh)
  }
  mesh.visible=true;
  const night=light<.42;
  if(last&&Math.hypot(s.x-last.x,s.z-last.z)<22&&last.night===night)return;
  last={x:s.x,z:s.z,night};mesh.count=0;
  const rows=localRows(city.b,s.x,s.z,178),dist=r=>Math.hypot(Math.max(0,r.w-s.x,s.x-r.e),Math.max(0,r.n-s.z,s.z-r.s));
  rows.sort((a,b)=>dist(a)-dist(b));
  for(const row of rows){
   if(mesh.count>=mesh.instanceMatrix.count)break;
   edges(row.a,(x,z,dx,dz,L,i)=>{
    const a=Math.max(0,Math.min(L,(s.x-x)*dx+(s.z-z)*dz)),d=Math.hypot(x+a*dx-s.x,z+a*dz-s.z);
    if(d>164||mesh.count>=mesh.instanceMatrix.count)return;
    const emit=(X,y,Z,w,h,l,c)=>{
     if(mesh.count>=mesh.instanceMatrix.count)return;
     m.set(w*dx,0,-l*dz,X, 0,h,0,y, w*dz,0,l*dx,Z, 0,0,0,1);
     plots.setX(mesh.count,focus.ids.get(row.a));
     mesh.setMatrixAt(mesh.count,m);mesh.setColorAt(mesh.count++,rgb.set(c))
    };
    dress(row.a,x,z,dx,dz,L,i,emit,d<92,night)
   })
  }
  if(mesh.count)plots.needsUpdate=mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
 }
}
// Clear complete footprints intersecting the line of sight. Solid roofs,
// facade details and walls use the same per-building mask in both passes.
export function clipPlots(shader,focus){
 shader.uniforms.cutMask={value:focus.mask};
 shader.vertexShader='attribute float plot;uniform sampler2D cutMask;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
 vec2 cell=vec2(mod(plot,512.),floor(plot/512.));
 if(texture2D(cutMask,(cell+0.5)/vec2(512.,${focus.height}.0)).r>0.5)gl_Position=vec4(2.,2.,2.,1.);
 `)
}
export function sightLines(city){
 const ids=new Map(city.b.map((b,i)=>[b,i])),height=Math.max(1,Math.ceil(ids.size/512));
 const data=new Uint8Array(512*height);
 const mask=new T.DataTexture(data,512,height,T.RedFormat);
 mask.needsUpdate=true;
 let center,rows,view;
 function update(s,following,fleet){
  if(s.dist>=(following?410:205)||s.tilt<15){
   if(view){data.fill(0);mask.needsUpdate=true;view=null}
   return
  }
  if(view&&Math.hypot(s.x-view.x,s.z-view.z)<1.42&&Math.abs(view.yaw-s.yaw)<2&&Math.abs(s.dist-view.dist)<3&&Math.abs(s.tilt-view.tilt)<3)return;
  view={...s};
  if(!center||Math.hypot(s.x-center.x,s.z-center.z)>36){center=view;rows=localRows(city.b,s.x,s.z,208)}
  data.fill(0);
  const a=s.yaw*Math.PI/180,tx=Math.sin(a),tz=Math.cos(a);
  const train=fleet.find(p=>!p.t.op&&Math.hypot(p.x-s.x,p.z-s.z)<45);
  const long=train?.t.mode==='rail',span=long?35:train?21:10;
  const near=long&&['metro_bilbao','euskotren'].includes(train.t.operator);
  const corridor=[];
  if(train)for(let f=-span;f<=span;f+=3)for(const u of (near?[-5,0,5]:[-1.4,1.4])){
   const X=Math.sin(train.yaw),Z=Math.cos(train.yaw);
   corridor.push({x:s.x+X*f+Z*u,z:s.z+Z*f-X*u})
  }
  const slope=Math.tan(s.tilt*Math.PI/180);
  for(const {a:b,w,n,e,s:south} of rows){
   const H=b[0],max=Math.min(s.dist*.95,H*slope+4);
   if(w>s.x+max+span||e<s.x-max-span||n>s.z+max+span||south<s.z-max-span)continue;
   const hit=(x,z)=>x>=w&&z>=n&&x<=e&&z<=south&&inside({x,z},b);
   let hide=corridor.some(p=>hit(p.x,p.z))||hit(s.x,s.z);
   // Sample eye rays to the centre and flanks of the selected vehicle.
   if(!hide)for(let d=0;d<max&&!hide;d+=3.8){
    const r=(1-d/s.dist)*Math.min(span*.72,17);
    for(const f of [-r,0,r])if(hit(s.x+tx*d+tz*f,s.z+tz*d-tx*f)){hide=true;break}
   }
   if(hide)data[ids.get(b)]=255
  }
  mask.needsUpdate=true
 }
 return {mask,height,ids,update,hidden:b=>!!data[ids.get(b)]}
}

// On non-WebGL devices draw the same faces and project details into their wall
// planes. Small windows use a single inset to keep street navigation responsive.
export function paintHouse(ctx,b,project,near,level,eye){
 const h=b[0],id=houseId(b),roof=roofs[id];
 function face(pts,c){
  if(pts.some(v=>!v.s))return;
  ctx.fillStyle=c;ctx.beginPath();
  for(const p of pts)ctx.lineTo(p.x,p.y);
  ctx.closePath();ctx.fill()
 }
 edges(b,(x,z,dx,dz,L,i)=>{
  if((eye.x-x)*dz-(eye.z-z)*dx>0)return;
  const P=(u,y,v=0)=>project(x+u*dx-v*dz,z+u*dz+v*dx,y);
  const a=P(0,0),e=P(L,0),w=Math.abs(e.x-a.x);
  const rect=(u,y,W,H,c,v)=>face([P(u,y,v),P(u+W,y,v),P(u+W,y+H,v),P(u,y+H,v)],c);
  if(!a.s||!e.s)return;
  rect(0,0,L,h,walls[id]);
  if(dx<.06)rect(0,0,L,h,'#06376332');
  if(w<9||!near)return;
  const floor=Math.max(1,Math.round(h/3.65)),fh=h/floor,n=Math.max(1,Math.round(L/3.85)),col=L/n;
  rect(0,0,L,1.16,'#a2b3b0');rect(0,h-.42,L,.42,cream);rect(0,h-.78,L,.2,'#aa4e3535');
  rect(0,fh-.21,L,.24,cream);
  if(col<2)return;
  const rich=w/n>19;
  for(let j=0;j<n;j++){
   let x=col*(j+.5);
   for(let k=0;k<floor;k++){
    const y=fh*(k+.186),f=fh*.552,lit=level<.42&&(k+j+i)%3===1;
    const entry=!k&&j===Math.floor(n/2);
    if(rich)rect(x-.99,y-.16,1.98,f+.34,cream);
    rect(x-.82,entry?0:y,1.64,entry?2.54:f,lit?'#ffcb71':blue);
    if(!rich)continue;
    rect(x-.81,y+f*.53,1.62,f*.34,lit?'#ffe9b7':'#6dc0c8');
    rect(x-.052,y,.104,f,cream);rect(x-1.09,y-.23,2.18,.216,cream,.08);
    if(!k&&col>2.58&&h>5){
     face([P(x-1.37,2.96),P(x+1.37,2.96),P(x+1.37,2.57,1.01),P(x-1.37,2.57,1.01)],awning[id]);
     for(let q=-2;q<=2;q++)rect(x-.274+.548*q,2.31,.55,.31,q%2?cream:awning[id],1.01)
    }else if((k+j+id)%3===0){
     rect(x-.73,y-.2,1.46,.325,tile,.26);rect(x-.76,y+.036,1.52,.27,'#17b46e',.27);
     rect(x-.38,y+.232,.31,.29,'#ffe938',.28)
    }
   }
  }
 });
 const cap=[];
 for(let i=1;i<b.length;i+=2)cap.push(project(b[i],b[i+1],h));
 face(cap,roof);
 if(near){
  ctx.strokeStyle='#ffdea2';ctx.lineWidth=1.54;ctx.stroke();
  const y=h+.39;
  edges(b,(x,z,dx,dz,L)=>{
   if(L<2.9)return;
   face([project(x,z,h),project(x+dx*L,z+dz*L,h),project(x+dx*L,z+dz*L,y),project(x,z,y)],roof);
   ctx.strokeStyle='#78382c5c';ctx.lineWidth=1;ctx.stroke()
  })
 }
}
