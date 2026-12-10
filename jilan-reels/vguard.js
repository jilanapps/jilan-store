/* Jilan Reels — vguard.js (web 1.9.12)
 * Never lose a video by mistake (Dr Asif, 2026-12-10: a touch on Profile while
 * typing the caption threw away a whole 3-minute video).
 *  1. Bottom bar is hidden on the New video / camera / editor screens
 *     (full-screen like TikTok) and whenever the keyboard is open.
 *  2. Leaving the editor with a video in it (X, Retake, Android Back, bottom
 *     bar) asks: Save draft / Discard / Cancel.
 *  3. The open editor is kept on the phone (IndexedDB) every few seconds and
 *     when the app goes to the background. If the app is closed or killed,
 *     the next time Create opens it asks "Continue your unfinished video?".
 *     Cleared after Post, Discard or Save draft.
 *  4. Feed toasts ("3 new reels added") are not shown over the editor (app.js).
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  function $(s, r) { return (r || doc).querySelector(s); }
  function JR() { return window.JR || {}; }
  function S() { return (window.JRS && JRS._state) || {}; }
  function toast(m) { try { JR().toast(m); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var create = $('#screen-create'), preview = $('#createPreview');
  if (!create || !preview) return;

  /* ---------- 1. hide the bottom bar ---------- */
  function studioOn() { return create.classList.contains('active'); }
  function syncStudio() { root.classList.toggle('jr-studio', studioOn()); }
  var TEXT = /^(text|search|email|url|tel|number|password)$/i;
  function isTextField(el) { return !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TEXT.test(el.type || 'text')) || el.isContentEditable); }
  function kbCheck() { root.classList.toggle('jr-kb', isTextField(doc.activeElement)); }
  doc.addEventListener('focusin', kbCheck, true);
  doc.addEventListener('focusout', function () { setTimeout(kbCheck, 60); }, true);

  /* ---------- state helpers ---------- */
  function ed() { try { return window.JRS && JRS.currentEd ? JRS.currentEd() : null; } catch (e) { return null; } }
  function busy() { var up = $('#upBox'), b = $('#btnPost'); return (up && !up.classList.contains('hidden')) || (b && b.disabled); }
  function dirty() { var e = ed(); return studioOn() && !preview.classList.contains('hidden') && !!(e && e.picked && e.picked.blob) && !busy(); }
  function sheetOpen() { var s = $('#sheet'); return !!s && !s.classList.contains('hidden'); }

  /* ---------- IndexedDB ---------- */
  function open(name, ver, up) {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('no idb')); return; }
      var rq = indexedDB.open(name, ver);
      rq.onupgradeneeded = function () { up(rq.result); };
      rq.onsuccess = function () { res(rq.result); }; rq.onerror = function () { rej(rq.error); };
    });
  }
  function tx(dbp, storeName, mode, fn) {
    return dbp.then(function (db) { return new Promise(function (res, rej) {
      var t = db.transaction(storeName, mode), st = t.objectStore(storeName), out = fn(st);
      t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
      t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error || new Error('abort')); };
    }); });
  }
  var autoDb = null;
  function adb() { return autoDb || (autoDb = open('jr-autosave', 1, function (db) { db.createObjectStore('kv'); }).catch(function (e) { autoDb = null; throw e; })); }
  function draftsDb() { return open('jr-studio', 1, function (db) { db.createObjectStore('drafts', { keyPath: 'id' }); }); }

  /* ---------- 3. autosave ---------- */
  function edData(e) {
    return { trim: e.trim, speed: e.speed, cover: e.cover, items: e.items, captions: e.captions, filter: e.filter, link: e.link, publishAt: e.publishAt, allowRemix: e.allowRemix };
  }
  function uid() { return (window.JRApi && JRApi.me && JRApi.me.uid) || ''; }
  var savedBlob = null, savedSig = '', blobFailed = null, saving = false, keep = false;
  function sigOf(meta) { try { return JSON.stringify([meta.caption, meta.safe, meta.ed, meta.remix && meta.remix.type, meta.draftId, !!meta.voice]); } catch (e) { return String(Date.now()); } }
  function saveNow() {
    if (!dirty() || saving) return Promise.resolve(false);
    var e = ed(), st = S(), blob = e.picked.blob;
    if (blobFailed === blob) return Promise.resolve(false);
    var meta = { at: Date.now(), uid: uid(), caption: ($('#captionInput') || {}).value || '', safe: !!($('#safeCheck') || {}).checked,
      recordedSec: e.picked.recordedSec || 0, size: blob.size || 0, voice: e.voice || null, ed: edData(e),
      remix: st.remix ? { type: st.remix.type, v: st.remix.v } : null, draftId: st.draftId || null };
    var sig = sigOf(meta);
    if (blob === savedBlob && sig === savedSig) return Promise.resolve(false);
    saving = true;
    var p = blob === savedBlob ? Promise.resolve() : tx(adb(), 'kv', 'readwrite', function (s) { return s.put(blob, 'blob'); }).then(function () { savedBlob = blob; });
    return p.then(function () {
      return tx(adb(), 'kv', 'readwrite', function (s) { return s.put(meta, 'meta'); });
    }).then(function () { savedSig = sig; saving = false; return true; }, function (err) {
      saving = false;
      if (blob !== savedBlob) { blobFailed = blob; toast('Phone storage is full, so a backup of this video could not be kept. Post or save it before leaving.'); }
      return false;
    });
  }
  function clearAuto() {
    savedBlob = null; savedSig = ''; blobFailed = null;
    return tx(adb(), 'kv', 'readwrite', function (s) { s.delete('meta'); return s.delete('blob'); }).catch(function () {});
  }
  function readAuto() {
    return tx(adb(), 'kv', 'readonly', function (s) { return s.get('meta'); }).then(function (meta) {
      if (!meta) return null;
      return tx(adb(), 'kv', 'readonly', function (s) { return s.get('blob'); }).then(function (blob) { return blob ? { meta: meta, blob: blob } : null; });
    }).catch(function () { return null; });
  }
  setInterval(function () { saveNow(); }, 4000);
  doc.addEventListener('visibilitychange', function () { if (doc.hidden) saveNow(); });
  window.addEventListener('pagehide', function () { saveNow(); });
  doc.addEventListener('input', function (e) { if (e.target && e.target.id === 'captionInput') { clearTimeout(saveNow._t); saveNow._t = setTimeout(saveNow, 1200); } }, true);

  // Editor closed by Post / Discard / Save draft -> the backup is no longer needed.
  var wasOpen = false;
  function syncPreview() {
    var openNow = !preview.classList.contains('hidden');
    if (wasOpen && !openNow && !keep) clearAuto();
    wasOpen = openNow;
    if (openNow) setTimeout(saveNow, 600);
  }

  /* ---------- dialog ---------- */
  var dlg = null, dlgCancel = null;
  function dialog(title, text, buttons) {
    closeDialog();
    dlg = doc.createElement('div'); dlg.className = 'jrg-back';
    dlg.innerHTML = '<div class="jrg-box" role="dialog" aria-modal="true"><b class="jrg-title">' + esc(title) + '</b>' + (text ? '<p class="jrg-text">' + esc(text) + '</p>' : '') +
      '<div class="jrg-btns">' + buttons.map(function (b, i) { return '<button type="button" class="jrg-btn ' + (b.cls || '') + '" data-i="' + i + '">' + esc(b.label) + '</button>'; }).join('') + '</div></div>';
    doc.body.appendChild(dlg);
    dlgCancel = (buttons.filter(function (b) { return b.cancel; })[0] || {}).fn || null;
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('.jrg-btn');
      if (b) { var fn = buttons[+b.dataset.i].fn; closeDialog(); if (fn) fn(); return; }
      if (e.target === dlg) { var c = dlgCancel; closeDialog(); if (c) c(); }
    });
    try { if (doc.activeElement && doc.activeElement.blur) doc.activeElement.blur(); } catch (e) {}
    setTimeout(function () { var f = dlg && dlg.querySelector('.jrg-btn'); if (f) f.focus(); }, 30);
  }
  function closeDialog() { if (dlg) { dlg.remove(); dlg = null; dlgCancel = null; } }

  function saveDraftNow() {
    var e = ed(), st = S(); if (!e || !e.picked || !e.picked.blob) return Promise.reject(new Error('No video'));
    var id = st.draftId || ('d' + Date.now());
    var d = { id: id, at: Date.now(), blob: e.picked.blob, recordedSec: e.picked.recordedSec || 0, caption: ($('#captionInput') || {}).value || '', voice: e.voice || null,
      ed: edData(e), remix: st.remix ? { type: st.remix.type, v: st.remix.v } : null };
    return tx(draftsDb(), 'drafts', 'readwrite', function (s) { return s.put(d); }).then(function () { st.draftId = id; return id; });
  }
  function askLeave(go) {
    saveNow();
    dialog('Leave this video?', 'Your video and caption will be lost if you discard.', [
      { label: 'Save draft', cls: 'pri', fn: function () {
        saveDraftNow().then(function () { toast('Saved to Drafts on this phone'); go(); }, function () { toast('Could not save the draft. Phone storage may be full.'); });
      } },
      { label: 'Discard', cls: 'red', fn: function () {
        dialog('Discard this video?', 'This cannot be undone.', [
          { label: 'Discard', cls: 'red', fn: go },
          { label: 'Cancel', cancel: true }
        ]);
      } },
      { label: 'Cancel', cancel: true }
    ]);
  }

  /* ---------- 2. guard every way out ---------- */
  var bypass = false, bypassPop = false;
  doc.addEventListener('click', function (e) {
    if (bypass) return;
    if (dlg && !dlg.contains(e.target)) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); return; }
    var el = e.target.closest && e.target.closest('#createClose, #btnRetake, [data-go]');
    if (!el || !dirty()) return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    askLeave(function () { bypass = true; bypassPop = true; try { el.click(); } finally { bypass = false; setTimeout(function () { bypassPop = false; }, 1500); } });
  }, true);
  // Android Back: vguard0.js (loaded before app.js) calls this first; true = Back handled here.
  window.__jrPopGuard = function () {
    if (bypassPop) { bypassPop = false; return false; }
    if (dlg) { history.pushState({ jr: 'guard' }, ''); var c = dlgCancel; closeDialog(); if (c) c(); return true; }
    if (sheetOpen() || !dirty()) return false;
    history.pushState({ jr: 'guard' }, ''); // put back the editor's history entry
    askLeave(function () { bypassPop = true; history.back(); });
    return true;
  };

  /* ---------- restore on next Create ---------- */
  var asked = false;
  function offerRestore() {
    if (asked) return; asked = true;
    readAuto().then(function (a) {
      if (!a || !studioOn() || !preview.classList.contains('hidden')) return;
      if (a.meta.uid && uid() && a.meta.uid !== uid()) return;
      var cap = (a.meta.caption || '').trim();
      dialog('Continue your unfinished video?', (cap ? '"' + (cap.length > 60 ? cap.slice(0, 60) + '…' : cap) + '" · ' : '') + ((a.blob.size || 0) / 1048576).toFixed(1) + ' MB · ' + new Date(a.meta.at).toLocaleString(), [
        { label: 'Continue', cls: 'pri', fn: function () { restore(a); } },
        { label: 'Discard', cls: 'red', fn: function () { clearAuto(); } }
      ]);
    });
  }
  function restore(a) {
    try { if (JR().stopCam) JR().stopCam(); } catch (e) {}
    var st = S(), m = a.meta;
    st.remix = m.remix || null; st.draftId = m.draftId || null;
    st.pendingEd = Object.assign({}, m.ed || {}, { voice: m.voice || null });
    savedBlob = a.blob; savedSig = '';
    JR().showPreview(a.blob, URL.createObjectURL(a.blob), m.recordedSec || 0);
    var ci = $('#captionInput'); if (ci) ci.value = m.caption || '';
    var sc = $('#safeCheck'); if (sc) sc.checked = !!m.safe;
    toast('Your video is back. You can post it now.');
  }

  var wasStudio = false;
  function onScreen() {
    syncStudio();
    var on = studioOn();
    if (on && !wasStudio) { asked = false; setTimeout(offerRestore, 250); }
    if (!on && wasStudio) closeDialogIfOrphan();
    wasStudio = on;
  }
  function closeDialogIfOrphan() { /* dialogs belong to the editor; keep them only while it is open */ if (dlg && !studioOn()) closeDialog(); }
  new MutationObserver(onScreen).observe(create, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(syncPreview).observe(preview, { attributes: true, attributeFilter: ['class'] });
  onScreen(); syncPreview();

  window.JRGuard = { dirty: dirty, saveNow: saveNow, readAuto: readAuto, clearAuto: clearAuto, askLeave: askLeave, saveDraftNow: saveDraftNow, _restore: restore, _dialogOpen: function () { return !!dlg; } };
})();
