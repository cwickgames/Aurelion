// ================= AURELION — 3D open-space board (Three.js) =================
const BOARD3D = (function(){
let on=false, R, scene, cam, world, gridG, dyn, el, lbl, ray, gameRef=null, sun;
const SQ3=Math.sqrt(3);
const view={yaw:0.35, pitch:0.95, dist:13};
let lastInput=0;
const tcache={}, mcache={}, gcache={};
function supported(){ try{ if(typeof THREE==='undefined') return false; const c=document.createElement('canvas'); return !!(window.WebGLRenderingContext&&(c.getContext('webgl')||c.getContext('experimental-webgl'))); }catch(e){ return false; } }
const hp=h=>({x:SQ3*(h.q+h.r/2), z:1.5*h.r});
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function canvasTex(key, draw, w, h){ if(tcache[key]) return tcache[key]; const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; tcache[key]=t; return t; }
function imgTex(key){ if(tcache['img'+key]) return tcache['img'+key]; const u=(typeof ART!=='undefined')&&ART.asset(key); if(!u) return null; const t=new THREE.TextureLoader().load(u); t.encoding=THREE.sRGBEncoding; t.anisotropy=4; tcache['img'+key]=t; return t; }
function glowTex(col){ return canvasTex('glow'+col,(g,w,h)=>{ const gr=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2); gr.addColorStop(0,col); gr.addColorStop(0.25,col+'aa'); gr.addColorStop(1,col+'00'); g.fillStyle=gr; g.fillRect(0,0,w,h); },64,64); }
function glow(col,size,op){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(col),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:op??1})); s.scale.set(size,size,1); return s; }
function geo(key,fn){ return gcache[key]||(gcache[key]=fn()); }
function shipMat(col){ return mcache['s'+col]||(mcache['s'+col]=new THREE.MeshStandardMaterial({color:col,metalness:0.55,roughness:0.35,emissive:col,emissiveIntensity:0.12})); }
const darkMat=()=>mcache.dark||(mcache.dark=new THREE.MeshStandardMaterial({color:'#20232e',metalness:0.7,roughness:0.4}));
const engMat=()=>mcache.eng||(mcache.eng=new THREE.MeshBasicMaterial({color:'#9fe8ff'}));

