/* v2.3.3: key-guide video (full step-by-step, both ways) for "How to get key — Video" */
(function () {
  var SRC = "https://jilanapps.github.io/jilan-store/jilan-assistant/media/key-guide.mp4?v=1";
  function el(id) { return document.getElementById(id); }
  function isUr() { try { var l = (window.I18N && window.I18N.lang) || localStorage.getItem("ja_lang") || document.documentElement.lang || ""; return /^ur|^ru/.test(l); } catch (e) { return false; } }
  function play() {
    var v = el("vidV"), d = el("vidDlg"); if (!v || !d) return;
    var t = el("vidT"); if (t) t.textContent = isUr() ? "Gemini key lagane ka tareeqa" : "How to get your Gemini key";
    if (v.getAttribute("data-kg") !== "1") {
      v.setAttribute("data-kg", "1"); v.src = SRC;
      v.onerror = function () { try { (window.toast || function () {})("Video needs internet", "warn"); } catch (e) {} };
    }
    d.classList.remove("hidden"); try { v.currentTime = 0; } catch (e) {} var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  window.jaPlayKeyGuide = play;
  try { window.showKeyVideo = play; } catch (e) {}
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest && e.target.closest('#keyVid, #aiSetup [data-k="vid"], #keyCardHome [data-k="vid"]');
    if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); play();
  }, true);
  function relabel() {
    var L = isUr() ? "▶ Key lagane ka tareeqa — Video" : "▶ How to get key — Video";
    document.querySelectorAll('#keyVid, #aiSetup [data-k="vid"], #keyCardHome [data-k="vid"]').forEach(function (b) { if (b.textContent !== L) b.textContent = L; });
  }
  relabel(); setInterval(relabel, 1500);
})();
