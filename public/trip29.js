import {makePath} from './territory.js';
import {along,clamp} from './network.js';
import {lineColor} from './network27.js';

export function tripOverlay(cam,canvas,origin){
 const ctx=canvas.getContext('2d');
 let route,legs=[],width,height,tour,active,hits=[];
 const color=l=>l.kind==='walk'?'#f7ffff':lineColor(l.op,l.k);
 function set(journey){
  if(route===journey)return;
  route=journey;active=tour=null;
  legs=journey.o.legs.map(l=>{
   const path=makePath(l.points),len=path.at(-1)?.[2]||0;
   return {l,path,len,ms:clamp(3200+len*.85,3800,13500)}
  })
 }
 function start(){
  if(!legs.length)return;
  tour={i:0,ms:0};active=null
 }
 function step(dt){
  if(!tour)return;
  const leg=legs[tour.i];
  tour.ms+=dt*1000;
  if(tour.ms>=leg.ms||leg.path.length<2){
   if(++tour.i===legs.length){tour=null;return true}
   tour.ms=0;return
  }
  const p=along(leg.path,leg.len*(tour.ms/leg.ms));
  tour.p=p;
  cam.move({x:p.x-origin.x,z:p.z-origin.z,dist:clamp(leg.len*.36,330,1850),tilt:51,yaw:-14})
 }
 const at=(x,z,h=3)=>cam.project(x-origin.x,z-origin.z,h);
 function circle(p,r,col,stroke='#0c2438',line=2){
  ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();
  ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke()
 }
 function paint(vehicles,w,h){
  const ratio=Math.min(2,window.devicePixelRatio||1);
  if(w!==width||h!==height){
   width=w;height=h;canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
   ctx.setTransform(ratio,0,0,ratio,0,0)
  }
  ctx.clearRect(0,0,w,h);ctx.lineCap=ctx.lineJoin='round';
  hits=[];
  const compact=w<490||h<400;
  const boxes=[[0,0,w,compact?57:63],[w-61,55,w,h<300?60:300],[0,h-23,w,h]];
  function tag(p,text,bg,ink='#effbff',strong=false,leg){
   if(!p?.s||p.x<0||p.y<0||p.x>w||p.y>h)return;
   ctx.font='bold '+(compact?12:13)+'px system-ui';
   const size=ctx.measureText(text).width+18,hh=strong?28:24;
   for(const [dx,dy] of [[0,-30],[0,30],[size/2+17,0],[-size/2-17,0],[0,-60],[0,60]]){
    const x=clamp(p.x+dx-size/2,5,w-size-5),y=p.y+dy-hh/2;
    if(y<5||y+hh>h-4||boxes.some(([a,b,c,d])=>x<c+4&&x+size>a-4&&y<d+4&&y+hh>b-4))continue;
    const rect=[x,y,x+size,y+hh];boxes.push(rect);
    if(leg)hits.push({rect,leg});
    ctx.save();ctx.shadowBlur=6;ctx.shadowColor='#08152655';ctx.shadowOffsetY=2;
    ctx.beginPath();ctx.roundRect(x,y,size,hh,9);ctx.fillStyle=bg;ctx.fill();ctx.restore();
    ctx.strokeStyle='#fff9';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle=ink;ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(text,x+size/2,y+hh/2);
    return
   }
  }
  const current=tour?tour.i:active;
  const labels=[];
  for(const [i,{l,path,len}] of legs.entries()){
   const walk=l.kind==='walk',chosen=current==null||current===i;
   ctx.globalAlpha=chosen?1:.45;
   const stroke=new Path2D();let prev;
   for(const [x,z] of path){
    const p=at(x,z);
    if(!p.s){prev=null;continue}
    if(!prev)stroke.moveTo(p.x,p.y);
    else if(Math.hypot(p.x-prev.x,p.y-prev.y)<.8)continue;
    else stroke.lineTo(p.x,p.y);
    prev=p
   }
   const size=walk?4:compact?6:8;
   ctx.strokeStyle='#ffffffca';ctx.lineWidth=size+6;ctx.stroke(stroke);
   ctx.strokeStyle='#0b233b';ctx.lineWidth=size+3;ctx.stroke(stroke);
   ctx.strokeStyle=color(l);ctx.lineWidth=size;if(walk)ctx.setLineDash([1,9]);ctx.stroke(stroke);ctx.setLineDash([]);
   if(!walk&&len>0){
    const stride=Math.max(50,108/cam.ppm,len/40);
    for(let d=stride*.5;d<len;d+=stride){
     const u=along(path,d),v=along(path,d+5),a=at(u.x,u.z),b=at(v.x,v.z);
     if(!a.s||!b.s)continue;
     ctx.save();ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
     ctx.beginPath();ctx.moveTo(-2,-3);ctx.lineTo(1,0);ctx.lineTo(-2,3);
     ctx.lineWidth=2;ctx.strokeStyle='#102239';ctx.stroke();ctx.restore()
    }
    const mid=along(path,len*.5);
    labels.push([at(mid.x,mid.z),l.k+'  ›',color(l),'#081a2b',true,l]);
    for(const s of [l.board,l.alight]){
     const p=at(s.x,s.z);if(!p.s)continue;
     circle(p,6,'#fff');circle(p,3,color(l),'#0c2438',1);
     if(chosen)labels.push([p,s.name.length>26?s.name.slice(0,25)+'…':s.name,'#102940','#f6fbff',false,l])
    }
   }
  }
  ctx.globalAlpha=1;
  for(const [p,key,bg] of [[route.a,'A','#57efc4'],[route.b,'B','#c8aeff']]){
   const point=at(p.x,p.z);if(!point.s)continue;
   circle(point,12,bg);ctx.fillStyle='#061d2b';ctx.font='800 14px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(key,point.x,point.y)
  }
  if(tour?.p){
   const p=at(tour.p.x,tour.p.z);
   circle(p,10,'#034e85','#fff',3);
   tag(p,'Vista previa · '+(legs[tour.i].l.k||'A pie'),'#094977')
  }
  for(const v of vehicles){
   const p=at(v.x,v.z);if(!p.s)continue;
   const end=[route.a,route.b].some(s=>{const q=at(s.x,s.z);return Math.hypot(p.x-q.x,p.y-q.y)<17});
   if(!end)circle(p,7,'#14e0af','#0e243e',3);
   tag(p,v.k+' · Posición publicada','#0b243c')
  }
  for(const args of labels)tag(...args)
 }
 return {set,paint,start,step,get playing(){return !!tour},stop(){tour=null},
  choose(l){active=l?legs.findIndex(v=>v.l===l):null;tour=null},
  hit(x,y){return hits.find(({rect:[a,b,c,d]})=>x>=a&&x<=c&&y>=b&&y<=d)?.leg}}
}
