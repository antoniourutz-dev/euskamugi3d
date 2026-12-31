// Window frame and dash are painted just once per resize or vehicle change.
import {clamp} from './network.js';
export function cockpit(canvas,isBus){
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
 const unit=Math.min(w/1050,h/640),portrait=w<h*1.03;
 const Y=h*(portrait?.728:.765);
 const gradient=(x,y,X,Y,...colors)=>{
  const g=ctx.createLinearGradient(x,y,X,Y);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g
 };
 function plate(col,...p){
   ctx.fillStyle=col;ctx.beginPath();
   for(let i=0;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);
   ctx.closePath();ctx.fill()
 }
 function rect(x,y,a,b,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,a,b,r);ctx.fill()}
 function stroke(x,y,X,Y,col,r){ctx.lineWidth=r;ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()}
 const rubber='#090f18',carbon='#1e2b37',edge='#87929e',black='#040811';
 ctx.clearRect(0,0,w,h);
 plate(gradient(0,0,0,h*.53,'#79bbda61','#ceeaff00'),0,0,w,0,w,h*.53,0,h*.53);
 plate('#defbff13',.03*w,0,.065*w,0,.31*w,.64*h,.282*w,.64*h);
 plate('#ffffff0e',w*.87,0,w*.968,0,w*.745,h*.68,w*.677,h*.68);
 for(let side of [-1,1]){
  ctx.save();
  if(side===1){ctx.translate(w,0);ctx.scale(-1,1)}
  const m=portrait?w*.028:w*.049;
  plate(gradient(0,0,m,0,black,carbon,rubber,'#34414e'),0,0,m*1.35,0,m*.69,Y,0,h);
  plate('#03050c',m*1.35,0,m*1.43,0,m*.75,Y,m*.69,Y);
  stroke(m*1.1,0,m*.46,Y,'#e1f4ff39',unit*2);
  if(!portrait){
   for(let i=0;i<6;i++)stroke(m*.1,Y*.74+i*unit*6,m*.51,Y*.74+i*unit*6,rubber,unit*3.2);
   for(let y of [.23,.93])rect(m*.27,Y*y,5*unit,5*unit,4*unit,edge)
  }
  ctx.restore()
 }
 plate(gradient(0,0,0,h*.085,black,'#243242',rubber),0,0,w,0,w,h*.105,w*.9,h*.058,w*.1,h*.058,0,.105*h);
 if(!portrait)for(let a of [.115,.55]){
   const x=a*w,y=Y-8*unit,X=x+.178*w;
   stroke(x,y,X,y-13*unit,rubber,5*unit);stroke(x,y-2*unit,X,y-15*unit,'#4a5660',1.8*unit);
   stroke(x+.057*w,y-16*unit,x+.316*w,y-16*unit,rubber,4.6*unit);
   stroke(x+.06*w,y-19*unit,x+.31*w,y-19*unit,'#647889',1.35*unit);
   rect(x-6*unit,y-6*unit,16*unit,12*unit,3*unit,black)
 }
 plate(gradient(0,Y-9,0,h,'#677684','#2e4151','#1c2a3a',black),0,Y-21*unit,.23*w,Y-4*unit,.77*w,Y-4*unit,w,Y-21*unit,w,h,0,h);
 for(let s=0;s<2;s++){
   ctx.save();if(s){ctx.translate(w,0);ctx.scale(-1,1)}
   plate(gradient(0,Y-12,0,h,'#455566','#132332',black),0,Y-13*unit,w*.22,Y+8*unit,w*.27,h,0,h);
   stroke(0,Y-unit*13,.221*w,Y+9*unit,'#91a7b9',1.9*unit);
   rect(.032*w,Y+16*unit,.118*w,13*unit,4*unit,rubber);
   for(let i=0;i<14;i++)stroke(w*(.04+i*.0077),Y+17*unit,w*(.037+i*.0077),Y+28*unit,'#4f5e6f',1.4*unit);
   if(!portrait)for(let i=0;i<4;i++){
     const x=w*(.025+i*.031),y=Y+h*.142;
     rect(x,y,.026*w,28*unit,5*unit,black);
     rect(x+2*unit,y+1*unit,.026*w-4*unit,22*unit,3*unit,gradient(x,y,x,y+22*unit,'#495867',carbon));
     rect(x+.006*w,y+6*unit,.014*w,2.4*unit,unit,['#46dec7','#e8a65a','#506478','#6bcdee'][i])
   }
   ctx.restore()
 }
 plate(black,.12*w,h,.19*w,Y-4*unit,.244*w,Y-23*unit,.756*w,Y-23*unit,.81*w,Y-4*unit,.88*w,h);
 plate(gradient(0,Y-26*unit,0,h,'#556474','#1c2a39','#111b27','#070e17'),.127*w,h,.196*w,Y,.246*w,Y-19*unit,.754*w,Y-19*unit,.804*w,Y,.873*w,h);
 plate('#0a111d',.176*w,h,.232*w,Y+11*unit,.77*w,Y+11*unit,.824*w,h);
 stroke(.245*w,Y-18*unit,.755*w,Y-18*unit,'#97a3ad',1.3*unit);
 for(let i=0;i<28;i++)rect(w*(.34+.0115*i),Y-8*unit,w*.007,5*unit,unit,i===6?'#5ff1b6':i===20?'#ffbf6a':rubber);
 if(!isBus&&!portrait){
   const x=w*.284,y=Y+h*.117;
   rect(x-33*unit,y-43*unit,62*unit,94*unit,7*unit,'#263643');
   rect(x-19*unit,y-37*unit,35*unit,78*unit,6*unit,black);
   for(let i=0;i<9;i++)rect(x-29*unit,y+(i-4)*8*unit,6*unit,1.8*unit,0,i===4?'#f8ba67':'#839ba9');
   rect(x-2*unit,y-28*unit,4*unit,64*unit,1,edge)
 }
}
export function instruments(canvas,car,look,accent){
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
 const portrait=w<h*1.03,s=Math.min(w/1050,h/640),Y=h*(portrait?.728:.765);
 ctx.clearRect(0,Y-h*.062,w,h);
 if(car.trip.op&&!portrait){
  ctx.save();const r=Math.min(w*.125,h*.223);
  ctx.translate(w*.5,Y+r-.016*h);ctx.rotate(clamp(-look*1.77,-1.7,1.7));
  for(let [c,weight,offset] of [['#02060a',.164,0],['#465361',.122,0],['#17212b',.117,.009],['#34414d',.023,.053]]){
   ctx.beginPath();ctx.arc(0,0,r*(1+offset),0,Math.PI*2);ctx.strokeStyle=c;ctx.lineWidth=r*weight;ctx.stroke()
  }
  ctx.fillStyle='#91a2ae';ctx.fillRect(-r*.049,-r*1.066,r*.098,r*.125);
  for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(-.07*r,-.23*r);ctx.lineTo(.11*r,-.02*r);ctx.lineTo(r,.05*r);ctx.lineTo(.98*r,-.14*r);ctx.fillStyle='#27333f';ctx.fill();ctx.rotate(Math.PI*2/3)}
  ctx.restore()
 }else if(!portrait){
  const x=w*.284,y=Y+h*.117+s*(car.braking?21:car.speed>2?-14:0);
  for(let [c,a,b,r] of [['#070c12',63,29,0],['#5d7082',57,19,-4],['#34424e',55,14,-1],[accent,16,2,-1]]){
    ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x-a*s/2,y+(r-b/2)*s,a*s,b*s,3*s);ctx.fill()
  }
 }
}
export function radar(canvas,car,accent){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,cx=w*.5,cy=h*.78,p=car.route.at(car.d);
 const to=p2=>{
  const x=p2.x-p.x,z=p2.z-p.z;
  return [cx+(-x*p.dz+z*p.dx)*h/258,cy-(x*p.dx+z*p.dz)*h/258]
 };
 c.fillStyle='#0c1926';c.fillRect(0,0,w,h);
 c.strokeStyle='#253444';c.lineWidth=1;
 for(let a=0;a<w;a+=h/6){c.beginPath();c.moveTo(a,0);c.lineTo(a,h);c.moveTo(0,a);c.lineTo(w,a);c.stroke()}
 c.lineWidth=h*.038;c.strokeStyle=accent;c.beginPath();
 for(let d=Math.max(0,car.d-85);d<=Math.min(car.route.end,car.d+364);d+=3)c.lineTo(...to(car.route.point(d)));
 c.stroke();
 for(let s of car.stops){
  if(Math.abs(s.d-car.d)>345)continue;
  const [x,y]=to(car.route.point(s.d));c.fillStyle='#102536';c.beginPath();c.arc(x,y,h*.059,0,Math.PI*2);c.fill();c.stroke()
 }
 c.translate(cx,cy);c.fillStyle='#fff';c.beginPath();c.moveTo(0,-h*.132);c.lineTo(h*.088,h*.06);c.lineTo(0,h*.03);c.lineTo(-h*.088,h*.06);c.fill();c.setTransform(1,0,0,1,0,0)
}
