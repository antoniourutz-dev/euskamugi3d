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
import {fixTtl,isPublished,isEstimated,isDisplayable,hasLiveGps,liveStatus} from '../public/live-status.js';
import {mainKeys} from '../public/transit-groups.js';
import {positions} from '../public/tracking.js';
import {makeRun,position,publishedPosition} from '../public/services26.js';
import {gpsMotion,advanceEstimated} from '../public/gps-motion.js';
import {scheduledAt} from '../public/realtime.js';
import {imprecise,mapImprecise} from '../public/map-position.js';
import {parseEuskalmetAlerts} from '../public/weather-alerts.js';
import {weatherMood,weatherArt,tempSparkline} from '../public/weather-art.js';
import {layers as metroLayers,readLayer,filterLayer} from '../public/layers28.js';
import {kinds as vgKinds} from '../public/mobility.js';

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

test('Bilbao y Donostia: TTL real de Dbus/Metro Bilbao/CTB, holgura de Bizkaibus y velocidad GPS lenta',()=>{
 assert.equal(fixTtl('Dbus'),300);
 assert.equal(fixTtl('CTB · Bizkaibus'),180);
 assert.equal(fixTtl('CTB · Metro Bilbao'),180);
 assert.equal(fixTtl('Metro Bilbao'),180);
 assert.equal(fixTtl('SIRI'),180);
 assert.equal(fixTtl('Moveuskadi'),100);

 const now=1800000000;
 const dbusMap=positions('dbus',{header:{stamp:now-70},items:[{vehicle:{stamp:now-210,trip:{id:'d1',route:'R28'},pos:{lat:43.318,lon:-1.981}}}]},now);
 assert.equal(dbusMap.size,1);
 assert.equal(dbusMap.get('d1').source,'Dbus');
 const mbMap=positions('metro_bilbao',{header:{stamp:now-40},items:[{vehicle:{stamp:now-130,trip:{id:'m1',route:'MB'},pos:{lat:43.263,lon:-2.935}}}]},now);
 assert.equal(mbMap.size,1);
 assert.equal(mbMap.get('m1').source,'Metro Bilbao');

 const dbusRun={uid:'dbus|20270101|d1',op:'dbus',k:'28',path:[[0,0,0],[0,2000,2000]],stops:[{name:'A'},{name:'B'}],
  points:[['a',0],['b',2000]],at:[0,0,2000,2000],times:[0,0,2000,2000],fix:{x:0,z:500,d:500,stamp:now-210,source:'Dbus'}};
 const pub=publishedPosition(dbusRun,1000,now);
 assert.ok(pub&&pub.gps&&isPublished(pub,now));
 assert.equal(publishedPosition(dbusRun,1000,now+91),undefined);

 const bizkaibusRaw={id:'b1',op:'bizkaibus',k:'A3247',route:'R_BIZ',date:'20270101',dest:'Aeropuerto',
  path:[[0,0,0],[0,10000,10000]],stops:[{name:'A'},{name:'B'}],points:[['a',0],['b',10000]],times:[36000,36000,38000,38000]};
 const bizNow=Date.parse('2027-01-01T09:10:00Z')/1000;
 const bizFix=new Map([['b1',{x:0,z:6500,stamp:bizNow-20,route:'R_BIZ',source:'CTB · Bizkaibus'}]]);
 const made=makeRun(bizkaibusRaw,'20270101',null,{bizkaibus:bizFix},bizNow);
 assert.ok(made.fix,'Bizkaibus a ~5 km del punto teórico debe conservarse');

 const m=gpsMotion({duration:12});
 const path=[[0,0,0],[0,3000,3000]];
 m.sample([{uid:'db',stamp:now-200,x:0,z:200,d:200,path,gps:true,provider:'Dbus'}],now);
 const f2={uid:'db',stamp:now-80,x:0,z:800,d:800,path,gps:true,provider:'Dbus'};
 m.sample([f2],now+4);
 const moved=m.sample([f2],now+8)[0];
 assert.ok(moved&&moved.animating&&moved.z>200&&moved.z<1100)
});

test('Botón de ubicación: mapImprecise acepta precisión Wi-Fi hasta 5 km sin romper imprecise ni abrir modal en error',()=>{
 assert.equal(imprecise({accuracy:701}),true);
 assert.equal(mapImprecise({accuracy:701}),false);
 assert.equal(mapImprecise({accuracy:4500}),false);
 assert.equal(mapImprecise({accuracy:5001}),true);
 assert.equal(mapImprecise({accuracy:null}),true);
 const mp=read('public/map-position.js','utf8');
 assert.doesNotMatch(mp,/catch\(err\)\{[^}]*openBoard/);
 const tw=read('public/travel-worker.js','utf8');
 assert.match(tw,/staleIds/);
});

