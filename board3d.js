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
// textures are attached only once their image has really loaded, so a missing file never turns a planet black
const texWait={};
function imgTex(key, mat){ const ent=tcache['img'+key]; if(ent&&ent.ready) return ent.tex;
  if(mat){ (texWait[key]=texWait[key]||[]).push(mat); }
  if(!ent){ const u=(typeof ART!=='undefined')&&ART.asset(key); if(!u) return null; const e={ready:false,tex:null}; tcache['img'+key]=e;
    new THREE.TextureLoader().load(u,t=>{ t.encoding=THREE.sRGBEncoding; t.anisotropy=4; e.tex=t; e.ready=true; (texWait[key]||[]).forEach(m=>{ if(key==='bg_galaxy'){ t.wrapS=THREE.MirroredRepeatWrapping; t.repeat.set(2,1); m.visible=true; } m.map=t; if(m.userData.tint) m.color.copy(m.userData.tint); if(m.userData.bump){ m.bumpMap=t; m.bumpScale=m.userData.bump; } if(m.userData.lava){ m.emissiveMap=t; } m.needsUpdate=true; }); if(key==='bg_galaxy') makeEnv(t); texWait[key]=[]; }, undefined, ()=>{ e.failed=true; }); }
  return null; }
function glowTex(col){ return canvasTex('glow'+col,(g,w,h)=>{ const gr=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2); gr.addColorStop(0,col); gr.addColorStop(0.25,col+'aa'); gr.addColorStop(1,col+'00'); g.fillStyle=gr; g.fillRect(0,0,w,h); },64,64); }
function glow(col,size,op){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(col),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:(op??1)*(look?look.glow:1)})); s.scale.set(size,size,1); return s; }
function geo(key,fn){ return gcache[key]||(gcache[key]=fn()); }
function shipMat(col){ return mcache['s'+col]||(mcache['s'+col]=new THREE.MeshStandardMaterial({color:col,metalness:0.55,roughness:0.35,emissive:col,emissiveIntensity:0.12})); }
const darkMat=()=>mcache.dark||(mcache.dark=new THREE.MeshStandardMaterial({color:'#20232e',metalness:0.7,roughness:0.4}));
const engMat=()=>mcache.eng||(mcache.eng=new THREE.MeshBasicMaterial({color:'#9fe8ff'}));

// ---------- visual effects: bloom glow, reflections, atmospheres, clouds ----------
// map looks: how bright the galaxy backdrop, nebulae, stars and glow are
const LOOKS={
  vivid:{sky:'#8890b0',neb:1,star:1,dust:0.5,bloom:0.6,exp:1.05,bg:'#02030a',glow:1},
  soft:{sky:'#30364c',neb:0.3,star:0.8,dust:0.25,bloom:0.28,exp:0.95,bg:'#03040c',glow:0.7},
  deep:{sky:'#1e2232',neb:0.15,star:0.75,dust:0.1,bloom:0.2,exp:0.95,bg:'#010207',glow:0.65},
  slate:{sky:null,neb:0,star:0.35,dust:0,bloom:0.1,exp:0.92,bg:'#0d1326',glow:0.5},
  dusk:{sky:'#c47a58',neb:0.22,star:0.55,dust:0.15,bloom:0.25,exp:0.92,bg:'#120806',glow:0.65} };
var look=LOOKS.vivid; let skyRef=null;
function setLook(name){ look=LOOKS[name]||LOOKS.vivid; if(!scene) return; scene.background=new THREE.Color(look.bg); if(skyRef&&look.sky){ skyRef.color.set(look.sky); skyRef.userData.tint=new THREE.Color(look.sky); }
  if(dustPts) dustPts.material.opacity=look.dust; if(R) R.toneMappingExposure=look.exp; if(fx&&fx.bloom) fx.bloom.strength=look.bloom; if(gameRef) sync(gameRef); }
let fx=null, envDone=false; const nebs=[], comets=[], starLayers=[]; let dustPts=null; const perf={n:0,sum:0,checked:false};
function fxWanted(){ return !(typeof G!=='undefined'&&G.settings&&G.settings.fx===false); }
const FinalShader={ uniforms:{tDiffuse:{value:null},exposure:{value:1.05}}, vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader:`uniform sampler2D tDiffuse; uniform float exposure; varying vec2 vUv;
  vec3 RRT(vec3 v){ vec3 a=v*(v+0.0245786)-0.000090537; vec3 b=v*(0.983729*v+0.4329510)+0.238081; return a/b; }
  vec3 aces(vec3 c){ const mat3 i=mat3(vec3(0.59719,0.07600,0.02840),vec3(0.35458,0.90834,0.13383),vec3(0.04823,0.01566,0.83777)); const mat3 o=mat3(vec3(1.60475,-0.10208,-0.00327),vec3(-0.53108,1.10813,-0.07276),vec3(-0.07367,-0.00605,1.07602)); c*=exposure/0.6; c=i*c; c=RRT(c); c=o*c; return clamp(c,0.0,1.0); }
  vec3 toSRGB(vec3 c){ return mix(c*12.92, pow(c,vec3(0.41666))*1.055-0.055, step(0.0031308,c)); }
  void main(){ vec4 t=texture2D(tDiffuse,vUv); gl_FragColor=vec4(toSRGB(aces(t.rgb)),1.0); }` };
const GLOW=1; const BLACK=new THREE.Color('#000000');
const AddShader={ uniforms:{tDiffuse:{value:null},k:{value:0.55}}, vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader:`uniform sampler2D tDiffuse; uniform float k; varying vec2 vUv; vec3 toSRGB(vec3 c){ return mix(c*12.92, pow(c,vec3(0.41666))*1.055-0.055, step(0.0031308,c)); }
  void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; gl_FragColor=vec4(toSRGB(clamp(c*k,0.0,1.0)),1.0); }` };
function setupFx(){ if(fx||typeof THREE.EffectComposer==='undefined'||!fxWanted()) return;
  try{ const w=el.clientWidth||innerWidth, h=el.clientHeight||innerHeight;
    const comp=new THREE.EffectComposer(R); const rp=new THREE.RenderPass(scene,cam); comp.addPass(rp);
    const bloom=new THREE.UnrealBloomPass(new THREE.Vector2(w,h),0.6,0.4,0.32); comp.addPass(bloom);
    const add=new THREE.ShaderPass(AddShader); add.material.blending=THREE.AdditiveBlending; add.material.transparent=true; add.material.depthTest=false; comp.addPass(add);
    fx={comp,bloom,add}; bloom.strength=look.bloom; comp.setPixelRatio(Math.min(1,R.getPixelRatio())); comp.setSize(w,h); }catch(e){ console.warn('fx off',e); fx=null; } }
// tag glowing things (engines, cores, beams, hex highlights, additive glows) and give ship metal real reflections
function decorate(root){ (function walk(o,inFx){ inFx=inFx||o.userData.fxRoot; const m=o.material;
    if(m){ if(inFx&&((o.isMesh&&m.type==='MeshBasicMaterial'&&!o.userData.noGlow&&(!m.transparent||m.opacity>=0.6)&&!m.map)||(o.isSprite&&m.blending===THREE.AdditiveBlending&&o.scale.x<=1.0))||o.userData.glow) o.layers.enable(GLOW);
      if(envTex&&inFx&&o.isMesh&&m.type==='MeshStandardMaterial'&&m.metalness>=0.4&&m.envMap!==envTex){ m.envMap=envTex; m.envMapIntensity=0.8; m.needsUpdate=true; } }
    for(const c of o.children) walk(c,inFx); })(root,false); }
