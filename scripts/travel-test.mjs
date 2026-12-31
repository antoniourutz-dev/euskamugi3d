import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {catalogue} from '../public/address26.js';
import {readGraph,townCentre,highlights,areaOps} from '../public/territory.js';
import {streetGraph} from '../public/graph.js';
import {unpack} from '../public/regional.js';
import {operatorSet,platforms} from '../public/travel-worker.js';
import {makeRun,vitoriaRuns,areaRuns,regionalRuns,position} from '../public/services26.js';
import {journeyEngine,evaluateLink} from '../public/through.js';
import {swSource} from './pwa-build.mjs';
const get=f=>JSON.parse(file('public/data/'+f+'.json'));
const day='20261228',now=Date.parse('2026-12-28T08:00:00Z')/1000;
const q={a:townCentre('vg'),b:townCentre('ar'),day,time:32400,margin:10};
import {graph27} from '../public/geometry27.js';
const graph=c=>streetGraph(['ss','bi'].includes(c)?graph27(file('public/data/walk-'+c+'.bin')):readGraph(get(c==='vg'?'streets':'walk-'+c)));
const graphV=graph('vg'),graphA=graph('ar'),vg=vitoriaRuns(get('network'),day,0,{},now);
const area=op=>areaRuns(get('area-'+op),day,0,null,null,now);
const buses=area('pesa');
const e=journeyEngine([...vg,...buses,...area('arrasate')],{vg:graphV,ar:graphA});
function valid(o){
 assert.ok(o?.legs.length);
 let t=o.start;
 for(const l of o.legs){
  assert.ok(l.depart>=t-.01&&l.arrive>=l.depart);
  if(l.regional)assert.ok(Math.min(l.depart,l.scheduled)-t>=l.buffer);
  assert.ok(l.points.length>=2&&l.points.every(p=>Number.isFinite(p[0]+p[1])));
  t=l.arrive
 }
 assert.equal(t,o.end)
}
test('Virgen Blanca a Herriko Plaza, DG05, tranvía y retorno con hora de llegada',()=>{
 const opts=e.plan(q);
 assert.ok(opts.length>=2);
 for(const o of opts){valid(o);assert.ok(o.start>=32400);assert.match(o.connection,/^DG0/);assert.ok(o.safe>=600)}
 assert.ok(opts.some(o=>o.legs.some(l=>l.type==='tram')));
 const arrive=e.plan({...q,a:q.b,b:q.a,time:17*3600,arrive:true,margin:15});
 valid(arrive[0]);assert.ok(arrive.every(o=>o.end<=17*3600&&o.safe>=900));
 const low=e.plan({...q,pref:'walk'});
 assert.ok(low[0].walking<=opts[0].walking);
 const direct=e.plan({...q,pref:'direct'});
 assert.ok(direct.length&&direct.every(o=>o.count===1))
});
test('Una salida elegida se conserva solo si hay tiempo para embarcar',()=>{
 const selected=e.plan(q)[1],l=selected.legs.find(l=>l.regional),r=e.lines.get(l.uid);
 const preferred={op:r.op,id:r.id,date:r.date};
 assert.equal(e.plan({...q,preferred})[0].chosen,true);
 const late=e.plan({...q,preferred,time:l.scheduled-300});
 assert.ok(late.length&&!late.some(o=>o.chosen))
});
test('Retrasos de acceso, cancelaciones y margen sin depender de un retraso recuperable',()=>{
 const o=e.plan(q)[0],transfer=o.legs.find(l=>l.regional),access=o.legs.find(l=>l.kind==='ride'&&!l.regional);
 const m=new Map(e.lines),change=(l,dt)=>{const r=e.lines.get(l.uid);m.set(l.uid,{...r,at:r.times.map(t=>t+dt),deltas:r.times.map(()=>dt)})};
 const healthy=evaluateLink(o,m,q.time);assert.equal(healthy.issues.length,0);
 change(transfer,900);
 assert.equal(evaluateLink(o,m,q.time).events.find(x=>x.transfer).gap,o.safe);
 change(access,o.safe-250);
 const tight=evaluateLink(o,m,q.time);
 assert.ok(tight.changed&&tight.issues.length&&tight.events.some(t=>t.risk&&!t.broken));
 change(access,o.safe+60);
 assert.ok(evaluateLink(o,m,q.time).events.some(t=>t.broken));
 m.delete(transfer.uid);
 assert.ok(evaluateLink(o,m,q.time).issues.some(i=>/cancelado/.test(i.text)))
});
test('Actualización por parada, fecha y ruta, sin heredar un dato caduco ni simular GPS',()=>{
 const r=buses.find(t=>t.times[0]<=32400&&t.times.at(-1)>32400);
 const update={date:day,stamp:now,route:r.route,changes:[{id:r.points[1][0],seq:r.points[1][2],a:{delay:106},b:{delay:120}}]};
 const data=x=>({changes:{stamp:now,items:new Map([[r.id,{...update,...x}]])}});
 const rt=makeRun(r,day,data({}),{},now);
 assert.equal(rt.at[2],r.times[2]+106);assert.equal(rt.at[3],r.times[3]+120);
 assert.equal(position(rt,32400).gps,false);
 for(const patch of [{date:'20261227'},{stamp:now-185},{route:'other'}])assert.equal(makeRun(r,day,data(patch),{},now).deltas,undefined);
 assert.equal(makeRun(r,day,data({cancelled:true}),{},now),undefined);
 assert.ok(makeRun(r,day,data({changes:[{seq:r.points[1][2],skip:true}]}),{},now).skip.has(1));
 const pos=position(r,32400),fix={x:pos.x,z:pos.z,stamp:now,day};
 const fromFix=stamp=>position(makeRun(r,day,null,{pesa:new Map([[r.id,{...fix,stamp}]])},now),32400);
 assert.equal(fromFix(now).gps,true);assert.equal(fromFix(now-110).gps,false)
});
test('Portales de las tres capitales y búsquedas bilingües',()=>{
 const dir=catalogue();dir.stationList(get('stations26'));
 for(const c of ['vg','bi','ss'])dir.streetList(c,get(c==='vg'?'places':'search-'+c));
 for(const [term,c] of [['Dato 2','vg'],['Gran Via 20 Bilbao','bi'],['Hernani 2 Donostia','ss'],['Donosti','ss'],['Bilbo','bi'],['Hondarribia','ss']]){
  const p=dir.search(term,'vg')[0];assert.equal(p.c,c);
  if(/\d/.test(term))assert.ok(p.sub.includes('Portal'))
 }
 assert.ok(dir.stations.length>2000&&dir.stations.every(p=>Number.isFinite(p.x+p.z)))
});
test('Bilbao y Donostia tienen red urbana y conexiones bidireccionales con las otras ciudades',()=>{
 const atlas=get('atlas25');
 const ops={vg,pesa:buses,arrasate:area('arrasate')};
 for(const op of ['rail','la_union'])ops[op]=regionalRuns(unpack(get('regional-'+op)),atlas,day,0,null,null,now);
 for(const op of areaOps)if(!ops[op]){
  ops[op]=area(op);
  if(['euskotren','dbus','bilbobus','metro_bilbao'].includes(op))assert.ok(ops[op].length>100)
 }
 const graphs={vg:graphV,ar:graphA,bi:graph('bi'),ss:graph('ss')};
 for(const [a,b] of [['vg','bi'],['vg','ss'],['ar','bi'],['ar','ss'],['bi','ss'],['bi','bi'],['ss','ss']]){
  const A=townCentre(a),B=a===b?highlights.find(p=>p.name.includes(a==='bi'?'San Mamés':'Anoeta')):townCentre(b);
  const x=operatorSet({a:A,b:B}),engine=journeyEngine(x.ops.flatMap(o=>ops[o]),Object.fromEntries(x.cities.map(c=>[c,graphs[c]])));
  for(const [a,b] of [[A,B],[B,A]]){
   const results=engine.plan({...q,a,b});
   assert.ok(results.length,a.name+' → '+b.name);valid(results[0]);
   assert.ok(results.some(o=>o.legs.some(l=>l.kind==='ride'&&(l.regional||a.c===b.c))))
  }
 }
});
test('Caché estática con mapas y horarios sin consultas individuales',()=>{
 const sw=swSource();
 for(const path of ['viaje.html','viaje.js','sky26.js','travel-worker.js',...areaOps.map(op=>'data/area-'+op+'.json')])assert.ok(sw.includes('/'+path));
 assert.ok(!sw.includes('vg26-input')&&!sw.includes('gasteiz26-casa')&&!sw.includes('tile.openstreetmap.org'))
});


test('El andén requiere una coincidencia reciente, única y sin contradicciones',()=>{
 const leg=e.plan(q)[0].legs.find(l=>l.regional),r=e.lines.get(leg.uid),dep=r.times[leg.i*2+1];
 assert.equal(r.stops[leg.i].key,'pesa/10500');
 const row={name:'Eibar',day,time:dep,code:r.k,platform:'15'};
 function read(list,stamp=now){
  const copy={...r};
  platforms([copy],day,true,{stamp,list},now);
  return copy.platform?.name
 }
 assert.equal(read([row]),'15');
 assert.equal(read([row,{...row,platform:'12'}]),undefined);
 assert.equal(read([row],now-100),undefined);
 assert.equal(read([{...row,code:'DG99'}]),undefined)
});
