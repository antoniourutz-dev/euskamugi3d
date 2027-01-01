// Street names laid along their own axis. Anchors are fixed in map metres, so a
// name stays on its street while the map pans, tilts or turns.
const INK='#1d4052',HALO='rgba(255,252,243,.94)',NIGHT='#eaf4f8',DARK='rgba(10,26,42,.9)';
const square=/^(plaza|plazuela|plazoleta|glorieta|rotonda)\b|\b(plaza|plazatxoa|biribilgunea|enparantza)$/i;
// Wide streets are named first. Lanes and paths wait until the map is closer.
const reveal=rank=>rank>=14?.16:rank>=12?.2:rank>=10?.27:rank>=8?.4:rank>=6?.62:rank>=5?.78:rank>=3?1:1.35;

export function prepareStreets(data,origin={x:0,z:0}){
 const rows=[],grid=new Map();
 for(const [name,other,rank,strokes] of data.streets){
  const isSquare=square.test(name);
  for(const [n,stroke] of strokes.entries()){
   const pts=[];let x=-origin.x,z=-origin.z,d=0;
   for(let i=0;i<stroke.length;i+=2){
    const u=x+stroke[i],v=z+stroke[i+1];
    if(pts.length)d+=Math.hypot(u-x,v-z);
    x=u;z=v;pts.push([x,z,d])
   }
   if(d<24)continue;
   const row={name,other,rank,pts,len:d,square:isSquare};
   if(isSquare){
    if(n)continue;
    let a=Infinity,b=a,c=-a,e=-a;
    for(const s of strokes){let X=-origin.x,Z=-origin.z;for(let i=0;i<s.length;i+=2){X+=s[i];Z+=s[i+1];a=Math.min(a,X);c=Math.max(c,X);b=Math.min(b,Z);e=Math.max(e,Z)}}
    row.centre=[(a+c)/2,(b+e)/2]
   }
   rows.push(row);
   const cells=new Set(pts.map(p=>key(p[0],p[1])));
   for(const k of cells){if(!grid.has(k))grid.set(k,[]);grid.get(k).push(row)}
  }
 }
 return {rows,grid}
}
const CELL=400,key=(x,z)=>Math.floor(x/CELL)*100000+Math.floor(z/CELL);
function pointAt(pts,d){
 let a=0,b=pts.length-1;
 while(b-a>1){const m=(a+b)>>1;if(pts[m][2]<=d)a=m;else b=m}
 const p=pts[a],q=pts[b],t=(d-p[2])/((q[2]-p[2])||1);
 return [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]
}

// Each name is rasterised once per size. Drawing a turned bitmap is far cheaper
// than stroking the text on every animation frame.
const sprites=new Map();
function sprite(text,size,night,strong){
 const id=size+(night?'n':'d')+(strong?'s':'')+text;
 let s=sprites.get(id);if(s)return s;
 const c=document.createElement('canvas'),k=Math.min(3,Math.max(2,globalThis.devicePixelRatio||1)),ctx=c.getContext('2d');
 const font=(strong?800:700)+' '+size+'px Manrope, sans-serif';
 ctx.font=font;
 const w=Math.ceil(ctx.measureText(text).width),W=w+10,H=Math.ceil(size*1.5)+4;
 c.width=W*k;c.height=H*k;ctx.scale(k,k);
 ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
 ctx.lineWidth=3.8;ctx.strokeStyle=night?DARK:HALO;ctx.strokeText(text,W/2,H/2+.5);
 ctx.fillStyle=night?NIGHT:INK;ctx.fillText(text,W/2,H/2+.5);
 if(sprites.size>900)sprites.clear();
 s={c,w,W,H};sprites.set(id,s);return s
}
if(typeof document!=='undefined')document.fonts?.ready?.then(()=>sprites.clear());

