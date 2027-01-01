import * as T from './lib/three.module.min.js';
import {inside} from './bizi-life.js';
import {gasteiz} from './gasteiz.js';
import {battleMonument,bizkaia,gipuzkoa} from './kostaldea.js';
// Landmark buildings raised from their own OSM footprint. Plan, orientation and
// position are measured. Heights, towers and ornament are low-poly interpretations.
export const PANE='#2c5c78';
const stone='#f2d8a5',warm='#e8c084',pale='#fff3d6',plinth='#c9b48d',tile='#dd6f47',slate='#5b7280',iron='#2b4256',white='#fffaf0',leaf='#4fae62';
const {PI,cos,sin,hypot,round:near,max,min,abs}=Math;
export const pairs=b=>{const r=[];for(let i=1;i<b.length;i+=2)r.push([b[i],b[i+1]]);return r};
const area=r=>{let n=0;for(let i=0,j=r.length-1;i<r.length;j=i++)n+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return n/2};

// Smallest rectangle around a plan, with the long side first.
export function frame(ring){
 let best;
 for(let i=0;i<ring.length;i++){
  const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
  if(hypot(u-x,v-z)<2)continue;
  const a=Math.atan2(v-z,u-x),c=cos(a),s=sin(a);
  let x0=Infinity,x1=-x0,z0=x0,z1=-x0;
  for(const [p,q] of ring){
   const X=p*c+q*s,Z=q*c-p*s;
   x0=min(x0,X);x1=max(x1,X);z0=min(z0,Z);z1=max(z1,Z)
  }
  const A=(x1-x0)*(z1-z0);
  if(best&&best.A<=A)continue;
  const X=(x0+x1)/2,Z=(z0+z1)/2;
  best={A,a,L:x1-x0,W:z1-z0,x:X*c-Z*s,z:Z*c+X*s}
 }
 if(best.W>best.L)best={...best,a:best.a+PI/2,L:best.W,W:best.L};
 return best
}
const crosses=([a,b],[c,d],[e,f],[g,h])=>{
 const side=(x,y,u,v,p,q)=>(u-x)*(q-y)-(v-y)*(p-x);
 return side(a,b,c,d,e,f)*side(a,b,c,d,g,h)<0&&side(e,f,g,h,a,b)*side(e,f,g,h,c,d)<0
};
const simple=r=>!r.some((p,i)=>r.some((q,j)=>j>i+1&&!(i===0&&j===r.length-1)&&crosses(p,r[(i+1)%r.length],q,r[(j+1)%r.length])));
// Move every side inwards, less if the plan is too intricate for the distance.
export function inset(ring,d){
 for(let n=0;n<4;n++,d*=.55){
  const b=shift(ring,d);
  if(area(b)*area(ring)>0&&simple(b))return b
 }
 return ring.map(p=>p.slice())
}
function shift(ring,d){
 const n=ring.length,s=area(ring)>0?1:-1;
 const line=ring.map(([x,z],i)=>{
  const [u,v]=ring[(i+1)%n],l=hypot(u-x,v-z)||1;
  return [-(v-z)/l*s,(u-x)/l*s]
 });
 return ring.map(([x,z],i)=>{
  const [a,b]=line[(i+n-1)%n],[c,e]=line[i],k=max(.35,1+a*c+b*e);
  return [x+(a+c)*d/k,z+(b+e)*d/k]
 })
}
export const rect=(x,z,w,d)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
export const wheel=(x,z,r,n=8,turn=PI/8,d=r)=>Array.from({length:n},(_,i)=>[x+cos(turn+i*2*PI/n)*r,z+sin(turn+i*2*PI/n)*d]);

