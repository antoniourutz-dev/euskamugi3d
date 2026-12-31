// Calendars use service dates. Board times use local civil dates, also after 24:00.
import {files,project,dateStep} from './network.js';
import {midnight} from './context.js';
export const providers={la_union:'La Unión',pesa:'Lurraldebus · PESA',alavabus:'Alavabus',rail:'Renfe',station:'Estación de autobuses',night:'Gautxori'};
export const operators={
 la_union:'https://www.autobuseslaunion.com/A3700/',pesa:'https://lurraldebus.eus/',alavabus:'https://alavabus.eus/es',rail:'https://www.adif.es/w/11208-vitoria-gasteiz',
 station:'https://www.vitoria-gasteiz.org/wb021/was/we001Action.do?accion=cuadroMando&accionWe001=ficha&claveArea=1&claveTema=259&idioma=es',
 night:'https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=u_63bbbc03_1648793fbea__7ee0'
};
export const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim();
const alias=s=>norm(s).replace(/\bsan sebastian\b/g,'donostia').replace(/\bmondragon\b/g,'arrasate').replace(/\bbilbo\b/g,'bilbao').replace(/\bguipuzcoa\b/g,'gipuzkoa').replace(/\bvizcaya\b/g,'bizkaia');
const week=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const sec=s=>s&&/^\d{1,2}:\d\d:\d\d$/.test(s)?s.split(':').reduce((n,x)=>60*n+Number(x),0):NaN;
const hubIds={la_union:'18',alavabus:'1',pesa:'10500',rail:'11208'};
const localStop=(op,s)=>op==='rail'?s.stop_id==='11208':op==='la_union'?['18','19','20','21','379'].includes(s.stop_id):/^vitoria[ -]gasteiz\b/i.test(s.stop_name);
export function compileRegion(bytes,op,start,n=15,station='11208'){
 const read=files(bytes),dates=Array.from({length:n+1},(_,i)=>dateStep(start,i-1));
 const weekDays=dates.map(day=>week[new Date(midnight(day)*1000).getUTCDay()]);
 const services=new Map(),routes=new Map(),stops=new Map(),trips=new Map();
 read('calendar',r=>services.set(r.service_id,dates.map((d,i)=>+(r.start_date<=d&&d<=r.end_date&&r[weekDays[i]]==='1'))));
 read('calendar_dates',r=>{
   const i=dates.indexOf(r.date);if(i<0)return;
   if(!services.has(r.service_id))services.set(r.service_id,dates.map(()=>0));
   services.get(r.service_id)[i]=+(r.exception_type==='1')
 });
 read('routes',r=>routes.set(r.route_id,[r.route_short_name,r.route_long_name,r.agency_id]));
 read('stops',s=>{
   const [x,z]=project(+s.stop_lon,+s.stop_lat);
   stops.set(s.stop_id,{id:s.stop_id,name:s.stop_name.trim(),city:op==='rail'?station===s.stop_id:localStop(op,s),hub:(op==='rail'?station:hubIds[op])===s.stop_id,x,z})
 });
 read('trips',r=>{
   const mask=services.get(r.service_id),route=routes.get(r.route_id);
   if(!mask?.includes(1)||!route)return;
   const [num,label,agency]=route;
   trips.set(r.trip_id,{id:r.trip_id,route:r.route_id,code:op==='rail'?[num,r.trip_short_name].filter(Boolean).join(' '):num||r.route_id,
     label,request:op==='alavabus'&&agency==='2',mask:mask.join(''),st:[]})
 });
 read('stop_times',r=>{
   const trip=trips.get(r.trip_id);if(!trip||!stops.has(r.stop_id))return;
   const a=sec(r.arrival_time||r.departure_time),b=sec(r.departure_time||r.arrival_time);
   if(!Number.isFinite(a+b))return;
   trip.st.push([r.stop_id,a,b,+r.stop_sequence,+r.pickup_type||0,+r.drop_off_type||0])
 });
 const kept=[],used=new Map();
 for(const trip of trips.values()){
   if(!trip.st.some(([id])=>stops.get(id).city)||!trip.st.some(([id])=>!stops.get(id).city))continue;
   trip.st.sort((a,b)=>a[3]-b[3]);
   if(trip.st.some((s,i)=>i&&s[1]<trip.st[i-1][2]))continue;
   for(const [id] of trip.st)used.set(id,stops.get(id));
   kept.push(trip)
 }
 if(!kept.length)throw Error('Sin calendario para Vitoria');
 return {op,start,dates,stops:Object.fromEntries(used),trips:kept}
}
function territory(name){
 const n=norm(name);
 if(/\b(bilbao|bilbo|loiu|leioa|ermua|durango|abadi[nñ]o|galdakao|otxandio|ubide|ubidea|barakaldo|gallarta|algorta|getxo|miraballes|orduna|orozko|basauri|amorebieta|erandio|urduliz|santurtzi|portugalete)\b/.test(n))return 'bizkaia';
 if(/\b(donostia|san sebastian|zarautz|eibar|bergara|arrasate|eskoriatza|aretxabaleta|soraluze|irun|tolosa|beasain|zumarraga|ordizia|pasaia|legazpi|andoain|hernani|o[nñ]ati)\b/.test(n))return 'gipuzkoa';
 return ''
}
export function displayName(s){
 if(s.hub)return s.id==='11208'?'Vitoria-Gasteiz · Tren':'Vitoria-Gasteiz · Estación de autobuses';
 let n=s.name.replace(/^VITORIA-GASTEIZ \((.*)\)$/i,'$1').replace(/^BILBO\/BILBAO - INTERMODAL BILBAO$/,'Bilbao Intermodal').replace(/^AEROPUERTO LOIU - .*/,'Aeropuerto de Bilbao · Loiu').replace(/^LEIOA EHU-UPV - .*/,'Leioa · EHU-UPV');
 n=n.replace(/^([A-ZÑÁÉÍÓÚÜ /-]+) (?=\()/,t=>t.toLocaleLowerCase('es').replace(/(^|[\s/.-])(\p{L})/gu,(_,p,c)=>p+c.toUpperCase()));
 if(n.toUpperCase()===n)n=n.toLocaleLowerCase('es').replace(/(^|[\s(/.-])(\p{L})/gu,(_,p,c)=>p+c.toUpperCase()).replace(/\b(Upv|Ehu|Cc)\b/g,s=>s.toUpperCase());
 return n
}
export function cityName(s){
 const name=displayName(s);
 if(s.hub||/^(Bilbao Intermodal|Aeropuerto|Leioa ·)/.test(name))return name;
 return name.split(/ - | \(/)[0].trim()
}
const available=(p,dep,local)=>p[local===dep?'pick':'drop']!==1;
function makeRow(meta,stops,dep,day){
 const local=stops.filter(s=>s.city&&available(s,dep,true));
 const home=local.find(s=>s.hub)||local[dep?0:local.length-1];
 if(!home)return;
 const i=stops.indexOf(home);
 const remote=stops.filter((s,k)=>!s.city&&(dep?k>i:k<i)&&available(s,dep,false));
 if(!remote.length)return;
 const time=dep?home.b:home.a;
 if(time<0||time>=86400)return;
 const away=remote[dep?remote.length-1:0];
 const regions=new Set(remote.map(p=>territory(p.name)).filter(Boolean));
 if(meta.op==='alavabus'||remote.some(p=>/murgia|zuia|agurain|araia|foronda|alegria.dulantzi|legutio|durana|mendibil|arroiabe|ullibarri.gamboa|landa/i.test(p.name)))regions.add('araba');
 if(meta.op==='la_union'&&remote.some(p=>!/^Foronda/i.test(p.name)))regions.add('bizkaia');
 if(meta.op==='pesa')regions.add('gipuzkoa');
 const uid=[meta.op,meta.id,meta.serviceDay||day,dep?'s':'l'].join(':');
 return {...meta,uid,time,day,dep,home,away,remote,stops,regions:[...regions]}
}
// Reuse stop patterns and travel times in the bundled fallback.
export function pack(data){
 const table=new Map(),patterns=[];
 const trips=data.trips.map(({id,mask,st,...meta})=>{
  const base=st[0][1],parts=[meta,st.map(([s,a,b,k,p,d])=>[s,a-base,b-base,k,p,d])],key=JSON.stringify(parts);
  if(!table.has(key)){table.set(key,patterns.length);patterns.push(parts)}
  return [id,mask,base,table.get(key)]
 });
 return {...data,patterns,trips}
}
export function unpack({trips,patterns,...data}){
 return {...data,trips:trips.map(([id,mask,base,i])=>{
  const [meta,st]=patterns[i];
  return {id,mask,...meta,st:st.map(([s,a,b,k,p,d])=>[s,a+base,b+base,k,p,d])}
 })}
}
export function regionRows(data,day,dep){
 const rows=[],index=data.dates.indexOf(day);
 if(index<1)return rows;
 for(const trip of data.trips)for(const shift of [0,-1]){
   if(trip.mask[index+shift]!=='1')continue;
   const {st,mask,...meta}=trip;
   const stops=st.map(([id,a,b,seq,pick,drop])=>({...data.stops[id],a:a+86400*shift,b:b+86400*shift,seq,pick,drop}));
   const row=makeRow({...meta,op:data.op,serviceDay:data.dates[index+shift]},stops,dep,day);
   if(row)rows.push(row)
 }
 if(data.op!=='rail')return rows;
 // Commercial segments of one train often share a departure at Vitoria.
 const kept=[];
 for(const row of rows.sort((a,b)=>b.remote.length-a.remote.length)){
   const same=kept.find(q=>q.code===row.code&&q.time===row.time&&q.remote.some(s=>s.id===row.away.id));
   if(same)(same.variants??=[]).push(row);
   else kept.push(row)
 }
 return kept
}
export function selectRow(row,term='',filter='all'){
 if(filter==='rail'&&row.op!=='rail'||!['all','rail'].includes(filter)&&!row.regions.includes(filter))return null;
 const q=alias(term).replace(/^a ?(37\d\d)$/,'$1');
 // The parenthetical "arrasaterantz" means direction of travel, not the stop.
 const score=p=>{
  const city=alias(cityName(p)),name=alias(p.name.replace(/\([^)]*rantz\)/gi,''));
  if(city===q)return 3;
  if(city.startsWith(q))return 2;
  if((' '+name).includes(' '+q))return 1;
  return 0
 };
 const scores=q&&!/^\d+$/.test(q)?row.remote.map(score):[],max=Math.max(0,...scores);
 const targets=max?row.remote.filter((_,i)=>scores[i]===max):[];
 const codes=[row.code,row.op==='la_union'&&row.code==='3717'?'3716':'',row.op==='rail'?row.code.split(' ').at(-1):''];
 if(q&&!targets.length&&!codes.some(k=>k&&alias(k)===q)&&!alias([providers[row.op],row.request?'comarcal':'',...row.regions].join(' ')).includes(q))return null;
 const focus=targets.length?(targets.includes(row.away)?row.away:targets[row.dep?0:targets.length-1]):row.away;
 return {...row,focus}
}
export function stationCode(s){
 const code=String(s||'').replace(/\s/g,'').replace(/^AR\d*L0*/i,'');
 return /^AR04\d\d$/.test(code)?String(Number(code.slice(-2))):code
}
export function mergeStation(rows,board,day,dep){
 const out=rows.slice();
 for(const r of board||[]){
   if(r.day!==day||!r.name||!Number.isFinite(r.time))continue;
   const code=stationCode(r.code);
   const same=out.filter(x=>x.op!=='rail'&&x.home.hub&&Math.floor(x.time/60)===Math.floor(r.time/60));
   let match=same.filter(x=>x.code===code);
   if(!match.length)match=same.filter(x=>x.op==='la_union'&&r.company==='UN'&&alias(x.away.name).split(' ').some(k=>k.length>3&&alias(r.name).includes(k)));
   if(match.length===1){const x=match[0];
    x.platform=x.stationSeen&&x.platform!==r.platform?null:r.platform;x.stationSeen=true;
    x.notice=r.notice||x.notice;x.panelCode=code;continue}
   if(match.length)continue;
   // This is a station prediction, with no intermediate or remote times.
   const home={id:'coach',city:true,hub:true,name:'Vitoria-Gasteiz',a:r.time,b:r.time};
   const away={id:'other',name:r.name,city:false,pick:0,drop:0};
   const row=makeRow({op:'station',id:[code,r.name,r.time].join('|'),code:code||r.company,company:r.company,platform:r.platform,notice:r.notice},dep?[home,away]:[away,home],dep,day);
   if(row)out.push(row)
 }
 return out
}
export const tripPoint=row=>row.home.hub?{id:row.op==='rail'?'rail':'coach'}:{x:row.home.x,z:row.home.z,name:displayName(row.home)};
export function nextOption(rows,row){
 const target=alias(cityName(row.focus||row.away));
 return rows.filter(x=>!x.cancelled&&x.uid!==row.uid&&x.dep===row.dep&&x.time>row.time&&x.remote.some(p=>alias(cityName(p))===target)).sort((a,b)=>a.time-b.time)[0]
}

