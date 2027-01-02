import {interleave} from './transit-groups.js';
import {icon} from './icons.js';
import {esc} from './directory.js';
import {project} from './network.js';
import {readPosition,mapImprecise} from './map-position.js';
import {townCentre,codes,town} from './territory.js';
import {local} from './realtime.js';
import {forecast,weatherAt,weatherName} from './context.js';
import {operatorLive,updateRow,eta,status} from './link-live.js';
import {layers,layerSelection,brand,locations,ageOK,photoAge,readLayer,filterLayer,terminals} from './layers28.js';
import {activeWeatherAlerts,formatWeatherAlert} from './weather-alerts.js';
import {fetchHealth,nearbyHealth,dutyLink,formatPhone} from './health-data.js';
import {categories as svcCategories,nearbyServices as buildOsmServices} from './service-data.js';
const $=id=>document.getElementById(id);
const show=(id,on)=>$(id).hidden=!on;
const press=(b,yes)=>b.setAttribute('aria-pressed',String(yes));
const now=()=>Date.now()/1000;
const clock=(t,dated=false)=>new Date(t*1000).toLocaleString('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',...(dated?{day:'2-digit',month:'2-digit',year:'numeric'}:{})});
const km=m=>m>=1000?(m/1000).toFixed(1).replace('.',',')+' km':Math.round(m)+' m';
const wt=w=>w?.code===0?'sun':w?.mm>0||w?.code>=51?'rain':'cloud';
const unit=(n,u)=>Number.isFinite(n)?Math.round(n)+u:'—';
const hm=t=>[Math.floor(t/3600)%24,Math.floor(t/60)%60].map(n=>String(n).padStart(2,'0')).join(':');
const timeAt=w=>{const t=local();return weatherAt(w,t.day,t.time)};
const feed=(city,kind)=>'/api/metro/'+city+'/'+kind;
const read=async url=>{
 const r=await fetch(url,{cache:url.startsWith('/api/')?'no-store':'default',signal:AbortSignal.timeout(17500)});
 if(!r.ok||!r.headers.get('content-type')?.includes('json'))throw Error();
 return r.json()
};
const sources={
 bi:'https://www.geobilbao.eus/',ss:'https://www.donostia.eus/datosabiertos/catalogo/taxi',
 gv:'https://apps.trafikoa.euskadi.eus/lfr/web/trafikoa/camaras-trafiko',df:'https://www.bizkaimove.eus/',
 tr:'https://www.trafikoa.euskadi.eus/',parks:'https://www.donostia.eus/geozerbitzuak/rest/services/ext/TRANSPORTE/MapServer/43'
};
const link=(text,url)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${esc(text)} ↗</a>`;
function credit(c,k,w,alerts=[]){
 const city=link(brand('pk',c),c==='bi'?sources.bi:k==='parking'?sources.parks:sources.ss);
 if(k==='camera')return (c==='bi'?city+' · '+link('Bizkaimove',sources.df)+' · ':'')+link('Trafikoa',sources.gv)+'<br>Fotos periódicas. Solo se consulta la cámara que abras.';
 if(k==='taxi')return city+' · Paradas oficiales. No se publica la cola de taxis.';
 if(k==='bike')return 'GBFS · '+(c==='bi'?link('BilbaoBizi','https://bilbao.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json')+' · '+link('BizkaiBizi','https://gbfs.nextbike.net/maps/gbfs/v2/nextbike_bw/gbfs.json'):link('dBizi','https://sansebastian.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json'))+'<br>Actualización cada 45 s. Se ocultan recuentos de más de 5 min.';
 if(k==='incident')return link('Ayuntamiento de '+codes[c],c==='bi'?'https://www.bilbao.eus/':'https://www.donostia.eus/')+' · '+link('Trafikoa',sources.tr)+'<br>Avisos de hoy y tráfico del entorno. Las obras pueden tener un horario limitado.';
 if(k==='pharmacy'){const d=dutyLink(c);return link('Directorio de farmacias · Open Data Euskadi','https://opendata.euskadi.eus/')+' · '+link(d.label,d.url)+'<br>Los turnos de guardia oficiales se consultan en el colegio provincial.'}
 if(k==='dea')return link('Registro Vasco de DEA · Dpto. de Salud','https://opendata.euskadi.eus/catalogo/-/registro-vasco-de-desfibriladores/')+'<br>Actualización mensual. Ante una emergencia llama al 112.';
 if(k==='services')return link('OpenStreetMap · ODbL','https://www.openstreetmap.org/copyright')+'<br>Fuentes de agua, aseos públicos, ascensores, plazas PMR y puntos de recarga.';
 if(k==='weather'){
  const base=w?.source==='AEMET'?link('AEMET','https://www.aemet.es/')+' · Predicción municipal':link('Open-Meteo','https://open-meteo.com/')+' · Previsión horaria local';
  const warnSrc=alerts[0]?.source==='Euskalmet'?link('Euskalmet','https://www.euskalmet.euskadi.eus/'):link('Avisos AEMET','https://www.aemet.es/es/eltiempo/prediccion/avisos?k=pva');
  return base+' · '+warnSrc
 }
 if(k==='rail')return 'Renfe · Cercanías, media y larga distancia. Comprueba el andén en Adif.';
 if(k==='air')return 'Moveuskadi · Horarios de autobús. Consulta los vuelos en Aena.';
 return city+' · '+(c==='bi'?'Rotación y uso mixto. La fuente facilita plazas libres sin hora de medición.':'Se ocultan recuentos de más de 15 min.')
}
function weatherCard(city,w,alerts=[]){
 const {day,time}=local(),cur=weatherAt(w,day,time);
 const moreBtn=`<button type="button" class="wxOpenBtn" data-action="forecast" aria-haspopup="dialog">${icon('cloud',17)}Previsión 7 días · Euskalmet</button>`;
 const banners=alerts.map(a=>`<div class="wxAlert" data-level="${esc(a.level)}"><b>${icon('warning',16)} ${esc(formatWeatherAlert(a))}</b>${a.description?`<small>${esc(a.description)}</small>`:''}${a.url?'<small>'+link('Boletín oficial',a.url)+'</small>':''}</div>`).join('');
 if(!cur)return moreBtn+banners;
 const series=Array.from({length:8},(_,i)=>weatherAt(w,day,time+i*3600));
 const next=series.slice(0,3).filter(Boolean);
 const tip=next.some(h=>h.code>=95)?'Se prevén tormentas. Prioriza trayectos con espera a cubierto.':
  next.some(h=>h.gust>=50)?'Se esperan rachas fuertes. Valora viajar en transporte público.':
  next.some(h=>h.mm>=.2||h.prob>=60)?'Lluvia probable. Reduce los tramos a pie y deja margen para los transbordos.':
  next.some(h=>h.temp<=2)?'Temperatura baja. Deja margen para los tramos a pie.':'Consulta la previsión de la hora a la que volverás antes de elegir la bici.';
 return `${moreBtn}${banners}<article class="weather28">
  <div class="temp28">${icon(wt(cur),43)}<strong>${unit(cur.temp,'°')}</strong><span>${codes[city]}<b>${weatherName(cur)}</b></span></div>
  <div class="metrics28"><div>Precipitación<b>${cur.mm!=null?cur.mm+' mm':'—'}</b></div><div>Viento<b>${unit(cur.wind,' km/h')}</b></div><div>Rachas<b>${unit(cur.gust,' km/h')}</b></div></div>
  <p>${tip}</p></article><h3 class="sub28">Próximas horas</h3>${series.map((h,i)=>h?`<div class="hour28"><b>${i?hm((Math.floor(time/3600)+i)*3600):'Ahora'}</b>${icon(wt(h),18)}<span>${weatherName(h)}</span><b>${unit(h.temp,'°')}</b><em>${h.prob!=null?unit(h.prob,' %'):h.mm!=null?h.mm+' mm':'—'}</em></div>`:'').join('')}<p class="fine">La última columna indica probabilidad de precipitación o cantidad prevista en mm.</p>`
}
const shortInfo=p=>p.kind==='camera'?[p.sub,p.road].filter(Boolean).join(' · '):p.kind==='taxi'?p.hours||p.area||p.sub:p.kind==='bike'?p.sub+(p.src==='bw'&&p.area?' · '+p.area:''):p.kind==='incident'?p.category+' · '+p.sub:['pharmacy','dea','services'].includes(p.kind)?(p.sub||p.category||''):p.capacity?p.capacity+' plazas':'Rotación';
function detail(p){
 const stamp=p.at&&Number.isFinite(p.at)?(p.queried?'Consulta ':'Lectura ')+clock(p.at,now()-p.at>86400):'';
 const fields=p.kind==='parking'?[['Libres',p.value??'—'],['Capacidad',p.capacity||'—']]:p.kind==='bike'?[['Bicis',p.bikes??'—'],['Huecos',p.docks??'—']]:[];
 const facts=p.kind==='incident'?[p.detail,p.end&&'Hasta el '+p.end.split('-').reverse().join('/')]:
 p.kind==='taxi'?[p.hours?'Horario '+p.hours:'Parada de taxi',p.capacity&&p.capacity+' plazas teóricas','Sin información de taxis en espera.']:
 p.kind==='parking'?[p.sub,stamp,p.queried&&p.value!=null?'Sin hora de medición':'',p.value==null?'Sin recuento reciente':'']:
 p.kind==='bike'?[p.sub,stamp,p.value==null?p.badge:'']:
 ['pharmacy','dea','services'].includes(p.kind)?[p.sub]:[p.sub,p.road,p.detail];
 const terminal=['air','rail'].includes(p.kind);
 return `<div class="head28"><span>${icon(p.ico,18)}${esc(p.kind==='incident'||p.kind==='services'?p.category||layers[p.kind][0]:layers[p.kind][0])}</span>${terminal?'':'<button aria-label="Cerrar ficha" data-action="close">×</button>'}</div>
 <h2>${esc(p.name)}</h2>
 ${fields.length?`<div class="metrics28">${fields.map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')}</div>`:''}
 <p>${esc(facts.filter(Boolean).join(' · '))}</p>
 ${p.phone?`<p><a class="svcCall" href="tel:${esc(p.phone)}">${icon('phone',16)} Llamar · ${esc(formatPhone(p.phone))}</a></p>`:''}
 ${p.kind==='dea'?'<p class="envNote">En emergencia llama al <a href="tel:112">112</a>. Registro Vasco de DEA (actualización mensual, Dpto. de Salud).</p>':''}
 ${p.kind==='camera'?`<button class="camera28" data-action="enlarge" aria-label="Ampliar fotografía" disabled><img id="photo28" hidden alt="Cámara de ${esc(p.name)}"><span>${icon('full',19)}</span></button><div class="caption28"><span id="photoState28" role="status">Consultando la cámara…</span><button data-action="photo" aria-label="Actualizar foto">${icon('restart',17)}</button></div>`:''}
 ${p.kind==='incident'?'':`<div class="actions28"><button data-action="target">${icon('directions',17)}Cómo llegar</button><button data-action="origin">Salir desde aquí</button></div>`}
 ${p.url&&['pharmacy','dea','services'].includes(p.kind)?`<div class="official28">${link(p.urlLabel||'Ficha oficial',p.url)}</div>`:''}
 ${terminal?`<div class="official28">${p.kind==='rail'?link('Panel oficial de Adif','https://www.adif.es/w/'+(p.id==='05451'?'05451-bilbao-concordia':p.c==='bi'?'13200-bilbao-abando-i-p':'11511-donostia-s-sebastian')):link('Accesos · Aena','https://www.aena.es/es/'+(p.c==='bi'?'bilbao':'san-sebastian')+'/como-llegar/autobus.html')+' · '+link('Vuelos','https://www.aena.es/es/infovuelos.html')}</div>`:''}`
}
export function mobility({paint,focus,center,fit,showPanel,plan,transit}){
 const pinKinds=Object.keys(layers).filter(k=>k!=='weather');
 const enabled=new Set(),feeds=new Map();
 let frameCache=null;
 const feedKeys=['parking','bike','incident'];
 function stateFor(k){
  if(!feeds.has(k))feeds.set(k,{due:0,waiting:false,data:null,error:''});
  return feeds.get(k)
 }
 function updateButtons(){
  for(const b of $('grid28').querySelectorAll('[data-pin]')){
   b.setAttribute('aria-checked',String(enabled.has(b.dataset.pin)))
  }
  const total=enabled.size;
  $('mobCount30').textContent=total||'';$('mobCount30').hidden=!total;
  $('clearLayers30').disabled=!total;$('allLayers30').disabled=total===pinKinds.length;
  $('quickMob').setAttribute('aria-label',total?'Capas de movilidad · '+total+' activas':'Capas de movilidad');
  $('quickMob').classList.toggle('hasLayers',!!total);
  $('layerCounter30').textContent=total?total+' de '+pinKinds.length+' capas':'Capas del mapa';
 }
 function invalidate(){
  frameCache=null;paint()
 }
 function rememberLayers(){
  try{localStorage.setItem('v3-layers-'+city,JSON.stringify([...enabled]))}catch{}
 }
 function toggleLayers(keys,on){
  for(const k of keys)if(pinKinds.includes(k))on?enabled.add(k):enabled.delete(k);
  updateButtons();url();rememberLayers();
  invalidate();
  if(on)for(const k of keys){
   if(feedKeys.includes(k))refreshPins(k);
   ensureLayerData(k)
  }
 }
 async function refreshPins(k,force=false){
  const state=stateFor(k),r=rev;
  if(state.waiting||!force&&now()<state.due)return;
  state.waiting=true;
  if(kind===k){busy=true;render()}
  try{
   const data=await read(feed(city,k));
   if(r!==rev)return;
   if(!ageOK(data.stamp,now(),k==='incident'?540:180))throw Error();
   state.data=data;state.error=''
  }catch{
   state.error='Sin conexión con la fuente. '+(state.data?'Se ocultan los datos al caducar.':'Vuelve a intentarlo en unos instantes.')
  }finally{
   state.waiting=false;state.due=now()+(state.error?30:k==='incident'?90:45);
   if(r===rev){
    if(kind===k){busy=false;live=state.data;msg=state.error;render()}
    else if(enabled.has(k))invalidate()
   }
  }
 }
 let city='',kind='',catalogue=[],healthItems=[],serviceItems=[],live=null,report=null,wxAlerts=[],weatherStamp=0,forecastBusy=false,forecastError=false;
 let point=null,rows=[],ref=null,provider='',available=false,returning=false,msg='',busy=false,catalogueFail=false,catalogueBusy=false;
 let healthBusy=false,healthFail=false,servicesBusy=false,servicesFail=false;
 let rev=0,serial=0,next=0,nextWeather=0,limit=35,key='',prevKind='parking';
 let photoURL='',photoToken=0,photoStamp='',photoWhen=0,photoBusy=false,photoDue=0,photoError=false;
 let suburban=true,terminalId='',board,rt,worker,dir='salidas',boardDay,trainDue=0;
 const panel=$('mobility28'),query=$('query28'),sky=$('sky28'),detailEl=$('detail28');
 const zoom=document.createElement('dialog');zoom.className='zoom28';
 zoom.innerHTML='<form method="dialog"><button aria-label="Cerrar foto">×</button></form><img alt=""><p></p>';
 document.body.append(zoom);
 const isHub=()=>kind==='rail'||kind==='air',dynamic=()=>['bike','parking','incident'].includes(kind);
 function boardCard(){
  const rail=kind==='rail',dep=dir==='salidas';
  const options=rail?['Salidas','Llegadas']:['Desde el aeropuerto','Hacia el aeropuerto'];
  const heading=rail?(suburban&&point?.key?esc(point.name)+' · Hoy':'Trenes de hoy'):city==='bi'?'A3247 · Bilbao ↔ Loiu':'BI01 · Donostia ↔ Hondarribia';
  const start=(rail?`<div class="dirs28 switch29"><button data-rail="local" aria-pressed="${suburban}">Cercanías</button><button data-rail="long" aria-pressed="${!suburban}">Media y larga distancia</button></div>`:'')+`<h3 class="sub28">${heading}</h3><div class="dirs28">${options.map((t,i)=>`<button data-dir="${i?'llegadas':'salidas'}" aria-pressed="${i?!dep:dep}">${t}</button>`).join('')}</div>`;
  if(!board)return start+'<p class="fine">'+(busy?'Consultando horarios…':'Sin panel disponible. Consulta el enlace oficial.')+'</p>';
  const list=board[dir].filter(r=>!r.stationId||r.stationId===point?.id).map(r=>rail?(suburban?(r.stamp&&now()-r.stamp>180?{...r,delay:null}:r):updateRow(r,rt)):r).filter(r=>eta(r)>=local().time-45).sort((a,b)=>eta(a)-eta(b));
  const results=list.slice(0,limit).map(r=>`<div class="train28"><strong>${hm(eta(r))}</strong><span>${esc(r.name)}<small>${esc(r.code)} · ${rail?esc(status(r)):'Horario de salida'}</small></span>${r.station?`<a href="/viaje.html?ciudad=${city}&amp;linea=${r.code}" aria-label="Ver ${r.code} en 3D">Mapa</a>`:''}</div>`).join('');
  return start+(results||'<p class="fine">Sin más servicios publicados para hoy.</p>')+(list.length>limit?'<button data-action="more" class="more28">Más horarios</button>':'')
 }
 async function delays(){
  const n=serial;trainDue=now()+45;
  const data=await operatorLive('rail').catch(()=>null);
  if(n===serial){rt=data;render()}
 }
 function loadBoard(refresh=false){
  if(kind==='rail'&&suburban){
   if(!refresh||!worker){
    worker?.terminate();boardDay=local().day;board=null;busy=true;render();
    const w=worker=new Worker('/travel-worker.js',{type:'module'});
    w.onmessage=e=>{if(worker===w){busy=false;board=e.data;render()}};
    w.onerror=()=>{if(worker===w){w.terminate();worker=board=null;busy=false;render()}}
   }
   trainDue=now()+30;
   worker.postMessage({kind:'localBoard',city,day:boardDay});return
  }
  worker?.terminate();boardDay=local().day;board=null;busy=true;render();
  if(kind==='rail')delays();
  const w=worker=new Worker('/board28.js',{type:'module'});
  const finish=data=>{
   if(worker!==w)return;
   w.terminate();worker=null;busy=false;board=data;render()
  };
  w.onmessage=e=>finish(e.data);w.onerror=()=>finish(null);
  w.postMessage({city,kind,day:boardDay});setTimeout(()=>{if(worker===w)finish(null)},32000)
 }
 function release(){
  photoToken++;zoom.close();zoom.querySelector('img').removeAttribute('src');
  if(photoURL)URL.revokeObjectURL(photoURL);
  photoURL=photoStamp='';photoWhen=photoDue=0;photoBusy=photoError=false;key=''
 }
 function photoStatus(){
  const el=$('photoState28');if(!el)return;
  const age=photoAge(photoStamp,now());
  const s=!photoURL?photoBusy?'Consultando la cámara…':'Imagen no disponible. Prueba otra cámara.':
   (photoError?'Última foto. Falló la actualización. ':'')+(age==='unknown'?'Consulta '+clock(photoWhen)+' · Sin hora de captura':
    (age==='old'?'Imagen antigua · ':'Actualizada ')+clock(Date.parse(photoStamp)/1000,age==='old'));
  el.textContent=s;el.classList.toggle('warn',photoError||age==='old');
  zoom.querySelector('p').textContent=point.name+' · '+s
 }
 async function loadPhoto(){
  if(!point||kind!=='camera'||photoBusy)return;
  const id=++photoToken;
  photoBusy=true;photoStatus();
  try{
   const r=await fetch(feed(city,'camera/'+point.id),{cache:'no-store',signal:AbortSignal.timeout(14500)});
   if(!r.ok||!r.headers.get('content-type')?.startsWith('image/'))throw Error();
   const blob=await r.blob();if(id!==photoToken)return;
   const url=URL.createObjectURL(blob),test=new Image();test.src=url;
   try{await test.decode()}catch{URL.revokeObjectURL(url);throw Error()}
   if(id!==photoToken){URL.revokeObjectURL(url);return}
   const old=photoURL;photoURL=url;photoWhen=now();photoStamp=r.headers.get('last-modified')||'';photoError=false;
   const img=$('photo28');img.width=test.naturalWidth;img.style.aspectRatio=test.naturalWidth+' / '+test.naturalHeight;
   img.src=url;img.hidden=false;img.parentElement.disabled=false;
   if(!old){const a=detailEl.getBoundingClientRect(),b=$('scr').getBoundingClientRect();
    if(a.top<b.bottom&&a.top>b.top&&a.bottom>b.bottom)$('scr').scrollTop+=a.top-b.top-8
   }
   zoom.querySelector('img').src=url;if(old)URL.revokeObjectURL(old)
  }catch{if(id===photoToken)photoError=true}
  finally{if(id===photoToken){photoBusy=false;photoDue=now()+60;photoStatus()}}
 }
 const activeWx=()=>activeWeatherAlerts(wxAlerts,city,now(),now()+6*3600);
 function renderSky(){
  if(!city)return;
  const w=timeAt(report),alerts=activeWx();
  sky.innerHTML=icon(wt(w),18)+(w?unit(w.temp,'°')+' <span>Tiempo</span>':'Tiempo')+(alerts.length?' <b aria-hidden="true">!</b>':'');
  sky.classList.toggle('hasWxAlert',alerts.length>0);
  sky.title=alerts.length?formatWeatherAlert(alerts[0])+' · Ver previsión':w?weatherName(w)+' · Ver previsión':'Ver previsión';
  sky.setAttribute('aria-label',sky.title);
  if(kind==='weather')render()
 }
 async function weather(){
  if(!city||forecastBusy)return;
  const r=rev,target=city;forecastBusy=true;
  try{
   const [wRes,aRes]=await Promise.allSettled([read(feed(target,'weather')),read('/api/weather/alerts/'+target)]);
   if(r!==rev)return;
   if(aRes.status==='fulfilled'&&Array.isArray(aRes.value?.alerts))wxAlerts=aRes.value.alerts;
   if(wRes.status!=='fulfilled')throw Error();
   const data=forecast(wRes.value);
   if(!timeAt(data))throw Error();
   report=data;weatherStamp=now();forecastError=false
  }catch{if(r===rev)forecastError=true}
  finally{
   if(r===rev){forecastBusy=false;nextWeather=now()+(forecastError?90:600);renderSky();if(kind!=='weather')paint()}
  }
 }
 async function directory(){
  if(!city||catalogueBusy||catalogue.length)return;
  const r=rev;catalogueBusy=true;catalogueFail=false;
  try{
   const data=await read('/data/mobility-'+city+'.json');
   if(r===rev)catalogue=locations(city,data)
  }catch{if(r===rev)catalogueFail=true}
  finally{if(r===rev){catalogueBusy=false;if(kind)render();else invalidate()}}
 }
 async function loadHealthLayer(){
  if(!city||healthBusy||healthItems.length)return;
  const r=rev,target=city;healthBusy=true;healthFail=false;
  if(kind==='pharmacy'||kind==='dea')render();
  try{
   const hd=await fetchHealth(target);
   if(r!==rev)return;
   if(!hd?.rows)throw Error();
   healthItems=nearbyHealth(hd,target,townCentre(target)).map(row=>{
    const p=row.place;
    return {id:'h-'+p.service,kind:row.kind,src:'health',c:target,name:row.title||p.name,x:p.x,z:p.z,sub:p.sub,area:'',ico:p.ico,phone:p.phone||'',schedule:p.schedule||'',url:p.url,urlLabel:p.urlLabel,duty:p.duty,q:row.query}
   })
  }catch{if(r===rev)healthFail=true}
  finally{if(r===rev){healthBusy=false;if(kind==='pharmacy'||kind==='dea')render();else invalidate()}}
 }
 async function loadServicesLayer(){
  if(!city||servicesBusy||serviceItems.length)return;
  const r=rev,target=city;servicesBusy=true;servicesFail=false;
  if(kind==='services')render();
  try{
   const data=await read('/data/services-'+target+'.json');
   if(r!==rev)return;
   serviceItems=buildOsmServices(data,target,townCentre(target)).map(row=>{
    const p=row.place;
    return {id:'sv-'+p.service,kind:'services',cat:row.kind,src:'osm',c:target,name:p.name,x:p.x,z:p.z,sub:p.sub||row.label,category:row.label,area:'',ico:p.ico,url:p.url,urlLabel:'Ficha en OpenStreetMap',q:row.query}
   })
  }catch{if(r===rev)servicesFail=true}
  finally{if(r===rev){servicesBusy=false;if(kind==='services')render();else invalidate()}}
 }
 function ensureLayerData(k){
  if(k==='pharmacy'||k==='dea')loadHealthLayer();
  else if(k==='services')loadServicesLayer()
 }
 const sourceCatalogue=k=>['rail','air'].includes(k)?terminals(city):['pharmacy','dea'].includes(k)?healthItems:k==='services'?serviceItems:catalogue;
 async function reload(){
  if(!kind)return;
  if(isHub())return loadBoard();
  if(kind==='weather')return weather();
  if(kind==='pharmacy'||kind==='dea'){healthItems=[];return loadHealthLayer()}
  if(kind==='services'){serviceItems=[];return loadServicesLayer()}
  directory();
  if(kind==='camera')return loadPhoto();
  if(dynamic())return refreshPins(kind,true)
 }
 function frame(){
  if(!enabled.size)return null;
  if(frameCache)return frameCache;
  const keys=[...enabled].sort((a,b)=>Number(b===kind)-Number(a===kind));
  const buckets=keys.map(k=>k===kind?rows:readLayer(city,k,sourceCatalogue(k),stateFor(k).data,now(),ref||townCentre(city)));
  return frameCache={points:interleave(buckets),selected:enabled.has(kind)?point:null,active:keys}
 }
 function fitPoints(){if(rows.length)fit(rows.map(p=>[p.x,p.z]));else center()}
 function position(){
  if(point)return focus(point,16,850);
  if(city==='ss'&&kind==='camera'&&rows.length){
   const around=townCentre(city);
   const nearby=rows.filter(p=>Math.hypot(p.x-around.x,p.z-around.z)<3650);
   if(nearby.length)return fit([around,...nearby].map(p=>[p.x,p.z]))
  }
  center()
 }
 function choose(p){
  if(!p?.kind||!pinKinds.includes(p.kind))return;
  if(kind!==p.kind)change(p.kind);
  else if(!enabled.has(kind))toggleLayers([kind],true);
  if(point?.id!==p.id)release();
  if(p.kind==='rail')terminalId=p.id;
  point=p;showPanel();render();focus(p,16,850);
  const a=detailEl.getBoundingClientRect(),b=$('scr').getBoundingClientRect();
  if(a.bottom>b.bottom-15||a.top<b.top)$('scr').scrollTop+=a.top-b.top-8;
  if(kind==='camera'&&!photoURL)loadPhoto()
 }
 function controls(){
  const numeric=['bike','parking'].includes(kind),providers=kind==='bike'&&city==='bi'?['bi','bw']:kind==='camera'&&city==='bi'?['ay','df','gv']:kind==='incident'?['ct','tr']:[];
  const button=(code,label,pressed)=>`<button data-option="${code}" aria-pressed="${pressed}">${label}</button>`;
  const svcFilter=kind==='services'?`<select aria-label="Filtrar por tipo de servicio"><option value="">Todos los servicios</option>${Object.entries(svcCategories).map(([k,[label]])=>`<option value="${k}" ${k===provider?'selected':''}>${esc(label)}</option>`).join('')}</select>`:'';
  $('options28').innerHTML=(kind==='bike'?button('take','Recoger',!returning)+button('give','Devolver',returning):'')+
   (numeric?button('free',kind==='parking'?'Con plazas':'Disponibles',available):'')+
   svcFilter+
   (providers.length?`<select aria-label="Filtrar por fuente"><option value="">${kind==='bike'?'Ambas redes':'Todas las fuentes'}</option>${providers.map(k=>`<option value="${k}" ${k===provider?'selected':''}>${brand(k,city)}</option>`).join('')}</select>`:'');
  $('options28').hidden=!$('options28').innerHTML;
  press($('near28'),!!ref)
 }
 function warning(text){$('warning28').textContent=text;show('warning28',!!text)}
 function render(){
  if(!kind)return;
  frameCache=null;
  const wet=kind==='weather',hub=isHub(),numeric=['bike','parking'].includes(kind);
  const isHealth=kind==='pharmacy'||kind==='dea',isSvc=kind==='services';
  const all=readLayer(city,kind,sourceCatalogue(kind),live,now(),ref||townCentre(city),returning);
  rows=filterLayer(all,query.value,provider,available);
  if(hub){
   if(kind==='rail'&&suburban&&board?.stations?.length)rows=board.stations.map(s=>({...rows[0],...s,detail:s.id==='05451'?'C4 · C5':s.id==='13200'?'C1 · C2 · C3':'C1 · Atotxa'}));
   point=rows.find(p=>p.id===terminalId)||rows[0]
  }
  else if(point){
   const fresh=all.find(p=>p.id===point.id);
   if(!fresh)release();
   point=fresh||null
  }
  const timed=live&&ageOK(live.stamp,now(),kind==='incident'?540:180);
  const known=rows.filter(p=>p.value!=null).length;
  const loadingExtra=isHealth&&healthBusy&&!healthItems.length||isSvc&&servicesBusy&&!serviceItems.length;
  const state=hub?(busy?'Consultando servicios…':kind==='rail'?(suburban?'Renfe · Cercanías':'Renfe · Media y larga distancia')+(board?.backup?' · Copia local':''):'Autobús del aeropuerto · Horarios'):
   wet?(report?'Previsión · '+clock(weatherStamp):forecastBusy?'Consultando previsión…':'Sin previsión disponible'):
   (loadingExtra||catalogueBusy&&!catalogue.length&&!isHealth&&!isSvc&&kind!=='incident'||dynamic()&&busy&&!live)?'Consultando datos…':
   rows.length+' '+(rows.length===1?{bike:'estación',parking:'aparcamiento',taxi:'parada',camera:'cámara',incident:'aviso',pharmacy:'farmacia',dea:'desfibrilador',services:'servicio'}:{bike:'estaciones',parking:'aparcamientos',taxi:'paradas',camera:'cámaras',incident:'avisos',pharmacy:'farmacias',dea:'desfibriladores',services:'servicios'})[kind]+
   (numeric?' · '+known+' con datos':'')+(timed?' · '+clock(live.stamp):'');
  $('state28').textContent=state;
  show('reload28',dynamic()||wet||hub||catalogueFail||isHealth&&healthFail||isSvc&&servicesFail);
  $('reload28').disabled=wet?forecastBusy:busy;
  const missing=live?.missing?.map(k=>brand(k,city)).join(' y ');
  warning(wet?(forecastError?'No se ha podido renovar la previsión.':''):hub?'':
   isHealth&&healthFail?'No se ha podido consultar el registro oficial de Salud.':
   isSvc&&servicesFail?'No se ha podido cargar el catálogo de servicios urbanos.':
   catalogueFail&&!isHealth&&!isSvc&&kind!=='incident'?'No se ha podido abrir el catálogo de puntos.':msg||
   (missing?'Sin respuesta de '+missing+'. Cobertura parcial.':live?.partial?'Trafikoa solo ofrece avisos recientes.':live&&!timed?'Lecturas pendientes de actualización.':''));
  $('mapKey28').innerHTML=icon(layers[kind][1],17)+`<b>${esc(wet?sky.textContent+' · '+weatherName(timeAt(report)):kind==='bike'?returning?'Huecos libres':'Bicis disponibles':kind==='parking'?'Plazas libres':layers[kind][0])}</b>`+(numeric?'<i></i> Sin dato':'');
  const wx=wet?activeWx():[];
  if(wet||hub)$('list28').innerHTML=hub?boardCard():weatherCard(city,report,wx);
  else{
   const displayed=rows.slice(0,limit);
   $('list28').innerHTML=(rows.length?`<div class="order28">${ref?'Cerca de mí':'Desde el centro'} · en línea recta</div>`:'')+
    displayed.map((p,i)=>`<button class="place28" data-pos="${i}" style="--pt:${p.tint}" aria-pressed="${p.id===point?.id}">
     <span class="ico28">${icon(p.ico,19)}</span><span class="name28"><b>${esc(p.name)}</b><small>${km(p.dist)} · ${esc(shortInfo(p))}</small></span>
     ${p.badge?`<span class="badge28">${esc(p.badge)}</span>`:'<span class="arrow28">›</span>'}</button>`).join('')+
    (rows.length>limit?`<button data-action="more" class="more28">Ver más · ${rows.length-limit} restantes</button>`:'')+
    (!rows.length&&!busy&&!loadingExtra&&!catalogueBusy&&!msg&&!catalogueFail?`<p class="fine">${query.value||provider||available?'Ningún resultado con estos filtros.':'Sin puntos disponibles para esta zona.'}</p>`:'')
  }
  show('detail28',!!point);
  if(point&&(kind!=='camera'&&!hub||key!==point.id)){const chooseTerminal=hub&&rows.length>1?'<div class="dirs28 switch29">'+rows.map(s=>`<button data-station="${esc(s.id)}" aria-pressed="${s.id===point.id}">${esc(s.name.replace('Bilbao ',''))}<br>${esc(s.detail)}</button>`).join('')+'</div>':'';
   detailEl.innerHTML=chooseTerminal+detail(point);key=point.id}
  if(!point)detailEl.replaceChildren();
  $('credits28').innerHTML=credit(city,kind,report,wx);
  paint()
 }
 function url(c=city){
  const u=new URL(location.href);
  if(u.searchParams.get('ciudad')!==c){u.searchParams.delete('linea');u.searchParams.delete('lineas');u.searchParams.delete('zona')}
  u.searchParams.set('ciudad',c);
  if(kind)u.searchParams.set('capa',kind);else u.searchParams.delete('capa');
  if(enabled.size)u.searchParams.set('capas',[...enabled].join(','));else u.searchParams.delete('capas');
  history.replaceState(null,'',u)
 }
 function change(k,initial=false,activate=true){
  if(!city)return;
  release();serial++;kind=Object.hasOwn(layers,k)?k:'';
  worker?.terminate();worker=rt=board=null;dir='salidas';suburban=true;terminalId='';
  if(kind)prevKind=kind;
  if(activate&&pinKinds.includes(kind)&&!enabled.has(kind)){
   enabled.add(kind);if(!initial)rememberLayers()
  }
  frameCache=null;updateButtons();
  provider=msg=query.value='';available=returning=busy=false;point=live=null;rows=[];limit=isHub()?8:35;next=0;
  if(dynamic()){const state=stateFor(kind);live=state.data;busy=state.waiting;msg=state.error}
  panel.hidden=!kind;show('transport27',!kind);show('sources26',!kind);show('legend27',!kind);show('mapKey28',!!kind);
  for(const b of $('mode28').children)press(b,b.dataset.mode===(kind?'mobility':'transit'));
  for(const b of $('grid28').querySelectorAll('[data-layer]'))press(b,b.dataset.layer===kind);
  url();$('scr').scrollTop=0;
  if(!kind){if(!initial)transit();return}
  const [label,,color]=layers[kind];
  panel.style.setProperty('--ac',color);
  $('mapKey28').style.setProperty('--ac',color);
  show('filter28',kind!=='weather'&&!isHub());
  query.placeholder=({bike:'Estación, barrio o red',taxi:'Calle o parada',camera:'Cámara, vía o municipio',incident:'Carretera, obra o zona',parking:'Buscar aparcamiento',pharmacy:'Farmacia, calle o barrio',dea:'Centro, calle o desfibrilador',services:'Fuente, aseo, ascensor, PMR o recarga'})[kind]||'';
  query.setAttribute('aria-label','Buscar en '+label);
  ensureLayerData(kind);
  controls();render();
  if(dynamic())refreshPins(kind);
  else if(kind!=='weather'||!report)reload()
 }
 function showLayer(k,subCat=''){
  if(!city||!Object.hasOwn(layers,k))return;
  change(k,false,true);
  if(subCat&&k==='services'){provider=subCat;controls();render()}
  position()
 }
 function stop(){
  rev++;serial++;release();worker?.terminate();worker=null;
  enabled.clear();feeds.clear();frameCache=null;
  city=kind='';point=report=ref=live=null;wxAlerts=[];rows=[];catalogue=[];healthItems=[];serviceItems=[];
  catalogueBusy=catalogueFail=healthBusy=healthFail=servicesBusy=servicesFail=forecastBusy=forecastError=busy=false;
  sky.classList.remove('hasWxAlert');
  show('mode28',false);show('sky28',false);show('mobility28',false);show('mapKey28',false);
  show('legend27',true);show('transport27',true);show('sources26',true);
  $('list28').replaceChildren();detailEl.replaceChildren()
 }
 function open(c,initial=''){
  if(!['ss','bi'].includes(c)){url(c);return}
  city=c;show('mode28',true);show('sky28',true);renderSky();
  const params=new URLSearchParams(location.search);
  prevKind='parking';
  let remembered=[];
  try{remembered=JSON.parse(localStorage.getItem('v3-layers-'+c)||'[]')}catch{}
  const {shared,keys}=layerSelection(c,params,remembered);
  for(const k of keys)enabled.add(k);
  weather();directory();change(initial,true,!shared);
  for(const k of enabled){
   if(feedKeys.includes(k))refreshPins(k);
   ensureLayerData(k)
  }
 }
 function tick(){
  if(!city||document.hidden)return;
  if(now()>=nextWeather)weather();
  if(report&&now()-weatherStamp>3600){report=null;renderSky();paint()}
  for(const k of feedKeys)if(k===kind||enabled.has(k))refreshPins(k);
  if(enabled.size){frameCache=null;paint()}
  if(!kind)return;
  if(isHub()){
   if(boardDay!==local().day)return loadBoard();
   if(now()>=trainDue){if(kind==='rail'&&suburban)loadBoard(true);else if(kind==='rail')delays();else{trainDue=now()+45;render()}}
   return
  }
  if(kind==='camera'&&point){if(now()>=photoDue)loadPhoto();else photoStatus()}
  if(dynamic()){
   if(live&&rows.some(r=>r.value!=null&&!ageOK(r.at,now(),kind==='bike'?300:r.queried?180:900))||kind==='incident'&&rows.length&&!ageOK(live?.stamp,now(),540))render()
  }
 }
 function filter(move=true){
  release();point=null;limit=35;controls();render();
  if(move&&(query.value||provider)&&rows.length)fitPoints();
  else if(move&&!query.value&&!provider)position()
 }
 panel.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.pin){const k=b.dataset.pin;toggleLayers([k],!enabled.has(k));return}
  if(b.id==='allLayers30'||b.id==='clearLayers30'){toggleLayers(pinKinds,b.id==='allLayers30');return}
  if(b.dataset.layer){
   if(b.dataset.layer!==kind)change(b.dataset.layer);
   else if(pinKinds.includes(kind)&&!enabled.has(kind))toggleLayers([kind],true);
   if(isHub())position();return
  }
  if(b.dataset.station){const s=rows.find(s=>s.id===b.dataset.station);if(s){limit=8;choose(s)}return}
  if(b.dataset.rail){terminalId='';suburban=b.dataset.rail==='local';limit=8;rt=null;serial++;loadBoard();return}
  if(b.dataset.dir){dir=b.dataset.dir;limit=8;render();return}
  if(b.dataset.option){
   if(b.dataset.option==='free')available=!available;else returning=b.dataset.option==='give';
   filter(false);$('options28').querySelector('[data-option="'+b.dataset.option+'"]')?.focus({preventScroll:true});return
  }
  if(b.dataset.pos!=null){choose(rows[+b.dataset.pos]);return}
  switch(b.dataset.action){
   case 'forecast':import('./weather-screen.js').then(m=>m.openWeatherScreen(city)).catch(()=>{});break;
   case 'close':release();point=null;render();$('scr').scrollTop=0;break;
   case 'origin':case 'target':if(point)plan(b.dataset.action,point);break;
   case 'more':limit+=45;render();break;
   case 'photo':loadPhoto();break;
   case 'enlarge':if(photoURL){zoom.querySelector('img').alt=point.name;zoom.showModal()}break
  }
 });
 zoom.onclick=e=>{if(e.target===zoom)zoom.close()};
 $('options28').onchange=e=>{provider=e.target.value;filter()};
 query.oninput=()=>filter();query.onkeydown=e=>{if(e.key==='Enter'&&rows.length)choose(rows[0])};
 $('reload28').onclick=reload;
 $('near28').onclick=async()=>{
  if(ref){ref=null;filter(false);center();return}
  const r=serial;
  warning('Buscando tu ubicación…');
  try{
   const p=await readPosition(navigator.geolocation);
   if(serial!==r)return;
   if(mapImprecise(p)){warning('Precisión insuficiente para ordenar servicios cercanos.');return}
   if(town(p.x,p.z)!==city){warning('Tu ubicación queda fuera de '+(codes[city]||'esta ciudad')+'.');return}
   warning('');
   ref={x:p.x,z:p.z};filter(false);if(rows[0])focus(rows[0],15,1500)
  }catch(e){if(serial===r)warning(e.message||'No se pudo obtener tu ubicación.')}
 };
 $('grid28').innerHTML=Object.entries(layers).map(([id,[label,ico,color]])=>
  '<div class="layer30" style="--color:'+color+'"><button data-layer="'+id+'" aria-pressed="false">'+icon(ico,19)+label+'</button>'+
  (id==='weather'?'':'<button data-pin="'+id+'" role="switch" aria-label="Mostrar '+label+' en el mapa" aria-checked="false"><i></i></button>')+'</div>').join('');
 $('mode28').onclick=e=>{
  const m=e.target.closest('button')?.dataset.mode;
  if(m&&!!kind!==(m==='mobility'))change(kind?'':enabled.values().next().value||prevKind,false,!kind&&enabled.size>0)
 };
 sky.onclick=()=>import('./weather-screen.js').then(m=>m.openWeatherScreen(city)).catch(()=>change('weather'));
 setInterval(tick,6000);
 document.addEventListener('visibilitychange',tick);
 window.addEventListener('online',()=>{for(const t of feeds.values())t.due=0;nextWeather=0;tick()});
 return {open,stop,change,showLayer,choose,frame,fitPoints,position,get current(){return point},get kind(){return kind},get weather(){return report},get wxAlerts(){return wxAlerts}}
}
