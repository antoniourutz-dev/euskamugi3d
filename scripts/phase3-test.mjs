import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import edge from '../edge.js';
import {swSource} from './pwa-build.mjs';
import {mergeBusData} from '../public/link-live.js';
import {markScheduleMirror,extractAlerts} from '../public/services26.js';
import {loadFavorites,isFavoriteStop,toggleFavoriteStop} from '../public/favorites.js';
import {parseAemetAtomLinks,parseAemetCap,parseEuskalmetAlerts,dedupeWeatherAlerts,activeWeatherAlerts,formatWeatherAlert,weatherAlertMargin,madridToEpoch} from '../public/weather-alerts.js';
import {advise} from '../public/prediction.js';
import {normalizeIncidents,crossesIncidents,routeCities,routeAdvisories} from '../public/route-context.js';
import {project} from '../public/network.js';

test('Feeds CTB directos para Bizkaibus, Metro Bilbao, La Unión, Kbus y Lejoan Busa',async()=>{
 const original=global.fetch;
 const seen=new Map();
 try{
  global.fetch=async url=>{
   seen.set(url,true);
   return new Response(new Uint8Array([10,2,8,1]),{status:200,headers:{'Content-Type':'application/octet-stream'}})
  };
  const paths=[
   ['/api/bizkaibus/positions','baliabideak.bizkaia.eus/Bizkaibus/GTFSRealTime/FeedVehiculos.pb'],
   ['/api/bizkaibus/ctb/trip_updates','baliabideak.bizkaia.eus/Bizkaibus/GTFSRealTime/FeedTripUpdates.pb'],
   ['/api/bizkaibus/alerts','baliabideak.bizkaia.eus/Bizkaibus/GTFSRealTime/FeedAlerts.pb'],
   ['/api/metro_bilbao/ctb/positions','ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/metro-bilbao-vehicle-positions.pb'],
   ['/api/metro_bilbao/ctb/trip_updates','ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/metro-bilbao-trip-updates.pb'],
   ['/api/metro_bilbao/alerts','ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/metro-bilbao-service-alerts.pb'],
   ['/api/la_union/positions','ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/la-union-vehicle-positions.pb'],
   ['/api/la_union/alerts','ctb-gtfs-rt.s3.eu-south-2.amazonaws.com/la-union-service-alerts.pb'],
   ['/api/kbus/trip_updates','data.ctb.eus/saeopendata/kbus/FeedTripUpdates.pb'],
   ['/api/lejoan_busa/trip_updates','data.ctb.eus/saeopendata/lejoanbusa/FeedTripUpdates.pb']
  ];
  for(const [path,expectHost] of paths){
   const res=await edge.fetch(new Request('https://euskamugi3d.vercel.app'+path));
   assert.equal(res.status,200,path);
   assert.ok([...seen.keys()].some(u=>u.includes(expectHost)),'Esperado '+expectHost)
  }
 }finally{global.fetch=original}
});

test('mergeBusData combina feeds primarios y CTB priorizando la lectura más reciente',()=>{
 const a={stamp:100,items:new Map([['T1',{stamp:100,delay:60}],['T2',{stamp:90,delay:0}]])};
 const b={stamp:140,items:new Map([['T1',{stamp:140,delay:180}],['T3',{stamp:130,delay:-30}]])};
 const merged=mergeBusData(a,null,b);
 assert.equal(merged.stamp,140);
 assert.equal(merged.items.get('T1').delay,180);
 assert.equal(merged.items.get('T2').delay,0);
 assert.equal(merged.items.get('T3').delay,-30);
 const empty=mergeBusData(null,undefined);
 assert.equal(empty.stamp,0);
 assert.equal(empty.items.size,0)
});

test('markScheduleMirror detecta RT de Euskotren que copia horario teórico sin retraso real',()=>{
 const zeroRuns=[
  {op:'euskotren',k:'L3',deltas:[0,0,0,0],fix:null},
  {op:'euskotren',k:'L3',deltas:[0,0,0,0],fix:null}
 ];
 markScheduleMirror('euskotren',zeroRuns);
 assert.ok(zeroRuns.every(r=>r.scheduleMirror));

 const realRuns=[
  {op:'euskotren',k:'L3',deltas:[0,0,0,0],fix:null},
  {op:'euskotren',k:'L3',deltas:[120,120],fix:null}
 ];
 markScheduleMirror('euskotren',realRuns);
 assert.ok(realRuns.every(r=>!r.scheduleMirror));

 const dbusRuns=[
  {op:'dbus',k:'28',deltas:[0,0],fix:null},
  {op:'dbus',k:'28',deltas:[0,0],fix:null}
 ];
 markScheduleMirror('dbus',dbusRuns);
 assert.ok(dbusRuns.every(r=>!r.scheduleMirror))
});