test('Euskalmet usa aud=met01.apikey, endpoints oficiales por zona y parsea alertForecastData',async()=>{
 const futureDay=new Date(Date.now()+86400000).toISOString().slice(0,10).replaceAll('-','');
 const sample=[
  {
   oid:`euskalmet/alerts/zones/BIZKAIA_COAST/forecast/at/${futureDay.slice(0,4)}/${futureDay.slice(4,6)}/${futureDay.slice(6)}/for/${futureDay}`,
   zoneId:'BIZKAIA_COAST',
   severity:'YELLOW',
   items:{
    cause:'WIND_ON_EXPOSED_ZONES',
    descriptionByLang:{SPANISH:'Aviso amarillo por viento en zonas expuestas desde las 12 hasta las 20 hora local.'}
   }
  },
  {zoneId:'TRANSITION',severity:'GREEN',items:{cause:'OTHER_CAUSES'}}
 ];
 const parsed=parseEuskalmetAlerts(sample);
 assert.equal(parsed.length,1);
 assert.equal(parsed[0].level,'amarillo');
 assert.equal(parsed[0].event,'Viento en zonas expuestas');
 assert.deepEqual(parsed[0].cities,['bi']);
 assert.equal(parsed[0].source,'Euskalmet');
 assert.equal(parsed[0].expires-parsed[0].onset,8*3600);

 const {generateKeyPairSync,createVerify}=await import('node:crypto');
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const pemOneLine='"'+privateKey.export({type:'pkcs8',format:'pem'}).replace(/\n/g,'\\n')+'"';
 const prevEnv={
  key:process.env.EUSKALMET_PRIVATE_KEY,
  email:process.env.EUSKALMET_EMAIL,
  iss:process.env.EUSKALMET_ISS
 };
 const original=global.fetch;
 try{
  process.env.EUSKALMET_PRIVATE_KEY=pemOneLine;
  process.env.EUSKALMET_EMAIL='test@example.com';
  process.env.EUSKALMET_ISS='euskamugi3d';
  let seenAuth='',seenUrl='';
  global.fetch=async(url,opts)=>{
   const s=String(url);
   if(s.includes('api.euskadi.eus/euskalmet/alerts/zones/')){
    seenAuth=opts?.headers?.Authorization||'';
    seenUrl=s;
    if(s.includes('/BIZKAIA_COAST/')&&s.endsWith('/for/'+futureDay)){
     const latin1=Buffer.from(JSON.stringify({...sample[0],items:{...sample[0].items,descriptionByLang:{SPANISH:'Aviso amarillo por viento en zonas de montaña desde las 12 hasta las 20 hora local.'}}}),'latin1');
     return new Response(latin1,{status:200,headers:{'content-type':'application/json'}})
    }
    if(s.includes('/TRANSITION/')&&s.endsWith('/for/'+futureDay)){
     return Response.json({...sample[0],oid:sample[0].oid.replace('BIZKAIA_COAST','TRANSITION'),zoneId:'TRANSITION'})
    }
    return new Response(null,{status:404})
   }
   return new Response(null,{status:500})
  };
  const r=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/weather/alerts'));
  assert.equal(r.status,200);
  const body=await r.json();
  assert.equal(body.source,'Euskalmet');
  assert.equal(body.alerts.length,1);
  assert.equal(body.alerts[0].event,'Viento en zonas expuestas');
  assert.match(body.alerts[0].description,/montaña/);
  assert.deepEqual([...body.alerts[0].cities].sort(),['bi','vg']);
  assert.match(seenUrl,/\/euskalmet\/alerts\/zones\/[A-Z_]+\/forecast\/at\/\d{4}\/\d{2}\/\d{2}\/for\/\d{8}$/);
  assert.ok(seenAuth.startsWith('Bearer '));
  const [h,p,sig]=seenAuth.slice(7).split('.');
  const header=JSON.parse(Buffer.from(h,'base64url').toString());
  const claims=JSON.parse(Buffer.from(p,'base64url').toString());
  assert.equal(header.alg,'RS256');
  assert.equal(claims.aud,'met01.apikey');
  assert.equal(claims.version,'1.0.0');
  assert.equal(claims.email,'test@example.com');
  assert.equal(createVerify('RSA-SHA256').update(h+'.'+p).verify(publicKey,sig,'base64url'),true)
 }finally{
  global.fetch=original;
  if(prevEnv.key===undefined)delete process.env.EUSKALMET_PRIVATE_KEY;else process.env.EUSKALMET_PRIVATE_KEY=prevEnv.key;
  if(prevEnv.email===undefined)delete process.env.EUSKALMET_EMAIL;else process.env.EUSKALMET_EMAIL=prevEnv.email;
  if(prevEnv.iss===undefined)delete process.env.EUSKALMET_ISS;else process.env.EUSKALMET_ISS=prevEnv.iss
 }
});

