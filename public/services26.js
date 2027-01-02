import {schedule,dateStep,along,nearest,clamp} from './network.js';
import {local,liveIndex,applyUpdates,feeds} from './realtime.js';
import {restrict} from './context.js';
import {town,shortStop,opName,makePath,cutPath,transport} from './territory.js';
import {regionRows} from './regional.js';
import {routeGeometry,matchFix,clockAt} from './tracking.js';
import {fixTtl} from './live-status.js';

const cache=new WeakMap();
export const fresh=(t,now,ttl=180)=>Number.isFinite(t)&&now-t<=ttl&&t<=now+20;
const goodDelay=d=>Number.isFinite(d)&&d>=-900&&d<=10800;
export const stopKey=(op,id)=>op+'/'+id;
const endpoint=(op,s)=>{
 const {x,z,id}=s;
 return {key:stopKey(op,id),x,z,id,c:op.startsWith('renfe_')?op.slice(-2):town(x,z),name:shortStop(s)}
};
export function patterns(area){
 if(cache.has(area))return cache.get(area);
 const paths=area.paths.map(makePath),stations={};
 const value=area.patterns.map(p=>{
  const stops=p.pts.map(([id])=>{
   const [x,z,name]=area.stops[id];
   return stations[id]??=endpoint(area.op,{id,x,z,name})
  });
  const path=paths[p.pi]||makePath(stops.map(s=>[s.x,s.z]));
  const points=p.pts.map(([id,seq,pick,drop],i)=>[id,p.at?.[i]??path[i][2],seq,pick,drop]);
  const head=area.op==='bilbobus'&&/^PT-/i.test(p.d)?p.d.match(/\/\s*\((.+)\)\s*$/)?.[1]||stops.at(-1).name:p.d;
  return {stops,points,op:area.op,k:p.k,dest:shortStop({name:head}),route:p.r,path,source:p.at?'GTFS':'Esquema entre paradas'}
 });
 cache.set(area,value);return value
}
function changesFor(r,feed,now,wall,fix){
 const events=feed?.changes;
 let u;
 if(fresh(events?.stamp,now)){
  for(const id of [r.id,...(r.variants||[]).map(v=>v.id)]){
   const f=events.items.get(id);
   if(f&&fresh(f.stamp,now)&&(!f.date||f.date===r.date)&&(!f.route||f.route===r.route)){u=f;break}
  }
 }
 if(u?.cancelled)return false;
 const alerts=feed?.alerts;
 if(fresh(alerts?.header?.stamp,now,600)){
  for(const it of alerts.items||[]){
   const a=it.alert;
   if(!a||it.deleted||a.period?.length&&!a.period.some(p=>(!p.start||p.start<=now+r.times.at(-1)-wall)&&(!p.end||p.end>=now+r.times[0]-wall)))continue;
   const targets=(a.scope||[]).filter(s=>(s.route||s.stop||s.trip?.id)&&(!s.route||s.route===r.route)&&(!s.trip?.id||s.trip.id===r.id)&&(!s.stop||r.stops.some(p=>p.id===s.stop)));
   if(!targets.length)continue;
   r.notice=a.title?.list?.find(q=>q.lang?.startsWith('es'))?.text||a.title?.list?.[0]?.text||'Aviso del operador';
   if(a.effect===1){
    if(targets.some(s=>!s.stop))return false;
    for(const [i,p] of r.stops.entries())if(targets.some(s=>s.stop===p.id))(r.skip??=new Set()).add(i)
   }
  }
 }
 if(!u&&fix?.delay==null)return true;
 const offsets=Array(r.times.length),eventsAt=new Map();
 for(const ev of u?.changes||[]){
  const i=r.points.findIndex(p=>(!ev.id||p[0]===ev.id)&&(ev.seq==null||p[2]===+ev.seq));
  if(i>=0&&(ev.id||ev.seq!=null))eventsAt.set(i,ev)
 }
 let delay=goodDelay(u?.delay)?u.delay:goodDelay(fix?.delay)?fix.delay:undefined;
 const instant=(event,i)=>{
  if(goodDelay(event?.delay))return event.delay;
  if(!event?.time||r.op==='rail')return;
  const delta=Math.round(clockAt(r.day,local(+event.time))-r.times[i]);
  if(goodDelay(delta))return delta
 };
 let lead,revoked=false;
 for(let i=0;i<r.stops.length;i++){
  const ev=eventsAt.get(i);
  if(ev?.none){delay=undefined;revoked=true}
  if(ev?.skip)(r.skip??=new Set()).add(i);
  const a=instant(ev?.a,2*i),b=instant(ev?.b,2*i+1);
  offsets[i*2]=a??b??delay;
  delay=offsets[i*2+1]=b??a??delay;
  if(lead==null&&!revoked&&delay!=null)lead=delay
 }
 let before=true;
 r.at=[];
 for(const [i,t] of r.times.entries()){
  if(eventsAt.get(i>>1)?.none||offsets[i]!=null)before=false;
  if(before)offsets[i]=lead;
  r.at.push(Math.max(r.at.at(-1)??-Infinity,t+(offsets[i]??0)))
 }
 if(offsets.some(v=>v!=null)){r.deltas=offsets;r.stamp=u?.stamp||fix?.stamp}
 return true
}
export function linePoint(r,t){
 const n=r.stops.length;
 let i=0;
 while(i<n-1&&r.at[i*2+1]<t)i++;
 if(!i)return {d:r.points[0][1],i};
 const a=r.points[i-1][1],b=r.points[i][1],start=r.at[2*i-1],end=r.at[2*i];
 return {d:a+(b-a)*clamp((t-start)/Math.max(1,end-start),0,1),i}
}
function validFix(r,fix,wall){
 if(!fix||wall<r.times[0]-900||wall>r.times.at(-1)+3600)return;
 const expected=linePoint(r,wall).d;
 const leeway=r.op.startsWith('renfe_')?Infinity:r.op==='rail'?62000:r.inter?12000:['bizkaibus','ekialdebus'].includes(r.op)?8000:2500;
 const near=nearest(r.path,fix.x,fix.z,Math.max(0,expected-leeway),expected+leeway);
 if(near.off<(r.op==='rail'?1200:r.inter?620:270))return {...fix,d:near.d}
}
export function makeRun(raw,day,feed,locations,now){
 const r={...raw,day,serviceDay:raw.date,at:raw.at||raw.times,uid:raw.op+'|'+raw.date+'|'+raw.id};
 const wall=clockAt(day,local(now));
 if(!feed&&!locations)return r;
 if(wall<r.times[0]-10800||wall>r.times.at(-1)+10800){
  if(!feed?.alerts?.items?.length&&!feed?.changes?.items?.has(r.id))return r
 }
 const fix=validFix(r,matchFix(r,locations,now),wall);
 if(fix)r.fix=fix;
 if(!changesFor(r,feed,now,wall,fix))return;
 return r
}
// Euskotren RT in Bilbao/Donostia can mirror the static timetable with 0 s delay
// across every reported trip. Detect that explicitly so UI never claims real-time telemetry.
export function markScheduleMirror(op,runs){
 if(op!=='euskotren')return false;
 const reported=runs.filter(r=>r.deltas?.some(d=>d!=null));
 if(!reported.length)return false;
 const allZero=reported.every(r=>r.deltas.every(d=>d==null||d===0));
 const tramOnly=reported.every(r=>r.k==='TR'&&!r.fix);
 if(allZero&&(reported.length>=2||tramOnly)){
  for(const r of reported)r.scheduleMirror=true;
  return true
 }
 return false
}
export function extractAlerts(op,alertsFeed,settings,now=Date.now()/1000){
 if(!fresh(alertsFeed?.header?.stamp,now,600))return [];
 const byRoute=new Map();
 for(const p of settings||[]){
  if(!byRoute.has(p.route))byRoute.set(p.route,new Set());
  byRoute.get(p.route).add(p.k)
 }
 const pick=msg=>msg?.list?.find(q=>q.lang?.startsWith('es'))?.text||msg?.list?.[0]?.text||'';
 const out=[];
 for(const it of alertsFeed.items||[]){
  const a=it.alert;
  if(!a||it.deleted)continue;
  if(a.period?.length&&!a.period.some(p=>(!p.start||p.start<=now)&&(!p.end||p.end>=now)))continue;
  const lines=new Set(),stops=new Set();
  for(const s of a.scope||[]){
   const route=s.route||s.trip?.route;
   if(route&&byRoute.has(route))for(const k of byRoute.get(route))lines.add(k);
   if(s.stop)stops.add(stopKey(op,s.stop))
  }
  const title=pick(a.title)||'Aviso de servicio',text=pick(a.text);
  if(!lines.size&&!stops.size&&a.scope?.some(s=>s.route||s.stop||s.trip))continue;
  out.push({op,lines:[...lines],stops:[...stops],title,text,suspended:a.effect===1})
 }
 return out
}
export function areaRuns(area,day,shift,feed,locations,now,keys,stopIds){
 const result=[],date=dateStep(day,shift),di=area.dates.indexOf(date);
 if(di<0)return result;
 const settings=patterns(area);
 const serving=stopIds&&settings.map(p=>p.stops.some(s=>stopIds.has(String(s.id))));
 for(const [id,mask,idx,start,ti] of area.runs){
  if(mask[di]!=='1'||serving&&!serving[idx]||keys&&!keys.has(settings[idx].k))continue;
  const base=start+86400*shift,off=area.times[ti];
  if(shift<0&&base+off.at(-1)<-7200)continue;
  const pattern=settings[idx],times=off.map(t=>t+base);
  const r=makeRun({...pattern,id,date,times,inter:area.op==='pesa'},day,feed,locations,now);
  if(r)result.push(r)
 }
 markScheduleMirror(area.op,result);
 return result
}
export function regionalRuns(data,atlas,day,shift,feed,locations,now){
 const out=[],seen=new Set(),offset=shift*86400;
 if(shift<0&&data.dates.indexOf(day)<2)return out;
 for(const dep of [true,false])for(const row of regionRows(data,dateStep(day,shift),dep)){
  if(row.request||row.stops.at(-1).a+offset< -7200||seen.has(row.id))continue;
  const stops=row.stops.map(s=>endpoint(row.op,s));
  if(!stops.some(s=>s.c))continue;
  const geo=routeGeometry(row,atlas);
  const points=row.stops.map((s,i)=>[s.id,geo.at[i],s.seq,+(s.pick===1),+(s.drop===1)]);
  const times=row.stops.flatMap(s=>[s.a+offset,s.b+offset]);
  seen.add(row.id);
  const r=makeRun({date:row.serviceDay,times,stops,points,id:row.id,op:row.op,k:row.code,route:row.route,dest:stops.at(-1).name,
   path:geo.points.map(p=>[p.x,p.z,p.d]),source:geo.source,variants:row.variants,inter:true},day,feed,locations,now);
  if(r)out.push(r)
 }
 return out
}
export function vitoriaRuns(net,day,shift,raw,now){
 if(shift<0)return [];
 const date=dateStep(day,shift),index=date===local(now).day?liveIndex(net,Object.fromEntries(feeds.filter(k=>raw[k]).map(k=>[k,raw[k]])),now):null;
 const trips=restrict(applyUpdates(schedule(net,date),index,now),date);
 const stations={};
 const adjust=ts=>shift?ts.map(t=>t+86400*shift):ts;
 return trips.filter(t=>!(shift&&t.shift)).map(t=>{
  const op=t.op?'tuvisa':'euskotren';
  const stops=t.points.map(([id])=>stations[id]??=endpoint(op,{...net.stops[id],id}));
  return {...t,op,day,stops,at:adjust(t.at),times:adjust(t.times),k:t.k==='A'||t.k==='B'?'BEI '+t.k:t.k,source:'GTFS',
   uid:'vg|'+t.uid,notice:t.diverted,fix:t.g,stamp:index?.updates.get(t.id)?.stamp}
 })
}
export function ride(r,i,j,regional=false,buffer=0){
 const a=r.points[i][1],b=r.points[j][1];
 const via=[];
 for(let k=i+1;k<=j;k++)if(!r.skip?.has(k))via.push([r.stops[k].name,r.at[k*2]]);
 return {kind:'ride',uid:r.uid,op:r.op,i,j,k:r.k,regional,operator:opName[r.op],type:transport(r.op,r.k),from:r.stops[i].name,to:r.stops[j].name,
  source:r.source,dest:r.dest,depart:r.at[i*2+1],arrive:r.at[j*2],scheduled:r.times[i*2+1],due:r.times[j*2],
  delay:r.deltas?.[i*2+1]??null,endDelay:r.deltas?.[j*2]??null,mirror:!!r.scheduleMirror,stamp:r.stamp,buffer,notice:r.notice,
  board:r.stops[i],alight:r.stops[j],via,points:cutPath(r.path,a,b)}
}
export function position(r,t,now=r.fix?.stamp??Date.now()/1000){
 const fix=r.fix&&fresh(r.fix.stamp,now,fixTtl(r.fix.source))?r.fix:null;
 const waiting=t<r.at[0]-10;
 if(waiting&&!(r.op.startsWith('renfe_')&&fix&&fix.d<180&&t>=r.at[0]-900)||t>r.at.at(-1)+30)return;
 const {d,i}=linePoint(r,t),p=fix||along(r.path,d);
 let k=fix?r.points.findIndex(q=>q[1]>=fix.d-20):i;
 while(k>=0&&k<r.stops.length&&r.skip?.has(k))k++;
 if(k>=r.stops.length)return;
 return {waiting,uid:r.uid,k:r.k,op:r.op,mode:transport(r.op,r.k),x:p.x,z:p.z,gps:!!fix,estimated:!fix,scheduled:!fix,stamp:fix?.stamp,sampleAt:now,provider:fix?.source,d:fix?.d??d,speed:fix?0:(linePoint(r,t+2).d-d)/2,gpsSpeed:fix?.speed??fix?.pos?.speed,gpsStopped:fix?.status===1,source:r.source,delay:r.deltas?.[2*k]??null,mirror:!!r.scheduleMirror,next:r.stops[k<0?r.stops.length-1:k].name,dest:r.dest}
}

// Keep schedule projection available to the route math, but never publish it as a GPS fix.
export function publishedPosition(r,t,now=Date.now()/1000){
 const f=r.fix;
 if(!f||![f.x,f.z,f.d].every(Number.isFinite)||!fresh(f.stamp,now,fixTtl(f.source)))return;
 const v=position(r,t,now);
 return v?.gps?v:undefined
}
