// measures the contrast of every visible text
export const olc=`(()=>{const p=c=>{const m=c.match(/[\\d.]+/g).map(Number);if(c.startsWith("color(srgb"))return[m[0]*255,m[1]*255,m[2]*255,m[3]??1];return m.length<4?[...m,1]:m},L=c=>{const[r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b},K=(a,b)=>{const[x,y]=[L(a),L(b)].sort((q,w)=>w-q);return(x+.05)/(y+.05)};
const zemin=e=>{const kat=[];for(let x=e;x;x=x.parentElement){if(x.classList?.contains("mim-kutu"))kat.push(p(getComputedStyle(x.querySelector(".govde path")).fill));const b=p(getComputedStyle(x).backgroundColor);if(b[3])kat.push(b);if(kat.length&&kat.at(-1)[3]===1)break}let r=kat.pop().slice(0,3);while(kat.length){const k=kat.pop();r=r.map((v,i)=>v*(1-k[3])+k[i]*k[3])}return r};
const S={};const ekle=(ad,k,m)=>{if(!S[ad]||k<S[ad][0])S[ad]=[k,m]};
for(const e of document.querySelectorAll("body *")){if(!e.offsetParent&&getComputedStyle(e).position!=="fixed")continue;if(e.closest("svg,.mim-ayna")||e.closest("dialog:not([open])"))continue;const cs=getComputedStyle(e);const bolum=e.closest("section")?.id||"diğer";
if([...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))ekle("yazı "+bolum,K(p(cs.color).slice(0,3),zemin(e)),e.textContent.trim().slice(0,24)+" ."+e.className);
if(e.matches("input.girdi,textarea")&&e.placeholder&&!e.value)ekle("yazı "+bolum,K(p(getComputedStyle(e,"::placeholder").color).slice(0,3),zemin(e)),"yer yazısı "+e.closest("[class*=hal-]")?.className);
if(e.matches(".girdi:not(:disabled),.dugme.ikincil:not(:disabled),.dugme.sil:not(:disabled)"))ekle("kenar",K(p(cs.borderTopColor).slice(0,3),zemin(e.parentElement)),e.className);
if(e.matches("[data-ikon]"))ekle("ikon",K(p(cs.color).slice(0,3),zemin(e)),e.dataset.ikon+" "+bolum);
if(e.matches(".anahtar:not(:disabled) i"))ekle("anahtar",K(p(cs.backgroundColor).slice(0,3),zemin(e.parentElement)),e.parentElement.className)}
return JSON.stringify(Object.entries(S).map(([a,[k,m]])=>[a,+k.toFixed(2),m]).sort((x,y)=>x[1]-y[1]))})()`;
