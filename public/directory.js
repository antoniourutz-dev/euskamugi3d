import {icon,lineLabel} from './icons.js';
import {kinds} from './mobility.js';
import {CIVIC_CENTERS} from './civic-data.js';
const special=[
 ['coach',-772,-1060,'Estación de autobuses','Plaza de Euskaltzaindia · Interurbanos','bus','autobus geltokia intermodal bus estación autocares alavabus alsa estación de buses','Est. de autobuses'],
 ['rail',192,936,'Estación de tren','Calle Eduardo Dato · Vitoria-Gasteiz','rail','tren trenes ferrocarril renfe adif geltokia tren geltokia trenbidea estación de ferrocarril','Est. de tren'],
 ['air',-4577,-3773,'Aeropuerto de Foronda','Vitoria-Gasteiz · VIT','plane','avión vuelos aireportua aeropuerto de vitoria','Foronda'],
 ['white',143,374,'Plaza de la Virgen Blanca','Centro · Andre Maria Zuriaren plaza','star','plaza virgen blanca casco viejo alde zaharra','Virgen Blanca'],
 ['hua',-1188,-583,'HUA Txagorritxu','Hospital Universitario Araba','health','txago hospital de txagorritxu ospitalea','Txagorritxu'],
 ['santiago',662,390,'HUA Santiago','Hospital Universitario Araba','health','hospital de santiago ospitalea','HUA Santiago'],
 ['consultas',-1409,-470,'Consultas Externas HUA','Kanpo-kontsultak · Txagorritxu','health','consultas externas hospital txagorritxu kanpo kontsultak especialistas','Consultas Externas'],
 ['mendi',-1090,1412,'Estadio de Mendizorrotza','Deportivo Alavés','stadium','mendi campo de fútbol mendizorroza','Mendizorrotza'],
 ['buesa',2726,-1563,'Fernando Buesa Arena','Zurbano · Baskonia','stadium','buesa estadio pabellon','Buesa Arena'],
 ['boulevard',508,-1320,'El Boulevard','Centro comercial · Zaramaga','shop','bulevar','El Boulevard'],
 ['campus',108,1320,'Campus de Álava','Biblioteca · UPV/EHU','museum','universidad unibertsitatea biblioteca','UPV/EHU'],
 ['nueva',-170,512,'Catedral Nueva','María Inmaculada · Lovaina','church','katedrala berria catedral de maria inmaculada','Catedral Nueva'],
 ['arquillos',230,324,'Los Arquillos','Casco Viejo · Arkupea','palace','arkupea los arquillos','Los Arquillos'],
 ['catedral',205,-87,'Catedral de Santa María','Casco Viejo · Alde Zaharra','church','catedral vieja katedrala','Santa María'],
 ['sanmiguel',176,292,'Iglesia de San Miguel','Casco Viejo · San Migel eliza','church','san miguel arcangel eliza','San Miguel'],
 ['espana',208,392,'Plaza de España','Plaza Nueva · Espainia plaza','palace','plaza nueva berria ayuntamiento udaletxea','Plaza de España'],
 ['parlamento',-24,537,'Parlamento Vasco','Eusko Legebiltzarra','palace','legebiltzarra','Parlamento Vasco'],
 ['artium',577,74,'Artium Museoa','Museo de Arte Contemporáneo del País Vasco','museum','arte contemporaneo museo','Artium'],
 ['sanpedro',12,189,'Iglesia de San Pedro','Casco Viejo · San Pedro eliza','church','san pedro apostol eliza','San Pedro'],
 ['sanvicente',288,252,'Iglesia de San Vicente','Casco Viejo · San Bizente eliza','church','san vicente martir eliza torre','San Vicente'],
 ['ajuria',-324,1013,'Ajuria Enea','Residencia del lehendakari','palace','lehendakaritza palacio','Ajuria Enea'],
 ['europa',-514,-236,'Palacio Europa','Europa biltzar jauregia','palace','congresos biltzar europa jauregia','Palacio Europa'],
 ['bibat',321,46,'Bibat','Arqueología y Fournier de Naipes','museum','museo arqueologia naipes karta bendaña','Bibat'],
 ['montehermoso',196,156,'Montehermoso','Centro cultural · Casco Viejo','palace','montehermoso kulturunea palacio','Montehermoso'],
 ['portalon',143,-160,'El Portalón','Casco Viejo','palace','casa mercaderes portaloia','El Portalón'],
 ['bellasartes',-386,913,'Museo de Bellas Artes','Arte Ederren museoa','museum','bellas artes palacio augustin zulueta','Bellas Artes'],
 ['armentia',-2214,1876,'Basílica de Armentia','San Prudentzio basilika','church','san prudencio','Armentia'],
 ['ataria',2675,-1143,'Ataria','Humedales de Salburua','leaf','salburua hezeguneak','Ataria'],
];
// These wait for a closer view, where the old town has room for their tags.
const later=new Set(['sanpedro','sanvicente','bibat','montehermoso','portalon','arquillos','bellasartes','ajuria','ataria','sanmiguel']);
export const landmarks=special.map(([id,x,z,name,sub,ico,alias,short],i)=>({id,x,z,name,sub,ico,alias,short,hub:i<3,...(later.has(id)?{later:true}:{})}));
export const central=landmarks[0],train=landmarks[1];
export const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const clean=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const terms=value=>clean(value).split(' ').filter(w=>w&&!/^(de|del|a|la|los|el|las|un|una|calle|kalea|c|av|avda|avenida|hiribidea|pza|plaza|n|no|gasteizko)$/.test(w));
export const pointLite=p=>({x:p.x,z:p.z,name:p.name,id:p.id,sub:p.sub,ico:p.ico});
export function directory(data,net,mob){
 const records=new Map(),add=(p,priority)=>{
  p.index=clean([p.name,p.alias||'',p.sub||''].join(' '));p.priority=priority;records.set(p.id,p);
 };
 for(let p of landmarks)add({...p},1);
 for(let c of CIVIC_CENTERS){
  add({id:c.id,x:c.x,z:c.z,name:c.name,sub:c.district+' · '+c.kindLabel,ico:'civic',civic:c,alias:[c.eu,c.address,c.alias,c.facilities.join(' ')].join(' ')},1);
 }
 for(let [x,z,name,eu,kind] of data.places){
  if(landmarks.some(p=>Math.hypot(p.x-x,p.z-z)<24&&clean(p.name).includes(clean(name))))continue;
  if(CIVIC_CENTERS.some(c=>Math.hypot(c.x-x,c.z-z)<95&&/centro civico|deporte|biblioteca/.test(clean(kind))&&clean(c.name+' '+c.alias).includes(clean(name).replace(/^(cc|c c|centro civico|biblioteca|piscinas|polideportivo|complejo deportivo)\s+/,'').replace(/\s+ge$/,''))))continue;
  add({x,z,name,sub:kind+(eu?' · '+eu:''),id:'g'+records.size,ico:'pin'},4);
 }
 for(let p of Object.values(net.stops)){
  add({x:p.x,z:p.z,id:'s-'+p.id,station:p.id,sub:'Parada · '+p.lines.map(lineLabel).join(' · ')+(p.code?' · '+p.code:''),name:p.name,ico:p.lines.some(k=>k.startsWith('TG'))?'tram':'bus',alias:p.desc},2)
 }
 for(let p of mob.items.values())if(p.kind!=='traffic'&&p.kind!=='civic'){
  add({x:p.x,z:p.z,id:'m-'+p.id,place:p.id,sub:kinds[p.kind][0],name:p.name,ico:p.kind,alias:[p.eu,p.street,p.kind==='bike'?'bicicleta alquiler':''].join(' ')},5)
 }
 for(let [name,alias,addresses] of data.streets){
  const at=Math.floor(addresses.length/6)*3,id='d'+records.size;
  add({id,x:addresses[at],z:addresses[at+1],name,sub:(addresses[2]?'Calle · Añade el número':'Vía pública')+(alias?' · '+alias:''),alias,ico:'pin',addresses},3)
 }
 const recent=new Map();
 function search(q,limit=12,global=false){
   const words=terms(q),text=clean(q);
   if(!text)return landmarks.filter(p=>global||p.id!=='air').slice(0,limit);
   const house=words.findLast(w=>/^\d{1,4}[a-z]?$/.test(w)),other=words.filter(w=>w!==house);
   const out=[];
   for(let p of records.values()){
    if(global&&(p.place||p.station)||!global&&p.id==='air')continue;
    const door=house&&p.addresses&&other.length;
    if(!(door?other:words).every(w=>p.index.includes(w)))continue;
    let score=p.priority+(clean(p.name).startsWith(text)?-5:0)+(clean(p.name)===text?-4:0);
    if(door){
     const a=p.addresses;
     for(let i=0;i<a.length;i+=3)if(clean(a[i+2])===house){
      const id=p.id+'-'+i,rec={x:a[i],z:a[i+1],name:p.name+', '+a[i+2],id,sub:p.alias||'Portal · Vitoria-Gasteiz',ico:'pin'};
      recent.set(id,rec);out.push([score-10,rec]);break
     }
     if(!p.index.includes(house))continue;
    }
    out.push([score,p])
   }
   return out.sort((a,b)=>a[0]-b[0]||a[1].name.length-b[1].name.length).slice(0,limit).map(a=>a[1])
 }
 function row(p,attr='data-spot'){
  return '<button class="item locationRow" '+attr+'="'+esc(p.id)+'"><i>'+icon(p.ico,18)+'</i><span>'+esc(p.name)+'<small>'+esc(p.sub)+'</small></span>'+icon('right',14)+'</button>'
 }
 const streets=new Map();
 for(const p of records.values())if(p.addresses)for(const n of [p.name,p.alias])if(n&&!streets.has(clean(n)))streets.set(clean(n),p.id);
 return {get:id=>records.get(id)||recent.get(id),row,search,street:(...names)=>names.map(n=>streets.get(clean(n||''))).find(Boolean)}
}

