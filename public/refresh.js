import {compile,covered} from './network.js';
self.onmessage=async({data:day})=>{
  try{
    const bytes=await Promise.all(['euskotren','tuvisa'].map(async op=>{
      let r=await fetch('/api/'+op+'/gtfs',{signal:AbortSignal.timeout(28000)});
      if(!r.ok)throw Error();
      const b=new Uint8Array(await r.arrayBuffer());
      if(b[0]!==80||b[1]!==75||b.length>12582912)throw Error();
      return b;
    }));
    const net=compile(bytes);
    if(!covered(net,day))throw Error();
    net.day=day;self.postMessage(net)
  }catch{self.postMessage(null)}
};
