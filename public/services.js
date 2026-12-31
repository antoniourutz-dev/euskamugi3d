import {categories,nearbyServices,serviceResults} from './service-data.js';
import {esc} from './directory.js';
import {icon} from './icons.js';
import {centres,town,townCentre} from './territory.js';
import {distance} from './zone-data.js';

const indexes=new Map();
async function index(c){
 if(indexes.has(c))return indexes.get(c);
 const r=await fetch('/data/services-'+c+'.json');
 if(!r.ok)throw Error('Índice no disponible');
 const data=await r.json();
 indexes.set(c,data);
 return data
}
export function services({city,anchor,view,plan}){
 if(document.getElementById('cityServices'))return;
 const point=anchor&&town(anchor.x,anchor.z)===city?anchor:townCentre(city);
 const dlg=document.createElement('dialog');
 dlg.id='cityServices';dlg.setAttribute('aria-labelledby','svcTitle');
 dlg.innerHTML='<header><div><small>'+esc(centres[city].label)+' y alrededores</small>'+
  '<h2 id="svcTitle">Servicios cercanos</h2></div><button type="button" aria-label="Cerrar servicios" data-close autofocus>×</button></header>'+
  '<p class="svcOrigin">Distancias en línea recta desde <strong>'+esc(point.name||'el centro del mapa')+'</strong></p>'+
  '<div class="svcControls" hidden><div class="svcKinds" role="group" aria-label="Tipo de servicio"></div>'+
  '<input type="search" placeholder="Buscar por calle o servicio" aria-label="Buscar por calle o servicio" autocomplete="off">'+
  '<label><input type="checkbox"> Solo con acceso en silla de ruedas indicado</label></div>'+
  '<p role="status">Buscando servicios…</p><div class="svcList" tabindex="0" role="region" aria-label="Resultados cercanos"></div>'+
  '<footer>Datos orientativos, sin disponibilidad en directo. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap · ODbL</a><span></span></footer>';
 document.body.append(dlg);
 const $=q=>dlg.querySelector(q),list=$('.svcList'),status=$('[role=status]'),search=$('[type=search]'),chair=$('[type=checkbox]');
 let rows=[],results=[],kind='',limit=8;
 dlg.onclose=()=>dlg.remove();
 dlg.addEventListener('keydown',e=>e.stopPropagation());
 dlg.showModal();
 function display(more=false){
  if(!more){limit=8;list.scrollTop=0}
  const keys=$('.svcKinds').children;
  for(const key of keys)key.setAttribute('aria-pressed',String(kind===key.dataset.kind));
  results=serviceResults(rows,kind,search.value,chair.checked);
  status.textContent=!results.length?'Sin coincidencias en esta zona.':
   !kind&&!search.value.trim()?'El más cercano de cada tipo':results.length===1?'1 resultado':results.length+' resultados por distancia';
  if(!results.length){list.innerHTML='<button data-clear-filters>Quitar filtros</button>';return}
  list.innerHTML=results.slice(0,limit).map(({place:p,meters,title,label},i)=>
   '<article><div class="svcTitle"><span>'+icon(p.ico,21)+'</span><div><h3>'+esc(label)+'</h3>'+
   (title?'<p>'+esc(title)+'</p>':'')+'</div><strong>'+distance(meters)+'</strong></div>'+
   (p.sub?'<small>'+esc(p.sub)+'</small>':'')+
   '<div class="svcActions"><button data-view="'+i+'" aria-label="Ver en mapa · '+esc(p.name)+' · '+distance(meters)+'">'+icon('pin',16)+'Ver en mapa</button>'+
   '<button data-plan="'+i+'" aria-label="Cómo llegar · '+esc(p.name)+' · '+distance(meters)+'">'+icon('directions',17)+'Cómo llegar</button>'+
   '<a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer" aria-label="Ficha en OpenStreetMap · '+esc(p.name)+'" title="Ficha en OpenStreetMap">'+icon('info',19)+'</a></div></article>'
  ).join('')+(results.length>limit?'<button data-more>Mostrar más</button>':'');
  if(more)list.querySelector('[data-view="'+(limit-8)+'"]')?.focus({preventScroll:true})
 }
 async function load(){
  status.textContent='Buscando servicios…';list.replaceChildren();
  try{
   const data=await index(city);
   if(!dlg.open)return;
   rows=nearbyServices(data,city,point);
   const available=new Set(rows.map(r=>r.kind));
   $('footer span').textContent=' · '+data.asOf.split('-').reverse().join('/');
   $('.svcKinds').innerHTML=[['',['Cerca','', 'locate']],...Object.entries(categories).filter(([k])=>available.has(k))]
    .map(([k,[text,,ico]])=>'<button data-kind="'+k+'">'+icon(ico,19)+text+'</button>').join('');
   $('.svcControls').hidden=false;
   $('label').hidden=!rows.some(r=>r.chair===1);
   display()
  }catch{
   status.textContent='No se han podido cargar los servicios de esta zona.';
   list.innerHTML='<button data-retry>Volver a intentar</button>'
  }
 }
 search.oninput=()=>display();chair.onchange=()=>display();
 dlg.onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const d=b.dataset;
  if('close' in d){dlg.close();return}
  if('retry' in d){load();return}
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
