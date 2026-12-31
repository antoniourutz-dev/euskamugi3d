import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cities,mapLink} from '../public/bizi-routes.js';
import {sharedLines,setGroup} from '../public/transit-groups.js';
import {asset} from '../public/bizi-studio.js';
import {swSource} from './pwa-build.mjs';
import {buildEntry} from './entry.mjs';
const read=p=>fs.readFileSync('public/'+p,'utf8');
test('El selector abre 21 combinaciones con un transporte de la ciudad y conserva los filtros',()=>{
 const net=JSON.parse(read('data/network.json'));
 let count=0;
 for(const [city,[,,items]] of Object.entries(cities)){
  const lines=city==='vg'?Object.keys(net.lines).map(k=>({k,operator:'vg',mode:'bus'})):buildEntry(city).directory;
  assert.equal(new Set(items).size,7);
  for(const key of items){
   const u=new URL(mapLink(city,key),'https://local.invalid/');
   assert.equal(u.pathname,city==='vg'?'/mapa.html':'/viaje.html');
   assert.equal(u.searchParams.get('ciudad'),city);
   if(['taxi','rail','bike'].includes(key))assert.equal(u.searchParams.get('capa'),key);
   else if(city!=='vg')assert.ok(sharedLines(city,u.searchParams,lines)?.length);
   else if(key!=='all'){
    const match=setGroup(lines,()=>false,key,true).sort();
    if(key==='urban')assert.ok(match.length>=10);
    else assert.deepEqual(match,key==='bei'?['A','B']:['TG1','TG2'])
   }
   count++
  }
 }
 assert.equal(count,21)
});
test('Las tres escenas y los iconos se dibujan sin WebGL y sin solicitar recursos externos',()=>{
 const distinct=new Set();
 for(const [city,[,,items]] of Object.entries(cities)){
  const img=asset('town',city,12);
  distinct.add(img.data.reduce((a,b)=>a+b,0));
  for(const id of items)assert.ok(asset('icon-'+id,city).data.some(x=>x>0))
 }
 assert.equal(distinct.size,3)
});
test('La PWA conserva los dos puntos de entrada y todos los recursos de la nueva portada',()=>{
 const sw=swSource();
 for(const file of ['index.html','mapa.html','lib/nunito-700Bold.woff',...fs.readdirSync('public').filter(n=>n.startsWith('bizi'))])assert.ok(sw.includes('"/'+file+'"'),file);
 assert.match(read('index.html'),/location.replace\('\/mapa.html'/)
});

import {tourStops} from './model-samples.mjs';
import {cameraDistance,chase,viewAngle} from '../public/bizi-tour.js';
import {coachStyle} from '../public/bizi-fleet.js';
import {inside,pavement} from '../public/bizi-life.js';
import {localFacades,sightLines} from '../public/bizi-blocks.js';
import {streetScene,sections} from '../public/street-scene.js';
import {along} from '../public/network.js';
import {centres,townCentre} from '../public/territory.js';
import {patterns} from '../public/services26.js';
import {networkAtlas,regionNet} from '../public/network27.js';
import {model27,localGeometry} from '../public/geometry27.js';
import * as T from '../public/lib/three.module.min.js';

for(const [code,[,,items]] of Object.entries(cities)){
 test('Mapa de '+code+' · trazado, vía, articulaciones y cámaras de todas las miniaturas',()=>{
  let city,net;
  if(code==='vg'){
   city=JSON.parse(read('data/city.json'));net=JSON.parse(read('data/network.json'))
  }else{
   const origin=townCentre(code);
   city=localGeometry(model27(fs.readFileSync('public/data/model-'+code+'.bin')),origin);
   const rows=[...centres[code].local,'pesa'].flatMap(op=>patterns(JSON.parse(read('data/area-'+op+'.json'))));
   net=regionNet(networkAtlas(code,rows).net,origin)
  }
  const enabled=new Set(Object.keys(net.lines));
  const scene=new T.Scene(),render=streetScene(scene,net,()=>true,city);
  for(const mode of items){
   const url=new URL(mapLink(code,mode),'https://local.invalid/');
   assert.equal(url.searchParams.has('maqueta'),false);
   if(['taxi','bike'].includes(mode)){
    const facilities=[{x:1,z:5,kind:mode,name:'Punto'}];
    assert.equal(tourStops(city,code,net,enabled,mode,facilities)[0].point,facilities[0]);
    continue
   }
   const [ride]=tourStops(city,code,net,enabled,mode);
   assert.ok(ride?.t?.path?.length,mode);
   const {t,d}=ride;
   if(mode!=='rail'&&mode!=='all')assert.equal(coachStyle(t).key,mode);
   if(mode!=='rail')assert.ok(net.paths.includes(t.path));
   assert.ok(d>=0&&d<t.path.at(-1)[2]);
   const v={t,d,...along(t.path,d)},pose=chase(v);
   for(const [w,h] of [[1440,800],[390,844]]){
    const dist=cameraDistance(t,w,h),yaw=viewAngle(t,w,h);
    assert.ok(Number.isFinite(pose.x+pose.z+pose.yaw+yaw+dist));
    assert.ok(dist>=27&&dist<220)
   }
   const cars=sections(v);
   assert.equal(cars.length,t.mode==='rail'?4:t.mode==='tram'?5:mode==='bei'?2:1);
   render.render({...pose,dist:49,tilt:56},[v],{[t.k]:'#0fb86d'},new Set([t.k]),null,1,1.3);
   assert.ok(scene.children.some(mesh=>mesh.count>80));
   for(const mesh of scene.children){
    assert.ok(mesh.count<=mesh.instanceMatrix.count);
    assert.ok(mesh.instanceMatrix.array.subarray(0,mesh.count*16).every(Number.isFinite))
   }
  }
 })
}
test('Peatones y mobiliario se anclan a la acera, fuera del interior de los edificios',()=>{
 const b=[14,0,5,50,5,50,24,0,24],city={b:[b],r:[[8,-38,0,80,0]]};
 const rows=pavement(city,0,0);
 assert.ok(rows.some(p=>p.kind==='person'));
 for(const p of rows)assert.ok(!inside(p,b));
 assert.deepEqual(pavement(city,1,0),rows)
});
test('Las fachadas siguen la silueta y recuperan sus edificios tras alejar la cámara',()=>{
 const front=[18,-10,5,10,5,10,16,-10,16],rear=[18,-10,-15,10,-15,10,-5,-10,-5],city={b:[front,rear]};
 const mask=sightLines(city),scene=new T.Scene(),detail=localFacades(city,scene,mask);
 const state={dist:55,x:0,z:0,tilt:55,yaw:0};
 mask.update(state,true,[]);detail(state,1);
 assert.ok(mask.hidden(front));assert.ok(!mask.hidden(rear));
 assert.ok(scene.children[0].count>200);
 assert.ok(scene.children[0].instanceMatrix.array.every(Number.isFinite));
 state.dist=2400;mask.update(state,false,[]);detail(state,1);
 assert.ok(!mask.hidden(front));assert.ok(!scene.children[0].visible)
});
test('El color de cada flota cuadra con su familia, incluso en códigos de línea compartidos',()=>{
 const types=[['euskotren','TR'],['vg','A'],['metro_bilbao','L1'],['euskotren','T1'],['renfe_ss','C1'],['bilbobus','27'],['dbus','28'],['vg','4']];
 const set=new Set(types.map(([operator,k])=>coachStyle({operator,k}).nose));
 assert.equal(set.size,types.length)
});

test('El mapa abre la red en directo y la PWA omite el modo de conducción',()=>{
 for(const page of ['index.html','mapa.html','viaje.html','app.js','controls.js','bizi.js'])
  assert.doesNotMatch(read(page),/cabina|vuelo libre|data-drive|touchFly|cabSystem|id="pilot"/i);
 const sw=swSource();
 for(const path of ['cab.js','cab.css','avenue.js','data/cab22.json'])assert.ok(!sw.includes('"/'+path+'"'));
 assert.doesNotMatch(read('bizi-tour.js'),/Maqueta 3D|streetTour|guideStop/)
});

test('Las vistas de transporte, conexiones y horarios comparten el tema claro de la portada',()=>{
 const theme=JSON.parse(read('manifest.webmanifest')).theme_color;
 for(const page of ['mapa','viaje','conexiones','horarios']){
  const html=read(page+'.html');
  assert.ok(html.includes('name="theme-color" content="'+theme+'"'),page);
  const links=[...html.matchAll(/<link rel="stylesheet" href="\/(.*?)"/g)].map(m=>m[1]);
  assert.equal(links.at(-1),'bizi-map.css',page);
  for(const css of links.filter(name=>!name.startsWith('lib/')))
   assert.doesNotMatch(read(css),/color-scheme:\s*dark/i,css)
 }
 assert.match(read('style.css'),/color-scheme:\s*light/);
 for(const js of ['app.js','viaje.js']){
  const content=read(js);
  for(const token of ['fleetPortrait(','nextCall','followActions'])assert.ok(content.includes(token),js+' '+token)
 }
});
