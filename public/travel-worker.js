import {boardingIndex,boardingPage} from './departures.js';
import {sharedLines} from './transit-groups.js';
import {compileCercanias,commuter} from './cercanias29.js';
import {compile,covered,dateStep} from './network.js';
import {compileArea,centres,areaOps,opName,readGraph,town,timetableOps} from './territory.js';
import {streetGraph} from './graph.js';
import {compileRegion,pack,unpack,mergeStation} from './regional.js';
import {decode,local} from './realtime.js';
import {busData,mergeBusData,railData} from './link-live.js';
import {sceneData} from './geometry27.js';
import {municipal,hasRT} from './metropolitan.js';
import {alternatives,positions,clockAt,vehicleFeed} from './tracking.js';
import {networkAtlas} from './network27.js';
import {patterns,vitoriaRuns,areaRuns,regionalRuns,publishedPosition,ride,fresh,extractAlerts} from './services26.js';
import {journeyEngine,evaluateLink} from './through.js';
const programs=new Map(),graphs=new Map(),raw={},fetched={},pending={},base='/data/';
const limit=(promise,ms)=>Promise.race([promise,new Promise(resolve=>setTimeout(resolve,ms))]);
let sceneAtlas,atlas,scene=[],sceneAlerts=[],lastId=0,sceneTown,sceneDay;
const json=async path=>{const r=await fetch(path);if(!r.ok)throw Error('Datos no disponibles');return r.json()};
const regional=op=>['la_union','rail','alavabus'].includes(op);
const supports=(bundle,op,day)=>!!bundle&&(op==='vg'?covered(bundle,day):bundle.dates?.indexOf(day)>0);
async function readZip(op){
 const r=await fetch('/api/'+(op==='rail'?'rail':op+'/gtfs'),{signal:AbortSignal.timeout(24000)});
 if(!r.ok)throw Error();
 const bytes=new Uint8Array(await r.arrayBuffer());
 if(bytes.length>(op==='bizkaibus'||op==='cercanias'?28311552:12582912)||bytes[0]!==80||bytes[1]!==75)throw Error();
 return bytes
}
let national;
function cercanias(today){
 if(!national||national.day!==today){
  const job=readZip('cercanias').then(bytes=>compileCercanias(bytes,today)).catch(e=>{national=null;throw e});
  national={day:today,job}
 }
 return national.job
}
const extended=new WeakSet(),journeyCache='gasteiz3d-journey-v3',staleRefreshed=new Set();
async function program(op,day,useCalendar=false,wide=false,forceRefresh=false){
 let d=forceRefresh?null:programs.get(op);
 if(supports(d,op,day)&&(!wide||extended.has(d)))return d;
 const url=base+(op==='vg'?'network':(regional(op)?'regional-':wide?'zone-':'area-')+op)+'.json';
 let stored;
 if(!forceRefresh){
  try{stored=await (await (await caches.open(journeyCache)).match(url))?.json()}catch{}
  d=supports(stored,op,day)?stored:await json(url);
 }
 const today=local().day;
 // A route search can use the full published calendar immediately. Only
 // expired/missing operators need to rebuild a GTFS feed before routing.
 if(forceRefresh||!supports(d,op,day)||(!useCalendar&&(d.day||d.start)<(op==='vg'?dateStep(today,-1):today)&&navigator.onLine!==false)){
  try{
   let next;
   if(op==='vg'){
    next=compile(await Promise.all(['euskotren','tuvisa'].map(readZip)));
    next.day=today
   }else if(commuter(op))next=(await cercanias(today))[op];
   else{
    const bytes=await readZip(op);
    next=regional(op)?pack(compileRegion(bytes,op,today)):compileArea(bytes,op,today,15,wide)
   }
   if(supports(next,op,day)){
    d=next;
    staleRefreshed.add(op+'|'+today);
    try{const store=await caches.open(journeyCache);await store.put(url,Response.json(d))}catch{}
   }
  }catch{}
 }
 if(!supports(d,op,day))throw Error('Calendario no disponible');
 if(regional(op))d=unpack(d);
 if(wide)extended.add(d);
 programs.set(op,d);return d
}
function requests(ops,needGps){
 const paths=new Set();
 for(const op of ops){
  if(op==='vg'){
   for(const name of ['tuvisa','tuvisa/municipal','euskotren'])paths.add(name+'/trip_updates');
   for(const name of ['tuvisa','euskotren'])paths.add(name+'/alerts');
   if(needGps){paths.add('euskotren/vehicle_positions');paths.add('tuvisa/vehicle_positions');paths.add('tuvisa/municipal/vehicle_positions')}
  }else if(op==='rail'){paths.add('rail/live');paths.add('rail/positions')}
  else if(commuter(op)){paths.add('cercanias/live');paths.add('cercanias/positions')}
  else if(Object.hasOwn(timetableOps,op)){
   if(op!=='tolosa')paths.add(op+'/trip_updates');
   paths.add(op+'/alerts')
  }else if(municipal[op]){
   if(['bizkaibus','ekialdebus','kbus','lejoan_busa'].includes(op))paths.add(op+'/trip_updates');
   if(op==='bizkaibus')paths.add('bizkaibus/ctb/trip_updates');
   if(hasRT.has(op)){
    paths.add(op+'/positions');
    if(op!=='erandio_busa')paths.add(op+'/alerts')
   }
  }else if(op==='la_union'){
   paths.add('la_union/alerts');
   if(needGps)paths.add('la_union/positions')
  }else{
   if(!['bilbobus','arrasate'].includes(op))paths.add(op+'/trip_updates');
   if(op==='metro_bilbao')paths.add('metro_bilbao/ctb/trip_updates');
   if(op!=='bilbobus')paths.add(op+'/alerts');
   if(op==='alavabus')paths.add('alavabus/siri');
   paths.add(op+'/positions')
  }
 }
 return [...paths]
}
async function readLive(path){
 const throttle=path.endsWith('/positions')?11000:23000;
 if(navigator.onLine===false||Date.now()-fetched[path]<throttle)return;
 if(pending[path])return pending[path];
 return pending[path]=(async()=>{
  try{
   const baseOp=path.endsWith('/positions')?path.slice(0,-10):'';
   if(baseOp&&Object.hasOwn(alternatives,baseOp)){
    raw[path]=await vehicleFeed(baseOp);return
   }
   const r=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(9000)});
   if(!r.ok)return;
   if(path.startsWith('interurban/')){
    const list=await r.json();if(Array.isArray(list))raw[path]={stamp:Date.now()/1000,list};return
   }
   const body=path.startsWith('cercanias/')||path.startsWith('rail/')||path.endsWith('siri')?await r.json():decode(new Uint8Array(await r.arrayBuffer()));
   if(/\/(positions|siri)$/.test(path)){
    const op=path.endsWith('siri')?'siri':path.split('/')[0];
    raw[path]=positions(op==='cercanias'?'rail':op,body,Date.now()/1000,Date.parse(r.headers.get('last-modified'))/1000)
   }else raw[path]=body
  }catch{}finally{fetched[path]=Date.now();delete pending[path]}
 })()
}
async function loadGraph(c){
 if(!graphs.has(c)){
  const g=await sceneData(c,true);
  graphs.set(c,streetGraph(readGraph(g)))
 }
 return graphs.get(c)
}
const supported=new Set([...areaOps,'arrasate','vg','rail','alavabus','la_union']);
export function operatorSet(q){
 if(q.kind==='board'){
  const byOp=new Map();
  for(const key of q.keys){
   const slash=key.indexOf('/'),op=key.slice(0,slash);
   if(slash<1||!supported.has(op)&&!Object.hasOwn(timetableOps,op))continue;
   if(!byOp.has(op))byOp.set(op,new Set());
   byOp.get(op).add(key.slice(slash+1))
  }
  return {cities:[],ops:[...byOp.keys()],byOp}
 }
 const cities=[...new Set([q.a.c,q.b.c].filter(Boolean))];
 const ops=new Set(cities.flatMap(c=>centres[c].local));
 if(cities.length>1){
  const pair=cities.sort().join('-');
  if(pair!=='bi-vg')ops.add('pesa');
  if(pair==='bi-vg')ops.add('la_union');
  if(pair==='ss-vg')ops.add('rail')
 }
 for(const p of [q.a,q.b])if(!p.c&&p.key)ops.add(p.key.split('/')[0]);
 return {cities,ops:[...ops].filter(o=>supported.has(o)||Object.hasOwn(timetableOps,o))}
}
// Bound the wait before the first result. Completed requests are picked
// up during the early second check without re-fetching those feeds.
const kindWait=q=>q.kind==='board'?1100:q.kind==='town'?1800:q.kind==='plan'?(q.a.c===q.b.c?1600:3200):6500;
// Match only unambiguous municipal entries for the central coach station.
export function platforms(rows,day,dep,board,now){
 if(!fresh(board?.stamp,now,80))return;
 const calls=[];
 for(const r of rows){
  if(!r.inter||!['la_union','pesa','alavabus'].includes(r.op))continue;
  const i=r.stops.findIndex(s=>['la_union/18','pesa/10500','alavabus/1'].includes(s.key));
  if(i<0||i===(dep?r.stops.length-1:0))continue;
  calls.push({r,i,op:r.op,code:r.k,home:{hub:true},away:r.stops.at(dep?-1:0),time:r.times[2*i+(dep?1:0)]})
 }
 mergeStation(calls,board.list,day,dep);
 for(const call of calls)if(call.stationSeen){
  if(call.platform)call.r.platform={i:call.i,dep,name:String(call.platform)};
  if(call.notice)call.r.stationNotice=call.notice
 }
}
// The viewer may use a subset. Never put it in programs, which the planner also reads.
let entryCity,entryJob;
const bundled=new Map(),renewing=new Map();
async function demand(q){
 if(!['bi','ss'].includes(q.c))return {};
 if(entryCity!==q.c||!entryJob){
  entryCity=q.c;
  bundled.clear();
  entryJob=json(base+'entry-'+q.c+'.json').catch(()=>null)
 }
 const entry=await entryJob;
 if(!entry)return {};
 const preset=sharedLines(q.c,new URLSearchParams({ciudad:q.c,lineas:q.preset||''}),entry.directory);
 const activeKeys=new Set(preset||q.keys||Object.keys(entry.directory));
 if(q.extra)activeKeys.add(q.extra);
 return {entry,activeKeys}
}
async function townProgram(op,q){
 const full=programs.get(op);
 if(supports(full,op,q.day))return full;
 const part=q.entry.areas[op],url=base+'area-'+op+'.json';
 const complete=part&&[...q.activeKeys].every(k=>q.entry.directory[k]?.operator!==op||part.patterns.some(p=>p.k===k));
 if(!bundled.has(op)){
  const src={};
  bundled.set(op,src);
  src.cached=(async()=>{
   try{return await (await (await caches.open(journeyCache)).match(url))?.json()}catch{}
  })()
 }
 const src=bundled.get(op),cached=await src.cached;
 if(supports(cached,op,q.day)&&cached.day>=(part?.day||''))return cached;
 if(op==='metro_bilbao'&&q.day===local().day&&(part?.day||'')<q.day&&navigator.onLine!==false&&Date.now()>=(renewing.get(op)||0)){
  renewing.set(op,Date.now()+120000);
  program(op,q.day,false,false,true).then(()=>{if(lastId===q.id)self.postMessage({kind:'reload',id:q.id})}).catch(()=>{})
 }
 if(complete)return part;
 if(!src.full)src.full=json(url).catch(e=>{delete src.full;throw e});
 return src.full
}
// Even on an expired calendar, deliver the routes first. Never simulate out-of-date times.
function renew(q,status){
 for(const {op,expired,staleIds} of status){
  if((!expired&&!staleIds)||!q.entry||Date.now()<(renewing.get(op)||0))continue;
  renewing.set(op,Date.now()+120000);
  program(op,q.day,false,false,!!staleIds).then(()=>{
   if(lastId===q.id)self.postMessage({kind:'reload',id:q.id})
  }).catch(()=>{})
 }
}
async function load(q,withStreet){
 const {cities,ops,byOp}=operatorSet(q);
 if(q.kind==='town'&&['bi','ss'].includes(cities[0]))ops.push('pesa');
 if(q.entry){
  const wanted=new Set([...q.activeKeys].map(k=>q.entry.directory[k]?.operator));
  for(let i=ops.length-1;i>=0;i--)if(!wanted.has(ops[i]))ops.splice(i,1)
 }
 if(withStreet){scene=[];sceneAtlas=null}
 for(const c of graphs.keys())if(!cities.includes(c)||q.kind==='town')graphs.delete(c);
 for(const op of programs.keys())if(!ops.includes(op))programs.delete(op);
 const day=q.day,today=local().day,current=day===today;
 // The board uses stop forecasts and alerts. Vehicle GPS without a time correction
 // is irrelevant here. SIRI is the delay source for these three bus operators.
 const boardOnly=q.kind==='board';
 const paths=current?requests(ops,!boardOnly).filter(p=>!boardOnly||!p.endsWith('/positions')):[];
 if(current&&boardOnly)for(const op of ['pesa','bilbobus'])if(ops.includes(op))paths.push(op+'/siri');
 if(current&&!boardOnly&&ops.some(commuter))for(const path of ['cercanias/live','cercanias/positions'])void readLive(path);
 const departures=q.a.c==='vg',boardPath=departures?'interurban/salidas':'interurban/llegadas';
 if(current&&cities.includes('vg')&&q.a.c!==q.b.c)paths.push(boardPath);
 const planning=q.kind==='board'||q.kind==='plan'||q.kind==='watch';
 const wide=op=>Object.hasOwn(timetableOps,op)||!!(boardOnly?q.full?.includes(op):[q.a,q.b].some(p=>p.wide&&p.key?.startsWith(op+'/')));
 const results=Promise.allSettled(ops.map(op=>q.entry?townProgram(op,q):program(op,day,planning,wide(op))));
 const work=withStreet?Promise.all(cities.map(loadGraph)):Promise.resolve();
 if(ops.some(regional)&&!atlas)atlas=await json(base+'atlas25.json');
 // Start live position feeds immediately in parallel with schedules so vehicles appear on entry.
 const first=q.kind==='town'&&sceneAtlas?.key?.split('|')[0]!==String(q.id);
 const posPaths=paths.filter(p=>p.endsWith('/positions'));
 const otherPaths=paths.filter(p=>!p.endsWith('/positions'));
 let posDone=!posPaths.length,otherDone=!otherPaths.length,returned=false,earlyPush=false;
 const notifyReload=()=>{if(lastId===q.id)self.postMessage({kind:'reload',id:q.id})};
 const posRt=posPaths.length?Promise.allSettled(posPaths.map(p=>readLive(p).then(()=>{
  if(first&&returned&&!posDone&&!earlyPush&&raw[p]?.size){earlyPush=true;notifyReload()}
 }))).then(()=>{posDone=true}):Promise.resolve();
 const otherRt=otherPaths.length?Promise.allSettled(otherPaths.map(readLive)).then(()=>{otherDone=true}):Promise.resolve();
 const rt=Promise.allSettled([posRt,otherRt]);
 const [schedule]=await Promise.all([results,work,limit(first?posRt:rt,first?(posPaths.length?450:0):kindWait(q))]);
 returned=true;
 if(first&&!posDone)posRt.then(notifyReload);
 if(first&&!otherDone)otherRt.then(notifyReload);
 const now=Date.now()/1000,clock=clockAt(day,local(now)),rows=[],status=[],loc={},alerts=[];
 for(const op of ops)loc[op]=boardOnly?raw[op+'/siri']:raw[(commuter(op)?'cercanias':op)+'/positions'];
 loc.siri=raw['alavabus/siri'];
 const catalog=[],missing=[];
 const shifts=q.kind==='board'||q.kind==='town'?[-1,0]:[-1,0,...(!q.arrive?[1]:[])];
 for(const [i,answer] of schedule.entries()){
  const op=ops[i],name=op==='vg'?'TUVISA y tranvía':opName[op];
  if(answer.status!=='fulfilled'){status.push({op,name,missing:true});continue}
  const data=answer.value;
  let ps=null;
  if(q.kind==='town'&&data.patterns&&op!=='vg'){
   ps=patterns(data);
   const keys=new Set(ps.map(p=>p.k));
   for(const p of ps)if(!q.activeKeys||q.activeKeys.has(p.k))catalog.push({...p,name:data.routeNames?.[p.k]});
   if(op==='bilbobus'||op==='dbus')for(const [k,name] of Object.entries(data.routeNames||{}))if(!keys.has(k))missing.push({k,name,op})
  }
  if(q.entry&&!supports(data,op,day)){
   status.push({op,name,missing:true,expired:true});continue
  }
  const changes=commuter(op)?railData(raw['cercanias/live']):op==='rail'?railData(raw['rail/live']):
   ['bizkaibus','metro_bilbao'].includes(op)?mergeBusData(busData(raw[op+'/trip_updates']),busData(raw[op+'/ctb/trip_updates'])):busData(raw[op+'/trip_updates']);
  const feed=current?{changes,alerts:raw[op+'/alerts']}:null;
  if(current&&q.kind==='town'&&raw[op+'/alerts'])alerts.push(...extractAlerts(op,raw[op+'/alerts'],ps||patterns(data),now));
  let updates=0,n=0,matchedFixes=0,mirror=false;
  for(const shift of shifts){
   const trips=op==='vg'?vitoriaRuns(data,day,shift,current?raw:{},now):regional(op)?
    regionalRuns(data,atlas,day,shift,feed,current?loc:{},now):areaRuns(data,day,shift,feed,current?loc:{},now,q.activeKeys,byOp?.get(op));
   for(const r of trips){
    if(shift===0){n++;if(op==='vg'&&q.kind==='town')catalog.push(r)}
    if(r.fix)matchedFixes++;
    if(r.deltas?.some(d=>d!=null))updates++;
    if(r.scheduleMirror)mirror=true;
    if(q.kind==='town'&&(r.at.at(-1)<clock-60||r.at[0]>clock+10800))continue;
    if(withStreet&&shift===1&&r.at[0]>q.time+90000)continue;
    rows.push(r)
   }
  }
  const staleIds=current&&!boardOnly&&(loc[op]?.size||0)>0&&matchedFixes===0&&!staleRefreshed.has(op+'|'+today);
  status.push({op,name,updated:data.day||data.start,updates,n,mirror,staleIds,sources:current?loc[op]?.sources:null})
 }
 if(paths.includes(boardPath))platforms(rows,day,departures,raw[boardPath],now);
 return {rows,clock,status,catalog,missing,alerts}
}
function displayFleet(id,includeStops,q){
 const observed=Date.now()/1000,t=clockAt(sceneDay,local(observed)),vehicles=[],stops=new Map();
 for(const r of scene){
  const p=publishedPosition(r,t,observed);
  if(!sceneAtlas.byPath.has(r.path))continue;
  if(p)vehicles.push({...p,variant:sceneAtlas.byPattern.get(r.points),remote:!commuter(r.op)&&town(p.x,p.z)!==sceneTown,pi:sceneAtlas.byPath.get(r.path)});
  if(includeStops)for(let i=0;i<r.stops.length;i++){
   const s=r.stops[i];
   if(r.skip?.has(i)||r.points[i][3]||r.at[2*i+1]<t||!r.stops[i+1])continue;
   if(!stops.has(s.key))stops.set(s.key,{...s,times:[]});
   stops.get(s.key).times.push([r.k,r.at[2*i+1],r.dest,r.deltas?.[2*i+1]??null,r.uid,sceneAtlas.byPattern.get(r.points),!!r.scheduleMirror])
  }
 }
 if(includeStops){
  for(const s of Object.values(sceneAtlas.net.stops)){
   if(!s.lines.length)continue;
   const times=(stops.get(s.key)?.times||[]).sort((a,b)=>a[1]-b[1]);
   const keep=new Set();
   stops.set(s.key,{...s,times:times.filter((r,i)=>{
    const flag=i<8||!keep.has(r[0])||s.key.startsWith('renfe_');keep.add(r[0]);return flag
   })})
  }
 }
 return {id,kind:'fleet',vehicles,stops:includeStops?[...stops.values()]:undefined,alerts:includeStops?sceneAlerts:undefined}
}
export function localBoard(data,day,changes,now){
 const board={salidas:[],llegadas:[],day,stations:[]};
 const ids=data.op==='renfe_bi'?['13200','05451']:['11511'];
 for(const id of ids){
  const s=patterns(data).flatMap(p=>p.stops).find(s=>s.id===id);
  if(s)board.stations.push(s)
 }
 for(const shift of [-1,0])for(const r of areaRuns(data,day,shift,{changes},null,now)){
  const i=r.stops.findIndex(s=>ids.includes(s.id));
  if(i<0||r.skip?.has(i))continue;
  for(const dep of [true,false]){
   if(dep?(i===r.stops.length-1||r.points[i][3]):(!i||r.points[i][4]))continue;
   const at=2*i+Number(dep),time=r.times[at];
   if(time<0||time>=86400)continue;
   const s=r.stops[i];
   board[dep?'salidas':'llegadas'].push({id:r.id,code:r.k,name:dep?r.dest:r.stops[0].name,station:s.name,stationId:s.id,time,delay:r.deltas?.[at]??null,stamp:r.stamp})
  }
 }
 return board
}
let board;
export async function handle(q){
 const {kind,id}=q;
 if(kind==='localBoard'){
  try{
   const [data]=await Promise.all([program('renfe_'+q.city,q.day),readLive('cercanias/live')]);
   self.postMessage(localBoard(data,q.day,railData(raw['cercanias/live']),Date.now()/1000))
  }catch{self.postMessage(null)}
  return
 }
 if(kind==='fleet'){
  if(id===lastId&&scene.length)self.postMessage(displayFleet(id,false,q));
  return
 }
 if(kind==='vehicle'){
  const r=scene.find(t=>t.uid===q.uid);
  if(r)self.postMessage({kind,id,line:ride(r,0,r.stops.length-1)});
  return
 }
 if(kind==='page'){
  if(board?.id===id)self.postMessage({id,kind,seq:q.seq,...boardingPage(board.index,q.filters)});
  return
 }
 lastId=id;
 if(kind==='board'){
  const {rows,status}=await load({...q,a:{},b:{}},false);
  if(lastId!==id)return;
  const index=boardingIndex(rows,q.keys);
  board={id,index};
  self.postMessage({id,kind,status,lines:index.lines,served:index.served});
  return
 }
 if(kind==='town'){
  const view=await demand(q);
  if(lastId!==id)return;
  const {rows,status,catalog,missing,alerts}=await load({...q,...view,a:{c:q.c},b:{c:q.c}},false);
  if(lastId!==id)return;
  const key=[id,q.day,...(view.activeKeys||[]),...status.map(s=>s.op+'-'+s.updated)].join('|');
  const changed=sceneAtlas?.key!==key||q.c==='vg';
  if(changed){
   sceneAtlas={...networkAtlas(q.c,catalog,view.entry?.missing||missing),key};
   if(view.entry){
    const net=sceneAtlas.net;
    net.lines={...view.entry.directory,...net.lines};
    net.lookup=view.entry.lookup
   }
  }
  renew({...q,...view},status);
  scene=rows;sceneAlerts=alerts;sceneTown=q.c;sceneDay=q.day;
  self.postMessage({...displayFleet(id,true,q),status,net:changed?sceneAtlas.net:undefined});return
 }
 const {rows,clock,status}=await load(q,kind==='plan');
 if(lastId!==id)return;
 const time=q.now?Math.ceil(clock):q.time;
 const floor=local().day===q.day?Math.max(0,Math.ceil(clock)):0;
 if(kind==='plan'&&(q.day<local().day||time<floor-60))throw Error('Esta hora ya ha pasado. Prueba con Salir ahora.');
 const engine=kind==='plan'?journeyEngine(rows,Object.fromEntries(graphs),q.flat):null;
 const options=engine?engine.plan({...q,time:Math.max(time,floor),floor}):q.options;
 const lines=engine?.lines||new Map(rows.map(r=>[r.uid,r]));
 const tracking=options.map(o=>evaluateLink(o,lines,clock));
 self.postMessage({id,kind,options:engine?options:undefined,tracking,status,time,clock})
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=({data})=>{
 handle(data).catch(e=>{if(lastId===data.id)self.postMessage({kind:'error',id:data.id,message:e.message})})
};
