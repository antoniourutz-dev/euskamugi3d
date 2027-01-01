import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import edge from '../edge.js';
import {swSource} from './pwa-build.mjs';
import {project} from '../public/network.js';
import {town,townCentre} from '../public/territory.js';
import {valid} from '../public/address26.js';
import {serviceResults} from '../public/service-data.js';
import {healthCategories,dutyLink,prettyHealthName,formatPhone,nearbyHealth,nearestHealthSummary} from '../public/health-data.js';
import {nearestAirStation,formatAirSummary,formatPollenSummary,pollenCities} from '../public/env-data.js';
import {shouldQueryNora,parseNoraItems} from '../public/nora.js';

test('/api/health/(vg|bi|ss|ar) filtra DEA y farmacias por área y respeta Last-Modified',async()=>{
 const original=global.fetch;
 const deaGeo={
  type:'FeatureCollection',
  features:[
   {id:1,geometry:{type:'Point',coordinates:[-2.6725,42.8452]},properties:{codigo_dea:'D1',organismo:'AYUNTAMIENTO DE VITORIA',direccion:'Plaza España 1',municipio:'Vitoria-Gasteiz',ubicacion:'Vestíbulo principal',horario:'24 horas '}},
   {id:2,geometry:{type:'Point',coordinates:[-2.934,43.263]},properties:{codigo_dea:'D2',organismo:'MUSEO BILBAO',direccion:'Abandoibarra 2',municipio:'Bilbao',ubicacion:'Recepción',horario:'10:00 - 20:00'}},
   {id:3,geometry:{type:'Point',coordinates:[-1.985,43.321]},properties:{codigo_dea:'D3',organismo:'AYUNTAMIENTO DONOSTIA',direccion:'Ijentea 1',municipio:'Donostia',ubicacion:'Acceso',horario:'24 horas'}},
   {id:4,geometry:{type:'Point',coordinates:[-2.490,43.065]},properties:{codigo_dea:'D4',organismo:'POLIDEPORTIVO ARRASATE',direccion:'Musakola 4',municipio:'Arrasate',ubicacion:'Entrada',horario:'08:00 - 21:00'}},
   {id:5,geometry:{type:'Point',coordinates:[-3.70,40.41]},properties:{codigo_dea:'OUT',organismo:'FUERA',direccion:'Lejos',municipio:'Madrid',ubicacion:'',horario:''}}
  ]
 };
 const farmGeo={
  type:'FeatureCollection',
  features:[
   {id:10,geometry:{type:'Point',coordinates:[-2.673,42.846]},properties:{idif:'F1',titular1:'LOPEZ PEREZ, Ana',direccion:'Dato 12',municipio:'VITORIA-GASTEIZ',telefono:'945123456'}},
   {id:11,geometry:{type:'Point',coordinates:[-2.935,43.262]},properties:{idif:'F2',titular1:'MADARIAGA, Jon',direccion:'Gran Vía 10',municipio:'BILBAO',telefono:'944219945'}},
   {id:12,geometry:{type:'Point',coordinates:[-1.984,43.320]},properties:{idif:'F3',titular1:'ETXEBERRIA, Maite',direccion:'Hernani 8',municipio:'DONOSTIA',telefono:'943421122'}},
   {id:13,geometry:{type:'Point',coordinates:[-2.489,43.064]},properties:{idif:'F4',titular1:'URIBE, Ane',direccion:'Ferrerias 5',municipio:'ARRASATE',telefono:'943791122'}}
  ]
 };
 try{
  global.fetch=async url=>{
   if(String(url).includes('desfibriladores.geojson'))return new Response(JSON.stringify(deaGeo),{status:200,headers:{'Content-Type':'application/json','Last-Modified':'Tue, 27 Oct 2026 06:18:07 GMT'}});
   if(String(url).includes('farmacias.geojson'))return new Response(JSON.stringify(farmGeo),{status:200,headers:{'Content-Type':'application/json','Last-Modified':'Tue, 29 Dec 2026 06:18:16 GMT'}});
   return new Response('nope',{status:404})
  };
  for(const c of ['vg','bi','ss','ar']){
   const res=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/health/'+c));
   assert.equal(res.status,200,c);
   const body=await res.json();
   assert.equal(body.city,c);
   assert.equal(body.counts.dea,1,c);
   assert.equal(body.counts.pharmacy,1,c);
   assert.equal(body.asOf,'2026-12-29');
   assert.match(res.headers.get('cache-control')||'',/s-maxage=43200/)
  }
  const bad=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/health/zz'));
  assert.equal(bad.status,404)
 }finally{global.fetch=original}
});

