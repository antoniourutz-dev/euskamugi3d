import {townPoints} from './metropolitan.js';
import {townCentre,highlights,town,codes} from './territory.js';

export const cities=['vg','bi','ss'];
export function placesFor(city){
 if(!city)return cities.map(townCentre);
 const local=highlights.filter(p=>p.c===city);
 const airport=townPoints(city).find(p=>p.name.startsWith('Aeropuerto'));
 if(airport)local.push(airport);
 return [townCentre(city),...local].map(p=>({...p,ico:p.ico||(/tren/.test(p.name)?'rail':/Intermodal|autobuses/.test(p.name)?'bus':/Aeropuerto/.test(p.name)?'plane':'pin')}))
}
export function localPoint(p){
 if(!p)return null;
 return {...p,c:p.c||town(p.x,p.z)}
}
export function promptPlaces(city,other){
 return placesFor(city).filter(p=>!other||Math.hypot(p.x-other.x,p.z-other.z)>5)
}
export function mapPoint(x,z,name,lookup,nearby){
 const c=town(x,z);
 if(!c)return null;
 let label=name||nearby?.(c,x,z);
 if(!label){
  let nearest=60;
  for(const [a,b,n] of lookup||[]){
   const d=Math.hypot(x-a,z-b);
   if(d<nearest){nearest=d;label='Junto a '+n}
  }
 }
 return {x,z,c,name:label||codes[c]+' · '+(42.85-z/111100).toFixed(4)+', '+(x/81740-2.675).toFixed(4)}
}