test('extractAlerts normaliza avisos GTFS-RT en español y filtra caducados',()=>{
 const now=1767268800;
 const settings=[{k:'A3247',route:'R_3247',stops:[{id:'S1',key:'bizkaibus/S1'}]}];
 const feed={header:{stamp:now},items:[
  {alert:{
   period:[{start:now-600,end:now+3600}],
   title:{list:[{lang:'eu',text:'Abisua'},{lang:'es',text:'Desvío por obras'}]},
   text:{list:[{lang:'es',text:'Parada anulada temporalmente.'}]},
   scope:[{route:'R_3247'},{stop:'S1'}]
  }},
  {alert:{
   period:[{start:now-7200,end:now-300}],
   title:{list:[{lang:'es',text:'Aviso caducado'}]},
   scope:[{route:'R_3247'}]
  }}
 ]};
 const alerts=extractAlerts('bizkaibus',feed,settings,now);
 assert.equal(alerts.length,1);
 assert.equal(alerts[0].title,'Desvío por obras');
 assert.deepEqual(alerts[0].lines,['A3247']);
 assert.deepEqual(alerts[0].stops,['bizkaibus/S1'])
});

test('favorites.js aísla ciudades, deduplica, aplica límite de 12 y tolera fallo de storage',()=>{
 const map=new Map();
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const a=toggleFavoriteStop('vg',{id:'1001',name:'Angulema',x:10,z:20,lines:['TG1','TG2']},storage);
 assert.equal(a.ok,true);assert.equal(a.saved,true);
 assert.equal(isFavoriteStop('vg','1001',storage),true);
 assert.equal(isFavoriteStop('bi','1001',storage),false);
 const off=toggleFavoriteStop('vg',{id:'1001',name:'Angulema',x:10,z:20},storage);
 assert.equal(off.saved,false);
 assert.equal(loadFavorites('vg',storage).length,0);
 for(let i=0;i<15;i++)toggleFavoriteStop('bi',{id:'s'+i,name:'Parada '+i,x:i,z:i,lines:['L1']},storage);
 assert.equal(loadFavorites('bi',storage).length,12);
 const broken={getItem:()=>{throw Error('quota')},setItem:()=>{throw Error('quota')}};
 assert.deepEqual(loadFavorites('vg',broken),[]);
 assert.equal(toggleFavoriteStop('vg',{id:'1',name:'X',x:0,z:0},broken).ok,false)
});

test('weather-alerts.js parsea AEMET CAP 1.2, filtra verdes y soporta Euskalmet y /api/weather/alerts',async()=>{
 const futureStart=new Date(Date.now()-1800*1000).toISOString();
 const futureEnd=new Date(Date.now()+4*3600*1000).toISOString();
 const atom=`<feed xmlns="http://www.w3.org/2005/Atom">
  <link rel="self" href="https://www.aemet.es/documentos_d/eltiempo/prediccion/avisos/rss/CAP_AFAC75_ATOM.xml"/>
  <entry><link rel="alternate" href="http://www.aemet.es/documentos_d/eltiempo/prediccion/avisos/Z_CAP_C_LEMM_20270101_V.xml"/></entry>
  <entry><link rel="alternate" href="https://www.aemet.es/documentos_d/eltiempo/prediccion/avisos/Z_CAP_C_LEMM_20270101_G.xml"/></entry>
 </feed>`;
 const links=parseAemetAtomLinks(atom);
 assert.equal(links.length,2);
 assert.ok(links[0].startsWith('https://'));

 const capWind=`<alert><info><language>en-GB</language><event>Wind</event><severity>Moderate</severity><onset>${futureStart}</onset><expires>${futureEnd}</expires><area><areaDesc>Bizkaia</areaDesc><geocode><valueName>AEMET-Meteoalerta zona</valueName><value>754801</value></geocode></area></info>
 <info><language>es-ES</language><event>Viento</event><severity>Moderate</severity><headline>Aviso amarillo por viento</headline><description>Rachas de 80 km/h</description><onset>${futureStart}</onset><expires>${futureEnd}</expires><parameter><valueName>AEMET-Meteoalerta nivel</valueName><value>amarillo</value></parameter><area><areaDesc>Litoral de Bizkaia</areaDesc><geocode><valueName>AEMET-Meteoalerta zona</valueName><value>754801</value></geocode></area></info></alert>`;
 const capGreen=`<alert><info><language>es-ES</language><event>Sin aviso</event><severity>Minor</severity><onset>${futureStart}</onset><expires>${futureEnd}</expires><parameter><valueName>AEMET-Meteoalerta nivel</valueName><value>verde</value></parameter><area><areaDesc>Llanada Alavesa</areaDesc><geocode><valueName>AEMET-Meteoalerta zona</valueName><value>750102</value></geocode></area></info></alert>`;

 const parsed=parseAemetCap(capWind);
 assert.equal(parsed.length,1);
 assert.equal(parsed[0].level,'amarillo');
 assert.equal(parsed[0].event,'Viento');
 assert.deepEqual(parsed[0].cities,['bi']);
 assert.equal(parseAemetCap(capGreen).length,0);
 assert.match(formatWeatherAlert(parsed[0]),/Aviso amarillo por viento hasta las \d\d:\d\d · AEMET/);
 assert.equal(weatherAlertMargin(parsed),3);

 const euskalmet=parseEuskalmetAlerts([{level:'orange',event:'Lluvia persistente',from:futureStart,to:futureEnd,territory:'Gipuzkoa'}]);
 assert.equal(euskalmet.length,1);
 assert.equal(euskalmet[0].level,'naranja');
 assert.deepEqual(euskalmet[0].cities,['ss']);
 assert.equal(weatherAlertMargin(euskalmet),6);

 const original=global.fetch;
 try{
  global.fetch=async url=>{
   if(url.includes('CAP_AFAC75_ATOM.xml'))return new Response(atom,{status:200});
   if(url.endsWith('_V.xml'))return new Response(capWind,{status:200});
   if(url.endsWith('_G.xml'))return new Response(capGreen,{status:200});
   return new Response(null,{status:404})
  };
  const rBi=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/weather/alerts/bi'));
  assert.equal(rBi.status,200);
  assert.match(rBi.headers.get('cache-control')||'',/s-maxage=300/);
  const jBi=await rBi.json();
  assert.equal(jBi.source,'AEMET');
  assert.equal(jBi.alerts.length,1);
  assert.equal(jBi.alerts[0].event,'Viento');
  const rVg=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/weather/alerts/vg'));
  assert.equal(rVg.status,200);
  assert.equal((await rVg.json()).alerts.length,0)
 }finally{global.fetch=original}
});

