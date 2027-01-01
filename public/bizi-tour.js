import {along} from './network.js';
import {tangent} from './realtime.js';
import {coachStyle} from './bizi-fleet.js';

const rad=180/Math.PI;
const metroOffset=({mode,k})=>mode==='rail'?21:mode==='tram'||/^TG/.test(k)?13:['A','B'].includes(k)?7.4:5.7;
export function viewAngle(t,w,h){
 const upright=w/h<.82;
 if(t.k==='Tren')return upright?-30:-54;
 const side=t.platformSide===1&&!t.section?-1:1;
 return side*(upright?(t.section?32:34):t.section?58:54)
}
export function chase(v){
 const back=metroOffset(v.t);
 if(v.track){
  const p=v.track(v.d-back),s=Math.max(7,back*.82),a=v.track(v.d-back-s),b=v.track(v.d-back+s);
  return {x:p.x,z:p.z,yaw:Math.atan2(b.x-a.x,b.z-a.z)*rad}
 }
 const a=along(v.t.path,v.d-back),b=along(v.t.path,v.d);
 const yaw=tangent(v.t.path,v.d-back,Math.max(7,back*.82));
 return {x:v.x+a.x-b.x,z:v.z+a.z-b.z,yaw:yaw*rad}
}
export function cameraDistance(t,w,h){
 const kind=coachStyle(t);
 const full=kind.tram?41:kind.rail?60:kind.bei?35:29;
 return Math.max(full,full*Math.min(2.65,h/w*1.04))
}
