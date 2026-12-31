import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {townPoints} from '../public/metropolitan.js';
import {centres,townCentre} from '../public/territory.js';
import {patterns,areaRuns,position} from '../public/services26.js';
import {networkAtlas,regionNet} from '../public/network27.js';
import {model27,graph27} from '../public/geometry27.js';
import {streetGraph} from '../public/graph.js';
import {journeyEngine} from '../public/through.js';
import {vehicleFeed,matchFix,positions} from '../public/tracking.js';
import edge from '../edge.js';
import {swSource} from './pwa-build.mjs';
const file=f=>read('public/data/'+f),area=op=>JSON.parse(file('area-'+op+'.json'));
const day='20261228',now=Date.parse('2026-12-28T08:00:00Z')/1000;
const fleet=op=>areaRuns(area(op),day,0,null,null,now);

test('Recorridos completos, variantes y estaciones en las dos áreas',()=>{
 for(const c of ['bi','ss']){
  const rows=[...centres[c].local,'pesa'].flatMap(op=>patterns(area(op)));
  const {net}=networkAtlas(c,rows);
  const local=regionNet(net,townCentre(c));
  for(const p of net.patterns){
   const path=net.paths[p.pi];
   assert.ok(path.length>1);
   for(const [j,[id,d]] of p.points.entries()){
    assert.ok(net.stops[id].lines.includes(p.k));
    assert.ok(d>=0&&d<=path.at(-1)[2]+1);
    if(j)assert.ok(d>=p.points[j-1][1])
   }
   assert.equal(path.at(-1)[2],local.paths[p.pi].at(-1)[2])
  }
  const lines=Object.values(net.lines),count=op=>lines.filter(l=>l.operator===op).length;
  const has=(k,n)=>Object.values(net.stops).some(s=>s.lines.includes(k)&&s.name.includes(n));
  if(c==='bi'){
   assert.equal(count('bilbobus'),46);assert.equal(count('bizkaibus'),92);assert.equal(count('kbus'),3);
   assert.equal(Object.keys(area('metro_bilbao').stops).length,42);
   for(const [k,n] of [['L1','Plentzia'],['L1','Algorta'],['L2','Barakaldo'],['L2','Kabiezes'],['L2','Basauri'],['L3','Matiko'],['L3','Kukullaga'],['TR','Bolueta']])assert.ok(has(k,n));
   assert.equal(net.lines.L3.count,7)
  }else{
   assert.equal(count('dbus'),38);assert.equal(count('ekialdebus'),33);
   assert.ok(has('T1','Hendaia')&&has('T1','Lasarte-Oria')&&has('T0','Pasaia'));
   assert.equal(net.lines.T1.count,23)
  }
  assert.ok(count('pesa')>0)
 }
 for(const op of ['bilbobus','dbus','metro_bilbao'])assert.ok(area(op).patterns.every(p=>p.at?.length===p.pts.length))
});
test('Las dos maquetas conservan las calles secundarias, edificios, costa y grafo peatonal',()=>{
 const sw=swSource();
 for(const c of ['bi','ss']){
  const m=model27(file('model-'+c+'.bin')),g=graph27(file('walk-'+c+'.bin'));
  assert.ok(m.b.length>24000&&m.a.length>6000&&m.r.length>35000&&m.shore[0][0]===4);
  assert.ok(m.r.some(p=>p[0]===2||p[0]===1));
  assert.ok(g.nodes.length>300000&&g.edges.length>650000);
  for(let i=0;i<g.edges.length;i+=4)assert.ok(g.edges[i]>=0&&g.edges[i+1]>=0&&Math.max(g.edges[i],g.edges[i+1])*2<g.nodes.length);
  assert.ok(sw.includes('model-'+c+'.bin')&&sw.includes('walk-'+c+'.bin'))
 }
});
test('Planificador desde Algorta y enlace de Barakaldo en San Ignazio',()=>{
 const bi=streetGraph(graph27(file('walk-bi.bin'))),pts=townPoints('bi'),a=pts.find(p=>p.name==='Getxo');
 const engine=journeyEngine(fleet('metro_bilbao'),{bi});
 const plan=(a,b)=>engine.plan({a,b,time:32400,day,margin:10});
 const direct=plan(a,townCentre('bi')),change=plan(pts.find(p=>p.name==='Barakaldo'),a);
 assert.ok(direct.some(o=>o.legs.some(l=>l.k==='L1'&&l.board.name==='Algorta')));
 assert.ok(change.some(o=>o.legs.some(l=>l.k==='L2'&&l.alight.name==='San Ignazio')&&o.legs.some(l=>l.k==='L1')))
});
test('Bilbobus y PESA conservan SIRI si falla el resto y descartan lecturas caducadas',async()=>{
 const original=global.fetch;
 try{
  for(const op of ['bilbobus','pesa']){
   const now=Date.now()/1000,row=fleet(op).find(r=>r.at[0]<=32400&&r.at.at(-1)>32400),p=position(row,32400);
   const calls=new Set();
   global.fetch=async url=>{
    if(url.startsWith('/api/'))return edge.fetch(new Request('https://localhost'+url));
    calls.add(url);
    if(!url.includes('vehicle_monitoring.xml'))return new Response(null,{status:503});
    return new Response('<s:VehicleMonitoringDelivery><s:VehicleActivity><s:DatedVehicleJourneyRef>'+row.id+'</s:DatedVehicleJourneyRef><s:LineRef>Line:'+row.route+'</s:LineRef><s:DataFrameRef>'+day+'</s:DataFrameRef><s:Latitude>'+(42.85-p.z/111100)+'</s:Latitude><s:Longitude>'+(p.x/81740-2.675)+'</s:Longitude><s:RecordedAtTime>'+new Date(now*1000).toISOString()+'</s:RecordedAtTime></s:VehicleActivity></s:VehicleMonitoringDelivery>')
   };
   const feed=await vehicleFeed(op),feeds={[op]:feed};
   assert.equal(calls.size,op==='bilbobus'?4:2);
   assert.equal(matchFix(row,feeds,now)?.source,'SIRI');
   assert.equal(matchFix({...row,route:'wrong'},feeds,now),undefined);
   assert.equal(matchFix(row,feeds,now+181),undefined);
   assert.equal(position({...row,fix:{...feed.get(row.id),d:p.d}},32400,now+181).gps,false)
  }
 }finally{global.fetch=original}
});
test('Normalización de segundos y milisegundos sin reactivar datos antiguos de CTB',()=>{
 const snapshot=stamp=>({header:{stamp:now*1000},items:[{vehicle:{stamp,trip:{id:'bus'},pos:{lat:43.26,lon:-2.93}}}]});
 assert.equal(positions('bilbobus',snapshot(now*1000),now).get('bus').stamp,now);
 assert.equal(positions('bilbobus',snapshot((now-101)*1000),now).size,0)
});
