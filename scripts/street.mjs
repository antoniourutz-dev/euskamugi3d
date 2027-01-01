// Places the trees of the three cities where they have room, and keeps the
// outline of the real tram platforms of Vitoria-Gasteiz.
// node scripts/street.mjs [carpeta de salida]
import fs from 'node:fs';
import {cityModel} from './city-model.mjs';
import {clearance} from '../public/clearance.js';
const out=process.argv[2]||'public/data';
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)};
function decode(arr,start=0,unit=.1){
 const points=[];let x=0,z=0;
 for(let i=start;i<arr.length;i+=2)points.push([(x+=arr[i])*unit,(z+=arr[i+1])*unit]);
 return points
}
export function plant(c){
 const {city,origin}=cityModel(c),clear=clearance(city,4000),atlas=c==='vg'?JSON.parse(fs.readFileSync('public/data/cab22.json')):null;
 const platforms=(atlas?.roads||[]).filter(r=>r[0]===8).map(r=>{
  const ring=decode(r,5).slice(0,-1);let best=0,u=[1,0];
  ring.forEach((p,i)=>{const q=ring[(i+1)%ring.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l>best){best=l;u=[(q[0]-p[0])/l,(q[1]-p[1])/l]}});
  const U=ring.map(p=>p[0]*u[0]+p[1]*u[1]),V=ring.map(p=>-p[0]*u[1]+p[1]*u[0]),mid=a=>(Math.max(...a)+Math.min(...a))/2,ext=a=>Math.max(...a)-Math.min(...a);
  const round=v=>Math.round(v*100)/100;
  return [round(mid(U)*u[0]-mid(V)*u[1]),round(mid(U)*u[1]+mid(V)*u[0]),round(Math.atan2(u[0],u[1])),round(ext(U)),round(ext(V))]
 }).filter(p=>p[3]>12&&p[4]<9);
 const grid=new Map(),trees=[],cell=(x,z)=>Math.floor(x/8)*65536+Math.floor(z/8);
 const crowded=(x,z,r)=>{
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const t of grid.get(cell(x+8*i,z+8*j))||[])if(Math.hypot(t[0]-x,t[1]-z)<r)return true;
  return false
 };
 // The crown has to fit between walls, catenary and the traffic below.
 function size(x,z,want){
  if(!clear.free(x,z,{dry:true,path:.35})||platforms.some(([a,b,yaw,l,w])=>{const u=x-a,v=z-b,s=Math.sin(yaw),c=Math.cos(yaw);return Math.abs(u*s+v*c)<l/2+1.5&&Math.abs(u*c-v*s)<w/2+1.8}))return 0;
  const r=Math.min(want,clear.wall(x,z)/.95,(clear.gap('rail',x,z)-1.75)/.9,(clear.gap('road',x,z)+.9)/.9,clear.gap('road',x,z)<.55?0:9);
  return r>=1.15?r:0
 }
 function add(x,z,want,moves,space){
  for(const [dx,dz] of moves){
   const X=Math.round((x+dx)*2)/2,Z=Math.round((z+dz)*2)/2,r=size(X,Z,want);
   if(!r||crowded(X,Z,space))continue;
   const t=[X,Z,r],k=cell(X,Z);trees.push(t);grid.has(k)?grid.get(k).push(t):grid.set(k,[t]);return true
  }
  return false
 }
 const around=[[0,0]];for(const r of [1,2,3.2])for(let i=0;i<8;i++)around.push([r*Math.cos(i*Math.PI/4),r*Math.sin(i*Math.PI/4)]);
 let mapped=0,kept=0;
 if(atlas)for(const [x,z] of decode(atlas.trees,0,.5)){mapped++;kept+=add(x,z,1.75+hash(x,z)*1.05,around,3)}
 let seed=5;const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 for(const p of city.a){
  if(p[0]!==1&&p[0]!==2||!city.bounds&&(Math.abs(p[1])>3950||Math.abs(p[2])>3750))continue;
  let turn=0;for(let i=1,j=p.length-2;i<p.length;j=i,i+=2)turn+=p[j]*p[i+1]-p[i]*p[j+1];
  for(let j=1;j<p.length-2;j+=2){
   const x=p[j],z=p[j+1],dx=p[j+2]-x,dz=p[j+3]-z,len=Math.hypot(dx,dz),steps=Math.min(14,Math.floor(len/(p[0]===2?16:37)));
   if(!steps)continue;
   // Parks are drawn up to the middle of the street. Step inwards to dry land.
   const a=-dz/len*Math.sign(turn),b=dx/len*Math.sign(turn),inwards=[1.5,3.5,6,9,13].map(f=>[a*f,b*f]);
   for(let i=0;i<steps;i++){const r=rand(),want=(p[0]===2?1.9:1.6)+rand()*1.3;add(x+(i+r)*dx/steps,z+(i+r)*dz/steps,want,inwards,atlas&&p[0]===1?11:5)}
  }
 }
 return {trees,platforms,origin,mapped,kept}
}
function pack({trees,platforms,origin}){
 const bytes=[],n=v=>{v=(v<<1)^(v>>31);v>>>=0;while(v>127){bytes.push(v&127|128);v>>>=7}bytes.push(v)};
 n(1);n(trees.length);let x=0,z=0;
 for(const t of trees){const X=Math.round((t[0]+origin.x)*2),Z=Math.round((t[1]+origin.z)*2);n(X-x);n(Z-z);n(Math.floor(t[2]*5));x=X;z=Z}
 return Buffer.concat([Buffer.from(bytes),Buffer.from(JSON.stringify({platforms}))])
}
if(process.argv[1]?.endsWith('street.mjs'))for(const c of ['vg','bi','ss']){
 const data=plant(c),file=pack(data);
 fs.writeFileSync(out+'/street-'+c+'.bin',file);
 console.log(c,data.trees.length,'árboles ·',data.mapped?data.kept+' de '+data.mapped+' cartografiados · ':'',data.platforms.length,'andenes ·',Math.round(file.length/1024)+' KB')
}
