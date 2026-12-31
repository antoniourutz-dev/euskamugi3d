// Group only markers that would overlap at this zoom. Keep original stop IDs in the board.
export function groupStops(stops,project,width,height,spacing=33){
 const groups=[],buckets=new Map();
 for(const stop of stops){
  const {x,y}=project(stop);
  if(x<-15||y<-15||x>width+15||y>height+15)continue;
  const col=Math.floor(x/spacing),row=Math.floor(y/spacing);
  let group,nearest=spacing*spacing;
  for(let i=col-1;i<=col+1;i++)for(let j=row-1;j<=row+1;j++){
   for(const g of buckets.get(i+','+j)||[]){
    const d=(g.x-x)**2+(g.y-y)**2;
    if(d<nearest){group=g;nearest=d}
   }
  }
  if(group)group.stops.push(stop);
  else{
   const cell=col+','+row;
   group={x,y,stops:[stop]};groups.push(group);
   if(!buckets.has(cell))buckets.set(cell,[]);
   buckets.get(cell).push(group)
  }
 }
 return groups
}

const ll=p=>[42.85-p.z/111100,p.x/81740-2.675];
export function stopMarkers(map,L,onSelect,brand){
 const layer=L.layerGroup().addTo(map);
 let stops=[],selected='';
 function choose(list,at){
  const el=document.createElement('div');el.className='zb-shared';
  for(const s of list){
   const b=document.createElement('button');
   b.textContent=s.name+' · '+brand(s.op);
   b.onclick=()=>{map.closePopup();onSelect(s.key)};
   el.append(b)
  }
  L.popup({maxWidth:204,minWidth:168,autoPanPadding:[8,8]}).setLatLng(at).setContent(el).openOn(map)
 }
 function update(){
  layer.clearLayers();
  const {x:w,y:h}=map.getSize();
  const groups=groupStops(stops,p=>map.latLngToContainerPoint(ll(p)),w,h,map.getZoom()<16?34:27);
  for(const g of groups){
   const list=g.stops,p=list[0],at=ll(p),multi=list.length>1;
   const title=multi?list.length+' paradas. Ampliar zona':p.name+' · '+brand(p.op);
   const pin=L.marker(at,{title,alt:title,keyboard:true,icon:L.divIcon({
    className:'zb-marker'+(multi?' group':'')+(p.key===selected?' selected':''),
    html:multi?String(list.length):'',iconSize:[26,26],iconAnchor:[13,13]
   })}).addTo(layer);
   pin.on('click',()=>{
    if(!multi)return onSelect(p.key);
    if(map.getZoom()>=17||list.every(s=>Math.hypot(s.x-p.x,s.z-p.z)<15))return choose(list,at);
    map.setView(at,Math.min(map.getZoom()+2,18))
   })
  }
 }
 map.on('moveend',update);
 return (items,key)=>{
  if(stops===items&&selected===key)return;
  selected=key;
  const point=key&&items.find(s=>s.key===key);
  stops=point?[point]:items;
  if(point&&!map.getBounds().contains(ll(point)))map.panTo(ll(point),{animate:false});
  update()
 }
}