test('health-data.js formatea nombres, teléfonos, enlaces COF y ordena distancias con serviceResults',()=>{
 assert.equal(prettyHealthName('COMUNIDAD DE PROPIETARIOS UPV'), 'Comunidad de Propietarios UPV');
 assert.equal(prettyHealthName('Farmacia Mixta'), 'Farmacia Mixta');
 assert.equal(formatPhone('945123456'),'945 12 34 56');
 assert.match(dutyLink('vg').url,/cofalava\.org/);
 assert.match(dutyLink('bi').url,/cofbizkaia\.net/);
 assert.match(dutyLink('ss').url,/cofgipuzkoa\.eus/);
 assert.match(dutyLink('ar').url,/cofgipuzkoa\.eus/);
 assert.ok(healthCategories.dea&&healthCategories.pharmacy);
 const center=townCentre('vg');
 const payload={
  asOf:'2026-12-29',
  rows:[
   {kind:'dea',id:'1',lon:-2.6730,lat:42.8466,name:'AYUNTAMIENTO',address:'Plaza España 1',municipio:'Vitoria-Gasteiz',ubicacion:'Entrada',horario:'24 horas'},
   {kind:'pharmacy',id:'2',lon:-2.6745,lat:42.8470,name:'PEREZ, Ana',address:'Dato 10',municipio:'VITORIA-GASTEIZ',telefono:'945112233'}
  ]
 };
 const items=nearbyHealth(payload,'vg',center);
 assert.equal(items.length,2);
 assert.ok(items[0].meters<=items[1].meters);
 assert.ok(items.every(r=>r.chair===0));
 assert.equal(serviceResults(items,'dea','',false).length,1);
 assert.equal(serviceResults(items,'pharmacy','guardia',false).length,1);
 assert.equal(serviceResults(items,'','',false).length,2);
 const sum=nearestHealthSummary(payload,'vg',center);
 assert.ok(sum.dea&&sum.pharmacy);
 assert.equal(sum.pharmacy.place.phone,'945112233');
 assert.equal(nearestHealthSummary(payload,'vg',center,10).pharmacy,null)
});

test('/api/air y /api/pollen filtran desfase horario y polen solo capitales (incl. vacío invernal)',async()=>{
 const original=global.fetch;
 const stationsGeo={
  type:'FeatureCollection',
  features:[
   {geometry:{type:'Point',coordinates:[-2.6677,42.8560]},properties:{id:'75',name:'3 DE MARZO'}},
   {geometry:{type:'Point',coordinates:[-2.6725,42.8401]},properties:{id:'85',name:'FARMACIA'}}
  ]
 };
 const hourly=[
  {date:'2027-01-01T18:00:00Z',station:[{id:'75',name:'3 DE MARZO',airQualityStation:'Muy buena',measurements:[{name:'NO2',value:8,unit:'µg/m3',airquality:'Muy buena'},{name:'PM10',value:3,unit:'µg/m3',airquality:'Muy buena'},{name:'CO',value:0.2,unit:'mg/m3'}]}]},
  {date:'2027-01-01T20:00:00Z',station:[{id:'75',name:'3 DE MARZO',airQualityStation:'',measurements:[{name:'NO2',value:0,unit:'µg/m3'}]}]}
 ];
 const pollenVG=[
  {date:'2026-05-15',municipalityId:'059',measurementsTotalCount:5,measurements:[{specieId:'pinus',specieName:'Pinus',pollenCount:5}]},
  {date:'2026-05-18',municipalityId:'059',measurementsTotalCount:20,measurements:[
   {specieId:'no_identificados',specieName:'No identificados',pollenCount:15},
   {specieId:'poaceae',specieName:'Poaceae',pollenCount:12},
   {specieId:'quercus',specieName:'Quercus',pollenCount:4}
  ]}
 ];
 try{
  global.fetch=async url=>{
   const s=String(url);
   if(s.includes('/air-quality/stations'))return Response.json(stationsGeo);
   if(s.includes('/air-quality/measurements/hourly/'))return Response.json(hourly);
   if(s.includes('/pollen-quality/measurements/municipalities/059/'))return Response.json(pollenVG);
   if(s.includes('/pollen-quality/measurements/municipalities/020/'))return Response.json([]);
   return new Response('404',{status:404})
  };
  const airRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/air/vg'));
  assert.equal(airRes.status,200);
  const air=await airRes.json();
  assert.equal(air.hourlyLag,true);
  assert.equal(air.stations.length,1);
  assert.equal(air.stations[0].at,'2027-01-01T18:00:00Z');
  assert.equal(air.stations[0].index,'Muy buena');
  assert.equal(air.stations[0].lon,-2.6677);
  assert.equal(air.stations[0].pollutants.length,2);

  const pRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/pollen/vg'));
  assert.equal(pRes.status,200);
  const pVG=await pRes.json();
  assert.equal(pVG.latest.date,'2026-05-18');
  assert.equal(pVG.latest.species[0].name,'Poaceae');
  assert.ok(!pVG.latest.species.some(x=>x.id==='no_identificados'));

  const pBiRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/pollen/bi'));
  assert.equal(pBiRes.status,200);
  const pBI=await pBiRes.json();
  assert.equal(pBI.latest,null);

  const pArRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/pollen/ar'));
  assert.equal(pArRes.status,404)
 }finally{global.fetch=original}
});

