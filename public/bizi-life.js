import {nearby,width} from './ground.js';
import {along} from './network.js';
import {clearance,room} from './clearance.js';
import {planted} from './trees.js';
const darkBeam='#174459';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const limit=(v,min,max)=>Math.min(max,Math.max(min,v));
export function inside(p,b){
 let hit=false;
 for(let i=1,j=b.length-2;i<b.length;j=i,i+=2){
  if((b[i+1]>p.z)!==(b[j+1]>p.z)&&p.x<(b[j]-b[i])*(p.z-b[i+1])/(b[j+1]-b[i+1])+b[i])hit=!hit
 }
 return hit
}
export function localRows(rows,x,z,r){
 const list=[];
 for(const a of nearby(rows,x,z,r)){
  let w=Infinity,n=w,e=-w,s=e;
  for(let i=1;i<a.length;i+=2){
   w=Math.min(a[i],w);n=Math.min(a[i+1],n);e=Math.max(a[i],e);s=Math.max(a[i+1],s)
  }
  if(e<x-r||w>x+r||n>z+r||s<z-r)continue;
  list.push({a,w,n,e,s})
 }
 return list
}
// The seed and anchor of each object are fixed in map metres. Panning never
// re-rolls a street, even when it crosses a spatial-index boundary.
// Nothing is placed on rails, carriageways, water, walls or a mapped tree.
export function pavement(city,x,z,r=153){
 const clear=clearance(city),tree=planted(city),roads=localRows(city.r,x,z,r+20),rows=[],edges=[];
 for(const {a} of roads){
  if(a[0]<1)continue;
  for(let i=3;i<a.length;i+=2){
   const X=a[i-2],Z=a[i-1],dx=a[i]-X,dz=a[i+1]-Z,len=Math.hypot(dx,dz);
   if(len<2)continue;
   const start=((x-X)*dx+(z-Z)*dz)/len;
   if(Math.hypot(X+dx*limit(start,0,len)/len-x,Z+dz*limit(start,0,len)/len-z)>r+12)continue;
   edges.push({X,Z,dx:dx/len,dz:dz/len,len,start,span:width(a[0])*.5,walk:a[0]<4})
  }
 }
 const fits=(p,kind)=>clear.free(p.x,p.z,room[kind])&&!tree(p.x,p.z,kind==='person'?0:kind==='tree'?2.6:.8);
 for(const {X,Z,dx,dz,len,start,span,walk} of edges){
  const yaw=Math.atan2(dx,dz);
  if(len<9||walk&&len<18)continue;
  const seed=Math.abs(Math.round(X*31+Z*67))%991;
  const interval=walk?19:14,step=Math.max(1,Math.round(len/interval)),part=len/step;
  for(let j=Math.max(0,Math.floor((start-r)/part));j<Math.min(step,Math.ceil((start+r)/part));j++){
   const k=seed+j*13,side=k%2?1:-1,d=(j+.5)*part;
   const at=(u,off)=>({x:X+dx*u+dz*off,z:Z+dz*u-dx*off,yaw});
   const off=walk?side*(span*.58):side*(span+1.32);
   const p=at(d,off);
   if(Math.hypot(p.x-x,p.z-z)>r)continue;
   if(fits(p,'person')){
    // Each walker keeps to the stretch that stays clear in both directions.
    const most=Math.min(part-2.2,11),reach=dir=>{let f=0;while(f+.7<=most&&d+dir*(f+.7)>.3&&d+dir*(f+.7)<len-.3&&fits(at(d+dir*(f+.7),off),'person'))f+=.7;return f};
    const ahead=reach(1),back=reach(-1);
    rows.push({...p,k,kind:'person',dx,dz,from:-back,range:ahead+back>2?ahead+back:0})
   }
   if(walk)continue;
   const kind=['tree','lamp','tree','shrub','tree','bench','lamp'][k%7],a=at(d,-side*(span+.84));
   if(fits(a,kind))rows.push({...a,k,kind})
  }
 }
 return rows
}
// There and back along the free stretch, with a pause to turn round at each end.
export function stroll(p,phase){
 const {k,range}=p;if(!range)return {x:p.x,z:p.z,yaw:p.yaw+(k%4)*1.57+Math.sin(phase*.5+k)*.25,stride:0};
 const speed=.92+k%5*.07,walk=range/speed,rest=1.5+k%3*.7,cycle=2*(walk+rest),t=(phase+k*3.7)%cycle,back=t>=walk+rest,u=back?t-walk-rest:t;
 const moving=u<walk,f=p.from+(moving?u*speed:range)*(back?-1:1)+(back?range:0);
 const turning=moving?0:limit((u-walk)/rest*1.6-.3,0,1),yaw=p.yaw+(back?Math.PI:0)+turning*turning*(3-2*turning)*Math.PI;
 return {x:p.x+p.dx*f,z:p.z+p.dz*f,yaw,stride:moving?Math.round(Math.sin(phase*7+k)):0}
}
// On streets shared with vehicles, people step aside before one reaches them.
export function giveWay(q,cars,free){
 for(const c of cars){
  const dx=q.x-c.x,dz=q.z-c.z,si=Math.sin(c.yaw),co=Math.cos(c.yaw),ahead=dx*si+dz*co,side=dx*co-dz*si,half=c.length/2;
  if(Math.abs(side)>=2.25||ahead>half+9||ahead<-half-2)continue;
  const w=limit(ahead>0?(half+9-ahead)/6.5:(ahead+half+2)/2,0,1),s=side+((side<0?-1:1)*2.25-side)*w;
  const x=c.x+si*ahead+co*s,z=c.z+co*ahead-si*s;
  if(!free(x,z))return w<.35?q:null;
  q={...q,x,z}
 }
 return q
}

