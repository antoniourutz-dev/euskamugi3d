import {townPoints,locality} from './metropolitan.js';
const zones=['bi','ss'].flatMap(townPoints).filter(p=>!['Bilbao','Donostia'].includes(p.name));
import {norm} from './regional.js';
import {centres,townCentre,highlights,opName,shortStop,town} from './territory.js';
import {landmarks} from './directory.js';
const words=q=>norm(q).split(' ').filter(w=>w&&!/^(de|del|la|los|el|las|calle|kalea|c|av|avda|avenida|hiribidea|pza|plaza|no|numero|n)$/.test(w));
export const lite=({x,z,key,name,c,sub,ico,wide})=>({x,z,key,name,c,sub,ico,...(wide?{wide:true}:{})});
export const valid=p=>p&&Number.isFinite(p.x+p.z)&&typeof p.name==='string'&&(Object.hasOwn(centres,p.c)||typeof p.key==='string');
export function transferToDoor(a,b,extra={}){
 const to=p=>p&&lite({...p,c:p.c||(!p.key?'vg':null)});
 try{sessionStorage.setItem('vg26-input',JSON.stringify({a:to(a),b:to(b),...extra}))}catch{}
 location.assign('/viaje.html')
}
export function localSuggestions(value){
 const t=norm(value);
 if(t.length<2)return [];
 const items=[...['bi','ss','ar'].map(townCentre),...zones,...highlights.filter(p=>p.c!=='vg')];
 return items.filter(p=>norm([p.name,p.alias].join(' ')).includes(t)).slice(0,4)
}
export function catalogue(){
 const rows=[],stations=[];
 function add(raw,priority,addresses){
  const area=centres[raw.c];
  const text=norm(raw.name+' '+(raw.alias||'')+' '+(raw.sub||'')+' '+(area?area.label+' '+area.alias:''));
  rows.push({point:lite(raw),text,label:norm(raw.name),priority,addresses})
 }
 for(const c in centres)add(townCentre(c),1);
 for(const p of [...zones,...highlights])add(p,2);
 for(const p of landmarks)if(!p.hub)add({...p,c:'vg'},2);
 function stationList(data){
  for(const [op,id,x,z,n] of data){
   const train=op.startsWith('renfe_'),c=train?op.slice(-2):town(x,z),name=shortStop({name:n}),brand=op==='vg'?'TUVISA · Tranvía':opName[op];
   const p={c,key:op+'/'+id,x,z,name,alias:train?'renfe tren estación cercanias aldirikoak '+n+' '+(id==='05497'?'carranza karranza':n.includes('San Sebastián')?'atotxa atocha':''):'',sub:train?brand+' · Renfe':(c?locality(c,x,z)||centres[c].label:'Interurbano')+' · '+brand,ico:train||op==='rail'||op==='metro_bilbao'?'rail':'bus'};
   stations.push(p);add(p,train?0:4)
  }
 }
 function streetList(c,d){
  const where=centres[c].label;
  for(const [x,z,name,alias,type] of d.places)add({x,z,c,name,alias,sub:(locality(c,x,z)||where)+' · '+type},5);
  for(const [name,alias,addresses] of d.streets){
   const i=Math.floor(addresses.length/6)*3;
   add({name,alias,x:addresses[i],z:addresses[i+1],c,sub:(locality(c,addresses[i],addresses[i+1])||where)+' · '+(addresses[2]?'Calle con portales':'Vía pública')},6,addresses)
  }
 }
 function search(value,preferred,limit=10,scope=null){
  const input=norm(value),keys=words(value),number=keys.findLast(k=>/^\d{1,4}[a-z]?$/.test(k)),rest=keys.filter(k=>k!==number);
  if(!input)return [];
  const found=[];
  const redirect={arrasate:'ar',mondragon:'ar','san sebastian':'ss',donosti:'ss',bilbo:'bi',gasteiz:'vg',vitoria:'vg',bilbao:'bi',donostia:'ss'};
  const center=Object.hasOwn(redirect,input)?redirect[input]:null;
  if(center&&(!scope||scope===center))found.push([-60,townCentre(center)]);
  for(const {point:p,text,label,priority,addresses} of rows){
   if(scope&&p.c!==scope)continue;
   const door=number&&addresses&&rest.length;
   if(!(door?rest:keys).every(k=>text.includes(k))||(!keys.length&&!label.includes(input)))continue;
   let score=priority+(label.startsWith(input)?-5:0)+(label===input?-5:0)+(p.c===preferred?-1:0);
   if(p.key?.startsWith('renfe_')&&keys.some(k=>k.length>2&&label.split(' ').includes(k)))score-=7;
   if(door){
    for(let i=0;i<addresses.length;i+=3)if(norm(addresses[i+2])===number){
     found.push([score-15,{...p,x:addresses[i],z:addresses[i+1],name:p.name+', '+addresses[i+2],sub:(locality(p.c,addresses[i],addresses[i+1])||centres[p.c].label)+' · Portal'}]);break
    }
    if(!label.includes(number))continue
   }
   found.push([score,p])
  }
  const picked=[];
  for(const [,p] of found.sort((a,b)=>a[0]-b[0]||a[1].name.length-b[1].name.length)){
   if(picked.some(x=>x.name===p.name&&x.c===p.c&&Math.hypot(x.x-p.x,x.z-p.z)<45))continue;
   picked.push(p);if(picked.length>=limit)break
  }
  return picked
 }
 // Keep the tap coordinates. The closest known address only names the point.
 function nearby(c,x,z){
  let nearest=85*85,label;
  const consider=(a,b,name,number)=>{
   const d=(a-x)**2+(b-z)**2;
   if(d<nearest){
    nearest=d;label=name+(number?', '+number:'')
   }
  };
  for(const {point:p,addresses} of rows){
   if(p.c!==c)continue;
   if(addresses){
    for(let i=0;i<addresses.length;i+=3)consider(addresses[i],addresses[i+1],p.name,addresses[i+2])
   }else consider(p.x,p.z,p.name)
  }
  return label?'Cerca de '+label:null
 }
 return {add,stationList,streetList,search,stations,nearby}
}
