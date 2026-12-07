// ================= AURELION — detailed procedural 3D ships =================
const SHIPS3D = (function(){
const cache={}, mats={}, texs={};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const STYLE={solari:'sleek',velkari:'sleek',hesperine:'sleek',vrex:'organic',kaastor:'organic',thaliss:'organic',kethari:'brutal',brontar:'brutal',grell:'brutal',cinder:'brutal',
  nythal:'crystal',iridane:'crystal',aegis:'angular',tzarkhet:'angular',orrin:'angular',nhalvesh:'angular'};
const ACCENT={solari:'#ffe7a3',velkari:'#ffffff',hesperine:'#c9b27a',vrex:'#ffb43a',kaastor:'#c8ff7a',thaliss:'#ff9fb0',kethari:'#ff6a20',brontar:'#ff7a2a',grell:'#ffd23f',cinder:'#ff3a1a',
  nythal:'#e6d0ff',iridane:'#ffffff',aegis:'#5fe3ff',tzarkhet:'#ffd23f',orrin:'#ffd25a',nhalvesh:'#c9a8ff'};
// ---- textures ----
function panelTex(){ if(texs.panel) return texs.panel; const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d');
  g.fillStyle='#c4c4c4'; g.fillRect(0,0,256,256); let seed=7; const R=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
  // clean armour plating: a grid of plates with slight tonal variation and crisp seams
  for(let y=0;y<256;y+=32) for(let x=0;x<256;x+=(R()<0.5?32:64)){ const v=178+R()*30|0; g.fillStyle=`rgb(${v},${v},${v})`; g.fillRect(x,y,64,32); }
  g.strokeStyle='rgba(30,30,40,0.45)'; g.lineWidth=1.2; for(let y=0;y<=256;y+=32){ g.beginPath(); g.moveTo(0,y+0.5); g.lineTo(256,y+0.5); g.stroke(); }
  for(let y=0;y<256;y+=32) for(let x=0;x<256;x+=32){ if(R()<0.55){ g.beginPath(); g.moveTo(x+0.5,y); g.lineTo(x+0.5,y+32); g.stroke(); } }
  for(let i=0;i<40;i++){ g.fillStyle='rgba(255,255,255,0.18)'; g.fillRect(R()*256,R()*256,10+R()*20,2); }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,3); t.encoding=THREE.sRGBEncoding; t.anisotropy=4; return texs.panel=t; }
function windowTex(){ if(texs.win) return texs.win; const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,128,128);
  for(let row=0;row<16;row++) for(let col=0;col<32;col++){ if(Math.random()<0.45){ g.fillStyle=Math.random()<0.8?'#ffe9b0':'#9fdcff'; g.fillRect(col*4+1,row*8+3,2,2); } }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; return texs.win=t; }
function M(key,make){ return mats[key]||(mats[key]=make()); }
function hullMat(fid,col){ return M('h'+fid,()=>new THREE.MeshStandardMaterial({color:col,map:panelTex(),metalness:0.55,roughness:0.38})); }
function darkMat(){ return M('dark',()=>new THREE.MeshStandardMaterial({color:'#3a3f4e',map:panelTex(),metalness:0.8,roughness:0.35})); }
function accMat(fid){ return M('a'+fid,()=>new THREE.MeshStandardMaterial({color:ACCENT[fid]||'#ffe7a3',metalness:0.9,roughness:0.25,emissive:ACCENT[fid]||'#ffe7a3',emissiveIntensity:0.15})); }
function glowMat(col){ return M('g'+col,()=>new THREE.MeshBasicMaterial({color:col})); }
function glassMat(col){ return M('gl'+col,()=>new THREE.MeshStandardMaterial({color:col,metalness:0.2,roughness:0.05,transparent:true,opacity:0.75,emissive:col,emissiveIntensity:0.5})); }
// ---- geometry helpers ----
function hullShape(half,depth,bevel){ // half: [[x,y],...] nose→tail along top edge; mirrored for bottom
  const s=new THREE.Shape(); s.moveTo(half[0][0],half[0][1]); for(let i=1;i<half.length;i++) s.lineTo(half[i][0],half[i][1]); for(let i=half.length-1;i>=0;i--) s.lineTo(half[i][0],-half[i][1]); s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:bevel??depth*0.25,bevelSize:bevel??depth*0.2,bevelSegments:2,curveSegments:6}); g.translate(0,0,-depth/2); g.rotateX(-Math.PI/2); return g; }
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d), cyl=(r1,r2,h,n)=>new THREE.CylinderGeometry(r1,r2,h,n||12), sph=(r,a,b)=>new THREE.SphereGeometry(r,a||16,b||12), cone=(r,h,n)=>new THREE.ConeGeometry(r,h,n||10);
function place(g,x,y,z,rx,ry,rz,sx,sy,sz){ const m=new THREE.Matrix4().compose(V(x||0,y||0,z||0),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),V(sx??1,sy??1,sz??1)); const c=g.index?g.toNonIndexed():g.clone(); c.applyMatrix4(m); return c; }
function merge(list){ let n=0; for(const g of list) n+=g.attributes.position.count; const pos=new Float32Array(n*3), nor=new Float32Array(n*3), uv=new Float32Array(n*2); let o=0;
  for(const g of list){ const p=g.attributes.position, nr=g.attributes.normal, u=g.attributes.uv; pos.set(p.array,o*3); if(nr) nor.set(nr.array,o*3); if(u) uv.set(u.array.length===p.count*2?u.array:new Float32Array(p.count*2),o*2); o+=p.count; }
  const m=new THREE.BufferGeometry(); m.setAttribute('position',new THREE.BufferAttribute(pos,3)); m.setAttribute('normal',new THREE.BufferAttribute(nor,3)); m.setAttribute('uv',new THREE.BufferAttribute(uv,2)); m.computeBoundingSphere(); return m; }
