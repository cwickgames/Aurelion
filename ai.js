// ================= AURELION — AI =================
const NT_AI = (function(){
const E = (typeof NT!=='undefined') ? NT : require('./engine.js');
const U = E.D.UNITS;

function choose(s,pd){
  const p=pd.p; const P=p>=0?s.players[p]:null; const o=pd.opts;
  const idxOf=f=>{ const i=o.findIndex(f); return i<0?0:i; };
  switch(pd.kind){
    case 'pick': {
      const w={herald:2,envoy:1.5,cartel:2.5,foundry:2,muster:2,archive:3.2,insight:1.8,dominion:2.6};
      if(P.cmd.tactic<2) w.herald+=2; if(E.avail(s,p,'res')>=6) w.archive+=1; if(s.objectives.some(x=>!x.by.includes(p)&&E.objMet(s,p,x.id))) w.dominion+=2.5;
      if(s.planets[s.thronePlanet].owner===p) w.dominion+=2; if(P.tg<2) w.cartel+=1; if(s.round===1) w.foundry+=1;
      let best=0,bv=-1; o.forEach((op,i)=>{ const v=(w[op.val]||1)+(s.mandates[op.val].bonus||0)*0.8+E.rnd(s)*1.2; if(v>bv){bv=v;best=i;} }); return best; }
    case 'scorePublic': case 'scoreSecret': return 0;
    case 'tokens': { let best=0,bv=-1e9; o.forEach((op,i)=>{ const [t,f,st]=op.val; const fl=P.cmd.fleet+f, ta=P.cmd.tactic+t, sa=P.cmd.strat+st;
        const v=Math.min(ta,6)*1.2+Math.min(fl,6)*1.0+Math.min(sa,3)*0.7 - (fl>7?2:0); if(v>bv){bv=v;best=i;} }); return best; }
    case 'research': { const pref=['annihilator','gaia','fold','dread2','carrier2','matrix','siege','escort2','troop2','plating','logistic','crops','sails','ledger','scanners','cruiser2','interceptor2','phase','uplift','rebirth','overmind','shipyard2','bulwark2','weave'];
      let best=o.length-1,bv=1e9; o.forEach((op,i)=>{ if(!op.val) return; const r=pref.indexOf(op.val); const v=(r<0?50:r)+E.rnd(s)*4; if(v<bv){bv=v;best=i;} }); return best; }
    case 'vote': { const e=E.EDI[pd.ctx.edict];
      if(e.type==='elect') return idxOf(x=>x.val&&x.val.o==='p'+p&&x.val.bribe) >=0 && o.some(x=>x.val&&x.val.o==='p'+p&&x.val.bribe) && e.id==='monument' ? o.findIndex(x=>x.val&&x.val.o==='p'+p&&x.val.bribe) : idxOf(x=>x.val&&x.val.o==='p'+p&&x.val.full);
      const mn=Math.min(...s.players.map(x=>x.vp));
      const likeFor={census:true,charter:true,markets:true,unity:P.vp===mn,conscript:true,martial:E.ownedPlanets(s,p).length>6,embargo:false,disarm:false,demil:s.planets[s.thronePlanet].owner===p,sanction:false};
      const side=(likeFor[e.id]??(E.rnd(s)<0.5))?'for':'against';
      return idxOf(x=>x.val&&x.val.o===side&&!x.val.full) >=0 && o.some(x=>x.val&&x.val.o===side&&!x.val.full) ? o.findIndex(x=>x.val&&x.val.o===side&&!x.val.full) : idxOf(x=>x.val&&x.val.o===side); }
    case 'secondary': { const m=pd.ctx.m; const want={herald:P.cmd.tactic<3,envoy:false,cartel:true,foundry:E.rnd(s)<0.5,muster:E.rnd(s)<0.4,archive:true,insight:E.rnd(s)<0.5,dominion:P.secrets.length<2&&E.rnd(s)<0.5};
      if(m!=='herald' && m!=='cartel' && P.cmd.strat<2 && m!=='archive') return 1;
      return want[m]?0:1; }
    case 'combatCard': return 0;
    case 'retreat': return 0;
    case 'choiceThen': {
      const h=pd.ctx.h;
      if(h==='takeover'||h==='skyfall'||h==='devour') return 0;
      if(h==='envoy'){ // lock a system next to our home with enemies, else the leader's home
        const lead=s.players.filter(x=>x.i!==p).sort((a,b)=>b.vp-a.vp)[0];
        const i=o.findIndex(x=>x.val===lead.home); return i<0?0:i; }
      if(h==='foundry1'){ const hasOutYard=s.units.some(u=>u.o===p&&u.t==='shipyard'&&u.hex!==P.home);
        if(!hasOutYard){ let best=-1,bv=-1; o.forEach((op,i)=>{ if(op.val.t!=='shipyard') return; const pl=s.planets[op.val.pid]; if(pl.hex===P.home) return; const v=pl.res; if(v>bv){bv=v;best=i;} }); if(best>=0) return best; }
        const i=o.findIndex(x=>x.val.t==='bulwark'&&s.planets[x.val.pid].hex!==P.home); return i<0?0:i; }
      if(h==='foundry2'){ const i=o.findIndex(x=>s.planets[x.val.pid].hex!==P.home); return i<0?0:i; }
      if(h==='muster'){ let best=o.length-1,bv=0; o.forEach((op,i)=>{ if(!op.val) return; const v=E.shipsOf(s,p,op.val).length; if(v>bv){bv=v;best=i;} }); return best; }
      if(h==='dominion') return 0;
      return 0; }
  }
  return 0;
}

// ---- planning ----
function enemyStrengthAt(s,p,k){ const sh=s.units.filter(u=>u.hex===k&&!u.pl&&u.o!==p&&E.isShip(s,u)); let x=E.strengthOf(s,sh);
  const bw=s.units.filter(u=>u.t==='bulwark'&&u.o!==p&&u.o>=0&&(u.hex===k)); x+=bw.length*0.5; return x; }
function groundDefAt(s,p,pid){ return s.units.filter(u=>u.pl===pid&&u.o!==p&&E.isGround(s,u)).length; }
function planetValue(s,p,pid){ const pl=s.planets[pid]; let v=pl.res+pl.inf+(pl.spec?1:0)+(pl.trait?0.5:0); if(pl.throne) v+=7; if(pl.homeOf!==undefined) v+=5; return v; }

function evalTarget(s,p,k){
  const P=s.players[p]; const h=s.hexes[k]; if(h.tokens.includes(p)) return null;
  const movers=E.movableShips(s,p,k);
  let prod = 0; const cap=E.prodCapacity(s,p,k); const res=E.avail(s,p,'res');
  if(cap>0 && res>=2) prod = 1.5 + Math.min(res,cap)*0.6;
  if(!movers.length && !prod) return null;
  const my=E.strengthOf(s,movers)+E.strengthOf(s,E.shipsOf(s,p,k));
  const foe=enemyStrengthAt(s,p,k);
  if(foe>0 && my<foe*1.35) return null;
  // ground capacity available among movers' origins
  let ground=0; const byO={}; for(const u of movers){ byO[u.hex]=(byO[u.hex]||0)+(E.stat(s,p,u.t).cap||0); }
  for(const o in byO){ const g=s.units.filter(u=>u.o===p&&u.hex===o&&E.isGround(s,u)&&(!u.pl||s.planets[u.pl].owner===p)).length; ground+=Math.min(byO[o], Math.max(0,g-(o===P.home?1:0))); }
  ground += E.groundInSpace(s,p,k).length;
  let pv=0; let need=0;
  if(h.charted){ for(const pid of h.planets){ const pl=s.planets[pid]; if(pl.owner===p) continue; const d=groundDefAt(s,p,pid); need+=d?Math.ceil(d*1.6)+1:1; pv+=planetValue(s,p,pid)*(d?0.8:1); } }
  else pv = 3.5;
  if(!h.disc && h.kind==='sys') pv+=1.5;
  let canTake = ground>=need;
  if(h.kind==='throne'){ if(ground<5) canTake=false; }
  let score = (canTake? pv : pv*0.15) + prod;
  if(foe>0) score += foe*1.2; // destroying enemies is good
  if(h.kind==='home' && h.home!==p) score += canTake?4:0;
  // distance penalty: prefer near home
  score -= E.hexDist(h,s.hexes[P.home])*0.15;
  if(!movers.length) score = prod;
  return {k,score,movers,prod};
}

function bestTarget(s,p){ let best=null; for(const k in s.hexes){ const e=evalTarget(s,p,k); if(e&&(!best||e.score>best.score)) best=e; } return best; }

function planMove(s,p,k){
  const P=s.players[p]; const h=s.hexes[k];
  const movers=E.movableShips(s,p,k);
  const foe=enemyStrengthAt(s,p,k);
  const contested = foe>0 || h.kind==='throne' || (h.kind==='home'&&h.home!==p);
  let fleetLeft=P.cmd.fleet-E.fleetCount(s,p,k);
  // choose ships
  movers.sort((a,b)=>(E.stat(s,p,b.t).cap||0)-(E.stat(s,p,a.t).cap||0) || (E.stat(s,p,b.t).cost||0)-(E.stat(s,p,a.t).cost||0));
  let chosen=[];
  if(contested){ chosen=movers.slice(0,Math.max(0,fleetLeft)); }
  else { // minimal: carriers + one escort/cruiser
    let need=0; if(h.charted) for(const pid of h.planets){ if(s.planets[pid].owner!==p) need+= groundDefAt(s,p,pid)?3:1; } else need=2;
    let cap=0; for(const u of movers){ if(chosen.length>=fleetLeft) break; const c=E.stat(s,p,u.t).cap||0; if(c>0&&cap<need+1){ chosen.push(u); cap+=c; } }
    const war=movers.find(u=>!chosen.includes(u)&&(u.t==='cruiser'||u.t==='escort'||u.t==='dread'));
    if(war && chosen.length<fleetLeft) chosen.push(war);
    if(!chosen.length && movers.length && fleetLeft>0) chosen.push(movers[0]);
  }
  // keep one non-fighter ship at home if threatened
  const homeThreat = E.neighbors(s,P.home).some(n=>E.enemyShipOwners(s,n,p).some(o=>o>=0));
  if(homeThreat){ const fromHome=chosen.filter(u=>u.hex===P.home); const stay=E.shipsOf(s,p,P.home).filter(u=>!E.isFighter(s,u)).length-fromHome.length;
    if(stay<1 && fromHome.length) chosen=chosen.filter(u=>u!==fromHome[fromHome.length-1]); }
  const ids=chosen.map(u=>u.id); const set=new Set(ids);
  // cargo per origin
  const origins=[...new Set(chosen.map(u=>u.hex))];
  for(const o of origins){ let cap=chosen.filter(u=>u.hex===o).reduce((a,u)=>a+(E.stat(s,p,u.t).cap||0),0);
    const grounds=s.units.filter(u=>u.o===p&&u.hex===o&&E.isGround(s,u)&&(!u.pl||s.planets[u.pl].owner===p));
    // keep 1 troop on each owned planet in origin (and 2 at home)
    const keep={}; const take=[];
    for(const g of grounds){ if(g.pl){ const lim=(g.hex===P.home?2:1); keep[g.pl]=(keep[g.pl]||0)+1; if(keep[g.pl]<=lim) continue; } take.push(g); }
    take.sort((a,b)=>(a.pl?1:0)-(b.pl?1:0));
    for(const g of take){ if(cap<=0) break; ids.push(g.id); set.add(g.id); cap--; }
    const fighters=s.units.filter(u=>u.o===p&&u.hex===o&&!u.pl&&E.isFighter(s,u));
    // must take fighters that would be stranded
    const remainCap=E.capacityIn(s,p,o,set)+E.yardFighterBonus(s,p,o);
    const leftG=s.units.filter(u=>u.o===p&&u.hex===o&&!u.pl&&E.isGround(s,u)&&!set.has(u.id)).length;
    let mustTake=Math.max(0, fighters.length+leftG-remainCap);
    for(const f of fighters){ if(cap<=0) break; if(mustTake>0||contested){ ids.push(f.id); set.add(f.id); cap--; mustTake--; } }
  }
  let err=E.validateMove(s,p,k,ids);
  if(!err) return ids;
  // fallback: ships only
  const shipsOnly=chosen.map(u=>u.id); if(!E.validateMove(s,p,k,shipsOnly)) return shipsOnly;
  return [];
}

function planInvade(s,p,k){ const g=E.groundInSpace(s,p,k).sort((a,b)=>(a.t==='walker'?-1:1)); const targets=E.invadablePlanets(s,p,k).map(pid=>({pid,d:groundDefAt(s,p,pid),v:planetValue(s,p,pid)})).sort((a,b)=>b.v-a.v);
  const alloc={}; let i=0;
  for(const t of targets){ const need=t.d?Math.ceil(t.d*1.6)+1:1; alloc[t.pid]=[]; for(let n=0;n<need&&i<g.length;n++) alloc[t.pid].push(g[i++].id); }
  while(i<g.length && targets.length){ const t=targets.find(t=>t.d)||targets[0]; alloc[t.pid].push(g[i++].id); }
  for(const t of targets){ if(alloc[t.pid].length && t.d && alloc[t.pid].length<t.d+1){ /* too weak: skip */ alloc[t.pid]=[]; } }
  return alloc; }

function planProduce(s,p,k){ const P=s.players[p]; const items={}; let guard=0;
  const cnt=t=>s.units.filter(u=>u.o===p&&u.t===t).length;
  const budget=Math.max(0,E.avail(s,p,'res') - (P.mand.includes('archive')&&!P.usedMand.includes('archive')?6:0));
  const tryAdd=(t,n)=>{ items[t]=(items[t]||0)+n; const err=E.validateProduce(s,p,k,items); const c=E.prodCost(s,p,items).cost; if(err||c>budget){ items[t]-=n; if(!items[t]) delete items[t]; return false;} return true; };
  const troopsHome=s.units.filter(u=>u.o===p&&u.hex===k&&E.isGround(s,u)).length;
  if(troopsHome<4) tryAdd('troop',2);
  if(cnt('flagship')===0 && s.round>=3) tryAdd('flagship',1);
  if(E.hasTech(s,p,'annihilator') && cnt('bastion')<1) tryAdd('bastion',1);
  if(cnt('carrier')<3) tryAdd('carrier',1);
  while(guard++<20){ const r=E.rnd(s); let ok=false;
    if(r<0.35) ok=tryAdd('dread',1); else if(r<0.55) ok=tryAdd('cruiser',1); else if(r<0.7) ok=tryAdd('troop',2); else if(r<0.85) ok=tryAdd('interceptor',2); else ok=tryAdd('escort',1);
    if(!ok){ if(!tryAdd('troop',2) && !tryAdd('interceptor',2) && !tryAdd('escort',1)) break; } }
  return items; }

function turn(s){
  const w=s.await; const p=w.p; const P=s.players[p];
  if(w.kind==='move'){ const ids=planMove(s,p,w.hex); let err=E.act(s,p,{type:'move',ids}); if(err) err=E.act(s,p,{type:'move',ids:[]}); if(err){ s.await={p,kind:'busy'}; s.queue.unshift({k:'afterCombat',p,hex:w.hex}); } return; }
  if(w.kind==='invade'){ const alloc=planInvade(s,p,w.hex); const any=Object.values(alloc).some(a=>a.length); E.act(s,p,any?{type:'invade',alloc}:{type:'skip'}); return; }
  if(w.kind==='produce'){ const items=planProduce(s,p,w.hex); const err=Object.keys(items).length? E.act(s,p,{type:'produce',items}) : 'none'; if(err){ if(E.act(s,p,{type:'skip'})){ s.await={p,kind:'busy'}; s.queue.unshift({k:'endTactical',p}); } } return; }
  if(w.kind==='action'){
    // free trade pact between AIs
    if(P.comm>0 && !s.laws.includes('embargo')){ const q=s.players.find(o=>o.i!==p&&o.ai&&o.comm>0) || s.players.find(o=>o.i!==p&&o.ai); if(q) E.act(s,p,{type:'trade',to:q.i,pact:true}); }
    const unused=P.mand.filter(m=>!P.usedMand.includes(m));
    if(E.legacyReady(s,p) && (E.rnd(s)<0.45 || unused.length===0)){ if(!E.act(s,p,{type:'legacy'})) return; }
    if(unused.includes('dominion') && s.objectives.some(x=>!x.by.includes(p)&&E.objMet(s,p,x.id))){ E.act(s,p,{type:'strategic',m:'dominion'}); return; }
    const early=unused.find(m=>['cartel','archive','herald','insight'].includes(m));
    if(early && (P.cmd.tactic<1 || E.rnd(s)<0.35)){ E.act(s,p,{type:'strategic',m:early}); return; }
    if(P.cmd.tactic>0){ const t=bestTarget(s,p); if(t && t.score>=2.5){ const err=E.act(s,p,{type:'tactical',hex:t.k}); if(!err) return; } }
    if(unused.length){ E.act(s,p,{type:'strategic',m:unused[0]}); return; }
    const card=P.hand.find(id=>['windfall','requisition','insider','beacon','deploy','theft'].includes(id) || (id==='scav'&&E.avail(s,p,'res')>=3) || (id==='repairs'&&s.units.some(u=>u.o===p&&u.d)) || (id==='sabotage'));
    if(card){ const err=E.act(s,p,{type:'card',id:card}); if(!err) return; }
    if(E.act(s,p,{type:'pass'})){ P.passed=true; s.await={p,kind:'busy'}; s.queue.unshift({k:'nextTurn'}); } return;
  }
  // unknown — avoid infinite loop
  s.await={p,kind:'done'};
}
const api={choose,turn,bestTarget,planMove,planInvade,planProduce};
E.setAI(api);
return api;
})();
if (typeof module!=='undefined') module.exports = NT_AI;
