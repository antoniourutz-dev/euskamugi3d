import {midnight,weatherAt} from './context.js';
import {clamp} from './network.js';
import {activeWeatherAlerts,formatWeatherAlert,weatherAlertMargin,madridToEpoch} from './weather-alerts.js';

// Test every street segment, including long segments with no intermediate nodes.
// Interpolate time locally, so a restriction starting after passage has no effect.
export function crosses(l,p,origin){
 if(origin+l.arrive<p.start||origin+l.depart>=p.end)return false;
 const a=l.points,sites=[[p.x,p.z],...(p.areas||[])];
 let length=0;
 const lengths=[0];
 for(let i=1;i<a.length;i++)lengths[i]=length+=Math.hypot(a[i][0]-a[i-1][0],a[i][1]-a[i-1][1]);
 for(let i=1;i<a.length;i++){
  const [x,z]=a[i-1],dx=a[i][0]-x,dz=a[i][1]-z;
  for(const [u,v] of sites){
   const f=clamp(((u-x)*dx+(v-z)*dz)/(dx*dx+dz*dz||1),0,1);
   if((x+f*dx-u)**2+(z+f*dz-v)**2>p.radius**2)continue;
   const at=origin+l.depart+(l.arrive-l.depart)*(lengths[i-1]+f*(lengths[i]-lengths[i-1]))/(length||1);
   if(at>=p.start&&at<p.end)return true
  }
 }
 return false
}
function conditions(legs,ctx,notices){
 const origin=midnight(ctx.day),hits=[],why=[],ids=new Set();
 let penalty=0,margin=0,wet=0,wind=0,cold=false,storm=false,hasWeather=false,partial=false,hasOutside=false;
 for(const l of legs){
   const cycle=l.kind==='share'||l.kind==='bike',outside=l.kind!=='ride';
   if(outside)hasOutside=true;
   if(l.avoid?.length)why.push('Se evita pedalear junto al corte del carril bici. Sigue el desvío señalizado.');
   for(let t=l.depart;t<l.arrive;){
    const until=Math.min(l.arrive,(Math.floor(t/3600)+1)*3600);
    const info=weatherAt(ctx.weather,ctx.day,t);
    if(!info||info.prob==null&&info.mm==null){partial=true;t=until;continue}
    hasWeather=true;
    const rain=Math.max((info.prob||0)/100,Math.min(1,(info.mm||0)*.55));
    const windy=info.gust>=45||info.wind>=28,harsh=info.code>=95||info.code>=71&&info.code<=77||info.code===85||info.code===86;
    const icy=info.temp<=1&&rain>.25;
    if(outside){
     penalty+=(until-t)*((rain>=.35?rain:0)*(cycle?1.26:.54)+(windy?(cycle?1:.11):0)+(icy||harsh?(cycle?2.1:.7):0));
     if(rain>=.35||windy||icy||harsh)margin=Math.max(margin,icy||harsh?6:rain>=.7||cycle?4:2);
     wet=Math.max(wet,rain);wind=Math.max(wind,info.gust||0);cold||=icy;storm||=harsh;
    }
    t=until
   }
   for(const p of ctx.points||[]){
    if(ids.has(p.id)||p.cycleClosed&&!cycle&&!/carriles de circulación/i.test(p.name)||!crosses(l,p,origin))continue;
    hits.push(p);ids.add(p.id);
    const crowd=p.kind==='event',rails=l.k?.startsWith('TG');
    const min=p.local?1:crowd?(outside?5:3):p.closure?(rails?2:outside?4:7):2;
    margin+=min;penalty+=min*60;
   }
 }
 if(ctx.weatherAlerts?.length&&legs.length){
  const fromEpoch=madridToEpoch(ctx.day,legs[0].depart),toEpoch=madridToEpoch(ctx.day,legs.at(-1).arrive);
  const wx=activeWeatherAlerts(ctx.weatherAlerts,ctx.city||'vg',fromEpoch,toEpoch);
  if(wx.length){
   const wxMargin=weatherAlertMargin(wx);
   margin=Math.max(margin,wxMargin);
   if(hasOutside)penalty+=wxMargin*60;
   for(const a of wx)why.push(formatWeatherAlert(a))
  }
 }
 if(notices.length){penalty+=240;margin+=3;why.push('Aviso de servicio en tu línea')}
 if(storm)why.push('Posible nieve o tormenta');
 if(cold)why.push('Frío y precipitación previstos');
 if(wet>=.35)why.push('Riesgo de lluvia en los tramos al aire libre');
 if(wind>=45)why.push('Rachas de hasta '+Math.round(wind)+' km/h');
 for(const p of hits)why.push((p.kind==='event'?'Posible afluencia · ':p.closure?'Corte cercano · ':'Incidencia cercana · ')+p.name);
 return {penalty:Math.round(penalty),margin:Math.min(18,margin),why,hits,partial:!hasWeather||partial}
}
// Keep ride times fixed. We can move the walk to the first stop, never a scheduled departure.
export function advise(route,ctx,time,arrive,floor){
 const {legs,notices}=route,first=legs.find(l=>l.kind==='ride'),access=legs[0];
 const base=route.start;
 const shift=(delta,all)=>{
  for(const l of all?legs:[access]){l.depart+=delta;l.arrive+=delta}
  route.start+=delta;if(all)route.end+=delta;
 };
 if(first)shift(Math.max(arrive?floor:time,first.depart-access.sec-120)-route.start,false);
 let impact=conditions(legs,ctx,notices);
 if(first){
   const aim=first.depart-access.sec-120-60*Math.min(impact.margin,6);
   shift(Math.max(arrive?floor:time,aim)-route.start,false)
 }else if(arrive&&impact.margin*60>(ctx.reserved||0)){
   shift(Math.max(floor,time-legs.reduce((s,l)=>s+l.sec,0)-60*impact.margin+(ctx.reserved||0))-route.start,true)
 }else if(!arrive&&impact.penalty>240){
   // Compare leaving at the next forecast change, at most 25 minutes away.
   const wait=3600-time%3600;
   if(wait<=1500){
     shift(wait,true);
     const later=conditions(legs,ctx,notices);
     if(later.penalty+wait<impact.penalty)route.later=true;
     else shift(-wait,true)
   }
 }
 impact=conditions(legs,ctx,notices);
 route.duration=route.end-route.start;
 const extra=arrive?time-route.end:0;
 const short=arrive?Math.max(0,impact.margin*60-extra-(ctx.reserved||0)):0;
 route.score+=impact.penalty+(arrive?base-route.start+short*2:Math.max(0,route.start-base)*(first?-.18:1));
 const board=first?first.depart-access.arrive:0;
 route.advice={...impact,board,short,extra,wait:arrive?0:route.start-time};
 return route
}
