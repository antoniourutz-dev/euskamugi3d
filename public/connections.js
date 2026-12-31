import {lastSchedule,rememberSchedule} from './region-worker.js';
import {transferToDoor} from './address26.js';
import {town,shortStop} from './territory.js';
import {local,liveIndex} from './realtime.js';
import {dateStep,covered} from './network.js';
import {midnight} from './context.js';
import {icon} from './icons.js';
import {unpack,regionRows,mergeStation,displayName,cityName,norm,selectRow,nextOption,operators,providers} from './regional.js';
import {operatorLive,fetchFeed,eta,planTime,status,updateRow} from './link-live.js';
import {hh,shortDay,fromRow,openPlan,targetFor} from './enlace.js';
import {nightRows,zones,bux,holiday,buxUrl,teams,games,specials} from './special.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const link=(href,label)=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const ops=['la_union','pesa','alavabus','rail'],colors={la_union:'#8ecfff',alavabus:'#6df0bf',pesa:'#ffc675',rail:'#d3b3ff',station:'#c2d2e3',night:'#c7b5ff'};
const mobile=matchMedia('(max-width:880px)'),query=new URLSearchParams(location.search);
const filters={all:'Todas',bizkaia:'Bizkaia',gipuzkoa:'Gipuzkoa',araba:'Álava',rail:'Trenes'};
const titles={regional:'Conexiones',night:'Gautxori',bux:'BUX',game:'Partidos'};
const formatDay=(d,full=false)=>new Date(midnight(d)*1000).toLocaleDateString('es-ES',{weekday:full?'long':'short',month:'short',day:'numeric',timeZone:'UTC'}).replace(/[.,]/g,'');
const asSec=v=>v?Number(v.split(':')[0])*3600+Number(v.split(':')[1])*60:0;
const styled=(s,c)=>`<b style="color:color-mix(in srgb,${c} 34%,#123b4f)">${esc(s)}</b>`;
const option=(key,text,selected)=>`<option value="${esc(key)}" ${selected?'selected':''}>${esc(text)}</option>`;
const pressed=String;
const narrow=matchMedia('(max-width:380px)');
const dayMenu=(d,night=false)=>Array.from({length:15},(_,j)=>{
 const cur=dateStep(today,night?j-1:j);
 return option(cur,narrow.matches?(cur===today?'Hoy':shortDay(cur)):(cur===today?'Hoy, ':cur===dateStep(today,1)?'Mañana, ':'')+formatDay(cur),cur===d)
}).join('');
const tag=r=>`<span class="tag" style="--accent:${colors[r.op]}">${icon(r.op==='rail'?'rail':'bus',16)}${esc(r.op==='rail'?r.code.split(' ').at(-1):r.code||'Bus')}</span>`;
let today=local().day,day=today,tab='regional',dep=query.get('sentido')!=='llegadas',scope=Object.hasOwn(filters,query.get('modo'))?query.get('modo'):'all',route='',auto=true,selected='',limit=18,expanded=false,margin=dep?15:5;
let results=[],candidates=[],shown,baseline=[],board=[],changedAt=0,net,nightCache={},reading=false,loaded=0,revision=0,watch='',watched;
const sources={},data={},live={},stamp={},snapshot={};
const now=()=>local().time;
const instant=(d,t)=>midnight(d)+t;
const delta=(d,t)=>instant(d,t)-instant(today,now());
const names=r=>r.request?'Transporte comarcal':r.op==='station'?r.company||'Estación':providers[r.op];
const isNight=()=>tab==='night';
const isBoard=()=>tab==='regional'||isNight();
const regionLink='https://opendata.euskadi.eus/catalogo/-/moveuskadi-datos-de-la-red-de-transporte-publico-de-euskadi-operadores-horarios-paradas-calendario-tarifas-etc/';
const railLink='https://data.renfe.com/es/dataset/horarios-viaje-alta-velocidad-larga-media-distancia';
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
function renew(){
 const epoch=++revision,start=today;
 for(const op of ops){
  sources[op]='Consultando';
  if(data[op]&&data[op].dates.indexOf(today)<1){delete data[op];delete snapshot[op]}
  if(data[op])data[op].fresh=false;
  const recover=(bundle,stored=false)=>{
   if(!bundle||revision!==epoch||data[op]?.fresh||bundle.dates.indexOf(today)<1)return;
   if(snapshot[op]&&(snapshot[op]>bundle.start||snapshot[op]===bundle.start&&!stored))return;
   data[op]=unpack(bundle);snapshot[op]=bundle.start;
   sources[op]='Copia del '+shortDay(bundle.start);
   if(tab==='regional')rebuild()
  };
  lastSchedule(op,today).then(bundle=>recover(bundle,true)).catch(()=>{});
  fetch('/data/regional-'+op+'.json').then(r=>r.json()).then(bundle=>recover(bundle)).catch(()=>{});
 }
 for(const pair of [['la_union','pesa'],['rail','alavabus']]){
  let count=0;
  try{
   const worker=new Worker('/region-worker.js',{type:'module'});
   const stop=()=>{worker.terminate();clearTimeout(timer);if(revision===epoch)for(const op of pair)if(sources[op]==='Consultando')sources[op]='Sin calendario';if(tab==='regional')rebuild()};
   const timer=setTimeout(stop,57000);
   worker.onerror=stop;
   worker.onmessage=({data:reply})=>{
    if(revision!==epoch)return stop();
    const op=reply.op;
    if(reply.data){data[op]={...unpack(reply.data),fresh:true};rememberSchedule(reply.data);sources[op]='Horario consultado a las '+hh(now());delete snapshot[op]}
    else if(!data[op])sources[op]='Sin calendario';
    if(tab==='regional'||isNight()&&op==='pesa')rebuild();
    if(++count===pair.length)stop()
   };
   worker.postMessage({ops:pair,start})
  }catch{for(const op of pair)sources[op]='Sin actualización'}
 }
}
async function loadNight(){
 if(net&&covered(net,dateStep(today,14)))return;
 try{
  net=await (await fetch('/data/network.json')).json();
  if(!covered(net,dateStep(today,14))){
   const w=new Worker('/refresh.js',{type:'module'});
   w.onmessage=e=>{if(e.data){net=e.data;if(isNight())rebuild()}w.terminate()};
   w.postMessage(today)
  }
 }catch{net=null}
 if(isNight())rebuild()
}
async function refresh(force=false){
 if(document.hidden||!isBoard()||(!force&&(reading||Date.now()-loaded<30000)))return;
 const mark=++changedAt;reading=true;loaded=Date.now();
 if(isNight()){
  await loadNight();
  await Promise.allSettled(['tuvisa/trip_updates','tuvisa/municipal/trip_updates','tuvisa/alerts'].map(async k=>{
    const f=await fetchFeed(k,true);nightCache[k]=f
  }))
 }else{
  const path=dep?'salidas':'llegadas';
  await Promise.allSettled(['pesa','alavabus','rail','station'].map(async op=>{
   const value=op==='station'?await fetchFeed('interurban/'+path):await operatorLive(op);
   if(mark!==changedAt)return;
   if(op==='station'){if(Array.isArray(value))board=value}
   else live[op]=value;
   stamp[op]=Date.now();
   if(tab==='regional')render()
  }));
 }
 if(mark!==changedAt)return;
 reading=false;if(isBoard())rebuild()
}
function rebuild(){
 if(!isBoard())return;
 if(isNight()){
  baseline=net?nightRows(net,day,liveIndex(net,nightCache)):[];
  const next=findNext('DG45G',dateStep(today,-1),'gipuzkoa',true,'');
  const extra=$('nightCoach');
  extra.hidden=!next;
  if(next)extra.innerHTML='<a href="/conexiones.html?modo=gipuzkoa&amp;buscar=DG45G&amp;fecha='+next.day+'">'+icon('bus',17)+'Nocturno DG45G · Arrasate y Eibar · Ver horarios</a>'
 }
 else baseline=ops.flatMap(op=>data[op]?regionRows(data[op],day,dep):[]);
 makeFilters();render()
}
function makeFilters(){
 const options=new Map();
 if(isNight()){
  for(const [k,v] of Object.entries(net?.lines||{}))if(k.startsWith('G'))options.set(k,v.name);
 }else{
  for(const r of baseline){
   if(r.op==='rail'||scope==='rail'||scope!=='all'&&!r.regions.includes(scope))continue;
   options.set(r.op+'|'+r.code,r.code+' · '+names(r))
  }
 }
 if(!options.has(route))route='';
 const html=(isNight()?[['all','Todas'],...[...options].map(([k])=>[k,k])]:Object.entries(filters)).map(([k,v])=>`<button data-filter="${esc(k)}" aria-pressed="${pressed(scope===k)}">${k==='rail'?icon('rail',16):''}${esc(v)}</button>`).join('');
 const lines=isNight()||scope==='rail'?'':`<select aria-label="Filtrar por línea de bus" id="routeFilter">${option('','Todas las líneas',!route)}${[...options].sort((a,b)=>a[1].localeCompare(b[1],'es',{numeric:true})).map(([k,v])=>option(k,v,k===route)).join('')}</select>`;
 if($('filters').dataset.mark!==html+lines){$('filters').innerHTML=html+lines;$('filters').dataset.mark=html+lines}
}
function includeNight(row,term){
 if(scope!=='all'&&row.code!==scope)return null;
 const matches=row.stops.slice(0,-1).filter(p=>p.pick!==1&&norm(p.name).includes(norm(term)));
 if(term&&!matches.length&&!norm(row.label+' '+row.code).includes(norm(term)))return null;
 const home=matches[0]||row.home;
 return {...row,home,time:home.b-(home.delay||0),delay:home.delay,focus:row.away}
}
function nameFor(r){return r.op==='night'?r.label:cityName(r.focus||r.away)}
function run(r,index){
 const color=r.cancelled?'cancelled':r.delay>0?'late':r.delay!=null?'active':'';
 const name=nameFor(r),via=r.op==='night'?r.home.name:r.focus!==r.away?(dep?'Hacia ':'Desde ')+cityName(r.away):r.op==='rail'?r.code.split(' ')[0]:r.request?'Reserva previa':r.op==='station'?'Panel municipal':r.label?.includes('AUTOPISTA')?'Autopista':'';
 const sub=[names(r),via].filter(Boolean).join(' · ');
 return `<button class="run" data-run="${index}" aria-pressed="${pressed(selected===r.uid)}"><time>${hh(r.time)}${r.time>=86400?'<small>'+shortDay(dateStep(r.day,1))+'</small>':''}</time>${tag(r)}<span class="dest">${esc(name)}<small>${esc(sub)}</small></span><span class="rightStatus ${color}">${esc(status(r))}${r.delay?'<small>Prev. '+hh(eta(r))+'</small>':r.notice?'<small>Aviso</small>':''}</span></button>`
}
function infoSources(){
 const stale=ops.filter(op=>!data[op]&&sources[op]!=='Consultando');
 $('sources').innerHTML=isNight()?`<p>Horarios de TUVISA vía ${link(regionLink,'Moveuskadi')}. Solo se aplican ajustes recientes del día en curso. Los servicios posteriores a medianoche llevan la fecha del día siguiente.</p>`:
  `<p>Los horarios de ${link(regionLink,'Moveuskadi')} y Renfe se comprueban al abrir. Los andenes proceden del ${link(operators.station,'panel municipal')}. Las previsiones, los avisos y los ajustes de ${link(railLink,'Renfe Data')} se consultan cada 30 s mientras ves el módulo.</p>`+
  ops.map(op=>`<p><b>${providers[op]}</b> · ${esc(sources[op]||'Cargando')}${op==='la_union'?'':live[op]?.changes?.stamp&&Math.abs(Date.now()/1000-live[op].changes.stamp)<=180?' · Última emisión '+hh(local(live[op].changes.stamp).time):' · Sin ajustes recientes'}</p>`).join('')+
  `<p>Estación de autobuses · ${Date.now()-stamp.station<90000?'Panel consultado a las '+hh(local(stamp.station/1000).time):'Sin panel reciente'}. Un andén es provisional. La ausencia de retraso publicado no garantiza puntualidad. Las horas intermedias son las del horario, salvo indicación expresa.</p>`;
 const message=isNight()?(!net||!covered(net,day)?'Comprobando el calendario de Gautxori…':''):stale.length?'Cobertura parcial. Falta el horario de '+stale.map(op=>providers[op]).join(', ')+'.':'';
 $('attention').hidden=!message;$('attention').textContent=message;
}
function render(){
 if(!isBoard())return;
 const term=$('term').value.trim(),night=isNight();
 const start=night?18*3600:auto&&day===today?Math.floor(now()/60)*60:asSec($('time').value);
 const rows=night?baseline:mergeStation(baseline.map(r=>({...r})),Date.now()-stamp.station<90000?board:null,day,dep);
 candidates=rows.map(r=>night?includeNight(r,term):route&&route!==r.op+'|'+r.code?null:selectRow(r,term,scope)).filter(Boolean).map(r=>night?r:updateRow(r,live[r.op])).sort((a,b)=>eta(a)-eta(b)||a.code.localeCompare(b.code));
 results=candidates.filter(r=>eta(r)>=start&&(!night||delta(r.day,eta(r))>=-60));
 if(!results.some(r=>r.uid===selected)&&(!mobile.matches||!$('sheet').open)){
  selected=(results.find(r=>!r.cancelled&&delta(day,planTime(r))>margin*60)||results[0])?.uid||'';expanded=false
 }
 shown=candidates.find(r=>r.uid===selected);
 $('boardTitle').textContent=night?'Noche del '+shortDay(day)+' al '+shortDay(dateStep(day,1)):dep?'Salidas desde Vitoria':'Llegadas a Vitoria';
 $('count').textContent=results.length+(results.length===1?' servicio':' servicios')+(night?' · Hasta las 08:00':(auto&&day===today?' · Desde ahora':' · Desde las '+hh(start)))+(Object.keys(snapshot).length&&!night?' · Copia de horario':'');
 const html=results.slice(0,limit).map(run).join('')||empty();
 const focused=document.activeElement?.dataset.run;
 if($('list').dataset.mark!==html){$('list').innerHTML=html;$('list').dataset.mark=html;if(focused!=null)$('list').querySelector('[data-run="'+focused+'"]')?.focus({preventScroll:true})}
 $('more').hidden=limit>=results.length;
 $('reset').hidden=night;
 infoSources();detail();report()
}
function findNext(term,from=day,territory=scope,out=dep,filter=route){
 if(!term&&!filter)return;
 const code=norm(term).replace(/^a ?(37\d\d)$/,'$1');
 const directCode=/^([a-z]{0,2}\d{1,5}[a-z]?)$/.test(code);
 // Look up potential service dates from the precompiled calendar masks.
 const pools=[];
 for(const board of Object.values(data)){
  const matches=new Set(),subset=[];
  for(const trip of board.trips){
   if(filter&&filter!==board.op+'|'+trip.code)continue;
   if(directCode&&norm(trip.code).split(' ').at(-1)!==code&&!(code==='3716'&&trip.code==='3717'))continue;
   if(term&&!matches.has(trip.code)){
    const remote=trip.st.map(([id])=>board.stops[id]).filter(s=>!s.city);
    if(!selectRow({...trip,op:board.op,remote,away:remote.at(-1),regions:[],dep:out},term))continue;
    matches.add(trip.code)
   }
   subset.push(trip)
  }
  if(subset.length)pools.push({...board,trips:subset})
 }
 for(let step=1;step<=14;step++){
  const d=dateStep(from,step);if(d>dateStep(today,14))break;
  const options=pools.flatMap(p=>regionRows(p,d,out)).filter(r=>selectRow(r,term,territory)).sort((a,b)=>a.time-b.time);
  if(options.length)return options[0]
 }
}
function empty(){
 if((!Object.keys(data).length&&Object.values(sources).includes('Consultando')&&!isNight())||(isNight()&&!net&&reading))return '<div class="empty">Consultando los calendarios oficiales…</div>';
 if(isNight()&&net&&!baseline.length){
   for(let j=1;j<=14;j++){
    const d=dateStep(day,j);
    if(delta(d,0)>13*86400)break;
    if(nightRows(net,d).length)return `<div class="empty">No hay Gautxori programado para esta noche.<button class="secondary" data-day="${d}">Próxima noche · ${formatDay(d)}</button></div>`
   }
 }
 const q=$('term').value.trim();
 if(!isNight()&&(route||q.length>=3)){
  const service=findNext(q);
  if(service)return `<div class="empty">Sin más servicios para esta fecha y hora.<button class="secondary" data-day="${service.day}">${dep?'Próxima salida':'Próxima llegada'} · ${formatDay(service.day)} · ${hh(service.time)}</button></div>`
 }
 const next=dateStep(day,1);
 return `<div class="empty">${isNight()?'No quedan servicios con esta búsqueda.':'No se han encontrado más viajes para estos filtros y esta hora.'}<div class="specialActions"><button class="secondary" data-clear>Quitar filtros</button>${delta(next,0)<=14*86400?'<button class="secondary" data-day="'+next+'">Ver el '+shortDay(next)+'</button>':''}</div></div>`
}

