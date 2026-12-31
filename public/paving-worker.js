import {tile} from './pavement.js';
import {tone} from './tone.js';
// Only the next neighbourhood is sent across, never the whole OpenStreetMap
// extract. Pixel ownership transfers to the renderer rather than copying.
self.onmessage=({data:{region,center,index,palette,size,scale,light,gold}})=>{
 const lut=new Map();
 function color(c){
  if(!lut.has(c))lut.set(c,tone(c,1-light,gold));
  return lut.get(c)
 }
 const next=tile(region,center,size,scale,color);
 self.postMessage({index,next,palette},[next.buf.buffer])
}
