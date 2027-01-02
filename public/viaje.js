import {isPublished,isDisplayable,hasLiveGps} from './live-status.js';
import {fleetPortrait} from './bizi-fleet.js';
import {lineView} from './line-view.js';
import {lineGroups,setGroup,groupButtons,mainKeys} from './transit-groups.js';
import {urbanShell} from './urban-shell.js';
import {cityClock} from './urban-clock.js';
import {smallView,vitoriaUrl} from './city-view.js';
import './light29.js';
import {locateButton,readPosition,imprecise,mapImprecise,openBoard} from './map-position.js';
import {linePicker} from './visibility29.js';
import {mobility} from './mobility28.js';
import {cities as towns,localPoint,promptPlaces,mapPoint} from './planner-scope.js';
import {catalogue,lite,valid} from './address26.js';
import {townPoints,areaBoxes} from './metropolitan.js';
import {coreLine} from './network27.js';
import {codes,centres,highlights,townCentre,town,opName} from './territory.js';
import {local} from './realtime.js';
import {hh,shortDay} from './enlace.js';
import {project,dateStep} from './network.js';
import {esc} from './directory.js';
import {icon} from './icons.js';
import {noteOf} from './place-notes.js';
import {minutes} from './link-live.js';
import {norm} from './regional.js';
import {chart,tint} from './map26.js';
import {loadFavorites,isFavoriteStop,toggleFavoriteStop} from './favorites.js';
import {normalizeIncidents,routeCities,routeAdvisories} from './route-context.js';
import {formatWeatherAlert} from './weather-alerts.js';
import {fetchHealth,nearestHealthSummary,formatPhone} from './health-data.js';
import {fetchAir,fetchPollen,nearestAirStation,formatAirSummary,formatPollenSummary} from './env-data.js';
import {createNoraLookup} from './nora.js';

