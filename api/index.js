import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import edge from '../edge.js';

// Stream larger GTFS feeds without buffering them in the Node function.
export default async function handler(req,res) {
  const url = new URL(req.url,'https://euskamugi.local');
  const route = url.pathname === '/api/index' || url.pathname === '/api' || url.pathname === '/api/index.js'
    ? url.searchParams.get('route') : url.pathname.slice(5);
  if (!route || !/^[a-zA-Z0-9_/-]+$/.test(route)) {
    res.writeHead(404).end();
    return;
  }
  const response = await edge.fetch(new Request('https://euskamugi.local/api/'+route,{method:req.method}));
  res.writeHead(response.status,Object.fromEntries(response.headers));
  if (!response.body || req.method === 'HEAD') return res.end();
  await pipeline(Readable.fromWeb(response.body),res);
}
