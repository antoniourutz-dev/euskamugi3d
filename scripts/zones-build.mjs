import fs from 'node:fs';
import {compileArea,timetableOps} from '../public/territory.js';
import {local} from '../public/realtime.js';

const root='public/data/',load=name=>JSON.parse(fs.readFileSync(root+name+'.json'));
const list=['pesa','ekialdebus',...Object.keys(timetableOps)];
const file=op=>root+'zone-'+op+'.json';

export function scheduleIndex(stations,areas){
 // Use the stop identifiers from the exact timetable that will serve the board.
 const index=stations.filter(([op])=>!areas.has(op));
 for(const [op,area] of areas)for(const [id,[x,z,name]] of Object.entries(area.stops)){
  index.push([op,id,x,z,name])
 }
 return index
}

async function download(op,day){
 const url='https://opendata.euskadi.eus/transport/moveuskadi/lurraldebus/'+op+'/gtfs_'+op+'.zip';
 const r=await fetch(url,{signal:AbortSignal.timeout(10500)});
 if(!r.ok||Number(r.headers.get('content-length'))>12582912)throw Error('HTTP '+r.status);
 const bytes=new Uint8Array(await r.arrayBuffer());
 if(bytes.length>12582912||bytes[0]!==80||bytes[1]!==75)throw Error('GTFS inválido');
 const area=compileArea(bytes,op,day,15,true);
 if(!area.runs.some(run=>run[1].slice(1,8).includes('1')))throw Error('Sin servicios vigentes');
 return area
}

// Precompute once during deployment. A network failure must not block other operators.
export async function buildZones(online=false){
 const day=local().day,queue=list.slice(),areas=new Map(),full=[];
 for(const op of ['pesa','ekialdebus','bizkaibus','arrasate','euskotren']){
  areas.set(op,load('area-'+op))
 }
 if(online)await Promise.all(Array.from({length:3},async()=>{
  while(queue.length){
   const op=queue.shift();
   try{
    const area=await download(op,day);
    if(areas.has(op)&&Object.keys(area.stops).length<Object.keys(areas.get(op).stops).length*.65)throw Error('Cobertura parcial');
    fs.writeFileSync(file(op),JSON.stringify(area));
    areas.set(op,area);full.push(op);
    console.log('Horarios',op,Object.keys(area.stops).length,'paradas',area.runs.length,'viajes')
   }catch(e){console.warn('Horarios sin ampliar',op,e.message)}
  }
 }));
 const stations=scheduleIndex(load('stations26'),areas);
 fs.writeFileSync(file('index'),JSON.stringify({stations,full}));
 console.log('Índice por zona',stations.length,'paradas. Redes ampliadas',full.length)
}
