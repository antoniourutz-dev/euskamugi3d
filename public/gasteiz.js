import {PANE,sculpture,inset,rect,wheel,pairs,palace} from './monuments.js';
// Large buildings of Vitoria-Gasteiz. The hospital wings, floors and towers come
// from the osoki3d plans, fitted to the OSM footprints. The rest follow their own
// footprint and public photographs. Heights without a plan are approximate.
const {PI,cos,sin,hypot,round,max,min}=Math;
const white='#fbfcfa',cloud='#e6ebee',grey='#a9b5bd',ink='#22456a',concrete='#cfd1cb';

// Roof letters name the hospital pavilions. They read from the south of the map.
const strokes={
 A:[[-.42,.5,0,-.5],[0,-.5,.42,.5],[-.25,.16,.25,.16]],
 B:[[-.34,-.5,-.34,.5],[-.34,-.5,.18,-.5],[.18,-.5,.33,-.27],[.33,-.27,.18,-.03],[-.34,-.03,.18,-.03],[.18,-.03,.37,.23],[.37,.23,.2,.5],[-.34,.5,.2,.5]],
 C:[[.36,-.32,.14,-.5],[.14,-.5,-.18,-.46],[-.18,-.46,-.38,-.16],[-.38,-.16,-.38,.16],[-.38,.16,-.18,.46],[-.18,.46,.14,.5],[.14,.5,.36,.32]],
 D:[[-.34,-.5,-.34,.5],[-.34,-.5,.1,-.5],[.1,-.5,.38,-.2],[.38,-.2,.38,.2],[.38,.2,.1,.5],[-.34,.5,.1,.5]],
 E:[[-.32,-.5,-.32,.5],[-.32,-.5,.34,-.5],[-.32,0,.24,0],[-.32,.5,.34,.5]]
};
function letter(k,ch,x,z,y,size,turn=0,col=ink){
 const c=cos(-turn),s=sin(-turn),t=size*.085;
 for(const [a,b,u,v] of strokes[ch]){
  const l=hypot(u-a,v-b),dx=(u-a)/l*t,dz=(v-b)/l*t;
  const q=[[a*size-dx-dz,b*size-dz+dx],[u*size+dx-dz,v*size+dz+dx],[u*size+dx+dz,v*size+dz-dx],[a*size-dx+dz,b*size-dz-dx]];
  k.face(col,...q.map(([p,r])=>[x+p*c-r*s,y,z+r*c+p*s]))
 }
}
// Storeys of ribbon windows between light panels.
function storeys(k,ring,base,n,fh,{col=white,roof=cloud,step=3.5,w=1.42,sill=.3,tall=.46,trim=null,parapet=white}={}){
 k.prism(ring,base,n*fh,col,null);
 for(let i=0;i<n;i++)k.windows(ring,base+(i+sill)*fh,fh*tall,{step,w,trim,least:2.6});
 k.lid(ring,base+n*fh+.02,roof);
 const t=base+n*fh;k.skirt(ring,ring,t,.9,parapet);k.skirt(ring,inset(ring,.5),t+.9,0,parapet);k.skirt(inset(ring,.5),inset(ring,.5),t,.9,parapet);
 return t
}
const plant=(k,x,z,y,w=4,d=3,h=1.7)=>{k.box(x,z,w,d,y,h,grey,'#c3ccd2');k.box(x,z,w*.7,d*.7,y+h,.25,'#8d9aa3')};

