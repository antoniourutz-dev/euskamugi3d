// Only bundled public transport resources. No account data, API, camera or map tiles.
const prefix='gasteiz3d-static-',id=prefix+'__VERSION__',paths=new Set([/*ASSETS*/]);
function key(request){
 const u=new URL(request.url);
 if(request.method!=='GET'||u.origin!==self.location.origin||!['https:','http:'].includes(u.protocol))return;
 const path=u.pathname==='/'?'/index.html':u.pathname;
 if(paths.has(path))return path
}
// Larger optional timetables and street indexes are cached when first requested.
const optional=path=>/^\/data\/(?:services-|area-|zone-|walk-|search-|streets\.|cab22|names-|street-)/.test(path);
async function prepare(){
 const cache=await caches.open(id),queue=[...paths].filter(path=>!optional(path));
 async function fill(){
  while(queue.length){
   const path=queue.shift(),r=await fetch(path,{credentials:'same-origin',priority:'low',cache:'default'});
   const mime=r.headers.get('content-type')||'';
   if(r.status!==200||r.redirected||mime.includes('text/html')!==path.endsWith('.html'))throw Error('Recurso no disponible');
   if(path.endsWith('.html')&&!(await r.clone().text()).includes('href="/manifest.webmanifest"'))throw Error('Acceso requerido');
   await cache.put(path,r)
  }
 }
 await Promise.all([fill(),fill(),fill()])
}
self.addEventListener('install',e=>e.waitUntil(prepare()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const old of await caches.keys())if(old.startsWith(prefix)&&old!==id)await caches.delete(old);
 await self.clients.claim()
})()));
self.addEventListener('fetch',e=>{
 const path=key(e.request);
 if(!path)return;
 e.respondWith((async()=>{
  // Always honor login redirects and HTTP errors when connected.
  try{
   const r=await fetch(e.request);
   if(optional(path)&&r.status===200&&!r.redirected&&!r.headers.get('content-type')?.includes('text/html')){
    const copy=r.clone();
    caches.open(id).then(cache=>cache.put(path,copy)).catch(()=>{})
   }
   return r
  }
  catch(error){
   const r=await (await caches.open(id)).match(path);
   if(r)return r;
   throw error
  }
 })())
});
