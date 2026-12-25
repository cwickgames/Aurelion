// ================= AURELION — mobile UI =================
(function(){
const D=NT_DATA, U=D.UNITS;
const $=s=>document.querySelector(s);
const esc=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const G={ s:null, mode:'local', seat:null, viewer:null, seenSeq:0, view:{x:0,y:0,z:1}, mapMode:null, sel:null, tab:'map', mv:{}, inv:{}, prod:{}, evq:[], playing:false, settings:{aiBattles:true}, lastErr:'' };
window.G=G;
try{ const st=JSON.parse(localStorage.getItem('nt_settings')||'{}'); Object.assign(G.settings,st);}catch(e){}

// ---------- screens ----------
function show(id){ document.querySelectorAll('.scr').forEach(x=>x.classList.toggle('on',x.id===id)); G.screen=id; if(id==='title') titleAnim(); }
function toast(t,big){ const w=$('#toasts'); const d=document.createElement('div'); d.className='toast'+(big?' big':''); d.innerHTML=t; w.appendChild(d); setTimeout(()=>d.remove(), big?3200:2200); while(w.children.length>3) w.firstChild.remove(); }
function banner(t){ const b=document.createElement('div'); b.className='banner'; b.innerHTML=`<div>${t}</div>`; document.body.appendChild(b); setTimeout(()=>b.remove(),1700); }
function modal(html, onClose){ const m=document.createElement('div'); m.className='modal'; m.innerHTML=`<div class="box">${html}</div>`; document.body.appendChild(m);
  m.addEventListener('click',e=>{ const a=e.target.closest('[data-close]'); if(a||e.target===m){ m.remove(); onClose&&onClose(); } }); return m; }

// ---------- TITLE ----------
let titleRAF=null;
function titleAnim(){ const c=$('#titleCanvas'); const g=c.getContext('2d'); const dpr=Math.min(2,devicePixelRatio||1);
  const W=c.clientWidth*dpr, H=c.clientHeight*dpr; c.width=W; c.height=H; const sf=ART.starfield(W,H,7);
  const pl={id:'title',seed:99,throne:true}; const spr=ART.planetSprite(pl,Math.min(W,H)*0.22); ART.preload(['bg_title']);
  const ships=Array.from({length:7},(_,i)=>({a:Math.random()*7,r:0.3+Math.random()*0.25,sp:0.08+Math.random()*0.15,t:['escort','cruiser','carrier','dread','interceptor','flagship','cruiser'][i],c:D.FACTIONS[i].color}));
  cancelAnimationFrame(titleRAF); const t0=performance.now();
  const loop=(now)=>{ if(G.screen!=='title') return; const t=(now-t0)/1000; const bgi=ART.img('bg_title');
    if(bgi){
      if(H>W){ // portrait: blurred full-screen backdrop + the whole painting as a centered band
        if(!G.titleBlur||G.titleBlur.width!==W){ const b=document.createElement('canvas'); b.width=W; b.height=H; const bg=b.getContext('2d'); const r=Math.max(W/bgi.width,H/bgi.height);
          try{ bg.filter='blur('+Math.round(W*0.03)+'px) brightness(0.55)'; }catch(e){} bg.drawImage(bgi,(W-bgi.width*r)/2,(H-bgi.height*r)/2,bgi.width*r,bgi.height*r); G.titleBlur=b; }
        g.drawImage(G.titleBlur,0,0);
        const z=1.32+0.05*Math.sin(t*0.08); const w=W*z, h=w*bgi.height/bgi.width; const x=(W-w)/2+Math.sin(t*0.06)*W*0.06, y=H*0.47-h/2;
        g.drawImage(bgi,x,y,w,h);
        const ft=g.createLinearGradient(0,y,0,y+h*0.22); ft.addColorStop(0,'rgba(4,5,13,0.95)'); ft.addColorStop(1,'rgba(4,5,13,0)'); g.fillStyle=ft; g.fillRect(0,y-1,W,h*0.22+1);
        const fb=g.createLinearGradient(0,y+h*0.78,0,y+h); fb.addColorStop(0,'rgba(4,5,13,0)'); fb.addColorStop(1,'rgba(4,5,13,0.95)'); g.fillStyle=fb; g.fillRect(0,y+h*0.78,W,h*0.22+1);
      } else { const z=1.08+0.05*Math.sin(t*0.05); const r=Math.max(W/bgi.width,H/bgi.height)*z; const w=bgi.width*r,h=bgi.height*r; g.drawImage(bgi,(W-w)/2+Math.sin(t*0.07)*W*0.02,(H-h)/2,w,h); }
      titleRAF=requestAnimationFrame(loop); return; }
    g.drawImage(sf,0,0);
    const cx=W/2, cy=H*0.42; g.drawImage(spr,cx-spr.width/2,cy-spr.height/2);
    for(const s of ships){ const a=s.a+t*s.sp; const x=cx+Math.cos(a)*W*s.r*1.2, y=cy+Math.sin(a)*H*s.r*0.35; ART.drawShip(g,s.t,x,y,W*0.018,s.c,a+Math.PI/2); }
    titleRAF=requestAnimationFrame(loop); };
  titleRAF=requestAnimationFrame(loop);
  $('#btnContinue').style.display = localStorage.getItem('nt_save')?'':'none';
}

// ---------- SETUP ----------
const setup={n:4, vp:10, seats:[]};
function initSeats(){ const facs=D.FACTIONS.map(f=>f.id); const sh=[...facs].sort(()=>Math.random()-0.5);
  setup.seats=Array.from({length:6},(_,i)=>({type:i===0?'human':'ai', faction:sh[i], name:''})); }
function renderSetup(){ const b=$('#setupBody');
  b.innerHTML=`<div class="card col"><div class="disp small gold">PLAYERS</div><div class="chips">${[2,3,4,5,6].map(n=>`<button class="chip ${setup.n===n?'on':''}" data-n="${n}">${n}</button>`).join('')}</div>
   <div class="disp small gold" style="margin-top:6px">GAME LENGTH</div><div class="chips">${[[8,'Skirmish'],[10,'Standard'],[12,'Grand'],[14,'Epic']].map(([n,l])=>`<button class="chip ${setup.vp===n?'on':''}" data-vp="${n}">${l} · ${n} VP</button>`).join('')}</div>
   <div class="tiny dim">${{8:'About 45–60 min with 4 players.',10:'About 75–100 min with 4 players.',12:'About 1.5–2 hr with 4 players.',14:'About 2–3 hr with 4 players.'}[setup.vp]} Same depth at every length. Only the point goal changes.</div></div>
   ${setup.seats.slice(0,setup.n).map((st,i)=>{ const f=NT.FAC[st.faction]; return `<div class="card seat"><div data-fac="${i}" style="cursor:pointer">${ART.portrait(f,52)}</div><div class="col" style="gap:6px">
     <div class="row"><select data-fs="${i}">${D.FACTIONS.map(x=>`<option value="${x.id}" ${x.id===st.faction?'selected':''}>${x.name}</option>`).join('')}</select><button class="btn sm" data-browse="${i}">Cards</button></div>
     <div class="row"><input data-nm="${i}" placeholder="${f.short}" value="${esc(st.name)}" maxlength="14"><select data-ty="${i}" style="max-width:120px"><option value="human" ${st.type==='human'?'selected':''}>Human</option><option value="ai" ${st.type==='ai'?'selected':''}>AI</option><option value="lan" ${st.type==='lan'?'selected':''}>LAN player</option></select></div>
     <div class="tiny dim"><b style="color:${f.color}">${f.role}</b> · ${stars(f.difficulty)} · <i>${esc(f.tagline)}</i></div></div></div>`; }).join('')}
   <div class="tiny dim">Tap a portrait or <b>Cards</b> to flip through the species cards and pick one. Each card links to its full dossier. Seats set to <b>LAN player</b> join from other devices on your Wi-Fi.</div>`;
  const lan=setup.seats.slice(0,setup.n).some(x=>x.type==='lan'); $('#btnStart').textContent= lan?'Host LAN lobby':'Begin conquest';
}
document.addEventListener('click',e=>{
  if(G.screen!=='setup') return;
  const t=e.target.closest('[data-n],[data-vp],[data-fac],[data-browse]'); if(!t) return;
  if(t.dataset.browse||t.dataset.fac){ const i=+(t.dataset.browse||t.dataset.fac); speciesBrowser(f=>{ const other=setup.seats.findIndex((x,j)=>j!==i&&j<setup.n&&x.faction===f.id); if(other>=0) setup.seats[other].faction=setup.seats[i].faction; setup.seats[i].faction=f.id; renderSetup(); }, setup.seats.slice(0,setup.n).map((x,j)=>j===i?null:x.faction), setup.seats[i].faction, 'CHOOSE A SPECIES · SEAT '+(i+1)); return; }
  if(t.dataset.n){ setup.n=+t.dataset.n; renderSetup(); }
  if(t.dataset.vp){ setup.vp=+t.dataset.vp; renderSetup(); }
  if(t.dataset.fac){ const f=NT.FAC[setup.seats[+t.dataset.fac].faction]; dossier(f); }
});
document.addEventListener('change',e=>{ if(G.screen!=='setup') return; const t=e.target;
  if(t.dataset.fs!==undefined){ const i=+t.dataset.fs; const other=setup.seats.findIndex((x,j)=>j!==i&&j<setup.n&&x.faction===t.value); if(other>=0) setup.seats[other].faction=setup.seats[i].faction; setup.seats[i].faction=t.value; renderSetup(); }
  if(t.dataset.ty!==undefined){ setup.seats[+t.dataset.ty].type=t.value; renderSetup(); }
});
document.addEventListener('input',e=>{ const t=e.target; if(t.dataset.nm!==undefined) setup.seats[+t.dataset.nm].name=t.value; });
const md=t=>esc(t).replace(/\*(.+?)\*/g,'<i>$1</i>');
const stars=n=>'<span class="gold">'+'★'.repeat(n)+'</span><span class="dim">'+'★'.repeat(3-n)+'</span>';
function ftechOf(f){ return D.TECHS.find(t=>t.id===f.ftech); }
function dossier(f, onPick, pickLabel){
  const ft=ftechOf(f); const st=Object.entries(f.start).map(([t,n])=>`<span class="row" style="gap:2px"><img src="${iconURL(t,f.color)}" style="width:26px;height:26px"><b class="small">${n}</b></span>`).join('');
  const tabs={
   overview:`<div class="small" style="font-style:italic;color:${f.color};margin-bottom:8px">“${esc(f.tagline)}”</div>
     <div class="row wrap"><span class="pill">${f.role}</span><span class="pill">Complexity ${stars(f.difficulty)}</span><span class="pill">Commodities ${f.comm}</span></div>
     <p class="small" style="line-height:1.5">${md(f.unique)}</p>
     <div class="grid2"><div class="card"><div class="tiny gold disp">STRENGTHS</div><div class="small">${esc(f.strengths)}</div></div><div class="card"><div class="tiny disp" style="color:#ff8a80">WEAKNESSES</div><div class="small">${esc(f.weaknesses)}</div></div></div>
     <div class="disp tiny gold" style="margin-top:10px">HOW TO PLAY</div><ul class="small" style="padding-left:18px;line-height:1.5;margin:4px 0">${f.howto.map(h=>`<li>${esc(h)}</li>`).join('')}</ul>
     <div class="tiny dim">Rivals: ${esc(f.rivals)}</div>`,
   history:`${f.history.map(p=>`<p style="line-height:1.6;margin:0 0 10px">${md(p)}</p>`).join('')}
     <div class="card" style="margin-bottom:8px"><div class="tiny gold disp">HOMEWORLD</div><div class="small">${md(f.homeworld)}</div></div>
     <div class="card"><div class="tiny gold disp">SOCIETY</div><div class="small">${md(f.society)}</div></div>`,
   fleet:`<div style="background:radial-gradient(circle at 50% 45%,${f.color}33,#05060f 70%);border-radius:14px;padding:10px;text-align:center">${ART.asset('flag_'+f.id)?`<img src="${ART.asset('flag_'+f.id)}" style="max-width:100%;max-height:200px;filter:drop-shadow(0 10px 18px #000)">`:''}<div class="disp tiny gold" style="margin-top:4px">FLAGSHIP · ${esc(f.flag.name).toUpperCase()}</div><div class="small dim">${esc(f.flag.text)}</div></div>
     <div class="disp tiny gold" style="margin:10px 0 6px">THE ${esc(f.short).toUpperCase()} FLEET</div><div class="grid2">${((typeof NT_FLEET!=='undefined'&&NT_FLEET[f.id])||[]).map(k=>`<div style="background:#0b0f22;border:1px solid var(--line);border-radius:12px;padding:6px;display:flex;align-items:center;justify-content:center;height:110px"><img src="${ART.asset(k)}" style="max-width:100%;max-height:100px;filter:drop-shadow(0 6px 10px #000)"></div>`).join('')}</div>
     <div class="tiny dim" style="margin-top:8px">Ship style: ${esc(f.style)}</div>`,
   rules:`${[['ABILITY',f.ability,f.abilityDesc,f.color],['ABILITY',f.ability2,f.ability2Desc,f.color],['WEAKNESS',f.weakness,f.weaknessDesc,'#ff8a80'],['SPECIES TECH · '+D.COLOR_NAMES[ft.c].toUpperCase(),ft.name,ft.desc+' (Needs '+Object.entries(ft.req).map(([c,n])=>n+' '+D.COLOR_NAMES[c]).join(', ')+'.)',D.COLORS[ft.c]],['LEGACY · ONCE PER GAME AT '+NT.LEGACY_VP+' VP',f.legacy,f.legacyDesc,'#ffe7a3'],['FLAGSHIP',f.flag.name,`${f.flag.text} Combat ${f.flag.combat}×${f.flag.dice}, move ${f.flag.move}, capacity ${f.flag.cap}. Sustain Damage.`,f.color]].map(([k,n,d,c])=>`<div class="card" style="margin-bottom:7px;border-left:3px solid ${c}"><div class="tiny disp" style="color:${c}">${k}</div><b>${esc(n)}</b><div class="small dim">${esc(d)}</div></div>`).join('')}
     <div class="disp tiny gold">STARTING FORCES</div><div class="side" style="margin:4px 0 8px">${st}</div>
     <div class="small"><b>Home:</b> ${f.home.map(h=>`${esc(h.name)} (${h.res}⬢ / ${h.inf}✦)`).join(', ')}<br><b>Starting tech:</b> ${f.techs.map(t=>NT.TECH[t].name).join(', ')}</div>
     <div class="tiny dim" style="margin-top:6px">Ship style: ${esc(f.style)}</div>`};
  const m=modal(`<div class="row" style="gap:12px;align-items:flex-start">${ART.portrait(f,108)}<div class="grow"><div style="margin-bottom:-6px">${ART.emblem(f.id,f.color,40)}</div><h3 style="margin:6px 0 2px;color:${f.color}">${esc(f.name)}</h3><div class="tiny dim">${f.role}</div></div></div>
    <div class="chips" style="margin:10px 0">${[['overview','Overview'],['history','History'],['rules','Abilities'],['fleet','Fleet']].map(([k,l],i)=>`<button class="chip ${i?'':'on'}" data-dt="${k}">${l}</button>`).join('')}</div>
    <div id="dbody">${tabs.overview}</div>
    <div class="row" style="margin-top:12px"><button class="btn ghost grow" data-close>Close</button>${onPick?`<button class="btn gold grow" id="dpick">${pickLabel||'Choose'}</button>`:''}</div>`);
  m.querySelectorAll('[data-dt]').forEach(b=>b.onclick=()=>{ m.querySelectorAll('[data-dt]').forEach(x=>x.classList.toggle('on',x===b)); m.querySelector('#dbody').innerHTML=tabs[b.dataset.dt]; m.querySelector('.box').scrollTop=0; });
  if(onPick) m.querySelector('#dpick').onclick=()=>{ m.remove(); onPick(f); };
  return m; }
// ---------- TRADING-CARD SPECIES PICKER ----------
const RATINGS={solari:[2,3,5,3,2],vrex:[4,3,1,2,3],kethari:[4,4,2,2,1],nythal:[3,2,3,3,5],orrin:[2,5,3,3,3],cinder:[5,2,1,2,3],aegis:[4,3,1,3,2],thaliss:[2,3,3,4,3],
  velkari:[2,3,3,2,5],kaastor:[3,3,2,2,1],iridane:[2,3,2,5,2],grell:[3,4,2,2,3],tzarkhet:[4,3,2,3,2],hesperine:[2,3,4,3,3],brontar:[5,3,1,2,1],nhalvesh:[4,2,1,3,4]};
const RLABELS=['Military','Economy','Politics','Technology','Speed'];
function tcFront(f,taken){ const ft=ftechOf(f);
  return `<div class="tc-face tc-front" style="--fc:${f.color}">
    <div class="tc-top"><div class="tc-name">${esc(f.name)}</div>${ART.emblem(f.id,f.color,30)}</div>
    <div class="tc-art">${ART.asset('por_'+f.id)?`<img src="${ART.asset('por_'+f.id)}" alt="">`:ART.portrait(f,220)}<div class="tc-shine"></div>${taken?'<div class="tc-taken">IN USE · SWAPS</div>':''}</div>
    <div class="tc-type"><span>${esc(f.role)}</span><span>${stars(f.difficulty)}</span></div>
    <div class="tc-text"><p><b>${esc(f.ability)}.</b> ${esc(f.abilityDesc)}</p><p><b>${esc(f.ability2)}.</b> ${esc(f.ability2Desc)}</p><p class="tc-flav">“${esc(f.tagline)}”</p></div>
    <div class="tc-foot"><span>⬢ ${f.home.reduce((a,h)=>a+h.res,0)} · ✦ ${f.home.reduce((a,h)=>a+h.inf,0)} · 📦 ${f.comm}</span><span>Tap to flip ↻</span></div></div>`; }
function tcBack(f){ const ft=ftechOf(f); const r=RATINGS[f.id]||[3,3,3,3,3];
  return `<div class="tc-face tc-back" style="--fc:${f.color}">
    <div class="tc-top"><div class="tc-name">${esc(f.short)}</div>${ART.emblem(f.id,f.color,30)}</div>
    ${ART.asset('flag_'+f.id)?`<div class="tc-flag"><img src="${ART.asset('flag_'+f.id)}" alt=""><div class="tiny"><b>${esc(f.flag.name)}</b> · ${esc(f.flag.text)}</div></div>`:''}
    <div class="tc-stats">${RLABELS.map((l,i)=>`<div class="tc-stat"><span>${l}</span><i><b style="width:${r[i]*20}%"></b></i></div>`).join('')}</div>
    <div class="tc-text small"><p><b style="color:#ff8a80">${esc(f.weakness)}.</b> ${esc(f.weaknessDesc)}</p><p><b style="color:${D.COLORS[ft.c]}">✦ ${esc(ft.name)}.</b> ${esc(ft.desc)}</p><p><b style="color:#ffe7a3">Legacy: ${esc(f.legacy)}.</b> ${esc(f.legacyDesc)}</p></div>
    <div class="tc-foot"><button class="btn sm" data-dossier="${f.id}">Full dossier</button><span>Tap to flip ↻</span></div></div>`; }
function speciesBrowser(onPick, taken, startId, title){
  const list=D.FACTIONS; let idx=Math.max(0,list.findIndex(f=>f.id===startId));
  const ov=document.createElement('div'); ov.className='tcpick';
  ov.innerHTML=`<div class="tc-head"><button class="btn sm ghost" data-x>✕</button><div class="grow"><div class="disp small gold">${esc(title||'THE SIXTEEN SPECIES')}</div><div class="tiny dim">Swipe to browse · tap a card to flip it</div></div><b class="tc-count"></b></div>
    <div class="tc-scroller">${list.map(f=>`<div class="tc-slot"><div class="tc-card" data-fid="${f.id}">${tcFront(f,taken&&taken.includes(f.id))}${tcBack(f)}</div></div>`).join('')}</div>
    <div class="tc-ctrl"><button class="btn" data-prev aria-label="Previous">‹</button>${onPick?`<button class="btn gold grow" data-pick>Select</button>`:'<div class="grow"></div>'}<button class="btn" data-next aria-label="Next">›</button></div>`;
  document.body.appendChild(ov);
  const sc=ov.querySelector('.tc-scroller'), slots=[...ov.querySelectorAll('.tc-slot')];
  const upd=()=>{ const f=list[idx]; ov.querySelector('.tc-count').textContent=`${idx+1}/${list.length}`; const pb=ov.querySelector('[data-pick]'); if(pb){ pb.textContent='Play as '+f.short; pb.style.background=`linear-gradient(180deg,${ART.shade(f.color,0.25)},${ART.shade(f.color,-0.35)})`; pb.style.color='#0a0a12'; } ov.style.setProperty('--fc',f.color); };
  const go=i=>{ idx=(i+list.length)%list.length; slots[idx].scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'}); upd(); };
  sc.addEventListener('scroll',()=>{ const c=sc.scrollLeft+sc.clientWidth/2; let best=0,bd=1e9; slots.forEach((el,i)=>{ const d=Math.abs(el.offsetLeft+el.offsetWidth/2-c); if(d<bd){bd=d;best=i;} }); if(best!==idx){ idx=best; upd(); } },{passive:true});
  ov.addEventListener('click',e=>{ const t=e.target;
    if(t.closest('[data-x]')){ ov.remove(); return; }
    if(t.closest('[data-prev]')){ go(idx-1); return; } if(t.closest('[data-next]')){ go(idx+1); return; }
    const dd=t.closest('[data-dossier]'); if(dd){ e.stopPropagation(); dossier(NT.FAC[dd.dataset.dossier]); return; }
    if(t.closest('[data-pick]')){ const f=list[idx]; ov.remove(); onPick(f); return; }
    const card=t.closest('.tc-card'); if(card){ const i=list.findIndex(f=>f.id===card.dataset.fid); if(i!==idx){ go(i); return; } const fl=card.classList.toggle('flipped'); card.classList.toggle('unflip',!fl); } });
  const key=e=>{ if(!document.body.contains(ov)){ document.removeEventListener('keydown',key); return; } if(e.key==='ArrowLeft') go(idx-1); if(e.key==='ArrowRight') go(idx+1); if(e.key==='Escape') ov.remove(); };
  document.addEventListener('keydown',key);
  requestAnimationFrame(()=>{ slots[idx].scrollIntoView({inline:'center',block:'nearest'}); upd(); }); }
function factionModal(f){ dossier(f); }
function startFromSetup(){
  const seats=setup.seats.slice(0,setup.n);
  const players=seats.map(s=>({name:s.name||NT.FAC[s.faction].short, faction:s.faction, ai:s.type==='ai', net:s.type==='lan'}));
  if(seats.some(s=>s.type==='lan')){ G.pendingPlayers=players; openHostLobby(); return; }
  newLocalGame(players,'local');
}
function newLocalGame(players,mode){
  const s=NT.newGame({players, vpGoal:setup.vp, seed:(Math.random()*1e9)|0});
  G.s=s; G.mode=mode; G.seenSeq=0; G.viewer=null; G.evq=[]; centerView(); if(G.has3D) BOARD3D.reset(); show('game'); applyBoardMode(); NT.start(s); afterUpdate(); }

// ---------- SAVE ----------
function save(){ if(!G.s||G.mode==='guest') return; try{ localStorage.setItem('nt_save',JSON.stringify({s:G.s,mode:G.mode==='host'?'local':G.mode})); }catch(e){} }
function loadSave(){ try{ const d=JSON.parse(localStorage.getItem('nt_save')); if(!d) return; G.s=d.s; G.mode='local';
  // LAN seats in a resumed local game become hot-seat humans
  G.s.players.forEach(p=>{ if(p.net){ p.net=null; } }); G.seenSeq=G.s.evSeq; G.viewer=null; centerView(); if(G.has3D) BOARD3D.reset(); show('game'); applyBoardMode(); NT.advance(G.s); afterUpdate(); }catch(e){ toast('Could not load save'); } }

// ---------- WHO AM I ----------
function localSeats(){ if(!G.s) return []; if(G.mode==='guest') return [G.seat]; return G.s.players.filter(p=>!p.ai&&!p.net).map(p=>p.i); }
function activeLocal(){ const s=G.s; if(!s||s.phase==='over') return null; const ls=localSeats();
  if(s.pending.length){ const p=s.pending[0].p; return ls.includes(p)?p:null; }
  if(s.await && ['action','move','invade','produce'].includes(s.await.kind) && ls.includes(s.await.p)) return s.await.p;
  return null; }
function waitingFor(){ const s=G.s; if(s.pending.length) return s.pending[0].p; if(s.await) return s.await.p; return null; }
function me(){ const ls=localSeats(); if(G.viewer!==null&&ls.includes(G.viewer)) return G.viewer; return ls[0]!==undefined?ls[0]:0; }

// ---------- ACT ----------
function send(a){ const p=activeLocal(); if(p===null&&a.type!=='trade'){ toast('Not your turn'); return 'no'; }
  const seat = a.type==='trade'? me() : p;
  if(G.mode==='guest'){ NET.guest.send({t:'act',a}); G.mapMode=null; return null; }
  const err=NT.act(G.s,seat,a); if(err){ toast('⚠ '+esc(err)); return err; }
  G.mapMode=null; G.mv={}; G.inv={}; G.prod={}; afterUpdate(); return null; }
function afterUpdate(){ const s=G.s; if(!s) return;
  if(G.mode==='host'){ NET.host.broadcast({t:'state',s}); }
  save();
  for(const e of s.events){ if(e.seq>G.seenSeq){ G.evq.push(e); G.seenSeq=e.seq; } }
  playEvents(); render(); }

// ---------- EVENTS ----------
function involvesLocal(e){ const ls=localSeats(); return ls.includes(e.a)||ls.includes(e.d)||ls.includes(e.p); }
async function playEvents(){ if(G.playing) return; G.playing=true;
  while(G.evq.length){ const e=G.evq.shift(); const s=G.s;
    try{
    if(e.type==='phase'){ banner({strategy:'ROUND '+e.round+' · STRATEGY',action:'ACTION PHASE',status:'STATUS PHASE',council:'GALACTIC COUNCIL'}[e.phase]); await wait(G.evq.length>8?300:900); }
    else if(e.type==='activate'){ G.flash={hex:e.hex,color:s.players[e.p].color,until:performance.now()+900}; await wait(G.evq.length>8?120:380); }
    else if(e.type==='move'){ G.arrows={from:e.from,to:e.to,color:s.players[e.p].color,until:performance.now()+1100}; await wait(G.evq.length>8?150:550); }
    else if(e.type==='battle'){ if(involvesLocal(e)||G.settings.aiBattles) await battleView(e); else toast(`⚔ Battle at ${esc(NT.hexLabel(s,e.hex))}: ${e.winner==null?'mutual destruction':esc(NT.pname(s,e.winner))+' wins'}`); }
    else if(e.type==='cannon'){ for(const sh of e.shots) toast(`💥 ${esc(NT.pname(s,sh.p))} Bulwarks: ${sh.hits} hit(s) ${sh.dead.length?'— lost '+sh.dead.map(t=>U[t]?U[t].name:t).join(', '):''}`); }
    else if(e.type==='invasion'){ if(e.bomb) toast(`🔥 Bombardment of ${esc(s.planets[e.pid].name)}: ${e.bomb.hits} hit(s)`); if(e.cannon) toast(`🛡 ${esc(s.planets[e.pid].name)} defenses: ${e.cannon.hits} hit(s) on landing forces`); }
    else if(e.type==='discovery'){ const d=NT.DISC[e.id]; if(localSeats().includes(e.p)) await new Promise(r=>modal(`${ART.asset('battle_6')?`<div style="margin:-16px -16px 10px;height:130px;border-radius:18px 18px 0 0;background:linear-gradient(0deg,#0a0d1f,transparent 60%),url(${ART.asset(e.id==='pirates'?'battle_7':e.id==='derelict'?'battle_4':'battle_6')}) center/cover"></div>`:''}<div class="disp gold small">DISCOVERY</div><h3>${d.name}</h3><p>${d.text}</p><button class="btn gold" data-close style="width:100%">Excellent</button>`,r)); else toast(`🔭 ${esc(NT.pname(s,e.p))} discovered ${d.name}`); }
    else if(e.type==='vp'){ toast(`★ ${esc(NT.pname(s,e.p))} +${e.n} VP — ${esc(e.why)}`,true); }
    else if(G.evq.length>5 && ['capture','tech','card','mandate','cannon','invasion'].includes(e.type)){ /* skip minor events during fast-forward; see Log */ }
    else if(e.type==='capture'){ toast(`🏴 ${esc(NT.pname(s,e.p))} took ${esc(s.planets[e.pid].name)}`); }
    else if(e.type==='tech'){ toast(`🧪 ${esc(NT.pname(s,e.p))}: ${NT.TECH[e.id].name}`); }
    else if(e.type==='objective'){ toast(`📜 New objective: ${NT.OBJ[e.id].name}`,true); }
    else if(e.type==='edict'){ const ed=NT.EDI[e.id]; toast(`⚖ Edict: <b>${ed.name}</b> — ${ed.forT}`,true); }
    else if(e.type==='edictResult'){ const ed=NT.EDI[e.id]; toast(`⚖ ${ed.name}: ${e.out.startsWith('p')?esc(NT.pname(s,+e.out.slice(1))):e.out.toUpperCase()}`,true); }
    else if(e.type==='card'){ toast(`🃏 ${esc(NT.pname(s,e.p))} played ${NT.ACT[e.id].name}`); }
    else if(e.type==='mandate'){ toast(`${ART.mandateArt(NT.MAN[e.m],22)} ${esc(NT.pname(s,e.p))} plays ${NT.MAN[e.m].name}`); }
    else if(e.type==='legacy'){ const f=NT.FAC[s.players[e.p].faction]; toast(`✦ ${esc(NT.pname(s,e.p))} unleashes ${esc(f.legacy)}!`,true); }
    else if(e.type==='win'){ await wait(600); victory(e.p); }
    }catch(err){ console.error(err); }
  }
  G.playing=false; render(); }
const wait=ms=>new Promise(r=>setTimeout(r,ms));

// ---------- BATTLE VIEWER ----------
function icons(counts,color,o){ return Object.entries(counts||{}).map(([t,n])=>`<span class="row" style="gap:1px"><img src="${iconURL(t,color)}">${n>1?`<b class="small">${n}</b>`:''}</span>`).join(''); }
const iconCache={}; function iconURL(t,color){ const k=t+color; return iconCache[k]||(iconCache[k]=ART.unitIcon(t==='wtroop'?'troop':t,color,64)); }
function pcolor(p){ return p<0?'#ff4060':G.s.players[p].color; }
function battleView(e){ return new Promise(res=>{ const s=G.s; const pl=e.pl?s.planets[e.pl]:null;
  const title = e.mode==='space'?`Space Battle · ${esc(NT.hexLabel(s,e.hex))}`:`Ground Battle · ${esc(pl?pl.name:'')}`;
  const shipArt=(p,c)=>{ if(p<0) return ART.asset('unit_warden'); const f=s.players[p].faction; if(c&&c.flagship&&ART.asset('flag_'+f)) return ART.asset('flag_'+f); const fl=(typeof NT_FLEET!=='undefined'&&NT_FLEET[f])||[]; return fl.length?ART.asset(fl[e.seq%fl.length]):null; };
  const side=(p,c)=>`<div class="col" style="align-items:center;text-align:center">${e.mode==='space'&&shipArt(p,c)?`<img src="${shipArt(p,c)}" style="height:70px;max-width:130px;object-fit:contain;filter:drop-shadow(0 6px 10px #000);${p===e.d?'transform:scaleX(-1)':''}">`:''}${p>=0?ART.emblem(s.players[p].faction,pcolor(p),40):'<div style="font-size:34px">⬡</div>'}<b class="small" style="color:${pcolor(p)}">${esc(NT.pname(s,p))}</b><div class="side" style="justify-content:center">${icons(c,pcolor(p))}</div></div>`;
  const bgk='battle_'+(1+e.seq%8); const bgu=ART.asset(bgk);
  const m=modal(`${bgu?`<div style="margin:-16px -16px 10px;height:120px;border-radius:18px 18px 0 0;background:linear-gradient(0deg,#0a0d1f,transparent 60%),url(${bgu}) center/cover"></div>`:''}<div class="disp gold small" style="text-align:center">${e.mode==='space'?'⚔ SPACE COMBAT':'⚔ GROUND COMBAT'}</div><h3 style="text-align:center;margin:4px 0 10px">${title}</h3>
    <div class="vs">${side(e.a,e.start.a)}<div class="disp" style="align-self:center;color:var(--gold)">VS</div>${side(e.d,e.start.d)}</div><div id="rounds" class="col" style="margin-top:10px"></div>
    <div id="bres" style="text-align:center;margin:10px 0"></div><div class="row"><button class="btn ghost grow" id="bskip">Skip</button><button class="btn gold grow" id="bok" disabled>Continue</button></div>`);
  const R=m.querySelector('#rounds'); let i=0, skip=false; const done=()=>{ m.remove(); res(); };
  m.querySelector('#bskip').onclick=()=>{ skip=true; }; m.querySelector('#bok').onclick=done;
  const step=async()=>{ for(const rd of e.rounds){ i++; const div=document.createElement('div'); div.className='card';
      div.innerHTML=`<div class="small gold disp">${rd.flak?'FLAK BARRAGE':'ROUND '+(rd.flak?i:e.rounds[0].flak?i-1:i)}</div>`+[e.a,e.d].map(p=>{ const rolls=(rd.rolls[p]||[]); const dead=(rd.dead&&rd.dead[p===e.a?e.d:e.a])||[];
        return `<div class="row wrap" style="margin-top:6px;gap:3px"><b class="small" style="color:${pcolor(p)};min-width:58px">${esc(NT.pname(s,p).slice(0,9))}</b>${rolls.map((r,k)=>`<span style="animation-delay:${k*60}ms" class="die-w">${ART.die(r.r,r.hit,r.need)}</span>`).join('')}<span class="small">→ ${(rd.hits&&rd.hits[p])||0} hit</span>${dead.length?`<span class="tiny" style="color:#ff8a80"> destroys ${dead.map(t=>t==='warden'?'Warden':t==='wtroop'?'Sentinel':U[t].name).join(', ')}</span>`:''}</div>`; }).join('');
      R.appendChild(div); div.scrollIntoView({block:'nearest'}); if(!skip) await wait(650); }
    const w=e.winner; m.querySelector('#bres').innerHTML = w==null?'<b>Mutual destruction.</b>':`<b style="color:${pcolor(w)};font-size:18px" class="disp">${esc(NT.pname(s,w))} VICTORIOUS</b>`+`<div class="side" style="justify-content:center;margin-top:6px">${icons(w===e.a?e.end.a:e.end.d,pcolor(w))}</div>`;
    m.querySelector('#bok').disabled=false; m.querySelector('#bskip').style.display='none'; };
  step(); }); }

function victory(p){ const s=G.s; const P=s.players[p]; const f=NT.FAC[P.faction];
  modal(`<div style="text-align:center">${ART.emblem(f.id,f.color,120)}<div class="disp gold">THE THRONE OF AURELION IS CLAIMED</div><h2 style="color:${f.color}">${esc(P.name)}</h2><p class="dim">${f.name} · Round ${s.round}</p>
  ${s.players.slice().sort((a,b)=>b.vp-a.vp).map(x=>`<div class="row" style="justify-content:space-between"><span style="color:${x.color}">${esc(x.name)}</span><b>${x.vp} VP</b></div>`).join('')}
  <div class="row" style="margin-top:14px"><button class="btn grow" data-close>View board</button><button class="btn gold grow" onclick="location.reload()">Main menu</button></div></div>`);
  try{ localStorage.removeItem('nt_save'); }catch(e){} }

// ---------- MAP ----------
const HS=56, SQ3=Math.sqrt(3);
const hexPos=h=>({x:HS*SQ3*(h.q+h.r/2), y:HS*1.5*h.r});
let mapCanvas, mctx, bg=null, dpr=1;
function isLand(){ return window.innerWidth>window.innerHeight*1.05; }
function panelW(){ return Math.min(420, Math.round(window.innerWidth*0.42)); }
function mapCenter(W,H){ return isLand()? {x:(W-panelW())/2, y:(H-44)*0.52} : {x:W/2, y:H*0.3}; }
function centerView(){ const W=window.innerWidth, H=window.innerHeight;
  const z = isLand()? Math.min((W-panelW())/(HS*SQ3*7.4),(H-60)/(HS*1.5*7.4)) : Math.min(W/(HS*SQ3*7.3),(H*0.5)/(HS*1.5*7.2));
  G.view={x:0,y:0,z}; G.orient=isLand(); }
function worldToScreen(x,y){ const c=mapCanvas; const m=mapCenter(c.clientWidth,c.clientHeight); return {x:(x-G.view.x)*G.view.z+m.x, y:(y-G.view.y)*G.view.z+m.y}; }
function screenToWorld(x,y){ const c=mapCanvas; const m=mapCenter(c.clientWidth,c.clientHeight); return {x:(x-m.x)/G.view.z+G.view.x, y:(y-m.y)/G.view.z+G.view.y}; }
function pixelToHex(x,y){ const q=(SQ3/3*x - y/3)/HS, r=(2/3*y)/HS; let rx=Math.round(q), ry=Math.round(r), rz=Math.round(-q-r); const dx=Math.abs(rx-q), dy=Math.abs(ry-r), dz=Math.abs(rz+q+r);
  if(dx>dy&&dx>dz) rx=-ry-rz; else if(dy>dz) ry=-rx-rz; return NT.key(rx,ry); }
function hexPathW(g,cx,cy,r){ g.beginPath(); for(let i=0;i<6;i++){ const a=Math.PI/180*(60*i-30); g.lineTo(cx+r*Math.cos(a),cy+r*Math.sin(a)); } g.closePath(); }
function planetSlots(n){ return n===1?[{x:-0.08,y:-0.18,r:0.3}]:[{x:-0.3,y:-0.22,r:0.22},{x:0.3,y:0.02,r:0.2}]; }
function selectableHexes(){ const s=G.s; const p=activeLocal();
  if(G.mapMode==='activate'){ return Object.keys(s.hexes).filter(k=>!s.hexes[k].tokens.includes(p)&&s.hexes[k].anomaly!=='pulsar'); }
  if(s.pending.length&&p!==null){ return s.pending[0].opts.filter(o=>o.hex).map(o=>o.hex); }
  return []; }
function drawMap(now){
  const s=G.s; if(!s||G.screen!=='game') return; const c=mapCanvas, g=mctx; const W=c.clientWidth, H=c.clientHeight;
  if(c.width!==Math.round(W*dpr)){ c.width=W*dpr; c.height=H*dpr; bg=ART.starfield(Math.round(W*dpr),Math.round(H*dpr),3); }
  g.setTransform(dpr,0,0,dpr,0,0); g.drawImage(bg,0,0,W,H);
  const t=now/1000; const z=G.view.z; const sel=new Set(selectableHexes()); const pulse=0.5+0.5*Math.sin(t*4);
  const MC=mapCenter(W,H); g.save(); g.translate(MC.x,MC.y); g.scale(z,z); const K=Math.max(1,0.9/z); g.translate(-G.view.x,-G.view.y);
  const hexes=Object.values(s.hexes);
  // hex bodies
  for(const h of hexes){ const {x,y}=hexPos(h); const r=HS*0.98;
    hexPathW(g,x,y,r);
    let fill='rgba(10,14,34,0.55)'; if(h.kind==='home') fill=ART.rgba(s.players[h.home].color,0.13); if(h.kind==='throne') fill='rgba(242,193,78,0.10)'; if(!h.charted) fill='rgba(2,3,8,0.78)';
    g.fillStyle=fill; g.fill(); g.lineWidth=1.4/z+0.6; g.strokeStyle=h.kind==='home'?ART.rgba(s.players[h.home].color,0.7):h.kind==='throne'?'rgba(242,193,78,0.7)':'rgba(110,130,210,0.35)'; g.stroke();
    if(h.anomaly) ART.drawAnomaly(g,h.anomaly,x,y,HS,t,h.q*31+h.r*7);
    if(h.gate) ART.drawGate(g,x+HS*0.48,y-HS*0.42,HS*0.55,h.gate,t);
    if(!h.charted){ g.fillStyle='rgba(150,160,220,0.35)'; g.font=`bold ${HS*0.5}px Orbitron,sans-serif`; g.textAlign='center'; g.textBaseline='middle'; g.fillText('?',x,y); }
  }
  // planets
  for(const h of hexes){ if(!h.charted||!h.planets.length) continue; const {x,y}=hexPos(h); const slots=planetSlots(h.planets.length);
    h.planets.forEach((pid,i)=>{ const pl=s.planets[pid]; const sl=slots[i]; const px=x+sl.x*HS, py=y+sl.y*HS, pr=sl.r*HS;
      const fc=pl.homeOf!==undefined?s.players[pl.homeOf].color:null; const spr=ART.planetSprite(pl,Math.round(pr*2),fc);
      g.globalAlpha=pl.exh?0.55:1; g.drawImage(spr,px-spr.width/4,py-spr.height/4,spr.width/2,spr.height/2); g.globalAlpha=1;
      if(pl.owner!==null&&pl.owner!==undefined){ g.strokeStyle=pl.owner<0?'#ff4060':s.players[pl.owner].color; g.lineWidth=2.4; g.beginPath(); g.arc(px,py,pr+3,0,7); g.stroke(); }
      if(s.units.some(u=>u.pl===pid&&u.t==='shipyard')) ART.drawYard(g,px,py,pr+7,pl.owner>=0?s.players[pl.owner].color:'#fff');
      // labels
      { const fs=9.5*K; let ly=py+pr+2; g.textAlign='center'; g.textBaseline='top';
        if(z>0.85){ g.font=`600 ${fs}px 'Exo 2',sans-serif`; g.fillStyle='rgba(0,0,0,0.6)'; const lab=pl.name; const tw=g.measureText(lab).width+8; g.fillRect(px-tw/2,ly,tw,fs*1.25); g.fillStyle='#e7ebff'; g.fillText(lab,px,ly+1); ly+=fs*1.3; }
        g.font=`bold ${9*K}px sans-serif`; g.fillStyle='rgba(0,0,0,0.55)'; g.fillRect(px-13*K,ly,26*K,10*K); g.fillStyle='#ffcf6a'; g.fillText(`${NT.planetRes(s,pid)}`,px-6*K,ly+1); g.fillStyle='#9fd0ff'; g.fillText(`${pl.inf}`,px+6*K,ly+1);
        if(pl.spec){ g.fillStyle=D.COLORS[pl.spec]; g.beginPath(); g.arc(px+pr*0.8,py-pr*0.8,3.5,0,7); g.fill(); }
        if(pl.trait){ g.fillStyle=D.TRAITS[pl.trait].color; g.fillRect(px-pr*0.8-3,py-pr*0.8-3,6,6); } }
      // ground units
      const gr={}; s.units.filter(u=>u.pl===pid).forEach(u=>{ const k=u.o+':'+u.t; gr[k]=(gr[k]||0)+1; });
      let gx=px-pr*0.9; const gy=py+pr*0.55;
      for(const k in gr){ const [o,tt]=k.split(':'); if(tt==='shipyard') continue; const col=+o<0?'#ff4060':s.players[+o].color;
        if(tt==='troop'||tt==='wtroop') ART.drawTroop(g,gx,gy,6,col); else if(tt==='walker') ART.drawWalker(g,gx,gy,6,col); else if(tt==='bulwark') ART.drawBulwark(g,gx,gy,6,col);
        if(gr[k]>1){ g.font='bold 9px sans-serif'; g.fillStyle='#fff'; g.textAlign='left'; g.textBaseline='middle'; g.fillText(gr[k],gx+5,gy+4); } gx+=15; }
    }); }
  // ships
  for(const h of hexes){ const {x,y}=hexPos(h); const sh={}; s.units.filter(u=>u.hex===h.k&&!u.pl).forEach(u=>{ (sh[u.o]=sh[u.o]||{})[u.t]=(sh[u.o][u.t]||0)+1; });
    const owners=Object.keys(sh); owners.forEach((o,row)=>{ const col=+o<0?'#ff4060':s.players[+o].color; const types=Object.keys(sh[o]).sort((a,b)=>D.SHIP_ORDER.indexOf(a)-D.SHIP_ORDER.indexOf(b));
      const n=types.length; const sp=Math.min(HS*1.5/Math.max(1,n), HS*0.34*Math.min(K,1.5)); let sx=x-(n-1)*sp/2; const sy=y+HS*(owners.length>1?0.36+row*0.3-0.15:0.5);
      for(const tt of types){ const isG=['troop','walker'].includes(tt);
        const ks=Math.min(K,1.5);
        if(isG) ART.drawTroop(g,sx,sy,6*ks,col); else ART.drawShip(g,tt,sx,sy,(tt==='interceptor'?7:tt==='bastion'?11:10)*ks,col,-Math.PI/2);
        const cnt=sh[o][tt]; if(cnt>1){ g.font=`bold ${10*ks}px sans-serif`; g.fillStyle='#000'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(cnt,sx+8.5*ks,sy+8.5*ks); g.fillStyle='#fff'; g.fillText(cnt,sx+8*ks,sy+8*ks); }
        sx+=sp; } }); }
  // tokens
  for(const h of hexes){ if(!h.tokens.length) continue; const {x,y}=hexPos(h); h.tokens.forEach((p,i)=>{ const tx=x-HS*0.3+i*11, ty=y-HS*0.72; g.fillStyle=s.players[p].color; g.strokeStyle='#000'; g.lineWidth=1.5; g.beginPath(); g.arc(tx,ty,5,0,7); g.fill(); g.stroke(); }); }
  // selectable & flash
  for(const k of sel){ const h=s.hexes[k]; const {x,y}=hexPos(h); hexPathW(g,x,y,HS*0.93); g.lineWidth=3; g.strokeStyle=`rgba(95,227,255,${0.35+pulse*0.55})`; g.stroke(); }
  if(G.selHex&&s.hexes[G.selHex]){ const {x,y}=hexPos(s.hexes[G.selHex]); hexPathW(g,x,y,HS*0.93); g.lineWidth=3.5; g.strokeStyle='#ffe7a3'; g.stroke(); }
  if(s.tac&&s.hexes[s.tac.hex]){ const {x,y}=hexPos(s.hexes[s.tac.hex]); hexPathW(g,x,y,HS*0.9); g.lineWidth=2.5; g.setLineDash([6,5]); g.strokeStyle=s.players[s.tac.p].color; g.stroke(); g.setLineDash([]); }
  if(G.flash&&now<G.flash.until){ const {x,y}=hexPos(s.hexes[G.flash.hex]); hexPathW(g,x,y,HS*(0.95+0.1*Math.sin(t*12))); g.lineWidth=5; g.strokeStyle=G.flash.color; g.stroke(); }
  if(G.arrows&&now<G.arrows.until){ const to=hexPos(s.hexes[G.arrows.to]); const prog=1-(G.arrows.until-now)/1100;
    for(const f of G.arrows.from){ if(!s.hexes[f]) continue; const fr=hexPos(s.hexes[f]); const mx=fr.x+(to.x-fr.x)*Math.min(1,prog*1.4), my=fr.y+(to.y-fr.y)*Math.min(1,prog*1.4);
      g.strokeStyle=G.arrows.color; g.lineWidth=4; g.setLineDash([10,6]); g.lineDashOffset=-now/30; g.beginPath(); g.moveTo(fr.x,fr.y); g.lineTo(mx,my); g.stroke(); g.setLineDash([]);
      ART.drawShip(g,'cruiser',mx,my,12,G.arrows.color,Math.atan2(to.y-fr.y,to.x-fr.x)); } }
  g.restore();
}
function use3D(){ return G.has3D && G.settings.board3d!==false; }
function applyBoardMode(){ const three=use3D(); if(G.has3D) BOARD3D.setActive(three); $('#map').style.display=three?'none':'block'; $('#ctl3d').style.display=three?'flex':'none'; if(three&&G.s) BOARD3D.sync(G.s); }
function mapLoop(now){ if(G.screen==='game'&&G.tab==='map'){ try{ if(use3D()) BOARD3D.frame(now); else drawMap(now); }catch(e){ console.error(e); } } requestAnimationFrame(mapLoop); }

// input
function initMapInput(){ const c=mapCanvas; const pts=new Map(); let start=null, pinch=null, moved=false;
  c.addEventListener('pointerdown',e=>{ c.setPointerCapture(e.pointerId); pts.set(e.pointerId,{x:e.clientX,y:e.clientY}); moved=false;
    if(pts.size===1) start={x:e.clientX,y:e.clientY,vx:G.view.x,vy:G.view.y};
    if(pts.size===2){ const [a,b]=[...pts.values()]; pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:G.view.z}; } });
  c.addEventListener('pointermove',e=>{ if(!pts.has(e.pointerId)) return; pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===2&&pinch){ const [a,b]=[...pts.values()]; const d=Math.hypot(a.x-b.x,a.y-b.y); G.view.z=Math.max(0.3,Math.min(3,pinch.z*d/pinch.d)); moved=true; }
    else if(pts.size===1&&start){ const dx=e.clientX-start.x, dy=e.clientY-start.y; if(Math.hypot(dx,dy)>8) moved=true; if(moved){ G.view.x=start.vx-dx/G.view.z; G.view.y=start.vy-dy/G.view.z; } } });
  const up=e=>{ const wasTap=pts.size===1&&!moved; pts.delete(e.pointerId); if(pts.size<2) pinch=null; if(pts.size===0&&wasTap){ const r=c.getBoundingClientRect(); const w=screenToWorld(e.clientX-r.left,e.clientY-r.top); tapHex(pixelToHex(w.x,w.y)); } if(pts.size===1){ const v=[...pts.values()][0]; start={x:v.x,y:v.y,vx:G.view.x,vy:G.view.y}; } };
  c.addEventListener('pointerup',up); c.addEventListener('pointercancel',e=>{ pts.delete(e.pointerId); });
  c.addEventListener('wheel',e=>{ e.preventDefault(); G.view.z=Math.max(0.3,Math.min(3,G.view.z*(e.deltaY<0?1.12:0.89))); },{passive:false});
}
function tapHex(k){ const s=G.s; if(!s.hexes[k]) return; G.selHex=k;
  const p=activeLocal();
  if(G.mapMode==='activate'){ if(selectableHexes().includes(k)){ G.actHex=k; render(); return; } }
  if(s.pending.length&&p!==null){ const i=s.pending[0].opts.findIndex(o=>o.hex===k); if(i>=0){ confirmOpt(i); return; } }
  hexInfo(k); }
function confirmOpt(i){ const o=G.s.pending[0].opts[i]; const m=modal(`<p class="prompt">${esc(G.s.pending[0].prompt)}</p><div class="card"><b>${esc(o.label)}</b>${o.sub?`<div class="small dim">${esc(o.sub)}</div>`:''}</div><div class="row" style="margin-top:12px"><button class="btn ghost grow" data-close>Cancel</button><button class="btn gold grow" id="cok">Confirm</button></div>`);
  m.querySelector('#cok').onclick=()=>{ m.remove(); send({type:'choose',i}); }; }
function hexInfo(k){ const s=G.s; const h=s.hexes[k];
  const an={debris:'Debris Belt — impassable without Phase Hulls.',veil:'Dust Veil — ships stop on entry; defenders +1.',collapsar:'Collapsar — +1 move through it; 30% loss risk.',pulsar:'Pulsar — impassable.'}[h.anomaly];
  const planets=h.charted? h.planets.map(pid=>{ const pl=s.planets[pid]; const gr=s.units.filter(u=>u.pl===pid); const cnt={}; gr.forEach(u=>{const kk=u.o+':'+u.t; cnt[kk]=(cnt[kk]||0)+1;});
    return `<div class="card" style="margin-bottom:6px"><div class="row"><canvas data-psp="${pid}" width="54" height="54"></canvas><div class="grow"><b>${esc(pl.name)}</b> ${pl.exh?'<span class="pill">exhausted</span>':''}<div class="small"><span class="gold">⬢ ${NT.planetRes(s,pid)}</span> · <span style="color:#9fd0ff">✦ ${pl.inf}</span> ${pl.trait?`· <span style="color:${D.TRAITS[pl.trait].color}">${D.TRAITS[pl.trait].name}</span>`:''} ${pl.spec?`· <span style="color:${D.COLORS[pl.spec]}">${D.COLOR_NAMES[pl.spec]} specialty</span>`:''}</div>
      <div class="small">Owner: ${pl.owner===null?'<span class="dim">unclaimed</span>':`<b style="color:${pcolor(pl.owner)}">${esc(NT.pname(s,pl.owner))}</b>`}</div>${pl.throne?`<div class="tiny dim">${D.THRONE.desc}</div>`:''}</div></div>
      <div class="side">${Object.entries(cnt).map(([kk,n])=>{ const [o,t]=kk.split(':'); return `<span class="row" style="gap:1px"><img src="${iconURL(t,pcolor(+o))}">${n}</span>`; }).join('')}</div></div>`; }).join('') : '<p class="dim">Uncharted. Send ships here (or next to it) to reveal what lies within. The first fleet to enter makes a Discovery.</p>';
  const sh={}; s.units.filter(u=>u.hex===k&&!u.pl).forEach(u=>{ (sh[u.o]=sh[u.o]||{})[u.t]=(sh[u.o][u.t]||0)+1; });
  const fleets=Object.entries(sh).map(([o,c])=>`<div class="row" style="margin:4px 0"><b class="small" style="color:${pcolor(+o)};min-width:70px">${esc(NT.pname(s,+o))}</b><div class="side">${icons(c,pcolor(+o))}</div></div>`).join('');
  const m=modal(`<h3 style="margin:0 0 4px">${esc(NT.hexLabel(s,k))}</h3>${an?`<div class="small" style="color:#c58cff">${an}</div>`:''}${h.gate?`<div class="small" style="color:#5ff">Rift Gate ${h.gate==='sigma'?'σ':'τ'} — adjacent to the other ${h.gate==='sigma'?'σ':'τ'} gate.</div>`:''}
    ${h.tokens.length?`<div class="small dim">Command tokens: ${h.tokens.map(p=>`<b style="color:${pcolor(p)}">${esc(NT.pname(s,p))}</b>`).join(', ')}</div>`:''}
    <div style="margin-top:8px">${planets}</div>${fleets?`<div class="disp small gold">FLEETS</div>${fleets}`:''}<button class="btn gold" data-close style="width:100%;margin-top:10px">Close</button>`);
  m.querySelectorAll('[data-psp]').forEach(cv=>{ const pl=s.planets[cv.dataset.psp]; const spr=ART.planetSprite(pl,22,pl.homeOf!==undefined?s.players[pl.homeOf].color:null); cv.getContext('2d').drawImage(spr,0,0,54,54); });
}

// ---------- HUD & SHEET ----------
function render(){ const s=G.s; if(!s||G.screen!=='game') return;
  const ap=activeLocal(); const ls=localSeats();
  if(ap!==null && ls.length>1 && G.mode!=='guest' && G.viewer!==ap && !G.playing){ handoff(ap); return; }
  if(ap!==null) G.viewer=ap; if(G.viewer===null) G.viewer=ls[0]??null;
  const vp=me(); const P=s.players[vp];
  const phaseName={strategy:'STRATEGY',action:'ACTION',status:'STATUS',council:'COUNCIL',over:'GAME OVER',setup:'SETUP'}[s.phase];
  $('#hud').innerHTML = P? `<div>${ART.emblem(P.faction,P.color,32)}</div><div><div class="phase">R${s.round} · ${phaseName}</div><div class="small" style="color:${P.color};font-weight:700">${esc(P.name)}</div></div>
    <div class="me"><span class="pill gold">★ ${P.vp}/${s.cfg.vpGoal}</span><span class="pill" title="resources available">⬢ ${NT.avail(s,vp,'res')-P.tg}</span><span class="pill" title="influence available">✦ ${NT.avail(s,vp,'inf')-P.tg}</span><span class="pill">💰 ${P.tg}</span><span class="pill" title="commodities">📦 ${P.comm}</span><span class="pill" title="tactic / fleet / strategy">⚑ ${P.cmd.tactic}/${P.cmd.fleet}/${P.cmd.strat}</span></div>` : '';
  renderSheet(); if(G.tab!=='map') renderPage(); if(use3D()) BOARD3D.sync(s); }
function handoff(p){ const s=G.s; const P=s.players[p]; const old=document.querySelector('.handoff'); if(old) old.remove();
  const d=document.createElement('div'); d.className='handoff'; d.innerHTML=`${ART.emblem(P.faction,P.color,110)}<div class="disp dim small">PASS THE DEVICE TO</div><h2 style="color:${P.color};margin:0">${esc(P.name)}</h2><div class="dim">${NT.FAC[P.faction].name}</div><button class="btn gold" style="min-width:200px">I'm ${esc(P.name)} — reveal</button>`;
  document.body.appendChild(d); d.querySelector('button').onclick=()=>{ d.remove(); G.viewer=p; G.tab='map'; render(); }; }

function renderSheet(){ const s=G.s; const b=$('#sheetBody'); const ap=activeLocal(); let html='';
  if(s.phase==='over'){ html=`<p class="prompt">${esc(NT.pname(s,s.winner))} has claimed the Throne of Aurelion.</p><button class="btn gold" onclick="location.reload()" style="width:100%">Main menu</button>`; }
  else if(ap===null){ const w=waitingFor(); const P=w!=null&&w>=0?s.players[w]:null;
    html=`<div class="row" style="padding:6px 0">${P?ART.emblem(P.faction,P.color,30):''}<div class="grow"><b>${P?esc(P.name):'…'}</b><div class="small dim">${P&&P.net?'is deciding on their device…':G.playing?'Resolving…':'is thinking…'}</div></div></div>`; }
  else if(s.pending.length){ html=renderPending(s.pending[0]); }
  else if(s.await){ const k=s.await.kind; if(k==='action') html=renderActionMenu(ap); else if(k==='move') html=renderMove(ap); else if(k==='invade') html=renderInvade(ap); else if(k==='produce') html=renderProduce(ap); }
  b.innerHTML=html; bindSheet(); }
function renderPending(pd){ const s=G.s; let extra='';
  if(pd.kind==='pick'){ return `<p class="prompt">${esc(pd.prompt)}</p>`+pd.opts.map((o,i)=>{ const m=NT.MAN[o.val]; return `<button class="btn opt" data-opt="${i}"><div class="row">${ART.mandateArt(m,44)}<div class="grow"><b>${esc(o.label)}</b><span class="s"><b>Primary:</b> ${m.primary}</span><span class="s"><b>Secondary:</b> ${m.secondary}</span></div></div></button>`; }).join(''); }
  if(pd.kind==='vote'){ const e=NT.EDI[pd.ctx.edict]; extra=`<div class="card" style="margin-bottom:8px"><div class="disp tiny gold">${e.type.toUpperCase()}</div><b>${e.name}</b><div class="small"><b>For:</b> ${e.forT}</div>${e.againstT?`<div class="small"><b>Against:</b> ${e.againstT}</div>`:''}</div>`; }
  if(pd.kind==='combatCard'||pd.kind==='retreat'){ extra=`<div class="small dim" style="margin-bottom:6px">${s.combat?esc(NT.hexLabel(s,s.combat.hex)):''}</div>`; }
  const hasHex=pd.opts.some(o=>o.hex);
  return `<p class="prompt">${esc(pd.prompt)}</p>${extra}${hasHex?'<div class="small" style="color:var(--cyan);margin-bottom:6px">Tap a highlighted system on the map, or choose below.</div>':''}`+pd.opts.map((o,i)=>`<button class="btn opt" data-opt="${i}" ${o.color?`style="border-color:${o.color}"`:''}>${esc(o.label)}${o.sub?`<span class="s">${esc(o.sub)}</span>`:''}</button>`).join(''); }
function renderActionMenu(p){ const s=G.s; const P=s.players[p];
  if(G.mapMode==='activate'){ const k=G.actHex; let info='<p class="small" style="color:var(--cyan)">Tap the system to activate.</p>';
    if(k){ const mv=NT.movableShips(s,p,k); const yard=NT.prodCapacity(s,p,k); info=`<div class="card"><b>${esc(NT.hexLabel(s,k))}</b><div class="small dim">${mv.length} of your ships can reach · ${yard?'Shipyard: produce up to '+yard:'no production here'}</div></div>`; }
    return `<p class="prompt">Tactical Action <span class="pill">⚑ ${P.cmd.tactic} tactic</span></p>${info}<div class="row" style="margin-top:8px"><button class="btn ghost grow" data-a="cancelAct">Cancel</button><button class="btn gold grow" data-a="doAct" ${k?'':'disabled'}>Activate</button></div>`; }
  const unused=P.mand.filter(m=>!P.usedMand.includes(m)); const actCards=P.hand.filter(id=>NT.ACT[id].when==='action');
  return `<p class="prompt">Your turn, ${esc(P.name)}</p>
   <div class="grid2"><button class="btn gold" data-a="tactical" ${P.cmd.tactic<1?'disabled':''}>⚔ Tactical<span class="s tiny" style="display:block;font-weight:400">${P.cmd.tactic} tokens</span></button>
   <button class="btn" data-a="cards" ${actCards.length?'':'disabled'}>🃏 Action card<span class="s tiny dim" style="display:block;font-weight:400">${actCards.length} playable</span></button></div>
   <div class="row wrap" style="margin-top:8px">${P.mand.map(m=>{ const M=NT.MAN[m]; const used=P.usedMand.includes(m); return `<button class="btn grow" data-strat="${m}" ${used?'disabled':''} style="border-color:${M.color}"><div class="row">${ART.mandateArt(M,30)}<div style="text-align:left"><b>${M.name}</b><div class="tiny dim">${used?'used':'Strategic action'}</div></div></div></button>`; }).join('')}</div>
   ${(()=>{ const f=NT.FAC[P.faction]; if(P.legacyUsed) return ''; const ok=NT.legacyReady(s,p); return `<button class="btn" data-a="legacy" ${ok?'':'disabled'} style="width:100%;margin-top:8px;border-color:#ffe7a3"><b class="gold">✦ Legacy: ${esc(f.legacy)}</b><span class="s tiny" style="display:block;font-weight:400;color:var(--dim)">${ok?esc(f.legacyDesc):'Unlocks at '+NT.LEGACY_VP+' VP. Once per game.'}</span></button>`; })()}
   <div class="row" style="margin-top:8px"><button class="btn ghost grow" data-a="trade">🤝 Trade</button><button class="btn red grow" data-a="pass" ${unused.length?'disabled':''}>Pass</button></div>
   ${unused.length?'<div class="tiny dim" style="margin-top:6px">You must use every Mandate before passing.</div>':''}`; }

function stepper(key,val,max){ return `<div class="stepper"><button data-st="${key}" data-d="-1" ${val<=0?'disabled':''}>−</button><b>${val}</b><button data-st="${key}" data-d="1" ${val>=max?'disabled':''}>+</button></div>`; }
function moveModel(p){ const s=G.s; const k=s.await.hex; const movers=NT.movableShips(s,p,k); const origins={};
  for(const u of movers){ const o=(origins[u.hex]=origins[u.hex]||{ships:{},cargo:{}}); (o.ships[u.t]=o.ships[u.t]||[]).push(u); }
  for(const o in origins){ const cargo=s.units.filter(u=>u.o===p&&u.hex===o&&(NT.isFighter(s,u)||NT.isGround(s,u))&&(!u.pl||s.planets[u.pl].owner===p)); cargo.sort((a,b)=>(a.pl?1:0)-(b.pl?1:0)); for(const u of cargo) (origins[o].cargo[u.t]=origins[o].cargo[u.t]||[]).push(u); }
  return origins; }
function moveIds(p){ const om=moveModel(p); const ids=[]; for(const o in G.mv){ const sel=G.mv[o]; const m=om[o]; if(!m) continue; for(const t in sel){ const n=sel[t]; const pool=(m.ships[t]||m.cargo[t]||[]); for(let i=0;i<n&&i<pool.length;i++) ids.push(pool[i].id); } } return ids; }
function renderMove(p){ const s=G.s; const k=s.await.hex; const om=moveModel(p); const P=s.players[p];
  let html=`<p class="prompt">Move into ${esc(NT.hexLabel(s,k))}</p><div class="small dim">Fleet pool ${P.cmd.fleet} · already there: ${NT.fleetCount(s,p,k)}</div>`;
  if(!Object.keys(om).length) html+=`<p class="small">No ships can reach this system. You may still continue (to produce, for example).</p>`;
  for(const o in om){ const sel=G.mv[o]=G.mv[o]||{}; let cap=0; for(const t in om[o].ships) cap+=(sel[t]||0)*(NT.stat(s,p,t).cap||0); let used=0; for(const t in om[o].cargo) used+=sel[t]||0;
    html+=`<div class="card" style="margin-top:8px"><div class="row"><b class="grow">${esc(NT.hexLabel(s,o))}</b><button class="btn sm" data-all="${o}">All</button></div>`;
    for(const t in om[o].ships){ const n=om[o].ships[t].length; html+=`<div class="urow"><img src="${iconURL(t,P.color)}"><div class="grow small"><b>${NT.stat(s,p,t).name}</b> <span class="dim">×${n} · move ${NT.stat(s,p,t).move}${NT.stat(s,p,t).cap?' · cap '+NT.stat(s,p,t).cap:''}</span></div>${stepper(o+'|'+t,sel[t]||0,n)}</div>`; }
    for(const t in om[o].cargo){ const n=om[o].cargo[t].length; const cur=sel[t]||0; html+=`<div class="urow"><img src="${iconURL(t,P.color)}"><div class="grow small"><b>${U[t].name}</b> <span class="dim">×${n} (cargo)</span></div>${stepper(o+'|'+t,cur,Math.min(n,cur+cap-used))}</div>`; }
    html+=`<div class="tiny dim">Capacity used ${used}/${cap}</div></div>`; }
  const err=NT.validateMove(s,p,k,moveIds(p)); G.lastErr=err||'';
  html+=`<div class="err">${esc(G.lastErr)}</div><div class="row"><button class="btn ghost grow" data-a="moveNone">Move nothing</button><button class="btn gold grow" data-a="moveGo" ${err?'disabled':''}>Move</button></div>`;
  return html; }
function renderInvade(p){ const s=G.s; const k=s.await.hex; const P=s.players[p]; const gr=NT.groundInSpace(s,p,k); const tot={}; gr.forEach(u=>tot[u.t]=(tot[u.t]||0)+1);
  const planets=NT.invadablePlanets(s,p,k);
  if(!G.inv.init){ G.inv={init:true}; const plan=NT_AI.planInvade(s,p,k); for(const pid of planets){ G.inv[pid]={}; for(const id of (plan[pid]||[])){ const u=s.units.find(x=>x.id===id); G.inv[pid][u.t]=(G.inv[pid][u.t]||0)+1; } } }
  const usedT=t=>planets.reduce((a,pid)=>a+((G.inv[pid]||{})[t]||0),0);
  let html=`<p class="prompt">Invasion — land ground forces</p><div class="small dim">In orbit: ${Object.entries(tot).map(([t,n])=>n+' '+U[t].name).join(', ')}</div>`;
  for(const pid of planets){ const pl=s.planets[pid]; const def=s.units.filter(u=>u.pl===pid&&u.o!==p); const dc={}; def.forEach(u=>dc[u.t]=(dc[u.t]||0)+1);
    html+=`<div class="card" style="margin-top:8px"><b>${esc(pl.name)}</b> <span class="small dim">${pl.owner===null?'unclaimed':'held by '+esc(NT.pname(s,pl.owner))}</span><div class="small">Defenders: ${Object.keys(dc).length?Object.entries(dc).map(([t,n])=>n+' '+(t==='wtroop'?'Sentinels':U[t].name)).join(', '):'none'}</div>`;
    for(const t in tot){ const cur=(G.inv[pid]||{})[t]||0; html+=`<div class="urow"><img src="${iconURL(t,P.color)}"><div class="grow small">${U[t].name}</div>${stepper('inv|'+pid+'|'+t,cur,cur+tot[t]-usedT(t))}</div>`; }
    html+='</div>'; }
  html+=`<div class="row" style="margin-top:8px"><button class="btn ghost grow" data-a="invSkip">Stay in orbit</button><button class="btn gold grow" data-a="invGo">Land forces</button></div>`; return html; }
function renderProduce(p){ const s=G.s; const k=s.await.hex; const P=s.players[p]; const cap=NT.prodCapacity(s,p,k);
  const types=['troop','walker','interceptor','escort','cruiser','carrier','dread','flagship','bastion'].filter(t=>t!=='bastion'||NT.hasTech(s,p,'annihilator'));
  const {cost,count}=NT.prodCost(s,p,G.prod); const err=count?NT.validateProduce(s,p,k,G.prod):null;
  let html=`<p class="prompt">Production at ${esc(NT.hexLabel(s,k))}</p><div class="row wrap small"><span class="pill">Units ${count}/${cap}</span><span class="pill gold">Cost ${cost} / ${NT.avail(s,p,'res')} ⬢</span><button class="btn sm" data-a="prodSuggest">Suggest</button></div>`;
  for(const t of types){ const st=NT.stat(s,p,t); const per=st.per||1; const cur=G.prod[t]||0; const have=s.units.filter(u=>u.o===p&&u.t===t).length;
    const ph=ART.unitPhoto(t,P.faction);
    html+=`<div class="urow">${ph?`<img src="${ph}" style="width:52px;height:40px;object-fit:contain">`:`<img src="${iconURL(t,P.color)}">`}<div class="grow small"><b>${st.name}</b> <span class="dim">${st.cost}⬢${per>1?' for '+per:''} · ${st.cls==='ground'?'ground '+st.ground:'hit '+st.combat+(st.dice>1?'×'+st.dice:'')}${st.sustain?' · sustain':''}${st.cap?' · cap '+st.cap:''} · ${have}/${st.limit}</span></div>${stepper('prod|'+t+'|'+per,cur,99)}</div>`; }
  html+=`<div class="err">${esc(err||'')}</div><div class="row"><button class="btn ghost grow" data-a="prodSkip">Build nothing</button><button class="btn gold grow" data-a="prodGo" ${(err||!count)?'disabled':''}>Build</button></div>`; return html; }

function bindSheet(){ const b=$('#sheetBody'); const s=G.s;
  b.querySelectorAll('[data-opt]').forEach(x=>x.onclick=()=>send({type:'choose',i:+x.dataset.opt}));
  b.querySelectorAll('[data-strat]').forEach(x=>x.onclick=()=>{ const M=NT.MAN[x.dataset.strat]; const m=modal(`<div class="row">${ART.mandateArt(M,60)}<div><h3 style="margin:0">${M.name}</h3><div class="small dim">Initiative ${M.n}</div></div></div><p><b>Primary:</b> ${M.primary}</p><p class="small dim"><b>Others may follow:</b> ${M.secondary}</p><div class="row"><button class="btn ghost grow" data-close>Back</button><button class="btn gold grow" id="sgo">Play primary</button></div>`); m.querySelector('#sgo').onclick=()=>{ m.remove(); send({type:'strategic',m:M.id}); }; });
  b.querySelectorAll('[data-a]').forEach(x=>x.onclick=()=>{ const a=x.dataset.a; const p=activeLocal();
    if(a==='tactical'){ G.mapMode='activate'; G.actHex=null; render(); }
    if(a==='cancelAct'){ G.mapMode=null; render(); }
    if(a==='doAct'){ const k=G.actHex; G.actHex=null; send({type:'tactical',hex:k}); }
    if(a==='pass'){ const m=modal(`<p class="prompt">Pass for the rest of this round?</p><div class="row"><button class="btn ghost grow" data-close>No</button><button class="btn red grow" id="pgo">Pass</button></div>`); m.querySelector('#pgo').onclick=()=>{ m.remove(); send({type:'pass'}); }; }
    if(a==='cards'){ G.tab='cards'; renderTabs(); renderPage(); }
    if(a==='trade') tradeDialog();
    if(a==='legacy'){ const f=NT.FAC[s.players[p].faction]; const m=modal(`<div class="disp gold small">LEGACY · ONCE PER GAME</div><h3>${esc(f.legacy)}</h3><p>${esc(f.legacyDesc)}</p><p class="small dim">This uses your action for the turn.</p><div class="row"><button class="btn ghost grow" data-close>Not yet</button><button class="btn gold grow" id="lgo">Unleash</button></div>`); m.querySelector('#lgo').onclick=()=>{ m.remove(); send({type:'legacy'}); }; }
    if(a==='moveNone'){ send({type:'move',ids:[]}); }
    if(a==='moveGo'){ send({type:'move',ids:moveIds(p)}); }
    if(a==='invSkip'){ send({type:'skip'}); }
    if(a==='invGo'){ const k=s.await.hex; const gr=NT.groundInSpace(s,p,k); const taken=new Set(); const alloc={};
      for(const pid in G.inv){ if(pid==='init') continue; alloc[pid]=[]; for(const t in G.inv[pid]){ let n=G.inv[pid][t]; for(const u of gr){ if(n<=0) break; if(u.t===t&&!taken.has(u.id)){ taken.add(u.id); alloc[pid].push(u.id); n--; } } } }
      send({type:'invade',alloc}); }
    if(a==='prodSkip') send({type:'skip'});
    if(a==='prodGo') send({type:'produce',items:Object.fromEntries(Object.entries(G.prod).filter(([t,n])=>n>0))});
    if(a==='prodSuggest'){ G.prod=NT_AI.planProduce(s,p,s.await.hex); renderSheet(); }
  });
  b.querySelectorAll('[data-all]').forEach(x=>x.onclick=()=>{ const o=x.dataset.all; const p=activeLocal(); const om=moveModel(p); for(const k in G.mv) if(k!==o) for(const t in G.mv[k]) if(om[k]&&om[k].ships[t]) {} const sel=G.mv[o]={}; let cap=0;
    let room=s.players[p].cmd.fleet-NT.fleetCount(s,p,s.await.hex); for(const k in G.mv){ if(k===o) continue; for(const t in G.mv[k]) if(om[k]&&om[k].ships[t]) room-=G.mv[k][t]; }
    const order=Object.keys(om[o].ships).sort((a,b)=>(NT.stat(s,p,b).cap||0)-(NT.stat(s,p,a).cap||0)||(NT.stat(s,p,b).cost||0)-(NT.stat(s,p,a).cost||0));
    for(const t of order){ const n=Math.max(0,Math.min(om[o].ships[t].length,room)); sel[t]=n; room-=n; cap+=n*(NT.stat(s,p,t).cap||0);} const selIds=new Set(); for(const t in sel){ (om[o].ships[t]||[]).slice(0,sel[t]).forEach(u=>selIds.add(u.id)); }
    const spaceCargo=s.units.filter(u=>u.o===p&&u.hex===o&&!u.pl&&(NT.isFighter(s,u)||NT.isGround(s,u)));
    let must=Math.max(0,spaceCargo.length-(NT.capacityIn(s,p,o,selIds)+NT.yardFighterBonus(s,p,o)));
    const fF=(om[o].cargo.interceptor||[]).length; const takeF=Math.min(cap,must,fF); sel.interceptor=takeF; cap-=takeF; must-=takeF;
    for(const t of ['troop','walker']){ if(!om[o].cargo[t]) continue; const n=Math.min(cap,om[o].cargo[t].length-(t==='troop'&&o===s.players[p].home?1:0)); sel[t]=Math.max(0,n); cap-=sel[t]; }
    if(fF>takeF){ const n=Math.min(cap,fF-takeF); sel.interceptor+=n; cap-=n; }
    renderSheet(); });
  b.querySelectorAll('[data-st]').forEach(x=>x.onclick=()=>{ const key=x.dataset.st, d=+x.dataset.d; const parts=key.split('|');
    if(parts[0]==='inv'){ const [_,pid,t]=parts; G.inv[pid]=G.inv[pid]||{}; G.inv[pid][t]=Math.max(0,(G.inv[pid][t]||0)+d); }
    else if(parts[0]==='prod'){ const [_,t,per]=parts; G.prod[t]=Math.max(0,(G.prod[t]||0)+d*(+per)); }
    else { const [o,t]=parts; G.mv[o][t]=Math.max(0,(G.mv[o][t]||0)+d); }
    renderSheet(); });
}
function tradeDialog(){ const s=G.s; const p=me(); const P=s.players[p];
  const others=s.players.filter(o=>o.i!==p);
  const m=modal(`<h3 style="margin-top:0">Trade</h3><div class="small dim">You have 💰 ${P.tg} trade goods and 📦 ${P.comm} commodities. Commodities you give become trade goods for the receiver.</div>
   ${others.map(o=>`<div class="card" style="margin-top:8px"><div class="row"><b style="color:${o.color}" class="grow">${esc(o.name)}</b><span class="small dim">💰${o.tg} 📦${o.comm}${o.ai?' · AI':''}</span></div>
     <div class="row" style="margin-top:6px"><button class="btn sm grow" data-pact="${o.i}">Trade Pact (swap commodities)</button></div>
     <div class="row" style="margin-top:6px"><button class="btn sm" data-give="${o.i}" data-k="tg">Give 1 💰</button><button class="btn sm" data-give="${o.i}" data-k="comm">Give 1 📦</button></div></div>`).join('')}
   <button class="btn gold" data-close style="width:100%;margin-top:10px">Done</button>`);
  m.querySelectorAll('[data-pact]').forEach(b=>b.onclick=()=>{ tradeSend({type:'trade',to:+b.dataset.pact,pact:true}); m.remove(); });
  m.querySelectorAll('[data-give]').forEach(b=>b.onclick=()=>{ const a={type:'trade',to:+b.dataset.give}; a[b.dataset.k]=1; tradeSend(a); m.remove(); tradeDialog(); }); }
function tradeSend(a){ if(G.mode==='guest'){ NET.guest.send({t:'act',a}); return; } const err=NT.act(G.s,me(),a); if(err) toast(esc(err)); else afterUpdate(); }

// ---------- PAGES ----------
const TABS=[['map','Map','<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15" stroke="currentColor" fill="none" stroke-width="1.8"/>'],['empire','Empire','<circle cx="12" cy="12" r="8" stroke="currentColor" fill="none" stroke-width="1.8"/><path d="M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16" stroke="currentColor" fill="none" stroke-width="1.5"/>'],['cards','Cards','<rect x="4" y="5" width="11" height="15" rx="2" stroke="currentColor" fill="none" stroke-width="1.8"/><rect x="9" y="3" width="11" height="15" rx="2" stroke="currentColor" fill="none" stroke-width="1.8"/>'],['galaxy','Rulers','<path d="M12 3l2.6 5.6 6 .7-4.5 4 1.3 6L12 16.4 6.6 19.3l1.3-6-4.5-4 6-.7z" stroke="currentColor" fill="none" stroke-width="1.8"/>'],['log','Log','<path d="M5 5h14M5 10h14M5 15h10M5 20h7" stroke="currentColor" stroke-width="1.8"/>'],['codex','Codex','<path d="M4 4h7a3 3 0 013 3v13a2 2 0 00-2-2H4zM20 4h-5a3 3 0 00-3 3" stroke="currentColor" fill="none" stroke-width="1.8"/>']];
function renderTabs(){ $('#tabs').innerHTML=TABS.map(([id,l,ic])=>`<button class="${G.tab===id?'on':''}" data-tab="${id}"><svg viewBox="0 0 24 24">${ic}</svg>${l}</button>`).join('');
  $('#tabs').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{ G.tab=b.dataset.tab; renderTabs(); $('#page').classList.toggle('on',G.tab!=='map'); renderPage(); }); $('#page').classList.toggle('on',G.tab!=='map'); }
