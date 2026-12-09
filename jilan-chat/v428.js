// Jilan Chat v4.28 — videos go to Cloudinary (same free account as Jilan Reels).
//  - Chat video: up to 5 minutes. Status video: up to 1:30.
//  - The message / status doc keeps only the Cloudinary id + length + size.
//    (Chat: id in mediaName, so "Delete for everyone" removes it.)
//  - Old base64 / chunk videos still play (v413 / v418 code untouched).
//  - View once videos keep the old private path (max 1 minute).
//  - Upload has progress, Cancel, Retry and a stall watchdog, so a batch of
//    photos + videos never hangs behind one stuck video.
(function () {
  var JC = window.JC = window.JC || {};
  function $(id) { return document.getElementById(id); }
  function toast(t) { if (JC.toast) JC.toast(t); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  JC.CLD_VIDEO = true;                       // flag: Cloudinary video path ON
  JC.CLD = { cloud: "rw1wri3w", preset: "jilan_reels_unsigned", tag: "jilan-chat" };
  JC.CHAT_VIDEO_MAX_SEC = 300;               // 5 minutes
  JC.STATUS_VIDEO_MAX_SEC = 90;              // 1:30 (v418 reads this too)
  JC.CLD_RAW_MAX_BYTES = 20 * 1048576;       // send as-is up to 20 MB (mp4/webm)
  JC.CLD_TARGET_BYTES = 20 * 1048576;        // compression target for long clips
  JC.CLD_STALL_MS = 90000;                   // no upload progress for 90 s -> Retry

  var ID_RE = /^[A-Za-z0-9_\-\/]{6,120}$/;
  // original file, no q_auto/.mp4 derived copy (each derived video costs Cloudinary credits)
  JC.cldVideoUrl = function (id) { return "https://res.cloudinary.com/" + JC.CLD.cloud + "/video/upload/" + id; };
  JC.cldThumbUrl = function (id) { return "https://res.cloudinary.com/" + JC.CLD.cloud + "/video/upload/so_1,w_360,c_limit,q_auto/" + id + ".jpg"; };
  JC.isCldVideoMsg = function (m) { return !!(m && m.type === "video" && !m.video && m.cld && typeof m.mediaName === "string" && ID_RE.test(m.mediaName)); };

  function fmt(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60); }
  function fmtSize(b) { return JC.fmtSize ? JC.fmtSize(b) : Math.round((b || 0) / 1024) + " KB"; }

  // ---------- upload (XHR, progress, cancel, stall watchdog) ----------
  // job: { cancelled, onAbort } ; resolves { id, dur, w, h, bytes }
  JC.cldUpload = function (blob, onProg, job) {
    return new Promise(function (res, rej) {
      var fd = new FormData();
      var ext = /mp4/.test(blob.type) ? "mp4" : (/quicktime/.test(blob.type) ? "mov" : "webm");
      fd.append("file", blob, "video." + ext);
      fd.append("upload_preset", JC.CLD.preset);
      fd.append("tags", JC.CLD.tag);
      var x = new XMLHttpRequest(), done = false, lastAt = Date.now(), lastLoaded = -1;
      function end(err, val) { if (done) return; done = true; clearInterval(w); if (err) rej(err); else res(val); }
      var w = setInterval(function () {
        if (job && job.cancelled) { try { x.abort(); } catch (e) {} end(new Error("cancelled")); return; }
        if (navigator.onLine === false) { lastAt = Date.now(); if (onProg) onProg(-1); return; }
        if (Date.now() - lastAt > JC.CLD_STALL_MS) { try { x.abort(); } catch (e) {} end(new Error("stalled")); }
      }, 500);
      x.open("POST", "https://api.cloudinary.com/v1_1/" + encodeURIComponent(JC.CLD.cloud) + "/video/upload");
      x.upload.onprogress = function (e) {
        if (e.loaded !== lastLoaded) { lastLoaded = e.loaded; lastAt = Date.now(); }
        if (e.lengthComputable && onProg) onProg(e.loaded / e.total);
      };
      x.onload = function () {
        var j = null; try { j = JSON.parse(x.responseText); } catch (e) {}
        if (x.status >= 200 && x.status < 300 && j && ID_RE.test(j.public_id || "")) {
          end(null, { id: j.public_id, dur: Math.round((Number(j.duration) || 0) * 10) / 10, w: parseInt(j.width, 10) || 0, h: parseInt(j.height, 10) || 0, bytes: parseInt(j.bytes, 10) || blob.size });
        } else end(new Error((j && j.error && j.error.message) || "upload-failed"));
      };
      x.onerror = function () { end(new Error("network")); };
      x.send(fd);
    });
  };

  // ---------- prepare: meta + thumb + (maybe) compress ----------
  function loadMeta(url) {
    return new Promise(function (res, rej) {
      var v = document.createElement("video");
      v.preload = "metadata"; v.muted = true; v.playsInline = true; v.setAttribute("playsinline", "");
      var t = setTimeout(function () { rej(new Error("video-load-timeout")); }, 30000);
      v.onloadedmetadata = function () {
        clearTimeout(t);
        var d = v.duration;
        if (isFinite(d) && d > 0) { res(v); return; }
        // recorded WebM: duration unknown until we seek to the end
        v.ontimeupdate = function () { v.ontimeupdate = null; try { v.currentTime = 0; } catch (e) {} res(v); };
        try { v.currentTime = 1e7; } catch (e) { res(v); }
      };
      v.onerror = function () { clearTimeout(t); rej(new Error("video-unreadable")); };
      v.src = url;
    });
  }
  function grabThumb(v) {
    return new Promise(function (res) {
      var done = false; function go() {
        if (done) return; done = true;
        try {
          var w = v.videoWidth || 320, h = v.videoHeight || 180, s = Math.min(1, 320 / Math.max(w, h));
          var c = document.createElement("canvas"); c.width = Math.max(2, Math.round(w * s)); c.height = Math.max(2, Math.round(h * s));
          c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.6));
        } catch (e) { res(""); }
      }
      v.onseeked = go; setTimeout(go, 2500);
      try { v.currentTime = Math.min(0.6, (isFinite(v.duration) ? v.duration : 1) / 3); } catch (e) { go(); }
    });
  }
  // Returns { blob, dur, start, len } ready to upload.
  JC.cldPrepare = function (file, opts, onProg, job) {
    opts = opts || {};
    var MAXS = opts.maxSec || JC.CHAT_VIDEO_MAX_SEC, url = URL.createObjectURL(file), info = {};
    return loadMeta(url).then(function (v) {
      var d = isFinite(v.duration) && v.duration > 0 ? v.duration : (opts.knownDur || 0);
      info.w = v.videoWidth; info.h = v.videoHeight;
      return grabThumb(v).then(function (th) {
        info.thumb = th;
        try { v.removeAttribute("src"); v.load(); } catch (e) {}
        var start = Math.max(0, Math.min(opts.start || 0, Math.max(0, d - 0.5)));
        var end = opts.end > start ? Math.min(opts.end, d || opts.end) : (d || MAXS);
        var len = Math.max(0.5, Math.min(MAXS, end - start));
        info.start = start; info.len = len; info.dur = d;
        if (d > MAXS + 0.5 && !(opts.end > 0) && !opts.quiet) toast("Only the first " + (MAXS >= 120 ? Math.round(MAXS / 60) + " minutes" : fmt(MAXS)) + " will be sent.");
        var whole = start < 0.05 && (!d || d <= MAXS + 0.5) && (start + len) >= (d || 0) - 0.3;
        var okType = /^video\/(mp4|webm|quicktime)$/.test(file.type || "");
        if (whole && okType && file.size <= JC.CLD_RAW_MAX_BYTES) return { blob: file, dur: d || len };
        if (!JC.compressVideoRange) throw new Error("no-encoder");
        // v420 compressor, sized for the Cloudinary target instead of 3 MB.
        var keep = JC.VIDEO_MAX_BYTES;
        JC.VIDEO_MAX_BYTES = JC.CLD_TARGET_BYTES;
        return JC.compressVideoRange(url, start, len, onProg, job).then(function (out) {
          JC.VIDEO_MAX_BYTES = keep; return { blob: out.blob, dur: len };
        }, function (e) {
          JC.VIDEO_MAX_BYTES = keep;
          if (e && e.message === "cancelled") throw e;
          if (whole && okType && file.size <= 95 * 1048576) return { blob: file, dur: d || len }; // encoder failed: original if Cloudinary takes it
          throw e;
        });
      });
    }).then(function (r) { try { URL.revokeObjectURL(url); } catch (e) {} r.thumb = info.thumb; r.w = info.w; r.h = info.h; return r; },
      function (e) { try { URL.revokeObjectURL(url); } catch (x) {} throw e; });
  };
  function whyText(e) {
    var m = (e && e.message) || "";
    if (m === "stalled") return "internet too slow — tap Retry";
    if (m === "network") return "no internet — tap Retry";
    if (m === "too-big") return "too large even after making it smaller — pick a shorter part";
    if (m === "video-unreadable" || m === "video-load-timeout") return "this phone can't open this video file";
    if (m === "no-encoder" || m === "encoder-error" || m === "bad-output" || m === "empty") return "this phone couldn't compress it — pick a shorter part";
    return "upload failed — tap Retry";
  }

  // ---------- chat: send ----------
  var oldSend = JC.sendVideoFile;            // v420 (old private chunk path)
  JC.sendVideoFile = function (file, opts) {
    opts = opts || {};
    var viewOnce = !!opts.viewOnce && !JC.currentChatIsGroup;
    if (!JC.CLD_VIDEO || viewOnce) {
      // old private path (max 1 minute)
      var o2 = Object.assign({}, opts);
      var st = o2.start || 0; if (!(o2.end > st) || o2.end - st > 60) o2.end = st + 60;
      return oldSend ? oldSend.call(JC, file, o2) : Promise.resolve({ ok: false, why: "not available" });
    }
    if (!file || !JC.currentChatId || !JC.db || !JC.currentUser) return Promise.resolve({ ok: false, why: "no chat open" });
    var chatId = JC.currentChatId, isGroup = !!JC.currentChatIsGroup;
    var ghost = JC.createVideoGhost({ sizeLabel: fmtSize(file.size) });
    var box = $("messages"); if (box) { box.appendChild(ghost.el); box.scrollTop = box.scrollHeight; }
    var prepared = null;
    return new Promise(function (resolveAll) {
      var settled = false; function settle(r) { if (!settled) { settled = true; resolveAll(r); } }
      function failUI(e) {
        if (ghost.cancelled || (e && e.message === "cancelled")) { ghost.remove(); settle({ ok: false, why: "cancelled" }); return; }
        var why = whyText(e), canRetry = /Retry/.test(why);
        if (!ghost.el.parentNode && box) box.appendChild(ghost.el);
        ghost.fail(canRetry ? (e && e.message === "stalled" ? "Internet too slow — tap Retry" : "Not sent — tap Retry") : "Not sent", canRetry ? retry : null);
        if (!canRetry && !opts.quiet) toast("Video not sent: " + why + ".");
        settle({ ok: false, why: why });
      }
      function retry() {
        if (JC.currentChatId !== chatId) { toast("Open the same chat to retry."); return; }
        ghost.cancelled = false;
        var vb = ghost.el.querySelector(".vbub"); vb.classList.remove("failed"); vb.classList.add("sending");
        var ov = ghost.el.querySelector(".vb-overlay");
        ov.innerHTML = '<div class="vb-ring"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" class="vr-bg"/><circle cx="20" cy="20" r="17" class="vr-fg" stroke-dasharray="106.8" stroke-dashoffset="106.8"/></svg><button type="button" class="vb-cancel" aria-label="Cancel">✕</button></div>';
        var tk = ghost.el.querySelector(".meta .ticks"); if (tk) tk.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm.5 5H11v6l5.2 3.2.8-1.3-4.5-2.7V7z"/></svg>';
        ov.querySelector(".vb-cancel").addEventListener("click", function (ev) { ev.stopPropagation(); ghost.cancelled = true; ghost.remove(); toast("Video cancelled"); });
        run();
      }
      function run() {
        var p = prepared ? Promise.resolve(prepared) : JC.cldPrepare(file, { start: opts.start, end: opts.end, maxSec: JC.CHAT_VIDEO_MAX_SEC, quiet: opts.quiet }, function (f, stage) {
          if (!ghost.cancelled) ghost.progress((stage || "Compressing") + " " + Math.round((f || 0) * 100) + "%", (f || 0) * 0.4);
        }, ghost);
        p.then(function (r) {
          prepared = r;
          if (ghost.cancelled) throw new Error("cancelled");
          if (r.thumb) ghost.setThumb(r.thumb);
          ghost.setSize(fmtSize(r.blob.size));
          ghost.progress("Uploading 0%", 0.4);
          return JC.cldUpload(r.blob, function (f) {
            if (ghost.cancelled) return;
            if (f < 0) ghost.progress("Waiting for internet…", 0.4);
            else ghost.progress("Uploading " + Math.round(f * 100) + "%", 0.4 + 0.6 * f);
          }, ghost);
        }).then(function (up) {
          if (ghost.cancelled) throw new Error("cancelled");
          if (JC.currentChatId !== chatId) throw new Error("chat-changed");
          var dur = Math.max(1, Math.round(up.dur || prepared.dur || 1));
          var msg = { type: "video", mediaName: up.id, mediaMime: "video/mp4",
            cld: { v: 1, dur: dur, w: up.w | 0, h: up.h | 0, bytes: up.bytes | 0 } };
          if (dur <= 70) msg.durationSec = dur;
          ghost.remove();
          var regChat = (JC.currentChatIsGroup ? "groups/" : "chats/") + chatId;
          return Promise.resolve(JC.sendCurrentMessage(msg)).then(function (x) { if (JC.cldReg) JC.cldReg({ chat: regChat, id: up.id }); return x; });
        }).then(function () { settle({ ok: true }); }, failUI);
      }
      run();
    });
  };

  // ---------- chat: show ----------
  function bubbleHtml(m) {
    var c = m.cld || {}, ratio = c.w > 0 && c.h > 0 ? Math.max(0.56, Math.min(1.5, c.h / c.w)) : 0.5625;
    var ic = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"/></svg>';
    return '<div class="vbub cldv" data-cld="' + esc(m.mediaName) + '" style="--vb-ratio:' + (ratio * 100).toFixed(2) + '%"><div class="vb-poster"><img class="vb-thumb" loading="lazy" src="' + esc(JC.cldThumbUrl(m.mediaName)) + '" alt="Video" onerror="this.remove()"></div>' +
      '<div class="vb-overlay"><button type="button" class="vb-play" aria-label="Play video"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button></div>' +
      '<div class="vb-info"><span class="vb-dur">' + ic + esc(fmt(c.dur || m.durationSec || 0)) + '</span><span class="vb-size">' + esc(c.bytes ? fmtSize(c.bytes) : "") + "</span></div></div>";
  }
  function wrapRender() {
    if (JC.mediaBodyHtml && !JC.mediaBodyHtml._v428) {
      var o = JC.mediaBodyHtml;
      JC.mediaBodyHtml = function (m) {
        if (JC.isCldVideoMsg(m) && !m.deleted) return bubbleHtml(m) + (m.text ? "<div>" + esc(m.text) + "</div>" : "");
        return o.apply(this, arguments);
      };
      JC.mediaBodyHtml._v428 = true;
    }
    if (JC.wireVideoBubble && !JC.wireVideoBubble._v428) {
      var w = JC.wireVideoBubble;
      JC.wireVideoBubble = function (vb, m, msgId, isGroup) {
        if (vb && vb.classList.contains("cldv")) {
          if (vb.parentNode && vb.parentNode.classList) vb.parentNode.classList.add("video-msg");
          vb.addEventListener("click", function (e) { if (e) e.stopPropagation(); JC.openViewer("video", JC.cldVideoUrl(vb.getAttribute("data-cld"))); });
          return;
        }
        return w.apply(this, arguments);
      };
      JC.wireVideoBubble._v428 = true;
    }
  }

  // ---------- status: post (1:30) ----------
  var oldStatus = JC.postVideoStatus;        // v418 (old chunk path)
  function postStatus(file) {
    if (!JC.CLD_VIDEO) return oldStatus.apply(JC, arguments);
    if (!file || !JC.db || !JC.currentUser) return Promise.resolve(false);
    var uid = JC.currentUser.uid, MAXS = JC.STATUS_VIDEO_MAX_SEC, job = { cancelled: false };
    var camDur = JC._camDur || 0;
    toast("Preparing video status…");
    var lp = -1;
    return JC.cldPrepare(file, { maxSec: MAXS, knownDur: camDur, quiet: true }, function (f) {
      var pct = Math.round((f || 0) * 10) * 10;
      if (pct !== lp && pct > 0 && pct < 100) { lp = pct; toast("Preparing video status… " + pct + "%"); }
    }, job).then(function (r) {
      var lu = -1;
      toast("Posting video status…");
      return JC.cldUpload(r.blob, function (f) {
        var pct = Math.round((f || 0) * 10) * 10;
        if (f >= 0 && pct !== lu && pct > 0 && pct < 100) { lu = pct; toast("Posting video status… " + pct + "%"); }
      }, job).then(function (up) {
        var exp = Date.now() + 24 * 3600 * 1000;
        var dur = Math.max(1, Math.min(MAXS, Math.round(up.dur || r.dur || 1)));
        var doc = {
          type: "video", durationSec: dur,
          video: { thumb: JC.cldThumbUrl(up.id), parts: [], cld: up.id, size: up.bytes | 0, mime: "video/mp4", w: up.w | 0, h: up.h | 0 },
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          expiresAt: firebase.firestore.Timestamp.fromMillis(exp)
        };
        var sref = JC.db.collection("statuses").doc(uid).collection("items").doc();
        return sref.set(doc).then(function () { if (JC.cldReg) JC.cldReg({ path: sref.path, id: up.id }); });
      });
    }).then(function () {
      try { if (JC.closeStatusComposer) JC.closeStatusComposer(); } catch (e) {}
      toast("Status posted — it disappears in 24 hours.");
      try { if (JC.loadStatusLists) JC.loadStatusLists(); } catch (e) {}
      return true;
    }, function (e) {
      toast("Couldn't post video status: " + whyText(e).replace(" — tap Retry", "") + ".");
      return false;
    });
  }
  function wrapStatusLoad() {
    if (!JC.loadStatusVideoUrl || JC.loadStatusVideoUrl._v428) return;
    var o = JC.loadStatusVideoUrl;
    JC.loadStatusVideoUrl = function (item) {
      var v = item && item.data && item.data.video;
      if (v && typeof v.cld === "string" && ID_RE.test(v.cld)) {
        // 24 h rule: never play an expired status
        var ex = item.expiresAt || (item.data && item.data.expiresAt), ms = ex && (ex.toMillis ? ex.toMillis() : new Date(ex).getTime());
        if (ms && ms <= Date.now()) return Promise.reject(new Error("expired"));
        return Promise.resolve(JC.cldVideoUrl(v.cld));
      }
      return o.apply(this, arguments);
    };
    JC.loadStatusVideoUrl._v428 = true;
  }

  // ---------- labels ----------
  function labels() {
    var a = $("sasCamVideo"), s = a && a.querySelector("span:last-child"); if (s) s.textContent = "Camera video (up to 1:30)";
    var b = $("sasVideo"), t = b && b.querySelector("span:last-child"); if (t && /\(up to/.test(t.textContent)) t.textContent = t.textContent.replace(/\(up to [^)]*\)/, "(up to 1:30)");
  }


  // ---------- forward (Cloudinary video: just copy the link fields) ----------
  function wrapForward() {
    if (JC.forwardable && !JC.forwardable._v428) {
      var fa = JC.forwardable;
      JC.forwardable = function (m) { if (JC.isCldVideoMsg(m)) return !m.deleted && !m.viewOnce; return fa.apply(this, arguments); };
      JC.forwardable._v428 = true;
    }
    if (JC.forwardVideoTo && !JC.forwardVideoTo._v428) {
      var fv = JC.forwardVideoTo;
      JC.forwardVideoTo = function (entry, m) {
        if (!JC.isCldVideoMsg(m)) return fv.apply(this, arguments);
        if (!entry || !JC.db || !JC.currentUser) { toast("Couldn't forward."); return Promise.resolve(); }
        var FV = firebase.firestore.FieldValue, uid = JC.currentUser.uid;
        var isGroup = entry.type === "group", id = isGroup ? (entry.groupId || entry.chatId) : entry.chatId;
        var root = JC.db.collection(isGroup ? "groups" : "chats").doc(id), now = FV.serverTimestamp();
        var c = m.cld || {};
        var msg = { senderId: uid, type: "video", text: m.text || "", createdAt: now, status: "sent", forwarded: true,
          mediaName: m.mediaName, mediaMime: "video/mp4", cld: { v: 1, dur: c.dur | 0, w: c.w | 0, h: c.h | 0, bytes: c.bytes | 0 } };
        if ((c.dur | 0) > 0 && (c.dur | 0) <= 70) msg.durationSec = c.dur | 0;
        return root.collection("messages").add(msg).then(function () {
          if (JC.cldReg) JC.cldReg({ chat: root.path, id: m.mediaName });
          if (JC.notifyAfterSend) JC.notifyAfterSend(isGroup, id, entry.otherUid, msg);
          if (isGroup) return root.update({ lastMessage: "Video", lastMessageAt: now });
          return root.update({ lastMessage: "Video", lastMessageAt: now, lastSenderId: uid }).then(function () {
            return JC.db.collection("userChats").doc(entry.otherUid).collection("list").doc(id)
              .set({ chatId: id, otherUid: uid, unreadCount: FV.increment(1), lastMessageAt: now }, { merge: true });
          });
        }).then(function () { toast("Forwarded"); }, function () { toast("Couldn't forward this video."); });
      };
      JC.forwardVideoTo._v428 = true;
    }
  }
  // ---------- editor: 5 min trim for normal videos, 1 min for view once ----------
  function wrapEditor() {
    if (!JC.openMediaEditor || JC.openMediaEditor._v428) return;
    var o = JC.openMediaEditor;
    JC.openMediaEditor = function (files, opts) {
      JC.VIDEO_MAX_SEC = (opts && opts.viewOnce) || !JC.CLD_VIDEO ? 60 : JC.CHAT_VIDEO_MAX_SEC;
      return o.apply(this, arguments);
    };
    JC.openMediaEditor._v428 = true;
  }
  JC.postVideoStatus = postStatus;
  function init() { wrapRender(); wrapStatusLoad(); wrapForward(); wrapEditor(); labels(); }
  document.addEventListener("DOMContentLoaded", init);
  setTimeout(init, 0); setInterval(init, 2000); // stay the outer wrapper even if older files wrap later
})();