// --- Txagorritxu: four wings around an octagonal core, and block E ---
const K=.1414*1.1886,cut=13,U=p=>p.map(([u,v])=>[u*K,-v*K]);
const wings={
 A:[[104,-50],[325-cut,-50],[325-cut,-50+cut],[325,-50+cut],[325,50-cut],[325-cut,50-cut],[325-cut,50],[104,50]],
 B:[[-50,-104],[-50,-327+cut],[-50+cut,-327+cut],[-50+cut,-327],[50-cut,-327],[50-cut,-327+cut],[50,-327+cut],[50,-104]],
 C:[[50,104],[50,331-cut],[50-cut,331-cut],[50-cut,331],[-50+cut,331],[-50+cut,331-cut],[-50,331-cut],[-50,104]],
 D:[[-104,56],[-323,56],[-323,-91],[-119,-91],[-119,-50],[-104,-50]],D7:[[-104,56],[-297,56],[-297,-50],[-104,-50]],
 H:[[104,-50],[104,50],[50,104],[-50,104],[-104,50],[-104,-50],[-50,-104],[50,-104]],
 E:[[-678,-370],[-139,-370],[-139,-119],[-678,-119]],
 P:[[104,50],[318,50],[324,168],[294,203],[349,247],[283,316],[229,268],[193,304],[50,314],[50,104]],
 L:[[50,-104],[104,-50],[190,-50],[192,-112],[102,-203],[50,-198]]
};
function txagorritxu(plans){
 const turn=-.764,k=sculpture('hua',-1187.87,-583.45,turn,84),fh=3.57,roof='#dfe6ec';
 // Low bodies around the towers, on their own footprints.
 const [cross,ground,west]=plans;
 if(west){const r=k.ring(west);k.prism(r,0,7,'#f1f3f1','#cdd6dc');for(const y of [1.2,4.5])k.windows(r,y,1.6,{step:3.6,w:1.3,trim:null})}
 if(ground){const r=k.ring(ground);k.prism(r,0,3.4,'#dfe3e4','#d5dbdf');k.windows(r,.9,1.6,{step:4,w:1.5,trim:null})}
 for(const q of ['P','L']){const r=U(wings[q]);k.prism(r,0,4.6,'#e9edee','#d3dbe0');k.windows(r,.5,3,{step:2.6,w:1.18,trim:null,least:2});k.cornice(r,4.3,.6,.5,white)}
 for(const q of ['A','B','C','D']){
  const r=U(wings[q]),n=q==='D'?7:8,t=storeys(k,r,0,n,fh,{roof});
  if(q==='D')storeys(k,U(wings.D7),t,1,fh,{roof});
  const top=8*fh,m=U([{A:[215,0],B:[0,-215],C:[0,215],D:[-200,3]}[q]])[0];
  letter(k,q,...m,top+.14,11,turn);
  const e=U([{A:[290,0],B:[0,-292],C:[0,296],D:[-262,3]}[q]])[0];plant(k,...e,top,3.6,3)
 }
 const core=U(wings.H),t=storeys(k,core,0,9,fh,{roof:white,step:3.1,w:1.2});
 k.prism(wheel(0,0,5.6),t,2.6,cloud,'#c9d3da');plant(k,-9,4,t,4.6,3.2);plant(k,8,-5,t,3.6,3);
 // Block E: dark ground floor, two glazed storeys and a louvred top.
 const e=U(wings.E);let y=3.4;
 k.prism(e,y,4.4,'#3a536b',null);k.windows(e,y+.6,3.2,{step:2.9,w:1.28,trim:null});y+=4.4;
 for(let i=0;i<2;i++){k.prism(e,y,4.9,'#9ccfe0',null);k.windows(e,y+.7,3.6,{step:2.2,w:.92,trim:'#e4f5f8',pane:'#6fb0c9'});k.cornice(e,y,.28,.2,white);y+=4.9}
 k.prism(e,y,4.4,'#97a3ad','#f3ecc4');for(let i=0;i<5;i++)k.cornice(e,y+.4+i*.8,.24,.16,'#c5ced4');y+=4.4;k.cornice(e,y-.1,.7,.35,white);
 letter(k,'E',...U([[-405,-245]])[0],y+.12,15,turn);
 for(const [u,v] of [[-620,-330],[-620,-165],[-215,-320],[-215,-170],[-500,-320]])plant(k,...U([[u,v]])[0],y,4.2,3);
 // Emergency and main entrances.
 const [ex,ez]=U([[-399,-412]])[0],[mx,mz]=U([[150,-160]])[0];
 k.box(ex,ez+1.5,20,8,4.6,.6,'#d23b32');k.box(ex,ez+5.4,20,.3,4.7,1.3,'#d23b32');for(const s of [-8.5,0,8.5])k.box(ex+s,ez+4.8,.4,.4,0,4.6,white);
 k.prism(wheel(mx+1.5,mz+1.5,6.4),4.6,.5,white);for(const [a,b] of wheel(mx+1.5,mz+1.5,5.2,4,0))k.box(a,b,.35,.35,0,4.6,grey);
 return k.model
}

