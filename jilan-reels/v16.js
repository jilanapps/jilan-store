/* Jilan Reels v1.6 — v16.js
 * 1) Photo posts (gallery or camera) -> free Cloudinary image upload (same
 *    unsigned preset as videos) -> a normal "videos" doc with video.type = 'photo'.
 * 2) Download to phone (video mp4 / photo jpg). In the Android app the shell's
 *    DownloadManager bridge is used (v1.2+); older shells open the browser.
 * 3) Offline videos: "Save offline" keeps the file inside the app (IndexedDB),
 *    the Offline list plays it with no internet, shows space used, remove each.
 * Exposes window.JR16.
 */
(function () {
  'use strict';
  var L = window.JRLib;
  function JR() { return window.JR; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return L.esc(s); }
  function toast(m) { if (JR()) JR().toast(m); }
  function mb(b) { return (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + ' MB'; }

  /* ================= Download to phone ================= */
  function download(v) {
    if (!v || !v.video) return;
    var photo = L.isPhoto(v), un = String(v.ownerUsername || '').replace(/[^A-Za-z0-9_]/g, '');
    var url = photo ? L.photoDownloadUrl(v.video.url, v.ownerUsername) : L.downloadUrl(v.video.url, v.ownerUsername, L.trimEndFor ? L.trimEndFor(v) : 0);
    var name = 'jilan-reels-' + un + '-' + v.id + (photo ? '.jpg' : '.mp4');
    if (/^blob:/.test(v.video.url)) { url = v.video.url; }
    var A = window.Android;
    if (A && A.downloadFile && !/^blob:/.test(url)) {
      try { A.downloadFile(url, name, photo ? 'image/jpeg' : 'video/mp4'); toast(photo ? 'Downloading photo... see your notifications' : 'Downloading video... see your notifications'); return; } catch (e) {}
    }
    if (A && A.openLink && !/^blob:/.test(url)) { try { A.openLink(url); toast('Downloading in your browser...'); return; } catch (e) {} }
    var a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    toast('Download started');
  }

  /* ================= Offline store (IndexedDB) ================= */
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (ok, no) {
      if (!window.indexedDB) return no(new Error('Offline saving is not supported on this phone.'));
      var r = indexedDB.open('jr-offline', 1);
      r.onupgradeneeded = function () { var d = r.result; if (!d.objectStoreNames.contains('items')) d.createObjectStore('items', { keyPath: 'id' }); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { dbp = null; no(r.error || new Error('Offline storage is not available.')); };
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction('items', mode), st = t.objectStore('items'), out;
        var r = fn(st); if (r) r.onsuccess = function () { out = r.result; };
        t.oncomplete = function () { ok(out); }; t.onerror = function () { no(t.error); }; t.onabort = function () { no(t.error || new Error('Storage is full.')); };
      });
    });
  }
  function offAll() { return tx('readonly', function (st) { return st.getAll(); }).then(function (l) { return (l || []).sort(function (a, b) { return b.savedAt - a.savedAt; }); }); }
  function offHas(id) { return tx('readonly', function (st) { return st.getKey(id); }).then(function (k) { return k !== undefined; }, function () { return false; }); }
  function offDel(id) { return tx('readwrite', function (st) { return st.delete(id); }); }
  function metaOf(v) {
    var c = function (x) { return x && x.toMillis ? x.toMillis() : (typeof x === 'number' ? x : Date.now()); };
    return { id: v.id, ownerUid: v.ownerUid, ownerName: v.ownerName, ownerUsername: v.ownerUsername, ownerPhoto: '', caption: v.caption || '',
      tags: v.tags || [], likeCount: v.likeCount || 0, commentCount: v.commentCount || 0, views: v.views || 0, soundName: v.soundName || '',
      soundId: v.soundId || '', fx: v.fx || '',
      createdAt: c(v.createdAt), hidden: false,
      video: { type: L.isPhoto(v) ? 'photo' : undefined, url: v.video.url, thumb: v.video.thumb, duration: v.video.duration, publicId: v.video.publicId } };
  }
  var saving = {};
  function saveOffline(v) {
    if (!v || !v.video || saving[v.id]) return;
    if (/^blob:/.test(v.video.url)) { toast('Already saved offline'); return; }
    saving[v.id] = true;
    offHas(v.id).then(function (has) {
      if (has) { toast('Already in Offline videos'); return; }
      toast(L.isPhoto(v) ? 'Saving photo offline...' : 'Saving video offline...');
      var get = function (u) { return fetch(u, { mode: 'cors', credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('Could not save. Check your internet.'); return r.blob(); }); };
      var sg = window.JRSND && JRSND.segOf(v), muP = sg && !sg.au ? get(sg.url).catch(function () { return null; }) : Promise.resolve(null);
      return Promise.all([get(L.offlineUrl(v)), get(v.video.thumb).catch(function () { return null; }), muP]).then(function (bl) {
        var rec = { id: v.id, meta: metaOf(v), blob: bl[0], thumb: bl[1], bytes: bl[0].size + (bl[1] ? bl[1].size : 0) + (bl[2] ? bl[2].size : 0), savedAt: Date.now() };
        if (bl[2]) rec.mu = bl[2];
        return tx('readwrite', function (st) { return st.put(rec); }).then(function () { toast('Saved. Watch it in Offline videos, even without internet.'); });
      });
    }).catch(function (e) {
      toast(/quota|full/i.test(String(e && (e.name + e.message))) ? 'Phone storage is full. Remove some offline videos.' : ((e && e.message) || 'Could not save offline.'));
    }).then(function () { delete saving[v.id]; });
  }

  var urls = [];
  function freeUrls() { urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} }); urls = []; }
  function objUrl(b) { var u = URL.createObjectURL(b); urls.push(u); return u; }
  function asReel(rec) {
    var m = rec.meta, v = JSON.parse(JSON.stringify(m));
    v.video.url = objUrl(rec.blob);
    v.video.thumb = rec.thumb ? objUrl(rec.thumb) : (m.video.type === 'photo' ? v.video.url : '');
    v.createdAt = { toMillis: function () { return m.createdAt; } };
    if (rec.mu) v._muLocal = objUrl(rec.mu);   // 1.9.13: photo post sound saved with it
    v.offline = true;
    return v;
  }
  function openOffline() {
    if (!JR()) return;
    var I = JR().ICON;
    offAll().then(function (list) {
      freeUrls();
      var total = list.reduce(function (a, r) { return a + (r.bytes || 0); }, 0);
      var reels = list.map(asReel);
      var html = JR().head('Offline videos') + '<div class="sh-body off-body">' +
        '<div class="off-use" id="offUse">' + list.length + ' saved · ' + mb(total) + ' used</div>' +
        (list.length ? '<div class="off-grid">' + reels.map(function (v, i) {
          return '<div class="off-cell"><button class="off-open" data-i="' + i + '" style="background-image:url(\'' + esc(v.video.thumb) + '\')">' +
            (L.isPhoto(v) ? '<span class="off-badge">Photo</span>' : '<span class="off-badge">' + L.fmtTime(v.video.duration || 0) + '</span>') + '</button>' +
            '<div class="off-meta"><b>@' + esc(v.ownerUsername) + '</b><span>' + mb(list[i].bytes || 0) + '</span></div>' +
            '<button class="off-del" data-id="' + esc(v.id) + '">' + I.trash + 'Remove</button></div>';
        }).join('') + '</div>' : '<div class="empty small"><b>No offline videos yet</b><span>Open a reel, tap ••• and choose Save offline. It will play here without internet.</span></div>') +
        '</div>';
      JR().openSheet(html, function (sh) {
        $$('.off-open', sh).forEach(function (b) {
          b.addEventListener('click', function () {
            var i = +b.dataset.i;
            JR().closeSheet(function () { JR().remember(reels); JR().openPlayer(reels, i); });
          });
        });
        $$('.off-del', sh).forEach(function (b) {
          b.addEventListener('click', function () {
            offDel(b.dataset.id).then(function () { toast('Removed from Offline videos'); JR().closeSheet(function () { openOffline(); }); });
          });
        });
      });
      updateChip();
    }).catch(function (e) { toast((e && e.message) || 'Offline videos are not available.'); });
  }

  /* home chip when there is no internet */
  function updateChip() {
    var home = $('#screen-home'); if (!home) return;
    var c = $('#offChip');
    if (navigator.onLine) { if (c) c.remove(); return; }
    if (!c) {
      c = document.createElement('button'); c.id = 'offChip'; c.className = 'off-chip';
      c.innerHTML = 'No internet · <b>Offline videos</b>';
      c.addEventListener('click', openOffline);
      home.appendChild(c);
    }
  }
  window.addEventListener('online', updateChip);
  window.addEventListener('offline', updateChip);

  /* ================= Photo posts ================= */
  function shrink(file) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var W = img.naturalWidth, H = img.naturalHeight, k = Math.min(1, 1440 / Math.max(W, H));
        var c = document.createElement('canvas'); c.width = Math.max(2, Math.round(W * k)); c.height = Math.max(2, Math.round(H * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? ok({ blob: b, w: c.width, h: c.height }) : no(new Error('Could not read this photo.')); }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('Could not open this photo.')); };
      img.src = url;
    });
  }
  function uploadPhoto(blob, onProgress) {
    var c = window.JR_CLOUDINARY || {};
    return new Promise(function (ok, no) {
      if (!c.cloudName || !c.uploadPreset) return no(new Error('Upload is not set up.'));
      if (blob.size > 10 * 1024 * 1024) return no(new Error('This photo is too big.'));
      var fd = new FormData(); fd.append('file', blob, 'photo.jpg'); fd.append('upload_preset', c.uploadPreset);
      var x = new XMLHttpRequest(); x.open('POST', L.imageUploadUrl(c.cloudName));
      x.upload.onprogress = function (e) { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
      x.onload = function () {
        try { var r = JSON.parse(x.responseText); if (x.status !== 200) throw new Error((r.error && r.error.message) || 'Upload failed.'); ok(L.pickPhotoUpload(r, c.cloudName)); }
        catch (e) { no(e); }
      };
      x.onerror = function () { no(new Error('Upload failed. Check your internet.')); };
      x.send(fd);
    });
  }
  function photoComposer(file, keep) {
    if (!keep && !/^image\//.test(file.type || 'image/')) { toast('Please choose a photo.'); return; }
    (keep ? Promise.resolve(keep.p) : shrink(file)).then(function (p) {
      var prev = keep ? keep.prev : URL.createObjectURL(p.blob), busy = false, snd = keep ? keep.snd : null, SND = window.JRSND;
      // 1.9.13 "Add sound": the picker uses the same sheet, so this sheet is re-opened with what was typed
      JR().openSheet(JR().head('New photo post') + '<div class="sh-body ph-body">' +
        '<img class="ph-prev" src="' + prev + '" alt="">' +
        (SND ? SND.chipHtml(snd) : '') +
        '<div class="field"><textarea id="phCap" maxlength="' + L.MAX_CAPTION + '" placeholder="Write a caption... add #hashtags"></textarea></div>' +
        '<label class="check"><input type="checkbox" id="phSafe"> This photo has no nudity, sexual or violent content. I follow the <a href="guidelines.html" target="_blank">Community Guidelines</a>.</label>' +
        '<div id="phStat" class="note"></div><button class="bigbtn small" id="phPost">Post photo</button></div>', function (sh) {
        if (keep) { $('#phCap', sh).value = keep.cap || ''; $('#phSafe', sh).checked = !!keep.safe; }
        var pv = null;
        if (snd && SND) { pv = SND.audioEl(snd); pv.loop = true; pv.play().catch(function () {}); }
        var stopPv = function () { if (pv) { try { pv.pause(); } catch (e) {} pv = null; } };
        var w = setInterval(function () { if (!document.body.contains(sh) || !$('#phPost', sh) || sh.classList.contains('hidden')) { clearInterval(w); stopPv(); } }, 400);
        if (SND) SND.wireChip(sh, function () {
          if (busy) return; stopPv();
          var st0 = { cap: $('#phCap', sh).value, safe: $('#phSafe', sh).checked };
          JR().closeSheet(function () {
            SND.pick({ title: 'Add sound' }).then(function (x) { photoComposer(null, { p: p, prev: prev, snd: x, cap: st0.cap, safe: st0.safe }); },
              function () { photoComposer(null, { p: p, prev: prev, snd: snd, cap: st0.cap, safe: st0.safe }); });
          });
        }, function () { if (busy) return; stopPv(); var k = { cap: $('#phCap', sh).value, safe: $('#phSafe', sh).checked }; JR().closeSheet(function () { photoComposer(null, { p: p, prev: prev, snd: null, cap: k.cap, safe: k.safe }); }); });
        $('#phPost', sh).addEventListener('click', function () {
          if (busy) return;
          var Api = window.JRApi, cap = L.cleanText($('#phCap', sh).value, L.MAX_CAPTION), st = $('#phStat', sh), btn = this;
          if (!$('#phSafe', sh).checked) { toast('Please tick the box first.'); return; }
          if (L.badWord(cap)) { toast(L.BAD_MSG); return; }
          busy = true; btn.disabled = true; btn.textContent = 'Posting...';
          var ex = null;
          var sndUp = snd && SND ? SND.ensureUploaded(snd, function (f) { st.textContent = 'Uploading sound... ' + Math.round(f * 100) + '%'; }).then(function (url) {
            ex = { fx: SND.fxFor(snd, url), soundName: snd.name };
            if (snd.soundId) ex.soundId = snd.soundId; else if (snd.au) ex.soundId = 'au' + snd.au;
          }) : Promise.resolve();
          sndUp.then(function () { return uploadPhoto(p.blob, function (f) { st.textContent = 'Uploading... ' + Math.round(f * 100) + '%'; }); })
            .then(function (up) { st.textContent = 'Saving...'; return Api.createVideo(up, cap, ex); })
            .then(function (v) {
              stopPv(); URL.revokeObjectURL(prev);
              JR().feedAdd(v);
              JR().closeSheet(function () { JR().closeTop(); setTimeout(function () { JR().goTab('home'); toast('Photo posted'); }, 80); });
            })
            .catch(function (e) { busy = false; btn.disabled = false; btn.textContent = 'Post photo'; st.textContent = JR().errMsg(e); toast(JR().errMsg(e)); });
        });
      });
    }).catch(function (e) { toast(e.message); });
  }
  // Camera photo: a simple live preview + shutter (works inside the app's WebView too).
  function takePhoto() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('#photoInput').click(); return; }
    try { JR().stopCam(); } catch (e) {}
    var facing = 'environment', stream = null;
    var box = document.createElement('div'); box.className = 'ph-cam';
    box.innerHTML = '<video playsinline autoplay muted></video><div class="ph-cam-bar"><button class="bigbtn alt small" data-a="x">Cancel</button><button class="ph-shot" data-a="shot" aria-label="Take photo"></button><button class="bigbtn alt small" data-a="flip">Flip</button></div>';
    document.body.appendChild(box);
    var vid = $('video', box);
    function stop() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    function start() {
      stop();
      navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }).then(function (s) { stream = s; vid.srcObject = s; vid.play().catch(function () {}); })
        .catch(function () { close(); toast('Camera permission is needed. You can also choose a photo from the gallery.'); });
    }
    function close() { stop(); box.remove(); }
    box.addEventListener('click', function (e) {
      var a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'x') close();
      else if (a.dataset.a === 'flip') { facing = facing === 'user' ? 'environment' : 'user'; start(); }
      else if (a.dataset.a === 'shot' && vid.videoWidth) {
        var c = document.createElement('canvas'); c.width = vid.videoWidth; c.height = vid.videoHeight;
        var g = c.getContext('2d'); if (facing === 'user') { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(vid, 0, 0);
        c.toBlob(function (b) { close(); if (b) photoComposer(new File([b], 'camera.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', 0.9);
      }
    });
    start();
  }
  function wireCreate() {
    var pick = $('#createPick'); if (!pick || $('#btnPhoto')) return;
    var gal = $('#btnGallery');
    var wrap = document.createElement('div'); wrap.className = 'ph-row';
    wrap.innerHTML = '<button class="bigbtn alt" id="btnPhoto"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/></svg>Post a photo</button>' +
      '<button class="bigbtn alt" id="btnPhotoCam"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>Take a photo</button>' +
      '<input type="file" id="photoInput" accept="image/*" hidden>';
    gal.parentNode.insertBefore(wrap, gal.nextSibling);
    $('#btnPhoto').addEventListener('click', function () { var i = $('#photoInput'); i.value = ''; i.click(); });
    $('#btnPhotoCam').addEventListener('click', takePhoto);
    $('#photoInput').addEventListener('change', function () { var f = this.files && this.files[0]; if (f) { try { JR().stopCam(); } catch (e) {} photoComposer(f); } });
    var rc = $('.rec-controls');
    if (rc && !$('#btnCamPhoto')) {
      var b = document.createElement('button'); b.className = 'iconbtn round cam-gal'; b.id = 'btnCamPhoto'; b.setAttribute('aria-label', 'Post a photo');
      b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span>Photo</span>';
      b.addEventListener('click', function () { if (JR().isRecording && JR().isRecording()) return; var i = $('#photoInput'); i.value = ''; i.click(); });
      rc.insertBefore(b, rc.firstChild);
    }
    var hint = $('.create-hint', pick); if (hint) hint.textContent = 'Record or upload videos up to ' + L.fmtTime(L.MAX_SEC) + (L.RULES16 ? ', or post a photo' : '');
  }

  window.JR16 = { download: null /* 1.9.15: Download turned off (Dr Asif order) */, saveOffline: saveOffline, openOffline: openOffline, offAll: offAll, offDel: offDel, photoComposer: photoComposer, takePhoto: takePhoto, uploadPhoto: uploadPhoto };


  // v1.9.9: caption length follows L.MAX_CAPTION (2200 after rules v2.0) + a small counter;
  // long captions keep their line breaks and Urdu lines read right-to-left.
  function capLimit(root) {
    ['#captionInput', '#phCap'].forEach(function (q) {
      var t = (root || document).querySelector(q);
      if (!t || t.__jrcap) return;
      t.__jrcap = 1; t.maxLength = L.MAX_CAPTION;
      if (L.MAX_CAPTION <= 150) return;
      var c = document.createElement('div'); c.className = 'jr-capcount';
      var upd = function () { c.textContent = (t.value || '').length + '/' + L.MAX_CAPTION; };
      t.addEventListener('input', upd); upd();
      t.parentNode.insertBefore(c, t.nextSibling);
    });
  }
  function capCss() {
    if (document.getElementById('jrCapCss')) return;
    var st = document.createElement('style'); st.id = 'jrCapCss';
    st.textContent = '.info .cap{white-space:pre-line;unicode-bidi:plaintext;text-align:start}' +
      '.jr-capcount{font-size:11.5px;opacity:.6;text-align:right;margin:-4px 2px 6px}';
    document.head.appendChild(st);
  }
  window.JRCapLimit = capLimit;
  function boot() {
    if (!window.JR) { setTimeout(boot, 150); return; }
    capCss(); capLimit();
    try { new MutationObserver(function () { if (document.getElementById('phCap')) capLimit(); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    if (L.RULES16) wireCreate();
    else { var hint = $('#createPick .create-hint'); if (hint) hint.textContent = 'Record or upload videos up to ' + L.fmtTime(L.MAX_SEC); }
    updateChip();
    if (/offline/.test(location.hash || '')) { openOffline(); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
