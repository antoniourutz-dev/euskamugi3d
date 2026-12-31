import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import './entry.mjs';
import {handle} from '../public/travel-worker.js';
import {mainKeys} from '../public/transit-groups.js';
import {centres} from '../public/territory.js';
import {localGeometry,model27} from '../public/geometry27.js';
import {baseTerrain,terrainRenderer} from '../public/terrain-renderer.js';

for(const c of ['bi','ss']){
 test('Arranque ligero, filtros y viajes completos · '+c,async t=>{
  const load=path=>readFileSync('public'+path);
  const path='/data/entry-'+c+'.json',entry=JSON.parse(load(path));
  const size=[...centres[c].local,'pesa'].reduce((n,op)=>n+gzipSync(load('/data/area-'+op+'.json')).length,0);
  assert.ok(gzipSync(load(path)).length<size*.24);
  let result,seq=0;
  const paths=[];
  t.after(()=>{delete globalThis.self});
  globalThis.self={postMessage(data){result=data}};
  t.mock.method(globalThis,'fetch',async file=>{paths.push(file);return new Response(load(file))});
  const day=Object.values(entry.areas)[0].dates[2];
  async function view(keys,preset,extra){
   result=undefined;paths.length=0;
   await handle({kind:'town',c,id:++seq,day,simulation:43200,keys,preset,extra});
   assert.equal(result.kind,'fleet');
   assert.ok(result.status.every(s=>!s.missing));
   return result
  }
  const main=mainKeys(c),first=await view(main);
  assert.deepEqual(paths,[path]);
  assert.deepEqual(new Set(first.net.patterns.map(p=>p.k)),new Set(main));
  assert.deepEqual(first.vehicles,[],'Los horarios no crean vehículos aunque se reciba una petición antigua de simulación');
  assert.ok(first.stops.length>0&&first.stops.every(s=>s.lines.every(k=>main.includes(k))));
  const allKeys=Object.keys(entry.directory);
  assert.deepEqual(Object.keys(first.net.lines),allKeys);
  const op=c==='bi'?'bilbobus':'dbus';
  const extra=allKeys.find(k=>entry.directory[k].operator===op&&!main.includes(k));
  assert.equal(first.net.lines[extra].paths.length,0);
  const withOne=await view(main,null,extra);
  assert.deepEqual(paths,['/data/area-'+op+'.json']);
  assert.ok(withOne.net.lines[extra].paths.length);
  const none=await view([]);
  assert.equal(none.vehicles.length+none.stops.length+none.net.paths.length,0);
  assert.equal(none.status.length,0);
  const rail=await view([],'train');
  assert.ok(rail.net.patterns.length&&rail.net.patterns.every(p=>p.k.startsWith('C')));
  const all=await view(main,'todas');
  assert.ok(allKeys.every(k=>all.net.lines[k].paths.length), 'all advertised lines can be activated');
  assert.deepEqual(first.vehicles.map(v=>v.uid).sort(),all.vehicles.filter(v=>main.includes(v.k)).map(v=>v.uid).sort());
  const back=await view(null,'principales');
  assert.equal(back.stops.length,first.stops.length);assert.equal(paths.length,0)
 });
}
test('El suelo del mapa de detalle usa la misma proyección y libera el trabajador',t=>{
 const source=readFileSync('public/data/model-bi.bin'),buffer=source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength);
 const city=model27(buffer),sample=city.r[0].slice(),origin={x:-3000,z:1000};
 localGeometry(city,origin);
 assert.equal(city.r[0][1],sample[1]-origin.x);
 assert.equal(city.r[0][2],sample[2]-origin.z);
 let worker,drawn=false,closed=false,released=false,finished=false;
 globalThis.Worker=class{
  constructor(){worker=this}
  postMessage(data){this.job=data}
  terminate(){released=true}
 };
 globalThis.OffscreenCanvas=class{};
 t.after(()=>{delete globalThis.Worker;delete globalThis.OffscreenCanvas});
 const renderer=terrainRenderer({...city,buffer,origin});
 assert.equal(worker.job.buffer,buffer);
 renderer.paint({getContext:()=>({drawImage(){drawn=true},getImageData:()=>({data:[128,180,200,255]})})},512,3,4,1100,()=>{finished=true});
 assert.equal(finished,false);
 worker.onmessage({data:{id:worker.job.id,bitmap:{width:512,height:512,close(){closed=true}}}});
 renderer.dispose();assert.ok(drawn&&closed&&released&&finished);
 released=finished=closed=false;
 let painted=false;
 const blank=terrainRenderer({buffer,origin,a:[],r:[],b:[]});
 const ctx={getImageData:()=>({data:[0,0,0,255]}),drawImage(){},translate(){},scale(){},fillRect(){painted=true}};
 blank.paint({getContext:()=>ctx},512,0,0,1100,()=>{finished=true});
 worker.onmessage({data:{id:worker.job.id,bitmap:{width:512,height:512,close(){closed=true}}}});
 assert.ok(painted&&released&&closed&&finished,'a black tile must be redrawn on the main thread');
 blank.dispose()
});

import {nearby} from '../public/ground.js';
test('Un detalle conserva el orden y las calles que cruzan el encuadre',()=>{
 const rows=[[1,-2000,0,2000,0],[2,50,5,55,5],[2,3200,10,3210,10],[3,80,10,30,4],[1,6000,5500,7000,5500],[1,8000,-900,8800,-1100]];
 assert.deepEqual(nearby(rows,0,0,100),[rows[0],rows[1],rows[3]]);
 assert.deepEqual(nearby(rows,6000,5500,100),[rows[4]]);
 assert.deepEqual(nearby(rows,-4000,-5000,350),[])
});

