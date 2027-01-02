// Regional coordinates use the same local metre frame as network.js (z south).
import {project,clamp,dateStep} from './network.js';
import {midnight} from './context.js';
import {decode,local} from './realtime.js';
import {regionRows,selectRow,displayName,norm} from './regional.js';
import {updateRow} from './link-live.js';
import {fixTtl} from './live-status.js';
export const latLng=p=>[42.85-p.z/111100,-2.675+p.x/81740];
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export function unpackPath(values){
 let x=0,z=0;
 const pts=[];
 for(let i=0;i<values.length;i+=2){
  x+=values[i]*10;z-=values[i+1]*10;pts.push({x,z})
 }
 return pts
}
const pathCache=new WeakMap();
export function routeGeometry(trip,atlas){
 const key=trip.op+'|'+trip.stops.map(s=>s.id).join('/');
 if(!pathCache.has(atlas))pathCache.set(atlas,new Map());
 const cache=pathCache.get(atlas);
 if(cache.has(key))return cache.get(key);
 const points=[],at=[],parts=atlas[trip.op]||{};
 let fallback=0,total=0;
 function add(p){
   const last=points.at(-1),d=last?distance(p,last):0;
   if(last&&d<1)return;
   total+=d;points.push({x:p.x,z:p.z,d:total})
 }
 for(const [i,s] of trip.stops.entries()){
  const a=trip.stops[i-1];
  if(a){
   const f=parts[a.id+':'+s.id],v=parts[s.id+':'+a.id];
   let shape=f?unpackPath(f):v?unpackPath(v).reverse():[];
   // A changed stop or new pair must never borrow a path from another location.
   const bound=trip.op==='rail'?950:400;
   if(!shape.length||distance(shape[0],a)>bound||distance(shape.at(-1),s)>bound)fallback++;
   else shape.forEach(add)
  }
  add(s);at.push(total)
 }
 const source=fallback?'Esquema parcial entre paradas':trip.op==='rail'?'Recorrido aproximado por vías de Adif':trip.op==='la_union'?'Carretera estimada · OpenStreetMap':'Trazado GTFS simplificado';
 const value={points,at,total,source,fallback};
 cache.set(key,value);return value
}
export function atDistance(g,d){
 d=clamp(d,0,g.total);
 const ps=g.points;
 let lo=0,hi=ps.length-1;
 while(hi-lo>1){let i=(lo+hi)>>1;if(ps[i].d<d)lo=i;else hi=i}
 const a=ps[lo],b=ps[hi],f=(d-a.d)/(b.d-a.d||1);
 return {x:a.x+f*(b.x-a.x),z:a.z+f*(b.z-a.z),d,angle:Math.atan2(b.x-a.x,a.z-b.z)*180/Math.PI}
}
function nearestFix(g,fix,expected){
 let best=Infinity,d=0,gap=Infinity;
 for(let i=1;i<g.points.length;i++){
  const a=g.points[i-1],b=g.points[i],x=b.x-a.x,y=b.z-a.z;
  const u=clamp(((fix.x-a.x)*x+(fix.z-a.z)*y)/(x*x+y*y||1),0,1);
  const pos=a.d+u*(b.d-a.d),off=Math.hypot(a.x+x*u-fix.x,a.z+y*u-fix.z);
  const score=off+Math.abs(pos-expected)*.002;
  if(score<best){best=score;d=pos;gap=off}
 }
 return {d,gap}
}
const fresh=(t,now,ttl=100)=>Number.isFinite(t)&&t>=now-ttl&&t<=now+20;
export function parseSiriTime(value){
 if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(value))return NaN;
 if(/Z$|[+-]\d\d:\d\d$/.test(value))return Date.parse(value)/1000;
 const wall=Date.parse(value+'Z')/1000;
 if(!Number.isFinite(wall))return NaN;
 const t=local(wall),guess=wall+(wall-midnight(t.day)-t.time),check=local(guess);
 return Math.abs(midnight(check.day)+check.time-wall)<1?guess:NaN
}
function delaySiri(s){
 const m=/^(-)?P(?:0Y)?(?:0M)?(?:0D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s||'');
 if(!m)return;
 const d=(m[1]?-1:1)*((+m[2]||0)*3600+(+m[3]||0)*60+(+m[4]||0));
 if(d>=-900&&d<=5400)return d
}
export function positions(op,payload,now=Date.now()/1000,modified){
 const map=new Map();
 function put(id,stamp,lat,lon,day,route,source,delay,published=false,speed,status){
  const tid=typeof id==='string'?id.trim():id,rid=typeof route==='string'?route.trim()||null:route;
  if(!tid||!fresh(stamp,now,fixTtl(source))||!(lat>35&&lat<45&&lon>-10&&lon<5))return;
  const [x,z]=project(lon,lat);
  map.set(tid,{x,z,stamp,day,route:rid,source,delay,published,...(Number.isFinite(speed)?{speed}:{}),...(Number.isFinite(status)?{status}:{})})
 }
 if(op==='rail'){
  const t=Number(payload?.header?.timestamp),m=Number(modified);
  // Some files carry a local offset in the Unix header. Require independent
  // Last-Modified corroboration within 5 seconds and validate against the trip.
  const madrid=local(now),offset=Math.round(midnight(madrid.day)+madrid.time-now);
  const corroborated=fresh(m,now)&&Number.isFinite(t)&&Math.abs(m-t-offset)<=5;
  const stamp=fresh(t,now)?t:corroborated?m:0;
  if(!stamp)return map;
  for(const entry of payload.entity||[]){
   const v=entry.vehicle,p=v?.position;
   if(entry.isDeleted||!p)continue;
   put(v.trip?.tripId,Number(v.timestamp)||stamp,p.latitude,p.longitude,v.trip?.startDate,null,'Renfe',undefined,!v.timestamp,p.speed,v.currentStatus==='STOPPED_AT'?1:undefined)
  }
 }else if(op==='siri'){
  for(const v of payload||[])put(v.id,parseSiriTime(v.at),v.lat,v.lon,v.day?.replaceAll('-',''),v.route,'SIRI',delaySiri(v.delay))
 }else{
  // Some publishers timestamp GTFS-RT in milliseconds. Freshness still applies per fix.
  const seconds=t=>t>=1e12&&t<1e13?t/1000:t;
  const time=seconds(payload?.header?.stamp);
  const source=op==='dbus'?'Dbus':op==='bizkaibus'?'CTB · Bizkaibus':op==='metro_bilbao'?'Metro Bilbao':'Moveuskadi';
  if(!fresh(time,now,Math.max(180,fixTtl(source))))return map;
  for(const item of payload.items||[]){
   const v=item.vehicle;
   if(!item.deleted&&v?.pos)put(v.trip?.id,seconds(v.stamp)||time,v.pos.lat,v.pos.lon,v.trip?.date,v.trip?.route,source,undefined,false,v.pos.speed,v.status)
  }
 }
 return map
}
async function readPositions(op,url){
 const r=await fetch('/api/'+url,{cache:'no-store',signal:AbortSignal.timeout(3800)});
 if(!r.ok)throw Error('Sin posiciones');
 const content=['rail','siri'].includes(op)?await r.json():decode(new Uint8Array(await r.arrayBuffer()));
 return positions(op,content,Date.now()/1000,Date.parse(r.headers.get('last-modified'))/1000)
}
export const alternatives={
 bilbobus:[['bilbobus/positions','Moveuskadi'],['bilbobus/municipal/positions','Ayuntamiento de Bilbao'],['bilbobus/ctb/positions','CTB'],['bilbobus/siri','SIRI']],
 pesa:[['pesa/positions','Moveuskadi'],['pesa/siri','SIRI']],
 bizkaibus:[['bizkaibus/positions','CTB · Bizkaibus']],
 metro_bilbao:[['metro_bilbao/positions','Metro Bilbao'],['metro_bilbao/ctb/positions','CTB · Metro Bilbao']],
 la_union:[['la_union/positions','CTB']]
};
export async function vehicleFeed(op){
 const sources=alternatives[op];
 if(!sources)return readPositions(op,op==='siri'?'alavabus/siri':op+'/positions');
 const results=await Promise.allSettled(sources.map(([url,label])=>readPositions(label==='SIRI'?'siri':op,url)));
 const fixes=new Map();fixes.sources=[];
 for(const [i,res] of results.entries()){
  const source=sources[i][1];
  fixes.sources.push({source,n:res.value?.size??0,ok:res.status==='fulfilled'});
  for(const [id,fix] of res.value||[]){
   const prev=fixes.get(id);
   if(!prev||prev.stamp<fix.stamp)fixes.set(id,{...fix,source})
  }
 }
 return fixes
}
export const clockAt=(day,cur)=>midnight(cur.day)+cur.time-midnight(day);
export function matchFix(row,feeds,now){
 const found=[];
 for(const journey of [row,...(row.variants||[])]){
  for(const key of (row.op==='alavabus'?['alavabus','siri']:[row.op])){
   const f=feeds?.[key]?.get(journey.id);
   if(!f||f.day&&f.day!==row.serviceDay||f.route&&f.route!==row.route||!fresh(f.stamp,now,fixTtl(f.source)))continue;
   found.push(f)
  }
 }
 return found.sort((a,b)=>b.stamp-a.stamp)[0]
}
export function vehicleState(trip,g,t,fix=null,simulation=false){
 const stops=trip.stops;
 if(trip.cancelled||!stops?.length)return null;
 const delay=simulation?0:trip.delay??fix?.delay??0;
 const time=t-delay,start=stops[0].b,end=stops.at(-1).a;
 const phase=time<start?'before':time>end?'after':'running';
 let i=stops.findIndex(p=>time<=p.b);
 if(i===-1)i=stops.length-1;
 const prev=stops[i-1],next=stops[i],fraction=prev?clamp((time-prev.b)/Math.max(1,next.a-prev.b),0,1):0;
 const expected=prev?g.at[i-1]+fraction*(g.at[i]-g.at[i-1]):0;
 let point=atDistance(g,expected),gps=null;
 if(fix&&!simulation&&time>=start-180&&time<=end+420){
  const snapped=nearestFix(g,fix,expected);
  // Guard against previous rotations of the same train and other lines.
  const rail=trip.op==='rail';
  if(snapped.gap<=(rail?1300:680)&&Math.abs(snapped.d-expected)<(rail?65000:18000)){
   gps=fix;point={...atDistance(g,snapped.d),x:fix.x,z:fix.z};
   i=g.at.findIndex(d=>d>=snapped.d-30);
   if(i<0)i=stops.length-1;
  }
 }
 if(fix&&!gps&&fix.delay!=null&&trip.delay==null&&!simulation)return vehicleState(trip,g,t);
 if(trip.request&&!gps&&!simulation&&phase==='running'){
  return {...vehicleState(trip,g,start,null,true),phase:'conditional',label:'Bajo reserva'}
 }
 return {phase:gps?'running':phase,point,gps,i,delay:simulation?null:trip.delay??gps?.delay,eta:stops[i].a+delay,
  start:start+delay,end:end+delay,progress:g.total?clamp(point.d/g.total,0,1):0,
  label:simulation?'Simulación':gps?'GPS':phase==='before'?'Programado':phase==='after'?'Finalizado':'Estimada'}
}
// A prediction for the station in Vitoria can differ from the next stop of
// the train. Prefer the actual next stop's update, including after Vitoria.
export function liveState(trip,g,t,fix,feed,now){
 const s=vehicleState(trip,g,t,fix);
 if(!s||s.phase!=='running')return s;
 const stop=trip.stops[s.i];
 const changes=feed?.changes;
 if(fresh(changes?.stamp,now,180)){
  for(const journey of [trip,...(trip.variants||[])]){
   const u=changes.items?.get(journey.id);
   if(!u||u.cancelled||!fresh(u.stamp,now,180)||u.date&&u.date!==journey.serviceDay)continue;
   const update=u.changes?.find(v=>v.id===stop.id&&(v.seq==null||Number(v.seq)===stop.seq));
   if(!update||update.skip||update.none)continue;
   const d=update.a?.delay??update.b?.delay;
   if(Number.isFinite(d)&&d>=-900&&d<=7200){s.delay=d;s.eta=stop.a+d;break}
  }
 }
 // Never present a past time or an implausibly short run as an upcoming ETA.
 const remaining=Math.max(0,g.at[s.i]-s.point.d);
 s.pending=!!s.gps&&(s.eta<t-60||remaining>Math.max(0,s.eta-t)*(trip.op==='rail'?90:36)+800);
 if(s.pending){s.delay=null;s.eta=stop.a}
 return s
}
export function mapTrips(data,day){
 const rows=new Map();
 for(const program of Object.values(data)){
  for(const d of [dateStep(day,-1),day,dateStep(day,1)])for(const dep of [true,false]){
   for(const r of regionRows(program,d,dep)){
    if(r.stops.some(s=>!Number.isFinite(s.x+s.z)))continue;
    const h=r.home,ref=r.op==='rail'?r.code+'|'+(midnight(d)+h.a):r.id+'|'+r.serviceDay;
    const key=r.op+'|'+ref;
    const old=rows.get(key);
    if(!old||old.stops.length<r.stops.length||old.stops.length===r.stops.length&&r.dep&&!old.dep)
     rows.set(key,{...r,key});
   }
  }
 }
 return [...rows.values()]
}
export function findLive(rows,atlas,feeds,locations,filter,term,now=Date.now()/1000){
 const clock=local(now),out=[];
 for(const row of rows){
  const t=clockAt(row.day,clock);
  if(t<row.stops[0].b-900||t>row.stops.at(-1).a+7200)continue;
  if(filter==='bus'&&row.op==='rail'||filter==='rail'&&row.op!=='rail')continue;
  if(term&&!selectRow(row,term)&&!row.stops.some(s=>norm(displayName(s)).startsWith(norm(term))))continue;
  const r={...row,dep:t<=row.home.a?false:true};
  r.time=r.dep?r.home.b:r.home.a;
  const trip=updateRow(r,feeds[row.op],now);
  const g=routeGeometry(trip,atlas),fix=matchFix(trip,locations,now),state=liveState(trip,g,t,fix,feeds[row.op],now);
  if(state?.phase==='running'&&state.gps)out.push({trip,g,state})
 }
 return out
}
