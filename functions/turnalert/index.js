// Aurelion turn alerts: when a saved online game's turn passes to a person, send that person's devices a notification.
const functions = require('@google-cloud/functions-framework');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();
const FV = admin.firestore.FieldValue;
const fmt = s => s >= 3600 ? Math.round(s / 3600) + (s >= 7200 ? ' hours' : ' hour') : Math.round(s / 60) + ' minutes';

functions.cloudEvent('turnAlert', async (ev) => {
  const m = /documents\/cgames\/([^/]+)$/.exec(ev.subject || '');
  if (!m) return;
  const gid = m[1];
  const snap = await db.doc('cgames/' + gid).get();
  if (!snap.exists) return;
  const d = snap.data();
  const uid = d.status === 'playing' ? (d.turnUid || '') : '';
  // only alert when the turn moves to a different person (not on every save while they're playing)
  const logRef = db.doc('pushlog/' + gid);
  const fresh = await db.runTransaction(async tx => {
    const l = await tx.get(logRef);
    if ((l.exists ? l.data().uid : '') === uid) return false;
    tx.set(logRef, { uid, at: FV.serverTimestamp() });
    return true;
  });
  if (!fresh || !uid) return;
  const p = await db.doc('push/' + uid).get();
  const tokens = (p.exists && p.data().tokens) || [];
  if (!tokens.length) return;
  const link = `https://cwickgames.github.io/Aurelion/play.html?g=${gid}`;
  const body = `${d.title || 'Your game'} · Round ${d.round || 1}${d.timer ? ' · ' + fmt(d.timer) + ' to move' : ''}`;
  const res = await admin.messaging().sendEachForMulticast({
    tokens,
    data: { title: 'Your turn in Aurelion', body, gid, link },
    webpush: { headers: { Urgency: 'high', TTL: String(d.timer || 86400) } },
  });
  const bad = [];
  res.responses.forEach((r, i) => {
    const code = (r.error && r.error.code) || '';
    if (!r.success && /not-registered|invalid-registration-token|invalid-argument/.test(code)) bad.push(tokens[i]);
  });
  if (bad.length) await p.ref.update({ tokens: FV.arrayRemove(...bad) });
  console.log(`alert ${gid} -> ${uid}: ${res.successCount} sent, ${bad.length} removed`);
});
