/* Jilan Reels — native-up.js (APK 1.3+ only)
 * Upload keeps going when the user opens another app (TikTok style).
 * The APK's UploadService sends the picked gallery file to Cloudinary in
 * 6 MB parts (foreground service + "Uploading video… N%" notification).
 * The post itself is still written here with Api.createVideo() (same rules).
 * Only used when no re-encode is needed (no edits, or trim-only) and the file
 * is <= the upload limit; everything else keeps the normal web upload.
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
  function toUp(resultStr, meta, maxSec) {
    var j = typeof resultStr === 'string' ? JSON.parse(resultStr) : resultStr;
    var up = L.pickUpload(j, cloud().cloudName);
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
      var trim = !!(r && r.trimOnly);
      if (r && !trim) return null;                                       // edits were rendered: web path
      var blob = trim ? r.blob : job.blob;
      if (!blob || !blob.size || blob.size > L.HARD_MAX_BYTES) return null;
      if (!/^video\//.test(blob.type || 'video/')) return null;
      if (!trim && job.dur && isFinite(job.dur) && job.dur > maxSec + 0.5) return null;
      var c = cloud(); if (!c.cloudName || !c.uploadPreset) return null;
      var meta = { cap: job.cap, extras: job.extras || null, sec: trim ? r.sec : (job.sec || 0), trimOnly: trim,
        draftId: (job.ed && job.ed._draftId) || null, thumb: job.thumb || '' };
      var id = '';
      if (job.nativeId && N.retryUpload(job.nativeId)) id = job.nativeId;
      else if (!N.hasPick || N.hasPick(String(blob.size))) id = N.startUpload(JSON.stringify({ size: blob.size, cloud: c.cloudName, preset: c.uploadPreset, mime: blob.type || '', meta: JSON.stringify(meta) }));
      if (!id) return null;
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
            try { job.nativeUp = toUp(e.result, meta, maxSec); res(job.nativeUp); } catch (x) { N.uploadPosted(id, false, x.message || ''); rej(x); }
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
    } catch (e) { return null; }
  };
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
  function finishPost(id, resultStr, metaStr) {
    if (finishing[id] || postedIds[id] || handlers[id] || owned[id]) { if (postedIds[id]) U.ack(id, true, ''); return; }
    finishing[id] = true;
    var meta = {}; try { meta = JSON.parse(metaStr || '{}'); } catch (e) {}
    var max = L.MAX_SEC;
    miniPill('Finishing your post...', 0.97); setThumb(meta);
    var up;
    try { up = toUp(resultStr, meta, max); } catch (e) { finishing[id] = false; U.ack(id, false, e.message); miniPill(e.message, 0, 'fail', null, function () { N.cancelUpload(id); miniEnd(); }); return; }
    var extras = Object.assign({}, meta.extras || {}, { docId: id });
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
      miniPill(msg + ' Tap Retry.', 0, 'fail', function () { finishPost(id, resultStr, metaStr); }, function () { N.cancelUpload(id); miniEnd(); });
    });
  }
  function watchOrphan(id, metaStr) {
    var meta = {}; try { meta = JSON.parse(metaStr || '{}'); } catch (e) {}
    handlers[id] = function (e) {
      if (e.type === 'progress') { var f = e.frac || 0; miniPill((e.retry ? 'Weak internet, trying again... ' : 'Uploading... ') + Math.round(f * 100) + '%' + (!e.retry && e.eta != null ? ' · ' + fmtLeft(e.eta) : ''), 0.05 + f * 0.9); setThumb(meta); }
      else if (e.type === 'done') { delete handlers[id]; finishPost(id, e.result, metaStr); }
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
    if (e.type === 'done') finishPost(e.id, e.result, metaOf(e.id));
    else if (e.type === 'progress' || e.type === 'fail') { watchOrphan(e.id, metaOf(e.id)); handlers[e.id](e); }
  }
  function metaOf(id) { try { var a = JSON.parse(N.pendingUploads() || '[]'); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i].meta; } catch (e) {} return '{}'; }

  function checkPending() {
    if (!Api || !Api.me) return;
    var a; try { a = JSON.parse(N.pendingUploads() || '[]'); } catch (e) { return; }
    var act = ''; try { act = N.activeUpload ? N.activeUpload() : ''; } catch (e) {}
    a.forEach(function (j) {
      if (owned[j.id] || (handlers[j.id] && j.state !== 'done')) return;                  // this page is already following it
      if (j.state === 'done' && j.result) { if (!handlers[j.id]) finishPost(j.id, j.result, j.meta); }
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
