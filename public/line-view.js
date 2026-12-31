import {icon} from './icons.js';

// Keep this preference local to the current map. Choosing a vehicle explicitly
// from the list returns to the moving fleet and leaves all line filters intact.
export function lineView(refresh){
 const group=document.getElementById('lineDisplay');
 let show=true;
 const moving=document.createElement('button'),lines=document.createElement('button');
 moving.innerHTML=icon('radar',16)+'Con vehículos';
 lines.innerHTML=icon('directions',16)+'Solo líneas';
 group.replaceChildren(moving,lines);
 function set(value){
  show=value;
  moving.setAttribute('aria-pressed',String(value));
  lines.setAttribute('aria-pressed',String(!value))
 }
 set(true);
 group.onclick=e=>{
  const button=e.target.closest('button');
  if(!button||show===(button===moving))return;
  set(button===moving);
  refresh(show)
 };
 return {get vehicles(){return show},restore(){if(!show)set(true)}}
}
