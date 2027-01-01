import {localFacades,sightLines,clipPlots,paintHouse,roofOf,wallOf} from './bizi-blocks.js';
import * as T from './lib/three.module.min.js';
import {insertLandmarks,season,paintLandmarks} from './architecture.js';
import {inside} from './bizi-life.js';
import {clamp} from './network.js';
import {software} from './software.js';
import {streetScene} from './street-scene.js';
import {ground,terrain,streetColor,width,size,nearby} from './ground.js';
import {terrainRenderer,baseTerrain} from './terrain-renderer.js';
const PI=Math.PI, H=PI/180;
import {paintLand} from './relief29.js';
import {lighting} from './light29.js';
const rgb=new T.Color(),matrix=new T.Matrix4();
function detailTile(scene,tiles,invalidate,span=1100){
 const mid=span>1100,street=span<350,limit=mid?6500:street?195:1140;
 let plane,texture,canvas,pending=false;
 return state=>{
  if(state.dist>limit||mid&&state.dist<950){if(plane)plane.visible=false;return}
  if(!canvas)canvas=document.createElement('canvas');
  if(plane)plane.visible=true;
  const {x,z}=state;
  if(pending||plane&&Math.abs(x-plane.position.x)<span*.19&&Math.abs(z-plane.position.z)<span*.19)return;
  pending=true;
  tiles.paint(canvas,street?2048:mid?2048:1792,x,z,span,()=>{
   if(!plane){
    texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    plane=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshBasicMaterial({map:texture,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    plane.rotation.x=-PI/2;plane.renderOrder=street?2:1;scene.add(plane)
   }
   pending=false;plane.position.set(x,street?.181:.16,z);texture.needsUpdate=true;
   plane.visible=state.dist<=limit&&(!mid||state.dist>=950);
   if(tiles.async)invalidate?.()
  },()=>{pending=false})
 }
}
// Batch by position so Three can cull whole neighbourhoods when zooming in.
function districts(items,start){
 const areas=new Map();
 for(const item of items){
  const key=Math.floor(item[start]/1450)+','+Math.floor(item[start+1]/1450);
  if(!areas.has(key))areas.set(key,[]);
  areas.get(key).push(item)
 }
 return areas.values()
}
function blocks(city,scene,lightVector,focus={value:new T.Vector3()},shared){
 const pos=[],col=[],uv=[],plots=[],index=[],vs=[];
 let plot;
 function vert(x,y,z,c,u,v,light=1){
  pos.push(x,y,z);plots.push(plot);rgb.set(c);col.push(rgb.r*light,rgb.g*light,rgb.b*light);uv.push(u,v);
 }
 for(let b of city.b){
  plot=focus.ids.get(b);
  const h=b[0],N=(b.length-1)/2;
  vs.length=0;
  let m=pos.length/3,roof=roofOf(b);
  for(let j=0;j<N;j++){
    const x=b[2*j+1],z=b[2*j+2];vs.push(new T.Vector2(x,z));vert(x,h,z,roof,0,-1);
  }
  const facets=T.ShapeUtils.triangulateShape(vs,[]);
  for(let f of facets)index.push(m+f[0],m+f[1],m+f[2]);
  const sign=T.ShapeUtils.isClockWise(vs)?-1:1;
  for(let j=0;j<N;j++){
    const x=b[2*j+1],z=b[2*j+2],x2=b[2*((j+1)%N)+1],z2=b[2*((j+1)%N)+2];
    let len=Math.hypot(x2-x,z2-z);
    if(!len)continue;
    const light=clamp(.886+sign*((x2-x)*.48-(z2-z)*.38)/len*.37,.59,1.08);
    const c=wallOf(b),u=len<2?0:Math.max(1,Math.round(len/3.85)),v=Math.max(1,Math.round(h/3.65));
    m=pos.length/3;
    vert(x,0,z,c,0,0,.62*light);vert(x2,0,z2,c,u,0,.62*light);
    vert(x2,h,z2,c,u,v,light);vert(x,h,z,c,0,v,light);
    index.push(m,m+1,m+2,m,m+2,m+3)
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('plot',new T.Float32BufferAttribute(plots,1));
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
 const mat=shared||new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true});
 mat.forceSinglePass=true;

 if(!shared)mat.onBeforeCompile=shader=>{
  shader.uniforms.sunState=lightVector;
  shader.vertexShader='varying vec2 blockPos;varying vec2 wall; varying float depthM;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nblockPos=position.xz;wall=uv;depthM=-mvPosition.z;');
  clipPlots(shader,focus);
  shader.fragmentShader='uniform vec4 sunState;varying vec2 blockPos;varying vec2 wall; varying float depthM;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  vec3 wallNormal=normalize(cross(dFdx(vec3(blockPos.x,wall.y,blockPos.y)),dFdy(vec3(blockPos.x,wall.y,blockPos.y))));
  float direct=max(0.0,dot(wallNormal,normalize(sunState.xyz)));
  float day=sunState.w;
  vec3 daylight=mix(vec3(.06,.13,.24),vec3(.9,.93,.97),day);
  diffuseColor.rgb*=daylight*(1.+direct*day*.23);
  diffuseColor.rgb+=day*vec3(.032,.036,.034);
  if(wall.y<0.){
    vec2 grid=fract(blockPos/vec2(1.38,1.11));
    float seams=step(grid.y,.07)+.6*step(grid.x,.07);
    diffuseColor.rgb*=1.-.118*seams*(1.-smoothstep(100.,410.,depthM));
  }else if(depthM<1950.0){
    vec2 p=fract(wall);
    float lit=fract(sin(dot(floor(wall),vec2(8.9,37.25)))*1823.23);
    vec3 ivory=vec3(.99,.944,.736)*daylight;
    float blend=1.-smoothstep(670.,1950.,depthM);
    if(p.y<.058||p.x<.025)diffuseColor.rgb=mix(diffuseColor.rgb,ivory,.74*blend);
    if(p.x>.228&&p.x<.772&&p.y>.16&&p.y<.78){
      bool inset=p.x>.279&&p.x<.721&&p.y>.213&&p.y<.733;
      bool pane=inset&&abs(p.x-.5)>.018;
      vec3 glass=lit>.73+day*.28?vec3(1.,.61,.18):mix(vec3(.012,.036,.091),p.y>.53?vec3(.095,.331,.39):vec3(.026,.10,.176),day);
      diffuseColor.rgb=mix(diffuseColor.rgb,pane?glass:ivory,blend);
    }
  }`);
 };
 const buildings=new T.Mesh(geo,mat);buildings.renderOrder=2;scene.add(buildings);
 return mat
}
function vegetation(city,scene,month){
 const leaves=season(month);
 const trees=[];
 let seed=5;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 // No trees inside the landmark buildings or the yards they enclose.
 const closed=(city.cleared||[]).map(a=>({a,x:a[1],z:a[2]}));
 const blocked=(x,z)=>closed.some(c=>Math.abs(c.x-x)<260&&Math.abs(c.z-z)<260&&inside({x,z},c.a));
 for(let p of city.a){
  if(p[0]!==2&&p[0]!==1||!city.bounds&&(Math.abs(p[1])>3950||Math.abs(p[2])>3750))continue;
  for(let j=1;j<p.length-2;j+=2){
    let x=p[j],z=p[j+1],dx=p[j+2]-x,dz=p[j+3]-z;
    const steps=Math.min(14,Math.floor(Math.hypot(dx,dz)/(p[0]===2?16:37)));
    for(let i=0;i<steps;i++){
      const r=rand(),X=x+(i+r)*dx/steps,Z=z+(i+r)*dz/steps,size=2.1+rand()*3.2;
      if(!blocked(X,Z))trees.push([X,Z,size])
    }
  }
 }
 const shape=new T.BoxGeometry(),material=new T.MeshLambertMaterial();
 for(const rows of districts(trees,0)){
  const mesh=new T.InstancedMesh(shape,material,rows.length*3);
  rows.forEach(([x,z,r],i)=>{
    function layer(n,w,h,y,c){
     mesh.setMatrixAt(i*3+n,matrix.makeScale(w,h,w).setPosition(x,y,z));
     mesh.setColorAt(i*3+n,rgb.set(c))
    }
    layer(0,.39*r,1.28*r,.67*r,'#9b6039');
    layer(1,r*1.67,r*1.24,1.46*r,i%2?'#15ae79':'#39af62');
    layer(2,r*1.23,r*.84,2.24*r,i%3?'#88d945':leaves[i%4])
  });
  scene.add(mesh)
 }
}
export function cameraSystem(canvas,city,net,invalidate){
 const sunState={value:new T.Vector4(-1,1,1,0)},sun=new T.DirectionalLight(0xe4f6ff,2.1);
 const sky=new T.HemisphereLight(0xefefff,0x8097bb,2.2),tint=new T.Color();
 let skyLevel=0;
 let lastLight;
 function illuminate(){if(lastLight)light(lastLight)}
 if(typeof window!=='undefined')window.addEventListener('maplighting',illuminate);
 function light(skyData){
   lastLight=skyData;
   const {light,phase,clouds,gold}=lighting(skyData);
   skyLevel=light;glow?.(light);
   if(!renderer){
    canvas.style.filter='brightness('+(.33+light*.69)+') sepia('+(.23*gold)+') saturate('+(1.08-light*.19)+')';
    return
   }
   const azimuth=phase*PI,day=light*(1-.18*clouds);
   sun.position.set(Math.cos(azimuth),.13+1.09*Math.sin(azimuth),.47+.45*Math.sin(azimuth));
   sunState.value.set(sun.position.x,sun.position.y,sun.position.z,day);
   sky.intensity=1.65+day*.62;
   sky.color.set('#aacdff').lerp(rgb.set('#fff7ee'),day);
   sun.color.set('#bedcff').lerp(rgb.set('#fff3df'),day).lerp(rgb.set('#ff9e59'),gold);
   sun.intensity=1.18+day*(1.09-clouds*.56)+gold*.3;
   scene.background.set('#0c1a32').lerp(rgb.set('#a9d8ed'),day).lerp(rgb.set('#83616a'),gold);
   scene.fog.color.set('#12233b').lerp(rgb.set('#bddae6'),day).lerp(rgb.set('#bb8e7c'),gold*.76);
   tint.setRGB(.026+day*.98+gold*.21,.054+day*.96+gold*.05,.107+day*.9-gold*.052)
 }
 const [west,north,east,south]=city.bounds||[-7160,-4840,5700,5900];
 const cx=city.bounds?(west+east)/2:0,cz=city.bounds?(north+south)/2:0;
 const span=city.bounds?Math.max(east-west,south-north)+4900:size;
 const maxDist=city.bounds?235000:17500;
 const camera=new T.PerspectiveCamera(39,1,1,city.bounds?360000:36000),scene=new T.Scene();
 let glow,animationTime,tiles,ready,renderer,shadow,ctx,drawFleet,drawDetail,buildingFocus,terrainMesh,w=0,h=0,scaleH=1;
 const mat=new T.Matrix4();
 const state={x:0,z:0,dist:4650,tilt:43,yaw:0,ox:0,oy:0,panX:0,panY:0};
 let target={...state};
 try{
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL no disponible');
  renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:false});
  scene.background=new T.Color('#102037');
  scene.fog=new T.FogExp2('#10223b',.000054);
  tiles=terrainRenderer(city);
  const res=Math.min(4096,renderer.capabilities.maxTextureSize);
  ready=baseTerrain(tiles,document.createElement('canvas'),res,cx,cz,span,surface=>{
   const map=new T.CanvasTexture(surface);
   map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());map.colorSpace=T.SRGBColorSpace;
   terrainMesh=new T.Mesh(new T.PlaneGeometry(span,span),new T.MeshBasicMaterial({map}));
   terrainMesh.position.set(cx,0,cz);terrainMesh.rotation.x=-PI/2;scene.add(terrainMesh);
   if(tiles.async)invalidate?.()
  });
  if(city.backdrop){
   const {map,x,z,width,height}=city.backdrop;
   const texture=new T.CanvasTexture(map);texture.colorSpace=T.SRGBColorSpace;
   const base=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:texture,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:8}));
   base.position.set(x+width/2,-1,z+height/2);base.rotation.x=-PI/2;base.renderOrder=-2;scene.add(base)
  }
  buildingFocus=sightLines(city);
  let walls;
  for(const b of city.bounds?districts(city.b,1):[city.b])walls=blocks({b},scene,sunState,buildingFocus,walls);
  const close=detailTile(scene,tiles,invalidate),mid=city.bounds?detailTile(scene,tiles,invalidate,7600):null;
  const street=detailTile(scene,tiles,invalidate,224);
  const facade=localFacades(city,scene,buildingFocus);
  drawDetail=s=>{mid?.(s);close(s);street(s);facade(s,skyLevel)};
  // A local shadow frustum follows the camera. The complete city never
  // needs a second draw just to shade the miniature street.
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  sun.castShadow=true;sun.shadow.mapSize.set(innerWidth<740?768:1024,innerWidth<740?768:1024);
  Object.assign(sun.shadow.camera,{left:-48,right:48,bottom:-48,top:48,near:1,far:259});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00028;sun.shadow.normalBias=.049;sun.shadow.radius=2;
  shadow=new T.Mesh(new T.PlaneGeometry(135,135),new T.ShadowMaterial({opacity:.295,color:0x122c53,depthWrite:false}));
  shadow.rotation.x=-PI/2;shadow.receiveShadow=true;shadow.frustumCulled=false;shadow.renderOrder=4;
  scene.add(sky,sun,sun.target,shadow);
  vegetation(city,scene,+net.day.slice(4,6));glow=insertLandmarks(city.models,scene);illuminate();drawFleet=net.regional?{render(){}}:streetScene(scene,net,inView,city)
 }catch(err){
  if(renderer){tiles?.dispose();throw err}
  city.terrainImage?.close();
  ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw err;
  city.b.sort((a,b)=>a[2]-b[2]);drawFleet=net.regional?{render(){}}:streetScene(scene,net,inView,city)
 }
 function resize(width,height){
  w=width;h=height;
  const dpr=Math.min(devicePixelRatio||1,innerWidth<700?1.65:1.55);
  if(renderer){renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)}
  else{canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0)}
  camera.aspect=w/h;
 }
 function update(){
  const {x,z,dist,tilt,yaw,ox,oy}=state;
  const a=tilt*H,b=yaw*H,L=dist*Math.sin(a);
  camera.position.set(x+L*Math.sin(b),dist*Math.cos(a),z+L*Math.cos(b));
  camera.up.set(-Math.sin(b),.001,-Math.cos(b));
  camera.lookAt(x,0,z);
  camera.near=Math.max(1,dist*.001);
  camera.setViewOffset(w,h,-ox-state.panX,-oy-state.panY,w,h);
  camera.updateMatrixWorld(true);
  mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  scaleH=h/(2*Math.tan(camera.fov*H/2));
  scene.fog&&(scene.fog.density=dist<380?.31/Math.max(128,dist):.27/Math.max(1800,dist));
 }
 function project(x,z,y=0){
   const e=mat.elements,q=e[3]*x+e[7]*y+e[11]*z+e[15];
   if(q<1)return {x:-10000,y:-10000,s:0};
   return {x:w*.5*(1+(e[0]*x+e[4]*y+e[8]*z+e[12])/q),y:h*.5*(1-(e[1]*x+e[5]*y+e[9]*z+e[13])/q),s:scaleH/q}
 }
 function inView(p,r){
  const {x,y,s}=project(p.x,p.z),pad=32+r*s;
  return s>0&&x>=-pad&&x<=w+pad&&y>=-pad&&y<=h+pad
 }
 function groundAt(x,y){
  const dir=new T.Vector3(x/w*2-1,1-y/h*2,.5).unproject(camera).sub(camera.position);
  const u=camera.position.y/Math.max(.0001,-dir.y);
  return {x:camera.position.x+dir.x*u,z:camera.position.z+dir.z*u}
 }
 // The same projected footprints remain usable in browsers without WebGL2.
 const limits=new Map(),windows=new Map();
 function paintFallback(focus){
   ctx.fillStyle=ground;ctx.fillRect(0,0,w,h);
   if(city.backdrop)paintLand(ctx,city.backdrop,groundAt,w,h);
   const detail=state.dist<1800,s=scaleH/state.dist;
   const near=state.dist<800,range=state.dist*(w/h+1.5);
   function local(rows){
    if(range>6000)return rows;
    const old=windows.get(rows),{x,z}=state;
    if(old&&old.r>=range+Math.max(Math.abs(x-old.x),Math.abs(z-old.z))&&old.r<range*2+600)return old.rows;
    const r=range*1.35+300,list=nearby(rows,x,z,r);
    windows.set(rows,{x,z,r,rows:list});return list
   }
   const someVisible=a=>{
    if(!detail&&!city.bounds)return true;
    let r=limits.get(a);
    if(!r){
     r=[Infinity,Infinity,-Infinity,-Infinity];
     for(let i=1;i<a.length;i+=2){r[0]=Math.min(a[i],r[0]);r[1]=Math.min(a[i+1],r[1]);r[2]=Math.max(a[i],r[2]);r[3]=Math.max(a[i+1],r[3])}
     limits.set(a,r)
    }
    return r[0]<=state.x+range&&r[1]<=state.z+range&&r[2]>=state.x-range&&r[3]>=state.z-range
   };
   function trace(a,y=0){
    ctx.beginPath();let next=true;
    for(let i=1;i<a.length;i+=2){
     const p=project(a[i],a[i+1],y);
     if(!p.s){next=true;continue}
     if(next)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);next=false
    }
   }
   for(let a of local(city.a)){
    if(!someVisible(a))continue;
    trace(a);ctx.fillStyle=terrain[a[0]];ctx.fill()
   }
   ctx.lineJoin='round';
   for(let a of local(city.r)){
    if(!detail&&a[0]<3&&a[0]>0||!someVisible(a))continue;
    trace(a);
    const wt=width(a[0])*s;
    if(near&&a[0]>=5){
     ctx.strokeStyle='#ffecc5';ctx.lineWidth=wt+s*3;ctx.stroke();
     ctx.strokeStyle='#95a7a5';ctx.lineWidth=wt+s*.6;ctx.stroke()
    }
    ctx.strokeStyle=streetColor(a[0],near);ctx.lineWidth=wt;ctx.stroke();
    if(near&&a[0]>=6){ctx.setLineDash([3*s,5*s]);ctx.strokeStyle='#fff4c6';ctx.lineWidth=s*.17;ctx.stroke();ctx.setLineDash([])}
    if(near&&a[0]===-2){ctx.strokeStyle='#9eadbf';ctx.lineWidth=1.65*s;ctx.stroke();ctx.strokeStyle='#233449';ctx.lineWidth=1.22*s;ctx.stroke()}
   }
   const visible=[];
   for(let b of local(city.b)){
    if(!someVisible(b))continue;
    const p=project(b[1],b[2]);
    if(!p.s||p.x<-p.s*200||p.x>w+p.s*200||p.y<-p.s*200||p.y>h+p.s*200)continue;
    if(near){
      let front=false,closest=Infinity;
      for(let j=1;j<b.length;j+=2){
       const q=project(b[j],b[j+1],b[0]);
       if(!q.s||q.s>s*1.28){front=true;break}
       closest=Math.min(closest,Math.hypot(b[j]-state.x,b[j+1]-state.z))
      }
      if(front||focus&&closest<4)continue
    }
    visible.push([p.s,b])
   }
   if(detail)visible.sort((a,b)=>a[0]-b[0]);
   for(const [,b] of visible){
    if(detail&&state.tilt>2)paintHouse(ctx,b,project,near,skyLevel,camera.position);
    else{trace(b,b[0]);ctx.fillStyle=roofOf(b);ctx.fill()}
   }
   paintLandmarks(ctx,city.models,project,state,w,h);
 }
 function render(fleet,colors,mapChange,following,filter,itinerary){
  if(renderer){buildingFocus.update(state,following,fleet);drawDetail(state);
   for(const item of scene.children)if(item.material?.map&&item.rotation.x===-PI/2)item.material.color.copy(tint);
   sun.target.position.set(state.x,0,state.z);
   sun.position.set(sunState.value.x,sunState.value.y,sunState.value.z).normalize().multiplyScalar(118).add(sun.target.position);
   const nearby=state.dist<181;
   shadow.position.set(state.x,.188,state.z);
   shadow.visible=renderer.shadowMap.autoUpdate=nearby;
   shadow.material.opacity=.12+.19*skyLevel;
   drawFleet.render(state,fleet,colors,filter,itinerary,skyLevel,animationTime);renderer.render(scene,camera)}
  else if(mapChange)paintFallback(following)
 }
 function animate(dt,tracking=false){
   let change=false;
   // Ease the initial flight, then keep the vehicle under the same screen point
   // even at accelerated timetable speeds. Pan and orbit remain independent.
   const locked=tracking&&state.dist<target.dist*1.1&&Math.hypot(target.x-state.x,target.z-state.z)<Math.max(state.dist*.56,125);
   for(let k of Object.keys(state)){
    let diff=target[k]-state[k];
    if(Math.abs(diff)<1e-5)continue;
    const tol=(k==='tilt'||k==='yaw')?.015:.025;
    state[k]=(locked&&(k==='x'||k==='z'))||Math.abs(diff)<tol?target[k]:state[k]+diff*(1-Math.exp(-dt*7.9));
    change=true
   }
   if(change)update();
   return change
 }
 function move(attrs,snap=false){
  Object.assign(target,attrs);
  target.tilt=clamp(target.tilt,0,76);target.dist=clamp(target.dist,27,maxDist);
  const [x0,z0,x1,z1]=city.travelBounds||[west,north,east,south];
  target.x=clamp(target.x,x0,x1);target.z=clamp(target.z,z0,z1);
  if(snap){Object.assign(state,target);update()}
 }
 // End an in-flight transition at the pose under the finger.
 function hold(tracking){
  if(!tracking){target.x=state.x;target.z=state.z}
  for(const key of ['dist','tilt','yaw','panX','panY'])target[key]=state[key]
 }
 function shift(dx,dy,snap=false){
  const a=state.yaw*H,r=state.dist/scaleH,wx=dx*r,wz=dy*r/Math.max(.22,Math.cos(state.tilt*H));
  move({x:state.x+wx*Math.cos(a)+wz*Math.sin(a),z:state.z+wz*Math.cos(a)-wx*Math.sin(a)},snap)
 }
 function zoom(factor,x,y){
  if(x==null)return move({dist:target.dist*factor});
  const p=groundAt(x,y);let d=clamp(target.dist*factor,27,maxDist);
  if(city.bounds||Math.abs(p.x)<8300&&Math.abs(p.z)<8300)move({x:p.x+(state.x-p.x)*d/state.dist,z:p.z+(state.z-p.z)*d/state.dist,dist:d});
  else move({dist:d})
 }
 function streetLayer(context,fleet,colors,enabled,itinerary){
   if(renderer||state.dist>=1050)return;
   drawFleet.render(state,fleet,colors,enabled,itinerary,skyLevel,animationTime);
   software(context,scene,project,camera,skyLevel)
 }
 function dispose(){
  tiles?.dispose();
  window.removeEventListener('maplighting',illuminate);
  scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();for(const m of [o.material].flat())if(m){m.map?.dispose();m.dispose?.()}});
  sun.shadow?.dispose();buildingFocus?.mask.dispose();renderer?.dispose()
 }
 return {ready,dispose,light,setClock(t){animationTime=t},streetLayer,network(n){drawFleet?.network(n)},resize,update,project,groundAt,state,target,hold,move,shift,zoom,render,animate,three:!!renderer,get level(){return skyLevel},get ppm(){return scaleH/state.dist}}
}
