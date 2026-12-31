import {clamp,along,primary} from './network.js';
import {vehicleAt} from './realtime.js';
export const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const offset=(p,r,f=0)=>({x:p.x-p.dz*r+p.dx*f,z:p.z+p.dx*r+p.dz*f});
// Smooth only a small neighbourhood, in the original GTFS distance system.
export function guide(path){
 const end=path.at(-1)[2],samples=[];
 function raw(d){
  const p=along(path,d),e=d<0?d:Math.max(0,d-end);
  return [p.x+e*Math.sin(p.yaw),p.z+e*Math.cos(p.yaw)]
 }
 for(let d=-30;d<=end+420;d+=2){
  const a=raw(d-6),b=raw(d-3),c=raw(d),f=raw(d+3),g=raw(d+6);
  samples.push([0,1].map(i=>(a[i]+2*b[i]+3*c[i]+2*f[i]+g[i])/9))
 }
 function point(d){
  const i=clamp((d+30)/2,0,samples.length-1.00001),a=samples[i|0],b=samples[(i|0)+1];
  return {x:a[0]+(b[0]-a[0])*(i%1),z:a[1]+(b[1]-a[1])*(i%1)}
 }
 function at(d){
  const a=point(d-3),b=point(d+3),p=point(d),yaw=Math.atan2(b.x-a.x,b.z-a.z);
  p.yaw=yaw;p.dx=Math.sin(yaw);p.dz=Math.cos(yaw);return p
 }
 return {point,at,end}
}
export function routeList(net){
 const list=[],seen=new Set();
 for(const k of [...primary,...Object.keys(net.lines).filter(k=>!primary.includes(k))]){
  const patterns=net.patterns.filter(t=>t.k===k).sort((a,b)=>b.points.length-a.points.length||net.paths[b.pi].length-net.paths[a.pi].length);
  for(const p of patterns){
   const start=p.points[0][0],last=p.points.at(-1)[0],key=k+'|'+start+'|'+last;
   if(seen.has(key)||p.points.length<2)continue;
   seen.add(key);
   list.push({...p,path:net.paths[p.pi],dest:net.stops[last].name,origin:net.stops[start].name,op:net.lines[k].op})
  }
 }
 return list
}
const served=t=>t.points.map(([id,d],i)=>({id,d,i})).filter(s=>!t.skip?.has(s.i));
export function drive(trip,begin=0,live=false,geometry=trip.path){
 const route=guide(geometry),tram=!trip.op;
 const c={trip,route,stops:served(trip),live,speed:live?0:8,d:0,index:0,waiting:0,manual:false,paused:false,done:false,rate:1,braking:false,eta:null};
 function sync(d){
  c.d=clamp(d,0,c.stops.at(-1).d);c.index=c.stops.findIndex(s=>s.d>=c.d-.01);
  c.waiting=c.d>=c.stops[c.index].d-.1?3:0;
  if(c.waiting)c.speed=0;
  c.done=false
 }
 sync(begin);
 c.detach=()=>{c.live=false;c.eta=null;c.tracking=false;c.rate=1;c.waiting=Math.min(c.waiting,4)};
 c.jump=(restart=false)=>{
  if(c.live)c.detach();c.paused=false;
  const next=c.stops[c.index+(c.waiting?1:0)];
  if(restart||c.done||!next){sync(c.stops[0].d);c.waiting=1;return}
  sync(Math.max(c.d,next.d-65));
  c.speed=Math.min(9,Math.sqrt(Math.max(0,next.d-c.d)*2))
 };
 c.follow=(t,time,dt)=>{
  const v=t&&vehicleAt(t,time);
  if(!v){c.detach();return false}
  if(c.trip!==t){c.trip=t;c.stops=served(t)}
  if(c.tracking&&Math.abs(v.d-c.target)>Math.max(4,dt*22)&&Math.abs(v.d-c.d)<300){
   c.bias=c.d-v.d;c.ttl=3
  }
  c.target=v.d;
  if(c.ttl)c.ttl=Math.max(0,c.ttl-dt);
  const position=clamp(v.d+(c.ttl?c.bias*c.ttl/3:0),0,route.end),delta=position-c.d;
  c.speed=c.tracking&&dt>0&&Math.abs(delta)<10?c.speed+(clamp(delta/dt,0,24)-c.speed)*(1-Math.exp(-dt*3)):0;
  c.tracking=true;c.d=position;c.index=Math.max(0,c.stops.findIndex(s=>s.i===v.i));
  c.eta=v.eta;c.waiting=v.hold?Math.max(.1,v.eta-time):0;c.gps=v.gps;
  if(v.hold)c.speed=0;
  return true
 };
 function step(dt,throttle,brake){
  if(c.done)return;
  if(c.waiting>0){
    c.waiting=Math.max(0,c.waiting-dt);c.speed=0;c.braking=false;
    if(!c.waiting){if(c.index===c.stops.length-1)c.done=true;else c.index++}
    return
  }
  const gap=c.stops[c.index].d-c.d,p=route.at(c.d),q=route.at(c.d+7),r=route.at(c.d+16);
  const bend=Math.max(Math.abs(turn(q.yaw-p.yaw))/7,Math.abs(turn(r.yaw-q.yaw))/9);
  const decel=tram?1.12:1.55,limit=Math.min(tram?15:13.9,Math.sqrt(1.7/Math.max(.001,bend)),Math.sqrt(Math.max(0,2*decel*gap)));
  const target=brake?0:!c.manual||throttle?limit:Math.min(limit,Math.max(0,c.speed-dt*.3));
  const dv=clamp(target-c.speed,-(brake?3.5:decel*1.35)*dt,(tram?1.08:1.65)*dt);
  c.braking=dv<-.6*dt;c.d+=dt*(c.speed+dv*.5);c.speed+=dv;
  if(gap<.15||c.d>=c.stops[c.index].d){
    c.d=c.stops[c.index].d;c.waiting=4;c.speed=0
  }
 }
 c.advance=(dt,throttle=false,brake=false)=>{
  if(c.paused||c.live)return;
  let left=Math.min(dt,.5)*c.rate;
  while(left>0){const t=Math.min(left,.05);step(t,throttle,brake);left-=t}
 };
 return c
}
