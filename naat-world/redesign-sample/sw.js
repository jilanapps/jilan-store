/* Naat World sample service worker — scope: redesign-sample/ */
var V='nw-sample-v5';
var SHELL=["./", "index.html", "app.css?v=5", "app.js?v=4", "manifest.json", "fonts/fonts.css", "fonts/Amiri-400-arabic.woff2", "fonts/Amiri-400-latin.woff2", "fonts/Amiri-700-arabic.woff2", "fonts/Amiri-700-latin.woff2", "fonts/Inter-400-latin.woff2", "fonts/NotoNastaliqUrdu-400-arabic.woff2", "fonts/NotoNastaliqUrdu-400-latin.woff2", "../icon-192.png", "img/poets/b1.webp", "img/poets/bayaz.webp", "img/poets/rumi.webp", "img/poets/jami.webp", "img/poets/saadi.webp", "img/poets/attar.webp", "img/poets/khusrau.webp", "img/poets/iqbal.webp", "img/poets/burda.webp", "img/poets/nizami.webp", "img/poets/abutalib.webp"];
self.addEventListener('install',function(e){e.waitUntil(caches.open(V).then(function(c){return c.addAll(SHELL);}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k.indexOf('nw-sample-')===0&&k!==V;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
self.addEventListener('fetch',function(e){
  var r=e.request;if(r.method!=='GET')return;var u=new URL(r.url);
  if(u.origin!==location.origin)return;
  /* kalam data files: cache-first (versioned by ?v=LIBVER), refresh in background */
  if(u.pathname.indexOf('/naat-world/data/')>=0){
    e.respondWith(caches.open(V).then(function(c){return c.match(r).then(function(hit){
      var net=fetch(r).then(function(res){if(res.ok)c.put(r,res.clone());return res;}).catch(function(){return hit;});
      return hit||net;});}));return;}
  /* app shell: network-first so updates arrive, cache when offline */
  e.respondWith(fetch(r).then(function(res){if(res.ok){var cp=res.clone();caches.open(V).then(function(c){c.put(r,cp);});}return res;})
    .catch(function(){return caches.match(r,{ignoreSearch:false}).then(function(h){return h||caches.match('index.html');});}));
});
