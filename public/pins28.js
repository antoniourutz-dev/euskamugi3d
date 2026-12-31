import {propImage} from './bizi-fleet.js';
import {makeSprites} from './icons.js';
// Shared collision and selection rules for canvas and Leaflet.
export function arrange(points,selected,project,w,h,boxes=[]){
 const result=[],occupied=[];
 const reserve=(x,y,r,d)=>{
  if(occupied.some(a=>Math.abs(a.x-x)<r+a.r+3&&Math.abs(a.y-y)<d+a.d+3))return false;
  occupied.push({x,y,r,d});return true
 };
 for(const p of selected?[selected,...points.filter(x=>x.id!==selected.id)]:points){
  const pos=project(p),x=Math.round(pos.x),y=Math.round(pos.y),active=p===selected;
  if(x<8||x>w-8||y<10||y>h-6||!active&&(y<63&&x<405||x>w-65&&y<265))continue;
  const text=p.value==null?'':String(p.value),r=text?17+text.length*4:15;
  if(!active&&(x<r||x+r>w||y<16||y>h-21||y>h-76&&x<230||x>w-64-r&&y<275))continue;
  if(!active&&boxes.some(([a,b,c,d])=>x+r+2>a&&x-r-2<a+c&&y+16>b&&y-16<b+d))continue;
  if(!reserve(x,y,r,15))continue;
  result.push({x,y,r,text,p,active})
 }
 return {result,reserve}
}
export function placePins(cam,canvas,layer,origin,city,redraw){
 const sprites=makeSprites(),ctx=canvas.getContext('2d');
 let hits=[];
 for(const img of Object.values(sprites))img.onload=()=>{if(hits.length)redraw()};
 function render({points,selected},w,h,boxes=null){
  const dpr=Math.min(devicePixelRatio||1,2);
  if(!boxes){
   if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr)){
    canvas.width=w*dpr;canvas.height=h*dpr
   }
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
   layer.getContext('2d').clearRect(0,0,layer.width,layer.height);
  }
  const a=arrange(points,selected,p=>cam.project(p.x-origin.x,p.z-origin.z,6),w,h,boxes||[]);
  hits=a.result;
  if(boxes)for(const {x,y,r} of hits)boxes.push([x-r-2,y-17,2*r+4,34]);
  ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';
  const pill=(x,y,r,d,bg,line,size)=>{
   ctx.fillStyle=bg;ctx.strokeStyle=line;ctx.lineWidth=size;ctx.beginPath();
   ctx.roundRect(x-r,y-d,r*2,d*2,Math.min(11,d));ctx.fill();ctx.stroke()
  };
  if(selected&&hits[0]?.active){
   const {x,y}=hits[0],name=selected.name.length>31?selected.name.slice(0,29)+'…':selected.name;
   ctx.font='750 13px Manrope, sans-serif';
   const r=Math.min(w/2-9,15+ctx.measureText(name).width/2),tx=Math.max(r+4,Math.min(w-r-4,x));
   if(y>96){
    pill(tx,y-40,r,15,'#0c1c30',selected.tint,1.5);
    ctx.fillStyle='white';ctx.fillText(name,tx,y-40,r*2-12);
    boxes?.push([tx-r,y-55,r*2,30]);a.reserve(tx,y-40,r,15)
   }
  }
  ctx.font='800 11.5px Manrope, sans-serif';
  let remaining=boxes?0:w<620?5:12;
  for(const [x,z,title] of city.labels){
   if(!remaining)break;
   const pt=cam.project(x,z,24),name=title.split(' / ')[0].toLocaleUpperCase('es'),r=ctx.measureText(name).width/2+6;
   if(!pt.s||pt.y<77||pt.x<r||pt.x>w-r-56||pt.y>h-55||!a.reserve(pt.x,pt.y,r,10))continue;
   ctx.lineJoin='round';ctx.lineWidth=3.5;ctx.strokeStyle='#0c2036de';ctx.strokeText(name,pt.x,pt.y);
   ctx.fillStyle='#f1f8ff';ctx.fillText(name,pt.x,pt.y);remaining--
  }
  for(const {x,y,r,text,p,active} of hits.slice().reverse()){
   const img=sprites[p.ico];
   ctx.shadowBlur=6;ctx.shadowOffsetY=3;ctx.shadowColor='#081327a0';
   pill(x,y,r,14,p.tint,active?'white':'#0a1a2e',active?3:2);
   ctx.shadowBlur=ctx.shadowOffsetY=0;
   if(p.kind==='bike'||p.kind==='taxi')ctx.drawImage(propImage('icon-'+p.kind),x-r-2,y-12,32,23);
   else if(img?.naturalWidth)ctx.drawImage(img,x-r+6,y-9,18,18);
   if(text){ctx.fillStyle='#0a1a2e';ctx.font='800 13px Manrope, sans-serif';ctx.fillText(text,x+9,y+.5)}
  }
  ctx.restore()
 }
 return {render,hit:(x,y)=>hits.find(m=>Math.abs(x-m.x)<m.r+5&&Math.abs(y-m.y)<20)?.p}
}