test('/api/metro_bilbao/gtfs prioriza el GTFS en vivo de Metro Bilbao y recurre a Moveuskadi si falla',async()=>{
 const original=global.fetch;
 try{
  const seen=[];
  global.fetch=async url=>{
   const s=String(url);
   seen.push(s);
   if(s==='https://cms.metrobilbao.eus/get/open_data/horarios/es')
    return new Response(Buffer.from('PK\x03\x04live-metro'),{status:200,headers:{'content-type':'application/zip'}});
   return new Response('nope',{status:404})
  };
  const liveRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/metro_bilbao/gtfs'));
  assert.equal(liveRes.status,200);
  assert.equal(liveRes.headers.get('content-type'),'application/zip');
  assert.equal(await liveRes.text(),'PK\x03\x04live-metro');
  assert.deepEqual(seen,['https://cms.metrobilbao.eus/get/open_data/horarios/es']);

  seen.length=0;
  global.fetch=async url=>{
   const s=String(url);
   seen.push(s);
   if(s==='https://cms.metrobilbao.eus/get/open_data/horarios/es')return new Response(null,{status:503});
   if(s.includes('opendata.euskadi.eus/transport/moveuskadi/metro_bilbao/gtfs_metro_bilbao.zip'))
    return new Response(Buffer.from('PK\x03\x04fallback-metro'),{status:200,headers:{'content-type':'application/zip'}});
   return new Response('nope',{status:404})
  };
  const fbRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/metro_bilbao/gtfs'));
  assert.equal(fbRes.status,200);
  assert.equal(await fbRes.text(),'PK\x03\x04fallback-metro');
  assert.equal(seen.length,2);
  assert.match(seen[1],/gtfs_metro_bilbao\.zip$/)
 }finally{global.fetch=original}
});

test('/api/weather/forecast/(vg|bi|ss) combina 7 días horarios con boletines oficiales Euskalmet (ISO-8859-1) y fallback sin clave',async()=>{
 const original=global.fetch;
 const prevEnv={
  key:process.env.EUSKALMET_PRIVATE_KEY,
  email:process.env.EUSKALMET_EMAIL,
  iss:process.env.EUSKALMET_ISS
 };
 const madridDay=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
 const buildOpenMeteo=()=>{
  const daily={time:[],sunrise:[],sunset:[]};
  const hourly={time:[],temperature_2m:[],precipitation_probability:[],precipitation:[],weather_code:[],wind_speed_10m:[],wind_gusts_10m:[],cloud_cover:[]};
  for(let d=0;d<8;d++){
   const day=madridDay(Date.now()+d*86400000);
   daily.time.push(day);daily.sunrise.push(day+'T08:30');daily.sunset.push(day+'T17:50');
   for(let h=0;h<24;h++){
    const hh=String(h).padStart(2,'0');
    hourly.time.push(`${day}T${hh}:00`);
    hourly.temperature_2m.push(7+d+(h>=11&&h<=16?6:0));
    hourly.precipitation_probability.push(d===1?65:15);
    hourly.precipitation.push(d===1&&h===14?1.2:0);
    hourly.weather_code.push(d===1?61:2);
    hourly.wind_speed_10m.push(14+d);
    hourly.wind_gusts_10m.push(28+d*2);
    hourly.cloud_cover.push(45)
   }
  }
  return {daily,hourly}
 };
 try{
  const {generateKeyPairSync}=await import('node:crypto');
  const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  process.env.EUSKALMET_PRIVATE_KEY=privateKey.export({type:'pkcs8',format:'pem'});
  process.env.EUSKALMET_EMAIL='forecast@example.com';
  process.env.EUSKALMET_ISS='euskamugi3d';

  const todayYmd=madridDay(Date.now()).replaceAll('-','');
  global.fetch=async url=>{
   const s=String(url);
   if(s.includes('api.open-meteo.com/v1/forecast'))return Response.json(buildOpenMeteo());
   if(s.includes('/euskalmet/geo/regions/basque_country/zones')){
    return Response.json([{regionZoneId:'great_bilbao',nameByLang:{SPANISH:'Gran Bilbao'}},{regionZoneId:'donostialdea',nameByLang:{SPANISH:'Donostialdea'}}])
   }
   if(s.includes('/euskalmet/weather/regions/basque_country/zones/great_bilbao/forecast/at/')){
    if(s.endsWith('/for/'+todayYmd)){
     const latin1=Buffer.from(JSON.stringify({
      forecastTextByLang:{SPANISH:'Cielos nubosos por la mañana con claros en la costa.'},
      trends:{weather:{nameByLang:{SPANISH:'Intervalos nubosos'}},wind:{nameByLang:{SPANISH:'Viento flojo del oeste'}}}
     }),'latin1');
     return new Response(latin1,{status:200,headers:{'content-type':'application/json'}})
    }
    return new Response(null,{status:404})
   }
   if(s.includes('/euskalmet/alerts/zones/'))return new Response(null,{status:404});
   return new Response(null,{status:404})
  };

  const biRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/weather/forecast/bi'));
  assert.equal(biRes.status,200);
  assert.match(biRes.headers.get('cache-control')||'',/s-maxage=600/);
  const bi=await biRes.json();
  assert.equal(bi.city,'bi');
  assert.equal(bi.euskalmet,true);
  assert.equal(bi.euskalmetBulletins,true);
  assert.equal(bi.days.length,7);
  assert.equal(bi.days[0].hours.length,24);
  assert.ok(bi.current&&Number.isFinite(bi.current.temp));
  assert.match(bi.days[0].euskalmetText,/mañana/);
  assert.equal(bi.days[0].euskalmetSummary,'Intervalos nubosos');

  delete process.env.EUSKALMET_PRIVATE_KEY;
  delete process.env.EUSKALMET_EMAIL;
  const ssRes=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/weather/forecast/ss'));
  assert.equal(ssRes.status,200);
  const ss=await ssRes.json();
  assert.equal(ss.city,'ss');
  assert.equal(ss.euskalmetBulletins,false);
  assert.equal(ss.days.length,7);

  const bad=await edge.fetch(new Request('https://euskamugi3d.vercel.app/api/weather/forecast/zz'));
  assert.equal(bad.status,404)
 }finally{
  global.fetch=original;
  if(prevEnv.key===undefined)delete process.env.EUSKALMET_PRIVATE_KEY;else process.env.EUSKALMET_PRIVATE_KEY=prevEnv.key;
  if(prevEnv.email===undefined)delete process.env.EUSKALMET_EMAIL;else process.env.EUSKALMET_EMAIL=prevEnv.email;
  if(prevEnv.iss===undefined)delete process.env.EUSKALMET_ISS;else process.env.EUSKALMET_ISS=prevEnv.iss
 }
});

