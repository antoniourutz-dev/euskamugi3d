// Tactile multi-tone SVG weather art and hourly temperature/rain chart tailored to EuskaMugi 3D.
let gid=0;
const uid=p=>p+(++gid);

export function weatherMood(w,isNight=false){
 const c=Number(w?.code);
 if(c>=95)return 'storm';
 if((c>=71&&c<=77)||c===85||c===86)return 'snow';
 if(c>=61||(w?.mm!=null&&w.mm>0.25))return 'rain';
 if((c>=51&&c<61)||(w?.mm!=null&&w.mm>0.05))return 'drizzle';
 if(c>=45&&c<=48)return 'fog';
 if(c===3||(w?.cloud!=null&&w.cloud>=80))return isNight?'night-cloud':'overcast';
 if((c>=1&&c<=2)||(w?.cloud!=null&&w.cloud>=30))return isNight?'night-cloud':'partly';
 return isNight?'night':'clear'
}

export function weatherArt(w,size=48,isNight=false){
 const mood=weatherMood(w,isNight);
 const s=uid('ws'),c=uid('wc'),b=uid('wb'),r=uid('wr'),l=uid('wl'),m=uid('wm');
 const sunDefs=`<radialGradient id="${s}" cx="38%" cy="34%" r="65%"><stop offset="0%" stop-color="#fff099"/><stop offset="55%" stop-color="#ffbe3b"/><stop offset="100%" stop-color="#eb8212"/></radialGradient>`;
 const cloudDefs=(top='#ffffff',bot='#cfe4f0',backTop='#dcebf4',backBot='#a7c6da')=>
  `<linearGradient id="${c}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${top}"/><stop offset="100%" stop-color="${bot}"/></linearGradient>`+
  `<linearGradient id="${b}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${backTop}"/><stop offset="100%" stop-color="${backBot}"/></linearGradient>`;
 const dropDefs=`<linearGradient id="${r}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#67e8f9"/><stop offset="100%" stop-color="#0284c7"/></linearGradient>`;
 const boltDefs=`<linearGradient id="${l}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="100%" stop-color="#f59e0b"/></linearGradient>`;
 const moonDefs=`<linearGradient id="${m}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef9c3"/><stop offset="55%" stop-color="#fcd34d"/><stop offset="100%" stop-color="#d97706"/></linearGradient>`;
 const cloudPath=(dx=0,dy=0,sc=1)=>`<g transform="translate(${dx} ${dy}) scale(${sc})"><path d="M18 46h28a10 10 0 0 0 1.4-19.9A13.5 13.5 0 0 0 21.8 22a10.5 10.5 0 0 0-3.8 24Z" fill="url(#${c})"/><path d="M18 46h28a10 10 0 0 0 8.5-4.7 11 11 0 0 1-7.8 2.7H18.5a9.5 9.5 0 0 1-6.9-2.9A10 10 0 0 0 18 46Z" fill="#0f3548" opacity=".1"/></g>`;
 const drop=(x,y,h=10)=>`<path d="M${x} ${y}c-2.6 4-3.8 6.2-3.8 8a3.8 3.8 0 0 0 7.6 0c0-1.8-1.2-4-3.8-8Z" fill="url(#${r})" transform="rotate(14 ${x} ${y+h/2})"/>`;
 let defs='',shapes='';
 if(mood==='clear'){
  defs=sunDefs;
  const rays=Array.from({length:8},(_,i)=>{
   const a=i*45;
   return `<rect x="30.2" y="4.5" width="3.6" height="8.5" rx="1.8" fill="#ffcf54" transform="rotate(${a} 32 32)"/>`
  }).join('');
  shapes=`<circle cx="32" cy="32" r="24" fill="#ffcf54" opacity=".18"/>${rays}<circle cx="32" cy="32" r="14.5" fill="url(#${s})"/>`
 }else if(mood==='partly'){
  defs=sunDefs+cloudDefs();
  shapes=`<circle cx="24" cy="23" r="15.5" fill="#ffcf54" opacity=".2"/><circle cx="24" cy="23" r="11.5" fill="url(#${s})"/>${cloudPath(4,6,.92)}`
 }else if(mood==='overcast'){
  defs=cloudDefs('#ffffff','#d4e8f3','#d8eaf4','#9ec0d6');
  shapes=`<path d="M13 38h24a8.5 8.5 0 0 0 1.2-16.9A11 11 0 0 0 16.5 18a9 9 0 0 0-3.5 20Z" fill="url(#${b})"/>${cloudPath(5,5,.96)}`
 }else if(mood==='drizzle'){
  defs=cloudDefs('#f5fbfe','#bcd8e8')+dropDefs;
  shapes=`${cloudPath(0,-3,.94)}${drop(24,43,8)}${drop(37,46,8)}`
 }else if(mood==='rain'){
  defs=cloudDefs('#edf7fc','#a8cbe0')+dropDefs;
  shapes=`${cloudPath(0,-4,.96)}${drop(21,42,9)}${drop(33,46,9)}${drop(44,42,9)}`
 }else if(mood==='storm'){
  defs=cloudDefs('#d2e4f0','#789eb8')+dropDefs+boltDefs;
  shapes=`${cloudPath(0,-5,.96)}<path d="M35 37l-9 12.5h6.5L29 60l12-14.5h-6.8L38 37Z" fill="url(#${l})"/>${drop(18,45,8)}${drop(47,45,8)}`
 }else if(mood==='snow'){
  defs=cloudDefs('#ffffff','#cfe7f5');
  const flake=(x,y)=>`<g stroke="#bae6fd" stroke-width="2.1" stroke-linecap="round"><path d="M${x} ${y-4.5}v9M${x-4} ${y-2.2}l8 4.4M${x+4} ${y-2.2}l-8 4.4"/></g>`;
  shapes=`${cloudPath(0,-4,.95)}${flake(21,50)}${flake(33,54)}${flake(45,49)}`
 }else if(mood==='fog'){
  defs=cloudDefs('#f8fcfe','#cde2ee');
  shapes=`${cloudPath(0,-7,.9)}<rect x="11" y="42" width="42" height="4" rx="2" fill="#9bc2d6" opacity=".82"/><rect x="17" y="49" width="34" height="4" rx="2" fill="#9bc2d6" opacity=".62"/><rect x="13" y="56" width="28" height="3.6" rx="1.8" fill="#9bc2d6" opacity=".45"/>`
 }else if(mood==='night'){
  defs=moonDefs;
  shapes=`<circle cx="33" cy="31" r="22" fill="#fde68a" opacity=".12"/><path d="M41.5 40.5A15.5 15.5 0 0 1 23.5 22.5a15.5 15.5 0 0 1 3.3-9.6 16.5 16.5 0 1 0 24.3 24.3 15.5 15.5 0 0 1-9.6 3.3Z" fill="url(#${m})"/><path d="M47 13l1.4 3.4 3.4 1.4-3.4 1.4L47 22.6l-1.4-3.4-3.4-1.4 3.4-1.4Z" fill="#fef08a"/><circle cx="19" cy="17" r="1.8" fill="#fde68a" opacity=".85"/>`
 }else{
  defs=moonDefs+cloudDefs('#eef7fc','#b7d4e6');
  shapes=`<path d="M31 28.5A10.5 10.5 0 0 1 18.8 16.3a10.5 10.5 0 0 1 2.2-6.5 11.2 11.2 0 1 0 16.5 16.5 10.5 10.5 0 0 1-6.5 2.2Z" fill="url(#${m})"/>${cloudPath(6,6,.92)}`
 }
 return `<svg class="wxArt" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" aria-hidden="true"><defs>${defs}</defs>${shapes}</svg>`
}

