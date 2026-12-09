// Jilan Chat v4.20 (2026-12-05) — user report fixes:
//  1. Several videos (or photos + videos) picked at once: ALL are sent, in
//     order, with a clear "Sending 2 of 5" progress and a reason when one fails.
//  2. WhatsApp-style preview before sending: photo CROP (free / square / 4:3 /
//     16:9) + ROTATE; video TRIM (pick the part to send).
//  3. Videos longer than the limit (1 min; 5 min from v4.28): the trim screen opens with the first minute
//     selected; the chosen part (max 1 min) is made smaller on the phone and
//     sent. Compression: retries another format / a smaller size if needed.
//  4. Faster start: QR library loads only when "My QR code" opens; unused
//     Storage SDK removed; service worker is now cache-first (see sw.js).
//  5. (block.js) Contact info shows the real "last seen …" time.
//  6. "View once video" (1-to-1 chats): plays once, then the bytes are deleted.
// Firestore fields/rules stay compatible (rules v4.20 only add view-once video).
(function () {
  "use strict";
  var JC = window.JC = window.JC || {};
  function $(id) { return document.getElementById(id); }
  function toast(m) { if (JC.toast) JC.toast(m); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function bridge(n) { try { return window.Android && typeof window.Android[n] === "function"; } catch (e) { return false; } }
  function FV() { return window.firebase && firebase.firestore && firebase.firestore.FieldValue; }
  function me() { return JC.currentUser && JC.currentUser.uid; }
  function fmtDur(s) {
    s = Math.max(0, Math.round(s || 0));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  function fmtSize(b) { return JC.fmtSize ? JC.fmtSize(b) : Math.round((b || 0) / 1024) + " KB"; }
  var VIDEO_EXT = /\.(mp4|m4v|3gp|3g2|webm|mkv|mov|avi|ts)$/i;
  var IMAGE_EXT = /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i;
  function kindOf(f) {
    var t = (f && f.type) || "", n = (f && f.name) || "";
    if (t.indexOf("video/") === 0 || (!t && VIDEO_EXT.test(n))) return "video";
    if (t.indexOf("image/") === 0 || (!t && IMAGE_EXT.test(n))) return "image";
    return "other";
  }
  JC.mediaKindOf = kindOf;
  JC.V420 = true;

  // =====================================================================
  // A. Picker routing (attach sheet → our own hidden input → editor)
  // =====================================================================
  var pickMode = { kind: "media", viewOnce: false };
  function pickerInput() {
    var f = $("jcPick420");
    if (!f) {
      f = document.createElement("input");
      f.type = "file"; f.id = "jcPick420"; f.className = "hidden"; f.style.display = "none";
      document.body.appendChild(f);
      f.addEventListener("change", function () {
        var list = Array.prototype.slice.call(f.files || []);
        f.value = "";
        if (!list.length) return;
        JC.openMediaEditor(list, { viewOnce: pickMode.viewOnce, kind: pickMode.kind });
      });
    }
    return f;
  }
  // kind: "media" (photos + videos), "video", "vo-photo", "vo-video"
  JC.pickMedia = function (kind) {
    if (!JC.currentChatId) return;
    var vo = kind === "vo-photo" || kind === "vo-video";
    if (vo && JC.currentChatIsGroup) { toast("View once works in 1-to-1 chats only."); return; }
    pickMode = { kind: kind, viewOnce: vo };
    var f = pickerInput();
    f.setAttribute("accept", kind === "video" || kind === "vo-video" ? "video/*" : kind === "vo-photo" ? "image/*" : "image/*,video/*");
    if (vo) f.removeAttribute("multiple"); else f.setAttribute("multiple", "");
    f.click();
  };
  JC.pickViewOncePhoto = function () { JC.pickMedia("vo-photo"); };
  JC.pickViewOnceVideo = function () { JC.pickMedia("vo-video"); };

  // The old shared #fileInput (other callers) also goes through the editor.
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (!t || t.id !== "fileInput") return;
    var list = Array.prototype.slice.call(t.files || []);
    if (!list.length || !JC.openMediaEditor || !JC.currentChatId) return;
    e.stopImmediatePropagation();
    t.value = "";
    JC.openMediaEditor(list, { viewOnce: false, kind: "media" });
  }, true);

  // Attach sheet: our handlers run first (document capture), so the older
  // Photo / Video / View once handlers never fire.
  document.addEventListener("click", function (e) {
    var sh = $("actionSheet"); if (!sh || !sh.contains(e.target)) return;
    var t = e.target;
    while (t && t !== sh && !(t.getAttribute && t.getAttribute("data-act"))) t = t.parentNode;
    if (!t || t === sh) return;
    var act = t.getAttribute("data-act");
    var map = { photo: "media", video: "video", vo: "vo-photo", vovideo: "vo-video" };
    if (!map[act]) return;
    // Only inside the chat attach sheet (other sheets may reuse "photo").
    if (!sh.querySelector('[data-act="sticker"],[data-act="location"],[data-act="poll"]')) return;
    e.stopPropagation(); e.preventDefault();
    if (JC.closeActionSheet) JC.closeActionSheet();
    JC.pickMedia(map[act]);
  }, true);

  function wrapAttachSheet() {
    if (!JC.openAttachSheet || JC.openAttachSheet._v420) return;
    var orig = JC.openAttachSheet;
    JC.openAttachSheet = function () {
      var r = orig.apply(this, arguments);
      var sh = $("actionSheet"); if (!sh) return r;
      var ph = sh.querySelector('[data-act="photo"]');
      if (ph) setLabel(ph, "Photo & video");
      var vd = sh.querySelector('[data-act="video"]');
      if (vd) setLabel(vd, "Video");
      var vo = sh.querySelector('[data-act="vo"]');
      if (vo && !sh.querySelector('[data-act="vovideo"]') && !JC.currentChatIsGroup) {
        var tmp = document.createElement("div");
        tmp.innerHTML = '<button type="button" class="sheet-item" data-act="vovideo">View once video</button>';
        vo.parentNode.insertBefore(tmp.firstChild, vo.nextSibling);
        if (JC.decorateMenuItems) JC.decorateMenuItems(sh);
      }
      return r;
    };
    JC.openAttachSheet._v420 = true;
  }
  function setLabel(btn, text) {
    for (var i = btn.childNodes.length - 1; i >= 0; i--) {
      var n = btn.childNodes[i];
      if (n.nodeType === 3 && n.nodeValue.trim()) { n.nodeValue = text; return; }
    }
    btn.appendChild(document.createTextNode(text));
  }
  if (JC.menuIconFor && !JC.menuIconFor._v420) {
    var origIcon = JC.menuIconFor;
    JC.menuIconFor = function (k) { return origIcon.call(this, k === "vovideo" ? "vo" : k); };
    JC.menuIconFor._v420 = true;
  }

  // =====================================================================
  // B. Media editor (preview + crop/rotate + trim)
  // =====================================================================
  var ED = null; // current editor state
  var SVG = {
    close: '<path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>',
    crop: '<path d="M17 15h2V7a2 2 0 0 0-2-2H9v2h8v8zM7 17V1H5v4H1v2h4v10a2 2 0 0 0 2 2h10v4h2v-4h4v-2H7z"/>',
    rotate: '<path d="M7.11 8.53 5.7 7.11C4.8 8.27 4.24 9.61 4.07 11h2.02c.14-.87.49-1.72 1.02-2.47zM6.09 13H4.07c.17 1.39.72 2.73 1.62 3.89l1.41-1.42c-.52-.75-.87-1.59-1.01-2.47zm1.01 5.32c1.16.9 2.51 1.44 3.9 1.61V17.9c-.87-.15-1.71-.49-2.46-1.03L7.1 18.32zM13 4.07V1L8.45 5.55 13 10V6.09c2.84.48 5 2.94 5 5.91s-2.16 5.43-5 5.91v2.02c3.95-.49 7-3.85 7-7.93s-3.05-7.44-7-7.93z"/>',
    send: '<path d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    pause: '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>',
    vid: '<path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/>'
  };
  function ic(p, s) { return '<svg width="' + (s || 24) + '" height="' + (s || 24) + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + p + "</svg>"; }

  JC.openMediaEditor = function (files, opts) {
    opts = opts || {};
    var items = [], skipped = 0, max = JC.MULTI_SEND_MAX || 10;
    files.forEach(function (f) {
      var k = kindOf(f);
      if (opts.viewOnce) {
        var want = opts.kind === "vo-video" ? "video" : "image";
        if (k !== want) { skipped++; return; }
      }
      if (k === "other") { skipped++; return; }
      if (items.length >= (opts.viewOnce ? 1 : max)) { skipped++; return; }
      items.push({ file: f, kind: k, url: URL.createObjectURL(f), rot: 0, crop: null, start: 0, end: 0, dur: 0, thumb: "" });
    });
    if (skipped) toast(items.length ? "Some files were skipped (only photos and videos, up to " + max + " at a time)." : "Only photos and videos can be sent here.");
    if (!items.length) return;
    closeEditor(true);
    ED = { items: items, idx: 0, viewOnce: !!opts.viewOnce, cropping: false, chatId: JC.currentChatId };
    buildEditor();
    showItem(0);
  };

  function buildEditor() {
    var root = document.createElement("div");
    root.id = "me420"; root.className = "me420";
    root.innerHTML =
      '<div class="me-top">' +
        '<button type="button" class="me-btn" id="meClose" aria-label="Close">' + ic(SVG.close) + "</button>" +
        '<span class="me-title" id="meTitle"></span>' +
        '<button type="button" class="me-btn" id="meRotate" aria-label="Rotate">' + ic(SVG.rotate) + "</button>" +
        '<button type="button" class="me-btn" id="meCrop" aria-label="Crop">' + ic(SVG.crop) + "</button>" +
      "</div>" +
      (ED.viewOnce ? '<div class="me-vo">View once — the other person can open it only one time.</div>' : "") +
      '<div class="me-stage" id="meStage"></div>' +
      '<div class="me-croptools hidden" id="meCropTools">' +
        '<button type="button" data-ar="0" class="on">Free</button><button type="button" data-ar="1">Square</button>' +
        '<button type="button" data-ar="1.3333">4:3</button><button type="button" data-ar="1.7778">16:9</button>' +
        '<button type="button" data-ar="r">Reset</button><button type="button" data-ar="done" class="me-done">Done</button>' +
      "</div>" +
      '<div class="me-trim hidden" id="meTrim">' +
        '<div class="me-trimbar" id="meTrimBar"><div class="me-sel" id="meSel"></div><div class="me-ph" id="mePh"></div>' +
          '<div class="me-h" id="meH1" aria-label="Start"></div><div class="me-h" id="meH2" aria-label="End"></div></div>' +
        '<div class="me-triminfo"><button type="button" class="me-btn me-play" id="mePlay" aria-label="Play">' + ic(SVG.play, 22) + '</button><span id="meTrimText"></span></div>' +
        '<div class="me-note" id="meTrimNote"></div>' +
      "</div>" +
      '<div class="me-bottom">' +
        '<div class="me-strip" id="meStrip"></div>' +
        '<button type="button" class="me-send" id="meSend" aria-label="Send">' + ic(SVG.send, 26) + '<span class="me-count" id="meCount"></span></button>' +
      "</div>";
    document.body.appendChild(root);
    $("meClose").onclick = function () { if (ED && ED.cropping) { endCrop(false); return; } closeEditor(); };
    $("meRotate").onclick = function () { var it = cur(); if (!it || it.kind !== "image") return; it.rot = (it.rot + 90) % 360; it.crop = null; if (ED.cropping) endCrop(false); showItem(ED.idx); };
    $("meCrop").onclick = function () { if (ED.cropping) endCrop(true); else startCrop(); };
    $("meSend").onclick = function () { if (ED.cropping) endCrop(true); sendAll(); };
    $("meCropTools").addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("button") : null; if (!b) return;
      var ar = b.getAttribute("data-ar");
      if (ar === "done") { endCrop(true); return; }
      if (ar === "r") { cur().crop = null; ED.ar = 0; initCropBox(); markAr(); return; }
      ED.ar = parseFloat(ar) || 0; markAr(); initCropBox(true);
    });
    wireTrim();
    // Android back closes the editor only (own history entry; the app's
    // screen router never sees that popstate — see popGuard below).
    try { history.pushState({ screen: "screen-chat", me420: 1 }, ""); } catch (e) {}
  }
  function markAr() {
    var bs = $("meCropTools").querySelectorAll("button[data-ar]");
    for (var i = 0; i < bs.length; i++) { var a = bs[i].getAttribute("data-ar"); bs[i].classList.toggle("on", (parseFloat(a) || 0) === (ED.ar || 0) && a !== "r" && a !== "done"); }
  }
  function cur() { return ED && ED.items[ED.idx]; }
  function closeEditor(fromPop) {
    if (!ED) { var old = $("me420"); if (old) old.remove(); return; }
    var e = ED; ED = null;
    var v = $("meVideo"); if (v) { try { v.pause(); } catch (x) {} }
    var r = $("me420"); if (r) r.remove();
    if (!e.keep) e.items.forEach(function (it) { try { URL.revokeObjectURL(it.url); } catch (x) {} });
    if (!fromPop) { try { if (history.state && history.state.me420) { swallowPop++; history.back(); } } catch (x) {} }
  }
  // Capture listener on window runs before app.js's popstate router, so a
  // Back press (or our own history.back) with the editor open never closes the chat.
  var swallowPop = 0;
  (window.__jcPopGuards = window.__jcPopGuards || []).unshift(function () {
    if (swallowPop > 0) { swallowPop--; return true; }
    if (ED) { closeEditor(true); return true; }
    return false;
  });

  function renderStrip() {
    var s = $("meStrip"); if (!s) return;
    s.innerHTML = ED.items.length < 2 ? "" : ED.items.map(function (it, i) {
      var th = it.kind === "image" ? '<img src="' + it.url + '" alt="">' : (it.thumb ? '<img src="' + it.thumb + '" alt="">' : '<span class="me-vic">' + ic(SVG.vid, 18) + "</span>");
      return '<div class="me-th' + (i === ED.idx ? " on" : "") + '" data-i="' + i + '">' + th +
        (it.kind === "video" && it.dur ? '<span class="me-thd">' + fmtDur((it.end || it.dur) - it.start) + "</span>" : "") +
        '<button type="button" class="me-thx" data-x="' + i + '" aria-label="Remove">&times;</button></div>';
    }).join("");
    $("meCount").textContent = ED.items.length > 1 ? String(ED.items.length) : "";
    s.onclick = function (e) {
      var x = e.target.closest && e.target.closest("[data-x]");
      if (x) { e.stopPropagation(); removeItem(+x.getAttribute("data-x")); return; }
      var th = e.target.closest && e.target.closest("[data-i]");
      if (th) { if (ED.cropping) endCrop(true); showItem(+th.getAttribute("data-i")); }
    };
  }
  function removeItem(i) {
    var it = ED.items[i]; if (!it) return;
    try { URL.revokeObjectURL(it.url); } catch (e) {}
    ED.items.splice(i, 1);
    if (!ED.items.length) { closeEditor(); return; }
    showItem(Math.min(ED.idx, ED.items.length - 1));
  }

  function showItem(i) {
    ED.idx = i;
    var it = cur(), st = $("meStage");
    var oldV = $("meVideo"); if (oldV) { try { oldV.pause(); } catch (e) {} }
    $("meTitle").textContent = ED.items.length > 1 ? (i + 1) + " of " + ED.items.length : (it.kind === "video" ? "Video" : "Photo");
    $("meRotate").classList.toggle("hidden", it.kind !== "image");
    $("meCrop").classList.toggle("hidden", it.kind !== "image");
    $("meTrim").classList.toggle("hidden", it.kind !== "video");
    $("meCropTools").classList.add("hidden");
    ED.cropping = false;
    if (it.kind === "image") {
      st.innerHTML = '<div class="me-imgwrap" id="meImgWrap"><canvas id="meCanvas"></canvas><div class="me-cropbox hidden" id="meCropBox">' +
        '<i data-c="nw"></i><i data-c="ne"></i><i data-c="sw"></i><i data-c="se"></i></div></div>';
      loadImg(it).then(function () { if (cur() === it) drawPreview(it); }).catch(function () { toast("This photo can't be opened."); });
    } else {
      st.innerHTML = '<video id="meVideo" playsinline webkit-playsinline preload="auto"></video>';
      var v = $("meVideo");
      v.src = it.url;
      v.muted = false;
      v.onloadedmetadata = function () {
        if (cur() !== it) return;
        it.dur = isFinite(v.duration) ? v.duration : 0;
        if (!it.end) { it.start = 0; it.end = Math.min(it.dur || JC.VIDEO_MAX_SEC, JC.VIDEO_MAX_SEC || 60); }
        try { v.currentTime = it.start + 0.05; } catch (e) {}
        paintTrim();
        renderStrip();
      };
      v.onseeked = function () { if (!it.thumb && cur() === it) { it.thumb = frameThumb(v); renderStrip(); } };
      v.onerror = function () { $("meTrimText").textContent = "This phone can't open this video."; };
      v.ontimeupdate = function () {
        if (cur() !== it) return;
        if (!v.paused && v.currentTime >= it.end - 0.05) { v.pause(); try { v.currentTime = it.start; } catch (e) {} }
        paintPlayhead();
      };
      v.onplay = v.onpause = function () { $("mePlay").innerHTML = ic(v.paused ? SVG.play : SVG.pause, 22); };
      v.onclick = function () { togglePlay(); };
      paintTrim();
    }
    renderStrip();
  }
  function frameThumb(v) {
    try {
      var c = document.createElement("canvas"), s = Math.min(1, 120 / Math.max(v.videoWidth || 1, v.videoHeight || 1));
      c.width = Math.max(2, Math.round((v.videoWidth || 120) * s)); c.height = Math.max(2, Math.round((v.videoHeight || 90) * s));
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
      return c.toDataURL("image/jpeg", 0.6);
    } catch (e) { return ""; }
  }

  // ---- photo: preview, rotate, crop ----
  function loadImg(it) {
    if (it.img) return Promise.resolve(it.img);
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () { it.img = img; res(img); };
      img.onerror = rej;
      img.src = it.url;
    });
  }
  function rotatedSize(it) { var w = it.img.naturalWidth, h = it.img.naturalHeight; return it.rot % 180 ? { w: h, h: w } : { w: w, h: h }; }
  // Draw the rotated photo (full, not cropped) into a canvas of size cw x ch.
  function drawRotated(ctx, it, cw, ch) {
    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate(it.rot * Math.PI / 180);
    var w = it.rot % 180 ? ch : cw, h = it.rot % 180 ? cw : ch;
    ctx.drawImage(it.img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function drawPreview(it) {
    var st = $("meStage"), c = $("meCanvas"); if (!st || !c) return;
    var rs = rotatedSize(it);
    var show = ED.cropping ? { x: 0, y: 0, w: rs.w, h: rs.h } : (it.crop || { x: 0, y: 0, w: rs.w, h: rs.h });
    var maxW = st.clientWidth - 16, maxH = st.clientHeight - 16;
    var s = Math.min(maxW / show.w, maxH / show.h);
    if (!(s > 0)) s = 1;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    c.style.width = Math.round(show.w * s) + "px"; c.style.height = Math.round(show.h * s) + "px";
    c.width = Math.max(1, Math.round(show.w * s * dpr)); c.height = Math.max(1, Math.round(show.h * s * dpr));
    var ctx = c.getContext("2d");
    // full rotated image scaled, then offset by the crop
    var full = document.createElement("canvas");
    var fs = (show.w * s * dpr) / show.w;
    full.width = Math.max(1, Math.round(rs.w * fs)); full.height = Math.max(1, Math.round(rs.h * fs));
    drawRotated(full.getContext("2d"), it, full.width, full.height);
    ctx.drawImage(full, -show.x * fs, -show.y * fs);
    ED.view = { s: s, rs: rs };
  }
  function startCrop() {
    var it = cur(); if (!it || it.kind !== "image" || !it.img) return;
    ED.cropping = true; ED.ar = ED.ar || 0;
    $("meCropTools").classList.remove("hidden");
    $("meCrop").classList.add("on");
    drawPreview(it);
    initCropBox();
    markAr();
  }
  function endCrop(apply) {
    var it = cur();
    if (apply && it && ED.box && ED.view) {
      var s = ED.view.s, b = ED.box, rs = ED.view.rs;
      var cr = { x: Math.round(b.x / s), y: Math.round(b.y / s), w: Math.round(b.w / s), h: Math.round(b.h / s) };
      cr.x = Math.max(0, Math.min(rs.w - 1, cr.x)); cr.y = Math.max(0, Math.min(rs.h - 1, cr.y));
      cr.w = Math.max(1, Math.min(rs.w - cr.x, cr.w)); cr.h = Math.max(1, Math.min(rs.h - cr.y, cr.h));
      it.crop = (cr.w >= rs.w - 2 && cr.h >= rs.h - 2) ? null : cr;
    }
    ED.cropping = false; ED.box = null;
    $("meCropTools").classList.add("hidden");
    $("meCrop").classList.remove("on");
    var cb = $("meCropBox"); if (cb) cb.classList.add("hidden");
    if (it && it.img) drawPreview(it);
  }
  function initCropBox(forceAr) {
    var it = cur(), c = $("meCanvas"), cb = $("meCropBox"); if (!it || !c || !cb) return;
    var W = c.clientWidth, H = c.clientHeight, s = ED.view.s, b;
    if (it.crop && !forceAr) b = { x: it.crop.x * s, y: it.crop.y * s, w: it.crop.w * s, h: it.crop.h * s };
    else {
      var ar = ED.ar || 0, w = W, h = H;
      if (ar) { if (W / H > ar) { h = H; w = H * ar; } else { w = W; h = W / ar; } }
      w *= ar ? 0.9 : 1; h *= ar ? 0.9 : 1;
      b = { x: (W - w) / 2, y: (H - h) / 2, w: w, h: h };
    }
    ED.box = b;
    cb.classList.remove("hidden");
    placeBox();
    wireCropDrag();
  }
  function placeBox() {
    var cb = $("meCropBox"), c = $("meCanvas"), b = ED.box; if (!cb || !c || !b) return;
    cb.style.left = (c.offsetLeft + b.x) + "px"; cb.style.top = (c.offsetTop + b.y) + "px";
    cb.style.width = b.w + "px"; cb.style.height = b.h + "px";
  }
  function wireCropDrag() {
    var cb = $("meCropBox"); if (!cb || cb._wired) return; cb._wired = true;
    var drag = null;
    cb.addEventListener("pointerdown", function (e) {
      e.preventDefault(); e.stopPropagation();
      var corner = e.target.getAttribute && e.target.getAttribute("data-c");
      drag = { c: corner || "move", x: e.clientX, y: e.clientY, b: { x: ED.box.x, y: ED.box.y, w: ED.box.w, h: ED.box.h } };
      try { cb.setPointerCapture(e.pointerId); } catch (x) {}
    });
    cb.addEventListener("pointermove", function (e) {
      if (!drag || !ED || !ED.box) return;
      var c = $("meCanvas"), W = c.clientWidth, H = c.clientHeight, dx = e.clientX - drag.x, dy = e.clientY - drag.y, o = drag.b, b = { x: o.x, y: o.y, w: o.w, h: o.h };
      var MIN = 40, ar = ED.ar || 0;
      if (drag.c === "move") { b.x = Math.max(0, Math.min(W - o.w, o.x + dx)); b.y = Math.max(0, Math.min(H - o.h, o.y + dy)); }
      else {
        var L = drag.c.indexOf("w") >= 0, T = drag.c.indexOf("n") >= 0;
        var x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
        if (L) x1 = Math.max(0, Math.min(x2 - MIN, o.x + dx)); else x2 = Math.min(W, Math.max(x1 + MIN, x2 + dx));
        if (T) y1 = Math.max(0, Math.min(y2 - MIN, o.y + dy)); else y2 = Math.min(H, Math.max(y1 + MIN, y2 + dy));
        if (ar) { // keep aspect: width leads
          var w = x2 - x1, h = w / ar;
          if (T) { y1 = y2 - h; if (y1 < 0) { y1 = 0; h = y2; w = h * ar; if (L) x1 = x2 - w; else x2 = x1 + w; } }
          else { y2 = y1 + h; if (y2 > H) { y2 = H; h = H - y1; w = h * ar; if (L) x1 = x2 - w; else x2 = x1 + w; } }
        }
        b = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
      }
      ED.box = b; placeBox();
    });
    function up() { drag = null; }
    cb.addEventListener("pointerup", up); cb.addEventListener("pointercancel", up);
  }
  // Final photo (crop + rotation) as a JPEG Blob/File for the normal send path.
  function renderPhoto(it) {
    return loadImg(it).then(function () {
      if (!it.rot && !it.crop) return it.file;
      var rs = rotatedSize(it), cr = it.crop || { x: 0, y: 0, w: rs.w, h: rs.h };
      var s = Math.min(1, 2048 / Math.max(cr.w, cr.h));
      var full = document.createElement("canvas");
      full.width = Math.max(1, Math.round(rs.w * s)); full.height = Math.max(1, Math.round(rs.h * s));
      drawRotated(full.getContext("2d"), it, full.width, full.height);
      var out = document.createElement("canvas");
      out.width = Math.max(1, Math.round(cr.w * s)); out.height = Math.max(1, Math.round(cr.h * s));
      out.getContext("2d").drawImage(full, -cr.x * s, -cr.y * s);
      return new Promise(function (res) {
        out.toBlob(function (bl) {
          if (!bl) { res(it.file); return; }
          var f; try { f = new File([bl], "photo.jpg", { type: "image/jpeg" }); } catch (e) { f = bl; f.name = "photo.jpg"; }
          res(f);
        }, "image/jpeg", 0.92);
      });
    });
  }
  JC._renderPhoto420 = renderPhoto;

  // ---- video: trim bar ----
  function wireTrim() {
    var bar = $("meTrimBar"), drag = null;
    function tAt(x) { var r = bar.getBoundingClientRect(), it = cur(); return Math.max(0, Math.min(1, (x - r.left) / r.width)) * (it.dur || 0); }
    bar.addEventListener("pointerdown", function (e) {
      var it = cur(); if (!it || !it.dur) return;
      e.preventDefault();
      var id = e.target.id, t = tAt(e.clientX);
      if (id === "meH1" || id === "meH2") drag = id;
      else if (id === "meSel") drag = { move: t - it.start };
      else drag = Math.abs(t - it.start) < Math.abs(t - it.end) ? "meH1" : "meH2";
      try { bar.setPointerCapture(e.pointerId); } catch (x) {}
      move(e);
    });
    function move(e) {
      if (!drag) return;
      var it = cur(), t = tAt(e.clientX), MAX = JC.VIDEO_MAX_SEC || 60, MIN = Math.min(1, it.dur);
      if (drag === "meH1") { it.start = Math.max(0, Math.min(t, it.end - MIN)); if (it.end - it.start > MAX) it.end = it.start + MAX; }
      else if (drag === "meH2") { it.end = Math.min(it.dur, Math.max(t, it.start + MIN)); if (it.end - it.start > MAX) it.start = it.end - MAX; }
      else { var len = it.end - it.start; it.start = Math.max(0, Math.min(it.dur - len, t - drag.move)); it.end = it.start + len; }
      paintTrim();
      var v = $("meVideo"); if (v) { try { v.pause(); v.currentTime = drag === "meH2" ? it.end : it.start; } catch (x) {} }
    }
    bar.addEventListener("pointermove", move);
    function up() { if (drag) { drag = null; renderStrip(); var it = cur(), v = $("meVideo"); if (v && it) { try { v.currentTime = it.start; } catch (x) {} } } }
    bar.addEventListener("pointerup", up); bar.addEventListener("pointercancel", up);
    $("mePlay").onclick = togglePlay;
  }
  function togglePlay() {
    var v = $("meVideo"), it = cur(); if (!v || !it) return;
    if (v.paused) {
      if (v.currentTime < it.start || v.currentTime >= it.end - 0.1) { try { v.currentTime = it.start; } catch (e) {} }
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    } else v.pause();
  }
  function paintTrim() {
    var it = cur(); if (!it || it.kind !== "video") return;
    var d = it.dur || 0, a = d ? it.start / d : 0, b = d ? (it.end || d) / d : 1;
    $("meSel").style.left = (a * 100) + "%"; $("meSel").style.width = ((b - a) * 100) + "%";
    $("meH1").style.left = (a * 100) + "%"; $("meH2").style.left = (b * 100) + "%";
    var len = (it.end || d) - it.start, MAX = JC.VIDEO_MAX_SEC || 60;
    $("meTrimText").textContent = d ? fmtDur(it.start) + " – " + fmtDur(it.end) + "  ·  " + fmtDur(len) + " selected of " + fmtDur(d) : "Loading video…";
    $("meTrimNote").textContent = d > MAX + 0.5
      ? "This video is longer than " + (MAX >= 120 ? Math.round(MAX / 60) + " minutes" : "1 minute") + ". Drag the handles to pick the part to send (max " + (MAX >= 120 ? Math.round(MAX / 60) + " minutes" : "1 minute") + ")."
      : "Drag the handles to cut the start or end. Videos are made smaller to send, so quality is lower.";
    paintPlayhead();
  }
  function paintPlayhead() {
    var it = cur(), v = $("meVideo"), ph = $("mePh"); if (!it || !v || !ph || !it.dur) return;
    ph.style.left = (Math.min(1, v.currentTime / it.dur) * 100) + "%";
  }

  // =====================================================================
  // C. Send queue (keeps order; reports each failure)
  // =====================================================================
  var pendingVO = null; // "image" | "video" — consumed by the next send
  function wrapSendCurrent() {
    if (!JC.sendCurrentMessage || JC.sendCurrentMessage._v420) return;
    var orig = JC.sendCurrentMessage;
    JC.sendCurrentMessage = function (data) {
      if (data && pendingVO && data.type === pendingVO && !JC.currentChatIsGroup) { data.viewOnce = true; pendingVO = null; }
      return orig.apply(this, arguments);
    };
    JC.sendCurrentMessage._v420 = true;
  }
  function wrapExtras() {
    if (!JC.applyMessageExtras || JC.applyMessageExtras._v420) return;
    var orig = JC.applyMessageExtras;
    JC.applyMessageExtras = function (msg, data, isGroup) {
      var r = orig.apply(this, arguments);
      if (data && data.viewOnce && msg.type === "video" && !isGroup) msg.viewOnce = true;
      return r;
    };
    JC.applyMessageExtras._v420 = true;
  }
  function pill(text) {
    var p = $("jcSendPill");
    if (!text) { if (p) p.remove(); return; }
    if (!p) { p = document.createElement("div"); p.id = "jcSendPill"; p.className = "jc-send-pill"; var chat = $("screen-chat"); (chat || document.body).appendChild(p); }
    p.textContent = text;
  }
  function sendPhotoItem(it, viewOnce) {
    return renderPhoto(it).then(function (file) {
      return new Promise(function (res) {
        var ghost = JC.optimisticPhoto ? JC.optimisticPhoto(file) : null;
        JC.imageFileToDataUrl(file, function (dataUrl) {
          if (!dataUrl) { if (ghost) ghost.settle(null, null); res({ ok: false, why: "photo is too large or can't be read" }); return; }
          if (viewOnce) pendingVO = "image";
          var p = JC.sendImageDataUrl(dataUrl, (it.file && it.file.name) || "photo.jpg");
          if (ghost) ghost.settle(p, dataUrl);
          Promise.resolve(p).then(function (ok) { res({ ok: ok !== false, why: "not sent" }); }, function () { res({ ok: false, why: "not sent" }); });
        });
      });
    });
  }
  function sendAll() {
    if (!ED) return;
    var items = ED.items.slice(), viewOnce = ED.viewOnce, chatId = ED.chatId;
    ED.keep = true;
    closeEditor();
    if (JC.currentChatId !== chatId) { toast("Chat closed — nothing was sent."); return; }
    var n = items.length, i = 0, ok = 0, fails = [];
    var hasVideo = items.some(function (it) { return it.kind === "video"; });
    function next() {
      if (i >= n) {
        pill("");
        items.forEach(function (it) { try { URL.revokeObjectURL(it.url); } catch (e) {} });
        if (n > 1 || fails.length) {
          var msg = n > 1 ? "Sent " + ok + " of " + n + "." : "";
          if (fails.length) msg += (msg ? " " : "") + fails.slice(0, 3).join(" ");
          toast(msg);
        }
        return;
      }
      if (JC.currentChatId !== chatId) {
        pill("");
        toast("Chat closed — sent " + ok + " of " + n + ". Keep the chat open while sending.");
        return;
      }
      var it = items[i++], label = (it.kind === "video" ? "Video " : "Photo ") + (n > 1 ? i : "");
      if (n > 1 || hasVideo) pill("Sending " + i + " of " + n + (hasVideo ? " — keep this chat open" : ""));
      var p = it.kind === "image" ? sendPhotoItem(it, viewOnce)
        : Promise.resolve(JC.sendVideoFile(it.file, { start: it.start, end: it.end, viewOnce: viewOnce, quiet: true }))
            .then(function (r) { return r && r.ok !== undefined ? r : { ok: r !== false, why: (r && r.why) || "not sent" }; });
      p.then(function (r) {
        if (r && r.ok) ok++; else fails.push(label.trim() + ": " + ((r && r.why) || "not sent") + ".");
      }, function () { fails.push(label.trim() + ": not sent."); }).then(next);
    }
    next();
  }
  JC._sendAll420 = function (items, opts) { ED = { items: items, idx: 0, viewOnce: !!(opts && opts.viewOnce), chatId: JC.currentChatId, noHist: true }; sendAll(); };
  // Older multi-send callers (share-to-app etc.) use the same queue.
  JC.sendFilesInOrder = function (files) {
    var items = [];
    Array.prototype.slice.call(files || []).forEach(function (f) { var k = kindOf(f); if (k !== "other") items.push({ file: f, kind: k, url: URL.createObjectURL(f), rot: 0, crop: null, start: 0, end: 0 }); });
    if (!items.length) { toast("Only photos and videos can be sent here."); return Promise.resolve(0); }
    JC._sendAll420(items.slice(0, JC.MULTI_SEND_MAX || 10));
    return Promise.resolve(items.length);
  };

  // =====================================================================
  // D. Video: trim + robust compression + chunk upload
  // =====================================================================
  function loadVideoEl(url, ms) {
    return new Promise(function (res, rej) {
      var v = document.createElement("video");
      v.preload = "auto"; v.playsInline = true; v.muted = true; v.setAttribute("playsinline", "");
      var t = setTimeout(function () { rej(new Error("video-load-timeout")); }, ms || 30000);
      v.onloadedmetadata = function () { clearTimeout(t); res(v); };
      v.onerror = function () { clearTimeout(t); rej(new Error("video-unreadable")); };
      v.src = url;
    });
  }
  function seek(v, t) {
    return new Promise(function (res) {
      var done = false; function ok() { if (!done) { done = true; res(); } }
      v.onseeked = ok; setTimeout(ok, 3000);
      try { v.currentTime = t; } catch (e) { ok(); }
    });
  }
  function makeThumb(v) {
    var w = v.videoWidth || 320, h = v.videoHeight || 180, max = JC.VIDEO_THUMB_MAX || 60000;
    var steps = [[320, 0.6], [256, 0.5], [200, 0.45], [160, 0.4]];
    for (var i = 0; i < steps.length; i++) {
      var s = Math.min(1, steps[i][0] / Math.max(w, h));
      var c = document.createElement("canvas"); c.width = Math.max(2, Math.round(w * s)); c.height = Math.max(2, Math.round(h * s));
      try { c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); } catch (e) { return ""; }
      var u = ""; try { u = c.toDataURL("image/jpeg", steps[i][1]); } catch (e) { u = ""; }
      if (u.indexOf("data:image/jpeg;base64,") === 0 && u.length <= max) return u;
    }
    return "";
  }
  // View-once videos get a plain dark poster (no preview of the content).
  function blankThumb(w, h) {
    var c = document.createElement("canvas"), s = Math.min(1, 96 / Math.max(w || 16, h || 9));
    c.width = Math.max(16, Math.round((w || 160) * s)); c.height = Math.max(9, Math.round((h || 90) * s));
    var x = c.getContext("2d"); x.fillStyle = "#2a3942"; x.fillRect(0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.5);
  }
  JC._blankThumb420 = blankThumb;
  function mimeList() {
    if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return [];
    var all = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus", "video/webm"];
    var out = [], seenMp4 = false, seenWebm = false;
    all.forEach(function (m) {
      var ok = false; try { ok = MediaRecorder.isTypeSupported(m); } catch (e) {}
      if (!ok) return;
      var isMp4 = m.indexOf("mp4") >= 0;
      if (isMp4 && !seenMp4) { out.push(m); seenMp4 = true; }
      if (!isMp4 && !seenWebm) { out.push(m); seenWebm = true; }
    });
    return out;
  }
  JC._mimeList420 = mimeList;
  function bitrateFor(sec, factor) {
    var max = JC.VIDEO_MAX_BYTES || 3145728;
    var total = (max * 0.66 * 8) / Math.max(1, sec);
    return Math.max(150000, Math.min(1200000, Math.round((total - 48000) * (factor || 1))));
  }
  function scaleFor(w, h, short) {
    if (!w || !h) return { w: 640, h: 360 };
    var long = Math.max(w, h), sh = Math.min(w, h), lmax = Math.round(short * 16 / 9);
    var s = Math.min(1, short / sh, lmax / long);
    return { w: Math.max(2, Math.round(w * s / 2) * 2), h: Math.max(2, Math.round(h * s / 2) * 2) };
  }
  // Real-time re-encode of [start, start+len] through canvas + MediaRecorder.
  // job.cancelled stops it. Pauses while the app is in the background.
  function compressOnce(url, start, len, mime, short, factor, onProg, job) {
    return loadVideoEl(url).then(function (v) {
      return new Promise(function (resolve, reject) {
        var canvas = document.createElement("canvas");
        if (!canvas.captureStream) { reject(new Error("no-encoder")); return; }
        var sz = scaleFor(v.videoWidth, v.videoHeight, short);
        canvas.width = sz.w; canvas.height = sz.h;
        var ctx = canvas.getContext("2d");
        var stream = canvas.captureStream(24);
        var ac = null, silent = false;
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          ac = new AC();
          var src = ac.createMediaElementSource(v), dest = ac.createMediaStreamDestination();
          src.connect(dest); // not to speakers: silent while compressing
          dest.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
          if (ac.resume) ac.resume();
        } catch (e) { silent = true; }
        var rec;
        try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrateFor(len, factor), audioBitsPerSecond: 48000 }); }
        catch (e) { try { rec = new MediaRecorder(stream, { mimeType: mime }); } catch (e2) { reject(new Error("no-encoder")); return; } }
        var parts = [], stopped = false, timer = null, startedAt = Date.now(), lastT = -1, stuckSince = 0;
        function cleanup() {
          if (timer) clearInterval(timer);
          document.removeEventListener("visibilitychange", onVis);
          try { v.pause(); } catch (e) {}
          try { if (ac && ac.close) ac.close(); } catch (e) {}
          stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
          try { v.removeAttribute("src"); v.load(); } catch (e) {}
        }
        rec.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
        rec.onerror = function () { if (!stopped) { stopped = true; cleanup(); reject(new Error("encoder-error")); } };
        rec.onstop = function () {
          cleanup();
          if (job && job.cancelled) { reject(new Error("cancelled")); return; }
          var type = (rec.mimeType || mime).split(";")[0];
          resolve({ blob: new Blob(parts, { type: type }), mime: type, w: sz.w, h: sz.h, silent: silent });
        };
        function stop() { if (stopped) return; stopped = true; try { if (rec.state === "paused") rec.resume(); rec.stop(); } catch (e) { cleanup(); reject(new Error("encoder-error")); } }
        function draw() { try { ctx.drawImage(v, 0, 0, sz.w, sz.h); } catch (e) {} }
        function onVis() {
          if (stopped) return;
          if (document.hidden) { try { v.pause(); if (rec.state === "recording") rec.pause(); } catch (e) {} }
          else { try { if (rec.state === "paused") rec.resume(); var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
        }
        document.addEventListener("visibilitychange", onVis);
        v.onended = stop;
        function begin() {
          draw();
          rec.start(1000);
          timer = setInterval(function () {
            if (job && job.cancelled) { stop(); return; }
            if (document.hidden) return;
            draw();
            var done = Math.max(0, v.currentTime - start);
            if (onProg) onProg(Math.min(1, done / len));
            if (v.currentTime >= start + len - 0.05) { stop(); return; }
            // stalled decoder (no progress for 15 s while visible) → give up
            if (v.currentTime === lastT) { if (!stuckSince) stuckSince = Date.now(); else if (Date.now() - stuckSince > 15000) { stop(); } }
            else { lastT = v.currentTime; stuckSince = 0; }
          }, 1000 / 24);
        }
        seek(v, start).then(function () {
          v.muted = !!silent;
          var pp = v.play();
          if (pp && pp.then) pp.then(begin, function () {
            v.muted = true; silent = true;
            v.play().then(begin, function () { cleanup(); reject(new Error("cannot-play")); });
          });
          else begin();
        });
      });
    });
  }
  function decodable(blob) {
    var u = URL.createObjectURL(blob);
    return loadVideoEl(u, 10000).then(function () { URL.revokeObjectURL(u); return true; }, function () { URL.revokeObjectURL(u); return false; });
  }
  // Try: preferred format at normal size → other format → smaller size.
  JC.compressVideoRange = function (url, start, len, onProg, job) {
    var mimes = mimeList();
    if (!mimes.length) return Promise.reject(new Error("no-encoder"));
    var max = JC.VIDEO_MAX_BYTES || 3145728;
    var plan = [];
    mimes.forEach(function (m) { plan.push({ mime: m, short: 480, factor: 1 }); });
    plan.push({ mime: mimes[mimes.length - 1], short: 360, factor: 0.55 });
    if (mimes.length > 1) plan.push({ mime: mimes[0], short: 360, factor: 0.55 });
    var i = 0, lastErr = null, tooBig = false;
    function attempt() {
      if (job && job.cancelled) return Promise.reject(new Error("cancelled"));
      if (i >= plan.length) { var er = new Error(tooBig ? "too-big" : (lastErr && lastErr.message) || "no-encoder"); return Promise.reject(er); }
      var p = plan[i++];
      if (tooBig && p.factor === 1) return attempt(); // already too big at normal size: go smaller
      if (i > 1 && onProg) onProg(0, i > 1 ? (tooBig ? "Making it smaller" : "Trying again") : "");
      return compressOnce(url, start, len, p.mime, p.short, p.factor, function (f) { if (onProg) onProg(f); }, job).then(function (out) {
        if (!out.blob || !out.blob.size) { lastErr = new Error("empty"); return attempt(); }
        if (out.blob.size > max) { tooBig = true; lastErr = new Error("too-big"); return attempt(); }
        return decodable(out.blob).then(function (ok) { if (ok) return out; lastErr = new Error("bad-output"); return attempt(); });
      }, function (e) { if (e && e.message === "cancelled") throw e; lastErr = e; return attempt(); });
    }
    return attempt();
  };
  function readBase64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { var s = String(r.result || ""); var i = s.indexOf(","); res(i >= 0 ? s.slice(i + 1) : ""); };
      r.onerror = function () { rej(new Error("read-failed")); };
      r.readAsDataURL(blob);
    });
  }
  function appendGhost(el) { var box = $("messages"); if (!box) return; box.appendChild(el); box.scrollTop = box.scrollHeight; }
  function whyText(e) {
    var m = (e && e.message) || "";
    if (m === "too-big") return "too large even after making it smaller — pick a shorter part";
    if (m === "video-unreadable" || m === "video-load-timeout") return "this phone can't open this video file";
    if (m === "no-encoder" || m === "encoder-error" || m === "empty" || m === "bad-output") return "this phone couldn't compress it — pick a shorter part (small videos send as they are)";
    if (m === "cannot-play") return "this phone couldn't play it to compress";
    return "couldn't prepare it";
  }

  // Returns { ok, why }. opts: { start, end, viewOnce, quiet }
  JC.sendVideoFile = function (file, opts) {
    opts = opts || {};
    if (!file || !JC.currentChatId || !JC.db || !JC.currentUser) return Promise.resolve({ ok: false, why: "no chat open" });
    var chatId = JC.currentChatId, isGroup = !!JC.currentChatIsGroup, viewOnce = !!opts.viewOnce && !isGroup;
    var MAXS = JC.VIDEO_MAX_SEC || 60, MAXB = JC.VIDEO_MAX_BYTES || 3145728, SMALL = JC.VIDEO_SMALL_BYTES || 1200000;
    var ghost = JC.createVideoGhost({ sizeLabel: fmtSize(file.size) });
    appendGhost(ghost.el);
    var url = URL.createObjectURL(file);
    var meta = { thumb: "", dur: 0, w: 0, h: 0 }, start = 0, len = 0;
    var job = ghost; // ghost.cancelled is set by its Cancel button
    function fail(why) { try { URL.revokeObjectURL(url); } catch (e) {} ghost.remove(); if (!opts.quiet) toast("Video not sent: " + why + "."); return { ok: false, why: why }; }
    var okType = /^video\/(mp4|webm)$/.test(file.type || "");
    return loadVideoEl(url).then(function (v) {
      meta.dur = isFinite(v.duration) ? v.duration : 0; meta.w = v.videoWidth; meta.h = v.videoHeight;
      start = Math.max(0, Math.min(opts.start || 0, Math.max(0, meta.dur - 0.5)));
      var end = opts.end > start ? Math.min(opts.end, meta.dur || opts.end) : (meta.dur || MAXS);
      len = Math.max(0.5, Math.min(MAXS, end - start));
      return seek(v, start + Math.min(0.6, len / 3)).then(function () {
        meta.thumb = viewOnce ? blankThumb(meta.w, meta.h) : makeThumb(v);
        if (!meta.thumb) meta.thumb = blankThumb(meta.w, meta.h);
        ghost.setThumb(meta.thumb);
        try { v.removeAttribute("src"); v.load(); } catch (e) {}
        var whole = start < 0.05 && (meta.dur || 0) <= MAXS + 0.05 && (start + len) >= (meta.dur || 0) - 0.3;
        if (whole && okType && file.size <= SMALL) return { blob: file, mime: file.type, w: meta.w, h: meta.h, silent: false };
        if (!opts.quiet && meta.dur > MAXS && !(opts.end > 0)) toast("Only the first minute will be sent.");
        ghost.progress("Compressing 0%", 0);
        return JC.compressVideoRange(url, start, len, function (f, stage) {
          if (!ghost.cancelled) ghost.progress((stage || "Compressing") + " " + Math.round((f || 0) * 100) + "%", (f || 0) * 0.5);
        }, job).catch(function (err) {
          if (err && err.message === "cancelled") throw err;
          // No working encoder: the original only if it already fits.
          if (whole && okType && file.size <= MAXB) return { blob: file, mime: file.type, w: meta.w, h: meta.h, silent: false };
          throw err;
        });
      });
    }).then(function (out) {
      if (ghost.cancelled) return fail("cancelled");
      try { URL.revokeObjectURL(url); } catch (e) {}
      if (!out.blob || !out.blob.size) throw new Error("empty");
      if (out.blob.size > MAXB) throw new Error("too-big");
      ghost.setSize(fmtSize(out.blob.size));
      if (out.silent && !opts.quiet) toast("This phone could not keep the sound. Sending video without sound.");
      return readBase64(out.blob).then(function (b64) {
        // v4.28: spread the video over up to 6 smaller pieces (each write is
        // smaller, so it gets through on a weak mobile connection).
        var MAXC = JC.VIDEO_MAX_CHUNKS || 6, CH = JC.VIDEO_CHUNK_CHARS || 700000;
        var per = Math.min(CH, Math.max(240000, Math.ceil(b64.length / MAXC)));
        var parts = [];
        for (var pi = 0; pi < b64.length; pi += per) parts.push(b64.slice(pi, pi + per));
        if (!parts.length) parts.push("");
        if (parts.length > MAXC) throw new Error("too-big");
        var video = { thumb: meta.thumb, chunks: parts.length, size: out.blob.size, mime: out.mime, w: out.w | 0, h: out.h | 0 };
        var dur = Math.max(1, Math.min(MAXS, Math.round(len || meta.dur || 1)));
        return new Promise(function (resolveAll) {
          function upload() {
            var col = JC.db.collection(isGroup ? "groups" : "chats").doc(chatId).collection("messages");
            var id = col.doc().id, i = 0;
            ghost.progress("Sending 0 of " + parts.length, 0.5);
            // v4.28: one piece write, with a watchdog. Cancel (X) works at once,
            // a stuck write gives up after ~2 minutes with no progress (Retry),
            // and the send queue never hangs behind a stuck video.
            function putChunk(n) {
              return new Promise(function (res, rej) {
                var done = false, waited = 0, last = Date.now();
                var w = setInterval(function () {
                  if (done) return;
                  if (ghost.cancelled) { done = true; clearInterval(w); rej(new Error("cancelled")); return; }
                  var now = Date.now(), dt = now - last; last = now;
                  if (navigator.onLine === false) { ghost.progress("Waiting for internet… " + n + " of " + parts.length, 0.5 + 0.5 * (n / parts.length)); return; }
                  waited += dt;
                  if (waited > 20000) ghost.progress("Sending " + n + " of " + parts.length + " · slow internet…", 0.5 + 0.5 * (n / parts.length));
                  if (waited > (JC.VIDEO_CHUNK_TIMEOUT_MS || 120000)) { done = true; clearInterval(w); rej(new Error("chunk-timeout")); }
                }, 500);
                JC.videoChunkRef(chatId, isGroup, id, n).set({ d: parts[n], i: n, by: JC.currentUser.uid }).then(function () {
                  if (done) return; done = true; clearInterval(w); res();
                }, function (e) { if (done) return; done = true; clearInterval(w); rej(e); });
              });
            }
            function next() {
              if (ghost.cancelled) return Promise.reject(new Error("cancelled"));
              if (i >= parts.length) return Promise.resolve();
              var n = i;
              return putChunk(n).then(function () {
                i++; ghost.progress("Sending " + i + " of " + parts.length, 0.5 + 0.5 * (i / parts.length));
                return next();
              });
            }
            next().then(function () {
              if (JC.currentChatId !== chatId) throw new Error("chat-changed");
              if (!viewOnce) JC.cacheVideoBlob(id, out.blob);
              ghost.remove();
              if (viewOnce) pendingVO = "video";
              return JC.sendCurrentMessage({ type: "video", _docId: id, durationSec: dur, video: video, viewOnce: viewOnce || undefined });
            }).then(function () { resolveAll({ ok: true }); }).catch(function (e) {
              var sent = i;
              // Pieces of this try are removed (a retry uses a fresh message id).
              setTimeout(function () { for (var k = 0; k <= Math.min(sent, parts.length - 1); k++) JC.videoChunkRef(chatId, isGroup, id, k).delete().catch(function () {}); }, 1500);
              if (ghost.cancelled || (e && e.message === "cancelled")) { ghost.remove(); resolveAll({ ok: false, why: "cancelled" }); return; }
              if (!ghost.el.parentNode) appendGhost(ghost.el);
              var slow = e && e.message === "chunk-timeout";
              ghost.fail(slow ? "Internet too slow — tap Retry" : "Not sent — tap Retry", function () {
                if (JC.currentChatId !== chatId) { toast("Open the same chat to retry."); return; }
                ghost.cancelled = false;
                var vb = ghost.el.querySelector(".vbub"); vb.classList.remove("failed"); vb.classList.add("sending");
                var ov = ghost.el.querySelector(".vb-overlay");
                ov.innerHTML = '<div class="vb-ring"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" class="vr-bg"/><circle cx="20" cy="20" r="17" class="vr-fg" stroke-dasharray="106.8" stroke-dashoffset="106.8"/></svg><button type="button" class="vb-cancel" aria-label="Cancel">✕</button></div>';
        var tk = ghost.el.querySelector(".meta .ticks"); if (tk) tk.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm.5 5H11v6l5.2 3.2.8-1.3-4.5-2.7V7z"/></svg>';
                ov.querySelector(".vb-cancel").addEventListener("click", function (ev) { ev.stopPropagation(); ghost.cancelled = true; ghost.remove(); toast("Video cancelled"); });
                var m = ghost.el.querySelector(".meta .ticks"); if (m && JC.CLOCK_HTML) m.innerHTML = JC.CLOCK_HTML;
                upload();
              });
              resolveAll({ ok: false, why: slow ? "internet too slow — tap Retry on the video" : "upload failed — tap Retry on the video" });
            });
          }
          upload();
        });
      });
    }).catch(function (e) {
      if (e && e.message === "cancelled") { ghost.remove(); return { ok: false, why: "cancelled" }; }
      return fail(whyText(e));
    });
  };

  // =====================================================================
  // E. View once VIDEO (1-to-1)
  // =====================================================================
  function voOpenedLocal(chatId, msgId) { try { var l = JSON.parse(localStorage.getItem("jc_vo_" + (me() || "x")) || "[]"); return l.indexOf(chatId + "/" + msgId) >= 0; } catch (e) { return false; } }
  function voMarkLocal(chatId, msgId) {
    try {
      var k = "jc_vo_" + (me() || "x"), l = JSON.parse(localStorage.getItem(k) || "[]");
      if (l.indexOf(chatId + "/" + msgId) < 0) { l.push(chatId + "/" + msgId); if (l.length > 1000) l = l.slice(-1000); localStorage.setItem(k, JSON.stringify(l)); }
    } catch (e) {}
  }
  function wrapViewOnce() {
    if (!JC.viewOnceState || JC.viewOnceState._v420) return;
    var oState = JC.viewOnceState, oHtml = JC.viewOnceHtml, oOpen = JC.openViewOnce;
    JC.viewOnceState = function (m, msgId) {
      if (!m || m.type !== "video") return oState.apply(this, arguments);
      var mine = m.senderId === me();
      var opened = !!m.viewOnceOpened || (!mine && voOpenedLocal(JC.currentChatId, msgId)) || !m.video;
      if (mine) return m.viewOnceOpened ? "sent-opened" : "sent";
      return opened ? "opened" : "ready";
    };
    JC.viewOnceState._v420 = true;
    JC.viewOnceHtml = function (m, msgId) {
      var h = oHtml.apply(this, arguments);
      if (!m || m.type !== "video") return h;
      var st = JC.viewOnceState(m, msgId);
      var label = st === "ready" ? "Video · Tap to view once" : st === "opened" ? "Opened" : st === "sent-opened" ? "View once video · Opened" : "View once video";
      return h.replace(/<span class="vo-label">[\s\S]*?<\/span>/, '<span class="vo-label">' + esc(label) + "</span>");
    };
    JC.openViewOnce = function (msgId, m, isGroup) {
      if (!m || m.type !== "video") return oOpen.apply(this, arguments);
      if (isGroup) return;
      var st = JC.viewOnceState(m, msgId);
      if (st === "sent" || st === "sent-opened") { toast("You can't open a view once video you sent."); return; }
      if (st !== "ready") { toast("This video was opened already."); return; }
      openVoVideo(msgId, m);
    };
  }
  var voBusy = false;
  function openVoVideo(msgId, m) {
    if (voBusy) return; voBusy = true;
    var chatId = JC.currentChatId, v = m.video || {}, n = v.chunks | 0;
    if (!n || n > (JC.VIDEO_MAX_CHUNKS || 6)) { voBusy = false; toast("Video not available."); return; }
    toast("Opening video…");
    var col = JC.db.collection("chats").doc(chatId).collection("messages");
    var jobs = [];
    for (var i = 0; i < n; i++) jobs.push(col.doc(msgId).collection("chunks").doc(String(i)).get().then(function (s) { if (!s.exists) throw new Error("gone"); return s.data().d; }));
    Promise.all(jobs).then(function (parts) {
      var bin = atob(parts.join("")), bytes = new Uint8Array(bin.length);
      for (var k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
      var url = URL.createObjectURL(new Blob([bytes], { type: v.mime || "video/mp4" }));
      voMarkLocal(chatId, msgId);
      var viewer = $("viewer"); if (viewer) viewer.classList.add("vo-mode");
      try { if (bridge("setSecure")) window.Android.setSecure(true); } catch (e) {}
      JC.openViewer("video", url);
      var vid = $("viewerVideo");
      if (vid) {
        vid.loop = false;
        var onEnd = function () { vid.removeEventListener("ended", onEnd); var c = $("viewerClose"); if (c) c.click(); try { URL.revokeObjectURL(url); } catch (e) {} };
        vid.addEventListener("ended", onEnd);
      }
      // bytes gone for good: chunks first, then the message flag
      var dels = [];
      for (var j = 0; j < n; j++) dels.push(col.doc(msgId).collection("chunks").doc(String(j)).delete().catch(function () {}));
      return Promise.all(dels).then(function () {
        return col.doc(msgId).update({ viewOnceOpened: true, video: FV().delete() });
      }).catch(function () {});
    }).catch(function () { toast("This video is not available any more."); }).then(function () {
      voBusy = false;
      var d = JC.getMsgData && JC.getMsgData(msgId);
      if (d && d.el) { var vo = d.el.querySelector(".vo-bubble"); if (vo) { var t = document.createElement("div"); t.innerHTML = JC.viewOnceHtml(m, msgId); vo.parentNode.replaceChild(t.firstChild, vo); } }
    });
  }
  // Sender side: when the other person opened it, make sure the bytes are gone.
  function wrapRefreshForVo() {
    if (!JC.refreshMessage || JC.refreshMessage._v420) return;
    var orig = JC.refreshMessage;
    JC.refreshMessage = function (msgId, m, isGroup) {
      var r = orig.apply(this, arguments);
      try {
        if (m && m.viewOnce && m.type === "video" && m.viewOnceOpened && m.senderId === me() && !isGroup && JC.currentChatId) {
          var k = "jc_vo_clean_" + msgId;
          if (!sessionStorage.getItem(k)) {
            sessionStorage.setItem(k, "1");
            for (var i = 0; i < (JC.VIDEO_MAX_CHUNKS || 6); i++) JC.videoChunkRef(JC.currentChatId, false, msgId, i).delete().catch(function () {});
          }
        }
      } catch (e) {}
      return r;
    };
    JC.refreshMessage._v420 = true;
  }
  // Forward / share / save are blocked for any view-once message (photo or video).
  function wrapForwardToast() {
    if (!JC.onExtraMessageAction || JC.onExtraMessageAction._v420) return;
    var orig = JC.onExtraMessageAction;
    JC.onExtraMessageAction = function (act, msgId, m) {
      if (act === "forward" && m && m.viewOnce && m.type === "video") { toast("View once videos can't be forwarded."); return true; }
      return orig.apply(this, arguments);
    };
    JC.onExtraMessageAction._v420 = true;
  }

  // =====================================================================
  // F. Lazy QR library (was loaded on every start)
  // =====================================================================
  function loadScript(src) {
    return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  JC.ensureQrLib = function () { return typeof window.qrcode === "function" ? Promise.resolve() : loadScript("qrcode-gen.js"); };
  function wrapQr() {
    if (!JC.openMyQr || JC.openMyQr._v420) return;
    var orig = JC.openMyQr;
    JC.openMyQr = function () {
      var self = this, args = arguments;
      return JC.ensureQrLib().then(function () { return orig.apply(self, args); }, function () { toast("QR code could not load. Check your internet."); });
    };
    JC.openMyQr._v420 = true;
  }

  // =====================================================================
  // G. Service-worker updates: a new version shows up on the next open
  // =====================================================================
  var bootAt = Date.now();
  function swUpdates() {
    if (!("serviceWorker" in navigator)) return;
    var had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!had) { had = true; return; }
      // Freshly opened and idle: reload once so the new version runs now.
      var busy = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
      var inCall = ($("screen-call") || {}).classList && $("screen-call").classList.contains("active");
      if (Date.now() - bootAt < 20000 && !busy && !inCall && !sessionStorage.getItem("jc_sw_reloaded")) {
        sessionStorage.setItem("jc_sw_reloaded", "1");
        location.reload();
      }
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) return;
      navigator.serviceWorker.getRegistration().then(function (r) { if (r) r.update().catch(function () {}); }).catch(function () {});
    });
  }

  // =====================================================================
  // H. Viewer "Save" on a VIDEO saved the last photo (or failed) — fixed
  // =====================================================================
  document.addEventListener("click", function (e) {
    var b = $("viewerSave"); if (!b || !(e.target === b || b.contains(e.target))) return;
    var vid = $("viewerVideo");
    if (!vid || vid.classList.contains("hidden") || !vid.src) return; // photo: old handler
    e.stopPropagation(); e.preventDefault();
    var viewer = $("viewer");
    if (viewer && viewer.classList.contains("vo-mode")) return;
    if (!bridge("saveToGallery")) { toast("Update the app to save videos."); return; }
    toast("Saving video…");
    fetch(vid.src).then(function (r) { return r.blob(); }).then(function (bl) {
      return readBase64(bl).then(function (b64) {
        var mime = (bl.type || "video/mp4").split(";")[0];
        var res = "";
        try { res = String(window.Android.saveToGallery(b64, mime, JC.galleryName ? JC.galleryName(mime, "JilanChat-Video") : "JilanChat-Video." + (mime.indexOf("webm") >= 0 ? "webm" : "mp4"))); } catch (x) { res = "error"; }
        toast(res === "ok" ? "Saved to Downloads/Jilan Chat" : res === "permission" ? "Allow storage permission, then try again." : "Couldn't save. Try again.");
      });
    }).catch(function () { toast("Couldn't save. Try again."); });
  }, true);

  function wireAll() {
    wrapAttachSheet();
    wrapSendCurrent();
    wrapExtras();
    wrapViewOnce();
    wrapRefreshForVo();
    wrapForwardToast();
    wrapQr();
    swUpdates();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wireAll);
  else wireAll();
})();
