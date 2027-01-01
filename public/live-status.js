// A timetable is useful at a stop, but never a source of vehicle coordinates.
export const fixTtl=source=>source==='Dbus'?300:source==='SIRI'||source==='CTB · Bizkaibus'||source==='CTB · Metro Bilbao'||source==='Metro Bilbao'?180:100;
export function isPublished(v,now=Date.now()/1000){
 const stamp=v?.stamp??v?.t?.g?.stamp;
 const ttl=fixTtl(v?.provider||v?.t?.g?.source);
 return !!v?.gps&&Number.isFinite(stamp)&&stamp>=now-ttl&&stamp<=now+30&&Number.isFinite(v.x)&&Number.isFinite(v.z)
}
export function isForecast(v,now=Date.now()/1000){
 return !!v?.forecast&&!v.gps&&/^TG[12]$/.test(v.t?.k)&&Number.isFinite(v.stamp)&&v.stamp>=now-180&&v.stamp<=now+30&&Number.isFinite(v.x)&&Number.isFinite(v.z);
}
export function liveStatus(refresh){
 const control=document.getElementById('live'),caption=document.getElementById('liveLabel'),reading=document.getElementById('liveReading');
 let last='',lock=0;
 control.onclick=()=>{
  if(Date.now()-lock<3000)return;
  lock=Date.now();control.classList.add('polling');refresh();
  setTimeout(()=>control.classList.remove('polling'),1600)
 };
 return function update(rows,initial=false,hidden=false){
  const now=Date.now()/1000;
  let latest=0,n=0,e=0;
  for(const v of rows){if(isPublished(v,now)){n++;latest=Math.max(latest,v.stamp??v.t.g.stamp)}else if(isForecast(v,now)){e++;latest=Math.max(latest,v.stamp)}}
  const offline=navigator.onLine===false;
  const state=hidden?'hidden':offline?'offline':n?'ready':e?'forecast':initial?'loading':'none';
  const label={hidden:'Solo líneas',offline:'Sin conexión',ready:'En directo',forecast:'Previsión en directo',loading:'Conectando',none:'Sin posiciones'}[state];
  const age=Math.max(0,Math.floor(now-latest));
  const subtitle=hidden?'Ver vehículos':e?(n?n+' GPS · ':'')+e+' tranv. est. · '+age+' s':n?n+(n===1?' vehículo':' vehículos')+' · '+(age<3?'ahora':age+' s'):initial&&!offline?'Buscando GPS':'Toca para actualizar';
  const text=label+' · '+subtitle;
  if(text===last)return;
  last=text;control.dataset.state=state;
  caption.textContent=label;reading.textContent=subtitle;
  control.title=hidden?'Volver a mostrar vehículos':label+' · '+(n||e?'Última actualización hace '+age+' s. ':'')+'GPS: movimiento estimado a partir de lecturas reales; el punto verde es la última medición. '+(e?'Tranvía estimado: previsión de Euskotren sin GPS. ':'')+'Actualizar posiciones';
  control.setAttribute('aria-label',control.title)
 }
}
