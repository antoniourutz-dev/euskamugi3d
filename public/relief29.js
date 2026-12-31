import {unpackPath} from './tracking.js';

let cached;
const west=-99400,north=-123040,w=1136,h=848,step=210;
async function backdrop(){
 const [raw,atlas]=await Promise.all([fetch('/data/relief29.bin',{signal:AbortSignal.timeout(6000)}).then(r=>r.arrayBuffer()),fetch('/data/atlas25.json',{signal:AbortSignal.timeout(6000)}).then(r=>r.json())]);
 if(raw.byteLength!==w*h)throw Error('Falta el relieve');
 const data=new Uint8Array(raw),source=document.createElement('canvas');
 source.width=w;source.height=h;
 const ctx=source.getContext('2d'),pixels=ctx.createImageData(w,h);
 const base=[[208,220,203],[182,205,177],[169,192,168]];
 for(let i=0;i<data.length;i++){
  const n=data[i]-1,col=n<0?[99,182,207]:base[n>>4],shade=n<0?0:((n&15)-7)*4;
  for(let k=0;k<3;k++)pixels.data[4*i+k]=col[k]+shade;
  pixels.data[i*4+3]=255
 }
 ctx.putImageData(pixels,0,0);
 const map=document.createElement('canvas');map.width=w*2;map.height=h*2;
 const g=map.getContext('2d');
 g.drawImage(source,0,0,w*2,h*2);
 g.beginPath();
 for(const path of atlas.roads)for(const [i,p] of unpackPath(path).entries()){
  const x=(p.x-west)*2/step,y=(p.z-north)*2/step;
  if(!i)g.moveTo(x,y);else g.lineTo(x,y)
 }
 g.strokeStyle='#889b8b99';g.lineWidth=2;g.stroke();g.strokeStyle='#fff9eb';g.lineWidth=1.2;g.stroke();
 return map
}
export async function landscape(c,origin){
 if(!['vg','ss','bi'].includes(c))return;
 if(c==='vg')origin={x:0,z:0};
 try{
  cached??=backdrop();
  const map=await cached;
  return {map,x:west-origin.x,z:north-origin.z,width:w*step,height:h*step}
 }catch{cached=null}
}
// Ground-plane projection for devices without WebGL2.
export function paintLand(ctx,bg,unproject,width,height){
 const {map,x,z,width:W,height:H}=bg;
 ctx.save();
 for(let top=0;top<height;top+=10){
  const a=unproject(0,top),b=unproject(width,top),c=unproject(0,top+10);
  const u=(b.x-a.x)/width,v=(b.z-a.z)/width,r=(c.x-a.x)/10,s=(c.z-a.z)/10,d=u*s-r*v;
  if(!d)continue;
  ctx.save();ctx.beginPath();ctx.rect(0,top,width,10);ctx.clip();
  ctx.transform(s/d,-v/d,-r/d,u/d,0,top);
  ctx.drawImage(map,x-a.x,z-a.z,W,H);ctx.restore()
 }
 ctx.restore()
}