const $=id=>document.getElementById(id);
const show=(id,on=true)=>$(id).hidden=!on;
const say=(id,s)=>{$(id).textContent=s;show(id,!!s)};
const note=s=>say('mapNote',s);
const message=(s,err=false)=>{$('message').classList.toggle('error',err);say('message',s)};
const km=m=>m>=1000?(m/1000).toFixed(1).replace('.',',')+' km':Math.round(m)+' m';
const duration=s=>{const m=Math.ceil(Math.max(0,s)/60);return m<60?m+' min':Math.floor(m/60)+' h '+(m%60?m%60+' min':'')};
const fmt=s=>hh(s)+(s>=86400?' +1':'');
const now=local(),address=catalogue(),params=new URLSearchParams(location.search);
const worker=new Worker('/travel-worker.js',{type:'module'});
const endpoints={origin:null,target:null};
let trip3d=true;
let current='origin',active='vg',mode='form',picking=false,home=null,suggested=[],preferred=null,request=0,query,result,index=0,busy=false;
let routeCity=null,returnLayer='',shortcuts=[],locationAttempt=0,pendingLocate=null;
const homeKey='gasteiz26-casa';
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon,18);
const initialGo=$('go').innerHTML;
const map=chart({pick:pickLocation,select:selectObject,
 chooseCity:c=>{if(mode==='form')set(current,townCentre(c))},
 switchCity:(targetCity,p)=>{
  if(targetCity==='vg'){
   try{sessionStorage.setItem('em3d-locate',JSON.stringify(p))}catch{}
   location.assign('/mapa.html');
   return {text:'Abriendo Vitoria-Gasteiz…',noPrecision:true}
  }
  pendingLocate=p;openCity(targetCity);
  return {text:'Abriendo '+codes[targetCity]+'…',noPrecision:true}
 },
 show2d:async p=>{auto2d=true;d3=false;await showCity();await map.locate(p,false)}
});
const cancelLocation=locateButton($('chart'),p=>{
 if(mode==='urban'&&following){following=null;drawFleet(true)}
 return map.locate(p,false)
});
const urbanLayers=mobility({
 paint:()=>{if(mode==='urban')map.layers(urbanLayers.frame(),urbanLayers.weather)},
 focus:(...args)=>{if(selected){clearSelection();drawFleet(true)}map.focus(...args)},fit:map.fit,center:map.center,
 showPanel:()=>fold(false),plan:(field,p)=>beginTrip(true,field,p),
 transit:()=>{drawFleet(true);if(!networkReady&&!busy)refresh(true)}
});
const fold=b=>{
 $('stage').classList.toggle('folded',b);
 show('expandSheet',b&&!picking&&mode!=='urban');show('expand',b&&mode==='urban');
 if(mode==='urban')map.layout();else requestAnimationFrame(map.resize)
};
const hud=urbanShell({fold,edit:()=>beginTrip(false),localPlan:()=>beginTrip(true),map,select:selectObject,
 openLayer(k){fold(false);urbanLayers.change(k);urbanLayers.position()},
 showFleet(){fold(false);if(urbanLayers.kind)urbanLayers.change('');tabView('fleet');drawFleet(true);$('scr').scrollTop=0}
});
const timeView=cityClock(()=>{
 if(mode!=='urban')return;
 display.restore();drawFleet(true);
 if(!busy)refresh(true)
});
$('expandSheet').onclick=()=>fold(false);
$('foldSheet').onclick=()=>fold(true);
$('date').innerHTML=Array.from({length:8},(_,i)=>{const d=dateStep(now.day,i);return `<option value="${d}">${i===0?'Hoy':i===1?'Mañana':shortDay(d)}</option>`}).join('');
$('at').value=hh(Math.min(86399,now.time+3600));
$('when').onchange=()=>show('dayTime',$('when').value!=='now');
$('preferences').addEventListener('change',()=>{if(busy){interruptPlan();message('')}});
function clock(){$('localClock').textContent=hh(local().time)}
clock();setInterval(clock,10000);
function buttons(){
 $('mapCities').innerHTML=towns.map(c=>`<button data-city="${c}" aria-pressed="${active===c}" title="${mode==='urban'?'Ver red':'Centrar mapa en'} ${codes[c]}">${codes[c]}</button>`).join('');
}
function refreshFields(){
 const origin=current==='origin',other=endpoints[origin?'target':'origin'];
 const label=origin?'Origen':'Destino';
 for(const key of ['origin','target'])$(key).closest('label').classList.toggle('isCurrent',current===key);
 $('pinText').textContent=label+' en mapa';
 $('locate').title='Usar mi ubicación como '+label.toLowerCase();
 $('myHouse').title='Usar mi casa como '+label.toLowerCase();
 show('myHouse',home&&(!routeCity||home.c===routeCity));
 show('shortcuts26',!endpoints.origin||!endpoints.target);
 $('placesTitle').textContent=origin?'Elige un punto de partida':'Elige un destino';
 shortcuts=promptPlaces(routeCity,other);
 $('quickCities').innerHTML=shortcuts.map((p,i)=>{
  const title=routeCity?p.name.replace(/^Bilbao · |^Donostia · /,'').replace('Estación de autobuses de Donostia','Est. de autobuses'):codes[p.c];
  return '<button data-place="'+i+'" title="'+esc(p.name)+'">'+icon(p.ico||'pin',18)+'<span>'+esc(title)+'</span></button>'
 }).join('')
}
function showEndpoints(reframe=true){
 const {origin:a,target:b}=endpoints;
 if(routeCity)map.localOverview(routeCity,a,b,net,reframe);
 else map.overview(a,b)
}
function beginTrip(localOnly,field,point){
 const p=localPoint(point),city=active;
 returnLayer=urbanLayers.kind;
 routeCity=localOnly&&(!p||p.c===city)?city:null;
 current='origin';preferred=null;show('prefill',false);
 for(const id of ['origin','target']){endpoints[id]=null;$(id).value=''}
 $('when').value='now';$('when').onchange();$('date').selectedIndex=0;
 $('moreTrip').open=false;
 trip3d=!$('sky').hidden;
 edit();
 if(p){
  if(field==='target'&&p.serviceFrom)set('origin',p.serviceFrom);
  set(field,p)
 }
 else if(!routeCity)set('origin',townCentre(city))
}
$('backCity').onclick=()=>openCity(routeCity,returnLayer);
$('territoryTrip').onclick=()=>{
 const city=routeCity;
 routeCity=null;history.replaceState(null,'','/viaje.html');
 edit();
 if(!endpoints.origin&&!endpoints.target)set('origin',townCentre(city))
};
function switchMode(next){
 cancelLocation();
 locationAttempt++;
 if(mode==='urban'&&next!=='urban'){
  urbanLayers.stop();
  if(!routeCity)history.replaceState(null,'','/viaje.html')
 }
 mode=next;hud.mode(next==='urban',active);timeView.open(next==='urban');
 document.body.classList.toggle('cityTrip',!!routeCity);
 show('tripBar',!!routeCity);
 if(next!=='urban'){
  const title=routeCity?'Cómo llegar en '+codes[routeCity]:'Entre ciudades';
  document.title=title+' · EuskaMugi 3D';
  $('planTitle').textContent=title;
  $('backLabel').textContent=routeCity?codes[routeCity]+' 3D':'';
  $('backCity').setAttribute('aria-label','Volver a '+$('backLabel').textContent);
  $('chart').setAttribute('aria-label',routeCity?'Mapa de '+codes[routeCity]+' y alrededores':'Mapa del viaje');
  show('marginField',!routeCity);
 }
 for(const [id,m] of [['urban','urban'],['inputForm','form'],['itineraries','results']])show(id,next===m);
 $('plannerTab').setAttribute('aria-pressed',String(next!=='urban'));$('cityTab').setAttribute('aria-pressed',String(next==='urban'));
 $('scr').scrollTop=0;fold(mode==='urban'&&smallView());buttons();note('')
}
function edit(){
 window.cityEntry.finish(entryTicket);
 if(picking)cancelPick();
 endSearch();loadNames(routeCity);
 request++;busy=false;loading(false);switchMode('form');
 if(!routeCity)map.mode(null,false);
 showEndpoints();
 updateHome();$('sources26').innerHTML='';$('routeContext26').innerHTML='';shownIncidents=[];message('')
}
$('plannerTab').onclick=()=>{if(mode!=='form')edit();else cancelPick()};
$('edit').onclick=edit;
$('cityTab').onclick=()=>openCity(towns.includes(active)?active:'vg');
$('mapCities').onclick=e=>{
 const c=e.target.closest('[data-city]')?.dataset.city;if(!c)return;
 if(mode==='urban')return openCity(c);
 if(mode==='results'&&!$('sky').hidden){trip3d=false;map.journey(query.a,query.b,result.options[index],false);monitor()}
 active=c;buttons();map.focus(townCentre(c),14)
};
$('quickCities').onclick=e=>{
 const b=e.target.closest('[data-place]');
 if(b)set(current,shortcuts[+b.dataset.place])
};
function updateHome(){
 refreshFields();
 $('homeOptions').innerHTML=(endpoints.origin?.c?`<button id="saveHome">${icon('star',15)} Guardar origen como Mi casa</button>`:'')+
  (home&&(!routeCity||home.c===routeCity)?`<button id="forgetHome">Olvidar Mi casa</button>`:'')+
  (home||endpoints.origin?'<p class="fine">«Mi casa» se guarda solo en este navegador.</p>':'');
 if($('saveHome'))$('saveHome').onclick=()=>{
  try{
   localStorage.setItem(homeKey,JSON.stringify(lite(endpoints.origin)));home=lite(endpoints.origin);updateHome();
   message('Origen guardado como Mi casa en este navegador.')
  }catch{message('El navegador no permite guardar la ubicación.',true)}
 };
 if($('forgetHome'))$('forgetHome').onclick=()=>{
  try{localStorage.removeItem(homeKey);home=null;updateHome();message('Mi casa se ha borrado de este navegador.')}catch{message('No se pudo borrar.',true)}
 }
}
$('myHouse').onclick=()=>{if(home)set(current,home)};
function interruptPlan(){
 locationAttempt++;
 if(busy&&mode==='form'){request++;busy=false;loading(false)}
}
let noraState={query:'',loading:false,results:[],error:false};
const noraLookup=createNoraLookup(next=>{
 noraState=next;
 if(!$('suggestions').hidden&&$(current)?.value.trim()===next.query)renderSuggestions(next.query)
});
function endSearch(){
 noraLookup.cancel();noraState={query:'',loading:false,results:[],error:false};
 show('suggestions',false);show('preferences');$('stage').classList.remove('formFocus')
}
function set(field,p){
 if(!valid(p))return;
 if(routeCity&&p.c!==routeCity)return message('Este punto queda fuera de '+codes[routeCity]+'. Usa «Entre ciudades» para ampliar la búsqueda.',true);
 interruptPlan();
 endpoints[field]=lite(p);$(field).value=p.name;
 active=towns.includes(p.c)?p.c:active;
 current=!endpoints.origin?'origin':'target';
 endSearch();if(picking)cancelPick();buttons();updateHome();message('');
 showEndpoints();
 if(!routeCity&&(!endpoints.origin||!endpoints.target)&&(!p.c||p.name!==townCentre(p.c).name))map.focus(p,15);
 $('scr').scrollTop=0
}
function reverse(){
 interruptPlan();
 const a=endpoints.origin,b=endpoints.target;
 endpoints.origin=b;endpoints.target=a;
 [$('origin').value,$('target').value]=[$('target').value,$('origin').value];
 current=b?'target':'origin';preferred=null;show('prefill',false);
 endSearch();if(picking)cancelPick();updateHome();message('');showEndpoints()
}
$('reverse').onclick=reverse;
function renderSuggestions(q){
 const title=current==='origin'?'Elige el origen':'Elige el destino';
 const localHtml=suggested.map((s,i)=>'<button type="button" class="address" data-choice="'+i+'">'+icon(s.ico||'pin',18)+'<span>'+esc(s.name)+'<small>'+esc(s.sub||'')+'</small></span></button>').join('');
 const noraList=noraState.query===q?noraState.results:[];
 const noraLoading=noraState.query===q&&noraState.loading;
 const noraHtml=noraLoading?'<p role="status" class="noraStatus">Buscando en el callejero oficial NORA…</p>':
  noraList.length?'<h4 class="noraHead">Callejero oficial (NORA)</h4>'+noraList.map((s,i)=>'<button type="button" class="address" data-nora="'+i+'">'+icon('pin',18)+'<span>'+esc(s.name)+'<small>'+esc(s.sub||'')+'</small></span></button>').join(''):'';
 const empty=pendingNames?'Buscando calles y paradas…':
  noraState.query===q&&noraState.error?'No se pudo consultar NORA ahora. Prueba otra calle o marca un punto en el mapa.':
  'Escribe una calle y portal (p. ej. Eduardo Dato 10) o marca un punto en el mapa.'+(routeCity?' Para salir de '+codes[routeCity]+', usa «Entre ciudades».':'');
 $('suggestions').innerHTML='<button type="button" class="back26" id="cancelFind">Cerrar</button><h3>'+title+'</h3>'+
  (localHtml+noraHtml||'<p role="status">'+empty+'</p>');
 $('cancelFind').onclick=endSearch
}
function search(){
 const input=$(current),q=input.value.trim();
 refreshFields();
 const saved=home&&(!routeCity||home.c===routeCity)?[{...home,sub:'Mi casa · '+centres[home.c].label}]:[];
 suggested=q?address.search(q,active,10,routeCity):[...saved,...shortcuts,...(routeCity?[]:highlights.filter(p=>towns.includes(p.c)))];
 noraState=q?noraLookup.query(q,routeCity||'',suggested.length):{query:'',loading:false,results:[],error:false};
 if(!q)noraLookup.cancel();
 renderSuggestions(q);
 show('preferences',false);show('suggestions');$('stage').classList.add('formFocus');$('scr').scrollTop=0
}
$('suggestions').onclick=e=>{
 const v=e.target.closest('[data-choice],[data-nora]');
 if(!v)return;
 set(current,v.dataset.nora!=null?noraState.results[+v.dataset.nora]:suggested[+v.dataset.choice])
};
$('suggestions').onkeydown=e=>{
 const b=e.target.closest('[data-choice],[data-nora]');
 if(e.key==='Escape'){endSearch();return}
 if(!b||!['ArrowDown','ArrowUp'].includes(e.key))return;
 e.preventDefault();
 const items=[...$('suggestions').querySelectorAll('[data-choice],[data-nora]')];
 const i=items.indexOf(b);
 if(e.key==='ArrowDown')items[i+1]?.focus();
 else if(i>0)items[i-1].focus();
 else $(current).focus()
};
for(const field of ['origin','target']){
 const el=$(field);
 el.onfocus=()=>{
  if(picking)cancelPick();
  interruptPlan();message('');current=field;el.select();search()
 };
 el.oninput=()=>{
  interruptPlan();message('');current=field;
  const wasSelected=endpoints[field];endpoints[field]=null;
  if(wasSelected){showEndpoints(false);updateHome()}
  search()
 };
 el.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();endSearch();el.blur()}
  if(e.key==='Enter'&&(suggested.length||noraState.results.length)){
   e.preventDefault();el.blur();set(field,suggested[0]||noraState.results[0]);
   if(!endpoints[current])$(current).focus();else $('go').focus()
  }
  if(e.key==='ArrowDown'){e.preventDefault();$('suggestions').querySelector('.address')?.focus()}
 }
}
const data=async k=>{const r=await fetch('/data/'+k+'.json');if(!r.ok)throw Error();return r.json()};
const loadedNames=new Set();
let pendingNames=0;
function loadNames(city){
 for(const key of ['stations26',...(city?[city]:[...towns,'ar'])]){
  if(loadedNames.has(key))continue;
  loadedNames.add(key);pendingNames++;
  const stations=key==='stations26';
  data(stations?key:key==='vg'?'places':'search-'+key).then(rows=>{
   if(stations)address.stationList(rows);else address.streetList(key,rows)
  }).catch(()=>{
   loadedNames.delete(key);
   if(mode==='form'&&(!routeCity||stations||routeCity===key))message('Falta parte del callejero. Puedes elegir un punto del mapa.')
  }).finally(()=>{
   pendingNames--;
   if(!$('suggestions').hidden&&document.activeElement===$(current))search()
  })
 }
}
function cancelPick(){
 picking=false;show('cancelPoint',false);note('');fold(false);
 $('chart').classList.remove('picking');$('land').style.cursor=''
}
$('pin').onclick=()=>{
 interruptPlan();endSearch();message('');picking=true;fold(true);show('cancelPoint');
 $('chart').classList.add('picking');$('land').style.cursor='crosshair';
 if(endpoints[current]||!routeCity)map.focus(endpoints[current]||townCentre(active),15);
 note('Toca el mapa para elegir '+(current==='origin'?'el origen':'el destino'))
};
$('cancelPoint').onclick=cancelPick;
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.defaultPrevented||mode==='urban'||e.target.closest('input,select,#suggestions'))return;
 if(picking)cancelPick();
 else if(!$('suggestions').hidden)endSearch();
 else if(mode==='results')edit();
 else if(routeCity)$('backCity').click()
});
function pointAt(field,lat,lon,name){
 const [x,z]=project(lon,lat),p=mapPoint(x,z,name,routeCity?net?.lookup:null,address.nearby);
 if(!p||routeCity&&p.c!==routeCity){
  const help=routeCity?'Elige un punto en '+codes[routeCity]+' y alrededores o pulsa «Entre ciudades».':'Elige un punto en una capital o en el entorno de '+codes.ar+', o busca una parada.';
  return picking?note(help):message(help,true)
 }
 set(field,p)
}
function pickLocation({lat,lng}){if(picking)pointAt(current,lat,lng)}
$('locate').onclick=async()=>{
 if(picking)cancelPick();
 interruptPlan();endSearch();message('Localizando…');
 const field=current,ticket=locationAttempt;
 try{
  const p=await readPosition(navigator.geolocation);
  if(mode!=='form'||ticket!==locationAttempt)return;
  const c=town(p.x,p.z);
  if(mapImprecise(p)||p.accuracy>2500){message('La ubicación es demasiado imprecisa para fijar el punto. Elígelo en el mapa.',true);return}
  if(!c||routeCity&&c!==routeCity){
   if(!imprecise(p))return openBoard({point:p,field,other:endpoints[field==='origin'?'target':'origin']});
   message(routeCity?'Tu ubicación queda fuera de '+codes[routeCity]+'. Usa «Entre ciudades» o elige el punto en el mapa.':'Tu ubicación queda fuera de las capitales y Arrasate. Busca una parada o marca el punto en el mapa.',true);
   return
  }
  message(imprecise(p)?'Punto fijado con ubicación aproximada.':'');
  pointAt(field,p.lat,p.lng,'Mi ubicación')
 }catch(e){
  if(mode==='form'&&ticket===locationAttempt)message(e.message||'No se pudo obtener tu ubicación.',true)
 }
};
function loading(value){
 $('go').disabled=value;$('go').innerHTML=value?'Calculando rutas…':initialGo;
 $('inputForm').setAttribute('aria-busy',String(value))
}
function run(){
 $('scr').scrollTop=0;
 locationAttempt++;if(picking)cancelPick();endSearch();
 const a=endpoints.origin,b=endpoints.target;
 if(!a||!b){
  const field=!a?'origin':'target';
  $(field).focus();message('Elige '+(!a?'el origen':'el destino')+' en la lista o en el mapa.',true);return
 }
 if(Math.hypot(a.x-b.x,a.z-b.z)<5)return message('El origen y el destino coinciden.',true);
 const when=$('when').value,live=when==='now',t=local(),[h,m]=$('at').value.split(':').map(Number);
 if(!live&&!Number.isFinite(h+m))return message('Indica una hora válida.',true);
 query={kind:'plan',a,b,day:live?t.day:$('date').value,time:live?t.time:h*3600+m*60,now:live,arrive:when==='arrive',margin:+$('margin').value,pref:$('preference').value,flat:$('flat').checked,preferred,id:++request};
 busy=true;loading(true);message('Comparando salidas, trayectos a pie y márgenes de enlace…');
 showEndpoints();worker.postMessage(query)
}
$('go').onclick=run;
$('replan').onclick=()=>{
 edit();
 if(!query.arrive&&query.day===local().day&&query.time<local().time)$('when').value='now';
 $('when').onchange();run()
};
$('returnTrip').onclick=()=>{edit();reverse();$('when').value='now';$('when').onchange()};
function sourceRows(status){
 const open=$('sources26').querySelector('details')?.open;
 $('sources26').innerHTML=`<details ${open?'open':''}><summary>Fuentes y cobertura</summary>${status.map(s=>`<div class="srcRow"><b>${esc(s.name)}</b><span>${s.missing?'Calendario no disponible':!s.n?'Sin salidas':s.mirror?'Estimado · horario publicado':s.updates?'Con actualizaciones':'Horario publicado'}</span></div>${s.sources?.length?'<p class="sources27">'+s.sources.map(f=>esc(f.source)+' · '+(!f.ok?'sin respuesta':f.n?f.n+' posiciones recientes':'sin posiciones recientes')).join('<br>')+'</p>':''}`).join('')}
 <p>Elige «Líneas visibles» para personalizar el mapa. El planificador busca en toda la red. En las zonas exteriores la cartografía 3D es simplificada. Algunas líneas se abren en 2D.</p>
 <p>Cercanías · <a href="https://data.renfe.com/es/dataset/horarios-cercanias" target="_blank" rel="noopener">Renfe Open Data</a>. La posición publicada se ajusta a la vía. El retraso se calcula con las previsiones de Renfe. «Horario» indica que no hay previsión reciente.</p>
 <p>Las posiciones publicadas se asocian a un viaje y se comprueba su antigüedad y proximidad al recorrido. En el metro, los tramos subterráneos se representan en superficie. Cuando Euskotren publica tiempos idénticos al horario teórico sin desvío real, se marca como «Estimado · horario publicado».</p>
 <p>Horarios y avisos de Moveuskadi, CTB, operadores y Renfe. Andenes del panel municipal de Vitoria cuando se identifica la expedición. El seguimiento se actualiza cada 30 s con la pantalla abierta. Cada tramo indica si dispone de una previsión reciente.</p>
 <p>Tiempos a pie estimados. Comprueba los accesos, el andén y los billetes con el operador. Los transbordos no están garantizados.</p>
 <p>Tiempo real de Bizkaibus, Bilbobus, Metro Bilbao y La Unión · <a href="https://data.ctb.eus/" target="_blank" rel="noopener">CTB, Diputación Foral de Bizkaia y Ayuntamiento de Bilbao</a> (CC BY 4.0). PESA · <a href="https://nap.transportes.gob.es/ConjuntoDato/Detail/1032" target="_blank" rel="noopener">GTFS-RT y SIRI</a>.</p>
 <p>Salud, ambiente y callejero · Registro Vasco de DEA (mensual), directorio de farmacias (guardias en los colegios provinciales), calidad del aire horaria con desfase, red de polen en capitales y callejero oficial NORA · <a href="https://opendata.euskadi.eus/" target="_blank" rel="noopener">Open Data Euskadi / geoEuskadi</a>.</p>
 <p>Relieve adaptado de <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Mapzen Terrain Tiles</a>. EU-DEM, datos e información de Copernicus financiados por la Unión Europea. GMTED2010 y SRTM del USGS. ETOPO1 de NOAA.</p>
 <p>Cartografía y portales © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>. Las alturas del modelo 3D son aproximadas. Algunas manzanas se han deducido de sus portales y los monumentos son interpretaciones sobre su planta real.</p></details>`
}
const chip=l=>`<span class="chip26" style="--tint:${tint(l)}">${icon(l.mode||l.type||'bus',16)}${esc(l.k)}</span>`;
const exchanges=o=>!o.count?'A pie':o.count===1?'Directo':(o.count-1)+' transbordo'+(o.count===2?'':'s');
function legHTML(l,i){
 const walk=l.kind==='walk';
 const detail=walk?l.steps.map(s=>`<p>${s.turn?'Gira a la '+esc(s.turn)+' · ':''}${esc(s.name)} · ${km(s.len)}</p>`).join(''):l.via.map(([name,time])=>`<p>${fmt(time)} · ${esc(name)}</p>`).join('');
 return `<article class="routeStep ${l.kind}" style="--tint:${tint(l)}">
 <button class="rideTitle" data-leg="${i}" title="Ver tramo en el mapa">
 ${walk?icon('walk'):chip(l)}<span class="pathName">${walk?'A pie · '+duration(l.sec)+' · '+km(l.metres):'Hacia '+esc(l.dest)}</span>${icon('focus',16)}</button>
 ${walk?'':`<small>${esc(l.operator)}${l.regional?' · Interurbano':''}${l.source&&l.source!=='GTFS'?' · '+esc(l.source):''}</small>`}
 <div id="times${i}"></div>
 ${walk&&l.stairs?'<small>Hay escaleras</small>':''}${walk&&l.gap>45?'<small>Acceso aproximado hasta la vía más próxima.</small>':''}
 ${detail?`<details><summary>${walk?'Indicaciones':l.via.length+' parada'+(l.via.length>1?'s':'')+' · horas al calcular'}</summary>${detail}</details>`:''}
 </article>`
}
function drawOptions(){
 const box=$('itOptions'),focus=document.activeElement?.dataset.option;
 show('compareRoutes',result.options.length>1);
 $('compareTitle').textContent='Comparar '+result.options.length+' rutas';
 box.innerHTML=result.options.map((o,i)=>{
  const t=result.tracking[i],line=o.connection||o.legs.filter(l=>l.k).map(l=>l.k).join(' → ');
  const info=(o.count?exchanges(o)+' · ':'')+km(o.walking)+' a\u00a0pie';
  return '<button class="option26" data-option="'+i+'" aria-pressed="'+(i===index)+'">'+
   '<b>'+esc(line||'A\u00a0pie')+' · '+duration(t.end-o.start)+'</b><span>'+fmt(o.start)+' → '+fmt(t.end)+'</span>'+
   '<span>'+info+'</span></button>'
 }).join('');
 if(focus!=null)box.children[focus]?.focus({preventScroll:true})
}
const span=(t,n)=>`<div class="stepTimes"><b>${fmt(t)}</b><span>${esc(n)}</span></div>`;
const incCache=new Map(),wxCache={data:[],due:0,pending:null};
let shownIncidents=[];
function loadRouteContext(cities){
 const nowSec=Date.now()/1000;
 if(!wxCache.pending&&nowSec>=wxCache.due){
  wxCache.pending=fetch('/api/weather/alerts',{signal:AbortSignal.timeout(10000)})
   .then(r=>r.ok?r.json():null)
   .then(d=>{if(Array.isArray(d?.alerts)){wxCache.data=d.alerts;wxCache.due=Date.now()/1000+600}else wxCache.due=Date.now()/1000+120})
   .catch(()=>{wxCache.due=Date.now()/1000+120})
   .finally(()=>{wxCache.pending=null;if(mode==='results')renderRouteContext()})
 }
 if(query?.day!==local().day)return;
 for(const c of cities){
  const cur=incCache.get(c);
  if(cur?.pending||cur&&nowSec<cur.due)continue;
  const entry={data:cur?.data||[],due:0,pending:null};
  incCache.set(c,entry);
  const href=c==='vg'?'/api/incidents':'/api/metro/'+c+'/incident';
  entry.pending=fetch(href,{cache:'no-store',signal:AbortSignal.timeout(10000)})
   .then(r=>r.ok?r.json():null)
   .then(d=>{
    if(d?.rows){entry.data=normalizeIncidents(c,d);entry.due=Date.now()/1000+90}
    else entry.due=Date.now()/1000+45
   })
   .catch(()=>{entry.due=Date.now()/1000+45})
   .finally(()=>{entry.pending=null;if(mode==='results')renderRouteContext()})
 }
}
function renderRouteContext(){
 const box=$('routeContext26');
 if(!box)return;
 if(mode!=='results'||!result?.options?.[index]||!query){shownIncidents=[];box.innerHTML='';return}
 const o=result.options[index],cities=routeCities(query,o);
 const incidents=cities.flatMap(c=>incCache.get(c)?.data||[]);
 const {weather,incidents:hits}=routeAdvisories({option:o,day:query.day,cities,incidents,weatherAlerts:wxCache.data,isToday:query.day===local().day});
 shownIncidents=hits;
 const wxHtml=weather.map(a=>`<div class="wxAlert" data-level="${esc(a.level)}"><b>${icon('warning',16)} ${esc(formatWeatherAlert(a))}</b>${a.description?`<small>${esc(a.description)}</small>`:''}${a.url?`<small><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Boletín oficial ↗</a></small>`:''}</div>`).join('');
 const incHtml=hits.map((p,i)=>`<button type="button" class="routeInc26" data-ctx-inc="${i}">${icon('warning',16)}<span><b>${esc(p.category)} en tu recorrido · ${esc(p.name)}</b><small>${esc([p.detail,p.src==='ct'?'Ayuntamiento':'Trafikoa',p.partial?'Aviso reciente · puede haber finalizado':'Vigencia sujeta a actualización'].filter(Boolean).join(' · '))}</small></span></button>`).join('');
 box.innerHTML=wxHtml+incHtml
}
function monitor(){
 const o=result.options[index],tr=result.tracking[index];
 const atRisk=tr.issues.length||query.arrive&&tr.end>query.time;
 const live=tr.events.filter(e=>!e.mirror&&(e.delay!=null||e.endDelay!=null));
 const regional=o.legs.find(l=>l.regional);
 drawOptions();
 $('itinerary').innerHTML=`<div class="summary26"><div><strong>${fmt(o.start)} → ${fmt(tr.end)}</strong><small>${duration(tr.end-o.start)} · ${o.count?exchanges(o)+(o.walking?' · '+km(o.walking)+' a\u00a0pie':''):km(o.walking)+' a\u00a0pie'}</small></div><button id="whole" aria-label="Ver todo el recorrido">${icon('focus')}</button></div>
 ${regional?`<div class="journeyMeta"><span>${esc(regional.operator)}</span>${chip(regional)}</div>`:''}`;
 $('whole').onclick=map.center;
 let cursor=o.start;
 for(const [i,l] of o.legs.entries()){
  const elem=$('times'+i);
  if(l.kind==='walk'){
   elem.innerHTML=span(cursor+l.sec,l.to);cursor+=l.sec;continue
  }
  const e=tr.events.find(e=>e.index===i);
  if(!e){elem.innerHTML='<small class="timing">Servicio sin confirmar</small>';cursor=l.arrive;continue}
  const rt=!e.mirror&&(e.delay!=null||e.endDelay!=null);
  const delta=e.mirror?'Estimado · horario publicado (sin desvío real en el feed)':rt?('Previsión · '+(e.delay!=null?minutes(e.delay)+' al salir':'')+(e.endDelay!=null&&e.delay!==e.endDelay?' · '+minutes(e.endDelay)+' al llegar':'')+' · Horario '+fmt(l.scheduled)+'–'+fmt(l.due)):'Horario publicado · Sin ajuste en directo';
  const gap=e.gap<0?'Faltan '+duration(-e.gap)+' para enlazar':Math.floor(e.gap/60)+' min de margen';
  const buffer=(l.regional||e.transfer)?`<b class="legWatch ${e.risk?'warn26':''}">${gap} · ${l.regional?'Objetivo '+query.margin+' min':'Transbordo'}${e.dep>e.by?' · Embarca antes de '+fmt(e.by):''}</b>`:'';
  const platform=e.platform?' · Andén '+e.platform.name+' (provisional)':'';
  elem.innerHTML=buffer+span(e.dep,l.from+(e.platform?.dep?platform:''))+span(e.end,l.to+(e.platform?.dep?'':platform))+`<small class="timing">${delta}</small>`+
    (e.notice?`<b class="legWatch warn26">${esc(e.notice)}</b>`:'')+
    (isPublished(e.vehicle)?`<button class="live26" data-live="${i}">${icon('locate',16)}Ver vehículo · Posición publicada</button>`:'')+
    (o.legs.slice(i+1).some(l=>l.kind==='ride')?`<button class="live26 another26" data-continue="${i}">${icon('directions',16)}Recalcular desde ${esc(l.to)}</button>`:'');
  cursor=e.end
 }
 const issues=tr.issues.map(i=>esc(i.text));
 if(query.arrive&&tr.end>query.time)issues.push('Llegada posterior a la hora solicitada');
 const later=result.clock>o.start+60;
 const summary=live.length?`Previsión actualizada en ${live.length} de ${o.count} tramos`:o.count?'Según horarios publicados':'Tiempo a pie estimado';
 const alternatives=result.tracking.findIndex((t,i)=>i!==index&&!t.issues.length&&result.options[i].start>=result.clock&&(!query.arrive||t.end<=query.time));
 $('liveState').innerHTML=`<div class="alert26 ${atRisk?'risk':''}">
 <b>${atRisk?issues.join(' · '):summary}</b>
 ${atRisk?'La combinación puede dejar de ser viable. ':''}
 ${tr.changed?'Han cambiado las horas previstas. ':''}
 ${!navigator.onLine?'Sin conexión. ':''}${query.day===local().day&&o.count?'Revisado a las '+hh(local().time)+' · Cada 30 s. ':''}
 ${later?'Si aún no has salido, actualiza la ruta. ':''}
 ${atRisk&&alternatives>=0?`<button data-option="${alternatives}">Ver alternativa de las ${fmt(result.options[alternatives].start)}</button>`:''}
 ${atRisk||later?'<button id="nowAgain">Recalcular desde el origen</button>':''}</div>`;
 if($('nowAgain'))$('nowAgain').onclick=$('replan').onclick;
 renderRouteContext();
 map.vehicles(tr.events.flatMap(e=>isPublished(e.vehicle)?[e.vehicle]:[]))
}
function option(i){
 index=i;const o=result.options[index];
 $('queryTitle').innerHTML=`<h2>${esc(query.a.name)} → ${esc(query.b.name)}</h2><small>${shortDay(query.day)} · ${query.arrive?'Llegar antes de':'Salir desde'} ${fmt(result.time)}${query.flat?' · Sin escaleras registradas':''}</small>`+
 (preferred?`<div class="notice26">${o.chosen?'Salida seleccionada · '+esc(preferred.label):'Alternativa a '+esc(preferred.label)+'. Revisa la hora y el margen.'}</div>`:'');
 $('chain').innerHTML=o.legs.map(legHTML).join('');
 $('scr').scrollTop=0;map.journey(query.a,query.b,o,trip3d);monitor();loadRouteContext(routeCities(query,o))
}
$('itineraries').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-option')){
  if(smallView())$('compareRoutes').open=false;
  option(+b.dataset.option)
 }
 if(b.hasAttribute('data-leg'))map.leg(result.options[index].legs[+b.dataset.leg]);
 if(b.hasAttribute('data-ctx-inc')){
  const inc=shownIncidents[+b.dataset.ctxInc];
  if(inc)map.focus({x:inc.x,z:inc.z},16)
 }
 if(b.hasAttribute('data-continue')){
  const p=result.options[index].legs[+b.dataset.continue].alight;
  edit();preferred=null;show('prefill',false);
  set('origin',p);$('when').value='now';$('when').onchange();run();return
 }
 if(b.hasAttribute('data-live')){
  const p=result.tracking[index].events.find(t=>t.index===+b.dataset.live)?.vehicle;
  if(isPublished(p))map.focus(p)
 }
};
const display=lineView(show=>{
 if(!show&&selected?.uid)clearSelection();
 drawFleet(true)
});
let networkReady=false,livePending=false,earlyTimer=0,vehicles=[],stops=[],urbanAlerts=[],urbanStatus=[],selected=null,routeLine=null,following=null,d3=true,selectionList=[];
let auto2d=false,net=null,tab='lines',solo=null,variant=null,zone=null,page=50,operator='';
const alertsForLine=k=>urbanAlerts.filter(a=>a.lines.includes(k));
const alertsForStop=s=>urbanAlerts.filter(a=>a.stops.includes(s.key)||s.lines?.some(k=>a.lines.includes(k)));
function applyLines(){
 clearSelection();solo=variant=zone=null;operator='';$('zone27').value='';$('line').value='';
 tabView('lines');drawFleet(true);
 fitSelection()
}
function fitSelection(){
 const list=drawn?.lines.filter(l=>drawn.set.has(l.k));
 fitPending=list?.some(l=>!l.paths.length);
 if(fitPending)return;
 if(list?.length===1)map.fit(net.paths[list[0].paths[0]]);
 else if(list?.length&&list.length<=5&&list.every(l=>l.operator.startsWith('renfe_')))map.fit(list.flatMap(l=>net.paths[l.paths[0]]))
}
const picker=linePicker(applyLines);
const linked=$('linkedLines30');
linked.onclick=()=>{
 if(!net||!networkReady)return;
 picker.open()
};
const isTrain=op=>op?.startsWith('renfe_');
const zoneList=()=>townPoints(active);
const nearZone=p=>!zone||Math.hypot(p.x-zone.x,p.z-zone.z)<(zone.name==='Bilbao'||zone.name==='Donostia'?3600:1950);
const sorted=(a,b)=>a.k.localeCompare(b.k,'es',{numeric:true});
const match=(q,...fields)=>!q||norm(fields.join(' ')).includes(q);
function clearHiddenSelection(){
 if(selected?.k&&!picker.allows(selected.k)||selected?.lines&&!selected.lines.some(picker.allows))clearSelection()
}
function clearSelection(){
 selected=following=routeLine=null;showSelection()
}
function zoneSelect(name){
 zone=zoneList().find(p=>norm(p.name)===norm(name||''))||null;
 $('zone27').value=zone?.name||'';
 clearSelection();solo=variant=null;operator='';page=50;$('line').value='';
 if(zone)map.focus(zone,14.4,2650);else map.center();
 drawFleet(true)
}
$('zone27').onchange=e=>zoneSelect(e.target.value);
$('whole27').onclick=()=>{
 if(urbanLayers.kind)return urbanLayers.fitPoints();
 zoneSelect('');
 const b=areaBoxes[active];
 if(b)map.fit([project(b[0],b[1]),project(b[2],b[3])])
};
function tabView(value){
 tab=value;page=50;
 for(const b of $('tabs27').children)b.setAttribute('aria-pressed',String(tab===b.dataset.list))
}
$('tabs27').onclick=e=>{
 const b=e.target.closest('button');
 if(!b)return;
 if(b.dataset.list==='lines'){solo=variant=null;clearSelection()}
 tabView(b.dataset.list);drawFleet(true)
};
function rows27(items,title,more=true){
 const content=items.slice(0,page).map(p=>{
  const id=selectionList.push(p)-1;
  const desc=p.uid?(p.gps?'GPS · '+(p.provider||'Operador'):'Estimado · horario')+' · '+(p.waiting?'Pendiente de salida':p.next)+(p.delay!=null?' · '+(p.mirror?'Horario publicado':minutes(p.delay)):''):
   (p.times?.filter(t=>drawn.set.has(t[0])&&(variant==null||variant===t[5])).slice(0,2).map(([k,t])=>k+' · '+fmt(t)).join('  /  ')||p.lines.filter(k=>drawn.set.has(k)).slice(0,4).join(' · '));
  return `<button class="townItem" data-urban="${id}">${p.uid?chip(p):icon('pin',17)}<span>${esc(p.dest||p.name)}<small>${esc(desc)}</small></span></button>`
 }).join('');
 return (title?`<h3>${esc(title)} · ${items.length}</h3>`:'')+content+(more&&page<items.length?'<button class="minor26" data-more>Mostrar más</button>':'')
}
const expandedGroups=new Set();
function favStrip27(){
 const favs=loadFavorites(active);
 if(!favs.length)return '';
 const byKey=new Map(stops.map(s=>[s.key,s]));
 return '<div class="favStrip"><h3>'+icon('star',14)+' Paradas favoritas</h3><div class="favChips">'+favs.map(f=>{
  const s=byKey.get(f.id)||net?.stops?.[f.id];
  const next=s?.times?.[0];
  const hasAlert=s?alertsForStop(s).length>0:alertsForStop({key:f.id,lines:f.lines}).length>0;
  return '<button type="button" class="favChip'+(hasAlert?' hasAlert':'')+'" data-fav-open="'+esc(f.id)+'" title="'+esc(f.name+(hasAlert?' · Aviso activo':''))+'"><span>'+esc(f.name)+'</span>'+(next?'<small>'+fmt(next[1])+'</small>':'')+'</button>'
 }).join('')+'</div></div>'
}
const liveOpsNow=new Set(['metro_bilbao','renfe_bi','renfe_ss','bizkaibus','dbus']);
let lastLiveMeta=null;
function gpsHintMeta(enabled){
 const off=!enabled.length&&!Object.keys(net.lines).some(picker.allows)&&!solo;
 const activeLines=enabled.map(k=>net.lines[k]).filter(Boolean);
 const ops=[...new Set(activeLines.map(l=>l.operator))];
 const scheduleOnly=activeLines.length>0&&ops.every(op=>!hasLiveGps(op));
 const opLabel=ops.map(op=>op==='euskotren'&&active==='ss'?'Euskotren · Topo':opName[op]||op).slice(0,2).join(' y ');
 const set=new Set(enabled);
 const otherLive=vehicles.filter(v=>isPublished(v)&&(!v.remote||!d3)&&!set.has(v.k)).length;
 return {off,scheduleOnly,opLabel,otherLive}
}
function liveHintHTML(meta,gpsCount,estCount){
 if(gpsCount>0||meta.off||livePending||busy||!networkReady)return '';
 const cityLive=active==='bi'?'Metro, Cercanías y Bizkaibus':'Dbus y Cercanías';
 if(estCount>0){
  return `<div class="liveHint" data-kind="estimated"><b>En movimiento por horario oficial (sin GPS)</b><p>${esc(meta.opLabel||'Esta selección')} no envía coordenadas GPS ahora. Mostramos ${estCount} ${estCount===1?'vehículo estimado':'vehículos estimados'} en ámbar según horario.</p><button type="button" class="wxOpenBtn" data-live-gps>${icon('radar',16)} Ver líneas con GPS (${cityLive})</button></div>`
 }
 if(meta.scheduleOnly){
  return `<div class="liveHint" data-kind="schedule"><b>Solo horarios en esta selección</b><p>${esc(meta.opLabel||'Este servicio')} no publica ubicación GPS en directo. Puedes consultar las salidas en <strong>Paradas</strong>.</p><button type="button" class="wxOpenBtn" data-live-gps>${icon('radar',16)} Ver líneas con GPS (${cityLive})</button></div>`
 }
 return `<div class="liveHint" data-kind="empty"><b>${esc(meta.opLabel||'Esta selección')} sin vehículos activos ahora</b><p>Puedes ver próximas salidas en <strong>Paradas</strong> o activar las redes con GPS en vivo.</p><button type="button" class="wxOpenBtn" data-live-gps>${icon('radar',16)} Ver líneas con GPS (${cityLive})</button></div>`
}
function lineCards(lines,q,filter,gpsByKey=new Map(),estByKey=new Map(),hintHtml=''){
 const list=lines,groups=lineGroups(Object.values(net.lines));
 const row=l=>{
  const hasAlert=alertsForLine(l.k).length>0;
  return '<div class="route" style="--c:'+l.color+'"><button class="lineName" data-code="'+esc(l.k)+'" aria-label="Ver '+esc(l.k+' · '+l.name)+'"><span class="pic">'+icon(l.mode,21)+'</span><span><b>'+esc(l.k)+(hasAlert?'<em class="lineAlert" title="Aviso de servicio activo">Aviso</em>':'')+'</b><small>'+esc(l.name||opName[l.operator])+'</small></span></button><button class="toggle" role="switch" aria-label="Mostrar '+esc(l.k)+'" aria-checked="'+picker.allows(l.k)+'" data-switch="'+esc(l.k)+'"></button></div>'
 };
 const buttons='<div class="lineManage"><button data-set="primary">Principales</button><button data-set="all">Todas</button><button data-set="none">Ocultar todas</button></div>';
 const sections=lineGroups(list).map(({id,label,ico,items})=>{
  const family=groups.find(g=>g.id===id).items;
  const count=family.filter(l=>picker.allows(l.k)).length;
  const gpsInGroup=family.reduce((sum,l)=>sum+(gpsByKey.get(l.k)||0),0);
  const estInGroup=family.reduce((sum,l)=>sum+(estByKey.get(l.k)||0),0);
  const tag=gpsInGroup&&estInGroup?' · <b class="gpsTag">'+gpsInGroup+' GPS</b> · <span class="estTag">'+estInGroup+' est.</span>':gpsInGroup?' · <b class="gpsTag">'+gpsInGroup+' GPS</b>':estInGroup?' · <span class="estTag">'+estInGroup+' est.</span>':family.every(l=>!hasLiveGps(l.operator))?' · Horario':!count&&family.some(l=>liveOpsNow.has(l.operator))?' · Con GPS':'';
  const open=!!q||!!operator||expandedGroups.has(id);
  const title=esc(label);
  return '<section class="service30"><div class="group30">'+
   '<button data-expand="'+id+'" aria-controls="group-'+id+'" aria-expanded="'+open+'">'+icon(ico,18)+'<span>'+title+'</span><small>'+count+'/'+family.length+tag+'</small>'+icon('down',15)+'</button>'+
   groupButtons(id,title,count)+'</div>'+
   '<div id="group-'+id+'" '+(open?'':'hidden')+'>'+(open?items.map(row).join(''):'')+'</div></section>'
 }).join('');
 const more=(!q&&!operator?'<details class="moreLines"><summary>Por operador</summary>'+filter+operators(list,q)+'</details>':'');
 return (!q&&!operator&&!solo?favStrip27():'')+buttons+hintHtml+(operator||q?filter:'')+sections+more
}
function operators(lines,q){
 const groups=new Map();
 for(const l of lines.sort((a,b)=>Number(coreLine(b.k))-Number(coreLine(a.k))||sorted(a,b))){
  if(!groups.has(l.operator))groups.set(l.operator,[]);
  groups.get(l.operator).push(l)
 }
 const ops=centres[active].local;
 const rank=op=>isTrain(op)?-4:op==='pesa'?99:op==='metro_bilbao'?-3:op==='euskotren'?-2:ops.indexOf(op);
 let s='';
 for(const [op,list] of [...groups].sort(([a],[b])=>rank(a)-rank(b))){
  const title=op==='euskotren'&&active==='ss'?'Euskotren · Topo':opName[op]||op;
  s+=`<section class="operator27"><h3>${esc(title)}<small>${list.length}</small></h3><div>`+
   list.map(l=>`<button data-code="${esc(l.k)}" style="--ink:${l.color}" title="${esc(l.k+' · '+l.name)}" aria-label="Ver ${esc(l.k+' · '+l.name)}">${coreLine(l.k)?icon(l.mode,16):''}${esc(l.k)}</button>`).join('')+'</div></section>'
 }
 const other=net.missing.filter(m=>(!operator||operator===m.op)&&!zone&&match(q,m.name,m.k,opName[m.op]));
 if(other.length)s+=`<details class="missing27"><summary>Sin viajes publicados · ${other.length}</summary>${other.map(m=>`<p>${esc(m.k+' · '+m.name)}</p>`).join('')}</details>`;
 return s
}
function fullPoints(){
 if(!net||!solo)return [];
 const l=net.lines[solo];
 return variant!=null?net.paths[net.patterns[variant].pi]:l.paths.flatMap(pi=>net.paths[pi])
}
async function fitLine(){
 const points=fullPoints();
 if(!points.length)return;
 if(d3&&!isTrain(net.lines[solo]?.operator)&&areaBoxes[active]&&points.some(([x,z])=>town(x,z)!==active)){
  auto2d=true;d3=false;await showCity()
 }
 if(mode==='urban'&&solo)map.fit(points)
}
function lineHeader(){
 const box=$('route27'),l=net?.lines[solo];
 show('route27',!!l);if(!l){box.innerHTML='';return}
 const inLine=vehicles.filter(v=>isDisplayable(v)&&v.k===solo&&(!v.remote||!d3)&&(variant==null||v.variant===variant));
 const gpsLine=inLine.filter(v=>isPublished(v)).length,estLine=inLine.length-gpsLine;
 const fleetSummary=gpsLine&&estLine?`${gpsLine} GPS · ${estLine} est.`:gpsLine?`${gpsLine} GPS`:estLine?`${estLine} est.`:'0 en marcha';
 const options=l.variants.map((id,i)=>{
  const p=net.patterns[id],a=net.stops[p.points[0][0]],b=net.stops[p.points.at(-1)[0]];
  return `<option value="${id}" ${variant===id?'selected':''}>${i+1} · ${esc(a.name+' → '+b.name)} · ${p.points.length} paradas</option>`
 }).join('');
 const sources=new Set(l.variants.filter(id=>variant==null||variant===id).map(id=>net.patterns[id].source));
 const lineAlerts=alertsForLine(solo);
 const mirrorNote=l.operator==='euskotren'&&(l.k==='TR'||urbanStatus.some(s=>s.op==='euskotren'&&s.mirror))?'<small class="mirrorNote">Euskotren · el feed RT puede reflejar el horario teórico sin desvío real.</small>':'';
 box.innerHTML=`<div>${chip(l)}<b>${esc(opName[l.operator])}</b><button data-back27 aria-label="Volver a todas las líneas">${icon('x',19)}</button></div>
  <h3>${esc(l.name)}</h3><small>${l.count} paradas · ${fleetSummary} · ${esc([...sources].join(' / '))}</small>
  ${mirrorNote}
  ${lineAlerts.map(a=>'<p class="warn26">'+esc(a.text||a.title)+'</p>').join('')}
  <select id="sense27" aria-label="Sentido y recorrido"><option value="">Todos los recorridos</option>${options}</select>
  <button data-fit27>${icon('focus',16)} Ver línea completa</button>`
}
$('route27').onchange=e=>{
 if(e.target.id!=='sense27')return;
 variant=e.target.value===''?null:+e.target.value;
 clearSelection();tabView('stops');drawFleet(true);fitLine()
};
function chooseLine(k){
 if(!net?.lines[k])return;
 clearSelection();zone=null;$('zone27').value='';operator='';solo=k;variant=null;
 $('line').value='';tabView('stops');$('scr').scrollTop=0;drawFleet(true);fitPending=!net.lines[k].paths.length;fitLine();if(smallView())fold(true)
}
$('route27').onclick=e=>{
 if(e.target.closest('[data-back27]')){clearSelection();solo=variant=null;tabView('lines');drawFleet(true);map.center()}
 else if(e.target.closest('[data-fit27]')){clearSelection();drawFleet(true);fitLine()}
};
let drawn=null,shownVehicles=[],lastList,fitPending=false,lastDemand;
function demand(){
 const url=new URLSearchParams(location.search);
 const preset=url.get('ciudad')===active?url.get('lineas'):null;
 const focus=solo||(!networkReady&&params.get('ciudad')===active&&params.get('linea'));
 return {keys:picker.keys(),preset,extra:focus&&!picker.allows(focus)?focus:null}
}
function drawFleet(reset){
 if(!net||!networkReady){
  show('route27',false);
  shownVehicles=[];map.paint({vehicles:[],stops:[],weather:urbanLayers.weather,mobility:urbanLayers.frame(),},true);
  return
 }
 picker.isolate(solo);
 if(reset&&mode==='urban'&&lastDemand!==JSON.stringify(demand())){
  request++;fitPending=false;refresh(true)
 }
 const q=norm($('line').value),line=net.lines[solo];
 const pattern=variant!=null?net.patterns[variant]:null;
 if(reset||!drawn){
  const nearby=stops.filter(p=>p.c===active&&nearZone(p));
  if(zone||q)for(const [x,z,name,area,lines] of net.lookup||[])if(nearZone({x,z}))nearby.push({name,area,lines});
  const nearLines=new Set(nearby.flatMap(p=>p.lines));
  let lines=Object.values(net.lines).filter(l=>(tab==='lines'||solo||q||picker.allows(l.k))&&(!zone||nearLines.has(l.k))&&(!operator||l.operator===operator)&&(!solo||l.k===solo));
  const stopHit=nearby.filter(p=>match(q,p.name,p.area,p.lines.join(' ')));
  if(q){
   const found=new Set(stopHit.flatMap(s=>s.lines)),exact=lines.find(l=>norm(l.k)===q);
   lines=exact?[exact]:lines.filter(l=>match(q,l.k,l.name,opName[l.operator],...l.destinations)||found.has(l.k))
  }
  // Hidden lines stay searchable. Show one on the map only when explicitly selected.
  const enabled=lines.filter(l=>solo||picker.allows(l.k)).map(l=>l.k),set=new Set(enabled);
  const keys=pattern?new Set(pattern.points.map(p=>p[0])):null;
  const filtered=stops.filter(s=>(s.c===active||solo&&!d3)&&s.lines.some(k=>set.has(k))&&(!keys||keys.has(s.key)));
  const ss=filtered.filter(s=>nearZone(s)&&(!q||match(q,s.name,s.area,s.lines.join(' '))));
  drawn={lines,enabled,set,ss,filtered}
 }
 const {lines,enabled,set,ss,filtered}=drawn;
 const visible=vehicles.filter(p=>isDisplayable(p)&&(!p.remote||solo&&!d3||following===p.uid&&!d3)&&(p.uid===following||set.has(p.k)&&(!pattern||p.variant===variant)));
 shownVehicles=visible;
 if(following&&!vehicles.some(v=>v.uid===following&&isDisplayable(v)))following=null;
 lastLiveMeta=gpsHintMeta(enabled);
 timeView.update(visible.filter(nearZone),!networkReady||livePending||(busy&&!vehicles.length),!display.vehicles,lastLiveMeta);
 const choice={service:selected?.service?selected:null,stopKeys:pattern?pattern.points.map(p=>p[0]):null,explicit:picker.custom()||!!operator,sid:selected?.key,uid:selected?.uid,k:selected?.k||solo||(enabled.length===1?enabled[0]:null),pi:pattern?.pi};
 map.paint({weather:urbanLayers.weather,mobility:urbanLayers.frame(),vehicles:display.vehicles?visible:[],stops:filtered,line:routeLine,follow:following,net,enabled,choice,solo,variant:pattern?.pi},reset);
 if(reset){
  const shown=visible.filter(nearZone),gpsCount=shown.filter(v=>isPublished(v)).length,estCount=shown.length-gpsCount;
  const off=lastLiveMeta.off;
  linked.disabled=false;linked.dataset.off=String(off);
  linked.querySelector('b').textContent='Elegir líneas';
  $('linkedCount30').textContent=off?'Líneas apagadas':enabled.length+(enabled.length===1?' línea · ':' líneas · ')+(gpsCount&&estCount?gpsCount+' GPS · '+estCount+' est.':gpsCount?gpsCount+' GPS':estCount?estCount+' est.':'sin vehículos');
  $('urbanCount').textContent=off?'Líneas apagadas. Usa «Mostrar» en un grupo o elige «Principales».':gpsCount&&estCount?`${gpsCount} con GPS · ${estCount} estimados por horario`:gpsCount?`${gpsCount} ${gpsCount===1?'posición GPS publicada':'posiciones GPS publicadas'}`:estCount?`${estCount} ${estCount===1?'vehículo estimado':'vehículos estimados'} por horario (sin GPS)`:livePending?'Consultando posiciones en directo…':lastLiveMeta.scheduleOnly?'Sin salidas activas ahora en estas líneas. Consulta las paradas.':'Sin vehículos en marcha ahora en estas líneas. Consulta las paradas o activa otras redes.';
  if(busy&&enabled.some(k=>!net.lines[k].paths.length))$('urbanCount').textContent='Cargando líneas seleccionadas…';
  selectionList=[];lineHeader();
  const gpsByKey=new Map(),estByKey=new Map();
  for(const p of shown){
   const target=isPublished(p)?gpsByKey:estByKey;
   target.set(p.k,(target.get(p.k)||0)+1)
  }
  const hintHtml=liveHintHTML(lastLiveMeta,gpsCount,estCount);
  let s='';
  if(tab==='lines'){
   const filter=Object.keys(net.lines).length>4?`<div class="scope27"><button data-op="" aria-pressed="${!operator}">Toda la red</button>${[...new Set(Object.values(net.lines).map(l=>l.operator))].filter(o=>['renfe_bi','renfe_ss','euskotren','metro_bilbao','bilbobus','dbus','bizkaibus','ekialdebus','pesa'].includes(o)).map(op=>`<button data-op="${op}" aria-pressed="${op===operator}">${esc(op==='euskotren'&&active==='ss'?'Topo':op==='ekialdebus'?'Ekialdebus':op==='pesa'?'PESA':opName[op])}</button>`).join('')}</div>`:'';
   s=lineCards(lines,q,filter,gpsByKey,estByKey,hintHtml);
   if(q&&ss.length)s+=rows27(ss.slice(0,8),'Paradas');
   if(!lines.length&&!ss.length&&q)s+='<p class="fine">No hay coincidencias. Prueba otra línea, parada o destino.</p>'
  }else if(tab==='fleet'){
   const byKey=new Map();
   for(const p of shown){if(!byKey.has(p.k))byKey.set(p.k,[]);byKey.get(p.k).push(p)}
   s=(hintHtml||'')+'<div class="fleet30">'+lineGroups(lines).map(group=>{
    const fleet=group.items.flatMap(l=>byKey.get(l.k)||[]).sort((a,b)=>Number(!!b.gps)-Number(!!a.gps));
    return fleet.length?rows27(fleet,group.label):''
   }).join('')+'</div>';
   if(!shown.length)s=hintHtml||'<p class="fine">Sin vehículos en marcha con estos filtros. Puedes consultar los horarios en Paradas.</p>'
  }else if(line){
   const parts=pattern?[pattern]:line.variants.map(id=>net.patterns[id]);
   const byKey=new Map(stops.map(s=>[s.key,s])),seen=new Set(),places=[];
   for(const p of parts)for(const [id] of p.points){
    const stop=byKey.get(id)||{...net.stops[id],times:[]};
    const token=line.operator==='euskotren'?stop.name:id;
    if(!pattern&&seen.has(token))continue;
    seen.add(token);
    if(match(q,stop.name,stop.area))places.push(stop)
   }
   s='<div class="timeline27" style="--ink:'+line.color+'">'+rows27(places,pattern?'En orden de paso':'Paradas de la línea')+'</div>'
  }else s=rows27(ss.sort((a,b)=>zone?Math.hypot(a.x-zone.x,a.z-zone.z)-Math.hypot(b.x-zone.x,b.z-zone.z):a.name.localeCompare(b.name,'es')),'Paradas');
  if(lastList!==s){$('urbanList').innerHTML=s;lastList=s}
  if(selected?.times)selected=stops.find(s=>s.key===selected.key)||{...selected,times:[]}
 }
 if(selected)showSelection()
}