export function sculpture(id,x,z,rotation=0,radius=40){
 const c=cos(rotation),s=sin(rotation);
 const model={id,x,z,radius,faces:[]},k={model};
 const at=([a,y,b])=>[x+a*c-b*s,y,z+b*c+a*s];
 model.point=at;
 k.local=([a,b])=>[(a-x)*c+(b-z)*s,(b-z)*c-(a-x)*s];
 const face=k.face=(col,...p)=>model.faces.push([col,p.map(at)]);
 // Rings can be concave: triangulate instead of fanning from one corner.
 k.lid=(ring,y,col)=>{
  if(ring.length<5)return face(col,...ring.map(([a,b])=>[a,y,b]));
  for(const f of T.ShapeUtils.triangulateShape(ring.map(([a,b])=>new T.Vector2(a,b)),[]))face(col,...f.map(i=>[ring[i][0],y,ring[i][1]]))
 };
 k.skirt=(a,b,y,h,col)=>{
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length;
   face(col,[a[i][0],y,a[i][1]],[a[j][0],y,a[j][1]],[b[j][0],y+h,b[j][1]],[b[i][0],y+h,b[i][1]])
  }
 };
 k.prism=(ring,y,h,col,top=col)=>{k.skirt(ring,ring,y,h,col);if(top)k.lid(ring,y+h,top)};
 k.box=(x,z,w,d,y,h,col,top=col)=>k.prism(rect(x,z,w,d),y,h,col,top);
 k.taper=(ring,x,z,f,y,h,col,top=col)=>{
  const b=ring.map(([a,c])=>[x+(a-x)*f,z+(c-z)*f]);
  k.skirt(ring,b,y,h,col);if(f>.05)k.lid(b,y+h,top)
 };
 // Ridge along the plan's axis. Works for any plan close to a rectangle.
 k.ridge=(ring,y,h,col,L,W,hip=.5)=>{
  const end=max(0,L/2-W*hip),r=ring.map(([a])=>[max(-end,min(end,a)),0]);
  k.skirt(ring,r,y,h,col)
 };
 k.mansard=(ring,y,d,h,col,top=col)=>{const b=inset(ring,d);k.skirt(ring,b,y,h,col);k.lid(b,y+h,top)};
 k.cornice=(ring,y,t,out,col)=>{const b=inset(ring,-out);k.skirt(b,b,y,t,col);k.skirt(b,ring,y+t,0,col);k.skirt(b,ring,y,0,col)};
 const each=(ring,visit)=>{
  const o=area(ring)>0?1:-1;
  for(let i=0;i<ring.length;i++){
   const [a,b]=ring[i],[u,v]=ring[(i+1)%ring.length],L=hypot(u-a,v-b);
   if(L>.4)visit(a,b,(u-a)/L,(v-b)/L,L,o)
  }
 };
 // A flat shape on a wall. u runs along it and the points are [along, up].
 const panel=([a,b,dx,dz,,o],pts,out,col)=>face(col,...pts.map(([u,y])=>[a+dx*u+dz*o*out,y,b+dz*u-dx*o*out]));
 const shapes={
  rect:(u,y,w,h)=>[[u-w,y],[u+w,y],[u+w,y+h],[u-w,y+h]],
  arch:(u,y,w,h)=>[[u-w,y],[u+w,y],...[0,1,2,3,4,5].map(i=>[u+w*cos(i*PI/5),y+h-w+w*sin(i*PI/5)])],
  lancet:(u,y,w,h)=>[[u-w,y],[u+w,y],[u+w,y+h-w*1.7],[u+w*.62,y+h-w*.66],[u,y+h],[u-w*.62,y+h-w*.66],[u-w,y+h-w*1.7]]
 };
 k.windows=(ring,y,h,{step=5,w=.9,kind='rect',trim=white,pane=PANE,least=3.2,skip}={})=>each(ring,(...edge)=>{
  const L=edge[4];if(L<least)return;
  const n=max(1,Math.floor(L/step));
  for(let i=0;i<n;i++){
   const u=(i+.5)*L/n;if(skip?.(edge,u))continue;
   if(trim)panel(edge,shapes[kind](u,y-.28,w+.3,h+.56),.09,trim);
   panel(edge,shapes[kind](u,y,w,h),.17,pane)
  }
 });
 k.buttress=(ring,h,{step=7,w=1.2,d=1.7,col=stone,cap,least=8}={})=>each(ring,(a,b,dx,dz,L,o)=>{
  if(L<least)return;
  const n=max(1,near(L/step));
  for(let i=0;i<=n;i++){
   const u=i*L/n,X=a+dx*u+dz*o*d/2,Z=b+dz*u-dx*o*d/2;
   const q=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([p,t])=>[X+dx*p/2-dz*t/2,Z+dz*p/2+dx*t/2]);
   k.prism(q,0,h*.78,col);k.taper(q,X-dz*o*d*.3,Z+dx*o*d*.3,.5,h*.78,h*.2,col);
   if(cap)k.pinnacle(X,Z,h*.9,cap,col)
  }
 });
 k.pinnacle=(x,z,y,h,col=stone)=>{k.box(x,z,1.15,1.15,y,h*.45,col);k.taper(rect(x,z,1.5,1.5),x,z,.02,y+h*.45,h*.55,col)};
 k.cross=(x,z,y,h=4)=>{k.box(x,z,.42,.42,y,h,iron);k.box(x,z,h*.55,.42,y+h*.6,.42,iron)};
 k.flag=(x,z,y)=>{k.box(x,z,.22,.22,y,6,white);k.box(x+1.5,z,2.8,.1,y+4,1.9,'#e0454c');k.box(x+1.5,z,2.8,.14,y+4.8,.35,white);k.box(x+1.5,z,.35,.14,y+4,1.9,'#31a05f')};
 // Bell tower. Shaft, belfry and one of the crowning shapes seen in the three cities.
 k.tower=(x,z,s,h,{cap='lantern',col=stone,roof=slate,bell=7,clock=false,base=0,eight=false}={})=>{
  const shaft=rect(x,z,s,s);
  k.prism(shaft,base,h-base,col);k.cornice(shaft,h-.5,.7,.45,pale);
  k.windows(shaft,base+(h-base)*.45,2.3,{step:s,w:.55,kind:'arch',least:2});
  const top=eight?wheel(x,z,s*.54):rect(x,z,s*.88,s*.88),t=h+bell;
  if(eight)for(const [a,b] of rect(x,z,s*.84,s*.84))k.pinnacle(a,b,h,3.4,pale);
  k.prism(top,h,bell,col);
  k.windows(top,h+bell*.2,bell*.55,{step:eight?99:s,w:eight?s*.1:s*.17,kind:'arch',least:1.6,pane:'#233a4b'});
  k.cornice(top,t-.3,.7,.5,pale);
  if(clock)each(rect(x,z,s+.3,s+.3),(...e)=>{const u=e[4]/2,y=h-3.1;panel(e,wheel(u,y,1.55,12,0),.1,iron);panel(e,wheel(u,y,1.25,12,0),.17,white);panel(e,rect(u,y+.45,.16,1),.22,iron);panel(e,rect(u+.35,y,.8,.16),.22,iron)});
  if(cap==='flat'){
   for(const [a,b] of rect(x,z,s*.8,s*.8))k.box(a,b,s*.2,s*.2,t,1.5,col);return
  }
  const r=s*(eight?.56:.6);
  if(cap==='pyramid'){k.taper(eight?top:rect(x,z,s*1.02,s*1.02),x,z,.03,t+.3,s*.62,roof);k.cross(x,z,t+s*.6,3);return}
  if(cap==='needle'){k.taper(wheel(x,z,r),x,z,.02,t+.3,s*3.1,roof);k.cross(x,z,t+s*3,4);return}
  if(cap==='dome'){
   let y=t+.3;
   for(const [f,g,q] of [[1,.9,.3],[.9,.64,.27],[.64,.2,.16]]){k.taper(wheel(x,z,r*f),x,z,g/f,y,s*q,roof);y+=s*q}
   k.prism(wheel(x,z,s*.1),y-.2,1.4,pale);k.cross(x,z,y+1,3.2);return
  }
  // Concave slate spire with a lantern, like Santa María and San Miguel.
  k.taper(wheel(x,z,r),x,z,.56,t+.3,s*.34,roof);
  k.taper(wheel(x,z,r*.56),x,z,.62,t+.3+s*.34,s*.4,roof);
  const y=t+.3+s*.74,q=wheel(x,z,s*.19);
  k.prism(q,y,s*.3,pale);k.windows(q,y+s*.05,s*.2,{step:99,w:s*.045,kind:'arch',trim:null,least:.4});
  k.taper(wheel(x,z,s*.25),x,z,.02,y+s*.3,s*.5,roof);k.cross(x,z,y+s*.72,3.4)
 };
 k.ring=ring=>ring.map(k.local);
 return k
}

