import {lineGroups,setGroup,groupButtons,sharedLines,mainKeys} from './transit-groups.js';
import {opName,codes} from './territory.js';
import {norm} from './regional.js';
import {esc} from './directory.js';
export function linePicker(apply){
 const button=document.querySelector('#visible29');
 const dialog=document.createElement('dialog');
 dialog.id='lines29';
 dialog.setAttribute('aria-labelledby','which29');
 dialog.innerHTML=`<header><div><h2 id="which29">Líneas visibles</h2><p></p></div><button data-act="cancel" aria-label="Cancelar">×</button></header>
 <input type="search" placeholder="Número, destino u operador" aria-label="Buscar en las líneas" autocomplete="off">
 <div class="picks29"><button data-act="primary">Principales</button><button data-act="all">Todas</button><button data-act="none">Ocultar todas</button></div>
 <div class="choices29"></div>
 <footer><span aria-live="polite"></span><button data-act="save">Aplicar</button></footer>`;
 document.body.append(dialog);
 const search=dialog.querySelector('input'),list=dialog.querySelector('.choices29');
 let city,lines={},saved=null,draft=new Set(),isolated;
 const key=()=>'map29-lines-'+city;
 function update(){
  button.disabled=!Object.keys(lines).length;
  button.querySelector('b').textContent=isolated||(!saved?'Todas':(Object.keys(lines).filter(k=>saved.has(k)).length||'Ninguna'))
 }
 function reset(c){
  city=c;lines={};isolated=null;saved=mainKeys(c)?new Set(mainKeys(c)):null;
  try{const a=JSON.parse(localStorage.getItem(key()));if(Array.isArray(a))saved=new Set(a);else if(a==='*')saved=null}catch{}
  update()
 }
 function commit(items){
  const u=new URL(location.href);
  if(u.searchParams.has('lineas')){
   u.searchParams.delete('lineas');history.replaceState(history.state,'',u)
  }
  saved=items.size===Object.keys(lines).length?null:new Set(items);
  try{localStorage.setItem(key(),JSON.stringify(saved||city==='vg'?[...items]:'*'))}catch{}
  update()
 }
 const check=()=>{
  const n=draft.size;
  dialog.querySelector('footer span').textContent=n===0?'Sin líneas':n===1?'1 línea visible':n+' líneas visibles';
  for(const {id,label,items} of lineGroups(Object.values(lines))){
   const b=list.querySelector('[data-group="'+id+'"]');
   if(!b)continue;
   const n=items.filter(l=>draft.has(l.k)).length;
   b.dataset.on=String(!!n);
   b.textContent=n?'Ocultar':'Mostrar';
   b.setAttribute('aria-label',b.textContent+' '+label);
   b.parentNode.querySelector('small').textContent=n+'/'+items.length
  }
  for(const el of list.querySelectorAll('input'))el.checked=draft.has(el.value)
 };
 function render(){
  const q=norm(search.value);
  const groups=lineGroups(Object.values(lines)).map(g=>({...g,items:g.items.filter(l=>!q||norm([g.label,l.k,l.name,opName[l.operator],...l.destinations].join(' ')).includes(q))}));
  list.innerHTML=groups.filter(g=>g.items.length).map(({id,label,items})=>
   `<section><h3><span>${esc(label)} <small></small></span>${groupButtons(id,esc(label),0)}</h3>`+
   items.map(l=>`<div><label><input type="checkbox" value="${esc(l.k)}"><b style="--ink:${l.color}">${esc(l.k)}</b><span>${esc((opName[l.operator]||'')+' · '+(l.name||l.destinations.join(' / ')))}</span></label><button data-only="${esc(l.k)}" aria-label="Solo ${esc(l.k)}">Solo</button></div>`).join('')+'</section>').join('')||'<p>No se han encontrado líneas.</p>';
  list.scrollTop=0;check()
 }
 button.onclick=()=>{
  draft=new Set(isolated?[isolated]:Object.keys(lines).filter(k=>!saved||saved.has(k)));
  dialog.querySelector('header p').textContent=codes[city]+' · El planificador sigue buscando en toda la red.';
  dialog.querySelector('[data-act=primary]').hidden=!mainKeys(city);
  search.value='';render();dialog.showModal()
 };
 search.oninput=render;
 list.onchange=e=>{const el=e.target;if(el.checked)draft.add(el.value);else draft.delete(el.value);check()};
 dialog.onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const {act,group,only,onlygroup}=b.dataset;
  if(act==='cancel')return dialog.close();
  if(act==='save'){
   commit(draft);dialog.close();apply();return
  }
  if(only)draft=new Set([only]);
  else if(group||onlygroup)draft=new Set(setGroup(Object.values(lines),k=>draft.has(k),group||onlygroup,!!onlygroup));
  else draft=new Set(Object.values(lines).filter(l=>act==='all'||act==='primary'&&mainKeys(city)?.includes(l.k)).map(l=>l.k));
  check()
 };
 return {reset,open:button.onclick,keys:()=>saved?[...saved]:null,
   set(list){commit(new Set(list))},
   toggle(k){const next=new Set(saved||Object.keys(lines));if(next.has(k))next.delete(k);else next.add(k);commit(next)},
   isolate(k){if(isolated!==k){isolated=k;update()}},load(net){
    lines=net.lines;
    const shared=sharedLines(city,new URLSearchParams(location.search),lines);
    if(shared)saved=new Set(shared);
    if(saved&&Object.keys(lines).length===saved.size&&Object.keys(lines).every(k=>saved.has(k)))saved=null;update()},allows:k=>!saved||saved.has(k),custom:()=>!!saved}
}
