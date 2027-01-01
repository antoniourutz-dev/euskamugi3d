import {project,clamp} from './network.js';
import {icon} from './icons.js';

// A position is requested by an explicit tap. It never needs a URL or persistent storage.
export function readPosition(geo){
 return new Promise((resolve,reject)=>{
  const fail=err=>reject(new Error(err?.code===1?
   'Ubicación bloqueada. Permite el acceso a tu ubicación en el navegador y vuelve a intentarlo.':
   err?.code===3?'La ubicación tarda demasiado. Vuelve a intentarlo.':
   'No se ha podido localizar el dispositivo. Comprueba que la ubicación esté activada.'));
  if(!geo?.getCurrentPosition)return reject(new Error('Este navegador no permite consultar la ubicación.'));
  function attempt(precise){
   geo.getCurrentPosition(({coords,timestamp})=>{
    const {latitude:lat,longitude:lng,accuracy}=coords||{};
    if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return fail();
    const [x,z]=project(lng,lat);
    resolve({x,z,lat,lng,accuracy:Number.isFinite(accuracy)&&accuracy>0?accuracy:null,timestamp})
   },err=>{
    if(!precise||![2,3].includes(err?.code))return fail(err);
    try{attempt(false)}catch{fail(err)}
   },{enableHighAccuracy:precise,maximumAge:15000,timeout:precise?6000:8000})
  }
  try{attempt(true)}catch{fail()}
 })
}
export function locateButton(root,show){
 const button=root.querySelector('#findMe');
 const status=document.createElement('div');
 status.className='locationInfo';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 status.hidden=true;root.append(status);
 const caption='Mi ubicación';
 button.title=caption;button.setAttribute('aria-label',caption);
 button.innerHTML=icon('locate',20)+'<span>'+caption+'</span>';
 let timer,serial=0;
 function say(text,problem=false){
  clearTimeout(timer);
  status.classList.toggle('failed',problem);
  status.textContent=text;status.hidden=!text;
  if(text)timer=setTimeout(()=>{status.hidden=true},problem?7200:4200)
 }
 function done(){
  button.disabled=false;button.removeAttribute('aria-busy')
 }
 button.onclick=async()=>{
  if(button.disabled)return;
  const id=++serial;
  button.disabled=true;button.setAttribute('aria-busy','true');
  say('Buscando tu ubicación…');
  try{
   const p=await readPosition(navigator.geolocation);
   if(id!==serial)return;
   const note=await show(p);
   if(id!==serial)return;
   const precision=p.accuracy?' · Precisión de '+(p.accuracy<1000?Math.ceil(p.accuracy)+'\u00a0m':(p.accuracy/1000).toLocaleString('es-ES',{maximumFractionDigits:1})+'\u00a0km'):'';
   if(note&&typeof note==='object')say(note.text+(note.noPrecision?'':precision),!!note.problem);
   else say(note===false?'':(note||'Tu ubicación')+precision)
  }catch(err){
   if(id===serial)say(err?.message||'No se pudo obtener tu ubicación.',true)
  }finally{if(id===serial)done()}
 };
 return ()=>{serial++;done();say('')}
}
export function positionPin(el){
 const dot=document.createElement('div');
 dot.className='whereAmI';dot.setAttribute('role','img');dot.setAttribute('aria-label','Mi ubicación');dot.hidden=true;
 el.append(dot);
 return {
  paint(cam,point,w,h){
   if(!point){dot.hidden=true;return}
   const p=cam.project(point.x,point.z,1);
   if(!p.s||p.x<0||p.y<0||p.x>w||p.y>h){dot.hidden=true;return}
   dot.hidden=false;
   dot.style.transform='translate3d('+p.x+'px,'+p.y+'px,0)';
   dot.style.setProperty('--diameter',clamp(2*(point.accuracy||0)*p.s,40,Math.min(w,h)*.8)+'px')
  },
  remove(){dot.remove()}
 }
}
export function positionLayer(map,L,explore){
 let marker,radius,current;
 return p=>{
  current=p;
  const at=[p.lat,p.lng];
  if(!marker){
   radius=L.circle(at,{interactive:false,weight:1,color:'#1763df',opacity:.45,fillOpacity:.11,radius:1}).addTo(map);
   const html='<div class="whereAmI"></div>'+(explore?'<span>Explorar zona</span>':'');
   marker=L.marker(at,{icon:L.divIcon({className:'pointHere',html,iconAnchor:[0,0],iconSize:[0,0]}),
    title:explore?'Mi ubicación · Explorar zona y girar el mapa':'Mi ubicación',keyboard:!!explore,interactive:!!explore,zIndexOffset:3000}).addTo(map);
   if(explore){
    marker.on('click',()=>explore(current));
    marker.on('keydown',e=>{if(['Enter',' '].includes(e.originalEvent.key)){e.originalEvent.preventDefault();explore(current)}})
   }
  }
  radius.setLatLng(at);radius.setRadius(p.accuracy||0);
  marker.setLatLng(at)
 }
}
export function positionZoom(p){
 return clamp(16-Math.max(0,Math.ceil(Math.log2((p.accuracy||1)/110))),6,16)
}

// Timetables and the station index load only on explicit request.
export const imprecise=p=>p.accuracy==null||p.accuracy>700;
export const mapImprecise=p=>p.accuracy==null||p.accuracy>5000;
export async function openBoard(options={}){
 try{
  const {showBoard}=await import('./zones.js');
  showBoard(options)
 }catch{window.alert('No se pudieron abrir los horarios. Comprueba la conexión e inténtalo de nuevo.')}
 return false
}
export const locationPreview=(point,following=false)=>openBoard({point,following,mapFirst:true});
