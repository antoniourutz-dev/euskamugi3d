// Only bundled public transport resources. No account data, API, camera or map tiles.
const prefix='gasteiz3d-static-',id=prefix+'__VERSION__',paths=new Set([/*ASSETS*/]);
function key(request){
 const u=new URL(request.url);
 if(request.method!=='GET'||u.origin!==self.location.origin||!['https:','http:'].includes(u.protocol))return;
 const path=u.pathname==='/'?'/index.html':u.pathname;
 if(paths.has(path))return path
}
// Larger optional timetables, secondary city models and street indexes are cached when first requested.
const optional=path=>/^\/data\/(?:services-|area-|zone-|walk-|search-|streets\.|cab22|names-|street-|model-|entry-|urban-(?:bi|ss)|mobility-(?:bi|ss)|rail-(?:bi|ss)|relief29|stations26)/.test(path)||/^\/bizi(?:\.(?:js|css)|-(?:routes|world|worker)\.js)$/.test(path);
let store;
const open=()=>store??=caches.open(id).catch(e=>{store=null;throw e});
async function prepare(){
 const cache=await open(),queue=[...paths].filter(path=>!optional(path));
 async function fill(){
  while(queue.length){
   const path=queue.shift(),r=await fetch(path,{credentials:'same-origin',priority:'low',cache:'no-cache'});
   const mime=r.headers.get('content-type')||'';
   if(r.status!==200||r.redirected||mime.includes('text/html')!==path.endsWith('.html'))throw Error('Recurso no disponible');
   if(path.endsWith('.html')&&!(await r.clone().text()).includes('href="/manifest.webmanifest"'))throw Error('Acceso requerido');
   await cache.put(path,r)
  }
 }
 await Promise.all([fill(),fill(),fill()])
}
self.addEventListener('install',e=>e.waitUntil(prepare().then(()=>self.skipWaiting?.())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const old of await caches.keys())if((old.startsWith(prefix)&&old!==id)||old==='gasteiz3d-journey-v2')await caches.delete(old);
 await self.clients.claim()
})()));
const networkFirst=path=>path.endsWith('.html')||/^\/[^/]+\.(?:js|css)$/.test(path);
self.addEventListener('fetch',e=>{
 const path=key(e.request);
 if(!path)return;
 e.respondWith((async()=>{
  const cache=await open();
  // Heavy libraries, fonts, icons and data snapshots stay Cache-First.
  // HTML and root app modules use Network-First so deploys never mix new HTML with stale JS/CSS.
  if(!networkFirst(path)){
   const cached=await cache.match(path);
   if(cached)return cached;
   const r=await fetch(e.request);
   if(r.status===200&&!r.redirected&&!r.headers.get('content-type')?.includes('text/html')){
    cache.put(path,r.clone()).catch(()=>{})
   }
   return r
  }
  // Always honor login redirects and HTTP errors on HTML when connected.
  try{
   const r=await fetch(e.request);
   const isHtml=!!r.headers.get('content-type')?.includes('text/html');
   if(r.status===200&&!r.redirected&&isHtml===path.endsWith('.html')){
    if(!path.endsWith('.html')||(await r.clone().text()).includes('href="/manifest.webmanifest"'))
     cache.put(path,r.clone()).catch(()=>{})
   }else if(!path.endsWith('.html')&&!r.ok){
    const fallback=await cache.match(path);
    if(fallback)return fallback
   }
   return r
  }
  catch(error){
   const r=await cache.match(path);
   if(r)return r;
   throw error
  }
 })())
});
