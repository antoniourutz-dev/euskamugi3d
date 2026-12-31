import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {schedule,primary,along,dateStep} from '../public/network.js';
import {decode,liveIndex,local,applyUpdates,board,vehicleAt} from '../public/realtime.js';
import {mobilityQueue} from '../public/requests.js';
const net=JSON.parse(fs.readFileSync('public/data/network.json'));
const day=net.day,all=schedule(net,day);
const filtered=all.filter(t=>primary.includes(t.k)&&!t.shift);
test('Moveuskadi • network',()=>{
  if(day==='20261227'){
    assert.equal(filtered.length,442);
    assert.equal(new Set(filtered.flatMap(t=>t.points.map(p=>p[0]))).size,74);
    assert.equal(primary.flatMap(k=>net.lines[k].paths).length,16);
  }
  for(let p of net.patterns){
    let prev=-1;
    for(let [id,d] of p.points){
      const a=along(net.paths[p.pi],d),s=net.stops[id];
      assert.ok(d>prev&&Math.hypot(a.x-s.x,a.z-s.z)<80, p.k+': '+s.name);
      prev=d;
    }
  }
});
test('Todas las fechas del calendario, paradas y última expedición',()=>{
  for(let date=day;date<=net.ranges[1][1];date=dateStep(date,1)){
    let trips=applyUpdates(schedule(net,date),null);
    assert.ok(trips.length>300);
    for(let t of trips){
      const v=vehicleAt(t,t.base);
      assert.ok(v&&Number.isFinite(v.x)&&Number.isFinite(v.z));
      assert.ok(!vehicleAt(t,t.at.at(-1)+1));
      assert.ok(t.at.every((x,j)=>j===0||x>=t.at[j-1]),t.id);
    }
  }
});
test('Interpolación, cancelación, retraso firmado, parada omitida, horarios',()=>{
  const t=filtered[0],x=t.id,mid=(t.times[2]+t.times[1])/2;
  const rec={trip:{id:x},stops:[{seq:2,a:{delay:-19},b:{delay:-19}},{seq:3,rel:1}]};
  const idx={gps:new Map(),updates:new Map([[x,rec]])};
  const [v]=applyUpdates([t],idx);
  assert.equal(vehicleAt(v,mid-19).delay,-19);
  assert.ok(Math.abs(vehicleAt(v,mid-19).d-(t.points[0][1]+t.points[1][1])/2)<.01);
  assert.equal(board([v],t.points[2][0],t.base).length,0);
  assert.ok(board([v],t.points[1][0],t.base).length);
  rec.trip.rel=3;assert.equal(applyUpdates([t],idx).length,0);
});
test('Descarta GPS caducado',()=>{
  const now=Date.now()/1000;
  let idx=liveIndex(net,{'tuvisa/vehicle_positions':{header:{stamp:now},items:[{vehicle:{stamp:now-120,trip:{id:'test'},pos:{lat:42.85,lon:-2.67}}}]}},now);
  assert.equal(idx.gps.size,0);
});
test('Capas geográficas y correspondencia con los identificadores municipales',()=>{
 const {points,cycling}=JSON.parse(fs.readFileSync('public/data/mobility.json'));
 const groups=Object.groupBy(points,p=>p.kind);
 assert.equal(new Set(points.map(p=>p.id)).size,points.length);
 for(const key of ['taxi','camera','bike','traffic','parking','secure'])assert.ok(groups[key]?.length);
 for(const p of points)assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.name?.trim().length,p.id);
 for(const p of groups.camera)assert.match(p.id,/^CM\d{2}(?:_ROI_[1-4])?$/);
 for(const p of groups.traffic)assert.ok(p.line.length>1&&p.line.flat().every(Number.isFinite));
 assert.ok(cycling.length&&cycling.every(s=>s.length>=4&&s.length%2===0&&s.every(Number.isFinite)));
});
test('Una posición de TUVISA solo corrige el día y viaje correspondientes',()=>{
 const t=filtered.find(t=>t.k==='A'),now=Date.parse('2026-12-27T00:00:00+01:00')/1000+t.times[2];
 const p=along(t.path,t.points[1][1]);
 const g={trip:{id:t.id,date:t.date},pos:{},stamp:now,x:p.x,z:p.z};
 const idx={gps:new Map([[t.id,g]]),updates:new Map()};
 const v=vehicleAt(applyUpdates([t],idx,now)[0],t.times[2]);
 assert.ok(v.gps&&Math.abs(v.x-g.x)<.001&&Math.abs(v.z-g.z)<.001);
 g.trip.date=dateStep(t.date,1);
 assert.ok(!vehicleAt(applyUpdates([t],idx,now)[0],t.times[2]).gps);
});
test('Movilidad agrupa peticiones duplicadas y recupera un fallo municipal sin solapar consultas',async()=>{
 const events=[],counts={};let active=0,peak=0;
 const read=mobilityQueue(async k=>{
  peak=Math.max(peak,++active);
  counts[k]=(counts[k]||0)+1;
  events.push(k);
  await Promise.resolve();
  active--;
  return k!=='traffic'||counts[k]>1;
 },async ms=>events.push(ms));
 const ok=await Promise.all([read('traffic'),read('cameras'),read('cameras'),read('parking')]);
 assert.ok(ok.every(Boolean));
 assert.equal(peak,1);
 assert.equal(counts.cameras,1);
 assert.equal(counts.traffic,2);
 assert.ok(events.includes(8000));
});
if(process.env.PB_DIR)test('Mensajes oficiales Moveuskadi y TUVISA municipal',()=>{
 const data={};
 const municipal={'vehiclePositions.pb':'tuvisa/municipal/vehicle_positions','tripUpdates.pb':'tuvisa/municipal/trip_updates'};
 for(const f of fs.readdirSync(process.env.PB_DIR)){
  const key=municipal[f]||f.replace(/^gtfsrt_(euskotren|tuvisa)_(.+)\.pb$/,'$1/$2');
  if(key!==f)data[key]=decode(fs.readFileSync(process.env.PB_DIR+'/'+f))
 }
 const now=Math.max(...Object.values(data).map(d=>d.header.stamp)),tm=local(now);
 let idx=liveIndex(net,data,now);
 const active=applyUpdates(schedule(net,tm.day),idx,now).map(t=>vehicleAt(t,tm.time)).filter(Boolean);
 console.log(tm,idx.updates.size,idx.gps.size,idx.alerts,active.length,active.filter(v=>primary.includes(v.t.k)).map(v=>[v.t.k,v.gps?'GPS':'Est',v.delay,net.stops[v.t.points[v.i][0]].name]));
 assert.ok(active.some(v=>v.t.k.startsWith('TG')&&v.delay!=null));
 assert.ok(!active.some(v=>!v.t.op&&v.gps));
 assert.ok(active.some(v=>v.gps));
});
