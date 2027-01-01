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
  const cache=await open();
  // Non-HTML assets live in a content-hashed cache, so Cache-First is always fresh
  // for the active SW version. HTML stays Network-First to honor auth and updates.
  if(!path.endsWith('.html')){
   const cached=await cache.match(path);
   if(cached)return cached;
   const r=await fetch(e.request);
   if(r.status===200&&!r.redirected&&!r.headers.get('content-type')?.includes('text/html')){
    cache.put(path,r.clone()).catch(()=>{})
   }
   return r
  }
  // Always honor login redirects and HTTP errors when connected.
  try{
   return await fetch(e.request)
  }
  catch(error){
   const r=await cache.match(path);
   if(r)return r;
   throw error
  }
 })())
});
