import './entry.mjs';
import {createServer} from 'node:http';
import fs from 'node:fs';
import {swSource} from './pwa-build.mjs';
import path from 'node:path';
import edge from '../edge.js';
const flag=process.argv.indexOf('--port');
const port=Number(flag>0?process.argv[flag+1]:process.env.PORT)||4173,origin='http://127.0.0.1:'+port;
const vercel=JSON.parse(fs.readFileSync('vercel.json','utf8'));
const secHeaders=Object.fromEntries((vercel.headers.find(h=>h.source==='/(.*)')?.headers||[]).map(h=>[h.key,h.value]));
const server=createServer(async (req,res)=>{
  try{
    const url=new URL(req.url,origin);
    if(url.pathname.startsWith('/api/')||process.argv.includes('--built')){
      const handler=process.argv.includes('--built')?(await import('../dist/server/index.js')).default:edge;
      const r=await handler.fetch(new Request(url));
      const body=Buffer.from(await r.arrayBuffer());
      const headers={...secHeaders,...Object.fromEntries(r.headers)};delete headers['content-encoding'];delete headers['content-length'];
      res.writeHead(r.status,headers);res.end(body);return;
    }
    if(url.pathname==='/'&&!url.searchParams.has('modo')){
      const city=url.searchParams.get('ciudad');
      if(city==='bi'||city==='ss'){res.writeHead(307,{...secHeaders,Location:'/viaje.html'+url.search});res.end();return}
    }
    const target=url.pathname==='/'?(url.searchParams.has('modo')?'/index.html':'/mapa.html'):url.pathname;
    const p=path.resolve('public','.'+target);
    if(!p.startsWith(path.resolve('public')+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404,{...secHeaders,'Cache-Control':'no-store'});res.end();return}
    const type={'.bin':'application/octet-stream','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.woff':'font/woff','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'}[path.extname(p)];
    res.writeHead(200,{...secHeaders,'Content-Type':type||'text/plain; charset=utf-8','Cache-Control':'no-store'});if(target==='/sw.js')res.end(swSource());else fs.createReadStream(p).pipe(res);
  }catch(e){console.error(e.message);if(!res.headersSent)res.writeHead(e.name==='TimeoutError'?504:500);res.end()}
});
server.listen(port,'127.0.0.1',()=>console.log('Local',origin));
