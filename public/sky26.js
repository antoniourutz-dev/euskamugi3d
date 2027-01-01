import {gpsMotion} from './gps-motion.js';
import {cameraDistance,chase,viewAngle} from './bizi-tour.js';
import {localGeometry} from './geometry27.js';
import {atHome,homeView,urbanLayout,smallView} from './city-view.js';
import {positionPin} from './map-position.js';
import {neutral,frameOffset,orbit} from './follow-view.js';
import {mapGestures} from './map-gestures.js';
import {tripOverlay} from './trip29.js';
import {placePins} from './pins28.js';
import {prepareCity,landmarks3D} from './architecture.js';
import {monuments} from './monuments.js';
import {addUrban} from './urban.js';
import {streetNames,loadStreetNames} from './street-names.js';
import {cameraSystem} from './city.js';
import {cartography} from './overlay.js';
import {sunlight} from './context.js';
import {local} from './realtime.js';
import {townCentre,highlights} from './territory.js';
import {townPoints,areaBoxes} from './metropolitan.js';
import {regionNet,coreLine,livery} from './network27.js';
import {along,project} from './network.js';

function localModel(city,c,origin){
 const {x:ox,z:oz}=origin;
 if(c!=='vg'&&!city.absolute){
  for(const k of ['b','r','a']){
   let X=0,Z=0;
   for(const p of city[k]){
    X+=p[1];Z+=p[2];p[1]=X;p[2]=Z;
    for(let i=3;i<p.length;i++)p[i]+=p[i-2]
   }
  }
 }
 city.origin={x:ox,z:oz};localGeometry(city,origin);
 if(c==='vg')prepareCity(city);else city.models=[];
 if(areaBoxes[c]){
  const [w,s,e,n]=areaBoxes[c],[x0,z0]=project(w,n),[x1,z1]=project(e,s);
  city.bounds=[x0-ox,z0-oz,x1-ox,z1-oz];
  const [a,b,d,f]=c==='bi'?[-3.43,42.96,-2.81,43.48]:[-2.4,42.99,-1.7,43.41];
  const [l,t]=project(a,f),[r,h]=project(d,b);
  city.travelBounds=[Math.min(l,x0)-ox,Math.min(t,z0)-oz,Math.max(r,x1)-ox,Math.max(h,z1)-oz];
  city.models=landmarks3D(c,origin);
  // Only replace the generic building whose centroid matches the custom model.
  const replace=city.models.filter(m=>!['San Mamés','Anoeta'].includes(m.id));
  city.b=city.b.filter(p=>{
   for(const m of replace){
    if(Math.abs(m.x-p[1])>200||Math.abs(m.z-p[2])>200)continue;
    let x=Infinity,z=x,X=-x,Z=X;
    for(let i=1;i<p.length;i+=2){x=Math.min(x,p[i]);z=Math.min(z,p[i+1]);X=Math.max(X,p[i]);Z=Math.max(Z,p[i+1])}
    if(Math.abs((x+X)/2-m.x)<2&&Math.abs((z+Z)/2-m.z)<2)return false
   }
   return true
  });
  city.models.push(...monuments(c,city,origin));
  addUrban(city,city.extra,origin)
 }
 city.labels=townPoints(c).map(p=>[p.x,p.z,p.name.split(' · ')[0]])
  .concat(city.labels).map(([x,z,n])=>[x-ox,z-oz,n])
}

