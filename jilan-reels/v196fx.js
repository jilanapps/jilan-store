/* Jilan Reels 1.9.6 — v196fx.js
 * Plays posts whose edits were saved as data (post field "fx", rules v1.9):
 * start/end trim, speed, filter, text + stickers, captions, voice-over.
 * The original file is untouched; this script applies the edits while it plays
 * (feed, profile, deep links, offline). Exposes window.JRFX.
 */
(function () {
  'use strict';
  if (window.JRFX) return;
  var FILTERS = { vivid: 'saturate(1.6) contrast(1.1)', warm: 'sepia(0.25) saturate(1.35) brightness(1.05)', cool: 'saturate(1.1) hue-rotate(12deg) brightness(1.03)',
    bw: 'grayscale(1) contrast(1.15)', sepia: 'sepia(0.9) contrast(1.05)', vintage: 'sepia(0.4) contrast(0.92) brightness(1.06) saturate(0.85)',
    fade: 'contrast(0.8) brightness(1.12) saturate(0.7)', beauty: 'brightness(1.08) saturate(1.1)', neon: 'saturate(2.2) contrast(1.3) hue-rotate(-15deg)',
    vhs: 'saturate(1.3) contrast(1.1) brightness(1.05)', dramatic: 'contrast(1.5) saturate(1.2) brightness(0.9)', cinema: 'contrast(1.15) saturate(1.1) sepia(0.15)',
    hearts: 'brightness(1.05) saturate(1.15)', sparkle: 'brightness(1.06) saturate(1.2)' };
  // simple overlay looks (same idea as the editor's canvas overlay)
  var OVS = { warm: 'warm', cool: 'cool', vintage: 'vig', fade: 'wash', beauty: 'glow', dramatic: 'vig2', cinema: 'bars' };
  var VO_RE = /^https:\/\/res\.cloudinary\.com\/rw1wri3w\/video\/upload\/[A-Za-z0-9_\/-]{1,200}$/;
  var COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
  var AU_RE = /^[A-Za-z0-9]{1,20}$/;   // 1.9.13: Audius track id (Free music), streamed from Audius
  var store = new WeakMap();

  function num(x, d, lo, hi) { x = +x; if (!isFinite(x)) x = d; return Math.max(lo, Math.min(hi, x)); }
  function parse(str) {
    var o; try { o = JSON.parse(str); } catch (e) { return null; }
    if (!o || typeof o !== 'object' || o.v !== 1) return null;
    var f = { s: num(o.s, 0, 0, 36000), e: num(o.e, 0, 0, 36000), sp: [0.5, 1, 2].indexOf(+o.sp) >= 0 ? +o.sp : 1,
      filter: FILTERS[o.f] || '', ov: OVS[o.f] || '', it: [], cc: [], vo: (typeof o.vo === 'string' && VO_RE.test(o.vo)) ? o.vo : '', vv: num(o.vv, 1, 0, 1) };
    if (!(f.e > f.s + 0.2)) f.e = 0;
    if (!f.vo) f.vv = 1;
    // 1.9.13 "Add sound": music on top of the clip. mu = Cloudinary sound, au = Audius track; as = start in the song,
    // md = length of the chosen part (loops), mv = volume of the clip's own sound under the music
    f.mu = (typeof o.mu === 'string' && VO_RE.test(o.mu)) ? o.mu : ((typeof o.au === 'string' && AU_RE.test(o.au)) ? 'https://api.audius.co/v1/tracks/' + o.au + '/stream?app_name=JilanReels' : '');
    f.as = f.mu ? num(o.as, 0, 0, 36000) : 0; f.md = f.mu ? num(o.md, 0, 0, 600) : 0; f.mv = f.mu ? num(o.mv, 0.3, 0, 1) : 1;
    if (Array.isArray(o.it)) f.it = o.it.slice(0, 30).map(function (x) {
      return { t: String(x && x.t || '').slice(0, 80), x: num(x.x, 0.5, 0, 1), y: num(x.y, 0.5, 0, 1), z: num(x.z, 0.06, 0.02, 0.3),
        c: COLOR_RE.test(x.c) ? x.c : '#fff', b: !!x.b, r: num(x.r, 0, -7, 7) };
    }).filter(function (x) { return x.t; });
    if (Array.isArray(o.cc)) f.cc = o.cc.slice(0, 40).map(function (c) { return { a: num(c.a, 0, 0, 36000), b: num(c.b, 0, 0, 36000), t: String(c && c.t || '').slice(0, 80) }; })
      .filter(function (c) { return c.t && c.b > c.a; });
    return f;
  }
  function get(v) {
    if (!v || v.tagName !== 'VIDEO' || !v.dataset || !v.dataset.fx) return null;
    var s = store.get(v);
    if (s && s.raw === v.dataset.fx) return s;
    var f = parse(v.dataset.fx); if (!f) return null;
    s = { raw: v.dataset.fx, f: f, layer: null, audio: null };
    store.set(v, s); setup(v, s); return s;
  }
  function endOf(v, f) { var d = isFinite(v.duration) ? v.duration : 0; return f.e > 0 ? (d ? Math.min(f.e, d) : f.e) : d; }

  function setup(v, s) {
    var f = s.f;
    v.style.filter = f.filter || '';
    try { v.preservesPitch = true; v.mozPreservesPitch = true; v.webkitPreservesPitch = true; } catch (e) {}
    if (f.it.length || f.cc.length || f.ov) {
      var lay = document.createElement('div'); lay.className = 'fxo' + (f.ov ? ' ov-' + f.ov : ''); lay.setAttribute('aria-hidden', 'true');
      f.it.forEach(function (it) {
        var el = document.createElement('span'); el.className = 'fxo-i' + (it.b ? ' bg' : ''); el.textContent = it.t;
        el.style.color = it.c; el._it = it; lay.appendChild(el);
      });
      var cap = document.createElement('div'); cap.className = 'fxo-cc hidden'; lay.appendChild(cap); s.cap = cap;
      v.insertAdjacentElement('afterend', lay); s.layer = lay;
      layout(v, s);
    }
    if (f.vo) {
      var a = new Audio(); a.preload = 'auto'; a.src = f.vo; a.crossOrigin = 'anonymous';
      a.onerror = function () { s.audio = null; try { v.volume = 1; } catch (e) {} };
      s.audio = a;
    }
    if (f.mu) {
      var m = new Audio(); m.preload = 'auto'; m.src = f.mu;
      m.onerror = function () { s.music = null; try { v.volume = s.f.vo ? s.f.vv : 1; } catch (e) {} };   // song gone: clip plays with its own sound
      s.music = m;
    }
  }
  // content box of an object-fit:cover video inside its element
  function box(v) {
    var cw = v.clientWidth, ch = v.clientHeight, vw = v.videoWidth || cw, vh = v.videoHeight || ch;
    if (!cw || !ch) return null;
    var fit = (getComputedStyle(v).objectFit || 'cover'), k = fit === 'contain' ? Math.min(cw / vw, ch / vh) : Math.max(cw / vw, ch / vh);
    var w = vw * k, h = vh * k;
    return { x: v.offsetLeft + (cw - w) / 2, y: v.offsetTop + (ch - h) / 2, w: w, h: h, cw: cw, ch: ch };
  }
  function layout(v, s) {
    if (!s.layer) return;
    var b = box(v); if (!b) return;
    var L = s.layer; L.style.left = v.offsetLeft + 'px'; L.style.top = v.offsetTop + 'px'; L.style.width = b.cw + 'px'; L.style.height = b.ch + 'px';
    var ox = b.x - v.offsetLeft, oy = b.y - v.offsetTop;
    Array.prototype.forEach.call(L.querySelectorAll('.fxo-i'), function (el) {
      var it = el._it, fs = Math.max(10, Math.round(it.z * b.h));
      el.style.fontSize = fs + 'px';
      el.style.left = (ox + it.x * b.w) + 'px'; el.style.top = (oy + it.y * b.h) + 'px';
      el.style.transform = 'translate(-50%,-50%)' + (it.r ? ' rotate(' + it.r + 'rad)' : '');
    });
    if (s.cap) { s.cap.style.fontSize = Math.round(b.h * 0.038) + 'px'; s.cap.style.top = (oy + b.h * 0.8) + 'px'; }
  }
  function syncMusic(v, s, hard) {
    var m = s.music; if (!m) return;
    var f = s.f; try { v.volume = f.vo ? Math.min(f.vv, f.mv) : f.mv; } catch (e) {}
    m.muted = v.muted;
    var md = f.md || (isFinite(m.duration) ? m.duration - f.as : 0); if (!(md > 0.5)) md = 0;
    var t = Math.max(0, (v.currentTime - f.s) / f.sp), want = f.as + (md ? t % md : t);
    if (isFinite(m.duration) && want > m.duration) { if (!m.paused) m.pause(); return; }
    if (hard || Math.abs(m.currentTime - want) > 0.4) { try { m.currentTime = want; } catch (e) {} }
    if (v.paused) { if (!m.paused) m.pause(); }
    else if (m.paused) m.play().catch(function () {});
  }
  function syncAudio(v, s, hard) {
    syncMusic(v, s, hard);
    var a = s.audio; if (!a) return;
    try { v.volume = s.f.vv; } catch (e) {}
    a.muted = v.muted; a.playbackRate = 1;
    var want = (v.currentTime - s.f.s) / s.f.sp;
    if (want < 0 || (isFinite(a.duration) && want > a.duration)) { if (!a.paused) a.pause(); return; }
    if (hard || Math.abs(a.currentTime - want) > 0.35) { try { a.currentTime = want; } catch (e) {} }
    if (v.paused) { if (!a.paused) a.pause(); }
    else if (a.paused) a.play().catch(function () {});
  }
  function tick(v, s) {
    var f = s.f, e = endOf(v, f);
    if (v.currentTime < f.s - 0.25) { try { v.currentTime = f.s; } catch (x) {} }
    if (e && v.currentTime >= e - 0.03) {
      if (v.loop) { try { v.currentTime = f.s; } catch (x) {} syncAudio(v, s, true); }
      else { v.pause(); try { v.dispatchEvent(new Event('ended')); } catch (x) {} }
    }
    if (s.cap) {
      var c = null;   // captions are timed on the original clip time (like the editor)
      for (var i = 0; i < f.cc.length; i++) if (v.currentTime >= f.cc[i].a && v.currentTime <= f.cc[i].b) { c = f.cc[i]; break; }
      if (c) { if (s.cap.textContent !== c.t) s.cap.textContent = c.t; s.cap.classList.remove('hidden'); } else s.cap.classList.add('hidden');
    }
    syncAudio(v, s, false);
  }
  function onEv(ev) {
    var v = ev.target, s = get(v); if (!s) return;
    var t = ev.type;
    if (t === 'loadedmetadata' || t === 'play') {
      if (v.playbackRate === 1 || t === 'loadedmetadata') v.playbackRate = s.f.sp;
      if (v.currentTime < s.f.s - 0.1) { try { v.currentTime = s.f.s; } catch (x) {} }
      layout(v, s);
    }
    if (t === 'timeupdate' || t === 'play' || t === 'playing') tick(v, s);
    if (t === 'pause' && s.audio) s.audio.pause();
    if (t === 'pause' && s.music) s.music.pause();
    if (t === 'seeked' || t === 'volumechange') syncAudio(v, s, t === 'seeked');
  }
  ['loadedmetadata', 'play', 'playing', 'pause', 'timeupdate', 'seeked', 'volumechange'].forEach(function (n) { document.addEventListener(n, onEv, true); });
  window.addEventListener('resize', function () {
    Array.prototype.forEach.call(document.querySelectorAll('video[data-fx]'), function (v) { var s = store.get(v); if (s) layout(v, s); });
  });
  // smooth end-of-clip loop (timeupdate is only ~4 per second)
  (function loop() {
    Array.prototype.forEach.call(document.querySelectorAll('video[data-fx]'), function (v) {
      if (v.paused) return; var s = get(v); if (!s) return; var e = endOf(v, s.f);
      if (e && v.currentTime >= e - 0.06) tick(v, s);
    });
    setTimeout(loop, 80);
  })();

  window.JRFX = {
    parse: parse,
    frac: function (v) { var s = get(v); if (!s) return 0; var e = endOf(v, s.f); return e > s.f.s ? Math.max(0, Math.min(1, (v.currentTime - s.f.s) / (e - s.f.s))) : 0; },
    startOf: function (vd) { var f = vd && vd.fx ? parse(vd.fx) : null; return f ? f.s : 0; },
    endOf: function (vd) { var f = vd && vd.fx ? parse(vd.fx) : null; return f ? f.e : 0; }
  };

  // progress / auto-scroll helpers from v192 (JRT) see the kept part
  if (window.JRT) {
    var eff = JRT.effDur;
    JRT.effDur = function (v) { var s = get(v); return s ? (endOf(v, s.f) || v.duration) : eff(v); };
  }
  // watermarked download: only the kept part
  var L = window.JRLib;
  if (L && L.downloadUrl && L.trimEndFor) {
    var te = L.trimEndFor, du = L.downloadUrl, lastS = 0;
    L.trimEndFor = function (vd) { var f = vd && vd.fx ? parse(vd.fx) : null; lastS = f ? f.s : 0; return f ? (f.e || 0) : te(vd); };
    L.downloadUrl = function (url, un, endSec) {
      var u = du(url, un, endSec), so = lastS; lastS = 0;
      if (so > 0.05 && typeof u === 'string' && u.indexOf('/video/upload/') > 0 && u.indexOf('l_text') > 0) {   // 1.9.14: no so_ on plain original downloads
        var sx = 'so_' + (Math.round(so * 10) / 10);
        u = u.indexOf('/video/upload/eo_') > 0 ? u.replace('/video/upload/eo_', '/video/upload/' + sx + ',eo_') : u.replace('/video/upload/', '/video/upload/' + sx + '/');
      }
      return u;
    };
  }
})();
