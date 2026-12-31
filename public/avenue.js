import {PerspectiveCamera} from './lib/three.module.min.js';
import {clamp} from './network.js';
import {turn,offset} from './driving.js';
import {season} from './architecture.js';
import {lineLabel,colors} from './icons.js';
import {cathedral,paintCathedral} from './catedral.js';
import {pavement} from './pavement.js';
const TAU=Math.PI*2;
import {mix,tone} from './tone.js';
const hash=i=>Math.abs(Math.sin(i*12.9898+78.233)*43758.5453)%1;
const facades=['#d99b76','#e4cbb0','#ddd7bf','#c4856b','#e2c6aa','#f1e6d3','#bc8776','#9baab3','#d7aea0','#eee4ce'];
const asphalt='#586171',light='#fff9dc',ink='#213144',grey='#657587',steel='#9caeb6',glow='#ffe5a0';
const gridKey=(x,z)=>Math.floor(x/90)*10000+Math.floor(z/90);
// Spatial index over facade sections. Long walls are split to bound the depth span at bends.
export function streetGrid(city,atlas){
 const grid=new Map();
 function add(obj){
  const k=gridKey(obj.x,obj.z);
  if(!grid.has(k))grid.set(k,[]);
  grid.get(k).push(obj)
 }
 for(const b of atlas?city.b.concat(atlas.gaps):city.b){
  const level=atlas?.heights.get(b),parliament=b[1]===-39&&b[2]===506&&b.length===9;
  const height=parliament?14.5:level&&b[0]<32?Math.max(level*3.07+.83,level===1&&b[0]>7?6:3.88):b[0];
  let area=0;
  for(let i=1,j=b.length-2;i<b.length;j=i,i+=2)area+=b[j]*b[i+1]-b[i]*b[j+1];
  const sign=area>0?1:-1,id=Math.abs(Math.round(b[1]*3+b[2]));
  for(let j=b.length-2,i=1;i<b.length;j=i,i+=2){
    const dx=b[i]-b[j],dz=b[i+1]-b[j+1],len=Math.hypot(dx,dz);
    if(len<.15)continue;
    const steps=Math.ceil(len/13);
    for(let n=0;n<steps;n++){
     const a=b[j]+dx*n/steps,c=b[j+1]+dz*n/steps;
     add({x:a+.5*dx/steps,z:c+.5*dz/steps,a,c,dx:dx/steps,dz:dz/steps,len:len/steps,height,id,sign,level,parliament})
    }
  }
 }
 return grid
}
export function avenue(canvas,city,index,atlas){
 const ctx=canvas.getContext('2d',{alpha:false}),camera=new PerspectiveCamera(65,1,.6,500);
 let w,h,f,cx,cy,origin,eye,rx,rz,fx,fz,night,sun,accent,fog,skyHigh,skyMid;
 let palette='',trees,route,tram,bei,car,low;
 const view={},nueva=cathedral();
 const ground=atlas&&pavement(ctx,atlas);
 const mask=new Map(),sections=new Map(),tintCache=new Map();
 function color(c,d=0){
  const level=clamp(Math.floor((d-36)/22),0,13),key=c+level;
  let col=tintCache.get(key);
  if(!col){
   col=tone(c,night,sun.gold);
   if(level)col=mix(col,fog,level/16);
   tintCache.set(key,col)
  }
  return col
 }
 const P=(x,z,y=0)=>{
   const a=x-origin.x,b=z-origin.z;
   return [a*rx+b*rz,y-eye,a*fx+b*fz]
 };
 const project=(p,y=0)=>P(p.x,p.z,y);
 const sx=p=>cx+f*p[0]/p[2],sy=p=>cy-f*p[1]/p[2];
 function pixel(x,y,col,r){ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
 function halo(x,y,col,r){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col+'b9');g.addColorStop(.26,col+'53');g.addColorStop(1,col+'00');pixel(x,y,g,r)
 }
 function poly(col,...p){
   ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();ctx.fill()
 }
 function line(col,x,y,X,Y,r){ctx.strokeStyle=col;ctx.lineWidth=r;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()}
 const near=.55;
 function cut(a,b){
  const t=(near-a[2])/(b[2]-a[2]);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,near]
 }
 // Clip in camera coordinates before dividing by depth.
 function fill(col,points){
  let a=points.at(-1),first=true;
  ctx.beginPath();
  for(let b of points){
   if((a[2]<near)!==(b[2]<near)){
    const c=cut(a,b);ctx.lineTo(sx(c),sy(c));first=false
   }
   if(b[2]>=near){ctx.lineTo(sx(b),sy(b));first=false}a=b
  }
  if(!first){ctx.closePath();ctx.fillStyle=col;ctx.fill()}
 }
 function stroke(col,a,b,r){
  if(a[2]<near&&b[2]<near)return;
  if(a[2]<near)a=cut(a,b);
  if(b[2]<near)b=cut(b,a);
  line(col,sx(a),sy(a),sx(b),sy(b),r)
 }
 function sky(yaw){
  const g=ctx.createLinearGradient(0,0,0,cy);
  g.addColorStop(0,skyHigh);g.addColorStop(.73,skyMid);g.addColorStop(1,fog);
  ctx.fillStyle=g;ctx.fillRect(0,0,w,cy+2);
  if(night>.63)for(let i=0;i<80;i++){
   const x=cx+turn(i*4.178-yaw)*f;if(x>0&&x<w)pixel(x,hash(i)*cy,'#e4f2ff88',hash(i+3)+.2)
  }
  const sl=turn(Math.PI/2+sun.phase*Math.PI-yaw);
  if(Math.abs(sl)<1.12){
   const x=cx+Math.tan(sl)*f,y=cy-(.105+.32*Math.sin(sun.phase*Math.PI))*h;
   halo(x,y,night>.55?'#c3ddff':'#ffce87',h*.26);pixel(x,y,night>.55?'#e4faff':'#ffffe4',h*.025)
  }
  for(let j=0;j<3;j++){
   ctx.fillStyle=mix(fog,color('#517384'),.22+j*.21);
   ctx.beginPath();ctx.moveTo(0,cy+2);
   for(let x=0;x<w+10;x+=9){
    const a=yaw-Math.atan((x-cx)/f);
    ctx.lineTo(x,cy-h*(.073-.021*j+.016*Math.sin(16*a+j*2)+.007*Math.cos(39*a+3*j)+.002*Math.sin(a*128)))
   }
   ctx.lineTo(w,cy+2);ctx.fill()
  }
  const earth=ctx.createLinearGradient(0,cy,0,h);
  earth.addColorStop(0,color('#92a5a8'));earth.addColorStop(.32,color('#899295'));earth.addColorStop(1,color('#929ea5'));
  ctx.fillStyle=earth;ctx.fillRect(0,cy,w,h-cy);
 }
 function roadPoint(d){
  let p=sections.get(d);
  if(!p){p=route.at(d);sections.set(d,p)}
  return p
 }
 function road(a,b){
  const pts=[];
  for(let d=a;d<=b;){
   const p=roadPoint(d),q=project(p);
   pts.push([q, -p.dz*rx+p.dx*rz,-p.dz*fx+p.dx*fz]);d+=d-a>120?8:d-a>48?4:2;
  }
  function strip(l,r,c,y=0){
    const v=[];
    for(let [p,u,t] of pts)v.push([p[0]+l*u,p[1]+y,p[2]+l*t]);
    for(let i=pts.length-1;i>=0;i--){
     const [p,u,t]=pts[i];v.push([p[0]+r*u,p[1]+y,p[2]+r*t])
    }
    fill(color(c),v)
  }
  strip(-22,19,'#9baf83');strip(-17,11,'#bbbcb6');strip(-14,-7.3,asphalt);
  strip(-10.8,-10.65,'#dcdccd');strip(-7.3,-5.3,'#849b67');
  strip(2.6,4.6,'#a96655');strip(2.65,2.77,'#ede7d3');strip(4.44,4.56,'#ede7d3');
  strip(-5.4,2.1,'#e5e2d9',.04);strip(-5.2,1.9,tram?'#88996c':asphalt);strip(1.86,1.96,'#48566a');
  if(tram){
   for(const base of [-3.35,0]){
    strip(base-1.11,base+1.11,'#767f6b');
    for(let s of [-1,1]){
     const x=base+s*.55;
     strip(x-.105,x+.105,'#424b56');strip(x-.054,x+.04,'#c9d4db');strip(x+.102,x+.147,'#3b454b')
    }
   }
  }else{
   if(bei){strip(-1.54,1.63,'#7f665e');strip(-1.79,-1.59,'#efddd0')}
   strip(1.52,1.66,'#eeeada');strip(-4.99,-4.88,'#dddacc');
   for(let x of [-.95,.85])strip(x-.15,x+.15,bei?'#79605a':'#555e6d')
  }
  const patch=(d,r,l,s,c,y=0)=>{
   const p=roadPoint(d),q=roadPoint(d+s);
   fill(c,[project(offset(p,r),y),project(offset(p,l),y),project(offset(q,l),y),project(offset(q,r),y)])
  };
  for(let d=a-(a%4);d<b-6;d+=4){
   if(!tram&&!bei&&d%8===0)patch(d,-1.8,-1.64,3.8,color('#f7f4e3'));
   if(d-a<95)patch(d,3.55,3.64,1.35,color('#f2e7ce'));
   if(d-a<64){
    patch(d,4.6,11,.037,color('#909591'));patch(d,2.04,2.13,2.97,color('#fcf3df'));
    if(tram)for(let i=0;i<2;i++)for(let r of [0,-3.35]){
     for(let s of [-1,1])patch(d+i*2,r+.69*s,r+1.02*s,.22,color('#5f6b5c'));
    }
   }
  }
  for(const s of car.stops){
   const d=s.d-29;
   if(d<a-6||d>b)continue;
   patch(d-1.5,-5.2,1.9,6.6,color(asphalt));
   for(let j=0;j<10;j++)patch(d,-5+j*.7,-4.6+j*.7,3.6,color('#ede8d8'));
   if(tram)for(let x of [-3.9,-2.8,-.55,.55])patch(d-1.5,x-.06,x+.06,6.6,color('#bec6ca'));
   patch(d-4,-1.55,1.7,.35,color('#e9e9df'))
  }
  if(night>.28){
   const g=ctx.createRadialGradient(cx,cy+h*.21,4,cx,cy+h*.25,h*.36);
   g.addColorStop(0,'#ffecbd4c');g.addColorStop(1,'#ffecbd00');
   ctx.fillStyle=g;ctx.fillRect(0,cy,w,h-cy)
  }
 }
 function wall(o,d){
  let A=P(o.a,o.c),B=P(o.a+o.dx,o.c+o.dz);
  if(A[2]<near&&B[2]<near)return;
  const a0=A[2],b0=B[2];
  const a=sx(A),b=sx(B),height=o.height;
  if((B[0]*a0-A[0]*b0)*o.sign>0)return;
  if(a0>=near&&b0>=near&&(Math.max(a,b)<0||Math.min(a,b)>w))return;
  // Project each bay in real wall coordinates; doors and balconies retain
  // their width as the observer passes a corner or the camera near plane.
  const X=t=>A[0]+(B[0]-A[0])*t,Z=t=>a0+(b0-a0)*t;
  function panel(l,r,m,n,c){
   const z=Z(l),z2=Z(r);
   if(z<near&&z2<near)return;
   if(z<near)l=(near-a0)/(b0-a0);if(z2<near)r=(near-a0)/(b0-a0);
   const s=f/Math.max(near,Z(l)),S=f/Math.max(near,Z(r)),x=cx+X(l)*s,u=cx+X(r)*S;
   if(Math.max(x,u)<-1||Math.min(x,u)>w+1)return;
   poly(c,x,cy+(eye-m)*s,u,cy+(eye-m)*S,u,cy+(eye-n)*S,x,cy+(eye-n)*s)
  }
  const id=o.id,lit=(o.dx*.6+o.dz*.9)*o.sign>0;
  const modern=o.x>1240||o.x<-1640||o.z<-1510,old=o.x>-370&&o.x<800&&o.z>-145&&o.z<901;
  const europa=o.x< -469&&o.x> -565&&o.z> -310&&o.z< -164;
  const paint=europa?'#516f54':modern?['#c4cbd0','#d3ac89','#e3ded2','#bd7c65','#829297'][id%5]:old?['#e4cbb0','#ddaf83','#e2ceb6','#c17961','#ddd5be','#c69178'][id%6]:facades[id%facades.length];
  const base=color(lit?paint:mix(paint,'#36516b',.34),d);
  panel(-.001,1.001,0,height,base);
  if(d>(low?104:157)||Math.abs(a-b)<2)return;
  const trim=color(lit?'#f4e9d9':'#a7acac',d),dark=color('#354959',d),glass=color('#597d8e',d);
  const fine=d<(low?31:65);
  panel(0,1,height-.52,height+.12,old?color('#a25d47',d):trim);
  panel(0,1,height-.79,height-.52,dark);
  panel(0,1,0,Math.min(height-.42,3.54),color(modern?'#666875':'#8c877f',d));
  if(o.parliament){
   const stone=color('#cbb596',d),cream=color('#e4d8c0',d);
   panel(0,1,0,6.2,stone);panel(0,1,6.2,13.8,cream);
   for(let j=0;j<3;j++){
    const u=j/3;
    panel(u+.058,u+.27,6.96,12.37,stone);
    panel(u+.081,u+.248,7.22,11.98,dark);
    panel(u+.091,u+.24,7.45,11.73,glass);
    panel(u+.16,u+.17,7.23,11.88,stone);
    panel(u+.041,u+.29,12,12.42,trim);
    panel(u+.075,u+.254,.3,4.75,dark);
    panel(u+.06,u+.27,7.01,8.06,color('#263846',d))
   }
   for(let y of [5.66,6.3,13.4,14.18])panel(0,1,y,y+.24,trim);
   panel(0,.064,0,height,stone);
   if(o.x>-6&&o.z<529){
    panel(.12,.87,5.94,14,color('#192a48',d));
    if(Z(.5)>3){
     ctx.fillStyle=light;ctx.font='800 '+(f/Z(.5)*.51)+'px Manrope,sans-serif';ctx.textAlign='center';
     ctx.fillText('EUSKO',cx+X(.5)*f/Z(.5),cy-7*f/Z(.5),Math.abs(b-a)*.64);
     ctx.fillText('LEGEBILTZARRA',cx+X(.5)*f/Z(.5),cy-6.2*f/Z(.5),Math.abs(b-a)*.64)
    }
   }
   return
  }
  if(o.len<1.6)return;
  if(europa){
   for(let j=0;j<10;j++){
    const a=hash(id+j+o.x);
    const shades=['#4b7053','#607848','#77994d','#445e49','#95a552','#5b8352'];
    for(let y=3;y<height-.4;y+=.93){
     const u=Math.floor((a*33+hash(Math.floor(o.z)+j/2+y)*2+y*.36))%shades.length;
     panel(j/10,(j+1)/10,y,Math.min(height-.25,y+.99),color(shades[u],d))
    }
    if(j%3===0)panel(j/10,j/10+.019,3,height+.2,trim)
   }
   for(let y=5;y<height-2;y+=3.8){panel(.08,.91,y,y+1.29,dark);panel(.14,.66,y+.22,y+1.06,glass)}
  }
  const count=Math.ceil(o.len/(modern?4.6:old?3.15:3.85)),balcony=!modern&&id%3!==1;
  if(fine&&atlas&&o.shop===undefined){
   o.shop=atlas.places.around(o,9).find(s=>{
    const x=s.x-o.a,z=s.z-o.c;
    const t=(x*o.dx+z*o.dz)/(o.len**2);
    return t>0&&t<1&&Math.abs(x*o.dz-z*o.dx)/o.len<7
   })||null
  }
  const retail=o.shop||old&&id%4!==0;
  const board=color(o.shop?.pharmacy?'#198668':['#963b37','#226466','#91603d','#363e4c','#345771'][id%5],d);
  for(let i=0;i<count;i++){
   const l=(i+(modern?.095:.18))/count,r=(i+(modern?.91:.82))/count;
   const mid=(l+r)/2;
   if(Z(mid)<-.8||Math.abs(X(mid))>Z(mid)*cx/f+3.5)continue;
   panel((i+.04)/count,(i+.94)/count,.19,2.88,night>.5&&(i+id)%4===0?'#e8b778':dark);
   if(fine){
    panel((i+.1)/count,(i+.87)/count,.43,2.51,retail?glass:color('#536570',d));
    panel(i/count,(i+1)/count,2.55,3.33,retail?board:trim);
    panel((i+.26)/count,(i+.3)/count,.2,2.54,trim);
    if(retail){
     panel((i+.48)/count,(i+.52)/count,.12,2.56,dark);
     panel(i/count,(i+1)/count,2.34,2.55,'#1a263446')
    }
   }
   if(europa)continue;
   for(let y=4.18,floor=1;y<height-1.9;y+=3.07,floor++){
    if(cy-(y-eye)*f/Math.max(Z(l),Z(r),.5)<-2)break;
    const on=night>.28&&((id+i*13+floor*7)%11)<4;
    if(fine)panel(l-.017,r+.017,y-.09,y+1.87,trim);
    panel(l,r,y,y+1.77,on?((i+id)%2?glow:'#f1b271'):dark);
    if(fine){
     panel(l,r,y+.15,y+1.45,on?'#ffc571':glass);
     panel(l+(r-l)*.43,l+(r-l)*.51,y,y+1.67,trim);
     if((id+i+floor)%5===0)panel(l,r,y+.9,y+1.74,trim);
     if(balcony&&(i%2===0||old)){
      panel(l-.025,r+.025,y-.49,y-.23,'#1a253c46');
      panel(l-.032,r+.032,y-.28,y-.08,trim);
      panel(l-.03,r+.03,y-.08,y+.61,'#1825386a');
      panel(l-.03,r+.03,y+.59,y+.68,dark);
      for(let j=0;j<4;j++)panel(l+(r-l)*j/3,l+(r-l)*j/3+.006,y-.1,y+.63,dark)
     }else panel(l-.02,r+.02,y-.16,y-.01,trim)
    }
   }
  }
  if(fine&&(o.shop||europa&&Math.abs(o.z+262)<6)&&o.len>4&&Z(.5)>2&&Math.abs(a-b)>48&&a0>1&&b0>1){
   ctx.save();ctx.translate(cx+X(.5)*f/Z(.5),cy+(eye-2.95)*f/Z(.5));
   ctx.transform(1,(eye-2.95)*(f/b0-f/a0)/(b-a),0,1,0,0);
   ctx.font='800 '+Math.min(33,.47*f/Z(.5))+'px Manrope,sans-serif';ctx.fillStyle=light;
   ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText(europa?'EUROPA':o.shop.name.toLocaleUpperCase('es'),0,0,Math.abs(a-b)*.84);ctx.restore()
  }
 }
 function visibleWall(o){
  if(mask.has(o))return mask.get(o);
  let min=Infinity;
  // Remove intrusions from sparse shapes and simplified footprints.
  const a=Math.max(0,car.d-270),b=Math.min(route.end,car.d+370);
  for(let i=a;i<=b;i+=4){
   const p=route.point(i),dx=p.x-o.a,dz=p.z-o.c;
   if(Math.abs(dx)>24||Math.abs(dz)>24)continue;
   const q=clamp((dx*o.dx+dz*o.dz)/(o.len*o.len),0,1);
   min=Math.min(min,(dx-q*o.dx)**2+(dz-q*o.dz)**2)
  }
  const clear=min>(atlas?5.4:31);mask.set(o,clear);return clear
 }
 function billboard({p,kind,id,name,shade,dir},depth){
  if(p[2]<near)return;
  const x=sx(p),y=sy(p),s=f/p[2];
  const rect=(a,b,c,d,fill)=>{ctx.fillStyle=fill;ctx.fillRect(x+a*s,y-(b+d)*s,c*s,d*s)};
  const bar=(a,b,c,d,width,col)=>line(col,x+a*s,y-b*s,x+c*s,y-d*s,Math.max(.66,s*width));
  const ball=(a,b,r,col)=>pixel(x+a*s,y-b*s,col,s*r);
  const dark=color(ink,depth),silver=color(steel,depth),metal=color(grey,depth),paper=color('#eeeae0',depth);
  const label=(title,a,b,size,width,c)=>{
   if(size*s<4)return;
   ctx.fillStyle=c;ctx.font='800 '+(size*s)+'px Manrope, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText(title,x+s*a,y-b*s,width*s)
  };
  if(kind==='tree'){
   const k=.74+hash(id+22)*.65,rad=s*k;
   if(depth>(low?48:82)){
    rect(-.17,0,.34,k*4.8,metal);
    ball(0,5.04*k,k*2,color(trees[id%trees.length],depth));return
   }
   const tint=trees[Math.abs(id)%trees.length];
   rect(-.19,0,.38,k*3.96,color('#6b5647',depth));
   bar(0,2.1*k,-.8*k,3.8*k,.14,color('#6c5141',depth));
   bar(.1,2.35*k,.75*k,3.36*k,.14,color('#79614f',depth));
   function crown(ox,oy,r){
    const c=x+ox*rad,t=y-oy*rad,q=rad*r;
    const point=(a,b)=>[c+a*q,t-b*q];
    const a=point(-1,-.28),b=point(-.91,.54),d=point(-.26,1.04),e=point(.64,.8),g=point(1,.02),j=point(.76,-.77),m=point(.07,-1),n=point(-.71,-.86),o=point(.28,-.35);
    poly(color(tint,depth),...a,...b,...d,...e,...g,...j,...m,...n);
    poly('#0c294132',...b,...a,...n,...m,...o,...d);poly('#05273e32',...a,...o,...g,...j,...m,...n);
    poly(night>.6?'#86adbf11':'#fff4ad35',...d,...o,...g,...e)
   }
   crown(0,4.87,1.97);
   if(depth<72&&!low){crown(-.86,4.2,1.16);crown(.6,5.83,1.06)}
  }else if(kind==='pole'){
   rect(-.075,0,.15,7.2,metal);rect(-.06,.22,.034,6.83,silver);
   rect(-.15,0,.3,1.15,dark);rect(-.143,.6,.286,.115,paper);
   const v=id%2?1:-1;
   bar(0,6.8,1.9*v,7.26,.105,metal);bar(1.7*v,7.26,2.72*v,7.26,.17,dark);
   bar(1.74*v,7.14,2.65*v,7.14,.11,night>.18?glow:paper);
   if(night>.15)halo(x+s*2.15*v,y-7.12*s,'#ffb460',s*1.72);
   if(tram&&!atlas){bar(0,6.2,v*(v===1?6.28:3.64),5.87,.072,metal);bar(0,6.92,v*2.5,6,.05,metal)}
  }else if(kind==='street'){
   const width=clamp(name.length*.135,2.1,4.4);
   rect(-.045,0,.09,3.55,metal);rect(-width/2,2.84,width,.66,paper);
   rect(-width/2+.033,2.875,width-.066,.59,'#21436a');
   label(name,0,3.18,.27,width-.17,light)
  }else if(kind==='bench'){
   for(const u of [-.67,.67])rect(u,0,.1,.76,metal);
   for(let j=0;j<3;j++)rect(-.9,.41+j*.176,1.8,.14,color('#946747',depth))
  }else if(kind==='bike'){
   for(let u of [-.72,.05,.82]){
    bar(u,0,u,.78,.073,silver);bar(u,.78,u+.59,.78,.073,silver);bar(u+.59,.78,u+.59,0,.073,silver)
   }
  }else if(kind==='mast'){
   rect(-.079,0,.158,6.62,metal);rect(-.076,0,.033,6.62,silver);
   rect(-.16,0,.32,.72,dark);
   bar(0,6.14,dir,5.8,.082,metal);bar(0,6.55,dir*.73,5.89,.056,metal)
  }else if(kind==='signal'){
   rect(-.07,0,.14,4.2,metal);rect(-.31,2.6,.62,1.61,dark);rect(-.34,4.11,.68,.11,metal);
   for(let i=0;i<3;i++)ball(0,3.9-i*.49,.182,i===2?'#3effbd':i===1?'#65512e':'#772f2c');
   if(depth<50)halo(x,y-2.92*s,'#34ffbf',s*.43);
  }else if(kind==='person'){
   const c=color(['#8b4652','#cc873c','#415c6e','#257a87','#8a725b'][id%5],depth);
   bar(-.08,.75,-.13,0,.144,dark);bar(.08,.75,.14,0,.144,dark);
   rect(-.225,.57,.45,.83,c);bar(-.21,1.39,-.29,.8,.125,c);bar(.21,1.39,.24,.8,.125,c);
   ball(0,1.61,.192,color('#c49772',depth));rect(-.18,1.64,.36,.15,dark)
  }else if(kind==='car'){
   for(let u of [-.69,.69])rect(u-.126,0,.252,.47,dark);
   poly(shade,x-s*.924,y-.2*s,x-s*.924,y-.8*s,x-s*.65,y-s*1.44,x+s*.65,y-s*1.44,x+s*.924,y-s*.8,x+s*.924,y-s*.2);
   poly(dark,x-s*.766,y-s*.86,x-s*.572,y-s*1.368,x+s*.572,y-s*1.368,x+s*.766,y-s*.86);
   bar(-.51,1.31,.21,1.31,.03,silver);rect(-.4,.28,.8,.31,dark);rect(-.235,.32,.47,.12,paper);
   for(let u of [-.69,.69]){
    rect(u-.181,.548,.362,.154,'#fffada');
    if(night>.45)halo(x+u*s,y-.6*s,'#ffea99',.63*s)
   }
  }else if(kind==='sign'){
   rect(-.071,0,.142,3.8,metal);rect(-.61,2.73,1.22,1.15,ink);
   rect(-.565,2.78,1.13,1.04,accent);label(lineLabel(car.trip.k),0,3.34,.4,1.04,ink);
   rect(-.43,1.07,.86,1.23,paper);rect(-.43,2.08,.86,.22,dark);
   for(let j=0;j<5;j++)rect(-.31,1.88-.16*j,.62,.041,metal);
   rect(-1.72,3.95,3.44,.76,ink);label(name,0,4.32,.37,3.21,light)
  }
 }
 function station({site},depth){
  const {loc,side,tram,covered,bench,pl}=site;
  const w=Math.min(3.2,pl?.width||2.52),a=tram?-6:pl||bei?-3.2:-1.85,b=-a;
  const at=(d,r,y)=>project(offset(loc,r*side,d),y);
  function wall(c,r,y,Y,A=a,B=b){fill(c,[at(A,r,y),at(B,r,y),at(B,r,Y),at(A,r,Y)])}
  function cap(c,y,r,R,A=a,B=b){fill(c,[at(A,r,y),at(B,r,y),at(B,R,y),at(A,R,y)])}
  const frame=color('#243541',depth),metal=color('#abb8be',depth);
  const band=tram?'#7ec549':pl||bei?'#7ace42':accent;
  if(pl){
   const l=Math.min(pl.length*.48,tram?20:9);
   wall(color('#878179',depth),-w*.49,0,.19,-l,l);
   cap(color('#d1cfc0',depth),.19,-w*.49,w*.49,-l,l);
   cap(color('#f0b857',depth),.2,-w*.49,-w*.41,-l,l);
   cap(color('#f4ecce',depth),.21,-w*.32,-w*.303,-l,l)
  }
  if(!covered)return;
  wall('#4892a275',w*.35,.27,2.88);
  wall('#f3fcff9b',w*.34,1.4,1.49);
  const beam=Math.max(.87,f*.117/Math.max(3,depth));
  for(let d of [a,b,(a+b)/2]){
    stroke(frame,at(d,w*.35,.07),at(d,w*.35,3.07),beam);
    stroke(metal,at(d,w*.32,2.68),at(d,-w*.22,3.02),beam*.74)
  }
  if(bench){
   for(let j=0;j<(tram?3:1);j++){
    const u=tram?-4.6+j*3.4:-1.15,v=u+2.35;
    for(let d of [u+.28,v-.28])stroke(frame,at(d,w*.18,.18),at(d,w*.18,.75),beam);
    cap(color('#96654e'),.71,.04,w*.26,u,v);wall(color('#b6825c'),w*.25,.73,1.13,u,v);
    wall(metal,.04,.62,.72,u,v)
   }
  }
  if(bei||pl&&!tram){
    wall(band,w*.34,.25,2.95,a,a+.12);
    wall(metal,w*.33,.34,2.84,a+.14,a+1.23);
    wall(color('#e3ece8'),w*.32,.8,2.3,a+.18,a+1.17);
    for(let y=.98;y<2.1;y+=.23)wall(y>1.6?band:frame,w*.31,y,y+.056,a+.32,a+1)
  }
  cap(frame,3,-w*.4,w*.42);
  wall(frame,-w*.4,2.92,3.26);wall(band,-w*.405,3.2,3.32);
  wall(night>.25?glow:light,-w*.4,2.9,2.96);
  fill(frame,[at(a,-w*.4,2.9),at(a,w*.42,2.9),at(a,w*.42,3.27),at(a,-w*.4,3.27)]);
  if(depth<68){
   const edge=at(a,0,2.5);
   if(edge[2]>1){
    const scale=f/edge[2],x=sx(edge),y=sy(edge);
    ctx.fillStyle=frame;ctx.fillRect(x-.92*scale,y-.28*scale,1.84*scale,.56*scale);
    ctx.fillStyle=band;ctx.fillRect(x-.92*scale,y-.28*scale,.083*scale,.56*scale);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=light;
    ctx.font='800 '+(.274*scale)+'px Manrope,sans-serif';
    ctx.fillText(tram?'Euskotren':pl||bei?'BEI':'TUVISA',x,y,1.55*scale)
   }
  }
 }
 function shelter({base},depth){
  const at=(d,r,y)=>project(offset(roadPoint(d),r),y);
  const a=base-4,b=base+6.6;
  function side(c,r,y,Y){fill(c,[at(a,r,y),at(b,r,y),at(b,r,Y),at(a,r,Y)])}
  function cap(c,y,r,R){fill(c,[at(a,r,y),at(b,r,y),at(b,R,y),at(a,R,y)])}
  cap(color('#d3d4c6',depth),.2,2,5.6);cap(color('#e3ab46',depth),.23,2,2.22);
  side('#3984a285',4.76,.31,3);
  for(let d of [a,b,a+4])stroke(color(ink,depth),at(d,4.77,.2),at(d,4.77,3.25),Math.max(1,f*.14/Math.max(2,depth)));
  cap(color('#986347'),.77,3.76,4.38);side(color('#af714e'),4.37,.68,1.2);
  cap(color(ink,depth),3.12,2.15,5.28);
  side(color(ink,depth),2.15,2.96,3.37);side(accent,2.14,3.25,3.44);
  side(night>.25?glow:light,2.13,2.95,3);
  fill(color(ink,depth),[at(a,2.12,3),at(a,5.25,3),at(a,5.25,3.42),at(a,2.12,3.42)])
 }
 function underpass({path},depth){
  const half=Math.max(2.98,path.w*.52+.39),R=path.pts;
  const wall=color('#87898b',depth),soffit=color('#364352',depth),trim=color('#c3c4bd',depth);
  const a=R[0],b=R.at(-1),d=Math.hypot(b.x-a.x,b.z-a.z);
  if(d<3)return;
  const axis={...a,dx:(b.x-a.x)/d,dz:(b.z-a.z)/d};
  const v=(t,r,h)=>project(offset(axis,r,t),h);
  fill(soffit,[v(0,-half,5),v(d,-half,5),v(d,half,5),v(0,half,5)]);
  fill('#0d223747',[v(0,-half,.02),v(d,-half,.02),v(d,half,.02),v(0,half,.02)]);
  for(const s of [-half,half]){
   fill(wall,[v(0,s,0),v(d,s,0),v(d,s,5),v(0,s,5)]);
   fill(soffit,[v(0,s,.1),v(d,s,.1),v(d,s,.48),v(0,s,.48)]);
   for(let j=2;j<d;j+=7)stroke(glow,v(j,s*.91,4.84),v(Math.min(d,j+2),s*.91,4.84),2.5)
  }
  for(const t of [0,d]){
   fill(trim,[v(t,-half,5),v(t,half,5),v(t,half,6.6),v(t,-half,6.6)]);
   stroke(soffit,v(t,-half,6.5),v(t,half,6.5),2)
  }
 }
 function stadium(m){
  const at=(x,y,z=-61.1)=>{const [u,h,v]=m.point([x,y,z]);return P(u,v,h)};
  const center=at(0,0);
  if(center[2]<3||origin.z>m.z-50)return;
  const plane=(l,r,b,t,c,z)=>fill(color(c,center[2]),[at(l,b,z),at(r,b,z),at(r,t,z),at(l,t,z)]);
  plane(-79,79,.04,16,'#b3b6b5');
  for(let i=-78;i<77;i+=6){
   plane(i,i+5.9,.25,4.9,'#285797');
   plane(i+.41,i+5.4,.61,4.4,'#293948');
   plane(i,i+5.95,5.24,12.69,'#7797ab');
   plane(i,i+.28,5.24,12.69,'#d7e2e8');
   plane(i,i+5.95,8.98,9.24,'#1c5396');
   if(i%18===0)plane(i-1,i+1,0,13.2,'#d7d2c2')
  }
  plane(-79,79,4.51,5.12,'#103d87');plane(-79,79,12.72,13.51,'#4e5864');
  plane(-80,80,13.5,16.9,'#eee2cd');
  const a=at(-29,15.2),b=at(29,15.2);
  if(Math.min(a[2],b[2])<2)return;
  const label='M E N D I Z O R R O T Z A';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color('#153f85',center[2]);
  for(let j=0;j<label.length;j++){
    const pos=at((j-(label.length-1)/2)*1.67,15.16);
    ctx.font='900 '+(2.46*f/pos[2])+'px Manrope,sans-serif';
    ctx.fillText(label[j],sx(pos),sy(pos),2.6*f/pos[2])
  }
 }
 function landmark(m){
  if(m.id==='nueva'){
   const illuminated=night<.08?color:(c,d)=>mix(color(c,d),mix(c,'#efa34b',.18),night*.44*clamp(1-d/277,0,1));
   return paintCathedral(nueva,origin,P,fill,illuminated)
  }
  const faces=[];
  for(const [c,vertices] of m.faces){
   const ps=vertices.map(([x,y,z])=>P(x,z,y));
   if(ps.every(p=>p[2]<near))continue;
   const z=ps.reduce((s,p)=>s+p[2],0)/ps.length;
   const [a,b]=vertices,dx=b[0]-a[0],dz=b[2]-a[2];
   const shade=dx*.68-dz*.72>0;
   faces.push({z,ps,c:shade?mix(c,'#374c65',.21):c})
  }
  faces.sort((a,b)=>b.z-a.z);
  for(const {ps,c,z} of faces)fill(color(c,z),ps);
  if(m.id==='mendi')stadium(m)
 }
 function render(vehicle,lightState,clock,month,quality,peek=0,traffic=true){
  car=vehicle;low=quality<1;tram=!car.trip.op;bei=['A','B'].includes(car.trip.k);
  if(route!==car.route){route=car.route;mask.clear();sections.clear()}
  sun=lightState;night=1-sun.light;trees=season(month);accent=colors[car.trip.k]||'#55eaba';
  const key=[sun.light,sun.gold,sun.clouds].map(x=>Math.round(x*80)).join('_');
  if(key!==palette){
   palette=key;tintCache.clear();
   const tone=(d,e,n)=>mix(mix(d,e,sun.gold),n,night);
   skyHigh=tone(mix('#3483c4','#798faa',sun.clouds),'#747996','#081328');
   skyMid=tone(mix('#9bcff0','#c3cbce',sun.clouds),'#f4b184','#1d3655');
   fog=tone('#f2e7d4','#ffcb8c','#395878')
  }
  w=canvas.width;h=canvas.height;cx=w/2;cy=h*.446;
  f=Math.max(.56*w,Math.min(w*.933,h*.925));
  eye=tram?2.16:2.05;
  const p=route.at(car.d),q=route.at(car.d+4.4);
  const yaw=p.yaw+.37*turn(q.yaw-p.yaw)+peek;
  origin=offset(p,tram?0:-.43);
  camera.position.set(origin.x,eye,origin.z);camera.lookAt(origin.x+Math.sin(yaw),eye,origin.z+Math.cos(yaw));camera.updateMatrixWorld(true);
  const t=camera.matrixWorldInverse.elements;rx=t[0];rz=t[8];fx=-t[2];fz=-t[10];
  sky(yaw);
  const start=Math.floor(car.d/2)*2-10,far=low?160:235;
  if(ground)ground({origin,future:route.point(car.d+25),sun,w,h,cx,cy,eye,f,rx,rz,fx,fz,color,fog,night,low});
  else road(start,start+far+50);
  const items=[],wires=[];
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   const cell=index.get(gridKey(origin.x+i*90,origin.z+j*90));
   if(!cell)continue;
   for(const o of cell){
    const c=P(o.x,o.z);
    if(c[2]<-7||c[2]>far||Math.abs(c[0])>c[2]*cx/f+14)continue;
    if(!visibleWall(o))continue;
    items.push({z:c[2],wall:o})
   }
  }
  for(const model of city.models){
   const c=P(model.x,model.z);
   if(c[2]>-model.radius&&c[2]<far+model.radius&&Math.abs(c[0])<c[2]*cx/f+model.radius*1.62)
    items.push({z:c[2]-(model.id==='nueva'?0:model.radius*.37),model})
  }
  function prop(kind,d,r,id,name){
   const pos=offset(kind==='car'?route.at(d):roadPoint(d),r),a=project(pos);
   if(a[2]<.6||a[2]>far||Math.abs(a[0])>cx*a[2]/f+5)return;
   const shade=kind==='car'?color(['#aa4344','#47689b','#d3c8b3','#e5ebf5','#678681'][id%5],a[2]):null;
   items.push({z:a[2],kind,p:a,id,name,shade});
   if(kind==='tree'||kind==='car'){
    const s=f/a[2];
    ctx.fillStyle='#12203138';ctx.beginPath();ctx.ellipse(sx(a)-s*.24,sy(a),s*(kind==='tree'?2.74:1.13),Math.min(s*.52,s*s*3/f),0,0,TAU);ctx.fill()
   }
  }
  function place(pos,kind,id,name,extra={}){
    const a=project(pos);
    if(a[2]<.76||a[2]>far||Math.abs(a[0])>cx*a[2]/f+3)return;
    const shade=kind==='car'?color(['#aa4344','#47689b','#d3c8b3','#e5ebf5','#678681'][id%5],a[2]):null;
    items.push({z:a[2],kind,p:a,id,name,shade,...extra})
  }
  if(atlas){
   if(view.stops!==car.stops){
    view.stops=car.stops;view.stations=car.stops.map(s=>atlas.station(s,route,tram));
    view.center=null
   }
   if(!view.center||Math.hypot(view.center.x-origin.x,view.center.z-origin.z)>30){
     view.center=origin;view.edges=atlas.tracks.around(origin,218);
     view.props=atlas.props.around(origin,213).concat(atlas.signs.around(origin,98))
   }
   if(!tram)for(const path of atlas.ways.around(origin,76)){
    if(!(path.flags&32)||path.flags&2)continue;
    const c=project(path),nearby=route.at(car.d+Math.max(0,c[2]));
    if(Math.hypot(nearby.x-path.x,nearby.z-path.z)>Math.max(path.w*.75,6)&&Math.hypot(path.x-origin.x,path.z-origin.z)>14)continue;
    items.push({z:c[2],path})
   }
   if(Math.hypot(origin.x+16,origin.z-534)<165){
    const c=P(-15,510);
    if(c[2]>-30)items.push({z:c[2]-14,parliament:true})
   }
   const nearby=[],seenPlatforms=new Set();
   for(let i=0;i<car.stops.length;i++){
    const s=car.stops[i],site=view.stations[i];
    if(Math.abs(s.d-car.d)>far+35)continue;
    const {loc,side,pl,covered}=site;
    const c=project(loc);
    if(c[2]<-18||c[2]>far||Math.abs(c[0])>cx*Math.max(0,c[2])/f+25)continue;
    nearby.push(loc);if(pl)seenPlatforms.add(pl);
    items.push({z:c[2],site});
    const forward=tram?7.4:pl?4.7:covered?2.54:0;
    place(offset(loc,-side*.44,forward),'sign',i,s.name||'');
    for(let j=0;j<(tram?3:2);j++)place(offset(loc,-side*(.2+.22*hash(i+j)),.52+j*(tram?1.88:1.04)),'person',i*4+j);
   }
   for(const pl of atlas.platforms){
    if(seenPlatforms.has(pl)||Math.abs(pl.x-origin.x)>116||Math.abs(pl.z-origin.z)>116)continue;
    const c=project(pl);
    if(c[2]<3||c[2]>99||Math.abs(c[0])>cx*c[2]/f+12)continue;
    const reverse=pl.dx*fx+pl.dz*fz<0;
    const loc=reverse?{...pl,dx:-pl.dx,dz:-pl.dz}:pl;
    const side=c[0]<0?-1:1;
    const site={loc,side,pl,covered:true,bench:true,tram:pl.tram};
    nearby.push(loc);items.push({z:c[2],site})
   }
   for(const o of view.props){
    const a=(o.x-origin.x)*fx+(o.z-origin.z)*fz;
    if(o.kind==='tree'&&o.blocked)continue;
    if(a<1.1||a>(o.kind==='tree'||o.kind==='signal'?(low?93:161):78))continue;
    const r=(o.x-origin.x)*rx+(o.z-origin.z)*rz;
    if(Math.abs(r)>cx*a/f+3||a<7&&Math.abs(r)<1.36)continue;
    if(o.kind==='tree'&&o.blocked===undefined){
     o.blocked=view.edges.some(e=>{
      if(e.o.k===7)return false;
      const x=o.x-e.x,z=o.z-e.z,u=clamp(x*e.dx+z*e.dz,0,e.len);
      return (x-e.dx*u)**2+(z-e.dz*u)**2<(e.o.w*.47)**2
     });
     if(o.blocked)continue
    }
    if((o.kind==='tree'||o.kind==='bench')&&nearby.some(s=>Math.abs(s.x-o.x)<4&&Math.abs(s.z-o.z)<4))continue;
    place(o,o.kind,o.id,o.name)
   }
   // Contact wire, steel running surfaces and overhead supports follow the
   // individual mapped tracks, including splits at junctions.
   for(const edge of view.edges){
    const {o,len,start}=edge;
    const depth=(edge.x-origin.x)*fx+(edge.z-origin.z)*fz;
    if(depth< -len||depth>(low?91:157)+len)continue;
    const side=(edge.x-origin.x)*rx+(edge.z-origin.z)*rz;
    if(Math.abs(side)>Math.max(0,depth)*cx/f+len*1.7+8)continue;
    if(o.k===3||o.k===7){
     if(depth<82+len)for(let sign of [-1,1]){
      const r=sign*(o.k===7?.83:.5);
      function steel(width,y,col){
       const point=(u,d)=>project(offset(edge,u,d),y);
       fill(color(col,Math.max(0,depth)),[point(r-width,-.053),point(r+width,-.053),point(r+width,len+.053),point(r-width,len+.053)])
      }
      steel(.099,.009,'#394143');steel(.047,.017,'#bcc2c4');
      if(depth<31)steel(.017,.023,'#e1e6e2')
     }
     if(o.k!==3)continue;
     const end=offset(edge,0,len);
     for(const y of [5.51,5.94])wires.push([project(edge,y),project(end,y)]);
     if(depth<98)for(let d=35-((start+15)%35);d<len;d+=35){
      const base=offset(edge,0,d);
      wires.push([project(base,5.5),project(base,6.01)]);
      const mast=offset(edge,3.54,d);
      if(nearby.some(s=>Math.hypot(s.x-mast.x,s.z-mast.z)<17))continue;
      if(tram&&Math.abs(side)<9){
       const pos=project(mast);
       if(!(pos[2]>1)||Math.abs(pos[0])<1.36&&pos[2]<9)continue;
       place(mast,'mast',0,'',{dir:(edge.dz*rx-edge.dx*rz)*3.54})
      }
     }
    }else if(traffic&&o.len>22&&!(o.flags&6)&&depth<119+len){
     const reverse=!(o.flags&1)&&((edge.dx*fx+edge.dz*fz)>0);
     const phase=(Math.abs(o.x*6+o.z*9)+clock*(reverse?-7.7:8.1))%78;
     for(let d=(phase-start)%78;d<len;d+=78){
      if(d<0)continue;
      const r=(reverse?-1:1)*(o.lanes>1?o.w*.24:0);
      const pos=offset(edge,r,d),c=project(pos);
      if(c[2]<2||Math.abs(c[0])>cx*c[2]/f+2)continue;
      const center=route.point(car.d+c[2]);
      if(Math.hypot(center.x-pos.x,center.z-pos.z)<2.78)continue;
      if(tram&&view.edges.some(e=>{
       if(e.o.k!==3)return false;
       const x=pos.x-e.x,z=pos.z-e.z,u=clamp(x*e.dx+z*e.dz,0,e.len);
       return (x-e.dx*u)**2+(z-e.dz*u)**2<6.25
      }))continue;
      const id=Math.abs(Math.round(o.x*6+o.z*9));
      place(pos,'car',id)
     }
    }
   }
  }else{
  for(let d=Math.floor(start/12)*12;d<start+far+60;d+=12){
   const id=d/12;
   if(!car.stops.some(s=>d>s.d-12&&d<s.d+12))prop('tree',d,5.85+hash(id),id+2751);
   if(id%3!==0)prop('tree',d,-6.76,id+2474);
   if(id%4===0)prop('tree',d+4,12.5+hash(id)*4,id+1979);
   if(id%3===0)prop('pole',d,id%2?-6.08:5.03,id);
   if(tram&&id%3===0){
    const a=roadPoint(d),b=roadPoint(d+36);
    for(let r of [0,-3.35]){
     const A=offset(a,r),B=offset(b,r);
     wires.push([project(A,5.52),project(B,5.52)],[project(A,5.9),project(B,5.9)],[project(A,5.5),project(A,5.98)])
    }
   }
  }
  for(let i=0;i<car.stops.length;i++){
   const stop=car.stops[i],d=stop.d;
   if(d<start||d>start+far+22)continue;
   prop('signal',d-29,2.32,i);
   const z=project(roadPoint(d+5))[2];
   if(z>-.5)items.push({z,base:d,station:true});
   prop('sign',d+8.2,2.4,i,stop.name||'');
   for(let j=0;j<3;j++)prop('person',d-1+j*2,3.23+hash(i+j)*.5,i*4+j);
  }
  if(traffic){
   const u=clock*8.6;
   for(let j=Math.floor((start+u)/91);j*91<start+far+u;j++)prop('car',j*91-u,tram?-9.2:-3.51,Math.abs(j))
  }
  }
  items.sort((a,b)=>b.z-a.z);
  for(const obj of items){
   if(obj.path)underpass(obj,obj.z);
   else if(obj.parliament){
    const at=(u,y)=>P(-38.3+u*.941,500+u*.337,y);
    for(let i=0;i<8;i++){
     const a=i*6.05,b=a+6;
     if(i!==3){
      fill(color('#b4a38c',obj.z),[at(a,0),at(b,0),at(b,.5),at(a,.5)]);
      for(let j=0;j<20;j++){
       const p=at(a+j*.3,3.55);
       stroke(color('#3a4345',obj.z),at(a+j*.3,.5),p,Math.max(.7,f*.049/Math.max(3,p[2])))
      }
      for(const h of [.72,2.93,3.31])stroke(color('#283745',obj.z),at(a,h),at(b,h),1.6)
     }
     fill(color('#c3ad89',obj.z),[at(a-.3,0),at(a+.3,0),at(a+.3,4),at(a-.3,4)]);
     fill(color('#e3d3b9',obj.z),[at(a-.45,3.84),at(a+.45,3.84),at(a+.45,4.2),at(a-.45,4.2)])
    }
   }
   else if(obj.wall)wall(obj.wall,obj.z);
   else if(obj.model)landmark(obj.model);
   else if(obj.site)station(obj,obj.z);
   else if(obj.station)shelter(obj,obj.z);
   else billboard(obj,obj.z)
  }
  for(const [a,b] of wires)stroke(color('#374b54',Math.max(0,a[2]))+'c8',a,b,Math.max(.62,w*.00078));
  if(sections.size>2800)sections.clear();
  return turn(route.at(car.d+10).yaw-p.yaw)
 }
 render.dispose=()=>ground?.dispose();
 return render
}
