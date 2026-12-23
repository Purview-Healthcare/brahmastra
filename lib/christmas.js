/* The Christmas login page (owner, 22 Dec 2026): a tree with a messy pile of gifts, small gifts on the box, and snow that
   lands and stays on the ground, the box, the gifts and the branches. Santa's sleigh keeps crossing the sky on different paths. app.jsx loads this file on the sign-in page only, from
   1 Dec to 6 Jan (santaSeason). Everything is drawn here, no pictures are loaded, and clicks pass through it.
     const stop = BrahmaChristmas.mount(sceneEl, topEl)   sceneEl: behind the box; topEl: inside the box's card, on its top edge
   The tree is drawn twice (without and with snow) as still pictures that fade over, so an open sign-in page stays light. */
window.BrahmaChristmas = (() => {
"use strict";
const SNOW_SECS = 10.5, FLAKES = 460, PILE = 50, CAP = 11;
let seed = 11, snow = false;
const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, f = (n) => n.toFixed(1);
/* ---------- the drawings (SVG text) ---------- */
const defs=`<defs>
<radialGradient id="cR" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ff9a8f"/><stop offset=".35" stop-color="#e03a34"/><stop offset="1" stop-color="#8d1016"/></radialGradient>
<radialGradient id="cG" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff4c4"/><stop offset=".4" stop-color="#f0bf3e"/><stop offset="1" stop-color="#a56f0c"/></radialGradient>
<radialGradient id="cT" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#c9fbf0"/><stop offset=".4" stop-color="#2bc4ab"/><stop offset="1" stop-color="#0c6f64"/></radialGradient>
<linearGradient id="cB" x1="0" x2="1"><stop offset="0" stop-color="#c98f17"/><stop offset=".35" stop-color="#ffe48a"/><stop offset=".7" stop-color="#eab22e"/><stop offset="1" stop-color="#a56f0c"/></linearGradient>
<linearGradient id="cW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0524a"/><stop offset="1" stop-color="#b3171e"/></linearGradient>
<filter id="cS" x="-20%" y="-40%" width="140%" height="200%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0a1220" flood-opacity=".28"/></filter>
<filter id="cH" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="5"/></filter><filter id="cL" x="-30%" y="-300%" width="160%" height="700%"><feGaussianBlur stdDeviation="7 3"/></filter><filter id="cP" x="-30%" y="-60%" width="160%" height="200%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.3" flood-color="#0a1220" flood-opacity=".38"/></filter></defs>`;
const ball=(x,y,r,c)=>`<g><rect x="${x-2.2}" y="${y-r-3.5}" width="4.4" height="4.5" rx="1" fill="url(#cB)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${c})"/><ellipse cx="${f(x-r*.35)}" cy="${f(y-r*.42)}" rx="${f(r*.26)}" ry="${f(r*.16)}" fill="#fff" opacity=".75" transform="rotate(-35 ${f(x-r*.35)} ${f(y-r*.42)})"/></g>`;
const LC=['#ff5a4d','#ffd54a','#4fd8ff','#ff8ad8','#8dff9a'];
const g2=(x,y,w,h,a,c,dk,rb,p='',bx=.5,bow=1)=>{const X=-w/2,rx=X+w*bx;let pt='';
 if(p==='dots')for(let r=0;r*9+6<h;r++)for(let k=0;k*10+5+(r%2)*5<w-1;k++)pt+=`<circle cx="${f(X+k*10+5+(r%2)*5)}" cy="${f(-r*9-6)}" r="1.7" fill="#fff" opacity=".8"/>`;
 if(p==='stripes')for(let k=4;k<w-2;k+=9)pt+=`<rect x="${f(X+k)}" y="${-h}" width="3.4" height="${h}" fill="#fff" opacity=".42"/>`;
 if(p==='lines')for(let r=6;r<h-2;r+=8)pt+=`<path d="M${X} ${-r}l${w} -4" stroke="#fff" stroke-width="1.6" opacity=".5"/>`;
 const b=bow?`<g transform="translate(${f(rx)} ${-h}) rotate(${(R()-.5)*22}) scale(${Math.min(1,Math.max(.62,w/46)).toFixed(2)})"><path d="M0 0C-5 -12 -17 -13 -15 -5C-14 0 -5 1 0 0C5 -12 17 -13 15 -5C14 0 5 1 0 0Z" fill="${rb}" stroke="#0003" stroke-width=".9"/><path d="M-1 0L-9 9L-5 9.5L0 2L6 10L9 7L1 0Z" fill="${rb}" stroke="#0002" stroke-width=".7"/><circle r="3.2" cy="-1" fill="${rb}" stroke="#0004" stroke-width=".7"/></g>`:'';
 return `<g transform="translate(${x} ${y}) rotate(${a})" filter="url(#cP)"><rect x="${X}" y="${-h}" width="${w}" height="${h}" rx="2.5" fill="${c}"/>${pt}<rect x="${f(X+w*.74)}" y="${-h}" width="${f(w*.26)}" height="${h}" rx="2.5" fill="${dk}" opacity=".38"/><rect x="${f(rx-3.2)}" y="${-h}" width="6.4" height="${h}" fill="${rb}"/><rect x="${X}" y="${f(-h*.56)}" width="${w}" height="${w>40?5.5:4}" fill="${rb}" opacity="${p==='plain'?1:.0}"/><rect x="${X}" y="${-h}" width="${w}" height="${h}" rx="2.5" fill="none" stroke="${dk}" stroke-width=".8" opacity=".6"/>${snow?`<path d="M${X-1.5} ${-h+3}Q${X-2} ${-h-3.5} ${f(X+w*.2)} ${-h-4}Q${f(X+w*.5)} ${-h-6} ${f(X+w*.8)} ${-h-3.6}Q${X+w+2} ${-h-3} ${X+w+1.5} ${-h+3}Q${f(X+w*.85)} ${-h+5.5} ${f(X+w*.7)} ${-h+1.5}Q${f(X+w*.55)} ${-h+6} ${f(X+w*.38)} ${-h+1.5}Q${f(X+w*.2)} ${-h+6.5} ${X-1.5} ${-h+3}Z" fill="#fff" stroke="#c5d8e4" stroke-width=".6"/>`:""}${b}</g>`};
const red=['#d93a34','#7d0f14'],teal=['#2bb8a3','#0b5f56'],gold=['#f0bf3e','#a56f0c'],kraft=['#c99a66','#7a5227'],navy=['#2f5fa8','#16305c'],plum=['#a24b8f','#5a2050'],white=['#f4f1ea','#a89f8d'],green=['#2f9a58','#125a33'];
const pile=()=>[ // back to front
 g2(38,318,50,40,-5,...navy,'#ffe08a','dots'), g2(182,320,56,44,4,...kraft,'#c5222a','plain',.35), g2(112,316,52,34,2,...green,'#ffe08a','stripes'),
 g2(44,277,38,24,9,...gold,'#c5222a','lines',.6), g2(176,277,44,22,-11,...red,'#ffffff','dots',.45), g2(116,284,34,20,-14,...plum,'#ffe08a','plain'), g2(186,254,24,17,16,...teal,'#ffe08a',''),
 g2(4,330,40,28,-3,...white,'#d93a34','stripes',.4), g2(224,331,38,30,7,...teal,'#ffffff','lines',.55),
 g2(78,331,54,30,3,...red,'#ffe08a','plain',.4), g2(142,333,46,24,-4,...white,'#2bb8a3','dots',.62), g2(82,302,32,18,-12,...teal,'#ffffff','stripes'),
 g2(196,337,34,19,-9,...gold,'#c5222a',''), g2(16,304,27,17,13,...red,'#ffe08a','lines'), g2(112,340,30,15,8,...navy,'#ffffff','stripes',.5), g2(250,336,24,16,-22,...plum,'#ffe08a','dots')].join('');
function tree_(){ // 230 x 340, centre x=115, foot y=322
 let body='',nd='';const T=[[226,300,98],[166,246,80],[108,190,61],[52,134,42]];
 for(const [y0,y1,hw] of T){
  const edge=[];const n=7;for(let k=0;k<=n;k++){const u=-1+2*k/n;edge.push([115+u*hw,y1-Math.abs(u)*Math.abs(u)*10])}
  let d=`M115 ${y0-14}Q${115+hw*.42} ${y0+(y1-y0)*.62} ${f(edge[n][0])} ${f(edge[n][1])}`;for(let k=n-1;k>=0;k--){const a=edge[k+1],b=edge[k];d+=`Q${f((a[0]+b[0])/2)} ${f(Math.max(a[1],b[1])+11)} ${f(b[0])} ${f(b[1])}`}d+=`Q${115-hw*.42} ${y0+(y1-y0)*.62} 115 ${y0-14}Z`;
  let q='';for(let k=0;k<hw*9;k++){const v=Math.pow(R(),.75),y=y0-8+(y1-y0+8)*v,half=hw*Math.pow(v,1.25)*.97,u=R()*2-1,x=115+u*half,l=7+R()*8,a=Math.PI/2-u*.95+(R()-.5)*.7;
   const c=['#0f4f2d','#17683a','#1f8048','#2f9a58','#49b36f'][Math.min(4,Math.floor(R()*3+(u<0?1.4:0)+(1-v)*.7))];q+=`<path d="M${f(x)} ${f(y)}l${f(Math.cos(a)*l)} ${f(Math.sin(a)*l)}" stroke="${c}"/>`}
  body+=`<g filter="url(#cS)"><path d="${d}" fill="#125a33"/><g stroke-width="1.5" stroke-linecap="round">${q}</g></g>`}
 const D=!snow?"":[[36,291,11],[66,293,9],[165,292,10],[196,290,12],[53,239,10],[90,241,8],[176,238,11],[147,242,8],[71,185,9],[154,185,10],[113,190,7],[85,130,8],[143,129,8]].map(([x,y,r],i)=>`<g opacity=".95" fill="#fff" transform="translate(${x} ${y-2}) rotate(${f((x-115)*.24)})"><ellipse rx="${r}" ry="2.5"/><ellipse cx="${-r*.25}" cy="-1.6" rx="${f(r*.55)}" ry="2.2"/><ellipse cx="${f(r*.45)}" cy="1.4" rx="${f(r*.4)}" ry="2"/></g>`).join('');
 const B=[[60,280,7.5,'cR'],[104,291,7.5,'cG'],[150,283,7.5,'cT'],[186,284,6.5,'cR'],[78,232,7,'cG'],[122,238,7,'cR'],[161,229,6.5,'cG'],[92,178,6.5,'cT'],[137,181,6.5,'cR'],[104,126,5.5,'cG'],[128,124,5,'cT']].map(b=>ball(...b)).join('');

 let st='';for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5,r=k%2?6.6:15.5;st+=(k?'L':'M')+f(115+Math.cos(a)*r)+' '+f(32+Math.sin(a)*r)}st+='Z';
 return `<g><g filter="url(#cL)"><ellipse cx="136" cy="331" rx="150" ry="9" fill="#14304f" opacity=".42"/><ellipse cx="118" cy="329" rx="112" ry="5" fill="#0a1a30" opacity=".5"/></g><rect x="104" y="292" width="22" height="32" rx="3" fill="#7a4a23"/><rect x="104" y="292" width="8" height="32" rx="3" fill="#9a6433"/>${body}${D}${B}<path d="${st}" fill="url(#cG)" stroke="#a56f0c" stroke-width=".8" stroke-linejoin="round"/>
 ${pile()}</g>`}
const top=()=>`${g2(26,65,40,30,-3,...teal,'#ffffff','dots',.4)}${g2(68,66,38,22,4,...red,'#ffe08a','plain',.6)}${g2(34,36,30,17,11,...gold,'#c5222a','lines')}${g2(66,45,24,15,-13,...navy,'#ffe08a','stripes')}${g2(94,67,20,14,17,...plum,'#ffe08a','')}`;
const light=(x,y,i)=>`<g class="xm-tw" style="animation-delay:${(i*0.37%1.6).toFixed(2)}s"><circle cx="${x}" cy="${y}" r="11" fill="url(#xmL${i%5})"/><circle cx="${x}" cy="${y}" r="2.9" fill="${LC[i%5]}"/><circle cx="${f(x-.8)}" cy="${f(y-.9)}" r=".9" fill="#fff"/></g>`;
const LIGHTS=()=>[[40,287],[82,266],[127,265],[168,263],[196,276],[62,226],[101,212],[143,210],[172,238],[76,184],[115,160],[151,172],[98,146],[120,104],[90,125],[137,136],[114,76]].map(([x,y],i)=>light(x,y,i)).join('');
const VB = [-60, 0, 350, 356];   // the tree picture's box in drawing units (the foot of the tree is near y 330)
const pic = (body, vb) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(" ")}" width="${vb[2] * 2}" height="${vb[3] * 2}">${defs}${body}</svg>`);
const twice = (draw, vb) => [false, true].map((on) => { seed = 11; snow = on; return pic(draw(), vb); });
const imgs = ([a, b]) => `<img alt="" src="${a}"><img alt="" class="xm-snowed" src="${b}">`;
const lightsSvg = () => `<svg viewBox="${VB.join(" ")}"><defs>${LC.concat("#ffd54a").map((c, i) => `<radialGradient id="xmL${i}"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("")}</defs>${LIGHTS()}<circle class="xm-tw" cx="115" cy="32" r="32" fill="url(#xmL5)"/></svg>`;
/* ---------- snow that looks real: a bumpy field in perspective, lit from the upper left, hazy far away ---------- */
const hs=(x,y)=>{let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
 const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,u=a*a*a*(a*(a*6-15)+10),v=b*b*b*(b*(b*6-15)+10);return(hs(i,j)*(1-u)+hs(i+1,j)*u)*(1-v)+(hs(i,j+1)*(1-u)+hs(i+1,j+1)*u)*v};
 const ht=(x,y,o,g=.47)=>{let s=0,a=1,f=1;for(let k=0;k<o;k++){s+=a*vn(x*f+k*17.3,y*f+k*9.1);a*=g;f*=2.07}return s};
 const PAL={light:[[150,178,206],[217,229,240],[255,255,255]],navy:[[32,58,92],[116,150,184],[226,239,250]],gold:[[38,46,60],[126,138,156],[232,238,246]]};

const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
let grain = null;
function field(W, H, th, near) {   // worked out at half size, then drawn up with fine grain on top (a quarter of the work)
  const w = Math.ceil(W / 2), h = Math.ceil(H / 2), c = canvas(w, h), g = c.getContext("2d"), im = g.createImageData(w, h), d = im.data, P = PAL[th], e = .05;
  for (let i = 0; i < w; i++) {
    const x = i * 2, top = near ? -1 : H * .3 * ht(x / 420 + 3, 1.7, 3) * .62;
    for (let j = Math.max(0, Math.floor(top / 2)); j < h; j++) {
      const y = j * 2, q = Math.max(0, (y - top) / (H - top)), z = near ? 1 / (q * .55 + .62) : 1 / (q * .95 + .14);
      const u = (x - W / 2) * z / (near ? 150 : 118) + (near ? 40 : 0), v = z * (near ? 4.2 : 2.5) + (near ? 11 : 0), o = near ? 4 : 3, G = near ? .3 : .26, U = u * .62, V = v * .72;
      const hx = ht(U - e, V, o, G) - ht(U + e, V, o, G), hy = ht(U, V + e, o, G) - ht(U, V - e, o, G), far = Math.min(1, 1.5 / z);
      let s = .7 + (-hx * 1.35 + hy * 1.15) * (near ? 1.25 : .35 + .75 * far) + (ht(u * .3 + 5, v * .3, 2) - .72) * .22;
      s = Math.max(0, Math.min(1, s > .7 ? .7 + (s - .7) * .8 : s));
      const A = s < .5 ? P[0] : P[1], B = s < .5 ? P[1] : P[2], k = s < .5 ? s * 2 : s * 2 - 1, n = (j * w + i) * 4;
      for (let m = 0; m < 3; m++) d[n + m] = A[m] + (B[m] - A[m]) * k;
      d[n + 3] = near ? 255 : 255 * Math.min(1, Math.max(0, Math.min((y - top + 1) / 2.2, .25 + q * 3.4)));
    }
  }
  g.putImageData(im, 0, 0);
  if (!grain) { grain = canvas(256, 256); const gg = grain.getContext("2d"), gi = gg.createImageData(256, 256); for (let n = 0; n < 65536; n++) { const r = hs(n & 255, n >> 8), t = hs(n >> 8, (n & 255) + 999) > .9985; gi.data.set(t ? [255, 255, 255, 230] : r > .5 ? [255, 255, 255, (r - .5) * 26] : [20, 40, 70, (.5 - r) * 26], n * 4); } gg.putImageData(gi, 0, 0); }
  const out = canvas(W, H), og = out.getContext("2d");
  og.imageSmoothingQuality = "high"; og.drawImage(c, 0, 0, w * 2, h * 2); og.globalCompositeOperation = "source-atop"; og.fillStyle = og.createPattern(grain, "repeat"); og.fillRect(0, 0, W, H);
  return out;
}
/* ---------- Santa's sleigh and two reindeer, facing right (owner, 22 Dec 2026) ---------- */
const sleighSvg = (() => {
const defs=`<defs><linearGradient id="slR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef4b43"/><stop offset="1" stop-color="#a3121b"/></linearGradient><linearGradient id="slG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe89a"/><stop offset=".5" stop-color="#e9b437"/><stop offset="1" stop-color="#a86f0d"/></linearGradient><linearGradient id="slD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b07a45"/><stop offset="1" stop-color="#7a4c25"/></linearGradient><linearGradient id="slS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b98149"/><stop offset="1" stop-color="#7c4d22"/></linearGradient><radialGradient id="slN"><stop offset="0" stop-color="#ff5a4d" stop-opacity=".9"/><stop offset="1" stop-color="#ff5a4d" stop-opacity="0"/></radialGradient><radialGradient id="slK"><stop offset="0" stop-color="#ffe9a6"/><stop offset=".35" stop-color="#ffd54a" stop-opacity=".7"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></radialGradient></defs>`;
const leg=(x,y,cls,dk,front)=>`<g class="${cls}" style="transform-box:view-box;transform-origin:${x}px ${y}px"><path d="M${x-5} ${y-4}Q${x-5} ${y+12} ${x-2.6} ${y+19}L${x-(front?-5:7)} ${y+34}L${x-(front?-9:3.4)} ${y+34}L${x+2.6} ${y+19}Q${x+6} ${y+8} ${x+6} ${y-4}Z" fill="${dk?'#69401e':'url(#slD)'}"/><path d="M${x-(front?-4.6:7.4)} ${y+32.5}h5l1 5.5h-7z" fill="#33200f"/></g>`;
// one reindeer, body centre near 60,78
const deer=(tx,ty,red,i)=>`<g transform="translate(${tx} ${ty})"><g class="sl-bob" style="animation-delay:${-i*.27}s">
${leg(36,86,'sl-b2',1,0)}${leg(82,86,'sl-f2',1,1)}
<path d="M23 70Q14 62 16 56Q24 58 28 66Z" fill="#f3e6d2"/>
<path d="M24 78C22 62 40 58 58 61C72 63 80 58 86 47C90 38 92 34 97 32L108 42C104 54 100 74 92 86C82 97 62 92 48 93C34 95 25 90 24 78Z" fill="url(#slD)"/>
<path d="M97 58C98 70 94 82 88 88C82 92 74 92 70 90C82 84 90 72 97 58Z" fill="#ecd9bd" opacity=".85"/>
<path d="M92 26C98 17 109 17 114 23C119 27 127 31 130 35C132 40 127 44 121 43.5C113 44 106 48 100 45C92 41 88 33 92 26Z" fill="url(#slD)"/><path d="M118 34C124 32 130 34 130.5 37C131 41.5 126 43.8 121 43.5C116 43 114 37 118 34Z" fill="#ecd9bd"/>
<path d="M96 24Q84 14 80 19Q83 28 95 29Z" fill="#8a5a2f"/><path d="M94 24Q87 18 83 20Q86 26 94 27Z" fill="#e3b99a"/>
<g fill="none" stroke="#d9b483" stroke-linecap="round" stroke-width="3.2"><path d="M99 20C95 10 88 6 86 -4M93.5 9Q86 9 82 4M88 2Q92 -4 92 -9"/><path d="M104 19C104 9 100 4 101 -6M102.5 6Q110 4 112 -2M101 -1Q97 -7 97 -11"/></g>
<circle cx="110" cy="28" r="2.3" fill="#23150a"/><circle cx="110.700" cy="27.3" r=".8" fill="#fff"/>
${red?'<circle cx="130" cy="36" r="13" fill="url(#slN)"/><circle cx="129.6" cy="36" r="4.3" fill="#ff3b30"/><circle cx="128.3" cy="34.6" r="1.3" fill="#ffd0cb"/>':'<ellipse cx="129.5" cy="36" rx="3" ry="2.6" fill="#23150a"/>'}
<path d="M84 50Q94 58 103 56" stroke="#c5222a" stroke-width="5" fill="none"/><path d="M84 50Q94 58 103 56" stroke="#ffd766" stroke-width="1" fill="none"/>${[[88,55],[94,58.5],[100,59]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.3" fill="url(#slG)" stroke="#a86f0d" stroke-width=".4"/>`).join('')}
<path d="M55 60Q60 78 57 93" stroke="#c5222a" stroke-width="5.5" fill="none"/><path d="M55 60Q60 78 57 93" stroke="#ffd766" stroke-width="1" fill="none"/>
${leg(42,87,'sl-b1',0,0)}${leg(88,85,'sl-f1',0,1)}</g></g>`;
const box=(x,y,w,h,a,c,r)=>`<g transform="translate(${x} ${y}) rotate(${a})"><rect x="${-w/2}" y="${-h}" width="${w}" height="${h}" rx="2" fill="${c}"/><rect x="-2" y="${-h}" width="4" height="${h}" fill="${r}"/><path d="M0 ${-h}C-3 ${-h-8} -11 ${-h-8} -9 ${-h-3}C-8 ${-h} -3 ${-h} 0 ${-h}C3 ${-h-8} 11 ${-h-8} 9 ${-h-3}C8 ${-h} 3 ${-h} 0 ${-h}Z" fill="${r}"/></g>`;
const sleigh=`<g class="sl-bob" style="animation-delay:-.4s">
<path d="M22 92C10 84 12 62 28 58C44 56 52 70 50 84" fill="url(#slS)"/>
<g>${box(37,66,22,17,-14,'#2bb8a3','#fff')}${box(58,62,20,20,9,'#f0bf3e','#c5222a')}</g>
<path d="M14 98C4 74 20 52 42 54C62 54 74 68 74 98Z" fill="url(#slS)" stroke="#5e3917" stroke-width="1"/><path d="M28 66Q24 78 28 92M46 60Q44 78 48 94" stroke="#5e3917" stroke-width="1.2" fill="none" opacity=".55"/>
<path d="M84 104C78 78 84 58 104 56C124 56 132 78 128 104Z" fill="url(#slR)"/><path d="M100 57Q104 80 102 104" stroke="#fff" stroke-width="7" opacity=".95"/><rect x="82" y="87" width="47" height="7.5" fill="#23150a"/><rect x="99" y="85.5" width="11" height="10.5" rx="2" fill="none" stroke="url(#slG)" stroke-width="2.6"/>
<g><circle cx="107" cy="42" r="15" fill="#f3c5a0"/><path d="M92 42C90 62 100 74 112 72C124 70 126 56 122 45C118 50 108 50 104 45C100 48 95 47 92 42Z" fill="#fff"/><path d="M104 47Q110 43 114 47Q119 44 123 48Q118 53 113.5 50Q108 54 104 47Z" fill="#f4f1ea" stroke="#d9d4c8" stroke-width=".6"/><circle cx="119" cy="43" r="3.3" fill="#ee9c86"/><circle cx="113" cy="37.5" r="1.8" fill="#23150a"/><path d="M109.5 33.5Q113 31 116 33" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<path d="M92 32C92 14 112 10 122 27L121 32Z" fill="url(#slR)"/><g class="sl-tip"><path d="M98 20C88 12 74 16 68 26C78 24 88 26 96 31Z" fill="#c5222a"/><circle cx="68" cy="27" r="5.5" fill="#fff"/></g><rect x="89" y="27" width="36" height="8.5" rx="4.2" fill="#fff"/></g>
<g class="sl-wave"><path d="M94 70L86 44L97 41L106 66Z" fill="#d42f2c"/><rect x="83.5" y="36" width="15" height="7.5" rx="3.5" transform="rotate(-15 91 40)" fill="#fff"/><path d="M84 36C81 26 88 22 93 25C98 27 97 33 95 36Z" fill="#23462f"/></g>
<path d="M112 70Q132 76 146 74L147 83Q128 88 110 82Z" fill="#d42f2c"/><circle cx="149" cy="78.5" r="6" fill="#23462f"/><rect x="138" y="72.5" width="7" height="12.5" rx="3" fill="#fff"/>
<path d="M4 78C4 98 16 122 44 124L128 124C158 124 172 106 170 84C168 70 152 70 153 82C154 92 146 98 134 98L76 98C56 98 52 92 44 80C34 64 6 58 4 78Z" fill="url(#slR)" stroke="#7d0f14" stroke-width="1"/><path d="M4 78C6 62 34 64 44 80C52 92 56 98 76 98L134 98C146 98 154 92 153 82C152 70 168 70 170 84" fill="none" stroke="url(#slG)" stroke-width="4.5" stroke-linecap="round"/><path d="M24 98Q40 114 62 114L128 114Q148 113 156 100" stroke="#ffd766" stroke-width="1.6" fill="none"/><path d="M88 100l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.400-4.5 2.400.9-5-3.6-3.5 5-.7z" fill="#ffe08a"/>
<path d="M44 124L38 138M84 124V138M126 124L130 138" stroke="url(#slG)" stroke-width="4"/><path d="M10 132Q14 139 26 139L158 139C178 139 186 126 180 116C176 110 168 113 170 119" fill="none" stroke="#d79f28" stroke-width="4.5" stroke-linecap="round"/></g>`;
const reins=`<g fill="none" stroke="#7a3b16" stroke-width="1.8"><path d="M149 78Q200 92 262 74"/><path d="M158 100Q210 116 262 86"/></g><g fill="none" stroke="#7a3b16" stroke-width="1.8"><path d="M262 74Q330 84 384 62"/><path d="M262 86Q330 104 386 74"/></g>`;
let k=3;const R=()=>(k=k*16807%2147483647)/2147483647;
const trail=()=>Array.from({length:34},(_,i)=>{const u=R(),x=2-u*250,y=112+(R()-.5)*(26+u*46)+u*18,r=(1-u*.6)*(4+R()*7);return`<circle class="sl-tw" style="animation-delay:${-(R()*1.4).toFixed(2)}s" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="url(#slK)"/>${i%3?'':`<path class="sl-tw" style="animation-delay:${-(R()*1.4).toFixed(2)}s" transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${(r/9).toFixed(2)})" d="M0 -10L2 -2L10 0L2 2L0 10L-2 2L-10 0L-2 -2Z" fill="#fff3c4"/>`}`}).join('');
const svg=w=>`<svg class="sl" viewBox="0 0 520 150" width="${w}" height="${w*150/520}">${defs}${trail()}${deer(368,-2,1,2)}${deer(236,10,0,1)}<g transform="translate(0 6)">${reins}</g>${sleigh}</svg>`;
return svg;
})();
/* ---------- the page ---------- */
const TINT = { light: ["#ffffff", "#c9dcea", "rgba(120,155,190,.55)"], navy: ["#f2f8fd", "#8fb0cc", "rgba(10,28,52,.6)"], gold: ["#f6f8fb", "#98a2b0", "rgba(4,6,10,.65)"] };
const bell = (x, m, w) => Math.exp(-((x - m) ** 2) / (2 * w * w));
function crystal(g, r) {
  g.beginPath();
  for (let k = 0; k < 6; k++) { const c = Math.cos(k * Math.PI / 3), s = Math.sin(k * Math.PI / 3), at = (u, w) => [c * u - s * w, s * u + c * w];
    g.moveTo(0, 0); g.lineTo(...at(r, 0)); for (const [u, l] of [[.45, .24], [.72, .2]]) { g.moveTo(...at(r * (u + l), r * l)); g.lineTo(...at(r * u, 0)); g.lineTo(...at(r * (u + l), -r * l)); } }
  g.stroke();
}
function mount(scene, topEl) {
  const card = topEl.parentElement, still = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const GROUND_H = 230, NEAR_H = 170;
  let W, H, th, d, tex, G, C, flakes, raf = 0, last = 0, t = 0, tree = null, alive = true, timer = 0, drawn = -1;
  scene.innerHTML = `<div class="xm-tree">${imgs(twice(tree_, VB))}${lightsSvg()}</div>`;
  topEl.innerHTML = `<div class="xm-hop">${imgs(twice(top, [-4, -6, 116, 76]))}</div>`;
  const treeEl = scene.firstChild, capCv = canvas(1, 1), cv = canvas(1, 1); let bg = null;
  capCv.className = "xm-cap"; topEl.prepend(capCv); cv.className = "xm-front"; scene.append(cv);
  if (still) { scene.classList.add("xm-still"); topEl.classList.add("xm-still"); }
  const base = (x) => H - 20 - 7 * Math.sin(x / 170) - 5 * Math.sin(x / 71 + 1);
  // heaps at the left, on both sides of the gifts and a little by the box
  const goal = (x) => PILE * (.62 + 1.25 * bell(x, W * .05, 150) + .35 * bell(x, W / 2 - 190, 120) + (tree ? 1.05 * bell(x, tree.l - 20, 85) + .75 * bell(x, tree.r + 20, 70) : .9 * bell(x, W * .93, 130)));
  const add = (A, i0, amp, sig) => { const s = sig / 4; for (let i = Math.max(0, Math.floor(i0 - 3 * s)); i <= Math.min(A.length - 1, i0 + 3 * s); i++) A[i] += amp * Math.exp(-((i - i0) ** 2) / (2 * s * s)); };
  const flakesFor = () => Math.round(FLAKES * Math.min(1.3, Math.max(.3, W / 1440)));
  // a flake that landed comes again from the top, so the snow never stops while the page is open (owner, 2.237.0). One round is longer than the longest fall.
  const ROUND = SNOW_SECS + 4, again = (s) => { s.born += ROUND; s.y = -20; s.x = Math.random(); s.on = Math.random() < .55; };
  const drift = canvas(1, 1), DRIFT_H = 260;   // the snow on the ground is kept as a picture: it is drawn again only while it grows
  function layout(first) {
    drawn = -1;
    W = window.innerWidth; H = window.innerHeight; d = Math.min(1.5, window.devicePixelRatio || 1);
    th = document.documentElement.getAttribute("data-theme") || "light"; if (!TINT[th]) th = "light";
    // the tree stands to the right of the box and is made smaller to fit; no room (a phone, a narrow window): no tree
    const k = Math.min(1.25, (W / 2 - 250) / 440, H * .64 / 340 / 1.47);
    tree = k >= .42 ? { k } : null; treeEl.style.display = tree ? "" : "none";
    if (tree) { const u = 1.47 * k, left = W / 2 + 292 * Math.min(1, k + .06) + VB[0] * u + (k < 1 ? 26 * (1 - k) : 0); treeEl.style.cssText = `left:${left}px;bottom:${44 - (VB[1] + VB[3] - 340) * u}px;width:${VB[2] * u}px;height:${VB[3] * u}px`; tree.l = left - VB[0] * u - 14 * u; tree.r = left - VB[0] * u + 262 * u; }
    const nb = field(W, GROUND_H, th, false); nb.className = "xm-ground"; if (bg) bg.replaceWith(nb); else scene.prepend(nb); bg = nb;
    tex = field(W, NEAR_H, th, true);
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.width = W + "px"; cv.style.height = H + "px";
    const cw = card.offsetWidth; capCv.width = Math.round((cw + 12) * d); capCv.height = Math.round(34 * d); capCv.style.width = cw + 12 + "px";
    topEl.classList.toggle("xm-small", cw < 420);
    const done = first ? 0 : Math.min(1, t / 19);
    G = new Float32Array(Math.ceil(W / 4) + 1).map((_, i) => (still ? 1 : done) * goal(i * 4) * .95);
    C = new Float32Array(Math.ceil(cw / 4) + 1).map(() => (still ? 1 : done) * CAP * .8);
    if (first || !flakes) flakes = still ? [] : Array.from({ length: flakesFor() }, () => { const z = Math.pow(Math.random(), 1.5), m = Math.random;
      const v = .1 + z * .065 + m() * .025, born = m() * ROUND - 4;   // slow and calm (owner, 2.234.0: it was too fast); some are in the air already
      return { x: m(), y: -20 + v * H * Math.max(0, -born), born, r: 2 + z * 11, v, sway: 8 + m() * 22, sp: .35 + m() * .6, ph: m() * 6.28, rot: (m() - .5) * .9, a: .65 + z * .35, c: Math.floor(m() * 3), on: m() < .55 }; }).sort((a, b) => a.r - b.r);
  }
  function paint(dt) {
    t += dt;
    const g = cv.getContext("2d"), p = TINT[th], cols = th === "light" ? ["#3FB4DA", "#6CC9E8", "#8FB9D6"] : ["#FFFFFF", "#DDF3FF", "#BFE6FF"], N = Math.max(1, flakes.length), b = card.getBoundingClientRect();
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = "round";
    for (const s of flakes) {
      if (t < s.born) continue;
      const a = t - s.born, x = s.x * (W + 40) - 20 + Math.sin(a * s.sp * 2 + s.ph) * s.sway; s.y += s.v * H * dt;
      if (s.on && x > b.left + 4 && x < b.right - 4) { const i = Math.round((x - b.left) / 4); if (s.y >= b.top - C[i] && s.y < b.top + 30) { again(s); add(C, i, CAP * W / (N * .55 * 22 * 2.5) * 1.7 * Math.max(0, .9 - C[i] / CAP), 22); continue; } }
      const gi = Math.min(G.length - 1, Math.max(0, Math.round(x / 4)));
      if (s.y >= base(x) - G[gi]) { again(s); const go = goal(x); add(G, gi, W / (N * .85 * 40 * 2.507) * (.6 + s.r / 12) * Math.max(0, 1.9 * (1 - G[gi] / go) + .02) * go, 40); continue; }
      g.save(); g.translate(x, s.y); g.rotate(s.ph + a * s.rot); g.globalAlpha = s.a * Math.min(1, t / .8);
      if (s.r < 4.5) { g.fillStyle = cols[s.c]; g.beginPath(); g.arc(0, 0, s.r * .8, 0, 6.3); g.fill(); } else { g.lineWidth = Math.max(1.1, s.r * .13); g.strokeStyle = cols[s.c]; crystal(g, s.r); }
      g.restore();
    }
    if (drawn < 0 || (t < 60 && t - drawn > .12)) { drawn = t; pile(p); }
    g.drawImage(drift, 0, H - DRIFT_H, W, DRIFT_H);
    return !still;
  }
  function pile(p) {
    drift.width = Math.round(W * d); drift.height = Math.round(DRIFT_H * d);
    const g = drift.getContext("2d"); g.setTransform(d, 0, 0, d, 0, -(H - DRIFT_H) * d);
    // the drift in front: a soft shadow on what is behind it, the snow, then a lit soft crest
    const line = () => { for (let i = 0; i < G.length; i++) { const x = i * 4; g.lineTo(x, base(x) - G[i] + (ht(x / 9, 3, 2) - .7) * 2.2); } };
    const shape = () => { g.beginPath(); g.moveTo(-9, H + 9); line(); g.lineTo(W + 9, H + 9); g.closePath(); };
    g.save(); shape(); g.shadowColor = p[2]; g.shadowBlur = 9 * d; g.shadowOffsetY = -2 * d; g.fillStyle = p[0]; g.fill(); g.restore();
    g.save(); shape(); g.clip(); g.drawImage(tex, 0, H - NEAR_H); g.lineJoin = "round"; g.strokeStyle = p[0];
    for (const [lw, al] of [[26, .1], [16, .16], [8, .28], [3, .5]]) { g.globalAlpha = al; g.lineWidth = lw; g.beginPath(); line(); g.stroke(); } g.restore();
    // the snow on the box, on its own small canvas so it moves with the box
    const c = capCv.getContext("2d"), top_ = 28, grd = c.createLinearGradient(0, top_ - 14, 0, top_ + 3), last_ = C.length - 1;
    grd.addColorStop(0, p[0]); grd.addColorStop(.55, p[0]); grd.addColorStop(1, p[1]);
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, 60); c.shadowColor = p[2]; c.shadowBlur = 3 * d; c.beginPath(); c.moveTo(6, top_ + 2);
    for (let i = 0; i <= last_; i++) { const e = Math.min(1, Math.min(i, last_ - i) / 5); c.lineTo(6 + Math.min(i * 4, card.offsetWidth), top_ + 1 - C[i] * Math.sqrt(e) + (ht(i * 4 / 7, 8, 2) - .7) * Math.min(1.4, C[i] * .2)); }
    c.lineTo(6 + card.offsetWidth, top_ + 2); c.fillStyle = grd; if (t > .5 || still) c.fill();
  }
  const loop = (now) => { if (!alive) return; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; raf = paint(dt) ? requestAnimationFrame(loop) : 0; };
  const redo = () => { clearTimeout(timer); timer = setTimeout(() => { if (!alive) return; layout(false); if (!raf) paint(0); }, 150); };
  // a phone's keyboard only changes the height: leave the picture alone then
  const onResize = () => { if (window.innerWidth !== W || W > 700) redo(); };
  // Santa keeps crossing while the page is open, each time on another path (owner, 22 Dec 2026), behind the box.
  // He turns back about 1 second after he is out of sight, from the side where he left (owner, 2.239.0: the wait was too long)
  let flyer = 0, order = [];
  // each path: size, and the points it goes through as [part of the width, part of the height; "sky" = the space above the box]
  const PATHS = {
    over: () => ({ k: 1, at: [[-.3, .2], [.1, .13], [.5, "sky"], [.9, .1], [1.3, .19]] }),                                  // left to right, over the box
    dive: () => ({ k: .9, at: [[1.3, .06], [.92, .1], [.5, "sky"], [.2, .24], [.02, .3], [-.3, .2]] }),                      // right to left, dips on the left
    far: () => ({ k: .45, at: [[-.15, .1], [.2, .05], [.5, .08], [.8, .04], [1.15, .09]] }),                                // small and far away
    climb: () => ({ k: .85, at: [[-.28, .66], [.06, .5], [.24, .25], [.5, "sky"], [.85, .07], [1.28, -.06]] }),             // up from the low left
    loop: () => { const r = .13, cx = .17, cy = .34, a = W / H, at = [[1.2, .13], [.8, .07], [.5, "sky"], [.3, .13]]; for (let n = 0; n <= 8; n++) { const q = -Math.PI / 2 - n * Math.PI / 4; at.push([cx + Math.cos(q) * r / a, cy + Math.sin(q) * r]); } return { k: .6, at: at.concat([[-.02, .17], [-.2, .12]]) }; },   // a loop in the sky
    back: () => ({ k: 1, at: PATHS.over().at.map(([x, y]) => [1 - x, y]) }),                                                // right to left, over the box
  };
  const TO_LEFT = ["dive", "loop", "back"], TO_RIGHT = ["over", "climb", "far"], mix = (a) => a.slice().sort(() => Math.random() - .5);
  function fly(name) {
    if (still || !cv.animate || !alive) return;
    if (!name) { if (!order.length) { const l = mix(TO_LEFT), r = mix(TO_RIGHT); order = l.flatMap((n, i) => [n, r[i]]); } name = order.shift(); }
    const { k, at } = PATHS[name](), w = Math.max(k < .5 ? 130 : 230, Math.min(430, W * .34) * k), h = w * 150 / 520, top = card.parentElement.getBoundingClientRect().top;
    const sky = Math.max(h * .62, Math.min(top - h * .62, H * .115)), pts = at.map(([x, y]) => [x * W, y === "sky" ? sky : y * H]);
    // a smooth curve through the points, walked at an even speed
    const c = []; for (let n = 0; n < pts.length - 1; n++) { const a = pts[Math.max(0, n - 1)], b = pts[n], e = pts[n + 1], z = pts[Math.min(pts.length - 1, n + 2)];
      for (let m = 0; m < 24; m++) { const u = m / 24; c.push([0, 1].map((q) => .5 * (2 * b[q] + (e[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * e[q] - z[q]) * u * u + (3 * b[q] - a[q] - 3 * e[q] + z[q]) * u * u * u))); } }
    c.push(pts[pts.length - 1]);
    const len = [0]; for (let n = 1; n < c.length; n++) len.push(len[n - 1] + Math.hypot(c[n][0] - c[n - 1][0], c[n][1] - c[n - 1][1]));
    // only the part that can be seen, so no time is lost outside the screen
    const seen = c.map(([x]) => x > -w * .5 && x < W + w * .5), from0 = Math.max(0, seen.indexOf(true) - 1), start = len[from0], all = len[Math.min(c.length - 1, seen.lastIndexOf(true) + 1)] - start;
    const left = pts[0][0] > W / 2; let turn = null, from = from0;
    const steps = Array.from({ length: 91 }, (_, n) => {
      const d_ = start + all * n / 90; while (from < c.length - 2 && len[from + 1] < d_) from++;
      const u = (d_ - len[from]) / Math.max(1, len[from + 1] - len[from]), a = c[from], b = c[from + 1]; let g = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI - (left ? 180 : 0);
      if (turn === null) turn = g > 180 ? g - 360 : g < -180 ? g + 360 : g; else { g += Math.round((turn - g) / 360) * 360; turn += (g - turn) * .7; }
      return { transform: `translate(${(a[0] + (b[0] - a[0]) * u - w / 2).toFixed(1)}px,${(a[1] + (b[1] - a[1]) * u - h / 2).toFixed(1)}px) rotate(${turn.toFixed(2)}deg)${left ? " scaleX(-1)" : ""}` };
    });
    const el = document.createElement("div"); el.className = "xm-fly"; el.style.width = w + "px"; el.style.height = h + "px"; el.innerHTML = sleighSvg(w); (k < .5 ? treeEl : cv).before(el);
    el.animate(steps, { duration: Math.max(6000, Math.min(16000, all / W * (k < .5 ? 9500 : 6300))), fill: "both" }).onfinish = () => { el.remove(); if (alive) flyer = setTimeout(fly, 400); };
  }
  const themes = new MutationObserver(redo);
  layout(true); flyer = setTimeout(() => fly("over"), 1200); last = performance.now(); paint(0); if (!still) raf = requestAnimationFrame(loop);
  window.addEventListener("resize", onResize); themes.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const stop = () => { alive = false; cancelAnimationFrame(raf); clearTimeout(timer); clearTimeout(flyer); window.removeEventListener("resize", onResize); themes.disconnect(); scene.textContent = ""; topEl.textContent = ""; };
  stop.fly = fly;   // for pictures and tests
  return stop;
}
return { mount };
})();
