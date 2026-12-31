import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {router} from '../public/router.js';
import {streetGraph} from '../public/graph.js';
import {directory,central,train,landmarks} from '../public/directory.js';
import {schedule} from '../public/network.js';
import {applyUpdates} from '../public/realtime.js';
import {timetable} from '../public/rail.js';
const get=name=>JSON.parse(fs.readFileSync('public/data/'+name+'.json'));
const graph=streetGraph(get('streets')),net=get('network'),trips=applyUpdates(schedule(net,net.day));
const plan=router(graph,net.stops),places=get('places'),services=get('mobility');
const dir=directory(places,net,{items:new Map(services.points.map(p=>[p.id,p]))});
const bikes=services.points.filter(p=>p.kind==='bike').map(p=>({...p,available:4,free:2,stamp:3000}));
const args={a:central,b:train,time:9*3600,trips,bikes};
test('Buscador local bilingüe, portales y estaciones',()=>{
 assert.equal(dir.search('Renfe')[0].id,'rail');
 assert.equal(dir.search('autobus')[0].id,'coach');
 assert.equal(dir.search('Dato 15')[0].name,'Calle Eduardo Dato, 15');
 assert.equal(dir.search('Correría 19')[0].id,dir.search('Hedegile 19')[0].id);
 assert.equal(dir.search('Gasteiz hiribidea 24')[0].name,'Avenida de Gasteiz, 24');
 assert.ok(graph.count>60000);
 for(let point of landmarks.filter(p=>p.id!=='air'))assert.ok(graph.snap(point).at>=0,point.name)
});
function verify(o){
 let last=o.start;
 for(let l of o.legs){
  assert.ok(l.depart>=last&&l.arrive>=l.depart);
  assert.ok(l.points.length>=2&&l.points.flat().every(Number.isFinite));
  if(l.kind==='ride')assert.ok(l.from!==l.to&&l.via.length);
  last=l.arrive
 }
 assert.equal(last,o.end);
}
test('Estaciones conectadas mediante tranvía, bus, a pie y bicicletas',()=>{
 const result=plan(args);
 for(const k of ['tram','bus','walk','bike','share'])assert.ok(result.some(r=>r.kind===k),k);
 const path=result.find(r=>r.kind==='walk');
 assert.ok(path.walking>2300&&path.walking<3100);
 for(let o of result){verify(o);assert.equal(o.start,args.time)}
});
test('Enlace de llegada sin escaleras, sin transbordo y sin bicis de alquiler vacías',()=>{
 const result=plan({...args,time:39600,a:train,b:central,arrive:true,flat:true,direct:true,bikes:bikes.map(p=>({...p,available:0}))});
 assert.ok(result.some(r=>r.kind==='tram'));
 for(let o of result){
  verify(o);assert.ok(o.end<=39600);
  assert.ok(!o.legs.some(l=>l.stairs||l.kind==='share'));
  assert.ok(o.legs.filter(l=>l.kind==='ride').length<=1)
 }
});
test('Transbordo físicamente alcanzable y anulación de paso',()=>{
 const result=plan({...args,a:{x:-1240,z:-610,name:'HUA'},b:{x:2726,z:-1563,name:'Buesa'},time:36000,bikes:[]});
 const r=result.find(x=>x.kind==='transfer');
 assert.ok(r);verify(r);
 const idx=r.legs.findLastIndex(l=>l.kind==='ride');
 assert.ok(r.legs[idx].depart-r.legs[idx-1].arrive>=90);
 const gone=plan({...args,bikes:[],trips:trips.map(t=>({...t,skip:new Set(t.points.map((_,i)=>i))}))});
 assert.ok(gone.every(o=>!o.legs.some(l=>l.kind==='ride')))
});
test('Sin huecos para devolver, sin fecha posible, sin acceso y origen coincidente',()=>{
 assert.ok(plan({...args,bikes:bikes.map(p=>({...p,free:0}))}).every(o=>o.kind!=='share'));
 assert.equal(plan({...args,arrive:true,now:args.time-10}).length,0);
 assert.throws(()=>plan({...args,b:{x:9999,z:9999}}),/conexión/);
 assert.throws(()=>plan({...args,b:args.a}),/diferentes/)
});
test('No propone una vuelta en tranvía que exige caminar más que la ruta a pie',()=>{
 const list=plan({...args,a:landmarks[3],time:36000});
 const w=list.find(r=>r.kind==='walk');
 assert.ok(list.every(r=>r===w||r.duration<w.duration||r.walking<w.walking))
});
if(process.env.PB_DIR&&fs.existsSync(process.env.PB_DIR+'/renfe.zip'))test('Renfe no cuenta dos veces los tramos parciales de un mismo tren',()=>{
 const t=timetable(fs.readFileSync(process.env.PB_DIR+'/renfe.zip'),net.day);
 assert.ok(t.salidas.length>10&&t.llegadas.length>10);
 for(let rows of Object.values(t))assert.equal(rows.length,new Set(rows.map(r=>r.time+' '+r.info)).size);
 if(net.day==='20261227')assert.match(t.salidas.find(t=>t.time===37920).name,/Madrid/)
});