function renderPage(){ const s=G.s; if(G.tab==='map') return; const pg=$('#page'); const p=me(); const P=s.players[p]; let title='', body='';
  if(G.tab==='empire'){ title='Empire';
    const pls=NT.ownedPlanets(s,p);
    const tech=['G','B','R','Y'].map(c=>`<div class="col" style="gap:5px"><div class="disp tiny" style="color:${D.COLORS[c]}">${D.COLOR_NAMES[c].toUpperCase()}</div>${D.TECHS.filter(t=>t.c===c&&(!t.faction||t.faction===P.faction)).map(t=>{ const own=P.techs.includes(t.id); const can=!own&&NT.researchable(s,p).some(x=>x.id===t.id);
      return `<div class="tech ${own?'own':''} ${can?'can':''}" style="color:${own?D.COLORS[c]:'inherit'}"><b>${t.faction?'✦ ':''}${t.name}${t.unit?' ◆':''}</b><div class="tiny" style="color:var(--dim)">${t.desc}</div><div class="tiny" style="color:var(--dim)">${Object.keys(t.req).length?'Needs '+Object.entries(t.req).map(([cc,n])=>`<span style="color:${D.COLORS[cc]}">${n}${cc}</span>`).join(' '):'No prerequisites'}</div></div>`; }).join('')}</div>`).join('');
    const uc={}; s.units.filter(u=>u.o===p).forEach(u=>uc[u.t]=(uc[u.t]||0)+1);
    body=`<div class="card"><div class="row">${ART.emblem(P.faction,P.color,60)}<div><h3 style="margin:0;color:${P.color}">${NT.FAC[P.faction].name}</h3><div class="tiny dim">${NT.FAC[P.faction].role} · Legacy ${P.legacyUsed?'used':NT.legacyReady(s,p)?'<b class="gold">ready</b>':'at '+NT.LEGACY_VP+' VP'}</div><button class="btn sm" id="myDossier" style="margin-top:6px">Species dossier</button></div></div>
      ${(()=>{ const f=NT.FAC[P.faction]; return [[f.ability,f.abilityDesc,f.color],[f.ability2,f.ability2Desc,f.color],[f.weakness,f.weaknessDesc,'#ff8a80']].map(([n,d,c])=>`<div class="small" style="margin-top:6px;border-left:3px solid ${c};padding-left:8px"><b>${esc(n)}</b> — <span class="dim">${esc(d)}</span></div>`).join(''); })()}
      <div class="row wrap" style="margin-top:8px"><span class="pill">⚑ Tactic ${P.cmd.tactic}</span><span class="pill">Fleet ${P.cmd.fleet}</span><span class="pill">Strategy ${P.cmd.strat}</span><span class="pill">💰 ${P.tg}</span><span class="pill">📦 ${P.comm}/${NT.commValue(s,p)}</span><span class="pill">Relics ${P.frags}</span></div></div>
      <div class="disp small gold">FORCES</div><div class="side">${Object.entries(uc).map(([t,n])=>`<span class="row" style="gap:2px"><img src="${iconURL(t,P.color)}"><b class="small">${n}</b></span>`).join('')}</div>
      <div class="disp small gold">PLANETS (${pls.length})</div>${pls.map(pl=>`<div class="urow"><span class="grow"><b>${esc(pl.name)}</b> ${pl.exh?'<span class="pill">exhausted</span>':''}</span><span class="small gold">⬢${NT.planetRes(s,pl.id)}</span><span class="small" style="color:#9fd0ff">✦${pl.inf}</span>${pl.spec?`<span style="color:${D.COLORS[pl.spec]}">●</span>`:''}</div>`).join('')}
      <div class="disp small gold" style="margin-top:8px">TECHNOLOGY</div><div class="tiny dim">Bright border = owned · dashed = can research now</div><div class="grid2" style="grid-template-columns:1fr 1fr 1fr 1fr;gap:5px;font-size:11px">${tech}</div>`; }
  if(G.tab==='cards'){ title='Cards & Objectives'; const ap=activeLocal(); const canPlay=ap===p&&s.await&&s.await.kind==='action'&&!s.pending.length;
    body=`${ART.asset('bg_action')?`<div style="height:110px;border-radius:14px;background:linear-gradient(0deg,#05070f,transparent 70%),url(${ART.asset('bg_action')}) center/cover"></div>`:''}<div class="disp small gold">ACTION CARDS (${P.hand.length})</div>${P.hand.length?P.hand.map(id=>{ const c=NT.ACT[id]; return `<div class="card" style="margin-bottom:6px"><div class="row"><b class="grow">${c.name}</b><span class="pill">${c.when==='action'?'Action':c.when==='combat'?'Combat':c.when==='hit'?'Reaction':'Council'}</span></div><div class="small dim">${c.text}</div>${c.when==='action'?`<button class="btn sm gold" data-play="${id}" ${canPlay?'':'disabled'} style="margin-top:6px">Play (uses your action)</button>`:''}</div>`; }).join(''):'<p class="dim small">No cards.</p>'}
      <div class="disp small gold">SECRET OBJECTIVES</div>${P.secrets.map(id=>{ const o=NT.SEC[id]; const met=NT.secretMet(s,p,id); return `<div class="objc" style="border-color:#c28bff"><b>${o.name}</b> ${met?'<span class="pill" style="color:#4fd07a">✓ ready</span>':''}<div class="small dim">${o.text}</div></div>`; }).join('')||'<p class="dim small">None.</p>'}
      ${P.scored.length?`<div class="disp small gold">SCORED SECRETS</div>${P.scored.map(id=>`<div class="objc"><b>${NT.SEC[id].name}</b></div>`).join('')}`:''}
      <div class="disp small gold">PUBLIC OBJECTIVES</div>${objList(p)}`; }
  if(G.tab==='galaxy'){ title='Rulers of the Galaxy';
    body=s.players.map(o=>`<div class="card" style="margin-bottom:8px;border-color:${o.i===s.speaker?'var(--gold)':'var(--line)'}"><div class="row"><div data-ruler="${o.i}" style="cursor:pointer">${ART.portrait(NT.FAC[o.faction],40)}</div><div class="grow"><b style="color:${o.color}">${esc(o.name)}</b> ${o.i===s.speaker?'<span class="pill gold">Speaker</span>':''} ${o.passed?'<span class="pill">passed</span>':''} ${o.ai?'<span class="pill">AI</span>':o.net?'<span class="pill">LAN</span>':''}<div class="tiny dim">${NT.FAC[o.faction].name}</div></div><b class="gold disp">${o.vp}</b></div>
      <div class="bar" style="margin:6px 0"><i style="width:${Math.min(100,o.vp/s.cfg.vpGoal*100)}%"></i></div>
      <div class="row wrap small"><span class="pill">🪐 ${NT.ownedPlanets(s,o.i).length}</span><span class="pill">🧪 ${o.techs.length}</span><span class="pill">💰 ${o.tg}</span><span class="pill">🃏 ${o.hand.length}</span><span class="pill">🔒 ${o.secrets.length}</span><span class="pill">⚑ ${o.cmd.tactic}/${o.cmd.fleet}/${o.cmd.strat}</span><span class="pill">✦ Legacy ${o.legacyUsed?'spent':'unused'}</span></div>
      <div class="row wrap" style="margin-top:6px">${o.mand.map(m=>`<div class="mandcard ${o.usedMand.includes(m)?'used':''}">${ART.mandateArt(NT.MAN[m],36)}${NT.MAN[m].name}</div>`).join('')}</div></div>`).join('')
      + `<div class="disp small gold">LAWS IN FORCE</div>${s.laws.length?s.laws.map(l=>`<div class="objc"><b>${NT.EDI[l].name}</b><div class="small dim">${NT.EDI[l].forT}</div></div>`).join(''):'<p class="small dim">None yet. The Council convenes after Aurelion falls.</p>'}
      <div class="disp small gold">MANDATES</div><div class="row wrap">${D.MANDATES.map(m=>{ const st=s.mandates[m.id]; return `<div class="mandcard ${st.used?'used':''}">${ART.mandateArt(m,40)}<b>${m.name}</b><span class="dim">${st.owner!==null?esc(NT.pname(s,st.owner)):st.bonus?'+'+st.bonus+' TG':'—'}</span></div>`; }).join('')}</div>
      <div class="disp small gold" style="margin-top:10px">SETTINGS</div><label class="row small"><input type="checkbox" id="setAIB" ${G.settings.aiBattles?'checked':''}> Show battles between other rulers</label>
      ${G.has3D?`<label class="row small" style="margin-top:6px"><input type="checkbox" id="set3D" ${G.settings.board3d!==false?'checked':''}> 3D holo-table board (off = flat 2D map)</label>
      <label class="row small" style="margin-top:6px"><input type="checkbox" id="setSpin" ${G.settings.spin!==false?'checked':''}> Slowly turn the table when idle</label>`:''}
      <div class="row" style="margin-top:10px"><button class="btn red sm" id="quitBtn">Quit to menu</button></div>`; }
  if(G.tab==='log'){ title='Chronicle'; body=s.log.slice().reverse().map(l=>`<div class="small" style="padding:4px 0;border-bottom:1px solid #ffffff0a;${l.p!=null&&l.p>=0?`border-left:3px solid ${s.players[l.p].color};padding-left:6px`:''}"><span class="dim tiny">R${l.r}</span> ${esc(l.t)}</div>`).join(''); }
  if(G.tab==='codex'){ title='Codex'; body=codexHTML(); }
  pg.innerHTML=`<div class="top"><h2>${title}</h2><button class="btn sm ghost" id="pgClose">✕</button></div><div class="body">${body}</div>`;
  pg.querySelector('#pgClose').onclick=()=>{ G.tab='map'; renderTabs(); };
  pg.querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>{ G.tab='map'; renderTabs(); send({type:'card',id:b.dataset.play}); });
  const sa=pg.querySelector('#setAIB'); if(sa) sa.onchange=()=>{ G.settings.aiBattles=sa.checked; try{localStorage.setItem('nt_settings',JSON.stringify(G.settings));}catch(e){} };
  const s3=pg.querySelector('#set3D'); if(s3) s3.onchange=()=>{ G.settings.board3d=s3.checked; try{localStorage.setItem('nt_settings',JSON.stringify(G.settings));}catch(e){} applyBoardMode(); };
  const sp=pg.querySelector('#setSpin'); if(sp) sp.onchange=()=>{ G.settings.spin=sp.checked; try{localStorage.setItem('nt_settings',JSON.stringify(G.settings));}catch(e){} };
  const q=pg.querySelector('#quitBtn'); if(q) q.onclick=()=>location.reload();
  const md2=pg.querySelector('#myDossier'); if(md2) md2.onclick=()=>dossier(NT.FAC[P.faction]);
  pg.querySelectorAll('[data-ruler]').forEach(b=>b.onclick=()=>dossier(NT.FAC[s.players[+b.dataset.ruler].faction]));
}
function objList(p){ const s=G.s; return s.objectives.map(o=>{ const O=NT.OBJ[o.id]; const met=p!=null&&!o.by.includes(p)&&NT.objMet(s,p,o.id);
  return `<div class="objc ${o.stage===2?'s2':''}"><div class="row"><b class="grow">${O.name}</b><span class="pill gold">${O.vp} VP</span></div><div class="small dim">${O.text}</div><div class="row wrap" style="margin-top:4px">${o.by.map(b=>`<span class="pill" style="color:${s.players[b].color}">✓ ${esc(s.players[b].name)}</span>`).join('')}${met?'<span class="pill" style="color:#4fd07a">you qualify</span>':''}</div></div>`; }).join(''); }