test('prediction.js añade aviso meteorológico oficial y margen en rutas al aire libre',()=>{
 const day='20270102';
 const startEpoch=madridToEpoch(day,32400),endEpoch=madridToEpoch(day,39600);
 const route={
  start:32400,end:33600,score:1200,notices:[],
  legs:[{kind:'walk',depart:32400,arrive:33600,sec:1200,points:[[0,0],[500,0]]}]
 };
 const out=advise(route,{
  day,city:'vg',weather:null,points:[],
  weatherAlerts:[{level:'naranja',event:'Viento',cities:['vg'],onset:startEpoch-600,expires:endEpoch,source:'AEMET'}]
 },32400,false,32400);
 assert.ok(out.advice.margin>=6);
 assert.ok(out.advice.why.some(w=>w.includes('Aviso naranja por viento')))
});

test('route-context.js cruza incidencias Trafikoa en superficie e ignora túneles de metro y días futuros',()=>{
 const [bx,bz]=project(-2.935,43.263);
 const [farX,farZ]=project(-2.85,43.263);
 const inc=normalizeIncidents('bi',{rows:[
  {id:'tr-1',src:'tr',category:'Obras',name:'BI-631 · Retención',detail:'Sentido Bilbao',lon:-2.935,lat:43.263},
  {id:'ct-far',src:'ct',category:'Obra',name:'Lejana',lon:-2.85,lat:43.263}
 ]});
 assert.equal(inc.length,2);
 const busLeg={kind:'ride',type:'bus',points:[[bx-400,bz],[bx+400,bz]],board:{x:bx-400,z:bz,c:'bi'},alight:{x:bx+400,z:bz,c:'bi'}};
 const metroLeg={kind:'ride',type:'metro',points:[[bx-600,bz],[bx+600,bz]],board:{x:bx-600,z:bz,c:'bi'},alight:{x:bx+600,z:bz,c:'bi'}};
 assert.equal(crossesIncidents([busLeg],inc).length,1);
 assert.equal(crossesIncidents([metroLeg],inc).length,0);
 assert.equal(crossesIncidents([{kind:'walk',points:[[farX-30,farZ],[farX+30,farZ]]}],inc).length,1);

 const day='20270102';
 const opt={start:36000,end:38000,legs:[busLeg]};
 const wx=[{level:'amarillo',event:'Lluvia',cities:['bi'],onset:madridToEpoch(day,32400),expires:madridToEpoch(day,43200),source:'AEMET'}];
 assert.deepEqual(routeCities({a:{c:'vg'},b:{c:'bi'}},opt),['vg','bi']);
 const todayAdv=routeAdvisories({option:opt,day,cities:['vg','bi'],incidents:inc,weatherAlerts:wx,isToday:true});
 assert.equal(todayAdv.weather.length,1);
 assert.equal(todayAdv.incidents.length,1);
 const futureAdv=routeAdvisories({option:opt,day,cities:['vg','bi'],incidents:inc,weatherAlerts:wx,isToday:false});
 assert.equal(futureAdv.weather.length,1);
 assert.equal(futureAdv.incidents.length,0)
});

test('HTML y Service Worker incluyen los nuevos puntos de anclaje y módulos de Ola 3A',()=>{
 const mapa=read('public/mapa.html','utf8');
 const viaje=read('public/viaje.html','utf8');
 const sw=swSource();
 assert.ok(mapa.includes('id="favStops"'));
 assert.ok(mapa.includes('id="trafikoaOpen"')&&mapa.includes('id="trafikoaCount"'));
 assert.ok(viaje.includes('id="routeContext26"'));
 for(const asset of ['/favorites.js','/weather-alerts.js','/route-context.js'])assert.ok(sw.includes(asset),'Falta en SW: '+asset)
});
