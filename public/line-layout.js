// Distances below are ground metres. Only the coloured stroke is displaced.
// Stops, vehicle positions and journey planning use the original GTFS.
const clamp=x=>Math.max(0,Math.min(1,x));
const families=[['TG1','TG2'],['A','B'],['BEI A','BEI B'],['L1','L2','L1/L2','L3'],
 ['C1','C2','C3'],['C4','C5'],['T0','T1']];
export function ink(zoom,compact,main,focused,muted,count){
 const detail=clamp((zoom-.32)/2.4),dense=count>12;
 const width=(compact?2.85:3.55)+detail*.85;
 return {weight:width*(focused?1.32:main||count<5?1:dense?.69:.81),
  alpha:(muted?.27:focused?1:!main&&dense?.67:1)*(1-detail*.14),
  gap:(width+1.7)*(1-clamp((zoom-.38)/1.22))};
}
export function labelBudget(w,h,zoom){
 const area=w*h;
 return {total:Math.max(5,Math.min(38,Math.round(area/(zoom>.7?31000:49000)))),perLine:zoom>.8?6:area<510000?2:4}
}
const cell=(x,z)=>Math.floor(x/32)*100000+Math.floor(z/32);

// Index short segments once per visible family. A shared normal from the first
// matching route keeps the return direction in the same lane as the outbound.
export function matchLanes(group,net){
 const grid=new Map(),output=new Map();
 for(let rank=0;rank<group.length;rank++){
  const k=group[rank],paths=new Map();output.set(k,paths);
  for(const [variant,id] of net.lines[k].paths.entries()){
   const path=net.paths[id];
   if(!path?.length)continue;
   const samples=[[path[0][0],path[0][1]]];
   for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z;
    const steps=Math.ceil(Math.hypot(dx,dz)/24);
    for(let n=1;n<=steps;n++){
     const a=x+dx*(n-1)/steps,b=z+dz*(n-1)/steps,u=dx/steps,v=dz/steps;
     const key=cell(a+u/2,b+v/2);
     if(!grid.has(key))grid.set(key,[]);
     grid.get(key).push({rank,variant,a,b,u,v,d2:u*u+v*v});
     samples.push([a+u,b+v])
    }
   }
   paths.set(id,samples)
  }
 }
 const source=new Int32Array(group.length),best=new Float64Array(group.length),sign=new Int8Array(group.length),offset=new Float32Array(group.length);
 for(const [k,paths] of output){
  const rank=group.indexOf(k);
  for(const pts of paths.values()){
   for(let i=0;i<pts.length;i++){
    const p=pts[i],a=pts[i-1]||p,b=pts[i+1]||p;
    const x=p[0],z=p[1],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(!len)continue;
    const id=cell(x,z);
    best.fill(16*16);source.fill(2147483647);
    for(let m=-1;m<=1;m++)for(let n=-1;n<=1;n++){
     const segs=grid.get(id+m*100000+n);if(!segs)continue;
     for(const s of segs){
      const dot=dx*s.u+dz*s.v;
      if(dot*dot<.86*len*len*s.d2)continue;
      const t=clamp(((x-s.a)*s.u+(z-s.b)*s.v)/s.d2);
      const u=s.a+t*s.u-x,v=s.b+t*s.v-z,d2=u*u+v*v;
      // A reverse path can be centimetres closer. Prefer one consistent
      // published variant per corridor, independent of floating point noise.
      if(d2>=256||s.variant>source[s.rank]||s.variant===source[s.rank]&&d2>=best[s.rank])continue;
      source[s.rank]=s.variant;
      best[s.rank]=d2;sign[s.rank]=Math.sign(dot);offset[s.rank]=(v*dx-u*dz)/len
     }
    }
    let count=0,before=0,orientation=0,centre=0;
    for(let j=0;j<group.length;j++)if(best[j]<256){
     orientation||=sign[j];count++;centre+=offset[j];if(j<rank)before++
    }
    if(count>1&&best[rank]<256){
     p[2]=(before-(count-1)/2)*orientation;p[3]=centre/count
    }
   }
   // Ease the split where routes meet or diverge. Leave isolated stretches alone.
   for(let i=0;i<pts.length;i++){
    const p=pts[i],a=pts[i-1]||p,b=pts[i+1]||p;
    p[4]=((a[2]||0)+2*(p[2]||0)+(b[2]||0))/4;
    p[5]=((a[3]||0)+2*(p[3]||0)+(b[3]||0))/4
   }
  }
 }
 return output
}
export function laneCache(net){
 const cache=new Map();
 return (enabled,zoom)=>{
  const result=new Map();
  if(zoom>=1.6||enabled.size<2)return result;
  const groups=enabled.size<=5?[[...enabled].sort()]:families;
  for(const family of groups){
   const keys=family.filter(k=>enabled.has(k)&&net.lines[k]?.paths.length);
   if(keys.length<2)continue;
   const id=JSON.stringify(keys);
   if(!cache.has(id)){
    if(cache.size>=6)cache.delete(cache.keys().next().value);
    cache.set(id,matchLanes(keys,net))
   }
   for(const [k,paths] of cache.get(id))result.set(k,paths)
  }
  return result
 }
}
