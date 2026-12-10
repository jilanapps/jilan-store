/* Jilan Reels v1.9.3 — TikTok-style profile (layout only).
 * No banner, @username under avatar, plain stats, Edit/Share (own) or Follow/Message (others),
 * bio under buttons, icon tabs (sticky), play-count on grid cells. Loaded last; never changes data. */
(function () {
  'use strict';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var SV = function (p) { return '<svg viewBox="0 0 24 24">' + p + '</svg>'; };
  var IC = {
    videos: SV('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
    playlists: SV('<path d="M4 6h12M4 11h12M4 16h7"/><path d="M16 14.5v5l4-2.5z"/>'),
    qa: SV('<path d="M4 5h16v11H9l-5 4z"/><path d="M10 8.6a2 2 0 1 1 2.6 1.9c-.4.2-.6.5-.6.9v.3"/><path d="M12 13.4h.01"/>'),
    favs: SV('<path d="M6 3h12v18l-6-4-6 4z"/>'),
    liked: SV('<path d="M12 20s-7-4.4-9.2-8.6C1.4 8.6 3 5 6.4 5c2 0 3.2 1.1 3.9 2.2h3.4C14.4 6.1 15.6 5 17.6 5 21 5 22.6 8.6 21.2 11.4 19 15.6 12 20 12 20z"/>'),
    history: SV('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')
  };
  var LBL = { videos: 'Videos', playlists: 'Playlists', qa: 'Q&A', favs: 'Favourites', liked: 'Liked', history: 'History' };
  var PLAY = SV('<path d="M7 5v14l11-7z"/>');
  var QR = SV('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>');
  var SHARE = SV('<path d="M14 5l7 7-7 7v-4c-5 0-8 1.5-11 5 1-6 4-10 11-11z"/>');

  function api() { return window.JRApi; }
  function myUid() { var a = api(); return a && a.me ? a.me.uid : null; }
  function curUid() { try { return window.JR && JR.profileOf ? JR.profileOf() : null; } catch (e) { return null; } }
  function isMine() { var m = myUid(), c = curUid(); return !!m && (!c || c === m) && $('#profileBack') && $('#profileBack').classList.contains('hidden'); }
  function uname() { var t = ($('#profileUser') || {}).textContent || ''; return t.replace(/^@/, '').trim(); }
  function profileUrl(u) { return (window.JR_HOME_URL || (location.origin + location.pathname)).split('#')[0] + '#u=' + u; }
  function share(withQr) {
    var u = uname(); if (!u) return;
    var url = profileUrl(u), text = '@' + u + ' on Jilan Reels\n' + url;
    if (window.JR19 && JR19.shareSheet) { JR19.shareSheet({ title: isMine() ? 'Share profile' : 'Share @' + u, url: url, text: text, qr: !!withQr }); return; }
    if (navigator.share) navigator.share({ title: 'Jilan Reels', text: text }).catch(function () {});
  }

  function tabs() {
    var t = $('#pTabs'); if (!t) return;
    if (!t.classList.contains('ptabs-ic')) t.classList.add('ptabs-ic');
    $$('button[data-pt]', t).forEach(function (b) {
      var k = b.dataset.pt; if (!IC[k] || b.dataset.ic === k) return;
      b.dataset.ic = k; b.setAttribute('aria-label', LBL[k]); b.title = LBL[k]; b.innerHTML = IC[k];
    });
  }
  function head() {
    var h = $('#profileBody .profile-head'), act = $('#profileAction'); if (!h || !act) return;
    var row = act.parentNode, bio = $('#profileBio');
    if (!row.classList.contains('prow')) row.classList.add('prow');
    // buttons before bio (TikTok order)
    if (bio && row.nextElementSibling !== bio && bio.parentNode === h) h.insertBefore(row, bio);
    var mine = isMine();
    h.classList.toggle('pmine', mine);
    var sb = $('#profileShare');
    if (!sb) { sb = document.createElement('button'); sb.id = 'profileShare'; sb.type = 'button'; sb.addEventListener('click', function () { share(false); }); }
    var want = mine ? 'Share profile' : '';
    if (sb.dataset.m !== String(mine)) { sb.dataset.m = String(mine); sb.className = mine ? 'bigbtn alt small' : 'bigbtn alt small sq'; sb.innerHTML = mine ? want : SHARE; sb.setAttribute('aria-label', 'Share profile'); }
    var qb = $('#profileQr');
    if (mine && !qb) { qb = document.createElement('button'); qb.id = 'profileQr'; qb.type = 'button'; qb.className = 'bigbtn alt small sq'; qb.setAttribute('aria-label', 'Profile QR code'); qb.innerHTML = QR; qb.addEventListener('click', function () { share(true); }); }
    if (!mine && qb) { qb.remove(); qb = null; }
    // order: action, (message), share, qr
    var msg = $('#profileMsg');
    var want2 = [act]; if (msg && msg.parentNode === row) want2.push(msg); want2.push(sb); if (qb) want2.push(qb);
    var cur = Array.prototype.slice.call(row.children);
    var same = cur.length === want2.length && want2.every(function (el, i) { return cur[i] === el; });
    if (!same) want2.forEach(function (el) { row.appendChild(el); });
    // title = display name (TikTok shows the name in the top bar)
    var pn = $('#profileName'), ti = $('#profileTitle');
    if (pn && ti) { var nm = pn.innerHTML; if (nm && pn.textContent !== 'Account not found' && ti.innerHTML !== nm) ti.innerHTML = nm; }
  }
  function cells() {
    $$('#screen-profile .grid .cell > span').forEach(function (s) {
      var f = s.firstElementChild; if (!f || f.tagName.toLowerCase() !== 'svg' || s.dataset.pl) return;
      s.dataset.pl = '1'; f.outerHTML = PLAY;
    });
  }
  var queued = false;
  function run() { queued = false; try { tabs(); head(); cells(); } catch (e) {} }
  function kick() { if (!queued) { queued = true; requestAnimationFrame(run); } }
  function start() {
    var sc = document.getElementById('screen-profile'); if (!sc) return;
    sc.classList.add('tt-prof');
    new MutationObserver(kick).observe(sc, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
    kick();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.JR193P = { run: run, share: share, profileUrl: profileUrl };
})();