// ---- part kits ----
function turret(L,x,y,z,s,barrels){ L.dark.push(place(cyl(0.07,0.08,0.05,10),x,y,z,0,0,0,s,s,s)); L.dark.push(place(box(0.1,0.05,0.09),x,y+0.04*s,z,0,0,0,s,s,s));
  for(let i=0;i<(barrels||2);i++) L.dark.push(place(cyl(0.012,0.012,0.16,6),x+0.1*s,y+0.045*s,z+(i-(barrels-1)/2)*0.035*s,0,0,Math.PI/2,s,s,s)); }
function engine(L,E,x,y,z,r){ L.dark.push(place(cyl(r*1.15,r*0.9,r*1.6,12),x+r*0.6,y,z,0,0,Math.PI/2)); L.glow.push(place(cyl(r*0.8,r*0.8,0.01,12),x-r*0.21,y,z,0,0,Math.PI/2)); E.push([x-r*0.3,y,z,r]); }
function bridge(L,x,y,z,s){ L.hull.push(place(box(0.14,0.1,0.1),x,y+0.05*s,z,0,0,0,s,s,s)); L.dark.push(place(box(0.1,0.06,0.13),x+0.01,y+0.12*s,z,0,0,0,s,s,s)); L.glass.push(place(box(0.03,0.02,0.11),x+0.065*s,y+0.125*s,z,0,0,0,s,s,s)); L.dark.push(place(cyl(0.006,0.006,0.14,4),x-0.02,y+0.22*s,z,0,0,0,s,s,s)); }
function greebles(L,x0,x1,y,zw,n,seed){ let s=seed||3; const R=()=>{ s=(s*16807)%2147483647; return s/2147483647; }; for(let i=0;i<n;i++){ const x=x0+(x1-x0)*R(), z=(R()-0.5)*zw; L.dark.push(place(box(0.02+R()*0.05,0.01+R()*0.02,0.02+R()*0.04),x,y,z)); } }
// ---- style accents ----
function accents(L,fid,len,wid,top){ const st=STYLE[fid];
  if(st==='sleek'){ [1,-1].forEach(d=>{ const f=hullShape([[0,0],[-len*0.25,0.02],[-len*0.45,len*0.22],[-len*0.4,0.02]],0.008,0.003); L.acc.push(place(f,-len*0.05,top*0.6,d*wid*0.55,d*0.9,0,0)); }); L.acc.push(place(box(len*0.8,0.006,0.012),0,top*0.85,0)); }
  if(st==='organic'){ for(let i=0;i<4;i++){ const x=len*(0.25-i*0.18); L.hull.push(place(sph(1,12,8),x,top*0.4,0,0,0,0,len*0.11,top*1.1,wid*0.55)); [1,-1].forEach(d=>L.acc.push(place(cone(0.015,0.12,6),x,0,d*wid*0.62,d*1.3,0,0))); }
    for(let i=0;i<3;i++) L.glow.push(place(sph(0.025,8,6),len*(0.2-i*0.2),top*0.9,0)); }
  if(st==='brutal'){ [1,-1].forEach(d=>{ L.hull.push(place(box(len*0.55,top*0.9,0.03),-len*0.05,top*0.3,d*wid*0.52)); for(let i=0;i<3;i++) L.acc.push(place(cone(0.02,0.09,4),len*(0.15-i*0.2),top*0.75,d*wid*0.55,d*0.7,0,0)); }); L.glow.push(place(box(len*0.6,0.006,0.006),-len*0.05,top*0.55,wid*0.53)); L.glow.push(place(box(len*0.6,0.006,0.006),-len*0.05,top*0.55,-wid*0.53)); }
  if(st==='crystal'){ for(let i=0;i<6;i++){ const a=i/6*Math.PI*2; L.crys.push(place(new THREE.OctahedronGeometry(1,0),-len*0.1+Math.cos(a)*len*0.18,top*0.8+Math.sin(a)*0.04,Math.sin(a)*wid*0.5,0.3*i,0,0.4,0.03,0.14,0.03)); } }
  if(st==='angular'){ for(let i=0;i<5;i++) L.acc.push(place(cyl(0.05,0.05,0.008,6),len*(0.25-i*0.13),top*0.82,0,0,0,0,1,1,1)); [1,-1].forEach(d=>L.hull.push(place(hullShape([[0,0],[-len*0.3,wid*0.05],[-len*0.35,wid*0.35],[-len*0.1,wid*0.1]],0.02,0.005),len*0.05,0,d*wid*0.3,d*0.25,0,0))); }
}
// ---- hull designs (x forward, y up, z width); length ~1 ----
function design(t,L,E){
  switch(t){
    case 'interceptor': L.hull.push(hullShape([[0.55,0],[0.2,0.08],[-0.15,0.42],[-0.3,0.42],[-0.25,0.1],[-0.35,0.08]],0.06)); L.glass.push(place(sph(0.07,12,8),0.15,0.04,0,0,0,0,1.6,0.6,0.8));
      engine(L,E,-0.38,0,0.06,0.045); engine(L,E,-0.38,0,-0.06,0.045); L.dark.push(place(box(0.25,0.01,0.02),-0.15,0.02,0.32)); L.dark.push(place(box(0.25,0.01,0.02),-0.15,0.02,-0.32)); return {len:1,wid:0.8,top:0.06};
    case 'escort': L.hull.push(hullShape([[0.6,0],[0.3,0.06],[-0.1,0.09],[-0.35,0.14],[-0.45,0.1]],0.09)); L.hull.push(place(hullShape([[0.35,0],[0,0.05],[-0.3,0.05]],0.06),0,0.06,0));
      [1,-1].forEach(d=>{ L.dark.push(place(cyl(0.045,0.05,0.38,10),-0.12,0,d*0.17,0,0,Math.PI/2)); L.dark.push(place(cone(0.045,0.1,10),0.12,0,d*0.17,0,0,-Math.PI/2)); });
      turret(L,0.05,0.09,0,0.9,4); L.hull.push(place(hullShape([[0,0],[-0.15,0.02],[-0.22,0.14],[-0.18,0.02]],0.012,0.004),-0.18,0.08,0,Math.PI/2,0,0)); engine(L,E,-0.48,0,0,0.06); return {len:1.1,wid:0.36,top:0.12};
    case 'cruiser': L.hull.push(hullShape([[0.7,0],[0.45,0.07],[0.1,0.1],[-0.3,0.12],[-0.55,0.1]],0.11)); L.hull.push(place(hullShape([[0.4,0],[0.1,0.06],[-0.4,0.07]],0.07),-0.05,0.08,0));
      [1,-1].forEach(d=>{ L.hull.push(place(box(0.28,0.03,0.22),-0.12,0,d*0.2)); L.dark.push(place(cyl(0.035,0.035,0.2,8),-0.18,0,d*0.32,0,0,Math.PI/2)); });
      turret(L,0.32,0.11,0,1,2); turret(L,0.12,0.14,0,1,2); bridge(L,-0.25,0.13,0,1); greebles(L,-0.4,0.4,0.115,0.12,14,5);
      engine(L,E,-0.6,0,0.06,0.055); engine(L,E,-0.6,0,-0.06,0.055); engine(L,E,-0.6,0.07,0,0.045); return {len:1.3,wid:0.5,top:0.16};
    case 'carrier': L.hull.push(hullShape([[0.7,0],[0.62,0.18],[0.4,0.24],[-0.55,0.24],[-0.62,0.18]],0.14,0.02)); L.dark.push(place(box(1.1,0.012,0.2),0.02,0.09,0));
      for(let i=0;i<9;i++) L.glow.push(place(box(0.03,0.004,0.008),0.5-i*0.12,0.098,0)); L.dark.push(place(box(0.06,0.09,0.32),0.68,0,0));
      [1,-1].forEach(d=>{ L.hull.push(place(box(0.7,0.1,0.08),-0.05,-0.02,d*0.3)); for(let i=0;i<4;i++) L.dark.push(place(box(0.12,0.06,0.02),0.25-i*0.18,-0.02,d*0.345)); });
      bridge(L,-0.3,0.09,0.17,1.1); greebles(L,-0.5,0.5,0.095,0.4,10,9); for(let i=0;i<4;i++) engine(L,E,-0.66,0,(i-1.5)*0.12,0.05); return {len:1.4,wid:0.7,top:0.12};
    case 'dread': L.hull.push(hullShape([[0.75,0],[0.4,0.14],[-0.4,0.36],[-0.6,0.36],[-0.65,0.2]],0.14,0.025)); L.hull.push(place(hullShape([[0.45,0],[0.1,0.1],[-0.45,0.24],[-0.55,0.15]],0.1),-0.04,0.11,0));
      L.hull.push(place(hullShape([[0.15,0],[-0.1,0.07],[-0.4,0.12],[-0.45,0.08]],0.08),-0.06,0.2,0));
      turret(L,0.35,0.11,0,1.2,3); turret(L,0.12,0.19,0.1,1.1,2); turret(L,0.12,0.19,-0.1,1.1,2); turret(L,-0.12,0.15,0.22,1,2); turret(L,-0.12,0.15,-0.22,1,2);
      bridge(L,-0.36,0.25,0,1.3); greebles(L,-0.55,0.45,0.13,0.5,24,11); [1,-1].forEach(d=>L.acc.push(place(box(0.4,0.005,0.01),-0.1,0.135,d*0.25,0,d*0.35,0)));
      for(let i=0;i<5;i++) engine(L,E,-0.68,0.02+(i%2)*0.06,(i-2)*0.11,0.055); return {len:1.5,wid:0.75,top:0.24};
    case 'flagship': L.hull.push(hullShape([[0.9,0],[0.55,0.1],[0.1,0.16],[-0.4,0.2],[-0.7,0.16],[-0.78,0.1]],0.13,0.025)); L.hull.push(place(hullShape([[0.55,0],[0.2,0.08],[-0.5,0.14]],0.09),0,0.1,0));
      L.hull.push(place(hullShape([[0.2,0],[-0.1,0.06],[-0.45,0.08]],0.08),-0.05,0.18,0)); [1,-1].forEach(d=>{ L.acc.push(place(hullShape([[0,0],[-0.3,0.03],[-0.55,0.4],[-0.45,0.02]],0.01,0.004),0.05,0.06,d*0.12,d*1.1,0,0)); L.dark.push(place(cyl(0.05,0.05,0.5,10),-0.3,0,d*0.24,0,0,Math.PI/2)); });
      L.glow.push(place(sph(0.06,16,10),0.25,0.17,0)); turret(L,0.5,0.1,0,1.1,2); turret(L,0.3,0.16,0,1.1,3); turret(L,-0.15,0.22,0.08,1,2); turret(L,-0.15,0.22,-0.08,1,2);
      bridge(L,-0.42,0.24,0,1.4); for(let i=0;i<4;i++) L.acc.push(place(cone(0.02,0.14,6),-0.38+i*0.02,0.45,(i-1.5)*0.04)); greebles(L,-0.6,0.6,0.12,0.3,20,13);
      for(let i=0;i<3;i++) engine(L,E,-0.82,0.03,(i-1)*0.12,0.065); [1,-1].forEach(d=>engine(L,E,-0.58,0,d*0.24,0.05)); return {len:1.7,wid:0.6,top:0.26};
    case 'bastion': { const S=place(sph(0.5,32,22),0,0,0); L.hull.push(S); L.dark.push(place(new THREE.TorusGeometry(0.5,0.03,8,48),0,0,0,Math.PI/2,0,0)); L.dark.push(place(new THREE.TorusGeometry(0.66,0.02,6,48),0,0,0,Math.PI/2.4,0,0));
      for(let i=0;i<12;i++){ const a=i/12*Math.PI*2; turret(L,Math.cos(a)*0.48,0.08*Math.sin(i),Math.sin(a)*0.48,1,2); L.acc.push(place(cone(0.02,0.18,6),Math.cos(a)*0.55,0,Math.sin(a)*0.55,0,-a,-Math.PI/2)); }
      L.glow.push(place(sph(0.1,16,10),0.42,0.18,0,0,0,0,0.6,1,1)); L.dark.push(place(cyl(0.16,0.16,0.04,24),0.47,0.18,0,0,0,Math.PI/2)); greebles(L,-0.4,0.4,0.46,0.6,30,17); return {len:1,wid:1,top:0.5,noAcc:true}; }
    case 'warden': L.hull.push(place(new THREE.OctahedronGeometry(0.4,0),0,0,0,0,0,0,1,1.3,1)); L.dark.push(place(new THREE.TorusGeometry(0.42,0.025,6,40),0,0,0,Math.PI/2,0,0)); L.dark.push(place(new THREE.TorusGeometry(0.5,0.02,6,40),0,0,0,0,0,0.6));
      L.glow.push(place(sph(0.09,14,10),0.2,0,0)); return {len:1,wid:1,top:0.4,noAcc:true};
  }
  L.hull.push(sph(0.15)); return {len:0.3,wid:0.3,top:0.15,noAcc:true};
}
function build(t,fid,col){ const key=t+'|'+fid+'|'+col; if(cache[key]) return cache[key].clone();
  const L={hull:[],dark:[],acc:[],glow:[],glass:[],crys:[],win:[]}, E=[]; const d=design(t,L,E); if(!d.noAcc&&fid) accents(L,fid,d.len*0.75,d.wid,d.top);
  const rows={escort:[1,0.04],cruiser:[2,0.055],carrier:[2,0.11],dread:[3,0.08],flagship:[3,0.07]}[t];
  if(rows){ const L0=d.len*0.62; for(let r=0;r<rows[0];r++) for(let i=0;i<14;i++){ if((i*7+r*3)%5===0) continue; const x=-L0*0.45+i*L0/14; const y=0.02+r*0.03;
      [1,-1].forEach(dd=>L.win.push(place(box(0.018,0.008,0.004),x,y,dd*(rows[1]+0.012+(0.5-Math.abs(x)/L0)*0.05)))); } }
  const g=new THREE.Group(); const accent=ACCENT[fid]||'#ffe7a3';
  const add=(list,mat)=>{ if(list.length){ const m=new THREE.Mesh(merge(list),mat); g.add(m); } };
  add(L.hull, t==='warden'?M('wh',()=>new THREE.MeshStandardMaterial({color:'#2a2030',metalness:0.85,roughness:0.3})):hullMat(fid||'n',col)); add(L.dark,darkMat()); add(L.acc,accMat(fid||'n'));
  add(L.win,glowMat('#ffe9b8')); add(L.glow,glowMat(t==='warden'?'#ff3050':(STYLE[fid]==='brutal'?accent:'#bff1ff'))); add(L.glass,glassMat('#9fe0ff')); add(L.crys,glassMat(accent));
  // engine glows
  const gt=engTex(); for(const [x,y,z,r] of E){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:gt,color:STYLE[fid]==='crystal'?accent:'#8fe0ff',blending:THREE.AdditiveBlending,transparent:true,depthWrite:false})); s.scale.set(r*3.6,r*3.6,1); s.position.set(x-r*0.4,y,z); g.add(s); }
  g.userData.len=d.len; cache[key]=g; return g.clone(); }
function engTex(){ if(texs.eng) return texs.eng; const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'); const gr=g.createRadialGradient(32,32,0,32,32,32); gr.addColorStop(0,'#ffffff'); gr.addColorStop(0.25,'#ffffffaa'); gr.addColorStop(1,'#ffffff00'); g.fillStyle=gr; g.fillRect(0,0,64,64); const t=new THREE.CanvasTexture(c); return texs.eng=t; }
return {build};
})();
