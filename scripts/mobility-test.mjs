import {cities,placesFor} from '../public/planner-scope.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {locations,readLayer,filterLayer,terminals,photoAge} from '../public/layers28.js';
import {town, townCentre} from '../public/territory.js';
import {arrange} from '../public/pins28.js';
import {airportBoard} from '../public/board28.js';
import {stationSchedule} from '../public/rail.js';
import {unpack} from '../public/regional.js';
import {swSource} from './pwa-build.mjs';
import edge from '../edge.js';
const get=k=>JSON.parse(fs.readFileSync('public/data/'+k+'.json'));
const api=path=>edge.fetch(new Request('https://localhost/api/metro/'+path));
const now=Date.parse('2026-12-28T17:10:30+01:00')/1000;
const catalogue=c=>locations(c,get('mobility-'+c));
const photos=JSON.parse(fs.readFileSync('camera-list.json'));
for(const c of ['bi','ss']){
 test(c+' · catálogo sin lecturas, claves únicas, ubicación y caché PWA',()=>{
  let a=catalogue(c),sw=swSource();
  assert.equal(new Set(a.map(p=>p.id)).size,a.length);
  for(const p of a){
   assert.equal(town(p.x,p.z),c,p.name);
   assert.ok(p.name&&p.kind&&p.q);
   assert.ok(!('free' in p)&&!('at' in p));
   if(p.kind==='camera')assert.equal(photos[p.id],c)
  }
  for(const [k,min] of Object.entries(c==='bi'?{parking:11,camera:100,taxi:50,bike:170}:{parking:16,camera:6,taxi:20,bike:65}))assert.ok(a.filter(p=>p.kind===k).length>=min);
  for(const f of ['mobility-'+c,'rail-'+c])assert.ok(sw.includes('/data/'+f+'.json'));
  assert.ok(sw.includes('/mobility28.js')&&!sw.includes('/api/metro/'))
 });
 test(c+' · salidas y llegadas de Renfe y autobuses del aeropuerto',()=>{
  const ids=c==='bi'?['13200','bizkaibus','A3247']:['11511','ekialdebus','BI01'];
  const rail=unpack(get('rail-'+c)),area=get('area-'+ids[1]),day=rail.dates[1];
  const trains=stationSchedule(rail,day),air=airportBoard(area,c,day);
  for(const d of ['salidas','llegadas']){
   assert.ok(trains[d].length&&trains[d].every(p=>p.home.id===ids[0]));
   assert.ok(air[d].length&&air[d].every(p=>p.code===ids[2]&&p.time>=0&&p.time<86400))
  }
  assert.throws(()=>airportBoard(area,c,'20990502'));
  for(const p of terminals(c)){
   assert.equal(town(p.x,p.z),c);
   const spots=p.kind==='air'?Object.values(area.stops).filter(a=>/aireportu/i.test(a[2])):[[rail.stops[ids[0]].x,rail.stops[ids[0]].z]];
   assert.ok(spots.some(([x,z])=>Math.hypot(x-p.x,z-p.z)<100))
  }
 })
}
test('Plazas libres, recuento cero, ausencia, lecturas caducadas y cambios de id',()=>{
 const list=catalogue('ss').filter(p=>p.kind==='parking'),ref=townCentre('ss');
 const r=readLayer('ss','parking',list,{rows:list.slice(0,5).map((p,i)=>({name:i===4?'Otra calle':p.name,id:p.id,free:[0,1,null,9,10][i],wall:i===3?'2026-12-28 15:58:00':'2026-12-28 17:08:55'}))},now,ref);
 assert.deepEqual(r.filter(p=>p.value!=null).map(p=>p.value).sort(),[0,1]);
 assert.equal(filterLayer(r,'','',true).length,1);assert.equal(r.find(p=>p.value===0).badge,'Completo');
 const bi=catalogue('bi').find(p=>p.kind==='parking');
 const data={rows:[{...bi,free:2,at:now,queried:true}]};
 assert.equal(readLayer('bi','parking',[bi],data,now,ref)[0].value,2);
 assert.equal(readLayer('bi','parking',[bi],data,now+185,ref)[0].value,null)
});
test('GBFS distingue alquiler, devolución, cierre y caducidad',()=>{
 const ps=catalogue('bi').filter(p=>p.src==='bw').slice(0,3);
 const data={rows:ps.map(({id},i)=>({id,at:i===2?now-301:now,bikes:4,docks:6,take:i===0,give:i===1}))};
 const a=readLayer('bi','bike',ps,data,now,townCentre('bi')),b=readLayer('bi','bike',ps,data,now,townCentre('bi'),true);
 assert.equal(filterLayer(a,'BizkaiBizi','bw',true).length,1);assert.equal(b[0].value,6);assert.notEqual(a[0].id,b[0].id);
 assert.equal(b.find(p=>p.id===ps[2].id).badge,'Antiguo')
});
test('Cámaras limitadas al inventario y sin confundir la descarga con la captura',async()=>{
 for(const id of ['bi/camera/gv-807','ss/camera/ay-15','ss/camera/gv-999999','bi/camera/https:'])assert.equal((await api(id)).status,404);
 assert.equal(photoAge('',now),'unknown');assert.equal(photoAge(new Date((now-960)*1000).toUTCString(),now),'old')
});
test('Caducidad de incidencias y selección de un icono superpuesto',()=>{
 const base={stamp:now,rows:[{id:'one',name:'Obra',kind:'incident',src:'ct',lat:43.26,lon:-2.93}]};
 const get=t=>readLayer('bi','incident',[],base,t,townCentre('bi'));
 assert.equal(get(now).length,1);assert.equal(get(now+541).length,0);
 const pt={id:'selected'};
 assert.equal(arrange([{id:'first'},pt],pt,()=>({x:120,y:140}),500,500).result[0].p,pt)
});
test('En las vistas de ciudad y el mapa general solo aparecen las tres capitales',()=>{
 assert.deepEqual(cities,['vg','bi','ss']);
 assert.deepEqual(placesFor(null).map(p=>p.c),cities);
 assert.ok(!fs.readFileSync('public/viaje.html','utf8').includes('Arrasate'));
 const sw=swSource();
 assert.ok(!sw.includes('/data/model-ar.json'));
 for(const name of ['area-arrasate','search-ar','walk-ar'])assert.ok(sw.includes('/data/'+name+'.json'));
 assert.ok(!fs.readFileSync('public/planner.js','utf8').includes('Arrasate'))
})
