import {chase} from '../public/bizi-tour.js';
// Fixtures for the model and camera tests. No sample vehicles are shipped with the map.
import {along} from '../public/network.js';
import {tangent} from '../public/realtime.js';
import {coachStyle} from '../public/bizi-fleet.js';
import {cities,modes} from '../public/bizi-routes.js';
import {inside,localRows} from '../public/bizi-life.js';
import {icon} from '../public/icons.js';

function vgRail(city){
 // The Vitoria urban feed only lists the station. Pick the mapped railway
 // alongside its platforms, never invent a commuter departure or a live fix.
 let best=Infinity,ride;
 for(const a of city.r){
  if(a[0]!==-2)continue;
  const path=[];
  let d=0;
  for(let i=1;i<a.length;i+=2){
   if(i>1)d+=Math.hypot(a[i]-a[i-2],a[i+1]-a[i-1]);
   path.push([a[i],a[i+1],d])
  }
  for(let u=95;u<d-114;u+=6){
   const p=along(path,u),r=Math.hypot(p.x-198,p.z-973);
   if(r<best){
    best=r;ride={d:u,stop:'Vitoria-Gasteiz · Dato',t:{uid:'guide',path,mode:'rail',op:0,operator:'renfe_bi',k:'Tren',label:'Tren',dest:'Vitoria-Gasteiz'}}
   }
  }
 }
 return ride
}
export function tourStops(city,code,net,enabled,mode,facilities=[]){
 if(mode==='rail'&&code==='vg')return [vgRail(city)].filter(Boolean);
 if(mode==='taxi'||mode==='bike'){
  return facilities.filter(p=>p.kind===mode).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))
   .map(p=>({point:p,stop:p.name||modes[mode][0],t:{k:modes[mode][0]}}))
 }
 const sample=new Map(),centre=code==='ss'?770:0;
 for(const pattern of net.patterns){
  const k=pattern.k,line=net.lines[k],path=net.paths[pattern.pi];
  if(!enabled.has(k)||!path||path.length<2)continue;
  const operator=line.operator||'vg',style=coachStyle({...line,k,operator});
  if(mode&&mode!=='principales'&&mode!=='all'&&mode!==style.key)continue;
  const end=path.at(-1)[2],last=net.stops[pattern.points.at(-1)[0]];
  for(const [sid,d] of pattern.points){
   if(d<80||d>end-55)continue;
   const name=net.stops[sid]?.name;
   if(!name)continue;
   const p=along(path,d),score=Math.hypot(p.x,p.z-centre);
   const id=k+':'+name;
   if(sample.has(id)&&sample.get(id).score<=score)continue;
   const s=net.stops[sid],yaw=tangent(path,d,7);
   const platformSide=(s.x-p.x)*Math.cos(yaw)-(s.z-p.z)*Math.sin(yaw)<-.6?-1:1;
   const t={uid:'guide',path,platformSide,guideStop:d,section:style.metro||style.key==='topo',mode:line.mode||(line.op?'bus':'tram'),op:line.op,operator,k,label:k,dest:last?.name||name};
   sample.set(id,{t,d,score,stop:name,sid,group:style.key})
  }
 }
 const shortlist=[...sample.values()].sort((a,b)=>a.score-b.score);
 // Rank by proximity to the centre, space for a camera and a visible street.
 const rows=localRows(city.b,0,centre,1700);
 for(const a of shortlist.slice(0,55)){
  const mid=chase({...along(a.t.path,a.d),...a});
  let nearest=Infinity;
  for(const {a:b,w,n,e,s} of rows){
   const d=Math.hypot(Math.max(0,w-mid.x,mid.x-e),Math.max(0,n-mid.z,mid.z-s));
   if(d>93)continue;
   if(!d&&inside(mid,b))a.score+=2300;
   nearest=Math.min(nearest,d)
  }
  if(nearest>68)a.score+=410;
  if(a.group==='tram'||code==='ss'&&a.group==='topo')a.score-=360;
 }
 const list=shortlist.sort((a,b)=>a.score-b.score);
 const first=[],more=[],seen=new Set(),places=new Set();
 for(const a of list){
  const key=a.group+a.stop;
  if(places.has(key))continue;
  places.add(key);
  if(seen.has(a.group))more.push(a);
  else{first.push(a);seen.add(a.group)}
 }
 return first.concat(more)
}
