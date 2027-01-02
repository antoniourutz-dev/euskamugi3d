import {gpsMotion} from './gps-motion.js';
import {fleetPortrait} from './bizi-fleet.js';
import {liveStatus} from './live-status.js';
import {cameraDistance,chase,viewAngle} from './bizi-tour.js';
import {lineView} from './line-view.js';
import {atHome,homeView,smallView,viewOffset} from './city-view.js';
import {lineGroups,setGroup,groupButtons} from './transit-groups.js';
import {locateButton,positionPin,locationPreview,readPosition,imprecise,mapImprecise} from './map-position.js';
import {town} from './territory.js';
import {neutral} from './follow-view.js';
import {cameraHTML,syncCameras,disposeCamera} from './camera-images.js';
import {readPlan} from './enlace.js';
import {primary,schedule,clamp,covered,dateStep} from './network.js';
import {local,liveIndex,applyUpdates,observedAt,forecastTramAt,scheduledAt,smoothPositions,board,download} from './realtime.js';
import {icon,colors,lineLabel,type} from './icons.js';
import {cameraSystem} from './city.js';
import {cartography} from './overlay.js';
import {controls} from './controls.js';
import {mobility,kinds} from './mobility.js';
import {planner} from './planner.js';
import {directory,central,train} from './directory.js';
import {interchange,routeButtons} from './hubs.js';
import {assistant} from './assistant.js';
import {restrict,disruptions} from './context.js';
import {streetData,addStreet} from './street-data.js';
import {prepareCity} from './architecture.js';
import {addUrban,urbanData} from './urban.js';
import {streetNames,loadStreetNames} from './street-names.js';
import {loadFavorites,isFavoriteStop,toggleFavoriteStop} from './favorites.js';
import {fetchHealth,nearestHealthSummary,formatPhone} from './health-data.js';
import {fetchAir,fetchPollen,nearestAirStation,formatAirSummary,formatPollenSummary} from './env-data.js';
import {createNoraLookup} from './nora.js';
let plan,dir,hubs,placesData,advisor,healthDataVG=null,healthLoadingVG=false,airDataVG=null,pollenDataVG=null,envLoadingVG=false;
let mob,mobTab=false,lastDetails='',lastHead='',lastFavUI='';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const clean=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const pad=n=>String(n).padStart(2,'0');
const hm=t=>pad(Math.floor((t+86400)%86400/3600))+':'+pad(Math.floor((t+86400)%3600/60));
const hms=t=>hm(t)+':'+pad(Math.floor((t+86400)%60));
const nameOf=(net,k)=>({TG1:'Abetxuko – Unibertsitatea',TG2:'Ibaiondo – Salburua',A:'Circular · Sentido horario',B:'Circular · Sentido antihorario'}[k]||net.lines[k].name);
const compact=()=>smallView();
const chip=k=>'<span class="chip" style="--c:'+colors[k]+'">'+esc(lineLabel(k))+'</span>';
const metric=(a,b)=>'<div class="metric"><span>'+a+'</span><b>'+b+'</b></div>';
const elapse=n=>Math.abs(n)<60?Math.round(Math.abs(n))+' s':Math.floor(Math.abs(n)/60)+' min '+pad(Math.floor(Math.abs(n)%60))+' s';
const delayText=d=>d==null?'Sin dato':d===0?'En hora':(d<0?'−':'+')+elapse(d);
const formatDate=d=>new Date(Date.UTC(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6))).toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}).replaceAll(',','').replaceAll('.','');
const setText=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
const narrowSize=matchMedia('(max-width:760px), (max-height:510px)');
for(let el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
let locationDot,cam,map,net,city,day,scheduled=[],trips=[],liveTrips=[],fleet=[],allFleet=[],pick=null,follow=false,filter=new Set(primary),extra=[],enabledCount=0;
let feeds={},idx,now=0,mode='live',initial=true,busy=false,frameDirty=true,paintDirty=true,lastSecond=-1,occluded=[],keys,tipTimer,counts={},lastPoll=0,retryDay=false;
window.addEventListener('maplighting',()=>dirty());
function dirty(){frameDirty=paintDirty=true}
const display=lineView(show=>{
 if(!show&&pick?.uid)close(false);
 dirty()
});
function tell(msg){
  $('notice').hidden=false;setText('notice',msg);clearTimeout(tipTimer);tipTimer=setTimeout(()=>$('notice').hidden=true,3500)
}
function refreshClips(){
 occluded=['advisor','journey','quickPlan','cancelMark','returnPlan','layers','expand','modes','reason','right','panel','navigation','quickMob','mobileInfo','legend'].filter(id=>!$(id).hidden).flatMap(id=>id==='right'?[...$(id).children]:[$(id)]).map(el=>el.getBoundingClientRect()).filter(b=>b.width).map(b=>[b.left-5,b.top-4,b.width+10,b.height+8]);
}
function offset(){
 return viewOffset(innerWidth,innerHeight,$('layers').offsetWidth,$('panel').offsetWidth,false)
}
function updateOffset(snap=false){cam.move(offset(),snap);dirty();refreshClips()}
let initialView;
function home(snap=false){
 initialView=homeView('vg',innerWidth,innerHeight,$('layers').offsetWidth,false);
 cam.move({...initialView,...offset()},snap);dirty()
}
function reset(){if(plan?.open){plan.resize();return}close(false);home();refreshClips()}
function resize(){
 cam.resize(innerWidth,innerHeight);map.resize();cam.update();updateOffset(true);
 if(plan?.open)plan.resize();else if(!pick&&atHome(cam.target,initialView))home(true);dirty()
}
function tabState(){
 const searching=!$('results').hidden;
 $('tabs').hidden=searching;$('shortcuts').hidden=searching;
 $('layerBody').hidden=mobTab||searching;$('mobBody').hidden=!mobTab||searching;
 $('transportTab').setAttribute('aria-pressed',String(!mobTab));$('mobTab').setAttribute('aria-pressed',String(mobTab));
}
function changeTab(next){
 mobTab=next;$('query').value='';$('results').hidden=true;tabState();refreshClips()
}
function spot(id){
 const p=dir.get(id);if(!p)return;
 hubs.reset();openPanel({spot:id,mapPoint:p});
 const m=city.models.find(m=>m.id===id);
 const dist=m?clamp(m.radius*(compact()?9:6.4),225,1400):1180;
 cam.move({x:m?.x??p.x,z:m?.z??p.z,dist,tilt:m?49:44,yaw:m?-24:0,...offset()});
}
async function nearbyServices(anchor,initialKind=''){
 const {services}=await import('./services.js');
 const me=mob.here?{...mob.here,name:'Mi ubicación',ico:'locate'}:null;
 services({city:'vg',anchor:anchor||me||cam.target,initialKind,
  showLayer:k=>{
   const target=k==='pharmacy'||k==='dea'?k:'services';
   mob.enable(target,true);changeTab(true);collapse(false);list(target)
  },
  view:p=>{
   openPanel({service:p});
   cam.move({x:p.x,z:p.z,dist:640,tilt:34,...offset()})
  },plan:p=>plan.start(p.serviceFrom||me,p)})
}
function ensureHealthVG(){
 if(healthDataVG||healthLoadingVG)return;
 healthLoadingVG=true;
 fetchHealth('vg').then(d=>{if(d){healthDataVG=d;if(pick?.sid)renderPanel()}}).finally(()=>{healthLoadingVG=false})
}
function stopHealthHTML(s){
 ensureHealthVG();
 if(!healthDataVG)return '';
 const sum=nearestHealthSummary(healthDataVG,'vg',s);
 if(!sum.dea&&!sum.pharmacy)return '';
 const fmtDist=m=>m>=1000?(m/1000).toFixed(1).replace('.',',')+' km':m+' m';
 return '<div class="stopHealth" role="group" aria-label="Salud cerca de esta parada">'+
  (sum.dea?'<button type="button" data-services-kind="dea" aria-label="Desfibriladores cercanos · el más próximo a '+fmtDist(sum.dea.meters)+'">'+icon('dea',16)+'<span>DEA · '+fmtDist(sum.dea.meters)+'</span></button>':'')+
  (sum.pharmacy?'<button type="button" data-services-kind="pharmacy" aria-label="Farmacias cercanas · la más próxima a '+fmtDist(sum.pharmacy.meters)+'">'+icon('health',16)+'<span>Farmacia · '+fmtDist(sum.pharmacy.meters)+'</span></button>':'')+
  '<a class="dutyLink" href="'+esc(sum.duty.url)+'" target="_blank" rel="noopener noreferrer">'+esc(sum.duty.label)+' ↗</a></div>'
}
function ensureEnvVG(){
 if(envLoadingVG||airDataVG||pollenDataVG)return;
 envLoadingVG=true;
 Promise.all([fetchAir('vg'),fetchPollen('vg')]).then(([a,p])=>{
  if(a)airDataVG=a;
  if(p)pollenDataVG=p;
  if((a||p)&&pick?.sid)renderPanel()
 }).finally(()=>{envLoadingVG=false})
}
function stopEnvHTML(s){
 ensureEnvVG();
 const air=formatAirSummary(nearestAirStation(airDataVG,s));
 const pollen=formatPollenSummary(pollenDataVG,'vg');
 if(!air&&!pollen)return '';
 return '<div class="envNote"'+(air?' data-air="'+esc(air.level)+'"':'')+' aria-label="Calidad del aire y polen">'+
  (air?'<b>'+icon('leaf',15)+' '+esc(air.title)+'</b><span>'+esc(air.detail)+'</span><small>'+esc(air.meta)+'</small>':'')+
  (pollen?'<div class="pollenRow"><strong>'+esc(pollen.title)+'</strong><small>'+esc(pollen.detail)+'</small></div>':'')+
  '</div>'
}
function chosenPoint(){
 if(pick?.service)return pick.service;
 if(pick?.spot)return dir.get(pick.spot);
 if(pick?.sid)return dir.get('s-'+pick.sid);
 if(pick?.place){
  const found=dir.get('m-'+pick.place);
  if(found)return found;
  const p=mob.items.get(pick.place);
  if(p&&Number.isFinite(p.x+p.z))return {id:'m-'+p.id,c:'vg',name:p.name,x:p.x,z:p.z,ico:p.ico||p.kind,sub:p.sub||''}
 }
}
function place(id){
 const p=mob.items.get(id);if(!p)return;
 if(!mob.on.has(p.kind))mob.enable(p.kind);
 changeTab(true);openPanel({place:id});
 cam.move({x:p.x,z:p.z,dist:1100,tilt:44,...offset()});
}
function list(k){
 if(k!=='near'&&!mob.on.has(k))mob.enable(k);
 changeTab(true);openPanel({list:k});
 if(k==='near'&&mob.here)cam.move({x:mob.here.x,z:mob.here.z,dist:1400,tilt:38,...offset()});
 else if(k!=='near'){
   home();
   if(compact())cam.move({dist:Math.min(15700,cam.target.dist),...offset()})
 }
}
async function near(){
 try{
  const p=await readPosition(navigator.geolocation);
  if(mapImprecise(p)){tell('Precisión insuficiente para mostrar servicios cercanos.');return}
  if(!mob.setLocation({latitude:p.lat,longitude:p.lng,accuracy:p.accuracy})){tell('Tu ubicación queda fuera de Vitoria-Gasteiz.');return}
  list('near')
 }catch(e){tell(e.message||'No se pudo obtener tu ubicación.')}
}
function collapse(value){
 $('layers').hidden=value;$('expand').hidden=!value;
 if(value){$('results').hidden=true;tabState();$('query').value=''}
 updateOffset()
}
function openSearch(){
 if(plan?.open)plan.finish();
 collapse(false);$('query').focus();$('query').select();renderSearch()
}
function close(refit){
 if(plan?.open){plan.escape();return}
 const had=!!pick;
 pick=null;setTracking(false);mob.focusSignal=null;
 $('panel').hidden=true;document.body.classList.remove('inspect');
 $('query').blur();$('query').value='';$('results').hidden=true;tabState();
 if(compact())collapse(true);
 updateOffset();
 if(refit&&had)home();
 dirty()
}
function setTracking(active){
 follow=active;
 cam.move(neutral);
 const title=active?'Recentrar vehículo':'Centrar la red';
 $('fit').setAttribute('aria-label',title);$('fit').title=title
}
function recenter(){
 if(!follow)return;
 const v=fleet.find(v=>v.t.uid===pick?.uid);
 cam.move({...neutral,...(v?followPoint(v):{}),...offset()});
 dirty()
}
function showMyPosition(p){
 if(mapImprecise(p))return {text:'La ubicación es demasiado imprecisa para centrar el mapa',problem:true};
 const inside=mob.setLocation({latitude:p.lat,longitude:p.lng,accuracy:p.accuracy});
 if(inside){
  if(!plan?.open)close(false);
  if(compact())collapse(true);
  cam.move({...neutral,...offset(),x:p.x,z:p.z,dist:clamp((p.accuracy||0)*4,610,5200),tilt:30},true);
  dirty();
  return imprecise(p)?'Ubicación aproximada':'Tu ubicación'
 }
 const hit=town(p.x,p.z);
 if((hit==='bi'||hit==='ss')&&!plan?.open){
  try{sessionStorage.setItem('em3d-locate',JSON.stringify(p))}catch{}
  location.assign('/viaje.html?ciudad='+hit);
  return {text:'Abriendo '+(hit==='bi'?'Bilbao':'Donostia')+'…',noPrecision:true}
 }
 if(!imprecise(p))return locationPreview(p,follow);
 return {text:'Tu ubicación queda fuera de Vitoria-Gasteiz',problem:true}
}
function openPanel(p){
 $('query').value='';$('results').hidden=true;tabState();
 if(compact())collapse(true);
 pick=p;mob.focusSignal=p.detail||null;setTracking(!!p.uid);
 $('panel').hidden=false;document.body.classList.add('inspect');
 $('detail').scrollTop=0;renderPanel(true);updateOffset();dirty()
}
function station(sid){
 let s=net.stops[sid];if(!s)return;
 if(!s.lines.some(k=>filter.has(k))){filter.add(s.lines[0]);lineState()}
 openPanel({sid});
 cam.move({x:s.x,z:s.z,dist:compact()?94:72,tilt:53,yaw:-23,...offset()});
}
function followPoint(v){
 const {x,z}=chase(v);return {x,z}
}
function track(v){
 if(!v)return;
 display.restore();
 if(!filter.has(v.t.k)){filter.add(v.t.k);lineState()}
 openPanel({uid:v.t.uid,k:v.t.k,dest:v.t.dest});
 cam.move({...followPoint(v),dist:cameraDistance(v.t,innerWidth,innerHeight)*(compact()?1.35:1.04),tilt:57,yaw:(v.yaw*180/Math.PI+viewAngle(v.t,innerWidth,innerHeight)+540)%360-180,...offset()})
}
function focusLine(k){
 if(!filter.has(k)){filter.add(k);lineState()}
 openPanel({k});
 const paths=new Set(scheduled.filter(t=>t.k===k).map(t=>t.pi));
 const coords=(paths.size?[...paths]:net.lines[k].paths).flatMap(pi=>net.paths[pi]);
 const xs=coords.map(p=>p[0]),zs=coords.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...zs),d=Math.max(...zs);
 const off=offset(),f=innerHeight/Math.tan(39*Math.PI/360)/2;
 const room=compact()?innerWidth-45:innerWidth-($('layers').hidden?0:$('layers').offsetWidth)-486;
 const dist=f*Math.max((b-a)*1.13/Math.max(300,room),(d-c)*1.07/Math.max(270,innerHeight*(compact()?.52:.73)));
 cam.move({x:(a+b)/2,z:(c+d)/2+(d-c)*.07,tilt:32,yaw:0,dist:clamp(dist,950,16200),...off})
}
function streetCard(row){
 const id=dir.street(row.name,row.other);
 if(id)spot(id);else tell(row.name+(row.other?' · '+row.other:''))
}
function select(item){if(item.street)streetCard(item.street);else if(item.route)focusLine(item.route);else if(item.signal)advisor.focus(item.signal);else if(item.spot)spot(item.spot);else if(item.place)place(item.place);else if(item.v)track(item.v);else station(item.sid)}
function describe(item){
 if(item.street)return item.street.name+(item.street.other?' · '+item.street.other:'');
 if(item.route)return lineLabel(item.route)+' · Ver recorrido';
 if(item.signal)return item.signal.name;
 if(item.spot)return dir.get(item.spot)?.name||'';
 if(item.place){const p=mob.items.get(item.place);return p.name+' · '+mob.stats(p)}
 if(item.v)return lineLabel(item.v.t.k)+' · '+item.v.t.dest+' · '+(item.v.forecast?'Tranvía estimado · previsión Euskotren · '+hms(local(item.v.stamp).time):!item.v.gps?'Posición estimada · horario oficial (sin GPS)':(item.v.estimated?'Estimación desde GPS · ':'Posición publicada · ')+hms(local(item.v.stamp).time));
 return net.stops[item.sid]?.name||''
}
function saveLines29(){
  try{
   localStorage.setItem('map29-lines-vg',JSON.stringify([...filter].map(k=>k==='A'||k==='B'?'BEI '+k:k)))
  }catch{}
}
let groupLines=[],families=[];
function expandFamily(id,open){
 const button=$('layerBody').querySelector('[data-expand="'+id+'"]');
 if(!button)return;
 button.setAttribute('aria-expanded',String(open));
 $(button.getAttribute('aria-controls')).hidden=!open
}
function applyFilter(keys,bulk=false){
 filter=new Set(keys);
 if(bulk)for(const {id,items} of families){
  const show=items.some(l=>filter.has(l.k));
  if(!show||id!=='urban')expandFamily(id,show)
 }
 if(pick?.k&&!filter.has(pick.k)||pick?.sid&&!net.stops[pick.sid]?.lines.some(k=>filter.has(k)))close(false);
 saveLines29();lineState()
}
function toggle(k){
 const next=new Set(filter);
 if(next.has(k))next.delete(k);else next.add(k);
 applyFilter(next)
}
function renderLayers(){
 extra=Object.keys(net.lines).filter(k=>!primary.includes(k)).sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
 const row=(k,main)=>{
  colors[k]??='#c2baf4';
  const sub=main?nameOf(net,k):'';
  return '<div class="route" style="--c:'+colors[k]+'"><button class="lineName" data-line="'+esc(k)+'"><span class="pic">'+(main?icon(type(k)):esc(lineLabel(k)))+'</span><span><b>'+esc(main?lineLabel(k):nameOf(net,k))+'</b><small '+(main?'':'data-count="'+esc(k)+'"')+'>'+esc(sub)+'</small></span></button><button class="toggle" role="switch" aria-label="Mostrar '+esc(lineLabel(k))+'" aria-checked="'+filter.has(k)+'" data-toggle="'+esc(k)+'"></button></div>'
 };
 groupLines=Object.keys(net.lines).map(k=>({k,operator:'vg',mode:'bus'}));
 families=lineGroups(groupLines);
 $('mainLines').innerHTML=families.filter(g=>g.id!=='urban').map(({id,label,items})=>
  '<div class="family30"><button data-expand="'+id+'" aria-controls="lines-'+id+'" aria-expanded="true"><b>'+label+'</b><small id="'+id+'Count"></small>'+icon('down',15)+'</button>'+
  groupButtons(id,label,0)+'</div><div id="lines-'+id+'">'+items.map(l=>row(l.k,true)).join('')+'</div>').join('');
 $('busFamily').hidden=!extra.length;
 if(!$('busFamily').querySelector('[data-group]'))$('busFamily').insertAdjacentHTML('beforeend',groupButtons('urban','Autobuses',0));
 $('busList').innerHTML=extra.map(k=>row(k,false)).join('');
 for(const {id,items} of families)if(!items.some(l=>filter.has(l.k)))expandFamily(id,false);
 lineState()
}
function lineState(){
 for(let b of document.querySelectorAll('[data-toggle]'))b.setAttribute('aria-checked',String(filter.has(b.dataset.toggle)));
 for(const {id,label,items} of families){
  const count=items.filter(l=>filter.has(l.k)).length;
  const btn=$('layerBody').querySelector('[data-group="'+id+'"]');
  setText((id==='urban'?'bus':id)+'Count',count+'/'+items.length);
  btn.dataset.on=String(!!count);
  btn.textContent=count?'Ocultar':'Mostrar';
  btn.setAttribute('aria-label',btn.textContent+' '+label)
 }
 lastSecond=-1;dirty();
}
let mainNoraState={query:'',loading:false,results:[],error:false};
const mainNora=createNoraLookup(next=>{
 mainNoraState=next;
 if(!$('results').hidden&&$('query').value.trim()===next.query)renderSearch(true)
});
function renderSearch(fromNora=false){
 const rawQ=$('query').value.trim(),q=clean(rawQ);
 const visible=!!q||document.activeElement===$('query');
 $('results').hidden=!visible;tabState();
 if(!visible){mainNora.cancel();refreshClips();return}
 let text='';
 const keys=[...primary,...extra].filter(k=>clean(lineLabel(k)+' '+nameOf(net,k)+' '+(k.startsWith('TG')?'tranvía':'autobús')).includes(q)||q===clean(k));
 for(let k of keys.slice(0,q?8:4))text+='<button class="item" data-line="'+esc(k)+'">'+chip(k)+'<span>'+esc(nameOf(net,k))+'</span>'+icon('right',15)+'</button>';
 const matches=Object.values(net.stops).filter(s=>!q?['Intermodal','Angulema','Honduras','Mendizorrotza'].includes(s.name):clean(s.name+' '+s.desc+' '+s.code).includes(q));
 matches.sort((a,b)=>Number(clean(b.name).startsWith(q))-Number(clean(a.name).startsWith(q))||Number(b.lines.some(k=>primary.includes(k)))-Number(a.lines.some(k=>primary.includes(k)))||a.name.localeCompare(b.name));
 for(let s of matches.slice(0,24))text+='<button class="item" data-sid="'+esc(s.id)+'"><span>'+icon('pin',18)+'</span><span>'+esc(s.name)+'<small>'+esc(s.lines.map(lineLabel).join(' · '))+(s.code?' · Nº '+esc(s.code):'')+'</small></span>'+icon('right',15)+'</button>';
 const places=mob.search(q);
 text=mobTab||/taxi|camara|bici|bike|parking|trafico|farmacia|dea|desfibrilador|aseo|fuente|recarga|ascensor/.test(q)?places+text:text+places;
 const dirHits=dir.search(q,q?7:3,true);
 const locations=dirHits.map(p=>dir.row(p)).join('');
 text=keys.length&&q&&q.length<=3?text+locations:locations+text;
 if(!fromNora){
  const localHits=dirHits.length+matches.length+keys.length;
  if(rawQ)mainNoraState=mainNora.query(rawQ,'vg',localHits);
  else{mainNora.cancel();mainNoraState={query:'',loading:false,results:[],error:false}}
 }
 const noraHits=mainNoraState.query===rawQ?mainNoraState.results:[];
 const noraLoading=mainNoraState.query===rawQ&&mainNoraState.loading;
 if(noraLoading)text+='<p role="status" class="noraStatus">Buscando en el callejero oficial NORA…</p>';
 else if(noraHits.length)text+='<h3 class="noraHead">Callejero oficial (NORA)</h3>'+noraHits.map((p,i)=>'<button type="button" class="item" data-nora-main="'+i+'"><span>'+icon('pin',18)+'</span><span>'+esc(p.name)+'<small>'+esc(p.sub)+'</small></span>'+icon('right',15)+'</button>').join('');
 $('results').innerHTML=text||'<p role="status">No se han encontrado paradas, líneas ni portales.</p>';
 refreshClips()
}
const report=liveStatus(()=>{
 display.restore();poll();tell('Actualizando posiciones…');dirty()
});
function renderFavorites(force=false){
 const box=$('favStops');if(!box||!net)return;
 const list=loadFavorites('vg').filter(f=>net.stops[f.id]);
 box.hidden=!list.length;
 if(!list.length){lastFavUI='';box.replaceChildren();return}
 const alertStops=new Set((idx?.alerts||[]).flatMap(a=>a.stops));
 const alertLines=new Set((idx?.alerts||[]).flatMap(a=>a.lines));
 const html='<h3>'+icon('star',14)+' Paradas favoritas</h3><div class="favChips">'+list.map(f=>{
  const s=net.stops[f.id],next=board(trips,s.id,now)[0];
  const hasAlert=alertStops.has(s.id)||s.lines.some(k=>alertLines.has(k));
  const eta=next?arrivals(next.eta):'';
  return '<button type="button" class="favChip'+(hasAlert?' hasAlert':'')+'" data-sid="'+esc(s.id)+'" title="'+esc(s.name+(hasAlert?' · Aviso activo':''))+'"><span>'+esc(s.name)+'</span>'+(eta?'<small>'+esc(eta)+'</small>':'')+'</button>'
 }).join('')+'</div>';
 if(force||lastFavUI!==html){box.innerHTML=lastFavUI=html}
}
function syncLineAlerts(){
 const alertLines=new Set((idx?.alerts||[]).flatMap(a=>a.lines));
 for(const b of document.querySelectorAll('#layerBody .lineName[data-line]')){
  const title=b.querySelector('b');if(!title)continue;
  let badge=title.querySelector('.lineAlert');
  const active=alertLines.has(b.dataset.line);
  if(active&&!badge){
   badge=document.createElement('em');badge.className='lineAlert';badge.textContent='Aviso';
   badge.title='Aviso de servicio activo en esta línea';title.append(badge)
  }else if(!active&&badge)badge.remove()
 }
}
function refreshData(){
 const stamp=Date.now()/1000,real=local(stamp);
 idx=liveIndex(net,feeds,stamp);
 now=real.time;
 trips=real.day===day?restrict(applyUpdates(scheduled,idx,stamp),day):[];
 liveTrips=trips.filter(t=>t.g||(/^TG[12]$/.test(t.k)&&t.reported));
 syncLineAlerts();renderFavorites();
 lastSecond=-1;dirty()
}
async function poll(){
 if(busy)return;
 lastPoll=Date.now();busy=true;
 try{
  feeds=await download(feeds,(key,feed)=>{
   feeds[key]=feed;refreshData()
  })
 }finally{busy=false;initial=false;refreshData()}
}
function useDay(d){
 day=d;scheduled=schedule(net,day);map.setDay(scheduled);
 counts={};for(let t of scheduled)if(!t.shift)counts[t.k]=(counts[t.k]||0)+1;
 for(let s of document.querySelectorAll('[data-count]'))setCount(s);
 trips=restrict(applyUpdates(scheduled,null),day);liveTrips=[];lastSecond=-1;setText('calendar',formatDate(day));renderFavorites(true);dirty()
}
function setCount(s){s.textContent=counts[s.dataset.count]?counts[s.dataset.count]+' viajes':'Sin servicio en esta fecha'}
function arrivals(eta){
 const remaining=eta-now;
 return remaining>=3600?hm(eta):remaining<20?'Ahora':remaining<60?Math.ceil(remaining)+' s':Math.ceil(remaining/60)+' min'
}
function tripRow(t,eta,delay,label,stop){
 const on=allFleet.find(v=>v.t.uid===t.uid);
 const attr=stop?'data-sid="'+esc(stop)+'"':on?'data-trip="'+esc(t.uid)+'"':'data-line="'+esc(t.k)+'"';
 return '<button class="entry" '+attr+'>'+chip(t.k)+'<span>'+esc(label)+'<small>'+hm(eta)+' · '+(on?.forecast?'Posición estimada':on?'Localizado':delay!=null?delayText(delay):'Horario')+'</small></span><strong>'+arrivals(eta)+'</strong></button>'
}
function relatedAlerts(s,k,trip){

 return (idx?.alerts||[]).filter(a=>(!a.scopes?.every(q=>q.trip)||!a.scopes?.length||trip&&a.scopes.some(q=>q.trip===trip.id)||!s)&&(a.stops.includes(s?.id)||a.lines.includes(k)||s?.lines.some(l=>a.lines.includes(l)))).map(a=>'<p class="warn">'+esc(a.text||a.title)+'</p>').join('')
}
function renderPanel(force=false){
 if(!pick)return;
 let head='',body='';
 if(pick.advisor){
   ({head,body}=advisor.panel(pick));
 }else if(pick.service){
   const p=pick.service;
   head='<div class="frow">'+icon(p.ico,18)+' '+(p.official?'Dato oficial · Salud':'Servicio cercano')+'</div><h2>'+esc(p.name)+'</h2><small>'+esc(p.sub)+'</small>';
   body=routeButtons()+'<button class="svcLaunch" data-services>'+icon('radar',18)+'Servicios cercanos</button>'+
    (p.phone?'<p><a class="svcCall" href="tel:'+esc(p.phone)+'">'+icon('phone',16)+' Llamar · '+esc(formatPhone(p.phone))+'</a></p>':'')+
    (p.kind==='dea'?'<p class="envNote">En emergencia llama al <a href="tel:112">112</a>. Registro Vasco de DEA (actualización mensual, Dpto. de Salud).</p>':'')+
    '<p><a rel="noopener noreferrer" target="_blank" href="'+esc(p.url)+'">'+esc(p.urlLabel||'Ficha en OpenStreetMap')+' ↗</a></p>';
   const stops=Object.values(net.stops).map(t=>[t,Math.round(Math.hypot(p.x-t.x,p.z-t.z))]).filter(([,d])=>d<950).sort((a,b)=>a[1]-b[1]).slice(0,4);
   if(stops.length)body+='<h3>Paradas cercanas</h3>'+stops.map(([s,d])=>'<button class="nearby" data-sid="'+esc(s.id)+'"><span>'+esc(s.name)+'<small>'+esc(s.lines.map(lineLabel).join(' · '))+' · '+d+' m en línea recta</small></span>'+icon('right',16)+'</button>').join('');
 }else if(pick.spot){
   const p=dir.get(pick.spot);if(!p){close(false);return}
   ({head,body}=hubs.panel(p,{mob,net,trips,now,sim:false}));
 }else if(pick.place||pick.list){
   ({head,body}=mob.panel(pick,net.stops,trips,now,board,false));
   if(pick.place&&chosenPoint())body=routeButtons()+body;
 }else if(pick.sid){
   const s=net.stops[pick.sid];
   const deps=board(trips,s.id,now),fav=isFavoriteStop('vg',s.id);
   head='<div class="frow">'+icon('pin',16)+' Parada '+esc(s.code)+'</div><h2>'+esc(s.name)+'</h2><small>'+esc(s.desc||s.lines.map(lineLabel).join(' · '))+'</small>';
   body='<div class="stopActions"><button data-stop-view="near">'+icon('blocks',17)+'Ver andén</button><button data-stop-view="around">'+icon('focus',17)+'Entorno</button><button type="button" data-fav-stop="'+esc(s.id)+'" aria-pressed="'+fav+'" aria-label="'+(fav?'Quitar parada de favoritas':'Guardar parada en favoritas')+'">'+icon('star',17)+(fav?'Favorita':'Guardar')+'</button></div>'+routeButtons()+'<button class="svcLaunch" data-services aria-haspopup="dialog">'+icon('radar',18)+'Servicios cercanos</button>'+stopHealthHTML(s)+hubs.nearby(s)+relatedAlerts(s);
   for(const r of disruptions.filter(d=>d.day===day&&now<d.to)){
     const affected=Object.keys(r.lines).filter(k=>r.lines[k].includes(s.id));
     if(affected.length)body+='<p class="warn">'+esc(affected.map(lineLabel).join(' · '))+' sin servicio aquí de '+hm(r.from)+' a '+hm(r.to)+' por '+esc(r.title)+'. <a target="_blank" rel="noopener" href="'+esc(r.url)+'">Aviso de TUVISA ↗</a></p>';
   }
   body+='<h3>Próximos pasos</h3>'+(deps.slice(0,6).map(i=>tripRow(i.t,i.eta,i.delay,i.t.dest)).join('')||'<p>Sin más salidas en esta jornada.</p>');
   body+=mob.nearby(s)+stopEnvHTML(s);
   const nearby=Object.values(net.stops).map(t=>[t,Math.round(Math.hypot(s.x-t.x,s.z-t.z))]).filter(([t,d])=>s.id!==t.id&&d<325).sort((a,b)=>a[1]-b[1]).slice(0,5);
   if(nearby.length){
     body+='<h3>Paradas cercanas</h3>'+nearby.map(([a,d])=>'<button class="nearby" data-sid="'+esc(a.id)+'"><span>'+esc(a.name)+'<small>'+esc(a.lines.map(lineLabel).join(' · '))+' · '+d+' m en línea recta</small></span>'+icon('right',16)+'</button>').join('');
   }
 }else if(pick.uid){
   let v=allFleet.find(v=>v.t.uid===pick.uid);
   head='<div class="frow">'+chip(pick.k)+' '+(pick.k.startsWith('TG')?'Euskotren':'TUVISA')+(v?.t.g?.vehicle?.name?' · Nº '+esc(v.t.g.vehicle.name):'')+'</div><h2>'+esc(pick.dest)+'</h2>';
   if(!v){
     if(follow)setTracking(false);body='<p>Sin posición reciente para este vehículo. Seguiremos buscando una lectura del operador.</p><button class="action" data-line="'+esc(pick.k)+'">Ver línea</button>'
   }else{
     const {t,i,hold}=v;
     const next=net.stops[t.points[i][0]];
     head+='<small>'+(v.forecast?'Posición estimada · Euskotren (sin GPS)':!v.gps?'Posición estimada · Horario oficial (sin GPS)':'Posición publicada · '+esc(t.g?.source||'Operador'))+'</small>';
     body='<div class="nextCall"><small>'+(hold?'En parada':'Próxima parada')+'</small><button class="big" data-sid="'+esc(next.id)+'">'+esc(next.name)+'</button></div>';
     body+=metric(hold?'Salida prevista':'Llegada prevista',v.eta<now-60?'Sin confirmar':hms(v.eta)+' · '+arrivals(v.eta));
     body+=metric('Desvío horario',delayText(v.delay));
     if(v.gps)body+=metric('Lectura GPS',hms(local(t.g.stamp).time)+(t.g.pos.speed!=null?' · '+Math.round(t.g.pos.speed*3.6)+' km/h':''));
     if(v.forecast)body+=metric('Previsión recibida',hms(local(v.stamp).time))+'<p class="warn">Ubicación aproximada a partir de las previsiones de paso de Euskotren. No es una coordenada GPS.</p>';
     else if(!v.gps)body+='<p class="warn">Ubicación aproximada a partir del horario oficial. Este vehículo no envía coordenadas GPS ahora.</p>';
     body+=(follow?'<div class="followActions"><button type="button" data-center-vehicle>'+icon('focus',17)+'Recentrar</button><button type="button" data-follow="1">Dejar de seguir</button></div><small class="followHint">Arrastra para girar y usa la rueda o pellizca para acercarte.</small>':'<button class="action" data-follow="1">'+icon('focus',18)+'Seguir vehículo</button>');
     if(t.diverted)body+='<p class="warn">'+esc(t.diverted)+' · Hay paradas suspendidas. Se representa el trazado habitual.</p>';
     body+=relatedAlerts(next,pick.k,t);
     if(i<t.points.length-1)body+='<h3>Siguientes paradas</h3>';
     for(let j=i+1;j<t.points.length&&j<=i+5;j++){
       if(t.skip?.has(j))continue;
       const s=net.stops[t.points[j][0]];
       body+='<button class="entry" data-sid="'+esc(s.id)+'"><i class="stationDot" style="--c:'+colors[t.k]+'"></i><span>'+esc(s.name)+'</span><strong>'+hm(t.at[j*2])+'</strong></button>';
     }
     body+='<button class="plain" data-line="'+esc(pick.k)+'">Ver línea completa</button>'
   }
 }else{
   const k=pick.k,l=net.lines[k],active=allFleet.filter(v=>v.t.k===k);
   const gpsCount=active.filter(v=>v.gps).length,estCount=active.length-gpsCount;
   head='<div class="frow">'+chip(k)+(l.op?'TUVISA':'Euskotren')+'</div><h2>'+esc(nameOf(net,k))+'</h2><small>'+(counts[k]||0)+' viajes · '+gpsCount+' GPS · '+estCount+' estimados</small>';
   body=relatedAlerts(null,k)+'<h3>Vehículos en marcha</h3>';
   body+=active.map(v=>'<button class="entry" data-trip="'+esc(v.t.uid)+'">'+icon(type(k),19)+'<span>'+esc(v.t.dest)+'<small>'+esc(net.stops[v.t.points[v.i][0]].name)+'</small></span><strong>'+arrivals(v.eta)+'<small>'+(v.forecast?'Previsión Euskotren':!v.gps?'Estimado · horario':'Posición publicada')+'</small></strong></button>').join('')||'<p class="noSignal">'+(initial?'Consultando posiciones…':'Sin vehículos en servicio ahora en esta línea. Elige una parada para consultar sus horarios.')+'</p>';
   const ids=new Set();
   let patterns=net.patterns.filter(p=>p.k===k).sort((a,b)=>b.points.length-a.points.length);
   for(let p of patterns)for(let [id] of p.points)ids.add(id);
   body+='<h3>Paradas de la línea</h3>';
   for(let id of ids)body+='<button class="entry" data-sid="'+esc(id)+'"><i class="stationDot" style="--c:'+colors[k]+'"></i><span>'+esc(net.stops[id].name)+'</span>'+icon('right',15)+'</button>';
 }
 if(force||lastHead!==head){
  const header=$('headText');header.innerHTML=head;
  if(pick.k&&net.lines[pick.k])header.prepend(fleetPortrait({k:pick.k,operator:'vg',mode:net.lines[pick.k].op?'bus':'tram'}));
  $('panel').classList.toggle('vehicleCard',!!pick.uid);
  lastHead=head
 }
 const inner=$('detail');const scroll=inner.scrollTop;
 if(force||lastDetails!==body){
   const activeEl=inner.contains(document.activeElement)?document.activeElement.closest('button'):null;
   let focusSelector='';
   if(activeEl){
    for(const attr of ['data-follow','data-center-vehicle','data-trip','data-sid','data-line','data-place','data-stop-view','data-fav-stop','data-go','data-services','data-services-kind','data-assistant']){
     if(activeEl.hasAttribute(attr)){
      const val=activeEl.getAttribute(attr);
      focusSelector=val?`[${attr}="${CSS.escape(val)}"]`:`[${attr}]`;break
     }
    }
   }
   const old=inner.querySelector('.cameraView');
   const buffer=document.createElement('template');buffer.innerHTML=body;
   const view=buffer.content.querySelector('.cameraView');
   if(old&&view?.dataset.cameraId===old.dataset.cameraId)view.replaceWith(old);
   inner.replaceChildren(buffer.content);lastDetails=body;inner.scrollTop=scroll;
   if(focusSelector)inner.querySelector(focusSelector)?.focus({preventScroll:true});
   if(old||view)syncCameras()
 }
 refreshClips()
}
function showModal(title,content){
 $('modalTitle').textContent=title;$('modalBody').innerHTML=content;$('dialog').showModal();$('modalBody').scrollTop=0
}
function info(){
 let ss=Object.values(net.stops).filter(s=>s.lines.some(k=>primary.includes(k))).length;
 showModal('EuskaMugi 3D · Gasteiz','<button class="installApp" data-install>Instalar aplicación</button> <a class="regionalLink" href="/conexiones.html?mapa=1">Mapa interurbano</a><p>Mapa interactivo del transporte público de Vitoria-Gasteiz. Pulsa un vehículo para viajar con él o una parada para consultar sus horarios.</p><h3>Red de transporte · '+formatDate(day)+'</h3>'+
 metric('Tranvía y BEI',primary.reduce((n,k)=>n+(counts[k]||0),0)+' viajes')+
 metric('Trazados GTFS principales',primary.flatMap(k=>net.lines[k].paths).length)+metric('Paradas de tranvía y BEI',ss)+
 metric('Red completa',Object.keys(net.lines).length+' líneas · '+Object.keys(net.stops).length+' paradas')+
 metric('Calendario de referencia',day.slice(6)+'/'+day.slice(4,6)+'/'+day.slice(0,4))+
 metric('Motor de ciudad',cam.three?'Three.js · WebGL 2':'Proyección sin WebGL')+
 '<h3>Posiciones publicadas</h3><p>Solo se muestran vehículos con una lectura reciente del operador. Entre lecturas GPS, el vehículo avanza visualmente por su trazado según su velocidad real o calculada (hasta un máximo de 45 s), mientras el punto verde conserva la última coordenada medida. Las lecturas caducan a los 90 s. Toca el estado de la red para actualizar.</p>'+
 '<p>En los tranvías TG1 y TG2, si falta el GPS pero existe una previsión de paso reciente de Euskotren para un viaje activo, se muestra un marcador ámbar «Est.» separado del GPS (caduca a los 180 s). En cualquier línea puedes consultar paradas y horarios aunque no haya posiciones.</p>'+
 '<h3>Movilidad</h3><p>El Ayuntamiento de Vitoria-Gasteiz proporciona <a href="https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=app_j34_0202" target="_blank" rel="noopener">cámaras</a> y <a href="https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=app_j34_0026" target="_blank" rel="noopener">aforos</a> (CC BY 4.0), además de la ocupación de los parkings. La disponibilidad de MugiBIKE procede de Fifteen (GBFS). Las paradas de taxi, los aparcabicis y las vías ciclistas se han extraído de OpenStreetMap. Su cobertura puede ser parcial.</p>'+
 '<h3>Asistente de movilidad</h3><p>Se compara cuánto tardarías en cada alternativa, cuánto caminarías y el margen para el transbordo. La previsión horaria de <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> o de <a href="https://www.aemet.es/es/eltiempo/prediccion/municipios/horas/vitoria-gasteiz-id01059" target="_blank" rel="noopener">AEMET</a> se cruza con la hora de cada tramo. Si falta, la luz se calcula con el calendario solar de Vitoria.</p><p>Se consultan los cortes municipales, los sucesos de Trafikoa, los avisos de Moveuskadi, Kulturklik y una selección de eventos deportivos y festivos. Las banderas indican eventos y los triángulos, incidencias. Las horas de afluencia son aproximadas. El mapa conserva las geometrías habituales durante los desvíos y descarta las paradas con suspensión identificada.</p>'+
 '<h3>Cómo llegar</h3><p>El itinerario se calcula en este dispositivo con calles y portales de OpenStreetMap y respaldo del callejero oficial NORA (geoEuskadi). Las caminatas se estiman a 4,75 km/h. En bici se aplican ritmos diferentes según la vía. Los tramos a pie se dibujan a puntos. Se buscan conexiones de hasta un transbordo, con 45 s para embarcar y 90 s para cambiar de línea, además de la caminata. No se comprueba la accesibilidad de vehículos, obras ni ascensores. <a href="/data/streets.json" target="_blank">Red peatonal y ciclista</a> y <a href="/data/places.json" target="_blank">callejero</a> bajo ODbL 1.0.</p><p><a href="/conexiones.html">Conexiones</a> reúne La Unión, Alavabus, Lurraldebus, el panel municipal y los horarios con ajustes disponibles de <a href="https://data.renfe.com/dataset/horarios-de-alta-velocidad-larga-distancia-y-media-distancia" target="_blank" rel="noopener">Renfe</a>. Conexión con Foronda según Aena. Confirma los enlaces con el operador.</p>'+
 '<h3>Salud y entorno</h3><p>El Registro Vasco de DEA (actualización mensual), el directorio oficial de farmacias, la calidad del aire horaria (con 2–3 h de desfase, no tiempo real) y los recuentos de polen en capitales proceden de <a href="https://opendata.euskadi.eus/" target="_blank" rel="noopener">Open Data Euskadi</a>. Los turnos de farmacia de guardia enlazan al Colegio de Farmacéuticos provincial.</p>'+
 '<h3>La ciudad en 3D</h3><p>Elige una parada y toca «Ver andén» para acercarte. Las alturas y los edificios que faltan en OpenStreetMap combinan datos del Catastro de Álava y estimaciones. Algunas manzanas se han deducido de sus portales. Los monumentos respetan la planta real y su decoración es una interpretación. Las fachadas, las personas y el mobiliario son ilustrativos.</p><p>Toca el nombre de una calle o de un monumento para abrir su ficha. Las calles largas alternan el nombre en castellano y en euskera.</p><h3>Créditos</h3><p><a href="https://opendata.euskadi.eus/catalogo/-/moveuskadi-datos-de-la-red-de-transporte-publico-de-euskadi-operadores-horarios-paradas-calendario-tarifas-etc/" target="_blank" rel="noopener">Gobierno Vasco · Moveuskadi</a>, Euskotren y TUVISA. Visor independiente. Las previsiones pueden variar.</p>'+
 '<p>Relieve adaptado de Mapzen Terrain Tiles. EU-DEM, información de Copernicus financiada por la Unión Europea. GMTED2010 y SRTM del USGS. ETOPO1 de NOAA.</p><p>Cartografía © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap y colaboradores</a> vía Geofabrik. <a href="/data/city.json" target="_blank">Base derivada ODbL 1.0</a>. Las alturas sin cota se han estimado. <a href="/lib/three-LICENSE.txt" target="_blank">Three.js</a>, <a href="/lib/fflate-LICENSE.txt" target="_blank">fflate</a> y <a href="/lib/OFL.txt" target="_blank">Manrope y Nunito (OFL)</a>.</p><button class="action" data-help="1">Ver controles</button>')
}
function help(){
 showModal('Controles del mapa','<p>Selecciona un vehículo para seguirlo. Arrastra para girar e inclinar la cámara. Usa Mayús y arrastra, desliza dos dedos o pulsa las flechas para desplazar el encuadre. Recentrar devuelve el vehículo al centro. Para salir pulsa Dejar de seguir.</p><h3>Transporte</h3><p>Ocultar apaga un grupo completo. Mostrar lo enciende y Solo deja visible ese grupo.</p><h3>Ratón y pantalla táctil</h3>'+metric('Mover el mapa','Arrastrar')+metric('Acercar o alejar','Rueda o pellizco')+metric('Girar','Dos dedos o flechas de la brújula')+metric('Inclinar','Botón derecho o al seguir')+metric('Volver a la red completa',icon('focus',18))+'<h3>Teclado</h3>'+metric('Desplazarse','Flechas')+metric('Girar','Q / E')+metric('Acercar y alejar','+ / −')+metric('Inclinar','Z / X')+metric('Buscar','/')+metric('Centrar la red','Inicio')+metric('Salir','Esc'))
}
function alerts(){
 const items=idx?.alerts||[];
 showModal('Avisos de servicio','<p>'+'Información de Moveuskadi.'+'</p>'+(items.map(a=>'<h3>'+esc(a.title)+(a.scopes?.length&&a.scopes.every(q=>q.trip)?' · Expedición concreta':'')+'</h3><p>'+esc(a.text)+'</p>'+a.stops.map(s=>'<button class="item" data-sid="'+esc(s)+'">'+icon('pin')+esc(net.stops[s]?.name)+'</button>').join('')+a.lines.map(k=>'<button class="item" data-line="'+esc(k)+'">'+chip(k)+esc(nameOf(net,k))+'</button>').join('')).join('')||(idx?.latest?'<p>No hay avisos disponibles para esta red.</p>':'<p>No se ha podido consultar el servicio en directo.</p>')))
}
function bind(){
 $('collapse').onclick=()=>collapse(true);$('expand').onclick=()=>{if(compact()&&pick)close(false);collapse(false)};
 $('none29').onclick=()=>applyFilter([],true);
 $('main29').onclick=()=>applyFilter(primary.filter(k=>net.lines[k]),true);
 $('showAll').onclick=()=>applyFilter(Object.keys(net.lines),true);
 $('layerBody').addEventListener('click',e=>{
  const b=e.target.closest('[data-group],[data-onlygroup],[data-expand]');
  if(!b)return;
  if(b.dataset.expand){
   const open=b.getAttribute('aria-expanded')!=='true';
   expandFamily(b.dataset.expand,open);
   if(open&&b.id==='openBus')$('layerBody').scrollTop=b.offsetTop-$('layerBody').offsetTop-60;
   refreshClips();return
  }
  applyFilter(setGroup(groupLines,k=>filter.has(k),b.dataset.group||b.dataset.onlygroup,!!b.dataset.onlygroup),true)
 });
 $('query').oninput=$('query').onfocus=()=>renderSearch();
 $('query').onkeydown=e=>{if(e.key==='Enter')$('results').querySelector('button')?.click();if(e.key==='Escape'){e.preventDefault();$('query').value='';$('query').blur();renderSearch();e.stopPropagation()}};
 locationDot=positionPin($('map'));
 locateButton($('viewer'),showMyPosition);
 $('near').onclick=near;
 $('servicesOpen').onclick=()=>nearbyServices();
 $('weatherOpen').onclick=()=>import('./weather-screen.js').then(m=>m.openWeatherScreen('vg')).catch(()=>{});
 $('trafikoaOpen').onclick=()=>advisor?.open('road');
 $('mobileInfo').onclick=()=>{collapse(false);changeTab(false)};
 $('transportTab').onclick=()=>changeTab(false);$('mobTab').onclick=()=>changeTab(true);
 $('quickMob').onclick=()=>{collapse(false);changeTab(true)};
 $('info').onclick=info;$('help').onclick=help;$('alerts').onclick=alerts;
 $('dismiss').onclick=()=>$('dialog').close();
 $('dialog').onclick=e=>{if(e.target===$('dialog')){const rect=$('dialog').getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)$('dialog').close()}};
 $('close').onclick=()=>close(true);
 document.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.stopView&&pick?.sid){
     const s=net.stops[pick.sid],near=b.dataset.stopView==='near';
     cam.move({x:s.x,z:s.z,dist:near?(compact()?49:34):500,tilt:near?63:36,yaw:near?-32:0,...offset()});dirty();return
   }
   if(b.dataset.favStop){
    const s=net.stops[b.dataset.favStop];
    if(s){
     const {saved,ok}=toggleFavoriteStop('vg',{id:s.id,name:s.name,x:s.x,z:s.z,lines:s.lines,sub:s.desc});
     tell(!ok?'Este navegador no permite guardar favoritas.':saved?'Parada guardada en favoritas.':'Parada quitada de favoritas.');
     renderFavorites(true);renderPanel(true)
    }
    return
   }
   if(b.dataset.noraMain!=null){
    const p=mainNoraState.results[+b.dataset.noraMain];
    if(p){
     openPanel({service:{...p,official:true,url:'https://www.geo.euskadi.eus/',urlLabel:'Callejero oficial NORA (geoEuskadi)'}});
     cam.move({x:p.x,z:p.z,dist:520,tilt:38,...offset()})
    }
    return
   }
   if(b.dataset.servicesKind)return nearbyServices(chosenPoint(),b.dataset.servicesKind);
   if('services' in b.dataset)return nearbyServices(chosenPoint());
   const {spot:spotId,go,linkStation,board:direction,moreBoard,connection}=b.dataset;
   if(spotId){$('dialog').close();spot(spotId);return}
   if(direction){hubs.tab(direction);return}
   if(moreBoard){hubs.more();return}
   if(linkStation){plan.start(chosenPoint(),dir.get(linkStation));return}
   if(connection){
    const p=chosenPoint(),departure=b.dataset.dir==='salidas';
    const me=mob.here?{...mob.here,name:'Mi ubicación',ico:'locate'}:null;
    plan.start(departure?me:p,departure?p:null,{time:+connection,dir:b.dataset.dir});return
   }
   if(go){
    const p=chosenPoint();
    const me=mob.here?{...mob.here,name:'Mi ubicación',ico:'locate'}:null;
    plan.start(go==='a'?p:p?.serviceFrom||me,go==='b'?p:null);return
   }
   const {sid,line,toggle:tg,trip,follow:ft,help:ht}=b.dataset;
   const {place:pl,mobList:ml,mobToggle:mt,photo}=b.dataset;
   if('refreshCamera'in b.dataset){syncCameras(true);return}
   if(photo){
     const p=mob.items.get(photo);
     showModal(p.name,cameraHTML(p,true));syncCameras();return
   }
   if(pl){place(pl);return}
   if(ml){list(ml);return}
   if(mt){
     const v=!mob.on.has(mt);mob.enable(mt,v);
     if(!v&&(pick?.list===mt||mob.items.get(pick?.place)?.kind===mt))close(false);
     if(compact())collapse(true);
     return
   }
   if(sid||line||ht)$('dialog').close();
   if(sid)station(sid);else if(line)focusLine(line);else if(tg)toggle(tg);else if(trip)track(allFleet.find(v=>v.t.uid===trip));
   else if(ft){setTracking(!follow);if(follow){cam.move({dist:compact()?92:59,tilt:57});recenter()}renderPanel(true);dirty()}
   else if(b.hasAttribute('data-center-vehicle'))recenter()
   else if(ht)help()
 });
 window.addEventListener('online',poll);
 window.addEventListener('offline',()=>{lastSecond=-1;dirty()});
 window.addEventListener('resize',resize);
 narrowSize.addEventListener('change',()=>{collapse(compact());resize()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){dirty();if(Date.now()-lastPoll>25000)poll()}});
 plan=planner({
  get:()=>({net,trips,idx,mode,now,day,dir,advisor}),cam,mob,dirty,hm,tell,offset,refreshClips,
  enter(){close(false);collapse(true);$('tip').hidden=true},
  leave(){collapse(compact());home();refreshClips()}
 });
 advisor=assistant({get:()=>({mode,day,now,net,idx,pick}),hm,cam,mob,dirty,view:openPanel,plan,offset});
 $('sights').onclick=()=>showModal('Vitoria en 3D','<p>Elige un lugar para verlo de cerca. Arrastra con el botón derecho o gira con dos dedos para recorrer el exterior.</p><div id="sightList">'+city.models.map(m=>dir.row(dir.get(m.id))).join('')+'</div>');
 keys=controls(cam,{hit:(...args)=>map.hit(...args)},{pick:select,reset,dirty,tracking:()=>follow,recenter,describe,close,search:openSearch,tell,choose:(x,y)=>plan.mapClick(x,y,map.hit(x,y))});
}
function refreshSummary(){
 advisor?.tick();
 const rc=advisor?.roadCount||0;
 $('trafikoaCount').textContent=rc||'';$('trafikoaCount').hidden=!rc;
 $('hour').innerHTML=hm(now)+'<small>:'+pad(Math.floor(now%60))+'</small>';
 const n=fleet.length,gps=fleet.filter(v=>v.gps).length,est=fleet.filter(v=>!v.gps).length,show=display.vehicles;
 report(fleet,initial,!show,{off:!filter.size,otherLive:Math.max(0,allFleet.length-fleet.length)});
 setText('mobileCount',show?(gps&&est?gps+' GPS · '+est+' est.':gps?gps+' GPS':est?est+' est.':'Sin vehículos'):'Solo líneas');
 setText('numActive',!filter.size?'Sin líneas visibles':!show?'Solo líneas':gps&&est?gps+' GPS · '+est+' estimados':gps?(gps===1?'1 vehículo GPS':gps+' vehículos GPS'):est?(est===1?'1 vehículo estimado':est+' vehículos estimados'):initial?'Buscando vehículos…':'Sin vehículos en marcha');
 const gpsStamps=fleet.filter(v=>v.gps).map(v=>v.stamp),fcStamps=fleet.filter(v=>v.forecast).map(v=>v.stamp);
 setText('sync',!show?'Activa «Con vehículos» para verlos':!navigator.onLine?'Sin conexión':day!==local().day?'Calendario pendiente de actualizar':!n?'Consulta los horarios en las paradas':gpsStamps.length?'Última lectura GPS · '+hms(local(Math.max(...gpsStamps)).time):fcStamps.length?'Última previsión · '+hms(local(Math.max(...fcStamps)).time):'Posiciones estimadas según horario oficial');
 $('alerts').classList.toggle('new',!!idx?.alerts?.length);
 renderFavorites();
 refreshClips();
 if(pick)renderPanel()
}
function cache(read,net){
 return new Promise(resolve=>{
   let q=indexedDB.open('gasteiz3d-2',1);
   q.onupgradeneeded=()=>q.result.createObjectStore('gtfs');
   q.onerror=q.onblocked=()=>resolve(null);
   q.onsuccess=()=>{
     const db=q.result,tx=db.transaction('gtfs',read?'readonly':'readwrite'),st=tx.objectStore('gtfs');
     const req=read?st.get('network'):st.put(net,'network');
     tx.oncomplete=()=>{resolve(req.result);db.close()};tx.onabort=()=>resolve(null)
   }
 }).catch(()=>null)
}
function refreshCalendar(realDay){
 if(retryDay||net.day===realDay)return;
 retryDay=true;
 const job=new Worker('./refresh.js',{type:'module'});
 const finish=()=>{job.terminate();setTimeout(()=>retryDay=false,900000)};
 job.onerror=finish;
 job.onmessage=e=>{
  finish();if(!e.data)return;
  net=e.data;cam.network(net);cache(false,net);dir=directory(placesData,net,mob);map=cartography(cam,city,net,mob);map.resize();
  if(pick?.sid&&!net.stops[pick.sid]||pick?.k&&!net.lines[pick.k])close(false);
  filter=new Set([...filter].filter(k=>net.lines[k]));
  renderLayers();useDay(realDay);refreshData();dirty()
 }
}