let envTex=null;
function makeEnv(t){ if(envDone) return; envDone=true; try{ const pm=new THREE.PMREMGenerator(R); envTex=pm.fromEquirectangular(t).texture; pm.dispose(); if(dyn) decorate(dyn); }catch(e){} }
const ATM_VS='varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }';
const ATM_FS='uniform vec3 c; uniform float k; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(clamp(1.0-dot(vN,vV),0.0,1.0),3.4); gl_FragColor=vec4(c*f*k,f*0.6); }';
function atmMat(col,k){ return new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Color(col)},k:{value:k||1.6}},vertexShader:ATM_VS,fragmentShader:ATM_FS,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}); }
function cloudTex(){ return canvasTex('clouds',(g,w,h)=>{ g.clearRect(0,0,w,h); const R_=()=>Math.random();
    for(let i=0;i<260;i++){ const x=R_()*w, y=h*0.12+R_()*h*0.76, r=6+R_()*30, a=0.05+R_()*0.12; const gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,`rgba(255,255,255,${a})`); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(x-r,y-r,2*r,2*r); if(x<r){ g.fillRect(x-r+w,y-r,2*r,2*r); } }
    },512,256); }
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
  const skyMat=new THREE.MeshBasicMaterial({color:'#8890b0',side:THREE.BackSide,fog:false,visible:false}); skyRef=skyMat; { const sky=new THREE.Mesh(new THREE.SphereGeometry(300,48,24),skyMat); world.add(sky); skyMat.userData.tint=new THREE.Color('#8890b0'); skyRef=skyMat; const _w=imgTex('bg_galaxy',skyMat); } if(false){ bgt.wrapS=THREE.MirroredRepeatWrapping; bgt.repeat.set(2,1); const sky=new THREE.Mesh(new THREE.SphereGeometry(300,48,24),new THREE.MeshBasicMaterial({map:bgt,side:THREE.BackSide,color:'#8890b0',fog:false})); world.add(sky); }
  for(const [n,rad,size,op] of [[1800,140,0.55,0.9],[700,60,0.28,0.7]]){ const g=new THREE.BufferGeometry(); const p=[]; for(let i=0;i<n;i++){ const u=Math.random()*2-1, a=Math.random()*6.283, r=rad*(0.7+Math.random()*0.3), s=Math.sqrt(1-u*u); p.push(r*s*Math.cos(a), r*u*0.8, r*s*Math.sin(a)); }
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); { const sp=new THREE.Points(g,new THREE.PointsMaterial({color:'#dfe6ff',size,transparent:true,opacity:op,depthWrite:false})); sp.userData.op=op; starLayers.push(sp); world.add(sp); } }
  // drifting dust around the play area
  { const g=new THREE.BufferGeometry(); const p=[]; for(let i=0;i<500;i++){ const a=Math.random()*6.283, r=Math.random()*11; p.push(Math.cos(a)*r,(Math.random()-0.5)*3-0.6,Math.sin(a)*r); }
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); const pts=new THREE.Points(g,new THREE.PointsMaterial({color:'#8fd8ff',size:0.04,transparent:true,opacity:0.5,depthWrite:false})); pts.userData.dust=true; dustPts=pts; world.add(pts); }
  // soft nebula clouds under the galaxy
  ['#5a2b9a','#1b5f9a','#8a2f6a','#1f6a72','#6a3a1a','#3a2b8a','#7a1f4a'].forEach((c,i)=>{ const s=glow(c,9+i*2.2,0.2); const a=i*0.95; s.position.set(Math.cos(a)*(4+i*0.6),-2.2-i*0.25,Math.sin(a)*(4+i*0.6)); s.userData={o:0.2,ph:i*1.7,dir:i%2?1:-1}; nebs.push(s); world.add(s); });
  { const ct=canvasTex('comet',(g,w,h)=>{ const gr=g.createLinearGradient(0,0,w,0); gr.addColorStop(0,'rgba(160,220,255,0)'); gr.addColorStop(0.85,'rgba(200,235,255,0.55)'); gr.addColorStop(1,'rgba(255,255,255,1)'); g.fillStyle=gr; g.fillRect(0,h*0.4,w,h*0.2); },256,16);
    for(let i=0;i<3;i++){ const m=new THREE.Mesh(new THREE.PlaneGeometry(1,0.06),new THREE.MeshBasicMaterial({map:ct,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,opacity:0})); m.userData={t0:-1e9,dur:1,next:2000+i*4000}; m.layers.enable(GLOW); comets.push(m); world.add(m); } }
  gridG=new THREE.Group(); world.add(gridG); dyn=new THREE.Group(); world.add(dyn);
  { const sunL=new THREE.PointLight('#ffcf6a',1.2,9,2); sunL.position.set(0,0.8,0); world.add(sunL); }
  // envmap fallback so metal shines even before the galaxy art loads
  ray=new THREE.Raycaster(); initInput(); on=true; setupFx(); resize(); window.addEventListener('resize',resize);
}
// ---------- grid ----------
// each hex is a raised, bevelled plate with a glassy top: dark tinted glass, a glowing rim, brighter corners and a slow sheen
let plateGeo=null, plateMat=null, glassGeo=null;
function hexShape(r){ const s=new THREE.Shape(); for(let i=0;i<6;i++){ const a=Math.PI/180*(60*i-30); const x=r*Math.cos(a), y=r*Math.sin(a); i?s.lineTo(x,y):s.moveTo(x,y); } s.closePath(); return s; }
function glassMat(){ const m=new THREE.ShaderMaterial({uniforms:{uT:{value:0},uTint:{value:new THREE.Color('#5b7cff')},uGlow:{value:0.6},uDark:{value:0},uSeed:{value:Math.random()*10}},transparent:true,depthWrite:false,
  vertexShader:`varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:NOISE_GLSL+`
  uniform float uT,uGlow,uDark,uSeed; uniform vec3 uTint; varying vec2 vP;
  void main(){ vec2 q=abs(vP); float d=max(q.y*.866025+q.x*.5, q.x)/.80;          // 0 centre .. 1 at the edge (pointy-top hex, radius .92)
    float rim=smoothstep(.90,.985,d)*(1.-smoothstep(.99,1.0,d));
    float ang=atan(vP.y,vP.x); float corner=pow(max(cos(6.*ang),0.),28.)*smoothstep(.72,.98,d);
    float sheen=pow(max(0.,1.-abs(dot(vP,vec2(.7071))*2.2-mod(uT*.05+uSeed,3.)+1.5)),6.)*.5;
    float dust=fbm(vP*6.+uSeed)*.5+fbm(vP*22.-uSeed)*.25;
    vec3 glass=mix(vec3(.02,.035,.09),uTint*.35,.35+.25*(1.-d));
    vec3 col=glass*(.8+dust*.5) + uTint*rim*.95*uGlow + vec3(1.,.97,.9)*corner*.45*uGlow + vec3(.6,.75,1.)*sheen*.18;
    float a=mix(.09,.3,smoothstep(.25,1.,d))+rim*.45*uGlow+corner*.25+sheen*.05;
    col=mix(col,vec3(0.),uDark); a=mix(a,.72,uDark);
    gl_FragColor=vec4(col,a); }`}); animMats.push(m); return m; }
const hexPts=(r)=>{ const a=[]; for(let i=0;i<=6;i++){ const t=Math.PI/180*(60*i-30); a.push(new THREE.Vector3(r*Math.cos(t),0,r*Math.sin(t))); } return a; };
function build(s){ gameRef=s; while(gridG.children.length) gridG.remove(gridG.children[0]);
  const fillGeo=new THREE.CircleGeometry(0.96,6); fillGeo.rotateX(-Math.PI/2); fillGeo.rotateY(Math.PI/6);
  const lineGeo=new THREE.BufferGeometry().setFromPoints(hexPts(0.97));
  for(const k in s.hexes){ const h=s.hexes[k]; const p=hp(h);
    const fill=new THREE.Mesh(fillGeo,new THREE.MeshBasicMaterial({color:'#3a5aff',transparent:true,opacity:0.0,depthWrite:false,side:THREE.DoubleSide}));
    fill.position.set(p.x,-0.02,p.z); fill.userData.key=k; gridG.add(fill);
    const line=new THREE.Line(lineGeo,new THREE.LineBasicMaterial({color:'#4a6ad8',transparent:true,opacity:0.35})); line.position.set(p.x,0,p.z); line.layers.enable(GLOW); gridG.add(line); fill.userData.line=line;
    if(!plateGeo){ plateGeo=new THREE.ExtrudeGeometry(hexShape(0.9),{depth:0.05,bevelEnabled:true,bevelThickness:0.018,bevelSize:0.022,bevelSegments:2}); plateGeo.rotateX(-Math.PI/2);
      plateMat=new THREE.MeshStandardMaterial({color:'#1a2136',metalness:0.85,roughness:0.35,transparent:true,opacity:0.5});
      glassGeo=new THREE.CircleGeometry(0.92,6); glassGeo.rotateX(-Math.PI/2); glassGeo.rotateY(Math.PI/6); }
    const plate=new THREE.Mesh(plateGeo,plateMat); plate.position.set(p.x,-0.12,p.z); gridG.add(plate);
    const glass=new THREE.Mesh(glassGeo,glassMat()); glass.position.set(p.x,-0.045,p.z); gridG.add(glass); fill.userData.glass=glass.material; }
}
const tileOf=k=>gridG.children.find(c=>c.userData.key===k);
// ---------- 3D models ----------
let shipStyle='art';
function setShipStyle(v){ shipStyle=v==='3d'?'3d':'art'; if(gameRef) sync(gameRef); }
function photoKey(t,fid){ if(typeof ART==='undefined') return null; if(t==='flagship'&&fid&&ART.asset('flag_'+fid)) return 'flag_'+fid; const fl=fid&&typeof NT_FLEET!=='undefined'&&NT_FLEET[fid]; if(fl&&fl[t]&&ART.asset(fl[t])) return fl[t]; return ART.asset('unit_'+t)?'unit_'+t:null; }
const artCache={};
function artTex(key,cb){ let e=artCache[key]; if(e&&e.tex) return cb(e.tex); if(!e){ e=artCache[key]={tex:null,wait:[]}; new THREE.TextureLoader().load(ART.asset(key),tx=>{ tx.encoding=THREE.sRGBEncoding; tx.anisotropy=4; e.tex=tx; e.wait.forEach(f=>f(tx)); e.wait=[]; }); } e.wait.push(cb); }
// the ship's own painted art as a camera-facing miniature, floating over a soft glow in the player's colour (no stand or base)
function shipArt(t,col,fid){ const key=photoKey(t,fid); if(!key) return null; const g=new THREE.Group();
  const mat=new THREE.SpriteMaterial({transparent:true,alphaTest:0.35,depthWrite:true}); const sp=new THREE.Sprite(mat); sp.center.set(0.5,0.18); sp.scale.set(1.6,1.1,1); sp.position.y=-0.02; g.add(sp);
  artTex(key,tx=>{ mat.map=tx; mat.needsUpdate=true; const a=tx.image.width/tx.image.height; const h=1.25; sp.scale.set(h*a,h,1); });
  const halo=glow(col,1.15,0.32); halo.position.y=-0.2; g.add(halo);
  g.userData.art=true; return g; }
const badgeCache={};
function countBadge(n,col){ const key=n+col; let tx=badgeCache[key]; if(!tx){ const c=document.createElement('canvas'); c.width=96; c.height=64; const x=c.getContext('2d');
    x.fillStyle='rgba(8,12,30,0.85)'; x.strokeStyle=col; x.lineWidth=5; x.beginPath(); x.roundRect(4,4,88,56,26); x.fill(); x.stroke();
    x.fillStyle='#fff'; x.font='bold 36px system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('×'+n,48,34); tx=badgeCache[key]=new THREE.CanvasTexture(c); tx.encoding=THREE.sRGBEncoding; }
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,transparent:true,depthTest:false})); sp.renderOrder=5; sp.scale.set(0.75,0.5,1); return sp; }
function shipModel(t,col,fid){ if(shipStyle==='art'){ const a=shipArt(t,col,fid); if(a) return a; } const m=(typeof SHIPS3D!=='undefined')?SHIPS3D.build(t,fid,col):oldShip(t,col); m.userData.fxRoot=true; return m; }
function oldShip(t,col){ const g=new THREE.Group(); const M=shipMat(col), Dk=darkMat(), E=engMat();
  const add=(geom,mat,x,y,z,rx,ry,rz,sx,sy,sz)=>{ const m=new THREE.Mesh(geom,mat); m.position.set(x||0,y||0,z||0); m.rotation.set(rx||0,ry||0,rz||0); if(sx) m.scale.set(sx,sy,sz); g.add(m); return m; };
  const box=geo('box',()=>new THREE.BoxGeometry(1,1,1)), cone=geo('cone',()=>new THREE.ConeGeometry(0.5,1,10)), cyl=geo('cyl',()=>new THREE.CylinderGeometry(0.5,0.5,1,12)), sph=geo('sph',()=>new THREE.SphereGeometry(0.5,20,14)), tor=geo('tor',()=>new THREE.TorusGeometry(0.5,0.06,8,40)), oct=geo('oct',()=>new THREE.OctahedronGeometry(0.5,0));
  const eng=(x,y,z,r)=>{ add(sph,E,x,y,z,0,0,0,r,r,r); const s=glow('#7fdcff',r*5,0.9); s.position.set(x-r*0.4,y,z); g.add(s); };
  switch(t){
    case 'interceptor': add(cone,M,0.05,0,0,0,0,-Math.PI/2,0.12,0.32,0.12); add(box,M,-0.05,0,0,0,0,0,0.12,0.02,0.34); eng(-0.13,0,0,0.04); break;
    case 'escort': add(cone,M,0.08,0,0,0,0,-Math.PI/2,0.13,0.46,0.13); add(box,Dk,-0.1,0,0,0,0,0,0.16,0.03,0.3); add(box,M,-0.1,0.05,0,0,0,0,0.12,0.1,0.02); eng(-0.18,0,0,0.05); break;
    case 'lancer':
    case 'cruiser': add(box,M,0,0,0,0,0,0,0.6,0.1,0.14); add(cone,M,0.38,0,0,0,0,-Math.PI/2,0.09,0.18,0.09); add(box,Dk,-0.08,0,0,0,0,0,0.22,0.04,0.42); add(box,Dk,0.05,0.09,0,0,0,0,0.14,0.08,0.06); eng(-0.32,0,0.04,0.045); eng(-0.32,0,-0.04,0.045); break;
    case 'dropship':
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
let planetStyle='art', planetWait=false; const plTexCache={};
function setPlanetStyle(v){ planetStyle=v==='3d'?'3d':'art'; if(gameRef) sync(gameRef); }
// the painted planet art (same as the 2D map), as a camera-facing disc with its glow, tinted for homeworlds
function planetArt(pl,s,r){ if(typeof ART==='undefined') return null; const keys=['planet_barren','planet_forge','planet_harmonic','planet_throne','planet_verdant'];
  if(keys.some(k=>ART.asset(k)&&!ART.img(k))){ if(!planetWait){ planetWait=true; const t0=performance.now(); const chk=()=>{ if(keys.every(k=>!ART.asset(k)||ART.img(k))){ planetWait=false; for(const k in plTexCache) delete plTexCache[k]; if(gameRef) sync(gameRef); } else if(performance.now()-t0<15000) setTimeout(chk,250); else planetWait=false; }; setTimeout(chk,250); } return null; }
  const fc=pl.homeOf!==undefined&&s.players[pl.homeOf]?s.players[pl.homeOf].color:null; const ck=pl.id+'|'+(fc||'');
  let tx=plTexCache[ck]; if(!tx){ const cv=ART.planetSprite(pl,128,fc); tx=plTexCache[ck]=new THREE.CanvasTexture(cv); tx.encoding=THREE.sRGBEncoding; tx.anisotropy=4; }
  const g=new THREE.Group(); const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,transparent:true,depthWrite:false,alphaTest:0.02})); const k=r*2.4*(pl.throne?1.2:1); sp.scale.set(k,k,1); g.add(sp); g.userData.art=true; return g; }
function planetMesh(pl,s,r){ if(planetStyle==='art'){ const a=planetArt(pl,s,r); if(a) return a; } return planetMesh3d(pl,s,r); }
function planetMesh3d(pl,s,r){ const g=new THREE.Group();
  const key=pl.throne?'eq_throne':pl.homeOf!==undefined?((pl.seed%2)?'eq_verdant':'eq_harmonic'):('eq_'+(pl.trait||'barren'));
  const fc=pl.homeOf!==undefined?s.players[pl.homeOf].color:null;
  const tint=fc? new THREE.Color(fc).lerp(new THREE.Color('#ffffff'),0.45) : new THREE.Color('#ffffff').offsetHSL(((pl.seed%100)/100-0.5)*0.08,0,0);
  const base=pl.throne?'#e0a83a':fc?fc:{forge:'#c0582a',verdant:'#3f9a7a',harmonic:'#8a6ad0'}[pl.trait]||'#8a96a8';
  const lava=pl.trait==='forge'&&!pl.throne;
  const mat=new THREE.MeshStandardMaterial({color:base,roughness:0.82,metalness:0.05,emissive:pl.throne?'#ffb43a':lava?'#ff5a1a':'#000000',emissiveIntensity:pl.throne?0.55:lava?0.35:0,});
  mat.userData.tint=tint; mat.userData.bump=0.035; if(lava||pl.throne) mat.userData.lava=true; const tex=imgTex(key,mat); if(tex){ mat.map=tex; mat.color.copy(tint); }
  const ball=new THREE.Mesh(geo('planet',()=>new THREE.SphereGeometry(1,40,28)),mat); ball.scale.setScalar(r); ball.rotation.y=pl.seed%7; ball.rotation.z=0.3; ball.userData.spinY=0.12+(pl.seed%5)*0.03; g.add(ball);
  const acol=pl.throne?'#ffcf6a':fc||(pl.trait==='forge'?'#ff8a3d':pl.trait==='verdant'?'#7fdcff':pl.trait==='harmonic'?'#c58cff':'#9fb0c8');
  const atm=new THREE.Mesh(geo('atm',()=>new THREE.SphereGeometry(1,40,24)),atmMat(acol,pl.trait==='barren'?0.5:0.9)); atm.scale.setScalar(r*1.07); g.add(atm);
  if(!pl.throne&&pl.trait!=='forge'&&pl.trait!=='barren'){ const cl=new THREE.Mesh(geo('planet',()=>new THREE.SphereGeometry(1,40,28)),mcache.cloud||(mcache.cloud=new THREE.MeshStandardMaterial({map:cloudTex(),transparent:true,depthWrite:false,roughness:1,opacity:0.85})));
    cl.scale.setScalar(r*1.025); cl.rotation.y=pl.seed%5; cl.rotation.z=0.3; cl.userData.spinY=0.2+(pl.seed%3)*0.04; g.add(cl); }
  if(pl.throne){ const ring=new THREE.Mesh(geo('ringT',()=>new THREE.TorusGeometry(1,0.035,8,80)),new THREE.MeshStandardMaterial({color:'#f2c14e',metalness:0.9,roughness:0.25,emissive:'#7a5010',emissiveIntensity:0.5}));
    ring.scale.setScalar(r*1.6); ring.rotation.x=Math.PI/2.4; g.add(ring); const ring2=ring.clone(); ring2.scale.setScalar(r*1.85); g.add(ring2);
    for(let i=0;i<7;i++){ const a=i/7*6.283; const sp=new THREE.Mesh(geo('crown',()=>new THREE.ConeGeometry(0.06,0.35,6)),ring.material); sp.position.set(Math.cos(a)*r*0.45,r*0.98,Math.sin(a)*r*0.45); sp.lookAt(0,r*3,0); sp.rotateX(Math.PI/2); g.add(sp); }
    const gl=glow('#ffcf6a',r*5,0.35); g.add(gl); }
  if(pl.owner!==null&&pl.owner!==undefined&&pl.owner>=0&&s.players[pl.owner]){ const oc=s.players[pl.owner].color; const orb=new THREE.Group(); orb.rotation.x=0.5+(pl.seed%3)*0.25; orb.rotation.z=(pl.seed%4)*0.4; orb.userData.spinY=0.6+(pl.seed%5)*0.1;
    const n=pl.homeOf!==undefined?4:2; for(let i=0;i<n;i++){ const a=i/n*6.283; const d=new THREE.Mesh(geo('sat',()=>new THREE.SphereGeometry(1,8,6)),new THREE.MeshBasicMaterial({color:oc})); d.scale.setScalar(0.015); d.position.set(Math.cos(a)*r*1.45,0,Math.sin(a)*r*1.45); d.userData.glow=true; orb.add(d); }
    g.add(orb); }
  if(pl.trait==='harmonic'&&!pl.throne){ const ring=new THREE.Mesh(geo('ringH',()=>new THREE.RingGeometry(1.3,1.75,48)),new THREE.MeshBasicMaterial({color:'#c9b0ff',transparent:true,opacity:0.35,side:THREE.DoubleSide,depthWrite:false})); ring.scale.setScalar(r); ring.rotation.x=-Math.PI/2.6; g.add(ring); }
  return g; }
const animMats=[];   // shader materials that need the clock each frame
const NOISE_GLSL=`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p*=2.03; a*=.5; } return s; }`;
// accretion disk: hot white inner edge to deep red outer edge, spiralling turbulence, the approaching side brighter
function diskMat(){ if(mcache.disk) return mcache.disk; const m=new THREE.ShaderMaterial({uniforms:{uT:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
  vertexShader:`varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:NOISE_GLSL+`
  uniform float uT; varying vec2 vP;
  void main(){ float r=length(vP); float a=atan(vP.y,vP.x); float k=clamp((r-.24)/.74,0.,1.);
    float spin=uT*(1.6/(r+.15));                                   // inner gas orbits faster
    float n=fbm(vec2(a*3.0+spin, r*9.0)); float st=fbm(vec2(a*14.0+spin*1.3, r*40.0));
    vec3 hot=vec3(1.0,.96,.88), mid=vec3(1.0,.62,.22), cold=vec3(.55,.12,.05);
    vec3 c=mix(hot,mid,smoothstep(0.,.35,k)); c=mix(c,cold,smoothstep(.35,1.,k));
    float dop=.55+.45*(.5+.5*sin(a));                               // relativistic beaming: one side brighter
    float inner=smoothstep(0.,.05,k);                                // sharp inner edge (innermost stable orbit)
    float fall=pow(1.-k,1.15);
    float I=inner*fall*(.55+.9*n)*(.75+.5*st)*dop;
    gl_FragColor=vec4(c*I*2.2, min(1.,I*1.3)); }`}); animMats.push(m); return mcache.disk=m; }
