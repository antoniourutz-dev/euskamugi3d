import {along,clamp} from './network.js';

// Presentation only: interpolate along the mapped route between two accepted
// measurements. The original observation, timestamp, and GPS marker stay intact.
// Never extrapolate, invent a missing vehicle, or refresh its timestamp.
export function gpsMotion({ttl=100,duration=24}={}){
 const states=new Map();
 function current(s,now){
  const u=s.span?clamp((now-s.start)/s.span,0,1):1;
  if(u===1)return {...s.fix,interpolated:false};
  const a=s.from,b=s.fix,d=a.d+(b.d-a.d)*u;
  let x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u,yaw=b.yaw;
  const path=s.path;
  if(path?.length>1&&Number.isFinite(d)){
   const first=along(path,a.d),last=along(path,b.d),p=along(path,d);
   x=p.x+(a.x-first.x)*(1-u)+(b.x-last.x)*u;
   z=p.z+(a.z-first.z)*(1-u)+(b.z-last.z)*u;
   yaw=p.yaw;
  }
  return {...b,x,z,d,yaw,interpolated:true};
 }
 function sample(rows,now=Date.now()/1000){
  const seen=new Set(),out=[];
  for(const v of rows){
   const id=v.uid??v.t?.uid,stamp=v.stamp??v.t?.g?.stamp,limit=(v.provider??v.t?.g?.source)==='SIRI'?180:ttl;
   if(!id||seen.has(id)||!v.gps||![stamp,v.x,v.z,v.d].every(Number.isFinite)||stamp<now-limit||stamp>now+30)continue;
   seen.add(id);
   const path=v.path??v.t?.path, key=v.pi??path;
   let s=states.get(id);
   if(!s||s.key!==key){s={key,path,fix:{...v,stamp},from:v,start:now,span:0};states.set(id,s)}
   else if(stamp>s.fix.stamp){
    const from=current(s,now),age=stamp-s.fix.stamp,travel=Math.max(Math.hypot(v.x-from.x,v.z-from.z),Math.abs(v.d-from.d));
    // A changed trip, invalid jump, or a gap longer than the freshness window
    // must not generate a traversal. Show the new measured fix immediately.
    const span=age<=limit&&travel<=Math.max(100,age*100)&&travel>.5?Math.min(duration,Math.max(1,age*.8)):0;
    s={key,path,fix:{...v,stamp},from,start:now,span};states.set(id,s)
   }else if(stamp===s.fix.stamp){
    // New ETA/stop metadata is allowed; do not restart an animation for the same fix.
    s.fix={...v,x:s.fix.x,z:s.fix.z,d:s.fix.d,yaw:s.fix.yaw,stamp};
   }
   if(s.fix.stamp>=now-limit)out.push(current(s,now));
  }
  for(const id of states.keys())if(!seen.has(id))states.delete(id);
  return out
 }
 return {sample,reset(){states.clear()}}
}
