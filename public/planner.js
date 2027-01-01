import {readPosition,imprecise,mapImprecise} from './map-position.js';
import {localSuggestions,transferToDoor} from './address26.js';
import {assess,targetFor,monitor,shortDay} from './enlace.js';
import {planTime,eta} from './link-live.js';
import {restrict,disruptions,weatherAt} from './context.js';
import {icon,lineLabel,colors} from './icons.js';
import {local,applyUpdates} from './realtime.js';
import {schedule,dateStep,covered,clamp} from './network.js';
import {landmarks,esc,pointLite} from './directory.js';
import {createNoraLookup} from './nora.js';
const $=id=>document.getElementById(id);
const distance=x=>x<1000?Math.round(x)+' m':(x/1000).toFixed(1).replace('.',',')+' km';
const minutes=x=>Math.ceil(x/60)+' min';
const names={walk:'A pie',bike:'Bici propia',share:'MugiBIKE',tram:'Tranvía',bus:'Autobús',bei:'BEI',transfer:'Con transbordo'};
const kindIcon=k=>k==='walk'?'walk':['bike','share'].includes(k)?'bike':k==='tram'?'tram':'bus';
const badge=k=>'<b class="chip" style="--c:'+colors[k]+'">'+esc(lineLabel(k))+'</b>';
const routeType=opt=>opt.legs.filter(l=>l.kind==='ride').map(l=>badge(l.k)).join(icon('right',13))||'<b>'+names[opt.kind]+'</b>';
const compact=()=>innerWidth<=760||innerHeight<=510;
const box=$('journey'),inputs={a:$('jA'),b:$('jB')};
export function planner({get,cam,mob,dirty,hm,enter,leave,tell,offset,refreshClips}){
 let eventTime=null,open=false,mark=null,active='a',ends={},id=0,worker,options=[],selected=-1,filter='all',context={},job=false,ticket=null;
 let link=null,linkNote='',outside=[],noraState={query:'',loading:false,results:[],error:false};
 const noraLookup=createNoraLookup(next=>{
  noraState=next;
  if(open&&!$('suggest').hidden&&inputs[active]?.value.trim()===next.query)renderHints(active,true)
 });
 const watcher=monitor((r,status)=>{
  linkNote=[r.platform?'Andén '+r.platform:'',r.delay!=null?'Previsión '+hm(eta(r)):'',status.startsWith('Andén')?'':status,r.notice].filter(Boolean).join(' · ');
 });
 const savedKey='gasteiz3d.saved-routes';
 function saved(){
  try{return JSON.parse(localStorage.getItem(savedKey)||'[]').filter(s=>[s.a,s.b].every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&typeof p.name==='string')).slice(0,8)}catch{return []}
 }
 const same=s=>['a','b'].every(k=>s[k].x===ends[k].x&&s[k].z===ends[k].z);
 function save(){
  const list=saved(),index=list.findIndex(same);
  if(index>=0)list.splice(index,1);
  else list.unshift({a:pointLite(ends.a),b:pointLite(ends.b)});
  try{localStorage.setItem(savedKey,JSON.stringify(list.slice(0,8)));tell(index>=0?'Ruta eliminada de favoritos.':'Ruta guardada en este navegador.');render()}
  catch{tell('Este navegador no permite guardar favoritos.')}
 }
 const current=()=>local().time;
 function dayOptions(){
  const {net,day}=get();
  $('onDay').innerHTML=Array.from({length:15},(_,j)=>dateStep(day,j)).filter(d=>covered(net,d)||d===day).map((d,j)=>'<option value="'+d+'">'+(!j&&d===local().day?'Hoy':j===1&&day===local().day?'Mañana':d.slice(6)+'/'+d.slice(4,6))+'</option>').join('');
 }
 function when(){
  const custom=$('when').value!=='now';
  $('jClock').hidden=custom;
  $('atTime').hidden=$('jDate').hidden=!custom;
  $('when').options[0].textContent='Salir ahora';
  if(!custom)$('jClock').textContent='Hora local · '+hm(current());
 }
 function fold(value){
   box.hidden=value;$('returnPlan').hidden=!value||!!mark;
   $('returnText').textContent=selected>=0?names[options[selected].kind]+' · '+minutes(options[selected].duration):'Volver al plan';
   refreshClips();dirty();
   if(selected>=0)fit(options[selected].legs);
   else if(compact()&&innerHeight>510)cam.move({oy:value?-16:-innerHeight*.28})
 }
 function update(){
  for(const key of ['a','b'])inputs[key].value=ends[key]?.name||'';
  when();
  $('boarding').hidden=!ticket;
  if(ticket)$('boarding').textContent=ticket;
  $('calculate').disabled=job;
  $('calculate').firstChild.textContent=job?'Calculando…':options.length?'Actualizar rutas':'Buscar rutas';
  refreshClips()
 }
 function loading(clear=true){
   ++id;job=false;
   if(clear){selected=-1;options=[];mob.itinerary=null;document.body.classList.remove('hasTrip');$('jResults').innerHTML='';dirty()}
   $('jForm').hidden=false;box.classList.remove('hasResults');$('jResults').hidden=false;$('planScroll').scrollTop=0;
   $('suggest').hidden=true;$('settings').hidden=false;update();
 }
 function start(a,b,connection){
  if(!open)enter();
  open=true;document.body.classList.add('planning');mark=null;$('cancelMark').hidden=true;
  const g=get();
  ends={a,b};link=connection||null;linkNote='';watcher.reset(link);watcher.tick();
  filter='all';ticket=null;eventTime=connection?.event?connection.time:null;
  $('when').value='now';$('atTime').value=hm(current());dayOptions();
  $('when').options[0].textContent='Salir ahora';
  if(connection){
    const isDep=connection.dir==='salidas';
    connection.day??=local().day;connection.margin??=connection.event?20:isDep?15:5;
    const target=targetFor(connection);
    $('when').value=isDep?'arrive':'depart';$('atTime').value=hm(target.time);$('onDay').value=target.day;
    ticket=(connection.label?connection.label+' · ':'')+(connection.event?'Evento':isDep?'Salida':'Llegada')+' el '+shortDay(connection.day)+' a las '+hm(connection.time)+' · '+connection.margin+' min de margen';
    if(!$('onDay').value)ticket+=' · Fecha fuera del calendario urbano';
  }
  loading();fold(false);
  if(!ends.a||!ends.b){active=!ends.a?'a':'b';hints(active,false);if(compact()&&innerHeight>510)cam.move({oy:-innerHeight*.28})}
  else calculate();
 }
 function finish(){
   if(!open)return;
   noraLookup.cancel();noraState={query:'',loading:false,results:[],error:false};
   open=false;mark=null;id++;job=false;watcher.reset(null);mob.itinerary=null;
   box.hidden=$('returnPlan').hidden=$('cancelMark').hidden=true;
   document.body.classList.remove('planning','hasTrip','marking');leave()
 }
 function renderHints(key,editing){
  const val=editing?inputs[key].value.trim():'',dir=get().dir;
  let html='<div class="jPicks">'+(key==='a'?'<button type="button" data-here="1">'+icon('locate',16)+'Mi ubicación</button>':'')+'<button type="button" data-mark="'+key+'">'+icon('pin',16)+'Elegir en el mapa</button></div>';
  if(!val&&!ends.a&&!ends.b&&saved().length)html+='<h3>Mis rutas · En este navegador</h3>'+saved().map((p,i)=>'<button type="button" data-saved="'+i+'" class="item locationRow">'+icon('star',18)+'<span>'+esc(p.a.name)+' <em>→</em> '+esc(p.b.name)+'</span>'+icon('right',14)+'</button>').join('');
  if(!val)html+='<h3>Elige '+(key==='a'?'el origen':'el destino')+'</h3>';
  const list=dir.search(val,14).filter(p=>p.id!==ends[key==='a'?'b':'a']?.id);
  html+=list.map(p=>dir.row(p,'data-pick')).join('');
  outside=localSuggestions(val);
  const noraList=editing&&noraState.query===val?noraState.results:[];
  const noraLoading=editing&&noraState.query===val&&noraState.loading;
  if(noraLoading)html+='<p role="status" class="noraStatus">Buscando en el callejero oficial NORA…</p>';
  else if(noraList.length)html+='<h3 class="noraHead">Callejero oficial (NORA)</h3>'+noraList.map((p,i)=>dir.row({...p,id:String(i)},'data-nora')).join('');
  if(!list.length&&!outside.length&&!noraList.length&&!noraLoading){
   html+='<p role="status">'+(editing&&noraState.query===val&&noraState.error?'No se pudo consultar NORA ahora. ':'')+'Escribe una calle y portal (p. ej. Eduardo Dato 10) o marca el punto en el mapa.</p>'
  }
  if(outside.length)html+='<h3>Entre ciudades</h3>'+outside.map((p,i)=>dir.row({...p,id:String(i),ico:'pin'},'data-outside')).join('');
  if(!val||!list.length)html+='<div class="doorLink"><button type="button" data-territory="open">'+icon('swap',17)+'Entre ciudades</button><div>'+['Bilbao','Donostia'].map(n=>'<button type="button" data-quickcity="'+n+'">'+n+'</button>').join('')+'</div></div>';
  $('suggest').innerHTML=html;$('suggest').hidden=false;
  $('settings').hidden=editing||!ends.a||!ends.b;
  $('jResults').hidden=true;
  if(ticket&&!ends[key])$('suggest').insertAdjacentHTML('afterbegin','<div class="ticket">'+esc(ticket)+'</div>')
 }
 function hints(key,editing=true){
  active=key;$('planScroll').scrollTop=0;
  const val=editing?inputs[key].value.trim():'',dir=get().dir;
  const list=dir.search(val,14).filter(p=>p.id!==ends[key==='a'?'b':'a']?.id);
  if(editing&&val)noraState=noraLookup.query(val,'vg',list.length);
  else{noraLookup.cancel();noraState={query:'',loading:false,results:[],error:false}}
  renderHints(key,editing)
 }
 function put(k,p){
   noraLookup.cancel();noraState={query:'',loading:false,results:[],error:false};
   if(ticket&&k===($('when').value==='arrive'?'b':'a')){
     ticket=null;$('when').value='now';
   }
   ends[k]=p;loading();$('jResults').hidden=false;
   if(ends.a&&ends.b)calculate();
   else hints(k==='a'?'b':'a',false);
 }
 function selectMap(k){
  mark=k;mob.itinerary=null;document.body.classList.add('marking');fold(true);
  $('cancelMark').hidden=false;$('markText').textContent='Toca el '+(k==='a'?'origen':'destino')+' en el mapa';
  refreshClips()
 }
 function cancel(){mark=null;mob.itinerary=options[selected]||null;document.body.classList.remove('marking');$('cancelMark').hidden=true;fold(false)}
 function mapClick(x,y,item){
   if(!open)return false;
   if(!mark){if(!box.hidden&&compact())fold(true);return true}
   const g=get(),dir=g.dir;
   let p=item?.spot?dir.get(item.spot):item?.place?dir.get('m-'+item.place):item?.sid?dir.get('s-'+item.sid):null;
   if(p?.id==='air'){tell('Usa la conexión de Foronda desde la estación de autobuses.');return true}
   if(!p){
    const pt=cam.groundAt(x,y);
    p={x:Math.round(pt.x),z:Math.round(pt.z),name:'Punto '+(mark==='a'?'de origen':'de destino'),ico:'pin'};
    if(Math.abs(p.x)>7240||Math.abs(p.z)>5000){tell('Elige un punto dentro de Vitoria-Gasteiz.');return true}
   }
   const k=mark;cancel();put(k,p);return true
 }
 async function locate(){
   const last=id;tell('Buscando tu posición…');
   try{
    const p=await readPosition(navigator.geolocation);
    if(!open||id!==last)return;
    if(mapImprecise(p)||p.accuracy>2500){tell('La ubicación es poco precisa para fijar el origen. Elígelo en el mapa.');return}
    if(!mob.setLocation({latitude:p.lat,longitude:p.lng,accuracy:p.accuracy})){tell('Tu ubicación queda fuera de Vitoria-Gasteiz. Usa «Entre ciudades» o marca el punto en el mapa.');return}
    if(imprecise(p))tell('Origen fijado con ubicación aproximada.');
    put('a',{...mob.here,name:'Mi ubicación',ico:'locate'})
   }catch(e){if(open&&id===last)tell(e.message||'No se pudo obtener tu ubicación.')}
 }
 function message(msg){
  $('jResults').hidden=false;$('jResults').innerHTML='<p class="planMessage">'+esc(msg)+'</p>';job=false;update()
 }
 async function calculate(){
   if(!ends.a||!ends.b){hints(!ends.a?'a':'b',false);return}
   loading();$('jResults').hidden=false;
   const g=get(),real=local(),kind=$('when').value,isNow=kind==='now',day=isNow?g.day:$('onDay').value;
   if(!day)return message('Fecha fuera del calendario urbano disponible.');
   if(!isNow&&!$('atTime').value)return message('Selecciona una hora de viaje.');
   const live=g.mode==='live'&&day===real.day;
   const time=isNow?Math.floor(current()):$('atTime').value.split(':').reduce((n,x)=>n*60+Number(x),0)*60;
   const floor=day===real.day?Math.floor(real.time):0,arrive=kind==='arrive';
   if(!isNow&&time<floor-15)return message(ticket?'El margen para este enlace ya ha pasado. Prueba otra salida.':'Esa hora ya ha pasado. Elige otra hora o cambia de día.');
   const bikes=[...mob.items.values()].filter(p=>p.kind==='bike').map(p=>{
     const c=mob.current(p);
     return {...pointLite(p),available:c?.rent?c.bikes:0,free:c?.back?c.docks:0,stamp:c?.stamp}
   });
   const trips=isNow||live?g.trips:restrict(applyUpdates(schedule(g.net,day),null),day);
   const usable=trips.filter(t=>t.at[0]<time+(arrive?0:10800)&&t.at.at(-1)>time-(arrive?10800:0));
   if(!arrive&&time>75600&&covered(g.net,dateStep(day,1))){
    for(const t of schedule(g.net,dateStep(day,1))){
     if(!t.shift&&t.base+86400<time+10800)usable.push({...t,at:t.times.map(x=>x+86400)});
    }
   }
   context={live,arrive,day,time,real:real.time,stock:bikes.some(p=>p.stamp),now:isNow,created:Date.now(),source:live&&Math.abs(time-real.time)<7200?'Horario y ajustes disponibles':'Horario teórico'};
   const serial=++id;
   if(!worker){
    worker=new Worker('/plan-worker.js',{type:'module'});
    worker.onmessage=({data})=>{
     if(data.id!==id||!open)return;
     job=false;update();
     if(data.error){message(data.error);return}
     options=data.options;selected=-1;
     if(!options.length){message('No hay rutas que cumplan esas condiciones. Revisa la hora, los puntos o las opciones.');return}
     if(!available().length)filter='all';
     present(available()[0]);render();
    };
    worker.onerror=()=>{worker?.terminate();worker=null;message('No se pudo cargar la red viaria. Vuelve a intentarlo.')}
   }
   job=true;update();$('jResults').innerHTML='<div class="calculating">Comparando trayectos…</div>';
   const snapshot=await g.advisor.snapshot(day,live&&Math.abs(time-real.time)<900);
   if(serial!==id||!open)return;
   snapshot.reserved=ticket&&eventTime!=null&&arrive?Math.max(0,eventTime-time):0;
   context.snapshot=snapshot;
   worker.postMessage({context:snapshot,id:serial,version:g.net.day,stops:g.net.stops,trips:usable,bikes,a:pointLite(ends.a),b:pointLite(ends.b),time,now:floor,arrive,flat:$('stepFree').checked,preference:$('pref').value,direct:$('pref').value==='direct',alerts:live&&Math.abs(time-real.time)<7200?g.idx?.alerts||[]:[]})
 }
 function fit(legs){
  const points=legs.flatMap(l=>l.points),xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...zs),d=Math.max(...zs);
  const mob=compact(),bottom=mob&&innerHeight>510;
  const left=box.hidden||bottom?18:box.offsetWidth+39,right=mob?50:93;
  const top=mob?90:108,lower=bottom&&!box.hidden?box.offsetHeight+39:85;
  const f=innerHeight/Math.tan(39*Math.PI/360)/2;
  const dist=f*Math.max((b-a)*1.28/Math.max(160,innerWidth-left-right-65),(d-c)*1.22/Math.max(138,innerHeight-top-lower-66));
  cam.move({x:(a+b)/2,z:(c+d)/2,yaw:0,tilt:15,dist:clamp(dist,530,17400),ox:(left-right)/2,oy:(top-lower)/2});
  dirty()
 }
 function present(i){
  selected=i;mob.itinerary=options[i];document.body.classList.toggle('hasTrip',!!mob.itinerary);dirty();
  if(mob.itinerary)fit(mob.itinerary.legs)
 }
 function watchRoute(){
   const status=$('watchLink'),o=options[selected],g=get(),real=local();
   if(!status||!o)return;
   const c=ticket?link:null;
   const state=assess(o,g.trips,c,context.day,real.time,g.mode==='live'&&context.day===real.day);
   const html=(c&&linkNote?'<div>'+esc(linkNote)+'</div>':'')+(state?'<b>'+esc(state.text)+'</b>':'')+
    (state&&state.level!=='ok'?'<button data-refresh="1">Buscar alternativa</button>':'')+
    (c?.next?'<button data-next-link="1">Otra salida · '+hm(c.next.time)+' · '+esc(c.next.label)+'</button>':'')+
    (c?.label?'<a href="/conexiones.html">Volver a Conexiones</a>':'');
   status.hidden=!html;status.dataset.level=state?.level||'ok';
   if(status.innerHTML!==html)status.innerHTML=html
 }
 function tick(){
   if(!open)return;
   if(ticket)watcher.tick();
   if(!$('jForm').hidden){when();return}
   watchRoute();
   const status=$('staleTrip');
   if(!status||!options.length||!status.hidden)return;
   const o=options[selected],g=get(),elapsed=Date.now()-context.created;
   let reason='';
   if(ticket&&link?.row&&Math.abs(planTime(link.row)-link.time)>=60)reason='Cambio en la previsión del enlace';
   if(context.snapshot?.version!==g.advisor.version&&g.advisor.changed(context.snapshot))reason='Nuevas lecturas disponibles';
   if(context.now&&(Math.abs(g.now-context.time)>90))reason='Ha cambiado la hora de salida';
   if(context.day===local().day&&context.arrive&&o&&o.start<local().time)reason='Ya ha pasado la hora de salida';
   if(o?.stock&&elapsed>=60000)reason='Revisa las bicis y los huecos actuales';
   if(reason){status.hidden=false;status.textContent=reason+' · Recalcular'}
 }
 const speculative=r=>r.kind==='share'&&(!context.live||Math.abs(r.start-context.real)>900);
 const priority=r=>speculative(r)?2:r.kind==='bike'&&!$('ownBike').checked&&filter==='all'?1:0;
 const available=()=>options.map((r,i)=>i).sort((a,b)=>priority(options[a])-priority(options[b])).filter(i=>filter==='all'||filter==='transit'&&options[i].legs.some(l=>l.kind==='ride')||filter==='bike'&&['share','bike'].includes(options[i].kind)||filter==='walk'&&options[i].kind==='walk');
 function legInfo(l,idx,previous){
  const ride=l.kind==='ride',walk=l.kind==='walk',share=l.kind==='share';
  const wait=previous&&ride?l.depart-previous.arrive:0;
  let html=wait>=30?'<div class="jWait">'+icon('wait',14)+'Espera · '+minutes(wait)+'</div>':'';
  const label=ride?badge(l.k)+' → '+esc(l.dest):walk?'A pie hasta '+esc(l.to):share?'MugiBIKE · '+esc(l.from)+' → '+esc(l.to):'En bicicleta';
  html+='<article class="jLeg"><button data-leg="'+idx+'" title="Ver tramo en el mapa"><i>'+icon(ride?kindIcon(l.k.startsWith('TG')?'tram':'bus'):kindIcon(l.kind),19)+'</i><span>'+label+'<small>'+hm(l.depart)+' – '+hm(l.arrive)+' · '+distance(l.metres)+'</small></span><b>'+minutes(l.sec)+'</b></button>';
  if(ride){
    html+='<p>Sube en <b>'+esc(l.from)+'</b>'+(l.delay==null?' · Horario previsto':l.delay===0?' · En hora':' · '+(l.delay>0?'+':'−')+Math.abs(l.delay)+' s')+'</p>'+
    '<details><summary>'+l.via.length+' paradas hasta '+esc(l.to)+'</summary>'+l.via.map(([name,time])=>'<p>'+hm(time)+' &nbsp; '+esc(name)+'</p>').join('')+'</details>'
  }else{
    if(share)html+='<p>Incluye 2 min para recoger y devolver la bici.</p>';
    if(l.dismount>15)html+='<p>Camina con la bici en '+distance(l.dismount)+' del trayecto.</p>';
    if(l.stairs)html+='<p>Incluye escaleras.</p>';
    if(l.steps?.length){
     const rows=[];
     for(let step of l.steps){
       const name=(step.turn?'Gira a la '+step.turn+' · ':'')+(step.push?'A pie · ':'')+step.name;
       if(rows.at(-1)?.name===name)rows.at(-1).len+=step.len;
       else rows.push({name,len:step.len})
     }
     html+='<details><summary>Ver recorrido</summary>'+rows.map(st=>'<div class="step"><span>'+esc(st.name)+'</span><b>'+distance(st.len)+'</b></div>').join('')+'</details>'
    }
  }
  return html+'</article>'
 }
 function advice(x,first){
  const a=x.advice,s=context.snapshot;
  if(!a||!s)return '';
  const lines=x.legs.filter(l=>l.kind==='ride'),w=weatherAt(s.weather,context.day,x.start);
  const title=lines.length?lines.map(l=>lineLabel(l.k)).join(' → '):names[x.kind];
  const walk=options.find(o=>o.kind==='walk');
  const why=a.why.slice();
  if(first&&walk&&walk!==x&&x.duration+120<walk.duration)why.unshift('Ahorras '+Math.floor((walk.duration-x.duration)/60)+' min frente a ir a pie.');
  else if(first&&lines.length&&walk&&walk.walking>x.walking+250)why.unshift('Caminas '+distance(walk.walking-x.walking)+' menos que en la ruta a pie.');
  if(x.later)why.unshift('Menor exposición al esperar al siguiente tramo horario.');
  if(a.board)why.unshift('En '+lines[0].from+' tendrás '+(a.board<60?Math.round(a.board)+' s':Math.floor(a.board/60)+' min')+' de margen.');
  if(a.short>0)why.unshift('Llegada ajustada. Faltan '+minutes(a.short)+' para cubrir el margen aconsejado.');
  else if(s.reserved)why.unshift('Llegada prevista a las '+hm(x.end)+', unos '+Math.floor((s.reserved+a.extra)/60)+' min antes del evento.');
  else if(context.arrive&&a.extra>0)why.unshift('Llegada prevista a las '+hm(x.end)+', antes de la hora elegida.');
  else if(a.margin&&!a.board)why.push('Reserva '+a.margin+' min más por las condiciones del trayecto.');
  if(!why.length)why.push(x.kind==='walk'?'Trayecto directo a pie.':x.kind==='share'?'Bicicletas y huecos en la última lectura.':x.kind==='bike'?'Recorrido en bici propia.':'Buena combinación de tiempo y distancia a pie.');
  const d=disruptions.find(d=>d.day===context.day&&d.from<x.end&&d.to>x.start);
  if(d)why.push(d.title+' · Se han excluido las paradas suspendidas de TUVISA.');
  if(speculative(x))why.unshift('Comprueba bicis y huecos al salir. El inventario actual no predice la disponibilidad futura.');
  const tag=speculative(x)?'Si hay bicicletas':first?'Recomendación':'Alternativa';
  const at=x.start-context.time<45&&!context.arrive&&context.now?'Sal ahora':'Sal a las '+hm(x.start)+(x.start>=86400?' (+1 día)':'');
  const bike=options.find(o=>o.kind==='bike');
  const wx=w?s.weather.source+' · '+Math.round(w.temp)+' °C'+(w.prob!=null?' · '+w.prob+' % de precipitación':w.mm!=null?' · '+w.mm.toLocaleString('es-ES')+' mm':''):'';
  const note=[a.partial?'previsión incompleta':'',!s.works?'sin lectura de cortes':'',s.incidents===false?'sin Trafikoa':'',!s.agenda?'agenda parcial':''].filter(Boolean).join(' · ');
  return '<section class="advice"><small>'+icon('radar',16)+tag+' · '+esc(title)+'</small><strong>'+at+'</strong>'+
   why.map(t=>'<p>'+esc(t)+'</p>').join('')+
   (first&&filter==='all'&&!$('ownBike').checked&&bike&&x!==bike&&x.duration-bike.duration>=300&&bike.score<x.score?'<button class="ownBikeTip" data-option="'+options.indexOf(bike)+'">'+icon('bike',17)+' Si tienes bici, ahorras '+Math.floor((x.duration-bike.duration)/60)+' min '+icon('right',13)+'</button>':'')+
   (wx?'<div>'+esc(wx)+'</div>':'')+(note?'<div>Cobertura · '+esc(note)+'</div>':'')+
   '<details><summary>Cómo se calcula</summary><p>Comparamos duración, paseo, esperas, transbordos y exposición al tiempo. Añadimos entre 1 y 18 min si hay riesgos cerca del recorrido. La afluencia y los márgenes son estimaciones. Comprueba los desvíos antes de salir.</p>'+a.hits.filter(p=>p.url).map(p=>'<p><a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">'+esc(p.name)+' ↗</a></p>').join('')+'</details></section>'
 }
 function render(){
  const view=available(),x=options[selected],out=$('jResults');
  $('jForm').hidden=true;box.classList.add('hasResults');
  const favorite=saved().some(same);
  let html='<div class="itineraryActions"><button data-edit="1" class="editEnds"><span>'+esc(ends.a.name)+' <em>→</em> '+esc(ends.b.name)+'</span><b>Editar</b></button><button data-save="1" aria-pressed="'+favorite+'" class="starTrip" title="'+(favorite?'Quitar de mis rutas':'Guardar ruta en este navegador')+'" aria-label="'+(favorite?'Quitar de mis rutas':'Guardar ruta en este navegador')+'">'+icon('star',18)+'</button></div>';
  html+='<div class="jContext"><span>'+(context.arrive?'Llegar antes de ':'Salir a las ')+hm(context.time)+' · '+context.day.slice(6)+'/'+context.day.slice(4,6)+'<small>'+context.source+'</small></span><button data-refresh="1">Actualizar</button></div>';
  if(ticket)html+='<div class="ticket">'+esc(ticket)+'</div>';
  html+='<div id="watchLink" role="status" hidden></div><button id="staleTrip" data-refresh="1" class="ticket" hidden>Los datos han cambiado · Recalcular</button>';
  html+='<div class="filterRows">'+[['all','Todas'],['transit','Transporte'],['bike','Bici'],['walk','A pie']].map(([k,label])=>'<button data-filter="'+k+'" aria-pressed="'+(filter===k)+'">'+label+'</button>').join('')+'</div>';
  if(!view.length)html+='<p class="planMessage">No hay una alternativa útil con este modo y los criterios elegidos.</p>';
  if(x){
   html+=advice(x,selected===view[0]);
   if(view.length>1)html+='<div class="durations">'+view.map(i=>'<button data-option="'+i+'" aria-pressed="'+(i===selected)+'"><span>'+names[options[i].kind]+'</span><b>'+minutes(options[i].duration)+'</b></button>').join('')+'</div>';
   const dur=minutes(x.duration);
   html+='<div id="routeFocus"><div class="routeHero"><div><strong>'+dur+'</strong><span>'+hm(x.start)+' → '+hm(x.end)+(x.end>=86400?' (+1 día)':'')+'</span></div><button data-all-legs="1" aria-label="Encuadrar recorrido completo">'+icon('focus',18)+'</button></div>'+
     '<div class="jModes">'+routeType(x)+(x.walking&&x.kind!=='walk'?'<small>'+distance(x.walking)+' a\u00a0pie</small>':'')+'</div>';
   if(x.stock)html+='<p class="inventory">'+x.stock[0]+(x.stock[0]===1?' bici':' bicis')+' en origen · '+x.stock[1]+(x.stock[1]===1?' hueco':' huecos')+' al devolver<br>Datos de las '+hm(local(x.stamp).time)+' · Sin reserva</p>';
   if(x.notices.length)html+=x.notices.map(n=>'<p class="warn">'+esc(n)+'</p>').join('');
   if(x.legs.some(l=>l.gap>38))html+='<p class="hint">Acceso aproximado hasta la vía más próxima.</p>';
   html+='<div class="legStack">'+x.legs.map((l,i)=>legInfo(l,i,x.legs[i-1])).join('')+'</div></div>';
  }
  if(view.length>1)html+='<h3>Otras opciones</h3>';
  for(const i of view)if(i!==selected){
   const r=options[i];
   html+='<button data-option="'+i+'" class="alt"><i>'+icon(kindIcon(r.kind),19)+'</i><span><span class="jModes">'+routeType(r)+'</span><small>'+hm(r.start)+' – '+hm(r.end)+(r.walking?' · '+distance(r.walking)+' a\u00a0pie':'')+'</small></span><b>'+minutes(r.duration)+'</b></button>'
  }
  if((filter==='all'||filter==='bike')&&!options.some(r=>r.kind==='share'))html+='<p class="hint">'+(context.stock?'MugiBIKE sin combinación útil de bicicletas y huecos próximos.':'MugiBIKE sin lecturas recientes.')+'</p>';
  html+='<p class="hint">Tiempos estimados · Recorridos urbanos de hasta un transbordo. La disponibilidad de bicicletas es la actual. Los accesos finales son aproximados.</p>';
  if($('stepFree').checked)html+='<p class="hint">Se excluyen tramos con escaleras conocidas. No garantiza un itinerario accesible.</p>';
  out.innerHTML=html;watchRoute();
  $('planScroll').scrollTop=0;
  const sel=out.querySelector('.durations [aria-pressed=true]');
  if(sel)sel.parentElement.scrollLeft=Math.max(0,sel.offsetLeft-sel.parentElement.offsetWidth/2+sel.offsetWidth/2);
  if(x)fit(x.legs);refreshClips()
 }
 function edit(){
  noraLookup.cancel();noraState={query:'',loading:false,results:[],error:false};
  $('jForm').hidden=false;$('jResults').hidden=true;box.classList.remove('hasResults');
  $('settings').hidden=false;$('suggest').hidden=true;$('planScroll').scrollTop=0;
  update();
 }
 for(let [k,input] of Object.entries(inputs)){
   input.onfocus=()=>{input.select();hints(k,false)};
   input.oninput=()=>{id++;job=false;ends[k]=null;hints(k,true)};
   input.onkeydown=e=>{
     if(e.key==='Enter'){e.preventDefault();$('suggest').querySelector('[data-outside],[data-pick],[data-nora]')?.click()}
     if(e.key==='Escape'){e.stopPropagation();input.blur();edit()}
   }
 }
 $('swap').onclick=()=>{ends={a:ends.b,b:ends.a};ticket=null;loading();calculate()};
 $('jLocate').onclick=locate;
 $('when').onchange=$('onDay').onchange=$('atTime').onchange=()=>{ticket=null;update()};
 $('calculate').onclick=calculate;
 $('foldPlan').onclick=()=>fold(true);
 $('returnPlan').onclick=()=>fold(false);
 $('cancelMark').onclick=cancel;
 $('exitPlan').onclick=finish;
 $('plan').onclick=$('quickPlan').onclick=()=>start();
 box.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  const d=button.dataset;
  if(d.save)save();
  if(d.saved!=null){const p=saved()[+d.saved];if(p)start(p.a,p.b)}
  if(d.territory||d.quickcity||d.outside!=null){
    const from={...ends},chosen=d.quickcity?localSuggestions(d.quickcity)[0]:outside[d.outside];
    if(chosen)from[d.quickcity?'b':active]=chosen;
    transferToDoor(from.a,from.b,{when:$('when').value,day:$('onDay').value,at:$('atTime').value,flat:$('stepFree').checked,pref:$('pref').value});return
  }
  if(d.nora!=null){const p=noraState.results[+d.nora];if(p)put(active,p);return}
  if(d.pick)put(active,get().dir.get(d.pick));
  if(d.here)locate();
  if(d.mark)selectMap(d.mark);
  if(d.edit)edit();
  if(d.nextLink&&ticket&&link?.next){
   const next=link.next,p=next.point.id?get().dir.get(next.point.id):next.point;
   if(p)start(ends.a,p,next)
  }
  if(d.refresh){
   if(ticket&&link?.row&&planTime(link.row)!==link.time)start(ends.a,ends.b,{...link,time:planTime(link.row)});
   else calculate()
  }
  if(d.filter){filter=d.filter;present(available()[0]??-1);render()}
  if(d.option!=null){present(+d.option);render()}
  if(d.leg!=null)fit([options[selected].legs[+d.leg]]);
  if(d.allLegs)fit(options[selected].legs)
 });
 function resize(){if(open&&options[selected])fit(options[selected].legs)}
 return {start,finish,tick,mapClick,resize,get open(){return open},get marking(){return !!mark},escape(){if(mark)cancel();else finish()}}
}
