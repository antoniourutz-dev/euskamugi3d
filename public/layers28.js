import {project} from './network.js';
import {locality} from './metropolitan.js';
import {parseSiriTime} from './tracking.js';
import {norm} from './regional.js';

export const layers={
 parking:['Aparcar','parking','#89c7ff'],bike:['Bicis','bike','#61efc5'],taxi:['Taxis','taxi','#ffda7c'],
 camera:['Cámaras','camera','#b9acff'],incident:['Incidencias','warning','#ffab87'],weather:['Tiempo','cloud','#84dbff'],
 pharmacy:['Farmacias','health','#58e2b5'],dea:['DEA','dea','#ff7c8a'],services:['Servicios','water','#7cd2ff'],
 rail:['Tren','rail','#f3b4ff'],air:['Aeropuerto','plane','#93ceff']
};
// URL choices only apply to their city. A saved empty selection deliberately hides all pins.
export function layerSelection(city,params,stored){
 const shared=params.get('ciudad')===city&&params.has('capas');
 const choices=shared?params.get('capas').split(','):stored;
 return {shared,keys:[...new Set((Array.isArray(choices)?choices:[]).filter(k=>k!=='weather'&&Object.hasOwn(layers,k)))]}
}
export const brand=(src,c)=>({bi:'BilbaoBizi',bw:'BizkaiBizi',ss:'dBizi',ay:'GeoBilbao',df:'Bizkaimove',gv:'Trafikoa',tr:'Trafikoa',ct:c==='bi'?'Ayto. de Bilbao':'Ayto. de Donostia',rail:'Renfe · Adif',air:'Aena',health:'Open Data Euskadi',osm:'OpenStreetMap'})[src]||(c==='bi'?'GeoBilbao':'GeoDonostia');
export const ageOK=(t,now,ttl)=>Number.isFinite(t)&&now-t>=-60&&now-t<=ttl;
export const photoAge=(date,now)=>!date?'unknown':ageOK(Date.parse(date)/1000,now,900)?'recent':'old';
const good=v=>Number.isInteger(v)&&v>=0;
export function locations(c,raw){
 return raw.map(a=>{
  const [x,z]=project(a.lon,a.lat);
  const area=a.area||locality(c,x,z),sub=brand(a.src,c);
  let name=a.name;
  if(a.kind==='incident'&&name===name.toUpperCase())name=name.slice(0,1)+name.slice(1).toLowerCase();
  return {...a,name,c,x,z,area,sub,ico:a.ico||layers[a.kind][1],q:norm([name,area,sub,a.road,a.detail,a.category].join(' '))}
 })
}
export function terminals(c){
 const b=c==='bi';
 return locations(c,[
 {kind:'rail',id:'rail',src:'rail',name:b?'Bilbao Abando':'Donostia / San Sebastián',detail:b?'Indalecio Prieto · Bilbao':'Atotxa · Donostia',lon:b?-2.9285592:-1.9767172,lat:b?43.2601304:43.3176961},
 {kind:'air',id:'air',src:'air',name:b?'Aeropuerto de Bilbao':'Aeropuerto de San Sebastián',detail:b?'BIO · Loiu':'EAS · Hondarribia',lon:b?-2.90543:-1.79319,lat:b?43.30537:43.35699}
 ])
}
// A missing or expired reading never becomes a measured zero.
export function readLayer(c,kind,catalogue,live,now,ref,returning=false){
 const index=new Map((live?.rows||[]).map(r=>[r.id,r]));
 const places=kind==='incident'?ageOK(live?.stamp,now,540)?locations(c,[...index.values()]):[]:catalogue.filter(p=>p.kind===kind);
 return places.map(p=>{
  const data=index.get(p.id);
  let value=null,at=null,state='',badge='',bikes=null,docks=null,unit='',capacity=p.capacity,queried=false;
  if(kind==='parking'){
   if(data&&norm(data.name)===norm(p.name)){
    queried=!!data.queried;
    at=queried?data.at:parseSiriTime(data.wall?.replace(' ','T'));
    capacity=data.capacity||capacity;
    if(good(data.free)&&(!capacity||data.free<=capacity)){
     if(ageOK(at,now,queried?180:900))value=data.free;
     else state='Antiguo'
    }
   }
   unit='libres'
  }else if(kind==='bike'){
   if(data){
    at=data.at;
    if(ageOK(at,now,300)){
     if(data.take&&good(data.bikes))bikes=data.bikes;
     if(data.give&&good(data.docks))docks=data.docks;
     if(!(returning?data.give:data.take))state='Cerrada'
    }else state='Antiguo'
   }
   value=returning?docks:bikes;unit=returning?'huecos':'bicis'
  }
  if(unit)badge=value==null?state||'Sin dato':value===0?(kind==='parking'?'Completo':returning?'Sin huecos':'Sin bicis'):value+' '+(value===1?({libres:'libre',bicis:'bici',huecos:'hueco'})[unit]:unit);
  const tint=!unit?(p.tint||layers[kind][2]):value==null?'#bac7d6':value===0?'#ff9b8b':value<=3?'#ffda7c':'#62edbe';
  return {...p,value,at,queried,bikes,docks,capacity,badge,tint,dist:Math.hypot(p.x-ref.x,p.z-ref.z)}
 }).sort((a,b)=>Number(a.value==null)-Number(b.value==null)||(kind==='incident'?Number(a.src==='ct')-Number(b.src==='ct'):0)||a.dist-b.dist)
}
export function filterLayer(rows,query,src,available){
 const words=norm(query).split(' ').filter(Boolean);
 return rows.filter(p=>(!src||p.src===src||p.cat===src)&&(!available||p.value>0)&&words.every(w=>p.q.includes(w)))
}
