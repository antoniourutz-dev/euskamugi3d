import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../public/lib/three.module.min.js';
import {cityModel} from './city-model.mjs';
import {clearance} from '../public/clearance.js';
import {addStreet} from '../public/street-data.js';
import {pavement,stroll,giveWay} from '../public/bizi-life.js';
import {curbOf,rightOfWay,shelterSpots} from '../public/right-of-way.js';
import {platforms,sections} from '../public/street-scene.js';
import {forest} from '../public/trees.js';
const net=JSON.parse(fs.readFileSync('public/data/network.json'));
const cities={};
const load=c=>cities[c]??=(()=>{
 const {city,origin}=cityModel(c),b=fs.readFileSync('public/data/street-'+c+'.bin');
 return addStreet(city,b.buffer.slice(b.byteOffset,b.byteOffset+b.length),origin)
})();
for(const c of ['vg','bi','ss']){
 test(c+' · ningún árbol ocupa la vía, la calzada, el agua ni un edificio',()=>{
  const {trees}=load(c),clear=clearance(load(c),4000);
  assert.ok(trees.length/3>40000);
  for(let i=0;i<trees.length;i+=3){
   const x=trees[i],z=trees[i+1],r=trees[i+2];
   assert.ok(r>=1&&r<3.4);
   // Regional origins are not whole metres, hence the quarter of slack.
   assert.ok(clear.gap('rail',x,z)>r*.9+1.4&&clear.gap('road',x,z)>.2&&clear.wall(x,z)>.7,x+','+z)
  }
 });
 test(c+' · los peatones caminan sin pisar la vía, la calzada ni las paredes',()=>{
  const city=load(c),clear=clearance(city);let walkers=0,moving=0;
  for(let x=-1500;x<=1500;x+=500)for(let z=-1500;z<=1500;z+=500)for(const p of pavement(city,x,z)){
   if(p.kind!=='person'){assert.ok(clear.gap('rail',p.x,p.z)>2.5&&clear.gap('road',p.x,p.z)>.4);continue}
   walkers++;moving+=p.range>0;
   let last;
   for(let t=0;t<40;t+=.5){
    const q=stroll(p,t);
    assert.ok(clear.gap('rail',q.x,q.z)>2.2&&clear.gap('road',q.x,q.z)>.1&&clear.wall(q.x,q.z)>.2,q.x+','+q.z);
    if(last)assert.ok(Math.hypot(q.x-last.x,q.z-last.z)<.9,'sin saltos');
    last=q
   }
  }
  assert.ok(walkers>1000&&moving/walkers>.6,walkers+' '+moving)
 })
}
test('Marquesinas fuera del gálibo del tranvía y casi todas fuera de la calzada',()=>{
 const city=load('vg'),clear=clearance(city);let total=0,road=0,twin=0;
 for(const s of platforms(net)){
  const k=s.lines[0],spots=shelterSpots(city,s,curbOf(net,k));twin+=spots.length===2;
  for(const p of spots){
   const a=Math.sin(p.yaw),b=Math.cos(p.yaw);let on=false;total++;
   for(const u of [-.5,0,.5])for(const w of [-.5,.5]){
    const x=p.x+a*u*p.curb+b*w*p.wide,z=p.z+b*u*p.curb-a*w*p.wide;
    assert.ok(clear.gap('rail',x,z)>1.4,s.name);on||=clear.gap('road',x,z)<-.25
   }
   road+=on;assert.ok(p.covers(p.x,p.z)&&!p.covers(p.x+30,p.z+30))
  }
 }
 assert.ok(twin>=15&&road/total<.07,road+'/'+total)
});
test('El tranvía circula por la vía y el autobús por su derecha, con el reloj intacto',()=>{
 const city=load('vg'),clear=clearance(city),way=rightOfWay(city),state={x:0,z:0,dist:600};
 for(const k of ['TG1','TG2','A','6']){
  const p=net.patterns.find(p=>p.k===k),path=net.paths[p.pi],tram=net.lines[k].op===0;let n=0,good=0;
  for(let d=150;d<path.at(-1)[2]-150;d+=35){
   const i=path.findIndex(q=>q[2]>=d),a=path[i-1],b=path[i],u=(d-a[2])/(b[2]-a[2]),x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u;
   const raw={x,z,d,yaw:0,t:{k,op:net.lines[k].op,path,uid:k}},copy={...raw},[v]=way.settle([raw],{...state,x,z});
   assert.deepEqual(raw,copy);n++;
   if(v===raw)continue;
   assert.equal(v.d,d);assert.ok(sections(v).every(s=>Number.isFinite(s.x+s.z+s.yaw)));
   if(tram)good+=clear.gap('rail',v.x,v.z)<.45;
   else{const c=clear.along('road',v.x,v.z,Math.sin(v.yaw),Math.cos(v.yaw),9)[0];good+=!c||(v.x-c.x)*-Math.cos(v.yaw)+(v.z-c.z)*Math.sin(v.yaw)>-.6}
  }
  assert.ok(good/n>(tram?.93:.85),k+' '+good+'/'+n)
 }
 const far={x:900,z:900,d:10,t:{k:'TG1',op:0,path:net.paths[0]}};
 assert.equal(way.settle([far],{x:900,z:900,dist:500})[0],far,'una lectura lejana no se mueve')
});
test('Dos vehículos no comparten los mismos metros y la gente se aparta',()=>{
 const city=load('vg'),way=rightOfWay(city),path=net.paths[0],t=uid=>({uid,k:'TG1',op:0,path});
 const at=d=>{const p=way.at(path,d,true);return {x:p.x,z:p.z,d}};
 const [a,b]=way.settle([{...at(1500),t:t('a')},{...at(1512),t:t('b')}],{...at(1500),dist:300});
 assert.ok(Math.abs(a.d-b.d)>34);
 const car={x:0,z:0,yaw:0,length:12};
 assert.ok(Math.abs(giveWay({x:.4,z:7.5},[car],()=>true).x)>2);
 assert.equal(giveWay({x:.4,z:7},[car],()=>false),null);
 const q={x:5,z:0};assert.equal(giveWay(q,[car],()=>true),q)
});
test('El arbolado usa una matriz por árbol y libera el hueco de una marquesina',()=>{
 const city=load('ss'),scene=new T.Scene(),woods=forest(city,scene,1),count=scene.children.reduce((n,m)=>n+m.count,0);
 assert.equal(count,city.trees.length/3);
 const i=3*500,x=city.trees[i],z=city.trees[i+1];
 woods.clear([{x,z,curb:7,covers:(a,b)=>Math.hypot(a-x,b-z)<2}]);
 assert.equal(city.trees[i+2],0)
});
