import {local} from './realtime.js';
import {dateStep} from './network.js';
import {midnight} from './context.js';
import {operatorLive,planTime,updateRow,fetchFeed,eta,status} from './link-live.js';
import {tripPoint,cityName,stationCode} from './regional.js';
export const hh=t=>new Date(((Math.floor(t)%86400+86400)%86400)*1000).toISOString().slice(11,16);
export const shortDay=d=>d.slice(6)+'/'+d.slice(4,6);
export function targetFor(c){
 let day=c.day,t=c.time+(c.dir==='salidas'?-(c.margin??(c.event?20:15)):c.margin??5)*60;
 day=dateStep(day,Math.floor(t/86400));
 return {day,time:(t+86400)%86400}
}
export function fromRow(row,margin,next){
 const ticket={point:tripPoint(row),day:row.day,time:planTime(row),margin,dir:row.dep?'salidas':'llegadas',label:row.code+' · '+cityName(row.focus||row.away),row};
 if(next)ticket.next=fromRow(next,margin);
 return ticket
}
export function openPlan(c){
 const id=crypto.randomUUID();
 const args=new URLSearchParams({id,p:c.point.id||'',day:c.day,t:Math.floor(c.time),m:c.margin,d:c.dir,l:c.label||''});
 if(!c.point.id){args.set('x',c.point.x);args.set('z',c.point.z);args.set('n',c.point.name)}
 try{sessionStorage.setItem('vg.link',JSON.stringify({id,c}))}catch{}
 location.assign('/#enlace?'+args)
}
export function readPlan(hash,dir){
 if(!hash.startsWith('#enlace?'))return;
 const args=new URLSearchParams(hash.slice(8)),key=args.get('id');
 let saved;
 try{const x=JSON.parse(sessionStorage.getItem('vg.link'));if(x?.id===key&&key)saved=x.c}catch{}
 let point=dir.get(args.get('p')),day=args.get('day'),time=+args.get('t'),margin=+args.get('m');
 if(!point&&args.has('x')&&args.has('z')&&Math.abs(+args.get('x'))<7240&&Math.abs(+args.get('z'))<5000)point={x:+args.get('x'),z:+args.get('z'),name:String(args.get('n')||'Parada').slice(0,120),ico:'pin'};
 if(!point||!/^\d{8}$/.test(day)||!(time>=0&&time<86400&&margin>=0&&margin<=90))return;
 return {...saved,point,day,time,margin,dir:args.get('d')==='salidas'?'salidas':'llegadas',label:(args.get('l')||'').slice(0,110)}
}
// Recheck the selected journey only. Walking to the second stop consumes margin.
export function assess(o,trips,c,day,now,live){
 if(!o)return;
 let cursor=o.start,rides=0,slack=Infinity,reason='',affected=false;
 const update=(s,label)=>{if(s<slack){slack=s;reason=label}};
 const r=c?.row;
 if(r?.cancelled)return {level:'bad',text:'Servicio suspendido. Busca otra conexión.'};
 const delta=c?midnight(c.day)-midnight(day):0;
 if(c?.dir==='llegadas')cursor=Math.max(cursor,delta+(r?eta(r):c.time)+c.margin*60);
 for(const leg of o.legs){
  if(leg.kind!=='ride'){cursor+=leg.sec;continue}
  let depart=leg.depart,arrive=leg.arrive;
  if(live){
   const t=trips.find(t=>t.id===leg.id&&t.date===leg.date&&t.k===leg.k);
   if(!t&&leg.depart<86400)return {level:'bad',text:'El servicio seleccionado ya no figura en la red. Recalcula la ruta.'};
   if(t){
    const i=leg.i??t.points.findIndex(p=>p[0]===leg.board),j=leg.j??t.points.findIndex((p,k)=>k>i&&p[0]===leg.alight);
    if(i<0||j<0||t.skip?.has(i)||t.skip?.has(j))return {level:'bad',text:'Parada omitida en tu trayecto. Busca otra ruta.'};
    depart=t.at[i*2+1];arrive=t.at[j*2];affected||=t.reported
   }
  }
  if(rides||c?.dir==='llegadas'||depart<cursor)update(depart-cursor,rides?'Transbordo en '+leg.from:'Enlace en '+leg.from);
  cursor=arrive;rides++
 }
 if(c?.dir==='salidas')update(delta+(r?planTime(r):c.time)-cursor,'Llegada a '+hh(cursor));
 if(!Number.isFinite(slack))return;
 const label=slack<0?'Pierdes el enlace por '+Math.ceil(-slack/60)+' min':slack<90?'Enlace en riesgo · '+Math.floor(slack)+' s de margen':Math.floor(slack/60)+' min de margen';
 const source=affected||r?.delay!=null?'con ajustes':'según horario';
 return {level:slack<0?'bad':slack<180?'warn':'ok',text:reason+' · '+label+' '+source,slack}
}
export function monitor(onChange){
 let token=0,c,base,checked=0,busy=false,data,station,at=0;
 function reset(link){
  token++;c=link;base=link?.row;checked=at=0;busy=false;data=station=null
 }
 async function tick(){
  if(!base||c.day!==local().day||base.op==='night')return;
  const old=token,now=Date.now();
  if(!busy&&now-checked>30000){
   busy=true;checked=now;
   const [feed,board]=await Promise.allSettled([operatorLive(base.op),base.home.hub&&base.op!=='rail'?fetchFeed('interurban/'+c.dir):null]);
   if(old!==token)return;
   data=feed.value;station=board.value;at=Date.now();busy=false;
  }
  if(!at)return;
  const {delay,stamp,from,cancelled,notice,...raw}=base;
  const current=updateRow(raw,data);
  if(current.home.hub&&current.op!=='rail'){
   const found=(Array.isArray(station)?station:[]).filter(s=>s.day===current.day&&Math.floor(current.time/60)===Math.floor(s.time/60)&&stationCode(s.code)===(current.panelCode||current.code));
   current.platform=found.length===1&&Date.now()-at<90000?found[0].platform:null;
   current.notice=found.length===1?found[0].notice||current.notice:current.notice
  }
  c.row=current;
  onChange(current,status(current))
 }
 return {reset,tick}
}