// what the eye sees right round the hole: the thin photon ring, and the far side of the disk bent up over the top (and under the bottom)
function lensTex(){ return canvasTex('lens',(g,w,h)=>{ g.clearRect(0,0,w,h); const cx=w/2, cy=h/2;
    const arc=(ry,lw,col,a0,a1)=>{ g.save(); g.translate(cx,cy); g.scale(1,ry); g.strokeStyle=col; g.lineWidth=lw; g.beginPath(); g.arc(0,0,w*0.205,a0,a1); g.restore(); g.stroke(); };
    g.globalCompositeOperation='lighter';
    const hg=g.createRadialGradient(cx,cy,w*0.17,cx,cy,w*0.5); hg.addColorStop(0,'rgba(255,170,80,0)'); hg.addColorStop(0.18,'rgba(255,170,80,0.22)'); hg.addColorStop(0.45,'rgba(255,120,40,0.06)'); hg.addColorStop(1,'rgba(255,80,20,0)'); g.fillStyle=hg; g.fillRect(0,0,w,h);
    for(let i=0;i<10;i++){ g.strokeStyle=`rgba(255,${190+i*5},${120+i*12},${0.10+i*0.02})`; g.lineWidth=10-i*0.8; g.beginPath(); g.ellipse(cx,cy-w*0.02,w*(0.27-i*0.004),w*(0.22-i*0.004),0,Math.PI*1.05,Math.PI*1.95); g.stroke(); }   // lensed far disk, over the top
    for(let i=0;i<6;i++){ g.strokeStyle=`rgba(255,180,110,${0.05+i*0.015})`; g.lineWidth=6-i*0.7; g.beginPath(); g.ellipse(cx,cy+w*0.02,w*(0.25-i*0.004),w*(0.2-i*0.004),0,Math.PI*0.08,Math.PI*0.92); g.stroke(); }    // and the fainter image under the bottom
    g.strokeStyle='rgba(255,245,225,0.95)'; g.lineWidth=2.2; g.beginPath(); g.arc(cx,cy,w*0.178,0,6.283); g.stroke();                         // photon ring
    g.strokeStyle='rgba(255,220,170,0.35)'; g.lineWidth=6; g.beginPath(); g.arc(cx,cy,w*0.18,0,6.283); g.stroke(); },256,256); }
