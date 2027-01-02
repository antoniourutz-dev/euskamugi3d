// Same-origin allowlist for Moveuskadi. No request URLs or credentials are forwarded.
import photos from './camera-list.json' with {type:'json'};
import {parseAemetAtomLinks,parseAemetCap,parseEuskalmetAlerts,dedupeWeatherAlerts} from './public/weather-alerts.js';
const BASE='https://opendata.euskadi.eus/transport/moveuskadi/';
const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const noStore={...headers,'Cache-Control':'no-store'};
const cdnCache=(sMax,swr=Math.min(Math.max(sMax,15),3600),browser=Math.min(sMax,60))=>
 `public, max-age=${browser}, s-maxage=${sMax}, stale-while-revalidate=${swr}`;
const cityBase='https://www.vitoria-gasteiz.org/';
// Paths are closed over the operator list. A client cannot supply an upstream URL.
const regionalFiles={
 'bilbobus/municipal/positions':'https://www.bilbao.eus/opendata/datos/bilbobus-gtfs-rt',
 'bilbobus/ctb/positions':'https://ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/bilbobus-vehicle-positions.pb',
 'bizkaibus/positions':'https://baliabideak.bizkaia.eus/Bizkaibus/GTFSRealTime/FeedVehiculos.pb',
 'bizkaibus/ctb/trip_updates':'https://baliabideak.bizkaia.eus/Bizkaibus/GTFSRealTime/FeedTripUpdates.pb',
 'bizkaibus/alerts':'https://baliabideak.bizkaia.eus/Bizkaibus/GTFSRealTime/FeedAlerts.pb',
 'metro_bilbao/ctb/positions':'https://ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/metro-bilbao-vehicle-positions.pb',
 'metro_bilbao/ctb/trip_updates':'https://ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/metro-bilbao-trip-updates.pb',
 'metro_bilbao/alerts':'https://ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/metro-bilbao-service-alerts.pb',
 'la_union/positions':'https://ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/la-union-vehicle-positions.pb',
 'la_union/alerts':'https://ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/la-union-service-alerts.pb',
 'kbus/trip_updates':'https://data.ctb.eus/saeopendata/kbus/FeedTripUpdates.pb',
 'lejoan_busa/trip_updates':'https://data.ctb.eus/saeopendata/lejoanbusa/FeedTripUpdates.pb',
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
  const live=ttl<=15;
  const h={...headers,'Content-Type':photo?mime:'application/json','Cache-Control':photo?'no-store':cdnCache(ttl,live?15:Math.min(ttl*2,1800),live?0:Math.min(ttl,300))};
  if(response.headers.has('last-modified'))h['Last-Modified']=response.headers.get('last-modified');
  if(photo)return new Response(response.body,{headers:h});
  const payload=await response.json();
  if(!payload||payload.error)throw Error();
  return Response.json(payload,{headers:h});
 }catch{return new Response('Datos no disponibles',{status:503,headers:noStore})}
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
  return Response.json({stamp:stamp/1000,rows},{headers:{...headers,'Cache-Control':cdnCache(60,120,30)}})
 }catch{return new Response('Trafikoa no disponible',{status:503,headers:noStore})}
}
// Give the primary feed a head start but never block the whole panel on it.
async function resilient(main,backup){
 const good=r=>{if(!r.ok)throw Error('Feed unavailable');return r};
 const first=main().then(good);
 let timer;
 try{
  return await Promise.any([first,(async()=>{
   const r=await Promise.race([first.catch(()=>null),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),2400)})]);
   return r||good(await backup())
  })()])
 }catch{return new Response('Datos no disponibles',{status:503,headers:noStore})}
 finally{clearTimeout(timer)}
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
 return Response.json({source:'AEMET',daily,hourly},{headers:{...headers,'Cache-Control':cdnCache(600,1800,300)}})
}
const wxAlertCache={data:null,expire:0};
async function decodeXmlText(r){
 const bytes=await r.arrayBuffer();
 if(bytes.byteLength>1500000)throw Error();
 let text=new TextDecoder().decode(bytes);
 if(text.includes('\ufffd')&&/encoding=["'](?:ISO-8859-15?|windows-1252)/i.test(text.slice(0,200)))
  text=new TextDecoder('windows-1252').decode(bytes);
 return text
}
async function aemetAlerts(){
 const feeds=['https://www.aemet.es/documentos_d/eltiempo/prediccion/avisos/rss/CAP_AFAC75_ATOM.xml','https://www.aemet.es/documentos_d/eltiempo/prediccion/avisos/rss/CAP_AFAC75_RSS.xml'];
 let indexXml='';
 for(const href of feeds){
  try{
   const r=await fetch(href,{signal:AbortSignal.timeout(9500),cf:{cacheTtl:300,cacheEverything:true}});
   if(!r.ok)continue;
   const text=await decodeXmlText(r);
   if(/<(?:[\w.-]+:)?(?:feed|rss)\b/i.test(text)){indexXml=text;break}
  }catch{}
 }
 if(!indexXml)throw Error('AEMET CAP no disponible');
 const links=parseAemetAtomLinks(indexXml,16);
 if(!links.length)return {stamp:Date.now()/1000,source:'AEMET',alerts:[]};
 const results=await Promise.allSettled(links.map(async href=>{
  const r=await fetch(href,{signal:AbortSignal.timeout(8000),cf:{cacheTtl:300,cacheEverything:true}});
  if(!r.ok)throw Error();
  return parseAemetCap(await decodeXmlText(r))
 }));
 const ok=results.filter(r=>r.status==='fulfilled');
 if(!ok.length)throw Error('Sin lecturas CAP válidas');
 return {stamp:Date.now()/1000,source:'AEMET',alerts:dedupeWeatherAlerts(ok.flatMap(r=>r.value))}
}
function normalizePem(raw){
 const s=String(raw||'').trim().replace(/^["']|["']$/g,'').replace(/\\r\\n|\\n/g,'\n').replace(/\r\n/g,'\n').trim();
 if(!s)return '';
 const m=/^(-----BEGIN [^-]+-----)([\s\S]+?)(-----END [^-]+-----)$/.exec(s);
 if(m){
  const body=(m[2].replace(/\s+/g,'').match(/.{1,64}/g)||[]).join('\n');
  return `${m[1]}\n${body}\n${m[3]}\n`
 }
 const body=(s.replace(/\s+/g,'').match(/.{1,64}/g)||[]).join('\n');
 return `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\n`
}
const EUSKALMET_ALERT_ZONES=['BIZKAIA_COAST','BIZKAIA_INTERIOR','GIPUZKOA_COAST','GIPUZKOA_INTERIOR','TRANSITION','CORE'];
async function readEuskalmetJson(r){
 const bytes=new Uint8Array(await r.arrayBuffer());
 let rawText;
 try{rawText=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{rawText=new TextDecoder('iso-8859-1').decode(bytes)}
 return JSON.parse(rawText)
}
async function euskalmetAuth(){
 const env=typeof process!=='undefined'?process.env:null;
 const pem=normalizePem(env?.EUSKALMET_PRIVATE_KEY);
 const email=String(env?.EUSKALMET_EMAIL||'').trim(),loginId=String(env?.EUSKALMET_LOGIN_ID||'').trim();
 if(!pem||(!email&&!loginId))return null;
 const {createSign}=await import('node:crypto');
 const b64=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
 const iat=Math.floor(Date.now()/1000);
 const head=b64({alg:'RS256',typ:'JWT'});
 const claims={aud:'met01.apikey',iss:String(env?.EUSKALMET_ISS||'euskamugi3d').trim()||'euskamugi3d',iat,exp:iat+300,version:'1.0.0'};
 if(email)claims.email=email;else claims.loginId=loginId;
 const body=b64(claims);
 const sig=createSign('RSA-SHA256').update(head+'.'+body).sign(pem,'base64url');
 return {Authorization:'Bearer '+head+'.'+body+'.'+sig,Accept:'application/json'}
}
async function euskalmetAlerts(){
 const authHeaders=await euskalmetAuth();
 if(!authHeaders)return null;
 const nowMs=Date.now();
 const today=madridDay(nowMs),tomorrow=madridDay(nowMs+86400000),yesterday=madridDay(nowMs-86400000);
 const fetchZoneDay=async(atDay,forDay)=>{
  const [y,m,d]=atDay.split('-'),forYmd=forDay.replaceAll('-','');
  const results=await Promise.allSettled(EUSKALMET_ALERT_ZONES.map(async zone=>{
   const r=await fetch(`https://api.euskadi.eus/euskalmet/alerts/zones/${zone}/forecast/at/${y}/${m}/${d}/for/${forYmd}`,{
    headers:authHeaders,signal:AbortSignal.timeout(8000)
   });
   if(r.status===401||r.status===403)throw Object.assign(Error('Euskalmet auth '+r.status),{auth:true});
   if(r.status===404)return {ok:false,notFound:true,items:[]};
   if(!r.ok)throw Error('Euskalmet HTTP '+r.status);
   const json=await readEuskalmetJson(r);
   const items=Array.isArray(json)?json:json?[json]:[];
   return {ok:true,notFound:false,items:items.map(it=>it&&!it.zoneId?{...it,zoneId:zone}:it)}
  }));
  let okCount=0,notFoundCount=0;
  const items=[];
  for(const res of results){
   if(res.status==='rejected'&&res.reason?.auth)throw res.reason;
   if(res.status==='fulfilled'){
    if(res.value.ok)okCount++;
    if(res.value.notFound)notFoundCount++;
    items.push(...res.value.items)
   }
  }
  return {okCount,notFoundCount,items}
 };
 const [a,b]=await Promise.all([fetchZoneDay(today,today),fetchZoneDay(today,tomorrow)]);
 let okCount=a.okCount+b.okCount,notFoundCount=a.notFoundCount+b.notFoundCount,records=[...a.items,...b.items];
 if(!okCount){
  const prev=await fetchZoneDay(yesterday,today);
  okCount+=prev.okCount;notFoundCount+=prev.notFoundCount;records.push(...prev.items)
 }
 if(!okCount&&!notFoundCount)throw Error('Euskalmet sin respuesta válida');
 return {stamp:Date.now()/1000,source:'Euskalmet',alerts:dedupeWeatherAlerts(parseEuskalmetAlerts(records))}
}
async function getWeatherAlertsData(city=null){
 const now=Date.now()/1000;
 let data=wxAlertCache.expire>now?wxAlertCache.data:null;
 if(!data){
  try{data=await euskalmetAlerts()}catch{data=null}
  if(!data)data=await aemetAlerts();
  wxAlertCache.data=data;wxAlertCache.expire=now+300
 }
 return {stamp:data.stamp,source:data.source,alerts:dedupeWeatherAlerts(data.alerts,city,now)}
}
async function weatherAlerts(city=null){
 const okHeaders={...headers,'Cache-Control':cdnCache(300,900,180)};
 try{
  return Response.json(await getWeatherAlertsData(city),{headers:okHeaders})
 }catch{return new Response('Avisos meteorológicos no disponibles',{status:503,headers:noStore})}
}
const emZonesCache={map:null,expire:0},wxForecastCache=new Map();
async function euskalmetZoneFor(c,authHeaders){
 const now=Date.now()/1000;
 if(!emZonesCache.map||emZonesCache.expire<=now){
  const fallback={bi:'great_bilbao',ss:'donostialdea',vg:'central_alava'};
  try{
   const r=await fetch('https://api.euskadi.eus/euskalmet/geo/regions/basque_country/zones',{headers:authHeaders,signal:AbortSignal.timeout(6500)});
   if(r.ok){
    const raw=await readEuskalmetJson(r);
    const list=Array.isArray(raw)?raw:raw?.zones||raw?.items||[];
    const pick=(re,def)=>{
     const hit=list.find(z=>re.test([z?.regionZoneId,z?.id,z?.nameByLang?.SPANISH,z?.name].filter(Boolean).join(' ')));
     return hit?.regionZoneId||hit?.id||def
    };
    emZonesCache.map={
     bi:pick(/great_bilbao|gran.?bilbao|bilbao/i,fallback.bi),
     ss:pick(/donosti|san.?sebasti|coast_gipuzkoa|gipuzkoa.*cost/i,fallback.ss),
     vg:pick(/central_alava|llanada|alava.?central|vitoria|gasteiz/i,fallback.vg)
    };
    emZonesCache.expire=now+86400
   }else{emZonesCache.map=fallback;emZonesCache.expire=now+1800}
  }catch{emZonesCache.map=fallback;emZonesCache.expire=now+1800}
 }
 return emZonesCache.map[c]||null
}
function extractEuskalmetText(obj){
 if(!obj||typeof obj!=='object')return null;
 const pickEs=v=>typeof v==='string'?v.trim():String(v?.SPANISH||v?.es||v?.spanish||'').trim();
 const text=pickEs(obj.forecastTextByLang)||pickEs(obj.forecastText)||pickEs(obj.textByLang)||'';
 const summary=pickEs(obj.trends?.weather?.nameByLang)||pickEs(obj.weather?.nameByLang)||pickEs(obj.trends?.weather?.descriptionByLang)||'';
 const wind=pickEs(obj.trends?.wind?.nameByLang)||pickEs(obj.trends?.wind?.descriptionByLang)||'';
 const tempDesc=pickEs(obj.trends?.temperature?.nameByLang)||pickEs(obj.trends?.temperature?.descriptionByLang)||'';
 const min=Number(obj.temperatureRange?.min),max=Number(obj.temperatureRange?.max);
 if(!text&&!summary&&!wind&&!Number.isFinite(min+max))return null;
 return {text,summary,wind,tempDesc,...(Number.isFinite(min)?{min}:{}),...(Number.isFinite(max)?{max}:{})}
}
async function euskalmetDailyForecast(c){
 const authHeaders=await euskalmetAuth();
 if(!authHeaders)return {ok:false,zone:null,days:{}};
 const nowMs=Date.now(),today=madridDay(nowMs),yesterday=madridDay(nowMs-86400000);
 const zoneId=await euskalmetZoneFor(c,authHeaders);
 const targets=[0,1,2,3].map(d=>madridDay(nowMs+d*86400000));
 const fetchOne=async(atDay,forDay)=>{
  const [y,m,d]=atDay.split('-'),forYmd=forDay.replaceAll('-','');
  const urls=zoneId?
   [`https://api.euskadi.eus/euskalmet/weather/regions/basque_country/zones/${zoneId}/forecast/at/${y}/${m}/${d}/for/${forYmd}`,
    `https://api.euskadi.eus/euskalmet/weather/regions/basque_country/forecast/at/${y}/${m}/${d}/for/${forYmd}`]:
   [`https://api.euskadi.eus/euskalmet/weather/regions/basque_country/forecast/at/${y}/${m}/${d}/for/${forYmd}`];
  for(const href of urls){
   try{
    const r=await fetch(href,{headers:authHeaders,signal:AbortSignal.timeout(6500)});
    if(r.status===401||r.status===403)return {authFail:true};
    if(!r.ok)continue;
    const parsed=extractEuskalmetText(await readEuskalmetJson(r));
    if(parsed)return {day:forYmd,data:parsed}
   }catch{}
  }
  return null
 };
 let entries=await Promise.all(targets.map(f=>fetchOne(today,f)));
 if(entries.some(e=>e?.authFail))return {ok:false,zone:zoneId,days:{}};
 const days={};
 for(const e of entries)if(e?.day&&e.data)days[e.day]=e.data;
 if(!Object.keys(days).length){
  const prev=await Promise.all(targets.slice(0,3).map(f=>fetchOne(yesterday,f)));
  for(const e of prev)if(e?.day&&e.data)days[e.day]=e.data
 }
 return {ok:Object.keys(days).length>0,zone:zoneId,days}
}
function summarizeForecastDays(raw,emDays={},nowMs=Date.now()){
 const h=raw?.hourly||{},d=raw?.daily||{},byDay=new Map();
 const n=Array.isArray(h.time)?h.time.length:0;
 const num=(arr,i)=>{const v=arr?.[i];return typeof v==='number'&&Number.isFinite(v)?v:null};
 for(let i=0;i<n;i++){
  const stamp=String(h.time[i]||'');
  if(!/^\d{4}-\d\d-\d\dT\d\d:00$/.test(stamp))continue;
  const date=stamp.slice(0,10),day=date.replaceAll('-',''),hour=Number(stamp.slice(11,13));
  const temp=num(h.temperature_2m,i);
  if(temp==null)continue;
  if(!byDay.has(day))byDay.set(day,{day,date,hours:[]});
  byDay.get(day).hours.push({
   h:hour,temp,prob:num(h.precipitation_probability,i),mm:num(h.precipitation,i),
   code:num(h.weather_code,i),wind:num(h.wind_speed_10m,i),gust:num(h.wind_gusts_10m,i),cloud:num(h.cloud_cover,i)
  })
 }
 const sunByDay=new Map();
 (d.time||[]).forEach((date,i)=>{
  sunByDay.set(String(date).replaceAll('-',''),{
   rise:String(d.sunrise?.[i]||'').slice(11,16)||null,
   set:String(d.sunset?.[i]||'').slice(11,16)||null
  })
 });
 const today=madridDay(nowMs).replaceAll('-','');
 const nowHour=Number(new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',hourCycle:'h23'}).format(nowMs));
 let current=null;
 const days=[];
 for(const [day,slot] of [...byDay.entries()].sort(([a],[b])=>a.localeCompare(b))){
  if(day<today||days.length>=7)continue;
  const hrs=slot.hours;
  if(!hrs.length)continue;
  const temps=hrs.map(x=>x.temp),probs=hrs.map(x=>x.prob).filter(v=>v!=null),mms=hrs.map(x=>x.mm).filter(v=>v!=null);
  const winds=hrs.map(x=>x.wind).filter(v=>v!=null),gusts=hrs.map(x=>x.gust).filter(v=>v!=null);
  const daytime=hrs.filter(x=>x.h>=8&&x.h<=20);
  const pickCode=arr=>{
   const valid=arr.map(x=>x.code).filter(v=>v!=null);
   if(!valid.length)return null;
   const worst=Math.max(...valid);
   if(worst>=51)return worst;
   return valid[Math.floor(valid.length/2)]
  };
  const code=pickCode(daytime.length?daytime:hrs);
  const sun=sunByDay.get(day)||{};
  const em=emDays[day]||null;
  const entry={
   day,date:slot.date,
   min:+Math.min(...temps).toFixed(1),max:+Math.max(...temps).toFixed(1),
   code,
   prob:probs.length?Math.round(Math.max(...probs)):null,
   mm:mms.length?+mms.reduce((a,b)=>a+b,0).toFixed(1):null,
   windMax:winds.length?Math.round(Math.max(...winds)):null,
   gustMax:gusts.length?Math.round(Math.max(...gusts)):null,
   rise:sun.rise||null,set:sun.set||null,
   ...(em?.text?{euskalmetText:em.text}:{}),
   ...(em?.summary?{euskalmetSummary:em.summary}:{}),
   ...(em?.wind?{euskalmetWind:em.wind}:{}),
   ...(em?.tempDesc?{euskalmetTemp:em.tempDesc}:{}),
   hours:hrs
  };
  if(day===today){
   const cur=hrs.find(x=>x.h===nowHour)||hrs.find(x=>x.h>=nowHour)||hrs[0];
   if(cur)current={...cur,day,rise:entry.rise,set:entry.set}
  }
  days.push(entry)
 }
 return {current,days}
}
async function weatherForecast(c){
 const now=Date.now()/1000;
 const okHeaders={...headers,'Cache-Control':cdnCache(600,1800,300)};
 const cached=wxForecastCache.get(c);
 if(cached&&cached.expire>now)return Response.json(cached.data,{headers:okHeaders});
 try{
  const coords={vg:'42.85&longitude=-2.675',bi:'43.2634&longitude=-2.9364',ss:'43.32151&longitude=-1.9851'}[c];
  const aemetId={vg:'01059',bi:'48020',ss:'20069'}[c];
  const [base,ttl]=publicFeeds['/api/weather'];
  const omUrl=base.replace('42.85&longitude=-2.675',coords);
  const [wxRes,emRes,alertRes]=await Promise.allSettled([
   resilient(()=>cityData([omUrl,ttl]),()=>cityForecast(aemetId)).then(r=>{if(!r.ok)throw Error();return r.json()}),
   euskalmetDailyForecast(c),
   getWeatherAlertsData(c)
  ]);
  if(wxRes.status!=='fulfilled')throw Error('Previsión no disponible');
  const raw=wxRes.value;
  const em=emRes.status==='fulfilled'?emRes.value:{ok:false,days:{}};
  const al=alertRes.status==='fulfilled'?alertRes.value:{source:'AEMET',alerts:[]};
  const {current,days}=summarizeForecastDays(raw,em.days);
  if(!days.length)throw Error('Sin días de previsión');
  const hourlySource=raw.source==='AEMET'?'AEMET':'Open-Meteo';
  const hasEuskalmet=em.ok||al.source==='Euskalmet';
  const data={
   city:c,stamp:now,
   source:hasEuskalmet?'Euskalmet + '+hourlySource:hourlySource,
   euskalmet:hasEuskalmet,
   euskalmetBulletins:em.ok,
   hourlySource,
   alertSource:al.source,
   current,alerts:al.alerts||[],days
  };
  wxForecastCache.set(c,{data,expire:now+600});
  return Response.json(data,{headers:okHeaders})
 }catch{return new Response('Previsión meteorológica no disponible',{status:503,headers:noStore})}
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
 return Response.json({stamp:Date.now()/1000,rows,partial:true},{headers:{...headers,'Cache-Control':cdnCache(60,120,30)}})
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
  return Response.json(rows,{headers:{...headers,'Cache-Control':cdnCache(15,20,0)}})
 }catch{return new Response('Sin posiciones SIRI',{status:503,headers:noStore})}
}
async function api(url){
 const metro=/^\/api\/metro\/(bi|ss)\/(bike|parking|incident|weather|camera\/(?:gv|df|ay)-\d+)$/.exec(url.pathname);
 if(metro)return metroResponse(metro[1],metro[2]);
 const vm=/^\/api\/(alavabus|pesa|bilbobus)\/siri$/.exec(url.pathname);
 if(vm)return vehicleMonitoring(vm[1]);
 const wxForecast=/^\/api\/weather\/forecast\/(vg|bi|ss)$/.exec(url.pathname);
 if(wxForecast)return weatherForecast(wxForecast[1]);
 const wxAlerts=/^\/api\/weather\/alerts(?:\/(vg|bi|ss))?$/.exec(url.pathname);
 if(wxAlerts)return weatherAlerts(wxAlerts[1]||null);
 const health=/^\/api\/health\/(vg|bi|ss|ar)$/.exec(url.pathname);
 if(health)return healthData(health[1]);
 const air=/^\/api\/air\/(vg|bi|ss|ar)$/.exec(url.pathname);
 if(air)return airQuality(air[1]);
 const pollen=/^\/api\/pollen\/(vg|bi|ss)$/.exec(url.pathname);
 if(pollen)return pollenQuality(pollen[1]);
 if(url.pathname==='/api/geocode')return geocodeNora(url);
 if(url.pathname==='/api/weather')return resilient(()=>cityData(publicFeeds['/api/weather']),cityForecast);
 if(url.pathname==='/api/incidents')return resilient(trafficNow,recentTraffic);
 const events=/^\/api\/events\/(\d{4})(\d{2})(\d{2})$/.exec(url.pathname);
 if(events){
   const [,y,m,d]=events,stamp=Date.UTC(+y,+m-1,+d);
   if(Math.abs(stamp-Date.now())>9*86400000||new Date(stamp).toISOString().slice(0,10)!==y+'-'+m+'-'+d)return new Response('Fecha fuera de rango',{status:400,headers:noStore});
   const root='https://api.euskadi.eus/culture/events/v1.0/events/byDate/'+y+'/'+(+m)+'/'+(+d)+'/byMunicipality/1/46';
   const first=await cityData([root+'?_elements=100',1800]);
   if(!first.ok)return first;
   const page=await first.json();
   if(Array.isArray(page.items)&&page.totalPages>1){
    const pages=Math.min(5,page.totalPages);
    const rest=await Promise.allSettled(Array.from({length:pages-1},async (_,i)=>(await cityData([root+'?_elements=100&_page='+(i+2),1800])).json()));
    for(const r of rest)if(Array.isArray(r.value?.items))page.items.push(...r.value.items)
   }
   return Response.json(page,{headers:{...headers,'Cache-Control':cdnCache(1800,3600,900)}})
 }
 if(url.pathname==='/api/rail'||url.pathname==='/api/cercanias/gtfs'){
  try{
   const commuter=url.pathname==='/api/cercanias/gtfs';
   const r=await fetch(commuter?'https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip':'https://ssl.renfe.com/gtransit/Fichero_AV_LD/google_transit.zip',{signal:AbortSignal.timeout(14000),cf:{cacheTtl:3600,cacheEverything:true}});
   if(!r.ok||Number(r.headers.get('content-length'))>(commuter?28311552:8000000))throw Error();
   return new Response(r.body,{headers:{...headers,'Content-Type':'application/zip','Cache-Control':cdnCache(1800,3600,1200)}})
  }catch{return new Response('Renfe no disponible',{status:503,headers:noStore})}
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
    return Response.json(rows,{headers:{...headers,'Cache-Control':cdnCache(20,30,10)}})
   }catch{return new Response('Estación no disponible',{status:503,headers:noStore})}
 }
 if(Object.hasOwn(publicFeeds,url.pathname))return cityData(publicFeeds[url.pathname]);
 const photo=/^\/api\/camera\/(CM\d{2}(?:_ROI_[1-4])?)$/.exec(url.pathname);
 if(photo)return cityData([cityBase+'c11-01w/cameras?action=get&id='+photo[1],0],true);
 const key=url.pathname.slice(5);
 const alternate=Object.hasOwn(regionalFiles,key)?regionalFiles[key]:null;
 const match=/^\/api\/(tuvisa|euskotren)\/(trip_updates|vehicle_positions|alerts|gtfs)$/.exec(url.pathname);
 if(!match&&!alternate)return new Response('No disponible',{status:404,headers:noStore});
 const [,op,type]=match||['','',key.split('/').at(-1)];
 const zip=type==='gtfs',name=zip?'gtfs_'+op+'.zip':'gtfsrt_'+op+'_'+type+'.pb';
 try{
   const sources=key==='metro_bilbao/gtfs'?['https://cms.metrobilbao.eus/get/open_data/horarios/es',alternate]:[alternate||BASE+op+'/'+name];
   let r=null;
   for(const href of sources){
    try{
     const res=await fetch(href,{redirect:'follow',signal:AbortSignal.timeout(zip?24000:17000),cf:{cacheTtl:zip?1800:10,cacheEverything:true}});
     if(res.ok&&!(Number(res.headers.get('content-length'))>(key==='bizkaibus/gtfs'?28311552:zip?12582912:5242880))){r=res;break}
    }catch{}
   }
   if(!r)throw Error();
   return new Response(zip?r.body:await r.arrayBuffer(),{headers:{...headers,'Content-Type':zip?'application/zip':'application/octet-stream','Cache-Control':zip?cdnCache(1800,3600,1200):cdnCache(10,15,0)}});
 }catch{return new Response('Moveuskadi no disponible',{status:503,headers:noStore})}
}
export default {async fetch(request){
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405,headers:{...noStore,Allow:'GET, HEAD'}});
 const url=new URL(request.url);
 if(url.pathname.startsWith('/api/'))return api(url);
 const path=url.pathname==='/'?'/index.html':url.pathname;
 if(!Object.hasOwn(assets,path))return new Response('No encontrado',{status:404,headers:noStore});
 const [mime,body]=assets[path];
 const bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0));
 const decoded=new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
 return new Response(request.method==='HEAD'?null:decoded,{headers:{...headers,'Content-Type':mime,'Cache-Control':path.startsWith('/lib/')?'private, max-age=604800':'no-cache'}});
}};

