// Generate a small, self-contained first timetable without changing the planner's full feeds.
import fs from 'node:fs';
import {centres} from '../public/territory.js';
import {mainKeys} from '../public/transit-groups.js';
import {networkAtlas} from '../public/network27.js';
import {patterns} from '../public/services26.js';

function compact(data,keys){
 const paths=[],times=[],stops={},patterns=[],runs=[],routeNames={};
 const patternIds=new Map(),pathIds=new Map(),timeIds=new Map();
 function copy(ids,target,source,i){
  if(i==null||i<0)return i;
  if(!ids.has(i))ids.set(i,target.push(source[i])-1);
  return ids.get(i)
 }
 data.patterns.forEach((p,i)=>{
  if(!keys.has(p.k))return;
  for(const [id] of p.pts)stops[id]=data.stops[id];
  routeNames[p.k]=data.routeNames?.[p.k];
  patternIds.set(i,patterns.push({...p,pi:copy(pathIds,paths,data.paths,p.pi)})-1)
 });
 if(!patterns.length)return;
 for(const [id,mask,i,t,j] of data.runs)if(patternIds.has(i)){
  runs.push([id,mask,patternIds.get(i),t,copy(timeIds,times,data.times,j)])
 }
 return {op:data.op,day:data.day,dates:data.dates,patterns,stops,paths,times,runs,routeNames}
}

export function buildEntry(c){
 const rows=[],missing=[],areas={},keys=new Set(mainKeys(c));
 for(const op of [...centres[c].local,'pesa']){
  const data=JSON.parse(fs.readFileSync('public/data/area-'+op+'.json'));
  const all=patterns(data);
  for(const p of all)rows.push({...p,name:data.routeNames?.[p.k]});
  if(op==='bilbobus'||op==='dbus'){
   const known=new Set(all.map(p=>p.k));
   for(const [k,name] of Object.entries(data.routeNames||{}))if(!known.has(k))missing.push({op,k,name})
  }
  const quick=compact(data,keys);
  if(quick)areas[op]=quick
 }
 const {net}=networkAtlas(c,rows);
 const directory={};
 for(const [k,l] of Object.entries(net.lines))directory[k]={...l,paths:[],variants:[]};
 for(const k of keys)if(!directory[k])throw Error('Missing primary line '+c+'/'+k);
 const lookup=Object.values(net.stops).filter(p=>p.c===c).map(p=>[p.x,p.z,p.name,p.area,p.lines]);
 return {areas,directory,lookup,missing}
}
for(const c of ['bi','ss'])fs.writeFileSync('public/data/entry-'+c+'.json',JSON.stringify(buildEntry(c)));