// --- Santiago: B nine floors, A eight, C and D four with a recessed top ---
function santiago([a,b,c,d]){
 const k=sculpture('santiago',662,390,0,76),wall={col:'#f4e9d2',roof:'#dbe2e7',step:3.15,w:.82,sill:.26,tall:.54,trim:white,parapet:'#fff8e6'};
 const mid=r=>{let x=0,z=0;for(const [u,v] of r){x+=u;z+=v}return [x/r.length,z/r.length]};
 const put=(r,n,fh)=>storeys(k,r,0,n,fh,wall);
 const A=k.ring(a),B=k.ring(b),C=k.ring(c),D=k.ring(d),F=4.02;
 const ta=put(A,8,2.68),tb=put(B,9,2.68);
 for(const r of [C,D]){const t=put(r,3,F);storeys(k,inset(r,2.4),t,1,3.4,{...wall,step:3.4})}
 const roofs=k.local,at=(x,z)=>roofs([x,z]);
 letter(k,'A',...at(709,404),ta+.14,8.5);letter(k,'B',...at(606,386),tb+.14,9);letter(k,'C',...at(652,370),3*F+3.54,8);letter(k,'D',...at(722,383),3*F+3.54,8);
 for(const [x,z,y] of [[604,366,tb],[603,408,tb],[696,420,ta],[720,420,ta],[680,374,3*F+3.4],[627,366,3*F+3.4]])plant(k,...at(x,z),y,3.4,2.6);
 // Main entrance on the projecting body and the emergency canopy on the east side.
 const [x,z]=at(650,401),[ex,ez]=at(737,388);
 k.box(x,z,15,5.5,4.2,.5,white);for(const s of [-6.5,0,6.5])k.box(x+s,z+2.2,.35,.35,0,4.2,grey);
 k.box(ex,ez,6.5,13,4.3,.55,'#d23b32');for(const s of [-5.5,5.5])k.box(ex+2.6,ez+s,.35,.35,0,4.3,white);
 return k.model
}

// --- Consultas Externas: ten storeys and a curved blue glass front ---
function consultas(){
 const S=1.2061/6.5,k=sculpture('consultas',-1409.05,-469.71,0,58),fh=3.66;
 const l=(u,v)=>[(335+u*.475+v*.879-500)*S,(167+u*.879-v*.476-350)*S],main=[l(0,0),l(0,109),l(480,109),l(480,0)];
 const bow=Array.from({length:15},(_,i)=>{const a=-.835+i*1.67/14;return l(240+sin(a)*73,60+cos(a)*73)});
 k.prism(main,0,9*fh,white,null);
 for(let i=0;i<9;i++){
  k.windows(main,i*fh+1.1,1.6,{step:3.3,w:1.02,trim:'#aebbc7'});
  k.cornice(main,i*fh-.06,.16,.07,'#d9e0e6')
 }
 // Louvred technical floor above the surgeries.
 const t=9*fh;k.prism(main,t,3.4,'#dfe5ea','#eef2f4');for(let i=0;i<5;i++)k.cornice(main,t+.3+i*.66,.2,.12,white);
 const top=t+3.4,[px,pz]=l(70,54);k.cornice(main,top-.1,.6,.3,white);
 plant(k,...l(140,50),top,6,4);plant(k,...l(360,50),top,6,4);plant(k,px,pz,top,4,3);
 k.prism(bow,0,t+1.4,'#2c5a98','#e9eef2');
 for(let i=0;i<9;i++){k.windows(bow,i*fh+.35,2.85,{step:1.5,w:.62,trim:null,least:1,pane:'#4a86c4'});k.cornice(bow,i*fh-.1,.3,.22,'#1f4377')}
 k.cornice(bow,t+1.2,.6,.4,white);
 const [x,z]=l(240,143);k.prism(wheel(x,z,7.5,14,0,4.6),4,.45,white);for(const s of [-4.5,4.5]){const [u,v]=l(240+s*8,150);k.box(u,v,.3,.3,0,4,grey)}
 return k.model
}