function init(container){
  el=container; R=new THREE.WebGLRenderer({antialias:true, alpha:false, powerPreference:'high-performance'});
  R.setPixelRatio(Math.min(2, window.devicePixelRatio||1)); R.outputEncoding=THREE.sRGBEncoding; R.toneMapping=THREE.ACESFilmicToneMapping; R.toneMappingExposure=1.05;
  el.appendChild(R.domElement); R.domElement.style.cssText='width:100%;height:100%;display:block;touch-action:none';
  lbl=document.createElement('div'); lbl.className='lbl3d'; el.appendChild(lbl);
  scene=new THREE.Scene(); scene.background=new THREE.Color('#02030a');
  cam=new THREE.PerspectiveCamera(45,1,0.1,600);
  scene.add(new THREE.HemisphereLight('#9fb4ff','#120818',0.35));
  sun=new THREE.DirectionalLight('#fff0d8',1.6); sun.position.set(10,12,8); scene.add(sun);
  const fill=new THREE.DirectionalLight('#6a7cff',0.45); fill.position.set(-10,3,-10); scene.add(fill);
  world=new THREE.Group(); scene.add(world);
  // deep-space backdrop: painted galaxy on a giant inside-out sphere + star layers that turn with the board
  const bgt=imgTex('bg_galaxy'); if(bgt){ bgt.wrapS=THREE.MirroredRepeatWrapping; bgt.repeat.set(2,1); const sky=new THREE.Mesh(new THREE.SphereGeometry(300,48,24),new THREE.MeshBasicMaterial({map:bgt,side:THREE.BackSide,color:'#8890b0',fog:false})); world.add(sky); }
  for(const [n,rad,size,op] of [[1800,140,0.55,0.9],[700,60,0.28,0.7]]){ const g=new THREE.BufferGeometry(); const p=[]; for(let i=0;i<n;i++){ const u=Math.random()*2-1, a=Math.random()*6.283, r=rad*(0.7+Math.random()*0.3), s=Math.sqrt(1-u*u); p.push(r*s*Math.cos(a), r*u*0.8, r*s*Math.sin(a)); }
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); world.add(new THREE.Points(g,new THREE.PointsMaterial({color:'#dfe6ff',size,transparent:true,opacity:op,depthWrite:false}))); }
  // drifting dust around the play area
  { const g=new THREE.BufferGeometry(); const p=[]; for(let i=0;i<500;i++){ const a=Math.random()*6.283, r=Math.random()*11; p.push(Math.cos(a)*r,(Math.random()-0.5)*3-0.6,Math.sin(a)*r); }
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); const pts=new THREE.Points(g,new THREE.PointsMaterial({color:'#8fd8ff',size:0.04,transparent:true,opacity:0.5,depthWrite:false})); pts.userData.dust=true; world.add(pts); }
  // soft nebula clouds under the galaxy
  ['#5a2b9a','#1b5f9a','#8a2f6a','#1f6a72','#6a3a1a'].forEach((c,i)=>{ const s=glow(c,9+i*2,0.18); const a=i*1.3; s.position.set(Math.cos(a)*5,-2.2-i*0.2,Math.sin(a)*5); world.add(s); });
  gridG=new THREE.Group(); world.add(gridG); dyn=new THREE.Group(); world.add(dyn);
  ray=new THREE.Raycaster(); initInput(); on=true; resize(); window.addEventListener('resize',resize);
}
// ---------- grid ----------
const hexPts=(r)=>{ const a=[]; for(let i=0;i<=6;i++){ const t=Math.PI/180*(60*i-30); a.push(new THREE.Vector3(r*Math.cos(t),0,r*Math.sin(t))); } return a; };
function build(s){ gameRef=s; while(gridG.children.length) gridG.remove(gridG.children[0]);
  const fillGeo=new THREE.CircleGeometry(0.96,6); fillGeo.rotateX(-Math.PI/2); fillGeo.rotateY(Math.PI/6);
  const lineGeo=new THREE.BufferGeometry().setFromPoints(hexPts(0.97));
  for(const k in s.hexes){ const h=s.hexes[k]; const p=hp(h);
    const fill=new THREE.Mesh(fillGeo,new THREE.MeshBasicMaterial({color:'#3a5aff',transparent:true,opacity:0.0,depthWrite:false,side:THREE.DoubleSide}));
    fill.position.set(p.x,-0.02,p.z); fill.userData.key=k; gridG.add(fill);
    const line=new THREE.Line(lineGeo,new THREE.LineBasicMaterial({color:'#4a6ad8',transparent:true,opacity:0.35})); line.position.set(p.x,0,p.z); gridG.add(line); fill.userData.line=line; }
}
const tileOf=k=>gridG.children.find(c=>c.userData.key===k);
// ---------- 3D models ----------
function shipModel(t,col,fid){ if(typeof SHIPS3D!=='undefined') return SHIPS3D.build(t,fid,col); return oldShip(t,col); }
function oldShip(t,col){ const g=new THREE.Group(); const M=shipMat(col), Dk=darkMat(), E=engMat();
  const add=(geom,mat,x,y,z,rx,ry,rz,sx,sy,sz)=>{ const m=new THREE.Mesh(geom,mat); m.position.set(x||0,y||0,z||0); m.rotation.set(rx||0,ry||0,rz||0); if(sx) m.scale.set(sx,sy,sz); g.add(m); return m; };
  const box=geo('box',()=>new THREE.BoxGeometry(1,1,1)), cone=geo('cone',()=>new THREE.ConeGeometry(0.5,1,10)), cyl=geo('cyl',()=>new THREE.CylinderGeometry(0.5,0.5,1,12)), sph=geo('sph',()=>new THREE.SphereGeometry(0.5,20,14)), tor=geo('tor',()=>new THREE.TorusGeometry(0.5,0.06,8,40)), oct=geo('oct',()=>new THREE.OctahedronGeometry(0.5,0));
  const eng=(x,y,z,r)=>{ add(sph,E,x,y,z,0,0,0,r,r,r); const s=glow('#7fdcff',r*5,0.9); s.position.set(x-r*0.4,y,z); g.add(s); };
  switch(t){
    case 'interceptor': add(cone,M,0.05,0,0,0,0,-Math.PI/2,0.12,0.32,0.12); add(box,M,-0.05,0,0,0,0,0,0.12,0.02,0.34); eng(-0.13,0,0,0.04); break;
    case 'escort': add(cone,M,0.08,0,0,0,0,-Math.PI/2,0.13,0.46,0.13); add(box,Dk,-0.1,0,0,0,0,0,0.16,0.03,0.3); add(box,M,-0.1,0.05,0,0,0,0,0.12,0.1,0.02); eng(-0.18,0,0,0.05); break;
    case 'cruiser': add(box,M,0,0,0,0,0,0,0.6,0.1,0.14); add(cone,M,0.38,0,0,0,0,-Math.PI/2,0.09,0.18,0.09); add(box,Dk,-0.08,0,0,0,0,0,0.22,0.04,0.42); add(box,Dk,0.05,0.09,0,0,0,0,0.14,0.08,0.06); eng(-0.32,0,0.04,0.045); eng(-0.32,0,-0.04,0.045); break;
    case 'carrier': add(box,M,0,0,0,0,0,0,0.7,0.12,0.3); add(box,Dk,0.02,0.065,0,0,0,0,0.6,0.01,0.12); add(box,Dk,-0.05,0.12,0.11,0,0,0,0.12,0.12,0.06); add(cyl,Dk,-0.38,0,0.09,0,0,Math.PI/2,0.1,0.12,0.1); add(cyl,Dk,-0.38,0,-0.09,0,0,Math.PI/2,0.1,0.12,0.1); eng(-0.45,0,0.09,0.05); eng(-0.45,0,-0.09,0.05); break;
    case 'dread': { const sh=geo('wedge',()=>{ const s=new THREE.Shape(); s.moveTo(0.55,0); s.lineTo(-0.4,0.28); s.lineTo(-0.48,0); s.lineTo(-0.4,-0.28); s.closePath(); const e=new THREE.ExtrudeGeometry(s,{depth:0.14,bevelEnabled:true,bevelSize:0.02,bevelThickness:0.02,bevelSegments:1}); e.rotateX(Math.PI/2); e.translate(0,0.07,0); return e; });
      add(sh,M,0,0,0); [[0.15,0],[-0.08,0.1],[-0.08,-0.1]].forEach(([x,z])=>{ add(cyl,Dk,x,0.11,z,0,0,0,0.08,0.06,0.08); add(box,Dk,x+0.07,0.12,z,0,0,0,0.12,0.02,0.02); }); add(box,Dk,-0.25,0.15,0,0,0,0,0.12,0.14,0.08); eng(-0.5,0,0.12,0.06); eng(-0.5,0,-0.12,0.06); eng(-0.5,0,0,0.06); break; }
    case 'bastion': add(sph,M,0,0,0,0,0,0,0.6,0.6,0.6); { const r=add(tor,Dk,0,0,0,Math.PI/2.3,0,0,1.0,1.0,1.0); r.userData.spinZ=0.6; } add(sph,new THREE.MeshBasicMaterial({color:'#ff3b30'}),0.27,0.08,0,0,0,0,0.12,0.12,0.12); break;
    case 'flagship': add(box,M,0,0,0,0,0,0,0.85,0.12,0.18); add(cone,M,0.55,0,0,0,0,-Math.PI/2,0.11,0.3,0.11); add(box,M,-0.15,0.02,0,0.4,0,0,0.3,0.03,0.6); add(box,M,-0.15,0.02,0,-0.4,0,0,0.3,0.03,0.6); add(box,Dk,-0.05,0.14,0,0,0,0,0.22,0.16,0.08);
      { const core=add(sph,new THREE.MeshBasicMaterial({color:'#fff3c0'}),0.12,0.08,0,0,0,0,0.08,0.08,0.08); const gl=glow(col,0.5,0.9); gl.position.set(0.12,0.1,0); g.add(gl); } eng(-0.46,0,0.06,0.06); eng(-0.46,0,-0.06,0.06); break;
    case 'warden': add(oct,new THREE.MeshStandardMaterial({color:'#2a2030',metalness:0.8,roughness:0.3}),0,0,0,0,0,0,0.5,0.6,0.5); add(sph,new THREE.MeshBasicMaterial({color:'#ff3050'}),0.14,0,0,0,0,0,0.11,0.11,0.11); { const gl=glow('#ff3050',0.45,0.9); gl.position.set(0.16,0,0); g.add(gl); } break;
    default: add(sph,M,0,0,0,0,0,0,0.15,0.15,0.15);
  }
  return g; }
