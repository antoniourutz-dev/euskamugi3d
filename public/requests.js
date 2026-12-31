// Some municipal endpoints fail on simultaneous reads. Serialize them per viewer.
export function mobilityQueue(read,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
 let municipal=Promise.resolve();
 const pending=new Map();
 function request(key){
  if(pending.has(key))return pending.get(key);
  async function attempt(){
   if(key==='bikes')return read(key);
   const one=municipal.then(()=>read(key));
   municipal=one.catch(()=>false).then(()=>wait(450));
   return one
  }
  async function run(){
   for(let i=0;i<2;i++){
    try{if(await attempt())return true}catch{}
    if(!i)await wait(8000);
   }
   return false
  }
  const task=run().finally(()=>pending.delete(key));
  pending.set(key,task);
  return task
 }
 return request
}
