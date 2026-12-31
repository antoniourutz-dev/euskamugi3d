import {unzipSync} from './lib/fflate.js';

export const primary = ['TG1','TG2','A','B'];
export const project = (lon,lat) => [Math.round((lon+2.675)*817400)/10, Math.round((42.85-lat)*1111000)/10];
const decoder = new TextDecoder();
const readTime = str=>str.split(':').reduce((n,x)=>n*60+Number(x),0);
export const clamp = (x,l,h)=>Math.max(l,Math.min(x,h));
const distance = (a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const week=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
export const dateStep=(d,step)=>new Date(Date.UTC(+d.slice(0,4),+d.slice(4,6)-1,+d.slice(6)+step)).toISOString().slice(0,10).replaceAll('-','');
function csv(s) {
  if(!s.includes('"')) return s.split(',');
  let field='',quoted=false,arr=[];
  for(let i=0;i<s.length;++i) {
    if(s[i]==='"'){
      if(quoted && s[i+1]==='"'){field+='"'; i++} else quoted=!quoted;
    }else if(!quoted && s[i]===','){arr.push(field);field=''}
    else field+=s[i];
  }
  arr.push(field);return arr
}
export function files(bytes,largeRegional=false) {
  let total=0;
  let files=largeRegional?{}:unzipSync(bytes,{filter:f=>{
    if(!/^(routes|stops|trips|shapes|stop_times|calendar|calendar_dates|feed_info)\.txt$/.test(f.name))return false;
    total+=f.originalSize;
    if(total>72000000)throw new Error('GTFS grande');
    return true;
  }});
  return (key,fn)=>{
    const data=largeRegional?unzipSync(bytes,{filter:f=>f.name===key+'.txt'&&f.originalSize<=65000000})[key+'.txt']:files[key+'.txt'];if(!data)return;
    const s=decoder.decode(data);delete files[key+'.txt'];
    let start=0,keys;
    while(start<s.length){
      let end=s.indexOf('\n',start);if(end<0)end=s.length;
      const row=s.slice(start,end).trimEnd();start=end+1;
      if(!row)continue;
      if(!keys){keys=csv(row);continue}
      const vals=csv(row),item={};
      for(let i=0;i<keys.length;i++)item[keys[i]]=vals[i]||'';
      fn(item);
    }
  };
}
export function nearest(path,x,z,minimum=0,maximum=Infinity,firstPass=false) {
  let best=Infinity,d=minimum;
  for(let i=1;i<path.length;i++){
    let [a,b,e]=path[i-1],[u,v,f]=path[i];
    if(firstPass&&best<30*30&&e>d+90)break;
    if(f<minimum||e>maximum||e===f)continue;
    let dx=u-a,dz=v-b;
    const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1),Math.max(0,(minimum-e)/(f-e)),Math.min(1,(maximum-e)/(f-e)));
    const dist=(x-a-dx*t)**2+(z-b-dz*t)**2;
    if(dist<best){best=dist;d=e+t*(f-e)}
  }
  return {d,off:Math.sqrt(best)}
}
export function along(path,d){
  let l=1,r=path.length-1;
  while(l<r){let m=(l+r)>>1;if(path[m][2]<d)l=m+1;else r=m}
  const [x,z,a]=path[l-1],[X,Z,b]=path[l],t=clamp((d-a)/(b-a||1),0,1);
  return {x:x+(X-x)*t,z:z+(Z-z)*t,yaw:Math.atan2(X-x,Z-z)}
}
export function compile(zips) {
  const net={stops:{},lines:{},paths:[],patterns:[],times:[],trips:[],services:[],ranges:[],stopMap:{}};
  const uniq=new Map();
  for(let op=0;op<2;op++){
    const read=files(zips[op]),routes=new Map(),trips=new Map(),raw=new Map(),patterns=new Map(),shapes=new Map(),services=new Map();
    function service(id){
      if(!services.has(id))services.set(id,net.services.push({days:[],exceptions:{}})-1);
      return services.get(id)
    }
    read('feed_info',r=>net.ranges.push([r.feed_start_date,r.feed_end_date]));
    read('calendar',r=>Object.assign(net.services[service(r.service_id)],{days:week.map(k=>+r[k]),start:r.start_date,end:r.end_date}));
    read('calendar_dates',r=>net.services[service(r.service_id)].exceptions[r.date]=r.exception_type==='1');
    read('routes',r=>{
      if(!op&&!primary.includes(r.route_short_name))return;
      routes.set(r.route_id,{name:r.route_long_name,k:r.route_short_name,route:r.route_id,op});
    });
    read('trips',r=>{
      let route=routes.get(r.route_id);if(!route)return;
      net.lines[route.k]??={...route,paths:[]};
      trips.set(r.trip_id,{r,k:route.k,stops:[]});
      if(!shapes.has(r.shape_id))shapes.set(r.shape_id,[]);
    });
    read('shapes',r=>shapes.get(r.shape_id)?.push([...project(+r.shape_pt_lon,+r.shape_pt_lat),+r.shape_pt_sequence,+r.shape_dist_traveled]));
    for(let [id,pts] of shapes){
      pts.sort((a,b)=>a[2]-b[2]);let path=[],len=0;
      for(let p of pts){
        const prev=path.at(-1),delta=prev?distance(p,prev):0;
        if(prev && delta<.01)continue;
        len+=delta;
        path.push([p[0],p[1],op?Math.round(len*10)/10:p[3]]);
      }
      if(path.length<2||!path.at(-1)[2])throw Error('Sin trazado '+id);
      shapes.set(id,net.paths.push(path)-1)
    }
    read('stops',r=>raw.set(r.stop_id,r));
    read('stop_times',r=>{
      let t=trips.get(r.trip_id);
      if(!t)return;
      const s=raw.get(r.stop_id),id=s.parent_station||s.stop_id;
      const station=raw.get(id)||s;
      const [x,z]=project(+station.stop_lon,+station.stop_lat);
      const stop=net.stops[id]??={id,x,z,name:station.stop_name,lines:[],code:station.stop_code||'',access:station.wheelchair_boarding==='1',desc:station.stop_desc||''};
      net.stopMap[s.stop_id]=id;
      if(!stop.lines.includes(t.k))stop.lines.push(t.k);
      t.stops.push([id,+r.stop_sequence,readTime(r.arrival_time),readTime(r.departure_time),+r.shape_dist_traveled,+r.pickup_type===1,+r.drop_off_type===1]);
    });
    for(const [id,{r,k,stops}] of trips) {
      if(stops.length<2)continue;
      stops.sort((a,b)=>a[1]-b[1]);
      const pi=shapes.get(r.shape_id),path=net.paths[pi],line=net.lines[k];
      if(!line.paths.includes(pi))line.paths.push(pi);
      const pk=pi+'_'+stops.map(s=>s[0]+'#'+s[1]+'#'+s[5]+'#'+s[6]).join(',');
      if(!patterns.has(pk)){
        let prev=0;
        const points=stops.map(([sid,seq,at,dt,gd,skip,noDrop],i)=>{
          const s=net.stops[sid];
          let d=op?nearest(path,s.x,s.z,i?prev+2:0,Infinity,true).d:gd;
          if(i===0&&distance(path[0],[s.x,s.z])<70)d=0;
          if(i===stops.length-1&&distance(path.at(-1),[s.x,s.z])<80)d=path.at(-1)[2];
          prev=clamp(d,prev,path.at(-1)[2]);
          return [sid,Math.round(prev*10)/10,seq,+skip,+noDrop]
        });
        patterns.set(pk,net.patterns.push({k,pi,points})-1);
      }
      const start=stops[0][2],offsets=stops.flatMap(s=>[s[2]-start,s[3]-start]);
      const tk=offsets.join(',');
      if(!uniq.has(tk))uniq.set(tk,net.times.push(offsets)-1);
      const last=net.stops[stops.at(-1)[0]].name;
      const dest=op?(primary.includes(k)?(r.trip_headsign.includes('BOULEVARD')?'Boulevard':'Mendizorrotza'):last):r.trip_headsign||last;
      net.trips.push([id,service(r.service_id),patterns.get(pk),start,uniq.get(tk),dest]);
    }
  }
  if(!primary.every(k=>net.lines[k]?.paths.length)||net.ranges.length!==2)throw Error('GTFS incompleto');
  return net
}
export function covered(net,day){return net.ranges.every(([a,b])=>day>=a&&day<=b)}
export function schedule(net,day) {
  const out=[];
  for(const shift of [0,-1]){
    let date=dateStep(day,shift),wd=new Date(Date.UTC(+date.slice(0,4),+date.slice(4,6)-1,+date.slice(6))).getUTCDay();
    const active=net.services.map(s=>s.exceptions[date]??(date>=s.start&&date<=s.end&&s.days[wd]));
    for(const [id,service,p,start,t,dest] of net.trips){
      if(!active[service])continue;
      const off=net.times[t],base=shift*86400+start;
      if(shift&&base+off.at(-1)<0)continue;
      const {k,pi,points}=net.patterns[p];
      const times=off.map(dt=>dt+base);
      out.push({id,date,shift,k,dest,pi,points,times,base,path:net.paths[pi],op:net.lines[k].op,uid:date+'|'+id});
    }
  }
  return out.sort((a,b)=>a.base-b.base)
}

