const paths={
lift:'<rect x="3" y="2" width="18" height="20" rx="3"/><path d="M8 16V7m-3 3 3-3 3 3m5-3v9m-3-3 3 3 3-3"/>',
accessible:'<circle cx="10" cy="4" r="2"/><path d="m10 8 1 5h6l2 6 2-1M10 9h6M7 10a6 6 0 1 0 7 7"/>',
toilet:'<circle cx="6" cy="4" r="1.8"/><circle cx="18" cy="4" r="1.8"/><path d="M3 13V9h6v4M5 10v11m2-11v11m10-12-3 7h8l-3-7zm0 7v5m2-5v5M12 3v18"/>',
water:'<path d="M12 2c-2 4-7 9-7 13a7 7 0 0 0 14 0c0-4-5-9-7-13zm-3 13a3 3 0 0 0 3 3"/>',
repair:'<path d="M14 4a5 5 0 0 0-1 6L3 19l2 2 10-9a5 5 0 0 0 6-6l-3 3-3-3 3-3a5 5 0 0 0-4 1Z"/>',
charge:'<path d="m13 2-9 12h7l-1 8 10-13h-8z"/>',
blocks:'<path d="M2 21h20M4 20V8l9-5v17m0-12 7 3v9m-13-9 3-1.6M7 15l3-1.6M16 13v1m0 3v1"/>',
wheel:'<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.2"/><path d="M3 9.5 10 11m4 0 7-1.5M12 14v7M4 13l4 2 2 5m10-7-4 2-2 5"/>',
settings:'<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
skip:'<path d="m5 5 10 7L5 19zM19 5v14"/>',
restart:'<path d="M4 11a8 8 0 1 1 1.8 6M4 4v7h7"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
moon:'<path d="M20.5 14a9 9 0 0 1-10.7-11 9.2 9.2 0 1 0 10.7 11Z"/>',
sunrise:'<path d="M2 20h20M4 16h16M8 16a4 4 0 1 1 8 0M12 9V2m-3 3 3-3 3 3M5 11 3 9m16 2 2-2"/>',
sunset:'<path d="M2 20h20M4 16h16M8 16a4 4 0 1 1 8 0M12 9V2M9 6l3 3 3-3M5 11 3 9m16 2 2-2"/>',
rain:'<path d="M5 15a4 4 0 0 1 1-8 6.3 6.3 0 0 1 12 1 3.5 3.5 0 0 1 1 7M9 14l-2 5m6-4-2 6m6-7-2 5"/>',
cloud:'<path d="M6 19a5 5 0 1 1 0-10 6 6 0 0 1 12 1 4.5 4.5 0 0 1 0 9Z"/>',
warning:'<path d="m3 17 7-13a2.3 2.3 0 0 1 4 0l7 13a2 2 0 0 1-2 3H5a2 2 0 0 1-2-3ZM12 9v4m0 3v.1"/>',
rail:'<rect x="5" y="2" width="14" height="16" rx="4"/><path d="M5 11h14M5 6h14m-7 0v5M9 18l-3 4m9-4 3 4M8 15h.2M16 15h.2M8 21h8"/>',
plane:'<path d="M10 9V4a2 2 0 0 1 4 0v5l8 5v2l-8-2v5l3 2v1l-5-1-5 1v-1l3-2v-5l-8 2v-2Z"/>',
directions:'<path d="M3 5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0ZM8 5h9a3.5 3.5 0 0 1 0 7H7a3.5 3.5 0 0 0 0 7h14m-4-4 4 4-4 4"/>',
swap:'<path d="M7 20V4m-4 4 4-4 4 4M17 4v16m-4-4 4 4 4-4"/>',
walk:'<circle cx="14" cy="4" r="2"/><path d="m6 12 2-4 4-1 4 5 3 1M9 22l3-6 4 6M13 8l-3 6 2 2m-2-2-4 5H3"/>',
flag:'<path d="M5 22V4m0 1C9 0 14 9 20 4v10c-6 4-10-4-15 0"/>',
star:'<path d="m12 2 3.1 6.4 7 1-5 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5-5 7-1Z"/>',
wait:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
camera:'<rect x="2" y="6" width="14" height="13" rx="3"/><path d="m16 10 6-4v12l-6-4"/><circle cx="6" cy="10" r="1" fill="currentColor"/>',
taxi:'<path d="M5 10 7 6h10l2 4M10 3h4M5 19v2m14-2v2"/><rect x="2" y="10" width="20" height="9" rx="3"/><path d="M6 14h1m10 0h1m-8 2h4"/>',
bike:'<circle cx="5.5" cy="16.5" r="4"/><circle cx="18.5" cy="16.5" r="4"/><path d="m5.5 16.5 4-8h6l-4 8h-6m6 0-3-11H6M13 4h2l3.5 12.5"/>',
parking:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M10 17V7h3a3 3 0 0 1 0 6h-3"/>',
secure:'<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
traffic:'<path d="M3 19V9m6 10V5m6 14v-7m6 7V3"/>',
cycling:'<path d="M3 19 8 5m8 0 5 14M12 5v2m0 4v2m0 4v2"/>',
layers:'<path d="m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5"/>',
locate:'<path d="m3 11 18-8-8 18-2-8z"/>',
tram:'<path d="M7 3h10M12 3v3M7 20l-2 2m12-2 2 2M5 13h14M12 7v6"/><rect x="5" y="6" width="14" height="13" rx="3"/><path d="M8.5 16h.1m6.8 0h.1" stroke-width="2.4"/>',
bus:'<rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 7h16M4 13h16M7 19v2m10-2v2M2 9v2m20-2v2M9 5h6"/><path d="M8 16h.1m7.9 0h.1" stroke-width="2.5"/>',
radio:'<path d="M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>',
playCircle:'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z" fill="currentColor" stroke="none"/>',
play:'<path d="m7 4 12 8L7 20z" fill="currentColor"/>',pause:'<path d="M8 6v12m8-12v12" stroke-width="3.5"/>',
down:'<path d="m6 9 6 6 6-6"/>',up:'<path d="m6 15 6-6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',left:'<path d="m15 6-6 6 6 6"/>',
leftTurn:'<path d="M3 5v6h6M3 11a9 9 0 1 1 2.8 8"/>',rightTurn:'<path d="M21 5v6h-6m6 0a9 9 0 1 0-2.8 8"/>',
info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.25"/>',
collapse:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M10 4v16M15.5 9.5 13 12l2.5 2.5"/>',
search:'<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
bell:'<path d="M18 9a6 6 0 1 0-12 0c0 6-2 6-2 8h16c0-2-2-2-2-8M10 20c1 1.8 3 1.8 4 0M12 2v1"/>',
radar:'<path d="M20 9a9 9 0 1 1-5-5M17 12a5 5 0 1 1-5-5m0 5 8-8"/><circle cx="12" cy="12" r="1"/>',
focus:'<circle cx="12" cy="12" r="7"/><path d="M2 12h3m14 0h3M12 2v3m0 14v3"/><circle cx="12" cy="12" r="2"/>',
full:'<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',x:'<path d="m6 6 12 12M6 18 18 6"/>',
menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
game:'<path d="M7 5c-3 0-4 3-5 10-.7 5 2.6 6 5 3l2-2h6l2 2c2.4 3 5.7 2 5-3-1-7-2-10-5-10Z"/><path d="M6 11h4m-2-2v4m7-1h.1m2.4-2.5h.1"/>',
keyboard:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8"/>',
pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
};
export function icon(name,size=20){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>'}
export const colors={TG1:'#4af2bc',TG2:'#46b7ff',A:'#ffb34e',B:'#ff659f','1':'#ffe267','3':'#65ddff','4':'#ff777a','5':'#b0e865','6':'#be96ff','7':'#ffc492','8':'#ff984e','9':'#7b9dff','10':'#66db8f','11':'#98d7bb',G1:'#c3aeff',G2:'#d7aaeb',G3:'#a398f7',G4:'#dab1ff',G6:'#929ffc',E1:'#bbe066',E7:'#dabfea'};
export const lineLabel=k=>k==='A'||k==='B'?'BEI '+k:/^\d+$/.test(k)?'L'+k:k;
export const type=k=>k.startsWith('TG')?'tram':'bus';
export function makeSprites(){
 const sprites={};
 for(let kind of ['flag','warning','tram','bus','bike','taxi','camera','parking','secure','traffic','cycling','rail','plane','pin','walk']){
  let img=new Image();
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(icon(kind,40).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replaceAll('currentColor','#071824').replace('1.85','2.3'));
  sprites[kind]=img
 }
 return sprites
}
