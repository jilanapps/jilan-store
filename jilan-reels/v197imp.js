/* Jilan Reels v1.9.7 — "Ready to post" import (Dr Asif 2026-12-10: his own TikTok videos
 * prepared for HIS account). The store keeps a small list at import/queue.txt:
 *   {"v":1,"users":{"<username>":{"uid":"<firebase uid>","items":[
 *      {"id":"tt123...","publicId":"jilan-reels/..","duration":42.1,"w":720,"h":1280,"bytes":123,"caption":"..."}]}}}
 * The video files are already on Cloudinary. Only the signed-in user whose username AND
 * uid both match sees a banner "N videos ready — Post all". Posting uses the normal
 * Api.createVideo (same Firestore rules, owner-created), with the item id as a fixed
 * post id, so a retry or a second phone can never post the same video twice.
 * (.txt so the service worker never caches it.)
 */
(function () {
  'use strict';
  var QURL = 'import/queue.txt';
  function Api() { return window.JRApi; }
  function L() { return window.JRLib; }
  function JR() { return window.JR; }
  function esc(s) { s = s == null ? '' : String(s); return s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(t) { try { JR().toast(t); } catch (e) {} }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function getSet(k) { try { return JSON.parse(ls(k) || '{}') || {}; } catch (e) { return {}; } }
  function cloud() { return (window.JR_CLOUDINARY || {}).cloudName || 'rw1wri3w'; }
  var ID_RE = /^[A-Za-z0-9]{6,40}$/, PID_RE = /^[A-Za-z0-9_\/-]{1,200}$/;

  var S = { uid: '', items: [], busy: false, bar: null, closedFor: '' };
  function kDone(uid) { return 'jr_imp_done_' + uid; }
  function kSkip(uid) { return 'jr_imp_skip_' + uid; }

  function css() {
    if (document.getElementById('jrimp-css')) return;
    var s = document.createElement('style'); s.id = 'jrimp-css';
    s.textContent = '#jrImpBar{position:fixed;left:10px;right:10px;top:calc(env(safe-area-inset-top,0px) + 52px);z-index:60;display:flex;align-items:center;gap:8px;'
      + 'background:rgba(20,20,22,.94);color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:9px 10px;font-size:13.5px;box-shadow:0 4px 18px rgba(0,0,0,.35);box-sizing:border-box}'
      + '#jrImpBar .t{flex:1;min-width:0;line-height:1.3}#jrImpBar .t b{display:block;font-size:14px}'
      + '#jrImpBar button{border:0;border-radius:999px;padding:8px 12px;font-weight:600;font-size:13px;cursor:pointer;white-space:nowrap}'
      + '#jrImpBar .go{background:#fe2c55;color:#fff}#jrImpBar .rv{background:rgba(255,255,255,.14);color:#fff}#jrImpBar .x{background:none;color:#bbb;padding:6px 8px;font-size:18px;line-height:1}'
      + '#jrImpBar.busy .go,#jrImpBar.busy .rv,#jrImpBar.busy .x{display:none}'
      + '.jrimp-list{max-height:60vh;overflow:auto;margin:6px 0 10px}'
      + '.jrimp-row{display:flex;gap:10px;align-items:center;padding:8px 2px;border-bottom:1px solid var(--line,#2a2a2e)}'
      + '.jrimp-row img{width:46px;height:72px;object-fit:cover;border-radius:6px;background:#222;flex:0 0 auto}'
      + '.jrimp-row .c{flex:1;min-width:0;font-size:13px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}'
      + '.jrimp-row .d{font-size:12px;color:var(--muted,#999);margin-top:2px}'
      + '.jrimp-row input{width:22px;height:22px;flex:0 0 auto}'
      + '.jrimp-go{width:100%;border:0;border-radius:10px;padding:12px;background:#fe2c55;color:#fff;font-weight:700;font-size:15px}';
    document.head.appendChild(s);
  }

  function pending(uid) {
    var done = getSet(kDone(uid)), skip = getSet(kSkip(uid));
    return S.items.filter(function (it) { return !done[it.id] && !skip[it.id]; });
  }
  function fmt(sec) { sec = Math.round(sec || 0); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
  function thumb(it) { return L() ? L().thumbUrl(cloud(), it.publicId) : ''; }

  function renderBar() {
    var p = pending(S.uid);
    if (!p.length || S.closedFor === S.uid + ':' + p.length) { if (S.bar && !S.busy) { S.bar.remove(); S.bar = null; } return; }
    css();
    if (!S.bar) {
      S.bar = document.createElement('div'); S.bar.id = 'jrImpBar';
      S.bar.innerHTML = '<div class="t"></div><button class="rv">Review</button><button class="go">Post all</button><button class="x" aria-label="Close">×</button>';
      document.body.appendChild(S.bar);
      S.bar.querySelector('.go').onclick = function () { postList(pending(S.uid)); };
      S.bar.querySelector('.rv').onclick = review;
      S.bar.querySelector('.x').onclick = function () { S.closedFor = S.uid + ':' + pending(S.uid).length; renderBar(); };
    }
    if (!S.busy) S.bar.querySelector('.t').innerHTML = '<b>' + p.length + ' video' + (p.length > 1 ? 's' : '') + ' ready to post</b>From your TikTok';
  }
  function barText(html) { if (S.bar) S.bar.querySelector('.t').innerHTML = html; }

  function review() {
    var p = pending(S.uid); if (!p.length) return;
    var html = '<div class="jrimp-list">' + p.map(function (it) {
      return '<label class="jrimp-row"><img loading="lazy" src="' + esc(thumb(it)) + '" alt=""><div class="c">' + esc(it.caption || '(no caption)')
        + '<div class="d">' + fmt(it.duration) + '</div></div><input type="checkbox" checked data-id="' + esc(it.id) + '"></label>';
    }).join('') + '</div><button class="jrimp-go">Post selected</button>'
      + '<div style="font-size:12px;color:var(--muted,#999);margin-top:8px">Unticked videos are skipped and will not show again.</div>';
    var root = null;
    try { JR().openSheet('<div class="sheet-title" style="font-weight:700;font-size:16px;margin:4px 0 6px">Ready to post</div>' + html, function (sh) { root = sh; }); } catch (e) {}
    if (!root) return;
    var btn = root.querySelector('.jrimp-go');
    if (!btn) return;
    btn.onclick = function () {
      var keep = [], skip = getSet(kSkip(S.uid));
      Array.prototype.forEach.call(root.querySelectorAll('.jrimp-row input'), function (cb) {
        var id = cb.getAttribute('data-id'); if (cb.checked) keep.push(id); else skip[id] = 1;
      });
      ls(kSkip(S.uid), JSON.stringify(skip));
      try { JR().closeSheet(); } catch (e) {}
      postList(pending(S.uid).filter(function (it) { return keep.indexOf(it.id) >= 0; }));
    };
  }

  function upOf(it) {
    var c = cloud();
    var up = { publicId: it.publicId, url: L().videoUrl(c, it.publicId), thumb: L().thumbUrl(c, it.publicId), duration: Math.round((+it.duration || 1) * 10) / 10 };
    if (it.w) up.w = Math.max(0, Math.min(4096, it.w | 0)); if (it.h) up.h = Math.max(0, Math.min(4096, it.h | 0)); if (it.bytes) up.bytes = Math.max(0, it.bytes | 0);
    return up;
  }

  function postList(list) {
    if (S.busy || !list.length) return Promise.resolve();
    var A = Api(); if (!A || !A.me || A.me.uid !== S.uid) { toast('Please sign in first.'); return Promise.resolve(); }
    S.busy = true; renderBar(); if (S.bar) S.bar.classList.add('busy');
    var uid = S.uid, ok = 0, fail = [], i = 0;
    function step() {
      if (i >= list.length) return Promise.resolve();
      var it = list[i++];
      barText('<b>Posting ' + i + ' of ' + list.length + '...</b>Keep the app open');
      return A.getVideo(it.id).then(function (v) {
        if (v) return v;                                               // already posted before
        return A.createVideo(upOf(it), it.caption || '', { docId: it.id }).then(function (nv) { try { JR().feedAdd(nv); } catch (e) {} return nv; });
      }).then(function () {
        var d = getSet(kDone(uid)); d[it.id] = 1; ls(kDone(uid), JSON.stringify(d)); ok++;
      }, function (e) { fail.push((e && e.message) || 'error'); })
        .then(function () { return new Promise(function (r) { setTimeout(r, 350); }); }).then(step);
    }
    return step().then(function () {
      S.busy = false; if (S.bar) S.bar.classList.remove('busy');
      if (fail.length) { toast(ok + ' posted. ' + fail.length + ' failed: ' + fail[0]); }
      else toast(ok + ' video' + (ok === 1 ? '' : 's') + ' posted');
      renderBar();
    });
  }

  function load(uid, username) {
    return fetch(QURL + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
      var u = j && j.users && j.users[username];
      if (!u || u.uid !== uid || !Array.isArray(u.items)) { S.items = []; return; }
      S.items = u.items.filter(function (it) {
        return it && ID_RE.test(String(it.id)) && PID_RE.test(String(it.publicId)) && !/\.\./.test(it.publicId)
          && (+it.duration || 0) > 0 && (+it.duration) <= ((L() && L().MAX_SEC) || 300) + 0.5;
      });
    });
  }

  var lastKey = '', lastFetch = 0;
  function tick() {
    var A = Api(), me = A && A.me;
    if (!me || !me.uid || !me.username) { if (S.bar && !S.busy) { S.bar.remove(); S.bar = null; } S.uid = ''; lastKey = ''; return; }
    var key = me.uid + ':' + me.username;
    if (key === lastKey && Date.now() - lastFetch < 10 * 60 * 1000) { renderBar(); return; }
    lastKey = key; lastFetch = Date.now(); S.uid = me.uid;
    load(me.uid, me.username).then(renderBar);
  }
  window.JRImport = { tick: tick, postList: postList, pending: function () { return pending(S.uid); }, _s: S };
  setTimeout(tick, 2500); setInterval(tick, 4000);
})();
