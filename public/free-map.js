import {mapGestures,translateView} from './map-gestures.js';
import {clamp} from './network.js';
import {groupStops} from './stops-map.js';
import {positionLayer} from './map-position.js';
import {icon} from './icons.js';
import {operatorName} from './zone-data.js';

const ll=p=>[42.85-p.z/111100,p.x/81740-2.675];
const radians=a=>a*Math.PI/180;
// Coordinates are pixels at Leaflet zoom 18. dist is the world span of 1000 screen pixels.
export function planeCamera(origin,size,zoom){
 const state={...origin,yaw:0,dist:1000*2**(18-zoom)};
 function move(change){
  Object.assign(state,change);
  state.dist=clamp(state.dist,1000,1000*2**14);
  state.z=clamp(state.z,0,256*2**18)
 }
 function groundAt(x,y){
  const u=(x-size.w/2)*state.dist/1000,v=(y-size.h/2)*state.dist/1000;
  const a=radians(state.yaw);
  return {x:state.x+u*Math.cos(a)+v*Math.sin(a),z:state.z+v*Math.cos(a)-u*Math.sin(a)}
 }
 function project({x,z}){
  const u=(x-state.x)*1000/state.dist,v=(z-state.z)*1000/state.dist;
  const a=radians(state.yaw);
  return {x:size.w/2+u*Math.cos(a)-v*Math.sin(a),y:size.h/2+u*Math.sin(a)+v*Math.cos(a)}
 }
 return {state,target:state,move,groundAt,project,shift(dx,dy){move(groundAt(size.w/2+dx,size.h/2+dy))}}
}

