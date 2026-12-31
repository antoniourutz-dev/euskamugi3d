// Catedral de María Inmaculada. Local X from the polygonal ambulatory
// towards the main doors on the east. Dimensions of the ground plan derived
// from the OSM footprint. Elevations, stone tracery and lighting are illustrative.
export function cathedral(){
 const model={x:-172.3,z:511.9,radius:69,panels:[]},angle=-.2453,cs=Math.cos(angle),sn=Math.sin(angle);
 const point=(x,z)=>({x:model.x+cs*x-sn*z,z:model.z+sn*x+cs*z});
 const bay=(x,z,X,Z,base,top,kind,roof=0)=>{
  const a=point(x,z),b=point(X,Z),len=Math.hypot(X-x,Z-z);
  model.panels.push({a,b,x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,len,base,top,kind,roof})
 };
 // Ring order is clockwise in screen coordinates. No back walls over the windows.
 function side(x,z,X,Z,base,top,n,kind,roof){
  for(let i=0;i<n;i++){
   const dx=(X-x)/n,dz=(Z-z)/n;
   bay(x+i*dx,z+i*dz,x+(i+1)*dx,z+(i+1)*dz,base,top,kind,roof)
  }
 }
 function nave(width,begin,end,base,height,n,roof,east){
  side(begin,-width,end,-width,base,height,n,'lancet',roof);
  side(end,width,begin,width,base,height,n,'lancet',roof);
  const passage=(width-7.5)/2;
  for(let sign of [-1,1]){
   const u=sign*7.5;
   if(passage>1)side(end,u+(sign<0?-2*passage:0),end,u+(sign>0?2*passage:0),base,height,2,east==='portal'?'aisle':'lancet')
  }
  bay(end,-7.5,end,7.5,base,height,east,6);
  for(let i=0;i<9;i++){
   const u=Math.PI/2+i*Math.PI/9,v=u+Math.PI/9;
   bay(begin+Math.cos(u)*width,width*Math.sin(u),begin+Math.cos(v)*width,width*Math.sin(v),base,height,'apse',roof)
  }
 }
 nave(23.4,-34,51,0,20.8,11,2.1,'portal');
 nave(9.4,-31,52,19.5,31.8,9,3.8,'rose');
 for(let s of [-1,1]){
  const z=s*31.5,X=-7;
  bay(X+12*s,z,X-12*s,z,0,30,'transept',5.35);
  for(let u of [-1,1]){
   const x=X+u*12,a=s*u>0?9:31.5,b=s*u>0?31.5:9;
   side(x,s*a,x,s*b,18,29,3,'lancet',2.2);
   bay(x,a===9?s*22:s*31.5,x,b===9?s*22:s*31.5,0,19,'lancet')
  }
 }
 return model
}
export function paintCathedral(m,origin,P,fill,color){
 const front=m.panels.filter(o=>(o.b.z-o.a.z)*(origin.x-o.x)>(o.b.x-o.a.x)*(origin.z-o.z))
 .map(o=>({o,d:P(o.x,o.z)[2]})).filter(a=>a.d>-14).sort((a,b)=>b.d-a.d);
 for(const {o,d} of front){
  const {a,b,base,top,kind,roof,len}=o;
  const dx=b.x-a.x,dz=b.z-a.z;
  const at=(u,y,r=0)=>P(a.x+u*dx+dz*r/len,a.z+u*dz-dx*r/len,y);
  const lit=(dz*.9-dx*.33)/len,day=lit>-.25;
  const stone=color(day?'#e4cda6':'#c3af93',d),hi=color(day?'#f2dfbd':'#d7c6ae',d),shadow=color(day?'#b49975':'#95816a',d);
  const slate=color('#697477',d),recess=color('#786759',d),glass=color('#324558',d);
  const q=(c,u,v,l,h,r=0)=>fill(c,[at(u,l,r),at(v,l,r),at(v,h,r),at(u,h,r)]);
  const tip=(c,u,v,y,h,r=0)=>fill(c,[at(u,y,r),at((u+v)/2,y+h,r),at(v,y,r)]);
  const gate=(u,w,bot,H,col)=>{
   const y=bot+H,shoulder=y-Math.min(H*.52,len*w*1.52);
   fill(col,[at(u-w,bot),at(u-w,shoulder),at(u-w*.84,shoulder+(y-shoulder)*.45),at(u-w*.48,shoulder+(y-shoulder)*.78),at(u,y),at(u+w*.48,shoulder+(y-shoulder)*.78),at(u+w*.84,shoulder+(y-shoulder)*.45),at(u+w,shoulder),at(u+w,bot)])
  };
  const major=kind==='transept'||kind==='rose'||kind==='portal';
  if(roof){
   if(major){tip(stone,0,1,top-.12,roof);tip(shadow,.08,.92,top-.24,roof-.84);tip(hi,.11,.89,top-.3,roof-1.42)}
   else fill(slate,[at(0,top-.2),at(1,top-.2),at(1,top+roof,-2.5),at(0,top+roof,-2.5)])
  }
  q(stone,-.004,1.004,base,top);
  if(!base){q(shadow,0,1,0,1.05);q(hi,0,1,1.05,1.32);q(shadow,0,1,3,3.35);q(hi,0,1,3.35,3.6)}
  q(shadow,0,1,top-1.75,top-1.23);q(hi,0,1,top-1.22,top-.88);q(shadow,0,1,top-.2,top+.02);
  const door=kind==='portal'||kind==='aisle';
  const low=door?0:base?base+1.24:kind==='transept'?6:6.8;
  const ht=top-low-(door?3.15:2.55),width=major?.371:.306;
  gate(.5,width,low,ht,shadow);gate(.5,width*.91,low,ht-.46,hi);
  gate(.5,width*.83,low,ht-.88,recess);gate(.5,width*.729,low,ht-1.54,door?color('#463c34',d):glass);
  if(!door){
   const spans=major?5:3;
   for(let j=1;j<spans;j++){
    const u=.5+width*.73*(j*2/spans-1);
    q(stone,u-.011,u+.011,low,low+ht-(major?5:3.3))
   }
   q(shadow,.5-width,.5+width,low-.46,low);q(hi,.5-width,.5+width,low-.12,low+.09);
   if(major||d<96){
    const R=major?1.57:.61,y=low+ht-(major?4.7:3.1);
    for(const scale of [1,.75]){
     const v=[];
     for(let j=0;j<12;j++)v.push(at(.5+R*scale/len*Math.cos(j*Math.PI/6),y+R*scale*Math.sin(j*Math.PI/6)));
     fill(scale===1?hi:glass,v)
    }
    q(stone,.493,.507,y-R,y+R);
    q(stone,.5-R/len,.5+R/len,y-.07,y+.07)
   }
  }else{
   q(shadow,.5-width*.67,.5+width*.67,5.4,5.83);q(shadow,.489,.511,0,5.5)
  }
  if(d<145||major){
   const n=Math.max(4,Math.round(len/.93));
   for(let i=0;i<n;i++)q(recess,(i+.29)/n,(i+.64)/n,top-.84,top-.26)
  }
  for(const u of [0,1]){
   const r=.68/len;
   q(shadow,u-r*1.32,u+r*1.25,base,top+.32);q(hi,u-r,u+r*.6,base,top+.49);
   for(let y=base+3;y<top;y+=5){q(shadow,u-r*1.24,u+r,y,y+.43);q(hi,u-r*1.3,u+r*1.04,y+.35,y+.6)}
   q(stone,u-r*.64,u+r*.64,top,top+1.05);
   tip(shadow,u-r*.93,u+r*.93,top+1,major?4.1:2.65);
   tip(hi,u-r*.68,u+r*.46,top+1,major?4.1:2.65)
  }
  if(major){
    q(recess,.494,.506,top+roof-.25,top+roof+2.55);
    q(recess,.448,.552,top+roof+1.5,top+roof+1.72)
  }
 }
}
