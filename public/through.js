// Public transport searches use local civil seconds on the requested date.
// Boarding is constrained by the EARLIER of the published and predicted times.
import {ride,publishedPosition} from './services26.js';
import {clamp} from './network.js';
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const boardBy=(r,i)=>Math.min(r.at[2*i+1],r.times[2*i+1]);
const enter=(r,i)=>!r.points[i][3]&&!r.skip?.has(i);
const exit=(r,i)=>!r.points[i][4]&&!r.skip?.has(i);
const join=(legs,start)=>{let time=start;for(const l of legs){
 if(l.kind==='walk'){l.depart=time;l.arrive=time+l.sec}
 time=l.arrive
}return legs};
const travel=(legs,start)=>({legs,start,end:legs.at(-1)?.arrive??start,walking:legs.reduce((n,l)=>n+(l.metres||0),0),count:legs.filter(l=>l.kind==='ride').length});
function walking(graph,flat){
 const points=new Map(),access=new Map(),footpaths=new Map(),cells=new Map();
 const cell=p=>Math.floor(p.x/400)*10000+Math.floor(p.z/400);
 function nearby(p,stations){
  if(!cells.size)for(const s of stations.values()){
   const key=cell(s);if(!cells.has(key))cells.set(key,[]);
   cells.get(key).push(s)
  }
  const k=cell(p),list=[];
  for(const a of [-10000,0,10000])for(const b of [-1,0,1])list.push(...cells.get(k+a+b)||[]);
  return list
 }
 function snap(s){
  const k=s.key??s.x+'|'+s.z;
  if(!points.has(k))points.set(k,graph.snap(s,flat));
  return points.get(k)
 }
 function tree(s){
  const p=snap(s);
  if(p.at<0)return s.key?{station:s}:null;
  if(!access.has(p)){
   if(access.size>=4)access.delete(access.keys().next().value);
   access.set(p,graph.tree(p,flat,false,5500))
  }
  return access.get(p)
 }
 const same=(t,p)=>p.key&&(t?.station||t?.from)?.key===p.key;
 const cost=(t,p)=>same(t,p)?0:t&&!t.station?graph.time(t,snap(p)):Infinity;
 const leg=(t,p,back=false)=>same(t,p)?{kind:'walk',sec:0,metres:0,points:[]}:t&&!t.station?graph.leg(t,snap(p),back):null;
 function links(s,stations){
  if(footpaths.has(s.key))return footpaths.get(s.key);
  const a=snap(s),result=[[s,0]];
  if(a.at>=0){
   const t=graph.tree(a,flat,false,340,true);
   for(const p of nearby(s,stations)){
    if(p.key===s.key||dist(s,p)>375)continue;
    const sec=p.key===s.key?0:cost(t,p);
    if(sec<=340)result.push([p,sec])
   }
  }
  footpaths.set(s.key,result);return result
 }
 return {tree,cost,leg,links}
}
const usable=(leg,max)=>leg&&leg.sec<=max;
export function journeyEngine(runs,graphs,flat=false){
 const cities={},lines=new Map();
 for(const [c,graph] of Object.entries(graphs))cities[c]={runs:[],stations:new Map(),foot:walking(graph,flat)};
 const cross=[];
 for(const r of runs){
  if(lines.has(r.uid))continue;
  lines.set(r.uid,r);
  const areas=new Set(r.stops.map(s=>s.c).filter(Boolean));
  // A named stop outside the pedestrian graphs can still be a direct endpoint.
  if(r.inter||areas.size>=2||r.stops.some(s=>!s.c))cross.push(r);
  if(r.inter)continue;
  for(const c of areas){
   const area=cities[c];if(!area)continue;
   area.runs.push(r);
   for(const s of r.stops)if(s.c===c)area.stations.set(s.key,s)
  }
 }
 function street(a,b,time,back,floor,ceiling,pref='fast',entry=60,one=false,urbanOnly=false){
  if(dist(a,b)<8)return [travel([],time)];
  const city=cities[a.c];
  if(!city||b.c!==a.c)return [];
  const {foot,runs:pool,stations}=city;
  const from=foot.tree(a),to=foot.tree(b);
  if(!from||!to)return [];
  const railway=r=>r.op?.startsWith('renfe_');
  const span=urbanOnly&&(pref==='train'||[a,b].some(s=>s.key?.startsWith('renfe_')))?18000:urbanOnly?9900:7800;
  const low=Math.max(floor,back?time-span:time),high=Math.min(ceiling,back?time:time+span);
  if(high<low)return [];
  const base=[],initial=new Map(),finish=new Map();
  const penal=pref==='walk'?1.5:.35;
  const best=new Map();
  const window=pool.filter(r=>r.at[0]<high&&r.at.at(-1)>low);
  const direct=foot.leg(from,b);
  if(usable(direct,urbanOnly?5300:2400)&&direct.sec<=high-low){
   const start=back?time-direct.sec:time;
   base.push(travel(join([direct],start),start))
  }
  if(one)return base;
  for(const s of stations.values()){
   const q=foot.cost(from,s),p=foot.cost(to,s);
   if(q<1050)initial.set(s.key,q);
   if(p<1050)finish.set(s.key,p)
  }
  const transfer=new Map();
  function add(r,i,j,lead){
   const last=finish.get(r.stops[j].key);
   if(last==null)return;
   const end=r.at[2*j]+last;
   if(end>high)return;
   const walk=lead.walk+last;
   const train=railway(r)||lead.train;
   const score=(back?-lead.start:end)+penal*walk+(lead.depth||0)*205-(pref==='train'&&train?span:0);
   const id=(lead.depth||0)+(urbanOnly?'|'+r.k+'|'+!!train:'');
   if(score<(best.get(id)?.score??Infinity))best.set(id,{r,i,j,lead,end,score})
  }
  for(const r of window){
   const n=r.stops.length;
   let winner=null;
   for(let j=0;j<n;j++){
    const s=r.stops[j];if(s.c!==a.c)continue;
    const reached=r.at[2*j];
    if(reached>high)break;
    if(winner&&exit(r,j)&&reached>r.at[2*winner.i+1]){
     add(r,winner.i,j,winner);
     const value=(back?-winner.start:reached)+winner.walk*penal;
     const old=transfer.get(s.key);
     if(!old||value<old.value)transfer.set(s.key,{...winner,value,reached,s,r,j})
    }
    const access=initial.get(s.key);
    if(access==null||!enter(r,j))continue;
    const buffer=railway(r)?Math.max(entry,120):entry;
    const start=boardBy(r,j)-access-buffer;
    if(start<low||r.at[2*j+1]>high)continue;
    const cost=(back?-start:0)+access*penal;
    if(!winner||cost<winner.cost)winner={i:j,walk:access,cost,start,train:railway(r),buffer}
   }
  }
  // Expand one interchange at a time, retaining arrival and boarding margins.
  // Limit the third ride to trips that can still improve a complete local result.
  let frontier=transfer;
  const rounds=urbanOnly?2:!best.size&&!base.length?1:0;
  for(let depth=1;depth<=rounds&&pref!=='direct'&&frontier.size;depth++){
   const seeds=new Map(),next=new Map();
   const limit=back||pref==='train'||!best.size?high:Math.min(high,Math.min(...[...best.values()].map(v=>v.score)));
   for(const f of frontier.values()){
    if(f.reached+105>limit)continue;
    for(const [s,seconds] of foot.links(f.s,stations)){
     const buffer=s.key.startsWith('renfe_')||railway(f.r)?180:105;
     const ready=f.reached+seconds+buffer;
     if(ready>limit)continue;
     const list=seeds.get(s.key)||[];
     list.push({ready,walk:f.walk+seconds,start:f.start,first:f,seconds,train:f.train,buffer,depth});
     seeds.set(s.key,list)
    }
   }
   for(const r of window){
    if(r.at[0]>limit)continue;
    let winner=null;
    for(let j=0;j<r.stops.length;j++){
     const s=r.stops[j];if(s.c!==a.c)continue;
     const reached=r.at[2*j];
     if(reached>limit)break;
     if(winner&&exit(r,j)&&reached>r.at[2*winner.i+1]){
      add(r,winner.i,j,winner);
      if(depth<rounds){
       const value=(back?-winner.start:reached)+winner.walk*penal;
       const key=s.key+(winner.train?'|train':'');
       if(value<(next.get(key)?.value??Infinity))next.set(key,{...winner,value,reached,s,r,j})
      }
     }
     if(!enter(r,j))continue;
     for(const seed of seeds.get(s.key)||[]){
      if(seed.ready>boardBy(r,j)||r.uid===seed.first.r.uid||r.uid===seed.first.first?.r.uid||
         (r.op===seed.first.r.op&&r.k===seed.first.r.k))continue;
      const train=seed.train||railway(r);
      const cost=(back?-seed.start:0)+seed.walk*penal-(pref==='train'&&train?span:0);
      if(!winner||cost<winner.cost)winner={...seed,i:j,cost,train}
     }
    }
   }
   frontier=next
  }
  for(const {r,i,j,lead} of [...best.values()].sort((a,b)=>a.score-b.score).slice(0,8)){
   const chain=[];
   for(let f={...lead,r,i,j};f;f=f.first)chain.unshift(f);
   const legs=[foot.leg(from,chain[0].r.stops[chain[0].i])];
   for(const f of chain){
    if(f.seconds)legs.push(foot.leg(foot.tree(f.first.s),f.r.stops[f.i]));
    legs.push(ride(f.r,f.i,f.j,false,f.buffer))
   }
   legs.push(foot.leg(to,r.stops[j],true));
   if(legs.every(Boolean))base.push(travel(join(legs.filter(l=>l.kind==='ride'||l.sec>0),lead.start),lead.start))
  }
  const rank=o=>(back?-o.start:o.end)+o.walking*penal+Math.max(0,o.count-1)*205-(pref==='train'&&o.legs.some(railway)?span:0);
  return base.filter(o=>o.walking<=(urbanOnly?6800:3150)).sort((a,b)=>rank(a)-rank(b))
 }
 function plan({a,b,time,arrive=false,floor=0,margin=10,pref='fast',preferred}){
  const low=arrive?Math.max(floor,time-36000):Math.max(time,floor);
  const high=arrive?time:time+90000;
  if(high<low)return [];
  if(a.c===b.c&&cities[a.c]){
   if(dist(a,b)<22)throw Error('Elige dos puntos diferentes.');
   const options=street(a,b,time,arrive,low,high,pref,60,false,true);
   return options.filter((o,i)=>!options.slice(0,i).some(better=>{
    if(better.end>o.end||arrive&&better.start<o.start)return false;
    if(!better.count&&o.count&&better.walking<=o.walking)return true;
    return better.count<o.count&&better.walking<=o.walking+80&&
     o.legs.some(l=>l.k&&better.legs.some(x=>x.op===l.op&&x.k===l.k))
   })).slice(0,4)
  }
  const boardMargin=clamp(Number(margin)||10,3,35)*60;
  const candidates=[],fits=(s,p)=>p.c?s.c===p.c:s.key===p.key;
  for(const r of cross){
   if(r.at[0]>high||r.at.at(-1)<low)continue;
   const picks=[];
   for(let i=0;i<r.stops.length;i++){
    const s=r.stops[i];
    if(fits(s,b)&&exit(r,i)&&r.at[2*i]<=high){
     for(const j of picks){
      if(r.at[j*2+1]>=r.at[2*i]||r.stops[j].key===s.key)continue;
      const hint=(arrive?-boardBy(r,j):r.at[i*2])+(dist(r.stops[j],a)+dist(s,b))*.25;
      candidates.push({r,i:j,j:i,hint})
     }
    }
    if(fits(s,a)&&enter(r,i)&&boardBy(r,i)>=low+boardMargin&&r.at[2*i+1]<high)picks.push(i)
   }
  }
  const results=new Map(),access=new Map(),exits=new Map();
  let stopAt=Infinity;
  const chosen=r=>!!preferred&&preferred.op===r.op&&preferred.id===r.id&&preferred.date===r.date;
  for(const {r,i,j,hint} of candidates.sort((a,b)=>Number(chosen(b.r))-Number(chosen(a.r))||a.hint-b.hint)){
   if(Number.isFinite(stopAt)&&hint>stopAt)break;
   const u=r.stops[i],v=r.stops[j],deadline=boardBy(r,i)-boardMargin,arrival=r.at[j*2];
   const preKey=u.key+'@'+deadline,postKey=v.key+'@'+arrival;
   if(!access.has(preKey))access.set(preKey,street(a,u,deadline,true,low,high,pref,60,pref==='direct')[0]);
   const pre=access.get(preKey);
   if(!pre)continue;
   if(!exits.has(postKey))exits.set(postKey,street(v,b,arrival,false,low,high,pref,180,pref==='direct')[0]);
   const post=exits.get(postKey);
   if(!post)continue;
   const duration=post.end-pre.start;
   const score=(arrive?-pre.start:post.end)+.16*duration+(pre.walking+post.walking)*(pref==='walk'?1.6:.2)+(pre.count+post.count)*125;
   const key=r.uid;
   if((results.get(key)?.score??Infinity)<=score)continue;
   const leg=ride(r,i,j,true,boardMargin);
   const legs=[...pre.legs,leg,...post.legs];
   const res=travel(legs,pre.start);
   res.score=score;res.connection=r.k;res.chosen=chosen(r);res.safe=boardBy(r,i)-pre.end;
   if(res.start>=low&&res.end<=high&&res.walking<5800)results.set(key,res);
   if(results.size>=5&&!Number.isFinite(stopAt))stopAt=hint+3600
  }
  const used=new Set();
  return [...results.values()].sort((a,b)=>Number(b.chosen)-Number(a.chosen)||a.score-b.score).filter(o=>{
   const l=o.legs.find(x=>x.regional),k=l.k+'|'+l.scheduled+'|'+l.board.name;
   if(used.has(k))return false;
   used.add(k);return true
  }).slice(0,4)
 }
 return {plan,lines}
}
export function evaluateLink(o,lines,clock){
 let cursor=o.start,previousRide=null;
 const events=[],issues=[];
 for(const [index,l] of o.legs.entries()){
  if(l.kind==='walk'){cursor+=l.sec;continue}
  const r=lines.get(l.uid);
  const i=r?.stops.findIndex((s,k)=>s.key===l.board.key&&Math.abs(r.times[2*k+1]-l.scheduled)<1800);
  const j=r?.stops.findIndex((s,k)=>k>i&&s.key===l.alight.key);
  if(!r||i<0||j<0||!enter(r,i)||!exit(r,j)){
   if(clock<l.arrive)issues.push({index,text:'Servicio cancelado o sin confirmar · '+l.k});
   cursor=l.arrive;continue
  }
  const by=boardBy(r,i),gap=by-cursor;
  const missed=by<clock&&clock<r.at[2*j];
  const risk=gap<l.buffer,broken=gap<0;
  if(risk&&clock<=by+60)issues.push({index,text:(broken?'Enlace perdido':'Margen insuficiente')+' · '+l.k});
  events.push({index,gap,dep:r.at[2*i+1],end:r.at[2*j],by,risk,broken,missed,transfer:!!previousRide,delay:r.deltas?.[2*i+1],endDelay:r.deltas?.[2*j],mirror:!!r.scheduleMirror,stamp:r.stamp,notice:[r.notice,r.stationNotice].filter(Boolean).join(' · '),
   platform:r.platform&&(r.platform.dep?i:j)===r.platform.i?r.platform:null,vehicle:publishedPosition(r,clock)});
  previousRide=l;cursor=r.at[2*j]
 }
 return {events,issues,end:cursor,changed:events.some(e=>{const l=o.legs[e.index];return l.depart!==e.dep||e.end!==l.arrive})}
}
