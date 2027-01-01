// Hourly air quality ("aire hoy", 2-3 h validation lag; never live) and
// capital-only pollen counts from Open Data Euskadi.
import {project} from './network.js';
import {prettyHealthName} from './health-data.js';

export const pollenCities=new Set(['vg','bi','ss']);

export function prettyStationName(name){
 return prettyHealthName(name)
}

export function nearestAirStation(data,point){
 const stations=Array.isArray(data?.stations)?data.stations:[];
 if(!stations.length)return null;
 if(!point||!Number.isFinite(point.x+point.z))return {...stations[0],meters:null};
 let best=null;
 for(const s of stations){
  if(!Number.isFinite(s.lon)||!Number.isFinite(s.lat))continue;
  const [x,z]=project(s.lon,s.lat);
  if(!Number.isFinite(x+z))continue;
  const meters=Math.round(Math.hypot(point.x-x,point.z-z));
  if(!best||meters<best.meters)best={...s,meters}
 }
 return best||{...stations[0],meters:null}
}

export function formatAirTime(iso){
 const ms=Date.parse(iso);
 if(!Number.isFinite(ms))return '';
 try{
  return new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ms)
 }catch{
  return String(iso).slice(11,16)
 }
}

export function formatAirSummary(station){
 if(!station?.index)return null;
 const name=prettyStationName(station.name||'Estación municipal');
 const hhmm=formatAirTime(station.at);
 const pollutants=(station.pollutants||[]).slice(0,3)
  .map(p=>p.name+' '+String(p.value).replace('.',',')+(p.unit?' '+p.unit:''));
 const headParts=[name+(hhmm?' ('+hhmm+')':''),...pollutants];
 return {
  title:'Aire hoy · '+station.index,
  detail:headParts.filter(Boolean).join(' · '),
  meta:'Dato horario (2–3 h de desfase, no es tiempo real) · Open Data Euskadi',
  level:String(station.index).toLocaleLowerCase('es').trim()
 }
}

export function formatPollenSummary(data,city){
 if(!pollenCities.has(city)||!data)return null;
 if(!data.latest){
  return {
   title:'Polen · Sin recuentos recientes',
   detail:'Sin lecturas en los últimos 10 días (medición solo en las 3 capitales).',
   empty:true
  }
 }
 const {date,total,species=[]}=data.latest;
 const day=typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)?date.split('-').reverse().join('/'):String(date||'');
 const sp=species.slice(0,3).map(s=>s.name+' ('+s.count+')').join(', ');
 return {
  title:'Polen · '+(sp||'Lectura registrada'),
  detail:'Recuento del '+day+(total?' · '+total+' granos/m³':'')+' · Open Data Euskadi',
  empty:false
 }
}

const airCache=new Map(),pollenCache=new Map();

export function fetchAir(c){
 if(!['vg','bi','ss','ar'].includes(c))return Promise.resolve(null);
 const hit=airCache.get(c);
 if(hit&&hit.expire>Date.now())return hit.promise;
 const promise=fetch('/api/air/'+c,{signal:AbortSignal.timeout(12000)})
  .then(r=>r.ok?r.json():null)
  .then(d=>{
   if(!Array.isArray(d?.stations)){airCache.delete(c);return null}
   return d
  })
  .catch(()=>{airCache.delete(c);return null});
 airCache.set(c,{promise,expire:Date.now()+30*60*1000});
 return promise
}

export function fetchPollen(c){
 if(!pollenCities.has(c))return Promise.resolve(null);
 const hit=pollenCache.get(c);
 if(hit&&hit.expire>Date.now())return hit.promise;
 const promise=fetch('/api/pollen/'+c,{signal:AbortSignal.timeout(12000)})
  .then(r=>r.ok?r.json():null)
  .then(d=>{
   if(!d||typeof d!=='object'){pollenCache.delete(c);return null}
   return d
  })
  .catch(()=>{pollenCache.delete(c);return null});
 pollenCache.set(c,{promise,expire:Date.now()+6*3600*1000});
 return promise
}
