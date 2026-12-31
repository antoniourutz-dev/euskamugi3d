import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readPosition,imprecise} from '../public/map-position.js';
import {operatorSet,handle} from '../public/travel-worker.js';
import {townCentre} from '../public/territory.js';
import {mapPoint,cities} from '../public/planner-scope.js';
import {catalogue} from '../public/address26.js';
import {gpsPoint,stopIndex} from '../public/zone-data.js';
import {boardingIndex,boardingPage} from '../public/departures.js';
import {scheduleIndex} from './zones-build.mjs';
import {groupStops} from '../public/stops-map.js';
import {swSource} from './pwa-build.mjs';

const load=id=>JSON.parse(readFileSync('public/data/'+id+'.json'));
const stations=load('stations26'),index=stopIndex(stations),ar=townCentre('ar');
const day='20261229';
test('Arrasate desde GPS, nombre bilingüe o estación sin activar una cuarta escena',async()=>{
 const calls=[];
 const p=await readPosition({getCurrentPosition(done,fail,options){
  calls.push(options.enableHighAccuracy);
  if(options.enableHighAccuracy)fail({code:3});
  else done({coords:{longitude:-2.4899,latitude:43.06542,accuracy:32}})
 }});
 assert.deepEqual(calls,[true,false]);
 assert.equal(gpsPoint(p).c,'ar');
 assert.equal(mapPoint(p.x,p.z,'Mi ubicación').c,'ar');
 assert.ok(!cities.includes('ar'));
 assert.equal(index.search('Mondragón')[0].c,'ar');
 assert.equal(index.search('mondragon')[0].centre,true);
 assert.match(index.search('Zalduspe')[0].name,/Zalduspe/);
 const near=index.around(p);
 assert.deepEqual(new Set(near.map(s=>s.op)),new Set(['arrasate','pesa','bizkaibus']));
 assert.ok(near.every((s,i)=>s.meters<=900&&(!i||s.meters>=near[i-1].meters)));
 assert.ok(near.some(s=>s.key==='pesa/5706'));
 assert.ok(!imprecise(p)&&imprecise({accuracy:1500})&&imprecise({accuracy:null}));
 assert.equal(index.around({x:1e6,z:0}).length,0)
});
test('Permiso denegado sin más solicitudes ni datos de otra zona',async()=>{
 let n=0;
 await assert.rejects(readPosition({getCurrentPosition(ok,fail){n++;fail({code:1})}}),/bloqueada/);
 assert.equal(n,1);
 const keys=index.around(ar).map(s=>s.key);
 const {cities,ops}=operatorSet({kind:'board',keys:[...keys,'desconocido/42']});
 assert.deepEqual(cities,[]);
 assert.deepEqual(new Set(ops),new Set(['pesa','bizkaibus','arrasate']))
});
test('El planificador resuelve las calles y paradas de Arrasate y elige su conexión con Vitoria',()=>{
 const names=catalogue();names.stationList(stations);names.streetList('ar',load('search-ar'));
 assert.equal(names.search('Mondragón')[0].c,'ar');
 assert.ok(names.search('Garibai').some(p=>p.c==='ar'&&p.key?.startsWith('arrasate/')));
 assert.ok(names.search('Zalduspe').some(p=>p.key==='pesa/5706'&&p.c==='ar'));
 assert.deepEqual(new Set(operatorSet({a:ar,b:townCentre('vg')}).ops),new Set(['arrasate','vg','pesa']))
});
test('Una sola salida por viaje, la parada más próxima utilizable y sus horas reales o programadas',()=>{
 const r={uid:'x',op:'pesa',k:'DG05',dest:'Vitoria',at:[70,75,90,100,120,125,155,160],times:[70,75,90,100,120,120,155,160],
  deltas:[null,null,null,null,null,5],points:[[],[],[],[]],stops:['Anterior','Centro','Zalduspe','Vitoria'].map((name,i)=>({name,id:String(i)}))};
 const keys=['pesa/2','pesa/1','pesa/3'];
 const query=(f={},trip=r)=>boardingPage(boardingIndex([trip],keys),f).list;
 assert.equal(query().length,1);assert.equal(query()[0].stop,'pesa/2');
 assert.equal(query()[0].delay,5);assert.equal(query({stop:'pesa/1'})[0].delay,null);
 assert.equal(query({towards:'anterior'}).length,0);
 assert.equal(query({towards:'Zalduspe'})[0].stop,'pesa/1');
 assert.equal(query({stop:'pesa/3'}).length,0);
 assert.equal(query({from:126}).length,0);
 assert.equal(query({towards:'gasteiz',from:80,access:[70,15,0]})[0].stop,'pesa/1');
 assert.equal(query({from:90,access:[60,60,60]}).length,0);
 assert.equal(query({op:'bizkaibus'}).length,0);
 assert.equal(query({}, {...r,skip:new Set([2])})[0].stop,'pesa/1');
 assert.equal(query({}, {...r,points:[[],[],[0,0,0,1],[]]})[0].stop,'pesa/1');
 assert.equal(query({}, {...r,at:r.at.map(v=>v+86400)}).length,0)
});
test('El panel de Arrasate lee únicamente tres calendarios, filtra y pagina sin tráfico adicional',async t=>{
 const files=[];let result;
 t.mock.method(Date,'now',()=>Date.parse('2026-12-28T15:00:00Z'));
 t.mock.method(globalThis,'fetch',async path=>{
  files.push(path);
  return path.startsWith('/data/')?new Response(readFileSync('public'+path)):new Response(null,{status:503})
 });
 t.after(()=>delete globalThis.self);
 globalThis.self={postMessage(msg){result=msg}};
 const keys=index.around(ar,2000).map(s=>s.key);
 await handle({id:40,kind:'board',day,keys});
 const operators=new Set(result.lines.map(l=>l.op));
 assert.deepEqual(operators,new Set(['arrasate','bizkaibus','pesa']));
 assert.deepEqual(files.sort(),['/data/area-arrasate.json','/data/area-bizkaibus.json','/data/area-pesa.json']);
 const page=async(filters,seq=1)=>{await handle({kind:'page',id:40,filters,seq});return result};
 const a=await page({towards:'Vitoria',op:'pesa',stop:'pesa/5706'});
 assert.ok(a.total>0&&a.list.every(r=>r.delay===null&&r.stop==='pesa/5706'&&r.via.some(([n])=>/Vitoria/i.test(n))));
 const first=await page({op:'pesa'}),second=await page({op:'pesa',limit:40},2);
 assert.ok(first.list.length===20&&second.list.length===20);
 assert.ok(!first.list.some(a=>second.list.some(b=>a.trip===b.trip)));
 assert.equal(first.total,second.total);
 assert.ok(first.list.at(-1).at<=second.list[0].at);
 for(const op of operators)assert.ok((await page({op})).list.every(r=>r.op===op));
 assert.equal(files.length,3);
 result=null;await handle({kind:'page',id:39,filters:{}});assert.equal(result,null);
 files.length=0;
 t.mock.method(Date,'now',()=>Date.parse('2026-12-29T12:00:00Z'));
 await handle({id:41,kind:'board',day,keys});
 assert.equal(result.kind,'board');
 assert.ok(files.includes('/api/pesa/trip_updates')&&files.includes('/api/pesa/siri'));
 assert.ok(!files.some(s=>s.includes('positions')||s.includes('model-')||s.includes('/data/')));
 assert.ok(result.lines.find(l=>l.line==='pesa/DG05').keys.has('pesa/5706'));
 await handle({id:41,kind:'page',seq:1,filters:{op:'pesa',from:46000}});
 assert.ok(result.list.length>0&&result.list.every(r=>r.delay===null&&r.at===r.scheduled))
});
test('Índice regional sin duplicados y recursos opcionales de la PWA',()=>{
 const bus=load('area-bizkaibus'),expanded=scheduleIndex(stations,new Map([['bizkaibus',bus]]));
 assert.ok(expanded.length>stations.length+1000);
 assert.equal(new Set(expanded.map(([op,id])=>op+'/'+id)).size,expanded.length);
 const sw=swSource();
 for(const path of ['/horarios.html','/zone-entry.js','/zones.js','/departures.js','/zones.css'])assert.ok(sw.includes('"'+path+'"'));
 assert.match(sw,/area-\|zone-/);
 assert.ok(!readFileSync('public/horarios.html','utf8').includes('app.js'))
});

test('El plano agrupa paradas próximas sin perder andenes ni dibujar fuera de la vista',()=>{
 const stops=[{key:'a',x:38,y:30},{key:'b',x:26,y:40},{key:'c',x:75,y:90},{key:'d',x:-100,y:100}];
 const groups=groupStops(stops,p=>p,180,120);
 assert.deepEqual(groups.map(g=>g.stops.map(s=>s.key)),[['a','b'],['c']]);
 const zoomed=groupStops(stops,p=>({x:p.x*4,y:p.y*4}),360,375);
 assert.equal(zoomed.length,3);
 const selected=operatorSet({a:{key:'tbh/115'},b:townCentre('ss')});
 assert.ok(selected.ops.includes('tbh')&&!selected.ops.includes('tolosaldea'))
});
