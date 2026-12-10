/* Jilan Reels v1.8.2 — watched reels stay on the phone.
 * - Every reel you watch for 3 s or more is kept automatically (the service
 *   worker stores the same bytes the player downloads — no 2nd download).
 * - Up to 150 MB (~25 reels); the oldest watched ones are removed first.
 *   "Save offline" items (Offline videos) are separate and never removed here.
 * - No internet: the app opens "Watched reels" that swipe like the feed.
 *   Internet back: normal feed with new reels again.
 * - The For You feed shows reels you have NOT watched first.
 */
(function () {
  'use strict';
  var CAP = 150 * 1024 * 1024, MIN_SEC = 3;
  var WCACHE = (/preview/.test(location.pathname) ? 'jrp-watch-' : 'jr-watch-') + 'v1';
  var L = window.JRLib || window.L || {};
  function JR() { return window.JR; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function toast(t) { if (JR()) JR().toast(t); }
  function lib() { return window.JRLib || window.L || L; }
  function on() { try { return localStorage.getItem('jrw-on') !== '0'; } catch (e) { return true; } }
  function setOn(v) { try { localStorage.setItem('jrw-on', v ? '1' : '0'); } catch (e) {} }
  function mb(b) { return (Math.round((b || 0) / 104857.6) / 10) + ' MB'; }

  /* ---------- "seen" list for the feed (sync) ---------- */
  var seen = {};
  try { seen = JSON.parse(localStorage.getItem('jrw-seen') || '{}') || {}; } catch (e) {}
  function markSeen(id) {
    seen[id] = Date.now();
    var k = Object.keys(seen);
    if (k.length > 3000) k.sort(function (a, b) { return seen[a] - seen[b]; }).slice(0, k.length - 3000).forEach(function (x) { delete seen[x]; });
    try { localStorage.setItem('jrw-seen', JSON.stringify(seen)); } catch (e) {}
  }
  // For You: unseen reels first; seen ones wait and come after (or when nothing new is left).
  function preferNew(list, f) {
    f.later = f.later || []; f.empty = f.empty || 0;
    var out = [], old = [];
    list.forEach(function (v) { (seen[v.id] ? old : out).push(v); });
    f.later = f.later.concat(old);
    if (out.length) f.empty = 0; else f.empty++;
    if (f.done || f.empty >= 3) { out = out.concat(f.later); f.later = []; f.empty = 0; }
    return out;
  }

  /* ---------- IndexedDB index ---------- */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (ok, no) {
      if (!window.indexedDB) return no(new Error('not supported'));
      var r = indexedDB.open('jr-watched', 1);
      r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains('items')) d.createObjectStore('items', { keyPath: 'id' }); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { dbp = null; no(r.error); };
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction('items', mode), st = t.objectStore('items'), out;
        var r = fn(st); if (r) r.onsuccess = function () { out = r.result; };
        t.oncomplete = function () { ok(out); }; t.onerror = function () { no(t.error); }; t.onabort = function () { no(t.error); };
      });
    });
  }
  function all() { return tx('readonly', function (st) { return st.getAll(); }).then(function (l) { return (l || []).sort(function (a, b) { return b.watchedAt - a.watchedAt; }); }); }
  function put(rec) { return tx('readwrite', function (st) { return st.put(rec); }); }
  function del(id) { return tx('readwrite', function (st) { return st.delete(id); }); }
  function getRec(id) { return tx('readonly', function (st) { return st.get(id); }); }

  function cache() { return caches.open(WCACHE); }
  function sw(msg) { try { var c = navigator.serviceWorker && navigator.serviceWorker.controller; if (c) c.postMessage(msg); } catch (e) {} }
  function urlsOf(rec) { return [rec.vurl].concat(rec.imgs || []).filter(Boolean); }

  function metaOf(v) {
    var c = function (x) { return x && x.toMillis ? x.toMillis() : (typeof x === 'number' ? x : Date.now()); };
    var m = { id: v.id, ownerUid: v.ownerUid, ownerName: v.ownerName, ownerUsername: v.ownerUsername, ownerPhoto: '', caption: v.caption || '',
      tags: v.tags || [], likeCount: v.likeCount || 0, commentCount: v.commentCount || 0, views: v.views || 0, soundName: v.soundName || '', soundId: v.soundId || '',
      coverSec: v.coverSec || 0, createdAt: c(v.createdAt), hidden: false, link: v.link || null, fx: v.fx || '',
      video: { type: v.video.type, url: v.video.url, thumb: v.video.thumb, duration: v.video.duration, publicId: v.video.publicId } };
    if (!m.video.type) delete m.video.type;
    if (!m.fx) delete m.fx;
    return m;
  }
  function savePics(urls) {
    return cache().then(function (c) {
      return Promise.all(urls.map(function (u) {
        return c.match(u).then(function (hit) {
          if (hit) return hit.clone().blob().then(function (b) { return b.size; });
          // force-cache: the picture is already in the browser cache from the screen, so no new download
          return fetch(u, { mode: 'cors', credentials: 'omit', cache: 'force-cache' }).then(function (r) {
            if (!r.ok) return 0;
            return r.clone().blob().then(function (b) { return c.put(u, r).then(function () { return b.size; }); });
          }).catch(function () { return 0; });
        });
      }));
    }).then(function (s) { return s.reduce(function (a, b) { return a + b; }, 0); }, function () { return 0; });
  }
  var recorded = {};
  function record(reel) {
    if (!on() || !window.caches) return;
    var id = reel.dataset.id, v = JR() && JR().cache[id];
    if (!v || !v.video || recorded[id] || v.offline || /^blob:/.test(v.video.url || '')) return;
    recorded[id] = 1; markSeen(id);
    var vid = reel.querySelector('video'), img = reel.querySelector('img.photo-main');
    var rec = { id: id, meta: metaOf(v), watchedAt: Date.now(), photo: !vid, imgs: [], vurl: null, vbytes: 0, pbytes: 0, cached: false };
    if (vid) { rec.vurl = vid.currentSrc || vid.getAttribute('src'); if (vid.getAttribute('poster')) rec.imgs.push(vid.getAttribute('poster')); }
    else { if (img) rec.imgs.push(img.currentSrc || img.getAttribute('src')); var bg = lib().origUrl ? v.video.thumb : v.video.thumb; if (bg && rec.imgs.indexOf(bg) < 0) rec.imgs.push(bg); }
    getRec(id).then(function (old) {
      if (old) { old.watchedAt = Date.now(); old.meta = rec.meta; rec = old; }
      return savePics(rec.imgs).then(function (pb) {
        rec.pbytes = pb;
        if (rec.photo) rec.cached = pb > 0;
        if (!rec.vurl) return;
        return cache().then(function (c) { return c.match(rec.vurl); }).then(function (hit) {
          if (!hit) return;
          var len = +hit.headers.get('Content-Length') || 0;
          rec.cached = true; rec.vbytes = len || rec.vbytes;
        });
      });
    }).then(function () { return put(rec); }).then(trim).catch(function () {});
  }
  function trim() {
    return all().then(function (list) {
      var used = 0, drop = [];
      list.forEach(function (r) {
        var b = (r.vbytes || 0) + (r.pbytes || 0);
        // not stored after 15 min = it never finished (skipped or no space): forget it
        var stale = !r.cached && Date.now() - r.watchedAt > 15 * 60000;
        if (stale || used + b > CAP) drop.push(r); else used += b;
      });
      return cache().then(function (c) {
        return Promise.all(drop.map(function (r) {
          return Promise.all(urlsOf(r).map(function (u) { return c.delete(u); })).then(function () { return del(r.id); });
        }));
      });
    }).catch(function () {});
  }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.t !== 'jrw-cached') return;
    all().then(function (list) {
      var r = list.filter(function (x) { return x.vurl && x.vurl.split('#')[0] === d.url; })[0];
      if (!r) return;
      r.cached = true; r.vbytes = d.bytes || 0;
      return put(r).then(trim);
    }).catch(function () {});
  });

  /* ---------- watch tracking: arm files on screen, record after 3 s ---------- */
  var watched = {}; // id -> seconds on screen while playing
  var cur = null;
  function srcOf(v) { return v && (v.getAttribute('src') || ''); }
  function armAll() {
    if (!on()) return;
    $$('.reel video[src]').forEach(function (v) {
      var s = srcOf(v); if (!s || /^blob:/.test(s) || v.dataset.jrwArm === s) return;
      v.dataset.jrwArm = s; sw({ t: 'jrw-arm', url: s });
    });
  }
  function centered() {
    var s = $('.screen.active'); if (!s) return null;
    var h = window.innerHeight, best = null;
    $$('.reel', s).forEach(function (r) { var b = r.getBoundingClientRect(); if (b.top < h * 0.4 && b.bottom > h * 0.6) best = r; });
    return best;
  }
  function leave(r) {
    if (!r) return;
    var id = r.dataset.id, v = r.querySelector('video');
    if (v && (watched[id] || 0) < MIN_SEC && !recorded[id]) { var s = srcOf(v); if (s) { sw({ t: 'jrw-disarm', url: s }); delete v.dataset.jrwArm; } }
  }
  // src removed (reel far away) before it was watched: stop storing it
  var mo = new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      var v = m.target; if (!v.closest) return;
      var r = v.closest('.reel'); if (!r) return;
      if (!v.getAttribute('src') && m.oldValue && !recorded[r.dataset.id]) { sw({ t: 'jrw-disarm', url: m.oldValue }); delete v.dataset.jrwArm; }
    });
    armAll();
  });
  setInterval(function () {
    var r = centered();
    if (r !== cur) { leave(cur); cur = r; }
    armAll();
    if (!r || document.hidden) return;
    var v = r.querySelector('video'), id = r.dataset.id;
    if (v ? (!v.paused && v.readyState >= 2) : !!r.querySelector('img.photo-main')) {
      watched[id] = (watched[id] || 0) + 1;
      if (watched[id] >= MIN_SEC) record(r);
    }
  }, 1000);

  /* ---------- offline: watched-reels feed ---------- */
  var offOpen = false;
  function offlineList() {
    return all().then(function (l) { return l.filter(function (r) { return r.cached; }); });
  }
  function asReel(r) {
    var v = JSON.parse(JSON.stringify(r.meta));
    v.createdAt = { toMillis: function () { return r.meta.createdAt; } };
    v.jrwOffline = true;
    return v;
  }
  function banner(show) {
    var b = $('#jrwBanner');
    if (!show) { if (b) b.remove(); document.body.classList.remove('jrw-off'); return; }
    document.body.classList.add('jrw-off');
    if (!b) {
      b = document.createElement('div'); b.id = 'jrwBanner'; b.className = 'jrw-banner';
      b.innerHTML = '<span>No internet — showing reels you watched</span><button type="button">Offline videos</button><small>Likes and comments need internet</small>';
      b.querySelector('button').addEventListener('click', function () { if (window.JR16) JR16.openOffline(); });
      document.body.appendChild(b);
    }
  }
  function openWatched(silent) {
    if (!JR() || offOpen) return Promise.resolve(false);
    return offlineList().then(function (list) {
      if (!list.length) { if (!silent) toast('No watched reels saved yet. Watch reels with internet and they will play here offline.'); return false; }
      var reels = list.map(asReel);
      JR().remember(reels);
      JR().openPlayer(reels, 0);
      offOpen = true; banner(true);
      return true;
    }).catch(function () { return false; });
  }
  function closeWatched() {
    if (!offOpen) return;
    offOpen = false; banner(false);
    if ($('#screen-player') && $('#screen-player').classList.contains('active')) { try { JR().closeTop(); } catch (e) {} }
  }
  // player closed by Back: drop the offline mode too
  setInterval(function () { if (offOpen && !($('#screen-player') && $('#screen-player').classList.contains('active'))) { offOpen = false; banner(false); } }, 1500);
  window.addEventListener('offline', function () {
    var home = $('#screen-home');
    if (home && home.classList.contains('active')) openWatched(true);
  });
  window.addEventListener('online', function () {
    if (!offOpen) return;
    closeWatched();
    toast('Back online — new reels');
    var t = $('.tab.on'); if (t) t.click(); // tap the active tab = refresh the feed
  });

  /* ---------- settings ---------- */
  function settingsHtml() {
    var I = (JR() && JR().ICON) || {};
    return '<div class="opt-sec">Watched reels</div>' +
      '<button class="opt" data-a="jrwToggle">' + (I.download || I.play || '') + 'Auto-save watched reels: <b>' + (on() ? 'On' : 'Off') + '</b></button>' +
      '<button class="opt" data-a="jrwOpen">' + (I.play || '') + 'Watched reels (offline) <span class="jrw-use" id="jrwUse"></span></button>' +
      '<button class="opt" data-a="jrwClear">' + (I.trash || '') + 'Clear watched cache</button>';
  }
  function wireSettings(sh, onA) {
    usage().then(function (u) { var e = $('#jrwUse', sh); if (e) e.textContent = '· ' + u.n + ' · ' + mb(u.bytes) + ' of 150 MB'; });
    onA('jrwToggle', function () { setOn(!on()); toast(on() ? 'Watched reels will be saved for offline' : 'Auto-save is off'); });
    onA('jrwOpen', function () { openWatched(false); });
    onA('jrwClear', function () { clear().then(function () { toast('Watched cache cleared'); }); });
  }
  function usage() {
    return offlineList().then(function (l) { return { n: l.length, bytes: l.reduce(function (a, r) { return a + (r.vbytes || 0) + (r.pbytes || 0); }, 0) }; }, function () { return { n: 0, bytes: 0 }; });
  }
  function clear() {
    recorded = {};
    return all().then(function (l) {
      return Promise.all(l.map(function (r) { return del(r.id); }));
    }).catch(function () {}).then(function () { return caches.delete(WCACHE); }).catch(function () {});
  }

  function start() {
    if (!JR()) { setTimeout(start, 400); return; }
    mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['src'], attributeOldValue: true });
    armAll();
    if (!navigator.onLine) setTimeout(function () { openWatched(true); }, 600);
    trim();
  }
  window.JRW = { preferNew: preferNew, settingsHtml: settingsHtml, wireSettings: wireSettings, openWatched: openWatched, usage: usage, clear: clear, isSeen: function (id) { return !!seen[id]; }, clearSeen: function () { seen = {}; try { localStorage.setItem("jrw-seen", "{}"); } catch (e) {} }, _all: all, _put: put, _trim: trim, _cap: CAP, _cacheName: WCACHE };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
