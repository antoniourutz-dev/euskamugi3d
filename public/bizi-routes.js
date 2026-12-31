export const cities={
 vg:['Vitoria-Gasteiz','Gasteiz',['all','tram','bei','urban','bike','rail','taxi']],
 bi:['Bilbao','Bilbo',['all','metro','tram','urban','bike','train','taxi']],
 ss:['Donostia','Donostia',['all','topo','urban','regional','bike','train','taxi']]
};
export const modes={
 all:['Mapa 3D','Principales','29b99d','Toda la ciudad'],
 tram:['Tranvía','Euskotren','92ca35','Líneas de tranvía'],
 bei:['BEI','Eléctrico','2fc9c1','Bus eléctrico'],
 urban:['Autobús','Urbano','ffac35','Bus urbano'],
 bike:['Bici','MugiBIKE','49acfe','Bici pública'],
 rail:['Tren','Estación','aa87e8','Estación de tren'],
 taxi:['Taxi','Paradas','ffb947','Paradas de taxi'],
 metro:['Metro','Bilbao','ff7162','Metro Bilbao'],
 train:['Tren','Cercanías','af89ea','Cercanías'],
 topo:['Topo','Euskotren','439ade','Líneas del Topo'],
 regional:['Autobús','Interurbano','b38feb','Interurbanos']
};
export function mapLink(c,id='all'){
 const p=new URLSearchParams({ciudad:c});
 if(['bike','taxi','rail'].includes(id)){
  p.set('capa',id);if(c!=='vg')p.set('capas',id)
 }else p.set('lineas',id==='all'?'principales':id);
 return (c==='vg'?'/mapa.html':'/viaje.html')+'?'+p
}
