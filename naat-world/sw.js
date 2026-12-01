/* Naat World service worker — scope: naat-world/ (v2.6). Browser/PWA only; the Android app skips it. */
var V='nw-v6';
var SHELL=["./","index.html","app.css?v=6","app.js?v=5","manifest.json","fonts/fonts.css","fonts/Amiri-400-arabic.woff2","fonts/Amiri-400-latin.woff2","fonts/Amiri-700-arabic.woff2","fonts/Amiri-700-latin.woff2","fonts/Inter-400-latin.woff2","fonts/NotoNastaliqUrdu-400-arabic.woff2","fonts/NotoNastaliqUrdu-400-latin.woff2","icon-192.png","icon-512.png","img/poets/abutalib.webp","img/poets/attar.webp","img/poets/b1.webp","img/poets/bayaz.webp","img/poets/burda.webp","img/poets/iqbal.webp","img/poets/jami.webp","img/poets/khusrau.webp","img/poets/nizami.webp","img/poets/rumi.webp","img/poets/saadi.webp"];
var DATA=["data/abutalib.js?v=25","data/amir.js?v=25","data/attar.js?v=25","data/b1.js?v=25","data/bayaz.js?v=25","data/burai.js?v=25","data/burda.js?v=25","data/hassan.js?v=25","data/iqbal.js?v=25","data/jami.js?v=25","data/kab.js?v=25","data/kafi.js?v=25","data/khusrau.js?v=25","data/mohsin.js?v=25","data/nizami.js?v=25","data/qibala.js?v=25","data/qudsi.js?v=25","data/riyaz.js?v=25","data/rumi.js?v=25","data/saadi.js?v=25","data/salik.js?v=25","data/sanai.js?v=25","data/zauq.js?v=25"];
self.addEventListener('install',function(e){e.waitUntil(caches.open(V).then(function(c){return c.addAll(SHELL).then(function(){return Promise.all(DATA.map(function(u){return c.add(u).catch(function(){});}));});}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf('nw-')===0&&k!==V;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  var r=e.request;if(r.method!=='GET')return;var u=new URL(r.url);
  if(u.origin!==location.origin)return;
  if(u.pathname.indexOf('/naat-world/')<0||u.pathname.indexOf('/naat-world/redesign-sample/')>=0)return;
  /* kalam data files: cache-first (versioned by ?v=LIBVER), refresh in background */
  if(u.pathname.indexOf('/naat-world/data/')>=0){
    e.respondWith(caches.open(V).then(function(c){return c.match(r).then(function(hit){
      var net=fetch(r).then(function(res){if(res.ok)c.put(r,res.clone());return res;}).catch(function(){return hit;});
      return hit||net;});}));return;}
  /* app shell: network-first so updates arrive, cache when offline */
  e.respondWith(fetch(r).then(function(res){if(res.ok){var cp=res.clone();caches.open(V).then(function(c){c.put(r,cp);});}return res;})
    .catch(function(){return caches.match(r).then(function(h){return h||caches.match('index.html');});}));
});
