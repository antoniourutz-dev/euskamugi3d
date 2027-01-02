// Minimal GTFS Realtime reader, fields as defined in transit_realtime.proto (GTFS 2.0).
import {along,clamp,nearest,project} from './network.js';
const utf8=new TextDecoder();
function read(bytes,fields) {
  let i=0;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  function uint(signed=false){
    let n=0,factor=1;
    for(let j=0;j<10&&i<bytes.length;j++){
      const b=bytes[i++];
      if(!signed||j<5)n+=(b&127)*factor;
      if(!(b&128))return signed?n|0:n;
      factor*=128
    }
    throw Error('Varint no válido')
  }
  const out={};
  while(i<bytes.length){
    const tag=uint(),wire=tag&7,f=fields[tag>>>3];let val;
    if(wire===0)val=uint(f?.[1]==='i');
    else if(wire===5){val=view.getFloat32(i,true);i+=4}
    else if(wire===1)i+=8;
    else if(wire===2){
      const size=uint(),end=i+size;
      if(end>bytes.length)throw Error('Mensaje recortado');
      if(f){
        const part=bytes.subarray(i,end);
        val=f[1]==='s'?utf8.decode(part):read(part,f[1]);
      }
      i=end;
    }else throw Error('Formato desconocido');
    if(f){if(f[2])(out[f[0]]??=[]).push(val);else out[f[0]]=val}
  }
  return out
}
const desc={1:['id','s'],2:['time','s'],3:['date','s'],4:['rel'],5:['route','s'],6:['dir']};
const event={1:['delay','i'],2:['time'],3:['uncertainty']};
const stop={1:['seq'],2:['a',event],3:['b',event],4:['stop','s'],5:['rel']};
const update={1:['trip',desc],2:['stops',stop,true],4:['stamp'],5:['delay','i']};
const position={1:['lat'],2:['lon'],3:['bearing'],5:['speed']};
const vehicle={1:['trip',desc],2:['pos',position],3:['seq'],4:['status'],5:['stamp'],7:['stop','s'],8:['vehicle',{1:['id','s'],2:['name','s']}]};
const translated={1:['list',{1:['text','s'],2:['lang','s']},true]};
const alert={1:['period',{1:['start'],2:['end']},true],5:['scope',{2:['route','s'],4:['trip',desc],5:['stop','s']},true],7:['effect'],10:['title',translated],11:['text',translated]};
const message={1:['header',{3:['stamp']}],2:['items',{2:['deleted'],3:['update',update],4:['vehicle',vehicle],5:['alert',alert]},true]};
export const decode=bytes=>read(bytes,message);
const madrid=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
export function local(sec=Date.now()/1000){
  const [day,hm]=madrid.format(sec*1000).split(' ');
  return {day:day.replaceAll('-',''),time:hm.split(':').reduce((n,x)=>n*60+Number(x),0)+sec%1}
}
const fresh=(t,now,ttl=90)=>Number.isFinite(t)&&now-t<=ttl&&t<=now+30;
function translatedText(msg){return msg?.list?.find(t=>t.lang?.startsWith('es'))?.text||msg?.list?.[0]?.text||''}
export const feeds=['euskotren/trip_updates','euskotren/vehicle_positions','tuvisa/trip_updates','tuvisa/vehicle_positions','euskotren/alerts','tuvisa/alerts','tuvisa/municipal/vehicle_positions','tuvisa/municipal/trip_updates'];
export async function download(previous={},onPosition){
  const data={};
  await Promise.all(feeds.map(async key=>{
    try{
      const res=await fetch('/api/'+key,{cache:'no-store',signal:AbortSignal.timeout(19200)});
      if(!res.ok)throw Error('Sin conexión');
      const feed=decode(new Uint8Array(await res.arrayBuffer()));
      if(!feed.header?.stamp)throw Error('Sin fecha');
      data[key]=feed;
      if(key.endsWith('/vehicle_positions'))onPosition?.(key,feed);
    }catch{if(previous[key])data[key]=previous[key]}
  }));
  return data
}
export function liveIndex(net,feedsData,now=Date.now()/1000) {
  const idx={updates:new Map(),gps:new Map(),fixes:new Map(),sources:{},alerts:[],times:[0,0],latest:0};
  const midnight=now-local(now).time,validDates=new Set([local(now).day,local(now-86400).day,local(now+86400).day]);
  const routes=new Map(Object.values(net.lines).map(l=>[l.route,l.k]));
  for(let [key,feed] of Object.entries(feedsData)){
    const op=Number(key.startsWith('tuvisa')),stamp=feed.header?.stamp,isAlert=key.endsWith('alerts');
    const ttl=isAlert?600:(key.endsWith('vehicle_positions')?90:180);
    if(!fresh(stamp,now,ttl))continue;
    const source=key.includes('municipal/')?'Ayuntamiento':'Moveuskadi';
    if(!isAlert){idx.sources[key]=stamp;idx.times[op]=Math.max(idx.times[op],stamp);idx.latest=Math.max(idx.latest,stamp)}
    for(let item of feed.items||[]){
      if(item.deleted)continue;
      if(isAlert&&item.alert){
        const a=item.alert;
        if(a.period?.length&&!a.period.some(p=>(!p.start||p.start<=now)&&(!p.end||p.end>=now)))continue;
        let lines=new Set(),stops=new Set(),scopes=[];
        for(const s of a.scope||[]){
          const r=routes.get(s.route||s.trip?.route);
          if(r)lines.add(r);
          const id=net.stopMap[s.stop]||s.stop;
          if(net.stops[id])stops.add(id);
          if((s.route||s.trip?.route)&&!r||s.stop&&!net.stops[id])continue;
          if(r||s.trip?.id||id)scopes.push({line:r,trip:s.trip?.id,date:s.trip?.date,stop:id});
        }
        if(!op&&!scopes.length)continue;
        if(op&&!scopes.length&&a.scope?.some(s=>s.route||s.stop||s.trip))continue;
        const periods=a.period?.map(p=>[p.start?p.start-midnight:-Infinity,p.end?p.end-midnight:Infinity])||[];
        const suspended=a.effect===1||a.effect==null&&/^sin servicio$/i.test(translatedText(a.title));
        idx.alerts.push({scopes,periods,suspended,lines:[...lines],stops:[...stops],title:translatedText(a.title)||'Aviso de servicio',text:translatedText(a.text),op});
        continue
      }
      let e=item.update||item.vehicle;
      if(!e?.trip?.id||!fresh(e.stamp||stamp,now,ttl))continue;
      if(e.trip.route&&!routes.has(e.trip.route))continue;
      const id=e.trip.id,record={...e,stamp:e.stamp||stamp,source,feedKey:key,line:routes.get(e.trip.route)};
      if(e.trip.date&&!validDates.has(e.trip.date))continue;
      if(item.update){
        const prev=idx.updates.get(id);
        if(!prev||record.stamp>prev.stamp||record.stamp===prev.stamp&&source==='Ayuntamiento')idx.updates.set(id,record)
      }
      if(item.vehicle&&e.pos&&Number.isFinite(e.pos.lat)&&Number.isFinite(e.pos.lon)){
        const [x,z]=project(e.pos.lon,e.pos.lat);
        if(Math.abs(x)<10000&&Math.abs(z)<9000){
          if(!idx.fixes.has(id))idx.fixes.set(id,[]);
          idx.fixes.get(id).push({...record,x,z})
        }
      }
    }
  }
  // A vehicle can change trip between the two feeds. Keep the newer assignment.
  const owner=new Map(),best=(a,b)=>b.stamp-a.stamp||Number(b.source==='Ayuntamiento')-Number(a.source==='Ayuntamiento');
  for(const p of [...idx.fixes.values()].flat().sort(best)){
    if(p.vehicle?.id&&!owner.has(p.vehicle.id))owner.set(p.vehicle.id,p.trip.id)
  }
  for(const [id,list] of idx.fixes){
    const fixes=list.filter(p=>!p.vehicle?.id||owner.get(p.vehicle.id)===id).sort(best);
    idx.fixes.set(id,fixes);
    if(fixes.length)idx.gps.set(id,fixes[0])
  }
  return idx
}
export function alertApplies(a,k,id,date,from,to,stops){
 if(a.op!==undefined&&a.op!==Number(!k.startsWith('TG')))return false;
 if(a.periods?.length&&!a.periods.some(([lo,hi])=>lo<=to&&hi>from))return false;
 if(!a.scopes?.length)return !(a.lines?.length||a.stops?.length)||a.lines?.includes(k)||a.stops?.some(s=>stops.includes(s));
 return a.scopes.some(s=>(!s.line||s.line===k)&&(!s.trip||s.trip===id)&&(!s.date||s.date===date)&&(!s.stop||stops.includes(s.stop)))
}
function correction(e,planned,now,clock){
  if(e?.delay!=null)return e.delay;
  if(e?.time!=null)return Math.round(clock+e.time-now-planned);
}
export function applyUpdates(trips,index,now=Date.now()/1000){
  const clock=local(now).time;
  const result=[];
  for(const trip of trips){
    let u=index?.updates.get(trip.id),g=index?.gps.get(trip.id);
    if(u?.trip.date&&u.trip.date!==trip.date)u=null;
    const fixes=g?(index.fixes?.get(trip.id)||[g]):[];
    if(u?.trip.rel===3||u?.trip.rel===7)continue;
    if(!u&&!g){result.push({...trip,at:trip.times,reported:false});continue}
    const deltas=[],explicit=[],skip=new Set(),at=[];
    let rolling=u?.delay,lead;
    for(let j=0;j<trip.points.length;j++){
      const [sid,,seq]=trip.points[j],t=j*2;
      const rec=u?.stops?.find(s=>s.seq!=null?s.seq===seq:s.stop===sid||s.stop?.replace(/:Quay:([^_]+)_.*$/,':StopPlace:$1:')===sid);
      if(rec?.rel===1)skip.add(j);
      if(rec?.rel===2)rolling=undefined;
      const a=correction(rec?.a,trip.times[t],now,clock);
      const b=correction(rec?.b,trip.times[t+1],now,clock);
      // The first upcoming update often omits all previous stops.
      if(lead==null&&rec?.rel!==2&&(a!=null||b!=null||rolling!=null))lead=a??b??rolling;
      deltas.push(a??b??rolling,b??a??rolling);
      rolling=b??a??rolling;
      explicit.push(rec?.rel===2);
    }
    let allowLead=true;
    for(let j=0;j<deltas.length;j++){
      if(explicit[j>>1]||deltas[j]!=null)allowLead=false;
      if(allowLead)deltas[j]=lead;
      at.push(Math.max(at.at(-1)??-Infinity,trip.times[j]+(deltas[j]??0)));
    }
    g=null;
    for(const fix of fixes){
      if(fix.trip.date&&fix.trip.date!==trip.date)continue;
      if(fix.trip.route&&trip.route&&fix.trip.route!==trip.route)continue;
      const sample=clock+fix.stamp-now;
      const expected=timelineDistance(trip.points,at,sample);
      const {d,off}=nearest(trip.path,fix.x,fix.z,Math.max(0,expected-1400),expected+1400);
      if(off>250||clock<at[0]-60||clock>at.at(-1)+120)continue;
      g={...fix,d,sample,expected};break
    }
    result.push({...trip,at,skip,g,updateSource:u?.source,reported:deltas.some(d=>d!=null),deltas})
  }
  // A trip-specific cancellation must not shut down the whole line.
  const closed=index?.alerts?.filter(a=>a.suspended&&a.scopes.length);
  if(!closed?.length)return result;
  return result.filter(t=>{
    for(const a of closed){
     if(alertApplies(a,t.k,t.id,t.date,t.at[0],t.at.at(-1),[]))return false;
     if(!a.stops.length)continue;
     for(let i=0;i<t.points.length;i++){
       if(alertApplies(a,t.k,t.id,t.date,t.at[i*2],t.at[i*2+1],[t.points[i][0]])){
        t.skip??=new Set();t.skip.add(i)
       }
     }
    }
    return true
  })
}
// Integrate a trapezoidal speed profile, preserving the exact timed endpoints.
export function travelFraction(elapsed,seconds){
 const u=clamp(elapsed/Math.max(.5,seconds),0,1),r=clamp(7/Math.max(1,seconds),.025,.16);
 return (u<r?.5*u*u/r:u>1-r?1-r-.5*(1-u)**2/r:u-r*.5)/(1-r)
}
export function tangent(path,d,span=4.5){
 const a=along(path,d-span),b=along(path,d+span);
 return Math.atan2(b.x-a.x,b.z-a.z)
}
function timelineDistance(points,at,time) {
  let i=0;
  while(i<points.length-1&&time>at[i*2+1])i++;
  if(!i||at[i*2]<=time)return points[i][1];
  return points[i-1][1]+(points[i][1]-points[i-1][1])*travelFraction(time-at[i*2-1],at[i*2]-at[i*2-1]);
}
export function vehicleAt(t,time){
  const {at,points,path,g}=t;
  if(time<at[0]||time>at.at(-1))return null;
  let i=0,last=points.length-1;
  while(i<last&&(time>at[i*2+1]||t.skip?.has(i)))i++;
  if(t.skip?.has(i))return null;
  let a=i>0?i-1:0;while(a>0&&t.skip?.has(a))a--;
  let hold=time>=at[i*2],d=points[i][1];
  if(!hold&&i>0){
    const frac=travelFraction(time-at[a*2+1],at[i*2]-at[a*2+1]);
    d=points[a][1]+(points[i][1]-points[a][1])*frac;
  }
  // A measured coordinate and a moving estimate are distinct. Decay the
  // difference along the actual shape until the sample expires.
  const age=g?clamp(time-g.sample,0,90):Infinity;
  if(g){
    const bias=g.d-g.expected;
    d=clamp(d+bias*(1-age/90),points[0][1],points[last][1]);
    let reported=points.findIndex(p=>p[1]>=d-4);
    if(reported>=0)i=reported;
    while(t.skip?.has(i)&&i<last)i++;
    hold=Math.abs(points[i][1]-d)<5&&(age<10&&g.status===1||time>=at[i*2]&&time<=at[i*2+1]);
  }
  const p=along(path,d);p.yaw=tangent(path,d);
  if(g&&age<12){
    const q=along(path,g.d);
    p.x+=(g.x-q.x)*(1-age/12);p.z+=(g.z-q.z)*(1-age/12);
    if(age<1&&g.pos.bearing!=null)p.yaw=Math.PI-g.pos.bearing*Math.PI/180
  }
  let idx=i*2+(hold?1:0);
  return {...p,d,t,i,hold,delay:t.deltas?.[idx]!=null?at[idx]-t.times[idx]:null,eta:at[idx],gps:!!g}
}
// Freeze the anchor at the actual observation. The timetable is used only
// to validate the trip and to annotate the next stop, never to move the mesh.
export function observedAt(t,stamp=Date.now()/1000){
 const g=t.g;
 if(!g||!fresh(g.stamp,stamp,90)||![g.x,g.z,g.d].every(Number.isFinite))return null;
 let i=t.points.findIndex((p,j)=>p[1]>=g.d-5&&!t.skip?.has(j));
 if(i<0)return null;
 const hold=g.status===1&&Math.abs(t.points[i][1]-g.d)<25;
 const j=2*i+Number(hold);
 return {x:g.x,z:g.z,yaw:tangent(t.path,g.d),d:g.d,t,i,hold,gps:true,stamp:g.stamp,
  eta:t.at[j],delay:t.deltas?.[j]!=null?t.at[j]-t.times[j]:null}
}
// Only Gasteiz tram trips with a recent, matched operator prediction can be
// depicted as forecasts. Never use timetable-only trips or mark them as GPS.
export function forecastTramAt(t,index,stamp=Date.now()/1000,clock){
 const u=index?.updates.get(t.id);
 if(t.g||!/^TG[12]$/.test(t.k)||!t.reported||!u||u.feedKey!=='euskotren/trip_updates'||u.trip?.id!==t.id||!fresh(u.stamp,stamp,180))return null;
 if(u.trip.date&&u.trip.date!==t.date||u.trip.route&&(t.route?u.trip.route!==t.route:u.line!==t.k)||[3,7].includes(u.trip.rel))return null;
 const hasStop=u.stops?.some(s=>s.rel!==1&&s.rel!==2&&t.points.some(([id,,seq])=>s.seq!=null?s.seq===seq:s.stop===id||s.stop?.replace(/:Quay:([^_]+)_.*$/,':StopPlace:$1:')===id)&&[s.a,s.b].some(e=>Number.isFinite(e?.delay)||Number.isFinite(e?.time)));
 if(!hasStop&&!Number.isFinite(u.delay))return null;
 const v=vehicleAt(t,clock??local(stamp).time);
 if(!v||v.delay==null||![v.x,v.z,v.d].every(Number.isFinite))return null;
 return {...v,gps:false,forecast:true,estimated:true,animating:true,stamp:u.stamp,provider:'Euskotren · previsión de paso'}
}
export function scheduledAt(t,clock,stamp=Date.now()/1000){
 if(t.g||!Number.isFinite(clock)||clock<t.at[0]||clock>t.at.at(-1))return null;
 const v=vehicleAt(t,clock);
 if(!v||![v.x,v.z,v.d].every(Number.isFinite))return null;
 return {...v,gps:false,forecast:false,estimated:true,scheduled:true,animating:true,stamp,provider:'Horario oficial'}
}
export function board(trips,sid,time){
  const items=[];
  for(let t of trips){
    if(t.at.at(-1)<time-5)continue;
    t.points.forEach(([id,,seq,no],j)=>{
      if(id!==sid||no||t.skip?.has(j)||j===t.points.length-1)return;
      const eta=t.at[j*2+1];
      if(eta<time-5)return;
      items.push({t,eta,delay:t.deltas?.[j*2+1]!=null?eta-t.times[j*2+1]:null,i:j})
    });
  }
  return items.sort((a,b)=>a.eta-b.eta)
}

