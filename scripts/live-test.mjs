import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {observedAt} from '../public/realtime.js';
import {publishedPosition} from '../public/services26.js';
import {isPublished} from '../public/live-status.js';

const stamp=1800000000;
const trip={uid:'a',op:'dbus',k:'5',path:[[0,0,0],[0,900,900]],stops:[{name:'A'},{name:'B'}],
 points:[['a',0],['b',900]],at:[0,0,900,900],times:[0,0,900,900],deltas:[0,0,24,24]};
const fix={x:2,z:317,d:317,stamp,pos:{},source:'Moveuskadi'};
test('Los horarios y retrasos nunca generan una posición pública',()=>{
 assert.equal(observedAt(trip,stamp),null);
 assert.equal(publishedPosition(trip,330,stamp),undefined);
 assert.ok(!isPublished({...fix,gps:false},stamp))
});
test('En Gasteiz la lectura se mantiene en su coordenada y desaparece al caducar',()=>{
 for(const delta of [0,20,90]){
  const v=observedAt({...trip,g:fix},stamp+delta);
  assert.deepEqual([v.x,v.z,v.d,v.i,v.stamp],[2,317,317,1,stamp])
 }
 for(const delta of [-32,91])assert.equal(observedAt({...trip,g:fix},stamp+delta),null);
 assert.equal(observedAt({...trip,g:{...fix,x:NaN}},stamp),null)
});
test('Las redes metropolitanas conservan el punto del operador y caducan sus fuentes',()=>{
 for(const [source,limit] of [['SIRI',180],['Moveuskadi',100],['Renfe',100]]){
  const r={...trip,fix:{...fix,source}};
  const a=publishedPosition(r,350,stamp),b=publishedPosition(r,430,stamp+limit);
  assert.ok(isPublished(b,stamp+limit));assert.deepEqual([a.x,a.z,b.x,b.z],[2,317,2,317]);
  assert.ok(!isPublished(b,stamp+limit+1));
  assert.equal(publishedPosition(r,430,stamp+limit+1),undefined)
 }
});
test('La entrada abre el mapa y las pantallas no ofrecen relojes artificiales ni recorridos de muestra',()=>{
 const read=f=>fs.readFileSync('public/'+f,'utf8');
 assert.doesNotMatch(read('index.html'),/id="stage"|bizi-world/);
 assert.match(read('index.html'),/location.replace\('\/mapa.html/);
 for(const p of ['index.html','viaje.html','mapa.html','conexiones.html']){
  assert.doesNotMatch(read(p),/id="(?:simulation|playback|netPlay|replay|scrub|netScrub|rideOpen)"|Simulación|Maqueta 3D/i)
 }
 for(const p of ['app.js','sky26.js','viaje.js','urban-clock.js','travel-worker.js','map25.js']){
  assert.doesNotMatch(read(p),/streetTour\(|simulate\(|simTime|\.simulated|\.simulation|simulación por horario|\bnetScrub\b/i)
 }
});

import {gpsMotion} from '../public/gps-motion.js';
const bend=[[0,0,0],[0,100,100],[100,100,200]];
const pos=(stamp,x,z,d,more={})=>({...more,uid:'real',stamp,x,z,d,path:bend,gps:true});
test('Movimiento visual solo entre dos observaciones, sobre la curva real, sin avanzar al futuro',()=>{
 const m=gpsMotion({ttl:90,duration:20,predictWindow:0}),a=pos(100,0,20,20),b=pos(130,100,100,200);
 assert.deepEqual(m.sample([a],100)[0].x,0);
 const start=m.sample([b],130)[0];assert.equal(start.interpolated,true);assert.equal(start.stamp,130);assert.deepEqual([start.x,start.z],[0,20]);
 const mid=m.sample([b],140)[0];assert.equal(mid.interpolated,true);assert.deepEqual([mid.x,mid.z],[10,100]);
 const end=m.sample([b],150)[0];assert.deepEqual([end.x,end.z],[100,100]);assert.equal(end.interpolated,false);
 assert.equal(m.sample([b],170)[0].x,100);assert.deepEqual([b.x,b.z,b.d],[100,100,200]);
 assert.deepEqual(m.sample([b],221),[]);
});
test('Sin GPS, lecturas viejas, viajes nuevos y cambios de recorrido no generan posiciones artificiales',()=>{
 const m=gpsMotion({ttl:90}),a=pos(100,0,20,20),b=pos(130,100,100,200);
 m.sample([a],100);m.sample([b],130);
 assert.equal(m.sample([a],131)[0].stamp,130);
 assert.deepEqual(m.sample([{...b,gps:false}],132),[]);
 assert.equal(m.sample([b],133)[0].interpolated,false);
 const c=pos(140,0,5,5,{pi:2});assert.equal(m.sample([c],140)[0].interpolated,false);
 assert.deepEqual(m.sample([pos(200,2,2,2)],145),[]);
});

// The estimate is explicitly bounded, starts from a genuine fix, and never
// rewrites the published coordinate or timestamp.
test('La velocidad GPS mantiene el avance continuo entre lecturas sin simular la flota',()=>{
 const path=[[0,0,0],[0,1000,1000]],m=gpsMotion({ttl:90});
 const a={uid:'bus',stamp:100,x:0,z:100,d:100,path,gps:true,gpsSpeed:8};
 const first=m.sample([a],110)[0],next=m.sample([a],115)[0];
 assert.equal(first.z,180);assert.equal(next.z,220);assert.equal(next.stamp,100);assert.ok(next.estimated&&next.animating);assert.equal(a.z,100);
 const limit=m.sample([a],146)[0];assert.equal(limit.z,460);assert.ok(!limit.animating);
 assert.equal(m.sample([a],170)[0].z,460);assert.deepEqual(m.sample([a],191),[]);
});
test('Una lectura sin velocidad no avanza hasta recibir otra; parada publicada frena',()=>{
 const path=[[0,0,0],[0,1000,1000]],m=gpsMotion({ttl:90}),a={uid:'bus',stamp:100,x:0,z:100,d:100,path,gps:true};
 assert.equal(m.sample([a],110)[0].z,100);
 const b={...a,stamp:120,d:200,z:200};m.sample([b],120);
 assert.equal(m.sample([b],125)[0].z,225);assert.equal(m.sample([b],130)[0].z,250);
 const stopped={...b,stamp:135,z:260,d:260,gpsSpeed:0};m.sample([stopped],135);
 assert.equal(m.sample([stopped],140)[0].z,260);assert.equal(m.sample([stopped],150)[0].z,260);
 assert.deepEqual(m.sample([{...stopped,gps:false}],151),[]);
});

import {forecastTramAt, local} from '../public/realtime.js';
import {isForecast} from '../public/live-status.js';
test('Los tranvías con previsión oficial vigente aparecen estimados y nunca como GPS',()=>{
 const clock=local(stamp).time,day=local(stamp).day;
 const tram={...trip,id:'tram1',k:'TG1',date:day,points:[['a',0,1],['b',900,2]],at:[clock-60,clock-60,clock+60,clock+70],times:[clock-65,clock-65,clock+55,clock+65],deltas:[5,5,5,5],reported:true};
 const update={feedKey:'euskotren/trip_updates',line:'TG1',stamp:stamp-20,trip:{id:'tram1',date:day,route:'tram-route',rel:0},stops:[{seq:2,a:{delay:5}}]};
 const ix=u=>({updates:new Map([['tram1',u]])});
 const a=forecastTramAt(tram,ix(update),stamp),b=forecastTramAt(tram,ix(update),stamp+5);
 assert.ok(a?.forecast&&a.estimated&&!a.gps&&isForecast(a,stamp));
 assert.ok(b.d>a.d&&a.stamp===b.stamp);assert.ok(!isPublished(a,stamp));
 assert.equal(forecastTramAt({...tram,g:fix},ix(update),stamp),null);
 for(const invalid of [{...update,stamp:stamp-181},{...update,feedKey:'tuvisa/trip_updates'},{...update,line:'TG2'},{...update,trip:{...update.trip,rel:3}},{...update,trip:{...update.trip,date:'19900101'}},{...update,stops:[{seq:99,a:{delay:5}}]},{...update,stops:[]}])assert.equal(forecastTramAt(tram,ix(invalid),stamp),null);
 assert.equal(forecastTramAt({...tram,reported:false},ix(update),stamp),null);
 assert.equal(forecastTramAt({...tram,k:'5'},ix(update),stamp),null);
 assert.equal(forecastTramAt(tram,{updates:new Map()},stamp),null);
 assert.equal(forecastTramAt(tram,ix(update),stamp+80),null);
 assert.ok(!isForecast(a,stamp+181));
});
