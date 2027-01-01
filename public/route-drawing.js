import {landmarks} from './directory.js';
import {colors} from './icons.js';
const mint='#58f1be',coral='#ff9f91';
export function pathOnMap(ctx,cam,route){
 ctx.save();
 ctx.lineJoin=ctx.lineCap='round';
 for(const leg of route.legs){
   const line=new Path2D();let move=true;
   for(const [x,z] of leg.points){
    const p=cam.project(x,z,1.3);
    if(!p.s){move=true;continue}
    if(move)line.moveTo(p.x,p.y);else line.lineTo(p.x,p.y);
    move=false
   }
   const walk=leg.kind==='walk',c=walk?'#f7faff':leg.k?colors[leg.k]||'#ffa67b':mint;
   ctx.strokeStyle='#041120';ctx.lineWidth=walk?6:9;ctx.stroke(line);
   ctx.strokeStyle=c;ctx.lineWidth=walk?4:5.7;
   if(walk)ctx.setLineDash([.5,8]);ctx.stroke(line);ctx.setLineDash([]);
   if(!walk){
    for(let p of [leg.points[0],leg.points.at(-1)]){
     const {x,y}=cam.project(p[0],p[1],1.3);
     ctx.fillStyle='#061227';ctx.strokeStyle=c;ctx.lineWidth=3;
     ctx.beginPath();ctx.arc(x,y,5.5,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
   }
 }
 ctx.restore()
}
export function localMarkers({ui,cam,boxes,hits,selected,route,sprites,places=landmarks,crown}){
 const small=innerWidth<761||innerHeight<511;
 const tags=route?[{x:route.legs[0].points[0][0],z:route.legs[0].points[0][1],short:'A',end:true},{x:route.legs.at(-1).points.at(-1)[0],z:route.legs.at(-1).points.at(-1)[1],short:'B',end:true}]:[...places];
 if(selected?.spot&&!tags.some(p=>p.id===selected.spot)&&selected.mapPoint)tags.unshift({...selected.mapPoint,short:selected.mapPoint.name.slice(0,30)});
 if(route){
  for(const leg of route.legs){
   if(!['ride','share'].includes(leg.kind))continue;
   for(let [p,title] of [[leg.points[0],leg.from],[leg.points.at(-1),leg.to]]){
    const short=title.includes('Parlamento')?'Parlamento':title.split('/')[0].trim();
    tags.push({x:p[0],z:p[1],short:short.length>23?short.slice(0,21)+'…':short,ico:leg.kind==='share'?'bike':leg.k.startsWith('TG')?'tram':'bus',stop:true,tint:leg.kind==='share'?mint:colors[leg.k]})
   }
  }
 }
 ui.save();ui.textBaseline='middle';ui.textAlign='left';ui.lineJoin='round';
 for(let item of tags){
   const isActive=item.id&&item.id===selected?.spot;
   if(!item.stop&&!item.end&&!item.hub&&!isActive&&cam.ppm<(item.later?(small?1.2:.95):small?.66:.43))continue;
   const pt=cam.project(item.x,item.z,item.end||item.stop||item.hub?1.5:crown?.(item)||1.5);
   if(pt.x<-10||pt.x>innerWidth+10||pt.y<0||pt.y>innerHeight||!pt.s)continue;
   const name=item.short,tint=item.stop?item.tint:item.end?name==='A'?mint:coral:item.hub?'#f4f7ff':'#bde3fa';
   ui.font='800 '+(item.end?14:small?11:12)+'px Manrope, sans-serif';
   let width=item.end?27:Math.round(ui.measureText(name).width)+36,height=item.end?27:25;
   const valid=([a,b,c,d])=>a>1&&b>1&&a+c<innerWidth-1&&b+d<innerHeight-1&&!boxes.some(([x,y,w,h])=>a<x+w+3&&a+c>x-3&&b<y+h+3&&b+d>y-3);
   let rect;
   for(let sign of item.id==='coach'?[-1,1]:[1,-1]){
    for(let off of [...(crown&&!item.end&&!item.stop&&!item.hub?[[0,-27]]:[]),[sign*(width/2+14),-21],[sign*(width/2+13),12],[0,-36],[0,36],[sign*(width/2+17),-52]]){
      const r=[Math.round(pt.x+off[0]-width*.5),Math.round(pt.y+off[1]-height*.5),width,height];
      if(valid(r)){rect=r;break}
    }
    if(rect)break
   }
   if(!rect){
    if(!item.hub&&!item.end&&!isActive)continue;
    rect=[pt.x-12,pt.y-26,24,24];width=24;height=24;
   }
   const [x,y]=rect;
   ui.beginPath();ui.moveTo(pt.x,pt.y);ui.lineTo(x+width/2,y+height/2);
   ui.strokeStyle='#061528';ui.lineWidth=3;ui.stroke();ui.lineWidth=1.5;ui.strokeStyle=tint;ui.stroke();
   ui.fillStyle=tint;ui.beginPath();ui.arc(pt.x,pt.y,4,0,Math.PI*2);ui.fill();
   ui.strokeStyle='#102039';ui.lineWidth=2;ui.stroke();
   ui.beginPath();ui.roundRect(x,y,width,height,8);ui.fillStyle=isActive?mint:tint;ui.fill();ui.stroke();
   const sprite=sprites[item.ico||'pin'];
   if(!item.end&&sprite?.naturalWidth)ui.drawImage(sprite,x+(width===24?4:6),y+height/2-8,16,16);
   ui.fillStyle='#102139';
   if(item.end||width>24)ui.fillText(name,x+(item.end?8:26),y+height*.5+.6);
   boxes.push(rect);if(item.id)hits.push({spot:item.id,rect,label:name});
 }
 ui.restore()
}

