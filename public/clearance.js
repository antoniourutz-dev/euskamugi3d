// Free space around rails, carriageways, walls and water. Trees, furniture,
// people, shelters and vehicles all ask here before taking a position.
import {nearby,width} from './ground.js';
const TILE=256,REACH=24,CELL=32,key=(i,j)=>i*65536+j;
const hit=(r,x,z)=>{
 let odd=false;
 for(let i=1,j=r.length-2;i<r.length;j=i,i+=2)if((r[i+1]>z)!==(r[j+1]>z)&&x<(r[j]-r[i])*(z-r[i+1])/(r[j+1]-r[i+1])+r[i])odd=!odd;
 return odd
};
const kind=w=>w===-2?'rail':w<0?'river':w>=5?'road':'path';
function tile(city,I,J){
 const w=I*TILE-REACH,n=J*TILE-REACH,e=w+TILE+2*REACH,s=n+TILE+2*REACH,r=TILE/2+REACH;
 const cells=new Map(),areas=[];
 function put(x0,z0,x1,z1,name,o){
  for(let i=Math.floor((Math.max(w,x0)-w)/CELL);i<=Math.floor((Math.min(e,x1)-w)/CELL);i++)for(let j=Math.floor((Math.max(n,z0)-n)/CELL);j<=Math.floor((Math.min(s,z1)-n)/CELL);j++){
   const k=key(i,j);let c=cells.get(k);if(!c)cells.set(k,c={rail:[],river:[],road:[],path:[],wall:[],area:[]});
   c[name].push(o)
  }
 }
 function segment(name,a,b,c,d,h,m){
  const x0=Math.min(a,c)-m,x1=Math.max(a,c)+m,z0=Math.min(b,d)-m,z1=Math.max(b,d)+m;
  if(x1<w||x0>e||z1<n||z0>s)return;
  const len=Math.hypot(c-a,d-b);
  if(len>.01)put(x0,z0,x1,z1,name,{x:a,z:b,dx:(c-a)/len,dz:(d-b)/len,len,h})
 }
 const local=rows=>rows?.length?nearby(rows,w+r,n+r,r+10):[];
 for(const a of local(city.r)){
  const name=kind(a[0]),h=name==='rail'?0:width(a[0])/2;
  for(let i=3;i<a.length;i+=2)segment(name,a[i-2],a[i-1],a[i],a[i+1],h,h+(name==='rail'?REACH:name==='road'?REACH-h:8))
 }
 function polygon(a,name){
  let x0=Infinity,z0=x0,x1=-x0,z1=-x0;
  for(let i=1;i<a.length;i+=2){x0=Math.min(x0,a[i]);x1=Math.max(x1,a[i]);z0=Math.min(z0,a[i+1]);z1=Math.max(z1,a[i+1])}
  if(x1<w||x0>e||z1<n||z0>s)return;
  const o={a,name,x0,z0,x1,z1};areas.push(o);put(x0,z0,x1,z1,'area',o);
  if(name==='wall')for(let i=1,j=a.length-2;i<a.length;j=i,i+=2)segment('wall',a[j],a[j+1],a[i],a[i+1],0,6)
 }
 for(const b of local(city.b))polygon(b,'wall');
 for(const a of city.cleared||[])if(Math.abs(a[1]-w-r)<r+400&&Math.abs(a[2]-n-r)<r+400)polygon(a,'wall');
 for(const a of local(city.a))if(a[0]===3||a[0]===4)polygon(a,a[0]===4?'water':'pitch');
 return {w,n,cells}
}
const empty={rail:[],river:[],road:[],path:[],wall:[],area:[]},stores=new WeakMap();
export function clearance(city,capacity=90){
 if(stores.has(city))return stores.get(city);
 const tiles=new Map();let last,lastKey;
 function cell(x,z){
  const I=Math.floor(x/TILE),J=Math.floor(z/TILE),k=key(I,J);
  if(k!==lastKey){
   last=tiles.get(k);
   if(!last){last=tile(city,I,J);if(tiles.size>=capacity)tiles.delete(tiles.keys().next().value);tiles.set(k,last)}
   lastKey=k
  }
  return last.cells.get(key(Math.floor((x-last.w)/CELL),Math.floor((z-last.n)/CELL)))||empty
 }
 // Distance to the nearest edge. Rails are measured from their centreline.
 function gap(name,x,z){
  let best=Infinity;
  for(const s of cell(x,z)[name]){
   const u=x-s.x,v=z-s.z,t=Math.max(0,Math.min(s.len,u*s.dx+v*s.dz)),d=Math.hypot(u-t*s.dx,v-t*s.dz)-s.h;
   if(d<best)best=d
  }
  return best
 }
 const within=(name,x,z)=>cell(x,z).area.some(o=>o.name===name&&x>=o.x0&&x<=o.x1&&z>=o.z0&&z<=o.z1&&hit(o.a,x,z));
 const wall=(x,z)=>within('wall',x,z)?-1:gap('wall',x,z);
 const wet=(x,z)=>within('water',x,z)||gap('river',x,z)<.5;
 // Every threshold is optional. A walker may cross a bridge, a tree may not.
 function free(x,z,o){
  return (o.rail===undefined||gap('rail',x,z)>=o.rail)&&(o.road===undefined||gap('road',x,z)>=o.road)
   &&(o.path===undefined||gap('path',x,z)>=o.path)&&(!o.dry||!wet(x,z)&&!within('pitch',x,z))&&(o.wall===undefined||wall(x,z)>=o.wall)
 }
 // Centrelines that run along a heading, nearest first.
 function along(name,x,z,dx,dz,limit,least=.82){
  const rows=[];
  for(const s of cell(x,z)[name]){
   const dot=s.dx*dx+s.dz*dz;if(Math.abs(dot)<least)continue;
   const u=x-s.x,v=z-s.z,raw=u*s.dx+v*s.dz,t=Math.max(0,Math.min(s.len,raw)),X=s.x+t*s.dx,Z=s.z+t*s.dz,d=Math.hypot(X-x,Z-z);
   if(d<limit&&Math.abs(raw-t)<3)rows.push({x:X,z:Z,d,h:s.h,dx:s.dx*Math.sign(dot),dz:s.dz*Math.sign(dot)})
  }
  return rows.sort((a,b)=>a.d-b.d)
 }
 const api={gap,wall,wet,free,along,within};
 stores.set(city,api);return api
}
// Room that each object needs, in metres.
export const room={
 person:{rail:2.5,road:.25,wall:.4},
 tree:{rail:3.7,road:.75,path:.35,wall:2,dry:true},
 lamp:{rail:2.6,road:.45,path:.15,wall:.7,dry:true},
 shrub:{rail:3,road:.75,path:.7,wall:1.2,dry:true},
 bench:{rail:2.9,road:.55,path:.35,wall:.8,dry:true}
};
