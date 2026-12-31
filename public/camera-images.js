import {icon} from './icons.js';
export function cameraHTML(p,expanded=false){
 if(!/^CM\d{2}(?:_ROI_[1-4])?$/.test(p.id))return '';
 const frame='<img alt="Fotografía municipal del tráfico" hidden>';
 return `<section class="cameraView" data-camera-id="${p.id}">
  ${expanded?frame:'<button class="photo" aria-label="Ampliar imagen de tráfico" data-photo="'+p.id+'" disabled>'+frame+'</button>'}
  <div class="cameraTools"><b>Foto municipal · cada minuto</b><button data-refresh-camera title="Actualizar imagen" aria-label="Actualizar imagen">${icon('restart',18)}Actualizar</button></div>
  <div class="cameraStatus" role="status">Consultando la cámara…</div>
  <small>El Ayuntamiento publica fotografías sin indicar la hora exacta de captura.</small></section>`
}
const time=()=>new Date().toLocaleTimeString('es-ES',{timeZone:'Europe/Madrid',hour12:false});
let current;
function views(){
 return [...document.querySelectorAll('#panel:not([hidden]) [data-camera-id], #dialog[open] [data-camera-id]')]
}
function paint(c){
 for(const el of views()){
  if(el.dataset.cameraId!==c.id)continue;
  const img=el.querySelector('img'),photo=el.querySelector('.photo'),state=el.querySelector('.cameraStatus');
  if(c.url&&img.getAttribute('src')!==c.url){img.src=c.url;img.hidden=false}
  if(photo)photo.disabled=!c.url;
  el.querySelector('[data-refresh-camera]').disabled=c.busy;
  const status=c.busy?'Consultando la cámara…':c.failed?
   (c.url?'No se ha podido actualizar. Última imagen recibida a las '+c.saved+'.':'Imagen no disponible.')+' Se reintentará en un minuto.':
   'Consulta a las '+c.saved+(c.same?' · Imagen sin cambios desde las '+c.changed: c.checked?' · Imagen actualizada':'');
  if(state.textContent!==status)state.textContent=status;
  state.classList.toggle('warn',!!c.failed)
 }
}
export function disposeCamera(){
 if(current){current.abort?.abort();if(current.url)URL.revokeObjectURL(current.url);current=null}
}
export async function syncCameras(force=false){
 const id=views().at(-1)?.dataset.cameraId;
 if(current?.id!==id)disposeCamera();
 if(!id||document.hidden)return;
 const c=current??={id};
 if(c.busy||(!force&&c.next>Date.now())){paint(c);return}
 c.busy=true;c.abort=new AbortController();paint(c);
 const timer=setTimeout(()=>c.abort.abort(),13000);
 let pending;
 try{
  const res=await fetch('/api/camera/'+id+'?t='+Date.now(),{cache:'no-store',signal:c.abort.signal});
  if(!res.ok||!/^image\/(jpeg|png|webp)/i.test(res.headers.get('Content-Type')))throw Error();
  const blob=await res.blob();
  if(!blob.size||blob.size>3500000)throw Error();
  const bytes=new Uint8Array(await blob.arrayBuffer());
  const same=bytes.length===c.bytes?.length&&bytes.every((v,i)=>c.bytes[i]===v);
  if(!same){
   pending=URL.createObjectURL(blob);
   const img=new Image();img.src=pending;await img.decode();
   if(current!==c)return;
   if(c.url)URL.revokeObjectURL(c.url);
   c.bytes=bytes;c.url=pending;pending=null;c.changed=time()
  }
  c.same=same;c.failed=false;c.checked=!!c.saved;c.saved=time()
 }catch{c.failed=true}
 finally{
  clearTimeout(timer);
  if(pending)URL.revokeObjectURL(pending);
  c.busy=false;c.next=Date.now()+60000;
  if(current===c)paint(c)
 }
}