// --- Bus station: folded turquoise roof over two arms and the concourse ---
function coach(){
 const k=sculpture('coach',-786,-1022,0,104),teal='#68d2c4',edge='#36a89d',wood='#b27143',L=k.local;
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 // Roof between two edges. Alternate heights on each side make the folds.
 function fold(A,B,ts,ha,hb){
  const n=ts.length-1,a=ts.map((t,i)=>{const [x,z]=mix(A[0],A[1],t);return [x,ha[i],z]}),b=ts.map((t,i)=>{const [x,z]=mix(B[0],B[1],t);return [x,hb[i],z]});
  const low=p=>[p[0],p[1]-.75,p[2]];
  for(let i=0;i<n;i++){
   const q=i%2?[[a[i],a[i+1],b[i]],[a[i+1],b[i+1],b[i]]]:[[a[i],b[i+1],b[i]],[a[i],a[i+1],b[i+1]]];
   for(const [j,f] of q.entries()){facets.push(f);k.face((i+j)%2?teal:'#7bdccf',...f);k.face(wood,...f.map(low))}
   for(const r of [a,b])k.face(edge,r[i],r[i+1],low(r[i+1]),low(r[i]))
  }
  for(const i of [0,n])k.face(edge,a[i],b[i],low(b[i]),low(a[i]));
  return {a,b}
 }
 const facets=[];
 // Height of the folded roof at any point, so that walls and posts meet it.
 function under(x,z){
  let y=0;
  for(const [a,b,c] of facets){
   const d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]),u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;
   if(u>-.01&&v>-.01&&u+v<1.01)y=max(y,u*a[1]+v*b[1]+(1-u-v)*c[1])
  }
  return (y||7)-.85
 }
 // Glazed wall with slender posts. The outer fronts carry timber slats.
 function glass(P,Q,slats=false){
  const n=max(1,round(hypot(Q[0]-P[0],Q[1]-P[1])/2.6)),pts=Array.from({length:n+1},(_,i)=>{const p=mix(P,Q,i/n);return [...p,under(...p)]});
  for(const [i,p] of pts.entries()){
   k.box(p[0],p[1],.26,.26,0,p[2],'#dfe7e8');
   const q=pts[i+1];if(!q)break;
   k.face(concrete,[p[0],0,p[1]],[q[0],0,q[1]],[q[0],1.1,q[1]],[p[0],1.1,p[1]]);
   k.face(PANE,[p[0],1.1,p[1]],[q[0],1.1,q[1]],[q[0],q[2],q[1]],[p[0],p[2],p[1]]);
   if(!slats)continue;
   const dx=q[1]-p[1],dz=p[0]-q[0],l=hypot(dx,dz)/.3,top=min(p[2],q[2]);
   for(let s=2.4;s<top-.3;s+=.9)for(const o of [1,-1])k.face('#c9a47c',[p[0]+dx/l*o,s,p[1]+dz/l*o],[q[0]+dx/l*o,s,q[1]+dz/l*o],[q[0]+dx/l*o,s+.3,q[1]+dz/l*o],[p[0]+dx/l*o,s+.3,p[1]+dz/l*o])
  }
 }
 const posts=(P,Q,n,h)=>{for(let i=0;i<=n;i++){const [x,z]=mix(P,Q,i/n);k.prism(wheel(x,z,.38),0,h||under(x,z),'#c8d0d3')}};
 const ts=[0,.15,.33,.5,.68,.84,1];
 const north=[L([-893,-1008.5]),L([-780,-1052.5])],yardN=[L([-883,-984.5]),L([-796,-1018.5])];
 const south=[L([-861.5,-926.5]),L([-732,-977.5])],yardS=[L([-870.5,-952.5]),L([-783,-986.5])];
 const hN=[6.2,11,6.4,12.2,6.8,13.4,9.5],hY=[8.2,5.8,10.4,6,11.6,7,12],hS=[6.4,11.4,6.2,12.4,6.8,13.8,10],hV=[8,5.8,10.8,6,11.8,7,12.4];
 const tc=[0,.17,.34,.5,.67,.84,1],W=[L([-800,-1049]),L([-781,-978])],M=[L([-774,-1064]),L([-738.5,-974])],E=[L([-757,-1085]),L([-716,-981])];
 const hw=[9.4,14,9,14.4,9.2,14,10.5],hm=[13.6,9.4,15.4,9.6,15.6,9.8,13],he=[8.4,13.6,8,14.2,8.2,13.8,8.8];
 fold(north,yardN,ts,hN,hY);fold(south,yardS,ts,hS,hV);fold(W,M,tc,hw,hm);fold(M,E,tc,hm,he);
 glass(L([-890,-1006.2]),L([-786,-1046.8]),true);glass(L([-886,-992]),L([-800,-1025.5]));
 glass(L([-861.8,-930.5]),L([-737.5,-979]),true);glass(L([-868,-945.5]),L([-786,-977.5]));
 glass(L([-890,-1006.2]),L([-886,-992]));glass(L([-861.8,-930.5]),L([-868,-945.5]));
 posts(L([-882.5,-986.3]),L([-800,-1018.3]),7);posts(L([-869.5,-950.6]),L([-787,-982.9]),7);
 // Concourse, and the open porch over the square on its east side.
 glass(L([-771,-1059]),L([-739,-978.5]));glass(L([-800,-1024]),L([-784.5,-979]));glass(L([-786,-1047]),L([-771,-1059]));
 posts(L([-760.5,-1078]),L([-721,-984.5]),6);
 // Open yard with its 25 bays.
 const yard=[L([-884,-986]),L([-802,-1019]),L([-787,-981]),L([-870,-949])];k.lid(yard,.8,'#8d9ea8');
 const bay=(P,Q,n,d)=>{for(let i=0;i<=n;i++){const [x,z]=mix(P,Q,i/n),l=12;k.face(white,...[[x,z],[x+.4,z],[x+.4+d[0]*l,z+d[1]*l],[x+d[0]*l,z+d[1]*l]].map(([a,b])=>[a,.95,b]))}};
 bay(L([-881,-985]),L([-806,-1014.5]),10,[.62,.78]);bay(L([-868,-951.5]),L([-793,-981.5]),10,[-.05,-1]);bay(L([-800.5,-1013]),L([-790.5,-988]),5,[-.93,.36]);
 return k.model
}

