import {streetGraph} from './graph.js';
import {router} from './router.js';
let graph,plan,serial;
self.onmessage=async({data})=>{
 const {id,version,stops,...args}=data;
 try{
  graph??=await fetch('./data/streets.json').then(r=>r.json()).then(streetGraph);
  if(!plan||serial!==version){plan=router(graph,stops);serial=version}
  self.postMessage({id,options:plan(args)});
 }catch(e){self.postMessage({id,error:e.message})}
};
