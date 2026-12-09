/* =====================================================================
   Jilan Chat v4.18 (2026-11-29)
   1) Walkie-Talkie: hold the radio button in a 1-to-1 chat, talk,
      release = sent. On the other phone it plays aloud by itself while
      Jilan Chat is OPEN (any screen). App closed = normal voice message
      + notification (closed-app auto-play is NOT possible/proven).
      Settings > Chats > "Auto-play walkie-talkie" (default ON).
   2) Video status (no Storage, Spark plan): video compressed to max 30 s,
      split into hidden part docs inside the same statuses/{uid}/items
      collection (no createdAt, so lists never show them).
   3) Several photos / videos picked together are all sent, in order.
   4) Select messages (long-press > Select, then tap more): Forward to
      one or more chats, Copy, Delete for me.
   ===================================================================== */
(function () {
  "use strict";
  var JC = window.JC = window.JC || {};
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function me() { return JC.currentUser ? JC.currentUser.uid : ""; }
  function toast(t) { if (JC.toast) JC.toast(t); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function tsMs(t) { if (!t) return 0; if (typeof t === "number") return t; if (t.toMillis) return t.toMillis(); if (t.seconds) return t.seconds * 1000; return 0; }

  // =====================================================================
  // 1. Walkie-Talkie
  // =====================================================================
  var WT_KEY = "jilanchat-walkie-autoplay", WT_PLAYED = "jilanchat-walkie-played";
  JC.WALKIE_FRESH_MS = 120000;  // only messages younger than 2 minutes auto-play
  JC.walkieAutoplayOn = function () { var v = lsGet(WT_KEY, true); return !(v === false || v === 0 || v === "0" || v === "false"); };
  JC.setWalkieAutoplay = function (on) { lsSet(WT_KEY, !!on); };
  function playedSet() { return lsGet(WT_PLAYED, []); }
  function wasPlayed(id) { return playedSet().indexOf(id) >= 0; }
  function markPlayed(id) { var a = playedSet(); if (a.indexOf(id) < 0) a.push(id); if (a.length > 200) a = a.slice(-200); lsSet(WT_PLAYED, a); }
  JC.walkieShouldPlay = function (msgKey, m, now) {
    if (!m || !m.walkie || m.type !== "voice" || m.deleted) return false;
    if (!m.senderId || m.senderId === me()) return false;
    if (!JC.walkieAutoplayOn()) return false;
    if (typeof document !== "undefined" && document.visibilityState && document.visibilityState !== "visible") return false;
    if (JC.isBlocked && JC.isBlocked(m.senderId)) return false;
    var at = tsMs(m.createdAt); if (!at) return false;
    if ((now || Date.now()) - at > JC.WALKIE_FRESH_MS) return false;
    if (wasPlayed(msgKey)) return false;
    if (typeof m.mediaData !== "string" || m.mediaData.indexOf("data:audio/") !== 0) return false;
    return true;
  };
  var wtAudio = null;
  function walkieBanner(name, onStop) {
    var b = $("jcWalkieBanner");
    if (!b) {
      b = document.createElement("div"); b.id = "jcWalkieBanner"; b.className = "wt-banner";
      document.body.appendChild(b);
    }
    b.innerHTML = '<span class="wt-dot"></span><span class="wt-txt">Walkie-Talkie from <b>' + esc(name || "Contact") + '</b></span><button type="button" class="wt-stop">Stop</button>';
    b.classList.add("show");
    b.querySelector(".wt-stop").onclick = function () { onStop(); };
    return b;
  }
  function hideBanner() { var b = $("jcWalkieBanner"); if (b) b.classList.remove("show"); }
  JC.playWalkie = function (msgKey, m, name) {
    if (!JC.walkieShouldPlay(msgKey, m)) return false;
    markPlayed(msgKey);
    try { if (wtAudio) wtAudio.pause(); } catch (e) {}
    try {
      var a = new Audio(m.mediaData);
      wtAudio = a;
      function stop() { try { a.pause(); } catch (e) {} hideBanner(); }
      walkieBanner(name, stop);
      a.onended = hideBanner; a.onerror = hideBanner;
      var pr = a.play(); if (pr && pr.catch) pr.catch(function () { hideBanner(); toast("Walkie-talkie from " + (name || "a contact") + " — tap it in the chat to play."); });
      if (navigator.vibrate) { try { navigator.vibrate(120); } catch (e) {} }
    } catch (e) { hideBanner(); return false; }
    return true;
  };
  function nameOf(uid) {
    var p = JC.getCachedProfile ? JC.getCachedProfile(uid) : null;
    if (!p && JC.currentChatOtherUid === uid) p = JC.currentChatOther;
    return (p && p.displayName) || "Contact";
  }
  // In the open chat: every rendered message passes here.
  function wrapDecorate() {
    var dec = JC.decorateMessage;
    if (!dec || dec._v418) return;
    JC.decorateMessage = function (div, msgId, m, isGroup) {
      var r = dec.apply(this, arguments);
      try {
        if (m && m.walkie && m.type === "voice" && div && !div.querySelector(".wt-label")) {
          var l = document.createElement("div"); l.className = "wt-label"; l.textContent = "Walkie-Talkie";
          div.insertBefore(l, div.firstChild);
        }
        if (!isGroup && m && m.walkie) JC.playWalkie((JC.currentChatId || "") + "/" + msgId, m, nameOf(m.senderId));
      } catch (e) {}
      return r;
    };
    JC.decorateMessage._v418 = true;
  }
  // App open on another screen: watch my chat list, check the newest message.
  var listUnsub = null, lastSeenAt = {};
  function watchList() {
    if (listUnsub || !JC.db || !JC.currentUser) return;
    var uid = me();
    listUnsub = JC.db.collection("userChats").doc(uid).collection("list").onSnapshot(function (snap) {
      snap.docChanges().forEach(function (ch) {
        var e = ch.doc.data() || {}, chatId = e.chatId || ch.doc.id;
        var at = tsMs(e.lastMessageAt);
        var prev = lastSeenAt[chatId]; lastSeenAt[chatId] = at;
        if (ch.type !== "modified" || !prev || at <= prev) return;
        if (e.type === "group" || e.groupId) return;
        if (chatId === JC.currentChatId) return;            // open chat handles it
        if (!JC.walkieAutoplayOn()) return;
        JC.db.collection("chats").doc(chatId).collection("messages").orderBy("createdAt", "desc").limit(1).get().then(function (s) {
          s.forEach(function (d) {
            var m = d.data();
            if (!m || !m.walkie) return;
            var other = m.senderId;
            var show = function (nm) { JC.playWalkie(chatId + "/" + d.id, m, nm); };
            var p = JC.getCachedProfile ? JC.getCachedProfile(other) : null;
            if (p) show(p.displayName);
            else JC.db.collection("users").doc(other).get().then(function (u) { show(u.exists ? u.data().displayName : "Contact"); }).catch(function () { show("Contact"); });
          });
        }).catch(function () {});
      });
    }, function () { listUnsub = null; });
  }
  JC._stopWalkieWatch = function () { if (listUnsub) { listUnsub(); listUnsub = null; } };

  function wireWalkieButton() {
    var b = $("btnWalkie");
    if (b && JC.wireHoldToRecord) JC.wireHoldToRecord(b, { walkie: true, allowLock: false });
    var oc = JC.onChatOpened;
    if (!(oc && oc._v418)) {
      JC.onChatOpened = function (chatId, otherUid, isGroup) {
        var r = oc ? oc.apply(this, arguments) : undefined;
        var w = $("btnWalkie"); if (w) w.classList.toggle("hidden", !!isGroup);
        return r;
      };
      JC.onChatOpened._v418 = true;
    }
  }
  JC.onRecordStarted = function (walkie) { if (walkie) toast("Talking… release to send"); };

  // Settings > Chats toggle.
  function addSettingsToggle() {
    var body = $("settingsBody"); if (!body || $("setWalkieRow")) return;
    var h = document.createElement("h2"); h.textContent = "Walkie-Talkie"; h.style.marginTop = "20px";
    var d = document.createElement("div"); d.id = "setWalkieRow";
    d.innerHTML = '<label class="tog-row"><span>Auto-play walkie-talkie</span><input type="checkbox" id="togWalkie"' + (JC.walkieAutoplayOn() ? " checked" : "") + '></label>' +
      '<p class="settings-note">Hold the radio button in a chat, talk, and let go. While Jilan Chat is open, your contact hears it right away on the speaker. If their app is closed, it arrives as a normal voice message.</p>';
    body.appendChild(h); body.appendChild(d);
    d.querySelector("#togWalkie").addEventListener("change", function () { JC.setWalkieAutoplay(this.checked); toast(this.checked ? "Walkie-talkie auto-play on" : "Walkie-talkie auto-play off"); });
    if (JC.tagSettings) try { JC.tagSettings(); } catch (e) {}
  }

  // =====================================================================
  // 2. Video status (chunked into hidden part docs)
  // =====================================================================
  JC.STATUS_VIDEO_MAX_SEC = 90;   // v4.28: was 30 (1:30)
  JC.STATUS_VIDEO_MAX_BYTES = 3145728; // v4.28: 6 parts x 700k chars
  JC.STATUS_VIDEO_PART_CHARS = 700000;
  JC.STATUS_VIDEO_MAX_PARTS = 6;
  function itemsCol(uid) { return JC.db.collection("statuses").doc(uid).collection("items"); }
  function readB64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { var s = String(r.result || ""); var i = s.indexOf(","); res(i >= 0 ? s.slice(i + 1) : ""); };
      r.onerror = function () { rej(new Error("read-failed")); };
      r.readAsDataURL(blob);
    });
  }
  function loadVid(url) {
    return new Promise(function (res, rej) {
      var v = document.createElement("video");
      v.preload = "auto"; v.playsInline = true; v.muted = true; v.setAttribute("playsinline", "");
      var t = setTimeout(function () { rej(new Error("video-load-timeout")); }, 20000);
      v.onloadedmetadata = function () { clearTimeout(t); res(v); };
      v.onerror = function () { clearTimeout(t); rej(new Error("video-unreadable")); };
      v.src = url;
    });
  }
  function seekTo(v, t) {
    return new Promise(function (res) { var done = false; function ok() { if (!done) { done = true; res(); } } v.onseeked = ok; setTimeout(ok, 2500); try { v.currentTime = t; } catch (e) { ok(); } });
  }
  function thumbOf(v) {
    var w = v.videoWidth || 320, h = v.videoHeight || 180, s = Math.min(1, 320 / Math.max(w, h));
    var c = document.createElement("canvas"); c.width = Math.max(2, Math.round(w * s)); c.height = Math.max(2, Math.round(h * s));
    try { c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.55); } catch (e) { return ""; }
  }
  JC.splitParts = function (b64, size) { var out = []; for (var i = 0; i < b64.length; i += size) out.push(b64.slice(i, i + size)); return out.length ? out : [""]; };
  JC.postVideoStatus = function (file) {
    if (!file || !JC.db || !JC.currentUser) return Promise.resolve(false);
    var uid = me(), url = URL.createObjectURL(file), meta = { dur: 0, thumb: "" };
    toast("Preparing video status…");
    return loadVid(url).then(function (v) {
      meta.dur = isFinite(v.duration) ? v.duration : 0;
      return seekTo(v, Math.min(0.6, (meta.dur || 1) / 3)).then(function () {
        meta.thumb = thumbOf(v);
        var limit = Math.min(JC.STATUS_VIDEO_MAX_SEC, meta.dur || JC.STATUS_VIDEO_MAX_SEC);
        if (meta.dur > JC.STATUS_VIDEO_MAX_SEC) toast("Only the first " + JC.STATUS_VIDEO_MAX_SEC + " seconds will be posted.");
        var small = file.size <= 1500000 && meta.dur <= JC.STATUS_VIDEO_MAX_SEC && /^video\/(mp4|webm)$/.test(file.type);
        // v4.28: in-app camera clips are already low bitrate — post as they are.
        var cam = JC._camDur > 0 && JC._camDur <= JC.STATUS_VIDEO_MAX_SEC + 0.5 && file.size <= JC.STATUS_VIDEO_MAX_BYTES && /^video\/(mp4|webm)$/.test(file.type);
        if (small || cam) return { blob: file, mime: file.type, w: v.videoWidth, h: v.videoHeight };
        // v4.28: robust compressor (retries other format / smaller size, checks size).
        if (JC.compressVideoRange) {
          var lp = -1;
          return JC.compressVideoRange(url, 0, limit, function (f) {
            var pct = Math.round((f || 0) * 10) * 10;
            if (pct !== lp && pct > 0 && pct < 100) { lp = pct; toast("Preparing video status… " + pct + "%"); }
          });
        }
        if (!JC.compressVideo) throw new Error("no-encoder");
        var lastPct = -1;
        // compressVideo sizes its bitrate for 3 MB; for 30 s that is ~2.6 MB.
        return JC.compressVideo(v, limit, function (f) {
          var pct = Math.round(f * 10) * 10;
          if (pct !== lastPct && pct > 0 && pct < 100) { lastPct = pct; toast("Preparing video status… " + pct + "%"); }
        });
      });
    }).then(function (out) {
      try { URL.revokeObjectURL(url); } catch (e) {}
      if (!out || !out.blob || !out.blob.size) throw new Error("empty");
      if (out.blob.size > JC.STATUS_VIDEO_MAX_BYTES) { toast("Video is too large for a status. Try a shorter clip."); return false; }
      return readB64(out.blob).then(function (b64) {
        var parts = JC.splitParts(b64, JC.STATUS_VIDEO_PART_CHARS);
        if (parts.length > JC.STATUS_VIDEO_MAX_PARTS) { toast("Video is too large for a status. Try a shorter clip."); return false; }
        var exp = Date.now() + 24 * 3600 * 1000;
        var mainRef = itemsCol(uid).doc(), ids = [], i = 0;
        toast("Posting video status…");
        function next() {
          if (i >= parts.length) return Promise.resolve();
          var ref = itemsCol(uid).doc(); ids.push(ref.id);
          // Part doc: NO createdAt (status lists order by createdAt, so it never shows).
          return ref.set({ type: "video", part: i, of: mainRef.id, d: parts[i], vexp: exp }).then(function () { i++; return next(); });
        }
        return next().then(function () {
          var doc = {
            type: "video", durationSec: Math.max(1, Math.min(JC.STATUS_VIDEO_MAX_SEC, Math.round(meta.dur || 1))),
            video: { thumb: meta.thumb && meta.thumb.length < 60000 ? meta.thumb : "", parts: ids, size: out.blob.size, mime: out.mime || "video/webm", w: out.w | 0, h: out.h | 0 },
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            expiresAt: firebase.firestore.Timestamp.fromMillis(exp)
          };
          return mainRef.set(doc);
        }).then(function () {
          if (JC.closeStatusComposer) JC.closeStatusComposer();
          toast("Status posted — it disappears in 24 hours.");
          if (JC.loadStatusLists) JC.loadStatusLists();
          return true;
        }).catch(function (e) {
          ids.forEach(function (id) { itemsCol(uid).doc(id).delete().catch(function () {}); });
          toast("Couldn't post video status.");
          return false;
        });
      });
    }).catch(function () {
      try { URL.revokeObjectURL(url); } catch (e) {}
      toast("Couldn't prepare this video. Try a shorter clip.");
      return false;
    });
  };
  var vidCache = {};
  JC.loadStatusVideoUrl = function (item) {
    var d = item && item.data, v = d && d.video;
    if (!v || !v.parts || !v.parts.length) return Promise.reject(new Error("no-parts"));
    var key = item.ownerUid + "/" + item.id;
    if (vidCache[key]) return Promise.resolve(vidCache[key]);
    return Promise.all(v.parts.map(function (id, k) {
      return itemsCol(item.ownerUid).doc(id).get().then(function (s) {
        var p = s.exists ? s.data() : null;
        if (!p || typeof p.d !== "string" || p.part !== k || p.of !== item.id) throw new Error("part-missing");
        return p.d;
      });
    })).then(function (list) {
      var bin = atob(list.join("")), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      vidCache[key] = URL.createObjectURL(new Blob([bytes], { type: v.mime || "video/webm" }));
      return vidCache[key];
    });
  };
  function wrapStatus() {
    var pm = JC.postMediaStatus;
    if (pm && !pm._v418) {
      JC.postMediaStatus = function (file) {
        if (file && file.type && file.type.indexOf("video/") === 0) return JC.postVideoStatus(file);
        return pm.apply(this, arguments);
      };
      JC.postMediaStatus._v418 = true;
    }
    var del = JC.deleteMyStatus;
    if (del && !del._v418) {
      JC.deleteMyStatus = function (statusId) {
        var uid = me();
        if (uid && JC.db) itemsCol(uid).doc(statusId).get().then(function (s) {
          var v = s.exists && s.data().video;
          if (v && v.parts) v.parts.forEach(function (id) { itemsCol(uid).doc(id).delete().catch(function () {}); });
        }).catch(function () {}).then(function () { del.call(JC, statusId); });
        else return del.apply(this, arguments);
      };
      JC.deleteMyStatus._v418 = true;
    }
    var sV = $("sasVideo");
    if (sV && !sV._v418) {
      sV._v418 = true;
      sV.addEventListener("click", function () {
        if (JC.closeStatusAddSheet) JC.closeStatusAddSheet();
        var fi = $("statusFileInput"); if (!fi) return;
        fi.setAttribute("accept", "video/*");
        fi.click();
        setTimeout(function () { fi.setAttribute("accept", "image/*"); }, 1500);
      });
    }
  }
  // Owner-side cleanup of expired video parts (frees free-plan storage).
  function cleanupParts() {
    var uid = me(); if (!uid || !JC.db) return;
    itemsCol(uid).where("vexp", "<", Date.now()).limit(20).get().then(function (s) {
      s.forEach(function (d) { d.ref.delete().catch(function () {}); });
    }).catch(function () {});
  }

  // =====================================================================
  // 3. Several photos / videos at once
  // =====================================================================
  JC.MULTI_SEND_MAX = 10;
  JC.sendFilesInOrder = function (files) {
    files = Array.prototype.slice.call(files || []);
    if (files.length > JC.MULTI_SEND_MAX) { toast("Sending the first " + JC.MULTI_SEND_MAX + " files."); files = files.slice(0, JC.MULTI_SEND_MAX); }
    var chatId = JC.currentChatId, i = 0, ok = 0;
    toast("Sending " + files.length + " files…");
    function one(f) {
      var isImg = f.type && f.type.indexOf("image/") === 0, isVid = f.type && f.type.indexOf("video/") === 0;
      if (isImg && JC.imageFileToDataUrl && JC.sendImageDataUrl) {
        return new Promise(function (res) { JC.imageFileToDataUrl(f, function (u) { Promise.resolve(JC.sendImageDataUrl(u, f.name)).then(res, function () { res(false); }); }); });
      }
      if (isVid && JC.sendVideoFile) return Promise.resolve(JC.sendVideoFile(f)).catch(function () { return false; });
      try { JC.sendFile(f); } catch (e) {}
      return Promise.resolve(true);
    }
    function next() {
      if (i >= files.length) { if (files.length > 1) toast("Sent " + ok + " of " + files.length + "."); return Promise.resolve(ok); }
      if (JC.currentChatId !== chatId) { toast("Chat closed — sent " + ok + " of " + files.length + "."); return Promise.resolve(ok); }
      var f = files[i++];
      return one(f).then(function (r) { if (r !== false) ok++; return next(); });
    }
    return next();
  };

  // =====================================================================
  // 4. Select messages: Forward (to several chats) / Copy / Delete for me
  // =====================================================================
  var selecting = false, sel = {};
  JC.isSelecting = function () { return selecting; };
  function idOfEl(el) {
    var all = JC.allMsgData ? JC.allMsgData() : {};
    for (var k in all) if (all[k] && all[k].el === el) return k;
    return null;
  }
  function selBar() {
    var b = $("jcSelBar");
    if (!b) {
      b = document.createElement("div"); b.id = "jcSelBar"; b.className = "sel-bar hidden";
      b.innerHTML = '<button type="button" class="sel-x" data-sa="close" aria-label="Close">&#x2715;</button><span class="sel-count">0</span>' +
        '<button type="button" data-sa="copy">Copy</button><button type="button" data-sa="forward">Forward</button><button type="button" data-sa="delete" class="sel-del">Delete</button>';
      var chat = $("screen-chat"); (chat || document.body).appendChild(b);
      b.addEventListener("click", function (e) {
        var t = e.target; while (t && t !== b && !(t.getAttribute && t.getAttribute("data-sa"))) t = t.parentNode;
        if (!t || t === b) return;
        var a = t.getAttribute("data-sa");
        if (a === "close") JC.endSelect();
        else if (a === "copy") JC.copySelected();
        else if (a === "forward") JC.forwardSelected();
        else if (a === "delete") JC.deleteSelected();
      });
    }
    return b;
  }
  function paintSel() {
    var n = Object.keys(sel).length, b = selBar();
    b.querySelector(".sel-count").textContent = n + " selected";
    if (!n) JC.endSelect();
  }
  JC.toggleSelect = function (id) {
    var d = JC.getMsgData ? JC.getMsgData(id) : null; if (!d) return;
    if (sel[id]) { delete sel[id]; d.el.classList.remove("selected"); }
    else { sel[id] = 1; d.el.classList.add("selected"); }
    paintSel();
  };
  JC.startSelect = function (id) {
    selecting = true; sel = {};
    var s = $("screen-chat"); if (s) s.classList.add("selecting");
    selBar().classList.remove("hidden");
    if (id) JC.toggleSelect(id);
  };
  JC.endSelect = function () {
    selecting = false;
    Object.keys(sel).forEach(function (id) { var d = JC.getMsgData && JC.getMsgData(id); if (d && d.el) d.el.classList.remove("selected"); });
    sel = {};
    var s = $("screen-chat"); if (s) s.classList.remove("selecting");
    var b = $("jcSelBar"); if (b) b.classList.add("hidden");
  };
  function selectedSorted() {
    return Object.keys(sel).map(function (id) { return { id: id, d: JC.getMsgData(id) }; }).filter(function (x) { return x.d; })
      .sort(function (a, b) { return (tsMs(a.d.m.createdAt) || 9e15) - (tsMs(b.d.m.createdAt) || 9e15); });
  }
  JC.copySelected = function () {
    var t = selectedSorted().map(function (x) { return x.d.m.text || ""; }).filter(Boolean).join("\n");
    if (!t) { toast("Only text can be copied."); return; }
    try { navigator.clipboard.writeText(t).then(function () { toast("Copied"); }, function () { toast("Couldn't copy"); }); } catch (e) { toast("Couldn't copy"); }
    JC.endSelect();
  };
  JC.deleteSelected = function () {
    var list = selectedSorted();
    if (!list.length) return;
    var html = '<div class="sheet-title">Delete ' + list.length + " message" + (list.length > 1 ? "s" : "") + " for me?</div>" + JC.sheetItem("yes", "Delete for me", "danger");
    JC.openSheet(html, function (act) {
      if (act !== "yes") return;
      list.forEach(function (x) { try { JC.deleteForMe(x.id); } catch (e) {} });
      JC.endSelect();
      toast("Deleted");
    });
  };
  JC.forwardable = function (m) {
    return !!(m && !m.deleted && !m.viewOnce && !m.poll && m.type !== "video" && m.type !== "file");
  };
  JC.forwardSelected = function () {
    var list = selectedSorted().filter(function (x) { return JC.forwardable(x.d.m); });
    var skipped = Object.keys(sel).length - list.length;
    if (!list.length) { toast("These messages can't be forwarded."); return; }
    JC.db.collection("userChats").doc(me()).collection("list").orderBy("lastMessageAt", "desc").get().then(function (snap) {
      var entries = [];
      snap.forEach(function (doc) {
        var e = doc.data(); e._id = doc.id; if (!e.chatId) e.chatId = doc.id;
        if (e.type !== "group" && JC.isBlocked && JC.isBlocked(e.otherUid)) return;
        entries.push(e);
      });
      if (!entries.length) { toast("No chats found."); return; }
      JC.modal('<div class="sheet-title">Forward ' + list.length + " message" + (list.length > 1 ? "s" : "") + ' to</div><div class="pick-list">' + entries.map(function (e, i) {
        return '<label class="pick-row"><input type="checkbox" name="fw" value="' + i + '"><span class="pr-name" data-fi="' + i + '">' + (e.type === "group" ? "Group" : "Chat") + "</span></label>";
      }).join("") + '</div><div class="modal-actions"><button type="button" class="btn btn-ghost" id="fwCancel">Cancel</button><button type="button" class="btn btn-primary" id="fwOk">Send</button></div>', function (card, close) {
        entries.forEach(function (e, i) {
          var ref = e.type === "group" ? JC.db.collection("groups").doc(e.groupId || e.chatId) : JC.db.collection("users").doc(e.otherUid);
          ref.get().then(function (s) { var el = card.querySelector('[data-fi="' + i + '"]'); if (el && s.exists) el.textContent = s.data().name || s.data().displayName || "Chat"; }).catch(function () {});
        });
        card.querySelector("#fwCancel").onclick = close;
        card.querySelector("#fwOk").onclick = function () {
          var targets = Array.prototype.filter.call(card.querySelectorAll("input[name=fw]"), function (i) { return i.checked; }).map(function (i) { return entries[+i.value]; });
          if (!targets.length) { toast("Choose a chat first."); return; }
          close();
          JC.forwardMany(list.map(function (x) { return x.d.m; }), targets).then(function (r) {
            toast("Forwarded " + r.ok + " of " + r.total + (skipped ? " (" + skipped + " can't be forwarded)" : "") + ".");
          });
          JC.endSelect();
        };
      });
    }).catch(function () { toast("Couldn't load chats."); });
  };
  // Sequential (keeps order); forwardTo's own toasts are muted meanwhile.
  var muting = 0, muteHits = { ok: 0, fail: 0 };
  function wrapToast() {
    var t = JC.toast; if (!t || t._v418) return;
    JC.toast = function (msg) {
      if (muting && (msg === "Forwarded" || msg === "Couldn't forward.")) { if (msg === "Forwarded") muteHits.ok++; else muteHits.fail++; return; }
      return t.apply(this, arguments);
    };
    JC.toast._v418 = true;
  }
  JC.forwardMany = function (msgs, targets) {
    var jobs = []; targets.forEach(function (t) { msgs.forEach(function (m) { jobs.push([t, m]); }); });
    muting++; muteHits = { ok: 0, fail: 0 };
    var i = 0;
    function next() {
      if (i >= jobs.length) return Promise.resolve();
      var j = jobs[i++];
      return Promise.resolve(JC.forwardTo(j[0], j[1])).catch(function () {}).then(next);
    }
    return next().then(function () { muting--; return { ok: muteHits.ok, total: jobs.length }; });
  };
  function wrapSheet() {
    var ei = JC.extraMessageItems;
    if (!(ei && ei._v418)) {
      JC.extraMessageItems = function (msgId, m, mk) {
        var r = ei ? ei.apply(this, arguments) : "";
        return mk("select", "Select") + (r || "");
      };
      JC.extraMessageItems._v418 = true;
    }
    var oa = JC.onExtraMessageAction;
    if (!(oa && oa._v418)) {
      JC.onExtraMessageAction = function (act, msgId, m) {
        if (act === "select") { JC.startSelect(msgId); return true; }
        return oa ? oa.apply(this, arguments) : false;
      };
      JC.onExtraMessageAction._v418 = true;
    }
    var om = JC.openMessageSheet;
    if (om && !om._v418) {
      JC.openMessageSheet = function (msgId) {
        if (selecting) { JC.toggleSelect(msgId); return; }
        return om.apply(this, arguments);
      };
      JC.openMessageSheet._v418 = true;
    }
    var box = $("messages");
    if (box && !box._v418) {
      box._v418 = true;
      box.addEventListener("click", function (e) {
        if (!selecting) return;
        var t = e.target; while (t && t !== box && !(t.classList && t.classList.contains("msg"))) t = t.parentNode;
        if (!t || t === box) return;
        e.preventDefault(); e.stopPropagation();
        var id = idOfEl(t); if (id) JC.toggleSelect(id);
      }, true);
    }
    var cc = JC.onChatClosed;
    if (!(cc && cc._v418)) {
      JC.onChatClosed = function () { if (selecting) JC.endSelect(); return cc ? cc.apply(this, arguments) : undefined; };
      JC.onChatClosed._v418 = true;
    }
  }

  // =====================================================================
  function wireAll() {
    wrapToast();
    wrapDecorate();
    wireWalkieButton();
    wrapStatus();
    wrapSheet();
    addSettingsToggle();
    if (JC.wireMicButton) JC.wireMicButton();   // pause / play buttons
    var si = JC.onSignedIn;
    if (si && !si._v418) {
      JC.onSignedIn = function () {
        var r = si.apply(this, arguments);
        setTimeout(function () { watchList(); cleanupParts(); }, 1500);
        return r;
      };
      JC.onSignedIn._v418 = true;
    }
    if (JC.currentUser) setTimeout(function () { watchList(); cleanupParts(); }, 1500);
  }
  JC.v418 = { wireAll: wireAll };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(wireAll, 0); });
  else setTimeout(wireAll, 0);
})();
