import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {programme,disruptions,restrict,forecast,weatherAt,works,midnight,sunlight,culture,incidents} from '../public/context.js';
import {advise,crosses} from '../public/prediction.js';
import {applyUpdates,board,travelFraction,smoothPositions,vehicleAt} from '../public/realtime.js';
import {schedule,along} from '../public/network.js';
import {platforms,sections,streetScene} from '../public/street-scene.js';
import * as T from '../public/lib/three.module.min.js';
import {colors} from '../public/icons.js';
import {router} from '../public/router.js';
import {streetGraph} from '../public/graph.js';
import {central,train} from '../public/directory.js';
import edge from '../edge.js';
const get=name=>JSON.parse(fs.readFileSync('public/data/'+name+'.json')),net=get('network');
const day='20261227',start=midnight(day),sec=3600;
const weather=forecast({hourly:{time:['2026-12-27T09:00','2026-12-27T10:00','2026-12-28T00:00'],precipitation_probability:[95,2,62],temperature_2m:[7,7,3],precipitation:[2.3,0,.2],wind_gusts_10m:[60,7,14]},daily:{time:['2026-12-27'],sunrise:['2026-12-27T08:40'],sunset:['2026-12-27T17:42']}});
test('Luz de Vitoria en la hora civil, noche y cambios estacionales sin red',()=>{
 assert.equal(weatherAt(weather,day,86410).prob,62);
 assert.equal(sunlight(weather,day,43200).rise,31200);
 assert.equal(sunlight(weather,day,43200).part,'Día');
 assert.equal(sunlight(weather,day,63720).part,'Atardecer');
 assert.equal(sunlight(weather,day,22*sec).light,0);
 const winter=sunlight(null,day,31000),summer=sunlight(null,'20270621',43200);
 assert.ok(Math.abs(winter.rise-31200)<900&&Math.abs(winter.set-63720)<900);
 assert.ok(summer.set>21*sec&&summer.rise<winter.rise);
 assert.throws(()=>forecast({hourly:{time:[]}}));
});
test('Obras, incidencias y agenda se acotan al lugar y al momento de paso',()=>{
 const raw={latitud:42.85,longitud:-2.675,nombre:'Corte total',fie:'27/12/2026 10:00',ffe:'27/12/2026 11:00'};
 const [point]=works({elementos:[raw,{...raw,longitud:0},{...raw,ffe:null}]});
 assert.ok(point.closure);assert.equal(point.end-start,39600);
 const l={points:[[-520,0],[520,0]],depart:35500,arrive:37500};
 assert.ok(crosses(l,point,start));
 assert.ok(!crosses({...l,depart:32500},point,start));
 assert.ok(!crosses(l,{...point,z:180},start));
 assert.ok(!crosses(l,point,start+86400));
 const [incident]=incidents({rows:[{...raw,tipo:'Accidente'}]},start+36300);
 assert.equal(incident.end-incident.start,600);
 assert.ok(!crosses(l,incident,start+3600));
 const concert={nameEs:'Concierto de prueba',establishmentEs:'Iradier Arena',startDate:'2026-12-27',openingHoursEs:'20:30'};
 assert.equal(culture({items:[concert,concert,{...concert,openingHoursEs:''},{...concert,establishmentEs:'Sala desconocida'}]},day).length,1)
});
test('Cada suspensión de TUVISA identifica una línea y una plataforma existentes',()=>{
 for(const r of disruptions){
  for(const [k,ids] of Object.entries(r.lines))for(const id of ids)assert.ok(net.stops[id].lines.includes(k),id+' / '+k);
  const trips=applyUpdates(schedule(net,r.day)),filtered=restrict(trips,r.day);
  let suppressed=0;
  for(let t of filtered)for(let [j,[id]] of t.points.entries()){
   const closed=r.lines[t.k]?.includes(id)&&t.at[j*2]<r.to&&t.at[j*2+1]>=r.from;
   assert.equal(!!t.skip?.has(j),!!closed);
   if(closed)suppressed++
  }
  assert.ok(suppressed>15);
  const k=Object.keys(r.lines)[0],sid=r.lines[k][0];
  assert.ok(board(filtered,sid,r.from).every(p=>p.t.k!==k||p.eta>=r.to));
  assert.ok(trips.every(t=>!t.skip));
 }
});
test('El mal tiempo penaliza más la bici y favorece salir al pasar el chaparrón',()=>{
 function route(kind,depart){
  return {start:depart,end:depart+900,notices:[],score:900,legs:[{kind,sec:900,points:[[0,0],[12,0]],depart,arrive:depart+900}]}
 }
 const ctx={day,points:[],weather},t=9*sec;
 const rain=advise(route('bike',t),ctx,t,false,t),walk=advise(route('walk',t),ctx,t,false,t);
 assert.ok(rain.score>walk.score&&rain.advice.why.length>0);
 const later=advise(route('bike',10*sec-180),ctx,10*sec-180,false,t);
 assert.equal(later.start,10*sec);assert.equal(later.legs[0].arrive,later.end);
 const offline=advise(route('walk',t),{day},t,false,t);
 assert.ok(offline.advice.partial);assert.equal(offline.advice.margin,0)
});
test('Una vía ciclista cortada no se recorre en bici, mantiene el enlace peatonal',()=>{
 const graph=streetGraph({nodes:[0,0,100,0,200,0],edges:[0,1,7,0,1,2,7,0],names:['Prueba']});
 const a=graph.snap({x:0,z:0}),b=graph.snap({x:200,z:0});
 assert.equal(graph.leg(graph.tree(a,true,true),b).dismount,0);
 assert.ok(graph.leg(graph.tree(a,true,true,Infinity,false,[{x:60,z:0}]),b).dismount>=100)
});
test('Rutas a eventos con tiempo suficiente, sin mover el horario del vehículo',()=>{
 const graph=streetGraph(get('streets')),plan=router(graph,net.stops);
 for(const p of [programme[1],programme[2],programme[3],programme[4]]){
  const trips=restrict(applyUpdates(schedule(net,p.day)),p.day);
  const result=plan({a:central,b:p,time:p.time-1200,arrive:true,trips,context:{day:p.day,reserved:1200,points:programme}});
  assert.ok(result.length>=2,p.name);
  for(const route of result){
    assert.ok(route.end<=p.time-1200&&route.start>=0);
    assert.equal(route.advice.short,0);
    assert.ok(route.legs.every((l,j)=>l.depart>=(!j?route.start:route.legs[j-1].arrive)&&l.arrive-l.depart===l.sec));
    for(const l of route.legs.filter(l=>l.kind==='ride')){
     assert.ok(trips.some(t=>t.k===l.k&&t.points.some(([id],j)=>id===l.board&&t.at[j*2+1]===l.depart&&!t.skip?.has(j))));
    }
  }
  assert.ok(result.some(r=>r.advice.hits.some(h=>h.id===p.id)))
 }
 const rain=plan({a:central,b:train,time:9*sec,trips:applyUpdates(schedule(net,day)),context:{day,weather,points:[]}});
 assert.ok(rain.every(r=>r.start>=9*sec));
});
test('Suavizado sin saltos al cambiar la estimación y sin modificar lecturas GPS',()=>{
 for(const n of [10,70,200]){
   assert.equal(travelFraction(0,n),0);assert.ok(Math.abs(travelFraction(n,n)-1)<1e-10);
   assert.ok(travelFraction(.05*n,n)<.05);assert.equal(travelFraction(n/2,n),.5)
 }
 const smooth=smoothPositions(),path=[[0,0,0],[0,320,320]];
 const make=d=>({t:{uid:'x',path,g:{z:88}},d,...along(path,d)});
 smooth([make(10)],10);
 const v=make(90);smooth([v],10.1);assert.equal(v.d,10);assert.equal(v.t.g.z,88);
 const reset=make(80);smooth([reset],22,false);assert.equal(reset.d,80)
});
test('Marquesinas y vehículos articulados con todas sus coordenadas finitas',()=>{
 const built=platforms(net);
 assert.equal(built.length,Object.keys(net.stops).length);
 assert.ok(built.every(p=>Number.isFinite(p.yaw)&&Number.isFinite(p.x+p.z)));
 const all=applyUpdates(schedule(net,day));
 for(const k of ['TG1','TG2','A','B','1']){
   const t=all.find(p=>p.k===k);
   for(const time of [t.base,(t.at[0]+t.at.at(-1))*.5,t.at.at(-1)]){
     const v=vehicleAt(t,time),b=sections(v);
     assert.equal(b.length,k==='1'?1:k.startsWith('TG')?5:2);
     assert.ok(b.every(a=>Number.isFinite(a.x+a.z+a.yaw)))
   }
 }
 const scene=new T.Scene(),render=streetScene(scene,net),v=vehicleAt(all[0],all[0].at[2]);
 render.render({...v,dist:900},[v],colors,new Set(Object.keys(net.lines)),null,1);
 assert.ok(scene.children.some(m=>m.count>0));
 for(const m of scene.children)assert.ok(m.instanceMatrix.array.slice(0,16*m.count).every(Number.isFinite));
});
test('Intermediario de contexto limita orígenes, fechas y antigüedad de Trafikoa',async()=>{
 const original=globalThis.fetch;
 const xml='<?xml version="1.0" encoding="ISO-8859-1"?><raiz><incidenciaGeolocalizada><tipo>Avería</tipo><longitud>-2.67</longitud><latitud>42.85</latitud></incidenciaGeolocalizada></raiz>';
 const req=p=>edge.fetch(new Request('https://localhost/api/'+p));
 try{
  let age=0;
  globalThis.fetch=async url=>{
   assert.equal(new URL(url).hostname,'apps.trafikoa.euskadi.eus');
   return new Response(xml,{headers:{date:new Date(Date.now()-age).toUTCString()}})
  };
  assert.equal((await (await req('incidents')).json()).rows[0].tipo,'Avería');
  age=700000;assert.equal((await req('incidents')).status,503);
  assert.equal((await req('events/20150101')).status,400);
  assert.equal((await req('events/not-a-day')).status,404)
 }finally{globalThis.fetch=original}
})

