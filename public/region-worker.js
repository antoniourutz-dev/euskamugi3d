import {compileRegion,pack,unpack} from './regional.js';
export async function fetchSchedule(op,start){
 const res=await fetch(op==='rail'?'/api/rail':'/api/'+op+'/gtfs',{signal:AbortSignal.timeout(24000)});
 if(!res.ok)throw Error('No hay respuesta');
 const bytes=new Uint8Array(await res.arrayBuffer());
 if(bytes.length>12582912||bytes[0]!==80||bytes[1]!==75)throw Error('Archivo incorrecto');
 return compileRegion(bytes,op,start)
}
// Keep just the last public, packed timetable for each operator. No search,
// coordinates from devices or live observations are persisted here.
const scheduleCache='gasteiz3d-calendars-v1';
const cacheKey=op=>'/data/regional-'+op+'.json';
export async function rememberSchedule(packaged){
 try{
  if(!['rail','pesa','alavabus','la_union'].includes(packaged.op)||!packaged.trips?.length)return;
  const store=await caches.open(scheduleCache);
  await store.put(cacheKey(packaged.op),Response.json(packaged))
 }catch{/* The app also works in a browser with storage disabled. */}
}
export async function lastSchedule(op,day){
 try{
  const store=await caches.open(scheduleCache);
  const match=await store.match(cacheKey(op));
  if(!match)return;
  const bundle=await match.json();
  if(bundle?.op===op&&bundle?.dates?.indexOf(day)>0&&bundle.trips.length)return bundle
 }catch{}
}
export async function savedSchedule(op,day){
 const bundle=await lastSchedule(op,day);
 if(bundle)return unpack(bundle);
 const r=await fetch('/data/regional-'+op+'.json');
 if(!r.ok)throw Error();
 const data=await r.json();
 if(data.dates.indexOf(day)<1)throw Error('Fuera de calendario');
 return unpack(data)
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=async({data:{start,ops}})=>{
  for(const op of ops){
   try{
    const schedule=await fetchSchedule(op,start);
    self.postMessage({op,data:pack(schedule),start})
   }catch{self.postMessage({op,start})}
  }
 }
}

