// Two cached overhead textures with a perspective lookup per scanline.
// Expensive curves, islands and lane paint are rasterised only when leaving
// a neighbourhood. No image tiles, scene downloads or DOM in the frame loop.
import {offset} from './driving.js';
const terrain=['','#86a973','#779c68','#78a878','#468eaa','#bab7a8','#d6cdb9'];
function vicinity(atlas,p,half){
 return {ways:atlas.ways.around(p,half+16),edges:atlas.tracks.around(p,half+8),
  crossings:atlas.crossings.around(p,half+5),trees:atlas.props.around(p,half+4)}
}
export function tile({ways,edges,crossings,trees},p,size,scale,color){
 const cv=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(size,size):document.createElement('canvas');
 if(cv.width!==size)cv.width=size;
 if(cv.height!==size)cv.height=size;
 const c=cv.getContext('2d',{alpha:false,willReadFrequently:true});
 const ox=Math.round(p.x),oz=Math.round(p.z);
 c.fillStyle=color('#b9b6aa');c.fillRect(0,0,size,size);
 c.translate(size/2,size/2);c.scale(scale,scale);c.translate(-ox,-oz);
 c.lineJoin='round';c.lineCap='round';
 const path=v=>{c.beginPath();for(const t of v)c.lineTo(t.x,t.z)};
 const paint=(v,col,w)=>{
  path(v);if(w){c.lineWidth=w;c.strokeStyle=color(col);c.stroke()}
  else{c.closePath();c.fillStyle=color(col);c.fill()}
 };
 const band=(edge,r,l,col,start=0,end=edge.len)=>{
   paint([offset(edge,r,start),offset(edge,l,start),offset(edge,l,end),offset(edge,r,end)],col)
 };
 for(const a of ways)if(a.k>=10)paint(a.pts,a.k===10?'#d5cbb7':terrain[a.k-10]||'#b9b6aa');
 const roads=ways.filter(o=>o.k<=2),tracks=ways.filter(o=>o.k===3||o.k===7);
 for(const a of ways){
  if(a.k===5||a.k===6)paint(a.pts,a.k===5?'#ded2ba':'#cfc9b5',a.w);
  if(a.k===4)paint(a.pts,'#e1ddc9',a.w+.42)
 }
 for(const a of roads)paint(a.pts,'#cecaba',a.w+(a.flags&2?1.8:5.2));
 for(const a of tracks){
  const center=a.pts[a.pts.length>>1];
  const paved=a.k===3&&center.x>-475&&center.x<615&&center.z>65&&center.z<815;
  paint(a.pts,a.k===7?'#847963':paved?'#afa99c':'#88a16a',a.k===7?4.1:3.74);
  paint(a.pts,a.k===7?'#766957':paved?'#a29e94':'#7b975d',2.55)
 }
 for(const a of ways)if(a.k===4){
  paint(a.pts,'#aa6151',a.w);c.setLineDash([1.37,2]);paint(a.pts,'#f1e2c7',.085);c.setLineDash([])
 }
 for(const a of roads)paint(a.pts,'#7c807c',a.w+.58);
 for(const a of roads)paint(a.pts,'#e1dfd1',a.w+.32);
 for(const a of roads)paint(a.pts,a.k===2?'#956960':a.flags&4?'#99948c':a.flags&2?'#858682':'#59616a',a.w);
 // Marked lanes follow each carriageway, including one-way roundabouts.
 for(const a of roads){
   if(a.lanes===2&&!(a.flags&4)){
    if(a.flags&1)c.setLineDash([3.3,4.6]);
    paint(a.pts,'#e0dfd1',a.k===2?.14:.112);c.setLineDash([])
   }
 }

 for(const e of edges){
  const a=e.o;
  if(a.k!==1||a.flags&6)continue;
  if(a.lanes>=3){
   for(let j=1;j<a.lanes;j++){
    const r=a.w*(j/a.lanes-.5);
    for(let d=Math.floor(e.start/7)*7-e.start;d<e.len;d+=7)if(d+3>0)band(e,r-.06,r+.06,'#e8e4d7',Math.max(0,d),Math.min(e.len,d+3))
   }
  }
  if(a.flags&16)band(e,a.w/2-3.1,a.w/2,'#946553')
 }
 for(const site of crossings){
  const w=site.span/2;
  if(site.tram){band(site,-w,w,'#c7c1af',-1.6,1.6);continue}
  band(site,-w,w,'#555d66',-2.15,2.15);
  for(let r=-w+.25;r<w-.32;r+=.89)band(site,r,Math.min(w,r+.46),'#f0efdf',-1.85,1.85);
  band(site,site.o.flags&1?-w+.18:0,w-.18,'#e8e3d6',-3.5,-3.22);
  for(let side of [-1,1])band(site,side*(w+.07),side*(w+.59),'#d7b16b',-1.42,1.42)
 }
 for(const a of ways)if(a.k===8||a.k===9){
   paint(a.pts,'#656c70',.38);paint(a.pts,'#e7b958',.23);paint(a.pts,'#e0d9c8')
 }
 // Shallow shadows from mapped trees, tram platforms and street furniture.
 c.fillStyle='#15303c25';c.beginPath();
 for(const t of trees){
  if(t.kind!=='tree')continue;
  c.moveTo(t.x+1.6,t.z+.7);c.ellipse(t.x-1,t.z+.7,2.6,1.98,-.38,0,Math.PI*2)
 }
 c.fill();
 if(scale<2)for(const a of tracks){
  const rail=a.k===7?.83:.5;
  for(let sign of [-1,1]){
    const v=a.pts.map((point,i)=>{
     const b=a.pts[i+1]||point,l=a.pts[i-1]||point,dx=b.x-l.x,dz=b.z-l.z;
     const r=rail*sign/(Math.hypot(dx,dz)||1);
     return {x:point.x-r*dz,z:point.z+r*dx}
    });
    paint(v,'#30363a',.26);paint(v,'#a5a9a7',.127)
  }
 }
 return {ox,oz,scale,size,buf:new Uint32Array(c.getImageData(0,0,size,size).data.buffer)}
}
export function pavement(ctx,atlas){
 let prev,img,buf,worker,disposed=false;
 const layers=[{},{}];
 const disable=()=>{worker?.terminate();worker=null};
 if(typeof Worker==='function'&&typeof OffscreenCanvas!=='undefined'){
  try{
   worker=new Worker(new URL('./paving-worker.js',import.meta.url),{type:'module'});
   worker.onerror=disable;
   worker.onmessage=({data:{index,next,palette}})=>{
    const state=layers[index];state.pending=false;
    if(prev===palette)state.ready=next
   }
  }catch{disable()}
 }
 const distance=(t,p)=>Math.max(Math.abs(p.x-t.ox),Math.abs(p.z-t.oz));
 function section(index,p,future,low,palette,color,sun){
   const state=layers[index],size=index?(low?600:900):(low?840:1344);
   const scale=index?(low?.8:1.2):(low?5:8),half=size/scale/2;
   const limit=index?69:42;
   if(palette!==prev){state.current=null;state.ready=null}
   if(state.ready&&distance(state.ready,p)<limit-9){
     state.current=state.ready;state.ready=null
   }
   if(!state.current||distance(state.current,p)>limit){
    state.current=tile(vicinity(atlas,p,half),p,size,scale,color);state.ready=null
   }
   if(worker&&!state.pending&&distance(state.current,p)>(index?43:23)&&distance(state.current,future)>distance(state.current,p)){
    state.pending=true;
    const queue=globalThis.requestIdleCallback||((fn)=>setTimeout(fn,0));
    queue(()=>{
     if(!worker||disposed||palette!==prev){state.pending=false;return}
     const region=vicinity(atlas,future,half);
     worker.postMessage({region,center:future,index,palette,size,scale,light:sun.light,gold:sun.gold})
    },{timeout:170})
   }
   return state.current
 }
 function paint({origin:p,future=p,w,h,cx,cy,eye,f,rx,rz,fx,fz,color,fog,night,low,sun}){
   const palette=color('#59616a')+low;
   const near=section(0,p,future,low,palette,color,sun);
   const far=section(1,p,future,low,palette,color,sun);
   prev=palette;
   const start=Math.ceil(cy+eye*f/(low?150:221)),n=Math.min(h-start,Math.ceil(h*.381));
   if(!img||img.width!==w||img.height!==n){img=ctx.createImageData(w,n);buf=new Uint32Array(img.data.buffer)}
   for(let j=0;j<n;j++){
    const depth=eye*f/(start+j-cy),sx=depth/f;
    const t=depth<29?near:far,src=t.buf,L=t.size;
    const u=sx*rx*t.scale,v=sx*rz*t.scale;
    let a=(p.x+depth*fx-t.ox)*t.scale+L/2-.5-cx*u,b=(p.z+depth*fz-t.oz)*t.scale+L/2-.5-cx*v;
    // Bilinear kerbs and paint nearby. Distant texture samples already
    // cover less than a pixel vertically; avoid four reads on small devices.
    if(low&&depth>15){
     for(let i=j*w,end=i+w;i<end;i++,a+=u,b+=v)buf[i]=src[(b|0)*L+(a|0)]
     continue
    }
    for(let i=j*w,end=i+w;i<end;i++,a+=u,b+=v){
     const x=a|0,y=b|0,k=y*L+x,s=((a-x)*16)|0,t=((b-y)*16)|0;
     const a0=src[k],a1=src[k+1],b0=src[k+L],b1=src[k+L+1];
     const l=(16-s)*(16-t),m=s*(16-t),n=(16-s)*t,o=s*t;
     const rb=(a0&0xff00ff)*l+(a1&0xff00ff)*m+(b0&0xff00ff)*n+(b1&0xff00ff)*o;
     const g=(a0&0xff00)*l+(a1&0xff00)*m+(b0&0xff00)*n+(b1&0xff00)*o;
     buf[i]=0xff000000|((rb>>>8)&0xff00ff)|((g>>>8)&0xff00)
    }
   }
   ctx.putImageData(img,0,start);
   const g=ctx.createLinearGradient(0,start,0,cy+eye*f/42);
   g.addColorStop(0,fog+'cb');g.addColorStop(.4,fog+'36');g.addColorStop(1,fog+'00');
   ctx.fillStyle=g;ctx.fillRect(0,start,w,eye*f/42+1);
   if(night>.2){
    const glow=ctx.createRadialGradient(cx,cy+h*.21,3,cx,cy+h*.26,h*.39);
    glow.addColorStop(0,'#ffecbd56');glow.addColorStop(1,'#ffecbd00');
    ctx.fillStyle=glow;ctx.fillRect(0,cy,w,h-cy)
   }
 }
 paint.dispose=()=>{disposed=true;disable()};
 return paint
}
