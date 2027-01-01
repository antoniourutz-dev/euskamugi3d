import test from 'node:test';
import assert from 'node:assert/strict';
import {project} from '../public/network.js';
import {readPosition,positionZoom} from '../public/map-position.js';
import {neutral,frameOffset,orbit,leafletFollow} from '../public/follow-view.js';
import {cameraSystem} from '../public/city.js';
import {atHome,homeView,viewOffset,vitoriaUrl,zoomAtScale,metresPerPixel} from '../public/city-view.js';
import {twoFingers as pinch,translateView,pairIntent,mapGestures} from '../public/map-gestures.js';
import {swSource} from './pwa-build.mjs';

test('La ubicación es una consulta puntual, reciente y con precisión en metros',async()=>{
 let reads=0;
 const geo={getCurrentPosition(done,fail,options){
  reads++;
  assert.equal(options.enableHighAccuracy,true);
  assert.ok(options.maximumAge<=15000&&options.timeout<=15000);
  done({coords:{longitude:-2.67347,latitude:42.8466,accuracy:13},timestamp:25})
 }};
 const p=await readPosition(geo);
 assert.equal(reads,1);
 assert.deepEqual([p.x,p.z],project(-2.67347,42.8466));
 assert.equal(p.accuracy,13);
 assert.equal(positionZoom(p),16);
 assert.ok(positionZoom({accuracy:1500})<positionZoom(p));
 assert.equal(positionZoom({accuracy:1e6}),6)
});

test('Ubicación denegada, sin soporte, agotada o inválida: error accionable sin ubicar en cero',async()=>{
 await assert.rejects(readPosition(null),/navegador/);
 for(const [code,re] of [[1,/bloqueada/],[2,/localizar/],[3,/demasiado/]]){
  await assert.rejects(readPosition({getCurrentPosition(ok,err){err({code})}}),re)
 }
 for(const [latitude,longitude] of [[91,5],[42,NaN],[undefined,-2],[44,181]]){
  await assert.rejects(readPosition({getCurrentPosition(ok){ok({coords:{latitude,longitude}})}}),/localizar/)
 }
});

function camera(){
 return {target:{x:4,z:6,dist:240,tilt:48,yaw:25,...neutral},move(delta){Object.assign(this.target,delta)}}
}

test('El giro y el desplazamiento del encuadre 3D no cambian la posición seguida',()=>{
 const cam=camera(),p=cam.target;
 orbit(cam,100,50);
 assert.deepEqual([p.x,p.z,p.yaw,p.tilt],[4,6,58,59]);
 frameOffset(cam,38,-27,800,400);
 cam.move({x:8,z:12});
 assert.deepEqual([p.panX,p.panY],[38,-27]);
 frameOffset(cam,3000,-900,390,350);
 assert.ok(p.panX<120&&p.panY>=-90);
 cam.move(neutral);
 assert.deepEqual([p.panX,p.panY,p.x,p.z,p.yaw,p.tilt],[0,0,8,12,58,59])
});

test('Dos dedos desplazan y acercan simultáneamente sin soltar el objetivo',()=>{
 const cam=camera(),p=cam.target;
 pinch(cam,[[50,50],[150,50]],[[60,80],[180,80]],true,400,400);
 assert.deepEqual([p.x,p.z,p.dist,p.panX,p.panY,p.tilt],[4,6,200,20,30,48]);
 pinch(cam,[[0,0],[-100,1]],[[0,0],[-100,-1]],true,400,400);
 assert.ok(Math.abs(p.yaw-25)<2)
});

// Project in pixels, including synchronous move events fired by a programmatic pan.
function flatMap(){
 const events={};
 return {
  on(event,func){events[event]=func},events,
  zoom:2,point:[0,0],pans:0,
  getZoom(){return this.zoom},getSize(){return {x:400,y:300}},
  getCenter(){return this.point},
  project([x,y],z){return {x:x*2**z,y:y*2**z}},
  unproject([x,y],z){return [x/2**z,y/2**z]},
  panTo(p){events.movestart();this.pans++;this.point=p;events.moveend()}
 }
}