export function streetLife(city){
 let centre,rows=[];
 const clear=city&&clearance(city),space={wall:.3,rail:1.9};
 return function life(state,{pedestrian,box,beam,part,shade,set,inView,phase,night,fleet,stations,cars=[]}){
  if(!city)return;
  if(!centre||dist(centre,state)>39){centre={x:state.x,z:state.z};rows=pavement(city,state.x,state.z)}
  const r=Math.min(state.dist*1.72+28,110),near=state.dist<196;
  const visible=rows.filter(p=>dist(p,state)<r&&inView(p,9)).sort((a,b)=>dist(a,state)-dist(b,state));
  const occludes=p=>{
   const yaw=state.yaw*Math.PI/180,dx=p.x-state.x,dz=p.z-state.z;
   return Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))<11&&dx*Math.sin(yaw)+dz*Math.cos(yaw)>1&&Math.hypot(dx,dz)<20
  };
  // Clear a narrow strip at rails and shelters, including underground
  // sections rendered in cutaway. Leave the rest of the city untouched.
  const guide=fleet.find(v=>v.t.section&&dist(v,state)<110);
  const occupiedByGuide=[];
  if(guide)for(let f=-83;f<=53;f+=2)occupiedByGuide.push(along(guide.t.path,guide.d+f));
  const tooClose=(p,r)=>occupiedByGuide.some(a=>(a.x-p.x)**2+(a.z-p.z)**2<r*r);
  let people=0,objects=0;
  const occupied=[];
  for(const p of visible){
   const {k}=p;
   if(p.kind==='person'){
    if(people>=(near?31:16))continue;
    const q=giveWay(stroll(p,phase),cars,(x,z)=>clear.free(x,z,space));
    if(!q||tooClose(q,guide?.t.section?6.3:2.41)||stations.some(s=>s.covers(q.x,q.z,.35))||occupied.some(a=>dist(a,q)<.8))continue;
    occupied.push(q);people++;
    pedestrian(q,k%8,q.stride,1.22+.041*(k%5));continue
   }
   if(objects++>=88||occludes(p)||tooClose(p,guide?.t.section?7.4:3.47)||stations.some(s=>s.covers(p.x,p.z,p.kind==='tree'?1.7:1)))continue;
   set(p);
   if(p.kind==='tree'){
    const a=1.03+k%4*.11;
    part(shade,3.8*a,.028,3.74*a,.025,-.67,'#22584b',.86);
    part(shade,2.4,.03,2.47,.038,0,'#1d4b39');
    box(1.82,.21,1.82,.125,0,'#efe0b0');box(1.64,.18,1.64,.232,0,'#67af5b');
    box(.52,3.06*a,.54,1.65*a,0,'#985127');box(.29,1.92*a,.16,1.46*a,.235,'#cb7640');
    box(2.96*a,1.72*a,2.94*a,3.47*a,0,k%2?'#0c9d6d':'#3aa34f');
    box(2.65*a,1.57*a,2.57*a,4.52*a,.08,k%2?'#40c663':'#7ad746',-.1);
    box(1.71*a,.77*a,1.77*a,5.49*a,-.09,k%2?'#99e245':'#a0e73f',.09);
    if(near){
     box(1.43*a,1.14*a,1.37*a,3.76*a,-.63*a,'#31ba77',1.04*a);
     box(.77*a,.71*a,.93*a,4.71*a,1.01*a,'#89e23e',-.87*a)
    }
   }else if(p.kind==='lamp'){
    box(.62,.67,.62,.34,0,'#294c61');box(.228,4.35,.228,2.46,0,'#285566');
    box(.76,.19,.76,4.49,0,'#234060');beam(.55,.69,.55,4.92,0,night>.2?'#ffcd5c':'#fff4bd');
    box(.84,.24,.84,5.32,0,'#19586d');box(.45,.22,.45,5.51,0,'#308181')
   }else if(p.kind==='shrub'){
    box(1.37,.6,3,.32,0,'#fff1c8');
    for(let i=-1;i<=1;i++){
     box(1.15,.84,.99,.83,i,'#149555');
     box(.87,.41,.8,1.28,i,'#70cf46');
     box(.315,.25,.35,1.54,i,k%2?'#f65055':'#ffc83a',i*.25)
    }
   }else{
    for(const f of [-1,1])box(.64,.62,.23,.33,f,'#255162');
    box(.78,.173,2.73,.694,0,'#dc7a3b');box(.2,.62,2.73,.998,0,'#ffb051',.335)
   }
  }
  // Real track centreline, including sections below ground in this schematic view.
  const seen=new Set();
  for(const v of fleet){
   if(v.t.op||seen.has(v.t.path)||dist(v,state)>115||seen.size>=4)continue;
   const path=v.t.path;
   seen.add(path);
   const start=Math.max(0,Math.floor((v.d-120)/2)*2),end=Math.min(path.at(-1)[2],v.d+99);
   const rail=d=>v.track?v.track(d):along(path,d);
   let a=rail(start);
   for(let d=start+2;d<=end;d+=2){
    const b=rail(d),p={x:(a.x+b.x)/2,z:(a.z+b.z)/2,yaw:Math.atan2(b.x-a.x,b.z-a.z)};
    // Rails already painted on the ground need no second track.
    if(!b.on&&inView(p,2)){
     set(p);
     if(v.t.section){
      const offset=d-v.t.guideStop;
      const color=v.t.operator==='metro_bilbao'?'#ff4a38':'#1c89d6';
      // A section through a below-ground alignment, with platform edges,
      // lit wall ribs and a separate bed for the track.
      box(11.9,.05,2.16,-.007,0,'#2e4b5c');
      for(const side of [-1,1]){
       box(3.71,.258,2.15,.128,0,'#608497',4.01*side);
       box(3.55,.18,2.13,.286,0,'#cadfdb',4.01*side);
       box(.254,.105,2.16,.41,0,'#ffd43f',2.52*side);
       box(.42,.742,2.18,.542,0,'#123b53',side*5.96);
       box(.48,.16,2.19,.979,0,color,side*5.96)
      }
      if(Math.abs(offset)<44){
       box(.36,3.8,2.19,2.29,0,'#5e8491',-5.87);
       box(.4,2.51,2.2,2.61,0,'#b3d2db',-5.84);
       box(.43,.58,2.23,2.651,0,color,-5.785);
       box(1.39,.38,2.26,4.231,0,darkBeam,-5.53);
       beam(.29,.146,1.81,4.04,0,'#fff5b2',-5.07);
       if(d%8===0){
        box(.55,3.96,.55,2.21,0,darkBeam,-5.58);
        box(.73,.46,.78,.57,0,'#ffb32f',-5.58)
       }
       if(d%6===0){
        const index=Math.floor(d/6)%8;
        const side=index%3?1:-1;
        pedestrian({x:p.x+side*4.11*Math.cos(p.yaw),z:p.z-side*4.11*Math.sin(p.yaw),yaw:p.yaw-side*1.23},index,0,1.41,.38);
        set(p)
       }
      }
     }
     box(3.21,.04,2.1,.009,0,'#869996');
     box(2.89,.054,.36,.045,0,'#546771');
     for(const side of [-.838,.838])box(.132,.126,2.11,.102,0,'#324251',side)
    }
    a=b
   }
  }
 }
}
