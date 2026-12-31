import {local} from './realtime.js';
import {hh} from './enlace.js';
import {liveStatus} from './live-status.js';
const $=id=>document.getElementById(id);
export function cityClock(onRefresh){
 let active=false;
 const update=liveStatus(onRefresh);
 function render(){
  const t=Math.floor(local().time);
  $('hour').innerHTML=hh(t)+'<small>:'+String(t%60).padStart(2,'0')+'</small>';
  $('calendar').textContent=new Date().toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short',timeZone:'Europe/Madrid'})
 }
 setInterval(()=>{if(active&&!document.hidden)render()},1000);
 return {update,open(on){active=on;if(on){render();update([],true)}}}
}
