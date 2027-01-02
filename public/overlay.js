import {miniature} from './bizi-fleet.js';
import {ink,labelBudget,laneCache} from './line-layout.js';
import {sections,platforms} from './street-scene.js';
import {localMarkers,pathOnMap} from './route-drawing.js';
import {primary,clamp} from './network.js';
import {colors,lineLabel,type,makeSprites} from './icons.js';
const circle=(ctx,x,y,r,color,stroke,w=1)=>{
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
 if(stroke){ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke()}
};
const fillBox=(ctx,x,y,w,h,r,c)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=c;ctx.fill()};
const font=(weight,sz)=>weight+' '+sz+'px Manrope, sans-serif';
const fontLabel=(ctx,text,x,y,c)=>{
 ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='rgba(8,20,36,.88)';ctx.strokeText(text,x,y);
 ctx.fillStyle=c;ctx.fillText(text,x,y)
};
const districts=['Alde Zaharra','Salburua','Zabalgana','Arriaga-Lakua','Mendizorrotza','Zaramaga','Sansomendi','Adurtza','Gamarra Mayor / Gamarra Nagusia','Betoño','Abetxuko','Judimendi','San Martín','Goikolarra','Armentia','Mariturri','Arana','Aranbizkarra','Santa Luzia','Txagorritxu','Zabalgunea','Lakuabizkarra','Gazalbide','San Kristobal','Lovaina','Ariznabarra','Ibaialde','Pilar','Elorriaga','Aretxabaleta'];
const prominent=['Abetxuko','Ibaiondo','Salburua','Mendizorrotza','Zaramaga / Boulevard','Unibertsitatea','Honduras','Angulema','Intermodal','Europa','Hegoalde','Lovaina','Euskal Herria','Nikosia','Txagorritxu','Aragón','Arriaga','Florida','Jacinto Benavente / Florida','Legebiltzarra/Parlamento'];
const priority=s=>prominent.includes(s.name)?prominent.indexOf(s.name):s.lines.some(k=>primary.includes(k))?30:40;
const short=s=>s.name==='Zaramaga / Boulevard'?'Boulevard':s.name.includes('Parlamento')?'Parlamento':s.name.includes('Sancho El Sabio')?'Sancho el Sabio':s.name;
const touch=()=>innerWidth<761||innerHeight<511;
function blocked(x,y,w,h,boxes){
 return boxes.some(([a,b,c,d])=>x<=a+c&&x+w>=a&&y<=b+d&&y+h>=b)
}
function trace(route,path,cam,gap,showArrows,w,h){
 const pts=[],line=route.line;
 for(let i=0;i<path.length;i++){
  const [x,z,,,lane=0,delta=0]=path[i];
  const p=cam.project(x,z,1),a=pts.at(-1);
  if(a&&i<path.length-1&&p.s&&a.s&&Math.abs(a.x-p.x)+Math.abs(a.y-p.y)<1.35)continue;
  p.off=lane*gap+delta*p.s*Math.min(1,gap/4);
  pts.push(p)
 }
 let traveled=0,interval=0;
 for(let i=0;i<pts.length;i++){
  const p=pts[i],a=pts[i-1]||p,b=pts[i+1]||p;
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
  const x=p.x-p.off*dy/len,y=p.y+p.off*dx/len;
  if(!i||!a.s||!p.s||a.x<-16&&p.x<-16||a.x>w+16&&p.x>w+16||a.y<-16&&p.y<-16||a.y>h+16&&p.y>h+16){
   line.moveTo(x,y);continue
  }
  line.lineTo(x,y);
  const dist=Math.hypot(p.x-a.x,p.y-a.y);
  traveled+=dist;interval+=dist;
  if(showArrows&&traveled>150){traveled=0;route.arrows.push([x,y,Math.atan2(dy,dx)])}
  if(interval>72&&x>35&&x<w-35&&y>65&&y<h-55&&route.anchors.length<28){
   interval=0;route.anchors.push([x,y])
  }
 }
}
const defaults={colors,primary,type,lineLabel,priority};
export function cartography(cam,city,net,mob,custom=null){
 const {colors,primary,type,lineLabel,priority}=custom||defaults;
 const layer=custom?.layer||document.querySelector('#routes'),over=custom?.over||document.querySelector('#vehicles');
 const ctx=layer.getContext('2d'),ui=over.getContext('2d');
 let w,h,stops=[],markers=[],labels=[],lines={},selected,enabled,visible,frame,records=[],hits=[],lastSlots={},routes=[];
 const sprites=makeSprites(),lanes=laneCache(net);
 const platform=new Map(platforms(net).map(p=>[p.id,p]));
 const hood=custom?city.labels:city.labels.filter(p=>districts.includes(p[2])).sort((a,b)=>districts.indexOf(a[2])-districts.indexOf(b[2]));
 const allStops=Object.values(net.stops).sort((a,b)=>priority(a)-priority(b));
 const scale=document.getElementById('scale');
 // Landmark tags hang from the top of the model instead of its floor.
 const roofs=(city.models||[]).map(m=>{let top=0;for(const f of m.faces)for(const p of f[1])if(p[1]>top&&Math.hypot(p[0]-m.x,p[2]-m.z)<9)top=p[1];return {x:m.x,z:m.z,top}}),crowns=new Map();
 const crown=p=>{
  if(!crowns.has(p)){let best=46,top=1.5;for(const r of roofs){const d=Math.hypot(r.x-p.x,r.z-p.z);if(d<best){best=d;top=r.top+1}}crowns.set(p,top)}
  return crowns.get(p)
 };
 function resize(){
  w=custom?over.clientWidth:innerWidth;h=custom?over.clientHeight:innerHeight;const dpr=Math.min(devicePixelRatio||1,2);
  for(const c of [ctx,ui]){c.canvas.width=w*dpr;c.canvas.height=h*dpr;c.setTransform(dpr,0,0,dpr,0,0)}
 }
 function setDay(trips){
  lines={};
  for(let t of trips){
    (lines[t.k]??=new Set()).add(t.pi);
  }
 }
 function paint(filter,selection,fast=false){
  selected=selection;enabled=filter;visible=new Set([...filter].filter(k=>net.lines[k]));
  const zoom=cam.ppm,compact=touch(),focus=selected?.k;
  frame=Math.round(zoom*100);
  ctx.clearRect(0,0,w,h);ctx.lineJoin='round';ctx.lineCap='round';
  routes=[];
  const rank=k=>k===focus?4:primary.includes(k)?2:0;
  const order=(mob.itinerary?[]:[...visible]).sort((a,b)=>rank(a)-rank(b)||a.localeCompare(b));
  const split=order.length?lanes(visible,zoom):null;
  for(const k of order){
    const l=net.lines[k],main=primary.includes(k);
    const paths=custom&&selected?.pi!=null&&k===focus?[selected.pi]:lines[k]?[...lines[k]]:l.paths;
    // One composite stroke per line keeps overlapping GTFS variants at the same opacity.
    const style=ink(zoom,compact,main,k===focus,!!focus&&focus!==k,order.length);
    const route={...style,k,c:colors[k],line:new Path2D(),arrows:[],anchors:[]};
    for(const id of paths){
      const path=net.paths[id];
      if(!path?.length||custom&&custom.skip(id,path,cam,w,h))continue;
      const arrows=l.op&&(k===focus||k==='A'||k==='B')&&id===paths[0];
      trace(route,split.get(k)?.get(id)||path,cam,style.gap,arrows,w,h)
    }
    routes.push(route)
  }
  function stroke({line,alpha,weight,c},edge){
   ctx.strokeStyle=edge?'#0c2036':c;
   ctx.globalAlpha=alpha*(edge?.86:1)*(zoom>3.1?(edge?0:.19):1);
   ctx.lineWidth=weight+(edge?2.35:0);
   ctx.stroke(line)
  }
  for(const route of routes)if(route.k!==focus)stroke(route,true);
  for(const route of routes){
   if(route.k===focus)stroke(route,true);
   stroke(route,false)
  }
  if(!fast&&zoom>.23&&zoom<3.6){
    for(const {arrows,alpha,c} of routes){
     ctx.globalAlpha=alpha*.94;
     for(const [x,y,a] of arrows){
      if(x<0||y<0||x>w||y>h)continue;
      ctx.save();ctx.translate(x,y);ctx.rotate(a);
      ctx.beginPath();ctx.moveTo(-2.2,-3);ctx.lineTo(1.7,0);ctx.lineTo(-2.2,3);
      ctx.lineWidth=3.7;ctx.strokeStyle=c;ctx.stroke();
      ctx.lineWidth=1.65;ctx.strokeStyle='#101e32';ctx.stroke();ctx.restore()
     }
    }
  }
  ctx.globalAlpha=1;
  if(!mob.itinerary)mob.mapLines(ctx);
  else pathOnMap(ctx,cam,mob.itinerary);
  stops=[];labels=[];
  const allowed=selection?.stopKeys?new Set(selection.stopKeys):null;
  for(let s of mob.itinerary?[]:allStops){
    if(allowed&&!allowed.has(s.id))continue;
    let ks=s.lines.filter(k=>visible.has(k));if(!ks.length)continue;
    const pl=platform.get(s.id),close=zoom>1.5&&pl;
    const p=close?cam.project(pl.x,pl.z,4):cam.project(s.x,s.z,1);
    if(close)p.y-=32;
    if(p.x<-15||p.y<-15||p.x>w+15||p.y>h+15||!p.s)continue;
    const active=selected?.sid===s.id,core=ks.some(k=>primary.includes(k));
    let k=ks.includes(focus)?focus:ks.find(k=>primary.includes(k))||ks[0];
    if(custom&&zoom<.42&&!selected?.explicit&&!active&&!core&&visible.size>12&&k!==focus)continue;
    const r=close?11:active?7:core?(compact?3:3.5)+clamp((zoom-.24)*2,0,2):2.7;
    const same=stops.find(z=>Math.abs(p.x-z.x)<r*2.15&&Math.abs(p.y-z.y)<r*2.15);
    if(same&&!active){same.near.push(s.id);continue}
    const item={x:p.x,y:p.y,sid:s.id,near:[],name:short(s),k,r,key:'S'+s.id};
    stops.push(item);
    const c=colors[k];
    if(close){
      const shape=sprites[type(k)];
      ctx.fillStyle='#182a41';ctx.fillRect(p.x-1,p.y,2,18);
      fillBox(ctx,p.x-12,p.y-12,24,24,8,'#0c182b');
      fillBox(ctx,p.x-10,p.y-10,20,20,6,c);
      if(shape.complete&&shape.naturalWidth)ctx.drawImage(shape,p.x-7,p.y-7,14,14);
      labels.push(item);continue
    }
    if(active)circle(ctx,p.x,p.y,14,c+'27',c,1.5);
    ctx.globalAlpha=focus&&!ks.includes(focus)&&!active?.58:1;
    circle(ctx,p.x,p.y,r+.75,'#0e1e33',c,1);
    circle(ctx,p.x,p.y,r-.8,active?c:'#f0f8ff');
    ctx.globalAlpha=1;
    if(active||custom&&core&&(zoom>.22||visible.size<=6&&/^C[1-5]$/.test(k))||priority(s)<(compact?6:13)||zoom>.45&&core||zoom>1.1||focus&&ks.includes(focus))labels.push(item)
  }
  if(custom&&(!scale||document.getElementById('cityHud').hidden))return;
  const meters=[5,10,20,50,100,200,300,500,1000,2000].find(m=>zoom*m>=50)||2000;
  scale.textContent=meters>=1000?meters/1000+' km':meters+' m';scale.style.width=clamp(meters*zoom,44,140)+'px';
  document.querySelector('#north svg').style.transform='rotate('+cam.state.yaw+'deg)';
  if(!custom)document.querySelector('#flat').textContent=cam.state.tilt<5?'3D':'2D'
 }
 function renderLabels(boxes){
  const compact=touch(),zoom=cam.ppm;
  ui.textAlign='center';ui.textBaseline='middle';
  const names=new Set();
  for(let [x,z,title] of hood){
    if(custom&&zoom<.37&&names.size>=(compact?7:15))break;
    const index=custom?(custom.major.some(p=>p[2]===title)?0:4):districts.indexOf(title);
    if(custom&&zoom<.092&&index)continue;
    if(index>(zoom>.37?35:compact?6:15)||zoom>1.4||names.has(title))continue;
    const pt=cam.project(x,z,24);
    let name=(title==='Alde Zaharra'?'Casco Viejo':title==='Arriaga-Lakua'?'Lakua':title.split(' / ')[0]).toLocaleUpperCase('es');
    let fs=compact?10.5:index===0?14.5:12.5;
    ui.font=font(800,fs);ui.letterSpacing=compact?'1.35px':'2.3px';
    if(!pt.s||pt.x<0||pt.x>w||pt.y<16||pt.y>h-15)continue;
    const width=ui.measureText(name).width+14;
    if(pt.x<width/2||pt.x>w-width/2||blocked(pt.x-width/2,pt.y-13,width,26,boxes))continue;
    boxes.push([pt.x-width/2,pt.y-13,width,26]);names.add(title);
    ui.globalAlpha=index===0?.97:.82;
    fontLabel(ui,name,pt.x,pt.y,'#c1d3e6');
  }
  ui.letterSpacing='0px';ui.globalAlpha=1;
  ui.font=font(700,compact?11.2:12.5);ui.textAlign='center';
  for(let v of labels){
    const {x,y,name}=v;if(names.has(name))continue;
    const width=ui.measureText(name).width+(zoom>1.5?22:10);
    for(let [dx,dy] of [[width*.5+7,0],[-width*.5-7,0],[0,-17],[0,17]]){
      const lx=x+dx,ly=y+dy,b=[lx-width/2,ly-10,width,20];
      if(b[0]<2||b[1]<4||b[0]+width>w-2||ly>h-12||blocked(...b,boxes))continue;
      fontLabel(ui,name,lx,ly,'#f1f6fc');boxes.push(b);names.add(name);
      hits.push({...v,rect:b});break
    }
  }
  if(city.names){
   const compactBoxes=boxes.concat(stops.map(p=>[p.x-p.r-1,p.y-p.r-1,p.r*2+2,p.r*2+2]));
   city.names.draw(ui,w,h,compactBoxes,hits,compact)
  }
 }
 function draw(fleet,occlusion){
  ui.clearRect(0,0,w,h);markers=[];hits=[];let slots={},compact=touch(),close=cam.ppm>1.2;
  let boxes=[...occlusion],dim=selected?.k!=null;
  cam.streetLayer(ui,fleet,colors,enabled,mob.itinerary);
  const all=(mob.itinerary?[]:fleet).filter(v=>enabled.has(v.t.k)).map(v=>({...cam.project(v.x,v.z,close?4:1),v,key:v.t.uid})).filter(m=>m.s&&m.x>-12&&m.y>-12&&m.x<w+12&&m.y<h+12);
  for(let item of all){
    let {x,y,v}=item,k=v.t.k,c=colors[k];
    if(dim&&k!==selected.k)ui.globalAlpha=.6;
    if(close){
      for(const p of sections(v)){
       const z=p.length*.5,dx=Math.sin(p.yaw)*z,dz=Math.cos(p.yaw)*z;
       const a=cam.project(p.x-dx,p.z-dz,3),b=cam.project(p.x+dx,p.z+dz,3);
       if(!a.s||!b.s)continue;
       const length=Math.hypot(b.x-a.x,b.y-a.y),width=(a.s+b.s)*1.32;
       const angle=Math.atan2(b.y-a.y,b.x-a.x);
       const hit=Math.max(9,width*.6);
       for(let i=0;i<length;i+=hit)hits.push({v,key:v.t.uid,rect:[a.x+Math.cos(angle)*i-hit,a.y+Math.sin(angle)*i-hit,hit*2,hit*2]})
      }
    }
    const r=close?3.5:compact?5.4:6.4;
    circle(ui,x,y,r+5,c+'42');circle(ui,x,y,r+1.3,'#0b172a');
    ui.setLineDash([3.5,2]);
    circle(ui,x,y,r,c,'#fff',1.8);ui.setLineDash([]);
    if(v.forecast||(!v.gps&&(v.scheduled||v.estimated))){
      circle(ui,x,y,r+3,'#f9bf4c44','#a25b12',1.8);
      circle(ui,x,y,4,'#f7b347','#112335',1.4);
    }else if(custom&&!v.gps)circle(ui,x,y,2.4,'#ffb238','#112335',1);
    if(v.gps){
      const fix=cam.project(v.t.g.x,v.t.g.z,1);
      const offset=Math.hypot(fix.x-x,fix.y-y);
      if(fix.s&&offset>8){
        circle(ui,fix.x,fix.y,8,'#53efbe45');
        circle(ui,fix.x,fix.y,4.7,'#53efbe','#0d1729',1.8);
        hits.push({key:v.t.uid,v,fix:true,rect:[fix.x-6,fix.y-6,12,12]});
      }else if(offset<=8)circle(ui,x,y,3,'#53efbe','#14253a',1.2)
    }
    ui.globalAlpha=1;markers.push(item)
  }
  const poi=selected?.service;
  if(poi&&!mob.itinerary){
   const {x,y,s}=cam.project(poi.x,poi.z,3);
   if(s&&x>=0&&y>=0&&x<w&&y<h){
    ui.font=font(800,13);ui.textAlign='center';ui.textBaseline='middle';
    const width=Math.ceil(ui.measureText(poi.label).width)+24;
    circle(ui,x,y,14,'#53efbe70');
    circle(ui,x,y,8,'#0e2438','#fff',2);circle(ui,x,y,4,'#67f6ca');
    ui.beginPath();ui.moveTo(x,y-8);ui.lineTo(x,y-25);ui.strokeStyle='#0e2438';ui.lineWidth=3;ui.stroke();
    fillBox(ui,x-width/2,y-46,width,29,9,'#0c2036');
    ui.fillStyle='#8cffe0';ui.fillText(poi.label,x,y-31);
    boxes.push([x-width/2-3,y-49,width+6,63])
   }
  }
  const signals=mob.itinerary?.advice?.hits||(mob.focusSignal?[mob.focusSignal]:mob.signals||[]);
  for(let p of signals){
   const {x,y,s}=cam.project(p.x,p.z,5),focus=mob.focusSignal===p;
   if(!s||x<-20||x>w+20||y<0||y>h+20)continue;
   const event=p.kind==='event',c=event?'#c5aeff':'#ffb879',img=sprites[event?'flag':'warning'];
   const rect=[x-15,y-33,30,34];
   if(!focus&&blocked(...rect,boxes))continue;
   if(focus)circle(ui,x,y,Math.min(135,p.radius*s),c+'18',c+'96',1.25);
   circle(ui,x,y,4.2,c,'#08172c',2);
   circle(ui,x,y-18,15,'#091520');circle(ui,x,y-18,13,c);
   if(img.complete&&img.naturalWidth)ui.drawImage(img,x-8,y-26,16,16);
   boxes.push(rect);if(!mob.itinerary)hits.push({key:'I'+p.id,signal:p,rect})
  }
  if(!custom||custom.landmarks)localMarkers({ui,cam,boxes,hits,selected,route:mob.itinerary,sprites,places:custom?.landmarks,crown});
  const rank=m=>m.key===selected?.uid?-10:dim&&m.v.t.k===selected.k?-4:primary.includes(m.v.t.k)?0:2;
  markers.sort((a,b)=>rank(a)-rank(b)||a.key.localeCompare(b.key));
  const budget=labelBudget(w,h,cam.ppm),counts=new Map(),rest=[],first=[],seen=new Set();
  for(const item of markers){
   const k=item.v.t.k;(seen.has(k)?rest:first).push(item);seen.add(k)
  }
  let used=0;
  for(let {x,y,key,v} of first.concat(rest)){
    let k=v.t.k,c=colors[k],chosen=selected?.uid===key;
    if(!chosen&&(used>=budget.total||(counts.get(k)||0)>=budget.perLine||dim&&k!==selected.k))continue;
    const estBadge=!v.gps&&(v.forecast||v.scheduled||v.estimated);
    const tag=lineLabel(k),small=compact&&!chosen;
    const portrait=!close||cam.ppm<3.7;
    const height=portrait?(small?29:34):24,fs=small?11.5:12.5;
    ui.font=font(800,fs);
    const tw=ui.measureText(tag).width,ww=Math.round(tw)+(portrait?(small?48:58):21);
    const rise=close?54:compact?26:31;
    const slotsFor=[[0,-rise],[0,rise],[ww*.65+4,-rise*.75],[-ww*.65-4,-rise*.75],[ww*.65+4,rise*.75],[-ww*.65-4,rise*.75],[0,-rise-33],[0,rise+33]];
    let winner=-1;
    for(let opt of new Set([lastSlots[key]??0,0,1,2,3,4,5,6,7])){
      const [dx,dy]=slotsFor[opt];
      const rect=[x+dx-ww/2-3,y+dy-height/2-3,ww+6,height+6];
      if(rect[0]<1||rect[1]<1||rect[0]+rect[2]>w-1||rect[1]+rect[3]>h-2||blocked(...rect,boxes))continue;
      if(markers.some(v=>Math.abs(v.x-x-dx)<ww*.5+4&&Math.abs(v.y-y-dy)<height*.5+5))continue;
      winner=opt;break;
    }
    if(winner===-1)continue;
    counts.set(k,(counts.get(k)||0)+1);used++;
    const [dx,dy]=slotsFor[winner],left=Math.round(x+dx-ww/2),top=Math.round(y+dy-height/2),cx=left+ww/2,cy=top+height/2;
    slots[key]=winner;
    if(dim&&!chosen&&selected.k!==k)ui.globalAlpha=.68;
    boxes.push([left-3,top-3,ww+6,height+6]);
    ui.lineWidth=2;ui.strokeStyle=c;ui.beginPath();ui.moveTo(x+dx*6/Math.hypot(dx,dy),y+dy*6/Math.hypot(dx,dy));ui.lineTo(cx,cy);ui.stroke();
    ui.shadowBlur=6;ui.shadowColor='#10344764';ui.shadowOffsetY=3;
    fillBox(ui,left-1.6,top-1.6,ww+3.2,height+3.2,11,chosen?'#f89d22':'#164457');
    ui.shadowBlur=ui.shadowOffsetY=0;
    fillBox(ui,left,top,ww,height,10,'#fffefa');
    const a=portrait?(small?34:42):0;
    if(portrait)ui.drawImage(miniature(v.t),left+.5,cy-(a+7)*.357,a+7,(a+7)*.714);
    fillBox(ui,left+a+3,top+3,ww-a-6,height-6,7,c);
    ui.textAlign='center';ui.textBaseline='middle';ui.fillStyle='#102f41';
    ui.fillText(tag,cx+a/2,cy+.6);
    if(v.gps||estBadge)circle(ui,left+ww-1.5,top+1.5,4.2,v.gps?'#26d99a':'#f49c2c','#112838',1.6);
    ui.globalAlpha=1;
    hits.push({key,rect:[left-4,top-4,ww+8,height+8],v});
  }
  lastSlots=slots;
  const reserved=boxes.concat(markers.map(p=>[p.x-8,p.y-8,16,16]));
  if(!mob.itinerary)mob.draw(ui,reserved,selected);
  // A line without a visible vehicle still needs an identifiable, tappable code.
  ui.font=font(800,12);ui.textAlign='center';ui.textBaseline='middle';
  for(let i=routes.length-1;!close&&i>=0&&used<budget.total;i--){
   const {k,c,anchors}=routes[i];
   if(counts.has(k)||dim&&k!==selected.k||!anchors.length)continue;
   const code=lineLabel(k),width=Math.ceil(ui.measureText(code).width)+19;
   if(width>108)continue;
   for(let j=0;j<anchors.length;j++){
    const [x,y]=anchors[(Math.floor(anchors.length/2)+j)%anchors.length];
    const rect=[x-width/2-5,y-17,width+10,34];
    if(blocked(...rect,reserved)||stops.some(p=>Math.abs(p.x-x)<width/2+6&&Math.abs(p.y-y)<17))continue;
    fillBox(ui,x-width/2-2,y-11,width+4,26,10,'#123b5380');
    fillBox(ui,x-width/2-2,y-13,width+4,26,10,'#174457');
    fillBox(ui,x-width/2-1,y-12,width+2,24,9,'#fffefa');
    fillBox(ui,x-width/2+2,y-8,5,16,2.5,c);
    ui.fillStyle='#153f53';ui.fillText(code,x+3.5,y+.5);
    reserved.push(rect);hits.push({key:'R'+k,route:k,rect});used++;break
   }
  }
  renderLabels(reserved);
 }
 function hit(x,y,wide=false,byRoute=false){
   const over=hits.filter(v=>blocked(x,y,0,0,[v.rect])),b=over.find(v=>!v.street),named=over.find(v=>v.street);
   if(b?.route||b?.v||b?.spot||b?.signal)return b;
   if(mob.itinerary)return null;
   const mobHit=mob.hit(x,y);if(mobHit)return mobHit;
   if(b)return b;
   let best=wide?23:13,ans;
   for(let p of [...markers,...stops]){
    const d=Math.hypot(x-p.x,y-p.y);
    if(d<best){best=d;ans=p}
   }
   if(ans)return ans;
   if(named&&!selected?.uid)return named;
   if(!byRoute||selected?.uid||selected?.service)return ans;
   // Picking is a tap-only operation. Paths use CSS pixels, even on Retina screens.
   ctx.save();ctx.resetTransform();
   for(const width of [0,wide?15:8]){
    for(let i=routes.length-1;i>=0;i--){
     const r=routes[i];ctx.lineWidth=width||r.weight;
     if(ctx.isPointInStroke(r.line,x,y)){ctx.restore();return {route:r.k}}
    }
   }
   ctx.restore();return null
 }
 return {resize,paint,draw,hit,setDay}
}
