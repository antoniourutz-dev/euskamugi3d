// Orthographic voxel renderer. Same cuboids and depth buffer for every device.
// A separate light-space pass casts soft shadows on streets, roofs and balconies.
export const sn=.393, cs=Math.sqrt(1-sn*sn), pitch=.54, cp=Math.sqrt(1-pitch*pitch);
export const project=(x,z,h=0)=>[x*cs+z*sn,(z*cs-x*sn)*pitch-h*cp];
export function render(boxes,w,h,scale,cx,cy,angle=sn,tilt=pitch,shade=true){
 const s=angle,c=Math.sqrt(1-s*s),a=tilt,b=Math.sqrt(1-a*a);
 const img=new Uint8ClampedArray(w*h*4),rgba=new Uint32Array(img.buffer);
 const Z=new Float32Array(w*h).fill(-1e5),faces=new Uint8Array(w*h);
 const sw=shade?Math.min(2304,Math.round(w*1.35)):1,ss=scale*.86;
 const light=new Float32Array(sw*sw).fill(-1000);
 // Render an arbitrary projected parallelogram with affine depth interpolation.
 function quad(buf,W,H,x,y,d,u,v,k,r,t,j,colour,face){
  const area=u*t-r*v;
  if(Math.abs(area)<1e-6)return;
  const dx=(k*t-v*j)/area,dy=(u*j-k*r)/area;
  const lo=Math.max(0,Math.ceil(y+Math.min(0,v)+Math.min(0,t)));
  const hi=Math.min(H,Math.ceil(y+Math.max(0,v)+Math.max(0,t)));
  if(lo>=hi||x+Math.min(0,u)+Math.min(0,r)>=W||x+Math.max(0,u)+Math.max(0,r)<0)return;
  for(let Y=lo;Y<hi;Y++){
   let l=Infinity,m=-Infinity,delta=Y-y;
   if(v){
    let f=delta/v;
    if(f>=0&&f<=1)l=m=x+u*f;
    f=(delta-t)/v;
    if(f>=0&&f<=1){const q=x+r+u*f;l=Math.min(l,q);m=Math.max(m,q)}
   }
   if(t){
    let f=delta/t;
    if(f>=0&&f<=1){const q=x+r*f;l=Math.min(l,q);m=Math.max(m,q)}
    f=(delta-v)/t;
    if(f>=0&&f<=1){const q=x+u+r*f;l=Math.min(l,q);m=Math.max(m,q)}
   }
   const i0=Math.max(0,Math.ceil(l-.001)),end=Math.min(W,Math.ceil(m+.001))+Y*W;
   let depth=d+(i0-x)*dx+delta*dy;
   for(let p=Y*W+i0;p<end;p++,depth+=dx)if(depth>=buf[p]){
    buf[p]=depth;if(face){rgba[p]=colour;faces[p]=face}
   }
  }
 }
 for(const [x0,z0,y,X,D,H,hex] of boxes){
  const x=x0-X/2,z=z0+D/2,top=y+H;
  if(shade){
   const u=(x+.63*top)*ss+sw/2,v=(z-.42*top)*ss+sw/2;
   quad(light,sw,sw,u,v,top,X*ss,0,0,0,-D*ss,0);
   quad(light,sw,sw,u,v,top,0,-D*ss,0,-.63*H*ss,.42*H*ss,-H);
   quad(light,sw,sw,u,v,top,X*ss,0,0,-.63*H*ss,.42*H*ss,-H);
  }
  const u=cx+(c*x+s*z)*scale,v=cy+((c*z-s*x)*a-b*top)*scale,d=((c*z-s*x)*b+a*top)*scale;
  const ux=X*c*scale,uy=-X*s*a*scale,ud=-X*s*b*scale;
  const vx=-D*s*scale,vy=-D*c*a*scale,vd=-D*c*b*scale,hy=H*b*scale,hd=-H*a*scale;
  const col=parseInt(hex,16),color=0xff000000|((col&255)<<16)|(col&65280)|(col>>16);
  quad(Z,w,h,u,v,d,ux,uy,ud,vx,vy,vd,color,1);
  quad(Z,w,h,u,v,d,ux,uy,ud,0,hy,hd,color,2);
  quad(Z,w,h,u,v,d,vx,vy,vd,0,hy,hd,color,3);
 }
 const aoR=Math.max(2,Math.round(scale*.17));
 const offsets=[-1,1,-w,w,-w-1,w+1,1-w,w-1];
 const rad=Math.max(1,Math.round(ss*.065));
 const taps=[0,1,-1,sw,-sw,rad,rad*sw,-rad,-rad*sw,(1+sw)*rad,(1-sw)*rad,(sw-1)*rad,(-1-sw)*rad];
 for(let i=0;i<Z.length;i++){
  const face=faces[i];if(!face)continue;
  const dep=Z[i],tx=(i%w-cx)/scale,ty=(Math.floor(i/w)-cy)/scale,up=dep*a/scale-ty*b;
  let shadow=0,occ=0;
  if(shade){
   const f=ty*a+dep*b/scale;
   const lx=Math.round((tx*c-f*s+.63*up)*ss+sw/2),lz=Math.round((tx*s+f*c-.42*up)*ss+sw/2),id=lx+lz*sw;
   const bias=.027+(face===1?.4:face===2?2.45:1.75)/ss;
   if(lx>=rad&&lx<sw-rad)for(const t of taps)if(light[id+t]>up+bias+(Math.abs(t)>1&&Math.abs(t)!==sw&&face!==1?.18:0))shadow++;
   shadow/=taps.length;
  }
  for(const off of offsets){
   const step=off*aoR,dd=Z[i+step]-dep;
   if(dd>aoR*1.38&&dd<scale*1.16&&faces[i+step]!==face)occ+=.032;
   const ne=Z[i+off*2]-dep;
   if(ne>2.9&&ne<scale*.45&&faces[i+off*2]!==face)occ+=.022
  }
  const tint=(face===1?1.06:face===2?.865:.982)*(1-occ);
  const noise=shade?(((i*12582917 ^ (i*71267>>7))&15)-7)*.34:0;
  const k=i*4;
  img[k]=img[k]*tint*(1-shadow*.37)+(face===1?3:0)+noise;
  img[k+1]=img[k+1]*tint*(1-shadow*.28)+noise;
  img[k+2]=img[k+2]*tint*(1-shadow*.14)+(face===1?-2:face===2?10:4)+noise;
 }
 return {width:w,height:h,data:img}
}