// Plan, walls, tall windows, pitched roof and one tower.
function church(id,plan,{h=13,tower,rise=10,size,cap='lantern',col=stone,roof=tile,eight=true,clock=false,end=1,bare=false,porch}={}){
 const f=frame(plan),k=sculpture(id,f.x,f.z,f.a,f.L/2+6),r=k.ring(plan);
 const box=abs(area(plan))/(f.L*f.W),pitch=max(3,min(8,f.W*.24));
 k.prism(r,0,h,col,pale);k.cornice(r,0,1,.25,plinth);k.cornice(r,h-.5,.8,.5,pale);
 if(box>.6)k.ridge(inset(r,-.35),h+.3,pitch,roof,f.L,f.W*.9,.42);
 else k.mansard(r,h+.3,min(5,f.W*.2),pitch*.8,roof);
 k.windows(r,h*.36,h*.46,{step:6.6,w:.85,kind:'lancet',trim:pale,least:5});
 if(!bare)k.buttress(r,h*.86,{step:6.6,col});
 const s=size||max(5,min(9,f.W*.3));
 const [tx,tz]=tower?k.local(tower):[end*(f.L/2-s*.55),0];
 k.tower(tx,tz,s,h+rise,{cap,col,eight,clock});
 porch?.(k,r,f);
 return k.model
}

// Civic building: storeys of windows, cornice and a mansard or flat roof.
export function palace(id,plan,{h=14,col=pale,roof=tile,floors=3,kind='rect',arcade=false,step=4.6,pitch=3.4,trim=white,w=.85,extra}={}){
 const f=frame(plan),k=sculpture(id,f.x,f.z,f.a,f.L/2+6),r=k.ring(plan),fh=h/floors;
 k.prism(r,0,h,col,null);k.cornice(r,0,.9,.2,plinth);
 for(let i=0;i<floors;i++){
  if(!i&&arcade)k.windows(r,.25,fh*.8,{step,w:step*.33,kind:'arch',trim:stone,pane:'#4a4c50'});
  else k.windows(r,i*fh+fh*.24,fh*.56,{step,w,kind,trim});
  if(i)k.cornice(r,i*fh-.12,.24,.16,trim)
 }
 k.cornice(r,h-.2,.7,.6,trim||white);
 if(pitch)k.mansard(inset(r,-.4),h+.5,min(f.W*.28,5.2),pitch,roof);else k.lid(r,h+.52,roof);
 extra?.(k,r,f,h);
 return k.model
}
// Medieval tower house with battlements.
const keep=(id,plan,h,col='#cdb48a')=>palace(id,plan,{h,col,floors:3,step:6.5,w:.5,kind:'arch',trim:stone,pitch:0,roof:'#a78f6c',extra(k,r){
 k.cornice(r,h-.6,1.2,.55,col);
 for(let i=0;i<r.length;i++){
  const [a,b]=r[i],[c,d]=r[(i+1)%r.length],L=hypot(c-a,d-b),n=near(L/2.6);
  for(let j=0;j<n;j++)k.box(a+(c-a)*(j+.5)/n,b+(d-b)*(j+.5)/n,1.25,1.25,h+.5,1.5,col)
 }
}});

