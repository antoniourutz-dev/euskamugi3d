import {operatorLive,updateRow,eta,planTime,status} from './link-live.js';
import {local,board} from './realtime.js';
import {esc,central,train} from './directory.js';
import {icon,lineLabel} from './icons.js';
import {noteOf} from './place-notes.js';
import {civicCardHTML} from './civic-data.js';
const busSite='https://www.vitoria-gasteiz.org/wb021/was/we001Action.do?accion=cuadroMando&accionWe001=ficha&claveArea=1&claveTema=259&idioma=es';
const railSite='https://www.adif.es/w/11208-vitoria-gasteiz';
const airport='https://www.aena.es/es/vitoria/como-llegar/autobus.html';
const access=(text,target)=>'<a class="source" href="'+esc(target)+'" target="_blank" rel="noopener noreferrer">'+text+' ↗</a>';
const pickSpot=p=>'<button class="nearby" data-spot="'+p.id+'">'+icon(p.ico,18)+'<span>'+p.name+'<small>'+p.sub+'</small></span>'+icon('right',14)+'</button>';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const routeButtons=()=>'<div class="goBar"><button data-go="b">'+icon('directions',17)+'Cómo llegar</button><button data-go="a">Desde aquí</button></div>';
export function interchange({hm,refresh}){
 const cache={},inflight=new Set();
 let dir='salidas',expanded=false,railFeed,asked=0;
 async function live(){
  if(Date.now()-asked<30000)return;
  asked=Date.now();
  try{railFeed=await operatorLive('rail')}catch{railFeed=null}
  refresh()
 }
 function reset(){dir='salidas';expanded=false}
 async function fetchBoard(id){
  const day=local().day,isBus=id==='coach',key=isBus?id+dir:id;
  if(inflight.has(key))return;
  const saved=cache[key];
  if(saved&&saved.day===day&&Date.now()-saved.fetched<(isBus||!saved.data?60000:3600000))return;
  inflight.add(key);
  let data;
  try{
   if(isBus){
    const r=await fetch('/api/interurban/'+dir,{signal:AbortSignal.timeout(11500)});
    if(!r.ok)throw Error();
    data=await r.json();if(!Array.isArray(data))data=null
   }else{
    data=await new Promise(resolve=>{
     const worker=new Worker('/rail.js',{type:'module'});
     const finish=x=>{clearTimeout(timer);worker.terminate();resolve(x)};
     const timer=setTimeout(()=>finish(null),22500);
     worker.onmessage=e=>finish(e.data);worker.onerror=()=>finish(null);worker.postMessage(day)
    })
   }
  }catch{data=null}
  cache[key]={data,day,fetched:Date.now()};inflight.delete(key);refresh();
 }
 function display(p){
   const {day,time}=local();
   const isBus=p.id==='coach',entry=cache[isBus?p.id+dir:p.id],departure=dir==='salidas';
   fetchBoard(p.id);if(!isBus)live();
   let body='<div class="boardTabs">'+['salidas','llegadas'].map((key,i)=>'<button data-board="'+key+'" aria-pressed="'+(dir===key)+'">'+(i?'Llegadas':'Salidas')+'</button>').join('')+'</div>';
   const rows=(isBus?entry?.data:entry?.data?.[dir])?.map(r=>isBus?r:updateRow(r,railFeed)).filter(r=>r.day===day&&eta(r)>=time-45).sort((a,b)=>eta(a)-eta(b));
   if(!entry||entry.day!==day)body+='<p>Consultando horarios…</p>';
   else if(!rows)body+='<p>Sin conexión con la estación. Consulta el panel oficial.</p>';
   else{
    body+='<small>'+(isBus?'Previsión municipal':'Renfe · Horario y ajustes disponibles')+' · Hoy, hora real</small>';
    if(!rows.length)body+='<p>Sin más horarios publicados para hoy.</p>';
    for(let r of rows.slice(0,expanded?20:5)){
      const extra=isBus?'':' · '+status(r)+(r.from?' desde '+r.from:'')+(r.delay?' · Prev. '+hm(eta(r)):'');
      body+='<button '+(r.cancelled?'disabled ':'')+'class="rowTime" data-connection="'+planTime(r)+'" data-dir="'+dir+'" title="'+(departure?'Llegar 15 minutos antes':'Salir desde la estación')+'"><b>'+hm(r.time)+'</b><span>'+esc(r.name)+'<small>'+esc(r.info+extra)+'</small></span>'+icon('directions',17)+'</button>'
    }
    if(rows.length>5)body+='<button class="plain" data-more-board="1">'+(expanded?'Ver menos':'Ver más horarios')+'</button>';
    if(rows.length)body+='<p class="hint">'+(departure?'Elige una salida para llegar con 15 min de margen.':'Elige una llegada para continuar desde la estación.')+' Confirma el servicio con el operador.</p>';
   }
   return body+'<a class="regionalLink" href="/conexiones.html?modo='+(isBus?'all':'rail')+'&amp;sentido='+dir+'">'+icon('swap',17)+'Abrir Conexiones</a>'+access(isBus?'Estación de autobuses · Ayuntamiento':'Llegadas, salidas y vías · Adif',isBus?busSite:railSite)
 }
 function panel(p,{mob,net,trips,now,sim}){
   const air=p.id==='air';
   const note=noteOf(p.id);
   const head=p.civic
    ?'<div class="frow">'+icon('civic',18)+esc(p.civic.kindLabel)+'</div><h2>'+esc(p.civic.name)+'</h2>'+(p.civic.eu?'<small>'+esc(p.civic.eu)+'</small>':'')
    :'<div class="frow">'+icon(p.ico,18)+(p.hub?'Conexión interurbana':note?'Lugar emblemático':p.addresses?'Calle':'Destino')+'</div><h2>'+esc(p.name)+'</h2><small>'+esc(p.sub)+'</small>';
   let body=p.civic
    ?civicCardHTML(p.civic)+routeButtons()
    :(note?'<p class="placeNote">'+esc(note)+'</p>':'')+(air?'':routeButtons());
   if(p.id==='coach'||p.id==='rail')body+=display(p);
   if(air||p.id==='coach'){
    body+='<h3>Autobús del aeropuerto</h3><p>La Unión ajusta las salidas a los vuelos. Aena indica unos 15 min entre la estación y Foronda. Confirma la hora antes de salir.</p>'+access('Conexión con Foronda · Aena',airport);
    if(air)body+='<h3>Enlace urbano</h3><p>Planifica el tramo urbano hasta la estación de autobuses. El trayecto al aeropuerto se consulta por separado.</p>'+pickSpot(central);
    else body+='<button class="nearby" data-spot="air">'+icon('plane',18)+'Aeropuerto de Foronda'+icon('right',14)+'</button>'
   }
   if(!air){
    const near=Object.values(net.stops).filter(s=>dist(s,p)<850).sort((a,b)=>dist(p,a)-dist(p,b));
    let shows=[],modes=new Set();
    for(let s of near){
     const n=board(trips,s.id,now)[0];if(!n)continue;
     const key=n.t.k+' '+n.t.dest;
     if(modes.has(key))continue;modes.add(key);
     const eta=Math.max(0,Math.ceil((n.eta-now)/60));
     shows.push('<button class="entry" data-sid="'+esc(s.id)+'"><span class="stopBlock">'+esc(s.name)+'<small>'+Math.round(dist(p,s))+' m · '+esc(lineLabel(n.t.k))+' → '+esc(n.t.dest)+'</small></span><strong>'+(eta>=60?hm(n.eta):eta?eta+' min':'Ahora')+'</strong></button>');
     if(shows.length===5)break
    }
    if(shows.length)body+='<h3>Conexiones urbanas</h3><small>En línea recta · '+(sim?'Simulación':'Próximos pasos')+'</small>'+shows.join('');
    if(p.id==='rail'||p.id==='coach')body+='<button class="action" data-link-station="'+(p.id==='rail'?'coach':'rail')+'">'+icon('directions',17)+'Ir a la estación de '+(p.id==='rail'?'autobuses':'tren')+'</button>';
    body+=mob.nearby(p)
   }
   return {head,body}
 }
 function nearby(s){return [train,central].filter(p=>dist(s,p)<435).map(p=>pickSpot(p)).join('')}
 return {panel,reset,nearby,tab(k){dir=k;expanded=false;refresh()},more(){expanded=!expanded;refresh()}}
}

