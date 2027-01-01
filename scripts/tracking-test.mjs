import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import vm from 'node:vm';
import {unpack} from '../public/regional.js';
import {project} from '../public/network.js';
import {local} from '../public/realtime.js';
import {routeGeometry,atDistance,vehicleState,liveState,clockAt,positions,parseSiriTime,latLng,matchFix,mapTrips,findLive} from '../public/tracking.js';
import {swSource} from './pwa-build.mjs';
import edge from '../edge.js';
const get=f=>JSON.parse(file('public/data/'+f+'.json'));
const atlas=get('atlas25'),ops=['alavabus','pesa','la_union','rail'];
const data=Object.fromEntries(ops.map(op=>[op,unpack(get('regional-'+op))]));
const day=data.rail.start,rows=mapTrips(data,day),now=Date.parse('2026-12-28T07:27:24Z')/1000;
const journey={id:'v',day,serviceDay:day,op:'pesa',route:'11',stops:[
 {x:0,z:0,a:0,b:0,id:'1'},{x:1000,z:0,a:100,b:120,id:'2'},{x:1000,z:1000,a:220,b:220,id:'3'}
]};
const g=routeGeometry(journey,{});
test('Las cuatro redes tienen trazados utilizables, paradas ordenadas y viajes sin duplicar',()=>{
 assert.equal(rows.length,new Set(rows.map(r=>r.key)).size);
 for(const op of ops){
  const subset=rows.filter(r=>r.op===op);assert.ok(subset.length>5);
  let hits=0;
  for(const trip of subset){
   const geo=routeGeometry(trip,atlas);
   assert.ok(geo.total>100);
   assert.equal(geo.at.length,trip.stops.length);
   for(const [i,d] of geo.at.entries()){
    if(i)assert.ok(d>=geo.at[i-1]);
    const p=atDistance(geo,d),s=trip.stops[i];
    assert.ok(Math.hypot(s.x-p.x,s.z-p.z)<2)
   }
   if(!geo.fallback)hits++
  }
  assert.ok(hits/subset.length>.85,op+' '+hits+'/'+subset.length)
 }
});
test('El mapa distingue estaciones coincidentes, paradas nuevas y cambios de recorrido',()=>{
 const r=rows.find(v=>v.op==='pesa');
 const a=routeGeometry(r,atlas);
 assert.ok(a.points.length>r.stops.length);
 const altered={...r,stops:r.stops.map((s,i)=>i===1?{...s,id:'unknown'}:s)};
 assert.ok(routeGeometry(altered,atlas).fallback>0);
 const [x,z]=project(-2.66,42.854),[lat,lon]=latLng({x,z});
 assert.ok(Math.abs(lat-42.854)<.00001&&Math.abs(lon+2.66)<.00001);
 assert.deepEqual(latLng({x:0,z:0}),[42.85,-2.675])
});
test('La estimación respeta las esperas, la medianoche, el retraso y la hora simulada',()=>{
 assert.equal(clockAt('20261227',local(now)),86400+30444);
 assert.equal(vehicleState(journey,g,50).point.x,500);
 assert.equal(vehicleState(journey,g,114).point.x,1000);
 assert.equal(vehicleState({...journey,delay:35},g,165).point.z,100);
 assert.equal(vehicleState({...journey,delay:35},g,165,{x:940,z:10},true).point.z,450);
 assert.equal(vehicleState(journey,g,221).label,'Finalizado');
 assert.equal(vehicleState(journey,g,-20).label,'Programado');
 assert.equal(vehicleState({...journey,cancelled:true},g,5),null);
 assert.equal(vehicleState({...journey,request:true},g,5).phase,'conditional')
});
test('Las posiciones exigen coincidencia de viaje, fecha, ruta, frescura y proximidad',()=>{
 const f={stamp:now-5,x:480,z:16,day,route:'11'};
 const match=pt=>matchFix(journey,{pesa:new Map([['v',pt]])},now);
 assert.equal(match(f),f);
 for(const change of [{day:'20200102'},{stamp:now-101},{stamp:now+50},{route:'99'}])assert.equal(match({...f,...change}),undefined);
 const s=vehicleState(journey,g,50,f);
 assert.equal(s.label,'GPS');assert.equal(s.point.z,16);assert.equal(s.i,1);
 const off=vehicleState(journey,g,50,{...f,z:-15000,delay:40});
 assert.equal(off.label,'Estimada');assert.equal(off.point.x,500);
 assert.equal(vehicleState(journey,g,50,f,true).label,'Simulación')
});
test('Renfe filtra marcas de tiempo antiguas y solo corrige el desfase corroborado por la cabecera HTTP',()=>{
 const raw=t=>({header:{timestamp:t},entity:[{vehicle:{trip:{tripId:'v'},position:{latitude:42.82,longitude:-2.7}}}]});
 assert.equal(positions('rail',raw(now),now).size,1);
 assert.equal(positions('rail',raw(now-3600),now).size,0);
 assert.equal(positions('rail',raw(now-7200),now,now).size,0);
 assert.equal(positions('rail',raw(now-3600),now,now-1).get('v').published,true);
 assert.equal(positions('rail',raw(now-3600),now,now-115).size,0);
 const img=raw(now);img.entity[0].vehicle.timestamp=now-700;
 assert.equal(positions('rail',img,now).size,0)
});
test('SIRI usa la hora local de la lectura, en verano y en invierno, y descarta datos futuros',()=>{
 assert.equal(parseSiriTime('2026-12-28T08:27:24.000'),now);
 assert.equal(parseSiriTime('2026-07-26T14:00:00.000'),Date.parse('2026-07-26T12:00Z')/1000);
 const row={id:'123',at:'2026-12-28T08:27:11.000',day:'2026-12-28',route:'15',lat:42.85,lon:-2.675,delay:'P0Y0M0DT0H4M0S'};
 assert.equal(positions('siri',[row],now).get('123').delay,240);
 assert.equal(positions('siri',[row],now+190).size,0);
 assert.equal(positions('siri',[row],now-3600).size,0);
 const f={header:{stamp:now},items:[{vehicle:{pos:{lat:42.85,lon:-2.675},stamp:now+3600,trip:{id:'1'}}}]};
 assert.equal(positions('alavabus',f,now).size,0)
});
test('Uso del desfase en la próxima parada y aviso ante previsiones de paso incoherentes',()=>{
 const feed={changes:{stamp:now,items:new Map([['v',{stamp:now,changes:[{id:'2',a:{delay:72}}]}]])}};
 const fix={x:550,z:0};
 assert.equal(liveState(journey,g,50,fix,feed,now).eta,172);
 assert.equal(liveState(journey,g,185,fix,null,now).pending,true);
 assert.equal(liveState(journey,g,50,fix,feed,now+600).eta,100)
});
test('Los filtros de tren, bus y destino excluyen todos los servicios sin coordenadas',()=>{
 const live=(mode,term='')=>findLive(rows,atlas,{}, {},mode,term,now);
 assert.equal(live('all').length,0);
 assert.equal(live('all').length,live('bus').length+live('rail').length);
 assert.ok(live('all').every(e=>!e.trip.request));
 assert.ok(live('rail').every(e=>e.trip.op==='rail'));
 assert.equal(live('bus','Bilbao').length,0);
 assert.equal(live('bus','Eibar').length,0);
 assert.equal(live('bus','zzzzz').length,0)
});
test('La PWA tiene iconos válidos y rutas de instalación para los dos módulos',()=>{
 const m=JSON.parse(file('public/manifest.webmanifest'));
 assert.equal(m.display,'standalone');assert.equal(m.scope,'/');assert.ok(m.shortcuts.some(item=>item.url.includes('mapa=1')));
 for(const page of ['index','conexiones'])assert.match(file('public/'+page+'.html','utf8'),/rel="manifest"/);
 for(const sz of [180,192,512]){
  const buf=file('public/icon-'+sz+'.png');assert.equal(buf.readUInt32BE(16),sz);assert.equal(buf.readUInt32BE(20),sz)
 }
});
test('Sin red se recuperan los recursos del mapa y el visor pero no fotos, localización, APIs ni páginas privadas',async()=>{
 const events={},storage=new Map(),origin='https://local.test';
 const cache={put:async(k,v)=>storage.set(k,v),match:async k=>storage.get(k)};
 const ctx={URL,self:{location:{origin},addEventListener:(k,fn)=>events[k]=fn,clients:{claim(){}}},
  caches:{open:async()=>cache,keys:async()=>[]},fetch:async path=>new Response(file('public'+path),{headers:{'content-type':path.endsWith('.html')?'text/html':'application/octet-stream'}})};
 vm.runInNewContext(swSource(),ctx);
 for(const type of ['install','activate']){let done;events[type]({waitUntil:f=>done=f});await done}
 ctx.fetch=async()=>{throw Error('offline')};
 const read=async(url,method='GET')=>{let response;events.fetch({request:new Request(new URL(url,origin),{method}),respondWith:p=>response=p});return response};
 for(const path of ['/','/conexiones.html?mapa=1','/lib/leaflet.js','/map25.js','/data/regional-rail.json','/data/atlas25.json','/lib/three.module.min.js','/data/city.json'])assert.ok((await read(path))?.ok,path);
 for(const path of ['/api/rail/positions','/api/camera/CM10','/account','https://tile.openstreetmap.org/0/0/0.png'])assert.equal(await read(path),undefined);
 assert.equal(await read('/index.html','POST'),undefined);
 ctx.fetch=async()=>new Response('private',{status:403});assert.equal((await read('/')).status,403)
});
test('Pasarela cerrada y sin caché para cámaras, fecha de publicación de Renfe y posición SIRI',async()=>{
 const old=globalThis.fetch;
 try{
  globalThis.fetch=async url=>{
   if(url.includes('cameras'))return new Response('jpeg',{headers:{'content-type':'image/jpeg'}});
   if(url.includes('VM.xml'))return new Response('<VehicleMonitoringDelivery><VehicleActivity><LineRef>Line:32</LineRef><DatedVehicleJourneyRef>12933</DatedVehicleJourneyRef><LocationRecordedAtTime>2026-12-28T08:27:24</LocationRecordedAtTime></VehicleActivity></VehicleMonitoringDelivery>');
   return Response.json({header:{timestamp:now}},{headers:{'last-modified':'Mon, 28 Dec 2026 07:27:24 GMT'}})
  };
  const request=p=>edge.fetch(new Request('https://local.test/api/'+p));
  assert.equal((await request('camera/CM10')).headers.get('cache-control'),'no-store');
  assert.equal((await request('rail/positions')).headers.get('last-modified'),'Mon, 28 Dec 2026 07:27:24 GMT');
  assert.equal((await (await request('alavabus/siri')).json())[0].route,'32');
  assert.equal((await request('camera/other')).status,404);
  assert.equal((await request('other/positions')).status,404)
 }finally{globalThis.fetch=old}
});

