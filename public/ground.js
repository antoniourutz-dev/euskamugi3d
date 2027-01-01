export const ground='#dae5c7',terrain=['','#a6d891','#70be85','#8cd47b','#4abaD3','#9ecfb1','#c4d2d4','#f6ecd6','#f7d693'];
export const size=15000,urbanGround='#ece2cd';
export function streetColor(w,close=false){
 if(close&&w>=4)return w>=8?'#748c98':'#819aa3';
 if(close&&w>0)return '#f4e3bf';
 return w===-2?'#838992':w<0?'#4abad3':w>=10?'#fff9e6':w>=6?'#fffcf5':w>=3?'#f5f5ee':'#e7e8df'
}
export const width=w=>w===-2?3:w<0?-w:w>=6?w+3:w+1;
// A shared spatial index bounds the work for each tile and for the WebGL fallback.
// Features have a single owner, even when they cross an entire neighbourhood.
const spatial=new WeakMap();
export function nearby(rows,x,z,r){
 if(!spatial.has(rows)){
  const grid=new Map();
  for(let i=0;i<rows.length;i++){
   const a=rows[i],key=Math.floor(a[1]/750)+','+Math.floor(a[2]/750);
   if(!grid.has(key))grid.set(key,{w:Infinity,n:Infinity,e:-Infinity,s:-Infinity,indices:[]});
   const box=grid.get(key);
   box.indices.push(i);
   for(let j=1;j<a.length;j+=2){
    box.w=Math.min(box.w,a[j]);box.n=Math.min(box.n,a[j+1]);
    box.e=Math.max(box.e,a[j]);box.s=Math.max(box.s,a[j+1])
   }
  }
  spatial.set(rows,[...grid.values()])
 }
 const ids=[];
 for(const a of spatial.get(rows)){
  if(a.w>x+r||a.e<x-r||a.n>z+r||a.s<z-r)continue;
  for(const i of a.indices)ids.push(i)
 }
 // Preserve the cartographic paint order.
 if(ids.length>rows.length*.65)return rows;
 return ids.sort((a,b)=>a-b).map(i=>rows[i])
}
export function terrainMap(city,res,ox=0,oz=0,span=size,existing){
 const detail=span<size;
 const street=span<350;
 const region=list=>detail&&(city.bounds||street)?nearby(list,ox,oz,span/2+180):list;
 // Rivers run below every street and footbridge.
 const rows=region(city.r),roads=[...rows.filter(a=>a[0]<0&&a[0]!==-2),...rows.filter(a=>a[0]>0||a[0]===-2)];
 function outside(a,margin=250){
  if(detail&&!a[0]&&margin===0)return boxOutside(a);
  if(!detail||Math.abs(a[1]-ox)<=span/2+margin&&Math.abs(a[2]-oz)<=span/2+margin)return false;
  if(!city.bounds&&!street)return a[0]!==4&&a.length<120;
  // Include long segments crossing this tile even if no vertex falls inside.
  return boxOutside(a,margin)
 }
 function boxOutside(a,margin=0){
  let w=Infinity,n=w,e=-w,s=e;
  for(let i=1;i<a.length;i+=2){w=Math.min(w,a[i]);n=Math.min(n,a[i+1]);e=Math.max(e,a[i]);s=Math.max(s,a[i+1])}
  return w>ox+span/2+margin||e<ox-span/2-margin||n>oz+span/2+margin||s<oz-span/2-margin
 }
 const c=existing||document.createElement('canvas');c.width=c.height=res;
 const ctx=c.getContext('2d',{alpha:false});
 ctx.fillStyle=ground;ctx.fillRect(0,0,res,res);
 ctx.translate(res/2,res/2);ctx.scale(res/span,res/span);ctx.translate(-ox,-oz);
 if(city.backdrop&&!street){
  const {map,x,z,width,height}=city.backdrop;
  ctx.drawImage(map,x,z,width,height)
 }
 function path(a,ox=0,oz=0){
  ctx.moveTo(a[1]+ox,a[2]+oz);
  for(let i=3;i<a.length;i+=2)ctx.lineTo(a[i]+ox,a[i+1]+oz);
 }
 // Paved ground below the built-up area, so parks and squares stand out.
 for(const rings of city.urban||[]){
  if(outside(rings[0],0))continue;
  ctx.beginPath();for(const r of rings){path(r);ctx.closePath()}
  ctx.fillStyle=urbanGround;ctx.fill('evenodd')
 }
 for(let a of region(city.a)){
  if(outside(a,750))continue;
  ctx.beginPath();path(a);ctx.closePath();ctx.fillStyle=terrain[a[0]];ctx.fill();
  if(a[0]===3){ctx.strokeStyle='#80ad80';ctx.lineWidth=1.5;ctx.stroke()}
 }
 if(street){
  // Separate curb and road passes to keep pavements out of intersections.
  ctx.lineJoin=ctx.lineCap='round';
  for(let pass=0;pass<4;pass++)for(const a of roads){
   const w=a[0];
   if(w===-2||outside(a,65))continue;
   if(w<4&&pass!==0||pass===3&&w<6)continue;
   ctx.beginPath();path(a);
   ctx.lineWidth=w<4?width(w):[width(w)+3.36,width(w)+.94,width(w),.162][pass];
   ctx.strokeStyle=w<4?streetColor(w,true):['#fff0ce','#b2bfb4',streetColor(w,true),'#ffefcc'][pass];
   if(pass===3)ctx.setLineDash([2.36,3.8]);
   ctx.stroke();ctx.setLineDash([])
  }
  for(const a of roads)if(a[0]===-2&&!outside(a,85)){
   ctx.beginPath();path(a);
   for(const [w,c,dash] of [[3.32,'#97a79e'],[2.73,'#748487',true],[1.83,'#445764'],[1.49,'#98a49f']]){
    ctx.lineWidth=w;ctx.strokeStyle=c;if(dash)ctx.setLineDash([.34,1.28]);ctx.stroke();ctx.setLineDash([])
   }
  }
  // Tiny pavers and grass tufts give the base the same scale as the vehicles.
  const X=Math.floor(ox-span/2),Z=Math.floor(oz-span/2);
  for(let i=X;i<X+span;i+=2)for(let j=Z;j<Z+span;j+=2){
   const k=Math.abs(Math.imul(i+1,17431)^Math.imul(j+1,90107));
   ctx.fillStyle=k%3===0?'#fffad337':'#305d6010';
   ctx.fillRect(i+(k%11)*.13,j+(k%7)*.21,k%5===0?.73:.24,.21)
  }
  return c
 }
 ctx.lineJoin=ctx.lineCap='round';
 for(let a of roads){
   if(outside(a,820))continue;
   let w=a[0];ctx.beginPath();path(a);
   if(detail&&w>=5){
    ctx.lineWidth=width(w)+3.6;ctx.strokeStyle='#ffedcd';ctx.stroke();
    ctx.lineWidth=width(w)+1.2;ctx.strokeStyle='#b9cec4';ctx.stroke();
   }
   ctx.lineWidth=width(w);ctx.strokeStyle=streetColor(w,span<=1200);ctx.stroke();
   if(w>=10||detail&&w>=6){ctx.lineWidth=detail?.26:1.1;ctx.strokeStyle=span<=1200?'#fff5ce':'#adbcc8';ctx.setLineDash(detail?[3,5]:[6,9]);ctx.stroke();ctx.setLineDash([])}
 }
 if(detail){
   for(let a of roads){
     if(outside(a,1200)||a[0]!==-2)continue;
     ctx.beginPath();path(a);
     ctx.lineWidth=3.35;ctx.strokeStyle='#2d343b';ctx.stroke();
     ctx.lineWidth=1.9;ctx.strokeStyle='#9dafbc';ctx.stroke();
     ctx.lineWidth=1.22;ctx.strokeStyle='#263646';ctx.stroke()
   }
 }
 for(let b of region(city.b)){
  if(outside(b))continue;
  const h=b[0];ctx.beginPath();path(b,h*.58,h*.8);ctx.closePath();
  ctx.fillStyle='rgba(24,43,54,.24)';ctx.fill();
  ctx.beginPath();path(b);ctx.closePath();ctx.strokeStyle='#899496';ctx.lineWidth=1.4;ctx.stroke()
 }
 return c
}
