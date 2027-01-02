// Route codes are shared by some operators. Classify rail and special services first.
const groups={
 metro:['Metro','rail'],topo:['Topo','rail'],tram:['Tranvía','tram'],bei:['Bus eléctrico · BEI','bus'],train:['Cercanías','rail'],
 urban:['Autobuses urbanos','bus'],regional:['Autobuses interurbanos','bus'],
 rail:['Otros trenes','rail'],funicular:['Funicular','rail'],other:['Otros servicios','bus']
};
export function groupKey({k,operator:op,mode}){
 if(op==='vg'&&['A','B'].includes(k))return 'bei';
 if(op==='metro_bilbao'||op==='euskotren'&&k==='L3')return 'metro';
 if(/^renfe_/.test(op))return 'train';
 if(op==='funicular_artxanda'||k==='FA')return 'funicular';
 if(op==='euskotren'&&/^T[01]$/.test(k))return 'topo';
 if(mode==='tram'||/^T(R|G)/.test(k))return 'tram';
 if(mode==='rail'||op==='euskotren')return 'rail';
 if(['bilbobus','dbus','vg','tuvisa'].includes(op))return 'urban';
 return mode==='bus'?'regional':'other'
}
export function lineGroups(lines){
 const buckets=new Map();
 for(const l of lines){
  const k=groupKey(l);
  if(!buckets.has(k))buckets.set(k,[]);
  buckets.get(k).push(l)
 }
 return Object.entries(groups).filter(([id])=>buckets.has(id)).map(([id,[label,ico]])=>({
  id,label,ico,items:buckets.get(id).sort((a,b)=>a.k.localeCompare(b.k,'es',{numeric:true}))
 }))
}
export function setGroup(lines,allowed,key,only=false){
 const group=lines.filter(l=>groupKey(l)===key);
 const hide=!only&&group.some(l=>allowed(l.k));
 return lines.filter(l=>groupKey(l)===key?!hide:!only&&allowed(l.k)).map(l=>l.k)
}
// A partial group is already visible. One tap always clears it, even in a filtered list.
export function groupButtons(id,label,count){
 const action=count?'Ocultar':'Mostrar';
 return '<button data-onlygroup="'+id+'" aria-label="Mostrar solo '+label+'">Solo</button>'+
  '<button data-group="'+id+'" data-on="'+!!count+'" aria-label="'+action+' '+label+'">'+action+'</button>'
}
export function interleave(buckets){
 const result=[],size=Math.max(0,...buckets.map(b=>b.length));
 for(let i=0;i<size;i++)for(const list of buckets)if(i<list.length)result.push(list[i]);
 return result
}

// Primary rail corridors plus the busiest live urban and metropolitan bus trunks.
const principal={
 bi:['L1','L2','L1/L2','L3','TR','C1','C2','C3','77','56','30','A3247','A3115','A3136','A3336','A3411'],
 ss:['T0','T1','C1','13','28','5','33']
};
export const mainKeys=city=>principal[city];

// Shared map presets are temporary until the visitor explicitly changes their selection.
export function sharedLines(city,params,lines){
 const preset=params.get('lineas');
 if(params.get('ciudad')!==city||!preset)return;
 if(preset==='principales')return mainKeys(city)?.filter(k=>lines[k]);
 if(preset==='todas')return Object.keys(lines);
 const group=lineGroups(Object.values(lines)).find(g=>g.id===preset);
 return group?.items.map(l=>l.k)
}