const gothic=(id,x,z)=>{
 // María Inmaculada. The ambulatory faces west and the main doors face east.
 const k=sculpture(id,x,z,-.2453,69),gold='#e9c58d',light='#f6ddb0',lead='#8b979b';
 const nave=(w,a,b)=>[[b,-w],[b,w],[a,w],...[1,2,3,4,5,6,7].map(i=>[a-sin(i*PI/8)*w,cos(i*PI/8)*w]),[a,-w]];
 const aisles=nave(23.4,-34,51),high=nave(9.6,-31,52),cross=rect(-7,0,24,63);
 k.prism(aisles,0,20.5,gold,lead);k.cornice(aisles,0,1.3,.5,plinth);k.cornice(aisles,19.7,1,.35,light);
 k.windows(aisles,1.6,3.6,{step:6.7,w:1.1,kind:'lancet',trim:light,least:6,pane:'#6b5a45'});
 k.windows(aisles,7,11.4,{step:6.7,w:1.15,kind:'lancet',trim:light,least:6});
 k.buttress(aisles,19,{step:7.7,w:1.3,d:2.2,col:gold,cap:8.5,least:6});
 k.prism(cross,0,29,gold,lead);k.cornice(cross,28.2,1,.35,light);
 k.ridge(cross.map(([a,b])=>[b,a+7]).map(([a,b])=>[b-7,a]),29.2,0.02,lead,24,63);
 k.windows(cross,9,14,{step:8,w:1.5,kind:'lancet',trim:light});
 for(const [a,b] of cross){k.box(a,b,2.6,2.6,0,30,gold);k.pinnacle(a,b,30,8,light)}
 k.prism(high,20,12.5,gold,lead);k.cornice(high,31.7,1.1,.4,light);
 k.windows(high,22.4,7.6,{step:6.7,w:1.1,kind:'lancet',trim:light,least:3});
 k.buttress(high.map(([a,b])=>[a,b]),32,{step:7.7,w:1,d:1.2,col:gold,cap:6,least:3});
 k.mansard(inset(high,1),32.8,5.4,3.4,slate);
 // East front with its deep arch, rose and two corner turrets.
 k.box(52,0,5,21,0,35,gold,lead);
 for(const s of [-1,1]){k.box(53.2,10.4*s,3.4,3.4,0,38,gold);k.pinnacle(53.2,10.4*s,38,9,light);k.box(52,21*s,2.6,2.6,0,23,gold);k.pinnacle(52,21*s,23,7,light)}
 for(const [r,c,o] of [[7.6,light,.1],[6.3,'#8c6f4c',.2]])k.face(c,...[[-r,0],[r,0],[r,9],[r*.6,9+r*.75],[0,9+r*1.2],[-r*.6,9+r*.75],[-r,9]].map(([b,y])=>[54.5+o,y+.4,b]));
 k.face('#4c3a2b',...[[-2.6,0],[2.6,0],[2.6,6],[0,8.4],[-2.6,6]].map(([b,y])=>[54.85,y+.4,b]));
 for(const [r,c,o] of [[4.9,light,.1],[4.1,PANE,.2],[1.3,light,.3]])k.face(c,...Array.from({length:16},(_,i)=>[54.5+o,24+sin(i*PI/8)*r,cos(i*PI/8)*r]));
 for(let i=0;i<8;i++){const a=i*PI/4;k.face(light,[54.82,24+sin(a-.06)*1.2,cos(a-.06)*1.2],[54.82,24+sin(a-.03)*4.1,cos(a-.03)*4.1],[54.82,24+sin(a+.03)*4.1,cos(a+.03)*4.1],[54.82,24+sin(a+.06)*1.2,cos(a+.06)*1.2])}
 k.face(gold,[54.6,35,-9],[54.6,35,9],[54.6,41,0]);k.face(gold,[50,35,-9],[50,35,9],[50,41,0]);
 k.face(slate,[54.6,35,-9],[54.6,41,0],[50,41,0],[50,35,-9]);k.face(slate,[54.6,35,9],[54.6,41,0],[50,41,0],[50,35,9]);k.cross(52.5,0,40.6,4);
 return k.model
};
const santaMaria=(id,x,z)=>{
 const k=sculpture(id,x,z,-.59,52),old='#ecd0a0';
 const body=[[-29,-13],[29,-13],[38,-7],[41,0],[38,7],[29,13],[-29,13]],arm=rect(9,0,15,47);
 k.prism(body,0,15,old,pale);k.cornice(body,0,1.2,.35,plinth);k.cornice(body,14.3,.8,.5,pale);
 k.buttress(body,14,{step:7.2,w:1.4,d:2.4,col:old});k.windows(body,5,7.4,{step:7.2,w:1,kind:'lancet',trim:pale,least:6});
 const high=rect(0,0,58,13);
 k.skirt(body,body.map(([a,b])=>[max(-29,min(31,a)),max(-6.5,min(6.5,b))]),15.2,3.6,tile);
 k.prism(arm,0,21,old);k.cornice(arm,20.4,.8,.4,pale);k.windows(arm,7,9,{step:8,w:1.2,kind:'lancet',trim:pale});
 k.prism(high,15,9,old);k.cornice(high,23.5,.7,.4,pale);k.windows(high,18.8,3.8,{step:7.2,w:.8,kind:'lancet',trim:pale});
 k.ridge(rect(0,0,59.5,14.4),24.2,5.4,tile,59.5,14.4,.12);
 const roof=[[1,-24],[17,-24],[17,24],[1,24]];
 k.skirt(roof,roof.map(([,b])=>[9,max(-22,min(22,b))]),21.2,5.6,tile);
 for(const s of [-1,1])for(let i=0;i<4;i++){const a=-22+i*9.3;if(a>0&&a<18)continue;k.face(old,[a-.6,21,6.5*s],[a+.6,21,6.5*s],[a+.6,14,13.6*s],[a-.6,14,13.6*s])}
 // Portico below the tower on the west side.
 k.box(-33,0,8,24,0,9,old,tile);k.windows(rect(-33,0,8.1,24),.4,7.2,{step:7.6,w:2.5,kind:'lancet',trim:pale,pane:'#6d5a42'});
 k.tower(-25,-6,10.5,30,{eight:true,col:old,bell:10,clock:false});
 return k.model
};
// Parabolic leaning arch, curved glass deck and cables.
function zubizuri(id,points,O){
 const p=points.map(([a,b])=>[a-O.x,b-O.z]),[a,b]=[p[2],p[p.length-1]],L=hypot(b[0]-a[0],b[1]-a[1]),yaw=Math.atan2(b[1]-a[1],b[0]-a[0]);
 const k=sculpture(id,(a[0]+b[0])/2,(a[1]+b[1])/2,yaw,62),q=p.map(k.local),n=14;
 for(let i=1;i<q.length;i++){
  const [x,z]=q[i-1],[u,v]=q[i],l=hypot(u-x,v-z),dx=(v-z)/l*3.3,dz=-(u-x)/l*3.3;
  const s=[[x+dx,z+dz],[u+dx,v+dz],[u-dx,v-dz],[x-dx,z-dz]];
  k.prism(s,7.2,.5,white,'#b9e3e4');
  for(const t of [-1,1])k.face('#d6eef0',[x+dx*t,7.7,z+dz*t],[u+dx*t,7.7,v+dz*t],[u+dx*t,8.9,v+dz*t],[x+dx*t,8.9,z+dz*t])
 }
 const arch=i=>{const t=i/n*2-1;return [t*L/2,7+15.5*(1-t*t),5.5*(1-t*t)-1]};
 for(let i=0;i<n;i++){
  const [x,y,z]=arch(i),[u,v,w]=arch(i+1);
  for(const [da,db] of [[-.55,-.55],[.55,-.55],[.55,.55],[-.55,.55]].map((e,j,r)=>[e,r[(j+1)%4]]))k.face(white,[x,y+da[0],z+da[1]],[u,v+da[0],w+da[1]],[u,v+db[0],w+db[1]],[x,y+db[0],z+db[1]]);
  if(i){const e=z*-.1;for(const s of [-2.6,2.6])k.face('#dfe8ea',[x-.1,y,z],[x+.1,y,z],[x+.1,7.8,e+s],[x-.1,7.8,e+s])}
 }
 return k.model
}
// Transporter bridge: 160 m between towers and the span 45 m above the water.
function transporter(id,a,b,O){
 const A=[a[0]-O.x,a[1]-O.z],B=[b[0]-O.x,b[1]-O.z],L=hypot(B[0]-A[0],B[1]-A[1]);
 const k=sculpture(id,(A[0]+B[0])/2,(A[1]+B[1])/2,Math.atan2(B[1]-A[1],B[0]-A[0]),100),red='#b4473c',dark='#8d362f';
 const bar=(x,y,z,u,v,w,t,c=red)=>{
  k.face(c,[x-t,y,z],[x+t,y,z],[u+t,v,w],[u-t,v,w]);k.face(c,[x,y-t,z],[x,y+t,z],[u,v+t,w],[u,v-t,w]);k.face(c,[x,y,z-t],[x,y,z+t],[u,v,w+t],[u,v,w-t])
 };
 for(const e of [-L/2,L/2]){
  for(const z of [-7.4,7.4]){
   k.box(e,z,5.4,5.4,0,4,'#c8c0ab');
   for(const s of [-1.3,1.3])for(const t of [-1.3,1.3])k.box(e+s,z+t,.55,.55,4,55,red);
   for(let y=4;y<58;y+=6){k.box(e,z,3.2,3.2,y,.35,dark);bar(e-1.3,y,z-1.3,e+1.3,y+6,z-1.3,.16);bar(e-1.3,y,z+1.3,e+1.3,y+6,z+1.3,.16)}
   k.taper(rect(e,z,3.2,3.2),e,z,.1,59,3.4,dark)
  }
  for(const y of [26,44,57])k.box(e,0,1.3,15,y,1,red);
  bar(e,44,-7,e,57,7,.25);bar(e,57,-7,e,44,7,.25)
 }
 for(const z of [-3.6,3.6]){
  for(const y of [43.4,48])k.box(0,z,L+12,.6,y,.6,red);
  for(let i=0;i<20;i++){const x=-L/2+i*L/20,s=L/20;bar(x,i%2?43.6:48.3,z,x+s,i%2?48.3:43.6,z,.2)}
  // Suspension cables and their hangers.
  for(let i=0;i<12;i++){const g=t=>58.5-10*(1-(t*2-1)**2),u=i/12,v=(i+1)/12;bar(-L/2+u*L,g(u),z,-L/2+v*L,g(v),z,.18,iron);if(i)bar(-L/2+u*L,g(u),z,-L/2+u*L,48.4,z,.1,iron)}
  for(const s of [-1,1])bar(s*L/2,58.5,z,s*(L/2+52),1,z*1.4,.18,iron)
 }
 k.box(0,0,L+12,6.6,43.6,.3,dark);
 // Hanging gondola.
 for(const s of [-5,5])for(const z of [-3,3])bar(-18+s,43.5,z,-18+s*1.1,7.5,z*.9,.08,iron);
 k.box(-18,0,13,7.8,3.4,.7,iron,'#d6d9d5');for(const z of [-3.1,3.1]){k.box(-18,z,12.6,1.5,4.1,2.9,red,white);k.windows(rect(-18,z,12.7,1.6),4.9,1.3,{step:2.5,w:.85,trim:null})}
 return k.model
}
function flock(k,r){ // Living green wall.
 const o=area(r)>0?1:-1;
 for(let i=0;i<r.length;i++){
  const [a,b]=r[i],[c,d]=r[(i+1)%r.length],L=hypot(c-a,d-b),n=near(L/4.2);
  for(let j=0;j<n;j++)for(let y=0;y<3;y++){
   const q=(j*7+y*5+i*3)%5,u=a+(c-a)*(j+.5)/n+(d-b)/L*o*.45,v=b+(d-b)*(j+.5)/n-(c-a)/L*o*.45;
   k.box(u,v,2.5+q*.2,2.5+q*.2,2.2+y*3.9,3.5,['#3f9a58','#58b268','#75c46d','#2f8450','#93cf72'][q])
  }
 }
}