// Metro resources. Callers never choose the host or path of a remote image.
function metroArea(c,x,y){
 if(c==='vg')return Math.abs(y-42.85)<.05&&Math.abs(x+2.675)<.095;
 const [w,s,e,n]=c==='bi'?[-3.076,43.205,-2.842,43.432]:c==='ar'?[-2.532,43.032,-2.451,43.098]:[-2.056,43.234,-1.760,43.394];
 return x>=w&&x<=e&&y>=s&&y<=n
}
const healthUrls={
 dea:'https://opendata.euskadi.eus/contenidos/ds_localizaciones/desfibriladores/opendata/desfibriladores.geojson',
 pharmacy:'https://opendata.euskadi.eus/contenidos/ds_localizaciones/farmacias_y_botiquines_euskadi/opendata/farmacias.geojson'
};
const healthCache={dea:null,pharmacy:null,asOf:{},expire:0};
async function loadHealthCatalog(){
 const now=Date.now()/1000;
 if(healthCache.expire>now&&(healthCache.dea||healthCache.pharmacy))return healthCache;
 const read=async kind=>{
  const r=await fetch(healthUrls[kind],{signal:AbortSignal.timeout(14000),cf:{cacheTtl:43200,cacheEverything:true}});
  if(!r.ok||+r.headers.get('content-length')>6000000)throw Error();
  const bytes=await r.arrayBuffer();
  if(bytes.byteLength>6000000)throw Error();
  const data=JSON.parse(new TextDecoder().decode(bytes).replace(/^\uFEFF/,''));
  if(!Array.isArray(data?.features))throw Error();
  const lm=r.headers.get('last-modified');
  const asOf=lm&&Number.isFinite(Date.parse(lm))?new Date(Date.parse(lm)).toISOString().slice(0,10):null;
  const rows=[];
  for(const f of data.features){
   const coords=f?.geometry?.type==='Point'?f.geometry.coordinates:null;
   const lon=Number(coords?.[0]),lat=Number(coords?.[1]);
   if(!Number.isFinite(lon)||!Number.isFinite(lat))continue;
   const p=f.properties||{};
   if(kind==='dea'){
    rows.push({kind:'dea',id:String(p.codigo_dea||p.numserie||f.id||rows.length),lon:+lon.toFixed(6),lat:+lat.toFixed(6),
     name:cleanMetro(p.organismo||''),address:cleanMetro(p.direccion||''),municipio:cleanMetro(p.municipio||''),
     ubicacion:cleanMetro(p.ubicacion||''),horario:cleanMetro(p.horario||'')})
   }else{
    rows.push({kind:'pharmacy',id:String(p.idif||p.idp_nora||f.id||rows.length),lon:+lon.toFixed(6),lat:+lat.toFixed(6),
     name:cleanMetro(p.titular1||''),address:cleanMetro(p.direccion||''),municipio:cleanMetro(p.municipio||''),
     telefono:cleanMetro(p.telefono||'').replace(/[^\d+\s-]/g,'').trim()})
   }
  }
  return {rows,asOf}
 };
 const [deaRes,pharmRes]=await Promise.allSettled([read('dea'),read('pharmacy')]);
 if(deaRes.status!=='fulfilled'&&pharmRes.status!=='fulfilled')throw Error('Datos sanitarios no disponibles');
 if(deaRes.status==='fulfilled'){healthCache.dea=deaRes.value.rows;if(deaRes.value.asOf)healthCache.asOf.dea=deaRes.value.asOf}
 if(pharmRes.status==='fulfilled'){healthCache.pharmacy=pharmRes.value.rows;if(pharmRes.value.asOf)healthCache.asOf.pharmacy=pharmRes.value.asOf}
 healthCache.expire=now+(deaRes.status==='fulfilled'&&pharmRes.status==='fulfilled'?43200:900);
 return healthCache
}
async function healthData(c){
 try{
  const cat=await loadHealthCatalog();
  const dea=(cat.dea||[]).filter(r=>metroArea(c,r.lon,r.lat));
  const pharmacy=(cat.pharmacy||[]).filter(r=>metroArea(c,r.lon,r.lat));
  const dates=[cat.asOf.dea,cat.asOf.pharmacy].filter(Boolean).sort();
  return Response.json({
   city:c,source:'Open Data Euskadi · Dpto. de Salud',
   asOf:dates.at(-1)||madridDay(Date.now()),asOfByKind:{...cat.asOf},
   counts:{dea:dea.length,pharmacy:pharmacy.length},rows:[...dea,...pharmacy]
  },{headers:{...headers,'Cache-Control':cdnCache(43200,86400,3600)}})
 }catch{return new Response('Datos sanitarios no disponibles',{status:503,headers:noStore})}
}
const envMunicipalities={vg:['01','059'],bi:['48','020'],ss:['20','069'],ar:['20','055']};
const airStationsCache={map:null,expire:0};
const airCityCache=new Map(),pollenCityCache=new Map();
async function loadAirStations(){
 const now=Date.now()/1000;
 if(airStationsCache.map&&airStationsCache.expire>now)return airStationsCache.map;
 const r=await fetch('https://api.euskadi.eus/air-quality/stations',{signal:AbortSignal.timeout(10500),cf:{cacheTtl:86400,cacheEverything:true}});
 if(!r.ok)throw Error();
 const data=await r.json();
 const map=new Map();
 for(const f of data?.features||[]){
  const id=String(f?.properties?.id||'').trim();
  const coords=f?.geometry?.type==='Point'?f.geometry.coordinates:null;
  const lon=Number(coords?.[0]),lat=Number(coords?.[1]);
  if(id&&Number.isFinite(lon)&&Number.isFinite(lat))
   map.set(id,{lon:+lon.toFixed(6),lat:+lat.toFixed(6),name:cleanMetro(f.properties.name||'')})
 }
 airStationsCache.map=map;airStationsCache.expire=now+86400;
 return map
}
const keyPollutants=new Set(['NO2','PM10','PM2,5','PM2.5','O3','SO2']);
async function airQuality(c){
 const now=Date.now()/1000;
 const okHeaders={...headers,'Cache-Control':cdnCache(1800,3600,600)};
 const cached=airCityCache.get(c);
 if(cached&&cached.expire>now)return Response.json(cached.data,{headers:okHeaders});
 try{
  const [county,mun]=envMunicipalities[c];
  const to=new Date(),from=new Date(to.getTime()-12*3600*1000);
  const fmt=d=>d.toISOString().slice(0,16);
  const url=`https://api.euskadi.eus/air-quality/measurements/hourly/counties/${county}/municipalities/${mun}/from/${fmt(from)}/to/${fmt(to)}`;
  const [stRes,hrRes]=await Promise.allSettled([
   loadAirStations(),
   fetch(url,{signal:AbortSignal.timeout(10500),cf:{cacheTtl:1800,cacheEverything:true}}).then(r=>{if(!r.ok)throw Error();return r.json()})
  ]);
  if(hrRes.status!=='fulfilled'||!Array.isArray(hrRes.value))throw Error('Sin lecturas de aire');
  const stationsMap=stRes.status==='fulfilled'?stRes.value:new Map();
  const hours=[...hrRes.value].sort((a,b)=>(Date.parse(b?.date)||0)-(Date.parse(a?.date)||0));
  const picked=new Map();
  for(const hr of hours){
   if(!hr?.date||!Array.isArray(hr.station))continue;
   for(const s of hr.station){
    const id=String(s?.id||'').trim(),idx=cleanMetro(s?.airQualityStation||'');
    if(!id||!idx||picked.has(id))continue;
    const meta=stationsMap.get(id);
    const rated=(s.measurements||[]).filter(m=>m?.airquality&&Number.isFinite(Number(m.value)))
     .sort((a,b)=>Number(keyPollutants.has(b.name))-Number(keyPollutants.has(a.name)))
     .slice(0,3)
     .map(m=>({name:cleanMetro(m.name),value:Number(m.value),unit:cleanMetro(m.unit||''),index:cleanMetro(m.airquality)}));
    picked.set(id,{
     id,name:cleanMetro(s.name||meta?.name||''),
     lon:meta?.lon??null,lat:meta?.lat??null,
     index:idx,at:hr.date,pollutants:rated
    })
   }
  }
  const data={city:c,source:'Open Data Euskadi · Red de Calidad del Aire',hourlyLag:true,stations:[...picked.values()]};
  airCityCache.set(c,{data,expire:now+1800});
  return Response.json(data,{headers:okHeaders})
 }catch{return new Response('Calidad del aire no disponible',{status:503,headers:noStore})}
}
async function pollenQuality(c){
 const now=Date.now()/1000;
 const okHeaders={...headers,'Cache-Control':cdnCache(21600,43200,3600)};
 const cached=pollenCityCache.get(c);
 if(cached&&cached.expire>now)return Response.json(cached.data,{headers:okHeaders});
 try{
  const mun=envMunicipalities[c][1];
  const from=madridDay(Date.now()-10*86400000),to=madridDay(Date.now());
  const url=`https://api.euskadi.eus/pollen-quality/measurements/municipalities/${mun}/from/${from}/to/${to}`;
  const r=await fetch(url,{signal:AbortSignal.timeout(10500),cf:{cacheTtl:21600,cacheEverything:true}});
  if(!r.ok)throw Error();
  const rows=await r.json();
  if(!Array.isArray(rows))throw Error();
  const valid=rows.filter(e=>e?.date&&Array.isArray(e.measurements)&&e.measurements.length>0)
   .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const top=valid[0]||null;
  let latest=null;
  if(top){
   const named=top.measurements.filter(m=>m?.specieId!=='no_identificados'&&Number(m?.pollenCount)>0);
   const pool=named.length?named:top.measurements.filter(m=>Number(m?.pollenCount)>0);
   const species=[...pool].sort((a,b)=>Number(b.pollenCount)-Number(a.pollenCount)).slice(0,3)
    .map(m=>({id:cleanMetro(m.specieId||''),name:cleanMetro(m.specieName||m.specieId||''),count:Number(m.pollenCount)}));
   latest={date:String(top.date).slice(0,10),total:Number(top.measurementsTotalCount)||species.reduce((n,s)=>n+s.count,0),species}
  }
  const data={city:c,source:'Open Data Euskadi · Red de Polen',capitalsOnly:true,latest};
  pollenCityCache.set(c,{data,expire:now+21600});
  return Response.json(data,{headers:okHeaders})
 }catch{return new Response('Datos de polen no disponibles',{status:503,headers:noStore})}
}
const noraBase='https://www.geo.euskadi.eus/t17iApiRestWar/rest/v1';
const geocodeCache=new Map();
const citySuffixes=[
 [/(?:,|\s)+vitoria[\s-]*gasteiz$/i,'vg'],[/(?:,|\s)+(?:vitoria|gasteiz)$/i,'vg'],
 [/(?:,|\s)+(?:bilbao|bilbo)$/i,'bi'],
 [/(?:,|\s)+(?:donostia[\s/]*san\s+sebasti[aá]n|san\s+sebasti[aá]n|donostia|donosti)$/i,'ss'],
 [/(?:,|\s)+(?:arrasate|mondrag[oó]n)$/i,'ar']
];
function parseGeocodeQuery(raw,requestedCity){
 let q=String(raw||'').trim().replace(/\s+/g,' ');
 if(q.length<2||q.length>80||!/^[\p{L}\p{N}\s'.,°º/-]+$/u.test(q))return null;
 let inferredCity=null;
 if(!requestedCity){
  for(const [rx,code] of citySuffixes){
   if(rx.test(q)&&q.replace(rx,'').trim().length>=2){q=q.replace(rx,'').trim();inferredCity=code;break}
  }
 }
 let portal='',bis='';
 const m=/^(.*?)(?:\s*,\s*|\s+n[º°.]?\s*|\s+)(\d{1,4})(?:\s*([a-zA-Z]))?$/.exec(q);
 if(m&&m[1].trim().length>=2){q=m[1].trim();portal=m[2];bis=(m[3]||'').toUpperCase()}
 const stripped=q.replace(/^(?:calle|c\/|avenida|avda\.?|av\.|plaza|pza\.?|paseo|kalea|hiribidea|pasealekua|zumardia)\s+/i,'').trim();
 if(stripped.length>=2)q=stripped;
 if(q.length<2)return null;
 return {street:q,portal,bis,inferredCity}
}
async function noraJSON(href){
 const r=await fetch(href,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(6000),cf:{cacheTtl:600,cacheEverything:true}});
 if(!r.ok)throw Error('NORA '+r.status);
 return r.json()
}
async function geocodeNora(url){
 const rawQ=url.searchParams.get('q')||'';
 const rawC=url.searchParams.get('c')||'';
 const reqCity=Object.hasOwn(envMunicipalities,rawC)?rawC:null;
 const parsed=parseGeocodeQuery(rawQ,reqCity);
 if(!parsed)return Response.json({error:'Consulta no válida',results:[]},{status:400,headers:noStore});
 const targets=reqCity?[reqCity]:parsed.inferredCity?[parsed.inferredCity]:['vg','bi','ss'];
 const key=targets.join(',')+'|'+parsed.street.toLowerCase()+'|'+parsed.portal+parsed.bis;
 const now=Date.now()/1000,okHeaders={...headers,'Cache-Control':cdnCache(600,1800,300)};
 const cached=geocodeCache.get(key);
 if(cached&&cached.expire>now)return Response.json(cached.data,{headers:okHeaders});
 try{
  const streetJobs=await Promise.allSettled(targets.map(async c=>{
   const [prov,mun]=envMunicipalities[c];
   const list=await noraJSON(`${noraBase}/calles?descCalle=${encodeURIComponent(parsed.street)}&provinciaId=${prov}&municipioId=${mun}&withParents=false`);
   return Array.isArray(list)?list.slice(0,4).map(st=>({c,st})):[]
  }));
  if(streetJobs.every(j=>j.status==='rejected'))throw Error('NORA no disponible');
  const normQ=parsed.street.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const streets=streetJobs.flatMap(j=>j.value||[]).sort((a,b)=>{
   const label=x=>String(x.st.descripcionCastellano||x.st.descripcionBilingue||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
   const score=x=>{const l=label(x);return l===normQ?0:l.startsWith(normQ)?1:2};
   return score(a)-score(b)
  }).slice(0,4);
  const portalJobs=await Promise.allSettled(streets.map(async ({c,st})=>{
   let list=[],exactPortal=false;
   if(parsed.portal){
    const hit=await noraJSON(`${noraBase}/calle/${encodeURIComponent(st.id)}/portales?portalNum=${encodeURIComponent(parsed.portal)}&withParents=false`);
    if(Array.isArray(hit)&&hit.length){list=hit;exactPortal=true}
   }
   if(!list.length){
    const all=await noraJSON(`${noraBase}/calle/${encodeURIComponent(st.id)}/portales?withParents=false`);
    if(Array.isArray(all)&&all.length)list=[all[Math.floor(all.length/2)]]
   }
   const streetName=cleanMetro(st.descripcionCastellano||st.descripcionBilingue||st.descripcionEuskera||'');
   const locality=cleanMetro(st.localidad?.[0]?.descripcionOficial||'');
   const chosen=parsed.bis&&list.length>1?list.filter(p=>String(p.bis||'').toUpperCase()===parsed.bis):list;
   return (chosen.length?chosen:list).slice(0,2).map(p=>{
    const lat=Number(p.latETRS89),lon=Number(p.lonETRS89);
    if(!Number.isFinite(lat+lon)||!metroArea(c,lon,lat))return null;
    const num=cleanMetro([p.numero,p.bis].filter(Boolean).join(' '));
    return {
     id:'nora-'+String(p.id||st.id),
     name:exactPortal&&num?streetName+', '+num:streetName,
     street:streetName,portal:num,exactPortal,
     cp:cleanMetro(p.codigoPostal||''),locality,
     acepcion:cleanMetro(p.acepcion||''),c,
     lat:+lat.toFixed(6),lon:+lon.toFixed(6)
    }
   }).filter(Boolean)
  }));
  const seen=new Set(),results=[];
  for(const r of portalJobs.flatMap(j=>j.value||[])){
   if(seen.has(r.id))continue;seen.add(r.id);results.push(r);
   if(results.length>=6)break
  }
  const data={query:rawQ.trim(),source:'Callejero oficial NORA · Gobierno Vasco',results};
  if(geocodeCache.size>=200)geocodeCache.delete(geocodeCache.keys().next().value);
  geocodeCache.set(key,{data,expire:now+600});
  return Response.json(data,{headers:okHeaders})
 }catch{return new Response('Callejero NORA no disponible',{status:503,headers:noStore})}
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
 if(photos[id]!==c)return new Response(null,{status:404,headers:noStore});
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
  const ttl=type==='incident'?60:25,okHeaders={...headers,'Cache-Control':cdnCache(ttl,ttl*2,0)};
  if(old&&old.expire>stamp)return Response.json(old.data,{headers:okHeaders});
  const requests=type==='parking'?{pk:metroParking(c)}:type==='incident'?{ct:metroStreet(c),tr:metroRoad(c)}:
   c==='bi'?{bi:metroBikes(c),bw:metroBikes('bw')}:{ss:metroBikes(c)};
  const result=await Promise.allSettled(Object.values(requests));
  const missing=Object.keys(requests).filter((k,i)=>result[i].status==='rejected');
  if(missing.length===result.length)throw Error();
  const rows=result.flatMap(r=>r.value||[]),data={stamp,missing,rows,partial:rows.some(a=>a.partial)};
  metroCache.set(key,{data,expire:stamp+ttl});
  return Response.json(data,{headers:okHeaders})
 }catch{return emptyMetro()}
}
