import {local} from './realtime.js';
import {sunlight} from './context.js';
const key='gasteiz-light29';
let mode='day';
try{const v=localStorage.getItem(key);if(['day','night','auto'].includes(v))mode=v}catch{}
export function lighting(sky){
 if(mode==='auto')return sky;
 return {light:+(mode==='day'),phase:.32,gold:0,clouds:.09}
}
function updateMap(){
 const now=local();
 document.documentElement.dataset.light=lighting(sunlight(null,now.day,now.time)).light>.36?'day':'night'
}
if(typeof document!=='undefined'){
 const field=document.querySelector('#light29');
 if(field){
  field.value=mode;
  field.onchange=()=>{
   mode=field.value;
   try{localStorage.setItem(key,mode)}catch{}
   updateMap();
   window.dispatchEvent(new Event('maplighting'))
  };
  updateMap();setInterval(updateMap,60000)
 }
}