test('env-data.js elige estación más próxima y etiqueta aire horario sin simular tiempo real',()=>{
 const [x,z]=project(-2.668,42.855);
 const airPayload={stations:[
  {id:'85',name:'FARMACIA',lon:-2.6725,lat:42.8401,index:'Buena',at:'2027-01-01T18:00:00Z',pollutants:[]},
  {id:'75',name:'3 DE MARZO',lon:-2.6677,lat:42.8560,index:'Muy buena',at:'2027-01-01T18:00:00Z',pollutants:[{name:'NO2',value:8,unit:'µg/m3'}]}
 ]};
 const st=nearestAirStation(airPayload,{x,z});
 assert.equal(st.id,'75');
 const s=formatAirSummary(st);
 assert.equal(s.title,'Aire hoy · Muy buena');
 assert.match(s.detail,/3 de Marzo/);
 assert.match(s.meta,/desfase.*no es tiempo real/i);

 const pSome=formatPollenSummary({latest:{date:'2026-05-18',total:16,species:[{name:'Poaceae',count:12}]}},'vg');
 assert.match(pSome.title,/Poaceae \(12\)/);
 assert.match(pSome.detail,/18\/05\/2026/);
 const pEmpty=formatPollenSummary({latest:null},'bi');
 assert.equal(pEmpty.empty,true);
 assert.match(pEmpty.title,/Sin recuentos recientes/);
 assert.equal(formatPollenSummary({latest:null},'ar'),null);
 assert.equal(pollenCities.has('ar'),false)
});

