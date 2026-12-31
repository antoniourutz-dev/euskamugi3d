import {centres,highlights,opName,shortStop,town,townCentre} from './territory.js';
import {townPoints,locality} from './metropolitan.js';
import {norm} from './regional.js';

export const operatorName=op=>op==='vg'?'TUVISA y tranvía':opName[op]||op;
export const quickZones=['ar','vg','bi','ss'].map(c=>({...townCentre(c),name:c==='ar'?'Arrasate / Mondragón':centres[c].label,centre:true}));
const names=Object.fromEntries(quickZones.map(p=>[p.c,p.name]));
export function stopIndex(data,full=[]){
 const places=[...quickZones,...['bi','ss'].flatMap(townPoints).filter(p=>!['Bilbao','Donostia'].includes(p.name)),...highlights];
 const villages=new Set(places.map(p=>norm(p.name)));
 villages.add('arrasate');
 const stops=data.map(([op,id,x,z,n])=>{
  const c=town(x,z),name=shortStop({name:n}),brand=operatorName(op);
  const label=locality(c,x,z)||names[c]||'';
  if(brand.startsWith('Lurraldebus')&&name.includes(' - ')){
   const village=name.split(' - ')[0],key=norm(village);
   if(!villages.has(key)){
    villages.add(key);places.push({name:village,x,z,c,sub:'Entorno de '+name})
   }
  }
  return {x,z,c,key:op+'/'+id,name,op,wide:full.includes(op),sub:[brand,label].filter(Boolean).join(' · ')}
 });
 const rows=[...places,...stops].map(p=>({p,title:norm(p.name),text:norm([p.name,p.alias,p.sub].join(' '))}));
 function search(s){
  const q=norm(s),terms=q.split(' ');
  if(q.length<2)return [];
  return rows.filter(r=>terms.every(t=>r.text.includes(t)))
   .sort((a,b)=>score(a)-score(b)).slice(0,8).map(r=>r.p);
  function score(r){
   if(r.p.centre&&norm(r.p.alias).split(' ').includes(q))return -1;
   return (r.title===q?0:r.title.startsWith(q)?1:r.title.includes(q)?2:3)+(r.p.key?2:0)}
 }
 function around(p,radius=900){
  const local=[];
  for(const s of stops){
   const dx=s.x-p.x,dz=s.z-p.z;
   if(dx*dx+dz*dz<=radius*radius)local.push({...s,meters:Math.round(Math.hypot(dx,dz))})
  }
  return local.sort((a,b)=>a.meters-b.meters)
 }
 return {search,around,full}
}

export function gpsPoint(p){
 const c=town(p.x,p.z);
 return {...p,c,gps:true,name:'Mi ubicación',sub:locality(c,p.x,p.z)||names[c]||''}
}
export const zoneTitle=p=>p.gps?p.sub||p.name:p.name;
// Approximate 75 m/min, 25% detour and a minute to board. No routing service receives coordinates.
export const accessMinutes=meters=>Math.max(1,Math.ceil(meters/60)+1);
export const distance=m=>m<1000?m+' m':(m/1000).toLocaleString('es-ES',{maximumFractionDigits:1})+' km';
