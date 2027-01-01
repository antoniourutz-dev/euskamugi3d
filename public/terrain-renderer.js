import {terrainMap} from './ground.js';

// A WebGL texture has immutable storage after its first upload. Hand the finished
// canvas to the scene only once it has its final size and a painted street map.
export function baseTerrain(tiles,canvas,res,x,z,span,attach){
 return new Promise((resolve,reject)=>{
  tiles.paint(canvas,res,x,z,span,()=>{
   try{attach(canvas);resolve()}catch(error){reject(error)}
  },reject)
 })
}
function copyTile(bitmap,canvas,res){
 if(bitmap.width!==res||bitmap.height!==res)return false;
 canvas.width=canvas.height=res;
 // Keep the staging surface CPU-backed. Some devices return an opaque black
 // bitmap after a cross-context transfer. Unlit terrain always has a light fill.
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
 ctx.drawImage(bitmap,0,0);
 const [r,g,b,a]=ctx.getImageData(res>>1,res>>1,1,1).data;
 return a>0&&Math.max(r,g,b)>32
}

// Keep the previous tile in view until its replacement has been rasterised.
export function terrainRenderer(city){
 let worker,serial=0;
 const jobs=new Map();
 function finish(id,bitmap){
  const job=jobs.get(id);
  if(!job){bitmap?.close();return}
  jobs.delete(id);clearTimeout(job.timer);
  const {canvas,res,x,z,span,done,fail}=job;
  let painted=false;
  if(bitmap){
   try{painted=copyTile(bitmap,canvas,res)}catch{}finally{bitmap.close()}
  }
  if(!painted){
   try{terrainMap(city,res,x,z,span,canvas)}
   catch(error){fail(error);return}
   if(bitmap)fallback()
  }
  done()
 }
 function fallback(){
  worker?.terminate();worker=null;
  for(const id of jobs.keys())finish(id)
 }
 if(city.buffer&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&(!city.backdrop||city.terrainImage)){
  try{
   worker=new Worker(new URL('./terrain-worker.js',import.meta.url),{type:'module'});
   worker.onmessage=({data})=>finish(data.id,data.bitmap);
   worker.onerror=worker.onmessageerror=fallback;
   const {origin,buffer,extra,terrainImage:map}=city;
   worker.postMessage({origin,buffer,extra,backdrop:map&&{...city.backdrop,map}},map?[buffer,map]:[buffer])
  }catch{fallback();city.terrainImage?.close()}
 }
 return {
  async:!!worker,
  paint(canvas,res,x,z,span,done,fail=()=>{}){
   const id=++serial;
   jobs.set(id,{canvas,res,x,z,span,done,fail,timer:worker?setTimeout(fallback,6500):null});
   if(!worker)return finish(id);
   try{worker.postMessage({id,res,x,z,span})}catch{fallback()}
  },
  dispose(){
   worker?.terminate();
   for(const job of jobs.values()){clearTimeout(job.timer);job.fail(new Error('Mapa cerrado'))}
   jobs.clear()
  }
 }
}
