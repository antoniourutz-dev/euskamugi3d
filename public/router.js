import {alertApplies} from './realtime.js';
import {advise,crosses} from './prediction.js';
import {midnight} from './context.js';
import {along} from './network.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mode=k=>k.startsWith('TG')?'tram':k==='A'||k==='B'?'bei':'bus';
function ride(t,i,j,stops){
 const a=t.points[i][1],b=t.points[j][1],start=along(t.path,a),end=along(t.path,b);
 const points=[[start.x,start.z],...t.path.filter(p=>p[2]>a&&p[2]<b).map(([x,z])=>[x,z]),[end.x,end.z]];
 const from=stops[t.points[i][0]],to=stops[t.points[j][0]];
 const depart=t.at[i*2+1],arrive=t.at[j*2],via=[];
 for(let n=i+1;n<=j;n++)if(!t.skip?.has(n))via.push([stops[t.points[n][0]].name,t.at[2*n]]);
 const delay=t.deltas?.[2*i+1]!=null?depart-t.times[i*2+1]:null;
 return {kind:'ride',i,j,k:t.k,id:t.id,date:t.date,from:from.name,to:to.name,board:from.id,alight:to.id,dest:t.dest,depart,arrive,sec:arrive-depart,delay,diverted:t.diverted,via,points,metres:Math.round(b-a)}
}
export function router(graph,stops){
 function prepare(flat){
  const snapped={},transfers=new Map();
  for(let s of Object.values(stops))snapped[s.id]=graph.snap(s,flat);
  const pts=Object.values(snapped).filter(p=>p.at>=0);
  // Only short, confirmed pedestrian links may be used for a transfer.
  function changes(from){
   if(transfers.has(from.id))return transfers.get(from.id);
   const nearby=pts.filter(p=>p!==from&&dist(p,from)<=285);
   const tree=nearby.length?graph.tree(from,flat,false,230,true):null;
   const result=[[from.id,0]];
   for(let p of nearby){
    const sec=graph.time(tree,p);
    if(sec<=230)result.push([p.id,sec])
   }
   transfers.set(from.id,result);return result
  }
  return {snapped,pts,changes}
 }
 let prepared=[];
 return function route({a,b,time,arrive=false,flat=false,trips=[],bikes=[],now=0,preference='fast',direct=false,alerts=[],context}){
  const A=graph.snap(a,flat),B=graph.snap(b,flat);
  if(dist(A,B)<22)throw Error('Elige dos puntos diferentes, separados al menos 22 m.');
  if(A.at<0||B.at<0)throw Error('Falta una conexión peatonal en ese punto. Elige un acceso más cercano a la calle.');
  const from=graph.tree(A,flat),to=graph.tree(B,flat);
  const {pts,snapped,changes}=prepared[Number(flat)]??=prepare(flat);
  const output=[];
  const low=arrive?Math.max(now,time-10800):time,high=arrive?time:time+10800;
  const footWeight=preference==='walk' ? .97 : context ? .21 : .14,transferPenalty=preference==='walk'?75:150;
  function collect(kind,legs,start,end,extra={}){
    if(!legs.every(Boolean))return;
    if(arrive&&start<now)return;
    const walking=legs.filter(l=>l.kind==='walk').reduce((n,l)=>n+l.metres,0);
    const lines=legs.filter(l=>l.kind==='ride'),duration=end-start;
    const notices=alerts.filter(item=>lines.some(l=>alertApplies(item,l.k,l.id,l.date,l.depart,l.arrive,[l.board,l.alight]))).map(a=>a.text||a.title);
    for(const l of lines)if(l.diverted&&!notices.includes(l.diverted))notices.push(l.diverted+' · Desvío anunciado. Se omiten las paradas suspendidas. El trazado dibujado es el habitual.');
    const score=duration+walking*footWeight+Math.max(0,lines.length-1)*transferPenalty+(kind==='share'?75:0)+(arrive?(time-end)*(context?0.65:1):0);
    const result={kind,start,end,duration,legs,walking,score,notices,...extra};
    output.push(context?advise(result,context,time,arrive,now):result)
  }
  function street(kind,legs,extra={}){
    if(!legs.every(Boolean))return;
    const elapsed=legs.reduce((s,l)=>s+l.sec,0),start=arrive?time-elapsed:time;
    let clock=start;
    for(let l of legs){l.depart=clock;l.arrive=clock+=l.sec}
    collect(kind,legs,start,clock,extra)
  }
  street('walk',[graph.leg(from,B)]);
  // A municipal point is not a street polygon. For explicit cycleway closures
  // only, seek a detour or dismount on pedestrian links around that point.
  const dayStart=context?midnight(context.day):0;
  const closed=(context?.points||[]).filter(p=>p.cycleClosed);
  function reroute(leg,origin,target,before=0,after=0){
    if(!closed.length||!leg)return leg;
    const depart=arrive?time-after-leg.sec:time+before;
    const obstacles=closed.filter(p=>crosses({...leg,depart,arrive:depart+leg.sec},p,dayStart));
    if(!obstacles.length)return leg;
    const alt=graph.leg(graph.tree(origin,true,true,Infinity,false,obstacles),target);
    if(alt)alt.avoid=obstacles.map(p=>p.name);
    return alt
  }
  const cycle=reroute(graph.leg(graph.tree(A,true,true),B),A,B);
  if(cycle&&cycle.metres-cycle.dismount>140)street('bike',[cycle]);
  // GBFS inventory is a snapshot, never a forecast or a reservation.
  const stations=bikes.map(p=>graph.snap(p,true)).filter(p=>p.at>=0);
  const byTime=t=>(a,b)=>graph.time(t,a)-graph.time(t,b);
  const origins=stations.filter(p=>p.available>0&&graph.time(from,p)<1050).sort(byTime(from)).slice(0,4);
  const targets=stations.filter(p=>p.free>0&&graph.time(to,p)<1050).sort(byTime(to)).slice(0,4);
  let shared;
  for(let o of origins){
   let tree=null;
   for(let d of targets){
    if(o.id===d.id||dist(o,d)<180)continue;
    tree??=graph.tree(o,true,true,3800,true);
    const cost=graph.time(from,o)+graph.time(to,d)+graph.time(tree,d);
    if(cost<(shared?.cost??Infinity)){
     const ride=reroute(graph.leg(tree,d),o,d,graph.time(from,o)+60,graph.time(to,d)+60);
     const actual=ride?cost+ride.sec-graph.time(tree,d):Infinity;
     if(ride&&ride.metres-ride.dismount>130&&actual<(shared?.cost??Infinity))shared={o,d,ride,cost:actual}
    }
   }
  }
  if(shared){
   const {o,d,ride}=shared;
   ride.kind='share';ride.sec+=120;
   street('share',[graph.leg(from,o),ride,graph.leg(to,d,true)],{stock:[o.available,d.free],stamp:Math.min(o.stamp,d.stamp)});
  }
  const access={},exit={};
  for(let s of pts){
   const start=graph.time(from,s),end=graph.time(to,s);
   if(start<=870)access[s.id]=start;
   if(end<=870)exit[s.id]=end;
  }
  const window=trips.filter(t=>t.at[0]<high&&t.at.at(-1)>low);
  const viable=(t,i)=>!t.skip?.has(i)&&!t.points[i][3];
  const canExit=(t,j)=>!t.skip?.has(j)&&!t.points[j][4]&&snapped[t.points[j][0]]?.at>=0;
  const winners=new Map(),initial=new Map();
  function candidate(previous,t,i,j){
    const target=t.points[j][0],final=exit[target];if(final==null)return;
    const end=t.at[j*2]+final;
    if(end>high||end<low||t.at[j*2]<=t.at[i*2+1]||t.points[i][0]===target||previous.first?.t.points[previous.first.i][0]===target)return;
    const key=previous.first?'transfer':mode(t.k);
    const cost=(arrive?-previous.start:end)+footWeight*(previous.walk+final)+(arrive?(high-end)*.18:0);
    const bucket=context?key+'-'+t.k+'-'+Math.floor((arrive?high-end:end-low)/480):key;
    if(cost<(winners.get(bucket)?.cost??Infinity))winners.set(bucket,{...previous,t,i,j,end,cost,kind:key});
  }
  for(const t of window){
   const n=t.points.length;
   for(let i=0;i<n-1;i++){
    const accessTime=access[t.points[i][0]],dep=t.at[i*2+1];
    if(accessTime==null||dep>high||dep<low+accessTime+45||!viable(t,i))continue;
    const start=arrive?dep-accessTime-45:time;
    for(let j=i+1;j<n;j++){
     const reached=t.at[j*2],id=t.points[j][0];
     if(reached>high)break;
     if(!canExit(t,j)||reached<=dep)continue;
     const lead={start,walk:accessTime};
     candidate(lead,t,i,j);
     if(direct)continue;
     const record={...lead,first:{t,i,j},ready:reached};
     if(!initial.has(id))initial.set(id,[]);
     const list=initial.get(id);
     // Keep the non-dominated arrival times and walking costs at this stop.
     const value=(arrive?-start:0)+footWeight*accessTime;
     if(list.some(x=>x.ready<=reached&&x.value<=value&&x.first.t.k===t.k))continue;
     record.value=value;list.push(record);
    }
   }
  }
  if(!direct){
   const seeds=new Map();
   for(let [id,list] of initial)for(let [other,seconds] of changes(snapped[id])){
    if(!seeds.has(other))seeds.set(other,[]);
    const rows=seeds.get(other);
    for(let r of list){
     const ready=r.ready+seconds+90;
     if(ready<high)rows.push({...r,walk:r.walk+seconds,ready,transfer:seconds})
    }
   }
   for(let t of window)for(let i=0;i<t.points.length-1;i++){
    const options=seeds.get(t.points[i][0]),dep=t.at[2*i+1];
    if(!options||dep>high||!viable(t,i))continue;
    let best=null,score=Infinity;
    for(const r of options){
     if(r.ready>dep||r.first.t.k===t.k)continue;
     const s=(arrive?-r.start:0)+footWeight*r.walk+.12*(dep-r.ready);
     if(s<score){score=s;best=r}
    }
    if(!best)continue;
    for(let j=i+1;j<t.points.length;j++){
     if(t.at[j*2]>high)break;
     if(canExit(t,j)&&exit[t.points[j][0]]!=null)candidate(best,t,i,j)
    }
   }
  }
  const budgets={};
  for(const r of [...winners.values()].sort((a,b)=>a.cost-b.cost)){
   const kind=r.kind;
   if((budgets[kind]=(budgets[kind]||0)+1)>6)continue;
   const {first,start,end}=r,legs=[];
   const begin=first||r;
   const walk=graph.leg(from,snapped[begin.t.points[begin.i][0]]);
   walk.depart=start;walk.arrive=start+walk.sec;legs.push(walk);
   if(first){
    const bus=ride(first.t,first.i,first.j,stops);legs.push(bus);
    if(r.transfer){
     const t=graph.tree(snapped[bus.alight],flat,false,230,true);
     const link=graph.leg(t,snapped[r.t.points[r.i][0]]);
     link.depart=bus.arrive;link.arrive=bus.arrive+link.sec;legs.push(link);
    }
   }
   const last=ride(r.t,r.i,r.j,stops);legs.push(last);
   const finish=graph.leg(to,snapped[last.alight],true);
   finish.depart=last.arrive;finish.arrive=end;legs.push(finish);
   collect(kind,legs,start,end)
  }
  const best=new Map();
  for(const r of output.sort((a,b)=>a.score-b.score))if(!best.has(r.kind))best.set(r.kind,r);
  const shortlist=[...best.values()],directWalk=best.get('walk');
  return shortlist.filter(r=>{
    if(r.kind!=='walk'&&directWalk&&r.walking>=directWalk.walking&&r.duration>=directWalk.duration&&(!context||directWalk.score<=r.score))return false;
    if(r.kind==='transfer'&&shortlist.some(l=>['tram','bus','bei'].includes(l.kind)&&l.duration<=r.duration&&l.walking<=r.walking&&l.start>=r.start&&(!context||l.score<=r.score)))return false;
    return true
  }).sort((a,b)=>a.score-b.score);
 }
}