// On a new GTFS-RT sample blend the moving estimate along the shape for up to
// three seconds. The timestamp and the original GPS marker remain untouched.
export function smoothPositions(){
 let previous=new Map(),last=-1;
 return (list,now,live=true)=>{
  if(!live||now<last||now-last>2)previous.clear();
  const next=new Map(),dt=now-last;
  if(live)for(const v of list){
    const old=previous.get(v.t.uid),target=v.d;
    let bias=0,ttl=0;
    if(old&&old.path===v.t.path&&dt>0){
      const jump=target-old.target;
      if(Math.abs(jump)>Math.max(4,dt*22)&&Math.abs(jump)<320){
        bias=old.d-target;ttl=3
      }else if(old.ttl>dt){
        bias=old.bias*(old.ttl-dt)/old.ttl;ttl=old.ttl-dt
      }
      if(ttl){
        const q=along(v.t.path,target);
        v.d=clamp(target+bias,0,v.t.path.at(-1)[2]);
        const point=along(v.t.path,v.d);
        v.x+=point.x-q.x;v.z+=point.z-q.z;v.yaw=tangent(v.t.path,v.d)
      }
    }
    next.set(v.t.uid,{target,d:v.d,path:v.t.path,bias,ttl})
  }
  previous=next;last=now;
  return list
 }
}