let next;
function timeline(r){
 const a=r.stops.indexOf(r.home),b=r.stops.indexOf(r.away),stops=r.stops.slice(Math.min(a,b),Math.max(a,b)+1);
 let hidden=0;
 const html=stops.map((p,i)=>{
  const last=i===stops.length-1,inner=!!i&&!last,highlight=p===r.focus&&inner;
  if(!expanded&&inner&&!highlight&&stops.length>5){
   if(hidden++)return '';
   const n=stops.length-2-Number(r.focus!==r.away);
   return `<li class="fold inner"><time></time><button data-expand>Ver ${n} paradas intermedias</button></li>`
  }
  const time=p===r.home&&isNight()?p.b:p===r.home?r.time:last?p.a:p.b;
  let label=p===r.home&&r.platform?'Andén '+r.platform:p===r.home&&r.delay?'Previsión '+hh(eta(r)):highlight?dep?'Tu destino':'Tu origen':'';
  if(Number.isFinite(time)&&(time>=86400||time<0))label+=(label?' · ':'')+shortDay(dateStep(r.day,time>=86400?1:-1));
  if(inner&&(dep?p.drop:p.pick)===1)label=dep?'Sin bajada':'Sin subida';
  if(isNight()&&p.delay!=null)label+=(label?' · ':'')+'Hora ajustada';
  return `<li class="${inner&&!highlight?'inner':''} ${highlight?'focusStop':''}"><time>${Number.isFinite(time)?hh(time):'—'}</time><div>${inner&&!highlight?esc(displayName(p)):'<strong>'+esc(displayName(p))+'</strong>'}${label?'<small>'+esc(label)+'</small>':''}</div></li>`
 }).join('');
 return '<ol class="steps">'+html+'</ol>'+(expanded&&stops.length>5?'<button class="text" data-expand>Resumir paradas</button>':'')
}
function detail(){
 const box=mobile.matches?$('phoneTicket'):$('ticket'),r=shown;
 if(!r){
  delete box.dataset.last;box.innerHTML='<div class="empty">Selecciona un servicio para ver paradas, avisos y opciones de enlace.</div>';return
 }
 const night=r.op==='night',out=r.dep,focus=r.focus||r.away;
 next=!night&&out?nextOption(candidates,r):null;
 if(next)next={...next,focus:next.remote.find(p=>norm(cityName(p))===norm(cityName(focus)))||next.away};
 const duration=out?focus.a-r.time:r.time-focus.b;
 const left=delta(r.day,planTime(r)),ok=left>(out?margin:-margin)*60;
 const day=r.time>=86400?dateStep(r.day,1):r.day;
 const chosenMargin=margin;
 const t=targetFor({day:r.day,time:planTime(r),dir:out?'salidas':'llegadas',margin:chosenMargin});
 const warning=r.cancelled?'El servicio figura como suspendido. Elige otra conexión.':!ok?'Ha pasado el margen elegido. Revisa la hora o elige otro servicio.':left<=(chosenMargin+7)*60?'Enlace ajustado. Comprueba el tiempo de acceso.':'';
 const title=names(r),tip=r.from?'Retraso estimado a partir de '+r.from+'. Comprueba la hora en la estación.':r.delay!=null?'Ajuste publicado para esta parada.':r.op==='station'?'El panel municipal solo indica el paso por Vitoria.':night?'Horario del Gautxori.':'Horario publicado. Sin ajuste confirmado para esta parada.';
 const note=(r.code==='DO02'?'<div class="warningBox">Compra anticipada en la DO02. Zarautz es una parada a demanda. '+link('https://lurraldebus.eus/info/puntos','Condiciones de Lurraldebus')+'</div>':'')+
   (r.op==='la_union'&&r.code==='3717'?'<div class="secondaryNote">Servicios universitarios · A3716 en la web de La Unión y 3717 en el horario de Moveuskadi.</div>':'')+
   (r.notice?`<div class="warningBox">${esc(r.notice)}</div>`:'')+
   (r.request?`<div class="warningBox">Transporte comarcal a demanda. Confirma la reserva con ${link(operators.alavabus,'Alavabus')}.</div>`:'');
 const html=`<div class="ticketHead"><div>${tag(r)}${esc(title)}</div><small>${formatDay(day)}</small></div>
 <div class="ticketBody">
  <div class="lineInfo"><b class="${r.cancelled?'negative':r.delay?'caution':'positive'}">${esc(status(r))}</b>${Number.isFinite(duration)&&duration>=0?'<span class="mini">'+Math.round(duration/60)+' min'+(r.focus!==r.away?' · tramo elegido':'')+'</span>':''}</div>
  ${r.op!=='station'&&!night&&!r.cancelled?'<button class="mapRoute" data-map-trip>'+icon('radar',18)+'Ver en el mapa</button>':''}
  ${r.op!=='station'&&!night&&!r.request&&!r.cancelled?'<button class="secondary" data-complete>'+icon('directions',18)+'Planificar puerta a puerta</button>':''}
  ${timeline(r)}${note}
  <p class="secondaryNote">${esc(tip)}${r.stamp?' Lectura de las '+hh(local(r.stamp).time)+'.':''}</p>
  ${warning?'<p class="warningBox">'+warning+'</p>':''}
  ${!r.cancelled?'<div class="ticketActions"><label class="field"><small>Margen</small><select id="margin" aria-label="Margen en minutos">'+[3,5,10,15,20,30,45].map(m=>option(m,m+' min',m===chosenMargin)).join('')+'</select></label><button class="primary" data-plan '+(ok?'':'disabled')+'>'+icon('directions',17)+(out?'Cómo llegar':'Continuar viaje')+'</button></div>':''}
  ${!r.cancelled&&ok?'<p class="helpNote">'+(out?'Llega antes de las ':'Sal desde aquí a las ')+styled(hh(t.time),'var(--ink)')+(t.day!==today?' del '+shortDay(t.day):'')+'.'+(out&&r.delay>0?' Se conserva la hora de salida publicada.':'')+'</p>':''}
  ${!r.cancelled&&left>0?'<button class="secondary" data-watch aria-pressed="'+pressed(watch===r.uid)+'">'+icon('bell',17)+(watch===r.uid?'Quitar aviso':'Avisarme en esta pantalla')+'</button>':''}
  ${next?'<button class="alt" data-next>Otra salida a '+esc(cityName(focus))+' · '+hh(next.time)+' · '+esc(next.code)+'</button>':''}
  <p class="helpNote">${link(operators[r.op],r.op==='rail'?'Consultar vías en Adif':night?'Paradas a demanda · Morea':'Consultar '+(r.op==='station'?'el panel municipal':providers[r.op]))}</p>
 </div>`;
 box.style.setProperty('--accent',colors[r.op]);
 if(box.dataset.last!==html){box.innerHTML=html;box.dataset.last=html}
}
function select(r){
 if(!r)return;
 selected=r.uid;expanded=false;
 const idx=results.indexOf(r);if(idx>=limit)limit=idx+1;
 render();
 if(mobile.matches){if(!$('sheet').open)$('sheet').showModal();$('sheet').scrollTop=0}
 else if(!$('ticket').getBoundingClientRect().height||$('ticket').getBoundingClientRect().top>innerHeight*.65)$('ticket').scrollIntoView({block:'start'})
}
function reset(){
 limit=18;selected='';expanded=false;
 if($('sheet').open)$('sheet').close()
}
function filtersClear(){scope='all';route='';$('term').value='';reset()}
function setDate(d){
 day=d;auto=d===today;$('date').value=d;$('time').value=auto?hh(now()):'00:00';reset();rebuild()
}
function setDir(out){
 dep=out;board=[];delete stamp.station;margin=dep?15:5;
 for(const el of $('direction').children)el.setAttribute('aria-pressed',el.dataset.dir===(dep?'salidas':'llegadas'));
 $('term').placeholder=dep?'Destino, parada o línea':'Origen, parada o línea';
 reset();rebuild();refresh(true)
}
function changeTab(k){
 if(!Object.hasOwn(titles,k))return;
 tab=k;changedAt++;reading=false;
 $('routeLink').hidden=$('networkButton').hidden=k!=='regional';
 $('heading').textContent=titles[k];
 for(const el of $('sections').children)el.setAttribute('aria-pressed',el.dataset.tab===k);
 $('boardView').hidden=!isBoard();$('special').hidden=isBoard();
 if(!isBoard()){specialView();return}
 const night=isNight();if(night||scope.startsWith('G'))scope='all';
 if(night)dep=true;
 route='';$('term').value='';
 for(const id of ['timeField','direction','now'])$(id).hidden=night;
 $('nightGuide').hidden=!night;$('nightCoach').hidden=!night;
 if(night)$('nightGuide').innerHTML='Las mujeres y menores de 18 años pueden solicitar paradas Morea en la app. En G2 y G3 hay bajadas a demanda habilitadas para todas las personas. Avísalo al conductor con una parada de antelación. '+link(operators.night,'Consultar las condiciones y el mapa');
 $('dayLabel').textContent=night?'Noche de':'Fecha';
 day=night&&now()<8*3600?dateStep(today,-1):today;
 $('date').innerHTML=dayMenu(day,night);
 auto=true;$('time').value=hh(now());
 setDir(dep);
 if(night){margin=3;$('term').placeholder='Parada de subida o línea'}
}