const healthCityCache=new Map();
function ensureHealthCity(c){
 if(healthCityCache.has(c))return healthCityCache.get(c);
 healthCityCache.set(c,null);
 fetchHealth(c).then(d=>{
  if(d){healthCityCache.set(c,d);if(mode==='urban'&&active===c&&selected&&!selected.uid&&!selected.spot)showSelection()}
  else healthCityCache.delete(c)
 });
 return null
}
function stopHealthHTML(c,p){
 const hd=ensureHealthCity(c);
 if(!hd)return '';
 const sum=nearestHealthSummary(hd,c,p);
 if(!sum.dea&&!sum.pharmacy)return '';
 return '<div class="stopHealth" role="group" aria-label="Salud cerca de esta parada">'+
  (sum.dea?'<button type="button" data-services-kind="dea" aria-label="Desfibriladores cercanos · el más próximo a '+km(sum.dea.meters)+'">'+icon('dea',16)+'<span>DEA · '+km(sum.dea.meters)+'</span></button>':'')+
  (sum.pharmacy?'<button type="button" data-services-kind="pharmacy" aria-label="Farmacias cercanas · la más próxima a '+km(sum.pharmacy.meters)+'">'+icon('health',16)+'<span>Farmacia · '+km(sum.pharmacy.meters)+'</span></button>':'')+
  '<a class="dutyLink" href="'+esc(sum.duty.url)+'" target="_blank" rel="noopener noreferrer">'+esc(sum.duty.label)+' ↗</a></div>'
}
const envCityCache=new Map();
function ensureEnvCity(c){
 if(envCityCache.has(c))return envCityCache.get(c);
 const slot={air:null,pollen:null};
 envCityCache.set(c,slot);
 Promise.all([fetchAir(c),fetchPollen(c)]).then(([air,pollen])=>{
  if(air||pollen){
   slot.air=air;slot.pollen=pollen;
   if(mode==='urban'&&active===c&&selected&&!selected.uid&&!selected.spot)showSelection()
  }else envCityCache.delete(c)
 });
 return slot
}
function stopEnvHTML(c,p){
 const env=ensureEnvCity(c);
 const air=formatAirSummary(nearestAirStation(env.air,p));
 const pollen=formatPollenSummary(env.pollen,c);
 if(!air&&!pollen)return '';
 return '<div class="envNote"'+(air?' data-air="'+esc(air.level)+'"':'')+' aria-label="Calidad del aire y polen">'+
  (air?'<b>'+icon('leaf',15)+' '+esc(air.title)+'</b><span>'+esc(air.detail)+'</span><small>'+esc(air.meta)+'</small>':'')+
  (pollen?'<div class="pollenRow"><strong>'+esc(pollen.title)+'</strong><small>'+esc(pollen.detail)+'</small></div>':'')+
  '</div>'
}
async function findServices(anchor,initialKind=''){
 const {services}=await import('./services.js');
 services({city:active,anchor:anchor||map.reference(),initialKind,
  showLayer:k=>{
   clearSelection();fold(false);
   const target=k==='pharmacy'||k==='dea'?k:'services';
   urbanLayers.showLayer(target,target==='services'&&k&&k!=='services'?k:'')
  },
  view:p=>selectObject({...p,spot:'service'}),plan:p=>beginTrip(true,'target',p)})
}
$('servicesOpen').onclick=()=>findServices();

