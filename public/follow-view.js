import {clamp} from './network.js';

// Shifting the framing in screen space leaves the moving world-space target intact.
export const neutral={panX:0,panY:0};
export function frameOffset(cam,dx,dy,w,h){
 const limitX=Math.min(w*.28,Math.max(28,(w/2-Math.abs(cam.target.ox||0))*.64));
 const limitY=Math.min(h*.25,Math.max(28,(h/2-Math.abs(cam.target.oy||0))*.55));
 cam.move({
  panX:clamp((cam.target.panX||0)+dx,-limitX,limitX),
  panY:clamp((cam.target.panY||0)+dy,-limitY,limitY)
 },true)
}
export function orbit(cam,dx,dy){
 cam.move({yaw:cam.target.yaw+dx*.33,tilt:cam.target.tilt+dy*.22},true)
}
// Carry the user's framing forward as new positions arrive. Native Leaflet gestures
// and inertia must finish before the camera can be advanced by the live feed.
export function leafletFollow(map,offset=()=>({ox:0,oy:0})){
 let key=null,position=null,dx=0,dy=0,moving=false,internal=false;
 function reset(){key=position=null;dx=dy=0;moving=false}
 function render(force=false){
  if(!position||moving)return;
  const z=map.getZoom(),p=map.project(position,z),size=map.getSize();
  const {ox,oy}=offset();
  const limitX=Math.min(size.x*.31,Math.max(20,size.x*.43-Math.abs(ox)));
  const limitY=Math.min(size.y*.28,Math.max(20,size.y*.43-Math.abs(oy)));
  dx=clamp(dx,-limitX,limitX);dy=clamp(dy,-limitY,limitY);
  const x=p.x+dx-ox,y=p.y+dy-oy,c=map.project(map.getCenter(),z);
  // Don't rebuild layers to account for subpixel rounding in the map.
  if(!force&&Math.abs(x-c.x)<.55&&Math.abs(y-c.y)<.55)return;
  const target=map.unproject([x,y],z);
  internal=true;
  try{map.panTo(target,{animate:false})}finally{internal=false}
 }
 map.on('movestart',()=>{if(!internal&&key)moving=true});
 map.on('moveend',()=>{
  if(internal||!moving)return;
  moving=false;
  if(!position)return;
  const z=map.getZoom(),p=map.project(position,z),c=map.project(map.getCenter(),z);
  const {ox,oy}=offset();dx=c.x-p.x+ox;dy=c.y-p.y+oy;
  render()
 });
 return {
  reset,render,
  update(id,point){
   if(id!==key){reset();key=id}
   position=point;
   if(id)render()
  },
  center(){
   if(!key||!position)return false;
   dx=dy=0;moving=false;render(true);return true
  }
 }
}
