import {PANE,sculpture,inset,rect,wheel,frame,palace} from './monuments.js';
// Landmarks of Bilbao and Donostia, and the monument in Virgen Blanca. Plans,
// axes and positions come from OSM. Volumes and heights are interpretations of
// each building, kept low-poly like the rest of the city.
const {PI,cos,sin,hypot,max,min,abs,sign}=Math;
const white='#fffaf0',pale='#fff3d6',stone='#efdcb4',warm='#e2c08a',iron='#2b4256',slate='#5b7280',gold='#f2bc4c';
const mix=(a,b,t)=>a+(b-a)*t;
const local=(k,O,pts)=>pts.map(([x,z])=>k.local([x-O.x,z-O.z]));
// Closed rings joined at different heights, with an open or a closed top.
function join(k,a,ya,b,yb,colors){
 const at=(y,i)=>typeof y==='number'?y:y[i];
 for(let i=0;i<a.length;i++){const j=(i+1)%a.length;k.face(Array.isArray(colors)?colors[i%colors.length]:colors,[a[i][0],at(ya,i),a[i][1]],[a[j][0],at(ya,j),a[j][1]],[b[j][0],at(yb,j),b[j][1]],[b[i][0],at(yb,i),b[i][1]])}
}

// --- Guggenheim ---
const titanium=['#f1ecdd','#d9dcd9','#fbf2da','#c9d2d4','#eadfc4'];
// A curved sail: rings that turn, lean and flare up to a slanted edge.
function sail(k,x,z,rx,rz,y,h,{lean=[0,0],turn=0,twist=.5,flare=[1,.9,1.08],slant=.24,from=0,n=18,m=5}={}){
 const ring=t=>{
  const f=t<.5?mix(flare[0],flare[1],t*2):mix(flare[1],flare[2],t*2-1),c=cos(turn),s=sin(turn);
  return Array.from({length:n},(_,i)=>{
   const a=i*2*PI/n+twist*t,w=f*(1+.1*cos(2*a+turn)+.04*cos(3*a-1)),u=cos(a)*rx*w,v=sin(a)*rz*w;
   return [x+u*c-v*s+lean[0]*t*t,z+u*s+v*c+lean[1]*t*t]
  })
 };
 const level=t=>Array.from({length:n},(_,i)=>y+h*t*(1+slant*cos(i*2*PI/n-from)*t));
 let a=ring(0),ya=level(0);
 for(let j=1;j<=m;j++){const b=ring(j/m),yb=level(j/m);join(k,a,ya,b,yb,Array.from({length:n},(_,i)=>titanium[[0,0,2,2,0,1,1,3,3,1,1,0,2,2,4,4,0,0][i]]));a=b;ya=yb}
 const cx=x+lean[0],cz=z+lean[1],low=y+h*.86;
 for(let i=0;i<n;i++){const j=(i+1)%n;k.face(i%2?'#d5d0c2':'#e2dccb',[a[i][0],ya[i],a[i][1]],[a[j][0],ya[j],a[j][1]],[cx,low,cz])}
}
function guggenheim(plan,O,all){
 const k=sculpture('Museo Guggenheim',-21140-O.x,-46500-O.z,0,128),L=p=>local(k,O,p),at=(x,z)=>L([[x,z]])[0];
 const body=k.ring(plan.filter(([x,z])=>{const a=x+O.x,b=z+O.z;return a<-21130&&!(a>-21140&&b<-46540)}));
 k.prism(body,0,8.5,stone,'#dccba3');k.cornice(body,7.9,.7,.35,pale);
 k.windows(body,1,5.6,{step:9,w:1.3,trim:null,least:11});
 // Limestone galleries and the blue office wing around the entrance square.
 const slab=(pts,h,col,top)=>{const r=L(pts);k.prism(r,8,h-8,col,top);k.cornice(r,h-.5,.6,.25,pale);return r};
 slab([[-21206,-46474],[-21190,-46508],[-21166,-46500],[-21160,-46466],[-21190,-46461]],19,stone,'#e6d5ab');
 slab([[-21158,-46494],[-21136,-46493],[-21140,-46478],[-21146,-46461],[-21160,-46463]],15,'#e7cf9f','#efdfb9');
 const office=slab([[-21242,-46526],[-21224,-46534],[-21210,-46512],[-21220,-46504],[-21234,-46493]],17,'#7f9fc4','#a5bcd4');
 k.windows(office,10,4.6,{step:5,w:1.2,trim:pale});
 // Atrium: a glass tower between the sails, and the tall canopy over the pond.
 const glass=all[1]?k.ring(all[1]):L([[-21167,-46575],[-21146,-46561],[-21158,-46545],[-21174,-46559]]);
 k.prism(glass,0,29,'#8fc0cd','#d8ebec');k.windows(glass,2,24,{step:4,w:1.35,trim:white,least:3});for(const y of [9,18,27])k.cornice(glass,y,.35,.15,white);
 const sails=[[-21169,-46527,17,14,8,33,{lean:[-4,5],turn:.5,from:4.2,twist:.7}],[-21187,-46543,15,11,6,25,{lean:[-8,-3],turn:-.5,from:3.3}],[-21149,-46532,16,11,6,26,{lean:[6,-5],turn:.35,from:5.6}],
  [-21205,-46521,12,16,8,17,{lean:[-4,2],turn:.3,from:2.4}],[-21220,-46548,8.5,12,4,16,{lean:[2,-5],turn:-.2,from:4.5}],[-21177,-46507,12,9,15,16,{lean:[3,5],turn:.8,from:1}],[-21234,-46511,7,12,5,10,{lean:[-2,0],turn:.2,from:3}],
  [-21184,-46427,11,8,4,11,{lean:[0,3],turn:.3,from:1.6,flare:[1,.94,1.02]}],[-21152,-46553,7,6,8,26,{lean:[2,-3],turn:0,from:4.6,twist:1}]];
 for(const [x,z,rx,rz,y,h,o] of sails){const [a,b]=at(x,z);sail(k,a,b,rx,rz,y,h,o)}
 // The long gallery stops at the carriageway of La Salve and closes beyond it.
 const north=L([[-21140,-46547],[-21120,-46546],[-21100,-46540],[-21082,-46533],[-21070,-46532],[-21061,-46534],[-21056,-46534]]),south=L([[-21137,-46514],[-21121,-46511],[-21104,-46509],[-21089,-46506],[-21078,-46505],[-21070,-46506],[-21064,-46512]]);
 const ribs=north.map((p,i)=>{const q=south[i],t=i/(north.length-1),h=17-7*t*t+2*sin(t*PI);return Array.from({length:9},(_,j)=>{const a=j/8*PI,f=(1-cos(a)*(1+.1*sin(a)))/2;return [mix(p[0],q[0],f),sin(a)**.62*h,mix(p[1],q[1],f)]})});
 for(let i=1;i<ribs.length;i++)for(let j=0;j<8;j++)k.face(titanium[[3,1,0,2,2,0,1,3][j]],ribs[i-1][j],ribs[i][j],ribs[i][j+1],ribs[i-1][j+1]);
 k.face('#c9d2d4',...ribs.at(-1));
 for(const i of [1,2,3]){const a=ribs[i][4],b=ribs[i+1]?.[4]||a;k.box((a[0]+b[0])/2,(a[2]+b[2])/2,5,5,a[1]-1,2.2,white,'#8fc0cd')}
 const tip=L([[-21062,-46551],[-21055,-46545],[-21055,-46538],[-21062,-46536],[-21067,-46543]]);k.prism(tip,0,13,titanium[0],titanium[3]);
 const east=L([[-21031,-46515],[-21026,-46511],[-21022,-46505],[-21021,-46500],[-21023,-46493],[-21031,-46496],[-21034,-46506]]);
 k.prism(east,0,24,stone,'#dccba3');join(k,east,24,inset(east,1.4),east.map((_,i)=>27+6*sin(i*1.1)),titanium);k.windows(east,4,16,{step:8,w:.8,trim:null,least:4});
 return k.model
}

