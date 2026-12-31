import {avenue,streetGrid} from './avenue.js';
import {streetAtlas,localPath} from './streets.js';
import {drive,routeList,turn} from './driving.js';
import {cockpit,instruments,radar} from './dashboard.js';
import {sunlight} from './context.js';
import {icon,lineLabel,colors,type} from './icons.js';
import {clamp} from './network.js';
const $=id=>document.getElementById(id);
const set=(id,txt)=>{if($(id).textContent!==txt)$(id).textContent=txt};
const button=(id,name,image,txt='')=>'<button id="'+id+'" title="'+name+'" aria-label="'+name+'">'+icon(image,19)+txt+'</button>';
const fmt=t=>[Math.floor(t/3600)%24,Math.floor(t/60)%60,Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
export function cabSystem(city,get,onExit){
 const root=document.createElement('dialog');root.id='cab';root.setAttribute('aria-label','Cabina de conducción');
 root.innerHTML=`
 <canvas id="windshield" aria-label="Vista tridimensional desde el puesto de conducción"></canvas>
 <canvas id="frame" aria-hidden="true"></canvas><canvas id="console" aria-hidden="true"></canvas>
 <header class="cabHeader">
   <div class="driveGlass cabLine">${button('cabBack','Volver al mapa','left','<span>Mapa</span>')}
    <label class="cabChoose"><b id="cabBadge"></b><span><small id="cabType"></small><strong id="cabEnd"></strong></span>${icon('down',17)}<select id="cabRoute" aria-label="Cambiar línea y sentido"></select></label>
   </div>
   <div class="driveGlass cabStop"><div><small id="cabNext"></small><strong id="cabName"></strong></div><b id="cabGap"></b>${icon('down',16)}<select id="cabSection" aria-label="Ir a una parada en simulación" title="Ir a una parada en simulación"></select><i><u id="cabProgress"></u></i></div>
   <div class="driveGlass cabTime"><span><small id="cabSource"></small><time id="cabClock"></time></span>${button('cabSettings','Ajustes de cabina','settings')}</div>
 </header>
 <div id="roadLabel" hidden>${icon('directions',16)}<span id="roadName"></span></div>
 <button id="cabSight" hidden aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="17" height="17" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg><span></span></button>
 <section id="cabOptions" class="driveGlass" hidden>
   <h2>Cabina <span>2.2</span></h2>
   <label>Recorridos<select id="cabVisit" aria-label="Recorridos de Vitoria"><option value="">Elegir zona</option>
   <option value="0,Lovaina,79">Plaza de Lovaina</option><option value="0,Parlamento,331">Catedral Nueva</option>
   <option value="1,Lovaina,245">Pórtico de la Catedral</option>
   <option value="0,Parlamento,139">Parlamento Vasco</option>
   <option value="0,Europa,120">Avenida de Gasteiz</option><option value="4,Angulema,134">Angulema</option>
   <option value="4,Salburua,228">Salburua</option><option value="37,Mendizorrotza,125">Mendizorrotza · BEI</option>
   </select></label>
   <label>Luz exterior<select id="cabLight" aria-label="Luz exterior">
     <option value="auto">Según la hora</option><option value="day">Día</option><option value="gold">Atardecer</option><option value="night">Noche</option>
   </select></label>
   <label>Detalle<select id="cabQuality" aria-label="Detalle gráfico"><option value="auto">Adaptativo</option><option value="high">Alto</option><option value="low">Ahorro</option></select></label>
   <label>Lugares destacados<input id="cabPlaces" type="checkbox" checked></label>
   <label>Nombres de calles<input id="cabNames" type="checkbox" checked></label>
   <label>Tráfico simulado<input id="cabTraffic" type="checkbox" checked></label>
   <button id="restartCab">${icon('restart')} Desde el inicio de la línea</button>
   <p>En manual, mantén W o ↑ para acelerar y S o ↓ para frenar. La dirección y la frenada en parada están asistidas. Arrastra para mirar a los lados o pulsa el nombre de un edificio para verlo. Otro toque devuelve la cámara al frente. Esc vuelve al mapa.</p>
   <p>Tiempos de Moveuskadi y posición estimada. Calles y vías de OpenStreetMap. Alturas estimadas a partir de las plantas del <a href="https://catastroalava.tracasa.es/descargas/?lang=es" target="_blank" rel="noopener">Catastro de Álava</a> (DFA). Fachadas, anchos de carril y mobiliario aproximados. Tráfico y semáforos simulados. © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>.</p>
 </section>
 <div id="cabStatus" hidden role="status"></div>
 <div id="driveControls" class="driveGlass">
  ${button('cabPause','Pausar recorrido','pause')}
  <label id="rateBox"><select id="cabRate" aria-label="Velocidad del recorrido"><option value="1">×1</option><option value="2">×2</option><option value="5">×5</option><option value="10">×10</option></select>${icon('down',14)}</label>
  <div id="cabSwitch"><button id="cabAuto" aria-pressed="true">Auto</button><button id="cabManual" aria-pressed="false">${icon('wheel',18)}Manual</button></div>
  ${button('approach','Acercar a la próxima parada','skip','<span>Acercar a parada</span>')}
 </div>
 <div id="cabPedals" hidden><button id="brake"><kbd>S</kbd> Frenar</button><button id="throttle"><kbd>W</kbd> Acelerar</button></div>
 <div id="cabDial"><svg viewBox="0 0 124 105" aria-hidden="true"><path d="M17 96 A55 55 0 1 1 107 96" fill="none" stroke="#304758" stroke-width="8"/><path id="cabNeedle" d="M17 96 A55 55 0 1 1 107 96" fill="none" stroke="var(--route)" stroke-width="8" pathLength="100" stroke-linecap="round"/><path d="M24 91 A46 46 0 1 1 100 91" fill="none" stroke="#9fb4ca" stroke-width="3" stroke-dasharray="1 9"/></svg><b id="cabSpeed"></b><small>km/h</small></div>
 <div id="cabDisplay"><small id="cabHead"></small><b id="cabAction"></b><span id="cabEta"></span></div>
 <canvas id="cabRadar" width="300" height="160" aria-label="Recorrido próximo orientado hacia delante"></canvas>
 <span id="cabCopy">© OpenStreetMap · Catastro de Álava · Moveuskadi</span>
 `;
 document.body.appendChild(root);
 const canvas=$('windshield'),frame=$('frame'),desk=$('console'),selector=$('cabRoute');
 let car,net,list,viewer,previous=0,paintTime=0,clock=0,day,quality=1,dirty=true,drag=null,peek=0,autoCost=0,timer,sky,skyKey='',painted=false,lastInstruments='',radarPosition=-1;
 let atlas,loading,scene,roadAt=-1,matched=false;
 const landmarkNames={nueva:'Catedral Nueva',catedral:'Santa María',coach:'Estación de autobuses',rail:'Estación de tren',mendi:'Mendizorrotza',buesa:'Buesa Arena',boulevard:'El Boulevard',white:'Virgen Blanca',santiago:'Hospital Santiago',hua:'Txagorritxu',arquillos:'Los Arquillos'};
 const sites=city.models.map(m=>({x:m.x,z:m.z,name:landmarkNames[m.id],r:m.radius}));
 sites.push({x:-16,z:534,name:'Parlamento Vasco',r:27},{x:-488,z:-244,name:'Palacio Europa',r:59});
 const sight=$('cabSight');
 let target=null,looking=false,angle=0;
 function focusSite(value){
  looking=!!value;angle=0;update();sight.setAttribute('aria-pressed',String(looking));
  const txt=looking?'Volver al frente':target?.name||'';
  sight.querySelector('span').textContent=txt;
  sight.title=looking?txt:'Mirar hacia '+txt
 }
 sight.onclick=()=>focusSite(!looking);
 function nearby(p){
   let best=null,score=Infinity;
   if(atlas&&$('cabPlaces').checked)for(const m of sites){
    const x=m.x-p.x,z=m.z-p.z,forward=x*p.dx+z*p.dz,range=Math.hypot(x,z);
    if(forward< -Math.min(35,m.r*.6)||range>Math.min(225,113+m.r)||range<4)continue;
    const dist=range-Math.min(m.r*.48,56);
    if(dist<score){score=dist;best=m}
   }
   if(target!==best){
    target=best;sight.hidden=!best;focusSite(false)
   }
 }
 const pedals=new Set(),keyHeld=new Set();
 function preload(){
  if(!loading)loading=fetch('/data/cab22.json',{signal:AbortSignal.timeout(8500)}).then(r=>{
    if(!r.ok)throw Error('Datos urbanos no disponibles');return r.json()
  }).catch(()=>null);
  return loading
 }
 $('board')?.addEventListener('pointerenter',preload,{once:true});
 const update=()=>{dirty=true};
 function notice(message,duration=3600){
   clearTimeout(timer);$('cabStatus').hidden=!message;set('cabStatus',message);
   if(duration)timer=setTimeout(()=>$('cabStatus').hidden=true,duration)
 }
 function options(open){
   $('cabOptions').hidden=!open;$('cabSettings').setAttribute('aria-expanded',String(open));update()
 }
 function controls(){
   const pause=car.paused,man=car.manual;
   $('cabPause').innerHTML=icon(car.done?'restart':pause?'play':'pause',18);
   $('cabPause').title=car.done?'Reiniciar recorrido':car.live?'Pausar y pasar a simulación':pause?'Reanudar recorrido':'Pausar recorrido';
   $('cabPause').setAttribute('aria-label',$('cabPause').title);
   $('cabAuto').setAttribute('aria-pressed',String(!man));$('cabManual').setAttribute('aria-pressed',String(man));
   $('cabPedals').hidden=!man;$('rateBox').hidden=man;$('cabRate').value=String(car.rate);
   $('approach').title=car.done?'Reiniciar línea':'Acercar a la próxima parada';
   $('approach').setAttribute('aria-label',$('approach').title);
   $('approach').querySelector('span').textContent=car.done?'Reiniciar':'Acercar a parada';
   set('cabSource',car.live?'En vivo · estimada':'Simulación');
   root.classList.toggle('manual',man);update()
 }
 const release=()=>{keyHeld.clear();pedals.clear();drag=null;peek=0;update()};
 function exit(){
   if(!root.open)return;
   root.close();release();car=null;clearTimeout(timer);
   if(location.hash==='#cabina')history.replaceState(null,'',location.pathname+location.search);
   for(const c of [canvas,frame,desk])c.width=c.height=1;
   target=null;focusSite(false);sight.hidden=true;
   viewer?.dispose();viewer=null;scene=null;onExit()
 }
 function launch(t,begin,live=false){
  const g=get();clock=g.now;day=g.day;
  target=null;focusSite(false);sight.hidden=true;autoCost=0;
  const path=localPath(t,atlas?.data);
  matched=path!==t.path;
  car=drive(t,begin,live,path);roadAt=-1;
  $('cabSection').replaceChildren(new Option('Acercarse en simulación',''));
  for(const [j,s] of car.stops.entries())$('cabSection').append(new Option((j+1)+' · '+net.stops[s.id].name,j));
  if(live)car.follow(t,clock,0);
  root.style.setProperty('--route',colors[t.k]);root.classList.toggle('isBus',!!t.op);
  $('cabBadge').innerHTML=icon(type(t.k),18)+lineLabel(t.k);
  $('cabType').innerHTML=(!t.op?'Tranvía':t.k==='A'||t.k==='B'?'Eléctrico':'Autobús')+'<span class="operator"> · '+(!t.op?'Euskotren':'TUVISA')+'</span>';
  set('cabEnd',t.dest);set('cabHead',lineLabel(t.k)+'  ·  '+t.dest);
  selector.value=String(list.findIndex(l=>l.pi===t.pi&&l.k===t.k));
  previous=0;paintTime=0;painted=false;skyKey='';release();options(false);controls();
  notice(t.diverted?'Desvío activo · Se muestra el trazado habitual':!atlas?'Sin cartografía de detalle · Vista simplificada':!matched?'Trazado actualizado · Recorrido GTFS aproximado':'')
 }
 async function open(v,k){
  if(root.open)return;
  const g=get();net=g.net;list=routeList(net);
  selector.replaceChildren();let group;
  for(let [i,t] of list.entries()){
    if(!group||group.label!==lineLabel(t.k)){
     group=document.createElement('optgroup');group.label=lineLabel(t.k);selector.appendChild(group)
    }
    group.appendChild(new Option(lineLabel(t.k)+' · '+t.origin+' → '+t.dest,i))
  }
  root.classList.add('loadingStreets');root.showModal();$('cabBack').focus({preventScroll:true});
  const ticket=scene={};$('roadLabel').hidden=true;
  if(v||k)$('cabLight').value='auto';
  if(!atlas){
   notice('Cargando calles de Vitoria…',0);
   const data=await preload();
   if(!root.open||ticket!==scene)return;
   if(data)try{atlas=streetAtlas(city,data)}catch{atlas=null}
   if(!atlas)loading=null
  }
  root.classList.remove('loadingStreets');
  viewer=avenue(canvas,city,streetGrid(city,atlas),atlas);
  const t=v?.t||list.find(t=>t.k===(k||'TG1'))||list[0];
  const target=t.points.find(([sid])=>/Lovaina/i.test(net.stops[sid].name));
  const begin=v?.d??(target&&target[1]>220?target[1]-83:t.points[0][1]+Math.min(52,(t.points[1][1]-t.points[0][1])*.3));
  const visit=!v&&!k&&location.hash==='#cabina'?new URLSearchParams(location.search).get('visita'):null;
  if(visit==='lovaina'&&target){
    $('cabLight').value='day';
    launch(t,Math.max(0,target[1]-77));
    clock=13*3600;
    const url=new URL(location.href);url.searchParams.delete('visita');history.replaceState(null,'',url)
  }else launch(t,begin,!!v&&g.mode==='live');
  update()
 }
 function detach(){
  if(!car.live)return;
  car.detach();notice('Ahora conduces en simulación. El servicio en vivo sigue en el mapa.');controls()
 }
 function jump(restart=false){
  if(car.live)detach();else notice('');
  car.jump(restart);options(false);controls()
 }
 function pause(){
  if(car.done)return jump(true);
  detach();car.paused=!car.paused;release();controls()
 }
 function manual(value){
  if(value===car.manual)return;
  detach();car.manual=value;car.paused=false;car.rate=1;release();controls();
  notice(value?'Simulación · Mantén pulsado para acelerar o frenar. Giro y parada asistidos.':'Conducción automática')
 }
 $('cabSection').onchange=e=>{
  if(e.target.value===''||!car)return;
  const j=+e.target.value,stop=car.stops[j],before=car.stops[j-1];
  launch(car.trip,Math.max(before?before.d+1:stop.d,stop.d-100));
  e.target.blur()
 };
 $('cabVisit').onchange=e=>{
  const [pi,name,left]=e.target.value.split(',');
  const t=list.find(t=>t.pi===+pi)||list.find(t=>t.k===({0:'TG1',4:'TG2',37:'A'})[pi]&&t.points.some(([id])=>net.stops[id].name.includes(name)));
  const target=t?.points.find(([id])=>net.stops[id].name.includes(name));
  e.target.value='';e.target.blur();
  if(target)launch(t,Math.max(0,target[1]-Number(left)));
  else notice('Tramo no disponible en este horario')
 };
 selector.onchange=()=>{
   const t=list[+selector.value];if(t)launch(t,t.points[0][1]+Math.min(45,(t.points[1][1]-t.points[0][1])*.33));
   selector.blur()
 };
 root.oncancel=e=>{e.preventDefault();if(!$('cabOptions').hidden)options(false);else exit()};
 $('cabBack').onclick=exit;
 $('cabSettings').onclick=()=>options($('cabOptions').hidden);
 $('cabPause').onclick=pause;$('approach').onclick=()=>jump();$('restartCab').onclick=()=>jump(true);
 $('cabAuto').onclick=()=>manual(false);$('cabManual').onclick=()=>manual(true);
 $('cabRate').onchange=e=>{const rate=Number(e.target.value)||1;detach();car.rate=rate;car.paused=false;controls();e.target.blur()};
 for(const id of ['cabLight','cabQuality','cabTraffic','cabNames','cabPlaces'])$(id).onchange=()=>{
   roadAt=-1;quality=$('cabQuality').value==='low'?.73:1;painted=false;skyKey='';update()
 };
 canvas.onpointerdown=e=>{
  options(false);focusSite(false);drag={id:e.pointerId,x:e.clientX};canvas.setPointerCapture(e.pointerId)
 };
 canvas.onpointermove=e=>{if(drag?.id===e.pointerId){peek=clamp((e.clientX-drag.x)*2.1/innerWidth,-1.23,1.23);update()}};
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;peek=0;update()};
 for(const id of ['brake','throttle']){
   const b=$(id);
   b.onpointerdown=e=>{
    e.preventDefault();b.setPointerCapture(e.pointerId);pedals.add(id);
    if(car.paused){car.paused=false;controls()}
   };
   b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>pedals.delete(id);
   b.oncontextmenu=e=>e.preventDefault()
 }
 const driveKeys={w:'throttle',arrowup:'throttle',s:'brake',arrowdown:'brake'};
 document.addEventListener('keydown',e=>{
  if(!car||!root.open||e.target.matches('select,input')||e.ctrlKey||e.altKey||e.metaKey)return;
  const k=e.key.toLowerCase(),key=driveKeys[k];
  if(key){
   e.preventDefault();if(!car.manual)manual(true);
   if(car.paused)pause();keyHeld.add(key)
  }
 });
 window.addEventListener('keyup',e=>keyHeld.delete(driveKeys[e.key.toLowerCase()]));
 window.addEventListener('blur',release);
 window.addEventListener('resize',()=>{painted=false;update()});
 function resize(){
  const scale=Math.min(1.65,devicePixelRatio||1,Math.sqrt(2350000/(innerWidth*innerHeight)));
  for(let c of [frame,desk,canvas]){
   const ratio=c===canvas?scale*quality:scale;
   c.width=Math.floor(innerWidth*ratio);c.height=Math.floor(innerHeight*ratio)
  }
  cockpit(frame,car.trip.op);lastInstruments='';radarPosition=-1;painted=true
 }
 function dashboard(){
   const s=car.stops[car.index],remaining=Math.max(0,s.d-car.d);
   const name=net.stops[s.id].name,waiting=car.waiting>0;
   const last=car.index===car.stops.length-1,previousD=car.stops[car.index-1]?.d||0;
   const speed=Math.round(car.speed*3.6);
   set('cabNext',car.done?'Fin de trayecto':waiting?'En parada':'Próxima parada');
   if($('cabName').textContent!==name){set('cabName',name);$('cabName').title=name}
   set('cabGap',car.done?'Fin':waiting?Math.ceil(car.waiting)+' s':remaining>=1000?(remaining/1000).toFixed(1).replace('.',',')+' km':Math.ceil(remaining)+' m');
   $('cabProgress').style.width=clamp((1-remaining/Math.max(1,s.d-previousD))*100,0,100)+'%';
   set('cabClock',fmt(clock));set('cabSpeed',String(speed));
   $('cabNeedle').setAttribute('stroke-dasharray',Math.min(100,speed*100/65)+' 100');
   set('cabAction',car.done?'Fin de línea':car.paused?'En pausa':waiting?'En parada':car.braking?'Frenando':car.manual&&!speed?'Acelera':car.manual?'Manual':'En marcha');
   set('cabEta',car.done?'Pulsa reiniciar':waiting?(last?'Termina en ':'Salida en ')+Math.ceil(car.waiting)+' s':car.live&&car.eta?'Llegada est. '+fmt(car.eta):'Parada '+(car.index+1)+' / '+car.stops.length)
 }
 function tick(time){
   if(!car)return;
   const dt=previous?clamp((time-previous)*.001,0,.5):0;previous=time;
   const on=k=>pedals.has(k)||keyHeld.has(k);
   const wasDone=car.done;
   if(car.live){
    const g=get();if(g.mode==='live')clock=g.now;
    const t=g.mode==='live'&&g.trips.find(t=>t.uid===car.trip.uid&&t.pi===car.trip.pi);
    if(!t||!car.follow(t,clock,dt)){
     car.detach();notice('Sin seguimiento en vivo · Continúas en simulación');controls()
    }
   }else if(!car.paused&&!car.done){
    car.advance(dt,on('throttle'),on('brake'));clock=(clock+dt*car.rate)%86400
   }
   if(car.done&&!wasDone){controls();notice('Fin de trayecto · Reinicia o elige otra línea',0)}
   if(time-paintTime<(quality<1?31:14)&&painted)return;
   if(!dirty&&(car.paused||car.done))return;
   paintTime=time;dirty=false;
   const start=performance.now();
   if(!painted)resize();
   const mood=$('cabLight').value;
   const skyId=mood+'|'+Math.floor(clock/30)+'|'+get().version;
   if(skyId!==skyKey){
    skyKey=skyId;sky=get().sky(day,clock);
    if(mood!=='auto')sky=sunlight(null,day,mood==='day'?46800:mood==='gold'?sky.set-1350:81000)
   }
   for(const s of car.stops)if(!s.name)s.name=net.stops[s.id].name;
   if(roadAt<0||Math.abs(roadAt-car.d)>=6)nearby(car.route.at(car.d));
   if(looking&&target){
    const p=car.route.at(car.d);
    const aim=clamp(turn(Math.atan2(target.x-p.x,target.z-p.z)-p.yaw),-1.83,1.83);
    angle+=turn(aim-angle)*(1-Math.exp(-Math.max(.016,dt)*7));
    if(Math.abs(angle-aim)>.006)update()
   }
   const look=viewer(car,sky,clock,+day.slice(4,6),quality,peek+angle,$('cabTraffic').checked);
   const state=car.trip.op?Math.round(look*480):car.braking?'brake':car.speed>2?'power':'idle';
   if(state!==lastInstruments){
    instruments(desk,car,look,colors[car.trip.k]);lastInstruments=state
   }
   if(Math.abs(radarPosition-car.d)>.36){
    radar($('cabRadar'),car,colors[car.trip.k]);radarPosition=car.d
   }
   if(roadAt<0||Math.abs(roadAt-car.d)>=6){
    roadAt=car.d;
    const name=atlas&&$('cabNames').checked?atlas.street(car.route.at(car.d)):'';
    $('roadLabel').hidden=!name;
    if(name)set('roadName',name)
   }
   dashboard();
   const cost=performance.now()-start;
   if(dt&&dt<.18&&!car.paused)autoCost=.95*autoCost+.05*Math.min(42,cost);
   if($('cabQuality').value==='auto'&&quality===1&&autoCost>21){quality=.77;painted=false}
 }
 return {get active(){return root.open},open,tick}
}
