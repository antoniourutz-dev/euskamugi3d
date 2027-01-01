// Official weather warnings parser & matcher for Basque Country (AEMET CAP 1.2 + Euskalmet hook).
const LEVEL_RANK={amarillo:1,naranja:2,rojo:3};

const decodeXml=s=>String(s||'')
 .replace(/^<!\[CDATA\[|\]\]>$/g,'')
 .replaceAll('&amp;','&')
 .replaceAll('&lt;','<')
 .replaceAll('&gt;','>')
 .replaceAll('&quot;','"')
 .replaceAll('&#39;',"'")
 .replace(/\s+/g,' ')
 .trim();

function tagText(xml,tag){
 const m=new RegExp(`<(?:[\\w.-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${tag}>`,'i').exec(xml);
 return m?decodeXml(m[1]):''
}

function normalizeLevel(raw,severity=''){
 const s=(raw+' '+severity).toLowerCase();
 if(/rojo|red|extreme/.test(s))return 'rojo';
 if(/naranja|orange|severe/.test(s))return 'naranja';
 if(/amarillo|yellow|moderate/.test(s))return 'amarillo';
 return null
}

const EUSKALMET_ZONE_CITIES={
 BIZKAIA_COAST:['bi'],BIZKAIA_INTERIOR:['bi'],
 GIPUZKOA_COAST:['ss'],GIPUZKOA_INTERIOR:['ss'],
 TRANSITION:['vg'],CORE:['vg'],
 SEA:['bi','ss']
};
const EUSKALMET_ZONE_LABELS={
 BIZKAIA_COAST:'Costa de Bizkaia',BIZKAIA_INTERIOR:'Interior de Bizkaia',
 GIPUZKOA_COAST:'Costa de Gipuzkoa',GIPUZKOA_INTERIOR:'Interior de Gipuzkoa',
 TRANSITION:'Álava central',CORE:'Eje del Ebro',SEA:'Zona marítimo-costera'
};
const EUSKALMET_CAUSES={
 PERSISTENT_PRECIPITATIONS:'Lluvia persistente',
 INTENSE_PRECIPITATIONS:'Lluvia intensa',
 SNOW:'Nieve',
 WIND_ON_EXPOSED_ZONES:'Viento en zonas expuestas',
 WIND_ON_NOT_EXPOSED_ZONES:'Viento',
 SEA_COAST_RISK_GALE:'Galerna',
 HIGH_ALTITUDE_WAVES:'Oleaje',
 HIGH_PERSISTENT_TEMPERATURES:'Temperaturas altas persistentes',
 EXTREME_HIGH_TEMPERATURES:'Temperaturas muy altas',
 LOW_TEMPERATURES_FROST:'Heladas',
 SEA_COAST_RISK_2MILE_NAVIGATION:'Riesgo marítimo-costero',
 SEA_COAST_RISK_IMPACT_ON_COAST:'Impacto en costa',
 FOREST_FIRE_RISK:'Riesgo de incendio forestal',
 SEA_COAST_RISK_WATER_PROJECTIONS:'Salpicaduras en costa',
 OTHER_CAUSES:'Fenómeno adverso'
};

function citiesFromZone(codes,area=''){
 const out=new Set();
 for(const code of codes){
  const raw=String(code).trim(),upper=raw.toUpperCase(),c=raw.toLowerCase();
  if(EUSKALMET_ZONE_CITIES[upper])for(const city of EUSKALMET_ZONE_CITIES[upper])out.add(city);
  if(c.startsWith('7501')||c==='01'||c==='araba'||c==='alava')out.add('vg');
  if(c.startsWith('7548')||c==='48'||c==='bizkaia'||c==='vizcaya')out.add('bi');
  if(c.startsWith('7520')||c==='20'||c==='gipuzkoa'||c==='guipuzcoa')out.add('ss');
 }
 const text=area.toLowerCase();
 if(/\b(araba|[aá]lava|llanada|vitoria|gasteiz|rioja alavesa|eje del ebro)\b/.test(text))out.add('vg');
 if(/\b(bizkaia|vizcaya|bilbao|encartaciones|nervi[oó]n)\b/.test(text))out.add('bi');
 if(/\b(gipuzkoa|guip[uú]zcoa|donostia|san sebasti[aá]n|bidasoa|debagoiena)\b/.test(text))out.add('ss');
 return [...out]
}

