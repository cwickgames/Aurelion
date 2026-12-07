// ================= AURELION — procedural art =================
const ART = (function(){
// ---------- painted asset registry ----------
const IMG={}; const LOADED={};
function asset(k){ return (typeof NT_ASSETS!=='undefined'&&NT_ASSETS[k])||null; }
function img(k){ const u=asset(k); if(!u) return null; let im=IMG[k];
  if(!im){ im=new Image(); im.onload=()=>{ LOADED[k]=true; for(const c in cache) delete cache[c]; }; im.src=u; IMG[k]=im; }
  return LOADED[k]?im:null; }
function preload(keys){ keys.forEach(img); }
function srand(seed){ let t=seed|0; return ()=>{ t=(t+0x6D2B79F5)|0; let x=Math.imul(t^t>>>15,t|1); x^=x+Math.imul(x^x>>>7,x|61); return ((x^x>>>14)>>>0)/4294967296; }; }
function hexToRgb(h){ const n=parseInt(h.slice(1),16); return [n>>16&255,n>>8&255,n&255]; }
function shade(h,f){ const [r,g,b]=hexToRgb(h); const m=v=>Math.max(0,Math.min(255,Math.round(f>0? v+(255-v)*f : v*(1+f)))); return `rgb(${m(r)},${m(g)},${m(b)})`; }
function rgba(h,a){ const [r,g,b]=hexToRgb(h); return `rgba(${r},${g},${b},${a})`; }

// ---------- PLANETS ----------
const PAL = {
  forge:[['#ff8a3d','#7a2e12','#ffd08a'],['#d9542b','#4a170c','#ffb36b'],['#c2763a','#3b220f','#f5c78a']],
  verdant:[['#3fb86b','#1d4f7a','#d8f5c8'],['#58c48a','#173b5e','#e9ffd8'],['#7ac24a','#2a5a32','#f0ffd0']],
  harmonic:[['#a77bff','#2d1a5e','#f0d8ff'],['#d47bff','#3e1858','#ffe0ff'],['#7b9bff','#1d2a66','#e0e8ff']],
  none:[['#8fa3b8','#2a3442','#e8eef5'],['#b8a48f','#3a2f25','#f5ece0'],['#6fc0c8','#183c44','#e0fbff']],
};
const cache={};
function planetSprite(pl, size, factionColor){
  const ck=pl.id+':'+size+':'+(factionColor||''); if(cache[ck]) return cache[ck];
  const c=document.createElement('canvas'); const S=Math.ceil(size*2.4); c.width=c.height=S; const g=c.getContext('2d');
  const R=srand(pl.seed||7); const cx=S/2, cy=S/2, r=size;
  let pal;
  if(pl.throne) pal=['#ffd76a','#6b3f0a','#fff3c4'];
  else if(pl.homeOf!==undefined && factionColor) pal=[factionColor, shade(factionColor,-0.75), '#ffffff'];
  else { const set=PAL[pl.trait||'none']; pal=set[Math.floor(R()*set.length)]; }
  // atmosphere glow
  // painted texture path
  const texKey = pl.throne?'planet_throne':pl.homeOf!==undefined?(R()<0.5?'planet_verdant':'planet_harmonic'):('planet_'+(pl.trait||'barren'));
  const tex=img(texKey);
  if(tex && pl.throne){ const s2=r*3.1; g.drawImage(tex,cx-s2/2*(tex.width/tex.height),cy-s2*0.55,s2*(tex.width/tex.height),s2); cache[ck]=c; return c; }
  if(tex){ const ag=g.createRadialGradient(cx,cy,r*0.9,cx,cy,r*1.2); ag.addColorStop(0,rgbaAny(factionColor||pal[0],0.5)); ag.addColorStop(1,rgbaAny(factionColor||pal[0],0)); g.fillStyle=ag; g.beginPath(); g.arc(cx,cy,r*1.2,0,7); g.fill();
    g.save(); g.beginPath(); g.arc(cx,cy,r,0,7); g.clip(); g.translate(cx,cy); g.rotate(R()*6.28);
    try{ g.filter=`hue-rotate(${Math.round(R()*70-35)}deg) saturate(${(0.85+R()*0.4).toFixed(2)})`; }catch(e){}
    g.drawImage(tex,-r*1.04,-r*1.04,r*2.08,r*2.08); try{ g.filter='none'; }catch(e){}
    g.setTransform(1,0,0,1,0,0);
    if(factionColor){ g.globalCompositeOperation='color'; g.fillStyle=rgbaAny(factionColor,0.55); g.fillRect(0,0,S,S); g.globalCompositeOperation='source-over'; }
    const sh2=g.createRadialGradient(cx-r*0.45,cy-r*0.45,r*0.2,cx,cy,r*1.1); sh2.addColorStop(0,'rgba(255,255,255,0.12)'); sh2.addColorStop(0.6,'rgba(0,0,0,0)'); sh2.addColorStop(1,'rgba(0,0,10,0.6)'); g.fillStyle=sh2; g.fillRect(0,0,S,S); g.restore();
    cache[ck]=c; return c; }
  const glow=g.createRadialGradient(cx,cy,r*0.9,cx,cy,r*1.18); glow.addColorStop(0,rgbaAny(pal[0],0.55)); glow.addColorStop(1,rgbaAny(pal[0],0));
  g.fillStyle=glow; g.beginPath(); g.arc(cx,cy,r*1.2,0,7); g.fill();
  g.save(); g.beginPath(); g.arc(cx,cy,r,0,7); g.clip();
  const base=g.createLinearGradient(cx-r,cy-r,cx+r,cy+r); base.addColorStop(0,pal[2]); base.addColorStop(0.35,pal[0]); base.addColorStop(1,pal[1]);
  g.fillStyle=base; g.fillRect(cx-r,cy-r,2*r,2*r);
  // bands / continents
  const kind = pl.throne?'bands':(pl.trait==='verdant'?'continents':pl.trait==='forge'?'craters':pl.trait==='harmonic'?'swirl':(R()<0.5?'bands':'craters'));
  if(kind==='bands'||kind==='swirl'){ for(let i=0;i<9;i++){ const y=cy-r+R()*2*r; const h=r*(0.05+R()*0.18); g.fillStyle=rgbaAny(R()<0.5?pal[2]:pal[1],0.18+R()*0.25);
      g.beginPath(); g.ellipse(cx,y,r*1.3,h,(kind==='swirl'?(R()-0.5)*0.6:0),0,7); g.fill(); } }
  if(kind==='continents'){ for(let i=0;i<7;i++){ const x=cx+(R()-0.5)*1.6*r, y=cy+(R()-0.5)*1.6*r; g.fillStyle=rgbaAny(i%2?pal[1]:pal[2],0.35);
      g.beginPath(); for(let a=0;a<6.3;a+=0.5){ const rr=r*(0.15+R()*0.25); g.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr*0.8);} g.closePath(); g.fill(); }
    for(let i=0;i<5;i++){ g.fillStyle='rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(cx+(R()-0.5)*1.6*r,cy+(R()-0.5)*1.6*r,r*(0.2+R()*0.3),r*0.06,R(),0,7); g.fill(); } }
  if(kind==='craters'){ for(let i=0;i<10;i++){ const x=cx+(R()-0.5)*1.8*r, y=cy+(R()-0.5)*1.8*r, rr=r*(0.05+R()*0.16);
      g.fillStyle=rgbaAny(pal[1],0.45); g.beginPath(); g.arc(x,y,rr,0,7); g.fill(); g.strokeStyle=rgbaAny(pal[2],0.3); g.lineWidth=1; g.beginPath(); g.arc(x-rr*0.15,y-rr*0.15,rr,3.6,5.6); g.stroke(); }
    if(pl.trait==='forge'){ g.strokeStyle='rgba(255,200,80,0.55)'; g.lineWidth=Math.max(1,r*0.04); for(let i=0;i<4;i++){ g.beginPath(); let x=cx+(R()-0.5)*r, y=cy+(R()-0.5)*r; g.moveTo(x,y); for(let k=0;k<4;k++){ x+= (R()-0.5)*r*0.6; y+=(R()-0.5)*r*0.6; g.lineTo(x,y);} g.stroke(); } } }
  // terminator shading
  const sh=g.createRadialGradient(cx-r*0.45,cy-r*0.45,r*0.2,cx,cy,r*1.15); sh.addColorStop(0,'rgba(255,255,255,0.18)'); sh.addColorStop(0.55,'rgba(0,0,0,0)'); sh.addColorStop(1,'rgba(0,0,10,0.75)');
  g.fillStyle=sh; g.fillRect(cx-r,cy-r,2*r,2*r); g.restore();
  // rim
  g.strokeStyle=rgbaAny(pal[2],0.5); g.lineWidth=Math.max(1,r*0.05); g.beginPath(); g.arc(cx,cy,r,3.5,5.2); g.stroke();
  if(pl.throne){ // ring
    g.strokeStyle='rgba(255,220,130,0.85)'; g.lineWidth=r*0.08; g.beginPath(); g.ellipse(cx,cy,r*1.55,r*0.38,-0.35,0.1,Math.PI-0.1,false); g.stroke();
    g.strokeStyle='rgba(255,240,190,0.4)'; g.lineWidth=r*0.04; g.beginPath(); g.ellipse(cx,cy,r*1.75,r*0.46,-0.35,0.1,Math.PI-0.1,false); g.stroke(); }
  cache[ck]=c; return c;
}
function rgbaAny(c,a){ if(c.startsWith('#')) return rgba(c,a); return c.replace('rgb(','rgba(').replace(')',','+a+')'); }

// ---------- SHIPS ----------
function shipPath(g,t){
  g.beginPath();
  switch(t){
    case 'interceptor': g.moveTo(1,0); g.lineTo(-0.7,0.6); g.lineTo(-0.35,0); g.lineTo(-0.7,-0.6); break;
    case 'escort': g.moveTo(1,0); g.lineTo(0.1,0.32); g.lineTo(-0.6,0.7); g.lineTo(-0.45,0.15); g.lineTo(-0.8,0); g.lineTo(-0.45,-0.15); g.lineTo(-0.6,-0.7); g.lineTo(0.1,-0.32); break;
    case 'cruiser': g.moveTo(1,0); g.lineTo(0.5,0.2); g.lineTo(0.1,0.75); g.lineTo(-0.3,0.75); g.lineTo(-0.15,0.25); g.lineTo(-0.9,0.25); g.lineTo(-0.9,-0.25); g.lineTo(-0.15,-0.25); g.lineTo(-0.3,-0.75); g.lineTo(0.1,-0.75); g.lineTo(0.5,-0.2); break;
    case 'carrier': g.moveTo(0.95,0.15); g.lineTo(0.95,-0.15); g.lineTo(0.6,-0.5); g.lineTo(-0.9,-0.5); g.lineTo(-0.95,-0.3); g.lineTo(-0.95,0.3); g.lineTo(-0.9,0.5); g.lineTo(0.6,0.5); break;
    case 'dread': g.moveTo(1,0); g.lineTo(0.3,0.45); g.lineTo(-0.2,0.85); g.lineTo(-0.95,0.6); g.lineTo(-0.8,0); g.lineTo(-0.95,-0.6); g.lineTo(-0.2,-0.85); g.lineTo(0.3,-0.45); break;
    case 'flagship': g.moveTo(1,0); g.lineTo(0.55,0.22); g.lineTo(0.25,0.9); g.lineTo(0,0.4); g.lineTo(-0.5,0.95); g.lineTo(-0.55,0.35); g.lineTo(-1,0.2); g.lineTo(-1,-0.2); g.lineTo(-0.55,-0.35); g.lineTo(-0.5,-0.95); g.lineTo(0,-0.4); g.lineTo(0.25,-0.9); g.lineTo(0.55,-0.22); break;
    case 'bastion': g.arc(0,0,0.8,0,7); break;
    case 'warden': for(let i=0;i<6;i++){ const a=i*Math.PI/3; g.lineTo(Math.cos(a)*0.85,Math.sin(a)*0.85);} break;
    default: g.arc(0,0,0.6,0,7);
  }
  g.closePath();
}
function drawShip(g,t,x,y,size,color,rot,damaged){
  g.save(); g.translate(x,y); g.rotate(rot||0); g.scale(size,size);
  // engine glow
  if(t!=='bastion'&&t!=='warden'){ const eg=g.createRadialGradient(-0.95,0,0,-0.95,0,0.6); eg.addColorStop(0,'rgba(140,220,255,0.9)'); eg.addColorStop(1,'rgba(140,220,255,0)'); g.fillStyle=eg; g.beginPath(); g.arc(-0.95,0,0.6,0,7); g.fill(); }
  shipPath(g,t);
  const grd=g.createLinearGradient(0,-1,0,1); grd.addColorStop(0,shade(color,0.45)); grd.addColorStop(0.5,color); grd.addColorStop(1,shade(color,-0.55));
  g.fillStyle=grd; g.fill(); g.lineWidth=0.09; g.strokeStyle='rgba(0,0,0,0.75)'; g.stroke();
  g.strokeStyle='rgba(255,255,255,0.35)'; g.lineWidth=0.05;
  if(t==='carrier'){ g.beginPath(); g.moveTo(-0.7,0); g.lineTo(0.6,0); g.stroke(); g.fillStyle='rgba(0,0,0,0.35)'; g.fillRect(-0.6,-0.3,1,0.18); g.fillRect(-0.6,0.12,1,0.18); }
  if(t==='dread'){ g.fillStyle=shade(color,-0.6); [[-0.1,0.4],[-0.1,-0.4],[0.35,0]].forEach(([a,b])=>{ g.beginPath(); g.arc(a,b,0.14,0,7); g.fill(); }); }
  if(t==='bastion'){ g.strokeStyle='rgba(255,255,255,0.6)'; g.lineWidth=0.07; g.beginPath(); g.ellipse(0,0,1.15,0.35,-0.4,0,7); g.stroke(); g.fillStyle='rgba(255,80,60,0.9)'; g.beginPath(); g.arc(0.25,-0.2,0.18,0,7); g.fill(); }
  if(t==='flagship'){ g.fillStyle='rgba(255,255,255,0.8)'; g.beginPath(); g.arc(0.3,0,0.1,0,7); g.fill(); }
  if(t==='warden'){ g.fillStyle='#ff4060'; g.beginPath(); g.arc(0,0,0.25,0,7); g.fill(); g.fillStyle='#200'; g.beginPath(); g.arc(0,0,0.1,0,7); g.fill(); }
  if(damaged){ g.strokeStyle='#ff3b30'; g.lineWidth=0.14; g.beginPath(); g.moveTo(-0.4,-0.4); g.lineTo(0.1,0.1); g.lineTo(-0.1,0.3); g.stroke(); }
  g.restore();
}
function drawTroop(g,x,y,s,color){ g.save(); g.translate(x,y); g.fillStyle=color; g.strokeStyle='rgba(0,0,0,.8)'; g.lineWidth=s*0.15;
  g.beginPath(); g.arc(0,-s*0.55,s*0.32,0,7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-s*0.5,s*0.6); g.lineTo(0,-s*0.25); g.lineTo(s*0.5,s*0.6); g.closePath(); g.fill(); g.stroke(); g.restore(); }
function drawWalker(g,x,y,s,color){ g.save(); g.translate(x,y); g.fillStyle=color; g.strokeStyle='rgba(0,0,0,.8)'; g.lineWidth=s*0.12;
  g.fillRect(-s*0.55,-s*0.6,s*1.1,s*0.6); g.strokeRect(-s*0.55,-s*0.6,s*1.1,s*0.6); g.beginPath(); g.moveTo(-s*0.4,0); g.lineTo(-s*0.6,s*0.7); g.moveTo(s*0.4,0); g.lineTo(s*0.6,s*0.7); g.strokeStyle=color; g.lineWidth=s*0.22; g.stroke(); g.restore(); }
function drawBulwark(g,x,y,s,color){ g.save(); g.translate(x,y); g.fillStyle=color; g.strokeStyle='rgba(0,0,0,.85)'; g.lineWidth=s*0.12;
  g.beginPath(); g.moveTo(-s*0.6,s*0.5); g.lineTo(-s*0.35,-s*0.2); g.lineTo(s*0.35,-s*0.2); g.lineTo(s*0.6,s*0.5); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(0,-s*0.2); g.lineTo(s*0.45,-s*0.75); g.lineWidth=s*0.22; g.strokeStyle=color; g.stroke(); g.restore(); }
function drawYard(g,x,y,r,color){ g.save(); g.strokeStyle=color; g.lineWidth=Math.max(1.5,r*0.09); g.setLineDash([r*0.25,r*0.15]); g.beginPath(); g.arc(x,y,r,0,7); g.stroke(); g.restore(); }

function unitIcon(t,color,size){ const c=document.createElement('canvas'); const S=size||64; c.width=c.height=S; const g=c.getContext('2d');
  if(t==='troop') drawTroop(g,S/2,S/2+S*0.05,S*0.35,color); else if(t==='walker') drawWalker(g,S/2,S/2,S*0.35,color); else if(t==='bulwark') drawBulwark(g,S/2,S/2+S*0.08,S*0.4,color);
  else if(t==='shipyard'){ drawYard(g,S/2,S/2,S*0.34,color); g.fillStyle=color; g.fillRect(S*0.42,S*0.2,S*0.16,S*0.6); }
  else drawShip(g,t,S/2,S/2,S*0.38,color,-Math.PI/4);
  return c.toDataURL(); }

// ---------- FACTION EMBLEMS (SVG) ----------
const EMB = {
  solari:(c)=>`<circle cx="50" cy="50" r="18" fill="${c}"/>${Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return `<path d="M${50+Math.cos(a)*24} ${50+Math.sin(a)*24} L${50+Math.cos(a+0.12)*40} ${50+Math.sin(a+0.12)*40} L${50+Math.cos(a-0.12)*40} ${50+Math.sin(a-0.12)*40}Z" fill="${c}" opacity="${i%2?0.6:1}"/>`}).join('')}<path d="M36 44 L42 36 L50 42 L58 36 L64 44Z" fill="#1a1205"/>`,
  vrex:(c)=>[[50,30],[34,40],[66,40],[34,60],[66,60],[50,70],[50,50]].map(([x,y],i)=>`<polygon points="${[0,1,2,3,4,5].map(k=>{const a=k*Math.PI/3+Math.PI/6;return (x+Math.cos(a)*10)+','+(y+Math.sin(a)*10)}).join(' ')}" fill="${i===6?'#14200c':c}" stroke="#14200c" stroke-width="2"/>`).join('')+`<path d="M30 78 Q50 95 50 82 Q50 95 70 78" stroke="${c}" stroke-width="4" fill="none"/>`,
  kethari:(c)=>`<path d="M20 40 H75 Q85 40 85 48 H62 V58 H72 V70 H28 V58 H38 V48 H20Z" fill="${c}" stroke="#2a1405" stroke-width="2"/><rect x="46" y="14" width="8" height="30" fill="${c}" transform="rotate(-30 50 30)"/><rect x="34" y="12" width="30" height="10" rx="2" fill="${c}" transform="rotate(-30 50 30)"/><circle cx="50" cy="80" r="4" fill="${c}"/>`,
  nythal:(c)=>`<path d="M50 12 L60 40 L50 34 L40 40Z" fill="${c}"/><path d="M50 88 L60 60 L50 66 L40 60Z" fill="${c}"/><path d="M14 50 Q50 18 86 50 Q50 82 14 50Z" fill="none" stroke="${c}" stroke-width="4"/><circle cx="50" cy="50" r="11" fill="${c}"/><circle cx="50" cy="50" r="5" fill="#160b24"/>`,
  orrin:(c)=>`<circle cx="50" cy="50" r="34" fill="none" stroke="${c}" stroke-width="5"/><circle cx="50" cy="50" r="26" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="3 3"/><path d="M50 26 L66 50 L50 74 L34 50Z" fill="${c}"/><path d="M50 34 L58 50 L50 66 L42 50Z" fill="#062a27"/>`,
  cinder:(c)=>`<path d="M50 10 L80 24 V52 Q80 78 50 92 Q20 78 20 52 V24Z" fill="none" stroke="${c}" stroke-width="4"/><path d="M50 26 Q66 46 58 58 Q64 52 64 62 Q62 78 50 80 Q38 78 36 64 Q36 54 44 50 Q40 60 48 62 Q40 44 50 26Z" fill="${c}"/>`,
  aegis:(c)=>`<polygon points="50,10 85,30 85,70 50,90 15,70 15,30" fill="none" stroke="${c}" stroke-width="4"/><polygon points="50,24 72,37 72,63 50,76 28,63 28,37" fill="${c}" opacity="0.35"/><path d="M50 24 V44 M72 37 L56 46 M72 63 L56 54 M50 76 V56 M28 63 L44 54 M28 37 L44 46" stroke="${c}" stroke-width="3"/><circle cx="50" cy="50" r="7" fill="${c}"/>`,
  thaliss:(c)=>`<path d="M50 50 m0 0 a4 4 0 0 1 8 0 a8 8 0 0 1 -16 0 a12 12 0 0 1 24 0 a16 16 0 0 1 -32 0 a20 20 0 0 1 40 0 a24 24 0 0 1 -48 0" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/><path d="M14 80 Q26 70 38 80 T62 80 T86 80" stroke="${c}" stroke-width="3" fill="none"/>`,
  velkari:(c)=>`<path d="M50 78 Q30 60 14 30 Q36 40 46 58 Q40 36 44 16 Q54 38 52 62 Q62 40 84 28 Q72 58 50 78Z" fill="${c}"/><path d="M50 78 V92" stroke="${c}" stroke-width="4"/>`,
  kaastor:(c)=>`<path d="M14 54 Q50 6 86 54Z" fill="${c}"/><rect x="42" y="54" width="16" height="30" rx="5" fill="${c}" opacity=".8"/>${[[30,44],[48,32],[66,44],[40,24],[58,26]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4" fill="#20140c"/>`).join('')}${[[24,74],[76,70],[18,86],[82,88]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3" fill="${c}"/>`).join('')}`,
  iridane:(c)=>`<polygon points="50,8 78,36 50,92 22,36" fill="${c}" opacity=".9"/><polygon points="50,8 62,36 50,92 38,36" fill="#fff" opacity=".35"/><path d="M22 36 H78" stroke="#2a0a22" stroke-width="2"/>`,
  grell:(c)=>`<circle cx="50" cy="50" r="26" fill="none" stroke="${c}" stroke-width="10" stroke-dasharray="10 6"/><circle cx="50" cy="50" r="13" fill="${c}"/><path d="M50 50 L84 84" stroke="${c}" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="50" r="5" fill="#1a1a06"/>`,
  tzarkhet:(c)=>`<path d="M50 10 L86 50 L50 90 L14 50Z" fill="none" stroke="${c}" stroke-width="5"/><path d="M26 50 Q50 24 74 50 Q50 76 26 50Z" fill="${c}"/><path d="M50 32 Q56 50 50 68 Q44 50 50 32Z" fill="#06200f"/>`,
  hesperine:(c)=>`<path d="M14 36 Q50 22 86 36 Q84 66 50 84 Q16 66 14 36Z" fill="${c}"/><path d="M26 46 Q34 38 44 46 Q34 52 26 46Z M56 46 Q66 38 74 46 Q66 52 56 46Z" fill="#1c1a14"/><path d="M40 66 Q50 72 60 66" stroke="#1c1a14" stroke-width="3" fill="none"/>`,
  brontar:(c)=>`<path d="M8 84 L34 30 L48 54 L62 20 L92 84Z" fill="${c}"/><path d="M62 20 L70 38 L56 36Z M34 30 L40 42 L30 40Z" fill="#fff" opacity=".4"/><path d="M8 84 H92" stroke="${c}" stroke-width="4"/>`,
  nhalvesh:(c)=>`<ellipse cx="50" cy="50" rx="40" ry="14" fill="none" stroke="${c}" stroke-width="5" transform="rotate(-20 50 50)"/><circle cx="50" cy="50" r="18" fill="#000" stroke="${c}" stroke-width="3"/><circle cx="50" cy="50" r="4" fill="${c}"/>`,
};
function emblem(fid,color,size){ const s=size||40; const u=asset('emb_'+fid);
  if(u) return `<img src="${u}" class="emb" width="${s}" height="${s}" style="width:${s}px;height:${s}px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 1.5px ${color}88,0 0 ${Math.round(s/4)}px ${color}44;vertical-align:middle" alt="">`; return `<svg viewBox="0 0 100 100" width="${s}" height="${s}" class="emb"><defs><radialGradient id="eg${fid}${s}"><stop offset="0" stop-color="${color}" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="48" fill="url(#eg${fid}${s})"/>${EMB[fid](color)}</svg>`; }


// ---------- SPECIES PORTRAITS (SVG busts) ----------
function portrait(f,size){ const pu=asset('por_'+f.id); if(pu){ const W0=size||160; return `<img src="${pu}" class="portrait" style="width:${W0}px;height:${Math.round(W0*1.25)}px;object-fit:cover;border-radius:${Math.max(6,Math.round(W0*0.08))}px;box-shadow:0 0 0 1.5px ${f.color}88;display:block" alt="">`; }
  const c=f.color, d=shade(c,-0.55), l=shade(c,0.45), id='pt'+f.id; const W=size||160;
  const eye=(x,y,r,col)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${col||'#fff'}"/><circle cx="${x}" cy="${y}" r="${r*0.45}" fill="#000"/>`;
  const glow=(x,y,r,col)=>`<circle cx="${x}" cy="${y}" r="${r*2.2}" fill="${col}" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`;
  const sh=`<path d="M20 240 Q24 186 100 176 Q176 186 180 240Z" fill="url(#${id}b)"/>`;
  const A={
   regal:`${sh}<path d="M70 120 Q68 70 100 64 Q132 70 130 120 Q128 160 100 170 Q72 160 70 120Z" fill="#e8c9a8"/><path d="M68 104 Q66 56 100 52 Q134 56 132 104 Q120 80 100 84 Q80 80 68 104Z" fill="${d}"/><path d="M72 58 L80 30 L92 50 L100 24 L108 50 L120 30 L128 58Z" fill="${c}" stroke="${l}" stroke-width="2"/>${eye(86,116,5,'#fff')}${eye(114,116,5,'#fff')}<path d="M92 146 Q100 150 108 146" stroke="#8a5a40" stroke-width="3" fill="none"/><circle cx="100" cy="190" r="10" fill="${c}"/>`,
   insect:`${sh}<ellipse cx="100" cy="118" rx="38" ry="52" fill="url(#${id}h)"/><path d="M82 72 Q60 30 40 22 M118 72 Q140 30 160 22" stroke="${c}" stroke-width="4" fill="none"/>${glow(80,112,12,'#ffb43a')}${glow(120,112,12,'#ffb43a')}<path d="M86 160 L74 184 M114 160 L126 184" stroke="${d}" stroke-width="8" stroke-linecap="round"/><path d="M84 142 H116" stroke="${d}" stroke-width="3"/>`,
   stout:`<path d="M10 240 Q12 176 100 166 Q188 176 190 240Z" fill="url(#${id}b)"/><rect x="62" y="74" width="76" height="80" rx="20" fill="#c9926a"/><path d="M58 150 Q60 210 100 216 Q140 210 142 150 Q120 170 100 160 Q80 170 58 150Z" fill="${d}"/><rect x="56" y="62" width="88" height="30" rx="10" fill="${c}"/><rect x="64" y="104" width="72" height="14" rx="6" fill="#222"/><rect x="74" y="107" width="14" height="8" fill="#ff8a3d"/><rect x="112" y="107" width="14" height="8" fill="#ff8a3d"/>`,
   ethereal:`<path d="M30 240 Q40 180 100 170 Q160 180 170 240Z" fill="url(#${id}b)" opacity=".7"/><path d="M100 30 L136 110 L100 186 L64 110Z" fill="url(#${id}h)" opacity=".85"/><path d="M100 30 L116 110 L100 186 L84 110Z" fill="#fff" opacity=".25"/>${glow(100,104,9,'#e8d4ff')}<circle cx="100" cy="104" r="40" fill="none" stroke="${l}" stroke-width="1.5" opacity=".6"/><circle cx="100" cy="104" r="58" fill="none" stroke="${l}" stroke-width="1" opacity=".3"/>`,
   merchant:`${sh}<ellipse cx="100" cy="116" rx="46" ry="48" fill="url(#${id}h)"/>${eye(78,104,12,'#ffe6a0')}${eye(122,104,12,'#ffe6a0')}<path d="M76 140 Q100 158 124 140" stroke="${d}" stroke-width="4" fill="none"/><path d="M60 182 L100 200 L140 182" stroke="#ffd25a" stroke-width="5" fill="none"/><circle cx="100" cy="202" r="8" fill="#ffd25a"/>`,
   helm:`${sh}<path d="M60 130 Q58 60 100 54 Q142 60 140 130 L130 170 H70Z" fill="#1a1a1a" stroke="${c}" stroke-width="3"/><path d="M72 108 H128 L120 122 H80Z" fill="${c}"/><path d="M100 54 V20 Q112 30 106 54" fill="${c}"/><path d="M100 130 V168" stroke="${c}" stroke-width="3"/><path d="M60 200 L80 176 M140 200 L120 176" stroke="${c}" stroke-width="5"/>`,
   machine:`${sh}<polygon points="100,52 140,76 140,140 100,166 60,140 60,76" fill="url(#${id}h)" stroke="${l}" stroke-width="2"/><rect x="70" y="100" width="60" height="12" rx="6" fill="#06222a"/><rect x="74" y="102" width="52" height="8" rx="4" fill="#5fe3ff"/><path d="M100 52 V30 M86 34 H114" stroke="${l}" stroke-width="3"/><path d="M70 130 H130 M78 140 H122" stroke="${d}" stroke-width="2"/>`,
   aquatic:`<path d="M10 220 Q100 120 190 220 Q100 200 10 220Z" fill="url(#${id}b)"/><path d="M30 130 Q100 40 170 130 Q140 160 100 150 Q60 160 30 130Z" fill="url(#${id}h)"/>${glow(76,118,8,'#9ff7ff')}${glow(124,118,8,'#9ff7ff')}${[0,1,2,3,4].map(i=>`<circle cx="${60+i*20}" cy="${88+Math.abs(2-i)*6}" r="3" fill="#c8ffff" opacity=".8"/>`).join('')}<path d="M100 150 Q96 190 104 230" stroke="${c}" stroke-width="6" fill="none"/>`,
   avian:`${sh}<path d="M66 128 Q62 72 100 64 Q138 72 134 128 Q128 160 100 166 Q72 160 66 128Z" fill="url(#${id}h)"/><path d="M100 118 L118 132 L100 150 Z" fill="#ffcf5a"/>${eye(84,112,7,'#ffef9a')}${eye(116,112,7,'#ffef9a')}<path d="M70 80 Q50 40 40 20 Q70 40 84 70 M130 80 Q150 40 160 20 Q130 40 116 70 M100 64 Q98 36 104 16" stroke="${l}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
   fungal:`<path d="M40 240 Q48 170 100 160 Q152 170 160 240Z" fill="url(#${id}b)"/><path d="M28 112 Q100 0 172 112 Q100 96 28 112Z" fill="url(#${id}h)"/><rect x="78" y="108" width="44" height="62" rx="18" fill="#e9dcc8"/>${[[60,80],[100,52],[138,80],[82,66],[120,66]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7" fill="${l}"/>`).join('')}${glow(90,130,4,'#c8ff7a')}${glow(110,130,4,'#c8ff7a')}${[0,1,2,3,4,5].map(i=>`<path d="M${40+i*24} 112 Q${44+i*24} 124 ${38+i*24} 136" stroke="${d}" stroke-width="2" fill="none"/>`).join('')}`,
   crystal:`<path d="M30 240 L60 180 H140 L170 240Z" fill="url(#${id}b)"/><polygon points="100,26 140,84 128,166 72,166 60,84" fill="url(#${id}h)" stroke="${l}" stroke-width="2"/><polygon points="100,26 116,84 100,166 84,84" fill="#fff" opacity=".35"/><polygon points="60,84 30,60 52,112" fill="${c}" opacity=".7"/><polygon points="140,84 170,60 148,112" fill="${c}" opacity=".7"/>${glow(100,98,8,'#fff')}`,
   scrapper:`${sh}<ellipse cx="100" cy="128" rx="40" ry="40" fill="#8a9a5a"/><path d="M60 118 L24 96 L64 108 M140 118 L176 96 L136 108" fill="#8a9a5a" stroke="#5a6a3a" stroke-width="2"/><rect x="66" y="104" width="68" height="22" rx="10" fill="#333"/><circle cx="84" cy="115" r="9" fill="${c}" stroke="#222" stroke-width="3"/><circle cx="116" cy="115" r="9" fill="${c}" stroke="#222" stroke-width="3"/><path d="M84 148 Q100 156 116 148" stroke="#222" stroke-width="3" fill="none"/><path d="M92 150 v6 M104 151 v6" stroke="#fff" stroke-width="3"/>`,
   reptile:`${sh}<path d="M64 140 Q60 72 100 60 Q140 72 136 140 Q130 164 100 170 Q70 164 64 140Z" fill="url(#${id}h)"/><path d="M76 96 Q100 74 124 96" stroke="${d}" stroke-width="5" fill="none"/>${[0,1,2,3,4].map(i=>`<path d="M${70+i*15} 70 l7 -16 l7 16" fill="${l}"/>`).join('')}<ellipse cx="84" cy="112" rx="10" ry="7" fill="#ffd23f"/><ellipse cx="116" cy="112" rx="10" ry="7" fill="#ffd23f"/><rect x="82" y="105" width="4" height="14" fill="#000"/><rect x="114" y="105" width="4" height="14" fill="#000"/><path d="M84 150 Q100 158 116 150" stroke="${d}" stroke-width="3" fill="none"/>`,
   masked:`${sh}<path d="M68 124 Q64 66 100 58 Q136 66 132 124 Q128 162 100 170 Q72 162 68 124Z" fill="#d9c4b4"/><path d="M60 100 Q66 46 100 40 Q134 46 140 100 Q120 70 100 72 Q80 70 60 100Z" fill="#2a2430"/><path d="M66 96 Q100 82 134 96 Q132 140 100 152 Q68 140 66 96Z" fill="url(#${id}h)" stroke="#c9b27a" stroke-width="2"/><path d="M76 110 Q86 102 96 110 Q86 116 76 110Z M104 110 Q114 102 124 110 Q114 116 104 110Z" fill="#111"/><path d="M134 96 Q160 70 156 40" stroke="#c9b27a" stroke-width="3" fill="none"/>`,
   stone:`<path d="M6 240 Q10 160 100 150 Q190 160 194 240Z" fill="url(#${id}b)"/><path d="M52 150 L58 70 L100 46 L142 70 L148 150 L120 172 H80Z" fill="url(#${id}h)" stroke="${d}" stroke-width="3"/><path d="M70 90 L96 104 M130 90 L104 104 M64 130 L90 140 M136 126 L112 140" stroke="#ff7a2a" stroke-width="3"/>${glow(84,104,5,'#ffb45a')}${glow(116,104,5,'#ffb45a')}`,
   void:`<path d="M20 240 Q30 150 100 140 Q170 150 180 240Z" fill="#0a0410"/><path d="M50 160 Q44 60 100 40 Q156 60 150 160 Q130 120 100 118 Q70 120 50 160Z" fill="#05020a" stroke="${c}" stroke-width="2"/><ellipse cx="100" cy="124" rx="34" ry="40" fill="#000"/>${glow(88,118,4,'#d8c8ff')}${glow(112,118,4,'#d8c8ff')}<ellipse cx="100" cy="124" rx="56" ry="14" fill="none" stroke="${c}" stroke-width="2" opacity=".7" transform="rotate(-12 100 124)"/>`,
  };
  return `<svg viewBox="0 0 200 240" width="${W}" height="${W*1.2}" class="portrait"><defs><radialGradient id="${id}g" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="#05060f"/></radialGradient><linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${l}"/><stop offset="1" stop-color="${d}"/></linearGradient><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient></defs><rect width="200" height="240" rx="18" fill="url(#${id}g)"/>${[0,1,2,3,4,5,6,7].map(i=>`<circle cx="${(i*53)%190+5}" cy="${(i*37)%120+8}" r="1.2" fill="#fff" opacity=".6"/>`).join('')}${A[f.archetype]||A.regal}</svg>`; }

// ---------- MANDATE CARD ART ----------
const MGLYPH={
  herald:'<path d="M30 70 L50 20 L70 70 M38 52 H62" stroke="currentColor" stroke-width="6" fill="none"/><circle cx="50" cy="16" r="6" fill="currentColor"/>',
  envoy:'<path d="M20 55 Q35 35 50 50 Q65 35 80 55" stroke="currentColor" stroke-width="6" fill="none"/><circle cx="30" cy="40" r="7" fill="currentColor"/><circle cx="70" cy="40" r="7" fill="currentColor"/>',
  cartel:'<circle cx="50" cy="50" r="24" stroke="currentColor" stroke-width="6" fill="none"/><path d="M50 32 V68 M42 40 H56 Q62 40 62 46 Q62 50 50 50 Q38 50 38 56 Q38 62 46 62 H60" stroke="currentColor" stroke-width="4" fill="none"/>',
  foundry:'<path d="M22 72 V42 L38 52 V42 L54 52 V30 H66 V72Z" fill="currentColor"/><circle cx="72" cy="22" r="6" fill="currentColor" opacity=".5"/>',
  muster:'<path d="M50 18 L58 40 L80 40 L62 54 L70 76 L50 62 L30 76 L38 54 L20 40 L42 40Z" fill="currentColor"/>',
  archive:'<path d="M50 20 L78 34 L50 48 L22 34Z M28 44 V62 Q50 76 72 62 V44" stroke="currentColor" stroke-width="5" fill="none"/>',
  insight:'<path d="M14 50 Q50 18 86 50 Q50 82 14 50Z" stroke="currentColor" stroke-width="5" fill="none"/><circle cx="50" cy="50" r="10" fill="currentColor"/>',
  dominion:'<path d="M22 70 L26 34 L40 50 L50 26 L60 50 L74 34 L78 70Z" fill="currentColor"/><rect x="22" y="72" width="56" height="6" fill="currentColor"/>',
};
function mandateArt(m,size){ const s=size||56; const mu=asset('man_'+m.id);
  if(mu && s>=40) return `<img src="${mu}" style="width:${Math.round(s*0.72)}px;height:${s}px;object-fit:cover;border-radius:5px;box-shadow:0 0 0 1.5px ${m.color}aa;flex-shrink:0" alt="">`; return `<svg viewBox="0 0 100 100" width="${s}" height="${s}" style="color:${m.color}"><defs><linearGradient id="mg${m.id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m.color}" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient></defs><rect x="3" y="3" width="94" height="94" rx="14" fill="url(#mg${m.id})" stroke="${m.color}" stroke-width="3"/>${MGLYPH[m.id]}<text x="86" y="92" font-size="18" font-weight="800" fill="${m.color}" text-anchor="end" font-family="sans-serif">${m.n}</text></svg>`; }

// ---------- STARFIELD ----------
function starfield(w,h,seed){ const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); const R=srand(seed||42);
  g.fillStyle='#03040b'; g.fillRect(0,0,w,h);
  const hues=['#3b2b7a','#1b3f7a','#6a1f5a','#174a52','#5a2a12'];
  for(let i=0;i<9;i++){ const x=R()*w,y=R()*h,r=(0.2+R()*0.5)*Math.max(w,h); const gr=g.createRadialGradient(x,y,0,x,y,r); const col=hues[Math.floor(R()*hues.length)]; gr.addColorStop(0,rgba(col,0.35)); gr.addColorStop(1,rgba(col,0)); g.fillStyle=gr; g.fillRect(0,0,w,h); }
  for(let i=0;i<w*h/900;i++){ const x=R()*w,y=R()*h,s=R()<0.95?R()*1.2:1+R()*1.6; g.fillStyle=`rgba(${200+R()*55|0},${200+R()*55|0},255,${0.3+R()*0.7})`; g.fillRect(x,y,s,s); }
  for(let i=0;i<14;i++){ const x=R()*w,y=R()*h; const gr=g.createRadialGradient(x,y,0,x,y,6); gr.addColorStop(0,'rgba(255,255,255,0.9)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(x-6,y-6,12,12); }
  return c; }

// ---------- ANOMALIES ----------
function drawAnomaly(g,kind,x,y,r,t,seed){ const R=srand(seed||1);
  const tex=img('anom_'+kind); if(tex){ if(kind==='veil'){ /* soft cloud plus painted wisp */ for(let i=0;i<4;i++){ const px=x+(R()-0.5)*r, py=y+(R()-0.5)*r; const gr=g.createRadialGradient(px,py,0,px,py,r*0.6); gr.addColorStop(0,'rgba(170,80,230,0.25)'); gr.addColorStop(1,'rgba(120,60,200,0)'); g.fillStyle=gr; g.beginPath(); g.arc(px,py,r*0.6,0,7); g.fill(); } }
    const sc=r*(kind==='veil'?1.25:kind==='pulsar'?1.2:1.05)/Math.max(tex.width,tex.height); const w=tex.width*sc, h=tex.height*sc;
    g.save(); if(kind==='pulsar'||kind==='collapsar'){ g.translate(x,y); g.rotate(Math.sin(t*0.6)*0.05); g.translate(-x,-y); } g.globalAlpha=0.95; g.drawImage(tex,x-w/2,y-h/2,w,h); g.restore(); return; }
  if(kind==='debris'){ for(let i=0;i<26;i++){ const a=R()*7, d=R()*r*0.8; const px=x+Math.cos(a)*d, py=y+Math.sin(a)*d*0.8; const s=1+R()*r*0.07; g.fillStyle=`hsl(30,${10+R()*20|0}%,${25+R()*30|0}%)`; g.beginPath(); g.ellipse(px,py,s*1.4,s,R()*3,0,7); g.fill(); } }
  if(kind==='veil'){ for(let i=0;i<7;i++){ const px=x+(R()-0.5)*r, py=y+(R()-0.5)*r; const gr=g.createRadialGradient(px,py,0,px,py,r*0.6); gr.addColorStop(0,`rgba(${150+R()*60|0},80,${200+R()*55|0},0.35)`); gr.addColorStop(1,'rgba(120,60,200,0)'); g.fillStyle=gr; g.beginPath(); g.arc(px,py,r*0.6,0,7); g.fill(); } }
  if(kind==='collapsar'){ g.save(); g.translate(x,y); g.rotate(t*0.3);
    for(let i=0;i<3;i++){ g.strokeStyle=`rgba(255,${140+i*40},60,${0.55-i*0.12})`; g.lineWidth=r*0.07; g.beginPath(); g.ellipse(0,0,r*(0.45+i*0.12),r*(0.16+i*0.05),0,0,7); g.stroke(); }
    g.restore(); g.fillStyle='#000'; g.beginPath(); g.arc(x,y,r*0.2,0,7); g.fill(); g.strokeStyle='rgba(255,220,160,0.8)'; g.lineWidth=1.5; g.beginPath(); g.arc(x,y,r*0.2,0,7); g.stroke(); }
  if(kind==='pulsar'){ const gr=g.createRadialGradient(x,y,0,x,y,r*0.7); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(0.15,'rgba(160,220,255,0.9)'); gr.addColorStop(1,'rgba(60,120,255,0)'); g.fillStyle=gr; g.beginPath(); g.arc(x,y,r*0.7,0,7); g.fill();
    g.save(); g.translate(x,y); g.rotate(t*1.2); g.fillStyle='rgba(180,230,255,0.35)'; g.beginPath(); g.moveTo(0,0); g.lineTo(r*0.9,-r*0.06); g.lineTo(r*0.9,r*0.06); g.moveTo(0,0); g.lineTo(-r*0.9,-r*0.06); g.lineTo(-r*0.9,r*0.06); g.fill(); g.restore(); }
}
function drawGate(g,x,y,r,kind,t){ const tex=img('gate_'+kind); if(tex){ const sc=r*0.62/Math.max(tex.width,tex.height); g.drawImage(tex,x-tex.width*sc/2,y-tex.height*sc/2,tex.width*sc,tex.height*sc); g.fillStyle=kind==='sigma'?'#5ff':'#f8f'; g.font=`bold ${r*0.2}px sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(kind==='sigma'?'σ':'τ',x,y+r*0.42); return; } g.save(); g.translate(x,y); g.rotate(t*(kind==='sigma'?0.8:-0.8)); const col=kind==='sigma'?'#5ff':'#f8f';
  for(let i=0;i<4;i++){ g.strokeStyle=rgbaAny(col==='#5ff'?'#55ffff':'#ff88ff',0.7-i*0.15); g.lineWidth=2; g.beginPath(); g.arc(0,0,r*(0.18+i*0.05),i,i+4.2); g.stroke(); }
  g.restore(); g.fillStyle=col; g.font=`bold ${r*0.22}px sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText(kind==='sigma'?'σ':'τ',x,y); }

// ---------- DICE ----------
function die(v,hit,need){ return `<span class="die ${hit?'hit':'miss'}" title="needs ${need}+"><svg viewBox="0 0 40 40" width="30" height="30"><polygon points="20,2 37,14 31,36 9,36 3,14" fill="${hit?'#ffcf40':'#2a2f45'}" stroke="${hit?'#fff6c8':'#555c7a'}" stroke-width="2"/><text x="20" y="27" text-anchor="middle" font-size="15" font-weight="800" fill="${hit?'#3a2400':'#c8cde0'}" font-family="sans-serif">${v}</text></svg></span>`; }

function unitPhoto(t,fid){ return (t==='flagship'&&fid&&asset('flag_'+fid)) || asset('unit_'+t); }
return {asset, img, preload, unitPhoto, portrait, planetSprite, drawShip, drawTroop, drawWalker, drawBulwark, drawYard, unitIcon, emblem, mandateArt, starfield, drawAnomaly, drawGate, die, shade, rgba, srand};
})();
