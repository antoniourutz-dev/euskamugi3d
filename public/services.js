import {categories,nearbyServices,serviceResults} from './service-data.js';
import {healthCategories,nearbyHealth,fetchHealth,dutyLink,formatPhone} from './health-data.js';
import {esc} from './directory.js';
import {icon} from './icons.js';
import {centres,town,townCentre} from './territory.js';
import {distance} from './zone-data.js';

const allCategories={...healthCategories,...categories};
const indexes=new Map();
async function index(c){
 if(indexes.has(c))return indexes.get(c);
 const r=await fetch('/data/services-'+c+'.json');
 if(!r.ok)throw Error('Índice no disponible');
 const data=await r.json();
 indexes.set(c,data);
 return data
}
export function services({city,anchor,view,plan,initialKind='',showLayer=null}){
 if(document.getElementById('cityServices'))return;
 const point=anchor&&town(anchor.x,anchor.z)===city?anchor:townCentre(city);
 const duty=dutyLink(city);
 const dlg=document.createElement('dialog');
 dlg.id='cityServices';dlg.setAttribute('aria-labelledby','svcTitle');
 dlg.innerHTML='<header><div><small>'+esc(centres[city].label)+' y alrededores</small>'+
  '<h2 id="svcTitle">Servicios cercanos</h2></div><button type="button" aria-label="Cerrar servicios" data-close autofocus>×</button></header>'+
  '<p class="svcOrigin">Distancias en línea recta desde <strong>'+esc(point.name||'el centro del mapa')+'</strong></p>'+
  '<div class="svcControls" hidden><div class="svcKinds" role="group" aria-label="Tipo de servicio"></div>'+
  (showLayer?'<button type="button" class="wxOpenBtn" data-map-layer>'+icon('layers',17)+'<span>Ver como capa en el mapa</span></button>':'')+
  '<input type="search" placeholder="Buscar por calle, DEA, farmacia o servicio" aria-label="Buscar por calle o servicio" autocomplete="off">'+
  '<label><input type="checkbox"> Solo con acceso en silla de ruedas indicado</label></div>'+
  '<p role="status" aria-live="polite">Buscando servicios…</p><div class="svcBanner" hidden></div><div class="svcList" tabindex="0" role="region" aria-label="Resultados cercanos"></div>'+
  '<footer>Datos orientativos, sin disponibilidad en directo. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap · ODbL</a><span></span></footer>';
 document.body.append(dlg);
 const $=q=>dlg.querySelector(q),list=$('.svcList'),status=$('[role=status]'),banner=$('.svcBanner'),search=$('[type=search]'),chair=$('[type=checkbox]');
 let osmRows=[],healthRows=[],rows=[],results=[],kind=Object.hasOwn(allCategories,initialKind)?initialKind:'',limit=8,healthState='loading',osmAsOf='',healthAsOf='';
 dlg.onclose=()=>dlg.remove();
 dlg.addEventListener('keydown',e=>e.stopPropagation());
 dlg.showModal();
 function updateKinds(){
  const available=new Set(rows.map(r=>r.kind));
  if(healthState==='loading'){available.add('dea');available.add('pharmacy')}
  $('.svcKinds').innerHTML=[['',['Cerca','','locate']],...Object.entries(allCategories).filter(([k])=>available.has(k))]
   .map(([k,[text,,ico]])=>'<button type="button" data-kind="'+k+'" aria-pressed="'+String(kind===k)+'">'+icon(ico,19)+text+'</button>').join('');
  $('label').hidden=!rows.some(r=>r.chair===1)||kind==='dea'||kind==='pharmacy';
  const parts=[];
  if(osmAsOf)parts.push(osmAsOf.split('-').reverse().join('/'));
  if(healthRows.length)parts.push('DEA y farmacias · Open Data Euskadi'+(healthAsOf?' ('+healthAsOf.split('-').reverse().join('/')+')':''));
  $('footer span').textContent=parts.length?' · '+parts.join(' · '):''
 }
 function updateBanner(){
  const layerBtn=$('[data-map-layer] span');
  if(layerBtn){
   layerBtn.textContent=kind==='pharmacy'?'Ver farmacias como capa en el mapa':kind==='dea'?'Ver desfibriladores (DEA) como capa en el mapa':kind&&categories[kind]?'Ver '+categories[kind][0].toLowerCase()+' como capa en el mapa':'Activar capa de servicios en el mapa'
  }
  if(kind==='dea'){
   banner.hidden=false;
   banner.innerHTML='<span>'+icon('dea',17)+' En emergencia llama al <a href="tel:112">112</a>. Registro Vasco de DEA (actualización mensual, Dpto. de Salud).</span>'
  }else if(kind==='pharmacy'){
   banner.hidden=false;
   banner.innerHTML='<span>'+icon('health',17)+' Directorio oficial de Open Data Euskadi. Los turnos de guardia se consultan en el colegio provincial: <a href="'+esc(duty.url)+'" target="_blank" rel="noopener noreferrer">'+esc(duty.label)+' ↗</a></span>'
  }else{
   banner.hidden=true;banner.replaceChildren()
  }
 }
 function display(more=false,keepScroll=false){
  if(!more&&!keepScroll){limit=8;list.scrollTop=0}
  const keys=$('.svcKinds').children;
  for(const key of keys)key.setAttribute('aria-pressed',String(kind===key.dataset.kind));
  $('label').hidden=!rows.some(r=>r.chair===1)||kind==='dea'||kind==='pharmacy';
  updateBanner();
  if((kind==='dea'||kind==='pharmacy')&&healthState==='loading'){
   status.textContent='Consultando datos oficiales de Salud (Open Data Euskadi)…';
   list.replaceChildren();return
  }
  const chairOnly=!$('label').hidden&&chair.checked;
  results=serviceResults(rows,kind,search.value,chairOnly);
  if((kind==='dea'||kind==='pharmacy')&&!results.length&&healthState==='error'){
   status.textContent='No se ha podido consultar el registro oficial de Salud en este momento.';
   list.innerHTML='<button type="button" data-retry>Volver a intentar</button>';return
  }
  status.textContent=!results.length?'Sin coincidencias en esta zona.':
   !kind&&!search.value.trim()?'El más cercano de cada tipo':results.length===1?'1 resultado':results.length+' resultados por distancia';
  if(!results.length){list.innerHTML='<button type="button" data-clear-filters>Quitar filtros</button>';return}
  list.innerHTML=results.slice(0,limit).map(({place:p,meters,title,label},i)=>{
   const extLabel=p.urlLabel||'Ficha en OpenStreetMap';
   const phoneBtn=p.phone?'<a href="tel:'+esc(p.phone)+'" aria-label="Llamar a '+esc(p.name)+' · '+esc(formatPhone(p.phone))+'" title="Llamar · '+esc(formatPhone(p.phone))+'">'+icon('phone',18)+'</a>':'';
   return '<article><div class="svcTitle"><span>'+icon(p.ico,21)+'</span><div><h3>'+esc(label)+'</h3>'+
    (title?'<p>'+esc(title)+'</p>':'')+'</div><strong>'+distance(meters)+'</strong></div>'+
    (p.sub?'<small>'+esc(p.sub)+'</small>':'')+
    '<div class="svcActions'+(p.phone?' hasPhone':'')+'"><button type="button" data-view="'+i+'" aria-label="Ver en mapa · '+esc(p.name)+' · '+distance(meters)+'">'+icon('pin',16)+'Ver en mapa</button>'+
    '<button type="button" data-plan="'+i+'" aria-label="Cómo llegar · '+esc(p.name)+' · '+distance(meters)+'">'+icon('directions',17)+'Cómo llegar</button>'+
    phoneBtn+
    '<a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(extLabel+' · '+p.name)+'" title="'+esc(extLabel)+'">'+icon('info',19)+'</a></div></article>'
  }).join('')+(results.length>limit?'<button type="button" data-more>Mostrar más</button>':'');
  if(more)list.querySelector('[data-view="'+(limit-8)+'"]')?.focus({preventScroll:true})
 }
 function mergeRows(){
  rows=[...osmRows,...healthRows].sort((a,b)=>a.meters-b.meters);
  updateKinds()
 }
 async function load(){
  status.textContent='Buscando servicios…';list.replaceChildren();
  healthState='loading';
  const healthJob=fetchHealth(city).then(hd=>{
   if(!dlg.open)return;
   if(hd?.rows){
    healthState='ready';
    healthAsOf=hd.asOf||'';
    healthRows=nearbyHealth(hd,city,point)
   }else{
    healthState='error';
    healthRows=[]
   }
   mergeRows();
   if(!$('.svcControls').hidden)display(false,true)
  });
  try{
   const data=await index(city);
   if(!dlg.open)return;
   osmAsOf=data.asOf||'';
   osmRows=nearbyServices(data,city,point);
   mergeRows();
   $('.svcControls').hidden=false;
   display();
   await healthJob
  }catch{
   await healthJob;
   if(!dlg.open)return;
   if(healthRows.length){
    mergeRows();
    $('.svcControls').hidden=false;
    display();
    return
   }
   status.textContent='No se han podido cargar los servicios de esta zona.';
   list.innerHTML='<button type="button" data-retry>Volver a intentar</button>'
  }
 }
 search.oninput=()=>display();chair.onchange=()=>display();
 dlg.onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const d=b.dataset;
  if('close' in d){dlg.close();return}
  if('retry' in d){load();return}
  if('mapLayer' in d&&showLayer){dlg.close();showLayer(kind||'services');return}
  if('clearFilters' in d){
   kind='';search.value='';chair.checked=false;display();search.focus();return
  }
  if('kind' in d){kind=d.kind;display();return}
  if('more' in d){limit+=8;display(true);return}
  const place=results[+(d.view??d.plan)]?.place;
  if(!place)return;
  // A chosen stop or a previously located position can be used as the origin.
  // Never substitute the camera centre for a person's location.
  const {name,x,z,ico,key,sub}=point;
  const from=point===anchor&&name&&!point.centre&&Math.hypot(place.x-x,place.z-z)>5?
   {name,x,z,ico,key,sub,c:city}:null;
  dlg.close();
  ('view' in d?view:plan)({...place,serviceFrom:from})
 };
 load()
}

