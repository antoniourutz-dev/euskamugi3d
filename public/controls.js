import {frameOffset} from './follow-view.js';
import {mapGestures} from './map-gestures.js';
import {clamp} from './network.js';
const $=id=>document.getElementById(id);
export function controls(cam,map,{pick,reset,dirty,tracking,recenter,describe,close,search,tell,choose}){
 const pressed=new Set();
 const nav=$('map'),tip=$('tip');
 function hideTip(){tip.hidden=true}
 function click(id,cb){$(id).onclick=()=>{hideTip();cb();dirty()}}
 click('closer',()=>cam.zoom(.72));click('far',()=>cam.zoom(1/.72));
 click('rotateLeft',()=>cam.move({yaw:cam.target.yaw-30}));
 click('rotateRight',()=>cam.move({yaw:cam.target.yaw+30}));
 click('north',()=>cam.move({yaw:Math.round(cam.target.yaw/360)*360}));
 click('flat',()=>cam.move({tilt:cam.target.tilt<5?47:0}));
 $('fit').onclick=()=>{if(tracking())return recenter();reset()};
 $('full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{tell('La pantalla completa requiere abrir el visor en el navegador.')}
 };
 nav.oncontextmenu=e=>e.preventDefault();
 nav.addEventListener('wheel',e=>{
   e.preventDefault();hideTip();
   if(e.shiftKey)cam.move({tilt:cam.target.tilt+e.deltaY*.08});
   else cam.zoom(Math.exp(clamp(e.deltaY*(e.deltaMode?.04:.00135),-.6,.6)),tracking()?undefined:e.clientX,e.clientY);
   dirty()
 },{passive:false});
 mapGestures(nav,cam,{
   tracking,draw:dirty,start:hideTip,
   hover(e){
    const x=e.clientX,y=e.clientY,item=map.hit(x,y);nav.style.cursor=item?'pointer':'grab';
    if(!item){hideTip();return}
    tip.textContent=describe(item);tip.hidden=false;
    tip.style.left=clamp(x+14,5,innerWidth-tip.offsetWidth-6)+'px';tip.style.top=Math.max(4,y-tip.offsetHeight-13)+'px'
   },
   tap(x,y,touch){
    if(choose(x,y))return;
    const item=map.hit(x,y,touch,true);
    if(item)pick(item)
    else if(!tracking())close(false)
   }
 });
 nav.onpointerleave=hideTip;
 const navigationKey=e=>e.key==='='?'+':e.key.toLowerCase();
 document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==='Escape'){
    close(true);return;
  }
  if(e.target.matches('input,select,textarea'))return;
  if(e.key==='/'){e.preventDefault();search();return}
  if(e.key==='Home'){e.preventDefault();if(tracking())recenter();else reset();return}
  const key=navigationKey(e);
  if(!['arrowleft','arrowright','arrowdown','arrowup','q','e','+','-','z','x'].includes(key))return;
  e.preventDefault();pressed.add(key);
 });
 document.addEventListener('keyup',e=>pressed.delete(navigationKey(e)));
 window.addEventListener('blur',()=>pressed.clear());
 return dt=>{
  if(!pressed.size||document.querySelector('dialog[open]'))return;
  const has=k=>Number(pressed.has(k)),dx=has('arrowright')-has('arrowleft'),dy=has('arrowdown')-has('arrowup'),yaw=has('e')-has('q'),zoom=has('-')-has('+'),tilt=has('z')-has('x');
  if(dx||dy||yaw||zoom||tilt){
    hideTip();
    const speed=202*dt;
    if(tracking())frameOffset(cam,-dx*speed,-dy*speed,innerWidth,innerHeight);
    else cam.shift(dx*speed,dy*speed,true);
    cam.move({yaw:cam.state.yaw+yaw*64*dt,tilt:cam.state.tilt+tilt*45*dt,dist:cam.state.dist*Math.exp(zoom*dt)},true);dirty()
  }
 }
}