// --- Fernando Buesa Arena: metal drums between tall weathering-steel blades ---
function buesa(){
 const k=sculpture('buesa',2725,-1562,0,74),metal='#aab4bb',rust='#a5492c',n=12,step=2*PI/n;
 const P=(r,a)=>[cos(a)*r,sin(a)*r];
 k.prism(wheel(0,0,56,48,0),0,9,'#41566a','#8f9ba3');k.windows(wheel(0,0,56,48,0),.8,7,{step:3.6,w:1.5,trim:null,least:2});
 k.prism(wheel(0,0,58,48,0),9,2.6,PANE,null);
 for(let i=0;i<n;i++){
  const a=i*step+step/2,w=step*.42,h=i%2?25:26.5;
  const arc=r=>Array.from({length:6},(_,j)=>P(r,a-w+j*w*2/5)),out=arc(64.5),body=[...out,...arc(56).reverse()];
  k.prism(body,11.2,h-11.2,i%2?'#b9c2c8':metal,'#ced5d9');
  for(let y=14.5;y<h;y+=3.4)for(let j=0;j<5;j++){const [p,q]=[out[j],out[j+1]];k.face('#929ea7',[p[0]*1.002,y,p[1]*1.002],[q[0]*1.002,y,q[1]*1.002],[q[0]*1.002,y+.16,q[1]*1.002],[p[0]*1.002,y+.16,p[1]*1.002])}
  for(const j of [1,4])k.prism(wheel(out[j][0]*.985,out[j][1]*.985,.55),0,11.2,cloud);
  // Blades stand in the gaps and lean outwards, with a slanted top.
  const b=i*step,c=cos(b),s=sin(b),tall=i%3?37:42,line=[[55,0],[62,0],[72,tall],[64,tall-7]];
  const side=t=>line.map(([r,y])=>[c*r-s*t,y,s*r+c*t]),f=side(1.25),g=side(-1.25);
  k.face(rust,...f);k.face('#8b3a22',...g);for(let j=0;j<4;j++){const m=(j+1)%4;k.face('#bc5a38',f[j],f[m],g[m],g[j])}
 }
 let y=21;for(const [r,u,h] of [[57,44,2.4],[44,24,1.8],[24,8,.9]]){k.skirt(wheel(0,0,r,48,0),wheel(0,0,u,48,0),y,h,'#dfe4e6');y+=h}
 k.prism(wheel(0,0,8,24,0),y-.3,1.2,'#8c98a1','#b9c3c9');
 k.box(0,62,26,7,0,5,PANE,white);k.box(0,65.4,27,.8,4.4,1.8,'#b8334a');
 return k.model
}
// White shell roof beside the arena.
function shell(){
 const k=sculpture('cupula',2936,-1549.5,0,46),n=40;
 k.prism(wheel(0,0,37,n,0),0,6.6,'#7d8d99',null);k.windows(wheel(0,0,37,n,0),1,4.8,{step:3,w:1.1,trim:null,least:2});
 for(const [x,z] of wheel(0,0,41.3,20,0))k.prism(wheel(x,z,.45),0,7.4,white);
 const r=i=>43.5*cos(i*PI/14),h=i=>7.2+12.5*sin(i*PI/14);
 for(let i=0;i<7;i++)k.skirt(wheel(0,0,max(.1,r(i)),n,0),wheel(0,0,max(.1,r(i+1)),n,0),h(i),h(i+1)-h(i),i%2?'#f4f5f2':'#e9ecea');
 k.prism(wheel(0,0,3.2,12,0),19.2,1.1,grey);
 return k.model
}

