import './entry.mjs';
import fs from 'node:fs';
import {inApp,swSource} from './pwa-build.mjs';
import {buildZones} from './zones-build.mjs';
await buildZones(process.env.VERCEL==='1');
for(const file of fs.readdirSync('public',{recursive:true})){
  const path=file.replaceAll('\\','/');
  if(!inApp(path)||!fs.statSync('public/'+path).isFile())continue;
  const target='dist/'+path;
  fs.mkdirSync(target.slice(0,target.lastIndexOf('/')),{recursive:true});
  if(path==='sw.js')fs.writeFileSync(target,swSource());
  else fs.copyFileSync('public/'+path,target);
}
if(process.env.VERCEL_ENV==='preview')fs.copyFileSync('scripts/viewports.html','dist/viewports.html');
