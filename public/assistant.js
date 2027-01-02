import {forecast,works,incidents,programme,culture,sunlight,weatherName,weatherAt,midnight,disruptions} from './context.js';
import {dateStep,covered} from './network.js';
import {esc} from './directory.js';
import {local} from './realtime.js';
import {icon,lineLabel} from './icons.js';
import {activeWeatherAlerts,formatWeatherAlert,madridToEpoch} from './weather-alerts.js';
import {weatherMood,weatherArt} from './weather-art.js';
const $=id=>document.getElementById(id);
const short=d=>d.slice(6)+'/'+d.slice(4,6);
const link=(url,title)=>url?'<a class="source" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(title)+' ↗</a>':'';
const label=(s,hm)=>{const d=new Date(s*1000);return d.toISOString().slice(5,10).split('-').reverse().join('/')+' · '+hm(s)};
const rain=w=>w?.prob!=null?w.prob+' %':w?.mm!=null?w.mm.toLocaleString('es-ES')+' mm':'–';
const met=w=>w?Math.round(w.temp)+'°':'';
const symbol=(w,s)=>icon(w?.mm>.1||w?.code>=51?'rain':w?.cloud>65?'cloud':s.light>.45?'sun':'moon',20);
export function assistant({get,hm,cam,mob,dirty,view,plan,offset}){
 const feeds=new Map(),badge=$('advisor');
 let recentOnly=false,showOnMap=false,current=[],agenda=[],active=[],wxAlerts=[],nowSky,weather,road=[],version=0,stamp='',lastUI='';
 function request(id,parse,ttl,force=false){
  const was=feeds.get(id);
  if(was?.task)return was.task;
  if(!force&&was&&Date.now()<was.next)return Promise.resolve();
  const entry={...was};feeds.set(id,entry);
  entry.task=(async()=>{
   try{
    const r=await fetch('/api/'+id,{signal:AbortSignal.timeout(15500),cache:force?'reload':'default'});
    if(!r.ok)throw Error();
    entry.data=parse(await r.json());entry.ok=true;entry.time=Date.now();
    entry.next=entry.time+ttl
   }catch{
    entry.ok=false;entry.next=Date.now()+180000;
    if(!entry.time||Date.now()-entry.time>ttl*2)entry.data=null
   }finally{
    entry.task=null;version++;stamp='';dirty()
   }
  })();
  return entry.task
 }
 function addDay(day,force=false){
  if(Math.abs(midnight(day)-midnight(local().day))>8*86400)return Promise.resolve();
  return request('events/'+day,data=>culture(data,day),1800000,force)
 }
 function reload(force=false){
  const day=local().day;
  for(const key of feeds.keys())if(key.startsWith('events/')&&key.slice(7)<day)feeds.delete(key);
  const jobs=[request('weather',forecast,900000,force),request('weather/alerts/vg',data=>Array.isArray(data?.alerts)?data.alerts:[],600000,force),request('works',works,360000,force),request('incidents',data=>{
    if(!(Math.abs(data.stamp-Date.now()/1000)<600))throw Error('Lectura antigua');
    recentOnly=!!data.partial;const t=local(data.stamp);return incidents(data,midnight(t.day)+t.time)
   },120000,force),addDay(day,force),addDay(dateStep(day,1),force)];
  if(force)stamp='';
  return jobs
 }
 function points(){
   const out=[...programme];
   for(let [key,value] of feeds)if(key.startsWith('events/')&&value.data)out.push(...value.data);
   return out.sort((a,b)=>a.start-b.start)
 }
 async function snapshot(day,realTravel){
   const jobs=reload();
   jobs.push(addDay(day),addDay(dateStep(day,1)));
   await Promise.race([Promise.all(jobs),new Promise(r=>setTimeout(r,1400))]);
   const start=midnight(day);
   return {version,day,weather:feeds.get('weather')?.data,weatherAlerts:feeds.get('weather/alerts/vg')?.data||[],incidents:realTravel?!!feeds.get('incidents')?.ok:null,works:!!feeds.get('works')?.ok,agenda:!!feeds.get('events/'+day)?.ok,points:[...points(),...feeds.get('works')?.data||[],...(realTravel&&feeds.get('incidents')?.ok?feeds.get('incidents').data:[])].filter(p=>p.end>start&&p.start<start+2*86400)}
 }
 function tick(){
   const g=get(),key=g.day+'-'+Math.floor(g.now/60)+'-'+version+'-'+g.mode+'-'+(g.idx?.alerts?.length||0)+'-'+Number(showOnMap);
   if(key===stamp)return;
   stamp=key;
   weather=feeds.get('weather')?.data;
   const at=midnight(g.day)+g.now,epoch=madridToEpoch(g.day,g.now);
   nowSky=sunlight(weather,g.day,g.now);
   cam.light(nowSky);
   road=[...(g.mode==='live'&&feeds.get('incidents')?.ok?feeds.get('incidents').data:[]),...feeds.get('works')?.data||[]].filter(p=>p.end>at&&p.start<at+86400).sort((a,b)=>a.start-b.start);
   agenda=points().filter(p=>p.end>at&&p.start<midnight(g.day)+15*86400);
   current=[...road,...agenda];active=current.filter(p=>p.start<=at);
   wxAlerts=activeWeatherAlerts(feeds.get('weather/alerts/vg')?.data,'vg',epoch,epoch+6*3600);
   const w=weatherAt(weather,g.day,g.now),n=active.length+wxAlerts.length+(g.mode==='live'?g.idx?.alerts?.length||0:0);
   const badgeUI='<span>'+symbol(w,nowSky)+met(w)+'</span><b>Asistente</b>'+(n?'<i>'+n+'</i>':icon('right',14));
   if(lastUI!==badgeUI){badge.innerHTML=lastUI=badgeUI}
   mob.signals=showOnMap?active:[];
   const roadBtn=$('trafikoaOpen');
   if(roadBtn)roadBtn.setAttribute('aria-pressed',String(showOnMap));
   dirty();
 }
 function card(p){
   const event=p.kind==='event',at=midnight(get().day)+get().now;
   const desc=event?short(p.day)+' · '+hm(p.time)+' · '+esc(p.place):p.kind==='incident'?(p.recent?'Aviso reciente · ':'Trafikoa · ')+hm(p.start):p.start<=at?'Hasta '+label(p.end,hm):'Desde '+label(p.start,hm);
   return '<button class="contextRow '+(event?'event':'')+'" data-context="'+esc(p.id)+'"><i>'+icon(event?'flag':'warning',17)+'</i><span>'+esc(p.name)+'<small>'+desc+'</small></span>'+icon('right',14)+'</button>'
 }
 const status=id=>{
   const f=feeds.get(id);return f?.task?'Consultando…':!f?.ok?f?.data?'Última lectura guardada':'Sin conexión':hm(local(f.time/1000).time)
 };
 function panel(pick){
  tick();
  const {mode,day,now,net,idx}=get(),sky=nowSky,hour=weatherAt(weather,day,now);
  const event=pick.detail,sim=mode==='sim';
  if(event){
    const p=event,isEvent=p.kind==='event',rule=disruptions.find(d=>d.day===p.day&&d.title===p.name);
    const head='<div class="frow">'+icon(isEvent?'flag':'warning',17)+(isEvent?'Evento':p.closure?'Corte de calle':'Incidencia')+'</div><h2>'+esc(p.name)+'</h2><small>'+esc(p.place)+'</small>';
    let body='<button class="backContext" data-assistant="all">'+icon('left',15)+' Todo el asistente</button>';
    if(isEvent){
      body+='<div class="contextHero"><b>'+short(p.day)+' · '+hm(p.time)+'</b><small>Posible afluencia de '+hm(p.start)+' a '+hm(p.end)+' en el entorno. Franja estimada.</small></div>';
      const weatherNow=weatherAt(weather,p.day,p.time);
      if(weatherNow)body+='<p>'+weatherName(weatherNow)+' · '+met(weatherNow)+(weatherNow.prob!=null?' · '+weatherNow.prob+' % de precipitación':'')+'</p>';
      if(covered(net,p.day)&&midnight(p.day)+p.time-1200>=midnight(local().day)+local().time)body+='<button class="action" data-assistant="route">'+icon('directions',17)+' Llegar 20 min antes</button>';
      else body+='<button class="action" data-assistant="go">'+icon('directions',17)+' Cómo llegar</button>';
      if(rule){
        body+='<h3>Paradas suspendidas · '+hm(rule.from)+' – '+hm(rule.to)+'</h3><p>El cálculo excluye estas paradas de TUVISA durante el desvío.</p>'+link(rule.url,'Aviso de TUVISA');
        for(const [k,ids] of Object.entries(rule.lines)){
          body+='<div class="changes"><b>'+esc(lineLabel(k))+'</b> '+ids.map(id=>net.stops[id]?'<button data-sid="'+id+'">'+esc(net.stops[id].name)+'</button>':'').filter(Boolean).join(' · ')+'</div>'
        }
      }
    }else if(p.kind==='incident')body+='<p>'+(p.recent?'Aviso reciente de Open Data Euskadi. Puede haber finalizado. Consulta de las ':'Lectura de Trafikoa a las ')+hm(p.start)+'. Vigencia sujeta a actualización. La duración real se desconoce.</p>'+link(p.url,'Trafikoa');
    else body+='<p>Desde '+label(p.start,hm)+'<br>Hasta '+label(p.end,hm)+'</p><p>Punto publicado por el Ayuntamiento. La proximidad al aviso puede afectar al recorrido. Comprueba los accesos y la señalización de la calle.</p>';
    if(p.kind!=='incident')body+='<p>'+link(p.url,isEvent?'Programa oficial':'Aviso municipal')+'</p>';
    return {head,body}
  }
  const head='<div class="frow">'+icon('radar',16)+' Vitoria-Gasteiz · '+short(day)+'</div><h2>Asistente de movilidad</h2><small>'+(sim?'Simulación':'Hora local')+' · '+hm(now)+' · '+sky.part+'</small>';
  const isNight=sky.light<.2;
  const mood=weatherMood(hour,isNight);
  const metaLine=hour?[hour.prob!=null?hour.prob+' % lluvia':hour.mm!=null?rain(hour)+' lluvia':'',hour.wind!=null?'Viento '+Math.round(hour.wind)+' km/h':''].filter(Boolean).join(' · '):'Se comparan horarios y avisos disponibles.';
  let body='<div class="contextHero weatherHero" data-mood="'+mood+'"><div class="whTop"><div class="whArt">'+weatherArt(hour,52,isNight)+'</div><div class="whTemp">'+(met(hour)||'–')+'</div><div class="whInfo"><b>'+weatherName(hour)+'</b><small>'+metaLine+'</small></div></div>';
  body+='<div class="sky"><span>'+icon('sunrise',15)+hm(sky.rise)+'</span><span>'+icon('sunset',15)+hm(sky.set)+'</span><em>'+(sky.approx?'Aprox.':'Hora local')+'</em></div></div>';
  if(wxAlerts.length)body+=wxAlerts.map(a=>`<div class="wxAlert" data-level="${esc(a.level)}"><b>${icon('warning',16)} ${esc(formatWeatherAlert(a))}</b>${a.description?`<small>${esc(a.description)}</small>`:''}${a.url?'<small>'+link(a.url,'Boletín oficial')+'</small>':''}</div>`).join('');
  const hours=Array.from({length:5},(_,i)=>Math.floor(now/3600)*3600+i*3600);
  if(hour)body+='<div class="horizon">'+hours.map((t,i)=>{const w=weatherAt(weather,day,t);const hNight=t<sky.rise||t>=sky.set;const p=Math.max(0,Math.min(100,Math.round(Number(w?.prob)||0)));return '<span'+(i===0?' class="now"':'')+'><em>'+(i===0?'Ahora':hm(t))+'</em>'+weatherArt(w,24,hNight)+'<b>'+(met(w)||'–')+'</b><i class="hRain"><i style="width:'+p+'%"></i></i><small>'+rain(w)+'</small></span>'}).join('')+'</div>';
  body+='<button type="button" class="wxOpenBtn" data-assistant="forecast" aria-haspopup="dialog">'+icon('cloud',17)+'Previsión 7 días · Euskalmet'+icon('right',15)+'</button>';
  body+='<button class="action" data-assistant="plan">'+icon('directions',17)+' Cuándo salir y cómo ir</button>';
  const alerts=idx?.alerts||[];
  if(alerts.length)body+='<button class="contextRow" data-assistant="alerts">'+icon('bell',17)+'<span>'+alerts.length+(alerts.length===1?' aviso del servicio real':' avisos del servicio real')+'<small>Moveuskadi · Consultar detalles</small></span>'+icon('right',14)+'</button>';
  body+='<h3>Eventos y desvíos</h3>'+(agenda.map(card).join('')||'<p>Sin eventos identificados en la agenda consultada.</p>')+'<p class="fine">Selección de grandes recintos y citas locales. La afluencia es orientativa.</p>';
  body+='<h3 id="assistantRoad">Cortes e incidencias · 24 h</h3><button class="backContext" aria-pressed="'+showOnMap+'" data-assistant="map">'+icon(showOnMap?'x':'layers',15)+(showOnMap?' Ocultar incidencias del mapa':' Mostrar incidencias en el mapa')+'</button>'+ (road.map(card).join('')||'<p>'+(feeds.get('works')?.ok?'Sin avisos fechados en la capa consultada.':'Capa municipal sin datos recientes.')+'</p>');
  if(recentOnly&&!sim)body+='<p class="fine">Open Data Euskadi · Cobertura parcial de avisos recientes. Alguno puede haber finalizado.</p>';
  if(sim)body+='<p class="fine">Los sucesos recientes de Trafikoa solo afectan a los viajes en vivo.</p>';
  body+='<h3>Última consulta</h3><div class="dataState">'+[['weather',weather?.source||'Meteorología'],['weather/alerts/vg','Avisos meteo'],['works','Ayuntamiento'],['incidents',recentOnly?'Euskadi · avisos recientes':'Trafikoa'],['events/'+day,'Kulturklik']].map(([key,title])=>'<p>'+title+'<span>'+status(key)+'</span></p>').join('')+'</div><button class="backContext" data-assistant="reload">'+icon('radar',16)+' Actualizar fuentes</button><p class="fine">'+(weather?.source==='AEMET'?link('https://www.aemet.es/es/eltiempo/prediccion/municipios/horas/vitoria-gasteiz-id01059','Predicción de AEMET'):link('https://open-meteo.com/','Tiempo de Open-Meteo'))+' · '+link('https://www.euskalmet.euskadi.eus/','Euskalmet')+' · '+link('https://www.kulturklik.euskadi.eus/','Kulturklik')+'</p>';
  return {head,body}
 }
 function focus(p){
   if(!p)return;
   mob.focusSignal=p;view({advisor:true,detail:p});
   cam.move({x:p.x,z:p.z,dist:990,tilt:39,...offset()})
 }
 function setMap(on){
   showOnMap=!!on;stamp='';tick()
 }
 function all(section=''){
   if(section==='road'&&!showOnMap)setMap(true);
   mob.focusSignal=null;view({advisor:true});
   if(section==='road')requestAnimationFrame(()=>$('assistantRoad')?.scrollIntoView({block:'start',behavior:'smooth'}))
 }
 badge.onclick=()=>all();
 document.addEventListener('click',e=>{
   const d=e.target.closest('button')?.dataset;
   if(d?.context)return focus(current.find(p=>p.id===d.context));
   if(!d?.assistant)return;
   const p=get().pick?.detail;
   switch(d.assistant){
    case 'all': all();break;
    case 'forecast':import('./weather-screen.js').then(m=>m.openWeatherScreen('vg')).catch(()=>{});break;
    case 'map':case 'minor':setMap(!showOnMap);break;
    case 'alerts':$('alerts').click();break;
    case 'reload':reload(true);tick();break;
    case 'plan':plan.start();break;
    case 'route':case 'go':
     if(p)plan.start(mob.here?{...mob.here,name:'Mi ubicación',ico:'locate'}:null,{name:p.place,x:p.x,z:p.z,ico:'flag'},d.assistant==='route'?{dir:'salidas',time:p.time,day:p.day,event:true}:null);
   }
 });
 reload();
 return {lightAt:(day,time)=>sunlight(weather,day,time),tick,panel,focus,open:all,setMap,snapshot,reload,changed(s){return feeds.get('weather')?.data!==s.weather||feeds.get('weather/alerts/vg')?.data!==s.weatherAlerts||!!feeds.get('works')?.ok!==s.works||!!feeds.get('events/'+s.day)?.ok!==s.agenda||feeds.get('works')?.data?.some(p=>!s.points.some(a=>a.id===p.id)&&p.end>midnight(s.day)&&p.start<midnight(s.day)+86400)},get showingOnMap(){return showOnMap},get roadCount(){return road.length},get version(){return version}}
}
