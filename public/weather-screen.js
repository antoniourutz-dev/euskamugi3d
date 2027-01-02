// Multi-day Euskalmet weather screen shared across Vitoria-Gasteiz, Bilbao and Donostia.
import {esc} from './directory.js';
import {icon} from './icons.js';
import {codes} from './territory.js';
import {weatherName} from './context.js';
import {formatWeatherAlert} from './weather-alerts.js';
import {fetchAir,fetchPollen,formatAirSummary,formatPollenSummary} from './env-data.js';

const CITIES=['vg','bi','ss'];
const forecastCache=new Map();

const skyIcon=w=>w?.code===0?'sun':w?.mm>0.1||w?.code>=51?'rain':'cloud';
const deg=v=>Number.isFinite(v)?Math.round(v)+'°':'—';
const unit=(v,u)=>Number.isFinite(v)?Math.round(v)+u:'—';

function dayLabel(dateStr,index){
 if(index===0)return {title:'Hoy',sub:dateStr.slice(8)+'/'+dateStr.slice(5,7)};
 if(index===1)return {title:'Mañana',sub:dateStr.slice(8)+'/'+dateStr.slice(5,7)};
 const d=new Date(dateStr+'T12:00:00Z');
 const wd=new Intl.DateTimeFormat('es-ES',{weekday:'short',timeZone:'UTC'}).format(d).replace(/\.$/,'');
 const cap=wd.charAt(0).toUpperCase()+wd.slice(1);
 return {title:cap+' '+Number(dateStr.slice(8)),sub:dateStr.slice(8)+'/'+dateStr.slice(5,7)}
}

async function loadCityForecast(city,force=false){
 const now=Date.now();
 const hit=forecastCache.get(city);
 if(!force&&hit&&hit.expire>now)return hit.data;
 const r=await fetch('/api/weather/forecast/'+city,{cache:force?'no-store':'default',signal:AbortSignal.timeout(14000)});
 if(!r.ok)throw Error('No se pudo cargar la previsión');
 const data=await r.json();
 if(!Array.isArray(data?.days)||!data.days.length)throw Error('Previsión sin días');
 forecastCache.set(city,{data,expire:now+300000});
 return data
}

