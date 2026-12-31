// Terminal boards use the same local calendars as the network and planner.
import {compileRegion,unpack} from './regional.js';
import {compileArea} from './territory.js';
import {stationSchedule} from './rail.js';
export function airportBoard(data,city,day){
 const maskIndex=data.dates.indexOf(day),salidas=[],llegadas=[];
 if(maskIndex<1)throw Error('Fuera de calendario');
 for(const [id,mask,idx,base,t] of data.runs){
  const p=data.patterns[idx];
  if(p.k!==(city==='bi'?'A3247':'BI01'))continue;
  const fromAirport=(city==='bi'?['1003','3372']:['1601']).includes(p.pts[0][0]);
  const name=city==='bi'?(fromAirport?'Bilbao Intermodal':'Bilbao Intermodal → Loiu'):(fromAirport?'Donostia · Estación de autobuses':'Donostia · Estación de autobuses → Hondarribia');
  for(const shift of [0,-1]){
   if(mask[maskIndex+shift]!=='1')continue;
   const time=base+shift*86400+data.times[t][1];
   if(time<0||time>=86400)continue;
   (fromAirport?salidas:llegadas).push({name,time,id,code:p.k})
  }
 }
 return {salidas,llegadas}
}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)self.onmessage=async({data:{city,day,kind}})=>{
 try{
  let data,backup=false;
  const op=city==='bi'?'bizkaibus':'ekialdebus';
  if(kind==='air'){
   const cached=await fetch('/data/area-'+op+'.json').then(r=>r.json()).catch(()=>null);
   if(cached?.dates.indexOf(day)>0)data=cached;
   else{
    const r=await fetch('/api/'+op+'/gtfs',{signal:AbortSignal.timeout(24000)});
    if(!r.ok)throw Error();
    data=compileArea(new Uint8Array(await r.arrayBuffer()),op,day,1)
   }
   self.postMessage({...airportBoard(data,city,day),day});return
  }
  try{
   const r=await fetch('/api/rail',{signal:AbortSignal.timeout(14500)});
   if(!r.ok)throw Error();
   data=compileRegion(new Uint8Array(await r.arrayBuffer()),'rail',day,1,city==='bi'?'13200':'11511')
  }catch{
   const r=await fetch('/data/rail-'+city+'.json');
   data=unpack(await r.json());backup=true;
   if(data.dates.indexOf(day)<1)throw Error()
  }
  self.postMessage({...stationSchedule(data,day),day,backup})
 }catch{self.postMessage(null)}
}