// ---------- CODEX ----------
document.addEventListener('click',e=>{ const c=e.target.closest('[data-cdx]'); if(c) dossier(NT.FAC[c.dataset.cdx]); if(e.target.closest('[data-deck]')) speciesBrowser(null); });
function codexHTML(){ return (ART.asset('bg_galaxy')?`<div style="height:140px;border-radius:14px;margin-bottom:10px;background:linear-gradient(0deg,#05070f,transparent 60%),url(${ART.asset('bg_galaxy')}) center/cover"></div>`:'')+CODEX.map(c=>{ let body=c.body;
  if(body==='__MANDATES__') body=D.MANDATES.map(m=>`<div class="row" style="align-items:flex-start;margin-bottom:10px">${ART.mandateArt(m,52)}<div><b style="color:${m.color}">${m.n}. ${m.name}</b><div class="small"><b>Primary:</b> ${m.primary}</div><div class="small dim"><b>Secondary:</b> ${m.secondary}</div></div></div>`).join('');
  if(body==='__UNITS__') body=`<table class="ut"><tr><th>Unit</th><th>Cost</th><th>Hit</th><th>Move</th><th>Cap</th></tr>${['interceptor','escort','cruiser','carrier','dread','bastion','flagship','troop','walker','shipyard','bulwark'].map(t=>{ const u=U[t]; const ph=ART.unitPhoto(t); return `<tr><td><div class="row">${ph?`<img src="${ph}" style="width:56px;height:42px;object-fit:contain">`:`<img src="${iconURL(t,'#9fb4ff')}" style="width:30px;height:30px">`}<b>${u.name}</b></div></td><td>${u.cost!=null?u.cost+(u.per>1?'/'+u.per:''):'—'}</td><td>${u.combat?u.combat+(u.dice>1?'×'+u.dice:''):u.ground?u.ground+' (gnd)':u.cannon?'cannon '+u.cannon[0]:'—'}</td><td>${u.move!=null?u.move:'—'}</td><td>${u.cap||'—'}</td></tr><tr><td colspan="5" class="tiny dim" style="text-align:left">${u.desc}${u.sustain?' <b>Sustain Damage.</b>':''}${u.flak?` Flak ${u.flak[0]}×${u.flak[1]}.`:''}${u.bombard?` Bombard ${u.bombard[0]}×${u.bombard[1]}.`:''}</td></tr>`; }).join('')}</table>`;
  if(body==='__FACTIONS__') body=`<p class="small">Sixteen species contend for the Throne. Each has two abilities, a weakness, a unique species technology, a flagship and a once-per-game Legacy power. Tap one for its full dossier.</p><button class="btn gold" data-deck style="width:100%;margin-bottom:10px">Flip through the species cards</button>`+D.FACTIONS.map(f=>`<div class="card" data-cdx="${f.id}" style="margin-bottom:8px;cursor:pointer"><div class="row">${ART.portrait(f,54)}<div class="grow"><b style="color:${f.color}">${f.name}</b><div class="tiny dim">${f.role} · ${stars(f.difficulty)}</div><div class="small" style="font-style:italic">${esc(f.tagline)}</div></div></div></div>`).join('');
  if(body==='__GALAXY__') body=D.LORE.galaxy.map(p=>`<p>${md(p)}</p>`).join('');
  if(body==='__TECHS__') body=D.TECHS.map(t=>`<div class="small" style="margin-bottom:6px"><b style="color:${D.COLORS[t.c]}">${t.name}${t.unit?' ◆':''}</b> <span class="tiny dim">${Object.keys(t.req).length?Object.entries(t.req).map(([c,n])=>n+c).join(' '):'—'}</span><div class="dim">${t.desc}</div></div>`).join('');
  if(body==='__OBJS__') body='<h4>Stage I (1 VP)</h4>'+D.OBJ1.map(o=>`<div class="small"><b>${o.name}</b>: ${o.text}</div>`).join('')+'<h4>Stage II (2 VP)</h4>'+D.OBJ2.map(o=>`<div class="small"><b>${o.name}</b>: ${o.text}</div>`).join('')+'<h4>Secret (1 VP)</h4>'+D.SECRETS.map(o=>`<div class="small"><b>${o.name}</b>: ${o.text}</div>`).join('');
  if(body==='__CARDS__') body='<h4>Action cards</h4>'+D.ACTIONS.map(a=>`<div class="small"><b>${a.name}</b> ×${a.n}: ${a.text}</div>`).join('')+'<h4>Council edicts</h4>'+D.EDICTS.map(e=>`<div class="small"><b>${e.name}</b> (${e.type}) — For: ${e.forT}${e.againstT?' · Against: '+e.againstT:''}</div>`).join('')+'<h4>Discoveries</h4>'+D.DISCOVERIES.map(d=>`<div class="small"><b>${d.name}</b> ×${d.n}: ${d.text}</div>`).join('');
  return `<details><summary>${c.title}</summary><div>${body}</div></details>`; }).join(''); }

