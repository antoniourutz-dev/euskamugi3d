import {decode,local} from './realtime.js';
import {midnight} from './context.js';
const fresh=(stamp,now,max=180)=>stamp>0&&stamp<=now+30&&stamp>=now-max;
const safe=d=>Number.isFinite(d)&&d>=-1800&&d<=6*3600;
const clock=(stamp,day)=>{
 const t=local(stamp);
 return t.time+midnight(t.day)-midnight(day)
};
export function railData(raw){
 const stamp=Number(raw?.header?.timestamp),items=new Map();
 for(const entity of raw?.entity||[]){
   const u=entity.tripUpdate,id=String(u?.trip?.tripId||'').trim();
   if(entity.isDeleted||!id)continue;
   items.set(id,{date:u.trip.startDate,stamp:Number(u.timestamp)||stamp,
    cancelled:['CANCELED','CANCELLED','DELETED',3,7].includes(u.trip.scheduleRelationship),delay:u.delay,
    changes:(u.stopTimeUpdate||[]).map(s=>({id:s.stopId,seq:s.stopSequence,a:s.arrival,b:s.departure,skip:['SKIPPED',1].includes(s.scheduleRelationship),none:['NO_DATA',2].includes(s.scheduleRelationship)}))})
 }
 return {stamp,items}
}
export function busData(raw){
 const sec=t=>t>=1e12&&t<1e13?t/1000:t;
 const stamp=sec(raw?.header?.stamp),items=new Map();
 for(const e of raw?.items||[]){
   const u=e.update,id=String(u?.trip?.id||'').trim();
   if(e.deleted||!id)continue;
   items.set(id,{route:u.trip.route?.trim(),date:u.trip.date,stamp:sec(u.stamp)||stamp,cancelled:[3,7].includes(u.trip.rel),delay:u.delay,
    changes:(u.stops||[]).map(s=>({id:s.stop,seq:s.seq,a:s.a,b:s.b,skip:s.rel===1,none:s.rel===2}))})
 }
 return {stamp,items}
}
export function mergeBusData(...feeds){
 let stamp=0;
 const items=new Map();
 for(const f of feeds){
  if(!f?.stamp)continue;
  if(f.stamp>stamp)stamp=f.stamp;
  for(const [id,u] of f.items||[]){
   const prev=items.get(id);
   if(!prev||u.stamp>prev.stamp)items.set(id,u)
  }
 }
 return {stamp,items}
}
export function measure(row,feed,now=Date.now()/1000){
 if(!fresh(feed?.stamp,now)||Math.abs(clock(now,row.day)-row.time)>6*3600)return {};
 const options=[];
 for(const journey of [row,...(row.variants||[])]){
  const u=feed.items.get(journey.id);
  if(!u||!fresh(u.stamp,now)||u.date&&u.date!==journey.serviceDay)continue;
  if(u.cancelled){if(row.id===journey.id)return {cancelled:true,stamp:u.stamp};continue}
  const i=journey.stops.findIndex(s=>s.id===journey.home.id&&s.seq===journey.home.seq);
  if(i<0)continue;
  let nearest=-1,delay,from,passed=false;
  for(const s of u.changes){
   const j=journey.stops.findIndex(p=>(!s.id||s.id===p.id)&&(s.seq==null||Number(s.seq)===p.seq));
   if(j<0||(!s.id&&s.seq==null))continue;
   const p=journey.stops[j],event=(j===i&&!row.dep?s.a:s.b)||s.a||s.b;
   if(s.skip&&(j===i||p.id===row.focus?.id))return {cancelled:true,stamp:u.stamp};
   if(j>i){if(event?.time&&Number(event.time)<now-30)passed=true;continue}
   if(j<nearest)continue;
   nearest=j;delay=undefined;from=null;
   if(s.none||s.skip||!event)continue;
   const planned=event===s.a?p.a:p.b;
   const observed=Number(event.time);
   if(j<i&&observed&&now-observed>7200)continue;
   const delta=event.delay!=null?Number(event.delay):observed?Math.round(clock(observed,row.day)-planned):undefined;
   if(safe(delta)){delay=delta;if(j<i)from=p.name;else if(row.dep&&!s.b&&s.a)from='llegada a Vitoria'}
  }
  if(passed)continue;
  if(!u.changes.length&&safe(u.delay)){delay=u.delay;from='trayecto'}
  if(safe(delay))options.push({delay,from,stamp:u.stamp});
 }
 return options.sort((a,b)=>Number(!!a.from)-Number(!!b.from)||b.stamp-a.stamp)[0]||{}
}
export const eta=r=>r.time+(r.delay||0);
// Never ask a passenger to leave later based on an estimated outgoing delay.
export const planTime=r=>r.dep?Math.min(r.time,eta(r)):eta(r);
export function updateRow(row,f,now=Date.now()/1000){
 const data=measure(row,f?.changes,now),alerts=f?.alerts;
 const r={...row,...data};
 if(fresh(alerts?.header?.stamp,now,600)){
  const clockNow=clock(now,row.day),at=now+row.time-clockNow;
  for(const it of alerts.items||[]){
   const a=it.alert;if(!a||it.deleted)continue;
   if(a.period?.length&&!a.period.some(p=>(!p.start||p.start<=at)&&(!p.end||p.end>=at)))continue;
   if(a.scope?.length&&!a.scope.some(s=>(!s.route||s.route===row.route)&&(!s.trip?.id||s.trip.id===row.id)&&(!s.trip?.date||s.trip.date===row.serviceDay)&&(!s.stop||s.stop===row.home.id||s.stop===row.focus?.id)))continue;
   const list=a.title?.list;
   r.notice=(list?.find(t=>t.lang?.startsWith('es'))||list?.[0])?.text||'Revisa los avisos del operador';
   if(a.effect===1)r.cancelled=true
  }
 }
 return r
}
export async function fetchFeed(path,binary=false){
 const r=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(11500)});
 if(!r.ok)throw Error('Sin servicio');
 return binary?decode(new Uint8Array(await r.arrayBuffer())):r.json()
}
export async function operatorLive(op){
 if(op==='rail')return {changes:railData(await fetchFeed('rail/live'))};
 if(op==='la_union')return {alerts:await fetchFeed('la_union/alerts',true).catch(()=>null)};
 if(!['alavabus','pesa'].includes(op))return {};
 const [u,a]=await Promise.allSettled([fetchFeed(op+'/trip_updates',true),fetchFeed(op+'/alerts',true)]);
 return {changes:busData(u.value),alerts:a.value}
}
export const minutes=d=>d===0?'En hora':Math.abs(d)<60?(d>0?'+':'−')+Math.abs(d)+' s':(d>0?'+':'−')+Math.round(Math.abs(d)/60)+' min';
export function status(r){
 if(r.cancelled)return 'Sin servicio';
 if(r.delay!=null)return minutes(r.delay)+(r.from?' · Estimación':' · En directo');
 if(r.platform)return 'Andén '+r.platform;
 return r.op==='station'?'Previsión municipal':'Horario'
}