const SHIP_SCALE={interceptor:0.9,escort:1,cruiser:1,carrier:1,dread:1.05,bastion:1,flagship:1.05,warden:1.2};
function planetMesh(pl,s,r){ const g=new THREE.Group();
  const key=pl.throne?'eq_throne':pl.homeOf!==undefined?((pl.seed%2)?'eq_verdant':'eq_harmonic'):('eq_'+(pl.trait||'barren'));
  const tex=imgTex(key); const fc=pl.homeOf!==undefined?s.players[pl.homeOf].color:null;
  const tint=fc? new THREE.Color(fc).lerp(new THREE.Color('#ffffff'),0.45) : new THREE.Color('#ffffff').offsetHSL(((pl.seed%100)/100-0.5)*0.08,0,0);
  const mat=new THREE.MeshStandardMaterial({map:tex,color:tint,roughness:0.85,metalness:0.05,emissive:pl.throne?'#3a2400':'#000000',emissiveIntensity:pl.throne?0.4:0});
  const ball=new THREE.Mesh(geo('planet',()=>new THREE.SphereGeometry(1,40,28)),mat); ball.scale.setScalar(r); ball.rotation.y=pl.seed%7; ball.rotation.z=0.3; ball.userData.spinY=0.12+(pl.seed%5)*0.03; g.add(ball);
  const atm=new THREE.Mesh(geo('atm',()=>new THREE.SphereGeometry(1,32,20)),new THREE.MeshBasicMaterial({color:fc||(pl.trait==='forge'?'#ff8a3d':pl.trait==='verdant'?'#7fdcff':pl.trait==='harmonic'?'#c58cff':'#9fb0c8'),transparent:true,opacity:0.14,side:THREE.BackSide,blending:THREE.AdditiveBlending,depthWrite:false}));
  atm.scale.setScalar(r*1.14); g.add(atm);
  if(pl.throne){ const ring=new THREE.Mesh(geo('ringT',()=>new THREE.TorusGeometry(1,0.035,8,80)),new THREE.MeshStandardMaterial({color:'#f2c14e',metalness:0.9,roughness:0.25,emissive:'#7a5010',emissiveIntensity:0.5}));
    ring.scale.setScalar(r*1.6); ring.rotation.x=Math.PI/2.4; g.add(ring); const ring2=ring.clone(); ring2.scale.setScalar(r*1.85); g.add(ring2);
    for(let i=0;i<7;i++){ const a=i/7*6.283; const sp=new THREE.Mesh(geo('crown',()=>new THREE.ConeGeometry(0.06,0.35,6)),ring.material); sp.position.set(Math.cos(a)*r*0.45,r*0.98,Math.sin(a)*r*0.45); sp.lookAt(0,r*3,0); sp.rotateX(Math.PI/2); g.add(sp); }
    const gl=glow('#ffcf6a',r*5,0.35); g.add(gl); }
  if(pl.trait==='harmonic'&&!pl.throne){ const ring=new THREE.Mesh(geo('ringH',()=>new THREE.RingGeometry(1.3,1.75,48)),new THREE.MeshBasicMaterial({color:'#c9b0ff',transparent:true,opacity:0.35,side:THREE.DoubleSide,depthWrite:false})); ring.scale.setScalar(r); ring.rotation.x=-Math.PI/2.6; g.add(ring); }
  return g; }
