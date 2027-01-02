import fs from 'node:fs';
import {compile,covered} from '../public/network.js';
import {areaOps,compileArea,town} from '../public/territory.js';
import {compileCercanias} from '../public/cercanias29.js';
import {compileRegion,pack} from '../public/regional.js';
import {local} from '../public/realtime.js';
import {buildZones} from './zones-build.mjs';

const BASE='https://opendata.euskadi.eus/transport/moveuskadi/';
const RENFE_LD='https://ssl.renfe.com/gtransit/Fichero_AV_LD/google_transit.zip';
const RENFE_CER='https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip';
const DATA='public/data/';

const args=process.argv.slice(2);
const dryRun=args.includes('--dry-run')||args.includes('--check');
const strict=args.includes('--strict');
const dayArg=args.find(a=>a.startsWith('--day='))?.slice(6);
const onlyArg=args.find(a=>a.startsWith('--only='))?.slice(7);
const only=onlyArg?new Set(onlyArg.split(',').filter(Boolean)):null;
const day=dayArg&&/^\d{8}$/.test(dayArg)?dayArg:local().day;

function gtfsUrl(op){
  if(op==='metro_bilbao')return 'https://cms.metrobilbao.eus/get/open_data/horarios/es';
  const folder=({
    pesa:'lurraldebus/pesa',
    ekialdebus:'lurraldebus/ekialdebus',
    errenteriako_urbanoa:'errenteria',
    xorrola_oiartzun:'oiartzun'
  })[op]||op;
  return `${BASE}${folder}/gtfs_${op}.zip`;
}

const readJson=name=>{
  const file=DATA+name+'.json';
  return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
};
const writeJson=(name,data)=>fs.writeFileSync(DATA+name+'.json',JSON.stringify(data));
const stopCount=data=>Object.keys(data?.stops||{}).length;
const hasWeekService=(rows,maskIndex=1)=>rows.some(r=>String(r[maskIndex]||'').slice(1,8).includes('1'));

const zipCache=new Map();
async function downloadZip(key,url,maxBytes=16*1024*1024,timeoutMs=28000){
  if(zipCache.has(key))return zipCache.get(key);
  let lastError;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const r=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(timeoutMs)});
      if(!r.ok)throw Error(`HTTP ${r.status}`);
      const cl=Number(r.headers.get('content-length'));
      if(cl>maxBytes)throw Error(`Demasiado grande (${cl} B)`);
      const bytes=new Uint8Array(await r.arrayBuffer());
      if(bytes.length>maxBytes||bytes.length<64||bytes[0]!==0x50||bytes[1]!==0x4b)throw Error('ZIP inválido');
      zipCache.set(key,bytes);
      return bytes;
    }catch(e){
      lastError=e;
      if(attempt===0)await new Promise(resolve=>setTimeout(resolve,1200));
    }
  }
  throw lastError;
}

function guardCoverage(name,next,prev,checkActive){
  const nextStops=stopCount(next),prevStops=stopCount(prev);
  if(!nextStops)throw Error(`${name}: sin paradas`);
  if(prevStops&&nextStops<prevStops*0.7)throw Error(`${name}: cobertura baja (${nextStops}/${prevStops} paradas)`);
  if(checkActive&&!checkActive(next))throw Error(`${name}: sin servicios activos en los próximos 7 días`);
}

function rebuildStations26(refreshedOps){
  const prev=readJson('stations26')||[];
  const byOp=new Map();
  for(const row of prev){
    if(!byOp.has(row[0]))byOp.set(row[0],[]);
    byOp.get(row[0]).push(row);
  }
  for(const op of refreshedOps){
    if(op==='vg'){
      const net=readJson('network');
      if(!net)continue;
      byOp.set('vg',Object.values(net.stops)
        .filter(s=>town(s.x,s.z)==='vg')
        .map(s=>['vg',s.id,Math.round(s.x),Math.round(s.z),s.name]));
    }else if(op==='alavabus'||op==='la_union'||op==='rail'){
      const reg=readJson('regional-'+op);
      if(!reg)continue;
      byOp.set(op,Object.values(reg.stops).map(s=>[op,s.id,Math.round(s.x),Math.round(s.z),s.name]));
    }else{
      const area=readJson('area-'+op);
      if(!area)continue;
      byOp.set(op,Object.entries(area.stops).map(([id,[x,z,name]])=>[op,id,x,z,name]));
    }
  }
  const merged=[...byOp.values()].flat();
  if(prev.length&&merged.length<prev.length*0.8)throw Error(`stations26: cobertura baja (${merged.length}/${prev.length})`);
  writeJson('stations26',merged);
  return merged.length;
}

const singleAreaOps=[...areaOps.filter(op=>op!=='renfe_bi'&&op!=='renfe_ss'),'arrasate'];
const regionalBusOps=['alavabus','la_union','pesa'];
const railHubs=[['regional-rail','11208'],['rail-bi','13200'],['rail-ss','11511']];

