let pending=null,offline='preparing';
const installed=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function refresh(){
 document.documentElement.classList.toggle('installed',!!installed());
 const msg=document.getElementById('installDetail');
 if(!msg)return;
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 msg.textContent=pending?'Pulsa Instalar para añadir EuskaMugi 3D a tus aplicaciones.':ios?'Abre esta página en Safari. Pulsa Compartir, elige Añadir a pantalla de inicio y confirma con Añadir.':'En el menú del navegador, elige Instalar aplicación o Añadir a pantalla de inicio. Si no aparece, abre la web en Chrome, Edge o Safari y revisa el menú Compartir.';
 document.getElementById('installNative').hidden=!pending;
 document.getElementById('installState').textContent=offline==='ready'?'Disponible sin conexión en este dispositivo. Las líneas adicionales y las rutas a pie se guardan al consultarlas y dependen del calendario disponible. Las posiciones GPS, las cámaras y el mapa detallado necesitan conexión.':offline==='preparing'?'Preparando la copia local. Mantén la aplicación abierta unos instantes.':'No se ha podido guardar la copia local en este navegador. La consulta en línea sigue disponible.'
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pending=event;refresh()});
window.addEventListener('appinstalled',()=>{pending=null;document.documentElement.classList.add('installed');document.getElementById('pwaGuide')?.close()});
document.addEventListener('click',e=>{
 if(!e.target.closest('[data-install]'))return;
 let dialog=document.getElementById('pwaGuide');
 if(!dialog){
  dialog=document.createElement('dialog');dialog.id='pwaGuide';dialog.setAttribute('aria-labelledby','installTitle');
  dialog.innerHTML=`<img src="/icon-192.png" alt="" width="58" height="58"><h2 id="installTitle">Instalar EuskaMugi 3D</h2><p id="installDetail"></p><small id="installState" role="status"></small><form method="dialog"><button>Cerrar</button><button type="button" id="installNative">Instalar</button></form>`;
  document.body.append(dialog);
  document.getElementById('installNative').onclick=async()=>{
   if(!pending)return;
   const evt=pending;pending=null;
   try{await evt.prompt();if((await evt.userChoice).outcome==='accepted')dialog.close()}
   finally{refresh()}
  }
 }
 refresh();dialog.showModal()
});
refresh();
if('serviceWorker'in navigator&&window.isSecureContext){
 const hadController=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(!hadController)return;
  try{
   const last=Number(sessionStorage.getItem('em3d-sw-reload')||0);
   if(Date.now()-last<15000)return;
   sessionStorage.setItem('em3d-sw-reload',String(Date.now()))
  }catch{}
  location.reload()
 });
 window.addEventListener('load',()=>{
  function install(){
  navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).then(reg=>{
   const check=()=>{if(!reg.active&&!reg.installing&&!reg.waiting){offline='error';refresh()}};
   reg.installing?.addEventListener('statechange',check);
   if(hadController)reg.update().catch(()=>{});
   return navigator.serviceWorker.ready
  }).then(()=>{offline='ready';refresh()}).catch(()=>{offline='error';refresh()})
  }
  if(hadController)return install();
  const schedule=()=>window.requestIdleCallback?requestIdleCallback(install,{timeout:3500}):setTimeout(install,800);
  const splash=document.getElementById('loading');
  if(!splash||splash.hidden)return schedule();
  const observer=new MutationObserver(()=>{if(splash.hidden){observer.disconnect();schedule()}});
  observer.observe(splash,{attributes:true,attributeFilter:['hidden']})
 },{once:true})
}else offline='error';