function selectObject(p){
 if(p?.routeCode&&mode==='urban')return chooseLine(p.routeCode);
 if(mode==='urban'&&p.kind&&urbanLayers.frame()?.points.some(i=>i.kind===p.kind&&i.id===p.id)){
  return urbanLayers.choose(p)
 }
 if(mode==='urban'&&p.spot){
  if(p.spot==='rail'||p.spot==='air'){clearSelection();fold(false);urbanLayers.change(p.spot);urbanLayers.position();return}
  if(urbanLayers.kind)urbanLayers.change('')
 }
 if(urbanLayers.kind)urbanLayers.change('');
 if(mode!=='urban'){
  if(mode==='results')map.focus(p);return
 }
 if(p.uid)display.restore();
 selected=p;routeLine=null;following=p.uid||null;$('urbanSelection').scrollTop=0;
 fold(smallView());$('scr').scrollTop=0;showSelection();
 if(p.uid)worker.postMessage({kind:'vehicle',id:request,uid:p.uid});
 if(d3&&!isTrain(p.op||p.key)&&town(p.x,p.z)!==active){d3=false;showCity()}
 else map.focus(p);
 drawFleet(true)
}
let lastCard;
const emblem=p=>highlights.some(h=>h.c===active&&h.name===p.name&&Math.hypot(h.x-p.x,h.z-p.z)<50)?noteOf(p.name):'';
function showSelection(){
 const title=following?'Recentrar vehículo':'Centrar mapa';
 $('viewAll').setAttribute('aria-label',title);$('viewAll').title=title;
 show('urbanSelection',!!selected);document.body.classList.toggle('inspect',!!selected);
 if(!selected){lastCard=null;$('urbanSelection').replaceChildren();return}
 const p=selected;
 let html;
 if(p.spot){
  html='<h3>'+esc(p.name)+'</h3><small>'+esc(p.sub||codes[active])+'</small>'+(emblem(p)?'<p class="placeNote">'+esc(emblem(p))+'</p>':'')+
   (p.phone?'<p><a class="svcCall" href="tel:'+esc(p.phone)+'">'+icon('phone',16)+' Llamar · '+esc(formatPhone(p.phone))+'</a></p>':'')+
   (p.kind==='dea'?'<p class="envNote">En emergencia llama al <a href="tel:112">112</a>. Registro Vasco de DEA (actualización mensual, Dpto. de Salud).</p>':'')+
   (p.url?'<p><a rel="noopener noreferrer" target="_blank" href="'+esc(p.url)+'">'+esc(p.urlLabel||'Ficha oficial')+' ↗</a></p>':'')+
   '<button class="minor26" data-endpoint="origin">Salir desde aquí</button><button class="go26" data-endpoint="target">Cómo llegar</button>'
 }else if(p.uid){
  const v=vehicles.find(v=>v.uid===p.uid&&isDisplayable(v));
  const liveGps=v&&isPublished(v);
  html='<div class="fleetHeading">'+chip(p)+`<h3>Hacia ${esc(p.dest)}</h3></div>`+
   (v?`<small>${liveGps?`Posición publicada · ${esc(v.provider||'Operador')} · ${fmt(local(v.stamp).time)} · ${v.mirror?'Horario publicado':v.delay==null?'Horario':minutes(v.delay)}`:`Posición estimada · Horario oficial (sin GPS)${v.delay!=null&&!v.mirror?' · '+minutes(v.delay):''}`}</small>${liveGps?'':'<p class="envNote">Posición aproximada calculada a partir del horario oficial. No es una coordenada GPS.</p>'}<div class="nextCall"><small>${v.waiting?'Pendiente de salida':'Próxima parada'}</small><b>${esc(v.next)}</b></div>${following?`<div class="followActions"><button data-refocus>${icon('focus',17)} Recentrar</button><button data-unfollow>Dejar de seguir</button></div><small class="followHint">${d3?'Arrastra para girar. Desplaza la vista con dos dedos o con Mayús y arrastre.':'Arrastra para cambiar el encuadre.'} El vehículo seguirá en pantalla.</small>`:'<button class="minor26" data-refocus>Seguir vehículo</button>'}<button class="minor26" data-code="${esc(v.k)}">Ver línea completa</button>`:'<small>Sin posición reciente para este vehículo.</small>')+
   (routeLine?`<small>${esc(routeLine.operator)} · ${fmt(routeLine.depart)} – ${fmt(routeLine.arrive)} · ${routeLine.mirror?'Estimado · horario':routeLine.delay==null?'Horario':minutes(routeLine.delay)}</small>
   <button class="go26" data-endpoint="target">Ir a ${esc(routeLine.alight.name)}</button>`:'')
 }else{
  const fav=isFavoriteStop(active,p.key),stopAlerts=alertsForStop(p);
  html=`<h3>${esc(p.name)}</h3>`+
   '<div class="stopActions"><button data-stop-view="near">'+icon('blocks',17)+'Ver andén</button><button data-stop-view="around">'+icon('focus',17)+'Entorno</button><button type="button" data-fav-stop="'+esc(p.key)+'" aria-pressed="'+fav+'" aria-label="'+(fav?'Quitar parada de favoritas':'Guardar parada en favoritas')+'">'+icon('star',17)+(fav?'Favorita':'Guardar')+'</button></div>'+
   '<div class="scope27">'+p.lines.filter(k=>drawn.set.has(k)).map(k=>'<button data-code="'+esc(k)+'">'+esc(k)+'</button>').join('')+'</div>'+
   stopAlerts.map(a=>'<p class="warn26">'+esc(a.text||a.title)+'</p>').join('')+
   (p.times.filter(row=>drawn.set.has(row[0])&&(variant==null||variant===row[5])).slice(0,8).map(([k,t,d,dly,,,mirror])=>`<small>${fmt(t)} · ${esc(k+' → '+d)} · ${mirror?'Estimado · horario':dly==null?'Horario':minutes(dly)}</small>`).join('')||'<small>Sin salidas en las próximas 3 h</small>')+
   '<button class="minor26" data-endpoint="origin">Salir desde aquí</button><button class="go26" data-endpoint="target">Cómo llegar</button>'
 }
 if(!p.uid)html+='<button class="svcLaunch" data-services aria-haspopup="dialog">'+icon('radar',18)+'Servicios cercanos</button>'+(p.spot?'':stopHealthHTML(active,p)+stopEnvHTML(active,p));
 const box=$('urbanSelection');
 if(lastCard===html)return;
 lastCard=html;
 const focus=box.contains(document.activeElement)?document.activeElement.dataset:null;
 box.innerHTML='<button data-clear="close" class="closeCity" aria-label="Cerrar ficha" title="Cerrar ficha">×</button>'+html+'<button class="minor26" data-clear>Dejar selección</button>';
 if(p.uid)box.querySelector('.fleetHeading')?.prepend(fleetPortrait({...p,operator:net?.lines[p.k]?.operator||p.op}));
 if(focus){
  const next=Array.from(box.querySelectorAll('button')).find(b=>Object.keys(focus).some(k=>b.dataset[k]===focus[k]));
  (next||box.querySelector('[data-refocus]'))?.focus({preventScroll:true})
 }
}
$('urbanSelection').onclick=e=>{
 const el=e.target.closest('button');if(!el)return;
 if(el.dataset.favStop&&selected?.key){
  const {saved}=toggleFavoriteStop(active,{id:selected.key,name:selected.name,x:selected.x,z:selected.z,lines:selected.lines});
  note(saved?'Parada guardada en favoritas.':'Parada quitada de favoritas.');
  showSelection();lastList=null;drawFleet(true);return
 }
 if(el.dataset.stopView&&selected?.times){
  const near=el.dataset.stopView==='near';
  map.focus(selected,near?18:15,near?(smallView()?49:34):500);return
 }
 if(el.dataset.servicesKind)return findServices(selected,el.dataset.servicesKind);
 if(el.hasAttribute('data-services'))return findServices(selected);
 if(el.dataset.code)return chooseLine(el.dataset.code);
 if(el.hasAttribute('data-unfollow')){following=null;drawFleet(true);return}
 if(el.hasAttribute('data-refocus')){
  const v=vehicles.find(v=>v.uid===selected?.uid);if(!v)return;
  if(following)map.center();
  else{following=v.uid;map.focus(v);drawFleet(true)}
  return
 }
 if(el.dataset.endpoint){
  const p=selected.uid?routeLine.alight:selected;
  beginTrip(true,el.dataset.endpoint,p)
 }else{clearSelection();drawFleet(true);if(solo)fitLine();else if(zone)map.focus(zone,14.4,2650);else map.center()}
};
$('line').oninput=()=>{if(urbanLayers.kind)urbanLayers.change('');clearSelection();if(solo){solo=variant=null;tabView('lines')}page=50;drawFleet(true)};
$('urbanList').onclick=e=>{
 const el=e.target.closest('button');if(!el)return;
 if(el.dataset.favOpen){
  const id=el.dataset.favOpen;
  const s=stops.find(x=>x.key===id)||(net?.stops?.[id]?{...net.stops[id],times:[]}:null);
  if(s){
   if(!s.lines.some(picker.allows)&&s.lines[0])picker.toggle(s.lines[0]);
   selectObject(s)
  }else{
   const saved=loadFavorites(active).find(f=>f.id===id);
   if(saved)selectObject({key:saved.id,name:saved.name,x:saved.x,z:saved.z,c:active,lines:saved.lines,times:[]})
  }
  return
 }
 if(el.dataset.code)return chooseLine(el.dataset.code);
 if(el.dataset.expand){
  const k=el.dataset.expand,box=$('group-'+k);
  if(box.hidden)expandedGroups.add(k);else expandedGroups.delete(k);
  drawFleet(true);$('urbanList').querySelector('[data-expand="'+k+'"]')?.focus({preventScroll:true});return
 }
 const group=el.dataset.onlygroup||el.dataset.group;
 if(group){
  solo=variant=null;
  picker.set(setGroup(Object.values(net.lines),picker.allows,group,!!el.dataset.onlygroup));
  if(el.dataset.onlygroup){expandedGroups.clear();operator='';zone=null;$('zone27').value='';$('line').value=''}
  if(el.dataset.group&&el.dataset.on==='true')expandedGroups.delete(group);
  clearHiddenSelection();
  drawFleet(true);$('urbanList').querySelector((el.dataset.onlygroup?'[data-onlygroup="':'[data-group="')+group+'"]')?.focus({preventScroll:true});return
 }
 if(el.dataset.switch||el.dataset.set){
  solo=variant=null;
  if(el.dataset.set)expandedGroups.clear();
  if(el.dataset.switch)picker.toggle(el.dataset.switch);
  else if(el.dataset.set==='none')picker.set([]);
  else picker.set(el.dataset.set==='primary'?mainKeys(active):Object.keys(net.lines));
  clearHiddenSelection();
  const id=el.dataset.switch;drawFleet(true);
  if(el.dataset.set)$('urbanList').querySelector('[data-set="'+el.dataset.set+'"]')?.focus({preventScroll:true});
  if(id)Array.from($('urbanList').querySelectorAll('[data-switch]')).find(b=>b.dataset.switch===id)?.focus({preventScroll:true});
  return
 }
 if(el.hasAttribute('data-live-gps')){
  solo=variant=null;operator='';zone=null;$('zone27').value='';$('line').value='';
  const liveKeys=(mainKeys(active)||[]).filter(k=>liveOpsNow.has(net.lines[k]?.operator));
  picker.set(liveKeys.length?liveKeys:mainKeys(active));
  clearHiddenSelection();drawFleet(true);return
 }
 if(el.hasAttribute('data-op')){operator=el.dataset.op;clearSelection();drawFleet(true);return}
 if(el.hasAttribute('data-more')){page+=50;drawFleet(true);return}
 if(el.hasAttribute('data-urban'))selectObject(selectionList[+el.dataset.urban])
};
let viewRequest=0,entryTicket;
async function showCity(keepPose=false){
 const n=++viewRequest;note(d3&&$('loading').hidden?'Preparando la ciudad 3D…':'');
 const err=await map.mode(active,d3,keepPose);
 if(n!==viewRequest||mode!=='urban')return;
 if(err){d3=false;note('Modelo 3D no disponible. Mapa en 2D.')}else note('');
 drawFleet(true);
 const ticket=entryTicket;
 requestAnimationFrame(()=>{
  window.cityEntry.finish(ticket);
  if(params.get('plan')==='1'&&params.get('ciudad')===active&&mode==='urban'){
   params.delete('plan');beginTrip(true)
  }
 });
 if(pendingLocate&&town(pendingLocate.x,pendingLocate.z)===active){
  const target=pendingLocate;pendingLocate=null;map.locate(target,false);return
 }
 if(urbanLayers.current&&!selected){urbanLayers.position();return}
 if(selected)map.focus(selected);else if(solo&&net&&(!d3||isTrain(net.lines[solo]?.operator)))map.fit(fullPoints());else if(solo&&net)map.fit(fullPoints().filter(([x,z])=>town(x,z)===active));else if(zone)map.focus(zone,14.4,2650)
}
$('dim').onclick=()=>{
 if(mode==='results'){
  trip3d=$('sky').hidden;
  map.journey(query.a,query.b,result.options[index],trip3d);monitor();return
 }
 auto2d=false;d3=!d3;showCity(true)};
