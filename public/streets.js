// Geometric data is in map metres. Keep the GTFS curvilinear distance as
// the common clock for the guide, the stop list and the live trip.
import {clamp} from './network.js';
import {offset} from './driving.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const block=x=>Math.floor(x/80);
function decode(arr,start=0,unit=.1){
 const points=[];let x=0,z=0;
 for(let i=start;i<arr.length;i+=2){
  x+=arr[i];z+=arr[i+1];points.push({x:x*unit,z:z*unit})
 }
 return points
}
export function localPath(t,data){
 const orig=t.path,m=orig[orig.length>>1];
 const sig=[orig.length,...[orig[0][0],orig[0][1],orig.at(-1)[2],m[0],m[1]].map(n=>Math.round(n*10))].join();
 let n=t.pi;
 if(data?.signature[n]?.join()!==sig)n=data?.signature.findIndex(v=>v.join()===sig);
 const ref=data?.paths[n],saved=typeof ref==='number'?data.paths[ref]:ref;
 if(!saved)return orig;
 const [start,legs,packed]=saved,pts=decode(packed);
 let last=0,d=start*.1;
 const path=[[pts[0].x,pts[0].z,d]];
 for(let i=0;i<legs.length;i+=3){
  const next=legs[i+1],end=legs[i]*.1;
  let length=0;
  for(let j=last+1;j<=next;j++){
   length+=dist(pts[j-1],pts[j]);pts[j].s=length
  }
  for(let j=last+1;j<=next;j++){
   const p=pts[j];path.push([p.x,p.z,d+(end-d)*p.s/length])
  }
  last=next;d=end
 }
 // The endpoints of short workings need not coincide with a shape's limits.
 if(path.length<2||d<t.points.at(-1)[1]-1||path[0][2]>t.points[0][1]+1)return orig;
 path[0][2]=0;path.at(-1)[2]=orig.at(-1)[2];
 return path
}
function geometry(pts,k,w=0,lanes=0,flags=0,name=''){
 let x=0,z=0,x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
 for(const p of pts){
  x+=p.x;z+=p.z;x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z)
 }
 return {pts,k,w,lanes,flags,name,x:x/pts.length,z:z/pts.length,x0,z0,x1,z1}
}
function collection(){
 const grid=new Map();
 function add(o){
  for(let i=block(o.x0??o.x);i<=block(o.x1??o.x);i++)for(let j=block(o.z0??o.z);j<=block(o.z1??o.z);j++){
   const key=i*10000+j;if(!grid.has(key))grid.set(key,[]);
   grid.get(key).push(o)
  }
  return o
 }
 let epoch=0;
 function around(p,r){
  const result=[];epoch++;
  for(let i=block(p.x-r);i<=block(p.x+r);i++)for(let j=block(p.z-r);j<=block(p.z+r);j++){
   const cell=grid.get(i*10000+j);if(!cell)continue;
   for(const o of cell){
    if(o.seen===epoch)continue;
    o.seen=epoch;
    if((o.x1??o.x)<p.x-r||(o.x0??o.x)>p.x+r||(o.z1??o.z)<p.z-r||(o.z0??o.z)>p.z+r)continue;
    result.push(o)
   }
  }
  return result
 }
 return {add,around}
}
function nearest(ways,p,accept,limit=32,heading=null){
 let best,score=limit;
 for(const o of ways){
  if(!accept(o))continue;
  for(let i=1;i<o.pts.length;i++){
   const a=o.pts[i-1],b=o.pts[i],l=dist(a,b);if(l<.05)continue;
   const dx=(b.x-a.x)/l,dz=(b.z-a.z)/l;
   const u=clamp((p.x-a.x)*dx+(p.z-a.z)*dz,0,l),x=a.x+u*dx,z=a.z+u*dz;
   const gap=Math.hypot(x-p.x,z-p.z),cost=gap+(heading?9*(1-Math.abs(heading.dx*dx+heading.dz*dz)):0);
   if(cost<score){score=cost;best={x,z,dx,dz,o,gap}}
  }
 }
 return best
}
function platform(o){
 const ring=o.pts.slice(0,-1);
 let a=ring[0],b=ring[1],max=0;
 for(let i=1;i<o.pts.length;i++){
  const p=o.pts[i-1],q=o.pts[i],l=dist(p,q);
  if(l>max){a=p;b=q;max=l}
 }
 if(!max)return;
 const dx=(b.x-a.x)/max,dz=(b.z-a.z)/max;
 const U=ring.map(p=>p.x*dx+p.z*dz),V=ring.map(p=>-p.x*dz+p.z*dx);
 const u=(Math.max(...U)+Math.min(...U))/2,v=(Math.max(...V)+Math.min(...V))/2;
 return {x:u*dx-v*dz,z:u*dz+v*dx,dx,dz,length:Math.max(...U)-Math.min(...U),width:Math.max(...V)-Math.min(...V),tram:o.k===8}
}
export function streetAtlas(city,data){
 if(data.version!==22||data.levels.length!==(city.footprints||city.b).length)throw Error('Cartografía incompatible');
 const ways=collection(),props=collection(),places=collection(),signs=collection(),platforms=[],stops=[];
 const gaps=data.gaps.map(([h,...xy])=>[h*3.07+.83,...decode(xy).flatMap(p=>[p.x,p.z])]);
 const heights=new WeakMap(),segments=[],streetFurniture=[],plants=decode(data.trees,0,.5);
 (city.footprints||city.b).forEach((b,i)=>{if(data.levels[i])heights.set(b,data.levels[i])});
 for(const a of city.a){
  if(a[0]===5||a[0]===7)continue;
  const pts=[];for(let i=1;i<a.length;i+=2)pts.push({x:a[i],z:a[i+1]});
  ways.add(geometry(pts,a[0]+10))
 }
 for(const r of data.roads){
  const [k,w,n,flags,name]=r;
  const o=ways.add(geometry(decode(r,5),k,w*.1,n,flags,data.names[name]));
  if(k===8||k===9){const p=platform(o);if(p)platforms.push(p)}
  if(k===1||k===3||k===7){
   o.len=0;
   for(let j=1;j<o.pts.length;j++){
    const a=o.pts[j-1],b=o.pts[j],len=dist(a,b);
    if(len<.1)continue;
    const edge={x:a.x,z:a.z,dx:(b.x-a.x)/len,dz:(b.z-a.z)/len,len,start:o.len,o};
    o.len+=len;segments.push(edge)
   }
  }
 }
 let id=1;
 for(const [k,x,z,info] of data.props){
  const p={x:x/10,z:z/10,info,id:id++};
  if(k===5){stops.push(p);continue}
  if(k<4){
   const around=ways.around(p,13),match=nearest(around,p,o=>k===3?o.k===3:o.k<=2,8);
   if(!match)continue;
   const {dx,dz,o}=match;
   if(k!==2&&!(info&2))streetFurniture.push({...match,id:p.id,span:o.w,tram:k===3});
   if(k===2||info&1){
    const pos=offset(match,o.w/2+.63,k===2?0:-2.75);
    if(!props.around(pos,3).some(q=>q.kind==='signal'))props.add({...pos,id:p.id,kind:'signal',dx,dz});
    const cross=nearest(around,p,a=>a.name&&a.name!==o.name&&a.k<=2,11);
    if(cross&&!signs.around(p,22).length)signs.add({...pos,dx,dz,kind:'street',name:cross.o.name,id:p.id})
   }
  }else props.add({...p,kind:k===4?'pole':k===6?'bench':'bike'})
 }
 for(const p of plants)props.add({...p,id:id++,kind:'tree'});
 for(const [x,z,name,pharmacy] of data.shops)places.add({x:x/10,z:z/10,name,pharmacy});
 const tracks=collection(),crossings=collection();
 for(const s of segments)tracks.add(Object.assign(s,{x0:Math.min(s.x,s.x+s.len*s.dx),x1:Math.max(s.x,s.x+s.len*s.dx),z0:Math.min(s.z,s.z+s.len*s.dz),z1:Math.max(s.z,s.z+s.len*s.dz)}));
 for(const c of streetFurniture)crossings.add(c);
 function street(p){
   return nearest(ways.around(p,38),p,o=>o.name&&(o.k<=2||o.k===5)&&!(o.flags&2),38,p)?.o.name||''
 }
 function station(s,route,tram){
  const p=route.at(s.d),angle=q=>(q.x-p.x)*(-p.dz)+(q.z-p.z)*p.dx;
  let pl,post,best=tram?34:24,limit=22;
  for(const a of platforms){
   if(a.tram!==tram)continue;
   const along=(a.x-p.x)*p.dx+(a.z-p.z)*p.dz;
   const score=Math.hypot(Math.max(0,Math.abs(along)-a.length*.45),angle(a))+(angle(a)<-1?6:0)+Math.abs(1-Math.abs(a.dx*p.dx+a.dz*p.dz))*18;
   if(score<best){pl=a;best=score}
  }
  if(!tram)for(const a of stops){
   const score=dist(p,a)+(angle(a)<-1?8:0);
   if(score<limit){post=a;limit=score}
  }
  let pos=pl||post||offset(p,3.15);
  if(pl&&!tram&&post){
    const shift=(post.x-pl.x)*pl.dx+(post.z-pl.z)*pl.dz;
    pos=offset(pl,0,clamp(shift,-pl.length*.5+3,pl.length*.5-3))
  }
  const side=angle(pos)<-.9?-1:1;
  const orient=pl&&pl.dx*p.dx+pl.dz*p.dz<0?-1:1;
  const loc={x:pos.x,z:pos.z,dx:pl?pl.dx*orient:p.dx,dz:pl?pl.dz*orient:p.dz};
  const outward=Math.max(0,2.77-Math.abs(angle(loc)));
  if(!pl&&outward)Object.assign(loc,offset(loc,side*outward));
  return {loc,side,pl,post,covered:tram||((post?.info&3)!==2&&!!(pl||post?.info&1)),bench:tram||!!(post?.info&4)||!!pl,tram}
 }
 return {data,gaps,ways,props,places,signs,heights,tracks,crossings,station,street,stops,platforms,
   landmarks:data.places.map(([x,z,name])=>({x:x/10,z:z/10,name}))}
}