test('El Service Worker sirve estáticos en Cache-First y mantiene Network-First en HTML',async()=>{
 const events={},storage=new Map(),origin='https://local.test';
 const cache={put:async(k,v)=>storage.set(k,v),match:async k=>storage.get(k)?.clone()};
 const hits=[];
 const ctx={URL,self:{location:{origin},addEventListener:(k,fn)=>events[k]=fn,clients:{claim(){}}},
  caches:{open:async()=>cache,keys:async()=>[]},
  fetch:async req=>{
   const path=typeof req==='string'?req:new URL(req.url).pathname;
   hits.push(path);
   return new Response(file('public'+path),{headers:{'content-type':path.endsWith('.html')?'text/html':'application/octet-stream'}})
  }};
 vm.runInNewContext(swSource(),ctx);
 for(const type of ['install','activate']){let done;events[type]({waitUntil:f=>done=f});await done}
 hits.length=0;
 const read=async url=>{let response;events.fetch({request:new Request(new URL(url,origin)),respondWith:p=>response=p});return response};
 assert.ok((await read('/lib/leaflet.js')).ok);
 assert.ok((await read('/data/city.json')).ok);
 assert.equal(hits.length,0,'Los recursos estáticos precacheados no deben consultar la red');
 assert.ok((await read('/data/model-bi.bin')).ok);
 assert.equal(hits.length,1,'Un recurso bajo demanda se descarga la primera vez');
 assert.ok((await read('/data/model-bi.bin')).ok);
 assert.equal(hits.length,1,'Y las siguientes lecturas salen de caché sin red');
 assert.ok((await read('/mapa.html')).ok);
 assert.equal(hits.length,2,'Los documentos HTML siguen usando Network-First')
});