function openCity(c,startLayer=urbanLayers.kind){
 if(!towns.includes(c))return;
 if(c==='vg'){
  const direct=params.get('ciudad')==='vg';
  const path=direct?'/mapa.html'+vitoriaUrl(params).slice(1):'/mapa.html';
  if(direct)location.replace(path);else location.assign(path);
  return
 }
 if(routeCity!==c)entryTicket=window.cityEntry.open(c);
 routeCity=null;
 urbanLayers.stop();
 if(auto2d){d3=true;auto2d=false}
 cancelPick();endSearch();loading(false);
 document.body.dataset.transitCity=c;
 clearTimeout(earlyTimer);earlyTimer=0;
 request++;networkReady=false;livePending=true;lastLiveMeta=null;active=c;vehicles=[];shownVehicles=[];urbanAlerts=[];urbanStatus=[];picker.reset(c);
 linked.disabled=true;linked.dataset.off='false';$('linkedCount30').textContent='Consultando líneas…';linked.querySelector('b').textContent='Elegir líneas';
 net=drawn=solo=variant=null;operator='';expandedGroups.clear();tabView('lines');
 zone=zoneList().find(p=>norm(p.name)===norm(params.get('zona')||''))||null;
 show('zoneBox',!!areaBoxes[c]);show('whole27',!!areaBoxes[c]);show('route27',false);
 $('zone27').innerHTML='<option value="">Explorar municipios</option>'+zoneList().map(p=>'<option>'+esc(p.name)+'</option>').join('');
 $('zone27').value=zone?.name||'';
 stops=[];selected=null;following=null;routeLine=null;
 switchMode('urban');$('line').value='';$('sources26').innerHTML='';showSelection();$('urbanList').innerHTML='';lastList=null;fitPending=false;
 $('urbanName').textContent=codes[c];$('urbanCount').textContent='Consultando servicios…';
 map.paint({vehicles:[],stops:[]},true);urbanLayers.open(c,startLayer);if(urbanLayers.kind)fold(false);showCity();refresh(true)
}

