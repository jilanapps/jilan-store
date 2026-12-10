/* Jilan Reels v1.9.11 — TikTok-style "Pin to profile" (up to 3 videos).
 * Stored on the owner's profile: users/{uid}.pinned = [videoId, ...] (latest pin first, max 3).
 * Pin / Unpin: own video -> More options (share sheet), long-press Options, or long-press a cell
 * on your own profile grid. Pinned videos show first in the profile Videos grid (everyone sees
 * them) with a red "Pinned" label. A deleted / hidden pinned video is dropped silently.
 * RULES21 must stay false until Firestore rules allow 'pinned' in the owner's profile update. */
(function () {
  'use strict';
  var RULES21 = false;
  var MAX = 3;
  function on() { return RULES21 || window.__JR_PIN_TEST === true; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function Api() { return window.JRApi; }
  function R() { return window.JR; }
  function toast(m) { try { R().toast(m); } catch (e) {} }
  function meUid() { var a = Api(); return a && a.me ? a.me.uid : null; }
  function clean(a) {
    var out = [];
    (Array.isArray(a) ? a : []).forEach(function (x) { if (typeof x === 'string' && x && out.indexOf(x) < 0 && out.length < MAX) out.push(x); });
    return out;
  }

  /* ---------- pinned lists (per user) ---------- */
  var lists = {};      // uid -> [ids]
  var asked = {};      // uid -> promise
  var vcache = {};     // vid -> video | null (gone)
  function myPins() { var a = Api(); return clean(a && a.me && a.me.pinned); }
  function pinsOf(uid) {
    if (!uid) return Promise.resolve([]);
    if (uid === meUid()) return Promise.resolve(myPins());
    if (lists[uid]) return Promise.resolve(lists[uid]);
    if (!asked[uid]) {
      asked[uid] = Api().getUser(uid).then(function (u) { lists[uid] = clean(u && u.pinned); return lists[uid]; })
        .catch(function () { delete asked[uid]; return []; });
    }
    return asked[uid];
  }
  function isPinned(id) { return myPins().indexOf(id) >= 0; }
  function savePins(arr) {
    arr = clean(arr);
    var u = meUid(); if (!u) return Promise.reject(new Error('Please log in first.'));
    return firebase.firestore().collection('users').doc(u).update({ pinned: arr }).then(function () {
      Api().me.pinned = arr; refresh();
    });
  }
  function pin(v) {
    var cur = myPins();
    if (cur.indexOf(v.id) >= 0) return;
    if (cur.length >= MAX) { toast('You can pin up to 3 videos. Unpin one first.'); return; }
    savePins([v.id].concat(cur)).then(function () { toast('Pinned to your profile'); })
      .catch(function (e) { console.warn('pin', e); toast('Could not pin. Check your internet.'); });
  }
  function unpin(v) {
    savePins(myPins().filter(function (x) { return x !== v.id; })).then(function () { toast('Unpinned'); })
      .catch(function (e) { console.warn('unpin', e); toast('Could not unpin. Check your internet.'); });
  }
  function toggle(v) { if (isPinned(v.id)) unpin(v); else pin(v); }
  function canPin(v) { return on() && v && v.id && meUid() && v.ownerUid === meUid(); }

  /* ---------- menu entries (More options / long-press Options) ---------- */
  var PIN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 6 4 4H6l4-4z"/><path d="M12 14v6"/></svg>';
  function wrapMore() {
    var X = window.JRX; if (!X || !X.moreHtml || X.__pin200) return !!(X && X.__pin200);
    X.__pin200 = true;
    var mh = X.moreHtml, wm = X.wireMore;
    X.moreHtml = function (v) {
      var h = mh.apply(this, arguments);
      if (!canPin(v)) return h;
      return '<button class="opt" data-pin200="1">' + PIN_SVG + (isPinned(v.id) ? 'Unpin' : 'Pin to profile') + '</button>' + h;
    };
    X.wireMore = function (sh, v) {
      wm.apply(this, arguments);
      var b = sh && sh.querySelector('[data-pin200]');
      if (b) b.addEventListener('click', function () { var go = function () { toggle(v); }; if (R() && R().closeSheet) R().closeSheet(go); else go(); });
    };
    return true;
  }

  /* ---------- deleted video: drop it from my pins ---------- */
  function wrapDelete() {
    var A = Api(); if (!A || !A.deleteVideo || A.deleteVideo.__pin200) return !!(A && A.deleteVideo && A.deleteVideo.__pin200);
    var orig = A.deleteVideo;
    var fn = function (v) {
      return orig.apply(this, arguments).then(function (r) {
        if (on() && v && isPinned(v.id)) savePins(myPins().filter(function (x) { return x !== v.id; })).catch(function () {});
        return r;
      });
    };
    fn.__pin200 = true; A.deleteVideo = fn;
    return true;
  }

  /* ---------- profile grid: pinned first + label ---------- */
  function getV(id) {
    if (id in vcache) return Promise.resolve(vcache[id]);
    var J = R(); var c = J && J.cache && J.cache[id];
    if (c) { vcache[id] = c; return Promise.resolve(c); }
    return Api().getVideo(id).then(function (v) { vcache[id] = v || null; return vcache[id]; }).catch(function () { vcache[id] = null; return null; });
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var busy = false, token = 0;
  function apply() {
    var g = document.getElementById('profileGrid'); if (!g) return;
    var J = R(); var uid = J && J.profileOf ? J.profileOf() : null;
    if (!uid || !g.children.length) return;
    var my = ++token;
    pinsOf(uid).then(function (ids) {
      if (my !== token) return;
      var gone = [];
      return Promise.all(ids.map(function (id) {
        if ($('.cell[data-id="' + cssq(id) + '"]:not(.pinx)', g)) return Promise.resolve({ id: id, ok: true });
        return getV(id).then(function (v) {
          var ok = !!(v && v.ownerUid === uid && !v.hidden);
          if (!ok) gone.push(id);
          return { id: id, ok: ok, v: v };
        });
      })).then(function (rs) {
        if (my !== token || (R().profileOf && R().profileOf() !== uid)) return;
        if (uid === meUid() && gone.length && on()) savePins(myPins().filter(function (x) { return gone.indexOf(x) < 0; })).catch(function () {});
        paint(g, uid, rs.filter(function (r) { return r.ok; }));
      });
    }).catch(function () {});
  }
  function cssq(s) { return String(s).replace(/["\\]/g, '\\$&'); }
  function paint(g, uid, rs) {
    busy = true;
    try {
      $$('.cell.pinx', g).forEach(function (c) { c.remove(); });
      $$('.cell.pin200', g).forEach(function (c) { c.classList.remove('pin200'); var l = c.querySelector('.pinlbl'); if (l) l.remove(); c.style.display = ''; });
      var anchor = g.firstChild;
      rs.forEach(function (r) {
        var cell = $('.cell[data-id="' + cssq(r.id) + '"]', g);
        if (!cell && r.v) {
          var v = r.v;
          cell = document.createElement('button');
          cell.className = 'cell pinx'; cell.setAttribute('data-id', v.id);
          var thumb = (window.JRLib && JRLib.coverUrl) ? JRLib.coverUrl(v.video && v.video.thumb, v.coverSec) : (v.video && v.video.thumb);
          cell.style.backgroundImage = "url('" + String(thumb || '').replace(/'/g, '%27') + "')";
          cell.innerHTML = '<em>' + esc(v.caption || '') + '</em><span>' + ((R().ICON && R().ICON.eye) || '') + esc(R().fmt ? R().fmt(v.views || 0) : (v.views || 0)) + '</span>';
          cell.addEventListener('click', function () { try { R().remember([v]); R().openPlayer([v], 0); } catch (e) {} });
        }
        if (!cell) return;
        cell.classList.add('pin200');
        if (!cell.querySelector('.pinlbl')) { var l = document.createElement('i'); l.className = 'pinlbl'; l.textContent = 'Pinned'; cell.appendChild(l); }
        g.insertBefore(cell, anchor && anchor.parentNode === g ? anchor : g.firstChild);
        // keep order: next pinned goes after this one
        anchor = cell.nextSibling;
      });
    } finally { setTimeout(function () { busy = false; }, 0); }
  }
  function refresh() { if (R() && R().profileOf && R().profileOf() === meUid()) { lists[meUid()] = null; apply(); } }

  /* ---------- long-press a cell on my own profile ---------- */
  var lp = null;
  function lpStart(e) {
    if (!on()) return;
    var c = e.target.closest && e.target.closest('#profileGrid .cell'); if (!c) return;
    var J = R(); if (!J || !J.profileOf || J.profileOf() !== meUid()) return;
    var t = e.touches ? e.touches[0] : e;
    lp = { x: t.clientX, y: t.clientY, c: c, t: setTimeout(function () {
      var id = c.getAttribute('data-id'); lp = null;
      var v = (J.cache && J.cache[id]) || vcache[id]; if (!v) return;
      if (navigator.vibrate) try { navigator.vibrate(20); } catch (er) {}
      c.__pinLp = Date.now();
      J.cacheVideo && J.cacheVideo(v); J.openMore(id);
    }, 550) };
  }
  function lpMove(e) { if (!lp) return; var t = e.touches ? e.touches[0] : e; if (Math.abs(t.clientX - lp.x) > 10 || Math.abs(t.clientY - lp.y) > 10) lpEnd(); }
  function lpEnd() { if (lp) { clearTimeout(lp.t); lp = null; } }
  document.addEventListener('touchstart', lpStart, { passive: true });
  document.addEventListener('touchmove', lpMove, { passive: true });
  document.addEventListener('touchend', lpEnd, { passive: true });
  document.addEventListener('touchcancel', lpEnd, { passive: true });
  // a long-press must not also open the player
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('#profileGrid .cell');
    if (c && c.__pinLp && Date.now() - c.__pinLp < 800) { e.stopPropagation(); e.preventDefault(); c.__pinLp = 0; }
  }, true);
  document.addEventListener('contextmenu', function (e) { if (on() && e.target.closest && e.target.closest('#profileGrid .cell')) e.preventDefault(); });

  function css() {
    if (document.getElementById('pin200css')) return;
    var st = document.createElement('style'); st.id = 'pin200css';
    st.textContent = '.grid .cell .pinlbl{position:absolute;left:4px;top:4px;background:#fe2c55;color:#fff;font-style:normal;font-size:10px;font-weight:700;line-height:15px;border-radius:3px;padding:0 5px;z-index:2;pointer-events:none}';
    document.head.appendChild(st);
  }
  function start() {
    css();
    var g = document.getElementById('profileGrid');
    if (g) new MutationObserver(function () { if (!busy) apply(); }).observe(g, { childList: true });
    if (!wrapMore()) { var n = 0, t = setInterval(function () { if (wrapMore() || ++n > 100) clearInterval(t); }, 100); }
    if (!wrapDelete()) { var m = 0, t2 = setInterval(function () { if (wrapDelete() || ++m > 100) clearInterval(t2); }, 100); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.JR200 = { on: on, pins: myPins, pinsOf: pinsOf, toggle: toggle, apply: apply, MAX: MAX };
})();
