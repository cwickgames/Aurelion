// ================= AURELION — rules engine (pure, DOM-free) =================
const NT = (function(){
const D = (typeof NT_DATA!=='undefined') ? NT_DATA : require('./data.js');
const {UNITS, UPGRADES, TECHS, FACTIONS, MANDATES, OBJ1, OBJ2, SECRETS, ACTIONS, EDICTS, DISCOVERIES} = D;
const TECH = Object.fromEntries(TECHS.map(t=>[t.id,t]));
const FAC = Object.fromEntries(FACTIONS.map(f=>[f.id,f]));
const MAN = Object.fromEntries(MANDATES.map(m=>[m.id,m]));
const OBJ = Object.fromEntries([...OBJ1,...OBJ2].map(o=>[o.id,o]));
const SEC = Object.fromEntries(SECRETS.map(o=>[o.id,o]));
const ACT = Object.fromEntries(ACTIONS.map(o=>[o.id,o]));
const EDI = Object.fromEntries(EDICTS.map(o=>[o.id,o]));
const DISC = Object.fromEntries(DISCOVERIES.map(o=>[o.id,o]));
const NEUTRAL = -1;

// ---------- RNG ----------
function rnd(s){ let t = s.rng = (s.rng + 0x6D2B79F5)|0; t = Math.imul(t ^ t>>>15, t|1); t ^= t + Math.imul(t ^ t>>>7, t|61); return ((t ^ t>>>14)>>>0)/4294967296; }
function d10(s){ return 1+Math.floor(rnd(s)*10); }
function shuffle(s,a){ for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd(s)*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }
function pickR(s,a){ return a[Math.floor(rnd(s)*a.length)]; }

// ---------- HEX ----------
const DIRS=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const key=(q,r)=>q+','+r;
const hexDist=(a,b)=>(Math.abs(a.q-b.q)+Math.abs(a.r-b.r)+Math.abs(a.q+a.r-b.q-b.r))/2;
function neighbors(s,k){
  const h=s.hexes[k]; const out=[];
  for(const [dq,dr] of DIRS){ const nk=key(h.q+dq,h.r+dr); if(s.hexes[nk]) out.push(nk); }
  if(h.gate) for(const k2 in s.hexes){ if(k2!==k && s.hexes[k2].gate===h.gate) out.push(k2); }
  return out;
}

// ---------- LOG / EVENTS ----------
function log(s,t,p){ s.log.push({r:s.round,t,p:(p===undefined?null:p)}); if(s.log.length>300) s.log.shift(); }
function ev(s,e){ e.seq=++s.evSeq; s.events.push(e); if(s.events.length>30) s.events.shift(); }
const pname=(s,p)=> p===NEUTRAL?'The Wardens':(s.players[p]?s.players[p].name:'?');

// ---------- SETUP ----------
function newGame(cfg){
  // cfg: {players:[{name, faction, ai}], vpGoal, seed}
  const s = {v:1, cfg:{vpGoal:cfg.vpGoal||10}, rng:(cfg.seed||Date.now())|0, round:0, phase:'setup',
    speaker:0, players:[], hexes:{}, planets:{}, units:[], nid:1, mandates:{}, decks:{}, objectives:[], laws:[],
    throneTaken:false, pending:[], queue:[], await:null, tac:null, combat:null, log:[], events:[], evSeq:0,
    council:null, winner:null, order:[], flags:{} };
  const n = cfg.players.length;
  cfg.players.forEach((pc,i)=>{
    const f = FAC[pc.faction];
    s.players.push({i, name:pc.name||f.short, faction:f.id, color:f.color, ai:!!pc.ai, net:pc.net||null,
      vp:0, tg:0, comm:0, cmd:{tactic:3, fleet:3, strat:2}, techs:[...f.techs], startTechs:[...f.techs],
      hand:[], secrets:[], scored:[], mand:[], usedMand:[], passed:false, frags:0, surge:false, evFlags:{}, legacyUsed:false, boostRound:0 });
    if(f.id==='tzarkhet') s.players[i].cmd.strat++;
  });
  buildMap(s, n);
  // decks
  s.decks.act = shuffle(s, ACTIONS.flatMap(a=>Array(a.n).fill(a.id)));
  s.decks.sec = shuffle(s, SECRETS.map(o=>o.id));
  s.decks.obj1 = shuffle(s, OBJ1.map(o=>o.id));
  s.decks.obj2 = shuffle(s, OBJ2.map(o=>o.id));
  s.decks.edict = shuffle(s, EDICTS.map(o=>o.id));
  s.decks.disc = shuffle(s, DISCOVERIES.flatMap(a=>Array(a.n).fill(a.id)));
  MANDATES.forEach(m=>s.mandates[m.id]={owner:null, bonus:0, used:false});
  // starting hands & secrets
  s.players.forEach(p=>{ drawSecret(s,p.i); drawSecret(s,p.i); if(p.faction==='hesperine') drawSecret(s,p.i); });
  s.players.forEach(p=>drawAction(s,p.i,1));
  s.objectives.push({id:s.decks.obj1.pop(), stage:1, by:[]});
  s.objectives.push({id:s.decks.obj1.pop(), stage:1, by:[]});
  s.speaker = Math.floor(rnd(s)*n);
  log(s, 'The galaxy stirs. '+pname(s,s.speaker)+' holds the Speaker\'s seal.');
  // human chooses 1 of 2 secrets: keep both for simplicity of play (scored max 1 per status phase)
  s.queue.push({k:'startRound'});
  return s;
}

const HOME_CORNERS=[[3,-3],[3,0],[0,3],[-3,3],[-3,0],[0,-3]];
const SEATS={1:[0],2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,3,4],6:[0,1,2,3,4,5]};
function buildMap(s,n){
  const R=3; const cells=[];
  for(let q=-R;q<=R;q++) for(let r=-R;r<=R;r++){ if(Math.abs(q+r)<=R) cells.push([q,r]); }
  const homes = SEATS[n].map(i=>HOME_CORNERS[i]);
  const names = shuffle(s,[...D.PLANET_NAMES]);
  let pidN=0;
  const mkPlanet=(hk,o)=>{ const id='p'+(pidN++); s.planets[id]=Object.assign({id, hex:hk, owner:null, exh:false, seed:Math.floor(rnd(s)*1e9)},o); return id; };
  // pool of non-home systems
  const free = cells.filter(([q,r])=>!(q===0&&r===0) && !homes.some(h=>h[0]===q&&h[1]===r));
  const pool=[];
  const anomalies=['debris','debris','veil','veil','collapsar','pulsar'];
  const extraEmpty = Math.max(0, free.length - anomalies.length - 22);
  anomalies.forEach(a=>pool.push({anomaly:a}));
  for(let i=0;i<extraEmpty;i++) pool.push({empty:true});
  while(pool.length<free.length) pool.push({planets: rnd(s)<0.35?2:1});
  shuffle(s,pool);
  // keep pulsar & debris away from homes
  const nearHome = (q,r)=>homes.some(h=>hexDist({q,r},{q:h[0],r:h[1]})<=1);
  for(let i=0;i<free.length;i++){
    const [q,r]=free[i];
    if(nearHome(q,r) && pool[i].anomaly && pool[i].anomaly!=='veil'){
      const j = pool.findIndex((p,jj)=>!p.anomaly && !nearHome(free[jj][0],free[jj][1]));
      if(j>=0){ const t=pool[i]; pool[i]=pool[j]; pool[j]=t; }
    }
  }
  free.forEach(([q,r],i)=>{
    const k=key(q,r); const sys=pool[i];
    const h={q,r,k, kind:'sys', anomaly:sys.anomaly||null, gate:null, planets:[], tokens:[], charted:false, disc:false};
    s.hexes[k]=h;
    const np = sys.planets||(sys.anomaly==='veil'||sys.anomaly==='debris'? (rnd(s)<0.4?1:0):0);
    for(let j=0;j<np;j++){
      const roll=rnd(s);
      let res,inf; if(roll<0.33){res=1+Math.floor(rnd(s)*3); inf=Math.floor(rnd(s)*2);} else if(roll<0.66){res=Math.floor(rnd(s)*2); inf=1+Math.floor(rnd(s)*3);} else {res=1+Math.floor(rnd(s)*2); inf=1+Math.floor(rnd(s)*2);}
      if(np===2){ res=Math.max(0,res-1); }
      const trait = res>inf? 'forge' : inf>res? 'harmonic' : 'verdant';
      const tr = rnd(s)<0.85? trait : null;
      const spec = rnd(s)<0.28? pickR(s,['G','B','R','Y']) : null;
      h.planets.push(mkPlanet(k,{name:names.pop()||('Planet '+pidN), res, inf, trait:tr, spec}));
    }
  });
  // rift gates: 2 sigma, 2 tau on non-pulsar systems far apart
  const gateable = free.map(([q,r])=>key(q,r)).filter(k=>s.hexes[k].anomaly!=='pulsar');
  shuffle(s,gateable);
  const gates=['sigma','sigma','tau','tau']; const used=[];
  for(const k of gateable){ if(!gates.length) break; const g=gates[0];
    const prev = used.find(u=>u.g===g); if(prev && hexDist(s.hexes[prev.k],s.hexes[k])<3) continue;
    s.hexes[k].gate=g; used.push({g,k}); gates.shift(); }
  // throne
  const tk=key(0,0); s.hexes[tk]={q:0,r:0,k:tk,kind:'throne',anomaly:null,gate:null,planets:[],tokens:[],charted:true,disc:true};
  const tp=mkPlanet(tk,{name:D.THRONE.name,res:D.THRONE.res,inf:D.THRONE.inf,trait:null,spec:null,throne:true});
  s.hexes[tk].planets.push(tp); s.planets[tp].owner=NEUTRAL; s.throneHex=tk; s.thronePlanet=tp;
  addUnit(s,NEUTRAL,'warden',tk,null); addUnit(s,NEUTRAL,'warden',tk,null);
  for(let i=0;i<3;i++) addUnit(s,NEUTRAL,'wtroop',tk,tp);
  // homes
  s.players.forEach((p,i)=>{
    const [q,r]=homes[i]; const k=key(q,r); const f=FAC[p.faction];
    s.hexes[k]={q,r,k,kind:'home',home:i,anomaly:null,gate:null,planets:[],tokens:[],charted:true,disc:true};
    f.home.forEach((hp,j)=>{ const id=mkPlanet(k,{name:hp.name,res:hp.res,inf:hp.inf,trait:null,spec:null,homeOf:i}); s.hexes[k].planets.push(id); s.planets[id].owner=i; });
    p.home=k; p.homePlanet=s.hexes[k].planets[0];
    const st=f.start;
    for(const t in st){ for(let c=0;c<st[t];c++){
      const cls=UNITS[t].cls; addUnit(s,i,t,k, cls==='ship'?null:p.homePlanet); } }
    p.comm=0;
    neighbors(s,k).forEach(nk=>s.hexes[nk].charted=true);
  });
  s.players.forEach(p=>{ if(p.faction==='velkari'){ const h=s.hexes[p.home]; for(const k in s.hexes) if(hexDist(h,s.hexes[k])<=2) s.hexes[k].charted=true; } });
  for(const k in s.hexes){ const h=s.hexes[k]; if(h.anomaly||!h.planets.length) h.charted=true; }
}

function addUnit(s,o,t,hex,pl){ const u={id:s.nid++,o,t,hex,pl:pl||null,d:0}; s.units.push(u); return u; }
function removeUnit(s,u){ const i=s.units.indexOf(u); if(i>=0) s.units.splice(i,1); }
const unitsAt=(s,hex,f)=>s.units.filter(u=>u.hex===hex && (!f||f(u)));

// ---------- STATS ----------
function stat(s,o,t){
  if(o===NEUTRAL){
    if(t==='warden') return {name:'Warden Construct',cls:'ship',combat:6,dice:1,sustain:true,move:0,cap:0,cost:4};
    if(t==='wtroop') return {name:'Warden Sentinel',cls:'ground',ground:7,cost:1};
    return UNITS[t];
  }
  const p=s.players[o]; const f=FAC[p.faction]; const F=f.id; const T=id=>p.techs.includes(id);
  let st=Object.assign({},UNITS[t]);
  if(t==='flagship'){ Object.assign(st, f.flag, {name:f.flag.name}); }
  for(const id of p.techs){ const up=UPGRADES[id]; if(up&&up.unit===t){ Object.assign(st,up); delete st.unit; } }
  // ---- species traits ----
  if(F==='aegis' && t==='cruiser') st.sustain=true;
  if(F==='aegis' && t==='flagship') st.sustain2=true;
  if(F==='kethari' && t==='dread') st.cost=3;
  if(F==='kethari' && t==='carrier') st.sustain=true;
  if(F==='kethari' && t==='escort') st.move-=1;
  if(F==='kethari' && t==='dread' && T('magma')) st.dice=2;
  if(F==='vrex' && t==='interceptor'){ st.per=3; st.combat-=1; if(T('chitin')) st.combat-=1; }
  if((F==='solari'||F==='nythal'||F==='velkari'||F==='iridane') && t==='troop') st.ground+=1;
  if((F==='orrin'||F==='hesperine') && t==='dread') st.cost=5;
  if(F==='thaliss' && t==='cruiser') st.move+=1;
  if(F==='thaliss' && t==='walker') st.cost=3;
  if(F==='velkari' && (t==='carrier'||t==='cruiser')) st.move+=1;
  if(F==='velkari' && T('thermal') && (t==='carrier'||t==='dread')) st.move+=1;
  if(F==='kaastor' && t==='troop') st.per=3;
  if(F==='kaastor' && (t==='escort'||t==='cruiser')) st.move-=1;
  if(F==='iridane' && t==='bulwark') st.cannon=[st.cannon[0],st.cannon[1]+1];
  if(F==='iridane' && t==='bulwark' && T('lens')){ st.cannon=[st.cannon[0]-1,st.cannon[1]]; st.range=1; }
  if(F==='grell' && t==='escort') st.per=2;
  if(F==='grell' && t==='cruiser') st.combat+=1;
  if(F==='brontar' && t==='walker'){ st.cost=1; st.ground=5; st.limit=8; if(T('quake')) st.gdice=2; }
  if(F==='brontar' && t==='troop') st.per=1;
  if(F==='nhalvesh' && t==='flagship' && T('singularity')) st.dice=4;
  // ---- generic techs ----
  if(t==='escort'||t==='cruiser'){ if(p.techs.includes('sails')) st.move=(st.move||0)+1; }
  if(st.cls==='ship' && !st.fighter && p.techs.includes('fold')) st.move=(st.move||0)+1;
  if(t==='bulwark' && p.techs.includes('scanners')){ st.cannon=[st.cannon[0],st.cannon[1]+1]; st.range=1; }
  return st;
}
const isShip=(s,u)=>stat(s,u.o,u.t).cls==='ship';
const isFighter=(s,u)=>!!stat(s,u.o,u.t).fighter;
const isGround=(s,u)=>stat(s,u.o,u.t).cls==='ground';
const isStruct=(s,u)=>stat(s,u.o,u.t).cls==='struct';
function techCount(p,c){ return p.techs.filter(id=>TECH[id]&&TECH[id].c===c).length; }
function hasTech(s,p,id){ return s.players[p].techs.includes(id); }
function planetRes(s,pid){ const pl=s.planets[pid]; return pl.res + ((pl.owner!==null&&pl.owner>=0&&hasTech(s,pl.owner,'gaia'))?1:0); }
function planetInf(s,pid){ const pl=s.planets[pid]; return pl.inf + ((pl.owner!==null&&pl.owner>=0&&hasTech(s,pl.owner,'choir'))?1:0); }
function commValue(s,p){ return FAC[s.players[p].faction].comm + (s.laws.includes('markets')?1:0); }

// ---------- ECONOMY ----------
function readyPlanets(s,p){ return Object.values(s.planets).filter(pl=>pl.owner===p && !pl.exh); }
function avail(s,p,kind){ const pl=readyPlanets(s,p); const sum=pl.reduce((a,x)=>a+(kind==='res'?planetRes(s,x.id):planetInf(s,x.id)),0); return sum + s.players[p].tg; }
function pay(s,p,amt,kind){
  if(amt<=0) return true;
  const P=s.players[p]; if(avail(s,p,kind)<amt) return false;
  const val=x=>kind==='res'?planetRes(s,x.id):planetInf(s,x.id); const oth=x=>kind==='res'?planetInf(s,x.id):planetRes(s,x.id);
  let list=readyPlanets(s,p).filter(x=>val(x)>0).sort((a,b)=>(oth(a)-val(a))-(oth(b)-val(b)) || val(b)-val(a));
  let rem=amt; const used=[];
  // try to avoid overshoot: pick best subset via small search
  if(list.length<=14){
    let best=null;
    const n=list.length;
    const lim = 1<<n;
    for(let m=0;m<lim;m++){ let sv=0,so=0; for(let i=0;i<n;i++) if(m&(1<<i)){sv+=val(list[i]);so+=oth(list[i]);}
      const short=Math.max(0,amt-sv); if(short>P.tg) continue;
      const waste=Math.max(0,sv-amt); const cost=waste*1+so*0.6+short*1.3;
      if(!best||cost<best.c) best={m,c:cost,short}; }
    if(best){ for(let i=0;i<n;i++) if(best.m&(1<<i)){ list[i].exh=true; used.push(list[i].name);} P.tg-=best.short; return true; }
  }
  for(const x of list){ if(rem<=0) break; x.exh=true; rem-=val(x); used.push(x.name); }
  if(rem>0) P.tg-=rem;
  return true;
}
function gainTG(s,p,n){ s.players[p].tg=Math.max(0,s.players[p].tg+n); }
function drawAction(s,p,n){ const P=s.players[p];
  for(let i=0;i<n;i++){ if(!s.decks.act.length) s.decks.act=shuffle(s,ACTIONS.flatMap(a=>Array(a.n).fill(a.id))); P.hand.push(s.decks.act.pop()); }
  const lim=7+(P.faction==='thaliss'?1:0)+(P.techs.includes('deepcover')?2:0); while(P.hand.length>lim) P.hand.shift(); }
function drawSecret(s,p){ if(s.decks.sec.length) s.players[p].secrets.push(s.decks.sec.pop()); }
function gainTokens(s,p,n,pool){ s.players[p].cmd[pool||'tactic']+=n; }
function gainVP(s,p,n,why){ const P=s.players[p]; P.vp+=n; log(s, `${P.name} gains ${n} VP — ${why}.`, p); ev(s,{type:'vp',p,n,why}); checkWin(s); }
function checkWin(s){ if(s.phase==='over') return; const w=s.players.filter(p=>p.vp>=s.cfg.vpGoal).sort((a,b)=>b.vp-a.vp)[0];
  if(w){ s.phase='over'; s.winner=w.i; s.pending=[]; s.queue=[]; s.await=null; log(s, `${w.name} ascends the Throne of Aurelion!`, w.i); ev(s,{type:'win',p:w.i}); } }

// ---------- CONTROL QUERIES ----------
const ownedPlanets=(s,p)=>Object.values(s.planets).filter(x=>x.owner===p);
const nonHomePlanets=(s,p)=>ownedPlanets(s,p).filter(x=>x.homeOf===undefined);
function shipsOf(s,p,hex){ return s.units.filter(u=>u.o===p && (hex?u.hex===hex:true) && !u.pl && isShip(s,u)); }
function hexesWithShips(s,p){ return [...new Set(shipsOf(s,p).map(u=>u.hex))]; }
function enemyShipOwners(s,hex,p){ return [...new Set(s.units.filter(u=>u.hex===hex && !u.pl && u.o!==p && isShip(s,u)).map(u=>u.o))]; }

// ---------- MOVEMENT ----------
function reach(s,p,target){
  // backward 0-1 search from target; returns {k:{d,col}}
  const ignoreVeil = hasTech(s,p,'weave') || s.players[p].faction==='nythal';
  const phase = hasTech(s,p,'phase');
  const passable=(k)=>{ const h=s.hexes[k]; if(h.anomaly==='pulsar') return false; if(h.anomaly==='debris'&&!phase) return false;
    if(h.anomaly==='veil'&&!ignoreVeil) return false; if(enemyShipOwners(s,k,p).length) return false; return true; };
  const th=s.hexes[target]; if(th.anomaly==='pulsar' || (th.anomaly==='debris'&&!phase)) return {};
  if(s.laws.includes('demil') && target===s.throneHex) return {};
  const dist={}; dist[target]={d:0,col:false}; const dq=[target];
  while(dq.length){ const x=dq.shift(); const cur=dist[x];
    for(const n of neighbors(s,x)){
      // moving n -> x ; x must be passable if x!=target
      if(x!==target && !passable(x)) continue;
      const nh=s.hexes[n]; if(nh.anomaly==='pulsar') continue;
      const c = nh.anomaly==='collapsar'?0:1;
      const nd=cur.d+c; const col=cur.col||nh.anomaly==='collapsar';
      if(!dist[n]||nd<dist[n].d){ dist[n]={d:nd,col}; if(c===0) dq.unshift(n); else dq.push(n); }
    }
  }
  return dist;
}
function moveOf(s,u){ const st=stat(s,u.o,u.t); let m=st.move||0; const h=s.hexes[u.hex];
  const P=s.players[u.o]; if(h.anomaly==='veil' && !(hasTech(s,u.o,'weave')||P.faction==='nythal')) m=Math.min(m,1);
  if(P.surge) m+=1;
  if(P.faction==='nhalvesh' && (h.anomaly || neighbors(s,u.hex).some(k=>s.hexes[k].anomaly))) m+=1;
  return m; }
function movableShips(s,p,target){
  const dist=reach(s,p,target);
  return s.units.filter(u=>u.o===p && !u.pl && u.hex!==target && isShip(s,u) && !isFighter(s,u) && !s.hexes[u.hex].tokens.includes(p)
    && dist[u.hex] && dist[u.hex].d<=moveOf(s,u) && moveOf(s,u)>0);
}
function capacityIn(s,p,hex,exclude){ let c=0; for(const u of shipsOf(s,p,hex)){ if(exclude&&exclude.has(u.id)) continue; c+=stat(s,p,u.t).cap||0; } return c; }
function cargoIn(s,p,hex,exclude){ return s.units.filter(u=>u.o===p&&u.hex===hex&&!u.pl&&(isFighter(s,u)||isGround(s,u))&&!(exclude&&exclude.has(u.id))).length; }
function yardFighterBonus(s,p,hex){ return s.units.some(u=>u.o===p&&u.hex===hex&&u.t==='shipyard')?3:0; }
function fleetCount(s,p,hex,exclude){ return shipsOf(s,p,hex).filter(u=>!isFighter(s,u)&&!(exclude&&exclude.has(u.id))).length; }

// Validate a move. ids: unit ids (ships + cargo). Returns error string or null.
function validateMove(s,p,target,ids){
  const set=new Set(ids); const units=ids.map(id=>s.units.find(u=>u.id===id)); if(units.some(u=>!u||u.o!==p)) return 'Bad unit';
  const movable=new Set(movableShips(s,p,target).map(u=>u.id));
  const origins={};
  for(const u of units){ if(u.hex===target) return 'Unit already there';
    if(s.hexes[u.hex].tokens.includes(p)) return 'Units in activated systems cannot move';
    if(isShip(s,u)&&!isFighter(s,u)){ if(!movable.has(u.id)) return stat(s,p,u.t).name+' cannot reach';
      (origins[u.hex]=origins[u.hex]||{cap:0,cargo:0}).cap+=stat(s,p,u.t).cap||0; }
  }
  for(const u of units){ if(isFighter(s,u)||isGround(s,u)){ const o=origins[u.hex]; if(!o) return 'Cargo needs a transport from its system'; o.cargo++; } }
  for(const k in origins) if(origins[k].cargo>origins[k].cap) return 'Not enough capacity';
  // origin leftovers
  for(const k in origins){ const left=s.units.filter(u=>u.o===p&&u.hex===k&&!u.pl&&!set.has(u.id)&&(isFighter(s,u)||isGround(s,u)));
    const leftF=left.filter(u=>isFighter(s,u)).length; const leftG=left.length-leftF;
    const cap=capacityIn(s,p,k,set); const yb=yardFighterBonus(s,p,k);
    if(leftG+Math.max(0,leftF-yb)>cap) return 'Units left behind would exceed capacity in '+k; }
  // destination
  const addShips=units.filter(u=>isShip(s,u)&&!isFighter(s,u)).length;
  const newFleet=fleetCount(s,p,target)+addShips;
  if(addShips>0 && newFleet>s.players[p].cmd.fleet) return 'Exceeds fleet pool ('+s.players[p].cmd.fleet+')';
  return null;
}

// ---------- TURN FLOW ----------
function isAI(s,p){ return p===NEUTRAL || (s.players[p]&&s.players[p].ai); }
function push(s,pd){ s.pending.push(pd); }
function choice(s,p,kind,prompt,opts,ctx){ push(s,{kind,p,prompt,opts,ctx:ctx||{}}); }

const JOBS = {};
JOBS.startRound=(s)=>{
  s.round++; s.phase='strategy'; s.players.forEach(p=>{p.mand=[];p.usedMand=[];p.passed=false;p.surge=false;});
  for(const id in s.mandates){ const m=s.mandates[id]; if(m.owner===null && s.round>1) m.bonus++; m.owner=null; m.used=false; }
  log(s, `— Round ${s.round}: Strategy Phase —`);
  ev(s,{type:'phase',phase:'strategy',round:s.round});
  const n=s.players.length; const picks = n<=4?2:1; const order=[];
  for(let r=0;r<picks;r++) for(let i=0;i<n;i++) order.push((s.speaker+i)%n);
  s.queue.unshift({k:'pickNext',order});
};
JOBS.pickNext=(s,j)=>{
  if(!j.order.length){ s.queue.unshift({k:'startAction'}); return; }
  const p=j.order.shift();
  const opts=MANDATES.filter(m=>s.mandates[m.id].owner===null).map(m=>({label:`${m.n}. ${m.name}`+(s.mandates[m.id].bonus?` (+${s.mandates[m.id].bonus} TG)`:''), sub:m.primary, val:m.id}));
  s.queue.unshift({k:'pickNext',order:j.order});
  choice(s,p,'pick',`${pname(s,p)}: choose a Mandate`,opts);
};
JOBS.startAction=(s)=>{
  s.phase='action';
  const init=p=>Math.min(...s.players[p].mand.map(id=>MAN[id].n));
  s.order=s.players.map(p=>p.i).sort((a,b)=>init(a)-init(b));
  log(s, `— Action Phase — order: ${s.order.map(p=>pname(s,p)).join(', ')}`);
  ev(s,{type:'phase',phase:'action',round:s.round});
  s.await={p:s.order[0],kind:'action'};
};
JOBS.nextTurn=(s)=>{
  if(s.phase==='over') return;
  const cur=s.await?s.await.p:s.lastTurn; s.await=null; s.tac=null; s.combat=null;
  const n=s.order.length; let idx=s.order.indexOf(cur);
  for(let i=1;i<=n;i++){ const p=s.order[(idx+i)%n]; if(!s.players[p].passed){ s.await={p,kind:'action'}; s.lastTurn=p; return; } }
  s.queue.unshift({k:'status'});
};
JOBS.status=(s)=>{
  s.phase='status'; s.await=null; log(s,'— Status Phase —'); ev(s,{type:'phase',phase:'status',round:s.round});
  const jobs=[];
  for(const p of s.order){ jobs.push({k:'scorePublic',p}); jobs.push({k:'scoreSecret',p}); if(s.players[p].faction==='hesperine') jobs.push({k:'scoreSecret',p}); }
  jobs.push({k:'statusUpkeep'});
  for(const p of s.order) jobs.push({k:'tokenGain',p});
  jobs.push({k:'statusEnd'});
  s.queue.unshift(...jobs);
};
JOBS.scorePublic=(s,j)=>{ if(s.phase==='over') return;
  const p=j.p; const opts=s.objectives.filter(o=>!o.by.includes(p)&&objMet(s,p,o.id)).map(o=>({label:`${OBJ[o.id].name} (+${OBJ[o.id].vp} VP)`,sub:OBJ[o.id].text,val:o.id}));
  if(!opts.length) return; opts.push({label:'Score nothing',val:null});
  choice(s,p,'scorePublic',`${pname(s,p)}: score a public objective`,opts);
};
JOBS.scoreSecret=(s,j)=>{ if(s.phase==='over') return;
  const p=j.p; const P=s.players[p]; const opts=P.secrets.filter(id=>secretMet(s,p,id)).map(id=>({label:`${SEC[id].name} (+1 VP)`,sub:SEC[id].text,val:id}));
  if(!opts.length) return; opts.push({label:'Keep it secret',val:null});
  choice(s,p,'scoreSecret',`${pname(s,p)}: score a secret objective`,opts);
};
JOBS.statusUpkeep=(s)=>{
  if(s.phase==='over') return;
  // reveal objective
  if(s.decks.obj1.length && s.objectives.filter(o=>o.stage===1).length<5){ const id=s.decks.obj1.pop(); s.objectives.push({id,stage:1,by:[]}); log(s,`New Stage I objective revealed: ${OBJ[id].name}.`); ev(s,{type:'objective',id}); }
  else if(s.decks.obj2.length){ const id=s.decks.obj2.pop(); s.objectives.push({id,stage:2,by:[]}); log(s,`Stage II objective revealed: ${OBJ[id].name}.`); ev(s,{type:'objective',id}); }
  for(const P of s.players){ const p=P.i;
    let n=1+(hasTech(s,p,'uplift')?1:0)+(P.faction==='thaliss'&&P.hand.length<=1?1:0)+(hasTech(s,p,'overmind')?1:0); drawAction(s,p,n);
    if(P.faction==='vrex'){ addUnit(s,p,'interceptor',P.home,null); addUnit(s,p,'interceptor',P.home,null); }
    if(P.faction==='orrin') gainTG(s,p,Math.floor(ownedPlanets(s,p).length/3));
    if(hasTech(s,p,'futures')) gainTG(s,p,1);
    if(P.faction==='kaastor'){ let k=0; for(const pl of ownedPlanets(s,p)){ if(k>=3) break; if(!s.units.some(u=>u.pl===pl.id&&u.o===p&&u.t==='troop')){ addUnit(s,p,'troop',pl.hex,pl.id); k++; } }
      if(hasTech(s,p,'fruiting')) gainTG(s,p,Math.floor(s.units.filter(u=>u.o===p&&u.t==='troop').length/4));
      const fl=s.units.find(u=>u.o===p&&u.t==='flagship'); if(fl) ownedPlanets(s,p).filter(x=>x.hex===fl.hex).forEach(x=>addUnit(s,p,'troop',x.hex,x.id)); }
    if(hasTech(s,p,'crops')) gainTG(s,p,1); if(hasTech(s,p,'overmind')) gainTG(s,p,2);
    // flagship broodmother
    if(P.faction==='vrex'){ const fl=s.units.find(u=>u.o===p&&u.t==='flagship'); if(fl){ for(let i=0;i<2;i++) addUnit(s,p,'interceptor',fl.hex,null); } }
  }
  for(const k in s.hexes) s.hexes[k].tokens=[];
  for(const u of s.units) u.d=0;
  if(s.throneTaken) {} // planets readied after council
  else for(const id in s.planets) s.planets[id].exh=false;
  for(const id in s.mandates){ s.mandates[id].used=false; }
};
JOBS.tokenGain=(s,j)=>{ if(s.phase==='over') return; const p=j.p; const n=2+(hasTech(s,p,'logistic')?1:0);
  const opts=[]; for(let t=n;t>=0;t--) for(let f=n-t;f>=0;f--){ const st=n-t-f; opts.push({label:`Tactic +${t} · Fleet +${f} · Strategy +${st}`,val:[t,f,st]}); }
  choice(s,p,'tokens',`${pname(s,p)}: allocate ${n} new command tokens`,opts.slice(0,10));
};
JOBS.statusEnd=(s)=>{ if(s.phase==='over') return;
  if(s.throneTaken){ s.queue.unshift({k:'councilStart'}); } else s.queue.unshift({k:'startRound'}); };

// ---------- COUNCIL ----------
JOBS.councilStart=(s)=>{ s.phase='council'; log(s,'— Galactic Council convenes on Aurelion —'); ev(s,{type:'phase',phase:'council',round:s.round});
  s.queue.unshift({k:'edict'},{k:'edict'},{k:'councilEnd'}); };
JOBS.edict=(s)=>{ if(s.phase==='over') return;
  if(!s.decks.edict.length) s.decks.edict=shuffle(s,EDICTS.map(e=>e.id).filter(id=>!s.laws.includes(id)));
  const id=s.decks.edict.pop(); s.council={id,votes:[],vetoed:false};
  log(s,`Edict proposed: ${EDI[id].name}.`); ev(s,{type:'edict',id});
  const n=s.players.length; const jobs=[]; for(let i=1;i<=n;i++) jobs.push({k:'voteAsk',p:(s.speaker+i)%n});
  jobs.push({k:'edictResolve'}); s.queue.unshift(...jobs);
};
function voteBonus(s,p){ const f=s.players[p].faction; return f==='solari'?2:f==='aegis'?-1:f==='vrex'?-2:0; }
function voteCount(s,p){ return Math.max(0,readyPlanets(s,p).reduce((a,x)=>a+planetInf(s,x.id),0) + voteBonus(s,p)); }
JOBS.voteAsk=(s,j)=>{ if(!s.council||s.council.vetoed) return; const p=j.p; const e=EDI[s.council.id]; const P=s.players[p];
  const v=voteCount(s,p); const opts=[];
  const outs = e.type==='elect'? s.players.map(x=>({label:x.name,val:'p'+x.i})) : [{label:'For',val:'for'},{label:'Against',val:'against'}];
  for(const o of outs){ opts.push({label:`${o.label} — ${v} votes`,val:{o:o.val,full:true}}); if(v>2) opts.push({label:`${o.label} — ${Math.ceil(v/2)} votes`,val:{o:o.val,full:false}}); }
  if(P.hand.includes('bribe')) for(const o of outs) opts.push({label:`${o.label} — ${v+3} votes (play Bribery)`,val:{o:o.val,full:true,bribe:true}});
  if(P.hand.includes('veto')) opts.push({label:'Play Veto — discard this edict',val:{veto:true}});
  opts.push({label:'Abstain',val:{o:null}});
  choice(s,p,'vote',`${P.name}: vote on "${e.name}"`,opts,{edict:e.id});
};
JOBS.edictResolve=(s)=>{ const c=s.council; if(!c) return; if(c.vetoed){ s.council=null; return; }
  const e=EDI[c.id]; const tally={}; for(const v of c.votes){ if(v.o) tally[v.o]=(tally[v.o]||0)+v.n; }
  let best=null,bn=-1; const keys=Object.keys(tally);
  for(const k of keys){ if(tally[k]>bn){bn=tally[k];best=k;} else if(tally[k]===bn){ const sv=c.votes.find(v=>v.p===s.speaker); if(sv&&sv.o===k) best=k; } }
  if(!best) best = e.type==='elect'? 'p'+s.speaker : 'against';
  log(s,`Council result for ${e.name}: ${best.startsWith('p')?pname(s,+best.slice(1)):best.toUpperCase()} (${JSON.stringify(tally).replace(/[{}"]/g,'').replace(/p(\d)/g,(m,d)=>pname(s,+d))}).`);
  ev(s,{type:'edictResult',id:e.id,out:best,tally});
  applyEdict(s,e,best); s.council=null;
};
function applyEdict(s,e,out){
  const all=s.players.map(p=>p.i);
  const home=p=>s.players[p].homePlanet;
  if(e.type==='elect'){ const p=+out.slice(1);
    if(e.id==='tribute') gainTG(s,p,3);
    if(e.id==='grant'){ const opts=researchable(s,p); if(opts.length) s.queue.unshift({k:'research',p,free:true}); }
    if(e.id==='mining') gainTG(s,p,1+ownedPlanets(s,p).filter(x=>x.trait==='forge').length);
    if(e.id==='monument') gainVP(s,p,1,'Monument of the Throne');
    return; }
  const F=out==='for';
  switch(e.id){
    case 'census': all.forEach(p=>F?gainTokens(s,p,1):gainTG(s,p,-1)); break;
    case 'charter': F? s.laws.push('charter') : all.forEach(p=>gainTG(s,p,-1)); break;
    case 'martial': F? s.laws.push('martial') : all.forEach(p=>addUnit(s,p,'troop',s.players[p].home,home(p))); break;
    case 'markets': if(F) s.laws.push('markets'); break;
    case 'demil': if(F) s.laws.push('demil'); else { const o=s.planets[s.thronePlanet].owner; if(o>=0) gainTG(s,o,2);} break;
    case 'unity': if(F){ const mn=Math.min(...s.players.map(p=>p.vp)); s.players.filter(p=>p.vp===mn).forEach(p=>gainVP(s,p.i,1,'Seed of Unity')); } else all.forEach(p=>drawAction(s,p,1)); break;
    case 'disarm': all.forEach(p=>{ if(F){ const sh=shipsOf(s,p).filter(u=>!isFighter(s,u)&&u.t!=='flagship').sort((a,b)=>(stat(s,p,a.t).cost||0)-(stat(s,p,b.t).cost||0))[0]; if(sh) removeUnit(s,sh);} else { addUnit(s,p,'troop',s.players[p].home,home(p)); addUnit(s,p,'troop',s.players[p].home,home(p)); } }); break;
    case 'embargo': F? s.laws.push('embargo') : all.forEach(p=>gainTG(s,p,1)); break;
    case 'conscript': all.forEach(p=>{ if(F){ addUnit(s,p,'troop',s.players[p].home,home(p)); addUnit(s,p,'troop',s.players[p].home,home(p)); } else gainTG(s,p,1); }); break;
    case 'sanction': F? s.laws.push('sanction') : all.forEach(p=>gainTokens(s,p,1)); break;
  }
}
JOBS.councilEnd=(s)=>{ for(const id in s.planets) s.planets[id].exh=false; s.queue.unshift({k:'startRound'}); };

// ---------- RESEARCH ----------
function researchable(s,p){ const P=s.players[p];
  const specs={}; ownedPlanets(s,p).forEach(x=>{ if(x.spec) specs[x.spec]=(specs[x.spec]||0)+1; });
  return TECHS.filter(t=>!P.techs.includes(t.id) && (!t.faction||t.faction===P.faction) && Object.entries(t.req).every(([c,n])=>techCount(P,c)+(specs[c]||0)>=n)); }
function techCost(s,p,base){ return Math.max(0,base-(hasTech(s,p,'ledger')?2:0)-(s.players[p].faction==='iridane'?1:0)); }
JOBS.research=(s,j)=>{ const p=j.p; const opts=researchable(s,p).map(t=>({label:t.name+(t.unit?' ◆':''),sub:`[${D.COLOR_NAMES[t.c]}] ${t.desc}`,val:t.id,color:D.COLORS[t.c]}));
  if(!j.free){ const cost=techCost(s,p,j.cost); if(avail(s,p,'res')<cost) return; }
  if(!opts.length) return; opts.push({label:j.free?'Skip':'Decline',val:null});
  choice(s,p,'research',`${pname(s,p)}: research a technology`+(j.free?' (free)':` (${techCost(s,p,j.cost)} resources)`),opts,{free:!!j.free,cost:j.cost||0});
};
function grantTech(s,p,id){ s.players[p].techs.push(id); log(s,`${pname(s,p)} researches ${TECH[id].name}.`,p); ev(s,{type:'tech',p,id}); }

// ---------- OBJECTIVES ----------
function objMet(s,p,id){ const P=s.players[p]; const o=OBJ[id];
  if(o.spend){ if(o.spend.res) return avail(s,p,'res')-0>=o.spend.res; if(o.spend.inf) return avail(s,p,'inf')>=o.spend.inf; if(o.spend.tg) return P.tg>=o.spend.tg; }
  const own=ownedPlanets(s,p); const nh=nonHomePlanets(s,p);
  const traits=t=>own.filter(x=>x.trait===t).length;
  const structOut=s.units.filter(u=>u.o===p&&isStruct(s,u)&&s.hexes[u.hex].home!==p).length;
  const cnt=t=>s.units.filter(u=>u.o===p&&u.t===t).length;
  switch(id){
    case 'frontier': return nh.length>=5;
    case 'scholars': return P.techs.filter(t=>!P.startTechs.includes(t)).length>=3;
    case 'picket': return hexesWithShips(s,p).length>=4;
    case 'pathfinders': return ['forge','verdant','harmonic'].filter(t=>traits(t)>0).length>=2;
    case 'outposts': return structOut>=2;
    case 'armada': return cnt('dread')>=2||cnt('bastion')>=1;
    case 'charted': { const hs=new Set([...hexesWithShips(s,p),...own.map(x=>x.hex)]); return [...hs].filter(k=>s.hexes[k].anomaly||s.hexes[k].gate).length>=2; }
    case 'dominionworlds': return nh.length>=10;
    case 'polymath': return ['G','B','R','Y'].filter(c=>techCount(P,c)>=2).length>=3;
    case 'invader': return own.some(x=>x.homeOf!==undefined&&x.homeOf!==p);
    case 'triad': return ['forge','verdant','harmonic'].every(t=>traits(t)>=2);
    case 'ironfleet': return cnt('dread')>=4||(cnt('bastion')>=1&&cnt('flagship')>=1);
    case 'heart': { const hs=hexesWithShips(s,p); return hs.includes(s.throneHex) && neighbors(s,s.throneHex).filter(k=>hs.includes(k)).length>=2; }
  } return false; }
function secretMet(s,p,id){ const P=s.players[p]; const own=ownedPlanets(s,p);
  if(SEC[id].ev) return !!P.evFlags[id];
  switch(id){
    case 'veilhold': return [...hexesWithShips(s,p),...own.map(x=>x.hex)].some(k=>s.hexes[k].anomaly==='veil');
    case 'fortress': return s.units.filter(u=>u.o===p&&u.t==='bulwark').length>=4;
    case 'hoard': return P.tg>=9;
    case 'arsenal': return P.techs.filter(t=>TECH[t]&&TECH[t].unit).length>=2;
    case 'specialist': return new Set(own.filter(x=>x.spec).map(x=>x.spec)).size>=3;
    case 'encircle': { const hs=hexesWithShips(s,p); return s.players.filter(o=>o.i!==p && neighbors(s,o.home).some(k=>hs.includes(k))).length>=2; }
    case 'relic': return P.frags>=2;
    case 'throne': return shipsOf(s,p,s.throneHex).length>=3;
    case 'dualfront': return new Set(own.map(x=>x.hex)).size>=6;
    case 'mogul': return own.reduce((a,x)=>a+planetRes(s,x.id),0)>=12;
  } return false; }
function scoreObj(s,p,id){ const o=OBJ[id]; if(o.spend){ if(o.spend.res) pay(s,p,o.spend.res,'res'); if(o.spend.inf) pay(s,p,o.spend.inf,'inf'); if(o.spend.tg) gainTG(s,p,-o.spend.tg); }
  s.objectives.find(x=>x.id===id).by.push(p); gainVP(s,p,o.vp,o.name); }

// ---------- PENDING RESOLUTION ----------
const RES = {};
RES.pick=(s,pd,v)=>{ const p=pd.p; const m=s.mandates[v]; m.owner=p; s.players[p].mand.push(v); if(m.bonus){ gainTG(s,p,m.bonus); m.bonus=0; } log(s,`${pname(s,p)} takes the ${MAN[v].name} mandate.`,p); };
RES.scorePublic=(s,pd,v)=>{ if(v) scoreObj(s,pd.p,v); };
RES.scoreSecret=(s,pd,v)=>{ if(!v) return; const P=s.players[pd.p]; P.secrets=P.secrets.filter(x=>x!==v); P.scored.push(v); gainVP(s,pd.p,1,'Secret: '+SEC[v].name); };
RES.tokens=(s,pd,v)=>{ const c=s.players[pd.p].cmd; c.tactic+=v[0]; c.fleet+=v[1]; c.strat+=v[2]; };
RES.research=(s,pd,v)=>{ if(!v) return; const p=pd.p; if(!pd.ctx.free) pay(s,p,techCost(s,p,pd.ctx.cost),'res'); grantTech(s,p,v); };
RES.vote=(s,pd,v)=>{ const p=pd.p; const P=s.players[p];
  if(v.veto){ P.hand.splice(P.hand.indexOf('veto'),1); s.council.vetoed=true; log(s,`${P.name} vetoes the edict!`,p); return; }
  if(!v.o){ log(s,`${P.name} abstains.`,p); return; }
  let total=voteCount(s,p); let n=v.full?total:Math.ceil(total/2);
  // exhaust planets for votes
  let need=n-voteBonus(s,p); for(const x of readyPlanets(s,p).sort((a,b)=>planetInf(s,b.id)-planetInf(s,a.id))){ if(need<=0) break; if(planetInf(s,x.id)>0){ x.exh=true; need-=planetInf(s,x.id); } }
  if(v.bribe){ P.hand.splice(P.hand.indexOf('bribe'),1); n+=3; }
  s.council.votes.push({p,o:v.o,n}); log(s,`${P.name} casts ${n} votes for ${v.o.startsWith('p')?pname(s,+v.o.slice(1)):v.o}.`,p);
};
RES.secondary=(s,pd,v)=>{ if(!v) return; const p=pd.p; const m=pd.ctx.m; const P=s.players[p];
  const free = freeSecondary(P,m);
  if(!free){ if(P.cmd.strat<1) return; P.cmd.strat--; }
  log(s,`${P.name} follows ${MAN[m].name}.`,p);
  SECONDARY[m](s,p);
};
RES.choiceThen=(s,pd,v)=>{ const fn=CHOICE_HANDLERS[pd.ctx.h]; fn(s,pd.p,v,pd.ctx); };
RES.retreat=(s,pd,v)=>{ if(v) doRetreat(s,pd.p,v); };
RES.combatCard=(s,pd,v)=>{ if(v) playCombatCard(s,pd.p,v); };

function freeSecondary(P,m){ return m==='herald' || (m==='cartel'&&P.faction==='orrin') || (m==='insight'&&P.faction==='hesperine'); }
function resolvePending(s,idx){
  const pd=s.pending.shift(); const opt=pd.opts[idx]; const v=opt?opt.val:null;
  RES[pd.kind](s,pd,v);
}

// ---------- STRATEGIC ACTIONS ----------
const PRIMARY={}, SECONDARY={}, CHOICE_HANDLERS={};
function chooseThen(s,p,h,prompt,opts,ctx){ choice(s,p,'choiceThen',prompt,opts,Object.assign({h},ctx||{})); }
PRIMARY.herald=(s,p)=>{ s.speaker=p; gainTokens(s,p,2); if(s.players[p].faction==='solari') gainTG(s,p,1); log(s,`${pname(s,p)} becomes Speaker and gains 2 command tokens.`,p); };
SECONDARY.herald=(s,p)=>{ if(pay(s,p,3,'inf')) gainTokens(s,p,1); };
PRIMARY.envoy=(s,p)=>{ const opts=Object.values(s.hexes).filter(h=>h.home!==p).map(h=>({label:hexLabel(s,h.k),val:h.k,hex:h.k}));
  chooseThen(s,p,'envoy','Envoy: choose a system to lock against all other players',opts); };
CHOICE_HANDLERS.envoy=(s,p,k)=>{ const h=s.hexes[k]; s.players.forEach(o=>{ if(o.i!==p && !h.tokens.includes(o.i)) h.tokens.push(o.i); });
  log(s,`${pname(s,p)} declares ${hexLabel(s,k)} an Envoy sanctuary.`,p); let n=2; for(const x of ownedPlanets(s,p).filter(x=>x.exh).sort((a,b)=>(b.res+b.inf)-(a.res+a.inf))){ if(n--<=0) break; x.exh=false; } };
SECONDARY.envoy=(s,p)=>{ let n=2; for(const x of ownedPlanets(s,p).filter(x=>x.exh).sort((a,b)=>(b.res+b.inf)-(a.res+a.inf))){ if(n--<=0) break; x.exh=false; } };
PRIMARY.cartel=(s,p)=>{ gainTG(s,p,3+(hasTech(s,p,'futures')?2:0)); s.players[p].comm=commValue(s,p); log(s,`${pname(s,p)} gains 3 trade goods and refills commodities.`,p); };
SECONDARY.cartel=(s,p)=>{ s.players[p].comm=commValue(s,p); };
function buildOpts(s,p,types){ const out=[]; for(const x of ownedPlanets(s,p)){ for(const t of types){
    const have=s.units.filter(u=>u.o===p&&u.t===t).length; if(have>=UNITS[t].limit) continue;
    if(t==='shipyard' && s.units.some(u=>u.pl===x.id&&u.t==='shipyard')) continue;
    out.push({label:`${UNITS[t].name} on ${x.name}`,val:{pid:x.id,t},hex:x.hex}); } } return out; }
PRIMARY.foundry=(s,p)=>{ const o=buildOpts(s,p,['shipyard','bulwark']); if(o.length) chooseThen(s,p,'foundry1','Foundry: build a structure',o); };
CHOICE_HANDLERS.foundry1=(s,p,v)=>{ placeStruct(s,p,v); const o=buildOpts(s,p,['bulwark']); if(o.length) chooseThen(s,p,'foundry2','Foundry: build an extra Bulwark',o); };
CHOICE_HANDLERS.foundry2=(s,p,v)=>{ placeStruct(s,p,v); };
SECONDARY.foundry=(s,p)=>{ const o=buildOpts(s,p,['bulwark']); if(o.length) chooseThen(s,p,'foundry2','Foundry: build a Bulwark',o); };
function placeStruct(s,p,v){ if(!v) return; const pl=s.planets[v.pid]; addUnit(s,p,v.t,pl.hex,pl.id); log(s,`${pname(s,p)} builds a ${UNITS[v.t].name} on ${pl.name}.`,p); }
PRIMARY.muster=(s,p)=>{ const P=s.players[p]; addUnit(s,p,'troop',P.home,P.homePlanet); addUnit(s,p,'troop',P.home,P.homePlanet); if(P.faction==='tzarkhet') addUnit(s,p,'troop',P.home,P.homePlanet);
  const hs=Object.values(s.hexes).filter(h=>h.tokens.includes(p)).map(h=>({label:hexLabel(s,h.k),val:h.k,hex:h.k}));
  log(s,`${P.name} musters 2 Troops at home.`,p);
  if(hs.length){ hs.push({label:'Keep tokens',val:null}); chooseThen(s,p,'muster','Muster: recall a command token from the board',hs); } };
CHOICE_HANDLERS.muster=(s,p,k)=>{ if(!k) return; const h=s.hexes[k]; h.tokens=h.tokens.filter(x=>x!==p); s.players[p].cmd.tactic++; };
SECONDARY.muster=(s,p)=>{ const P=s.players[p]; addUnit(s,p,'troop',P.home,P.homePlanet); };
PRIMARY.archive=(s,p)=>{ s.queue.unshift({k:'research',p,free:true},{k:'research',p,cost:6}); };
SECONDARY.archive=(s,p)=>{ s.queue.unshift({k:'research',p,cost:s.laws.includes('sanction')?6:4}); };
PRIMARY.insight=(s,p)=>{ const hes=s.players[p].faction==='hesperine'; drawAction(s,p,2+(hasTech(s,p,'deepcover')?1:0)); const lead=s.players.filter(o=>o.i!==p).sort((a,b)=>hes?(b.tg-a.tg):(b.vp-a.vp||b.tg-a.tg))[0];
  if(lead && (hes || lead.vp>s.players[p].vp)){ const n=Math.min(hes?3:2,lead.tg); lead.tg-=n; gainTG(s,p,n); log(s,`${pname(s,p)} siphons ${n} trade goods from ${lead.name}.`,p); } };
SECONDARY.insight=(s,p)=>{ drawAction(s,p,1+(hasTech(s,p,'deepcover')?1:0)); };
PRIMARY.dominion=(s,p)=>{ const opts=s.objectives.filter(o=>!o.by.includes(p)&&objMet(s,p,o.id)).map(o=>({label:OBJ[o.id].name+` (+${OBJ[o.id].vp} VP)`,sub:OBJ[o.id].text,val:o.id}));
  const after=()=>{ if(s.planets[s.thronePlanet].owner===p) gainVP(s,p,1,'Dominion over Aurelion'); else drawSecret(s,p); };
  if(opts.length){ opts.push({label:'Score nothing',val:null}); s.queue.unshift({k:'fn',fn:'dominionAfter',p}); chooseThen(s,p,'dominion','Dominion: score a public objective now',opts); }
  else after(); };
CHOICE_HANDLERS.dominion=(s,p,v)=>{ if(v) scoreObj(s,p,v); };
JOBS.fn=(s,j)=>{ if(j.fn==='dominionAfter'){ const p=j.p; if(s.phase==='over') return; if(s.planets[s.thronePlanet].owner===p) gainVP(s,p,1,'Dominion over Aurelion'); else drawSecret(s,p); } };
SECONDARY.dominion=(s,p)=>{ drawSecret(s,p); };

JOBS.secondaries=(s,j)=>{ const m=j.m; const n=s.players.length; const jobs=[];
  for(let i=1;i<n;i++){ const p=(j.p+i)%n; jobs.push({k:'askSecondary',p,m}); }
  jobs.push({k:'nextTurn'}); s.queue.unshift(...jobs); };
JOBS.askSecondary=(s,j)=>{ if(s.phase==='over') return; const P=s.players[j.p]; const m=MAN[j.m];
  const free = freeSecondary(P,j.m);
  if(!free && P.cmd.strat<1) return;
  if(j.m==='herald' && avail(s,j.p,'inf')<3) return;
  if(j.m==='archive' && avail(s,j.p,'res')<techCost(s,j.p,s.laws.includes('sanction')?6:4)) return;
  choice(s,j.p,'secondary',`${P.name}: follow ${m.name}? ${free?'':'(costs 1 strategy token, you have '+P.cmd.strat+')'}`,[{label:'Follow',sub:m.secondary,val:true},{label:'Decline',val:false}],{m:j.m}); };

// ---------- COMBAT ----------
function hitsNeeded(s,o,t){ const st=stat(s,o,t); return st.combat; }
function strengthOf(s,units){ let x=0; for(const u of units){ const st=stat(s,u.o,u.t); if(st.cls==='ship'&&st.combat){ x+=(st.dice||1)*(11-st.combat)/10*(st.sustain?1.7:1);} if(st.cls==='ground'&&st.ground){ x+=(11-st.ground)/10*(st.sustain?1.7:1);} } return x; }
function assignHits(s,side,hits,mode){ // returns destroyed list
  const dead=[]; let canc=0;
  const P=side>=0?s.players[side]:null;
  if(P && hits>0 && P.hand.includes('evasive') && mode==='space' && (P.ai? hits>=2||strengthOf(s,s.combat?combatUnits(s,side):[])<4 : true)){
    // auto-play evasive for everyone (human convenience)
    P.hand.splice(P.hand.indexOf('evasive'),1); hits--; canc++; log(s,`${P.name} plays Evasive Maneuvers (−1 hit).`,side); }
  if(P && hits>0 && hasTech(s,side,'lattice') && s.combat && !(s.combat.lat||{})[side]){ s.combat.lat=s.combat.lat||{}; s.combat.lat[side]=true; hits--; }
  const pool = ()=> mode==='space' ? s.units.filter(u=>u.o===side&&u.hex===s.combat.hex&&!u.pl&&isShip(s,u))
                                   : s.units.filter(u=>u.o===side&&u.pl===s.combat.pl&&isGround(s,u));
  while(hits>0){
    const us=pool(); if(!us.length) break;
    // sustain first on undamaged sustain units (not fighters)
    const sus=us.filter(u=>{ const st=stat(s,u.o,u.t); return st.sustain && (u.d===0 || (st.sustain2&&u.d===1)); }).sort((a,b)=>(stat(s,a.o,a.t).cost||0)-(stat(s,b.o,b.t).cost||0));
    const fighters=us.filter(u=>isFighter(s,u));
    const ground=us.filter(u=>isGround(s,u));
    if(fighters.length){ removeUnit(s,fighters[0]); dead.push(fighters[0]); hits--; continue; }
    if(mode==='space' && ground.length && us.filter(u=>isShip(s,u)).length===0){ break; }
    if(sus.length){ sus[0].d++; hits--; continue; }
    const rest=us.filter(u=>!isGround(s,u)||mode==='ground').sort((a,b)=>(stat(s,a.o,a.t).cost||0)/(stat(s,a.o,a.t).per||1)-(stat(s,b.o,b.t).cost||0)/(stat(s,b.o,b.t).per||1));
    if(!rest.length) break; removeUnit(s,rest[0]); dead.push(rest[0]); hits--;
  }
  return dead;
}
function combatUnits(s,side){ const c=s.combat; if(c.mode==='space') return s.units.filter(u=>u.o===side&&u.hex===c.hex&&!u.pl&&isShip(s,u)); return s.units.filter(u=>u.o===side&&u.pl===c.pl&&isGround(s,u)); }
function rollSide(s,side,round){ const c=s.combat; const rolls=[]; let hits=0;
  const P=side>=0?s.players[side]:null; const h=s.hexes[c.hex];
  let mod=(c.mods[side]||0);
  const F=P?P.faction:null; const foe= side===c.a?c.d:c.a; const FP=foe>=0?s.players[foe]:null;
  if(c.mode==='space'){ if(P&&round===1&&hasTech(s,side,'matrix')) mod++; if(h.anomaly==='veil'&&side===c.d) mod++; if(h.anomaly==='veil'&&F==='nythal') mod++;
    if(F==='cinder'&&side===c.a&&round===1) mod++;
    if(F==='tzarkhet') mod += round===1?-1:1;
    if(F==='nhalvesh'&&h.anomaly) mod++;
    if(FP&&round===1&&foe===c.a&&hasTech(s,foe,'undertow')) mod--;
    if(F==='hesperine'&&round===1&&combatUnits(s,side).some(u=>u.t==='flagship')) mod++; }
  else { if(F==='cinder') mod++; if(s.laws.includes('martial')&&side===c.d) mod++; if(F==='tzarkhet'&&round>=2) mod++; if(P&&round===1&&hasTech(s,side,'venom')) mod++; }
  if(P&&P.boostRound===s.round) mod++;
  const flagAura = c.mode==='space' && P && P.faction==='solari' && combatUnits(s,side).some(u=>u.t==='flagship');
  for(const u of combatUnits(s,side)){ const st=stat(s,u.o,u.t); const val = c.mode==='space'?st.combat:st.ground; if(!val) continue;
    const dice=c.mode==='space'?(st.dice||1):(st.gdice||1); const m=mod+(flagAura&&u.t!=='flagship'?1:0);
    for(let i=0;i<dice;i++){ const r=d10(s); const hit=r>=val-m; rolls.push({t:u.t,r,need:val-m,hit}); if(hit) hits++; } }
  return {rolls,hits}; }
JOBS.cannonOffense=(s,j)=>{ const p=j.p, hex=j.hex; const rep={type:'cannon',hex,shots:[]};
  for(const o of s.players){ if(o.i===p) continue; if(s.players[p].faction==='nythal') continue;
    const bw=s.units.filter(u=>u.o===o.i&&u.t==='bulwark'&&(u.hex===hex||(stat(s,o.i,'bulwark').range&&neighbors(s,hex).includes(u.hex))));
    if(!bw.length||!shipsOf(s,p,hex).length) continue;
    let hits=0; const rolls=[]; for(const b of bw){ const st=stat(s,o.i,'bulwark'); for(let i=0;i<st.cannon[1];i++){ const r=d10(s); rolls.push({r,need:st.cannon[0],hit:r>=st.cannon[0]}); if(r>=st.cannon[0]) hits++; } }
    s.combat={hex,mode:'space',a:p,d:o.i,mods:{}};
    const dead=assignHits(s,p,hits,'space'); s.combat=null;
    rep.shots.push({p:o.i,rolls,hits,dead:dead.map(u=>u.t)});
    log(s,`${o.name}'s Bulwarks fire on ${pname(s,p)}: ${hits} hit(s).`,o.i);
    if(dead.length && !shipsOf(s,p,hex).length && enemyShipOwners(s,hex,o.i).length===0) o.evFlags.scorched=true;
  }
  if(rep.shots.length) ev(s,rep);
};
JOBS.spaceCombat=(s,j)=>{ const p=j.p, hex=j.hex; const foes=enemyShipOwners(s,hex,p); if(!foes.length||!shipsOf(s,p,hex).length) return;
  const d=foes.sort((a,b)=>shipsOf(s,b,hex).length-shipsOf(s,a,hex).length)[0];
  s.combat={hex,mode:'space',a:p,d,round:0,mods:{},rep:{type:'battle',mode:'space',hex,a:p,d,rounds:[],start:{a:combatSummary(s,p,hex),d:combatSummary(s,d,hex)}}};
  log(s,`⚔ Space battle at ${hexLabel(s,hex)}: ${pname(s,p)} vs ${pname(s,d)}.`,p);
  for(const side of [p,d]){ if(side>=0&&hasTech(s,side,'mindfire')&&d10(s)>=6){ const foe=side===p?d:p; const t=combatUnits(s,foe).sort((a,b)=>(stat(s,a.o,a.t).cost||0)-(stat(s,b.o,b.t).cost||0))[0]; if(t){ removeUnit(s,t); log(s,`Mindfire! ${pname(s,side)} destroys an enemy ${stat(s,t.o,t.t).name}.`,side);} } }
  s.queue.unshift({k:'combatCards'},{k:'flak'},{k:'combatRound'});
};
function combatSummary(s,p,hex,pl){ const us = pl? s.units.filter(u=>u.o===p&&u.pl===pl&&isGround(s,u)) : s.units.filter(u=>u.o===p&&u.hex===hex&&!u.pl&&isShip(s,u)); const c={}; us.forEach(u=>c[u.t]=(c[u.t]||0)+1); return c; }
JOBS.combatCards=(s)=>{ const c=s.combat; if(!c) return;
  for(const side of [c.a,c.d]){ if(side<0) continue; const P=s.players[side];
    const cards=[...new Set(P.hand.filter(id=>ACT[id].when==='combat' && (!!ACT[id].ground)===(c.mode==='ground')))];
    if(!cards.length) continue;
    const opts=cards.map(id=>({label:'Play '+ACT[id].name,sub:ACT[id].text,val:id})); opts.push({label:'No card',val:null});
    choice(s,side,'combatCard',`${P.name}: play a combat card?`,opts); }
};
function playCombatCard(s,p,id){ const P=s.players[p]; const c=s.combat; if(!c) return; const i=P.hand.indexOf(id); if(i<0) return; P.hand.splice(i,1);
  log(s,`${P.name} plays ${ACT[id].name}!`,p); ev(s,{type:'card',p,id});
  if(id==='overcharge') c.mods[p]=(c.mods[p]||0)+1;
  if(id==='warcry') c.mods[p]=(c.mods[p]||0)+2;
  if(id==='ambush'){ const foe=p===c.a?c.d:c.a; const n=Math.min(3,combatUnits(s,p).filter(u=>u.t==='cruiser'||u.t==='escort').length); let h=0; for(let i=0;i<n;i++) if(d10(s)>=7) h++;
    const dead=[]; for(let i=0;i<h;i++){ const us=combatUnits(s,foe).sort((a,b)=>(stat(s,a.o,a.t).cost||0)-(stat(s,b.o,b.t).cost||0)); if(us[0]){ removeUnit(s,us[0]); dead.push(us[0].t);} }
    log(s,`Ambush destroys ${dead.length} ship(s).`,p); }
}
JOBS.flak=(s)=>{ const c=s.combat; if(!c||c.mode!=='space') return; const rnd1={flak:true,rolls:{},hits:{},dead:{}};
  for(const [side,foe] of [[c.a,c.d],[c.d,c.a]]){ const es=combatUnits(s,side).filter(u=>stat(s,side,u.t).flak);
    if(foe>=0 && s.players[foe].faction==='nythal' && combatUnits(s,foe).some(u=>u.t==='flagship')) continue;
    let hits=0; const rolls=[]; for(const u of es){ const [v,n]=stat(s,side,u.t).flak; for(let i=0;i<n;i++){ const r=d10(s); rolls.push({t:u.t,r,need:v,hit:r>=v}); if(r>=v) hits++; } }
    if(!rolls.length) continue; const fs=combatUnits(s,foe).filter(u=>isFighter(s,u)); const dead=fs.slice(0,hits); dead.forEach(u=>removeUnit(s,u));
    rnd1.rolls[side]=rolls; rnd1.hits[side]=hits; rnd1.dead[foe]=dead.map(u=>u.t); }
  if(Object.keys(rnd1.rolls).length) c.rep.rounds.push(rnd1);
};
JOBS.combatRound=(s)=>{ const c=s.combat; if(!c) return; c.round++;
  for(const side of [c.a,c.d]){ if(side<0) continue; const F=s.players[side].faction; const fl=combatUnits(s,side).find(u=>u.t==='flagship');
    if(fl&&F==='tzarkhet') fl.d=0;
    if(fl&&F==='nhalvesh'&&c.mode==='space'){ const foe=side===c.a?c.d:c.a; const it=combatUnits(s,foe).find(u=>isFighter(s,u)); if(it) removeUnit(s,it); } }
  const A=combatUnits(s,c.a), Dd=combatUnits(s,c.d);
  if(!A.length||!Dd.length||c.round>25){ s.queue.unshift({k:'combatEnd'}); return; }
  const ra=rollSide(s,c.a,c.round), rd=rollSide(s,c.d,c.round);
  const deadD=assignHits(s,c.d,ra.hits,c.mode), deadA=assignHits(s,c.a,rd.hits,c.mode);
  c.rep.rounds.push({rolls:{[c.a]:ra.rolls,[c.d]:rd.rolls},hits:{[c.a]:ra.hits,[c.d]:rd.hits},dead:{[c.a]:deadA.map(u=>u.t),[c.d]:deadD.map(u=>u.t)}});
  for(const [side,dead] of [[c.a,deadA],[c.d,deadD]]) if(side>=0&&hasTech(s,side,'reclaim')) dead.filter(u=>!isFighter(s,u)&&isShip(s,u)).forEach(()=>{ if(d10(s)>=6) gainTG(s,side,1); });
  c.kills=(c.kills||{}); c.kills[c.a]=(c.kills[c.a]||0)+deadD.filter(u=>!isFighter(s,u)).length; c.kills[c.d]=(c.kills[c.d]||0)+deadA.filter(u=>!isFighter(s,u)).length;
  if(deadD.some(u=>u.t==='flagship')&&c.a>=0) s.players[c.a].evFlags.kingslayer=true;
  if(deadA.some(u=>u.t==='flagship')&&c.d>=0) s.players[c.d].evFlags.kingslayer=true;
  if(c.mode==='ground' && c.d===NEUTRAL){} // nothing
  // ground troops rebirth
  if(c.mode==='ground') for(const [side,dead] of [[c.a,deadA],[c.d,deadD]]){ if(side>=0&&hasTech(s,side,'rebirth')){ for(const u of dead){ if(u.t==='troop'&&d10(s)>=7){ const P=s.players[side]; addUnit(s,side,'troop',P.home,P.homePlanet);} } } }
  const A2=combatUnits(s,c.a), D2=combatUnits(s,c.d);
  if(!A2.length||!D2.length){ s.queue.unshift({k:'combatEnd'}); return; }
  s.queue.unshift({k:'combatRound'});
  if(c.mode==='space' && c.a>=0){ const opts=retreatOpts(s,c.a,c.hex);
    if(opts.length){ if(isAI(s,c.a)){ if(strengthOf(s,A2)<strengthOf(s,D2)*0.55 && rnd(s)<0.8) { doRetreat(s,c.a,opts[0].val); } }
      else choice(s,c.a,'retreat',`Round ${c.round} done. Your fleet: ${A2.length} ships · Enemy: ${D2.length}. Continue?`,[{label:'Continue fighting',val:null},...opts]); } }
};
function retreatOpts(s,p,hex){ if(p>=0&&s.players[p].faction==='cinder') return []; return neighbors(s,hex).filter(k=>{ const h=s.hexes[k]; if(h.anomaly==='pulsar'||h.anomaly==='debris'&&!hasTech(s,p,'phase')) return false; if(enemyShipOwners(s,k,p).length) return false;
    return shipsOf(s,p,k).length>0 || ownedPlanets(s,p).some(x=>x.hex===k); }).map(k=>({label:'Retreat to '+hexLabel(s,k),val:k,hex:k})); }
function doRetreat(s,p,k){ const c=s.combat; if(!c) return; for(const u of s.units.filter(u=>u.o===p&&u.hex===c.hex&&!u.pl)) u.hex=k;
  if(!s.hexes[k].tokens.includes(p)) s.hexes[k].tokens.push(p);
  log(s,`${pname(s,p)} retreats to ${hexLabel(s,k)}.`,p); c.retreated=p; s.queue=s.queue.filter(j=>j.k!=='combatRound'); s.queue.unshift({k:'combatEnd'}); }
JOBS.combatEnd=(s)=>{ const c=s.combat; if(!c) return; const A=combatUnits(s,c.a), Dd=combatUnits(s,c.d);
  let win=null; if(A.length&&!Dd.length) win=c.a; else if(Dd.length&&!A.length) win=c.d;
  if(c.retreated!==undefined) win = c.retreated===c.a?c.d:c.a;
  c.rep.winner=win; c.rep.end={a:combatSummary(s,c.a,c.hex,c.mode==='ground'?c.pl:null),d:combatSummary(s,c.d,c.hex,c.mode==='ground'?c.pl:null)}; c.rep.pl=c.pl;
  ev(s,c.rep);
  log(s, win===null? 'The battle ends with mutual annihilation.' : `${pname(s,win)} wins the ${c.mode} battle.`, win===null?null:win);
  for(const side of [c.a,c.d]) if(side>=0&&s.players[side].faction==='aegis') combatUnits(s,side).forEach(u=>u.d=0);
  if(c.mode==='space'){ for(const side of [c.a,c.d]) if(side>=0&&hasTech(s,side,'plating')) combatUnits(s,side).forEach(u=>u.d=0);
    for(const side of [c.a,c.d]) if(side>=0&&s.players[side].faction==='grell'&&c.kills&&c.kills[side]){ gainTG(s,side,c.kills[side]); log(s,`${pname(s,side)} salvages ${c.kills[side]} trade goods from the wreckage.`,side); }
    if(win!==null&&win>=0&&(c.kills&&c.kills[win]>=3)) s.players[win].evFlags.crushing=true;
    if(win!==null&&win>=0&&s.players[win].faction==='orrin'&&combatUnits(s,win).some(u=>u.t==='flagship')) gainTG(s,win,2);
    // ground units in space without ships are lost
    for(const side of [c.a,c.d]){ if(!s.units.some(u=>u.o===side&&u.hex===c.hex&&!u.pl&&isShip(s,u)&&!isFighter(s,u))){ s.units.filter(u=>u.o===side&&u.hex===c.hex&&!u.pl).forEach(u=>removeUnit(s,u)); } }
  } else { const pl=s.planets[c.pl];
    if(win===c.a && c.a>=0){ s.players[c.a].evFlags.beachhead=true; capturePlanet(s,c.a,pl.id); } }
  s.combat=null; };
function capturePlanet(s,p,pid){ const pl=s.planets[pid]; const prev=pl.owner;
  if(prev===p) return; s.units.filter(u=>u.pl===pid&&u.o!==p&&isStruct(s,u)).forEach(u=>removeUnit(s,u));
  pl.owner=p; pl.exh=true; log(s,`${pname(s,p)} takes control of ${pl.name}.`,p); ev(s,{type:'capture',p,pid});
  if(pl.throne && !s.throneTaken){ s.throneTaken=true; gainVP(s,p,1,'First to seize Aurelion'); log(s,'The Galactic Council will now convene each round.'); } }

// ---------- TACTICAL ACTION ----------
function hexLabel(s,k){ const h=s.hexes[k]; if(h.kind==='throne') return 'Aurelion'; if(h.kind==='home') return pname(s,h.home)+' Home';
  if(h.planets.length&&h.charted) return h.planets.map(id=>s.planets[id].name).join(' / ');
  const an={debris:'Debris Belt',veil:'Dust Veil',collapsar:'Collapsar',pulsar:'Pulsar'}[h.anomaly]; if(an) return an+' '+k; if(!h.charted) return 'Uncharted '+k; return 'Deep Space '+k; }

function doMove(s,p,target,ids){
  const units=ids.map(id=>s.units.find(u=>u.id===id));
  const dist=reach(s,p,target);
  const lost=[];
  for(const u of units){ const st=stat(s,p,u.t); if(isShip(s,u)&&!isFighter(s,u)&&dist[u.hex]&&dist[u.hex].col&&!hasTech(s,p,'weave')&&s.players[p].faction!=='nhalvesh'){ if(d10(s)<=3){ lost.push(u); } } }
  const lostSet=new Set(lost.map(u=>u.id));
  const fromHexes=[...new Set(units.map(u=>u.hex))];
  for(const u of units){ u.hex=target; u.pl=null; }
  for(const u of lost) removeUnit(s,u);
  if(lost.length) log(s,`The Collapsar swallows ${lost.length} of ${pname(s,p)}'s ships!`,p);
  // capacity trim
  let over=cargoIn(s,p,target)-capacityIn(s,p,target)-yardFighterBonus(s,p,target);
  while(over>0){ const c=s.units.find(u=>u.o===p&&u.hex===target&&!u.pl&&(isFighter(s,u)||isGround(s,u))); if(!c) break; removeUnit(s,c); over--; }
  const moved=units.filter(u=>!lostSet.has(u.id));
  if(moved.length) log(s,`${pname(s,p)} moves ${moved.length} unit(s) into ${hexLabel(s,target)}.`,p);
  ev(s,{type:'move',p,to:target,from:fromHexes,n:moved.length});
  const h=s.hexes[target];
  if(moved.length){ h.charted=true; neighbors(s,target).forEach(k=>s.hexes[k].charted=true);
    if(!h.disc && h.kind==='sys'){ h.disc=true; s.queue.unshift({k:'discover',p,hex:target}); } }
}
JOBS.discover=(s,j)=>{ const p=j.p, hex=j.hex; if(!s.decks.disc.length) s.decks.disc=shuffle(s,DISCOVERIES.flatMap(a=>Array(a.n).fill(a.id)));
  const id=s.decks.disc.pop(); const d=DISC[id]; const P=s.players[p]; const h=s.hexes[hex];
  log(s,`Discovery at ${hexLabel(s,hex)}: ${d.name}. ${d.text}`,p); ev(s,{type:'discovery',p,id,hex});
  switch(id){
    case 'cache': gainTG(s,p,2); break;
    case 'fragment': P.frags++; if(P.frags%3===0) gainVP(s,p,1,'Relic Fragments assembled'); break;
    case 'derelict': addUnit(s,p,'escort',hex,null); break;
    case 'colonists': { const pl=h.planets.map(id=>s.planets[id]).find(x=>x.owner===null||x.owner===p); if(pl){ addUnit(s,p,'troop',hex,pl.id); if(pl.owner===null) capturePlanet(s,p,pl.id);} break; }
    case 'archive': drawAction(s,p,1); break;
    case 'map': gainTokens(s,p,1); break;
    case 'pirates': { const sh=shipsOf(s,p,hex).filter(u=>!isFighter(s,u)).sort((a,b)=>(stat(s,p,a.t).cost||0)-(stat(s,p,b.t).cost||0)); if(sh.length>1) removeUnit(s,sh[0]); break; }
  }
};
function invadablePlanets(s,p,hex){ return s.hexes[hex].planets.filter(id=>s.planets[id].owner!==p); }
function groundInSpace(s,p,hex){ return s.units.filter(u=>u.o===p&&u.hex===hex&&!u.pl&&isGround(s,u)); }
JOBS.afterCombat=(s,j)=>{ const p=j.p, hex=j.hex; if(s.phase==='over') return;
  const ships=shipsOf(s,p,hex); const foes=enemyShipOwners(s,hex,p);
  if(ships.length && !foes.length && invadablePlanets(s,p,hex).length && groundInSpace(s,p,hex).length){ s.await={p,kind:'invade',hex}; return; }
  s.queue.unshift({k:'toProduce',p,hex}); };
JOBS.toProduce=(s,j)=>{ if(s.phase==='over') return; const p=j.p,hex=j.hex;
  if(prodCapacity(s,p,hex)>0 && !enemyShipOwners(s,hex,p).length){ s.await={p,kind:'produce',hex}; return; }
  s.queue.unshift({k:'endTactical',p}); };
JOBS.endTactical=(s,j)=>{ s.players[j.p].surge=false; s.tac=null; s.await={p:j.p,kind:'done'}; s.queue.unshift({k:'nextTurn'}); };

function doInvade(s,p,hex,alloc){ // alloc: {pid:[unitIds]}
  const jobs=[];
  for(const pid in alloc){ const ids=alloc[pid]; if(!ids.length) continue; const pl=s.planets[pid]; if(pl.hex!==hex||pl.owner===p) continue;
    jobs.push({k:'landing',p,pid,ids}); }
  s.queue.unshift(...jobs,{k:'toProduce',p,hex});
}
JOBS.landing=(s,j)=>{ const p=j.p, pl=s.planets[j.pid]; const hex=pl.hex; if(s.phase==='over') return;
  const defender=pl.owner; const defs=s.units.filter(u=>u.pl===pl.id&&u.o!==p&&isGround(s,u));
  const shielded=(s.units.some(u=>u.pl===pl.id&&u.t==='bulwark'&&u.o!==p) && !hasTech(s,p,'siege')) || (defender!==null&&defender>=0&&s.players[defender].faction==='brontar'&&s.units.some(u=>u.pl===pl.id&&u.t==='walker'));
  const rep={type:'invasion',p,pid:pl.id,bomb:null,cannon:null};
  // bombard
  if(defs.length && !shielded){ let hits=0; const rolls=[]; for(const u of shipsOf(s,p,hex)){ const st=stat(s,p,u.t); if(!st.bombard) continue; const need=st.bombard[0]-(hasTech(s,p,'siege')?1:0);
      for(let i=0;i<st.bombard[1]+(hasTech(s,p,'pyre')?1:0);i++){ const r=d10(s); rolls.push({t:u.t,r,need,hit:r>=need}); if(r>=need) hits++; } }
    if(rolls.length){ s.combat={hex,mode:'ground',a:p,d:defender,pl:pl.id,mods:{}}; const dead=assignHits(s,defender,hits,'ground'); s.combat=null; rep.bomb={rolls,hits,dead:dead.map(u=>u.t)}; log(s,`${pname(s,p)} bombards ${pl.name}: ${hits} hit(s).`,p);} }
  // land
  const landing=j.ids.map(id=>s.units.find(u=>u.id===id)).filter(u=>u&&u.hex===hex&&!u.pl);
  landing.forEach(u=>u.pl=pl.id);
  // space cannon defense
  const bw=s.units.filter(u=>u.pl===pl.id&&u.t==='bulwark'&&u.o!==p);
  if(bw.length && landing.length){ let hits=0; const rolls=[]; for(const b of bw){ const st=stat(s,b.o,'bulwark'); const r=d10(s); rolls.push({r,need:st.cannon[0],hit:r>=st.cannon[0]}); if(r>=st.cannon[0]) hits++; }
    s.combat={hex,mode:'ground',a:p,d:defender,pl:pl.id,mods:{}}; const dead=assignHits(s,p,hits,'ground'); s.combat=null; rep.cannon={rolls,hits,dead:dead.map(u=>u.t)}; }
  ev(s,rep);
  const att=s.units.filter(u=>u.pl===pl.id&&u.o===p&&isGround(s,u)); const def=s.units.filter(u=>u.pl===pl.id&&u.o!==p&&isGround(s,u));
  if(!att.length) { log(s,`${pname(s,p)}'s landing on ${pl.name} is repelled.`,p); return; }
  if(!def.length){ capturePlanet(s,p,pl.id); return; }
  const d=def[0].o;
  s.combat={hex,mode:'ground',a:p,d,pl:pl.id,round:0,mods:{},rep:{type:'battle',mode:'ground',hex,pl:pl.id,a:p,d,rounds:[],start:{a:combatSummary(s,p,hex,pl.id),d:combatSummary(s,d,hex,pl.id)}}};
  log(s,`⚔ Ground battle on ${pl.name}: ${pname(s,p)} vs ${pname(s,d)}.`,p);
  s.queue.unshift({k:'combatCards'},{k:'combatRound'});
};

function prodCapacity(s,p,hex){ const yards=s.units.filter(u=>u.o===p&&u.hex===hex&&u.t==='shipyard'); let c=0;
  for(const y of yards){ const pl=s.planets[y.pl]; if(!pl||pl.owner!==p) continue; c+=planetRes(s,pl.id)+2+(stat(s,p,'shipyard').prod||0)+(s.laws.includes('charter')?1:0)+(s.players[p].faction==='kethari'&&hex===s.players[p].home?2:0); }
  return c; }
function prodCost(s,p,items){ let c=0,n=0; for(const t in items){ const k=items[t]; if(!k) continue; const st=stat(s,p,t); c+=Math.ceil(k/(st.per||1))*st.cost; n+=k; } return {cost:c,count:n}; }
function validateProduce(s,p,hex,items){ const cap=prodCapacity(s,p,hex); const {cost,count}=prodCost(s,p,items);
  if(count>cap) return `Production limit is ${cap}`; if(cost>avail(s,p,'res')) return `Need ${cost} resources`;
  for(const t in items){ if(!items[t]) continue; if(!UNITS[t]||UNITS[t].cls==='struct') return 'Bad unit'; if(t==='bastion'&&!hasTech(s,p,'annihilator')) return 'Bastion requires Annihilator Arrays';
    const have=s.units.filter(u=>u.o===p&&u.t===t).length; if(have+items[t]>stat(s,p,t).limit) return `${UNITS[t].name} supply limit reached`; }
  const newShips=Object.entries(items).filter(([t,k])=>UNITS[t].cls==='ship'&&!UNITS[t].fighter).reduce((a,[t,k])=>a+k,0);
  if(newShips>0 && fleetCount(s,p,hex)+newShips>s.players[p].cmd.fleet) return `Exceeds fleet pool (${s.players[p].cmd.fleet})`;
  const capNew = Object.entries(items).reduce((a,[t,k])=>a+(stat(s,p,t).cap||0)*k,0);
  const fighters=(items.interceptor||0); const capTot=capacityIn(s,p,hex)+capNew+yardFighterBonus(s,p,hex);
  if(cargoIn(s,p,hex)+fighters>capTot) return 'Not enough capacity for Interceptors';
  return null; }
function doProduce(s,p,hex,items){ const {cost}=prodCost(s,p,items); pay(s,p,cost,'res');
  const yard=s.units.find(u=>u.o===p&&u.hex===hex&&u.t==='shipyard'); const parts=[];
  for(const t in items){ const k=items[t]; if(!k) continue; for(let i=0;i<k;i++) addUnit(s,p,t,hex,UNITS[t].cls==='ground'?yard.pl:null); parts.push(k+' '+UNITS[t].name); }
  if(parts.length){ log(s,`${pname(s,p)} produces ${parts.join(', ')} (${cost} res).`,p); ev(s,{type:'produce',p,hex,items}); } }

// ---------- COMPONENT ACTIONS ----------
function playActionCard(s,p,id){ const P=s.players[p]; const i=P.hand.indexOf(id); if(i<0) return 'No card'; if(ACT[id].when!=='action') return 'Not an action card';
  P.hand.splice(i,1); log(s,`${P.name} plays ${ACT[id].name}.`,p); ev(s,{type:'card',p,id});
  switch(id){
    case 'repairs': s.units.filter(u=>u.o===p).forEach(u=>u.d=0); break;
    case 'windfall': gainTG(s,p,2); break;
    case 'requisition': gainTokens(s,p,1); break;
    case 'deploy': { const y=s.units.find(u=>u.o===p&&u.t==='shipyard'&&s.planets[u.pl].owner===p); if(y){ addUnit(s,p,'troop',y.hex,y.pl); addUnit(s,p,'troop',y.hex,y.pl);} break; }
    case 'insider': drawAction(s,p,2); break;
    case 'theft': { const r=s.players.filter(o=>o.i!==p).sort((a,b)=>b.tg-a.tg)[0]; if(r){ const n=Math.min(2,r.tg); r.tg-=n; gainTG(s,p,n); log(s,`${P.name} steals ${n} TG from ${r.name}.`,p);} break; }
    case 'sabotage': { const hs=hexesWithShips(s,p); const t=s.units.find(u=>u.t==='bulwark'&&u.o!==p&&(hs.includes(u.hex)||hs.some(k=>neighbors(s,k).includes(u.hex)))); if(t){ removeUnit(s,t); log(s,`A ${pname(s,t.o)} Bulwark is sabotaged!`,p);} break; }
    case 'surge': P.surge=true; break;
    case 'scav': s.queue.unshift({k:'research',p,cost:3}); break;
    case 'beacon': addUnit(s,p,'cruiser',P.home,null); break;
  }
  return null; }


// ---------- LEGACY POWERS (once per game, unlocked at 3 VP) ----------
const LEGACY_VP=3;
function legacyReady(s,p){ const P=s.players[p]; return !P.legacyUsed && P.vp>=LEGACY_VP; }
const LEGACY={
  solari:(s,p)=>{ s.players.forEach(o=>{ if(o.i!==p&&o.tg>0){ o.tg--; gainTG(s,p,1);} }); gainTokens(s,p,1); },
  vrex:(s,p)=>{ const P=s.players[p]; for(let i=0;i<6;i++) addUnit(s,p,'interceptor',P.home,null); for(let i=0;i<4;i++) addUnit(s,p,'troop',P.home,P.homePlanet); },
  kethari:(s,p)=>{ const P=s.players[p]; addUnit(s,p,'dread',P.home,null); addUnit(s,p,'dread',P.home,null); },
  nythal:(s,p)=>{ s.players.forEach(o=>{ if(o.i!==p&&o.cmd.tactic>0) o.cmd.tactic--; }); gainTokens(s,p,2); },
  orrin:(s,p)=>{ const opts=Object.values(s.planets).filter(x=>x.owner!==null&&x.owner>=0&&x.owner!==p&&x.homeOf===undefined&&!s.units.some(u=>u.pl===x.id&&isGround(s,u))).map(x=>({label:x.name+' ('+pname(s,x.owner)+')',val:x.id,hex:x.hex}));
    if(opts.length) chooseThen(s,p,'takeover','Hostile Takeover: choose a planet to acquire',opts); else log(s,'No planet is vulnerable to a takeover.',p); },
  cinder:(s,p)=>{ const P=s.players[p]; P.boostRound=s.round; addUnit(s,p,'troop',P.home,P.homePlanet); addUnit(s,p,'troop',P.home,P.homePlanet); },
  aegis:(s,p)=>{ const hs=[...new Set(s.units.filter(u=>u.o===p&&u.t==='shipyard').map(u=>u.hex))]; hs.forEach(k=>{ addUnit(s,p,'dread',k,null); addUnit(s,p,'cruiser',k,null); }); },
  thaliss:(s,p)=>{ drawAction(s,p,3); },
  velkari:(s,p)=>{ const opts=ownedPlanets(s,p).map(x=>({label:x.name,val:x.id,hex:x.hex})); chooseThen(s,p,'skyfall','Skyfall: choose a planet to reinforce with 4 Troops',opts); },
  kaastor:(s,p)=>{ ownedPlanets(s,p).forEach(x=>addUnit(s,p,'troop',x.hex,x.id)); },
  iridane:(s,p)=>{ for(const x of ownedPlanets(s,p)){ if(s.units.filter(u=>u.o===p&&u.t==='bulwark').length>=UNITS.bulwark.limit) break; if(!s.units.some(u=>u.pl===x.id&&u.t==='bulwark')) addUnit(s,p,'bulwark',x.hex,x.id); } },
  grell:(s,p)=>{ const P=s.players[p]; for(let i=0;i<3;i++) addUnit(s,p,'escort',P.home,null); addUnit(s,p,'carrier',P.home,null); },
  tzarkhet:(s,p)=>{ const P=s.players[p]; s.units.filter(u=>u.o===p).forEach(u=>u.d=0); gainTokens(s,p,1); P.boostRound=s.round; },
  hesperine:(s,p)=>{ const P=s.players[p]; s.players.forEach(o=>{ if(o.i!==p&&o.hand.length){ const i=Math.floor(rnd(s)*o.hand.length); P.hand.push(o.hand.splice(i,1)[0]); } }); },
  brontar:(s,p)=>{ const P=s.players[p]; for(let i=0;i<3;i++) addUnit(s,p,'walker',P.home,P.homePlanet); },
  nhalvesh:(s,p)=>{ const opts=Object.values(s.hexes).filter(h=>(h.anomaly||neighbors(s,h.k).some(k=>s.hexes[k].anomaly)) && s.units.some(u=>u.hex===h.k&&!u.pl&&u.o!==p&&u.o>=0&&isShip(s,u)&&!isFighter(s,u))).map(h=>({label:hexLabel(s,h.k),val:h.k,hex:h.k}));
    if(opts.length) chooseThen(s,p,'devour','Devour: choose a system to strike',opts); else log(s,'The void finds nothing to devour.',p); },
};
CHOICE_HANDLERS.takeover=(s,p,pid)=>{ if(pid) capturePlanet(s,p,pid); };
CHOICE_HANDLERS.skyfall=(s,p,pid)=>{ const pl=s.planets[pid]; for(let i=0;i<4;i++) addUnit(s,p,'troop',pl.hex,pid); };
CHOICE_HANDLERS.devour=(s,p,k)=>{ const v=s.units.filter(u=>u.hex===k&&!u.pl&&u.o!==p&&u.o>=0&&isShip(s,u)&&!isFighter(s,u)&&u.t!=='flagship').sort((a,b)=>(stat(s,b.o,b.t).cost||0)-(stat(s,a.o,a.t).cost||0)).slice(0,2);
  v.forEach(u=>removeUnit(s,u)); log(s,`The void devours ${v.length} ship(s) at ${hexLabel(s,k)}.`,p); };
function useLegacy(s,p){ if(!legacyReady(s,p)) return 'Legacy not available'; const P=s.players[p]; const f=FAC[P.faction]; P.legacyUsed=true;
  log(s,`★ ${P.name} unleashes their Legacy: ${f.legacy}!`,p); ev(s,{type:'legacy',p}); LEGACY[f.id](s,p); return null; }

// ---------- PUBLIC API: act ----------
function act(s,p,a){
  if(s.phase==='over') return 'Game over';
  if(a.type==='choose'){ const pd=s.pending[0]; if(!pd||pd.p!==p) return 'Not your decision'; if(a.i<0||a.i>=pd.opts.length) return 'Bad option'; resolvePending(s,a.i); advance(s); return null; }
  if(a.type==='trade'){ return doTrade(s,p,a); }
  if(s.pending.length) return 'Waiting for a decision';
  const w=s.await; if(!w||w.p!==p) return 'Not your turn';
  let err=null;
  if(w.kind==='action'){
    const P=s.players[p];
    if(a.type==='tactical'){ const h=s.hexes[a.hex]; if(!h) return 'Bad system'; if(h.tokens.includes(p)) return 'Already activated'; if(P.cmd.tactic<1) return 'No tactic tokens';
      P.cmd.tactic--; h.tokens.push(p); s.tac={p,hex:a.hex}; s.await={p,kind:'move',hex:a.hex}; log(s,`${P.name} activates ${hexLabel(s,a.hex)}.`,p); ev(s,{type:'activate',p,hex:a.hex}); }
    else if(a.type==='strategic'){ if(!P.mand.includes(a.m)||P.usedMand.includes(a.m)) return 'Mandate unavailable'; P.usedMand.push(a.m); s.mandates[a.m].used=true;
      log(s,`${P.name} plays the ${MAN[a.m].name} mandate.`,p); ev(s,{type:'mandate',p,m:a.m}); s.await={p,kind:'busy'};
      s.queue.unshift({k:'secondaries',p,m:a.m}); PRIMARY[a.m](s,p); }
    else if(a.type==='legacy'){ err=useLegacy(s,p); if(!err){ s.await={p,kind:'busy'}; s.queue.unshift({k:'nextTurn'}); } }
    else if(a.type==='card'){ err=playActionCard(s,p,a.id); if(!err){ s.await={p,kind:'busy'}; s.queue.unshift({k:'nextTurn'}); } }
    else if(a.type==='pass'){ if(P.mand.some(m=>!P.usedMand.includes(m))) return 'Use your mandate(s) before passing'; P.passed=true; log(s,`${P.name} passes.`,p); s.await={p,kind:'busy'}; s.queue.unshift({k:'nextTurn'}); }
    else return 'Unknown action';
  } else if(w.kind==='move'){
    if(a.type!=='move') return 'Expected move'; const ids=a.ids||[];
    err=validateMove(s,p,w.hex,ids); if(err) return err;
    doMove(s,p,w.hex,ids); s.await={p,kind:'busy'};
    s.queue.unshift({k:'cannonOffense',p,hex:w.hex},{k:'spaceCombat',p,hex:w.hex},{k:'afterCombat',p,hex:w.hex});
  } else if(w.kind==='invade'){
    if(a.type==='skip'){ s.await={p,kind:'busy'}; s.queue.unshift({k:'toProduce',p,hex:w.hex}); }
    else if(a.type==='invade'){ s.await={p,kind:'busy'}; doInvade(s,p,w.hex,a.alloc||{}); }
    else return 'Expected invasion';
  } else if(w.kind==='produce'){
    if(a.type==='produce'){ err=validateProduce(s,p,w.hex,a.items||{}); if(err) return err; doProduce(s,p,w.hex,a.items); }
    else if(a.type!=='skip') return 'Expected production';
    s.await={p,kind:'busy'}; s.queue.unshift({k:'endTactical',p});
  } else return 'Busy';
  advance(s); return err;
}
function doTrade(s,p,a){ if(s.laws.includes('embargo')) return 'Trade Embargo is in force';
  const P=s.players[p], Q=s.players[a.to]; if(!Q||a.to===p) return 'Bad partner';
  if(a.pact){ // commodity swap
    if(P.faction==='nhalvesh'||Q.faction==='nhalvesh') return 'The Nhal\'Vesh cannot form Trade Pacts.';
    if(Q.ai){ if(Q.vp>P.vp+2 || rnd(s)<0.15) return Q.name+' declines the pact.'; }
    const x=P.comm, y=Q.comm; P.comm=0; Q.comm=0; gainTG(s,a.to,x); gainTG(s,p,y);
    log(s,`${P.name} and ${Q.name} sign a trade pact (${x} ↔ ${y} commodities become trade goods).`,p); ev(s,{type:'trade',p,to:a.to}); return null; }
  const tg=Math.max(0,Math.min(a.tg||0,P.tg)), cm=Math.max(0,Math.min(a.comm||0,P.comm));
  P.tg-=tg; P.comm-=cm; gainTG(s,a.to,tg+cm); log(s,`${P.name} sends ${tg+cm} trade goods to ${Q.name}.`,p); return null; }

// ---------- ADVANCE LOOP ----------
let AI=null; function setAI(x){ AI=x; }
let TRACE=null; function setTrace(f){ TRACE=f; }
function advance(s){
  let guard=0;
  while(guard++<5000){
    if(TRACE) TRACE(s);
    if(s.phase==='over') return;
    if(s.pending.length){ const pd=s.pending[0]; if(isAI(s,pd.p)){ const i=AI.choose(s,pd); resolvePending(s,Math.max(0,Math.min(pd.opts.length-1,i))); continue; } return; }
    if(s.queue.length){ const j=s.queue.shift(); JOBS[j.k](s,j); continue; }
    if(s.await){ if(s.await.kind==='busy'||s.await.kind==='done'){ s.queue.unshift({k:'nextTurn'}); continue; }
      if(isAI(s,s.await.p)){ AI.turn(s); continue; } return; }
    return;
  }
  log(s,'(engine guard tripped)');
}
function start(s){ advance(s); return s; }

return {D, TECH, FAC, MAN, OBJ, SEC, ACT, EDI, DISC, NEUTRAL, key, neighbors, hexDist, newGame, start, act, advance, setAI,
  stat, isShip, isFighter, isGround, isStruct, reach, movableShips, validateMove, capacityIn, cargoIn, fleetCount, yardFighterBonus,
  prodCapacity, prodCost, validateProduce, avail, readyPlanets, ownedPlanets, nonHomePlanets, shipsOf, hexesWithShips, enemyShipOwners,
  researchable, techCost, objMet, secretMet, hexLabel, strengthOf, planetRes, invadablePlanets, groundInSpace, commValue, voteCount,
  hasTech, rnd, d10, pname, unitsAt, isAI, setTrace, legacyReady, LEGACY_VP, planetInf, voteBonus };
})();
if (typeof module!=='undefined') module.exports = NT;