// pulsar beam: bright at the star, fading out along its length, soft at the edges
function beamMat(){ if(mcache.beam2) return mcache.beam2; const m=new THREE.ShaderMaterial({uniforms:{uT:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
  vertexShader:`varying float vH; varying vec3 vN; varying vec3 vV; void main(){ vH=uv.y; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
  fragmentShader:`uniform float uT; varying float vH; varying vec3 vN; varying vec3 vV;
  void main(){ float along=pow(1.-vH,1.7); float edge=pow(abs(dot(vN,vV)),0.7); float flick=.85+.15*sin(uT*30.+vH*40.);
    float I=along*edge*flick; gl_FragColor=vec4(vec3(.62,.84,1.)*I*1.1, min(1.,I*.8)); }`}); animMats.push(m); return mcache.beam2=m; }
function fieldLines(){ const g=new THREE.Group(); const mat=new THREE.LineBasicMaterial({color:'#7fb8ff',transparent:true,opacity:0.1,blending:THREE.AdditiveBlending,depthWrite:false});
  for(const L of [0.38,0.55]) for(let k=0;k<4;k++){ const pts=[]; for(let i=0;i<=40;i++){ const th=0.18+i/40*(Math.PI-0.36); const r=L*Math.sin(th)**2; pts.push(new THREE.Vector3(r*Math.sin(th),r*Math.cos(th),0)); }
    const ln=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),mat); ln.rotation.y=k*Math.PI/2+(L>0.4?0.4:0); g.add(ln); }
  return g; }
function anomaly(kind){ const g=new THREE.Group(); g.userData.fxRoot=true;
  if(kind==='collapsar'){
    const hole=new THREE.Mesh(geo('bh2',()=>new THREE.SphereGeometry(0.2,40,24)),mcache.bh||(mcache.bh=new THREE.MeshBasicMaterial({color:'#000000'}))); hole.renderOrder=2; g.add(hole);
    // the disk is kept turned toward the viewer, almost edge-on, so it always reads as a bright band crossing the hole
    const face=new THREE.Group(); face.userData.faceCam=true; g.add(face);
    const disk=new THREE.Mesh(geo('disk2',()=>new THREE.RingGeometry(0.24,0.98,160,8)),diskMat()); disk.rotation.x=-Math.PI/2+0.2; face.add(disk);
    const lens=new THREE.Sprite(new THREE.SpriteMaterial({map:lensTex(),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,depthTest:false})); lens.scale.set(1.12,1.12,1); lens.renderOrder=3; g.add(lens);
    const shadow=new THREE.Sprite(new THREE.SpriteMaterial({map:canvasTex('bhshadow',(c,w,h)=>{ const gr=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2); gr.addColorStop(0,'rgba(0,0,0,1)'); gr.addColorStop(0.34,'rgba(0,0,0,1)'); gr.addColorStop(0.42,'rgba(0,0,0,0)'); gr.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=gr; c.fillRect(0,0,w,h); },128,128),transparent:true,depthWrite:false,depthTest:false}));
    shadow.scale.set(1.12,1.12,1); shadow.renderOrder=4; g.add(shadow);                     // keeps the shadow black even where the bent light passes in front
    g.add(glow('#ff9a40',1.7,0.12)); }
  if(kind==='pulsar'){
    const star=new THREE.Mesh(geo('pstar2',()=>new THREE.SphereGeometry(0.045,24,16)),mcache.pstar||(mcache.pstar=new THREE.MeshBasicMaterial({color:'#dcecff'}))); star.userData.noGlow=true; g.add(star);
    g.add(glow('#ffffff',0.16,0.8)); g.add(glow('#bfe0ff',0.34,0.35)); g.add(glow('#4f8dff',0.75,0.1));
    const spinner=new THREE.Group(); spinner.userData.spinY=2.4; g.add(spinner);
    const axis=new THREE.Group(); axis.rotation.z=0.42; spinner.add(axis);          // magnetic axis tilted off the spin axis: the lighthouse sweep
    const bg=geo('beam3',()=>new THREE.CylinderGeometry(0.07,0.008,0.7,32,10,true));
    [1,-1].forEach(d=>{ const c=new THREE.Mesh(bg,beamMat()); c.position.y=d*0.37; if(d<0) c.rotation.x=Math.PI; axis.add(c); });
    axis.add(fieldLines());
    const disc=new THREE.Mesh(geo('pdisc',()=>new THREE.RingGeometry(0.09,0.34,64)),mcache.pdisc||(mcache.pdisc=new THREE.MeshBasicMaterial({map:canvasTex('pdisc',(c,w,h)=>{ const gr=c.createRadialGradient(w/2,h/2,w*0.12,w/2,h/2,w/2); gr.addColorStop(0,'rgba(170,210,255,0.22)'); gr.addColorStop(1,'rgba(90,140,255,0)'); c.fillStyle=gr; c.fillRect(0,0,w,h); },128,128),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide})));
    disc.rotation.x=-Math.PI/2; g.add(disc); }
  if(kind==='debris'){ const n=46; const im=new THREE.InstancedMesh(geo('rock',()=>new THREE.DodecahedronGeometry(0.07,0)),new THREE.MeshStandardMaterial({color:'#4a3e36',roughness:1,metalness:0.05,flatShading:true}),n); const m=new THREE.Matrix4(), q=new THREE.Quaternion(), sc=new THREE.Vector3(), ps=new THREE.Vector3();
    for(let i=0;i<n;i++){ const a=Math.random()*6.283, r=0.15+Math.random()*0.75; ps.set(Math.cos(a)*r,(Math.random()-0.5)*0.35,Math.sin(a)*r); q.setFromEuler(new THREE.Euler(Math.random()*3,Math.random()*3,0)); const k=0.5+Math.random()*1.6; sc.set(k,k*(0.6+Math.random()*0.6),k); m.compose(ps,q,sc); im.setMatrixAt(i,m); }
    im.userData.spinY=0.08; g.add(im); }
  if(kind==='veil'){ for(let i=0;i<7;i++){ const c=glow(['#b06aff','#ff6ad5','#6a7cff'][i%3],1.1+Math.random()*0.9,0.28); c.position.set((Math.random()-0.5)*1.1,(Math.random()-0.3)*0.5,(Math.random()-0.5)*1.1); g.add(c); } }
  return g; }
function gateModel(kind){ const col=kind==='sigma'?'#55ffff':'#ff88ff'; const g=new THREE.Group(); g.userData.fxRoot=true;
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
    if(h.void){ edge='#7a40ff'; fillC='#000000'; fillO=0.8; lineO=0.4; }
    if(h.unstable){ edge='#ff5a46'; lineO=1; }
    tile.userData.base={edge,fillC,fillO,lineO};
    { const gm=tile.userData.glass; if(gm){ let tint='#5b7cff', gl=0.55, dk=0;
        if(h.anomaly) tint={pulsar:'#9fd0ff',collapsar:'#ff9a4a',debris:'#c09a70',veil:'#c46aff'}[h.anomaly]||tint;
        if(h.kind==='home'){ tint=s.players[h.home].color; gl=1; }
        if(h.kind==='throne'){ tint='#f2c14e'; gl=1; }
        if(!h.charted){ tint='#3a4466'; gl=0.3; dk=0.35; }
        if(h.void){ tint='#7a40ff'; gl=0.5; dk=0.75; }
        if(h.unstable){ tint='#ff5a46'; gl=0.9; }
        gm.uniforms.uTint.value.set(tint); gm.uniforms.uGlow.value=gl; gm.uniforms.uDark.value=dk; } }
    if(!h.charted){ labels['u'+k]={x:p.x,y:0.35,z:p.z,html:`<div class="l3 unk">?</div>`}; }
    if(h.anomaly){ const a=anomaly(h.anomaly); a.position.set(p.x,0.45,p.z); dyn.add(a);
      if(h.charted&&!h.planets.length) labels['a'+k]={x:p.x,y:-0.05,z:p.z+0.55,html:`<div class="l3 an">${(h.void?'The Void':h.unstable?'⚠ Unstable':{debris:'Debris Belt',veil:'Dust Veil',collapsar:'Collapsar',pulsar:'Pulsar'}[h.anomaly])}</div>`}; }
    if(h.gate){ const gm=gateModel(h.gate); gm.position.set(p.x+0.55,0.6,p.z-0.5); dyn.add(gm); labels['g'+k]={x:p.x+0.55,y:0.6,z:p.z-0.5,html:`<div class="l3 gate" style="color:${h.gate==='sigma'?'#5ff':'#f8f'}">${h.gate==='sigma'?'σ':'τ'}</div>`}; }
    // planets
    if(h.charted&&h.planets.length){ const slots=h.planets.length===1?[{x:-0.12,z:-0.1}]:[{x:-0.38,z:-0.22},{x:0.36,z:0.14}];
      h.planets.forEach((pid,i)=>{ const pl=s.planets[pid]; const sl=slots[i]; const r=pl.throne?0.46:Math.min(0.4,0.21+0.04*(pl.res+pl.inf))*(h.planets.length>1?0.82:1);
        const m=planetMesh(pl,s,r); const py=0.45; m.position.set(p.x+sl.x,py,p.z+sl.z); m.userData.bob=pl.seed%10; m.userData.hk=k; dyn.add(m);
        if(pl.exh){ const sh=new THREE.Mesh(geo('planet',()=>new THREE.SphereGeometry(1,40,28)),mcache.exh||(mcache.exh=new THREE.MeshBasicMaterial({color:'#1a1d26',transparent:true,opacity:0.62,depthWrite:false}))); sh.scale.setScalar(r*1.03); m.add(sh); }
        const oc=pl.owner===null||pl.owner===undefined?null:(pl.owner<0?'#ff4060':s.players[pl.owner].color);
        if(oc){ const orb=new THREE.Mesh(geo('orb',()=>new THREE.TorusGeometry(1,0.018,6,72)),new THREE.MeshBasicMaterial({color:oc,transparent:true,opacity:0.9})); orb.scale.setScalar(r*1.45); orb.rotation.x=Math.PI/2; orb.position.copy(m.position); dyn.add(orb); }
        if(s.units.some(u=>u.pl===pid&&u.t==='shipyard')){ const st=new THREE.Group(); const ring=new THREE.Mesh(geo('yard',()=>new THREE.TorusGeometry(1,0.03,4,6)),shipMat(oc||'#ffffff')); st.add(ring); for(let j=0;j<3;j++){ const b=new THREE.Mesh(geo('box',()=>new THREE.BoxGeometry(1,1,1)),darkMat()); b.scale.set(0.12,0.05,0.05); b.position.set(Math.cos(j*2.1),0,Math.sin(j*2.1)); st.add(b); }
          st.scale.setScalar(r*1.75); st.rotation.x=Math.PI/2.2; st.position.copy(m.position); st.userData.spinZ=0.35; dyn.add(st); }
        // label (HTML overlay)
        const gr={}; s.units.filter(u=>u.pl===pid&&u.t!=='shipyard').forEach(u=>{ const kk=u.o+':'+u.t; gr[kk]=(gr[kk]||0)+1; });
        const ground=Object.entries(gr).map(([kk,n])=>{ const [o,t]=kk.split(':'); const col=+o<0?'#ff4060':s.players[+o].color; const ic=t==='bulwark'?'▲':t==='walker'?'◆':t==='barracks'?'⌂':'●'; return `<span style="color:${col}">${ic}${n}</span>`; }).join('');
        labels['p'+pid]={x:m.position.x,y:py-r-0.08,z:m.position.z,html:`<div class="l3 pl${pl.exh?' exh':''}${pl.throne||pl.homeOf!==undefined?' key':''}" ${oc?`style="--oc:${oc}"`:''}><b class="nm">${esc(pl.name)}${pl.exh?' <span class="spent">SPENT</span>':''}</b><span class="st"><i class="r">⬢${NT.planetRes(s,pid)}</i><i class="f">✦${pl.inf}</i>${ground?`<i class="gr">${ground}</i>`:''}</span></div>`}; }); }
    // fleets: one 3D model per ship type, in a small orbiting formation per owner
    const fl={}; s.units.filter(u=>u.hex===k&&!u.pl).forEach(u=>{ (fl[u.o]=fl[u.o]||{})[u.t]=(fl[u.o][u.t]||0)+1; });
    const owners=Object.keys(fl);
    owners.forEach((o,oi)=>{ const col=+o<0?'#ff4060':s.players[+o].color; const fid=+o<0?null:s.players[+o].faction; const grp=new THREE.Group(); const types=Object.keys(fl[o]).filter(t=>!['troop','walker','wtroop'].includes(t)).sort((a,b)=>NT_DATA.SHIP_ORDER.indexOf(a)-NT_DATA.SHIP_ORDER.indexOf(b));
      const phone=innerWidth<760; types.forEach((t,i)=>{ const m=shipModel(t,col,fid); const sc=(m.userData.art?(phone?0.32:0.36):0.42)*(SHIP_SCALE[t]||1); m.scale.setScalar(sc); const row=Math.floor(i/3), colI=i%3; if(m.userData.art){ m.position.set(-row*(phone?0.44:0.38), row*0.05, (colI-1)*(phone?0.52:0.44)); const n=fl[o][t]; if(n>1){ const b=countBadge(n,col); b.position.set(0,1.3,0); m.add(b); } } else m.position.set(-row*0.42-Math.abs(colI-1)*0.16, (colI-1)*0.06, (colI-1)*0.3); m.userData.bob=i+oi; grp.add(m); });
      const ang=(owners.length>1? oi/owners.length*6.283 : 0.6); const rad=0.55; grp.position.set(p.x+Math.cos(ang)*rad,1.05+oi*0.18,p.z+Math.sin(ang)*rad); grp.rotation.y=-ang-Math.PI/2; grp.userData.orbit={cx:p.x,cz:p.z,ang,rad}; grp.userData.hk=k; dyn.add(grp);
      const chips=Object.entries(fl[o]).sort((a,b)=>NT_DATA.SHIP_ORDER.indexOf(a[0])-NT_DATA.SHIP_ORDER.indexOf(b[0])).map(([t,n])=>`<span><img src="${shipIcon(t,col)}">${n>1?n:''}</span>`).join('');
      labels['f'+k+o]={obj:grp,dy:0.32,html:`<div class="l3 fl" style="--oc:${col}">${chips}</div>`}; });
    // command tokens: glowing discs at the hex corner
    { const cur=s.await&&s.await.p!=null?s.await.p:null; if(cur!==null&&h.tokens.includes(cur)&&!(s.tac&&s.tac.hex===k)){ const rf=new THREE.Mesh(geo('hexfill',()=>{ const g=new THREE.CircleGeometry(0.98,6); g.rotateX(-Math.PI/2); g.rotateY(Math.PI/6); return g; }),mcache.used||(mcache.used=new THREE.MeshBasicMaterial({color:'#ff3b3b',transparent:true,opacity:0.12,depthWrite:false}))); rf.position.set(p.x,0.012,p.z); rf.userData.noGlow=true; dyn.add(rf); } }
    if(h.tokens.length){ labels['tk'+k]={x:p.x-0.5,y:0.42,z:p.z-0.5,html:`<div class="l3 tk">${h.tokens.map(pi=>`<i style="--oc:${s.players[pi].color}" title="Activated by ${esc(s.players[pi].name)}">⚑</i>`).join('')}</div>`}; }
    if(s.tac&&s.tac.hex===k){ const col=s.players[s.tac.p].color; const rg=new THREE.Mesh(geo('actring',()=>{ const g=new THREE.RingGeometry(0.86,0.97,6); g.rotateX(-Math.PI/2); g.rotateY(Math.PI/6); return g; }),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.85,side:THREE.DoubleSide,depthWrite:false})); rg.position.set(p.x,0.03,p.z); dyn.add(rg);
      labels['ac'+k]={x:p.x,y:0.05,z:p.z+0.9,html:`<div class="l3 acttag" style="--oc:${col}">ACTIVE · ${esc(s.players[s.tac.p].name)}</div>`}; }
    h.tokens.forEach((pi,i)=>{ const tk=new THREE.Mesh(geo('tok',()=>new THREE.CylinderGeometry(0.1,0.1,0.05,24)),new THREE.MeshStandardMaterial({color:s.players[pi].color,emissive:s.players[pi].color,emissiveIntensity:0.6,metalness:0.4,roughness:0.3}));
      tk.position.set(p.x-0.6+i*0.05,0.05+i*0.06,p.z-0.55); dyn.add(tk); });
  }
  // HTML label layer
  decorate(dyn);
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
function clampTarget(){ const lim=7.5*(((gameRef&&gameRef.mapR)||3)/3); const r=Math.hypot(target.x,target.z); if(r>lim){ target.x*=lim/r; target.z*=lim/r; } }
function keepUnder(anchor,cx,cy){ for(let i=0;i<2;i++){ const cur=groundLocal(cx,cy); if(!cur||!anchor) return; target.x+=anchor.x-cur.x; target.z+=anchor.z-cur.z; clampTarget(); } }
function initInput(){ const c=R.domElement; const pts=new Map(); let pan=null, pinch=null, moved=false, lastTap=0;
  const mid=()=>{ const [a,b]=[...pts.values()]; return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y),ang:Math.atan2(b.y-a.y,b.x-a.x)}; };
  // desktop: hold the scroll wheel (middle button) and drag to orbit. Left/right turns the map, up/down tilts it
  let orbit=null;
  c.addEventListener('mousedown',e=>{ if(e.button===1) e.preventDefault(); });
  c.addEventListener('auxclick',e=>{ if(e.button===1) e.preventDefault(); });
  c.addEventListener('pointerdown',e=>{ if(e.pointerType==='mouse'&&e.button===1){ e.preventDefault(); c.setPointerCapture(e.pointerId); orbit={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch}; anim=null; lastInput=performance.now(); c.style.cursor='grabbing'; } },true);
  c.addEventListener('pointermove',e=>{ if(!orbit||e.pointerId!==orbit.id) return; view.yaw=orbit.yaw+(e.clientX-orbit.x)*0.008; view.pitch=Math.max(0.3,Math.min(1.5,orbit.pitch-(e.clientY-orbit.y)*0.005)); lastInput=performance.now(); e.stopImmediatePropagation(); },true);
  const endOrbit=e=>{ if(orbit&&e.pointerId===orbit.id){ orbit=null; c.style.cursor=''; e.stopImmediatePropagation(); } };
  c.addEventListener('pointerup',endOrbit,true); c.addEventListener('pointercancel',endOrbit,true);
  c.addEventListener('pointerdown',e=>{ if(e.pointerType==='mouse'&&e.button!==0) return; c.setPointerCapture(e.pointerId); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); moved=false; lastInput=performance.now(); anim=null;
    if(pts.size===1) pan={x:e.clientX,y:e.clientY,anchor:groundLocal(e.clientX,e.clientY)};
    if(pts.size===2){ const m=mid(); pinch={d:m.d,dist:view.dist,ang:m.ang,yaw:view.yaw,anchor:groundLocal(m.x,m.y)}; pan=null; } });
  c.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); lastInput=performance.now();
    if(pts.size===2&&pinch){ const m=mid(); view.dist=Math.max(3.5,Math.min(48,pinch.dist*pinch.d/Math.max(10,m.d)));
      let da=m.ang-pinch.ang; if(da>Math.PI) da-=2*Math.PI; if(da<-Math.PI) da+=2*Math.PI; view.yaw=pinch.yaw+da; keepUnder(pinch.anchor,m.x,m.y); moved=true; }
    else if(pts.size===1&&pan){ if(Math.hypot(e.clientX-pan.x,e.clientY-pan.y)>8) moved=true; if(moved) keepUnder(pan.anchor,e.clientX,e.clientY); } });
  const up=e=>{ const tap=pts.size===1&&!moved; pts.delete(e.pointerId); if(pts.size<2) pinch=null;
    if(pts.size===0&&tap){ const r=c.getBoundingClientRect(); const m=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1, -((e.clientY-r.top)/r.height)*2+1); placeCamera(); ray.setFromCamera(m,cam);
      const now=performance.now(); let k=null;
      for(const h of ray.intersectObjects(dyn.children,true)){ let o=h.object; while(o&&!o.userData.hk&&o!==dyn) o=o.parent; if(o&&o.userData.hk){ k=o.userData.hk; break; } }
      if(!k){ const th=ray.intersectObjects(gridG.children.filter(o=>o.userData.key),false)[0]; if(th) k=th.object.userData.key; }
      if(!k&&e.pointerType!=='mouse'){ const g=groundLocal(e.clientX,e.clientY); if(g){ let best=null,bd=1.6; for(const t of gridG.children){ if(!t.userData.key) continue; const d=Math.hypot(t.position.x-g.x,t.position.z-g.z); if(d<bd){ bd=d; best=t.userData.key; } } k=best; } }
      if(k){ if(now-lastTap<320&&lastTap&&k===c._lastKey){ focus(k); } else if(window.NTUI) NTUI.tapHex(k); c._lastKey=k; lastTap=now; } }
    if(pts.size===1){ const v=[...pts.values()][0]; pan={x:v.x,y:v.y,anchor:groundLocal(v.x,v.y)}; } };
  c.addEventListener('pointerup',up); c.addEventListener('pointercancel',e=>{ pts.delete(e.pointerId); pinch=null; pan=null; });
  c.addEventListener('wheel',e=>{ e.preventDefault(); const anchor=groundLocal(e.clientX,e.clientY); view.dist=Math.max(3.5,Math.min(48,view.dist*(e.deltaY<0?0.88:1.12))); keepUnder(anchor,e.clientX,e.clientY); lastInput=performance.now(); },{passive:false});
}
function pickAt(cx,cy){ if(!on||!R) return null; const r=R.domElement.getBoundingClientRect(); if(!r.width) return null; const m=new THREE.Vector2(((cx-r.left)/r.width)*2-1, -((cy-r.top)/r.height)*2+1); placeCamera(); ray.setFromCamera(m,cam);
  for(const h of ray.intersectObjects(dyn.children,true)){ let o=h.object; while(o&&!o.userData.hk&&o!==dyn) o=o.parent; if(o&&o.userData.hk) return o.userData.hk; }
  const th=ray.intersectObjects(gridG.children.filter(o=>o.userData.key),false)[0]; return th?th.object.userData.key:null; }
function panBy(dx,dy){ if(!R) return; const r=R.domElement.getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2, st=Math.min(r.width,r.height)*0.12; const a=groundLocal(cx,cy); if(!a) return; keepUnder(a,cx-dx*st,cy-dy*st); anim=null; lastInput=performance.now(); }
function focus(k){ const h=gameRef&&gameRef.hexes[k]; if(!h) return; const p=hp(h); anim={tx:p.x,tz:p.z,dist:Math.min(view.dist,6.5),t0:performance.now(),fx:target.x,fz:target.z,fd:view.dist}; lastInput=performance.now(); }
function rotateBy(a){ anim=Object.assign(anim||{}, {yaw:view.yaw+a, fy:view.yaw, t0:performance.now()}); lastInput=performance.now(); }
function tiltBy(a){ view.pitch=Math.max(0.3,Math.min(1.5,view.pitch+a)); lastInput=performance.now(); }
function zoomBy(f){ view.dist=Math.max(3.5,Math.min(48,view.dist*f)); lastInput=performance.now(); }
function placeCamera(){ world.rotation.y=view.yaw; world.updateMatrixWorld(); const T=world.localToWorld(target.clone());
  cam.position.set(T.x, T.y+Math.sin(view.pitch)*view.dist, T.z+Math.cos(view.pitch)*view.dist); cam.lookAt(T); cam.updateMatrixWorld(); }
function resize(){ if(!on) return; const w=el.clientWidth||window.innerWidth, h=el.clientHeight||window.innerHeight; R.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix(); if(fx){ fx.comp.setPixelRatio(Math.min(1,R.getPixelRatio())); fx.comp.setSize(w,h); } }
function reset(){ const W=window.innerWidth, H=window.innerHeight; const land=W>H*1.05; const pw=land?Math.min(420,W*0.42):0;
  cam.fov=land?42:50; cam.aspect=W/H; cam.updateProjectionMatrix();
  const tanH=Math.tan(cam.fov*Math.PI/360)*(W/H), tanV=Math.tan(cam.fov*Math.PI/360);
  const mk=(((typeof G!=='undefined'&&G.s&&G.s.mapR)||3)===3)?1:1.45; const fitW=6.4*mk/(tanH*(W-pw)/W), fitH=6.0*mk/(tanV*(land?0.92:0.56)); view.dist=Math.max(8,Math.min(48,Math.max(fitW*0.9,fitH*0.8)));
  view.yaw=0.35; view.pitch=land?0.85:1.02; target.set(0,0,0); anim=null; lastInput=performance.now(); }
// ---------- frame ----------
let lastT=0; const v3=new THREE.Vector3(); let rangeG=null, rangeKey='';
function frame(now){ if(!on||!gameRef) return; const t=now/1000, dt=Math.min(0.05,(now-lastT)/1000||0); lastT=now;
  const w=el.clientWidth, h=el.clientHeight; if(R.domElement.width!==Math.round(w*R.getPixelRatio())) resize();
  if(G.settings.spin===true && now-lastInput>9000) view.yaw+=dt*0.04;
  if(anim){ const k=Math.min(1,(now-anim.t0)/450), e=k*(2-k);
    if(anim.tx!==undefined){ target.x=anim.fx+(anim.tx-anim.fx)*e; target.z=anim.fz+(anim.tz-anim.fz)*e; view.dist=anim.fd+(anim.dist-anim.fd)*e; }
    if(anim.yaw!==undefined) view.yaw=anim.fy+(anim.yaw-anim.fy)*e; if(k>=1) anim=null; }
  placeCamera();
  const mc=window.NTUI&&NTUI.mapCenter?NTUI.mapCenter(w,h):{x:w/2,y:h/2}; cam.setViewOffset(w,h,w/2-mc.x,h/2-mc.y,w,h);
  const s=gameRef; const sel=new Set(window.NTUI&&NTUI.selectable?NTUI.selectable():[]); const pulse=0.5+0.5*Math.sin(t*4); const rng=(window.NTUI&&NTUI.rangeMap&&NTUI.rangeMap())||{};
  for(const tile of gridG.children){ const k=tile.userData.key; if(!k) continue; const b=tile.userData.base||{edge:'#4a6ad8',fillC:'#3a5aff',fillO:0,lineO:0.32}; const ln=tile.userData.line;
    let fc=b.fillC, fo=b.fillO, lc=b.edge, lo=b.lineO;
    if(sel.has(k)){ fc='#5fe3ff'; fo=0.12+pulse*0.18; lc='#5fe3ff'; lo=0.95; }
    if(G.selHex===k){ fc='#ffe7a3'; fo=0.2; lc='#ffe7a3'; lo=1; }
    if(s.tac&&s.tac.hex===k){ fc=s.players[s.tac.p].color; fo=0.18+pulse*0.12; lc=fc; lo=1; }
    if(G.flash&&G.flash.hex===k&&now<G.flash.until){ fc=G.flash.color; fo=0.5*(0.5+0.5*Math.sin(t*14)); lc=fc; lo=1; }
    tile.material.color.set(fc); tile.material.opacity=fo; ln.material.color.set(lc); ln.material.opacity=lo; }
  { const rk=Object.keys(rng).sort().map(k=>k+rng[k]).join(','); if(rk!==rangeKey){ rangeKey=rk; if(rangeG){ world.remove(rangeG); rangeG=null; }
      if(rk){ rangeG=new THREE.Group(); const rg=geo('rangering',()=>{ const g=new THREE.RingGeometry(0.78,0.93,6); g.rotateX(-Math.PI/2); g.rotateY(Math.PI/6); return g; }); const fg=geo('rangefill',()=>{ const g=new THREE.CircleGeometry(0.78,6); g.rotateX(-Math.PI/2); g.rotateY(Math.PI/6); return g; });
        const mA=new THREE.MeshBasicMaterial({color:'#0c8a3c',transparent:true,opacity:0.8,depthWrite:false}), mS=new THREE.MeshBasicMaterial({color:'#3f7a57',transparent:true,opacity:0.45,depthWrite:false});
        const fA=new THREE.MeshBasicMaterial({color:'#1aff6a',transparent:true,opacity:0.1,depthWrite:false}), fS=new THREE.MeshBasicMaterial({color:'#a8ffc8',transparent:true,opacity:0.06,depthWrite:false});
        for(const k in rng){ const tl=tileOf(k); if(!tl) continue; const all=rng[k]==='all'; const r=new THREE.Mesh(rg,all?mA:mS); r.position.set(tl.position.x,0.03,tl.position.z); r.layers.enable(GLOW); rangeG.add(r); const f=new THREE.Mesh(fg,all?fA:fS); f.position.set(tl.position.x,0.02,tl.position.z); rangeG.add(f); }
        rangeG.userData.mats=[mA,mS]; world.add(rangeG); } }
    if(rangeG){ const [mA,mS]=rangeG.userData.mats; mA.opacity=0.6+0.3*pulse; mS.opacity=0.45+0.2*pulse; } }
  for(const m of animMats) m.uniforms.uT.value=t;
  dyn.traverse(o=>{ if(o.userData.faceCam){ o.parent.updateMatrixWorld(); const pq=new THREE.Quaternion(); o.parent.getWorldQuaternion(pq); o.quaternion.copy(pq.invert().multiply(cam.quaternion)); } });
  dyn.traverse(o=>{ const u=o.userData; if(u.spinY) o.rotation.y+=dt*u.spinY; if(u.spinZ) o.rotation.z+=dt*u.spinZ;
    if(u.bob!==undefined&&o.parent===dyn){ if(u.by===undefined) u.by=o.position.y; o.position.y=u.by+Math.sin(t*1.1+u.bob)*0.035; }
    if(u.orbit){ u.orbit.ang+=dt*0.08; o.position.x=u.orbit.cx+Math.cos(u.orbit.ang)*u.orbit.rad; o.position.z=u.orbit.cz+Math.sin(u.orbit.ang)*u.orbit.rad; o.rotation.y=-u.orbit.ang-Math.PI/2; }
    if(u.bob!==undefined&&o.parent!==dyn){ if(u.by===undefined) u.by=o.position.y; o.position.y=u.by+Math.sin(t*2+u.bob)*0.02; } });
  updateArrow(now);
  if(skyRef){ const want=!!look.sky&&!!skyRef.map; if(skyRef.visible!==want) skyRef.visible=want; }
  for(const n of nebs){ n.material.opacity=look.neb*n.userData.o*(0.75+0.25*Math.sin(t*0.25+n.userData.ph)); n.material.rotation+=dt*0.01*n.userData.dir; }
  if(dustPts) dustPts.rotation.y+=dt*0.006;
  starLayers.forEach((L,i)=>{ L.material.opacity=look.star*L.userData.op*(0.8+0.2*Math.sin(t*(1.3+i*0.7)+i)); });
  for(const c of comets){ const u=c.userData; if(now>u.next){ u.t0=now; u.dur=1400+Math.random()*1200; u.next=now+7000+Math.random()*9000;
      const a=Math.random()*6.283, el_=0.15+Math.random()*0.5, R0=55; u.from=new THREE.Vector3(Math.cos(a)*R0,R0*el_,Math.sin(a)*R0); const b2=a+0.5+Math.random()*0.6; u.to=new THREE.Vector3(Math.cos(b2)*R0,R0*(el_-0.2),Math.sin(b2)*R0); c.scale.set(9,9,9); }
    const k=(now-u.t0)/u.dur; if(k>=0&&k<=1){ c.position.lerpVectors(u.from,u.to,k); c.lookAt(cam.position); const dir=u.to.clone().sub(u.from); c.material.opacity=Math.sin(k*Math.PI)*0.9;
      const sp=dir.clone().project(cam); c.rotation.z=0; c.quaternion.copy(cam.quaternion); const p1=u.from.clone().project(cam), p2=u.to.clone().project(cam); c.rotateZ(Math.atan2(p2.y-p1.y,p2.x-p1.x)); } else c.material.opacity=0; }
  if(fx&&!fxWanted()){ fx=null; } else if(!fx&&fxWanted()&&!perf.off) setupFx();
  R.render(scene,cam);
  if(fx){ const bg=scene.background; scene.background=BLACK; cam.layers.set(GLOW); R.autoClear=false; try{ fx.comp.render(); }finally{ R.autoClear=true; cam.layers.set(0); scene.background=bg; } }
  if(!perf.checked&&dt>0){ perf.n++; if(perf.n>30){ perf.sum+=dt; } if(perf.n>120){ perf.checked=true; const avg=perf.sum/90; if(avg>0.04&&fx){ fx=null; perf.off=true; R.setPixelRatio(Math.min(1.5,R.getPixelRatio())); resize(); console.info('3D effects reduced for speed'); } } }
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
return {supported, init, sync, frame, setShipStyle, setPlanetStyle, setLook, lookInfo:()=>[skyRef&&skyRef.color.getHexString(), skyRef&&skyRef.visible, look.bloom, fx&&fx.bloom.strength], reset, setActive, rotateBy, tiltBy, zoomBy, focus, pickAt, panBy, get on(){ return on; }, dbg:()=>({R,scene,dyn,cam,view,fx:!!fx,fxo:fx,perf})};
})();