export function skyView(c,city,select){
 const origin=c==='vg'?{x:0,z:0}:townCentre(c);
 localModel(city,c,origin);
 const ground=document.getElementById('ground'),canvas=document.getElementById('fleetCanvas'),layer=document.getElementById('trackCanvas');
 const cam=cameraSystem(ground,city,{day:local().day,lines:{},stops:{},patterns:[],paths:[]},()=>draw(true)),ctrl=new AbortController();
 loadStreetNames(c).then(names=>{if(names&&!ctrl.signal.aborted){city.names=streetNames(cam,names,origin);draw(true)}});
 const mixed={
  mapLines(){},
  hit(x,y){const place=frame.mobility&&pins?.hit(x,y);return place?{place}:null},
  draw(ctx,boxes){
   if(!frame.mobility)return;
   pins??=placePins(cam,canvas,layer,origin,city,()=>{if(!ctrl.signal.aborted)draw()});
   pins.render(frame.mobility,W,H,boxes)
  }
 };
 // Don't leave the previous city's labels visible while the next timetable loads.
 layer.width=canvas.width=1;
 const locationDot=positionPin(ground.parentElement);
 let pins,trip,myPosition,layout,initialView;
 const relative=p=>({x:p.x-origin.x,z:p.z-origin.z});
 const places=highlights.filter(p=>p.c===c).map(p=>{
  const id=p.name.includes('Intermodal')||p.name.includes('autobuses')?'coach':p.name.includes('tren')?'rail':p.name.startsWith('Aeropuerto')?'air':'';
  return {...p,...relative(p),id:id||p.name,hub:!!id,short:({coach:'Est. de autobuses',rail:'Est. de tren',air:'Aeropuerto'})[id]||p.name.split(' · ')[0],ico:({coach:'bus',rail:'rail',air:'plane'})[id]||p.ico||'pin',point:p}
 });
 let net,reference,chart,colors={},enabled=new Set(),choice,frame={},W,H,dirty=true,wasMoving=false,raf,last=0,lightMinute;
 let resizePending=false;
 const motion=gpsMotion();
 let rawTracked=[],wasInterpolating=false;
 let follow,suspended=false,tracked=[],visibleKey='',frameTime=0;
 function network(source){
  net=regionNet(source,origin);
  const primary=Object.keys(net.lines).filter(coreLine);
  colors=Object.fromEntries(Object.values(net.lines).map(l=>[l.k,l.color]));
  const bounds=net.paths.map(path=>{
   let x=Infinity,z=x,X=-x,Z=X;
   for(const [a,b] of path){x=Math.min(a,x);z=Math.min(b,z);X=Math.max(a,X);Z=Math.max(b,Z)}
   return [x,z,X,Z]
  });
  const skip=id=>{
   const [x,z,X,Z]=bounds[id],s=cam.state,r=s.dist*(1.15+W/H);
   return X<s.x-r||Z<s.z-r||x>s.x+r||z>s.z+r
  };
  cam.network(net);
  chart=cartography(cam,city,net,mixed,{colors,layer,over:canvas,primary,skip,landmarks:places,
   major:city.labels.slice(0,townPoints(c).length),type:k=>net.lines[k].mode,lineLabel:k=>k,priority:s=>s.lines.some(coreLine)?20:40});
  reference=source;chart.resize();dirty=true
 }
 function drawEndpoints(points){
  const ctx=canvas.getContext('2d');
  ctx.save();ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 14px Manrope, sans-serif';
  points.forEach((point,i)=>{
   if(!point)return;
   const p=relative(point),{x,y,s}=cam.project(p.x,p.z,1);
   if(!s)return;
   ctx.strokeStyle='#0c2032';ctx.lineWidth=2.5;
   ctx.fillStyle=i?'#c5a5ff':'#53efbe';
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-9,y-12);
   ctx.arc(x,y-23,14,2.27,.87);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.fillStyle='#0c2032';ctx.fillText(i?'B':'A',x,y-22)
  });
  ctx.restore()
 }
 function render(t){
  if(document.getElementById('zones')?.classList.contains('exploring')){raf=requestAnimationFrame(render);return}
  raf=0;
  if(!W||!H)return;
  // Changing the WebGL drawing buffer clears it. Resize and draw together,
  // especially as the mobile sheet opens and closes over the map.
  if(resizePending){
   resizePending=false;
   chart?.resize();cam.resize(W,H);cam.update();
   if(!chart&&!frame.journey){canvas.width=W;canvas.height=H}
  }
  const dt=Math.min(.05,(t-last)/1000);last=t;
  tracked=motion.sample(rawTracked);
  const inMotion=tracked.some(v=>v.animating);
  for(const v of tracked){
   if(v.raw.uid===follow&&!suspended){const {x,z}=chase(v);cam.move({x,z})}
  }
  if(frame.journey&&trip?.playing&&trip.step(dt))center();
  const moving=cam.animate(dt,!!follow&&!suspended),change=dirty||moving||wasMoving;
  wasMoving=moving;
  const close=cam.state.dist<2050;
  if(change||close||inMotion||wasInterpolating)cam.render(tracked,colors,change,!!follow&&!suspended,enabled,null);
  if(frame.journey){
   trip.paint(frame.vehicles,W,H)
  }else if(chart&&frame.net){
   if(change)chart.paint(enabled,choice,moving);
   chart.draw(tracked,layout.clips)
  }else{
   canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
   layer.getContext('2d').clearRect(0,0,layer.width,layer.height);
   if(frame.mobility){
    pins??=placePins(cam,canvas,layer,origin,city,()=>{if(!ctrl.signal.aborted)draw()});
    pins.render(frame.mobility,W,H)
   }
  }
  if(frame.pins)drawEndpoints(frame.pins);
  locationDot.paint(cam,myPosition,W,H);
  dirty=false;frameTime=t;wasInterpolating=inMotion;
  if(moving||inMotion||trip?.playing||close&&cam.state.dist<485)raf=requestAnimationFrame(loop)
 }
 function loop(t){
  const hz=trip?.playing||follow||cam.state.dist<950?30:cam.state.dist<2600?15:7;
  if(!dirty&&!wasMoving&&t-frameTime<1000/hz-1){
   raf=requestAnimationFrame(loop);return
  }
  render(t)
 }
 function draw(base=false){dirty||=base;if(!raf)raf=requestAnimationFrame(render)}
 const tracking=()=>!!follow&&!suspended;
 const center=(snap=false)=>{
  if(follow){
   suspended=false;cam.move({...neutral,...layout.offset});draw(true);return
  }
  if(frame.journey){
   trip.choose(null);
   const {a,b,o}=frame.journey;
   fit([[a.x,a.z],[b.x,b.z],...o.legs.flatMap(l=>l.points)]);return
  }
  suspended=true;
  initialView=homeView(c,W,H,layout.left,layout.sim);
  cam.move({...neutral,...initialView,...layout.offset},snap);draw(true)
 };
 function relayout(){
  if(!W||!H||frame.journey)return;
  layout=urbanLayout(W,H);cam.move(layout.offset);draw(true)
 }
 function resize(){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  resizePending||=W!==width||H!==height;
  W=width;H=height;if(!W||!H)return;
  layout=urbanLayout(W,H);
  if(frame.journey){if(!trip?.playing)center()}
  else if(!follow&&atHome(cam.target,initialView))center(true);
  else cam.move(layout.offset);
  draw(true)
 }
 const zoom=f=>{cam.zoom(f);draw(true)},focus=(p,dist)=>{
  if(trip){trip.stop();}
  suspended=false;layout=urbanLayout(W,H);
  const v=tracked.find(v=>p.uid&&v.raw.uid===p.uid);
  const pose=v?chase(v):relative(p);
  cam.move({...neutral,...layout.offset,...pose,...(v?{yaw:pose.yaw+viewAngle(v.t,W,H)}:p.times?{yaw:-25}:{}),dist:dist||(v?cameraDistance(v.t,W,H)*(smallView(W,H)?1.35:1.04):p.times?(smallView(W,H)?94:72):1150),tilt:p.uid?56:p.times?53:46},!!p.accuracy);draw(true)
 };
 function fit(points){
  if(!points.length)return;
  suspended=true;
  let x=Infinity,z=x,X=-x,Z=X;
  for(const [a,b] of points){x=Math.min(a,x);z=Math.min(b,z);X=Math.max(a,X);Z=Math.max(b,Z)}
  const tripView=!!frame.journey;
  const tilt=tripView?(Math.max(X-x,Z-z)>7000?24:39):16;
  const dist=Math.max(tripView?330:850,1.63*(Z-z)*H/Math.max(H-140,H*.52),1.57*(X-x)*H/Math.max(W-95-(smallView(W,H)?0:layout.left),100));
  cam.move({...neutral,x:(x+X)*.5-origin.x,z:(z+Z)*.5-origin.z,dist,tilt,yaw:0,...(tripView?{ox:-12,oy:H<350?15:7}:layout.offset)});draw(true)
 }
 window.addEventListener('maplighting',()=>draw(true),{signal:ctrl.signal});
 resize();center(true);
 const listen=(name,f)=>canvas.addEventListener(name,f,{signal:ctrl.signal,passive:false});
 listen('contextmenu',e=>e.preventDefault());
 listen('wheel',e=>{
  e.preventDefault();
  if(e.shiftKey)cam.move({tilt:cam.target.tilt+e.deltaY*.08});
  else{
   const delta=e.deltaY*(e.deltaMode===1?.04:e.deltaMode===2?.35:.0017);
   cam.zoom(Math.exp(Math.max(-.35,Math.min(.35,delta))),tracking()?undefined:e.offsetX,e.offsetY)
  }
  draw(true)
 });
 mapGestures(canvas,cam,{
  signal:ctrl.signal,tracking,draw:()=>draw(true),
  start(){if(trip?.playing){trip.stop();}},
  tap(x,y,touch){

   if(frame.choosePoint){
    const p=cam.groundAt(x,y);
    frame.choosePoint(p.x+origin.x,p.z+origin.z);return
   }
   if(frame.journey){const l=trip.hit(x,y);if(l)showLeg(l);return}
   const h=frame.net?chart?.hit(x,y,touch,true):mixed.hit(x,y);
   if(h?.street){const p=cam.groundAt(x,y);select({x:p.x+origin.x,z:p.z+origin.z,c,name:h.street.name,sub:h.street.other||'Calle',spot:'street'});return}
   if(h?.route){select({routeCode:h.route});return}
   if(h?.place){select(h.place);return}
   if(h?.spot){const place=places.find(t=>t.id===h.spot);if(place)select({...place.point,spot:place.id});return}
   const p=h?.v?.raw||(h?.sid&&frame.stops?.find(s=>s.key===h.sid));
   if(p)select(p)
  }
 });
 function navigate(e){
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select,textarea'))return;
  const v={ArrowUp:[0,-80],ArrowDown:[0,80],ArrowLeft:[-80,0],ArrowRight:[80,0]}[e.key];
  if(v){
   e.preventDefault();
   if(tracking())frameOffset(cam,-v[0]*.5,-v[1]*.5,W,H);else cam.shift(...v);
   draw(true)
  }else{
   const key=e.key.toLowerCase();
   if(key==='home')center();
   else if(['q','e','z','x'].includes(key))orbit(cam,key==='q'?-30:key==='e'?30:0,key==='z'?33:key==='x'?-33:0);
   else if(['+','=','-'].includes(key))zoom(key==='-'?1.25:.8);
   else return;
   e.preventDefault();draw(true)
  }
 }
 listen('keydown',navigate);
 document.getElementById('right').addEventListener('keydown',navigate,{signal:ctrl.signal});
 function showLeg(l){trip.choose(l);fit(l.points)}
 return {ready:cam.ready,resize,layout:relayout,focus,zoom,center,fit,leg:showLeg,
  pose(){
   const {x,z,dist,tilt,yaw}=cam.target;
   return {x:x+origin.x,z:z+origin.z,scale:dist*2*Math.tan(39*Math.PI/360)/H,tilt,yaw}
  },
  restore({x,z,scale,yaw=0,tilt=40}){
   cam.move({...neutral,...layout.offset,...relative({x,z}),dist:scale*H/(2*Math.tan(39*Math.PI/360)),yaw,tilt},true);
   draw(true)
  },
  locate(p){
   if(!p)return false;
   const {x,z}=relative(p),[w,n,e,s]=city.travelBounds||[-7160,-4840,5700,5900];
   if(x<w||x>e||z<n||z>s){myPosition=null;draw(true);return false}
   myPosition={x,z,accuracy:p.accuracy};draw(true);return true
  },
  north(){cam.move({yaw:Math.round(cam.target.yaw/360)*360});draw(true)},
  turn(degrees=30){cam.move({yaw:cam.target.yaw+degrees});draw(true)},
  layers(mobility,weather){
   frame={...frame,mobility,weather};
   const now=local();
   cam.light(sunlight(weather,now.day,now.time));draw(true)
  },
  paint(data){
   const previous=frame;frame=data;
   const now=local();
   const minute=Math.floor(now.time/60);
   if(minute!==lightMinute||data.weather!==previous.weather){lightMinute=minute;cam.light(sunlight(data.weather,now.day,now.time));dirty=true}
   if(data.journey){
    if(!previous.journey){

     const ctx=layer.getContext('2d');
     ctx.save();ctx.resetTransform();ctx.clearRect(0,0,layer.width,layer.height);ctx.restore();
     tracked=[];rawTracked=[];motion.reset();follow=null;enabled=new Set();choice=null;visibleKey='';
    }
    trip??=tripOverlay(cam,canvas,origin);
    trip.set(data.journey);
    return draw(true)
   }
   if(previous.journey){trip?.stop();trip=null;dirty=true}
   if(data.pins!==previous.pins||previous.mobility!==data.mobility)dirty=true;
   if(data.net&&reference!==data.net){motion.reset();network(data.net)}
   if(!data.net){tracked=[];rawTracked=[];motion.reset();follow=null;return draw(true)}
   if(follow!==data.follow){layout=urbanLayout(W,H);cam.move({...neutral,...layout.offset});suspended=false;follow=data.follow}
   const service=data.choice?.service;
   choice=service?{...data.choice,service:{...service,...relative(service)}}:data.choice;
   const key=JSON.stringify([data.enabled,choice]);
   if(key!==visibleKey){visibleKey=key;enabled=new Set(data.enabled);dirty=true}

   rawTracked=data.vehicles.filter(v=>net.paths[v.pi]).map(v=>{
    const pos=relative(v);
    return {raw:v,uid:v.uid,stamp:v.stamp,provider:v.provider,gpsSpeed:v.gpsSpeed,gpsStopped:v.gpsStopped,waiting:v.waiting,mode:v.mode,pi:v.pi,...pos,d:v.d,yaw:along(net.paths[v.pi],v.d).yaw,gps:v.gps,t:{section:['metro_bilbao','euskotren'].includes(net.lines[v.k].operator)&&net.lines[v.k].mode==='rail',guideStop:v.d,op:net.lines[v.k].op,operator:net.lines[v.k].operator,mode:v.mode||net.lines[v.k].mode,k:v.k,label:v.k,path:net.paths[v.pi],dest:v.dest,uid:v.uid,g:v.gps?pos:null,livery:livery[v.op]}}
   });
   if(previous.vehicles!==data.vehicles)dirty=true;
   draw()
  },
  dispose(){locationDot.remove();layer.width=canvas.width=1;ctrl.abort();cancelAnimationFrame(raf);cam.dispose();ground.style.filter=''}
 }
}