// Heights of the landmark models on a coarse grid, to skip names behind them.
function skyline(models=[]){
 const tops=new Map(),put=(x,y,z)=>{const k=Math.floor(x/8)*100000+Math.floor(z/8);if(y>6&&y>(tops.get(k)||0))tops.set(k,y)};
 for(const m of models)for(const [,f] of m.faces)for(let i=0;i<f.length;i++){const a=f[i],b=f[(i+1)%f.length],c=f[(i+2)%f.length];put(...a);put((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);put((a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2)}
 return (x,z,{yaw,tilt})=>{
  if(!tops.size||tilt<12)return false;
  const a=yaw*Math.PI/180,dx=Math.sin(a)*6,dz=Math.cos(a)*6,rise=6/Math.tan(tilt*Math.PI/180);
  for(let i=0,y=3;y<62;i++,y+=rise)if((tops.get(Math.floor((x+dx*i)/8)*100000+Math.floor((z+dz*i)/8))||0)>y)return true;
  return false
 }
}
export function streetNames(cam,data,origin,models){
 const {grid}=prepareStreets(data,origin),behind=skyline(models);
 let pose='',found=[];
 // Candidate anchors depend on the pose only. Collisions are solved per frame.
 function collect(w,h,compact){
  const s=cam.state,zoom=cam.ppm,list=[],seen=new Set();
  const reach=Math.min(5200,s.dist*(1.05+w/h*.55)),x0=Math.floor((s.x-reach)/CELL),x1=Math.floor((s.x+reach)/CELL),z0=Math.floor((s.z-reach)/CELL),z1=Math.floor((s.z+reach)/CELL);
  for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++)for(const row of grid.get(i*100000+j)||[]){
   if(seen.has(row)||zoom*1.5<reveal(row.rank))continue;
   seen.add(row);
   const size=row.rank>=10?(compact?11.5:12.5):row.rank>=6?(compact?11:11.8):compact?10.5:11;
   const spots=row.square?[row.centre]:[];let main=1;
   if(!row.square){
    // Halve the spacing at each zoom step so that existing anchors never move.
    const gap=Math.max(90,2**Math.ceil(Math.log2(330/zoom)));
    spots.push(row.len/2);
    for(let d=gap;d<row.len/2-20;d+=gap)spots.push(row.len/2-d,row.len/2+d)
    // Spare positions, used only when a stop or a vehicle covers the first ones.
    main=spots.length;
    for(let d=gap/3;d<row.len/2-20;d+=gap/3)if(Math.round(d/gap*3)%3)spots.push(row.len/2-d,row.len/2+d)
   }
   let shown=0;
   for(const [turn,d] of spots.entries()){
    const [x,z]=row.square?d:pointAt(row.pts,d),p=cam.project(x,z,1);
    if(!p.s||p.x<-20||p.y<-10||p.x>w+20||p.y>h+10||p.s*1.12<reveal(row.rank)||behind(x,z,s))continue;
    // Alternate both official names along a long street.
    const text=row.other&&turn<main&&shown%2?row.other:row.name,t=sprite(text,size,cam.level<.42,row.rank>=8);
    shown++;
    let angle=0;
    if(!row.square){
     const half=t.w/2/p.s;
     if(row.len<half*1.72)continue;
     const a=pointAt(row.pts,Math.max(0,d-half)),b=pointAt(row.pts,Math.min(row.len,d+half)),A=cam.project(a[0],a[1],1),B=cam.project(b[0],b[1],1);
     if(!A.s||!B.s)continue;
     const len=Math.hypot(B.x-A.x,B.y-A.y);
     // Foreshortened or winding stretches cannot hold the whole name.
     if(len<t.w*.72)continue;
     const mx=(A.x+B.x)/2,my=(A.y+B.y)/2;
     if(Math.hypot(mx-p.x,my-p.y)>Math.max(9,size*.9))continue;
     angle=Math.atan2(B.y-A.y,B.x-A.x);
     if(angle>Math.PI/2)angle-=Math.PI;else if(angle<=-Math.PI/2)angle+=Math.PI;
     p.x=(p.x+mx)/2;p.y=(p.y+my)/2
    }
    list.push({row,t,x:p.x,y:p.y,angle,text,order:-row.rank*100+(turn>=main?55:0)+Math.abs(d-row.len/2||0)*.02+Math.hypot(p.x-w/2,p.y-h/2)*.05})
   }
  }
  return list.sort((a,b)=>a.order-b.order).slice(0,420)
 }
 const free=(boxes,x,y,w,h)=>!boxes.some(([a,b,c,d])=>x<a+c&&x+w>a&&y<b+d&&y+h>b);
 return {
  draw(ui,w,h,boxes,hits,compact){
   if(cam.ppm<.23)return;
   const s=cam.state,id=[s.x,s.z,s.dist,s.tilt,s.yaw,s.ox,s.oy,s.panX,s.panY].map(v=>Math.round(v*50)).join()+w+','+h+(cam.level<.42);
   if(id!==pose){pose=id;found=collect(w,h,compact)}
   const tagged=hits.filter(h=>h.label?.length>5).map(h=>h.label);
   const placed=new Map(),limit=Math.round(w*h/(cam.ppm>1?15000:21000));let n=0;
   for(const {row,t,x,y,angle,text} of found){
    if(n>=limit)break;
    if(tagged.some(l=>row.name.endsWith(l)))continue;
    const near=placed.get(row.name);
    if(near?.some(p=>Math.hypot(p[0]-x,p[1]-y)<(row.square?900:compact?230:300)))continue;
    // Follow a slanted name with small boxes. One large box would waste the map.
    const c=Math.cos(angle),q=Math.sin(angle),steps=Math.max(1,Math.ceil(t.w*Math.max(Math.abs(q),.2)/13)),rects=[];
    for(let i=0;i<steps;i++){
     const u=((i+.5)/steps-.5)*t.w,W=t.w/steps*Math.abs(c)+12*Math.abs(q)+4,H=t.w/steps*Math.abs(q)+12*Math.abs(c)+4;
     rects.push([x+u*c-W/2,y+u*q-H/2,W,H])
    }
    if(rects.some(r=>r[0]<1||r[1]<1||r[0]+r[2]>w-1||r[1]+r[3]>h-1||!free(boxes,...r)))continue;
    ui.save();ui.translate(x,y);ui.rotate(angle);ui.drawImage(t.c,-t.W/2,-t.H/2,t.W,t.H);ui.restore();
    boxes.push(...rects);n++;
    if(near)near.push([x,y]);else placed.set(row.name,[[x,y]]);
    for(const rect of rects)hits.push({key:'N'+row.name,street:row,rect})
   }
  }
 }
}
export async function loadStreetNames(c){
 try{const r=await fetch('/data/names-'+c+'.json',{signal:AbortSignal.timeout(20000)});return r.ok?await r.json():null}catch{return null}
}