export function tempSparkline(hours,nowH,isToday){
 const list=(hours||[]).filter(h=>Number.isFinite(h?.temp));
 if(list.length<2)return '';
 const W=560,H=112,padL=24,padR=24,topY=24,botY=86,spanX=W-padL-padR,spanY=botY-topY;
 const temps=list.map(h=>h.temp);
 const minT=Math.min(...temps),maxT=Math.max(...temps),range=Math.max(2,maxT-minT);
 const pts=list.map((h,i)=>{
  const x=padL+(list.length===1?.5:i/(list.length-1))*spanX;
  const y=botY-((h.temp-minT)/range)*spanY;
  const prob=Math.max(0,Math.min(100,Number(h.prob)||0));
  return {x,y,h,prob,i}
 });
 let line=`M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
 for(let i=0;i<pts.length-1;i++){
  const a=pts[i],b=pts[i+1],mx=((a.x+b.x)/2).toFixed(1);
  line+=` C${mx} ${a.y.toFixed(1)},${mx} ${b.y.toFixed(1)},${b.x.toFixed(1)} ${b.y.toFixed(1)}`
 }
 const area=`${line} L${pts.at(-1).x.toFixed(1)} ${botY+8} L${pts[0].x.toFixed(1)} ${botY+8} Z`;
 const lg=uid('wxl'),ag=uid('wxa');
 const barW=Math.max(5,Math.min(14,spanX/list.length*.42));
 const rainBars=pts.filter(p=>p.prob>=10).map(p=>{
  const bh=Math.max(4,p.prob/100*42);
  return `<rect x="${(p.x-barW/2).toFixed(1)}" y="${(botY+8-bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="${(barW/2).toFixed(1)}" fill="#38bdf8" opacity="${(0.18+p.prob/360).toFixed(2)}"/>`
 }).join('');
 const maxIdx=pts.reduce((best,p,i)=>p.h.temp>pts[best].h.temp?i:best,0);
 const minIdx=pts.reduce((best,p,i)=>p.h.temp<pts[best].h.temp?i:best,0);
 const nowIdx=isToday?pts.findIndex(p=>p.h.h===nowH):-1;
 const labelSet=new Set([0,pts.length-1,maxIdx,minIdx,...(nowIdx>=0?[nowIdx]:[])]);
 const shownLabels=[];
 for(const idx of [...labelSet].sort((a,b)=>a-b)){
  const p=pts[idx];
  if(shownLabels.some(q=>Math.abs(q.x-p.x)<36))continue;
  shownLabels.push(p)
 }
 const dots=shownLabels.map(p=>{
  const active=p.i===nowIdx;
  const ly=Math.max(14,p.y-10);
  return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${active?5.5:3.8}" fill="${active?'#10b981':'#ffffff'}" stroke="${active?'#ffffff':'#0f766e'}" stroke-width="${active?2.4:2}"/>`+
   `<text x="${p.x.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="${active?'#047857':'#143e53'}">${Math.round(p.h.temp)}°</text>`
 }).join('');
 const step=Math.max(1,Math.ceil(list.length/6));
 const ticks=pts.filter((_,i)=>i===0||i===pts.length-1||i%step===0).filter((p,i,arr)=>!i||p.x-arr[i-1].x>44).map(p=>{
  const txt=isToday&&p.h.h===nowH?'Ahora':String(p.h.h).padStart(2,'0')+'h';
  return `<text x="${p.x.toFixed(1)}" y="${H-3}" text-anchor="middle" font-size="11" font-weight="700" fill="#4a6977">${txt}</text>`
 }).join('');
 return `<div class="wxChartWrap" aria-hidden="true"><svg class="wxChart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="${lg}" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#0ea5e9"/><stop offset="50%" stop-color="#10b981"/><stop offset="100%" stop-color="#f59e0b"/></linearGradient><linearGradient id="${ag}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#14b8a6" stop-opacity=".24"/><stop offset="100%" stop-color="#14b8a6" stop-opacity="0"/></linearGradient></defs><line x1="${padL}" y1="${botY+8}" x2="${W-padR}" y2="${botY+8}" stroke="#d5e7ea" stroke-width="1"/>${rainBars}<path d="${area}" fill="url(#${ag})"/><path d="${line}" fill="none" stroke="url(#${lg})" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>${dots}${ticks}</svg></div>`
}