let lastFrame=0,lastPaint=0,lastCheck=0;
const motion=gpsMotion({ttl:90}),smoothForecast=smoothPositions();
let wasInterpolating=false;
function updatePositions(){
 const stamp=Date.now()/1000;
 const gps=motion.sample(liveTrips.filter(t=>t.g).map(t=>observedAt(t,stamp)).filter(Boolean),stamp);
 const forecasts=liveTrips.map(t=>forecastTramAt(t,idx,stamp,now)).filter(Boolean);
 const seen=new Set([...gps,...forecasts].map(v=>v.t.uid));
 const scheduled=liveTrips.filter(t=>!seen.has(t.uid)).map(t=>scheduledAt(t,now,stamp)).filter(Boolean);
 const nonGps=forecasts.concat(scheduled);
 smoothForecast(nonGps,now,true);
 allFleet=gps.concat(nonGps);
 fleet=cam.settle(allFleet.filter(v=>filter.has(v.t.k)))
}
function loop(time){
 // The full-screen local map covers this canvas. Keep the clock but skip the 3D draw.
 if($('zones')?.classList.contains('exploring')){requestAnimationFrame(loop);return}
 const elapsedTime=(time-lastFrame)*.001,dt=clamp(elapsedTime,.001,.2);lastFrame=time;
 now=local().time;
 if(Date.now()-lastCheck>=3000){
   const real=local();
   if(day!==real.day&&covered(net,real.day))useDay(real.day);
   if(net.day!==real.day)refreshCalendar(real.day);
   mob.tick();advisor.reload();advisor.tick();if(!initial)refreshData();plan?.tick();
   syncCameras();
   lastCheck=Date.now()
 }
 if(Date.now()-lastPoll>=30000&&!busy)poll();
 keys(dt);
 if(frameDirty){advisor.tick();if(pick?.advisor)renderPanel()}
 const second=now|0;
 if(second!==lastSecond||time-lastPaint>(cam.state.dist<900?15:38)||frameDirty){
   updatePositions();
   if(second!==lastSecond){lastSecond=second;refreshSummary()}
   if(follow&&pick?.uid){
     const v=fleet.find(v=>v.t.uid===pick.uid);
     if(v)cam.move(followPoint(v))
   }
 }
 const moved=cam.animate(dt,follow);
 if(moved||frameDirty||time-lastPaint>(cam.state.dist<900?15:38)){
   const onMap=display.vehicles?fleet:[];

   const interpolating=fleet.some(v=>v.animating);
    if(moved||frameDirty||interpolating||wasInterpolating||cam.state.dist<2000&&cam.three)cam.render(onMap,colors,moved||frameDirty,follow||!!pick?.sid,filter,mob.itinerary);
   if(moved||paintDirty)map.paint(filter,pick);
   wasInterpolating=interpolating;map.draw(onMap,occluded);locationDot.paint(cam,mob.here,innerWidth,innerHeight);paintDirty=frameDirty=false;lastPaint=time;
 }
 requestAnimationFrame(loop)
}
import {landscape} from './relief29.js';
async function init(){
 const surroundings=landscape('vg');
 const data=async path=>{
   const url='/data/'+path+'.json';
   for(let attempt=0;attempt<2;attempt++){
    try{
     const r=await fetch(url,{signal:AbortSignal.timeout(11000),cache:attempt?'reload':'default'});
     if(!r.ok)throw Error('HTTP '+r.status);
     return await r.json()
    }catch(error){
     if(attempt)throw Error('No se pudo descargar la cartografía. Vuelve a intentarlo.');
     setText('loadText','Reintentando la descarga de datos de Vitoria-Gasteiz…')
    }
   }
 };
 // Font loading and local cache access are optional. A blocked IndexedDB
 // upgrade or a slow font must not keep the map behind the loading screen.
 const cached=Promise.race([cache(true),new Promise(resolve=>setTimeout(resolve,2400,null))]);
 document.fonts.load('800 14px Manrope').then(dirty).catch(()=>{});
 const [base,stored,c,m,db,extra,street]=await Promise.all([data('network'),cached,data('city'),data('mobility'),data('places'),urbanData('vg'),streetData('vg')]);
 city=c;prepareCity(city);addUrban(city,extra);addStreet(city,street);net=stored?.day>base.day?stored:base;
 filter=new Set(Object.keys(net.lines));
 city.backdrop=await Promise.race([surroundings,new Promise(r=>setTimeout(r,600))]);
 try{
  const saved=JSON.parse(localStorage.getItem('map29-lines-vg'));
  if(Array.isArray(saved)&&saved.some(k=>net.lines[k]))filter=new Set(saved.map(k=>k==='BEI A'||k==='BEI B'?k.slice(-1):k).filter(k=>net.lines[k]))
 }catch{}
 const preset=new URLSearchParams(location.search).get('lineas');
 if(preset==='principales')filter=new Set(primary.filter(k=>net.lines[k]));
 if(['tram','bei','urban'].includes(preset)){
  const lines=Object.keys(net.lines).map(k=>({k,operator:'vg',mode:'bus'}));
  filter=new Set(setGroup(lines,()=>false,preset,true))
 }
 const actual=local();
 cam=cameraSystem($('city'),city,net,dirty);mob=mobility(m,cam,dirty,()=>{if(pick)renderPanel()});mob.layers();map=cartography(cam,city,net,mob);
 placesData=db;dir=directory(db,net,mob);hubs=interchange({hm,refresh:()=>{if(pick?.spot)renderPanel()}});
 $('layers').hidden=compact();$('expand').hidden=!compact();
 cam.resize(innerWidth,innerHeight);map.resize();home(true);renderLayers();useDay(covered(net,actual.day)?actual.day:net.day);
 now=actual.time;bind();updateOffset();
 if(preset==='urban')expandFamily('urban',true);
 poll();mob.tick();refreshCalendar(actual.day);
 loadStreetNames('vg').then(names=>{if(names){city.names=streetNames(cam,names,undefined,city.models);dirty()}});
 const link=readPlan(location.hash,dir);
 if(link){
  const out=link.dir==='salidas';
  plan.start(out?null:link.point,out?link.point:null,link);
  history.replaceState(null,'','/mapa.html')
 }
 const entry=new URLSearchParams(location.search),cameraId=entry.get('camara');
 const route=(entry.get('linea')||'').replace(/^BEI /,'');
 const layer=entry.get('capa');
 const stopId=entry.get('parada');if(stopId&&Object.hasOwn(net.stops,stopId))station(stopId);
 if(Object.hasOwn(net.lines,route)){filter=new Set([route]);focusLine(route);lineState()}
 if(Object.hasOwn(kinds,layer))list(layer);
 else if(layer==='air'||layer==='rail')spot(layer);
 else if(layer==='weather'||layer==='incident')$('advisor').click();
 if(mob.items.get(cameraId)?.kind==='camera')place(cameraId);
 window.addEventListener('pagehide',disposeCamera);
 document.addEventListener('visibilitychange',()=>syncCameras());
 if(entry.get('plan')==='1')plan.start();
 try{
  const pending=JSON.parse(sessionStorage.getItem('em3d-locate'));
  sessionStorage.removeItem('em3d-locate');
  if(pending&&Number.isFinite(pending.lat)&&Number.isFinite(pending.lng))showMyPosition(pending)
 }catch{}
 requestAnimationFrame(t=>{lastFrame=t;loop(t);$('loading').style.opacity=0;setTimeout(()=>$('loading').hidden=true,360)});
}
init().catch(e=>{console.error(e);$('loadText').textContent='No se ha podido cargar el mapa. '+e.message;$('loading').classList.add('retry')})
