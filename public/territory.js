import {project,files,nearest,along,clamp,dateStep} from './network.js';
import {municipal,townOps,areaBoxes,lineName,railCodes,metroCode} from './metropolitan.js';
import {norm} from './regional.js';
export const centres={
 vg:{label:'Vitoria-Gasteiz',alias:'vitoria gasteiz arava alava',lat:42.84664,lon:-2.67347,place:'Plaza de la Virgen Blanca',box:[-2.747,42.809,-2.61,42.889],local:['vg']},
 ar:{label:'Arrasate',alias:'mondragon mondragoe',lat:43.06542,lon:-2.4899,place:'Herriko Plaza',box:[-2.532,43.032,-2.451,43.098],local:['arrasate']},
 bi:{label:'Bilbao',alias:'bilbo bizkaia vizcaya',lat:43.2634,lon:-2.9364,place:'Plaza Moyua',box:areaBoxes.bi,local:['bilbobus','metro_bilbao','euskotren','renfe_bi',...townOps('bi')]},
 ss:{label:'Donostia',alias:'san sebastian donosti gipuzkoa guipuzcoa',lat:43.32151,lon:-1.9851,place:'Boulevard',box:areaBoxes.ss,local:['dbus','euskotren','renfe_ss',...townOps('ss')]}
};
// Additional networks for the departure board. Do not mount them in a 3D city.
export const timetableOps={
 goierrialdea:'Lurraldebus · Goierrialdea',guipuzkoana:'Lurraldebus · Guipuzkoana',
 tbh:'Lurraldebus · TBH',tolosa:'Urbano de Tolosa',tolosaldea:'Lurraldebus · Tolosaldea',
 euskotren_bus:'Lurraldebus · Euskotren Bus'
};
export const opName={...timetableOps,renfe_bi:'Cercanías Bilbao',renfe_ss:'Cercanías Donostia',...Object.fromEntries(Object.entries(municipal).map(([k,v])=>[k,v[1]])),bilbobus:'Bilbobus',metro_bilbao:'Metro Bilbao',dbus:'Dbus',euskotren:'Euskotren',arrasate:'Arrasate Hiribusa',pesa:'Lurraldebus · PESA',la_union:'La Unión',rail:'Renfe',alavabus:'Alavabus',tuvisa:'TUVISA'};
export function town(x,z){
 const lon=x/81740-2.675,lat=42.85-z/111100;
 return Object.keys(centres).find(k=>{const [w,s,e,n]=centres[k].box;return lon>w&&lon<e&&lat>s&&lat<n})
}
export function pin(c,name,lat,lon,sub,alias='',ico){
 const [x,z]=project(lon,lat);
 return {c,name,x,z,sub:sub||centres[c].label,alias,...(ico?{ico}:{})}
}
// Centre of the building in the map, already in projected metres.
const spot=(c,name,x,z,sub,alias,ico)=>({c,name,x,z,sub,alias,ico});
export const townCentre=c=>{const a=centres[c];return pin(c,a.label+' · '+a.place,a.lat,a.lon,'Centro · '+a.label,a.alias)};
export const highlights=[
 pin('ar','Zalduspe · Estación de autobuses',43.063024,-2.481535,'Arrasate · Geltokia','mondragon bus'),
 pin('ar','Mondragon Unibertsitatea · Escuela Politécnica',43.06166,-2.49718,'Arrasate · Campus','universidad mondragon arrasate'),
 pin('bi','Bilbao Abando · Estación de tren',43.2601304,-2.9285592,'Bilbao · Indalecio Prieto','adif renfe tren'),
 pin('ss','Donostia · Estación de tren',43.3176961,-1.9767172,'Donostia · Atotxa','tren renfe adif norte atocha san sebastian'),
 pin('ss','Aeropuerto de San Sebastián',43.35699,-1.79319,'Hondarribia · EAS','avion aeropuerto donostia aireportua'),
 pin('bi','Bilbao Intermodal',43.26135,-2.9505,'Bilbao · Estación de autobuses','termibus san mames'),
 pin('bi','Museo Guggenheim',43.26844,-2.93354,'Bilbao · Abandoibarra','guggenheim museum','museum'),
 pin('bi','San Mamés',43.2642,-2.94939,'Bilbao · Estadio','athletic futbol','stadium'),
 pin('bi','Torre Iberdrola',43.267975,-2.93867,'Bilbao · Abandoibarra','iberdrola dorrea','tower'),
 spot('bi','Teatro Arriaga',-20434,-45489,'Bilbao · Arriaga antzokia','opera','theatre'),
 spot('bi','Azkuna Zentroa',-21425,-45522,'Bilbao · Indautxu','alhondiga alondegia','museum'),
 spot('bi','Palacio Euskalduna',-22009,-46326,'Bilbao · Euskalduna jauregia','congresos musica opera','theatre'),
 spot('bi','Zubizuri',-20670,-46248,'Bilbao · Campo Volantín','puente pasarela calatrava','bridge'),
 spot('bi','Isozaki Atea',-20760,-46196,'Bilbao · Uribitarte','torres gemelas','tower'),
 spot('bi','Basílica de Begoña',-19516,-45411,'Bilbao · Begoñako basilika','santuario amatxu','church'),
 spot('bi','Catedral de Santiago',-20289,-45265,'Bilbao · Santiago katedrala','casco viejo siete calles','church'),
 spot('bi','San Antón',-20205,-45053,'Bilbao · San Anton eliza','ribera','church'),
 spot('bi','Mercado de la Ribera',-20365,-45050,'Bilbao · Erriberako merkatua','casco viejo plaza abastos','palace'),
 spot('bi','Puente Bizkaia',-27970,-52572,'Portugalete – Getxo · Bizkaia zubia','puente colgante vizcaya areeta las arenas','bridge'),
 pin('bi','Casco Viejo · Plaza Nueva',43.2592,-2.9226,'Bilbao · Alde Zaharra','plaza barria'),
 pin('ss','Estación de autobuses de Donostia',43.31624,-1.9774,'Donostia · Autobus geltokia','atocha atotxa san sebastian'),
 pin('ss','La Concha · Paseo',43.31687,-1.9869,'Donostia · Kontxa','san sebastian playa kontxa'),
 pin('ss','Kursaal',43.32433,-1.97894,'Donostia · Zurriola','san sebastian palacio congresos','theatre'),
 spot('ss','Catedral del Buen Pastor',56683,-51848,'Donostia · Artzain Onaren katedrala','san sebastian','church'),
 spot('ss','Ayuntamiento de Donostia',56338,-52388,'Donostiako Udala','san sebastian casino udaletxea alderdi eder','palace'),
 spot('ss','Teatro Victoria Eugenia',56731,-52506,'Donostia · Victoria Eugenia antzokia','san sebastian festival','theatre'),
 spot('ss','Hotel María Cristina',56784,-52416,'Donostia · Maria Cristina hotela','san sebastian','palace'),
 spot('ss','Santa María del Coro',56260,-52657,'Donostia · Parte Vieja','san sebastian basilica alde zaharra','church'),
 spot('ss','San Vicente',56474,-52722,'Donostia · San Bizente eliza','san sebastian parte vieja','church'),
 spot('ss','Castillo de la Mota',56079,-52777,'Donostia · Urgull','san sebastian motako gaztelua','castle'),
 pin('ss','Estadio de Anoeta',43.30139,-1.97355,'Donostia · Anoeta','real sociedad reale arena futbol','stadium'),
 spot('ss','Palacio de Miramar',55310,-51630,'Donostia · Miramar jauregia','san sebastian miraconcha ondarreta','palace'),
 spot('ss','Puente de María Cristina',56937,-51923,'Donostia · Maria Kristina zubia','san sebastian obeliscos urumea','bridge'),
 spot('ss','Puente de la Zurriola',56810,-52608,'Donostia · Zurriolako zubia','san sebastian kursaal urumea gros','bridge'),
 pin('vg','Estación de autobuses de Vitoria',42.85954,-2.68444,'Vitoria-Gasteiz · Euskaltzaindia','intermodal'),
 pin('vg','Estación de tren de Vitoria',42.84158,-2.67265,'Vitoria-Gasteiz · Dato','renfe adif')
];
export const codes={vg:'Vitoria',ar:'Arrasate',ss:'Donostia',bi:'Bilbao'};
export const shortStop=s=>(s.name===s.name.toUpperCase()?s.name.toLocaleLowerCase('es').replace(/(^|[\s/(-])\p{L}/gu,v=>v.toUpperCase()):s.name).replace(/Vitoria-gasteiz/gi,'Vitoria-Gasteiz').replace('Bilbao-Intermod. Abando Indalecio Prieto','Bilbao Abando').replace('San Sebastián-Donostia','Donostia · Atotxa').replace('Bilbao la Concordia','Bilbao La Concordia');
export const transport=(op,k)=>op==='rail'||op==='renfe_bi'||op==='renfe_ss'||op==='funicular_artxanda'||op==='euskotren'&&!/^T(G|R)/.test(k)||op==='metro_bilbao'?'rail':/^T(G|R)/.test(k)?'tram':'bus';
export function readGraph(data){
 if(data.nodes)return data;
 const [nodes,edges,names]=data;
 for(let i=2;i<nodes.length;i++)nodes[i]+=nodes[i-2];
 for(let i=0,u=0;i<edges.length;i+=4){u=edges[i]+=u;edges[i+1]+=u}
 return {nodes,edges,names}
}
const secs=s=>s?s.split(':').reduce((n,x)=>n*60+Number(x),0):NaN;
const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
// Preserve changes of direction while removing redundant samples on straight streets.
function simplify(line,epsilon){
 if(line.length<3)return line;
 const marks=new Set([0,line.length-1]),pairs=[[0,line.length-1]];
 while(pairs.length){
  const [a,b]=pairs.pop(),[x,z]=line[a],dx=line[b][0]-x,dz=line[b][1]-z;
  let far=epsilon**2,best;
  for(let i=a+1;i<b;i++){
   const u=line[i][0]-x,v=line[i][1]-z,t=clamp((u*dx+v*dz)/(dx*dx+dz*dz||1),0,1);
   const d=(u-t*dx)**2+(v-t*dz)**2;
   if(d>far){far=d;best=i}
  }
  if(best){marks.add(best);pairs.push([a,best],[best,b])}
 }
 return [...marks].sort((a,b)=>a-b).map(i=>line[i])
}
export function makePath(points){
 let d=0;
 return points.map(([x,z],i)=>{
  if(i)d+=Math.hypot(x-points[i-1][0],z-points[i-1][1]);
  return [x,z,d]
 })
}
export function cutPath(line,from,to){
 const a=along(line,from),b=along(line,to);
 return [[a.x,a.z],...line.filter(p=>p[2]>from&&p[2]<to).map(p=>p.slice(0,2)),[b.x,b.z]]
}
export const areaOps=['renfe_bi','renfe_ss','bilbobus','dbus','metro_bilbao','euskotren','pesa',...Object.keys(municipal)];
export function compileArea(bytes,op,day,n=15,fullNetwork=false){
 const read=files(bytes,op==='bizkaibus'),dates=Array.from({length:n+1},(_,i)=>dateStep(day,i-1));
 const week=dates.map(d=>weekdays[new Date(Date.UTC(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6))).getUTCDay()]);
 const masks={},routes={},routeNames={},stops={},trips=new Map(),shapes=new Map();
 read('calendar',r=>masks[r.service_id]=dates.map((d,i)=>+(r.start_date<=d&&d<=r.end_date&&r[week[i]]==='1')));
 read('calendar_dates',r=>{
  const i=dates.indexOf(r.date);
  if(i>=0)(masks[r.service_id]??=dates.map(()=>0))[i]=+(r.exception_type==='1')
 });
 read('routes',r=>{
  let code=op==='metro_bilbao'?'Metro':op==='arrasate'?'Hiribusa':r.route_short_name||r.route_id;
  if(op==='euskotren'&&!railCodes.has(code))return;
  code=lineName(op,code);
  routes[r.route_id]=code;
  routeNames[code]=r.route_long_name||code
 });
 read('stops',s=>{
  const [x,z]=project(+s.stop_lon,+s.stop_lat);
  if(Number.isFinite(x+z))stops[s.stop_id]=[Math.round(x),Math.round(z),s.stop_name.trim()]
 });
 read('trips',r=>{
  const mask=masks[r.service_id],k=routes[r.route_id];
  if(!k||!mask?.includes(1))return;
  trips.set(r.trip_id,{mask:mask.join(''),k,route:r.route_id,head:r.trip_headsign||'',sid:r.shape_id,st:[]})
 });
 read('stop_times',r=>{
  const t=trips.get(r.trip_id);
  if(!t||!stops[r.stop_id])return;
  const a=secs(r.arrival_time||r.departure_time),b=secs(r.departure_time||r.arrival_time);
  if(Number.isFinite(a+b))t.st.push([r.stop_id,a,b,+r.stop_sequence,+r.pickup_type===1?1:0,+r.drop_off_type===1?1:0])
 });
 const patterns=[],index=new Map(),times=[],tIndex=new Map(),runs=[],used={},paths=[];
 for(const [id,t] of trips){
  t.st.sort((a,b)=>a[3]-b[3]);
  if(t.st.length<2||t.st.some((s,i)=>s[1]>s[2]||i&&s[1]<t.st[i-1][2]))continue;
  const cities=new Set(t.st.map(s=>town(...stops[s[0]])).filter(Boolean));
  if(!fullNetwork&&(!cities.size||municipal[op]&&!cities.has(municipal[op][0])))continue;
  const start=t.st[0][1],offsets=t.st.flatMap(s=>[s[1]-start,s[2]-start]);
  const tk=offsets.join(',');
  if(!tIndex.has(tk))tIndex.set(tk,times.push(offsets)-1);
  const pts=t.st.map(([sid,,,seq,a,b])=>[sid,seq,a,b]),pk=[t.route,t.sid,t.head,pts.join(';')].join('|');
  if(!index.has(pk)){
   for(const [sid] of pts)used[sid]=stops[sid];
   const p={k:op==='metro_bilbao'?metroCode(pts,used):t.k,r:t.route,d:t.head||used[pts.at(-1)[0]][2],pts};
   if(t.sid&&!shapes.has(t.sid))shapes.set(t.sid,[]);
   p.sid=t.sid;
   index.set(pk,patterns.push(p)-1)
  }
  runs.push([id,t.mask,index.get(pk),start,tIndex.get(tk)])
 }
 read('shapes',s=>{
  const line=shapes.get(s.shape_id);if(!line)return;
  const [x,z]=project(+s.shape_pt_lon,+s.shape_pt_lat);
  if(Number.isFinite(x+z))line.push([Math.round(x),Math.round(z),+s.shape_pt_sequence])
 });
 for(const [id,line] of shapes){
  const shape=simplify(line.sort((a,b)=>a[2]-b[2]),op==='pesa'?14:op==='bizkaibus'?8:op==='euskotren'?5:4);
  shapes.set(id,shape.length>1?paths.push(shape.map(([x,z])=>[x,z]))-1:-1)
 }
 for(const p of patterns){
  const pi=shapes.get(p.sid);delete p.sid;
  if(!(pi>=0))continue;
  const path=makePath(paths[pi]);
  function align(reverse,first=false){
   let prev=reverse?Infinity:0,max=0;
   const pts=reverse?p.pts.slice().reverse():p.pts;
   const distances=pts.map(([id])=>{
    const [x,z]=used[id],q=reverse?nearest(path,x,z,0,prev):nearest(path,x,z,prev,Infinity,first);
    max=Math.max(max,q.off);prev=q.d;return Math.round(q.d)
   });
   if(reverse)distances.reverse();
   if(max<=260&&distances.at(-1)>distances[0]+15)return distances
  }
  // Loop routes can pass the same stop twice. Match in both directions before falling back.
  const distances=align(false)||align(false,true)||align(true);
  if(distances){p.pi=pi;p.at=distances}
 }
 if(!runs.length)throw Error('Sin calendario para '+op);
 return {op,day,dates,routeNames,stops:used,patterns,times,runs,paths}
}
