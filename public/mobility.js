import {propImage} from './bizi-fleet.js';
import {cameraHTML} from './camera-images.js';
import {project} from './network.js';
import {icon,lineLabel,makeSprites} from './icons.js';
import {local} from './realtime.js';
import {mobilityQueue} from './requests.js';
import {fetchHealth,nearbyHealth,dutyLink,formatPhone} from './health-data.js';
import {nearbyServices} from './service-data.js';
import {CIVIC_CENTERS,civicOpenStatus,civicCardHTML} from './civic-data.js';
export const kinds={
 bike:['MugiBIKE','#82e9a1','Bicicletas eléctricas'],
 taxi:['Paradas de taxi','#ffda65','Puntos de recogida'],
 camera:['Cámaras de tráfico','#c0a3ff','Imágenes municipales'],
 parking:['Aparcamientos','#77bcff','Plazas libres'],
 cycling:['Vías ciclistas','#69eed3','Carriles y vías señalizadas'],
 secure:['VGbiziz','#8addff','Aparcabicis seguros'],
 traffic:['Tráfico por tramo','#ffa176','Mediciones de 15 min'],
 civic:['Centros cívicos','#43d9be','Horarios, bibliotecas y piscinas'],
 pharmacy:['Farmacias','#58e2b5','Farmacias oficiales'],
 dea:['DEA · Desfibriladores','#ff7c8a','Desfibriladores (112)'],
 services:['Servicios urbanos','#7cd2ff','Fuentes, aseos, PMR y recarga']
};
const kindIcon={pharmacy:'health',dea:'dea',services:'water',civic:'civic'};
const sources={
 bike:['MugiBIKE · Fifteen','https://mugibike.eus/es/'],
 taxi:['Taxis · Ayuntamiento de Vitoria-Gasteiz','https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=u_107ffc00_138d6267ccb__7fd7'],
 camera:['Cámaras · Ayuntamiento de Vitoria-Gasteiz','https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=u_664afc75_138db45b642__7ffd'],
 parking:['Aparcamientos · Ayuntamiento','https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=38d7c3f5_1212de88e95__7fda'],
 secure:['OpenStreetMap · ODbL','https://www.openstreetmap.org/copyright'],
 traffic:['Mediciones de tráfico · Ayuntamiento','https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=app_j34_0026'],
 civic:['Red de Centros Cívicos · Ayuntamiento de Vitoria-Gasteiz','https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=6179fc0c_1247a7bd387__7fdd'],
 pharmacy:['Directorio oficial · Open Data Euskadi',dutyLink('vg').url],
 dea:['Registro Vasco de DEA · Open Data Euskadi','https://opendata.euskadi.eus/catalogo/-/registro-vasco-de-desfibriladores/'],
 services:['Servicios urbanos · OpenStreetMap (ODbL)','https://www.openstreetmap.org/copyright']
};
const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const metric=(a,b)=>'<div class="metric"><span>'+a+'</span><b>'+b+'</b></div>';
const badge=(k,ico=kindIcon[k]||k)=>'<span class="pic" style="--c:'+kinds[k][1]+'">'+icon(ico,18)+'</span>';
const time=s=>new Date(s*1000).toLocaleTimeString('es-ES',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit'});
const now=()=>Date.now()/1000;
const metres=(pt,p)=>Math.round(Math.hypot(pt.x-p.x,pt.z-p.z));
const distance=d=>d>=1000?(d/1000).toFixed(1).replace('.',',')+' km':d+' m';
const clock=s=>s.slice(11,16);
const colorTraffic=n=>n==null?'#7488a1':n>=100?'#ff8a86':n>=30?'#ffce67':'#5bebce';
const baseTag=(k,title,ico=kindIcon[k]||k)=>'<div class="frow" style="color:color-mix(in srgb,'+kinds[k][1]+' 30%,#103849)">'+icon(ico,17)+esc(kinds[k][0])+'</div><h2>'+esc(title)+'</h2>';
const available=n=>Number.isInteger(n)&&n>=0;
const labelNumber=n=>available(n)?String(n):'—';
const plural=(n,one,many)=>labelNumber(n)+' '+(n===1?one:many);
const rowNum=(v,s)=>'<div><b>'+labelNumber(v)+'</b><small>'+s+'</small></div>';
const $=id=>document.getElementById(id);
function legible(arr,p){
 return (arr||[]).map(a=>[a,metres(a,p)]).sort((a,b)=>a[1]-b[1])
}
export function mobility(data,cam,dirty,onData){
 const civicPoints=CIVIC_CENTERS.map(c=>({id:c.id,kind:'civic',ico:'civic',name:c.name,eu:c.eu,x:c.x,z:c.z,street:c.address,sub:c.district+' · '+c.kindLabel,url:c.url,urlLabel:'Ficha oficial · Ayuntamiento',civic:c}));
 const points=[...data.points,...civicPoints],items=new Map(points.map(p=>[p.id,p])),on=new Set(),all=Object.groupBy(points,p=>p.kind),sprites=makeSprites();
 all.pharmacy=[];all.dea=[];all.services=[];all.civic=all.civic||civicPoints;
 let here=null,cache={},hits=[],links=[],lastFetch=0,lastTraffic=0,revision=0;
 let healthState='idle',servicesState='idle';
 async function ensureHealth(){
  if(healthState==='loading'||healthState==='ready')return;
  healthState='loading';update();
  try{
   const hd=await fetchHealth('vg');
   if(!hd?.rows)throw Error();
   const rows=nearbyHealth(hd,'vg',{x:0,z:0});
   for(const r of rows){
    const p=r.place,id='h-'+p.service;
    if(items.has(id))continue;
    const item={id,kind:r.kind,ico:p.ico,name:r.title||p.name,x:p.x,z:p.z,sub:p.sub,phone:p.phone||'',schedule:p.schedule||'',url:p.url,urlLabel:p.urlLabel,duty:p.duty,official:true};
    points.push(item);items.set(id,item);all[r.kind].push(item)
   }
   healthState='ready'
  }catch{healthState='error'}
  finally{update()}
 }
 async function ensureServices(){
  if(servicesState==='loading'||servicesState==='ready')return;
  servicesState='loading';update();
  try{
   const r=await fetch('/data/services-vg.json',{signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw Error();
   const rows=nearbyServices(await r.json(),'vg',{x:0,z:0});
   for(const row of rows){
    const p=row.place,id='sv-'+p.service;
    if(items.has(id))continue;
    const item={id,kind:'services',cat:row.kind,ico:p.ico,name:p.name,x:p.x,z:p.z,sub:p.sub||row.label,url:p.url,urlLabel:'Ficha en OpenStreetMap'};
    points.push(item);items.set(id,item);all.services.push(item)
   }
   servicesState='ready'
  }catch{servicesState='error'}
  finally{update()}
 }
 function current(p){
   const rec=cache[p.id];
   if(!rec)return null;
   const ttl=p.kind==='traffic'?2400:p.kind==='bike'?300:185;
   return now()-rec.stamp<=ttl&&now()-rec.stamp>=-60?rec:null
 }
 function stats(p){
  const c=current(p);
  switch(p.kind){
   case 'bike':return !c?'Sin lectura reciente':!c.rent?'Alquiler inactivo':plural(c.bikes,'bici','bicis')+' · '+plural(c.docks,'hueco','huecos');
   case 'parking':return !c?'Sin lectura reciente':plural(c.free,'plaza libre','plazas libres');
   case 'taxi':return p.street;
   case 'camera':return c?.down?'Sin conexión':'Cámara municipal';
   case 'secure':return p.cap?plural(p.cap,'plaza nominal','plazas nominales'):p.street;
   case 'traffic':return c?plural(c.volume,'vehículo','vehículos')+' · '+clock(c.start)+'–'+clock(c.end):'Sin lectura reciente';
   case 'civic':return civicOpenStatus(p.civic).label+' · '+p.civic.district;
   case 'pharmacy':case 'dea':case 'services':return p.sub||'';
   default:return ''
  }
 }
 function update(){
   for(let k in kinds){
    const button=$('mobList').querySelector('[data-mob-toggle="'+k+'"]');
    if(!button)continue;
    button.setAttribute('aria-checked',String(on.has(k)));
    const note=$('mobList').querySelector('[data-note="'+k+'"]'),pts=all[k]||[];
    let desc=({
      bike:pts.length+' estaciones',taxi:pts.length+' ubicaciones',camera:pts.length+' puntos de control',
      parking:pts.length+' parkings con ocupación',cycling:'Carriles y vías señalizadas',secure:pts.length+' aparcabicis seguros',traffic:pts.length+' tramos · cada 15 min',
      civic:pts.length+' centros · '+pts.filter(p=>civicOpenStatus(p.civic).state!=='closed').length+' abiertos ahora',
      pharmacy:healthState==='loading'?'Cargando farmacias…':healthState==='ready'?pts.length+' farmacias oficiales':'Open Data Euskadi · Activar',
      dea:healthState==='loading'?'Cargando DEA…':healthState==='ready'?pts.length+' desfibriladores':'Registro oficial · Activar',
      services:servicesState==='loading'?'Cargando servicios…':servicesState==='ready'?pts.length+' puntos útiles':'Fuentes, aseos, PMR y recarga'
    })[k];
    const valid=pts.map(current).filter(Boolean);
    if(k==='bike'&&valid.length===pts.length){
      const totalBikes=valid.reduce((n,r)=>n+(r.rent?r.bikes:0),0);
      desc=pts.length+' estaciones · '+plural(totalBikes,'bici','bicis')
    }
    if(k==='parking'&&valid.length===pts.length){
      const totalFree=valid.reduce((n,r)=>n+r.free,0);
      desc=totalFree.toLocaleString('es-ES')+(totalFree===1?' plaza libre':' plazas libres')
    }
    note.textContent=desc
   }
   $('mobNum').hidden=!on.size;$('mobNum').textContent=on.size;
   revision++;dirty();onData()
 }
 function layers(){
  $('mobList').innerHTML=Object.entries(kinds).map(([k,[name,c]])=>'<div class="route" style="--c:'+c+'"><button class="lineName" data-mob-list="'+k+'">'+badge(k)+'<span><b>'+name+'</b><small data-note="'+k+'"></small></span></button><button class="toggle" role="switch" aria-label="Mostrar '+name+'" aria-checked="false" data-mob-toggle="'+k+'"></button></div>').join('');
  update()
 }
 const fetchOne=mobilityQueue(readFeed);
 async function readFeed(key){
   try{
    const r=await fetch('/api/'+key,{signal:AbortSignal.timeout(11500)});
    if(!r.ok)return;
    const j=await r.json(),stamp=now();
    if(j.error||!((key==='bikes'?j.data?.stations:key==='parking'?j:j.features)?.length))return false;
    if(key==='bikes'){
     for(let s of j.data.stations){
       if(!items.has(s.station_id)||!available(s.num_bikes_available)||!available(s.num_docks_available))continue;
       cache[s.station_id]={stamp:Math.min(s.last_reported||j.last_updated,j.last_updated),bikes:s.num_bikes_available,docks:s.num_docks_available,rent:!!s.is_renting&&!!s.is_installed,back:!!s.is_returning&&!!s.is_installed}
     }
    }else if(key==='parking'){
     for(let p of j){
       if(!/^\d+$/.test(p.plazas_libres)||!/^\d+$/.test(p.plazas_totales)||+p.plazas_libres>+p.plazas_totales)continue;
       cache['pk'+p.id]={stamp,free:+p.plazas_libres,total:+p.plazas_totales}
     }
    }else if(key==='traffic'){
     const n=local(stamp);
     for(const f of j.features){
       if(!items.has('tr'+f.id))continue;
       const p=f.properties;
       const lag=(Date.parse(n.day.slice(0,4)+'-'+n.day.slice(4,6)+'-'+n.day.slice(6)+'T00:00:00Z')-Date.parse(p.endDate+'Z'))/1000+n.time;
       if(p.volume<0||!Number.isFinite(p.volume))continue;
       cache['tr'+f.id]={stamp:stamp-lag,volume:p.volume,occupancy:p.occupancy,start:p.startDate,end:p.endDate}
     }
    }else if(key==='cameras'){
     for(let f of j.features)cache[f.id]={stamp,down:f.properties.commStatusCode!=='Conectado'}
    }
    return true
   }catch{return false}
   finally{update()}
 }
 function tick(){
   if(now()-lastFetch>=60){
     lastFetch=now();fetchOne('bikes');fetchOne('parking');
     if(on.has('camera'))fetchOne('cameras');
   }
   if(on.has('traffic')&&now()-lastTraffic>=290){lastTraffic=now();fetchOne('traffic')}
 }
 function enable(k,v=true){
   if(v)on.add(k);else on.delete(k);
   if(v&&k==='camera')fetchOne('cameras');
   if(v&&(k==='pharmacy'||k==='dea'))ensureHealth();
   if(v&&k==='services')ensureServices();
   tick();update()
 }
 function rows(arr,origin=null,limit=120){
   const list=origin?legible(arr,origin):arr.map(p=>[p,null]);
   return list.slice(0,limit).map(([p,d])=>'<button class="entry" data-place="'+esc(p.id)+'">'+badge(p.kind,p.ico||kindIcon[p.kind]||p.kind)+'<span>'+esc(p.name)+'<small>'+esc(stats(p))+'</small></span>'+(d==null?icon('right',15):'<strong>'+distance(d)+'</strong>')+'</button>').join('')
 }
 function search(q){
  if(!q)return '';
  const matches=points.filter(p=>p.kind!=='civic'&&clean(p.name+' '+(p.eu||'')+' '+(p.street||'')+' '+(p.sub||'')+' '+kinds[p.kind][0]+' '+kinds[p.kind][2]+' '+({bike:'bici bicicleta alquiler mugibike',parking:'parking coche',taxi:'taxis',secure:'bicis guardar',camera:'camara camaras trafico',pharmacy:'farmacia farmacias guardia salud',dea:'desfibrilador dea 112 emergencia',services:'aseo baño fuente agua ascensor pmr recarga'}[p.kind]||'')).includes(q));
  return rows(matches,null,50)
 }
 function nearby(p){
   const closest=['bike','taxi','camera','parking','secure'].flatMap(k=>legible(all[k],p).filter(a=>a[0].id!==p.id&&a[1]<550).slice(0,1).map(a=>a[0]));
   return closest.length?'<h3>Movilidad cercana</h3>'+rows(closest,p,5):''
 }
 function stationRows(pt,stops,trips,t,board,sim){
   let info='<h3>Transporte cercano</h3><small>Distancias en línea recta · '+(sim?'horario simulado':'próximos pasos')+'</small>';
   const near=legible(Object.values(stops),pt).filter(([a,d])=>d<850);
   let count=0;
   for(const [s,d] of near){
     const first=board(trips,s.id,t)[0];if(!first)continue;
     const duration=Math.max(0,Math.ceil((first.eta-t)/60));
     info+='<button class="nearby" data-sid="'+esc(s.id)+'"><span>'+esc(s.name)+'<small>'+esc(lineLabel(first.t.k)+' · '+first.t.dest)+' · '+(duration?duration+' min':'Ahora')+'</small></span>'+distance(d)+'</button>';
     if(++count===4)break;
   }
   return count?info:''
 }
 function panel(pick,stops,trips,t,board,sim){
   let body='',head='';
   const base=here||{x:cam.target.x,z:cam.target.z};
   if(pick.list){
     const k=pick.list;
     if(k==='near'){
      head='<div class="frow">'+icon('locate',16)+' Movilidad</div><h2>'+(here?'Cerca de mí':'Cerca del centro del mapa')+'</h2>';
      body=stationRows(base,stops,trips,t,board,sim)+'<h3>Servicios próximos</h3>'+rows(points.filter(p=>p.kind!=='traffic'),base,14)
     }else{
      if(k==='pharmacy'||k==='dea')ensureHealth();
      if(k==='services')ensureServices();
      head=baseTag(k,kinds[k][2]);
      if(k==='cycling')body='<p>Se muestran en turquesa las vías ciclistas y los itinerarios señalizados de OpenStreetMap. Acerca el mapa para distinguir los tramos.</p><button class="action" data-mob-list="bike">Estaciones MugiBIKE</button>';
      else{
       if(k==='traffic')body+='<small>Volumen medido en 15 minutos. Turquesa indica menos de 30 vehículos, amarillo de 30 a 99 y coral 100 o más. El gris indica que falta una lectura reciente.</small>';
       if(k==='taxi')body+='<small>Ubicaciones de OpenStreetMap. La disponibilidad de taxis no se publica aquí.</small>';
       if(k==='bike'||k==='parking')body+='<small>Disponibilidad actual publicada por la fuente.</small>';
       if(k==='civic')body+='<small>Red de Centros Cívicos y polideportivos municipales de Vitoria-Gasteiz · Horarios públicos 2027 (general, bibliotecas, piscinas y OAC).</small>';
       if(k==='pharmacy')body+='<small>Directorio oficial de farmacias. <a href="'+esc(dutyLink('vg').url)+'" target="_blank" rel="noopener noreferrer">'+esc(dutyLink('vg').label)+' ↗</a></small>';
       if(k==='dea')body+='<small>En emergencia llama al <a href="tel:112">112</a>. Registro Vasco de DEA (actualización mensual).</small>';
       if(k==='services')body+='<small>Fuentes de agua, aseos públicos, ascensores, plazas PMR y puntos de recarga (OpenStreetMap).</small>';
       const loading=(k==='pharmacy'||k==='dea')&&healthState==='loading'||k==='services'&&servicesState==='loading';
       body+='<h3>'+(here?'Desde tu posición':'Desde el centro del mapa')+'</h3><small>Distancias en línea recta</small>'+(loading?'<p class="fine">Cargando puntos en el mapa…</p>':rows(all[k],base))
      }
     }
     return {head,body}
   }
   const p=items.get(pick.place),c=current(p),k=p.kind;
   head=k==='civic'
    ?'<div class="frow" style="color:#0c665a">'+icon('civic',18)+esc(p.civic.kindLabel)+'</div><h2>'+esc(p.civic.name)+'</h2>'
    :baseTag(k,p.name,p.ico||kindIcon[k]||k);
   if(p.eu&&p.eu!==p.name)head+='<small>'+esc(p.eu)+'</small>';
   if(k==='civic'){
     body+=civicCardHTML(p.civic)+'<!--go-->';
   }else if(k==='bike'){
     body+='<div class="availability">'+rowNum(c?.bikes,'Bicis disponibles')+rowNum(c?.docks,'Huecos libres')+'</div>';
     body+=c?'<small>Lectura real de las '+time(c.stamp)+'</small>':'<p>Sin lectura reciente. Consulta MugiBIKE antes de ir.</p>';
     if(c&&(!c.rent||!c.back))body+='<p class="warn">'+(!c.rent?'Alquiler desactivado. ':'')+(!c.back?'Devolución desactivada.':'')+'</p>';
     if(c&&c.bikes+c.docks>p.capacity)body+='<p class="warn">La suma de bicis y huecos supera la capacidad nominal. Confirma la cifra en la aplicación.</p>';
     body+=metric('Carga eléctrica',p.charge?'Sí':'No')+metric('Capacidad nominal',plural(p.capacity,'plaza','plazas'));
     if(c&&(!c.bikes||!c.docks||!c.rent||!c.back)){
       const needBike=!c.bikes||!c.rent;
       const options=all.bike.filter(a=>a!==p&&(needBike?(current(a)?.rent&&current(a)?.bikes>0):(current(a)?.back&&current(a)?.docks>0)));
       if(options.length)body+='<h3>'+(needBike?'Alternativa con bicicletas':'Alternativa con huecos')+'</h3>'+rows(options,p,1);
     }
   }else if(k==='taxi'){
     body+='<p>'+esc(p.street)+' · Ubicación de referencia de OpenStreetMap. Las centrales pueden confirmar la disponibilidad.</p><a class="phone" href="tel:+34945273500">Radio Taxi Gasteiz <b>945 27 35 00</b></a><a class="phone" href="tel:+34945272000">Grupo Celedón <b>945 27 20 00</b></a>';
   }else if(k==='camera'){
     body+=cameraHTML(p);
     if(c?.down)body+='<p class="warn">La cámara figura como desconectada.</p>'
   }else if(k==='parking'){
     body+='<div class="availability">'+rowNum(c?.free,'Plazas libres')+rowNum(c?.total,'Plazas de rotación')+'</div><small>'+(c?'Consulta a las '+time(c.stamp)+'. La ocupación municipal es orientativa.':'Sin lectura reciente.')+'</small>'
   }else if(k==='secure'){
     body+='<p>'+esc(p.street)+'</p>'+metric('Capacidad indicada',p.cap?plural(p.cap,'plaza','plazas'):'Sin dato')+'<small>Sin información de ocupación.</small>'
   }else if(k==='traffic'){
     body+=c?metric('Medición',clock(c.start)+' – '+clock(c.end))+metric('Volumen',plural(c.volume,'vehículo','vehículos'))+metric('Ocupación del sensor',Number(c.occupancy).toFixed(1)+' %'):'<p>Sin mediciones recientes en este tramo.</p>'
   }else if(k==='pharmacy'){
     body+='<p>'+esc(p.sub||'Farmacia oficial en Vitoria-Gasteiz')+'</p>';
     if(p.phone)body+='<a class="phone" href="tel:'+esc(p.phone)+'">Llamar a la farmacia <b>'+esc(formatPhone(p.phone))+'</b></a>';
   }else if(k==='dea'){
     body+='<p>'+esc(p.sub||'Punto con desfibrilador registrado')+'</p><p class="warn">En emergencia llama al <a href="tel:112">112</a>. Registro Vasco de DEA (actualización mensual).</p>';
   }else if(k==='services'){
     body+='<p>'+esc(p.sub||'Servicio urbano · OpenStreetMap')+'</p>';
   }
   if(k!=='civic'){
     const [label,url]=p.url?[p.urlLabel||sources[k][0],p.url]:sources[k];
     body+='<a class="source" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';
   }
   body+=stationRows(p,stops,trips,t,board,sim)+nearby(p);
   return {head,body}
 }
 function mapLines(ctx){
   links=[];
   const layer=(path,color,width,point)=>{
     ctx.beginPath();let prev;
     for(let [x,z] of path){
       const p=cam.project(x,z,.6);
       if(!prev||!prev.s||!p.s)ctx.moveTo(p.x,p.y);
       else{ctx.lineTo(p.x,p.y);if(point)links.push([prev,p,point])}
       prev=p
     }
     ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
   };
   if(on.has('cycling')){
    for(let points of data.cycling){
      const path=[];for(let j=0;j<points.length;j+=2)path.push([points[j],points[j+1]]);
      layer(path,'#56eac5ca',cam.ppm>.65?3:1.75)
    }
   }
   if(on.has('traffic'))for(let p of all.traffic)layer(p.line,colorTraffic(current(p)?.volume),5,p);
 }
 function draw(ctx,boxes,sel){
   hits=[];
   const active=points.filter(p=>on.has(p.kind)&&p.kind!=='traffic').sort((a,b)=>a.id===sel?.place?-1:b.id===sel?.place?1:Number(b.kind===sel?.list)-Number(a.kind===sel?.list));
   const small=innerWidth<761;
   for(let p of active){
     const pt=cam.project(p.x,p.z,1);
     if(!pt.s||pt.x<0||pt.y<0||pt.x>innerWidth||pt.y>innerHeight)continue;
     const currentItem=sel?.place===p.id;
     let c=kinds[p.kind][1],r=currentItem?17:small?11:13;
     const st=current(p),value=p.kind==='bike'?st?.bikes:p.kind==='parking'?st?.free:null;
     let tag=available(value)?String(value):'',extra=tag?tag.length*7+6:0;
     const w=2*r+extra,h=r*2;
     let x=pt.x,y=pt.y,ok=false;
     for(let [dx,dy] of [[0,0],[0,-h-4],[0,h+4],[-w,0],[w,0],[w*.67,-h],[w*.67,h],[-w*.67,-h],[-w*.67,h]]){
       x=Math.round(pt.x+dx);y=Math.round(pt.y+dy);
       if(x-w/2<1||x+w/2>innerWidth||y-r<1||y+r>innerHeight)continue;
       if(!boxes.some(([a,b,sw,sh])=>x-w/2<a+sw+2&&x+w/2>a-2&&y-r<b+sh+2&&y+r>b-2)){ok=true;break}
     }
     if(!ok){
       x=pt.x;y=pt.y;
       ctx.fillStyle=c;ctx.strokeStyle='#071525';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,4.2,0,Math.PI*2);ctx.fill();ctx.stroke();
       hits.push({x,y,w:12,h:12,place:p.id});continue
     }
     ctx.strokeStyle=c;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(pt.x,pt.y);ctx.lineTo(x,y);ctx.stroke();
     if(Math.hypot(x-pt.x,y-pt.y)>12){ctx.beginPath();ctx.arc(pt.x,pt.y,3,0,7);ctx.fillStyle=c;ctx.fill()}
     ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x-w/2,y-r,w,h,r*.7);ctx.fill();
     ctx.strokeStyle=currentItem?'#fff':'#0a1a2e';ctx.lineWidth=currentItem?3:2;ctx.stroke();
     const img=sprites[p.ico||kindIcon[p.kind]||p.kind],s=small?15:18;
     if(p.kind==='taxi'||p.kind==='bike')ctx.drawImage(propImage('icon-'+p.kind),x-extra/2-r*1.23,y-r*.87,2.46*r,1.76*r);
     else if(img?.complete&&img.naturalWidth)ctx.drawImage(img,x-extra/2-s/2,y-s/2,s,s);
     if(tag){ctx.font='800 12px Manrope';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#07182a';ctx.fillText(tag,x+r-2,y+.5)}
     hits.push({x,y,w,h,place:p.id});boxes.push([x-w/2-2,y-r-2,w+4,h+4])
   }
 }
 function hit(x,y){
   const b=hits.find(v=>Math.abs(x-v.x)<v.w/2+2&&Math.abs(y-v.y)<v.h/2+2);
   if(b)return b;
   for(let [a,c,p] of links){
     const dx=c.x-a.x,dy=c.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));
     if(Math.hypot(a.x+t*dx-x,a.y+t*dy-y)<7)return {place:p.id}
   }
 }
 function setLocation(coords){
  const [x,z]=project(coords.longitude,coords.latitude);
  if(Math.abs(x)>7240||Math.abs(z)>5200){here=null;return false}
  here={x,z,accuracy:Number.isFinite(coords.accuracy)?coords.accuracy:0};return true
 }
 return {items,current,layers,enable,on,tick,rows,search,panel,nearby,stats,mapLines,draw,hit,setLocation,get here(){return here},get revision(){return revision}}
}