test('/api/geocode (NORA) valida consultas, resuelve portal exacto y hace fallback a punto medio',async()=>{
 const original=global.fetch;
 try{
  global.fetch=async url=>{
   const s=String(url);
   if(s.includes('/calles?descCalle=Eduardo%20Dato')&&s.includes('provinciaId=01&municipioId=059')){
    return Response.json([{id:'130105900004380',descripcionCastellano:'Eduardo Dato',localidad:[{descripcionOficial:'Vitoria-Gasteiz'}]}])
   }
   if(s.includes('/calle/130105900004380/portales?portalNum=10')){
    return Response.json([{id:'80105900021988',numero:'10',codigoPostal:'01005',latETRS89:'42.84515558',lonETRS89:'-2.67250119'}])
   }
   if(s.includes('/calles?descCalle=Gran%20Via')&&s.includes('provinciaId=48&municipioId=020')){
    return Response.json([{id:'134802000003400',descripcionCastellano:'Gran Vía Don Diego López de Haro',localidad:[{descripcionOficial:'Bilbao'}]}])
   }
   if(s.includes('/calle/134802000003400/portales?portalNum=999'))return Response.json([]);
   if(s.includes('/calle/134802000003400/portales?withParents=false')){
    return Response.json([
     {id:'P1',numero:'1',codigoPostal:'48001',latETRS89:'43.2613',lonETRS89:'-2.9282'},
     {id:'P2',numero:'25',codigoPostal:'48009',latETRS89:'43.2624',lonETRS89:'-2.9310'},
     {id:'P3',numero:'50',codigoPostal:'48011',latETRS89:'43.2635',lonETRS89:'-2.9340'}
    ])
   }
   return Response.json([])
  };
  const bad=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/geocode?q=a'));
  assert.equal(bad.status,400);

  const exactRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/geocode?q=Calle+Eduardo+Dato+10&c=vg'));
  assert.equal(exactRes.status,200);
  const exact=await exactRes.json();
  assert.equal(exact.results.length,1);
  assert.equal(exact.results[0].name,'Eduardo Dato, 10');
  assert.equal(exact.results[0].exactPortal,true);
  assert.equal(exact.results[0].cp,'01005');

  const inferredRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/geocode?q=Eduardo+Dato+10,+Vitoria'));
  assert.equal(inferredRes.status,200);
  const inferred=await inferredRes.json();
  assert.equal(inferred.results[0].c,'vg');

  const midRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/geocode?q=Gran+Via+999&c=bi'));
  assert.equal(midRes.status,200);
  const mid=await midRes.json();
  assert.equal(mid.results.length,1);
  assert.equal(mid.results[0].exactPortal,false);
  assert.equal(mid.results[0].portal,'25');

  const parsed=parseNoraItems(exact);
  assert.equal(parsed.length,1);
  assert.ok(valid(parsed[0]));
  assert.equal(town(parsed[0].x,parsed[0].z),'vg');
  assert.match(parsed[0].sub,/Callejero oficial NORA/)
 }finally{global.fetch=original}
});

test('nora.js decide cuándo consultar NORA y SW/HTML incluyen módulos y atributos a11y',()=>{
 assert.equal(shouldQueryNora('dat',0),false);
 assert.equal(shouldQueryNora('Dato',0),true);
 assert.equal(shouldQueryNora('Dato',5),false);
 assert.equal(shouldQueryNora('Dato 10',2),true);
 assert.equal(shouldQueryNora('Dato 10',5),false);

 const sw=swSource();
 for(const f of ['/health-data.js','/env-data.js','/nora.js'])assert.ok(sw.includes(f),'Falta en SW: '+f);
 const mapa=read('public/mapa.html','utf8');
 assert.match(mapa,/id="results"[^>]*aria-live="polite"/);
 assert.match(mapa,/id="suggest"[^>]*aria-live="polite"/);
 const viaje=read('public/viaje.html','utf8');
 assert.match(viaje,/id="suggestions"[^>]*aria-live="polite"/);
 assert.match(viaje,/id="routeContext26"[^>]*aria-live="polite"/);
 const css=read('public/bizi-map.css','utf8');
 assert.match(css,/input:focus-visible/);
 assert.match(css,/prefers-reduced-motion:reduce/)
});

test('api/index.js propaga parámetros de query en rewrites de Vercel para /api/geocode',async()=>{
 const {default:handler}=await import('../api/index.js');
 const {Writable}=await import('node:stream');
 const original=global.fetch;
 try{
  global.fetch=async url=>{
   const s=String(url);
   if(s.includes('/calles?descCalle=Dato')&&s.includes('provinciaId=01&municipioId=059'))
    return Response.json([{id:'C1',descripcionCastellano:'Eduardo Dato',localidad:[{descripcionOficial:'Vitoria-Gasteiz'}]}]);
   if(s.includes('/calle/C1/portales?portalNum=5'))
    return Response.json([{id:'P5',numero:'5',codigoPostal:'01005',latETRS89:'42.8455',lonETRS89:'-2.6724'}]);
   return Response.json([])
  };
  const chunks=[];
  let status=0;
  const res=new Writable({write(c,_e,cb){chunks.push(c);cb()}});
  res.writeHead=s=>{status=s;return res};
  res.headersSent=false;
  await handler({method:'GET',url:'/api/index?route=geocode&q=Dato+5&c=vg'},res);
  assert.equal(status,200);
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  assert.equal(body.results.length,1);
  assert.equal(body.results[0].name,'Eduardo Dato, 5')
 }finally{global.fetch=original}
});