let nextCheck=0;
function refresh(force=false){
 if(document.hidden&&!force)return;
 if(mode==='form')return;
 if(mode==='results'&&query.day<local().day&&result.clock<86400){fail('Ha cambiado el día. Recalcula la ruta para actualizar las horas.');result.clock=86400;return}
 if(busy&&!force)return;
 if(!force&&Date.now()<nextCheck){
  if(mode==='urban')worker.postMessage({kind:'fleet',id:request});
  return
 }
 nextCheck=Date.now()+(mode==='urban'?15000:30000);
 if(mode==='urban'){
  const wanted=demand();lastDemand=JSON.stringify(wanted);
  busy=true;worker.postMessage({kind:'town',id:request,c:active,day:local().day,...wanted,})
 }else if(query.day===local().day){
  busy=true;worker.postMessage({...query,kind:'watch',options:result.options})
 }
}
function fail(s){
 clearTimeout(earlyTimer);earlyTimer=0;livePending=false;
 loading(false);busy=false;
 if(mode==='form')message(s,true);
 else if(mode==='urban'){timeView.update(vehicles);$('urbanCount').textContent=s;}
 else $('liveState').innerHTML=`<div class="alert26 risk">${esc(s)} · Se mantiene el último cálculo.</div>`
}
worker.onmessage=({data:d})=>{
 if(d.id!==request)return;
 if(d.kind==='reload'){refresh(true);return}
 if(d.kind==='vehicle'){if(selected?.uid===d.line.uid){routeLine=d.line;drawFleet(true)}return}
 if(d.kind==='fleet'&&!d.status){
  const changed=vehicles.length!==d.vehicles.length||vehicles.some((p,i)=>p.uid!==d.vehicles[i].uid||p.stamp!==d.vehicles[i].stamp||p.gps!==d.vehicles[i].gps);
  vehicles=d.vehicles;drawFleet(changed);return
 }
 busy=false;loading(false);
 if(d.kind==='error')return fail(d.message);
 if(d.status){urbanStatus=d.status;sourceRows(d.status)}
 if(d.kind==='fleet'){
  const first=!networkReady,hasLocal=d.vehicles.some(v=>!v.remote&&isPublished(v));
  clearTimeout(earlyTimer);earlyTimer=0;
  if(first&&!hasLocal){
   nextCheck=Date.now()+2400;
   earlyTimer=setTimeout(()=>{if(mode==='urban'&&!busy)refresh(true)},2450)
  }else if(hasLocal){
   livePending=false;
   if(first)nextCheck=Date.now()+12000
  }else{
   livePending=d.status.some(s=>s.staleIds);
   if(livePending)earlyTimer=setTimeout(()=>{if(livePending){livePending=false;drawFleet(true)}},10000)
  }
  if(d.net){
   net=d.net;picker.load(net);
   if(first&&params.get('ciudad')===active&&Object.hasOwn(net.lines,params.get('linea')))solo=params.get('linea');
   if(variant!=null&&!net.lines[solo]?.variants.includes(variant))variant=null;
   lastDemand=JSON.stringify(demand())
  }
  if(!net?.lines[solo])solo=variant=null;
  if(Array.isArray(d.alerts))urbanAlerts=d.alerts;
  networkReady=true;vehicles=d.vehicles;stops=d.stops;drawFleet(true);
  if(first&&solo)chooseLine(solo);
  else if(fitPending){
   fitPending=false;
   if(solo)fitLine();else fitSelection()
  }
  if(!vehicles.some(v=>!v.remote)&&d.status.some(s=>s.missing))$('urbanCount').textContent='Faltan horarios. Comprueba la conexión o consulta las fuentes.';
  if(following)worker.postMessage({kind:'vehicle',id:request,uid:following});
  return
 }
 if(d.kind==='plan'){
  if(!d.options.length){
   $('scr').scrollTop=0;
   message(d.status.some(s=>s.missing)?'Faltan horarios y no se ha encontrado una ruta. Revisa las fuentes o inténtalo con conexión.':'No se ha encontrado una combinación con ese margen. Prueba otra hora, otro día o la preferencia «Mejor opción».',true);
   return
  }
  result=d;$('compareRoutes').open=!smallView();
  switchMode('results');option(0);
  nextCheck=Date.now()+7500
 }else if(d.kind==='watch'){
  result.tracking=d.tracking;result.clock=d.clock;monitor()
 }
};
worker.onerror=()=>fail('No se pudo completar la consulta. Vuelve a cargar la página.');
setInterval(refresh,3750);
function expireReadings(){
 if(mode==='urban'){
  const recent=vehicles.filter(v=>isDisplayable(v));
  if(recent.length!==vehicles.length){vehicles=recent;drawFleet(true)}
  else timeView.update(shownVehicles.filter(nearZone),!networkReady||livePending,!display.vehicles,lastLiveMeta)
 }else if(mode==='results'&&result?.tracking){
  let expired=false;
  for(const leg of result.tracking||[])for(const e of leg?.events||[]){
   if(e.vehicle&&!isPublished(e.vehicle)){delete e.vehicle;expired=true}
  }
  if(expired)monitor()
 }
}
setInterval(expireReadings,1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){expireReadings();refresh()}});
window.addEventListener('online',()=>refresh(true));
function start(){
 let q;
 try{home=JSON.parse(localStorage.getItem(homeKey));if(!valid(home)||!Object.hasOwn(centres,home.c))home=null}catch{}
 try{q=JSON.parse(sessionStorage.getItem('vg26-input'));sessionStorage.removeItem('vg26-input')}catch{}
 try{
  const saved=JSON.parse(sessionStorage.getItem('em3d-locate'));
  sessionStorage.removeItem('em3d-locate');
  if(saved&&Number.isFinite(saved.lat)&&Number.isFinite(saved.lng))pendingLocate=saved
 }catch{}
 const from=params.get('desde'),to=params.get('hasta'),city=params.get('ciudad');
 buttons();updateHome();
 if(towns.includes(city)){openCity(city,params.get('capa'));return}
 loadNames();map.overview();
 if(q){
  if(home&&q.b&&!q.a)q.a=home;
  for(const [id,value] of [['when',q.when],['date',q.day],['preference',q.pref]])
   if([...$(id).options].some(o=>o.value===value))$(id).value=value;
  if(q.at)$('at').value=q.at;
  $('flat').checked=!!q.flat;$('when').onchange();
  if(q.preferred){
   preferred=q.preferred;
   $('prefill').innerHTML=`Salida elegida · ${esc(preferred.label)}<br>Completa el viaje para comprobar el enlace.<br><button id="unpin">Quitar preferencia</button>`;
   show('prefill');$('unpin').onclick=()=>{preferred=null;show('prefill',false)}
  }
  set('origin',q.a);set('target',q.b)
 }else{
  if(Object.hasOwn(centres,from))set('origin',townCentre(from));else if(home)set('origin',home);
  if(Object.hasOwn(centres,to))set('target',townCentre(to))
 }
 if(q?.day&&q.when!=='now'&&q.day!==$('date').value)message('El día indicado queda fuera del calendario. Elige otra fecha.',true);
 else if(endpoints.origin&&endpoints.target)run()
}
start();
