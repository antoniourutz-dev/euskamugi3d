import {asset} from './bizi-studio.js';
onmessage=({data:{id,city,quality}})=>{
 const image=asset(id,city,quality);
 postMessage({id,city,image},[image.data.buffer])
};
