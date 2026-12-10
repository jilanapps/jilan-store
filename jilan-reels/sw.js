/* Jilan Reels — sw.js (v1.9.2)
 * Makes the 2nd and later opens fast:
 *  - app files (js/css/png, Firebase SDK) come from the phone's cache;
 *  - the page itself (index.html) and version.json always try the network
 *    first (short wait), so new versions still arrive;
 *  - v1.8.2: reels you WATCH are kept on the phone (same bytes the player
 *    downloads, never a 2nd download) so they play again with no internet.
 *    Firestore and Google sign-in are never touched.
 *  - v1.8.3: Following / Followers lists on your profile (v183.js).
 *  - v1.9.0: update button + banner, share sheet + QR, speed, long-press, auto-scroll, pull-to-refresh, emoji bar, Liked/History tabs (v190.js).
 *  - v1.9.1: new accounts with Google only; old username login kept; Link Google account in Settings.
 *  - v1.9.3: TikTok-style profile (v193p.js/css).
 *  - v1.9.5: APK 1.3 background upload (native-up.js).
 *  - v1.9.4: TikTok-style feed (v194feed.js/css).
 *  - v1.9.6: APK 1.4 camera videos + edits as data (v196fx.js/css).
 *  - v1.9.14: downloads use the original file (no Cloudinary re-encode, saves free credits).
 *  - v1.9.13: Add sound (v201snd.js): photo posts / slideshow / editor, Free music via Audius.
 *  - v1.9.12: Android Back in the editor also asks Save draft / Discard (vguard0.js).
 *  - v1.9.11: Pin to profile, up to 3 videos (v200pin.js).
 *  - v1.9.10: editor is full-screen (no bottom bar), leaving asks Save draft / Discard, unfinished video kept and offered back (vguard.js/css).
 *  - v1.9.8: never shows "Log in" while a saved sign-in is still loading (after updates / weak net).
 *  - v1.9.2: trim-only posts skip re-encode, chunked upload with resume, background upload pill (v192.js).
 * A new version = new CACHE name; old caches are deleted on activate.
 */
var PFX = /preview/.test(self.registration ? self.registration.scope : '') ? 'jrp-shell-' : 'jr-shell-';
var CACHE = PFX + '1.9.16';
var SHELL = [
  './', 'index.html', 'style.css?v=1.9.15', 'v15.css?v=1.9.2', 'v15.js?v=1.9.2', 'v16.js?v=1.9.15', 'v16.css?v=1.9.2', 'v18w.js?v=1.9.6', 'v183.js?v=1.9.2', 'v190.js?v=1.9.11', 'v193p.js?v=1.9.3', 'v193p.css?v=1.9.3', 'v194feed.js?v=1.9.4', 'v194feed.css?v=1.9.4', 'v196fx.js?v=1.9.14', 'v196fx.css?v=1.9.6', 'v190.css?v=1.9.2', 'v192.js?v=1.9.2', 'v192.css?v=1.9.2', 'v18w.css?v=1.9.2',
  'firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js', 'firebase-config.js',
  'lib.js?v=1.9.14', 'i18n.js?v=1.9.2', 'auth.js?v=1.9.2', 'api.js?v=1.9.13', 'media.js?v=1.9.2',
  'social.js?v=1.9.16', 'v201snd.js?v=1.9.13', 'app.js?v=1.9.16', 'vguard0.js?v=1.9.12', 'vguard.js?v=1.9.12', 'vguard.css?v=1.9.12', 'v1916swag.css?v=1.9.16', 'v200pin.js?v=1.9.11r', 'native-up.js?v=1.9.6', 'fx.js?v=1.9.13', 'studio.js?v=1.9.13', 'admin.js?v=1.9.13',
  'icon-192.png', 'manifest.json'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // one by one so a single missing file never blocks the install
    return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(PFX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function networkFirst(req, waitMs) {
  return caches.open(CACHE).then(function (c) {
    var net = fetch(req).then(function (res) {
      if (res && res.ok) c.put(req, res.clone());
      return res;
    });
    var timer = new Promise(function (ok) { setTimeout(ok, waitMs); }).then(function () {
      return c.match(req, { ignoreSearch: req.mode === 'navigate' });
    });
    // whichever answers first with a real response; network errors fall back to cache
    return Promise.race([net.catch(function () { return null; }), timer]).then(function (r) {
      if (r) return r;
      return net.catch(function () { return c.match(req, { ignoreSearch: req.mode === 'navigate' }); }).then(function (r2) {
        return r2 || c.match('index.html');
      });
    });
  });
}

function cacheFirst(req) {
  return caches.open(CACHE).then(function (c) {
    return c.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') c.put(req, res.clone());
        return res;
      });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.hostname === 'res.cloudinary.com') { var m = watchFetch(e, req, url); if (m) e.respondWith(m); return; }
  if (url.origin !== self.location.origin) return;                 // Firestore, Google: untouched
  var path = url.pathname;
  var scope = new URL(self.registration.scope).pathname;
  if (path.indexOf(scope) !== 0) return;
  var rel = path.slice(scope.length);
  if (req.mode === 'navigate' || rel === '' || rel === 'index.html') { e.respondWith(networkFirst(req, 2500)); return; }
  if (rel === 'version.json' || /\.apk$/.test(rel) || /\.html$/.test(rel) || rel.indexOf('clips/') === 0 || rel.indexOf('test/') === 0) return; // always live
  if (/\.(js|css|png|jpg|svg|webp|json|wasm|tflite|binarypb|data)$/.test(rel)) { e.respondWith(cacheFirst(req)); return; }
});

