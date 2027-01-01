// Decodes the packaged maps so scripts/urban.py can read the three cities alike.
// node scripts/urban-dump.mjs <carpeta de trabajo>
import fs from 'node:fs';
import {model27,graph27} from '../public/geometry27.js';
const out=process.argv[2];
if(!out)throw Error('Indica la carpeta de trabajo');
const raw=f=>fs.readFileSync('public/data/'+f),json=f=>JSON.parse(raw(f));
const buffer=f=>{const b=raw(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
fs.mkdirSync(out,{recursive:true});
for(const c of ['vg','bi','ss']){
 const m=c==='vg'?json('city.json'):model27(buffer('model-'+c+'.bin'));
 const g=c==='vg'?json('streets.json'):graph27(buffer('walk-'+c+'.bin'));
 const s=json(c==='vg'?'places.json':'search-'+c+'.json');
 const atlas=c==='vg'?json('cab22.json'):null,gaps=atlas?.gaps||[];
 // The walking graph leaves some carriageways unnamed. The Gasteiz atlas names them.
 const named=(atlas?.roads||[]).filter(r=>r[4]&&r[0]<4&&!/^McDrive/.test(atlas.names[r[4]])).map(r=>{
  let x=0,z=0;const pts=[];
  for(let i=5;i<r.length;i+=2)pts.push([(x+=r[i])/10,(z+=r[i+1])/10]);
  return [atlas.names[r[4]],pts]
 });
 fs.writeFileSync(out+'/'+c+'.json',JSON.stringify({b:m.b,r:m.r,a:m.a,shore:m.shore||[],nodes:g.nodes,edges:g.edges,names:g.names,streets:s.streets,gaps,named}))
}
