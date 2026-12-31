// Same-origin allowlist for Moveuskadi. No request URLs or credentials are forwarded.
import photos from './camera-list.json' with {type:'json'};
const BASE='https://opendata.euskadi.eus/transport/moveuskadi/';
const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const cityBase='https://www.vitoria-gasteiz.org/';
// Paths are closed over the operator list. A client cannot supply an upstream URL.
const regionalFiles={
 'bilbobus/municipal/positions':'https://www.bilbao.eus/opendata/datos/bilbobus-gtfs-rt',
 'bilbobus/ctb/positions':'https://ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/bilbobus-vehicle-positions.pb',
 'euskotren/positions':BASE+'euskotren/gtfsrt_euskotren_vehicle_positions.pb',
 'tuvisa/municipal/vehicle_positions':cityBase+'we001/http/vgTransit/realTime/vehiclePositions.pb',
 'tuvisa/municipal/trip_updates':cityBase+'we001/http/vgTransit/realTime/tripUpdates.pb',
 'la_union/gtfs':BASE+'la_union/gtfs_la_union.zip',
 'alavabus/gtfs':BASE+'alavabus/gtfs_alavabus.zip',
 'pesa/gtfs':BASE+'lurraldebus/pesa/gtfs_pesa.zip',
 'alavabus/positions':BASE+'alavabus/position.bin',
 'pesa/positions':BASE+'lurraldebus/pesa/gtfsrt_pesa_vehicle_positions.pb',
 'alavabus/trip_updates':BASE+'alavabus/tripUpdate.bin',
 'alavabus/alerts':BASE+'alavabus/alert.bin',
 'pesa/trip_updates':BASE+'lurraldebus/pesa/gtfsrt_pesa_trip_updates.pb',
 'pesa/alerts':BASE+'lurraldebus/pesa/gtfsrt_pesa_alerts.pb'
};
// Only documented Moveuskadi endpoints are passed through to the journey planner.
for(const op of ['dbus','bilbobus','metro_bilbao','arrasate']){
 const dir=BASE+op+'/';
 regionalFiles[op+'/gtfs']=dir+'gtfs_'+op+'.zip';
 regionalFiles[op+'/positions']=dir+'gtfsrt_'+op+(op==='arrasate'?'_vehicle_position.pb':'_vehicle_positions.pb');
 if(['dbus','metro_bilbao'].includes(op))regionalFiles[op+'/trip_updates']=dir+'gtfsrt_'+op+'_trip_updates.pb';
 if(['dbus','arrasate'].includes(op))regionalFiles[op+'/alerts']=dir+'gtfsrt_'+op+'_alerts.pb'
}
for(const op of ['kbus','erandio_busa','lejoan_busa','etxebarribus','bizkaibus','funicular_artxanda','ekialdebus','errenteriako_urbanoa','irunbus','hernaniko_hiribusa','muittu_manttangorri_lasarte','xorrola_oiartzun']){
 const folder=({ekialdebus:'lurraldebus/ekialdebus',errenteriako_urbanoa:'errenteria',xorrola_oiartzun:'oiartzun'})[op]||op;
 const dir=BASE+folder+'/';
 regionalFiles[op+'/gtfs']=dir+'gtfs_'+op+'.zip';
 if(['bizkaibus','ekialdebus'].includes(op))regionalFiles[op+'/trip_updates']=dir+'gtfsrt_'+op+'_trip_updates.pb';
 if(['kbus','erandio_busa','lejoan_busa','etxebarribus','ekialdebus','hernaniko_hiribusa'].includes(op)){
  regionalFiles[op+'/positions']=dir+'gtfsrt_'+op+'_vehicle_positions.pb';
  if(op!=='erandio_busa')regionalFiles[op+'/alerts']=dir+'gtfsrt_'+op+'_alerts.pb'
 }
}
for(const op of ['goierrialdea','guipuzkoana','tbh','tolosa','tolosaldea','euskotren_bus']){
 const dir=BASE+'lurraldebus/'+op+'/';
 regionalFiles[op+'/gtfs']=dir+'gtfs_'+op+'.zip';
 if(op!=='tolosa')regionalFiles[op+'/trip_updates']=dir+'gtfsrt_'+op+'_trip_updates.pb';
 regionalFiles[op+'/alerts']=dir+'gtfsrt_'+op+'_alerts.pb'
}
const publicFeeds={
 '/api/cercanias/positions':['https://gtfsrt.renfe.com/vehicle_positions.json',9],
 '/api/cercanias/live':['https://gtfsrt.renfe.com/trip_updates.json',10],
 '/api/rail/positions':['https://gtfsrt.renfe.com/vehicle_positions_LD.json',7],
 '/api/rail/live':['https://gtfsrt.renfe.com/trip_updates_LD.json',10],
 '/api/weather':['https://api.open-meteo.com/v1/forecast?latitude=42.85&longitude=-2.675&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,cloud_cover&daily=sunrise,sunset&timezone=Europe%2FMadrid&forecast_days=8',600],
 '/api/works':[cityBase+'j16-02w/capaAction.do?accion=CARGAR_ELEMENTOS_CAPA&app=J16&c=704&charset=UTF-8&idioma=ES',300],
 '/api/bikes':['https://gbfs.partners.fifteen.eu/gbfs/2.2/vitoria/en/station_status.json',45],
 '/api/parking':[cityBase+'techapps/api/parking',50],
 '/api/traffic':[cityBase+'c11-01w/traffic?action=data&format=GEOJSON',240],
 '/api/cameras':[cityBase+'c11-01w/cameras?action=list&format=GEOJSON',60]
};
async function cityData(spec,photo=false){
 const [href,ttl]=spec;
 try{
  const response=await fetch(href,{signal:AbortSignal.timeout(10500),cf:{cacheTtl:photo?0:ttl,cacheEverything:!photo}});
  if(!response.ok||Number(response.headers.get('content-length'))>3500000)throw Error();
  const mime=response.headers.get('content-type')||'';
  if(photo&&!/^image\/(jpeg|png|webp)/i.test(mime))throw Error();
  const h={...headers,'Content-Type':photo?mime:'application/json','Cache-Control':photo?'no-store':'private, max-age='+ttl};
  if(response.headers.has('last-modified'))h['Last-Modified']=response.headers.get('last-modified');
  if(photo)return new Response(response.body,{headers:h});
  const payload=await response.json();
  if(!payload||payload.error)throw Error();
  return Response.json(payload,{headers:h});
 }catch{return new Response('Datos no disponibles',{status:503,headers:{'Cache-Control':'no-store'}})}
}
async function trafficNow(c='vg'){
 try{
  const r=await fetch('https://apps.trafikoa.euskadi.eus/servicios/IncidenciasTDT/IncidenciasTrafikoTDTGeo',{signal:AbortSignal.timeout(10500),cf:{cacheTtl:90,cacheEverything:true}});
  if(!r.ok||Number(r.headers.get('content-length'))>2000000)throw Error();
  const stamp=Date.parse(r.headers.get('date'))||Date.now();
  if(Math.abs(Date.now()-stamp)>600000)throw Error();
  const bytes=await r.arrayBuffer();
  let xml=new TextDecoder().decode(bytes);
  if(xml.includes('\ufffd')&&/encoding=["'](?:ISO-8859-1|windows-1252)/i.test(xml.slice(0,200)))xml=new TextDecoder('windows-1252').decode(bytes);
  if(!/<raiz\b|<incidenciaGeolocalizada\b/i.test(xml))throw Error();
  const rows=[];
  for(const [,body] of xml.matchAll(/<incidencia(?:Geolocalizada)?\b[^>]*>([\s\S]*?)<\/incidencia(?:Geolocalizada)?>/gi)){
    const row={};
    for(const [,key,value] of body.matchAll(/<(tipo|causa|carretera|poblacion|pk_inicial|nombre|sentido|nivel|fechahora_ini|longitud|latitud)>([\s\S]*?)<\/\1>/gi))
      row[key.toLowerCase()]=value.replace(/^<!\[CDATA\[|\]\]>$/g,'').trim().replaceAll('&amp;','&').slice(0,260);
    if(metroArea(c,+row.longitud,+row.latitud))rows.push(row)
  }
  return Response.json({stamp:stamp/1000,rows},{headers:{...headers,'Cache-Control':'private, max-age=60'}})
 }catch{return new Response('Trafikoa no disponible',{status:503,headers:{'Cache-Control':'no-store'}})}
}
// Give the primary feed a head start but never block the whole panel on it.
async function resilient(main,backup){
 const good=r=>{if(!r.ok)throw Error('Feed unavailable');return r};
 const first=main().then(good);
 try{
  return await Promise.any([first,(async()=>{
   const r=await Promise.race([first.catch(()=>null),new Promise(resolve=>setTimeout(()=>resolve(null),2400))]);
   return r||good(await backup())
  })()])
 }catch{return new Response('Datos no disponibles',{status:503,headers:{'Cache-Control':'no-store'}})}
}
async function cityForecast(id='01059'){
 const r=await fetch('https://www.aemet.es/xml/municipios_h/localidad_h_'+id+'.xml',{signal:AbortSignal.timeout(10500),cf:{cacheTtl:600,cacheEverything:true}});
 if(!r.ok)throw Error();
 const xml=await r.text();
 const daily={time:[],sunrise:[],sunset:[]},hourly={time:[],temperature_2m:[],precipitation:[],weather_code:[],wind_speed_10m:[],wind_gusts_10m:[],cloud_cover:[]};
 for(const [,date,rise,set,body] of xml.matchAll(/<dia fecha="([\d-]+)" orto="([\d:]+)" ocaso="([\d:]+)">([\s\S]*?)<\/dia>/g)){
  daily.time.push(date);daily.sunrise.push(date+'T'+rise);daily.sunset.push(date+'T'+set);
  const fields={};
  for(const [,key,hour,content] of body.matchAll(/<(temperatura|precipitacion|viento|racha_max|estado_cielo) periodo="(\d\d)"[^>]*>([\s\S]*?)<\/\1>/g)){
   const raw=key==='viento'?/<velocidad>(\d+)<\/velocidad>/.exec(content)?.[1]:content;
   const val=parseFloat(raw);
   (fields[hour]??={})[key]=Number.isFinite(val)?val:null
  }
  for(const h of Object.keys(fields).sort()){
   const p=fields[h],c=p.estado_cielo;
   if(p.temperatura==null)continue;
   const code=c===11?0:c===12?1:[13,14,17].includes(c)?2:[15,16].includes(c)?3:c===81||c===82?45:c>=51&&c<=64?95:c>=71&&c<=76?71:c>=23&&c<=46?61:null;
   hourly.time.push(date+'T'+h+':00');hourly.temperature_2m.push(p.temperatura);
   hourly.precipitation.push(p.precipitacion??null);hourly.wind_speed_10m.push(p.viento??null);
   hourly.wind_gusts_10m.push(p.racha_max??null);hourly.weather_code.push(code);
   hourly.cloud_cover.push(code==null?null:code===0?0:code===1?20:code===2?55:95)
  }
 }
 if(!hourly.time.length)throw Error();
 return Response.json({source:'AEMET',daily,hourly},{headers:{...headers,'Cache-Control':'private, max-age=600'}})
}
async function recentTraffic(c='vg'){
 const civil=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(Date.now());
 const [y,m,d]=civil.substring(0,10).split('-'),now=Date.parse(civil.replace(' ','T')+'Z');
 const url='https://api.euskadi.eus/traffic/v1.0/incidences/byDate/'+y+'/'+(+m)+'/'+(+d);
 const reply=await cityData([url,90]);
 if(!reply.ok)throw Error();
 const data=await reply.json();
 if(!Array.isArray(data.incidences))throw Error();
 const rows=[];
 for(const a of data.incidences){
  const age=now-Date.parse(a.startDate+'Z');
  if(!(age>=0&&age<2700000)||a.endDate&&Date.parse(a.endDate+'Z')<=now)continue;
  if(!metroArea(c,+a.longitude,+a.latitude))continue;
  rows.push({tipo:a.incidenceType,causa:a.cause,nivel:a.incidenceLevel,fechahora_ini:a.startDate,carretera:a.road,sentido:a.direction,latitud:a.latitude,longitud:a.longitude,recent:true})
 }
 return Response.json({stamp:Date.now()/1000,rows,partial:true},{headers:{...headers,'Cache-Control':'private, max-age=60'}})
}
// SIRI VM carries an explicit local time for the measurement (not just delivery).
async function vehicleMonitoring(op){
 const file={alavabus:'alavabus/VM.xml',pesa:'lurraldebus/pesa/siri_pesa_vehicle_monitoring.xml',bilbobus:'bilbobus/siri_bilbobus_vehicle_monitoring.xml'}[op];
 try{
  const r=await fetch(BASE+file,{signal:AbortSignal.timeout(10500),cf:{cacheTtl:20,cacheEverything:true}});
  if(!r.ok||Number(r.headers.get('content-length'))>2000000)throw Error();
  const xml=(await r.text()).replace(/<(\/?)[\w.-]+:/g,'<$1');
  if(!xml.includes('VehicleMonitoringDelivery')||xml.length>2000000)throw Error();
  const rows=[];
  for(const [,body] of xml.matchAll(/<VehicleActivity\b[^>]*>([\s\S]*?)<\/VehicleActivity>/g)){
   const pick=k=>body.match(new RegExp('<'+k+'(?: [^>]*)?>([^<]*)</'+k+'>'))?.[1]?.trim();
   const id=pick('DatedVehicleJourneyRef')||pick('VehicleJourneyRef'),at=pick('LocationRecordedAtTime')||pick('RecordedAtTime');
   if(id&&at)rows.push({id,at,day:pick('DataFrameRef'),route:pick('LineRef')?.replace(/^Line:/,''),lat:Number(pick('Latitude')),lon:Number(pick('Longitude')),delay:pick('PredictionInaccurate')==='false'?pick('Delay'):null})
  }
  return Response.json(rows,{headers:{...headers,'Cache-Control':'no-store'}})
 }catch{return new Response('Sin posiciones SIRI',{status:503,headers:{'Cache-Control':'no-store'}})}
}
async function api(url){
 const metro=/^\/api\/metro\/(bi|ss)\/(bike|parking|incident|weather|camera\/(?:gv|df|ay)-\d+)$/.exec(url.pathname);
 if(metro)return metroResponse(metro[1],metro[2]);
 const vm=/^\/api\/(alavabus|pesa|bilbobus)\/siri$/.exec(url.pathname);
 if(vm)return vehicleMonitoring(vm[1]);
 if(url.pathname==='/api/weather')return resilient(()=>cityData(publicFeeds['/api/weather']),cityForecast);
 if(url.pathname==='/api/incidents')return resilient(trafficNow,recentTraffic);
 const events=/^\/api\/events\/(\d{4})(\d{2})(\d{2})$/.exec(url.pathname);
 if(events){
   const [,y,m,d]=events,stamp=Date.UTC(+y,+m-1,+d);
   if(Math.abs(stamp-Date.now())>9*86400000||new Date(stamp).toISOString().slice(0,10)!==y+'-'+m+'-'+d)return new Response('Fecha fuera de rango',{status:400});
   const root='https://api.euskadi.eus/culture/events/v1.0/events/byDate/'+y+'/'+(+m)+'/'+(+d)+'/byMunicipality/1/46';
   const first=await cityData([root+'?_elements=100',1800]);
   if(!first.ok)return first;
   const page=await first.json();
   if(Array.isArray(page.items)&&page.totalPages>1){
    const pages=Math.min(5,page.totalPages);
    const rest=await Promise.allSettled(Array.from({length:pages-1},async (_,i)=>(await cityData([root+'?_elements=100&_page='+(i+2),1800])).json()));
    for(const r of rest)if(Array.isArray(r.value?.items))page.items.push(...r.value.items)
   }
   return Response.json(page,{headers:{...headers,'Cache-Control':'private, max-age=1800'}})
 }
 if(url.pathname==='/api/rail'||url.pathname==='/api/cercanias/gtfs'){
  try{
   const commuter=url.pathname==='/api/cercanias/gtfs';
   const r=await fetch(commuter?'https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip':'https://ssl.renfe.com/gtransit/Fichero_AV_LD/google_transit.zip',{signal:AbortSignal.timeout(14000),cf:{cacheTtl:3600,cacheEverything:true}});
   if(!r.ok||Number(r.headers.get('content-length'))>(commuter?28311552:8000000))throw Error();
   return new Response(r.body,{headers:{...headers,'Content-Type':'application/zip','Cache-Control':'private, max-age=1200'}})
  }catch{return new Response('Renfe no disponible',{status:503})}
 }
 const bus=/^\/api\/interurban\/(salidas|llegadas)$/.exec(url.pathname);
 if(bus){
   try{
    const r=await cityData([cityBase+'ws-bus/info-data/get-'+bus[1]+'?count=100',25]);
    const obj=await r.json();
    if(obj.result!=='OK'||!Array.isArray(obj.rows))throw Error();
    const rows=obj.rows.filter(p=>!p.borrado&&!p.mute&&!p.finalizado&&p.parada&&/^\d\d:\d\d$/.test(p.hora)).map(p=>({
      name:p.parada,code:String(p.codigo_linea||'').trim(),company:p.siglas_operador,platform:p.anden||null,notice:typeof p.notificacion==='string'?p.notificacion:'',day:p.fecha_expedicion.replaceAll('-',''),time:3600*Number(p.hora.slice(0,2))+60*Number(p.hora.slice(3)),
      info:[p.siglas_operador,p.anden?'Andén '+p.anden:'Andén pendiente',typeof p.notificacion==='string'?p.notificacion:''].filter(Boolean).join(' · ')
    }));
    return Response.json(rows,{headers:{...headers,'Cache-Control':'private, max-age=20'}})
   }catch{return new Response('Estación no disponible',{status:503})}
 }
 if(Object.hasOwn(publicFeeds,url.pathname))return cityData(publicFeeds[url.pathname]);
 const photo=/^\/api\/camera\/(CM\d{2}(?:_ROI_[1-4])?)$/.exec(url.pathname);
 if(photo)return cityData([cityBase+'c11-01w/cameras?action=get&id='+photo[1],0],true);
 const key=url.pathname.slice(5);
 const alternate=Object.hasOwn(regionalFiles,key)?regionalFiles[key]:null;
 const match=/^\/api\/(tuvisa|euskotren)\/(trip_updates|vehicle_positions|alerts|gtfs)$/.exec(url.pathname);
 if(!match&&!alternate)return new Response('No disponible',{status:404});
 const [,op,type]=match||['','',key.split('/').at(-1)];
 const zip=type==='gtfs',name=zip?'gtfs_'+op+'.zip':'gtfsrt_'+op+'_'+type+'.pb';
 try{
   const r=await fetch(alternate||BASE+op+'/'+name,{redirect:'follow',signal:AbortSignal.timeout(zip?24000:17000),cf:{cacheTtl:zip?1800:10,cacheEverything:true}});
   if(!r.ok||Number(r.headers.get('content-length'))>(key==='bizkaibus/gtfs'?28311552:zip?12582912:5242880))throw Error();
   return new Response(zip?r.body:await r.arrayBuffer(),{headers:{...headers,'Content-Type':zip?'application/zip':'application/octet-stream','Cache-Control':zip?'private, max-age=1200':'no-store'}});
 }catch{return new Response('Moveuskadi no disponible',{status:503,headers:{'Cache-Control':'no-store'}})}
}
export default {async fetch(request){
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405});
 const url=new URL(request.url);
 if(url.pathname.startsWith('/api/'))return api(url);
 const path=url.pathname==='/'?'/index.html':url.pathname;
 if(!Object.hasOwn(assets,path))return new Response('No encontrado',{status:404});
 const [mime,body]=assets[path];
 const bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0));
 const decoded=new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
 return new Response(request.method==='HEAD'?null:decoded,{headers:{...headers,'Content-Type':mime,'Cache-Control':path.startsWith('/lib/')?'private, max-age=604800':'no-cache'}});
}};

