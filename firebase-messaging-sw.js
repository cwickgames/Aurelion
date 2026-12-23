// Aurelion turn alerts: shows "your turn" notifications while the game is closed.
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
firebase.initializeApp({apiKey:'AIzaSyD5JhLzZlpbcJDTZtSr47Cko_66Cf7H7UQ',authDomain:'aurelion-81d9e.firebaseapp.com',projectId:'aurelion-81d9e',messagingSenderId:'920877157228',appId:'1:920877157228:web:7503423b83da76ca28c149'});
const messaging=firebase.messaging();
messaging.onBackgroundMessage(p=>{ const d=p.data||{};
  return self.registration.showNotification(d.title||'Your turn in Aurelion',{body:d.body||'', tag:'aur-'+(d.gid||'turn'), renotify:true, icon:'icon-192.png', badge:'icon-192.png', data:{link:d.link||'./play.html'}}); });
// tapping an alert: reuse an open game window if there is one, otherwise open the game at that match
self.addEventListener('notificationclick',e=>{ const link=(e.notification.data&&e.notification.data.link)||'./play.html'; e.notification.close();
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{ for(const w of ws){ if(w.url.includes('/Aurelion/')&&'focus' in w){ return w.focus().then(()=>w.navigate(link)).catch(()=>clients.openWindow(link)); } } return clients.openWindow(link); })); });
