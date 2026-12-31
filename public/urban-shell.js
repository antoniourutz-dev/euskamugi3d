import {codes,highlights} from './territory.js';
import {cityUrl,smallView} from './city-view.js';
import {icon} from './icons.js';
import {esc} from './directory.js';
const $=id=>document.getElementById(id);

// Move the actual camera buttons so planner and city can never bind a second map.
export function urbanShell({fold,localPlan,edit,map,select,openLayer,showFleet}){
 const urban=()=>!$('cityHud').hidden;
 let city;
 const details=$('dialog');
 function modal(title,content){
  $('modalTitle').textContent=title;$('modalBody').innerHTML=content;
  details.showModal()
 }
 $('dismiss').onclick=()=>details.close();
 $('help').onclick=$('info').onclick=()=>modal('Controles del mapa',
  '<p>Arrastra con un dedo para mover el plano. Separa o junta dos dedos para ampliar o alejar. Gira con dos dedos o con las flechas de la brújula. Pulsa N para volver al norte.</p>'+
  '<h3>Seguir un vehículo</h3><p>Toca su etiqueta. Con un dedo puedes girar e inclinar la cámara, con dos puedes cambiar el encuadre. Pulsa Recentrar para volver al vehículo.</p>'+
  '<h3>Transporte</h3><p>Ocultar apaga un grupo completo. Mostrar lo enciende y Solo deja visible ese grupo. Toca su nombre para elegir líneas. El mapa muestra únicamente posiciones recientes publicadas. Pulsa el indicador superior para actualizar. Los horarios de cada parada se consultan aunque falte la localización. Las personas en 3D son ilustrativas.</p>');
 $('sights').onclick=()=>{
  const places=highlights.filter(p=>p.c===city);
  modal(codes[city]+' en 3D','<div class="cityPlaces">'+places.map((p,i)=>'<button data-idx="'+i+'">'+icon('pin',17)+esc(p.name)+'</button>').join('')+'</div>');
  $('modalBody').querySelector('.cityPlaces').onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   details.close();const p=places[+b.dataset.idx];select({...p,spot:p.name})
  }
 };
 $('shortcuts').onclick=e=>{
  const id=e.target.closest('[data-hub]')?.dataset.hub;
  if(!id)return;
  if(id==='coach'){
   const p=highlights.find(p=>p.c===city&&/Intermodal|autobuses/.test(p.name));
   if(p)select({...p,spot:id})
  }else openLayer(id)
 };
 $('expand').onclick=()=>fold(false);
 $('collapse').onclick=()=>fold(true);
 $('plan').onclick=$('quickPlan').onclick=()=>localPlan();
 $('openTerritory').onclick=e=>{if(e.metaKey||e.ctrlKey)return;e.preventDefault();edit()};
 $('showFleet').onclick=showFleet;
 $('quickMob').onclick=()=>{fold(false);$('mode28').querySelector('[data-mode=mobility]').click()};
 $('full').onclick=async()=>{
  try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else await document.documentElement.requestFullscreen()
  }catch{modal('Pantalla completa','<p>Abre el visor en el navegador para usar la pantalla completa.</p>')}
 };
 $('sky28').addEventListener('click',()=>fold(false));
 document.addEventListener('keydown',e=>{
  if(!urban()||e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;
  if(e.target.matches('input,select,textarea'))return;
  if(e.key==='/'){e.preventDefault();fold(false);$('mode28').querySelector('[data-mode=transit]').click();$('line').focus();$('line').select()}
  if(e.key==='Escape'){
   const clear=$('urbanSelection').querySelector('[data-clear]');
   if(clear&&!$('urbanSelection').hidden)clear.click();else fold(true)
  }
 });
 const watch=new ResizeObserver(()=>{if(urban())map.layout()});
 for(const id of ['side','urbanSelection','right','legend','mapKey28','modes'])watch.observe($(id));
 const mq=matchMedia('(max-width:760px),(max-height:510px)');
 mq.addEventListener('change',()=>{if(urban())fold(smallView())});
 function mode(on,c){
  city=c;
  document.body.classList.toggle('urbanMode',on);
  document.body.classList.remove('inspect');
  $('cityHud').hidden=!on;$('side').classList.toggle('surface',on);
  $('findMe').classList.toggle('surface',on);
  $('urbanSelection').hidden=true;
  $('chart').setAttribute('aria-label',on?'Mapa de transporte de '+codes[c]:'Mapa del viaje');
  if(on){
   document.title=codes[c]+' 3D · Transporte público';
   $('right').prepend($('light29'),$('findMe'));
   $('zoomSlot').append($('in'),$('out'));$('viewSlot').append($('viewAll'),$('dim'));
   $('cityLabel').textContent=codes[c];
   $('otherCities').innerHTML=['vg','bi','ss'].filter(k=>k!==c).map(k=>'<a href="'+cityUrl(k)+'">'+icon('blocks',16)+codes[k]+' 3D</a>').join('');
   $('scr').scrollTop=0
  }else{
   $('cities29').append($('light29'),$('findMe'));
   $('tools').prepend($('dim'),$('viewAll'),$('in'),$('out'))
  }
 }
 return {mode}
}
