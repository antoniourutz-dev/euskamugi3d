import {model27,localGeometry} from './geometry27.js';
import {terrainMap} from './ground.js';

let city;
self.onmessage=({data})=>{
 if(data.buffer){
  city=localGeometry(model27(data.buffer),data.origin);
  city.bounds=true;city.backdrop=data.backdrop;
  return
 }
 const {id,res,x,z,span}=data;
 const canvas=terrainMap(city,res,x,z,span,new OffscreenCanvas(res,res));
 const bitmap=canvas.transferToImageBitmap();
 self.postMessage({id,bitmap},[bitmap])
};