test('Capas activables de servicios, pantalla del tiempo y carga rápida en Bilbao/Donostia',()=>{
 for(const k of ['pharmacy','dea','services']){
  assert.ok(metroLayers[k],'Falta capa en layers28: '+k);
  assert.ok(vgKinds[k],'Falta capa en mobility.js: '+k)
 }
 const sample=[
  {id:'sv-1',kind:'services',cat:'water',src:'osm',c:'bi',name:'Fuente · Arenal',x:10,z:20,ico:'water',q:'fuente arenal'},
  {id:'sv-2',kind:'services',cat:'wc',src:'osm',c:'bi',name:'Aseo · Abando',x:40,z:50,ico:'toilet',q:'aseo abando'}
 ];
 const rows=readLayer('bi','services',sample,null,Date.now()/1000,{x:0,z:0});
 assert.equal(rows.length,2);
 assert.equal(rows[0].ico,'water');
 assert.equal(filterLayer(rows,'','wc',false).length,1);
 assert.equal(filterLayer(rows,'','water',false)[0].id,'sv-1');

 const sw=swSource();
 for(const f of ['/weather-screen.js','/weather-screen.css'])assert.ok(sw.includes(f),'Falta en SW: '+f);
 const mapa=read('public/mapa.html','utf8');
 assert.match(mapa,/href="\/weather-screen\.css"/);
 assert.match(mapa,/id="weatherOpen"/);
 const viaje=read('public/viaje.html','utf8');
 assert.match(viaje,/href="\/weather-screen\.css"/);
 const tw=read('public/travel-worker.js','utf8');
 assert.match(tw,/11000:23000/);
 const vj=read('public/viaje.js','utf8');
 assert.match(vj,/mode==='urban'\?15000:30000/);
 assert.match(tw,/gasteiz3d-journey-v3/);
 assert.match(tw,/staleRefreshed/)
});

test('Service Worker activa skipWaiting, purga journey-v2 y actualiza módulos JS/CSS en Network-First',async()=>{
 const vm=await import('node:vm');
 const events={},storage=new Map(),deleted=[],hits=[];
 let skipped=false;
 const cache={put:async(k,v)=>storage.set(k,v),match:async k=>storage.get(k)?.clone()};
 const ctx={URL,self:{location:{origin:'https://local.test'},addEventListener:(k,fn)=>events[k]=fn,skipWaiting(){skipped=true},clients:{claim(){}}},
  caches:{open:async()=>cache,keys:async()=>['gasteiz3d-static-old','gasteiz3d-journey-v2'],delete:async k=>deleted.push(k)},
  fetch:async req=>{
   const path=typeof req==='string'?req:new URL(req.url).pathname;
   hits.push(path);
   return new Response(read('public'+path),{headers:{'content-type':path.endsWith('.html')?'text/html':'application/javascript'}})
  }};
 vm.runInNewContext(swSource(),ctx);
 for(const type of ['install','activate']){let done;events[type]({waitUntil:f=>done=f});await done}
 assert.equal(skipped,true,'install debe llamar a skipWaiting');
 assert.ok(deleted.includes('gasteiz3d-static-old'));
 assert.ok(deleted.includes('gasteiz3d-journey-v2'));
 hits.length=0;
 const readSw=async url=>{let response;events.fetch({request:new Request(new URL(url,'https://local.test')),respondWith:p=>response=p});return response};
 assert.ok((await readSw('/lib/leaflet.js')).ok);
 assert.equal(hits.length,0,'/lib/* sigue Cache-First');
 assert.ok((await readSw('/mobility28.js')).ok);
 assert.equal(hits.length,1,'Los módulos raíz JS usan Network-First al haber red');
 ctx.fetch=async()=>{throw Error('offline')};
 assert.ok((await readSw('/mobility28.js')).ok,'Sin red cae al caché actualizado')
});

