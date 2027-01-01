import './lib/leaflet.js';
import {leafletFollow} from './follow-view.js';
import {locateButton,positionZoom,positionLayer,locationPreview,imprecise,mapImprecise} from './map-position.js';
import {icon} from './icons.js';
import {local} from './realtime.js';
import {cityName,displayName,providers} from './regional.js';
import {hh,shortDay} from './enlace.js';
import {updateRow,minutes} from './link-live.js';
import {latLng,unpackPath,routeGeometry,mapTrips,findLive,vehicleFeed,matchFix,liveState,clockAt,atDistance} from './tracking.js';

const L=window.L,$=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const set=(id,html)=>{const el=$(id);if(el._markup!==html){el.innerHTML=html;el._markup=html}};
const clock=t=>hh(t)+':'+String(Math.floor((t%60+60)%60)).padStart(2,'0');
const code=r=>r.op==='rail'?r.code.split(' ').at(-1):r.code||'Bus';
const symbol=(r,n=18)=>icon(r.op==='rail'?'rail':'bus',n);
const place=s=>s.hub?'Vitoria-Gasteiz':cityName(s);
const journey=r=>place(r.stops[0])+' → '+place(r.stops.at(-1));
const chip=s=>`<span class="fix ${'gpsFix'}">${esc(s.label)}</span>`;
const tag=r=>`<span class="netTag ${r.op==='rail'?'train':''}">${symbol(r,16)}${esc(code(r))}</span>`;
const syncOps=['rail','siri','alavabus','pesa','la_union'];
const vg=[42.853,-2.678];
const region=[[42.52,-3.18],[43.44,-1.89]];
const towns=[['Vitoria-Gasteiz',42.846,-2.673],['Bilbao',43.264,-2.93],['Donostia',43.319,-1.982],['Pamplona',42.816,-1.645],['Arrasate',43.065,-2.49],['Miranda',42.686,-2.948],['Logroño',42.462,-2.447],['Eibar',43.184,-2.471],['Burgos',42.343,-3.698],['Tolosa',43.135,-2.074],['Irun',43.338,-1.789]];
export function networkMap({get,atlas}){
 const dialog=$('regionalMap'),panel=$('netPanel'),locations={},seen={};
 let map,base,dots,route,other,labels,day,rows=[],current=[],mode='all',timer,selected,following=false,minute=0,lastSync=0;
 let tracker,cancelLocation,pin,past,stops=[],lastPlace,liveUpdate=0,view,cluster=null;
 const visible=()=>dialog.open&&!document.hidden;
 const bounds=(box,maxZoom=12)=>map.fitBounds(box,{paddingTopLeft:[32,64],paddingBottomRight:[32,52],maxZoom,animate:false});
 function initialize(){
  map=L.map('geo',{zoomControl:false,zoomSnap:.25,minZoom:4,maxZoom:18,preferCanvas:true,attributionControl:false});
  L.control.zoom({position:'topright',zoomInTitle:'Acercar',zoomOutTitle:'Alejar'}).addTo(map);
  L.control.attribution({position:'bottomright',prefix:false}).addTo(map).addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors');
  base=L.layerGroup();
  for(const [key,color,weight] of [['roads','#35536b',2],['coast','#6fa4b8',3]]){
   L.polyline(atlas[key].map(v=>unpackPath(v).map(latLng)),{color,weight,interactive:false}).addTo(base)
  }
  for(const [name,lat,lon] of towns.slice(3))L.marker([lat,lon],{icon:L.divIcon({className:'town',html:name,iconAnchor:[50,0],iconSize:[100,24]}),interactive:false,keyboard:false,zIndexOffset:-5000}).addTo(base);
  base.addTo(map);
  const layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{referrerPolicy:'origin',maxZoom:18,keepBuffer:1,updateWhenIdle:true,maxNativeZoom:18});
  let failed=false;
  layer.on('loading',()=>failed=false).on('tileerror',()=>failed=true).on('load',()=>{
   if(!failed)base.remove();
   else base.addTo(map);
   $('netHelp').hidden=!failed;
   $('netHelp').textContent=failed?'Base local · faltan detalles del mapa':''
  }).addTo(map);
  labels=L.layerGroup().addTo(map);dots=L.layerGroup().addTo(map);route=L.layerGroup().addTo(map);other=L.layerGroup().addTo(map);
  tracker=leafletFollow(map);
  const mark=positionLayer(map,L,p=>locationPreview(p,following));
  cancelLocation=locateButton($('geo').parentElement,p=>{
   if(mapImprecise(p))return {text:'La ubicación es demasiado imprecisa para centrar el mapa',problem:true};
   if(following)follow(false);
   mark(p);
   map.setView([p.lat,p.lng],positionZoom(p),{animate:false});
   return imprecise(p)?'Ubicación aproximada':'Tu ubicación'
  });
  map.on('zoomend',()=>{if(!selected&&visible())markers()});
  new ResizeObserver(()=>{if(visible())map.invalidateSize({animate:false})}).observe($('geo'));
 }
 function grid(){
  const groups=[];
  for(const entry of current){
   const ll=latLng(entry.state.point),p=map.latLngToLayerPoint(ll);
   const target=groups.find(g=>g.p.distanceTo(p)<37);
   if(target)target.items.push(entry);
   else groups.push({p,ll,items:[entry]})
  }
  return groups
 }
 function vehicleIcon(trip,state,large=false){
  const n=large?44:32;
  return L.divIcon({className:'netIcon',iconSize:[n,n],html:`<span class="netPin ${trip.op==='rail'?'train':''} ${'gpsFix'}">${symbol(trip,large?24:18)}<i></i>${large?'':'<b>'+esc(code(trip))+'</b>'}</span>`})
 }
 function markers(){
  dots.clearLayers();labels.clearLayers();
  const grouped=grid();
  if(map.getZoom()>=7&&map.getZoom()<=10.5){
   const taken=[];
   for(const [name,lat,lon] of towns.slice(0,3)){
    const pt=map.latLngToLayerPoint([lat,lon]),width=12+name.length*7;
    const offsets=[[0,-34],[0,42],[width/2+27,0],[-width/2-27,0],[width/2+22,-24],[-width/2-22,-24]];
    for(const [dx,dy] of offsets){
     const x=pt.x+dx,y=pt.y+dy;
     const rect=map.getSize(),corner=map.layerPointToContainerPoint([x,y]);
     if(corner.x<width/2+4||corner.x>rect.x-width/2-4||corner.y<52||corner.y>rect.y-25||corner.x>rect.x-width/2-60&&corner.y<108)continue;
     if(grouped.some(({p})=>Math.abs(p.x-x)<width/2+19&&p.y-y<30&&p.y-y>-40)||taken.some(p=>Math.abs(p[0]-x)<103&&Math.abs(p[1]-y)<25))continue;
     L.marker([lat,lon],{icon:L.divIcon({className:'hubLabel',html:name,iconAnchor:[width/2-dx,11-dy],iconSize:[width,22]}),interactive:false,keyboard:false,zIndexOffset:-4000}).addTo(labels);
     taken.push([x,y]);break
    }
   }
  }
  for(const {ll,items} of grouped){
   const {trip,state}=items[0],n=items.length;
   const title=n>1?n+' vehículos · ampliar':providers[trip.op]+' '+code(trip)+' · '+journey(trip)+' · '+state.label;
   const marker=L.marker(ll,{icon:n>1?L.divIcon({className:'netIcon',html:`<span class="netCluster">${n}</span>`,iconSize:[37,37]}):vehicleIcon(trip,state),title,alt:title,keyboard:true}).addTo(dots);
   marker.on('click',()=>{
    if(n===1)return choose(trip);
    const box=L.latLngBounds(items.map(e=>latLng(e.state.point)));
    if(map.getZoom()<16&&box.getNorthEast().distanceTo(box.getSouthWest())>35)bounds(box,17);
    else{
     cluster=new Set(items.map(e=>e.trip.key));list();
     panel.scrollTop=0
    }
   })
  }
 }
 function list(){
  if(cluster&&!current.some(e=>cluster.has(e.trip.key)))cluster=null;
  const items=current.filter(e=>!cluster||cluster.has(e.trip.key));
  const n=items.length,newest=items.reduce((t,e)=>Math.max(t,e.state.gps.stamp),0);
  const loading=!rows.length&&Object.values(get().sources).includes('Consultando');
  set('netTotal',loading?'Cargando horarios…':`<strong>${n} localizados</strong><span>${n?'Última lectura · '+clock(local(newest).time):'Sin posiciones'}</span>`);
  const el=$('netList'),focused=document.activeElement?.dataset?.picktrip;
  const content=items.map(({trip:r,state:s})=>`<button class="netRow" data-picktrip="${esc(r.key)}">
   <span>${tag(r)}<small>${esc(providers[r.op])}</small>${chip(s)}</span>
   <strong>${esc(journey(r))}</strong>
   <span class="netNext"><span>${esc(displayName(r.stops[s.i]))}</span><b>${s.pending?'Horario · ':''}${hh(s.eta)}</b></span></button>`).join('');
  set('netList',(cluster?'<button class="text" data-ungroup>Mostrar todos los vehículos</button>':'')+(content||`<div class="netEmpty">${loading?'Preparando el mapa…':!rows.length?'No hay horarios disponibles para hoy.':mode!=='all'||$('netFind').value?'No hay posiciones recientes con ese filtro.':'No hay posiciones recientes. Puedes consultar los horarios.'}${loading?'':'<button class="secondary" data-board>Ver horarios</button>'}</div>`));
  if(focused&&document.activeElement.dataset?.picktrip!==focused)[...el.children].find(b=>b.dataset.picktrip===focused)?.focus({preventScroll:true});
 }
 function browse(force=false){
  const src=get(),today=local().day;
  const changed=day!==today||Object.keys(seen).length!==Object.keys(src.data).length||Object.keys(src.data).some(op=>seen[op]!==src.data[op]);
  if(changed){for(const k of Object.keys(seen))delete seen[k];Object.assign(seen,src.data);day=today;rows=mapTrips(src.data,day)}
  if(!changed&&!force&&Date.now()-liveUpdate<4000)return;
  current=findLive(rows,atlas,src.live,locations,mode,$('netFind').value.trim());
  current.sort((a,b)=>Number(a.state.pending)-Number(b.state.pending)||a.state.eta-b.state.eta||a.trip.key.localeCompare(b.trip.key));
  list();markers();liveUpdate=Date.now()
 }
 function fit(){
  follow(false);
  if(selected)bounds(selected.g.points.map(latLng),14);
  else bounds(current.length?current.map(c=>latLng(c.state.point)):region,12)
 }
 function follow(enable,zoom=false){
  following=enable&&!!selected&&!!pin;
  tracker.reset();$('centerTrip').hidden=!following;
  $('followNet').setAttribute('aria-pressed',String(following));
  set('followNet',icon('locate',17)+(following?'Siguiendo':'Seguir'));
  if(following&&pin){
   map.setView(pin.getLatLng(),zoom?Math.max(map.getZoom(),12):map.getZoom(),{animate:false});
   tracker.update(selected,pin.getLatLng())
  }
 }
 function jump(index){
  if(!selected)return;
  follow(false);
  const s=selected.trip.stops[index];
  map.setView(latLng(s),Math.max(map.getZoom(),14),{animate:false});
  stops[index].openPopup()
 }
 function drawRoute(){
  route.clearLayers();dots.clearLayers();labels.clearLayers();other.clearLayers();pin=null;lastPlace=null;
  const {trip:r,g}=selected,pts=g.points.map(latLng),line=r.op==='rail'?'#d7adff':'#54ddff';
  L.polyline(pts,{color:'#071526',opacity:.9,weight:8,interactive:false}).addTo(route);
  L.polyline(pts,{color:line,opacity:1,weight:4,interactive:false}).addTo(route);
  past=L.polyline([],{color:'#92abc4',weight:4,opacity:1,interactive:false}).addTo(route);
  stops=r.stops.map((s,i)=>{
   const stop=L.circleMarker(latLng(s),{radius:s.city||!i||i===r.stops.length-1?6:4,weight:2.5,color:'#102139',fillColor:'#fff',fillOpacity:1}).addTo(route);
   stop.bindPopup(`<strong>${esc(displayName(s))}</strong><br>Horario · ${hh(s.a)}${s.b!==s.a?' – '+hh(s.b):''}`);
   stop.on('click',()=>follow(false));
   return stop
  });
  const departure=r.stops.indexOf(r.home)===0,arrival=r.stops.indexOf(r.home)===r.stops.length-1;
  const via=!departure&&!arrival?'<p class="stopHome">'+esc(displayName(r.home))+' · '+hh(r.time)+'</p>':'';
  set('tripHeading',`<div>${tag(r)} ${esc(providers[r.op])} · ${shortDay(r.day)}</div><h3>${esc(journey(r))}</h3>${via}`);
  set('netStops',`<h4>Paradas · horario previsto</h4>`+r.stops.map((s,i)=>`<button class="netStation" data-visit="${i}"><i></i><span>${esc(displayName(s))}</span><time>${hh(i?s.a:s.b)}</time></button>`).join(''));
  $('itStart').textContent=hh(r.stops[0].b);
  $('itEnd').textContent=hh(r.stops.at(-1).a)
 }

 function display(){
  const {trip,g}=selected,now=Date.now()/1000;
  const r=updateRow(trip,get().live[trip.op],now);
  const moment=clockAt(trip.day,local(now));
  const s=liveState(r,g,moment,matchFix(r,locations,now),get().live[trip.op],now);
  $('netClock').textContent=clock(local(now).time);
  $('itTime').textContent='Ahora · '+hh(local(now).time);
  $('geoLegend').hidden=true;
  $('followNet').disabled=!s?.gps;
  if(!s?.gps){
   const label=!s?'Servicio cancelado':s.phase==='before'?'Salida programada':s.phase==='after'?'Fin del horario previsto':'Sin posición reciente';
   set('liveStep','<strong>'+label+'</strong>');
   set('netInfo',esc(g.source)+' · '+Math.round(g.total/1000)+' km aprox.<br>El trazado y las horas de paso son orientativos. No hay un vehículo localizado en este viaje.');
   if(following)follow(false);
   other.clearLayers();pin=null;lastPlace=null;past.setLatLngs([]);
   if(selected.cursor!==-1){
    selected.cursor=-1;
    stops.forEach((p,i)=>{
     p.setStyle({fillColor:'#fff'}).setRadius(trip.stops[i].city?6:4.5);
     $('netStops').children[i+1]?.classList.remove('here')
    })
   }
   return
  }
  const pos=latLng(s.point),u=trip.stops[s.i];
  const sig=s.label;
  if(!pin||pin.fix!==sig){
   other.clearLayers();pin=L.marker(pos,{title:journey(trip)+' · '+sig,icon:vehicleIcon(r,s,true),zIndexOffset:1000}).addTo(other);
   pin.fix=sig;pin.on('click',()=>follow(!following,true))
  }else pin.setLatLng(pos);
  if(following)tracker.update(selected,pos);
  if(!lastPlace||Math.abs(lastPlace.d-s.point.d)>4||lastPlace.i!==s.i){
   const pts=[];
   for(const p of g.points){if(p.d>=s.point.d)break;pts.push(latLng(p))}
   pts.push(latLng(atDistance(g,s.point.d)));
   past.setLatLngs(pts);
   lastPlace=s.point;lastPlace.i=s.i
  }
  const cursor=s.phase==='after'?-1:s.i;
  if(selected.cursor!==cursor){
   stops.forEach((p,i)=>{
    const selectedStop=i===cursor;
    p.setStyle({fillColor:selectedStop?'#51ffbc':i<s.i?'#a2b3c5':'#fff'}).setRadius(selectedStop?8:trip.stops[i].city?6:4.5);
    $('netStops').children[i+1].classList.toggle('here',selectedStop)
   });
   selected.cursor=cursor
  }
  const pct=Math.round(s.progress*100);
  const event=s.phase==='conditional'?'Salida bajo reserva':s.phase==='before'?'Salida':s.phase==='after'?'Llegada':Math.abs(g.at[s.i]-s.point.d)<35?'En parada':'Próxima parada';
  const adj=s.delay!=null?minutes(s.delay):'';
  set('liveStep',`<div>${chip(s)}<small>${s.pending?'Paso sin confirmar · ':adj?adj+' · ':''}${pct}% del recorrido</small></div>
    <div><small>${event}</small><b>${s.pending?'Horario · ':''}${hh(s.phase==='before'?s.start:s.eta)}</b></div><strong>${esc(displayName(u))}</strong>`);
  set('netInfo',`${esc(g.source)} · ${Math.round(g.total/1000)} km aprox.<br>`+
    `${esc(s.gps.source)} · ${s.gps.published?'publicación':'lectura'} ${clock(local(s.gps.stamp).time)}${s.pending?'. Sin una previsión de paso fiable.':'. Paso por horario'+(adj?' ajustado':'')+'.'}`+
    (r.notice?'<br>'+esc(r.notice):'')+'<br>'+esc(get().sources[r.op]||''));
 }
 function choose(row){
  // Drop observations attached to a board result. Re-evaluate against fresh feeds.
  const {delay,stamp,notice,cancelled,from,...trip}=row;
  const g=routeGeometry(trip,atlas);
  view=[map.getCenter(),map.getZoom(),panel.scrollTop];
  selected={trip,g};following=false;
  $('browseNet').hidden=true;$('netTrip').hidden=false;panel.scrollTop=0;
  $('frameNet').hidden=true;$('netAll').focus({preventScroll:true});
  drawRoute();fit();display()
 }
 function all(restore=false){
  selected=null;follow(false);
  $('frameNet').hidden=false;$('netTrip').hidden=true;$('browseNet').hidden=false;$('geoLegend').hidden=false;
  $('frameText').textContent='Toda la red';route.clearLayers();other.clearLayers();map.closePopup();
  if(restore&&view)map.setView(view[0],view[1],{animate:false});
  else bounds(region);
  browse(true);panel.scrollTop=restore&&view?view[2]:0;
  $('netClock').textContent=clock(local().time)
 }
 function poll(){
  if(!visible()||!map)return;
  if(Date.now()-lastSync>=20000&&navigator.onLine!==false){
   lastSync=Date.now();
   for(const op of syncOps)vehicleFeed(op).then(f=>{locations[op]=f;liveUpdate=0}).catch(()=>{})
  }
  if(selected)display();
  else{$('netClock').textContent=clock(local().time);browse()}
 }
 function filter(){
  cluster=null;panel.scrollTop=0;browse(true);
  if(current.length)fit();else bounds(region)
 }
 $('netType').onclick=e=>{
  const b=e.target.closest('[data-mode]');if(!b)return;
  mode=b.dataset.mode;
  for(const node of $('netType').children)node.setAttribute('aria-pressed',String(node===b));
  filter()
 };
 $('netFind').oninput=()=>{clearTimeout(minute);minute=setTimeout(()=>{if(visible()&&!selected)filter()},220)};
 $('netList').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if('board'in b.dataset)return dialog.close();
  if('ungroup'in b.dataset){cluster=null;return list()}
  const entry=current.find(v=>v.trip.key===b.dataset.picktrip);if(entry)choose(entry.trip)
 };
 $('netStops').onclick=e=>{const b=e.target.closest('[data-visit]');if(b)jump(+b.dataset.visit)};
 $('netAll').onclick=()=>all(true);
 $('followNet').onclick=()=>follow(!following,true);
 $('centerTrip').onclick=()=>tracker.center();
 $('centerVG').onclick=()=>{follow(false);map.setView(vg,12,{animate:false})};
 $('frameTrip').onclick=$('frameNet').onclick=fit;
 $('leaveNet').onclick=()=>dialog.close();
 dialog.onclose=()=>{cancelLocation?.();tracker?.reset();clearInterval(timer);clearTimeout(minute)};
 document.addEventListener('visibilitychange',()=>{if(!dialog.open)return;if(!document.hidden)poll()});
 window.addEventListener('online',()=>{lastSync=0;if(visible())poll()});
 return {async open(row){
  if(!map)initialize();
  map.invalidateSize();
  cluster=null;all();
  if(row)choose(row);
  poll();clearInterval(timer);timer=setInterval(poll,1000)
 }}
}