// --- Mendizorrotza: blue bowl with rounded corners and a white truss ---
function mendizorrotza(){
 const k=sculpture('mendi',-1087,1440,.14,104),blue='#1c68b4',sky='#77aede';
 const loop=(w,d,r)=>[[1,1],[-1,1],[-1,-1],[1,-1]].flatMap(([a,b],q)=>Array.from({length:6},(_,i)=>{const t=q*PI/2+i*PI/10;return [a*(w/2-r)+cos(t)*r,b*(d/2-r)+sin(t)*r]}));
 k.lid(loop(118,82,6),.8,'#2f7d4d');
 for(let i=0;i<12;i++)k.box(-48.1+i*8.75,0,8.75,68,.8,.12,i%2?'#57a763':'#4b9758');
 const line=(x,z,w,d)=>k.box(x,z,w,d,.94,.08,white);
 for(const s of [-1,1]){line(0,34*s,105,.4);line(52.5*s,0,.4,68);line(44.2*s,0,.4,40);for(const z of [-20,20])line(48.4*s,z,8.4,.4);line(49.7*s,0,.4,18);for(const z of [-9,9])line(51*s,z,2.8,.4);
  for(const z of [-3.7,3.7])k.box(52.9*s,z,.25,.25,.9,2.6,white);k.box(52.9*s,0,.25,7.6,3.4,.25,white)}
 line(0,0,.4,68);const o=wheel(0,0,9.1,24,0),q=wheel(0,0,8.7,24,0);k.skirt(o,q,1.02,0,white);
 // Two tiers of seats with the white letters band.
 const A=loop(114,79,6),B=loop(132,97,12),C=loop(133,98,12),D=loop(150,116,20);
 k.skirt(A,A,.3,1.4,white);k.skirt(A,B,1.5,6.2,blue);k.skirt(B,B,7.7,1.5,white);k.skirt(C,D,9.2,8.6,'#2b7ac7');
 for(const t of [.33,.66]){const r=A.map((p,i)=>[p[0]+(B[i][0]-p[0])*t,p[1]+(B[i][1]-p[1])*t]),u=r.map(([a,b])=>[a*1.006,b*1.006]);k.skirt(r,u,1.62+6.2*t,.1,'#5c9bd8')}
 const wall=loop(153,119,21);k.prism(wall,0,17.5,'#e7ecef',null);for(const y of [1.2,7.4,12.4])k.windows(wall,y,y>1.5?2.2:4,{step:5.2,w:1.7,trim:null,least:3});k.cornice(wall,6,.5,.25,blue);k.cornice(wall,16.9,.7,.4,blue);
 const edge=loop(157,123,22),lip=loop(121,87,10);
 k.skirt(edge,lip,19,1.8,sky);k.skirt(edge,lip,18.3,1.6,'#e8eef2');k.skirt(edge,edge,18.2,1,blue);k.skirt(lip,lip,19.8,1.1,white);
 // Truss above the roof and its masts.
 const rib=(x,z,u,v)=>{const l=hypot(u-x,v-z),dx=(v-z)/l*.22,dz=-(u-x)/l*.22;k.face(white,[x+dx,19.3,z+dz],[x-dx,19.3,z-dz],[u-dx,21.2,v-dz],[u+dx,21.2,v+dz]);k.face(white,[x,19.2,z],[x,23.6,z],[u,21.3,v],[u,20.8,v])};
 for(let i=0;i<edge.length;i++){
  const [x,z]=edge[i],[a,b]=edge[(i+1)%edge.length],[u,v]=lip[i],[c,d]=lip[(i+1)%lip.length],n=max(1,round(hypot(a-x,b-z)/11));
  for(let j=0;j<n;j++){const t=j/n,T=(j+1)/n,p=[x+(a-x)*t,z+(b-z)*t],r=[x+(a-x)*T,z+(b-z)*T];rib(...p,u+(c-u)*t,v+(d-v)*t);k.face(white,[p[0],23.3,p[1]],[r[0],23.3,r[1]],[r[0],23.7,r[1]],[p[0],23.7,p[1]])}
 }
 for(const [x,z] of [[66,50],[-66,50],[66,-50],[-66,-50]]){k.box(x,z,.9,.9,19,12,grey);k.box(x,z,7,1.4,31,2.6,'#fff7c0',white)}
 return k.model
}

