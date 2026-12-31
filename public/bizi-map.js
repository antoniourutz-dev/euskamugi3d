for(const a of document.querySelectorAll('.homeBizi')){
 a.href='/';a.title='Volver a la red en directo';a.setAttribute('aria-label',a.title)
}
const url=new URL(location.href);
if(['maqueta','sim','simulation','simulacion','cabina','vuelo'].some(k=>url.searchParams.has(k))){
 for(const k of ['maqueta','sim','simulation','simulacion','cabina','vuelo'])url.searchParams.delete(k);
 history.replaceState(history.state,'',url.pathname+url.search+url.hash)
}
