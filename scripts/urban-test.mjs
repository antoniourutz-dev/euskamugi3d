import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {model27,localGeometry} from '../public/geometry27.js';
import {addUrban} from '../public/urban.js';
import {monuments,frame} from '../public/monuments.js';
import {prepareCity} from '../public/architecture.js';
import {prepareStreets} from '../public/street-names.js';
import {landmarks} from '../public/directory.js';
import {highlights,townCentre} from '../public/territory.js';
import {noteOf} from '../public/place-notes.js';
import {inside} from '../public/bizi-life.js';
const json=f=>JSON.parse(fs.readFileSync('public/data/'+f));
const bin=f=>{const b=fs.readFileSync('public/data/'+f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
const load=c=>c==='vg'?json('city.json'):model27(bin('model-'+c+'.bin'));
// Same criterion as scripts/urban.py: a portal belongs to a building closer than 9 m.
function uncovered(rows,streets){
 const grid=new Map();
 for(const b of rows){
  let w=Infinity,n=w,e=-w,s=-w;
  for(let i=1;i<b.length;i+=2){w=Math.min(w,b[i]);e=Math.max(e,b[i]);n=Math.min(n,b[i+1]);s=Math.max(s,b[i+1])}
  for(let i=Math.floor((w-9)/60);i<=(e+9)/60;i++)for(let j=Math.floor((n-9)/60);j<=(s+9)/60;j++){const k=i+','+j;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(b)}
 }
 let total=0,missing=0;
 for(const [,,a] of streets)for(let i=0;i<a.length;i+=3){
  if(!a[i+2])continue;
  total++;
  const x=a[i],z=a[i+1];
  const near=(grid.get(Math.floor(x/60)+','+Math.floor(z/60))||[]).some(b=>{
   let hit=false;
   for(let p=1,q=b.length-2;p<b.length;q=p,p+=2){
    const dx=b[p]-b[q],dz=b[p+1]-b[q+1],t=Math.max(0,Math.min(1,((x-b[q])*dx+(z-b[q+1])*dz)/(dx*dx+dz*dz||1)));
    if(Math.hypot(b[q]+t*dx-x,b[q+1]+t*dz-z)<9.5)return true;
    if((b[p+1]>z)!==(b[q+1]>z)&&x<(b[q]-b[p])*(z-b[p+1])/(b[q+1]-b[p+1])+b[p])hit=!hit
   }
   return hit
  });
  if(!near)missing++
 }
 return missing/total
}
for(const c of ['vg','bi','ss'])test(c+' · casi todos los portales tienen edificio y las capas son válidas',()=>{
 const city=load(c),before=city.b.length,data=json('urban-'+c+'.json');
 const {streets}=json(c==='vg'?'places.json':'search-'+c+'.json'),old=uncovered(city.b,streets);
 addUrban(city,data);
 assert.ok(city.b.length>before+100);
 for(const b of city.b.slice(before)){assert.ok(b.length>=7&&b[0]>2&&b[0]<70);assert.ok(b.every(Number.isFinite))}
 const now=uncovered(city.b,streets);
 assert.ok(now<old/1.7&&now<.025,c+' '+old+' '+now);
 assert.ok(city.urban.length>3&&city.urban.every(r=>r.every(a=>a[0]===0&&a.length>6&&a.every(Number.isFinite))));
 assert.equal(addUrban({b:[1]},null).b.length,1)
});
for(const c of ['vg','bi','ss'])test(c+' · los monumentos sustituyen su edificio y conservan el emplazamiento',()=>{
 const city=load(c),origin=c==='vg'?{x:0,z:0}:townCentre(c);
 if(c==='vg')prepareCity(city);
 else{localGeometry(city,origin);const n=city.b.length;city.models=monuments(c,city,origin);assert.ok(city.b.length<n-20)}
 const points=c==='vg'?landmarks.filter(p=>noteOf(p.id)):highlights.filter(p=>p.c===c&&noteOf(p.name)&&!['Museo Guggenheim','Torre Iberdrola','Kursaal'].includes(p.name));
 assert.ok(points.length>=7);
 for(const p of points)assert.ok(city.models.some(m=>Math.hypot(m.x+origin.x-p.x,m.z+origin.z-p.z)<46),p.name);
 for(const m of city.models)for(const [color,f] of m.faces){
  assert.match(color,/^#[0-9a-f]{6}$/i,m.id);assert.ok(f.length>2);
  for(const v of f)assert.ok(v.every(Number.isFinite)&&v[1]>-1&&v[1]<175,m.id)
 }
});
for(const c of ['vg','bi','ss'])test(c+' · rótulos de calle con trazado, rango y segundo idioma',()=>{
 const data=json('names-'+c+'.json'),{rows,grid}=prepareStreets(data);
 assert.ok(rows.length>850&&grid.size>50);
 for(const r of rows){assert.ok(r.name&&r.len>=24);assert.ok(r.pts.every((p,i)=>!i||p[2]>=r.pts[i-1][2]))}
 const named=new Set(data.streets.map(s=>s[0]));
 for(const n of {vg:['Avenida de Gasteiz','Calle Eduardo Dato','Calle Francia'],bi:['Alameda Urquijo','Calle Ercilla'],ss:['Calle San Martín']}[c])assert.ok(named.has(n),n);
 assert.ok(data.streets.filter(s=>s[1]).length>data.streets.length/4)
});
test('El rectángulo del plano conserva medidas y giro',()=>{
 const a=.4,ring=[[-20,-8],[20,-8],[20,8],[-20,8]].map(([x,z])=>[x*Math.cos(a)-z*Math.sin(a)+5,z*Math.cos(a)+x*Math.sin(a)-3]);
 const f=frame(ring);
 assert.ok(Math.abs(f.L-40)<1e-6&&Math.abs(f.W-16)<1e-6&&Math.hypot(f.x-5,f.z+3)<1e-6)
});

test('Los hospitales conservan plantas, altura y emplazamiento de osoki3d',()=>{
 const city=load('vg');prepareCity(city);
 const get=id=>city.models.find(m=>m.id===id),box=m=>{const p=m.faces.flatMap(f=>f[1]);return [0,1,2].map(i=>[Math.min(...p.map(v=>v[i])),Math.max(...p.map(v=>v[i]))])};
 // Nine storeys at the core of Txagorritxu, ten in Consultas Externas and nine in wing B of Santiago.
 for(const [id,low,high] of [['hua',32,38],['consultas',35,41],['santiago',23,29]]){const [x,y,z]=box(get(id));assert.ok(y[1]>low&&y[1]<high,id+' '+y[1]);assert.ok(x[1]-x[0]<160&&z[1]-z[0]<215)}
 // The generic blocks underneath are gone, so nothing shows through the models.
 for(const [x,z] of [[-1187,-583],[-1215,-500],[-1409,-470],[696,425],[603,390],[650,368],[-770,-1010],[2725,-1562]])
  assert.ok(!city.b.some(b=>Math.abs(b[1]-x)<200&&Math.abs(b[2]-z)<200&&inside({x,z},b)),x+','+z);
 assert.ok(city.cleared.length>40)
});
