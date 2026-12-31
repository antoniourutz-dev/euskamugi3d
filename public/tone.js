export const mix=(a,b,t)=>{
 const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16);
 const n=k=>Math.round(((x>>k)&255)*(1-t)+((y>>k)&255)*t);
 return '#'+((1<<24)+n(16)*65536+n(8)*256+n(0)).toString(16).slice(1)
};
export function tone(c,night,gold){
 const base=mix(c,"#122443",night*.79);
 return gold?mix(base,"#f59660",gold*.16):base
}
