import {stopMarkers} from './stops-map.js';
import {icon} from './icons.js';
import {esc} from './directory.js';
import {town,transport} from './territory.js';
import {dateStep} from './network.js';
import {norm} from './regional.js';
import {local} from './realtime.js';
import {transferToDoor} from './address26.js';
import {readPosition,imprecise,positionLayer} from './map-position.js';
import {stopIndex,quickZones,gpsPoint,zoneTitle,distance,operatorName,accessMinutes} from './zone-data.js';

const pad=n=>String(n).padStart(2,'0');
const hm=t=>pad(Math.floor(t/3600)%24)+':'+pad(Math.floor(t/60)%60);
const ll=p=>[42.85-p.z/111100,p.x/81740-2.675];
const option=(value,text)=>'<option value="'+esc(value)+'">'+esc(text)+'</option>';
const dateName=d=>new Date(Date.UTC(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6))).toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
let directory;
function loadStops(){
 return directory??=(async()=>{
  try{
   const r=await fetch('/data/zone-index.json');
   if(r.ok){
    const {stations,full}=await r.json();
    return stopIndex(stations,full)
   }
  }catch{}
  const r=await fetch('/data/stations26.json');
  if(!r.ok)throw Error();
  return stopIndex(await r.json())
 })().catch(e=>{directory=null;throw e})
}