// ---------- LAN ----------
function openHostLobby(){ if(!NET.supported()){ toast('This browser does not support WebRTC'); return; }
  G.mode='host'; show('lobby'); NET.host.onChange=renderLobby; NET.host.onMsg=onHostMsg; renderLobby(); }
function renderLobby(){ const b=$('#lobbyBody'); const pl=G.pendingPlayers; if(!pl) return;
  const lanSeats=pl.map((p,i)=>p.net?i:-1).filter(i=>i>=0); const all=lanSeats.every(i=>NET.host.connected(i));
  b.innerHTML=`<div class="small dim">Each LAN seat needs one invite. Send the invite to the player (Share or copy). They paste it in <b>Join LAN game</b> and send you back a reply code.</div>`+
   pl.map((p,i)=>{ const f=NT.FAC[p.faction]; if(!p.net) return `<div class="card row">${ART.emblem(f.id,f.color,36)}<b class="grow">${esc(p.name)}</b><span class="pill">${p.ai?'AI':'This device'}</span></div>`;
     const peer=NET.host.peers[i]; const ok=NET.host.connected(i);
     return `<div class="card col">${'<div class="row">'+ART.emblem(f.id,f.color,36)}<b class="grow">${esc(peer&&peer.name||p.name)} <span class="small dim">seat ${i+1}</span></b><span class="pill" style="color:${ok?'#4fd07a':'#ffcf6a'}">${ok?'● Connected':peer?'waiting for reply':'not invited'}</span></div>
       ${ok?'':`<button class="btn sm" data-inv="${i}">${peer?'New invite':'Create invite'}</button>${peer&&peer.code?`<textarea readonly id="code${i}">${peer.code}</textarea><div class="row"><button class="btn sm grow" data-copy="code${i}">Copy</button><button class="btn sm grow" data-share="code${i}">Share</button><button class="btn sm grow" data-qr="code${i}">QR</button></div><textarea id="rep${i}" placeholder="Paste the player's reply code here"></textarea><button class="btn sm gold" data-acc="${i}">Connect</button>`:''}`}</div>`; }).join('')+
   `<button class="btn gold" id="lobbyStart" ${all?'':'disabled'}>Start game</button><button class="btn ghost" id="lobbyLocal">Start anyway (LAN seats become pass & play)</button>`;
  b.querySelectorAll('[data-inv]').forEach(x=>x.onclick=async()=>{ const i=+x.dataset.inv; x.disabled=true; x.textContent='Creating…'; try{ const code=await NET.host.invite(i,{id:'nt'}); NET.host.peers[i].code=code; }catch(e){ toast('Invite failed: '+esc(e.message)); } renderLobby(); });
  b.querySelectorAll('[data-acc]').forEach(x=>x.onclick=async()=>{ const i=+x.dataset.acc; try{ await NET.host.accept(i,$('#rep'+i).value); toast('Connecting…'); }catch(e){ toast('Bad reply code: '+esc(e.message)); } });
  bindCodeButtons(b);
  $('#lobbyStart').onclick=()=>{ startHosted(); };
  $('#lobbyLocal').onclick=()=>{ G.pendingPlayers.forEach(p=>p.net=false); G.mode='local'; newLocalGame(G.pendingPlayers,'local'); };
}
function bindCodeButtons(b){ b.querySelectorAll('[data-copy]').forEach(x=>x.onclick=()=>{ const t=$('#'+x.dataset.copy); t.select(); try{ navigator.clipboard.writeText(t.value); }catch(e){ document.execCommand('copy'); } toast('Copied'); });
  b.querySelectorAll('[data-share]').forEach(x=>x.onclick=()=>{ const v=$('#'+x.dataset.share).value; if(navigator.share) navigator.share({title:'Aurelion',text:v}).catch(()=>{}); else { navigator.clipboard&&navigator.clipboard.writeText(v); toast('Copied (sharing not available)'); } });
  b.querySelectorAll('[data-qr]').forEach(x=>x.onclick=()=>showQR($('#'+x.dataset.qr).value)); }
