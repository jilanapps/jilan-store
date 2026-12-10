/* Jilan Reels v1.8.3 — Following / Followers lists.
 * Tap "Following" or "Followers" on YOUR profile: a list opens (30 at a time,
 * "Show more"), with Follow / Following / Follow back buttons; tap a person to
 * open their profile. Blocked and deleted accounts are hidden.
 * Other people's lists need a server rule change, so for now their profile
 * shows a short message instead.
 */
(function () {
  'use strict';
  var PAGE = 30;
  function JR() { return window.JR; }
  function Api() { return window.JRApi; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return JR().esc(s == null ? '' : String(s)); }
  function toast(t) { JR().toast(t); }

  // One page of my follows. kind 'following' = people I follow, 'followers' = people who follow me.
  // The query asks only for docs with from==me / to==me, so the existing rules allow it.
  function page(kind, after) {
    var me = Api().me.uid, f = kind === 'following' ? 'from' : 'to';
    var q = window.JRAuth.db.collection('follows').where(f, '==', me).limit(PAGE);
    if (after) q = q.startAfter(after);
    return q.get().then(function (s) {
      var rows = s.docs.map(function (d) { var x = d.data() || {}; return { uid: kind === 'following' ? x.to : x.from, at: x.at && x.at.toMillis ? x.at.toMillis() : 0 }; });
      return { rows: rows, last: s.docs.length ? s.docs[s.docs.length - 1] : null, done: s.docs.length < PAGE };
    });
  }
  var ucache = {};
  function user(u) {
    if (ucache[u]) return Promise.resolve(ucache[u]);
    return Api().getUser(u).then(function (x) { if (x) ucache[u] = x; return x; }).catch(function () { return null; });
  }
  function btnHtml(u, kind) {
    var f = Api().isFollowing(u);
    var label = f ? 'Following' : (kind === 'followers' ? 'Follow back' : 'Follow');
    return '<button class="bigbtn small' + (f ? ' alt' : '') + ' fl-btn" style="width:auto;padding:0 14px;flex:none" data-fu="' + esc(u) + '">' + label + '</button>';
  }
  function rowHtml(u, x, kind) {
    return '<div class="comment fl-row" style="align-items:center" data-row="' + esc(u) + '">' +
      '<button class="fl-open" data-u="' + esc(u) + '" style="display:flex;gap:10px;align-items:center;flex:1;min-width:0;background:none;border:0;padding:0;color:inherit;text-align:left;font:inherit">' +
      JR().avatarHtml(x.name, x.photo, u, 'sm') +
      '<div class="c-body" style="min-width:0"><div class="c-text" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x.name) + (Api().isVerified(u) ? JR().ICON.verified : '') + '</div>' +
      '<div class="c-name">@' + esc(x.username) + '</div></div></button>' + btnHtml(u, kind) + '</div>';
  }

  function openList(kind) {
    var title = kind === 'following' ? 'Following' : 'Followers';
    JR().openSheet(JR().head(title) + '<div class="sh-body" id="flList"><div class="center" style="padding:30px"><div class="spinner"></div></div></div>', function (sh) {
      var box = $('#flList', sh), last = null, done = false, busy = false, shown = 0;
      function more() {
        if (busy || done) return; busy = true;
        var mb = $('.fl-more', box); if (mb) mb.textContent = 'Loading...';
        page(kind, last).then(function (p) {
          last = p.last; done = p.done;
          p.rows.sort(function (a, b) { return b.at - a.at; });
          var ids = p.rows.map(function (r) { return r.uid; }).filter(function (u) { return u && !Api().isBlocked(u); });
          return Promise.all(ids.map(user)).then(function (us) {
            if (!document.body.contains(box)) return;
            var sp = $('.center', box); if (sp) sp.remove();
            var m = $('.fl-more', box); if (m) m.remove();
            var html = '';
            ids.forEach(function (u, i) { if (us[i] && !$('[data-row="' + u + '"]', box)) { html += rowHtml(u, us[i], kind); shown++; } });
            box.insertAdjacentHTML('beforeend', html);
            if (!done) box.insertAdjacentHTML('beforeend', '<button class="bigbtn alt small fl-more" style="margin:10px auto;display:block;width:auto;padding:0 18px">Show more</button>');
            else if (!shown) box.insertAdjacentHTML('beforeend', '<div class="empty small fl-empty"><b>' + (kind === 'following' ? 'You are not following anyone yet' : 'No followers yet') + '</b>' +
              '<span>' + (kind === 'following' ? 'Follow people to see their reels in Following.' : 'When people follow you, they will show here.') + '</span></div>');
          });
        }).catch(function (e) {
          var sp = $('.center', box); if (sp) sp.remove();
          var m = $('.fl-more', box); if (m) m.remove();
          box.insertAdjacentHTML('beforeend', '<div class="empty small"><b>Could not load the list.</b><span>Check your internet and try again.</span></div>');
          done = true;
          if (window.console) console.warn('follow list', e);
        }).then(function () { busy = false; });
      }
      box.addEventListener('click', function (ev) {
        var t = ev.target;
        if (t.closest('.fl-more')) { more(); return; }
        var b = t.closest('.fl-btn');
        if (b) {
          var u = b.dataset.fu; if (b.disabled) return;
          var on = !Api().isFollowing(u); b.disabled = true;
          Api().setFollow(u, on).then(function () {
            b.outerHTML = btnHtml(u, kind);
            toast(on ? 'Following' : 'Unfollowed');
            if (JR().afterFollow) JR().afterFollow(u, on);
          }).catch(function (e) { b.disabled = false; toast(JR().errMsg(e)); });
          return;
        }
        var o = t.closest('.fl-open');
        if (o) { var id = o.dataset.u; JR().closeSheet(function () { JR().openProfile(id); }); }
      });
      more();
    });
  }

  function tap(kind) {
    var a = Api(), j = JR(); if (!a || !j) return;
    var of = j.profileOf ? j.profileOf() : null;
    if (!a.me || !of || of !== a.me.uid) { toast('Only you can see these lists for now.'); return; }
    openList(kind);
  }
  function wire() {
    var fg = document.getElementById('stFollowing'), fr = document.getElementById('stFollowers');
    [[fg, 'following'], [fr, 'followers']].forEach(function (p) {
      var el = p[0] && p[0].parentNode; if (!el || el.dataset.flw) return;
      el.dataset.flw = '1'; el.style.cursor = 'pointer'; el.setAttribute('role', 'button');
      el.addEventListener('click', function () { tap(p[1]); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  window.JRFL = { openList: openList, tap: tap, _page: page };
})();
