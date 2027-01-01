import {model,residents} from './bizi-models.js';
import {coachStyle} from './bizi-fleet.js';
import {streetLife} from './bizi-life.js';
import * as T from './lib/three.module.min.js';
import {along} from './network.js';
import {tangent} from './realtime.js';
import {lineLabel} from './icons.js';
import {curbOf,rightOfWay,shelterSpots} from './right-of-way.js';
const dark='#163849',silver='#8cb5bb',porcelain='#fffce9';
const axis=new T.Vector3(0,1,0),tilt=new T.Vector3(1,0,0);
const limitTo=(x,m)=>Math.max(-m,Math.min(m,x));
const pos=new T.Vector3(),scale=new T.Vector3(),rot=new T.Quaternion(),pitch=new T.Quaternion(),mat=new T.Matrix4(),rgb=new T.Color();
export function sections(v){
 const tram=!v.t.op,bei=v.t.k==='A'||v.t.k==='B'||v.t.k.startsWith('BEI ');
 const lengths=v.t.mode==='rail'?[14.4,14.4,14.4,14.4]:tram?[6.9,5.75,6.45,5.75,6.9]:bei?[9.6,8.2]:[11.95];
 const path=v.t.path,p=along(path,v.d);
 function sample(d){
   if(v.track)return v.track(d);
   const q=along(path,d);
   if(d<0){q.x+=Math.sin(q.yaw)*d;q.z+=Math.cos(q.yaw)*d}
   return {x:q.x+v.x-p.x,z:q.z+v.z-p.z}
 }
 let d=v.d;
 return lengths.map((length,i)=>{
  const a=sample(d),b=sample(d-length);
  const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
  d-=length+.23;
  return {x,z,yaw:Math.atan2(a.x-b.x,a.z-b.z),length,i,first:!i,last:i===lengths.length-1,tram,bei}
 })
}
export function platforms(net){
 const placements=new Map();
 for(const pattern of net.patterns)for(const [id,d] of pattern.points){
   if(placements.has(id))continue;
   const s=net.stops[id],path=net.paths[pattern.pi],q=along(path,d);
   const yaw=tangent(path,d,7),r=(s.x-q.x)*Math.cos(yaw)-(s.z-q.z)*Math.sin(yaw);
   const side=r<-.6?-1:1;
   const delta=side*Math.max(0,3.8-Math.abs(r));
   placements.set(id,{...s,yaw,side,x:s.x+delta*Math.cos(yaw),z:s.z-delta*Math.sin(yaw)})
 }
 return [...placements.values()]
}
export function streetScene(scene,net,inView=()=>true,city){
 let stations=platforms(net),base,si,co,factor=1,night=0;
 const way=city?.r&&rightOfWay(city);
 // Fitted once per stop, when the camera first comes near.
 function spotsOf(s,k){
  if(s.spots)return s.spots;
  const curb=curbOf(net,k);
  if(way){s.spots=shelterSpots(city,s,curb);city.onShelter?.(s.spots)}
  else s.spots=[{...s,curb,wide:2.86,covers:(x,z,r=0)=>Math.hypot(x-s.x,z-s.z)<5+r}];
  return s.spots
 }
 const life=streetLife(city);
 const batches=[];
 function batch(geom,count,material=new T.MeshLambertMaterial()){
   const mesh=new T.InstancedMesh(geom,material,count);
   mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;
   mesh.setColorAt(0,rgb.set('#ffffff'));mesh.instanceColor.setUsage(T.DynamicDrawUsage);
   scene.add(mesh);batches.push(mesh);return mesh
 }
 const cube=new T.BoxGeometry(1,1,1);
 const boxes=batch(cube,12400);
 boxes.castShadow=boxes.receiveShadow=true;
 const lights=batch(cube,1550,new T.MeshBasicMaterial());
 const panes=batch(cube,260,new T.MeshBasicMaterial({transparent:true,opacity:.36,depthWrite:false}));
 const shade=batch(cube,720,new T.MeshBasicMaterial({transparent:true,opacity:.25,depthWrite:false}));
 const signs=[];
 function set(p,zoom=1){
  base=p;si=Math.sin(p.yaw);co=Math.cos(p.yaw);factor=zoom
 }
 function part(mesh,w,h,len,y,f,color,side=0,rake=0){
  if(mesh.count>=mesh.instanceMatrix.count)return;
  rot.setFromAxisAngle(axis,base.yaw);
  if(rake)rot.multiply(pitch.setFromAxisAngle(tilt,rake));
  mat.compose(pos.set(base.x+(si*f+co*side)*factor,.19+y*factor,base.z+(co*f-si*side)*factor),rot,scale.set(w*factor,h*factor,len*factor));
  mesh.setMatrixAt(mesh.count,mat);mesh.setColorAt(mesh.count++,rgb.set(color))
 }
 const box=(...a)=>part(boxes,...a),beam=(...a)=>part(lights,...a);
 let numSigns=0;
 function display(text,w,h,y,f,side=0,reverse=false){
  if(numSigns>=18)return;
  if(typeof document==='undefined')return;
  let board=signs[numSigns++];
  if(!board){
   const canvas=document.createElement('canvas');canvas.width=384;canvas.height=72;
   const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
   board=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:t}));signs.push(board);scene.add(board)
  }
  if(board.userData.text!==text){
   const ctx=board.material.map.image.getContext('2d');ctx.fillStyle='#061220';ctx.fillRect(0,0,384,72);
   ctx.font='bold 46px sans-serif';ctx.fillStyle='#ffdc85';ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillText(text,192,37,358);board.userData.text=text;board.material.map.needsUpdate=true
  }
  board.visible=true;board.rotation.y=base.yaw+(reverse?Math.PI:0);
  board.scale.set(w*factor,h*factor,1);board.position.set(base.x+(si*f+co*side)*factor,.19+y*factor,base.z+(co*f-si*side)*factor)
 }
 // Each section has its own tangent. Do not bend the whole consist around a single pivot.
 function vehicle(v,p,c,detail){
  const {length:L,first,last,i}=p,q=L/2;
  const {coat,trim,glass,nose,rail,tram,metro,express,bei}=coachStyle(v.t);
  set(p);
  const W=rail?3.04:2.79,edge=W/2,roof=rail?3.55:3.37,front=first||rail&&last,sign=first?1:-1;
  part(shade,W+.86,.028,L+.18,.026,-.16,'#102d44',.25);
  part(shade,W+.18,.029,L-.17,.04,0,'#0e293a');
  box(W-.24,.42,L-.23,.49,0,dark);
  box(W,.95,L-.02,1.08,0,coat);
  box(W+.035,.2,L,.66,0,trim);
  box(W+.04,1.56,L,2.14,0,'#142d41');
  box(W+.08,.28,L+.018,3,0,coat);
  box(W-.08,roof-3.13,L-.1,(roof+3.13)/2,0,trim);
  box(W-.36,.12,L-.29,roof+.05,0,porcelain);
  if(!last){
   box(W-.46,2.31,.53,1.82,-q-.11,'#172d44');
   if(detail)for(let f of [-.04,-.23])box(W-.13,2.44,.115,1.87,-q+f,'#567381')
  }
  if(!detail)return;
  // Split lights, paired doors and separate coloured window reveals on both sides.
  const bays=Math.max(4,Math.round((L-.54)/1.44)),pitch=(L-.56)/bays;
  const inset=metro?'#ccdede':tram?'#ebffd7':porcelain;
  for(const s of [-1,1]){
   box(.09,.148,L-.04,1.33,0,trim,s*edge);
   for(let j=0;j<bays;j++){
    const f=q-.28-(j+.5)*pitch;
    const door=rail?(tram?j===(i%2?1:bays-2):j===1||j===bays-2):s===-1&&(j===0||j===bays-3);
    const lit=night>.28&&((j+3*i)%4!==2);
    if(door){
     box(.116,2.48,pitch-.015,1.7,f,dark,(edge+.023)*s);
     for(const a of [-1,1]){
      const x=f+a*pitch*.237;
      box(.068,2.27,pitch*.45,1.70,x,rail?trim:coat,(edge+.091)*s);
      box(.044,1.54,pitch*.35,1.932,x,glass,(edge+.129)*s);
      box(.035,.22,pitch*.35,2.49,x,'#71bdc6',(edge+.153)*s)
     }
     beam(.105,.105,pitch-.05,.493,f,'#ffc450',(edge+.085)*s)
    }else{
     (lit?beam:box)(.062,1.19,pitch-.155,2.14,f,lit?'#ffcd79':glass,(edge+.019)*s);
     box(.076,.199,pitch-.18,2.548,f,lit?'#fff5b1':'#69bbcc',(edge+.048)*s);
     box(.04,.44,.111,2.155,f+pitch*.26,'#49859c',(edge+.071)*s);
     if(!rail||!tram)box(.075,.24,.46,1.656,f,'#163854',(edge+.069)*s)
    }
   }
   for(const f of [-.295*L,.295*L]){
    if(tram&&i%2)continue;
    const r=rail?.42:.525;
    for(const [w,h] of [[1.95,1.42],[1.44,1.95]])box(.38,h*r,w*r,r,f,'#182a3c',s*(edge-.155));
    box(.106,r*1.14,r*1.14,r,f,'#97b6c1',s*(edge+.066));
    box(.128,r*.585,r*.585,r,f,'#36516b',s*(edge+.101))
   }
  }
  if(front){
   const f=d=>sign*(q+d),push=express?.51:metro?.28:.15;
   box(W-.145,2.35,.258,1.86,f(.016),nose);
   box(W-.52,1.61,.192,2.186,f(.148),'#102e40');
   box(W-.78,1.009,.12,2.05,f(.233),glass);
   box(W-.84,.18,.13,2.447,f(.254),'#70c7d0');
   box(.183,.596,.08,2.04,f(.308),'#4c94ab',-.52);
   box(W-.19,.49,.3+push,1.096,f(.165),nose);
   box(W-.52,.46,.32+push,.766,f(.193),trim);
   box(1.17,.23,.12,.87,f(.382+push*.5),dark);
   box(.72,.106,.14,.87,f(.426+push*.5),'#d0e7e6');
   box(W-.54,.428,.21,2.833,f(.2),'#152a3a');
   display((v.t.label||lineLabel(v.t.k))+'  '+(v.t.dest||''),W-.69,.37,2.836,f(.314),0,!first);
   for(const s of [-1,1]){
    box(.59,.43,.115,1.109,f(.347+push*.5),dark,s*(edge-.51));
    beam(.38,.255,.128,1.123,f(.389+push*.5),first?'#fffcca':'#ff5070',s*(edge-.5));
    beam(.19,.12,.118,.872,f(.395+push*.5),'#ffb32b',s*(edge-.366));
    if(!rail){
     box(.57,.112,.14,2.947,q-.34,dark,s*(edge+.14));
     box(.19,.554,.298,2.701,q-.332,dark,s*(edge+.362));
     box(.197,.34,.225,2.71,q-.389,'#83b9cc',s*(edge+.375))
    }
   }
  }else if(last){
   box(W-.36,1.24,.104,2.21,-q,glass);
   for(const s of [-1,1])beam(.34,.526,.128,1.047,-q-.055,'#fa3e3a',s*(edge-.34))
  }
  // Equipment boxes, slatted vents and stepped collectors.
  const ac=rail?L*.312:bei?L*.7:L*.46;
  box(1.99,.23,ac,roof+.212,-L*.04,bei?'#55c3b4':'#9ebbc2');
  box(1.83,.08,ac-.17,roof+.366,-L*.04,inset);
  for(let n=-2;n<=2;n++)box(1.16,.065,.132,roof+.439,-L*.04+ac*.143*n,'#668597');
  if(rail&&!metro&&(tram?i===2:i===1||i===3)){
   const f=tram?0:L*.26;
   box(1.3,.22,1.37,roof+.52,f,dark);
   for(const side of [-.35,.35])for(let n=0;n<6;n++){
    box(.13,.185,.318,roof+.72+n*.123,f-.55+n*.19,dark,side);
    box(.13,.186,.32,roof+1.462+n*.121,f+.403-n*.19,'#537489',side)
   }
   box(2.14,.167,.34,roof+2.189,f-.58,dark)
  }
 }
 const poses=new Map();
 function pedestrian(p,index,stride,scale=1.28,lift=0){
  const key=index+':'+stride;
  if(!poses.has(key))poses.set(key,model('person',residents[index],false,stride));
  set(p,scale);
  part(shade,1.04,.021,.76,.019+lift/scale,-.05,'#08293a',.132);
  part(shade,.61,.016,.54,.026+lift/scale,0,'#08293a');
  for(const [x,z,y,w,d,h,c] of poses.get(key))box(w,h,d,y+h/2+lift/scale,z,'#'+c,x)
 }
 function shelter(s,k,color,detail){
   const tram=net.lines[k]?.op===0||k.startsWith('TG'),bei=k==='A'||k==='B'||k.startsWith('BEI '),l=Math.min(tram?12:bei?8:4.7,s.curb-1.4);
   set(s);
   const curb=s.curb,away=s.side;
   part(shade,s.wide+.34,.023,curb+.45,.025,0,'#06101a');
   box(s.wide,.19,curb,.114,0,'#c7ded5');
   beam(.16,.024,curb-.2,.222,0,'#ffdb80',-1.24*away);
   box(2.65,.21,l+.32,3.05,0,dark);
   box(2.73,.27,l+.46,3.26,0,color);
   box(2.42,.135,l+.15,3.47,0,tram?'#eafbda':'#f8faf2');
   for(const dir of [-1,1])box(.13,2.94,.13,1.63,(l*.5-.19)*dir,dark,.78*away);
   box(.12,3.56,.12,1.8,l*.5+.52,dark,-.79*away);
   beam(.98,.72,.15,3.28,l*.5+.52,color,-.79*away);
   if(!detail)return;
   for(const f of [-1,1])part(panes,1.85,2.35,.065,1.57,(l*.5-.14)*f,'#9bdef0',.04*away);
   part(panes,.06,2.35,l-.21,1.6,0,'#7ec7e8',.8*away);
   for(const f of [-.29,.29])box(.39,.55,.13,.49,l*f,dark,.35*away);
   box(.53,.13,l*.68,.78,0,'#bd8865',.33*away);
   box(.13,.5,l*.68,1.08,0,'#d7aa83',.61*away);
   beam(.11,.12,l-.2,2.92,0,night>.35?'#fff3c4':porcelain,-.87*away);
   box(.11,5.48,.11,2.84,-curb*.38,silver,.83*away);
   box(1.15,.12,.19,5.55,-curb*.38,dark,.31*away);
   beam(.84,.065,.17,5.47,-curb*.38,night>.35?'#ffd19c':porcelain,.24*away);
   box(.16,2.29,.89,1.36,-l*.28,dark,.88*away);
   beam(.17,1.43,.76,1.48,-l*.28,porcelain,.88*away);
   for(let j=0;j<5;j++)box(.19,.035,.43,1.85-j*.15,-l*.28,color,.88*away);
   // Raised shelter roof with a contrasting edge, a route band and tactile paving.
   box(2.27,.125,l*.77,3.586,0,'#427186');
   for(let j=0;j<5;j++)box(2.04,.032,l*.124,3.67,l*(j-2)*.15,'#245069');
   for(const f of [-1,1]){
    box(.088,.098,l-.23,2.38,0,color,f*.92);
    box(1.82,.095,.07,1.77,(l*.5-.135)*f,color);
    box(1.82,.069,.07,1.56,(l*.5-.135)*f,porcelain);
   }
   for(let j=0;j<Math.min(32,Math.floor(curb*1.35));j++){
    const f=j*.71-curb*.48;
    box(.19,.035,.56,.248,f,'#fdc341',-1.23*away)
   }
   for(const f of [-1,1]){
    box(.49,.08,l*.23,.872,l*.168*f,'#d59b57',.33*away);
    box(.09,.255,.5,.96,l*.33*f,dark,.31*away)
   }
   display(net.lines[k]?.operator?k:lineLabel(k),.92,.5,3.28,l*.5+.605,-.79*away);
   display(net.lines[k]?.operator?k:lineLabel(k),.92,.5,3.28,l*.5+.435,-.79*away,true)
 }
 function render(state,fleet,colors,enabled,itinerary,light,clock){
  for(const b of batches)b.count=0;
  numSigns=0;night=1-light;
  const dist=p=>Math.hypot(p.x-state.x,p.z-state.z);
  const close=state.dist<680;
  if(state.dist<2000&&!itinerary){
    for(const v of fleet)if(dist(v)<state.dist*2.7+48&&inView(v,65)){
     const detail=close&&dist(v)<700;
     for(const p of sections(v))vehicle(v,p,colors[v.t.k],detail)
    }
  }
  if(state.dist<1500){
   const underground=fleet.find(v=>v.t.section&&dist(v)<110);
   const rideStops=itinerary?.legs.filter(l=>l.kind==='ride').flatMap(l=>[l.board,l.alight]);
   for(const s of stations){
    if(dist(s)>state.dist*2.2+40||!inView(s,16)||rideStops&&!rideStops.includes(s.id))continue;
    const k=s.lines.find(k=>enabled.has(k))||s.lines[0];
    if((rideStops||enabled.has(k))&&!(underground&&dist(s)<70))for(const p of spotsOf(s,k))shelter(p,k,colors[k],close&&dist(s)<340)
   }
  }
  if(state.dist<485){
   const phase=clock??(typeof performance==='undefined'?0:performance.now()*.001);
   const nearbyStops=stations.filter(s=>dist(s)<Math.min(190,state.dist*1.7)&&inView(s,5)&&s.lines.some(k=>enabled.has(k))).sort((a,b)=>dist(a)-dist(b));
   const spots=nearbyStops.flatMap(s=>spotsOf(s,s.lines.find(k=>enabled.has(k))));
   for(const s of spots.slice(0,10)){
    if(fleet[0]?.t.section&&dist(s)<70)continue;
    const a=Math.sin(s.yaw),b=Math.cos(s.yaw);
    const seed=Math.abs(Math.floor(s.x+s.z));
    for(let i=0;i<2+seed%2;i++){
     const shift=phase*.87+seed+i,look=Math.sin(shift)*.12;
     const off=limitTo([-1.42,.25,3.61][i]+(i===2?.32*Math.sin(shift):0),s.curb/2-.6),side=s.side*[-.62,-.6,.16][i];
     pedestrian({x:s.x+a*off+b*side,z:s.z+b*off-a*side,yaw:s.yaw-s.side*1.43+.4*i+look},(seed+i*3)%residents.length,0,1.18+.08*((seed+i)%4),.21)
    }
   }
   const cars=fleet.filter(v=>!v.t.section&&dist(v)<150).flatMap(sections);
   life(state,{pedestrian,box,beam,part,shade,set,inView,phase,night,fleet,stations:spots,cars})
  }
  for(let i=numSigns;i<signs.length;i++)signs[i].visible=false;
  for(const b of batches){
   b.visible=!!b.count;
   if(!b.count)continue;
   b.instanceMatrix.clearUpdateRanges();b.instanceMatrix.addUpdateRange(0,b.count*16);
   b.instanceColor.clearUpdateRanges();b.instanceColor.addUpdateRange(0,b.count*3);
   b.instanceMatrix.needsUpdate=b.instanceColor.needsUpdate=true
  }
 }
 return {render,settle:(fleet,state)=>way?way.settle(fleet,state):fleet,network(n){net=n;stations=platforms(n)}}
}
