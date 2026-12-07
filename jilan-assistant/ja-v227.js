/* Jilan Assistant web 2.2.7
   Every AI picture gets a small "Made with Jilan Assistant" mark drawn into its pixels
   (bottom-left, white text with a soft shadow) — so it shows in chat, Save and Share. */
(function () {
  "use strict";
  var MARK = "Made with Jilan Assistant";
  function load(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }
  window.jaMark = async function (img) {
    try {
      if (!img || !img.data || img.jm) return img;
      var raw = String(img.data), mime = img.mime || "image/jpeg";
      var src = /^data:/.test(raw) ? raw : "data:" + mime + ";base64," + raw;
      var im = await load(src);
      var w = im.naturalWidth, h = im.naturalHeight; if (!w || !h) return img;
      var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      var cx = cv.getContext("2d");
      cx.fillStyle = "#fff"; cx.fillRect(0, 0, w, h); cx.drawImage(im, 0, 0, w, h);
      var fs = Math.max(11, Math.round(Math.min(w, h) * 0.026)), pad = Math.round(fs * 0.8);
      cx.font = "600 " + fs + "px Roboto, Arial, Helvetica, sans-serif";
      cx.textBaseline = "alphabetic"; cx.textAlign = "left";
      cx.shadowColor = "rgba(0,0,0,0.75)"; cx.shadowBlur = Math.max(2, fs * 0.35); cx.shadowOffsetX = 0; cx.shadowOffsetY = Math.max(1, fs * 0.08);
      cx.fillStyle = "rgba(255,255,255,0.95)";
      cx.fillText(MARK, pad, h - pad);
      cx.shadowBlur = 0; cx.shadowOffsetY = 0;
      cx.lineWidth = Math.max(1, fs * 0.06); cx.strokeStyle = "rgba(0,0,0,0.25)"; cx.strokeText(MARK, pad, h - pad);
      cx.fillText(MARK, pad, h - pad);
      var d = cv.toDataURL("image/jpeg", 0.92).split(",")[1];
      if (!d) return img;
      var o = {}; for (var k in img) o[k] = img[k];
      o.data = d; o.mime = "image/jpeg"; o.jm = 1;
      return o;
    } catch (e) { return img; }
  };
  function boot() { try { var vl = document.getElementById("verLine"); if (vl) vl.textContent = vl.textContent.replace(/web [0-9]+\.[0-9]+(\.[0-9]+)?/, "web 2.2.8"); } catch (e) {} }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  setTimeout(boot, 1500);
})();
