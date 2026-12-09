// Jilan Chat v4.27 — camera for Status.
// Add status sheet gets "Camera photo" and "Camera video (up to 1:30)".
// Uses the in-app camera (getUserMedia), because the APK's file chooser
// opens only the gallery (it ignores the HTML capture attribute).
// Photo/video then go through the normal status posting (JC.postMediaStatus).
(function () {
  var JC = window.JC = window.JC || {};
  function $(id) { return document.getElementById(id); }
  function toast(t) { if (JC.toast) JC.toast(t); }
  var MAX = 90; // v4.28: was 30 (1:30)
  var stream = null, facing = "environment", mode = "photo", rec = null, chunks = [], recStart = 0, tick = null, captured = null, capUrl = "";

  function svg(p) { return '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + p + '"/></svg>'; }
  var CAM = "M9 2 7.17 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3.17L15 2H9zm3 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10z";
  var VID = "M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z";

  function addRows() {
    var p = $("sasPhoto"); if (!p || $("sasCamPhoto")) return;
    var a = document.createElement("button");
    a.type = "button"; a.className = "sas-row"; a.id = "sasCamPhoto";
    a.innerHTML = '<span class="sas-ic">' + svg(CAM) + '</span><span>Camera photo</span>';
    var b = document.createElement("button");
    b.type = "button"; b.className = "sas-row"; b.id = "sasCamVideo";
    b.innerHTML = '<span class="sas-ic">' + svg(VID) + '</span><span>Camera video (up to 1:30)</span>';
    p.parentNode.insertBefore(a, p);
    p.parentNode.insertBefore(b, p);
    var pl = p.querySelector("span:last-child"); if (pl) pl.textContent = "Photo from gallery";
    var v = $("sasVideo"), vl = v && v.querySelector("span:last-child"); if (vl) vl.textContent = "Video from gallery (up to 1:30)";
    a.addEventListener("click", function () { if (JC.closeStatusAddSheet) JC.closeStatusAddSheet(); openCam("photo"); });
    b.addEventListener("click", function () { if (JC.closeStatusAddSheet) JC.closeStatusAddSheet(); openCam("video"); });
  }

  function build() {
    if ($("scCam")) return;
    var d = document.createElement("div");
    d.id = "scCam"; d.className = "sc-cam hidden";
    d.innerHTML =
      '<video id="scVideo" autoplay playsinline muted></video>' +
      '<img id="scShot" class="hidden" alt="Captured photo">' +
      '<video id="scPlay" class="hidden" playsinline controls loop></video>' +
      '<div class="sc-top"><button type="button" id="scClose" class="sc-btn" aria-label="Close">✕</button><span id="scTimer" class="sc-timer hidden">0:00 / 1:30</span><span></span></div>' +
      '<div class="sc-bottom" id="scLive"><span class="sc-side"></span><button type="button" id="scShutter" class="sc-shutter" aria-label="Take"></button><button type="button" id="scFlip" class="sc-btn" aria-label="Flip camera">Flip</button></div>' +
      '<div class="sc-bottom hidden" id="scReview"><button type="button" id="scRetake" class="sc-pill">Retake</button><button type="button" id="scPost" class="sc-pill sc-post">Post status</button></div>';
    document.body.appendChild(d);
    $("scClose").addEventListener("click", closeCam);
    $("scFlip").addEventListener("click", function () { if (rec) return; facing = facing === "user" ? "environment" : "user"; start(); });
    $("scShutter").addEventListener("click", function () { if (mode === "photo") snap(); else if (rec) stopRec(); else startRec(); });
    $("scRetake").addEventListener("click", function () { clearCapture(); showLive(); start(); });
    $("scPost").addEventListener("click", post);
  }

  function stopStream() { if (stream) { stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); stream = null; } }
  function clearCapture() {
    captured = null;
    if (capUrl) { try { URL.revokeObjectURL(capUrl); } catch (e) {} capUrl = ""; }
    var pv = $("scPlay"); if (pv) { try { pv.pause(); } catch (e) {} pv.removeAttribute("src"); }
  }
  function showLive() {
    $("scVideo").classList.remove("hidden"); $("scShot").classList.add("hidden"); $("scPlay").classList.add("hidden");
    $("scLive").classList.remove("hidden"); $("scReview").classList.add("hidden");
    $("scTimer").classList.toggle("hidden", mode !== "video"); $("scTimer").textContent = "0:00 / 1:30";
    $("scShutter").classList.toggle("video", mode === "video"); $("scShutter").classList.remove("rec");
    $("scFlip").classList.remove("hidden");
  }
  function showReview(isVideo) {
    stopStream();
    $("scVideo").classList.add("hidden");
    $("scShot").classList.toggle("hidden", isVideo); $("scPlay").classList.toggle("hidden", !isVideo);
    $("scLive").classList.add("hidden"); $("scReview").classList.remove("hidden"); $("scTimer").classList.add("hidden");
  }

  function openCam(m) {
    if (!JC.currentUser) { toast("Please sign in first."); return; }
    build(); mode = m; clearCapture();
    $("scCam").classList.remove("hidden");
    try { window.history.pushState({ jcStatusCam: true }, ""); } catch (e) {}
    showLive(); start();
  }
  JC.openStatusCamera = openCam;

  function start() {
    stopStream();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast("Camera is not supported on this device."); closeCam(); return; }
    var c = { video: { facingMode: facing, width: { ideal: mode === "video" ? 854 : 1280 }, height: { ideal: mode === "video" ? 480 : 720 } }, audio: mode === "video" };
    navigator.mediaDevices.getUserMedia(c).then(function (s) {
      if ($("scCam").classList.contains("hidden")) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; var v = $("scVideo"); v.srcObject = s; v.classList.toggle("mirror", facing === "user");
      try { v.play(); } catch (e) {}
    }).catch(function (e) {
      toast("Camera blocked. Allow camera" + (mode === "video" ? " and microphone" : "") + " permission in the app settings.");
      closeCam();
    });
  }

  function closeCam(fromPop) {
    if (rec) { try { rec.onstop = null; rec.stop(); } catch (e) {} rec = null; }
    if (tick) { clearInterval(tick); tick = null; }
    stopStream(); clearCapture();
    var d = $("scCam"); if (d) d.classList.add("hidden");
    if (fromPop !== true) { try { if (window.history.state && window.history.state.jcStatusCam) window.history.back(); } catch (e) {} }
  }

  function snap() {
    var v = $("scVideo");
    if (!v || !v.videoWidth) { toast("Camera is not ready yet."); return; }
    var c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    var x = c.getContext("2d");
    if (facing === "user") { x.translate(c.width, 0); x.scale(-1, 1); }
    x.drawImage(v, 0, 0, c.width, c.height);
    c.toBlob(function (b) {
      if (!b) { toast("Could not take the photo."); return; }
      captured = new File([b], Date.now() + "_status.jpg", { type: "image/jpeg" });
      capUrl = URL.createObjectURL(b); $("scShot").src = capUrl;
      showReview(false);
    }, "image/jpeg", 0.9);
  }

  function pickMime() {
    var list = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
    if (!window.MediaRecorder) return null;
    for (var i = 0; i < list.length; i++) { try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {} }
    return "";
  }
  function fmt(s) { s = Math.floor(s); var m = Math.floor(s / 60); s = s % 60; return m + ":" + (s < 10 ? "0" : "") + s; }
  function startRec() {
    if (!stream) { toast("Camera is not ready yet."); return; }
    var mime = pickMime();
    if (mime === null) { toast("Video recording is not supported here. Use Video from gallery."); return; }
    chunks = [];
    try { rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 900000, audioBitsPerSecond: 48000 }); }
    catch (e) { try { rec = new MediaRecorder(stream); } catch (e2) { toast("Video recording is not supported here."); rec = null; return; } }
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      var type = ((rec && rec.mimeType) || mime || "video/webm").split(";")[0];
      rec = null;
      var dur = (Date.now() - recStart) / 1000;
      var blob = new Blob(chunks, { type: type });
      if (!blob.size || dur < 0.8) { toast("Video was too short. Hold on a little longer."); showLive(); start(); return; }
      captured = new File([blob], Date.now() + "_status." + (type.indexOf("mp4") >= 0 ? "mp4" : "webm"), { type: type });
      captured._jcDur = Math.min(MAX, dur);
      capUrl = URL.createObjectURL(blob); var pv = $("scPlay"); pv.src = capUrl; pv.muted = false;
      showReview(true);
      try { pv.play(); } catch (e) {}
    };
    recStart = Date.now();
    rec.start(500);
    $("scShutter").classList.add("rec"); $("scFlip").classList.add("hidden");
    tick = setInterval(function () {
      var s = (Date.now() - recStart) / 1000;
      $("scTimer").textContent = fmt(Math.min(MAX, s)) + " / 1:30";
      if (s >= MAX) stopRec();
    }, 250);
  }
  function stopRec() {
    if (tick) { clearInterval(tick); tick = null; }
    if (rec && rec.state !== "inactive") { try { rec.stop(); } catch (e) {} }
  }

  function post() {
    var f = captured; if (!f) return;
    captured = null;
    closeCam();
    JC._camDur = f._jcDur || 0;
    setTimeout(function () { JC._camDur = 0; }, 180000);
    if (JC.postMediaStatus) JC.postMediaStatus(f);
  }

  // Recorded WebM has no duration in its header (Infinity). Teach the
  // status video reader to find the real length so the viewer timer is right.
  (function patchDuration() {
    var desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "duration");
    if (!desc || !desc.get || HTMLMediaElement.prototype._jcDurPatched) return;
    HTMLMediaElement.prototype._jcDurPatched = true;
    Object.defineProperty(HTMLMediaElement.prototype, "duration", {
      configurable: true,
      get: function () { var d = desc.get.call(this); if ((!isFinite(d) || isNaN(d)) && JC._camDur && this.tagName === "VIDEO") return JC._camDur; return d; }
    });
  })();

  window.addEventListener("popstate", function () { var d = $("scCam"); if (d && !d.classList.contains("hidden")) closeCam(true); });
  document.addEventListener("DOMContentLoaded", function () {
    addRows(); build();
  });
})();
