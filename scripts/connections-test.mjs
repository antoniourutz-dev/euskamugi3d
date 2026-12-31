import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyUpdates,liveIndex,local} from '../public/realtime.js';
import {schedule,dateStep,along} from '../public/network.js';
import {unpack,pack,regionRows,mergeStation,selectRow,nextOption,tripPoint} from '../public/regional.js';
import {stationSchedule} from '../public/rail.js';
import {measure,railData,busData,planTime,updateRow} from '../public/link-live.js';
import {assess,targetFor,readPlan,fromRow} from '../public/enlace.js';
import {nightRows,bux,specials,zones} from '../public/special.js';
import edge from '../edge.js';
const get=name=>JSON.parse(readFileSync('public/data/'+name+'.json'));
const net=get('network'),programs=['alavabus','pesa','la_union','rail'].map(op=>unpack(get('regional-'+op)));
const day=programs[0].start,rows=programs.flatMap(data=>regionRows(data,day,true)),inbound=programs.flatMap(data=>regionRows(data,day,false));
const search=(term,scope='all',items=rows)=>items.map(r=>selectRow(r,term,scope)).filter(Boolean);
const now=Date.parse('2026-12-28T07:10:00Z')/1000;
test('Los calendarios comprimidos coinciden al recuperar los 4 operadores',()=>{
 for(const program of programs){
  assert.deepEqual(unpack(pack(program)),program);
  assert.equal(regionRows(program,dateStep(day,-1),true).length,0);
  for(const d of program.dates.slice(1))for(const dep of [true,false]){
   const board=regionRows(program,d,dep);
   assert.equal(new Set(board.map(r=>r.uid)).size,board.length);
   for(const r of board){
    assert.ok(r.home.city&&!r.away.city&&r.time>=0&&r.time<86400);
    assert.ok(r.remote.every(p=>p[dep?'drop':'pick']!==1));
    assert.ok(dep?r.time<=r.away.a:r.time>=r.away.b)
   }
  }
 }
});
test('Las conexiones con Bizkaia y Gipuzkoa permiten los dos sentidos y las paradas intermedias',()=>{
 for(const table of [rows,inbound]){
  for(const q of ['Bilbao','Durango','Leioa','Loiu','Ermua'])assert.ok(search(q,'bizkaia',table).length,q);
  for(const q of ['Eibar','Arrasate','Mondragón','Zarautz','Donostia','San Sebastián'])assert.ok(search(q,'gipuzkoa',table).length,q);
  assert.ok(search('Arrasate','all',table).every(r=>/^Arrasate /i.test(r.focus.name)));
  assert.ok(search('Ermua','all',table).every(r=>!/^Hermua/i.test(r.focus.name)));
  assert.ok(search('Zarautz','all',table).every(r=>r.code==='DO02'&&r.focus!==r.away));
  assert.ok(search('A3714','all',table).every(r=>r.code==='3714'));
  assert.ok(search('A3716','all',table).some(r=>r.code==='3717'));
  assert.ok(search('18','all',table).every(r=>r.code==='18'))
 }
 assert.ok(search('Orozko','bizkaia').length);
 assert.ok(programs[1].dates.some(d=>regionRows(programs[1],d,true).some(r=>r.code==='DG45G')))
});
test('La otra salida sirve a la misma localidad y conserva el punto urbano',()=>{
 const table=search('Arrasate').sort((a,b)=>a.time-b.time),r=table[0],alt=nextOption(table,r);
 assert.ok(alt.time>r.time);
 const c=fromRow(r,15,alt);
 assert.equal(c.point.id,'coach');assert.match(c.label,/Arrasate/);assert.match(c.next.label,/Arrasate/);
 assert.equal(tripPoint(search('','rail')[0]).id,'rail');
 const p=tripPoint(rows.find(r=>!r.home.hub));assert.ok(Number.isFinite(p.x+p.z)&&p.name)
});
test('PESA publica segundos y el panel municipal minutos. No se asigna un andén contradictorio',()=>{
 const r=rows.find(r=>r.code==='DG05A'),station={day,code:r.code,company:'PE',name:'EIBAR',time:Math.floor(r.time/60)*60,platform:17};
 let a=mergeStation([{...r}],[station],day,true);
 assert.equal(a.length,1);assert.equal(a[0].platform,17);
 assert.equal(mergeStation([{...r}],[station,{...station,platform:15}],day,true)[0].platform,null);
 assert.equal(mergeStation([{...r}],[{...station,day:dateStep(day,-1)}],day,true)[0].platform,undefined)
});
test('Renfe conserva la referencia comercial, los desvíos y las condiciones tras pasar de página',()=>{
 const table=stationSchedule(programs[3],day);
 for(const list of Object.values(table))assert.equal(list.length,new Set(list.map(r=>r.time+r.info)).size);
 const row=JSON.parse(JSON.stringify(rows.find(r=>r.op==='rail'&&r.home.seq>1&&r.time>29500&&r.time<44000)));
 const i=row.stops.findIndex(s=>s.id==='11208');assert.ok(i>0);
 const feed=(j,delay=180,stamp=now)=>railData({header:{timestamp:String(stamp)},entity:[{tripUpdate:{trip:{tripId:row.id},stopTimeUpdate:[{stopId:row.stops[j].id,departure:{delay}}]}}]});
 assert.equal(measure(row,feed(i),now).delay,180);
 assert.equal(measure(row,feed(i-1),now).from,row.stops[i-1].name);
 assert.deepEqual(measure(row,feed(i+1),now),{});
 assert.deepEqual(measure(row,feed(i,60,now-199),now),{});
 assert.equal(planTime(updateRow(row,{changes:feed(i)},now)),row.time);
 assert.equal(planTime(updateRow({...row,dep:false},{changes:feed(i)},now)),row.time+180);
 const changes=railData({header:{timestamp:now},entity:[{tripUpdate:{trip:{tripId:row.id,scheduleRelationship:'CANCELED'}}}]});
 assert.ok(updateRow(row,{changes},now).cancelled)
});
test('Un ajuste de Alavabus fechado en el futuro queda fuera de las estimaciones',()=>{
 const r=rows.find(r=>r.op==='alavabus'&&r.time>29200&&r.time<44000);
 const feed=busData({header:{stamp:now},items:[{update:{stamp:now+3600,trip:{id:r.id},delay:900}}]});
 assert.deepEqual(measure(r,feed,now),{})
});
test('TUVISA usa la lectura más reciente compatible con el vehículo y el viaje',()=>{
 const clock=local(now),t=schedule(net,day).find(t=>t.op&&t.base<clock.time&&t.times.at(-1)>clock.time);
 const p=along(t.path,t.points[1][1]),pos={lon:p.x/81740-2.675,lat:42.85-p.z/111100};
 const trip={id:t.id,date:day},sample=(stamp,id=t.id,g=pos)=>({header:{stamp:now},items:[{vehicle:{stamp,trip:{...trip,id},pos:g,vehicle:{id:'bus1'}}}]});
 const feeds={'tuvisa/municipal/vehicle_positions':sample(now-1),'tuvisa/vehicle_positions':sample(now-48)};
 let idx=liveIndex(net,feeds,now);
 assert.equal(idx.gps.get(t.id).source,'Ayuntamiento');
 feeds['tuvisa/municipal/vehicle_positions']=sample(now-110);
 assert.equal(liveIndex(net,feeds,now).gps.get(t.id).source,'Moveuskadi');
 feeds['tuvisa/municipal/vehicle_positions']=sample(now-1,'newTrip');
 assert.equal(liveIndex(net,feeds,now).gps.size,1);
 feeds['tuvisa/municipal/vehicle_positions']=sample(now-1,t.id,{lat:0,lon:0});
 assert.equal(liveIndex(net,feeds,now).gps.get(t.id).source,'Moveuskadi');
 const update=(stamp,delay)=>({header:{stamp:now},items:[{update:{trip,stamp,delay}}]});
 idx=liveIndex(net,{'tuvisa/municipal/trip_updates':update(now-15,21),'tuvisa/trip_updates':update(now-8,43)},now);
 assert.equal(applyUpdates([t],idx,now)[0].deltas[0],43)
});
test('El aviso descuenta el paseo de transbordo y detecta pérdida o suspensión',()=>{
 const ride=(id,d,a)=>({kind:'ride',k:id,date:day,id,depart:d,arrive:a,from:'Centro',i:0,j:1});
 const legs=[ride('1',100,200),{kind:'walk',sec:85},ride('2',310,430)];
 const o={start:90,end:430,legs},live=legs.filter(l=>l.id).map(l=>({...l,at:[0,l.depart,l.arrive,l.arrive]}));
 assert.equal(assess(o,live,null,day,90,true).slack,25);
 live[0].at[2]+=90;
 assert.equal(assess(o,live,null,day,90,true).level,'bad');
 live[0].skip=new Set([1]);assert.match(assess(o,live,null,day,90,true).text,/omitida/);
 assert.equal(assess(o,live,{day,dir:'salidas',time:400},day,90,false).slack,-30);
 assert.equal(assess(o,live,{day,dir:'salidas',time:500,row:{cancelled:true}},day,90,false).level,'bad')
});
test('La hora de enlace se normaliza al cruzar la medianoche',()=>{
 assert.deepEqual(targetFor({day,time:300,margin:15,dir:'salidas'}),{day:dateStep(day,-1),time:85800});
 assert.deepEqual(targetFor({day,time:86300,margin:5,dir:'llegadas'}),{day:dateStep(day,1),time:200});
 assert.equal(readPlan('#enlace?day='+day+'&x=12000&z=0&t=500&m=15',{get:()=>null}),undefined)
});
test('Gautxori incluye la madrugada del 1 de enero sin duplicar, BUX cierra dos horas antes',()=>{
 const nights=nightRows(net,'20261231',null,{day,time:0});
 assert.equal(nights.length,39);
 assert.equal(new Set(nights.map(t=>t.uid)).size,nights.length);
 assert.ok(nights.every(r=>r.time>=86400));
 assert.ok(zones.every(z=>net.stops[z[3]]));
 const times=bux(day,true,false,{day,time:8*3600});
 assert.equal(times.find(t=>t.canBook).time,38400);
 assert.ok(times.every(t=>t.time-t.deadline===7200));
 assert.equal(bux(day,false,true,{day,time:0}).length,2);
 assert.deepEqual(specials('buesa',73800),[70200,70500,72000,72300]);
 assert.deepEqual(specials('mendi',50400),[47700,48300])
});
test('La pasarela descarta operadores y recursos fuera del catálogo',async()=>{
 for(const path of ['renfe/otro','pesa/position','tuvisa/municipal/alerts','la_union/ejemplo','alavabus/pass']){
  const r=await edge.fetch(new Request('https://host/api/'+path));
  assert.equal(r.status,404)
 }
});

