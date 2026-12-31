import {groupKey} from './transit-groups.js';
import {asset} from './bizi-studio.js';

const schemes={
 tram:['#83d42f','#f3ffe4','#215269','#76c92b'],
 bei:['#10b7a4','#f3fff2','#215368','#09b4a1'],
 metro:['#d9e8e8','#ff4934','#133c54','#e93e32'],
 topo:['#1674d2','#e1f8ff','#173d5e','#2288e7'],
 rail:['#148ccb','#f0f9f8','#173e51','#1373ae'],
 train:['#f9ffff','#b03364','#31586a','#f03948'],
 regional:['#a35ce0','#f6f4ff','#2c4965','#813cb2'],
 funicular:['#e9503b','#fff5cd','#25506b','#ec7229'],
 bi:['#e9363b','#fff8e9','#214962','#f43c35'],
 ss:['#13a7c7','#dbf9ee','#203e60','#08a3c6'],
 vg:['#2cb369','#dbf782','#1c5269','#21af6b']
};
export function coachStyle(t){
 const operator=t.operator||(typeof t.op==='string'?t.op:'vg');
 const key=groupKey({...t,operator}),city=operator==='bilbobus'?'bi':operator==='dbus'?'ss':'vg';
 const [coat,trim,glass,nose]=schemes[key]||schemes[city];
 const regional=key==='regional'&&t.livery;
 return {key,city,coat:regional||coat,trim,glass,nose:regional||nose,tram:key==='tram',metro:key==='metro',rail:!['urban','bei','regional','other'].includes(key),express:key==='train',bei:key==='bei'}
}
const pictures=new Map();
export function propImage(id){
 return cachedPicture(id,'vg')
}
export function miniature(t){
 const {key,city}=coachStyle(t),id=key==='funicular'?'train':key==='other'?'urban':key;
 return cachedPicture('icon-'+id,city)
}
function cachedPicture(id,city){
 const name=city+id;
 if(!pictures.has(name)){
  const {width,height,data}=asset(id,city);
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  canvas.getContext('2d').putImageData(new ImageData(data,width,height),0,0);
  pictures.set(name,canvas)
 }
 return pictures.get(name)
}

// Reuse the same cached, locally rendered vehicle art in route details.
export function fleetPortrait(t){
 const source=miniature(t),canvas=document.createElement('canvas');
 canvas.setAttribute('aria-hidden','true');
 canvas.className='fleetPortrait';canvas.width=source.width;canvas.height=source.height;
 canvas.getContext('2d').drawImage(source,0,0);
 return canvas
}
