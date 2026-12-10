/* Jilan Reels v1.9.0 — TikTok-style extras (all on the phone, no new server rules):
 * - Update: Settings row shows app + web version; checks the APK (Android shell) and
 *   the web version (version.json "web"); "Update now" refreshes the app files and reloads.
 *   A small "New update available" pill on the feed (dismiss = hidden for that version).
 * - Share sheet: WhatsApp, Facebook, Copy link, QR code, More.
 * - Playback speed (0.5x-2x) in the video Options sheet.
 * - Long-press a reel = Options sheet. Auto-scroll to the next reel (Settings).
 * - Pull down at the top of the feed = refresh.
 * - Quick emoji bar in comments; @mentions open the profile.
 */
(function () {
  'use strict';
  var WEB_VER = '1.9.12';
  function JR() { return window.JR; }
  function Api() { return window.JRApi; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return JR() ? JR().esc(s == null ? '' : String(s)) : String(s); }
  function toast(t) { if (JR()) JR().toast(t); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function shell() { return !!(window.Android && Android.checkUpdate); }
  function apkVer() { try { return (window.Android && Android.appVersion) ? Android.appVersion() : ''; } catch (e) { return ''; } }
  function newer(a, b) { // a > b ?
    var x = String(a || '').split('.').map(Number), y = String(b || '').split('.').map(Number);
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var p = x[i] || 0, q = y[i] || 0; if (p !== q) return p > q; }
    return false;
  }
  function openUrl(u) {
    if (window.Android && Android.openLink) { try { Android.openLink(u); return; } catch (e) {} }
    window.open(u, '_blank');
  }

  /* ---------- update ---------- */
  var st = { web: '', apk: '' };
  function anyNew() { return st.apk || (st.web && newer(st.web, WEB_VER) ? st.web : ''); }
  function checkWeb() {
    return fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      st.web = (j && j.web) || ''; return st.web && newer(st.web, WEB_VER);
    }).catch(function () { return null; });
  }
  function refreshWeb() {
    toast('Updating...');
    var p = Promise.resolve();
    if ('caches' in window) p = caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return /^jrp?-shell-/.test(k); }).map(function (k) { return caches.delete(k); })); });
    p.then(function () { return navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration() : null; })
      .then(function (r) { return r && r.update ? r.update().catch(function () {}) : null; })
      .catch(function () {}).then(function () { location.reload(); });
  }
  function checkNow(manual) {
    if (shell()) { try { Android.checkUpdate(); } catch (e) {} }   // APK: the shell shows its own dialog / toast
    checkWeb().then(function (isNew) {
      if (isNew) { updateSheet(); return; }
      if (manual && !shell()) toast(isNew === null ? "Couldn't check for updates. Check your internet." : 'Jilan Reels is up to date (v' + WEB_VER + ')');
    });
  }
  function updateSheet() {
    JR().openSheet(JR().head('New update') + '<div class="sh-body"><div class="field"><label>Jilan Reels v' + esc(st.web) + ' is ready. You have v' + WEB_VER + '.</label></div>' +
      '<button class="bigbtn" id="u19now" style="margin:6px 16px 14px;width:calc(100% - 32px)">Update now</button></div>', function (sh) {
      $('#u19now', sh).addEventListener('click', refreshWeb);
    });
  }
  function apkAvailable(v) { st.apk = v || ''; pill(); }
  function updateRowHtml(av) {
    if (av) st.apk = av;
    var I = (JR() && JR().ICON) || {}, a = apkVer(), n = anyNew();
    return '<button class="opt" data-a="update">' + (I.refresh || '') + 'Update' + (n ? ' <b style="color:var(--accent,#fe2c55)">· New version ready</b>' : '') +
      '<span class="muted" style="display:block;font-size:12px;margin-left:auto">' + (a ? 'App v' + esc(a) + ' · ' : '') + 'Web v' + WEB_VER + '</span></button>';
  }
  function pill() {
    var n = anyNew(); if (!n || ls('jr19-dis') === n) return;
    var home = $('#screen-home'); if (!home || $('#u19pill')) return;
    var d = document.createElement('div'); d.id = 'u19pill'; d.className = 'u19pill';
    d.innerHTML = '<span>New update available</span><button class="u19go">Update</button><button class="u19x" aria-label="Close">&times;</button>';
    home.appendChild(d);
    $('.u19go', d).addEventListener('click', function () { d.remove(); if (st.apk && shell()) { try { Android.checkUpdate(); } catch (e) {} } else refreshWeb(); });
    $('.u19x', d).addEventListener('click', function () { ls('jr19-dis', n); d.remove(); });
  }
  setTimeout(function () { checkWeb().then(function () { pill(); }); }, 5000);

  /* ---------- share sheet ---------- */
  var qrP = null;
  function loadQr() {
    if (window.qrcode) return Promise.resolve();
    return qrP || (qrP = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'vendor/qr/qrcode.min.js?v=' + WEB_VER; s.onload = ok; s.onerror = function () { qrP = null; no(new Error('Could not load. Check your internet.')); }; document.body.appendChild(s); }));
  }
  function qrSvg(text) { var q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 6, margin: 4, scalable: true }); }
  function shareSheet(o) {
    var I = JR().ICON;
    JR().openSheet(JR().head(o.title || 'Share') + '<div class="sh-body"><div class="opt-row share19">' +
      '<button class="mini" data-s="wa"><span class="s19 wa">W</span><span>WhatsApp</span></button>' +
      '<button class="mini" data-s="fb"><span class="s19 fb">f</span><span>Facebook</span></button>' +
      '<button class="mini" data-s="copy">' + (I.link || I.share) + '<span>Copy link</span></button>' +
      '<button class="mini" data-s="qr"><span class="s19 qr">QR</span><span>QR code</span></button>' +
      '<button class="mini" data-s="more">' + I.share + '<span>More</span></button></div><div id="qr19"></div></div>', function (sh) {
      $$('[data-s]', sh).forEach(function (b) {
        b.addEventListener('click', function () {
          var s = b.dataset.s;
          if (s === 'wa') openUrl('https://wa.me/?text=' + encodeURIComponent(o.text));
          else if (s === 'fb') openUrl('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(o.url));
          else if (s === 'copy') { JR().copyText(o.text); toast('Link copied'); }
          else if (s === 'more') {
            if (window.Android && Android.shareText) { try { Android.shareText(o.text); return; } catch (e) {} }
            if (navigator.share) { navigator.share({ title: 'Jilan Reels', text: o.text }).catch(function () {}); return; }
            JR().copyText(o.text); toast('Link copied');
          } else if (s === 'qr') {
            var box = $('#qr19', sh); box.innerHTML = '<div class="center" style="padding:20px"><div class="spinner"></div></div>';
            loadQr().then(function () {
              box.innerHTML = '<div class="qr19box">' + qrSvg(o.url) + '</div><div class="muted" style="text-align:center;font-size:12px;padding:6px 16px 14px">Scan with a phone camera to open</div>';
            }).catch(function (e) { box.innerHTML = '<div class="empty small"><b>' + esc(e.message) + '</b></div>'; });
          }
        });
      });
      if (o.qr) $('[data-s=qr]', sh).click();
    });
  }

  /* ---------- settings extras ---------- */
  function autoOn() { return ls('jr19-auto') === '1'; }
  function settingsHtml() {
    var I = (JR() && JR().ICON) || {};
    return '<div class="opt-sec">Playback</div>' +
      '<button class="opt" data-a="j19auto">' + (I.play || '') + 'Auto-scroll to next video: <b>' + (autoOn() ? 'On' : 'Off') + '</b></button>' +
      (Api() && Api().me ? '<button class="opt" data-a="j19qr">' + (I.share || '') + 'My profile QR code</button>' : '');
  }
  function wireSettings(sh, on) {
    on('j19auto', function () { ls('jr19-auto', autoOn() ? '0' : '1'); toast(autoOn() ? 'Auto-scroll is on' : 'Auto-scroll is off'); });
    on('j19qr', function () {
      var u = Api().me.username, url = (window.JR_HOME_URL || (location.origin + location.pathname)).split('#')[0] + '#u=' + u;
      shareSheet({ title: 'My profile', url: url, text: '@' + u + ' on Jilan Reels\n' + url, qr: true });
    });
  }

  /* ---------- playback speed (Options sheet) ---------- */
  var speed = 1;
  function applySpeed(v) { try { v.playbackRate = speed; } catch (e) {} }
  document.addEventListener('play', function (e) { if (e.target && e.target.tagName === 'VIDEO' && e.target.closest('.reel')) applySpeed(e.target); }, true);
  function wrapMore() {
    var X = window.JRX; if (!X || X.__19) return; X.__19 = true;
    var mh = X.moreHtml, wm = X.wireMore;
    X.moreHtml = function (v) {
      var h = mh.apply(this, arguments);
      if (window.JRLib && JRLib.isPhoto && JRLib.isPhoto(v)) return h;
      return h + '<div class="sp19"><span>Speed</span>' + [0.5, 1, 1.5, 2].map(function (s) { return '<button data-sp="' + s + '" class="' + (s === speed ? 'on' : '') + '">' + s + 'x</button>'; }).join('') + '</div>';
    };
    X.wireMore = function (sh, v) {
      wm.apply(this, arguments);
      $$('[data-sp]', sh).forEach(function (b) {
        b.addEventListener('click', function () {
          speed = +b.dataset.sp; $$('[data-sp]', sh).forEach(function (x) { x.classList.toggle('on', x === b); });
          $$('.reel video').forEach(applySpeed); toast('Speed ' + speed + 'x');
        });
      });
    };
  }

  /* ---------- long-press = Options, auto-scroll, pull-to-refresh ---------- */
  var lp = null;
  function lpStart(e) {
    var r = e.target.closest && e.target.closest('.reel'); if (!r || e.target.closest('button,a,input,.info,.actions')) return;
    var t = e.touches ? e.touches[0] : e; var x = t.clientX, y = t.clientY;
    lp = { x: x, y: y, id: r.dataset.id, t: setTimeout(function () { lp = null; if (navigator.vibrate) try { navigator.vibrate(20); } catch (er) {} JR().openMore(r.dataset.id); }, 550) };
  }
  function lpMove(e) { if (!lp) return; var t = e.touches ? e.touches[0] : e; if (Math.abs(t.clientX - lp.x) > 10 || Math.abs(t.clientY - lp.y) > 10) lpEnd(); }
  function lpEnd() { if (lp) { clearTimeout(lp.t); lp = null; } }
  document.addEventListener('touchstart', lpStart, { passive: true });
  document.addEventListener('touchmove', lpMove, { passive: true });
  document.addEventListener('touchend', lpEnd, { passive: true });
  document.addEventListener('touchcancel', lpEnd, { passive: true });
  document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('.reel') && !e.target.closest('.info')) e.preventDefault(); });

  var lastT = new WeakMap();
  document.addEventListener('timeupdate', function (e) {
    var v = e.target; if (!v || v.tagName !== 'VIDEO') return;
    var r = v.closest('.reel'); if (!r) return;
    var prev = lastT.get(v) || 0; lastT.set(v, v.currentTime);
    var d = window.JRT ? JRT.effDur(v) : v.duration;
    if (!autoOn() || !d || d < 2) return;
    if (prev > d - 0.8 && v.currentTime < 0.6) next(r);
  }, true);
  function next(r) {
    var n = r.nextElementSibling; while (n && !n.classList.contains('reel')) n = n.nextElementSibling;
    if (!n) return;
    var feed = r.parentNode; if (feed && feed.scrollTo) feed.scrollTo({ top: n.offsetTop, behavior: 'smooth' }); else n.scrollIntoView({ behavior: 'smooth' });
  }

  var pr = null;
  function prStart(e) { var f = $('#feed'); if (!f || !e.target.closest || !e.target.closest('#feed') || f.scrollTop > 2 || $('#sheet:not(.hidden)')) return; pr = { y: e.touches[0].clientY, d: 0 }; }
  function prMove(e) {
    if (!pr) return; pr.d = e.touches[0].clientY - pr.y;
    var ind = $('#pr19'); if (pr.d > 20) { if (!ind) { ind = document.createElement('div'); ind.id = 'pr19'; ind.className = 'pr19'; ind.textContent = 'Pull to refresh'; $('#screen-home').appendChild(ind); } ind.textContent = pr.d > 90 ? 'Release to refresh' : 'Pull to refresh'; }
  }
  function prEnd() {
    if (!pr) return; var go = pr.d > 90; pr = null;
    var ind = $('#pr19');
    if (go && JR().resetFeed) { if (ind) ind.textContent = 'Refreshing...'; Promise.resolve(JR().resetFeed()).catch(function () {}).then(function () { setTimeout(function () { var i = $('#pr19'); if (i) i.remove(); }, 400); }); }
    else if (ind) ind.remove();
  }
  document.addEventListener('touchstart', prStart, { passive: true });
  document.addEventListener('touchmove', prMove, { passive: true });
  document.addEventListener('touchend', prEnd, { passive: true });

  /* ---------- comments: emoji bar + @mentions ---------- */
  var EMO = ['\u2764\uFE0F', '\uD83D\uDE02', '\uD83D\uDE0D', '\uD83D\uDD25', '\uD83D\uDC4F', '\uD83D\uDE22', '\uD83D\uDE2E', '\uD83E\uDD32', 'MashaAllah', 'SubhanAllah'];
  function addEmoBar() {
    var inp = document.getElementById('cInput'); if (!inp || inp.dataset.e19) return;
    inp.dataset.e19 = '1';
    var bar = document.createElement('div'); bar.className = 'emo19';
    bar.innerHTML = EMO.map(function (x) { return '<button type="button" data-em="' + x + '">' + x + '</button>'; }).join('');
    var row = inp.closest('.c-input'); row.parentNode.insertBefore(bar, row);
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-em]'); if (!b) return;
      if (Api() && !Api().me) { inp.focus(); return; }
      var t = b.dataset.em, s = inp.selectionStart == null ? inp.value.length : inp.selectionStart, en = inp.selectionEnd == null ? s : inp.selectionEnd;
      var add = (s > 0 && inp.value[s - 1] !== ' ' ? ' ' : '') + t + ' ';
      var nv = (inp.value.slice(0, s) + add + inp.value.slice(en)).slice(0, +inp.maxLength > 0 ? +inp.maxLength : 150);
      inp.value = nv; inp.focus(); try { inp.setSelectionRange(s + add.length, s + add.length); } catch (er) {}
    });
  }
  function watchSheet() {
    var sh = document.getElementById('sheet'); if (!sh) return;
    new MutationObserver(addEmoBar).observe(sh, { childList: true, subtree: true });
    sh.addEventListener('click', function (e) {
      var m = e.target.closest && e.target.closest('.mention'); if (!m) return;
      e.stopPropagation();
      Api().uidForUsername(m.dataset.un).then(function (u) { if (u) JR().closeSheet(function () { JR().openProfile(u); }); else toast('Account not found.'); });
    });
  }

  function init() { wrapMore(); watchSheet(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.JR19 = { WEB_VER: WEB_VER, shareSheet: shareSheet, updateRowHtml: updateRowHtml, checkNow: checkNow, apkAvailable: apkAvailable, settingsHtml: settingsHtml, wireSettings: wireSettings,
    _newer: newer, _st: st, _pill: pill, _refreshWeb: refreshWeb, _speed: function () { return speed; } };
})();