test('En 2D el seguimiento espera al fin del gesto, conserva el encuadre y permite recentrar',()=>{
 const map=flatMap(),t=leafletFollow(map);
 t.update('bus',[10,20]);
 assert.deepEqual(map.point,[10,20]);
 map.events.movestart();map.point=[5,24];
 t.update('bus',[11,21]);
 assert.deepEqual(map.point,[5,24]);
 map.events.moveend();
 t.update('bus',[13,25]);
 assert.deepEqual(map.point,[7,28]);
 t.update('bus',[13.01,25.01]);assert.equal(map.pans,2);
 assert.equal(t.center(),true);assert.deepEqual(map.point,[13.01,25.01]);
 map.events.movestart();map.zoom=4;map.point=[600,700];map.events.moveend();
 assert.ok(map.point[0]<22&&map.point[1]<31);
 t.update('train',[9,5]);assert.deepEqual(map.point,[9,5]);
 t.reset();assert.equal(t.center(),false)
});

test('La PWA incluye el control de ubicación, su estilo y el seguimiento',()=>{
 const sw=swSource();
 for(const path of ['/map-position.js','/map-position.css','/follow-view.js','/map-gestures.js','/city-view.js','/urban-shell.js','/urban-clock.js','/urban.css'])assert.ok(sw.includes('"'+path+'"'),path)
});

test('Al girar el móvil se reajusta la vista inicial, pero se conserva el encuadre manual',()=>{
 for(const c of ['vg','bi','ss']){
  const base=homeView(c,390,844,0);
  assert.equal(atHome({...base,oy:9},base),true);
  assert.equal(atHome({...base,dist:base.dist*.89},base),false);
  assert.equal(atHome({...base,x:base.x+84},base),false);
  assert.equal(atHome({...base,yaw:base.yaw-30},base),false)
 }
});

test('Los tres mapas parten de la misma escala y perspectiva, con centros propios',()=>{
 for(const [w,h,left] of [[1440,940,320],[390,844,0],[844,390,0]]){
  const cameras=['vg','bi','ss'].map(c=>homeView(c,w,h,left));
  const projection=cameras.map(({tilt,yaw,dist})=>[tilt,yaw,dist]);
  assert.deepEqual(projection[0],projection[1]);
  assert.deepEqual(projection[0],projection[2]);
  assert.notDeepEqual(cameras[0],cameras[1]);
  assert.notDeepEqual(cameras[0],cameras[2])
 }
 assert.equal(vitoriaUrl(new URLSearchParams('ciudad=vg')),'/');
 assert.equal(vitoriaUrl(new URLSearchParams('ciudad=vg&linea=TG2&otro=x')),'/?linea=TG2');
 assert.ok(viewOffset(390,844,0,366).oy<-150)
});

function realProjection(t){
 const previous={innerWidth:globalThis.innerWidth,devicePixelRatio:globalThis.devicePixelRatio};
 Object.assign(globalThis,{innerWidth:390,devicePixelRatio:2});
 t.after(()=>Object.assign(globalThis,previous));
 const canvas={style:{},getContext:k=>k==='2d'?{setTransform(){}}:null};
 const cam=cameraSystem(canvas,{b:[],r:[],a:[],models:[]},{day:'20261229',regional:true});
 cam.resize(390,844);
 cam.move({x:0,z:0,dist:4200,tilt:45,yaw:-9,ox:24,oy:-52},true);
 return cam
}
function samePixel(cam,ground,[x,y]){
 const p=cam.project(ground.x,ground.z);
 assert.ok(Math.hypot(p.x-x,p.y-y)<.01,JSON.stringify(p))
}
test('El suelo bajo los dedos permanece anclado durante un zoom descentrado en perspectiva',t=>{
 const cam=realProjection(t);
 for(const [tilt,yaw] of [[0,0],[38,-4],[45,-9],[60,160]]){
  cam.move({tilt,yaw,dist:4200,x:0,z:0},true);
  const a=cam.groundAt(98,337);
  translateView(cam,[98,337],[195,432],.68);
  samePixel(cam,a,[195,432]);
  translateView(cam,[195,432],[115,363],1,32);
  samePixel(cam,a,[115,363]);
  assert.equal(cam.state.tilt,tilt);
  assert.equal(cam.state.yaw,yaw+32)
 }
});

