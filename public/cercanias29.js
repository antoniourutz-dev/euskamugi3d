import {Unzip,UnzipInflate} from './lib/fflate.js';
import {project,nearest,dateStep} from './network.js';
import {makePath,cutPath} from './territory.js';

export const commuter=op=>op==='renfe_bi'||op==='renfe_ss';
const labels={
 bi:{C1:'Bilbao Abando – Santurtzi',C2:'Bilbao Abando – Muskiz',C3:'Bilbao Abando – Orduña',C4:'Bilbao La Concordia – La Calzada',C5:'Bilbao La Concordia / Aranguren – Karrantza'},
 ss:{C1:'Irun – Donostia – Brinkola'}
};
// Only decode catchment 60/61. The whole national stop_times table is hundreds of MB.
function tables(bytes,read){
 const decoder=new TextDecoder();
 let total=0;
 const zip=new Unzip(file=>{
  const table=file.name.split('/').pop().replace(/\.txt$/,'');
  if(!Object.hasOwn(read,table))return;
  let tail=new Uint8Array();
  file.ondata=(err,block,final)=>{
   if(err)throw err;
   total+=block.length;
   if(total>640*1024*1024)throw Error('GTFS demasiado grande');
   let buf=block;
   if(tail.length){buf=new Uint8Array(tail.length+block.length);buf.set(tail);buf.set(block,tail.length)}
   let i=0;
   while(i<buf.length){
    let j=buf.indexOf(10,i);
    if(j<0){if(!final)break;j=buf.length}
    if(buf[i]===54&&(buf[i+1]===48||buf[i+1]===49)||table==='stops'&&buf[i]>=48&&buf[i]<=57){
     const parts=decoder.decode(buf.subarray(i,j)).trimEnd().split(',').map(s=>s.trim());
     read[table](parts)
    }
    i=j+1
   }
   if(buf.length-i>16384)throw Error('Fila GTFS inválida');
   tail=buf.slice(i)
  };
  file.start()
 });
 zip.register(UnzipInflate);
 for(let i=0;i<bytes.length;i+=32768)zip.push(bytes.subarray(i,i+32768),i+32768>=bytes.length)
}
const seconds=s=>s.split(':').reduce((a,v)=>a*60+Number(v),0);
export function compileCercanias(bytes,day,n=15){
 const dates=Array.from({length:n+1},(_,i)=>dateStep(day,i-1));
 const week=dates.map(d=>(new Date(Date.UTC(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6))).getUTCDay()+6)%7+1);
 const masks=new Map(),trips=new Map(),points=new Map(),stations=new Map(),shapes=new Map();
 tables(bytes,{
  calendar(r){masks.set(r[0],dates.map((d,i)=>+(r[8]<=d&&d<=r[9]&&r[week[i]]==='1')).join(''))},
  stops([id,name,lat,lon]){if(Number.isFinite(+lon+ +lat))stations.set(id,[...project(+lon,+lat).map(Math.round),name])},
  trips([route,sid,id]){const k=route.match(/C[1-5]$/)?.[0];if(k)trips.set(id,{k,sid,route,c:route.startsWith('60')?'bi':'ss'})},
  stop_times([id,a,b,stop,seq]){
   if(!points.has(id))points.set(id,[]);
   points.get(id).push([stop,seconds(a),seconds(b),+seq])
  },
  shapes([id,lat,lon,seq]){
   if(id.endsWith('_INV'))return;
   if(!shapes.has(id))shapes.set(id,[]);
   shapes.get(id).push([...project(+lon,+lat).map(Math.round),+seq])
  }
 });
 const rail={};
 for(const [key,shape] of shapes)rail[key]=makePath(shape.sort((a,b)=>a[2]-b[2]));
 const place=(path,id)=>nearest(path,...stations.get(id).slice(0,2)).d;
 // Direct trains share C4 from Aranguren to Concordia. The C5 shape covers the branch only.
 if(rail['60_C5']&&rail['60_C4']){
  const toward=(path,id)=>place(path,id)<path.at(-1)[2]/2?makePath([...path].reverse()):path;
  const branch=toward(rail['60_C5'],'05473'),common=toward(rail['60_C4'],'05451');
  rail['60_C5']=makePath([...branch,...cutPath(common,place(common,'05473'),common.at(-1)[2])])
 }
 const result={};
 for(const c of ['bi','ss']){
  const op='renfe_'+c,paths=[],patterns=[],stops={},runs=[],times=[],routeNames=labels[c];
  const tripsByStops=new Map(),byTime=new Map(),bySegment=new Map();
  for(const [id,t] of trips){
   const {k,sid,route}=t,mask=masks.get(sid);
   if(t.c!==c||!routeNames[k]||!mask?.includes('1'))continue;
   let st=points.get(id)?.sort((a,b)=>a[3]-b[3]);
   if(!st?.length)continue;
   const dest=stations.get(st.at(-1)[0])?.[2];
   if(k==='C4')st=st.filter(([s])=>s==='13206'||(+s>=5451&&+s<=5485));
   if(st.length<2||st.some(([s,a,b],i)=>!stations.has(s)||!Number.isFinite(a+b)||b<a||i&&a<st[i-1][2]))continue;
   const start=st[0][1],offsets=st.flatMap(([,a,b])=>[a-start,b-start]),tk=offsets.join();
   if(!byTime.has(tk))byTime.set(tk,times.push(offsets)-1);
   const pts=st.map(([s,,,seq])=>[s,seq,0,0]),pk=[route,dest,...pts].join('|');
   if(!tripsByStops.has(pk)){
    const first=pts[0][0],last=pts.at(-1)[0],key=k+'-'+first+'-'+last;
    for(const [s] of pts)stops[s]=stations.get(s);
    if(!bySegment.has(key)){
     let path=rail[route.slice(0,2)+'_'+k];
     if(!path?.length)throw Error('Falta el trazado '+key);
     if(place(path,first)>place(path,last))path=makePath([...path].reverse());
     const xy=cutPath(path,place(path,first),place(path,last)).map(p=>p.map(Math.round));
     bySegment.set(key,{pi:paths.push(xy)-1,path:makePath(xy)})
    }
    const {pi,path}=bySegment.get(key),at=pts.map(([s])=>Math.round(place(path,s)*10)/10);
    if(at.some((a,i)=>i&&a<=at[i-1]))throw Error('Secuencia inválida '+key+' '+at);
    tripsByStops.set(pk,patterns.push({k,r:route,d:dest,pts,pi,at})-1)
   }
   runs.push([id,mask,tripsByStops.get(pk),start,byTime.get(tk)])
  }
  if(Object.keys(routeNames).some(k=>!patterns.some(p=>p.k===k)))throw Error('Red incompleta '+c);
  result[op]={op,day,dates,routeNames,stops,patterns,runs,times,paths}
 }
 return result
}