const catalogue={
 vg:[
  {id:'nueva',at:[-172,512],make:p=>gothic('nueva',-172.3,511.9)},
  {id:'catedral',at:[209,-83],make:()=>santaMaria('catedral',205,-87)},
  {id:'sanmiguel',at:[176,292],make:p=>church('sanmiguel',p,{h:16,tower:[157,287],size:9.5,rise:13,porch(k){
   // Twin arches of the south porch, above the steps of Virgen Blanca.
   const [x,z]=k.local([170,317]);k.box(x,z,27,5,0,13,warm,tile);
   for(const s of [-6.3,6.3])k.face('#5d4a39',...[[-5.2,0],[5.2,0],[5.2,6],[3.7,9.4],[0,11.3],[-3.7,9.4],[-5.2,6]].map(([a,y])=>[x+s+a,y+.3,z+2.62]))
  }})},
  {id:'sanpedro',at:[12,189],make:p=>church('sanpedro',p,{h:15,tower:[23,203],size:9,rise:12})},
  {id:'sanvicente',at:[288,252],make:p=>church('sanvicente',p,{h:14,tower:[277,271],size:8.4,rise:17,cap:'dome',eight:false,clock:true})},
  {id:'desamparados',at:[603,692],make:p=>church('desamparados',p,{h:17,cap:'pyramid',eight:false,end:-1})},
  {id:'armentia',at:[-2214,1876],make:p=>church('armentia',p,{h:9,rise:5,size:6.5,cap:'pyramid',eight:false,bare:true,col:'#e3c795'})},
  {id:'espana',at:[176,425],make:p=>palace('espana',p,{h:14.5,col:'#ffe3ab',arcade:true,step:4.3,roof:tile})},
  {id:'espana2',at:[252,425],make:p=>palace('espana2',p,{h:14.5,col:'#ffe3ab',arcade:true,step:4.3,roof:tile})},
  {id:'ayuntamiento',at:[217,352],make:p=>palace('ayuntamiento',p,{h:14.5,col:'#ffe9bd',arcade:true,step:4.3,roof:tile,extra(k,r,f,h){
   // Town hall front, with its pediment and flags, towards the square.
   const s=Math.sign(k.local([208,392])[1]),z=s*(f.W/2-1.3);
   k.box(0,z,19,2.4,h-.4,3.2,pale);k.face(pale,[-10,h+2.8,z+1.3*s],[10,h+2.8,z+1.3*s],[0,h+6.4,z+1.3*s]);k.face(tile,[-10,h+2.8,z-1.2*s],[10,h+2.8,z-1.2*s],[0,h+6.4,z-1.2*s]);
   for(const q of [-1,1])k.face(tile,[10*q,h+2.8,z+1.3*s],[0,h+6.4,z+1.3*s],[0,h+6.4,z-1.2*s],[10*q,h+2.8,z-1.2*s]);
   k.face(iron,...wheel(0,h+1.4,1.25,12,0).map(([a,y])=>[a,y,z+1.34*s]));k.face(white,...wheel(0,h+1.4,.98,12,0).map(([a,y])=>[a,y,z+1.42*s]));
   for(const x of [-5,0,5])k.flag(x,z+1.6*s,h+(x?2.4:6))
  }})},
  {id:'arquillos',at:[229,325],make:p=>palace('arquillos',p,{h:12,col:'#ffe2ad',arcade:true,step:4.2,floors:3,roof:tile})},
  {id:'arquillos2',at:[291,311],make:p=>palace('arquillos2',p,{h:12,col:'#ffe2ad',arcade:true,step:4.2,floors:3,roof:tile})},
  {id:'artium',none:true,at:[577,74],make:()=>{
   const k=sculpture('artium',578,73,-.2,26);
   k.box(0,0,18,44,0,1,'#e5e4dc');k.prism([[-7.5,-21],[7,-21],[9,0],[8,20],[-8,21],[-9.5,2]],1,8.5,white,'#cdd6d8');
   k.taper(rect(-.4,-4,11,24),-.4,-4,.62,9.5,8,'#e9eef0','#9fb6bf');k.windows([[-7.5,-21],[7,-21],[9,0],[8,20],[-8,21],[-9.5,2]],2,4.6,{step:5,w:1.9,trim:null});
   k.box(-13.5,13,2.4,2.4,0,7,'#a75b3b');k.box(-13.5,13,7,1.2,6,1.2,'#a75b3b');return k.model}},
  {id:'parlamento',at:[-24,537],make:p=>palace('parlamento',p,{h:13,col:'#ffeccb',step:4.8,floors:2,kind:'arch',roof:'#c86d4b',pitch:3,extra(k,r,f,h){
   const s=Math.sign(k.local([20,640])[1]),z=s*f.W/2;
   k.box(0,z+1.6*s,19,3.4,0,1,plinth);for(let i=-3;i<=3;i++)k.prism(wheel(i*2.8,z+2.4*s,.55),1,10.4,white);
   k.box(0,z+1.7*s,19.6,3.8,11.3,1.5,white);k.face(pale,[-9.8,12.8,z+3.6*s],[9.8,12.8,z+3.6*s],[0,17.2,z+3.6*s]);
   for(const q of [-1,1])k.face(tile,[9.9*q,12.8,z+3.7*s],[0,17.3,z+3.7*s],[0,17.3,z-3*s],[9.9*q,12.8,z-3*s]);
   k.flag(0,z+2*s,17)
  }})},
  {id:'ajuria',at:[-324,1013],make:p=>palace('ajuria',p,{h:11,col:white,roof:'#d4673f',floors:3,step:4,pitch:4.6,trim:'#a5533a',extra(k,r,f,h){
   // Neo-Basque house: deep eaves, timber frame and a corner tower.
   k.cornice(r,h+.2,.4,1.7,'#8f4a33');
   const x=f.L/2-4,z=f.W/2-4;k.box(x,z,7.5,7.5,0,15.5,stone);k.windows(rect(x,z,7.5,7.5),11.6,2.5,{step:2.4,w:.7,kind:'arch',trim:white});
   k.cornice(rect(x,z,7.5,7.5),15.3,.5,1.5,'#8f4a33');k.taper(rect(x,z,10.4,10.4),x,z,.08,15.8,3.8,'#d4673f');
   for(const s of [-1,1])k.box(0,s*(f.W/2+.2),f.L*.5,.3,h*.66,.35,'#8f4a33');k.flag(0,0,h+4)
  }})},
  {id:'montehermoso',at:[196,156],make:p=>palace('montehermoso',p,{h:12,col:'#ecd2a2',floors:2,step:5.4,kind:'arch',extra(k,r,f,h){
   for(const s of [-1,1]){const x=s*(f.L/2-3.5),z=-f.W/2+3.5;k.box(x,z,7,7,0,h+5,stone);k.windows(rect(x,z,7,7),h+1.4,2.4,{step:3,w:.6,kind:'arch'});k.taper(rect(x,z,8.4,8.4),x,z,.05,h+5,3.2,tile)}
  }})},
  {id:'villasuso',at:[214,272],make:p=>palace('villasuso',p,{h:12,col:'#e6c795',floors:3,step:5.2,kind:'rect',trim:pale})},
  {id:'bibat',at:[321,46],make:p=>palace('bibat',p,{h:13,col:'#6c5a45',floors:4,step:3.1,w:.45,trim:'#b18b57',pitch:0,roof:'#8f7a5e'})},
  {id:'portalon',at:[143,-160],make:p=>palace('portalon',p,{h:12,col:'#c77c54',floors:3,step:3.4,w:.6,trim:'#6e4029',pitch:4.4,extra(k,r){
   for(const y of [4,8])k.cornice(r,y-.3,.6,.7,'#6e4029');k.cornice(r,11.8,.5,1.3,'#6e4029')
  }})},
  {id:'hurtado',at:[172,-127],make:p=>keep('hurtado',p,17)},
  {id:'ochanda',at:[35,-26],make:p=>keep('ochanda',p,18)},
  {id:'escoriaza',at:[148,58],make:p=>palace('escoriaza',p,{h:13,col:'#e4c590',floors:3,step:5.6,kind:'arch',trim:pale})},
  {id:'diputacion',at:[-76,350],make:p=>palace('diputacion',p,{h:13.5,col:'#f6dfb2',floors:2,step:4.8,kind:'arch',arcade:false,extra(k,r,f,h){k.flag(0,0,h+3.6)}})},
  {id:'bellasartes',at:[-386,913],make:p=>palace('bellasartes',p,{h:12.5,col:'#f3dcae',floors:3,step:4.4,kind:'arch',roof:slate,pitch:4.2,extra(k,r,f,h){
   const x=f.L/2-9,z=-f.W/2+6;k.box(x,z,6.5,6.5,0,h+6,stone);k.windows(rect(x,z,6.5,6.5),h+1.5,3,{step:3,w:.6,kind:'arch'});k.taper(rect(x,z,8,8),x,z,.06,h+6,5.5,slate)
  }})},
  {id:'principal',at:[355,647],make:p=>palace('principal',p,{h:16,col:'#ffe7ba',floors:3,step:4.4,kind:'arch',roof:slate,pitch:4})},
  {id:'europa',at:[-514,-236],make:p=>palace('europa',p,{h:14,col:'#3c7652',floors:1,step:9,w:0,trim:null,pitch:0,roof:'#b7cabb',extra(k,r,f,h){flock(k,r);k.cornice(r,h-.2,.9,.7,white);for(const [d,c,t] of [[5,'#7fa98b',1],[12,'#d5e2d6',3.4],[19,'#78aab6',2.2]])k.prism(inset(r,d),h+.4,t,c,d===19?'#a9cdd4':c);for(let i=-3;i<=3;i++)k.box(i*6.4,0,2.6,f.W*.3,h+3.8,.35,'#3d6d86')}})},
  {id:'ataria',at:[2675,-1143],make:p=>palace('ataria',p,{h:9,col:'#c58b58',floors:2,step:3,w:.9,trim:'#8d5a35',pitch:0,roof:'#d8b48a',extra(k,r,f){k.box(f.L/2+6,0,20,7.5,6,4.2,'#a86f42','#d8b48a');k.windows(rect(f.L/2+6,0,20.1,7.6),7,2.3,{step:3,w:1.1,trim:null})}})}
 ],
 bi:[
  {id:'Teatro Arriaga',at:[-20434,-45489],make:p=>palace('Teatro Arriaga',p,{h:17,col:'#f7deb0',floors:3,step:4.3,kind:'arch',roof:slate,pitch:5,extra(k,r,f,h){
   const s=Math.sign(k.local([p[0][0],p[0][1]])[0])||1;
   for(const e of [-1,1]){const x=s*(f.L/2-5),z=e*(f.W/2-6);k.prism(wheel(x,z,4),0,h+5,stone);k.windows(wheel(x,z,4),h+.8,2.8,{step:99,w:.55,kind:'arch',least:1});k.cornice(wheel(x,z,4),h+4.6,.7,.5,pale);let y=h+5.2;for(const [a,b,q] of [[1,.84,1.8],[.84,.45,1.9],[.45,.08,1.3]]){k.taper(wheel(x,z,4.2*a),x,z,b/a,y,q,slate);y+=q}k.pinnacle(x,z,y-.2,2.6,pale)}
   k.mansard(rect(0,0,f.L*.5,f.W*.55),h+4,3,4.4,slate,'#73909e')
  }})},
  {id:'Palacio Euskalduna',at:[-22009,-46326],make:p=>palace('Palacio Euskalduna',p,{h:20,col:'#a4563b',floors:4,step:7,w:1.6,trim:'#7d3f2c',pitch:0,roof:'#c9c6bb',extra(k,r,f){k.prism(inset(r,13),20,14,'#b9623f','#8b4a36');k.windows(inset(r,13),23,7,{step:9,w:2.4,trim:'#7d3f2c'})}})},
  {id:'Azkuna Zentroa',at:[-21425,-45522],make:p=>palace('Azkuna Zentroa',p,{h:17,col:'#e79a6b',floors:3,step:5.4,w:1.1,kind:'arch',trim:'#ffe2b6',roof:'#cfd8d6',pitch:0,extra(k,r,f,h){
   for(const [a,b] of rect(0,0,f.L-7,f.W-7)){k.box(a,b,8.4,8.4,0,h+6,'#f0b183');k.windows(rect(a,b,8.4,8.4),h+1,3.6,{step:3.6,w:.9,kind:'arch',trim:pale});k.cornice(rect(a,b,8.4,8.4),h+5.6,.8,.7,pale);k.taper(rect(a,b,9,9),a,b,.3,h+6.4,2.6,'#c4583c');k.pinnacle(a,b,h+9,2.6,pale)}
   k.prism(rect(0,0,f.L-26,f.W-26),h,6,'#9fd0d6','#dff0f0');for(let i=-2;i<=2;i++)k.box(i*14,0,1,f.W-26,h+6,.5,white)
  }})},
  {id:'Ayuntamiento de Bilbao',at:[-20310,-46020],make:p=>palace('Ayuntamiento de Bilbao',p,{h:15,col:'#fbe6bd',floors:3,step:4.6,kind:'arch',roof:slate,pitch:4,extra(k,r,f,h){k.tower(0,0,6.6,h+10,{cap:'dome',col:pale,bell:5,clock:true,eight:true,base:h});k.flag(0,f.W/2,h)}})},
  {id:'Isozaki Atea',at:[-20773,-46219],make:p=>glassTower('Isozaki Atea',p,83)},
  {id:'Isozaki Atea 2',at:[-20742,-46172],make:p=>glassTower('Isozaki Atea 2',p,83)},
  {id:'Catedral de Santiago',at:[-20289,-45265],make:p=>church('Catedral de Santiago',p,{h:16,cap:'needle',rise:16,size:8,eight:true,end:-1})},
  {id:'San Antón',at:[-20205,-45053],make:p=>church('San Antón',p,{h:14,cap:'dome',rise:14,size:7.6,eight:false,end:-1})},
  {id:'Basílica de Begoña',at:[-19516,-45411],make:p=>church('Basílica de Begoña',p,{h:15,cap:'lantern',rise:17,size:9.5,end:-1,clock:true})},
  {id:'San Nicolás',at:[-20236,-45571],make:p=>church('San Nicolás',p,{h:15,cap:'dome',rise:9,size:6.5,eight:true,bare:true,end:-1})},
  {id:'Puente Bizkaia',at:[-27970,-52572],none:true,make:(_,O)=>transporter('Puente Bizkaia',[-28034,-52529],[-27900,-52619],O)},
  {id:'Zubizuri',at:[-20670,-46248],none:true,make:(_,O)=>zubizuri('Zubizuri',[[-20755,-46222],[-20722,-46226],[-20697,-46235],[-20670,-46248],[-20648,-46267],[-20638,-46285]],O)}
 ],
 ss:[
  {id:'Catedral del Buen Pastor',at:[56683,-51848],make:p=>{
   const f=frame(p),k=sculpture('Catedral del Buen Pastor',f.x,f.z,f.a,f.L/2+6),r=k.ring(p),col='#ecd3a2';
   // The 75 m spire stands over the entrance, on the north side of the plan.
   const s=Math.sign(k.local([f.x,f.z-40])[0]),L=f.L,W=f.W;
   k.prism(r,0,15,col,pale);k.cornice(r,0,1.2,.4,plinth);k.cornice(r,14.3,.9,.4,pale);k.windows(r,4.5,8.4,{step:6.6,w:1,kind:'lancet',trim:pale,least:5});k.buttress(r,14.5,{step:6.6,w:1.2,d:1.9,col,cap:5.5,least:6});
   k.mansard(r,15.2,5,2.6,slate);
   const nave=rect(-s*4,0,L-15,W*.3),arm=rect(-s*L*.2,0,W*.3,W*.86);
   for(const [q,ridge] of [[nave,[L-15,W*.3]],[arm,null]]){k.prism(q,15,9,col);k.cornice(q,23.5,.8,.4,pale);k.windows(q,17.4,4.8,{step:6.6,w:.9,kind:'lancet',trim:pale})
    if(ridge){const b=q.map(([a])=>[a,0]);k.skirt(q,b,24.3,7,slate)}else{const c=-s*L*.2;k.skirt(q,q.map(([,b])=>[c,b]),24.3,7,slate)}}
   const x=s*(L/2-6);k.tower(x,0,11,38,{cap:'needle',eight:true,col,bell:10,clock:true});
   k.face('#5d4a39',...[[-2.6,0],[2.6,0],[2.6,6],[0,9.4],[-2.6,6]].map(([b,y])=>[x+s*5.75,y+.3,b]));
   return k.model}},
  {id:'San Vicente',at:[56474,-52722],make:p=>church('San Vicente',p,{h:17,cap:'flat',rise:7,size:10,eight:false,end:-1,col:'#dcc191'})},
  {id:'Santa María del Coro',at:[56260,-52657],make:p=>church('Santa María del Coro',p,{h:17,cap:'dome',rise:9,size:6.5,eight:true,end:1,bare:true,col:'#ecd0a0',porch(k,r,f){
   k.tower(f.L/2-3.6,f.W/2-5,6,26,{cap:'dome',eight:true});k.prism(wheel(-4,0,8,12,0),17,7,stone);let y=24;for(const [a,b,q] of [[1,.8,3],[.8,.4,2.8],[.4,.1,1.2]]){k.taper(wheel(-4,0,8.3*a,12,0),-4,0,b/a,y,q,tile);y+=q}k.cross(-4,0,y)}})},
  {id:'Ayuntamiento de Donostia',at:[56338,-52388],make:p=>palace('Ayuntamiento de Donostia',p,{h:14,col:'#f8e2b6',floors:3,step:4.6,kind:'arch',roof:slate,pitch:3.6,extra(k,r,f,h){
   const s=Math.sign(k.local([56250,-52300])[1])||1;
   for(const e of [-1,1])k.tower(e*f.L*.24,s*(f.W/2-8),6.6,h+6,{cap:'dome',eight:true,bell:5,col:pale,base:h});k.flag(0,s*(f.W/2-4),h+2)
  }})},
  {id:'Teatro Victoria Eugenia',at:[56731,-52506],make:p=>palace('Teatro Victoria Eugenia',p,{h:17,col:'#f0d4a0',floors:3,step:4.8,kind:'arch',roof:slate,pitch:3.6,extra(k,r,f,h){for(const [a,b] of rect(0,0,f.L-6,f.W-6)){k.box(a,b,5.4,5.4,0,h+4,stone);k.windows(rect(a,b,5.4,5.4),h+.6,2.2,{step:2.4,w:.5,kind:'arch'});k.taper(rect(a,b,6.2,6.2),a,b,.1,h+4,2.6,slate)}}})},
  {id:'Hotel María Cristina',at:[56784,-52416],make:p=>palace('Hotel María Cristina',p,{h:20,col:'#fff0cf',floors:5,step:4.4,roof:slate,pitch:5,extra(k,r,f,h){for(const e of [-1,1]){const x=e*(f.L/2-6),z=0;k.prism(wheel(x,z,5),h-4,7,pale);let y=h+3;for(const [a,b,q] of [[1,.86,2],[.86,.5,2.3],[.5,.1,1.5]]){k.taper(wheel(x,z,5.2*a),x,z,b/a,y,q,slate);y+=q}k.pinnacle(x,z,y-.2,2.4,pale)}}})},
  {id:'Castillo de la Mota',at:[56079,-52777],make:p=>keep('Castillo de la Mota',p,11)},
  {id:'Sagrado Corazón de Urgull',at:[56078,-52772],none:true,make:(_,O)=>{
   const k=sculpture('Sagrado Corazón de Urgull',56078-O.x,-52772-O.z,0,16);
   k.box(0,0,9,9,0,15,stone);k.cornice(rect(0,0,9,9),14.4,.9,.6,pale);k.windows(rect(0,0,9,9),4,7,{step:9,w:1.5,kind:'arch',least:4});k.box(0,0,5,5,15,2.4,pale);
   k.taper(wheel(0,0,1.9),0,0,.72,17.4,6.5,white);k.prism(wheel(0,0,1.45),23.9,3,white);k.box(0,0,6.8,1.1,25.2,1.1,white);k.prism(wheel(0,0,.85),26.9,2,white);return k.model}}
 ]
};
function glassTower(id,plan,h){
 const f=frame(plan),k=sculpture(id,f.x,f.z,f.a,f.L/2+6),r=k.ring(plan);
 k.prism(r,0,h,'#6fa5ba','#d9e9ea');
 for(let y=4;y<h;y+=3.8)k.cornice(r,y,.4,.18,'#dceef2');
 k.windows(r,6,h-12,{step:9,w:.35,trim:null,pane:'#f2fbfb'});k.prism(inset(r,3),h,3.4,white,'#b6c9cd');
 return k.model
}
const sacred=/eliza|iglesia|parrok|parroq|katedral|basilik|basílica|ermita|baseliza|komentua|convento|capilla|kapera|^san(ta|to)? |^done |^andra /i;

