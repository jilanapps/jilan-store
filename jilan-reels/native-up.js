/* Jilan Reels — native-up.js (APK 1.3+ only)
 * Upload keeps going when the user opens another app (TikTok style).
 * The APK's UploadService sends the picked gallery file to Cloudinary in
 * 6 MB parts (foreground service + "Uploading video… N%" notification).
 * The post itself is still written here with Api.createVideo() (same rules).
 * APK 1.3: only gallery files with no edits / trim-only, <= 30 MB.
 * APK 1.4 (v1.9.6): also camera recordings and rendered videos (copied into the
 * phone in 2 MB parts first), edits saved as data (fx, rules v1.9) with the
 * voice-over as its own small upload, and files up to 100 MB.
 * Exposes window.JRNativeUp.
 */
(function () {
  'use strict';
  var N = window.JilanNative;
  if (!N || !N.startUpload || window.JRNativeUp) return;
  var L = window.JRLib, Api = window.JRApi;
  var handlers = {}, owned = {};   // owned = upload started by app.js runJob (it writes the post itself)
  var U = window.JRNativeUp = {};

  window.__jrNativeUp = function (s) {
    var e; try { e = typeof s === 'string' ? JSON.parse(s) : s; } catch (x) { return; }
    if (!e || !e.id) return;
    var h = handlers[e.id];
    if (h) h(e); else orphan(e);
  };

  function cloud() { return window.JR_CLOUDINARY || {}; }
  function fmtLeft(sec) { if (sec == null || !isFinite(sec)) return ''; sec = Math.max(1, Math.round(sec)); return sec >= 60 ? Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') + ' left' : sec + 's left'; }
  function tooLong(max) { var e = new Error('Video is longer than ' + L.fmtTime(max) + '.'); e.tooLong = true; return e; }

  // Cloudinary JSON -> the same "up" object the web upload gives.
  function toUp(resultStr, meta, maxSec, voiceStr) {
    var j = typeof resultStr === 'string' ? JSON.parse(resultStr) : resultStr;
    var up = L.pickUpload(j, cloud().cloudName);
    if (meta.fx) {
      // v1.9.6: original file + edit data. Stored length = the edited length (<= maxSec).
      if (up.duration > 3600) throw tooLong(maxSec);
      up.duration = Math.max(0.5, Math.min(maxSec, meta.sec || up.duration || 1));
      var fx = Object.assign({}, meta.fx), vj = null;
      try { vj = voiceStr ? (typeof voiceStr === 'string' ? JSON.parse(voiceStr) : voiceStr) : null; } catch (e) { vj = null; }
      if (fx.vo && vj && L.validPublicId(vj.public_id)) fx.vo = L.origUrl(L.videoUrl(cloud().cloudName, vj.public_id));
      else if (fx.vo) { delete fx.vo; fx.vv = 1; }                    // voice-over did not upload: keep the video's own sound
      up.fx = fx;
      return up;
    }
    if (meta.trimOnly) {
      if (up.duration > maxSec * 2 + 1) throw tooLong(maxSec);
      up.duration = meta.sec;
    } else {
      if (up.duration > maxSec + 1) throw tooLong(maxSec);
      if (!up.duration) up.duration = meta.sec || 1;
    }
    return up;
  }

  /* Called by app.js runJob after finalize(). Returns a Promise of "up",
   * or null when this upload is not for the native path. `web` = the normal
   * web upload (used if the phone can't read the file natively). */
  U.start = function (job, r, maxSec, web, st) {
    try {
      if (job.nativeUp) return Promise.resolve(job.nativeUp);           // retry after a failed save
      var trim = !!(r && r.trimOnly), fxo = !!(r && r.fxOnly);
      if (r && !trim && !fxo && !r.rendered) return null;
      var blob = (trim || fxo || (r && r.rendered)) ? r.blob : job.blob;
      var maxB = (N.fileBegin && L.NATIVE_MAX_BYTES) ? L.NATIVE_MAX_BYTES : L.HARD_MAX_BYTES;
      if (!blob || !blob.size || blob.size > maxB) return null;
      if (!/^video\//.test(blob.type || 'video/')) return null;
      if (!trim && !fxo && job.dur && isFinite(job.dur) && job.dur > maxSec + 0.5 && !(r && r.rendered)) return null;
      var c = cloud(); if (!c.cloudName || !c.uploadPreset) return null;
      var meta = { cap: job.cap, extras: job.extras || null, sec: (trim || fxo || (r && r.rendered)) ? r.sec : (job.sec || 0), trimOnly: trim,
        draftId: (job.ed && job.ed._draftId) || null, thumb: job.thumb || '' };
      if (fxo) meta.fx = r.fx;
      if (job.nativeId && N.retryUpload(job.nativeId)) return follow(job.nativeId, meta);
      var picked = !N.hasPick || N.hasPick(String(blob.size));
      if (!picked && !N.fileBegin) return null;                          // APK 1.3: only gallery files
      var needVoice = !!(fxo && r.voice && r.voice.size && N.fileBegin);
      if (fxo && r.voice && !needVoice) { meta.fx = Object.assign({}, meta.fx); delete meta.fx.vo; meta.fx.vv = 1; }
      if (picked && !needVoice) {                                        // gallery file: start at once (as in 1.3)
        var sid = N.startUpload(JSON.stringify({ size: blob.size, cloud: c.cloudName, preset: c.uploadPreset, mime: blob.type || '', meta: JSON.stringify(meta) }));
        return sid ? follow(sid, meta) : null;
      }
      // APK 1.4: camera recordings / rendered videos / voice-over are first copied into the phone (2 MB parts)
      var steps = Promise.resolve('');
      if (!picked) steps = toPhone(blob, function (f) { st('Preparing... ' + Math.round(f * 100) + '%', 0.01 + f * 0.04); });
      var voiceP = needVoice ? toPhone(r.voice, null).catch(function () { return ''; }) : Promise.resolve('');
      return steps.then(function (tok) {
        return voiceP.then(function (vtok) {
          if (fxo && r.voice && !vtok && meta.fx) { meta.fx = Object.assign({}, meta.fx); delete meta.fx.vo; meta.fx.vv = 1; }
          var req = { size: blob.size, cloud: c.cloudName, preset: c.uploadPreset, mime: blob.type || '', meta: JSON.stringify(meta) };
          if (tok) req.file = tok; if (vtok) req.voiceFile = vtok;
          var id = N.startUpload(JSON.stringify(req));
          if (!id) return web();
          return follow(id, meta);
        });
      }, function () { return web(); });
    } catch (e) { return null; }
    function follow(id, meta) {
      job.nativeId = id; owned[id] = true;
      job.extras = Object.assign({}, job.extras || {}, { docId: id });      // same id = a retry can never post twice
      st('Uploading... 0%', 0.05);
      return new Promise(function (res, rej) {
        handlers[id] = function (e) {
          if (e.type === 'progress') {
            var f = Math.max(0, Math.min(1, e.frac || 0));
            if (e.retry) st('Weak internet, trying again... ' + Math.round(f * 100) + '%', 0.05 + f * 0.9);
            else st('Uploading... ' + Math.round(f * 100) + '%' + (e.eta != null ? ' · ' + fmtLeft(e.eta) : ''), 0.05 + f * 0.9);
          } else if (e.type === 'done') {
            delete handlers[id];
            try { job.nativeUp = toUp(e.result, meta || {}, maxSec, e.voice); res(job.nativeUp); } catch (x) { N.uploadPosted(id, false, x.message || ''); rej(x); }
          } else if (e.type === 'fail') {
            delete handlers[id];
            if (e.code === 'read' || e.code === 'cloud') {                 // phone couldn't read it / Cloudinary refused: normal web way
              delete owned[id]; try { N.cancelUpload(id); } catch (x) {} job.nativeId = null; if (job.extras) delete job.extras.docId;
              res(web());
              return;
            }
            var er = new Error(e.error || 'Upload failed. Check your internet.'); er.netFail = true; rej(er);
          } else if (e.type === 'cancelled') {
            delete handlers[id]; delete owned[id]; job.nativeId = null;
            var ce = new Error('Upload cancelled.'); ce.cancelled = true; rej(ce);
          }
        };
      });
    }
  };
  /* APK 1.4: copy a Blob into a phone file in 2 MB parts (never one huge call). Resolves the file token. */
  var PART = 2 * 1024 * 1024;
  function toPhone(blob, onP) {
    return new Promise(function (res, rej) {
      var tok = ''; try { tok = N.fileBegin(String(blob.size), blob.type || ''); } catch (e) {}
      if (!tok) { rej(new Error('no file')); return; }
      var off = 0;
      function next() {
        if (off >= blob.size) { var ok = false; try { ok = N.fileEnd(tok); } catch (e) {} if (ok) res(tok); else rej(new Error('file')); return; }
        var fr = new FileReader(), part = blob.slice(off, Math.min(blob.size, off + PART));
        fr.onload = function () {
          var s = String(fr.result || ''), b64 = s.slice(s.indexOf(',') + 1), ok = false;
          try { ok = N.fileAppend(tok, b64); } catch (e) {}
          if (!ok) { try { N.fileAbort(tok); } catch (e) {} rej(new Error('file')); return; }
          off += part.size; if (onP) onP(off / blob.size); setTimeout(next, 0);
        };
        fr.onerror = function () { rej(new Error('read')); };
        fr.readAsDataURL(part);
      }
      next();
    });
  }
  U._toPhone = toPhone;
  U.drop = function (id) { if (!id) return; delete owned[id]; delete handlers[id]; try { N.cancelUpload(id); } catch (e) {} };
  U.ack = function (id, ok, msg) { if (ok) { delete owned[id]; postedIds[id] = true; } try { N.uploadPosted(id, !!ok, String(msg || '')); } catch (e) {} };

  /* ---------- uploads that finished (or stopped) while the app was closed ---------- */
  var mini = null;
  function miniPill(text, frac, state, onRetry, onClose) {
    if (!mini) {
      mini = document.createElement('div'); mini.id = 'bgUpN'; mini.className = 'bgup';
      mini.innerHTML = '<div class="bgup-thumb"></div><div class="bgup-mid"><div class="bgup-text"></div><div class="bgup-bar"><i></i></div></div>' +
        '<button class="bgup-retry hidden" type="button">Retry</button><button class="bgup-x hidden" type="button" aria-label="Close">&times;</button>';
      document.body.appendChild(mini);
    }
    mini.classList.remove('hidden');
    mini.querySelector('.bgup-text').textContent = text;
    mini.querySelector('.bgup-bar i').style.width = Math.round(Math.max(0, Math.min(1, frac || 0)) * 100) + '%';
    mini.classList.toggle('fail', state === 'fail'); mini.classList.toggle('ok', state === 'ok');
    var rb = mini.querySelector('.bgup-retry'), xb = mini.querySelector('.bgup-x');
    rb.classList.toggle('hidden', !onRetry); xb.classList.toggle('hidden', !onClose);
    rb.onclick = onRetry ? function (e) { e.stopPropagation(); onRetry(); } : null;
    xb.onclick = onClose ? function (e) { e.stopPropagation(); onClose(); } : null;
  }
  function miniEnd() { if (mini) mini.classList.add('hidden'); }
  function setThumb(meta) { if (mini && meta && meta.thumb) mini.querySelector('.bgup-thumb').style.backgroundImage = 'url(' + meta.thumb + ')'; }

  var finishing = {}, postedIds = {};
  function finishPost(id, resultStr, metaStr, voiceStr) {
    if (finishing[id] || postedIds[id] || handlers[id] || owned[id]) { if (postedIds[id]) U.ack(id, true, ''); return; }
    finishing[id] = true;
    var meta = {}; try { meta = JSON.parse(metaStr || '{}'); } catch (e) {}
    var max = L.MAX_SEC;
    miniPill('Finishing your post...', 0.97); setThumb(meta);
    var up;
    try { up = toUp(resultStr, meta, max, voiceStr); } catch (e) { finishing[id] = false; U.ack(id, false, e.message); miniPill(e.message, 0, 'fail', null, function () { N.cancelUpload(id); miniEnd(); }); return; }
    var extras = Object.assign({}, meta.extras || {}, { docId: id });
    if (up.fx) { extras.fx = JSON.stringify(up.fx); delete up.fx; }
    Api.getVideo(id).catch(function () { return null; }).then(function (v) {
      if (v) return v;                                                   // already posted earlier
      return Api.createVideo(up, meta.cap || '', extras).then(function (nv) { try { window.JR && JR.feedAdd(nv); } catch (e) {} return nv; });
    }).then(function (v) {
      postedIds[id] = true; U.ack(id, true, '');
      if (meta.draftId && window.JRS && JRS.posted) try { JRS.posted({ _draftId: meta.draftId }); } catch (e) {}
      miniPill('Posted. Tap to watch', 1, 'ok', null, function () { miniEnd(); });
      mini.onclick = function () { miniEnd(); try { JR.openPlayer([v], 0); } catch (e) {} };
      setTimeout(miniEnd, 6000);
      finishing[id] = false;
    }, function (e) {
      finishing[id] = false;
      var msg = (window.JR && JR.errMsg) ? JR.errMsg(e) : (e && e.message) || 'Could not post.';
      U.ack(id, false, msg);
      miniPill(msg + ' Tap Retry.', 0, 'fail', function () { finishPost(id, resultStr, metaStr, voiceStr); }, function () { N.cancelUpload(id); miniEnd(); });
    });
  }
  function watchOrphan(id, metaStr) {
    var meta = {}; try { meta = JSON.parse(metaStr || '{}'); } catch (e) {}
    handlers[id] = function (e) {
      if (e.type === 'progress') { var f = e.frac || 0; miniPill((e.retry ? 'Weak internet, trying again... ' : 'Uploading... ') + Math.round(f * 100) + '%' + (!e.retry && e.eta != null ? ' · ' + fmtLeft(e.eta) : ''), 0.05 + f * 0.9); setThumb(meta); }
      else if (e.type === 'done') { delete handlers[id]; finishPost(id, e.result, metaStr, e.voice); }
      else if (e.type === 'fail') { delete handlers[id]; stopped(id, metaStr, e.error); }
      else if (e.type === 'cancelled') { delete handlers[id]; miniEnd(); }
    };
  }
  function stopped(id, metaStr, err) {
    var meta = {}; try { meta = JSON.parse(metaStr || '{}'); } catch (e) {}
    miniPill((err || 'Upload stopped.') + ' Tap Retry.', 0, 'fail', function () {
      if (N.retryUpload(id)) { watchOrphan(id, metaStr); miniPill('Uploading...', 0.05); setThumb(meta); }
      else { N.cancelUpload(id); miniPill('This upload can\'t continue. Please post the video again.', 0, 'fail', null, function () { miniEnd(); }); }
    }, function () { N.cancelUpload(id); miniEnd(); });
    setThumb(meta);
  }
  function orphan(e) {
    // an event for an upload this page did not start (page was reloaded)
    if (owned[e.id]) return;
    if (e.type === 'done') finishPost(e.id, e.result, metaOf(e.id), e.voice);
    else if (e.type === 'progress' || e.type === 'fail') { watchOrphan(e.id, metaOf(e.id)); handlers[e.id](e); }
  }
  function metaOf(id) { try { var a = JSON.parse(N.pendingUploads() || '[]'); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i].meta; } catch (e) {} return '{}'; }

  function checkPending() {
    if (!Api || !Api.me) return;
    var a; try { a = JSON.parse(N.pendingUploads() || '[]'); } catch (e) { return; }
    var act = ''; try { act = N.activeUpload ? N.activeUpload() : ''; } catch (e) {}
    a.forEach(function (j) {
      if (owned[j.id] || (handlers[j.id] && j.state !== 'done')) return;                  // this page is already following it
      if (j.state === 'done' && j.result) { if (!handlers[j.id]) finishPost(j.id, j.result, j.meta, j.voice); }
      else if (j.id === act) { if (!handlers[j.id]) { watchOrphan(j.id, j.meta); miniPill('Uploading...', 0.05); } }
      else if (j.state === 'failed') stopped(j.id, j.meta, j.error);
    });
  }
  U.checkPending = checkPending;
  var tries = 0;
  (function wait() {
    if (window.JR && JR.ready && Api && Api.me) { checkPending(); return; }
    if (++tries < 90) setTimeout(wait, 1000);
  })();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') setTimeout(checkPending, 600); });
})();
