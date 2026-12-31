import {transport,shortStop} from './territory.js';
import {locality} from './metropolitan.js';

const rails={C1:'#ff5264',C2:'#62cd68',C3:'#529dff',C4:'#f0954e',C5:'#ca7aff',L1:'#ffac48',L2:'#ff6684','L1/L2':'#ffd489',L3:'#ae93ff',TR:'#61e5b3',T1:'#54cdff',T0:'#ffa75c',E1:'#8eabff',E3:'#eab6fa',E4:'#a2d580',FA:'#d2ceff'};
const hues=['#78ccff','#ffb977','#a9da7a','#f487b4','#a5affe','#8ce4cf','#ff9585','#60c8ec','#ccadff','#efce67'];
export const livery={renfe_bi:'#d32646',renfe_ss:'#d32646',bilbobus:'#df303b',metro_bilbao:'#ee5236',dbus:'#31a790',euskotren:'#008bd2',bizkaibus:'#95c43c',kbus:'#ed4853',ekialdebus:'#c6de3a'};
export const lineColor=(op,k)=>{
 if(rails[k])return rails[k];
 let i=0;
 for(const a of op+k)i=(31*i+a.charCodeAt(0))%997;
 return hues[i%hues.length]
};
function displayLine(op,k,raw){
 if(!raw||raw===k)return '';
 if(op==='pesa'){
  const pieces=raw.split('>');
  if(pieces[0].toLowerCase().startsWith(k.toLowerCase()+'-'))pieces[0]=pieces[0].slice(k.length+1);
  return pieces.map(s=>s.trim().replace(/(^|[- /])\p{L}/gu,x=>x.toLocaleUpperCase('es'))).join(' – ')
 }
 return shortStop({name:raw})
}
// Keep the entire published service pattern, even when its next trip is tomorrow.
export function networkAtlas(c,rows,missing=[]){
 const byPath=new Map(),byPattern=new Map(),lines={},paths=[],stops={},patterns=[],seen=new Map();
 const destinations=new Map(),stopSets=new Map();
 for(const r of rows){
  if(!r.stops.some(s=>s.c===c))continue;
  const {k,op,path}=r,mode=transport(op,k);
  let pi=byPath.get(path);
  if(pi==null){pi=paths.push(path)-1;byPath.set(path,pi)}
  const code=k+'|'+pi+'|'+r.stops[0].key+'|'+r.stops.at(-1).key+'|'+r.stops.length+(op.startsWith('renfe_')?'|'+r.stops.map(s=>s.id).join(','):'');
  if(seen.has(code)){byPattern.set(r.points,seen.get(code));continue}
  seen.set(code,patterns.length);byPattern.set(r.points,patterns.length);
  if(!lines[k]){
   const name=displayLine(op,k,r.name);
   lines[k]={k,operator:op,mode,op:+(mode==='bus'),color:lineColor(op,k),name,paths:[],variants:[]};
   destinations.set(k,new Set());stopSets.set(k,new Set())
  }
  const line=lines[k];
  if(!line.paths.includes(pi))line.paths.push(pi);
  const pts=[];
  for(const [i,s] of r.stops.entries()){
   const id=s.key;
   const station=stops[id]??={...s,id,lines:[],area:locality(s.c,s.x,s.z)};
   if(!station.lines.includes(k))station.lines.push(k);
   stopSets.get(k).add(op==='euskotren'?s.name:id);
   pts.push([id,r.points[i][1]])
  }
  const pattern={pi,k,points:pts,source:r.source};
  const idx=patterns.push(pattern)-1;
  destinations.get(k).add(r.stops.at(-1).name);
  line.variants.push(idx)
 }
 for(const l of Object.values(lines)){
  const length=i=>{const p=patterns[i];return p.points.at(-1)[1]-p.points[0][1]};
  l.variants.sort((a,b)=>length(b)-length(a)||patterns[b].points.length-patterns[a].points.length);
  l.paths.sort((a,b)=>paths[b].at(-1)[2]-paths[a].at(-1)[2]);
  const p=patterns[l.variants[0]],s=stops[p.points[0][0]].name,t=stops[p.points.at(-1)[0]].name;
  if(!l.name||l.operator==='metro_bilbao')l.name=l.k==='L1/L2'?'Tramo común · San Ignazio':s+' – '+t;
  l.count=stopSets.get(l.k).size;
  l.destinations=[...destinations.get(l.k)]
 }
 return {net:{lines,stops,paths,patterns,missing},byPath,byPattern}
}
export const coreLine=k=>['C1','C2','C3','C4','C5','L1','L2','L3','L1/L2','TR','T0','T1','TG1','TG2','BEI A','BEI B'].includes(k);
export function regionNet(net,origin){
 const {x,z}=origin,stops={};
 for(const [k,s] of Object.entries(net.stops))stops[k]={...s,x:s.x-x,z:s.z-z};
 const paths=net.paths.map(path=>path.map(([a,b,d])=>[a-x,b-z,d]));
 return {...net,paths,stops}
}

