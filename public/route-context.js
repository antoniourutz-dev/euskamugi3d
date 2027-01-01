// Cross-references planned routes with Trafikoa/municipal incidents and official weather warnings.
import {project,clamp} from './network.js';
import {activeWeatherAlerts,dedupeWeatherAlerts,madridToEpoch} from './weather-alerts.js';

export function normalizeIncidents(city,payload){
 const rows=payload?.rows;
 if(!Array.isArray(rows))return [];
 const out=[];
 for(const a of rows){
  const lon=Number(a.lon??a.longitud),lat=Number(a.lat??a.latitud);
  if(!Number.isFinite(lon)||!Number.isFinite(lat))continue;
  const [x,z]=project(lon,lat);
  if(!Number.isFinite(x)||!Number.isFinite(z))continue;
  const name=a.name||[a.carretera,a.poblacion||a.nombre,a.causa||a.tipo].filter(Boolean).join(' · ')||'Incidencia de tráfico';
  const detail=a.detail||[a.pk_inicial&&'Km '+a.pk_inicial,a.sentido&&'Sentido '+a.sentido,a.nivel&&'Nivel '+a.nivel,a.fechahora_ini&&'Inicio '+a.fechahora_ini].filter(Boolean).join(' · ');
  const src=a.src||'tr';
  const category=a.category||a.tipo||(src==='ct'?'Obra':'Tráfico');
  const id=a.id||[city,src,Math.round(x),Math.round(z),name].join('|');
  out.push({id,city,src,category,name,detail,x,z,partial:!!(a.partial||a.recent||payload?.partial)})
 }
 return out
}

function pointToSegmentDistSq(px,pz,ax,az,bx,bz){
 const dx=bx-ax,dz=bz-az;
 const f=clamp(((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1),0,1);
 const ex=ax+f*dx-px,ez=az+f*dz-pz;
 return ex*ex+ez*ez
}

function legDistance(leg,px,pz){
 const dedicated=leg.kind==='ride'&&['metro','rail'].includes(leg.type);
 let best=Infinity;
 if(dedicated){
  for(const s of [leg.board,leg.alight]){
   if(s&&Number.isFinite(s.x)&&Number.isFinite(s.z))best=Math.min(best,Math.hypot(s.x-px,s.z-pz))
  }
  return best
 }
 const pts=leg.points;
 if(!Array.isArray(pts)||!pts.length){
  for(const s of [leg.board,leg.alight]){
   if(s&&Number.isFinite(s.x)&&Number.isFinite(s.z))best=Math.min(best,Math.hypot(s.x-px,s.z-pz))
  }
  return best
 }
 if(pts.length===1)return Math.hypot(pts[0][0]-px,pts[0][1]-pz);
 let bestSq=Infinity;
 for(let i=1;i<pts.length;i++){
  const d2=pointToSegmentDistSq(px,pz,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]);
  if(d2<bestSq)bestSq=d2
 }
 return Math.sqrt(bestSq)
}

export function crossesIncidents(legs,incidents,max=4){
 if(!Array.isArray(legs)||!legs.length||!Array.isArray(incidents)||!incidents.length)return [];
 const hits=new Map();
 for(const inc of incidents){
  if(!Number.isFinite(inc?.x)||!Number.isFinite(inc?.z))continue;
  let best=Infinity,bestLeg=-1;
  for(let i=0;i<legs.length;i++){
   const leg=legs[i];
   const radius=leg.kind==='walk'||inc.src==='ct'||['metro','rail'].includes(leg.type)?115:150;
   const d=legDistance(leg,inc.x,inc.z);
   if(d<=radius&&d<best){best=d;bestLeg=i}
  }
  if(bestLeg>=0){
   const prev=hits.get(inc.id);
   if(!prev||best<prev.dist)hits.set(inc.id,{...inc,dist:Math.round(best),legIndex:bestLeg})
  }
 }
 return [...hits.values()].sort((a,b)=>a.dist-b.dist).slice(0,max)
}

export function routeCities(query,option){
 const set=new Set();
 const add=c=>{if(['vg','bi','ss'].includes(c))set.add(c)};
 add(query?.a?.c);add(query?.b?.c);
 for(const l of option?.legs||[]){add(l.board?.c);add(l.alight?.c)}
 return [...set]
}

export function routeAdvisories({option,day,cities=[],incidents=[],weatherAlerts=[],isToday=false}){
 if(!option||!day)return {weather:[],incidents:[]};
 const fromEpoch=madridToEpoch(day,option.start);
 const toEpoch=madridToEpoch(day,option.end);
 const matchedWx=[];
 if(cities.length){
  for(const c of cities)matchedWx.push(...activeWeatherAlerts(weatherAlerts,c,fromEpoch,toEpoch))
 }else matchedWx.push(...activeWeatherAlerts(weatherAlerts,null,fromEpoch,toEpoch));
 return {
  weather:dedupeWeatherAlerts(matchedWx,null,fromEpoch),
  incidents:isToday?crossesIncidents(option.legs,incidents):[]
 }
}
