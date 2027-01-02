import fs from 'node:fs';
import {createHash} from 'node:crypto';

// Same asset manifest for the local preview and the deployed worker.
// Arrasate uses the street graph and timetable on demand, without a 3D model.
const omitted=new Set(['data/model-ar.json','data/cab22.json','cab.js','cab.css','avenue.js','pavement.js','paving-worker.js','catedral.js','dashboard.js','tone.js','brand.svg','lib/nunito-400Regular.woff']);
export const inApp=f=>!omitted.has(f.replaceAll('\\','/'));
export function swSource(){
 const files=fs.readdirSync('public',{recursive:true}).map(f=>f.replaceAll('\\','/'))
  .filter(f=>!f.includes('\\')&&/^(?:[\w-]+|(?:lib|data)\/[\w.-]+)\.(?:css|js|html|bin|json|woff2?|webmanifest|png|svg|ico)$/.test(f)
    &&inApp(f)&&f!=='sw.js').sort();
 const template=fs.readFileSync('public/sw.js','utf8');
 const digest=createHash('sha256').update(template);
 for(const f of files)digest.update(f).update(fs.readFileSync('public/'+f));
 return template.replace('__VERSION__',digest.digest('hex').slice(0,16)).replace('/*ASSETS*/',JSON.stringify(files.map(f=>'/'+f)).slice(1,-1))
}
