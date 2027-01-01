import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import edge from '../edge.js';

// Stream larger GTFS feeds without buffering them in the Node function.
export default async function handler(req,res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405,{'Cache-Control':'no-store'}).end();
    return;
  }
  const url = new URL(req.url,'https://euskamugi.local');
  const isRewrite = url.pathname === '/api/index' || url.pathname === '/api' || url.pathname === '/api/index.js';
  const route = isRewrite ? url.searchParams.get('route') : url.pathname.slice(5);
  if (!route || !/^[a-zA-Z0-9_/-]+$/.test(route)) {
    res.writeHead(404,{'Cache-Control':'no-store'}).end();
    return;
  }
  const target = new URL('https://euskamugi.local/api/'+route);
  for (const [k,v] of url.searchParams) {
    if (isRewrite && k === 'route') continue;
    target.searchParams.append(k,v);
  }
  try {
    const response = await edge.fetch(new Request(target,{method:req.method}));
    res.writeHead(response.status,Object.fromEntries(response.headers));
    if (!response.body || req.method === 'HEAD') return res.end();
    await pipeline(Readable.fromWeb(response.body),res);
  } catch (err) {
    if (err?.code === 'ERR_STREAM_PREMATURE_CLOSE' || err?.name === 'AbortError') return;
    if (!res.headersSent) res.writeHead(503,{'Cache-Control':'no-store'}).end('Servicio no disponible');
    else res.destroy();
  }
}