test('El mapa se sube a la GPU solo tras pintar el tamaño definitivo',async()=>{
 const canvas={width:300,height:150};
 let complete,attached=false;
 const ready=baseTerrain({paint:(canvas,res,x,z,span,done)=>{complete=done}},canvas,4096,0,0,25000,c=>{
  assert.equal(c.width,4096);assert.equal(c.height,4096);attached=true
 });
 assert.equal(attached,false);
 canvas.width=canvas.height=4096;complete();await ready;
 assert.ok(attached)
});

import {catalogue} from '../public/address26.js';
import {mapPoint,placesFor,promptPlaces} from '../public/planner-scope.js';
import {townCentre} from '../public/territory.js';

test('La búsqueda local filtra antes de ordenar y admite calles, portales y municipios',()=>{
 const names=catalogue();
 names.stationList(JSON.parse(readFileSync('public/data/stations26.json')));
 for(const city of ['ss','bi'])names.streetList(city,JSON.parse(readFileSync('public/data/search-'+city+'.json')));
 for(const [city,other,street,area,spot] of [
  ['ss','bi','Serrano Anguita 3','Irun','Kursaal'],
  ['bi','ss','Sabino Arana 77','Barakaldo','Guggenheim']
 ]){
  const door=names.search(street,other,1,city)[0];
  assert.match(door.sub,/Portal/);
  const near=mapPoint(door.x+1,door.z+1,null,[],names.nearby);
  assert.match(near.name,/^Cerca de /);
  assert.equal(near.x,door.x+1);assert.equal(near.z,door.z+1);
  assert.equal(names.search(area,other,1,city)[0].c,city);
  assert.ok(names.search('Estación',other,10,city).every(p=>p.c===city));
  assert.equal(names.search(spot,city,1,city)[0].c,city);
  assert.equal(names.search(spot,other,10,other).length,0);
  assert.equal(names.search(spot,other)[0].c,city);
  const pts=placesFor(city),a=townCentre(city);
  assert.ok(pts.every(p=>p.c===city&&Number.isFinite(p.x+p.z)));
  assert.ok(pts.some(p=>p.ico==='plane')&&pts.some(p=>p.ico==='bus')&&pts.some(p=>p.ico==='rail'));
  assert.equal(promptPlaces(city,a).length,pts.length-1);
  assert.equal(mapPoint(a.x,a.z,null,[[a.x+5,a.z,'Estación']]).name,'Junto a Estación');
  assert.equal(mapPoint(a.x,a.z).c,city)
 }
 assert.equal(mapPoint(1e6,0),null);
 assert.deepEqual(placesFor(null).map(p=>p.c),['vg','bi','ss'])
});

for(const [city,spot] of [['bi','San Mamés'],['ss','Anoeta']]){
 test('Cómo llegar en '+city+' calcula con horarios completos y sin esperar al GTFS remoto',async t=>{
  const paths=[];
  let result;
  t.after(()=>{delete globalThis.self});
  globalThis.self={postMessage(data){result=data}};
  t.mock.method(globalThis,'fetch',async path=>{
   paths.push(path);
   return path.startsWith('/data/')?new Response(readFileSync('public'+path)):new Response(null,{status:503})
  });
  const a=townCentre(city),b=placesFor(city).find(p=>p.name.includes(spot));
  const day=Object.values(JSON.parse(readFileSync('public/data/entry-'+city+'.json')).areas)[0].dates[2];
  t.mock.method(Date,'now',()=>Date.parse(day.slice(0,4)+'-'+day.slice(4,6)+'-'+day.slice(6)+'T10:00:00Z'));
  await handle({kind:'plan',a,b,id:90,day,time:12*3600,now:false,pref:'fast',margin:10});
  assert.equal(result.kind,'plan');
  assert.ok(result.options.length>0&&result.options.every(o=>o.legs.length&&o.end>o.start));
  assert.ok(result.options.some(o=>o.count>0),'includes public transport');
  assert.equal(result.tracking.length,result.options.length);
  assert.ok(paths.some(p=>p.endsWith('walk-'+city+'.bin')));
  assert.ok(!paths.some(p=>p.includes('/gtfs')||p.includes('entry-')||p.includes('walk-'+(city==='ss'?'bi':'ss'))))
 })
}

test('Entre ciudades conserva los enlaces y pide las previsiones sin volver a descargar cada GTFS',async t=>{
 const paths=[];
 let result;
 t.after(()=>{delete globalThis.self});
 globalThis.self={postMessage(data){result=data}};
 t.mock.method(globalThis,'fetch',async path=>{
  paths.push(path);
  return path.startsWith('/data/')?new Response(readFileSync('public'+path)):new Response(null,{status:503})
 });
 const day=JSON.parse(readFileSync('public/data/regional-la_union.json')).dates[2];
 t.mock.method(Date,'now',()=>Date.parse(day.slice(0,4)+'-'+day.slice(4,6)+'-'+day.slice(6)+'T10:00:00Z'));
 const q={kind:'plan',a:townCentre('vg'),b:townCentre('bi'),id:91,day,time:12*3600,now:false,pref:'fast',margin:10};
 await handle(q);
 assert.equal(result.kind,'plan');
 assert.ok(result.options.some(o=>o.legs.some(l=>l.regional&&l.op==='la_union')));
 assert.ok(paths.some(p=>p.endsWith('tuvisa/trip_updates')));
 assert.ok(paths.some(p=>p.endsWith('interurban/salidas')));
 assert.ok(!paths.some(p=>p.includes('/gtfs')));
 const {options}=result;
 paths.length=0;
 await handle({...q,options,kind:'watch'});
 assert.equal(result.tracking.length,options.length);
 await handle({...q,id:92,pref:'walk'});
 assert.ok(!paths.some(p=>/walk-bi|streets\.json/.test(p)),'changing preferences should reuse the street network')
});
