import {render,project} from './bizi-render.js';
import {model,residents} from './bizi-models.js';
import {town} from './bizi-town.js';
export function asset(id,city,quality){
 if(id==='town'){
  const boxes=town(city);
  for(const [x,z,i] of [[-8.5,-2.07,0],[-10.34,-2.1,1],[8.32,-3,5],[3.86,-4.01,7],[13.46,2.1,0],[-13.43,-2.86,2]]){
   for(const [a,d,y,w,b,h,c] of model('person',residents[i]))boxes.push([a+x,d+z,y+.06,w,b,h,c])
  }
  return render(boxes,36*quality,26*quality,quality,18*quality,13*quality)
 }
 let [type,key,phase]=id.split('-');
 const card=type==='icon',person=type==='actor';
 const m=person?model('person',residents[+key],false,+phase):model(key,city,card);
 if(card){
  const k={all:39,air:28,bike:47,taxi:37}[key]||32;
  return render(m,210,150,k,105,key==='air'?98:115,key==='bike'?.39:.67,key==='air'?.63:.36,false)
 }
 const k=person?78:60;
 return render(m,person?146:756,person?172:372,k,person?73:378,person?136:249,undefined,undefined,false)
}
