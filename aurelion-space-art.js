/* Aurelion: After the Sundering - Collapsar (black hole), Pulsar, Rift Gate and Asteroid artwork, v4
   Drop-in file. Needs THREE (r128, the version already inside the game) loaded first.
     const g = AurelionAnomaly.make('collapsar' | 'pulsar' | 'sigma' | 'tau' | 'debris', glowStrength)   -> THREE.Group sized for one hex
     AurelionAnomaly.update(root, seconds, camera)                            -> call once per frame
   Everything is drawn by code: no image files needed. */
(function(){
'use strict';
const tcache={}, mcache={}, gcache={}, animMats=[]; let GL=1;
function canvasTex(key,draw,w,h){ if(tcache[key]) return tcache[key]; const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); if('colorSpace' in t) t.colorSpace='srgb'; else t.encoding=THREE.sRGBEncoding; return tcache[key]=t; }
function glowTex(col){ return canvasTex('glow'+col,(g,w,h)=>{ const gr=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2); gr.addColorStop(0,col); gr.addColorStop(0.25,col+'aa'); gr.addColorStop(1,col+'00'); g.fillStyle=gr; g.fillRect(0,0,w,h); },64,64); }
function glow(col,size,op){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(col),blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:(op===undefined?1:op)*GL})); s.scale.set(size,size,1); return s; }
function geo(key,fn){ return gcache[key]||(gcache[key]=fn()); }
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