function showQR(text){ const m=modal(`<div id="qrbox" style="background:#fff;padding:12px;border-radius:12px;display:flex;justify-content:center"></div><p class="small dim">Scan with the other phone's camera, then paste the text into Join LAN game.</p><button class="btn gold" data-close style="width:100%">Close</button>`);
  const go=()=>{ try{ new QRCode(m.querySelector('#qrbox'),{text,width:280,height:280,correctLevel:QRCode.CorrectLevel.L}); }catch(e){ m.querySelector('#qrbox').textContent='Code too long for QR — use Share/Copy.'; } };
  if(window.QRCode) go(); else { const sc=document.createElement('script'); sc.src='https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; sc.onload=go; sc.onerror=()=>{ m.querySelector('#qrbox').textContent='QR library unavailable offline — use Share/Copy.'; }; document.head.appendChild(sc); } }
function startHosted(){ const pl=G.pendingPlayers; pl.forEach((p,i)=>{ const peer=NET.host.peers[i]; if(p.net&&peer&&peer.name) p.name=peer.name; });
  const s=NT.newGame({players:pl, vpGoal:setup.vp, seed:(Math.random()*1e9)|0}); G.s=s; G.mode='host'; G.seenSeq=0; centerView(); show('game');
  pl.forEach((p,i)=>{ if(p.net) NET.host.send(i,{t:'start',seat:i}); }); NT.start(s); afterUpdate(); }
function onHostMsg(seat,m){ if(m.t==='act'&&G.s){ const err=NT.act(G.s,seat,m.a); if(err) NET.host.send(seat,{t:'err',msg:err}); afterUpdate(); }
  if(m.t==='hello?'&&G.s) NET.host.send(seat,{t:'state',s:G.s}); }
// guest
function openJoin(){ show('join'); const b=$('#joinBody');
  b.innerHTML=`<div class="card col"><label class="small">Your name</label><input class="txt" id="jname" maxlength="14" placeholder="Commander"><label class="small">Invite code from the host</label><textarea id="jinv" placeholder="Paste the NT… invite code"></textarea><button class="btn gold" id="jgo">Generate reply</button></div><div id="jrep"></div>
   <div class="small dim">Both devices must be on the same Wi-Fi network. Keep this screen open until the host starts.</div>`;
  $('#jgo').onclick=async()=>{ if(!NET.supported()){ toast('WebRTC not supported here'); return; } $('#jgo').disabled=true; $('#jgo').textContent='Working…';
    try{ const code=await NET.guest.join($('#jinv').value,$('#jname').value||'Guest'); G.mode='guest'; G.seat=NET.guest.seat;
      $('#jrep').innerHTML=`<div class="card col"><b>Send this reply to the host:</b><textarea readonly id="jcode">${code}</textarea><div class="row"><button class="btn sm grow" data-copy="jcode">Copy</button><button class="btn sm grow" data-share="jcode">Share</button><button class="btn sm grow" data-qr="jcode">QR</button></div><div id="jstat" class="small dim">Waiting for the host to connect…</div></div>`; bindCodeButtons($('#jrep'));
      NET.guest.onChange=()=>{ const st=$('#jstat'); if(st) st.innerHTML=NET.guest.open?'<b style="color:#4fd07a">● Connected!</b> Waiting for the host to start the game…':'Disconnected.'; if(!NET.guest.open&&G.screen==='game') toast('⚠ Lost connection to host',true); };
      NET.guest.onMsg=m=>{ if(m.t==='state'){ const first=!G.s; G.s=m.s; if(first){ G.seenSeq=Math.max(0,G.s.evSeq-3); centerView(); show('game'); renderTabs(); } for(const e of G.s.events){ if(e.seq>G.seenSeq){ G.evq.push(e); G.seenSeq=e.seq; } } playEvents(); render(); }
        if(m.t==='err') toast('⚠ '+esc(m.msg)); if(m.t==='start'){ G.seat=m.seat; } };
    }catch(e){ toast('Could not read invite: '+esc(e.message)); $('#jgo').disabled=false; $('#jgo').textContent='Generate reply'; } }; }

window.NTUI={tapHex,render,send,battleView,show,centerView,selectable:()=>G.s?selectableHexes():[],mapCenter};
// ---------- BOOT ----------
window.addEventListener('load',()=>{
  mapCanvas=$('#map'); mctx=mapCanvas.getContext('2d'); dpr=Math.min(2,window.devicePixelRatio||1); initMapInput(); requestAnimationFrame(mapLoop);
  ART.preload(['planet_forge','planet_verdant','planet_harmonic','planet_barren','planet_throne','anom_debris','anom_veil','anom_collapsar','anom_pulsar','gate_sigma','gate_tau','bg_title']);
  if(ART.asset('icon')){ const lg=document.querySelector('#title .logo'); lg.insertAdjacentHTML('afterbegin',`<img src="${ART.asset('icon')}" style="width:92px;height:92px;border-radius:22px;box-shadow:0 8px 30px #000a;margin-bottom:10px">`); }
  if(ART.asset('bg_warroom')){ const st=document.querySelector('#setup'); st.style.background=`linear-gradient(180deg,#04050d55,#04050d 300px),url(${ART.asset('bg_warroom')}) top/100% auto no-repeat #04050d`; }
  try{ if(BOARD3D.supported()){ BOARD3D.init($('#map3d')); G.has3D=true; BOARD3D.reset(); } }catch(e){ console.warn('3D board unavailable',e); G.has3D=false; }
  applyBoardMode();
  initSeats(); show('title'); renderTabs();
  $('#btnNew').onclick=()=>{ show('setup'); renderSetup(); };
  $('#btnContinue').onclick=loadSave;
  $('#btnJoin').onclick=openJoin;
  $('#btnCodex').onclick=()=>{ show('codexScr'); $('#codexBody').innerHTML=codexHTML(); };
  document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>show('title'));
  $('#btnStart').onclick=startFromSetup;
  $('#sheet .grab').onclick=()=>$('#sheet').classList.toggle('min');
  $('#btnRecenter').onclick=()=>{ centerView(); if(use3D()) BOARD3D.reset(); };
  $('#ctl3d').addEventListener('click',e=>{ const b=e.target.closest('[data-c]'); if(!b) return; const c=b.dataset.c;
    if(c==='rl') BOARD3D.rotateBy(-Math.PI/6); if(c==='rr') BOARD3D.rotateBy(Math.PI/6); if(c==='tu') BOARD3D.tiltBy(0.15); if(c==='td') BOARD3D.tiltBy(-0.15); if(c==='zi') BOARD3D.zoomBy(0.8); if(c==='zo') BOARD3D.zoomBy(1.25); });
  window.addEventListener('resize',()=>{ if(G.screen==='title') titleAnim(); if(G.screen==='game' && G.orient!==isLand()) centerView(); });
});
})();
