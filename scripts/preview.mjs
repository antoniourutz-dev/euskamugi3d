import './entry.mjs';
import {createServer} from 'node:http';
import fs from 'node:fs';
import {swSource} from './pwa-build.mjs';
import path from 'node:path';
import edge from '../edge.js';
const flag=process.argv.indexOf('--port');
const port=Number(flag>0?process.argv[flag+1]:process.env.PORT)||4173,origin='http://127.0.0.1:'+port;
const server=createServer(async (req,res)=>{
  try{
    const url=new URL(req.url,origin);
    if(url.pathname.startsWith('/api/')||process.argv.includes('--built')){
      const handler=process.argv.includes('--built')?(await import('../dist/server/index.js')).default:edge;
      const r=await handler.fetch(new Request(url));
      const body=Buffer.from(await r.arrayBuffer());
      const headers=Object.fromEntries(r.headers);delete headers['content-encoding'];delete headers['content-length'];
      res.writeHead(r.status,headers);res.end(body);return;
    }
    const p=path.resolve('public','.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(!p.startsWith(path.resolve('public')+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
    const type={'.bin':'application/octet-stream','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.woff':'font/woff','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json','.svg':'image/svg+xml'}[path.extname(p)];
    res.writeHead(200,{'Content-Type':type||'text/plain','Cache-Control':'no-store'});if(url.pathname==='/sw.js')res.end(swSource());else fs.createReadStream(p).pipe(res);
  }catch(e){console.error(e.message);if(!res.headersSent)res.writeHead(e.name==='TimeoutError'?504:500);res.end()}
});
server.listen(port,'127.0.0.1',()=>console.log('Local',origin));
