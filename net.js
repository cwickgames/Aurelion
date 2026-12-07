// ================= AURELION — LAN multiplayer (WebRTC, serverless) =================
// The host's device runs the game. Each guest connects with a one-time invite code and replies with an answer code.
// On the same Wi-Fi, WebRTC connects directly device-to-device (no internet server needed once codes are exchanged).
const NET = (function(){
const ICE = [{urls:'stun:stun.l.google.com:19302'}]; // optional; LAN host candidates work without it
async function pack(obj){ const txt=JSON.stringify(obj);
  try{ if(typeof CompressionStream!=='undefined'){ const cs=new Blob([txt]).stream().pipeThrough(new CompressionStream('deflate-raw')); const buf=new Uint8Array(await new Response(cs).arrayBuffer());
      let bin=''; buf.forEach(b=>bin+=String.fromCharCode(b)); return 'NT1'+btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); } }catch(e){}
  return 'NT0'+btoa(unescape(encodeURIComponent(txt))); }
async function unpack(code){ code=(code||'').trim().replace(/\s+/g,'');
  if(code.startsWith('NT1')){ let b=code.slice(3).replace(/-/g,'+').replace(/_/g,'/'); while(b.length%4) b+='=';
    const bin=atob(b); const buf=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) buf[i]=bin.charCodeAt(i);
    const ds=new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return JSON.parse(await new Response(ds).text()); }
  if(code.startsWith('NT0')) return JSON.parse(decodeURIComponent(escape(atob(code.slice(3)))));
  throw new Error('Not an Aurelion code'); }
function waitIce(pc){ return new Promise(res=>{ if(pc.iceGatheringState==='complete') return res(); const t=setTimeout(res,4000);
  pc.addEventListener('icegatheringstatechange',()=>{ if(pc.iceGatheringState==='complete'){ clearTimeout(t); res(); } }); }); }
function supported(){ return typeof RTCPeerConnection!=='undefined'; }

// ---- HOST ----
const host = { peers:{}, onMsg:null, onChange:null };
host.invite = async function(seat, lobbyInfo){
  const pc=new RTCPeerConnection({iceServers:ICE}); const ch=pc.createDataChannel('nt',{ordered:true});
  const peer={seat,pc,ch,open:false,name:null}; host.peers[seat]=peer;
  ch.onopen=()=>{ peer.open=true; host.onChange&&host.onChange(); ch.send(JSON.stringify({t:'hello',seat,lobby:lobbyInfo})); };
  ch.onclose=()=>{ peer.open=false; host.onChange&&host.onChange(); };
  ch.onmessage=e=>{ let m; try{ m=JSON.parse(e.data);}catch(x){return;} if(m.t==='name'){ peer.name=m.name; host.onChange&&host.onChange(); } host.onMsg&&host.onMsg(seat,m); };
  await pc.setLocalDescription(await pc.createOffer()); await waitIce(pc);
  return pack({o:pc.localDescription.sdp, seat, g:lobbyInfo&&lobbyInfo.id});
};
host.accept = async function(seat, code){ const d=await unpack(code); const peer=host.peers[seat]; if(!peer) throw new Error('No invite for that seat');
  await peer.pc.setRemoteDescription({type:'answer',sdp:d.a}); };
host.send = function(seat,msg){ const p=host.peers[seat]; if(p&&p.open) try{ p.ch.send(typeof msg==='string'?msg:JSON.stringify(msg)); }catch(e){} };
host.broadcast = function(msg){ const txt=JSON.stringify(msg); for(const k in host.peers) host.send(+k,txt); };
host.connected = function(seat){ return !!(host.peers[seat]&&host.peers[seat].open); };

// ---- GUEST ----
const guest = { pc:null, ch:null, seat:null, onMsg:null, onChange:null, open:false };
guest.join = async function(code, name){ const d=await unpack(code); const pc=new RTCPeerConnection({iceServers:ICE}); guest.pc=pc; guest.seat=d.seat;
  pc.ondatachannel=e=>{ const ch=e.channel; guest.ch=ch; ch.onopen=()=>{ guest.open=true; ch.send(JSON.stringify({t:'name',name})); guest.onChange&&guest.onChange(); };
    ch.onclose=()=>{ guest.open=false; guest.onChange&&guest.onChange(); }; ch.onmessage=ev=>{ let m; try{ m=JSON.parse(ev.data);}catch(x){return;} guest.onMsg&&guest.onMsg(m); }; };
  await pc.setRemoteDescription({type:'offer',sdp:d.o}); await pc.setLocalDescription(await pc.createAnswer()); await waitIce(pc);
  return pack({a:pc.localDescription.sdp, seat:d.seat}); };
guest.send = function(msg){ if(guest.ch&&guest.open) guest.ch.send(JSON.stringify(msg)); };

return {host, guest, supported, pack, unpack};
})();
