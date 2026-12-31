import {icon} from './icons.js';
import {cities,modes,mapLink} from './bizi-routes.js';
import {diorama} from './bizi-world.js';
const $=id=>document.getElementById(id);
let city=new URLSearchParams(location.search).get('ciudad'),mode=new URLSearchParams(location.search).get('modo');
if(!Object.hasOwn(cities,city))city='vg';
if(!cities[city][2].includes(mode))mode='all';
for(const el of document.querySelectorAll('[data-symbol]'))el.innerHTML=icon(el.dataset.symbol,22);
const world=diorama($('city'),$('hello'),choose);
function choose(id){
 if(!cities[city][2].includes(id))return;
 mode=id;
 for(const b of $('cards').children)b.setAttribute('aria-pressed',b.dataset.id===id);
  const current=$('cards').querySelector('[aria-pressed=true]');
 if(current&&$('cards').scrollWidth>$('cards').clientWidth)current.scrollIntoView({block:'nearest',inline:'nearest'});
 $('cityTitle').textContent=cities[city][0];
 $('modeTitle').textContent=modes[mode][3];
 $('go').href=mapLink(city,mode);
 $('go').setAttribute('aria-label','Explorar · '+modes[mode][3]+' · '+cities[city][0]);
 $('hello').innerHTML=mode==='all'?'Kaixo, <strong>'+cities[city][1]+'!</strong>':icon(mode==='urban'||mode==='bei'||mode==='regional'?'bus':mode==='tram'?'tram':mode==='bike'||mode==='taxi'?mode:'rail',20)+'<strong>'+modes[mode][3]+'</strong>';
 $('hello').lang=mode==='all'?'eu':'es';
 try{history.replaceState(null,'','/?ciudad='+city+'&modo='+mode)}catch{}
 world.choose(mode)
}
function change(c){
 city=c;
 for(const b of $('cities').children)b.setAttribute('aria-pressed',b.dataset.id===c);
 $('cards').replaceChildren();
 for(const id of cities[c][2]){
  const [title,sub,tint]=modes[id];
  const label=id==='urban'?{vg:'TUVISA',bi:'Bilbobus',ss:'Dbus'}[c]:id==='bike'?{bi:'BilbaoBizi',ss:'dBizi',vg:sub}[c]:sub;
  const btn=document.createElement('button');btn.className='vehicle';btn.dataset.id=id;
  btn.style.setProperty('--color','#'+tint);
  btn.innerHTML='<span class="picture"><canvas width="210" height="150" data-picture="'+id+'" aria-hidden="true"></canvas></span><b>'+title+'</b><small>'+label+'</small><span class="check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 4 4 10-10" fill="none" stroke="white" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  btn.onclick=()=>choose(id);$('cards').append(btn)
 }
 $('route').href=c==='vg'?'/mapa.html?plan=1':'/viaje.html?ciudad='+c+'&plan=1';
 $('quick').href=mapLink(c);$('hours').href='/horarios.html?zona='+c;$('trip').href='/viaje.html?desde='+c;
 world.prepare(c);choose(cities[c][2].includes(mode)?mode:'all')
}
for(const [id,[name]] of Object.entries(cities)){
 const b=document.createElement('button');b.innerHTML=icon('blocks',18)+name;b.dataset.id=id;b.onclick=()=>change(id);$('cities').append(b)
}
change(city);
function menu(on){
 $('menuToggle').setAttribute('aria-expanded',on);$('menu').hidden=!on
}
$('menuToggle').onclick=()=>menu($('menu').hidden);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#menu,#menuToggle'))menu(false)});
document.addEventListener('focusin',e=>{if(!e.target.closest('#menu,#menuToggle'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('menu').hidden){menu(false);$('menuToggle').focus()}});
$('about').onclick=()=>{menu(false);$('info').showModal()};
const refresh=()=>$('motion').innerHTML=icon(world.paused?'play':'pause')+(world.paused?'Activar movimiento':'Pausar movimiento');
$('motion').onclick=()=>{world.pause();refresh()};refresh();
window.addEventListener('pageshow',()=>menu(false));
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw.js').catch(()=>{});