function inspectLocal(){
  const checks=[
    ['network',d=>covered(d,day),d=>d.day],
    ...['renfe_bi','renfe_ss',...singleAreaOps].map(op=>['area-'+op,d=>d.dates?.includes(day)&&hasWeekService(d.runs),d=>d.day]),
    ...regionalBusOps.map(op=>['regional-'+op,d=>d.dates?.includes(day)&&hasWeekService(d.trips),d=>d.start]),
    ...railHubs.map(([name])=>[name,d=>d.dates?.includes(day)&&hasWeekService(d.trips),d=>d.start])
  ];
  let stale=0,missing=0;
  for(const [name,valid,stamp] of checks){
    const data=readJson(name);
    if(!data){missing++;console.warn('[FALTA]',name);continue}
    const ok=Boolean(valid(data));
    if(!ok)stale++;
    console.log(ok?'[VIGENTE]':'[CADUCADO]',name,'fecha:',stamp(data),'paradas:',stopCount(data));
  }
  console.log(`Dry-run (${day}): ${checks.length} snapshots inspeccionados, ${stale} caducados, ${missing} ausentes.`);
  if(missing)process.exitCode=1;
}

async function run(){
  if(dryRun){inspectLocal();return}
  const updated=[],failed=[],refreshedStationOps=new Set();
  const want=key=>!only||only.has(key);

  const tasks=[];
  if(want('network')){
    tasks.push(['network',async()=>{
      const [ek,tv]=await Promise.all([
        downloadZip('euskotren',gtfsUrl('euskotren')),
        downloadZip('tuvisa',gtfsUrl('tuvisa'))
      ]);
      const net=compile([ek,tv]);
      net.day=day;
      const prev=readJson('network');
      if(!covered(net,day))throw Error(`network: calendario no cubre ${day}`);
      guardCoverage('network',net,prev);
      writeJson('network',net);
      refreshedStationOps.add('vg');
      return `${stopCount(net)} paradas, ${net.trips.length} viajes`;
    }]);
  }
  if(want('renfe_bi')||want('renfe_ss')||want('cercanias')){
    tasks.push(['cercanias',async()=>{
      const bytes=await downloadZip('cercanias',RENFE_CER,32*1024*1024,45000);
      const compiled=compileCercanias(bytes,day,15);
      const summary=[];
      for(const op of ['renfe_bi','renfe_ss']){
        if(!want(op)&&!want('cercanias'))continue;
        const prev=readJson('area-'+op);
        guardCoverage('area-'+op,compiled[op],prev,d=>hasWeekService(d.runs));
        writeJson('area-'+op,compiled[op]);
        refreshedStationOps.add(op);
        summary.push(`${op}:${compiled[op].runs.length}`);
      }
      return summary.join(', ');
    }]);
  }
  for(const op of singleAreaOps){
    if(!want(op))continue;
    tasks.push(['area-'+op,async()=>{
      const max=op==='bizkaibus'?32*1024*1024:16*1024*1024;
      const bytes=await downloadZip(op,gtfsUrl(op),max,op==='bizkaibus'?40000:28000);
      const area=compileArea(bytes,op,day,15,false);
      const prev=readJson('area-'+op);
      guardCoverage('area-'+op,area,prev,d=>hasWeekService(d.runs));
      writeJson('area-'+op,area);
      refreshedStationOps.add(op);
      return `${stopCount(area)} paradas, ${area.runs.length} viajes`;
    }]);
  }
  for(const op of regionalBusOps){
    if(!want('regional-'+op)&&!want(op))continue;
    tasks.push(['regional-'+op,async()=>{
      const bytes=await downloadZip(op,gtfsUrl(op));
      const packed=pack(compileRegion(bytes,op,day,15));
      const prev=readJson('regional-'+op);
      guardCoverage('regional-'+op,packed,prev,d=>hasWeekService(d.trips));
      writeJson('regional-'+op,packed);
      if(op!=='pesa')refreshedStationOps.add(op);
      return `${stopCount(packed)} paradas, ${packed.trips.length} viajes`;
    }]);
  }
  if(want('rail')||want('regional-rail')||want('rail-bi')||want('rail-ss')){
    tasks.push(['rail',async()=>{
      const bytes=await downloadZip('rail',RENFE_LD,12*1024*1024,30000);
      const summary=[];
      for(const [name,station] of railHubs){
        if(!want('rail')&&!want(name))continue;
        const packed=pack(compileRegion(bytes,'rail',day,15,station));
        const prev=readJson(name);
        guardCoverage(name,packed,prev,d=>hasWeekService(d.trips));
        writeJson(name,packed);
        if(name==='regional-rail')refreshedStationOps.add('rail');
        summary.push(`${name}:${packed.trips.length}`);
      }
      return summary.join(', ');
    }]);
  }

  const queue=tasks.slice();
  await Promise.all(Array.from({length:3},async()=>{
    while(queue.length){
      const [name,fn]=queue.shift();
      try{
        const info=await fn();
        updated.push(name);
        console.log('[OK]',name,'->',info);
      }catch(e){
        failed.push([name,e.message]);
        console.warn('[CONSERVADO]',name,'->',e.message);
      }
    }
  }));

  if(refreshedStationOps.size){
    const total=rebuildStations26(refreshedStationOps);
    console.log('[OK] stations26 ->',total,'paradas');
  }
  if(updated.length){
    await import('./entry.mjs');
    console.log('[OK] entry-bi / entry-ss regenerados');
    await buildZones(true);
  }
  console.log(`Resumen (${day}): ${updated.length} actualizados, ${failed.length} conservados.`);
  if(!updated.length&&tasks.length||strict&&failed.length)process.exitCode=1;
}

await run();
