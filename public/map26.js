import {gpsMotion,advanceEstimated} from './gps-motion.js';
import {isDisplayable} from './live-status.js';
import {miniature} from './bizi-fleet.js';
import {positionLayer,positionZoom,locationPreview,imprecise,mapImprecise} from './map-position.js';
import {urbanLayout,zoomAtScale,metresPerPixel} from './city-view.js';
import {project,clamp} from './network.js';
import {leafletFollow} from './follow-view.js';
import {landscape} from './relief29.js';
import {arrange} from './pins28.js';
import './lib/leaflet.js';
import {cities} from './planner-scope.js';
import {codes,townCentre,town} from './territory.js';
import {unpackPath} from './tracking.js';
import {esc} from './directory.js';
import {icon} from './icons.js';
const L=window.L;
import {sceneData} from './geometry27.js';
import {urbanData} from './urban.js';
import {streetData} from './street-data.js';
import {lineColor} from './network27.js';
export const tint=l=>l.color||(l.k&&l.op&&!l.regional?lineColor(l.op,l.k):l.kind==='walk'?'#dceef6':l.regional?'#ffbf6b':l.type==='rail'||l.mode==='rail'?'#c3a9ff':l.type==='tram'||l.mode==='tram'?'#5adbbf':l.op==='dbus'?'#63e1c4':'#6dcaff');
const ll=p=>Array.isArray(p)?[42.85-p[1]/111100,p[0]/81740-2.675]:[42.85-p.z/111100,p.x/81740-2.675];
const pin=(html,width=30,height=30)=>L.divIcon({className:'tag26',html,iconSize:[width,height],iconAnchor:[width/2,height/2]});
const A='#53efbe',B='#c5a5ff';
export function chart({select,pick,chooseCity,switchCity,show2d}){
 const map=L.map('land',{zoomControl:false,preferCanvas:true,zoomSnap:.25,minZoom:6,maxZoom:18,attributionControl:true});
 map.attributionControl.setPrefix(false);
 const attr='© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
 map.attributionControl.addAttribution(attr);
 const base=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{referrerPolicy:'origin',maxZoom:18,updateWhenIdle:true,keepBuffer:1}).addTo(map);
 let errors=0;
 base.on('tileerror',async()=>{
  if(++errors!==3)return;
  try{
   const atlas=await (await fetch('/data/atlas25.json')).json();
   map.createPane('vectors').style.zIndex='190';
   for(const [k,col,w] of [['roads','#35485d',1.4],['coast','#4281a0',2.4]]){
    L.polyline(atlas[k].map(a=>unpackPath(a).map(ll)),{color:col,weight:w,pane:'vectors',interactive:false,renderer:L.canvas({pane:'vectors'})}).addTo(map)
   }
  }catch{}
 });
 const route=L.layerGroup().addTo(map),markers=L.layerGroup().addTo(map),floats=L.layerGroup().addTo(map),moving=new Map();
 let offset={ox:0,oy:0};
 const motion=gpsMotion({duration:15});let motionFrame=0,motionRows=[],motionFollow;
 // A hidden Leaflet pane can retain the dimensions from before a phone rotation.
 // Measure the visible element before computing offsets, even on the first setView.
 function layout2D(){
  const el=map.getContainer(),w=el.clientWidth,h=el.clientHeight;
  if(!w||!h)return;
  const cached=map.getSize();
  if(w!==cached.x||h!==cached.y)map.invalidateSize({animate:false});
  offset=urbanLayout(w,h).offset
 }
 map.once('load',()=>map.invalidateSize({animate:false}));
 const tracker=leafletFollow(map,()=>offset),pinPosition=positionLayer(map,L,p=>locationPreview(p,!!frame.follow));
 let here,all,view,scene,trip,requested=0,c,frame={vehicles:[],stops:[]};
 map.on('click',e=>pick(e.latlng));
 function extent(points,zoom=16){
  if(!points.length)return;
  const {x:w,y:h}=map.getSize(),compact=w<550;
  const overview=points.length===3&&points.every(p=>p.name);
  const left=!(document.getElementById("cityHud").hidden||compact)?document.getElementById("side").offsetWidth:0;
  const m=h<155?48:h<240&&compact?72:88;
  map.fitBounds(points.map(ll),{maxZoom:zoom,paddingTopLeft:[overview?60:34+left,m],paddingBottomRight:[overview?136:76,h>240?44:28],animate:false})
 }
 function clear(){
  motion.reset();cancelAnimationFrame(motionFrame);motionFrame=0;motionRows=[];tracker.reset();route.clearLayers();markers.clearLayers();floats.clearLayers();moving.clear();map.closePopup();all=null;view=null
 }
 function showPins(a,b){
  clear();
  for(const [p,key,color] of [[a,'A',A],[b,'B',B]])if(p){
   L.marker(ll(p),{icon:pin(`<div class="pin26" style="--tint:${color}">${key}</div>`),title:p.name,zIndexOffset:200}).addTo(markers).bindPopup(esc(p.name))
  }
 }
 function overview(a,b){
  trip=null;$('chart').classList.remove('isTrip');
  showPins(a,b);
  const pts=cities.map(townCentre);
  for(const p of pts)if(![a?.c,b?.c].includes(p.c)){
   const txt=codes[p.c];
   L.marker(ll(p),{icon:pin(`<div class="place26">${txt}</div>`,txt.length*9+35,32),title:'Elegir '+txt}).addTo(markers).on('click',()=>chooseCity(p.c))
  }
  all=a&&b?[a,b]:pts;extent(all,15)
 }
 // In-city planning reuses the loaded model and its projected coordinates.
 // Never render the regional overview or reload city data between point picks.
 function localOverview(city,a,b,net,reframe=true){
  trip=null;$('chart').classList.remove('isTrip');$('dim').hidden=true;
  const pins=[a,b],points=pins.filter(Boolean);
  frame={net,pins,enabled:[],choice:{},vehicles:[],stops:[],choosePoint(x,z){
   const [lat,lng]=ll([x,z]);pick({lat,lng})
  }};
  if(scene)scene.paint(frame);
  else{
   c=city;map.invalidateSize({pan:false});showPins(a,b);all=points
  }
  if(!reframe)return;
  if(points.length===2)fit(points.map(p=>[p.x,p.z]));
  else if(points.length)focus(points[0],15,1450);
  else center()
 }
 function line(l,onClick){
  if(!l?.points?.length)return;
  const onFoot=l.kind==='walk',coords=l.points.map(ll),w=onFoot?5:6;
  L.polyline(coords,{color:'#041224',opacity:.8,weight:w+3,interactive:false}).addTo(route);
  const shape=L.polyline(coords,{color:tint(l),weight:w,opacity:.99,dashArray:onFoot?'2 10':null,interactive:!!onClick}).addTo(route);
  if(onClick)shape.on('click',onClick)
 }
 async function journey(a,b,o,d3=false){
  const city=cities.includes(a.c)&&a.c===b.c?a.c:null;
  $('chart').classList.add('isTrip');
  trip={a,b,o};
  const item=trip;
  
  if(city&&d3){
   frame={journey:trip,vehicles:[],stops:[]};
   if(!scene||c!==city){
    const err=await mode(city,true);
    if(item!==trip)return;
    if(err)return journey(a,b,o,false)
   }
   $('dim').hidden=false;$('dim').textContent='2D';
   
   scene.paint(frame);scene.center();
   return
  }
  if(scene||c||!$('sky').hidden)mode(null,false);
  $('dim').hidden=!city;
  $('dim').textContent='3D';
  showPins(a,b);
  all=[a,b];
  for(const [i,l] of o.legs.entries()){
   line(l,()=>leg(l));
   for(const p of l.points)all.push(p);
   if(l.kind==='ride')for(const s of [l.board,l.alight])
    L.circleMarker(ll(s),{radius:l.regional?7:5,weight:3,color:tint(l),fillColor:'#101f2e',fillOpacity:1}).addTo(route).bindPopup(esc(l.k+' · '+s.name))
  }
  extent(all)
 }
 function leg(l){
  if(trip&&scene)return scene.leg(l);
  if(l.points.length){view=l.points;extent(view,17);L.popup({autoPan:false}).setLatLng(ll(view[0])).setContent(esc((l.k||'A pie')+' · '+l.from)).openOn(map)}
 }
 function vehicles(arr,follow){
  arr=arr.filter(v=>isDisplayable(v));
  if(trip&&frame.journey===trip&&!$('sky').hidden){frame={...frame,vehicles:arr};scene?.paint(frame);return}
  motionRows=arr;motionFollow=follow;cancelAnimationFrame(motionFrame);motionFrame=0;
  renderVehicles();
 }
 function renderVehicles(){
  motionFrame=0;
  if(scene||$('land').hidden)return;
  const nowSec=Date.now()/1000,mapped=motionRows.map(v=>({...v,path:frame.net?.paths?.[v.pi]}));
  const arr=motion.sample(mapped.filter(v=>v.gps),nowSec).concat(advanceEstimated(mapped.filter(v=>!v.gps&&v.estimated),nowSec)),follow=motionFollow;
  const keep=new Set();
  let followed=null;
  for(const v of arr){
   const key=v.uid;
   let m=moving.get(key);
   if(!m){
    m=L.marker(ll(v),{title:v.k+' · '+v.dest,keyboard:!c||arr.length<40,icon:pin(`<div class="bus26 ${v.gps?'gps26':''}" style="--tint:${tint(v)}">${esc(v.k)}<i></i></div>`,Math.max(33,String(v.k).length*8+15),25)}).addTo(floats);
    const marker=m.getElement()?.querySelector('.bus26');
    if(marker){
     const picture=miniature(v),icon=document.createElement('canvas');
     icon.width=picture.width;icon.height=picture.height;icon.setAttribute('aria-hidden','true');
     icon.getContext('2d').drawImage(picture,0,0);marker.prepend(icon)
    }
    m.on('click',()=>select(m.meta));moving.set(key,m)
   }
   if(m.meta?.gps!==v.gps)m.getElement()?.querySelector('.bus26')?.classList.toggle('gps26',!!v.gps);
   m.meta=v;m.setLatLng(ll(v));keep.add(key);
   if(follow===key)followed=ll(v);
   m.setZIndexOffset(follow===key?1000:0)
  }
  if(followed)tracker.update(follow,followed);else tracker.reset();
  for(const [k,m] of moving)if(!keep.has(k)){floats.removeLayer(m);moving.delete(k)}
  if(arr.some(v=>v.animating))motionFrame=requestAnimationFrame(renderVehicles);
 }
 function stopDots(){
  if(!c||scene||$('land').hidden||!Number.isFinite(map.getZoom()))return;
  markers.clearLayers();
  if(frame.mobility){
   const {points,selected}=frame.mobility,size=map.getSize();
   const {result}=arrange(points,selected,p=>map.latLngToContainerPoint(ll(p)),size.x,size.y);
   for(const {p,r,text,active} of result){
    const tag='<div class="mark28 '+(active?'active':'')+'" style="background:'+p.tint+'">'+icon(p.ico,18)+esc(text)+'</div>';
    const m=L.marker(ll(p),{icon:pin(tag,r*2,29),title:p.name,keyboard:result.length<40,zIndexOffset:active?400:0}).addTo(markers).on('click',()=>select(p));
    if(active)m.bindTooltip(esc(p.name.slice(0,46)),{permanent:true,direction:'top',offset:[0,-14],className:'tip28'})
   }
  }
  const service=frame.choice?.service;
  if(service){
   L.circleMarker(ll(service),{radius:9,weight:3,fillOpacity:1,color:'#0c2036',fillColor:'#66f6c6'}).addTo(markers)
    .bindTooltip(esc(service.label),{permanent:true,direction:'top',offset:[0,-10],className:'tip28'})
  }
  if(map.getZoom()<14.25&&!frame.solo)return;
  const bounds=map.getBounds();
  for(const s of frame.stops)if(bounds.contains(ll(s)))
   L.circleMarker(ll(s),{radius:5,weight:2,fillOpacity:1,color:'#b3d2ee',fillColor:'#243751'}).addTo(markers).on('click',()=>select(s)).bindTooltip(esc(s.name))
 }
 map.on('moveend resize',stopDots);

 function layers(mobility,weather){
  frame={...frame,mobility,weather};
  if(scene)scene.layers(mobility,weather);else stopDots()
 }
 function paint(data,reset=false){
  trip=null;$('chart').classList.remove('isTrip');
  frame=data;
  if(scene){scene.paint(data);return}
  if(!c||!$('sky').hidden)return;
  if(reset){
   stopDots();route.clearLayers();
   const focus=data.choice?.k;
   const layers=[];
   for(const k of data.enabled||[]){
    const l=data.net.lines[k];
    const ids=data.solo&&data.variant!=null?[data.variant]:l.paths;
    if(!ids.length)continue;
    layers.push({k,paths:ids.map(pi=>data.net.paths[pi].map(ll)),color:l.color,
     opacity:focus&&k!==focus?.3:.98,weight:k===focus?5:data.enabled.length>14?3:4})
   }
   for(const edge of [true,false])for(const l of layers){
    const path=L.polyline(l.paths,{color:edge?'#0c2036':l.color,weight:l.weight+(edge?2.5:0),opacity:l.opacity*(edge?.8:1),interactive:!edge&&!data.follow}).addTo(route);
    if(!edge)path.on('click',()=>select({routeCode:l.k}))
   }
   line(data.line)
  }
  vehicles(data.vehicles,data.follow)
 }
 function fit(points){if(scene)scene.fit(points);else extent(points)}
 function focus(p,zoom=15.5,dist){
  tracker.reset();
  if(scene)scene.focus(p,dist);
  else{
   const point=p.uid&&frame.follow===p.uid?frame.vehicles.find(v=>v.uid===p.uid)||p:p;
   layout2D();
   const pos=map.project(ll(point),zoom);
   map.setView(map.unproject([pos.x-offset.ox,pos.y-offset.oy],zoom),zoom,{animate:false});
   if(p.uid&&frame.follow===p.uid)tracker.update(p.uid,ll(point))
  }
 }
 const $=id=>document.getElementById(id);
 function layout(){if(scene)scene.layout();else if(!$('land').hidden){layout2D();tracker.render()}}
 function resize(){
  if(scene)scene.resize();
  else if(!$('land').hidden){
   map.invalidateSize({animate:false});layout();
   if(!c&&(view||all))extent(view||all,view?17:16)
  }
 }
 new ResizeObserver(resize).observe($('chart'));
 let lastBearing;
 function switchPose(){
  if(!here||!c||town(here.x,here.z)!==c||frame.follow||trip)return;
  if(scene){
   const pose=scene.pose();
   lastBearing={yaw:pose.yaw,tilt:pose.tilt};
   return {...pose,zoom:zoomAtScale(ll(pose)[0],pose.scale)}
  }
  if($('land').hidden||map.getZoom()==null)return;
  layout2D();
  const {x:w,y:h}=map.getSize();
  const {lat,lng}=map.containerPointToLatLng([w/2+offset.ox,h/2+offset.oy]);
  const [x,z]=project(lng,lat);
  if(town(x,z)!==c)return;
  return {x,z,scale:metresPerPixel(lat,map.getZoom()),...lastBearing}
 }
 async function mode(code,d3,keepPose=false){
  const n=++requested;
  if(scene&&code===c&&d3){
   $('dim').hidden=false;$('dim').textContent='2D';
   scene.resize();scene.paint(frame);scene.center(true);await scene.ready;return
  }
  const pose=keepPose&&code===c?switchPose():null;
  if(c!==code)lastBearing=null;
  scene?.dispose();scene=null;c=code;clear();
  $('land').hidden=!!d3;$('sky').hidden=!d3;$('turn').hidden=!d3;
  $('dim').hidden=!c;$('dim').textContent=d3?'2D':'3D';
  if(!d3){
   map.invalidateSize({pan:false});layout2D();
   if(c){focus(pose||townCentre(c),pose?.zoom??(c==='ar'?14.8:13.6));paint(frame,true)}
   return
  }
  try{
   const [module,city,bg,extra,street]=await Promise.all([import('./sky26.js'),sceneData(c),landscape(c,townCentre(c)),urbanData(c),streetData(c)]);
   city.backdrop=bg;city.extra=extra;city.street=street;
   if(n!==requested)return;
   if(city.buffer&&bg&&window.OffscreenCanvas&&window.createImageBitmap){
    try{city.terrainImage=await createImageBitmap(bg.map)}catch{}
    if(n!==requested){city.terrainImage?.close();return}
   }
   scene=module.skyView(c,city,select,tint);
   if(here)scene.locate(here);
   scene.paint(frame);
   if(pose)scene.restore(pose);
   await scene.ready
  }catch(e){if(n===requested){await mode(c,false);return e}}
 }
 function center(){
  view=null;map.closePopup();
  if(scene)scene.center();
  else if(tracker.center())return;
  else if(c)focus(townCentre(c),c==='ar'?14.8:13.6);
  else if(all)extent(all)
 }
 $('in').onclick=()=>scene?scene.zoom(.7):map.zoomIn();
 $('out').onclick=()=>scene?scene.zoom(1.4):map.zoomOut();
 $('turn').onclick=()=>scene?.turn();
 $('rotateLeft').onclick=()=>scene?.turn(-30);
 $('rotateRight').onclick=()=>scene?.turn(30);
 $('north').onclick=()=>scene?.north();
 $('viewAll').onclick=center;
 async function locate(p,tracking){
  if(mapImprecise(p))return {text:'La ubicación es demasiado imprecisa para centrar el mapa',problem:true};
  const hit=town(p.x,p.z);
  if(c&&hit&&hit!==c&&['vg','bi','ss'].includes(hit)&&switchCity)return switchCity(hit,p);
  here=p;pinPosition(p);
  if(!scene&&!$('land').hidden){
   map.setView([p.lat,p.lng],positionZoom(p),{animate:false});
   return imprecise(p)?'Ubicación aproximada':c&&hit!==c?'Ubicación fuera de '+codes[c]:'Tu ubicación'
  }
  if(scene){
   if(scene.locate(p)){
    focus(p,positionZoom(p),clamp((p.accuracy||0)*4,650,5200));
    return imprecise(p)?'Ubicación aproximada':'Tu ubicación'
   }
   if(hit===c&&show2d){
    await show2d(p);
    return imprecise(p)?'Ubicación aproximada · Vista 2D':'Tu ubicación · Vista 2D'
   }
  }
  if(!imprecise(p))return locationPreview(p,tracking);
  return {text:'Tu ubicación queda fuera de '+(codes[c]||'esta zona'),problem:true}
 }
 function reference(){
  if(here&&town(here.x,here.z)===c)return {...here,name:'Mi ubicación'};
  if(scene)return scene.pose();
  if(!Number.isFinite(map.getZoom()))return null;
  const {lng,lat}=map.getCenter(),[x,z]=project(lng,lat);
  return {x,z}
 }
 return {reference,overview,localOverview,journey,leg,vehicles,focus,fit,layers,paint,mode,center,layout,resize,locate}
}
