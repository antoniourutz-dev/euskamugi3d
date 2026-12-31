import {project,clamp} from './network.js';
// Civil seconds advance with the Madrid GTFS clock, including departures after midnight.
export const midnight=day=>Date.UTC(+day.slice(0,4),+day.slice(4,6)-1,+day.slice(6))/1000;
const clock=h=>Number(h.slice(0,2))*3600+Number(h.slice(3,5))*60;
const ayto='https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=';
const basket='https://www.baskonia.com/es/noticias/partidos-entrenamiento-a-puertas-abiertas-y-mucho-espectaculo-para-cerrar-el-2026-de-la-mejor-forma-en-el-buesa-arena';
const streets=[[-600,670],[-573,420],[-520,167],[-383,720],[-130,682],[155,698],[409,670],[498,611]];
function event(day,time,name,place,x,z,url,areas=[],lead=65,tail=160){
 const at=midnight(day)+time;
 return {day,time,name,place,x,z,url,kind:'event',id:day+'-'+time+'-'+x,start:at-lead*60,end:at+tail*60,areas,radius:areas.length?190:480}
}
const game=(d,t,team)=>event(d,t,'Baskonia – '+team,'Fernando Buesa Arena',2726,-1563,basket);
export const programme=[
 game('20261227',43200,'Río Breogán'),game('20261229',73800,'Valencia Basket'),
 event('20261231',45000,'San Silvestre','Aparcamiento de Mendizabala',-885,1603,ayto+'u31039bda_1a1a01d969a__65eb',[...streets,[-765,1430],[-728,1196],[-668,924],[146,822]],110,85),
 event('20270105',68400,'Cabalgata de Reyes','Plaza de Bilbao',390,-241,ayto+'u31039bda_1a180f64bef__258d',[...streets,[456,-83],[515,83],[551,251],[569,439]],60,150),
 event('20270110',50400,'Alavés – Real Sociedad','Estadio de Mendizorrotza',-1090,1412,'https://www.laliga.com/clubes/d-alaves/proximos-partidos',[],80,155),
 game('20270110',68400,'Unicaja')
];
// Published stop suspensions are line/platform specific. They never close a whole corridor.
export const disruptions=[
 {day:'20261231',from:44100,to:49500,title:'San Silvestre',url:ayto+'u1ede53b7_1a27d4023e3__4e7f',lines:{
 A:'1053 1054 1055',B:'1074 1030 1075',1:'1275 1014 1015 1016 1017 1018',
 4:'1275 1138 1139 1151 1152 1153 1154 1155 1156 1157 1158 1159 1040 1041',
 5:'1016 1177 1178 1179 1180',6:'1152 1153 1228 1178 1295 1180 1297 1275 1138 1139',
 7:'1016 1177 1178 1296',8:'1027 1028 1328 1029 1030',10:'1372 1373 1374 1177 1178 1296 1180 1275 1014 1015'}},
 {day:'20270105',from:64800,to:77400,title:'Cabalgata de Reyes',url:ayto+'u1ede53b7_1a27d4023e3__498f',lines:{
 1:'1011 1012 1275 1014 1015 1016 1017 1018 1019 1020 1021',3:'1136 1137 1300 1096',
 4:'1135 1136 1137 1299 1012 1275 1154 1155 1156 1157 1158 1159 1040',
 5:'1178 1179 1180 1181',6:'1010 1301 1297 1275 1228 1178 1295 1180 1181',
 7:'1178 1296 1398 1298 1155 1156 1326',8:'1327 1040',9:'1010 1300 1096',
 10:'1260 1298 1275 1178 1296 1180 1302 1096'}}
].map(r=>({...r,lines:Object.fromEntries(Object.entries(r.lines).map(([k,v])=>[k,v.split(' ')]))}));
export function restrict(trips,day){
 const rule=disruptions.find(r=>r.day===day);
 if(!rule)return trips;
 return trips.map(t=>{
   const ids=rule.lines[t.k];
   if(!ids||t.at.at(-1)<rule.from||t.at[0]>=rule.to)return t;
   let skip;
   for(let i=0;i<t.points.length;i++)if(t.at[i*2]<rule.to&&t.at[i*2+1]>=rule.from&&ids.includes(t.points[i][0])){
    skip??=new Set(t.skip);skip.add(i)
   }
   return skip?{...t,skip,diverted:rule.title}:t
 })
}
const finite=v=>typeof v==='number'&&Number.isFinite(v);
export function forecast(data){
 const h=data?.hourly,d=data?.daily,hours={},sun={};
 if(!Array.isArray(h?.time))throw Error('Previsión sin horas');
 for(let i=0;i<h.time.length;i++){
   const stamp=h.time[i],temp=h.temperature_2m?.[i];
   if(!/^\d{4}-\d\d-\d\dT\d\d:00$/.test(stamp)||!finite(temp))continue;
   const at=midnight(stamp.slice(0,10).replaceAll('-',''))+clock(stamp.slice(11));
   const field=k=>finite(h[k]?.[i])?h[k][i]:null;
   hours[at]={temp,prob:field('precipitation_probability'),mm:field('precipitation'),gust:field('wind_gusts_10m'),wind:field('wind_speed_10m'),code:field('weather_code'),cloud:field('cloud_cover')}
 }
 if(!Object.keys(hours).length)throw Error('Previsión vacía');
 d?.time?.forEach((date,i)=>{
   const rise=d.sunrise?.[i]?.slice(11),set=d.sunset?.[i]?.slice(11);
   if(rise&&set&&clock(rise)<clock(set))sun[date.replaceAll('-','')]={rise:clock(rise),set:clock(set)}
 });
 return {hours,sun,source:data.source==='AEMET'?'AEMET':'Open-Meteo'}
}
export const weatherAt=(w,day,sec)=>w?.hours?.[midnight(day)+Math.floor(sec/3600)*3600];
export function weatherName(w){
 if(!w)return 'Sin previsión';
 const c=w.code;
 return c>=95?'Tormenta':c>=71&&c<=77||c===85||c===86?'Nieve':c>=61||w.mm>0.1?'Lluvia':c>=51?'Llovizna':c>=45?'Niebla':c===3?'Cubierto':c>=1?'Nubes y claros':c===0?'Despejado':'Previsión'
}
const solarCache=new Map();
export function sunlight(w,day,time){
 let sun=w?.sun?.[day]||solarCache.get(day);
 if(!sun){
  // Solar declination and equation of time at 42.85 N, 2.675 W.
  const dayNo=(midnight(day)-midnight(day.slice(0,4)+'0101'))/86400+1;
  const b=2*Math.PI*(dayNo-81)/364,dec=.4093*Math.sin(b),lat=42.85*Math.PI/180;
  const span=43200/Math.PI*Math.acos((Math.sin(-.01454)-Math.sin(lat)*Math.sin(dec))/(Math.cos(lat)*Math.cos(dec)));
  const zone=Number(new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',hourCycle:'h23'}).format((midnight(day)+43200)*1000))-12;
  const noon=43200+zone*3600+60*(2.675*4-9.87*Math.sin(2*b)+7.53*Math.cos(b)+1.5*Math.sin(b));
  sun={rise:noon-span,set:noon+span,approx:true};solarCache.set(day,sun)
 }
 const {rise,set}=sun,twilight=Math.min(time-rise,set-time);
 const f=clamp((twilight+2550)/5400,0,1),phase=clamp((time-rise)/(set-rise),0,1);
 const light=f*f*(3-2*f),gold=Math.max(0,1-Math.abs(twilight-300)/3350);
 const clouds=(weatherAt(w,day,time)?.cloud??25)/100;
 return {...sun,light,gold:gold*(1-.5*clouds),clouds,phase,part:twilight< -1800?'Noche':twilight<2050?(phase<.5?'Amanecer':'Atardecer'):'Día'}
}
function parseDate(v,late=false){
 const m=/^(\d\d)\/(\d\d)\/(\d{4})(?:[ T](\d\d:\d\d))?/.exec(v);
 if(!m)return NaN;
 const day=m[3]+m[2]+m[1],s=midnight(day);
 return new Date(s*1000).toISOString().slice(0,10).replaceAll('-','')===day?s+(m[4]?clock(m[4]):late?86400:0):NaN
}
export function works(data){
 if(!Array.isArray(data?.elementos))throw Error('No hay capa municipal');
 const list=[];
 for(const raw of data.elementos){
  const [x,z]=project(Number(raw.longitud),Number(raw.latitud));
  const start=parseDate(raw.fie||raw.fechadesde),end=parseDate(raw.ffe||raw.fechahasta,true);
  const name=String(raw.nombre||raw.direccion||'').trim();
  if(!(Math.abs(x)<7400&&Math.abs(z)<5300&&start<end&&name))continue;
  const cycleClosed=/corte (?:del? )?(?:carril bici|bidegorri|vía ciclista)|(?:bidegorri|carril bici) cerrado/i.test(name);
  const closure=cycleClosed||/corte total|corte (?:del |de )?(?:tr[aá]fico|la calle|la c\/)|cerrad[ao] al tr[aá]fico/i.test(name);
  list.push({kind:'works',closure,cycleClosed,x,z,start,end,name,place:raw.direccion||'',id:'ob-'+(raw.uid||x+'-'+start),url:raw.uid?ayto+encodeURIComponent(raw.uid):null,radius:closure?100:65})
 }
 return list
}
// Only dated sessions with an identifiable large venue and an unambiguous time.
export function culture(data,day){
 const raw=Array.isArray(data)?data:data?.items??data?.events??data?.content;
 if(!Array.isArray(raw))throw Error('Sin agenda');
 const out=[];
 for(const e of raw){
  if(e.municipalityEs&&!/vitoria|gasteiz/i.test(e.municipalityEs))continue;
  const place=[e.establishmentEs,e.placeEs,e.venueEs,e.locationEs,e.establishment?.nameEs,e.place?.nameEs].filter(a=>typeof a==='string').join(' ');
  const name=String(e.nameEs||e.nameEu||'').trim().slice(0,125);
  const venue=[[/buesa arena/i,'Fernando Buesa Arena',2726,-1563],[/mendizorro[t]?za|mendizorroza/i,'Mendizorrotza',-1090,1412],[/iradier arena/i,'Iradier Arena',680,950],[/palacio de congresos europa|europa biltzar/i,'Palacio Europa',-435,-262],[/mendizabala/i,'Mendizabala',-885,1603],[/f[eé]lix petite/i,'Teatro Félix Petite',-1747,-1992,true],[/centro c[ií]vico aldabe/i,'Centro Cívico Aldabe',122,-232,true],[/teatro principal|principal antzoki/i,'Teatro Principal',359,645,true],[/centro c[ií]vico salburua/i,'Centro Cívico Salburua',1949,676,true],[/montehermoso/i,'Montehermoso',197,167,true]].find(([re])=>re.test(place));
  const date=String(e.startDate||'').slice(0,10).replaceAll('-',''),end=String(e.endDate||'').slice(0,10).replaceAll('-','');
  const hours=String(e.openingHoursEs||e.openingHoursEu||'').split('(')[0];
  const times=hours.match(/\b(?:[01]?\d|2[0-3])[:.][0-5]\d\b/g);
  const range=times?.length===2&&/\d\s*[-–]\s*\d/.test(hours);
  if(!name||!venue||day!==date||end&&end!==day||(!range&&times?.length!==1))continue;
  const [,where,x,z,small]=venue,at=clock(times[0].padStart(5,'0'));
  if([...programme,...out].some(o=>o.day===day&&o.x===x&&Math.abs(o.time-at)<3600))continue;
  const url=/^https:\/\/([\w-]+\.)*(euskadi\.eus|kulturklik\.euskadi\.eus)\//i.test(e.urlEventEs)?e.urlEventEs:'https://www.kulturklik.euskadi.eus/';
  const tail=range?(clock(times[1].padStart(5,'0'))-at)/60+20:small?110:160;
  const session=event(day,at,name,where,x,z,url,[],small?25:65,tail>0?tail:120);
  if(small){session.radius=100;session.local=true}
  out.push(session)
 }
 return out
}

export function incidents(data,observed){
 if(!Array.isArray(data?.rows)||!Number.isFinite(observed))throw Error('Datos de Trafikoa incompletos');
 const list=[];
 for(const raw of data.rows){
   const [x,z]=project(Number(raw.longitud),Number(raw.latitud));
   const parts=/^(\d{4})-(\d{2})-(\d{2})[ T](\d\d:\d\d)/.exec(raw.fechahora_ini||'');
   const began=parts?midnight(parts[1]+parts[2]+parts[3])+clock(parts[4]):observed;
   const name=[raw.tipo,raw.causa,raw.nombre].filter(Boolean).join(' · ');
   if(!(Math.abs(x)<7400&&Math.abs(z)<5300&&name&&began<=observed))continue;
   const place=[raw.carretera,raw.sentido].filter(Boolean).join(' · ');
   list.push({kind:'incident',recent:!!raw.recent,closure:/corte total|cortada|cerrada|negro/i.test(name+' '+raw.nivel),name,place,x,z,radius:100,id:'tr-'+x+'-'+z+'-'+list.length,url:'https://www.trafikoa.euskadi.eus/',start:observed,end:observed+600})
 }
 return list
}
