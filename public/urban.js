// Buildings absent from the base map and the built-up ground between them.
// scripts/urban.py writes the file. Coordinates are deltas in whole metres.
const open=(row,from=0,origin)=>{
 const out=[];let x=-(origin?.x||0),z=-(origin?.z||0);
 for(let i=from;i<row.length;i+=2)out.push(x+=row[i],z+=row[i+1]);
 return out
};
export function addUrban(city,data,origin){
 if(data?.version!==1)return city;
 city.b=city.b.concat(data.b.map(row=>[row[1],...open(row,2,origin)]));
 city.urban=data.u.map(rings=>rings.map(r=>[0,...open(r,0,origin)]));
 return city
}
// The map still works without this layer.
export async function urbanData(c){
 try{
  const r=await fetch('/data/urban-'+c+'.json',{signal:AbortSignal.timeout(9000)});
  return r.ok?await r.json():null
 }catch{return null}
}
