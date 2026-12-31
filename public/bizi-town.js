// Small theatrical sets. Geometry is deliberately independent of the georeferenced map.
export function town(city){
 const boxes=[],B=(...args)=>boxes.push(args);
 let n=2504;const rand=()=>((n=n*16807%2147483647)/2147483647);
 const pick=arr=>arr[Math.floor(rand()*arr.length)];
 const cream='fff1cf',white='f7fbf4',iron='24516a',glass='407c90',stone='ead7ac',roof='e66440',sage='65af84';
 function tree(x,z,k=1){
  const b=(dx,dz,y,w,d,h,col)=>B(x+dx*k,z+dz*k,y*k,w*k,d*k,h*k,col);
  const c=pick([['218b64','40b963','7fd449'],['107e6d','1ab48a','46cf80'],['43994c','77bd3c','aeDC3e'],['108473','24a978','4fcf73']]);
  b(0,0,0,.37,.38,1.8,'8b5639');b(.19,0,.85,.39,.2,.26,'a96736');
  b(0,0,1.12,1.62,1.54,1.06,c[0]);b(.08,-.09,1.53,1.95,1.78,.85,c[1]);
  b(-.09,.12,2,1.34,1.45,.84,c[1]);b(-.13,-.06,2.52,1.06,1.03,.53,c[2]);
  b(.64,.53,1.77,.88,.79,.69,c[2]);b(-.82,.33,1.32,.66,.83,.68,c[0]);
  b(-.53,-.42,2.2,.73,.75,.49,c[2]);b(-.22,.84,1.54,.87,.49,.59,c[1]);
  if(rand()>.4)b(.36,.21,2.67,.43,.42,.49,c[2])
 }
 function hedge(x,z,w,d){
  B(x,z,.02,w+.18,d+.18,.22,'eed5ab');B(x,z,.24,w,d,.38,'289352');
  for(let i=0;i<w-.18;i+=.3){
   B(x-w/2+.16+i,z,.55,.34,d*.95,rand()*.16+.14,pick(['65c340','47bb56','82cf46']));
   if(rand()>.4)B(x-w/2+.13+i,z+.19,.78,.135,.14,.15,pick(['fff585','f64851','ff704e','fffcfa']))
  }
 }
 function pane(x,z,y,w,h,balcony=false){
  B(x,z,y,w,.15,h,cream);B(x,z+.075,y+.075,w-.16,.075,h-.15,glass);
  B(x,z+.12,y+.1,.055,.05,h-.17,white);B(x,z+.12,y+.64*h,w-.15,.05,.052,white);
  B(x,z+.115,y-.035,w+.12,.29,.098,white);
  if(balcony){
   B(x,z+.25,y-.06,w+.25,.53,.095,stone);
   for(let j=0;j<=6;j++)B(x-w/2+j*w/6,z+.47,y,.033,.05,.34,iron);
   B(x,z+.46,y+.33,w+.16,.065,.067,iron);
   B(x+.12,z+.47,y+.19,w*.55,.2,.17,'ab4630');
   B(x+.12,z+.47,y+.33,w*.54,.19,.09,'3c973f');
   for(let i=-1;i<=1;i++)B(x+.12+i*.16,z+.47,y+.4,.128,.16,.12,pick(['fb3850','ffcc42','ffffff']))
  }
 }
 function tiled(x,z,y,w,d,colour=roof){
  B(x,z,y,w+.37,d+.33,.155,'a84031');
  const count=Math.floor(d/.41);
  for(let i=0;i<count;i++)B(x,z,y+.15+i*.132,w+.37-i*.32,d+.36-i*.41,.16,i%2?colour:'ef784a');
  B(x+w*.28,z,y+.39,.51,.5,1.02,cream);B(x+w*.28,z,y+1.4,.62,.65,.14,'b74e35');
 }
 function block(x,z,w,f,col){
  const h=f*1.52+1.62,d=4;
  B(x,z-d/2,0,w,d,h,col);B(x,z-d/2,.01,w+.04,d+.045,1.62,'f7e7b9');
  B(x,z-d/2,1.56,w+.12,d+.12,.16,white);
  for(let i=0;i<f;i++)for(let j of [-1,0,1]){
   pane(x+w*j*.316,z,1.93+i*1.52,w*.21,1.07,j===0||i===0);
   B(x-w/2,z-2+j*1.27,1.93+i*1.52,.092,.82,1,cream);B(x-w/2-.05,z-2+j*1.27,2.02+i*1.52,.06,.65,.78,glass)
  }
  for(const s of [-1,1])B(x+s*w*.475,z,.01,.16,.19,h,cream);
  B(x,z,.03,w*.82,.095,1.26,'316579');
  for(let i of [-1,0,1])B(x+i*w*.25,z+.066,.03,.075,.1,1.27,'ffdc99');
  const tint=pick(['128777','ff7342','e54238','167d9f']);
  for(let j=0;j<12;j++)B(x+w*.077*(j-5.5),z+.34,1.21,w*.078,.8,.25,j%2?white:tint);
  tiled(x,z-2,h,w,4)
 }
 function clock(x,z,y){
  B(x,z,y,.86,.21,.82,iron);B(x,z+.12,y+.05,.69,.1,.7,white);
  B(x,z+.18,y+.36,.055,.04,.32,iron);B(x+.1,z+.18,y+.36,.23,.04,.06,iron)
 }
 function tower(x,z,y){
  B(x,z,0,2.45,2.62,y,stone);
  for(let i=0;i<5;i++)B(x,z,y*i/5,2.58,2.74,.11,cream);
  for(let i of [-1,1]){
   B(x+1.06*i,z+1.26,0,.27,.39,y+.38,cream);
   B(x+.45*i,z+1.33,y-1.6,.48,.12,1.15,'805341');
   B(x+.45*i,z+1.33,y-.47,.26,.12,.17,'805341');
   B(x-1.24,z+.5*i,y-1.6,.12,.52,1.15,'754932')
  }
  clock(x,z+1.32,y-2.85);
  B(x,z,y,2.91,3,.28,cream);
  for(let i=0;i<7;i++)B(x,z,y+.28+.28*i,2.65-i*.34,2.73-i*.34,.28,i%2?'245671':'38687d');
  B(x,z,y+2,.12,.12,.76,'c18c37');B(x,z,y+2.52,.48,.12,.09,'c18c37')
 }
 function civic(x,z,w){
  B(x,z-1.8,0,w,3.55,3.86,stone);tiled(x,z-1.8,3.85,w,3.55);
  B(x,z,0,w,.2,1.52,'8d6949');B(x,z,1.66,w+.3,1.12,.16,cream);
  for(let i=-3;i<=3;i++){
   B(x+w*i/7,z+.12,0,.31,.73,1.67,cream);
   B(x+w*i/7,z+.12,1.33,.68,.72,.34,cream);
   pane(x+w*i/7,z,2.11,.88,1.22,true)
  }
  B(x,z,3.68,w+.38,.5,.21,cream);
  for(let i=0;i<6;i++)B(x,z,3.82+i*.16,4.35-i*.72,.42,.19,cream);
  clock(x,z+.21,3.61);
  for(let i=-1;i<=1;i++){
   B(x+i*.93,z+.65,1.8,.046,.048,1.94,'b5883c');
   B(x+i*.93+.27,z+.65,3,.55,.05,.56,['f66342','26ad82','f7e4bf'][i+1]);
   B(x+i*.93+.27,z+.69,3.22,.55,.04,.11,'ffffff')
  }
 }
 function bench(x,z){
  for(const dx of [-.64,.64])B(x+dx,z,0,.11,.44,.49,iron);
  B(x,z,.43,1.75,.54,.11,'c6753f');B(x,z-.23,.56,1.75,.11,.36,'e99642')
 }
 function lamp(x,z){
  B(x,z,0,.26,.26,.39,iron);B(x,z,.38,.108,.108,2.26,iron);
  B(x,z,2.61,.39,.39,.4,'fff1ac');B(x,z,3,.52,.52,.11,iron);B(x,z,3.11,.25,.25,.12,iron)
 }
 function parasol(x,z,color){
  B(x,z,0,.09,.09,1.7,iron);
  B(x,z,.65,.92,.89,.13,cream);
  for(let i=-2;i<=2;i++)B(x+.4*i,z,1.54,.405,2,.22,i%2?white:color);
  B(x,z,1.75,1.25,1.25,.18,color);B(x,z,1.93,.44,.44,.18,white);
  for(const k of [-.81,.81]){B(x+k,z,0,.4,.5,.47,color);B(x+k*1.23,z,.46,.085,.51,.4,color)}
 }
 B(0,0,-1.2,110,110,1.15,'88d150');
 B(0,-10,-.3,100,18,.3,'ebd9b8');
 // Fine stone paving laid in staggered courses.
 for(let j=0;j<10;j++)for(let i=-24;i<=24;i++)B(i+(j%2)*.5,-1.43-j*.66,0,.98,.645,.03,pick(['efdcbf','f5e2c6','f3e1c4','f9e6c6']));
 for(let x=-35;x<40;x+=2.45)tree(x,-18,1.2+rand()*.68);
 if(city==='vg'){
  for(let i=-3;i<=3;i++)block(-11.2+i*4.85,-10+rand()*.32,4.85,2+Math.floor(rand()*2),['f99a4e','ed7560','f6b958','e78d66','fdca6d','edcda2','e98b62'][i+3]);
  civic(8.7,-9.6,9.21);tower(-3.24,-10.65,7.56);
  for(let i=0;i<4;i++)block(15.85+5*i,-9.5,5,3,i%2?sage:'e6a76b');
 }else if(city==='bi'){
  for(let i=-4;i<5;i++)block(i*5,-15,5,2+(i%2===0?1:0),i%2?'eb7650':'eab166');
  B(0,-10.66,.08,85,6.45,.09,'3cb9c1');for(let i=0;i<125;i++)B(rand()*47-24,rand()*5.6-13.55,.18,.16+rand()*1.5,.062,.015,'8ddbd6');
  for(let j=0;j<2;j++){
   const x=j*17-6;
   for(let s of [-1,1]){
    B(x+s*1.57,-10.41,.2,.32,9,.45,cream);
    for(let i=0;i<21;i++){
     B(x+s*1.57,-14.5+i*.4,.65,.15,.41,Math.sin(i*Math.PI/20)*2.1+.2,'ec5440');
     B(x+s*1.57,-14.5+i*.4,.86,.17,.42,Math.sin(i*Math.PI/20)*1.78,'b9e8e4')
    }
   }B(x,-10.41,.18,3.37,9,.18,'808d92')
  }
  for(let i=0;i<4;i++){
   let x=i*2.35-2.6;
   for(let k=0;k<8;k++)B(x+Math.sin(k*.65+i)*.72,-10.68,.22+k*.48,2.83,3.65+Math.cos(k+i),.49,['dfedeb','aecbde','fbedce','bacfd5'][(k+i)%4])
  }
 }else{
  B(0,-17,.03,95,16,.21,'2daccc');B(0,-10,.27,88,3.4,.1,'ffdc94');
  for(let i=0;i<160;i++)B(rand()*58-29,-12-rand()*12,.26,.52+rand()*1.9,.13,.02,pick(['8cf0ed','5fdfe6','e6fffb']));
  for(let i=0;i<5;i++){
   let x=i*8-15,z=-13-rand()*5;
   B(x,z,.21,2,.77,.35,i%2?white:'fc5943');B(x,z,.55,.063,.065,2.35,iron);
   for(let j=0;j<6;j++)B(x+.51-j*.078,z,.69+j*.31,1-.15*j,.076,.323,white)
  }
  for(let x=-30;x<29;x+=3.8)parasol(x,-9.5,'458dc8');
  for(let i of [-1,1]){civic(13.4*i,-8,8.2);tower(13.4*i,-9.01,5.24)}
  for(let i=-4;i<=4;i++)B(i*.85,-17,.24,1.52,3.1,1.2+3.4*Math.cos(i*.38),'4ba662');
 }
 for(const i of [-1,1]){
  for(let k=0;k<7;k++)tree(i*(8+k*2.7),-5.74+rand()*1.4,1.04+rand()*.42);
  hedge(i*10.56,-3.94,5,.9);bench(i*6.92,-4.75);lamp(i*5.25,-3.52)
 }
 tree(-4.3,-6.02,1.04);tree(4.65,-6.8,1.12);
 for(const x of [-15,-12.58,8,10.43,12.88])parasol(x,-6.95,x>0?'fc6141':'ffc13e');
 hedge(1.46,-6.8,3.1,.84);bench(-2.39,-6.8);
 // Dedicated tramway, boarding islands, bus lane, cycle lane and crosswalks.
 B(0,0,-.17,93,2.34,.19,city==='ss'?'8799a6':'7fca50');
 if(city!=='ss'){
  for(let i=-40;i<40;i++)B(i,0,.02,.25,1.22,.032,'87b05d');
  for(const j of [-.48,.48]){B(0,j,.05,94,.12,.066,'657376');B(0,j-.019,.116,94,.047,.03,'e4eded')}
 }else B(0,.84,.025,86,.092,.04,cream);
 B(0,2.21,-.19,84,2.11,.27,'e1e3d6'); B(0,1.29,.08,84,.14,.01,'ffe070');
 B(0,-1.22,.03,84,.12,.01,'ffcc44');
 for(let x=-28;x<28;x+=.73)B(x,3.16,.045,.71,.22,.07,'f8f6dd');
 B(0,5.89,-.21,86,5.31,.214,'708592');
 B(0,8.29,.01,86,.097,.012,white);
 for(let x=-32;x<30;x+=1.67)B(x,5.8,.016,.86,.105,.01,'fff8dc');
 for(let x of [-9.1,8.52])for(let i=0;i<8;i++)B(x,3.7+.588*i,.028,2.09,.33,.011,white);
 B(0,9.23,-.17,86,1.56,.23,'dd7256');B(0,11,.01,86,2.07,.08,'ffe1aa');
 for(let i=-24;i<=24;i++)B(i,9.23,.06,.48,.045,.026,cream);
 for(let i=-15;i<=14;i++){tree(i*2.18,13.3+rand(),.93+rand()*.62);tree(i*2.3,16+rand(),1.44+rand()*.8)}
 for(let i=-5;i<=5;i++){hedge(i*5,11.86,4.36,.71);if(i%2)lamp(i*5,11.46)}
 // Platform canopy and an information column
 function shelter(x,z){
  for(const s of [-1,1]){B(x+s*1.69,z-.36,.03,.093,.13,1.99,iron);B(x+s*1.69,z+.38,.03,.093,.13,1.99,iron)}
  B(x,z-.43,.24,3.3,.09,1.61,'89c6ca');B(x,z-.38,.35,3.36,.085,.2,'67adad');
  B(x,z,1.93,3.86,1.44,.19,'166479');B(x,z,2.11,3.58,1.23,.09,'4bafad');
  B(x,z+.736,1.97,3.16,.032,.066,'81fdc8');
  bench(x-.22,z-.1);
  B(x+1.09,z,.14,.73,.16,1.65,iron);B(x+1.09,z+.1,.24,.63,.03,1.43,cream);
  for(let i=0;i<5;i++)B(x+1.09,z+.14,1.44-i*.165,.52,.026,.067,i===0?'ff6541':'219d8e');
 }
 shelter(-6.34,-2.36);shelter(7.23,2.15);
 for(let x of [-11.66,11.86]){
  B(x,1.64,.09,.13,.13,3.7,iron);
  B(x,.66,3.65,.13,2.45,.092,iron);
 }
 return boxes
}
