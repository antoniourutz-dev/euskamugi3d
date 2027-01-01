// Official Basque NORA street & portal geocoder fallback (/api/geocode).
import {project} from './network.js';

const validCities=new Set(['vg','bi','ss','ar']);

export function shouldQueryNora(query,localCount){
 const q=String(query||'').trim();
 if(q.length<4)return false;
 return localCount===0||(/\d/.test(q)&&localCount<3)
}

export function parseNoraItems(payload){
 if(!Array.isArray(payload?.results))return [];
 const out=[];
 for(const r of payload.results){
  if(!r||!validCities.has(r.c)||!Number.isFinite(r.lon+r.lat)||!r.name)continue;
  const [px,pz]=project(r.lon,r.lat);
  if(!Number.isFinite(px+pz))continue;
  const sub=['Callejero oficial NORA',r.locality,r.cp,r.acepcion,!r.exactPortal&&r.portal?'portal aprox.':'']
   .filter(Boolean).join(' · ');
  out.push({
   id:String(r.id||'nora-'+out.length),
   c:r.c,
   x:Math.round(px),
   z:Math.round(pz),
   name:String(r.name),
   sub,
   ico:'pin',
   nora:true,
   exactPortal:!!r.exactPortal
  })
 }
 return out
}

export async function noraSearch(query,city='',signal){
 const q=String(query||'').trim();
 if(q.length<2)return [];
 const params=new URLSearchParams({q});
 if(validCities.has(city))params.set('c',city);
 const r=await fetch('/api/geocode?'+params.toString(),{signal:signal||AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('NORA no disponible');
 return parseNoraItems(await r.json())
}

export function createNoraLookup(onChange){
 const cache=new Map();
 let timer=0,controller=null,lastKey='';
 function cancel(){
  clearTimeout(timer);timer=0;
  controller?.abort();controller=null;
  lastKey=''
 }
 function query(raw,city,localCount){
  const q=String(raw||'').trim();
  const c=validCities.has(city)?city:'';
  if(!shouldQueryNora(q,localCount)){
   cancel();
   return {query:q,loading:false,results:[],error:false}
  }
  const key=c+'|'+q.toLocaleLowerCase('es');
  if(cache.has(key)){
   cancel();
   return {query:q,loading:false,results:cache.get(key),error:false}
  }
  if(key===lastKey&&controller)return {query:q,loading:true,results:[],error:false};
  cancel();
  lastKey=key;
  const ac=new AbortController();
  controller=ac;
  timer=setTimeout(async()=>{
   timer=0;
   try{
    const results=await noraSearch(q,c,ac.signal);
    if(controller!==ac)return;
    controller=null;
    if(cache.size>=60)cache.delete(cache.keys().next().value);
    cache.set(key,results);
    onChange({query:q,loading:false,results,error:false})
   }catch(err){
    if(err?.name==='AbortError'||controller!==ac)return;
    controller=null;
    onChange({query:q,loading:false,results:[],error:true})
   }
  },300);
  return {query:q,loading:true,results:[],error:false}
 }
 return {query,cancel}
}
