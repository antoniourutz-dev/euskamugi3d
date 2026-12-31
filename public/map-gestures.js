import {orbit,frameOffset} from './follow-view.js';
import {clamp} from './network.js';

const span=([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const angle=([a,b])=>Math.atan2(b[1]-a[1],b[0]-a[0]);
const midpoint=([a,b])=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const separation=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const turn=(a,b)=>Math.atan2(Math.sin(angle(b)-angle(a)),Math.cos(angle(b)-angle(a)))*180/Math.PI;

// A ray near the horizon may never intersect the ground within the city.
function onMap(cam,[x,y]){
 const p=cam.groundAt?.(x,y),s=cam.state;
 return p&&Math.hypot(p.x-s.x,p.z-s.z)<s.dist*3?p:null
}

// Exact ground projection also handles tilt and asymmetric viewports under the panels.
export function translateView(cam,prev,next,scale=1,degrees=0){
 const anchor=onMap(cam,prev);
 if(scale!==1||degrees)cam.move({dist:cam.state.dist*scale,yaw:cam.state.yaw+degrees},true);
 const end=anchor&&onMap(cam,next);
 if(end)cam.move({x:cam.state.x+anchor.x-end.x,z:cam.state.z+anchor.z-end.z},true);
 else cam.shift(prev[0]-next[0],prev[1]-next[1],true)
}

// Ignore minor pinch jitter. A deliberate twist can begin at any point in a pan or pinch.
export function pairIntent(first,current,mode=''){
 const start=span(first),end=span(current);
 if(Math.min(start,end)<16)return 'rebase';
 const delta=Math.abs(start-end),shift=separation(midpoint(first),midpoint(current));
 const moving=delta>Math.max(4,start*.065)||shift>9;
 if(mode==='rotate')return mode;
 if(Math.min(start,end)>36&&Math.abs(turn(first,current))>=(moving||mode==='zoom'?16:11))return 'rotate';
 return moving||mode==='zoom'?'zoom':''
}

export function twoFingers(cam,prev,next,tracking,w,h,rotate=false){
 const from=midpoint(prev),to=midpoint(next);
 if(Math.min(span(prev),span(next))<16)return;
 const scale=clamp(span(prev)/span(next),.2,5);
 const degrees=rotate?turn(prev,next):0;
 if(!tracking)return translateView(cam,from,to,scale,degrees);
 cam.move({yaw:cam.target.yaw+degrees,dist:cam.target.dist*scale},true);
 frameOffset(cam,to[0]-from[0],to[1]-from[1],w,h)
}

export function mapGestures(el,cam,{tracking,draw,tap,hover,start,signal}){
 const points=new Map();
 let previous,first,pending=0,mode='',canTap=false,drag=false,rotate=false,pan=false,origin,threshold;
 const values=()=>Array.from(points.values());
 const local=e=>[e.clientX-origin.left,e.clientY-origin.top];
 const rebase=()=>{previous=first=values();drag=false;mode=''};
 function flush(){
  if(!pending)return;
  cancelAnimationFrame(pending);pending=0;
  const next=values();
  if(next.length===2){
   const intent=pairIntent(first,next,mode);
   if(intent==='rebase'||span(next)<16){rebase();return}
   if(!intent)return;
   mode=intent;
   twoFingers(cam,previous,next,tracking(),origin.width,origin.height,mode==='rotate')
  }else if(next.length===1){
   if(!drag&&separation(first[0],next[0])<threshold)return;
   drag=true;canTap=false;
   const dx=next[0][0]-previous[0][0],dy=next[0][1]-previous[0][1];
   if(tracking()&&pan)frameOffset(cam,dx,dy,origin.width,origin.height);
   else if(tracking()||rotate)orbit(cam,dx,dy);
   else translateView(cam,previous[0],next[0])
  }else return;
  previous=next;draw()
 }
 function cancel(){
  if(pending)cancelAnimationFrame(pending);
  pending=0;points.clear();canTap=false;el.classList.remove('grabbing')
 }
 const on=(t,f)=>el.addEventListener(t,f,{signal,passive:false});
 on('contextmenu',e=>e.preventDefault());
 for(const event of ['gesturestart','gesturechange','gestureend','touchmove'])on(event,e=>{if(e.cancelable)e.preventDefault()});
 on('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button===1)return;
  flush();
  if(!points.size){
   origin=el.getBoundingClientRect();
   threshold=e.pointerType==='touch'?7:4;
   start?.();canTap=e.button===0;pan=e.shiftKey;rotate=e.button===2||e.ctrlKey||pan;
   cam.hold?.(tracking())
  }else canTap=false;
  el.setPointerCapture(e.pointerId);
  points.set(e.pointerId,local(e));rebase();el.classList.add('grabbing')
 });
 on('pointermove',e=>{
  if(!points.has(e.pointerId)){
   if(!points.size&&e.pointerType!=='touch')hover?.(e);
   return
  }
  const p=local(e);
  points.set(e.pointerId,p);
  if(canTap&&separation(first[0],p)>=threshold)canTap=false;
  // Combine both pointer updates in a single frame, even on high-rate touchscreens.
  if(!pending)pending=requestAnimationFrame(flush)
 });
 on('pointerup',e=>{
  if(!points.has(e.pointerId))return;
  flush();
  const p=local(e),select=canTap&&points.size===1&&separation(first[0],p)<threshold;
  points.delete(e.pointerId);canTap=false;rebase();
  if(!points.size)el.classList.remove('grabbing');
  if(select)tap(p[0],p[1],e.pointerType==='touch')
 });
 for(const event of ['pointercancel','lostpointercapture'])on(event,e=>{if(points.has(e.pointerId))cancel()});
 window.addEventListener('blur',cancel,{signal});
 window.addEventListener('resize',()=>{
  if(!points.size)return;
  const rect=el.getBoundingClientRect();
  if(Math.abs(rect.width-origin.width)>8||Math.abs(rect.height-origin.height)>origin.height*.35)cancel();
  else{
   for(const [id,[x,y]] of points)points.set(id,[x+origin.left-rect.left,y+origin.top-rect.top]);
   origin=rect;canTap=false;rebase()
  }
 },{signal});
 signal?.addEventListener('abort',cancel,{once:true});
 return cancel
}
