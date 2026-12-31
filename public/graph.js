// Distances in projected metres. Keep only nodes in the main pedestrian component
// for snapping so that isolated fragments inside buildings cannot trap a route.
const euclid=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function streetGraph({nodes,edges,names}){
 const N=nodes.length/2,adj=Array.from({length:N},()=>[]);
 const point=i=>({x:nodes[i*2],z:nodes[i*2+1]});
 for(let i=0;i<edges.length;i+=4){
  const u=edges[i],v=edges[i+1],f=edges[i+2],s=edges[i+3],len=Math.max(.2,euclid(point(u),point(v)));
  for(const [a,b,dir] of [[u,v,2],[v,u,4]]){
   const foot=!!(f&1),stairs=!!(f&8),ride=!!(f&dir),cross=f&64?12:0;
   if(!foot&&!ride)continue;
   const walk=foot?len/(stairs?.82:1.32)+cross:Infinity;
   const cycle=stairs?Infinity:ride?len/(f&16?4.7:f&32?3.1:4.15)+cross:walk*1.14;
   adj[a].push({to:b,walk,cycle,stairs,s,len,ride});
  }
 }
 const comp=new Int32Array(N);
 let largest=-1,max=0;
 for(let i=0;i<N;i++){
  if(comp[i])continue;
  const island=[i];comp[i]=i+1;
  for(let j=0;j<island.length;j++){
   for(const e of adj[island[j]])if(e.walk!==Infinity&&!comp[e.to]){
    comp[e.to]=i+1;island.push(e.to)
   }
  }
  if(island.length>max){largest=i+1;max=island.length}
 }
 const grid=new Map(),key=(x,z)=>Math.floor(x/80)*1000+Math.floor(z/80);
 for(let i=0;i<N;i++)if(comp[i]===largest){
   const {x,z}=point(i),k=key(x,z);
   if(!grid.has(k))grid.set(k,[]);
   grid.get(k).push(i);
 }
 function snap(p,flat=false){
  let dist=115,at=-1,k=key(p.x,p.z);
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
   for(let i of grid.get(k+a*1000+b)||[]){
    const d=euclid(p,point(i));
    if(d<dist&&(!flat||adj[i].some(e=>!e.stairs&&isFinite(e.walk)))){dist=d;at=i}
   }
  }
  return {...p,at,gap:dist}
 }
 const heap=new Int32Array(N*4+10),values=new Float64Array(heap.length);
 const temp=()=>({cost:new Float64Array(N).fill(Infinity),prev:new Int32Array(N),metres:new Float64Array(N),via:[]});
 const spare=temp(),touched=[];
 function tree(from,flat=false,bike=false,maxSeconds=Infinity,scratch=false,obstacles=[]){
  const out=scratch?spare:temp(),{cost,prev,via,metres}=out;
  if(scratch){for(let i of touched)cost[i]=Infinity;touched.length=0}
  out.bike=bike;out.from=from;
  let size=0;
  function enqueue(i,v){
   let j=++size;
   while(j>1&&values[j>>1]>v){values[j]=values[j>>1];heap[j]=heap[j>>1];j>>=1}
   values[j]=v;heap[j]=i
  }
  if(from.at===-1)return out;
  const first=from.at;
  prev[first]=-1;metres[first]=from.gap;cost[first]=from.gap/1.32;
  if(scratch)touched.push(first);
  enqueue(first,cost[first]);
  while(size){
    const u=heap[1],v=values[1],n=heap[size],last=values[size--];
    let j=1;
    while(j*2<=size){
      let c=j*2;
      if(c<size&&values[c+1]<values[c])c++;
      if(last<=values[c])break;
      heap[j]=heap[c];values[j]=values[c];j=c;
    }
    heap[j]=n;values[j]=last;
    if(v>cost[u])continue;
    for(let edge of adj[u]){
      if(flat&&edge.stairs)continue;
      const t=edge.to;
      let push=false;
      if(bike&&edge.ride&&obstacles.length){
       const x=nodes[2*u],z=nodes[2*u+1],dx=nodes[2*t]-x,dz=nodes[2*t+1]-z;
       for(const p of obstacles){
        if(Math.abs(x-p.x)>edge.len+55||Math.abs(z-p.z)>edge.len+55)continue;
        const f=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(edge.len*edge.len)));
        if((x+f*dx-p.x)**2+(z+f*dz-p.z)**2<=55**2){push=true;break}
       }
      }
      const d=v+(bike?(push?edge.walk*1.14:edge.cycle):edge.walk);
      if(d<cost[t]&&d<=maxSeconds){
       if(scratch&&cost[t]===Infinity)touched.push(t);
       cost[t]=d;prev[t]=u;via[t]=push?{...edge,ride:false}:edge;metres[t]=metres[u]+edge.len;enqueue(t,d)
      }
    }
  }
  return out
 }
 function time(t,p){
  if(p.at<0||!isFinite(t.cost[p.at]))return Infinity;
  return Math.ceil(t.cost[p.at]+p.gap/1.32);
 }
 function leg(t,p,reverse=false){
  if(!isFinite(time(t,p)))return null;
  let points=[[p.x,p.z]],via=[],stairs=false,dismount=0;
  for(let i=p.at;i!==-1;i=t.prev[i]){
   points.push([nodes[i*2],nodes[i*2+1]]);
   if(t.prev[i]!==-1){
    const e=t.via[i];via.push(e);
    if(e.stairs)stairs=true;
    if(!e.ride&&t.bike)dismount+=e.len
   }
  }
  points.push([t.from.x,t.from.z]);
  if(!reverse){points.reverse();via.reverse()}
  const steps=[];
  let heading=null;
  for(const [j,e] of via.entries()){
   const a=points[j+1],b=points[j+2],h=Math.atan2(b[1]-a[1],b[0]-a[0]);
   const angle=heading===null?0:Math.atan2(Math.sin(h-heading),Math.cos(h-heading));
   const turn=Math.abs(angle)>.77&&Math.abs(angle)<2.78?(angle>0?'derecha':'izquierda'):'';
   if(e.len>2)heading=h;
   let name=names[e.s]||(e.stairs?'Escaleras':e.ride&&t.bike?'Vía ciclable':'Paso peatonal');
   const last=steps.at(-1),push=!e.ride&&t.bike;
   if(last&&last.name===name&&last.push===push&&!(turn&&last.len>18))last.len+=e.len;
   else steps.push({name,len:e.len,push,turn});
  }
  return {kind:t.bike?'bike':'walk',from:reverse?p.name:t.from.name,to:reverse?t.from.name:p.name,points,steps,stairs,dismount:Math.round(dismount),sec:time(t,p),metres:Math.round(t.metres[p.at]+p.gap),gap:Math.max(p.gap,t.from.gap)}
 }
 return {snap,tree,leg,time,count:max}
}

