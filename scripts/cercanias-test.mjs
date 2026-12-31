import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {nearest} from '../public/network.js';
import {catalogue} from '../public/address26.js';
import {networkAtlas} from '../public/network27.js';
import {areaRuns,patterns,position} from '../public/services26.js';
import {journeyEngine,evaluateLink} from '../public/through.js';
import {localBoard,operatorSet} from '../public/travel-worker.js';
import {railData} from '../public/link-live.js';
import {positions} from '../public/tracking.js';
import {swSource} from './pwa-build.mjs';
const read=k=>JSON.parse(fs.readFileSync('public/data/'+k+'.json'));
const bi=read('area-renfe_bi'),ss=read('area-renfe_ss');
const timetable=a=>areaRuns(a,a.day,0,null,null,0);
for(const [a,counts,stations] of [[bi,[14,18,22,21,13],69],[ss,[30],30]]){
 const c=a.op.slice(-2);
 test(c+' · líneas, sentidos, cobertura y trazados de Cercanías',()=>{
  const catalog=patterns(a),{net,byPattern}=networkAtlas(c,catalog);
  assert.equal(Object.keys(net.stops).length,stations);
  assert.deepEqual(Object.keys(net.lines).sort(),counts.map((_,i)=>'C'+(i+1)));
  for(const [i,n] of counts.entries()){
   const l=net.lines['C'+(i+1)];
   assert.equal(l.mode,'rail');assert.equal(l.count,n);
   assert.ok(l.variants.length>=2);
   assert.equal(net.patterns[l.variants[0]].points.length,n)
  }
  for(const p of catalog){
   assert.ok(byPattern.has(p.points));
   for(const [i,s] of p.stops.entries()){
    assert.equal(s.c,c);
    assert.ok(nearest(p.path,s.x,s.z).off<150,s.name);
    if(i)assert.ok(p.points[i][1]>p.points[i-1][1])
   }
  }
  const ops=operatorSet({a:{c},b:{c}}).ops;
  assert.ok(ops.includes(a.op));assert.ok(!ops.includes(c==='bi'?ss.op:bi.op));
  const table=localBoard(a,a.day,null,0);
  assert.deepEqual(table.stations.map(s=>s.id),c==='bi'?['13200','05451']:['11511']);
  assert.ok(table.salidas.every(t=>table.stations.some(s=>s.id===t.stationId)));
  assert.ok(table.salidas.length>30&&table.llegadas.length>30);
  for(const dir of ['salidas','llegadas'])assert.deepEqual([...new Set(table[dir].map(r=>r.code))].sort(),Object.keys(net.lines).sort())
 })
}
test('Tren publicado, previsión por hora absoluta y caducidad independiente',()=>{
 const r=timetable(bi).find(r=>r.k==='C1'&&r.stops[0].id==='13200');
 const date=bi.day,midnight=new Date(date.slice(0,4)+'-'+date.slice(4,6)+'-'+date.slice(6)+'T00:00:00+01:00').getTime()/1000;
 const t=r.times[1]+4,now=midnight+t,s=r.stops[0],trip={tripId:r.id,startDate:date},header={timestamp:now};
 const changes=railData({header,entity:[{tripUpdate:{trip,stopTimeUpdate:[{stopId:r.stops[1].id,arrival:{time:String(midnight+r.times[2]+137)}}]}}]});
 const gps=positions('rail',{header,entity:[{vehicle:{trip,timestamp:now,position:{latitude:42.85-s.z/111100,longitude:s.x/81740-2.675}}}]},now);
 const run=stamp=>areaRuns(bi,date,0,{changes},{renfe_bi:gps},stamp).find(q=>q.id===r.id);
 const live=run(now);
 assert.equal(live.at[2],r.times[2]+137);
 assert.equal(localBoard(bi,date,changes,now).salidas.find(s=>s.id===r.id).delay,137);
 assert.equal(position(live,t+137,now).gps,true);
 assert.equal(position(live,t+137,now+120).gps,false);
 const stale=run(now+240);assert.equal(stale.deltas,undefined);assert.equal(stale.fix,undefined);
 const cancelled=railData({header,entity:[{tripUpdate:{trip:{...trip,scheduleRelationship:'CANCELED'}}}]});
 assert.ok(!areaRuns(bi,date,0,{changes:cancelled},null,now).some(q=>q.id===r.id))
});
test('C5 directa o con cambio real en Aranguren, fuera de la malla peatonal',()=>{
 const rows=timetable(bi),engine=journeyEngine(rows,{bi:{snap(){return {at:-1}}}});
 const point=id=>rows.flatMap(r=>r.stops).find(s=>s.id===id);
 const q={a:point('05451'),b:point('05497'),time:6*3600,pref:'train'};
 const plans=engine.plan(q),direct=plans.find(o=>o.count===1),transfer=plans.find(o=>o.count===2);
 assert.equal(direct.legs[0].k,'C5');
 assert.deepEqual(transfer.legs.map(l=>l.k),['C4','C5']);
 assert.equal(transfer.legs[0].alight.key,transfer.legs[1].board.key);
 assert.equal(transfer.legs[1].board.id,'05473');
 assert.equal(transfer.walking,0);
 const updated=new Map(engine.lines),leg=transfer.legs[0],row=updated.get(leg.uid);
 updated.set(leg.uid,{...row,at:row.at.map(x=>x+7200)});
 assert.ok(evaluateLink(transfer,updated,q.time).issues.some(i=>i.text.includes('Enlace perdido')));
 assert.ok(engine.plan({...q,pref:'direct'}).every(o=>o.count===1))
});
test('Gipuzkoa · servicios parciales y C1 completa con hora de llegada',()=>{
 const rows=timetable(ss),engine=journeyEngine(rows,{ss:{snap(){return {at:-1}}}});
 const point=id=>rows.flatMap(r=>r.stops).find(s=>s.id===id);
 const o=engine.plan({a:point('11305'),b:point('11600'),time:14*3600,arrive:true,pref:'train'})[0];
 assert.ok(o.end<=14*3600);assert.equal(o.legs[0].k,'C1');assert.equal(o.count,1);
 assert.ok(rows.some(r=>r.stops.length===6))
});
test('Búsqueda, alias y cobertura local de la PWA',()=>{
 const index=catalogue();index.stationList(read('stations26'));
 for(const [term,key] of [['abando','renfe_bi/13200'],['carranza','renfe_bi/05497'],['atotxa','renfe_ss/11511'],['irun','renfe_ss/11600']])
  assert.equal(index.search(term,'bi')[0].key,key);
 const sw=swSource();
 for(const path of ['area-renfe_bi.json','area-renfe_ss.json','relief29.bin'])assert.ok(sw.includes('/data/'+path));
 for(const name of ['trip29','light29','cercanias29','visibility29'])assert.ok(sw.includes('/'+name+'.js'))
})