// Takes each footprint out of the generic city and returns its model.
export function monuments(region,city,origin={x:0,z:0}){
 city.cleared=[];
 const list=[...(catalogue[region]||[]),...({vg:[battleMonument,...gasteiz],bi:bizkaia,ss:gipuzkoa}[region]||[])],models=[],taken=new Set();
 const own=(x,z)=>{
  let best,limit=9;
  for(const b of city.b){
   if(taken.has(b)||abs(b[1]-x)>190||abs(b[2]-z)>190||b.length<9)continue;
   if(inside({x,z},b))return b;
   for(let i=1;i<b.length;i+=2){const d=hypot(b[i]-x,b[i+1]-z);if(d<limit){limit=d;best=b}}
  }
  return best
 };
 const spot=([x,z])=>[x-origin.x,z-origin.z];
 for(const item of list){
  if(item.none){
   if(item.clear)city.cleared.push([0,...item.clear.flatMap(spot)]);
   models.push(item.make(null,origin));continue
  }
  const b=own(...spot(item.at));if(!b)continue;
  taken.add(b);
  if(item.clear)city.cleared.push([0,...item.clear.flatMap(spot)]);
  const all=[pairs(b),...(item.also||[]).map(p=>{const q=own(...spot(p));if(!q)return null;taken.add(q);return pairs(q)})];
  models.push(item.make(all[0],origin,all))
 }
 // Every other parish gets a pitched roof, a belfry and stone walls. The plan
 // generator marks free-standing churches with a 25 m placeholder height.
 for(const [x,z,name] of city.landmarks||[]){
  if(!sacred.test(name))continue;
  const b=own(...spot([x,z]));
  if(!b||b[0]!==25)continue;
  const plan=pairs(b),A=abs(area(plan)),f=frame(plan);
  if(A<110||A>3200||f.W<7)continue;
  taken.add(b);
  const q=abs(near(x*3+z*7))%4;
  models.push(church(name,plan,{h:max(8,min(15,f.W*.62)),rise:max(5,min(11,f.W*.45)),cap:['pyramid','lantern','dome','pyramid'][q],eight:q===1,end:q%2?1:-1,bare:A<500,col:[stone,'#ead0a0','#f5dfb4','#e6c797'][q]}))
 }
 city.cleared.push(...taken);
 if(taken.size)city.b=city.b.filter(b=>!taken.has(b));
 return models
}