// --- Stadiums: rounded plan around the mapped pitch ---
// Points of a superellipse, all the same distance apart.
function even(a,b,e,n,shift=0){
 const f=q=>sign(q)*abs(q)**e,M=720,pts=Array.from({length:M+1},(_,i)=>{const t=i*2*PI/M;return [a*f(cos(t)),b*f(sin(t))]}),d=[0];
 for(let i=1;i<=M;i++)d.push(d[i-1]+hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
 let j=1;return Array.from({length:n},(_,i)=>{const t=((i+shift)/n%1+1)%1*d[M];if(t<d[j-1])j=1;while(j<M&&d[j]<t)j++;const u=(t-d[j-1])/(d[j]-d[j-1]||1);return [mix(pts[j-1][0],pts[j][0],u),mix(pts[j-1][1],pts[j][1],u)]})
}
function stadium(id,x,z,turn,O,{u,v,bow,skin,seats,letters,roof,h,tiers}){
 const k=sculpture(id,x-O.x,z-O.z,turn,u+24),N=56;
 const ring=(a,b,e=bow)=>even(a,b,e,N);
 k.prism(ring(62,43,.3),0,.8,'#5b8a58','#3f7f4d');
 for(let j=0;j<14;j++)k.box(-48.75+j*7.5,0,7.5,68,.8,.12,j%2?'#6fb870':'#5ea863');
 const line=(a,b,w,d)=>k.box(a,b,w,d,.9,.12,white);
 for(const s of [-1,1]){
  line(0,34*s,105,.5);line(52.5*s,0,.5,68);line(36*s,0,.5,40.3);line(47*s,0,.5,18.3);
  for(const t of [-1,1]){line(44.2*s,20.1*t,16.5,.5);line(49.7*s,9.1*t,5.5,.5)}
  k.box(52.9*s,0,1.6,7.3,.9,2.4,white,'#dfe7ea')
 }
 line(0,0,.5,68);const c=wheel(0,0,9.1,16,0),d=wheel(0,0,8.6,16,0);join(k,c,1.02,d,1.02,white);
 // Seating bowl, tier by tier, with the club's second colour in the gangways.
 let a=ring(59,40.5,.34),y=1.4;join(k,a,.8,a,y,iron);
 tiers.forEach(([du,dv,rise],i)=>{
  const b=ring(du,dv,mix(.4,bow,(i+1)/tiers.length));join(k,a,y,b,y+rise,Array.from({length:7},(_,j)=>j===3?letters:seats[i%seats.length]));
  y+=rise;if(i<tiers.length-1){const lip=b;join(k,lip,y,lip,y+2.4,i%2?'#dfe5e6':iron);y+=2.4}
  a=b
 });
 // Glazed ground floor below the textile skin.
 const foot=ring(u-7,v-7),neck=ring(u-3,v-3),top=ring(u,v);
 k.prism(foot,0,7.5,'#35566b',null);k.windows(foot,1,5,{step:5,w:1.8,trim:null,least:4});join(k,foot,7.5,neck,7.5,'#d5dcde');
 skin(k,{ring,u,v,h,N,neck});
 // Roof with radial trusses towards the pitch.
 const rim=ring(u-1,v-1),crest=ring(u-15,v-15),mouth=ring(60,42,.36);
 join(k,top,h,rim,h+1.6,roof[1]);join(k,rim,h+1.6,crest,h+4.2,roof);join(k,crest,h+4.2,mouth,h+1,roof);join(k,mouth,h+1,mouth,h-.8,roof[2]);join(k,mouth,h-.8,ring(u-3,v-3),h-1.6,'#c5d0d4');
 for(let i=0;i<N;i+=2){const p=crest[i],q=mouth[i],r=rim[i],l=hypot(q[0]-p[0],q[1]-p[1])||1,nx=-(q[1]-p[1])/l*.35,nz=(q[0]-p[0])/l*.35;
  for(const [m,ym,n,yn] of [[r,h+1.8,p,h+4.9],[p,h+4.9,q,h+1.4]])k.face(roof[2],[m[0]+nx,ym,m[1]+nz],[m[0]-nx,ym,m[1]-nz],[n[0]-nx,yn,n[1]-nz],[n[0]+nx,yn,n[1]+nz])}
 return k.model
}
// White twisted blades over a red concourse.
function blades(k,{ring,u,v,h,N,neck}){
 join(k,neck,7.5,ring(u-3,v-3),h,'#b8333c');
 const M=N*2,edge=(d,shift)=>even(u-3+d,v-3+d,.56,M,shift),W=.46;
 const rows=[[8.2,edge(2.6,-W),edge(.4,W*.2)],[(h+8)/2,edge(1.5,-W*.72),edge(1.5,W*.72)],[h+.6,edge(.4,-W*.2),edge(2.6,W)]];
 for(let i=0;i<M;i++)for(let j=0;j<2;j++){
  const [y,a,b]=rows[j],[z,c,d]=rows[j+1];
  k.face((i+j)%2?'#fbfdfd':'#e6eef2',[a[i][0],y,a[i][1]],[b[i][0],y,b[i][1]],[d[i][0],z,d[i][1]],[c[i][0],z,c[i][1]])
 }
}
// Sky-blue textile skin in leaning facets.
function facets(k,{ring,u,v,h,neck}){
 const blue=['#4fa7dd','#79c0ea','#3d95cf','#9ad3f0','#5fb3e4'],levels=[[neck,7.5],[ring(u+2.5,v+2.5),(h+7)*.42],[ring(u+.5,v+.5),(h+7)*.72],[ring(u,v),h]];
 for(let j=1;j<levels.length;j++){
  const [a,y]=levels[j-1],[b,z]=levels[j];
  for(let i=0;i<a.length;i++){const q=(i+1)%a.length,P=[a[i][0],y,a[i][1]],Q=[a[q][0],y,a[q][1]],R=[b[q][0],z,b[q][1]],S=[b[i][0],z,b[i][1]];
   if((i+j)%2){k.face(blue[(i+j)%5],P,Q,R);k.face(blue[(i*2+j)%5],P,R,S)}else{k.face(blue[(i+j)%5],P,Q,S);k.face(blue[(i*2+j)%5],Q,R,S)}}
 }
}

// --- Towers and halls ---
function iberdrola(plan,O,all){
 const f=frame(plan),k=sculpture('Torre Iberdrola',f.x,f.z,0,60),r=k.ring(plan),H=158,n=r.length;
 const at=t=>r.map(([a,b])=>[a*(1-.13*t),b*(1-.13*t)]),glass=['#6ea3b8','#7fb3c6','#5d93ab','#8fc1d0'];
 for(const p of all.slice(1))if(p){const q=k.ring(p);k.prism(q,0,13,'#8fc3cf','#dcebec');k.windows(q,1,10.5,{step:4,w:1.5,trim:null,least:3});k.cornice(q,12.4,.7,.5,white)}
 const m=13;
 for(let j=0;j<m;j++)join(k,at(j/m),j*H/m,at((j+1)/m),(j+1)*H/m,glass.map((_,i)=>glass[(i+j)%4]));
 for(let y=4;y<H;y+=4){const q=at(y/H);k.cornice(q,y,.42,.16,'#dbe9ee')}
 // Vertical fins at the three rounded corners, and the lit crown.
 for(const i of [3,7,11]){const a=at(0)[i%n],b=at(1)[i%n];k.face(white,[a[0]*1.01-.5,0,a[1]*1.01],[a[0]*1.01+.5,0,a[1]*1.01],[b[0]*1.01+.5,H+5,b[1]*1.01],[b[0]*1.01-.5,H+5,b[1]*1.01])}
 const top=at(1);join(k,top,H,top,H+5.5,'#cfe2e8');k.windows(top,H+.8,3.6,{step:3,w:1.1,trim:null,least:3});k.lid(inset(top,.6),H+3.4,'#eef4f2');k.cornice(top,H+5.1,.6,.4,white);
 k.box(0,0,14,9,H+3.4,3,'#a9bcc4','#dfe8ea');
 return k.model
}
function kursaal(plan,O,all){
 const f=frame(plan),k=sculpture('Kursaal',56920-O.x,-52715-O.z,0,112);
 if(all[2]){const r=k.ring(all[2]);k.prism(r,0,5.6,'#d9d2c0','#e9e4d5');k.windows(r,1,3.4,{step:5,w:1.7,trim:null,least:6});k.cornice(r,5.2,.6,.4,white)}
 // Translucent cubes that lean towards the sea.
 for(const [p,h,lean] of [[plan,27,[-1.7,-2.3]],[all[1],22,[1.5,-2.2]]]){
  if(!p)continue;
  const r=k.ring(p),at=t=>r.map(([a,b])=>[a+lean[0]*t,b+lean[1]*t]),m=13,base=3;
  for(let j=0;j<m;j++)join(k,at(j/m),base+j*(h-base)/m,at((j+1)/m),base+(j+1)*(h-base)/m,j%2?['#f6fffc','#eefcfa','#ffffff','#e9faf8']:['#dcf4f1','#d3efee','#e6f8f5','#cdebeb']);
  const top=at(1),in2=inset(top,2.2);join(k,top,h,in2,h,white);join(k,in2,h,in2,h-1,'#b3d8da');k.lid(in2,h-1,'#dfeeea');
  k.windows(at(.08),5,3.2,{step:7,w:2.2,trim:null,least:12});k.windows(at(.75),h*.72,2.6,{step:11,w:3.4,trim:null,least:12})
 }
 return k.model
}
// Long vaulted train shed with glazed ends.
function abando(plan,O,all){
 const f=frame(plan),k=sculpture('Estación de Abando',f.x,f.z,f.a,f.L/2+10),r=k.ring(plan),L=f.L-16,W=f.W-4,n=10;
 k.prism(r,0,9,'#e5c99a','#cbd3d3');k.windows(r,2,4.6,{step:6.4,w:1.4,kind:'arch',trim:pale,least:9});k.cornice(r,8.5,.8,.6,pale);
 const arc=i=>{const a=i/n*PI;return [-cos(a)*W/2,9+sin(a)*13.5]};
 for(let i=0;i<n;i++){const [a,y]=arc(i),[b,z]=arc(i+1),sky=i===4||i===5||i===2||i===7;
  for(let j=0;j<8;j++){const x=-L/2+j*L/8,u=x+L/8;k.face(sky?(j%2?'#9fd0d8':'#8cc2cd'):(j%2?'#6f8d99':'#7b99a4'),[x,y,a],[u,y,a],[u,z,b],[x,z,b])}}
 for(let j=0;j<=8;j++){const x=-L/2+j*L/8;for(let i=0;i<n;i++){const [a,y]=arc(i),[b,z]=arc(i+1);k.face('#dfe8e6',[x-.5,y+.35,a],[x+.5,y+.35,a],[x+.5,z+.35,b],[x-.5,z+.35,b])}}
 for(const s of [-1,1]){const pts=Array.from({length:n+1},(_,i)=>arc(i));k.face('#8cc2cd',...pts.map(([a,y])=>[s*L/2,y,a]));for(const q of [-.3,-.1,.1,.3])k.box(s*(L/2+.2),q*W,.5,.7,9,9.5,pale);k.face(PANE,...pts.map(([a,y])=>[s*(L/2+.3),9+(y-9)*.62,a*.62]))}
 if(all[1]){const b=k.ring(all[1]);k.prism(b,0,17,'#efd6a6','#d27a4f');k.windows(b,2,3.4,{step:5,w:1.3,kind:'arch',trim:pale});for(const y of [7,11.5])k.windows(b,y,2.8,{step:4.4,w:.9,trim:pale});k.cornice(b,16.4,.9,.8,pale);k.mansard(b,17,3,3.2,slate,'#73909e')}
 return k.model
}
const market=p=>palace('Mercado de la Ribera',p,{h:13,col:'#f8e7bd',floors:3,step:4.6,w:1.25,trim:'#d99b52',pitch:0,roof:'#dfe5dc',extra(k,r,f,h){
 // Raised nave with stained glass, and two stepped prows.
 const nave=rect(0,0,f.L-34,f.W*.46);k.prism(nave,h,5.5,'#f3d9a0','#b7cfd0');k.windows(nave,h+1,3.2,{step:4,w:1.35,trim:white});k.cornice(nave,h+5,.7,.6,'#d99b52');
 for(let i=-3;i<=3;i++)k.box(i*(f.L-40)/7,0,2.4,f.W*.4,h+5.5,1.1,'#9fd0d6',white);
 for(const s of [-1,1]){const x=s*(f.L/2-12);k.box(x,0,10,f.W*.5,h,4.2,'#f8e7bd',pale);k.box(x,0,6.5,f.W*.3,h+4.2,2.8,'#f3d9a0','#d99b52');k.flag(x,0,h+7)}
 for(const y of [4.1,8.3])k.cornice(r,y,.5,.35,'#d99b52')
}});
const miramar=p=>palace('Palacio de Miramar',p,{h:11,col:'#d98563',floors:3,step:4.6,w:.95,trim:white,pitch:0,roof:'#b9654a',extra(k,r,f,h){
 // English country house: brick, timbered gables, chimneys and a corner tower.
 k.cornice(r,3.6,.5,.25,pale);k.cornice(r,10.6,.6,.7,white);
 const along=f.L*.9,mid=rect(0,0,along,f.W*.34);k.skirt(mid,mid.map(([a])=>[a*.9,0]),h,6.5,'#a4563f');
 for(const u of [-.36,-.12,.12,.36]){const x=u*f.L,w=7.5,d=f.W*.3;
  for(const s of [-1,1]){k.face('#fff3d6',[x-w/2,h,s*d],[x+w/2,h,s*d],[x,h+5.6,s*d]);k.face('#7a4632',[x-.25,h,s*(d+.1)],[x+.25,h,s*(d+.1)],[x+.25,h+4.8,s*(d+.1)],[x-.25,h+4.8,s*(d+.1)]);
   for(const q of [-1,1])k.face('#b9654a',[x+q*w/2,h-.1,s*(d+.6)],[x,h+5.8,s*(d+.6)],[x,h+5.8,0],[x+q*w/2,h-.1,0])}
  k.box(x+6,0,1.7,2.6,h+3,6.5,'#c9735a',pale)}
 const x=f.L/2-11;k.prism(wheel(x,0,4.6),0,18,'#d98563');k.windows(wheel(x,0,4.6),13,3,{step:99,w:.8,trim:white,least:1});k.cornice(wheel(x,0,4.6),17.5,.7,.6,white);k.taper(wheel(x,0,5.2),x,0,.04,18.2,8,'#5b7280');k.flag(x,0,26)
}});

// --- Bridges and waterfront ---
function rail(k,pts,{col=white,h=1.15,y=.2,post=6,top='#eef3f2'}={}){
 for(let i=1;i<pts.length;i++){
  const [a,b]=pts[i-1],[c,d]=pts[i],L=hypot(c-a,d-b),n=max(1,Math.round(L/post)),nx=-(d-b)/L,nz=(c-a)/L;
  for(let j=0;j<=n;j++){const x=mix(a,c,j/n),z=mix(b,d,j/n);k.box(x,z,.5,.5,y,h+.25,col)}
  for(const [lo,hi,t,tint] of [[h-.14,h+.06,.17,top],[.18,h-.3,.06,col]])for(const s of [-1,1])k.face(tint,[a+nx*t*s,y+lo,b+nz*t*s],[c+nx*t*s,y+lo,d+nz*t*s],[c+nx*t*s,y+hi,d+nz*t*s],[a+nx*t*s,y+hi,b+nz*t*s]);
  k.face(top,[a+nx*.2,y+h+.07,b+nz*.2],[c+nx*.2,y+h+.07,d+nz*.2],[c-nx*.2,y+h+.07,d-nz*.2],[a-nx*.2,y+h+.07,b-nz*.2])
 }
}
function across(id,A,B,O,radius){
 const a=[A[0]-O.x,A[1]-O.z],b=[B[0]-O.x,B[1]-O.z],L=hypot(b[0]-a[0],b[1]-a[1]);
 return {k:sculpture(id,(a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]),radius),L}
}
function mariaCristina(O){
 const {k,L}=across('Puente de María Cristina',[56886,-51927.4],[56987,-51919.4],O,62),w=10.4;
 for(const s of [-1,1]){
  rail(k,[[-L/2+4,s*w],[L/2-4,s*w]],{h:1.3,post:4.2,col:'#f6e4bd',top:pale});
  for(const u of [-.3,-.1,.1,.3]){k.box(u*L,s*w,1.3,1.3,.2,2.1,'#f6e4bd');k.prism(wheel(u*L,s*w,.16,6),2.3,2.4,iron);k.prism(wheel(u*L,s*w,.5,6),4.7,1,PANE)}
  for(const e of [-1,1]){
   const x=e*(L/2-1),z=s*(w+.6);
   k.box(x,z,4.6,4.6,0,2.2,stone);k.box(x,z,3.7,3.7,2.2,3.4,'#f6e4bd',pale);k.cornice(rect(x,z,3.7,3.7),5.1,.6,.35,pale);
   for(const [c,y] of [['#3f8f6b',2.9],['#cf4b45',3.9]])k.cornice(rect(x,z,3.7,3.7),y,.35,.08,c);
   k.taper(rect(x,z,2.7,2.7),x,z,.68,5.7,8.2,'#fff0cf');k.cornice(rect(x,z,1.84,1.84),13.5,.6,.4,pale);
   // Gilded group on top: a horse and its rider, much simplified.
   k.box(x,z,1.9,.8,14.1,1.1,gold);k.taper(wheel(x,z,.55,6),x,z,.6,15.2,2,gold);k.box(x+.9*e,z,.5,.5,14.9,1.5,gold)
  }
 }
 return k.model
}
function zurriola(O){
 const {k,L}=across('Puente de la Zurriola',[56762,-52583],[56858,-52632],O,64),w=12.4;
 for(const s of [-1,1]){
  rail(k,[[-L/2,s*w],[L/2,s*w]],{h:1.2,post:5,col:'#e9dfc8',top:pale});
  for(const u of [-.42,0,.42]){
   const x=u*L,z=s*(w+.2);
   k.box(x,z,3.2,3.2,0,2,'#e4d6b6');k.taper(wheel(x,z,1.35),x,z,.55,2,6,'#f2e8cf');
   for(const y of [3.2,5,6.8])k.cornice(wheel(x,z,1.25-.1*y/2),y,.3,.16,'#5fa37c');
   let y=7.9;for(const [a,b,h] of [[.7,1.6,1],[1.6,1.9,1],[1.9,1.6,1],[1.6,.6,1]]){k.taper(wheel(x,z,a,8),x,z,b/a,y,h,y<10?'#fff4cf':'#f6e6b4');y+=h}
   for(let i=0;i<4;i++){const a=i*PI/2+PI/4;k.box(x+cos(a)*1.5,z+sin(a)*1.5,.9,.9,8.7,1.5,PANE)}
   k.taper(wheel(x,z,.5,6),x,z,.05,y,1.8,'#5fa37c')
  }
 }
 return k.model
}
// The white railing of the bay, on the sea side of the promenade.
function concha(O){
 const k=sculpture('Barandilla de La Concha',56370-O.x,-52175-O.z,0,175),path=[[56301,-52325],[56345,-52290],[56390,-52255],[56399,-52230],[56405,-52175],[56410,-52115],[56405,-52070],[56392,-52025]];
 const sea=path.map(([x,z],i)=>{const a=path[max(0,i-1)],b=path[min(path.length-1,i+1)],l=hypot(b[0]-a[0],b[1]-a[1]);return [x-(b[1]-a[1])/l*4,z+(b[0]-a[0])/l*4]});
 const pts=local(k,O,sea);rail(k,pts,{h:1.35,post:3.4,col:'#ffffff',top:'#ffffff'});
 for(let i=1;i<pts.length;i++){const [a,b]=[(pts[i][0]+pts[i-1][0])/2,(pts[i][1]+pts[i-1][1])/2];
  k.box(a,b,1,1,.2,1.9,'#ffffff');k.prism(wheel(a,b,.14,6),2,3.6,'#ffffff');for(const s of [-1,1]){k.box(a+s*.55,b,1.1,.14,5,.16,'#ffffff');k.prism(wheel(a+s*1.05,b,.4,6),5.1,.85,PANE)}}
 return k.model
}
// --- Battle of Vitoria monument ---
function battle(){
 const k=sculpture('white',137,381,.27,20),bronze='#4f6f62',dark='#3c574e';
 k.prism(wheel(0,0,9.4,16,0),.2,.5,'#e9d5a6');k.prism(wheel(0,0,8,16,0),.7,.5,'#f2e0b6');k.prism(wheel(0,0,6.6,16,0),1.2,.5,pale);
 k.prism(wheel(0,0,4.4,12,0),1.7,2.6,stone);k.cornice(wheel(0,0,4.4,12,0),3.9,.5,.3,pale);k.taper(wheel(0,0,3.5,8),0,0,.82,4.3,3.2,stone);
 k.taper(rect(0,0,3.3,3.3),0,0,.72,7.5,6.5,pale);k.cornice(rect(0,0,2.4,2.4),13.4,.6,.45,white);
 // Figures around the base and the winged one on top.
 for(let i=0;i<10;i++){const a=i*PI/5+.2,x=cos(a)*4.1,z=sin(a)*4.1,h=2+.5*(i%3);k.taper(wheel(x,z,.62,6),x,z,.55,4.3,h,i%2?bronze:dark);k.box(x,z,.62,.62,4.3+h,.62,bronze);if(i%3===0)k.box(x+.5,z,.16,.16,5,4.2,dark)}
 k.taper(wheel(0,0,1,8),0,0,.45,14,2.9,bronze);k.box(0,0,.7,.7,16.9,.75,bronze);
 for(const s of [-1,1]){k.face(bronze,[s*.3,16.4,0],[s*2.5,18.6,-.4],[s*2.1,16.3,-.3],[s*.5,15.2,0]);k.face(dark,[s*.3,16.4,-.12],[s*2.5,18.6,-.52],[s*2.1,16.3,-.42],[s*.5,15.2,-.12])}
 return k.model
}
const disc=(x,z,r)=>Array.from({length:20},(_,i)=>[x+cos(i*PI/10)*r,z+sin(i*PI/10)*r]);
export const battleMonument={id:'white',at:[137,381],none:true,clear:disc(137,381,9.8),make:battle};
export const bizkaia=[
 {id:'Museo Guggenheim',at:[-21170,-46520],also:[[-21160,-46563]],make:guggenheim},
 {id:'Torre Iberdrola',at:[-21551,-46440],also:[[-21524,-46410]],make:iberdrola},
 {id:'San Mamés',at:[-22427,-46014],none:true,clear:disc(-22427,-46014,106),make:(_,O)=>stadium('San Mamés',-22427,-46014,.594,O,{u:101,v:84,bow:.56,h:34,skin:blades,seats:['#d8333f','#c92c38','#e0444e'],letters:white,roof:['#f7fafa','#e9f0f2','#ccd8dd'],tiers:[[72,53,9],[82,64,9],[95,78,8]]})},
 {id:'Estación de Abando',at:[-20720,-45560],also:[[-20625,-45630]],make:abando},
 {id:'Mercado de la Ribera',at:[-20360,-45045],make:market}
];
export const gipuzkoa=[
 {id:'Kursaal',at:[56882,-52712],also:[[56957,-52725],[57000,-52735]],make:kursaal},
 {id:'Anoeta',at:[57336,-50150],none:true,clear:disc(57336,-50150,104),make:(_,O)=>stadium('Anoeta',57336,-50150,.938,O,{u:99,v:83,bow:.72,h:27,skin:facets,seats:['#2f6fb7','#3a7dc6'],letters:white,roof:['#f3f8fa','#dcebf3','#8fc4e4'],tiers:[[75,57,9],[93,77,11]]})},
 {id:'Palacio de Miramar',at:[55300,-51630],make:miramar},
 {id:'Puente de María Cristina',at:[56937,-51923],none:true,make:(_,O)=>mariaCristina(O)},
 {id:'Puente de la Zurriola',at:[56810,-52608],none:true,make:(_,O)=>zurriola(O)},
 {id:'Barandilla de La Concha',at:[56370,-52175],none:true,make:(_,O)=>concha(O)}
];