test('Iconos PWA y favicon unificados con el símbolo bizi.svg en el manifest, SW y todas las páginas HTML',()=>{
 const ico=read('public/favicon.ico');
 assert.equal(ico.readUInt16LE(0),0);
 assert.equal(ico.readUInt16LE(2),1);
 assert.ok(ico.readUInt16LE(4)>=2,'favicon.ico debe incluir múltiples tamaños');
 for(const sz of [180,192,512]){
  const buf=read(`public/icon-${sz}.png`);
  assert.equal(buf.readUInt32BE(16),sz);
  assert.equal(buf.readUInt32BE(20),sz)
 }
 const manifest=JSON.parse(read('public/manifest.webmanifest','utf8'));
 assert.ok(manifest.icons.some(i=>i.src==='/bizi.svg'&&i.type==='image/svg+xml'));
 assert.ok(manifest.icons.some(i=>i.src==='/icon-512.png'&&i.purpose==='maskable'));
 const sw=swSource();
 assert.ok(sw.includes('"/favicon.ico"')&&sw.includes('"/bizi.svg"'));
 for(const page of ['index','mapa','viaje','conexiones','horarios']){
  const html=read(`public/${page}.html`,'utf8');
  assert.match(html,/href="\/bizi\.svg"/,page);
  assert.match(html,/href="\/favicon\.ico"/,page);
  assert.match(html,/href="\/icon-180\.png"/,page)
 }
});

test('Estado GPS honesto (Solo horarios, otras líneas vivas) y cobertura inicial Bizkaibus/Dbus',()=>{
 assert.equal(hasLiveGps('metro_bilbao'),true);
 assert.equal(hasLiveGps('bizkaibus'),true);
 assert.equal(hasLiveGps('dbus'),true);
 assert.equal(hasLiveGps('euskotren'),false);
 assert.equal(hasLiveGps('funicular_artxanda'),false);
 assert.ok(mainKeys('bi').includes('A3247')&&mainKeys('bi').includes('A3115')&&mainKeys('bi').includes('L1'));
 assert.ok(mainKeys('ss').includes('33')&&mainKeys('ss').includes('13'));

 const makeEl=()=>({dataset:{},textContent:'',title:'',hidden:false,attrs:{},classList:{add(){},remove(){}},setAttribute(k,v){this.attrs[k]=v}});
 const els={live:makeEl(),liveLabel:makeEl(),liveReading:makeEl()};
 const prevDoc=globalThis.document;
 try{
  globalThis.document={getElementById:id=>els[id]};
  const update=liveStatus(()=>{});
  update([],false,false,{scheduleOnly:true});
  assert.equal(els.live.dataset.state,'schedule');
  assert.equal(els.liveLabel.textContent,'Solo horarios');
  assert.equal(els.liveReading.hidden,true);

  update([],false,false,{off:true});
  assert.equal(els.live.dataset.state,'hidden');
  assert.equal(els.liveLabel.textContent,'Sin líneas');

  update([],false,false,{scheduleOnly:false,otherLive:17});
  assert.equal(els.live.dataset.state,'none');
  assert.equal(els.liveReading.textContent,'17 en otras');
  assert.equal(els.liveReading.hidden,false)
 }finally{
  if(prevDoc===undefined)delete globalThis.document;else globalThis.document=prevDoc
 }
 const vj=read('public/viaje.js','utf8');
 assert.match(vj,/data-live-gps/);
 assert.match(vj,/liveHintHTML/)
});

