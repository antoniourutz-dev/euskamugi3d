// Camera geometry shared by the three cities. CSS dimensions and ground metres.
export const smallView=(w=innerWidth,h=innerHeight)=>w<=760||h<=510;
export function viewOffset(w,h,left,right,simulation=false){
 if(!smallView(w,h))return {ox:((left?left+20:0)-(right?right+144:76))/2,oy:simulation?-13:3};
 if(!right)return {ox:0,oy:simulation?-9:9};
 return h<=510?{ox:w*.15,oy:0}:{ox:0,oy:-Math.min(173,h*.207)}
}

export function homeView(city,w,h,left,simulation=false){
 const small=smallView(w,h);
 const room=w-(!small&&left?left+95:38);
 const maxHeight=h-(simulation?166:135);
 const d=h/(2*Math.tan(39*Math.PI/360));
 const dist=Math.max(5080,d*(small?4390:4860)/Math.max(270,room),d*3210/Math.max(285,maxHeight));
 // Centre Donostia over the land side of the bay.
 const [x,z]=city==='ss'?[175,1010]:city==='bi'?[5,50]:[small?-24:18,-185];
 return {x,z,tilt:small?38:45,yaw:small?-4:-9,dist:Math.min(16800,dist)}
}
// Reframe an untouched overview after rotation. Never reset a user pan or zoom
// when a phone hides its browser bar or resizes the visual viewport.
export function atHome(target,initial){
 return !!initial&&['x','z','yaw','tilt','dist'].every(key=>Math.abs(target[key]-initial[key])<.001)
}

// Web Mercator ground resolution for a 256 px tile, measured at the camera centre.
export const metresPerPixel=(lat,zoom)=>156543.033928*Math.cos(lat*Math.PI/180)/2**zoom;
export const zoomAtScale=(lat,scale)=>Math.log2(metresPerPixel(lat,0)/scale);

export function urbanLayout(w,h){
 const $=id=>document.getElementById(id);
 if($('cityHud').hidden)return {left:0,right:0,offset:{ox:0,oy:0},clips:[[12,10,Math.min(w-80,360),53],[w-63,12,60,254],[w-290,h-24,290,24]]};
 const left=$('side').offsetWidth,right=$('urbanSelection').offsetWidth,sim=document.body.classList.contains('sim');
 const clips=['side','expand','modes','navigation','quickPlan','quickMob','sky28','right','urbanSelection','legend','credit','mapKey28'].flatMap(id=>id==='right'?[...$(id).children]:[$(id)]).map(el=>el.getBoundingClientRect()).filter(b=>b.width&&b.height).map(b=>[b.left-5,b.top-4,b.width+10,b.height+8]);
 return {left,right,offset:viewOffset(w,h,left,right,sim),sim,clips}
}
export const cityUrl=c=>c==='vg'?'/mapa.html':'/viaje.html?ciudad='+c;
export function vitoriaUrl(params){
 const u=new URLSearchParams();
 for(const k of ['linea','capa','camara'])if(params.get(k))u.set(k,params.get(k));
 return '/'+(u.size?'?'+u.toString():'')
}