export function showBoard({point,zone,mapFirst=false,following=false,error,field='origin',other}={}){
 if(document.getElementById('zones'))return;
 const box=document.createElement('dialog');
 box.id='zones';box.setAttribute('aria-labelledby','zb-title');
 box.innerHTML=`
 <div class="zb-head"><h2 id="zb-title">${icon('wait',22)} Horarios por zona</h2>
  <button id="zb-close">${following?'Volver al vehículo':'Cerrar'} ${icon('x',18)}</button>
 </div>
 <section id="zb-explore" hidden>
  <div id="zb-free"></div>
  <div class="zb-foot"><div><strong id="zb-area"></strong><small id="zb-count"></small></div>
   <button id="zb-schedule">${icon('wait',18)} Ver horarios</button></div>
 </section>
 <div class="zb-body">
  <div class="zb-side">
   <div class="zb-lookup">
    <label for="zb-place">Municipio, estación o parada</label>
    <div class="zb-row"><input id="zb-place" type="search" enterkeyhint="search" autocomplete="off" placeholder="Ej. Arrasate o Zalduspe" aria-controls="zb-choices">
    <button id="zb-near" aria-label="Mi ubicación" title="Mi ubicación">${icon('locate',20)}<span>Mi ubicación</span></button></div>
    <div id="zb-choices" hidden></div>
   </div>
   <div id="zb-quick" class="zb-row">${quickZones.map(p=>'<button data-city="'+p.c+'">'+p.name.split(/[ /-]/)[0]+'</button>').join('')}</div>
   <p role="status" id="zb-warning" hidden></p>
   <div id="zb-location" hidden>
    <h3 id="zb-name"></h3>
    <div class="zb-row"><small id="zb-nearby"></small>
    <select id="zb-range" aria-label="Radio de búsqueda"><option value="400">400 m</option><option value="900" selected>900 m</option><option value="2000">2 km</option></select></div>
   </div>
   <button id="zb-services" aria-haspopup="dialog" hidden>${icon('radar',18)} Servicios cercanos</button>
   <button id="zb-wide" hidden>${icon('full',17)} Ver mapa completo</button>
   <details id="zb-mapbox" hidden><summary>Ver paradas en el mapa</summary><div id="zb-map" aria-label="Paradas cercanas"></div><small id="zb-mapnote"></small></details>
   <button id="zb-plan" hidden>${icon('directions',17)}<span></span></button>
  </div>
  <div class="zb-main">
   <div class="zb-controls" hidden>
    <div class="zb-row"><select id="zb-day" aria-label="Día de salida"></select>
     <button id="zb-now" aria-pressed="true">Ahora</button><button id="zb-all" aria-pressed="false">Todo el día</button>
     <input id="zb-time" lang="es-ES" step="60" type="time" aria-label="Salidas a partir de" title="Salidas a partir de"></div>
    <div class="zb-row"><select id="zb-operator" aria-label="Empresa"></select><select id="zb-line" aria-label="Línea"></select></div>
    <select id="zb-stop" aria-label="Parada de salida"></select>
    <input id="zb-to" type="search" autocomplete="off" aria-label="Destino o parada de paso" placeholder="Destino o parada de paso">
    <label id="zb-reach" hidden><input type="checkbox" id="zb-walk"> Solo si me da tiempo a pie <small>Estimación</small></label>
   </div>
   <p id="zb-partial" hidden></p>
   <div class="zb-info"><strong role="status" id="zb-status">Elige una zona o usa tu ubicación</strong><button id="zb-reset" hidden>Limpiar filtros</button></div>
   <div id="zb-results"></div>
   <div class="zb-source">Moveuskadi · Hora local <a href="https://lurraldebus.eus/" target="_blank" rel="noopener noreferrer">Lurraldebus ↗</a></div>
  </div>
 </div>`;
 const $=key=>box.querySelector('#zb-'+key),control=box.querySelector('.zb-controls');
 const say=(key,msg='')=>{ $(key).hidden=!msg;$(key).textContent=msg };
 let free,exploring=0;
 let index,place,near=[],byKey=new Map(),lines=[],served,worker,map,observer;
 let day=local().day,now=true,ready=false,serial=0,seq=0,locating=0,limit=20,lastRead=0,timer,typing,loadAttempt=0;
 const today=()=>local().day;
 const stop=$('stop'),line=$('line'),operator=$('operator'),time=$('time'),date=$('day'),towards=$('to');
 function dates(){
  const start=today();
  date.innerHTML=Array.from({length:7},(_,i)=>{
   const d=dateStep(start,i);
   return option(d,i===0?'Hoy':i===1?'Mañana':dateName(d))
  }).join('');
  date.value=day
 }
 function timing(){
  $('now').setAttribute('aria-pressed',String(now));
  $('all').setAttribute('aria-pressed',String(!now&&time.value==='00:00'));
  if(now)time.value=hm(local().time);
  $('reach').hidden=!(now&&place?.gps)
 }
 dates();timing();
 document.body.append(box);box.showModal();
 $('close').onclick=()=>box.close();
 box.addEventListener('keydown',e=>e.stopPropagation());
 box.onclick=e=>{
  if(!e.target.closest('.zb-lookup'))$('choices').hidden=true
 };
 box.onclose=()=>{
  serial++;locating++;stopTimer();clearTimeout(typing);worker?.terminate();
  exploring++;free?.dispose();observer?.disconnect();map?.remove();box.remove();
  document.removeEventListener('visibilitychange',visibility);
  if(document.body.classList.contains('zoneOnly'))location.replace('/')
 };
 function stopTimer(){clearTimeout(timer)}
 function visibility(){
  stopTimer();
  if(!document.hidden&&place&&near.length&&day===today()){
   const due=lastRead+30000-Date.now();
   timer=setTimeout(()=>reload(true),Math.max(20,due))
  }else if(!document.hidden&&now&&day!==today()&&place){day=today();dates();reload()}
 }
 document.addEventListener('visibilitychange',visibility);
 const choices=$('choices'),lookup=$('place');
 let suggestions=[];
 function search(){
  if(!index||norm(lookup.value).length<2){choices.hidden=true;return}
  suggestions=index.search(lookup.value);
  choices.innerHTML=suggestions.map((p,i)=>'<button data-place="'+i+'"><b>'+esc(p.name)+'</b><small>'+esc(p.sub)+'</small></button>').join('')||'<small>No hay coincidencias. Prueba otro nombre o municipio.</small>';
  choices.hidden=false
 }
 lookup.oninput=search;lookup.onfocus=search;
 lookup.onkeydown=e=>{
  if(e.key==='Escape'&&!choices.hidden){e.preventDefault();choices.hidden=true}
  else if(e.key==='Enter'&&!choices.hidden&&suggestions.length){e.preventDefault();select(suggestions[0])}
  else if(e.key==='ArrowDown'&&!choices.hidden){e.preventDefault();choices.querySelector('button')?.focus()}
 };
 choices.onclick=e=>{
  const b=e.target.closest('button');
  if(b)select(suggestions[+b.dataset.place])
 };
 $('quick').onclick=e=>{
  const p=quickZones.find(p=>p.c===e.target.dataset.city);
  if(p)select(p)
 };
 function gps(p){
  if(imprecise(p)){
   failLocation((p.accuracy?'Precisión de '+distance(Math.ceil(p.accuracy))+'. ':'')+'No podemos determinar tu parada con seguridad. Elige un municipio o una parada.');return
  }
  select(gpsPoint(p))
 }
 function failLocation(msg){
  say('warning',msg+(place?' Se mantiene la zona anterior.':''));
  if(!place)$('status').textContent='Escribe una zona o elige un municipio para ver las salidas.'
 }
 $('near').onclick=async()=>{
  const token=++locating;say('warning','Buscando tu ubicación…');$('near').disabled=true;
  try{
   const p=await readPosition(navigator.geolocation);
   if(token===locating)gps(p)
  }catch(e){if(token===locating)failLocation(e.message)}
  finally{if(token===locating)$('near').disabled=false}
 };
 function select(p){
  locating++;$('near').disabled=false;choices.hidden=true;lookup.value='';lookup.blur();
  place=p;
  say('warning',p.gps?'Precisión aproximada de '+distance(Math.ceil(p.accuracy))+'. Las distancias se miden en línea recta.':'');
  $('name').textContent=zoneTitle(p);timing();
  $('location').hidden=false;
  $('plan').hidden=!(p.c||p.key);
  $('plan').querySelector('span').textContent=field==='target'?'Usar como destino':p.gps?'Viajar desde mi ubicación':'Viajar desde aquí';
  $('range').value=p.centre?'2000':'900';
  for(const b of $('quick').children)b.setAttribute('aria-pressed',String(!!p.centre&&p.c===b.dataset.city));
  $('services').hidden=!town(p.x,p.z);
  $('wide').hidden=false;
  reset(false);
  if(mapFirst&&p.gps){mapFirst=false;explore()}
  if(index)area()
 }
 function travel(p,as,until){
  const next=p.c||p.key?p:{...p,c:town(p.x,p.z)};
  const t=local(),arrival=Number(until)-120;
  const future=day>t.day||day===t.day&&arrival>t.time;
  const chosen=time.value&&day+'T'+time.value>t.day+'T'+hm(t.time);
  const extra=until&&future&&arrival>=0?{day,at:hm(arrival),when:'arrive'}:
    !now&&chosen?{day,at:time.value,when:'depart'}:{};
  if(as==='target')transferToDoor(field==='target'&&other?other:p.serviceFrom||undefined,next,extra);
  else transferToDoor(next,field==='origin'?other:undefined,extra)
 }
 $('plan').onclick=()=>travel(place,field);
 $('range').onchange=()=>{reset(false);area()};
 function area(){
  stopTimer();
  near=index.around(place,+$('range').value);
  byKey=new Map(near.map(s=>[s.key,s]));
  $('nearby').textContent=near.length+(near.length===1?' parada en':' paradas en');
  $('mapbox').hidden=false;
  markers=null;
  if($('mapbox').open&&$('explore').hidden)drawMap();else{observer?.disconnect();map?.remove();map=null}
  served=null;lines=[];reselect(place.key);
  control.hidden=!near.length;
  if(!near.length){
   serial++;ready=false;say('partial');$('reset').hidden=true;$('results').replaceChildren();
   $('status').textContent='No hay paradas integradas en este radio. Amplía la distancia o busca otra zona.';return
  }
  reload()
 }
 function reselect(key=stop.value){
  const prior=operator.value,chosen=line.value;
  const ops=[...new Set(lines.map(l=>l.op))].sort((a,b)=>operatorName(a).localeCompare(operatorName(b),'es'));
  operator.innerHTML=option('','Todas las empresas')+ops.map(op=>option(op,operatorName(op))).join('');
  operator.value=ops.includes(prior)?prior:'';
  const visible=lines.filter(l=>!operator.value||l.op===operator.value);
  line.innerHTML=option('','Todas las líneas')+visible.map(l=>option(l.line,l.label+(operator.value?'':' · '+operatorName(l.op)))).join('');
  if(visible.some(l=>l.line===chosen))line.value=chosen;
  const keys=new Set();
  for(const l of visible)if(!line.value||l.line===line.value)for(const k of l.keys)keys.add(k);
  const options=operator.value||line.value?near.filter(s=>keys.has(s.key)):near;
  if(!mapped||mapped.length!==options.length||options.some((s,i)=>s!==mapped[i]))mapped=options;
  stop.innerHTML=option('','Todas las paradas cercanas')+options.map(s=>option(s.key,distance(s.meters)+' · '+s.name+' · '+operatorName(s.op))).join('');
  if(options.some(s=>s.key===key))stop.value=key;
  highlight()
 }
 function reset(refresh=true){
  line.value='';operator.value='';stop.value='';towards.value='';$('walk').checked=false;
  if(refresh){reselect();page()}
 }
 $('reset').onclick=()=>reset();
 operator.onchange=()=>{line.value='';reselect();page()};
 line.onchange=()=>{reselect();page()};
 stop.onchange=()=>{highlight();page()};
 $('walk').onchange=()=>page();
 towards.oninput=()=>{clearTimeout(typing);typing=setTimeout(()=>page(),160)};
 function chooseDay(d,live=false){
  const change=day!==d;day=d;now=live;
  if(day<today())day=today();
  dates();if(!live)time.value='00:00';timing();if(change)reload();else page()
 }
 date.onchange=()=>chooseDay(date.value,date.value===today());
 $('now').onclick=()=>chooseDay(today(),true);
 $('all').onclick=()=>chooseDay(day);
 time.onchange=()=>{if(!time.value)return;now=false;timing();page()};
 function page(more=false){
  if(!ready)return;
  if(!more){limit=20;$('results').scrollTop=0}
  const [h,m]=(time.value||'00:00').split(':').map(Number);
  const filters={op:operator.value,line:line.value,stop:stop.value,towards:towards.value,from:now?local().time:h*3600+m*60,limit};
  if(now&&place.gps&&$('walk').checked)filters.access=near.map(s=>60*accessMinutes(s.meters));
  $('reset').hidden=!(filters.access||filters.op||filters.line||filters.stop||filters.towards);
  worker.postMessage({kind:'page',id:serial,seq:++seq,filters})
 }
 function retry(){
  ready=false;stopTimer();$('status').textContent='No se pudieron consultar los horarios.';
  $('results').innerHTML='<button data-retry>Volver a intentar</button>';
  worker?.terminate();worker=null
 }
 function receive({data:d}){
  if(!box.open||d.id!==serial)return;
  if(d.kind==='error')return retry();
  if(d.kind==='board'){
   const missing=d.status.filter(s=>s.missing).map(s=>operatorName(s.op));
   const failed=missing.length===d.status.length;
   say('partial',missing.length?'Sin calendario disponible para '+missing.join(', ')+'.':'');
   if(failed)return retry();
   lines=d.lines;served=new Set(d.served);ready=true;
   reselect();page(true);visibility()
  }
  if(d.kind==='page'&&d.seq===seq)render(d)
 }
 function reload(background=false){
  if(!box.open||!near.length)return;
  stopTimer();
  if(now&&day!==today()){day=today();dates();background=false}
  lastRead=Date.now();timing();ready=false;
  if(!background){
   limit=20;$('status').textContent='Consultando horarios…';$('results').replaceChildren();say('partial')
  }
  if(!worker){
   try{worker=new Worker('/travel-worker.js',{type:'module'})}catch{return retry()}
   worker.onmessage=receive;worker.onerror=retry
  }
  worker.postMessage({kind:'board',id:++serial,keys:near.map(s=>s.key),day,full:index.full})
 }
 function render({list,total}){
  const result=$('results'),scroll=result.scrollTop;
  const previousFocus=document.activeElement?.closest('.zb-trip')?.dataset.id;
  const previous=Number(result.dataset.page);
  if(!list.length&&limit>20){limit=20;page(true);return}
  result.dataset.page=limit;
  const open=new Set(Array.from(result.querySelectorAll('details[open]'),el=>el.dataset.id));
  const title=now?'Próximas salidas':time.value==='00:00'?'Todo el día':'Desde las '+time.value;
  $('status').textContent=title+' · '+total;
  if(!list.length){
   const closed=stop.value&&served&&!served.has(stop.value);
   result.innerHTML='<p>'+(closed?'Esta parada no tiene salidas para el día elegido. Puede ser solo de llegada.':'No se han encontrado salidas con esta selección.')+'</p>'+
    (now?'<button data-tomorrow>Ver mañana</button>':'')+'<button data-clear>Ver todas las salidas de la zona</button>';
   return
  }
  result.innerHTML=list.map(r=>{
   const s=byKey.get(r.stop),id=esc(r.trip+'-'+r.stop);
   const live=r.delay!=null;
   const eta=live?'<em>Previsión</em>':'<small>Horario</small>';
   const correction=live?(r.delay?' · '+(r.delay>0?'+':'−')+(Math.abs(r.delay)<60?Math.abs(r.delay)+' s':Math.round(Math.abs(r.delay)/60)+' min'):' · En hora'):'';
   return '<details class="zb-trip" data-id="'+id+'"><summary><div class="zb-when"><time>'+hm(r.at)+'</time>'+eta+'</div>'+
    '<div class="zb-route"><b><span data-mode="'+transport(r.op,r.code)+'">'+esc(r.code)+'</span> '+esc(r.dest)+'</b>'+
    '<small>'+esc(r.brand)+esc(correction)+'</small><div>'+esc(s.name)+' · '+distance(s.meters)+(place.gps?' · ~'+accessMinutes(s.meters)+' min hasta embarcar':'')+'</div></div></summary>'+
    '<div class="zb-detail">'+(live?'<p>Salida programada a las '+hm(r.scheduled)+'.</p>':'')+
    (r.notice?'<p>'+esc(r.notice)+'</p>':'')+
    '<div class="zb-row"><button data-from="'+esc(s.key)+'">Salir de esta parada</button><button data-until="'+esc(s.key)+'" data-at="'+r.at+'">Cómo llegar</button></div>'+
    '<ol>'+r.via.map(([name,t])=>'<li><time>'+hm(t)+(t>=86400?' +1':'')+'</time>'+esc(name)+'</li>').join('')+'</ol></div></details>'
  }).join('')+(total>20?'<div class="zb-pages"><button data-prev '+(limit===20?'disabled':'')+'>Anteriores</button><small>'+String(limit-19)+'–'+Math.min(limit,total)+' de '+total+'</small><button data-more '+(total<=limit?'disabled':'')+'>Siguientes</button></div>':'');
  for(const row of result.querySelectorAll('details')){
   if(open.has(row.dataset.id))row.open=true;
   if(previousFocus===row.dataset.id)row.querySelector('summary').focus({preventScroll:true})
  }
  result.scrollTop=previous===limit?scroll:0;
  if(previous&&previous!==limit&&matchMedia('(min-width:761px)').matches)result.scrollTop=0
 }
 $('results').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.from)travel(byKey.get(d.from),'origin');
  if(d.until)travel(byKey.get(d.until),'target',d.at);
  if('tomorrow' in d)chooseDay(dateStep(today(),1));
  if('clear' in d){reset(false);reselect();chooseDay(day)}
  if('more' in d||'prev' in d){
   limit+=('more' in d?20:-20);page(true);
   $('results').scrollTop=0;
   if(matchMedia('(max-width:760px)').matches)$('status').scrollIntoView({block:'start'})
  }
  if('retry' in d){if(index)reload();else init()}
 };
 let markers,mapped;
 function highlight(){
  const items=mapped||near;
  markers?.(items,stop.value);
  if(!$('explore').hidden){
   $('count').textContent=(index?items.length+(items.length===1?' parada':' paradas')+' en '+distance(+$('range').value):'Buscando paradas…')+
    (place.gps?' · Precisión de '+distance(Math.ceil(place.accuracy)):'');
   free?.update(items,stop.value)
  }
 }
 // The position opens immediately, even while the stop index and timetables are loading.
 async function explore(){
  const token=++exploring;
  drawing++;observer?.disconnect();map?.remove();map=markers=null;
  $('area').textContent=zoneTitle(place);
  $('title').textContent=place.gps?'Mi ubicación':'Mapa de paradas';
  $('explore').hidden=false;box.classList.add('exploring');
  $('free').textContent='Preparando el mapa…';
  highlight();
  try{
   const [{freeMap}]=await Promise.all([import('./free-map.js'),import('./lib/leaflet.js')]);
   if(!box.open||token!==exploring)return;
   free=freeMap($('free'),window.L,place,+$('range').value,key=>{
    if(!byKey.has(key))return;
    stop.value=key;page();backToBoard(true)
   });
   highlight()
  }catch{
   if(token===exploring)$('free').textContent='No se ha podido abrir el mapa. Puedes consultar los horarios.'
  }
 }
 function backToBoard(chosen=false){
  exploring++;free?.dispose();free=null;
  box.classList.remove('exploring');$('explore').hidden=true;
  $('title').innerHTML=icon('wait',22)+' Horarios por zona';
  if($('mapbox').open&&index)drawMap();
  const focus=chosen?stop:$('wide');
  focus.focus({preventScroll:true});focus.scrollIntoView({block:'nearest'})
 }
 $('services').onclick=async()=>{
  const anchor=place,city=town(anchor.x,anchor.z);
  if(!city)return;
  const {services}=await import('./services.js');
  if(box.open)services({city,anchor,view:p=>{select(p);explore()},plan:p=>travel(p,'target')})
 };
 $('wide').onclick=explore;
 $('schedule').onclick=()=>backToBoard();
 box.oncancel=e=>{
  if($('explore').hidden)return;
  e.preventDefault();if(!free?.dismiss())backToBoard()
 };
 let drawing=0;
 async function drawMap(){
  const token=++drawing;
  if(!place||!index||!$('explore').hidden)return;
  try{
   await import('./lib/leaflet.js');
   if(token!==drawing||!box.open||!$('mapbox').open)return;
   map?.remove();observer?.disconnect();markers=null;
   const L=window.L;
   map=L.map($('map'),{scrollWheelZoom:false,minZoom:4,maxZoom:18});
   map.attributionControl.setPrefix(false);
   const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,referrerPolicy:'origin',attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(map);
   $('mapnote').textContent='Toca un grupo para ampliar o una parada para ver sus salidas.';
   tiles.once('tileerror',()=>{$('mapnote').textContent='Falta parte del mapa. Puedes elegir la parada en la lista.'});
   map.fitBounds(L.latLng(ll(place)).toBounds(2*Number($('range').value)),{padding:[5,5],maxZoom:16});
   L.circle(ll(place),{radius:+$('range').value,color:'#1c6085',weight:1,fillOpacity:.05,interactive:false}).addTo(map);

   if(place.gps)positionLayer(map,L)(place);
   else L.circleMarker(ll(place),{color:'white',fillColor:'#1669bd',weight:2,fillOpacity:1,radius:7,interactive:false}).addTo(map);
   markers=stopMarkers(map,L,key=>{
    stop.value=key;
    highlight();page()
   },operatorName);
   highlight();observer=new ResizeObserver(()=>map?.invalidateSize());observer.observe($('map'))
  }catch{$('mapnote').textContent='El mapa no está disponible. Puedes consultar la lista de paradas.'}
 }
 $('mapbox').open=matchMedia('(min-width: 761px) and (min-height: 580px)').matches;
 $('mapbox').ontoggle=()=>{if($('mapbox').open&&!map)drawMap()};
 async function init(){
  const attempt=++loadAttempt;
  $('results').replaceChildren();
  try{index=await loadStops()}catch{if(box.open&&loadAttempt===attempt)retry();return}
  if(!box.open||attempt!==loadAttempt)return;
  if(lookup.value)search();
  if(place)return area();
  if(zone&&!point&&!error){
   const first=quickZones.find(p=>p.c===zone)||index.search(zone)[0];
   if(first)select(first)
  }
 }
 if(!zone&&!point&&!error){
  $('status').textContent='Elige un municipio o pulsa «Mi ubicación».';
  $('results').innerHTML='<p>Podrás consultar las próximas salidas y filtrar por empresa, línea o destino.</p>'
 }
 if(error)failLocation(error);
 else if(point)gps(point);
 init()
}
