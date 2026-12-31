// Prepared in the timetable worker. Only visible journeys cross the worker boundary.
import {opName,shortStop} from './territory.js';
import {norm} from './regional.js';

export function boardingIndex(rows,keys){
 const rank=new Map(keys.map((k,i)=>[k,i]));
 const calls=[],lines=new Map(),served=new Set();
 for(const r of rows){
  const source=r.uid.startsWith('vg|')?'vg':r.op;
  for(let i=0;i<r.stops.length-1;i++){
   const k=source+'/'+r.stops[i].id;
   if(!rank.has(k)||r.skip?.has(i)||r.points[i][3])continue;
   const at=r.at[2*i+1];
   if(!(at>=0&&at<86400))continue;
   const line=r.op+'/'+r.k;
   if(!lines.has(line))lines.set(line,{line,op:r.op,label:r.k,keys:new Set()});
   lines.get(line).keys.add(k);
   served.add(k);
   calls.push({r,i,at,k,line,rank:rank.get(k)})
  }
 }
 calls.sort((a,b)=>a.at-b.at||a.rank-b.rank);
 return {calls,served:[...served],lines:[...lines.values()].sort((a,b)=>a.label.localeCompare(b.label,'es',{numeric:true}))}
}

// Compare the departure to the walk before choosing between stops of the same journey.
export function boardingPage({calls},filters){
 const {stop,op,line,from=0,limit=20}=filters;
 const alias=s=>norm(s).replace(/\bsan sebastian\b/g,'donostia').replace(/\bmondragon\b/g,'arrasate').replace(/\bbilbo\b/g,'bilbao').replace(/\bgasteiz\b/g,'vitoria');
 const words=alias(filters.towards).split(' ').filter(Boolean);
 const labels=new Map();
 function towards(s){
  if(!labels.has(s.name)){
   const n=alias(s.name);
   labels.set(s.name,words.every(w=>n.includes(w)))
  }
  return labels.get(s.name)
 }
 const chosen=new Map();
 for(const call of calls){
  const {at,r,k,i,rank}=call;
  if(at<from+(filters.access?.[rank]||0)||stop&&k!==stop||op&&op!==r.op||line&&line!==call.line)continue;
  const prev=chosen.get(r.uid);
  if(prev&&prev.rank<=rank)continue;
  // Look only downstream. A bus passing Bilbao before this stop cannot take us there.
  if(words.length&&!r.stops.some((s,j)=>j>i&&!r.skip?.has(j)&&!r.points[j][4]&&towards(s)))continue;
  chosen.set(r.uid,call)
 }
 const picked=[...chosen.values()].sort((a,b)=>a.at-b.at||a.rank-b.rank);
 const list=picked.slice(Math.max(0,limit-20),limit).map(({at,r,k,i})=>{
  const via=[];
  for(let j=i+1;j<r.stops.length;j++){
   if(!r.skip?.has(j)&&!r.points[j][4])via.push([r.stops[j].name,r.at[2*j]])
  }
  return {at,stop:k,trip:r.uid,op:r.op,brand:opName[r.op]||r.op,code:r.k,
   dest:r.dest?shortStop({name:r.dest}):r.stops.at(-1).name,
   scheduled:r.times[2*i+1],delay:r.deltas?.[2*i+1]!=null?at-r.times[2*i+1]:null,
   notice:typeof r.notice==='string'?r.notice:r.notice?'Hay cambios en el servicio':'',via}
 });
 return {list,total:picked.length}
}
