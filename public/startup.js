// Run before the ES module graph. A broken module must still leave a retry action.
(()=>{
 const loading=document.getElementById('loading'),retry=document.getElementById('retryLoad');
 const label=document.getElementById('entryCity'),message=document.getElementById('loadText');
 const cities={bi:'Bilbao',ss:'Donostia',vg:'Vitoria-Gasteiz'};
 let ticket=0,timer;
 retry.addEventListener('click',e=>{e.preventDefault();location.reload()});
 function recovery(failed){
  if(loading.hidden)return;
  loading.classList.add('retry');
  if(failed)message.textContent='No se ha podido iniciar el visor.'
 }
 function open(c){
  if(label){
   if(!Object.hasOwn(cities,c))return;
   label.textContent=c==='vg'?'Gasteiz':cities[c];
   message.textContent='Preparando el mapa de '+cities[c]+'…'
  }
  clearTimeout(timer);
  timer=setTimeout(()=>recovery(false),8500);
  retry.href=location.href;
  loading.hidden=false;loading.style.opacity='1';loading.classList.remove('retry');
  return ++ticket
 }
 function finish(id){
  if(ticket!==id)return;
  clearTimeout(timer);
  loading.style.opacity='0';
  setTimeout(()=>{if(ticket===id)loading.hidden=true},350)
 }
 window.addEventListener('error',e=>{
  if(e.target instanceof HTMLScriptElement)recovery(true)
 },true);
 const c=new URLSearchParams(location.search).get('ciudad');
 if(!label)open('vg');
 else{
  window.cityEntry={open,finish};
  if(c==='ss'||c==='bi'){
   open(c);
   for(const path of ['/data/model-'+c+'.bin','/data/relief29.bin','/sky26.js','/lib/three.module.min.js','/lib/three.core.min.js']){
    const link=document.createElement('link');
    link.href=path;
    if(path.endsWith('.js'))link.rel='modulepreload';
    else{link.rel='preload';link.as='fetch';link.crossOrigin='anonymous'}
    document.head.append(link)
   }
  }else if(c==='vg')open(c)
 }
})();