test('La API emite caché CDN diferenciada en feeds públicos y no-store en cámaras y errores',async()=>{
 const old=globalThis.fetch;
 try{
  globalThis.fetch=async url=>{
   if(url.includes('fail.test'))throw Error('down');
   if(url.includes('VM.xml'))return new Response('<VehicleMonitoringDelivery></VehicleMonitoringDelivery>');
   if(url.includes('gtfs_tuvisa'))return new Response(new Uint8Array([80,75,3,4]),{headers:{'content-type':'application/zip'}});
   return Response.json({ok:true})
  };
  const req=(p,method='GET')=>edge.fetch(new Request('https://local.test/api/'+p,{method}));
  assert.match((await req('rail/positions')).headers.get('cache-control'),/s-maxage=7.*stale-while-revalidate=15/);
  assert.match((await req('alavabus/siri')).headers.get('cache-control'),/s-maxage=15.*stale-while-revalidate=20/);
  assert.match((await req('tuvisa/gtfs')).headers.get('cache-control'),/s-maxage=1800.*stale-while-revalidate=3600/);
  const badMethod=await req('rail/positions','POST');
  assert.equal(badMethod.status,405);
  assert.equal(badMethod.headers.get('cache-control'),'no-store');
  const notFound=await req('desconocido/feed');
  assert.equal(notFound.status,404);
  assert.equal(notFound.headers.get('cache-control'),'no-store');
  globalThis.fetch=async()=>{throw Error('offline')};
  const down=await req('rail/positions');
  assert.equal(down.status,503);
  assert.equal(down.headers.get('cache-control'),'no-store')
 }finally{globalThis.fetch=old}
});


test('El calendario guardado se recupera solo dentro de las fechas cubiertas y para el mismo operador',async()=>{
 const {rememberSchedule,lastSchedule}=await import('../public/region-worker.js');
 const memory=new Map(),old=globalThis.caches;
 globalThis.caches={open:async()=>({put:async(k,v)=>memory.set(k,v),match:async k=>memory.get(k)?.clone()})};
 try{
  const raw=get('regional-pesa');await rememberSchedule(raw);
  assert.equal((await lastSchedule('pesa',raw.start)).op,'pesa');
  assert.equal(await lastSchedule('pesa',raw.dates[0]),undefined);
  assert.equal(await lastSchedule('pesa','20401231'),undefined);
  assert.equal(await lastSchedule('rail',raw.start),undefined);
  await rememberSchedule({op:'locations',trips:[1]});assert.equal(memory.size,1)
 }finally{if(!old)delete globalThis.caches;else globalThis.caches=old}
});