test('Modo híbrido GPS + estimados por horario: position(), advanceEstimated(), scheduledAt() e isDisplayable()',()=>{
 const now=1800000000;
 const path=[[0,0,0],[0,900,900]];
 const baseRun={uid:'bi|bilbobus|01|1',op:'bilbobus',k:'01',dest:'Arangoiti',source:'GTFS',
  path,stops:[{name:'Plaza Circular'},{name:'Arangoiti'}],points:[['a',0],['b',900]],
  at:[0,0,900,900],times:[0,0,900,900],deltas:[null,null,null,null]};
 const est=position(baseRun,300,now);
 assert.ok(est,'position() devuelve vehículo estimado cuando falta GPS');
 assert.equal(est.gps,false);
 assert.equal(est.estimated,true);
 assert.equal(est.scheduled,true);
 assert.equal(est.sampleAt,now);
 assert.ok(est.speed>0,'calcula velocidad positiva entre paradas');
 assert.equal(publishedPosition(baseRun,300,now),undefined,'publishedPosition() sigue siendo estrictamente GPS');
 assert.equal(isPublished(est,now),false);
 assert.equal(isEstimated(est),true);
 assert.equal(isDisplayable(est,now),true);

 const withFix={...baseRun,fix:{x:1,z:420,d:420,stamp:now-10,source:'CTB · Bizkaibus',speed:7}};
 const live=position(withFix,300,now);
 assert.equal(live.gps,true);
 assert.equal(live.estimated,false);
 assert.equal(live.scheduled,false);
 assert.equal(live.provider,'CTB · Bizkaibus');
 assert.equal(isPublished(live,now),true);

 const moved=advanceEstimated([{...est,path},{...live,path}],now+5);
 assert.equal(moved.length,1,'advanceEstimated() solo procesa vehículos estimados sin GPS');
 assert.ok(moved[0].d>est.d&&moved[0].z>est.z&&moved[0].animating);
 const capped=advanceEstimated([{...est,path}],now+500);
 assert.ok(capped[0].d<=est.d+est.speed*35+1e-6,'advanceEstimated() acota la extrapolación a 35 s');

 const vgTrip={uid:'vg|tuvisa|1',id:'t1',k:'L1',dest:'Circular',path,
  points:[['s1',0,1],['s2',900,2]],at:[100,100,1000,1000],times:[100,100,1000,1000]};
 const vgEst=scheduledAt(vgTrip,400,now);
 assert.ok(vgEst&&!vgEst.gps&&!vgEst.forecast&&vgEst.estimated&&vgEst.scheduled&&vgEst.animating);
 assert.equal(scheduledAt(vgTrip,50,now),null,'fuera del horario del viaje devuelve null');
 assert.equal(scheduledAt({...vgTrip,g:{x:0,z:100,d:100,stamp:now}},400,now),null,'nunca pisa un viaje con GPS real')
});

test('Indicador compacto por puntos verde/naranja e incidencias bajo demanda en Vitoria',()=>{
 const now=Date.now()/1000;
 const makeEl=()=>({dataset:{},textContent:'',title:'',hidden:false,attrs:{},classList:{add(){},remove(){}},setAttribute(k,v){this.attrs[k]=v}});
 const els={live:makeEl(),liveLabel:makeEl(),liveReading:makeEl()};
 const prevDoc=globalThis.document;
 try{
  globalThis.document={getElementById:id=>els[id]};
  const update=liveStatus(()=>{});
  const gpsV={uid:'g1',gps:true,stamp:now-4,provider:'Metro Bilbao',x:10,z:20};
  const estV={uid:'e1',gps:false,estimated:true,scheduled:true,x:30,z:40};
  const estV2={uid:'e2',gps:false,estimated:true,scheduled:true,x:50,z:60};

  update([gpsV],false,false);
  assert.equal(els.live.dataset.state,'ready');
  assert.equal(els.live.dataset.mixed,'');
  assert.equal(els.liveLabel.textContent,'1');
  assert.equal(els.liveReading.hidden,true);

  update([gpsV,estV],false,false);
  assert.equal(els.live.dataset.state,'ready');
  assert.equal(els.live.dataset.mixed,'1');
  assert.equal(els.liveLabel.textContent,'1');
  assert.equal(els.liveReading.textContent,'1');
  assert.equal(els.liveReading.hidden,false);
  assert.match(els.live.title,/1 con GPS.*1 estimado/);

  update([estV,estV2],false,false);
  assert.equal(els.live.dataset.state,'forecast');
  assert.equal(els.live.dataset.mixed,'');
  assert.equal(els.liveLabel.textContent,'2');
  assert.equal(els.liveReading.hidden,true);
  assert.match(els.live.title,/2 estimados/)
 }finally{
  if(prevDoc===undefined)delete globalThis.document;else globalThis.document=prevDoc
 }
 for(const page of ['public/viaje.html','public/mapa.html']){
  const html=read(page,'utf8');
  assert.match(html,/class="tramForecast"><\/i>Estimado/,page);
  assert.match(html,/class="gps"><\/i>GPS/,page)
 }
 const ov=read('public/overlay.js','utf8');
 assert.doesNotMatch(ov,/· Est\./,'las etiquetas 3D usan punto verde/naranja sin texto redundante');
 const asst=read('public/assistant.js','utf8');
 assert.match(asst,/showOnMap=false/);
 assert.match(asst,/mob\.signals=showOnMap\?active:\[\]/);
 assert.doesNotMatch(asst,/p\.closure\)/,'no debe fijar cierres en el mapa por defecto');
 const sky=read('public/sky26.js','utf8');
 assert.match(sky,/advanceEstimated/);
 assert.match(sky,/estimated:!!v\.estimated/)
});