// ---------- rift gates: a tear in space held open by floating stone shards ----------
// sigma = cyan, three shards. tau = magenta, four shards.
const GATES={sigma:{n:3,a:'#2fe6ff',b:'#1b5bff',c:'#d8fbff'},tau:{n:4,a:'#ff5ae0',b:'#7a28ff',c:'#ffe2fa'}};
function riftMat(kind){ if(mcache['rift'+kind]) return mcache['rift'+kind]; const G=GATES[kind];
  const m=new THREE.ShaderMaterial({uniforms:{uT:{value:0},uN:{value:G.n},uA:{value:new THREE.Color(G.a)},uB:{value:new THREE.Color(G.b)},uC:{value:new THREE.Color(G.c)}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:`varying vec2 vP; void main(){ vP=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:NOISE_GLSL+`
  uniform float uT,uN; uniform vec3 uA,uB,uC; varying vec2 vP;
  void main(){ vec2 p=vP; float a=atan(p.y,p.x);
    vec2 q=vec2(p.x*1.42,p.y*.94); float r=length(q);                                      // tall, almond shaped tear
    vec2 dir=vec2(cos(a),sin(a)); float jag=fbm(dir*2.6+vec2(uT*.22,-uT*.17)); float jag2=vn(dir*9.+uT*.5);
    float edge=.50+.17*(jag-.45)+.045*(jag2-.5); float d=r-edge;
    // inside: falling down a twisting throat of light toward a far star
    float ir=clamp(r/edge,0.,1.); float dep=.34/(ir+.12); float tw=a+dep*1.5+uT*.35;
    float s1=fbm(vec2(cos(tw),sin(tw))*2.3+vec2(dep*1.7+uT*.55)); float s2=fbm(vec2(cos(tw*1.0),sin(tw*1.0))*5.+vec2(dep*3.1+uT*.9,3.));
    float bands=smoothstep(.42,.78,s1)*.9+smoothstep(.5,.85,s2)*.55; vec3 deep=mix(uB*.05,uB*.55,ir*ir);
    vec3 inC=deep+mix(uB,uA,s1)*bands*(.35+ir*.95); float core=exp(-ir*ir*26.); inC+=uC*core*1.25+uA*exp(-ir*7.)*.55;
    vec2 su=vec2(tw*5.5,dep*4.5+uT*.9), sc=floor(su), sf=fract(su)-.5; float sh=h21(sc+7.); float star=step(.86,sh)*smoothstep(.22,.0,length(sf*vec2(1.,.75)))*smoothstep(.25,.6,ir); inC+=uC*star*1.3;
    // the burning lip of the tear
    float lip=exp(-abs(d)*46.); float halo=exp(-max(d,0.)*9.)*step(0.,d); vec3 lipC=mix(uA,uC,smoothstep(.35,1.,lip));
    // wisps pulled off the edge, and arcs of energy out to each shard
    float wis=fbm(vec2(a*2.6-uT*.25,r*5.-uT*.9)); float w=halo*smoothstep(.45,.8,wis)*.9;
    float k=6.28318/uN; float sa=mod(a-1.5708-uT*.22+k*.5,k)-k*.5; float pr=length(p); float wob=(vn(vec2(pr*9.,uT*7.))-.5)*.16;
    float arc=exp(-abs(sa*pr+wob*(pr-.3))*48.)*smoothstep(edge*.7,edge*.95,pr)*(1.-smoothstep(.80,.92,pr))*(.55+.45*sin(uT*17.+pr*30.));
    float inside=1.-smoothstep(-.012,.012,d); vec3 col=inC*inside; float al=.97*inside;
    vec3 add=lipC*lip*1.35+uA*w*.8+mix(uA,uC,.55)*arc*1.9+uB*halo*.28; float aa=clamp(lip+w*.7+arc+halo*.22,0.,1.);
    float fade=1.-smoothstep(.86,1.,length(p)); aa*=mix(fade,1.,inside); col+=add; al=max(al,aa);
    gl_FragColor=vec4(col,al*mix(fade,1.,inside)); }`}); animMats.push(m); return mcache['rift'+kind]=m; }
function shardGeo(v){ return geo('shard'+v,()=>{ const g=new THREE.OctahedronGeometry(1,3), P=g.attributes.position; const n=(x,y,z)=>Math.sin(x*3.1+v*5)*Math.cos(y*2.7+v)*.5+Math.sin(z*4.3+x*2+v*2)*.3+Math.sin(y*7+z*5+v)*.2;
    for(let i=0;i<P.count;i++){ let x=P.getX(i),y=P.getY(i),z=P.getZ(i); const L=Math.hypot(x,y,z); x/=L;y/=L;z/=L; const f=Math.pow(Math.abs(x),1.6)+Math.pow(Math.abs(z),1.6); let k=.82+.2*Math.round(n(x,y,z)*3)/3; const tap=y>0?1-.62*y*y:1-.30*y*y; P.setXYZ(i,x*k*tap,y*(1+.18*n(z,x,y)),z*k*tap); }
    g.computeVertexNormals(); return g; }); }
// carved dark stone: chipped facets, glowing cracks in the gate's colour, lit from the rift side
function stoneMat(kind){ if(mcache['stone'+kind]) return mcache['stone'+kind]; const G=GATES[kind]; const m=new THREE.ShaderMaterial({uniforms:{uT:{value:0},uA:{value:new THREE.Color(G.a)},uC:{value:new THREE.Color(G.c)}},extensions:{derivatives:true},
  vertexShader:`varying vec3 vO,vV,vR; void main(){ vO=position; vec4 mv=modelViewMatrix*vec4(position,1.); vV=mv.xyz; vR=(modelViewMatrix*vec4(0.,-3.,0.,1.)).xyz-mv.xyz; gl_Position=projectionMatrix*mv; }`,
  fragmentShader:NOISE_GLSL+`
  uniform float uT; uniform vec3 uA,uC; varying vec3 vO,vV,vR;
  void main(){ vec3 N=normalize(cross(dFdx(vV),dFdy(vV))); if(dot(N,vV)>0.) N=-N; vec3 V=normalize(-vV);
    float tex=fbm(vO.xy*4.+vO.z*3.); float fine=fbm(vO.yz*13.+vO.x*9.); N=normalize(N+(fine-.5)*.35);
    vec3 base=mix(vec3(.050,.055,.075),vec3(.17,.18,.23),tex)*(.7+.6*fine);
    float key=max(dot(N,normalize(vec3(-.45,.75,.5))),0.), rl=max(dot(N,normalize(vR)),0.), rim=pow(1.-max(dot(N,V),0.),3.);
    vec3 c=base*(.35+1.5*key*vec3(1.,.97,.92)); c+=base*uA*rl*4.2; c+=uA*rim*rl*.55;
    float c1=abs(fbm(vO.xy*2.6+vec2(vO.z*2.,5.))-.5), c2=abs(fbm(vO.zy*3.4+vec2(vO.x*2.,1.))-.47); float cr=smoothstep(.026,.0,c1)+smoothstep(.018,.0,c2)*.7; float gl=smoothstep(1.05,-.9,vO.y);
    float pulse=.75+.25*sin(uT*2.2+vO.y*5.); c+=mix(uA,uC,cr*.45)*cr*gl*pulse*1.35; c+=uA*smoothstep(-.72,-1.05,vO.y)*1.1;
    gl_FragColor=vec4(c,1.); }`}); animMats.push(m); return mcache['stone'+kind]=m; }
function gate(kind,glowStrength){ GL=glowStrength===undefined?1:glowStrength; const G=GATES[kind], g=new THREE.Group(); g.userData.fxRoot=true; g.userData.anomalyArt='gate_'+kind;
  const face=new THREE.Group(); face.userData.faceCam=true; g.add(face);
  const rift=new THREE.Mesh(geo('riftplane',()=>new THREE.PlaneGeometry(1.02,1.02)),riftMat(kind)); rift.renderOrder=2; face.add(rift);
  const ring=new THREE.Group(); ring.userData.gateRing=true; face.add(ring);
  const stone=stoneMat(kind);
  for(let i=0;i<G.n;i++){ const a=Math.PI/2+i/G.n*Math.PI*2, h=new THREE.Group(); h.position.set(Math.cos(a)*.44,Math.sin(a)*.44,.02); h.rotation.z=a-Math.PI/2; h.userData.shard=i; ring.add(h);
    const rock=new THREE.Mesh(shardGeo(i),stone); rock.scale.set(.066,.118,.05); rock.renderOrder=3; h.add(rock);
    for(const [x,y,k,r] of [[.088,-.025,.030,.55],[-.082,.03,.022,-.7],[.05,.12,.016,.2]]){ const chip=new THREE.Mesh(shardGeo((i+1)%4),stone); chip.scale.set(k*.62,k,k*.5); chip.position.set(x*(i%2?-1:1),y,.01); chip.rotation.z=r; chip.renderOrder=3; h.add(chip); } }
  const l=new THREE.PointLight(G.a,.55,1.4,2); l.position.set(0,0,.25); if(!glowStrength||glowStrength>0) face.add(l);
  g.add(glow(G.a,1.25,.10)); return g; }

// ---------- asteroid field: cratered rocks of many sizes, tumbling in a belt that leaves room for a planet in the middle ----------
function rnd(seed){ let a=seed>>>0||1; return ()=>{ a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
function rockGeo(v,detail){ return geo('rk'+v+'_'+detail,()=>{ const g=new THREE.IcosahedronGeometry(1,detail), P=g.attributes.position, R=rnd(v*7919+11); const lobes=[], pits=[]; const dir=()=>{ const z=R()*2-1, a=R()*6.283, q=Math.sqrt(1-z*z); return [q*Math.cos(a),q*Math.sin(a),z]; };
    for(let i=0;i<7;i++) lobes.push([...dir(),.10+R()*.22,1.2+R()*2.2]); for(let i=0;i<9;i++) pits.push([...dir(),.16+R()*R()*.42]); const cuts=[0,1,2].map(()=>[...dir(),.66+R()*.16]); const sx=.78+R()*.5, sy=.66+R()*.3, sz=.78+R()*.45;
    for(let i=0;i<P.count;i++){ let x=P.getX(i),y=P.getY(i),z=P.getZ(i); const L=Math.hypot(x,y,z); x/=L;y/=L;z/=L; let r=.92;
      for(const l of lobes){ const d=Math.max(0,x*l[0]+y*l[1]+z*l[2]); r+=l[3]*Math.pow(d,l[4]*3)-.02; }
      r+=.035*Math.sin(x*9+v)*Math.sin(y*8+v*2)*Math.sin(z*10)+.02*Math.sin(x*21+y*17+v)*Math.sin(z*23);
      for(const c of cuts){ const d=x*c[0]+y*c[1]+z*c[2]; if(d>.05) r=Math.min(r,c[3]/d*.98+.02*r); }                 // sheared faces
      for(const c of pits){ const d=Math.acos(Math.min(1,x*c[0]+y*c[1]+z*c[2]))/c[3]; if(d<1.35) r+=c[3]*(d<1?(d*d-1)*.30+.06:.06*(1.35-d)/.35); }   // craters with raised rims
      P.setXYZ(i,x*r*sx,y*r*sy,z*r*sz); }
    // smooth normals across shared corners
    const key=i=>P.getX(i).toFixed(4)+','+P.getY(i).toFixed(4)+','+P.getZ(i).toFixed(4); g.computeVertexNormals(); const N=g.attributes.normal, acc={}; for(let i=0;i<P.count;i++){ const k=key(i), a=acc[k]||(acc[k]=[0,0,0]); a[0]+=N.getX(i);a[1]+=N.getY(i);a[2]+=N.getZ(i); }
    for(let i=0;i<P.count;i++){ const a=acc[key(i)], l=Math.hypot(...a)||1; N.setXYZ(i,a[0]/l,a[1]/l,a[2]/l); } return g; }); }
function rockMat(){ if(mcache.rockA) return mcache.rockA; const m=new THREE.ShaderMaterial({uniforms:{uT:{value:0}},extensions:{derivatives:true},transparent:true,depthWrite:true,
  vertexShader:`attribute vec4 aS; attribute vec3 aC; uniform float uT; varying vec3 vO,vN,vV,vC; varying float vK;
  vec3 rot(vec3 p,vec3 k,float a){ float c=cos(a),s=sin(a); return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c); }
  void main(){ float a=uT*aS.w+aC.z*6.283; vec3 p=rot(position,aS.xyz,a), n=rot(normal,aS.xyz,a); vO=position; vC=aC; vK=length(instanceMatrix[0].xyz);
    vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.); vV=mv.xyz; vN=normalize(normalMatrix*mat3(instanceMatrix)*n); gl_Position=projectionMatrix*mv; }`,
  fragmentShader:NOISE_GLSL+`
  varying vec3 vO,vN,vV,vC; varying float vK;
  float hgt(vec3 p){ float n=fbm(p.xy*3.1+p.z*1.7)*.5+fbm(p.yz*4.3+p.x*2.1+9.)*.5; float pit=smoothstep(.30,.52,vn(p.xy*6.+p.z*4.)*.5+vn(p.zx*6.+p.y*4.)*.5); return n+.30*pit+.07*vn(p.yz*15.+p.x*11.); }
  void main(){ vec3 q=vO+vC*13.; float h=hgt(q); vec3 dx=dFdx(vV), dy=dFdy(vV), N=normalize(vN); vec3 r1=cross(dy,N), r2=cross(N,dx); float det=dot(dx,r1); vec3 gr=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
    float amp=.135*vK; N=normalize(abs(det)*N-gr*amp+1e-9*N); vec3 V=normalize(-vV);
    vec3 a1=vec3(.215,.180,.150), a2=vec3(.115,.105,.105), a3=vec3(.30,.215,.150); vec3 base=mix(a2,a1,smoothstep(.45,.95,h)); base=mix(base,a3,smoothstep(.55,.8,vn(q.xy*1.7+q.z))*.55*vC.x); base*=.75+.55*vC.y;
    float cav=smoothstep(.35,.95,h); vec3 L=normalize(vec3(-.55,.72,.42)); float d=max(dot(N,L),0.); float soft=smoothstep(-.25,.9,dot(normalize(vN),L)); d*=soft;
    vec3 c=base*(vec3(1.,.93,.84)*d*3.3*(.55+.45*cav)+vec3(.30,.34,.50)*(.5+.5*cav)*1.25); float rim=pow(1.-max(dot(N,V),0.),3.2); c+=vec3(.20,.30,.62)*rim*.30*(1.-.5*d);
    float ice=smoothstep(.74,.86,vn(q.zx*3.4+q.y*2.))*step(.78,vC.x)*.7; c+=vec3(.42,.56,.70)*ice*(d*.6+.06); vec3 H=normalize(L+V); c+=vec3(1.,.95,.85)*pow(max(dot(N,H),0.),26.)*(.04+ice*.25);
    gl_FragColor=vec4(c,1.); }`}); animMats.push(m); return mcache.rockA=m; }
let beltSeed=1;
function asteroids(glowStrength){ GL=glowStrength===undefined?1:glowStrength; const g=new THREE.Group(); g.userData.fxRoot=true; g.userData.anomalyArt='debris'; const R=rnd(5077+(beltSeed++%6)*131); const belt=new THREE.Group(); belt.userData.spinY=.035; g.add(belt);
  const M=new THREE.Matrix4(), Q=new THREE.Quaternion(), S=new THREE.Vector3(), P=new THREE.Vector3(), placed=[];
  const add=(v,detail,n,size,rmin,rmax,h)=>{ const base=rockGeo(v,detail), gm=new THREE.BufferGeometry(); gm.setAttribute('position',base.attributes.position); gm.setAttribute('normal',base.attributes.normal); const aS=new Float32Array(n*4), aC=new Float32Array(n*3); const im=new THREE.InstancedMesh(gm,rockMat(),n);
    for(let i=0;i<n;i++){ const k=size[0]+(size[1]-size[0])*Math.pow(R(),2.2); let x,y,z,ok=false; for(let t=0;t<26&&!ok;t++){ const a=R()*6.283, r=Math.sqrt(rmin*rmin+(rmax*rmax-rmin*rmin)*R()); x=Math.cos(a)*r; z=Math.sin(a)*r; y=(R()-.5)*h*(.5+r); ok=k<.03||placed.every(q=>Math.hypot(q[0]-x,q[1]-y,q[2]-z)>q[3]+k*1.25); } if(k>=.03) placed.push([x,y,z,k*1.2]);
      const u=R()*2-1, b=R()*6.283, s=Math.sqrt(1-u*u); aS.set([s*Math.cos(b),s*Math.sin(b),u,(R()<.5?-1:1)*(.05+R()*.22)*Math.min(3,.05/k)],i*4); aC.set([R(),R(),R()],i*3); im.setMatrixAt(i,M.compose(P.set(x,y,z),Q,S.set(k,k,k))); }
    gm.setAttribute('aS',new THREE.InstancedBufferAttribute(aS,4)); gm.setAttribute('aC',new THREE.InstancedBufferAttribute(aC,3)); im.frustumCulled=false; im.renderOrder=2; belt.add(im); };
  add(0,6,2,[.105,.125],.56,.68,.10); add(1,6,2,[.085,.11],.50,.72,.14);                       // a few big ones
  for(let v=0;v<4;v++) add(v,4,8,[.030,.074],.42,.78,.24);
  for(let v=0;v<3;v++) add(v+4,2,44,[.006,.022],.36,.84,.30);                                   // gravel
  const n=260, pp=new Float32Array(n*3); for(let i=0;i<n;i++){ const a=R()*6.283, r=.38+.46*Math.sqrt(R()); pp.set([Math.cos(a)*r,(R()-.5)*.26,Math.sin(a)*r],i*3); } const pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.BufferAttribute(pp,3));
  belt.add(new THREE.Points(pg,mcache.grit||(mcache.grit=new THREE.PointsMaterial({color:'#b79f86',size:.008,transparent:true,opacity:.75,depthWrite:false}))));
  const dust=new THREE.Mesh(geo('dustring',()=>new THREE.RingGeometry(.30,.88,72)),mcache.dustring||(mcache.dustring=new THREE.MeshBasicMaterial({map:canvasTex('dustring',(c,w,h)=>{ const gr=c.createRadialGradient(w/2,h/2,w*.17,w/2,h/2,w*.5); gr.addColorStop(0,'rgba(150,120,92,0)'); gr.addColorStop(.5,'rgba(150,120,92,.20)'); gr.addColorStop(1,'rgba(120,100,90,0)'); c.fillStyle=gr; c.fillRect(0,0,w,h); const q=rnd(3); for(let i=0;i<420;i++){ const a=q()*6.283, r=w*(.2+.25*q()); c.strokeStyle='rgba(190,160,130,'+(.012+.028*q())+')'; c.lineWidth=1+q()*3; c.beginPath(); c.arc(w/2,h/2,r,a,a+.3+q()*.7); c.stroke(); } },256,256),transparent:true,depthWrite:false,side:THREE.DoubleSide})));
  dust.rotation.x=-Math.PI/2; dust.userData.noGlow=true; dust.renderOrder=-1; belt.add(dust); return g; }
function make(kind,glowStrength){ if(kind==='debris') return asteroids(glowStrength); if(kind==='sigma'||kind==='tau') return gate(kind,glowStrength); GL=glowStrength===undefined?1:glowStrength; const g=new THREE.Group(); g.userData.fxRoot=true; g.userData.anomalyArt=kind;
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
  return g; }
let q=null;
function update(root,t,cam){ for(const m of animMats) m.uniforms.uT.value=t; q=q||new THREE.Quaternion();
  root.traverse(o=>{ if(o.userData.gateRing) o.rotation.z=t*.22; if(o.userData.shard!==undefined) { const u=o.userData.shard; o.children[0].rotation.y=.35*Math.sin(t*.5+u*2); o.children.forEach((c,j)=>{ if(j) c.position.z=.01+.012*Math.sin(t*1.3+u+j*2); }); } if(o.userData.faceCam){ o.parent.updateMatrixWorld(); o.parent.getWorldQuaternion(q); o.quaternion.copy(q.invert().multiply(cam.quaternion)); } }); }
window.AurelionAnomaly={version:4,make,update};
})();
