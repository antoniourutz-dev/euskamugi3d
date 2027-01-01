// IDs are stable across timetable refreshes and unique per operator.
export const municipal={
 kbus:['bi','Kbus · Barakaldo','KB'],erandio_busa:['bi','Erandio! Busa','ER'],lejoan_busa:['bi','Lejoan Busa','LE'],
 etxebarribus:['bi','EtxebarriBus','ET'],bizkaibus:['bi','Bizkaibus',''],
 funicular_artxanda:['bi','Funicular de Artxanda','FA'],
 ekialdebus:['ss','Lurraldebus · Ekialdebus',''],errenteriako_urbanoa:['ss','Errenteria Urbanoa','U'],
 irunbus:['ss','Irunbus','IR'],hernaniko_hiribusa:['ss','Hernaniko Hiribusa','HE'],
 muittu_manttangorri_lasarte:['ss','Lasarte-Oria · Hiribusa','LA'],xorrola_oiartzun:['ss','Oiartzun · Xorrola','XO']
};
export const townOps=c=>Object.keys(municipal).filter(o=>municipal[o][0]===c);
export const hasRT=new Set(['bizkaibus','kbus','erandio_busa','lejoan_busa','etxebarribus','ekialdebus','hernaniko_hiribusa']);
export const areaBoxes={bi:[-3.076,43.205,-2.842,43.432],ss:[-2.056,43.234,-1.760,43.394]};
export const cityNames={bi:[
 ['Bilbao',43.2634,-2.9364],['Barakaldo',43.2971,-2.9884],['Getxo',43.3501,-3.0083,'Algorta'],['Las Arenas',43.3268,-3.0127,'Areeta Getxo'],
 ['Portugalete',43.3193,-3.0205],['Santurtzi',43.3281,-3.0333],['Sestao',43.3095,-3.0074],['Leioa',43.3269,-2.9884],['Erandio',43.3029,-2.9735],
 ['Berango',43.3649,-2.9964],['Sopela',43.3785,-2.9836],['Urduliz',43.3791,-2.9601],['Plentzia',43.4025,-2.9473],
 ['Basauri',43.2363,-2.8872],['Etxebarri',43.248,-2.8904],['Sondika',43.2992,-2.9256],['Derio',43.2925,-2.8858],['Zamudio',43.2857,-2.8656],
 ['Aeropuerto de Bilbao',43.30537,-2.90543,'Loiu BIO']
],ss:[
 ['Donostia',43.3215,-1.9851],['Lasarte-Oria',43.2678,-2.0179],['Hernani',43.2661,-1.9761],['Astigarraga',43.2809,-1.9497],
 ['Pasaia',43.3231,-1.9284,'Pasajes Antxo'],['Errenteria',43.3126,-1.899,'Rentería'],['Lezo',43.321,-1.8988],['Oiartzun',43.2993,-1.8595],
 ['Irun',43.3383,-1.7885,'Irún'],['Hondarribia',43.3626,-1.7916,'Fuenterrabía'],['Hendaia · Estación',43.3533,-1.7824,'Hendaye']
]};
export const railCodes=new Set(['T0','T1','T2','E2','E5','E1','E3','E3a','E4','L3','TR']);
export function metroCode(pts,stops){
 // The operator publishes just one route_id (MB). Use the branch served.
 const names=pts.map(([id])=>stops[id][2]);
 if(names.some(n=>/Barakaldo|Santurtzi|Ansio|Kabiezes|Gurutzeta|Bagatza|Sestao|Portugalete|Peñota|Urbinaga/i.test(n)))return 'L2';
 if(names.some(n=>/Lutxana|Erandio|Leioa|Bidezabal|Plentzia|Algorta|Astrabudua|Areeta|Gobela|Neguri|Aiboa/i.test(n)))return 'L1';
 return 'L1/L2'
}
export function lineName(op,k){
 const prefix=municipal[op]?.[2];
 if(!prefix)return k;
 if(op==='funicular_artxanda'||op==='xorrola_oiartzun')return prefix;
 if(op==='erandio_busa')return k.startsWith('Ene')?'ER1':'ER2';
 if(op==='hernaniko_hiribusa')return k==='HERNANI'?'HE1':'HE2';
 if(op==='kbus')return 'KB '+k;
 return prefix+k.replace(/^(L|U)/,'')
}
export const townPoint=(c,[name,lat,lon,alias])=>({name,c,x:Math.round((lon+2.675)*81740),z:Math.round((42.85-lat)*111100),sub:c==='bi'?'Área de Bilbao':'Área de Donostia',alias});
export const townPoints=c=>(cityNames[c]||[]).map(r=>townPoint(c,r));
const towns={bi:townPoints('bi'),ss:townPoints('ss')};
export function locality(c,x,z){
 let closest,near=Infinity;
 for(const p of towns[c]||[]){
  const d=(p.x-x)**2+(p.z-z)**2;
  if(d<near){closest=p;near=d}
 }
 return closest?.name
}

