import {project} from './bizi-render.js';
export function diorama(canvas,hello,select){
 const ctx=canvas.getContext('2d',{alpha:false}),cache=new Map(),pending=new Set();
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const quality=innerWidth<740?40:Math.min(68,Math.max(46,Math.round(innerWidth/24)));
 let city='vg',key='all',paused=reduce.matches,worker,offset=0,stamp=0,frame=0,hits=[],scale,center,base,ready=false;
 const tick=()=>{if(!frame)frame=requestAnimationFrame(draw)};
 const keyFor=(id,c)=>id.startsWith('actor')?'all/'+id:c+'/'+id;
 function receive({data:{id,city:c,image}}){
  const pic=document.createElement('canvas');
  pic.width=image.width;pic.height=image.height;
  pic.getContext('2d').putImageData(new ImageData(image.data,pic.width,pic.height),0,0);
  cache.set(keyFor(id,c),pic);pending.delete(keyFor(id,c));
  if(id.startsWith('icon-')&&c===city)paintIcons();
  if(id==='town'&&c===city){ready=true;document.documentElement.classList.add('painted')}
  tick()
 }
 function paintIcons(){
  for(const field of document.querySelectorAll('[data-picture]')){
   const pic=cache.get(keyFor('icon-'+field.dataset.picture,city));
   if(pic){const g=field.getContext('2d');g.clearRect(0,0,field.width,field.height);g.drawImage(pic,0,0)}
  }
 }
 function request(id){
  const k=keyFor(id,city);
  if(pending.has(k)||cache.has(k))return;
  pending.add(k);
  if(worker)worker.postMessage({id,city,quality});
  else{
   const c=city;
   import('./bizi-studio.js').then(({asset})=>receive({data:{id,city:c,image:asset(id,c,quality)}}))
  }
 }
 try{
  worker=new Worker(new URL('./bizi-worker.js',import.meta.url),{type:'module'});
  worker.onmessage=receive;
  worker.onerror=()=>{worker.terminate();worker=null;pending.clear();prepare(city)}
 }catch{}
 function prepare(c){
  city=c;ready=cache.has(keyFor('town',city));offset=0;
  document.querySelectorAll('[data-picture]').forEach(n=>request('icon-'+n.dataset.picture));
  paintIcons();
  for(const car of [city==='ss'?'topo':'tram',city==='vg'?'bei':'urban','taxi','urban',city==='bi'?'metro':'regional'])request('car-'+car);
  for(let i=0;i<8;i++)request('actor-'+i+'-0');
  request('town');
  for(let i of [1,3,7])for(let f of [-1,1])request('actor-'+i+'-'+f);
  tick()
 }
 function resize(){
  const ratio=Math.min(2,devicePixelRatio||1);
  canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.imageSmoothingQuality='high';
  scale=Math.max(innerWidth/34.75,innerHeight/21.6,Math.min(44,innerHeight/19.8));
  if(innerWidth<680)scale=Math.max(innerWidth/34,innerHeight/21.2,26);
  center=innerWidth/2;base=Math.max(150,innerHeight*(innerWidth<680?.409:.442));
  tick()
 }
 function pos(x,z,y=0){const [u,v]=project(x,z,y);return [center+u*scale,base+v*scale]}
 function actor(i,x,z,k=1,step=0){
  const img=cache.get(keyFor('actor-'+i+'-'+step,city))||cache.get(keyFor('actor-'+i+'-0',city));if(!img)return;
  const [u,v]=pos(x,z,.1),q=scale*k/78;
  ctx.fillStyle='#15383530';ctx.beginPath();ctx.ellipse(u+scale*.12,v,scale*.46*k,scale*.22*k,-.17,0,Math.PI*2);ctx.fill();
  ctx.drawImage(img,u-73*q,v-136*q,img.width*q,img.height*q)
 }
 function car(name,x,z){
  const img=cache.get(keyFor('car-'+name,city));if(!img)return;
  const [u,v]=pos(x,z,.1),q=scale/60;
  const length=name==='taxi'?3.88:name==='urban'||name==='regional'?5.8:name==='bei'?11.94:10.35;
  ctx.beginPath();
  for(const [dx,dz] of [[-1,-1],[1,-1],[1,1],[-1,1]])ctx.lineTo(...pos(x+length*.5*dx+.15,z+dz*.95));
  ctx.closePath();ctx.fillStyle='#17354845';ctx.fill();
  ctx.drawImage(img,u-378*q,v-249*q,img.width*q,img.height*q);
  hits.push({x,z,length,name})
 }
 function draw(now){
  frame=0;if(!ready||document.hidden)return;
  if(!paused&&stamp&&now-stamp<32){tick();return}
  if(!paused&&stamp)offset+=Math.min(.075,(now-stamp)/1000);
  stamp=now;
  const t=offset,town=cache.get(keyFor('town',city)),s=scale/quality;
  ctx.drawImage(town,center-town.width*s/2,base-town.height*s/2,town.width*s,town.height*s);
  const walk=(id,x,z)=>actor(id,x,z,1.08,paused?0:Math.round(Math.sin(t*9)));
  const rail=city==='ss'?'topo':city==='bi'&&key==='metro'?'metro':'tram',bus=city==='vg'&&key!=='urban'?'bei':key==='regional'?'regional':'urban';
  hits=[];
  walk(3,10.8+1.65*Math.sin(t*.69),-2.27);
  // Dwell at the platform before the next vehicle enters.
  const shift=(time,wait,velocity)=>{
   const distance=29,period=wait+2*distance/velocity,p=time%period;
   if(p<wait)return 0;
   const move=(p-wait)/(period-wait);
   return -Math.sign(.5-move)*2*distance*(move<.5?move:1-move)**1.55*1.464
  };
  const focus=innerWidth<680;
  const railX=(focus?-.5:.44)+shift(t,8,4.4);
  const busX=(focus?-.41:-5)+shift(t+1,6.7,5.1);
  const main=[1.54,-3.18];
  actor(0,...main,1.54);
  actor(6,-.26,-3.52,1.24);
  car(rail,railX,0);
  walk(1,-9.6+1.35*Math.sin(t*.75),2.26);
  actor(4,-.8,1.82,1.27);actor(5,.57,1.93,1.21);
  actor(2,3.98,2.12,1.28);
  walk(7,11.38+1.12*Math.sin(t*.56),2);
  car(bus,busX,4.44);
  const x=7.6-(t*3.35%51);
  car('taxi',x< -25?x+51:x,7.11);
  const [ux,vy]=pos(...main,3.04);
  hello.style.left=ux+'px';hello.style.top=Math.max(vy,innerHeight<480?86:100)+'px';
  if(!paused)tick()
 }
 function find(e){
  const u=(e.clientX-center)/scale,v=(e.clientY-base)/scale;
  return hits.slice().reverse().find(p=>{
   const [cx,cy]=project(p.x,p.z);
   return Math.abs(u-cx)<p.length*.465+.22&&Math.abs(v-cy+(u-cx)*.23+(p.name==='taxi'?.95:1.04))<1.09
  })
 }
 canvas.addEventListener('pointermove',e=>canvas.style.cursor=find(e)?'pointer':'default');
 canvas.addEventListener('click',e=>{const target=find(e);if(target)select(target.name)});
 addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{stamp=0;tick()});
 reduce.onchange=()=>{paused=reduce.matches;tick()};
 resize();
 return {prepare,choose(k){key=k;offset=0;tick()},get paused(){return paused},pause(){paused=!paused;stamp=0;tick();return paused}}
}
