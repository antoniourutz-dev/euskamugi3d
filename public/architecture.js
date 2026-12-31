import * as T from './lib/three.module.min.js';
export const season=m=>m===12||m<=2?['#59817b','#758b75','#a68161','#597c73']:m<=5?['#6d9e64','#8fb552','#43896d','#759e51']:m<=8?['#417f60','#477960','#629454','#88a95b']:['#b2783f','#bc5736','#d69639','#68824e'];
// Convex faces shared by the GPU, map fallback and cab, in local metres.
export function landmarks3D(region,origin){
 const models=[],limestone='#ffdb9f',iron='#234456',white='#fff8e4',tile='#e46b42',blue='#137d9d',glass='#276480',sand='#eeab70';
 let model;
 function site(id,x,z,rotation,radius){
  const c=Math.cos(rotation),s=Math.sin(rotation);
  model={id,x,z,radius,faces:[],point:([a,y,b])=>[x+a*c-b*s,y,z+b*c+a*s]};models.push(model)
 }
 function face(col,...points){model.faces.push([col,points.map(model.point)])}
 function rise(a,b,y,h,wall,roof){
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length;
   face(Array.isArray(wall)?wall[i%wall.length]:wall,[a[i][0],y,a[i][1]],[a[j][0],y,a[j][1]],[b[j][0],y+h,b[j][1]],[b[i][0],y+h,b[i][1]])
  }
  face(roof,...b.map(([x,z])=>[x,y+h,z]))
 }
 const rect=(x,z,w,d)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
 function box(x,z,w,d,y,h,wall,roof=wall){const a=rect(x,z,w,d);rise(a,a,y,h,wall,roof)}
 function round(x,z,r,d,y,h,col,top,k=1,n=20){
  const ring=f=>Array.from({length:n},(_,i)=>[x+Math.cos(i*Math.PI*2/n)*r*f,z+Math.sin(i*Math.PI*2/n)*d*f]);
  rise(ring(1),ring(k),y,h,col,top)
 }
 function gable(x,z,w,d,y,h,roof){
  for(let i=0;i<5;i++)box(x,z,w*(1.042-i*.019),d*(1.07-i*.205),y+i*h/5,h/5+.012,roof,i%2?roof:'#f89750')
 }
 function cross(x,z,y){box(x,z,1,1,y,6,iron);box(x,z,4,1,y+3,1,iron)}
 // Stylised masses centred on the OSM footprints. Keep the pitches open.
 if(region==='bi'||region==='ss'){
  const place=(id,x,z,r,rad)=>site(id,x-origin.x,z-origin.z,r,rad);
  const stadium=(red)=>{
   const tint=red?'#da525c':'#509fd2',trim=red?'#e1dee3':'#91cbee';
   box(0,0,120,79,0,.4,iron,'#244948');
   for(let j=0;j<12;j++)box(-49.5+j*9,0,9,69,.4,.15,j%2?'#66a770':'#599864');
   for(const s of [-1,1]){
    box(0,34*s,106,.55,.6,.1,white);box(53*s,0,.55,68,.6,.1,white);box(44.5*s,0,.55,38,.6,.1,white);
    for(const z of [-19,19])box(48.5*s,z,9,.55,.6,.1,white);
    box(53*s,0,3,7,.6,2.4,white)
   }
   box(0,0,.55,68,.6,.1,white);
   const p=(u,v,i,h)=>{const a=i*Math.PI/24,f=t=>Math.sign(t)*Math.pow(Math.abs(t),.67);return [u*f(Math.cos(a)),h,v*f(Math.sin(a))]};
   function ring(u,v,h,a,b,y,palette){
    for(let i=0;i<48;i++)face(palette[i%palette.length],p(u,v,i,h),p(u,v,i+1,h),p(a,b,i+1,y),p(a,b,i,y))
   }
   ring(62,41,.65,95,74,25,[tint,tint,tint,trim]);
   ring(95,74,25,100,81,31,[glass,iron]);
   ring(94,77,0,105,87,10,[glass,iron]);
   ring(105,87,10,106,88,31,[trim,white,trim,tint]);
   ring(106,88,31,99,81,37,[white,trim]);
   ring(99,81,37,62,41,34,[trim,white,trim,trim]);
   ring(62,41,34,62,41,32,[iron])
  };
  if(region==='bi'){
   place('San Mamés',-22428,-46015,.39,125);stadium(true);
   place('Torre Iberdrola',-21552,-46437,.16,39);
   round(0,0,23,27,0,159,[glass,'#719bb2','#4d809f'],iron,.71,15);
   for(let i=1;i<32;i++)round(0,0,23.5-i*.208,27.5-i*.24,i*5,.45,'#a4c4d2',glass,1,15);
   round(0,0,17,20,159,6,white,glass,.88,15);
   place('Guggenheim',-21132,-46489,.32,115);
   box(-8,7,155,52,0,11,sand,limestone);
   box(-26,22,44,37,10,15,limestone,white);
   round(-5,-6,26,32,8,35,glass,'#7cb0bd',.76,14);
   const steel=['#7ca8bc','#fff5dc','#86bbce','#ffcc92','#a9d2d3'];
   for(const [x,z,r,d,h] of [[-60,-12,38,19,18],[-38,-29,26,14,24],[-10,-33,15,17,31],[17,-18,23,22,26],[47,-8,45,14,15],[33,12,30,18,19],[7,24,18,14,28]]){
    round(x,z,r,d,8,h*.7,steel,white,1.14,12);
    round(x,z,1.14*r,1.14*d,8+h*.7,h*.3,steel,'#bccad1',.71,12)
   }
  }else{
   place('Anoeta',57335,-50149,1.11,130);stadium(false);
   for(const [x,z,w,d,h] of [[56882,-52712,72,58,32],[56957,-52725,46,36,24]]){
    place('Kursaal',x,z,-.56,55);
    const at=i=>rect(i*4,-i*3,w+i*2,d+i*2);
    for(let j=0;j<h;j+=2){
     rise(at(j/h),at((j+2)/h),j,2,j%4?'#9aeadd':'#57bdc1','#b6d2d5')
    }
    box(4,-3,w-7,d-7,h,.6,'#92bec9')
   }
  }
  return models
 }
 site('buesa',2725,-1562,0,81);
 round(0,0,63,61,0,9,glass,iron,1.04,32);
 round(0,0,67,65,9,11,[white,'#c1d1dc',iron,'#b0c1ce'],white,1.02,48);
 round(0,0,70,68,20,3,'#62829d','#9eb5c6',1,32);
 round(0,0,64,62,23,4,'#adbfc9',white,.78,32);
 round(0,0,32,31,27,1,iron,glass,1,32);
 round(0,0,26,25,28,.7,iron,'#849faf',1,32);
 for(let i=0;i<24;i++){const a=i*Math.PI/12;box(58*Math.cos(a),57*Math.sin(a),3,3,25,2,white)}
 box(0,65,38,10,0,7,glass,white);box(0,69,32,3,6,2,'#be435d');
 site('mendi',-1087,1440,.14,112);
 box(0,0,158,121,0,.4,iron,'#275e51');
 for(let i=0;i<12;i++)box(-49.5+i*9,0,9,70,.4,.1,i%2?'#448954':'#508e61');
 for(let s of [-1,1]){
  box(0,s*34,106,.55,.5,.1,white);box(s*53,0,.55,68,.5,.1,white);box(s*44.5,0,.55,38,.51,.1,white);
  for(let z of [-19,19])box(48.5*s,z,9,.55,.51,.1,white);
  box(53*s,0,3,8,.6,2.4,white);
  for(let i=0;i<5;i++){
   box(0,(40+i*3.6)*s,124,3.8,0,2.7+i*2.15,blue,i%2?white:blue);
   box((59+i*3.5)*s,0,3.6,80,0,2.7+i*2.15,blue,i%2?white:blue)
  }
  box(0,58*s,158,5,0,15,blue);box(76*s,0,6,114,0,15,iron);
  box(0,52*s,159,18,15,1.6,white,'#95aabf');box(71*s,0,16,87,15,1.6,white,'#95aabf');
  for(let t of [-1,1]){box(64*s,46*t,1.2,1.2,16,13,iron);box(64*s,46*t,11,2,29,3,'#fff7c0',white)}
 }
 box(0,0,.5,68,.51,.1,white);round(0,0,9,9,.53,.1,white,white);round(0,0,8.5,8.5,.64,.1,'#448954','#448954');
 for(let old of [true,false]){
  if(old)site('catedral',205,-87,-.59,52);else site('nueva',-170,512,-.25,69);
  const x=old?29:48,roof=old?tile:'#60727a';
  box(0,0,x*2,30,0,17,limestone,sand);box(0,0,x*2,15,16,10,limestone);gable(0,0,x*2+1,17,26,9,roof);
  box(9,0,19,45,0,21,limestone,roof);
  for(let z of [-1,1])for(let a=-x+3;a<x;a+=7){
   box(a,15*z,1.55,3.2,0,18,sand,limestone);box(a,7.6*z,2.5,.6,18,6,glass);
   if(!old)round(a,15*z,1.4,1.4,18,5,limestone,limestone,.01,4)
  }
  round(x,0,13,15,0,18,limestone,roof,1,10);round(x,0,12,13,18,9,roof,roof,.37,10);
  if(old){
   box(-x+3,-6,12,12,0,32,limestone);
   for(let h of [32,40]){
    round(-x+3,-6,6,6,h,8,[sand,glass],limestone,.94,8);round(-x+3,-6,7,7,h+7,1,limestone,limestone,1,8)
   }
   round(-x+3,-6,6,6,48,9,iron,iron,.03,8);cross(-x+3,-6,56)
  }else{
   for(let z of [-1,1])box(-x+3,12*z,10,10,0,26,limestone,sand);
   cross(-x+5,0,34)
  }
 }
 site('white',137,381,.27,20);
 round(0,0,9,9,0,1.5,sand,limestone,.91,12);round(0,0,5,5,1.5,3,sand,limestone,.84,8);
 round(0,0,3,3,4,8,limestone,limestone,.6,8);round(0,0,1.7,1.7,12,4,'#47645c',iron,.45,6);
 for(let s of [-1,1])round(4*s,0,1.8,1.9,3,3.5,'#47645c',iron,.5,6);
 site('arquillos',242,321,.2,48);
 for(let s of [-1,1]){
  box(s*21,0,36,13,6,10,limestone);gable(21*s,0,38,15,16,4,tile);
  for(let i=0;i<=6;i++){
   const x=(3+i*6)*s;box(x,0,1.6,12,0,6,sand);
   if(i<6)for(let y of [8,12])box(x+3*s,6.51,2,1,y,2.7,glass)
  }
 }
 site('coach',-814,-995,.22,103);box(0,0,116,85,0,6,glass,iron);
 for(let i=0;i<6;i++)box(0,-40+i*16,122,14,6,1.5,white,'#9bafbf');
 box(0,-47,98,15,0,10,glass,white);box(0,-54,98,2,6,1.6,'#49b6a2');
 site('rail',193,944,.21,51);box(0,0,78,16,0,9,limestone);gable(0,0,80,18,9,4,tile);
 for(let x of [-32,0,32]){box(x,0,14,19,0,14,sand,limestone);gable(x,0,16,21,14,5,tile)}
 for(const side of [-1,1]){
  box(0,8.05*side,78.5,.51,8.42,.51,white);
  for(let x=-35;x<38;x+=5){
   const z=side*(Math.abs(x)<7||Math.abs(x)>=25?9.58:8.14);
   box(x,z,2.95,.49,.09,6.54,white);box(x,z+.23*side,2.59,.48,.2,6.07,glass);
   box(x,z+.48*side,2.54,.12,4.27,1.27,'#58adc0');box(x,z+.48*side,.19,.175,.1,6.23,white);
   box(x,z+.63*side,3.54,1.77,6.43,.5,'#14947b')
  }
  box(0,side*9.75,4.52,.62,9.11,4.52,iron);
  box(0,side*10.15,3.77,.31,9.46,3.79,white);
  box(0,side*10.36,.27,.15,11.06,1.65,iron);
  box(.55,side*10.36,1.37,.15,11.05,.29,iron)
 }
 box(0,15,93,7.6,0,.49,'#98a7af',white);
 box(0,18.3,92,.41,.5,.067,'#ffb024');
 for(const [id,x,z,a,h] of [['hua',-1190,-584,.22,29],['santiago',665,379,.2,21]]){
  site(id,x,z,a,78);box(0,0,84,38,0,h,white,'#a4b8c5');
  for(let y=1;y<h-2;y+=3.8)box(0,0,84.5,38.5,y,1.9,glass);
  box(0,0,20,45,0,h+2,'#dae5e7');box(0,0,4,14,h+2,.5,'#dc4959');box(0,0,14,4,h+2,.5,'#dc4959')
 }
 site('boulevard',550,-1340,-.17,201);
 for(let x of [-114,0,114]){
  box(x,0,112,107,0,14,glass,'#a3b4c3');box(x,55,110,5,3,6,x===0?'#d67c42':'#6d84a9');box(x,0,90,25,14,2,white,glass)
 }
 return models
}
export function prepareCity(city){
 city.footprints=city.b;
 city.models=landmarks3D();
 const replaced=[[-170,512,36],[205,-87,36],[2725,-1562,10],[-814,-995,10],[193,944,16],[-1187,-585,27],[666,379,19],[559,-1340,9]];
 city.b=city.b.filter(b=>{
   const checks=replaced.filter(([x,z,h])=>h===b[0]&&Math.hypot(x-b[1],z-b[2])<235);if(!checks.length)return true;
   const xs=[],zs=[];for(let i=1;i<b.length;i+=2){xs.push(b[i]);zs.push(b[i+1])}
   const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
   return !checks.some(([u,v])=>Math.abs(u-x)<2&&Math.abs(v-z)<2)
 })
}
export function insertLandmarks(models,scene){
 const pos=[],rgb=[],tint=new T.Color();
 for(const model of models)for(const [color,f] of model.faces){
  tint.set(color);
  for(let i=1;i<f.length-1;i++)for(let v of [f[0],f[i],f[i+1]]){
   pos.push(...v);rgb.push(tint.r,tint.g,tint.b)
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
 scene.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})))
}
export function paintLandmarks(ctx,models,project,state,width,height){
 const tint=new T.Color();
 for(const m of models){
  const center=project(m.x,m.z,10);
  if(!center.s||center.x<-m.radius*center.s*2||center.x>width+m.radius*center.s*2||center.y<-m.radius*center.s*2||center.y>height+m.radius*center.s*2)continue;
  const faces=[];
  for(const [color,points] of m.faces){
   const f=points.map(([x,y,z])=>project(x,z,y));
   if(f.some(p=>!p.s))continue;
   let d=f.reduce((a,p)=>a+1/p.s,0)/f.length;
   if(m.id==='mendi'&&points.every(v=>v[1]<.9))d=5000-points[2][1];
   let a=f[0],b=f[1],c=f[2];
   if(Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))<.035)continue;
   const norm=points[0][1]===points[2][1]?1:a.x>b.x?.6:.39;
   faces.push({d,f,color:'#'+tint.set(color).multiplyScalar(norm*.71).getHexString()})
  }
  faces.sort((a,b)=>b.d-a.d);
  for(const {f,color} of faces){
    ctx.beginPath();for(const p of f)ctx.lineTo(p.x,p.y);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
    if(state.dist<750){ctx.strokeStyle='#19304470';ctx.lineWidth=.6;ctx.stroke()}
  }
 }
}