function anomaly(kind){ const g=new THREE.Group();
  if(kind==='collapsar'){ const hole=new THREE.Mesh(geo('bh',()=>new THREE.SphereGeometry(0.28,32,20)),new THREE.MeshBasicMaterial({color:'#000000'})); g.add(hole);
    const disk=new THREE.Mesh(geo('disk',()=>new THREE.RingGeometry(0.34,0.95,64)),new THREE.MeshBasicMaterial({map:canvasTex('acc',(c,w,h)=>{ const gr=c.createRadialGradient(w/2,h/2,w*0.17,w/2,h/2,w/2); gr.addColorStop(0,'#fff6d0'); gr.addColorStop(0.3,'#ffb040'); gr.addColorStop(0.7,'#ff5a1a88'); gr.addColorStop(1,'#ff3a0000'); c.fillStyle=gr; c.fillRect(0,0,w,h); for(let i=0;i<40;i++){ c.strokeStyle='rgba(255,230,180,0.25)'; c.lineWidth=2; c.beginPath(); c.arc(w/2,h/2,w*0.2+Math.random()*w*0.28,Math.random()*6,Math.random()*6+1); c.stroke(); } },256,256),transparent:true,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false}));
    disk.rotation.x=-Math.PI/2.3; disk.userData.spinZ=0.9; g.add(disk); const ph=glow('#ffb040',1.4,0.35); g.add(ph); }
  if(kind==='pulsar'){ const star=new THREE.Mesh(geo('pstar',()=>new THREE.SphereGeometry(0.12,20,14)),new THREE.MeshBasicMaterial({color:'#e8f6ff'})); g.add(star); g.add(glow('#9fd8ff',1.6,0.9));
    const beams=new THREE.Group(); const bm=new THREE.MeshBasicMaterial({color:'#9fdcff',transparent:true,opacity:0.35,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
    [1,-1].forEach(d=>{ const c=new THREE.Mesh(geo('beam',()=>new THREE.ConeGeometry(0.12,1.6,16,1,true)),bm); c.position.y=d*0.85; if(d<0) c.rotation.x=Math.PI; beams.add(c); }); beams.rotation.z=0.5; beams.userData.spinY=1.6; g.add(beams); }
  if(kind==='debris'){ const n=46; const im=new THREE.InstancedMesh(geo('rock',()=>new THREE.DodecahedronGeometry(0.07,0)),new THREE.MeshStandardMaterial({color:'#4a3e36',roughness:1,metalness:0.05,flatShading:true}),n); const m=new THREE.Matrix4(), q=new THREE.Quaternion(), sc=new THREE.Vector3(), ps=new THREE.Vector3();
    for(let i=0;i<n;i++){ const a=Math.random()*6.283, r=0.15+Math.random()*0.75; ps.set(Math.cos(a)*r,(Math.random()-0.5)*0.35,Math.sin(a)*r); q.setFromEuler(new THREE.Euler(Math.random()*3,Math.random()*3,0)); const k=0.5+Math.random()*1.6; sc.set(k,k*(0.6+Math.random()*0.6),k); m.compose(ps,q,sc); im.setMatrixAt(i,m); }
    im.userData.spinY=0.08; g.add(im); }
  if(kind==='veil'){ for(let i=0;i<7;i++){ const c=glow(['#b06aff','#ff6ad5','#6a7cff'][i%3],1.1+Math.random()*0.9,0.28); c.position.set((Math.random()-0.5)*1.1,(Math.random()-0.3)*0.5,(Math.random()-0.5)*1.1); g.add(c); } }
  return g; }
function gateModel(kind){ const col=kind==='sigma'?'#55ffff':'#ff88ff'; const g=new THREE.Group();
  const ring=new THREE.Mesh(geo('gring',()=>new THREE.TorusGeometry(0.32,0.05,12,48)),new THREE.MeshStandardMaterial({color:'#2a3048',metalness:0.8,roughness:0.3,emissive:col,emissiveIntensity:0.6})); g.add(ring);
  const sw=new THREE.Mesh(geo('gdisk',()=>new THREE.CircleGeometry(0.3,40)),new THREE.MeshBasicMaterial({map:canvasTex('swirl'+kind,(c,w,h)=>{ c.translate(w/2,h/2); for(let i=0;i<120;i++){ const a=i*0.35, r=i*0.95; c.fillStyle=col+'55'; c.beginPath(); c.arc(Math.cos(a)*r*0.5,Math.sin(a)*r*0.5,6,0,7); c.fill(); } const gr=c.createRadialGradient(0,0,0,0,0,w/2); gr.addColorStop(0,'#ffffffcc'); gr.addColorStop(1,col+'00'); c.fillStyle=gr; c.fillRect(-w/2,-h/2,w,h); },128,128),transparent:true,opacity:0.55,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
  sw.userData.spinZ=-2; g.add(sw); g.add(glow(col,0.9,0.5)); return g; }
// ---------- sync dynamic contents ----------
let labels={};
function sync(s){ if(!on) return; if(s!==gameRef) build(s);
  while(dyn.children.length) dyn.remove(dyn.children[0]);
  const html=[]; labels={};
  for(const k in s.hexes){ const h=s.hexes[k]; const p=hp(h); const tile=tileOf(k);
    let edge='#4a6ad8', fillC='#3a5aff', fillO=0, lineO=0.32;
    if(h.kind==='home'){ edge=s.players[h.home].color; fillC=edge; fillO=0.14; lineO=0.8; }
    if(h.kind==='throne'){ edge='#f2c14e'; fillC='#f2c14e'; fillO=0.12; lineO=0.9; }
    if(!h.charted){ fillC='#000000'; fillO=0.35; lineO=0.18; }
    tile.userData.base={edge,fillC,fillO,lineO};
    if(!h.charted){ labels['u'+k]={x:p.x,y:0.35,z:p.z,html:`<div class="l3 unk">?</div>`}; }
    if(h.anomaly){ const a=anomaly(h.anomaly); a.position.set(p.x,0.45,p.z); dyn.add(a);
      if(h.charted&&!h.planets.length) labels['a'+k]={x:p.x,y:-0.05,z:p.z+0.55,html:`<div class="l3 an">${{debris:'Debris Belt',veil:'Dust Veil',collapsar:'Collapsar',pulsar:'Pulsar'}[h.anomaly]}</div>`}; }
    if(h.gate){ const gm=gateModel(h.gate); gm.position.set(p.x+0.55,0.6,p.z-0.5); dyn.add(gm); labels['g'+k]={x:p.x+0.55,y:0.6,z:p.z-0.5,html:`<div class="l3 gate" style="color:${h.gate==='sigma'?'#5ff':'#f8f'}">${h.gate==='sigma'?'σ':'τ'}</div>`}; }
    // planets
    if(h.charted&&h.planets.length){ const slots=h.planets.length===1?[{x:-0.12,z:-0.1}]:[{x:-0.38,z:-0.22},{x:0.36,z:0.14}];
      h.planets.forEach((pid,i)=>{ const pl=s.planets[pid]; const sl=slots[i]; const r=pl.throne?0.46:Math.min(0.4,0.21+0.04*(pl.res+pl.inf))*(h.planets.length>1?0.82:1);
        const m=planetMesh(pl,s,r); const py=0.45; m.position.set(p.x+sl.x,py,p.z+sl.z); m.userData.bob=pl.seed%10; dyn.add(m);
        const oc=pl.owner===null||pl.owner===undefined?null:(pl.owner<0?'#ff4060':s.players[pl.owner].color);
        if(oc){ const orb=new THREE.Mesh(geo('orb',()=>new THREE.TorusGeometry(1,0.018,6,72)),new THREE.MeshBasicMaterial({color:oc,transparent:true,opacity:0.9})); orb.scale.setScalar(r*1.45); orb.rotation.x=Math.PI/2; orb.position.copy(m.position); dyn.add(orb); }
        if(s.units.some(u=>u.pl===pid&&u.t==='shipyard')){ const st=new THREE.Group(); const ring=new THREE.Mesh(geo('yard',()=>new THREE.TorusGeometry(1,0.03,4,6)),shipMat(oc||'#ffffff')); st.add(ring); for(let j=0;j<3;j++){ const b=new THREE.Mesh(geo('box',()=>new THREE.BoxGeometry(1,1,1)),darkMat()); b.scale.set(0.12,0.05,0.05); b.position.set(Math.cos(j*2.1),0,Math.sin(j*2.1)); st.add(b); }
          st.scale.setScalar(r*1.75); st.rotation.x=Math.PI/2.2; st.position.copy(m.position); st.userData.spinZ=0.35; dyn.add(st); }
        // label (HTML overlay)
        const gr={}; s.units.filter(u=>u.pl===pid&&u.t!=='shipyard').forEach(u=>{ const kk=u.o+':'+u.t; gr[kk]=(gr[kk]||0)+1; });
        const ground=Object.entries(gr).map(([kk,n])=>{ const [o,t]=kk.split(':'); const col=+o<0?'#ff4060':s.players[+o].color; const ic=t==='bulwark'?'▲':t==='walker'?'◆':'●'; return `<span style="color:${col}">${ic}${n}</span>`; }).join('');
        labels['p'+pid]={x:m.position.x,y:py-r-0.08,z:m.position.z,html:`<div class="l3 pl${pl.exh?' exh':''}${pl.throne||pl.homeOf!==undefined?' key':''}" ${oc?`style="--oc:${oc}"`:''}><b class="nm">${esc(pl.name)}</b><span class="st"><i class="r">⬢${NT.planetRes(s,pid)}</i><i class="f">✦${pl.inf}</i>${ground?`<i class="gr">${ground}</i>`:''}</span></div>`}; }); }
    // fleets: one 3D model per ship type, in a small orbiting formation per owner
    const fl={}; s.units.filter(u=>u.hex===k&&!u.pl).forEach(u=>{ (fl[u.o]=fl[u.o]||{})[u.t]=(fl[u.o][u.t]||0)+1; });
    const owners=Object.keys(fl);
    owners.forEach((o,oi)=>{ const col=+o<0?'#ff4060':s.players[+o].color; const fid=+o<0?null:s.players[+o].faction; const grp=new THREE.Group(); const types=Object.keys(fl[o]).filter(t=>!['troop','walker','wtroop'].includes(t)).sort((a,b)=>NT_DATA.SHIP_ORDER.indexOf(a)-NT_DATA.SHIP_ORDER.indexOf(b));
      types.forEach((t,i)=>{ const m=shipModel(t,col,fid); const sc=0.42*(SHIP_SCALE[t]||1); m.scale.setScalar(sc); const row=Math.floor(i/3), colI=i%3; m.position.set(-row*0.42-Math.abs(colI-1)*0.16, (colI-1)*0.06, (colI-1)*0.3); m.userData.bob=i+oi; grp.add(m); });
      const ang=(owners.length>1? oi/owners.length*6.283 : 0.6); const rad=0.55; grp.position.set(p.x+Math.cos(ang)*rad,1.05+oi*0.18,p.z+Math.sin(ang)*rad); grp.rotation.y=-ang-Math.PI/2; grp.userData.orbit={cx:p.x,cz:p.z,ang,rad}; dyn.add(grp);
      const chips=Object.entries(fl[o]).sort((a,b)=>NT_DATA.SHIP_ORDER.indexOf(a[0])-NT_DATA.SHIP_ORDER.indexOf(b[0])).map(([t,n])=>`<span><img src="${shipIcon(t,col)}">${n>1?n:''}</span>`).join('');
      labels['f'+k+o]={obj:grp,dy:0.32,html:`<div class="l3 fl" style="--oc:${col}">${chips}</div>`}; });
    // command tokens: glowing discs at the hex corner
    h.tokens.forEach((pi,i)=>{ const tk=new THREE.Mesh(geo('tok',()=>new THREE.CylinderGeometry(0.1,0.1,0.05,24)),new THREE.MeshStandardMaterial({color:s.players[pi].color,emissive:s.players[pi].color,emissiveIntensity:0.6,metalness:0.4,roughness:0.3}));
      tk.position.set(p.x-0.6+i*0.05,0.05+i*0.06,p.z-0.55); dyn.add(tk); });
  }
  // HTML label layer
  lbl.innerHTML=Object.entries(labels).map(([id,L])=>`<div class="l3w" data-l="${id}">${L.html}</div>`).join('');
  lbl.querySelectorAll('[data-l]').forEach(d=>{ labels[d.dataset.l].el=d; });
}
const iconC={}; function shipIcon(t,col){ const k=t+col; if(iconC[k]) return iconC[k]; const c=document.createElement('canvas'); c.width=c.height=40; const g=c.getContext('2d');
  if(['troop','walker','wtroop'].includes(t)) ART.drawTroop(g,20,22,9,col); else ART.drawShip(g,t,20,20,t==='interceptor'?10:14,col,-Math.PI/4); return iconC[k]=c.toDataURL(); }
// ---------- input: 1 finger pans, 2 fingers pinch-zoom (toward fingers) + twist to rotate, double-tap to focus ----------
const target=new THREE.Vector3(0,0,0); let anim=null;
const plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
function groundLocal(cx,cy){ const r=R.domElement.getBoundingClientRect(); const m=new THREE.Vector2(((cx-r.left)/r.width)*2-1, -((cy-r.top)/r.height)*2+1);
  placeCamera(); ray.setFromCamera(m,cam); const hit=new THREE.Vector3(); if(!ray.ray.intersectPlane(plane,hit)) return null; return world.worldToLocal(hit); }
function clampTarget(){ const r=Math.hypot(target.x,target.z); if(r>7.5){ target.x*=7.5/r; target.z*=7.5/r; } }
function keepUnder(anchor,cx,cy){ for(let i=0;i<2;i++){ const cur=groundLocal(cx,cy); if(!cur||!anchor) return; target.x+=anchor.x-cur.x; target.z+=anchor.z-cur.z; clampTarget(); } }
function initInput(){ const c=R.domElement; const pts=new Map(); let pan=null, pinch=null, moved=false, lastTap=0;
  const mid=()=>{ const [a,b]=[...pts.values()]; return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y),ang:Math.atan2(b.y-a.y,b.x-a.x)}; };
  c.addEventListener('pointerdown',e=>{ c.setPointerCapture(e.pointerId); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); moved=false; lastInput=performance.now(); anim=null;
    if(pts.size===1) pan={x:e.clientX,y:e.clientY,anchor:groundLocal(e.clientX,e.clientY)};
    if(pts.size===2){ const m=mid(); pinch={d:m.d,dist:view.dist,ang:m.ang,yaw:view.yaw,anchor:groundLocal(m.x,m.y)}; pan=null; } });
  c.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); lastInput=performance.now();
    if(pts.size===2&&pinch){ const m=mid(); view.dist=Math.max(3.5,Math.min(36,pinch.dist*pinch.d/Math.max(10,m.d)));
      let da=m.ang-pinch.ang; if(da>Math.PI) da-=2*Math.PI; if(da<-Math.PI) da+=2*Math.PI; view.yaw=pinch.yaw+da; keepUnder(pinch.anchor,m.x,m.y); moved=true; }
    else if(pts.size===1&&pan){ if(Math.hypot(e.clientX-pan.x,e.clientY-pan.y)>8) moved=true; if(moved) keepUnder(pan.anchor,e.clientX,e.clientY); } });
  const up=e=>{ const tap=pts.size===1&&!moved; pts.delete(e.pointerId); if(pts.size<2) pinch=null;
    if(pts.size===0&&tap){ const r=c.getBoundingClientRect(); const m=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1, -((e.clientY-r.top)/r.height)*2+1); placeCamera(); ray.setFromCamera(m,cam);
      const hit=ray.intersectObjects(gridG.children.filter(o=>o.userData.key),false)[0]; const now=performance.now();
      if(hit){ const k=hit.object.userData.key; if(now-lastTap<320&&lastTap&&k===c._lastKey){ focus(k); } else if(window.NTUI) NTUI.tapHex(k); c._lastKey=k; lastTap=now; } }
    if(pts.size===1){ const v=[...pts.values()][0]; pan={x:v.x,y:v.y,anchor:groundLocal(v.x,v.y)}; } };
  c.addEventListener('pointerup',up); c.addEventListener('pointercancel',e=>{ pts.delete(e.pointerId); pinch=null; pan=null; });
  c.addEventListener('wheel',e=>{ e.preventDefault(); const anchor=groundLocal(e.clientX,e.clientY); view.dist=Math.max(3.5,Math.min(36,view.dist*(e.deltaY<0?0.88:1.12))); keepUnder(anchor,e.clientX,e.clientY); lastInput=performance.now(); },{passive:false});
}
function focus(k){ const h=gameRef&&gameRef.hexes[k]; if(!h) return; const p=hp(h); anim={tx:p.x,tz:p.z,dist:Math.min(view.dist,6.5),t0:performance.now(),fx:target.x,fz:target.z,fd:view.dist}; lastInput=performance.now(); }
function rotateBy(a){ anim=Object.assign(anim||{}, {yaw:view.yaw+a, fy:view.yaw, t0:performance.now()}); lastInput=performance.now(); }
function tiltBy(a){ view.pitch=Math.max(0.3,Math.min(1.5,view.pitch+a)); lastInput=performance.now(); }
function zoomBy(f){ view.dist=Math.max(3.5,Math.min(36,view.dist*f)); lastInput=performance.now(); }
function placeCamera(){ world.rotation.y=view.yaw; world.updateMatrixWorld(); const T=world.localToWorld(target.clone());
  cam.position.set(T.x, T.y+Math.sin(view.pitch)*view.dist, T.z+Math.cos(view.pitch)*view.dist); cam.lookAt(T); cam.updateMatrixWorld(); }
