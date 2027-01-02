import './entry.mjs';
import {buildZones} from './zones-build.mjs';
await buildZones(false);
import fs from 'node:fs';
import {swSource,inApp} from './pwa-build.mjs';
import {gzipSync} from 'node:zlib';
import path from 'node:path';
const data={};
for(const name of fs.readdirSync('public',{recursive:true})){
  const file=path.join('public',name);
  if(!fs.statSync(file).isFile()||!inApp(name))continue;
  const mime={'.bin':'application/octet-stream','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.woff':'font/woff','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'}[path.extname(name)];
  if(!mime)throw Error('Tipo desconocido '+name);
  data['/'+name.replaceAll('\\','/')]=[mime,gzipSync(name==='sw.js'?swSource():fs.readFileSync(file),{level:9}).toString('base64')];
}
if(!data['/index.html']||!data['/data/city.json']||!data['/data/network.json'])throw Error('Faltan datos');
const wxHelpers=fs.readFileSync('public/weather-alerts.js','utf8').replace(/^export /gm,'');
const code=fs.readFileSync('edge.js','utf8')
 .replace("import photos from './camera-list.json' with {type:'json'};",()=>'const photos='+fs.readFileSync('camera-list.json','utf8').trim()+';')
 .replace("import {parseAemetAtomLinks,parseAemetCap,parseEuskalmetAlerts,dedupeWeatherAlerts} from './public/weather-alerts.js';",()=>wxHelpers)+'\nconst assets='+JSON.stringify(data)+';\n';
fs.mkdirSync('dist/server',{recursive:true});
fs.mkdirSync('dist/.openai',{recursive:true});
if(fs.existsSync('.openai/hosting.json'))fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
fs.writeFileSync('dist/server/index.js',code);
console.log('Worker listo',Object.keys(data).length,code.length,gzipSync(code).length);
