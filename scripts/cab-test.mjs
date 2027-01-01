import test from 'node:test';
import assert from 'node:assert/strict';
import {routeList,drive,turn} from '../public/driving.js';
import {avenue,streetGrid} from '../public/avenue.js';
import {prepareCity,insertLandmarks} from '../public/architecture.js';
import {schedule,primary} from '../public/network.js';
import {applyUpdates,vehicleAt} from '../public/realtime.js';
import {sunlight} from '../public/context.js';
import * as T from '../public/lib/three.module.min.js';
import net from '../public/data/network.json' with {type:'json'};
import city from '../public/data/city.json' with {type:'json'};
const list=routeList(net);
test('Todas las líneas en cabina, frenado y fin de trayecto',()=>{
 assert.deepEqual(new Set(list.map(l=>l.k)),new Set(Object.keys(net.lines)));
 for(let tr of list){
  const c=drive(tr);c.rate=5;
  let index=0,steps=0,lastD=0;
  while(!c.done&&steps++<12000){
   c.advance(.2);
   assert.ok(c.d>=lastD&&c.speed>=0&&c.speed<=15.1);
   if(c.index!==index){assert.equal(c.index,++index);assert.ok(c.d-c.stops[index-1].d<2)}
   if(c.waiting>0){assert.equal(c.d,c.stops[index].d);assert.equal(c.speed,0)}
   lastD=c.d
  }
  assert.ok(c.done,tr.k);assert.equal(index,tr.points.length-1);
  c.jump(true);assert.equal(c.index,0);assert.equal(c.done,false)
 }
});
test('Manual, freno, pausa y parada suspendida',()=>{
 const t={...list[0],skip:new Set([1])},c=drive(t,25);c.manual=true;
 for(let i=0;i<60;i++)c.advance(.1,false,true);
 assert.equal(c.speed,0);assert.equal(c.stops[c.index].i,2);
 const d=c.d;c.paused=true;c.advance(.2,true);assert.equal(d,c.d);
 c.paused=false;c.advance(.2,true);assert.ok(c.d>d);
 c.jump();assert.equal(c.stops[c.index].d-c.d,65);
 for(let i=0;i<120&&!c.waiting;i++)c.advance(.2,true);
 assert.equal(c.d,t.points[2][1]);assert.equal(c.speed,0)
});
test('El recorrido independiente conserva intacto el servicio',()=>{
 const trips=applyUpdates(schedule(net,net.day),null);
 for(const k of primary){
  const t=trips.find(a=>a.k===k),now=(t.at[1]+t.at[2])/2,v=vehicleAt(t,now),c=drive(t,v.d,true);
  assert.ok(c.follow(t,now,0));assert.equal(c.d,v.d);
  assert.equal(c.stops[c.index].i,v.i);
  c.jump();assert.equal(c.live,false);assert.equal(vehicleAt(t,now).d,v.d);
  assert.ok(!c.follow(null,now,0))
 }
});
test('Proyección de día y noche, fachadas locales y malla común',()=>{
 prepareCity(city);
 const scene=new T.Scene();insertLandmarks(city.models,scene);
 // Walls and roofs share one mesh. Window panes use a second one that glows at night.
 assert.equal(scene.children.length,2);
 for(const mesh of scene.children){const p=mesh.geometry.getAttribute('position');for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)))}
 for(const id of ['catedral','nueva','sanmiguel','sanvicente','espana','parlamento','ajuria','europa','arquillos','hua','santiago','consultas','coach','buesa','mendi','rail','boulevard'])assert.ok(city.models.some(m=>m.id===id),id);
 let calls=0;
 const noop=(...a)=>{if(!a.every(v=>typeof v!=='number'||Number.isFinite(v)))throw Error('coordenada inválida');calls++};
 const ctx=new Proxy({addColorStop:noop,createLinearGradient(){return this},createRadialGradient(){return this}},{get(target,key){return target[key]||noop}});
 const render=avenue({width:1360,height:940,getContext:()=>ctx},city,streetGrid(city));
 for(const t of list){
   const c=drive(t,t.points[1][1]-30);
   for(const time of [46000,80000]){
    const a=render(c,sunlight(null,net.day,time),time,12,time===46000?1:.75);
    assert.ok(Number.isFinite(a));assert.ok(Math.abs(turn(a))<=Math.PI)
   }
 }
 assert.ok(calls>10000)
})