// Metro resources. Callers never choose the host or path of a remote image.
function metroArea(c,x,y){
 if(c==='vg')return Math.abs(y-42.85)<.05&&Math.abs(x+2.675)<.095;
 const [w,s,e,n]=c==='bi'?[-3.076,43.205,-2.842,43.432]:[-2.056,43.234,-1.760,43.394];
 return x>=w&&x<=e&&y>=s&&y<=n
}
const metroBike={
 bi:'https://bilbao.publicbikesystem.net/customer/gbfs/v3.0/station_status',
 ss:'https://sansebastian.publicbikesystem.net/customer/gbfs/v3.0/station_status',
 bw:'https://gbfs.nextbike.net/maps/gbfs/v2/nextbike_bw/es/station_status.json'
};
const meterHeaders={...headers,'Cache-Control':'no-store'};
const emptyMetro=()=>new Response('Datos no disponibles',{status:503,headers:meterHeaders});
const metroInt=v=>v!=null&&/^\d{1,5}$/.test(String(v).trim())?Number(v):null;
const madridDay=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
const cleanMetro=v=>String(v||'').replace(/&#(\d+);/g,(_,n)=>String.fromCharCode(+n)).replace(/&amp;/g,'&').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,600);
async function metroJSON(url,latin=false){
 const r=await fetch(url,{signal:AbortSignal.timeout(10500),cf:{cacheTtl:0,cacheEverything:false}});
 if(!r.ok||+r.headers.get('content-length')>4000000)throw Error();
 const bytes=await r.arrayBuffer();
 if(bytes.byteLength>4000000)throw Error();
 let text=new TextDecoder().decode(bytes);
 if(latin&&text.includes('\ufffd'))text=new TextDecoder('windows-1252').decode(bytes);
 const data=JSON.parse(text.replace(/^\uFEFF/,''));
 if(data?.error||!data)throw Error();
 return data
}
async function metroBikes(src){
 const data=await metroJSON(metroBike[src]);
 const epoch=v=>typeof v==='number'?v:Date.parse(v)/1000;
 if(!data.data.stations.length)throw Error();
 return data.data.stations.map(a=>({
  id:src+'-'+a.station_id,at:epoch(a.last_reported??data.last_updated),
  bikes:metroInt(a.num_vehicles_available??a.num_bikes_available),docks:metroInt(a.num_docks_available),
  take:!!a.is_installed&&!!a.is_renting,give:!!a.is_installed&&!!a.is_returning
 }))
}
async function metroParking(c){
 if(c==='bi'){
  const items=await metroJSON('https://www.geobilbao.eus/geobilbao/api/entities/GEOBILBAO_AparcamientosRotacion/elements/');
  if(!items.length)throw Error();
  return items.filter(a=>['ROT','MIX'].includes(a.Tipo)).map(a=>({
   id:'pk-'+a.Id,name:a.Nombre,free:metroInt(a.PlazasLibres),capacity:metroInt(a.CapacidadTotal),at:Date.now()/1000,queried:true
  }))
 }
 const {features}=await metroJSON('https://www.donostia.eus/geozerbitzuak/rest/services/ext/TRANSPORTE/MapServer/43/query?where=1%3D1&outFields=*&outSR=4326&f=json');
 if(!features.length)throw Error();
 return features.map(({attributes:a})=>({
  id:'pk-'+a.OBJECTID,name:a.NOMBRECAS,free:metroInt(a.PLAZASLIB),capacity:metroInt(a.PLAZASTOT),wall:a.LAST_MODIFIED
 }))
}
async function metroStreet(c){
 const now=madridDay(Date.now()),rows=[];
 function add(key,name,detail,x,y,start,end,category){
  if(!metroArea(c,+x,+y)||start&&start>now||end&&end<now)return;
  rows.push({id:'ct-'+key,src:'ct',kind:'incident',name:cleanMetro(name),detail:cleanMetro(detail),lat:+y,lon:+x,start,end,category:cleanMetro(category)})
 }
 if(c==='bi'){
  const data=await metroJSON('https://www.bilbao.eus/aytoonline/srvDatasetObra?formato=geojson',true);
  for(const {properties:a,geometry:g} of data.features){
   if(+a.cancelado||String(a.activo)==='false'||g?.type!=='Point')continue;
   const desc=cleanMetro(a.descripcion);
   add(a.id,desc||a.subtipo||a.tipo,[a.subtipo,a.ImportanciaActuacion&&'Importancia '+a.ImportanciaActuacion.toLowerCase(),a.restriccionhoraria==='1'?'Sujeta a horario':''].filter(Boolean).join(' · '),...g.coordinates.slice(0,2),a.fechainicio?.slice(0,10),a.fechacierre?.slice(0,10),a.tipo||'Obra')
  }
 }else{
  const data=await metroJSON('https://www.donostia.eus/BEP-ProxyREST-1.0-SNAPSHOT/api/public/zig/dameCortesTraficoHoy.form');
  for(const a of data)for(const p of a.puntos||[]){
   const pt=p.path?.[0];
   if(!pt||+p.estado!==1)continue;
   add(a.id+'-'+p.id,p.titulo||a.acto,[a.acto,p.desc].filter(Boolean).join(' · '),pt.Lng,pt.Lat,p.fInicio&&madridDay(+p.fInicio),p.fFin&&madridDay(+p.fFin),'Afección')
  }
 }
 return rows
}
async function metroRoad(c){
 const r=await resilient(()=>trafficNow(c),()=>recentTraffic(c));
 if(!r.ok)throw Error();
 const {rows,stamp,partial}=await r.json();
 return rows.map(a=>({
  id:'tr-'+[a.carretera,a.longitud,a.latitud,a.fechahora_ini,a.tipo].join('-'),kind:'incident',src:'tr',category:a.tipo||'Tráfico',
  name:[a.carretera,a.poblacion||a.nombre,a.causa||a.tipo].filter(Boolean).join(' · '),
  detail:[a.pk_inicial&&'Km '+a.pk_inicial,a.sentido&&'Sentido '+a.sentido,a.nivel&&'Nivel '+a.nivel,a.fechahora_ini&&'Inicio '+a.fechahora_ini].filter(Boolean).join(' · '),
  lat:+a.latitud,lon:+a.longitud,at:stamp,partial
 }))
}
async function metroPhoto(c,id){
 if(photos[id]!==c)return new Response(null,{status:404});
 const [provider,ref]=id.split('-');
 const url={ay:'https://www.geobilbao.eus/geobilbao/api/cameraImage/GEOBILBAO_CamarasMunicipales/'+ref,
  df:'https://www.bizkaimove.eus/camaras/cam'+ref+'.jpg',
  gv:'https://apps.trafikoa.euskadi.eus/static/files/tr/camaras/'+ref+'.jpg'}[provider];
 const r=await cityData([url,0],true);
 if(!r.ok)return emptyMetro();
 const bytes=await r.arrayBuffer(),a=new Uint8Array(bytes);
 // GeoBilbao returns a logo as a 320x240 JPEG when some cameras are offline.
 if(bytes.byteLength>3500000||bytes.byteLength<1600||a[0]!==255||a[1]!==216||
   provider==='ay'&&bytes.byteLength===11015)return emptyMetro();
 return new Response(bytes,{headers:r.headers})
}
const metroCache=new Map();
async function metroResponse(c,type){
 try{
  if(type.startsWith('camera/'))return await metroPhoto(c,type.slice(7));
  if(type==='weather'){
   const [base,ttl]=publicFeeds['/api/weather'];
   const url=base.replace('42.85&longitude=-2.675',c==='bi'?'43.2634&longitude=-2.9364':'43.32151&longitude=-1.9851');
   return await resilient(()=>cityData([url,ttl]),()=>cityForecast(c==='bi'?'48020':'20069'))
  }
  const key=c+type,old=metroCache.get(key),stamp=Date.now()/1000;
  if(old&&old.expire>stamp)return Response.json(old.data,{headers:meterHeaders});
  const requests=type==='parking'?{pk:metroParking(c)}:type==='incident'?{ct:metroStreet(c),tr:metroRoad(c)}:
   c==='bi'?{bi:metroBikes(c),bw:metroBikes('bw')}:{ss:metroBikes(c)};
  const result=await Promise.allSettled(Object.values(requests));
  const missing=Object.keys(requests).filter((k,i)=>result[i].status==='rejected');
  if(missing.length===result.length)throw Error();
  const rows=result.flatMap(r=>r.value||[]),data={stamp,missing,rows,partial:rows.some(a=>a.partial)};
  metroCache.set(key,{data,expire:stamp+(type==='incident'?65:25)});
  return Response.json(data,{headers:meterHeaders})
 }catch{return emptyMetro()}
}
