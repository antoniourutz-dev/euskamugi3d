// Local browser storage for favourite stops across Vitoria-Gasteiz, Bilbao and Donostia.
const KEY='euskamugi3d.fav-stops';
const MAX_PER_CITY=12;

function readAll(storage){
 try{
  const raw=storage?.getItem(KEY);
  const parsed=raw?JSON.parse(raw):{};
  return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{}
 }catch{return {}}
}

function writeAll(data,storage){
 try{storage?.setItem(KEY,JSON.stringify(data));return true}catch{return false}
}

function validStop(s){
 return !!s&&typeof s.id==='string'&&s.id.length>0&&typeof s.name==='string'&&s.name.length>0&&Number.isFinite(s.x)&&Number.isFinite(s.z)
}

export function loadFavorites(city,storage=globalThis.localStorage){
 const list=readAll(storage)[city];
 return Array.isArray(list)?list.filter(validStop).slice(0,MAX_PER_CITY):[]
}

export function isFavoriteStop(city,id,storage=globalThis.localStorage){
 return loadFavorites(city,storage).some(s=>s.id===id)
}

export function toggleFavoriteStop(city,stop,storage=globalThis.localStorage){
 if(!city||!validStop(stop))return {saved:false,ok:false,list:loadFavorites(city,storage)};
 const all=readAll(storage);
 const list=Array.isArray(all[city])?all[city].filter(validStop):[];
 const idx=list.findIndex(s=>s.id===stop.id);
 let saved=false;
 if(idx>=0){
  list.splice(idx,1)
 }else{
  list.unshift({
   id:stop.id,
   name:stop.name,
   c:city,
   x:Math.round(stop.x),
   z:Math.round(stop.z),
   lines:Array.isArray(stop.lines)?stop.lines.slice(0,8):[],
   ...(stop.sub?{sub:String(stop.sub).slice(0,120)}:{})
  });
  saved=true
 }
 all[city]=list.slice(0,MAX_PER_CITY);
 const ok=writeAll(all,storage);
 return {saved,ok,list:all[city]}
}
