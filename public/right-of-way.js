// Keeps vehicles on their rails or lane and shelters beside them. GTFS shapes
// run several metres away from the mapped tracks, so each path is matched to the
// map in pieces. The published distance stays the common clock.
import {along} from './network.js';
import {clearance} from './clearance.js';
const STEP=4,PIECE=360,LAP=72;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const box={tram:[2.79,34],rail:[3.04,58],bei:[2.79,18],bus:[2.79,12]};
const kindOf=t=>t.mode==='rail'?'rail':!t.op?'tram':/^(BEI )?[AB]$/.test(t.k)?'bei':'bus';
const end=p=>p.at(-1)[2];
// Cheapest chain of candidate points: close to the shape, on the right-hand
// track, without hopping between parallel tracks.
function match(path,from,to,clear,rail){
 const limit=rail?17:13,n=Math.max(1,Math.round((to-from)/STEP)),rows=[];
 for(let i=0;i<=n;i++){
  const d=from+(to-from)*i/n,p=along(path,d),a=along(path,Math.max(0,d-5)),b=along(path,Math.min(end(path),d+5));
  let dx=b.x-a.x,dz=b.z-a.z;const len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;
  const list=[{x:p.x,z:p.z,cost:rail?13:9,loose:true}];
  for(const c of clear.along(rail?'rail':'road',p.x,p.z,dx,dz,limit,rail?.8:.86).slice(0,7)){
   const right=(c.x-p.x)*-dz+(c.z-p.z)*dx,lane=rail?0:clamp(c.h-1.85,0,1.95);
   const x=c.x-c.dz*lane,z=c.z+c.dx*lane;
   if(list.some(q=>!q.loose&&Math.hypot(q.x-x,q.z-z)<.4))continue;
   list.push({x,z,cost:c.d*.55+(rail&&right<-.4?1.6:0)})
  }
  rows.push({d,list})
 }
 let score=rows[0].list.map(c=>c.cost);const back=[];
 for(let i=1;i<rows.length;i++){
  const was=rows[i-1].list,step=rows[i].d-rows[i-1].d,next=[],from=[];
  for(const c of rows[i].list){
   let best=Infinity,k=0;
   was.forEach((w,j)=>{
    const s=score[j]+Math.abs(Math.hypot(c.x-w.x,c.z-w.z)-step)*1.5+(c.loose!==w.loose?5:0);
    if(s<best){best=s;k=j}
   });
   next.push(best+c.cost*.5);from.push(k)
  }
  score=next;back.push(from)
 }
 let k=score.indexOf(Math.min(...score));const out=[];
 for(let i=rows.length-1;i>=0;i--){const c=rows[i].list[k];out.unshift([c.x,c.z,rows[i].d,!c.loose]);if(i)k=back[i-1][k]}
 // Round the joints between map segments.
 return out.map((p,i)=>{
  const a=out[Math.max(0,i-1)],b=out[Math.min(out.length-1,i+1)];
  return i&&i<out.length-1?[(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4,p[2],p[3]]:p
 })
}
export function rightOfWay(city){
 const clear=clearance(city),paths=new WeakMap();
 function piece(path,i,rail){
  let all=paths.get(path);if(!all)paths.set(path,all=new Map());
  if(!all.has(i)){
   const last=end(path),a=Math.max(0,i*PIECE-LAP),b=Math.min(last,(i+1)*PIECE+LAP);
   all.set(i,match(path,a,b,clear,rail))
  }
  return all.get(i)
 }
 const pieces=path=>Math.max(1,Math.ceil(end(path)/PIECE));
 // Point on the matched track at a published distance. Blend across the laps.
 function at(path,d,rail){
  const last=end(path),n=pieces(path),q=clamp(d,0,last),i=clamp(Math.floor(q/PIECE),0,n-1);
  const sample=j=>{
   const t=piece(path,j,rail);let u=(q-t[0][2])/((t.at(-1)[2]-t[0][2])||1)*(t.length-1);
   const k=clamp(Math.floor(u),0,t.length-2),a=t[Math.max(0,k)],b=t[Math.min(t.length-1,k+1)];u=clamp(u-k,0,1);
   return {x:a[0]+(b[0]-a[0])*u,z:a[1]+(b[1]-a[1])*u,on:a[3]&&b[3]}
  };
  let p=sample(i);
  const into=q-i*PIECE,left=(i+1)*PIECE-q,other=into<LAP/2&&i?i-1:left<LAP/2&&i<n-1?i+1:-1;
  if(other>=0){const o=sample(other),w=.5-.5*Math.min(into,left)/(LAP/2)||0;const f=clamp(w,0,.5);p={x:p.x+(o.x-p.x)*f,z:p.z+(o.z-p.z)*f,on:p.on&&o.on}}
  if(d<0||d>last){const a=along(path,Math.max(0,q-3)),b=along(path,Math.min(last,q+3)),L=Math.hypot(b.x-a.x,b.z-a.z)||1,e=d-q;p.x+=(b.x-a.x)/L*e;p.z+=(b.z-a.z)/L*e}
  return p
 }
 // A view of the fleet for drawing. Observed positions are not modified: a fix
 // that is far from its street keeps its own coordinates.
 function settle(fleet,state,reach=state.dist*2.7+90){
  if(state.dist>2000)return fleet;
  const placed=[];
  const out=fleet.map(v=>{
   if(v.t.section||!v.t.path?.length||Math.hypot(v.x-state.x,v.z-state.z)>reach)return v;
   const kind=kindOf(v.t),rail=kind==='tram'||kind==='rail',track=d=>at(v.t.path,d,rail),p=track(v.d);
   if(!p.on||Math.hypot(p.x-v.x,p.z-v.z)>(rail?45:28))return v;
   const a=track(v.d-4),b=track(v.d+4);
   const w={...v,x:p.x,z:p.z,yaw:Math.atan2(b.x-a.x,b.z-a.z),track,kind};
   placed.push(w);return w
  });
  // Two readings on the same lane cannot share the same metres of street.
  placed.sort((a,b)=>String(a.t.uid).localeCompare(String(b.t.uid)));
  for(let i=1;i<placed.length;i++)for(let j=0;j<i;j++){
   const v=placed[i],w=placed[j];
   if(Math.cos(v.yaw-w.yaw)<.8)continue;
   const dx=v.x-w.x,dz=v.z-w.z,side=Math.abs(dx*Math.cos(w.yaw)-dz*Math.sin(w.yaw)),ahead=dx*Math.sin(w.yaw)+dz*Math.cos(w.yaw);
   const need=ahead>0?box[v.kind][1]+1.5:box[w.kind][1]+1.5;
   if(side>2.6||Math.abs(ahead)>=need)continue;
   const move=(ahead>0?1:-1)*(need-Math.abs(ahead)),d=v.d+move;
   if(Math.abs(move)>40||d<box[v.kind][1]||d>end(v.t.path))continue;
   const p=v.track(d),a=v.track(d-4),b=v.track(d+4);
   Object.assign(v,{x:p.x,z:p.z,d,yaw:Math.atan2(b.x-a.x,b.z-a.z),shifted:true})
  }
  return out
 }
 return {at,settle}
}
// Shelter beside the track or the kerb. Real tram platforms come first.
export const curbOf=(net,k)=>net.lines[k]?.op===0||k.startsWith('TG')?32:k==='A'||k==='B'||k.startsWith('BEI ')?18:7;
function footprint(s,length,wide){
 const si=Math.sin(s.yaw),co=Math.cos(s.yaw);
 return (x,z,r=0)=>{const dx=x-s.x,dz=z-s.z;return Math.abs(dx*si+dz*co)<length/2+r&&Math.abs(dx*co-dz*si)<wide/2+r}
}
export function shelterSpots(city,s,curb){
 const clear=clearance(city),make=(x,z,yaw,side,length,wide=2.86)=>{const p={...s,x,z,yaw,side,curb:length,wide};p.covers=footprint(p,length+1,wide);return p};
 const tram=curb===32;
 // Direction of travel next to a platform, and the side on which it lies.
 const facing=(x,z,yaw,name)=>{
  const c=clear.along(name,x,z,Math.sin(yaw),Math.cos(yaw),22,.6)[0];
  if(!c)return null;
  const a=Math.atan2(c.dx,c.dz);
  return {yaw:a,side:(x-c.x)*Math.cos(a)-(z-c.z)*Math.sin(a)>0?1:-1,d:c.d}
 };
 if(tram&&city.platforms){
  const real=city.platforms.filter(p=>Math.hypot(p.x-s.x,p.z-s.z)<34).map(p=>{
   const f=facing(p.x,p.z,p.yaw,'rail');if(!f)return null;
   const side=Math.cos(f.yaw-p.yaw)<0?-f.side:f.side,si=Math.sin(p.yaw),co=Math.cos(p.yaw),wide=Math.min(3.1,Math.max(2.5,p.wide));
   let length=Math.min(33,p.length);
   // Slide it away from the track until no edge enters the tram envelope.
   const tight=push=>{let m=Infinity;for(const u of [-.5,-.25,0,.25,.5])for(const w of [-.5,.5]){const e=side*push+w*wide;m=Math.min(m,clear.gap('rail',p.x+si*u*length+co*e,p.z+co*u*length-si*e))}return m};
   let push=0;
   for(const l of [length,26,20]){length=Math.min(length,l);for(push=0;push<2.6&&tight(push)<1.52;push+=.1);if(push<2.6)break}
   return make(p.x+co*side*push,p.z-si*side*push,p.yaw,side,length,wide)
  }).filter(Boolean);
  if(real.length)return real.sort((a,b)=>Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z)).slice(0,2)
 }
 const need={rail:2.95,road:1.42,wall:1.55};let best,score=Infinity;
 const near=facing(s.x,s.z,s.yaw,tram?'rail':'road'),yaw=near?near.yaw:s.yaw,dx=Math.sin(yaw),dz=Math.cos(yaw);
 const side0=near?near.side:s.side;
 for(const length of tram?[curb,24,18]:[curb,Math.min(curb,7)]){
  for(let f=-12;f<=12;f+=4)for(let r=-14;r<=14;r+=.5){
   const x=s.x+dx*f+dz*r,z=s.z+dz*f-dx*r;let cost=Math.abs(r)*.45+Math.abs(f)*.3+(curb-length)*.12;
   if(cost>=score)continue;
   for(const u of [-.5,-.25,0,.25,.5]){
    const X=x+dx*u*length,Z=z+dz*u*length;
    cost+=Math.max(0,need.rail-clear.gap('rail',X,Z))*30+Math.max(0,need.wall-clear.wall(X,Z))*9+Math.max(0,need.road-clear.gap('road',X,Z))*5;
    if(cost>=score)break
   }
   if(cost<score){score=cost;best={x,z,length}}
  }
  if(score<8)break
 }
 const f=facing(best.x,best.z,yaw,tram?'rail':'road');
 return [make(best.x,best.z,yaw,f?(Math.cos(f.yaw-yaw)<0?-f.side:f.side):side0,best.length)]
}
