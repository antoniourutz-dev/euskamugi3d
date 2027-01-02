import {along,clamp} from './network.js';

// A fresh real fix is mandatory. The route and real speed (or two successive
// GPS fixes) give a bounded visual estimate; the raw fix and its time never move.
// This is not a timetable-driven vehicle generator. At a stop, on stale data or
// after the prediction window, the vehicle holds/disappears.
export function gpsMotion({ttl=100,duration=3,predictWindow=45}={}){
 const states=new Map();
 const config=v=>{
  const rail=v.mode==='rail'||v.t?.mode==='rail'||v.mode==='train'||v.t?.operator?.startsWith('renfe_');
  return {maxSpeed:rail?90:36,maxDistance:rail?1700:550};
 };
 function velocity(v,prev,age){
  const {maxSpeed}=config(v);
  if(v.gpsStopped||v.waiting||v.hold||v.t?.g?.status===1)return 0;
  const measured=v.gpsSpeed??v.t?.g?.pos?.speed;
  if(Number.isFinite(measured)&&measured>=0&&measured<=maxSpeed)return measured<.45?0:measured;
  if(!prev||age<2||age>180)return 0;
  const delta=v.d-prev.d,actual=Math.hypot(v.x-prev.x,v.z-prev.z),speed=delta/age;
  // Treat repeated or backwards fixes as stationary, and do not infer speed
  // from a remapped trip or a jump between widely separated route branches.
  return delta>3&&speed<=maxSpeed&&actual<=maxSpeed*age&&delta<=actual*4+75?speed:0;
 }
 function projected(s,now){
  const b=s.fix,path=s.path,age=clamp(now-b.stamp,0,predictWindow),{maxDistance}=config(b);
  const distance=path?.length>1?Math.min(maxDistance,age*s.speed,Math.max(0,path.at(-1)[2]-b.d)):0;
  if(distance<=.05)return {...b,estimated:false,interpolated:false};
  const a=along(path,b.d),d=b.d+distance,p=along(path,d);
  return {...b,x:p.x+b.x-a.x,z:p.z+b.z-a.z,d,yaw:p.yaw,estimated:true,interpolated:false};
 }
 function current(s,now){
  const b=projected(s,now),u=s.span?clamp((now-s.start)/s.span,0,1):1;
  if(u===1)return b;
  const a=s.from,d=a.d+(b.d-a.d)*u;
  let x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u,yaw=b.yaw;
  const path=s.path;
  if(path?.length>1&&Number.isFinite(d)){
   const first=along(path,a.d),last=along(path,b.d),p=along(path,d);
   x=p.x+(a.x-first.x)*(1-u)+(b.x-last.x)*u;
   z=p.z+(a.z-first.z)*(1-u)+(b.z-last.z)*u;
   yaw=p.yaw;
  }
  return {...b,x,z,d,yaw,estimated:true,interpolated:true};
 }
 function sample(rows,now=Date.now()/1000){
  const seen=new Set(),out=[];
  for(const v of rows){
   const id=v.uid??v.t?.uid,stamp=v.stamp??v.t?.g?.stamp,src=v.provider??v.t?.g?.source;
   const limit=src==='Dbus'?300:src==='SIRI'||src==='CTB · Bizkaibus'||src==='CTB · Metro Bilbao'||src==='Metro Bilbao'?180:ttl;
   if(!id||seen.has(id)||!v.gps||![stamp,v.x,v.z,v.d].every(Number.isFinite)||stamp<now-limit||stamp>now+30)continue;
   seen.add(id);
   const path=v.path??v.t?.path,key=v.pi??path;
   let s=states.get(id);
   if(!s||s.key!==key){s={key,path,fix:{...v,stamp},from:v,start:now,span:0,speed:velocity(v)};states.set(id,s)}
   else if(stamp>s.fix.stamp){
    const from=current(s,now),age=stamp-s.fix.stamp,travel=Math.max(Math.hypot(v.x-from.x,v.z-from.z),Math.abs(v.d-from.d));
    const span=age<=limit&&travel<=Math.max(100,age*100)&&travel>.5?Math.min(duration,Math.max(1,age*.8)):0;
    s={key,path,fix:{...v,stamp},from,start:now,span,speed:velocity(v,s.fix,age)};states.set(id,s)
   }else if(stamp===s.fix.stamp){
    s.fix={...v,x:s.fix.x,z:s.fix.z,d:s.fix.d,yaw:s.fix.yaw,stamp};
   }
   if(s.fix.stamp>=now-limit){
    const rendered=current(s,now);
    // Rendering must continue between observations, but only until a bounded
    // real-speed estimate reaches its end. The status/age remain the raw fix.
    const canAdvance=s.speed>0&&now-s.fix.stamp<predictWindow&&rendered.d<(s.path?.at(-1)?.[2]??rendered.d)&&rendered.d-s.fix.d<config(s.fix).maxDistance;
    out.push({...rendered,animating:rendered.interpolated||canAdvance});
   }
  }
  for(const id of states.keys())if(!seen.has(id))states.delete(id);
  return out
 }
 return {sample,reset(){states.clear()}}
}
// Smoothly project timetable-estimated vehicles along their route path between worker ticks.
export function advanceEstimated(rows,now=Date.now()/1000){
 const out=[];
 for(const v of rows){
  if(v.gps||!v.estimated||![v.x,v.z,v.d].every(Number.isFinite))continue;
  const path=v.path??v.t?.path,speed=Number.isFinite(v.speed)&&v.speed>0?v.speed:0;
  const elapsed=Number.isFinite(v.sampleAt)?clamp(now-v.sampleAt,0,35):0;
  if(!path?.length||path.length<2||speed<=.05||elapsed<=0){
   out.push({...v,animating:speed>.05});continue
  }
  const maxD=path.at(-1)[2],d=clamp(v.d+speed*elapsed,0,maxD);
  const a=along(path,v.d),p=along(path,d);
  out.push({...v,x:p.x+v.x-a.x,z:p.z+v.z-a.z,d,yaw:p.yaw,animating:d<maxD})
 }
 return out
}
