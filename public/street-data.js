// Trees with their own room and the real tram platforms. Written by
// scripts/street.mjs: zigzag varint deltas in half metres, then a JSON tail.
export function unpackStreet(buffer,origin={x:0,z:0}){
 const bytes=new Uint8Array(buffer);let i=0;
 function n(){
  let v=0,s=0,b;
  do{if(i>=bytes.length||s>28)throw Error('Arbolado incompleto');b=bytes[i++];v|=(b&127)<<s;s+=7}while(b&128);
  return (v>>>1)^-(v&1)
 }
 if(n()!==1)throw Error('Versión de arbolado desconocida');
 const trees=new Float32Array(n()*3);let x=0,z=0;
 for(let j=0;j<trees.length;j+=3){x+=n();z+=n();trees[j]=x/2-origin.x;trees[j+1]=z/2-origin.z;trees[j+2]=n()/5}
 const {platforms}=JSON.parse(new TextDecoder().decode(bytes.subarray(i)));
 return {trees,platforms:platforms.map(([a,b,yaw,length,wide])=>({x:a-origin.x,z:b-origin.z,yaw,length,wide}))}
}
// The map still works without this layer: trees fall back to park edges.
export async function streetData(c){
 try{
  const r=await fetch('/data/street-'+c+'.bin',{signal:AbortSignal.timeout(9000)});
  return r.ok?await r.arrayBuffer():null
 }catch{return null}
}
export function addStreet(city,buffer,origin){
 if(buffer)try{Object.assign(city,unpackStreet(buffer,origin))}catch{}
 return city
}
