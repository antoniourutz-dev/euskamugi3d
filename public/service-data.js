// Static city data is queried on the device. Never infer step-free access from
// the presence of a lift, or availability from capacity or a parking category.
export const categories={
 lift:['Ascensores','Ascensor','lift'],pmr:['Plazas PMR','Plaza PMR','accessible'],
 wc:['Aseos','Aseo','toilet'],water:['Fuentes','Fuente de agua','water'],
 bike:['Aparcabicis','Aparcabicis','bike'],repair:['Reparación','Autorreparación de bicis','repair'],
 charge:['Recarga','Punto de recarga','charge']
};
export const normalize=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export function nearbyServices(data,c,point){
 return data.rows.map(([kind,x,z,ref,title='',chair,fee,note])=>{
  const [plural,label,ico]=categories[kind];
  const access=chair===1?'Acceso en silla de ruedas indicado':chair===2?'Acceso en silla limitado':chair===-1?'Sin acceso en silla de ruedas':'';
  const sub=[note,access,fee===1?'De pago':fee===-1?'Gratuito':''].filter(Boolean).join(' · ');
  const name=title?label+' · '+title:label;
  const url='https://www.openstreetmap.org/'+(ref[0]==='n'?'node/':'way/')+ref.slice(1);
  const meters=Math.round(Math.hypot(point.x-x,point.z-z));
  return {kind,chair,meters,title,label,query:normalize([name,plural,sub,kind==='pmr'?'plaza reservada movilidad reducida discapacidad':''].join(' ')),
   place:{c,x,z,name,ico,sub,service:ref,url,label}}
 }).sort((a,b)=>a.meters-b.meters)
}
export function serviceResults(rows,kind,query,accessible){
 const terms=normalize(query).split(/\s+/);
 const all=rows.filter(p=>(!kind||kind===p.kind)&&(!accessible||p.chair===1)&&terms.every(t=>p.query.includes(t)));
 if(kind||terms[0])return all;
 const seen=new Set();
 return all.filter(({kind})=>!seen.has(kind)&&seen.add(kind))
}
