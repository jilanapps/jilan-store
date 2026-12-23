// Jilan Chat v4.30 — chat video + video status Supabase par (private buckets).
//  - Nayi chat video: chat-video bucket, worker jilan-media signed URL deta hai,
//    sirf chat ke participants / group members play kar sakte hain (10-min link).
//  - Naya video status: chat-status bucket, sirf contacts, 24 h baad delete.
//  - Purani Cloudinary videos dual-read: pehle ki tarah chalti rahengi.
//  - View once video purane private raste par hi hai.
//  - Rollback: JC.SB_VIDEO / JC.SB_STATUS false = purana Cloudinary rasta.
(function () {
  var JC = window.JC = window.JC || {};
  JC.SB_VIDEO = true;
  JC.SB_STATUS = true;
  function $(id) { return document.getElementById(id); }
  function toast(t) { if (JC.toast) JC.toast(t); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }
  function fmtSize(b) { return JC.fmtSize ? JC.fmtSize(b) : Math.round((b || 0) / 1024) + " KB"; }
  JC.isSbVideoMsg = function (m) { return !!(m && m.type === "video" && !m.deleted && m.sb && typeof m.sb.path === "string" && /^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(mp4|webm|mov)$/.test(m.sb.path)); };

  function worker(route, body) {
    var u = JC.auth && JC.auth.currentUser;
    if (!u) return Promise.reject(new Error("no user"));
    return u.getIdToken().then(function (t) {
      return fetch(JC.MEDIA_WORKER + route, { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + t },
        body: JSON.stringify(body) }).then(function (r) { return r.json(); });
    });
  }
  // signed upload URL par XHR PUT (progress, cancel, stall watchdog v428 jaisa)
  JC.sbPut = function (uploadUrl, blob, onProg, job) {
    return new Promise(function (res, rej) {
      var x = new XMLHttpRequest(), done = false, lastAt = Date.now(), lastLoaded = -1;
      function end(e, v) { if (done) return; done = true; clearInterval(w); e ? rej(e) : res(v); }
      var w = setInterval(function () {
        if (job && job.cancelled) { try { x.abort(); } catch (e) {} end(new Error("cancelled")); return; }
        if (navigator.onLine === false) { lastAt = Date.now(); if (onProg) onProg(-1); return; }
        if (Date.now() - lastAt > (JC.CLD_STALL_MS || 90000)) { try { x.abort(); } catch (e) {} end(new Error("stalled")); }
      }, 500);
      x.open("PUT", uploadUrl);
      x.setRequestHeader("Content-Type", blob.type || "video/mp4");
      x.setRequestHeader("x-upsert", "false");
      x.upload.onprogress = function (e) {
        if (e.loaded !== lastLoaded) { lastLoaded = e.loaded; lastAt = Date.now(); }
        if (e.lengthComputable && onProg) onProg(e.loaded / e.total);
      };
      x.onload = function () { (x.status >= 200 && x.status < 300) ? end(null, true) : end(new Error("upload-failed")); };
      x.onerror = function () { end(new Error("network")); };
      x.send(blob);
    });
  };
  function sbUpload(route, extra, blob, onProg, job) {
    var body = { mime: blob.type || "video/mp4", size: blob.size };
    for (var k in extra) body[k] = extra[k];
    return worker(route, body).then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.why) || "sign failed");
      return JC.sbPut(j.uploadUrl, blob, onProg, job).then(function () { return j.path; });
    });
  }

  // ---------- chat: send ----------
  var oldSend = JC.sendVideoFile;            // v428 (Cloudinary / view-once chunk)
  JC.sendVideoFile = function (file, opts) {
    opts = opts || {};
    var viewOnce = !!opts.viewOnce && !JC.currentChatIsGroup;
    if (!JC.SB_VIDEO || viewOnce || !JC.cldPrepare) return oldSend.apply(JC, arguments);
    if (!file || !JC.currentChatId || !JC.db || !JC.currentUser) return Promise.resolve({ ok: false, why: "no chat open" });
    var chatId = JC.currentChatId, isGroup = !!JC.currentChatIsGroup;
    var ghost = JC.createVideoGhost({ sizeLabel: fmtSize(file.size) });
    var box = $("messages"); if (box) { box.appendChild(ghost.el); box.scrollTop = box.scrollHeight; }
    var prepared = null;
    return new Promise(function (resolveAll) {
      var settled = false; function settle(r) { if (!settled) { settled = true; resolveAll(r); } }
      function failUI(e) {
        if (ghost.cancelled || (e && e.message === "cancelled")) { ghost.remove(); settle({ ok: false, why: "cancelled" }); return; }
        var canRetry = /stalled|network|upload-failed|sign/.test((e && e.message) || "");
        if (!ghost.el.parentNode && box) box.appendChild(ghost.el);
        ghost.fail(canRetry ? "Not sent — tap Retry" : "Not sent", canRetry ? retry : null);
        if (!canRetry && !opts.quiet) toast("Video not sent.");
        settle({ ok: false, why: (e && e.message) || "failed" });
      }
      function retry() {
        if (JC.currentChatId !== chatId) { toast("Open the same chat to retry."); return; }
        ghost.cancelled = false;
        var vb = ghost.el.querySelector(".vbub"); if (vb) { vb.classList.remove("failed"); vb.classList.add("sending"); }
        run();
      }
      function run() {
        var p = prepared ? Promise.resolve(prepared) : JC.cldPrepare(file, { start: opts.start, end: opts.end, maxSec: JC.CHAT_VIDEO_MAX_SEC || 300, quiet: opts.quiet }, function (f, stage) {
          if (!ghost.cancelled) ghost.progress((stage || "Compressing") + " " + Math.round((f || 0) * 100) + "%", (f || 0) * 0.4);
        }, ghost);
        p.then(function (r) {
          prepared = r;
          if (ghost.cancelled) throw new Error("cancelled");
          if (r.thumb) ghost.setThumb(r.thumb);
          ghost.setSize(fmtSize(r.blob.size));
          ghost.progress("Uploading 0%", 0.4);
          return sbUpload("/sb-chat-upload", {}, r.blob, function (f) {
            if (ghost.cancelled) return;
            if (f < 0) ghost.progress("Waiting for internet…", 0.4);
            else ghost.progress("Uploading " + Math.round(f * 100) + "%", 0.4 + 0.6 * f);
          }, ghost);
        }).then(function (path) {
          if (ghost.cancelled) throw new Error("cancelled");
          if (JC.currentChatId !== chatId) throw new Error("chat-changed");
          var r = prepared, dur = Math.max(1, Math.round(r.dur || 1));
          var msg = { type: "video", mediaName: "sb:" + path, mediaMime: r.blob.type || "video/mp4",
            sb: { v: 1, bucket: "chat-video", path: path, dur: dur, w: r.w | 0, h: r.h | 0,
                  bytes: r.blob.size | 0, thumb: r.thumb || "" } };
          if (dur <= 70) msg.durationSec = dur;
          ghost.remove();
          return Promise.resolve(JC.sendCurrentMessage(msg)).then(function (x) {
            if (JC.cldReg) JC.cldReg({ chat: (isGroup ? "groups/" : "chats/") + chatId, id: "sb:" + path });
            return x;
          });
        }).then(function () { settle({ ok: true }); }, failUI);
      }
      run();
    });
  };

  // ---------- chat: show / play ----------
  function bubbleHtml(m) {
    var c = m.sb || {}, ratio = c.w > 0 && c.h > 0 ? Math.max(0.56, Math.min(1.5, c.h / c.w)) : 0.5625;
    var ic = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"/></svg>';
    var thumb = c.thumb ? '<img class="vb-thumb" loading="lazy" src="' + esc(c.thumb) + '" alt="Video" onerror="this.remove()">' : "";
    return '<div class="vbub sbv" data-sb="1" style="--vb-ratio:' + (ratio * 100).toFixed(2) + '%"><div class="vb-poster">' + thumb + '</div>' +
      '<div class="vb-overlay"><button type="button" class="vb-play" aria-label="Play video"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button></div>' +
      '<div class="vb-info"><span class="vb-dur">' + ic + esc(fmt(c.dur || m.durationSec || 0)) + '</span><span class="vb-size">' + esc(c.bytes ? fmtSize(c.bytes) : "") + "</span></div></div>";
  }
  var urlCache = {};
  JC.sbChatVideoUrl = function (msgPath) {
    var hit = urlCache[msgPath];
    if (hit && hit.until > Date.now()) return Promise.resolve(hit.url);
    return worker("/sb-chat-url", { path: msgPath }).then(function (j) {
      if (!j || !j.ok) throw new Error((j && j.e) || "no access");
      urlCache[msgPath] = { url: j.url, until: Date.now() + 8 * 60 * 1000 };
      return j.url;
    });
  };

  // ---------- status: post / play ----------
  var oldStatus = JC.postVideoStatus;        // v428 (Cloudinary)
  JC.postVideoStatus = function (file) {
    if (!JC.SB_STATUS || !JC.cldPrepare) return oldStatus.apply(JC, arguments);
    if (!file || !JC.db || !JC.currentUser) return Promise.resolve(false);
    var uid = JC.currentUser.uid, MAXS = JC.STATUS_VIDEO_MAX_SEC || 90, job = { cancelled: false };
    toast("Preparing video status…");
    return JC.cldPrepare(file, { maxSec: MAXS, knownDur: JC._camDur || 0, quiet: true }, null, job)
      .then(function (r) {
        var sref = JC.db.collection("statuses").doc(uid).collection("items").doc();
        toast("Posting video status…");
        return sbUpload("/sb-status-upload", { statusId: sref.id }, r.blob, null, job).then(function (path) {
          var dur = Math.max(1, Math.min(MAXS, Math.round(r.dur || 1)));
          var doc = {
            type: "video", durationSec: dur,
            video: { sb: path, thumb: r.thumb || "", parts: [], size: r.blob.size | 0,
                     mime: r.blob.type || "video/mp4", w: r.w | 0, h: r.h | 0 },
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            expiresAt: firebase.firestore.Timestamp.fromMillis(Date.now() + 24 * 3600 * 1000)
          };
          return sref.set(doc).then(function () {
            if (JC.cldReg) JC.cldReg({ path: sref.path, id: "sb-status:" + path });
          });
        });
      })
      .then(function () {
        try { if (JC.closeStatusComposer) JC.closeStatusComposer(); } catch (e) {}
        toast("Status posted — it disappears in 24 hours.");
        try { if (JC.loadStatusLists) JC.loadStatusLists(); } catch (e) {}
        return true;
      }, function () {
        toast("Couldn't post video status. Please try again.");
        return false;
      });
  };

  // ---------- wrappers (v428 interval dobara na lapete: _v428 bhi set) ----------
  function wrap() {
    if (JC.mediaBodyHtml && !JC.mediaBodyHtml._v430) {
      var o = JC.mediaBodyHtml;
      JC.mediaBodyHtml = function (m) {
        if (JC.isSbVideoMsg(m)) return bubbleHtml(m) + (m.text ? "<div>" + esc(m.text) + "</div>" : "");
        return o.apply(this, arguments);
      };
      JC.mediaBodyHtml._v430 = true; JC.mediaBodyHtml._v428 = true;
    }
    if (JC.wireVideoBubble && !JC.wireVideoBubble._v430) {
      var w = JC.wireVideoBubble;
      JC.wireVideoBubble = function (vb, m, msgId, isGroup) {
        if (vb && vb.classList.contains("sbv")) {
          if (vb.parentNode && vb.parentNode.classList) vb.parentNode.classList.add("video-msg");
          vb.addEventListener("click", function (e) {
            if (e) e.stopPropagation();
            var path = (isGroup ? "groups/" : "chats/") + JC.currentChatId + "/messages/" + msgId;
            JC.sbChatVideoUrl(path).then(function (url) { JC.openViewer("video", url); },
              function () { toast("Video abhi nahi khul raha, dobara try karein."); });
          });
          return;
        }
        return w.apply(this, arguments);
      };
      JC.wireVideoBubble._v430 = true; JC.wireVideoBubble._v428 = true;
    }
    if (JC.loadStatusVideoUrl && !JC.loadStatusVideoUrl._v430) {
      var ol = JC.loadStatusVideoUrl;
      JC.loadStatusVideoUrl = function (item) {
        var v = item && item.data && item.data.video;
        if (!v || typeof v.sb !== "string") return ol.apply(this, arguments);
        var ex = item.expiresAt || (item.data && item.data.expiresAt);
        var ms = ex && (ex.toMillis ? ex.toMillis() : new Date(ex).getTime());
        if (ms && ms <= Date.now()) return Promise.reject(new Error("expired"));
        var key = "st:" + item.ownerUid + "/" + item.id, hit = urlCache[key];
        if (hit && hit.until > Date.now()) return Promise.resolve(hit.url);
        return worker("/sb-status-url", { path: "statuses/" + item.ownerUid + "/items/" + item.id })
          .then(function (j) {
            if (!j || !j.ok) throw new Error((j && j.e) || "no access");
            urlCache[key] = { url: j.url, until: Date.now() + 8 * 60 * 1000 };
            return j.url;
          });
      };
      JC.loadStatusVideoUrl._v430 = true; JC.loadStatusVideoUrl._v428 = true;
    }
    if (JC.forwardable && !JC.forwardable._v430) {
      var fa = JC.forwardable;
      JC.forwardable = function (m) { if (JC.isSbVideoMsg(m)) return !m.viewOnce; return fa.apply(this, arguments); };
      JC.forwardable._v430 = true; JC.forwardable._v428 = true;
    }
    if (JC.forwardVideoTo && !JC.forwardVideoTo._v430) {
      var fv = JC.forwardVideoTo;
      JC.forwardVideoTo = function (entry, m) {
        if (!JC.isSbVideoMsg(m)) return fv.apply(this, arguments);
        if (!entry || !JC.db || !JC.currentUser) { toast("Couldn't forward."); return Promise.resolve(); }
        var FV = firebase.firestore.FieldValue, uid = JC.currentUser.uid;
        var isGroup = entry.type === "group", id = isGroup ? (entry.groupId || entry.chatId) : entry.chatId;
        var root = JC.db.collection(isGroup ? "groups" : "chats").doc(id), now = FV.serverTimestamp();
        var c = m.sb || {};
        var msg = { senderId: uid, type: "video", text: m.text || "", createdAt: now, status: "sent", forwarded: true,
          mediaName: "sb:" + c.path, mediaMime: m.mediaMime || "video/mp4",
          sb: { v: 1, bucket: "chat-video", path: c.path, dur: c.dur | 0, w: c.w | 0, h: c.h | 0, bytes: c.bytes | 0, thumb: c.thumb || "" } };
        if ((c.dur | 0) > 0 && (c.dur | 0) <= 70) msg.durationSec = c.dur | 0;
        return root.collection("messages").add(msg).then(function () {
          if (JC.cldReg) JC.cldReg({ chat: root.path, id: "sb:" + c.path });
          if (JC.notifyAfterSend) JC.notifyAfterSend(isGroup, id, entry.otherUid, msg);
          if (isGroup) return root.update({ lastMessage: "Video", lastMessageAt: now });
          return root.update({ lastMessage: "Video", lastMessageAt: now, lastSenderId: uid }).then(function () {
            return JC.db.collection("userChats").doc(entry.otherUid).collection("list").doc(id)
              .set({ chatId: id, otherUid: uid, unreadCount: FV.increment(1), lastMessageAt: now }, { merge: true });
          });
        }).then(function () { toast("Forwarded"); }, function () { toast("Couldn't forward this video."); });
      };
      JC.forwardVideoTo._v430 = true; JC.forwardVideoTo._v428 = true;
    }
    if (JC.deleteForAll && !JC.deleteForAll._v430 && !JC._v430DelWrapped) {
      JC._v430DelWrapped = true;
      var dfa = JC.deleteForAll;
      JC.deleteForAll = function (msgId) {
        var self = this, args = arguments;
        var go = function () { return dfa.apply(self, args); };
        var d = JC.getMsgData ? JC.getMsgData(msgId) : null;
        var isSb = d && d.m && JC.isSbVideoMsg(d.m) && JC.currentUser && d.m.senderId === JC.currentUser.uid;
        if (!isSb || !JC.currentChatId || !JC.cldDel) return go();
        var grp = d.isGroup !== undefined ? d.isGroup : JC.currentChatIsGroup;
        var path = (grp ? "groups/" : "chats/") + JC.currentChatId + "/messages/" + msgId;
        return JC.cldDel(path).then(go, go);
      };
      JC.deleteForAll._v430 = true;
    }
  }
  var tries = 0;
  (function tick() { wrap(); if (++tries < 40) setTimeout(tick, 500); })();
})();
