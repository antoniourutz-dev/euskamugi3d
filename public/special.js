import {midnight,programme,restrict} from './context.js';
import {schedule,dateStep} from './network.js';
import {applyUpdates,local} from './realtime.js';
const city='https://www.vitoria-gasteiz.org/wb021/was/contenidoAction.do?idioma=es&uid=';
export const buxUrl=city+'u_b42fa22_13ea146888e__7fbf';
export const zones=[
 ['Este','Bruselas / Portal Elorriaga','L5','1338','Olaguíbel','Arkaia, Askartza, Zerio, Jungitu, Lubiano, Ullíbarri-Arrazua, Villafranca, Estíbaliz'],
 ['Norte','Portal de Bergara 25','L3','1087','Durana · Abetxuko para Gamarra Menor','Amarita, Gamarra Menor, Retana, Miñano Menor, Miñano Mayor'],
 ['Noroeste','Donostia / Baiona','L4','1282','Sansomendi','Antezana, Arangiz, Artatza Foronda, Foronda, Gereña, Legarda, Lopidana, Mandojana, Mendiguren, Yurre'],
 ['Oeste','Bremen 15','L5','1350','Sansomendi','Crispijana, Estarrona, Hueto Arriba, Hueto Abajo, Martioda, Mendoza, Ullíbarri-Viña'],
 ['Suroeste','Iruña Veleia / Oyón','L4','1382','Olaguíbel','Gometxa, Subijana de Álava, Zumelzu, Margarita, Lermanda, Ariñez, Zuazo de Vitoria'],
 ['Sureste','Comandante Izarduy / Zumaquera','L3 y L9','1119','Olaguíbel','Aberasturi, Bolíbar, Castillo, Mendiola, Gámiz, Gardelegi, Monasterioguren, Otazu, Ullíbarri de los Olleros'],
 ['Sur','Mendizorrotza','BEI','1055','Olaguíbel','Lasarte, Berrostegieta, Eskibel']
];
const festivos=new Set('20261225 20270101 20270106 20270325 20270326 20270329 20270428 20270501 20270805 20271007 20271012 20271101 20271206 20271208 20271225'.split(' '));
export function holiday(day){return festivos.has(day)||new Date(midnight(day)*1000).getUTCDay()===0}
export function bux(day,dep,festive,now=local()){
 const sat=new Date(midnight(day)*1000).getUTCDay()===6;
 const list=festive?[640,865]:sat?[640,805,925,1315]:[430,460,640,805,925,1195,1315];
 return list.map(m=>{
  const time=(m+(dep?0:20))*60,deadline=time-7200;
  return {time,deadline,canBook:midnight(day)+deadline>=midnight(now.day)+now.time}
 })
}
export const teams={
 buesa:{name:'Baskonia',venue:'Fernando Buesa Arena',url:city+'1388a655_124a3e5819b__7f78',offsets:[60,55,30,25],starts:[['Av. Gasteiz · frente al Europa','1019'],['La Paz · Hospital Santiago','1302']],note:'El servicio de La Paz también recoge en Portal de Legutiano.',back:'Al terminar, salidas frente a las puertas 7 y 8. Regreso por Iparralde, Dendaraba, Catedral y Europa.'},
 mendi:{name:'Deportivo Alavés',venue:'Mendizorrotza',url:city+'u_3033fbb5_15a1c2d0be6__7fba',offsets:[45,35],starts:[['Zaramaga · El Boulevard','1042']],note:'Busca el especial de Mendizorrotza. Hace las paradas del BEI hasta el estadio.',back:'Al terminar, salida desde las paradas del BEI en Mendizorrotza. El recorrido termina en El Boulevard.'}
};
export const games=programme.filter(e=>/^(Baskonia|Alavés)/.test(e.name)).map(e=>({...e,team:e.name.startsWith('Baskonia')?'buesa':'mendi'}));
export const specials=(key,time)=>teams[key].offsets.map(m=>time-m*60);
export function nightRows(net,day,idx,now=local()){
 const rows=[];
 for(const d of [day,dateStep(day,1)]){
  const shift=d===day?0:86400;
  const planned=schedule(net,d).filter(t=>t.k.startsWith('G'));
  const trips=restrict(applyUpdates(planned,d===now.day?idx:null),d);
  for(const t of trips){
   const stops=t.points.flatMap(([id,,seq,no],j)=>t.skip?.has(j)?[]:[{...net.stops[id],seq,pick:+no,b:t.at[j*2+1]+shift,a:t.at[j*2]+shift,delay:t.deltas?.[j*2+1]}]);
   if(stops.length<2)continue;
   const start=stops[0].b;
   if(start<18*3600||start>=86400+8*3600||t.base<0||t.base>=86400)continue;
   const home=stops[0],away=stops.at(-1),code=t.k;
   rows.push({uid:t.uid,op:'night',id:t.id,day,dep:true,code,label:net.lines[code].name,stops,home,away,remote:stops.slice(1),focus:away,time:home.b-(home.delay||0),delay:home.delay,regions:[]})
  }
 }
 return rows.sort((a,b)=>a.time-b.time)
}