import {planeCamera} from '../public/free-map.js';
test('La escala de la ubicación se conserva en ambos sentidos entre el mapa 2D y la cámara 3D',()=>{
 for(const lat of [42.85,43.06542,43.261,43.321])for(const zoom of [10,14.25,15.5,16,18]){
  const scale=metresPerPixel(lat,zoom);
  assert.ok(Math.abs(zoomAtScale(lat,scale)-zoom)<1e-8);
  assert.equal(metresPerPixel(lat,zoom+1),scale/2)
 }
});
test('Un mapa local con ubicación admite giro, zoom y arrastre seguido sin recentrado',()=>{
 const size={w:390,h:700},center={x:33050000,z:24300000};
 const cam=planeCamera(center,size,16);
 const anchor=cam.groundAt(124,368);
 translateView(cam,[124,368],[192,418],.56,68);
 const screen=cam.project(anchor);
 assert.ok(Math.hypot(screen.x-192,screen.y-418)<.001);
 translateView(cam,[192,418],[70,215]);
 const moved=cam.project(anchor);
 assert.ok(Math.hypot(moved.x-70,moved.y-215)<.001);
 assert.equal(cam.state.yaw,68);
 assert.notEqual(cam.state.x,center.x);
 cam.move(center);
 assert.deepEqual(cam.project(center),{x:195,y:350});
 assert.equal(cam.state.yaw,68);
 cam.move({yaw:90});
 assert.ok(cam.project({...center,z:center.z-100}).x>195)
});

test('El pellizco normal y el desplazamiento a dos dedos no se interpretan como inclinación o giro',()=>{
 const a=[[100,100],[200,100]];
 assert.equal(pairIntent(a,[[99,101],[203,100]]),'');
 assert.equal(pairIntent(a,[[65,100],[220,130]]),'zoom');
 assert.equal(pairIntent(a,[[100,132],[200,132]]),'zoom');
 assert.equal(pairIntent(a,[[103,83],[197,117]]),'rotate');
 assert.equal(pairIntent(a,[[103,83],[197,117]],'zoom'),'rotate');
 assert.equal(pairIntent(a,[[65,100],[220,130]],'rotate'),'rotate');
 assert.equal(pairIntent(a,[[102,103],[111,102]]),'rebase')
});