export function openWeatherScreen(initialCity='vg'){
 const existing=document.getElementById('weatherScreen');
 if(existing)existing.remove();
 let city=CITIES.includes(initialCity)?initialCity:'vg';
 let selectedIndex=0,serial=0,currentData=null,envData={air:null,pollen:null};

 const dlg=document.createElement('dialog');
 dlg.id='weatherScreen';
 dlg.setAttribute('aria-labelledby','wxScreenTitle');
 dlg.innerHTML=`
  <header>
   <div class="wxBrand">
    <div class="wxEyebrow">El tiempo · Euskadi <span id="wxSourceBadge">Consultando…</span></div>
    <h2 id="wxScreenTitle">${esc(codes[city])}</h2>
   </div>
   <div class="wxHeadBtns">
    <button type="button" data-refresh aria-label="Actualizar previsión" title="Actualizar">${icon('restart',18)}</button>
    <button type="button" data-close aria-label="Cerrar previsión" title="Cerrar" autofocus>×</button>
   </div>
  </header>
  <div class="wxTabs" role="tablist" aria-label="Elegir capital">
   ${CITIES.map(c=>`<button type="button" role="tab" data-city="${c}" aria-pressed="${c===city}">${esc(codes[c].replace('Vitoria-Gasteiz','Vitoria'))}</button>`).join('')}
  </div>
  <div class="wxBody" role="region" aria-live="polite" aria-label="Previsión meteorológica"></div>
  <footer>
   <span id="wxFootSource">Previsión oficial Euskalmet y evolución horaria</span>
   <span><a href="https://www.euskalmet.euskadi.eus/" target="_blank" rel="noopener noreferrer">Euskalmet ↗</a> · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo ↗</a></span>
  </footer>`;
 document.body.append(dlg);
 const body=dlg.querySelector('.wxBody');
 const badge=dlg.querySelector('#wxSourceBadge');
 const title=dlg.querySelector('#wxScreenTitle');
 const foot=dlg.querySelector('#wxFootSource');

 dlg.onclose=()=>dlg.remove();
 dlg.addEventListener('keydown',e=>e.stopPropagation());
 dlg.showModal();

 function renderEnv(){
  const airList=Array.isArray(envData.air?.stations)?envData.air.stations:[];
  const air=formatAirSummary(airList[0]||null);
  const pollen=formatPollenSummary(envData.pollen,city);
  if(!air&&!pollen)return '';
  return `<section class="wxEnv" aria-label="Calidad del aire y polen">
   ${air?`<div><b>${icon('leaf',15)} ${esc(air.title)}</b><span>${esc(air.detail)}</span><small>${esc(air.meta)}</small></div>`:''}
   ${pollen?`<div><b>${icon('leaf',15)} ${esc(pollen.title)}</b><span>${esc(pollen.detail)}</span><small>Red de polen · Dpto. de Salud</small></div>`:''}
  </section>`
 }

 function render(){
  title.textContent=codes[city];
  for(const b of dlg.querySelectorAll('[data-city]'))b.setAttribute('aria-pressed',String(b.dataset.city===city));
  if(!currentData)return;
  const d=currentData,days=d.days;
  if(selectedIndex>=days.length)selectedIndex=0;
  const day=days[selectedIndex],isToday=selectedIndex===0;
  badge.textContent=d.euskalmet?'Euskalmet':d.hourlySource||'Previsión';
  foot.textContent='Fuentes: '+d.source+(d.alertSource?' · Avisos '+d.alertSource:'');

  const weekMin=Math.min(...days.map(x=>x.min));
  const weekMax=Math.max(...days.map(x=>x.max));
  const span=Math.max(1,weekMax-weekMin);

  const cur=isToday&&d.current?d.current:null;
  const heroCode=cur?cur:{code:day.code,mm:day.mm};
  const rainy=(cur?.mm||0)>0.1||(cur?.code??day.code)>=51;
  const heroTitle=isToday?'Ahora en '+codes[city]:dayLabel(day.date,selectedIndex).title+' · '+dayLabel(day.date,selectedIndex).sub;
  const condText=day.euskalmetSummary||weatherName(heroCode);
  const alertHTML=(d.alerts||[]).length?`<section class="wxAlerts" aria-label="Avisos meteorológicos oficiales">${d.alerts.map(a=>`<div class="wxAlert" data-level="${esc(a.level)}"><b>${icon('warning',16)} ${esc(formatWeatherAlert(a))}</b>${a.description?`<small>${esc(a.description.replace(/^-\s+/,''))}</small>`:''}${a.url?`<small><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Boletín oficial ↗</a></small>`:''}</div>`).join('')}</section>`:'';

  const bulletinParts=[day.euskalmetText,day.euskalmetWind&&!day.euskalmetText?.includes(day.euskalmetWind)?day.euskalmetWind:''].filter(Boolean);
  const bulletinHTML=bulletinParts.length?`<div class="wxBulletin"><small>Boletín oficial · Euskalmet</small><p>${esc(bulletinParts.join(' '))}</p></div>`:'';

  const nowH=d.current?.h??0;
  const hoursList=(day.hours||[]).filter(h=>!isToday||h.h>=nowH);
  const shownHours=hoursList.length?hoursList:(day.hours||[]);

  body.innerHTML=`
   ${alertHTML}
   <article class="wxHero${rainy?' rainy':''}">
    <div class="wxHeroTop">
     <div class="wxMain">
      ${icon(skyIcon(heroCode),46)}
      <div>
       <div class="wxTemp">${cur?deg(cur.temp):deg(day.max)}</div>
      </div>
      <div class="wxCond">
       <b>${esc(condText)}</b>
       <small>${esc(heroTitle)} · Mín ${deg(day.min)} / Máx ${deg(day.max)}</small>
      </div>
     </div>
     ${day.rise&&day.set?`<div class="wxSun"><span>${icon('sunrise',16)} ${esc(day.rise)}</span><span>${icon('sunset',16)} ${esc(day.set)}</span></div>`:''}
    </div>
    <div class="wxMetrics">
     <div><span>${isToday?'Lluvia ahora':'Lluvia total'}</span><b>${cur?(cur.mm!=null?cur.mm+' mm':'—'):(day.mm!=null?day.mm+' mm':'—')}</b></div>
     <div><span>Prob. lluvia</span><b>${unit(cur?.prob??day.prob,' %')}</b></div>
     <div><span>Viento</span><b>${unit(cur?.wind??day.windMax,' km/h')}</b></div>
     <div><span>Rachas máx.</span><b>${unit(cur?.gust??day.gustMax,' km/h')}</b></div>
    </div>
    ${bulletinHTML}
   </article>
   <h3 class="wxSecTitle">${isToday?'Evolución por horas · Hoy':'Por horas · '+esc(dayLabel(day.date,selectedIndex).title)}<small>Hora local</small></h3>
   <div class="wxHours" role="list">
    ${shownHours.map(h=>`<div class="wxHour${isToday&&h.h===nowH?' now':''}" role="listitem">
     <span>${isToday&&h.h===nowH?'Ahora':String(h.h).padStart(2,'0')+':00'}</span>
     ${icon(skyIcon(h),20)}
     <b>${deg(h.temp)}</b>
     <em>${h.prob!=null?Math.round(h.prob)+' %':h.mm!=null?h.mm+' mm':'—'}</em>
     <small>${h.wind!=null?Math.round(h.wind)+' km/h':''}</small>
    </div>`).join('')}
   </div>
   <h3 class="wxSecTitle">Próximos ${days.length} días<small>Toca un día para ver detalle</small></h3>
   <div class="wxDays" role="group" aria-label="Previsión diaria">
    ${days.map((item,i)=>{
     const lbl=dayLabel(item.date,i);
     const left=((item.min-weekMin)/span*100).toFixed(1);
     const width=Math.max(8,((item.max-item.min)/span*100)).toFixed(1);
     return `<button type="button" class="wxDay" data-day="${i}" aria-pressed="${i===selectedIndex}">
      <span class="wxDayName"><b>${esc(lbl.title)}</b><small>${esc(item.euskalmetSummary||weatherName({code:item.code,mm:item.mm}))}</small></span>
      ${icon(skyIcon(item),20)}
      <span class="wxRainTag">${item.prob!=null?item.prob+' %':item.mm!=null?item.mm+' mm':'—'}</span>
      <span class="wxBarWrap"><span>${deg(item.min)}</span><i class="wxBarTrack"><i class="wxBarFill" style="left:${left}%;width:${width}%"></i></i><strong>${deg(item.max)}</strong></span>
      <span class="wxGust">${item.gustMax!=null?item.gustMax+' km/h':''}</span>
     </button>`
    }).join('')}
   </div>
   ${renderEnv()}`
 }

 async function load(force=false){
  const ticket=++serial;
  currentData=null;envData={air:null,pollen:null};
  title.textContent=codes[city];
  badge.textContent='Consultando…';
  for(const b of dlg.querySelectorAll('[data-city]'))b.setAttribute('aria-pressed',String(b.dataset.city===city));
  body.innerHTML='<p class="wxState">Consultando previsión de Euskalmet y próximos días…</p>';
  Promise.all([fetchAir(city),fetchPollen(city)]).then(([air,pollen])=>{
   if(ticket!==serial||!dlg.open)return;
   envData={air,pollen};
   if(currentData)render()
  }).catch(()=>{});
  try{
   const data=await loadCityForecast(city,force);
   if(ticket!==serial||!dlg.open)return;
   currentData=data;selectedIndex=0;render()
  }catch{
   if(ticket!==serial||!dlg.open)return;
   badge.textContent='Sin conexión';
   body.innerHTML='<p class="wxState">No se ha podido consultar la previsión ahora.<br><button type="button" class="wxRetry" data-retry>Volver a intentar</button></p>'
  }
 }

 dlg.onclick=e=>{
  if(e.target===dlg){dlg.close();return}
  const b=e.target.closest('button');if(!b)return;
  if('close' in b.dataset){dlg.close();return}
  if('refresh' in b.dataset||'retry' in b.dataset){load(true);return}
  if(b.dataset.city&&b.dataset.city!==city){city=b.dataset.city;load(false);return}
  if(b.dataset.day!=null){selectedIndex=+b.dataset.day;render();body.scrollTo({top:0,behavior:'smooth'})}
 };
 load(false)
}