// --- Railway station: cream render, grey stone base and blue tile frieze ---
function rail(){
 const k=sculpture('rail',193,944,.21,52),cream='#fbf0cd',base='#aab0b2',roof='#cf5f3f',tile='#2d62a4',eave='#8a5a3c';
 const block=(x,w,d,h,rise)=>{
  const r=rect(x,0,w,d);k.prism(r,0,h,cream,null);k.prism(rect(x,0,w+.3,d+.3),0,3.1,base,null);k.cornice(r,3,.35,.35,white);k.cornice(r,h-.35,.4,.3,white);
  const o=rect(x,0,w+3.2,d+3.2);k.lid(o,h-.02,eave);k.skirt(o,o,h-.02,.3,'#e9d9b0');
  const long=w>=d,e=long?w/2-d*.4:d/2-w*.4;k.skirt(o,o.map(([a,b])=>long?[max(x-e,min(x+e,a)),0]:[x,max(-e,min(e,b))]),h+.25,rise,roof);return r
 };
 for(const s of [-1,1]){
  const wing=block(s*19.5,23,12.5,9.2,2.9);k.windows(wing,.4,3.5,{step:4.5,w:1.25,kind:'arch',trim:'#dadfdf',least:14});k.windows(wing,5.1,2.5,{step:4.5,w:.72,kind:'arch',least:14});
  const end=block(s*35,11,16.5,11.4,3.1);k.windows(end,.4,3.6,{step:5,w:1.3,kind:'arch',trim:'#dadfdf'});k.windows(end,5.4,2.7,{step:3.4,w:.8,kind:'arch'});k.windows(end,9.1,1.2,{step:2.2,w:.55,kind:'arch',trim:tile})
 }
 const hall=block(0,17,18.5,17.4,4);
 k.windows(hall,.4,4,{step:5.6,w:1.7,kind:'arch',trim:'#dadfdf'});
 for(const s of [-1,1]){
  const z=s*9.3;k.box(0,z,13.6,.16,10.9,1.9,tile);
  for(const x of [-4.1,0,4.1])for(const [w,c,o] of [[1.75,white,.16],[1.25,PANE,.24]])k.face(c,...[[-w,5.4],[w,5.4],...[0,1,2,3,4,5,6].map(i=>[w*cos(i*PI/6),10+w*sin(i*PI/6)])].map(([a,y])=>[x+a,y+(c===white?-.2:0),z+s*o]));
  for(let i=-2;i<=2;i++)for(const [w,c,o] of [[1.02,white,.14],[.7,PANE,.22]])k.face(c,...[[-w,13.4],[w,13.4],...[0,1,2,3,4].map(j=>[w*cos(j*PI/4),14.8+w*sin(j*PI/4)])].map(([a,y])=>[i*2.35+a,y,z+s*o]));
  k.face('#2b4256',...wheel(0,10.05,.86,12,0).map(([a,y])=>[a,y,z+s*.3]));k.face(white,...wheel(0,10.05,.68,12,0).map(([a,y])=>[a,y,z+s*.36]))
 }
 // Platform with its canopy on the track side.
 k.box(0,15.2,93,7.6,0,.9,'#b4bfc5','#e4e2d6');k.box(0,18.6,92,.4,.9,.06,'#ffb024');
 k.box(0,14.2,70,6.4,5.2,.35,'#5d7686','#aebcc4');for(let i=-5;i<=5;i++)k.box(i*6.6,14.2,.35,.35,.9,4.3,'#5d7686');
 return k.model
}

// --- El Boulevard: long white volumes, glazed malls and a coloured gate ---
function boulevard([plan]){
 return palace('boulevard',plan,{h:13,col:'#eef0ec',floors:1,step:9,w:0,trim:null,pitch:0,roof:'#c3ccd1',extra(k,r,f,h){
  k.windows(r,1,4.4,{step:6,w:2.4,trim:null,least:10});k.cornice(r,6.4,.5,.3,'#e07b3f');k.cornice(r,h-1,1.5,.5,white);
  const long=f.L*.62;k.box(0,0,long,11,h,3.2,'#9fc9d2','#cfe6ea');for(let i=-6;i<=6;i++)k.box(i*long/13,0,.7,11.4,h+3.2,.4,white);
  for(let i=-4;i<=4;i++)for(const s of [-1,1])plant(k,i*f.L*.085,s*f.W*.2,h+.5,7,5,2.2)
 }})
}