test('Dos punteros se procesan juntos, al levantar uno sigue el arrastre sin saltos ni pulsación',t=>{
 const cam=realProjection(t),callbacks={},taps=[];
 const globals={window:globalThis.window,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 let frame,drawn=0;
 Object.assign(globalThis,{window:{addEventListener(){}},requestAnimationFrame(fn){frame=fn;return 12},cancelAnimationFrame(){frame=null}});
 t.after(()=>Object.assign(globalThis,globals));
 const el={
  classList:{add(){},remove(){}},setPointerCapture(){},
  getBoundingClientRect:()=>({left:11,top:50,width:390,height:844}),
  addEventListener(k,f){callbacks[k]=f}
 };
 mapGestures(el,cam,{draw:()=>drawn++,tracking:()=>false,tap:(...args)=>taps.push(args)});
 const send=(k,id,x,y)=>callbacks[k]({pointerId:id,clientX:x+11,clientY:y+50,pointerType:'touch',button:0});
 const anchor=cam.groundAt(140,365);
 send('pointerdown',1,90,365);send('pointerdown',2,190,365);
 send('pointermove',1,79,383);send('pointermove',1,54,386);send('pointermove',2,234,396);
 assert.equal(drawn,0);frame();assert.equal(drawn,1);
 samePixel(cam,anchor,[144,391]);
 assert.ok(Math.abs(cam.state.dist-4200*100/Math.hypot(180,10))<.001);
 assert.equal(cam.state.yaw,-9);assert.equal(cam.state.tilt,45);
 // A turn and a second pinch in the same gesture must not lock either degree of freedom.
 send('pointermove',1,84,331);send('pointermove',2,204,451);frame();
 assert.ok(cam.state.yaw>30&&cam.state.yaw<37);
 samePixel(cam,anchor,[144,391]);
 const before=cam.state.dist;
 send('pointermove',1,54,301);send('pointermove',2,234,481);frame();
 assert.ok(Math.abs(cam.state.dist-before*2/3)<.001);
 samePixel(cam,anchor,[144,391]);
 send('pointerup',2,234,481);
 const here=cam.groundAt(54,301);
 send('pointermove',1,80,407);frame();
 samePixel(cam,here,[80,407]);
 send('pointerup',1,80,407);assert.equal(taps.length,0);
 for(const evt of ['pointercancel','lostpointercapture']){
  send('pointerdown',3,110,110);send('pointermove',3,200,200);
  send(evt,3,200,200);assert.equal(frame,null);send('pointerup',3,200,200)
 }
 send('pointerdown',4,215,100);send('pointerup',4,215,100);
 assert.deepEqual(taps,[[215,100,true]])
});

test('El seguimiento conserva su posición en simulación rápida y al mostrar una ficha',t=>{
 const cam=realProjection(t);
 cam.move({dist:149,panX:21,panY:-20},true);
 cam.move({x:45,z:23});
 assert.equal(cam.animate(.016,true),true);
 samePixel(cam,{x:45,z:23},[195+24+21,422-52-20]);
 const flat=flatMap(),offset={ox:0,oy:-62},track=leafletFollow(flat,()=>offset);
 track.update('metro',[10,20]);
 assert.deepEqual(flat.point,[10,35.5]);
 flat.events.movestart();flat.point=[8,36.5];flat.events.moveend();
 offset.oy=0;track.render();
 assert.deepEqual(flat.point,[8,21])
});

import {readFileSync} from 'node:fs';
import {lineGroups,setGroup,groupKey,interleave} from '../public/transit-groups.js';
test('Metro incluye L3 y se combina con tranvía, Cercanías y autobuses',()=>{
 const lines=[['L2','metro_bilbao'],['L3','euskotren'],['L1','metro_bilbao'],['TR','euskotren'],['C1','renfe_bi'],['56','bilbobus','bus'],['A1','bizkaibus','bus']].map(([k,operator,mode='rail'])=>({k,operator,mode}));
 const groups=lineGroups(lines);
 assert.deepEqual(groups.map(g=>g.id),['metro','tram','train','urban','regional']);
 assert.deepEqual(groups[0].items.map(l=>l.k),['L1','L2','L3']);
 const on=new Set(['L3','TR','C1']);
 assert.deepEqual(setGroup(lines,k=>on.has(k),'metro'),['TR','C1']);
 on.delete('L3');
 assert.deepEqual(setGroup(lines,k=>on.has(k),'metro'),['L2','L3','L1','TR','C1']);
 assert.deepEqual(setGroup(lines,()=>true,'metro'),['TR','C1','56','A1']);
 assert.deepEqual(setGroup(lines,()=>true,'metro',true),['L2','L3','L1']);
 for(const k of ['T0','T1'])assert.equal(groupKey({k,operator:'euskotren',mode:'rail'}),'topo');
 assert.equal(groupKey({k:'13',operator:'dbus',mode:'bus'}),'urban');
 assert.equal(groupKey({k:'E2',operator:'euskotren'}),'rail')
});
test('Gasteiz permite quitar un grupo parcial sin perder los demás y recuperarlo de una vez',()=>{
 const lines=['TG1','TG2','A','B','L1','L2'].map(k=>({k,operator:'vg',mode:'bus'}));
 assert.deepEqual(lineGroups(lines).map(g=>g.id),['tram','bei','urban']);
 const keep=setGroup(lines,k=>k!=='B'&&k!=='L1','bei');
 assert.deepEqual(keep,['TG1','TG2','L2']);
 assert.deepEqual(setGroup(lines,k=>keep.includes(k),'bei'),['TG1','TG2','A','B','L2']);
 assert.deepEqual(setGroup(lines,()=>true,'urban',true),['L1','L2'])
});
test('Las capas con menos puntos mantienen su turno junto a las más densas',()=>{
 assert.deepEqual(interleave([['P1','P2','P3'],[],['T1'],['C1','C2']]),['P1','T1','C1','P2','C2','P3']);
 assert.deepEqual(interleave([]),[])
});
test('La PWA conserva los mapas ligeros y excluye la vista fotográfica',()=>{
 const source=swSource();
 for(const path of ['city.js','sky26.js','transit-groups.js','data/model-bi.bin','data/model-ss.bin'])assert.ok(source.includes('"/'+path+'"'),path);
 assert.doesNotMatch(source,/three\.webgpu|real-(?:launch|view|places|splat|data|bi|ss|vg)|real\.css/);
 for(const page of ['index','viaje'])assert.doesNotMatch(readFileSync('public/'+page+'.html','utf8'),/data-real|Vista real/)
});

import {layerSelection} from '../public/layers28.js';
test('Las capas compartidas y guardadas se limitan a la ciudad seleccionada',()=>{
 const link=new URLSearchParams('ciudad=bi&capas=parking,bike,bike,camera,weather,otro');
 assert.deepEqual(layerSelection('bi',link,['taxi']),{shared:true,keys:['parking','bike','camera']});
 assert.deepEqual(layerSelection('ss',link,['taxi','rail']),{shared:false,keys:['taxi','rail']});
 assert.deepEqual(layerSelection('ss',link,null),{shared:false,keys:[]});
 link.set('capas','');
 assert.deepEqual(layerSelection('bi',link,['taxi']),{shared:true,keys:[]})
});

import {sharedLines} from '../public/transit-groups.js';
test('Un enlace de red solo sustituye la selección de su ciudad y permite elegir un grupo válido',()=>{
 const link=new URLSearchParams('ciudad=bi&lineas=todas');
 const lines={L1:{k:'L1',operator:'metro_bilbao'},TR:{k:'TR',mode:'tram',operator:'euskotren'}};
 assert.deepEqual(sharedLines('bi',link,lines),['L1','TR']);
 assert.equal(sharedLines('ss',link,lines),undefined);
 link.set('lineas','metro');assert.deepEqual(sharedLines('bi',link,lines),['L1']);
 link.set('lineas','topo');assert.equal(sharedLines('bi',link,lines),undefined)
});

import {matchLanes,laneCache,ink,labelBudget} from '../public/line-layout.js';
import {categories,nearbyServices,serviceResults} from '../public/service-data.js';
import {town,townCentre} from '../public/territory.js';

test('Un tramo compartido separa los dos colores y conserva el lado al invertir la marcha',()=>{
 const net={lines:{A:{paths:[0,1]},B:{paths:[2]}},paths:[
  [[0,0],[100,0]],[[100,0],[0,0]],[[0,5],[100,5]]
 ]};
 const src=JSON.stringify(net);
 const layout=matchLanes(['A','B'],net);
 assert.equal(layout.get('A').get(0)[1][4],-.5);
 assert.equal(layout.get('A').get(1)[1][4],.5);
 assert.equal(layout.get('B').get(2)[1][4],.5);
 assert.equal(layout.get('B').get(2)[1][5],-2.5);
 const lanes=laneCache(net);
 assert.equal(lanes(new Set(['A']),.1).size,0);
 assert.equal(lanes(new Set(['A','B']),1.7).size,0);
 assert.equal(lanes(new Set(['B','A']),.1).get('B'),lanes(new Set(['A','B']),.3).get('B'));
 assert.equal(src,JSON.stringify(net))
});
test('Un cruce perpendicular y vías alejadas no alteran la geometría',()=>{
 const net={lines:{L1:{paths:[0]},L2:{paths:[1]},L3:{paths:[2]}},paths:[
  [[0,0],[100,0]],[[0,24],[100,24]],[[40,50],[40,-50]]
 ]};
 for(const routes of matchLanes(Object.keys(net.lines),net).values()){
  for(const path of routes.values())assert.ok(path.every(p=>!p[4]&&!p[5]))
 }
});
test('Al acercarse no se corta el contraste ni se acumulan rótulos en móvil',()=>{
 const style=z=>ink(z,false,true,false,false,4);
 for(const key of ['weight','alpha','gap'])assert.ok(Math.abs(style(1.499)[key]-style(1.501)[key])<.025);
 assert.ok(style(4).alpha>.8);
 assert.equal(style(2).gap,0);
 assert.ok(labelBudget(390,844,.2).total<labelBudget(1450,900,.2).total)
});
test('Servicios estáticos de cada zona con referencia, coordenadas y distancias ordenadas',()=>{
 const precache=swSource();
 for(const c of ['vg','bi','ss','ar']){
  const path='data/services-'+c+'.json',data=JSON.parse(readFileSync('public/'+path,'utf8'));
  assert.ok(precache.includes(path));
  assert.match(data.asOf,/^\d{4}-\d\d-\d\d$/);assert.match(data.source,/OpenStreetMap/);
  const items=nearbyServices(data,c,townCentre(c));
  assert.ok(items.length>30);
  const types=new Set();
  for(const [i,p] of items.entries()){
   assert.ok(categories[p.kind]);types.add(p.kind);
   assert.equal(town(p.place.x,p.place.z),c,p.place.service);
   assert.match(p.place.url,/^https:\/\/www\.openstreetmap\.org\/(way|node)\/[0-9]+$/);
   assert.ok(i===0||items[i-1].meters<=p.meters)
  }
  assert.equal(serviceResults(items,'','',false).length,types.size);
  assert.ok(serviceResults(items,'','',true).every(p=>p.chair===1));
  assert.ok(serviceResults(items,'pmr','',false).every(p=>p.kind==='pmr'))
 }
});
test('Se distingue acceso limitado de confirmado y se busca por calle sin tildes',()=>{
 const data={rows:[['wc',3,4,'n1','Álava',2],['wc',6,8,'n2','Alava',1],['wc',0,1,'n3','Álava']]};
 const a=nearbyServices(data,'vg',{x:0,z:0});
 assert.deepEqual(serviceResults(a,'wc','alava',false).map(p=>p.meters),[1,5,10]);
 assert.deepEqual(serviceResults(a,'','Álava',true).map(p=>p.meters),[10]);
 assert.deepEqual(serviceResults(a,'lift','',false),[])
});

test('Los GTFS reales de TG1 y TG2 no intercambian colores en el corredor central',()=>{
 const net=JSON.parse(readFileSync('public/data/network.json','utf8'));
 const lanes=matchLanes(['TG1','TG2'],net);
 for(const [k,lines] of lanes){
  let directions=0;
  for(const path of lines.values()){
   const centre=path.filter(([x,z])=>x>-900&&x<300&&z>-850&&z<300);
   if(centre.length<10)continue;
   const lane=(k==='TG1'?-1:1)*Math.sign(centre.at(-1)[1]-centre[0][1]);
   assert.ok(centre.every(p=>Math.sign(p[4])===lane),k);
   directions++
  }
   assert.ok(directions>=2)
  }
 });
import {readdirSync} from 'node:fs';
test('Sin enlaces locales rotos y precaché inicial ligero en la PWA',()=>{
 const publicFiles=new Set(readdirSync('public',{recursive:true}).map(f=>'/'+f.replaceAll('\\','/')));
 for(const f of readdirSync('public',{recursive:true}).map(f=>f.replaceAll('\\','/')).filter(f=>/\.(?:html|css|js)$/.test(f)&&!f.startsWith('lib/'))){
  const text=readFileSync('public/'+f,'utf8');
  for(const [,a,b] of text.matchAll(/(?:href|src)=["'](\/[^"'?#]+)["']|url\(["']?(\/[^"'?#)]+)["']?\)/g)){
   const target=a||b;
   if(!target||target==='/'||target.startsWith('/api/'))continue;
   assert.ok(publicFiles.has(target),f+' -> '+target)
  }
 }
 const sw=swSource();
 for(const dead of ['/dashboard.js','/tone.js','/brand.svg','/lib/nunito-400Regular.woff'])assert.ok(!sw.includes('"'+dead+'"'),dead);
 const optFn=new Function('path','return '+sw.match(/const optional=([^;]+);/)[1].replace(/^path=>/,''));
 for(const deferred of ['/data/model-bi.bin','/data/model-ss.bin','/data/entry-bi.json','/data/entry-ss.json','/data/relief29.bin','/data/stations26.json','/bizi.js','/bizi.css']){
  assert.ok(sw.includes('"'+deferred+'"'),deferred+' en paths');
  assert.ok(optFn(deferred),deferred+' bajo demanda')
 }
});

import {createHash} from 'node:crypto';
test('Vercel aplica CSP estricto sincronizado con index.html, rewrites raíz y SEO completo',()=>{
 const cfg=JSON.parse(readFileSync('vercel.json','utf8'));
 assert.ok(cfg.rewrites.some(r=>r.source==='/'&&r.destination==='/mapa.html'));
 assert.ok(cfg.redirects.some(r=>r.source==='/'&&r.destination==='/viaje.html'&&r.has?.some(h=>h.value==='bi')));
 assert.ok(cfg.redirects.some(r=>r.source==='/'&&r.destination==='/viaje.html'&&r.has?.some(h=>h.value==='ss')));
 const sec=Object.fromEntries((cfg.headers.find(h=>h.source==='/(.*)')?.headers||[]).map(h=>[h.key,h.value]));
 for(const key of ['X-Content-Type-Options','Referrer-Policy','X-Frame-Options','Permissions-Policy','Content-Security-Policy']){
  assert.ok(sec[key],key)
 }
 const scriptSrc=sec['Content-Security-Policy'].match(/script-src ([^;]+)/)?.[1]||'';
 assert.ok(!scriptSrc.includes('unsafe-inline'),'script-src no debe usar unsafe-inline');
 const indexHtml=readFileSync('public/index.html','utf8');
 const inlineScript=indexHtml.match(/<script>([\s\S]*?)<\/script>/)?.[1];
 assert.ok(inlineScript,'index.html conserva su script de compatibilidad');
 const hash='sha256-'+createHash('sha256').update(inlineScript).digest('base64');
 assert.ok(scriptSrc.includes(`'${hash}'`),'CSP debe incluir el hash exacto del script inline: '+hash);
 const robots=readFileSync('public/robots.txt','utf8');
 assert.match(robots,/Disallow:\s*\/api\//);
 assert.match(robots,/Sitemap:\s*https:\/\/euskamugi3d\.vercel\.app\/sitemap\.xml/);
 const sitemap=readFileSync('public/sitemap.xml','utf8');
 for(const url of ['https://euskamugi3d.vercel.app/','https://euskamugi3d.vercel.app/viaje.html','https://euskamugi3d.vercel.app/conexiones.html','https://euskamugi3d.vercel.app/horarios.html']){
  assert.ok(sitemap.includes(`<loc>${url}</loc>`),url)
 }
 for(const page of ['index.html','mapa.html','viaje.html','conexiones.html','horarios.html']){
  const html=readFileSync('public/'+page,'utf8');
  assert.match(html,/rel="canonical"/,page);
  assert.match(html,/property="og:title"/,page);
  assert.match(html,/property="og:description"/,page);
  assert.match(html,/property="og:image"/,page);
  assert.match(html,/name="twitter:card"/,page);
  if(page!=='index.html')assert.match(html,/rel="preload" href="\/lib\/nunito-700Bold\.woff"/,page)
 }
});