export function freeMap(root,L,place,range,onPick){
 const button=(id,name,img)=>'<button data-nav="'+id+'" aria-label="'+name+'" title="'+name+'">'+img+'</button>';
 root.innerHTML='<div class="fm-frame" tabindex="0" role="region" aria-label="Mapa de paradas. Flechas para desplazar, Q y E para girar, más y menos para ampliar o alejar.">'+
  '<div class="fm-base" aria-hidden="true"></div><div class="fm-pins"></div></div>'+
  '<div class="fm-controls"><div>'+button('left','Girar a la izquierda',icon('leftTurn',20))+
  button('north','Orientar al norte','<b>N</b><span>▲</span>')+button('right','Girar a la derecha',icon('rightTurn',20))+'</div><div>'+
  button('in','Acercar',icon('plus',20))+button('out','Alejar',icon('minus',20))+'</div>'+
  button('back',place.gps?'Volver a mi ubicación':'Centrar la zona',icon('locate',20)+' Recentrar')+'</div>'+
  '<div class="fm-pick" hidden></div><a class="fm-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>'+
  '<span class="fm-error" role="status" hidden>Falta parte del mapa. Puedes consultar los horarios.</span>';
 const get=s=>root.querySelector(s),frame=get('.fm-frame'),base=get('.fm-base'),pins=get('.fm-pins'),pick=get('.fm-pick');
 const arrow=get('[data-nav=north] span');
 const ctrl=new AbortController(),{signal}=ctrl;
 const size={w:frame.clientWidth,h:frame.clientHeight};
 const map=L.map(base,{minZoom:4,maxZoom:18,zoomSnap:0,zoomControl:false,attributionControl:false,
  scrollWheelZoom:false,dragging:false,touchZoom:false,boxZoom:false,keyboard:false,doubleClickZoom:false,
  zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,trackResize:false});
 function world(p){
  const q=map.project(ll(p),18);
  return {x:q.x,z:q.y}
 }
 const center=world(place),zoom=place.gps?Math.min(16,Math.max(14,16-Math.ceil(Math.log2(place.accuracy/110)))):range>1000?14:15;
 const cam=planeCamera(center,size,zoom),s=cam.state,home={...s};
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,referrerPolicy:'origin'});
 tiles.once('tileerror',()=>{get('.fm-error').hidden=false});
 let stops=[],selected,coords=new Map(),painted,timer;
 // Keep labels and touch targets upright. A new timetable never moves the camera.
 function updatePins(){
  const groups=groupStops(stops,p=>cam.project(coords.get(p)),size.w,size.h,44);
  const items=[];
  for(const g of groups){
   const list=g.stops,p=list[0],many=list.length>1;
   const b=document.createElement('button');
   b.className='fm-stop'+(many?' fm-group':'')+(list.some(x=>x.key===selected)?' fm-chosen':'');
   b.title=many?list.length+' paradas en esta zona':p.name+' · '+operatorName(p.op);
   b.setAttribute('aria-label',b.title);
   b.style.transform='translate3d('+g.x+'px,'+g.y+'px,0)';
   b.innerHTML=many?'<span>'+list.length+'</span>':icon('bus',16);
   b.onclick=()=>{
    if(!many)return onPick(p.key);
    if(s.dist>2000&&list.some(x=>Math.hypot(x.x-p.x,x.z-p.z)>15)){
     cam.move({...coords.get(p),dist:s.dist/4});draw();return
    }
    pick.replaceChildren();
    for(const item of list){
     const choice=document.createElement('button');
     choice.textContent=item.name+' · '+operatorName(item.op);
     choice.onclick=()=>onPick(item.key);pick.append(choice)
    }
    pick.hidden=false;pick.firstChild.focus({preventScroll:true})
   };
   items.push(b)
  }
  pins.replaceChildren(...items)
 }
 // Commit the raster viewport only at rest or after a large change. During the gesture
 // the cached tiles follow the exact same transform as the stop layer.
 function commit(){
  clearTimeout(timer);
  const a=radians(s.yaw),c=Math.abs(Math.cos(a)),d=Math.abs(Math.sin(a));
  base.style.width=Math.ceil(size.w*c+size.h*d+160)+'px';
  base.style.height=Math.ceil(size.h*c+size.w*d+160)+'px';
  base.style.transform='translate(-50%,-50%) rotate('+s.yaw+'deg)';
  map.invalidateSize({pan:false,animate:false});
  map.setView(map.unproject([s.x,s.z],18),18-Math.log2(s.dist/1000),{animate:false});
  painted={...s};pins.style.transform='';updatePins()
 }
 function draw(){
  pick.hidden=true;
  arrow.style.transform='rotate('+s.yaw+'deg)';
  const {x,y}=cam.project(painted),dx=x-size.w/2,dy=y-size.h/2,k=painted.dist/s.dist;
  const offset='translate('+dx+'px,'+dy+'px) ';
  base.style.transform='translate(-50%,-50%) '+offset+'rotate('+s.yaw+'deg) scale('+k+')';
  pins.style.transform=offset+'rotate('+(s.yaw-painted.yaw)+'deg) scale('+k+')';
  clearTimeout(timer);
  if(k<.82||k>1.35||Math.abs(s.yaw-painted.yaw)>9||Math.hypot(dx,dy)>88)commit();
  else timer=setTimeout(commit,95)
 }
 commit();tiles.addTo(map);
 L.circle(ll(place),{radius:range,color:'#1c6085',weight:2,fillOpacity:.05,interactive:false}).addTo(map);
 if(place.gps)positionLayer(map,L)(place);
 else if(place.service)L.circleMarker(ll(place),{color:'#0d2438',fillColor:'#53efbe',weight:4,fillOpacity:1,radius:10,interactive:false}).addTo(map);
 else L.circleMarker(ll(place),{color:'white',fillColor:'#1669bd',weight:3,fillOpacity:1,radius:8,interactive:false}).addTo(map);
 mapGestures(frame,cam,{signal,tracking:()=>false,draw,start(){pick.hidden=true;frame.focus({preventScroll:true})},
  tap(x,y){
   const r=frame.getBoundingClientRect();
   const b=document.elementFromPoint(x+r.left,y+r.top)?.closest('.fm-stop');
   if(b&&pins.contains(b))b.click()
  }
 });
 function navigate(key){
  if(key==='north')cam.move({yaw:0});
  else if(key==='back')cam.move({...home,yaw:s.yaw});
  else if(key==='left'||key==='right')cam.move({yaw:s.yaw+(key==='right'?30:-30)});
  else if(key==='in'||key==='out')cam.move({dist:s.dist*(key==='in'?.5:2)});
  else return;
  draw()
 }
 get('.fm-controls').onclick=e=>navigate(e.target.closest('[data-nav]')?.dataset.nav);
 frame.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  const dir={ArrowUp:[0,-80],ArrowDown:[0,80],ArrowLeft:[-80,0],ArrowRight:[80,0]}[e.key];
  const key={q:'left',e:'right',n:'north',home:'back','+':'in','=':'in','-':'out'}[e.key.toLowerCase()];
  if(!dir&&!key)return;
  e.preventDefault();
  if(dir){cam.shift(...dir);draw()}else navigate(key)
 },{signal});
 frame.addEventListener('wheel',e=>{
  e.preventDefault();
  const r=frame.getBoundingClientRect(),at=[e.clientX-r.left,e.clientY-r.top];
  translateView(cam,at,at,Math.exp(clamp(e.deltaY*(e.deltaMode?.04:.002),-.6,.6)));draw()
 },{passive:false,signal});
 const observer=new ResizeObserver(()=>{
  size.w=frame.clientWidth;size.h=frame.clientHeight;commit()
 });
 observer.observe(frame);
 frame.focus({preventScroll:true});
 return {
  update(items,key){
   if(stops===items&&selected===key)return;
   selected=key;stops=items;coords=new Map(stops.map(p=>[p,world(p)]));commit()
  },
  dismiss(){if(pick.hidden)return false;pick.hidden=true;frame.focus({preventScroll:true});return true},
  dispose(){clearTimeout(timer);ctrl.abort();observer.disconnect();map.remove();root.replaceChildren()}
 }
}