// Parse links to individual CAP XML alerts from AEMET's Atom/RSS index for País Vasco (CAP_AFAC75).
export function parseAemetAtomLinks(xml,max=16){
 const urls=[];
 const seen=new Set();
 const add=raw=>{
  const href=String(raw||'').trim().replace(/^http:\/\//i,'https://');
  if(!/^https:\/\/www\.aemet\.es\/documentos_d\/eltiempo\/prediccion\/avisos\/.+\.xml$/i.test(href))return;
  if(/\/rss\/CAP_AFAC\d+_(?:ATOM|RSS)\.xml$/i.test(href)||seen.has(href))return;
  seen.add(href);urls.push(href)
 };
 for(const [,tag,href] of xml.matchAll(/<link\b([^>]*)href=["']([^"']+\.xml)["'][^>]*>/gi)){
  if(/\brel=["']self["']/i.test(tag))continue;
  add(href);if(urls.length>=max)break
 }
 if(!urls.length){
  for(const [,href] of xml.matchAll(/<link>\s*(https?:\/\/www\.aemet\.es\/documentos_d\/eltiempo\/prediccion\/avisos\/[^<\s]+\.xml)\s*<\/link>/gi)){
   add(href);if(urls.length>=max)break
  }
 }
 return urls
}

export function madridToEpoch(day,sec=0){
 const base=Date.UTC(+day.slice(0,4),+day.slice(4,6)-1,+day.slice(6))/1000;
 const h=Number(new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',hourCycle:'h23'}).format((base+43200)*1000));
 return base+sec-(h-12)*3600
}

// Parse a single CAP 1.2 XML message from AEMET Meteoalerta.
export function parseAemetCap(xml,now=Date.now()/1000){
 if(!/<(?:[\w.-]+:)?alert\b/i.test(xml))return [];
 const infos=[...xml.matchAll(/<(?:[\w.-]+:)?info\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?info>/gi)].map(m=>m[1]);
 if(!infos.length)return [];
 // Prefer Spanish <info> block when both es-ES and en-GB are present.
 const spanish=infos.filter(b=>/^es/i.test(tagText(b,'language')));
 const selected=spanish.length?spanish:[infos[0]];
 const out=[];
 for(const info of selected){
  const event=tagText(info,'event');
  const severity=tagText(info,'severity');
  let levelParam='';
  for(const [,p] of info.matchAll(/<(?:[\w.-]+:)?parameter\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?parameter>/gi)){
   if(/nivel|awareness_level/i.test(tagText(p,'valueName')))levelParam+=' '+tagText(p,'value')
  }
  const level=normalizeLevel(levelParam+' '+tagText(info,'headline'),severity);
  if(!level||/sin aviso|verde|green/i.test(event+' '+levelParam))continue;
  const onset=Date.parse(tagText(info,'onset')||tagText(info,'effective'))/1000;
  const expires=Date.parse(tagText(info,'expires'))/1000;
  if(!Number.isFinite(expires)||expires<=now)continue;
  const zones=[],areas=[];
  for(const [,area] of info.matchAll(/<(?:[\w.-]+:)?area\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?area>/gi)){
   const desc=tagText(area,'areaDesc');
   if(desc)areas.push(desc);
   for(const [,geo] of area.matchAll(/<(?:[\w.-]+:)?geocode\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?geocode>/gi)){
    const v=tagText(geo,'value');if(v)zones.push(v)
   }
  }
  const areaText=[...new Set(areas)].join(', ');
  const cities=citiesFromZone(zones,areaText);
  if(!cities.length)continue;
  const headline=tagText(info,'headline')||`Aviso ${level} por ${event.toLowerCase()}`;
  const description=tagText(info,'description').slice(0,280);
  out.push({
   id:[level,event,Math.round(onset||0),Math.round(expires),cities.join(',')].join('|'),
   level,
   event:event.replace(/^Aviso\s+(amarillo|naranja|rojo)\s+por\s+/i,'').trim()||'Fenómeno adverso',
   headline:headline.slice(0,180),
   description,
   area:areaText.slice(0,140),
   cities,
   onset:Number.isFinite(onset)?onset:now,
   expires,
   source:'AEMET',
   url:'https://www.aemet.es/es/eltiempo/prediccion/avisos?k=pva'
  })
 }
 return out
}

function euskalmetDayWindow(a,desc){
 let targetDay=/\/for\/(\d{8})/.exec(String(a.oid||''))?.[1]||'';
 if(!targetDay&&a.for){
  const ms=Date.parse(a.for);
  if(Number.isFinite(ms))targetDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'}).format(ms+6*3600*1000).replaceAll('-','')
 }
 if(!/^\d{8}$/.test(targetDay))return null;
 let startSec=0,endSec=86400;
 const span=/(?:desde\s+las?|entre\s+las?)\s+(\d{1,2})(?::(\d{2}))?\s+(?:hasta\s+las?|y\s+las?)\s+(\d{1,2})(?::(\d{2}))?/i.exec(desc)||
  /\bde\s+(\d{1,2})(?::(\d{2}))?\s+a\s+(\d{1,2})(?::(\d{2}))?\s*(?:h|hora)/i.exec(desc);
 if(span){
  const h1=Math.min(24,Number(span[1])),m1=Number(span[2]||0);
  const h2=Math.min(24,Number(span[3])),m2=Number(span[4]||0);
  startSec=h1*3600+m1*60;
  endSec=(h2===0&&m2===0?24:h2)*3600+m2*60;
  if(endSec<=startSec)endSec=86400
 }else{
  const until=/hasta\s+las?\s+(\d{1,2})(?::(\d{2}))?/i.exec(desc);
  if(until){
   const h2=Math.min(24,Number(until[1])),m2=Number(until[2]||0);
   endSec=(h2===0&&m2===0?24:h2)*3600+m2*60
  }
 }
 return {onset:madridToEpoch(targetDay,startSec),expires:madridToEpoch(targetDay,endSec)}
}

// Parse Euskalmet REST API alerts payload (supports both official alertForecastData and simplified lists).
export function parseEuskalmetAlerts(payload,now=Date.now()/1000){
 const list=Array.isArray(payload)?payload:payload?.alerts?payload.alerts:(payload?.zoneId||payload?.oid||payload?.severity)?[payload]:payload?.items?(Array.isArray(payload.items)?payload.items:[payload.items]):[];
 const out=[];
 for(const a of list){
  if(!a||typeof a!=='object')continue;
  const baseLevel=normalizeLevel(String(a.level||a.color||a.severity||a.status||''));
  const subItems=Array.isArray(a.items)?a.items:(a.items&&typeof a.items==='object')?[a.items]:[null];
  for(const item of subItems){
   const level=normalizeLevel(String(item?.level||item?.severity||''))||baseLevel;
   if(!level)continue;
   const desc=String(item?.descriptionByLang?.SPANISH||item?.descriptionByLang?.es||item?.description?.es||item?.description||a.descriptionByLang?.SPANISH||a.description?.es||a.description||'').replace(/\s+/g,' ').trim();
   let onset=Date.parse(item?.from||item?.startDate||a.from||a.startDate||a.onset||a.initDate)/1000;
   let expires=Date.parse(item?.to||item?.endDate||a.to||a.endDate||a.expires||a.finishDate)/1000;
   if(!Number.isFinite(expires)){
    const win=euskalmetDayWindow(a,desc);
    if(win){if(!Number.isFinite(onset))onset=win.onset;expires=win.expires}
   }
   if(!Number.isFinite(expires)||expires<=now)continue;
   const zoneKey=String(a.zoneId||'').trim().toUpperCase();
   const area=String(a.nameByLanguage?.SPANISH||a.region?.es||a.zone?.es||EUSKALMET_ZONE_LABELS[zoneKey]||a.area||a.territory||'').trim();
   const zoneIds=[a.regionId,a.zoneId,a.territoryId].filter(Boolean).map(String);
   const cities=citiesFromZone(zoneIds,area);
   const targetCities=cities.length?cities:['vg','bi','ss'];
   const causeKey=String(item?.cause||a.cause||'').trim().toUpperCase();
   const event=EUSKALMET_CAUSES[causeKey]||String(item?.type?.es||item?.event?.es||item?.event||a.type?.es||a.event?.es||a.event||a.title?.es||'Fenómeno adverso').trim();
   out.push({
    id:['em',level,event,Math.round(onset||0),Math.round(expires),targetCities.join(',')].join('|'),
    level,
    event,
    headline:String(item?.title?.es||a.title?.es||a.headline||`Aviso ${level} por ${event.toLowerCase()}`).slice(0,180),
    description:desc.slice(0,280),
    area:area.slice(0,140),
    cities:targetCities,
    onset:Number.isFinite(onset)?onset:now,
    expires,
    source:'Euskalmet',
    url:'https://www.euskalmet.euskadi.eus/'
   })
  }
 }
 return out
}

export function dedupeWeatherAlerts(list,city=null,now=Date.now()/1000){
 const byKey=new Map();
 for(const a of list||[]){
  if(!a||!LEVEL_RANK[a.level]||!Number.isFinite(a.expires)||a.expires<=now)continue;
  if(city&&!a.cities?.includes(city))continue;
  const key=[a.level,a.event.toLowerCase(),Math.round(a.onset/600),Math.round(a.expires/600)].join('|');
  const prev=byKey.get(key);
  if(!prev)byKey.set(key,{...a,cities:[...(a.cities||[])]});
  else{
   const mergedCities=[...new Set([...(prev.cities||[]),...(a.cities||[])])];
   const prefer=a.source==='Euskalmet'&&prev.source!=='Euskalmet'?a:prev;
   const areas=[...new Set([prev.area,a.area].flatMap(s=>String(s||'').split(/,\s*/)).filter(Boolean))].join(', ');
   byKey.set(key,{...prefer,cities:mergedCities,area:areas.slice(0,140)})
  }
 }
 return [...byKey.values()].sort((a,b)=>(LEVEL_RANK[b.level]-LEVEL_RANK[a.level])||a.onset-b.onset)
}

export function activeWeatherAlerts(alerts,city,fromEpoch,toEpoch=fromEpoch){
 return dedupeWeatherAlerts(alerts,city,fromEpoch).filter(a=>a.onset<=toEpoch&&a.expires>=fromEpoch)
}

const madridClock=sec=>new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(sec*1000);

export function formatWeatherAlert(a){
 const until=Number.isFinite(a.expires)?' hasta las '+madridClock(a.expires):'';
 const phenomenon=a.event?a.event.toLowerCase():'tiempo adverso';
 return `Aviso ${a.level} por ${phenomenon}${until} · ${a.source}`
}

export function weatherAlertMargin(alerts){
 let max=0;
 for(const a of alerts||[])max=Math.max(max,a.level==='rojo'?8:a.level==='naranja'?6:a.level==='amarillo'?3:0);
 return max
}
