/* Jilan Chat v4.21 — WhatsApp-style media (2026-12-05, Dr Asif's order)
   1. Forward videos (single Forward + multi-select Forward). View once never.
   2. Media auto-download (Settings): Photos / Videos — Wi-Fi + mobile data,
      Wi-Fi only, or Never. Received video bubbles show a download button with
      the size until downloaded. A downloaded photo/video is saved straight to
      the phone gallery (album "Jilan Chat"). The app NEVER deletes anything
      from the gallery — not on message delete, clear chat or view once.
      View once media is never saved. Each message is saved only once. */
(function () {
  "use strict";
  var JC = window.JC = window.JC || {};
  function $(id) { return document.getElementById(id); }
  function toast(t) { try { JC.toast(t); } catch (e) {} }
  function me() { return JC.currentUser && JC.currentUser.uid; }
  function fv() { return firebase.firestore.FieldValue; }
  function bridge(n) { return !!(window.Android && typeof window.Android[n] === "function"); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function tsMs(t) { if (!t) return 0; if (typeof t.toMillis === "function") return t.toMillis(); if (t.seconds) return t.seconds * 1000; return +t || 0; }
  function fmtSize(b) { b = +b || 0; return b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }
  function readBase64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { var s = String(r.result || ""); var i = s.indexOf(","); res(i >= 0 ? s.slice(i + 1) : ""); };
      r.onerror = function () { rej(new Error("read-failed")); };
      r.readAsDataURL(blob);
    });
  }

  // ===================================================================
  // Settings: media auto-download
  // ===================================================================
  var AD_KEY = "jc_autodl";
  JC.getAutoDl = function () {
    var a = lsGet(AD_KEY, null);
    if (!a) {
      var old = JC.getAutoSave ? JC.getAutoSave() : { on: true, since: Date.now() };
      // WhatsApp-like default: photos on Wi-Fi + mobile data, videos on Wi-Fi only.
      a = { photo: old.on === false ? "never" : "all", video: "wifi", since: old.since || Date.now() };
      lsSet(AD_KEY, a);
    }
    return a;
  };
  JC.setAutoDl = function (kind, val) {
    var a = JC.getAutoDl(); if (["all", "wifi", "never"].indexOf(val) < 0) return;
    if (a[kind] === "never" && val !== "never") a.since = Math.min(a.since || Date.now(), Date.now());
    a[kind] = val; lsSet(AD_KEY, a);
    if (JC.setAutoSave) try { var s = lsGet("jc_autosave", null); if (s) { s.on = a.photo !== "never"; lsSet("jc_autosave", s); } } catch (e) {}
  };
  function onWifi() {
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!c) return false;
    if (c.type) return c.type === "wifi" || c.type === "ethernet";
    return false;
  }
  function allowed(kind) {
    var v = JC.getAutoDl()[kind];
    if (v === "all") return navigator.onLine !== false;
    if (v === "wifi") return onWifi();
    return false;
  }

  function opt(kind, val, label, cur) { return '<option value="' + val + '"' + (cur === val ? " selected" : "") + ">" + label + "</option>"; }
  function mediaBlock() {
    var a = JC.getAutoDl();
    function sel(kind) {
      return '<select class="text-input jc-ad" data-ad="' + kind + '" style="max-width:190px;margin:0;">' +
        opt(kind, "all", "Wi-Fi and mobile data", a[kind]) + opt(kind, "wifi", "Wi-Fi only", a[kind]) + opt(kind, "never", "Never", a[kind]) + "</select>";
    }
    return '<div id="jcAutoDl"><h2 style="margin-top:20px;">Media auto-download</h2>' +
      '<label class="tog-row"><span>Photos</span>' + sel("photo") + "</label>" +
      '<label class="tog-row"><span>Videos</span>' + sel("video") + "</label>" +
      '<p class="settings-note">Downloaded photos and videos are saved straight to your phone gallery (album "Jilan Chat"). ' +
      "They stay in the gallery even if the message or the chat is deleted — only you can delete them from the gallery. View once media is never saved." +
      (bridge("saveToGallery") ? "" : " Saving needs the Jilan Chat app.") + "</p></div>";
  }
  function patchSettings() {
    var box = $("settingsExtras"); if (!box || box.querySelector("#jcAutoDl")) return;
    var tog = box.querySelector('input[data-tog="autosave"]');
    var row = tog && tog.closest ? tog.closest("label") : null;
    var wrap = document.createElement("div"); wrap.innerHTML = mediaBlock();
    if (row) {
      var h = row.previousElementSibling, note = row.nextElementSibling;
      if (note && note.classList.contains("settings-note")) note.parentNode.removeChild(note);
      if (h && h.tagName === "H2" && /Media/.test(h.textContent)) h.parentNode.removeChild(h);
      row.parentNode.replaceChild(wrap.firstChild, row);
    } else box.appendChild(wrap.firstChild);
  }
  function wrapSettings() {
    if (!JC.renderSettingsExtras || JC.renderSettingsExtras._v421) return;
    var orig = JC.renderSettingsExtras;
    JC.renderSettingsExtras = function () { var r = orig.apply(this, arguments); try { patchSettings(); } catch (e) {} return r; };
    JC.renderSettingsExtras._v421 = true;
    try { patchSettings(); } catch (e) {}
  }
  document.addEventListener("change", function (e) {
    var t = e.target; if (!t || !t.getAttribute) return;
    var k = t.getAttribute("data-ad"); if (!k) return;
    JC.setAutoDl(k, t.value); toast("Saved");
  });

  // ===================================================================
  // Saved-to-gallery tracking (per account, on this phone only)
  // ===================================================================
  function savedKey() { return "jc_saved_" + (me() || "x"); }
  function keyOf(chatId, msgId) { return chatId + "/" + msgId; }
  JC.isSavedMedia = function (chatId, msgId) { var l = lsGet(savedKey(), []); return Array.isArray(l) && l.indexOf(keyOf(chatId, msgId)) >= 0; };
  function markSaved(chatId, msgId) {
    var l = lsGet(savedKey(), []); if (!Array.isArray(l)) l = [];
    var k = keyOf(chatId, msgId); if (l.indexOf(k) >= 0) return;
    l.push(k); if (l.length > 5000) l = l.slice(l.length - 5000); lsSet(savedKey(), l);
  }
  function stamp() { var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + "-" + Math.floor(Math.random() * 1000); }
  function nativeSave(b64, mime, base, ext) {
    if (!bridge("saveToGallery")) return "nobridge";
    var r = ""; try { r = String(window.Android.saveToGallery(b64, mime, base + "-" + stamp() + "." + ext)); } catch (e) { r = "error"; }
    return r;
  }
  JC.saveVideoBlobToGallery = function (blob) {
    var mime = String(blob.type || "video/mp4").split(";")[0].toLowerCase();
    if (!/^video\/(mp4|webm)$/.test(mime)) mime = "video/mp4";
    return readBase64(blob).then(function (b64) { return nativeSave(b64, mime, "JilanChat-Video", mime === "video/webm" ? "webm" : "mp4"); });
  };
  function savePhoto(dataUrl) {
    var m = /^data:(image\/[a-z0-9.+-]+)(?:;[^,]*)?;base64,(.+)$/i.exec(String(dataUrl || ""));
    if (!m) return "error";
    var mime = m[1].toLowerCase();
    return nativeSave(m[2], mime, "JilanChat", /png/.test(mime) ? "png" : /webp/.test(mime) ? "webp" : "jpg");
  }

  // ---- photos: auto-save (replaces the old "save incoming photos" switch) ----
  function photoEligible(m) {
    return m && m.type === "image" && !m.deleted && !m.viewOnce && m.senderId !== me() &&
      typeof m.mediaData === "string" && m.mediaData.indexOf("data:image/") === 0;
  }
  function addPhotoBadge(chatId, msgId, m) {
    var d = JC.getMsgData && JC.getMsgData(msgId); var div = d && d.el;
    if (!div || div.querySelector(".jc-dl-badge")) return;
    var img = div.querySelector("img.bubble-img"); if (!img) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "jc-dl-badge"; b.setAttribute("aria-label", "Save to gallery");
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>';
    b.addEventListener("click", function (e) {
      e.stopPropagation();
      var r = savePhoto(m.mediaData);
      if (r === "ok") { markSaved(chatId, msgId); b.remove(); toast("Saved to gallery"); }
      else toast(r === "nobridge" ? "Saving needs the Jilan Chat app." : r === "permission" ? "Allow storage permission, then try again." : "Couldn't save. Try again.");
    });
    img.insertAdjacentElement("afterend", b);
  }
  JC.maybeAutoSave = function (msgId, m) {
    try {
      if (!photoEligible(m)) return false;
      var chatId = JC.currentChatId; if (!chatId) return false;
      if (JC.isSavedMedia(chatId, msgId)) return false;
      var a = JC.getAutoDl();
      if (allowed("photo") && tsMs(m.createdAt) >= (a.since || 0) && bridge("saveToGallery")) {
        markSaved(chatId, msgId);                      // mark first: never saved twice
        if (savePhoto(m.mediaData) === "ok") return true;
        var l = lsGet(savedKey(), []); lsSet(savedKey(), (l || []).filter(function (k) { return k !== keyOf(chatId, msgId); }));
      }
      setTimeout(function () { if (JC.currentChatId === chatId) addPhotoBadge(chatId, msgId, m); }, 0);
    } catch (e) {}
    return false;
  };

  // ---- videos: WhatsApp-style download button + auto-download ----
  var DL_ICON = '<svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>';
  var PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var dlQueue = [], dlBusy = false;
  function runQueue() {
    if (dlBusy || !dlQueue.length) return;
    var job = dlQueue.shift(); dlBusy = true;
    job().catch(function () {}).then(function () { dlBusy = false; runQueue(); });
  }
  function downloadVideo(vb, chatId, isGroup, msgId, m, manual) {
    if (vb._dl) return vb._dl;
    var play = vb.querySelector(".vb-play"), bar = vb.querySelector(".vb-bar"), fill = bar && bar.querySelector("i");
    vb.classList.add("loading"); if (bar) bar.classList.remove("hidden");
    vb._dl = JC.loadVideoBlobUrl(chatId, !!isGroup, msgId, m, function (f) { if (fill) fill.style.width = Math.round(f * 100) + "%"; })
      .then(function (url) { return fetch(url).then(function (r) { return r.blob(); }); })
      .then(function (blob) {
        if (JC.isSavedMedia(chatId, msgId)) return "ok";
        return JC.saveVideoBlobToGallery(blob).then(function (r) {
          if (r === "ok") markSaved(chatId, msgId);
          if (manual) toast(r === "ok" ? "Saved to gallery" : r === "nobridge" ? "Downloaded. Saving to gallery needs the Jilan Chat app." : r === "permission" ? "Allow storage permission, then try again." : "Downloaded, but couldn't save to gallery.");
          return r;
        });
      })
      .then(function (r) {
        vb.classList.remove("need-dl");
        if (play) { play.innerHTML = PLAY_ICON; play.setAttribute("aria-label", "Play video"); }
        return r;
      }, function (e) {
        if (manual) toast("Video not available.");
        throw e;
      })
      .then(function (r) { vb.classList.remove("loading"); if (bar) bar.classList.add("hidden"); vb._dl = null; return r; },
        function (e) { vb.classList.remove("loading"); if (bar) bar.classList.add("hidden"); vb._dl = null; throw e; });
    return vb._dl;
  }
  function wrapVideoBubble() {
    if (!JC.wireVideoBubble || JC.wireVideoBubble._v421) return;
    var orig = JC.wireVideoBubble;
    JC.wireVideoBubble = function (vb, m, msgId, isGroup) {
      var r = orig.apply(this, arguments);
      try {
        var chatId = JC.currentChatId;
        if (!vb || !msgId || !m || m.viewOnce || m.deleted || m.senderId === me()) return r;
        if (JC.isSavedMedia(chatId, msgId)) return r;
        vb.classList.add("need-dl");
        var play = vb.querySelector(".vb-play");
        if (play) { play.innerHTML = DL_ICON; play.setAttribute("aria-label", "Download video"); }
        // capture: first tap downloads + saves (like WhatsApp), next tap plays
        vb.addEventListener("click", function (e) {
          if (!vb.classList.contains("need-dl")) return;
          e.stopImmediatePropagation(); e.preventDefault();
          downloadVideo(vb, chatId, isGroup, msgId, m, true).catch(function () {});
        }, true);
        var a = JC.getAutoDl();
        if (allowed("video") && tsMs(m.createdAt) >= (a.since || 0)) {
          dlQueue.push(function () {
            if (JC.currentChatId !== chatId || !document.body.contains(vb)) return Promise.resolve();
            return downloadVideo(vb, chatId, isGroup, msgId, m, false);
          });
          runQueue();
        }
      } catch (e) {}
      return r;
    };
    JC.wireVideoBubble._v421 = true;
  }

  // Viewer "Save" on a video: use correct .mp4 name and mark as saved.
  document.addEventListener("click", function (e) {
    var b = $("viewerSave"); if (!b || !(e.target === b || b.contains(e.target))) return;
    var vid = $("viewerVideo");
    if (!vid || vid.classList.contains("hidden") || !vid.src) return;
    var viewer = $("viewer"); if (viewer && viewer.classList.contains("vo-mode")) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (!bridge("saveToGallery")) { toast("Saving needs the Jilan Chat app."); return; }
    toast("Saving video…");
    fetch(vid.src).then(function (r) { return r.blob(); }).then(JC.saveVideoBlobToGallery).then(function (r) {
      toast(r === "ok" ? "Saved to gallery" : r === "permission" ? "Allow storage permission, then try again." : "Couldn't save. Try again.");
    }).catch(function () { toast("Couldn't save. Try again."); });
  }, true);

  // ===================================================================
  // Video forward
  // ===================================================================
  var srcOf = (typeof WeakMap === "function") ? new WeakMap() : null;
  function rememberSrc(msgId) {
    var d = JC.getMsgData && JC.getMsgData(msgId);
    if (d && d.m && srcOf) srcOf.set(d.m, { msgId: msgId, chatId: JC.currentChatId, isGroup: !!(d.isGroup || JC.currentChatIsGroup) });
    return d;
  }
  function rememberAllOnScreen() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-msg-id]"), function (el) { rememberSrc(el.getAttribute("data-msg-id")); });
  }
  var pill = null;
  function showPill(t) {
    if (!pill) { pill = document.createElement("div"); pill.className = "jc-fwd-pill"; document.body.appendChild(pill); }
    pill.textContent = t; pill.style.display = "block";
  }
  function hidePill() { if (pill) pill.style.display = "none"; }

  JC.forwardVideoTo = function (entry, m) {
    var src = srcOf && srcOf.get(m);
    if (!entry || !m || !src || !JC.db || !me()) { toast("Couldn't forward."); return Promise.resolve(); }
    if (m.viewOnce) { toast("View once videos can't be forwarded."); return Promise.resolve(); }
    var isGroup = entry.type === "group", id = isGroup ? (entry.groupId || entry.chatId) : entry.chatId;
    var root = JC.db.collection(isGroup ? "groups" : "chats").doc(id), col = root.collection("messages");
    var newId = col.doc().id, done = 0, parts = [];
    showPill("Forwarding video — getting video…");
    return JC.loadVideoBlobUrl(src.chatId, src.isGroup, src.msgId, m, function (f) { showPill("Forwarding video — getting " + Math.round(f * 100) + "%"); })
      .then(function (url) { return fetch(url).then(function (r) { return r.blob(); }); })
      .then(function (blob) {
        return readBase64(blob).then(function (b64) {
          parts = JC.splitVideoChunks(b64);
          if (!parts.length || parts.length > (JC.VIDEO_MAX_CHUNKS || 6)) throw new Error("too-big");
          var v = m.video || {};
          var video = { thumb: v.thumb, chunks: parts.length, size: blob.size, mime: (/^video\/(mp4|webm)$/.test(v.mime) ? v.mime : "video/mp4") };
          if (v.w) video.w = v.w | 0; if (v.h) video.h = v.h | 0;
          function next() {
            if (done >= parts.length) return Promise.resolve();
            var n = done;
            return col.doc(newId).collection("chunks").doc(String(n)).set({ d: parts[n], i: n, by: me() }).then(function () {
              done++; showPill("Forwarding video — sending " + done + " of " + parts.length); return next();
            });
          }
          return next().then(function () {
            var now = fv().serverTimestamp();
            var msg = { senderId: me(), type: "video", text: m.text || "", createdAt: now, status: "sent", forwarded: true, video: video };
            if (m.durationSec) msg.durationSec = Math.min(70, Math.max(1, Math.round(m.durationSec)));
            return col.doc(newId).set(msg).then(function () {
              if (JC.notifyAfterSend) JC.notifyAfterSend(isGroup, id, entry.otherUid, msg); // v4.26
              if (isGroup) return root.update({ lastMessage: "Video", lastMessageAt: now });
              return root.update({ lastMessage: "Video", lastMessageAt: now, lastSenderId: me() }).then(function () {
                return JC.db.collection("userChats").doc(entry.otherUid).collection("list").doc(id)
                  .set({ chatId: id, otherUid: me(), unreadCount: fv().increment(1), lastMessageAt: now }, { merge: true });
              });
            });
          });
        });
      })
      .then(function () { hidePill(); toast("Forwarded"); })
      .catch(function () {
        for (var k = 0; k < done; k++) col.doc(newId).collection("chunks").doc(String(k)).delete().catch(function () {});
        hidePill(); toast("Couldn't forward.");
      });
  };
  function wrapForward() {
    if (JC.forwardTo && !JC.forwardTo._v421) {
      var oft = JC.forwardTo;
      JC.forwardTo = function (entry, m) {
        if (m && m.type === "video") return JC.forwardVideoTo(entry, m);
        return oft.apply(this, arguments);
      };
      JC.forwardTo._v421 = true;
    }
    if (JC.openForward && !JC.openForward._v421) {
      var oof = JC.openForward;
      JC.openForward = function (msgId) {
        var d = rememberSrc(msgId);
        if (d && d.m && d.m.type === "video") {
          if (d.m.viewOnce) { toast("View once videos can't be forwarded."); return; }
          // reuse the old picker by handing it a stand-in type, then forwarding the real video
          var real = d.m, stand = {}; for (var k in real) stand[k] = real[k]; stand.type = "__video_fwd";
          if (srcOf) srcOf.set(stand, srcOf.get(real));
          stand._real = real;
          d.m = stand;
          try { return oof.apply(this, arguments); } finally { d.m = real; }
        }
        return oof.apply(this, arguments);
      };
      JC.openForward._v421 = true;
      var oft2 = JC.forwardTo;
      JC.forwardTo = function (entry, m) {
        if (m && m.type === "__video_fwd" && m._real) return JC.forwardVideoTo(entry, m._real);
        return oft2.apply(this, arguments);
      };
      JC.forwardTo._v421 = true;
    }
    if (JC.forwardable && !JC.forwardable._v421) {
      var ofa = JC.forwardable;
      JC.forwardable = function (m) {
        if (m && m.type === "video") return !m.deleted && !m.viewOnce && !!(m.video && m.video.chunks);
        return ofa.apply(this, arguments);
      };
      JC.forwardable._v421 = true;
    }
    if (JC.forwardSelected && !JC.forwardSelected._v421) {
      var ofs = JC.forwardSelected;
      JC.forwardSelected = function () { rememberAllOnScreen(); return ofs.apply(this, arguments); };
      JC.forwardSelected._v421 = true;
    }
  }

  // ---- styles ----
  var css = document.createElement("style");
  css.textContent =
    ".jc-dl-badge{position:absolute;right:8px;bottom:26px;width:34px;height:34px;border-radius:50%;border:none;background:rgba(11,20,26,.6);color:#fff;display:flex;align-items:center;justify-content:center;z-index:2;cursor:pointer}" +
    ".msg.photo-msg{position:relative}" +
    ".vbub.need-dl .vb-play svg{margin-left:0}" +
    ".jc-fwd-pill{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:9999;background:var(--hatch-widget-surface,#1f2c34);color:#fff;background:rgba(11,20,26,.9);padding:8px 14px;border-radius:18px;font-size:13px;display:none;max-width:90vw;box-sizing:border-box;text-align:center}";
  document.head.appendChild(css);

  function wireAll() { wrapSettings(); wrapVideoBubble(); wrapForward(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wireAll); else wireAll();
  setTimeout(wireAll, 1500); setTimeout(wireAll, 5000);
})();
