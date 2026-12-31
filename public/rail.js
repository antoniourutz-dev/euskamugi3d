import {compileRegion,regionRows} from './regional.js';
import {fetchSchedule,savedSchedule} from './region-worker.js';
export function stationSchedule(data,day){
 const result={};
 for(const dir of ['salidas','llegadas']){
  const rows=new Map();
  for(const trip of regionRows(data,day,dir==='salidas')){
   const key=trip.time+'|'+trip.code,name=trip.away.name;
   if(rows.has(key)){
    const row=rows.get(key);
    if(!row.name.split(' / ').includes(name))row.name+=' / '+name;
    (row.variants??=[]).push(trip)
   }else rows.set(key,{...trip,name,info:trip.code})
  }
  result[dir]=[...rows.values()].sort((a,b)=>a.time-b.time)
 }
 return result
}
export function timetable(bytes,day){return stationSchedule(compileRegion(bytes,'rail',day,1),day)}
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 self.onmessage=async({data:day})=>{
  try{
   const data=await fetchSchedule('rail',day).catch(()=>savedSchedule('rail',day));
   self.postMessage(stationSchedule(data,day));
  }catch{self.postMessage(null)}
 }
}