import {streetAtlas,localPath} from '../public/streets.js';
import atlasData from '../public/data/cab22.json' with {type:'json'};
const carto=structuredClone(city);
prepareCity(carto);
const atlas=streetAtlas(carto,atlasData);
test('Atlas 2.2 · los 61 recorridos conservan el reloj y todas las distancias GTFS',()=>{
 for(const t of list){
  const path=localPath(t,atlasData);
  assert.notEqual(path,t.path);
  assert.equal(path.at(-1)[2],t.path.at(-1)[2]);
  assert.ok(path.every((p,i)=>p.every(Number.isFinite)&&(!i||p[2]>path[i-1][2])));
  const c=drive(t,0,false,path);
  c.rate=10;
  let frames=0,n=0;
  while(!c.done&&frames++<4200){
    c.advance(.2);
    if(c.index!==n)assert.equal(c.index,++n)
  }
  assert.ok(c.done,t.k);
  assert.equal(n,c.stops.length-1)
 }
 const t=list[0],change={...t,path:t.path.slice(1)};
 assert.equal(localPath(change,atlasData),change.path);
 assert.equal(localPath(t,null),t.path);
 assert.equal(localPath({...t,pi:88},atlasData).length,localPath(t,atlasData).length)
});
test('Tren y BEI · puntos de parada, andenes y lados de embarque',()=>{
 for(const t of list.filter(t=>primary.includes(t.k))){
  const c=drive(t,0,false,localPath(t,atlasData));
  for(const s of c.stops){
    const p=c.route.at(s.d),info=atlas.station(s,c.route,!t.op);
    assert.ok(t.op?info.post:info.pl);
    assert.ok(Math.hypot(p.x-info.loc.x,p.z-info.loc.z)<(t.op?24:11));
    if(!t.op)assert.ok(info.pl.tram);
    if(info.post&&(info.post.info&3)===2)assert.equal(info.covered,false)
  }
 }
 const c=drive(list[0],0,false,localPath(list[0],atlasData));
 const st=s=>atlas.station(c.stops.find(t=>net.stops[t.id].name.includes(s)),c.route,true);
 assert.equal(st('Lovaina').side,1);
 assert.equal(st('Honduras').side,-1);
 assert.ok(st('Lovaina').pl.length>34);
 assert.deepEqual([3570,4240,4290,4357].map(d=>atlas.street(c.route.at(d))),['Avenida de Gasteiz','Calle Sancho el Sabio','Plaza de Lovaina','Calle Magdalena']);
 assert.ok(atlasData.levels.filter(Boolean).length>9000&&atlas.gaps.length>3000);
 assert.ok(atlasData.trees.length>50000)
});
test('Vista detallada · geometría finita al girar y cambiar de tramo, luz y resolución',()=>{
 const noop=(...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n))};
 const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h});
 const ctx=new Proxy({addColorStop:noop,createImageData:pixels,getImageData(x,z,w,h){return pixels(w,h)},createLinearGradient(){return this},createRadialGradient(){return this}},{get(target,key){return target[key]||noop}});
 const orig=globalThis.OffscreenCanvas;
 globalThis.OffscreenCanvas=class {getContext(){return ctx}};
 try{
  const canvas={width:484,height:270,getContext:()=>ctx};
  const render=avenue(canvas,carto,streetGrid(carto,atlas),atlas);
  for(const [pi,d] of [[0,4295],[0,4350],[0,4430],[1,2180],[0,4620],[0,3590],[4,7580],[37,5640],[41,3990],[8,2500]]){
   const t=list.find(t=>t.pi===pi)||list.at(-1);
   const c=drive(t,d,false,localPath(t,atlasData));
   for(const [light,quality,yaw] of [[46800,1,.21],[82000,.77,-.7]]){
    assert.ok(Number.isFinite(render(c,sunlight(null,net.day,light),light,12,quality,yaw)))
   }
   ;[canvas.width,canvas.height]=[canvas.height,canvas.width]
  }
  render.dispose()
 }finally{if(orig)globalThis.OffscreenCanvas=orig;else delete globalThis.OffscreenCanvas}
})