// --- Polideportivo San Andrés: aquatic hall over the pools + clear-span sports pavilion ---
function sanAndres(){
 const k=sculpture('civic-sanandres',-751,-558,.214,48),sand='#f3ead6',teal='#2a948a',roof='#d7e0e4',coral='#d96d49';
 // North aquatic wing covering both 25 m and teaching pools.
 const pool=rect(-8,-11,54,24);
 k.prism(pool,0,7.8,sand,roof);
 k.windows(pool,1.2,4.8,{step:4.4,w:1.65,trim:white,pane:PANE,least:6});
 k.cornice(pool,7.4,.55,.35,teal);
 // Vaulted skylight roof over the swimming pools.
 const vault=i=>{const a=i/8*PI;return [-11-cos(a)*10.5,7.8+sin(a)*3.4]};
 for(let i=0;i<8;i++){
  const [z0,y0]=vault(i),[z1,y1]=vault(i+1),sky=i===3||i===4;
  k.face(sky?'#86ccd8':i%2?'#e7eef0':'#dae3e7',[-33,y0,z0],[17,y0,z0],[17,y1,z1],[-33,y1,z1])
 }
 for(const x of [-33,17]){
  const arc=Array.from({length:9},(_,i)=>{const [z,y]=vault(i);return [x,y,z]});
  k.face(PANE,...arc)
 }
 // South multi-sport & pádel pavilion.
 const hall=rect(4,17,48,26);
 k.prism(hall,0,10.6,'#ece5d6','#cfd8dd');
 k.windows(hall,6.2,2.8,{step:4.2,w:1.5,trim:white,pane:PANE,least:6});
 k.cornice(hall,10.1,.65,.4,white);
 for(let i=-2;i<=2;i++)k.box(4+i*8.5,17,3.4,19,10.6,1.2,'#93cbd7',white);
 // East entrance lobby and canopy facing Calle Argentina.
 const lobby=rect(25,2,14,17);
 k.prism(lobby,0,5.2,sand,'#dce4e7');
 k.windows(lobby,.9,3.4,{step:3.6,w:1.3,trim:white,pane:PANE,least:4});
 k.box(31.5,2,6.5,13,4.9,.55,coral,teal);
 for(const z of [-3.5,2,7.5])k.box(34.2,z,.35,.35,0,4.9,white);
 return k.model
}

// --- Complejo Deportivo Mendizorrotza: indoor aquatic & sports pavilion ---
function mendizorrotzaComplex(){
 const k=sculpture('civic-mendizorrotza',-1160,1568,.14,42),sand='#f5ede0',teal='#248494',roof='#dae2e6';
 const main=rect(0,0,44,32);
 k.prism(main,0,8.6,sand,roof);
 k.windows(main,1.3,4.8,{step:4.6,w:1.6,trim:white,pane:PANE,least:6});
 k.cornice(main,8.2,.6,.35,teal);
 const deck=rect(0,0,34,20);
 k.skirt(deck,inset(deck,4),8.6,2.6,'#7fc3d4');
 k.lid(inset(deck,4),11.2,'#cbe8ee');
 k.box(0,18.2,18,5.6,4.5,.55,teal,white);
 for(const x of [-7,0,7])k.box(x,20.4,.35,.35,0,4.5,white);
 return k.model
}

// «also» lists the other footprints that each model replaces.
export const gasteiz=[
 {id:'hua',at:[-1187,-583],also:[[-1215,-500],[-1255,-595],[-1185,-625],[-1164,-584],[-1189,-567],[-1184,-650]],make:(p,o,all)=>txagorritxu(all)},
 {id:'santiago',at:[696,425],also:[[603,390],[650,368],[720,382]],make:(p,o,all)=>santiago(all)},
 {id:'consultas',at:[-1409,-470],make:consultas},
 {id:'coach',at:[-770,-1010],clear:[[-895,-1010],[-757,-1087],[-714,-982],[-862,-925]],make:coach},
 {id:'buesa',at:[2725,-1562],make:buesa},
 {id:'cupula',at:[2936,-1549],make:shell},
 {id:'mendi',none:true,make:mendizorrotza},
 {id:'civic-sanandres',none:true,make:sanAndres},
 {id:'civic-mendizorrotza',none:true,make:mendizorrotzaComplex},
 {id:'rail',at:[193,944],make:rail},
 {id:'boulevard',at:[559,-1340],make:(p,o,all)=>boulevard(all)}
];