function resize(){ if(!on) return; const w=el.clientWidth||window.innerWidth, h=el.clientHeight||window.innerHeight; R.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix(); }
function reset(){ const W=window.innerWidth, H=window.innerHeight; const land=W>H*1.05; const pw=land?Math.min(420,W*0.42):0;
  cam.fov=land?42:50; cam.aspect=W/H; cam.updateProjectionMatrix();
  const tanH=Math.tan(cam.fov*Math.PI/360)*(W/H), tanV=Math.tan(cam.fov*Math.PI/360);
  const fitW=6.4/(tanH*(W-pw)/W), fitH=6.0/(tanV*(land?0.92:0.56)); view.dist=Math.max(8,Math.min(36,Math.max(fitW*0.9,fitH*0.8)));
  view.yaw=0.35; view.pitch=land?0.85:1.02; target.set(0,0,0); anim=null; lastInput=performance.now(); }
// ---------- frame ----------
let lastT=0; const v3=new THREE.Vector3();
function frame(now){ if(!on||!gameRef) return; const t=now/1000, dt=Math.min(0.05,(now-lastT)/1000||0); lastT=now;
  const w=el.clientWidth, h=el.clientHeight; if(R.domElement.width!==Math.round(w*R.getPixelRatio())) resize();
  if(G.settings.spin!==false && now-lastInput>9000) view.yaw+=dt*0.04;
  if(anim){ const k=Math.min(1,(now-anim.t0)/450), e=k*(2-k);
    if(anim.tx!==undefined){ target.x=anim.fx+(anim.tx-anim.fx)*e; target.z=anim.fz+(anim.tz-anim.fz)*e; view.dist=anim.fd+(anim.dist-anim.fd)*e; }
    if(anim.yaw!==undefined) view.yaw=anim.fy+(anim.yaw-anim.fy)*e; if(k>=1) anim=null; }
  placeCamera();
  const mc=window.NTUI&&NTUI.mapCenter?NTUI.mapCenter(w,h):{x:w/2,y:h/2}; cam.setViewOffset(w,h,w/2-mc.x,h/2-mc.y,w,h);
  const s=gameRef; const sel=new Set(window.NTUI&&NTUI.selectable?NTUI.selectable():[]); const pulse=0.5+0.5*Math.sin(t*4);
  for(const tile of gridG.children){ const k=tile.userData.key; if(!k) continue; const b=tile.userData.base||{edge:'#4a6ad8',fillC:'#3a5aff',fillO:0,lineO:0.32}; const ln=tile.userData.line;
    let fc=b.fillC, fo=b.fillO, lc=b.edge, lo=b.lineO;
    if(sel.has(k)){ fc='#5fe3ff'; fo=0.12+pulse*0.18; lc='#5fe3ff'; lo=0.95; }
    if(G.selHex===k){ fc='#ffe7a3'; fo=0.2; lc='#ffe7a3'; lo=1; }
    if(s.tac&&s.tac.hex===k){ fc=s.players[s.tac.p].color; fo=0.18+pulse*0.12; lc=fc; lo=1; }
    if(G.flash&&G.flash.hex===k&&now<G.flash.until){ fc=G.flash.color; fo=0.5*(0.5+0.5*Math.sin(t*14)); lc=fc; lo=1; }
    tile.material.color.set(fc); tile.material.opacity=fo; ln.material.color.set(lc); ln.material.opacity=lo; }
  dyn.traverse(o=>{ const u=o.userData; if(u.spinY) o.rotation.y+=dt*u.spinY; if(u.spinZ) o.rotation.z+=dt*u.spinZ;
    if(u.bob!==undefined&&o.parent===dyn){ if(u.by===undefined) u.by=o.position.y; o.position.y=u.by+Math.sin(t*1.1+u.bob)*0.035; }
    if(u.orbit){ u.orbit.ang+=dt*0.08; o.position.x=u.orbit.cx+Math.cos(u.orbit.ang)*u.orbit.rad; o.position.z=u.orbit.cz+Math.sin(u.orbit.ang)*u.orbit.rad; o.rotation.y=-u.orbit.ang-Math.PI/2; }
    if(u.bob!==undefined&&o.parent!==dyn){ if(u.by===undefined) u.by=o.position.y; o.position.y=u.by+Math.sin(t*2+u.bob)*0.02; } });
  updateArrow(now);
  R.render(scene,cam);
  // labels: project to screen, constant pixel size, declutter by zoom
  v3.set(0,0,0); world.localToWorld(v3); v3.project(cam); const ax=v3.x, ay=v3.y; v3.set(SQ3,0,0); world.localToWorld(v3); v3.project(cam);
  const hexPx=Math.hypot((v3.x-ax)*w/2,(v3.y-ay)*h/2);
  lbl.classList.toggle('far',hexPx<78); lbl.classList.toggle('vfar',hexPx<52); lbl.classList.toggle('near',hexPx>120);
  for(const id in labels){ const L=labels[id]; if(!L.el) continue; if(L.obj){ L.obj.getWorldPosition(v3); v3.y+=L.dy; } else { v3.set(L.x,L.y,L.z); world.localToWorld(v3); }
    v3.project(cam); if(v3.z>1||v3.x<-1.2||v3.x>1.2||v3.y<-1.2||v3.y>1.2){ L.el.style.display='none'; continue; }
    const sy=(1-v3.y)/2*h; if(sy<62){ L.el.style.display='none'; continue; }
    L.el.style.display=''; L.el.style.transform=`translate(${((v3.x+1)/2*w).toFixed(1)}px,${((1-v3.y)/2*h).toFixed(1)}px)`; L.el.style.zIndex=String(1000-Math.round(v3.z*1000)); }
}
let arrowObj=null;
function updateArrow(now){ const a=G.arrows; if(arrowObj&&(!a||now>a.until)){ world.remove(arrowObj); arrowObj=null; }
  if(a&&now<a.until&&gameRef.hexes[a.to]){ if(!arrowObj||arrowObj.userData.seq!==a){ if(arrowObj) world.remove(arrowObj); arrowObj=new THREE.Group(); arrowObj.userData.seq=a;
      const to=hp(gameRef.hexes[a.to]); for(const f of a.from){ if(!gameRef.hexes[f]) continue; const fr=hp(gameRef.hexes[f]);
        const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(fr.x,0.9,fr.z),new THREE.Vector3((fr.x+to.x)/2,2.4,(fr.z+to.z)/2),new THREE.Vector3(to.x,0.9,to.z));
        arrowObj.add(new THREE.Mesh(new THREE.TubeGeometry(curve,32,0.03,6,false),new THREE.MeshBasicMaterial({color:a.color,transparent:true,opacity:0.8,blending:THREE.AdditiveBlending})));
        const ship=shipModel('cruiser',a.color,null); ship.scale.setScalar(0.7); ship.userData.curve=curve; arrowObj.add(ship); }
      world.add(arrowObj); }
    const prog=Math.min(1,(1-(a.until-now)/1100)*1.3); arrowObj.children.forEach(c=>{ if(c.userData.curve){ const p=c.userData.curve.getPoint(prog), q=c.userData.curve.getPoint(Math.min(1,prog+0.02)); c.position.copy(p); c.lookAt(q); c.rotateY(-Math.PI/2); } }); }
}
function setActive(v){ if(!el) return; el.style.display=v?'block':'none'; }
return {supported, init, sync, frame, reset, setActive, rotateBy, tiltBy, zoomBy, focus, get on(){ return on; }, dbg:()=>({R,scene,dyn,cam,view})};
})();