let village='',zone=0,buxDay=today,buxOut=true,festive=holiday(today),choice=-1;
const upcoming=games.filter(g=>delta(g.day,g.time)>0);
let match=upcoming[0]||{day:today,time:72000,team:'buesa'},startAt=0,rideAt=0;
function specialView(){
 if(tab==='bux')buxView();
 if(tab==='game')gameView()
}
function zoneContent(){
 const area=zones[zone];
 $('zoneDetail').innerHTML=`<h3>${area[0]} · ${area[2]}</h3><p>${esc(area[5])}</p><h3>Enlace con TUVISA</h3><p>${esc(area[1])}</p><p>También puedes elegir el centro de salud de ${esc(area[4])}.</p>
 ${zone===4?'<p>Consulta las restricciones de día para Lermanda y Ariñez.</p>':''}<p>Las zonas siguen el folleto municipal. Confirma la parada al reservar.</p>`;
}
function buxView(){
 const times=bux(buxDay,buxOut,festive);
 if(!times.some(t=>t.canBook&&t.time===choice))choice=times.find(t=>t.canBook)?.time??-1;
 const pick=times.find(t=>t.time===choice);
 $('special').innerHTML=`<section class="specialGrid">
 <div class="infoBlock">
  <h2>Tu concejo y la ciudad</h2><p>Busca un pueblo o elige una zona para encontrar tu parada de correspondencia.</p>
  <div class="specialHead"><label class="find">${icon('search')}<input type="search" id="village" aria-label="Buscar concejo" placeholder="Concejo o parada" value="${esc(village)}"></label></div>
  <div class="zoneList">${zones.map(([name],i)=>`<button data-zone="${i}" aria-pressed="${zone===i}">${name}</button>`).join('')}</div>
  <div id="zoneDetail"></div>
 </div>
 <div class="infoBlock">
 <h2>Reserva a demanda</h2>
 <div class="switch"><button data-bux="out" aria-pressed="${buxOut}">Al concejo</button><button data-bux="in" aria-pressed="${!buxOut}">A Vitoria</button></div>
 <div class="specialHead"><label class="field"><small>Fecha</small><select id="buxDate">${dayMenu(buxDay)}</select></label><label class="festive"><input id="festive" type="checkbox" ${festive?'checked':''} ${holiday(buxDay)?'disabled':''}>Domingo o festivo</label></div>
 <div class="timeButtons">${times.map(t=>`<button data-buxtime="${t.time}" aria-pressed="${choice===t.time}" ${t.canBook?'':'disabled'}>${hh(t.time)}<small>${t.canBook?'Hasta '+hh(t.deadline):'Plazo cerrado'}</small></button>`).join('')}</div>
 ${pick?`<p>Salida a las ${styled(hh(pick.time),'var(--ink)')}. Reserva como máximo a las ${styled(hh(pick.deadline),'var(--mint)')} de ese día. Para viajar a primera hora, llama el día anterior o usa la web.</p>`:'<p class="warningBox">Ha terminado el plazo de reserva para hoy. Selecciona otra fecha.</p>'}
 <div class="specialActions"><a class="primary" href="tel:900102723">Llamar al 900 10 27 23</a>${link('https://buxvitoria-gasteiz.com/','Web de reservas')}</div>
 <p>Horario telefónico de 08:00 a 20:00. Hace falta bono BUX y reservar con 2 h de antelación. Comunica si viajas en silla de ruedas o con bici. La selección de hora no realiza la reserva.</p>
 ${pick&&buxOut?'<div class="specialActions"><button class="secondary" data-buxplan>Cómo llegar al punto TUVISA</button></div>':''}
 <p>${link(buxUrl,'Horarios y condiciones del Ayuntamiento')}</p>
 </div></section>`;
 zoneContent();if(village)zoneSearch()
}
function zoneSearch(){
 village=$('village').value;
 const q=norm(village),idx=zones.findIndex(p=>norm(p.join(' ')).includes(q));
 const plan=document.querySelector('[data-buxplan]');if(plan)plan.disabled=idx===-1;
 if(idx===-1){$('zoneDetail').textContent='No hay coincidencias. Selecciona la zona en la lista.';return}
 if(q)zone=idx;
 for(const el of document.querySelectorAll('[data-zone]'))el.setAttribute('aria-pressed',+el.dataset.zone===zone);
 zoneContent()
}
function gameView(){
 const club=teams[match.team],when=specials(match.team,match.time),sameDay=games.filter(g=>g.day===match.day).length>1;
 if(!when[rideAt]||delta(match.day,when[rideAt])<=300)rideAt=Math.max(0,when.findIndex(t=>delta(match.day,t)>300));
 $('special').innerHTML=`<section class="specialGrid">
 <div class="infoBlock">
 <h2>Próximos partidos en casa</h2>
 ${upcoming.map((g,i)=>`<button class="gameEvent" data-match="${i}" aria-pressed="${g===match}">${esc(g.name)}<small>${formatDay(g.day,true)} · ${hh(g.time)} · ${teams[g.team].venue}</small></button>`).join('')||'<p>Sin próximos partidos confirmados en la agenda. Introduce el horario del encuentro.</p>'}
 <h3>Calcular otro partido</h3>
 <div class="gameNav">
 <label class="field"><small>Equipo</small><select id="team">${Object.entries(teams).map(([k,t])=>option(k,t.name,k===match.team)).join('')}</select></label>
 <label class="field"><small>Fecha</small><select id="gdate">${dayMenu(match.day)}</select></label>
 <label class="field"><small>Inicio</small><input type="time" id="gtime" value="${hh(match.time)}"></label>
 </div>
 <p>${match.url?link(match.url,'Consultar el partido'):'Hora introducida manualmente. Confirma el encuentro con el club.'}</p>
 <div class="specialActions"><button class="secondary" data-venue>Planificar hasta el recinto</button></div>
 </div>
 <div class="infoBlock">
 <h2>Especial a ${club.venue}</h2>
 <p>${formatDay(match.day,true)} · Inicio a las ${hh(match.time)}</p>
 <h3>Elige la parada de salida</h3>
 <div class="zoneList">${club.starts.map(([p],i)=>`<button data-start="${i}" aria-pressed="${i===startAt}">${p}</button>`).join('')}</div>
 <p>${club.note}</p>
 <h3>Salidas habituales</h3>
 <div class="timeButtons">${when.map((t,i)=>`<button data-specialtime="${i}" aria-pressed="${rideAt===i}" ${delta(match.day,t)<=300?'disabled':''}>${hh(t)}<small>${t<0?'Día anterior':club.offsets[i]+' min antes'}</small></button>`).join('')}</div>
 <p class="warningBox">${sameDay?'Hay dos encuentros el mismo día. ':''}Estas horas se calculan con la pauta habitual. Confirma el servicio específico con TUVISA.</p>
 <div class="specialActions"><button class="primary" data-specialplan ${delta(match.day,when[rideAt])<=300?'disabled':''}>${icon('directions',17)}Llegar a la parada</button></div>
 <h3>Vuelta tras el partido</h3><p>${club.back}</p><p>${link(club.url,'Consultar el servicio especial')}</p>
 </div></section>`
}
const banner=document.createElement('div');
banner.id='tracking';banner.className='wrap';banner.hidden=true;banner.setAttribute('role','status');
document.querySelector('.intro').after(banner);
function report(){
 if(!watched||!watch){banner.hidden=true;return}
 let updated=candidates.find(r=>r.uid===watch);
 if(!updated&&watched.day===day&&watched.dep===dep){
  const found=baseline.find(r=>r.uid===watch);
  if(found&&watched.op!=='night'){
   const [base]=mergeStation([{...found}],Date.now()-stamp.station<90000?board:null,day,dep);
   updated=updateRow({...base,focus:watched.focus},live[base.op])
  }
 }
 if(updated)watched={...updated,focus:watched.focus,margin:watched.margin};
 const r=watched,d=delta(r.day,planTime(r)),m=watched.margin;
 let label=r.cancelled?'Servicio suspendido':d<0?'Hora de paso superada':d<=m*60?'Estás dentro del margen de '+m+' min':d<=(m+5)*60?'Quedan '+Math.ceil(d/60)+' min. Comprueba el acceso.':'Faltan '+Math.ceil(d/60)+' min';
 if(!updated)label='No hay datos para esta fecha o sentido. Vuelve a seleccionar tu viaje.';
 const text=`<div>${icon('bell',18)}<strong>${esc(r.code)} · ${esc(nameFor(r))} · ${hh(r.time)}</strong> ${updated?esc(status(r)):''}</div><div>${esc(label)} <button class="text" data-stopwatch>Quitar aviso</button></div>`;
 banner.hidden=false;
 if(banner.innerHTML!==text)banner.innerHTML=text;
}
function simple(point,day,time,label,margin=5,event=false){
 const d=dateStep(day,Math.floor(time/86400));
 openPlan({point:{id:point},day:d,time:(time+86400)%86400,label,margin,event,dir:'salidas'})
}
$('term').oninput=()=>{reset();render()};
$('date').onchange=e=>setDate(e.target.value);
$('time').onchange=()=>{auto=false;reset();render()};
$('now').onclick=()=>setDate(today);
$('reset').onclick=()=>{auto=false;$('time').value='00:00';reset();render()};
$('more').onclick=()=>{limit+=30;render()};
$('close').onclick=()=>$('sheet').close();
$('sheet').addEventListener('close',()=>{if(mobile.matches)render()});
mobile.addEventListener('change',()=>{if(!mobile.matches)$('sheet').close();if(isBoard())render()});
document.addEventListener('input',e=>{if(e.target.id==='village')zoneSearch()});
document.addEventListener('change',e=>{
 const {id,value,checked}=e.target;
 if(id==='routeFilter'){route=value;reset();render()}
 if(id==='margin'){margin=+value;if(watch&&watch===shown?.uid){watched.margin=margin;report()}detail()}
 if(id==='buxDate'){buxDay=value;festive=holiday(buxDay);choice=-1;buxView()}
 if(id==='festive'){festive=checked;choice=-1;buxView()}
 if(['team','gtime','gdate'].includes(id)){
  match={day:$('gdate').value,time:asSec($('gtime').value||'20:00'),team:$('team').value};rideAt=startAt=0;gameView()
 }
});
document.addEventListener('click',e=>{
 const btn=e.target.closest('button');
 if(!btn||btn.disabled)return;
 const d=btn.dataset;
 if(d.tab){
  watch='';watched=null;banner.hidden=true;scope='all';
  history.replaceState(null,'','/conexiones.html'+(d.tab==='regional'?'':'?seccion='+d.tab));changeTab(d.tab)
 }
 if(d.dir)setDir(d.dir==='salidas');
 if(d.filter){scope=d.filter;route='';reset();makeFilters();render()}
 if(d.run!=null)select(results[+d.run]);
 if(d.day)setDate(d.day);
 if('clear'in d){filtersClear();makeFilters();render()}
 if('expand'in d){expanded=!expanded;detail()}
 if('next'in d&&next){
  const r=results.find(r=>r.uid===next.uid);if(r){limit=Math.max(limit,results.indexOf(r)+1);select(r)}
 }
 if('watch'in d||'stopwatch'in d){
   watch='stopwatch'in d||watch===shown.uid?'':shown.uid;watched=watch?{...shown,margin}:null;report();detail()
 }
 if('mapTrip'in d&&shown)openNetwork(shown);
 if('complete'in d&&shown){
  const s=shown.focus||shown.away,p={c:town(s.x,s.z),x:s.x,z:s.z,key:shown.op+'/'+s.id,name:shortStop(s),sub:providers[shown.op]};
  transferToDoor(shown.dep?null:p,shown.dep?p:null,{day:shown.day,at:hh(Math.max(0,shown.time-5400)),when:shown.day===today?'now':'depart',preferred:{op:shown.op,id:shown.id,date:shown.serviceDay,label:shown.code+' · '+hh(shown.time)}})
 }
 if('plan'in d&&shown&&!shown.cancelled){
  if(delta(shown.day,planTime(shown))<=(shown.dep?margin:-margin)*60){detail();return}
  if(isNight())simple('s-'+shown.home.id,shown.day,planTime(shown),'Gautxori '+shown.code,margin);
  else openPlan(fromRow(shown,margin,next))
 }
 if(d.zone!=null){zone=+d.zone;village='';buxView()}
 if(d.bux){buxOut=d.bux==='out';choice=-1;buxView()}
 if(d.buxtime){choice=+d.buxtime;buxView()}
 if('buxplan'in d&&choice>=0&&delta(buxDay,choice)<7200){choice=-1;buxView();return}
 if('buxplan'in d&&choice>=0)simple('s-'+zones[zone][3],buxDay,choice,'BUX · '+zones[zone][0]);
 if(d.match!=null){match=upcoming[+d.match];startAt=rideAt=0;gameView()}
 if(d.start!=null){startAt=+d.start;gameView()}
 if(d.specialtime!=null){rideAt=+d.specialtime;gameView()}
 if('specialplan'in d)simple('s-'+teams[match.team].starts[startAt][1],match.day,specials(match.team,match.time)[rideAt],'Especial · '+teams[match.team].name);
 if('venue'in d)simple(match.team,match.day,match.time,teams[match.team].venue,20,true)
});
let lastMinute='';
function tick(){
 if(document.hidden)return;
 const t=local(),time=hh(t.time);
 $('clock').textContent=time;$('today').textContent=formatDay(t.day,true);
 if(t.day!==today){today=t.day;renew();buxDay=today;festive=holiday(today);changeTab(tab)}
 if(time!==lastMinute){
  if(auto&&day===today)$('time').value=time;
  if(lastMinute&&isBoard())rebuild();
  if(lastMinute&&tab==='bux'&&!$('special').contains(document.activeElement))buxView();
  lastMinute=time
 }
 refresh()
}
let tracking,openJob=0;
$('leaveNet').onclick=()=>$('regionalMap').close();
async function openNetwork(row){
 const job=++openJob,dialog=$('regionalMap'),spinner=dialog.querySelector('.loadingMap');
 if($('sheet').open)$('sheet').close();
 if(!dialog.open)dialog.showModal();
 spinner.hidden=false;
 try{
  tracking??=Promise.all([import('./map25.js'),fetch('/data/atlas25.json').then(r=>{
    if(!r.ok)throw Error('Mapa sin datos');
    return r.json()
  })]).then(([m,atlas])=>m.networkMap({atlas,get:()=>({data,live,sources})}));
  const map=await tracking;
  if(job!==openJob||!dialog.open)return;
  spinner.hidden=true;
  await map.open(row)
 }catch(e){
  if(job!==openJob)return;
  spinner.hidden=true;
  tracking=null;
  $('regionalMap').close();
  $('attention').hidden=false;
  $('attention').textContent='No se ha podido cargar el mapa. Vuelve a abrirlo para reintentar.';
  console.error(e)
 }
}
$('networkButton').onclick=()=>openNetwork();
if(query.get('mapa')==='1')openNetwork();
renew();
changeTab(Object.hasOwn(titles,query.get('seccion'))?query.get('seccion'):'regional');
if(tab==='regional'){
 const d=query.get('fecha');
 if(query.get('buscar'))$('term').value=query.get('buscar').slice(0,100);
 if(d&&[...$('date').options].some(o=>o.value===d)){setDate(d);auto=false;$('time').value='00:00'}
 render()
}
window.addEventListener('online',()=>{renew();refresh(true)});
tick();setInterval(tick,2000);document.addEventListener('visibilitychange',tick);