test('weather-art.js genera ilustraciones únicas y curva horaria, sin aviso aproximado ni botón #sights',()=>{
 assert.equal(weatherMood({code:0},false),'clear');
 assert.equal(weatherMood({code:0},true),'night');
 assert.equal(weatherMood({code:2},false),'partly');
 assert.equal(weatherMood({code:3},false),'overcast');
 assert.equal(weatherMood({code:63,mm:2.4},false),'rain');
 assert.equal(weatherMood({code:95},false),'storm');
 assert.equal(weatherMood({code:73},false),'snow');

 const svgA=weatherArt({code:0},48,false),svgB=weatherArt({code:0},48,false);
 assert.match(svgA,/^<svg class="wxArt"/);
 assert.notEqual(svgA,svgB,'cada icono usa IDs de gradiente únicos para evitar colisiones SVG');

 const chart=tempSparkline([
  {h:15,temp:9,prob:50},{h:16,temp:8,prob:55},{h:17,temp:8,prob:48},{h:18,temp:7,prob:38},{h:19,temp:7,prob:30}
 ],15,true);
 assert.match(chart,/class="wxChart"/);
 assert.match(chart,/Ahora/);
 assert.match(chart,/9°/);
 assert.equal(tempSparkline([{h:15,temp:9}],15,true),'');

 const app=read('public/app.js','utf8');
 assert.doesNotMatch(app,/Ubicación aproximada a partir/);
 assert.doesNotMatch(app,/\$\('sights'\)/);
 for(const page of ['public/mapa.html','public/viaje.html']){
  assert.doesNotMatch(read(page,'utf8'),/id="sights"/,page)
 }
 assert.match(read('public/weather-screen.css','utf8'),/#weatherScreen \.wxBody>\*\{flex:none\}/);
 assert.ok(swSource().includes('/weather-art.js'),'SW incluye /weather-art.js')
});

test('Centros cívicos y Polideportivo San Andrés: horarios 2027, estado en vivo, ilustración SVG y volúmenes 3D',async()=>{
 const {CIVIC_CENTERS,CIVIC_BY_ID,civicOpenStatus,civicCardHTML}=await import('../public/civic-data.js');
 const {civicArt}=await import('../public/civic-art.js');
 const {gasteiz}=await import('../public/gasteiz.js');

 assert.equal(CIVIC_CENTERS.length,18,'14 Centros Cívicos + 4 polideportivos municipales');
 for(const id of ['civic-sanandres','civic-arana','civic-salburua','civic-zabalgana','civic-ibaiondo','civic-aldabe','civic-elpilar','civic-hegoalde','civic-iparralde','civic-judimendi','civic-lakua','civic-arriaga','civic-abetxuko','civic-ariznabarra','civic-elcampillo','civic-mendizorrotza','civic-aranalde','civic-landazuri']){
  const c=CIVIC_BY_ID.get(id);
  assert.ok(c,'Falta centro '+id);
  assert.ok(Number.isFinite(c.x)&&Number.isFinite(c.z),id+' coordenadas válidas');
  assert.match(c.phone,/^\+34945/,id+' teléfono municipal');
  assert.match(c.url,/^https:\/\/www\.vitoria-gasteiz\.org\//,id+' ficha oficial')
 }

 const sanAndres=CIVIC_BY_ID.get('civic-sanandres');
 const arana=CIVIC_BY_ID.get('civic-arana');
 // Saturday Jan 2, 2027 11:30 Madrid (10:30 UTC) -> both open!
 const satMorning=new Date('2027-01-02T10:30:00Z');
 assert.equal(civicOpenStatus(sanAndres,satMorning).state,'open');
 assert.equal(civicOpenStatus(arana,satMorning).state,'open');
 // Saturday Jan 2, 2027 16:00 Madrid (15:00 UTC) -> San Andrés open, Arana closed (closes 14:00 Sat)
 const satAfternoon=new Date('2027-01-02T15:00:00Z');
 assert.equal(civicOpenStatus(sanAndres,satAfternoon).state,'open');
 assert.equal(civicOpenStatus(arana,satAfternoon).state,'closed');
 // Jan 1 -> closed municipal holiday
 assert.equal(civicOpenStatus(sanAndres,new Date('2027-01-01T11:00:00Z')).state,'closed');
 // Dec 24 at 13:30 Madrid -> closing soon (14:00 half day)
 assert.equal(civicOpenStatus(sanAndres,new Date('2026-12-24T12:30:00Z')).state,'soon');
 // Sunday -> Arana closed, San Andrés open
 assert.equal(civicOpenStatus(arana,new Date('2027-01-03T11:00:00Z')).state,'closed');
 assert.equal(civicOpenStatus(sanAndres,new Date('2027-01-03T11:00:00Z')).state,'open');

 // Bespoke SVG illustrations have unique gradient IDs
 const art1=civicArt(sanAndres,{state:'open',label:'Abierto ahora'});
 const art2=civicArt(sanAndres,{state:'open',label:'Abierto ahora'});
 assert.match(art1,/class="civicHero"/);
 assert.notEqual(art1,art2,'IDs de gradiente SVG únicos por tarjeta');

 const card=civicCardHTML(CIVIC_BY_ID.get('civic-salburua'),satMorning);
 assert.match(card,/Horario general/);
 assert.match(card,/Biblioteca/);
 assert.match(card,/Piscina cubierta/);
 assert.match(card,/tel:\+34945161637/);
 assert.match(card,/Ficha Ayuntamiento/);

 // 3D architectural buildings added for missing San Andrés & Mendizorrotza indoor pools
 const saSpec=gasteiz.find(m=>m.id==='civic-sanandres');
 const mzSpec=gasteiz.find(m=>m.id==='civic-mendizorrotza');
 assert.ok(saSpec&&saSpec.none,'Polideportivo San Andrés modelado en 3D');
 assert.ok(mzSpec&&mzSpec.none,'Pabellón Mendizorrotza modelado en 3D');
 const saModel=saSpec.make();
 const mzModel=mzSpec.make();
 assert.ok(saModel.faces.length>40,'San Andrés tiene volumen 3D detallado');
 assert.ok(mzModel.faces.length>20,'Mendizorrotza tiene volumen 3D detallado');
 assert.ok(Math.hypot(saModel.x-sanAndres.x,saModel.z-sanAndres.z)<5);

 const sw=swSource();
 for(const f of ['/civic-data.js','/civic-art.js'])assert.ok(sw.includes(f),'SW incluye '+f)
});

test('Ambientación navideña 3D (Vitoria): fechas 1 dic – 7 ene, noria, tiovivo, árbol e iluminación de calles',async()=>{
 const T=await import('../public/lib/three.module.min.js');
 const {isChristmasSeason,mountChristmas,CHRISTMAS_STREETS,CHRISTMAS_SPOTS}=await import('../public/christmas.js');

 // Seasonal date boundaries
 assert.equal(isChristmasSeason('20261130'),false);
 assert.equal(isChristmasSeason('20261201'),true);
 assert.equal(isChristmasSeason('20261225'),true);
 assert.equal(isChristmasSeason('20270102'),true);
 assert.equal(isChristmasSeason('20270107'),true);
 assert.equal(isChristmasSeason('20270108'),false);
 assert.equal(isChristmasSeason('20260715'),false);

 // Off-season or non-Vitoria returns null
 const emptyScene=new T.Scene();
 assert.equal(mountChristmas(emptyScene,'20270615',true),null);
 assert.equal(mountChristmas(emptyScene,'20270102',false),null);
 assert.equal(emptyScene.children.length,0);

 // Christmas in Vitoria mounts Noria, Tiovivo, Tree & main streets lighting
 const scene=new T.Scene();
 const mounted=mountChristmas(scene,'20270102',true);
 assert.ok(mounted&&mounted.root);
 assert.equal(scene.children.length,1);
 assert.ok(mounted.root.getObjectByName('christmas-noria'),'Noria en Virgen Blanca');
 assert.ok(mounted.root.getObjectByName('christmas-tiovivo'),'Tiovivo en Virgen Blanca');
 assert.ok(mounted.root.getObjectByName('christmas-tree'),'Árbol en Plaza de España');
 assert.ok(mounted.root.getObjectByName('christmas-streets'),'Iluminación en calles principales');
 assert.ok(mounted.archCount>=60,'Al menos 60 arcos luminosos en calles principales');
 assert.ok(CHRISTMAS_STREETS.length>=7);
 // Ensure Noria & Tiovivo stay clear of Battle of Vitoria monument (137, 381, r=9.8)
 assert.ok(Math.hypot(CHRISTMAS_SPOTS.noria.x-137,CHRISTMAS_SPOTS.noria.z-381)>20);
 assert.ok(Math.hypot(CHRISTMAS_SPOTS.tiovivo.x-137,CHRISTMAS_SPOTS.tiovivo.z-381)>20);
 // Animate cleanly across day & night
 mounted.update(12.5,0.0);
 mounted.update(25.0,1.0);
 mounted.root.updateMatrixWorld(true);
 assert.ok(mounted.root.matrixWorld.elements.every(Number.isFinite));
 // Clean dispose removes from scene
 mounted.dispose();
 assert.equal(scene.children.length,0);
 assert.ok(swSource().includes('/christmas.js'),'SW incluye /christmas.js')
});