test('Una alerta de una expedición no suprime las demás salidas de su línea',async()=>{
 const {liveIndex,local,alertApplies}=await import('../public/realtime.js');
 const stamp=Date.parse('2026-12-27T12:04:16+01:00')/1000;
 const t=schedule(net,local(stamp).day).filter(t=>t.k==='6'&&t.base<43456&&t.times.at(-1)>43456);
 assert.ok(t.length>1);
 const data={'tuvisa/alerts':{header:{stamp},items:[{alert:{effect:1,scope:[{route:'6',trip:{id:t[0].id}}],period:[{start:stamp-20,end:stamp+60}]}}]}};
 const idx=liveIndex(net,data,stamp);
 const running=applyUpdates(t,idx,stamp);
 assert.equal(running.length,t.length-1);
 assert.ok(!running.some(a=>a.id===t[0].id));
 assert.ok(!alertApplies(idx.alerts[0],'6',t[1].id,day,43456,43656,[]));
 assert.equal(liveIndex(net,data,stamp+61).alerts.length,0)
})
test('AEMET y Open Data Euskadi cubren fallos sin inventar probabilidades ni avisos',async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async url=>{
   if(url.includes('aemet.es'))return new Response('<root><dia fecha="2026-12-27" orto="08:40" ocaso="17:43"><estado_cielo periodo="12" descripcion="Cubierto">16</estado_cielo><temperatura periodo="12">6</temperatura><viento periodo="12"><velocidad>7</velocidad></viento><precipitacion periodo="12">0.3</precipitacion><prob_precipitacion periodo="0713">85</prob_precipitacion></dia></root>');
   if(url.includes('api.euskadi.eus'))return Response.json({incidences:[{latitude:42.85,longitude:-2.675,startDate:'2019-01-01T10:01:00'}]});
   return new Response('Error',{status:503})
  };
  const proxy=async p=>(await edge.fetch(new Request('https://localhost/api/'+p))).json();
  const data=forecast(await proxy('weather'));
  const hour=weatherAt(data,day,43200);
  assert.equal(data.source,'AEMET');assert.equal(hour.temp,6);assert.equal(hour.prob,null);assert.equal(hour.wind,7);assert.equal(hour.mm,.3);
  assert.equal(data.sun[day].rise,31200);
  const recent=await proxy('incidents');assert.ok(recent.partial);assert.deepEqual(recent.rows,[])
 }finally{globalThis.fetch=original}
})
