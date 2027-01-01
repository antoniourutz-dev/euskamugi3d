// Official Basque Health Department datasets (DEA registry and pharmacies).
// Duty pharmacies ("farmacias de guardia") are never inferred or scraped:
// users are linked directly to the official provincial Colegio de Farmacéuticos.
import {project} from './network.js';
import {normalize} from './service-data.js';

export const healthCategories={
 dea:['DEA','Desfibrilador (DEA)','dea'],
 pharmacy:['Farmacias','Farmacia','health']
};

const dutyLinks={
 vg:{label:'Guardias hoy · COF Álava',short:'Guardias Álava',territory:'Álava',url:'https://www.cofalava.org/Sec_DF/wf_municipioGuardiaslst.aspx?IdMenu=1014'},
 bi:{label:'Guardias hoy · COF Bizkaia',short:'Guardias Bizkaia',territory:'Bizkaia',url:'https://www.cofbizkaia.net/Sec_DF/wf_DirectorioFarmaciaGuardialst.aspx?IdMenu=52'},
 ss:{label:'Guardias hoy · COF Gipuzkoa',short:'Guardias Gipuzkoa',territory:'Gipuzkoa',url:'https://a.cofgipuzkoa.eus/Sec_FF/wf_municipioGuardiaslst.aspx?IdMenu=1079'},
 ar:{label:'Guardias hoy · COF Gipuzkoa',short:'Guardias Gipuzkoa',territory:'Gipuzkoa',url:'https://a.cofgipuzkoa.eus/Sec_FF/wf_municipioGuardiaslst.aspx?IdMenu=1079'}
};
export const dutyLink=c=>dutyLinks[c]||dutyLinks.vg;

const deaCatalogUrl='https://opendata.euskadi.eus/catalogo/-/registro-vasco-de-desfibriladores/';
const smallWords=new Set(['de','del','la','las','el','los','y','e','en','a','al','por','para','con','sin']);
const keepUpper=new Set(['DEA','UPV','EHU','SL','S.L.','SA','S.A.','CP','C.P.','IES','CEIP','CIFP','BM','EITB','OSAKIDETZA','TUVISA','RENFE','ADIF']);

function formatWord(word,index){
 return word.split('-').map((part,j)=>{
  const bare=part.replace(/[.,;:()/]/g,'');
  if(!bare)return part;
  if(keepUpper.has(bare))return part;
  const letters=part.replace(/[^\p{L}]/gu,'');
  if(!letters||letters!==letters.toUpperCase())return part;
  const low=part.toLocaleLowerCase('es');
  if((index>0||j>0)&&smallWords.has(low))return low;
  return low.replace(/^\p{L}/u,ch=>ch.toLocaleUpperCase('es'))
 }).join('-')
}
export function prettyHealthName(text){
 const s=String(text||'').trim().replace(/\s+/g,' ');
 if(!s)return '';
 const hasUpperWord=s.split(' ').some(w=>{
  const bare=w.replace(/[.,;:()/-]/g,'');
  const letters=bare.replace(/[^\p{L}]/gu,'');
  return letters.length>=2&&letters===letters.toUpperCase()&&!keepUpper.has(bare)
 });
 if(!hasUpperWord)return s;
 return s.split(' ').map((word,i)=>formatWord(word,i)).join(' ')
}

export function formatPhone(raw){
 const digits=String(raw||'').replace(/\D/g,'');
 if(digits.length===9)return digits.slice(0,3)+' '+digits.slice(3,5)+' '+digits.slice(5,7)+' '+digits.slice(7);
 return String(raw||'').trim()
}

export function nearbyHealth(data,c,point){
 if(!Array.isArray(data?.rows)||!point||!Number.isFinite(point.x+point.z))return [];
 const duty=dutyLink(c);
 const out=[];
 for(const r of data.rows){
  const kind=r?.kind;
  if(!healthCategories[kind]||!Number.isFinite(r.lon+r.lat))continue;
  const [px,pz]=project(r.lon,r.lat);
  if(!Number.isFinite(px+pz))continue;
  const x=Math.round(px),z=Math.round(pz);
  const meters=Math.round(Math.hypot(point.x-x,point.z-z));
  const [plural,label,ico]=healthCategories[kind];
  if(kind==='dea'){
   const org=prettyHealthName(r.name);
   const addr=String(r.address||'').trim();
   const title=org||addr||'Punto con DEA';
   const parts=[];
   if(addr&&normalize(addr)!==normalize(title))parts.push(addr);
   if(r.ubicacion)parts.push(String(r.ubicacion).trim());
   if(r.horario)parts.push('Horario: '+String(r.horario).trim());
   const sub=parts.join(' · ')||'Registro Vasco de DEA (actualización mensual)';
   const name=title?label+' · '+title:label;
   out.push({
    kind,chair:0,meters,title,label,official:true,
    query:normalize([name,plural,sub,r.municipio,'desfibrilador dea parada cardiaca emergencia 112'].join(' ')),
    place:{c,x,z,name,ico,sub,service:'dea-'+r.id,url:deaCatalogUrl,urlLabel:'Registro Vasco de DEA (Open Data Euskadi)',label,official:true,kind,schedule:String(r.horario||'').trim()}
   })
  }else{
   const addr=String(r.address||'').trim();
   const holder=prettyHealthName(r.name).replace(/^Farmacia\s+/i,'');
   const phone=String(r.telefono||'').replace(/\D/g,'');
   const title=addr||holder||'Farmacia oficial';
   const parts=[];
   if(holder&&addr)parts.push(holder);
   if(r.municipio)parts.push(prettyHealthName(r.municipio));
   if(phone)parts.push('Tel. '+formatPhone(phone));
   const sub=parts.join(' · ')||'Directorio oficial de farmacias · Open Data Euskadi';
   const name=title?label+' · '+title:label;
   out.push({
    kind,chair:0,meters,title,label,official:true,
    query:normalize([name,plural,sub,holder,r.municipio,'farmacia farmacias guardia botica medicamento salud'].join(' ')),
    place:{c,x,z,name,ico,sub,service:'ph-'+r.id,url:duty.url,urlLabel:duty.label,label,official:true,kind,phone,duty}
   })
  }
 }
 return out.sort((a,b)=>a.meters-b.meters)
}

export function nearestHealthSummary(data,c,point,maxMeters=2500){
 const items=nearbyHealth(data,c,point);
 const dea=items.find(r=>r.kind==='dea'&&r.meters<=maxMeters)||null;
 const pharmacy=items.find(r=>r.kind==='pharmacy'&&r.meters<=maxMeters)||null;
 return {dea,pharmacy,duty:dutyLink(c),asOf:data?.asOf||''}
}

const cache=new Map();
export function fetchHealth(c){
 if(!['vg','bi','ss','ar'].includes(c))return Promise.resolve(null);
 const hit=cache.get(c);
 if(hit&&hit.expire>Date.now())return hit.promise;
 const promise=fetch('/api/health/'+c,{signal:AbortSignal.timeout(14000)})
  .then(r=>r.ok?r.json():null)
  .then(d=>{
   if(!Array.isArray(d?.rows)){cache.delete(c);return null}
   return d
  })
  .catch(()=>{cache.delete(c);return null});
 cache.set(c,{promise,expire:Date.now()+12*3600*1000});
 return promise
}