/* ================= v1.9.0 watched-reels cache =================
 * The page "arms" a Cloudinary file while its reel is on screen. The player's
 * first request (bytes=0-) is answered from ONE full download that is split in
 * two: one copy streams to the player, the other is stored here. Later range
 * requests (seek) and every replay come from this store, with or without
 * internet. Not armed / too big / no length  -> normal network, nothing stored.
 * The page aborts the store copy when a reel was skipped (watched < 3 s).
 */
var WCACHE = PFX.replace('shell', 'watch') + 'v1';
var armed = {}, busy = {};
var MAX_FILE = 60 * 1024 * 1024;
function keyOf(u) { return u.split('#')[0]; }
function rangeOf(h, size) {
  var m = /^bytes=(\d*)-(\d*)$/.exec(h || ''); if (!m) return null;
  var a = m[1] === '' ? null : +m[1], b = m[2] === '' ? null : +m[2];
  if (a === null) { if (b === null) return null; a = Math.max(0, size - b); b = size - 1; }
  if (b === null || b >= size) b = size - 1;
  if (a > b || a >= size) return null;
  return [a, b];
}
function sliceResp(blob, type, h) {
  var size = blob.size, r = rangeOf(h, size);
  if (!h) return new Response(blob, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } });
  if (!r) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  return new Response(blob.slice(r[0], r[1] + 1), { status: 206, headers: { 'Content-Type': type, 'Content-Length': String(r[1] - r[0] + 1), 'Content-Range': 'bytes ' + r[0] + '-' + r[1] + '/' + size, 'Accept-Ranges': 'bytes' } });
}
function fromStore(key, h) {
  return caches.open(WCACHE).then(function (c) { return c.match(key); }).then(function (hit) {
    if (!hit) return null;
    var type = hit.headers.get('Content-Type') || 'application/octet-stream';
    return hit.blob().then(function (b) { return sliceResp(b, type, h); });
  });
}
function tell(msg) { self.clients.matchAll({ includeUncontrolled: true }).then(function (l) { l.forEach(function (c) { try { c.postMessage(msg); } catch (e) {} }); }); }
// re-wrap a CORS network answer so the player always gets the same (non-opaque) kind of response
function wrap(res) { var h = new Headers(); ['Content-Type', 'Content-Length', 'Content-Range', 'Accept-Ranges'].forEach(function (k) { var v = res.headers.get(k); if (v) h.set(k, v); }); return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h }); }
function net(req, h) {
  var o = { mode: 'cors', credentials: 'omit' }; if (h) o.headers = { Range: h };
  return fetch(req.url, o).then(wrap);
}
function watchFetch(e, req, url) {
  if (req.method !== 'GET') return null;
  var key = keyOf(req.url), h = req.headers.get('Range');
  var isVideo = req.destination === 'video' || req.destination === 'audio' || /\/video\/upload\//.test(url.pathname) && !/\.jpe?g$/i.test(url.pathname);
  if (!isVideo) {
    // pictures: only answer when we already keep a copy (offline / replay); else browser as normal
    return caches.open(WCACHE).then(function (c) { return c.match(key); }).then(function (hit) { return hit || fetch(req); });
  }
  if (req.destination !== 'video' && req.destination !== 'audio') return null; // downloads etc: untouched
  return fromStore(key, h).then(function (hit) {
    if (hit) return hit;
    var start0 = !h || /^bytes=0-$/.test(h);
    if (!armed[key] || !start0 || busy[key]) return net(req, h);
    var ac = new AbortController(); busy[key] = ac;
    return fetch(req.url, { mode: 'cors', credentials: 'omit', signal: ac.signal }).then(function (res) {
      var len = +res.headers.get('Content-Length') || 0, type = res.headers.get('Content-Type') || 'video/mp4';
      if (res.status !== 200 || !res.body || !len || len > MAX_FILE) { delete busy[key]; return h ? (ac.abort(), net(req, h)) : wrap(res); }
      var two = res.body.tee();
      var store = new Response(two[1], { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(len) } });
      e.waitUntil(caches.open(WCACHE).then(function (c) { return c.put(key, store); }).then(function () {
        tell({ t: 'jrw-cached', url: key, bytes: len });
      }, function () { tell({ t: 'jrw-failed', url: key }); }).then(function () { delete busy[key]; }));
      var hd = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': String(len) };
      if (h) hd['Content-Range'] = 'bytes 0-' + (len - 1) + '/' + len;
      return new Response(two[0], { status: h ? 206 : 200, headers: hd });
    }).catch(function () { delete busy[key]; return fromStore(key, h).then(function (r) { return r || net(req, h); }); });
  }).catch(function () { return net(req, h); });
}
self.addEventListener('message', function (e) {
  var d = e.data || {};
  if (d.t === 'jrw-arm' && d.url) { armed[keyOf(d.url)] = Date.now(); }
  else if (d.t === 'jrw-disarm' && d.url) { var k = keyOf(d.url); delete armed[k]; if (busy[k]) { try { busy[k].abort(); } catch (x) {} delete busy[k]; } }
});
